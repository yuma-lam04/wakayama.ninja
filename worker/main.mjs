import { DurableObject } from "cloudflare:workers";

const API_PATH = "/api/duck-calendar";
const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;
const MAX_PAYLOAD_BYTES = 128 * 1024;

function jsonResponse(payload, init = {}) {
  const headers = new Headers(init.headers);
  headers.set("content-type", "application/json; charset=utf-8");
  headers.set("x-content-type-options", "nosniff");
  return new Response(JSON.stringify(payload), { ...init, headers });
}

async function tokensMatch(provided, expected) {
  const encoder = new TextEncoder();
  const [providedHash, expectedHash] = await Promise.all([
    crypto.subtle.digest("SHA-256", encoder.encode(provided)),
    crypto.subtle.digest("SHA-256", encoder.encode(expected)),
  ]);
  return crypto.subtle.timingSafeEqual(providedHash, expectedHash);
}

function isValidDateParts(year, month, day) {
  const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const daysInMonth = [31, leapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth[month - 1];
}

function isValidTimestamp(value) {
  if (typeof value !== "string") return false;
  // Date.parseだけでは2月31日などが翌月へ補正されるため、日付と時刻も検証する。
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(?:Z|([+-])(\d{2}):(\d{2}))$/.exec(value);
  if (!match) return false;
  const [, year, month, day, hour, minute, second, , offsetHour, offsetMinute] = match;
  return isValidDateParts(Number(year), Number(month), Number(day))
    && Number(hour) <= 23 && Number(minute) <= 59 && Number(second) <= 59
    && (offsetHour === undefined || (Number(offsetHour) <= 23 && Number(offsetMinute) <= 59))
    && Number.isFinite(Date.parse(value));
}

function isValidDay(day, year, month) {
  if (!day || typeof day !== "object") return false;
  if (typeof day.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(day.date)) return false;
  if (!day.date.startsWith(`${year}-${String(month).padStart(2, "0")}-`)) return false;
  if (!isValidDateParts(year, month, Number(day.date.slice(-2)))) return false;
  if (!Number.isInteger(day.total_seconds) || day.total_seconds < 0) return false;
  if (typeof day.rescue_probability !== "number" || day.rescue_probability < 0 || day.rescue_probability > 1) return false;
  if (typeof day.rescued !== "boolean") return false;
  if (typeof day.reported !== "boolean") return false;
  if (!day.reported && (day.total_seconds !== 0 || day.rescue_probability !== 0 || day.rescued)) return false;
  return isValidTimestamp(day.decided_at);
}

function validatePayload(payload) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return null;
  if (!Number.isInteger(payload.year) || payload.year < 2020 || payload.year > 2100) return null;
  if (!Number.isInteger(payload.month) || payload.month < 1 || payload.month > 12) return null;
  if (!isValidTimestamp(payload.generated_at) || !Array.isArray(payload.users)) return null;
  if (payload.users.length < 1 || payload.users.length > 20) return null;

  const keys = new Set();
  for (const user of payload.users) {
    if (!user || typeof user !== "object" || Array.isArray(user)) return null;
    if (typeof user.key !== "string" || !/^[a-z0-9-]{1,32}$/.test(user.key)) return null;
    if (keys.has(user.key)) return null;
    keys.add(user.key);
    if (typeof user.display_name !== "string" || user.display_name.length < 1 || user.display_name.length > 40) return null;
    if (!Array.isArray(user.days) || user.days.length > 31) return null;
    if (!user.days.every((day) => isValidDay(day, payload.year, payload.month))) return null;
    if (new Set(user.days.map((day) => day.date)).size !== user.days.length) return null;
  }

  return `${payload.year}-${String(payload.month).padStart(2, "0")}`;
}

export class DuckCalendarStore extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      this.ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS calendars (
          month TEXT PRIMARY KEY,
          payload TEXT NOT NULL,
          updated_at TEXT NOT NULL
        )
      `);
    });
  }

  getCalendar(month) {
    const rows = this.ctx.storage.sql
      .exec("SELECT payload FROM calendars WHERE month = ?", month)
      .toArray();
    return rows.length === 0 ? null : rows[0].payload;
  }

  replaceCalendar(month, payload, updatedAt) {
    this.ctx.storage.sql.exec(
      `INSERT INTO calendars (month, payload, updated_at)
       VALUES (?, ?, ?)
       ON CONFLICT(month) DO UPDATE SET
         payload = excluded.payload,
         updated_at = excluded.updated_at`,
      month,
      payload,
      updatedAt,
    );
  }
}

async function handleCalendarApi(request, env) {
  const url = new URL(request.url);
  const stub = env.DUCK_CALENDAR_STORE.getByName("public-calendar");

  if (request.method === "GET" || request.method === "HEAD") {
    const month = url.searchParams.get("month") || "";
    if (!MONTH_PATTERN.test(month)) {
      return jsonResponse({ error: "month must use YYYY-MM" }, { status: 400 });
    }
    const storedPayload = await stub.getCalendar(month);
    if (storedPayload === null) {
      return jsonResponse({ error: "calendar not found", month }, { status: 404 });
    }
    const headers = {
      "cache-control": "public, max-age=60, stale-while-revalidate=300",
      "content-type": "application/json; charset=utf-8",
      "x-content-type-options": "nosniff",
    };
    return new Response(request.method === "HEAD" ? null : storedPayload, { headers });
  }

  if (request.method !== "PUT") {
    return jsonResponse({ error: "method not allowed" }, {
      status: 405,
      headers: { allow: "GET, HEAD, PUT" },
    });
  }

  if (!env.DUCK_CALENDAR_TOKEN) {
    console.error(JSON.stringify({ event: "duck_calendar_update", error: "missing_secret" }));
    return jsonResponse({ error: "calendar update is unavailable" }, { status: 503 });
  }

  const authorization = request.headers.get("authorization") || "";
  const providedToken = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!(await tokensMatch(providedToken, env.DUCK_CALENDAR_TOKEN))) {
    return jsonResponse({ error: "unauthorized" }, { status: 401 });
  }

  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > MAX_PAYLOAD_BYTES) {
    return jsonResponse({ error: "payload too large" }, { status: 413 });
  }

  const body = await request.arrayBuffer();
  if (body.byteLength > MAX_PAYLOAD_BYTES) {
    return jsonResponse({ error: "payload too large" }, { status: 413 });
  }

  let payload;
  try {
    payload = JSON.parse(new TextDecoder().decode(body));
  } catch {
    return jsonResponse({ error: "invalid JSON" }, { status: 400 });
  }

  const month = validatePayload(payload);
  if (month === null) {
    return jsonResponse({ error: "invalid calendar payload" }, { status: 400 });
  }

  await stub.replaceCalendar(month, JSON.stringify(payload), new Date().toISOString());
  console.log(JSON.stringify({ event: "duck_calendar_update", month, users: payload.users.length }));
  return jsonResponse({ updated: true, month });
}

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname === API_PATH) {
      return handleCalendarApi(request, env);
    }
    return env.ASSETS.fetch(request);
  },
};
