import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { webcrypto, timingSafeEqual } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import vm from "node:vm";

const deliveredEmails = [];
let customFetch = null;
const context = vm.createContext({
  Headers, Request, Response, URL, TextEncoder, TextDecoder, btoa,
  console: { log() {}, error() {} },
  crypto: {
    subtle: {
      digest: (...args) => webcrypto.subtle.digest(...args),
      timingSafeEqual: (left, right) => timingSafeEqual(Buffer.from(left), Buffer.from(right)),
      importKey: (...args) => webcrypto.subtle.importKey(...args),
      deriveBits: async (algorithm, ...args) => {
        // Cloudflare Workers の WebCrypto 上限（100,000 回）を超える PBKDF2 呼び出しを再現して検知する。
        if (algorithm?.name === "PBKDF2" && algorithm.iterations > 100000) {
          throw new DOMException("PBKDF2 iterations exceed 100000", "NotSupportedError");
        }
        return webcrypto.subtle.deriveBits(algorithm, ...args);
      },
    },
    getRandomValues(values) { return webcrypto.getRandomValues(values); },
  },
  fetch: async (url, options) => {
    if (customFetch) return customFetch(url, options);
    deliveredEmails.push(JSON.parse(options.body));
    return new Response(JSON.stringify({ id: "mail-1" }), { status: 200 });
  },
});
const worker = new vm.SourceTextModule(await readFile(new URL("../worker/main.mjs", import.meta.url), "utf8"), { context });
await worker.link((specifier) => {
  assert.equal(specifier, "cloudflare:workers");
  return new vm.SyntheticModule(["DurableObject"], function () {
    // DurableObject 実クラスがコンストラクタで this.ctx / this.env を参照できるよう保持する。
    this.setExport("DurableObject", class {
      constructor(ctx, env) {
        this.ctx = ctx;
        this.env = env;
      }
    });
  }, { context });
});
await worker.evaluate();

function service() {
  return {
    genre: "it", type: "DIGITAL SERVICE", name: "紀州夜更かし接続ラボ",
    description: "日々の記録と小さな通知を、静かに預かるための架空サービスです。",
    guide: "利用者IDを発行します", flow: "メールアドレスから開始",
    theme: { accent: "#256A8A", soft: "#E3F2F8", logo: "logo-grid" },
  };
}

// Node.js 標準の node:sqlite を Cloudflare Durable Objects の ctx.storage.sql.exec 互換で包む。
function createSqlContext() {
  const db = new DatabaseSync(":memory:");
  const queries = [];
  const ctx = {
    blockConcurrencyWhile(fn) {
      return fn();
    },
    storage: {
      sql: {
        exec(query, ...params) {
          queries.push(query);
          const statement = db.prepare(query);
          const trimmed = query.trimStart().toUpperCase();
          const rows = /^(SELECT|PRAGMA|WITH|EXPLAIN)\b/.test(trimmed)
            ? statement.all(...params)
            : (statement.run(...params), []);
          return {
            toArray() {
              return rows;
            },
          };
        },
      },
    },
  };
  return { ctx, db, queries };
}

function storage() {
  const serviceStores = new Map();
  const rateLimits = new Map();
  const authRateLimits = new Map();
  const getOrCreate = (map, key, DurableClass) => {
    if (!map.has(key)) {
      const sql = createSqlContext();
      map.set(key, { ...sql, instance: new DurableClass(sql.ctx, {}) });
    }
    return map.get(key);
  };
  return {
    serviceStores,
    rateLimits,
    authRateLimits,
    get saved() {
      const map = new Map();
      for (const [id, entry] of serviceStores) {
        const payload = entry.instance.getService();
        if (payload !== null) map.set(id, payload);
      }
      return map;
    },
    env: {
      ACCOUNTARIUM_SERVICE_STORE: {
        getByName: (id) => getOrCreate(serviceStores, id, worker.namespace.AccountariumServiceStore).instance,
      },
      ACCOUNTARIUM_RATE_LIMIT: {
        getByName: (id) => getOrCreate(rateLimits, id, worker.namespace.AccountariumRateLimit).instance,
      },
      ACCOUNTARIUM_AUTH_RATE_LIMIT: {
        getByName: (id) => getOrCreate(authRateLimits, id, worker.namespace.AccountariumAuthRateLimit).instance,
      },
      ASSETS: { fetch: async (request) => new Response(request.url) },
    },
  };
}

