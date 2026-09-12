# wakayama.ninja

和歌山関係の小さなWebサイトやアプリを置いていくリポジトリ。

静的なサブサイトを、`wakayama.ninja` と `labs.wakayama.ninja` の2面で公開しています。
本体だけは `studybot` 連携用の小さなWorker APIとDurable Objectを併設しています。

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
| [/duck-calendar](https://wakayama.ninja/duck-calendar) | あひる救出カレンダー | studybotの月別判定結果。トップカードには載せずDiscordから案内 |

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
├── .github/workflows/
│   ├── deploy-cloudflare.yml      # main push／手動実行のCloudflare本番配信
│   └── deploy.yml                 # 手動実行するVPSロールバック
├── _partials/                      # nav/footer/brand の共通HTML
├── shared/                         # 共通CSS・JS・画像・404
├── tools/                          # partial展開、配信ツリー生成、sitemap、metadata検証
├── apps/                           # 静的サブサイト
├── labs/                           # labs.wakayama.ninja 用の学習・可視化サイト
├── worker/main.mjs                 # あひるカレンダー更新・取得APIとDurable Object
├── archive/                        # 現在は公開しない退避済みサイト・API・復元メモ
├── wrangler.main.jsonc             # 本体用Worker・Durable Object・Static Assets設定
├── wrangler.labs.jsonc             # labs用Workers Static Assets設定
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

HTML・sitemapを更新する場合は `npm run generate` を実行し、生成結果もコミットします。

`npm run verify` は `validate:sites` → `check:js` → `check:generated` の順で検証し、ファイルを書き換えません。partial・カード・sitemapの生成漏れがあると失敗します。表示された対象を確認し、`npm run generate` で更新してから再検証してください。

生成結果だけを確認する場合は `npm run check:generated` を使います。個別ページは `node tools/build-partials.js --check apps/kenmindo` でも確認できます。LF/CRLFの差だけでは生成漏れと判定しません。

Cloudflareへ送る配信ツリーを生成する場合は次を使います。

Wrangler 4の要件に合わせ、Node.js 22以上を使用します。

```powershell
npm install
npm run build:deploy
```

`dist/main/` には `apps/` と `shared/`、`dist/labs/` には `labs/` と `shared/` が入ります。`dist/` は生成物なのでGit管理しません。Cloudflareの無料枠を超えるファイル数や25 MiB超のファイルがある場合、生成処理は失敗します。

`build:deploy` は先に `verify` を実行し、成功した場合だけ配信ツリーを作り直します。ソースの生成漏れは自動補正しません。Cloudflare・VPSのデプロイも、コミット済みの生成結果を検証してから配信します。

Workers Static Assetsとしてローカル確認する場合は、次のどちらかを実行します。

```powershell
npm run dev:main
npm run dev:labs
```

Cloudflareへ送信せずWrangler設定だけを確認する場合は次を使います。

```powershell
npm run dry-run:main
npm run dry-run:labs
```

ローカル確認はリポジトリルートでサーバーを立てます。

```powershell
python -m http.server 8000
```

ブラウザでは `http://localhost:8000/apps/<site>/` または `http://localhost:8000/labs/<site>/` を開きます。

## デプロイ

### Cloudflare Workers（本番配信）

本番配信はCloudflare Workers Static Assetsを使用します。

- `.github/workflows/deploy-cloudflare.yml`: `main` pushまたはActions画面からの手動実行でCloudflareへデプロイ

### VPS（手動ロールバック）

`.github/workflows/deploy.yml` はActions画面から手動実行した場合だけVPSへデプロイします。Cloudflareの本番配信に問題がある場合のロールバック先として、VPS用Secretsを保持しています。

Cloudflare側は次の順で検証・配信します。

1. `npm ci`
2. `npm run build:deploy`で検証と`dist/main/`・`dist/labs/`の生成
3. `wakayama-ninja-main`へ`dist/main/`をデプロイ
4. `wakayama-ninja-labs`へ`dist/labs/`をデプロイ

Cloudflare側は次の2つのWorkers Static Assetsプロジェクトへ分けて配信します。

- `wakayama-ninja-main`: `dist/main/` + `/api/duck-calendar` + SQLite-backed Durable Object
- `wakayama-ninja-labs`: `dist/labs/`

Cloudflare用ワークフローを実行する前に、GitHub Actions Secretsへ次を登録します。

- `CLOUDFLARE_API_TOKEN`: `Edit Cloudflare Workers`権限を持ち、対象アカウントだけに限定したAPIトークン
- `CLOUDFLARE_ACCOUNT_ID`: 対象CloudflareアカウントのID

`studybot` 連携では、`wakayama-ninja-main` のWorker secret `DUCK_CALENDAR_TOKEN`をCloudflareへ設定します。
同じ値をbot側の `STUDYBOT_DUCK_API_TOKEN` に設定し、リポジトリやWrangler設定には秘密値を書きません。

独自ドメインはCloudflare Dashboardの `Settings > Domains & Routes` から次のように接続します。

- `wakayama-ninja-main` → `wakayama.ninja`
- `wakayama-ninja-labs` → `labs.wakayama.ninja`

VPS用Secrets（`VPS_HOST`、`VPS_USER`、`VPS_SSH_KEY`）はロールバック期間が終わるまで保持します。VPS廃止時に手動ワークフローと一緒に削除します。

公開ページは静的ファイルです。動的処理は本体の `/api/duck-calendar` に限定し、認証付きPUTで月別JSONを保存、GETで公開用JSONを返します。日別データの`reported`で勉強報告の有無を明示し、未報告日は救出率0%の失敗として表示します。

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
- `duck-calendar` はトップカード・常設nav・sitemapへ載せず、Discordの結果メッセージから直接案内します
- 旧 `/quiz` と FastAPI バックエンドは `archive/quiz/` に退避しています
- ローカル用の `docs/` は Git 管理外です
- `mikan-calc` は背景 canvas のスクロール挙動を保つため、footer を置かない例外です
- 情報モーダルは `shared/shared.css` の共通骨格 + `shared/nav.js` の `setupInfoModal()` を使う(パネル幅を変えたい場合は `--info-modal-width` を各サイトの style.css で上書き)
- ブレークポイントは原則 `max-width: 960px` / `560px` の2段に統一する
- `--wa-orange` は背景・装飾専用。文字色には `--wa-orange-text` / `--wa-green-text` / `--wa-sea-text` か `--wa-ink` を使う(WCAG AA対応)
- スキップリンクは nav パーシャル(`_partials/nav.html` / `_partials/labsNav.html`)から全ページに入るため、各ページの `<main>` には `id="main"` が必要です
- Codex向けの詳細な構成・運用メモは、このリポジトリ外のローカル作業用コンテキストに分離しています
- 現在状態を判断するときは、実装、`README.md`、両方の `sites.json`、`tools/` を優先します。外部メモはこれらに追従させます
