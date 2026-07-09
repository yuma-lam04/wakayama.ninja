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

// 回路図に描くレジスタ（R0 は常に0で命令に登場しないため省く）。
const DIAGRAM_REGISTERS = ["R1", "R2", "R3", "R4", "R5", "R6", "R7"];

const INFO_CONTENT = {
  overview: {
    kicker: "機構として見る",
    title: "データパスは「制御信号が経路を選ぶ機構」として見る",
    body: `<p>レジスタ・ALU・メモリが並んだ図は、部品名を覚えるだけでは読めません。核心は「制御信号群が全体を駆動する」という点です。まず制御信号群が指示（点線）を出し、その指示どおりに出力選択・ALU・データ選択・入力選択(WE)が働いて、値（実線）が流れます。</p><p><strong>算術論理演算</strong>（加算・減算）は、レジスタ→出力選択→ALU→データ選択→入力選択→レジスタ、というサイクルで動きます。</p><p><strong>メモリ操作</strong>では主記憶が加わります。読出はALUが作ったアドレスで主記憶を読み、データ選択が「メモリ側」を選んでレジスタへ。書込はレジスタの値を主記憶のWEが1の番地へ入れます。</p><p>各レジスタには個別の <code>WE</code>（Write Enable）があり、入力バスの値を取り込むのはWEが1のレジスタだけです。これが「レジスタ入力選択」の実体です。</p>`,
  },
  views: {
    kicker: "2つの見かた",
    title: "素朴な図とレジスタファイル図",
    body: `<p><strong>素朴な図</strong>は、個々のレジスタ・出力選択1/2・入力選択(WE)を1つずつ描いた図です。どのレジスタが選ばれ、どこに書き込まれるかという機構がそのまま見えます。</p><p><strong>レジスタファイル図</strong>は、この「複数のレジスタ＋入力選択＋出力選択」をひとまとめにした箱として描きます。まとめて <em>レジスタファイル</em> と呼ぶのは、それらが常に一組で働く1つの部品だからです。読出ポート2つ・書込ポート1つ・レジスタ番号入力を持つ部品と見ると、図がぐっとシンプルになります。</p><p>2つの図は同じ命令・同じ段階で動きます。中身を開いて見るか、箱としてまとめて見るかの違いだけで、行われている計算は同じです。</p>`,
  },
};

// 各段階が光らせる対象は「役割（role）」で表す。ビューごとに実際の
// SVG要素へ割り当てる（VIEW_MAP）。これで同じ段階定義を両ビューで使える。
const VIEW_MAP = {
  naive: {
    wires: {
      readA: ["nv-rd1", "nv-o1"],
      readB: ["nv-rd2", "nv-o2"],
      aluOut: ["sh-aluout"],
      memAddr: ["sh-memaddr"],
      memRead: ["sh-memread"],
      memWrite: ["nv-store"],
      writeback: ["nv-wb", "nv-inbus"],
    },
    ctrl: {
      outSel1: ["nv-c-os1"],
      outSel2: ["nv-c-os2"],
      aluOp: ["sh-c-alu"],
      dataSel: ["sh-c-ds"],
      we: ["nv-c-we"],
      mem: ["sh-c-mem"],
    },
    modules: {
      control: ["control"],
      alu: ["alu"],
      datasel: ["datasel"],
      memory: ["memory"],
      registers: ["nv-block", "nv-mux1", "nv-mux2"],
    },
  },
  file: {
    wires: {
      readA: ["rf-o1"],
      readB: ["rf-o2"],
      aluOut: ["sh-aluout"],
      memAddr: ["sh-memaddr"],
      memRead: ["sh-memread"],
      memWrite: ["rf-store"],
      writeback: ["rf-wb"],
    },
    ctrl: {
      outSel1: ["rf-c-regsel"],
      outSel2: ["rf-c-regsel"],
      aluOp: ["sh-c-alu"],
      dataSel: ["sh-c-ds"],
      we: ["rf-c-we"],
      mem: ["sh-c-mem"],
    },
    modules: {
      control: ["control"],
      alu: ["alu"],
      datasel: ["datasel"],
      memory: ["memory"],
      registers: ["rf-box"],
    },
  },
};

