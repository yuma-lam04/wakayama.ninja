const STORAGE_KEY = "roulette-items";
const OPTION_STORAGE_KEY = "roulette-options";
const MAX_ITEMS = 20;
const COLORS = [
  "#FFD280", "#FFCC66", "#FFC857", "#FFC94C",
  "#FFC76A", "#FFC15E", "#FFBE55", "#FFBF69",
  "#FDBA3B", "#FFB84D", "#FFB347", "#F6B24A",
  "#F5B041", "#FFAD3D", "#FFAB40", "#FFAA1A",
  "#FFA733", "#FFB000", "#F9A825", "#F8A12A",
  "#F5A623", "#FF9F1C", "#FF9933", "#E88A00",
];
const GRADIENT_COLORS = ["#FFD280", "#FFC857", "#FFBF69", "#FFB347", "#FFAA1A", "#F5A623", "#FF9933", "#E88A00"];

const TAU = Math.PI * 2;
const POINTER_ANGLE = -Math.PI / 2;
const STEM_BASE_ANGLE = POINTER_ANGLE;
const MIN_LABEL_FONT_SIZE = 7;
const MAX_LABEL_FONT_SIZE = 17;
const SETTLED_PROGRESS = 0.9;
const SETTLED_REMAINING_RADIANS = 0.018;

const state = {
  items: [],
  history: [],
  rotation: 0,
  spinning: false,
  highlightedId: null,
  openColorId: null,
  toastTimer: 0,
  removeWinnerAfterSpin: false,
  displaySegments: null,
};

let canvas;
let ctx;
let wheelWrap;
let spinButton;
let spinNote;
let resultArea;
let resultText;
let historyList;
let emptyHistoryText;
let clearHistoryButton;
let itemList;
let addItemButton;
let itemCountText;
let removeWinnerToggle;
let toast;

function createId() {
  if (window.crypto && typeof window.crypto.randomUUID === "function") {
    return window.crypto.randomUUID();
  }
  return `item-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function normalizeRatio(value) {
  const ratio = Number.parseFloat(value);
  return Number.isFinite(ratio) && ratio > 0 ? ratio : 1;
}

function normalizeColor(value) {
  const color = String(value || "").toUpperCase();
  return /^#[0-9A-F]{6}$/.test(color) ? color : "";
}

function pickAvailableColor(usedColors) {
  return COLORS.find((color) => !usedColors.has(color)) || COLORS[0];
}

function hexToRgb(color) {
  return {
    r: Number.parseInt(color.slice(1, 3), 16),
    g: Number.parseInt(color.slice(3, 5), 16),
    b: Number.parseInt(color.slice(5, 7), 16),
  };
}

function rgbToHex({ r, g, b }) {
  return `#${[r, g, b].map((value) => Math.round(value).toString(16).padStart(2, "0")).join("")}`.toUpperCase();
}

function mixColor(start, end, amount) {
  const from = hexToRgb(start);
  const to = hexToRgb(end);
  return rgbToHex({
    r: from.r + (to.r - from.r) * amount,
    g: from.g + (to.g - from.g) * amount,
    b: from.b + (to.b - from.b) * amount,
  });
}

function getGradientColor(amount) {
  const value = Math.max(0, Math.min(1, amount));
  const scaled = value * (GRADIENT_COLORS.length - 1);
  const index = Math.min(GRADIENT_COLORS.length - 2, Math.floor(scaled));
  return mixColor(GRADIENT_COLORS[index], GRADIENT_COLORS[index + 1], scaled - index);
}

function getGradientPositionFromColor(color) {
  const normalized = normalizeColor(color);
  if (!normalized) {
    return 0.5;
  }

  const target = hexToRgb(normalized);
  let bestPosition = 0.5;
  let bestDistance = Number.POSITIVE_INFINITY;

  for (let step = 0; step <= 100; step += 1) {
    const position = step / 100;
    const candidate = hexToRgb(getGradientColor(position));
    const distance =
      (candidate.r - target.r) ** 2
      + (candidate.g - target.g) ** 2
      + (candidate.b - target.b) ** 2;
    if (distance < bestDistance) {
      bestDistance = distance;
      bestPosition = position;
    }
  }

  return bestPosition;
}

