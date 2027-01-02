const MOUNTAIN_ITEMS = [
  { id: "mt-ryujin", label: "龍神岳", value: 1382 },
  { id: "mt-gomadan", label: "護摩壇山", value: 1372 },
  { id: "mt-jogamori", label: "城ヶ森山", value: 1269 },
  { id: "mt-ushimawashi", label: "牛廻山", value: 1207 },
  { id: "mt-otou", label: "大塔山", value: 1122 },
  { id: "mt-hoshi", label: "法師山", value: 1120 },
  { id: "mt-yoryu", label: "楊柳山", value: 1009 },
  { id: "mt-furumiya", label: "古宮岳", value: 1002 },
  { id: "mt-yukiike", label: "雪池山", value: 988 },
  { id: "mt-shirama", label: "白馬山", value: 957 },
  { id: "mt-eboshi", label: "烏帽子山", value: 909 },
  { id: "mt-oishigamine", label: "生石ヶ峰", value: 870 },
  { id: "mt-izumikatsuragi", label: "和泉葛城山", value: 858 },
  { id: "mt-ryumon", label: "龍門山", value: 756 },
  { id: "mt-mazuma", label: "真妻山", value: 523 },
  { id: "mt-unzanpou", label: "雲山峰", value: 490 },
  { id: "mt-manaitashi", label: "俎石山", value: 420 },
  { id: "mt-nagusa", label: "名草山", value: 229 },
  { id: "mt-takatsushi", label: "高津子山", value: 137 },
  { id: "mt-akiba", label: "秋葉山", value: 73 },
  { id: "mt-torafusu", label: "虎伏山", value: 49 },
  { id: "mt-tenpi", label: "天妃山", value: 24 },
  { id: "mt-imose", label: "妹背山", value: 13 }
];

const SORT_STATUS = {
  idle: "待機中",
  running: "実行中",
  paused: "一時停止中",
  done: "完了"
};

const PLAYBACK_LABELS = {
  idle: "再生",
  running: "一時停止",
  paused: "再開",
  done: "もう一度"
};

const ALGORITHM_INFO = {
  bubble: {
    title: "バブルソート",
    summary: "隣どうしを順番に見比べながら、入れ替えを繰り返して整えていく基本的なソートです。",
    average: "O(n<sup>2</sup>)",
    worst: "O(n<sup>2</sup>)"
  },
  cocktail: {
    title: "カクテルソート",
    summary: "左から右、右から左へ往復しながら、端に置くべき要素を少しずつ確定していくソートです。",
    average: "O(n<sup>2</sup>)",
    worst: "O(n<sup>2</sup>)"
  },
  selection: {
    title: "選択ソート",
    summary: "未整列の範囲から毎回いちばん端に置きたい要素を選び、先頭側へ持っていくソートです。",
    average: "O(n<sup>2</sup>)",
    worst: "O(n<sup>2</sup>)"
  },
  insertion: {
    title: "挿入ソート",
    summary: "左側の整った列に対して、次の要素を正しい位置へ差し込んでいくソートです。",
    average: "O(n<sup>2</sup>)",
    worst: "O(n<sup>2</sup>)"
  },
  gnome: {
    title: "ノームソート",
    summary: "順序が合わない場所を見つけたら隣と交換して一歩戻り、整ったらまた前へ進むソートです。",
    average: "O(n<sup>2</sup>)",
    worst: "O(n<sup>2</sup>)"
  },
  shell: {
    title: "シェルソート",
    summary: "離れた位置の要素を間隔ごとに整えてから、最後に細かく詰める挿入ソートの発展形です。",
    average: "おおむね O(n log n) から O(n<sup>2</sup>)",
    worst: "O(n<sup>2</sup>)"
  },
  merge: {
    title: "マージソート",
    summary: "いったん細かく分けてから、順序を保ちながらまとめ直す分割統治型のソートです。",
    average: "O(n log n)",
    worst: "O(n log n)"
  },
  quick: {
    title: "クイックソート",
    summary: "基準値をひとつ決めて、それより前後に振り分けながら整えていく高速なソートです。基準値の選び方が偏ると最悪 O(n²) まで悪化することがあります。",
    average: "O(n log n)",
    worst: "O(n<sup>2</sup>)"
  },
  heap: {
    title: "ヒープソート",
    summary: "配列を親子関係のあるヒープ木として整え、根を端へ取り出しながら並べ替えるソートです。",
    average: "O(n log n)",
    worst: "O(n log n)"
  },
  bogo: {
    title: "ボゴソート",
    summary: "並びが整うまで運任せでシャッフルし続ける、説明するとだいたい止められるソートです。",
    average: "O((n+1)!)",
    worst: "終わらないことがあります"
  },
  bucket: {
    title: "バケットソート",
    summary: "値の範囲ごとにバケットへ配り、各バケットの中を整えてから順番に集め直すソートです。値が均等に散らばるほど効率よく進みます。",
    average: "O(n + k)",
    worst: "O(n<sup>2</sup>)"
  },
  radix: {
    title: "基数ソート",
    summary: "1の位、10の位と桁をひとつずつ見ながら、0〜9の箱へ安定して配り直すソートです。値どうしを直接比較しません。",
    average: "O(d(n + b))",
    worst: "O(d(n + b))"
  },
  counting: {
    title: "計数ソート",
    summary: "値ごとの出現回数を数え、累積した位置情報を使って出力先を決めるソートです。値の範囲が狭いデータに向いています。",
    average: "O(n + k)",
    worst: "O(n + k)"
  }
};

