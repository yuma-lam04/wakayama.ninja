#!/usr/bin/env node
/**
 * build-sitemap.js
 *
 * apps/top/sites.json と labs/sites.json から公開済みサイトの sitemap.xml を生成する。
 */

const fs = require("fs");
const path = require("path");
const {
  CATEGORY_CHANGEFREQ,
  ROOT,
  SITE_ORIGIN,
  loadSites,
} = require("./site-metadata");

const SITEMAP_PATH = path.join(ROOT, "apps", "sitemap.xml");
const LABS_JSON = path.join(ROOT, "labs", "sites.json");
const LABS_ORIGIN = "https://labs.wakayama.ninja";
const LABS_SITEMAP_PATH = path.join(ROOT, "labs", "sitemap.xml");

function escapeXml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function renderUrl({ loc, lastmod, changefreq }) {
  return [
    "  <url>",
    `    <loc>${escapeXml(loc)}</loc>`,
    lastmod ? `    <lastmod>${escapeXml(lastmod)}</lastmod>` : "",
    changefreq ? `    <changefreq>${escapeXml(changefreq)}</changefreq>` : "",
    "  </url>",
  ].filter(Boolean).join("\n");
}

function buildEntries(sites, origin, topPath) {
  const published = sites.filter((site) => !site.wip && site.url && site.url !== "#" && site.url.startsWith("/"));
  const latestAdded = published
    .map((site) => site.added)
    .filter(Boolean)
    .sort()
    .at(-1);

  return [
    {
      loc: `${origin}${topPath}`,
      lastmod: latestAdded,
      changefreq: "weekly",
    },
    ...published.map((site) => ({
      loc: `${origin}${site.url}`,
      lastmod: site.added,
      changefreq: CATEGORY_CHANGEFREQ[site.category] || "monthly",
    })),
  ];
}

function renderSitemap(entries) {
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    entries.map(renderUrl).join("\n"),
    "</urlset>",
    "",
  ].join("\n");
}

function loadJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

const appEntries = buildEntries(loadSites(), SITE_ORIGIN, "/top");
fs.writeFileSync(SITEMAP_PATH, renderSitemap(appEntries), "utf8");
console.log(`build-sitemap: wrote ${path.relative(ROOT, SITEMAP_PATH)} (${appEntries.length} urls)`);

if (fs.existsSync(LABS_JSON)) {
  const labsEntries = buildEntries(loadJson(LABS_JSON), LABS_ORIGIN, "/");
  fs.writeFileSync(LABS_SITEMAP_PATH, renderSitemap(labsEntries), "utf8");
  console.log(`build-sitemap: wrote ${path.relative(ROOT, LABS_SITEMAP_PATH)} (${labsEntries.length} urls)`);
}
