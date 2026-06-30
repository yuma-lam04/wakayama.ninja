const STAGE_LABELS = {
  F: { label: "F", className: "cell-fetch" },
  D: { label: "D", className: "cell-decode" },
  E: { label: "E", className: "cell-execute" },
  W: { label: "W", className: "cell-write" },
  S: { label: "停止", className: "cell-stall" },
  X: { label: "破棄", className: "cell-flush" },
};

const INFO_CONTENT = {
  fetch: {
    kicker: "F: Fetch",
    title: "命令を取ってくる段階",
    body: `<p>フェッチは、次に実行する命令を命令メモリから取ってくる段階です。ここでは「何をする命令か」はまだ深く考えていません。</p><p>パイプラインでは、ある命令が次の段階へ進むと、後ろの命令をすぐフェッチできます。</p>`,
  },
  decode: {
    kicker: "D: Decode",
    title: "命令の意味を読む段階",
    body: `<p>デコードでは、命令が足し算なのか、メモリアクセスなのか、分岐なのかを読みます。必要なレジスタもこのあたりで見ます。</p><p>後ろの命令が前の命令の結果を使う場合、この段階から「待つ必要がありそう」と分かってきます。</p>`,
  },
  execute: {
    kicker: "E: Execute",
    title: "計算や判定をする段階",
    body: `<p>実行では、ALUで計算したり、分岐するかどうかを判定したりします。</p><p>授業資料のパイプライン図では、この段階の結果を後ろの命令へ直接渡す工夫としてフォワーディングが出てきます。</p>`,
  },
  writeback: {
    kicker: "W: Write back",
    title: "結果を書き戻す段階",
    body: `<p>書き戻しでは、計算結果をレジスタへ保存します。後ろの命令がこの値を必要としている場合、ここまで待つと遅くなります。</p><p>フォワーディングを使うと、書き戻しを待たずに途中の結果を渡せる場合があります。</p>`,
  },
  forwarding: {
    kicker: "データハザード対策",
    title: "結果を先に横流しする",
    body: `<p>フォワーディングは、前の命令の計算結果を、レジスタへ書き戻す前に後ろの命令へ渡す仕組みです。</p><p><code>R1 = R2 + R3</code> の直後に <code>R4 = R1 + R5</code> が来ると、後ろの命令は <code>R1</code> を待ちます。フォワーディングがあると、待ち時間を短くできます。</p>`,
  },
  timeline: {
    kicker: "サイクル表",
    title: "横方向が時間、縦方向が命令",
    body: `<p>表の横方向はサイクルです。縦方向には命令が並びます。各マスの <code>F</code>、<code>D</code>、<code>E</code>、<code>W</code> は、そのサイクルで命令がどの段階にいるかを表します。</p><p>理想的には斜めにきれいに流れます。停止や破棄が出ると、パイプラインが詰まったり、読み込んだ命令を捨てたりしています。</p>`,
  },
};

const SCENARIO_TEXT = {
  normal: {
    title: "通常",
    base: "依存関係のない命令列です。各命令が1サイクルずつずれて流れ、複数の命令が同時に別ステージへ入ります。",
  },
  data: {
    title: "データ依存",
    base: "前の命令が作る値を、後ろの命令がすぐ使いたい例です。フォワーディングの有無で止まり方が変わります。",
  },
  branch: {
    title: "分岐",
    base: "分岐命令の結果が分かる前に、次の命令を先読みしています。予測が外れた例として、読み込んだ命令を破棄します。",
  },
};

const state = {
  scenario: "normal",
  forwarding: true,
  tick: 1,
  timer: null,
};

const els = {};

function stage(type, cycle, extra = {}) {
  return { type, cycle, ...extra };
}

function getScenario() {
  if (state.scenario === "data") {
    return state.forwarding ? getDataForwardingScenario() : getDataStallScenario();
  }

  if (state.scenario === "branch") {
    return getBranchScenario();
  }

  return getNormalScenario();
}

