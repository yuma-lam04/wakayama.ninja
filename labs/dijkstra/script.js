const NODES = ["A", "B", "C", "D", "E", "F"];
const POSITIONS = {
  A: { x: 80, y: 180 },
  B: { x: 230, y: 80 },
  C: { x: 230, y: 280 },
  D: { x: 420, y: 120 },
  E: { x: 520, y: 280 },
  F: { x: 650, y: 180 },
};

const EDGES = [
  ["A", "B", 4],
  ["A", "C", 2],
  ["B", "C", 1],
  ["B", "D", 5],
  ["C", "D", 8],
  ["C", "E", 7],
  ["D", "E", 2],
  ["D", "F", 6],
  ["E", "F", 3],
];

const INFO_CONTENT = {
  overview: {
    kicker: "最短路",
    title: "近い順に確定していく",
    body: `<p>ダイクストラ法は、始点から各頂点までの最短距離を、近い頂点から順に確定していく方法です。まだ確定していない頂点の中で、仮距離が一番小さいものを選びます。</p><div class="info-diagram"><div class="info-flow"><span class="info-flow-step">始点を0にする</span><span class="info-flow-arrow">→</span><span class="info-flow-step">一番近い未確定を選ぶ</span><span class="info-flow-arrow">→</span><span class="info-flow-step">隣を更新</span><span class="info-flow-arrow">→</span><span class="info-flow-step">確定済みにする</span></div></div><p>選んだ頂点から出る辺を使って、他の頂点への距離を短くできるか調べます。たとえばAからCが2、CからBが1なら、AからBへ直接4で行くより、A→C→Bの3が短いと分かります。</p><p class="info-note">この方法は、辺の重みが負でないグラフで使います。負の辺があると「一度確定した距離はもう短くならない」という前提が崩れます。</p>`,
  },
};

const state = {
  start: "A",
  step: 0,
  timer: null,
};

const els = {};

function renderStartButtons() {
  els.startButtons.innerHTML = NODES.map((node) => (
    `<button class="mode-button${node === state.start ? " is-active" : ""}" type="button" data-start="${node}">始点 ${node}</button>`
  )).join("");

  els.startButtons.querySelectorAll(".mode-button").forEach((button) => {
    button.addEventListener("click", () => setStart(button.dataset.start));
  });
}

function neighbors(node) {
  return EDGES
    .filter(([a, b]) => a === node || b === node)
    .map(([a, b, w]) => ({ to: a === node ? b : a, weight: w, edge: `${a}-${b}` }));
}

function buildSteps(start) {
  const dist = Object.fromEntries(NODES.map((node) => [node, Infinity]));
  const prev = Object.fromEntries(NODES.map((node) => [node, null]));
  const settled = new Set();
  const steps = [{
    current: null,
    activeEdges: [],
    dist: { ...dist, [start]: 0 },
    prev: { ...prev },
    settled: [],
    log: `始点 ${start} の距離を 0、他を ∞ にする。`,
  }];
  dist[start] = 0;

  while (settled.size < NODES.length) {
    const current = NODES
      .filter((node) => !settled.has(node))
      .sort((a, b) => dist[a] - dist[b])[0];
    if (!current || dist[current] === Infinity) break;
    settled.add(current);

    const activeEdges = [];
    const updates = [];
    neighbors(current).forEach(({ to, weight, edge }) => {
      if (settled.has(to)) return;
      activeEdges.push(edge);
      const candidate = dist[current] + weight;
      if (candidate < dist[to]) {
        dist[to] = candidate;
        prev[to] = current;
        updates.push(`${to}=${candidate}`);
      }
    });

    steps.push({
      current,
      activeEdges,
      dist: { ...dist },
      prev: { ...prev },
      settled: [...settled],
      log: updates.length
        ? `${current} を確定し、${updates.join("、")} に更新する。`
        : `${current} を確定する。短くなる仮距離はない。`,
    });
  }

  return steps;
}

function getSteps() {
  return buildSteps(state.start);
}

function formatDistance(value) {
  return value === Infinity ? "∞" : String(value);
}

