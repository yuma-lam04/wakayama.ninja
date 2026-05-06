const RIPENESS = {
  green: {
    label: "青い",
    color: "#7FA867",
    blush: "#4A7C59",
  },
  ripe: {
    label: "ちょうどいい",
    color: "#FF9900",
    blush: "#FFB84D",
  },
  over: {
    label: "熟しすぎ",
    color: "#CC7A00",
    blush: "#7A4A14",
  },
};

const TOTAL_ITEMS = 12;
const BELT_START_X = 5;
const BELT_END_X = -5;
const SORT_ZONE_X = 0;
const BELT_Z = -2.35;
const MIKAN_Y = 0.78;
const INPUT_MODE_TEXT = {
  controller: {
    hint: "入力: コントローラーのポインターで箱を選択",
    note: "コントローラーのポインターを箱に合わせて、選択ボタンを押します。",
  },
  gaze: {
    hint: "入力: 視線カーソルで箱を1.5秒見る",
    note: "箱を見続けると選択されます。誤選択を防ぐため、視線選択は少し長めです。",
  },
};
const WORK_MODE_TEXT = {
  select: {
    label: "箱を選ぶ",
    instruction: "正面の箱を選んで仕分けます",
  },
  grab: {
    label: "手選果",
    instruction: "みかんを選んで持ち、後ろの箱へ入れます",
  },
};

const state = {
  active: false,
  finished: false,
  items: [],
  currentIndex: 0,
  correct: 0,
  processed: 0,
  score: 0,
  startedAt: 0,
  lastAdvanceAt: 0,
  inputMode: "controller",
  workMode: "select",
  carriedItem: null,
  boardMessage: "VR入場で選果を開始",
  boardFeedback: "",
  boardTone: "#FF9900",
};

function byId(id) {
  return document.getElementById(id);
}

function makeItems() {
  const pattern = ["ripe", "green", "over", "ripe", "green", "ripe", "over", "green", "ripe", "over", "ripe", "green"];
  return pattern.map((ripeness, index) => ({
    id: `mikan-${index}`,
    ripeness,
    size: ["S", "M", "L"][index % 3],
  }));
}

function createMikanEntity(item, index) {
  const spec = RIPENESS[item.ripeness];
  const entity = document.createElement("a-entity");
  entity.setAttribute("id", item.id);
  entity.setAttribute("data-index", String(index));
  entity.setAttribute("data-grab", String(index));
  entity.setAttribute("position", `${BELT_START_X + index * 1.55} ${MIKAN_Y} ${BELT_Z}`);
  entity.setAttribute("rotation", "0 0 0");

  const body = document.createElement("a-sphere");
  body.setAttribute("class", "mikan-grab-target");
  body.setAttribute("data-grab", String(index));
  body.setAttribute("radius", item.size === "L" ? "0.34" : item.size === "S" ? "0.25" : "0.3");
  body.setAttribute("scale", "1 0.86 1");
  body.setAttribute("color", spec.color);
  body.setAttribute("roughness", "0.8");
  entity.appendChild(body);

  const blush = document.createElement("a-sphere");
  blush.setAttribute("position", "0.13 0.05 0.2");
  blush.setAttribute("radius", "0.08");
  blush.setAttribute("scale", "1 0.7 0.35");
  blush.setAttribute("color", spec.blush);
  blush.setAttribute("opacity", "0.7");
  entity.appendChild(blush);

  const stem = document.createElement("a-cylinder");
  stem.setAttribute("position", "0 0.26 0");
  stem.setAttribute("radius", "0.035");
  stem.setAttribute("height", "0.13");
  stem.setAttribute("color", "#4A7C59");
  entity.appendChild(stem);

  const handleGrab = () => {
    grabCurrentMikan(String(index));
  };
  entity.addEventListener("click", handleGrab);
  body.addEventListener("click", handleGrab);

  return entity;
}

function updateModeVisibility() {
  const selectMode = state.workMode === "select";
  const crateGroup = byId("crateGroup");
  const rearCrateGroup = byId("rearCrateGroup");

  if (crateGroup) crateGroup.setAttribute("visible", selectMode ? "true" : "false");
  if (rearCrateGroup) rearCrateGroup.setAttribute("visible", selectMode ? "false" : "true");

  document.querySelectorAll("[data-choice]").forEach((target) => {
    target.classList.toggle("selectable", selectMode);
  });
  document.querySelectorAll("[data-drop]").forEach((target) => {
    target.classList.toggle("selectable", !selectMode);
  });

  document.querySelectorAll("[data-work-mode]").forEach((button) => {
    button.classList.toggle("is-active", button.dataset.workMode === state.workMode);
  });
}

