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
    body: `<p>フェッチは、次に実行する命令を命令メモリから取ってくる段階です。ここでは「足し算か、分岐か」といった中身まではまだ深く見ません。</p><div class="info-diagram"><div class="info-flow"><span class="info-flow-step">PC</span><span class="info-flow-arrow">→</span><span class="info-flow-step">命令メモリ</span><span class="info-flow-arrow">→</span><span class="info-flow-step">命令レジスタ</span></div><p>PCは「次に読む命令の番地」です。フェッチが終わると、次のサイクルでは後続命令を読み始められます。</p></div><p>パイプラインで速くなるのは、1命令そのものの所要時間ではなく、複数命令をずらして同時に流せる点です。</p>`,
  },
  decode: {
    kicker: "D: Decode",
    title: "命令の意味を読む段階",
    body: `<p>デコードでは、命令の種類と、読むレジスタ・書くレジスタを確認します。命令を日本語にすると「R2とR3を読んで、結果をR1へ書く」のような読み方になります。</p><div class="info-grid"><div class="info-mini-card"><strong>読むもの</strong><p>入力に使うレジスタや即値を決めます。</p></div><div class="info-mini-card"><strong>書くもの</strong><p>最後に結果を戻すレジスタを決めます。</p></div></div><p>後ろの命令が前の命令の結果を使う場合、この段階でデータ依存が見えてきます。</p>`,
  },
  execute: {
    kicker: "E: Execute",
    title: "計算や判定をする段階",
    body: `<p>実行では、ALUで計算したり、分岐条件を判定したりします。足し算・引き算ならここで結果が作られます。</p><div class="info-diagram"><div class="info-flow"><span class="info-flow-step">入力A</span><span class="info-flow-step">入力B</span><span class="info-flow-arrow">→</span><span class="info-flow-step">ALU</span><span class="info-flow-arrow">→</span><span class="info-flow-step">結果</span></div></div><p>結果がこの段階で作られるなら、後ろの命令へ先に渡せる可能性があります。それがフォワーディングです。</p>`,
  },
  writeback: {
    kicker: "W: Write back",
    title: "結果を書き戻す段階",
    body: `<p>書き戻しでは、計算結果やメモリから読んだ値をレジスタへ保存します。ここで初めて、後続命令が通常のレジスタ読み出しでその値を使えるようになります。</p><p>後ろの命令がこの値をすぐ必要としている場合、書き戻しまで待つとパイプラインが止まります。</p><p class="info-note">見るポイント: Wが遅れているほど、依存している後続命令は待たされやすくなります。</p>`,
  },
  forwarding: {
    kicker: "データハザード対策",
    title: "結果を先に横流しする",
    body: `<p>フォワーディングは、前の命令の計算結果を、レジスタへ書き戻す前に後ろの命令へ渡す仕組みです。</p><div class="info-diagram"><div class="info-flow"><span class="info-flow-step">I1: EでR1を作る</span><span class="info-flow-arrow">↘</span><span class="info-flow-step">I2: EでR1を使う</span></div><p><code>R1 = R2 + R3</code> の直後に <code>R4 = R1 + R5</code> が来ると、I2はR1を必要とします。通常のレジスタ読み出しだけならWまで待ちますが、フォワーディングならEの結果を直接使えます。</p></div><p>ただし、すべての依存を消せるわけではありません。ロード命令のように結果が遅く出る命令では停止が残ることがあります。</p>`,
  },
  timeline: {
    kicker: "サイクル表",
    title: "横方向が時間、縦方向が命令",
    body: `<p>表の横方向はサイクル、縦方向は命令です。各マスの <code>F</code>、<code>D</code>、<code>E</code>、<code>W</code> は、そのサイクルで命令がどの段階にいるかを表します。</p><div class="info-diagram"><div class="info-flow"><span class="info-flow-step">斜めに並ぶ</span><span class="info-flow-arrow">=</span><span class="info-flow-step">順調に流れる</span><span class="info-flow-step">停止</span><span class="info-flow-arrow">=</span><span class="info-flow-step">詰まり</span></div></div><p>理想的には斜めにきれいに流れます。停止はデータ待ち、破棄は分岐先が確定するまでに先読みしてしまい使えなくなった命令の状態です。</p>`,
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
    title: "条件分岐",
    base: "分岐予測なしの基本モデルでは、条件分岐の結果はWステージまで確定しません。その間に先読みした後続3命令が無駄になり、3クロック分のストールが発生します。",
  },
  jump: {
    title: "無条件分岐",
    base: "無条件分岐は行き先が最初から決まっています。Dステージで分岐先を確定してPCを更新できる機構があれば、無駄になる命令は1つで済み、ストールは1クロックです。",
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

  if (state.scenario === "jump") {
    return getJumpScenario();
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
    maxCycle: 8,
    instructions: [
      { name: "I1", code: "if R1 == R2 goto L1", cells: [stage("F", 1), stage("D", 2), stage("E", 3), stage("W", 4)] },
      { name: "I2", code: "R3 = R3 + 1", cells: [stage("F", 2), stage("D", 3), stage("E", 4), stage("X", 5)] },
      { name: "I3", code: "R4 = R4 + 1", cells: [stage("F", 3), stage("D", 4), stage("X", 5)] },
      { name: "I4", code: "R5 = R5 + 1", cells: [stage("F", 4), stage("X", 5)] },
      { name: "I5", code: "L1: R6 = R7 + R8", cells: [stage("F", 5), stage("D", 6), stage("E", 7), stage("W", 8)] },
    ],
    notes: {
      1: "条件分岐命令 I1 をフェッチします。まだ分岐するかどうかは分かりません。",
      2: "分岐結果がまだ分からないので、とりあえず後続の命令を読み始めます。",
      3: "分岐予測なしの基本モデルでは、条件の判定結果は最後のWステージまで確定しません。",
      4: "I1 のWステージで新しいPCがようやく確定します。この時点で後続 I2・I3・I4 が F/D/E に入っています。",
      5: "先読みしていた I2・I3・I4 の3命令を破棄し、正しい分岐先 I5 をフェッチします。ここまでで3クロック分のストールです。",
      6: "正しい分岐先の命令 I5 がデコードへ進みます。",
      7: "I5 が実行段階へ進みます。",
      8: "I5 が書き戻され、分岐後の流れが完了します。",
    },
  };
}

