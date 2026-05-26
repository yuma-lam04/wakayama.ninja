const TREE_SIZES = {
  small: { count: 9, maxDepth: 3 },
  medium: { count: 17, maxDepth: 4 },
  large: { count: 31, maxDepth: 5 },
};

const CITRUS_LABELS = [
  "柑橘",
  "温州",
  "不知火",
  "清見",
  "八朔",
  "甘夏",
  "せとか",
  "はるみ",
  "ポンカン",
  "ネーブル",
  "伊予柑",
  "河内晩柑",
  "はるか",
  "レモン",
  "橙",
  "文旦",
  "香酸",
  "じゃばら",
  "三宝柑",
  "日向夏",
  "カラ",
  "南津海",
  "麗紅",
  "紅まどか",
  "まりひめ",
  "津之輝",
  "津之望",
  "みはや",
  "璃の香",
  "はれひめ",
  "たまみ",
  "西南の光",
];

const LESSONS = {
  search: {
    kicker: "木探索",
    title: "BFS と DFS の枝ぶりを見る",
    summary: "同じ木と同じ目標でも、BFS は浅い層から広がり、DFS は枝を奥へ進みます。",
    boardTitle: "柑橘ツリー",
    boardNote: "目標ノードを見つけるまでの訪問順と待機列を表示します。",
  },
  traversal: {
    kicker: "木の走査",
    title: "行きがけ、通りがけ、帰りがけ",
    summary: "DFS の中でも、ノードを記録するタイミングを変えると並び方が変わります。",
    boardTitle: "走査順の観察",
    boardNote: "目標はありません。木全体を読み切る順番を表示します。",
  },
  expression: {
    kicker: "式木",
    title: "式を木にして、記法の違いを見る",
    summary: "演算子を親、値を葉にすると、走査順が前置・中置・後置記法に対応します。",
    boardTitle: "式木",
    boardNote: "走査した順番で、式の表記が組み上がります。",
  },
  heap: {
    kicker: "ヒープ",
    title: "親子の優先度を保つ木",
    summary: "値を追加しながら、親が子より優先される状態へ交換して整えます。",
    boardTitle: "ヒープ木",
    boardNote: "配列に値を入れ、親子を交換してヒープ条件を保ちます。",
  },
};

const EXPRESSIONS = {
  mikan: {
    root: {
      label: "*",
      children: [
        { label: "+", children: [{ label: "3" }, { label: "5" }] },
        { label: "2" },
      ],
    },
  },
  price: {
    root: {
      label: "+",
      children: [
        {
          label: "/",
          children: [
            { label: "-", children: [{ label: "12" }, { label: "4" }] },
            { label: "2" },
          ],
        },
        { label: "7" },
      ],
    },
  },
  blend: {
    root: {
      label: "+",
      children: [
        { label: "8" },
        {
          label: "*",
          children: [
            { label: "6" },
            { label: "-", children: [{ label: "5" }, { label: "2" }] },
          ],
        },
      ],
    },
  },
};

const HEAP_VALUES = [42, 17, 68, 9, 31, 55, 24, 73, 12, 61];

const state = {
  topic: "search",
  treeSize: "medium",
  algorithm: "bfs",
  targetId: null,
  order: "preorder",
  expression: "mikan",
  heapType: "max",
  speed: 45,
  running: false,
  timerId: null,
  graph: null,
  baseTree: null,
  steps: [],
  stepIndex: 0,
  currentId: null,
  visited: [],
  nextIds: [],
  pathIds: [],
  output: [],
  status: "待機中",
};

const els = {};

