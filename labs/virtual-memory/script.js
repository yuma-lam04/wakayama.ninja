const CONFIG = {
  pageSize: 4,
  virtualPages: 8,
  frameCount: 4,
  tlbSize: 3,
};

const SEQUENCES = {
  basic: {
    title: "基本の流れ",
    addresses: [0, 4, 8, 0, 12, 4, 16, 8, 20, 0],
  },
  tlb: {
    title: "TLBヒット",
    addresses: [0, 1, 2, 0, 4, 5, 4, 8, 0, 1],
  },
  fault: {
    title: "ページフォルト",
    addresses: [0, 4, 8, 12, 16, 20, 0, 24, 28, 4],
  },
};

const INFO_CONTENT = {
  vpn: {
    kicker: "Virtual page number",
    title: "仮想ページを表す番号",
    body: `<p>仮想アドレスをページサイズで割ると、仮想ページ番号が分かります。ここではページサイズを <code>4</code> にしています。</p><div class="info-diagram"><div class="info-flow"><span class="info-flow-step">仮想アドレス</span><span class="info-flow-arrow">→</span><span class="info-flow-step">VPN</span><span class="info-flow-step">offset</span></div><p>例: address 9 なら <code>VPN = floor(9 / 4) = 2</code>、<code>offset = 1</code> です。</p></div><p>同じページ内のアドレスは、同じ仮想ページ番号を持ちます。</p>`,
  },
  tlb: {
    kicker: "TLB",
    title: "最近の変換を覚える小さな表",
    body: `<p>TLBは、仮想ページ番号から物理フレーム番号への変換を少しだけ覚えておく表です。ページテーブル全部を見る前の、小さくて速い近道だと考えると分かりやすいです。</p><div class="info-diagram"><div class="info-flow"><span class="info-flow-step">VPN</span><span class="info-flow-arrow">→</span><span class="info-flow-step">TLB</span><span class="info-flow-arrow">→</span><span class="info-flow-step">PFN</span></div></div><p>TLBに見つかると、ページテーブルまで見に行かずに物理アドレスを作れます。TLBから消えても、ページテーブルには残っている場合があります。</p>`,
  },
  frame: {
    kicker: "Physical frame",
    title: "実メモリ側の置き場所",
    body: `<p>物理フレームは、実メモリをページと同じ大きさで区切った場所です。仮想ページは、必要になったときにどれかの物理フレームへ読み込まれます。</p><p>ページフォルトが起きると、OSが空きフレームを探すか、古いページを追い出して読み込みます。</p><p class="info-note">このページの模型ではフレーム数が少ないので、後半で追い出しが起きやすくなっています。</p>`,
  },
  translate: {
    kicker: "Address translation",
    title: "仮想アドレスから物理アドレスへ",
    body: `<p>仮想アドレスは <code>virtualPage</code> と <code>offset</code> に分かれます。変換で物理フレーム番号が分かると、<code>physicalFrame * pageSize + offset</code> で物理アドレスになります。</p><div class="info-diagram"><div class="info-flow"><span class="info-flow-step">仮想アドレス</span><span class="info-flow-arrow">→</span><span class="info-flow-step">VPN + offset</span><span class="info-flow-arrow">→</span><span class="info-flow-step">PFN + offset</span><span class="info-flow-arrow">→</span><span class="info-flow-step">物理アドレス</span></div></div><p>offsetはページ内の位置なので、仮想側でも物理側でもそのまま使います。変わるのはページ番号からフレーム番号への部分です。</p>`,
  },
  sequence: {
    kicker: "アクセス列",
    title: "左から順に仮想アドレスを読む",
    body: `<p>アクセス列は、CPUが読みたい仮想アドレスの並びです。1アクセスごとに、TLB、ページテーブル、物理フレームの状態が更新されます。</p><ol><li>仮想アドレスをVPNとoffsetに分ける</li><li>TLBを見る</li><li>なければページテーブルを見る</li><li>メモリ上になければページフォルトとして読み込む</li></ol>`,
  },
  "tlb-table": {
    kicker: "TLB table",
    title: "小さいので外れることもある",
    body: `<p>この模型ではTLBを3枠にしています。新しい変換を入れるときに空きがなければ、古い変換を1つ消します。</p><div class="info-grid"><div class="info-mini-card"><strong>TLBヒット</strong><p>変換がTLBにあり、すぐ物理アドレスを作れます。</p></div><div class="info-mini-card"><strong>TLBミス</strong><p>TLBにはないので、ページテーブルへ確認しに行きます。</p></div></div><p>TLBから消えても、ページテーブルには残っている場合があります。</p>`,
  },
  "page-table": {
    kicker: "Page table",
    title: "仮想ページと物理フレームの対応",
    body: `<p>ページテーブルは、仮想ページが物理フレームのどこにあるかを記録します。</p><ul><li><code>valid = 1</code>: そのページは物理メモリ上にあり、PFNを使えます。</li><li><code>valid = 0</code>: 今はメモリ上にないので、ページフォルトになります。</li></ul><p>ページフォルトになると、OSがディスク側から必要なページを読み込む、という流れになります。</p>`,
  },
  frames: {
    kicker: "Physical memory",
    title: "フレームにページが入る",
    body: `<p>物理メモリはフレームに分かれます。この模型では4フレームだけなので、5ページ目を読み込むと古いページを追い出します。</p><p>フレームに入っているVPNを見ると、「どの仮想ページが今実メモリ上にいるか」が分かります。</p><p class="info-note">TLB、ページテーブル、フレームは同じものではありません。TLBは近道、ページテーブルは対応表、フレームは実際の置き場所です。</p>`,
  },
  log: {
    kicker: "ログ",
    title: "どこで見つかったかを残す",
    body: `<p>ログには、TLBヒット、ページテーブルヒット、ページフォルトのどれだったかを残します。</p><p>ページフォルトのときは、どのページをどのフレームへ入れたかにも注目します。</p>`,
  },
};

