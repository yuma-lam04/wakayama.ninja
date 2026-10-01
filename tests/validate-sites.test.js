const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { test } = require("node:test");

const ROOT = path.resolve(__dirname, "..");

// 実際のCLIを一時コピーで実行し、公開元のJSON・HTMLを変更しない。
function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "wakayama-validation-"));
  t.after(() => {
    assert.equal(path.dirname(root), path.resolve(os.tmpdir()));
    assert.ok(path.basename(root).startsWith("wakayama-validation-"));
    fs.rmSync(root, { recursive: true, force: true });
  });
  fs.mkdirSync(path.join(root, "tools"));
  for (const file of ["validate-sites.js", "site-metadata.js"]) {
    fs.copyFileSync(path.join(ROOT, "tools", file), path.join(root, "tools", file));
  }
  for (const surface of ["apps", "labs"]) {
    const sites = JSON.parse(fs.readFileSync(path.join(ROOT, surface, "sites.json"), "utf8"));
    fs.mkdirSync(path.join(root, surface));
    fs.writeFileSync(path.join(root, surface, "sites.json"), JSON.stringify(sites));
    for (const site of sites) {
      if (!site.url.startsWith("/")) continue;
      const relative = path.join(surface, site.url.slice(1), "index.html");
      fs.mkdirSync(path.dirname(path.join(root, relative)), { recursive: true });
      fs.copyFileSync(path.join(ROOT, relative), path.join(root, relative));
    }
  }
  return {
    editSites(surface, edit) {
      const file = path.join(root, surface, "sites.json");
      const sites = JSON.parse(fs.readFileSync(file, "utf8"));
      edit(sites);
      fs.writeFileSync(file, JSON.stringify(sites));
    },
    removeFooter(relative, partial) {
      const file = path.join(root, relative, "index.html");
      const html = fs.readFileSync(file, "utf8");
      fs.writeFileSync(file, html.replace(`<!-- PARTIAL:${partial} -->`, ""));
    },
    run() {
      const result = spawnSync(process.execPath, [path.join(root, "tools/validate-sites.js")], { encoding: "utf8" });
      assert.ifError(result.error);
      assert.doesNotMatch(result.stderr, /TypeError|ReferenceError/);
      return result;
    },
  };
}

test("現行の本体・labsとmikan-calc・logic-circuitのfooter省略を受け入れる", (t) => {
  const result = fixture(t).run();
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /9 entries validated \(apps\), 5 entries \(labs\)/);
});

for (const wip of [true, false]) {
  for (const [name, url] of [["欠落", undefined], ["数値", 42], ["null", null]]) {
    test(`URL${name}・wip=${wip}でも後続エラーまで報告する`, (t) => {
      const app = fixture(t);
      app.editSites("apps", (sites) => {
        sites[0].url = url;
        sites[0].wip = wip;
        sites[1].title = "";
      });
      app.editSites("labs", (sites) => { sites[0].title = ""; });
      const result = app.run();
      assert.equal(result.status, 1);
      assert.match(result.stderr, /apps\[0\]\.url/);
      assert.match(result.stderr, /apps\[1\]\.title/);
      assert.match(result.stderr, /labs\[0\]\.title/);
      assert.doesNotMatch(result.stdout, /entries validated/);
    });
  }
}

for (const [wip, url, expected] of [[true, "#", 0], [true, "/panda", 0], [true, "https://example.com", 1], [false, "#", 1]]) {
  test(`wip=${wip}・URL=${url}の既存ルールを維持する`, (t) => {
    const app = fixture(t);
    app.editSites("apps", (sites) => { Object.assign(sites[0], { wip, url }); });
    const result = app.run();
    assert.equal(result.status, expected, result.stderr);
    if (expected) assert.match(result.stderr, /apps\[0\]/);
  });
}

for (const [relative, partial] of [["apps/panda", "footer"], ["labs/tree", "labsFooter"]]) {
  test(`${relative}のfooter欠落を検出する`, (t) => {
    const app = fixture(t);
    app.removeFooter(relative, partial);
    const result = app.run();
    assert.equal(result.status, 1);
    assert.ok(result.stderr.includes(`${partial} partial`), result.stderr);
  });
}
