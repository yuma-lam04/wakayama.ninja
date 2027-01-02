const WIDTH = 17;
const HEIGHT = 13;
const START = { row: 1, col: 1 };
const GOAL = { row: 11, col: 15 };
const KNIGHT_SIZE = 8;
const KNIGHT_MOVES = [
  { row: -2, col: -1 },
  { row: -2, col: 1 },
  { row: -1, col: 2 },
  { row: 1, col: 2 },
  { row: 2, col: 1 },
  { row: 2, col: -1 },
  { row: 1, col: -2 },
  { row: -1, col: -2 },
];
const KNIGHT_SCENARIOS = [
  { start: { row: 0, col: 0 }, goal: { row: 7, col: 3 } },
  { start: { row: 2, col: 0 }, goal: { row: 0, col: 0 } },
  { start: { row: 7, col: 7 }, goal: { row: 1, col: 3 } },
];
const TREE_SIZES = {
  small: { target: 9, maxDepth: 3, label: "小" },
  medium: { target: 19, maxDepth: 4, label: "中" },
  large: { target: 35, maxDepth: 5, label: "大" },
};
const TREE_LABELS = [
  "柑橘",
  "温州みかん",
  "紀州みかん",
  "橙",
  "清見",
  "不知火",
  "はるみ",
  "ポンカン",
  "伊予柑",
  "甘夏",
  "八朔",
  "日向夏",
  "三宝柑",
  "じゃばら",
  "せとか",
  "はるか",
  "レモン",
  "すだち",
  "ゆず",
  "かぼす",
  "ネーブル",
  "ブラッドオレンジ",
  "グレープフルーツ",
  "文旦",
  "河内晩柑",
  "カラマンダリン",
  "南津海",
  "麗紅",
  "津之輝",
  "西之香",
  "たまみ",
  "春峰",
  "黄金柑",
  "アンコール",
  "マーコット",
  "カラタチ",
  "ベルガモット",
  "ライム",
  "シークワーサー",
  "オロブランコ",
  "晩白柚",
  "スイートスプリング",
  "紅まどんな",
  "甘平",
  "媛小春",
  "きよみず",
  "まりひめ",
  "あすみ",
  "津之望",
];
const ISLAND_WIDTH = 12;
const ISLAND_HEIGHT = 8;
const ISLAND_SCENARIOS = [
  [
    "111110000100",
    "100010000100",
    "111011111000",
    "001000101000",
    "111110101011",
    "100000101010",
    "101111101000",
    "111000001110",
  ],
  [
    "000111111000",
    "010100001000",
    "010111101110",
    "010000100010",
    "011111111010",
    "000001000010",
    "111001011110",
    "001000010000",
  ],
  [
    "111000001110",
    "101011101010",
    "111010101010",
    "001110101000",
    "001000111110",
    "111111000010",
    "100001011110",
    "111101010000",
  ],
];

const SUBJECTS = {
  maze: {
    title: "Queue",
    note: "先に入ったセルから取り出します。",
  },
  sudoku: {
    title: "Backtracking",
    note: "数字を仮置きし、矛盾したら戻ります。",
  },
  knight: {
    title: "Queue",
    note: "ナイトが次に行けるマスを候補として持ちます。",
  },
  tree: {
    title: "Queue",
    note: "木の子ノードを候補として持ちます。",
  },
  island: {
    title: "Queue",
    note: "同じ島に属する陸地を候補として持ちます。",
  },
};

const DIRECTIONS = {
  U: { row: -1, col: 0 },
  R: { row: 0, col: 1 },
  D: { row: 1, col: 0 },
  L: { row: 0, col: -1 },
};

const ORDER_LABELS = {
  UDLR: "上 → 下 → 左 → 右",
  URDL: "上 → 右 → 下 → 左",
  RDLU: "右 → 下 → 左 → 上",
  DRUL: "下 → 右 → 上 → 左",
  LURD: "左 → 上 → 右 → 下",
  random: "ランダム",
};

const INFO_CONTENT = {
  bfs: {
    kicker: "探索順のカスタム",
    title: "BFS 隣接順で変わること",
    body: `
      <section>
        <h3>何が変わるか</h3>
        <p>BFSは近い距離から順番に広がる探索です。Queueには複数の待機中セルが入りますが、処理するのは先頭の1つずつです。</p>
      </section>
      <section>
        <h3>特徴</h3>
        <ul>
          <li>距離の層ごとに広がる性質は変わりません。</li>
          <li>同じ色の待機中セルは、同時処理ではなくQueue内で順番待ちをしています。</li>
          <li>最初に見つかる経路は、辺の重みが同じなら最短のままです。</li>
          <li>同じ距離内の塗られ方や、最後に選ばれる最短経路の見た目が変わります。</li>
        </ul>
      </section>
      <section>
        <h3>メリット・デメリット</h3>
        <p>メリットは、BFSの本質を保ったまま見え方の違いを比べられることです。デメリットは、変化がDFSより控えめで、劇的な差には見えにくいことです。</p>
      </section>
    `,
  },
  dfs: {
    kicker: "探索順のカスタム",
    title: "DFS 優先順で変わること",
    body: `
      <section>
        <h3>何が変わるか</h3>
        <p>DFSは進める道を深くたどる探索です。優先順を変えると、分岐点でどの方向へ先に潜るかが変わります。</p>
      </section>
      <section>
        <h3>特徴</h3>
        <ul>
          <li>外れ道を選ぶと、深く進んでから戻る動きが強く出ます。</li>
          <li>当たり方向を選ぶと、少ない探索でゴールへ届くことがあります。</li>
          <li>最短経路は保証しません。見つけた経路は、優先順にかなり左右されます。</li>
        </ul>
      </section>
      <section>
        <h3>メリット・デメリット</h3>
        <p>メリットは、探索順の影響が見た目に出やすいことです。デメリットは、優先順がゴール方向と噛み合うとDFSが賢く見えすぎることです。</p>
      </section>
    `,
  },
  knight: {
    kicker: "題材の説明",
    title: "ナイト探索について",
    body: `
      <section>
        <h3>ナイト探索とは</h3>
        <p>チェスの駒「ナイト」が、開始マスから目標マスへ届くまでの道を探す題材です。壁はなく、盤面上の各マスを「状態」、ナイトが1回で跳べる先を「次の候補」として扱います。</p>
      </section>
      <section>
        <h3>ナイトの移動</h3>
        <p>ナイトは上下左右へまっすぐ進む駒ではありません。縦に2マス・横に1マス、または縦に1マス・横に2マスのL字型に跳びます。この動きだけで、盤面の端を避けながら候補が広がります。</p>
      </section>
      <section>
        <h3>BFSとDFSの向き不向き</h3>
        <ul>
          <li>BFSは手数が近い順に調べるため、最初に目標へ届いた経路が最少手数になります。</li>
          <li>DFSは一つの候補を深く追うため、早く見つかる場合もありますが、遠回りの経路になりやすいです。</li>
          <li>「ナイトで最短何手か」を知りたい場合はBFSのほうが向いています。</li>
        </ul>
      </section>
      <section>
        <h3>見るポイント</h3>
        <p>候補が一気に増える様子、端のマスでは跳べる先が少ないこと、BFSの経路長とDFSの経路長がずれることを見ると、探索アルゴリズムの違いがつかみやすくなります。</p>
      </section>
    `,
  },
  tree: {
    kicker: "題材の説明",
    title: "木構造探索について",
    body: `
      <section>
        <h3>木構造とは</h3>
        <p>ひとつの根から枝分かれしていくデータ構造です。このページでは、柑橘の系統樹のような親子関係を持つデータから、指定した名前を探します。</p>
      </section>
      <section>
        <h3>BFSとDFSの違い</h3>
        <ul>
          <li>BFSは浅い階層から順に確認します。根に近いデータを探すときや、最短の親子ステップを知りたいときに向いています。</li>
          <li>DFSはひとつの枝を奥まで確認します。深い場所にあるデータへ早く届くこともありますが、別の枝にあると遠回りになります。</li>
          <li>木が大きくなるほど、QueueとStackの候補のたまり方の違いが見えやすくなります。</li>
        </ul>
      </section>
    `,
  },
};

const state = {
  subject: "maze",
  algorithm: "bfs",
  orders: {
    bfs: "URDL",
    dfs: "URDL",
  },
  grid: [],
  cells: [],
  frontier: [],
  visited: new Set(),
  parents: new Map(),
  current: null,
  solvedPath: [],
  timerId: null,
  running: false,
  finished: false,
  speed: 45,
  sudokuSize: 9,
  treeSize: "medium",
  treeExpanded: false,
  sudoku: null,
  knight: null,
  tree: null,
  island: null,
  history: [],
};

const els = {};
const desktopLayout = window.matchMedia("(width > 960px)");
const PLAY_ICON = "M3 1.5L14 8 3 14.5z";
const PLAYBACK_PHASES = {
  ready: { label: "再生", title: "待機中", icon: PLAY_ICON },
  running: { label: "一時停止", title: "探索中", icon: "M3 2h3.5v12H3zM9.5 2H13v12H9.5z" },
  paused: { label: "再開", title: "一時停止中", icon: PLAY_ICON },
  finished: { label: "もう一度", title: "完了", icon: "M3 1v5h5L6.3 4.3A4.6 4.6 0 1 1 3.9 9H1.5A7 7 0 1 0 4.6 2.6z" },
};

