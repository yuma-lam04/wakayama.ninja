const CATEGORY_LABELS = {
  joke: "ネタ",
  education: "教育",
  vr: "VR",
};

const SITE_DATA_PATHS = ["../top/sites.json", "/top/sites.json", "/apps/top/sites.json"];
const COUNTER_KEY = "wakayamaRetroTopCounter";
const COUNTER_BASE_KEY = "wakayamaRetroTopCounterBase";
const RETRO_ARCHIVE_NEWS = [
  {
    date: "2026-06-27",
    text: "和歌山クイズを公開対象から外し、倉庫へ移動しました。",
  },
  {
    date: "2026-06-27",
    text: "旧式トップページを現在の公開状態に同期しました。",
  },
];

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

  const siteNews = latest.map((site) => ({
    date: site.added,
    text: `${site.title} をリンク集に掲載しました。`,
  }));

  news.innerHTML = [...RETRO_ARCHIVE_NEWS, ...siteNews]
    .sort((a, b) => String(b.date).localeCompare(String(a.date)))
    .slice(0, 7)
    .map((item) => {
      return `<li>${escapeHtml(formatDate(item.date))} ${escapeHtml(item.text)}</li>`;
    })
    .join("");
}

function renderStatus(sites) {
  const status = document.getElementById("retroStatus");

  if (!status) {
    return;
  }

  const latestDate = sites
    .map((site) => site.added)
    .filter(Boolean)
    .sort()
    .at(-1);

  status.textContent = `公開リンク ${sites.length}件 / 最終追加 ${formatDate(latestDate)} / 旧クイズは倉庫に退避済み`;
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
    renderStatus(sites);
    initCategoryMenu(sites);
  } catch (error) {
    const list = document.getElementById("retroSiteList");
    const status = document.getElementById("retroStatus");

    if (list) {
      list.innerHTML = `<tr><td colspan="4">リンク集の読み込みに失敗しました。</td></tr>`;
    }

    if (status) {
      status.textContent = "リンク集の同期に失敗しました。通常トップをご確認ください。";
    }

    console.error(error);
  }
}

onReady(initRetroTop);