function updateCurrentMikanTarget() {
  state.items.forEach((item, index) => {
    const entity = byId(item.id);
    if (!entity) return;

    const isTarget = state.active && !state.finished && state.workMode === "grab" && index === state.currentIndex && !state.carriedItem;
    entity.classList.toggle("selectable", isTarget);
    entity.querySelectorAll(".mikan-grab-target").forEach((part) => {
      part.classList.toggle("selectable", isTarget);
    });
  });
}

function renderMikanLine() {
  const line = byId("mikanLine");
  if (!line) return;

  line.replaceChildren();
  state.items.forEach((item, index) => {
    line.appendChild(createMikanEntity(item, index));
  });
}

function getItemPosition(index, now) {
  const relative = index - state.currentIndex;
  const elapsed = state.active ? Math.min((now - state.lastAdvanceAt) / 900, 1) : 0;
  const approach = state.active ? (1 - elapsed) * 1.55 : 0;
  const base = SORT_ZONE_X + relative * 1.55;
  const x = base + approach;
  return Math.max(BELT_END_X, Math.min(BELT_START_X + 2, x));
}

function registerConveyorComponent() {
  if (!window.AFRAME || AFRAME.components["mikan-conveyor"]) return;

  AFRAME.registerComponent("mikan-conveyor", {
    tick(time) {
      const now = performance.now();
      state.items.forEach((item, index) => {
        const entity = byId(item.id);
        if (!entity) return;

        if (state.carriedItem && state.carriedItem.id === item.id) {
          return;
        }

        if (index < state.currentIndex) {
          entity.setAttribute("visible", "false");
          return;
        }

        entity.setAttribute("visible", "true");
        const x = getItemPosition(index, now);
        entity.setAttribute("position", `${x.toFixed(3)} ${MIKAN_Y} ${BELT_Z}`);
        entity.setAttribute("rotation", `0 0 ${((time * 0.18) + index * 40) % 360}`);
      });
    },
  });
}

function mountConveyorComponent() {
  const line = byId("mikanLine");
  if (line) {
    line.setAttribute("mikan-conveyor", "");
  }
}

function updateButtons() {
  const disabled = !state.active || state.finished;
  document.querySelectorAll("[data-choice]").forEach((button) => {
    if (button.tagName === "BUTTON") {
      button.disabled = disabled;
    }
  });

  const start = byId("startButton");
  if (start) {
    start.disabled = state.active && !state.finished;
    start.textContent = state.finished ? "もう一度" : state.active ? "選果中" : "開始";
  }
}

function getRank() {
  if (!state.processed) return "待機中";
  const rate = state.correct / state.processed;
  if (state.processed < TOTAL_ITEMS) return "選果中";
  if (rate >= 0.92) return "特選";
  if (rate >= 0.75) return "優";
  if (rate >= 0.5) return "良";
  return "要再選果";
}

function createBoardCanvas() {
  const canvas = createBoardCanvas.canvas || document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 320;
  createBoardCanvas.canvas = canvas;

  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = state.boardTone;
  ctx.fillRect(0, 0, canvas.width, 86);

  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 86, canvas.width, canvas.height - 86);

  ctx.strokeStyle = "#111111";
  ctx.lineWidth = 12;
  ctx.strokeRect(6, 6, canvas.width - 12, canvas.height - 12);

  ctx.fillStyle = "#111111";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = '700 42px "Noto Sans JP", sans-serif';
  ctx.fillText(state.boardMessage, canvas.width / 2, 44);

  ctx.fillStyle = state.boardFeedback ? "#111111" : "#333333";
  ctx.font = '700 44px "Noto Sans JP", sans-serif';
  ctx.fillText(state.boardFeedback || "みかんは掴まず、箱を選びます", canvas.width / 2, 138);

  ctx.fillStyle = "#111111";
  ctx.font = '700 40px "Noto Sans JP", sans-serif';
  ctx.fillText(`スコア ${state.score} / ${TOTAL_ITEMS * 100}   成功 ${state.correct} / ${state.processed}`, canvas.width / 2, 208);

  ctx.fillStyle = "#333333";
  ctx.font = '700 30px "Noto Sans JP", sans-serif';
  ctx.fillText(`${WORK_MODE_TEXT[state.workMode].label}: ${WORK_MODE_TEXT[state.workMode].instruction}`, canvas.width / 2, 258);
  ctx.font = '700 24px "Noto Sans JP", sans-serif';
  ctx.fillText(INPUT_MODE_TEXT[state.inputMode].hint, canvas.width / 2, 294);

  return canvas;
}