const keyOf = (cell) => `${cell.row},${cell.col}`;

function getDelay() {
  if (state.subject === "sudoku") {
    return Math.max(18, 180 - state.speed * 1.55);
  }

  if (state.subject === "knight") {
    return Math.max(25, 270 - state.speed * 2.45);
  }

  if (state.subject === "tree") {
    return Math.max(25, 300 - state.speed * 2.7);
  }

  if (state.subject === "island") {
    return Math.max(25, 250 - state.speed * 2.3);
  }

  return Math.max(25, 360 - state.speed * 3.2);
}

function getCell(row, col) {
  if (row < 0 || row >= HEIGHT || col < 0 || col >= WIDTH) {
    return null;
  }
  return { row, col };
}

function cellLabel(cell) {
  return `(${cell.row + 1}, ${cell.col + 1})`;
}

function createMaze() {
  const grid = Array.from({ length: HEIGHT }, () => Array.from({ length: WIDTH }, () => "wall"));
  const stack = [START];
  grid[START.row][START.col] = "open";

  while (stack.length) {
    const current = stack[stack.length - 1];
    const candidates = shuffle([
      { row: current.row - 2, col: current.col },
      { row: current.row, col: current.col + 2 },
      { row: current.row + 2, col: current.col },
      { row: current.row, col: current.col - 2 },
    ]).filter((next) => isCarvableCell(next) && grid[next.row][next.col] === "wall");

    if (!candidates.length) {
      stack.pop();
      continue;
    }

    const next = candidates[0];
    const between = {
      row: current.row + Math.sign(next.row - current.row),
      col: current.col + Math.sign(next.col - current.col),
    };
    grid[between.row][between.col] = "open";
    grid[next.row][next.col] = "open";
    stack.push(next);
  }

  addMazeLoops(grid, 5);
  grid[START.row][START.col] = "open";
  grid[GOAL.row][GOAL.col] = "open";
  return grid;
}

function isCarvableCell(cell) {
  return cell.row > 0 && cell.row < HEIGHT - 1 && cell.col > 0 && cell.col < WIDTH - 1;
}

function shuffle(items) {
  const shuffled = [...items];
  for (let i = shuffled.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

function addMazeLoops(grid, count) {
  let placed = 0;
  let guard = 0;

  while (placed < count && guard < 200) {
    guard += 1;
    const row = 1 + Math.floor(Math.random() * (HEIGHT - 2));
    const col = 1 + Math.floor(Math.random() * (WIDTH - 2));
    const verticalWall = row % 2 === 0 && col % 2 === 1;
    const horizontalWall = row % 2 === 1 && col % 2 === 0;

    if ((verticalWall || horizontalWall) && grid[row][col] === "wall") {
      const openNeighbors = getNeighbors({ row, col }, grid).length;
      if (openNeighbors >= 2) {
        grid[row][col] = "open";
        placed += 1;
      }
    }
  }
}

function hasPath(grid) {
  const queue = [START];
  const seen = new Set([keyOf(START)]);

  while (queue.length) {
    const cell = queue.shift();
    if (cell.row === GOAL.row && cell.col === GOAL.col) {
      return true;
    }

    getNeighbors(cell, grid).forEach((next) => {
      const key = keyOf(next);
      if (!seen.has(key)) {
        seen.add(key);
        queue.push(next);
      }
    });
  }

  return false;
}

function getNeighbors(cell, grid = state.grid) {
  return getOrderedNeighbors(cell, "URDL", grid);
}

function getTraversalNeighbors(cell) {
  const orderKey = state.orders[state.algorithm];
  const neighbors = getOrderedNeighbors(cell, orderKey);

  if (state.algorithm === "dfs") {
    return neighbors.reverse();
  }

  return neighbors;
}

function getOrderedNeighbors(cell, orderKey, grid = state.grid) {
  const order = orderKey === "random" ? shuffle(Object.keys(DIRECTIONS)) : orderKey.split("");
  return order
    .map((direction) => {
      const offset = DIRECTIONS[direction];
      return getCell(cell.row + offset.row, cell.col + offset.col);
    })
    .filter((next) => next && grid[next.row][next.col] !== "wall");
}

function buildMaze() {
  els.mazeGrid.innerHTML = "";
  state.cells = [];

  for (let row = 0; row < HEIGHT; row += 1) {
    for (let col = 0; col < WIDTH; col += 1) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "maze-cell";
      button.dataset.row = row;
      button.dataset.col = col;
      button.setAttribute("role", "gridcell");
      button.setAttribute("aria-label", cellLabel({ row, col }));
      button.addEventListener("click", () => toggleWall(row, col));
      els.mazeGrid.appendChild(button);
      state.cells.push(button);
    }
  }
}

function createKnightState(scenarioIndex = 0) {
  const scenario = KNIGHT_SCENARIOS[scenarioIndex % KNIGHT_SCENARIOS.length];
  return {
    scenarioIndex: scenarioIndex % KNIGHT_SCENARIOS.length,
    start: { ...scenario.start },
    goal: { ...scenario.goal },
    cells: [],
    frontier: [{ ...scenario.start }],
    visited: new Set(),
    parents: new Map(),
    current: null,
    solvedPath: [],
  };
}

function getKnightCell(row, col) {
  if (row < 0 || row >= KNIGHT_SIZE || col < 0 || col >= KNIGHT_SIZE) {
    return null;
  }
  return { row, col };
}

function getKnightNeighbors(cell) {
  return KNIGHT_MOVES
    .map((move) => getKnightCell(cell.row + move.row, cell.col + move.col))
    .filter(Boolean);
}

function buildKnightBoard() {
  els.knightBoard.innerHTML = "";
  state.knight.cells = [];

  for (let row = 0; row < KNIGHT_SIZE; row += 1) {
    for (let col = 0; col < KNIGHT_SIZE; col += 1) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "knight-cell";
      button.dataset.row = row;
      button.dataset.col = col;
      button.setAttribute("role", "gridcell");
      button.setAttribute("aria-label", `ナイト ${row + 1}行 ${col + 1}列`);
      els.knightBoard.appendChild(button);
      state.knight.cells.push(button);
    }
  }
}

function buildTreeSkeleton(config) {
  const total = config.target;
  const root = { children: [] };
  const candidates = [{ node: root, depth: 0 }];
  const nodes = [root];

  while (nodes.length < total && candidates.length) {
    const weighted = candidates.flatMap((item) => {
      const slots = 2 - item.node.children.length;
      const depthWeight = config.maxDepth - item.depth + 1;
      // 既に子が1つある内部ノードを優先的に2子へ埋め、一人っ子連鎖(縦一列)を抑える。
      const completionBoost = item.node.children.length === 1 ? 6 : 1;
      return Array.from(
        { length: Math.max(1, slots * depthWeight * completionBoost) },
        () => item,
      );
    });
    const parentItem = weighted[Math.floor(Math.random() * weighted.length)];
    const child = { children: [] };
    parentItem.node.children.push(child);
    nodes.push(child);

    if (parentItem.node.children.length >= 2) {
      const index = candidates.indexOf(parentItem);
      if (index >= 0) {
        candidates.splice(index, 1);
      }
    }
    if (parentItem.depth + 1 < config.maxDepth) {
      candidates.push({ node: child, depth: parentItem.depth + 1 });
    }
  }

  return root;
}

// 連続する「子が1つだけ」のノード数(縦一列に見える連鎖の長さ)の最大値。
function longestSingleChildRun(root) {
  let max = 0;
  function dfs(node, run) {
    const currentRun = node.children.length === 1 ? run + 1 : 0;
    if (currentRun > max) {
      max = currentRun;
    }
    node.children.forEach((child) => dfs(child, currentRun));
  }
  dfs(root, 0);
  return max;
}

function createTreeBlueprint(config) {
  const labels = [
    TREE_LABELS[0],
    ...shuffle(TREE_LABELS.slice(1)),
  ];
  const total = config.target;

  // 分岐優先で生成し、一人っ子連鎖が2ノードを超える形はリトライで避ける。
  let root = buildTreeSkeleton(config);
  let bestRun = longestSingleChildRun(root);
  for (let attempt = 0; attempt < 40 && bestRun > 2; attempt += 1) {
    const candidate = buildTreeSkeleton(config);
    const run = longestSingleChildRun(candidate);
    if (run < bestRun) {
      root = candidate;
      bestRun = run;
    }
  }

  let labelIndex = 0;
  const blueprint = [];
  const levelCounts = new Map();

  function walk(node, parentId = null, depth = 0) {
    const index = levelCounts.get(depth) || 0;
    levelCounts.set(depth, index + 1);
    const id = `tree-${depth}-${index}`;
    blueprint.push({
      id,
      label: labels[labelIndex % Math.min(labels.length, total)],
      depth,
      index,
      parentId,
    });
    labelIndex += 1;
    node.children.forEach((child) => walk(child, id, depth + 1));
  }

  walk(root);
  return blueprint;
}

