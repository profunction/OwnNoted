"""The brainstorm animation: one thought grows branches, every branch grows its own, and it starts again.
Run with Blender's Python module: python tools/idea_process.py <output folder> [first frame] [step]"""
import math
import sys
import bpy
from mathutils import Vector

out, first, step = sys.argv[1], int(sys.argv[2] if len(sys.argv) > 2 else 0), int(sys.argv[3] if len(sys.argv) > 3 else 1)
FRAMES = 96
COLORS = ["#6f86ab", "#c9a25a", "#8794a8", "#4d6a99", "#d8dde6", "#a98645"]


def linear(code):
    return tuple(((int(code[i:i + 2], 16) / 255 + 0.055) / 1.055) ** 2.4 for i in (1, 3, 5)) + (1,)


bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def paint(code, glow=0.0, rough=0.28, metal=0.0):
    made = bpy.data.materials.new(code)
    made.use_nodes = True
    node = made.node_tree.nodes["Principled BSDF"]
    node.inputs["Base Color"].default_value = linear(code)
    node.inputs["Roughness"].default_value = rough
    node.inputs["Metallic"].default_value = metal
    node.inputs["Emission Color"].default_value = linear(code)
    node.inputs["Emission Strength"].default_value = glow
    return made


paints = [paint(code, 0, 0.24, 0.85) for code in COLORS]
wire = paint("#8c98ac", 0, 0.3, 0.8)


def ease(value):
    """0 to 1 that slows down at the end, for things that pop up."""
    value = max(0.0, min(1.0, value))
    return 1 - (1 - value) ** 3


def shrink(frame):
    """Everything folds back into the first thought before the loop starts again."""
    return 1 - max(0.0, min(1.0, (frame - 84) / 11)) ** 2


def ball(place, size, material, born):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=1, location=place)
    thing = bpy.context.object
    bpy.ops.object.shade_smooth()
    thing.data.materials.append(material)
    for frame in range(FRAMES):
        scale = max(0.0001, size * ease((frame - born) / 12) * shrink(frame))
        thing.scale = (scale,) * 3
        thing.location = Vector(place) * shrink(frame)
        thing.keyframe_insert("scale", frame=frame)
        thing.keyframe_insert("location", frame=frame)
    return thing


def stalk(start, end, thick, material, born):
    curve = bpy.data.curves.new("stalk", "CURVE")
    curve.dimensions, curve.bevel_depth, curve.bevel_resolution, curve.use_fill_caps = "3D", thick, 4, True
    line = curve.splines.new("BEZIER")
    line.bezier_points.add(1)
    a, b = Vector(start), Vector(end)
    bend = (b - a).cross(Vector((0, 0, 1))) * 0.16
    for point, place, near, far in ((line.bezier_points[0], a, a - (b - a) / 3, a + (b - a) / 3 + bend), (line.bezier_points[1], b, b - (b - a) / 3 + bend, b + (b - a) / 3)):
        point.co, point.handle_left, point.handle_right = place, near, far
    curve.materials.append(material)
    thing = bpy.data.objects.new("stalk", curve)
    scene.collection.objects.link(thing)
    for frame in range(FRAMES):
        curve.bevel_factor_end = max(0.001, min(1.0, (frame - born) / 9))
        curve.keyframe_insert("bevel_factor_end", frame=frame)
        # A branch that has not begun would show as a dot.
        thing.scale = (max(0.0001, shrink(frame)) if frame >= born else 0.0001,) * 3
        thing.keyframe_insert("scale", frame=frame)


# The first thought: a polished sphere with two fine rings around it.
bulb = bpy.data.objects.new("thought", None)
scene.collection.objects.link(bulb)
bpy.ops.mesh.primitive_uv_sphere_add(segments=96, ring_count=48, radius=0.58)
bpy.ops.object.shade_smooth()
bpy.context.object.data.materials.append(paint("#d9ae5f", 0.05, 0.16, 1.0))
bpy.context.object.parent = bulb
for tilt, radius in ((0.5, 0.86), (-0.7, 0.98)):
    bpy.ops.mesh.primitive_torus_add(major_radius=radius, minor_radius=0.014, major_segments=128, rotation=(tilt, tilt / 2, 0))
    bpy.ops.object.shade_smooth()
    bpy.context.object.data.materials.append(paint("#e9d3a2", 0.1, 0.2, 1.0))
    bpy.context.object.parent = bulb
for frame in range(FRAMES):
    beat = 1 + 0.025 * math.sin(frame / FRAMES * math.tau * 2)
    bulb.scale = (beat,) * 3
    bulb.keyframe_insert("scale", frame=frame)

for index in range(6):
    turn = index / 6 * math.tau + 0.3
    place = Vector((math.cos(turn) * 2.05, math.sin(turn) * 2.05, 0.35 * math.sin(turn * 2 + 1) + 0.15))
    born = 10 + index * 3
    stalk((0, 0, 0), place, 0.018, wire, born)
    ball(place, 0.24, paints[index], born + 6)
    for side in range(3):
        away = turn + (side - 1) * 0.42
        leaf = Vector((math.cos(away) * 3.35, math.sin(away) * 3.35, place.z + (side - 1) * 0.42 + 0.12))
        later = 38 + index * 3 + side * 2
        stalk(place, leaf, 0.011, wire, later)
        ball(leaf, 0.11, paints[index], later + 6)

scene.world = bpy.data.worlds.new("world")
scene.world.use_nodes = True
scene.world.node_tree.nodes["Background"].inputs[0].default_value = linear("#141b2b")
scene.world.node_tree.nodes["Background"].inputs[1].default_value = 0.9
for place, power, size, code in (((4, -5, 6), 1500, 5, "#ffffff"), ((-6, -2, 3), 900, 5, "#a9c0f0"), ((0, 5, 5), 900, 4, "#ffe2b8")):
    light = bpy.data.lights.new("light", "AREA")
    light.energy, light.size, light.color = power, size, linear(code)[:3]
    lamp = bpy.data.objects.new("lamp", light)
    lamp.location = place
    lamp.rotation_euler = (-Vector(place)).to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(lamp)

view = bpy.data.cameras.new("view")
view.lens = 42
camera = bpy.data.objects.new("camera", view)
scene.collection.objects.link(camera)
scene.camera = camera
for frame in range(FRAMES):
    # One sixth of a turn looks the same again in shape, and the fold at the end hides the change of colours.
    turn = -math.pi / 2 + math.sin(frame / FRAMES * math.tau) * 0.28
    place = Vector((math.cos(turn) * 9.3, math.sin(turn) * 9.3, 5.4))
    camera.location = place
    camera.rotation_euler = (Vector((0, 0, -0.25)) - place).to_track_quat("-Z", "Y").to_euler()
    camera.keyframe_insert("location", frame=frame)
    camera.keyframe_insert("rotation_euler", frame=frame)

render = scene.render
render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = 32
scene.cycles.use_denoising = True
scene.view_settings.view_transform = "Standard"
render.resolution_x, render.resolution_y = 720, 412
render.image_settings.file_format = "PNG"
render.use_persistent_data = True
for frame in range(first, FRAMES, step):
    scene.frame_set(frame)
    render.filepath = f"{out}/{frame:04d}.png"
    bpy.ops.render.render(write_still=True)
