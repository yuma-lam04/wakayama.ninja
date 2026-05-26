# 柑橘交配ツリー (citrus-tree) — Codex 実装指示書

## 概要

柑橘品種の交配関係をインタラクティブなネットワーク図で表示するサブサイト。
パン（ドラッグ移動）・ズーム（拡大縮小）・検索（品種名でフォーカス移動）を備える。

サイトキー: `citrus-tree`
URL: `/citrus-tree`
カテゴリ: `tool`

---

## 前提ドキュメント

実装前に必ず以下を通読すること:

- `wakayama_ninja.md` — リポジトリ構成、ビルドフロー、運用ルール
- `wakayama-ninja-ui` SKILL.md — デザインシステム、CSS規約、アンチパターン

---

## ファイル構成

```
apps/citrus-tree/
├── index.html
├── style.css
├── script.js
└── citrus-data.js    # 品種ノード・交配エッジのデータ
```

### 共通アセット読み込み（順序厳守）

```html
<!-- CSS -->
<link rel="stylesheet" href="/shared/shared.css">
<link rel="stylesheet" href="style.css">

<!-- JS（bodyの末尾） -->
<script src="/shared/nav.js" defer></script>
<script src="citrus-data.js" defer></script>
<script src="script.js" defer></script>
```

### partialマーカー

```html
<!-- PARTIAL:brand -->
<!-- /PARTIAL:brand -->

<!-- PARTIAL:nav active=citrus-tree -->
<!-- /PARTIAL:nav -->

<!-- PARTIAL:footer -->
<!-- /PARTIAL:footer -->
```

---

## 使用ライブラリ

### Cytoscape.js

CDNから読み込む:

```html
<script src="https://cdnjs.cloudflare.com/ajax/libs/cytoscape/3.30.4/cytoscape.min.js"></script>
```

選定理由:
- ネットワークグラフ専用ライブラリ
- パン・ズームが標準搭載
- ノード検索 → `cy.getElementById()` でフォーカス移動が容易
- 有向グラフ（親→子のエッジ）との相性が良い
- CDN配信で静的サイトに適合

---

## データ設計 (`citrus-data.js`)

### 構造

```js
const CITRUS_DATA = {
  nodes: [
    {
      id: "satsuma",
      name: "温州みかん",
      nameEn: "Satsuma Mandarin",
      reading: "うんしゅうみかん",
      type: "mandarin",       // 後述の分類
      origin: "japan",        // japan | usa | other
      era: "ancient",         // ancient | modern | contemporary
      description: "日本を代表する柑橘。宮川早生・興津早生など多数の系統を含む",
      parentUnknown: false
    },
    // ...
  ],
  edges: [
    {
      source: "satsuma",       // 親（種子親 or 花粉親）
      target: "kiyomi",        // 子
      role: "seed"             // seed（種子親）| pollen（花粉親）| unknown
    },
    // ...
  ]
};
```

### ノード分類 (`type`)

| type | 説明 | ノード色の目安 |
|------|------|-------------|
| `ancestor` | 原種（シトロン、ブンタン、マンダリン、パペダ） | `--wa-green` 系 |
| `mandarin` | みかん・マンダリン類 | `--wa-orange` 系 |
| `orange` | オレンジ類 | オレンジ濃いめ |
| `tangor` | タンゴール（みかん×オレンジ） | `--wa-orange-light` |
| `tangelo` | タンゼロ（みかん×ブンタン/グレープフルーツ） | 黄色系 |
| `lemon` | レモン・ライム類 | 黄色〜黄緑 |
| `grapefruit` | グレープフルーツ類 | 薄黄 |
| `pomelo` | ブンタン類 | 薄緑〜黄 |
| `yuzu` | ゆず・香酸柑橘類 | 黄緑 |
| `virtual` | 中間母本（口之津○号等） | 白い破線囲み |
| `other` | その他・分類困難 | `--wa-gray` |

追加のノード属性:
- `wakayama: true` — 和歌山に関係が深い品種。水色の囲み線で視覚的に区別
- `family: "kiyomi"` — 清見ファミリーに属する品種
- `virtual: true` — 中間母本の仮想ノード
- `parentUnknown: true` — 親が不明な品種
- `images: [{ src, alt, caption }]` — 画像がある品種のみ、詳細パネルに画像タブを表示

### 時代分類 (`era`)

| era | 説明 |
|-----|------|
| `ancient` | 原種・自然交雑種（紀州みかん、ゆずなど歴史的品種） |
| `modern` | 20世紀の育種品種（清見、ポンカンなど） |
| `contemporary` | 清見以降の交配品種（せとか、不知火、はるみなど） |