function createTreeState(sizeKey = state.treeSize, targetId = null, blueprint = null) {
  const config = TREE_SIZES[sizeKey] || TREE_SIZES.medium;
  const treeBlueprint = blueprint || createTreeBlueprint(config);
  const nodes = treeBlueprint.map((node) => ({
    ...node,
    children: [],
  }));
  const levels = [];

  nodes.forEach((node) => {
    if (!levels[node.depth]) {
      levels[node.depth] = [];
    }
    levels[node.depth].push(node);
  });

  const nodeMap = new Map(nodes.map((node) => [node.id, node]));
  nodes.forEach((node) => {
    if (node.parentId && nodeMap.has(node.parentId)) {
      nodeMap.get(node.parentId).children.push(node.id);
    }
  });

  applyTreeLayout(nodes, nodeMap);

  const fallbackTarget = nodes[Math.max(1, Math.floor(nodes.length * 0.72))]?.id || nodes[0].id;
  const selectedTarget = nodes.some((node) => node.id === targetId) ? targetId : fallbackTarget;

  return {
    sizeKey,
    blueprint: treeBlueprint.map((node) => ({ ...node })),
    nodes,
    nodeMap,
    rootId: nodes[0].id,
    targetId: selectedTarget,
    frontier: [nodes[0].id],
    visited: new Set(),
    parents: new Map(),
    currentId: null,
    foundPath: [],
    recent: [],
  };
}

function applyTreeLayout(nodes, nodeMap) {
  const maxDepth = nodes.reduce((max, node) => Math.max(max, node.depth), 0);
  let leafIndex = 0;

  function place(node) {
    if (!node.children.length) {
      node.x = leafIndex;
      leafIndex += 1;
      return node.x;
    }

    const childPositions = node.children.map((childId) => place(nodeMap.get(childId)));
    node.x = childPositions.reduce((sum, x) => sum + x, 0) / childPositions.length;
    return node.x;
  }

  place(nodes[0]);
  const maxX = Math.max(1, leafIndex - 1);
  nodes.forEach((node) => {
    node.x = 6 + (node.x / maxX) * 88;
    node.y = maxDepth === 0 ? 50 : 8 + (node.depth / maxDepth) * 84;
  });
}

function populateTreeTargets() {
  if (!state.tree || !els.treeTargetSelect) {
    return;
  }

  els.treeTargetSelect.innerHTML = "";
  state.tree.nodes
    .filter((node) => node.id !== state.tree.rootId)
    .forEach((node) => {
      const option = document.createElement("option");
      option.value = node.id;
      option.textContent = `${node.label} (${node.depth + 1}層)`;
      els.treeTargetSelect.appendChild(option);
    });
  els.treeTargetSelect.value = state.tree.targetId;
}

function buildTreeBoard() {
  els.treeBoard.innerHTML = "";
  // 葉が多い木でも隣り合うノードの間隔を取る。
  const leaves = state.tree.nodes.filter((node) => !node.children.length).length;
  els.treeBoard.style.setProperty("--leaf-gaps", Math.max(1, leaves - 1));
  els.treeBoard.classList.toggle("is-dense", leaves > 11);
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.classList.add("tree-edges");
  svg.setAttribute("viewBox", "0 0 100 100");
  svg.setAttribute("preserveAspectRatio", "none");

  state.tree.nodes.forEach((node) => {
    if (!node.parentId) {
      return;
    }
    const parent = state.tree.nodeMap.get(node.parentId);
    const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
    line.classList.add("tree-edge");
    line.dataset.from = parent.id;
    line.dataset.to = node.id;
    line.setAttribute("x1", parent.x);
    line.setAttribute("y1", parent.y);
    line.setAttribute("x2", node.x);
    line.setAttribute("y2", node.y);
    svg.appendChild(line);
  });

  els.treeBoard.appendChild(svg);
  state.tree.nodes.forEach((node) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "tree-node";
    button.dataset.id = node.id;
    button.style.left = `${node.x}%`;
    button.style.top = `${node.y}%`;
    button.textContent = node.label;
    button.setAttribute("aria-label", `${node.label} ${node.depth + 1}層`);
    button.addEventListener("click", () => {
      if (state.running) {
        return;
      }
      state.tree.targetId = node.id;
      els.treeTargetSelect.value = node.id;
      resetSearch(false);
    });
    els.treeBoard.appendChild(button);
  });
}

function createIslandState(scenarioIndex = 0) {
  const rows = ISLAND_SCENARIOS[scenarioIndex % ISLAND_SCENARIOS.length];
  return {
    scenarioIndex: scenarioIndex % ISLAND_SCENARIOS.length,
    grid: rows.map((row) => row.split("").map((cell) => cell === "1" ? "land" : "water")),
    cells: [],
    frontier: [],
    visited: new Set(),
    scannedWater: new Set(),
    islandLabels: new Map(),
    current: null,
    scanCurrent: null,
    islandCount: 0,
    activeIsland: 0,
    scanIndex: 0,
    recent: [],
  };
}

function getIslandCell(row, col) {
  if (row < 0 || row >= ISLAND_HEIGHT || col < 0 || col >= ISLAND_WIDTH) {
    return null;
  }
  return { row, col };
}

function getIslandNeighbors(cell) {
  return ["U", "R", "D", "L"]
    .map((direction) => {
      const offset = DIRECTIONS[direction];
      return getIslandCell(cell.row + offset.row, cell.col + offset.col);
    })
    .filter(Boolean);
}

function buildIslandBoard() {
  if (!els.islandBoard) {
    return;
  }

  els.islandBoard.innerHTML = "";
  state.island.cells = [];

  for (let row = 0; row < ISLAND_HEIGHT; row += 1) {
    for (let col = 0; col < ISLAND_WIDTH; col += 1) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "island-cell";
      button.dataset.row = row;
      button.dataset.col = col;
      button.setAttribute("role", "gridcell");
      button.setAttribute("aria-label", `島 ${row + 1}行 ${col + 1}列`);
      els.islandBoard.appendChild(button);
      state.island.cells.push(button);
    }
  }
}

const SUDOKU_CONFIGS = {
  4: {
    size: 4,
    boxRows: 2,
    boxCols: 2,
    puzzles: [
      [
        [1, 0, 0, 4],
        [0, 4, 1, 0],
        [0, 1, 4, 0],
        [4, 0, 0, 1],
      ],
      [
        [0, 0, 3, 4],
        [3, 4, 0, 0],
        [0, 0, 4, 3],
        [4, 3, 0, 0],
      ],
    ],
  },
  6: {
    size: 6,
    boxRows: 2,
    boxCols: 3,
    puzzles: [
      [
        [1, 0, 0, 4, 0, 6],
        [0, 5, 6, 0, 2, 0],
        [2, 0, 0, 5, 0, 1],
        [0, 6, 1, 0, 3, 0],
        [3, 0, 5, 0, 0, 2],
        [0, 1, 0, 3, 4, 0],
      ],
      [
        [0, 2, 0, 4, 5, 0],
        [4, 0, 6, 0, 0, 3],
        [0, 3, 4, 0, 6, 0],
        [5, 0, 0, 2, 0, 4],
        [0, 4, 5, 0, 1, 0],
        [6, 0, 0, 3, 0, 5],
      ],
    ],
  },
  9: {
    size: 9,
    boxRows: 3,
    boxCols: 3,
    puzzles: [
      [
    [0, 0, 0, 2, 6, 0, 7, 0, 1],
    [6, 8, 0, 0, 7, 0, 0, 9, 0],
    [1, 9, 0, 0, 0, 4, 5, 0, 0],
    [8, 2, 0, 1, 0, 0, 0, 4, 0],
    [0, 0, 4, 6, 0, 2, 9, 0, 0],
    [0, 5, 0, 0, 0, 3, 0, 2, 8],
    [0, 0, 9, 3, 0, 0, 0, 7, 4],
    [0, 4, 0, 0, 5, 0, 0, 3, 6],
    [7, 0, 3, 0, 1, 8, 0, 0, 0],
      ],
      [
    [0, 0, 3, 0, 2, 0, 6, 0, 0],
    [9, 0, 0, 3, 0, 5, 0, 0, 1],
    [0, 0, 1, 8, 0, 6, 4, 0, 0],
    [0, 0, 8, 1, 0, 2, 9, 0, 0],
    [7, 0, 0, 0, 0, 0, 0, 0, 8],
    [0, 0, 6, 7, 0, 8, 2, 0, 0],
    [0, 0, 2, 6, 0, 9, 5, 0, 0],
    [8, 0, 0, 2, 0, 3, 0, 0, 9],
    [0, 0, 5, 0, 1, 0, 3, 0, 0],
      ],
    ],
  },
};

function cloneBoard(board) {
  return board.map((row) => [...row]);
}

