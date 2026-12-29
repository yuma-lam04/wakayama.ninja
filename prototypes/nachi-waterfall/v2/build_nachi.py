"""那智御瀧・二稿 / Blender 5.3  |  +Z 上、+Y 上流。1 unit = 1 m。
blender -b --factory-startup -P build_nachi.py -- master
"""

import random
import sys
from math import cos, pi, sin, sqrt
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

root = Path(__file__).resolve().parent
if not bpy.app.background:
    raise RuntimeError("編集中のシーンを保護するため、バックグラウンドで実行してください")
master = "master" in sys.argv
# 通常は別フォルダで再生成し、手作業で調整した .blend を上書きしない。
root = root / "generated"
root.mkdir(exist_ok=True)
if (root / ("Nachi_II.blend" if master else "study.blend")).exists():
    raise FileExistsError("保存済みの生成物を別名で退避してください")
R = random.Random(7119)
U = R.uniform
rng = np.random.default_rng(29)
bpy.ops.wm.read_factory_settings(use_empty=True)
s = bpy.context.scene
s.unit_settings.system = "METRIC"
s.render.engine = "CYCLES"
s.cycles.samples = 36 if master else 4
s.cycles.use_denoising = True
s.cycles.max_bounces = 4
s.cycles.diffuse_bounces = 2
s.cycles.glossy_bounces = 2
s.cycles.transparent_max_bounces = 56
s.cycles.sample_clamp_indirect = 3
s.render.resolution_percentage = 100
s.render.resolution_x, s.render.resolution_y = (1440, 1920) if master else (504, 672)
s.render.image_settings.file_format = "PNG"
s.render.image_settings.color_mode = "RGB"
s.view_settings.view_transform = "AgX"
s.view_settings.look = "AgX - Medium High Contrast"
s.view_settings.exposure = 0.14
s.render.use_persistent_data = False
s.render.filter_size = 1.2


def group(name):
    global col
    col = bpy.data.collections.new(name)
    s.collection.children.link(col)
    print(name, flush=True)


def put(name, data):
    ob = bpy.data.objects.new(name, data)
    col.objects.link(ob)
    return ob


def mesh(name, pts, faces, materials, ids=None, smooth=False, attrs=None):
    me = bpy.data.meshes.new(name)
    me.from_pydata(pts, [], faces)
    for m in materials:
        me.materials.append(m)
    if ids is not None:
        me.polygons.foreach_set("material_index", np.asarray(ids, dtype="i"))
    if smooth:
        me.polygons.foreach_set("use_smooth", np.ones(len(me.polygons), dtype=bool))
    for key, values in (attrs or {}).items():
        a = me.attributes.new(key, "FLOAT", "POINT")
        a.data.foreach_set("value", np.asarray(values, dtype="f").ravel())
    me.update()
    return put(name, me)


def surface(name, xyz, mat, attrs=None, smooth=True, flip=False):
    arr = np.stack(np.broadcast_arrays(*xyz), axis=2)
    h, w = arr.shape[:2]
    i = np.arange(h * w).reshape(h, w)[:-1, :-1].flatten()
    f = np.stack([i, i + 1, i + 1 + w, i + w], axis=1)
    return mesh(
        name,
        arr.reshape(-1, 3).tolist(),
        (f[:, ::-1] if flip else f).tolist(),
        [mat],
        smooth=smooth,
        attrs=attrs,
    )


def grid(a, b, c, d, w, h):
    return np.meshgrid(np.linspace(a, b, w), np.linspace(c, d, h))


def unit(x):
    return np.clip(x, 0, 1)


def smooth(x):
    t = unit(x)
    return t * t * (3 - 2 * t)


# 再現可能な地形ノイズ。高さ方向と横方向で異なる縮尺を使う。
noisebank = rng.random((512, 512)) * 2 - 1


def noise(x, y, seed=0):
    x = x + seed * 12.73
    y = y + seed * 1.37
    i = np.floor(x).astype(int)
    j = np.floor(y).astype(int)
    u = smooth(x - i)
    v = smooth(y - j)
    i = i % 511
    j = j % 511
    return (noisebank[i, j] * (1 - u) + noisebank[i + 1, j] * u) * (1 - v) + (
        noisebank[i, j + 1] * (1 - u) + noisebank[i + 1, j + 1] * u
    ) * v


def fbm(x, y, seed=0, n=5, decay=0.52):
    total = 0
    for k in range(n):
        total += noise(x, y, seed + k * 7) * decay**k
        x, y = x * 1.96 + y * 0.45, y * 1.96 - x * 0.45
    return total


# 材質ノード。岩や樹皮のテクスチャは実寸の空間座標で連続させる。
def start(name, world=False):
    global tree
    m = (bpy.data.worlds if world else bpy.data.materials).new(name)
    if not m.node_tree:
        m.use_nodes = True
    tree = m.node_tree
    tree.nodes.clear()
    return m


def node(kind, **props):
    n = tree.nodes.new("ShaderNode" + kind)
    for k, v in props.items():
        setattr(n, k, v)
    return n


def setval(n, k, val):
    if isinstance(val, bpy.types.NodeSocket):
        tree.links.new(val, n.inputs[k])
    else:
        n.inputs[k].default_value = val


def calc(op, a, b):
    n = node("Math", operation=op)
    setval(n, 0, a)
    setval(n, 1, b)
    return n.outputs[0]


def add(a, b):
    return calc("ADD", a, b)


def mul(a, b):
    return calc("MULTIPLY", a, b)


def sub(a, b):
    return calc("SUBTRACT", a, b)


def ramp(f, stops):
    n = node("ValToRGB")
    r = n.color_ramp
    r.elements.remove(r.elements[1])
    for k, (pos, val) in enumerate(stops):
        e = r.elements.new(pos) if k else r.elements[0]
        e.position = pos
        e.color = (*val, 1) if type(val) == tuple else (val, val, val, 1)
    setval(n, 0, f)
    return n.outputs[0]


def mix(t, a, b, mode="MIX"):
    n = node("MixRGB", blend_type=mode)
    setval(n, 0, t)
    setval(n, 1, a)
    setval(n, 2, b)
    return n.outputs[0]


def position():
    return node("NewGeometry").outputs["Position"]


def attr(name):
    return node("Attribute", attribute_name=name).outputs["Fac"]


def scale(v, a):
    n = node("VectorMath", operation="MULTIPLY")
    setval(n, 0, v)
    setval(n, 1, a)
    return n.outputs[0]


def tex(v, size, detail=5, rough=0.62, warp=0.2):
    n = node("TexNoise")
    setval(n, "Vector", v)
    setval(n, "Scale", size)
    setval(n, "Detail", detail)
    setval(n, "Roughness", rough)
    setval(n, "Distortion", warp)
    return n.outputs[0]


def layout(out):
    depths = {}

    def walk(n, d):
        if depths.get(n, -1) >= d:
            return
        depths[n] = d
        for a in n.inputs:
            for link in a.links:
                walk(link.from_node, d + 1)

    walk(out, 0)
    rows = {}
    for n, d in depths.items():
        n.location = (380 - 235 * d, 400 - rows.get(d, 0))
        rows[d] = rows.get(d, 0) + (
            620 if n.type == "BSDF_PRINCIPLED" else 405 if n.type == "TEX_NOISE" else 300
        )


def finish(m, color, rough=0.72, relief=None, bump=0.12, em=0, alpha=None):
    n = node("BsdfPrincipled")
    setval(n, "Base Color", color)
    setval(n, "Roughness", rough)
    if relief is not None:
        b = node("Bump")
        setval(b, "Height", relief)
        setval(b, "Strength", 0.64)
        setval(b, "Distance", bump)
        setval(n, "Normal", b.outputs[0])
    # 遠景の明度を少し持ち上げ、谷の湿った空気を表現
    dist = node("CameraData").outputs["View Distance"]
    haze = mul(dist, 0.000242)
    glow = mix(haze, (0, 0, 0, 1), (0.33, 0.47, 0.54, 1))
    setval(n, "Emission Color", mix(1, glow, mix(em, (0, 0, 0, 1), color), "ADD"))
    setval(n, "Emission Strength", 1.0)
    if alpha is not None:
        setval(n, "Alpha", alpha)
    out = node("OutputMaterial")
    setval(out, 0, n.outputs[0])
    layout(out)
    if isinstance(color, tuple):
        m.diffuse_color = color
    return m


