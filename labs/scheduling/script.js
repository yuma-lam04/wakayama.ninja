const PROCESSES = [
  { id: "P1", arrival: 0, burst: 5, className: "process-p1" },
  { id: "P2", arrival: 1, burst: 3, className: "process-p2" },
  { id: "P3", arrival: 2, burst: 6, className: "process-p3" },
  { id: "P4", arrival: 4, burst: 2, className: "process-p4" },
];

const MODE_TEXT = {
  fcfs: {
    label: "FCFS",
    note: "先に到着したプロセスを選び、終わるまでCPUを渡しません。",
  },
  rr: {
    label: "Round Robin",
    note: "時間片2で交代します。長いプロセスがCPUを独占しにくくなります。",
  },
  srt: {
    label: "SRT",
    note: "到着済みの中で残り時間が最も短いプロセスを選びます。",
  },
};

const INFO_CONTENT = {
  overview: {
    kicker: "Scheduling",
    title: "CPUを渡す順番を決める",
    body: `<p>プロセススケジューリングは、実行可能なプロセスの中から、次にCPUを使うものを選ぶ仕組みです。CPUが1つなら、同時に走れるプロセスは基本的に1つだけです。</p><div class="info-diagram"><div class="info-flow"><span class="info-flow-step">到着</span><span class="info-flow-arrow">→</span><span class="info-flow-step">待ち行列</span><span class="info-flow-arrow">→</span><span class="info-flow-step">CPU</span><span class="info-flow-arrow">→</span><span class="info-flow-step">完了</span></div></div><div class="info-grid"><div class="info-mini-card"><strong>FCFS</strong><p>先に来たものを先に実行します。単純ですが、長い処理が前に来ると後ろが待ちます。</p></div><div class="info-mini-card"><strong>Round Robin</strong><p>時間片ごとに交代します。長い処理の独占を避けやすい方式です。</p></div><div class="info-mini-card"><strong>SRT</strong><p>残り時間が短いものを優先します。平均待ち時間は短くなりやすい一方、長い処理が後回しになりがちです。</p></div></div>`,
  },
  cpu: {
    kicker: "CPU",
    title: "今CPUを使っているプロセス",
    body: `<p>1つのCPUでは、同時に実行できるプロセスは基本的に1つです。スケジューラは、待っているプロセスの中から1つを選び、CPUを渡します。</p><p>この可視化では、CPUに入っているプロセスだけがその時刻に残り時間を1つ減らします。</p>`,
  },
  ready: {
    kicker: "Ready queue",
    title: "実行待ちのプロセス",
    body: `<p>待ち行列には、到着済みで、まだ完了しておらず、CPUを待っているプロセスが入ります。</p><p>FCFSとRound Robinでは列の順番が重要です。SRTでは「残り時間が短いか」を毎時刻見直します。</p><p class="info-note">待ち行列にいる時間が長いほど、そのプロセスの待ち時間は増えます。</p>`,
  },
  gantt: {
    kicker: "Gantt chart",
    title: "CPU割り当てを横に並べる",
    body: `<p>ガントチャートは、時刻ごとにどのプロセスがCPUを使ったかを見る表です。方式ごとの違いが一番見えやすい場所です。</p><div class="info-diagram"><div class="info-flow"><span class="info-flow-step">横方向</span><span class="info-flow-arrow">=</span><span class="info-flow-step">時刻</span><span class="info-flow-step">色</span><span class="info-flow-arrow">=</span><span class="info-flow-step">プロセス</span></div></div><p>下段の各プロセス行では、実行中・待機中・完了済みの状態を同じ時刻で見比べられます。</p>`,
  },
  processes: {
    kicker: "Process list",
    title: "同じプロセス列で比較する",
    body: `<p>到着時刻は、そのプロセスが実行可能になる時刻です。実行時間は、完了までに必要なCPU時間です。</p><p>どの方式でも同じ4本のプロセスを使います。</p>`,
  },
  timeline: {
    kicker: "Timeline",
    title: "横方向が時刻",
    body: `<p>表の横方向は時刻です。現在の時刻は枠で強調され、まだ先の時刻は薄く表示されます。</p>`,
  },
  running: {
    kicker: "Running",
    title: "実行中プロセス",
    body: `<p>実行中のプロセスは、この時刻に残り時間を1つ減らします。CPUが空いている時刻は idle と表示します。</p>`,
  },
  queue: {
    kicker: "Queue",
    title: "待ち行列の見方",
    body: `<p>FCFSとRound Robinでは待ち行列の順番が重要です。SRTでは残り時間が短いものを優先するため、表示は残り時間順に近くなります。</p>`,
  },
  remaining: {
    kicker: "Remaining time",
    title: "残り時間と完了時刻",
    body: `<p>残り時間が0になると完了です。完了時刻から到着時刻を引くとターンアラウンド時間、さらに実行時間を引くと待ち時間になります。</p>`,
  },
  log: {
    kicker: "Log",
    title: "各時刻の選択理由を残す",
    body: `<p>ログには、その時刻にどのプロセスがCPUを使ったかを残します。方式を切り替えて、同じプロセス列でも順番が変わることを見ます。</p>`,
  },
};

