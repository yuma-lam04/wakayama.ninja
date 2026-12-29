const precedence = { "+": 1, "-": 1, "*": 2, "/": 2 };

const operand = /^(?:[a-zA-Z]|\d+(?:\.\d+)?|\.\d+)$/;

function toRpn(expression) {
  // 空白を挟んだ数は別々の値として扱い、未対応の文字も検査する。
  const tokens = expression.match(/\d+(?:\.\d+)?|\.\d+|\S/gu);
  if (!tokens) throw new Error("数式を入力してください。");

  const output = [];
  const operators = [];
  let needsValue = true;

  for (const token of tokens) {
    if (operand.test(token)) {
      if (!needsValue) throw new Error("値の間に演算子が必要です。");
      output.push(token);
      needsValue = false;
    } else if (token === "(") {
      if (!needsValue) throw new Error("開き括弧の前に演算子が必要です。");
      operators.push(token);
    } else if (token === ")") {
      // 対になる開き括弧までを、ひとまとまりの式として出力する。
      while (operators.length && operators.at(-1) !== "(") {
        output.push(operators.pop());
      }
      if (!operators.length) throw new Error("開き括弧が足りません。");
      operators.pop();
      if (needsValue) throw new Error("閉じ括弧の前に値が必要です。");
    } else if (token in precedence) {
      if (needsValue) {
        if (token === "-") throw new Error("単項マイナスには対応していません。");
        throw new Error("演算子の前に値が必要です。");
      }
      // 同じ優先度なら先に読んだ演算子を出力し、左からの計算順を保つ。
      while (operators.length && operators.at(-1) !== "(" && precedence[operators.at(-1)] >= precedence[token]) {
        output.push(operators.pop());
      }
      operators.push(token);
      needsValue = true;
    } else {
      throw new Error("「" + token + "」は使えません。");
    }
  }

  if (operators.includes("(")) throw new Error("閉じ括弧が足りません。");
  if (needsValue) throw new Error("演算子の後に値が必要です。");
  return output.concat(operators.reverse()).join(" ");
}

function toInfix(expression) {
  const tokens = expression.match(/\S+/gu);
  if (!tokens) throw new Error("逆ポーランド記法の式を入力してください。");

  // 各部分式に、最後に適用する演算子の優先度を持たせる。
  const stack = [];
  for (const token of tokens) {
    if (operand.test(token)) {
      stack.push({ text: token, priority: Infinity });
      continue;
    }
    if (!Object.hasOwn(precedence, token)) {
      throw new Error("「" + token + "」は使えません。数値・変数・演算子をスペースで区切ってください。");
    }
    if (stack.length < 2) throw new Error("「" + token + "」の前に値が足りません。");

    const right = stack.pop();
    const left = stack.pop();
    const priority = precedence[token];
    // 同順位は左から計算されるため、右の部分式を先に計算するときだけ括弧が要る。
    const a = left.priority < priority ? "(" + left.text + ")" : left.text;
    const b = right.priority <= priority ? "(" + right.text + ")" : right.text;
    stack.push({ text: a + " " + token + " " + b, priority });
  }

  if (stack.length > 1) throw new Error("演算子が足りません。");
  return stack[0].text;
}

function initPage() {
  const form = document.getElementById("converter");
  const input = document.getElementById("expression");
  const result = document.getElementById("result");
  const error = document.getElementById("error");
  const direction = form.elements.namedItem("direction");
  const hint = document.getElementById("hint");
  const rpnHint = document.getElementById("rpnHint");

  // 編集中の式と前回の結果が並ばないようにする。
  function clearResult() {
    result.value = "";
    error.textContent = "";
    input.removeAttribute("aria-invalid");
  }

  function updateDirection() {
    const reverse = direction.value === "infix";
    input.labels[0].textContent = reverse ? "逆ポーランド記法" : "数式（中置記法）";
    result.labels[0].textContent = reverse ? "中置記法" : "逆ポーランド記法";
    hint.hidden = reverse;
    rpnHint.hidden = !reverse;
    input.setAttribute("aria-describedby", reverse ? "rpnHint error" : "hint error");

    // 変換結果がなければ、編集中の入力をそのまま残す。
    if (result.value) input.value = result.value;
    clearResult();
  }

  for (const radio of direction) {
    radio.addEventListener("change", updateDirection);
  }
  updateDirection();
  input.addEventListener("input", clearResult);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    clearResult();
    try {
      result.value = direction.value === "infix" ? toInfix(input.value) : toRpn(input.value);
    } catch (err) {
      input.setAttribute("aria-invalid", "true");
      error.textContent = err.message;
    }
  });
}

onReady(initPage);
