# wakayama.ninja

和歌山関係のウェブサイトやアプリをデプロイしていくリポジトリ。AI エージェント（Claude / Codex）向けのコンテキストファイル。

2026-06 時点で、公開対象は静的サイトのみ。旧 `/quiz` と FastAPI バックエンドは `archive/quiz/` に退避済み。静的ホスティングへ移行しやすい構成を優先する。

## 木構造

```
wakayama.ninja/
├── .github/
│   └── workflows/
│       └── deploy.yml          # GitHub Actions: build → rsync（静的サイトのみ）
├── _partials/                   # HTML共通パーツ(ビルドで展開される)
│   ├── nav.html
│   ├── footer.html
│   └── brand.html
├── shared/                      # 全サイト共通の静的アセット
│   ├── shared.css               # CSS変数定義とnav/footer/brandのスタイル
│   ├── nav.js                   # ハンバーガーメニューのJS(onReady/initGlobalNav公開)
│   ├── 404.html                 # 全サイト共通の404ページ
│   ├── 404.css
│   ├── favicon.png              # ファビコン各サイズ
│   ├── favicon-32.png
│   ├── favicon-192.png
│   ├── apple-touch-icon.png
│   └── og-image.png             # OGP共通画像
├── tools/
│   ├── build-partials.js        # マーカー展開スクリプト(Node.js)
│   ├── build-sitemap.js         # sitemap.xml 自動生成スクリプト
│   ├── check-js.js              # JSファイルの構文チェックスクリプト
│   ├── create-site.js           # 新サブサイトのひな形を生成するスクリプト
│   ├── site-metadata.js         # sites.json からメタ情報を取得するユーティリティ
│   └── validate-sites.js        # apps/top/sites.json の形式検証スクリプト
├── apps/                        # 各サブサイト(rsync時にパスから剥がれる)
│   ├── top/                     # /        トップページ(サイトカード一覧)
│   │   ├── index.html
│   │   ├── style.css
│   │   └── sites.json           # トップに並ぶサイト一覧のデータソース
│   ├── panda/                   # /panda   パンダチェッカー
│   ├── fortune/                 # /fortune 今日の和歌山おみくじ
│   ├── kenmindo/                # /kenmindo 和歌山県民度診断
│   │   ├── index.html
│   │   ├── quiz-data.js
│   │   ├── script.js
│   │   └── style.css
│   ├── flashcards/              # /flashcards 資格単語帳
│   │   ├── index.html           # SPA構成(5画面をタブで切替)
│   │   ├── script.js            # SM-2復習アルゴリズム・AI生成・IndexedDB管理
│   │   └── style.css
│   ├── mikan-calc/              # /mikan-calc みかん電卓
│   │   ├── index.html
│   │   ├── script.js            # Matter.js物理演算+電卓ロジック
│   │   └── style.css
│   ├── sort/                    # /sort    和歌山ソート
│   │   ├── index.html
│   │   ├── script.js            # ソート可視化と再生制御ロジック
│   │   └── style.css
│   ├── citrus-tree/             # /citrus-tree 柑橘交配ツリー
│   │   ├── index.html
│   │   ├── citrus-data.js       # 柑橘品種・交配関係データ
│   │   ├── script.js            # Cytoscape.js + dagre レイアウト
│   │   └── style.css
│   ├── waterfall/               # /waterfall 那智の滝 VR
│   │   ├── index.html           # 2Dページ + A-Frame シーン
│   │   ├── script.js            # A-Frame コンポーネント登録・初期化
│   │   └── style.css
│   ├── BingSiteAuth.xml         # Bing サイト認証ファイル
│   ├── robots.txt
│   └── sitemap.xml              # build-sitemap.js で自動生成
├── archive/
│   └── quiz/                    # 旧 /quiz と FastAPI バックエンドの退避先
├── docs/
│   ├── implemented/             # 実装済みの各アプリ仕様書
│   └── planned/                 # 実装前の各アプリ仕様書
├── AGENTS.md                    # Codex向けエントリポイント(コンテキストファイル参照先)
├── package.json                 # 静的検証・ビルド用 npm scripts
└── README.md
```