const state = {
  mode: "fcfs",
  tick: 0,
  timer: null,
};

const els = {};

function cloneProcesses() {
  return PROCESSES.map((process, index) => ({
    ...process,
    order: index,
    remaining: process.burst,
    completion: null,
  }));
}

function getProcessClass(id) {
  const process = PROCESSES.find((item) => item.id === id);
  return process ? process.className : "";
}

function getReadyProcesses(processes, time, runningId = null) {
  return processes
    .filter((process) => process.arrival <= time && process.remaining > 0 && process.id !== runningId)
    .sort((a, b) => a.arrival - b.arrival || a.order - b.order);
}

function snapshot(processes, time, runningId, readyIds) {
  return {
    time,
    runningId,
    readyIds,
    remaining: Object.fromEntries(processes.map((process) => [process.id, process.remaining])),
    completedIds: processes.filter((process) => process.remaining === 0).map((process) => process.id),
  };
}

function simulateFcfs() {
  const processes = cloneProcesses();
  const schedule = [];
  const snapshots = [];
  let time = 0;
  let current = null;

  while (processes.some((process) => process.remaining > 0) && time < 60) {
    if (!current) {
      current = getReadyProcesses(processes, time)[0] || null;
    }

    const ready = getReadyProcesses(processes, time, current ? current.id : null).map((process) => process.id);
    snapshots.push(snapshot(processes, time, current ? current.id : null, ready));

    if (current) {
      schedule.push(current.id);
      current.remaining -= 1;
      if (current.remaining === 0) {
        current.completion = time + 1;
        current = null;
      }
    } else {
      schedule.push("idle");
    }

    time += 1;
  }

  return buildResult(processes, schedule, snapshots);
}

function simulateSrt() {
  const processes = cloneProcesses();
  const schedule = [];
  const snapshots = [];
  let time = 0;

  while (processes.some((process) => process.remaining > 0) && time < 60) {
    const readyProcesses = processes
      .filter((process) => process.arrival <= time && process.remaining > 0)
      .sort((a, b) => a.remaining - b.remaining || a.arrival - b.arrival || a.order - b.order);
    const current = readyProcesses[0] || null;
    const ready = readyProcesses.slice(1).map((process) => process.id);
    snapshots.push(snapshot(processes, time, current ? current.id : null, ready));

    if (current) {
      schedule.push(current.id);
      current.remaining -= 1;
      if (current.remaining === 0) current.completion = time + 1;
    } else {
      schedule.push("idle");
    }

    time += 1;
  }

  return buildResult(processes, schedule, snapshots);
}

function simulateRoundRobin() {
  const processes = cloneProcesses();
  const schedule = [];
  const snapshots = [];
  const queue = [];
  const queued = new Set();
  let time = 0;
  let current = null;
  let quantumLeft = 0;

  while (processes.some((process) => process.remaining > 0) && time < 60) {
    processes.forEach((process) => {
      if (process.arrival === time && process.remaining > 0 && process !== current && !queued.has(process.id)) {
        queue.push(process);
        queued.add(process.id);
      }
    });

    if (!current && queue.length > 0) {
      current = queue.shift();
      queued.delete(current.id);
      quantumLeft = 2;
    }

    snapshots.push(snapshot(processes, time, current ? current.id : null, queue.map((process) => process.id)));

    if (current) {
      schedule.push(current.id);
      current.remaining -= 1;
      quantumLeft -= 1;

      if (current.remaining === 0) {
        current.completion = time + 1;
        current = null;
        quantumLeft = 0;
      } else if (quantumLeft === 0) {
        queue.push(current);
        queued.add(current.id);
        current = null;
      }
    } else {
      schedule.push("idle");
    }

    time += 1;
  }

  return buildResult(processes, schedule, snapshots);
}

