const SIZE = 7;
const KEYS = ["mikan", "ume", "kaki", "nashi", "yuzu", "sakura", "koya"];

const INFO_CONTENT = {
  overview: {
    kicker: "ハッシュテーブル",
    title: "キーから表の位置を計算する",
    body: `<p>ハッシュテーブルは、キーをハッシュ関数で整数に変換し、その値を配列の位置として使います。配列を先頭から順に探すのではなく、キーから置き場所を直接計算するのが狙いです。</p><div class="info-diagram"><div class="info-flow"><span class="info-flow-step">キー</span><span class="info-flow-arrow">→</span><span class="info-flow-step">文字コード合計</span><span class="info-flow-arrow">→</span><span class="info-flow-step">mod 7</span><span class="info-flow-arrow">→</span><span class="info-flow-step">表の位置</span></div><p>例: <code>mikan</code> は文字コード合計が <code>368</code> なので、<code>368 mod 7 = 4</code> となり、位置4を見ます。</p></div><div class="info-grid"><div class="info-mini-card"><strong>チェーン法</strong><p>同じ位置に来たキーを、その場所の小さなリストにつなぎます。</p></div><div class="info-mini-card"><strong>線形探索</strong><p>ぶつかったら右隣、さらに右隣へ進み、空いている位置を探します。</p></div></div><p class="info-note">大事なのは、ハッシュ値が同じになること自体は失敗ではない点です。衝突をどう処理するかまで含めてハッシュ表です。</p>`,
  },
};

const state = {
  mode: "chain",
  step: 0,
  timer: null,
};

const els = {};

function codeSum(key) {
  return [...key].reduce((sum, char) => sum + char.toUpperCase().charCodeAt(0), 0);
}

function hashKey(key) {
  return codeSum(key) % SIZE;
}

function cloneTable(table) {
  return table.map((bucket) => bucket.map((item) => ({ ...item })));
}

function makeAction({
  phase,
  key,
  keyIndex,
  table,
  focus,
  probeIndex = null,
  collisions,
  probes,
  log,
}) {
  return {
    phase,
    key,
    keyIndex,
    table: cloneTable(table),
    focus,
    probeIndex,
    collisions,
    probes,
    sum: codeSum(key),
    home: hashKey(key),
    log,
  };
}

function buildSteps() {
  const table = Array.from({ length: SIZE }, () => []);
  const steps = [];
  const logs = [];
  let collisions = 0;
  let probes = 0;

  KEYS.forEach((key, keyIndex) => {
    const sum = codeSum(key);
    const home = sum % SIZE;
    logs.push(`${key}: ${sum} mod ${SIZE} = ${home} を計算。`);
    steps.push(makeAction({
      phase: "calc",
      key,
      keyIndex,
      table,
      focus: home,
      collisions,
      probes,
      log: logs.at(-1),
    }));

    if (state.mode === "chain") {
      const collided = table[home].length > 0;
      if (collided) collisions += 1;
      logs.push(collided
        ? `${key}: 位置 ${home} は使用中なので、この場所のリストにつなぐ。`
        : `${key}: 位置 ${home} が空なので、そのまま入れる。`);
      steps.push(makeAction({
        phase: collided ? "collision" : "check",
        key,
        keyIndex,
        table,
        focus: home,
        collisions,
        probes,
        log: logs.at(-1),
      }));
      table[home].push({ key, home, collided });
      logs.push(`${key}: 位置 ${home} に登録した。`);
      steps.push(makeAction({
        phase: "insert",
        key,
        keyIndex,
        table,
        focus: home,
        collisions,
        probes,
        log: logs.at(-1),
      }));
      return;
    }

    let index = home;
    let scanned = 0;
    while (table[index].length > 0) {
      if (scanned === 0) collisions += 1;
      probes += 1;
      logs.push(`${key}: 位置 ${index} は埋まっている。右隣を調べる。`);
      steps.push(makeAction({
        phase: "probe",
        key,
        keyIndex,
        table,
        focus: home,
        probeIndex: index,
        collisions,
        probes,
        log: logs.at(-1),
      }));
      scanned += 1;
      index = (index + 1) % SIZE;
    }

    probes += scanned > 0 ? 1 : 0;
    logs.push(scanned === 0
      ? `${key}: 位置 ${home} が空なので、そのまま入れる。`
      : `${key}: 位置 ${index} が空。${scanned} 個分ずれてここに入れる。`);
    steps.push(makeAction({
      phase: scanned > 0 ? "probe-empty" : "check",
      key,
      keyIndex,
      table,
      focus: home,
      probeIndex: index,
      collisions,
      probes,
      log: logs.at(-1),
    }));

    table[index].push({ key, home, collided: index !== home });
    logs.push(`${key}: 位置 ${index} に登録した。`);
    steps.push(makeAction({
      phase: "insert",
      key,
      keyIndex,
      table,
      focus: home,
      probeIndex: index,
      collisions,
      probes,
      log: logs.at(-1),
    }));
  });

  return steps.map((step, index) => ({
    ...step,
    logs: logs.slice(0, index + 1),
  }));
}

function renderTable(step) {
  els.bucketTable.innerHTML = step.table.map((bucket, index) => {
    const classes = ["bucket-row"];
    if (index === step.focus) classes.push("is-current");
    if (index === step.probeIndex) classes.push("is-probe");
    const content = bucket.length
      ? bucket.map((item) => `<span class="key-chip${item.collided ? " is-collision" : ""}">${item.key}</span>`).join("")
      : `<span class="key-empty">空</span>`;
    return `<div class="${classes.join(" ")}"><div class="bucket-index">${index}</div><div class="bucket-slot">${content}</div></div>`;
  }).join("");
}

function isKeyInserted(step, key) {
  return step.table.some((bucket) => bucket.some((item) => item.key === key));
}

function renderSequence(step) {
  els.keySequence.innerHTML = KEYS.map((key, index) => {
    const classes = ["sequence-chip"];
    if (isKeyInserted(step, key)) classes.push("is-done");
    if (index === step.keyIndex) classes.push("is-current");
    return `<span class="${classes.join(" ")}">${key}<small>${codeSum(key)} mod ${SIZE} = ${hashKey(key)}</small></span>`;
  }).join("");
}

function renderStatus(step) {
  els.keyValue.textContent = step.key;
  els.sumValue.textContent = String(step.sum);
  els.hashValue.textContent = String(step.home);
  els.probeValue.textContent = String(step.probes);
  els.collisionValue.textContent = String(step.collisions);
  els.statusText.textContent = step.log;
}

function renderLog(step) {
  els.eventLog.innerHTML = step.logs.map((log) => `<li>${log}</li>`).join("");
}

function render() {
  const steps = buildSteps();
  const step = steps[state.step] || steps[steps.length - 1];
  renderTable(step);
  renderSequence(step);
  renderStatus(step);
  renderLog(step);
  els.stepButton.disabled = state.step >= steps.length - 1;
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
  const steps = buildSteps();
  if (state.step < steps.length - 1) {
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
    if (state.step >= buildSteps().length - 1) {
      stopTimer();
      render();
      return;
    }
    stepForward();
  }, 850);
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
  els.sumValue = document.getElementById("sumValue");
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