def matte(name, c, rough=0.74, em=0):
    return finish(start(name), (*c, 1), rough, em=em)


def stone(name, kind):
    m = start(name)
    v = position()
    grain = tex(v, 5, 6, 0.7, 0.12)
    layers = tex(scale(v, (1, 1, 3.1)), 0.18, 7, 0.64, 0.35)
    patina = tex(v, 0.11, 7, 0.68, 0.45)
    chips = tex(v, 1.7, 5, 0.68, 0.25)
    cracks = node("TexVoronoi", feature="DISTANCE_TO_EDGE")
    setval(cracks, "Vector", scale(v, (0.31, 0.35, 0.14)))
    setval(cracks, "Scale", 1.25)
    fissure = ramp(cracks.outputs[0], [(0, 0.02), (0.012, 0.38), (0.038, 0.98)])
    col = ramp(
        add(mul(layers, 0.61), mul(patina, 0.39)),
        [
            (0.29, (0.032, 0.038, 0.041)),
            (0.43, (0.064, 0.075, 0.084)),
            (0.53, (0.216, 0.213, 0.193)),
            (0.65, (0.51, 0.448, 0.366)),
            (0.8, (0.56, 0.54, 0.45)),
        ],
    )
    # 壁に沿ってにじむ筋と、縁から乾く面を分ける。
    runoff = tex(scale(v, (1, 1, 0.16)), 0.79, 5, 0.65, 0.28)
    wet = ramp(
        add(mul(attr("Damp"), 0.72), mul(runoff, 0.61)), [(0.35, 0.04), (0.61, 0.36), (0.89, 1.0)]
    )
    col = mix(wet, col, mix(1, col, (0.105, 0.132, 0.14, 1), "MULTIPLY"))
    col = mix(0.53, col, fissure, "MULTIPLY")
    col = mix(0.66, col, ramp(grain, [(0.25, 0.06), (0.54, 0.84), (0.72, 1.4)]), "MULTIPLY")
    moss = ramp(
        add(add(mul(patina, 0.43), mul(chips, 0.26)), mul(attr("Growth"), 0.46)),
        [(0.49, 0), (0.61, 1)],
    )
    green = ramp(
        add(mul(grain, 0.5), mul(chips, 0.5)),
        [(0.27, (0.009, 0.016, 0.003)), (0.48, (0.042, 0.078, 0.018)), (0.69, (0.17, 0.21, 0.038))],
    )
    col = mix(moss, col, green)
    rough = add(sub(0.79, mul(wet, 0.53)), mul(moss, 0.28))
    # 石目の凹凸の上に薄く残る水膜では反射の乱れを弱める。
    h = add(add(mul(layers, 0.45), mul(chips, 0.37)), add(mul(grain, 0.18), mul(fissure, 0.094)))
    finish(m, col, rough, h, 0.105 if kind else 0.19)
    bsdf = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")
    setval(bsdf, "Coat Weight", mul(0.24, mul(wet, sub(1, moss))))
    setval(bsdf, "Coat Roughness", add(0.20, mul(grain, 0.17)))
    setval(bsdf, "Coat Normal", bsdf.inputs["Normal"].links[0].from_socket)
    layout(next(n for n in tree.nodes if n.type == "OUTPUT_MATERIAL"))
    m.diffuse_color = (0.17, 0.16, 0.14, 1)
    return m


rock = stone("熊野酸性岩｜割れ目・濡れ・地衣類", 0)
debris = stone("転石｜花崗斑岩と苔", 1)
group("01   大雲取山の岩壁  |  Cliff")


def lip(x):
    return 133 + smooth((np.abs(x) - 6.5) / 9) * (
        1 + np.abs(x) * 0.095 + fbm(x * 0.06, x * 0.002, 7) * 3.4
    )


def cliff(x, z):
    # 上部の庇と中腹の突出部。低い位置ほど滝の手前へ張り出す。
    left = smooth((-x - 4) / 17)
    outer = smooth((np.abs(x) - 6) / 23)
    z1 = z - 0.117 * x + fbm(x * 0.043, z * 0.046, 8) * 1.38
    y = 1.28 + 6.1 * smooth((133 - z) / 9) - 8.2 * smooth((94 - z) / 42) - 6.4 * smooth((57 - z) / 56)
    y += 3.2 * left * smooth((110 - z) / 24) - 0.0036 * x * x
    y -= (2.5 + 1.39 * np.sin(x * 0.69)) * np.exp(-(((z - 66) / 5) ** 2))
    y += outer * 2.8 * fbm(x * 0.035, z * 0.031, 9)
    y -= outer * 3.9 * (smooth((z1 - 88) / 3) - smooth((z1 - 94) / 1.5))
    # 断層に沿った棚状の段差
    for k, (h, d) in enumerate(
        [(79, 1.6), (87, -2.9), (92, 2.3), (102, -1.4), (107, 3.1), (111, -2.8), (119, 2), (122, -2.6)]
    ):
        y += (
            1.58
            * d
            * smooth((z1 - h + noise(x * 0.22, z * 0.2, k) * 0.55) / 0.67)
            * (0.35 + 0.65 * outer)
        )
    x1 = x + 0.074 * z + fbm(x * 0.076, z * 0.10, 63, 4) * 0.98
    joint = np.tanh(4.6 * noise(x1 / 3.2, z / 15, 23))
    y += joint * (0.79 - 0.47 * smooth((z - 70) / 35)) + np.tanh(noise(x1 / 1.4, z / 8, 8) * 4) * 0.36
    y += 0.66 * fbm(x * 0.18, z * 0.1, 55, 6, 0.47) + 0.20 * fbm(x * 0.19, z * 0.73, 42, 4)
    y += 0.078 * fbm(x * 1.2, z * 1.4, 19, 3) + 0.24 * abs(noise(x1 * 1.5, z / 3, 22))
    # 深い節理を縦に走らせ、上の横棚を細かな層に割る。
    crack = np.abs(noise(x1 * 0.23, z * 0.037, 287))
    y += 0.64 * (1 - smooth(crack / 0.12))
    y += 0.29 * np.tanh(4.3 * noise(x1 / 5.45, z1 * 0.43, 127)) * smooth((z - 68) / 24)
    return (
        y * smooth((133 - z) / 6)
        + outer * (1 - smooth((133 - z) / 6)) * y
        + 1.35 * smooth((z - 131) / 2) * (1 - outer)
    )


X, Z = grid(-105, 105, -6, 147, 1051, 801)
Z = -6 + (Z + 6) / 153 * (lip(X) + 6)
Y = cliff(X, Z)
wet = unit(1.35 - np.abs(X) / 23 + noise(X / 2.7, Z / 20) * 0.31 + 0.4 * smooth((84 - Z) / 42))
growth = unit(
    0.01
    + fbm(X / 9, Z / 11, 48) * 0.33
    + smooth((abs(X) - 16) / 26) * 0.53
    + 0.32 * (Z < 88)
    - 0.6 * wet
)
surface("一の瀧｜縦節理と上部の横棚", (X, Y, Z), rock, {"Damp": wet, "Growth": growth})
X, Y = grid(-106, 106, 0, 108, 404, 185)
Z = lip(X) + smooth(Y / 12) * (Y * 0.36 + fbm(X / 9, Y / 9, 12) * 3.2) - 0.24
surface("滝口の上流台地", (X, Y, Z), rock, {"Growth": unit(abs(X) / 9), "Damp": unit(1 - abs(X) / 14)})


