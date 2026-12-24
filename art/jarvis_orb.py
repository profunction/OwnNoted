"""Render the looping Jarvis light orb with Blender.

pip install bpy numpy
python art/jarvis_orb.py OUTPUT_FOLDER [first last step] [size]
Then see art/make_orb_video.sh.
"""
import math
import random
import sys

import bpy
import numpy as np

FRAMES = 192
TAU = math.tau
folder = sys.argv[1]
first, last, step = map(int, sys.argv[2:5]) if len(sys.argv) > 4 else (0, FRAMES - 1, 1)
size = int(sys.argv[5]) if len(sys.argv) > 5 else 640

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = 14
scene.cycles.use_denoising = False
scene.cycles.max_bounces = 0
scene.cycles.transparent_max_bounces = 128
scene.cycles.use_adaptive_sampling = False
scene.render.use_persistent_data = True
scene.render.resolution_x = scene.render.resolution_y = size
scene.view_settings.view_transform = "Standard"
scene.render.image_settings.file_format = "PNG"
world = bpy.data.worlds.new("Dark")
scene.world = world
world.use_nodes = True
world.node_tree.nodes["Background"].inputs["Color"].default_value = (0, 0, 0, 1)

camera = bpy.data.objects.new("Camera", bpy.data.cameras.new("Camera"))
camera.location = (0, -7.6, 0)
camera.rotation_euler = (math.pi / 2, 0, 0)
camera.data.lens = 52
scene.collection.objects.link(camera)
scene.camera = camera


def light(name, color, strength, threads=0.0):
    """Light that adds up where sheets overlap, optionally split into fine threads across the sheet."""
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    tree = material.node_tree
    tree.nodes.clear()
    add = lambda kind, **values: _node(tree, kind, values)
    output, total = add("ShaderNodeOutputMaterial"), add("ShaderNodeAddShader")
    clear, glow = add("ShaderNodeBsdfTransparent"), add("ShaderNodeEmission")
    glow.inputs["Color"].default_value = (*color, 1)
    tree.links.new(clear.outputs[0], total.inputs[0])
    tree.links.new(glow.outputs[0], total.inputs[1])
    tree.links.new(total.outputs[0], output.inputs["Surface"])
    brightness = add("ShaderNodeAttribute", attribute_name="glow")
    if not threads:
        scale = add("ShaderNodeMath", operation="MULTIPLY")
        scale.inputs[1].default_value = strength
        tree.links.new(brightness.outputs["Fac"], scale.inputs[0])
        tree.links.new(scale.outputs[0], glow.inputs["Strength"])
        return material
    across = add("ShaderNodeAttribute", attribute_name="across")
    wave = add("ShaderNodeMath", operation="MULTIPLY_ADD")
    wave.inputs[1].default_value, wave.inputs[2].default_value = threads * TAU, 0
    sine = add("ShaderNodeMath", operation="SINE")
    lift = add("ShaderNodeMath", operation="MULTIPLY_ADD")
    lift.inputs[1].default_value, lift.inputs[2].default_value = 0.5, 0.5
    sharp = add("ShaderNodeMath", operation="POWER")
    sharp.inputs[1].default_value = 4
    base = add("ShaderNodeMath", operation="MULTIPLY_ADD")
    base.inputs[1].default_value, base.inputs[2].default_value = 0.85, 0.22
    final = add("ShaderNodeMath", operation="MULTIPLY")
    scale = add("ShaderNodeMath", operation="MULTIPLY")
    scale.inputs[1].default_value = strength
    for source, target in ((across.outputs["Fac"], wave), (wave.outputs[0], sine), (sine.outputs[0], lift),
                           (lift.outputs[0], sharp), (sharp.outputs[0], base), (base.outputs[0], final),
                           (final.outputs[0], scale)):
        tree.links.new(source, target.inputs[0])
    tree.links.new(brightness.outputs["Fac"], final.inputs[1])
    tree.links.new(scale.outputs[0], glow.inputs["Strength"])
    return material


def _node(tree, kind, values):
    node = tree.nodes.new(kind)
    for name, value in values.items():
        setattr(node, name, value)
    return node