function getJumpScenario() {
  return {
    maxCycle: 7,
    instructions: [
      { name: "I1", code: "goto L1", cells: [stage("F", 1), stage("D", 2), stage("E", 3), stage("W", 4)] },
      { name: "I2", code: "R3 = R3 + 1", cells: [stage("F", 2), stage("X", 3)] },
      { name: "I3", code: "L1: R6 = R7 + R8", cells: [stage("F", 3), stage("D", 4), stage("E", 5), stage("W", 6)] },
      { name: "I4", code: "R9 = R9 + 1", cells: [stage("F", 4), stage("D", 5), stage("E", 6), stage("W", 7)] },
    ],
    notes: {
      1: "無条件分岐命令 I1 をフェッチします。必ず L1 へ飛ぶことは決まっています。",
      2: "後続の I2 を先読みしつつ、I1 をデコードします。無条件分岐は行き先の計算が単純です。",
      3: "Dステージで分岐先 L1 を確定してPCを更新できるので、先読みした I2 を1つ破棄するだけで済みます。",
      4: "正しい分岐先 I3 が流れ始めます。無駄になった命令は1つ、ストールは1クロックです。",
      5: "I3 が実行、I4 がデコードへと進みます。",
      6: "I3 が書き戻されます。条件分岐の3ストールと比べて詰まりが小さいことが分かります。",
      7: "I4 まで書き戻され、分岐後の流れが完了します。",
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
    return "破棄された命令があります。分岐先が確定するまでに先読みした命令は使えず、捨てて正しい分岐先へ進みます。";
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

let infoModal = null;

function showInfoModal(type, trigger) {
  const content = INFO_CONTENT[type];
  if (!content) return;

  els.infoModalKicker.textContent = content.kicker || "説明";
  els.infoModalTitle.textContent = content.title;
  els.infoModalBody.innerHTML = content.body;
  if (infoModal) infoModal.open(trigger);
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

  infoModal = window.setupInfoModal({
    modal: els.infoModal,
    backdrop: els.infoModalBackdrop,
    closeButton: els.infoModalClose,
  });
  document.querySelectorAll("[data-info]").forEach((button) => {
    button.addEventListener("click", () => showInfoModal(button.dataset.info, button));
  });
}

function initPage() {
  cacheElements();
  bindEvents();
  render();
}

onReady(initPage);
