const TEXT = "BABABBBABAABA";
const PATTERN = "BABAAB";

const INFO_CONTENT = {
  overview: {
    kicker: "文字列照合",
    title: "失敗した比較を次に生かす",
    body: `<p>文字列照合は、長いテキストの中から、探したいパターンがどこに現れるかを調べる処理です。</p><div class="info-diagram"><div class="info-flow"><span class="info-flow-step">テキスト</span><span class="info-flow-arrow">+</span><span class="info-flow-step">パターン</span><span class="info-flow-arrow">→</span><span class="info-flow-step">位置をずらして比較</span><span class="info-flow-arrow">→</span><span class="info-flow-step">一致位置を見つける</span></div></div><div class="info-grid"><div class="info-mini-card"><strong>力任せ法</strong><p>不一致になるたびに1文字だけ右へずらします。分かりやすい反面、同じ比較を繰り返しやすいです。</p></div><div class="info-mini-card"><strong>KMP法</strong><p>パターン内の重なりを使い、戻らなくてよい比較を飛ばします。</p></div><div class="info-mini-card"><strong>BM法</strong><p>右から比較し、不一致になった文字を使って大きくずらします。</p></div></div>`,
  },
  failure: {
    kicker: "KMP法",
    title: "失敗関数",
    body: `<p>失敗関数 <code>f(i)</code> は、「パターンの i 文字目で比較に失敗したとき、次にパターンの何文字目から比較を再開すればよいか」を表す表です(文字番号は1始まりで、<code>f(1)=0</code> は先頭から読み直すことを意味します)。</p><div class="info-diagram"><div class="info-flow"><span class="info-flow-step">i 文字目で不一致</span><span class="info-flow-arrow">→</span><span class="info-flow-step">f(i) 文字目から</span><span class="info-flow-arrow">→</span><span class="info-flow-step">比較を再開</span></div><p><code>BABAAB</code> では <code>f = [0, 1, 1, 2, 3, 1]</code>(i=1..6)となり、先頭と途中に現れる <code>BA…</code> の重なりを再利用できます。</p></div><p>力任せ法ならテキスト側の位置を戻すような比較が増えますが、KMP法ではテキスト側は基本的に前へ進み続けます。</p>`,
  },
  badchar: {
    kicker: "BM法",
    title: "不一致文字表",
    body: `<p>不一致文字表は、パターン内で各文字が最後に現れる位置を記録します。BM法は右から比較するので、右側で不一致が起きたときに大きくずらせる可能性があります。</p><div class="info-diagram"><div class="info-flow"><span class="info-flow-step">右から比較</span><span class="info-flow-arrow">→</span><span class="info-flow-step">不一致文字を見る</span><span class="info-flow-arrow">→</span><span class="info-flow-step">表で最後の位置を確認</span><span class="info-flow-arrow">→</span><span class="info-flow-step">ずらす</span></div></div><p>不一致になったテキスト文字がパターン内にない場合、その位置に合わせる必要がないので、より大きく飛ばせます。</p>`,
  },
};

const state = {
  mode: "brute",
  step: 0,
  timer: null,
};

const els = {};

function buildFailure() {
  const fail = Array(PATTERN.length).fill(0);
  let len = 0;
  for (let i = 1; i < PATTERN.length; i += 1) {
    while (len > 0 && PATTERN[i] !== PATTERN[len]) {
      len = fail[len - 1];
    }
    if (PATTERN[i] === PATTERN[len]) len += 1;
    fail[i] = len;
  }
  return fail;
}

function buildLastOccurrence() {
  const table = {};
  [...new Set(TEXT + PATTERN)].forEach((char) => {
    table[char] = PATTERN.lastIndexOf(char);
  });
  return table;
}

function finishStep(mode, shift, comparisons, log) {
  return {
    mode,
    shift,
    textIndex: shift + PATTERN.length - 1,
    patternIndex: PATTERN.length - 1,
    comparisons,
    match: true,
    found: true,
    log,
  };
}