`apps/`の各ディレクトリは原則 `index.html` / `style.css` / `script.js` の3点セット。`top` は例外で `sites.json` も持ち、`script.js` はカテゴリ絞り込みだけを担当する。`kenmindo` は `quiz-data.js`、`citrus-tree` は `citrus-data.js` を追加で持つ。

## インフラ

- 現在は Digital Ocean Droplet + nginx で静的ファイルを配信
- GitHub Education 特典終了に備え、Cloudflare Pages や GitHub Pages などの静的ホスティングへ移行しやすい構成にする
- ドメイン: Name.com で取得
- ルート(`https://wakayama.ninja`)は `/top` 相当のトップページへ誘導する運用
- 存在しないURLは `shared/404.html` を表示する想定

### nginx 構成

```
/              → 301リダイレクト → /top
/top, /panda, /fortune, ...  → 静的ファイル配信 (/var/www/html/)
```

## デプロイの流れ

### 静的サイト(GitHub Actions)

`main`ブランチへの push をトリガーに GitHub Actions が走る。

1. `node tools/build-partials.js` でマーカー展開
2. `node tools/build-sitemap.js` で sitemap.xml 生成
3. `apps/` を `/var/www/html/` に rsync(`apps/`自体は剥がれる)
4. `shared/` を `/var/www/html/shared/` に rsync

リポジトリにコミットされとるのは「マーカー入りのスッキリしたHTML」、サーバーに置かれとるのは「展開済みHTML」っていう住み分け。ローカルでビルドすると `apps/*/index.html` と `shared/404.html` が展開済みに書き換わるから、そのままコミットせんよう注意。動作確認したら `git checkout apps/ shared/404.html` で戻す。

## Partials システム

`_partials/` 配下のHTML断片や `apps/top/sites.json` のデータを、各サイトの `index.html` に埋め込む仕組み。nav・footer・brand・サイトカード一覧は1ヶ所修正で全反映される。

### マーカー記法

各 `index.html` の中で、こう書く:

```html
<!-- PARTIAL:nav active=fortune -->
<!-- /PARTIAL:nav -->

<!-- PARTIAL:footer -->
<!-- /PARTIAL:footer -->

<!-- PARTIAL:brand -->
<!-- /PARTIAL:brand -->
```

開始タグと終了タグの間がビルド時に置換される。冪等やから何回ビルドしても同じ結果。`active=KEY` は nav 専用の属性で、`_partials/nav.html` 内の `<li data-key="KEY">` に `class="nav-active"` を付ける。KEYはハイフン可(`mikan-calc` など)。

トップページ専用で、サイトカード一覧用のマーカーもある:

```html
<!-- SITES:cards -->
<!-- /SITES:cards -->
```

これは `apps/top/sites.json` を読んでカードHTMLを生成する。各カードには `data-key` / `data-category` / `data-tags` / `data-added` 属性が自動で付与される。カテゴリラベルと公開日のメタ情報もカード内に自動描画される。

### sites.json のスキーマ

`apps/top/sites.json` はサイト情報の配列。1エントリはこんな形:

```json
{
  "key": "kenmindo",
  "title": "和歌山県民度診断",
  "icon": "🗾",
  "description": "カード説明文",
  "url": "/kenmindo",
  "category": "education",
  "tags": ["和歌山", "診断", "県民度"],
  "added": "2026-04-10",
  "wip": false
}
```

- `wip: true` にすると `site-card--wip` クラスと「準備中」バッジが付く
- `wip: true` かつ `url: "#"` の場合はクリック無効化される(`validate-sites.js` でも検証)
- `added: null` は「日付未定」を意味する(WIPカードには「公開前」と表示)
- `category` は `joke`(ネタ) / `education`(教育) / `vr` の3種で運用

### 新サイト追加時の手順

#### 手動の場合

1. `apps/<site>/` ディレクトリ作って `index.html` / `style.css` / `script.js` を置く
2. `index.html` の `<head>` に `<link rel="stylesheet" href="/shared/shared.css">` を追加(`style.css`より前)
3. `<head>` にファビコン・OGPタグを追加(既存サイトのHTMLを参考にコピー)
4. `<body>` の末尾近くに `<script src="/shared/nav.js" defer></script>` と `<script src="script.js" defer></script>` を追加
5. nav と footer をマーカーに置き換え、必要なら brand も
6. `apps/top/sites.json` に新サイトのエントリを追加
7. 常設ナビに出したい場合だけ `_partials/nav.html` の `<ul>` と `_partials/footer.html` の `<ul>` にリンク追加(`data-key="<site>"` を必ず付ける)
8. ローカルで `node tools/build-partials.js` 走らせて確認 → `git checkout apps/ shared/404.html` で戻してからコミット

