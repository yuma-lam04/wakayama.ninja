import { DurableObject } from "cloudflare:workers";

const API_PATH = "/api/duck-calendar";
const ACCOUNTARIUM_API_PATH = "/api/accountarium/services";
const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;
const MAX_PAYLOAD_BYTES = 128 * 1024;
const ACCOUNTARIUM_MAX_PAYLOAD_BYTES = 8 * 1024;
const ACCOUNTARIUM_ID_PATTERN = /^[abcdefghjkmnpqrstuvwxyz23456789]{12}$/;
const ACCOUNTARIUM_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
const ACCOUNTARIUM_GENRES = new Set(["it", "finance", "public"]);
const ACCOUNTARIUM_GENRE_TYPES = {
  it: "DIGITAL SERVICE",
  finance: "MEMBERSHIP DESK",
  public: "PUBLIC-STYLE OFFICE",
};
const ACCOUNTARIUM_THEMES = new Set([
  "#256A8A|#E3F2F8|logo-grid", "#40704F|#E8F0EA|logo-bars", "#5B6475|#EEF0F4|logo-grid",
  "#7A5C33|#F7F0E5|logo-seal", "#4A6A60|#EAF1EE|logo-bars", "#6A566E|#F2EDF3|logo-seal",
  "#52667B|#EBEFF3|logo-seal", "#6C6652|#F2F0E9|logo-bars", "#6D5B5B|#F4EEEE|logo-seal",
]);
const ACCOUNTARIUM_RATE_LIMIT = { limit: 8, windowMs: 10 * 60 * 1000 };
const ACCOUNTARIUM_REQUEST_ID_PATTERN = /^[a-z0-9-]{16,64}$/i;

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

