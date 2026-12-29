# 那智御瀧

Blender 5.3.1 と Cycles で作った静止画用のシーン。ブラウザ用のデータは含めていない。

## シーンを見る

Nachi.blend を開き、F12 で全景をレンダリングする。ソリッド表示では水や霧の透明度が反映されない。操作が重い場合はアウトライナーで「06 那智原始林」の目のアイコンを切り替える。レンダーの対象には残る。

「09 朝の光と構図」にカメラが4台ある。使いたいカメラを選び、3Dビューで Ctrl + テンキー0 を押す。保存時は縦位置の 1440 × 1920、32 サンプル。renders 内の見本は低いサンプル数で書き出した。

| カメラ | 見本 | 解像度 |
| --- | --- | --- |
| 01 飛瀧・渓谷 | Nachi.png | 1080 × 1440 |
| 02 中腹から滝壺へ | Basin.png | 792 × 1056 |
| 03 銚子口 | Shimenawa.png | 896 × 616 |
| 04 鳥居越しに仰ぐ | Torii.png | 900 × 1200 |

## モデルの範囲

1単位を1mとし、[熊野那智大社の案内](https://kumanonachitaisha.or.jp/pavilion/waterfall/?id=pavilion-top)の落差133mと滝口の幅13mを目安にした。[和歌山県公式観光サイトの写真](https://www.wakayama-kanko.or.jp/spots/detail_491.html)を構図の参考にした。地形、植生、鳥居の配置は見え方に合わせた推定で、測量データは使っていない。

水は複数のメッシュ、飛沫と半透明の水煙を重ねた静止表現。流体シミュレーションやアニメーションは含まない。カメラの背後や滝の上流は作り込んでいない。

## 再生成

このフォルダで PowerShell から実行する。生成したファイルとレンダリング画像はローカルで管理する。

```powershell
& 'C:\Program Files\Blender Foundation\Blender 5.3\blender.exe' --background --factory-startup --disable-autoexec --python-exit-code 1 -P build_nachi.py -- master
```

出力先は generated/Nachi.blend。既に存在する場合は上書きせず停止する。末尾の -- master を省くと確認用の study.blend と3枚の小さい画像を生成する。額の文字は生成時に Windows の游明朝（yumindb.ttf）があればメッシュ化する。保存済みのシーンを開くときにフォントは不要。