function renderBoardTexture() {
  const board = byId("sceneBoardPlane");
  if (!board || !window.THREE) return;

  const applyTexture = () => {
    const mesh = board.getObject3D("mesh");
    if (!mesh) return;

    if (!renderBoardTexture.texture) {
      renderBoardTexture.texture = new THREE.CanvasTexture(createBoardCanvas());
      mesh.material.map = renderBoardTexture.texture;
      mesh.material.transparent = false;
      mesh.material.opacity = 1;
    } else {
      createBoardCanvas();
      renderBoardTexture.texture.needsUpdate = true;
    }

    mesh.material.needsUpdate = true;
  };

  if (board.hasLoaded) {
    applyTexture();
  } else {
    board.addEventListener("loaded", applyTexture, { once: true });
  }
}

function updateSceneText(message) {
  state.boardMessage = message;
  if (state.finished) {
    state.boardFeedback = "再演算する場合はブラウザ画面でリセット";
  }
  renderBoardTexture();
}

function advanceAfterJudge(correct, actual, selected) {
  if (correct) state.correct += 1;
  state.score += correct ? 100 : 0;
  state.processed += 1;
  state.currentIndex += 1;
  state.lastAdvanceAt = performance.now();

  const message = correct ? `正解 +100: ${actual}` : `不正解 +0: ${selected}ではなく${actual}`;
  state.boardFeedback = correct ? "正解 +100" : `不正解 +0 / 正解は${actual}`;
  flashBoard(correct);

  if (state.processed >= TOTAL_ITEMS) {
    updateHud(message);
    setTimeout(finishSorting, 350);
    return;
  }

  updateHud(message);
  updateCurrentMikanTarget();
}

function flashBoard(correct) {
  state.boardTone = correct ? "#35D35E" : "#FF4A3D";
  renderBoardTexture();

  window.setTimeout(() => {
    state.boardTone = "#FF9900";
    renderBoardTexture();
  }, 440);
}

function updateHud(message = "") {
  const processed = byId("processedCount");
  const accuracy = byId("accuracyText");
  const rank = byId("rankText");
  const status = byId("statusText");

  if (processed) processed.textContent = `${state.processed} / ${TOTAL_ITEMS}`;
  if (accuracy) {
    accuracy.textContent = state.processed ? `${Math.round((state.correct / state.processed) * 100)}%` : "--%";
  }
  if (rank) rank.textContent = getRank();
  if (status && message) status.textContent = message;
  if (message) updateSceneText(message);
  updateButtons();
}

function currentItem() {
  return state.items[state.currentIndex] || null;
}

function finishSorting() {
  state.active = false;
  state.finished = true;
  const message = `選果完了。出荷ランクは ${getRank()} です。`;
  updateHud(message);
}

function chooseRipeness(choice) {
  if (!state.active || state.finished) return;

  const item = currentItem();
  if (!item) {
    finishSorting();
    return;
  }

  const actual = RIPENESS[item.ripeness].label;
  const selected = RIPENESS[choice].label;
  advanceAfterJudge(item.ripeness === choice, actual, selected);
}

function grabCurrentMikan(indexValue) {
  if (!state.active || state.finished || state.workMode !== "grab" || state.carriedItem) return;

  const index = Number(indexValue);
  if (index !== state.currentIndex) return;

  const item = currentItem();
  const entity = item ? byId(item.id) : null;
  const slot = byId("carrySlot");
  if (!item || !entity || !slot) return;

  state.carriedItem = item;
  entity.classList.remove("selectable");
  entity.setAttribute("visible", "true");
  entity.setAttribute("position", "0 0 0");
  entity.setAttribute("scale", "0.72 0.72 0.72");
  slot.appendChild(entity);
  updateHud("みかんを持ちました。後ろの箱を選んでください。");
}

function dropCarriedMikan(choice) {
  if (!state.active || state.finished || state.workMode !== "grab" || !state.carriedItem) return;

  const item = state.carriedItem;
  const entity = byId(item.id);
  const actual = RIPENESS[item.ripeness].label;
  const selected = RIPENESS[choice].label;

  if (entity) {
    entity.setAttribute("visible", "false");
    entity.setAttribute("scale", "1 1 1");
    byId("mikanLine")?.appendChild(entity);
  }

  state.carriedItem = null;
  advanceAfterJudge(item.ripeness === choice, actual, selected);
}

