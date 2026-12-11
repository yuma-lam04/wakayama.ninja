const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { test } = require("node:test");

const ROOT = path.resolve(__dirname, "..");

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "wakayama-partials-"));
  t.after(() => {
    assert.equal(path.dirname(root), path.resolve(os.tmpdir()));
    assert.ok(path.basename(root).startsWith("wakayama-partials-"));
    fs.rmSync(root, { recursive: true, force: true });
  });
  function write(relative, content) {
    const file = path.join(root, relative);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content);
  }
  const htmlFiles = [];
  for (const directory of ["apps", "labs", "shared", "_partials"]) {
    for (const relative of fs.readdirSync(path.join(ROOT, directory), { recursive: true })) {
      if (!relative.endsWith(".html") && relative !== "sites.json") continue;
      const file = path.join(directory, relative);
      write(file, fs.readFileSync(path.join(ROOT, file)));
      if (relative.endsWith(".html") && directory !== "_partials") htmlFiles.push(file);
    }
  }
  for (const file of ["build-partials.js", "site-metadata.js"]) {
    write(path.join("tools", file), fs.readFileSync(path.join(ROOT, "tools", file)));
  }
  return {
    root,
    htmlFiles,
    read(relative) { return fs.readFileSync(path.join(root, relative), "utf8"); },
    write,
    remove(relative) { fs.unlinkSync(path.join(root, relative)); },
    snapshot() { return htmlFiles.map((file) => fs.readFileSync(path.join(root, file), "utf8")); },
    run(args = []) {
      const result = spawnSync(process.execPath, [path.join(root, "tools/build-partials.js"), ...args], { encoding: "utf8" });
      assert.ifError(result.error);
      return result;
    },
  };
}

function assertFailure(app, before, target, cause, args = []) {
  const result = app.run(args);
  assert.equal(result.status, 1, result.stdout + result.stderr);
  assert.ok(result.stderr.replaceAll("\\", "/").includes(target), result.stderr);
  assert.match(result.stderr, cause);
  assert.deepEqual(app.snapshot(), before, "失敗時は全HTMLを維持する");
  assert.doesNotMatch(result.stdout, /updated:|done\./);
}

for (const surface of ["apps", "labs"]) {
  for (const [name, content, cause] of [
    ["欠落", undefined, /ENOENT|見つかりません/],
    ["構文エラー", "{", /JSON|parse/i],
    ["配列以外", "{}", /配列|array/i],
  ]) {
    test(`${surface}/sites.jsonの${name}でHTMLを変更せず失敗する`, (t) => {
      const app = fixture(t);
      const target = `${surface}/sites.json`;
      if (content === undefined) app.remove(target);
      else app.write(target, content);
      assertFailure(app, app.snapshot(), target, cause);
    });
  }
}

test("最後の404で不明なpartialを見つけても先行ページを書き換えない", (t) => {
  const app = fixture(t);
  app.write("apps/index.html", "<!-- SITES:cards -->古いカード<!-- /SITES:cards -->");
  app.write("labs/404.html", "<!-- PARTIAL:missing -->古い内容<!-- /PARTIAL:missing -->");
  assertFailure(app, app.snapshot(), "labs/404.html", /missing/);
});

test("後続のカード変換が失敗しても先行ページを書き換えない", (t) => {
  const app = fixture(t);
  app.write("apps/index.html", "<!-- SITES:cards -->古いカード<!-- /SITES:cards -->");
  app.write("labs/sites.json", "[null]");
  assertFailure(app, app.snapshot(), "labs/index.html", /null/);
});

test("既存の生成内容を維持し、再生成が冪等である", (t) => {
  const app = fixture(t);
  const expected = app.snapshot();
  const top = fs.readFileSync(path.join(ROOT, "apps/index.html"), "utf8");
  app.write("apps/index.html", top.replace(/(<!-- SITES:cards -->)[\s\S]*?(<!-- \/SITES:cards -->)/, "$1古いカード$2"));
  const first = app.run();
  assert.equal(first.status, 0, first.stderr);
  assert.deepEqual(app.snapshot(), expected);
  const second = app.run();
  assert.equal(second.status, 0, second.stderr);
  assert.deepEqual(app.snapshot(), expected);
  assert.doesNotMatch(second.stdout, /updated:/);
});

