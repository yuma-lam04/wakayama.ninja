# 和歌山クイズ

- `quiz-requirements.md` — 要件定義
- `quiz-backend-spec.md` — バックエンドAPI仕様（リクエスト/レスポンスの詳細）
- `wakayama_ninja.md` — プロジェクト全体
- `wakayama-ninja-ui SKILL.md` — デザインシステム

---

## 1. ファイル構成

```
apps/quiz/
├── index.html      # SPA的な単一HTML（全画面をsectionで持つ）
├── style.css       # クイズ専用スタイル
├── script.js       # 画面遷移・API通信・状態管理
└── images/         # クイズ用画像（将来用、初期は空）
```

既存の wakayama.ninja サブサイトと同じ3ファイル構成。フレームワークは使わない。

---

## 2. HTML基本構造

```html
<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>和歌山クイズ | wakayama.ninja</title>
  <meta name="description" content="和歌山県の知識を試す本格クイズ。9ジャンル×4難易度、エンドレスモードも。">
  <meta property="og:title" content="和歌山クイズ">
  <meta property="og:description" content="和歌山県の知識を試す本格クイズ。9ジャンル×4難易度、エンドレスモードも。">
  <meta property="og:url" content="https://wakayama.ninja/quiz">
  <meta property="og:type" content="website">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@400;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="/shared/shared.css">
  <link rel="stylesheet" href="style.css">
</head>
<body>
<!-- PARTIAL:nav active=quiz -->
<!-- /PARTIAL:nav -->

  <main>
    <!-- 各画面をsectionで定義。1つだけ表示、他はhidden -->
    <section class="screen" id="screen-top">...</section>
    <section class="screen hidden" id="screen-genre">...</section>
    <section class="screen hidden" id="screen-difficulty">...</section>
    <section class="screen hidden" id="screen-question">...</section>
    <section class="screen hidden" id="screen-answer">...</section>
    <section class="screen hidden" id="screen-result">...</section>
    <section class="screen hidden" id="screen-ranking">...</section>
  </main>

<!-- PARTIAL:footer -->
<!-- /PARTIAL:footer -->

  <script src="/shared/nav.js" defer></script>
  <script src="script.js" defer></script>
</body>
</html>
```

---

## 3. 画面一覧と遷移フロー

```
[トップ画面]
    ├─「ジャンル別」→ [ジャンル選択] → [難易度選択] → [出題] ⇄ [正解表示] → [結果]
    ├─「和歌山ツアー」→ [難易度選択] → [出題] ⇄ [正解表示] → [結果]
    ├─「エンドレス」→ [出題] ⇄ [正解表示] → [結果]（→ ランキング登録）
    └─「ランキング」→ [ランキング]
```

画面遷移はDOMのclass切り替え（`.hidden` の付け外し）で行う。ページリロードはしない。

---

## 4. 各画面の詳細

### 4.1 トップ画面（#screen-top）

モード選択画面。サイトの入口。

#### 構成要素

```html
<section class="screen" id="screen-top">
  <!-- PARTIAL:brand -->
  <!-- /PARTIAL:brand -->
  <header class="site-header">
    <h1>和歌山クイズ</h1>
    <p class="subtitle">和歌山の知識、どこまでいける？</p>
  </header>

  <div class="mode-cards">
    <button class="mode-card" data-mode="genre">
      <span class="mode-icon">📚</span>
      <span class="mode-title">ジャンル別</span>
      <span class="mode-desc">好きなジャンルと難易度を選んで10問</span>
    </button>
    <button class="mode-card" data-mode="tour">
      <span class="mode-icon">🚌</span>
      <span class="mode-title">和歌山ツアー</span>
      <span class="mode-desc">全ジャンルからランダムで10問</span>
    </button>
    <button class="mode-card" data-mode="endless">
      <span class="mode-icon">🔥</span>
      <span class="mode-title">エンドレス</span>
      <span class="mode-desc">1ミスで終了。どこまで続けられる？</span>
    </button>
  </div>

  <button class="ranking-link" id="toRankingBtn">
    ランキングを見る
  </button>
</section>
```

