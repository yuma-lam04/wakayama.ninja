const items = [
  { id: "A", name: "教科書", weight: 3, value: 4 },
  { id: "B", name: "水筒", weight: 4, value: 5 },
  { id: "C", name: "ノート", weight: 2, value: 3 },
  { id: "D", name: "端末", weight: 5, value: 8 },
  { id: "E", name: "資料", weight: 1, value: 2 },
];

const capacity = 8;
const steps = [];
const dp = Array.from({ length: items.length + 1 }, () => Array(capacity + 1).fill(0));

for (let i = 1; i <= items.length; i += 1) {
  const item = items[i - 1];
  for (let w = 0; w <= capacity; w += 1) {
    const skip = dp[i - 1][w];
    const take = item.weight <= w ? dp[i - 1][w - item.weight] + item.value : null;
    const best = take === null ? skip : Math.max(skip, take);
    dp[i][w] = best;
    steps.push({ i, w, item, skip, take, best, sourceWeight: take === null ? null : w - item.weight });
  }
}

const state = {
  stepIndex: 0,
  playing: false,
  timerId: null,
};

const elements = {};

const infoContent = {
  overview: {
    title: "何を最大にする問題か",
    body: [
      "ナップサック問題では、品物ごとに重さと価値が決まっています。容量を超えない範囲で品物を選び、価値の合計が最大になる組み合わせを探します。",
      "このページでは、各品物は入れるか入れないかのどちらかです。同じ品物を何個も入れられる問題ではありません。",
      "全部の組み合わせを調べることもできますが、品物が増えると急に重くなります。そこで、途中までの最適な答えを表に保存して使い回します。"
    ],
  },
  dp: {
    title: "DP表の読み方",
    body: [
      "DP表の行は、上から順に「ここまでの品物を使ってよい」という範囲を表します。列はナップサックの容量です。",
      "各マス dp[i][w] は「i個目までの品物を使って、容量w以内で作れる最大価値」です。",
      "新しいマスを作るときは、品物を入れない場合 dp[i-1][w] と、入れる場合 dp[i-1][w-重さ] + 価値を比較します。入れる場合は、重さのぶんだけ残り容量が減るところがポイントです。"
    ],
  },
};

function byId(id) {
  return document.getElementById(id);
}

function initElements() {
  Object.assign(elements, {
    capacityLabel: byId("capacityLabel"),
    dpTable: byId("dpTable"),
    currentItem: byId("currentItem"),
    skipCard: byId("skipCard"),
    takeCard: byId("takeCard"),
    statusText: byId("statusText"),
    itemList: byId("itemList"),
    resultText: byId("resultText"),
    totalWeight: byId("totalWeight"),
    totalValue: byId("totalValue"),
    eventLog: byId("eventLog"),
    resetButton: byId("resetButton"),
    stepButton: byId("stepButton"),
    playButton: byId("playButton"),
    infoModal: byId("infoModal"),
    infoModalBackdrop: byId("infoModalBackdrop"),
    infoModalClose: byId("infoModalClose"),
    infoModalTitle: byId("infoModalTitle"),
    infoModalBody: byId("infoModalBody"),
  });
}

function formatValue(value) {
  return value === null ? "-" : String(value);
}

function computedRows() {
  const rows = Array.from({ length: items.length + 1 }, () => Array(capacity + 1).fill(null));
  for (let w = 0; w <= capacity; w += 1) {
    rows[0][w] = 0;
  }
  for (let s = 0; s < state.stepIndex; s += 1) {
    const step = steps[s];
    rows[step.i][step.w] = step.best;
  }
  return rows;
}

function currentStep() {
  return steps[Math.min(state.stepIndex, steps.length - 1)];
}

function buildTable() {
  const values = computedRows();
  const current = state.stepIndex < steps.length ? currentStep() : null;
  const source = current && current.sourceWeight !== null
    ? { i: current.i - 1, w: current.sourceWeight }
    : null;

  const headerCells = ["<th class=\"row-label\">品物/容量</th>"];
  for (let w = 0; w <= capacity; w += 1) {
    headerCells.push(`<th scope="col">${w}</th>`);
  }

  const rows = [
    `<thead><tr>${headerCells.join("")}</tr></thead>`,
    "<tbody>",
  ];

  for (let i = 0; i <= items.length; i += 1) {
    const label = i === 0 ? "なし" : `${items[i - 1].id} ${items[i - 1].name}`;
    rows.push("<tr>");
    rows.push(`<th class="row-label" scope="row">${label}</th>`);
    for (let w = 0; w <= capacity; w += 1) {
      const classes = ["dp-cell"];
      if (values[i][w] === null) {
        classes.push("is-hidden");
      } else {
        classes.push("is-known");
      }
      if (current && current.i === i && current.w === w) {
        classes.push("is-current");
      }
      if (source && source.i === i && source.w === w) {
        classes.push("is-source");
      }
      const content = values[i][w] === null ? "?" : values[i][w];
      rows.push(`<td class="${classes.join(" ")}">${content}</td>`);
    }
    rows.push("</tr>");
  }

  rows.push("</tbody>");
  elements.dpTable.innerHTML = rows.join("");
}

function buildItemCard(item) {
  return [
    `<div class="item-name">${item.id} ${item.name}</div>`,
    "<div class=\"item-meta\">",
    `<span class="meta-chip">重さ ${item.weight}</span>`,
    `<span class="meta-chip">価値 ${item.value}</span>`,
    "</div>",
  ].join("");
}

