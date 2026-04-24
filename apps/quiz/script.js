const API_BASE = "/api/quiz";
const DIFFICULTIES = [
  { key: "easy", label: "初級", desc: "和歌山に行ったことがある人向け" },
  { key: "normal", label: "中級", desc: "和歌山に住んだことがある人向け" },
  { key: "hard", label: "上級", desc: "和歌山県民・出身者向け" },
  { key: "expert", label: "超上級", desc: "地元民でも知らんレベル" }
];

const MODE_LABELS = {
  genre: "ジャンル別",
  tour: "和歌山ツアー",
  endless: "エンドレスモード"
};

const state = {
  mode: null,
  genre: null,
  difficulty: null,
  sessionId: null,
  totalQuestions: null,
  genres: null,
  currentQuestion: null,
  currentScore: 0,
  lastAnswer: null,
  lastSubmittedAnswer: "",
  result: null,
  ranking: {
    limit: 20,
    totalEntries: 0,
    entries: []
  },
  rankingRegistration: null,
  busy: false
};

const ui = {};
let toastTimerId = null;

async function apiFetch(path, options) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      "Content-Type": "application/json"
    },
    ...options
  });

  if (!response.ok) {
    const errorPayload = await response.json().catch(() => ({ detail: "通信エラーが発生しました" }));
    throw new Error(errorPayload.detail || `HTTP ${response.status}`);
  }

  return response.json();
}

function fetchGenres() {
  return apiFetch("/genres");
}

function startQuiz(mode, genre, difficulty) {
  return apiFetch("/start", {
    method: "POST",
    body: JSON.stringify({ mode, genre, difficulty })
  });
}

function fetchQuestion(sessionId) {
  return apiFetch(`/question?session_id=${encodeURIComponent(sessionId)}`);
}

function submitAnswer(sessionId, questionId, answer) {
  return apiFetch("/answer", {
    method: "POST",
    body: JSON.stringify({
      session_id: sessionId,
      question_id: questionId,
      answer
    })
  });
}

function fetchResult(sessionId) {
  return apiFetch(`/result?session_id=${encodeURIComponent(sessionId)}`);
}

function registerRanking(sessionId, nickname) {
  return apiFetch("/ranking", {
    method: "POST",
    body: JSON.stringify({
      session_id: sessionId,
      nickname
    })
  });
}

function fetchRanking(limit, offset) {
  return apiFetch(`/ranking?limit=${limit}&offset=${offset}`);
}

function showScreen(screenId) {
  document.querySelectorAll(".screen").forEach((screen) => screen.classList.add("hidden"));
  document.getElementById(screenId).classList.remove("hidden");
  window.scrollTo(0, 0);
}

function showError(message) {
  if (toastTimerId) {
    clearTimeout(toastTimerId);
  }

  ui.errorMessage.textContent = message;
  ui.errorToast.classList.remove("hidden");
  toastTimerId = window.setTimeout(() => {
    ui.errorToast.classList.add("hidden");
    toastTimerId = null;
  }, 3200);
}

function getGenreInfo(key) {
  if (!state.genres) {
    return null;
  }

  return state.genres.genres.find((genre) => genre.key === key) || null;
}

function getDifficultyInfo(key) {
  return DIFFICULTIES.find((difficulty) => difficulty.key === key) || null;
}

function getDifficultyLabel(key) {
  const info = getDifficultyInfo(key);
  return info ? info.label : "";
}

function getCurrentModeContext() {
  if (state.mode === "genre") {
    const genre = getGenreInfo(state.genre);
    return genre ? genre.name : "ジャンル別";
  }

  if (state.mode === "tour") {
    return "和歌山ツアー";
  }

  return MODE_LABELS[state.mode] || "";
}

function resetSessionState() {
  state.sessionId = null;
  state.totalQuestions = null;
  state.currentQuestion = null;
  state.currentScore = 0;
  state.lastAnswer = null;
  state.lastSubmittedAnswer = "";
  state.result = null;
  state.rankingRegistration = null;
  ui.answerInput.value = "";
  ui.nicknameInput.value = "";
}