function getColorFromWheelEvent(event, wheel) {
  const rect = wheel.getBoundingClientRect();
  const centerX = rect.left + rect.width / 2;
  const centerY = rect.bottom + rect.width * 0.03;
  const angle = Math.atan2(event.clientY - centerY, event.clientX - centerX);
  const clamped = Math.max(-Math.PI, Math.min(0, angle));
  const position = (clamped + Math.PI) / Math.PI;
  return {
    color: getGradientColor(position),
    position,
  };
}

function sanitizeItems(items) {
  if (!Array.isArray(items)) {
    return [];
  }

  const usedColors = new Set();

  return items
    .slice(0, MAX_ITEMS)
    .map((item) => {
      const savedColor = normalizeColor(item.color);
      const color = savedColor && !usedColors.has(savedColor)
        ? savedColor
        : pickAvailableColor(usedColors);
      usedColors.add(color);

      return {
        id: typeof item.id === "string" && item.id ? item.id : createId(),
        label: typeof item.label === "string" ? item.label : "",
        ratio: normalizeRatio(item.ratio),
        color,
        colorPosition: Number.isFinite(item.colorPosition)
          ? Math.max(0, Math.min(1, item.colorPosition))
          : getGradientPositionFromColor(color),
      };
    });
}

function loadItems() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    return [];
  }

  try {
    return sanitizeItems(JSON.parse(raw));
  } catch (error) {
    console.warn("roulette-items could not be parsed", error);
    return [];
  }
}

function saveItems() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.items));
}

function getWeightedItems() {
  return state.items.map((item) => ({
    ...item,
    weight: normalizeRatio(item.ratio),
  }));
}

function getUsedColors(exceptId) {
  return new Set(
    state.items
      .filter((item) => item.id !== exceptId)
      .map((item) => normalizeColor(item.color))
      .filter(Boolean)
  );
}

function getSegments() {
  const weighted = getWeightedItems();
  const total = weighted.reduce((sum, item) => sum + item.weight, 0);
  let cursor = 0;

  return weighted.map((item, index) => {
    const span = total > 0 ? (item.weight / total) * TAU : 0;
    const segment = {
      ...item,
      color: normalizeColor(item.color) || COLORS[index % COLORS.length],
      start: cursor,
      end: cursor + span,
      span,
    };
    cursor += span;
    return segment;
  });
}

