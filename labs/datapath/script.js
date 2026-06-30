const BASE_REGISTERS = {
  R0: 0,
  R1: 3,
  R2: 7,
  R3: 5,
  R4: 12,
  R5: 4,
  R6: 16,
  R7: 0,
};

const BASE_MEMORY = {
  12: 21,
  16: 34,
  20: 8,
  24: 55,
};

const INFO_CONTENT = {
  overview: {
    kicker: "値の通り道",
    title: "図は部品名ではなく、値の通り道として見る",
    body: `<p>レジスタ、ALU、メモリが並んだ図は、部品名を覚えるだけだと読みにくくなります。まずは「値がどこから出て、どこを通って、どこへ戻るか」を追います。</p><div class="info-diagram"><div class="info-flow"><span class="info-flow-step">レジスタを読む</span><span class="info-flow-arrow">→</span><span class="info-flow-step">ALUで計算</span><span class="info-flow-arrow">→</span><span class="info-flow-step">必要ならメモリ</span><span class="info-flow-arrow">→</span><span class="info-flow-step">書き戻し</span></div></div><div class="info-grid"><div class="info-mini-card"><strong>ADD/SUB</strong><p>レジスタから2つの値を読み、ALUで計算し、結果をレジスタへ戻します。</p></div><div class="info-mini-card"><strong>LOAD/STORE</strong><p>ALUはメモリアドレスを作ります。LOADは読んだ値を戻し、STOREはメモリへ書いて終わります。</p></div></div><p class="info-note">制御信号は、値の通り道にあるスイッチを切り替える合図だと見ると読みやすくなります。</p>`,
  },
};

