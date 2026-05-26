# 和歌山クイズ バックエンド技術仕様書


---

## 1. プロジェクト構成

既存の wakayama.ninja リポジトリにバックエンドを同居させる。

```
wakayama.ninja/
├── apps/                    # 既存の静的サイト群（変更しない）
│   ├── top/
│   ├── quiz/                # クイズのフロントエンド（Phase 2で実装）
│   │   ├── index.html
│   │   ├── style.css
│   │   ├── script.js
│   │   └── images/          # クイズ用画像（nginx経由で配信）
│   └── ...
├── shared/                  # 共通アセット（変更しない）
├── _partials/               # パーシャル（変更しない）
├── tools/                   # ビルドツール（変更しない）
├── api/                     # ★ FastAPIバックエンド（新規）
│   ├── main.py              # FastAPIアプリケーション本体
│   ├── config.py            # 設定値
│   ├── database.py          # DB接続・初期化
│   ├── requirements.txt     # Python依存パッケージ
│   ├── routers/
│   │   ├── __init__.py
│   │   └── quiz.py          # /api/quiz/* 全エンドポイント
│   ├── schemas/
│   │   ├── __init__.py
│   │   └── quiz.py          # Pydantic リクエスト/レスポンスモデル
│   ├── services/
│   │   ├── __init__.py
│   │   └── quiz.py          # ビジネスロジック（出題・採点・セッション管理）
│   └── seed/
│       ├── seed.py          # 問題データ投入スクリプト
│       └── sample.json      # サンプル問題データ
└── data/                    # ★ ランタイムデータ（新規、gitignore対象）
    └── quiz.db              # SQLiteデータベースファイル
```

### 補足

- `data/` ディレクトリはランタイムで生成。`.gitignore` に追加する
- `apps/quiz/images/` の画像はnginxが直接配信する（FastAPIを経由しない）
- `api/` 配下のPythonコードはrsync対象外。デプロイ時は別途VPSに配置

---

## 2. 技術スタック

| 項目 | 選定 | 備考 |
|------|------|------|
| フレームワーク | FastAPI | |
| Python | 3.12+ | VPS上のバージョンに合わせる |
| DB | SQLite | `data/quiz.db` に配置 |
| ORM | SQLAlchemy 2.0 (sync) | sync engineを使用。エンドポイントは `def`（`async def`ではない）で定義し、FastAPIが自動でスレッドプールで実行 |
| バリデーション | Pydantic v2 | FastAPI組み込み |
| サーバー | uvicorn | systemdでデーモン化 |
| リバースプロキシ | nginx | `/api/quiz/*` のみuvicornに転送 |

### requirements.txt

```
fastapi>=0.115.0
uvicorn[standard]>=0.30.0
sqlalchemy>=2.0.0
pydantic>=2.0.0
```

---

## 3. データベース設計

### 3.1 questions（問題マスタ）

```sql
CREATE TABLE questions (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    genre       TEXT    NOT NULL,  -- 'geography','history','gourmet','dialect','tourism','people','nature','culture','mikan','wadai'
    difficulty  TEXT    NOT NULL,  -- 'easy','normal','hard','expert'
    type        TEXT    NOT NULL,  -- 'choice','input'
    text        TEXT    NOT NULL,  -- 問題文
    image_path  TEXT,              -- 画像パス（例: '/quiz/images/q042.jpg'）、nullなら文字のみ
    choices     TEXT,              -- JSON配列（choice型のみ）例: '["和歌山市","田辺市","海南市","新宮市"]'
    answer      TEXT    NOT NULL,  -- 正解テキスト（choice型: 正解の選択肢テキスト、input型: 主回答）
    accepted    TEXT,              -- JSON配列（input型の許容回答）例: '["はしもと","ハシモト"]' nullならanswerのみ
    input_hint  TEXT,              -- input型の入力ヒント（例: 'ひらがなで答えてください'）、choice型はnull
    explanation TEXT    NOT NULL,  -- 解説文
    source      TEXT,              -- 出典・補足（nullable）
    created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_questions_genre_difficulty ON questions(genre, difficulty);
```