const state = {
  mode: "mikan",
  order: "desc",
  algorithm: "bubble",
  count: 24,
  mikanCount: 24,
  speed: 40,
  items: [],
  baselineItems: [],
  playbackItems: [],
  generator: null,
  running: false,
  paused: false,
  timerId: null,
  frameId: null,
  status: "idle",
  compareCount: 0,
  swapCount: 0,
  activeIndices: new Set(),
  swapIndices: new Set(),
  sortedIndices: new Set(),
  pivotIndex: null,
  heapSize: 0,
  showAllLabels: false,
  distribution: null
};

const ui = {};

function cloneItems(items) {
  return items.map((item) => ({ ...item }));
}

function isDistributionAlgorithm(name = state.algorithm) {
  return name === "bucket" || name === "radix" || name === "counting";
}

function shuffleItems(items) {
  const next = cloneItems(items);
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [next[i], next[j]] = [next[j], next[i]];
  }
  return next;
}

function createMikanItems(count) {
  return Array.from({ length: count }, (_, index) => ({
    id: `mikan-${index}-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
    value: Math.floor(Math.random() * 90) + 10
  }));
}

function buildDataset() {
  if (state.mode === "mountain") {
    return shuffleItems(MOUNTAIN_ITEMS);
  }
  return createMikanItems(state.count);
}

function setDataset(items) {
  state.items = cloneItems(items);
  state.baselineItems = cloneItems(items);
  resetStepState();
  renderAll({ animate: false });
}

function resetStepState() {
  state.generator = null;
  state.running = false;
  state.paused = false;
  state.status = "idle";
  resetCounters();
  state.activeIndices = new Set();
  state.swapIndices = new Set();
  state.sortedIndices = new Set();
  state.pivotIndex = null;
  state.heapSize = 0;
  state.showAllLabels = false;
  state.distribution = null;
  clearScheduledWork();
}

function resetCounters() {
  state.compareCount = 0;
  state.swapCount = 0;
}

function clearScheduledWork() {
  if (state.timerId) {
    clearTimeout(state.timerId);
    state.timerId = null;
  }
  if (state.frameId) {
    cancelAnimationFrame(state.frameId);
    state.frameId = null;
  }
}

function cacheDom() {
  ui.algorithmSelect = document.getElementById("algorithmSelect");
  ui.algorithmTitle = document.getElementById("algorithmTitle");
  ui.algorithmSummary = document.getElementById("algorithmSummary");
  ui.algorithmAverage = document.getElementById("algorithmAverage");
  ui.algorithmWorst = document.getElementById("algorithmWorst");
  ui.modeInputs = Array.from(document.querySelectorAll('input[name="mode"]'));
  ui.orderInputs = Array.from(document.querySelectorAll('input[name="order"]'));
  ui.sizeField = document.getElementById("sizeField");
  ui.sizeSlider = document.getElementById("sizeSlider");
  ui.sizeValue = document.getElementById("sizeValue");
  ui.speedSlider = document.getElementById("speedSlider");
  ui.speedValue = document.getElementById("speedValue");
  ui.playbackButton = document.getElementById("playbackButton");
  ui.playbackLabel = document.getElementById("playbackLabel");
  ui.startButton = document.getElementById("startButton");
  ui.pauseButton = document.getElementById("pauseButton");
  ui.shuffleButton = document.getElementById("shuffleButton");
  ui.resetButton = document.getElementById("resetButton");
  ui.bogoWarning = document.getElementById("bogoWarning");
  ui.primaryMetricLabel = document.getElementById("primaryMetricLabel");
  ui.secondaryMetricLabel = document.getElementById("secondaryMetricLabel");
  ui.compareCount = document.getElementById("compareCount");
  ui.swapCount = document.getElementById("swapCount");
  ui.statusText = document.getElementById("statusText");
  ui.chartCard = document.querySelector(".chart-card");
  ui.chartTitle = document.getElementById("chartTitle");
  ui.chartLegend = document.getElementById("chartLegend");
  ui.chartBars = document.getElementById("chartBars");
  ui.chartNote = document.getElementById("chartNote");
  ui.heapPanel = document.getElementById("heapPanel");
  ui.heapTree = document.getElementById("heapTree");
  ui.heapNote = document.getElementById("heapNote");
  ui.distributionPanel = document.getElementById("distributionPanel");
  ui.distributionKicker = document.getElementById("distributionKicker");
  ui.distributionTitle = document.getElementById("distributionTitle");
  ui.distributionNote = document.getElementById("distributionNote");
  ui.distributionPass = document.getElementById("distributionPass");
  ui.distributionWorkspace = document.getElementById("distributionWorkspace");
  ui.distributionOutput = document.getElementById("distributionOutput");
}

function bindEvents() {
  ui.algorithmSelect.addEventListener("change", () => {
    state.algorithm = ui.algorithmSelect.value;
    stopAndKeepCurrent();
    updateBogoWarning();
    renderAll({ animate: false });
  });

  ui.modeInputs.forEach((input) => {
    input.addEventListener("change", () => {
      if (!input.checked) return;
      state.mode = input.value;
      state.count = state.mode === "mountain" ? MOUNTAIN_ITEMS.length : state.mikanCount;
      setDataset(buildDataset());
      syncControls();
    });
  });

  ui.orderInputs.forEach((input) => {
    input.addEventListener("change", () => {
      if (!input.checked) return;
      state.order = input.value;
      stopAndKeepCurrent();
      renderAll({ animate: false });
    });
  });

  ui.sizeSlider.addEventListener("input", () => {
    state.count = Number(ui.sizeSlider.value);
    state.mikanCount = state.count;
    ui.sizeValue.textContent = String(state.count);
    stopAndKeepCurrent();
    setDataset(buildDataset());
    syncControls();
  });

  ui.speedSlider.addEventListener("input", () => {
    state.speed = Number(ui.speedSlider.value);
    ui.speedValue.textContent = String(state.speed);
    updateSliderFill(ui.speedSlider);
  });

  window.addEventListener("resize", () => {
    if (state.algorithm === "heap") {
      renderHeapLinks();
    }
  });

  ui.playbackButton.addEventListener("click", handlePlayback);
  ui.startButton.addEventListener("click", handleStart);
  ui.pauseButton.addEventListener("click", pauseSort);
  ui.shuffleButton.addEventListener("click", handleShuffle);
  ui.resetButton.addEventListener("click", handleReset);
}

// PC版のスライダーで、最小値からつまみまでをオレンジにする。
function updateSliderFill(slider) {
  const ratio = (slider.valueAsNumber - Number(slider.min)) / (Number(slider.max) - Number(slider.min));
  slider.style.setProperty("--slider-fill", ratio * 100 + "%");
}

function syncControls() {
  ui.algorithmSelect.value = state.algorithm;
  ui.orderInputs.forEach((input) => {
    input.checked = input.value === state.order;
  });
  ui.sizeSlider.value = String(state.mikanCount);
  ui.sizeValue.textContent = String(state.mode === "mountain" ? MOUNTAIN_ITEMS.length : state.mikanCount);
  ui.speedSlider.value = String(state.speed);
  ui.speedValue.textContent = String(state.speed);
  updateSliderFill(ui.sizeSlider);
  updateSliderFill(ui.speedSlider);
  ui.sizeField.classList.toggle("hidden", state.mode === "mountain");
  ui.chartNote.textContent = getChartNote();
  updateVisualizationVisibility();
  updateAlgorithmInfo();
  updateBogoWarning();
  updateButtons();
  updateCounters();
}

function updateAlgorithmInfo() {
  const info = ALGORITHM_INFO[state.algorithm];
  ui.algorithmTitle.textContent = info.title;
  ui.algorithmSummary.textContent = info.summary;
  ui.algorithmAverage.innerHTML = info.average;
  ui.algorithmWorst.innerHTML = info.worst;
}

function getChartNote() {
  if (state.algorithm === "bucket") {
    return "上の棒は現在の配列、下の箱は値の範囲ごとに分けたバケットです。";
  }

  if (state.algorithm === "radix") {
    return "上の棒は現在の配列、下の箱は注目している桁の0〜9です。";
  }

  if (state.algorithm === "counting") {
    return "上の棒は現在の配列、下の表は値ごとの個数と出力位置です。";
  }

  if (state.algorithm === "heap") {
    return state.order === "desc"
      ? "棒グラフは配列順、下の木は最小ヒープとしての親子関係を表示します。"
      : "棒グラフは配列順、下の木は最大ヒープとしての親子関係を表示します。";
  }

  if (state.mode === "mountain") {
    return state.order === "desc"
      ? "標高が高い山ほど左へ移動します。"
      : "標高が低い山ほど左へ移動します。";
  }

  return state.order === "desc"
    ? "大きいみかんほど左へ移動します。"
    : "小さいみかんほど左へ移動します。";
}

function updateButtons() {
  // 描画のたびに読み上げが発生しないよう、状態が変わった時だけ更新する。
  if (ui.playbackButton.dataset.status !== state.status) {
    ui.playbackButton.dataset.status = state.status;
    ui.playbackButton.classList.toggle("btn-primary", !state.running);
    ui.playbackButton.classList.toggle("btn-secondary", state.running);
    ui.playbackLabel.textContent = PLAYBACK_LABELS[state.status];
  }
  ui.startButton.textContent = state.paused ? "再開" : "再生";
  ui.pauseButton.disabled = !state.running;
}

function updateCounters() {
  const distributionMode = isDistributionAlgorithm();
  ui.primaryMetricLabel.textContent = distributionMode ? "読み取り回数" : "比較回数";
  ui.secondaryMetricLabel.textContent = distributionMode ? "書き込み回数" : "入れ替え回数";
  ui.compareCount.textContent = String(state.compareCount);
  ui.swapCount.textContent = String(state.swapCount);
  ui.statusText.textContent = SORT_STATUS[state.status];
}

function updateBogoWarning() {
  const count = state.mode === "mountain" ? MOUNTAIN_ITEMS.length : state.count;
  const show = state.algorithm === "bogo" && count > 8;
  ui.bogoWarning.classList.toggle("hidden", !show);
}

function updateVisualizationVisibility() {
  if (!ui.heapPanel || !ui.distributionPanel) return;
  const distributionMode = isDistributionAlgorithm();
  ui.heapPanel.classList.toggle("hidden", state.algorithm !== "heap");
  ui.distributionPanel.classList.toggle("hidden", !distributionMode);
  ui.chartLegend.classList.toggle("hidden", distributionMode);
  ui.chartCard.classList.toggle("is-distribution", distributionMode);
  ui.chartTitle.textContent = distributionMode ? "配列と作業領域" : "並べ替えのようす";
}

function handlePlayback() {
  if (state.running) {
    pauseSort();
    return;
  }

  // 「元の並びに戻す」と区別し、直前の再生を始めたときの並びを使う。
  if (state.status === "done") {
    state.items = cloneItems(state.playbackItems);
  }
  handleStart();
}

function handleStart() {
  if (state.running) {
    return;
  }

  if (state.paused && state.generator) {
    state.running = true;
    state.paused = false;
    state.status = "running";
    updateButtons();
    updateCounters();
    scheduleNextTick(0);
    return;
  }

  state.playbackItems = cloneItems(state.items);
  state.generator = window.SortAlgorithms.createGenerator(
    state.algorithm,
    state.items,
    { order: state.order }
  );
  state.running = true;
  state.paused = false;
  state.status = "running";
  state.compareCount = 0;
  state.swapCount = 0;
  state.activeIndices = new Set();
  state.swapIndices = new Set();
  state.sortedIndices = new Set();
  state.pivotIndex = null;
  state.heapSize = state.algorithm === "heap" ? state.items.length : 0;
  state.showAllLabels = false;
  state.distribution = null;
  renderAll({ animate: false });
  scheduleNextTick(0);
}

function pauseSort() {
  if (!state.running) {
    return;
  }
  clearScheduledWork();
  state.running = false;
  state.paused = true;
  state.status = "paused";
  updateButtons();
  updateCounters();
}

function stopAndKeepCurrent() {
  clearScheduledWork();
  state.generator = null;
  state.running = false;
  state.paused = false;
  state.status = "idle";
  resetCounters();
  state.activeIndices = new Set();
  state.swapIndices = new Set();
  state.sortedIndices = new Set();
  state.pivotIndex = null;
  state.heapSize = 0;
  state.showAllLabels = false;
  state.distribution = null;
  updateButtons();
  updateCounters();
}

function handleShuffle() {
  stopAndKeepCurrent();
  const source = state.mode === "mountain" ? MOUNTAIN_ITEMS : state.items;
  const next = shuffleItems(source);
  setDataset(next);
  syncControls();
}

function handleReset() {
  stopAndKeepCurrent();
  state.items = cloneItems(state.baselineItems);
  renderAll({ animate: false });
}

function finishSort() {
  clearScheduledWork();
  state.generator = null;
  state.running = false;
  state.paused = false;
  state.status = "done";
  state.activeIndices = new Set();
  state.swapIndices = new Set();
  state.sortedIndices = new Set(state.items.map((_, index) => index));
  state.pivotIndex = null;
  state.heapSize = 0;
  state.showAllLabels = state.mode === "mountain";
  if (state.distribution) {
    state.distribution = {
      ...state.distribution,
      title: "並べ替え完了",
      note: state.order === "desc" ? "大きい値から順に並びました。" : "小さい値から順に並びました。",
      passLabel: "完了",
      activeBin: null,
      activeItemIds: [],
      activeValue: null
    };
  }
  updateButtons();
  updateCounters();
  renderAll({ animate: false });
}

function scheduleNextTick(delay) {
  if (!state.running) return;
  if (delay > 0) {
    state.timerId = setTimeout(() => {
      state.timerId = null;
      state.frameId = requestAnimationFrame(processTick);
    }, delay);
    return;
  }
  state.frameId = requestAnimationFrame(processTick);
}

function getSpeedProfile() {
  if (state.speed <= 50) {
    const ratio = (state.speed - 1) / 49;
    return {
      delay: Math.round(500 - (ratio * 470)),
      batch: 1,
      animate: true
    };
  }

  const ratio = (state.speed - 51) / 49;
  return {
    delay: Math.max(8, Math.round(60 - (ratio * 52))),
    batch: Math.round(2 + (ratio * 10)),
    animate: false
  };
}

function processTick() {
  state.frameId = null;
  if (!state.running || !state.generator) {
    return;
  }

  const profile = getSpeedProfile();
  const frameStart = performance.now();
  const maxPerFrame = Math.min(state.algorithm === "bogo" ? 1000 : 240, profile.batch);
  let steps = 0;
  let animateThisFrame = false;

  while (steps < maxPerFrame) {
    const next = state.generator.next();
    if (next.done) {
      finishSort();
      return;
    }

    applyStep(next.value);
    if (next.value.type === "swap" || shouldAnimateOverwrite(next.value)) {
      animateThisFrame = animateThisFrame || profile.animate;
    }
    steps += 1;

    if (profile.delay > 0) {
      break;
    }

    if (performance.now() - frameStart > 12) {
      break;
    }
  }

  renderAll({ animate: animateThisFrame });
  scheduleNextTick(profile.delay);
}

function shouldAnimateOverwrite(step) {
  return step.type === "overwrite" && state.algorithm !== "merge";
}

function applyStep(step) {
  state.activeIndices = new Set();
  state.swapIndices = new Set();

  if (step.type === "compare") {
    state.compareCount += 1;
    step.indices.forEach((index) => state.activeIndices.add(index));
  }

  if (step.type === "swap") {
    state.swapCount += 1;
    step.indices.forEach((index) => {
      state.activeIndices.add(index);
      state.swapIndices.add(index);
    });
  }

  if (step.type === "overwrite") {
    state.swapCount += 1;
    step.indices.forEach((index) => {
      state.activeIndices.add(index);
      state.swapIndices.add(index);
    });
  }

  if (step.type === "sorted") {
    step.indices.forEach((index) => state.sortedIndices.add(index));
    state.activeIndices = new Set();
    state.swapIndices = new Set();
  }

  if (step.type === "pivot") {
    state.pivotIndex = step.index;
  }

  if (step.type === "clearPivot") {
    state.pivotIndex = null;
  }

  if (step.type === "distribution") {
    state.compareCount += step.reads || 0;
    state.swapCount += step.writes || 0;
    state.distribution = step.workspace;
    (step.indices || []).forEach((index) => state.activeIndices.add(index));
    (step.writeIndices || []).forEach((index) => {
      state.activeIndices.add(index);
      state.swapIndices.add(index);
    });
  }

  if (typeof step.heapSize === "number") {
    state.heapSize = step.heapSize;
  }

  updateCounters();
}

function renderAll(options) {
  updateAlgorithmInfo();
  updateButtons();
  updateCounters();
  updateBogoWarning();
  ui.chartNote.textContent = getChartNote();
  updateVisualizationVisibility();
  renderChart(options);
  renderHeapTree();
  renderDistributionPanel();
}

function renderChart({ animate }) {
  const before = new Map();
  if (animate) {
    ui.chartBars.querySelectorAll(".bar-item").forEach((element) => {
      before.set(element.dataset.itemId, element.getBoundingClientRect());
    });
  }

  const maxValue = Math.max(...state.items.map((item) => item.value), 1);
  const showMikanTag = state.mode === "mikan" && state.items.length <= 30 && !isDistributionAlgorithm();
  ui.chartBars.style.gridTemplateColumns = `repeat(${state.items.length}, minmax(0, 1fr))`;
  ui.chartBars.innerHTML = "";

  state.items.forEach((item, index) => {
    const slot = document.createElement("div");
    slot.className = "bar-slot";

    const bar = document.createElement("div");
    bar.className = "bar-item";
    bar.dataset.itemId = item.id;

    if (state.activeIndices.has(index)) bar.classList.add("is-compare");
    if (state.swapIndices.has(index)) bar.classList.add("is-swap");
    if (state.sortedIndices.has(index)) bar.classList.add("is-sorted");
    if (state.pivotIndex === index) bar.classList.add("is-pivot");

    const shape = document.createElement("div");
    shape.className = "bar-shape";
    shape.style.height = `${Math.max((item.value / maxValue) * 100, 6)}%`;

    const value = document.createElement("span");
    value.className = "bar-value";
    value.textContent = state.mode === "mountain" ? String(item.value) : `${item.value}`;
    shape.appendChild(value);
    bar.appendChild(shape);

    const caption = document.createElement("div");
    caption.className = "bar-caption";
    if (state.mode === "mountain") {
      caption.classList.add("is-mountain");
    }

    if (state.mode === "mountain") {
      const label = document.createElement("span");
      label.className = "bar-label";
      label.textContent = item.label;

      const subValue = document.createElement("span");
      subValue.className = "bar-subvalue";
      subValue.textContent = `${item.value}m`;
      label.appendChild(subValue);
      caption.appendChild(label);
    } else if (showMikanTag) {
      const tag = document.createElement("span");
      tag.className = "mikan-tag";
      tag.textContent = "みかん";
      caption.appendChild(tag);
    }

    bar.appendChild(caption);
    slot.appendChild(bar);
    ui.chartBars.appendChild(slot);
  });

  if (!animate) {
    return;
  }

  ui.chartBars.querySelectorAll(".bar-item").forEach((element) => {
    const previous = before.get(element.dataset.itemId);
    if (!previous) return;

    const current = element.getBoundingClientRect();
    const deltaX = previous.left - current.left;
    if (Math.abs(deltaX) < 1) return;

    element.animate(
      [
        { transform: `translateX(${deltaX}px)` },
        { transform: "translateX(0)" }
      ],
      {
        duration: 260,
        easing: "ease"
      }
    );
  });
}

function renderHeapTree() {
  if (!ui.heapTree || !ui.heapPanel || !ui.heapNote) {
    return;
  }

  if (state.algorithm !== "heap") {
    ui.heapTree.innerHTML = "";
    return;
  }

  updateVisualizationVisibility();
  const heapSize = state.status === "done" ? 0 : (state.heapSize || state.items.length);
  ui.heapNote.textContent = heapSize > 0
    ? `ヒープとして扱う範囲は先頭から${heapSize}個です。`
    : "すべての要素が確定済みです。";
  ui.heapTree.innerHTML = "";
  ui.heapTree.classList.toggle("mode-mountain", state.mode === "mountain");

  const levels = Math.ceil(Math.log2(state.items.length + 1));
  for (let level = 0; level < levels; level += 1) {
    const row = document.createElement("div");
    row.className = "heap-level";
    row.style.gridTemplateColumns = `repeat(${2 ** level}, minmax(0, 1fr))`;

    const start = (2 ** level) - 1;
    const end = Math.min((2 ** (level + 1)) - 2, state.items.length - 1);
    for (let index = start; index <= end; index += 1) {
      const item = state.items[index];
      const node = document.createElement("div");
      node.className = "heap-node";
      node.dataset.heapIndex = String(index);
      if (index >= heapSize) node.classList.add("is-outside-heap");
      if (state.activeIndices.has(index)) node.classList.add("is-compare");
      if (state.swapIndices.has(index)) node.classList.add("is-swap");
      if (state.sortedIndices.has(index)) node.classList.add("is-sorted");

      const value = document.createElement("span");
      value.className = "heap-value";
      value.textContent = state.mode === "mountain" ? `${item.value}m` : String(item.value);
      node.appendChild(value);

      if (state.mode === "mountain") {
        const label = document.createElement("span");
        label.className = "heap-label";
        label.textContent = item.label;
        node.appendChild(label);
      }

      row.appendChild(node);
    }
    ui.heapTree.appendChild(row);
  }

  renderHeapLinks();
}

function renderHeapLinks() {
  if (!ui.heapTree || state.algorithm !== "heap") {
    return;
  }

  const previous = ui.heapTree.querySelector(".heap-links");
  if (previous) {
    previous.remove();
  }

  const treeRect = ui.heapTree.getBoundingClientRect();
  const width = ui.heapTree.scrollWidth;
  const height = ui.heapTree.scrollHeight;
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.classList.add("heap-links");
  svg.setAttribute("width", String(width));
  svg.setAttribute("height", String(height));
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  svg.setAttribute("aria-hidden", "true");

  const heapSize = state.status === "done" ? 0 : (state.heapSize || state.items.length);
  for (let parentIndex = 0; parentIndex < state.items.length; parentIndex += 1) {
    [parentIndex * 2 + 1, parentIndex * 2 + 2].forEach((childIndex) => {
      if (childIndex >= state.items.length) {
        return;
      }

      const parent = ui.heapTree.querySelector(`[data-heap-index="${parentIndex}"]`);
      const child = ui.heapTree.querySelector(`[data-heap-index="${childIndex}"]`);
      if (!parent || !child) {
        return;
      }

      const parentRect = parent.getBoundingClientRect();
      const childRect = child.getBoundingClientRect();
      const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
      line.setAttribute("x1", String(parentRect.left - treeRect.left + ui.heapTree.scrollLeft + (parentRect.width / 2)));
      line.setAttribute("y1", String(parentRect.bottom - treeRect.top + ui.heapTree.scrollTop - 2));
      line.setAttribute("x2", String(childRect.left - treeRect.left + ui.heapTree.scrollLeft + (childRect.width / 2)));
      line.setAttribute("y2", String(childRect.top - treeRect.top + ui.heapTree.scrollTop + 2));
      line.classList.add("heap-link");
      if (childIndex >= heapSize) line.classList.add("is-outside-heap");
      if (state.activeIndices.has(parentIndex) && state.activeIndices.has(childIndex)) line.classList.add("is-compare");
      if (state.swapIndices.has(parentIndex) && state.swapIndices.has(childIndex)) line.classList.add("is-swap");
      svg.appendChild(line);
    });
  }

  ui.heapTree.prepend(svg);
}

function getDistributionDefaults() {
  if (state.algorithm === "radix") {
    return {
      type: "radix",
      kicker: "桁ごとの箱",
      title: "1の位から順番に見る",
      note: "再生すると、現在の桁に従って0〜9の箱へ値を配ります。",
      passLabel: "",
      labels: Array.from({ length: 10 }, (_, index) => String(index)),
      bins: Array.from({ length: 10 }, () => []),
      output: [],
      activeBin: null,
      activeItemIds: [],
      digitIndex: 0,
      maxDigits: Math.max(...state.items.map((item) => String(item.value).length), 1)
    };
  }

  if (state.algorithm === "counting") {
    const values = state.items.map((item) => item.value);
    const min = Math.min(...values);
    const max = Math.max(...values);
    return {
      type: "counting",
      kicker: "計数配列",
      title: "値ごとの個数を数える",
      note: `値${min}〜${max}の計数配列を使います。再生すると、値が現れるたびに個数が増えます。`,
      passLabel: `${max - min + 1}マス`,
      counts: [],
      output: [],
      activeValue: null,
      rangeMin: min,
      rangeMax: max
    };
  }

  return {
    type: "bucket",
    kicker: "値の範囲",
    title: "範囲ごとの箱を用意する",
    note: "再生すると、値が対応する範囲のバケットへ移ります。",
    passLabel: "",
    labels: [],
    bins: [],
    output: [],
    activeBin: null,
    activeItemIds: []
  };
}

function createDistributionChip(item, workspace) {
  const chip = document.createElement("span");
  chip.className = "distribution-chip";
  if ((workspace.activeItemIds || []).includes(item.id)) {
    chip.classList.add("is-active");
  }
  chip.setAttribute("aria-label", item.label ? `${item.label} ${item.value}メートル` : String(item.value));

  if (workspace.type !== "radix") {
    chip.textContent = state.mode === "mountain" ? `${item.value}m` : String(item.value);
    return chip;
  }

  const digits = String(item.value).padStart(workspace.maxDigits, "0").split("");
  const focusIndex = digits.length - 1 - workspace.digitIndex;
  digits.forEach((digit, index) => {
    const span = document.createElement("span");
    span.textContent = digit;
    if (index === focusIndex) {
      span.className = "is-digit-focus";
    }
    chip.appendChild(span);
  });
  return chip;
}

function renderDistributionBins(workspace) {
  const grid = document.createElement("div");
  grid.className = `distribution-bins is-${workspace.type}`;

  workspace.labels.forEach((label, index) => {
    const bin = document.createElement("section");
    bin.className = "distribution-bin";
    if (workspace.activeBin === index) {
      bin.classList.add("is-active");
    }

    const heading = document.createElement("h4");
    heading.textContent = label;
    const stack = document.createElement("div");
    stack.className = "distribution-bin-stack";
    (workspace.bins[index] || []).forEach((item) => {
      stack.appendChild(createDistributionChip(item, workspace));
    });
    if (!workspace.bins[index] || workspace.bins[index].length === 0) {
      const empty = document.createElement("span");
      empty.className = "distribution-empty";
      empty.textContent = "空";
      stack.appendChild(empty);
    }
    bin.append(heading, stack);
    grid.appendChild(bin);
  });

  ui.distributionWorkspace.appendChild(grid);
}

function renderCountingWorkspace(workspace) {
  const grid = document.createElement("div");
  grid.className = "counting-grid";
  const visibleCounts = workspace.counts.length
    ? workspace.counts
    : state.items
      .map((item) => item.value)
      .filter((value, index, values) => values.indexOf(value) === index)
      .sort((left, right) => left - right)
      .map((value) => ({ value, count: 0, cumulative: null }));

  visibleCounts.forEach((entry) => {
    const cell = document.createElement("div");
    cell.className = "counting-cell";
    if (entry.value === workspace.activeValue) {
      cell.classList.add("is-active");
    }
    const value = document.createElement("span");
    value.className = "counting-value";
    value.textContent = String(entry.value);
    const count = document.createElement("strong");
    count.textContent = String(entry.count);
    const position = document.createElement("span");
    position.className = "counting-position";
    position.textContent = entry.cumulative === null || entry.cumulative === undefined
      ? "個"
      : `末尾 ${entry.cumulative}`;
    cell.append(value, count, position);
    grid.appendChild(cell);
  });

  ui.distributionWorkspace.appendChild(grid);
}

function renderDistributionOutput(workspace) {
  ui.distributionOutput.innerHTML = "";
  const output = workspace.output || [];
  for (let index = 0; index < state.items.length; index += 1) {
    const slot = document.createElement("span");
    slot.className = "distribution-output-slot";
    const item = output[index];
    if (item) {
      slot.classList.add("is-filled");
      slot.textContent = state.mode === "mountain" ? `${item.value}m` : String(item.value);
      slot.setAttribute("aria-label", item.label ? `${index + 1}番目 ${item.label} ${item.value}メートル` : `${index + 1}番目 ${item.value}`);
    } else {
      slot.textContent = "–";
      slot.setAttribute("aria-label", `${index + 1}番目 空`);
    }
    ui.distributionOutput.appendChild(slot);
  }
}

function renderDistributionPanel() {
  if (!ui.distributionPanel || !isDistributionAlgorithm()) {
    return;
  }

  const workspace = state.distribution || getDistributionDefaults();
  ui.distributionKicker.textContent = workspace.kicker;
  ui.distributionTitle.textContent = workspace.title;
  ui.distributionNote.textContent = workspace.note;
  ui.distributionPass.textContent = workspace.passLabel || "";
  ui.distributionWorkspace.innerHTML = "";

  if (workspace.type === "counting") {
    renderCountingWorkspace(workspace);
  } else if (workspace.labels.length) {
    renderDistributionBins(workspace);
  } else {
    const placeholder = document.createElement("p");
    placeholder.className = "distribution-placeholder";
    placeholder.textContent = "再生するとバケットが表示されます。";
    ui.distributionWorkspace.appendChild(placeholder);
  }

  renderDistributionOutput(workspace);
}

function initPage() {
  cacheDom();
  bindEvents();
  setDataset(buildDataset());
  syncControls();
}

onReady(initPage);