const SCENARIOS = {
  add: {
    label: "ADD",
    instruction: "R1 ← R2 + R3",
    summary: "R2 と R3 をALUへ送り、足した結果を R1 に書き戻します。",
    reads: ["R2", "R3"],
    writeRegister: "R1",
    operation: "ADD",
    result: (registers) => registers.R2 + registers.R3,
    steps: [
      {
        title: "制御信号を決める",
        text: "加算命令なので、ALUは加算、最後はレジスタへ書き戻す設定になります。",
        modules: ["control"],
        wires: ["control"],
        signals: { レジスタ書込: "1", メモリ読込: "0", メモリ書込: "0", ALU動作: "加算" },
        log: "制御回路が レジスタ書込=1, ALU動作=加算 を出す。",
      },
      {
        title: "レジスタを読む",
        text: "R2 と R3 の値をレジスタファイルから取り出します。",
        modules: ["registers", "control"],
        wires: ["reg-a", "reg-b", "control"],
        signals: { 読み出しA: "R2", 読み出しB: "R3", レジスタ書込: "1" },
        log: "R2=7, R3=5 を読む。",
      },
      {
        title: "ALUで計算する",
        text: "2つの入力がALUに入り、7 + 5 が計算されます。",
        modules: ["registers", "alu"],
        wires: ["reg-a", "reg-b"],
        signals: { ALU動作: "加算", ALU結果: "12" },
        log: "ALUが 7 + 5 = 12 を計算する。",
      },
      {
        title: "結果を書き戻す",
        text: "ALUの結果 12 を R1 に書き戻します。",
        modules: ["alu", "writeback", "registers"],
        wires: ["alu-writeback", "writeback-register"],
        signals: { 書込先: "R1", 書込値: "12", レジスタ書込: "1" },
        write: { R1: 12 },
        log: "R1 に 12 を書き戻す。",
      },
    ],
  },
  sub: {
    label: "SUB",
    instruction: "R4 ← R2 - R5",
    summary: "R2 から R5 を引き、結果を R4 に書き戻します。",
    reads: ["R2", "R5"],
    writeRegister: "R4",
    operation: "SUB",
    result: (registers) => registers.R2 - registers.R5,
    steps: [
      {
        title: "制御信号を決める",
        text: "減算命令なので、ALUは減算、最後はレジスタへ書き戻す設定になります。",
        modules: ["control"],
        wires: ["control"],
        signals: { レジスタ書込: "1", メモリ読込: "0", メモリ書込: "0", ALU動作: "減算" },
        log: "制御回路が レジスタ書込=1, ALU動作=減算 を出す。",
      },
      {
        title: "レジスタを読む",
        text: "R2 と R5 の値をレジスタファイルから取り出します。",
        modules: ["registers", "control"],
        wires: ["reg-a", "reg-b", "control"],
        signals: { 読み出しA: "R2", 読み出しB: "R5", レジスタ書込: "1" },
        log: "R2=7, R5=4 を読む。",
      },
      {
        title: "ALUで計算する",
        text: "ALUが 7 - 4 を計算します。",
        modules: ["registers", "alu"],
        wires: ["reg-a", "reg-b"],
        signals: { ALU動作: "減算", ALU結果: "3" },
        log: "ALUが 7 - 4 = 3 を計算する。",
      },
      {
        title: "結果を書き戻す",
        text: "ALUの結果 3 を R4 に書き戻します。",
        modules: ["alu", "writeback", "registers"],
        wires: ["alu-writeback", "writeback-register"],
        signals: { 書込先: "R4", 書込値: "3", レジスタ書込: "1" },
        write: { R4: 3 },
        log: "R4 に 3 を書き戻す。",
      },
    ],
  },
  load: {
    label: "LOAD",
    instruction: "R7 ← メモリ[R6 + 0]",
    summary: "R6 の値をアドレスとしてメモリを読み、読んだ値を R7 に書き戻します。",
    reads: ["R6"],
    writeRegister: "R7",
    operation: "ADD",
    memoryAddress: 16,
    memoryRead: 34,
    steps: [
      {
        title: "制御信号を決める",
        text: "メモリ読込ではアドレス計算、メモリ読み出し、レジスタ書き戻しが必要です。",
        modules: ["control"],
        wires: ["control"],
        signals: { レジスタ書込: "1", メモリ読込: "1", メモリ書込: "0", ALU動作: "加算" },
        log: "制御回路が メモリ読込=1, レジスタ書込=1 を出す。",
      },
      {
        title: "ベースレジスタを読む",
        text: "R6 の値 16 を読み、ALUへ送ります。今回はオフセット0を足します。",
        modules: ["registers", "alu"],
        wires: ["reg-a"],
        signals: { 読み出しA: "R6", ずれ: "0", ALU動作: "加算" },
        log: "R6=16 と offset=0 をALUへ送る。",
      },
      {
        title: "アドレスを作る",
        text: "ALUで 16 + 0 を計算し、メモリアドレス16を作ります。",
        modules: ["alu", "memory"],
        wires: ["alu-memory"],
        signals: { アドレス: "16", メモリ読込: "1" },
        log: "ALUがメモリアドレス16を作る。",
      },
      {
        title: "メモリを読む",
        text: "メモリの16番地から 34 を読みます。",
        modules: ["memory", "writeback"],
        wires: ["memory-writeback"],
        signals: { 読み出した値: "34", メモリ読込: "1" },
        log: "メモリ[16] から 34 を読む。",
      },
      {
        title: "結果を書き戻す",
        text: "読んだ値 34 を R7 に書き戻します。",
        modules: ["writeback", "registers"],
        wires: ["writeback-register"],
        signals: { 書込先: "R7", 書込値: "34", レジスタ書込: "1" },
        write: { R7: 34 },
        log: "R7 に 34 を書き戻す。",
      },
    ],
  },
  store: {
    label: "STORE",
    instruction: "メモリ[R6 + 4] ← R4",
    summary: "R6 + 4 をアドレスにして、R4 の値をメモリへ書き込みます。",
    reads: ["R6", "R4"],
    operation: "ADD",
    memoryAddress: 20,
    memoryWrite: 12,
    steps: [
      {
        title: "制御信号を決める",
        text: "メモリ書込ではレジスタへの書き戻しはせず、メモリ書き込みを有効にします。",
        modules: ["control"],
        wires: ["control"],
        signals: { レジスタ書込: "0", メモリ読込: "0", メモリ書込: "1", ALU動作: "加算" },
        log: "制御回路が メモリ書込=1, レジスタ書込=0 を出す。",
      },
      {
        title: "レジスタを読む",
        text: "R6 はアドレス計算用、R4 はメモリへ書くデータとして読みます。",
        modules: ["registers", "control"],
        wires: ["reg-a", "reg-b", "control"],
        signals: { 読み出しA: "R6", 読み出しB: "R4", ずれ: "4" },
        log: "R6=16 と R4=12 を読む。",
      },
      {
        title: "アドレスを作る",
        text: "ALUで 16 + 4 を計算し、メモリアドレス20を作ります。",
        modules: ["alu", "memory"],
        wires: ["reg-a", "alu-memory"],
        signals: { アドレス: "20", ALU動作: "加算" },
        log: "ALUがメモリアドレス20を作る。",
      },
      {
        title: "メモリへ書く",
        text: "R4 の値 12 をメモリ[20] に書き込みます。レジスタには戻りません。",
        modules: ["registers", "memory"],
        wires: ["reg-b", "alu-memory"],
        signals: { 書込値: "12", メモリ書込: "1", レジスタ書込: "0" },
        memoryWriteOp: { address: 20, value: 12 },
        log: "メモリ[20] に 12 を書き込む。",
      },
    ],
  },
};