const state = {
  sequenceKey: "basic",
  stepIndex: 0,
  timer: null,
};

const els = {};

function createInitialState() {
  return {
    tlb: [],
    pageTable: Array.from({ length: CONFIG.virtualPages }, () => ({ valid: false, frame: null })),
    frames: Array.from({ length: CONFIG.frameCount }, () => ({ page: null })),
    frameQueue: [],
    logs: [],
    tlbHits: 0,
    faults: 0,
  };
}

function getCurrentSequence() {
  return SEQUENCES[state.sequenceKey];
}

function decomposeAddress(address) {
  const virtualPage = Math.floor(address / CONFIG.pageSize) % CONFIG.virtualPages;
  const offset = address % CONFIG.pageSize;
  return { address, virtualPage, offset };
}

function removeTlbPage(vm, virtualPage) {
  vm.tlb = vm.tlb.filter((entry) => entry.virtualPage !== virtualPage);
}

function addTlbEntry(vm, virtualPage, frame) {
  removeTlbPage(vm, virtualPage);
  if (vm.tlb.length >= CONFIG.tlbSize) {
    vm.tlb.shift();
  }
  vm.tlb.push({ virtualPage, frame });
}

function loadPage(vm, virtualPage) {
  let frame = vm.frames.findIndex((entry) => entry.page === null);
  let evictedPage = null;

  if (frame === -1) {
    evictedPage = vm.frameQueue.shift();
    frame = vm.pageTable[evictedPage].frame;
    vm.pageTable[evictedPage] = { valid: false, frame: null };
    removeTlbPage(vm, evictedPage);
  }

  vm.frames[frame] = { page: virtualPage };
  vm.pageTable[virtualPage] = { valid: true, frame };
  vm.frameQueue.push(virtualPage);
  return { frame, evictedPage };
}

function accessAddress(vm, address, accessNumber) {
  const parts = decomposeAddress(address);
  const tlbEntry = vm.tlb.find((entry) => entry.virtualPage === parts.virtualPage);
  let result = "table";
  let frame;
  let evictedPage = null;

  if (tlbEntry) {
    result = "tlb";
    frame = tlbEntry.frame;
    vm.tlbHits += 1;
  } else if (vm.pageTable[parts.virtualPage].valid) {
    frame = vm.pageTable[parts.virtualPage].frame;
    addTlbEntry(vm, parts.virtualPage, frame);
  } else {
    result = "fault";
    vm.faults += 1;
    const loaded = loadPage(vm, parts.virtualPage);
    frame = loaded.frame;
    evictedPage = loaded.evictedPage;
    addTlbEntry(vm, parts.virtualPage, frame);
  }

  const physicalAddress = frame * CONFIG.pageSize + parts.offset;
  const log = { accessNumber, parts, result, frame, physicalAddress, evictedPage };
  vm.logs.push(log);
  return log;
}

