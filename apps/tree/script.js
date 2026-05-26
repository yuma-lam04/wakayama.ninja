const TREE_SIZES = {
  small: { count: 9 },
  medium: { count: 15 },
  large: { count: 23 },
};

const LESSONS = {
  search: {
    kicker: "二分探索木",
    title: "数字を比較して枝を選ぶ",
    summary: "探す値が現在の値より小さければ左、大きければ右へ進みます。整った木だと、全体を見なくても見つけられます。",
    boardTitle: "二分探索木",
    boardNote: "比較しながら、左か右へ進む経路を表示します。",
  },
  traversal: {
    kicker: "木の走査",
    title: "行きがけ、通りがけ、帰りがけ",
    summary: "DFS の中でも、ノードを記録するタイミングを変えると並び方が変わります。通りがけ順では値が小さい順に並びます。",
    boardTitle: "走査順の観察",
    boardNote: "目標はありません。二分木全体を読み切る順番を表示します。",
  },
  expression: {
    kicker: "式木",
    title: "式を木にして、記法の違いを見る",
    summary: "演算子を親、値を葉にすると、走査順が前置・中置・後置記法に対応します。後置記法は逆ポーランド記法にもつながります。",
    boardTitle: "式木",
    boardNote: "プリセットか自分で入力した式を、木として表示します。",
  },
  heap: {
    kicker: "ヒープ",
    title: "親子の優先度を保つ木",
    summary: "値を追加しながら、親が子より優先される状態へ交換して整えます。優先度付きキューの基本形です。",
    boardTitle: "ヒープ木",
    boardNote: "入力した値を順に追加し、親子を交換してヒープ条件を保ちます。",
  },
  avl: {
    kicker: "AVL木",
    title: "高さの差を見て回転する",
    summary: "挿入のたびに左右の高さ差を確認し、差が2以上になった場所を回転して整えます。探索の速さを保つ二分探索木です。",
    boardTitle: "AVL木",
    boardNote: "値を順に挿入し、高さ更新と LL / RR / LR / RL 回転を表示します。",
  },
};

const EXPRESSION_PRESETS = {
  mikan: "(3 + 5) * 2",
  price: "(12 - 4) / 2 + 7",
  blend: "8 + 6 * (5 - 2)",
};

const DEFAULT_HEAP_INPUT = "42, 17, 68, 9, 31, 55, 24, 73, 12, 61";
const DEFAULT_AVL_INPUT = "30, 20, 40, 10, 25, 22, 50, 5, 35";
const OPERATORS = new Set(["+", "-", "*", "/"]);