#### 動作
- モードカードをクリック → state.mode をセット
- `genre` → ジャンル選択画面へ
- `tour` → 難易度選択画面へ
- `endless` → 即座に `POST /api/quiz/start` してから出題画面へ
- ランキングリンク → ランキング画面へ

---

### 4.2 ジャンル選択画面（#screen-genre）

ジャンル別モード専用。`GET /api/quiz/genres` のデータで描画。

#### 構成要素

```html
<section class="screen hidden" id="screen-genre">
  <button class="back-btn" data-back="top">← 戻る</button>
  <h2 class="screen-title">ジャンルを選ぶ</h2>

  <div class="genre-grid" id="genreGrid">
    <!-- JSで動的生成 -->
  </div>
</section>
```

#### ジャンルカード（JSで生成）

```html
<button class="genre-card" data-genre="geography">
  <span class="genre-icon">🗺️</span>
  <span class="genre-name">地理</span>
  <span class="genre-count">全33問</span>
</button>
```

- ジャンルの `total` が0の場合は `disabled` にしてグレーアウト
- カードクリック → state.genre をセット → 難易度選択画面へ

#### グリッドレイアウト
- モバイル: 2列グリッド
- デスクトップ(640px以上): 3列グリッド、最大幅はmainに従う

---

### 4.3 難易度選択画面（#screen-difficulty）

ジャンル別モード・和歌山ツアーモードで使用。

#### 構成要素

```html
<section class="screen hidden" id="screen-difficulty">
  <button class="back-btn" data-back="genre-or-top">← 戻る</button>
  <h2 class="screen-title">難易度を選ぶ</h2>
  <p class="screen-subtitle" id="difficultyContext">
    <!-- ジャンル別: "地理" 、ツアー: "和歌山ツアー" -->
  </p>

  <div class="difficulty-list" id="difficultyList">
    <!-- JSで動的生成 -->
  </div>
</section>
```

#### 難易度カード（JSで生成）

```html
<button class="difficulty-card" data-difficulty="easy">
  <div class="difficulty-header">
    <span class="difficulty-label">初級</span>
    <span class="difficulty-count">10問</span>
  </div>
  <span class="difficulty-desc">和歌山に行ったことがある人向け</span>
</button>
```

難易度定数:

```javascript
const DIFFICULTIES = [
  { key: "easy",   label: "初級",   desc: "和歌山に行ったことがある人向け" },
  { key: "normal", label: "中級",   desc: "和歌山に住んだことがある人向け" },
  { key: "hard",   label: "上級",   desc: "和歌山県民・出身者向け" },
  { key: "expert", label: "超上級", desc: "地元民でも知らんレベル" },
];
```

- ジャンル別の場合: `question_counts[difficulty]` が0なら `disabled`
- 和歌山ツアーの場合: 全ジャンル横断なので基本全難易度有効（ただしAPIでその難易度の問題が0件なら404が返る）
- カードクリック → `POST /api/quiz/start` → 出題画面へ
- 戻るボタン: ジャンル別ならジャンル選択画面、ツアーならトップ画面

---

### 4.4 出題画面（#screen-question）

問題を表示し、回答を受け付ける画面。

#### 構成要素

```html
<section class="screen hidden" id="screen-question">
  <div class="quiz-header">
    <div class="quiz-progress">
      <span id="questionProgress">1 / 10</span>
      <div class="progress-bar"><div class="progress-fill" id="progressFill"></div></div>
    </div>
    <div class="quiz-score" id="quizScore">
      <!-- エンドレスのみ表示: 正解数カウンター -->
    </div>
  </div>

  <div class="question-body">
    <div class="question-image hidden" id="questionImage">
      <img id="questionImg" src="" alt="問題画像">
    </div>
    <p class="question-text" id="questionText"></p>
  </div>

  <!-- 4択の場合 -->
  <div class="choices" id="choicesContainer">
    <button class="choice-btn" data-index="0"></button>
    <button class="choice-btn" data-index="1"></button>
    <button class="choice-btn" data-index="2"></button>
    <button class="choice-btn" data-index="3"></button>
  </div>

  <!-- 入力の場合 -->
  <div class="input-area hidden" id="inputContainer">
    <p class="input-hint" id="inputHint"></p>
    <input type="text" class="input-field" id="answerInput"
           placeholder="回答を入力" autocomplete="off">
    <button class="btn-primary" id="submitInputBtn">回答する</button>
  </div>
</section>
```