test("本体・labsトップのカードをアイコンなしの文字一覧として生成する", (t) => {
  const app = fixture(t);
  const result = app.run();
  assert.equal(result.status, 0, result.stderr);

  for (const file of ["apps/index.html", "labs/index.html"]) {
    const html = app.read(file);
    assert.doesNotMatch(html, /class="card-icon"/);
    assert.match(html, /<div class="card-heading">[\s\S]*?<p class="card-meta">/);
  }
});

test("個別指定では対象だけ生成し、対象外の不明partialは処理しない", (t) => {
  const app = fixture(t);
  app.write("apps/panda/index.html", "<!-- PARTIAL:nav active=panda -->古いnav<!-- /PARTIAL:nav -->");
  app.write("labs/404.html", "<!-- PARTIAL:missing --><!-- /PARTIAL:missing -->");
  const before = app.snapshot();
  const result = app.run(["apps/panda"]);
  assert.equal(result.status, 0, result.stderr);
  const after = app.snapshot();
  const changed = after.filter((html, index) => html !== before[index]);
  assert.equal(changed.length, 1);
  assert.match(changed[0], /class="nav-active"/);
  assert.match(changed[0], /aria-current="page"/);
  assert.doesNotMatch(changed[0], /古いnav/);
  assert.equal(app.run(["apps/panda"]).status, 0);
  assert.deepEqual(app.snapshot(), after);
});

// 改行コードを newline に揃える(テスト用の fixture 準備)
function withNewline(text, newline) {
  return text.replace(/\r\n/g, "\n").replace(/\n/g, newline);
}

// 改行コードが newline だけで構成されている(混在していない)ことを確認する
function assertOnlyNewline(text, newline, label) {
  if (newline === "\n") assert.ok(!text.includes("\r"), `${label}: LFファイルにCRが混入している`);
  else assert.ok(!/(?<!\r)\n/.test(text), `${label}: CRLFファイルにLF単独の改行が混入している`);
}

for (const [fileLabel, fileNewline] of [["LF", "\n"], ["CRLF", "\r\n"]]) {
  for (const [partialLabel, partialNewline] of [["LF", "\n"], ["CRLF", "\r\n"]]) {
    test(`${fileLabel}のHTMLを${partialLabel}のpartialで再生成しても改行コードを維持し、再実行で更新しない`, (t) => {
      const app = fixture(t);
      // リポジトリ側の改行コードに依存しないよう、全HTMLとpartialの改行を揃える
      for (const file of app.htmlFiles) app.write(file, withNewline(app.read(file), fileNewline));
      for (const file of fs.readdirSync(path.join(app.root, "_partials"))) {
        const relative = path.join("_partials", file);
        app.write(relative, withNewline(app.read(relative), partialNewline));
      }
      const expected = app.snapshot();

      // 生成結果が古い状態を作り、partialとカード両方の書き換えを発生させる
      const top = app.read("apps/index.html");
      app.write("apps/index.html", top.replace(/(<!-- SITES:cards -->)[\s\S]*?(<!-- \/SITES:cards -->)/, "$1古いカード$2"));
      const panda = app.read("apps/panda/index.html");
      app.write("apps/panda/index.html", panda.replace(/(<!-- PARTIAL:nav[^>]*-->)[\s\S]*?(<!-- \/PARTIAL:nav -->)/, "$1古いnav$2"));

      const first = app.run();
      assert.equal(first.status, 0, first.stderr);
      assert.match(first.stdout, /updated:/);
      const after = app.snapshot();
      assert.deepEqual(after, expected, "元の改行コードのまま既存の生成内容へ戻る");
      app.htmlFiles.forEach((file, index) => assertOnlyNewline(after[index], fileNewline, file));

      // 再実行しても書き込みが発生しない
      const second = app.run();
      assert.equal(second.status, 0, second.stderr);
      assert.doesNotMatch(second.stdout, /updated:/);
      assert.deepEqual(app.snapshot(), expected);
    });
  }
}

test("マーカー外にCRLFが含まれる混在ファイルはCRLFへ揃える", (t) => {
  const app = fixture(t);
  app.write("apps/panda/index.html", "<p>a</p>\r\n<!-- PARTIAL:footer --><!-- /PARTIAL:footer -->\n<p>b</p>\n");
  const result = app.run(["apps/panda"]);
  assert.equal(result.status, 0, result.stderr);
  const html = app.read("apps/panda/index.html");
  assertOnlyNewline(html, "\r\n", "apps/panda/index.html");
  assert.equal(app.run(["apps/panda"]).stdout.includes("updated:"), false);
});