function simulateUntil(stepIndex) {
  const vm = createInitialState();
  const addresses = getCurrentSequence().addresses;
  let current = null;

  addresses.slice(0, stepIndex + 1).forEach((address, index) => {
    current = accessAddress(vm, address, index + 1);
  });

  return { ...vm, current };
}

function cacheElements() {
  els.addressTrack = document.getElementById("addressTrack");
  els.addressValue = document.getElementById("addressValue");
  els.vpnValue = document.getElementById("vpnValue");
  els.offsetValue = document.getElementById("offsetValue");
  els.pfnValue = document.getElementById("pfnValue");
  els.physicalValue = document.getElementById("physicalValue");
  els.decisionText = document.getElementById("decisionText");
  els.resultReadout = document.getElementById("resultReadout");
  els.resultValue = document.getElementById("resultValue");
  els.tlbHitValue = document.getElementById("tlbHitValue");
  els.faultValue = document.getElementById("faultValue");
  els.accessValue = document.getElementById("accessValue");
  els.tlbTable = document.getElementById("tlbTable");
  els.pageTable = document.getElementById("pageTable");
  els.frameGrid = document.getElementById("frameGrid");
  els.accessLog = document.getElementById("accessLog");
  els.resetButton = document.getElementById("resetButton");
  els.stepButton = document.getElementById("stepButton");
  els.playButton = document.getElementById("playButton");
  els.infoModal = document.getElementById("infoModal");
  els.infoModalBackdrop = document.getElementById("infoModalBackdrop");
  els.infoModalClose = document.getElementById("infoModalClose");
  els.infoModalKicker = document.getElementById("infoModalKicker");
  els.infoModalTitle = document.getElementById("infoModalTitle");
  els.infoModalBody = document.getElementById("infoModalBody");
  els.sequenceButtons = Array.from(document.querySelectorAll("[data-sequence]"));
}

function resultLabel(result) {
  if (result === "tlb") return "TLB HIT";
  if (result === "table") return "TABLE";
  return "FAULT";
}

function getDecisionText(sim) {
  const current = sim.current;
  if (current.result === "tlb") {
    return `virtualPage ${current.parts.virtualPage} がTLBにありました。frame ${current.frame} を使い、物理アドレス ${current.physicalAddress} へ進みます。`;
  }
  if (current.result === "table") {
    return `TLBにはありませんでしたが、ページテーブルに対応がありました。frame ${current.frame} をTLBへ追加します。`;
  }
  if (current.evictedPage !== null) {
    return `ページフォルトです。空きフレームがないので、virtualPage ${current.evictedPage} を追い出し、virtualPage ${current.parts.virtualPage} を frame ${current.frame} に読み込みます。`;
  }
  return `ページフォルトです。virtualPage ${current.parts.virtualPage} を空き frame ${current.frame} に読み込みます。`;
}

function renderAddressTrack() {
  const addresses = getCurrentSequence().addresses;
  els.addressTrack.innerHTML = addresses.map((address, index) => {
    const classes = ["address-chip"];
    if (index < state.stepIndex) classes.push("is-done");
    if (index === state.stepIndex) classes.push("is-current");
    return `<span class="${classes.join(" ")}">${address}</span>`;
  }).join("");
}

function renderValues(sim) {
  const current = sim.current;
  const accessCount = sim.logs.length;

  els.addressValue.textContent = current.parts.address;
  els.vpnValue.textContent = current.parts.virtualPage;
  els.offsetValue.textContent = current.parts.offset;
  els.pfnValue.textContent = current.frame;
  els.physicalValue.textContent = current.physicalAddress;
  els.decisionText.textContent = getDecisionText(sim);
  els.resultValue.textContent = resultLabel(current.result);
  els.resultReadout.classList.toggle("is-tlb", current.result === "tlb");
  els.resultReadout.classList.toggle("is-table", current.result === "table");
  els.resultReadout.classList.toggle("is-fault", current.result === "fault");
  els.tlbHitValue.textContent = sim.tlbHits;
  els.faultValue.textContent = sim.faults;
  els.accessValue.textContent = accessCount;
}