const SCENARIOS = {
  add: {
    label: "ADD",
    instruction: "R1 ← R2 + R3",
    summary: "R2 と R3 をALUへ送り、足した結果を R1 に書き戻します。",
    roBase: {
      os1: "R2=7", os2: "R3=5",
      aluOp: "加算", aluExpr: "—", dsSrc: "ALU",
      memAddr: "アドレス —", memIO: "—",
      rf1: "読出1: R2 = 7", rf2: "読出2: R3 = 5", rfw: "書込: R1 ← 12",
    },
    steps: [
      {
        title: "制御信号を作る",
        text: "制御信号群が、出力選択1にR2、出力選択2にR3、ALU動作に加算、データ選択にALU、R1のWEを1に設定します。",
        modules: ["control"], wires: [], ctrl: ["outSel1", "outSel2", "aluOp", "dataSel", "we"],
        rowsRead: [], rowWrite: null, weLamps: ["R1"], memWE: false,
        signals: { 出力選択1: "R2", 出力選択2: "R3", ALU動作: "加算", データ選択: "ALU", レジスタ書込: "1(R1)" },
        log: "制御信号群が 出力選択1=R2, 出力選択2=R3, ALU動作=加算, WE(R1)=1 を出す。",
      },
      {
        title: "レジスタを読み出す",
        text: "出力選択1がR2を、出力選択2がR3を選び、その値がALUの2入力へ流れます。",
        modules: ["registers"], wires: ["readA", "readB"], ctrl: ["outSel1", "outSel2"],
        rowsRead: ["R2", "R3"], weLamps: ["R1"],
        signals: { 読出1: "R2 = 7", 読出2: "R3 = 5" },
        log: "出力選択が R2=7 と R3=5 をALUへ送る。",
      },
      {
        title: "ALUで計算する",
        text: "ALUが加算を実行し、7 + 5 = 12 を求めます。",
        modules: ["alu"], wires: ["readA", "readB"], ctrl: ["aluOp"],
        rowsRead: ["R2", "R3"], weLamps: ["R1"],
        signals: { ALU動作: "加算", ALU結果: "12" },
        ro: { aluExpr: "7 + 5 = 12" },
        log: "ALUが 7 + 5 = 12 を計算する。",
      },
      {
        title: "結果を書き戻す",
        text: "データ選択がALUの結果を選び、入力バスへ流します。WEが1のR1だけがこの値を取り込みます。",
        modules: ["datasel"], wires: ["aluOut", "writeback"], ctrl: ["dataSel", "we"],
        rowsRead: [], rowWrite: "R1", weLamps: ["R1"],
        signals: { データ選択: "ALU", 書込先: "R1", 書込値: "12" },
        write: { R1: 12 },
        log: "R1 に 12 を書き込む。",
      },
    ],
  },
  sub: {
    label: "SUB",
    instruction: "R4 ← R2 - R5",
    summary: "R2 から R5 を引き、結果を R4 に書き戻します。",
    roBase: {
      os1: "R2=7", os2: "R5=4",
      aluOp: "減算", aluExpr: "—", dsSrc: "ALU",
      memAddr: "アドレス —", memIO: "—",
      rf1: "読出1: R2 = 7", rf2: "読出2: R5 = 4", rfw: "書込: R4 ← 3",
    },
    steps: [
      {
        title: "制御信号を作る",
        text: "制御信号群が、出力選択1にR2、出力選択2にR5、ALU動作に減算、データ選択にALU、R4のWEを1に設定します。",
        modules: ["control"], wires: [], ctrl: ["outSel1", "outSel2", "aluOp", "dataSel", "we"],
        rowsRead: [], rowWrite: null, weLamps: ["R4"], memWE: false,
        signals: { 出力選択1: "R2", 出力選択2: "R5", ALU動作: "減算", データ選択: "ALU", レジスタ書込: "1(R4)" },
        log: "制御信号群が 出力選択1=R2, 出力選択2=R5, ALU動作=減算, WE(R4)=1 を出す。",
      },
      {
        title: "レジスタを読み出す",
        text: "出力選択1がR2を、出力選択2がR5を選び、その値がALUの2入力へ流れます。",
        modules: ["registers"], wires: ["readA", "readB"], ctrl: ["outSel1", "outSel2"],
        rowsRead: ["R2", "R5"], weLamps: ["R4"],
        signals: { 読出1: "R2 = 7", 読出2: "R5 = 4" },
        log: "出力選択が R2=7 と R5=4 をALUへ送る。",
      },
      {
        title: "ALUで計算する",
        text: "ALUが減算を実行し、7 - 4 = 3 を求めます。",
        modules: ["alu"], wires: ["readA", "readB"], ctrl: ["aluOp"],
        rowsRead: ["R2", "R5"], weLamps: ["R4"],
        signals: { ALU動作: "減算", ALU結果: "3" },
        ro: { aluExpr: "7 - 4 = 3" },
        log: "ALUが 7 - 4 = 3 を計算する。",
      },
      {
        title: "結果を書き戻す",
        text: "データ選択がALUの結果を選び、入力バスへ流します。WEが1のR4だけがこの値を取り込みます。",
        modules: ["datasel"], wires: ["aluOut", "writeback"], ctrl: ["dataSel", "we"],
        rowsRead: [], rowWrite: "R4", weLamps: ["R4"],
        signals: { データ選択: "ALU", 書込先: "R4", 書込値: "3" },
        write: { R4: 3 },
        log: "R4 に 3 を書き込む。",
      },
    ],
  },
  load: {
    label: "LOAD",
    instruction: "R7 ← メモリ[R6 + 0]",
    summary: "R6 の値をアドレスとして主記憶を読み、読んだ値を R7 に書き戻します。",
    roBase: {
      os1: "R6=16", os2: "—",
      aluOp: "加算", aluExpr: "—", dsSrc: "メモリ",
      memAddr: "アドレス —", memIO: "—",
      rf1: "読出1: R6 = 16", rf2: "読出2: —", rfw: "書込: R7 ← 34",
    },
    steps: [
      {
        title: "制御信号を作る",
        text: "メモリ読込では、出力選択1にR6、ALUで加算（アドレス計算）、データ選択にメモリ、R7のWEを1に設定します。",
        modules: ["control"], wires: [], ctrl: ["outSel1", "aluOp", "dataSel", "we", "mem"],
        rowsRead: [], rowWrite: null, weLamps: ["R7"], memWE: false,
        signals: { 出力選択1: "R6", ALU動作: "加算", データ選択: "メモリ", メモリ読込: "1", レジスタ書込: "1(R7)" },
        log: "制御信号群が メモリ読込=1, データ選択=メモリ, WE(R7)=1 を出す。",
      },
      {
        title: "ベースレジスタを読む",
        text: "出力選択1がR6を選び、その値16をALUへ送ります。今回はオフセット0を足します。",
        modules: ["registers"], wires: ["readA"], ctrl: ["outSel1"],
        rowsRead: ["R6"], weLamps: ["R7"],
        signals: { 読出1: "R6 = 16", ずれ: "0" },
        log: "出力選択1が R6=16 をALUへ送る。",
      },
      {
        title: "アドレスを作る",
        text: "ALUで 16 + 0 を計算し、アドレス16を主記憶へ渡します。",
        modules: ["alu", "memory"], wires: ["readA", "memAddr"], ctrl: ["aluOp", "mem"],
        rowsRead: ["R6"], weLamps: ["R7"],
        signals: { ALU動作: "加算", アドレス: "16" },
        ro: { aluExpr: "16 + 0 = 16", memAddr: "アドレス 16" },
        mem: { read: 16 },
        log: "ALUがアドレス16を作り主記憶へ渡す。",
      },
      {
        title: "主記憶を読む",
        text: "主記憶の16番地から34を読み出し、データ選択がメモリ側の値を選びます。",
        modules: ["memory", "datasel"], wires: ["memRead"], ctrl: ["dataSel", "mem"],
        rowsRead: [], weLamps: ["R7"],
        signals: { 読出データ: "34", メモリ読込: "1" },
        ro: { memIO: "読出: 34" },
        mem: { read: 16 },
        log: "主記憶[16] から 34 を読み出す。",
      },
      {
        title: "結果を書き戻す",
        text: "データ選択が選んだ34が入力バスへ流れ、WEが1のR7だけが取り込みます。",
        modules: ["datasel"], wires: ["writeback"], ctrl: ["dataSel", "we"],
        rowsRead: [], rowWrite: "R7", weLamps: ["R7"],
        signals: { データ選択: "メモリ", 書込先: "R7", 書込値: "34" },
        write: { R7: 34 },
        log: "R7 に 34 を書き込む。",
      },
    ],
  },
  store: {
    label: "STORE",
    instruction: "メモリ[R6 + 4] ← R4",
    summary: "R6 + 4 をアドレスにして、R4 の値を主記憶へ書き込みます。",
    roBase: {
      os1: "R6=16", os2: "R4=12",
      aluOp: "加算", aluExpr: "—", dsSrc: "—",
      memAddr: "アドレス —", memIO: "—",
      rf1: "読出1: R6 = 16", rf2: "読出2: R4 = 12", rfw: "書込なし",
    },
    steps: [
      {
        title: "制御信号を作る",
        text: "メモリ書込では、出力選択1にR6、出力選択2にR4、主記憶のWEを1にし、レジスタへの書き戻しはしません。",
        modules: ["control"], wires: [], ctrl: ["outSel1", "outSel2", "aluOp", "mem"],
        rowsRead: [], rowWrite: null, weLamps: [], memWE: true,
        signals: { 出力選択1: "R6", 出力選択2: "R4", ALU動作: "加算", メモリ書込: "1", レジスタ書込: "0" },
        log: "制御信号群が メモリ書込=1, レジスタ書込=0 を出す。",
      },
      {
        title: "レジスタを読み出す",
        text: "出力選択1のR6はアドレス計算用、出力選択2のR4は主記憶へ書くデータとして送られます。",
        modules: ["registers"], wires: ["readA", "memWrite"], ctrl: ["outSel1", "outSel2"],
        rowsRead: ["R6", "R4"], weLamps: [], memWE: true,
        signals: { 読出1: "R6 = 16", 読出2: "R4 = 12", ずれ: "4" },
        log: "R6=16 でアドレス、R4=12 は書込データ。",
      },
      {
        title: "アドレスを作る",
        text: "ALUで 16 + 4 を計算し、アドレス20を主記憶へ渡します。",
        modules: ["alu", "memory"], wires: ["readA", "memAddr", "memWrite"], ctrl: ["aluOp", "mem"],
        rowsRead: ["R6", "R4"], weLamps: [], memWE: true,
        signals: { ALU動作: "加算", アドレス: "20" },
        ro: { aluExpr: "16 + 4 = 20", memAddr: "アドレス 20" },
        mem: { write: 20 },
        log: "ALUがアドレス20を作る。",
      },
      {
        title: "主記憶へ書く",
        text: "主記憶のWEが1なので、R4の値12がアドレス20へ書き込まれます。レジスタには戻りません。",
        modules: ["memory"], wires: ["memWrite"], ctrl: ["mem"],
        rowsRead: [], weLamps: [], memWE: true,
        signals: { 書込値: "12", メモリ書込: "1", レジスタ書込: "0" },
        memoryWriteOp: { address: 20, value: 12 },
        ro: { memIO: "書込: 12" },
        mem: { write: 20 },
        log: "主記憶[20] に 12 を書き込む。書き戻しなし。",
      },
    ],
  },
};