const state = {
  scenarioKey: "add",
  stepIndex: 0,
  timer: null,
};

const els = {};

function cloneBaseRegisters() {
  return { ...BASE_REGISTERS };
}

function cloneBaseMemory() {
  return { ...BASE_MEMORY };
}

function getScenario() {
  return SCENARIOS[state.scenarioKey];
}

function getCurrentStep() {
  return getScenario().steps[state.stepIndex];
}

function getValuesUntilStep() {
  const registers = cloneBaseRegisters();
  const memory = cloneBaseMemory();
  const scenario = getScenario();

  scenario.steps.slice(0, state.stepIndex + 1).forEach((step) => {
    if (step.write) {
      Object.assign(registers, step.write);
    }
    if (step.memoryWriteOp) {
      memory[step.memoryWriteOp.address] = step.memoryWriteOp.value;
    }
  });

  return { registers, memory };
}

function renderInstruction() {
  const scenario = getScenario();
  els.instructionText.textContent = scenario.instruction;
  els.instructionSummary.textContent = scenario.summary;
}

function renderDiagram(values) {
  const scenario = getScenario();
  const step = getCurrentStep();
  const reads = scenario.reads.map((name) => `${name} = ${BASE_REGISTERS[name]}`).join(", ");

  els.registerReadout.textContent = reads || "今回は読みません";
  els.aluTitle.textContent = scenario.operation === "SUB" ? "減算" : "加算";

  if (scenario.label === "ADD") {
    els.aluReadout.textContent = "7 + 5 = 12";
    els.memoryReadout.textContent = "今回は使いません";
    els.writebackReadout.textContent = "R1 に 12 を入れる";
  } else if (scenario.label === "SUB") {
    els.aluReadout.textContent = "7 - 4 = 3";
    els.memoryReadout.textContent = "今回は使いません";
    els.writebackReadout.textContent = "R4 に 3 を入れる";
  } else if (scenario.label === "LOAD") {
    els.aluReadout.textContent = "16 + 0 = 16";
    els.memoryReadout.textContent = "メモリ[16] = 34";
    els.writebackReadout.textContent = "R7 に 34 を入れる";
  } else {
    els.aluReadout.textContent = "16 + 4 = 20";
    els.memoryReadout.textContent = "メモリ[20] に 12 を書く";
    els.writebackReadout.textContent = "書き戻しなし";
  }

  els.controlReadout.textContent = Object.entries(step.signals)
    .map(([key, value]) => `${key}=${value}`)
    .join(", ");

  document.querySelectorAll("[data-module]").forEach((el) => {
    el.classList.toggle("is-active", step.modules.includes(el.dataset.module));
  });

  document.querySelectorAll("[data-wire]").forEach((el) => {
    el.classList.toggle("is-active", step.wires.includes(el.dataset.wire));
  });

  return values;
}

function renderStatus() {
  const step = getCurrentStep();
  els.stepValue.textContent = String(state.stepIndex + 1);
  els.statusText.textContent = `${step.title}: ${step.text}`;
  els.signalList.innerHTML = Object.entries(step.signals)
    .map(([key, value]) => `<div><dt>${key}</dt><dd>${value}</dd></div>`)
    .join("");
}

function renderRegisterGrid(values) {
  const scenario = getScenario();
  const step = getCurrentStep();
  const readSet = new Set(scenario.reads);
  const written = step.write ? Object.keys(step.write) : [];

  els.registerGrid.innerHTML = Object.entries(values.registers)
    .map(([name, value]) => {
      const classes = ["value-cell"];
      if (readSet.has(name)) classes.push("is-read");
      if (written.includes(name)) classes.push("is-written");
      return `<div class="${classes.join(" ")}"><span>${name}</span><strong>${value}</strong></div>`;
    })
    .join("");
}