function seedService(state, id, registration = { flow: "steps", verification: "code", captcha: false }, overrides = {}) {
  const createdAt = new Date().toISOString();
  const payload = {
    ...service(),
    ...overrides,
    id,
    createdAt,
    templateVersion: 2,
    registration,
  };
  const store = state.env.ACCOUNTARIUM_SERVICE_STORE.getByName(id);
  assert.equal(store.createService(JSON.stringify(payload), createdAt), true);
  return { id, payload, entry: state.serviceStores.get(id) };
}

function extractConfirmationToken(email) {
  const codeMatch = /確認コード:\s*(\d{6})/.exec(email.text);
  if (codeMatch) return codeMatch[1];
  const linkMatch = /#confirm=([^\s]+)/.exec(email.text);
  return linkMatch ? decodeURIComponent(linkMatch[1]) : null;
}

async function create(data, state, requestId = crypto.randomUUID()) {
  return worker.namespace.default.fetch(new Request("https://test.invalid/api/accountarium/services", {
    method: "POST", headers: { "content-type": "application/json", "CF-Connecting-IP": "203.0.113.1", "x-accountarium-request-id": requestId }, body: JSON.stringify(data),
  }), state.env);
}

test("サービスを保存し、固定URLのIDで同じ内容を取得できる", async () => {
  const state = storage();
  const created = await create(service(), state);
  assert.equal(created.status, 201);
  const result = await created.json();
  assert.match(result.id, /^[abcdefghjkmnpqrstuvwxyz23456789]{12}$/);
  assert.equal(result.url, `/accountarium/s/${result.id}/`);

  const read = await worker.namespace.default.fetch(new Request(`https://test.invalid/api/accountarium/services/${result.id}`), state.env);
  assert.equal(read.status, 200);
  const savedService = await read.json();
  assert.equal(savedService.id, result.id);
  assert.match(savedService.createdAt, /^\d{4}-\d{2}-\d{2}T/);
  assert.equal(savedService.templateVersion, 2);
  assert.match(savedService.registration.flow, /^(steps|review|application)$/);
  assert.match(savedService.registration.verification, /^(link|code)$/);
  assert.deepEqual({ ...savedService, id: undefined, createdAt: undefined, templateVersion: undefined, registration: undefined }, { ...service(), id: undefined, createdAt: undefined, templateVersion: undefined, registration: undefined });
});

test("同じ保存要求の再試行は同じ固定URLを返し、複製しない", async () => {
  const state = storage();
  const requestId = "23dc57fe-7c2d-4c36-8d79-0e9d37e28fc4";
  const first = await create(service(), state, requestId);
  const retry = await create(service(), state, requestId);
  assert.deepEqual(await retry.json(), await first.clone().json());
  assert.equal(state.saved.size, 1);
});

test("任意のテーマ値と未保存の固定URLは受け付けない", async () => {
  const state = storage();
  const unsafe = service();
  unsafe.theme.logo = "<svg onload=alert(1)>";
  assert.equal((await create(unsafe, state)).status, 400);
  unsafe.theme = service().theme;
  unsafe.name = "<svg>";
  assert.equal((await create(unsafe, state)).status, 400);
  const unknown = await worker.namespace.default.fetch(new Request("https://test.invalid/api/accountarium/services/abcdefghjkmn"), state.env);
  assert.equal(unknown.status, 404);
});

test("作成APIは同一接続元からの連続保存を制限する", async () => {
  const state = storage();
  for (let index = 0; index < 8; index += 1) assert.equal((await create(service(), state)).status, 201);
  assert.equal((await create(service(), state)).status, 429);
});

test("保存済みサービスの固定URLはAccountariumの静的画面を返す", async () => {
  const state = storage();
  const created = await create(service(), state);
  const { id } = await created.json();
  const page = await worker.namespace.default.fetch(new Request(`https://test.invalid/accountarium/s/${id}/`), state.env);
  assert.equal(page.status, 200);
  assert.equal(await page.text(), "https://test.invalid/accountarium/");
});