const state = {
  scenarioKey: "add",
  stepIndex: 0,
  view: "naive",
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
    if (step.write) Object.assign(registers, step.write);
    if (step.memoryWriteOp) memory[step.memoryWriteOp.address] = step.memoryWriteOp.value;
  });

  return { registers, memory };
}

// roBase に、現在の段階までの ro を重ねた表示スナップショットを返す。
function getReadouts() {
  const scenario = getScenario();
  const ro = { ...scenario.roBase };
  scenario.steps.slice(0, state.stepIndex + 1).forEach((step) => {
    if (step.ro) Object.assign(ro, step.ro);
  });
  return ro;
}

function buildRegisterRows() {
  const group = document.getElementById("nv-rows");
  const parts = DIAGRAM_REGISTERS.map((name, i) => {
    const y = 76 + i * 34;
    const cy = y + 15;
    return [
      `<line id="nv-in-${name}" class="dp-wire" x1="30" y1="${cy}" x2="66" y2="${cy}" />`,
      `<circle id="nv-we-${name}" class="dp-lamp" cx="52" cy="${cy}" r="6" />`,
      `<rect id="nv-row-${name}" class="dp-reg" x="66" y="${y}" width="88" height="30" rx="4" />`,
      `<text class="dp-t" x="74" y="${cy + 4}">${name}</text>`,
      `<text id="nv-val-${name}" class="dp-t-val dp-end" x="148" y="${cy + 4}">0</text>`,
    ].join("");
  });
  group.innerHTML = parts.join("");
}

