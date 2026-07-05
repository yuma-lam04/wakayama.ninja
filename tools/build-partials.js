#!/usr/bin/env node
/**
 * build-partials.js
 *
 * apps/ 配下の各 index.html と、shared/404.html にあるマーカーを
 * _partials/ の中身や sites.json のデータで置き換える。
 *
 * 対応マーカー:
 *
 *   <!-- PARTIAL:nav active=kenmindo -->
 *   ...(展開済みの中身。初回はカラ)...
 *   <!-- /PARTIAL:nav -->
 *
 *   <!-- PARTIAL:footer -->
 *   <!-- /PARTIAL:footer -->
 *
 *   <!-- SITES:cards -->
 *   ...(展開済みのカード群。初回はカラ)...
 *   <!-- /SITES:cards -->
 *
 * - 開始タグと終了タグの間を毎回まるごと置換するから、何回ビルドしても冪等。
 * - nav は active=KEY を見て、_partials/nav.html 内の <li data-key="KEY"> に
 *   class="nav-active" を付けてから埋め込む。KEYはハイフン可(例: mikan-calc)。
 * - SITES:cards は apps/sites.json を読んでカードHTMLを生成する。
 *
 * 使い方:
 *   node tools/build-partials.js                    # apps/ 全体 + shared/404.html
 *   node tools/build-partials.js apps/kenmindo      # 特定ディレクトリだけ
 */

const fs = require("fs");
const path = require("path");
const { getCategoryLabel, loadSites, ROOT, SITES_JSON } = require("./site-metadata");

const PARTIALS_DIR = path.join(ROOT, "_partials");
const APPS_DIR = path.join(ROOT, "apps");
const LABS_DIR = path.join(ROOT, "labs");
const LABS_JSON = path.join(LABS_DIR, "sites.json");

const LAB_CATEGORY_LABELS = {
  algorithm: "アルゴリズム",
  "data-structure": "データ構造",
  hardware: "ハードウェア",
  memory: "記憶",
  os: "OS",
};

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

// sites.json を読み込んでキャッシュ(トップページ用)
const sites = loadSitesSafely();
const labs = loadJsonSafely(LABS_JSON, []);

/**
 * HTMLエスケープ(テキストノード・属性値共通で使える簡易版)
 */
