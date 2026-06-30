const SIZE = 7;
const KEYS = ["Kamma", "Fujiwara", "Omura", "Komatsu", "Sugama", "Shima", "Aoki"];

const INFO_CONTENT = {
  overview: {
    kicker: "ハッシュテーブル",
    title: "キーから表の位置を計算する",
    body: `<p>ハッシュテーブルは、キーをハッシュ関数で整数に変換し、その値を配列の位置として使います。</p><p>位置が直接決まるので探索は速くなりますが、別のキーが同じ位置に来る衝突をどう扱うかが重要です。</p>`,
  },
};

const state = {
  mode: "chain",
  step: 0,
  timer: null,
};

const els = {};

function hashKey(key) {
  return [...key].reduce((sum, char) => sum + char.toUpperCase().charCodeAt(0), 0) % SIZE;
}

function simulate() {
  const table = Array.from({ length: SIZE }, () => []);
  const logs = [];
  let collisions = 0;
  let probes = 0;

  KEYS.slice(0, state.step + 1).forEach((key) => {
    const home = hashKey(key);
    if (state.mode === "chain") {
      const collided = table[home].length > 0;
      if (collided) collisions += 1;
      table[home].push({ key, home, collided });
      logs.push(collided
        ? `${key}: 位置 ${home} は使用中なので、同じ位置のリストにつなぐ。`
        : `${key}: 位置 ${home} が空なので、そのまま入れる。`);
      return;
    }

    let index = home;
    let scanned = 0;
    while (table[index].length > 0) {
      collisions += scanned === 0 ? 1 : 0;
      probes += 1;
      scanned += 1;
      index = (index + 1) % SIZE;
    }
    table[index].push({ key, home, collided: index !== home });
    logs.push(index === home
      ? `${key}: 位置 ${home} が空なので、そのまま入れる。`
      : `${key}: 位置 ${home} が埋まっているため、${scanned} 個右の位置 ${index} に入れる。`);
  });

  return { table, logs, collisions, probes };
}

function renderTable(result) {
  const currentKey = KEYS[state.step];
  const currentHome = hashKey(currentKey);

  els.bucketTable.innerHTML = result.table.map((bucket, index) => {
    const rowClass = index === currentHome ? "bucket-row is-current" : "bucket-row";
    const content = bucket.length
      ? bucket.map((item) => `<span class="key-chip${item.collided ? " is-collision" : ""}">${item.key}</span>`).join("")
      : `<span class="key-empty">空</span>`;
    return `<div class="${rowClass}"><div class="bucket-index">${index}</div><div class="bucket-slot">${content}</div></div>`;
  }).join("");
}

function renderSequence() {
  els.keySequence.innerHTML = KEYS.map((key, index) => {
    const classes = ["sequence-chip"];
    if (index < state.step) classes.push("is-done");
    if (index === state.step) classes.push("is-current");
    return `<span class="${classes.join(" ")}">${key}</span>`;
  }).join("");
}

function renderStatus(result) {
  const key = KEYS[state.step];
  const home = hashKey(key);
  els.keyValue.textContent = key;
  els.hashValue.textContent = String(home);
  els.probeValue.textContent = String(result.probes);
  els.collisionValue.textContent = String(result.collisions);
  els.statusText.textContent = state.mode === "chain"
    ? `${key} のハッシュ値は ${home} です。衝突した場合は同じ位置にリストとしてつなぎます。`
    : `${key} のハッシュ値は ${home} です。衝突した場合は右隣へ空きを探します。`;
}

function renderLog(result) {
  els.eventLog.innerHTML = result.logs.map((log) => `<li>${log}</li>`).join("");
}

function render() {
  const result = simulate();
  renderTable(result);
  renderSequence();
  renderStatus(result);
  renderLog(result);
  els.stepButton.disabled = state.step >= KEYS.length - 1;
  els.playButton.textContent = state.timer ? "停止" : "再生";
}

function setMode(mode) {
  stopTimer();
  state.mode = mode;
  state.step = 0;
  document.querySelectorAll(".mode-button").forEach((button) => {
    button.classList.toggle("is-active", button.dataset.mode === mode);
  });
  render();
}

function stepForward() {
  if (state.step < KEYS.length - 1) {
    state.step += 1;
    render();
  } else {
    stopTimer();
  }
}

function reset() {
  stopTimer();
  state.step = 0;
  render();
}

function togglePlay() {
  if (state.timer) {
    stopTimer();
    render();
    return;
  }

  state.timer = window.setInterval(() => {
    if (state.step >= KEYS.length - 1) {
      stopTimer();
      render();
      return;
    }
    stepForward();
  }, 950);
  render();
}

function stopTimer() {
  if (!state.timer) return;
  window.clearInterval(state.timer);
  state.timer = null;
}

function openInfo(key) {
  const content = INFO_CONTENT[key];
  if (!content) return;
  els.infoModalKicker.textContent = content.kicker;
  els.infoModalTitle.textContent = content.title;
  els.infoModalBody.innerHTML = content.body;
  els.infoModal.classList.remove("hidden");
}

function closeInfo() {
  els.infoModal.classList.add("hidden");
}

function bind() {
  els.bucketTable = document.getElementById("bucketTable");
  els.keyValue = document.getElementById("keyValue");
  els.hashValue = document.getElementById("hashValue");
  els.probeValue = document.getElementById("probeValue");
  els.collisionValue = document.getElementById("collisionValue");
  els.statusText = document.getElementById("statusText");
  els.keySequence = document.getElementById("keySequence");
  els.eventLog = document.getElementById("eventLog");
  els.stepButton = document.getElementById("stepButton");
  els.playButton = document.getElementById("playButton");
  els.infoModal = document.getElementById("infoModal");
  els.infoModalKicker = document.getElementById("infoModalKicker");
  els.infoModalTitle = document.getElementById("infoModalTitle");
  els.infoModalBody = document.getElementById("infoModalBody");

  document.querySelectorAll(".mode-button").forEach((button) => {
    button.addEventListener("click", () => setMode(button.dataset.mode));
  });
  document.getElementById("resetButton").addEventListener("click", reset);
  els.stepButton.addEventListener("click", stepForward);
  els.playButton.addEventListener("click", togglePlay);
  document.querySelectorAll(".info-button").forEach((button) => {
    button.addEventListener("click", () => openInfo(button.dataset.info));
  });
  document.getElementById("infoModalClose").addEventListener("click", closeInfo);
  document.getElementById("infoModalBackdrop").addEventListener("click", closeInfo);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeInfo();
  });
}

document.addEventListener("DOMContentLoaded", () => {
  bind();
  render();
});