class Sheet:
    """A grid of points whose shape is recomputed for every frame."""

    def __init__(self, name, shape, rows, columns, material):
        self.shape, self.rows, self.columns = shape, rows, columns
        self.u, self.v = np.meshgrid(np.linspace(0, 1, columns), np.linspace(0, 1, rows))
        index = np.arange(rows * columns).reshape(rows, columns)
        faces = np.stack([index[:-1, :-1], index[:-1, 1:], index[1:, 1:], index[1:, :-1]], -1).reshape(-1, 4)
        self.mesh = bpy.data.meshes.new(name)
        self.mesh.from_pydata(np.zeros((rows * columns, 3)).tolist(), [], faces.tolist())
        self.mesh.attributes.new("across", "FLOAT", "POINT").data.foreach_set("value", self.v.ravel().astype(np.float32))
        self.mesh.attributes.new("glow", "FLOAT", "POINT")
        self.mesh.materials.append(material)
        scene.collection.objects.link(bpy.data.objects.new(name, self.mesh))

    def update(self, time):
        points, glow = self.shape(self.u, self.v, time)
        self.mesh.attributes["position"].data.foreach_set("vector", points.reshape(-1, 3).astype(np.float32).ravel())
        self.mesh.attributes["glow"].data.foreach_set("value", glow.ravel().astype(np.float32))
        self.mesh.update_tag()


rng = random.Random(11)
CYAN, GOLD, ICE = (0.05, 0.5, 1.0), (1.0, 0.36, 0.05), (0.45, 0.8, 1.0)


def ribbon(seed, width):
    """A closed band of light folding around the sphere. Every motion repeats once per loop."""
    pick = random.Random(seed)
    turn = [pick.uniform(0, TAU) for _ in range(9)]
    spins = [pick.choice((-1, 1)) for _ in range(4)]
    tilt, lean = pick.uniform(-1.1, 1.1), pick.uniform(0, TAU)

    def shape(u, v, time):
        a, t = u * TAU, time * TAU
        s = (v - 0.5) * width * (0.55 + 0.45 * np.sin(a + turn[0] + spins[0] * t))
        radius = 1.45 + 0.28 * np.sin(2 * a + turn[1] + t * spins[1]) + 0.16 * np.sin(3 * a + turn[2] - t) + 0.22 * s
        around = a + 0.35 * np.sin(2 * a + turn[3] + t) + 0.55 * s
        height = 0.62 * np.sin(2 * a + turn[4] + t * spins[2] + 1.7 * s) + 0.34 * np.sin(3 * a + turn[5] - t + 2.3 * s) + 0.5 * s
        x, y, z = radius * np.cos(around) * np.cos(height * 0.7), radius * np.sin(around) * np.cos(height * 0.7), 1.35 * np.sin(height)
        x, z = x * math.cos(lean) - z * math.sin(lean), x * math.sin(lean) + z * math.cos(lean)
        y, z = y * math.cos(tilt) - z * math.sin(tilt), y * math.sin(tilt) + z * math.cos(tilt)
        # Like real light: where a sheet folds away from the viewer, the same glow covers less of the picture.
        across, along = np.gradient(np.stack([x, z], -1), axis=(0, 1))
        area = np.abs(across[..., 0] * along[..., 1] - across[..., 1] * along[..., 0])
        fold = np.clip(np.median(area) / (area + 1e-7), 0.25, 14)
        edge = np.abs(v - 0.5) * 2
        flow = 0.16 + 1.5 * (0.5 + 0.5 * np.sin(a * 2 + turn[6] - 2 * t)) ** 2
        glow = flow * (0.04 + 0.4 * fold + 1.6 * edge ** 30)
        return np.stack([x, y, z], -1), glow

    return shape


def tube(path, thickness):
    """A thin line seen from the camera, as a flat strip."""
    def shape(u, v, time):
        points, glow = path(u, time)
        along = np.gradient(points, axis=1)
        side = np.stack([-along[..., 2], np.zeros_like(u), along[..., 0]], -1)
        side /= np.linalg.norm(side, axis=-1, keepdims=True) + 1e-9
        return points + side * ((v - 0.5) * thickness)[..., None], glow * np.sin(v * math.pi)
    return shape


def orbit(radius, tilt, lean, phase, way):
    def path(u, time):
        a = u * TAU
        x, y, z = radius * np.cos(a), radius * np.sin(a) * math.cos(tilt), radius * np.sin(a) * math.sin(tilt)
        x, z = x * math.cos(lean) - z * math.sin(lean), x * math.sin(lean) + z * math.cos(lean)
        behind = (way * (time + phase) - u * 1.0) % 1 if way > 0 else (u - phase + time) % 1
        return np.stack([x, y, z], -1), 0.13 + 2.6 * np.exp(-behind * 9)
    return path


