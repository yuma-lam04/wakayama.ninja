---
name: wakayama-ninja-ui
description: >
  Design system and repo-specific frontend guide for wakayama.ninja — a collection of small,
  Wakayama-themed web apps and fun sites, some static and some backed by a FastAPI server.
  Use this skill whenever the user asks to create or edit HTML/CSS/JS for the wakayama.ninja
  domain, or mentions "wakayama.ninja", "和歌山サイト", or asks for a Wakayama-themed UI.
  This skill defines the shared visual language, layout rules, common navigation/footer behavior,
  and implementation conventions so new subsites feel consistent and remain easy to extend.
  Always read this before writing frontend code for the project.
---

# wakayama-ninja-ui

Design system and implementation guide for `wakayama.ninja`.

This project is a collection of small, Wakayama-themed web apps. Most are purely static; some (like `/quiz`) communicate with a FastAPI backend. Each app can have its own personality, but all apps should feel like part of the same family through shared color, typography, spacing, navigation, and footer patterns.

The goal is not to create a rigid corporate design system. The goal is to make the site collection feel intentional, personal, playful, and maintainable as more subsites are added.

## Project Context

`wakayama.ninja` is built as a lightweight site collection hosted on a single DigitalOcean Droplet with nginx.

Current repo structure:

- Each subsite lives under `apps/<site>/`
- Each subsite is usually composed of:
  - `index.html`
  - `style.css`
  - `script.js`
- Shared assets live in `shared/`
  - `shared.css` — CSS variables, base resets, and shared component styles
  - `nav.js` — hamburger menu logic, exposes `onReady()` and `initGlobalNav()` globally
  - Favicon files (`favicon.png`, `favicon-32.png`, `favicon-192.png`, `apple-touch-icon.png`)
  - `og-image.png` — shared OGP image
- Shared HTML fragments live in `_partials/`
- Common navigation and footer are injected into pages via `tools/build-partials.js`
- The top page card list is generated from `apps/top/sites.json`
- Some sites (e.g. `/quiz`) communicate with a FastAPI backend via `/api/quiz/*`
- Some sites (e.g. `/flashcards`) call external APIs directly from the browser (BYOK pattern)
- Some sites (e.g. `/waterfall`) use third-party 3D/XR libraries (A-Frame) loaded from CDN

Important:
- The actual top page source lives in `apps/top/`
- Public `/` is handled by nginx as a redirect to `/top`
- Do not create a separate `/` page unless the user explicitly wants to change that deployment behavior
- `/api/quiz/*` requests are reverse-proxied to the FastAPI server — static file serving and API coexist on the same domain

Do not assume a framework, bundler, or component system. Prefer plain HTML/CSS/JS that fits the existing repo style.

## Core Design Intent

The sites should feel:

- Playful, but not messy
- Handmade, but not amateur
- Consistent, but not identical
- Lightweight and easy to extend
- Distinct from generic AI-generated landing pages

Think: a personal web playground with care and taste, not a SaaS landing page and not a CSS framework demo.

## File Structure

For a new subsite, default to:

```text
apps/<site>/
├── index.html
├── style.css
└── script.js
```

Rules:

- HTML handles structure only
- CSS lives in `style.css`
- JS lives in `script.js`
- No inline styles
- No `<style>` blocks
- No framework setup unless the user explicitly asks for it
- Only add `script.js` if interaction is needed

In `index.html`, include:

```html
<link rel="stylesheet" href="/shared/shared.css">
<link rel="stylesheet" href="style.css">
<!-- ... body content ... -->
<script src="/shared/nav.js" defer></script>
<script src="script.js" defer></script>
```

Loading order is critical:
- CSS: `shared.css` first, then `style.css` (so per-site overrides cascade correctly)
- JS: `nav.js` first (it exposes `onReady()` globally), then `script.js`
- If the page has no interactive behavior, omit `script.js` entirely (but always include `nav.js`)
- If a page uses a third-party library (e.g. A-Frame, Cytoscape.js), load it before `nav.js` and `script.js`. Some libraries (e.g. A-Frame) must not use `defer` because they need to parse custom elements before DOM load.

