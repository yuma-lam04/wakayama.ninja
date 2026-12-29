# 那智御瀧　第二稿

[初稿](../README.md)と同じ4台のカメラを使った静止画用のシーン。Blender 5.3.1 の Cycles で作成。1単位は1m。落差と滝口の幅は[熊野那智大社の案内](https://kumanonachitaisha.or.jp/pavilion/waterfall/?id=pavilion-top)を、見え方は[和歌山県公式観光サイトの写真](https://www.wakayama-kanko.or.jp/spots/detail_491.html)を参考にした。地形と鳥居の配置は見た目からの推定。

## 見比べる

| 構図 | 初稿 | 第二稿 |
| --- | --- | --- |
| 01 全景 | [初稿の全景](../renders/Nachi.png) | [第二稿の全景](renders/Nachi.png) |
| 02 滝壺 | [初稿の滝壺](../renders/Basin.png) | [第二稿の滝壺](renders/Basin.png) |
| 03 銚子口 | [初稿の滝口](../renders/Shimenawa.png) | [第二稿の滝口](renders/Shimenawa.png) |
| 04 鳥居越し | [初稿の鳥居](../renders/Torii.png) | [第二稿の鳥居](renders/Torii.png) |

## 編集する

Nachi_II.blend を開いて F12 で全景を描画する。保存時の設定は 1440 × 1920、36 サンプル。別の構図にする場合は「09 朝の光と構図」でカメラを選択し、3Dビューで Ctrl + テンキー0。03 は横位置での描画を想定している。操作が重いときは「06 那智原始林」を目のアイコンで一時的に隠す。ソリッド表示では水煙の透明感や濡れた岩の反射は確認できない。

- 「04 一の瀧」「10 水筋と砕ける泡」で落水の筋と飛沫を調整する。水はメッシュと材質で形を作った静止表現。流体計算やアニメーションは含まない。
- 岩の湿りと苔は頂点属性 Damp、Growth と材質のノイズで調整する。転石の形状は複数の岩で共有している。
- 「13 水辺のシダと蔓」「14 風に流れる霧」は新たに追加した。影の濃さは「09」の「雲の影」で調整できる。

## 再生成する

このフォルダから PowerShell で実行する。額の文字は生成時に Windows の游明朝（yumindb.ttf）があればメッシュに変換する。保存済みのシーンを開く際の外部フォントは不要。

```powershell
$blender = 'C:\Program Files\Blender Foundation\Blender 5.3\blender.exe'
& $blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P build_nachi.py -- master
& $blender -b --factory-startup --disable-autoexec generated/Nachi_II.blend --python-exit-code 1 -P render_views.py
```

既に generated/Nachi_II.blend がある場合は上書きせず停止する。render_views.py は renders に未作成の見本だけを書き出す。見本のサンプル数と解像度は保存時より低くしている。シーンと画像はローカルで管理する。
