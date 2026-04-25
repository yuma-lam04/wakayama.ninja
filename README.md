# wakayama.ninja

和歌山関係のウェブサイトやアプリを置いてくリポジトリ。GitHub Educationの特典でVPSとドメインが一年間無料で使えるから、遊び場として立ち上げた。

## サブサイト一覧

| パス | 名前 | 内容 |
|------|------|------|
| [/top](https://wakayama.ninja/top) | トップ | サイトカード一覧 |
| [/panda](https://wakayama.ninja/panda) | パンダチェッカー | アドベンチャーワールドのパンダ数表示 |
| [/fortune](https://wakayama.ninja/fortune) | 今日の和歌山おみくじ | 日付シードの擬似ランダムで日替わり、同年内重複なし |
| [/kenmindo](https://wakayama.ninja/kenmindo) | 和歌山県民度診断 | 10問の質問で和歌山県民度を%判定 |
| [/mikan-calc](https://wakayama.ninja/mikan-calc) | みかん電卓 | 計算するとみかんが画面に降ってくる電卓(物理演算) |

`https://wakayama.ninja/` へのアクセスは nginx で `/top` に301リダイレクト。
存在しないURLは `shared/404.html` を表示(nginxの `error_page` 設定)。

## ディレクトリ構成

```
wakayama.ninja/
├── .github/workflows/deploy.yml   # GitHub Actions: build → rsync
├── _partials/                      # nav/footer/brand の共通HTML断片
├── shared/
│   ├── shared.css                  # 全サイト共通のスタイル
│   ├── 404.html                    # 全サイト共通の404ページ(partials対応)
│   └── 404.css                     # 404ページ専用スタイル
├── tools/build-partials.js         # マーカー展開スクリプト
├── tools/build-sitemap.js          # sites.json から sitemap.xml 生成
├── tools/create-site.js            # 新サブサイトひな形生成
├── apps/                           # 各サブサイト(/panda, /fortune, /kenmindo, /mikan-calc, /top)
└── README.md
```

各 `apps/<site>/` は原則 `index.html` / `style.css` / `script.js` の3点セット。
共通ナビの開閉処理は `shared/nav.js` に寄せてある。

## sites.json のルール

`apps/top/sites.json` はトップページのカード一覧のソース。
**配列の並び順がそのまま表示順**になる。

各エントリの基本形:

```json
{
  "key": "mikan-quiz",
  "title": "みかんクイズ",
  "icon": "🍊",
  "description": "写真から和歌山の柑橘品種を当てるクイズ。",
  "url": "#",
  "category": "quiz",
  "tags": ["和歌山", "クイズ", "みかん"],
  "added": null,
  "wip": true
}
```

フィールドの意味:

- `key`: 一意な識別子。`_partials/nav.html` の `data-key` と揃える。英小文字・数字・ハイフン・アンダースコアのみ
- `title`: カードの表示名
- `icon`: カード左上に出す短い絵文字や記号
- `description`: カード本文。1〜2文くらいに収める
- `url`: 公開済みサイトは `/<site>`、準備中サイトは `#`
- `category`: 今のところ `counter` / `daily` / `quiz` / `tool`
- `tags`: 検索や分類用の文字列配列。現状UIでは直接使ってないが、将来の拡張用に入れておく
- `added`: 公開日。`YYYY-MM-DD` 形式。未公開なら `null`
- `wip`: 準備中なら `true`

運用ルール:

- 公開済みサイト: `wip: false` かつ `url` は `#` 以外
- 準備中サイト: `wip: true` かつ `url: "#"`
- トップカードに出すだけで、常設ナビやフッターに載せるとは限らない
- `mikan-quiz` のような未実装サイトは、WIPカードとして先に載せてよい

形式確認だけしたい時は:

```bash
node tools/validate-sites.js
```

## Partialsの仕組み

各 `index.html` 内にマーカーを書くと、ビルド時に `_partials/` の中身や `apps/top/sites.json` のデータに置換される。nav・footer・brand・サイトカード一覧は1ヶ所直したら全サイト反映される。

```html
<!-- PARTIAL:nav active=fortune -->
<!-- /PARTIAL:nav -->

<!-- PARTIAL:footer -->
<!-- /PARTIAL:footer -->

<!-- SITES:cards -->
<!-- /SITES:cards -->
```

`active=KEY` は nav 専用で、`_partials/nav.html` の `<li data-key="KEY">` に `nav-active` クラスを付ける。KEYには英数字・アンダースコア・ハイフンが使える(例: `mikan-calc`)。`SITES:cards` は `apps/top/sites.json` を読んでカードHTMLを生成する(トップページ専用)。冪等なので何回ビルドしても同じ結果。

ビルド対象は `apps/**/index.html` に加えて `shared/404.html` も含む(`tools/build-partials.js` の `EXTRA_FILES` で明示指定)。

リポジトリ上は「マーカー入りの素のHTML」、サーバー上は「展開済みHTML」という住み分け。ローカルビルドすると対象ファイルが展開済みに書き換わるから、コミット前に `git checkout apps/ shared/404.html` で戻す。

## 新サブサイト追加時の手順

1. `node tools/create-site.js <site> "<title>" ["subtitle"]` でひな形を作る
   ```bash
   node tools/create-site.js mikan-quiz "みかんクイズ" "写真から柑橘品種を当てるクイズ"
   ```
   手で作る場合も `apps/<site>/index.html` / `style.css` / `script.js` の3点セットにする
2. `apps/top/sites.json` に新サイトのエントリを追加する。形式確認は `node tools/validate-sites.js`
3. `index.html` の `<head>` に共通CSS読み込みを入れる(`style.css`より前)
   ```html
   <link rel="stylesheet" href="/shared/shared.css">
   ```
4. nav と footer をマーカーに置き換え、必要なら brand も(フッター不要のサイトはマーカーごと省略可)
5. **`_partials/nav.html` の `<ul>` に新サイトのリンクを追加**
   - `data-key="<site>"` を必ず付ける(active判定で使う)
6. **`_partials/footer.html` の `<ul>` にも同じリンクを追加**
7. ページ固有の初期化は `script.js` で `onReady(initPage)` の形にする(`shared/nav.js` が読み込み済みなら使える)
8. ローカルで `node tools/build-partials.js` と `node tools/build-sitemap.js` を走らせて確認 → 展開済みHTMLだけ必要に応じて戻し、`apps/sitemap.xml` は更新分としてコミット

5と6は両方更新が必要。どっちか片方忘れがちなので注意。

この仕組みで `shared/404.html` のnav/footerにも自動反映される。404を手動で触る必要はない。

## デプロイ

`main` への push をトリガーに GitHub Actions が走る。

1. `node tools/build-partials.js` でマーカー展開
2. `node tools/build-sitemap.js` で sitemap.xml 生成
3. `apps/` を `/var/www/html/` に rsync (apps/ 自体は剥がれて配下のディレクトリが直接展開される)
4. `shared/` を `/var/www/html/shared/` に rsync

## インフラ

- VPS: DigitalOcean Droplet ($6/mo, Singapore)
- OS: Ubuntu 24.04 LTS
- Webサーバー: nginx 1.24
- TLS: certbot (Let's Encrypt)
- ドメイン: Name.com

## nginx設定メモ

サーバー側で手動設定した項目(リポジトリには含まれない)：

- `/etc/nginx/sites-available/wakayama.ninja` の server ブロック
  ```nginx
  error_page 404 /shared/404.html;
  ```
  ルートから `/top` への301リダイレクトも同ファイル内で設定済み。

- `/etc/nginx/nginx.conf` の `http` ブロック
  ```nginx
  server_tokens off;
  ```

設定変更時は `sudo nginx -t` でsyntax確認 → `sudo systemctl reload nginx`。

## ローカル確認

リポジトリのルートでサーバー起動。`apps/<site>/` の中で立てると `/shared/shared.css` が解決できんで崩れる。

```bash
python -m http.server 8000
```

ブラウザで `http://localhost:8000/apps/<site>/` にアクセス。404ページ単体の確認は `http://localhost:8000/shared/404.html`。スタイル反映されん時はまずスーパーリロード(`Ctrl+Shift+R`)。

## デザイン方針

- フォントは Noto Sans JP のみ
- メインカラーはみかんオレンジ(`#FF9900`)
- 背景色は和紙色(`#F7F5F0`)。カードの白が浮き上がるコントラストを優先
- ガラスモーフィズム・グラデーション乱用・過度なアニメは禁止
- モバイルファースト

### CSS変数の扱い

`shared/shared.css` の `:root` が**唯一の真実の源**。各サイトの `style.css` では再定義しない。特定サイトだけ色を変えたい場合のみ、そのサイトの `style.css` で個別に再定義する(カスケード上書き)。

詳細は `wakayama-ninja-ui` SKILL.md を参照。

## 運用メモ

- 機密情報は GitHub Secrets 管理、リポジトリには含めない
- 新機能は feature ブランチで開発してから main にマージ
- ビルド後は `git checkout apps/ shared/404.html` で展開済みファイルをコミットしないよう注意
- 静的サイト前提。動的機能が必要になったら FastAPI/Flask 導入を検討