function truncateLabel(label) {
  const chars = Array.from(label.trim());
  if (chars.length <= 32) {
    return chars.join("");
  }
  return `${chars.slice(0, 31).join("")}…`;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function loadOptions() {
  const raw = localStorage.getItem(OPTION_STORAGE_KEY);
  if (!raw) {
    return;
  }

  try {
    const options = JSON.parse(raw);
    state.removeWinnerAfterSpin = Boolean(options.removeWinnerAfterSpin);
  } catch (error) {
    console.warn("roulette-options could not be parsed", error);
  }
}

function saveOptions() {
  localStorage.setItem(OPTION_STORAGE_KEY, JSON.stringify({
    removeWinnerAfterSpin: state.removeWinnerAfterSpin,
  }));
}

function setupCanvasSize() {
  const size = Math.max(240, Math.round(canvas.getBoundingClientRect().width));
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(size * dpr);
  canvas.height = Math.round(size * dpr);
  canvas.style.width = `${size}px`;
  canvas.style.height = `${size}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return size;
}

function drawMikanShell(cx, cy, radius) {
  const peel = radius * 0.095;
  const pith = radius * 0.038;

  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, TAU);
  ctx.fillStyle = "#E88A00";
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx, cy, radius - peel * 0.42, 0, TAU);
  ctx.strokeStyle = "#FF9900";
  ctx.lineWidth = peel;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, radius - peel - pith * 0.5, 0, TAU);
  ctx.strokeStyle = "#FFF8F0";
  ctx.lineWidth = pith;
  ctx.stroke();
}

function drawMikanStem(cx, cy, radius, rotation) {
  const angle = STEM_BASE_ANGLE + rotation;
  const markRadius = radius * 0.94;
  const x = cx + Math.cos(angle) * markRadius;
  const y = cy + Math.sin(angle) * markRadius;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle + Math.PI / 2 + 0.34);
  ctx.beginPath();
  ctx.ellipse(0, 0, radius * 0.13, radius * 0.055, 0, 0, TAU);
  ctx.fillStyle = "#4A7C59";
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-radius * 0.095, 0);
  ctx.quadraticCurveTo(0, -radius * 0.014, radius * 0.095, 0);
  ctx.strokeStyle = "#E8F0EA";
  ctx.lineWidth = Math.max(1, radius * 0.008);
  ctx.stroke();
  ctx.restore();
}

function drawEmptyWheel(cx, cy, radius) {
  drawMikanShell(cx, cy, radius);

  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.73, 0, TAU);
  ctx.fillStyle = "#FFF3E0";
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.09, 0, TAU);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();

  ctx.fillStyle = "#6B7280";
  ctx.font = "700 15px 'Noto Sans JP', sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("項目を追加してください", cx, cy);
  drawMikanStem(cx, cy, radius, state.rotation);
}

function drawSegmentText(segment, cx, cy, innerRadius) {
  const label = truncateLabel(segment.label);
  if (!label) {
    return;
  }

  const angle = segment.start + segment.span / 2 + state.rotation;
  const textRadius = innerRadius * 0.58;
  const x = cx + Math.cos(angle) * textRadius;
  const y = cy + Math.sin(angle) * textRadius;
  const chars = Array.from(label);
  const chordSpace = Math.max(10, 2 * textRadius * Math.sin(Math.min(segment.span, Math.PI) / 2) * 0.72);
  const radialSpace = innerRadius * 0.72;
  const sizeByLength = radialSpace / Math.max(1, chars.length * 0.96);
  const sizeByThickness = chordSpace * 0.82;
  let fontSize = clamp(Math.min(MAX_LABEL_FONT_SIZE, sizeByLength, sizeByThickness), MIN_LABEL_FONT_SIZE, MAX_LABEL_FONT_SIZE);
  let visibleLabel = label;

  ctx.font = `700 ${fontSize}px 'Noto Sans JP', sans-serif`;
  while (fontSize > MIN_LABEL_FONT_SIZE && ctx.measureText(visibleLabel).width > radialSpace) {
    fontSize -= 0.5;
    ctx.font = `700 ${fontSize}px 'Noto Sans JP', sans-serif`;
  }

  while (ctx.measureText(visibleLabel).width > radialSpace && visibleLabel.length > 1) {
    visibleLabel = `${Array.from(visibleLabel).slice(0, -2).join("")}…`;
  }

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle + Math.PI);
  ctx.fillStyle = "#5A3300";
  ctx.font = `700 ${fontSize}px 'Noto Sans JP', sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(visibleLabel, 0, 0);
  ctx.restore();
}

function drawWheel() {
  const size = setupCanvasSize();
  const cx = size / 2;
  const cy = size / 2;
  const radius = size * 0.47;
  const peel = radius * 0.095;
  const pith = radius * 0.038;
  const innerRadius = radius - peel - pith;
  const centerRadius = radius * 0.09;
  const segments = state.displaySegments || getSegments();

  ctx.clearRect(0, 0, size, size);

  if (segments.length === 0) {
    drawEmptyWheel(cx, cy, radius);
    return;
  }

  drawMikanShell(cx, cy, radius);

  segments.forEach((segment) => {
    const isHighlighted = segment.id === state.highlightedId;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, innerRadius, segment.start + state.rotation, segment.end + state.rotation);
    ctx.closePath();
    ctx.fillStyle = isHighlighted ? "#FFF1A8" : segment.color;
    ctx.fill();
    ctx.strokeStyle = "#FFE8C8";
    ctx.lineWidth = 3;
    ctx.stroke();
  });

  segments.forEach((segment) => drawSegmentText(segment, cx, cy, innerRadius));

  ctx.beginPath();
  ctx.arc(cx, cy, centerRadius, 0, TAU);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  ctx.strokeStyle = "#FFE8C8";
  ctx.lineWidth = 2;
  ctx.stroke();

  drawMikanStem(cx, cy, radius, state.rotation);
}