function renderTlbTable(sim) {
  const currentVpn = sim.current.parts.virtualPage;
  const rows = [
    `<div class="table-cell table-head">slot</div>`,
    `<div class="table-cell table-head">valid</div>`,
    `<div class="table-cell table-head">VPN</div>`,
    `<div class="table-cell table-head">PFN</div>`,
  ];

  for (let i = 0; i < CONFIG.tlbSize; i += 1) {
    const entry = sim.tlb[i] || null;
    const currentClass = entry && entry.virtualPage === currentVpn ? " is-current" : "";
    rows.push(`<div class="table-cell table-row-head${currentClass}">slot ${i}</div>`);
    rows.push(`<div class="table-cell table-line${currentClass}"><span class="table-value">${entry ? "1" : "0"}</span></div>`);
    rows.push(`<div class="table-cell table-line${currentClass}"><span class="${entry ? "table-value" : "table-muted"}">${entry ? entry.virtualPage : "-"}</span></div>`);
    rows.push(`<div class="table-cell table-line${currentClass}"><span class="${entry ? "table-value" : "table-muted"}">${entry ? entry.frame : "-"}</span></div>`);
  }

  els.tlbTable.innerHTML = rows.join("");
}

function renderPageTable(sim) {
  const currentVpn = sim.current.parts.virtualPage;
  const rows = [
    `<div class="table-cell table-head">VPN</div>`,
    `<div class="table-cell table-head">valid</div>`,
    `<div class="table-cell table-head">PFN</div>`,
    `<div class="table-cell table-head">状態</div>`,
  ];

  sim.pageTable.forEach((entry, vpn) => {
    const currentClass = vpn === currentVpn ? " is-current" : "";
    rows.push(`<div class="table-cell table-row-head${currentClass}">VPN ${vpn}</div>`);
    rows.push(`<div class="table-cell table-line${currentClass}"><span class="table-value">${entry.valid ? "1" : "0"}</span></div>`);
    rows.push(`<div class="table-cell table-line${currentClass}"><span class="${entry.valid ? "table-value" : "table-muted"}">${entry.valid ? entry.frame : "-"}</span></div>`);
    rows.push(`<div class="table-cell table-line${currentClass}"><span class="table-muted">${entry.valid ? "メモリ上" : "未読込"}</span></div>`);
  });

  els.pageTable.innerHTML = rows.join("");
}

function renderFrames(sim) {
  const currentFrame = sim.current.frame;
  els.frameGrid.innerHTML = sim.frames.map((frame, index) => {
    const currentClass = index === currentFrame ? " is-current" : "";
    const pageText = frame.page === null ? "空" : `VPN ${frame.page}`;
    return `<article class="frame-card${currentClass}"><strong>frame ${index}</strong><span>${pageText}</span></article>`;
  }).join("");
}

function renderLog(sim) {
  els.accessLog.innerHTML = sim.logs.map((entry) => {
    const reason = entry.result === "tlb"
      ? "TLBで変換"
      : entry.result === "table"
        ? "ページテーブルで変換"
        : entry.evictedPage === null
          ? "ページフォルトで空きフレームへ読込"
          : `ページフォルトでVPN ${entry.evictedPage}を追い出し`;
    return `<li>address ${entry.parts.address} -> VPN ${entry.parts.virtualPage}, offset ${entry.parts.offset}: ${resultLabel(entry.result)}（${reason}、PA ${entry.physicalAddress}）</li>`;
  }).join("");
}

function render() {
  const addresses = getCurrentSequence().addresses;
  state.stepIndex = Math.min(state.stepIndex, addresses.length - 1);
  const sim = simulateUntil(state.stepIndex);

  renderAddressTrack();
  renderValues(sim);
  renderTlbTable(sim);
  renderPageTable(sim);
  renderFrames(sim);
  renderLog(sim);

  els.sequenceButtons.forEach((button) => {
    button.classList.toggle("is-active", button.dataset.sequence === state.sequenceKey);
  });
}

function step() {
  const addresses = getCurrentSequence().addresses;
  if (state.stepIndex >= addresses.length - 1) {
    pause();
    return;
  }
  state.stepIndex += 1;
  render();
}

function reset() {
  pause();
  state.stepIndex = 0;
  render();
}

function play() {
  if (state.timer) {
    pause();
    return;
  }

  els.playButton.textContent = "停止";
  state.timer = window.setInterval(() => {
    const addresses = getCurrentSequence().addresses;
    if (state.stepIndex >= addresses.length - 1) {
      pause();
      return;
    }
    state.stepIndex += 1;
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
  els.sequenceButtons.forEach((button) => {
    button.addEventListener("click", () => {
      pause();
      state.sequenceKey = button.dataset.sequence;
      state.stepIndex = 0;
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