#### バリデーションルール（アプリ層で保証）
- `type = 'choice'` の場合: `choices` は要素数4のJSON配列であること。`answer` は `choices` の要素のいずれかと一致すること
- `type = 'input'` の場合: `choices` は null。`accepted` は null または1個以上のJSON配列
- `genre` は定義済みジャンルキーのいずれか
- `difficulty` は `easy`, `normal`, `hard`, `expert` のいずれか

### 3.2 sessions（クイズセッション）

```sql
CREATE TABLE sessions (
    id              TEXT    PRIMARY KEY,  -- UUID v4
    mode            TEXT    NOT NULL,     -- 'genre','tour','endless'
    genre           TEXT,                 -- genre モードのみ、それ以外はnull
    difficulty      TEXT,                 -- endless はnull
    question_ids    TEXT    NOT NULL,     -- JSON配列: 出題順の問題IDリスト
    current_index   INTEGER NOT NULL DEFAULT 0,  -- 次に出す問題のインデックス
    score           INTEGER NOT NULL DEFAULT 0,
    status          TEXT    NOT NULL DEFAULT 'active',  -- 'active','finished'
    started_at      TEXT    NOT NULL DEFAULT (datetime('now')),
    finished_at     TEXT
);
```

#### セッションの状態遷移
- 作成時: `status = 'active'`, `current_index = 0`, `score = 0`
- 問題回答ごと: `current_index` を+1、正解なら `score` を+1
- 終了条件:
  - ジャンル別/ツアー: `current_index` が `question_ids` の長さに達した
  - エンドレス: 不正解が発生した
  - いずれの場合も `status = 'finished'`, `finished_at` を記録

### 3.3 session_answers（セッション内回答記録）

```sql
CREATE TABLE session_answers (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id   TEXT    NOT NULL REFERENCES sessions(id),
    question_id  INTEGER NOT NULL REFERENCES questions(id),
    user_answer  TEXT    NOT NULL,  -- ユーザーが送信した回答テキスト
    is_correct   INTEGER NOT NULL,  -- 0 or 1
    answered_at  TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_session_answers_session ON session_answers(session_id);
```

### 3.4 rankings（エンドレスランキング）

```sql
CREATE TABLE rankings (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    nickname  TEXT    NOT NULL,
    score     INTEGER NOT NULL,  -- 連続正解数
    played_at TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_rankings_score ON rankings(score DESC);
```

---

## 4. API仕様

ベースパス: `/api/quiz`

全レスポンスは `Content-Type: application/json`。エラー時は FastAPI標準の `{"detail": "..."}` 形式。

---

### 4.1 GET /api/quiz/genres

ジャンル一覧と各ジャンル×難易度の問題数を返す。フロントのジャンル選択画面で使用。

#### レスポンス 200

```json
{
  "genres": [
    {
      "key": "geography",
      "name": "地理",
      "icon": "🗺️",
      "question_counts": {
        "easy": 10,
        "normal": 10,
        "hard": 8,
        "expert": 5
      },
      "total": 33
    }
  ]
}
```

#### 実装メモ
- ジャンルのメタ情報（name, icon）はコード内に定数として定義
- `question_counts` は `SELECT genre, difficulty, COUNT(*) FROM questions GROUP BY genre, difficulty` で取得

ジャンル定数:

```python
GENRES = {
    "geography": {"name": "地理",         "icon": "🗺️"},
    "history":   {"name": "歴史",         "icon": "📜"},
    "gourmet":   {"name": "グルメ・特産品", "icon": "🍊"},
    "dialect":   {"name": "方言",         "icon": "💬"},
    "tourism":   {"name": "観光地",       "icon": "⛩️"},
    "people":    {"name": "人物",         "icon": "👤"},
    "nature":    {"name": "自然・動植物",  "icon": "🌿"},
    "culture":   {"name": "文化・祭り",    "icon": "🎭"},
    "mikan":     {"name": "みかん",       "icon": "🍊"},
    "wadai":     {"name": "和歌山大学",    "icon": "🎓"},
}
```

---

### 4.2 POST /api/quiz/start

セッションを開始し、出題セットを決定する。

#### リクエスト

```json
{
  "mode": "genre",
  "genre": "geography",
  "difficulty": "normal"
}
```

| フィールド | 型 | 必須 | 説明 |
|-----------|-----|------|------|
| mode | string | yes | `"genre"`, `"tour"`, `"endless"` のいずれか |
| genre | string | mode=genre時のみ | ジャンルキー |
| difficulty | string | mode=genre,tour時 | `"easy"`, `"normal"`, `"hard"`, `"expert"` |

#### バリデーション
- `mode=genre` の場合: `genre` と `difficulty` が必須
- `mode=tour` の場合: `difficulty` が必須、`genre` は無視
- `mode=endless` の場合: `genre`, `difficulty` は無視

#### 出題ロジック

**ジャンル別モード:**
1. `questions` テーブルから `genre` と `difficulty` で絞り込み
2. ランダムに最大10問を選択
3. 該当問題が10問未満の場合はある分だけ出題

**和歌山ツアーモード:**
1. 指定 `difficulty` の全問題を取得
2. ジャンルごとに均等配分を試みる（10問 ÷ ジャンル数 = 各ジャンルから1問ずつ取り、余りはランダム）
3. 問題が少ないジャンルがある場合は他ジャンルで補填
4. 順番はシャッフル

**エンドレスモード:**
1. 全問題をランダム順に並べる
2. `question_ids` に全問題IDをシャッフル順で格納
3. 1ミスで終了

#### レスポンス 200

```json
{
  "session_id": "550e8400-e29b-41d4-a716-446655440000",
  "total_questions": 10,
  "mode": "genre",
  "genre": "geography",
  "genre_name": "地理",
  "difficulty": "normal"
}
```

- エンドレスの場合: `total_questions` は `null`、`genre` と `genre_name` は `null`、`difficulty` は `null`

#### エラー
- 400: バリデーション失敗（不正なmode/genre/difficulty）
- 404: 該当する問題が0件

---

### 4.3 GET /api/quiz/question

セッション内の次の問題を取得する。

#### クエリパラメータ

| パラメータ | 型 | 必須 | 説明 |
|-----------|-----|------|------|
| session_id | string | yes | セッションID |

#### レスポンス 200

```json
{
  "question_number": 3,
  "total_questions": 10,
  "question_id": 42,
  "text": "和歌山県の県庁所在地はどこ？",
  "type": "choice",
  "choices": ["海南市", "和歌山市", "新宮市", "田辺市"],
  "image_url": null,
  "input_hint": null
}
```

| フィールド | 型 | 説明 |
|-----------|-----|------|
| question_number | int | 現在の問題番号（1始まり） |
| total_questions | int/null | 総問題数（エンドレスはnull） |
| question_id | int | 問題ID（回答送信時に使用） |
| text | string | 問題文 |
| type | string | `"choice"` or `"input"` |
| choices | array/null | 選択肢（シャッフル済み）。input型はnull |
| image_url | string/null | 画像URL。画像なしはnull |
| input_hint | string/null | 入力ヒント。choice型はnull |

#### 実装メモ
- **choice型の選択肢は必ずシャッフルして返す**（正解が常に同じ位置にならないように）
- `image_url` は `image_path` の値をそのまま返す（nginx経由で `/quiz/images/xxx.jpg` として配信）
- **正解データ（answer, accepted, explanation）は絶対にレスポンスに含めない**

