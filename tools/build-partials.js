#!/usr/bin/env node
/**
 * build-partials.js
 *
 * apps/ と labs/ 配下の各 index.html、および404ページにあるマーカーを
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
const {
  LAB_CATEGORY_LABELS,
  LABS_JSON,
  getCategoryLabel,
  ROOT,
  SITES_JSON,
} = require("./site-metadata");

const PARTIALS_DIR = path.join(ROOT, "_partials");
const APPS_DIR = path.join(ROOT, "apps");
const LABS_DIR = path.join(ROOT, "labs");

// apps/ 以外で明示的に処理対象に含めるファイル(ROOTからの相対パス)
const EXTRA_FILES = [
  "shared/404.html",
  "labs/404.html",
];

// _partials/ を読み込んでキャッシュ
const partials = Object.create(null);
for (const file of fs.readdirSync(PARTIALS_DIR)) {
  if (file.endsWith(".html")) {
    const name = path.basename(file, ".html");
    // 内部表現は LF に統一し、出力時に対象ファイルの改行コードへ揃える
    partials[name] = fs.readFileSync(path.join(PARTIALS_DIR, file), "utf8").replace(/\r\n/g, "\n").trim();
  }
}

// sites.json を読み込んでキャッシュ(トップページ用)
const sites = loadRequiredSites(SITES_JSON);
const labs = loadRequiredSites(LABS_JSON);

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

function loadRequiredSites(filePath) {
  try {
    const data = JSON.parse(fs.readFileSync(filePath, "utf8"));
    if (!Array.isArray(data)) {
      throw new Error("ルートは配列である必要があります");
    }
    return data;
  } catch (e) {
    throw new Error(`${path.relative(ROOT, filePath)}: ${e.message}`);
  }
}

function renderCardMeta(site, getLabel = getCategoryLabel) {
  const categoryLabel = getLabel(site.category);

  if (!categoryLabel) return "";

  return `            <p class="card-meta">${escapeHtml(categoryLabel)}</p>`;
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
    `        <div class="card-body">`,
    `          <div class="card-heading">`,
    `            <h2 class="card-title">${escapeHtml(site.title)}${wipBadge}</h2>`,
    metaHtml,
    `          </div>`,
    `          <p class="card-desc">${escapeHtml(site.description)}</p>`,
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
 * ファイルの改行コードを判定する。
 * マーカー内部は再生成で置き換わるため、マーカー外の本文を優先して判定する。
 */
function detectEol(content) {
  const stripped = content
    .replace(/<!--\s*PARTIAL:(\w+)[^>]*-->[\s\S]*?<!--\s*\/PARTIAL:\1\s*-->/g, "")
    .replace(/<!--\s*SITES:cards\s*-->[\s\S]*?<!--\s*\/SITES:cards\s*-->/g, "")
    .replace(/<!--\s*LABS:cards\s*-->[\s\S]*?<!--\s*\/LABS:cards\s*-->/g, "");
  if (stripped.includes("\r\n")) return "\r\n";
  // マーカー外に改行がない場合のみ、ファイル全体の改行コードで判定する
  if (stripped.includes("\n")) return "\n";
  return content.includes("\r\n") ? "\r\n" : "\n";
}

/**
 * 1ファイルの中身を変換する。
 */
function transform(content) {
  const eol = detectEol(content);
  // <!-- PARTIAL:NAME [attrs] --> ... <!-- /PARTIAL:NAME -->
  const partialRe = /<!--\s*PARTIAL:(\w+)([^>]*)-->[\s\S]*?<!--\s*\/PARTIAL:\1\s*-->/g;
  let result = content.replace(partialRe, (match, name, attrs) => {
    const partial = partials[name];
    if (partial === undefined) {
      throw new Error(`unknown partial: ${name}`);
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

  // 生成内容は LF で組み立てているため、最後にファイル本来の改行コードへ揃えて混在を防ぐ
  return result.replace(/\r\n/g, "\n").replace(/\n/g, eol);
}

/**
 * 全対象の変換が成功するまで書き込みを保留する。
 */
const pendingFiles = [];

function processFile(filePath) {
  if (!fs.existsSync(filePath)) {
    console.warn(`  [skip] not found: ${path.relative(ROOT, filePath)}`);
    return;
  }
  try {
    const before = fs.readFileSync(filePath, "utf8");
    const after = transform(before);
    pendingFiles.push({ filePath, before, after });
  } catch (e) {
    throw new Error(`${path.relative(ROOT, filePath)}: ${e.message}`);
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
const check = process.argv.includes("--check");
const arg = process.argv.slice(2).find((value) => value !== "--check");
const targets = arg
  ? [path.resolve(ROOT, arg)]
  : [APPS_DIR, LABS_DIR].filter((dir) => fs.existsSync(dir));

console.log(`build-partials: ${targets.map((target) => path.relative(ROOT, target) || ".").join(", ")}`);
console.log(`partials loaded: ${Object.keys(partials).join(", ")}`);
console.log(`sites loaded: ${sites.length} entries`);
console.log(`labs loaded: ${labs.length} entries`);

try {
  for (const target of targets) {
    processDir(target);
  }

  // 個別ディレクトリ指定時は、404などの追加ファイルを処理しない。
  if (!arg) {
    for (const rel of EXTRA_FILES) {
      processFile(path.join(ROOT, rel));
    }
  }

  for (const { filePath, before, after } of pendingFiles) {
    if (check) {
      // Gitの改行変換だけでは生成漏れとせず、ファイル自体は変更しない。
      if (before.replace(/\r\n/g, "\n") !== after.replace(/\r\n/g, "\n")) {
        console.error(`[error] ${path.relative(ROOT, filePath)} の生成結果が古いです。npm run generate を実行してください。`);
        process.exitCode = 1;
      }
      continue;
    }
    if (before !== after) {
      fs.writeFileSync(filePath, after, "utf8");
      console.log(`  updated: ${path.relative(ROOT, filePath)}`);
    } else {
      console.log(`  no change: ${path.relative(ROOT, filePath)}`);
    }
  }
  if (!process.exitCode) console.log(check ? "ok: partials are up to date" : "done.");
} catch (e) {
  console.error(`[error] ${e.message}`);
  process.exitCode = 1;
}