---

## 初期データセット

以下は調査済みの交配関係。データソースは農研機構の品種登録情報、および学術論文に基づく。

### 原種・基盤品種

| id | name | type | 備考 |
|----|------|------|------|
| `citron` | シトロン | ancestor | 原種 |
| `pomelo` | ブンタン（文旦） | ancestor | 原種。ザボンとも |
| `mandarin` | マンダリン | ancestor | 原種。広義のみかん祖先 |
| `papeda` | パペダ | ancestor | 原種。耐寒性が高い |
| `kishu` | 紀州みかん（小みかん） | mandarin | 日本古来の品種。温州みかんの祖先候補 |
| `kunenbo` | 九年母 | mandarin | 中国経由で渡来。温州みかんの片親とされる |
| `satsuma` | 温州みかん | mandarin | 紀州みかん系統の偶発実生。日本の代表柑橘 |
| `miyagawa-wase` | 宮川早生 | mandarin | 温州みかんの枝変わり。清見の種子親 |
| `okitsu-wase` | 興津早生 | mandarin | 宮川早生×カラタチの交配（台木用途もあり） |
| `king` | キングマンダリン | mandarin | 大果のマンダリン |
| `mediterranean-mandarin` | 地中海マンダリン | mandarin | ヨーロッパ系マンダリン |
| `willow-leaf` | ウィローリーフマンダリン | mandarin | 地中海マンダリンの一種 |
| `ponkan` | ポンカン | mandarin | インド原産。清見ファミリーの重要な親 |

### オレンジ・グレープフルーツ系

| id | name | type | 備考 |
|----|------|------|------|
| `sweet-orange` | スイートオレンジ | orange | マンダリン×ブンタンの古代交雑 |
| `trovita` | トロビタオレンジ | orange | ワシントンネーブルの実生。清見の花粉親 |
| `bitter-orange` | ダイダイ（ビターオレンジ） | orange | マンダリン×ブンタンの交雑 |
| `navel` | ネーブルオレンジ | orange | スイートオレンジの枝変わり |
| `grapefruit` | グレープフルーツ | grapefruit | スイートオレンジ×ブンタンの自然交雑 |

### レモン・ライム・香酸柑橘

| id | name | type | 備考 |
|----|------|------|------|
| `lemon` | レモン | lemon | シトロン×ビターオレンジの交雑 |
| `lime` | ライム | lemon | シトロン×パペダ系の交雑 |
| `yuzu` | ゆず | yuzu | マンダリン×イチャンパペダの自然交雑 |
| `ichang-papeda` | イチャンパペダ | ancestor | パペダの一種。ゆずの片親 |
| `sudachi` | すだち | yuzu | ゆず×温州みかんの偶発交雑とされる |
| `kabosu` | かぼす | yuzu | ゆず系の偶発実生 |
| `jabara` | じゃばら | yuzu | ゆず×九年母の自然交雑（和歌山県北山村原産） |

### 清見ファミリー（第1世代）

| id | name | type | 交配 | 備考 |
|----|------|------|------|------|
| `kiyomi` | 清見 | tangor | 宮川早生 × トロビタオレンジ | 1949年交配、1979年登録。日本交配柑橘の起点 |
| `shiranuhi` | 不知火（デコポン） | tangor | 清見 × ポンカン | 1972年交配。通称デコポン |
| `harumi` | はるみ | tangor | 清見 × ポンカン | 不知火の姉妹品種 |
| `haruka` | はるか | tangelo | 日向夏の自然交雑実生 | 清見ファミリーではないが同時代 |
| `encore` | アンコール | mandarin | キング × 地中海マンダリン | アメリカ育成。せとかの親 |
| `marcotte` | マーコット | tangor | 不明（みかん類×オレンジ類の交雑種） | アメリカ育成。正確な親は不明 |

### 清見ファミリー（第2世代）

| id | name | type | 交配 | 備考 |
|----|------|------|------|------|
| `setoka` | せとか | tangor | (清見×アンコール No.2) × マーコット | 1984年交配、2001年登録 |
| `reikou` | 麗紅 | tangor | (清見×アンコール No.5) × マーコット | せとかの姉妹品種。系統番号が異なる |
| `harehime` | はれひめ | tangor | (清見×オセオラ) × 宮川早生 | 2004年登録 |
| `tsunokagayaki` | 津之輝 | tangor | (清見×興津早生) × アンコール | 2007年登録 |
| `amakusa` | 天草 | tangor | (清見×興津早生) × ページ | タンゴール |
| `tsunoka` | 津之香 | tangor | 清見 × 興津早生 | |
| `sweet-spring` | スイートスプリング | tangelo | 上田温州 × はっさく | |
| `mihaya` | みはや | tangor | (津之輝の兄弟) No.14 × 清見のオープン種子 | 2012年登録。津之輝の兄弟系統を親に持つ |
| `asumi` | あすみ | tangor | (興津早生×トロビタオレンジ) × はるみ | 2012年登録 |

