"""第三稿から落水を除いた360度の背景と距離マップを出力する。

blender -b Nachi_III.blend --python bake_vr.py
生成した generated/vr 内の .webp と .bin を apps/waterfall に配置する。
"""

from math import cos, pi, sin
from pathlib import Path
from random import Random

import bpy
import numpy as np

if not bpy.app.background:
    raise RuntimeError("シーンを一時変更するためバックグラウンドで実行してください。")
s = bpy.context.scene
out = Path(__file__).resolve().parent / "generated" / "vr"
out.mkdir(parents=True, exist_ok=True)
rng = Random(261)
u = rng.uniform

# 滝と水煙はWebGLで実寸のまま重ねる。渓流と水面の光は景色に残す。
for o in list(s.objects):
    if o.name.startswith(("泡粒・滴", "谷の湿気")) or (
        o.type == "MESH"
        and any(m and m.name.startswith(("奔流", "水煙")) for m in o.data.materials)
        and not o.name.startswith(("白波", "淵の泡"))
    ):
        o.hide_render = True
        o.hide_viewport = True


def block(name, center, size, material):
    m = bpy.data.meshes.new(name)
    m.from_pydata(
        [
            (i * size[0] / 2, j * size[1] / 2, k * size[2] / 2)
            for i in [-1, 1]
            for j in [-1, 1]
            for k in [-1, 1]
        ],
        [],
        [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)],
    )
    m.materials.append(bpy.data.materials[material])
    obj = bpy.data.objects.new(name, m)
    obj.location = center
    s.collection.objects.link(obj)
    return obj


# 撮影位置の背後も林が続くよう、既存の木をリンクして配置する。
broad = [m for m in bpy.data.meshes if m.name.startswith("照葉樹")]
cedars = [m for m in bpy.data.meshes if m.name.startswith("杉")]


def forest(x, y, z, h, cedar=False):
    data = rng.choice(cedars if cedar else broad)
    ob = bpy.data.objects.new("参道の木", data)
    s.collection.objects.link(ob)
    ob.location = x, y, z
    ob.rotation_euler = (u(-0.09, 0.09), u(-0.09, 0.09), u(-pi, pi))
    ob.scale = (h / (20 if cedar else 10),) * 3


for i in range(510):
    x = u(-93, 77)
    y = u(-198, -117)
    if -40 < x < 16 and y > -165:
        continue
    h = u(8, 27)
    forest(x, y, -27, h, i % 4 == 0)
for j in range(480):
    a = u(-pi, pi)
    x = -13 + cos(a) * u(8, 21)
    y = -145 + sin(a) * u(8, 25)
    if -21 < x < -10 and y > -148:
        continue
    if -24 < x < -3 and y > -144:
        continue
    if x > -12 and y > -143:
        continue
    if y > -143 and x < -20:
        continue
    if -17 < x < -12 and y < -142:
        continue
    forest(x, y, -24.7, u(2.3, 6.8))
block("林床", (-12, -161, -26.3), (210, 91, 3.9), "礎石")
block("参道", (-15, -164, -24.2), (5, 34, 0.24), "礎石")
for i in range(240):
    forest(u(-76, 53), u(-200, -181), -27, u(14, 46), i % 3 == 1)

# 石敷きの参道と縁石。鳥居から上流側の見通しを確保する。
for row in range(29):
    for col in range(10):
        block(
            "敷石",
            (-20.5 + col * 1.25 + 0.39 * (row % 2), -154 + row * 0.81, -24.058 + u(-0.003, 0.003)),
            (1.242, 0.804, 0.143),
            "礎石",
        )
for k in range(10):
    block("境石", (-7.65, -146.8 + k * 1.6, -23.89), (0.31, 1.59, 0.35), "礎石")
# 参道の両脇を埋め、正面の視線だけ開けておく。
for i in range(93):
    x = u(0.5, 12)
    y = u(-138, -112)
    forest(x, y, -24.1, u(5, 11) if i % 5 else u(12, 23), i % 5 == 0)