#### エラー
- 404: セッションが存在しない
- 400: セッションが既に終了している
- 400: 全問回答済み（結果画面へ誘導）

---

### 4.4 POST /api/quiz/answer

回答を送信し、正誤判定を受け取る。

#### リクエスト

```json
{
  "session_id": "550e8400-e29b-41d4-a716-446655440000",
  "question_id": 42,
  "answer": "和歌山市"
}
```

| フィールド | 型 | 必須 | 説明 |
|-----------|-----|------|------|
| session_id | string | yes | セッションID |
| question_id | int | yes | 問題ID（GET /question で取得したもの） |
| answer | string | yes | 回答テキスト（choice: 選んだ選択肢テキスト、input: 入力テキスト） |

#### 正誤判定ロジック

**choice型:**
- `answer` がDBの `answer` フィールドと完全一致するかチェック
- 大文字小文字は区別しない（念のため `.strip()` も適用）

**input型:**
1. ユーザー入力を正規化: `strip()` → 全角英数を半角に変換 → 全角カナを半角カナに変換はしない
2. DBの `answer` と比較
3. 一致しない場合、`accepted` のJSON配列内の各候補とも比較
4. いずれかに一致すれば正解

#### レスポンス 200

```json
{
  "correct": true,
  "correct_answer": "和歌山市",
  "explanation": "和歌山県の県庁所在地は和歌山市。紀の川河口部の三角州上に発展した城下町が起源。",
  "source": null,
  "score": 3,
  "total_answered": 3,
  "is_finished": false,
  "game_over": false
}
```

| フィールド | 型 | 説明 |
|-----------|-----|------|
| correct | bool | 正解かどうか |
| correct_answer | string | 正解テキスト |
| explanation | string | 解説文 |
| source | string/null | 出典 |
| score | int | 現在の正解数 |
| total_answered | int | 回答済み問題数 |
| is_finished | bool | セッション終了かどうか |
| game_over | bool | エンドレスで不正解による終了か |

#### is_finished の判定
- ジャンル別/ツアー: `total_answered == total_questions` のとき `true`
- エンドレス: 不正解時に `true`（`game_over` も `true`）
- 途中離脱: クライアント側で結果画面に遷移すれば済む（サーバー側では `is_finished` は問題消化 or 不正解でのみ `true` にする）

#### セッション更新
1. `session_answers` に回答を記録
2. `sessions.current_index` を +1
3. 正解なら `sessions.score` を +1
4. 終了条件を満たしたら `sessions.status = 'finished'`, `sessions.finished_at` を記録

#### エラー
- 404: セッションまたは問題が存在しない
- 400: セッション終了済み
- 400: question_id が現在のセッションの出題対象でない
- 400: 同じ問題への二重回答

---

### 4.5 GET /api/quiz/result

セッションの最終結果を取得する。途中離脱の場合も呼び出し可能（その時点までの結果を返す）。

#### クエリパラメータ

| パラメータ | 型 | 必須 |
|-----------|-----|------|
| session_id | string | yes |

#### レスポンス 200

```json
{
  "mode": "genre",
  "genre": "geography",
  "genre_name": "地理",
  "difficulty": "normal",
  "score": 8,
  "total_questions": 10,
  "total_answered": 10,
  "answers": [
    {
      "question_id": 42,
      "question_text": "和歌山県の県庁所在地はどこ？",
      "user_answer": "和歌山市",
      "correct_answer": "和歌山市",
      "correct": true,
      "explanation": "和歌山県の県庁所在地は和歌山市。..."
    }
  ],
  "share_text": "和歌山クイズ【地理・中級】8/10問正解！ #wakayamaninja https://wakayama.ninja/quiz"
}
```

#### share_text の生成ルール