function getNormalScenario() {
  return {
    maxCycle: 7,
    instructions: [
      { name: "I1", code: "R1 = R2 + R3", cells: [stage("F", 1), stage("D", 2), stage("E", 3), stage("W", 4)] },
      { name: "I2", code: "R4 = R5 - R6", cells: [stage("F", 2), stage("D", 3), stage("E", 4), stage("W", 5)] },
      { name: "I3", code: "R7 = R8 + R9", cells: [stage("F", 3), stage("D", 4), stage("E", 5), stage("W", 6)] },
      { name: "I4", code: "R10 = R11 + 1", cells: [stage("F", 4), stage("D", 5), stage("E", 6), stage("W", 7)] },
    ],
    notes: {
      1: "I1 をフェッチします。まだ1つ目の命令だけが流れ始めています。",
      2: "I1 はデコードへ進み、I2 がフェッチされます。少しずつ重なり始めます。",
      3: "I1 は実行、I2 はデコード、I3 はフェッチに入っています。別々の段階なら同時に進められます。",
      4: "I1 が書き戻し、I2 が実行、I3 がデコード、I4 がフェッチです。4段がそろって流れています。",
      5: "毎サイクルのように1つずつ結果が出始めます。ここで速くなるのは、1命令の時間ではなく流量です。",
      6: "I3 が書き戻し、I4 が実行しています。流れの終盤です。",
      7: "I4 まで書き戻され、すべての命令が完了します。",
    },
  };
}

function getDataForwardingScenario() {
  return {
    maxCycle: 7,
    instructions: [
      { name: "I1", code: "R1 = R2 + R3", cells: [stage("F", 1), stage("D", 2), stage("E", 3, { produces: "R1" }), stage("W", 4)] },
      { name: "I2", code: "R4 = R1 + R5", cells: [stage("F", 2), stage("D", 3), stage("E", 4, { forwarded: true }), stage("W", 5)] },
      { name: "I3", code: "R6 = R7 + R8", cells: [stage("F", 3), stage("D", 4), stage("E", 5), stage("W", 6)] },
      { name: "I4", code: "R9 = R10 - R11", cells: [stage("F", 4), stage("D", 5), stage("E", 6), stage("W", 7)] },
    ],
    notes: {
      1: "I1 をフェッチします。まだ依存は見えていません。",
      2: "I2 もフェッチされます。I2 はこのあと I1 の結果 R1 を使います。",
      3: "I2 は R1 が必要だと分かります。R1 は I1 が作る値です。",
      4: "フォワーディングにより、I1 の計算結果を I2 の実行段階へ直接渡します。書き戻しを待たずに進めます。",
      5: "停止を入れずに流れました。依存があっても、ハードウェアの工夫で詰まりを減らせます。",
      6: "後続の命令も通常通り流れています。",
      7: "最後の命令まで完了します。",
    },
  };
}

function getDataStallScenario() {
  return {
    maxCycle: 8,
    instructions: [
      { name: "I1", code: "R1 = R2 + R3", cells: [stage("F", 1), stage("D", 2), stage("E", 3), stage("W", 4)] },
      { name: "I2", code: "R4 = R1 + R5", cells: [stage("F", 2), stage("D", 3), stage("S", 4), stage("E", 5), stage("W", 6)] },
      { name: "I3", code: "R6 = R7 + R8", cells: [stage("F", 3), stage("S", 4), stage("D", 5), stage("E", 6), stage("W", 7)] },
      { name: "I4", code: "R9 = R10 - R11", cells: [stage("S", 4), stage("F", 5), stage("D", 6), stage("E", 7), stage("W", 8)] },
    ],
    notes: {
      1: "I1 をフェッチします。まだ依存は見えていません。",
      2: "I2 もフェッチされます。I2 はこのあと I1 の結果 R1 を使います。",
      3: "I2 は R1 を使いたいのですが、I1 はまだ R1 を書き戻していません。",
      4: "フォワーディングなしでは、I2 が1サイクル停止します。後ろの命令も一緒に詰まります。",
      5: "I1 の書き戻し後に、I2 が実行へ進みます。停止したぶん全体が後ろへずれました。",
      6: "停止したぶん、全体の完了も後ろへずれます。これがデータハザードの見え方です。",
      7: "後続の命令が順に完了へ向かいます。",
      8: "最後の命令まで完了します。",
    },
  };
}

