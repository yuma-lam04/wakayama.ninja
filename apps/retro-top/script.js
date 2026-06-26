const CATEGORY_LABELS = {
  joke: "ネタ",
  education: "教育",
  vr: "VR",
};

const SITE_DATA_PATHS = ["../top/sites.json", "/top/sites.json", "/apps/top/sites.json"];
const COUNTER_KEY = "wakayamaRetroTopCounter";
const COUNTER_BASE_KEY = "wakayamaRetroTopCounterBase";

function onReady(callback) {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", callback, { once: true });
    return;
  }

  callback();
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function loadSites() {
  let lastError = null;

  for (const path of SITE_DATA_PATHS) {
    try {
      const response = await fetch(path, { cache: "no-store" });

      if (response.ok) {
        return response.json();
      }

      lastError = new Error(`failed to load ${path}: ${response.status}`);
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError || new Error("failed to load site data");
}

function formatDate(value) {
  if (!value) {
    return "準備中";
  }

  return String(value).replaceAll("-", "/");
}

function renderSites(sites, category) {
  const list = document.getElementById("retroSiteList");

  if (!list) {
    return;
  }

  const visibleSites = sites.filter((site) => {
    return category === "all" || site.category === category;
  });

  if (visibleSites.length === 0) {
    list.innerHTML = `<tr><td colspan="4">この分類のページはまだありません。</td></tr>`;
    return;
  }

  list.innerHTML = visibleSites
    .map((site) => {
      const label = CATEGORY_LABELS[site.category] || site.category;
      const title = escapeHtml(site.title);
      const description = escapeHtml(site.description);
      const url = site.wip ? "#" : site.url;
      const link = site.wip
        ? `${title} <small>（準備中）</small>`
        : `<a href="${escapeHtml(url)}">${title}</a>`;

      return `
        <tr>
          <td class="retro-category">${escapeHtml(label)}</td>
          <td>${link}</td>
          <td>${description}</td>
          <td class="retro-date">${escapeHtml(formatDate(site.added))}</td>
        </tr>
      `;
    })
    .join("");
}

function renderNews(sites) {
  const news = document.getElementById("retroNews");

  if (!news) {
    return;
  }

  const latest = [...sites]
    .filter((site) => site.added)
    .sort((a, b) => String(b.added).localeCompare(String(a.added)))
    .slice(0, 5);

  news.innerHTML = latest
    .map((site) => {
      return `<li>${escapeHtml(formatDate(site.added))} ${escapeHtml(site.title)} をリンク集に掲載しました。</li>`;
    })
    .join("");
}

function initCategoryMenu(sites) {
  const menu = document.getElementById("retroCategoryMenu");

  if (!menu) {
    return;
  }

  menu.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-category]");

    if (!button) {
      return;
    }

    menu.querySelectorAll("button").forEach((item) => {
      item.classList.toggle("is-active", item === button);
    });

    renderSites(sites, button.dataset.category);
  });
}

function renderCounter(value) {
  const counter = document.getElementById("retroCounter");

  if (!counter) {
    return;
  }

  const digits = String(value).padStart(6, "0").split("");
  counter.innerHTML = digits.map((digit) => `<span>${digit}</span>`).join("");
}

function getStoredVisitCount() {
  const stored = Number.parseInt(localStorage.getItem(COUNTER_KEY) || "0", 10);

  if (Number.isNaN(stored) || stored < 0) {
    return 0;
  }

  return stored;
}

function createCounterBase() {
  return Math.floor(Math.random() * 90000) + 1000;
}

function getCounterBase() {
  const stored = Number.parseInt(localStorage.getItem(COUNTER_BASE_KEY) || "", 10);

  if (!Number.isNaN(stored) && stored >= 0) {
    return stored;
  }

  const base = createCounterBase();
  localStorage.setItem(COUNTER_BASE_KEY, String(base));
  return base;
}

function initCounter() {
  const base = getCounterBase();
  const nextCount = getStoredVisitCount() + 1;
  const reset = document.getElementById("counterReset");

  localStorage.setItem(COUNTER_KEY, String(nextCount));
  renderCounter(base + nextCount);

  if (reset) {
    reset.addEventListener("click", () => {
      localStorage.removeItem(COUNTER_KEY);
      renderCounter(base);
    });
  }
}

function initFooterYear() {
  const el = document.getElementById("footerYear");

  if (el) {
    el.textContent = String(new Date().getFullYear());
  }
}

async function initRetroTop() {
  initCounter();
  initFooterYear();

  try {
    const sites = await loadSites();
    renderSites(sites, "all");
    renderNews(sites);
    initCategoryMenu(sites);
  } catch (error) {
    const list = document.getElementById("retroSiteList");

    if (list) {
      list.innerHTML = `<tr><td colspan="4">リンク集の読み込みに失敗しました。</td></tr>`;
    }

    console.error(error);
  }
}

onReady(initRetroTop);