async function ensureGenresLoaded() {
  if (state.genres) {
    return state.genres;
  }

  const genres = await fetchGenres();
  state.genres = genres;
  return genres;
}

function renderGenreScreen() {
  ui.genreGrid.innerHTML = "";

  if (!state.genres || !state.genres.genres.length) {
    const empty = document.createElement("p");
    empty.className = "screen-subtitle";
    empty.textContent = "ジャンル情報を読み込めませんでした。";
    ui.genreGrid.appendChild(empty);
    return;
  }

  state.genres.genres.forEach((genre) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "genre-card";
    button.disabled = genre.total === 0;
    button.dataset.genre = genre.key;

    const icon = document.createElement("span");
    icon.className = "genre-icon";
    icon.textContent = genre.icon;

    const name = document.createElement("span");
    name.className = "genre-name";
    name.textContent = genre.name;

    const count = document.createElement("span");
    count.className = "genre-count";
    count.textContent = genre.total > 0 ? `全${genre.total}問` : "問題準備中";

    button.appendChild(icon);
    button.appendChild(name);
    button.appendChild(count);
    button.addEventListener("click", () => {
      state.genre = genre.key;
      renderDifficultyScreen();
      showScreen("screen-difficulty");
    });

    ui.genreGrid.appendChild(button);
  });
}

function getTourDifficultyCount(difficultyKey) {
  if (!state.genres) {
    return 0;
  }

  return state.genres.genres.reduce((total, genre) => total + (genre.question_counts[difficultyKey] || 0), 0);
}

function renderDifficultyScreen() {
  ui.difficultyContext.textContent = getCurrentModeContext();
  ui.difficultyList.innerHTML = "";

  const genre = state.mode === "genre" ? getGenreInfo(state.genre) : null;

  DIFFICULTIES.forEach((difficulty) => {
    const count = state.mode === "genre"
      ? (genre ? genre.question_counts[difficulty.key] || 0 : 0)
      : getTourDifficultyCount(difficulty.key);

    const button = document.createElement("button");
    button.type = "button";
    button.className = "difficulty-card";
    button.dataset.difficulty = difficulty.key;
    button.disabled = count === 0;

    const header = document.createElement("div");
    header.className = "difficulty-header";

    const label = document.createElement("span");
    label.className = "difficulty-label";
    label.textContent = difficulty.label;

    const countLabel = document.createElement("span");
    countLabel.className = "difficulty-count";
    countLabel.textContent = count > 0 ? `${count}問` : "0問";

    const description = document.createElement("span");
    description.className = "difficulty-desc";
    description.textContent = difficulty.desc;

    header.appendChild(label);
    header.appendChild(countLabel);
    button.appendChild(header);
    button.appendChild(description);
    button.addEventListener("click", () => {
      startAndShowQuestion(state.mode, state.genre, difficulty.key);
    });

    ui.difficultyList.appendChild(button);
  });
}

function setQuestionInputsDisabled(disabled) {
  ui.submitInputBtn.disabled = disabled;
  ui.answerInput.disabled = disabled;
  ui.choicesContainer.querySelectorAll("button").forEach((button) => {
    button.disabled = disabled;
  });
}

function updateQuestionHeader(question) {
  if (question.total_questions == null) {
    ui.questionProgress.textContent = `Q.${question.question_number}`;
    ui.questionProgressBar.classList.add("hidden");
    ui.quizScore.classList.remove("hidden");
    ui.quizScore.textContent = `連続正解 ${state.currentScore}`;
    return;
  }

  ui.questionProgress.textContent = `${question.question_number} / ${question.total_questions}`;
  ui.questionProgressBar.classList.remove("hidden");
  ui.progressFill.style.width = `${(question.question_number / question.total_questions) * 100}%`;
  ui.quizScore.classList.add("hidden");
  ui.quizScore.textContent = "";
}