function createSudokuState(puzzleIndex = 0) {
  const config = SUDOKU_CONFIGS[state.sudokuSize];
  const puzzle = cloneBoard(config.puzzles[puzzleIndex % config.puzzles.length]);
  const steps = buildSudokuSteps(puzzle, config);

  return {
    size: config.size,
    boxRows: config.boxRows,
    boxCols: config.boxCols,
    puzzleIndex: puzzleIndex % config.puzzles.length,
    puzzle,
    board: cloneBoard(puzzle),
    fixed: new Set(getFixedKeys(puzzle)),
    steps,
    stepIndex: 0,
    currentStep: null,
    attempts: 0,
    backtracks: 0,
    recent: [],
  };
}

function getFixedKeys(board) {
  const keys = [];
  for (let row = 0; row < board.length; row += 1) {
    for (let col = 0; col < board.length; col += 1) {
      if (board[row][col]) {
        keys.push(`${row},${col}`);
      }
    }
  }
  return keys;
}

function buildSudokuSteps(puzzle, config) {
  const board = cloneBoard(puzzle);
  const steps = [];

  const solved = solveSudoku(board, steps, config);
  steps.push(solved
    ? { type: "solved", message: "完成しました。" }
    : { type: "failed", message: "解が見つかりませんでした。" });
  return steps;
}

function solveSudoku(board, steps, config) {
  const cell = findNextEmptyCell(board, config);
  if (!cell) {
    return true;
  }

  const candidates = getSudokuCandidates(board, cell.row, cell.col, config);
  steps.push({ type: "focus", row: cell.row, col: cell.col, candidates });

  for (let value = 1; value <= config.size; value += 1) {
    if (!candidates.includes(value)) {
      steps.push({ type: "conflict", row: cell.row, col: cell.col, value });
      continue;
    }

    board[cell.row][cell.col] = value;
    steps.push({ type: "try", row: cell.row, col: cell.col, value, candidates });

    if (solveSudoku(board, steps, config)) {
      return true;
    }

    board[cell.row][cell.col] = 0;
    steps.push({ type: "backtrack", row: cell.row, col: cell.col, value });
  }

  return false;
}

function findNextEmptyCell(board, config) {
  for (let row = 0; row < config.size; row += 1) {
    for (let col = 0; col < config.size; col += 1) {
      if (board[row][col] === 0) {
        return { row, col };
      }
    }
  }

  return null;
}

function getSudokuCandidates(board, row, col, config) {
  const used = new Set();
  for (let index = 0; index < config.size; index += 1) {
    used.add(board[row][index]);
    used.add(board[index][col]);
  }

  const boxRow = Math.floor(row / config.boxRows) * config.boxRows;
  const boxCol = Math.floor(col / config.boxCols) * config.boxCols;
  for (let r = boxRow; r < boxRow + config.boxRows; r += 1) {
    for (let c = boxCol; c < boxCol + config.boxCols; c += 1) {
      used.add(board[r][c]);
    }
  }

  return Array.from({ length: config.size }, (_, index) => index + 1).filter((value) => !used.has(value));
}

function buildSudokuBoard() {
  els.sudokuBoard.innerHTML = "";
  els.sudokuBoard.style.setProperty("--sudoku-size", state.sudokuSize);
  const config = SUDOKU_CONFIGS[state.sudokuSize];

  for (let row = 0; row < config.size; row += 1) {
    for (let col = 0; col < config.size; col += 1) {
      const cell = document.createElement("div");
      cell.className = getSudokuCellBaseClasses(row, col, config).join(" ");
      cell.dataset.row = row;
      cell.dataset.col = col;
      cell.setAttribute("role", "gridcell");
      cell.setAttribute("aria-label", `数独 ${row + 1}行 ${col + 1}列`);
      els.sudokuBoard.appendChild(cell);
    }
  }
}

function getSudokuCellBaseClasses(row, col, config) {
  const classNames = ["sudoku-cell"];
  if ((col + 1) % config.boxCols === 0) {
    classNames.push("is-box-right");
  }
  if (col + 1 === config.size) {
    classNames.push("is-row-end");
  }
  if ((row + 1) % config.boxRows === 0 && row + 1 !== config.size) {
    classNames.push("is-box-bottom");
  }
  return classNames;
}

function toggleWall(row, col) {
  if (state.running || state.finished) {
    return;
  }

  const fixed = (row === START.row && col === START.col) || (row === GOAL.row && col === GOAL.col);
  if (fixed) {
    return;
  }

  state.grid[row][col] = state.grid[row][col] === "wall" ? "open" : "wall";
  if (!hasPath(state.grid)) {
    state.grid[row][col] = state.grid[row][col] === "wall" ? "open" : "wall";
    setStatus("そこを塞ぐと目標へ行けません。");
  }
  resetSearch(false);
}

function resetSearch(createNewMaze = false) {
  pause();
  state.history = [];
  if (state.subject === "sudoku") {
    const nextIndex = createNewMaze && state.sudoku ? state.sudoku.puzzleIndex + 1 : state.sudoku?.puzzleIndex || 0;
    state.sudoku = createSudokuState(nextIndex);
    buildSudokuBoard();
    state.finished = false;
    setStatus("待機中");
    render();
    return;
  }

  if (state.subject === "knight") {
    const nextIndex = createNewMaze && state.knight ? state.knight.scenarioIndex + 1 : state.knight?.scenarioIndex || 0;
    state.knight = createKnightState(nextIndex);
    buildKnightBoard();
    state.finished = false;
    setStatus("待機中");
    render();
    return;
  }

  if (state.subject === "tree") {
    const targetId = createNewMaze ? null : state.tree?.targetId || els.treeTargetSelect.value;
    const blueprint = createNewMaze ? null : state.tree?.blueprint || null;
    state.tree = createTreeState(state.treeSize, targetId, blueprint);
    populateTreeTargets();
    buildTreeBoard();
    state.finished = false;
    setStatus("待機中");
    render();
    return;
  }

  if (state.subject === "island") {
    const nextIndex = createNewMaze && state.island ? state.island.scenarioIndex + 1 : state.island?.scenarioIndex || 0;
    state.island = createIslandState(nextIndex);
    buildIslandBoard();
    state.finished = false;
    setStatus("待機中");
    render();
    return;
  }

  if (createNewMaze || !state.grid.length) {
    state.grid = createMaze();
  }
  state.frontier = [START];
  state.visited = new Set();
  state.parents = new Map();
  state.current = null;
  state.solvedPath = [];
  state.finished = false;
  setStatus("待機中");
  render();
}

function clonePoint(cell) {
  return cell ? { ...cell } : null;
}

function clonePointList(cells) {
  return cells.map((cell) => ({ ...cell }));
}

function cloneSudokuSnapshot(sudoku) {
  return {
    board: sudoku.board.map((row) => [...row]),
    currentStep: sudoku.currentStep ? { ...sudoku.currentStep, candidates: sudoku.currentStep.candidates ? [...sudoku.currentStep.candidates] : undefined } : null,
    attempts: sudoku.attempts,
    backtracks: sudoku.backtracks,
    recent: sudoku.recent.map((step) => ({ ...step, candidates: step.candidates ? [...step.candidates] : undefined })),
  };
}

function restoreSudokuSnapshot(snapshot) {
  Object.assign(state.sudoku, {
    board: snapshot.board.map((row) => [...row]),
    currentStep: snapshot.currentStep ? { ...snapshot.currentStep, candidates: snapshot.currentStep.candidates ? [...snapshot.currentStep.candidates] : undefined } : null,
    attempts: snapshot.attempts,
    backtracks: snapshot.backtracks,
    recent: snapshot.recent.map((step) => ({ ...step, candidates: step.candidates ? [...step.candidates] : undefined })),
  });
}

function createHistorySnapshot() {
  const common = {
    subject: state.subject,
    finished: state.finished,
    status: els.statusText.textContent,
  };

  if (state.subject === "sudoku") {
    return { ...common, sudoku: cloneSudokuSnapshot(state.sudoku) };
  }

  if (state.subject === "knight") {
    return {
      ...common,
      knight: {
        frontier: clonePointList(state.knight.frontier),
        visited: new Set(state.knight.visited),
        parents: new Map(state.knight.parents),
        current: clonePoint(state.knight.current),
        solvedPath: clonePointList(state.knight.solvedPath),
      },
    };
  }

  if (state.subject === "tree") {
    return {
      ...common,
      tree: {
        frontier: [...state.tree.frontier],
        visited: new Set(state.tree.visited),
        parents: new Map(state.tree.parents),
        currentId: state.tree.currentId,
        foundPath: [...state.tree.foundPath],
        recent: state.tree.recent.map((node) => ({ ...node, children: [...node.children] })),
      },
    };
  }

  if (state.subject === "island") {
    return {
      ...common,
      island: {
        frontier: clonePointList(state.island.frontier),
        visited: new Set(state.island.visited),
        scannedWater: new Set(state.island.scannedWater),
        current: clonePoint(state.island.current),
        scanCurrent: clonePoint(state.island.scanCurrent),
        islandCount: state.island.islandCount,
        activeIsland: state.island.activeIsland,
        islandLabels: new Map(state.island.islandLabels),
        recent: state.island.recent.map((entry) => ({ ...entry, cell: clonePoint(entry.cell) })),
      },
    };
  }

  return {
    ...common,
    frontier: clonePointList(state.frontier),
    visited: new Set(state.visited),
    parents: new Map(state.parents),
    current: clonePoint(state.current),
    solvedPath: clonePointList(state.solvedPath),
  };
}

