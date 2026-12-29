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

/**
 * PNGファイルのシグネチャとIHDRチャンクから画像幅・高さを読み取る。
 */
function readPngDimensions(filePath) {
  const buf = fs.readFileSync(filePath);
  const pngSignature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  assert.ok(buf.length >= 24, `${filePath} のPNGヘッダ長が不足しています`);
  assert.ok(buf.subarray(0, 8).equals(pngSignature), `${filePath} がPNGシグネチャを持ちます`);
  assert.equal(buf.subarray(12, 16).toString("ascii"), "IHDR", `${filePath} の先頭チャンクがIHDRです`);
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  };
}

/**
 * 公開対象の追跡済みHTMLファイル一覧を取得する（archive/ や未追跡ファイルは対象外）。
 */
function listTrackedPublicHtmlFiles() {
  const gitResult = spawnSync("git", ["ls-files", "apps", "labs", "shared/404.html"], {
    cwd: ROOT,
    encoding: "utf8",
  });
  assert.ifError(gitResult.error);
  assert.equal(gitResult.status, 0, gitResult.stderr);
  return gitResult.stdout
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((rel) => rel.endsWith(".html"));
}

test("公開対象HTMLとcreate-site.jsの /shared/favicon.png リンクに sizes=\"512x512\" が明示されている", () => {
  const htmlFiles = listTrackedPublicHtmlFiles();
  assert.ok(htmlFiles.length > 0, "公開対象HTMLが1件以上見つかる");

  const targets = [...htmlFiles, "tools/create-site.js"];

  for (const rel of targets) {
    const content = fs.readFileSync(path.join(ROOT, rel), "utf8");
    const faviconLinks = content.match(/<link\b[^>]*href="\/shared\/favicon\.png"[^>]*>/g) || [];
    // htmxの読み込み用HTML断片を除き、各ページと新規サイト用テンプレートでリンクの有無も確認する。
    if (rel !== "apps/tech-zoo/snippet.html") {
      assert.ok(faviconLinks.length > 0, `${rel} に /shared/favicon.png リンクがありません`);
    }
    for (const tag of faviconLinks) {
      assert.match(
        tag,
        /\bsizes="512x512"/,
        `${rel} の /shared/favicon.png リンクに sizes="512x512" がありません: ${tag}`
      );
    }
  }
});

test("共通PNG 4 件が有効なPNGであり解像度が維持されている", () => {
  const expectedDimensions = [
    ["shared/og-image.png", 1200, 630],
    ["shared/favicon.png", 512, 512],
    ["shared/favicon-192.png", 192, 192],
    ["shared/apple-touch-icon.png", 180, 180],
  ];

  for (const [rel, width, height] of expectedDimensions) {
    const filePath = path.join(ROOT, rel);
    assert.ok(fs.existsSync(filePath), `${rel} が存在する`);
    assert.deepEqual(readPngDimensions(filePath), { width, height }, `${rel} の解像度が維持されている`);
  }
});
