#!/usr/bin/env node
/**
 * validate-sites.js
 *
 * apps/sites.json と labs/sites.json の形式をざっくり検証する。
 *
 * 使い方:
 *   node tools/validate-sites.js
 */

const fs = require("fs");
const path = require("path");
const {
  ALLOWED_CATEGORIES,
  ALLOWED_LAB_CATEGORIES,
  DATE_RE,
  LABS_JSON,
  OPTIONAL_FOOTER_SITE_KEYS,
  ROOT,
  SITES_JSON,
  SITE_KEY_RE,
} = require("./site-metadata");

const APPS_DIR = path.join(ROOT, "apps");
const LABS_DIR = path.join(ROOT, "labs");

function fail(message) {
  console.error(`[error] ${message}`);
  process.exitCode = 1;
}

// apps 用: PARTIAL:nav + footer をチェックする。
function validateAppsRoutePage(label, site) {
  if (typeof site.url !== "string" || !site.url.startsWith("/")) {
    return;
  }

  const routePath = path.join(APPS_DIR, site.url.slice(1), "index.html");
  if (!fs.existsSync(routePath)) {
    fail(`${label}.url "${site.url}" に対応する index.html が見つかりません`);
    return;
  }

  const html = fs.readFileSync(routePath, "utf8");
  const requiredSnippets = [
    ['<link rel="stylesheet" href="/shared/shared.css">', "shared.css"],
    ['<script src="/shared/nav.js" defer></script>', "shared/nav.js"],
    [`<!-- PARTIAL:nav active=${site.key} -->`, "nav partial"],
  ];

  if (!OPTIONAL_FOOTER_SITE_KEYS.has(site.key)) {
    requiredSnippets.push(["<!-- PARTIAL:footer -->", "footer partial"]);
  }

  for (const [snippet, name] of requiredSnippets) {
    if (!html.includes(snippet)) {
      fail(`${label}.url "${site.url}" のページに ${name} が見つかりません`);
    }
  }
}

// labs 用: PARTIAL:labsNav をチェックする（labs ページに footer partial はない）。
function validateLabsRoutePage(label, site) {
  if (typeof site.url !== "string" || !site.url.startsWith("/")) {
    return;
  }

  const routePath = path.join(LABS_DIR, site.url.slice(1), "index.html");
  if (!fs.existsSync(routePath)) {
    fail(`${label}.url "${site.url}" に対応する index.html が見つかりません`);
    return;
  }

  const html = fs.readFileSync(routePath, "utf8");
  const requiredSnippets = [
    ['<link rel="stylesheet" href="/shared/shared.css">', "shared.css"],
    ['<script src="/shared/nav.js" defer></script>', "shared/nav.js"],
    [`<!-- PARTIAL:labsNav active=${site.key} -->`, "labsNav partial"],
  ];

  for (const [snippet, name] of requiredSnippets) {
    if (!html.includes(snippet)) {
      fail(`${label}.url "${site.url}" のページに ${name} が見つかりません`);
    }
  }
}

/**
 * 1件のエントリを共通ルールで検証する。
 */
function validateEntry(labelPrefix, index, site, allowedCategories, validateRoutePage) {
  const label = `${labelPrefix}[${index}]`;

  if (!site || typeof site !== "object" || Array.isArray(site)) {
    fail(`${label} はオブジェクトである必要があります`);
    return null;
  }

  let key = null;
  if (typeof site.key !== "string" || !SITE_KEY_RE.test(site.key)) {
    fail(`${label}.key は英小文字・数字・ハイフン・アンダースコアのみ使えます`);
  } else {
    key = site.key;
  }

  if (typeof site.title !== "string" || site.title.trim() === "") {
    fail(`${label}.title は必須です`);
  }

  if (typeof site.description !== "string" || site.description.trim() === "") {
    fail(`${label}.description は必須です`);
  }

  if (typeof site.url !== "string" || site.url.trim() === "") {
    fail(`${label}.url は必須です`);
  }

  if (typeof site.icon !== "string") {
    fail(`${label}.icon は文字列である必要があります`);
  }

  if (typeof site.category !== "string" || !allowedCategories.has(site.category)) {
    fail(
      `${label}.category は ${Array.from(allowedCategories).join(", ")} のいずれかである必要があります`
    );
  }

  if (!Array.isArray(site.tags) || site.tags.some((tag) => typeof tag !== "string")) {
    fail(`${label}.tags は文字列配列である必要があります`);
  }

  if (typeof site.wip !== "boolean") {
    fail(`${label}.wip は boolean である必要があります`);
  }

  if (site.added !== null && (typeof site.added !== "string" || !DATE_RE.test(site.added))) {
    fail(`${label}.added は YYYY-MM-DD 形式の文字列か null である必要があります`);
  }

  if (site.wip && site.url !== "#" && !site.url.startsWith("/")) {
    fail(`${label} は wip=true のとき url を "#" または "/" で始まる内部パスにしてください`);
  }

  if (!site.wip && site.url === "#") {
    fail(`${label} は公開済みサイトなら url を "#" 以外にしてください`);
  }

  validateRoutePage(label, site);

  return key;
}

/**
 * 1つの sites.json を読み込んで検証する。検証したエントリ数を返す。
 */
function validateSitesFile(options) {
  const { jsonPath, labelPrefix, allowedCategories, validateRoutePage, required } = options;

  if (!fs.existsSync(jsonPath)) {
    if (required) {
      fail(`${path.relative(ROOT, jsonPath)} が見つかりません`);
    }
    return 0;
  }

  let sites;
  try {
    sites = JSON.parse(fs.readFileSync(jsonPath, "utf8"));
  } catch (error) {
    fail(`${path.relative(ROOT, jsonPath)} JSON parse error: ${error.message}`);
    return 0;
  }

  if (!Array.isArray(sites)) {
    fail(`${path.relative(ROOT, jsonPath)} のルートは配列である必要があります`);
    return 0;
  }

  const seenKeys = new Set();
  sites.forEach((site, index) => {
    const key = validateEntry(labelPrefix, index, site, allowedCategories, validateRoutePage);
    if (key !== null) {
      if (seenKeys.has(key)) {
        fail(`${labelPrefix}[${index}].key "${key}" が重複しています`);
      } else {
        seenKeys.add(key);
      }
    }
  });

  return sites.length;
}

const appsCount = validateSitesFile({
  jsonPath: SITES_JSON,
  labelPrefix: "apps",
  allowedCategories: ALLOWED_CATEGORIES,
  validateRoutePage: validateAppsRoutePage,
  required: true,
});

const labsCount = validateSitesFile({
  jsonPath: LABS_JSON,
  labelPrefix: "labs",
  allowedCategories: ALLOWED_LAB_CATEGORIES,
  validateRoutePage: validateLabsRoutePage,
  required: true,
});

if (process.exitCode) {
  process.exit();
}

console.log(`ok: ${appsCount} entries validated (apps), ${labsCount} entries (labs)`);