function buildResult(processes, schedule, snapshots) {
  const rows = processes.map((process) => {
    const turnaround = process.completion - process.arrival;
    const waiting = turnaround - process.burst;
    return { ...process, turnaround, waiting };
  });

  const averageWaiting = rows.reduce((sum, process) => sum + process.waiting, 0) / rows.length;
  const averageTurnaround = rows.reduce((sum, process) => sum + process.turnaround, 0) / rows.length;
  return { rows, schedule, snapshots, averageWaiting, averageTurnaround };
}

function getSimulation() {
  if (state.mode === "rr") return simulateRoundRobin();
  if (state.mode === "srt") return simulateSrt();
  return simulateFcfs();
}

function cacheElements() {
  els.processGrid = document.getElementById("processGrid");
  els.ganttWrap = document.getElementById("ganttWrap");
  els.timeValue = document.getElementById("timeValue");
  els.statusText = document.getElementById("statusText");
  els.completeValue = document.getElementById("completeValue");
  els.waitValue = document.getElementById("waitValue");
  els.turnaroundValue = document.getElementById("turnaroundValue");
  els.cpuSlot = document.getElementById("cpuSlot");
  els.readyQueue = document.getElementById("readyQueue");
  els.processTable = document.getElementById("processTable");
  els.eventLog = document.getElementById("eventLog");
  els.resetButton = document.getElementById("resetButton");
  els.stepButton = document.getElementById("stepButton");
  els.playButton = document.getElementById("playButton");
  els.infoModal = document.getElementById("infoModal");
  els.infoModalBackdrop = document.getElementById("infoModalBackdrop");
  els.infoModalClose = document.getElementById("infoModalClose");
  els.infoModalKicker = document.getElementById("infoModalKicker");
  els.infoModalTitle = document.getElementById("infoModalTitle");
  els.infoModalBody = document.getElementById("infoModalBody");
  els.modeButtons = Array.from(document.querySelectorAll("[data-mode]"));
}

function renderProcessGrid() {
  els.processGrid.innerHTML = PROCESSES.map((process) => `
    <article class="process-card">
      <span class="process-token ${process.className}">${process.id}</span>
      <dl>
        <div><dt>到着</dt><dd>${process.arrival}</dd></div>
        <div><dt>実行</dt><dd>${process.burst}</dd></div>
      </dl>
    </article>
  `).join("");
}

function renderGantt(simulation) {
  const cells = [`<div class="gantt-cell gantt-head">時刻</div>`];
  simulation.schedule.forEach((_, time) => {
    cells.push(`<div class="gantt-cell gantt-head">T${time}</div>`);
  });

  cells.push(`<div class="gantt-cell gantt-head">CPU</div>`);
  simulation.schedule.forEach((id, time) => {
    cells.push(renderGanttCell(time, id === "idle" ? "idle" : "run", id));
  });

  PROCESSES.forEach((process) => {
    cells.push(`<div class="gantt-cell gantt-label"><span class="process-token ${process.className}">${process.id}</span></div>`);
    simulation.schedule.forEach((_, time) => {
      const snap = simulation.snapshots[time];
      const remaining = snap.remaining[process.id];
      let stateName = "empty";
      let label = "";

      if (snap.runningId === process.id) {
        stateName = "run";
        label = "実行";
      } else if (snap.readyIds.includes(process.id)) {
        stateName = "wait";
        label = "待機";
      } else if (process.arrival > time) {
        stateName = "empty";
      } else if (remaining === 0) {
        stateName = "done";
        label = "完了";
      }

      cells.push(renderGanttCell(time, stateName, label, process.className));
    });
  });

  els.ganttWrap.innerHTML = `<div class="gantt-grid" style="grid-template-columns: 5rem repeat(${simulation.schedule.length}, minmax(2.6rem, 1fr));">${cells.join("")}</div>`;
}

function renderGanttCell(time, stateName, label, processClass = "") {
  const classes = ["gantt-cell"];
  if (time === state.tick) classes.push("is-current");
  if (time > state.tick) classes.push("is-future");

  if (time > state.tick) {
    return `<div class="${classes.join(" ")}"></div>`;
  }

  if (stateName === "empty") {
    return `<div class="${classes.join(" ")}"></div>`;
  }

  const runClasses = ["gantt-run"];
  if (stateName === "idle") {
    runClasses.push("is-idle");
  } else if (stateName === "wait") {
    runClasses.push("is-wait");
  } else if (stateName === "done") {
    runClasses.push("is-done");
  } else {
    runClasses.push(processClass || getProcessClass(label));
  }

  return `<div class="${classes.join(" ")}"><span class="${runClasses.join(" ")}">${label}</span></div>`;
}

