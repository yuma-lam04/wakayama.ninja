const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { test } = require("node:test");

function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

function element() {
  return {
    hidden: false, textContent: "", children: [], value: "",
    classList: { add() {} }, setAttribute() {}, addEventListener() {},
    append(...children) { this.children.push(...children); },
    appendChild(child) { this.children.push(child); },
    replaceChildren() { this.children = []; },
  };
}

function harness() {
  const elements = new Map();
  const requests = [];
  const context = vm.createContext({
    console: { error() {} },
    onReady() {},
    document: {
      getElementById(id) {
        if (!elements.has(id)) elements.set(id, element());
        return elements.get(id);
      },
      createElement: element,
    },
    fetch() {
      const request = deferred();
      requests.push(request);
      return request.promise;
    },
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, "../apps/duck-calendar/script.js"), "utf8"), context);
  return {
    elements, requests,
    load(month) { return vm.runInContext(`state.year = 2026; state.month = ${month}; loadCalendar()`, context); },
  };
}

function payload(month) {
  return {
    year: 2026, month, generated_at: "2026-09-09T00:00:00+09:00",
    users: [1, 2].map((index) => ({
      key: `duck-${month}-${index}`, display_name: `${month}月の参加者${index}`,
      days: [{ date: `2026-${String(month).padStart(2, "0")}-01`, reported: true,
        rescued: true, total_seconds: month * 60, rescue_probability: 1 }],
    })),
  };
}

function response(month) { return { ok: true, status: 200, json: async () => payload(month) }; }

function assertSeptember(app) {
  assert.equal(app.elements.get("monthLabel").textContent, "2026年9月");
  assert.equal(app.elements.get("studyTime").textContent, "9分");
  assert.equal(app.elements.get("participantSelect").value, "duck-9-1");
  assert.equal(app.elements.get("calendarShell").hidden, false);
  assert.equal(app.elements.get("calendarSummary").hidden, false);
  assert.equal(app.elements.get("participantRow").hidden, false);
  assert.equal(app.elements.get("statusMessage").hidden, true);
  // 9月1日は火曜なので、先頭の空欄は2つ。
  assert.equal(app.elements.get("calendarGrid").children.length, 32);
}

for (const stale of ["success", "404", "http-error", "network-error"]) {
  test(`新しい表示を古い${stale}で上書きしない`, async () => {
    const app = harness();
    const august = app.load(8);
    const september = app.load(9);
    assert.equal(app.elements.get("participantRow").hidden, true);
    app.requests[1].resolve(response(9));
    await september;
    if (stale === "network-error") app.requests[0].reject(new Error("offline"));
    else app.requests[0].resolve(stale === "success" ? response(8) : { status: stale === "404" ? 404 : 500, ok: false });
    await august;
    assertSeptember(app);
  });
}

for (const rejectBody of [false, true]) {
  test(`古いJSON本文の遅延${rejectBody ? "失敗" : "成功"}を無視する`, async () => {
    const app = harness();
    const body = deferred();
    const bodyStarted = deferred();
    const august = app.load(8);
    app.requests[0].resolve({ ok: true, status: 200, json: () => { bodyStarted.resolve(); return body.promise; } });
    await bodyStarted.promise;
    const september = app.load(9);
    app.requests[1].resolve(response(9));
    await september;
    if (rejectBody) body.reject(new Error("invalid JSON"));
    else body.resolve(payload(8));
    await august;
    assertSeptember(app);
  });
}

test("最新の404と通信失敗は表示する", async () => {
  const app = harness();
  const missing = app.load(9);
  app.requests[0].resolve({ status: 404 });
  await missing;
  assert.match(app.elements.get("statusMessage").textContent, /2026年9月の記録はまだありません/);
  const failed = app.load(10);
  app.requests[1].reject(new Error("offline"));
  await failed;
  assert.match(app.elements.get("statusMessage").textContent, /読み込めませんでした/);
  assert.equal(app.elements.get("calendarShell").hidden, true);
  assert.equal(app.elements.get("participantRow").hidden, true);
});