# 斜面の基準面と流路
def channel(y):
    return -3 + 3 * np.sin(y * 0.091) + y * 0.066


def river(y):
    d = np.maximum(0, -y - 24)
    return -0.18 - 0.182 * d - 0.68 * (d / 7.8 + 0.14 * np.sin(d * 1.64)) - 0.28 * np.sin(d * 0.82)


def land(x, y):
    dx = x - channel(y)
    d = np.abs(dx)
    return (
        river(y)
        - 2.5
        + smooth((d - 4) / 17) * (3.1 + 0.29 * d + fbm(x * 0.068, y * 0.056, 48) * 3.8)
        + 0.0028 * d * d
        + smooth((y + 24) / 19) * smooth((d - 8) / 52) * 22
        + fbm(x * 0.22, y * 0.22, 29) * 1.22
    )


group("02   渓谷と転石  |  Ravine")
X, Y = grid(-125, 125, -170, 6, 591, 464)
Z = land(X, Y)
surface(
    "谷底の斜面",
    (X, Y, Z),
    rock,
    {"Growth": unit(abs(X - channel(Y)) / 14), "Damp": unit(1 - abs(X - channel(Y)) / 18)},
)


# 角を残した不整形の巨石。形を共有しながら個別に向きと大きさを変える。
def block(i):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=5, radius=1)
    o = bpy.context.object
    data = o.data
    pts = np.array([v.co[:] for v in data.vertices])
    x, y, z = pts.T
    f = 0.93 + 0.155 * fbm(x * 1.4 + z * 2, y * 1.91 + z, i + 72, 4)
    pts = np.sign(pts) * (abs(pts) ** U(0.54, 0.90)) * f[:, None]
    # 水に削られた岩の稜線。平らな割れ面を残しつつ三角面の継ぎ目を消す。
    pts[:, 0] += 0.2 * pts[:, 2]
    pts[:, 2] = np.minimum(pts[:, 2], 0.78 + pts[:, 0] * 0.19 + pts[:, 1] * 0.13)
    pts[:, 1] = np.maximum(pts[:, 1], -0.84 + pts[:, 0] * 0.23 - pts[:, 2] * 0.06)
    pts += pts * (0.034 * fbm(x * 6 + z * 3, y * 6 - z * 2, i + 12, 4))[:, None]
    data.polygons.foreach_set("use_smooth", np.ones(len(data.polygons), dtype=bool))
    for v, p in zip(data.vertices, pts):
        v.co = p
    for key, values in [
        ("Growth", unit((z + U(-1.19, -0.17)) * 0.8 + U(0, 0.28))),
        ("Damp", unit(0.79 - z * 0.36 + U(-0.26, 0.2))),
    ]:
        data.attributes.new(key, "FLOAT", "POINT").data.foreach_set("value", values.astype("f"))
    data.materials.append(debris)
    bpy.data.objects.remove(o, do_unlink=True)
    return data


stones = [block(i) for i in range(15)]


def placeRock(x, y, z, w, d, h, turn):
    o = put("転石", R.choice(stones))
    o.location = x, y, z
    o.scale = w, d, h
    o.rotation_euler = (U(-0.45, 0.45), U(-0.4, 0.4), turn)


for j in range(1060):
    y = U(-115, -15)
    x = channel(y) + R.choice([-1, 1]) * U(1, 43)
    if abs(x - channel(y)) < 5.4 and R.random() < 0.80:
        continue
    w = U(0.44, 1.52) * (1 if j > 520 else U(1.1, 2.94))
    z = max(land(x, y), river(y) - w * 0.46)
    placeRock(x, y, z, w, w * U(0.6, 1.24), w * U(0.6, 1.38), U(0, 6.28))
for j in range(165):
    t = U(0, 2 * pi)
    x = 18 * cos(t)
    y = -15 + 10 * sin(t)
    if y < -18 and abs(x - channel(y)) < 5:
        continue
    w = U(0.71, 3.15)
    placeRock(x, y, U(-1, 0.6), w, w * 0.86, w * 0.82, U(-1, 1))

# 水面。微細なさざ波と岩の間を流れる白い泡を分離。
group("03   滝壺と流れ  |  Water")
pool = start("滝壺｜青緑の深みと波紋")
p = position()
rip = tex(scale(p, (1, 1.6, 1)), 2.2, 6, 0.55, 0.56)
bubble = tex(p, 0.84, 6, 0.68, 0.56)
foamy = ramp(add(mul(attr("Foam"), 0.67), mul(bubble, 0.61)), [(0.64, 0), (0.8, 0.83), (0.98, 1)])
c = mix(foamy, (0.009, 0.039, 0.034, 1), (0.72, 0.90, 0.96, 1))
finish(pool, c, add(0.128, mul(foamy, 0.54)), rip, 0.152, em=0.09)
pool.diffuse_color = (0.05, 0.21, 0.22, 1)
X, Y = grid(-25, 25, -130, 0, 342, 841)
dist = np.sqrt(X * X + (Y + 13) ** 2)
Z = river(Y) + 0.18 * fbm(X / 2, Y / 2, 27, 5) + 0.23 * unit(1 - dist / 18) * np.sin(dist * 3)
surface(
    "碧い滝壺と流出河川",
    (X + channel(Y) * smooth((-Y - 24) / 8), Y, Z),
    pool,
    {
        "Foam": unit(
            1.32
            - dist / 12
            + noise(X / 2, Y / 2) * 0.28
            + smooth((-Y - 20) / 5) * (0.46 + 0.66 * fbm(X * 0.85, Y * 0.39, 5))
        )
    },
)


# 小さな段瀑
def waterMat(name, spray=False):
    m = start(name)
    p = position()
    large = tex(scale(p, (1, 1, 0.42 if not spray else 1)), 1.04 if not spray else 0.214, 6, 0.62, 0.38)
    fine = tex(
        scale(p, (1, 1, 0.18 if not spray else 0.81)), 3.97 if not spray else 0.79, 5, 0.63, 0.21
    )
    a = add(mul(large, 0.68), mul(fine, 0.32))
    varying = ramp(a, [(0.24, 0.015), (0.415, 0.08), (0.52, 0.60), (0.61, 1), (0.73, 1)])
    density = mul(varying, attr("Veil"))
    if not spray:
        # 局所的に水の密度が下がり、背後の岩が透けて見える。
        gap = tex(scale(p, (1, 0.31, 0.44)), 0.39, 4, 0.62, 0.46)
        density = mul(density, ramp(gap, [(0.29, 0.12), (0.44, 0.58), (0.59, 1.12)]))
    col = ramp(
        a,
        [
            (0.27, (0.21, 0.28, 0.32)),
            (0.43, (0.34, 0.43, 0.48)),
            (0.54, (0.78, 0.89, 0.96)),
            (0.71, (1, 1, 1)),
        ],
    )
    finish(m, col, 0.84, None if spray else fine, 0.035, em=0.29 if spray else 0.294, alpha=density)
    m.diffuse_color = (0.78, 0.9, 1, 1)
    return m


fallMat = waterMat("奔流｜縦に伸びる白水")
fogMat = waterMat("水煙｜飛散と浮遊ミスト", True)


def fall(name, x, y, z, alpha, mat=fallMat):
    ob = surface(name, (x, y, z), mat, {"Veil": alpha}, True)
    ob.visible_shadow = False
    return ob


# 3本の主流が中ほどで岩壁に当たり、飛沫が次第に広がる
group("04   一の瀧  |  133 m")


def front(d):
    return (
        -2.58 * np.sqrt(np.maximum(d, 0) / 8)
        - 0.6 * smooth((d - 42) / 17)
        - 4.75 * smooth((d - 67) / 13)
        - 2 * smooth((d - 96) / 22)
    )