function renderQuestion(question) {
  state.currentQuestion = question;
  state.lastAnswer = null;
  state.lastSubmittedAnswer = "";

  updateQuestionHeader(question);
  ui.questionText.textContent = question.text;

  if (question.image_url) {
    ui.questionImg.src = question.image_url;
    ui.questionImg.alt = question.text;
    ui.questionImage.classList.remove("hidden");
  } else {
    ui.questionImg.removeAttribute("src");
    ui.questionImg.alt = "";
    ui.questionImage.classList.add("hidden");
  }

  ui.choicesContainer.innerHTML = "";
  ui.answerInput.value = "";

  if (question.type === "choice") {
    ui.choicesContainer.classList.remove("hidden");
    ui.inputContainer.classList.add("hidden");

    (question.choices || []).forEach((choiceText) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "choice-btn";
      button.textContent = choiceText;
      button.addEventListener("click", () => handleAnswer(choiceText));
      ui.choicesContainer.appendChild(button);
    });
  } else {
    ui.choicesContainer.classList.add("hidden");
    ui.inputContainer.classList.remove("hidden");
    ui.inputHint.textContent = question.input_hint || "";
    ui.inputHint.classList.toggle("hidden", !question.input_hint);
    window.setTimeout(() => {
      ui.answerInput.focus();
    }, 0);
  }

  setQuestionInputsDisabled(false);
}

function renderAnswer(answerResult) {
  const isCorrect = answerResult.correct;

  ui.answerResult.classList.toggle("is-correct", isCorrect);
  ui.answerResult.classList.toggle("is-wrong", !isCorrect);
  ui.resultIcon.textContent = isCorrect ? "○" : "×";
  ui.resultLabel.textContent = isCorrect ? "正解！" : "不正解";
  ui.userAnswerText.textContent = state.lastSubmittedAnswer || "未入力";
  ui.correctAnswerText.textContent = answerResult.correct_answer;
  ui.explanationText.textContent = answerResult.explanation;

  if (answerResult.source) {
    ui.explanationSource.textContent = `出典: ${answerResult.source}`;
    ui.explanationSource.classList.remove("hidden");
  } else {
    ui.explanationSource.textContent = "";
    ui.explanationSource.classList.add("hidden");
  }

  ui.nextQuestionBtn.textContent = answerResult.is_finished ? "結果を見る" : "次の問題へ";
}

function renderReviewList(result) {
  ui.reviewList.innerHTML = "";

  result.answers.forEach((answer, index) => {
    const item = document.createElement("div");
    item.className = `review-item ${answer.correct ? "review-correct" : "review-wrong"}`;

    const header = document.createElement("div");
    header.className = "review-item-header";

    const number = document.createElement("span");
    number.className = "review-number";
    number.textContent = `Q${index + 1}`;

    const mark = document.createElement("span");
    mark.className = "review-mark";
    mark.textContent = answer.correct ? "○" : "×";

    const question = document.createElement("p");
    question.className = "review-question";
    question.textContent = answer.question_text;

    const yourAnswer = document.createElement("p");
    yourAnswer.className = "review-your-answer";
    yourAnswer.textContent = `あなた: ${answer.user_answer}`;

    const correctAnswer = document.createElement("p");
    correctAnswer.className = "review-correct-answer";
    correctAnswer.textContent = `正解: ${answer.correct_answer}`;

    const explanation = document.createElement("p");
    explanation.className = "review-explanation";
    explanation.textContent = answer.explanation;

    header.appendChild(number);
    header.appendChild(mark);
    item.appendChild(header);
    item.appendChild(question);
    item.appendChild(yourAnswer);
    item.appendChild(correctAnswer);
    item.appendChild(explanation);
    ui.reviewList.appendChild(item);
  });
}

function updateShareButton(shareText) {
  ui.shareXBtn.href = `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}`;
}

function renderRankingRegister() {
  const isEndless = state.result && state.result.mode === "endless";
  ui.rankingRegister.classList.toggle("hidden", !isEndless);

  if (!isEndless) {
    return;
  }

  if (state.result.score <= 0) {
    ui.rankingRegisterForm.classList.add("hidden");
    ui.rankingResult.textContent = "ランキング登録は1問以上正解したときだけ利用できます。";
    ui.rankingResult.classList.remove("hidden");
    ui.nicknameInput.disabled = true;
    ui.registerRankingBtn.disabled = true;
    return;
  }

  ui.rankingRegisterForm.classList.remove("hidden");

  const registration = state.rankingRegistration;
  if (registration && registration.registered) {
    ui.rankingResult.textContent = registration.message;
    ui.rankingResult.classList.remove("hidden");
    ui.nicknameInput.disabled = true;
    ui.registerRankingBtn.disabled = true;
    return;
  }

  ui.rankingResult.textContent = "";
  ui.rankingResult.classList.add("hidden");
  ui.nicknameInput.disabled = false;
  ui.registerRankingBtn.disabled = false;
}