function escapeHtml(str) {
  if (str === null || str === undefined) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function loadSitesSafely() {
  if (!fs.existsSync(SITES_JSON)) {
    return [];
  }

  try {
    return loadSites();
  } catch (e) {
    console.warn(`  [warn] sites.json parse error: ${e.message}`);
    return [];
  }
}

function loadJsonSafely(filePath, fallback) {
  if (!fs.existsSync(filePath)) {
    return fallback;
  }

  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch (e) {
    console.warn(`  [warn] json parse error: ${path.relative(ROOT, filePath)}: ${e.message}`);
    return fallback;
  }
}

function renderCardMeta(site, getLabel = getCategoryLabel) {
  const metaParts = [];
  const categoryLabel = getLabel(site.category);

  if (categoryLabel) {
    metaParts.push(
      `<span class="card-meta-chip card-meta-chip--${escapeHtml(site.category)}">${escapeHtml(categoryLabel)}</span>`
    );
  }

  if (metaParts.length === 0) {
    return "";
  }

  return `          <div class="card-meta">${metaParts.join("")}</div>`;
}

/**
 * nav パーシャルに active クラスを差し込む。
 * data-key="KEY" を持つ <li> に nav-active クラスを付ける。
 */
function applyActive(html, activeKey) {
  if (!activeKey) return html;
  const re = new RegExp(`<li data-key="${activeKey}"([^>]*)>(\\s*)<a `, "g");
  return html.replace(
    re,
    `<li data-key="${activeKey}"$1 class="nav-active">$2<a aria-current="page" `
  );
}

/**
 * sites.json の1エントリからカードHTMLを生成する。
 */
function renderCard(site, getLabel = getCategoryLabel) {
  const classes = ["site-card"];
  if (site.wip) classes.push("site-card--wip");

  const dataAttrs = [
    `data-key="${escapeHtml(site.key)}"`,
    `data-category="${escapeHtml(site.category || "")}"`,
    `data-tags="${escapeHtml((site.tags || []).join(","))}"`,
    `data-added="${escapeHtml(site.added || "")}"`,
  ].join(" ");

  // wip かつ url が # の場合はクリック無効化
  const isDisabled = site.wip && site.url === "#";
  const hrefAttr = `href="${escapeHtml(site.url)}"`;
  const disabledAttrs = isDisabled
    ? ' aria-disabled="true" onclick="return false;"'
    : "";

  const wipBadge = site.wip
    ? '<span class="wip-badge">準備中</span>'
    : "";
  const metaHtml = renderCardMeta(site, getLabel);

  return [
    `      <a ${hrefAttr} class="${classes.join(" ")}" ${dataAttrs}${disabledAttrs}>`,
    `        <span class="card-icon">${escapeHtml(site.icon || "")}</span>`,
    `        <div class="card-body">`,
    `          <h2 class="card-title">${escapeHtml(site.title)}${wipBadge}</h2>`,
    `          <p class="card-desc">${escapeHtml(site.description)}</p>`,
    metaHtml,
    `        </div>`,
    `      </a>`,
  ].join("\n");
}

/**
 * SITES:cards マーカーに流し込むHTMLを生成する。
 */
function renderSitesCards() {
  return sites.map((site) => renderCard(site)).join("\n\n");
}

function renderLabsCards() {
  return labs.map((site) => renderCard(site, (category) => LAB_CATEGORY_LABELS[category] || category)).join("\n\n");
}

/**
 * 1ファイルの中身を変換する。
 */
function transform(content) {
  // <!-- PARTIAL:NAME [attrs] --> ... <!-- /PARTIAL:NAME -->
  const partialRe = /<!--\s*PARTIAL:(\w+)([^>]*)-->[\s\S]*?<!--\s*\/PARTIAL:\1\s*-->/g;
  let result = content.replace(partialRe, (match, name, attrs) => {
    const partial = partials[name];
    if (partial === undefined) {
      console.warn(`  [warn] unknown partial: ${name}`);
      return match;
    }
    // active=KEY のKEYはハイフンも許可(mikan-calcなど)
    const activeMatch = attrs.match(/active=([\w-]+)/);
    const activeKey = activeMatch ? activeMatch[1] : null;
    const body = name.toLowerCase().endsWith("nav") ? applyActive(partial, activeKey) : partial;
    const attrStr = attrs.trim() ? ` ${attrs.trim()}` : "";
    return `<!-- PARTIAL:${name}${attrStr} -->\n${body}\n<!-- /PARTIAL:${name} -->`;
  });

  // <!-- SITES:cards --> ... <!-- /SITES:cards -->
  const sitesRe = /<!--\s*SITES:cards\s*-->[\s\S]*?<!--\s*\/SITES:cards\s*-->/g;
  result = result.replace(sitesRe, () => {
    const body = renderSitesCards();
    return `<!-- SITES:cards -->\n${body}\n      <!-- /SITES:cards -->`;
  });

  // <!-- LABS:cards --> ... <!-- /LABS:cards -->
  const labsRe = /<!--\s*LABS:cards\s*-->[\s\S]*?<!--\s*\/LABS:cards\s*-->/g;
  result = result.replace(labsRe, () => {
    const body = renderLabsCards();
    return `<!-- LABS:cards -->\n${body}\n      <!-- /LABS:cards -->`;
  });

  return result;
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
const targets = arg
  ? [path.resolve(ROOT, arg)]
  : [APPS_DIR, LABS_DIR].filter((dir) => fs.existsSync(dir));

console.log(`build-partials: ${targets.map((target) => path.relative(ROOT, target) || ".").join(", ")}`);
console.log(`partials loaded: ${Object.keys(partials).join(", ")}`);
console.log(`sites loaded: ${sites.length} entries`);
console.log(`labs loaded: ${labs.length} entries`);

for (const target of targets) {
  processDir(target);
}

// 引数なし(=apps/全体処理)の時だけ、EXTRA_FILES も処理する。
// 個別ディレクトリ指定時は範囲外扱い。
if (!arg) {
  for (const rel of EXTRA_FILES) {
    processFile(path.join(ROOT, rel));
  }
}

console.log("done.");