# 銚子口の水は岩間を抜け、両脇から異なる角度で合流する。
def flow_axis(k, depth):
    off = [-4.96, -0.86, 3.91][k]
    incoming = off * (1 - [0.61, 0.42, 0.67][k] * smooth((np.sqrt(np.maximum(depth, 0)) - 0.4) / 4.4))
    return (
        incoming
        + 0.46 * np.sin(depth * 0.061 + 0.83) * smooth(depth / 28)
        + 0.28 * smooth((depth - 22) / 17)
    )


for j in range(23):
    k = j % 3
    a, d = grid(-1, 1, -1.5, 136, 17 if j < 6 else 10, 511)
    seed = U(0, 80)
    t = unit(d / 133)
    # 各水筋で岩にぶつかる高さと跳ねる方向が異なる。
    fracture = [56, 61, 50][k] + U(-6.2, 6.2)
    hit = smooth((d - fracture) / U(8, 18))
    spray = smooth((d - fracture) / U(31, 66))
    torn = smooth((d - 11) / 49)
    w = [0.93, 1.87, 1.43][k] * (1 if j < 3 else U(0.10, 0.50))
    drift = [-4.6, 0.55, 3.6][k] + U(-3.5, 3.5)
    curve = flow_axis(k, d) + (0 if j < 3 else U(-1.2, 1.2)) * (1 - 0.54 * t)
    curve += drift * (0.23 * hit + 0.70 * spray) + U(-1.31, 1.25) * torn
    bend = fbm(1.1 * a + seed, d * 0.23, 14 + j, 4)
    wiggle = fbm(d / 8.7, seed, j, 4)
    width = (
        w
        * (1 - 0.42 * smooth(d / 13) + 0.32 * torn + 0.24 * noise(seed, d * 0.36))
        * (1 + hit * U(0.1, 1.6))
    )
    x = (
        curve
        + a * width
        + bend * (0.13 + 0.34 * torn + hit * 0.91)
        + wiggle * (0.08 + 0.37 * torn + 0.96 * hit)
    )
    y = front(d) + np.maximum(-d, 0) * 2.45 + U(-0.87, 1) * smooth(d / 13)
    y += bend * (0.22 + 0.42 * torn + 0.79 * hit) * smooth(d / 5) + hit * U(-3.2, 2.3) + 0.46 * a * a
    z = 133.17 - np.maximum(d, 0) + (0.10 + 0.44 * hit) * bend + 0.12 * np.sin(np.minimum(d, 0) * 2.5)
    # 到達前のちぎれた泡を筋ごとに薄くし、裾を揃えない。
    holes = fbm(a * 2.6, d * 0.29, j + 93, 4)
    density = (1.19 if j < 3 else 0.54) * (1 - 0.78 * hit)
    density *= unit(1.27 + (0.48 + torn * 0.78) * holes - 0.47 * torn - 0.16 * hit)
    density *= 1 - smooth((d - U(112, 134)) / U(9, 26))
    fall(f"銚子口 | 流れ {j + 1:02d}", x, y, z, density * unit((1 - abs(a)) * 3.5))

# 庇に当たった水塊が弧を描く。短い筋は途中で泡に分解する。
for j in range(145):
    a, t = grid(-1, 1, 0, 1, 5, 91)
    d0 = U(48, 75)
    start_x = U(-3.3, 3.1)
    side = 1 if start_x > -0.49 else -1
    d = d0 + U(17, 69) * (0.24 * t + 0.76 * t * t)
    x = start_x + side * t * U(1.5, 10.2) + 2.3 * t * t + t * t * U(-1.7, 1.6)
    flutter = fbm(t * 11, a * 0.6, j, 4)
    x += a * (U(0.07, 0.31) + t * U(0.24, 1.08)) + flutter * (0.17 + 0.44 * t)
    y = front(d) + U(-1, 2) - t * U(1, 7) + 0.48 * flutter
    mask = unit((1 - a * a) * 2) * smooth(t * 13) * smooth((1 - t) * 3) * U(0.12, 0.51)
    mask *= unit(0.72 + fbm(t * 18, a * 0.77, j + 20, 4))
    fall("岩を打つ飛沫", x, y, 133 - d, mask * unit(1.3 - 0.68 * t))

# 中腹の小さな落ち口と壁面を伝う細流
for j in range(45):
    a, t = grid(-1, 1, 0, 1, 8, 100)
    h = U(12, 67)
    q = U(-1, 1)
    base = q * U(6, 10)
    spread = U(-2, 2) + q * 2
    z = h - t * U(9, h + 3)
    x = base + a * U(0.09, 0.43) * (1 + t) + np.sqrt(t) * spread + 0.34 * fbm(a, 5 * t, j, 4)
    y = front(133 - z) + U(-2.3, 4) + 0.6 * a + noise(3 * t, a, j)
    fall(
        "岩伝いの水",
        x,
        y,
        z,
        unit((1 - abs(a)) * 3) * smooth(t * 9) * smooth((1 - t) * 4) * U(0.15, 0.33),
    )
# 湿った空気の層。外側ほど薄くし、中心の筋が消えないようにする。
group("05   飛沫と水煙  |  Spray")


def cloud(x0, y0, z0, rx, ry, rz, strength, i):
    a, b = grid(-1, 1, -1, 1, 35, 41)
    v = fbm(a * 2.3, b * 2.1, i, 4)
    x = x0 + rx * (a + 0.15 * v)
    y = y0 + ry * (0.41 * v + 0.45 * a * a + 0.23 * b * b)
    z = z0 + rz * (b + 0.17 * v)
    fall("煙る飛沫", x, y, z, unit(1 - a * a - b * b) ** 1.8 * strength, fogMat)


for i in range(35):
    z = U(24, 69)
    cloud(U(-7, 7), front(133 - z) - U(0.5, 5), z, U(4, 12), 3, U(5, 13), U(0.065, 0.19), i)
for i in range(18):
    cloud(U(-18, 12), U(-26, -13), U(0.4, 6), U(6, 22), 4, U(3, 11), U(0.11, 0.21), 45 + i)


# 常緑広葉樹と杉。枝先ごとの葉の密度と傾きを変えた樹形をリンク複製。
group("06   那智原始林  |  Canopy")
bark = start("杉皮｜赤褐色の繊維")
p = tex(scale(position(), (1, 1, 0.094)), 7, 5, 0.69, 0.51)
finish(
    bark,
    ramp(p, [(0.22, (0.008, 0.006, 0.005)), (0.5, (0.078, 0.048, 0.03)), (0.71, (0.27, 0.23, 0.185))]),
    0.87,
    p,
    0.06,
)
bark.diffuse_color = (0.12, 0.065, 0.04, 1)
palette = [
    (0.011, 0.042, 0.018),
    (0.019, 0.063, 0.018),
    (0.032, 0.089, 0.024),
    (0.061, 0.139, 0.027),
    (0.118, 0.218, 0.04),
    (0.224, 0.31, 0.082),
    (0.052, 0.122, 0.061),
]
leaves = [matte(f"深山｜葉色 {i}", c, 0.68, 0.057) for i, c in enumerate(palette)]


class Geo:
    def __init__(self):
        self.verts = []
        self.faces = []
        self.ids = []

    def part(self, vs, fs, mat):
        idx = len(self.verts)
        self.verts.extend(vs)
        self.faces.extend(tuple(q + idx for q in f) for f in fs)
        self.ids.extend([mat] * len(fs))

    def make(self, name, mats):
        return mesh(name, self.verts, self.faces, mats, self.ids)

    def rod(self, a, b, r, R2, m=0, n=6):
        a = Vector(a)
        b = Vector(b)
        d = (b - a).normalized()
        e = d.orthogonal().normalized()
        v = d.cross(e)
        rad = [e * cos(2 * pi * i / n) + v * sin(2 * pi * i / n) for i in range(n)]
        self.part(
            [a + j * r for j in rad] + [b + j * R2 for j in rad],
            [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)],
            m,
        )


