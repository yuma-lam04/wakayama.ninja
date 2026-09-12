const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { test } = require("node:test");

const source = fs.readFileSync(path.resolve(__dirname, "..", "labs", "sort", "algorithms.js"), "utf8");
const context = vm.createContext({ window: {}, Math });
vm.runInContext(source, context);
const { createGenerator } = context.window.SortAlgorithms;

const algorithms = [
  "bubble", "cocktail", "selection", "insertion", "gnome", "shell",
  "merge", "quick", "heap", "bucket", "radix", "counting",
];

const datasets = {
  "重複値": [42, 18, 42, 27, 18],
  "全要素同値": [33, 33, 33, 33],
  "みかん": [91, 24, 67, 10, 58, 35],
  "山": [1382, 1372, 1269, 1207, 1122, 1120],
};

function items(values) {
  return values.map((value, index) => ({ id: `item-${index}`, label: `項目${index}`, value }));
}

function run(name, values, order, random = Math.random) {
  const target = items(values);
  const steps = [];
  const generator = createGenerator(name, target, { order, random });
  for (let next = generator.next(); !next.done; next = generator.next()) {
    steps.push(next.value);
    assert.ok(steps.length < 100000, `${name}が完了しません`);
  }
  return { target, steps };
}

for (const name of algorithms) {
  for (const order of ["asc", "desc"]) {
    test(`${name}: ${order}で各データを並べ替える`, () => {
      for (const [dataset, values] of Object.entries(datasets)) {
        const result = run(name, values, order);
        const expected = [...values].sort((left, right) => order === "asc" ? left - right : right - left);
        assert.deepEqual(result.target.map((item) => item.value), expected, dataset);
      }
    });
  }
}

for (const order of ["asc", "desc"]) {
  test(`bogo: ${order}で並べ替える`, () => {
    const values = order === "asc" ? [2, 1] : [1, 2];
    const result = run("bogo", values, order, () => 0);
    assert.deepEqual(result.target.map((item) => item.value), order === "asc" ? [1, 2] : [2, 1]);
  });
}

test("特殊表示に必要なステップ情報を維持する", () => {
  const heapSteps = run("heap", [4, 1, 3, 2], "asc").steps;
  assert.ok(heapSteps.some((step) => typeof step.heapSize === "number"));

  for (const name of ["bucket", "radix", "counting"]) {
    const steps = run(name, [31, 12, 24, 12], "asc").steps;
    assert.ok(steps.length > 0);
    assert.ok(steps.every((step) => step.type === "distribution"));
    assert.ok(steps.every((step) => step.workspace.type === name));
    assert.ok(steps.some((step) => step.reads > 0));
    assert.ok(steps.some((step) => step.writes > 0));
  }
});

test("並び順は明示的な実行条件として必要になる", () => {
  assert.throws(() => createGenerator("bubble", items([2, 1]), {}), /未対応の並び順/);
});

test("アルゴリズムを画面制御より先に読み込む", () => {
  const html = fs.readFileSync(path.resolve(__dirname, "..", "labs", "sort", "index.html"), "utf8");
  assert.ok(html.indexOf('src="algorithms.js') < html.indexOf('src="script.js'));
});