function pushHistorySnapshot() {
  state.history.push(createHistorySnapshot());
  state.history = state.history.slice(-240);
}

function restoreHistorySnapshot(snapshot) {
  state.finished = snapshot.finished;
  setStatus(snapshot.status);

  if (snapshot.subject === "sudoku") {
    restoreSudokuSnapshot(snapshot.sudoku);
  } else if (snapshot.subject === "knight") {
    Object.assign(state.knight, {
      frontier: clonePointList(snapshot.knight.frontier),
      visited: new Set(snapshot.knight.visited),
      parents: new Map(snapshot.knight.parents),
      current: clonePoint(snapshot.knight.current),
      solvedPath: clonePointList(snapshot.knight.solvedPath),
    });
  } else if (snapshot.subject === "tree") {
    Object.assign(state.tree, {
      frontier: [...snapshot.tree.frontier],
      visited: new Set(snapshot.tree.visited),
      parents: new Map(snapshot.tree.parents),
      currentId: snapshot.tree.currentId,
      foundPath: [...snapshot.tree.foundPath],
      recent: snapshot.tree.recent.map((node) => ({ ...node, children: [...node.children] })),
    });
  } else if (snapshot.subject === "island") {
    Object.assign(state.island, {
      frontier: clonePointList(snapshot.island.frontier),
      visited: new Set(snapshot.island.visited),
      scannedWater: new Set(snapshot.island.scannedWater),
      current: clonePoint(snapshot.island.current),
      scanCurrent: clonePoint(snapshot.island.scanCurrent),
      islandCount: snapshot.island.islandCount,
      activeIsland: snapshot.island.activeIsland,
      islandLabels: new Map(snapshot.island.islandLabels),
      recent: snapshot.island.recent.map((entry) => ({ ...entry, cell: clonePoint(entry.cell) })),
    });
  } else {
    state.frontier = clonePointList(snapshot.frontier);
    state.visited = new Set(snapshot.visited);
    state.parents = new Map(snapshot.parents);
    state.current = clonePoint(snapshot.current);
    state.solvedPath = clonePointList(snapshot.solvedPath);
  }
}

function stepBackward() {
  if (!state.history.length) {
    return;
  }

  pause();
  restoreHistorySnapshot(state.history.pop());
  render();
}

function stepSearch() {
  pushHistorySnapshot();

  if (state.subject === "sudoku") {
    stepSudoku();
    return;
  }

  if (state.subject === "knight") {
    stepKnight();
    return;
  }

  if (state.subject === "tree") {
    stepTree();
    return;
  }

  if (state.subject === "island") {
    stepIsland();
    return;
  }

  if (state.finished) {
    return;
  }

  if (!state.frontier.length) {
    state.finished = true;
    state.running = false;
    setStatus("経路が見つかりませんでした。");
    render();
    return;
  }

  const current = state.algorithm === "bfs" ? state.frontier.shift() : state.frontier.pop();
  const currentKey = keyOf(current);

  if (state.visited.has(currentKey)) {
    stepSearch();
    return;
  }

  state.current = current;
  state.visited.add(currentKey);

  if (current.row === GOAL.row && current.col === GOAL.col) {
    state.solvedPath = reconstructPath(current);
    state.finished = true;
    state.running = false;
    setStatus("到達しました。");
    render();
    return;
  }

  getTraversalNeighbors(current).forEach((next) => {
    const nextKey = keyOf(next);
    const alreadyQueued = state.frontier.some((item) => keyOf(item) === nextKey);
    if (!state.visited.has(nextKey) && !alreadyQueued) {
      state.parents.set(nextKey, currentKey);
      state.frontier.push(next);
    }
  });

  setStatus(`${cellLabel(current)} を探索中`);
  render();
}

function stepKnight() {
  if (state.finished || !state.knight) {
    return;
  }

  const knight = state.knight;
  if (!knight.frontier.length) {
    state.finished = true;
    state.running = false;
    setStatus("到達できませんでした。");
    render();
    return;
  }

  const current = state.algorithm === "bfs" ? knight.frontier.shift() : knight.frontier.pop();
  const currentKey = keyOf(current);

  if (knight.visited.has(currentKey)) {
    stepKnight();
    return;
  }

  knight.current = current;
  knight.visited.add(currentKey);

  if (current.row === knight.goal.row && current.col === knight.goal.col) {
    knight.solvedPath = reconstructKnightPath(current);
    state.finished = true;
    state.running = false;
    setStatus("到達しました。");
    render();
    return;
  }

  const neighbors = getKnightNeighbors(current);
  if (state.algorithm === "dfs") {
    neighbors.reverse();
  }

  neighbors.forEach((next) => {
    const nextKey = keyOf(next);
    const alreadyQueued = knight.frontier.some((item) => keyOf(item) === nextKey);
    if (!knight.visited.has(nextKey) && !alreadyQueued) {
      knight.parents.set(nextKey, currentKey);
      knight.frontier.push(next);
    }
  });

  setStatus(`${cellLabel(current)} から跳べるマスを確認中`);
  render();
}

function stepTree() {
  if (state.finished || !state.tree) {
    return;
  }

  const tree = state.tree;
  if (!tree.frontier.length) {
    state.finished = true;
    state.running = false;
    setStatus("見つかりませんでした。");
    render();
    return;
  }

  const currentId = state.algorithm === "bfs" ? tree.frontier.shift() : tree.frontier.pop();
  if (tree.visited.has(currentId)) {
    stepTree();
    return;
  }

  const current = tree.nodeMap.get(currentId);
  tree.currentId = currentId;
  tree.visited.add(currentId);
  tree.recent.unshift(current);
  tree.recent = tree.recent.slice(0, 18);

  if (currentId === tree.targetId) {
    tree.foundPath = reconstructTreePath(currentId);
    state.finished = true;
    state.running = false;
    setStatus(`${current.label} を見つけました。`);
    render();
    return;
  }

  const children = current.children.map((id) => tree.nodeMap.get(id)).filter(Boolean);
  if (state.algorithm === "dfs") {
    children.reverse();
  }

  children.forEach((child) => {
    if (!tree.visited.has(child.id) && !tree.frontier.includes(child.id)) {
      tree.parents.set(child.id, currentId);
      tree.frontier.push(child.id);
    }
  });

  setStatus(`${current.label} を確認中`);
  render();
}

function reconstructTreePath(targetId) {
  const path = [targetId];
  let cursor = targetId;

  while (state.tree.parents.has(cursor)) {
    cursor = state.tree.parents.get(cursor);
    path.push(cursor);
  }

  return path.reverse();
}

function stepIsland() {
  if (state.finished || !state.island) {
    return;
  }

  const island = state.island;
  if (!island.frontier.length) {
    const scan = getNextIslandScanCell();
    island.scanCurrent = scan;
    island.current = null;

    if (!scan) {
      state.finished = true;
      state.running = false;
      island.scanCurrent = null;
      setStatus(`島は ${island.islandCount} 個でした。`);
      render();
      return;
    }

    const scanKey = keyOf(scan);
    if (island.grid[scan.row][scan.col] !== "land") {
      island.scannedWater.add(scanKey);
      setStatus(`${cellLabel(scan)} は水。次を確認します。`);
      render();
      return;
    }

    if (island.visited.has(scanKey)) {
      setStatus(`${cellLabel(scan)} は調査済みの島です。`);
      render();
      return;
    }

    island.islandCount += 1;
    island.activeIsland = island.islandCount;
    island.frontier.push(scan);
    island.recent.unshift({ type: "発見", label: `島 ${island.islandCount}`, cell: scan });
    island.recent = island.recent.slice(0, 18);
    setStatus(`新しい島 ${island.islandCount} を発見。`);
    render();
    return;
  }

  const current = state.algorithm === "bfs" ? island.frontier.shift() : island.frontier.pop();
  const currentKey = keyOf(current);

  if (island.visited.has(currentKey) || island.grid[current.row][current.col] !== "land") {
    stepIsland();
    return;
  }

  island.current = current;
  island.scanCurrent = null;
  island.visited.add(currentKey);
  island.islandLabels.set(currentKey, island.activeIsland);

  const neighbors = getIslandNeighbors(current);
  if (state.algorithm === "dfs") {
    neighbors.reverse();
  }

  neighbors.forEach((next) => {
    const nextKey = keyOf(next);
    const alreadyQueued = island.frontier.some((item) => keyOf(item) === nextKey);
    if (island.grid[next.row][next.col] === "land" && !island.visited.has(nextKey) && !alreadyQueued) {
      island.frontier.push(next);
    }
  });

  island.recent.unshift({ type: "調査", label: `島 ${island.activeIsland}`, cell: current });
  island.recent = island.recent.slice(0, 18);
  setStatus(`${cellLabel(current)} の陸地を調査中`);
  render();
}

