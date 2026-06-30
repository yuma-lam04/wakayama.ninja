const CONFIG = {
  blockSize: 4,
  lineCount: 4,
  wayCount: 1,
};

const SEQUENCES = {
  conflict: {
    title: "衝突を見る",
    addresses: [0, 4, 8, 12, 0, 16, 0, 4, 20, 0],
    description: "0 と 16 は同じ index 0 に入り、tag が違うのでぶつかります。",
  },
  locality: {
    title: "局所性を見る",
    addresses: [0, 1, 2, 3, 0, 4, 5, 4, 8, 9],
    description: "同じブロック内の近いアドレスを何度も読むと、ヒットが増えます。",
  },
  spread: {
    title: "広く読む",
    addresses: [0, 16, 4, 20, 8, 24, 12, 28, 0, 16],
    description: "同じ index に違う tag が次々来るので、追い出しが起きやすい列です。",
  },
};

const INFO_CONTENT = {
  tag: {
    kicker: "Tag",
    title: "同じ行に来た別ブロックを見分ける",
    body: `<p>タグは、キャッシュ行に入っているメモリブロックが「本当に今ほしいブロックか」を確かめる番号です。</p><div class="info-diagram"><div class="info-flow"><span class="info-flow-step">indexで行を見る</span><span class="info-flow-arrow">→</span><span class="info-flow-step">tagを比べる</span><span class="info-flow-arrow">→</span><span class="info-flow-step">一致ならヒット</span></div></div><p>同じ <code>index</code> に来るブロックは、キャッシュ上では同じ行を取り合います。そこで <code>tag</code> が一致するかを見て、「同じ行だけど別物」を見分けます。</p>`,
  },
  index: {
    kicker: "Index",
    title: "見るキャッシュ行を決める",
    body: `<p>インデックスは、キャッシュ表のどの行を見るかを決めます。ここでは4行なので <code>0</code> から <code>3</code> までです。</p><p><code>blockNumber % 4</code> で求めます。つまり、ブロック番号が4違うものは同じ行に来ます。</p><p class="info-note">例: block 0 と block 4 はどちらも index 0 です。ここで衝突が起きます。</p>`,
  },
  offset: {
    kicker: "Offset",
    title: "ブロック内の位置",
    body: `<p>オフセットは、ブロックの中の何バイト目を読むかを表します。ここではブロックサイズが4なので、値は <code>0</code> から <code>3</code> です。</p><div class="info-diagram"><div class="info-flow"><span class="info-flow-step">address 9</span><span class="info-flow-arrow">→</span><span class="info-flow-step">block 2</span><span class="info-flow-step">offset 1</span></div></div><p>キャッシュにあるかどうかの判定では主に <code>tag</code> と <code>index</code> を見ます。ヒットしたあと、ブロック内のどの位置を読むかにオフセットを使います。</p>`,
  },
  direct: {
    kicker: "Direct mapped cache",
    title: "入れる行が1か所に決まる方式",
    body: `<p>ダイレクトマッピングでは、あるメモリブロックが入れるキャッシュ行は1か所だけです。探す場所がすぐ決まるので単純ですが、同じ行を使うブロック同士は互いに追い出し合います。</p><div class="info-diagram"><div class="info-flow"><span class="info-flow-step">address</span><span class="info-flow-arrow">→</span><span class="info-flow-step">blockNumber</span><span class="info-flow-arrow">→</span><span class="info-flow-step">index</span><span class="info-flow-step">tag</span></div><p><code>blockNumber = floor(address / blockSize)</code><br><code>index = blockNumber % lineCount</code><br><code>tag = floor(blockNumber / lineCount)</code></p></div>`,
  },
  sequence: {
    kicker: "アクセス列",
    title: "左から順にメモリを読む",
    body: `<p>アクセス列は、CPUが読むメモリアドレスの並びです。1アクセス進めるたびに、今のアドレスを <code>tag</code>、<code>index</code>、<code>offset</code> に分解してキャッシュ表を更新します。</p><div class="info-grid"><div class="info-mini-card"><strong>近い場所を読む</strong><p>同じブロック内に収まればヒットが増えます。これが空間的局所性です。</p></div><div class="info-mini-card"><strong>同じ場所を繰り返す</strong><p>直前に使ったブロックが残っていればヒットします。これが時間的局所性です。</p></div></div>`,
  },
  table: {
    kicker: "Cache table",
    title: "valid、tag、block を見る",
    body: `<p><code>valid</code> はその行に有効なデータがあるか、<code>tag</code> は入っているブロックのタグ、<code>block</code> はどのメモリブロックを持っているかです。</p><ul><li><code>valid = 0</code>: まだ何も入っていないのでミス</li><li><code>valid = 1</code> で tag一致: ヒット</li><li><code>valid = 1</code> で tag不一致: 別ブロックなのでミスして入れ替え</li></ul><p>今見ている行だけが強調表示されます。</p>`,
  },
  log: {
    kicker: "ログ",
    title: "ヒットとミスの理由を残す",
    body: `<p>ログには、各アクセスでどの <code>index</code> を見て、どの <code>tag</code> と比べ、ヒットしたかミスしたかを残します。</p><p>同じ index に違う tag が来たときの追い出しに注目すると、ダイレクトマッピングの弱点が見えます。</p>`,
  },
};

