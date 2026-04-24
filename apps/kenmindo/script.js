const quizData = window.kenmindoQuizData || { questions: [], comments: [] };
const questions = quizData.questions;
const comments = quizData.comments;
const scoreMap = quizData.scoreMap || {};

// ===== 状態 =====
let currentIndex = 0;
let totalScore = 0;

let startScreen;
let questionScreen;
let resultScreen;
let startBtn;
let retryBtn;
let progressText;
let progressFill;
let questionText;
let choicesList;
let scoreValue;
let resultComment;

// ===== 画面遷移 =====
function showScreen(screen) {
  [startScreen, questionScreen, resultScreen].forEach((s) => s.classList.add("hidden"));
  screen.classList.remove("hidden");
}

function startQuiz() {
  currentIndex = 0;
  totalScore = 0;
  showScreen(questionScreen);
  renderQuestion();
}

function renderQuestion() {
  const q = questions[currentIndex];
  progressText.textContent = `${currentIndex + 1} / ${questions.length}`;
  progressFill.style.width = `${((currentIndex + 1) / questions.length) * 100}%`;
  questionText.textContent = q.q;
  choicesList.innerHTML = "";
  q.choices.forEach((c) => {
    const li = document.createElement("li");
    const btn = document.createElement("button");
    btn.textContent = c.text;
    btn.addEventListener("click", () => selectChoice(getScore(c)));
    li.appendChild(btn);
    choicesList.appendChild(li);
  });
}

function getScore(choice) {
  return scoreMap[choice.scoreKey] || 0;
}

function selectChoice(score) {
  totalScore += score;
  currentIndex++;
  if (currentIndex < questions.length) {
    renderQuestion();
  } else {
    showResult();
  }
}

function showResult() {
  const maxScore = questions.length * 10;
  const percent = Math.round((totalScore / maxScore) * 100);
  showScreen(resultScreen);

  // カウントアップ演出
  let displayed = 0;
  const step = Math.max(1, Math.ceil(percent / 30));
  const timer = setInterval(() => {
    displayed += step;
    if (displayed >= percent) {
      displayed = percent;
      clearInterval(timer);
    }
    scoreValue.textContent = displayed;
  }, 20);

  const matched = comments.find((c) => percent >= c.min && percent <= c.max);
  resultComment.textContent = matched ? matched.text : "";
}

function cacheElements() {
  startScreen = document.getElementById("startScreen");
  questionScreen = document.getElementById("questionScreen");
  resultScreen = document.getElementById("resultScreen");
  startBtn = document.getElementById("startBtn");
  retryBtn = document.getElementById("retryBtn");
  progressText = document.getElementById("progressText");
  progressFill = document.getElementById("progressFill");
  questionText = document.getElementById("questionText");
  choicesList = document.getElementById("choicesList");
  scoreValue = document.getElementById("scoreValue");
  resultComment = document.getElementById("resultComment");
}

function init() {
  cacheElements();
  startBtn.addEventListener("click", startQuiz);
  retryBtn.addEventListener("click", startQuiz);
}

onReady(init);
