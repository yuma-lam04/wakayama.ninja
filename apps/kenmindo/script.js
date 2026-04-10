// ===== 質問データ =====
// 後で自由に差し替え可能。score は 0〜10 の範囲で設定。
// 満点 = 問題数 × 10 = 70 として計算。
const questions = [
  {
    q: "スーパーで「みかん」が売られてる単位として一番しっくりくるのは?",
    choices: [
      { text: "1個ずつ", score: 0 },
      { text: "ネット入り", score: 4 },
      { text: "箱(10kg)", score: 10 },
      { text: "ダンボール(自家用・無表記)", score: 10 },
    ],
  },
  {
    q: "「ばり」と言われて最初に浮かぶ意味は?",
    choices: [
      { text: "網戸の破れ", score: 2 },
      { text: "とても、めっちゃ", score: 10 },
      { text: "魚の骨", score: 2 },
      { text: "分からない", score: 0 },
    ],
  },
  {
    q: "「潮岬」読める?",
    choices: [
      { text: "しおざき", score: 2 },
      { text: "しおみさき", score: 10 },
      { text: "うしおみさき", score: 2 },
      { text: "初めて見た", score: 0 },
    ],
  },
  {
    q: "アドベンチャーワールドに行った回数は?",
    choices: [
      { text: "片手で足りる", score: 5 },
      { text: "両手で足りる", score: 8 },
      { text: "両手でも足りない", score: 10 },
      { text: "行ったことない", score: 0 },
    ],
  },
  {
    q: "「金山寺味噌」は主にどう食べる?",
    choices: [
      { text: "ご飯に乗せる", score: 10 },
      { text: "きゅうりに付ける", score: 8 },
      { text: "料理に使う調味料", score: 3 },
      { text: "食べたことない", score: 0 },
    ],
  },
  {
    q: "「和歌山駅」と言われて浮かぶのは?",
    choices: [
      { text: "南海和歌山市駅", score: 6 },
      { text: "JR和歌山駅", score: 10 },
      { text: "両方同時に浮かぶ", score: 10 },
      { text: "区別してない", score: 2 },
    ],
  },
  {
    q: "「紀州」という単語を日常でどれくらい聞く?",
    choices: [
      { text: "週一以上", score: 10 },
      { text: "月一くらい", score: 7 },
      { text: "年数回", score: 3 },
      { text: "ほぼ聞かない", score: 0 },
    ],
  },
];

// ===== 判定コメント =====
// 帯ごとのコメント。後で自由に書き換えOK。
const comments = [
  { min: 0,  max: 20,  text: "もう少し和歌山に興味をもってもいいかも" },
  { min: 21, max: 40,  text: "和歌山に数回行ったことある程度" },
  { min: 41, max: 60,  text: "そこそこ和歌山県民" },
  { min: 61, max: 80,  text: "かなり和歌山県民" },
  { min: 81, max: 100, text: "生粋の和歌山県民　和歌山に愛し和歌山に愛されている" },
];

// ===== 状態 =====
let currentIndex = 0;
let totalScore = 0;

// ===== 要素取得 =====
const startScreen = document.getElementById("startScreen");
const questionScreen = document.getElementById("questionScreen");
const resultScreen = document.getElementById("resultScreen");
const startBtn = document.getElementById("startBtn");
const retryBtn = document.getElementById("retryBtn");
const progressText = document.getElementById("progressText");
const progressFill = document.getElementById("progressFill");
const questionText = document.getElementById("questionText");
const choicesList = document.getElementById("choicesList");
const scoreValue = document.getElementById("scoreValue");
const resultComment = document.getElementById("resultComment");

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
    btn.addEventListener("click", () => selectChoice(c.score));
    li.appendChild(btn);
    choicesList.appendChild(li);
  });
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

startBtn.addEventListener("click", startQuiz);
retryBtn.addEventListener("click", startQuiz);

// ===== ハンバーガーメニュー =====
const navToggle = document.getElementById("navToggle");
const navOverlay = document.getElementById("navOverlay");
const navClose = document.getElementById("navClose");

function openNav() {
  navOverlay.classList.add("is-open");
  navToggle.classList.add("is-hidden");
}
function closeNav() {
  navOverlay.classList.remove("is-open");
  navToggle.classList.remove("is-hidden");
}

navToggle.addEventListener("click", openNav);
navClose.addEventListener("click", closeNav);
navOverlay.addEventListener("click", (e) => {
  if (e.target === navOverlay) closeNav();
});
