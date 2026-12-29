# 各カメラの画角を変えず、同じシーンから構図を切り替える。
from pathlib import Path

import bpy

s = bpy.context.scene
s.render.use_persistent_data = True
s.cycles.use_adaptive_sampling = True
s.cycles.adaptive_threshold = 0.078
s.cycles.adaptive_min_samples = 4
s.cycles.max_bounces = 4
s.cycles.diffuse_bounces = 1
root = Path(__file__).resolve().parent / "renders"
root.mkdir(exist_ok=True)
print(
    "Scene",
    len(s.objects),
    len(bpy.data.meshes),
    len(bpy.data.materials),
    len(bpy.data.cameras),
    bpy.utils.blend_paths(absolute=True),
    flush=True,
)
# 渓谷だけを見るときは、水と泡を含むメッシュだけ非表示にする。
wet = [
    o
    for o in s.objects
    if o.type == "MESH"
    and (
        o.name.startswith("泡粒・滴")
        or any(
            m and m.name.startswith(("奔流", "水煙", "滝壺｜", "水面｜", "水泡｜"))
            for m in o.data.materials
        )
    )
]
for i, w, h, samples, name in [
    [7, 756, 504, 8, "Stream"],
    [6, 900, 600, 9, "Plaque"],
    [4, 945, 1260, 11, "Torii"],
    [1, 1080, 1440, 13, "Nachi"],
    [3, 912, 627, 10, "Shimenawa"],
    [5, 810, 540, 8, "Pool"],
    [2, 702, 936, 9, "Basin"],
    [1, 750, 1000, 7, "DryFull"],
]:
    path = root / (name + ".png")
    if path.exists():
        continue
    for o in wet:
        o.hide_render = name.startswith("Dry")
    s.camera = next(o for o in s.objects if o.type == "CAMERA" and o.name.startswith(f"{i:02d}"))
    # 鳥居の正面は柱を傾けずに画面を上へずらし、手前の基壇を画角から外す。
    if name == "Plaque":
        s.camera.data.shift_y = 0.102
    s.render.resolution_x = w
    s.render.resolution_y = h
    s.cycles.samples = samples
    s.render.filepath = str(path)
    print("Rendering", name, len(wet), flush=True)
    bpy.ops.render.render(write_still=True)
