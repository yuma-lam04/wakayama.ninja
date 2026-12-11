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
const ACCOUNTARIUM_AUTH_PATH = "/api/accountarium/services";
// Cloudflare Workers の WebCrypto API は PBKDF2 の反復回数上限が 100,000 回のため上限値に合わせる。
const ACCOUNTARIUM_PASSWORD_ITERATIONS = 100000;
const ACCOUNTARIUM_SESSION_MS = 7 * 24 * 60 * 60 * 1000;
const ACCOUNTARIUM_TOKEN_MS = 30 * 60 * 1000;
const ACCOUNTARIUM_PENDING_MS = 7 * 24 * 60 * 60 * 1000;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DEFAULT_REGISTRATION = { flow: "basic", verification: "link", captcha: false };
const REGISTRATION_PATTERNS = {
  it: [{ flow: "steps", verification: "link", captcha: false }, { flow: "steps", verification: "code", captcha: false }],
  finance: [{ flow: "review", verification: "link", captcha: false }, { flow: "review", verification: "code", captcha: false }],
  public: [{ flow: "application", verification: "code", captcha: false }, { flow: "application", verification: "link", captcha: false }],
};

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
      this.ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS accounts (
          email_hash TEXT PRIMARY KEY,
          email TEXT NOT NULL,
          password_salt TEXT NOT NULL,
          password_hash TEXT NOT NULL,
          status TEXT NOT NULL,
          member_number TEXT NOT NULL UNIQUE,
          verification_hash TEXT,
          verification_expires_at INTEGER,
          verification_sent_at INTEGER,
          created_at INTEGER NOT NULL
        )
      `);
      this.ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS sessions (
          token_hash TEXT PRIMARY KEY,
          email_hash TEXT NOT NULL,
          expires_at INTEGER NOT NULL
        )
      `);
      this.ctx.storage.sql.exec("CREATE TABLE IF NOT EXISTS verification_attempts (email_hash TEXT PRIMARY KEY, attempts INTEGER NOT NULL)");
      // 期限掃除やトークン検索で全表スキャンにならないよう検索条件の列へインデックスを作成する。
      this.ctx.storage.sql.exec("CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions (expires_at)");
      this.ctx.storage.sql.exec("CREATE INDEX IF NOT EXISTS idx_sessions_email_hash ON sessions (email_hash)");
      this.ctx.storage.sql.exec("CREATE INDEX IF NOT EXISTS idx_accounts_verification_hash ON accounts (verification_hash)");
      this.ctx.storage.sql.exec("CREATE INDEX IF NOT EXISTS idx_accounts_status_created_at ON accounts (status, created_at)");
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

  cleanExpired(now) {
    this.ctx.storage.sql.exec("DELETE FROM sessions WHERE expires_at <= ?", now);
    this.ctx.storage.sql.exec("DELETE FROM accounts WHERE status = 'pending' AND created_at <= ?", now - ACCOUNTARIUM_PENDING_MS);
    // 保留中アカウントが存在しないメールアドレスの試行履歴を残さないように削除する。
    this.ctx.storage.sql.exec("DELETE FROM verification_attempts WHERE email_hash NOT IN (SELECT email_hash FROM accounts WHERE status = 'pending')");
  }

  beginSignup(account) {
    this.cleanExpired(account.now);
    const rows = this.ctx.storage.sql.exec(
      "SELECT status FROM accounts WHERE email_hash = ?", account.emailHash,
    ).toArray();
    if (rows.length > 0) return { created: false, status: rows[0].status };
    this.ctx.storage.sql.exec(
      `INSERT INTO accounts (
        email_hash, email, password_salt, password_hash, status, member_number,
        verification_hash, verification_expires_at, verification_sent_at, created_at
      ) VALUES (?, ?, ?, ?, 'pending', ?, ?, ?, ?, ?)`,
      account.emailHash, account.email, account.passwordSalt, account.passwordHash,
      account.memberNumber, account.verificationHash, account.verificationExpiresAt,
      account.now, account.now,
    );
    return { created: true, status: "pending", email: account.email };
  }

  cancelPendingSignup(emailHash) {
    // 確認メールの送信に失敗した仮登録を破棄し、同一メールで再登録できるようにする。
    this.ctx.storage.sql.exec("DELETE FROM accounts WHERE email_hash = ? AND status = 'pending'", emailHash);
  }

  renewVerification(emailHash, verificationHash, verificationExpiresAt, now) {
    this.cleanExpired(now);
    const rows = this.ctx.storage.sql.exec(
      "SELECT email, status, verification_sent_at FROM accounts WHERE email_hash = ?", emailHash,
    ).toArray();
    if (rows.length === 0 || rows[0].status !== "pending") return null;
    if (rows[0].verification_sent_at > now - 60 * 1000) return { retryAfter: 60 };
    this.ctx.storage.sql.exec(
      `UPDATE accounts
       SET verification_hash = ?, verification_expires_at = ?, verification_sent_at = ?
       WHERE email_hash = ?`,
      verificationHash, verificationExpiresAt, now, emailHash,
    );
    return { email: rows[0].email };
  }

  getAccount(emailHash, now) {
    // 読み取り専用クエリでは DELETE を走らせず、期限切れの仮登録だけを WHERE 句で除外する。
    const rows = this.ctx.storage.sql.exec(
      `SELECT email_hash, password_salt, password_hash, status, member_number FROM accounts
       WHERE email_hash = ? AND (status != 'pending' OR created_at > ?)`,
      emailHash,
      now - ACCOUNTARIUM_PENDING_MS,
    ).toArray();
    return rows.length === 0 ? null : rows[0];
  }

  confirmVerification(verificationHash, sessionHash, sessionExpiresAt, now, expectedEmailHash = null) {
    this.cleanExpired(now);
    // code 方式では指定メールアドレスの email_hash も一致する保留アカウントだけを確認対象にする。
    const rows = expectedEmailHash !== null
      ? this.ctx.storage.sql.exec(
        `SELECT email_hash, member_number FROM accounts
         WHERE status = 'pending' AND verification_hash = ? AND verification_expires_at > ? AND email_hash = ?`,
        verificationHash, now, expectedEmailHash,
      ).toArray()
      : this.ctx.storage.sql.exec(
        `SELECT email_hash, member_number FROM accounts
         WHERE status = 'pending' AND verification_hash = ? AND verification_expires_at > ?`,
        verificationHash, now,
      ).toArray();
    if (rows.length === 0) return null;
    const account = rows[0];
    this.ctx.storage.sql.exec(
      `UPDATE accounts SET status = 'verified', verification_hash = NULL,
       verification_expires_at = NULL WHERE email_hash = ?`,
      account.email_hash,
    );
    this.ctx.storage.sql.exec("DELETE FROM verification_attempts WHERE email_hash = ?", account.email_hash);
    this.ctx.storage.sql.exec(
      "INSERT INTO sessions (token_hash, email_hash, expires_at) VALUES (?, ?, ?)",
      sessionHash, account.email_hash, sessionExpiresAt,
    );
    return { memberNumber: account.member_number };
  }

  consumeVerificationAttempt(emailHash) {
    const rows = this.ctx.storage.sql.exec("SELECT attempts FROM verification_attempts WHERE email_hash = ?", emailHash).toArray();
    const attempts = rows.length === 0 ? 1 : rows[0].attempts + 1;
    this.ctx.storage.sql.exec("INSERT INTO verification_attempts (email_hash, attempts) VALUES (?, ?) ON CONFLICT(email_hash) DO UPDATE SET attempts = excluded.attempts", emailHash, attempts);
    return attempts <= 5;
  }

  createSession(emailHash, sessionHash, sessionExpiresAt, now) {
    this.cleanExpired(now);
    const rows = this.ctx.storage.sql.exec(
      "SELECT member_number FROM accounts WHERE email_hash = ? AND status = 'verified'", emailHash,
    ).toArray();
    if (rows.length === 0) return null;
    this.ctx.storage.sql.exec(
      "INSERT INTO sessions (token_hash, email_hash, expires_at) VALUES (?, ?, ?)", sessionHash, emailHash, sessionExpiresAt,
    );
    return { memberNumber: rows[0].member_number };
  }

  getSession(sessionHash, now) {
    // 読み取り専用クエリでは DELETE を走らせず、セッション有効期限を WHERE 句で判定する。
    const rows = this.ctx.storage.sql.exec(
      `SELECT accounts.member_number FROM sessions JOIN accounts USING(email_hash)
       WHERE sessions.token_hash = ? AND sessions.expires_at > ? AND accounts.status = 'verified'`,
      sessionHash,
      now,
    ).toArray();
    return rows.length === 0 ? null : { memberNumber: rows[0].member_number };
  }

  deleteSession(sessionHash) {
    this.ctx.storage.sql.exec("DELETE FROM sessions WHERE token_hash = ?", sessionHash);
  }

  deleteAccount(sessionHash, now) {
    this.cleanExpired(now);
    const rows = this.ctx.storage.sql.exec("SELECT email_hash FROM sessions WHERE token_hash = ?", sessionHash).toArray();
    if (rows.length === 0) return false;
    this.ctx.storage.sql.exec("DELETE FROM sessions WHERE email_hash = ?", rows[0].email_hash);
    this.ctx.storage.sql.exec("DELETE FROM accounts WHERE email_hash = ?", rows[0].email_hash);
    // 退会時に該当アカウントの試行回数レコードも明示的に削除する。
    this.ctx.storage.sql.exec("DELETE FROM verification_attempts WHERE email_hash = ?", rows[0].email_hash);
    return true;
  }
}