#### 動作

1. `GET /api/quiz/question?session_id=xxx` で問題を取得
2. `type === "choice"` → 4つのボタンに選択肢テキストを設定、choicesContainer表示、inputContainer非表示
3. `type === "input"` → inputContainer表示、choicesContainer非表示、input_hintがあればヒント表示
4. `image_url` があれば画像を表示
5. プログレスバーを更新（`question_number / total_questions * 100`%）
6. エンドレスの場合: プログレスバーの代わりに問題番号だけ表示（"Q.47"形式）、正解数カウンターを表示

#### 回答時の動作

- 4択: ボタンクリックで即座に `POST /api/quiz/answer` を送信（選択肢のテキストをanswerとして送る）
- 入力: 入力欄に打って「回答する」ボタンで送信。Enterキーでも送信可能
- 送信中はボタンを全て `disabled` にする（二重送信防止）
- レスポンス受信 → 正解表示画面へ

---

### 4.5 正解表示画面（#screen-answer）

回答直後に正誤・正解・解説を表示する。過去問道場スタイル。

#### 構成要素

```html
<section class="screen hidden" id="screen-answer">
  <div class="answer-result" id="answerResult">
    <!-- 正解 or 不正解の表示 -->
    <div class="result-icon" id="resultIcon">
      <!-- ○ or × -->
    </div>
    <p class="result-label" id="resultLabel">正解！</p>
  </div>

  <div class="answer-detail">
    <div class="answer-row">
      <span class="answer-key">あなたの回答</span>
      <span class="answer-value" id="userAnswerText"></span>
    </div>
    <div class="answer-row">
      <span class="answer-key">正解</span>
      <span class="answer-value answer-correct" id="correctAnswerText"></span>
    </div>
  </div>

  <div class="explanation-box" id="explanationBox">
    <p class="explanation-title">解説</p>
    <p class="explanation-text" id="explanationText"></p>
    <p class="explanation-source hidden" id="explanationSource"></p>
  </div>

  <button class="btn-primary" id="nextQuestionBtn">次の問題へ</button>
  <!-- is_finished時のみ表示が変わる -->
</section>
```

#### 動作

- `correct === true` → 大きな「○」を緑色で表示、ラベル「正解！」
- `correct === false` → 大きな「×」を赤色で表示、ラベル「不正解」
- ユーザーの回答と正解を並べて表示
- 解説文を表示。`source` がある場合は小さく出典表示
- `is_finished === false` → 「次の問題へ」ボタン → 出題画面へ
- `is_finished === true && game_over === false` → 「結果を見る」ボタン → 結果画面へ
- `is_finished === true && game_over === true` → 「結果を見る」ボタン（エンドレス終了）→ 結果画面へ

#### 正解/不正解の演出

- ○/× は大きめ（3rem以上）でシンプルに
- 正解: `--wa-green` 系の色
- 不正解: 赤系（`#D94040` 程度、CSS変数として `--quiz-red` を定義）
- アニメーションは最小限: ○/× がふわっとフェードインする程度（0.3s）

---

### 4.6 結果画面（#screen-result）

セッション終了後のスコア表示。

#### 構成要素