### 清見ファミリー（第3世代以降・県育成品種等）

| id | name | type | 交配 | 備考 |
|----|------|------|------|------|
| `beni-madonna` | 紅まどんな（愛媛果試第28号） | tangor | 南香 × 天草 | 愛媛県育成。第3世代 |
| `kanpei` | 甘平 | tangor | 西之香 × ポンカン | 愛媛県育成 |
| `nankou` | 南香 | tangor | 清見 × ポンカン | 紅まどんなの親 |

### その他の重要品種

| id | name | type | 交配 | 備考 |
|----|------|------|------|------|
| `hassaku` | はっさく | tangelo | ブンタン系の偶発実生 | 和歌山県原産 |
| `iyokan` | いよかん（伊予柑） | tangor | 偶発実生（ゲノム解析で親推定進行中） | |
| `natsudaidai` | 夏みかん（夏代々） | pomelo | ブンタン系偶発実生 | |
| `hyuganatsu` | 日向夏 | other | ゆずの偶発実生とされる | |
| `kinokuni` | 紀の国みかん | mandarin | 紀州みかん系 | 和歌山の地域品種 |
| `page` | ページ | tangelo | ミネオラ × クレメンティン | アメリカ育成 |
| `osceola` | オセオラ | tangor | クレメンティン × オーランド | アメリカ育成 |
| `seminole` | セミノール | tangelo | ダンカングレープフルーツ × ダンシータンジェリン | |
| `ueda-unshu` | 上田温州 | mandarin | 温州みかんの系統 | |
| `nishinoka` | 西之香 | tangor | 清見 × トロビタオレンジ | 甘平の親 |

### エッジ一覧（親→子）

```
# 原種 → 基盤品種
mandarin → sweet-orange (seed)
pomelo → sweet-orange (pollen)
mandarin → bitter-orange (seed)
pomelo → bitter-orange (pollen)
citron → lemon (seed)
bitter-orange → lemon (pollen)
sweet-orange → grapefruit (seed)
pomelo → grapefruit (pollen)
citron → lime (seed)
papeda → lime (pollen)
mandarin → yuzu (seed)
ichang-papeda → yuzu (pollen)
sweet-orange → navel (枝変わり)

# 温州みかん系
kishu → satsuma (推定祖先)
kunenbo → satsuma (推定祖先)
satsuma → miyagawa-wase (枝変わり)

# 清見ファミリー 第1世代
miyagawa-wase → kiyomi (seed)
trovita → kiyomi (pollen)
kiyomi → shiranuhi (seed)
ponkan → shiranuhi (pollen)
kiyomi → harumi (seed)
ponkan → harumi (pollen)
king → encore (seed)
mediterranean-mandarin → encore (pollen)
kiyomi → nankou (seed)
ponkan → nankou (pollen)

# 清見ファミリー 第2世代
kiyomi → setoka (seed, 中間母本経由)
encore → setoka (seed, 中間母本経由)
marcotte → setoka (pollen)
kiyomi → reikou (seed, 中間母本経由)
encore → reikou (seed, 中間母本経由)
marcotte → reikou (pollen)
kiyomi → harehime (seed, 中間母本経由)
osceola → harehime (seed, 中間母本経由)
miyagawa-wase → harehime (pollen)
kiyomi → tsunokagayaki (seed, 中間母本経由)
okitsu-wase → tsunokagayaki (seed, 中間母本経由)
encore → tsunokagayaki (pollen)
kiyomi → amakusa (seed, 中間母本経由)
okitsu-wase → amakusa (seed, 中間母本経由)
page → amakusa (pollen)
kiyomi → tsunoka (seed)
okitsu-wase → tsunoka (pollen)
kiyomi → nishinoka (seed)
trovita → nishinoka (pollen)

# 清見ファミリー 第3世代
nankou → beni-madonna (seed)
amakusa → beni-madonna (pollen)
nishinoka → kanpei (seed)
ponkan → kanpei (pollen)

# その他
ueda-unshu → sweet-spring (seed)
hassaku → sweet-spring (pollen)
yuzu → hyuganatsu (推定)
yuzu → sudachi (推定)
satsuma → sudachi (推定)
yuzu → jabara (推定)
kunenbo → jabara (推定)
```

