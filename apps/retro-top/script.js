const CATEGORY_LABELS = {
  joke: "ネタ",
  education: "教育",
  vr: "VR",
};

// icons.png の並びは sites.json の掲載順が変わっても固定する。
const SITE_ICONS = [
  "panda", "fortune", "kenmindo", "mikan-calc", "citrus-tree",
  "flashcards", "waterfall", "roulette", "tech-zoo",
];

const SITE_DATA_PATHS = ["../sites.json", "/sites.json", "/apps/sites.json"];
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

  renderStatus(sites, visibleSites.length);
  if (visibleSites.length === 0) {
    list.innerHTML = `<tr><td colspan="4">この分類のページはまだありません。</td></tr>`;
    return;
  }

  list.innerHTML = visibleSites
    .map((site) => {
      const label = CATEGORY_LABELS[site.category] || site.category;
      const title = escapeHtml(site.title);
      const description = escapeHtml(site.description);
      const index = SITE_ICONS.indexOf(site.key);
      const icon = index < 0 ? "" : `<span class="retro-icon icon-${index}" aria-hidden="true"></span>`;
      const url = site.wip ? "#" : site.url;
      const link = site.wip
        ? `${title} <small>（準備中）</small>`
        : `<a href="${escapeHtml(url)}">${title}</a>`;

      return `
        <tr>
          <td class="retro-category">${escapeHtml(label)}</td>
          <td class="retro-name">${icon}${link}</td>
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

function renderStatus(sites, count) {
  const status = document.getElementById("retroStatus");

  if (!status) {
    return;
  }

  const latestDate = sites
    .map((site) => site.added)
    .filter(Boolean)
    .sort()
    .at(-1);

  status.textContent = `全${sites.length}件中 ${count}件表示　最終追加 ${formatDate(latestDate)}`;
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
      item.setAttribute("aria-pressed", String(item === button));
    });

    renderSites(sites, button.dataset.category);
  });
}

function renderCounter(value) {
  const counter = document.getElementById("retroCounter");

  if (!counter) {
    return;
  }

  // カウンターをリセットしたときも会員証と次のキリ番を同期する。
  const next = (Math.floor(value / 1000) + 1) * 1000;
  document.querySelectorAll(".next-hit").forEach((el) => {
    el.textContent = String(next);
  });
  document.getElementById("lucky").textContent = value > 0 && value % 1000 === 0
    ? "祝！キリ番ゲット！！" : "※ このブラウザ内でカウント";
  const number = String(value).padStart(6, "0");
  document.getElementById("member").textContent = number;
  const digits = number.split("");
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

// 2周目の文字列で流れの空白をなくす。読み上げと停止中の表示は1周分だけにする。
function initMarquee() {
  const button = document.getElementById("marqueeToggle");
  const marquee = button.closest(".retro-marquee");
  const line = marquee.querySelector("span");
  const repeat = line.cloneNode(true);
  repeat.className = "repeat";
  repeat.setAttribute("aria-hidden", "true");
  line.after(repeat);
  button.addEventListener("click", () => {
    const stopped = marquee.classList.toggle("is-stopped");
    button.textContent = stopped ? "▶" : "Ⅱ";
    button.title = stopped ? "お知らせを流す" : "お知らせを停止";
    button.setAttribute("aria-label", button.title);
  });
}

function initWallpaper() {
  const buttons = document.querySelectorAll("[data-wall]");
  // 日本時間で最初に迎える切り替え時刻まで、その行の壁紙を使う。
  const periods = [
    { until: 6, theme: "night" },
    { until: 16, theme: "day" },
    { until: 18, theme: "sunset" },
    { until: 24 + 6, theme: "night" },
  ];
  let mode = "auto";
  let timer;

  function updateWallpaper() {
    clearTimeout(timer);
    if (mode !== "auto") {
      document.body.dataset.theme = mode;
      return;
    }

    // 端末のタイムゾーンにかかわらず、和歌山の時刻に合わせる。
    const jst = Date.now() + 9 * 60 * 60 * 1000;
    const clock = new Date(jst);
    const hour = clock.getUTCHours();
    const period = periods.find(({ until }) => hour < until);
    document.body.dataset.theme = period.theme;

    // 18時以降は翌朝まで待つ。日付の繰り上がりは Date に任せる。
    const next = clock.setUTCHours(period.until, 0, 0, 0);
    timer = setTimeout(updateWallpaper, next - jst);
  }

  buttons.forEach((button) => {
    button.addEventListener("click", () => {
      mode = button.dataset.wall;
      buttons.forEach((item) => item.setAttribute("aria-pressed", String(item === button)));
      updateWallpaper();
    });
  });

  // スリープやバックグラウンドから戻ったときも現在時刻に合わせる。
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && mode === "auto") updateWallpaper();
  });
  updateWallpaper();
}

function initStarTrail(reduce) {
  const trail = document.getElementById("trail");
  const colors = ["#ffef28", "#ff8fdc", "#46ffff", "#ff8025", "#66ed31"];
  let last = 0;
  let color = 0;

  // タッチでのスクロール中は描画せず、マウスも星の数を抑える。
  document.addEventListener("pointermove", (event) => {
    if (!trail.checked || reduce.matches || event.pointerType !== "mouse" || event.timeStamp - last < 15) {
      return;
    }
    last = event.timeStamp;

    const star = document.createElement("i");
    star.className = "trail";
    star.textContent = "★";
    star.setAttribute("aria-hidden", "true");
    star.style.left = event.clientX + "px";
    star.style.top = event.clientY + "px";
    star.style.color = colors[color++ % colors.length];
    document.body.append(star);
    const fade = star.animate([
      { transform: "scale(1)" },
      { transform: "translate(-8px, 36px) rotate(180deg) scale(.15)", opacity: 0 },
    ], 760);
    fade.onfinish = () => star.remove();
  });
}

function initMikanClub(reduce) {
  const secret = document.getElementById("secret");
  const image = document.querySelector("#join img");

  function openSecret(event) {
    document.getElementById("secret-hello").textContent = event.currentTarget.id === "panic"
      ? "押しましたね？　今日からあなたも会員です。"
      : "みかん同盟へようこそ！";
    secret.showModal();
    secret.querySelector(".exit").focus({ preventScroll: true });
    if (reduce.matches) return;

    // ダイアログの背面に時間差でみかんを降らせる。
    for (let i = 0; i < 55; i++) {
      const fruit = image.cloneNode();
      fruit.removeAttribute("height");
      fruit.className = "fruit";
      fruit.style.left = Math.random() * 98 + "vw";
      fruit.style.width = 26 + Math.random() * 42 + "px";
      secret.append(fruit);
      const spin = Math.floor(Math.random() * 580) - 290;
      const fall = fruit.animate([
        { transform: "rotate(0)" },
        { transform: `translateY(120vh) rotate(${spin}deg)` },
      ], { duration: 1400 + Math.random() * 1400, delay: i * 30, easing: "ease-in" });
      fall.onfinish = () => fruit.remove();
    }
  }

  secret.addEventListener("close", () => {
    secret.querySelectorAll(".fruit").forEach((fruit) => fruit.remove());
  });
  document.getElementById("panic").addEventListener("click", openSecret);
  document.getElementById("join").addEventListener("click", openSecret);
}

async function initRetroTop() {
  // 保存できない場合も、今回の表示だけで使える番号を用意する。
  try {
    initCounter();
  } catch {
    renderCounter(createCounterBase());
    document.querySelector(".retro-visits").hidden = true;
  }
  initFooterYear();
  initMarquee();
  initWallpaper();
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  initStarTrail(reduce);
  initMikanClub(reduce);

  try {
    const sites = await loadSites();
    renderSites(sites, "all");
    renderNews(sites);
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
