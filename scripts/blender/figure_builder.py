"""Builds a cake-topper figure from a JSON plan (made by Claude, validated by lib/figures.js).

Run by the server:
  blender -b --factory-startup -P figure_builder.py -- plan.json out.glb out.png

This script only reads numbers, colours and shape names from the plan. Nothing in the plan
is ever executed as code.
"""
import json
import math
import sys

import bpy
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1:]
plan_path, glb_path, png_path = argv[0], argv[1], argv[2]
with open(plan_path, encoding="utf-8") as f:
    plan = json.load(f)

SHAPES = {"sphere", "cube", "cylinder", "cone", "torus", "capsule"}
FINISH = {  # roughness, metallic, clearcoat-ish specular
    "matte": (0.75, 0.0),
    "sugar": (0.5, 0.0),
    "glossy": (0.12, 0.0),
    "metallic": (0.25, 1.0),
}

# ---------- empty scene ----------
for obj in list(bpy.data.objects):
    bpy.data.objects.remove(obj, do_unlink=True)


def hex_to_rgba(h):
    h = h.lstrip("#")
    srgb = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    lin = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in srgb]  # sRGB -> linear
    return (*lin, 1.0)


materials = {}


def material(color, finish):
    key = (color, finish)
    if key in materials:
        return materials[key]
    rough, metal = FINISH.get(finish, FINISH["sugar"])
    mat = bpy.data.materials.new(name=f"{finish}_{color}")
    rgba = hex_to_rgba(color)
    mat.diffuse_color = rgba  # used by the preview renderer
    try:
        mat.use_nodes = True  # always on in newer Blender versions
    except Exception:
        pass
    bsdf = mat.node_tree.nodes.get("Principled BSDF") if mat.node_tree else None
    if bsdf:
        bsdf.inputs["Base Color"].default_value = rgba
        bsdf.inputs["Roughness"].default_value = rough
        bsdf.inputs["Metallic"].default_value = metal
    mat.roughness = rough
    mat.metallic = metal
    materials[key] = mat
    return mat


def add_part(p):
    shape = p["shape"]
    if shape not in SHAPES:
        return None
    if shape in ("sphere", "capsule"):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=1)
    elif shape == "cube":
        bpy.ops.mesh.primitive_cube_add(size=2)
    elif shape == "cylinder":
        bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=1, depth=2)
    elif shape == "cone":
        bpy.ops.mesh.primitive_cone_add(vertices=32, radius1=1, radius2=0, depth=2)
    elif shape == "torus":
        bpy.ops.mesh.primitive_torus_add(major_radius=1, minor_radius=0.3, major_segments=40, minor_segments=16)
    obj = bpy.context.active_object
    pos, rot, scl = p["position"], p["rotation"], p["scale"]
    if shape == "capsule":  # an elongated sphere
        scl = {"x": scl["x"], "y": scl["y"], "z": scl["z"] * 1.6}
    obj.location = (pos["x"], pos["y"], pos["z"])
    obj.rotation_euler = (math.radians(rot["x"]), math.radians(rot["y"]), math.radians(rot["z"]))
    obj.scale = (scl["x"], scl["y"], scl["z"])
    obj.data.materials.append(material(p["color"], p["finish"]))
    # soft, hand-made look: rounded edges and smooth shading
    if shape == "cube":
        bev = obj.modifiers.new("bevel", "BEVEL")
        bev.width = 0.15
        bev.segments = 3
    if shape in ("cube", "cylinder", "cone"):
        sub = obj.modifiers.new("smooth", "SUBSURF")
        sub.levels = 1
        sub.render_levels = 1
    for poly in obj.data.polygons:
        poly.use_smooth = True
    return obj


parts = [o for o in (add_part(p) for p in plan.get("parts", [])) if o]
if not parts:
    sys.exit(1)

# ---------- normalise: stand on z = 0, centred, 1 unit tall ----------
bpy.context.view_layer.update()
lo = Vector((1e9, 1e9, 1e9))
hi = Vector((-1e9, -1e9, -1e9))
for o in parts:
    for corner in o.bound_box:
        w = o.matrix_world @ Vector(corner)
        lo = Vector((min(lo.x, w.x), min(lo.y, w.y), min(lo.z, w.z)))
        hi = Vector((max(hi.x, w.x), max(hi.y, w.y), max(hi.z, w.z)))
height = max(hi.z - lo.z, 1e-3)
k = 1.0 / height
centre = Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z))
root = bpy.data.objects.new("figure", None)
bpy.context.scene.collection.objects.link(root)
for o in parts:
    o.parent = root
root.location = -centre * k
root.scale = (k, k, k)
bpy.context.view_layer.update()

# ---------- export the 3D model for the website ----------
bpy.ops.export_scene.gltf(filepath=glb_path, export_format="GLB", export_apply=True)

# ---------- preview picture for the baker ----------
scene = bpy.context.scene
scene.render.engine = "BLENDER_WORKBENCH"
shading = scene.display.shading
shading.light = "STUDIO"
shading.color_type = "MATERIAL"
shading.show_specular_highlight = True
try:
    shading.show_shadows = True
    shading.show_cavity = True
except Exception:
    pass
scene.render.film_transparent = True
try:
    scene.view_settings.view_transform = "Standard"  # show the colours as chosen, not darkened
except Exception:
    pass
scene.render.resolution_x = 640
scene.render.resolution_y = 640
scene.render.image_settings.file_format = "PNG"

cam_data = bpy.data.cameras.new("cam")
cam_data.lens = 50
cam = bpy.data.objects.new("cam", cam_data)
scene.collection.objects.link(cam)
cam.location = (0.0, -1.85, 0.8)  # in front of the figure (front faces -y), slightly above
direction = Vector((0.0, 0.0, 0.5)) - cam.location
cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
scene.camera = cam
scene.render.filepath = png_path
bpy.ops.render.render(write_still=True)
print("figure ok", len(parts), "parts")