function renderResult(result) {
  const isEndless = result.mode === "endless";

  if (result.mode === "genre") {
    ui.resultMode.textContent = `${result.genre_name}・${getDifficultyLabel(result.difficulty)}`;
  } else if (result.mode === "tour") {
    ui.resultMode.textContent = `和歌山ツアー・${getDifficultyLabel(result.difficulty)}`;
  } else {
    ui.resultMode.textContent = "エンドレスモード";
  }

  ui.resultScoreNum.textContent = String(result.score);
  ui.resultScoreSep.classList.toggle("hidden", isEndless);
  ui.resultScoreTotal.classList.toggle("hidden", isEndless);
  ui.resultScoreTotal.textContent = result.total_questions == null ? "" : String(result.total_questions);
  ui.resultScoreLabel.textContent = isEndless ? "問連続正解" : "問正解";

  renderRankingRegister();
  ui.reviewList.classList.add("hidden");
  ui.reviewToggle.textContent = "回答一覧を見る";
  renderReviewList(result);
  updateShareButton(result.share_text);
}

function renderRankingRows() {
  ui.rankingBody.innerHTML = "";

  if (!state.ranking.entries.length) {
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.colSpan = 3;
    cell.textContent = "まだランキング登録はありません。";
    row.appendChild(cell);
    ui.rankingBody.appendChild(row);
  } else {
    state.ranking.entries.forEach((entry) => {
      const row = document.createElement("tr");
      if (entry.rank === 1) {
        row.classList.add("ranking-row-top1");
      } else if (entry.rank === 2) {
        row.classList.add("ranking-row-top2");
      } else if (entry.rank === 3) {
        row.classList.add("ranking-row-top3");
      }

      const rank = document.createElement("td");
      rank.className = "ranking-rank";
      rank.textContent = `${entry.rank}位`;

      const nickname = document.createElement("td");
      nickname.textContent = entry.nickname;

      const score = document.createElement("td");
      score.className = "ranking-score";
      score.textContent = `${entry.score}`;

      row.appendChild(rank);
      row.appendChild(nickname);
      row.appendChild(score);
      ui.rankingBody.appendChild(row);
    });
  }

  ui.loadMoreBtn.classList.toggle("hidden", state.ranking.entries.length >= state.ranking.totalEntries);
}

async function loadAndShowQuestion() {
  const question = await fetchQuestion(state.sessionId);
  renderQuestion(question);
  showScreen("screen-question");
}

async function startAndShowQuestion(mode, genre, difficulty) {
  if (state.busy) {
    return;
  }

  state.busy = true;

  try {
    resetSessionState();
    state.mode = mode;
    state.genre = genre;
    state.difficulty = difficulty;

    const response = await startQuiz(mode, genre, difficulty);
    state.mode = response.mode;
    state.genre = response.genre;
    state.difficulty = response.difficulty;
    state.sessionId = response.session_id;
    state.totalQuestions = response.total_questions;

    await loadAndShowQuestion();
  } catch (error) {
    showError(error.message);
  } finally {
    state.busy = false;
  }
}

async function handleModeSelect(mode) {
  if (state.busy) {
    return;
  }

  state.mode = mode;
  state.genre = null;
  state.difficulty = null;
  resetSessionState();

  if (mode === "genre") {
    try {
      state.busy = true;
      await ensureGenresLoaded();
      renderGenreScreen();
      showScreen("screen-genre");
    } catch (error) {
      showError(error.message);
    } finally {
      state.busy = false;
    }
    return;
  }

  if (mode === "tour") {
    try {
      state.busy = true;
      await ensureGenresLoaded();
      renderDifficultyScreen();
      showScreen("screen-difficulty");
    } catch (error) {
      showError(error.message);
    } finally {
      state.busy = false;
    }
    return;
  }

  await startAndShowQuestion("endless", null, null);
}