def tuft(g, o, r, k, kind):
    # 立体的な小枝の周りに葉群を作成
    for j in range(10 if kind else 15):
        t = U(0, 2 * pi)
        p = U(-1, 1)
        d = Vector((cos(t) * sqrt(1 - p * p), sin(t) * sqrt(1 - p * p), p * 0.77))
        tip = o + d * r * U(0.55, 1.1)
        a = R.choice([0, 0, 1, -1]) + k
        for h in range(25 if kind else 32):
            phase = h * 2.399
            v = Vector((cos(phase), sin(phase), U(-0.77, 0.92)))
            base = tip + v * r * U(0.02, 0.35)
            end = base + v * r * U(0.088, 0.26)
            if kind:
                end.z -= 0.18 * r
            side = Vector((-v.y, v.x, U(-0.77, 0.77))) * r * U(0.036, 0.093)
            mid = (base + end) * 0.5
            g.part(
                [base, mid - side, end, mid + side],
                [(0, 1, 2, 3)],
                max(1, min(7, 1 + a + R.choice([-1, 0, 0, 0, 1]))),
            )


def treeModel(kind, k):
    g = Geo()
    if kind:
        height = 20
        g.rod((0, 0, -2), (0, 0, 1), 0.72, 0.43, n=14)
        g.rod((0, 0, 1), (0, 0, 14), 0.43, 0.22, n=12)
        g.rod((0, 0, 14), (0, 0, 20), 0.22, 0.05, n=8)
        st = None
        for j in range(91):
            t = j * 2.4 + U(-0.32, 0.32)
            if st is None:
                st = U(0.49, 0.67)
            z = height * (st + (1 - st) * j / 91)
            d = Vector((cos(t), sin(t), 0))
            a = Vector((0, 0, z))
            length = (0.1 + ((21 - z) / 12) ** 0.75) * U(1.8, 4.3)
            b = a + d * length + Vector((0, 0, U(-1.95, 0.21)))
            g.rod(a, b, 0.095, 0.013, n=4)
            for q in [U(0.48, 0.8), 1]:
                tuft(
                    g,
                    a.lerp(b, q) + Vector((0, 0, 0.63)),
                    U(0.62, 1.32) * (0.48 + length * 0.2),
                    k + int(j > 74),
                    kind,
                )
    else:
        g.rod((0, 0, -2), (0, 0, 3.3), 0.23, 0.14, n=8)
        for j in range(18):
            t = j * 2.42
            z = U(4.3, 8.1)
            d = Vector((cos(t), sin(t), 0))
            a = Vector((0, 0, U(1.5, 3.25)))
            b = d * U(1.3, 3.7) * ((9 - z) / 4.8) ** 0.5 + Vector((0, 0, z))
            g.rod(a, b, 0.108, 0.035)
            for h in range(4):
                angle = U(0, 6.28)
                end = b + Vector((cos(angle), sin(angle), U(0.3, 1.38))) * U(0.56, 1.47)
                g.rod(b, end, 0.046, 0.009, n=4)
                tuft(g, end, U(0.85, 1.49), k + int(z > 6.8), kind)
    o = g.make("杉" if kind else "照葉樹", [bark] + leaves)
    data = o.data
    bpy.data.objects.remove(o, do_unlink=True)
    return data


broad = [treeModel(False, k) for k in [1, 2, 3, 4, 2, 3]]
sugi = [treeModel(True, k) for k in [0, 1, 1, 2]]


def treeAt(x, y, z, h, cedar=False, lean=0):
    o = put("杉" if cedar else "照葉樹", R.choice(sugi if cedar else broad))
    o.location = x, y, z
    q = h / (20 if cedar else 10)
    o.scale = (q * U(0.85, 1.27), q * U(0.86, 1.35), q)
    o.rotation_euler = (lean + U(-0.06, 0.06), U(-0.09, 0.09), U(-pi, pi))
    o.display_type = "SOLID"
    return o


# 稜線、崖沿いの低木、谷あいの杉を独立配置
for j in range(620):
    x = R.choice([-1, 1]) * U(6.5, 94)
    y = U(0.5, 30)
    if abs(x) < 27:
        y = 4.5 + 0.92 * y
    z = lip(x) + smooth(y / 12) * (y * 0.36 + fbm(x / 9, y / 9, 12) * 3.2) - 1
    treeAt(x, y, z, U(7, 17) + 0.32 * y, j % 8 == 0)
for j in range(1580):
    z = U(5, 139)
    x = R.choice([-1, 1]) * U(9, 76)
    limit = 13 + 6 * smooth((z - 66) / 32) + 17 * (z > 86 and x < 0) + 9 * noise(x / 10, z / 17)
    if abs(x) < limit:
        continue
    y = cliff(x, z)
    h = U(1.5, 6.1) + 4 * smooth((abs(x) - 25) / 19)
    treeAt(x, y + 0.12, z - 1, h, False, U(0.31, 0.84))
for j in range(900):
    x = R.choice([-1, 1]) * U(14, 87)
    y = U(-116, -6)
    if abs(x) < 31 and y < -59:
        continue
    z = land(x, y)
    cedar = R.random() < 0.47 and abs(x) > 24
    h = U(11, 27) if cedar else U(3.6, 9.6)
    treeAt(x, y, z - 0.43, h, cedar)
for x, y, h in [
    (32, -48, 62),
    (37, -53, 54),
    (28, -39, 48),
    (-42, -76, 63),
    (-37, -85, 69),
    (36, -77, 47),
    (41, -85, 65),
    (-37, -99, 46),
]:
    treeAt(x, y, land(x, y) - 2, h, True)


# 風化した厚い岩棚。連続した岩盤の上へ裂け目ごとにずらして重ねる。
group("07   岩棚・断層  |  Ledges")
for j in range(9):
    x = -64
    while x < 55:
        w = U(3.7, 11)
        z0 = [87, 91, 96, 101, 108, 111, 116, 124, 128][j]
        z = z0 + x * 0.10 + U(-1, 1) + 1.4 * sin(0.13 * x)
        if abs(x) > w + 4:
            y = cliff(x, z) + U(2, 3.5)
            o = put("岩棚", R.choice(stones))
            o.location = x, y, z
            o.scale = w, U(2.2, 4.4), U(1.18, 2.98)
            o.rotation_euler = (U(-0.09, 0.21), U(-0.16, -0.025), U(-0.2, 0.2))
        x += w * U(1.17, 1.68)
for j in range(45):
    x = U(7.4, 28) * R.choice([-1, 1])
    z = U(8, 76)
    o = put("縦の割れ目", R.choice(stones))
    o.location = x, cliff(x, z) + U(1.65, 2.48), z
    o.scale = U(0.63, 2.7), U(0.94, 2.6), U(1.65, 5.2)
    o.rotation_euler = (U(-0.23, 0.06), U(-0.19, 0.19), U(-0.65, 0.65))
# 紙垂と撚り合わせた大しめ縄
group("08   銚子口・注連縄  |  Sacred rope")
straw = matte("藁", (0.48, 0.34, 0.16))
paper = matte("紙垂", (0.92, 0.91, 0.79), em=0.2)


def rope(name, point, width, nstrands=3, twists=83):
    g = Geo()
    for k in range(nstrands):
        prev = None
        for i in range(twists * 8 + 1):
            t = i / (twists * 8)
            a = t * twists * 2 * pi + 2 * pi * k / nstrands
            p = Vector(point(t)) + Vector((0, cos(a), sin(a))) * width * 0.29
            if prev is not None:
                g.rod(prev, p, width * 0.28, width * 0.28, n=5)
            prev = p
    return g.make(name, [straw])


def shide(name, pt, w, phase):
    x, y, z = pt
    g = Geo()
    for i in range(4):
        step = i * w * 1.08
        x0 = x + sin(phase + i * 0.71) * 0.29 * w
        g.part(
            [
                (x0 - w * 0.61, y, z - step),
                (x0 + w * 0.72, y, z - step + w * 0.03),
                (x0 + w * 0.88, y + 0.22 * w, z - step - w * 0.77),
                (x0 - 0.36 * w, y - 0.13 * w, z - step - 1.5 * w),
            ],
            [(0, 1, 2, 3)],
            0,
        )
    return g.make(name, [paper])


