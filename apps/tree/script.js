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
  trie: {
    kicker: "トライ木",
    title: "文字を枝として共有する",
    summary: "単語を1文字ずつたどる木です。同じ接頭辞を持つ単語は途中まで同じ道を共有し、単語の終わりだけに印を付けます。",
    boardTitle: "トライ木",
    boardNote: "単語を挿入する様子、または検索で文字ごとに枝をたどる様子を表示します。",
  },
  bplus: {
    kicker: "B+木",
    title: "少ない段数で大量の値を探す",
    summary: "1つの箱に複数のキーを持ち、葉ノードに実データを並べます。箱がいっぱいになったら分割し、親へ境界キーを上げます。",
    boardTitle: "B+木",
    boardNote: "次数4のB+木で、値の挿入、葉の分割、親へのキー昇格、葉リンクを表示します。",
  },
  huffman: {
    kicker: "ハフマン木",
    title: "よく出る文字ほど短い符号にする",
    summary: "文字の出現回数を数え、回数が少ない2つを順に結合します。完成した木の左を0、右を1として、文字ごとのビット列を作ります。",
    boardTitle: "ハフマン木",
    boardNote: "頻度表から優先度キューを作り、最小頻度の2つを結合して符号表を作ります。",
  },
};

const EXPRESSION_PRESETS = {
  mikan: "(3 + 5) * 2",
  price: "(12 - 4) / 2 + 7",
  blend: "8 + 6 * (5 - 2)",
};

const DEFAULT_HEAP_INPUT = "42, 17, 68, 9, 31, 55, 24, 73, 12, 61";
const DEFAULT_AVL_INPUT = "30, 20, 40, 10, 25, 22, 50, 5, 35";
const DEFAULT_TRIE_WORDS = "mikan, miko, minabe, ume, umeda";
const DEFAULT_BPLUS_INPUT = "10, 20, 5, 6, 12, 30, 7, 17, 25, 40";
const DEFAULT_HUFFMAN_INPUT = "wakayama mikan";
const BPLUS_MAX_KEYS = 3;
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
  trieMode: "insert",
  trieWordsInput: DEFAULT_TRIE_WORDS,
  trieSearchInput: "mikan",
  trieError: "",
  bplusMode: "insert",
  bplusInput: DEFAULT_BPLUS_INPUT,
  bplusSearchInput: "17",
  bplusError: "",
  huffmanInput: DEFAULT_HUFFMAN_INPUT,
  huffmanError: "",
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
  lastRenderPositions: new Map(),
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
    edgeLabel: "",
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

function parseWordList(input) {
  const words = input
    .split(/[\s,，、]+/)
    .map((word) => word.trim().toLowerCase())
    .filter(Boolean);

  if (!words.length) {
    throw new Error("単語を1つ以上入力してください。");
  }

  if (words.some((word) => !/^[a-z]+$/.test(word))) {
    throw new Error("今は英小文字の単語だけを入力できます。");
  }

  return Array.from(new Set(words)).slice(0, 12);
}

function parseHuffmanText(input) {
  const text = input.trim();
  if (!text.length) {
    throw new Error("文字列を1文字以上入力してください。");
  }

  return Array.from(text).slice(0, 40).join("");
}

function displayHuffmanChar(char) {
  return char === " " ? "空白" : char;
}

