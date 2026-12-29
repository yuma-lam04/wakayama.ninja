# 保存済みのシーンを読み込み、前稿と同じカメラから4枚を書き出す。
from pathlib import Path

import bpy

s = bpy.context.scene
s.render.use_persistent_data = True
s.cycles.use_adaptive_sampling = True
s.cycles.adaptive_threshold = 0.084
s.cycles.adaptive_min_samples = 4
s.cycles.max_bounces = 3
s.cycles.diffuse_bounces = 1
print(
    "Scene",
    len(s.objects),
    len(bpy.data.meshes),
    len(bpy.data.materials),
    len(bpy.data.cameras),
    flush=True,
)
print("External", bpy.utils.blend_paths(absolute=True), flush=True)
root = Path(__file__).resolve().parent / "renders"
root.mkdir(exist_ok=True)
for i, w, h, samples, name in [
    [1, 990, 1320, 12, "Nachi"],
    [4, 900, 1200, 10, "Torii"],
    [3, 840, 578, 8, "Shimenawa"],
    [2, 693, 924, 8, "Basin"],
]:
    if (root / (name + ".png")).exists():
        continue
    s.camera = next(o for o in s.objects if o.type == "CAMERA" and o.name.startswith(f"{i:02d}"))
    s.render.resolution_x = w
    s.render.resolution_y = h
    s.cycles.samples = samples
    s.render.filepath = str(root / (name + ".png"))
    print("Rendering " + name, flush=True)
    bpy.ops.render.render(write_still=True)