test("登録開始は確認メールを送れた場合だけ受理し、URLフラグメント用のリンクを作る", async () => {
  const state = storage();
  const created = await create(service(), state);
  const { id } = await created.json();
  deliveredEmails.length = 0;
  const response = await worker.namespace.default.fetch(new Request(`https://test.invalid/api/accountarium/services/${id}/signup`, {
    method: "POST",
    headers: { origin: "https://test.invalid", "content-type": "application/json", "CF-Connecting-IP": "203.0.113.1" },
    body: JSON.stringify({ email: "member@example.test", password: "long-password-123", passwordConfirmation: "long-password-123", agreed: true }),
  }), { ...state.env, RESEND_API_KEY: "test-key" });
  assert.equal(response.status, 202);
  assert.equal(deliveredEmails.length, 1);
  assert.match(deliveredEmails[0].html, /#confirm=|確認コード/);
});

test("PBKDF2反復回数がCloudflare Workers上限（100,000回以下）に収まりsignupとloginが成功する", async () => {
  const state = storage();
  const { id } = seedService(state, "pbkdf2test23", { flow: "steps", verification: "link", captcha: false });
  deliveredEmails.length = 0;

  const signup = await worker.namespace.default.fetch(new Request(`https://test.invalid/api/accountarium/services/${id}/signup`, {
    method: "POST",
    headers: { origin: "https://test.invalid", "content-type": "application/json", "CF-Connecting-IP": "203.0.113.1" },
    body: JSON.stringify({ email: "member@example.test", password: "long-password-123", passwordConfirmation: "long-password-123", agreed: true }),
  }), { ...state.env, RESEND_API_KEY: "test-key" });
  assert.equal(signup.status, 202);
  const token = extractConfirmationToken(deliveredEmails[0]);
  assert.ok(token);

  const confirm = await worker.namespace.default.fetch(new Request(`https://test.invalid/api/accountarium/services/${id}/confirm`, {
    method: "POST",
    headers: { origin: "https://test.invalid", "content-type": "application/json", "CF-Connecting-IP": "203.0.113.1" },
    body: JSON.stringify({ token }),
  }), state.env);
  assert.equal(confirm.status, 200);
  const confirmBody = await confirm.json();

  const login = await worker.namespace.default.fetch(new Request(`https://test.invalid/api/accountarium/services/${id}/login`, {
    method: "POST",
    headers: { origin: "https://test.invalid", "content-type": "application/json", "CF-Connecting-IP": "203.0.113.1" },
    body: JSON.stringify({ email: "member@example.test", password: "long-password-123" }),
  }), state.env);
  assert.equal(login.status, 200);
  const loginBody = await login.json();
  assert.equal(loginBody.signedIn, true);
  assert.equal(loginBody.memberNumber, confirmBody.memberNumber);

  const wrongPassword = await worker.namespace.default.fetch(new Request(`https://test.invalid/api/accountarium/services/${id}/login`, {
    method: "POST",
    headers: { origin: "https://test.invalid", "content-type": "application/json", "CF-Connecting-IP": "203.0.113.1" },
    body: JSON.stringify({ email: "member@example.test", password: "wrong-password-123" }),
  }), state.env);
  assert.equal(wrongPassword.status, 401);
});

test("code方式の確認コード検証は正規メールアドレスでのみ成功し別メールアドレスでの流用を拒否する", async () => {
  const state = storage();
  const { id, entry } = seedService(state, "cadetest2345", { flow: "steps", verification: "code", captcha: false });
  deliveredEmails.length = 0;

  const signup = await worker.namespace.default.fetch(new Request(`https://test.invalid/api/accountarium/services/${id}/signup`, {
    method: "POST",
    headers: { origin: "https://test.invalid", "content-type": "application/json", "CF-Connecting-IP": "203.0.113.10" },
    body: JSON.stringify({ email: "victim@example.test", password: "long-password-123", passwordConfirmation: "long-password-123", agreed: true }),
  }), { ...state.env, RESEND_API_KEY: "test-key" });
  assert.equal(signup.status, 202);
  const code = extractConfirmationToken(deliveredEmails[0]);
  assert.match(code, /^\d{6}$/);

  // 別メールアドレスを指定して正しい確認コードを送っても拒否される。
  const hijacked = await worker.namespace.default.fetch(new Request(`https://test.invalid/api/accountarium/services/${id}/confirm`, {
    method: "POST",
    headers: { origin: "https://test.invalid", "content-type": "application/json", "CF-Connecting-IP": "203.0.113.11" },
    body: JSON.stringify({ email: "attacker@example.test", token: code }),
  }), state.env);
  assert.equal(hijacked.status, 400);

  // 正規メールアドレスで正しい確認コードを送れば認証に成功し、試行履歴が消える。
  const confirmed = await worker.namespace.default.fetch(new Request(`https://test.invalid/api/accountarium/services/${id}/confirm`, {
    method: "POST",
    headers: { origin: "https://test.invalid", "content-type": "application/json", "CF-Connecting-IP": "203.0.113.10" },
    body: JSON.stringify({ email: "victim@example.test", token: code }),
  }), state.env);
  assert.equal(confirmed.status, 200);
  const body = await confirmed.json();
  assert.equal(body.signedIn, true);
  assert.match(body.memberNumber, /^AC-/);

  // cleanExpired が走った時点で、存在しない attacker 側の試行履歴も含め verification_attempts は空になる。
  const attempts = entry.db.prepare("SELECT * FROM verification_attempts").all();
  assert.equal(attempts.length, 0);
});

test("code方式で別メールアドレスを次々変えても対象コードを突破できず同一メール5回超過で拒否される", async () => {
  const state = storage();
  const { id } = seedService(state, "cabrute23456", { flow: "steps", verification: "code", captcha: false });
  deliveredEmails.length = 0;

  const signup = await worker.namespace.default.fetch(new Request(`https://test.invalid/api/accountarium/services/${id}/signup`, {
    method: "POST",
    headers: { origin: "https://test.invalid", "content-type": "application/json", "CF-Connecting-IP": "203.0.113.20" },
    body: JSON.stringify({ email: "target@example.test", password: "long-password-123", passwordConfirmation: "long-password-123", agreed: true }),
  }), { ...state.env, RESEND_API_KEY: "test-key" });
  assert.equal(signup.status, 202);
  const validCode = extractConfirmationToken(deliveredEmails[0]);
  const wrongCode = validCode === "000000" ? "111111" : "000000";

  // 攻撃者が別メールアドレスを毎回変えて正しいコードを送っても突破できない。
  for (let index = 0; index < 8; index += 1) {
    const attempt = await worker.namespace.default.fetch(new Request(`https://test.invalid/api/accountarium/services/${id}/confirm`, {
      method: "POST",
      headers: { origin: "https://test.invalid", "content-type": "application/json", "CF-Connecting-IP": "203.0.113.21" },
      body: JSON.stringify({ email: `other-${index}@example.test`, token: validCode }),
    }), state.env);
    assert.equal(attempt.status, 400);
  }

  // 同一メールアドレスで誤ったコードを 5 回試行した後は、6 回目に正しいコードを送っても拒否される。
  for (let index = 0; index < 5; index += 1) {
    const attempt = await worker.namespace.default.fetch(new Request(`https://test.invalid/api/accountarium/services/${id}/confirm`, {
      method: "POST",
      headers: { origin: "https://test.invalid", "content-type": "application/json", "CF-Connecting-IP": "203.0.113.20" },
      body: JSON.stringify({ email: "target@example.test", token: wrongCode }),
    }), state.env);
    assert.equal(attempt.status, 400);
  }

  const sixthAttempt = await worker.namespace.default.fetch(new Request(`https://test.invalid/api/accountarium/services/${id}/confirm`, {
    method: "POST",
    headers: { origin: "https://test.invalid", "content-type": "application/json", "CF-Connecting-IP": "203.0.113.20" },
    body: JSON.stringify({ email: "target@example.test", token: validCode }),
  }), state.env);
  assert.equal(sixthAttempt.status, 400);
});

test("cleanExpiredとdeleteAccountがverification_attemptsの不要レコードを削除する", async () => {
  const state = storage();
  const { id, entry } = seedService(state, "ceandb234567", { flow: "steps", verification: "code", captcha: false });
  const store = entry.instance;
  const now = Date.now();

  // pending アカウント 1 件と、未登録ダミーメールアドレスの試行履歴を作成する。
  store.beginSignup({
    email: "pending@example.test",
    emailHash: "hash-pending",
    passwordSalt: "salt",
    passwordHash: "hash",
    memberNumber: "AC-PENDING1",
    verificationHash: "ver-pending",
    verificationExpiresAt: now + 600_000,
    now,
  });
  store.consumeVerificationAttempt("hash-pending");
  store.consumeVerificationAttempt("hash-orphan");
  assert.equal(entry.db.prepare("SELECT COUNT(*) AS count FROM verification_attempts").get().count, 2);

  // 未登録メールアドレスの試行履歴だけが cleanExpired で削除され、有効な pending 分は残る。
  store.cleanExpired(now + 1000);
  assert.deepEqual(
    entry.db.prepare("SELECT email_hash FROM verification_attempts").all().map((row) => row.email_hash),
    ["hash-pending"],
  );

  // pending の保持期限（7日）を過ぎると pending アカウントと共に試行履歴も削除される。
  store.cleanExpired(now + 7 * 24 * 60 * 60 * 1000);
  assert.equal(entry.db.prepare("SELECT COUNT(*) AS count FROM accounts").get().count, 0);
  assert.equal(entry.db.prepare("SELECT COUNT(*) AS count FROM verification_attempts").get().count, 0);

  // deleteAccount でも sessions / accounts とあわせて verification_attempts 削除クエリを実行し行を消す。
  store.beginSignup({
    email: "member@example.test",
    emailHash: "hash-member",
    passwordSalt: "salt",
    passwordHash: "hash",
    memberNumber: "AC-MEMBER1",
    verificationHash: "ver-member",
    verificationExpiresAt: now + 600_000,
    now,
  });
  const confirmed = store.confirmVerification("ver-member", "session-member", now + 600_000, now, "hash-member");
  assert.equal(confirmed?.memberNumber, "AC-MEMBER1");
  store.consumeVerificationAttempt("hash-member");
  assert.equal(entry.db.prepare("SELECT COUNT(*) AS count FROM verification_attempts WHERE email_hash = ?").get("hash-member").count, 1);

  entry.queries.length = 0;
  assert.equal(store.deleteAccount("session-member", now + 1000), true);
  assert.equal(entry.db.prepare("SELECT COUNT(*) AS count FROM sessions WHERE email_hash = ?").get("hash-member").count, 0);
  assert.equal(entry.db.prepare("SELECT COUNT(*) AS count FROM accounts WHERE email_hash = ?").get("hash-member").count, 0);
  assert.equal(entry.db.prepare("SELECT COUNT(*) AS count FROM verification_attempts WHERE email_hash = ?").get("hash-member").count, 0);
  assert.ok(entry.queries.some((query) => query.includes("DELETE FROM verification_attempts WHERE email_hash = ?")));
  assert.ok(id);
});

test("不正なパーセントエンコードを含むCookieでも500にならず未認証扱いになる", async () => {
  const state = storage();
  const { id } = seedService(state, "badc22k23456", { flow: "steps", verification: "link", captcha: false });
  const malformedCookie = `accountarium_session_${id}=%E0%A4%A`;

  const session = await worker.namespace.default.fetch(new Request(`https://test.invalid/api/accountarium/services/${id}/session`, {
    method: "GET",
    headers: { cookie: malformedCookie },
  }), state.env);
  assert.equal(session.status, 200);
  assert.equal((await session.json()).signedIn, false);

  const logout = await worker.namespace.default.fetch(new Request(`https://test.invalid/api/accountarium/services/${id}/logout`, {
    method: "POST",
    headers: { origin: "https://test.invalid", cookie: malformedCookie },
  }), state.env);
  assert.equal(logout.status, 200);
  assert.equal((await logout.json()).signedOut, true);

  const accountDelete = await worker.namespace.default.fetch(new Request(`https://test.invalid/api/accountarium/services/${id}/account`, {
    method: "DELETE",
    headers: { origin: "https://test.invalid", cookie: malformedCookie },
  }), state.env);
  assert.equal(accountDelete.status, 401);
});

test("セッションCookieと削除CookieのPathが対象サービスの認証API配下に限定される", async () => {
  const state = storage();
  const { id } = seedService(state, "c22kpath2345", { flow: "steps", verification: "link", captcha: false });
  deliveredEmails.length = 0;

  const signup = await worker.namespace.default.fetch(new Request(`https://test.invalid/api/accountarium/services/${id}/signup`, {
    method: "POST",
    headers: { origin: "https://test.invalid", "content-type": "application/json", "CF-Connecting-IP": "203.0.113.30" },
    body: JSON.stringify({ email: "cookie@example.test", password: "long-password-123", passwordConfirmation: "long-password-123", agreed: true }),
  }), { ...state.env, RESEND_API_KEY: "test-key" });
  assert.equal(signup.status, 202);
  const token = extractConfirmationToken(deliveredEmails[0]);

  const confirm = await worker.namespace.default.fetch(new Request(`https://test.invalid/api/accountarium/services/${id}/confirm`, {
    method: "POST",
    headers: { origin: "https://test.invalid", "content-type": "application/json", "CF-Connecting-IP": "203.0.113.30" },
    body: JSON.stringify({ token }),
  }), state.env);
  assert.equal(confirm.status, 200);
  const confirmCookie = confirm.headers.get("set-cookie");
  assert.ok(confirmCookie?.includes(`Path=/api/accountarium/services/${id}/;`));
  assert.equal(confirmCookie?.includes("Path=/;"), false);

  const login = await worker.namespace.default.fetch(new Request(`https://test.invalid/api/accountarium/services/${id}/login`, {
    method: "POST",
    headers: { origin: "https://test.invalid", "content-type": "application/json", "CF-Connecting-IP": "203.0.113.30" },
    body: JSON.stringify({ email: "cookie@example.test", password: "long-password-123" }),
  }), state.env);
  assert.equal(login.status, 200);
  const loginCookie = login.headers.get("set-cookie");
  assert.ok(loginCookie?.includes(`Path=/api/accountarium/services/${id}/;`));
  const sessionPair = loginCookie.split(";")[0];

  const logout = await worker.namespace.default.fetch(new Request(`https://test.invalid/api/accountarium/services/${id}/logout`, {
    method: "POST",
    headers: { origin: "https://test.invalid", cookie: sessionPair },
  }), state.env);
  assert.equal(logout.status, 200);
  const clearCookie = logout.headers.get("set-cookie");
  assert.ok(clearCookie?.includes(`Path=/api/accountarium/services/${id}/;`));
  assert.ok(clearCookie?.includes("Max-Age=0"));
});

test("signupはIP制限とCAPTCHAの後にメール送信枠を消費しresendもIP制限を先に評価する", async () => {
  const state = storage();
  const { id } = seedService(state, "ratest234567", {
    flow: "steps", verification: "link", captcha: true, turnstileSiteKey: "site-key",
  });
  deliveredEmails.length = 0;

  customFetch = async (url, options) => {
    if (String(url).includes("turnstile/v0/siteverify")) {
      const payload = JSON.parse(options.body);
      const valid = payload.response === "valid-turnstile-token";
      return new Response(JSON.stringify({
        success: valid,
        action: "accountarium_signup",
        hostname: "wakayama.ninja",
      }), { status: 200 });
    }
    deliveredEmails.push(JSON.parse(options.body));
    return new Response(JSON.stringify({ id: "mail-1" }), { status: 200 });
  };

  try {
    const env = { ...state.env, RESEND_API_KEY: "test-key", TURNSTILE_SECRET: "secret-key" };

    // CAPTCHA 未通過のリクエストを別々の IP から 6 回送っても、対象メールアドレスの 24 時間送信枠は消費されない。
    for (let index = 0; index < 6; index += 1) {
      const failedCaptcha = await worker.namespace.default.fetch(new Request(`https://test.invalid/api/accountarium/services/${id}/signup`, {
        method: "POST",
        headers: { origin: "https://test.invalid", "content-type": "application/json", "CF-Connecting-IP": `203.0.113.${40 + index}` },
        body: JSON.stringify({
          email: "victim-quota@example.test",
          password: "long-password-123",
          passwordConfirmation: "long-password-123",
          agreed: true,
          turnstileToken: "invalid-token",
        }),
      }), env);
      assert.equal(failedCaptcha.status, 400);
    }

    // 正規の Turnstile トークンで登録すればメール送信枠が残っているため 202 で受理される。
    const validSignup = await worker.namespace.default.fetch(new Request(`https://test.invalid/api/accountarium/services/${id}/signup`, {
      method: "POST",
      headers: { origin: "https://test.invalid", "content-type": "application/json", "CF-Connecting-IP": "203.0.113.99" },
      body: JSON.stringify({
        email: "victim-quota@example.test",
        password: "long-password-123",
        passwordConfirmation: "long-password-123",
        agreed: true,
        turnstileToken: "valid-turnstile-token",
      }),
    }), env);
    assert.equal(validSignup.status, 202);
    assert.equal(deliveredEmails.length, 1);

    // resend で同一 IP の枠（5 回）を使い切った後の 6 回目は、対象メールアドレスの送信枠を消費せずに 429 になる。
    for (let index = 0; index < 5; index += 1) {
      const res = await worker.namespace.default.fetch(new Request(`https://test.invalid/api/accountarium/services/${id}/resend`, {
        method: "POST",
        headers: { origin: "https://test.invalid", "content-type": "application/json", "CF-Connecting-IP": "203.0.113.120" },
        body: JSON.stringify({ email: `noise-${index}@example.test` }),
      }), env);
      assert.equal(res.status, 202);
    }
    const ipBlockedResend = await worker.namespace.default.fetch(new Request(`https://test.invalid/api/accountarium/services/${id}/resend`, {
      method: "POST",
      headers: { origin: "https://test.invalid", "content-type": "application/json", "CF-Connecting-IP": "203.0.113.120" },
      body: JSON.stringify({ email: "fresh-target@example.test" }),
    }), env);
    assert.equal(ipBlockedResend.status, 429);

    // fresh-target@example.test の email-send 枠は消費されていないため、別 IP から resend しても 202 で受理される。
    // また、email-send を記録した DO は victim-quota と noise-0..4 の 6 件のみであることを SQLite 上で確認する。
    const consumedEmails = [...state.authRateLimits.entries()].filter(([key, entry]) => {
      if (!key.startsWith("email-")) return false;
      const row = entry.db.prepare("SELECT requests FROM attempts WHERE action = 'email-send'").get();
      return Boolean(row && row.requests > 0);
    });
    assert.equal(consumedEmails.length, 6);
  } finally {
    customFetch = null;
  }
});

test("確認メール送信失敗時は仮登録を取り消し、同一メールでの再試行時に再送できる", async () => {
  const state = storage();
  const { id, entry } = seedService(state, "retryma23456", { flow: "steps", verification: "link", captcha: false });
  deliveredEmails.length = 0;

  // 1 回目は Resend 側が 502 を返してメール送信に失敗する想定。
  customFetch = async () => new Response(JSON.stringify({ error: "temporary outage" }), { status: 502 });
  try {
    const failed = await worker.namespace.default.fetch(new Request(`https://test.invalid/api/accountarium/services/${id}/signup`, {
      method: "POST",
      headers: { origin: "https://test.invalid", "content-type": "application/json", "CF-Connecting-IP": "203.0.113.50" },
      body: JSON.stringify({ email: "retry@example.test", password: "long-password-123", passwordConfirmation: "long-password-123", agreed: true }),
    }), { ...state.env, RESEND_API_KEY: "test-key" });
    assert.equal(failed.status, 503);
    assert.equal(entry.db.prepare("SELECT COUNT(*) AS count FROM accounts").get().count, 0);
  } finally {
    customFetch = null;
  }

  // 2 回目は送信復旧後に同一メールで再登録すると仮登録が新規作成されメールが送信される。
  const retried = await worker.namespace.default.fetch(new Request(`https://test.invalid/api/accountarium/services/${id}/signup`, {
    method: "POST",
    headers: { origin: "https://test.invalid", "content-type": "application/json", "CF-Connecting-IP": "203.0.113.50" },
    body: JSON.stringify({ email: "retry@example.test", password: "long-password-123", passwordConfirmation: "long-password-123", agreed: true }),
  }), { ...state.env, RESEND_API_KEY: "test-key" });
  assert.equal(retried.status, 202);
  assert.equal(deliveredEmails.length, 1);
  assert.equal(entry.db.prepare("SELECT COUNT(*) AS count FROM accounts WHERE status = 'pending'").get().count, 1);
});

test("確認メールのFrom表示名はHTMLエスケープせず改行除去とRFC 5322クォートのみ行う", async () => {
  const state = storage();
  const plainAmp = seedService(
    state,
    "ma2f2rm23456",
    { flow: "steps", verification: "code", captcha: false },
    { name: "Kishu & Wakayama's Lab" },
  );
  const specialChars = seedService(
    state,
    "ma2spec23456",
    { flow: "steps", verification: "link", captcha: false },
    { name: 'Kishu & "Night"\r\n(Lab) \\ v1.0' },
  );
  deliveredEmails.length = 0;

  const first = await worker.namespace.default.fetch(new Request(`https://test.invalid/api/accountarium/services/${plainAmp.id}/signup`, {
    method: "POST",
    headers: { origin: "https://test.invalid", "content-type": "application/json", "CF-Connecting-IP": "203.0.113.60" },
    body: JSON.stringify({ email: "amp@example.test", password: "long-password-123", passwordConfirmation: "long-password-123", agreed: true }),
  }), { ...state.env, RESEND_API_KEY: "test-key" });
  assert.equal(first.status, 202);
  assert.equal(deliveredEmails[0].from, "Kishu & Wakayama's Lab <noreply@accounts.wakayama.ninja>");
  assert.ok(deliveredEmails[0].html.includes("Kishu &amp; Wakayama&#39;s Lab"));

  const second = await worker.namespace.default.fetch(new Request(`https://test.invalid/api/accountarium/services/${specialChars.id}/signup`, {
    method: "POST",
    headers: { origin: "https://test.invalid", "content-type": "application/json", "CF-Connecting-IP": "203.0.113.61" },
    body: JSON.stringify({ email: "special@example.test", password: "long-password-123", passwordConfirmation: "long-password-123", agreed: true }),
  }), { ...state.env, RESEND_API_KEY: "test-key" });
  assert.equal(second.status, 202);
  assert.equal(deliveredEmails[1].from, '"Kishu & \\"Night\\"(Lab) \\\\ v1.0" <noreply@accounts.wakayama.ninja>');
  assert.equal(/[\r\n]/.test(deliveredEmails[1].from), false);
  assert.ok(deliveredEmails[1].html.includes("Kishu &amp; &quot;Night&quot;"));
});

test("AccountariumServiceStoreが必要なSQLiteインデックスを作成し読み取り時はDELETEを実行しない", async () => {
  const state = storage();
  const { entry } = seedService(state, "sq2opt234567", { flow: "steps", verification: "link", captcha: false });
  const store = entry.instance;

  const indexNames = entry.db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND name LIKE 'idx_%' ORDER BY name")
    .all()
    .map((row) => row.name);
  assert.deepEqual(indexNames, [
    "idx_accounts_status_created_at",
    "idx_accounts_verification_hash",
    "idx_sessions_email_hash",
    "idx_sessions_expires_at",
  ]);

  const now = Date.now();
  store.beginSignup({
    email: "verified@example.test",
    emailHash: "hash-verified",
    passwordSalt: "salt",
    passwordHash: "hash",
    memberNumber: "AC-VERIFIED1",
    verificationHash: "ver-verified",
    verificationExpiresAt: now + 600_000,
    now,
  });
  store.confirmVerification("ver-verified", "session-active", now + 60_000, now);

  store.beginSignup({
    email: "pending-expired@example.test",
    emailHash: "hash-pending-exp",
    passwordSalt: "salt",
    passwordHash: "hash",
    memberNumber: "AC-PENDEXP1",
    verificationHash: "ver-pending-exp",
    verificationExpiresAt: now + 600_000,
    now,
  });

  // getSession / getAccount 呼び出し時は DELETE を実行せず、WHERE 条件で期限切れを除外する。
  entry.queries.length = 0;
  assert.equal(store.getSession("session-active", now + 30_000)?.memberNumber, "AC-VERIFIED1");
  assert.equal(store.getSession("session-active", now + 60_000), null);
  assert.equal(store.getSession("session-active", now + 60_001), null);
  assert.equal(store.getAccount("hash-pending-exp", now + 1000)?.status, "pending");
  assert.equal(store.getAccount("hash-pending-exp", now + 7 * 24 * 60 * 60 * 1000), null);
  assert.equal(store.getAccount("hash-verified", now + 14 * 24 * 60 * 60 * 1000)?.status, "verified");

  const deleteQueries = entry.queries.filter((query) => /^\s*DELETE\b/i.test(query));
  assert.equal(deleteQueries.length, 0);
});

test("サービス取得200はpublicキャッシュを返し404や作成・認証系APIはno-storeを維持する", async () => {
  const state = storage();
  const created = await create(service(), state);
  assert.equal(created.status, 201);
  assert.equal(created.headers.get("cache-control"), "no-store");
  const { id } = await created.json();

  const getOk = await worker.namespace.default.fetch(new Request(`https://test.invalid/api/accountarium/services/${id}`, {
    method: "GET",
  }), state.env);
  assert.equal(getOk.status, 200);
  assert.equal(getOk.headers.get("cache-control"), "public, max-age=300");

  const headOk = await worker.namespace.default.fetch(new Request(`https://test.invalid/api/accountarium/services/${id}`, {
    method: "HEAD",
  }), state.env);
  assert.equal(headOk.status, 200);
  assert.equal(headOk.headers.get("cache-control"), "public, max-age=300");

  const notFound = await worker.namespace.default.fetch(new Request("https://test.invalid/api/accountarium/services/abcdefghjkmn", {
    method: "GET",
  }), state.env);
  assert.equal(notFound.status, 404);
  assert.equal(notFound.headers.get("cache-control"), "no-store");

  const session = await worker.namespace.default.fetch(new Request(`https://test.invalid/api/accountarium/services/${id}/session`, {
    method: "GET",
  }), state.env);
  assert.equal(session.status, 200);
  assert.equal(session.headers.get("cache-control"), "no-store");
});
