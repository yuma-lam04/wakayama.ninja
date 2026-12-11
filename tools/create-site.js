#!/usr/bin/env node
/**
 * create-site.js
 *
 * 新しいサブサイトのひな形を apps/<site>/ に作る。
 *
 * 使い方:
 *   node tools/create-site.js <site-key> <title> [subtitle]
 *
 * 例:
 *   node tools/create-site.js mikan-quiz "みかんクイズ" "写真から柑橘品種を当てよう"
 */

const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const APPS_DIR = path.join(ROOT, "apps");

function exitWithUsage(message) {
  if (message) {
    console.error(`[error] ${message}`);
  }
  console.error("usage: node tools/create-site.js <site-key> <title> [subtitle]");
  process.exit(1);
}

function ensureValidSiteKey(siteKey) {
  if (!/^[a-z0-9_-]+$/.test(siteKey)) {
    exitWithUsage("site-key は英小文字・数字・ハイフン・アンダースコアのみ使えます");
  }
}

function htmlEscape(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function jsonString(value) {
  return JSON.stringify(String(value));
}

function createFile(filePath, content) {
  fs.writeFileSync(filePath, content, "utf8");
  console.log(`  created: ${path.relative(ROOT, filePath)}`);
}

const siteKey = process.argv[2];
const title = process.argv[3];
const subtitle = process.argv[4] || "ここにサイトの説明を書いてください。";

if (!siteKey || !title) {
  exitWithUsage();
}

ensureValidSiteKey(siteKey);

const siteDir = path.join(APPS_DIR, siteKey);
if (fs.existsSync(siteDir)) {
  exitWithUsage(`apps/${siteKey} は既に存在します`);
}

fs.mkdirSync(siteDir, { recursive: true });

const escapedTitle = htmlEscape(title);
const escapedSubtitle = htmlEscape(subtitle);
const siteUrl = `https://wakayama.ninja/${siteKey}`;
const titleJson = jsonString(title);
const subtitleJson = jsonString(subtitle);
const siteUrlJson = jsonString(siteUrl);

createFile(
  path.join(siteDir, "index.html"),
  `<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapedTitle} | wakayama.ninja</title>
  <meta name="description" content="${escapedSubtitle}">
  <meta property="og:title" content="${escapedTitle}">
  <meta property="og:description" content="${escapedSubtitle}">
  <meta property="og:url" content="${siteUrl}">
  <meta property="og:type" content="website">
  <meta property="og:image" content="https://wakayama.ninja/shared/og-image.png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:image" content="https://wakayama.ninja/shared/og-image.png">
  <link rel="canonical" href="${siteUrl}">
  <link rel="icon" href="/shared/favicon.png" type="image/png" sizes="512x512">
  <link rel="icon" href="/shared/favicon-32.png" type="image/png" sizes="32x32">
  <link rel="icon" href="/shared/favicon-192.png" type="image/png" sizes="192x192">
  <link rel="apple-touch-icon" href="/shared/apple-touch-icon.png">
  <meta name="theme-color" content="#FF9900">
  <script type="application/ld+json">
  {
    "@context": "https://schema.org",
    "@type": "WebPage",
    "name": ${titleJson},
    "description": ${subtitleJson},
    "url": ${siteUrlJson},
    "isPartOf": {
      "@type": "WebSite",
      "name": "wakayama.ninja",
      "url": "https://wakayama.ninja/"
    }
  }
  </script>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@400;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="/shared/shared.css">
  <link rel="stylesheet" href="style.css">
</head>
<body>
<!-- PARTIAL:nav active=${siteKey} -->
<!-- /PARTIAL:nav -->

  <main id="main">
    <header class="site-header">
<!-- PARTIAL:brand -->
<!-- /PARTIAL:brand -->
      <h1>${escapedTitle}</h1>
      <p class="subtitle">${escapedSubtitle}</p>
    </header>

    <section class="content">
      <p>ここから作っていく。</p>
    </section>
  </main>

<!-- PARTIAL:footer -->
<!-- /PARTIAL:footer -->
  <script src="/shared/nav.js" defer></script>
  <script src="script.js" defer></script>
</body>
</html>
`
);

createFile(
  path.join(siteDir, "style.css"),
  `/* ブレークポイント規約: 原則 max-width: 960px / 560px の2段で調整する。 */

main {
  width: min(100% - 2rem, 48rem);
  margin: 0 auto;
  padding: 5rem 0 4rem;
}

.site-header {
  display: grid;
  gap: 0.75rem;
  margin-bottom: 2rem;
}

.site-header h1 {
  margin: 0;
}

.subtitle {
  margin: 0;
  color: var(--wa-ink-light);
}

.content {
  background: var(--wa-white);
  border: 1px solid var(--wa-gray-light);
  border-radius: 8px;
  padding: 1.25rem;
}
`
);

createFile(
  path.join(siteDir, "script.js"),
  `function initPage() {
  // ここにページ固有の処理を書く

  // 情報モーダルを使う場合の例（shared/nav.js が提供）:
  //   const info = window.setupInfoModal({
  //     modal: document.getElementById("infoModal"),
  //     backdrop: document.getElementById("infoBackdrop"),
  //     closeButton: document.getElementById("infoClose"),
  //   });
  //   // info は { open(trigger), close, isOpen } を返す
  //   document.getElementById("infoOpen").addEventListener("click", (e) => info.open(e.currentTarget));
}

onReady(initPage);
`
);

console.log("");
console.log("next steps:");
console.log(`  1. apps/sites.json に ${siteKey} のカードを追加`);
console.log("  2. 常設ナビに出したい場合だけ _partials/nav.html と _partials/footer.html を更新");
console.log("  3. node tools/build-partials.js && node tools/build-sitemap.js で確認");
