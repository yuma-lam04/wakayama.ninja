import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { webcrypto, timingSafeEqual } from "node:crypto";
import { test } from "node:test";
import vm from "node:vm";

const deliveredEmails = [];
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
  fetch: async (_url, options) => {
    deliveredEmails.push(JSON.parse(options.body));
    return new Response(JSON.stringify({ id: "mail-1" }), { status: 200 });
  },
});
const worker = new vm.SourceTextModule(await readFile(new URL("../worker/main.mjs", import.meta.url), "utf8"), { context });
await worker.link((specifier) => {
  assert.equal(specifier, "cloudflare:workers");
  return new vm.SyntheticModule(["DurableObject"], function () {
    this.setExport("DurableObject", class {});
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

function storage() {
  const saved = new Map();
  const accounts = new Map();
  const rateRequests = new Map();
  const idempotency = new Map();
  return {
    saved,
    accounts,
    env: {
      ACCOUNTARIUM_SERVICE_STORE: { getByName(id) { return {
        getService: () => saved.get(id) ?? null,
        createService: (payload) => {
          if (saved.has(id)) return false;
          saved.set(id, payload);
          return true;
        },
        beginSignup: (account) => {
          accounts.set(`${id}:${account.emailHash}`, {
            email_hash: account.emailHash,
            email: account.email,
            password_salt: account.passwordSalt,
            password_hash: account.passwordHash,
            status: "pending",
            member_number: account.memberNumber,
            verification_hash: account.verificationHash,
          });
          return { created: true, status: "pending", email: account.email };
        },
        getAccount: (emailHash) => accounts.get(`${id}:${emailHash}`) ?? null,
        createSession: (emailHash) => {
          const account = accounts.get(`${id}:${emailHash}`);
          return account && account.status === "verified" ? { memberNumber: account.member_number } : null;
        },
      }; } },
      ACCOUNTARIUM_RATE_LIMIT: { getByName(id) { return {
        consume: (_now, limit) => {
          const count = rateRequests.get(id) || 0;
          if (count >= limit) return false;
          rateRequests.set(id, count + 1);
          return true;
        },
        getSavedServiceId: (requestId) => idempotency.get(`${id}:${requestId}`) ?? null,
        saveServiceId: (requestId, serviceId) => idempotency.set(`${id}:${requestId}`, serviceId),
      }; } },
      ACCOUNTARIUM_AUTH_RATE_LIMIT: { getByName() { return { consume: () => true }; } },
      ASSETS: { fetch: async (request) => new Response(request.url) },
    },
  };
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
  const created = await create(service(), state);
  const { id } = await created.json();
  deliveredEmails.length = 0;

  const signup = await worker.namespace.default.fetch(new Request(`https://test.invalid/api/accountarium/services/${id}/signup`, {
    method: "POST",
    headers: { origin: "https://test.invalid", "content-type": "application/json", "CF-Connecting-IP": "203.0.113.1" },
    body: JSON.stringify({ email: "member@example.test", password: "long-password-123", passwordConfirmation: "long-password-123", agreed: true }),
  }), { ...state.env, RESEND_API_KEY: "test-key" });
  assert.equal(signup.status, 202);

  // 登録されたアカウントを認証済みにして login 経路の PBKDF2 照合も上限内で通ることを確認する。
  const storedAccount = [...state.accounts.values()][0];
  assert.ok(storedAccount);
  storedAccount.status = "verified";

  const login = await worker.namespace.default.fetch(new Request(`https://test.invalid/api/accountarium/services/${id}/login`, {
    method: "POST",
    headers: { origin: "https://test.invalid", "content-type": "application/json", "CF-Connecting-IP": "203.0.113.1" },
    body: JSON.stringify({ email: "member@example.test", password: "long-password-123" }),
  }), state.env);
  assert.equal(login.status, 200);
  const loginBody = await login.json();
  assert.equal(loginBody.signedIn, true);
  assert.equal(loginBody.memberNumber, storedAccount.member_number);

  const wrongPassword = await worker.namespace.default.fetch(new Request(`https://test.invalid/api/accountarium/services/${id}/login`, {
    method: "POST",
    headers: { origin: "https://test.invalid", "content-type": "application/json", "CF-Connecting-IP": "203.0.113.1" },
    body: JSON.stringify({ email: "member@example.test", password: "wrong-password-123" }),
  }), state.env);
  assert.equal(wrongPassword.status, 401);
});
