# Archived labs materials

このディレクトリには、公開中のlabsから退避した教材を保存しています。`archive/` はデプロイ元ではないため、ここにある教材は `labs.wakayama.ninja` から配信されません。

## Archived contents

- `pipeline/` - former `labs/pipeline/` CPUパイプライン
- `datapath/` - former `labs/datapath/` データパス
- `cache/` - former `labs/cache/` キャッシュ方式
- `virtual-memory/` - former `labs/virtual-memory/` 仮想記憶
- `hash-table/` - former `labs/hash-table/` ハッシュテーブル
- `knapsack/` - former `labs/knapsack/` ナップサック問題
- `string-matching/` - former `labs/string-matching/` 文字列照合
- `scheduling/` - former `labs/scheduling/` プロセススケジューリング
- `test_labs_step_play.js` - former `tests/labs-step-play.test.js`。キャッシュ方式とCPUパイプラインの手動・自動再生を検証する専用テスト

## Restore map

各教材を公開に戻すときは、対象ディレクトリを `archive/labs/<key>/` から `labs/<key>/` へ移動する。

1. `archive/labs/test_labs_step_play.js` を `tests/labs-step-play.test.js` へ戻す（CPUパイプラインまたはキャッシュ方式を戻す場合）。
2. 公開する教材を `labs/sites.json` に追加する。
3. 常設ナビに載せる場合は `_partials/labsNav.html` を更新する。
4. カテゴリを戻す場合は、`tools/site-metadata.js` と `labs/index.html` のカテゴリ選択肢も戻す。
5. `npm run generate` を実行し、トップカード、展開済みナビ、`labs/sitemap.xml` を更新する。
6. `npm run verify` と `npm run build:deploy` を実行し、配信ツリーを確認する。