function clearActive() {
  document.querySelectorAll(".dp-svg .is-active, .dp-svg .is-selected, .dp-svg .is-on")
    .forEach((el) => el.classList.remove("is-active", "is-selected", "is-on"));
}

function setActive(id) {
  const el = document.getElementById(id);
  if (el) el.classList.add("is-active");
}

function renderDiagram(values) {
  const scenario = getScenario();
  const step = getCurrentStep();
  const ro = getReadouts();
  const map = VIEW_MAP[state.view];

  // ビューの表示切替
  document.getElementById("viewNaive").hidden = state.view !== "naive";
  document.getElementById("viewFile").hidden = state.view !== "file";

  clearActive();

  // モジュール
  step.modules.forEach((m) => (map.modules[m] || []).forEach(setActive));
  // データ線
  step.wires.forEach((role) => (map.wires[role] || []).forEach(setActive));
  // 制御線
  step.ctrl.forEach((tok) => (map.ctrl[tok] || []).forEach(setActive));

  // 素朴な図に固有の強調（行・WEランプ・入力スタブ）
  if (state.view === "naive") {
    (step.rowsRead || []).forEach((r) => {
      const row = document.getElementById(`nv-row-${r}`);
      if (row) row.classList.add("is-selected");
    });
    if (step.rowWrite) {
      const row = document.getElementById(`nv-row-${step.rowWrite}`);
      if (row) row.classList.add("is-selected");
      setActive(`nv-in-${step.rowWrite}`);
    }
    (step.weLamps || []).forEach((r) => {
      const lamp = document.getElementById(`nv-we-${r}`);
      if (lamp) lamp.classList.add("is-on");
    });
  }

  if (step.memWE) {
    document.getElementById("mem-we-lamp").classList.add("is-on");
  }

  // 値の表示更新
  DIAGRAM_REGISTERS.forEach((name) => {
    const el = document.getElementById(`nv-val-${name}`);
    if (el) el.textContent = String(values.registers[name]);
  });

  els.os1.textContent = ro.os1;
  els.os2.textContent = ro.os2;
  els.aluOp.textContent = ro.aluOp;
  els.aluExpr.textContent = ro.aluExpr;
  els.dsSrc.textContent = ro.dsSrc;
  els.memAddr.textContent = ro.memAddr;
  els.memIO.textContent = ro.memIO;
  els.rf1.textContent = ro.rf1;
  els.rf2.textContent = ro.rf2;
  els.rfw.textContent = ro.rfw;

  // 制御信号群の中身
  const entries = Object.entries(step.signals);
  const fmt = (list) => list.map(([k, v]) => `${k}=${v}`).join("  ");
  els.ctrlText.textContent = fmt(entries.slice(0, 3));
  els.ctrlText2.textContent = fmt(entries.slice(3));
}