export class AccountariumAuthRateLimit extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      this.ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS attempts (
          action TEXT PRIMARY KEY,
          window_started INTEGER NOT NULL,
          requests INTEGER NOT NULL
        )
      `);
    });
  }

  consume(action, now, limit, windowMs) {
    const windowStarted = now - (now % windowMs);
    const rows = this.ctx.storage.sql.exec("SELECT window_started, requests FROM attempts WHERE action = ?", action).toArray();
    if (rows.length === 0 || rows[0].window_started !== windowStarted) {
      this.ctx.storage.sql.exec(
        `INSERT INTO attempts (action, window_started, requests) VALUES (?, ?, 1)
         ON CONFLICT(action) DO UPDATE SET window_started = excluded.window_started, requests = excluded.requests`, action, windowStarted,
      );
      return true;
    }
    if (rows[0].requests >= limit) return false;
    this.ctx.storage.sql.exec("UPDATE attempts SET requests = requests + 1 WHERE action = ?", action);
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

function base64Url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function randomSecret(bytes = 32) {
  const value = new Uint8Array(bytes);
  crypto.getRandomValues(value);
  return base64Url(value);
}

async function sha256(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return base64Url(new Uint8Array(digest));
}

async function passwordHash(password, salt) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const derived = await crypto.subtle.deriveBits({
    name: "PBKDF2", hash: "SHA-256", salt: new TextEncoder().encode(salt), iterations: ACCOUNTARIUM_PASSWORD_ITERATIONS,
  }, key, 256);
  return base64Url(new Uint8Array(derived));
}

function secureTextMatch(left, right) {
  const encoder = new TextEncoder();
  const leftBytes = encoder.encode(left);
  const rightBytes = encoder.encode(right);
  return leftBytes.byteLength === rightBytes.byteLength && crypto.subtle.timingSafeEqual(leftBytes, rightBytes);
}

function normalizeEmail(value) {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  return email.length <= 254 && EMAIL_PATTERN.test(email) ? email : null;
}

function validPassword(value) {
  return typeof value === "string" && value.length >= 12 && value.length <= 128;
}

function escapeHtml(value) {
  return value.replace(/[&<>'"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[character]);
}

function formatEmailDisplayName(value) {
  // From 表示名は HTML エスケープせず、改行除去と RFC 5322 特殊文字のクォートのみ行う。
  const cleaned = String(value).replace(/[\r\n]+/g, "").trim();
  if (!/[()<>@,;:\\".\[\]]/.test(cleaned)) return cleaned;
  return `"${cleaned.replace(/([\\"])/g, "\\$1")}"`;
}

