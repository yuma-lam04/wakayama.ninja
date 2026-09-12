const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { test } = require("node:test");

const source = fs.readFileSync(path.join(__dirname, "..", "shared", "nav.js"), "utf8");

function classList() {
  const values = new Set();
  return {
    add(...names) { names.forEach((name) => values.add(name)); },
    remove(...names) { names.forEach((name) => values.delete(name)); },
    contains(name) { return values.has(name); },
  };
}

function element() {
  const listeners = new Map();
  return {
    classList: classList(),
    dataset: {},
    style: { top: "" },
    attributes: new Map(),
    addEventListener(type, listener) { listeners.set(type, listener); },
    dispatch(type, event = {}) { listeners.get(type)(event); },
    focus() {},
    setAttribute(name, value) { this.attributes.set(name, value); },
  };
}

function navigation() {
  const nav = element();
  const toggle = element();
  const overlay = element();
  const close = element();
  const body = element();
  const keyListeners = [];
  const scrollCalls = [];
  const document = {
    readyState: "complete",
    body,
    activeElement: toggle,
    getElementById(id) {
      return { globalNav: nav, navToggle: toggle, navOverlay: overlay, navClose: close }[id] || null;
    },
    addEventListener(type, listener) {
      if (type === "keydown") keyListeners.push(listener);
    },
  };
  const window = { scrollY: 420, scrollTo(...args) { scrollCalls.push(args); } };
  vm.runInNewContext(source, { document, window });
  return { body, close, keyListeners, overlay, scrollCalls, toggle };
}

function open(menu) {
  menu.toggle.dispatch("click");
  assert.equal(menu.body.classList.contains("nav-open"), true);
  assert.equal(menu.body.style.top, "-420px");
}

for (const [name, close] of [
  ["閉じるボタン", (menu) => menu.close.dispatch("click")],
  ["背景クリック", (menu) => menu.overlay.dispatch("click", { target: menu.overlay })],
  ["Escape", (menu) => menu.keyListeners.forEach((listener) => listener({ key: "Escape" }))],
]) {
  test(`${name}で背景スクロールを元の位置へ復帰する`, () => {
    const menu = navigation();
    open(menu);
    close(menu);
    assert.equal(menu.body.classList.contains("nav-open"), false);
    assert.equal(menu.body.style.top, "");
    assert.deepEqual(menu.scrollCalls, [[0, 420]]);
  });
}

test("ナビを閉じても既存モーダルのスクロールロックを解除しない", () => {
  const menu = navigation();
  menu.body.classList.add("modal-open");
  open(menu);
  menu.close.dispatch("click");
  assert.equal(menu.body.classList.contains("modal-open"), true);
});

test("メニューのパネルは独立して縦スクロールできる", () => {
  const css = fs.readFileSync(path.join(__dirname, "..", "shared", "shared.css"), "utf8");
  const panel = css.match(/\.nav-panel\s*\{([\s\S]*?)\n\}/);
  assert.ok(panel);
  assert.match(panel[1], /overflow-y:\s*auto/);
  assert.match(panel[1], /overscroll-behavior:\s*contain/);
});