const state = {
  topic: "search",
  treeSize: "medium",
  targetId: null,
  order: "preorder",
  expression: "mikan",
  expressionInput: EXPRESSION_PRESETS.mikan,
  expressionError: "",
  heapType: "max",
  heapInput: DEFAULT_HEAP_INPUT,
  heapError: "",
  avlInput: DEFAULT_AVL_INPUT,
  avlError: "",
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

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function createNode(id, label, value = null, parentId = null, depth = 0) {
  return {
    id,
    label: String(label),
    value,
    parentId,
    depth,
    children: [],
    x: 50,
    y: 10,
    meta: null,
  };
}

function createBalancedValues(sizeKey) {
  const config = TREE_SIZES[sizeKey] || TREE_SIZES.medium;
  const pool = shuffle(Array.from({ length: 89 }, (_, index) => index + 6));
  return pool.slice(0, config.count).sort((a, b) => a - b);
}

function createBstFromValues(values) {
  const nodes = [];

  function build(slice, parentId = null, depth = 0) {
    if (slice.length === 0) return null;
    const mid = Math.floor(slice.length / 2);
    const value = slice[mid];
    const id = `b${nodes.length}`;
    const node = createNode(id, value, value, parentId, depth);
    nodes.push(node);

    const leftId = build(slice.slice(0, mid), id, depth + 1);
    const rightId = build(slice.slice(mid + 1), id, depth + 1);
    if (leftId) node.children.push(leftId);
    if (rightId) node.children.push(rightId);
    return id;
  }

  build(values);
  return applyLayout(nodes);
}

function createBst(sizeKey) {
  return createBstFromValues(createBalancedValues(sizeKey));
}

function tokenizeExpression(input) {
  const tokens = [];
  let index = 0;

  while (index < input.length) {
    const char = input[index];
    if (/\s/.test(char)) {
      index += 1;
      continue;
    }

    if (/[0-9.]/.test(char)) {
      let value = char;
      index += 1;
      while (index < input.length && /[0-9.]/.test(input[index])) {
        value += input[index];
        index += 1;
      }
      if (!/^\d+(\.\d+)?$/.test(value)) {
        throw new Error("数字の書き方を確認してください。");
      }
      tokens.push({ type: "number", value });
      continue;
    }

    if (OPERATORS.has(char) || char === "(" || char === ")") {
      tokens.push({ type: char, value: char });
      index += 1;
      continue;
    }

    throw new Error("使えるのは数字、+、-、*、/、括弧です。");
  }

  return tokens;
}

function parseExpression(input) {
  const tokens = tokenizeExpression(input);
  let index = 0;

  function peek() {
    return tokens[index];
  }

  function consume(type) {
    const token = tokens[index];
    if (!token || token.type !== type) {
      throw new Error("式の形を確認してください。");
    }
    index += 1;
    return token;
  }

  function parsePrimary() {
    const token = peek();
    if (!token) {
      throw new Error("式が途中で終わっています。");
    }

    if (token.type === "number") {
      index += 1;
      return { label: token.value };
    }

    if (token.type === "-") {
      index += 1;
      return { label: "neg", children: [parsePrimary()] };
    }

    if (token.type === "(") {
      consume("(");
      const expr = parseAddSub();
      consume(")");
      return expr;
    }

    throw new Error("式の形を確認してください。");
  }

  function parseMulDiv() {
    let node = parsePrimary();
    while (peek() && (peek().type === "*" || peek().type === "/")) {
      const operator = tokens[index].value;
      index += 1;
      node = { label: operator, children: [node, parsePrimary()] };
    }
    return node;
  }

  function parseAddSub() {
    let node = parseMulDiv();
    while (peek() && (peek().type === "+" || peek().type === "-")) {
      const operator = tokens[index].value;
      index += 1;
      node = { label: operator, children: [node, parseMulDiv()] };
    }
    return node;
  }

  if (tokens.length === 0) {
    throw new Error("式を入力してください。");
  }

  const ast = parseAddSub();
  if (index !== tokens.length) {
    throw new Error("式の後ろに読めない部分があります。");
  }
  return ast;
}

function astToGraph(ast) {
  const nodes = [];

  function walk(item, parentId = null, depth = 0) {
    const id = `e${nodes.length}`;
    const node = createNode(id, item.label, null, parentId, depth);
    nodes.push(node);

    (item.children || []).forEach((child) => {
      const childId = walk(child, id, depth + 1);
      node.children.push(childId);
    });

    return id;
  }

  walk(ast);
  return applyLayout(nodes);
}

function expressionToGraph() {
  const input = state.expression === "custom"
    ? state.expressionInput
    : EXPRESSION_PRESETS[state.expression];
  return astToGraph(parseExpression(input));
}

function parseNumberList(input) {
  const values = input
    .split(/[\s,，、]+/)
    .map((value) => value.trim())
    .filter(Boolean)
    .map((value) => Number(value));

  if (values.length === 0) {
    throw new Error("値を1つ以上入力してください。");
  }

  if (values.some((value) => !Number.isFinite(value))) {
    throw new Error("数値だけをカンマ区切りで入力してください。");
  }

  return values.slice(0, 24);
}

function heapToNodes(heap) {
  const nodes = heap.map((value, index) => {
    const parentIndex = index === 0 ? null : Math.floor((index - 1) / 2);
    return createNode(`h${index}`, value, value, parentIndex === null ? null : `h${parentIndex}`, 0);
  });

  nodes.forEach((node, index) => {
    const left = index * 2 + 1;
    const right = index * 2 + 2;
    if (left < nodes.length) node.children.push(`h${left}`);
    if (right < nodes.length) node.children.push(`h${right}`);
  });

  return applyLayout(nodes);
}

function avlHeight(node) {
  return node ? node.height : 0;
}

function avlBalance(node) {
  return node ? avlHeight(node.left) - avlHeight(node.right) : 0;
}

function updateAvlNode(node) {
  if (!node) return;
  node.height = Math.max(avlHeight(node.left), avlHeight(node.right)) + 1;
}

function refreshAvlHeights(node) {
  if (!node) return 0;
  node.height = Math.max(refreshAvlHeights(node.left), refreshAvlHeights(node.right)) + 1;
  return node.height;
}

function createAvlNode(value, index) {
  return {
    id: `a${index}`,
    label: String(value),
    value,
    height: 1,
    left: null,
    right: null,
    parent: null,
  };
}

function avlTreeToGraph(root) {
  const nodes = [];

  function walk(item, parentId = null, depth = 0) {
    if (!item) return null;
    const node = createNode(item.id, item.label, item.value, parentId, depth);
    node.meta = {
      height: item.height,
      balance: avlBalance(item),
    };
    nodes.push(node);

    const leftId = walk(item.left, item.id, depth + 1);
    const rightId = walk(item.right, item.id, depth + 1);
    if (leftId) node.children.push(leftId);
    if (rightId) node.children.push(rightId);
    return item.id;
  }

  walk(root);
  return applyLayout(nodes);
}

function replaceAvlChild(parent, oldChild, newChild) {
  if (!parent) return;
  if (parent.left === oldChild) parent.left = newChild;
  if (parent.right === oldChild) parent.right = newChild;
  if (newChild) newChild.parent = parent;
}

function rotateAvlLeft(root, node) {
  const pivot = node.right;
  const moved = pivot.left;
  const parent = node.parent;

  pivot.left = node;
  pivot.parent = parent;
  node.parent = pivot;
  node.right = moved;
  if (moved) moved.parent = node;

  if (parent) {
    replaceAvlChild(parent, node, pivot);
  } else {
    root = pivot;
  }

  updateAvlNode(node);
  updateAvlNode(pivot);
  return root;
}

function rotateAvlRight(root, node) {
  const pivot = node.left;
  const moved = pivot.right;
  const parent = node.parent;

  pivot.right = node;
  pivot.parent = parent;
  node.parent = pivot;
  node.left = moved;
  if (moved) moved.parent = node;

  if (parent) {
    replaceAvlChild(parent, node, pivot);
  } else {
    root = pivot;
  }

  updateAvlNode(node);
  updateAvlNode(pivot);
  return root;
}

function collectAvlPath(node) {
  const ids = [];
  let current = node;
  while (current) {
    ids.unshift(current.id);
    current = current.parent;
  }
  return ids;
}

function createAvlSteps(values) {
  const uniqueValues = new Set(values);
  if (uniqueValues.size !== values.length) {
    throw new Error("AVL木では重複しない値を入力してください。");
  }

  let root = null;
  let nextIndex = 0;
  const steps = [];
  const inserted = [];

  function record(currentNode, pathNodes, status, nextNodes = []) {
    refreshAvlHeights(root);
    const graph = avlTreeToGraph(root);
    const currentId = currentNode?.id || null;
    const pathIds = pathNodes.map((node) => node.id);
    steps.push({
      graph,
      currentId,
      visited: graph.nodes.map((node) => node.id),
      nextIds: nextNodes.map((node) => node.id),
      pathIds,
      output: [...inserted],
      done: false,
      status,
    });
  }

  values.forEach((value) => {
    const node = createAvlNode(value, nextIndex);
    nextIndex += 1;
    inserted.push(value);

    if (!root) {
      root = node;
      record(node, [node], `${value} を根にする`);
      return;
    }

    let cursor = root;
    const path = [];
    while (cursor) {
      path.push(cursor);
      if (value < cursor.value) {
        if (!cursor.left) {
          cursor.left = node;
          node.parent = cursor;
          break;
        }
        cursor = cursor.left;
      } else {
        if (!cursor.right) {
          cursor.right = node;
          node.parent = cursor;
          break;
        }
        cursor = cursor.right;
      }
    }

    const insertionPath = [...path, node];
    record(node, insertionPath, `${value} を挿入`);

    let current = node.parent;
    while (current) {
      updateAvlNode(current);
      const balance = avlBalance(current);
      record(current, collectAvlPath(current), `${current.value} の高さを更新 / BF ${balance}`);

      if (balance > 1 || balance < -1) {
        if (balance > 1 && value < current.left.value) {
          root = rotateAvlRight(root, current);
          record(current.parent, collectAvlPath(current.parent), "LL 型: 右回転", [current]);
        } else if (balance < -1 && value > current.right.value) {
          root = rotateAvlLeft(root, current);
          record(current.parent, collectAvlPath(current.parent), "RR 型: 左回転", [current]);
        } else if (balance > 1 && value > current.left.value) {
          root = rotateAvlLeft(root, current.left);
          record(current.left, collectAvlPath(current.left), "LR 型: 左の子を左回転", [current]);
          root = rotateAvlRight(root, current);
          record(current.parent, collectAvlPath(current.parent), "LR 型: 右回転", [current]);
        } else if (balance < -1 && value < current.right.value) {
          root = rotateAvlRight(root, current.right);
          record(current.right, collectAvlPath(current.right), "RL 型: 右の子を右回転", [current]);
          root = rotateAvlLeft(root, current);
          record(current.parent, collectAvlPath(current.parent), "RL 型: 左回転", [current]);
        }
        break;
      }

      current = current.parent;
    }
  });

  if (steps.length > 0) steps[steps.length - 1].done = true;
  return steps;
}

function applyLayout(nodes) {
  const nodeMap = new Map(nodes.map((node) => [node.id, node]));
  const root = nodes.find((node) => node.parentId === null) || nodes[0];
  let leafIndex = 0;

  function assignDepth(id, depth) {
    const node = nodeMap.get(id);
    if (!node) return;
    node.depth = depth;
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
    node.x = 6 + ((slot - 0.5) / slotCount) * 88;
    node.y = 10 + (node.depth / maxDepth) * 78;
    delete node._slot;
  });

  return {
    nodes,
    nodeMap,
    rootId: root ? root.id : null,
  };
}

