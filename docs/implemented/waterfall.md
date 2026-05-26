# 那智の滝 VR

Codex 向けハンドオフ用スペック。判断に迷ったらこのファイルの記述を優先すること。

---

## 1. 概要

那智の滝（落差 133 m・幅 13 m）を実寸スケールで体験できる WebXR ページ。
VR ヘッドセット（Meta Quest 3 想定）で没入体験、デスクトップではマウスドラッグで 3D シーンを見回せるフォールバックを提供する。

**トーン**: 真面目な見た目で「ただ滝があるだけ」。解説パネルが浮いていて、滝の音がして、それだけ。移動もインタラクションもない。静かにボケる。

---

## 2. ファイル構成

```
apps/waterfall/
├── index.html      # 2Dページ + A-Frame シーン
├── style.css       # 2Dページ用スタイル（VR空間には影響しない）
├── script.js       # A-Frame コンポーネント登録・初期化
└── waterfall.mp3   # 滝の環境音（ユーザーが別途配置。なくても動作すること）
```

`waterfall.mp3` は開発者が別途用意してリポジトリに配置する。Codex はこのファイル名を前提にコードを書くこと。ファイルが存在しない場合はエラーにならず、音なしで動作すること。

---

## 3. 技術スタック

- **A-Frame** (CDN から読み込み)
  - `<script src="https://aframe.io/releases/1.6.0/aframe.min.js"></script>`
  - バージョンは 1.6.0 を指定。将来の破壊的変更を避けるため固定する
- **外部 3D モデルの読み込みなし** — すべてプリミティブ（box, cylinder, plane, sphere, circle, torus, ring）とアニメーションで構成する
- **パーティクルシステムコンポーネントは使用しない** — 当初のスペックでは `aframe-particle-system-component` の使用を想定していたが、実装ではプリミティブの `<a-plane>` + `animation` 属性で落下する水筋を表現する方式を採用した
- フレームワーク・バンドラー不要。プレーン HTML/CSS/JS のみ

---

## 4. 共通アセット・パーシャル

既存の wakayama.ninja サイト群と同じ構成に従う。

### HTML head

```html
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>那智の滝 VR | wakayama.ninja</title>
<meta name="description" content="落差133mの那智の滝を実寸スケールでVR体験">
<meta property="og:title" content="那智の滝 VR">
<meta property="og:description" content="落差133mの那智の滝を実寸スケールでVR体験">
<meta property="og:url" content="https://wakayama.ninja/waterfall">
<meta property="og:type" content="website">
<meta property="og:image" content="https://wakayama.ninja/shared/og-image.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="https://wakayama.ninja/shared/og-image.png">
<link rel="canonical" href="https://wakayama.ninja/waterfall">
<link rel="icon" href="/shared/favicon.png" type="image/png">
<link rel="icon" href="/shared/favicon-32.png" type="image/png" sizes="32x32">
<link rel="icon" href="/shared/favicon-192.png" type="image/png" sizes="192x192">
<link rel="apple-touch-icon" href="/shared/apple-touch-icon.png">
<meta name="theme-color" content="#FF9900">
```

JSON-LD 構造化データも含めること（`@type: "WebPage"`, `name: "那智の滝 VR"` 等）。

### CSS 読み込み順

```html
<link rel="stylesheet" href="/shared/shared.css">
<link rel="stylesheet" href="style.css">
```

### JS 読み込み順

```html
<script src="https://aframe.io/releases/1.6.0/aframe.min.js"></script>
<script src="/shared/nav.js" defer></script>
<script src="script.js" defer></script>
```

A-Frame は `defer` なしで head またはbody先頭で読み込む（`<a-scene>` のパース前に必要）。パーティクルシステムコンポーネントの CDN 読み込みは不要。

### パーシャルマーカー

```html
<!-- PARTIAL:nav active=waterfall -->
<!-- /PARTIAL:nav -->

<!-- PARTIAL:footer -->
<!-- /PARTIAL:footer -->
```

### Brand ラベル

```html
<!-- PARTIAL:brand -->
<!-- /PARTIAL:brand -->
```

---

## 5. ページ構成（2D / VR前）

VR に入る前は通常の Web ページとして表示する。レイアウトは他サイト（fortune, kenmindo 等）と同じトーン。

### 構成要素（上から順に）

1. **グローバルナビ**（パーシャル）
2. **Brand ラベル**（パーシャル）
3. **ヘッダー**
   - タイトル: 「那智の滝 VR」
   - サブタイトル: 「落差133m、日本一の直瀑を実寸で体験する」
4. **3D プレビュー領域**
   - A-Frame の `<a-scene>` を `embedded` 属性付きで表示
   - ページ内にインライン表示（全画面ではない）
   - マウスドラッグで見回し可能
   - 幅: コンテンツ幅いっぱい（`max-width: 48rem` 内）
   - 高さ: `400px`（モバイル `300px`）