for i in range(160):
    x = u(-38, -24) if i % 2 else u(-5.6, 4)
    y = u(-144, -127)
    forest(x, y, -24.42, u(1.2, 5.9))
for i in range(48):
    forest(u(-36, -24), u(-144, -118), -24.8, u(12, 28), True)
block("石床", (-13, -148, -24.21), (42, 32, 0.29), "礎石")
spots = [("shrine", (-11, -145, -22.4)), ("river", (-9.8, -80, -10.6))]
# 渓流の手前に見晴らしのよい小さな木の足場を作る。
for k in range(17):
    block("踏板", (-9.8, -82 + k * 0.22, -12.29), (4.4, 0.212, 0.18), "檜皮の笠木")
for side in (-1, 1):
    for y in (-82.04, -78.42):
        block("手すりの支柱", (-9.8 + side * 2.06, y, -12.28), (0.17, 0.17, 2.38), "檜皮の笠木")
    for z in (-11.24, -11.73):
        block("高欄", (-9.8 + side * 2.06, -80.2, z), (0.14, 3.69, 0.114), "檜皮の笠木")
        block("手すり", (-9.8, -80.2 + side * 1.81, z), (4.27, 0.14, 0.114), "檜皮の笠木")

s.camera.data.type = "PANO"
s.camera.data.panorama_type = "EQUIRECTANGULAR"
s.camera.rotation_euler = (pi / 2, 0, 0)
s.render.use_persistent_data = True
s.cycles.samples = 7
s.cycles.diffuse_bounces = 1
s.cycles.max_bounces = 3
s.cycles.adaptive_threshold = 0.081
s.cycles.adaptive_min_samples = 3
s.view_settings.exposure = 0.37
s.render.image_settings.file_format = "WEBP"
s.render.image_settings.quality = 90
for name, xyz in spots:
    s.camera.location = xyz
    s.render.resolution_x = 4096
    s.render.resolution_y = 2048
    s.render.filepath = str(out / (name + ".webp"))
    print("Rendering", name, flush=True)
    bpy.ops.render.render(write_still=True)
# ビュー距離を計測して対数間隔の8ビットにまとめる。空は遠端として扱う。
dist = bpy.data.materials.new("距離")
dist.use_nodes = True
nt = dist.node_tree
nt.nodes.clear()
em = nt.nodes.new("ShaderNodeEmission")
nt.links.new(nt.nodes.new("ShaderNodeCameraData").outputs["View Distance"], em.inputs[1])
nt.links.new(em.outputs[0], nt.nodes.new("ShaderNodeOutputMaterial").inputs[0])
s.view_layers[0].material_override = dist
s.render.film_transparent = True
s.cycles.samples = 1
s.cycles.adaptive_min_samples = 1
s.cycles.use_denoising = False
s.cycles.sample_clamp_direct = 0
s.cycles.max_bounces = 0
s.render.filter_size = 0.02
s.render.image_settings.file_format = "OPEN_EXR"
s.render.image_settings.color_mode = "RGBA"
s.render.image_settings.color_depth = "32"
s.render.resolution_x = 384
s.render.resolution_y = 192
for name, xyz in spots:
    s.camera.location = xyz
    path = str(out / (name + ".exr"))
    s.render.filepath = path
    bpy.ops.render.render(write_still=True)
    view = bpy.data.images.load(path)
    plane = np.empty(384 * 192 * 4, dtype=np.float32)
    view.pixels.foreach_get(plane)
    values = plane.reshape((192, 384, 4))
    z = np.where(values[:, :, 3] < 0.5, 400, values[:, :, 0])
    print(name, "depth", np.quantile(z, [0, 0.1, 0.5, 0.9, 1]), z[96, 192], z[0, 192], flush=True)
    buf = np.rint(np.clip(np.log2(np.maximum(z, 0.5) * 2) * 25.5, 0, 255))
    (out / (name + ".bin")).write_bytes(buf.astype("u1").tobytes())