function getBranchScenario() {
  return {
    maxCycle: 7,
    instructions: [
      { name: "I1", code: "if R1 == R2 goto L1", cells: [stage("F", 1), stage("D", 2), stage("E", 3), stage("W", 4)] },
      { name: "I2", code: "R3 = R3 + 1", cells: [stage("F", 2), stage("D", 3), stage("X", 4)] },
      { name: "I3", code: "R4 = R4 + 1", cells: [stage("F", 3), stage("X", 4)] },
      { name: "I4", code: "L1: R5 = R6 + R7", cells: [stage("F", 4), stage("D", 5), stage("E", 6), stage("W", 7)] },
    ],
    notes: {
      1: "分岐命令 I1 をフェッチします。まだ分岐するかどうかは分かりません。",
      2: "分岐結果がまだ分からないので、とりあえず次の命令を読み始めています。",
      3: "I1 の実行段階で分岐先が分かります。ここでは予測が外れたと考えます。",
      4: "先に読んでいた I2 と I3 を破棄し、正しい分岐先の I4 をフェッチします。",
      5: "正しい分岐先の命令 I4 がデコードへ進みます。",
      6: "I4 が実行段階へ進みます。",
      7: "I4 が書き戻され、分岐後の流れが完了します。",
    },
  };
}

function cacheElements() {
  els.timelineWrap = document.getElementById("timelineWrap");
  els.cycleValue = document.getElementById("cycleValue");
  els.statusText = document.getElementById("statusText");
  els.completeValue = document.getElementById("completeValue");
  els.stallValue = document.getElementById("stallValue");
  els.flushValue = document.getElementById("flushValue");
  els.forwardingToggle = document.getElementById("forwardingToggle");
  els.forwardingRow = document.getElementById("forwardingRow");
  els.resetButton = document.getElementById("resetButton");
  els.stepButton = document.getElementById("stepButton");
  els.playButton = document.getElementById("playButton");
  els.infoModal = document.getElementById("infoModal");
  els.infoModalBackdrop = document.getElementById("infoModalBackdrop");
  els.infoModalClose = document.getElementById("infoModalClose");
  els.infoModalKicker = document.getElementById("infoModalKicker");
  els.infoModalTitle = document.getElementById("infoModalTitle");
  els.infoModalBody = document.getElementById("infoModalBody");
  els.modeButtons = Array.from(document.querySelectorAll("[data-scenario]"));
}

function getCellAt(instruction, cycle) {
  return instruction.cells.find((cell) => cell.cycle === cycle) || null;
}

function renderTimeline(scenario) {
  const cells = [];

  cells.push(`<div class="timeline-cell timeline-head">命令</div>`);
  for (let cycle = 1; cycle <= scenario.maxCycle; cycle += 1) {
    cells.push(`<div class="timeline-cell timeline-head">C${cycle}</div>`);
  }

  scenario.instructions.forEach((instruction) => {
    cells.push(`
      <div class="timeline-cell instruction-cell">
        <span class="instruction-name">${instruction.name}</span>
        <span class="instruction-code">${instruction.code}</span>
      </div>
    `);

    for (let cycle = 1; cycle <= scenario.maxCycle; cycle += 1) {
      const cell = getCellAt(instruction, cycle);
      cells.push(`<div class="timeline-cell">${renderStageCell(cell, cycle)}</div>`);
    }
  });

  els.timelineWrap.innerHTML = `<div class="timeline-grid" style="grid-template-columns: 10rem repeat(${scenario.maxCycle}, minmax(4.2rem, 1fr));">${cells.join("")}</div>`;
}

function renderStageCell(cell, cycle) {
  if (!cell || cycle > state.tick) {
    return "";
  }

  const stage = STAGE_LABELS[cell.type];
  const classes = ["stage-cell", stage.className];
  if (cycle === state.tick) classes.push("is-current");
  if (cell.forwarded) classes.push("is-forwarded");

  return `<span class="${classes.join(" ")}">${stage.label}</span>`;
}