function cookieName(serviceId) {
  return `accountarium_session_${serviceId}`;
}

function readCookie(request, name) {
  const cookies = request.headers.get("cookie") || "";
  const found = cookies.split(";").map((entry) => entry.trim()).find((entry) => entry.startsWith(`${name}=`));
  if (!found) return null;
  // 不正な % エンコードを含む Cookie で URIError (500) が発生しないようにする。
  try {
    return decodeURIComponent(found.slice(name.length + 1));
  } catch {
    return null;
  }
}

function sessionCookie(serviceId, value, expiresAt) {
  // Cookie の送信範囲を対象サービスの認証 API パス配下へ限定する。
  return `${cookieName(serviceId)}=${encodeURIComponent(value)}; Path=/api/accountarium/services/${serviceId}/; Max-Age=${Math.floor((expiresAt - Date.now()) / 1000)}; Secure; HttpOnly; SameSite=Strict`;
}

function clearSessionCookie(serviceId) {
  return `${cookieName(serviceId)}=; Path=/api/accountarium/services/${serviceId}/; Max-Age=0; Secure; HttpOnly; SameSite=Strict`;
}

function requiresSameOrigin(request) {
  const origin = request.headers.get("origin");
  return origin === new URL(request.url).origin;
}

async function readSmallJson(request) {
  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > ACCOUNTARIUM_MAX_PAYLOAD_BYTES) return null;
  const body = await request.arrayBuffer();
  if (body.byteLength > ACCOUNTARIUM_MAX_PAYLOAD_BYTES) return null;
  try {
    const value = JSON.parse(new TextDecoder().decode(body));
    return value && typeof value === "object" && !Array.isArray(value) ? value : null;
  } catch {
    return null;
  }
}