async function handleAnswer(answer) {
  if (state.busy || !state.currentQuestion) {
    return;
  }

  const normalizedAnswer = answer.trim();
  if (!normalizedAnswer) {
    showError("回答を入力してください");
    return;
  }

  state.busy = true;
  state.lastSubmittedAnswer = normalizedAnswer;
  setQuestionInputsDisabled(true);

  try {
    const response = await submitAnswer(
      state.sessionId,
      state.currentQuestion.question_id,
      normalizedAnswer
    );

    state.lastAnswer = response;
    state.currentScore = response.score;
    renderAnswer(response);
    showScreen("screen-answer");
  } catch (error) {
    showError(error.message);
    setQuestionInputsDisabled(false);
  } finally {
    state.busy = false;
  }
}

async function handleNextQuestion() {
  if (!state.lastAnswer) {
    return;
  }

  if (state.lastAnswer.is_finished) {
    await showResultScreen();
    return;
  }

  if (state.busy) {
    return;
  }

  state.busy = true;
  try {
    await loadAndShowQuestion();
  } catch (error) {
    showError(error.message);
  } finally {
    state.busy = false;
  }
}

async function showResultScreen() {
  if (state.busy && !state.lastAnswer) {
    return;
  }

  state.busy = true;
  try {
    const result = await fetchResult(state.sessionId);
    state.result = result;
    renderResult(result);
    showScreen("screen-result");
  } catch (error) {
    showError(error.message);
  } finally {
    state.busy = false;
  }
}

async function handleRegisterRanking() {
  if (state.busy || !state.sessionId || !state.result || state.result.mode !== "endless") {
    return;
  }

  if (state.result.score <= 0) {
    showError("ランキング登録は1問以上正解したときだけ利用できます");
    return;
  }

  const nickname = ui.nicknameInput.value.trim();
  if (!nickname) {
    showError("ニックネームを入力してください");
    return;
  }

  state.busy = true;
  ui.nicknameInput.disabled = true;
  ui.registerRankingBtn.disabled = true;

  try {
    const response = await registerRanking(state.sessionId, nickname);
    state.rankingRegistration = {
      registered: true,
      message: `登録しました！ あなたは ${response.total_entries}人中 ${response.rank}位です`
    };
    renderRankingRegister();
  } catch (error) {
    ui.nicknameInput.disabled = false;
    ui.registerRankingBtn.disabled = false;
    showError(error.message);
  } finally {
    state.busy = false;
  }
}

async function loadRanking(append) {
  if (state.busy) {
    return;
  }

  state.busy = true;
  ui.loadMoreBtn.disabled = true;

  try {
    const offset = append ? state.ranking.entries.length : 0;
    const response = await fetchRanking(state.ranking.limit, offset);

    state.ranking.totalEntries = response.total_entries;
    state.ranking.entries = append
      ? state.ranking.entries.concat(response.rankings)
      : response.rankings.slice();

    renderRankingRows();
    showScreen("screen-ranking");
  } catch (error) {
    showError(error.message);
  } finally {
    state.busy = false;
    ui.loadMoreBtn.disabled = false;
  }
}

function toggleReview() {
  const isHidden = ui.reviewList.classList.toggle("hidden");
  ui.reviewToggle.textContent = isHidden ? "回答一覧を見る" : "回答一覧を閉じる";
}

function handleRetry() {
  if (!state.mode) {
    showScreen("screen-top");
    return;
  }

  startAndShowQuestion(state.mode, state.genre, state.difficulty);
}

function handleBackToTop() {
  resetSessionState();
  state.mode = null;
  state.genre = null;
  state.difficulty = null;
  showScreen("screen-top");
}

