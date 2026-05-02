#!/usr/bin/env node
/**
 * build-sitemap.js
 *
 * apps/top/sites.json から公開済みサイトの sitemap.xml を生成する。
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

function buildEntries(sites) {
  const published = sites.filter((site) => !site.wip && site.url && site.url !== "#");
  const latestAdded = published
    .map((site) => site.added)
    .filter(Boolean)
    .sort()
    .at(-1);

  return [
    {
      loc: `${SITE_ORIGIN}/top`,
      lastmod: latestAdded,
      changefreq: "weekly",
    },
    ...published.map((site) => ({
      loc: `${SITE_ORIGIN}${site.url}`,
      lastmod: site.added,
      changefreq: CATEGORY_CHANGEFREQ[site.category] || "monthly",
    })),
  ];
}

const entries = buildEntries(loadSites());
const xml = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  entries.map(renderUrl).join("\n"),
  "</urlset>",
  "",
].join("\n");

fs.writeFileSync(SITEMAP_PATH, xml, "utf8");
console.log(`build-sitemap: wrote ${path.relative(ROOT, SITEMAP_PATH)} (${entries.length} urls)`);
