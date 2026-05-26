# 和歌山クイズ 問題追加ガイド

和歌山クイズの問題をまとめて追加するときの作業手順と、`seed.py` で読めるテンプレートの使い方をまとめたドキュメント。

## 置き場所

- テンプレート: `api/seed/templates/questions.template.jsonc`
- 追加用バッチ置き場: `api/seed/batches/`
- 投入スクリプト: `api/seed/seed.py`

## おすすめの追加フロー

1. `api/seed/templates/questions.template.jsonc` をコピーする
2. `api/seed/batches/<genre>-<difficulty>-YYYYMMDD.jsonc` のような名前で保存する
3. 1ファイルにつき 1ジャンル + 1難易度でまとめる
4. 10問ずつでも 40問ずつでも、そのまま `api/seed/batches/` に並べる
5. まず `api/seed/batches/` ディレクトリごと `--dry-run` で検証する
6. 問題なければ同じディレクトリを本投入する
7. 画像問題がある場合は `apps/quiz/images/` に画像も置く

例:

```powershell
Copy-Item api/seed/templates/questions.template.jsonc api/seed/batches/geography-easy-20260425.jsonc
.\.venv-api\Scripts\python.exe api/seed/seed.py api/seed/batches --dry-run
.\.venv-api\Scripts\python.exe api/seed/seed.py api/seed/batches
```

`python` コマンドが通る環境なら、`.venv-api\Scripts\python.exe` は `python` に置き換えてよい。

## seed.py の便利ポイント

- `.json` だけでなく `.jsonc` も読める
- 1ファイル指定だけでなくディレクトリ指定もできる
- `//` と `/* ... */` コメントを書ける
- `--dry-run` で DB に書かずに件数確認できる
- `genre + text` の重複は既存DB分も同一実行内分も skip される

dry-run の例:

```powershell
.\.venv-api\Scripts\python.exe api/seed/seed.py api/seed/batches --dry-run
```

本投入の例:

```powershell
.\.venv-api\Scripts\python.exe api/seed/seed.py api/seed/batches
```

## ファイル名の付け方

大量追加しやすいように、あとで見返しても分かる名前にしておくのがおすすめ。

おすすめ形式:

```text
<genre>-<difficulty>-<topic>-YYYYMMDD.jsonc
```

例:

- `geography-easy-cities-20260425.jsonc`
- `dialect-normal-common-20260425.jsonc`
- `tourism-hard-world-heritage-20260425.jsonc`
- `wadai-expert-campus-20260425.jsonc`

## 40問ずつある場合のすすめ方

`みかん` 以外を 40問ずつ持っているなら、ジャンルごとに `easy / normal / hard / expert` の4ファイルへ分けるのが一番扱いやすい。

おすすめの分け方:

- `geography-easy-20260425.jsonc`
- `geography-normal-20260425.jsonc`
- `geography-hard-20260425.jsonc`
- `geography-expert-20260425.jsonc`
- 他ジャンルも同様

この形なら、9ジャンル x 4難易度 = 36ファイルを `api/seed/batches/` に置いて、最後にディレクトリごと検証・投入すればよい。

```powershell
.\.venv-api\Scripts\python.exe api/seed/seed.py api/seed/batches --dry-run
.\.venv-api\Scripts\python.exe api/seed/seed.py api/seed/batches
```

難易度を分けずに1ファイルへ混在させても読めるが、見直しや差し替えは `genre + difficulty` 単位のほうが圧倒的に楽。

## zip で受け取った場合

今回のように zip の中身がすでに `api/seed/batches/<genre>-<difficulty>-YYYYMMDD.jsonc` になっているなら、そのまま repo ルートへ展開してよい。

例:

```powershell
Expand-Archive -LiteralPath C:\path\to\wakayama-quiz-geography-10each-20260425.zip -DestinationPath .
.\.venv-api\Scripts\python.exe api/seed/seed.py api/seed/batches --dry-run
```