function getNextIslandScanCell() {
  const island = state.island;

  if (island.scanIndex >= ISLAND_WIDTH * ISLAND_HEIGHT) {
    return null;
  }

  const row = Math.floor(island.scanIndex / ISLAND_WIDTH);
  const col = island.scanIndex % ISLAND_WIDTH;
  island.scanIndex += 1;
  return { row, col };
}

function stepSudoku() {
  if (state.finished || !state.sudoku) {
    return;
  }

  const step = state.sudoku.steps[state.sudoku.stepIndex];
  if (!step) {
    state.finished = true;
    state.running = false;
    setStatus("完成しました。");
    render();
    return;
  }

  state.sudoku.currentStep = step;
  state.sudoku.stepIndex += 1;
  applySudokuStep(step);
  render();
}

function applySudokuStep(step) {
  if (step.type === "focus") {
    setStatus(`候補: ${step.candidates.join(", ") || "なし"}`);
  }

  if (step.type === "conflict") {
    state.sudoku.attempts += 1;
    setStatus(`${sudokuCellLabel(step)} に ${step.value} は置けません。`);
  }

  if (step.type === "try") {
    state.sudoku.attempts += 1;
    state.sudoku.board[step.row][step.col] = step.value;
    setStatus(`${sudokuCellLabel(step)} に ${step.value} を仮置き。`);
  }

  if (step.type === "backtrack") {
    state.sudoku.backtracks += 1;
    state.sudoku.board[step.row][step.col] = 0;
    setStatus(`${sudokuCellLabel(step)} の ${step.value} を取り消し。`);
  }

  if (step.type === "solved") {
    state.finished = true;
    state.running = false;
    setStatus(step.message);
  }

  if (step.type === "failed") {
    state.finished = true;
    state.running = false;
    setStatus(step.message);
  }

  if (step.type !== "focus" && step.type !== "solved" && step.type !== "failed") {
    state.sudoku.recent.unshift(step);
    state.sudoku.recent = state.sudoku.recent.slice(0, 18);
  }
}

function sudokuCellLabel(step) {
  return `(${step.row + 1}, ${step.col + 1})`;
}

function reconstructPath(goal) {
  const path = [goal];
  let cursor = keyOf(goal);

  while (state.parents.has(cursor)) {
    cursor = state.parents.get(cursor);
    const [row, col] = cursor.split(",").map(Number);
    path.push({ row, col });
  }

  return path.reverse();
}

function reconstructKnightPath(goal) {
  const path = [goal];
  let cursor = keyOf(goal);

  while (state.knight.parents.has(cursor)) {
    cursor = state.knight.parents.get(cursor);
    const [row, col] = cursor.split(",").map(Number);
    path.push({ row, col });
  }

  return path.reverse();
}

function play() {
  if (state.finished) {
    resetSearch(false);
  }
  if (state.running) {
    return;
  }

  state.running = true;
  runLoop();
}

function runLoop() {
  if (!state.running) {
    return;
  }

  stepSearch();
  if (state.running) {
    state.timerId = window.setTimeout(runLoop, getDelay());
  }
}

function pause() {
  state.running = false;
  if (state.timerId) {
    window.clearTimeout(state.timerId);
    state.timerId = null;
  }
}

// 自動再生をボタンで止めた場合は、次の描画を待たず操作可能な状態に戻す。
function pausePlayback() {
  pause();
  renderPlayback();
}

function setAlgorithm(value) {
  state.algorithm = value;
  resetSearch(false);
}

function setSubject(value) {
  pause();
  state.subject = value;
  if (state.subject === "sudoku" && !state.sudoku) {
    state.sudoku = createSudokuState(0);
  }
  if (state.subject === "knight" && !state.knight) {
    state.knight = createKnightState(0);
  }
  if (state.subject === "tree" && !state.tree) {
    state.tree = createTreeState(state.treeSize);
    populateTreeTargets();
  }
  if (state.subject === "island" && !state.island) {
    state.island = createIslandState(0);
  }
  resetSearch(false);
}

function setStatus(message) {
  els.statusText.textContent = message;
}

// 題材が変わっても、再生ボタンと右上の表示は同じ状態から更新する。
function renderPlayback() {
  const started = state.history.length > 0;
  els.playButton.disabled = state.running;
  els.pauseButton.disabled = !state.running;
  els.backButton.disabled = !started || (state.running && !desktopLayout.matches);
  els.stepButton.disabled = desktopLayout.matches && state.finished;

  if (!desktopLayout.matches) {
    return;
  }

  const phase = state.finished ? "finished" : state.running ? "running" : started ? "paused" : "ready";
  const { label, title, icon } = PLAYBACK_PHASES[phase];
  els.playbackToggle.querySelector("span").textContent = label;
  els.playbackToggle.querySelector("path").setAttribute("d", icon);
  els.searchPhase.textContent = title;

  if (phase === "ready") {
    els.searchMessage.textContent = state.subject === "sudoku" ? "空きマスを順に調べます"
      : state.subject === "tree" ? "根から探索します" : "開始位置から探索します";
  } else if (state.finished || state.subject === "sudoku") {
    els.searchMessage.textContent = els.statusText.textContent;
  } else {
    els.searchMessage.textContent = els.currentCell.textContent + " を確認";
  }
}

function render() {
  renderSubject();
  if (state.subject === "sudoku") {
    renderSudoku();
  } else if (state.subject === "knight") {
    renderKnight();
  } else if (state.subject === "tree") {
    renderTree();
  } else if (state.subject === "island") {
    renderIsland();
  } else {
    renderMaze();
  }
  renderPlayback();
  renderStructure();
}

function renderMaze() {
  const frontierKeys = new Set(state.frontier.map(keyOf));
  const pathKeys = new Set(state.solvedPath.map(keyOf));

  state.cells.forEach((cell) => {
    const row = Number(cell.dataset.row);
    const col = Number(cell.dataset.col);
    const point = { row, col };
    const key = keyOf(point);
    const classNames = ["maze-cell"];
    let text = "";

    if (state.grid[row][col] === "wall") {
      classNames.push("is-wall");
    }
    if (state.visited.has(key)) {
      classNames.push("is-visited");
    }
    if (frontierKeys.has(key)) {
      classNames.push("is-frontier");
    }
    if (pathKeys.has(key)) {
      classNames.push("is-path");
    }
    if (state.current && keyOf(state.current) === key && !state.finished) {
      classNames.push("is-current");
    }
    if (row === START.row && col === START.col) {
      classNames.push("is-start");
      text = "S";
    }
    if (row === GOAL.row && col === GOAL.col) {
      classNames.push("is-goal");
      text = "G";
    }

    cell.className = classNames.join(" ");
    cell.textContent = text;
  });

  const isBfs = state.algorithm === "bfs";
  els.currentLabel.textContent = "現在";
  els.visitedLabel.textContent = "探索済み";
  els.frontierLabel.textContent = isBfs ? "Queue内" : "Stack内";
  els.pathLabel.textContent = "経路長";
  els.structureTitle.textContent = isBfs ? "Queue" : "Stack";
  els.structureNote.textContent = isBfs
    ? "先頭の1マスだけを取り出して処理します。残りは待機中です。"
    : "末尾の1マスだけを取り出して処理します。残りは待機中です。";
  els.currentCell.textContent = state.current ? cellLabel(state.current) : "-";
  els.visitedCount.textContent = state.visited.size;
  els.frontierCount.textContent = state.frontier.length;
  els.pathLength.textContent = state.solvedPath.length ? String(state.solvedPath.length - 1) : "未確定";
}

function renderSubject() {
  const isMaze = state.subject === "maze";
  const isSudoku = state.subject === "sudoku";
  const isKnight = state.subject === "knight";
  const isTree = state.subject === "tree";
  const isIsland = state.subject === "island";
  els.mazePanel.classList.toggle("hidden", !isMaze);
  els.sudokuPanel.classList.toggle("hidden", !isSudoku);
  els.knightPanel.classList.toggle("hidden", !isKnight);
  els.treePanel.classList.toggle("hidden", !isTree);
  if (els.islandPanel) {
    els.islandPanel.classList.toggle("hidden", !isIsland);
  }
  els.sudokuSizeField.classList.toggle("hidden", !isSudoku);
  els.treeSizeField.classList.toggle("hidden", !isTree);
  els.treeTargetField.classList.toggle("hidden", !isTree);
  els.treeExpandField.classList.toggle("hidden", !isTree);
  els.searchShell.classList.toggle("is-tree-expanded", isTree && state.treeExpanded);
  els.algorithmTabs.classList.toggle("hidden", isSudoku);
  els.orderControls.classList.toggle("hidden", !isMaze);
  els.newMazeButton.textContent = isMaze ? "迷路生成" : isTree ? "木を生成" : "盤面変更";
}

