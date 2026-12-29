"""那智御瀧・三稿 / Blender 5.3  |  +Z 上、+Y 上流。1 unit = 1 m。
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
if (root / ("Nachi_III.blend" if master else "study.blend")).exists():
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
s.view_settings.exposure = 0.263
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
    haze = mul(dist, 0.000171)
    glow = mix(haze, (0, 0, 0, 1), (0.38, 0.492, 0.545, 1))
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
    grain = tex(v, 9.2, 5, 0.72, 0.22)
    layers = tex(scale(v, (1, 1, 3.1)), 0.215, 7, 0.67, 0.39)
    patina = tex(v, 0.11, 7, 0.68, 0.45)
    chips = tex(v, 1.7, 5, 0.68, 0.25)
    cracks = node("TexVoronoi", feature="DISTANCE_TO_EDGE")
    setval(cracks, "Vector", scale(v, (0.44, 0.36, 0.17)))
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
    col = mix(wet, col, mix(1, col, (0.174, 0.193, 0.18, 1), "MULTIPLY"))
    col = mix(0.45, col, fissure, "MULTIPLY")
    col = mix(0.66, col, ramp(grain, [(0.25, 0.06), (0.54, 0.84), (0.72, 1.4)]), "MULTIPLY")
    moss = ramp(
        add(add(mul(patina, 0.43), mul(chips, 0.26)), mul(attr("Growth"), 0.46)),
        [(0.469, 0), (0.58, 1)],
    )
    green = ramp(
        add(mul(grain, 0.5), mul(chips, 0.5)),
        [(0.27, (0.009, 0.016, 0.003)), (0.48, (0.042, 0.078, 0.018)), (0.69, (0.141, 0.174, 0.04))],
    )
    # 岩の白い鉱物粒と細い鉱脈。苔の下には隠れる。
    mineral = tex(v, 17.2, 3, 0.62, 0.13)
    flakes = ramp(mineral, [(0.58, 0), (0.71, 0.51), (0.81, 0.85)])
    vein = tex(scale(v, (1, 0.46, 1.53)), 0.29, 5, 0.62, 0.16)
    pale = ramp(vein, [(0.48, 0), (0.495, 0.33), (0.501, 0.42), (0.514, 0)])
    col = mix(mul(add(pale, flakes), sub(0.78, mul(wet, 0.59))), col, (0.42, 0.363, 0.279, 1))
    col = mix(moss, col, green)
    rough = add(sub(0.85, mul(wet, 0.4)), mul(moss, 0.28))
    # 石目の凹凸の上に薄く残る水膜では反射の乱れを弱める。
    h = add(add(mul(layers, 0.45), mul(chips, 0.37)), add(mul(grain, 0.18), mul(fissure, 0.094)))
    finish(m, col, rough, h, 0.116 if kind else 0.218)
    bsdf = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")
    setval(bsdf, "Specular IOR Level", 0.225 if kind else 0.265)
    setval(bsdf, "Coat Weight", mul(0.064, mul(wet, sub(1, moss))))
    setval(bsdf, "Coat Roughness", add(0.26, mul(grain, 0.28)))
    setval(bsdf, "Coat Normal", bsdf.inputs["Normal"].links[0].from_socket)
    layout(next(n for n in tree.nodes if n.type == "OUTPUT_MATERIAL"))
    m.diffuse_color = (0.17, 0.16, 0.14, 1)
    return m


rock = stone("熊野酸性岩｜割れ目・濡れ・地衣類", 0)
debris = stone("転石｜花崗斑岩と苔", 1)
group("01   大雲取山の岩壁  |  Cliff")


# 三つの水路と仕切り岩。各水路の位置と幅は水の造形にも使う。
gates = [(-5.12, 0.84, 0.13), (-1.18, 1.98, 0.00), (4.04, 1.24, -0.19)]


def crest(x):
    a = np.minimum.reduce([abs(x - c) / w for c, w, _ in gates])
    low = sum(l * smooth((1.6 - abs(x - c) / w) * 2) for c, w, l in gates)
    return low + smooth((a - 0.66) / 0.75) * (0.63 + 0.42 * fbm(x * 0.61, x * 0.28, 142, 4))


def lip(x):
    return (
        132.94
        + crest(x)
        + smooth((np.abs(x) - 6.1) / 10)
        * (1.15 + np.abs(x) * 0.06 + fbm(x * 0.069, x * 0.017, 7) * 2.6)
    )


def brink(x):
    return 0.13 + 0.71 * np.sin(x * 0.62) + 0.53 * fbm(x * 0.35, x * 0.012, 111, 4)


def cliff(x, z):
    # 大きく後退した上部の岩壁を、向きの違う割れ目で切る。
    outer = smooth((np.abs(x) - 7) / 25)
    left = smooth((-x - 3) / 22)
    y = 1.04 + 5.8 * smooth((133 - z) / 13) - 8.7 * smooth((103 - z) / 43) - 6.5 * smooth((49 - z) / 49)
    y += (
        3.5 * left * smooth((116 - z) / 29)
        - 0.0032 * x * x
        + (outer * 3.9 + 0.6) * fbm(x / 34 + z / 64, z / 37 - x / 122, 9, 4)
    )
    u = x - 0.115 * z + fbm(0.04 * x + z * 0.037, z * 0.049 - x * 0.01, 42, 4) * 1.76
    v = z - 0.174 * x + 1.6 * fbm(x * 0.052 - z * 0.02, z * 0.034 + x * 0.019, 110, 4)
    # 大きな岩の突出は横一線にせず、層が途切れるところを後退させる。
    for i, (h, slope, thick, amount, xc, span) in enumerate(
        [
            (127, -0.04, 3.4, 3.9, -22, 32),
            (120, 0.13, 6.3, 3.7, 17, 24),
            (114, -0.17, 4.3, 5.1, -12, 29),
            (103, -0.08, 3.5, 3.7, 19, 28),
            (95, -0.21, 7.3, 6.1, -23, 25),
            (86, 0.15, 2.4, 4.7, 12, 21),
            (72, 0.06, 4.8, 4.4, 16, 28),
            (46, -0.23, 8, 3.7, -22, 25),
            (18, 0.13, 6.7, 3.7, 7, 32),
        ]
    ):
        dz = v - h + slope * x + noise(x * 0.3, z * 0.28, i) * 0.48
        y -= (
            amount
            * smooth((dz + thick) / (0.49 + thick * 0.34))
            * smooth((0.8 - dz) / 1.03)
            * smooth((span - abs(x - xc)) / 9)
        )
    # 斜めに走る節理と割れ面。周期的な格子を避けて谷筋ごとに傾きを変える。
    seam = noise(u / 4.6 + v / 31, v / 10.8 - u / 12, 23)
    blade = noise(u / 2.4 - v / 24, v / 12 + u / 6.3, 8)
    y += 1.53 * abs(seam) + 0.65 * np.tanh(5 * seam) + 0.81 * np.tanh(3.7 * blade)
    y += 0.69 * (1 - smooth(abs(blade) / 0.105))
    y += 0.78 * fbm(0.205 * u + 0.072 * v, 0.102 * v - 0.141 * u, 55, 5, 0.49)
    y += 0.34 * abs(fbm(v * 0.67 + u * 0.22, v * 0.24 - u * 0.45, 42, 4))
    y += 0.123 * fbm(x * 1.19 - z * 0.59, z * 0.97 + x * 0.42, 19, 4)
    # 水の通り道に深く削られた溝。滝口のへりは上流の床につなぐ。
    y += 1.82 * np.exp(-(((x + 0.9 - 0.06 * (z - 81)) / 4.3) ** 2)) * smooth((z - 68) / 19)
    t = smooth((133.85 - z) / 4.7)
    return y * t + (brink(x) + 0.6 * outer * noise(x * 0.25, z * 0.21, 7)) * (1 - t)


# 滝の近くの面に頂点を配分し、岩の割れ方に合わせて陰影を残す。
X, Z = grid(-1, 1, 0, 1, 1321, 1025)
X = X * (68 + 37 * (X**4))
Z = -6 + Z * (lip(X) + 6)
Y = cliff(X, Z)
wet = unit(
    1.23 - abs(X + 1.1) / 19 + 0.29 * noise(X / 1.8 + Z / 51, Z / 18) + 0.39 * smooth((86 - Z) / 51)
)
growth = unit(
    0.13
    + 0.41 * fbm(X / 8, Z / 10, 48)
    + 0.59 * smooth((abs(X) - 11) / 22)
    + 0.19 * smooth((93 - Z) / 35)
    - 0.64 * wet
)
surface("一の瀧｜浸食溝と節理", (X, Y, Z), rock, {"Damp": wet, "Growth": growth})
X, Y = grid(-106, 106, 0, 108, 701, 206)
Z = lip(X) + smooth(Y / 12) * (Y * 0.36 + fbm(X / 9, Y / 9, 12) * 3.2) - 0.035
surface(
    "滝口の上流台地",
    (X, Y + brink(X) - 0.02, Z),
    rock,
    {"Growth": unit(abs(X) / 10), "Damp": unit(1 - abs(X) / 14)},
)


# 流れを受ける岩盤の先端。岩棚と水流の衝突位置を関数で共有する。
def toe(x):
    return (
        72.0
        + 0.524 * x
        - 0.082 * x * x
        + 1.52 * np.sin(0.74 * x + 0.35)
        + 0.47 * noise(x * 1.3, 0.4, 165)
    )


def nose(x):
    return -8.52 + 2.2 * smooth((abs(x) - 3.3) / 4.9) + 0.77 * fbm(x * 0.37, x * 0.128, 202, 4)


X, T = grid(-14, 15, -1, 1, 410, 166)
Z = toe(X) + np.where(T > 0, 3.45 * T, 13.4 * T)
D = 1 - smooth((abs(X - 0.32) - 5.2) / 9.3)
fracture = fbm(X * 0.58 + T * 0.21, T * 3.7, 73, 5)
Y = nose(X) + np.where(T > 0, 11 * abs(T) ** 1.35, 6 * abs(T) ** 0.84) + fracture * 0.64
Y = Y * D + (cliff(X, Z) + 2.7) * (1 - D)
Y += smooth((-T - 0.44) / 0.54) * 7.5
surface(
    "水を受ける岩盤｜せり出し",
    (X, Y, Z),
    rock,
    {
        "Damp": unit(1.33 - abs(X) / 14 + fracture * 0.18),
        "Growth": unit(0.14 + abs(X) / 27 + 0.26 * fracture - 0.36 * D),
    },
)


# 斜面の基準面と流路
def channel(y):
    return -3 + 3 * np.sin(y * 0.091) + y * 0.066


def river(y):
    d = np.maximum(0, -y - 28)
    return -0.18 - 0.264 * d - 0.12 * np.sin(d * 1.64) - 0.26 * np.sin(d * 0.82) - 1.47 * smooth(d / 25)


def pool_radius(x, y):
    return np.hypot((x + 0.032 * (y + 16) ** 2) / 15.6, (y + 18.4) / 10.7)


def land(x, y):
    d = abs(x - channel(y))
    bed = (
        river(y)
        - 2.35
        + smooth((d - 4) / 17) * (3.1 + 0.29 * d + fbm(x * 0.068, y * 0.056, 48) * 3.8)
        + 0.0028 * d * d
        + smooth((y + 24) / 19) * smooth((d - 8) / 52) * 22
        + fbm(x * 0.22, y * 0.22, 29) * 1.13
    )
    r = pool_radius(x, y)
    # えぐれた深み、岸の浅い棚、谷から流れ出す瀬を切れ目なくつなぐ。
    bowl = (
        river(y)
        - 5.6
        + 4.6 * smooth((r - 0.14) / 0.84)
        + 1.95 * smooth((r - 0.86) / 0.45)
        + fbm(x / 3.7, y / 3.6, 162) * 0.55
    )
    side = bed + smooth((1.5 - r) / 0.37) * (bowl - bed)
    return side + smooth((-y - 23) / 7) * smooth((9 - d) / 5) * (np.minimum(side, bed) - side)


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
    pts = np.sign(pts) * (abs(pts) ** U(0.57, 0.92)) * f[:, None]
    # 水に削られた岩の稜線。平らな割れ面を残しつつ三角面の継ぎ目を消す。
    pts[:, 0] += 0.2 * pts[:, 2]
    pts[:, 2] = np.minimum(pts[:, 2], 0.78 + pts[:, 0] * 0.19 + pts[:, 1] * 0.13)
    pts[:, 1] = np.maximum(pts[:, 1], -0.84 + pts[:, 0] * 0.23 - pts[:, 2] * 0.06)
    pts += pts * (0.044 * fbm(x * 6 + z * 3, y * 6 - z * 2, i + 12, 4))[:, None]
    data.polygons.foreach_set("use_smooth", np.ones(len(data.polygons), dtype=bool))
    for v, p in zip(data.vertices, pts):
        v.co = p
    for key, values in [
        ("Growth", unit((z + U(-0.93, -0.12)) * 0.8 + U(0, 0.28))),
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
    if y < -8 and y > -34 and pool_radius(x, y) < 1.12:
        # 岸近くの岩だけが波間に顔を出す。中心部には転石を置かない。
        if pool_radius(x, y) < 0.88:
            o.location.z = land(x, y) - h * 0.68
        else:
            o.location.z = min(z, river(y) - h * 0.32 + 0.26)
    return o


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
    x = 17.8 * cos(t)
    y = -18.2 + 11.4 * sin(t)
    if y < -18 and abs(x - channel(y)) < 7.9:
        continue
    w = U(0.71, 3.15)
    placeRock(x, y, U(-1, 0.6), w, w * 0.86, w * 0.82, U(-1, 1))

# 水深と水面の乱れに合わせて透過率を変える。泡の下では反射を抑える。
group("03   滝壺と流れ  |  Water")
pool = start("滝壺｜浅瀬と深み")
p = position()
rip = tex(scale(p, (1, 1.5, 1.2)), 3.85, 5, 0.52, 0.38)
eddy = tex(scale(p, (1.06, 0.74, 1.5)), 1.24, 6, 0.65, 0.59)
bubble = tex(p, 6.3, 4, 0.61, 0.31)
foam_noise = add(mul(eddy, 0.54), mul(bubble, 0.21))
foamy = ramp(add(mul(attr("Foam"), 0.72), foam_noise), [(0.724, 0), (0.819, 0.46), (0.98, 1)])
# 流れの縁で裂ける細い泡。うねりの頂点に近い部分だけを白くする。
fizz = tex(scale(p, (1, 0.85, 1)), 9.3, 5, 0.64, 0.35)
lace = ramp(
    eddy,
    [(0.39, 0), (0.446, 0.32), (0.467, 0.8), (0.49, 0.12), (0.526, 0.08), (0.58, 0.61), (0.614, 0)],
)
edge = mul(attr("Crests"), mul(lace, ramp(fizz, [(0.36, 0.07), (0.59, 1)])))
foamy = calc("MAXIMUM", mul(foamy, ramp(fizz, [(0.26, 0.15), (0.54, 1)])), edge)

deep = attr("Depth")
teal = ramp(
    deep, [(0.02, (0.096, 0.157, 0.104)), (0.33, (0.016, 0.108, 0.093)), (0.89, (0.003, 0.039, 0.042))]
)
c = mix(foamy, teal, (0.65, 0.878, 0.899, 1))
finish(pool, c, add(0.098, mul(foamy, 0.52)), add(mul(rip, 0.46), mul(eddy, 0.58)), 0.058, em=0.085)
bs = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")
setval(bs, "IOR", 1.333)
setval(bs, "Transmission Weight", mul(sub(1, foamy), sub(0.84, mul(deep, 0.67))))
layout(next(n for n in tree.nodes if n.type == "OUTPUT_MATERIAL"))
pool.diffuse_color = (0.034, 0.142, 0.136, 1)
X, Y = grid(-23, 23, -130, 0, 425, 1015)
WX = X + channel(Y) * smooth((-Y - 24) / 8)
# 反射波は中心をずらして重ねる。滝直下は波頭を白くする。
radius = np.hypot(WX * 0.87, Y + 18)
ripples = fbm(WX * 0.72, Y * 0.76, 21, 4)
ring = np.sin(radius * 3.9 + ripples * 1.7 + 0.37 * np.sin(WX))
ring2 = np.sin(np.hypot(WX + 4.8, Y + 16.5) * 6.53 + 0.61 * ripples)
tumble = smooth((-Y - 23) / 8)
Z = river(Y) + fbm(X / 2, Y / 2, 27, 5) * (0.081 + tumble * 0.099)
Z += (0.185 * ring + 0.076 * ring2) * unit(1 - radius / 17) ** 1.5 + 0.021 * ripples
depth = unit((Z - land(WX, Y)) / 4.2)
foam = unit(
    1.17
    - radius / 10.6
    + 0.115 * ring
    + 0.168 * ripples
    + tumble * (0.38 + 0.51 * fbm(X * 0.79, Y * 0.4, 5))
)
crests = unit(
    0.24 + unit(1 - radius / 21) * (0.46 + 0.35 * ring + 0.18 * ring2) + tumble * 0.46 + 0.18 * ripples
)
surface("滝壺と瀬", (WX, Y, Z), pool, {"Foam": foam, "Depth": depth, "Crests": crests})

# 渓流の縁に水中の石を置く。遠浅の場所では水面の下に色が見える。
under = random.Random(1353)
for j in range(590):
    y = under.uniform(-118, -21)
    x = channel(y) + under.uniform(-7.5, 7.5)
    if y > -30:
        x = under.choice([-1, 1]) * under.uniform(6.8, 15)
    w = under.uniform(0.14, 0.93)
    obj = put("水底の礫", under.choice(stones))
    obj.scale = w, w * under.uniform(0.61, 1.29), w * under.uniform(0.4, 0.86)
    obj.rotation_euler = (0.18, -0.26, under.uniform(0, pi))
    top = river(y) - under.uniform(0.035, 0.38)
    base = land(x, y)
    if top - base > 1.6 * w:
        top = base + 1.6 * w
    obj.location = (x, y, top - obj.scale.z)
    obj.scale.z = max(obj.scale.z, 0.5 * (top - base))


# 小さな段瀑
def waterMat(name, spray=False):
    m = start(name)
    p = position()
    large = tex(scale(p, (1, 1, 0.48 if not spray else 1)), 1.04 if not spray else 0.214, 6, 0.62, 0.38)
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
    finish(m, col, 0.76, None if spray else fine, 0.035, em=0.29 if spray else 0.294, alpha=density)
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


# 崖の上端から飛び出し、岩盤の先端をかすめて滝壺へ落ちる。
def front(d):
    return (
        -0.995 * np.sqrt(np.maximum(d, 0)) - 4.21 * smooth((d - 60) / 16) - 2.9 * smooth((d - 76) / 45)
    )


def flow_axis(k, depth):
    off = gates[k][0]
    incoming = off * (1 - [0.61, 0.46, 0.63][k] * smooth((np.sqrt(np.maximum(depth, 0)) - 0.41) / 4.4))
    return (
        incoming
        + 0.41 * np.sin(depth * 0.061 + 0.83) * smooth(depth / 28)
        + 0.28 * smooth((depth - 22) / 17)
    )


def track(k, d, a):
    # 奥行きと落水量に応じて中腹の岩へ寄せる。
    x0 = flow_axis(k, d)
    y_in = brink(gates[k][0] + a * gates[k][1]) * (1 - smooth(d / 8))
    impact = 133 - toe(x0)
    wall = (nose(x0) - front(impact) - 0.18) * smooth((d - 33) / 23) * (1 - smooth((d - impact) / 13))
    return front(d) + y_in + wall


# 上流の細い瀬を段差の上まで連続させる。
for k, (cx0, half, lift) in enumerate(gates):
    a, t = grid(-1, 1, 0, 1, 39, 85)
    x = cx0 + half * a * (1.07 - 0.27 * t) + 0.29 * t * noise(a, t * 4, k)
    y = brink(x) + 7.9 * t
    z = 133.18 + lift + 0.36 * t + 0.086 * fbm(a * 1.3, t * 5, k)
    fall("岩間の早瀬", x, y, z, unit(6 * (1 - abs(a))))

for j in range(23):
    k = j % 3
    a, d = grid(-1, 1, -0.48, 136, 21 if j < 6 else 10, 567)
    seed = U(0, 80)
    t = unit(d / 133)
    center = flow_axis(k, d)
    fracture = 133 - toe(center) + U(-0.95, 0.82)
    hit = smooth((d - fracture + 1.2) / U(6, 15))
    spray = smooth((d - fracture) / U(25, 65))
    torn = smooth((d - 11) / 49)
    w = gates[k][1] * (1 if j < 3 else U(0.1, 0.50))
    drift = [-4.85, 0.12, 3.9][k] + U(-3.4, 3.63)
    curve = center + (0 if j < 3 else U(-0.8, 0.81)) * (1 - 0.54 * t)
    curve += drift * (0.31 * hit + 0.61 * spray) + U(-1.14, 1.1) * torn
    bend = fbm(1.1 * a + seed, d * 0.23, 14 + j, 4)
    wiggle = fbm(d / 8.7, seed, j, 4)
    width = (
        w
        * (1 - 0.455 * smooth(d / 13) + 0.32 * torn + 0.19 * noise(seed, d * 0.36))
        * (1 + hit * U(0.16, 1.5))
    )
    x = (
        curve
        + a * width
        + bend * (0.13 + 0.34 * torn + hit * 0.82)
        + wiggle * (0.08 + 0.35 * torn + 0.88 * hit)
    )
    y = track(k, d, a) + np.maximum(-d, 0) * 2.6 + U(-0.78, 0.91) * smooth(d / 13)
    y += bend * (0.22 + 0.42 * torn + 0.72 * hit) * smooth(d / 5) + hit * U(-2.83, 1.8) + 0.26 * a * a
    z = (
        133.18
        + gates[k][2]
        - np.maximum(d, 0)
        + (0.1 + 0.44 * hit) * bend
        + 0.048 * np.sin(np.minimum(d, 0) * 3.6)
    )
    holes = fbm(a * 2.6, d * 0.29, j + 93, 4)
    density = (1.24 if j < 3 else 0.54) * (1 - 0.77 * hit)
    density *= unit(1.29 + (0.48 + torn * 0.78) * holes - 0.48 * torn - 0.16 * hit)
    density *= 1 - smooth((d - U(112, 134)) / U(9, 26))
    fall(f"銚子口 | 流れ {j + 1:02d}", x, y, z, density * unit((1 - abs(a)) * 3.5))


# 庇に当たった水塊が弧を描く。短い筋は途中で泡に分解する。
for j in range(145):
    a, t = grid(-1, 1, 0, 1, 5, 91)
    start_x = U(-3.7, 3.36)
    d0 = 133 - toe(start_x) + U(-0.78, 0.4)
    side = 1 if start_x > -0.49 else -1
    d = d0 + U(17, 69) * (0.24 * t + 0.76 * t * t)
    x = start_x + side * t * U(1.5, 10.2) + 2.3 * t * t + t * t * U(-1.7, 1.6)
    flutter = fbm(t * 11, a * 0.6, j, 4)
    x += a * (U(0.07, 0.31) + t * U(0.24, 1.08)) + flutter * (0.17 + 0.44 * t)
    y = (
        front(d)
        + (nose(start_x) - front(d0) - 0.34) * (1 - t)
        + t * U(-1, 1)
        - t * U(1, 5.9)
        + 0.46 * flutter
    )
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
    cloud(U(-18, 12), U(-23, -13), U(0.4, 6), U(6, 22), 4, U(3, 11), U(0.058, 0.121), 45 + i)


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


# 同じ樹形でも新芽の量、葉の裏の透け方と色合いを変える。
def evergreen(i, tone):
    mat = start(f"深山｜葉色 {i}")
    seed = node("ObjectInfo").outputs["Random"]
    hue = ramp(
        seed,
        [
            (0.04, (0.62, 0.79, 1.02)),
            (0.45, (0.87, 0.88, 0.73)),
            (0.74, (1.18, 1.09, 0.72)),
            (0.99, (1.52, 1.05, 0.61)),
        ],
    )
    pigment = mix(1.0, (*tone, 1), hue, "MULTIPLY")
    face = node("NewGeometry").outputs["Backfacing"]
    # 薄い葉が日の光を通す色を裏面に加える。
    finish(mat, pigment, 0.76, em=add(0.035, mul(face, 0.23)))
    bsdf = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")
    setval(bsdf, "Specular IOR Level", 0.29)
    mat.diffuse_color = (*tone, 1)
    return mat


leaves = [evergreen(i, tone) for i, tone in enumerate(palette)]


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
            end = base + v * r * U(0.090, 0.231)
            if kind:
                end.z -= 0.18 * r
            side = Vector((-v.y, v.x, U(-0.77, 0.77))) * r * U(0.032, 0.076)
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
    o.scale = (q * U(0.74, 1.26), q * U(0.74, 1.36), q)
    o.rotation_euler = (lean + U(-0.06, 0.06), U(-0.09, 0.09), U(-pi, pi))
    if -34 < y < -8 and pool_radius(x, y) < 1.13:
        bpy.data.objects.remove(o, do_unlink=True)
        return None
    o.display_type = "BOUNDS" if abs(x) > 48 else "SOLID"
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
    y = U(-109, -30) - b * U(2, 7)
    x = channel(y) + U(-3, 3) + a * U(0.16, 0.79) + noise(a * 0.6, b * 3, j) * 0.28
    z = river(y) + 0.18 * fbm((x - channel(y)) / 2, y / 2, 27, 5) + 0.16 + noise(a * 2, b * 4, j) * 0.14
    fall("白波", x, y, z, unit((1 - abs(a)) * 2.3) * np.sin(b * pi) * 0.79)
for i in range(13):
    cloud(U(-18, 11), U(-23, -17), U(0.4, 7), U(6, 12), 3, U(4, 7), 0.046, 120 + i)


# 落水の縁の泡筋。滝口の水の幅は約13 mで下方へ合流する。
group("10   水筋と砕ける泡  |  Spindrift")
for i in range(103):
    k = i % 3
    u, d = grid(-1, 1, -0.7, U(24, 80), 4, 185)
    q = flow_axis(k, d) + U(-0.91, 0.91) * gates[k][1]
    w = U(0.036, 0.155)
    bend = fbm(d * 0.34, u * 0.16, i, 4)
    x = q + u * w + 0.127 * bend + smooth(d / 30) * U(-1.63, 1.63)
    y = track(k, d, u) + U(-1.06, 0.63) * smooth(d / 3) + 0.37 * bend + 0.27 * u + np.maximum(-d, 0)
    fall(
        "水の糸",
        x,
        y,
        133.11 + gates[k][2] - np.maximum(d, 0),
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
    r = U(0.004, 0.021)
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
# 白塗りは梁の下と柱の根元で雨の染みを強くする。
ivory = start("白木の塗り｜雨垂れと古い塗膜")
pt = position()
axis = node("SeparateXYZ")
setval(axis, 0, pt)
height = add(axis.outputs[2], 24)
shelter = ramp(
    mul(height, 0.15),
    [(0, 1), (0.19, 0.34), (0.55, 0.19), (0.65, 0.82), (0.72, 0.29), (0.82, 0.97), (1, 0.46)],
)
drip = tex(scale(pt, (1, 1, 0.114)), 11, 5, 0.55, 0.28)
pore = tex(pt, 97, 4, 0.69, 0.14)
old = tex(pt, 2.9, 6, 0.6, 0.31)
scratch = tex(scale(pt, (0.08, 0.89, 1)), 48, 3, 0.73, 0.19)
loss = ramp(add(mul(pore, 0.35), mul(scratch, 0.65)), [(0.65, 0), (0.73, 0.91)])
stain = ramp(add(mul(drip, 0.6), mul(old, 0.4)), [(0.28, 0.92), (0.415, 0.46), (0.51, 0.15), (0.72, 0)])
colour = mix(add(mul(stain, shelter), loss), (0.782, 0.734, 0.618, 1), (0.137, 0.098, 0.04, 1))
finish(ivory, colour, 0.66, sub(pore, mul(loss, 0.67)), 0.003)
ivory.diffuse_color = (0.76, 0.71, 0.63, 1)


def patina_mat(name, base, worn, scale_xyz, roughness, metal=0):
    m = start(name)
    p = position()
    marks = tex(scale(p, scale_xyz), 8.1, 5, 0.63, 0.33)
    pores = tex(p, 88, 3, 0.65, 0.22)
    amount = ramp(add(mul(marks, 0.61), mul(pores, 0.39)), [(0.28, 0.98), (0.47, 0.23), (0.62, 0.034)])
    finish(
        m,
        mix(amount, (*base, 1), (*worn, 1)),
        add(roughness, mul(amount, 0.22)),
        add(pores, amount),
        0.0031,
    )
    surf = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")
    setval(surf, "Metallic", metal)
    m.diffuse_color = (*base, 1)
    return m


wood = patina_mat("檜皮の笠木", (0.103, 0.039, 0.012), (0.31, 0.22, 0.11), (0.09, 1.8, 1.9), 0.61)
dark = patina_mat("黒漆", (0.016, 0.012, 0.008), (0.106, 0.049, 0.026), (0.19, 1, 1.4), 0.43)
gold = patina_mat("古金色", (0.75, 0.425, 0.107), (0.24, 0.09, 0.023), (1.4, 1, 1.2), 0.33, 0.53)
copper = patina_mat("緑青", (0.071, 0.156, 0.122), (0.29, 0.175, 0.072), (1, 1, 0.42), 0.52, 0.24)
stoneGray = patina_mat("礎石", (0.24, 0.22, 0.18), (0.046, 0.053, 0.024), (1, 1, 1), 0.77)
blackTile = patina_mat("瓦｜燻し銀", (0.063, 0.061, 0.058), (0.211, 0.206, 0.18), (1, 0.4, 1), 0.53)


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
# 梁の合わせ目と額の留め具。棟瓦の端には段付きの小さな円を入れる。
for side in (-1, 1):
    for h in [4.48, 5.42]:
        capped(
            "額の留め具",
            gate(side * 0.273, -0.305, h),
            gate(side * 0.273, -0.326, h),
            0.017,
            0.014,
            gold,
        )
    for h in [4.33, 5.42]:
        for dx in [-0.15, 0.15]:
            capped(
                "木栓",
                gate(side * (2.4 + dx), -0.18, h),
                gate(side * (2.4 + dx), -0.253, h),
                0.025,
                0.023,
                wood,
            )
    for z in [0.31, 0.68]:
        capped("根巻の縁", gate(side * 2.55, 0, z), gate(side * 2.55, 0, z + 0.018), 0.35, 0.35, copper)
for k in range(83):
    x = (k - 41) * 0.115
    z = 6.006 + 0.57 * (x / 4.72) ** 4
    capped("軒先の紋", gate(x, -0.491, z), gate(x, -0.504, z), 0.042, 0.039, blackTile)
    capped("軒先の鋲", gate(x, -0.502, z), gate(x, -0.51, z), 0.014, 0.012, dark)
# 縄の先からほつれた藁。滝口の大注連縄には鳥居より太い繊維を使う。
fuzz = Geo()
fray = random.Random(375)
for line, width in [(lowerrope, 0.095), (highrope, 0.148)]:
    for i in range(810):
        t = fray.random()
        strand = Vector(line(t))
        phi = fray.uniform(0, 2 * pi)
        strand += Vector((0, sin(phi), cos(phi))) * width * 0.44
        tip = strand + Vector((fray.uniform(-0.53, 0.54), -0.24, fray.uniform(-0.72, 0.16))) * width
        fuzz.rod(strand, tip, width * 0.013, 0.0003, 0, 3)
fuzz.make("藁の先", [straw])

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
    capped("縄掛け", (12 * side, 0.92, 132.92), (12 * side, 0.92, 139), 0.17, 0.128, wood)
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
        x = U(9.4, 19.7) * side
        y = U(4.6, 8)
        treeAt(x, y, lip(x) - 0.27, U(2.2, 6.7), False)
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
    X = x + a * U(0.16, 0.91) + noise(4 * b, a, j) * 0.22
    Z = (
        river(Y)
        + 0.18 * fbm((X - channel(Y)) / 2, Y / 2, 27, 5)
        + 0.105
        + 0.15 * noise(a * 2, b * 3, j)
    )
    fall("淵の泡", X, Y, Z, unit(1 - a * a) * np.sin(b * pi) * U(0.45, 0.87))
for i in range(30):
    cloud(U(-18, 15), U(-30, -17), U(1, 8), U(7, 21), 3, U(5, 11), U(0.011, 0.031), 170 + i)


# 滝口に入り込む岩。中心の水路より左右を少し後退させる。
for j, (x, w, h) in enumerate(
    [(-8.4, 2.45, 1.49), (-3.73, 0.76, 0.93), (1.78, 1.08, 1.51), (6.61, 1.31, 1.24)]
):
    ob = placeRock(x, brink(x) + 0.93, 132.82, w, 1.74, h, 0.04 * j)
    ob.rotation_euler.y = [0.31, -0.18, 0.39, -0.21][j]
for j in range(46):
    x = U(-14, 14)
    placeRock(
        x,
        brink(x) + U(0.17, 1.31),
        U(131.38, 132.36),
        U(0.23, 1.03),
        U(0.46, 1.63),
        U(0.36, 0.87),
        U(-1, 1),
    )

# 滝壺で上向きに弾けてから下がる水煙。手前には低い霧が漂う。
for j in range(40):
    x0 = U(-12, 12)
    cloud(x0, U(-21, -15), U(0.8, 4.5), U(2, 8), 2, U(3.5, 12), U(0.063, 0.155), j + 267)
for j in range(90):
    a, t = grid(-1, 1, 0, 1, 6, 28)
    x0 = U(-9, 9)
    x = x0 + t * U(-6, 6) + a * U(0.3, 0.94)
    y = U(-20, -15) - U(2, 7.1) * t + noise(a, t * 4, j)
    z = 4 * t * (1 - t) * U(0.4, 2.6) + fbm(t * 3, a * 2, j) * 0.52
    fall("砕ける波頭", x, y, z, unit((1 - a * a) * 2) * np.sin(t * pi) * U(0.16, 0.52))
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
    cloud(x, -23 - U(0, 9), U(3, 12) + 0.4 * x, U(5, 13), 3, U(3.3, 7.2), U(0.014, 0.061), 560 + i)
for i in range(14):
    z = U(41, 78)
    cloud(U(-6, 6), front(133 - z) - 3, z, U(5, 11), 3, U(7, 14), U(0.037, 0.085), 640 + i)

# 枯れ枝の先ほど細くし、谷の低い位置には根返りと倒木を置く。
group("15   倒木と根  |  Deadwood")
drybark = patina_mat("白く乾いた枝", (0.175, 0.117, 0.067), (0.44, 0.38, 0.27), (1.2, 1.35, 0.13), 0.84)
sapwood = patina_mat("折れた芯", (0.276, 0.187, 0.092), (0.48, 0.37, 0.25), (0.7, 0.84, 0.92), 0.79)
rng_wood = random.Random(7401)
W = rng_wood.uniform
limbs = Geo()


def twig(a, d, r, layers, m):
    mid = a + d * 0.53 + Vector((W(-0.14, 0.14), W(-0.1, 0.1), W(-0.17, 0.17))) * d.length
    end = a + d
    limbs.rod(a, mid, r, r * 0.76, m, 6)
    limbs.rod(mid, end, r * 0.76, r * 0.31, m, 5)
    if layers:
        for j in range(2):
            length = d.length * W(0.44, 0.72)
            vec = (
                d.normalized() + Vector((W(-0.79, 0.81), W(-0.91, 0.83), W(-0.48, 0.97)))
            ).normalized()
            twig(end if j == 0 else mid, vec * length, r * 0.46, layers - 1, m)


# 株元から伸びる根を実際の斜面に沿わせる。
for tree_ob in list(bpy.data.objects):
    if not tree_ob.name.startswith("杉"):
        continue
    x, y, z = tree_ob.location
    if y > -9 or abs(x) > 51 or y < -107:
        continue
    size = tree_ob.scale.z
    base = Vector((x, y, z))
    for i in range(5):
        phi = 1.256 * i + W(0, 0.43)
        dist = W(1.2, 2.2) * size
        prev = base + Vector((0, 0, size * 1.44))
        for k in range(1, 7):
            a = phi + W(-0.092, 0.09)
            px = x + cos(a) * dist * k / 6
            py = y + sin(a) * dist * k / 6
            p = Vector((px, py, land(px, py) + 0.08))
            limbs.rod(prev, p, size * (7 - k) * 0.057, size * (6.23 - k) * 0.057, 0, 7)
            prev = p
    for i in range(18):
        phi = W(0, 6.28)
        a = base + Vector((0, 0, W(2.3, 12.5) * size))
        d = Vector((cos(phi), sin(phi), W(-0.92, 0.36))) * W(0.48, 2.15) * size
        twig(a, d, 0.048 * size, rng_wood.randint(1, 3), rng_wood.choice([0, 0, 0, 1]))


def log_span(a, b, w):
    delta = b - a
    pts = [a.lerp(b, i / 11) + Vector((0, 0, 0.23 * sin(pi * i / 11))) for i in range(12)]
    for i in range(11):
        p = pts[i]
        r = w * (1 - i * 0.035)
        limbs.rod(p, pts[i + 1], r, r - 0.023 * w, 0, 13)
        for j in range(2):
            twig(p, Vector((W(-0.74, 0.88), W(-0.65, 0.57), W(0.04, 1.29))) * w * 2.7, r * 0.19, 1, 1)
    for i in range(9):
        a0 = 2 * pi * i / 9
        limb = Vector((cos(a0), sin(a0), W(-0.49, 1))) * W(1.6, 4.59) * w
        twig(a, limb, w * 0.23, 2, 0)
    limbs.rod(b, b + delta.normalized() * w * 0.14, w * 0.61, w * 0.59, 2, 12)
    limbs.faces.append(tuple(range(len(limbs.verts) - 12, len(limbs.verts))))
    limbs.ids.append(2)


for x1, y1, x2, y2, w in [
    (16.7, -28, 10.6, -24, 0.34),
    (-17.2, -29, -9.9, -36, 0.31),
    (-18.4, -65, -10.8, -74, 0.24),
    (4.3, -85, -1.6, -77, 0.26),
    (-23, -85, -18, -94, 0.41),
    (-3.7, -103, 1.9, -97, 0.24),
]:
    a = Vector((x1, y1, max(land(x1, y1), river(y1)) + 0.49))
    b = Vector((x2, y2, max(land(x2, y2), river(y2)) + 0.26))
    log_span(a, b, w)
# 節理の縁から谷へ伸びる枯れ枝。
for i in range(68):
    x = W(12, 44) * rng_wood.choice([-1, 1])
    z = W(9, 128)
    base = Vector((x, cliff(x, z) + 0.29, z))
    twig(
        base,
        Vector((-np.sign(x) * W(0.48, 1.71), W(-2.6, -1.1), W(0.31, 2.11))),
        W(0.04, 0.126),
        3,
        rng_wood.choice([0, 1]),
    )
limbs.make("枝折れと根張り", [bark, drybark, sapwood])

# 砂礫のすき間に伸びる葉を、岩の実際の表面と地面に生やす。
group("16   瀬の草むら  |  Bank")
grass = Geo()
turf_rng = random.Random(492)
V = turf_rng.uniform


def tuft_grass(pos, height):
    for k in range(22):
        phi = k * 2.4 + V(-0.58, 0.56)
        side = Vector((-sin(phi), cos(phi), 0)) * V(0.011, 0.026)
        h = V(0.58, 1.23) * height
        flow = Vector((cos(phi), sin(phi), 0)) * V(0.31, 1.21) * h
        bend = Vector((0, 0, 1)) * h
        a = pos + 0.04 * flow
        b = a + 0.47 * flow + 0.79 * bend
        c = a + flow + V(0.44, 1.11) * bend
        tone = turf_rng.choice([1, 2, 3, 4, 4, 5, 6])
        grass.part([a - side, a + side, b + side, b - side, c], [(0, 1, 2, 3), (2, 4, 3)], tone)


for i in range(690):
    y = V(-114, -29)
    x = channel(y) + turf_rng.choice([-1, 1]) * V(5.4, 15)
    z = land(x, y)
    if z > river(y) - 0.11:
        tuft_grass(Vector((x, y, z - 0.064)), V(0.15, 0.66))
for stone_ob in list(bpy.data.objects):
    if not stone_ob.name.startswith("転石") or stone_ob.scale.z < 0.45:
        continue
    x, y, z = stone_ob.location
    if abs(x) > 24 or y < -114 or y > -15 or z < river(y) - 0.27:
        continue
    for j in range(turf_rng.randint(1, 5)):
        co = stone_ob.matrix_world @ turf_rng.choice(stone_ob.data.vertices).co
        if co.z < z + stone_ob.scale.z * 0.19:
            continue
        tuft_grass(co - Vector((0, 0, 0.041)), V(0.08, 0.39))
grass.make("谷の草むら", [bark] + leaves)

group("09   朝の光と構図  |  Morning")
s.world = start("薄曇りの空", True)
p = node("TexCoord").outputs["Normal"]
bg = node("Background")
setval(
    bg,
    0,
    mix(
        ramp(tex(p, 2.6, 6, 0.55, 0.6), [(0.36, 0.02), (0.61, 1)]),
        (0.34, 0.59, 1.04, 1),
        (1.34, 1.48, 1.65, 1),
    ),
)
setval(bg, 1, 0.81)
out = node("OutputWorld")
setval(out, "Surface", bg.outputs[0])
layout(out)
sd = bpy.data.lights.new("朝日", "SUN")
sd.energy = 8.1
sd.color = (1, 0.834, 0.602)
sd.angle = 0.081
sun = put("朝日", sd)
sun.rotation_euler = Vector((1.113, 0.58, -1.19)).to_track_quat("-Z", "Y").to_euler()


# 谷に落ちる雲の影。太陽光だけを遮る面を稜線より高い位置へ配置。
cover = start("雲間の光")
coord = position()
density = tex(scale(coord, (1.0, 0.75, 1.0)), 0.029, 5, 0.55, 0.56)
openness = ramp(density, [(0.33, 0.18), (0.45, 0.32), (0.54, 0.98), (0.68, 1)])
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

# 林のすき間から差し込む光を受ける谷の空気。水煙とは独立させる。
air = start("谷を満たす空気")
scatter = node("VolumeScatter")
setval(scatter, "Density", 0.000336)
setval(scatter, "Color", (0.707, 0.875, 1, 1))
setval(scatter, "Anisotropy", 0.31)
air_out = node("OutputMaterial")
setval(air_out, "Volume", scatter.outputs[0])
layout(air_out)
haze_box = cube("谷の湿気", (0, -47, 36), (143, 135, 166), air)
haze_box.display_type = "WIRE"
s.cycles.volume_bounces = 1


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
pool_cam = camera("05｜深みと波打ち際", (-3.04, -41.6, 14.1), (-2.2, -19, 0.54), 29.7)
gate_cam = camera("06｜扁額と檜皮", (-15.86, -139.8, -21.62), (-15.33, -131.5, -19.52), 42)
stream_cam = camera("07｜渓流から見上げる", (-10.4, -81, -10.42), (-6, -44, 1.54), 35)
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
s.render.filepath = "//Nachi_III.png"
print("Saving", len(bpy.data.objects), flush=True)
bpy.ops.wm.save_as_mainfile(
    filepath=str(root / ("Nachi_III.blend" if master else "study.blend")), compress=True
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
