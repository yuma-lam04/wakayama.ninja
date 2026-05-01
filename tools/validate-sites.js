#!/usr/bin/env node
/**
 * validate-sites.js
 *
 * apps/top/sites.json の形式をざっくり検証する。
 *
 * 使い方:
 *   node tools/validate-sites.js
 */

const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const SITES_JSON = path.join(ROOT, "apps", "top", "sites.json");
const ALLOWED_CATEGORIES = new Set(["counter", "daily", "quiz", "tool", "vr"]);
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const SITE_KEY_RE = /^[a-z0-9_-]+$/;

function fail(message) {
  console.error(`[error] ${message}`);
  process.exitCode = 1;
}

if (!fs.existsSync(SITES_JSON)) {
  fail("apps/top/sites.json が見つかりません");
  process.exit();
}

let sites;
try {
  sites = JSON.parse(fs.readFileSync(SITES_JSON, "utf8"));
} catch (error) {
  fail(`JSON parse error: ${error.message}`);
  process.exit();
}

if (!Array.isArray(sites)) {
  fail("sites.json のルートは配列である必要があります");
  process.exit();
}

const seenKeys = new Set();

sites.forEach((site, index) => {
  const label = `sites[${index}]`;

  if (!site || typeof site !== "object" || Array.isArray(site)) {
    fail(`${label} はオブジェクトである必要があります`);
    return;
  }

  if (typeof site.key !== "string" || !SITE_KEY_RE.test(site.key)) {
    fail(`${label}.key は英小文字・数字・ハイフン・アンダースコアのみ使えます`);
  } else if (seenKeys.has(site.key)) {
    fail(`${label}.key "${site.key}" が重複しています`);
  } else {
    seenKeys.add(site.key);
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

  if (typeof site.category !== "string" || !ALLOWED_CATEGORIES.has(site.category)) {
    fail(
      `${label}.category は ${Array.from(ALLOWED_CATEGORIES).join(", ")} のいずれかである必要があります`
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
});

if (process.exitCode) {
  process.exit();
}

console.log(`ok: ${sites.length} entries validated`);