const state = {
  sequenceKey: "conflict",
  stepIndex: 0,
  timer: null,
};

const els = {};

function createEmptyCache() {
  return Array.from({ length: CONFIG.lineCount }, () =>
    Array.from({ length: CONFIG.wayCount }, () => ({
      valid: false,
      tag: null,
      blockNumber: null,
    }))
  );
}

function getCurrentSequence() {
  return SEQUENCES[state.sequenceKey];
}

function decomposeAddress(address) {
  const blockNumber = Math.floor(address / CONFIG.blockSize);
  const offset = address % CONFIG.blockSize;
  const index = blockNumber % CONFIG.lineCount;
  const tag = Math.floor(blockNumber / CONFIG.lineCount);
  return { address, blockNumber, offset, index, tag };
}

function simulateUntil(stepIndex) {
  const cache = createEmptyCache();
  const logs = [];
  let hits = 0;
  let misses = 0;
  const addresses = getCurrentSequence().addresses;

  addresses.slice(0, stepIndex + 1).forEach((address, index) => {
    const parts = decomposeAddress(address);
    const line = cache[parts.index][0];
    const previous = { ...line };
    const hit = line.valid && line.tag === parts.tag;

    if (hit) {
      hits += 1;
    } else {
      misses += 1;
      line.valid = true;
      line.tag = parts.tag;
      line.blockNumber = parts.blockNumber;
    }

    logs.push({
      accessNumber: index + 1,
      parts,
      hit,
      previous,
    });
  });

  return { cache, logs, hits, misses, current: logs[logs.length - 1] };
}

function getDecisionText(result) {
  const current = result.current;
  if (!current) {
    return "最初のアクセスを待っています。";
  }

  const { parts, previous, hit } = current;
  if (hit) {
    return `index ${parts.index} の行に tag ${parts.tag} が入っていたのでヒットです。同じブロックをすぐ読めています。`;
  }

  if (!previous.valid) {
    return `index ${parts.index} の行は空でした。tag ${parts.tag}、block ${parts.blockNumber} を入れます。`;
  }

  return `index ${parts.index} の行には tag ${previous.tag} がありました。ほしい tag ${parts.tag} と違うのでミスし、block ${previous.blockNumber} を追い出します。`;
}