async function sendVerificationEmail(env, service, serviceId, email, token) {
  if (!env.RESEND_API_KEY) return false;
  const isCode = (service.registration || DEFAULT_REGISTRATION).verification === "code";
  const link = `https://wakayama.ninja/accountarium/s/${serviceId}/#confirm=${encodeURIComponent(token)}`;
  const fromDisplayName = formatEmailDisplayName(service.name);
  const serviceNameHtml = escapeHtml(service.name);
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      authorization: `Bearer ${env.RESEND_API_KEY}`,
      "content-type": "application/json",
      "user-agent": "wakayama.ninja-accountarium",
      "idempotency-key": `accountarium-${serviceId}-${await sha256(token)}`,
    },
    body: JSON.stringify({
      from: fromDisplayName ? `${fromDisplayName} <noreply@accounts.wakayama.ninja>` : "noreply@accounts.wakayama.ninja",
      to: [email],
      subject: `${service.name} のメールアドレスを確認してください`,
      html: isCode ? `<p>${serviceNameHtml} の確認コード: <strong>${token}</strong></p><p>10分間、一度だけ使えます。</p>` : `<p>${serviceNameHtml} への登録を確認します。</p><p><a href="${link}">メールアドレスを確認する</a></p><p>30分間、一度だけ使えます。</p>`,
      text: isCode ? `${service.name} の確認コード: ${token}\n10分間、一度だけ使えます。` : `${service.name} への登録を確認します。\n${link}\n30分間、一度だけ使えます。`,
    }),
  });
  return response.ok;
}

function verificationValue(service) {
  return (service.registration || DEFAULT_REGISTRATION).verification === "code" ? String(randomIndex(1000000)).padStart(6, "0") : randomSecret();
}

async function verifyTurnstile(env, request, token) {
  if (!env.TURNSTILE_SECRET || typeof token !== "string" || token.length < 1 || token.length > 2048) return false;
  const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ secret: env.TURNSTILE_SECRET, response: token, remoteip: request.headers.get("CF-Connecting-IP") || undefined }),
  });
  const result = response.ok ? await response.json() : null;
  return result?.success === true && result.action === "accountarium_signup" && result.hostname === "wakayama.ninja";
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

function randomIndex(length) {
  const value = new Uint32Array(1);
  crypto.getRandomValues(value);
  return value[0] % length;
}

