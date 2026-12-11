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

/**
 * _headers のブロックを { pattern, headers: [{ name, value }] } の配列へ解析する。
 * 空行と # コメント行は無視する。
 */
function parseHeaders(content) {
  const rules = [];
  let current = null;

  for (const rawLine of content.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (trimmed === "" || trimmed.startsWith("#")) {
      continue;
    }

    if (/^\s/.test(rawLine)) {
      assert.ok(current, `パターン行より前にヘッダ行が出現しました: ${rawLine}`);
      const colonIndex = trimmed.indexOf(":");
      assert.ok(colonIndex > 0, `ヘッダ形式が不正です: ${rawLine}`);
      current.headers.push({
        name: trimmed.slice(0, colonIndex).trim(),
        value: trimmed.slice(colonIndex + 1).trim(),
      });
    } else {
      current = { pattern: trimmed, headers: [] };
      rules.push(current);
    }
  }

  return rules;
}

/**
 * Cloudflare _headers のスプラット (*) パターンをパス照合用の正規表現へ変換する。
 */
function matchesHeaderPattern(pattern, requestPath) {
  const escaped = pattern.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*");
  return new RegExp(`^${escaped}$`).test(requestPath);
}

test("build-deploy.js 実行で dist/main/_redirects が生成される", (t) => {
  const tempRoot = runBuildDeployInTemp(t);
  const builtRedirects = path.join(tempRoot, "dist", "main", "_redirects");
  assert.ok(fs.existsSync(builtRedirects), "dist/main/_redirects が生成される");
  assert.equal(
    fs.readFileSync(builtRedirects, "utf8"),
    fs.readFileSync(path.join(ROOT, "apps", "_redirects"), "utf8")
  );
});

test("apps/_headers と labs/_headers に基本保護・キャッシュ設定があり Cache-Control が重複マッチしない", () => {
  const expectedByPattern = new Map([
    [
      "/*",
      [
        { name: "X-Content-Type-Options", value: "nosniff" },
        { name: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { name: "X-Frame-Options", value: "SAMEORIGIN" },
      ],
    ],
    [
      "/shared/*.png",
      [{ name: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" }],
    ],
    [
      "/*.css",
      [{ name: "Cache-Control", value: "public, max-age=300, must-revalidate" }],
    ],
    [
      "/*.js",
      [{ name: "Cache-Control", value: "public, max-age=300, must-revalidate" }],
    ],
  ]);

  // どの公開パスに対しても Cache-Control が複数ルールに重複一致しないことを確認する。
  const samplePaths = [
    "/",
    "/index.html",
    "/shared/og-image.png",
    "/shared/favicon.png",
    "/shared/shared.css",
    "/shared/nav.js",
    "/panda/style.css",
    "/panda/script.js",
    "/sort/script.js",
  ];

  for (const relPath of ["apps/_headers", "labs/_headers"]) {
    const filePath = path.join(ROOT, relPath);
    assert.ok(fs.existsSync(filePath), `${relPath} が存在する`);

    const rules = parseHeaders(fs.readFileSync(filePath, "utf8"));
    assert.deepEqual(
      rules.map((rule) => rule.pattern),
      Array.from(expectedByPattern.keys()),
      `${relPath} のパターン構成が一致する`
    );

    for (const rule of rules) {
      assert.deepEqual(
        rule.headers,
        expectedByPattern.get(rule.pattern),
        `${relPath} の ${rule.pattern} ヘッダ内容が一致する`
      );
    }

    for (const samplePath of samplePaths) {
      const matchedCacheControls = rules
        .filter((rule) => matchesHeaderPattern(rule.pattern, samplePath))
        .flatMap((rule) => rule.headers)
        .filter((header) => header.name.toLowerCase() === "cache-control");
      assert.ok(
        matchedCacheControls.length <= 1,
        `${relPath}: ${samplePath} に Cache-Control が重複マッチしています (${matchedCacheControls.length}件)`
      );
    }
  }
});

test("build-deploy.js 実行で dist/main/_headers と dist/labs/_headers が生成される", (t) => {
  const tempRoot = runBuildDeployInTemp(t);
  for (const [surface, sourceRel] of [
    ["main", "apps/_headers"],
    ["labs", "labs/_headers"],
  ]) {
    const builtHeaders = path.join(tempRoot, "dist", surface, "_headers");
    assert.ok(fs.existsSync(builtHeaders), `dist/${surface}/_headers が生成される`);
    assert.equal(
      fs.readFileSync(builtHeaders, "utf8"),
      fs.readFileSync(path.join(ROOT, sourceRel), "utf8")
    );
  }
});