function renderItems() {
  itemList.innerHTML = "";

  state.items.forEach((item) => {
    const row = document.createElement("div");
    row.className = "item-row";
    row.dataset.id = item.id;

    const labelInput = document.createElement("input");
    labelInput.type = "text";
    labelInput.placeholder = "項目名";
    labelInput.value = item.label;
    labelInput.disabled = state.spinning;
    labelInput.addEventListener("input", () => {
      item.label = labelInput.value;
      saveItems();
      deleteButton.setAttribute("aria-label", `${item.label || "この項目"} を削除`);
      drawWheel();
    });

    const ratioInput = document.createElement("input");
    ratioInput.type = "number";
    ratioInput.min = "0.1";
    ratioInput.step = "0.1";
    ratioInput.placeholder = "1";
    ratioInput.className = "ratio-input";
    ratioInput.value = String(item.ratio);
    ratioInput.disabled = state.spinning;
    ratioInput.addEventListener("input", () => {
      item.ratio = normalizeRatio(ratioInput.value);
      saveItems();
      drawWheel();
    });

    const colorButton = document.createElement("button");
    colorButton.type = "button";
    colorButton.className = "color-button";
    colorButton.disabled = state.spinning;
    colorButton.setAttribute("aria-label", `${item.label || "この項目"} の色を変更`);
    colorButton.setAttribute("aria-expanded", String(state.openColorId === item.id));
    colorButton.style.setProperty("--item-color", normalizeColor(item.color) || COLORS[0]);
    colorButton.addEventListener("click", () => {
      state.openColorId = state.openColorId === item.id ? null : item.id;
      renderItems();
    });

    const colorPopover = document.createElement("div");
    colorPopover.className = "color-popover";
    colorPopover.classList.toggle("hidden", state.openColorId !== item.id);

    const colorGrid = document.createElement("div");
    colorGrid.className = "color-grid";

    const colorWheel = document.createElement("button");
    colorWheel.type = "button";
    colorWheel.className = "color-wheel";
    colorWheel.disabled = state.spinning;
    colorWheel.setAttribute("aria-label", "半円グラデーションから色を選択");
    const colorWheelHole = document.createElement("span");
    colorWheelHole.className = "color-wheel-hole";
    const colorWheelMarker = document.createElement("span");
    colorWheelMarker.className = "color-wheel-marker";
    colorWheelMarker.style.setProperty("--marker-angle", `${-180 + (item.colorPosition || 0) * 180}deg`);
    colorWheel.append(colorWheelHole);
    colorWheel.append(colorWheelMarker);
    colorWheel.addEventListener("click", (event) => {
      selectColor(getColorFromWheelEvent(event, colorWheel), { keepOpen: true });
    });

    function selectColor(selection, options = {}) {
      const color = typeof selection === "string" ? selection : selection.color;
      item.color = color;
      item.colorPosition = typeof selection === "string"
        ? getGradientPositionFromColor(color)
        : selection.position;
      state.openColorId = options.keepOpen ? item.id : null;
      saveItems();
      update();
    }

    COLORS.forEach((color) => {
      const isUsed = getUsedColors(item.id).has(color);
      const swatch = document.createElement("button");
      swatch.type = "button";
      swatch.className = "color-swatch";
      swatch.disabled = state.spinning || isUsed;
      swatch.style.setProperty("--swatch-color", color);
      swatch.setAttribute("aria-label", `${color} を選択`);
      swatch.setAttribute("aria-pressed", String(normalizeColor(item.color) === color));
      swatch.addEventListener("click", () => {
        if (isUsed) {
          return;
        }
        selectColor(color);
      });
      colorGrid.append(swatch);

    });

    colorPopover.append(colorGrid, colorWheel);

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.className = "delete-button";
    deleteButton.textContent = "×";
    deleteButton.disabled = state.spinning || state.items.length < 2;
    deleteButton.setAttribute("aria-label", `${item.label || "この項目"} を削除`);
    deleteButton.addEventListener("click", () => removeItem(item.id));

    row.append(labelInput, ratioInput, colorButton, deleteButton, colorPopover);
    itemList.append(row);
  });
}