def highrope(t):
    return (t * 24 - 12, 0.9, 138.5 - 4.3 * t * (1 - t))


rope("大注連縄", highrope, 0.148, 3, 59)
for i in range(5):
    shide("御幣", highrope(0.136 + 0.18 * i), 0.32, i)
# 下流の細かい白波、遠景の吹き流される霧
for j in range(90):
    a, b = grid(-1, 1, 0, 1, 8, 23)
    y = U(-109, -23) - b * U(2, 7)
    x = channel(y) + U(-3, 3) + a * U(0.31, 1.38) + noise(a * 0.6, b * 3, j) * 0.28
    z = river(y) + 0.18 * fbm((x - channel(y)) / 2, y / 2, 27, 5) + 0.16 + noise(a * 2, b * 4, j) * 0.14
    fall("白波", x, y, z, unit((1 - abs(a)) * 2.3) * np.sin(b * pi) * 1.16)
for i in range(13):
    cloud(U(-18, 11), U(-41, -22), U(0, 12), U(7, 15), 3, U(6, 9), 0.087, 120 + i)


# 落水の縁の泡筋。滝口の水の幅は約13 mで下方へ合流する。
group("10   水筋と砕ける泡  |  Spindrift")
for i in range(103):
    k = i % 3
    u, d = grid(-1, 1, -0.7, U(24, 80), 4, 185)
    q = flow_axis(k, d) + U(-1.35, 1.35)
    w = U(0.036, 0.155)
    bend = fbm(d * 0.34, u * 0.16, i, 4)
    x = q + u * w + 0.127 * bend + smooth(d / 30) * U(-1.63, 1.63)
    y = front(d) + U(-1.33, 0.76) * smooth(d / 3) + 0.37 * bend + 0.27 * u + np.maximum(-d, 0)
    fall(
        "水の糸",
        x,
        y,
        133.07 - np.maximum(d, 0),
        unit(1 - u * u) * smooth((d.max() - d) / 9) * U(0.34, 0.88) * unit(0.83 + bend),
    )
for j in range(43):
    u, v = grid(-1, 1, 0, 1, 6, 73)
    x0 = U(-4.8, 4.8)
    z0 = U(15, 65)
    x = (
        x0
        + np.sign(x0) * U(0.3, 3.5) * v
        + u * (0.067 + U(0.3, 0.95) * v)
        + fbm(v * 7, u * 0.3, j) * 0.28
    )
    z = z0 - U(7, 35) * v * v
    y = front(133 - z) - U(0.25, 2.4) - v * U(1, 3)
    fall("跳ね返り", x, y, z, unit(1 - u * u) * (0.97 - v * 0.8) * smooth((1 - v) * 4) * 0.76)
# 水煙の小滴は一つのメッシュにまとめる。
white = matte("飛沫の照返し", (0.78, 0.9, 1), 0.6, 1.14)
drops = Geo()
for j in range(62400):
    z = U(0.25, 125)
    w = 1 + smooth((129 - z) / 21) * 2 + smooth((80 - z) / 24) * 6
    x = R.gauss(0, w * 0.74)
    y = front(133 - z) + R.gauss(-1.1, w * 0.4)
    r = U(0.006, 0.024)
    dz = r * U(1.25, 6.35)
    drops.part([(x - r, y, z), (x + r, y + r, z), (x + r * 0.28, y, z - dz)], [(0, 1, 2)], 0)
drops.make("泡粒・滴", [white]).visible_shadow = False
# 流路の左右と岩棚を覆う低木。
for i in range(950):
    y = U(-100, -19)
    x = channel(y) + R.choice([-1, 1]) * U(8, 35)
    z = land(x, y)
    treeAt(x, y, z - 0.1, U(0.65, 3.8))
for i in range(146):
    x = R.choice([-1, 1]) * U(10, 61)
    z = U(83, 131)
    treeAt(x, cliff(x, z) - 0.35, z, U(0.52, 3.1), False, 0.93)
for x, y, h in [
    (25, -43, 43),
    (30, -46, 51),
    (29, -58, 48),
    (-36, -62, 49),
    (-37, -56, 42),
    (31, -23, 39),
]:
    treeAt(x, y, land(x, y) - 1.7, h, True)
# 遠景の森で上流側の谷を閉じる。
for i in range(125):
    treeAt(U(-23, 23), U(32, 58), U(140, 149), U(12, 23), i % 3 == 0)


group("11   飛瀧神社・鳥居  |  Approach")
# 観光写真を手掛かりにした鳥居の造形。位置と寸法は構図に合わせた推定値。
ivory = start("鳥居｜生成りの塗り")
stain = tex(scale(position(), (1, 1, 0.34)), 3.2, 6, 0.67, 0.42)
finish(
    ivory,
    ramp(stain, [(0.15, (0.21, 0.18, 0.098)), (0.44, (0.69, 0.63, 0.51)), (0.74, (0.9, 0.87, 0.74))]),
    0.68,
    stain,
    0.005,
)
ivory.diffuse_color = (0.83, 0.75, 0.54, 1)
wood = start("檜皮の笠木")
fibres = tex(scale(position(), (0.09, 1, 1)), 14, 4, 0.62, 0.28)
finish(
    wood,
    ramp(
        fibres,
        [(0.23, (0.029, 0.012, 0.008)), (0.51, (0.084, 0.038, 0.024)), (0.81, (0.244, 0.147, 0.068))],
    ),
    0.73,
    fibres,
    0.009,
)
wood.diffuse_color = (0.102, 0.052, 0.03, 1)
dark = matte("黒漆", (0.036, 0.027, 0.017))
gold = matte("古金色", (0.67, 0.38, 0.09), 0.31)
copper = matte("銅の緑青", (0.068, 0.139, 0.116), 0.44)
stoneGray = matte("礎石", (0.205, 0.191, 0.16))
blackTile = matte("瓦｜燻し銀", (0.072, 0.074, 0.08), 0.44)


def cube(name, c, dimensions, mat, bevel=0):
    g = Geo()
    v = [
        (i * dimensions[0] * 0.5, j * dimensions[1] * 0.5, k * dimensions[2] * 0.5)
        for i in [-1, 1]
        for j in [-1, 1]
        for k in [-1, 1]
    ]
    g.part(v, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], 0)
    ob = g.make(name, [mat])
    ob.location = c
    if bevel:
        mod = ob.modifiers.new("面取り", "BEVEL")
        mod.width = bevel
        mod.segments = 3
    return ob


cx = -15.40
cy = -131.6
floor = -24


def gate(x, y, z):
    return (cx + x, cy + y, floor + z)


def beam(name, h, wide, deep, thick, bend, material):
    g = Geo()
    n = 100
    for i in range(n + 1):
        t = i / n * 2 - 1
        z = h + bend * t**4
        x = t * (wide + thick * 0.41)
        g.verts.extend(
            [
                gate(x - t * thick * 0.45, -deep, z),
                gate(x - t * thick * 0.45, deep, z),
                gate(x, deep, z + thick),
                gate(x, -deep, z + thick),
            ]
        )
        if i:
            for j in range(4):
                k = 4 * i + j
                other = 4 * i + (j + 1) % 4
                g.faces.append((k - 4, other - 4, other, k))
                g.ids.append(0)
    g.faces.extend([(0, 3, 2, 1), (4 * n, 4 * n + 1, 4 * n + 2, 4 * n + 3)])
    g.ids.extend([0, 0])
    o = g.make(name, [material])
    mod = o.modifiers.new("面取り", "BEVEL")
    mod.width = 0.009
    mod.segments = 2


def capped(name, a, b, r, rt, mat):
    g = Geo()
    g.rod(a, b, r, rt, n=40)
    g.faces.extend([tuple(range(39, -1, -1)), tuple(range(40, 80))])
    g.ids.extend([0, 0])
    return g.make(name, [mat])