function cacheDom() {
  ui.modeCards = Array.from(document.querySelectorAll(".mode-card"));
  ui.toRankingBtn = document.getElementById("toRankingBtn");
  ui.genreBackBtn = document.getElementById("genreBackBtn");
  ui.difficultyBackBtn = document.getElementById("difficultyBackBtn");
  ui.genreGrid = document.getElementById("genreGrid");
  ui.difficultyContext = document.getElementById("difficultyContext");
  ui.difficultyList = document.getElementById("difficultyList");
  ui.questionProgress = document.getElementById("questionProgress");
  ui.questionProgressBar = document.getElementById("questionProgressBar");
  ui.progressFill = document.getElementById("progressFill");
  ui.quizScore = document.getElementById("quizScore");
  ui.questionImage = document.getElementById("questionImage");
  ui.questionImg = document.getElementById("questionImg");
  ui.questionText = document.getElementById("questionText");
  ui.choicesContainer = document.getElementById("choicesContainer");
  ui.inputContainer = document.getElementById("inputContainer");
  ui.inputHint = document.getElementById("inputHint");
  ui.answerInput = document.getElementById("answerInput");
  ui.submitInputBtn = document.getElementById("submitInputBtn");
  ui.answerResult = document.getElementById("answerResult");
  ui.resultIcon = document.getElementById("resultIcon");
  ui.resultLabel = document.getElementById("resultLabel");
  ui.userAnswerText = document.getElementById("userAnswerText");
  ui.correctAnswerText = document.getElementById("correctAnswerText");
  ui.explanationText = document.getElementById("explanationText");
  ui.explanationSource = document.getElementById("explanationSource");
  ui.nextQuestionBtn = document.getElementById("nextQuestionBtn");
  ui.resultMode = document.getElementById("resultMode");
  ui.resultScoreNum = document.getElementById("resultScoreNum");
  ui.resultScoreSep = document.getElementById("resultScoreSep");
  ui.resultScoreTotal = document.getElementById("resultScoreTotal");
  ui.resultScoreLabel = document.getElementById("resultScoreLabel");
  ui.rankingRegister = document.getElementById("rankingRegister");
  ui.rankingRegisterForm = document.getElementById("rankingRegisterForm");
  ui.nicknameInput = document.getElementById("nicknameInput");
  ui.registerRankingBtn = document.getElementById("registerRankingBtn");
  ui.rankingResult = document.getElementById("rankingResult");
  ui.reviewToggle = document.getElementById("reviewToggle");
  ui.reviewList = document.getElementById("reviewList");
  ui.shareXBtn = document.getElementById("shareXBtn");
  ui.retryBtn = document.getElementById("retryBtn");
  ui.backToTopBtn = document.getElementById("backToTopBtn");
  ui.rankingBackBtn = document.getElementById("rankingBackBtn");
  ui.rankingBody = document.getElementById("rankingBody");
  ui.loadMoreBtn = document.getElementById("loadMoreBtn");
  ui.errorToast = document.getElementById("errorToast");
  ui.errorMessage = document.getElementById("errorMessage");
}

function bindEvents() {
  ui.modeCards.forEach((button) => {
    button.addEventListener("click", () => handleModeSelect(button.dataset.mode));
  });

  ui.toRankingBtn.addEventListener("click", () => loadRanking(false));
  ui.genreBackBtn.addEventListener("click", () => showScreen("screen-top"));
  ui.difficultyBackBtn.addEventListener("click", () => {
    if (state.mode === "genre") {
      showScreen("screen-genre");
      return;
    }
    showScreen("screen-top");
  });

  ui.submitInputBtn.addEventListener("click", () => handleAnswer(ui.answerInput.value));
  ui.answerInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      handleAnswer(ui.answerInput.value);
    }
  });

  ui.nextQuestionBtn.addEventListener("click", handleNextQuestion);
  ui.retryBtn.addEventListener("click", handleRetry);
  ui.backToTopBtn.addEventListener("click", handleBackToTop);
  ui.registerRankingBtn.addEventListener("click", handleRegisterRanking);
  ui.reviewToggle.addEventListener("click", toggleReview);
  ui.rankingBackBtn.addEventListener("click", () => showScreen("screen-top"));
  ui.loadMoreBtn.addEventListener("click", () => loadRanking(true));
}

async function initPage() {
  cacheDom();
  bindEvents();

  try {
    state.genres = await fetchGenres();
  } catch (error) {
    showError(error.message);
  }
}

onReady(initPage);
