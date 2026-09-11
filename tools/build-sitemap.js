#!/usr/bin/env node
/**
 * build-sitemap.js
 *
 * apps/sites.json と labs/sites.json から公開済みサイトの sitemap.xml を生成する。
 */

const fs = require("fs");
const path = require("path");
const {
  CATEGORY_CHANGEFREQ,
  LABS_JSON,
  LABS_ORIGIN,
  ROOT,
  SITE_ORIGIN,
  loadLabs,
  loadSites,
} = require("./site-metadata");

const SITEMAP_PATH = path.join(ROOT, "apps", "sitemap.xml");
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

const check = process.argv.includes("--check");

function saveSitemap(filePath, entries) {
  const content = renderSitemap(entries);
  if (check) {
    const before = fs.existsSync(filePath) ? fs.readFileSync(filePath, "utf8") : null;
    // WindowsのチェックアウトでもLF/CRLFの差だけでは失敗させない。
    if (before === null || before.replace(/\r\n/g, "\n") !== content) {
      console.error(`[error] ${path.relative(ROOT, filePath)} が未生成または古いです。npm run generate を実行してください。`);
      process.exitCode = 1;
    } else {
      console.log(`ok: ${path.relative(ROOT, filePath)} is up to date`);
    }
    return;
  }
  fs.writeFileSync(filePath, content, "utf8");
  console.log(`build-sitemap: wrote ${path.relative(ROOT, filePath)} (${entries.length} urls)`);
}

const appEntries = buildEntries(loadSites(), SITE_ORIGIN, "/");
saveSitemap(SITEMAP_PATH, appEntries);

if (fs.existsSync(LABS_JSON)) {
  const labsEntries = buildEntries(loadLabs(), LABS_ORIGIN, "/");
  saveSitemap(LABS_SITEMAP_PATH, labsEntries);
}
