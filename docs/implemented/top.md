# トップページ (サイト一覧)

## 概要

和歌山に関するウェブサイトやアプリの一覧を表示し、各サブサイトへ案内するポータルページ。
サイトのリストは `sites.json` から動的に生成され、HTMLビルド時に静的に埋め込まれる。

- **URL**: `/` ( `/top` )
- **配置**: `apps/top/`
- **データソース**: `apps/top/sites.json`

## ファイル構成

```
apps/top/
├── index.html      # サイトカード一覧を表示するトップページ
├── script.js       # カテゴリ絞り込み
├── style.css       # トップページ専用のスタイル調整
└── sites.json      # サイト情報（タイトル、URL、アイコン、タグ等）を定義するデータファイル
```

## 動的生成（Partials システム）

トップページのサイトカードは、Node.jsスクリプト (`tools/build-partials.js`) によって `sites.json` からHTMLに変換され、`index.html` 内の `<!-- SITES:cards -->` マーカーに展開される。

- サイトごとに `data-key`、`data-category`、`data-tags`、`data-added` 属性が付与される。
- `wip: true` の場合は「準備中」バッジがつき、URLが `#` であればリンクが無効化される。
- カテゴリラベルや追加日もカード内に自動描画される。

## sites.json のスキーマ

各サイトエントリは以下の形式を持つ：

```json
{
  "key": "サイトの一意のキー (例: panda)",
  "title": "サイトタイトル",
  "icon": "アイコン絵文字",
  "description": "カードに表示される説明文",
  "url": "相対URL (例: /panda)",
  "category": "カテゴリ (joke / education / vr)",
  "tags": ["タグ文字列の配列"],
  "added": "YYYY-MM-DD 形式の公開日 (未定は null)",
  "wip": false // true の場合は準備中扱い
}
```

## デザイン・スタイル

- サイトカードのスタイル `.site-card` やその内包要素 `.card-*` は `shared/shared.css` で共通定義されている。
- カード一覧上部の右側に、カテゴリ絞り込み用のプルダウンを置く。
- カードは縦並びで表示し、絞り込み時は非対象カードに `.hidden` を付与する。
