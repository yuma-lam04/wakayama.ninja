import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { webcrypto, timingSafeEqual } from "node:crypto";
import { test } from "node:test";
import vm from "node:vm";

// 外部接続せずWorker入口を実行する。Cloudflare専用の基底クラスと保存先だけを置き換える。
const context = vm.createContext({
  Headers, Response, URL, TextEncoder, TextDecoder,
  console: { log() {}, error() {} },
  crypto: { subtle: {
    digest: (...args) => webcrypto.subtle.digest(...args),
    timingSafeEqual: (left, right) => timingSafeEqual(Buffer.from(left), Buffer.from(right)),
  } },
});
const worker = new vm.SourceTextModule(await readFile(new URL("../worker/main.mjs", import.meta.url), "utf8"), { context });
await worker.link((specifier) => {
  assert.equal(specifier, "cloudflare:workers");
  return new vm.SyntheticModule(["DurableObject"], function () {
    this.setExport("DurableObject", class {});
  }, { context });
});
await worker.evaluate();

function payload(date = "2026-02-28") {
  return {
    year: Number(date.slice(0, 4)), month: Number(date.slice(5, 7)),
    generated_at: "2026-09-09T00:00:00+09:00",
    users: [{ key: "duck-1", display_name: "あひる", days: [{
      date, total_seconds: 3600, rescue_probability: 1, rescued: true,
      reported: true, decided_at: "2026-09-09T00:00:00+09:00",
    }] }],
  };
}

function store() {
  const saved = new Map([["2026-02", "existing"]]);
  const writes = [];
  const env = {
    DUCK_CALENDAR_TOKEN: "test-token",
    DUCK_CALENDAR_STORE: { getByName() { return {
      getCalendar: (month) => saved.get(month) ?? null,
      replaceCalendar: (month, body) => { writes.push(month); saved.set(month, body); },
    }; } },
  };
  return { saved, writes, env };
}

async function put(data, storage) {
  return worker.namespace.default.fetch(new Request("https://test.invalid/api/duck-calendar", {
    method: "PUT", headers: { authorization: "Bearer test-token" }, body: JSON.stringify(data),
  }), storage.env);
}

for (const date of ["2024-02-29", "2026-02-28", "2026-04-30", "2026-12-31", "2100-02-28"]) {
  test(`実在日付を保存できる: ${date}`, async () => {
    const storage = store();
    const data = payload(date);
    assert.equal((await put(data, storage)).status, 200);
    const read = await worker.namespace.default.fetch(new Request(`https://test.invalid/api/duck-calendar?month=${date.slice(0, 7)}`), storage.env);
    assert.deepEqual(await read.json(), data);
  });
}

for (const date of ["2026-02-29", "2026-02-31", "2026-04-31", "2026-01-00", "2026-12-32", "2100-02-29"]) {
  test(`実在しない日付を保存前に拒否する: ${date}`, async () => {
    const storage = store();
    assert.equal((await put(payload(date), storage)).status, 400);
    assert.deepEqual(storage.writes, []);
    assert.equal(storage.saved.get("2026-02"), "existing");
  });
}

test("同じユーザーの日付重複を拒否し、別ユーザーの同日は許可する", async () => {
  const storage = store();
  const data = payload();
  data.users[0].days.push({ ...data.users[0].days[0] });
  assert.equal((await put(data, storage)).status, 400);
  assert.deepEqual(storage.writes, []);
  data.users[0].days.pop();
  data.users.push({ ...data.users[0], key: "duck-2" });
  assert.equal((await put(data, storage)).status, 200);
});

for (const field of ["generated_at", "decided_at"]) {
  for (const value of ["invalid", "", "2026-02-31T00:00:00+09:00", "2026-09-09", "2026-09-09T00:00:00", "2026-09-09T24:00:00Z", "2026-09-09T00:60:00Z", "2026-09-09T00:00:60Z", "2026-09-09T00:00:00+24:00", "2026-09-09T00:00:00+09:60", null]) {
    test(`不正な${field}を拒否する: ${value}`, async () => {
      const storage = store();
      const data = payload();
      (field === "generated_at" ? data : data.users[0].days[0])[field] = value;
      assert.equal((await put(data, storage)).status, 400);
      assert.deepEqual(storage.writes, []);
      assert.equal(storage.saved.get("2026-02"), "existing");
    });
  }
}

for (const value of ["2026-09-09T00:00:00+09:00", "2026-09-08T15:00:00Z", "2026-09-09T00:00:00.123456+09:00", "2026-09-08T10:00:00-05:00"]) {
  test(`タイムゾーン付き日時を許可する: ${value}`, async () => {
    const data = payload();
    data.generated_at = value;
    data.users[0].days[0].decided_at = value;
    assert.equal((await put(data, store())).status, 200);
  });
}