## HTML Head Template

All subsites should include the following in `<head>`:

```html
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>{サイト名} | wakayama.ninja</title>
<meta name="description" content="{サイトの説明}">
<meta property="og:title" content="{サイト名}">
<meta property="og:description" content="{サイトの説明}">
<meta property="og:url" content="https://wakayama.ninja/{site-key}">
<meta property="og:type" content="website">
<meta property="og:image" content="https://wakayama.ninja/shared/og-image.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="https://wakayama.ninja/shared/og-image.png">
<link rel="canonical" href="https://wakayama.ninja/{site-key}">
<link rel="icon" href="/shared/favicon.png" type="image/png">
<link rel="icon" href="/shared/favicon-32.png" type="image/png" sizes="32x32">
<link rel="icon" href="/shared/favicon-192.png" type="image/png" sizes="192x192">
<link rel="apple-touch-icon" href="/shared/apple-touch-icon.png">
<meta name="theme-color" content="#FF9900">
<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "WebPage",
  "name": "{サイト名}",
  "description": "{サイトの説明}",
  "url": "https://wakayama.ninja/{site-key}",
  "isPartOf": {
    "@type": "WebSite",
    "name": "wakayama.ninja",
    "url": "https://wakayama.ninja/top"
  }
}
</script>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@400;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/shared/shared.css">
<link rel="stylesheet" href="style.css">
```

Replace `{サイト名}`, `{サイトの説明}`, `{site-key}` with the appropriate values for each subsite.

## Color System

Use the shared Wakayama palette as the visual base.

```css
:root {
  --wa-orange: #FF9900;
  --wa-orange-light: #FFB84D;
  --wa-orange-pale: #FFF3E0;
  --wa-orange-dark: #CC7A00;

  --wa-sea: #2B7A9E;
  --wa-sea-light: #E3F2F8;

  --wa-green: #4A7C59;
  --wa-green-light: #E8F0EA;

  --wa-ink: #1A1A1A;
  --wa-ink-light: #4A4A4A;
  --wa-gray: #6B7280;
  --wa-gray-light: #E5E7EB;
  --wa-bg: #F7F5F0;
  --wa-white: #FFFFFF;
}
```

Rules:

- `--wa-orange` is the primary brand color
- `--wa-sea` and `--wa-green` are secondary accents
- Use `--wa-bg` (`#F7F5F0`, a warm washi-paper tone) as the default page background
- Use `--wa-ink` and `--wa-ink-light` for text
- Do not use pure black as the default text color
- Do not introduce unrelated neon palettes or trendy gradients unless the page concept truly requires it

Repo rule:
- `shared/shared.css` is the canonical source of shared design tokens
- Do not redefine the shared `:root` token set inside each site's `style.css`
- Only override tokens in a site stylesheet when that site intentionally needs a local variation (e.g. quiz-specific `--quiz-correct` / `--quiz-wrong` colors)
- The default behavior is to inherit from `shared/shared.css`, not to redefine tokens per page

## Typography

Use Japanese-first typography.

```css
body {
  font-family: "Noto Sans JP", "Avenir", "Helvetica Neue", Arial, sans-serif;
  font-feature-settings: "palt";
  line-height: 1.8;
  letter-spacing: 0.02em;
  color: var(--wa-ink);
}
```

Rules:

- Primary font: `Noto Sans JP`
- Latin fallback: `Avenir`, `Helvetica Neue`, `Arial`, sans-serif
- Do not use Inter, Poppins, or Montserrat
- Use clear heading hierarchy, but avoid oversized hero typography
- Let spacing do more visual work than giant text

Google Fonts:

```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@400;700&display=swap" rel="stylesheet">
```

## Layout Principles

- Mobile-first
- Single-column first, expand progressively
- Use whitespace as structure
- Avoid over-boxing everything
- Cap readable content width around `48rem`
- Full-width sections are allowed when intentional, but body text should remain readable
- Each page should feel compact and purposeful rather than "designed for a marketing funnel"