function simulateBrute() {
  const steps = [];
  let comparisons = 0;

  for (let shift = 0; shift <= TEXT.length - PATTERN.length; shift += 1) {
    let found = true;
    for (let j = 0; j < PATTERN.length; j += 1) {
      comparisons += 1;
      const textIndex = shift + j;
      const match = TEXT[textIndex] === PATTERN[j];
      steps.push({
        mode: "brute",
        shift,
        textIndex,
        patternIndex: j,
        comparisons,
        match,
        found: false,
        log: match
          ? `位置 ${shift}: text[${textIndex}] と pattern[${j}] は ${TEXT[textIndex]} で一致。`
          : `位置 ${shift}: text[${textIndex}] は ${TEXT[textIndex]}、pattern[${j}] は ${PATTERN[j]} で不一致。1文字右へずらす。`,
      });
      if (!match) {
        found = false;
        break;
      }
    }
    if (found) {
      steps.push(finishStep("brute", shift, comparisons, `位置 ${shift} でパターン全体が一致。`));
      break;
    }
  }

  return steps;
}

function simulateKmp() {
  const fail = buildFailure();
  const steps = [];
  let i = 0;
  let j = 0;
  let comparisons = 0;

  while (i < TEXT.length) {
    comparisons += 1;
    const match = TEXT[i] === PATTERN[j];
    const shift = i - j;
    steps.push({
      mode: "kmp",
      shift,
      textIndex: i,
      patternIndex: j,
      comparisons,
      match,
      found: false,
      log: match
        ? `text[${i}] と pattern[${j}] は ${TEXT[i]} で一致。`
        : `text[${i}] は ${TEXT[i]}、pattern[${j}] は ${PATTERN[j]} で不一致。失敗関数で戻り先を決める。`,
    });

    if (match) {
      i += 1;
      j += 1;
      if (j === PATTERN.length) {
        steps.push(finishStep("kmp", shift, comparisons, `位置 ${shift} でパターン全体が一致。`));
        break;
      }
    } else if (j > 0) {
      j = fail[j - 1];
    } else {
      i += 1;
    }
  }

  return steps;
}

function simulateBm() {
  const last = buildLastOccurrence();
  const steps = [];
  let shift = 0;
  let comparisons = 0;

  while (shift <= TEXT.length - PATTERN.length) {
    let j = PATTERN.length - 1;
    while (j >= 0) {
      comparisons += 1;
      const textIndex = shift + j;
      const match = TEXT[textIndex] === PATTERN[j];
      steps.push({
        mode: "bm",
        shift,
        textIndex,
        patternIndex: j,
        comparisons,
        match,
        found: false,
        log: match
          ? `右から比較し、text[${textIndex}] と pattern[${j}] は ${TEXT[textIndex]} で一致。`
          : `text[${textIndex}] の ${TEXT[textIndex]} が不一致。不一致文字表でずらし幅を決める。`,
      });
      if (!match) {
        shift += Math.max(1, j - (last[TEXT[textIndex]] ?? -1));
        break;
      }
      j -= 1;
    }
    if (j < 0) {
      steps.push(finishStep("bm", shift, comparisons, `位置 ${shift} でパターン全体が一致。`));
      break;
    }
  }

  return steps;
}

function getSteps() {
  if (state.mode === "brute") return simulateBrute();
  if (state.mode === "kmp") return simulateKmp();
  return simulateBm();
}

function isFoundIndex(step, index) {
  return step.found && index >= step.shift && index < step.shift + PATTERN.length;
}

function renderBoard(step) {
  const patternCells = Array.from({ length: TEXT.length }, (_, index) => {
    const patternIndex = index - step.shift;
    if (patternIndex < 0 || patternIndex >= PATTERN.length) {
      return `<span class="char-cell is-empty"></span>`;
    }
    const classes = ["char-cell"];
    if (isFoundIndex(step, index)) classes.push("is-found");
    if (index === step.textIndex && !step.found) classes.push(step.match ? "is-match" : "is-mismatch");
    return `<span class="${classes.join(" ")}">${PATTERN[patternIndex]}</span>`;
  }).join("");

  const textCells = [...TEXT].map((char, index) => {
    const classes = ["char-cell"];
    if (isFoundIndex(step, index)) classes.push("is-found");
    if (index === step.textIndex && !step.found) classes.push(step.match ? "is-match" : "is-mismatch");
    return `<span class="${classes.join(" ")}">${char}</span>`;
  }).join("");

  const indexCells = [...TEXT].map((_, index) => `<span class="char-cell">${index}</span>`).join("");

  els.matchBoard.innerHTML = [
    `<div class="char-row"><span class="char-label">位置</span>${indexCells}</div>`,
    `<div class="char-row"><span class="char-label">テキスト</span>${textCells}</div>`,
    `<div class="char-row"><span class="char-label">パターン</span>${patternCells}</div>`,
  ].join("");
}