function getCounts(scenario) {
  let complete = 0;
  let stalls = 0;
  let flushes = 0;

  scenario.instructions.forEach((instruction) => {
    instruction.cells.forEach((cell) => {
      if (cell.cycle > state.tick) return;
      if (cell.type === "W") complete += 1;
      if (cell.type === "S") stalls += 1;
      if (cell.type === "X") flushes += 1;
    });
  });

  return { complete, stalls, flushes };
}

function getStatusText(scenario) {
  const note = scenario.notes[state.tick];
  if (note) return note;

  const activeCells = scenario.instructions
    .flatMap((instruction) => instruction.cells.map((cell) => ({ instruction, cell })))
    .filter((entry) => entry.cell.cycle === state.tick);

  if (activeCells.some((entry) => entry.cell.type === "S")) {
    return "停止が入っています。前の命令の結果待ちなどで、後ろの命令も一緒に進みにくくなります。";
  }

  if (activeCells.some((entry) => entry.cell.type === "X")) {
    return "破棄された命令があります。分岐予測が外れると、先に読んだ命令を捨てて正しい分岐先へ進みます。";
  }

  return `${SCENARIO_TEXT[state.scenario].title}モードです。${SCENARIO_TEXT[state.scenario].base}`;
}

function render() {
  const scenario = getScenario();
  state.tick = Math.min(state.tick, scenario.maxCycle);
  renderTimeline(scenario);

  const counts = getCounts(scenario);
  els.cycleValue.textContent = state.tick;
  els.statusText.textContent = getStatusText(scenario);
  els.completeValue.textContent = counts.complete;
  els.stallValue.textContent = counts.stalls;
  els.flushValue.textContent = counts.flushes;
  els.forwardingRow.classList.toggle("hidden", state.scenario !== "data");

  els.modeButtons.forEach((button) => {
    button.classList.toggle("is-active", button.dataset.scenario === state.scenario);
  });
}

function step() {
  const scenario = getScenario();
  if (state.tick >= scenario.maxCycle) {
    pause();
    return;
  }
  state.tick += 1;
  render();
}

function reset() {
  pause();
  state.tick = 1;
  render();
}

function play() {
  if (state.timer) {
    pause();
    return;
  }

  els.playButton.textContent = "停止";
  state.timer = window.setInterval(() => {
    const scenario = getScenario();
    if (state.tick >= scenario.maxCycle) {
      pause();
      return;
    }
    state.tick += 1;
    render();
  }, 760);
}

function pause() {
  if (!state.timer) return;
  window.clearInterval(state.timer);
  state.timer = null;
  els.playButton.textContent = "再生";
}

function showInfoModal(type) {
  const content = INFO_CONTENT[type];
  if (!content) return;

  els.infoModalKicker.textContent = content.kicker || "説明";
  els.infoModalTitle.textContent = content.title;
  els.infoModalBody.innerHTML = content.body;
  els.infoModal.classList.remove("hidden");
  document.body.classList.add("modal-open");
  els.infoModalClose.focus();
}

function hideInfoModal() {
  els.infoModal.classList.add("hidden");
  document.body.classList.remove("modal-open");
}

function bindEvents() {
  els.modeButtons.forEach((button) => {
    button.addEventListener("click", () => {
      pause();
      state.scenario = button.dataset.scenario;
      state.tick = 1;
      render();
    });
  });

  els.forwardingToggle.addEventListener("change", () => {
    pause();
    state.forwarding = els.forwardingToggle.checked;
    state.tick = 1;
    render();
  });

  els.resetButton.addEventListener("click", reset);
  els.stepButton.addEventListener("click", () => {
    pause();
    step();
  });
  els.playButton.addEventListener("click", play);

  document.querySelectorAll("[data-info]").forEach((button) => {
    button.addEventListener("click", () => showInfoModal(button.dataset.info));
  });
  els.infoModalBackdrop.addEventListener("click", hideInfoModal);
  els.infoModalClose.addEventListener("click", hideInfoModal);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !els.infoModal.classList.contains("hidden")) {
      hideInfoModal();
    }
  });
}

function initPage() {
  cacheElements();
  bindEvents();
  render();
}

onReady(initPage);