function shortHuffmanChar(char) {
  return char === " " ? "sp" : char;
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

function applyTrieLayout(nodes) {
  const nodeMap = new Map(nodes.map((node) => [node.id, node]));
  const root = nodes.find((node) => node.parentId === null) || nodes[0];
  let leafIndex = 0;

  function assignDepth(id, depth) {
    const node = nodeMap.get(id);
    if (!node) return;
    node.depth = depth;
    node.children.forEach((childId) => assignDepth(childId, depth + 1));
  }

  function assignY(id) {
    const node = nodeMap.get(id);
    if (!node) return 0;

    if (!node.children.length) {
      leafIndex += 1;
      node._slot = leafIndex;
      return node._slot;
    }

    const slots = node.children.map((childId) => assignY(childId));
    node._slot = slots.reduce((sum, slot) => sum + slot, 0) / slots.length;
    return node._slot;
  }

  if (root) {
    assignDepth(root.id, 0);
    assignY(root.id);
  }

  const maxDepth = Math.max(1, ...nodes.map((node) => node.depth));
  const slotCount = Math.max(1, leafIndex);

  nodes.forEach((node) => {
    const slot = node._slot || 1;
    node.x = 5 + (node.depth / maxDepth) * 90;
    node.y = 15 + ((slot - 0.5) / slotCount) * 70;
    delete node._slot;
  });

  return {
    nodes,
    nodeMap,
    rootId: root ? root.id : null,
  };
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

function createTrieNode(id, label = "root", edgeLabel = "") {
  return {
    id,
    label,
    edgeLabel,
    children: new Map(),
    isWord: false,
    word: "",
    parent: null,
  };
}

function trieToGraph(root) {
  const nodes = [];

  function walk(item, parentId = null, depth = 0) {
    const label = item.label === "root" ? "root" : item.label;
    const node = createNode(item.id, label, null, parentId, depth);
    node.edgeLabel = item.edgeLabel;
    node.meta = {
      isWord: item.isWord,
      word: item.word,
    };
    nodes.push(node);

    Array.from(item.children.values()).forEach((child) => {
      const childId = walk(child, item.id, depth + 1);
      node.children.push(childId);
    });

    return item.id;
  }

  walk(root);
  return applyTrieLayout(nodes);
}

function addWordToTrie(root, word, idRef) {
  let current = root;
  for (const char of word) {
    if (!current.children.has(char)) {
      const child = createTrieNode(`t${idRef.value}`, char, char);
      idRef.value += 1;
      child.parent = current;
      current.children.set(char, child);
    }
    current = current.children.get(char);
  }
  current.isWord = true;
  current.word = word;
}

function collectTriePath(node) {
  const ids = [];
  let current = node;
  while (current) {
    ids.unshift(current.id);
    current = current.parent;
  }
  return ids;
}

function createTrieInsertSteps(words) {
  const root = createTrieNode("t0");
  const idRef = { value: 1 };
  const steps = [];
  const inserted = [];

  function record(current, status, next = null) {
    const pathIds = collectTriePath(current);
    steps.push({
      graph: trieToGraph(root),
      currentId: current.id,
      visited: pathIds,
      nextIds: next ? [next.id] : [],
      pathIds,
      output: [...inserted],
      done: false,
      status,
    });
  }

  record(root, "root から開始");

  words.forEach((word) => {
    let current = root;
    record(current, `${word} を挿入`);
    for (const char of word) {
      let next = current.children.get(char);
      if (!next) {
        next = createTrieNode(`t${idRef.value}`, char, char);
        idRef.value += 1;
        next.parent = current;
        current.children.set(char, next);
        record(next, `${char} の枝を作る`);
      } else {
        record(next, `${char} の枝へ進む`);
      }
      current = next;
    }
    current.isWord = true;
    current.word = word;
    inserted.push(word);
    record(current, `${word} の終端に印を付ける`);
  });

  if (steps.length > 0) steps[steps.length - 1].done = true;
  return steps;
}

function createTrieSearchSteps(words, query) {
  const root = createTrieNode("t0");
  const idRef = { value: 1 };
  words.forEach((word) => addWordToTrie(root, word, idRef));

  const steps = [];
  let current = root;
  const output = [];

  function record(node, status, next = null, done = false) {
    const pathIds = collectTriePath(node);
    steps.push({
      graph: trieToGraph(root),
      currentId: node.id,
      visited: pathIds,
      nextIds: next ? [next.id] : [],
      pathIds,
      output: [...output],
      done,
      status,
    });
  }

  record(root, `${query} を検索`);
  for (const char of query) {
    const next = current.children.get(char);
    output.push(char);
    if (!next) {
      record(current, `${char} の枝がないため見つかりません`, null, true);
      return steps;
    }
    record(next, `${char} の枝へ進む`);
    current = next;
  }

  record(current, current.isWord ? `${query} を単語として発見` : `${query} は途中の文字列です`, null, true);
  return steps;
}

function createBplusNode(id, isLeaf = true) {
  return {
    id,
    isLeaf,
    keys: [],
    children: [],
    parent: null,
    next: null,
  };
}

function cloneBplusNodeForGraph(item, parentId = null, depth = 0) {
  const label = item.keys.length ? item.keys.join(" | ") : "root";
  const node = createNode(item.id, label, null, parentId, depth);
  node.meta = {
    bplus: true,
    keys: [...item.keys],
    isLeaf: item.isLeaf,
    nextId: item.next?.id || null,
  };
  return node;
}

function bplusToGraph(root) {
  const nodes = [];

  function walk(item, parentId = null, depth = 0) {
    const node = cloneBplusNodeForGraph(item, parentId, depth);
    nodes.push(node);
    item.children.forEach((child) => {
      const childId = walk(child, item.id, depth + 1);
      node.children.push(childId);
    });
    return item.id;
  }

  walk(root);
  return applyBplusLayout(nodes);
}

function applyBplusLayout(nodes) {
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
    if (!node.children.length) {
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
    node.y = 12 + (node.depth / maxDepth) * 68;
    delete node._slot;
  });

  return {
    nodes,
    nodeMap,
    rootId: root ? root.id : null,
  };
}

function findBplusLeaf(root, value, path = []) {
  let current = root;
  while (!current.isLeaf) {
    path.push(current);
    let index = 0;
    while (index < current.keys.length && value >= current.keys[index]) {
      index += 1;
    }
    current = current.children[index];
  }
  path.push(current);
  return current;
}

function insertSortedKey(keys, value) {
  const next = [...keys, value].sort((a, b) => a - b);
  keys.splice(0, keys.length, ...next);
}

function createBplusSteps(values, mode = "insert", query = null) {
  const uniqueValues = Array.from(new Set(values)).slice(0, 18);
  let nextId = 1;
  let root = createBplusNode("bp0", true);
  const steps = [];
  const inserted = [];

  function newNode(isLeaf) {
    const node = createBplusNode(`bp${nextId}`, isLeaf);
    nextId += 1;
    return node;
  }

  function record(current, status, pathNodes = [], nextNodes = [], output = inserted, done = false) {
    steps.push({
      graph: bplusToGraph(root),
      currentId: current?.id || root.id,
      visited: pathNodes.map((node) => node.id),
      nextIds: nextNodes.map((node) => node.id),
      pathIds: pathNodes.map((node) => node.id),
      output: [...output],
      done,
      status,
    });
  }

  function insertIntoParent(left, key, right) {
    const parent = left.parent;
    if (!parent) {
      const newRoot = newNode(false);
      newRoot.keys = [key];
      newRoot.children = [left, right];
      left.parent = newRoot;
      right.parent = newRoot;
      root = newRoot;
      record(newRoot, `${key} を新しい根へ上げる`, [newRoot], [left, right]);
      return;
    }

    const leftIndex = parent.children.indexOf(left);
    parent.keys.splice(leftIndex, 0, key);
    parent.children.splice(leftIndex + 1, 0, right);
    right.parent = parent;
    record(parent, `${key} を親ノードへ上げる`, [parent], [right]);

    if (parent.keys.length > BPLUS_MAX_KEYS) {
      splitInternal(parent);
    }
  }

  function splitLeaf(leaf) {
    const right = newNode(true);
    const splitIndex = Math.ceil(leaf.keys.length / 2);
    right.keys = leaf.keys.splice(splitIndex);
    right.next = leaf.next;
    leaf.next = right;
    right.parent = leaf.parent;
    const promoted = right.keys[0];
    record(leaf, `葉を分割し、${promoted} を親へ渡す`, [leaf, right], [right]);
    insertIntoParent(leaf, promoted, right);
  }

  function splitInternal(node) {
    const right = newNode(false);
    const middleIndex = Math.floor(node.keys.length / 2);
    const promoted = node.keys[middleIndex];
    right.keys = node.keys.splice(middleIndex + 1);
    node.keys.splice(middleIndex);
    right.children = node.children.splice(middleIndex + 1);
    right.children.forEach((child) => {
      child.parent = right;
    });
    right.parent = node.parent;
    record(node, `内部ノードを分割し、${promoted} をさらに上げる`, [node, right], [right]);
    insertIntoParent(node, promoted, right);
  }

  uniqueValues.forEach((value) => {
    const path = [];
    const leaf = findBplusLeaf(root, value, path);
    record(leaf, `${value} を入れる葉を探す`, path);
    insertSortedKey(leaf.keys, value);
    inserted.push(value);
    record(leaf, `${value} を葉に挿入して整列`, path);
    if (leaf.keys.length > BPLUS_MAX_KEYS) {
      splitLeaf(leaf);
    }
  });

  if (mode === "search") {
    steps.splice(0, steps.length);
    const output = [];
    const path = [];
    const leaf = findBplusLeaf(root, query, path);
    record(root, `${query} を検索`, [], [], output);
    path.forEach((node) => {
      record(node, `${query} の範囲を確認`, path.slice(0, path.indexOf(node) + 1), [], output);
    });
    output.push(query);
    record(leaf, leaf.keys.includes(query) ? `${query} を葉で発見` : `${query} は葉にありません`, path, [], output, true);
    return steps;
  }

  if (steps.length > 0) steps[steps.length - 1].done = true;
  return steps;
}

function createHuffmanNode(id, label, frequency, char = null, left = null, right = null) {
  return {
    id,
    label,
    frequency,
    char,
    left,
    right,
    parent: null,
    edgeLabel: "",
  };
}

function sortHuffmanQueue(queue) {
  queue.sort((a, b) => a.frequency - b.frequency || a.label.localeCompare(b.label, "ja") || a.id.localeCompare(b.id));
}

function huffmanToGraph(root, queue = [], selected = []) {
  const nodes = [];
  const queueIds = new Set(queue.map((node) => node.id));
  const visited = new Set();
  const roots = queue.length > 1
    ? [...queue, ...selected]
    : root
      ? [root]
      : [...queue, ...selected];

  function walk(item, parentId = null, depth = 0) {
    if (visited.has(item.id)) return item.id;
    visited.add(item.id);
    const isLeaf = !item.left && !item.right;
    const label = isLeaf
      ? `${shortHuffmanChar(item.char)}:${item.frequency}`
      : String(item.frequency);
    const node = createNode(item.id, label, null, parentId, depth);
    node.edgeLabel = item.edgeLabel;
    node.meta = {
      huffman: true,
      isLeaf,
      char: item.char,
      frequency: item.frequency,
      inQueue: queueIds.has(item.id),
    };
    nodes.push(node);

    [item.left, item.right].filter(Boolean).forEach((child) => {
      const childId = walk(child, item.id, depth + 1);
      node.children.push(childId);
    });

    return item.id;
  }

  if (!root) {
    roots.forEach((item) => walk(item));
    return applyHuffmanLayout(nodes);
  }

  roots.forEach((item) => walk(item));
  return applyHuffmanLayout(nodes);
}

function applyHuffmanLayout(nodes) {
  const nodeMap = new Map(nodes.map((node) => [node.id, node]));
  const roots = nodes.filter((node) => node.parentId === null);
  let slot = 0;

  function assign(id, depth) {
    const node = nodeMap.get(id);
    if (!node) return 0;
    node.depth = depth;
    if (!node.children.length) {
      slot += 1;
      node._slot = slot;
      return node._slot;
    }
    const childSlots = node.children.map((childId) => assign(childId, depth + 1));
    node._slot = childSlots.reduce((sum, childSlot) => sum + childSlot, 0) / childSlots.length;
    return node._slot;
  }

  roots.forEach((node) => assign(node.id, 0));

  const maxDepth = Math.max(1, ...nodes.map((node) => node.depth));
  const slotCount = Math.max(1, slot);
  nodes.forEach((node) => {
    const nodeSlot = node._slot || 1;
    node.x = 5 + (node.depth / maxDepth) * 90;
    node.y = 8 + ((nodeSlot - 0.5) / slotCount) * 84;
    delete node._slot;
  });

  return {
    nodes,
    nodeMap,
    rootId: roots.length === 1 ? roots[0].id : null,
  };
}

function collectHuffmanCodes(root) {
  const codes = [];

  function walk(node, bits) {
    if (!node.left && !node.right) {
      codes.push({
        char: node.char,
        frequency: node.frequency,
        code: bits || "0",
      });
      return;
    }
    if (node.left) walk(node.left, `${bits}0`);
    if (node.right) walk(node.right, `${bits}1`);
  }

  if (root) walk(root, "");
  return codes.sort((a, b) => b.frequency - a.frequency || displayHuffmanChar(a.char).localeCompare(displayHuffmanChar(b.char), "ja"));
}

function formatHuffmanOutput(codes) {
  return codes.map((item) => `${displayHuffmanChar(item.char)}: ${item.code}`);
}

function createHuffmanSteps(text) {
  const frequencies = new Map();
  Array.from(text).forEach((char) => {
    frequencies.set(char, (frequencies.get(char) || 0) + 1);
  });

  let nextId = 0;
  const queue = Array.from(frequencies.entries()).map(([char, frequency]) => {
    const node = createHuffmanNode(`hf${nextId}`, displayHuffmanChar(char), frequency, char);
    nextId += 1;
    return node;
  });
  sortHuffmanQueue(queue);

  const steps = [];
  const initialOutput = queue
    .slice()
    .sort((a, b) => b.frequency - a.frequency || a.label.localeCompare(b.label, "ja"))
    .map((node) => `${node.label}: ${node.frequency}`);
  let root = queue[0] || null;

  function queueLabels() {
    return queue.map((node) => `${node.label}:${node.frequency}`);
  }

  function record(current, status, selected = [], output = initialOutput, done = false) {
    steps.push({
      graph: huffmanToGraph(root, queue, selected),
      currentId: current?.id || root?.id || null,
      visited: selected.map((node) => node.id),
      nextIds: queue.map((node) => node.id),
      pathIds: selected.map((node) => node.id),
      output: [...output],
      done,
      status,
      queue: queueLabels(),
    });
  }

  record(root, "文字の頻度を数える");

  if (queue.length === 1) {
    const codes = collectHuffmanCodes(root);
    record(root, "1種類だけなので 0 を割り当てる", [root], formatHuffmanOutput(codes), true);
    return steps;
  }

  while (queue.length > 1) {
    sortHuffmanQueue(queue);
    const left = queue.shift();
    const right = queue.shift();
    record(left, `最小の2つ ${left.label}:${left.frequency} と ${right.label}:${right.frequency} を選ぶ`, [left, right]);

    const parent = createHuffmanNode(`hf${nextId}`, `${left.label}+${right.label}`, left.frequency + right.frequency, null, left, right);
    nextId += 1;
    left.parent = parent;
    right.parent = parent;
    left.edgeLabel = "0";
    right.edgeLabel = "1";
    root = parent;
    queue.push(parent);
    sortHuffmanQueue(queue);
    record(parent, `${left.frequency} + ${right.frequency} = ${parent.frequency} の親を作る`, [left, right, parent]);
  }

  root = queue[0];
  const codes = collectHuffmanCodes(root);
  const encodedLength = Array.from(text).reduce((sum, char) => {
    const code = codes.find((item) => item.char === char)?.code || "";
    return sum + code.length;
  }, 0);
  record(root, `符号表が完成。合計 ${encodedLength} bit`, [root], formatHuffmanOutput(codes), true);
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
  state.trieError = "";
  state.bplusError = "";
  state.huffmanError = "";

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

  if (state.topic === "trie") {
    try {
      const words = parseWordList(state.trieWordsInput);
      const query = state.trieSearchInput.trim().toLowerCase();
      if (state.trieMode === "search" && !/^[a-z]+$/.test(query)) {
        throw new Error("探す単語は英小文字で入力してください。");
      }
      state.steps = state.trieMode === "search"
        ? createTrieSearchSteps(words, query)
        : createTrieInsertSteps(words);
      state.graph = state.steps[0]?.graph || trieToGraph(createTrieNode("t0"));
    } catch (error) {
      state.trieError = error.message;
      state.graph = trieToGraph(createTrieNode("t0"));
      state.steps = [];
      state.status = "入力エラー";
    }
    return;
  }

  if (state.topic === "bplus") {
    try {
      const values = parseNumberList(state.bplusInput);
      const query = Number(state.bplusSearchInput);
      if (state.bplusMode === "search" && !Number.isFinite(query)) {
        throw new Error("探す値は数値で入力してください。");
      }
      state.steps = createBplusSteps(values, state.bplusMode, query);
      state.graph = state.steps[0]?.graph || bplusToGraph(createBplusNode("bp0", true));
    } catch (error) {
      state.bplusError = error.message;
      state.graph = bplusToGraph(createBplusNode("bp0", true));
      state.steps = [];
      state.status = "入力エラー";
    }
    return;
  }

  if (state.topic === "huffman") {
    try {
      const text = parseHuffmanText(state.huffmanInput);
      state.steps = createHuffmanSteps(text);
      state.graph = state.steps[0]?.graph || huffmanToGraph(null, []);
    } catch (error) {
      state.huffmanError = error.message;
      state.graph = huffmanToGraph(null, []);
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
  state.status = step.done ? (step.status === "発見" || state.topic === "avl" || state.topic === "trie" || state.topic === "bplus" || state.topic === "huffman" ? step.status : "完了") : step.status;
}

function stepForward() {
  if (state.stepIndex >= state.steps.length) {
    state.status = state.topic === "search"
      ? "発見"
      : state.status.includes("エラー") || state.topic === "avl" || state.topic === "trie" || state.topic === "bplus" || state.topic === "huffman"
        ? state.status
        : "完了";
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

function stepBackward() {
  if (state.stepIndex <= 0) {
    return;
  }

  const targetIndex = state.stepIndex - 1;
  stopTimer();
  buildSteps();

  for (let index = 0; index < targetIndex; index += 1) {
    applyStep(state.steps[index]);
  }

  state.stepIndex = targetIndex;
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
    trieMode: state.topic === "trie",
    trieWords: state.topic === "trie",
    trieSearch: state.topic === "trie" && state.trieMode === "search",
    bplusMode: state.topic === "bplus",
    bplusInput: state.topic === "bplus",
    bplusSearch: state.topic === "bplus" && state.bplusMode === "search",
    huffmanInput: state.topic === "huffman",
    speed: true,
  };

  document.querySelectorAll("[data-control]").forEach((control) => {
    const key = control.dataset.control;
    control.classList.toggle("is-hidden-control", !visibility[key]);
  });

  els.generateButton.textContent = state.topic === "heap" ? "ヒープを戻す" : state.topic === "expression" ? "式を反映" : state.topic === "trie" ? "単語を反映" : state.topic === "bplus" ? "値を反映" : state.topic === "huffman" ? "文字列を反映" : "木を生成";
  els.heapInput.previousElementSibling.textContent = state.topic === "avl" ? "挿入する値" : "追加する値";
  els.startButton.textContent = state.running ? "一時停止" : "開始";
  els.backButton.disabled = state.stepIndex <= 0;
  els.notationInfoButton.classList.toggle("hidden", state.topic !== "expression" && state.topic !== "avl" && state.topic !== "trie" && state.topic !== "bplus" && state.topic !== "huffman");
  els.notationInfoButton.setAttribute("aria-label", state.topic === "avl" ? "AVL木の説明を開く" : state.topic === "trie" ? "トライ木の説明を開く" : state.topic === "bplus" ? "B+木の説明を開く" : state.topic === "huffman" ? "ハフマン木の説明を開く" : "前置・中置・後置記法の説明を開く");
  els.controlPanel.classList.toggle("is-expression-custom", state.topic === "expression" && state.expression === "custom");
}

function renderBoard() {
  const graph = state.graph || state.baseTree;
  if (!graph) {
    els.treeBoard.innerHTML = "";
    delete els.treeBoard.dataset.canvasMode;
    return;
  }
  els.treeBoard.classList.toggle("is-trie", state.topic === "trie");
  els.treeBoard.classList.toggle("is-bplus", state.topic === "bplus");
  els.treeBoard.classList.toggle("is-huffman", state.topic === "huffman");

  const nextSet = new Set(state.nextIds);
  const visitedSet = new Set(state.visited);
  const pathSet = new Set(state.pathIds);
  const outputIdToIndex = new Map();

  if (state.topic === "traversal") {
    state.output.forEach((id, index) => outputIdToIndex.set(id, index + 1));
  }

  const edgeLabels = [];
  const edgeData = graph.nodes.flatMap((node) => node.children.map((childId) => {
    const child = graph.nodeMap.get(childId);
    const isPath = pathSet.has(node.id) && pathSet.has(childId);
    if ((state.topic === "trie" || state.topic === "huffman") && child.edgeLabel) {
      edgeLabels.push({
        label: child.edgeLabel,
        isPath,
        x: (node.x + child.x) / 2,
        y: (node.y + child.y) / 2,
      });
    }
    return {
      id: `${node.id}->${childId}`,
      isPath,
      x1: node.x,
      y1: node.y,
      x2: child.x,
      y2: child.y,
    };
  }));

  const edgeLabelMarkup = edgeLabels.map((label) => (
    `<span class="tree-edge-label${label.isPath ? " is-path" : ""}" style="--x:${label.x};--y:${label.y}">${escapeHtml(label.label)}</span>`
  )).join("");
  const leafLinks = [];
  if (state.topic === "bplus") {
    graph.nodes.forEach((node) => {
      if (!node.meta?.bplus || !node.meta.nextId) return;
      const next = graph.nodeMap.get(node.meta.nextId);
      if (!next) return;
      leafLinks.push(`<line class="leaf-link" x1="${node.x}" y1="${node.y + 8}" x2="${next.x}" y2="${next.y + 8}" />`);
    });
  }

  const boardRect = els.treeBoard.getBoundingClientRect();
  const usesWideCanvas = state.topic === "trie" || state.topic === "huffman";
  const boardWidth = usesWideCanvas ? Math.max(boardRect.width, 1280) : boardRect.width;
  const boardHeight = usesWideCanvas ? Math.max(boardRect.height, 420) : boardRect.height;
  const nextRenderPositions = new Map();
  const nodeMarkup = graph.nodes.map((node) => {
    nextRenderPositions.set(node.id, { x: node.x, y: node.y });
    const previous = state.lastRenderPositions.get(node.id);
    const moveX = previous ? ((previous.x - node.x) / 100) * boardWidth : 0;
    const moveY = previous ? ((previous.y - node.y) / 100) * boardHeight : 0;
    const classes = ["tree-node"];
    if (state.topic === "bplus") classes.push("is-bplus-node");
    if (state.topic === "huffman") classes.push("is-huffman-node");
    if (node.meta?.bplus && node.meta.isLeaf) classes.push("is-leaf");
    if (node.meta?.huffman && node.meta.isLeaf) classes.push("is-leaf");
    if (node.meta?.huffman && node.meta.inQueue) classes.push("is-queued");
    if (previous && (Math.abs(moveX) > 2 || Math.abs(moveY) > 2)) classes.push("is-moving");
    if (!previous) classes.push("is-new");
    if (node.id === graph.rootId) classes.push("is-root");
    if (state.topic === "search" && node.id === state.targetId) classes.push("is-target");
    if (nextSet.has(node.id)) {
      classes.push("is-next");
      if (state.topic === "avl") classes.push("is-pivot");
    }
    if (visitedSet.has(node.id)) classes.push("is-visited");
    if (pathSet.has(node.id)) classes.push("is-path");
    if (node.id === state.currentId) classes.push("is-current");
    const meta = state.topic === "avl" && node.meta
      ? `<span class="node-meta">h${node.meta.height} / bf${node.meta.balance}</span>`
      : "";
    const wordMark = state.topic === "trie" && node.meta?.isWord
      ? `<span class="node-badge" title="${escapeHtml(node.meta.word)}">終</span>`
      : "";
    const bplusMark = state.topic === "bplus" && node.meta?.bplus && node.meta.isLeaf
      ? `<span class="node-kind">leaf</span>`
      : state.topic === "bplus"
        ? `<span class="node-kind">index</span>`
        : "";
    const huffmanMark = state.topic === "huffman" && node.meta?.huffman
      ? `<span class="node-kind">${node.meta.isLeaf ? escapeHtml(displayHuffmanChar(node.meta.char)) : "sum"}</span>`
      : "";
    const badge = outputIdToIndex.has(node.id) ? `<span class="node-badge">${outputIdToIndex.get(node.id)}</span>` : "";
    return `<div class="${classes.join(" ")}" style="--x:${node.x};--y:${node.y};--move-x:${moveX}px;--move-y:${moveY}px"><span>${escapeHtml(node.label)}</span>${meta}${bplusMark}${huffmanMark}${wordMark || badge}</div>`;
  }).join("");

  const leafLinkMarkup = leafLinks.length ? `<svg class="leaf-links" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${leafLinks.join("")}</svg>` : "";
  const overlayContent = `${leafLinkMarkup}${edgeLabelMarkup}${nodeMarkup}`;

  const { edgesSvg, overlay } = ensureBoardLayers(usesWideCanvas);
  updateEdges(edgesSvg, edgeData);
  overlay.innerHTML = overlayContent;
  window.requestAnimationFrame(() => {
    overlay.querySelectorAll(".tree-node.is-moving").forEach((node) => {
      node.style.setProperty("--move-x", "0px");
      node.style.setProperty("--move-y", "0px");
    });
  });
  state.lastRenderPositions = nextRenderPositions;
}

function ensureBoardLayers(usesWideCanvas) {
  const wantedMode = usesWideCanvas ? "wide" : "normal";
  if (els.treeBoard.dataset.canvasMode !== wantedMode) {
    els.treeBoard.innerHTML = "";
    els.treeBoard.dataset.canvasMode = wantedMode;

    const parent = usesWideCanvas
      ? els.treeBoard.appendChild(Object.assign(document.createElement("div"), { className: "tree-canvas" }))
      : els.treeBoard;

    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "tree-edges");
    svg.setAttribute("viewBox", "0 0 100 100");
    svg.setAttribute("preserveAspectRatio", "none");
    svg.setAttribute("aria-hidden", "true");
    parent.appendChild(svg);

    const overlay = document.createElement("div");
    overlay.className = "tree-overlay";
    parent.appendChild(overlay);
  }

  const parent = usesWideCanvas
    ? els.treeBoard.querySelector(":scope > .tree-canvas")
    : els.treeBoard;
  return {
    edgesSvg: parent.querySelector(":scope > svg.tree-edges"),
    overlay: parent.querySelector(":scope > .tree-overlay"),
  };
}

function updateEdges(svg, edgeData) {
  const wanted = new Map(edgeData.map((edge) => [edge.id, edge]));
  const existing = new Map();
  svg.querySelectorAll("line[data-edge-id]").forEach((line) => {
    existing.set(line.getAttribute("data-edge-id"), line);
  });

  existing.forEach((line, id) => {
    if (!wanted.has(id)) line.remove();
  });

  wanted.forEach((edge, id) => {
    let line = existing.get(id);
    if (!line) {
      line = document.createElementNS("http://www.w3.org/2000/svg", "line");
      line.setAttribute("data-edge-id", id);
      svg.appendChild(line);
    }
    line.setAttribute("class", `tree-edge${edge.isPath ? " is-path" : ""}`);
    line.setAttribute("x1", edge.x1);
    line.setAttribute("y1", edge.y1);
    line.setAttribute("x2", edge.x2);
    line.setAttribute("y2", edge.y2);
  });
}

function renderStatus() {
  const graph = state.graph || state.baseTree;
  const labelFor = (id) => graph?.nodeMap.get(id)?.label || id;

  els.statusText.textContent = state.status;
  els.stepCount.textContent = String(state.stepIndex);
  els.queueLabel.textContent = state.topic === "search" ? "次の比較" : state.topic === "heap" ? "配列" : state.topic === "huffman" ? "優先度キュー" : "次の候補";

  if (state.expressionError) {
    els.queueText.textContent = state.expressionError;
  } else if (state.heapError) {
    els.queueText.textContent = state.heapError;
  } else if (state.avlError) {
    els.queueText.textContent = state.avlError;
  } else if (state.trieError) {
    els.queueText.textContent = state.trieError;
  } else if (state.bplusError) {
    els.queueText.textContent = state.bplusError;
  } else if (state.huffmanError) {
    els.queueText.textContent = state.huffmanError;
  } else if (state.topic === "heap") {
    els.queueText.textContent = state.output.length ? state.output.join(", ") : "-";
  } else if (state.topic === "huffman") {
    const currentStep = state.steps[Math.max(0, state.stepIndex - 1)];
    els.queueText.textContent = currentStep?.queue?.length ? currentStep.queue.join(" → ") : "-";
  } else if (state.topic === "avl" || state.topic === "trie" || state.topic === "bplus") {
    els.queueText.textContent = state.nextIds.length ? state.nextIds.map(labelFor).join(" → ") : "-";
  } else {
    els.queueText.textContent = state.nextIds.length ? state.nextIds.map(labelFor).join(" → ") : "-";
  }

  els.outputLabel.textContent = state.topic === "expression" ? "表記" : state.topic === "heap" ? "ヒープ配列" : state.topic === "avl" ? "挿入済み" : state.topic === "trie" ? state.trieMode === "search" ? "読んだ文字" : "挿入済み" : state.topic === "bplus" ? state.bplusMode === "search" ? "検索値" : "挿入済み" : state.topic === "huffman" ? "頻度 / 符号" : "記録";
  els.outputList.innerHTML = "";
  const items = state.topic === "expression" || state.topic === "heap" || state.topic === "avl" || state.topic === "trie" || state.topic === "bplus" || state.topic === "huffman"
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

  els.trieModeSelect.addEventListener("change", () => {
    state.trieMode = els.trieModeSelect.value;
    reset(false);
  });

  els.trieWordsInput.addEventListener("input", () => {
    state.trieWordsInput = els.trieWordsInput.value;
    reset(false);
  });

  els.trieSearchInput.addEventListener("input", () => {
    state.trieSearchInput = els.trieSearchInput.value;
    reset(false);
  });

  els.bplusModeSelect.addEventListener("change", () => {
    state.bplusMode = els.bplusModeSelect.value;
    reset(false);
  });

  els.bplusInput.addEventListener("input", () => {
    state.bplusInput = els.bplusInput.value;
    reset(false);
  });

  els.bplusSearchInput.addEventListener("input", () => {
    state.bplusSearchInput = els.bplusSearchInput.value;
    reset(false);
  });

  els.huffmanInput.addEventListener("input", () => {
    state.huffmanInput = els.huffmanInput.value;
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
  els.backButton.addEventListener("click", stepBackward);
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
  renderInfoModal();
  els.infoModal.classList.remove("hidden");
  document.body.classList.add("modal-open");
}

function closeInfoModal() {
  els.infoModal.classList.add("hidden");
  document.body.classList.remove("modal-open");
}

function renderInfoModal() {
  if (state.topic === "avl") {
    els.infoModalKicker.textContent = "AVL木";
    els.infoModalTitle.textContent = "傾いた二分探索木を、回転で整える";
    els.infoModalBody.innerHTML = `
      <section class="info-lead">
        <p>AVL木は、二分探索木のルールを守りながら、高さの偏りを自動で直す木です。小さい値は左、大きい値は右へ入れますが、片側に伸びすぎたら回転して低い形へ戻します。</p>
      </section>
      <section>
        <h3>なぜ必要か</h3>
        <p>普通の二分探索木は、値を入れる順番が悪いと一本の鎖のようになります。そうなると、探すときに結局ほとんど全部を見ることになります。</p>
        <div class="info-diagram" aria-label="傾いた二分探索木">
          <pre>10
  \\
   20
     \\
      30
        \\
         40</pre>
        </div>
      </section>
      <section>
        <h3>見ている数字</h3>
        <p>画面の <code>h</code> は高さ、<code>bf</code> はバランス係数です。バランス係数は <code>左の高さ - 右の高さ</code> で計算します。</p>
        <p>AVL木では、どのノードも <code>bf</code> が <code>-1</code>、<code>0</code>、<code>1</code> に収まるようにします。<code>2</code> や <code>-2</code> になったら傾きすぎです。</p>
      </section>
      <section>
        <h3>回転とは</h3>
        <p>回転は、二分探索木の大小関係を壊さずに、親子関係だけを組み替える操作です。例えば左に傾きすぎた木は右回転で整えます。</p>
        <div class="rotation-demo" aria-label="右回転の例">
          <div class="mini-tree">
            <span class="mini-node mini-root">30</span>
            <span class="mini-node mini-left">20</span>
            <span class="mini-node mini-left-left">10</span>
          </div>
          <span class="rotation-arrow">→</span>
          <div class="mini-tree is-balanced">
            <span class="mini-node mini-root">20</span>
            <span class="mini-node mini-left">10</span>
            <span class="mini-node mini-right">30</span>
          </div>
        </div>
      </section>
      <section>
        <h3>4種類の崩れ方</h3>
        <p><code>LL</code> と <code>RR</code> は一回の回転で直ります。<code>LR</code> と <code>RL</code> は内側に折れているので、子を一度回してから親を回します。</p>
        <ul>
          <li><strong>LL</strong>: 左の左に伸びたので右回転。</li>
          <li><strong>RR</strong>: 右の右に伸びたので左回転。</li>
          <li><strong>LR</strong>: 左の右に伸びたので、左の子を左回転してから右回転。</li>
          <li><strong>RL</strong>: 右の左に伸びたので、右の子を右回転してから左回転。</li>
        </ul>
      </section>
      <section>
        <h3>この画面で見る場所</h3>
        <p>まず値が挿入され、根へ戻りながら <code>h</code> と <code>bf</code> が更新されます。どこかの <code>bf</code> が <code>2</code> または <code>-2</code> になると、ステータスに回転の種類が表示され、ノードが移動して形が整います。</p>
      </section>
    `;
    return;
  }

  if (state.topic === "trie") {
    els.infoModalKicker.textContent = "トライ木";
    els.infoModalTitle.textContent = "単語を、文字の道として保存する";
    els.infoModalBody.innerHTML = `
      <section class="info-lead">
        <p>トライ木は、単語を1文字ずつ枝として持つ木です。同じ接頭辞を持つ単語は、途中まで同じ道を共有します。</p>
      </section>
      <section>
        <h3>何に使うか</h3>
        <p>辞書、検索候補、入力補完のように、文字列をたくさん持っていて「この文字から始まる単語はあるか」を調べたい場面で使います。</p>
      </section>
      <section>
        <h3>共通接頭辞を共有する</h3>
        <p><code>mikan</code> と <code>miko</code> は、最初の <code>mi</code> まで同じ道を使います。単語ごとに全部を別々に持つのではなく、共通部分をまとめます。</p>
        <div class="info-diagram" aria-label="トライ木の例">
          <pre>root
├─ m
│  └─ i
│     ├─ k
│     │  └─ a
│     │     └─ n*
│     └─ k
│        └─ o*
└─ u
   └─ m
      └─ e*</pre>
        </div>
      </section>
      <section>
        <h3>終端マーク</h3>
        <p>途中のノードに到達できても、それだけでは単語とは限りません。例えば <code>ume</code> が登録されていても、<code>um</code> は途中の文字列です。画面では単語の終わりに <code>終</code> の印を付けます。</p>
      </section>
      <section>
        <h3>検索の失敗</h3>
        <p>検索では1文字ずつ枝をたどります。途中で次の文字の枝がなければ、その単語は存在しません。最後までたどれても終端マークがなければ、単語としては未登録です。</p>
      </section>
      <section>
        <h3>この画面で見る場所</h3>
        <p>挿入を見るモードでは、枝がなければ新しく作り、既にあればその枝を共有します。検索を見るモードでは、探す単語を1文字ずつ読みながら、枝があるかを確認します。</p>
      </section>
    `;
    return;
  }

  if (state.topic === "bplus") {
    els.infoModalKicker.textContent = "B+木";
    els.infoModalTitle.textContent = "大きな索引を、浅い箱の木で探す";
    els.infoModalBody.innerHTML = `
      <section class="info-lead">
        <p>B+木は、1つのノードに複数のキーを入れて、木の段数を少なくするための構造です。データベースやファイルシステムの索引でよく使われます。</p>
      </section>
      <section>
        <h3>普通の二分木との違い</h3>
        <p>二分木は1つのノードから左か右へ進みます。B+木は1つの箱に複数のキーを持ち、複数の子へ分岐します。段数が少ないので、大量の値でも少ない回数で目的の葉へ届きます。</p>
        <div class="info-diagram" aria-label="B+木の例">
          <pre>          [ 12 | 25 ]
        /      |       \\
 [5|6|10] [12|17|20] [25|30|40]
      leaf  →    leaf   →   leaf</pre>
        </div>
      </section>
      <section>
        <h3>実データは葉に置く</h3>
        <p>B+木では、内部ノードは道案内のキーを持ち、実際の値は葉ノードに並びます。画面では <code>index</code> が道案内、<code>leaf</code> が実データを持つ箱です。</p>
      </section>
      <section>
        <h3>箱がいっぱいになったら分割する</h3>
        <p>この教材では次数4として扱います。1つの箱に入るキーは最大3個です。4個目が入ったら箱を2つに割り、右側の最初のキーを親へ渡します。</p>
      </section>
      <section>
        <h3>葉リンクが範囲検索に効く</h3>
        <p>葉ノード同士は横につながっています。ひとつの値を見つけたあと、次の値へ進むだけなら親へ戻らず、葉リンクを横にたどれます。範囲検索に強い理由です。</p>
      </section>
      <section>
        <h3>この画面で見る場所</h3>
        <p>挿入を見るモードでは、まず入れる葉を探し、値を整列して入れます。箱があふれたら分割し、境界キーが親へ上がります。検索を見るモードでは、内部ノードのキーで範囲を選び、最後に葉で値を確認します。</p>
      </section>
    `;
    return;
  }

  if (state.topic === "huffman") {
    els.infoModalKicker.textContent = "ハフマン木";
    els.infoModalTitle.textContent = "頻度から、短い符号と長い符号を決める";
    els.infoModalBody.innerHTML = `
      <section class="info-lead">
        <p>ハフマン木は、よく出る文字に短いビット列を、あまり出ない文字に長いビット列を割り当てるための木です。圧縮の基本として使われる考え方です。</p>
      </section>
      <section>
        <h3>最初に頻度を数える</h3>
        <p>文字列の中で、各文字が何回出たかを数えます。例えば <code>a</code> が多いなら、<code>a</code> は短い符号になりやすくなります。空白は画面では <code>空白</code> と表示します。</p>
        <div class="info-diagram" aria-label="頻度表の例">
          <pre>wakayama
a: 4
w: 1
k: 1
y: 1
m: 1</pre>
        </div>
      </section>
      <section>
        <h3>最小の2つを結合する</h3>
        <p>頻度が小さいものから2つ選び、合計頻度を持つ親ノードにまとめます。その親をまた候補へ戻し、候補が1つになるまで繰り返します。</p>
        <div class="info-diagram" aria-label="結合の例">
          <pre>[w:1] [k:1] [y:1] [m:1] [a:4]
  w:1 + k:1 -> 2
  y:1 + m:1 -> 2
  2 + 2 -> 4
  4 + a:4 -> root:8</pre>
        </div>
      </section>
      <section>
        <h3>0 と 1 を枝に割り当てる</h3>
        <p>完成した木で、左へ進む枝を <code>0</code>、右へ進む枝を <code>1</code> とします。根から文字の葉までたどったビット列が、その文字の符号です。</p>
        <div class="info-diagram" aria-label="符号の読み方">
          <pre>      root
     /    \\
   0/      \\1
  a        node
          /    \\
        0/      \\1
        m        k

a = 0, m = 10, k = 11</pre>
        </div>
      </section>
      <section>
        <h3>なぜ区切りなしで読めるか</h3>
        <p>ハフマン符号は、ある文字の符号が別の文字の符号の先頭にならないように作られます。これを接頭語がない、または prefix-free と呼びます。だから <code>01011</code> のようにつながっていても、木をたどれば文字ごとに復元できます。</p>
      </section>
      <section>
        <h3>この画面で見る場所</h3>
        <p>まず頻度表が出ます。次に「優先度キュー」から最小頻度の2つが選ばれ、親ノードが作られます。最後のステップでは、各文字の符号表と合計ビット数を表示します。</p>
      </section>
    `;
    return;
  }

  els.infoModalKicker.textContent = "走査順と記法";
  els.infoModalTitle.textContent = "前置・中置・後置記法";
  els.infoModalBody.innerHTML = `
    <section>
      <h3>前置記法</h3>
      <p>親を先に記録します。式木では演算子が先に来るため、例えば <code>* + 3 5 2</code> のようになります。</p>
    </section>
    <section>
      <h3>中置記法</h3>
      <p>左の子、親、右の子の順に記録します。普段の数式に近い形ですが、括弧がないと意味が曖昧になることがあります。</p>
    </section>
    <section>
      <h3>後置記法</h3>
      <p>子を先に記録して、親を最後に置きます。逆ポーランド記法としても使われ、計算機で扱いやすい表し方です。</p>
    </section>
  `;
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
    "trieModeSelect",
    "trieWordsInput",
    "trieSearchInput",
    "bplusModeSelect",
    "bplusInput",
    "bplusSearchInput",
    "huffmanInput",
    "speedSlider",
    "speedValue",
    "startButton",
    "backButton",
    "stepButton",
    "resetButton",
    "generateButton",
    "notationInfoButton",
    "infoModal",
    "infoModalKicker",
    "infoModalTitle",
    "infoModalBody",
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