- ジャンル別: `和歌山クイズ【{ジャンル名}・{難易度}】{score}/{total}問正解！ #wakayamaninja https://wakayama.ninja/quiz`
- ツアー: `和歌山クイズ【和歌山ツアー・{難易度}】{score}/{total}問正解！ #wakayamaninja https://wakayama.ninja/quiz`
- エンドレス: `和歌山クイズ エンドレスモード {score}問連続正解！ #wakayamaninja https://wakayama.ninja/quiz`

難易度の表示名: easy→初級, normal→中級, hard→上級, expert→超上級

---

### 4.6 POST /api/quiz/ranking

エンドレスモードのスコアをランキングに登録する。

#### リクエスト

```json
{
  "session_id": "550e8400-e29b-41d4-a716-446655440000",
  "nickname": "わかやまん"
}
```

| フィールド | 型 | 制約 |
|-----------|-----|------|
| session_id | string | 終了済みエンドレスセッションのID |
| nickname | string | 1〜20文字。空白のみ不可 |

#### バリデーション
- セッションが存在し、`mode = 'endless'`、`status = 'finished'` であること
- 同一セッションから2回以上登録できないこと（session_idで重複チェック → rankingsテーブルに `session_id` カラム追加が必要）

※ rankingsテーブルに `session_id TEXT` カラムを追加:

```sql
CREATE TABLE rankings (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT    NOT NULL UNIQUE REFERENCES sessions(id),
    nickname   TEXT    NOT NULL,
    score      INTEGER NOT NULL,
    played_at  TEXT    NOT NULL DEFAULT (datetime('now'))
);
```

#### レスポンス 200

```json
{
  "registered": true,
  "rank": 3,
  "score": 47,
  "total_entries": 156
}
```

#### エラー
- 404: セッションが存在しない
- 400: エンドレスモードでない、または未終了
- 409: 同一セッションから既に登録済み

---

### 4.7 GET /api/quiz/ranking

ランキング一覧を取得する。

#### クエリパラメータ

| パラメータ | 型 | デフォルト | 説明 |
|-----------|-----|-----------|------|
| limit | int | 20 | 取得件数（最大50） |
| offset | int | 0 | オフセット |

#### レスポンス 200

```json
{
  "rankings": [
    {
      "rank": 1,
      "nickname": "みかん王",
      "score": 89,
      "played_at": "2026-04-20T15:30:00"
    }
  ],
  "total_entries": 156,
  "limit": 20,
  "offset": 0
}
```

---

## 5. Pydanticスキーマ定義

```python
# api/schemas/quiz.py

from pydantic import BaseModel, Field
from typing import Optional
from enum import Enum

class Mode(str, Enum):
    GENRE = "genre"
    TOUR = "tour"
    ENDLESS = "endless"

class Difficulty(str, Enum):
    EASY = "easy"
    NORMAL = "normal"
    HARD = "hard"
    EXPERT = "expert"

class Genre(str, Enum):
    GEOGRAPHY = "geography"
    HISTORY = "history"
    GOURMET = "gourmet"
    DIALECT = "dialect"
    TOURISM = "tourism"
    PEOPLE = "people"
    NATURE = "nature"
    CULTURE = "culture"
    MIKAN = "mikan"
    WADAI = "wadai"

class QuestionType(str, Enum):
    CHOICE = "choice"
    INPUT = "input"


# --- リクエスト ---

class StartRequest(BaseModel):
    mode: Mode
    genre: Optional[Genre] = None
    difficulty: Optional[Difficulty] = None

class AnswerRequest(BaseModel):
    session_id: str
    question_id: int
    answer: str = Field(min_length=1, max_length=200)

class RankingRegisterRequest(BaseModel):
    session_id: str
    nickname: str = Field(min_length=1, max_length=20)


# --- レスポンス ---

class GenreInfo(BaseModel):
    key: str
    name: str
    icon: str
    question_counts: dict[str, int]  # {"easy": 10, "normal": 8, ...}
    total: int

class GenresResponse(BaseModel):
    genres: list[GenreInfo]

class StartResponse(BaseModel):
    session_id: str
    total_questions: Optional[int]
    mode: str
    genre: Optional[str]
    genre_name: Optional[str]
    difficulty: Optional[str]

class QuestionResponse(BaseModel):
    question_number: int
    total_questions: Optional[int]
    question_id: int
    text: str
    type: QuestionType
    choices: Optional[list[str]]
    image_url: Optional[str]
    input_hint: Optional[str]

class AnswerResponse(BaseModel):
    correct: bool
    correct_answer: str
    explanation: str
    source: Optional[str]
    score: int
    total_answered: int
    is_finished: bool
    game_over: bool

class AnswerDetail(BaseModel):
    question_id: int
    question_text: str
    user_answer: str
    correct_answer: str
    correct: bool
    explanation: str

class ResultResponse(BaseModel):
    mode: str
    genre: Optional[str]
    genre_name: Optional[str]
    difficulty: Optional[str]
    score: int
    total_questions: Optional[int]
    total_answered: int
    answers: list[AnswerDetail]
    share_text: str

class RankingEntry(BaseModel):
    rank: int
    nickname: str
    score: int
    played_at: str

class RankingRegisterResponse(BaseModel):
    registered: bool
    rank: int
    score: int
    total_entries: int

class RankingListResponse(BaseModel):
    rankings: list[RankingEntry]
    total_entries: int
    limit: int
    offset: int
```