## Shared Navigation And Footer

`wakayama.ninja` uses a common hamburger navigation and a common orange footer.

Repo rule:
- Shared nav and footer are managed in `_partials/`
- They are injected into pages by `tools/build-partials.js`
- Do not hand-copy permanent nav/footer markup into each page when the project is already using partial markers
- Navigation JS lives in `shared/nav.js` and is loaded by every page

Use partial markers in HTML where appropriate:

```html
<!-- PARTIAL:nav active=fortune -->
<!-- /PARTIAL:nav -->

<!-- PARTIAL:footer -->
<!-- /PARTIAL:footer -->
```

### Navigation Behavior

- Fixed hamburger button in the top-right
- Opens a right-side overlay/panel
- Close button dismisses it
- Clicking outside dismisses it
- Current page is indicated via `nav-active` class on the matching `<li data-key="...">`
- JS logic lives in `shared/nav.js` — do not duplicate nav JS in individual `script.js` files

### Footer Behavior

- Full-width orange footer
- Contains site links and brand text
- Shared across pages
- No card styling, no shadows, no decorative effects

### Reference Navigation Structure

This is a reference structure only. In the repo, the real source of truth is `_partials/nav.html`.

```html
<nav class="global-nav" id="globalNav">
  <button class="nav-toggle" id="navToggle" aria-label="メニューを開く">
    <span class="nav-toggle-line"></span>
    <span class="nav-toggle-line"></span>
    <span class="nav-toggle-line"></span>
  </button>
  <div class="nav-overlay" id="navOverlay">
    <div class="nav-panel">
      <button class="nav-close" id="navClose" aria-label="メニューを閉じる">×</button>
      <ul class="nav-links">
        <li data-key="top"><a href="/">トップ</a></li>
        <li data-key="panda"><a href="/panda">パンダチェッカー</a></li>
        <li data-key="fortune"><a href="/fortune">今日の和歌山おみくじ</a></li>
        <li data-key="kenmindo"><a href="/kenmindo">和歌山県民度診断</a></li>
        <li data-key="quiz"><a href="/quiz">和歌山クイズ</a></li>
        <li data-key="flashcards"><a href="/flashcards">資格単語帳</a></li>
        <li data-key="mikan-calc"><a href="/mikan-calc">みかん電卓</a></li>
        <li data-key="sort"><a href="/sort">和歌山ソート</a></li>
        <li data-key="citrus-tree"><a href="/citrus-tree">柑橘交配ツリー</a></li>
        <li data-key="waterfall"><a href="/waterfall">那智の滝 VR</a></li>
      </ul>
    </div>
  </div>
</nav>
```

Set `nav-active` on the `<li>` for the current page during partial expansion.

### Reference Footer Structure

This is a reference structure only. In the repo, the real source of truth is `_partials/footer.html`.

```html
<footer class="global-footer">
  <div class="footer-inner">
    <ul class="footer-links">
      <li><a href="/">トップ</a></li>
      <li><a href="/panda">パンダチェッカー</a></li>
      <li><a href="/fortune">今日の和歌山おみくじ</a></li>
      <li><a href="/kenmindo">和歌山県民度診断</a></li>
      <li><a href="/quiz">和歌山クイズ</a></li>
      <li><a href="/flashcards">資格単語帳</a></li>
      <li><a href="/mikan-calc">みかん電卓</a></li>
      <li><a href="/sort">和歌山ソート</a></li>
      <li><a href="/citrus-tree">柑橘交配ツリー</a></li>
      <li><a href="/waterfall">那智の滝 VR</a></li>
    </ul>
    <p class="footer-brand">wakayama.ninja</p>
  </div>
</footer>
```

## Current Site Link Policy

There are two different link collections in this project. Do not treat them as the same thing.

### 1. Global Navigation / Footer Links

These are for currently established, directly navigable subsites.

Current set:

- `/` for トップ (operationally redirects to `/top`, source lives in `apps/top/`)
- `/panda`
- `/fortune`
- `/kenmindo`
- `/quiz`
- `/flashcards`
- `/mikan-calc`
- `/sort`
- `/citrus-tree`
- `/waterfall`

These links are maintained in:

- `_partials/nav.html`
- `_partials/footer.html`

Only add a site here when it is appropriate to expose in persistent cross-site navigation.

### 2. Top Page Card List

The top page card grid is generated from `apps/top/sites.json`.

This list may include:

- Live sites
- Work-in-progress sites
- Placeholder cards with `url: "#"`
- Future concepts marked with `wip: true`

This means a site may appear on the top page before it appears in global nav/footer.

Card categories currently in use: `counter`, `daily`, `quiz`, `tool`, `vr`. Each category has a corresponding `.card-meta-chip--{category}` style in `shared.css`.

## New Subsite Workflow

When adding a new subsite, follow this order:

1. Create `apps/<site>/` — either manually or via the scaffolding tool:
   ```
   node tools/create-site.js <site-key> <title> [subtitle]
   ```
   This generates `index.html`, `style.css`, and `script.js` boilerplate with correct shared asset links and partial markers already in place.
2. Add favicon and OGP tags to `<head>` (see HTML Head Template section above)
3. Build out the page content
4. Add the site to `apps/top/sites.json` (the top page card list)
5. Run validation: `node tools/validate-sites.js`
6. If the site should be globally navigable, also add it to:
   - `_partials/nav.html` (with `data-key="<site>"`)
   - `_partials/footer.html`
7. Run `node tools/build-partials.js` and verify output
8. `git checkout apps/ shared/404.html` to revert expanded files before committing

Do not assume every new site belongs in global nav immediately.

## JavaScript Conventions

Prefer simple, local, readable JS.

The shared `nav.js` script (`shared/nav.js`) is loaded on every page and provides:

- `onReady(callback)` — a global helper that waits for DOMContentLoaded (or fires immediately if already loaded). Use this instead of writing your own `DOMContentLoaded` listener.
- `initGlobalNav()` — initializes the hamburger menu. Called automatically by `nav.js` on load.

Standard pattern for a site's `script.js`:

```js
function initPage() {
  // Page-specific initialization here
}

onReady(initPage);
```

Rules:

- Do not duplicate nav initialization in individual `script.js` files — `nav.js` handles it
- Do not write your own `DOMContentLoaded` listener — use `onReady()` from `nav.js`
- Keep JS minimal and focused on the page's purpose
- No frameworks unless the user explicitly asks

### API Communication Pattern

For subsites that communicate with the FastAPI backend (e.g. `/quiz`):

```js
const API_BASE = "/api/quiz";

async function apiFetch(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || `API error: ${res.status}`);
  }
  return res.json();
}
```

- API base URL is always a relative path (same domain, reverse-proxied by nginx)
- No localhost URLs or environment-specific branching needed
- Error handling via toast/inline message, not `alert()`

### External API (BYOK) Pattern

For subsites that call external APIs directly from the browser (e.g. `/flashcards`):

- The user provides their own API key (Bring Your Own Key)
- The key is stored in `localStorage` with explicit user consent
- API calls go directly from the browser to the external service (no server proxy)
- Handle API errors gracefully with inline messages
- Never send the key to the wakayama.ninja server

## Shared CSS Components

`shared/shared.css` provides several reusable components beyond the basic tokens. Use these instead of reinventing per-site:

- **`.btn-primary`** — orange call-to-action button with hover state
- **`.hidden`** — utility class for `display: none !important`
- **`.site-header`** — centered header block with bottom margin
- **`.site-header h1`** — standard heading style
- **`.site-title`** — alternative title style with wider letter-spacing
- **`.site-tagline`** / **`.subtitle`** — muted description text
- **`.site-label`** — small centered brand label ("wakayama.ninja")
- **`.site-card`** / **`.card-*`** — top page card components
- **`.card-meta`** / **`.card-meta-chip`** / **`.card-meta-date`** — card metadata display
- **`.card-meta-chip--{category}`** — category-specific label colors (counter, daily, quiz, tool, vr)
- **`main`** — shared max-width (`48rem`), centered with padding