function buildItems(selectedIds = new Set()) {
  const current = state.stepIndex < steps.length ? currentStep() : null;
  elements.itemList.innerHTML = items.map((item) => {
    const classes = ["item-tile"];
    if (current && current.item.id === item.id) {
      classes.push("is-current");
    }
    if (selectedIds.has(item.id)) {
      classes.push("is-used");
    }
    return `<div class="${classes.join(" ")}">${buildItemCard(item)}</div>`;
  }).join("");
}

function selectedItems() {
  if (state.stepIndex < steps.length) {
    return [];
  }

  const picked = [];
  let w = capacity;
  for (let i = items.length; i > 0; i -= 1) {
    if (dp[i][w] !== dp[i - 1][w]) {
      const item = items[i - 1];
      picked.push(item);
      w -= item.weight;
    }
  }
  return picked.reverse();
}

function updateDecision() {
  const done = state.stepIndex >= steps.length;
  const step = done ? steps[steps.length - 1] : currentStep();
  elements.currentItem.innerHTML = buildItemCard(step.item);
  elements.skipCard.querySelector("strong").textContent = formatValue(step.skip);
  elements.takeCard.querySelector("strong").textContent = formatValue(step.take);
  elements.skipCard.classList.toggle("is-best", !done && step.take !== null && step.skip >= step.take);
  elements.takeCard.classList.toggle("is-best", !done && step.take !== null && step.take > step.skip);

  if (done) {
    elements.statusText.textContent = `計算完了です。容量${capacity}で最大価値は${dp[items.length][capacity]}です。`;
    return;
  }

  if (step.take === null) {
    elements.statusText.textContent = `${step.item.name}は重さ${step.item.weight}なので、容量${step.w}には入りません。入れない場合の${step.skip}を使います。`;
    return;
  }

  const choice = step.take > step.skip ? "入れる" : "入れない";
  elements.statusText.textContent = `容量${step.w}で、入れない場合は${step.skip}、入れる場合は${step.take}です。今回は${choice}方がよいので ${step.best} を入れます。`;
}

function updateResult() {
  const selected = selectedItems();
  const selectedIds = new Set(selected.map((item) => item.id));
  buildItems(selectedIds);

  if (selected.length === 0) {
    elements.resultText.textContent = state.stepIndex >= steps.length ? "選ばれた品物はありません。" : "まだ計算中です。";
    elements.totalWeight.textContent = "0";
    elements.totalValue.textContent = "0";
    return;
  }

  const totalWeight = selected.reduce((sum, item) => sum + item.weight, 0);
  const totalValue = selected.reduce((sum, item) => sum + item.value, 0);
  elements.resultText.textContent = selected.map((item) => `${item.id} ${item.name}`).join("、");
  elements.totalWeight.textContent = String(totalWeight);
  elements.totalValue.textContent = String(totalValue);
}

function updateLog() {
  const logs = [];
  const start = Math.max(0, state.stepIndex - 5);
  for (let s = start; s < state.stepIndex; s += 1) {
    const step = steps[s];
    const message = step.take === null
      ? `${step.item.id} は容量${step.w}に入らないため、${step.skip}をそのまま使う。`
      : `${step.item.id}, 容量${step.w}: 入れない${step.skip} / 入れる${step.take} から ${step.best} を選ぶ。`;
    logs.push(`<li>${message}</li>`);
  }
  if (state.stepIndex >= steps.length) {
    logs.push(`<li>最大価値 ${dp[items.length][capacity]} が求まりました。</li>`);
  }
  elements.eventLog.innerHTML = logs.join("");
}

function render() {
  elements.capacityLabel.textContent = String(capacity);
  buildTable();
  updateDecision();
  updateResult();
  updateLog();
  elements.stepButton.disabled = state.stepIndex >= steps.length;
  elements.playButton.disabled = state.stepIndex >= steps.length;
  elements.playButton.textContent = state.playing ? "停止" : "再生";
}

function stepForward() {
  if (state.stepIndex >= steps.length) {
    stopPlaying();
    return;
  }
  state.stepIndex += 1;
  if (state.stepIndex >= steps.length && state.playing) {
    stopPlaying();
    return;
  }
  render();
}

function stopPlaying() {
  state.playing = false;
  if (state.timerId !== null) {
    window.clearInterval(state.timerId);
    state.timerId = null;
  }
  render();
}

function togglePlaying() {
  if (state.playing) {
    stopPlaying();
    return;
  }
  state.playing = true;
  render();
  state.timerId = window.setInterval(() => {
    if (state.stepIndex >= steps.length) {
      stopPlaying();
      return;
    }
    stepForward();
  }, 520);
}

function reset() {
  stopPlaying();
  state.stepIndex = 0;
  render();
}

function openInfo(key) {
  const info = infoContent[key];
  if (!info) {
    return;
  }
  elements.infoModalTitle.textContent = info.title;
  elements.infoModalBody.innerHTML = info.body.map((text) => `<p>${text}</p>`).join("");
  elements.infoModal.classList.remove("hidden");
  document.body.classList.add("modal-open");
}

function closeInfo() {
  elements.infoModal.classList.add("hidden");
  document.body.classList.remove("modal-open");
}

function bindEvents() {
  elements.resetButton.addEventListener("click", reset);
  elements.stepButton.addEventListener("click", stepForward);
  elements.playButton.addEventListener("click", togglePlaying);
  elements.infoModalBackdrop.addEventListener("click", closeInfo);
  elements.infoModalClose.addEventListener("click", closeInfo);
  document.querySelectorAll("[data-info]").forEach((button) => {
    button.addEventListener("click", () => openInfo(button.dataset.info));
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !elements.infoModal.classList.contains("hidden")) {
      closeInfo();
    }
  });
}

function initKnapsack() {
  initElements();
  bindEvents();
  render();
}

onReady(initKnapsack);
