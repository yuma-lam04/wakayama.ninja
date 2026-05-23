const WIDTH = 17;
const HEIGHT = 13;
const START = { row: 1, col: 1 };
const GOAL = { row: 11, col: 15 };

const state = {
  algorithm: "bfs",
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
  const grid = Array.from({ length: HEIGHT }, (_, row) =>
    Array.from({ length: WIDTH }, (_, col) => {
      const edge = row === 0 || row === HEIGHT - 1 || col === 0 || col === WIDTH - 1;
      return edge ? "wall" : "open";
    })
  );

  const walls = [
    [2, 2], [2, 3], [2, 4], [2, 5], [2, 8], [2, 9], [2, 10], [2, 11],
    [3, 5], [4, 5], [5, 5], [6, 5], [8, 5], [9, 5], [10, 5],
    [4, 2], [4, 3], [4, 8], [4, 9], [4, 10], [4, 13], [4, 14],
    [6, 7], [6, 8], [6, 9], [6, 10], [6, 11], [6, 13],
    [7, 2], [7, 3], [7, 4], [8, 9], [9, 9], [10, 9],
    [9, 11], [9, 12], [9, 13], [10, 13],
  ];

  walls.forEach(([row, col]) => {
    grid[row][col] = "wall";
  });

  addRandomWalls(grid, 18);
  grid[START.row][START.col] = "open";
  grid[GOAL.row][GOAL.col] = "open";
  ensurePath(grid);
  return grid;
}

function ensurePath(grid) {
  const path = [
    [1, 1], [1, 2], [1, 3], [1, 4], [1, 5], [1, 6], [1, 7],
    [2, 7], [3, 7], [4, 7], [5, 7], [5, 8], [5, 9], [5, 10],
    [5, 11], [5, 12], [6, 12], [7, 12], [8, 12], [8, 13],
    [8, 14], [8, 15], [9, 15], [10, 15], [11, 15],
  ];

  path.forEach(([row, col]) => {
    grid[row][col] = "open";
  });
}

function addRandomWalls(grid, count) {
  let placed = 0;
  let guard = 0;

  while (placed < count && guard < 400) {
    guard += 1;
    const row = 1 + Math.floor(Math.random() * (HEIGHT - 2));
    const col = 1 + Math.floor(Math.random() * (WIDTH - 2));
    const fixed = (row === START.row && col === START.col) || (row === GOAL.row && col === GOAL.col);

    if (!fixed && grid[row][col] === "open") {
      grid[row][col] = "wall";
      if (hasPath(grid)) {
        placed += 1;
      } else {
        grid[row][col] = "open";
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
  return [
    getCell(cell.row - 1, cell.col),
    getCell(cell.row, cell.col + 1),
    getCell(cell.row + 1, cell.col),
    getCell(cell.row, cell.col - 1),
  ].filter((next) => next && grid[next.row][next.col] !== "wall");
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

  getNeighbors(current).forEach((next) => {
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
  els.structureNote.textContent = isBfs ? "先に入ったセルから取り出します。" : "最後に入ったセルから取り出します。";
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
  ].forEach((id) => {
    els[id] = document.getElementById(id);
  });
}

function bindEvents() {
  document.querySelectorAll('input[name="algorithm"]').forEach((input) => {
    input.addEventListener("change", (event) => setAlgorithm(event.target.value));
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

function initPage() {
  cacheElements();
  bindEvents();
  buildMaze();
  resetSearch(true);
}

onReady(initPage);
