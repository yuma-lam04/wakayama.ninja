# 資格単語帳 アプリ


---

## 1. 概要

資格勉強用の単語帳Webアプリ。復習予定の管理と、生成AIによるカード自動生成機能を持つ。

- **URL**: `/flashcards`
- **配置**: `apps/flashcards/`（index.html / style.css / script.js）
- **データ保存**: `localStorage`（ブラウザ内、サーバー通信なし）
- **認証**: なし
- **ナビ/フッター掲載**: 公開済み。`sites.json`、`_partials/nav.html`、`_partials/footer.html` に登録されている。

---

## 2. ファイル構成

```
apps/flashcards/
├── index.html      # SPA（全画面をsectionで持つ）
├── style.css       # アプリ専用スタイル
└── script.js       # 画面遷移・localStorage管理・学習記録・AI連携
```

wakayama.ninja の標準3ファイル構成に従う。フレームワークは使わない。

---

## 3. 画面構成とビュー管理

ハッシュルーティングではなく、`data-view` と `data-view-panel` 属性を用いた独自の実装でタブ切り替えを行う。

| タブ | 画面 | 内容 |
|------|------|------|
| `home` | ホーム | デッキ概要、今日の復習件数、学習記録のヒートマップ表示 |
| `review` | 復習 | カード表示→めくり→正誤の2段階評価 |
| `manage` | カード管理 | カードの追加・編集・削除、検索、絞り込み |
| `generate` | AI生成 | 自由指示または変換モードでカードを一括生成→プレビュー→追加 |
| `settings` | 設定 | APIプロバイダ選択・キー入力、データエクスポート・インポート |

---

## 4. データ設計

データはすべて `localStorage` に保存される。

### ストレージキー

- `wakayamaFlashcards.cards.v1`: カードデータ配列
- `wakayamaFlashcards.activity.v1`: 学習記録オブジェクト
- `wakayamaFlashcards.aiSettings.v2`: AIプロバイダ・キー・モデルの設定

### カードスキーマ (`wakayamaFlashcards.cards.v1`)

IndexedDB やリレーショナル構造は用いず、各カードが `qualification` と `category` を直接持つフラットな構造を採用。

```javascript
{
  id: "card-uuid...",             // 一意のID
  front: "用語（表面）",
  back: "意味・説明（裏面）",
  qualification: "基本情報技術者",   // 資格名（デッキ相当）
  category: "ネットワーク",         // カテゴリ
  // --- スケジューリング ---
  correctCount: 0,                // 連続正解回数
  difficultyScore: 2.5,           // 難易度スコア
  nextReviewDate: "2026-05-01T00:00:00.000Z",  // 次回復習日
  // --- メタデータ ---
  createdAt: "2026-05-01T12:00:00.000Z",
  updatedAt: "2026-05-01T12:00:00.000Z"
}
```

### 学習記録 (`wakayamaFlashcards.activity.v1`)

日別の復習枚数、正解・不正解数を記録し、GitHubのコントリビューショングラフのようなヒートマップをホーム画面に表示する。

```javascript
{
  "2026-05-01": { reviewed: 23, correct: 20, wrong: 3 },
  "2026-05-02": { reviewed: 15, correct: 10, wrong: 5 }
}
```

---

## 5. 復習アルゴリズム

4段階評価（SM-2）ではなく、シンプルで直感的な**正解/不正解の2択アルゴリズム**を採用。

### 評価ボタン
- **正解**: `correctCount` をインクリメント、`difficultyScore` を減少させ、次の復習間隔を延ばす
- **不正解**: `correctCount` を0にリセット、`difficultyScore` を増加させ、翌日再復習

### 間隔計算ロジック
- 基本間隔: `[1, 3, 7, 14, 30, 60]` 日の配列から `correctCount` に応じて選択
- 難易度ペナルティ: `1 - ((difficultyScore - 2.5) * 0.12)`
- 次の復習間隔: `base * difficultyPenalty` (最低1日)

---

## 6. AI生成機能

ユーザーが自身のAPIキーを入力してブラウザから直接AIにカードを作らせる（BYOK方式）。
Anthropic (Claude), Google (Gemini), OpenAI の3つのプロバイダに対応している。

### 生成モード

1. **自由指示**: 「基本情報技術者のネットワーク分野で10個作って」
2. **変換**: コピペしたメモや単語リストから意味を調べてカード化する

### 構造化出力（JSON Schema）

各プロバイダの推奨する構造化出力機能（Tool calling や JSON Schema モード）を利用し、以下のスキーマで堅牢に配列を抽出する。

- `front`: 単語または短い問い
- `back`: 覚えるべき意味（1文・80字以内）
- `qualification`: 指定された資格名
- `category`: 最も適切なカテゴリ

---

## 7. 設定とデータ管理

- **AI設定**: APIキーはプロバイダごとに保存。`localStorage` への保存をオプトアウトするチェックボックスあり。
- **データ管理**: JSON形式のエクスポート・インポート、全データ削除機能を実装。インポートは既存データとマージされる。

---

## 8. sites.json 定義

```json
{
  "key": "flashcards",
  "title": "資格単語帳",
  "icon": "📚",
  "description": "資格勉強用の単語帳。復習スケジュールの管理とAIによるカード自動生成に対応。",
  "url": "/flashcards",
  "category": "tool",
  "tags": ["単語帳", "資格", "勉強", "暗記"],
  "added": "2026-05-15",
  "wip": false
}
```
