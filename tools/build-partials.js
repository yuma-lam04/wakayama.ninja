#!/usr/bin/env node
/**
 * build-partials.js
 *
 * apps/ 配下の各 index.html と、shared/404.html にあるマーカーを
 * _partials/ の中身で置き換える。
 *
 * マーカー仕様:
 *   <!-- PARTIAL:nav active=kenmindo -->
 *   ...(展開済みの中身。初回はカラ)...
 *   <!-- /PARTIAL:nav -->
 *
 *   <!-- PARTIAL:footer -->
 *   <!-- /PARTIAL:footer -->
 *
 * - 開始タグと終了タグの間を毎回まるごと置換するから、何回ビルドしても冪等。
 * - nav は active=KEY を見て、_partials/nav.html 内の <li data-key="KEY"> に
 *   class="nav-active" を付けてから埋め込む。
 * - active 指定がない、またはマッチするキーがなければそのまま埋め込む。
 *
 * 使い方:
 *   node tools/build-partials.js                    # apps/ 全体 + shared/404.html
 *   node tools/build-partials.js apps/kenmindo      # 特定ディレクトリだけ
 */

const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const PARTIALS_DIR = path.join(ROOT, "_partials");
const APPS_DIR = path.join(ROOT, "apps");
const SHARED_DIR = path.join(ROOT, "shared");

// apps/ 以外で明示的に処理対象に含めるファイル(ROOTからの相対パス)
const EXTRA_FILES = [
  "shared/404.html",
];

// _partials/ を読み込んでキャッシュ
const partials = {};
for (const file of fs.readdirSync(PARTIALS_DIR)) {
  if (file.endsWith(".html")) {
    const name = path.basename(file, ".html");
    partials[name] = fs.readFileSync(path.join(PARTIALS_DIR, file), "utf8").trim();
  }
}

/**
 * nav パーシャルに active クラスを差し込む。
 * data-key="KEY" を持つ <li> に nav-active クラスを付ける。
 */
function applyActive(html, activeKey) {
  if (!activeKey) return html;
  const re = new RegExp(`<li data-key="${activeKey}"`, "g");
  return html.replace(re, `<li data-key="${activeKey}" class="nav-active"`);
}

/**
 * 1ファイルの中身を変換する。
 */
function transform(content) {
  // <!-- PARTIAL:NAME [attrs] --> ... <!-- /PARTIAL:NAME -->
  const re = /<!--\s*PARTIAL:(\w+)([^>]*)-->[\s\S]*?<!--\s*\/PARTIAL:\1\s*-->/g;
  return content.replace(re, (match, name, attrs) => {
    const partial = partials[name];
    if (partial === undefined) {
      console.warn(`  [warn] unknown partial: ${name}`);
      return match;
    }
    // attrs から active=xxx を抽出
    const activeMatch = attrs.match(/active=(\w+)/);
    const activeKey = activeMatch ? activeMatch[1] : null;
    const body = name === "nav" ? applyActive(partial, activeKey) : partial;
    const attrStr = attrs.trim() ? ` ${attrs.trim()}` : "";
    return `<!-- PARTIAL:${name}${attrStr} -->\n${body}\n<!-- /PARTIAL:${name} -->`;
  });
}

/**
 * 1ファイルに対して変換を実行。
 */
function processFile(filePath) {
  if (!fs.existsSync(filePath)) {
    console.warn(`  [skip] not found: ${path.relative(ROOT, filePath)}`);
    return;
  }
  const before = fs.readFileSync(filePath, "utf8");
  const after = transform(before);
  if (before !== after) {
    fs.writeFileSync(filePath, after, "utf8");
    console.log(`  updated: ${path.relative(ROOT, filePath)}`);
  } else {
    console.log(`  no change: ${path.relative(ROOT, filePath)}`);
  }
}

/**
 * apps/ 以下を再帰的にたどって index.html を処理。
 */
function processDir(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      processDir(full);
    } else if (entry.name === "index.html") {
      processFile(full);
    }
  }
}

// エントリポイント
const arg = process.argv[2];
const target = arg ? path.resolve(ROOT, arg) : APPS_DIR;

console.log(`build-partials: ${path.relative(ROOT, target) || "."}`);
console.log(`partials loaded: ${Object.keys(partials).join(", ")}`);
processDir(target);

// 引数なし(=apps/全体処理)の時だけ、EXTRA_FILES も処理する。
// 個別ディレクトリ指定時は範囲外扱い。
if (!arg) {
  for (const rel of EXTRA_FILES) {
    processFile(path.join(ROOT, rel));
  }
}

console.log("done.");