function chooseRegistration(genre, env) {
  const patterns = REGISTRATION_PATTERNS[genre] || [DEFAULT_REGISTRATION];
  const selected = { ...patterns[randomIndex(patterns.length)] };
  if (env.TURNSTILE_SITE_KEY && env.TURNSTILE_SECRET && randomIndex(3) === 0) {
    selected.captcha = true;
    selected.turnstileSiteKey = env.TURNSTILE_SITE_KEY;
  }
  return selected;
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
    // 保存済みサービス定義は不変のため、200 応答のみ短時間の公開キャッシュを許可する。
    return accountariumJson(request.method === "HEAD" ? null : JSON.parse(storedPayload), {
      headers: { "cache-control": "public, max-age=300" },
    });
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
    const savedService = {
      id, createdAt: new Date().toISOString(), templateVersion: 2, ...service,
      registration: chooseRegistration(service.genre, env),
    };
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

async function handleAccountariumAuth(request, env, serviceId, action) {
  const serviceStore = env.ACCOUNTARIUM_SERVICE_STORE.getByName(serviceId);
  const storedService = await serviceStore.getService();
  if (storedService === null) return accountariumJson({ error: "service not found" }, { status: 404 });
  const service = JSON.parse(storedService);
  const now = Date.now();

  if (action === "session" && request.method === "GET") {
    const token = readCookie(request, cookieName(serviceId));
    if (!token) return accountariumJson({ signedIn: false });
    const session = await serviceStore.getSession(await sha256(token), now);
    return accountariumJson(session ? { signedIn: true, memberNumber: session.memberNumber } : { signedIn: false });
  }

  if (!requiresSameOrigin(request)) return accountariumJson({ error: "invalid origin" }, { status: 403 });
  if (action === "logout" && request.method === "POST") {
    const token = readCookie(request, cookieName(serviceId));
    if (token) await serviceStore.deleteSession(await sha256(token));
    return accountariumJson({ signedOut: true }, { headers: { "set-cookie": clearSessionCookie(serviceId) } });
  }

  if (action === "account" && request.method === "DELETE") {
    const token = readCookie(request, cookieName(serviceId));
    if (!token || !(await serviceStore.deleteAccount(await sha256(token), now))) {
      return accountariumJson({ error: "authentication required" }, { status: 401 });
    }
    return accountariumJson({ deleted: true }, { headers: { "set-cookie": clearSessionCookie(serviceId) } });
  }

  if (action === "confirm" && request.method === "POST") {
    const body = await readSmallJson(request);
    const codeMode = (service.registration || DEFAULT_REGISTRATION).verification === "code";
    if (!body || typeof body.token !== "string" || (codeMode ? !/^\d{6}$/.test(body.token) : body.token.length < 32 || body.token.length > 128)) {
      return accountariumJson({ error: "invalid confirmation" }, { status: 400 });
    }
    const verificationHash = await sha256(body.token);
    const codeEmail = codeMode ? normalizeEmail(body.email) : null;
    // code 方式では試行回数カウントと同じ email_hash を confirmVerification へ渡して検証する。
    const codeEmailHash = codeEmail ? await sha256(codeEmail) : null;
    if (codeMode && (!codeEmailHash || !(await serviceStore.consumeVerificationAttempt(codeEmailHash)))) {
      return accountariumJson({ error: "confirmation link is invalid or expired" }, { status: 400 });
    }
    const sessionToken = randomSecret();
    const expiresAt = now + ACCOUNTARIUM_SESSION_MS;
    const confirmed = await serviceStore.confirmVerification(verificationHash, await sha256(sessionToken), expiresAt, now, codeEmailHash);
    if (!confirmed) return accountariumJson({ error: "confirmation link is invalid or expired" }, { status: 400 });
    return accountariumJson({ signedIn: true, memberNumber: confirmed.memberNumber }, {
      headers: { "set-cookie": sessionCookie(serviceId, sessionToken, expiresAt) },
    });
  }

  const body = await readSmallJson(request);
  if (!body) return accountariumJson({ error: "invalid request" }, { status: 400 });
  const email = normalizeEmail(body.email);
  if (!email) return accountariumJson({ error: "invalid request" }, { status: 400 });
  const emailHash = await sha256(email);
  const emailLimit = env.ACCOUNTARIUM_AUTH_RATE_LIMIT.getByName(`email-${emailHash}`);
  const ipLimit = env.ACCOUNTARIUM_AUTH_RATE_LIMIT.getByName(`ip-${await clientKey(request)}`);

  if (action === "signup" && request.method === "POST") {
    if (!validPassword(body.password) || body.password !== body.passwordConfirmation || body.agreed !== true) {
      return accountariumJson({ error: "invalid request" }, { status: 400 });
    }
    // IP 制限と CAPTCHA を先に評価し、未通過リクエストで第三者の 24 時間メール送信枠が消費されないようにする。
    if (!(await ipLimit.consume("signup", now, 5, 10 * 60 * 1000))) {
      return accountariumJson({ error: "try again later" }, { status: 429 });
    }
    if ((service.registration || DEFAULT_REGISTRATION).captcha && !(await verifyTurnstile(env, request, body.turnstileToken))) {
      return accountariumJson({ error: "verification is required" }, { status: 400 });
    }
    if (!(await emailLimit.consume("email-send", now, 5, 24 * 60 * 60 * 1000))) {
      return accountariumJson({ error: "try again later" }, { status: 429 });
    }
    const salt = randomSecret(16);
    const verificationToken = verificationValue(service);
    const started = await serviceStore.beginSignup({
      email, emailHash, passwordSalt: salt, passwordHash: await passwordHash(body.password, salt),
      memberNumber: `AC-${randomSecret(8).toUpperCase()}`, verificationHash: await sha256(verificationToken),
      verificationExpiresAt: now + (service.registration?.verification === "code" ? 10 * 60 * 1000 : ACCOUNTARIUM_TOKEN_MS), now,
    });
    if (started.created && !(await sendVerificationEmail(env, service, serviceId, email, verificationToken))) {
      // メール送信失敗時は仮登録を取り消し、同一メールで再試行したときに再送できるようにする。
      await serviceStore.cancelPendingSignup(emailHash);
      return accountariumJson({ error: "verification email is unavailable" }, { status: 503 });
    }
    return accountariumJson({ accepted: true, message: "確認メールを送信しました。届かない場合は再送してください。" }, { status: 202 });
  }

  if (action === "resend" && request.method === "POST") {
    // 送信元 IP 制限をメールアドレス単位の送信枠より先に評価する。
    if (!(await ipLimit.consume("resend", now, 5, 10 * 60 * 1000)) || !(await emailLimit.consume("email-send", now, 5, 24 * 60 * 60 * 1000))) {
      return accountariumJson({ error: "try again later" }, { status: 429 });
    }
    const verificationToken = verificationValue(service);
    const result = await serviceStore.renewVerification(emailHash, await sha256(verificationToken), now + (service.registration?.verification === "code" ? 10 * 60 * 1000 : ACCOUNTARIUM_TOKEN_MS), now);
    if (result?.email && !(await sendVerificationEmail(env, service, serviceId, result.email, verificationToken))) {
      return accountariumJson({ error: "verification email is unavailable" }, { status: 503 });
    }
    return accountariumJson({ accepted: true, message: "確認メールを送信しました。届かない場合は少し待ってから再送してください。" }, { status: 202 });
  }

  if (action === "login" && request.method === "POST") {
    if (!validPassword(body.password) || !(await ipLimit.consume("login", now, 10, 10 * 60 * 1000))) {
      return accountariumJson({ error: "invalid credentials" }, { status: 401 });
    }
    const account = await serviceStore.getAccount(emailHash, now);
    if (!account || account.status !== "verified" || !secureTextMatch(await passwordHash(body.password, account.password_salt), account.password_hash)) {
      return accountariumJson({ error: "invalid credentials" }, { status: 401 });
    }
    const sessionToken = randomSecret();
    const expiresAt = now + ACCOUNTARIUM_SESSION_MS;
    const session = await serviceStore.createSession(emailHash, await sha256(sessionToken), expiresAt, now);
    return accountariumJson({ signedIn: true, memberNumber: session.memberNumber }, {
      headers: { "set-cookie": sessionCookie(serviceId, sessionToken, expiresAt) },
    });
  }

  return accountariumJson({ error: "method not allowed" }, { status: 405 });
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
    const authMatch = /^\/api\/accountarium\/services\/([abcdefghjkmnpqrstuvwxyz23456789]{12})\/(signup|resend|confirm|login|logout|session|account)$/.exec(pathname);
    if (authMatch) return handleAccountariumAuth(request, env, authMatch[1], authMatch[2]);
    if (pathname === ACCOUNTARIUM_API_PATH || pathname.startsWith(`${ACCOUNTARIUM_API_PATH}/`)) {
      return handleAccountariumApi(request, env);
    }
    const serviceMatch = /^\/accountarium\/s\/([abcdefghjkmnpqrstuvwxyz23456789]{12})\/?$/.exec(pathname);
    if (serviceMatch) return handleAccountariumServicePage(request, env, serviceMatch[1]);
    return env.ASSETS.fetch(request);
  },
};
