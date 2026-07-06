const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const SITES_JSON = path.join(ROOT, "apps", "sites.json");
const LABS_JSON = path.join(ROOT, "labs", "sites.json");
const SITE_ORIGIN = "https://wakayama.ninja";
const SITE_KEY_RE = /^[a-z0-9_-]+$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const CATEGORY_LABELS = {
  joke: "ネタ",
  education: "教育",
  vr: "VR",
};

const CATEGORY_CHANGEFREQ = {
  joke: "monthly",
  education: "monthly",
  vr: "monthly",
};

// labs/sites.json 用のカテゴリ集合（build-partials.js の LAB_CATEGORY_LABELS と対応）
const LAB_CATEGORY_LABELS = {
  algorithm: "アルゴリズム",
  "data-structure": "データ構造",
  hardware: "ハードウェア",
  memory: "記憶",
  os: "OS",
};

const ALLOWED_CATEGORIES = new Set(Object.keys(CATEGORY_LABELS));
const ALLOWED_LAB_CATEGORIES = new Set(Object.keys(LAB_CATEGORY_LABELS));
const OPTIONAL_FOOTER_SITE_KEYS = new Set([
  // The Matter.js background canvas on mikan-calc is intentionally full-page.
  // Adding a footer changes scroll behavior and breaks the visual effect.
  "mikan-calc",
]);

function loadSites() {
  return JSON.parse(fs.readFileSync(SITES_JSON, "utf8"));
}

function getCategoryLabel(category) {
  if (!category) return "";
  return CATEGORY_LABELS[category] || category;
}

module.exports = {
  ALLOWED_CATEGORIES,
  ALLOWED_LAB_CATEGORIES,
  CATEGORY_CHANGEFREQ,
  CATEGORY_LABELS,
  DATE_RE,
  LAB_CATEGORY_LABELS,
  LABS_JSON,
  OPTIONAL_FOOTER_SITE_KEYS,
  ROOT,
  SITES_JSON,
  SITE_KEY_RE,
  SITE_ORIGIN,
  getCategoryLabel,
  loadSites,
};