## 1問ごとの必須フィールド

全問題に必要:

- `genre`
- `difficulty`
- `type`
- `text`
- `answer`
- `explanation`

補助フィールド:

- `image_path`: 画像問題なら `/quiz/images/<file>`、不要なら `null`
- `source`: 出典や補足。不要なら `null`

## 値の一覧

### genre

- `geography`
- `history`
- `gourmet`
- `dialect`
- `tourism`
- `people`
- `nature`
- `culture`
- `wadai`

予約済みだが現在の `/quiz` では非公開:

- `mikan`

### difficulty

- `easy`
- `normal`
- `hard`
- `expert`

### type

- `choice`
- `input`

## choice 問題のルール

- `choices` は必ず4件
- `answer` は `choices` の中の1つと完全一致
- `accepted` は `null`
- `input_hint` は `null`

最小形:

```json
{
  "genre": "history",
  "difficulty": "easy",
  "type": "choice",
  "text": "高野山を開いた僧侶は誰？",
  "image_path": null,
  "choices": ["空海", "最澄", "親鸞", "道元"],
  "answer": "空海",
  "accepted": null,
  "input_hint": null,
  "explanation": "高野山は空海が開いた。",
  "source": null
}
```

## input 問題のルール

- `choices` は `null`
- `accepted` は `null` または文字列配列
- `input_hint` があると親切
- 問題文に「ひらがなで答えてください」などの指示も入れる

最小形:

```json
{
  "genre": "dialect",
  "difficulty": "normal",
  "type": "input",
  "text": "和歌山弁で『ものすごく』を意味する言葉は？ ひらがなで答えてください。",
  "image_path": null,
  "choices": null,
  "answer": "やにこい",
  "accepted": ["やにこー"],
  "input_hint": "ひらがなで答えてください",
  "explanation": "『やにこい』は『ものすごく』『とても』の意味。",
  "source": null
}
```

## 画像問題のルール

- `image_path` に `/quiz/images/<filename>` を入れる
- 画像ファイル本体は `apps/quiz/images/` に置く
- seed は画像をコピーしないので、画像追加は別作業

例:

```json
{
  "genre": "tourism",
  "difficulty": "hard",
  "type": "choice",
  "text": "この場所はどこ？",
  "image_path": "/quiz/images/nachi-falls-001.jpg",
  "choices": ["那智の滝", "白良浜", "潮岬", "高野山"],
  "answer": "那智の滝",
  "accepted": null,
  "input_hint": null,
  "explanation": "那智の滝は熊野那智大社の近くにある名瀑。",
  "source": "Wikimedia Commons"
}
```

## 大量追加のコツ

- 1ファイルを 20〜50問くらいに抑える
- ジャンルと難易度を混ぜすぎない
- 問題文の語尾や出題粒度を揃える
- 先に `source` だけでも埋めておくと後で見直しやすい
- 同じ `genre + text` を重ねると skip されるので、同一テーマの焼き直しは文面を変える
- 9ジャンルまとめて入れるときは、各ファイルの先頭に `genre` をそろえておくと見直しが楽

## よくあるミス

- `choice` なのに `choices` が3件や5件
- `answer` が `choices` と一致していない
- `input` なのに `choices` を埋めている
- `image_path` にローカルパスを書いている
- `source` を省略して `null` ではなく空文字にしている
- 同じファイルや別ファイルに同じ問題文を2回入れている

## 最低限の確認チェック

投入前にこれだけ見ればだいぶ事故が減る。

- ジャンルキーが正しいか
- 難易度キーが正しいか
- `choice` / `input` の構造が合っているか
- `answer` が想定どおりか
- `explanation` が空でないか
- `image_path` のファイル名と実ファイルが合っているか

## 補足

`api/seed/sample.json` は空の初期状態、`api/seed/templates/questions.template.jsonc` は大量追加向けの雛形という住み分け。