**注意**: せとか・麗紅・はれひめ・津之輝・天草のような「中間母本を経由する」交配は、UIでは以下のいずれかで表現する:

- **推奨**: 中間母本（例: 口之津37号 = 清見×アンコール No.2）を非表示の仮想ノードとして配置し、清見→仮想ノード→せとか のように2段階で接続する
- **簡易**: 清見→せとか、アンコール→せとか、マーコット→せとか と3本のエッジを直接引く（情報量は落ちるが視覚的にシンプル）

実装者の判断に委ねるが、中間母本を仮想ノードにする方が正確。仮想ノードはラベルを小さくし、スタイルで区別する。

---

## UI仕様

### レイアウト

```
┌──────────────────────────────────────┐
│ [brand]                              │
│ [nav]                                │
├──────────────────────────────────────┤
│ ヘッダー: 柑橘交配ツリー              │
│ サブタイトル: みかんの家系図           │
├──────────────────────────────────────┤
│ ┌──────────────────────────────────┐ │
│ │ 検索バー [品種名を検索...]        │ │
│ │ フィルター: [全て] [原種] [清見F] │ │
│ ├──────────────────────────────────┤ │
│ │                                  │ │
│ │    Cytoscape.js 描画エリア        │ │
│ │    （パン・ズーム可能）            │ │
│ │                                  │ │
│ │                                  │ │
│ ├──────────────────────────────────┤ │
│ │ ズームコントロール [+][-][リセット]│ │
│ └──────────────────────────────────┘ │
├──────────────────────────────────────┤
│ [footer]                             │
└──────────────────────────────────────┘
```

### キャンバス（Cytoscape.js 描画エリア）

- 高さ: `calc(100vh - 200px)` 程度（ヘッダー・検索バー分を引く）。最低 `400px`
- 背景: `--wa-bg` と同じか、わずかに薄い色
- ボーダー: `1px solid var(--wa-gray-light)` 程度。主張しすぎない
- `border-radius: 8px`

### ノードスタイル

- 形状: 楕円（Cytoscape.jsの `ellipse`）
- サイズ: `type` によって変える
  - `ancestor`: やや大きめ（50×50）
  - その他: 標準（40×40）
- ラベル: 品種名（日本語）を表示。フォントは Noto Sans JP
- 色: 前述の `type` 対応カラーに従う。CSS変数を使えるならそうする
- 選択状態: ボーダー太くする or 影を付ける（グロー禁止、派手な光彩禁止）

### エッジスタイル

- 有向線: 矢印付き（親→子の方向）
- 色: `--wa-gray` 系。薄めで主張しすぎない
- `seed` 親と `pollen` 親で線種を変えると見やすい（実線/破線など）。ただし必須ではない

### 検索バー

- 位置: キャンバスの上、またはキャンバス内の左上にオーバーレイ
- 入力: テキストフィールド。プレースホルダー「品種名を検索...」
- 動作: 入力に応じてインクリメンタルサーチ（`name` と `reading` を対象）
- ヒット時: 該当ノードにアニメーション付きでパン＆ズーム（`cy.animate()`）、ノードをハイライト
- 候補リスト: 入力中にドロップダウンで候補表示（5件程度）

### フィルター（任意・あれば嬉しい）

- ボタン or チップで切り替え:
  - 全て表示
  - 原種のみ
  - みかん類
  - 香酸柑橘
  - 20世紀（modern）
  - 清見以降（contemporary）
  - 清見ファミリー（family: kiyomi）
  - 和歌山関連（wakayama: true）
  - 推定含む（unknown ロールのエッジを含むノード）
- フィルター時: 該当しないノードをフェードアウト（非表示ではなく半透明）

### ズームコントロール

- [+][-] ボタン: キャンバスの右下に配置
- [リセット] ボタン: 全体が収まるビューに戻す（`cy.fit()`）
- ピンチズーム（モバイル）、マウスホイールズーム（PC）は Cytoscape.js 標準で有効

### ノードタップ（クリック）時

- サイドパネル or ポップオーバーで品種詳細を表示:
  - 品種名（日本語）
  - 英名
  - 分類（タンゴール、マンダリン等）
  - 時代
  - 由来
  - 親品種（クリックでその親ノードにフォーカス移動）
  - 子品種一覧（あれば）
  - 説明文
  - **情報/画像タブ切替**: ノードに `images` 配列がある場合のみ画像タブを表示