function renderInstruction() {
  const scenario = getScenario();
  els.instructionText.textContent = scenario.instruction;
  els.instructionSummary.textContent = scenario.summary;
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
  const step = getCurrentStep();
  const readSet = new Set(step.rowsRead || []);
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
  const readAddress = step.mem && step.mem.read != null ? String(step.mem.read) : null;
  const writtenAddress = step.memoryWriteOp
    ? String(step.memoryWriteOp.address)
    : step.mem && step.mem.write != null
      ? String(step.mem.write)
      : null;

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
  els.eventLog.innerHTML = getScenario().steps
    .slice(0, state.stepIndex + 1)
    .map((step) => `<li>${step.log}</li>`)
    .join("");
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

  document.querySelectorAll(".mode-group .mode-button").forEach((button) => {
    button.classList.toggle("is-active", button.dataset.scenario === key);
  });

  render();
}

function setView(view) {
  state.view = view;
  document.querySelectorAll(".view-group .mode-button").forEach((button) => {
    button.classList.toggle("is-active", button.dataset.view === view);
  });
  render(); // 現在の段階を保持したまま図だけ切り替える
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

let infoModal = null;

function openInfo(key, trigger) {
  const content = INFO_CONTENT[key];
  if (!content) return;

  els.infoModalKicker.textContent = content.kicker;
  els.infoModalTitle.textContent = content.title;
  els.infoModalBody.innerHTML = content.body;
  if (infoModal) infoModal.open(trigger);
}

function bind() {
  els.instructionText = document.getElementById("instructionText");
  els.instructionSummary = document.getElementById("instructionSummary");
  els.os1 = document.getElementById("nv-os1");
  els.os2 = document.getElementById("nv-os2");
  els.aluOp = document.getElementById("alu-op");
  els.aluExpr = document.getElementById("alu-expr");
  els.dsSrc = document.getElementById("ds-src");
  els.memAddr = document.getElementById("mem-addr");
  els.memIO = document.getElementById("mem-io");
  els.rf1 = document.getElementById("rf-r1");
  els.rf2 = document.getElementById("rf-r2");
  els.rfw = document.getElementById("rf-w");
  els.ctrlText = document.getElementById("ctrl-text");
  els.ctrlText2 = document.getElementById("ctrl-text2");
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

  document.querySelectorAll(".mode-group .mode-button").forEach((button) => {
    button.addEventListener("click", () => setScenario(button.dataset.scenario));
  });
  document.querySelectorAll(".view-group .mode-button").forEach((button) => {
    button.addEventListener("click", () => setView(button.dataset.view));
  });

  els.resetButton.addEventListener("click", reset);
  els.stepButton.addEventListener("click", stepForward);
  els.playButton.addEventListener("click", togglePlay);

  infoModal = window.setupInfoModal({
    modal: els.infoModal,
    backdrop: document.getElementById("infoModalBackdrop"),
    closeButton: document.getElementById("infoModalClose"),
  });
  document.querySelectorAll(".info-button").forEach((button) => {
    button.addEventListener("click", () => openInfo(button.dataset.info, button));
  });
}

document.addEventListener("DOMContentLoaded", () => {
  bind();
  buildRegisterRows();
  render();
});