for i in (-1, 1):
    capped("柱", gate(i * 2.57, 0, -0.2), gate(i * 2.38, 0, 5.51), 0.31, 0.259, ivory)
    capped("台石", gate(i * 2.57, 0, -0.34), gate(i * 2.57, 0, 0.2), 0.465, 0.43, stoneGray)
    capped("根巻", gate(i * 2.55, 0, 0.19), gate(i * 2.535, 0, 0.74), 0.345, 0.33, copper)
    capped("台輪", gate(i * 2.38, 0, 5.37), gate(i * 2.38, 0, 5.53), 0.29, 0.37, ivory)
    cube("楔", gate(i * 2.40, 0, 4.58), (1.13, 0.19, 0.115), ivory, 0.017)
cube("貫", gate(0, 0, 4.34), (7.39, 0.26, 0.37), ivory, 0.019)
beam("島木", 5.44, 4.46, 0.25, 0.26, 0.49, ivory)
beam("笠木", 5.7, 4.59, 0.344, 0.23, 0.53, wood)
beam("屋根の縁", 5.91, 4.72, 0.46, 0.077, 0.56, dark)
beam("瓦の棟", 6.105, 4.76, 0.06, 0.087, 0.59, blackTile)
g = Geo()
for k in range(83):
    x = (k - 41) * 0.115
    z = 6.01 + 0.57 * (x / 4.72) ** 4
    for j in (-1, 1):
        g.rod(gate(x, j * 0.021, z + 0.112), gate(x, j * 0.48, z), 0.061, 0.057, 0, 10)
        g.rod(gate(x, j * 0.475, z), gate(x, j * 0.494, z - 0.006), 0.064, 0.064, 1, 10)
        g.faces.append(tuple(range(len(g.verts) - 10, len(g.verts))))
        g.ids.append(1)
g.make("軒丸瓦", [blackTile, dark])
cube("額束", gate(0, 0, 4.97), (0.49, 0.22, 0.98), ivory)
cube("扁額・縁", gate(0, -0.195, 4.95), (0.68, 0.135, 1.14), gold, 0.022)
cube("扁額・漆板", gate(0, -0.276, 4.95), (0.613, 0.056, 1.079), dark, 0.014)
fontpath = Path("C:/Windows/Fonts/yumindb.ttf")
if fontpath.exists():
    # フォントに依存しないよう額の四字は形状化する。
    font = bpy.data.fonts.load(str(fontpath))
    for i, letter in enumerate("飛瀧神社"):
        curve = bpy.data.curves.new("額字", "FONT")
        curve.body = letter
        curve.font = font
        curve.align_x = "CENTER"
        curve.align_y = "CENTER"
        curve.size = 0.38
        curve.extrude = 0.004
        txt = put("扁額 " + letter, curve)
        txt.rotation_euler.x = pi / 2
        txt.location = gate(0, -0.31, 5.32 - i * 0.242)
        curve.materials.append(gold)
        bpy.context.view_layer.update()
        ob = put(
            "刻字 " + letter,
            bpy.data.meshes.new_from_object(txt.evaluated_get(bpy.context.evaluated_depsgraph_get())),
        )
        ob.matrix_world = txt.matrix_world.copy()
        bpy.data.objects.remove(txt, do_unlink=True)
        bpy.data.curves.remove(curve)
    bpy.data.fonts.remove(font)


def lowerrope(t):
    return gate((t - 0.5) * 5.26, -0.17, 4.17 - 1.96 * t * (1 - t))


rope("注連縄", lowerrope, 0.095, 3, 34)
for i in range(5):
    shide("紙垂", lowerrope(0.17 + i * 0.165), 0.107, i)
cube("参道の基壇", gate(2, 0, -3), (30, 32, 5.98), stoneGray)
for j in range(3):
    cube("石段", gate(0, -2 + j * 0.38, 0.025 + j * 0.07), (7.23, 0.39, 0.11), stoneGray, 0.01)
# 左右の玉垣
for side in (-1, 1):
    for j in range(15):
        x = side * (2.92 + j * 0.29)
        cube("玉垣", gate(x, 0.12, 0.51), (0.117, 0.14, 0.97), ivory, 0.008)
    for z in (0.26, 0.81):
        cube("貫", gate(side * 4.97, 0.18, z), (4.45, 0.13, 0.105), ivory, 0.01)
    for j in range(3):
        x = side * (3 + j * 2)
        cube("親柱", gate(x, 0.13, 0.62), (0.19, 0.21, 1.28), ivory, 0.012)
        cube("笠", gate(x, 0.13, 1.29), (0.23, 0.24, 0.13), copper, 0.015)

group("12   渓流の近景  |  Riverbank")
for side in [-1, 1]:
    capped("縄掛け", (12 * side, 0.92, 134.35), (12 * side, 0.92, 139), 0.17, 0.128, wood)
    for j in range(3):
        capped(
            "縄留め",
            (12 * side, 0.92, 138.28 + j * 0.16),
            (12 * side, 0.92, 138.39 + j * 0.16),
            0.195,
            0.195,
            straw,
        )
    for j in range(30):
        x = U(7.3, 17.5) * side
        y = U(4.6, 8)
        treeAt(x, y, lip(x) - 0.46, U(2.2, 6.7), False)
for j in range(390):
    y = U(-122, -39)
    x = channel(y) + R.choice([-1, 1]) * U(0.3, 15)
    w = U(0.12, 1.8)
    z = max(land(x, y), river(y) - w * U(0.11, 0.78))
    placeRock(x, y, z, w, w * U(0.55, 1.23), w * U(0.5, 1.16), U(-pi, pi))
for j in range(155):
    y = U(-125, -27)
    x = channel(y) + U(-8, 8)
    a, b = grid(-1, 1, 0, 1, 8, 14)
    Y = y - b * U(0.78, 4.2)
    X = x + a * U(0.2, 1.43) + noise(4 * b, a, j) * 0.22
    Z = (
        river(Y)
        + 0.18 * fbm((X - channel(Y)) / 2, Y / 2, 27, 5)
        + 0.105
        + 0.15 * noise(a * 2, b * 3, j)
    )
    fall("淵の泡", X, Y, Z, unit(1 - a * a) * np.sin(b * pi) * U(0.7, 1.28))
for i in range(30):
    cloud(U(-18, 15), U(-41, -19), U(0, 9), U(7, 21), 3, U(5, 11), U(0.022, 0.063), 170 + i)


# 上流の岩が三筋を隔てる。下端は崖の中に埋め込む。
for j, (x, w, h) in enumerate(
    [(-8.1, 2.4, 1.6), (-3.39, 0.79, 1.07), (1.67, 1.13, 1.18), (7.6, 2.78, 1.46)]
):
    placeRock(x, 1.79, 132.77, w, 2.18, h, 0.07 * j)
for j in range(46):
    x = U(-14, 14)
    placeRock(
        x, U(0.81, 1.84), U(131.46, 132.55), U(0.23, 1.03), U(0.35, 1.08), U(0.35, 0.82), U(-1, 1)
    )

# 滝壺で上向きに弾けてから下がる水煙。手前には低い霧が漂う。
for j in range(40):
    x0 = U(-12, 12)
    cloud(x0, U(-24, -15), U(0, 4), U(2, 8), 2, U(3.5, 12), U(0.10, 0.26), j + 267)
for j in range(90):
    a, t = grid(-1, 1, 0, 1, 6, 28)
    x0 = U(-9, 9)
    x = x0 + t * U(-6, 6) + a * U(0.3, 0.94)
    y = U(-20, -15) - U(2, 10) * t + noise(a, t * 4, j)
    z = 4 * t * (1 - t) * U(0.6, 4.3) + fbm(t * 3, a * 2, j) * 0.52
    fall("砕ける波頭", x, y, z, unit((1 - a * a) * 2) * np.sin(t * pi) * U(0.24, 0.89))