function renderHistory() {
  historyList.innerHTML = "";
  emptyHistoryText.classList.toggle("hidden", state.history.length > 0);
  clearHistoryButton.disabled = state.spinning || state.history.length === 0;

  state.history.forEach((label, index) => {
    const entry = document.createElement("li");
    entry.textContent = label || "名称未設定";
    entry.value = index + 1;
    historyList.append(entry);
  });
}

function updateControls() {
  const canSpin = state.items.length >= 2 && !state.spinning;
  spinButton.disabled = !canSpin;
  addItemButton.disabled = state.spinning || state.items.length >= MAX_ITEMS;
  removeWinnerToggle.disabled = state.spinning;
  itemCountText.textContent = `${state.items.length} / ${MAX_ITEMS}`;
  wheelWrap.setAttribute("aria-busy", String(state.spinning));

  if (state.spinning) {
    spinNote.textContent = "みかん回転中...";
  } else if (state.items.length === 0) {
    spinNote.textContent = "項目を2つ以上設定してください";
  } else if (state.items.length === 1) {
    spinNote.textContent = "2つ以上の項目が必要です";
  } else {
    spinNote.textContent = "あなたの運命をみかんに委ねよう";
  }
}

function update() {
  renderItems();
  renderHistory();
  updateControls();
  drawWheel();
}

function showToast(message) {
  toast.textContent = message;
  window.clearTimeout(state.toastTimer);
  state.toastTimer = window.setTimeout(() => {
    toast.textContent = "";
  }, 2600);
}

function addItem() {
  if (state.items.length >= MAX_ITEMS) {
    showToast("項目は20件までです。みかんの房にも限界があります。");
    return;
  }

  const item = {
    id: createId(),
    label: "",
    ratio: 1,
    color: pickAvailableColor(getUsedColors()),
  };
  item.colorPosition = getGradientPositionFromColor(item.color);
  state.items.push(item);
  saveItems();
  update();

  const input = itemList.querySelector(`[data-id="${item.id}"] input`);
  if (input) {
    input.focus();
  }
}

function removeItem(id) {
  if (state.items.length < 2 || state.spinning) {
    return;
  }
  state.items = state.items.filter((item) => item.id !== id);
  saveItems();
  update();
}

function normalizeAngle(angle) {
  return ((angle % TAU) + TAU) % TAU;
}

function getSegmentAtPointer(segments, rotation) {
  const landingAngle = normalizeAngle(POINTER_ANGLE - rotation);
  return segments.find((segment) => (
    landingAngle >= segment.start && landingAngle < segment.end
  )) || segments[segments.length - 1];
}

function easeRouletteSpin(t, power) {
  return 1 - Math.pow(1 - t, power);
}