#### `create-site.js` を使う場合

```
node tools/create-site.js <site-key> <title> [subtitle]
```

例: `node tools/create-site.js mikan-quiz "みかんクイズ" "写真から柑橘品種を当てよう"`

これで `apps/<site>/` に `index.html` / `style.css` / `script.js` のひな形が生成される。生成後は手動と同様に `sites.json` とナビ・フッターを更新する。

### sites.json の検証

```
node tools/validate-sites.js
```

キー形式、必須フィールド、カテゴリ値、WIP/URL整合性などをチェックする。

## 共通アセット

### shared.css

`shared/shared.css` に以下のスタイルを集約:

- CSS変数定義(`--wa-orange` などのカラーパレット、`--wa-bg` 等のレイアウト変数)
- ベースリセット(box-sizing, margin/padding, body font/color/background)
- `.global-nav` 系(ハンバーガーメニュー一式)
- `.global-footer` 系(オレンジフッター)
- `.site-label`(brand表示の共通スタイル)
- `.site-header`、`.site-title`、`.site-tagline`、`.subtitle`(ヘッダー共通)
- `.btn-primary`(オレンジの共通ボタン)
- `.hidden`(非表示ユーティリティ)
- `.site-card` / `.card-*`(トップページのサイトカード一式)
- `.card-meta` / `.card-meta-chip` / `.card-meta-date`(カードメタ情報)
- `.card-meta-chip--joke` / `.card-meta-chip--education` / `.card-meta-chip--vr`(カテゴリ用ラベル色)
- `main` の max-width/margin/padding(共通レイアウト)

**CSS変数は shared.css が唯一の真実の源**。各サイトの `style.css` では `:root` を再定義しない。特定サイトだけ色を変えたい場合のみ、そのサイトの `style.css` で個別に再定義する(カスケード上書き)。読み込み順は **shared.css → style.css** を厳守。

### nav.js

`shared/nav.js` にハンバーガーメニューの開閉ロジックを集約:

- `onReady(callback)` — DOMContentLoaded を待って実行するヘルパー。グローバルに公開されるので、各サイトの `script.js` からも使える
- `initGlobalNav()` — ナビの開閉イベントを登録。重複バインド防止済み

全サイトの `index.html` で `<script src="/shared/nav.js" defer></script>` を読み込む。各サイトの `script.js` は `onReady()` を使って初期化するパターンが標準。

### ファビコン・OGPタグ

全サブサイト共通で以下を `<head>` に含める:

```html
<link rel="icon" href="/shared/favicon.png" type="image/png">
<link rel="icon" href="/shared/favicon-32.png" type="image/png" sizes="32x32">
<link rel="icon" href="/shared/favicon-192.png" type="image/png" sizes="192x192">
<link rel="apple-touch-icon" href="/shared/apple-touch-icon.png">
<meta name="theme-color" content="#FF9900">
```

OGPタグはサイトごとに `og:title`, `og:description`, `og:url` を個別設定。`og:image` は共通の `/shared/og-image.png` を使用。structured data (JSON-LD) も各サイトに埋め込み済み。

## サイト概要

### 静的サイト