sheets = []
bands = [(3, CYAN, 0.95), (8, GOLD, 1.0), (14, CYAN, 0.75), (21, GOLD, 0.8), (29, ICE, 0.6), (35, GOLD, 0.55), (42, CYAN, 1.1)]
for number, (seed, color, width) in enumerate(bands):
    sheets.append(Sheet(f"Ribbon {number}", ribbon(seed, width), 64, 480, light(f"Ribbon {number}", color, 1.25, 24)))
for number, (radius, tilt, lean, phase, way) in enumerate([
        (2.35, 0.75, 0.3, 0.1, 1), (2.4, 1.0, -0.55, 0.6, -1), (2.2, 1.3, 1.0, 0.35, 1), (2.45, 0.45, -0.15, 0.8, -1)]):
    color = GOLD if number == 1 else ICE
    sheets.append(Sheet(f"Orbit {number}", tube(orbit(radius, tilt, lean, phase, way), 0.018), 4, 260, light(f"Orbit {number}", color, 0.8)))


def rain(x, y, phase, laps, length):
    """Data falling behind the orb. It fades out before the edge of the picture."""
    fade = max(0.0, 1 - (abs(x) / 2.75) ** 3)

    def path(u, time):
        z = (u - 0.5) * 6
        head = 3 - ((time * laps + phase) % 1) * (6 + length)
        above = z - head
        glow = np.where(above >= 0, np.exp(-above / length * 3), 0) + 0.06
        return np.stack([np.full_like(u, x), np.full_like(u, y), z], -1), glow * fade * np.clip(1.5 - np.abs(z) / 1.75, 0, 1)
    return path


for number in range(64):
    path = rain(rng.uniform(-2.7, 2.7), rng.uniform(1.8, 3.4), rng.random(), rng.choice((1, 1, 2)), rng.uniform(1.2, 2.8))
    color = GOLD if number % 9 == 0 else CYAN
    sheets.append(Sheet(f"Rain {number}", tube(path, rng.uniform(0.012, 0.026)), 4, 120, light(f"Rain {number}", color, 1.5)))

COUNT = 520
dots = np.array([[rng.gauss(0, 1) for _ in range(3)] for _ in range(COUNT)])
dots /= np.linalg.norm(dots, axis=1, keepdims=True)
dots *= np.array([rng.uniform(0.3, 2.35) for _ in range(COUNT)])[:, None]
drift = np.array([[rng.uniform(0, TAU) for _ in range(4)] for _ in range(COUNT)])
scale = np.array([rng.uniform(0.005, 0.014) * (2 if rng.random() < 0.06 else 1) for _ in range(COUNT)])
corners = np.array([[-1, 0, 0], [0, 0, -1], [1, 0, 0], [0, 0, 1]])
sparks = []
for color, chosen in ((ICE, np.arange(COUNT) % 3 != 0), (GOLD, np.arange(COUNT) % 3 == 0)):
    amount = int(chosen.sum())
    mesh = bpy.data.meshes.new("Sparks")
    mesh.from_pydata(np.zeros((amount * 4, 3)).tolist(), [], np.arange(amount * 4).reshape(-1, 4).tolist())
    mesh.attributes.new("glow", "FLOAT", "POINT")
    mesh.materials.append(light("Sparks", color, 1.6))
    scene.collection.objects.link(bpy.data.objects.new("Sparks", mesh))
    sparks.append((mesh, chosen))


def draw(frame):
    time = frame / FRAMES
    for sheet in sheets:
        sheet.update(time)
    t = time * TAU
    moved = dots + 0.09 * np.sin(drift[:, :3] + t)
    twinkle = 0.35 + 0.65 * (0.5 + 0.5 * np.sin(drift[:, 3] + 3 * t)) ** 2
    for mesh, chosen in sparks:
        points = moved[chosen][:, None, :] + corners[None] * scale[chosen][:, None, None]
        mesh.attributes["position"].data.foreach_set("vector", points.astype(np.float32).ravel())
        mesh.attributes["glow"].data.foreach_set("value", np.repeat(twinkle[chosen], 4).astype(np.float32))
        mesh.update_tag()
    scene.render.filepath = f"{folder}/{frame:04d}.png"
    bpy.ops.render.render(write_still=True)


for frame in range(first, last + 1, step):
    draw(frame)