```html
<section class="screen hidden" id="screen-result">
  <header class="result-header">
    <p class="result-mode" id="resultMode">地理・中級</p>
    <div class="result-score-display">
      <span class="result-score-num" id="resultScoreNum">8</span>
      <span class="result-score-sep">/</span>
      <span class="result-score-total" id="resultScoreTotal">10</span>
    </div>
    <p class="result-score-label">問正解</p>
  </header>

  <!-- エンドレスの場合はランキング登録フォーム -->
  <div class="ranking-register hidden" id="rankingRegister">
    <p class="ranking-register-title">ランキングに登録する</p>
    <div class="ranking-register-form">
      <input type="text" class="input-field" id="nicknameInput"
             placeholder="ニックネーム（20文字以内）" maxlength="20">
      <button class="btn-primary" id="registerRankingBtn">登録</button>
    </div>
    <p class="ranking-register-result hidden" id="rankingResult"></p>
  </div>

  <!-- 回答一覧（折りたたみ） -->
  <div class="answer-review">
    <button class="review-toggle" id="reviewToggle">回答一覧を見る</button>
    <div class="review-list hidden" id="reviewList">
      <!-- JSで動的生成 -->
    </div>
  </div>

  <!-- シェアボタン -->
  <div class="share-area">
    <a class="share-btn share-x" id="shareXBtn" target="_blank" rel="noopener noreferrer">
      Xでシェア
    </a>
  </div>

  <!-- 操作ボタン -->
  <div class="result-actions">
    <button class="btn-primary" id="retryBtn">もう一度やる</button>
    <button class="btn-secondary" id="backToTopBtn">トップに戻る</button>
  </div>
</section>
```

#### 動作

1. `GET /api/quiz/result?session_id=xxx` で結果データを取得
2. スコア表示を更新
3. モード表示:
   - ジャンル別: `{ジャンル名}・{難易度ラベル}`
   - ツアー: `和歌山ツアー・{難易度ラベル}`
   - エンドレス: `エンドレスモード`
4. エンドレスの場合: `X/Y問正解` ではなく `{score}問連続正解` と表示。ランキング登録フォームを表示
5. 回答一覧:
   - デフォルトは折りたたみ。ボタンクリックで展開
   - 各問題: 問題文（短縮）、○/×、ユーザー回答、正解、解説
6. シェアボタン: `share_text` をURL encodeして X の intent URL を生成
   - `https://twitter.com/intent/tweet?text={encodedText}`
7. 「もう一度やる」→ 同じモード・ジャンル・難易度で再スタート
8. 「トップに戻る」→ トップ画面へ

#### 回答一覧の各アイテム（JSで生成）

```html
<div class="review-item review-correct">
  <div class="review-item-header">
    <span class="review-number">Q1</span>
    <span class="review-mark">○</span>
  </div>
  <p class="review-question">和歌山県の県庁所在地はどこ？</p>
  <p class="review-your-answer">あなた: 和歌山市</p>
  <p class="review-explanation">和歌山県の県庁所在地は和歌山市。...</p>
</div>
```

不正解の場合は `review-correct` → `review-wrong` にクラスを変え、正解も表示。

---

### 4.7 ランキング画面（#screen-ranking）

エンドレスモードのスコアランキング。

#### 構成要素

```html
<section class="screen hidden" id="screen-ranking">
  <button class="back-btn" data-back="top">← 戻る</button>
  <h2 class="screen-title">エンドレス ランキング</h2>

  <div class="ranking-table-wrap">
    <table class="ranking-table" id="rankingTable">
      <thead>
        <tr>
          <th class="ranking-col-rank">順位</th>
          <th class="ranking-col-name">ニックネーム</th>
          <th class="ranking-col-score">スコア</th>
        </tr>
      </thead>
      <tbody id="rankingBody">
        <!-- JSで動的生成 -->
      </tbody>
    </table>
  </div>

  <button class="btn-secondary hidden" id="loadMoreBtn">もっと見る</button>
</section>
```

#### 動作

- 画面表示時に `GET /api/quiz/ranking?limit=20&offset=0` を呼ぶ
- テーブルに順位・ニックネーム・スコアを描画
- 「もっと見る」で offset を加算して追加読み込み（total_entries > 表示件数 の場合のみ表示）
- played_at はテーブルに表示しない（省スペース）

