// ===== 質問データ =====
// 後で自由に差し替え可能。score は 0〜10 の範囲で設定。
// 満点 = 問題数 × 10 = 70 として計算。
const questions = [
  {
    q: "冬場、家にみかん箱がある光景はどれくらい自然?",
    choices: [
      { text: "ほぼ毎年見る", score: 10 },
      { text: "たまにある", score: 7 },
      { text: "ネット入りなら分かる", score: 3 },
      { text: "あまり見ない", score: 0 },
    ],
  },
  {
    q: "「潮岬」の読み方、すぐ出てくる?",
    choices: [
      { text: "しおのみさき", score: 10 },
      { text: "しおみさき", score: 4 },
      { text: "しおざき", score: 1 },
      { text: "初めて見た", score: 0 },
    ],
  },
  {
    q: "「茶がゆ」を地元で何て呼ぶか知ってる?",
    choices: [
      { text: "おかいさん", score: 10 },
      { text: "ちゃめし", score: 1 },
      { text: "ゆがゆ", score: 0 },
      { text: "知らない", score: 0 },
    ],
  },
  {
    q: "「金山寺味噌」の立ち位置として近いのは?",
    choices: [
      { text: "そのまま食べるおかず味噌", score: 10 },
      { text: "味噌汁に溶く普通の味噌", score: 3 },
      { text: "みかんを使った保存食", score: 0 },
      { text: "名前だけ聞いたことある", score: 1 },
    ],
  },
  {
    q: "待ち合わせで「和歌山駅ね」と言われたら、まずどうする?",
    choices: [
      { text: "JR和歌山駅を思い浮かべる", score: 10 },
      { text: "念のためどっちか確認する", score: 8 },
      { text: "南海の和歌山市駅を思い浮かべる", score: 4 },
      { text: "駅の区別があまりない", score: 0 },
    ],
  },
  {
    q: "「めはり寿司」と聞いてイメージに近いのは?",
    choices: [
      { text: "高菜の葉で包んだごはん", score: 10 },
      { text: "梅干しが主役の押し寿司", score: 2 },
      { text: "しらすが山盛りの丼", score: 1 },
      { text: "名前だけ聞いたことある", score: 0 },
    ],
  },
  {
    q: "「有田みかん」と聞いてまず浮かぶのは?",
    choices: [
      { text: "和歌山の定番みかんブランド", score: 10 },
      { text: "どこかの道の駅の名前っぽい", score: 2 },
      { text: "温泉地のお土産", score: 0 },
      { text: "聞いたことがない", score: 0 },
    ],
  },
  {
    q: "白浜の「白良浜」、見た印象に近いのは?",
    choices: [
      { text: "白い砂がきれいなビーチ", score: 10 },
      { text: "岩場メインの海岸", score: 2 },
      { text: "山の展望台", score: 0 },
      { text: "名前だけで場所が浮かばない", score: 0 },
    ],
  },
  {
    q: "「南高梅」と聞いて一番しっくりくるのは?",
    choices: [
      { text: "和歌山を代表する梅の品種", score: 10 },
      { text: "みかんの品種名", score: 0 },
      { text: "醤油の銘柄", score: 0 },
      { text: "聞いたことはあるけどよく知らない", score: 3 },
    ],
  },
  {
    q: "アドベンチャーワールドに行った回数は?",
    choices: [
      { text: "両手でも足りない", score: 10 },
      { text: "両手で足りる", score: 8 },
      { text: "片手で足りる", score: 5 },
      { text: "行ったことない", score: 0 },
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