---

## 6. サービス層の主要ロジック

### 6.1 出題セット生成

```python
# api/services/quiz.py（概要）

def create_question_set(db, mode, genre, difficulty):
    """モードに応じた問題IDリストを生成"""

    if mode == "genre":
        # 指定ジャンル×難易度から最大10問をランダム選択
        rows = db.execute(
            "SELECT id FROM questions WHERE genre = ? AND difficulty = ? ORDER BY RANDOM() LIMIT 10",
            (genre, difficulty)
        ).fetchall()
        return [r[0] for r in rows]

    elif mode == "tour":
        # 全ジャンルから均等に抽出（指定難易度）
        genre_keys = list(GENRES.keys())
        per_genre = 10 // len(genre_keys)  # 1
        remainder = 10 % len(genre_keys)    # 0
        ids = []
        for g in genre_keys:
            count = per_genre + (1 if remainder > 0 else 0)
            remainder -= 1 if remainder > 0 else 0
            rows = db.execute(
                "SELECT id FROM questions WHERE genre = ? AND difficulty = ? ORDER BY RANDOM() LIMIT ?",
                (g, difficulty, count)
            ).fetchall()
            ids.extend(r[0] for r in rows)
        random.shuffle(ids)
        # 10問に満たない場合: 他ジャンルからランダム補填
        if len(ids) < 10:
            exclude = set(ids)
            fill = db.execute(
                "SELECT id FROM questions WHERE difficulty = ? AND id NOT IN ({}) ORDER BY RANDOM() LIMIT ?".format(
                    ",".join("?" * len(exclude))
                ),
                (difficulty, *exclude, 10 - len(ids))
            ).fetchall()
            ids.extend(r[0] for r in fill)
            random.shuffle(ids)
        return ids[:10]

    elif mode == "endless":
        # 全問題をシャッフル
        rows = db.execute(
            "SELECT id FROM questions ORDER BY RANDOM()"
        ).fetchall()
        return [r[0] for r in rows]
```

### 6.2 回答の正規化（input型）

```python
import unicodedata

def normalize_answer(text: str) -> str:
    """回答テキストの正規化"""
    text = text.strip()
    # 全角英数→半角英数（NFKC正規化）
    text = unicodedata.normalize("NFKC", text)
    # 小文字化（英字の場合）
    text = text.lower()
    return text

def check_input_answer(user_answer: str, correct: str, accepted: list[str] | None) -> bool:
    """input型の正誤判定"""
    normalized = normalize_answer(user_answer)
    candidates = [correct] + (accepted or [])
    return any(normalize_answer(c) == normalized for c in candidates)
```