function renderRuntime(snapshotData) {
  if (snapshotData.runningId) {
    els.cpuSlot.innerHTML = `<span class="process-token ${getProcessClass(snapshotData.runningId)}">${snapshotData.runningId}</span>`;
  } else {
    els.cpuSlot.innerHTML = `<span class="queue-empty">idle</span>`;
  }

  if (snapshotData.readyIds.length === 0) {
    els.readyQueue.innerHTML = `<span class="queue-empty">待ちなし</span>`;
    return;
  }

  els.readyQueue.innerHTML = snapshotData.readyIds
    .map((id) => `<span class="queue-chip ${getProcessClass(id)}">${id}</span>`)
    .join("");
}

function renderProcessTable(simulation, snapshotData) {
  const cells = [
    `<div class="table-cell table-head">PID</div>`,
    `<div class="table-cell table-head">到着</div>`,
    `<div class="table-cell table-head">実行</div>`,
    `<div class="table-cell table-head">残り</div>`,
    `<div class="table-cell table-head">完了</div>`,
    `<div class="table-cell table-head">待ち</div>`,
  ];

  simulation.rows.forEach((process) => {
    const currentClass = snapshotData.runningId === process.id ? " is-current" : "";
    const remaining = snapshotData.remaining[process.id];
    const isCompletedNow = process.completion !== null && process.completion <= state.tick;
    cells.push(`<div class="table-cell table-line${currentClass}"><span class="process-token ${process.className}">${process.id}</span></div>`);
    cells.push(`<div class="table-cell table-line${currentClass}"><span class="table-value">${process.arrival}</span></div>`);
    cells.push(`<div class="table-cell table-line${currentClass}"><span class="table-value">${process.burst}</span></div>`);
    cells.push(`<div class="table-cell table-line${currentClass}"><span class="table-value">${remaining}</span></div>`);
    cells.push(`<div class="table-cell table-line${currentClass}"><span class="${isCompletedNow ? "table-value" : "table-muted"}">${isCompletedNow ? process.completion : "-"}</span></div>`);
    cells.push(`<div class="table-cell table-line${currentClass}"><span class="${isCompletedNow ? "table-value" : "table-muted"}">${isCompletedNow ? process.waiting : "-"}</span></div>`);
  });

  els.processTable.innerHTML = cells.join("");
}

function renderLog(simulation) {
  els.eventLog.innerHTML = simulation.snapshots.slice(0, state.tick + 1).map((entry) => {
    const running = entry.runningId || "idle";
    const ready = entry.readyIds.length ? `待ち: ${entry.readyIds.join(", ")}` : "待ちなし";
    return `<li>T${entry.time}: ${running} を実行（${ready}）</li>`;
  }).join("");
}

function getStatusText(snapshotData) {
  const mode = MODE_TEXT[state.mode];
  if (!snapshotData.runningId) {
    return `${mode.label}: 実行できるプロセスがまだないため、CPUはidleです。${mode.note}`;
  }
  const readyText = snapshotData.readyIds.length ? `待ち行列には ${snapshotData.readyIds.join(", ")} がいます。` : "待ち行列は空です。";
  return `${mode.label}: ${snapshotData.runningId} がCPUを使っています。${readyText} ${mode.note}`;
}

function render() {
  const simulation = getSimulation();
  state.tick = Math.min(state.tick, simulation.schedule.length - 1);
  const snapshotData = simulation.snapshots[state.tick];

  renderProcessGrid();
  renderGantt(simulation);
  renderRuntime(snapshotData);
  renderProcessTable(simulation, snapshotData);
  renderLog(simulation);

  els.timeValue.textContent = state.tick;
  els.statusText.textContent = getStatusText(snapshotData);
  els.completeValue.textContent = snapshotData.completedIds.length;
  const isFinished = state.tick >= simulation.schedule.length - 1;
  els.waitValue.textContent = isFinished ? simulation.averageWaiting.toFixed(1) : "-";
  els.turnaroundValue.textContent = isFinished ? simulation.averageTurnaround.toFixed(1) : "-";

  els.modeButtons.forEach((button) => {
    button.classList.toggle("is-active", button.dataset.mode === state.mode);
  });
}

function step() {
  const simulation = getSimulation();
  if (state.tick >= simulation.schedule.length - 1) {
    pause();
    return;
  }
  state.tick += 1;
  render();
}

function reset() {
  pause();
  state.tick = 0;
  render();
}

function play() {
  if (state.timer) {
    pause();
    return;
  }

  els.playButton.textContent = "停止";
  state.timer = window.setInterval(() => {
    const simulation = getSimulation();
    if (state.tick >= simulation.schedule.length - 1) {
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
      state.mode = button.dataset.mode;
      state.tick = 0;
      render();
    });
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
