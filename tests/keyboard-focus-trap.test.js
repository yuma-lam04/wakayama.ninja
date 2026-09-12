const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { test } = require("node:test");

const source = fs.readFileSync(path.join(__dirname, "..", "shared", "nav.js"), "utf8");

function classList(initial = []) {
  const values = new Set(initial);
  return {
    add(...names) { names.forEach((name) => values.add(name)); },
    remove(...names) { names.forEach((name) => values.delete(name)); },
    contains(name) { return values.has(name); },
  };
}

function element() {
  const listeners = new Map();
  const attributes = new Map();
  return {
    attributes,
    classList: classList(),
    dataset: {},
    style: { top: "" },
    disabled: false,
    addEventListener(type, listener) { listeners.set(type, listener); },
    dispatch(type, event = {}) { listeners.get(type)(event); },
    focus() {},
    getAttribute(name) { return attributes.get(name) || null; },
    hasAttribute(name) { return attributes.has(name); },
    setAttribute(name, value) { attributes.set(name, value); },
  };
}

function keyboardEvent(key, shiftKey = false) {
  return {
    key,
    shiftKey,
    defaultPrevented: false,
    preventDefault() { this.defaultPrevented = true; },
  };
}

function bindFocus(document, ...elements) {
  for (const item of elements) {
    item.focus = () => { document.activeElement = item; };
  }
}

test("メニュー内でTabとShift+Tabのフォーカスを循環させる", () => {
  const nav = element();
  const toggle = element();
  const overlay = element();
  const panel = element();
  const close = element();
  const firstLink = element();
  const lastLink = element();
  const body = element();
  const keyListeners = [];
  const document = {
    readyState: "complete",
    body,
    activeElement: toggle,
    addEventListener(type, listener) { if (type === "keydown") keyListeners.push(listener); },
    getElementById(id) {
      return { globalNav: nav, navToggle: toggle, navOverlay: overlay, navClose: close }[id] || null;
    },
  };
  overlay.querySelector = (selector) => selector === ".nav-panel" ? panel : null;
  panel.querySelectorAll = () => [close, firstLink, lastLink];
  panel.contains = (item) => [close, firstLink, lastLink].includes(item);
  bindFocus(document, toggle, close, firstLink, lastLink);

  vm.runInNewContext(source, { document, window: { scrollTo() {} } });
  toggle.dispatch("click");

  document.activeElement = lastLink;
  const forward = keyboardEvent("Tab");
  keyListeners.forEach((listener) => listener(forward));
  assert.equal(forward.defaultPrevented, true);
  assert.equal(document.activeElement, close);

  document.activeElement = close;
  const backward = keyboardEvent("Tab", true);
  keyListeners.forEach((listener) => listener(backward));
  assert.equal(backward.defaultPrevented, true);
  assert.equal(document.activeElement, lastLink);
});

test("説明モーダル内でフォーカスを循環し、Escape後は起点へ戻す", () => {
  const modal = element();
  const backdrop = element();
  const panel = element();
  const close = element();
  const lastLink = element();
  const trigger = element();
  const body = element();
  const keyListeners = [];
  modal.classList.add("hidden");
  modal.querySelector = (selector) => ({
    ".info-modal-backdrop": backdrop,
    ".info-modal-close": close,
    ".info-modal-panel": panel,
  })[selector] || null;
  panel.querySelectorAll = () => [close, lastLink];
  panel.contains = (item) => [close, lastLink].includes(item);
  const document = {
    readyState: "complete",
    body,
    activeElement: trigger,
    addEventListener(type, listener) { if (type === "keydown") keyListeners.push(listener); },
    getElementById() { return null; },
  };
  bindFocus(document, trigger, close, lastLink);
  const window = {};

  vm.runInNewContext(source, { document, window });
  const controller = window.setupInfoModal({ modal, backdrop, closeButton: close, panel });
  controller.open(trigger);
  assert.equal(document.activeElement, close);

  document.activeElement = lastLink;
  const forward = keyboardEvent("Tab");
  keyListeners.forEach((listener) => listener(forward));
  assert.equal(forward.defaultPrevented, true);
  assert.equal(document.activeElement, close);

  const escape = keyboardEvent("Escape");
  keyListeners.forEach((listener) => listener(escape));
  assert.equal(modal.classList.contains("hidden"), true);
  assert.equal(document.activeElement, trigger);
});

test("スキップリンクのフォーカス表示はオレンジの枠線だけを使う", () => {
  const css = fs.readFileSync(path.join(__dirname, "..", "shared", "shared.css"), "utf8");
  const skipFocus = css.match(/\.skip-link:focus-visible\s*\{([\s\S]*?)\n\}/);
  assert.ok(skipFocus);
  assert.match(skipFocus[1], /outline:\s*none/);
  assert.match(skipFocus[1], /box-shadow:\s*none/);
});
