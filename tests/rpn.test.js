const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { test } = require("node:test");

// ページの初期化を省き、ブラウザと同じ変換処理を呼び出す。
const source = fs.readFileSync(path.resolve(__dirname, "../labs/rpn/script.js"), "utf8");
const context = vm.createContext({ onReady() {} });
vm.runInContext(source, context);
const { toRpn, toInfix } = context;

test("乗除を優先し、括弧で順序を変えられる", () => {
  assert.equal(toRpn("a + b * c"), "a b c * +");
  assert.equal(toRpn("(a + b) * c"), "a b + c *");
  assert.equal(toRpn("a/(b-(c+d)*e)"), "a b c d + e * - /");
});

test("同じ優先順位の演算は左から処理する", () => {
  assert.equal(toRpn("10 - 3 - 2"), "10 3 - 2 -");
  assert.equal(toRpn("a / b * c + d - e"), "a b / c * d + e -");
});

test("空白は区切りとし、数値の桁や変数の大文字小文字を保つ", () => {
  assert.equal(toRpn(" 12.50 * X + .5 / x "), "12.50 X * .5 x / +");
  assert.equal(toRpn("((9007199254740993))"), "9007199254740993");
  assert.throws(() => toRpn("1 2"), /演算子/);
});

test("括弧の不一致や値の不足は変換しない", () => {
  assert.throws(() => toRpn("(a+b"), /閉じ括弧/);
  assert.throws(() => toRpn("a+b)"), /開き括弧/);
  for (const input of [" ", "()", "a+()", "a+", "*b", "a+/b", "(a*)"]) {
    assert.throws(() => toRpn(input), /入力|値/, input);
  }
});

test("単項演算、暗黙の乗算、関数、不正な小数や未対応の文字を拒否する", () => {
  for (const input of ["-1", "a*-b", "+a", "2x", "(a)b", "a(b)", "(a)(b)", "sin(x)", "1.2.3", ".", "2^3", "a=b"]) {
    assert.throws(() => toRpn(input), /単項|演算子|値|使えません/, input);
  }
});

test("逆変換では優先順位と左結合で表せる括弧を省く", () => {
  assert.equal(toInfix("a b c * +"), "a + b * c");
  assert.equal(toInfix("a b + c *"), "(a + b) * c");
  assert.equal(toInfix("a b - c -"), "a - b - c");
  assert.equal(toInfix("a b c - -"), "a - (b - c)");
  assert.equal(toInfix("a b c * /"), "a / (b * c)");
  assert.equal(toInfix("a b c d + e * - /"), "a / (b - (c + d) * e)");
});

test("どの演算子の組み合わせでも往復で元の計算順を保つ", () => {
  for (const first of "+-*/") {
    for (const second of "+-*/") {
      const left = "a b " + first + " c " + second;
      const right = "a b c " + first + " " + second;
      assert.equal(toRpn(toInfix(left)), left);
      assert.equal(toRpn(toInfix(right)), right);
    }
  }
});

test("逆変換でも数値や変数の表記を保ち、連続した空白を許す", () => {
  assert.equal(toInfix("  12.50   X * .5 x / + "), "12.50 * X + .5 / x");
  assert.equal(toInfix("9007199254740993"), "9007199254740993");
});

test("逆変換で値や演算子の不足、不正な要素を区別する", () => {
  assert.throws(() => toInfix(" "), /入力/);
  assert.throws(() => toInfix("a + b"), /値が足りません/);
  assert.throws(() => toInfix("a b c +"), /演算子が足りません/);
  for (const input of ["a b+", "ab +", "1.2.3", "-2", "( a )", "a b ^", "constructor"]) {
    assert.throws(() => toInfix(input), /使えません/, input);
  }
});