function renderMemoryGrid(values) {
  const step = getCurrentStep();
  const readAddress = step.signals.アドレス || null;
  const writtenAddress = step.memoryWriteOp ? String(step.memoryWriteOp.address) : null;

  els.memoryGrid.innerHTML = Object.entries(values.memory)
    .map(([address, value]) => {
      const classes = ["value-cell"];
      if (readAddress === address) classes.push("is-read");
      if (writtenAddress === address) classes.push("is-written");
      return `<div class="${classes.join(" ")}"><span>addr ${address}</span><strong>${value}</strong></div>`;
    })
    .join("");
}

function renderLog() {
  const logs = getScenario().steps
    .slice(0, state.stepIndex + 1)
    .map((step) => `<li>${step.log}</li>`)
    .join("");

  els.eventLog.innerHTML = logs;
}

function render() {
  const values = getValuesUntilStep();
  renderInstruction();
  renderDiagram(values);
  renderStatus();
  renderRegisterGrid(values);
  renderMemoryGrid(values);
  renderLog();
  updateButtons();
}

function updateButtons() {
  const scenario = getScenario();
  els.stepButton.disabled = state.stepIndex >= scenario.steps.length - 1;
  els.playButton.textContent = state.timer ? "停止" : "再生";
}

function setScenario(key) {
  stopTimer();
  state.scenarioKey = key;
  state.stepIndex = 0;

  document.querySelectorAll(".mode-button").forEach((button) => {
    button.classList.toggle("is-active", button.dataset.scenario === key);
  });

  render();
}

function stepForward() {
  const scenario = getScenario();
  if (state.stepIndex < scenario.steps.length - 1) {
    state.stepIndex += 1;
    render();
  } else {
    stopTimer();
  }
}

function reset() {
  stopTimer();
  state.stepIndex = 0;
  render();
}

function togglePlay() {
  if (state.timer) {
    stopTimer();
    render();
    return;
  }

  state.timer = window.setInterval(() => {
    const scenario = getScenario();
    if (state.stepIndex >= scenario.steps.length - 1) {
      stopTimer();
      render();
      return;
    }
    stepForward();
  }, 1050);

  updateButtons();
}

function stopTimer() {
  if (!state.timer) return;
  window.clearInterval(state.timer);
  state.timer = null;
}

function openInfo(key) {
  const content = INFO_CONTENT[key];
  if (!content) return;

  els.infoModalKicker.textContent = content.kicker;
  els.infoModalTitle.textContent = content.title;
  els.infoModalBody.innerHTML = content.body;
  els.infoModal.classList.remove("hidden");
}

function closeInfo() {
  els.infoModal.classList.add("hidden");
}

function bind() {
  els.instructionText = document.getElementById("instructionText");
  els.instructionSummary = document.getElementById("instructionSummary");
  els.registerReadout = document.getElementById("registerReadout");
  els.aluTitle = document.getElementById("aluTitle");
  els.aluReadout = document.getElementById("aluReadout");
  els.memoryReadout = document.getElementById("memoryReadout");
  els.writebackReadout = document.getElementById("writebackReadout");
  els.controlReadout = document.getElementById("controlReadout");
  els.stepValue = document.getElementById("stepValue");
  els.statusText = document.getElementById("statusText");
  els.signalList = document.getElementById("signalList");
  els.registerGrid = document.getElementById("registerGrid");
  els.memoryGrid = document.getElementById("memoryGrid");
  els.eventLog = document.getElementById("eventLog");
  els.resetButton = document.getElementById("resetButton");
  els.stepButton = document.getElementById("stepButton");
  els.playButton = document.getElementById("playButton");
  els.infoModal = document.getElementById("infoModal");
  els.infoModalKicker = document.getElementById("infoModalKicker");
  els.infoModalTitle = document.getElementById("infoModalTitle");
  els.infoModalBody = document.getElementById("infoModalBody");

  document.querySelectorAll(".mode-button").forEach((button) => {
    button.addEventListener("click", () => setScenario(button.dataset.scenario));
  });

  els.resetButton.addEventListener("click", reset);
  els.stepButton.addEventListener("click", stepForward);
  els.playButton.addEventListener("click", togglePlay);

  document.querySelectorAll(".info-button").forEach((button) => {
    button.addEventListener("click", () => openInfo(button.dataset.info));
  });

  document.getElementById("infoModalClose").addEventListener("click", closeInfo);
  document.getElementById("infoModalBackdrop").addEventListener("click", closeInfo);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeInfo();
  });
}

document.addEventListener("DOMContentLoaded", () => {
  bind();
  render();
});
