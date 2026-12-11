const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { test } = require("node:test");

const ROOT = path.resolve(__dirname, "..");

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "wakayama-generated-"));
  t.after(() => {
    assert.equal(path.dirname(root), path.resolve(os.tmpdir()));
    assert.ok(path.basename(root).startsWith("wakayama-generated-"));
    fs.rmSync(root, { recursive: true, force: true });
  });
  for (const directory of ["apps", "labs", "shared", "_partials", "tools"]) {
    fs.cpSync(path.join(ROOT, directory), path.join(root, directory), { recursive: true });
  }
  fs.copyFileSync(path.join(ROOT, "package.json"), path.join(root, "package.json"));
  function read(file) { return fs.readFileSync(path.join(root, file), "utf8"); }
  function write(file, content) { fs.writeFileSync(path.join(root, file), content); }
  function snapshot() {
    return fs.readdirSync(root, { recursive: true }).sort().flatMap((file) => {
      const full = path.join(root, file);
      const stat = fs.statSync(full);
      return stat.isFile() ? [[file, fs.readFileSync(full).toString("base64"), stat.mtimeMs]] : [];
    });
  }
  function run(script, args = []) {
    const result = spawnSync(process.execPath, [path.join(root, "tools", script), ...args], { cwd: root, encoding: "utf8" });
    assert.ifError(result.error);
    return result;
  }
  function npm(name) {
    // 呼び出すスクリプト名は下記テストの固定値のみ。
    const result = spawnSync(process.platform === "win32" ? "npm.cmd" : "npm", ["run", name], {
      cwd: root, encoding: "utf8", shell: process.platform === "win32",
    });
    assert.ifError(result.error);
    return result;
  }
  return { read, write, snapshot, run, npm,
    remove(file) { fs.unlinkSync(path.join(root, file)); },
    exists(file) { return fs.existsSync(path.join(root, file)); },
  };
}

function succeeds(result) { assert.equal(result.status, 0, result.stdout + result.stderr); }
function failsWithoutWriting(app, action, target) {
  const before = app.snapshot();
  const result = action();
  assert.equal(result.status, 1, result.stdout + result.stderr);
  assert.ok(result.stderr.replaceAll("\\", "/").includes(target), result.stderr);
  assert.match(result.stderr, /npm run generate/);
  assert.deepEqual(app.snapshot(), before, "内容・更新日時・ファイル一覧を変更しない");
}

for (const file of ["apps/index.html", "labs/index.html", "apps/panda/index.html", "labs/404.html"]) {
  test(`${file}の生成漏れを検出し、明示的生成で解消する`, (t) => {
    const app = fixture(t);
    const original = app.read(file);
    const stale = original.replace(/(<!-- (?:PARTIAL:\w+[^>]*|SITES:cards|LABS:cards) -->)[\s\S]*?(<!-- \/(?:PARTIAL:\w+|SITES:cards|LABS:cards) -->)/, "$1古い生成内容$2");
    assert.notEqual(stale, original);
    app.write(file, stale);
    failsWithoutWriting(app, () => app.run("build-partials.js", ["--check"]), file);
    succeeds(app.run("build-partials.js"));
    succeeds(app.run("build-partials.js", ["--check"]));
    assert.equal(app.read(file), original);
  });
}

for (const file of ["apps/sitemap.xml", "labs/sitemap.xml"]) {
  for (const missing of [false, true]) {
    test(`${file}の${missing ? "欠落" : "古い内容"}を検出する`, (t) => {
      const app = fixture(t);
      if (missing) app.remove(file);
      else app.write(file, "<古いサイトマップ/>");
      failsWithoutWriting(app, () => app.run("build-sitemap.js", ["--check"]), file);
      succeeds(app.run("build-sitemap.js"));
      succeeds(app.run("build-sitemap.js", ["--check"]));
    });
  }
}