function renderSudoku() {
  const sudoku = state.sudoku;
  const config = SUDOKU_CONFIGS[sudoku.size];
  const step = sudoku.currentStep;

  els.currentLabel.textContent = "注目マス";
  els.visitedLabel.textContent = "試行回数";
  els.frontierLabel.textContent = "候補";
  els.pathLabel.textContent = "戻った回数";
  els.currentCell.textContent = step && step.row !== undefined ? sudokuCellLabel(step) : "-";
  els.visitedCount.textContent = sudoku.attempts;
  els.frontierCount.textContent = step?.candidates ? step.candidates.join(", ") || "なし" : "-";
  els.pathLength.textContent = sudoku.backtracks;
  els.structureTitle.textContent = SUBJECTS.sudoku.title;
  els.structureNote.textContent = SUBJECTS.sudoku.note;

  els.sudokuBoard.querySelectorAll(".sudoku-cell").forEach((cell) => {
    const row = Number(cell.dataset.row);
    const col = Number(cell.dataset.col);
    const key = `${row},${col}`;
    const value = sudoku.board[row][col];
    const classNames = getSudokuCellBaseClasses(row, col, config);

    if (sudoku.fixed.has(key)) {
      classNames.push("is-given");
    }

    if (step && step.row === row && step.col === col && step.type === "focus") {
      classNames.push("is-current");
    } else if (step && step.row === row && step.col === col) {
      classNames.push(`is-${step.type}`);
    }

    cell.className = classNames.join(" ");
    cell.textContent = step && step.type === "conflict" && step.row === row && step.col === col
      ? step.value
      : value || "";
  });
}

function renderKnight() {
  const knight = state.knight;
  const frontierKeys = new Set(knight.frontier.map(keyOf));
  const pathKeys = new Set(knight.solvedPath.map(keyOf));
  const isBfs = state.algorithm === "bfs";

  els.currentLabel.textContent = "現在";
  els.visitedLabel.textContent = "探索済み";
  els.frontierLabel.textContent = isBfs ? "Queue内" : "Stack内";
  els.pathLabel.textContent = "手数";
  els.structureTitle.textContent = isBfs ? "Queue" : "Stack";
  els.structureNote.textContent = isBfs
    ? "先頭の1マスだけを取り出して処理します。残りは待機中です。"
    : "末尾の1マスだけを取り出して処理します。残りは待機中です。";
  els.currentCell.textContent = knight.current ? cellLabel(knight.current) : "-";
  els.visitedCount.textContent = knight.visited.size;
  els.frontierCount.textContent = knight.frontier.length;
  els.pathLength.textContent = knight.solvedPath.length ? String(knight.solvedPath.length - 1) : "未確定";

  knight.cells.forEach((cell) => {
    const row = Number(cell.dataset.row);
    const col = Number(cell.dataset.col);
    const point = { row, col };
    const key = keyOf(point);
    const classNames = ["knight-cell"];
    let text = "";

    if (knight.visited.has(key)) {
      classNames.push("is-visited");
    }
    if (frontierKeys.has(key)) {
      classNames.push("is-frontier");
    }
    if (pathKeys.has(key)) {
      classNames.push("is-path");
    }
    if (knight.current && keyOf(knight.current) === key && !state.finished) {
      classNames.push("is-current");
      text = "N";
    }
    if (row === knight.start.row && col === knight.start.col) {
      classNames.push("is-start");
      text = "S";
    }
    if (row === knight.goal.row && col === knight.goal.col) {
      classNames.push("is-goal");
      text = "G";
    }

    cell.className = classNames.join(" ");
    cell.textContent = text;
  });
}

function renderTree() {
  const tree = state.tree;
  const frontierSet = new Set(tree.frontier);
  const pathSet = new Set(tree.foundPath);
  const isBfs = state.algorithm === "bfs";
  const current = tree.currentId ? tree.nodeMap.get(tree.currentId) : null;
  const target = tree.nodeMap.get(tree.targetId);

  els.currentLabel.textContent = "現在";
  els.visitedLabel.textContent = "確認済み";
  els.frontierLabel.textContent = isBfs ? "Queue内" : "Stack内";
  els.pathLabel.textContent = "階層";
  els.structureTitle.textContent = isBfs ? "Queue" : "Stack";
  els.structureNote.textContent = isBfs
    ? "Queueの先頭を1つずつ確認します。残りは待機中です。"
    : "Stackの末尾を1つずつ確認します。残りは待機中です。";
  els.currentCell.textContent = current ? current.label : "-";
  els.visitedCount.textContent = tree.visited.size;
  els.frontierCount.textContent = tree.frontier.length;
  els.pathLength.textContent = target ? `${target.depth + 1}層` : "-";

  els.treeBoard.querySelectorAll(".tree-node").forEach((nodeEl) => {
    const id = nodeEl.dataset.id;
    const classNames = ["tree-node"];
    if (id === tree.rootId) {
      classNames.push("is-root");
    }
    if (id === tree.targetId) {
      classNames.push("is-target");
    }
    if (tree.visited.has(id)) {
      classNames.push("is-visited");
    }
    if (frontierSet.has(id)) {
      classNames.push("is-frontier");
    }
    if (pathSet.has(id)) {
      classNames.push("is-path");
    }
    if (id === tree.currentId && !state.finished) {
      classNames.push("is-current");
    }
    nodeEl.className = classNames.join(" ");
  });

  // 拡大した木が横に収まりきらない場合だけ、注目ノードを表示範囲に戻す。
  if (desktopLayout.matches && state.treeExpanded) {
    const panel = els.treePanel;
    const node = current || tree.nodeMap.get(tree.rootId);
    const x = els.treeBoard.clientWidth * node.x / 100;
    if (x < panel.scrollLeft + 48 || x > panel.scrollLeft + panel.clientWidth - 80) {
      panel.scrollLeft = x - panel.clientWidth / 2;
    }
  }

  els.treeBoard.querySelectorAll(".tree-edge").forEach((edge) => {
    const classNames = ["tree-edge"];
    if (pathSet.has(edge.dataset.from) && pathSet.has(edge.dataset.to)) {
      classNames.push("is-path");
    }
    edge.setAttribute("class", classNames.join(" "));
  });
}

function renderIsland() {
  const island = state.island;
  const frontierKeys = new Set(island.frontier.map(keyOf));
  const isBfs = state.algorithm === "bfs";

  els.currentLabel.textContent = "現在";
  els.visitedLabel.textContent = "調査済み";
  els.frontierLabel.textContent = isBfs ? "Queue内" : "Stack内";
  els.pathLabel.textContent = "島の数";
  els.structureTitle.textContent = isBfs ? "Queue" : "Stack";
  els.structureNote.textContent = isBfs
    ? "Queueの先頭を1つずつ調べます。残りは待機中です。"
    : "Stackの末尾を1つずつ調べます。残りは待機中です。";
  els.currentCell.textContent = island.current ? cellLabel(island.current) : island.scanCurrent ? cellLabel(island.scanCurrent) : "-";
  els.visitedCount.textContent = island.visited.size;
  els.frontierCount.textContent = island.frontier.length;
  els.pathLength.textContent = island.islandCount;

  island.cells.forEach((cell) => {
    const row = Number(cell.dataset.row);
    const col = Number(cell.dataset.col);
    const point = { row, col };
    const key = keyOf(point);
    const classNames = ["island-cell"];
    let text = "";

    if (island.grid[row][col] === "land") {
      classNames.push("is-land");
    }
    if (island.scannedWater.has(key)) {
      classNames.push("is-scanned");
    }
    if (island.visited.has(key)) {
      classNames.push("is-visited");
      text = String(island.islandLabels.get(key) || "");
    }
    if (frontierKeys.has(key)) {
      classNames.push("is-frontier");
      text = "?";
    }
    if (island.scanCurrent && keyOf(island.scanCurrent) === key && !state.finished) {
      classNames.push("is-scan-current");
    }
    if (island.current && keyOf(island.current) === key && !state.finished) {
      classNames.push("is-current");
      text = String(island.activeIsland);
    }

    cell.className = classNames.join(" ");
    cell.textContent = text;
  });
}

function appendStructureItem(label, index = 0) {
  const item = document.createElement("li");
  if (desktopLayout.matches) {
    const position = document.createElement("span");
    position.textContent = index === 0 ? "次" : (index + 1) + "番目";
    item.append(position, label);
  } else {
    item.textContent = index === 0 ? "次: " + label : label;
  }
  if (index === 0) {
    item.classList.add("is-next");
  }
  els.structureList.appendChild(item);
}