function cacheElements() {
  els.addressTrack = document.getElementById("addressTrack");
  els.addressValue = document.getElementById("addressValue");
  els.blockValue = document.getElementById("blockValue");
  els.offsetValue = document.getElementById("offsetValue");
  els.indexValue = document.getElementById("indexValue");
  els.tagValue = document.getElementById("tagValue");
  els.decisionText = document.getElementById("decisionText");
  els.resultReadout = document.getElementById("resultReadout");
  els.resultValue = document.getElementById("resultValue");
  els.hitValue = document.getElementById("hitValue");
  els.missValue = document.getElementById("missValue");
  els.rateValue = document.getElementById("rateValue");
  els.cacheTable = document.getElementById("cacheTable");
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

function renderAddressTrack() {
  const addresses = getCurrentSequence().addresses;
  els.addressTrack.innerHTML = addresses.map((address, index) => {
    const classes = ["address-chip"];
    if (index < state.stepIndex) classes.push("is-done");
    if (index === state.stepIndex) classes.push("is-current");
    return `<span class="${classes.join(" ")}">${address}</span>`;
  }).join("");
}

function renderValues(result) {
  const current = result.current;
  const parts = current.parts;
  const total = result.hits + result.misses;
  const rate = total === 0 ? 0 : Math.round((result.hits / total) * 100);

  els.addressValue.textContent = parts.address;
  els.blockValue.textContent = parts.blockNumber;
  els.offsetValue.textContent = parts.offset;
  els.indexValue.textContent = parts.index;
  els.tagValue.textContent = parts.tag;
  els.decisionText.textContent = getDecisionText(result);
  els.resultValue.textContent = current.hit ? "HIT" : "MISS";
  els.resultReadout.classList.toggle("is-hit", current.hit);
  els.resultReadout.classList.toggle("is-miss", !current.hit);
  els.hitValue.textContent = result.hits;
  els.missValue.textContent = result.misses;
  els.rateValue.textContent = `${rate}%`;
}

function renderCacheTable(result) {
  const currentIndex = result.current.parts.index;
  const cells = [
    `<div class="cache-cell cache-head">index</div>`,
    `<div class="cache-cell cache-head">valid</div>`,
    `<div class="cache-cell cache-head">tag</div>`,
    `<div class="cache-cell cache-head">block</div>`,
    `<div class="cache-cell cache-head">状態</div>`,
  ];

  result.cache.forEach((ways, index) => {
    const line = ways[0];
    const currentClass = index === currentIndex ? " is-current" : "";
    cells.push(`<div class="cache-cell cache-row-head${currentClass}">line ${index}<span>index ${index}</span></div>`);
    cells.push(`<div class="cache-cell cache-line${currentClass}"><span class="cache-value">${line.valid ? "1" : "0"}</span></div>`);
    cells.push(`<div class="cache-cell cache-line${currentClass}"><span class="${line.valid ? "cache-value" : "cache-muted"}">${line.valid ? line.tag : "-"}</span></div>`);
    cells.push(`<div class="cache-cell cache-line${currentClass}"><span class="${line.valid ? "cache-value" : "cache-muted"}">${line.valid ? line.blockNumber : "-"}</span></div>`);
    cells.push(`<div class="cache-cell cache-line${currentClass}"><span class="cache-muted">${line.valid ? "保持中" : "空"}</span></div>`);
  });

  els.cacheTable.innerHTML = cells.join("");
}

function renderLog(result) {
  els.accessLog.innerHTML = result.logs.map((entry) => {
    const { parts, hit, previous } = entry;
    const resultLabel = hit ? "ヒット" : "ミス";
    const reason = hit
      ? `line ${parts.index} の tag が一致`
      : previous.valid
        ? `line ${parts.index} の tag ${previous.tag} と不一致`
        : `line ${parts.index} が空`;
    return `<li>address ${parts.address} -> index ${parts.index}, tag ${parts.tag}: ${resultLabel}（${reason}）</li>`;
  }).join("");
}

function render() {
  const addresses = getCurrentSequence().addresses;
  state.stepIndex = Math.min(state.stepIndex, addresses.length - 1);
  const result = simulateUntil(state.stepIndex);

  renderAddressTrack();
  renderValues(result);
  renderCacheTable(result);
  renderLog(result);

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
