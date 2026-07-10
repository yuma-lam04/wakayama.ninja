# wakayama.ninja

和歌山関係の小さなWebサイトやアプリを置いていくリポジトリ。

純静的なサブサイトを、`wakayama.ninja` と `labs.wakayama.ninja` の2面で公開しています。

- `apps/sites.json`: 本体トップに載る公開サイト（現在9件）
- `labs/sites.json`: labsトップに載る教材（現在12件）
- `archive/quiz/`: 公開対象外の旧FastAPIクイズ

## サイト

### wakayama.ninja

| パス | 名前 | 概要 |
|------|------|------|
| [/](https://wakayama.ninja/) | トップ | サイトカード一覧 |
| [/panda](https://wakayama.ninja/panda) | パンダチェッカー | アドベンチャーワールドのパンダ数表示 |
| [/fortune](https://wakayama.ninja/fortune) | 今日の和歌山おみくじ | 日替わりの和歌山おみくじ |
| [/kenmindo](https://wakayama.ninja/kenmindo) | 和歌山県民度診断 | 10問で和歌山県民度を判定 |
| [/flashcards](https://wakayama.ninja/flashcards) | 資格単語帳 | ブラウザ内で使う資格勉強用単語帳 |
| [/mikan-calc](https://wakayama.ninja/mikan-calc) | みかん電卓 | 計算するとみかんが降ってくる電卓 |
| [/citrus-tree](https://wakayama.ninja/citrus-tree) | 柑橘交配ツリー | 柑橘品種の交配関係グラフ |
| [/roulette](https://wakayama.ninja/roulette) | みかんルーレット | みかん断面が回る汎用ルーレット |
| [/waterfall](https://wakayama.ninja/waterfall) | 那智の滝 VR | 那智の滝を実寸スケールで見るWebXRページ |
| [/tech-zoo](https://wakayama.ninja/tech-zoo) | 技術観測所 | Wappalyzerに見つけてもらうための小さなWeb技術展示室 |

### labs.wakayama.ninja

| パス | 名前 | 概要 |
|------|------|------|
| [/](https://labs.wakayama.ninja/) | labs トップ | 学習・可視化サイトのカード一覧 |
| [/sort](https://labs.wakayama.ninja/sort) | 和歌山ソート | 複数のソート手法で配列の入れ替わりを見比べる可視化 |
| [/search](https://labs.wakayama.ninja/search) | 和歌山探索 | 線形探索・二分探索・迷路探索・木構造探索を同じ操作感で眺める教材 |
| [/tree](https://labs.wakayama.ninja/tree) | 和歌山ツリー | 木構造の探索・走査・式木・ヒープを動かして眺める教材 |
| [/pipeline](https://labs.wakayama.ninja/pipeline) | CPUパイプライン | F/D/E/W、ハザード、フォワーディング、分岐予測を時間軸で眺める可視化 |
| [/datapath](https://labs.wakayama.ninja/datapath) | データパス | レジスタ・ALU・メモリ・制御信号が1命令の中でどうつながるかを追う可視化 |
| [/cache](https://labs.wakayama.ninja/cache) | キャッシュ方式 | ダイレクトマッピング方式でタグ・インデックス・オフセット・ヒット/ミスを追う可視化 |
| [/virtual-memory](https://labs.wakayama.ninja/virtual-memory) | 仮想記憶 | 仮想アドレスがTLBとページテーブルを通って物理アドレスになる流れを見る可視化 |
| [/hash-table](https://labs.wakayama.ninja/hash-table) | ハッシュテーブル | ハッシュ値の計算と、チェーン法・線形探索による衝突処理の流れを見る可視化 |
| [/knapsack](https://labs.wakayama.ninja/knapsack) | ナップサック問題 | 容量の上限を守りながら価値を最大にする動的計画法の流れを見る可視化 |
| [/dijkstra](https://labs.wakayama.ninja/dijkstra) | ダイクストラ法 | 重み付きグラフで確定済み集合と仮距離を更新しながら最短路を求める可視化 |
| [/string-matching](https://labs.wakayama.ninja/string-matching) | 文字列照合 | 力任せ法・KMP法・BM法で比較回数がどう変わるかを見る可視化 |
| [/scheduling](https://labs.wakayama.ninja/scheduling) | プロセススケジューリング | FCFS・Round Robin・SRTを同じプロセス列で比較する可視化 |

`https://wakayama.ninja/` がトップページです。

## 構成

```text
wakayama.ninja/
├── .github/workflows/deploy.yml   # GitHub Actions: build -> rsync
├── _partials/                      # nav/footer/brand の共通HTML
├── shared/                         # 共通CSS・JS・画像・404
├── tools/                          # partial展開、sitemap生成、site作成、metadata検証
├── apps/                           # 静的サブサイト
├── labs/                           # labs.wakayama.ninja 用の学習・可視化サイト
├── archive/                        # 現在は公開しない退避済みサイト・API・復元メモ
└── README.md
```

各サブサイトは原則 `index.html` / `style.css` / `script.js` の構成です。共通ナビやフッターは `_partials/` と `tools/build-partials.js` で展開します。展開済みHTMLもコミットしますが、生成処理は冪等です。

`tools/create-site.js` は本体の `apps/<site>/` 専用です。labs側は既存の `labs/<site>/` を基準に手動で追加します。

## よく使うコマンド

```powershell
node tools/validate-sites.js
node tools/check-js.js
node tools/build-partials.js
node tools/build-sitemap.js
```

まとめて実行する場合は `npm run verify`(`validate:sites` → `check:js` → `build:partials` → `build:sitemap` の順で実行)を使います。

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

トップページはドメイン直下(`https://wakayama.ninja/`)へ移行済みです。旧 `/top` へのリダイレクト設定は移行時に外しました。

## 開発メモ

- `apps/sites.json` がトップページカードのソースです
- `labs/sites.json` が labs トップページカードのソースです
- `_partials/nav.html` が常設ナビゲーションリンクのソースです
- `_partials/labsNav.html` が labs 側ナビゲーションリンクのソースです
- 本体ナビからlabs個別教材への重複リンクは置かず、`labs.wakayama.ninja`への入口だけを置きます
- `_partials/footer.html` は複雑化を避け、トップ・labsへのリンクとブランド表示だけにしています
- `_partials/labsFooter.html` はlabsトップ・本体へのリンクとブランド表示を持ち、両サイトをフッターから相互移動できます
- `shared/shared.css` が共通デザイントークンと基本コンポーネントのソースです
- 新しいサイトを公開するときは該当する `sites.json` と、必要に応じてnavを更新します。sitemapは `tools/build-sitemap.js` で両方とも生成します
- 旧 `/sort`、`/search`、`/tree` は labs 側へ移行済みで、`apps/` 側にはリダイレクト用の受け皿だけを残しています
- `retro-top` はトップページ下部の「旧式トップ」リンクから公開しています
- `mikan-factory` は未公開の作業中サイトです
- 旧 `/quiz` と FastAPI バックエンドは `archive/quiz/` に退避しています
- ローカル用の `docs/` は Git 管理外です
- `mikan-calc` は背景 canvas のスクロール挙動を保つため、footer を置かない例外です
- 情報モーダルは `shared/shared.css` の共通骨格 + `shared/nav.js` の `setupInfoModal()` を使う(パネル幅を変えたい場合は `--info-modal-width` を各サイトの style.css で上書き)
- ブレークポイントは原則 `max-width: 960px` / `560px` の2段に統一する
- `--wa-orange` は背景・装飾専用。文字色には `--wa-orange-text` / `--wa-green-text` / `--wa-sea-text` か `--wa-ink` を使う(WCAG AA対応)
- スキップリンクは nav パーシャル(`_partials/nav.html` / `_partials/labsNav.html`)から全ページに入るため、各ページの `<main>` には `id="main"` が必要です
- Codex向けの詳細な構成・運用メモは、このリポジトリ外のローカル作業用コンテキストに分離しています
- 現在状態を判断するときは、実装、`README.md`、両方の `sites.json`、`tools/` を優先します。外部メモはこれらに追従させます