- モバイル: 下からスライドアップするパネル
- PC: 右サイドパネル or ノード近くのポップオーバー

### 集中表示ボタン

ヘッダーやフッターを隠し、グラフエリアを広く使うモード。`集中表示` ボタンでトグル。

### 凡例パネル

`<details>` 要素で開閉可能な凡例パネル。以下を表示:

- ノードの色の意味（原種、みかん類、タンゴール、香酸、中間母本、和歌山囲み）
- 線の種類（実線=種子親、破線=花粉親、点線=推定、青破線=枝変わり）
- 読み方の説明

### 出典・参考文献パネル

`<details>` 要素で開閉可能な出典パネル。農研機構の品種登録情報、UCR Citrus Variety Collection 等の参考リンクを表示。

### レイアウトアルゴリズム

Cytoscape.js のレイアウトは以下を推奨:

- **`dagre`**（有向非巡回グラフ用レイアウト）が最適
  - CDN: `https://cdnjs.cloudflare.com/ajax/libs/cytoscape-dagre/2.5.0/cytoscape-dagre.min.js`
  - 依存: `https://cdnjs.cloudflare.com/ajax/libs/dagre/0.8.5/dagre.min.js`
  - 設定: `rankDir: 'TB'`（上から下に流れる）
- 原種が上、最新品種が下に来る自然な配置

---

## モバイル対応

- キャンバスは画面幅いっぱい（`width: 100%`）
- 検索バーはキャンバス上に固定オーバーレイ
- タッチ操作:
  - 1本指ドラッグ: パン
  - ピンチ: ズーム
  - タップ: ノード選択 → 詳細表示
- ズームボタンはモバイルでもアクセス可能な位置に配置
- フィルターチップは横スクロール可能に

---

## デザイン制約（wakayama-ninja-ui準拠）

- フォント: Noto Sans JP のみ
- カラー: `shared.css` のCSS変数を使用。`:root` の再定義はしない
- 背景: `--wa-bg`（`#F7F5F0`）
- グラスモーフィズム禁止
- グラデーション乱用禁止
- 過度なアニメーション禁止（ノードフォーカス時のパンアニメは OK）
- ボーダーラディウス: `8px` 以下
- ダークモード: 不要
- `shared.css` の既存コンポーネント（`.btn-primary`、`.site-header` 等）を活用

---

## ビルド・デプロイ関連の対応

### sites.json への追加エントリ

```json
{
  "key": "citrus-tree",
  "title": "柑橘交配ツリー",
  "icon": "🍊",
  "description": "みかんの家系図。柑橘品種の交配関係をインタラクティブに探索できる",
  "url": "/citrus-tree",
  "category": "tool",
  "tags": ["柑橘", "みかん", "品種", "交配", "系統図"],
  "added": "2026-04-26",
  "wip": false
}
```

### ナビ・フッターへの追加

公開済み。`_partials/nav.html` と `_partials/footer.html` に登録済み。

### ビルド確認

```bash
node tools/build-partials.js apps/citrus-tree
python -m http.server 8000  # リポジトリルートで実行
# http://localhost:8000/apps/citrus-tree/ で確認
```

---

## 実装の優先順位

### Phase 1（必須）

1. `citrus-data.js` にノード・エッジデータを定義
2. Cytoscape.js + dagre レイアウトでグラフ描画
3. パン・ズーム動作
4. ノードのタイプ別カラーリング
5. ノードタップで品種名・分類・親品種を表示

### Phase 2（重要）

6. 検索バー（インクリメンタルサーチ → フォーカス移動）
7. ズームコントロールボタン（+/-/リセット）
8. モバイル対応（タッチ操作、レスポンシブ）

### Phase 3（あれば嬉しい）

9. フィルター機能（原種のみ / 清見ファミリーのみ等）
10. エッジの種子親・花粉親の視覚的区別
11. ノード詳細パネルから親・子ノードへのリンク移動
12. 中間母本の仮想ノード表示

---

## データの正確性について

- 農研機構の品種登録情報に基づく交配関係はほぼ確実
- 古い偶発実生品種（はっさく、いよかん等）は「推定」とマークしている
- マーコットのように正確な親が不明な品種は `parentUnknown: true` で明示
- データの追加・修正は `citrus-data.js` のみで完結する設計にしておくこと

---

## トーン

- 「静かにボケる」は今回抑えめでOK。情報サイト寄りの誠実なトーン
- ただし、ヘッダーのサブタイトル「みかんの家系図」のような軽さは維持
- ノードの説明文で「柑橘の大トロ」（せとか）のような通称を入れるのは良い