function shuffle(values) {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function createNode(id, label, parentId = null, depth = 0) {
  return {
    id,
    label,
    parentId,
    depth,
    children: [],
    x: 50,
    y: 10,
  };
}

function createRandomTree(sizeKey) {
  const config = TREE_SIZES[sizeKey] || TREE_SIZES.medium;
  const labels = shuffle(CITRUS_LABELS.slice(1));
  const nodes = [createNode("n0", CITRUS_LABELS[0])];
  const candidates = ["n0"];

  while (nodes.length < config.count && candidates.length > 0) {
    const parentId = candidates[Math.floor(Math.random() * candidates.length)];
    const parent = nodes.find((node) => node.id === parentId);

    if (!parent || parent.children.length >= 2 || parent.depth >= config.maxDepth) {
      candidates.splice(candidates.indexOf(parentId), 1);
      continue;
    }

    const id = `n${nodes.length}`;
    const node = createNode(id, labels[nodes.length - 1] || `実${nodes.length}`, parent.id, parent.depth + 1);
    parent.children.push(id);
    nodes.push(node);

    if (node.depth < config.maxDepth) {
      candidates.push(id);
    }

    if (parent.children.length >= 2) {
      candidates.splice(candidates.indexOf(parentId), 1);
    }
  }

  return applyLayout(nodes);
}

function expressionToNodes(exprKey) {
  const source = EXPRESSIONS[exprKey] || EXPRESSIONS.mikan;
  const nodes = [];

  function walk(item, parentId = null, depth = 0) {
    const id = `e${nodes.length}`;
    const node = createNode(id, item.label, parentId, depth);
    nodes.push(node);

    (item.children || []).forEach((child) => {
      const childId = walk(child, id, depth + 1);
      node.children.push(childId);
    });

    return id;
  }

  walk(source.root);
  return applyLayout(nodes);
}

function heapToNodes(heap) {
  const nodes = heap.map((value, index) => {
    const parentIndex = index === 0 ? null : Math.floor((index - 1) / 2);
    return createNode(`h${index}`, String(value), parentIndex === null ? null : `h${parentIndex}`, 0);
  });

  nodes.forEach((node, index) => {
    const left = index * 2 + 1;
    const right = index * 2 + 2;
    if (left < nodes.length) node.children.push(`h${left}`);
    if (right < nodes.length) node.children.push(`h${right}`);
  });

  return applyLayout(nodes);
}

function applyLayout(nodes) {
  const nodeMap = new Map(nodes.map((node) => [node.id, node]));
  const root = nodes.find((node) => node.parentId === null) || nodes[0];
  const depths = new Map();
  let leafIndex = 0;

  function assignDepth(id, depth) {
    const node = nodeMap.get(id);
    if (!node) return;
    node.depth = depth;
    depths.set(depth, (depths.get(depth) || 0) + 1);
    node.children.forEach((childId) => assignDepth(childId, depth + 1));
  }

  function assignX(id) {
    const node = nodeMap.get(id);
    if (!node) return 0;

    if (node.children.length === 0) {
      leafIndex += 1;
      node._slot = leafIndex;
      return node._slot;
    }

    const slots = node.children.map((childId) => assignX(childId));
    node._slot = slots.reduce((sum, slot) => sum + slot, 0) / slots.length;
    return node._slot;
  }

  if (root) {
    assignDepth(root.id, 0);
    assignX(root.id);
  }

  const maxDepth = Math.max(1, ...nodes.map((node) => node.depth));
  const slotCount = Math.max(1, leafIndex);

  nodes.forEach((node) => {
    const slot = node._slot || 1;
    node.x = 8 + ((slot - 0.5) / slotCount) * 84;
    node.y = 10 + (node.depth / maxDepth) * 78;
    delete node._slot;
  });

  return {
    nodes,
    nodeMap,
    rootId: root ? root.id : null,
  };
}

function createSearchSteps(graph, algorithm, targetId) {
  const steps = [];
  const waiting = graph.rootId ? [graph.rootId] : [];
  const visited = new Set();
  const parent = new Map();
  let found = false;

  while (waiting.length > 0 && !found) {
    const currentId = algorithm === "bfs" ? waiting.shift() : waiting.pop();
    if (!currentId || visited.has(currentId)) continue;

    visited.add(currentId);
    const node = graph.nodeMap.get(currentId);
    found = currentId === targetId;

    if (node && !found) {
      node.children.forEach((childId) => {
        if (!visited.has(childId)) {
          parent.set(childId, currentId);
          waiting.push(childId);
        }
      });
    }

    steps.push({
      currentId,
      visited: Array.from(visited),
      nextIds: [...waiting],
      pathIds: found ? reconstructPath(parent, currentId) : [],
      output: Array.from(visited),
      done: found,
      status: found ? "発見" : "探索中",
    });
  }

  return steps;
}

function createTraversalSteps(graph, order) {
  const steps = [];
  const visited = new Set();
  const output = [];

  function record(id) {
    output.push(id);
    steps.push({
      currentId: id,
      visited: Array.from(visited),
      nextIds: [],
      pathIds: [...output],
      output: [...output],
      done: false,
      status: "走査中",
    });
  }

  function visit(id) {
    const node = graph.nodeMap.get(id);
    if (!node) return;

    const left = node.children[0];
    const right = node.children[1];
    visited.add(id);
    if (order === "preorder") record(id);
    if (left) visit(left);
    if (order === "inorder") record(id);
    if (right) visit(right);
    if (order === "postorder") record(id);
  }

  if (graph.rootId) visit(graph.rootId);
  if (steps.length > 0) steps[steps.length - 1].done = true;
  return steps;
}

function createExpressionSteps(graph, order) {
  return createTraversalSteps(graph, order).map((step) => ({
    ...step,
    output: step.output.map((id) => graph.nodeMap.get(id)?.label || id),
    pathIds: step.output,
  }));
}

function createHeapSteps(heapType) {
  const heap = [];
  const steps = [];
  const better = heapType === "max"
    ? (child, parent) => child > parent
    : (child, parent) => child < parent;

  HEAP_VALUES.forEach((value) => {
    heap.push(value);
    let index = heap.length - 1;
    let currentGraph = heapToNodes(heap);

    steps.push({
      graph: currentGraph,
      currentId: `h${index}`,
      visited: heap.map((_, i) => `h${i}`),
      nextIds: [],
      pathIds: [`h${index}`],
      output: [...heap],
      done: false,
      status: `${value} を追加`,
    });

    while (index > 0) {
      const parentIndex = Math.floor((index - 1) / 2);
      if (!better(heap[index], heap[parentIndex])) break;

      [heap[index], heap[parentIndex]] = [heap[parentIndex], heap[index]];
      currentGraph = heapToNodes(heap);
      steps.push({
        graph: currentGraph,
        currentId: `h${parentIndex}`,
        visited: heap.map((_, i) => `h${i}`),
        nextIds: [],
        pathIds: [`h${parentIndex}`, `h${index}`],
        output: [...heap],
        done: false,
        status: "親と交換",
      });
      index = parentIndex;
    }
  });

  if (steps.length > 0) steps[steps.length - 1].done = true;
  return steps;
}

function reconstructPath(parent, endId) {
  const path = [endId];
  let current = endId;
  while (parent.has(current)) {
    current = parent.get(current);
    path.unshift(current);
  }
  return path;
}

function ensureTree() {
  if (!state.baseTree || state.topic === "expression" || state.topic === "heap") {
    state.baseTree = createRandomTree(state.treeSize);
  }
}

function buildSteps() {
  stopTimer();
  state.currentId = null;
  state.visited = [];
  state.nextIds = [];
  state.pathIds = [];
  state.output = [];
  state.stepIndex = 0;
  state.status = "待機中";

  if (state.topic === "expression") {
    state.graph = expressionToNodes(state.expression);
    state.steps = createExpressionSteps(state.graph, state.order);
    return;
  }

  if (state.topic === "heap") {
    state.steps = createHeapSteps(state.heapType);
    state.graph = state.steps[0]?.graph || heapToNodes([]);
    return;
  }

  ensureTree();
  state.graph = cloneGraph(state.baseTree);

  if (state.topic === "search") {
    if (!state.targetId || !state.graph.nodeMap.has(state.targetId)) {
      const candidates = state.graph.nodes.filter((node) => node.id !== state.graph.rootId);
      state.targetId = candidates[Math.floor(Math.random() * candidates.length)]?.id || state.graph.rootId;
    }
    state.steps = createSearchSteps(state.graph, state.algorithm, state.targetId);
    return;
  }

  state.steps = createTraversalSteps(state.graph, state.order);
}

function cloneGraph(graph) {
  const nodes = graph.nodes.map((node) => ({
    ...node,
    children: [...node.children],
  }));
  return {
    nodes,
    nodeMap: new Map(nodes.map((node) => [node.id, node])),
    rootId: graph.rootId,
  };
}

function populateTargets() {
  const previous = state.targetId;
  ensureTree();
  els.targetSelect.innerHTML = "";
  state.baseTree.nodes
    .filter((node) => node.id !== state.baseTree.rootId)
    .forEach((node) => {
      const option = document.createElement("option");
      option.value = node.id;
      option.textContent = node.label;
      els.targetSelect.append(option);
    });

  const hasPrevious = previous && state.baseTree.nodeMap.has(previous);
  state.targetId = hasPrevious ? previous : els.targetSelect.value;
  els.targetSelect.value = state.targetId;
}

function applyStep(step) {
  if (!step) return;
  if (step.graph) {
    state.graph = step.graph;
  }
  state.currentId = step.currentId;
  state.visited = step.visited;
  state.nextIds = step.nextIds;
  state.pathIds = step.pathIds;
  state.output = step.output;
  state.status = step.done ? step.status === "発見" ? "発見" : "完了" : step.status;
}

function stepForward() {
  if (state.stepIndex >= state.steps.length) {
    state.status = state.topic === "search" ? "発見" : "完了";
    stopTimer();
    render();
    return;
  }

  const step = state.steps[state.stepIndex];
  applyStep(step);
  state.stepIndex += 1;

  if (step.done || state.stepIndex >= state.steps.length) {
    stopTimer();
  }

  render();
}

function start() {
  if (state.running) {
    stopTimer();
    render();
    return;
  }

  if (state.stepIndex >= state.steps.length) {
    buildSteps();
  }

  state.running = true;
  stepForward();
  state.timerId = window.setInterval(stepForward, getDelay());
  render();
}

function stopTimer() {
  state.running = false;
  if (state.timerId) {
    window.clearInterval(state.timerId);
    state.timerId = null;
  }
}

function getDelay() {
  return 950 - state.speed * 7;
}

function reset(createNewTree = false) {
  stopTimer();
  if (createNewTree) {
    state.baseTree = createRandomTree(state.treeSize);
    state.targetId = null;
    populateTargets();
  }
  buildSteps();
  render();
}

function render() {
  renderLesson();
  renderControls();
  renderBoard();
  renderStatus();
}

function renderLesson() {
  const lesson = LESSONS[state.topic];
  els.lessonKicker.textContent = lesson.kicker;
  els.lessonTitle.textContent = lesson.title;
  els.lessonSummary.textContent = lesson.summary;
  els.boardTitle.textContent = lesson.boardTitle;
  els.boardNote.textContent = lesson.boardNote;
}

function renderControls() {
  const visibility = {
    treeSize: state.topic === "search" || state.topic === "traversal",
    algorithm: state.topic === "search",
    target: state.topic === "search",
    order: state.topic === "traversal" || state.topic === "expression",
    expression: state.topic === "expression",
    heapType: state.topic === "heap",
    speed: true,
  };

  document.querySelectorAll("[data-control]").forEach((control) => {
    const key = control.dataset.control;
    control.classList.toggle("is-hidden-control", !visibility[key]);
  });

  els.generateButton.textContent = state.topic === "heap" ? "ヒープを戻す" : state.topic === "expression" ? "式を戻す" : "木を生成";
  els.startButton.textContent = state.running ? "一時停止" : "開始";
}

function renderBoard() {
  const graph = state.graph || state.baseTree;
  if (!graph) return;

  const nextSet = new Set(state.nextIds);
  const visitedSet = new Set(state.visited);
  const pathSet = new Set(state.pathIds);
  const outputIdToIndex = new Map();

  if (state.topic === "traversal") {
    state.output.forEach((id, index) => outputIdToIndex.set(id, index + 1));
  }

  const edgeMarkup = graph.nodes.flatMap((node) => node.children.map((childId) => {
    const child = graph.nodeMap.get(childId);
    const isPath = pathSet.has(node.id) && pathSet.has(childId);
    return `<line class="tree-edge${isPath ? " is-path" : ""}" x1="${node.x}" y1="${node.y}" x2="${child.x}" y2="${child.y}" />`;
  })).join("");

  const nodeMarkup = graph.nodes.map((node) => {
    const classes = ["tree-node"];
    if (node.id === graph.rootId) classes.push("is-root");
    if (state.topic === "search" && node.id === state.targetId) classes.push("is-target");
    if (nextSet.has(node.id)) classes.push("is-next");
    if (visitedSet.has(node.id)) classes.push("is-visited");
    if (pathSet.has(node.id)) classes.push("is-path");
    if (node.id === state.currentId) classes.push("is-current");
    const badge = outputIdToIndex.has(node.id) ? `<span class="node-badge">${outputIdToIndex.get(node.id)}</span>` : "";
    return `<div class="${classes.join(" ")}" style="--x:${node.x};--y:${node.y}"><span>${node.label}</span>${badge}</div>`;
  }).join("");

  els.treeBoard.innerHTML = `<svg class="tree-edges" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${edgeMarkup}</svg>${nodeMarkup}`;
}

function renderStatus() {
  const graph = state.graph || state.baseTree;
  const labelFor = (id) => graph?.nodeMap.get(id)?.label || id;

  els.statusText.textContent = state.status;
  els.stepCount.textContent = String(state.stepIndex);
  els.queueLabel.textContent = state.topic === "search" ? "待機列" : state.topic === "heap" ? "配列" : "次の候補";

  if (state.topic === "heap") {
    els.queueText.textContent = state.output.length ? state.output.join(", ") : "-";
  } else {
    els.queueText.textContent = state.nextIds.length ? state.nextIds.map(labelFor).join(" → ") : "-";
  }

  els.outputLabel.textContent = state.topic === "expression" ? "表記" : state.topic === "heap" ? "ヒープ配列" : "記録";
  els.outputList.innerHTML = "";
  const items = state.topic === "expression" || state.topic === "heap"
    ? state.output
    : state.output.map(labelFor);

  items.forEach((item) => {
    const li = document.createElement("li");
    li.textContent = String(item);
    els.outputList.append(li);
  });
}

function bindEvents() {
  els.topicSelect.addEventListener("change", () => {
    state.topic = els.topicSelect.value;
    reset(false);
  });

  els.treeSizeSelect.addEventListener("change", () => {
    state.treeSize = els.treeSizeSelect.value;
    reset(true);
  });

  els.algorithmSelect.addEventListener("change", () => {
    state.algorithm = els.algorithmSelect.value;
    reset(false);
  });

  els.targetSelect.addEventListener("change", () => {
    state.targetId = els.targetSelect.value;
    reset(false);
  });

  els.orderSelect.addEventListener("change", () => {
    state.order = els.orderSelect.value;
    reset(false);
  });

  els.expressionSelect.addEventListener("change", () => {
    state.expression = els.expressionSelect.value;
    reset(false);
  });

  els.heapTypeSelect.addEventListener("change", () => {
    state.heapType = els.heapTypeSelect.value;
    reset(false);
  });

  els.speedSlider.addEventListener("input", () => {
    state.speed = Number(els.speedSlider.value);
    els.speedValue.textContent = String(state.speed);
    if (state.running) {
      stopTimer();
      start();
    }
  });

  els.startButton.addEventListener("click", start);
  els.stepButton.addEventListener("click", stepForward);
  els.resetButton.addEventListener("click", () => reset(false));
  els.generateButton.addEventListener("click", () => reset(state.topic === "search" || state.topic === "traversal"));
}

function collectElements() {
  [
    "topicSelect",
    "treeSizeSelect",
    "algorithmSelect",
    "targetSelect",
    "orderSelect",
    "expressionSelect",
    "heapTypeSelect",
    "speedSlider",
    "speedValue",
    "startButton",
    "stepButton",
    "resetButton",
    "generateButton",
    "lessonKicker",
    "lessonTitle",
    "lessonSummary",
    "boardTitle",
    "boardNote",
    "treeBoard",
    "statusText",
    "stepCount",
    "queueLabel",
    "queueText",
    "outputLabel",
    "outputList",
  ].forEach((id) => {
    els[id] = document.getElementById(id);
  });
}

function initPage() {
  collectElements();
  populateTargets();
  buildSteps();
  bindEvents();
  render();
}

onReady(initPage);
