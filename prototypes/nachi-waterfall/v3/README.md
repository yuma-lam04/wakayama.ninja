# 那智御瀧　第三稿

Blender 5.3.1 / Cycles。1単位は1m。静止画を目的としたモデルで、流体シミュレーションや動画は含まない。水流、飛沫、霧を立体のメッシュと材質で重ねている。

## レンダリング

画像だけを見る場合は renders フォルダを開く。01～04 は[第二稿](../v2/README.md)と位置、向き、焦点距離が共通。

| カメラ | 第三稿 | 第二稿 |
| --- | --- | --- |
| 01 | [飛瀧・渓谷](renders/Nachi.png) | [全景](../v2/renders/Nachi.png) |
| 01 | [水を隠した岩壁と谷底](renders/DryFull.png) | — |
| 02 | [中腹から滝壺へ](renders/Basin.png) | [滝壺](../v2/renders/Basin.png) |
| 03 | [銚子口](renders/Shimenawa.png) | [銚子口](../v2/renders/Shimenawa.png) |
| 04 | [鳥居越しに仰ぐ](renders/Torii.png) | [鳥居越し](../v2/renders/Torii.png) |
| 05 | [深みと波打ち際](renders/Pool.png) | — |
| 06 | [扁額と檜皮](renders/Plaque.png) | — |
| 07 | [渓流から見上げる](renders/Stream.png) | — |

DryFull は水、泡、飛沫を非表示にした地形確認用の画像。濡れた岩の材質と谷の空気はそのまま残している。

## 造形と調整箇所

- **岩壁**　上流の地面と滝口の縁をつなぎ、斜めに走る割れ目と長さの異なる岩棚を重ねた。Damp と Growth の頂点属性で濡れ具合や苔の広がりを調整する。
- **水の道筋**　gates で三つの流路の位置、幅、高低差を指定する。中腹の岩盤と水の散り方には共通の関数 toe と nose を使う。
- **滝壺**　谷底の深みと岸の棚、水中の礫、水深に応じた透過と泡の模様を作った。透過率は水深から近似している。
- **林と光**　枝、根、倒木、岸の下草を追加した。09 にある「谷の湿気」の密度で光の散乱を調整できる。
- **参道**　鳥居の塗膜の擦れ、雨だれ、額の金具、軒丸瓦、注連縄の繊維を表現した。

落差と滝口の幅は[熊野那智大社の案内](https://kumanonachitaisha.or.jp/pavilion/waterfall/?id=pavilion-top)を、構図は[和歌山県公式観光サイトの写真](https://www.wakayama-kanko.or.jp/spots/detail_491.html)を参考にした。滝壺の深さや岩盤、植生、鳥居の形と位置は見た目からの推定。実測に基づく地形ではない。

## 再生成

このディレクトリから PowerShell で実行する。保存済みの Nachi_III.blend を使う場合、再生成は不要。

```powershell
$blender = 'C:\Program Files\Blender Foundation\Blender 5.3\blender.exe'
& $blender -b --factory-startup --disable-autoexec --python-exit-code 1 -t 13 -P build_nachi.py -- master
& $blender -b --factory-startup --disable-autoexec generated/Nachi_III.blend --python-exit-code 1 -t 13 -P render_views.py
```

生成済みの generated/Nachi_III.blend は上書きしない。額の文字は生成時に Windows の游明朝（yumindb.ttf）があればメッシュに変換する。保存済みのシーンに外部フォントは不要。render_views.py は renders に存在しない画像だけを描画する。設定は同ファイルのカメラ番号、横幅、高さ、サンプル数、出力名のリストで変更できる。シーンと画像はローカルで管理する。