---

## 5. 状態管理

グローバルなstateオブジェクトで管理。

```javascript
const state = {
  // 選択状態
  mode: null,         // "genre" | "tour" | "endless"
  genre: null,        // "geography" etc.
  difficulty: null,   // "easy" etc.

  // セッション
  sessionId: null,
  totalQuestions: null,

  // ジャンルデータ（API取得結果をキャッシュ）
  genres: null,       // GenresResponse

  // 現在の問題（API取得結果）
  currentQuestion: null,

  // 最後の回答結果（API取得結果）
  lastAnswer: null,

  // 結果データ（API取得結果）
  result: null,
};
```

---

## 6. 画面遷移関数

```javascript
function showScreen(screenId) {
  document.querySelectorAll('.screen').forEach(s => s.classList.add('hidden'));
  document.getElementById(screenId).classList.remove('hidden');
  window.scrollTo(0, 0);
}
```

各画面のID:
- `screen-top`
- `screen-genre`
- `screen-difficulty`
- `screen-question`
- `screen-answer`
- `screen-result`
- `screen-ranking`

---

## 7. API通信

### 7.1 ベースURL

```javascript
const API_BASE = "/api/quiz";
```

同一ドメインなのでCORSは不要。パスは相対で。

### 7.2 共通fetch関数

```javascript
async function apiFetch(path, options = {}) {
  const url = `${API_BASE}${path}`;
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "通信エラー" }));
    throw new Error(err.detail || `HTTP ${res.status}`);
  }
  return res.json();
}
```

### 7.3 各API呼び出し

```javascript
// ジャンル一覧
async function fetchGenres() {
  return apiFetch("/genres");
}

// セッション開始
async function startQuiz(mode, genre, difficulty) {
  return apiFetch("/start", {
    method: "POST",
    body: JSON.stringify({ mode, genre, difficulty }),
  });
}

// 次の問題
async function fetchQuestion(sessionId) {
  return apiFetch(`/question?session_id=${encodeURIComponent(sessionId)}`);
}

// 回答送信
async function submitAnswer(sessionId, questionId, answer) {
  return apiFetch("/answer", {
    method: "POST",
    body: JSON.stringify({
      session_id: sessionId,
      question_id: questionId,
      answer: answer,
    }),
  });
}

// 結果取得
async function fetchResult(sessionId) {
  return apiFetch(`/result?session_id=${encodeURIComponent(sessionId)}`);
}

// ランキング登録
async function registerRanking(sessionId, nickname) {
  return apiFetch("/ranking", {
    method: "POST",
    body: JSON.stringify({ session_id: sessionId, nickname }),
  });
}

// ランキング取得
async function fetchRanking(limit = 20, offset = 0) {
  return apiFetch(`/ranking?limit=${limit}&offset=${offset}`);
}
```

---

## 8. JS初期化パターン

`shared/nav.js` が提供する `onReady()` を使う。

```javascript
function initPage() {
  // イベントリスナー登録
  // ジャンルデータの事前取得
  fetchGenres().then(data => {
    state.genres = data;
  });
}

onReady(initPage);
```

---

## 9. エラーハンドリング

- API通信エラー時はアラートではなく、画面内にエラーメッセージを表示
- 共通のエラー表示用要素を各画面に用意するか、またはオーバーレイで表示
- シンプルにトーストのような一時表示でよい

```html
<div class="toast hidden" id="errorToast">
  <p id="errorMessage"></p>
</div>
```

```javascript
function showError(message) {
  const toast = document.getElementById("errorToast");
  document.getElementById("errorMessage").textContent = message;
  toast.classList.remove("hidden");
  setTimeout(() => toast.classList.add("hidden"), 3000);
}
```

---

## 10. CSS設計

### 10.1 方針