---

## 7. サンプル問題データ形式

問題投入は JSONファイル → seed.py で DB に流し込む方式。

```json
[
  {
    "genre": "geography",
    "difficulty": "easy",
    "type": "choice",
    "text": "和歌山県の県庁所在地はどこ？",
    "image_path": null,
    "choices": ["和歌山市", "田辺市", "海南市", "新宮市"],
    "answer": "和歌山市",
    "accepted": null,
    "input_hint": null,
    "explanation": "和歌山県の県庁所在地は和歌山市。紀の川河口部に位置し、徳川御三家の一つ紀州藩の城下町として発展した。",
    "source": null
  },
  {
    "genre": "dialect",
    "difficulty": "normal",
    "type": "input",
    "text": "和歌山弁で「ものすごく」を意味する言葉は？ひらがなで答えてください。",
    "image_path": null,
    "choices": null,
    "answer": "やにこい",
    "accepted": ["やにこー"],
    "input_hint": "ひらがなで答えてください",
    "explanation": "「やにこい」は和歌山弁で「ものすごく」「とても」を意味する表現。",
    "source": null
  }
]
```

seed.py は `python api/seed/seed.py path/to/questions.json` で実行し、JSONを読んで `questions` テーブルに INSERT する。重複チェック（同一text+genreの組み合わせ）を入れ、冪等に実行可能にする。

---

## 8. nginx設定（追加分）

既存の設定に以下を追加:

```nginx
# FastAPI リバースプロキシ
location /api/quiz/ {
    proxy_pass http://127.0.0.1:8000/api/quiz/;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
}
```

既存の `location /` ブロック（静的ファイル配信）はそのまま。`/api/quiz/` が先にマッチするので競合しない。

---

## 9. systemd ユニットファイル

```ini
# /etc/systemd/system/wakayama-quiz.service
[Unit]
Description=Wakayama Quiz API (FastAPI)
After=network.target

[Service]
Type=simple
User=www-data
WorkingDirectory=/opt/wakayama-quiz/api
ExecStart=/opt/wakayama-quiz/venv/bin/uvicorn main:app --host 127.0.0.1 --port 8000
Restart=always
RestartSec=5
Environment=QUIZ_DB_PATH=/opt/wakayama-quiz/data/quiz.db

[Install]
WantedBy=multi-user.target
```

デプロイ先パス（VPS上）:
- APIコード: `/opt/wakayama-quiz/api/`
- venv: `/opt/wakayama-quiz/venv/`
- DB: `/opt/wakayama-quiz/data/quiz.db`
- フロント: `/var/www/html/quiz/`（既存rsyncルートに乗る）

---

## 10. セッション管理の注意事項

- セッションに有効期限は設けない（初期実装）。将来的にはクリーンアップジョブで古いセッションを削除
- セッションIDは UUID v4 で十分な衝突耐性がある
- レート制限は初期実装では省略。問題になったらnginxの `limit_req` で対応
- 同一セッションに対する並列リクエストは考慮しない（1ユーザー1セッションの想定）

---

## 11. 実装の優先順位

Codexへの指示としては以下の順序で実装:

1. **プロジェクト構成** — ディレクトリ作成、requirements.txt、config.py
2. **DB初期化** — database.py、テーブル作成
3. **Pydanticスキーマ** — schemas/quiz.py
4. **サービス層** — services/quiz.py（出題ロジック、正誤判定）
5. **APIエンドポイント** — routers/quiz.py（全7エンドポイント）
6. **メインアプリ** — main.py（FastAPIアプリ、ルーター登録）
7. **シードスクリプト** — seed/seed.py + seed/sample.json（テスト用サンプル問題）
8. **テスト** — 基本的な動作確認用テスト