function createBstSearchSteps(graph, targetId) {
  const steps = [];
  const visited = [];
  const pathIds = [];
  let currentId = graph.rootId;

  while (currentId) {
    const node = graph.nodeMap.get(currentId);
    if (!node) break;

    visited.push(currentId);
    pathIds.push(currentId);

    const target = graph.nodeMap.get(targetId);
    const nextId = target && target.value < node.value
      ? node.children[0]
      : target && target.value > node.value
        ? node.children[1]
        : null;

    steps.push({
      currentId,
      visited: [...visited],
      nextIds: nextId ? [nextId] : [],
      pathIds: [...pathIds],
      output: [...visited],
      done: currentId === targetId,
      status: currentId === targetId ? "発見" : target && target.value < node.value ? "左へ" : "右へ",
    });

    if (currentId === targetId) break;
    currentId = nextId;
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

function createHeapSteps(heapType, values) {
  const heap = [];
  const steps = [];
  const better = heapType === "max"
    ? (child, parent) => child > parent
    : (child, parent) => child < parent;

  values.forEach((value) => {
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

function ensureTree() {
  if (!state.baseTree || state.topic === "expression" || state.topic === "heap") {
    state.baseTree = createBst(state.treeSize);
  }
}

function populateTargets() {
  const previous = state.targetId;
  ensureTree();
  els.targetSelect.innerHTML = "";

  state.baseTree.nodes
    .slice()
    .sort((a, b) => a.value - b.value)
    .forEach((node) => {
      const option = document.createElement("option");
      option.value = node.id;
      option.textContent = String(node.value);
      els.targetSelect.append(option);
    });

  const hasPrevious = previous && state.baseTree.nodeMap.has(previous);
  state.targetId = hasPrevious ? previous : els.targetSelect.value;
  els.targetSelect.value = state.targetId;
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
  state.expressionError = "";
  state.heapError = "";
  state.avlError = "";

  if (state.topic === "expression") {
    try {
      state.graph = expressionToGraph();
      state.steps = createExpressionSteps(state.graph, state.order);
    } catch (error) {
      state.expressionError = error.message;
      state.graph = astToGraph({ label: "?" });
      state.steps = [];
      state.status = "式エラー";
    }
    return;
  }

  if (state.topic === "heap") {
    try {
      const values = parseNumberList(state.heapInput);
      state.steps = createHeapSteps(state.heapType, values);
      state.graph = state.steps[0]?.graph || heapToNodes([]);
    } catch (error) {
      state.heapError = error.message;
      state.graph = heapToNodes([]);
      state.steps = [];
      state.status = "入力エラー";
    }
    return;
  }

  if (state.topic === "avl") {
    try {
      const values = parseNumberList(state.avlInput);
      state.steps = createAvlSteps(values);
      state.graph = state.steps[0]?.graph || avlTreeToGraph(null);
    } catch (error) {
      state.avlError = error.message;
      state.graph = avlTreeToGraph(null);
      state.steps = [];
      state.status = "入力エラー";
    }
    return;
  }

  ensureTree();
  state.graph = cloneGraph(state.baseTree);

  if (state.topic === "search") {
    if (!state.targetId || !state.graph.nodeMap.has(state.targetId)) {
      state.targetId = els.targetSelect.value || state.graph.rootId;
    }
    state.steps = createBstSearchSteps(state.graph, state.targetId);
    return;
  }

  state.steps = createTraversalSteps(state.graph, state.order);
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
  state.status = step.done ? (step.status === "発見" || state.topic === "avl" ? step.status : "完了") : step.status;
}

function stepForward() {
  if (state.stepIndex >= state.steps.length) {
    state.status = state.topic === "search" ? "発見" : state.status.includes("エラー") ? state.status : "完了";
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

  if (state.steps.length === 0) {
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
    state.baseTree = createBst(state.treeSize);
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
    target: state.topic === "search",
    order: state.topic === "traversal" || state.topic === "expression",
    expression: state.topic === "expression",
    expressionInput: state.topic === "expression" && state.expression === "custom",
    expressionTools: state.topic === "expression" && state.expression === "custom",
    heapType: state.topic === "heap",
    heapInput: state.topic === "heap" || state.topic === "avl",
    speed: true,
  };

  document.querySelectorAll("[data-control]").forEach((control) => {
    const key = control.dataset.control;
    control.classList.toggle("is-hidden-control", !visibility[key]);
  });

  els.generateButton.textContent = state.topic === "heap" ? "ヒープを戻す" : state.topic === "expression" ? "式を反映" : "木を生成";
  els.heapInput.previousElementSibling.textContent = state.topic === "avl" ? "挿入する値" : "追加する値";
  els.startButton.textContent = state.running ? "一時停止" : "開始";
  els.notationInfoButton.classList.toggle("hidden", state.topic !== "expression");
  els.controlPanel.classList.toggle("is-expression-custom", state.topic === "expression" && state.expression === "custom");
}

function renderBoard() {
  const graph = state.graph || state.baseTree;
  if (!graph) {
    els.treeBoard.innerHTML = "";
    return;
  }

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
    const meta = state.topic === "avl" && node.meta
      ? `<span class="node-meta">h${node.meta.height} / bf${node.meta.balance}</span>`
      : "";
    const badge = outputIdToIndex.has(node.id) ? `<span class="node-badge">${outputIdToIndex.get(node.id)}</span>` : "";
    return `<div class="${classes.join(" ")}" style="--x:${node.x};--y:${node.y}"><span>${escapeHtml(node.label)}</span>${meta}${badge}</div>`;
  }).join("");

  els.treeBoard.innerHTML = `<svg class="tree-edges" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${edgeMarkup}</svg>${nodeMarkup}`;
}

function renderStatus() {
  const graph = state.graph || state.baseTree;
  const labelFor = (id) => graph?.nodeMap.get(id)?.label || id;

  els.statusText.textContent = state.status;
  els.stepCount.textContent = String(state.stepIndex);
  els.queueLabel.textContent = state.topic === "search" ? "次の比較" : state.topic === "heap" ? "配列" : "次の候補";

  if (state.expressionError) {
    els.queueText.textContent = state.expressionError;
  } else if (state.heapError) {
    els.queueText.textContent = state.heapError;
  } else if (state.avlError) {
    els.queueText.textContent = state.avlError;
  } else if (state.topic === "heap") {
    els.queueText.textContent = state.output.length ? state.output.join(", ") : "-";
  } else if (state.topic === "avl") {
    els.queueText.textContent = state.nextIds.length ? state.nextIds.map(labelFor).join(" → ") : "-";
  } else {
    els.queueText.textContent = state.nextIds.length ? state.nextIds.map(labelFor).join(" → ") : "-";
  }

  els.outputLabel.textContent = state.topic === "expression" ? "表記" : state.topic === "heap" ? "ヒープ配列" : state.topic === "avl" ? "挿入済み" : "記録";
  els.outputList.innerHTML = "";
  const items = state.topic === "expression" || state.topic === "heap" || state.topic === "avl"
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
    if (state.topic === "avl") {
      els.heapInput.value = state.avlInput;
    } else if (state.topic === "heap") {
      els.heapInput.value = state.heapInput;
    }
    reset(false);
  });

  els.treeSizeSelect.addEventListener("change", () => {
    state.treeSize = els.treeSizeSelect.value;
    reset(true);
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
    if (state.expression !== "custom") {
      state.expressionInput = EXPRESSION_PRESETS[state.expression];
      els.expressionInput.value = state.expressionInput;
    }
    reset(false);
  });

  els.expressionInput.addEventListener("input", () => {
    state.expressionInput = els.expressionInput.value;
    if (state.expression === "custom") {
      reset(false);
    }
  });

  document.querySelectorAll("[data-insert], [data-action]").forEach((button) => {
    button.addEventListener("click", () => {
      if (state.expression !== "custom") {
        state.expression = "custom";
        els.expressionSelect.value = "custom";
      }
      updateExpressionInput(button.dataset.insert || "", button.dataset.action || "");
    });
  });

  els.heapTypeSelect.addEventListener("change", () => {
    state.heapType = els.heapTypeSelect.value;
    reset(false);
  });

  els.heapInput.addEventListener("input", () => {
    if (state.topic === "avl") {
      state.avlInput = els.heapInput.value;
    } else {
      state.heapInput = els.heapInput.value;
    }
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
  els.notationInfoButton.addEventListener("click", openInfoModal);
  els.infoModalClose.addEventListener("click", closeInfoModal);
  els.infoModalBackdrop.addEventListener("click", closeInfoModal);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !els.infoModal.classList.contains("hidden")) {
      closeInfoModal();
    }
  });
}

function updateExpressionInput(insertText, action) {
  const input = els.expressionInput;
  const start = input.selectionStart ?? input.value.length;
  const end = input.selectionEnd ?? input.value.length;

  if (action === "clear") {
    input.value = "";
    input.focus();
  } else if (action === "backspace") {
    if (start !== end) {
      input.value = input.value.slice(0, start) + input.value.slice(end);
      input.setSelectionRange(start, start);
    } else if (start > 0) {
      input.value = input.value.slice(0, start - 1) + input.value.slice(end);
      input.setSelectionRange(start - 1, start - 1);
    }
    input.focus();
  } else if (insertText) {
    const padded = OPERATORS.has(insertText) ? ` ${insertText} ` : insertText;
    input.value = input.value.slice(0, start) + padded + input.value.slice(end);
    const cursor = start + padded.length;
    input.setSelectionRange(cursor, cursor);
    input.focus();
  }

  state.expressionInput = input.value;
  reset(false);
}

function openInfoModal() {
  els.infoModal.classList.remove("hidden");
}

function closeInfoModal() {
  els.infoModal.classList.add("hidden");
}

function collectElements() {
  [
    "topicSelect",
    "controlPanel",
    "treeSizeSelect",
    "targetSelect",
    "orderSelect",
    "expressionSelect",
    "expressionInput",
    "heapTypeSelect",
    "heapInput",
    "speedSlider",
    "speedValue",
    "startButton",
    "stepButton",
    "resetButton",
    "generateButton",
    "notationInfoButton",
    "infoModal",
    "infoModalBackdrop",
    "infoModalClose",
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