- `shared.css` の変数・コンポーネントを最大限活用
- `:root` の再定義はしない
- クイズ固有の色（正解緑・不正解赤）のみローカル変数として定義
- モバイルファースト
- kenmindoの既存パターンを参考にする（progress-bar, choices, result-score等）

### 10.2 ローカルCSS変数

```css
/* style.css 冒頭 */
:root {
  --quiz-correct: #2D8A4E;
  --quiz-correct-bg: #E8F5ED;
  --quiz-wrong: #D94040;
  --quiz-wrong-bg: #FDECEC;
}
```

### 10.3 コンポーネントスタイル指針

**モードカード (.mode-card)**
- 白背景、1pxボーダー、border-radius 6px
- ホバーでボーダーがオレンジに
- kenmindoの選択肢ボタンと同系統のスタイル
- flex方向: column、中央揃え
- パディング: 1.5rem
- 3枚縦並び（モバイル）、横並びも可（640px以上なら3列grid）

**ジャンルカード (.genre-card)**
- 白背景カード
- アイコン大きめ（2rem）
- ジャンル名太字
- 問題数は小さめグレー

**難易度カード (.difficulty-card)**
- 横長カード、全幅
- 左にラベル（太字）と問題数、下に説明文
- kenmindoの選択肢ボタンと近い見た目

**選択肢ボタン (.choice-btn)**
- kenmindoの `.choices button` と同じスタイルを踏襲
- 全幅、左揃え、白背景、ボーダー、ホバーでオレンジ

**入力エリア (.input-field)**
- 全幅テキスト入力
- ボーダー: 1px solid var(--wa-gray-light)
- フォーカス: ボーダーがオレンジに
- border-radius: 6px
- padding: 0.8rem 1rem

**正解/不正解アイコン (.result-icon)**
- 正解: ○ を `--quiz-correct` で3rem
- 不正解: × を `--quiz-wrong` で3rem
- フェードインアニメーション

**解説ボックス (.explanation-box)**
- 背景: `var(--wa-orange-pale)`
- padding: 1.25rem
- border-radius: 6px
- 解説タイトルは太字小さめ

**結果スコア (.result-score-display)**
- kenmindoの `.result-score` を参考に大きめ数字
- オレンジ色
- `{score} / {total}` 形式

**ランキングテーブル (.ranking-table)**
- シンプルなテーブル
- 奇数行にうっすら背景色
- 1位〜3位は順位に色付け（金銀銅的な）

**戻るボタン (.back-btn)**
- テキストリンク風、左揃え
- 矢印 + テキスト
- 色: `var(--wa-gray)`、ホバーで `var(--wa-ink)`

**セカンダリボタン (.btn-secondary)**
- 白背景、オレンジボーダー、オレンジテキスト
- ホバーでオレンジ背景、白テキスト

**シェアボタン (.share-btn)**
- 小さめのボタン
- X用: 黒背景、白テキスト

**プログレスバー**
- kenmindoと同じスタイル（.progress-bar, .progress-fill）

### 10.4 レスポンシブ

```css
/* ベース: モバイル */

@media (min-width: 640px) {
  /* mode-cards: 3列grid */
  /* genre-grid: 3列grid */
  /* result-score: フォントサイズ拡大 */
}
```

---

## 11. 画面遷移の詳細フロー（JavaScript）

### 11.1 モード選択 → 開始

```javascript
// mode-cardクリック時
async function handleModeSelect(mode) {
  state.mode = mode;

  if (mode === "genre") {
    await renderGenreScreen();
    showScreen("screen-genre");
  } else if (mode === "tour") {
    renderDifficultyScreen(null); // genre=null
    showScreen("screen-difficulty");
  } else if (mode === "endless") {
    await startAndShowQuestion("endless", null, null);
  }
}
```

### 11.2 セッション開始 → 出題