The brand label is also available as a partial:

```html
<!-- PARTIAL:brand -->
<!-- /PARTIAL:brand -->
```

This expands to `<p class="site-label">wakayama.ninja</p>`.

## CSS Conventions

- Keep shared primitives in `shared/shared.css`
- Keep per-site expression in `apps/<site>/style.css`
- Prefer custom properties over hardcoded repeated values
- Avoid per-site reinvention of button, card, spacing, and container rules when shared equivalents exist
- Border radius should generally stay at `8px` or below
- Buttons can go up to `6px`
- Shadows only when they communicate elevation
- Site-specific semantic colors (e.g. `--quiz-correct`, `--quiz-wrong`) are defined in that site's `style.css`, not in `shared.css`

## Design Anti-Patterns

Do not introduce these unless the user explicitly asks:

1. Purple-to-blue gradient hero backgrounds
2. Glassmorphism
3. Large pill-shaped cards or oversized border radius
4. Decorative shadow on every element
5. Scroll-triggered animation for no reason
6. Generic startup-style hero layouts by default
7. Emoji used as a layout or decoration crutch
8. Large icon libraries for trivial icon needs
9. Dark mode by default
10. Navigation more complex than the content needs

## Tone And Feel

The UI should feel:

- Warm
- Handmade
- Slightly quirky
- Clean and readable
- Distinct from generic AI-generated frontend output

It is OK for pages to have personality.
It is not OK for them to feel random or visually disconnected from the rest of the domain.

## Repo-Specific Notes

- `shared/shared.css` is the shared base layer and token source
- `shared/nav.js` is the shared navigation JS — exposes `onReady()` and `initGlobalNav()` globally
- `shared/` also contains favicon files and the shared OGP image
- `_partials/` contains reusable nav/footer/brand HTML
- `tools/build-partials.js` injects shared partials and top-page cards
- `tools/build-sitemap.js` generates `apps/sitemap.xml` from `sites.json`
- `tools/check-js.js` runs syntax checks on JS files
- `tools/create-site.js` scaffolds new subsites with correct boilerplate
- `tools/run-api-tests.js` helper for running API tests
- `tools/site-metadata.js` utility to extract metadata from `sites.json`
- `tools/validate-sites.js` validates `sites.json` structure and consistency
- `apps/top/sites.json` is the source of truth for top-page card entries
- The repo stores source HTML with markers, not permanently expanded HTML
- If local build expands files, avoid treating expanded output as the long-term source of truth
- `api/` contains the FastAPI backend (quiz API) — not part of the static site rsync deployment

## Pre-Delivery Checklist

Before finalizing frontend work for `wakayama.ninja`, verify:

- [ ] Uses plain HTML/CSS/JS unless the user explicitly asked otherwise
- [ ] Respects repo structure under `apps/<site>/`
- [ ] Loads `/shared/shared.css` before site-specific `style.css`
- [ ] Loads `/shared/nav.js` via `<script src="/shared/nav.js" defer></script>`
- [ ] Uses `onReady()` from `nav.js` for initialization (not a custom DOMContentLoaded listener)
- [ ] Uses `Noto Sans JP`
- [ ] Uses the Wakayama palette
- [ ] Avoids AI-generic visual tropes
- [ ] Is mobile-first
- [ ] Keeps readable text width under control
- [ ] Includes favicon links and OGP meta tags in `<head>`
- [ ] Includes structured data (JSON-LD) in `<head>`
- [ ] Uses shared nav/footer partial markers correctly
- [ ] Updates `apps/top/sites.json` when a new card should appear
- [ ] Updates `_partials/nav.html` and `_partials/footer.html` only when a site should be globally navigable
- [ ] If a new card category is introduced, adds `.card-meta-chip--{category}` to `shared.css` and updates `validate-sites.js`