export class AccountariumServiceStore extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      this.ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS service (
          id TEXT PRIMARY KEY,
          payload TEXT NOT NULL,
          created_at TEXT NOT NULL
        )
      `);
    });
  }

  getService() {
    const rows = this.ctx.storage.sql.exec("SELECT payload FROM service WHERE id = 'service'").toArray();
    return rows.length === 0 ? null : rows[0].payload;
  }

  createService(payload, createdAt) {
    const existing = this.ctx.storage.sql.exec("SELECT id FROM service WHERE id = 'service'").toArray();
    if (existing.length > 0) return false;
    this.ctx.storage.sql.exec(
      "INSERT INTO service (id, payload, created_at) VALUES ('service', ?, ?)",
      payload,
      createdAt,
    );
    return true;
  }
}

export class AccountariumRateLimit extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      this.ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS rate_limit (
          id TEXT PRIMARY KEY,
          window_started INTEGER NOT NULL,
          requests INTEGER NOT NULL
        )
      `);
      this.ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS idempotency (
          request_id TEXT PRIMARY KEY,
          service_id TEXT NOT NULL
        )
      `);
    });
  }

  consume(now, limit, windowMs) {
    const windowStarted = now - (now % windowMs);
    const rows = this.ctx.storage.sql.exec("SELECT window_started, requests FROM rate_limit WHERE id = 'current'").toArray();
    if (rows.length === 0 || rows[0].window_started !== windowStarted) {
      this.ctx.storage.sql.exec(
        `INSERT INTO rate_limit (id, window_started, requests) VALUES ('current', ?, 1)
         ON CONFLICT(id) DO UPDATE SET window_started = excluded.window_started, requests = excluded.requests`,
        windowStarted,
      );
      return true;
    }
    if (rows[0].requests >= limit) return false;
    this.ctx.storage.sql.exec("UPDATE rate_limit SET requests = requests + 1 WHERE id = 'current'");
    return true;
  }

  getSavedServiceId(requestId) {
    const rows = this.ctx.storage.sql.exec("SELECT service_id FROM idempotency WHERE request_id = ?", requestId).toArray();
    return rows.length === 0 ? null : rows[0].service_id;
  }

  saveServiceId(requestId, serviceId) {
    this.ctx.storage.sql.exec("INSERT OR IGNORE INTO idempotency (request_id, service_id) VALUES (?, ?)", requestId, serviceId);
  }
}

function accountariumJson(payload, init = {}) {
  return jsonResponse(payload, {
    ...init,
    headers: { "cache-control": "no-store", ...init.headers },
  });
}

function isAccountariumText(value, maxLength) {
  return typeof value === "string" && value.length >= 1 && value.length <= maxLength && !/[<>]/.test(value);
}

function validateAccountariumService(payload) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return null;
  if (!ACCOUNTARIUM_GENRES.has(payload.genre) || payload.type !== ACCOUNTARIUM_GENRE_TYPES[payload.genre]) return null;
  if (!["name", "description", "guide", "flow"].every((key) => isAccountariumText(payload[key], key === "description" ? 180 : 80))) return null;
  if (!payload.theme || typeof payload.theme !== "object" || Array.isArray(payload.theme)) return null;
  const themeKey = `${payload.theme.accent}|${payload.theme.soft}|${payload.theme.logo}`;
  if (!ACCOUNTARIUM_THEMES.has(themeKey)) return null;
  return {
    genre: payload.genre,
    type: payload.type,
    name: payload.name,
    description: payload.description,
    guide: payload.guide,
    flow: payload.flow,
    theme: { accent: payload.theme.accent, soft: payload.theme.soft, logo: payload.theme.logo },
  };
}

function createAccountariumId() {
  const values = new Uint8Array(12);
  crypto.getRandomValues(values);
  return Array.from(values, (value) => ACCOUNTARIUM_ALPHABET[value % ACCOUNTARIUM_ALPHABET.length]).join("");
}

async function clientKey(request) {
  const value = request.headers.get("CF-Connecting-IP") || "local";
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function handleAccountariumApi(request, env) {
  const url = new URL(request.url);
  const resource = url.pathname.slice(ACCOUNTARIUM_API_PATH.length).replace(/^\/+|\/+$/g, "");

  if (request.method === "GET" || request.method === "HEAD") {
    if (!ACCOUNTARIUM_ID_PATTERN.test(resource)) {
      return accountariumJson({ error: "service not found" }, { status: 404 });
    }
    const storedPayload = await env.ACCOUNTARIUM_SERVICE_STORE.getByName(resource).getService();
    if (storedPayload === null) return accountariumJson({ error: "service not found" }, { status: 404 });
    return accountariumJson(request.method === "HEAD" ? null : JSON.parse(storedPayload));
  }

  if (request.method !== "POST" || resource) {
    return accountariumJson({ error: "method not allowed" }, {
      status: 405,
      headers: { allow: "GET, HEAD, POST" },
    });
  }

  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > ACCOUNTARIUM_MAX_PAYLOAD_BYTES) {
    return accountariumJson({ error: "payload too large" }, { status: 413 });
  }
  const body = await request.arrayBuffer();
  if (body.byteLength > ACCOUNTARIUM_MAX_PAYLOAD_BYTES) {
    return accountariumJson({ error: "payload too large" }, { status: 413 });
  }

  let input;
  try {
    input = JSON.parse(new TextDecoder().decode(body));
  } catch {
    return accountariumJson({ error: "invalid JSON" }, { status: 400 });
  }
  const service = validateAccountariumService(input);
  if (service === null) return accountariumJson({ error: "invalid service payload" }, { status: 400 });

  const requestId = request.headers.get("x-accountarium-request-id") || "";
  if (!ACCOUNTARIUM_REQUEST_ID_PATTERN.test(requestId)) {
    return accountariumJson({ error: "invalid request id" }, { status: 400 });
  }
  const rateLimit = env.ACCOUNTARIUM_RATE_LIMIT.getByName(await clientKey(request));
  const existingId = await rateLimit.getSavedServiceId(requestId);
  if (existingId !== null) return accountariumJson({ id: existingId, url: `/accountarium/s/${existingId}/` }, { status: 201 });

  const allowed = await rateLimit.consume(Date.now(), ACCOUNTARIUM_RATE_LIMIT.limit, ACCOUNTARIUM_RATE_LIMIT.windowMs);
  if (!allowed) return accountariumJson({ error: "too many service creations" }, { status: 429 });

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const id = createAccountariumId();
    const savedService = { id, createdAt: new Date().toISOString(), templateVersion: 1, ...service };
    const created = await env.ACCOUNTARIUM_SERVICE_STORE
      .getByName(id)
      .createService(JSON.stringify(savedService), savedService.createdAt);
    if (created) {
      await rateLimit.saveServiceId(requestId, id);
      return accountariumJson({ id, url: `/accountarium/s/${id}/` }, { status: 201 });
    }
  }

  return accountariumJson({ error: "service creation is unavailable" }, { status: 503 });
}

async function handleAccountariumServicePage(request, env, serviceId) {
  if (request.method !== "GET" && request.method !== "HEAD") return new Response("method not allowed", { status: 405 });
  const storedPayload = await env.ACCOUNTARIUM_SERVICE_STORE.getByName(serviceId).getService();
  if (storedPayload === null) return new Response("not found", { status: 404 });
  const assetUrl = new URL(request.url);
  assetUrl.pathname = "/accountarium/";
  return env.ASSETS.fetch(new Request(assetUrl, request));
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
    const pathname = new URL(request.url).pathname;
    if (pathname === API_PATH) {
      return handleCalendarApi(request, env);
    }
    if (pathname === ACCOUNTARIUM_API_PATH || pathname.startsWith(`${ACCOUNTARIUM_API_PATH}/`)) {
      return handleAccountariumApi(request, env);
    }
    const serviceMatch = /^\/accountarium\/s\/([abcdefghjkmnpqrstuvwxyz23456789]{12})\/?$/.exec(pathname);
    if (serviceMatch) return handleAccountariumServicePage(request, env, serviceMatch[1]);
    return env.ASSETS.fetch(request);
  },
};
