const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { test } = require("node:test");

const ROOT = path.resolve(__dirname, "..");

function element() {
  const listeners = new Map();
  return {
    textContent: "",
    innerHTML: "",
    checked: true,
    dataset: {},
    classList: { toggle() {} },
    addEventListener(type, callback) { listeners.set(type, callback); },
    listener(type) { return listeners.get(type); },
  };
}

function app(name) {
  const elements = new Map();
  const intervals = new Map();
  let nextIntervalId = 1;
  const context = vm.createContext({
    console: { error() {} },
    onReady() {},
    window: {
      setInterval(callback, delay) {
        const id = nextIntervalId;
        nextIntervalId += 1;
        intervals.set(id, { callback, delay });
        return id;
      },
      clearInterval(id) { intervals.delete(id); },
      setupInfoModal() { return { open() {} }; },
    },
    document: {
      getElementById(id) {
        if (!elements.has(id)) elements.set(id, element());
        return elements.get(id);
      },
      querySelectorAll() { return []; },
    },
  });
  vm.runInContext(fs.readFileSync(path.join(ROOT, "labs", name, "script.js"), "utf8"), context);
  vm.runInContext("cacheElements(); render();", context);
  return {
    call(source) { return vm.runInContext(source, context); },
    get(source) { return vm.runInContext(source, context); },
    button(id) { return elements.get(id); },
    intervals,
  };
}

const cases = [
  {
    name: "cache",
    index: "state.stepIndex",
    last: "getCurrentSequence().addresses.length - 1",
  },
  {
    name: "pipeline",
    index: "state.tick",
    last: "getScenario().maxCycle",
  },
];

for (const current of cases) {
  test(`${current.name}: 手動と自動は同じ1ステップの状態になる`, () => {
    const manual = app(current.name);
    const automatic = app(current.name);
    manual.call("step();");
    automatic.call("play();");
    const interval = automatic.intervals.get(1);
    assert.equal(interval.delay, 760);
    interval.callback();
    assert.equal(automatic.get(current.index), manual.get(current.index));
    assert.equal(automatic.button("playButton").textContent, "停止");
  });

  test(`${current.name}: 終端で自動再生を停止し、終端を越えない`, () => {
    const target = app(current.name);
    target.call(`${current.index} = ${current.last}; render(); play();`);
    assert.equal(target.intervals.size, 1);
    target.intervals.get(1).callback();
    assert.equal(target.get(current.index), target.get(current.last));
    assert.equal(target.intervals.size, 0);
    assert.equal(target.button("playButton").textContent, "再生");
  });

  test(`${current.name}: リセット後も再生は1つだけ起動する`, () => {
    const target = app(current.name);
    target.call("play(); play();");
    assert.equal(target.intervals.size, 0);
    target.call("play();");
    assert.equal(target.intervals.size, 1);
    target.call("reset();");
    assert.equal(target.intervals.size, 0);
    assert.equal(target.get(current.index), current.name === "cache" ? 0 : 1);
  });
}