test("LF・CRLFどちらの生成済みファイルも書き換えずに検証する", (t) => {
  const app = fixture(t);
  for (const newline of ["\n", "\r\n"]) {
    for (const [file] of app.snapshot()) {
      if (/\.(html|xml)$/.test(file)) app.write(file, app.read(file).replace(/\r\n/g, "\n").replace(/\n/g, newline));
    }
    const before = app.snapshot();
    succeeds(app.run("build-partials.js", ["--check"]));
    succeeds(app.run("build-sitemap.js", ["--check"]));
    assert.deepEqual(app.snapshot(), before);
  }
});

test("個別指定と--checkを併用して対象外を検証・変更しない", (t) => {
  const app = fixture(t);
  app.write("labs/index.html", "<!-- LABS:cards -->古いカード<!-- /LABS:cards -->");
  const before = app.snapshot();
  succeeds(app.run("build-partials.js", ["--check", "apps/panda"]));
  succeeds(app.run("build-partials.js", ["apps/panda", "--check"]));
  assert.deepEqual(app.snapshot(), before);
});

test("verifyは生成漏れを補正せず、generate後に検証・配信ビルドが成功する", (t) => {
  const app = fixture(t);
  const original = app.read("_partials/footer.html");
  app.write("_partials/footer.html", `${original}\n<!-- 生成検証テスト -->`);
  failsWithoutWriting(app, () => app.npm("verify"), "apps/");
  failsWithoutWriting(app, () => app.npm("build:deploy"), "apps/");
  assert.equal(app.exists("dist"), false);
  succeeds(app.npm("generate"));
  const before = app.snapshot();
  succeeds(app.npm("verify"));
  assert.deepEqual(app.snapshot(), before);
  succeeds(app.npm("build:deploy"));
  assert.equal(app.read("dist/main/index.html"), app.read("apps/index.html"));
  assert.equal(app.read("dist/labs/index.html"), app.read("labs/index.html"));
  for (const surface of ["main", "labs"]) {
    assert.equal(app.read(`dist/${surface}/shared/nav.js`), app.read("shared/nav.js"));
    assert.ok(app.exists(`dist/${surface}/404.html`));
  }
});

for (const [label, newline] of [["LF", "\n"], ["CRLF", "\r\n"]]) {
  test(`${label}の生成済みファイルを再生成しても改行コードを維持し、再実行で更新しない`, (t) => {
    const app = fixture(t);
    // リポジトリ側の改行コードに依存しないよう、対象HTMLの改行を揃える
    const htmlFiles = app.snapshot().map(([file]) => file.replaceAll("\\", "/")).filter((file) => /^(apps|labs|shared)[\\/].*\.html$/.test(file));
    for (const file of htmlFiles) app.write(file, app.read(file).replace(/\r\n/g, "\n").replace(/\n/g, newline));
    const expected = Object.fromEntries(htmlFiles.map((file) => [file, app.read(file)]));

    // 生成済みの内容を古い状態にして、再生成で書き込みを発生させる
    for (const file of ["apps/index.html", "labs/index.html", "labs/404.html"]) {
      const stale = expected[file].replace(/(<!-- (?:PARTIAL:\w+[^>]*|SITES:cards|LABS:cards) -->)[\s\S]*?(<!-- \/(?:PARTIAL:\w+|SITES:cards|LABS:cards) -->)/, "$1古い生成内容$2");
      assert.notEqual(stale, expected[file]);
      app.write(file, stale);
    }
    const first = app.run("build-partials.js");
    succeeds(first);
    assert.match(first.stdout, /updated:/);
    for (const file of htmlFiles) {
      const html = app.read(file);
      assert.equal(html, expected[file], `${file}が元の改行コードのまま再生成される`);
      if (newline === "\n") assert.ok(!html.includes("\r"), `${file}にCRが混入している`);
      else assert.ok(!/(?<!\r)\n/.test(html), `${file}にLF単独の改行が混入している`);
    }

    // 再実行しても書き込みがなく、検証も通る
    const before = app.snapshot();
    const second = app.run("build-partials.js");
    succeeds(second);
    assert.doesNotMatch(second.stdout, /updated:/);
    succeeds(app.run("build-partials.js", ["--check"]));
    assert.deepEqual(app.snapshot(), before);
  });
}