function spin() {
  if (state.spinning || state.items.length < 2) {
    return;
  }

  state.displaySegments = null;
  const segments = getSegments();
  const current = state.rotation;
  const extraTurns = 5 + Math.random() * 8;
  const totalDelta = extraTurns * TAU;
  const startRotation = current;
  const finalRotation = normalizeAngle(startRotation + totalDelta);
  const winner = getSegmentAtPointer(segments, finalRotation);
  const duration = 5000 + extraTurns * 230 + Math.random() * 700;
  const easingPower = 2.6 + Math.random() * 1.3;
  const start = performance.now();

  state.spinning = true;
  state.highlightedId = null;
  resultArea.classList.remove("is-fresh");
  resultText.textContent = "みかん回転中...";
  update();

  function frame(now) {
    const progress = Math.min(1, (now - start) / duration);
    const easedProgress = easeRouletteSpin(progress, easingPower);
    const remainingRadians = totalDelta * (1 - easedProgress);
    const isSettled = progress >= SETTLED_PROGRESS && remainingRadians <= SETTLED_REMAINING_RADIANS;
    state.rotation = isSettled
      ? finalRotation
      : startRotation + totalDelta * easedProgress;
    drawWheel();

    if (progress < 1 && !isSettled) {
      requestAnimationFrame(frame);
      return;
    }

    finishSpin(winner);
  }

  requestAnimationFrame(frame);
}

function finishSpin(winner) {
  const winnerLabel = winner.label || "名称未設定";
  const shouldRemoveWinner = state.removeWinnerAfterSpin;

  state.rotation = normalizeAngle(state.rotation);
  state.spinning = false;
  state.highlightedId = winner.id;
  state.history.unshift(winnerLabel);
  state.history = state.history.slice(0, 10);
  resultText.textContent = `${winnerLabel} に決まり！`;

  if (shouldRemoveWinner) {
    state.displaySegments = getSegments();
    state.items = state.items.filter((item) => item.id !== winner.id);
    if (state.openColorId === winner.id) {
      state.openColorId = null;
    }
    saveItems();
  }

  resultArea.classList.remove("is-fresh");
  void resultArea.offsetWidth;
  resultArea.classList.add("is-fresh");
  update();

  if (shouldRemoveWinner) {
    showToast(`${winnerLabel} を項目から削除しました。`);
  }

  if (!shouldRemoveWinner) {
    window.setTimeout(() => {
      state.highlightedId = null;
      drawWheel();
    }, 850);
  }
}

function initPage() {
  canvas = document.getElementById("rouletteCanvas");
  ctx = canvas.getContext("2d");
  wheelWrap = document.getElementById("wheelWrap");
  spinButton = document.getElementById("spinButton");
  spinNote = document.getElementById("spinNote");
  resultArea = document.getElementById("resultArea");
  resultText = document.getElementById("resultText");
  historyList = document.getElementById("historyList");
  emptyHistoryText = document.getElementById("emptyHistoryText");
  clearHistoryButton = document.getElementById("clearHistoryButton");
  itemList = document.getElementById("itemList");
  addItemButton = document.getElementById("addItemButton");
  itemCountText = document.getElementById("itemCountText");
  removeWinnerToggle = document.getElementById("removeWinnerToggle");
  toast = document.getElementById("toast");

  loadOptions();
  state.items = loadItems();
  removeWinnerToggle.checked = state.removeWinnerAfterSpin;

  spinButton.addEventListener("click", spin);
  addItemButton.addEventListener("click", addItem);
  removeWinnerToggle.addEventListener("change", () => {
    state.removeWinnerAfterSpin = removeWinnerToggle.checked;
    saveOptions();
  });
  clearHistoryButton.addEventListener("click", () => {
    state.history = [];
    update();
  });
  document.addEventListener("click", (event) => {
    if (
      state.openColorId
      && !event.target.closest(".color-button")
      && !event.target.closest(".color-popover")
    ) {
      state.openColorId = null;
      renderItems();
    }
  });
  window.addEventListener("resize", drawWheel);

  update();
}

onReady(initPage);
