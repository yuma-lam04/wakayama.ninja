# wakayama.ninja

和歌山関係の小さなWebサイトやアプリを置いていくリポジトリ。

静的なサブサイトを中心に構成しています。

## サイト

| パス | 名前 | 概要 |
|------|------|------|
| [/](https://wakayama.ninja/) | トップ | サイトカード一覧 |
| [/panda](https://wakayama.ninja/panda) | パンダチェッカー | アドベンチャーワールドのパンダ数表示 |
| [/fortune](https://wakayama.ninja/fortune) | 今日の和歌山おみくじ | 日替わりの和歌山おみくじ |
| [/kenmindo](https://wakayama.ninja/kenmindo) | 和歌山県民度診断 | 10問で和歌山県民度を判定 |
| [/flashcards](https://wakayama.ninja/flashcards) | 資格単語帳 | ブラウザ内で使う資格勉強用単語帳 |
| [/mikan-calc](https://wakayama.ninja/mikan-calc) | みかん電卓 | 計算するとみかんが降ってくる電卓 |
| [labs:/sort](https://labs.wakayama.ninja/sort) | 和歌山ソート | ソートアルゴリズム可視化 |
| [labs:/search](https://labs.wakayama.ninja/search) | 和歌山探索 | BFS/DFSの探索ビジュアライザ |
| [labs:/tree](https://labs.wakayama.ninja/tree) | 和歌山ツリー | 木構造の探索・走査・平衡化を動かして眺める教材 |
| [/citrus-tree](https://wakayama.ninja/citrus-tree) | 柑橘交配ツリー | 柑橘品種の交配関係グラフ |
| [/roulette](https://wakayama.ninja/roulette) | みかんルーレット | みかん断面が回る汎用ルーレット |
| [/waterfall](https://wakayama.ninja/waterfall) | 那智の滝 VR | 那智の滝を実寸スケールで見るWebXRページ |
| [/tech-zoo](https://wakayama.ninja/tech-zoo) | 技術観測所 | Wappalyzerに見つけてもらうための小さなWeb技術展示室 |

`https://wakayama.ninja/` がトップページです。旧 `/top` は互換用に同じトップを表示します。

## 構成

```text
wakayama.ninja/
├── .github/workflows/deploy.yml   # GitHub Actions: build -> rsync
├── _partials/                      # nav/footer/brand の共通HTML
├── shared/                         # 共通CSS・JS・画像・404
├── tools/                          # partial展開、sitemap生成、site作成、metadata検証
├── apps/                           # 静的サブサイト
├── labs/                           # labs.wakayama.ninja 用の学習・可視化サイト
├── archive/                        # 現在は公開しない退避済みサイト・API
└── README.md
```

各サブサイトは原則 `apps/<site>/index.html` または `labs/<site>/index.html` / `style.css` / `script.js` の構成です。共通ナビやフッターは `_partials/` と `tools/build-partials.js` で展開します。

## よく使うコマンド

```powershell
node tools/validate-sites.js
node tools/build-partials.js
node tools/build-sitemap.js
```

ローカル確認はリポジトリルートでサーバーを立てます。

```powershell
python -m http.server 8000
```

ブラウザでは `http://localhost:8000/apps/<site>/` または `http://localhost:8000/labs/<site>/` を開きます。

## デプロイ

`main` への push で GitHub Actions が動きます。

1. `node tools/build-partials.js`
2. `node tools/build-sitemap.js`
3. `apps/` を `/var/www/html/` に rsync
4. `shared/` を `/var/www/html/shared/` に rsync
5. `labs/` を `/var/www/labs/` に rsync
6. `shared/` を `/var/www/labs/shared/` に rsync

現在の公開対象は静的ファイルだけです。

`/` を `/top` に転送する古い nginx 設定が残っている場合は、トップページをドメイン直下で表示するためにそのリダイレクトを外します。

## 開発メモ

- `apps/sites.json` がトップページカードのソースです
- `labs/sites.json` が labs トップページカードのソースです
- `_partials/nav.html` が常設ナビゲーションリンクのソースです
- `_partials/labsNav.html` が labs 側ナビゲーションリンクのソースです
- `_partials/footer.html` は複雑化を避けるため、トップページへのリンクとブランド表示だけにしています
- `shared/shared.css` が共通デザイントークンと基本コンポーネントのソースです
- 新しいサイトを公開するときは該当する `sites.json`、必要に応じて nav、`apps/sitemap.xml` / `labs/sitemap.xml` を同期します
- 旧 `/sort`、`/search`、`/tree` は labs 側へ移行済みで、`apps/` 側にはリダイレクト用の受け皿だけを残しています
- `retro-top` はトップページ下部の「旧式トップ」リンクから公開しています
- `mikan-factory` は未公開の作業中サイトです
- 旧 `/quiz` と FastAPI バックエンドは `archive/quiz/` に退避しています
- ローカル用の `docs/` は Git 管理外です
- `mikan-calc` は背景 canvas のスクロール挙動を保つため、footer を置かない例外です
- Codex向けの詳細な構成・運用メモは、このリポジトリ外のローカル作業用コンテキストに分離しています