# 岩に沿って垂れる蔓と、川岸から張り出すシダ。
group("13   水辺のシダと蔓  |  Understory")


def fern_model():
    bush = Geo()
    for i in range(13):
        angle = 2.4 * i + U(-0.37, 0.37)
        direction = Vector((cos(angle), sin(angle), 0))
        side = Vector((-sin(angle), cos(angle), 0))
        up = Vector((0, 0, 1))
        length = U(0.43, 1.16)
        height = U(0.42, 1.0)
        prev = Vector((0, 0, -0.05))
        tone = R.choice([2, 3, 3, 4, 5])
        for j in range(1, 22):
            t = j / 21
            p = length * (t * direction + t * (2 * height - t) * up)
            bush.rod(prev, p, 0.008 * (1.1 - t), 0.007 * (1.1 - t), tone, 3)
            prev = p
            if j < 4:
                continue
            for sign in [-1, 1]:
                width = length * (1 - t) ** 0.66 * U(0.11, 0.23)
                tip = p + sign * side * width + (0.72 * direction - 0.32 * up) * width
                mid = (p + tip) / 2 + 0.013 * up
                bush.part(
                    [p, mid + direction * 0.017, tip, mid - direction * 0.017], [(0, 1, 2, 3)], tone
                )
    obj = bush.make("ウラジロ", [bark] + leaves)
    data = obj.data
    bpy.data.objects.remove(obj, do_unlink=True)
    return data


ferns = [fern_model() for i in range(5)]
# 岩の上の植生は上半面にまとめて置く。
bpy.context.view_layer.update()
for ob in list(bpy.data.objects):
    if (
        not ob.name.startswith("転石")
        or ob.scale.z < 0.55
        or ob.location.y < -116
        or abs(ob.location.x) > 36
    ):
        continue
    x, y, z = ob.location
    if z < river(y) - 0.3 or R.random() > 0.45:
        continue
    for j in range(R.randint(2, 6)):
        plant = put("シダ", R.choice(ferns))
        summit = max(
            (R.choice(ob.data.vertices) for _ in range(16)), key=lambda v: (ob.matrix_world @ v.co).z
        )
        plant.location = ob.matrix_world @ summit.co - Vector((0, 0, 0.07))
        plant.rotation_euler = (U(-0.15, 0.69), U(-0.26, 0.36), U(-pi, pi))
        plant.scale = (U(0.67, 1.53),) * 3

ivy = Geo()
for i in range(230):
    x0 = R.choice([-1, 1]) * U(8, 41)
    z0 = U(13, 132)
    if z0 > 81 and x0 < 0 and abs(x0) < 18:
        continue
    y0 = cliff(x0, z0)
    for j in range(R.randint(3, 8)):
        x = x0 + U(-1.37, 1.37)
        y = min(y0, cliff(x, z0)) + U(-0.3, 0.24)
        z = z0
        prev = Vector((x, cliff(x, z0) + 0.21, z))
        tone = R.choice([1, 2, 2, 3, 4, 5])
        for k in range(R.randint(7, 36)):
            x += U(-0.123, 0.123)
            y -= U(-0.052, 0.099)
            z -= U(0.074, 0.17)
            here = Vector((x, y, z))
            ivy.rod(prev, here, 0.017, 0.014, tone, 3)
            prev = here
            width = U(0.07, 0.31)
            d = Vector(((-1) ** k, -0.75, U(-0.97, 0.48))) * width
            v = Vector((0, -0.32, 0.46)) * width
            ivy.part([here, here + d * 0.55 + v, here + d, here + d * 0.55 - v], [(0, 1, 2, 3)], tone)
ivy.make("節理に伸びる蔓", [bark] + leaves)

# 吹き上げられた飛沫。風下へ行くほど薄く広げる。
group("14   風に流れる霧  |  Drift")
for i in range(27):
    x = U(1, 18)
    cloud(x, -23 - U(0, 9), U(3, 12) + 0.4 * x, U(5, 13), 3, U(3.3, 7.2), U(0.023, 0.077), 560 + i)
for i in range(14):
    z = U(41, 78)
    cloud(U(-6, 6), front(133 - z) - 3, z, U(5, 11), 3, U(7, 14), U(0.037, 0.085), 640 + i)

group("09   朝の光と構図  |  Morning")
s.world = start("薄曇りの空", True)
p = node("TexCoord").outputs["Normal"]
bg = node("Background")
setval(
    bg,
    0,
    mix(
        ramp(tex(p, 2.6, 6, 0.55, 0.6), [(0.36, 0.02), (0.61, 1)]),
        (0.29, 0.53, 0.95, 1),
        (1.57, 1.68, 1.84, 1),
    ),
)
setval(bg, 1, 0.73)
out = node("OutputWorld")
setval(out, "Surface", bg.outputs[0])
layout(out)
sd = bpy.data.lights.new("朝日", "SUN")
sd.energy = 7.6
sd.color = (1, 0.87, 0.68)
sd.angle = 0.048
sun = put("朝日", sd)
sun.rotation_euler = Vector((0.99, 0.76, -1.30)).to_track_quat("-Z", "Y").to_euler()


# 谷に落ちる雲の影。太陽光だけを遮る面を稜線より高い位置へ配置。
cover = start("雲間の光")
coord = position()
density = tex(scale(coord, (1.0, 0.75, 1.0)), 0.019, 5, 0.55, 0.54)
openness = ramp(density, [(0.33, 0.26), (0.47, 0.46), (0.54, 0.88), (0.68, 1)])
transparent = node("BsdfTransparent")
setval(transparent, 0, openness)
output = node("OutputMaterial")
setval(output, 0, transparent.outputs[0])
layout(output)
shade = mesh(
    "雲の影",
    [(-342, -382, 228), (150, -382, 228), (150, 130, 228), (-342, 130, 228)],
    [(0, 1, 2, 3)],
    [cover],
)
shade.visible_camera = shade.visible_diffuse = shade.visible_glossy = shade.visible_transmission = False
shade.display_type = "WIRE"


def camera(name, loc, target, lens):
    d = bpy.data.cameras.new(name)
    d.lens = lens
    d.sensor_fit = "VERTICAL"
    d.sensor_height = 36
    d.clip_end = 900
    d.clip_start = 0.1
    o = put(name, d)
    o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    return o


wide = camera("01｜飛瀧・渓谷", (-9, -164, -4), (0, -3, 57.5), 38.5)
mid = camera("02｜中腹から滝壺へ", (6, -87, 6), (0, -7, 30), 39)
top = camera("03｜銚子口", (-9, -47, 117), (0, 0, 127), 51)
approach = camera("04｜鳥居越しに仰ぐ", (-11, -145, -22.4), (-9, -9, 41.5), 36)
s.camera = wide
wide.data.passepartout_alpha = 1
for area in bpy.context.screen.areas:
    if area.type == "VIEW_3D":
        sp = area.spaces.active
        sp.clip_end = 1100
        sp.overlay.show_overlays = False
        sp.region_3d.view_perspective = "CAMERA"
        sp.region_3d.view_distance = 150
        sp.region_3d.view_location = (0, 0, 60)
        sp.shading.color_type = "MATERIAL"
s.render.filepath = "//Nachi_II.png"
print("Saving", len(bpy.data.objects), flush=True)
bpy.ops.wm.save_as_mainfile(
    filepath=str(root / ("Nachi_II.blend" if master else "study.blend")), compress=True
)
if not master:
    s.render.filepath = str(root / "study.png")
    s.render.use_persistent_data = True
    bpy.ops.render.render(write_still=True)
    s.camera = approach
    s.render.filepath = str(root / "gate.png")
    bpy.ops.render.render(write_still=True)
    s.camera = top
    s.render.resolution_x = 616
    s.render.resolution_y = 437
    s.render.filepath = str(root / "lip.png")
    bpy.ops.render.render(write_still=True)