function renderGraph(step) {
  const edgeSvg = EDGES.map(([a, b, weight]) => {
    const pa = POSITIONS[a];
    const pb = POSITIONS[b];
    const active = step.activeEdges.includes(`${a}-${b}`);
    const mx = (pa.x + pb.x) / 2;
    const my = (pa.y + pb.y) / 2;
    return `<line class="edge-line${active ? " is-active" : ""}" x1="${pa.x}" y1="${pa.y}" x2="${pb.x}" y2="${pb.y}"></line><text class="edge-label" x="${mx}" y="${my - 8}">${weight}</text>`;
  }).join("");

  const nodeSvg = NODES.map((node) => {
    const pos = POSITIONS[node];
    const distanceY = pos.y + 42;
    const classes = ["node-circle"];
    if (step.settled.includes(node)) classes.push("is-settled");
    if (node === step.current) classes.push("is-current");
    if (!step.settled.includes(node) && step.dist[node] !== Infinity) classes.push("is-frontier");
    return `<g><circle class="${classes.join(" ")}" cx="${pos.x}" cy="${pos.y}" r="24"></circle><text class="node-text" x="${pos.x}" y="${pos.y}">${node}</text><text class="node-distance" x="${pos.x}" y="${distanceY}">${formatDistance(step.dist[node])}</text></g>`;
  }).join("");

  els.graphWrap.innerHTML = `<svg class="graph-svg" viewBox="0 0 730 360" preserveAspectRatio="xMidYMid meet">${edgeSvg}${nodeSvg}</svg>`;
}

function renderDistanceTable(step) {
  els.distanceTable.innerHTML = NODES.map((node) => {
    const classes = ["distance-card"];
    if (node === step.current) classes.push("is-current");
    if (step.settled.includes(node)) classes.push("is-settled");
    return `<article class="${classes.join(" ")}"><h3>${node}</h3><dl><div><dt>距離</dt><dd>${formatDistance(step.dist[node])}</dd></div><div><dt>前</dt><dd>${step.prev[node] || "-"}</dd></div><div><dt>状態</dt><dd>${step.settled.includes(node) ? "確定" : "未確定"}</dd></div></dl></article>`;
  }).join("");
}

function renderStatus(step, steps) {
  els.stepValue.textContent = `${state.step}/${steps.length - 1}`;
  els.statusText.textContent = step.log;
  els.settledValue.textContent = step.settled.length ? `{${step.settled.join(", ")}}` : "∅";
}

function renderLog(steps) {
  els.eventLog.innerHTML = steps.slice(0, state.step + 1)
    .map((step) => `<li>${step.log}</li>`)
    .join("");
}

function render() {
  const steps = getSteps();
  const step = steps[state.step];
  renderGraph(step);
  renderDistanceTable(step);
  renderStatus(step, steps);
  renderLog(steps);
  els.stepButton.disabled = state.step >= steps.length - 1;
  els.playButton.textContent = state.timer ? "停止" : "再生";
}

function setStart(start) {
  stopTimer();
  state.start = start;
  state.step = 0;
  document.querySelectorAll(".mode-button").forEach((button) => {
    button.classList.toggle("is-active", button.dataset.start === start);
  });
  render();
}

function stepForward() {
  const steps = getSteps();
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
    if (state.step >= getSteps().length - 1) {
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

let infoModal = null;

function openInfo(key, trigger) {
  const content = INFO_CONTENT[key];
  if (!content) return;
  els.infoModalKicker.textContent = content.kicker;
  els.infoModalTitle.textContent = content.title;
  els.infoModalBody.innerHTML = content.body;
  if (infoModal) infoModal.open(trigger);
}

function bind() {
  els.startButtons = document.getElementById("startButtons");
  els.graphWrap = document.getElementById("graphWrap");
  els.distanceTable = document.getElementById("distanceTable");
  els.stepValue = document.getElementById("stepValue");
  els.statusText = document.getElementById("statusText");
  els.settledValue = document.getElementById("settledValue");
  els.eventLog = document.getElementById("eventLog");
  els.stepButton = document.getElementById("stepButton");
  els.playButton = document.getElementById("playButton");
  els.infoModal = document.getElementById("infoModal");
  els.infoModalKicker = document.getElementById("infoModalKicker");
  els.infoModalTitle = document.getElementById("infoModalTitle");
  els.infoModalBody = document.getElementById("infoModalBody");

  renderStartButtons();
  document.getElementById("resetButton").addEventListener("click", reset);
  els.stepButton.addEventListener("click", stepForward);
  els.playButton.addEventListener("click", togglePlay);
  infoModal = window.setupInfoModal({ modal: els.infoModal });
  document.querySelectorAll(".info-button").forEach((button) => {
    button.addEventListener("click", () => openInfo(button.dataset.info, button));
  });
}

document.addEventListener("DOMContentLoaded", () => {
  bind();
  render();
});