5. **VR 開始ボタン**
   - A-Frame 組み込みの VR ボタンを使用（`<a-scene vr-mode-ui="enabled: true">`）
   - 追加で `btn-primary` スタイルの「VRで体験する」ボタンを配置し、クリックで `scene.enterVR()` を呼ぶ
   - VR 非対応ブラウザではボタンを非表示にし、「お使いのブラウザはVRに対応していません。3Dプレビューをお楽しみください。」と表示
6. **グローバルフッター**（パーシャル）

### VR モード中

- VR 進入後は `<a-scene>` が全画面になり、DOM 上のナビ・フッター等は自動的に非表示になる
- VR から戻ると元の 2D ページ表示に復帰する

---

## 6. VR シーン仕様

### 6.1 座標系とスケール

- A-Frame のデフォルト: 1 単位 = 1 メートル
- Y 軸が上方向
- プレイヤーは地面（Y = 0）に立つ

### 6.2 プレイヤー初期位置

- 位置: 滝壺のすぐ前。滝の水が落ちる面から **15〜20m** 離れた正面
- 向き: 滝を正面に見る（やや見上げる構図）
- 移動なし（WASD 移動、テレポート等は無効化する）
- VR コントローラーは見回し（頭の回転）のみ

```html
<a-camera position="0 1.6 18" look-controls wasd-controls-enabled="false">
</a-camera>
```

※ Y=1.6 は平均的な目の高さ

### 6.3 滝本体

- **落差**: 133m（Y 方向に 133 ユニット）
- **幅**: 13m
- **構造**: 垂直の岩壁面に沿って水が流れ落ちるイメージ
- **岩壁**: 滝の背面に暗い岩色（`#3a3a3a` 〜 `#555`）の `<a-plane>` または `<a-box>` を配置
  - 幅: 30m 程度（滝より左右に広がる）
  - 高さ: 140m 程度（滝の落差より少し高い）
- **水流表現**: パーティクルシステムで実装（後述 6.5）

### 6.4 環境

最低限の背景要素のみ。リアルな地形再現はしない。

- **地面**: 大きな `<a-plane>` を Y=0 に配置。暗い緑〜茶色（`#2d4a2e` 等）。`rotation="-90 0 0"`
- **空**: `<a-sky>` で薄い青〜白のグラデーション。色は `#87CEEB`（上部）系。単色でも可
- **滝壺**: 地面レベルに円形の水面を表現。`<a-circle>` を水平配置、半透明の青（`#2B7A9E`, opacity 0.6）
  - 半径: 8〜10m
  - 位置: 滝の真下
- **霧・ミスト（任意）**: 滝壺付近に薄い白のフォグ効果。A-Frame の `<a-scene fog>` で軽く。なくても可

### 6.5 水流表現（プリミティブアニメーション方式）

当初のスペックではパーティクルシステムを想定していたが、実装では A-Frame のプリミティブと `animation` 属性で水流を表現する方式を採用した。

**メインの滴表現**:
- 大きな半透明の `<a-plane>` で全体の水シートを構成（幅13m、高さ132m、占有率高め）
- 複数の細長い `<a-plane>`（`.falling-drop`）を配置し、`animation` 属性で上から下へループ落下させる
- 各滴は幅00.3〜0.5m、高さ16〜26mの細長い平面
- 色は白〜薄い水色（`#FFFFFF`, `#CFEFFF`, `#D9F2FF`, `#B0D4E8`）、半透明
- 各滴に異なる `dur`（2500〜3600ms）と `delay` を設定し、自然なバラつきを出す
- `easing: linear` で等速落下

**滅壺の水面表現**:
- 複数の `<a-circle>` を同心円状に配置し、濃い青から深い青へのグラデーションを表現
- `<a-torus>` で水面の波紋を表現
- `<a-ring>` で水しぶきの広がりを表現
- 滅壺前方に半透明の `<a-plane>` で水しぶきのミストを表現

### 6.6 情報パネル

VR 空間内に浮かぶ解説パネル。`<a-text>` または `<a-plane>` + テキストで実装。

- **位置**: プレイヤーの正面やや左 or 右、目線の高さ（Y = 1.5〜2.0m）
- **向き**: プレイヤーに正対（ビルボードではなく固定角度でOK）
- **内容**:
  ```
  那智の滝（那智大滝）
  落差: 133m
  幅:   13m
  日本三名瀑のひとつ
  ```
- **見た目**: 半透明の暗い背景パネルに白文字。控えめなサイズ。主張しすぎない
- **フォント**: A-Frame デフォルトで可（日本語が出ない場合は英語表記にフォールバック）

**日本語フォント対応について**:
A-Frame の `<a-text>` は MSDF フォントを使うため、デフォルトでは日本語が表示できない。以下の優先順位で対応:

1. **推奨**: `<a-entity>` に `text` コンポーネントではなく、HTML テクスチャ（`<a-plane>` に Canvas テクスチャを貼る）で日本語を描画
2. **代替**: 全文を英語で表記（`Nachi Falls / Drop: 133m / Width: 13m / One of Japan's Three Famous Waterfalls`）
3. いずれにせよ、日本語が文字化けしたまま表示される状態は不可

### 6.7 環境音

- ファイル: `waterfall.mp3`（`apps/waterfall/` に配置前提）
- `<a-sound>` または `<a-entity sound="...">` で再生
- ループ再生: `loop: true`
- 自動再生: `autoplay: true`（ブラウザのオートプレイポリシーにより、VR進入時 or ユーザー操作後に再生開始される想定）
- 位置音源: 滝の中腹あたり（Y = 60〜70m, Z = 滝の面）に配置し、距離減衰させる
- **ファイルが存在しない場合**: `<a-sound>` の読み込みエラーでページが壊れないこと。コンソールに警告は出てもよいが、シーンは正常に表示されること

### 6.8 ライティング

- 環境光（`<a-light type="ambient">`）: 柔らかめ（intensity 0.6〜0.8）
- 指向性ライト（`<a-light type="directional">`）: 上方やや手前から。太陽光のイメージ
- 過度に暗くしない。滝全体が視認できること

---

## 7. デスクトップフォールバック

- `<a-scene embedded>` でページ内にインライン表示
- マウスドラッグで視点回転（A-Frame の `look-controls` デフォルト動作）
- WASD 移動は無効（`wasd-controls-enabled="false"`）
- VR ボタン非対応時はプレビュー領域で 3D シーンを楽しめる

---

## 8. パフォーマンス指針

- パーティクル数はデバイス負荷を考慮して調整可能にしておく
- Quest 3 ブラウザでの 72fps 維持を目標
- 外部テクスチャ画像は使用しない（プリミティブの色のみ）
- `<a-scene>` に `renderer="antialias: true; colorManagement: true"` を推奨

---

## 9. sites.json エントリ

```json
{
  "key": "waterfall",
  "title": "那智の滴 VR",
  "icon": "🏔️",
  "description": "落差133mの那智の滴を実寸スケールでVR体験",
  "url": "/waterfall",
  "category": "vr",
  "tags": ["VR", "那智の滴", "和歌山", "WebXR"],
  "added": "2026-05-02",
  "wip": false
}
```

---

## 10. カテゴリ `vr` 新設に伴う変更

### shared.css

既存のカテゴリラベル色定義に追加:

```css
.card-meta-chip--vr {
  background: #E3F2F8;
  color: #2B7A9E;
}
```

（`--wa-sea-light` / `--wa-sea` の既存変数を使う）

### validate-sites.js

カテゴリ許可リスト（`VALID_CATEGORIES` 等）に `"vr"` を追加する。

### build-partials.js

カテゴリ表示ラベルのマッピングに追加（もしハードコードされている場合）:

```
vr → VR
```

---

## 11. ナビ・フッター

公開済み。`_partials/nav.html` と `_partials/footer.html` に登録済み。

---

## 12. やらないこと（スコープ外）

- 移動（テレポート、歩行、WASD）
- コントローラーによるインタラクション（掴む、触る、ボタン操作）
- リアルな地形・植生の再現
- 外部 3D モデル（.glb, .obj 等）の読み込み
- マルチプレイヤー
- スコア、実績、ゲーム要素
- VR 専用ポータルページ（将来課題）
- conveyor belt 的な演出

---

## 13. 実装チェックリスト

- [ ] `apps/waterfall/` に index.html / style.css / script.js を作成
- [ ] A-Frame 1.6.0 を CDN から読み込み
- [ ] プリミティブ + animation 属性で落下する水筋を表現
- [ ] 岩壁・地面・空の最低限の環境を配置
- [ ] 滅壺に水面表現（circle, torus, ring で構成）
- [ ] 滅壺の水しぶき・ミスト表現
- [ ] 情報パネル（日本語 or 英語フォールバック）
- [ ] 環境音（waterfall.mp3、ファイル欠損時もエラーにならない）
- [ ] デスクトップ: embedded モードで 3D プレビュー表示
- [ ] デスクトップ: マウスドラッグで視点回転
- [ ] VR: Quest 3 ブラウザから VR モード進入可能
- [ ] VR: 移動無効化（視点回転のみ）
- [ ] VR 非対応時のフォールバックメッセージ表示
- [ ] OGP タグ・JSON-LD 構造化データ
- [ ] パーシャルマーカー（nav active=waterfall, footer, brand）
- [ ] shared.css / nav.js の読み込み
- [ ] sites.json にエントリ追加（wip: true）
- [ ] shared.css に `.card-meta-chip--vr` スタイル追加
- [ ] validate-sites.js に `vr` カテゴリ追加
- [ ] nav.html / footer.html にリンク追加