function renderStructure() {
  els.structureList.innerHTML = "";
  if (state.subject === "sudoku") {
    state.sudoku.recent.forEach((step) => {
      const item = document.createElement("li");
      const labels = {
        try: "仮置き",
        conflict: "矛盾",
        backtrack: "戻る",
      };
      item.textContent = `${labels[step.type] || step.type} ${sudokuCellLabel(step)}=${step.value}`;
      els.structureList.appendChild(item);
    });
    return;
  }

  if (desktopLayout.matches) {
    els.structureNote.textContent = state.algorithm === "bfs" ? "先入れ先出し" : "後入れ先出し";
  }

  if (state.subject === "knight") {
    const list = state.algorithm === "bfs" ? state.knight.frontier : [...state.knight.frontier].reverse();
    list.slice(0, 28).forEach((cell, index) => {
      appendStructureItem(cellLabel(cell), index);
    });

    if (list.length > 28) {
      const item = document.createElement("li");
      item.textContent = `+${list.length - 28}`;
      els.structureList.appendChild(item);
    }
    return;
  }

  if (state.subject === "island") {
    if (state.island.frontier.length) {
      const list = state.algorithm === "bfs" ? state.island.frontier : [...state.island.frontier].reverse();
      list.slice(0, 28).forEach((cell, index) => {
        appendStructureItem(cellLabel(cell), index);
      });
      return;
    }

    if (state.island.scanCurrent) {
      const item = document.createElement("li");
      item.textContent = `走査 ${cellLabel(state.island.scanCurrent)}`;
      els.structureList.appendChild(item);
    }

    state.island.recent.forEach((entry) => {
      const item = document.createElement("li");
      item.textContent = `${entry.type} ${entry.label} ${cellLabel(entry.cell)}`;
      els.structureList.appendChild(item);
    });
    return;
  }

  if (state.subject === "tree") {
    const list = state.algorithm === "bfs" ? state.tree.frontier : [...state.tree.frontier].reverse();
    list.slice(0, 28).forEach((id, index) => {
      const node = state.tree.nodeMap.get(id);
      appendStructureItem(node ? node.label : id, index);
    });

    if (list.length > 28) {
      const item = document.createElement("li");
      item.textContent = `+${list.length - 28}`;
      els.structureList.appendChild(item);
    }
    return;
  }

  const list = state.algorithm === "bfs" ? state.frontier : [...state.frontier].reverse();
  list.slice(0, 28).forEach((cell, index) => {
    appendStructureItem(cellLabel(cell), index);
  });

  if (list.length > 28) {
    const item = document.createElement("li");
    item.textContent = `+${list.length - 28}`;
    els.structureList.appendChild(item);
  }
}

function cacheElements() {
  [
    "playbackBar",
    "playbackToggle",
    "speedField",
    "stepControls",
    "boardActions",
    "searchPhase",
    "searchMessage",
    "settingsTab",
    "detailsTab",
    "settingsPanel",
    "detailsPanel",
    "statusPanel",
    "structurePanel",
    "mazeGrid",
    "searchShell",
    "mazePanel",
    "sudokuPanel",
    "knightPanel",
    "treePanel",
    "islandPanel",
    "sudokuBoard",
    "knightBoard",
    "treeBoard",
    "islandBoard",
    "subjectSelect",
    "sudokuSizeSelect",
    "sudokuSizeField",
    "treeSizeSelect",
    "treeSizeField",
    "treeTargetSelect",
    "treeTargetField",
    "treeExpandToggle",
    "treeExpandField",
    "algorithmTabs",
    "orderControls",
    "playButton",
    "pauseButton",
    "backButton",
    "stepButton",
    "resetButton",
    "newMazeButton",
    "bfsOrderSelect",
    "dfsOrderSelect",
    "speedSlider",
    "speedValue",
    "currentLabel",
    "visitedLabel",
    "frontierLabel",
    "pathLabel",
    "currentCell",
    "visitedCount",
    "frontierCount",
    "pathLength",
    "statusText",
    "structureTitle",
    "structureNote",
    "structureList",
    "infoModal",
    "infoModalBackdrop",
    "infoModalClose",
    "infoModalKicker",
    "infoModalTitle",
    "infoModalBody",
  ].forEach((id) => {
    els[id] = document.getElementById(id);
  });
}

// タブの切り替えでは探索や履歴に触れず、表示するパネルだけを変更する。
function selectPanel(selectedTab) {
  for (const tab of [els.settingsTab, els.detailsTab]) {
    const selected = tab === selectedTab;
    tab.setAttribute("aria-selected", String(selected));
    tab.tabIndex = selected ? 0 : -1;
    document.getElementById(tab.getAttribute("aria-controls")).classList.toggle("hidden", !selected);
  }
}

// 同じ操作部品を移動し、ウィンドウ幅を変えても値とイベントを引き継ぐ。
function syncLayout() {
  const desktop = desktopLayout.matches;
  if (desktop) {
    // 右欄には実際に使われる探索順を表示する。
    els.bfsOrderSelect.value = state.orders.bfs;
    els.dfsOrderSelect.value = state.orders.dfs;
    els.playbackBar.prepend(els.speedField, els.backButton);
    els.playbackBar.append(els.stepButton);
    els.boardActions.append(els.resetButton, els.newMazeButton);
    els.detailsPanel.append(els.statusPanel, els.structurePanel);
    selectPanel(els.detailsTab.getAttribute("aria-selected") === "true" ? els.detailsTab : els.settingsTab);
  } else {
    els.stepControls.prepend(els.resetButton, els.newMazeButton, els.backButton, els.stepButton);
    els.settingsPanel.append(els.speedField);
    els.boardActions.after(els.structurePanel, els.statusPanel);
    els.settingsPanel.classList.remove("hidden");
  }
  for (const panel of [els.settingsPanel, els.detailsPanel]) {
    if (desktop) {
      panel.setAttribute("role", "tabpanel");
      panel.setAttribute("aria-labelledby", panel === els.settingsPanel ? "settingsTab" : "detailsTab");
    } else {
      panel.removeAttribute("role");
      panel.removeAttribute("aria-labelledby");
    }
  }
}

function bindEvents() {
  desktopLayout.addEventListener("change", () => {
    syncLayout();
    render();
  });
  for (const tab of [els.settingsTab, els.detailsTab]) {
    tab.addEventListener("click", () => selectPanel(tab));
    tab.addEventListener("keydown", (event) => {
      const other = tab === els.settingsTab ? els.detailsTab : els.settingsTab;
      const next = { ArrowLeft: other, ArrowRight: other, Home: els.settingsTab, End: els.detailsTab }[event.key];
      if (next) {
        event.preventDefault();
        selectPanel(next);
        next.focus();
      }
    });
  }
  els.playbackToggle.addEventListener("click", () => {
    if (state.running) {
      pausePlayback();
    } else {
      play();
    }
  });
  els.subjectSelect.addEventListener("change", (event) => setSubject(event.target.value));
  els.sudokuSizeSelect.addEventListener("change", (event) => {
    state.sudokuSize = Number(event.target.value);
    state.sudoku = null;
    resetSearch(false);
  });
  els.treeSizeSelect.addEventListener("change", (event) => {
    state.treeSize = event.target.value;
    state.tree = createTreeState(state.treeSize);
    populateTreeTargets();
    resetSearch(false);
  });
  els.treeTargetSelect.addEventListener("change", (event) => {
    state.tree = createTreeState(state.treeSize, event.target.value, state.tree?.blueprint || null);
    resetSearch(false);
  });
  els.treeExpandToggle.addEventListener("change", (event) => {
    state.treeExpanded = event.target.checked;
    render();
  });
  document.querySelectorAll('input[name="algorithm"]').forEach((input) => {
    input.addEventListener("change", (event) => setAlgorithm(event.target.value));
  });

  els.bfsOrderSelect.addEventListener("change", (event) => {
    state.orders.bfs = event.target.value;
    resetSearch(false);
  });
  els.dfsOrderSelect.addEventListener("change", (event) => {
    state.orders.dfs = event.target.value;
    resetSearch(false);
  });
  infoModal = window.setupInfoModal({
    modal: els.infoModal,
    backdrop: els.infoModalBackdrop,
    closeButton: els.infoModalClose,
  });
  document.querySelectorAll("[data-info]").forEach((button) => {
    button.addEventListener("click", () => showInfoModal(button.dataset.info, button));
  });
  els.playButton.addEventListener("click", play);
  els.pauseButton.addEventListener("click", pausePlayback);
  els.backButton.addEventListener("click", stepBackward);
  els.stepButton.addEventListener("click", () => {
    pause();
    stepSearch();
  });
  els.resetButton.addEventListener("click", () => resetSearch(false));
  els.newMazeButton.addEventListener("click", () => resetSearch(true));
  els.speedSlider.addEventListener("input", (event) => {
    state.speed = Number(event.target.value);
    els.speedValue.textContent = state.speed;
    els.speedSlider.style.setProperty("--slider-fill", ((state.speed - 1) / 99) * 100 + "%");
  });
}

let infoModal = null;

function showInfoModal(type, trigger) {
  const content = INFO_CONTENT[type];
  if (!content) {
    return;
  }

  els.infoModalKicker.textContent = content.kicker || "説明";
  els.infoModalTitle.textContent = content.title;
  els.infoModalBody.innerHTML = content.body;
  if (infoModal) infoModal.open(trigger);
}

function initPage() {
  cacheElements();
  bindEvents();
  syncLayout();
  buildMaze();
  buildSudokuBoard();
  state.knight = createKnightState(0);
  buildKnightBoard();
  state.tree = createTreeState(state.treeSize);
  populateTreeTargets();
  buildTreeBoard();
  if (els.islandBoard) {
    state.island = createIslandState(0);
    buildIslandBoard();
  }
  resetSearch(true);
}

onReady(initPage);
