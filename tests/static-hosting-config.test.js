const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { test } = require("node:test");

const ROOT = path.resolve(__dirname, "..");

/**
 * _redirects の有効行を [from, to, status] の組へ分解する。
 * 空行と # コメント行は無視する。
 */
function parseRedirects(content) {
  return content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== "" && !line.startsWith("#"))
    .map((line) => line.split(/\s+/));
}

/**
 * リポジトリ本体の dist/ を汚さないよう、一時ディレクトリで build-deploy.js を実行する。
 */
function runBuildDeployInTemp(t) {
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "wakayama-hosting-"));
  t.after(() => {
    assert.equal(path.dirname(tempRoot), path.resolve(os.tmpdir()));
    assert.ok(path.basename(tempRoot).startsWith("wakayama-hosting-"));
    fs.rmSync(tempRoot, { recursive: true, force: true });
  });

  for (const directory of ["apps", "labs", "shared", "tools"]) {
    fs.cpSync(path.join(ROOT, directory), path.join(tempRoot, directory), { recursive: true });
  }

  const result = spawnSync(process.execPath, [path.join(tempRoot, "tools", "build-deploy.js")], {
    cwd: tempRoot,
    encoding: "utf8",
  });
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  return tempRoot;
}

test("apps/_redirects に旧URL 4パス×末尾スラッシュ有無の301転送ルールが揃っている", () => {
  const redirectsPath = path.join(ROOT, "apps", "_redirects");
  assert.ok(fs.existsSync(redirectsPath), "apps/_redirects が存在する");

  const rules = parseRedirects(fs.readFileSync(redirectsPath, "utf8"));
  const expected = [
    ["/top", "https://wakayama.ninja/", "301"],
    ["/top/", "https://wakayama.ninja/", "301"],
    ["/sort", "https://labs.wakayama.ninja/sort", "301"],
    ["/sort/", "https://labs.wakayama.ninja/sort", "301"],
    ["/search", "https://labs.wakayama.ninja/search", "301"],
    ["/search/", "https://labs.wakayama.ninja/search", "301"],
    ["/tree", "https://labs.wakayama.ninja/tree", "301"],
    ["/tree/", "https://labs.wakayama.ninja/tree", "301"],
  ];

  assert.equal(rules.length, expected.length);
  assert.deepEqual(rules, expected);
});

test("旧HTML転送ページ 4 件が削除済みである", () => {
  for (const legacyFile of [
    "apps/top/index.html",
    "apps/sort/index.html",
    "apps/search/index.html",
    "apps/tree/index.html",
  ]) {
    assert.equal(
      fs.existsSync(path.join(ROOT, legacyFile)),
      false,
      `${legacyFile} が残っていないこと`
    );
  }
});

test("build-deploy.js 実行で dist/main/_redirects が生成される", (t) => {
  const tempRoot = runBuildDeployInTemp(t);
  const builtRedirects = path.join(tempRoot, "dist", "main", "_redirects");
  assert.ok(fs.existsSync(builtRedirects), "dist/main/_redirects が生成される");
  assert.equal(
    fs.readFileSync(builtRedirects, "utf8"),
    fs.readFileSync(path.join(ROOT, "apps", "_redirects"), "utf8")
  );
});