- **top** (`/`): サイトカード一覧形式のトップページ。カードは `sites.json` から自動生成される
- **panda** (`/panda`): アドベンチャーワールドのパンダ数を表示。中国返還後ずっと0頭表示の運用ボケサイト
- **fortune** (`/fortune`): 日替わりおみくじ。日付シードで擬似ランダム、同年内重複なし。ラッキースポット/フード/みかん込み。シェアボタン多すぎ問題はネタとしてそのまま
- **kenmindo** (`/kenmindo`): 10問の質問で和歌山県民度を%判定。質問・配点データは `quiz-data.js` に分離、`scoreMap` によるルックアップ方式。カウントアップ演出付き
- **flashcards** (`/flashcards`): 資格勉強用の単語帳アプリ。SM-2簡略版の間隔反復で復習日を自動管理。BYOK方式でAnthropic/Gemini/OpenAI APIに対応し、カードのAI一括生成（自由指示モード・変換モード）が可能。データはブラウザのlocalStorage/IndexedDBに保存、JSONエクスポート・インポートで端末間移行。バックエンド不要の完全フロントエンド構成。学習記録をみかんアイコンの草グラフで可視化
- **mikan-calc** (`/mikan-calc`): みかん電卓。計算結果の数だけMatter.js物理演算でみかんが降ってくる。マイナス結果だと積もったみかんが天に召される。上限はPC800個/スマホ200個
- **sort** (`/sort`): 和歌山ソート。みかんと和歌山の山を題材に、複数のソートアルゴリズムを可視化するページ。昇順/降順切替、速度調整、比較回数/入れ替え回数表示、ボゴソート警告あり
- **citrus-tree** (`/citrus-tree`): 柑橘品種の交配関係をネットワーク図で可視化。Cytoscape.js + dagre レイアウト使用。品種データは `citrus-data.js` に分離。品種検索、カテゴリフィルター、品種詳細パネル（情報・画像タブ）、凡例・出典パネル付き
- **waterfall** (`/waterfall`): 那智の滝（落差133m・幅13m）を実寸スケールで体験できるWebXRページ。A-Frame 1.6.0で3Dシーンを構築し、VRヘッドセット（Meta Quest 3想定）で没入体験、デスクトップではマウスドラッグで見回し可能。外部3Dモデル不使用、プリミティブとアニメーションのみで滝・岩壁・滝壺を表現。環境音（waterfall.mp3）対応だがファイル欠損時もエラーにならない設計。移動・インタラクションなし、「ただ滝があるだけ」の静かにボケるトーン

### アーカイブ済みサイト

- **quiz** (`/quiz`): 旧 FastAPI 連携の和歌山クイズ。現在は公開対象から外し、`archive/quiz/` にフロントエンド・API・テスト・仕様書を退避している。将来ホームラボやサーバー対応ホストで再公開する場合は `archive/quiz/README.md` の復元手順を参照する。

## テスト

### 静的検証

```powershell
npm run verify
```

## 開発時のローカル確認

### 静的サイト

ローカルサーバーは**必ずリポジトリのルート**で起動すること。`apps/<site>/` の中で立てると `/shared/shared.css` や `/shared/nav.js` の絶対パスが解決できんで崩れる。

```
python -m http.server 8000
```

ブラウザは `http://localhost:8000/apps/<site>/` でアクセス。ファイル直開き(`file:///`)はアカン。スタイル更新後に反映されんかったらスーパーリロード(`Ctrl+Shift+R`)。

## トーン・デザイン

- 文字フォントは Noto Sans JP のみ
- メインカラーはみかんオレンジ(`#FF9900`)
- 背景色は和紙色(`#F7F5F0`)。カードの白が浮き上がるコントラストを優先
- ガラスモーフィズム / グラデーション乱用 / 過度なアニメは禁止
- モバイルファースト
- 静かにボケる。誠実な見た目で内容がふざけとる、っていう温度感
- 詳細は `wakayama-ninja-ui` SKILL.md を参照

## .gitignore 対象

- `/data/` — ランタイムDB
- `/Codex/` — AI向けドキュメント
- `/node_modules/`
- `__pycache__/`, `*.py[cod]`, `.pytest_cache/`
- `.codex-python-deps/`, `.test-tmp/`
- `.venv/`, `.venv-api/`, `vendor_py/`

## 運用ルール

- AI(Claude/Codex)は原則pushしない。生成したファイルはユーザーがレビューしてからコミット
- 機密情報(SSH鍵、APIキー等)は GitHub Secrets で管理。リポジトリには含めない
- 新機能はfeatureブランチで開発、確認後main にマージ
- 現在の公開対象は静的サイトのみ。サーバーサイドが必要な機能は `archive/` などで公開対象から切り分けて扱う

## 必要に応じて使うツール

- `wakayama-ninja-ui` SKILL.md(デザインシステム)
- GitHub MCP(`github:get_file_contents` 等。private リポジトリ `yuma-lam04/wakayama.ninja`)
- filesystem MCP(ローカルパス: `C:\Users\moons\Documents\GitHub\private\wakayama.ninja`)
