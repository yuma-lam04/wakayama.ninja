const WIDTH = 17;
const HEIGHT = 13;
const START = { row: 1, col: 1 };
const GOAL = { row: 11, col: 15 };

const DIRECTIONS = {
  U: { row: -1, col: 0 },
  R: { row: 0, col: 1 },
  D: { row: 1, col: 0 },
  L: { row: 0, col: -1 },
};

const ORDER_LABELS = {
  URDL: "上 → 右 → 下 → 左",
  RDLU: "右 → 下 → 左 → 上",
  DRUL: "下 → 右 → 上 → 左",
  LURD: "左 → 上 → 右 → 下",
  random: "ランダム",
};

const INFO_CONTENT = {
  bfs: {
    title: "BFS 隣接順で変わること",
    body: `
      <section>
        <h3>何が変わるか</h3>
        <p>BFSは近い距離から順番に広がる探索です。隣接順を変えると、同じ距離にある候補をどの順でQueueへ入れるかが変わります。</p>
      </section>
      <section>
        <h3>特徴</h3>
        <ul>
          <li>距離の層ごとに広がる性質は変わりません。</li>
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
};

const state = {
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
};

const els = {};

const keyOf = (cell) => `${cell.row},${cell.col}`;

function getDelay() {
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

function stepSearch() {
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

function setAlgorithm(value) {
  state.algorithm = value;
  resetSearch(false);
}

function setStatus(message) {
  els.statusText.textContent = message;
}

function render() {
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
  els.structureTitle.textContent = isBfs ? "Queue" : "Stack";
  els.structureNote.textContent = isBfs
    ? `${ORDER_LABELS[state.orders.bfs]} で同じ距離の候補を入れます。`
    : `${ORDER_LABELS[state.orders.dfs]} を優先して深く進みます。`;
  els.currentCell.textContent = state.current ? cellLabel(state.current) : "-";
  els.visitedCount.textContent = state.visited.size;
  els.frontierCount.textContent = state.frontier.length;
  els.pathLength.textContent = state.solvedPath.length ? String(state.solvedPath.length - 1) : "未確定";
  els.playButton.disabled = state.running;
  els.pauseButton.disabled = !state.running;
  renderStructure();
}

function renderStructure() {
  els.structureList.innerHTML = "";
  const list = state.algorithm === "bfs" ? state.frontier : [...state.frontier].reverse();
  list.slice(0, 28).forEach((cell) => {
    const item = document.createElement("li");
    item.textContent = cellLabel(cell);
    els.structureList.appendChild(item);
  });

  if (list.length > 28) {
    const item = document.createElement("li");
    item.textContent = `+${list.length - 28}`;
    els.structureList.appendChild(item);
  }
}

function cacheElements() {
  [
    "mazeGrid",
    "playButton",
    "pauseButton",
    "stepButton",
    "resetButton",
    "newMazeButton",
    "bfsOrderSelect",
    "dfsOrderSelect",
    "speedSlider",
    "speedValue",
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
    "infoModalTitle",
    "infoModalBody",
    "infoModalAction",
  ].forEach((id) => {
    els[id] = document.getElementById(id);
  });
}

function bindEvents() {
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
  document.querySelectorAll("[data-info]").forEach((button) => {
    button.addEventListener("click", () => showInfoModal(button.dataset.info));
  });
  els.infoModalBackdrop.addEventListener("click", hideInfoModal);
  els.infoModalClose.addEventListener("click", hideInfoModal);
  els.infoModalAction.addEventListener("click", hideInfoModal);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !els.infoModal.classList.contains("hidden")) {
      hideInfoModal();
    }
  });
  els.playButton.addEventListener("click", play);
  els.pauseButton.addEventListener("click", pause);
  els.stepButton.addEventListener("click", () => {
    pause();
    stepSearch();
  });
  els.resetButton.addEventListener("click", () => resetSearch(false));
  els.newMazeButton.addEventListener("click", () => resetSearch(true));
  els.speedSlider.addEventListener("input", (event) => {
    state.speed = Number(event.target.value);
    els.speedValue.textContent = state.speed;
  });
}

function showInfoModal(type) {
  const content = INFO_CONTENT[type];
  if (!content) {
    return;
  }

  els.infoModalTitle.textContent = content.title;
  els.infoModalBody.innerHTML = content.body;
  els.infoModal.classList.remove("hidden");
  els.infoModalClose.focus();
}

function hideInfoModal() {
  els.infoModal.classList.add("hidden");
}

function initPage() {
  cacheElements();
  bindEvents();
  buildMaze();
  resetSearch(true);
}

onReady(initPage);
