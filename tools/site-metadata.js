const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const SITES_JSON = path.join(ROOT, "apps", "sites.json");
const LABS_JSON = path.join(ROOT, "labs", "sites.json");
const SITE_ORIGIN = "https://wakayama.ninja";
const LABS_ORIGIN = "https://labs.wakayama.ninja";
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

const LAB_CATEGORY_LABELS = {
  algorithm: "アルゴリズム",
  "data-structure": "データ構造",
  hardware: "ハードウェア",
};

const ALLOWED_CATEGORIES = new Set(Object.keys(CATEGORY_LABELS));
const ALLOWED_LAB_CATEGORIES = new Set(Object.keys(LAB_CATEGORY_LABELS));
const OPTIONAL_FOOTER_SITE_KEYS = new Set([
  // The Matter.js background canvas on mikan-calc is intentionally full-page.
  // Adding a footer changes scroll behavior and breaks the visual effect.
  "mikan-calc",
  // Keep the circuit canvas full-height; navigation is in the toolbar and
  // copyright is in the help card instead of a page footer.
  "logic-circuit",
]);

function loadJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function loadSites() {
  return loadJson(SITES_JSON);
}

function loadLabs() {
  return loadJson(LABS_JSON);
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
  LABS_ORIGIN,
  LAB_CATEGORY_LABELS,
  LABS_JSON,
  OPTIONAL_FOOTER_SITE_KEYS,
  ROOT,
  SITES_JSON,
  SITE_KEY_RE,
  SITE_ORIGIN,
  getCategoryLabel,
  loadLabs,
  loadSites,
};