function renderHelper() {
  els.helperInfoButton.hidden = false;
  if (state.mode === "brute") {
    els.helperTitle.textContent = "補助表なし";
    els.helperInfoButton.hidden = true;
    els.helperTable.innerHTML = `<div class="helper-note">不一致なら、パターンを1文字だけ右へずらして最初から比較します。</div>`;
    return;
  }

  if (state.mode === "kmp") {
    els.helperTitle.textContent = "失敗関数";
    els.helperInfoButton.dataset.info = "failure";
    els.helperInfoButton.setAttribute("aria-label", "失敗関数の説明を開く");
    const fail = buildFailure();
    els.helperTable.innerHTML = [...PATTERN].map((char, index) => {
      const i = index + 1;
      const value = index === 0 ? 0 : fail[index - 1] + 1;
      return `<div class="helper-cell"><span>${i}</span><strong>${char}</strong><span>${value}</span></div>`;
    }).join("");
    return;
  }

  els.helperTitle.textContent = "不一致文字表";
  els.helperInfoButton.dataset.info = "badchar";
  els.helperInfoButton.setAttribute("aria-label", "不一致文字表の説明を開く");
  const last = buildLastOccurrence();
  els.helperTable.innerHTML = Object.entries(last).map(([char, index]) => (
    `<div class="helper-cell"><span>文字</span><strong>${char}</strong><span>最後 ${index}</span></div>`
  )).join("");
}

function renderStatus(step) {
  els.compareValue.textContent = String(step.comparisons);
  els.shiftValue.textContent = String(step.shift);
  els.patternIndexValue.textContent = step.found ? "全体" : String(step.patternIndex);
  els.statusText.textContent = step.log;
}

function renderLog(steps) {
  els.eventLog.innerHTML = steps.slice(0, state.step + 1)
    .map((step) => `<li>${step.log}</li>`)
    .join("");
}

function render() {
  const steps = getSteps();
  const step = steps[state.step] || steps[steps.length - 1];
  renderBoard(step);
  renderHelper();
  renderStatus(step);
  renderLog(steps);
  els.stepButton.disabled = state.step >= steps.length - 1;
  els.playButton.textContent = state.timer ? "停止" : "再生";
}

function setMode(mode) {
  stopTimer();
  state.mode = mode;
  state.step = 0;
  document.querySelectorAll(".mode-button").forEach((button) => {
    button.classList.toggle("is-active", button.dataset.mode === mode);
  });
  render();
}

function stepForward() {
  const steps = getSteps();
  if (state.step < steps.length - 1) {
    state.step += 1;
    render();
  } else {
    stopTimer();
  }
}

function reset() {
  stopTimer();
  state.step = 0;
  render();
}

function togglePlay() {
  if (state.timer) {
    stopTimer();
    render();
    return;
  }

  state.timer = window.setInterval(() => {
    if (state.step >= getSteps().length - 1) {
      stopTimer();
      render();
      return;
    }
    stepForward();
  }, 800);
  render();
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
  els.matchBoard = document.getElementById("matchBoard");
  els.helperTitle = document.getElementById("helperTitle");
  els.helperInfoButton = document.getElementById("helperInfoButton");
  els.helperTable = document.getElementById("helperTable");
  els.compareValue = document.getElementById("compareValue");
  els.shiftValue = document.getElementById("shiftValue");
  els.patternIndexValue = document.getElementById("patternIndexValue");
  els.statusText = document.getElementById("statusText");
  els.eventLog = document.getElementById("eventLog");
  els.stepButton = document.getElementById("stepButton");
  els.playButton = document.getElementById("playButton");
  els.infoModal = document.getElementById("infoModal");
  els.infoModalKicker = document.getElementById("infoModalKicker");
  els.infoModalTitle = document.getElementById("infoModalTitle");
  els.infoModalBody = document.getElementById("infoModalBody");

  document.querySelectorAll(".mode-button").forEach((button) => {
    button.addEventListener("click", () => setMode(button.dataset.mode));
  });
  document.getElementById("resetButton").addEventListener("click", reset);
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
  render();
});