```javascript
async function startAndShowQuestion(mode, genre, difficulty) {
  try {
    const res = await startQuiz(mode, genre, difficulty);
    state.sessionId = res.session_id;
    state.totalQuestions = res.total_questions;
    await loadAndShowQuestion();
  } catch (e) {
    showError(e.message);
  }
}

async function loadAndShowQuestion() {
  try {
    const q = await fetchQuestion(state.sessionId);
    state.currentQuestion = q;
    renderQuestion(q);
    showScreen("screen-question");
  } catch (e) {
    showError(e.message);
  }
}
```

### 11.3 回答 → 正解表示 → 次の問題 or 結果

```javascript
async function handleAnswer(answer) {
  try {
    disableAllInputs();
    const res = await submitAnswer(
      state.sessionId,
      state.currentQuestion.question_id,
      answer
    );
    state.lastAnswer = res;
    renderAnswer(res);
    showScreen("screen-answer");
  } catch (e) {
    showError(e.message);
    enableAllInputs();
  }
}

function handleNextQuestion() {
  if (state.lastAnswer.is_finished) {
    showResultScreen();
  } else {
    loadAndShowQuestion();
  }
}

async function showResultScreen() {
  try {
    const res = await fetchResult(state.sessionId);
    state.result = res;
    renderResult(res);
    showScreen("screen-result");
  } catch (e) {
    showError(e.message);
  }
}
```

---

## 12. シェア機能

結果画面で X シェアボタンを設置。

```javascript
function updateShareButton(shareText) {
  const url = `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}`;
  document.getElementById("shareXBtn").href = url;
}
```

share_text は `GET /api/quiz/result` のレスポンスに含まれる。フロント側では生成しない。

---

## 13. ランキング登録（エンドレスモード結果画面内）

```javascript
async function handleRegisterRanking() {
  const nickname = document.getElementById("nicknameInput").value.trim();
  if (!nickname) {
    showError("ニックネームを入力してください");
    return;
  }
  try {
    const res = await registerRanking(state.sessionId, nickname);
    // 登録成功表示
    document.getElementById("rankingResult").textContent =
      `登録しました！ あなたは ${res.total_entries}人中 ${res.rank}位です`;
    document.getElementById("rankingResult").classList.remove("hidden");
    document.getElementById("registerRankingBtn").disabled = true;
    document.getElementById("nicknameInput").disabled = true;
  } catch (e) {
    showError(e.message);
  }
}
```

---

## 14. OGPタグ

`<head>` 内に設定済み（セクション2参照）。動的OGP（スコア入り画像等）は初期実装では行わない。

---

## 15. 実装の優先順位

1. **HTML骨格** — 全7画面のsection構造
2. **CSS** — 全コンポーネントのスタイル
3. **JS: 画面遷移・状態管理** — showScreen, state管理
4. **JS: API通信層** — apiFetch, 各API関数
5. **JS: トップ画面 → ジャンル選択 → 難易度選択** — モード選択フロー
6. **JS: 出題 → 回答 → 正解表示のループ** — クイズの本体
7. **JS: 結果画面** — スコア表示、回答一覧、シェア
8. **JS: エンドレスモード固有** — game_over処理、ランキング登録
9. **JS: ランキング画面** — 一覧表示、ページング
10. **エラーハンドリング・細部の仕上げ**

---

## 16. 注意事項

- `shared.css` は既に `<link>` で読み込まれているので、`.hidden`, `.btn-primary`, `.site-header`, `.subtitle`, `.progress-bar`, `.progress-fill` 等はそのまま使える
- `onReady()` は `nav.js` から提供される。`DOMContentLoaded` は自分で書かない
- パーシャルマーカー（`<!-- PARTIAL:nav -->` 等）はビルド時に展開されるので、そのまま記述しておく
- APIのベースURLは `/api/quiz` 固定。localhost 用の分岐は不要（ローカル開発時は `python -m http.server` ではなく、フロントもuvicorn経由 or nginx経由で配信する想定。もしくはCORS設定を追加）
- 画像問題の `image_url` はnginx経由で配信される（例: `/quiz/images/q042.jpg`）。FastAPIは経由しない