function resetState() {
  state.active = false;
  state.finished = false;
  state.items = makeItems();
  state.currentIndex = 0;
  state.carriedItem = null;
  state.correct = 0;
  state.processed = 0;
  state.score = 0;
  state.boardFeedback = "";
  state.boardTone = "#FF9900";
  state.startedAt = 0;
  state.lastAdvanceAt = performance.now();
  renderMikanLine();
  updateModeVisibility();
  updateHud("VRで入場すると、1個ずつ選果位置へ流れて止まります。");
  updateCurrentMikanTarget();
}

function setInputMode(mode) {
  if (!INPUT_MODE_TEXT[mode]) return;

  state.inputMode = mode;
  document.body.classList.toggle("input-controller", mode === "controller");
  document.body.classList.toggle("input-gaze", mode === "gaze");

  document.querySelectorAll("[data-input-mode]").forEach((button) => {
    button.classList.toggle("is-active", button.dataset.inputMode === mode);
  });

  const note = byId("inputModeNote");
  if (note) {
    note.textContent = INPUT_MODE_TEXT[mode].note;
  }

  state.boardFeedback = "";
  updateSceneText(state.active ? "箱を選んで、現在のみかんを仕分けてください。" : "VR入場で選果を開始");
}

function setWorkMode(mode) {
  if (!WORK_MODE_TEXT[mode]) return;

  if (state.carriedItem) {
    const entity = byId(state.carriedItem.id);
    if (entity) {
      entity.setAttribute("scale", "1 1 1");
      byId("mikanLine")?.appendChild(entity);
    }
  }

  state.workMode = mode;
  state.carriedItem = null;
  updateModeVisibility();
  updateCurrentMikanTarget();
  state.boardFeedback = "";
  updateSceneText(mode === "grab" ? "みかんを選んで、後ろの箱へ入れてください。" : "箱を選んで、現在のみかんを仕分けてください。");
}

function startSorting() {
  if (state.active && !state.finished) return;
  if (state.finished) resetState();
  state.active = true;
  state.finished = false;
  state.startedAt = performance.now();
  state.lastAdvanceAt = state.startedAt;
  updateHud(state.workMode === "grab" ? "みかんを選んで、後ろの箱へ入れてください。" : "箱を選んで、現在のみかんを仕分けてください。");
  updateCurrentMikanTarget();
}

async function checkVrSupport() {
  if (!navigator.xr || typeof navigator.xr.isSessionSupported !== "function") {
    return false;
  }

  try {
    return await navigator.xr.isSessionSupported("immersive-vr");
  } catch (error) {
    return false;
  }
}

function initVrButton() {
  const scene = byId("sortingScene");
  const button = byId("enterVrButton");
  const rig = byId("cameraRig");
  if (!scene || !button) return;

  scene.addEventListener("enter-vr", () => {
    if (!state.active || state.finished) {
      startSorting();
    }
  });

  button.addEventListener("click", () => {
    if (rig) {
      rig.setAttribute("position", "0 0 0");
      rig.setAttribute("rotation", "0 0 0");
    }

    if (typeof scene.enterVR === "function") {
      scene.enterVR();
    }
  });
}

function bindControls() {
  document.querySelectorAll("[data-choice]").forEach((control) => {
    control.addEventListener("click", () => {
      if (!state.active && !state.finished && control.tagName !== "BUTTON") {
        startSorting();
      }
      chooseRipeness(control.dataset.choice);
    });
  });

  document.querySelectorAll("[data-drop]").forEach((control) => {
    control.addEventListener("click", () => {
      dropCarriedMikan(control.dataset.drop);
    });
  });

  const start = byId("startButton");
  const reset = byId("resetButton");
  if (start) start.addEventListener("click", startSorting);
  if (reset) reset.addEventListener("click", resetState);

  document.querySelectorAll("[data-input-mode]").forEach((button) => {
    button.addEventListener("click", () => {
      setInputMode(button.dataset.inputMode);
    });
  });

  document.querySelectorAll("[data-work-mode]").forEach((button) => {
    button.addEventListener("click", () => {
      setWorkMode(button.dataset.workMode);
    });
  });
}

function initPage() {
  checkVrSupport().then((supported) => {
    document.body.classList.remove("xr-pending");

    if (!supported) {
      document.body.classList.add("xr-unsupported");
      return;
    }

    document.body.classList.add("xr-ready");
    updateModeVisibility();
    setInputMode("controller");
    registerConveyorComponent();
    resetState();
    mountConveyorComponent();
    bindControls();
    initVrButton();
  });
}

onReady(initPage);
