"""The film about why OwnNoted exists, shot by shot.
Run with Blender's Python module: python tools/film.py <shot> <folder> <assets> [width] [samples] [frames, such as 0,60 or 0-119:2]
The assets folder holds real screens of the app (day, money, books, home .png), book covers in covers/ and the font."""
import math
import random
import sys
from pathlib import Path

import bpy
from mathutils import Vector

shot, out, assets = sys.argv[1], Path(sys.argv[2]), Path(sys.argv[3])
width, samples = int(sys.argv[4]) if len(sys.argv) > 4 else 1200, int(sys.argv[5]) if len(sys.argv) > 5 else 32
LENGTH = dict(chaos=120, gather=120, day=132, money=120, idea=144, books=132, end=132)
frames = LENGTH[shot]
wanted = sys.argv[6] if len(sys.argv) > 6 else f"0-{frames - 1}:1"
dice = random.Random(7)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.samples, scene.cycles.use_denoising, scene.cycles.max_bounces = samples, True, 4
scene.cycles.use_adaptive_sampling, scene.cycles.adaptive_threshold = True, .03
scene.cycles.sample_clamp_indirect = 4
scene.cycles.denoising_prefilter = "FAST"
scene.render.use_persistent_data = True
scene.render.resolution_x, scene.render.resolution_y = width, round(width / 2.39 / 2) * 2
scene.render.fps = 24
scene.render.use_motion_blur = shot in ("gather", "money")
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
scene.frame_start, scene.frame_end = 0, frames - 1


def smooth(value):
    value = max(0., min(1., value))
    return value * value * value * (value * (value * 6 - 15) + 10)


def between(frame, start, end):
    return smooth((frame - start) / (end - start))


def paint(color, metal=0., rough=.4, glow=0., image=None, coat=0.):
    made = bpy.data.materials.new("m")
    made.use_nodes = True
    nodes, shade = made.node_tree.nodes, made.node_tree.nodes["Principled BSDF"]
    shade.inputs["Base Color"].default_value = (*color, 1)
    shade.inputs["Metallic"].default_value, shade.inputs["Roughness"].default_value = metal, rough
    shade.inputs["Coat Weight"].default_value = coat
    shade.inputs["Emission Color"].default_value, shade.inputs["Emission Strength"].default_value = (*color, 1), glow
    if image:
        picture = nodes.new("ShaderNodeTexImage")
        picture.image = bpy.data.images.load(str(image), check_existing=True)
        if glow < .5:
            made.node_tree.links.new(picture.outputs[0], shade.inputs["Base Color"])
        if glow:
            made.node_tree.links.new(picture.outputs[0], shade.inputs["Emission Color"])
    return made


GOLD, WHITE, INK = (.95, .60, .20), (.92, .90, .86), (.02, .025, .05)
gold, white, ink = paint(GOLD, 1, .2), paint(WHITE, 0, .5), paint(INK, .4, .25, coat=.6)


def add(kind, mat, soft=True, bevel=0., **where):
    getattr(bpy.ops.mesh, f"primitive_{kind}_add")(**where)
    body = bpy.context.object
    body.data.materials.append(mat)
    if soft:
        bpy.ops.object.shade_smooth()
    if bevel:
        edge = body.modifiers.new("b", "BEVEL")
        edge.width, edge.segments = bevel, 4
    return body


def panel(wide, high, mat, corner=0.):
    """A flat picture that faces -Y, with rounded corners and the whole image on it."""
    points = []
    if corner:
        for cx, cz, start in ((wide / 2 - corner, high / 2 - corner, 0), (-wide / 2 + corner, high / 2 - corner, 90), (-wide / 2 + corner, -high / 2 + corner, 180), (wide / 2 - corner, -high / 2 + corner, 270)):
            points += [(cx + corner * math.cos(math.radians(start + turn)), 0, cz + corner * math.sin(math.radians(start + turn))) for turn in range(0, 91, 10)]
    else:
        points = [(wide / 2, 0, high / 2), (-wide / 2, 0, high / 2), (-wide / 2, 0, -high / 2), (wide / 2, 0, -high / 2)]
    mesh = bpy.data.meshes.new("panel")
    mesh.from_pydata(points, [], [list(range(len(points)))[::-1]])
    layer = mesh.uv_layers.new()
    for loop in mesh.loops:
        x, _, z = mesh.vertices[loop.vertex_index].co
        layer.data[loop.index].uv = (x / wide + .5, z / high + .5)
    body = bpy.data.objects.new("panel", mesh)
    scene.collection.objects.link(body)
    mesh.materials.append(mat)
    return body


def phone(screen, glow=.92):
    """A phone two units high. Everything hangs on the returned empty."""
    hold = bpy.data.objects.new("phone", None)
    scene.collection.objects.link(hold)
    wide = 2 * 390 / 844
    case = add("cube", paint((.09, .10, .13), 1, .22), False, .13, size=1)
    case.scale = (wide + .11, .13, 2.11)
    bpy.ops.object.transform_apply(scale=True)
    glass = panel(wide + .05, 2.05, paint((.004, .004, .008), 0, .08, coat=1), .15)
    glass.location.y = -.0665
    face = panel(wide - .02, 1.98, paint((0, 0, 0), 0, .25, max(glow, .5), assets / screen), .12)
    face.location.y = -.069
    for part in (case, glass, face):
        part.parent = hold
    return hold, face


def lamp(at, power, size, color, aim=(0, 0, 0)):
    bpy.ops.object.light_add(type="AREA", location=at)
    light = bpy.context.object
    light.data.energy, light.data.size, light.data.color = power, size, color
    light.rotation_euler = (Vector(aim) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
    return light


def camera(path, aim, lens=50, blur=2.8, focus=None):
    """path and aim give a place for every frame from 0 to 1."""
    bpy.ops.object.camera_add()
    eye = bpy.context.object
    eye.data.lens = lens * .74
    eye.data.dof.use_dof, eye.data.dof.aperture_fstop = True, blur
    for frame in range(frames):
        part = frame / (frames - 1)
        eye.location = Vector(path(part))
        look = Vector(aim(part)) - eye.location
        eye.rotation_euler = look.to_track_quat("-Z", "Y").to_euler()
        eye.data.dof.focus_distance = focus(part) if focus else look.length
        eye.keyframe_insert("location", frame=frame)
        eye.keyframe_insert("rotation_euler", frame=frame)
        eye.data.dof.keyframe_insert("focus_distance", frame=frame)
    scene.camera = eye


def mix(a, b):
    a, b = Vector(a), Vector(b)
    return lambda part: a.lerp(b, smooth(part) * .6 + part * .4)


def stage(color=(.010, .013, .030), floor=-1.25, rough=.22, glow=(.035, .085, .26)):
    scene.world = bpy.data.worlds.new("w")
    scene.world.use_nodes = True
    scene.world.node_tree.nodes["Background"].inputs[0].default_value = (*color, 1)
    if floor is not None:
        add("plane", paint((.012, .015, .03), .2, rough), False, size=80, location=(0, 0, floor))
    # A soft glow far behind gives the scene its depth.
    wall = paint((0, 0, 0), 0, 1, 1)
    nodes, links = wall.node_tree.nodes, wall.node_tree.links
    place, blend, ramp = nodes.new("ShaderNodeTexCoord"), nodes.new("ShaderNodeTexGradient"), nodes.new("ShaderNodeValToRGB")
    move = nodes.new("ShaderNodeMapping")
    move.inputs["Location"].default_value, move.inputs["Scale"].default_value = (-1.1, -.95, 0), (2.2, 2.2, 1)
    blend.gradient_type = "SPHERICAL"
    ramp.color_ramp.interpolation = "EASE"
    ramp.color_ramp.elements[0].color, ramp.color_ramp.elements[1].color = (*(part * .5 for part in color), 1), (*glow, 1)
    links.new(place.outputs["Generated"], move.inputs[0])
    links.new(move.outputs[0], blend.inputs[0])
    links.new(blend.outputs[0], ramp.inputs[0])
    links.new(ramp.outputs[0], wall.node_tree.nodes["Principled BSDF"].inputs["Emission Color"])
    add("plane", wall, False, size=34, location=(0, 13, 1), rotation=(math.pi / 2, 0, 0))


def key(thing, frame, *names):
    for name in names:
        thing.keyframe_insert(name, frame=frame)


NOTES = [paint(color, 0, .7) for color in ((.90, .62, .12), (.82, .30, .28), (.20, .48, .70), (.88, .86, .80), (.28, .58, .40))]
line_ink = paint((.03, .03, .05), 0, .8)


def note(size=.42):
    sheet = panel(size, size, dice.choice(NOTES))
    curl = sheet.modifiers.new("s", "SOLIDIFY")
    curl.thickness = .006
    for index in range(dice.randint(2, 4)):
        stroke = panel(size * dice.uniform(.4, .72), size * .045, line_ink)
        stroke.parent, stroke.location = sheet, (-size * .06, -.008, size * (.28 - index * .17))
    return sheet


def dust(count, spread, size=.0055):
    count //= 2
    speck = paint((1, .72, .38), 0, .5, 1.1)
    for _ in range(count):
        at = Vector([dice.uniform(-side, side) for side in spread])
        grain = add("uv_sphere", speck, radius=size * dice.uniform(.5, 1.6), segments=8, ring_count=6, location=at)
        key(grain, 0, "location")
        grain.location = at + Vector([dice.uniform(-.4, .4) for _ in range(3)])
        key(grain, frames, "location")


def notes_in_the_air(count, gather=False):
    for index in range(count):
        sheet, turn, high, far = note(dice.uniform(.3, .5)), dice.uniform(0, math.tau), dice.uniform(-1.1, 1.5), dice.uniform(.9, 3.8)
        start, spin = [dice.uniform(-1, 1) * 1.1 for _ in range(3)], [dice.uniform(-1, 1) for _ in range(3)]
        born = 8 + index / count * 62
        for frame in range(0, frames, 2):
            around, near, size, up = turn + frame * .006, far, 1, high + math.sin(frame * .035 + turn) * .07
            if gather:
                pull = between(frame, born, born + 38)
                around, near, up, size = turn + frame * .006 + pull * 4.4, far * (1 - pull) + .02, high * (1 - pull) + .1 * pull, max(.001, 1 - between(frame, born + 24, born + 38))
            sheet.location = (math.cos(around) * near * 1.25, math.sin(around) * near * .8 + (0 if gather else 1.1), up)
            sheet.rotation_euler = [angle + rate * frame * (.012 if not gather else .02) for angle, rate in zip(start, spin)]
            sheet.scale = (size,) * 3
            key(sheet, frame, "location", "rotation_euler", "scale")


if shot == "chaos":
    stage((.016, .012, .016), None, glow=(.24, .095, .035))
    notes_in_the_air(74)
    dust(60, (3, 2.4, 1.8))
    lamp((-3.6, -2.4, 3.4), 330, 1.2, (1, .62, .32))
    lamp((4, 2.6, 1.4), 260, 2, (.25, .42, 1))
    camera(mix((-.7, -6.2, .1), (.5, -4.1, .35)), mix((.1, 1, .1), (0, 1, .2)), 40, 1.6, lambda part: 6.6 - part * 1.6)
elif shot == "gather":
    stage()
    hold, face = phone("home.png", .01)
    glow = face.data.materials[0].node_tree.nodes["Principled BSDF"].inputs["Emission Strength"]
    for frame, value in ((0, 0.), (58, .15), (104, 1.25)):
        glow.default_value = value
        glow.keyframe_insert("default_value", frame=frame)
    notes_in_the_air(66, True)
    dust(50, (3, 2, 1.4))
    for frame in (0, frames):
        hold.rotation_euler.z = math.radians(-24 + frame / frames * 20)
        key(hold, frame, "rotation_euler")
    lamp((-3.2, -2.6, 3.6), 260, 1.4, (1, .68, .40))
    lamp((3.4, 2.6, 2), 380, 1.6, (.30, .46, 1))
    camera(mix((.6, -6.6, .7), (0, -4.6, .15)), mix((0, 0, .1), (0, 0, 0)), 48, 2.4)
elif shot in ("day", "money", "books"):
    stage()
    hold, face = phone(f"{shot}.png")
    side = {"day": -1.15, "money": 1.0, "books": 0}[shot]
    hold.location.x = side
    for frame in (0, frames):
        part = frame / frames
        hold.rotation_euler.z = math.radians({"day": 26 - part * 14, "money": -26 + part * 14, "books": -9 + part * 18}[shot])
        key(hold, frame, "rotation_euler")
    lamp((-3.4, -3, 3.2), 230, 1.6, (1, .70, .44))
    lamp((3.2, 2.8, 2.2), 420, 1.4, (.32, .48, 1))
    lamp((0, -3, 5), 120, 3, (.8, .86, 1))
    dust(36, (3, 2, 1.4))
    if shot == "day":
        # The hours of the day as a ring of light around a clock.
        middle = Vector((1.15, .5, .05))
        dial = add("torus", gold, major_radius=.92, minor_radius=.028, location=middle, rotation=(math.pi / 2, 0, 0), major_segments=128)
        for hour in range(12):
            turn = hour / 12 * math.tau
            mark = add("cylinder", paint((1, .70, .32), 0, .4, 4) if hour % 3 == 0 else white, False, radius=.022, depth=.09, location=middle + Vector((math.sin(turn) * .78, 0, math.cos(turn) * .78)), rotation=(0, turn, 0))
        for length, thick, turns, mat in ((.44, .028, .5, gold), (.66, .018, 6, white)):
            pivot = bpy.data.objects.new("hand", None)
            scene.collection.objects.link(pivot)
            pivot.location = middle + Vector((0, -.03, 0))
            hand = add("cylinder", mat, radius=thick, depth=length, location=(0, 0, length / 2))
            hand.parent = pivot
            for frame in range(0, frames + 1, 4):
                pivot.rotation_euler.y = (.62 + turns * between(frame, 0, 110) / 12 * 1.4) * math.tau
                key(pivot, frame, "rotation_euler")
        add("uv_sphere", gold, radius=.05, location=middle + Vector((0, -.04, 0)))
        camera(mix((.9, -5.6, .5), (-.1, -4.9, .22)), mix((.25, 0, .05), (.1, 0, 0)), 47, 2.6)
    elif shot == "money":
        for index in range(26):
            stack = index % 4
            height = -1.25 + .05 + (index // 4) * .105
            place = Vector((-1.95 + stack * .62, .1 + (stack % 2) * .5, height))
            if index // 4 > stack + 2:
                continue
            coin = add("cylinder", gold, False, .018, radius=.27, depth=.095, vertices=64)
            rim = add("torus", gold, major_radius=.2, minor_radius=.012, location=(0, 0, .048))
            rim.parent = coin
            born = 4 + index * 3
            for frame in range(0, frames, 1 if index < 24 else 2):
                fall = max(0., min(1., (frame - born) / 17))
                coin.location = place + Vector((0, 0, (1 - fall * fall) * 3.4))
                coin.rotation_euler = ((1 - fall) * 5, (1 - fall) * 3, index)
                key(coin, frame, "location", "rotation_euler")
        camera(mix((-.9, -5.5, .55), (.15, -4.9, .25)), mix((-.2, 0, -.05), (-.05, 0, -.05)), 47, 2.6)
    else:
        covers = sorted((assets / "covers").glob("*.png"))
        for index in range(18):
            turn, level = index / 18 * math.tau * 2, (index % 3 - 1) * .8
            hub = bpy.data.objects.new("book", None)
            scene.collection.objects.link(hub)
            pages = add("cube", white, False, size=1)
            pages.scale = (.46, .10, .67)
            skin = panel(.5, .708, paint((.5, .5, .5), 0, .45, .12, covers[index % len(covers)]))
            skin.location.y = -.056
            back = panel(.5, .708, paint((.05, .06, .12), 0, .5))
            back.location.y = .056
            for part in (pages, skin, back):
                part.parent = hub
            for frame in range(0, frames + 1, 3):
                open_up = between(frame, index * 1.5, 40 + index * 1.5)
                around, near = turn + frame * .009 + (1 - open_up) * 1.6, .4 + open_up * (1.75 + (index % 2) * .5)
                hub.location = (math.cos(around) * near * 1.2, math.sin(around) * near + .25, level * open_up + math.sin(frame * .04 + index) * .05 + .08)
                hub.rotation_euler = (math.sin(index) * .14, math.cos(index * 2) * .12, math.sin(frame * .012 + index) * .35)
                hub.scale = (max(.001, open_up),) * 3
                key(hub, frame, "location", "rotation_euler", "scale")
        camera(mix((-.6, -7.0, .75), (.35, -5.7, .3)), mix((0, 0, .05), (0, 0, 0)), 46, 2.8)
elif shot == "idea":
    stage(floor=-1.75, glow=(.16, .085, .05))
    wire, joint = paint((.9, .62, .28), 1, .25), [paint(color, .2, .25, .5) for color in ((.25, .45, .95), (.90, .42, .22), (.22, .68, .52), (.72, .38, .85))]
    bright = paint((1, .62, .24), 0, .3, 5)

    def grow(a, b, born, thick):
        a, b = Vector(a), Vector(b)
        curve = bpy.data.curves.new("branch", "CURVE")
        curve.dimensions, curve.bevel_depth, curve.bevel_resolution, curve.use_fill_caps = "3D", thick, 6, True
        spline = curve.splines.new("BEZIER")
        spline.bezier_points.add(1)
        drop = Vector((0, 0, (a.z - b.z) * .5))
        for point, at, left, right in ((spline.bezier_points[0], a, a + drop, a - drop), (spline.bezier_points[1], b, b + drop, b - drop)):
            point.co, point.handle_left, point.handle_right = at, left, right
        body = bpy.data.objects.new("branch", curve)
        scene.collection.objects.link(body)
        curve.materials.append(wire)
        for frame in range(0, frames, 2):
            curve.bevel_factor_end = max(.0001, between(frame, born, born + 20))
            curve.keyframe_insert("bevel_factor_end", frame=frame)

    def bud(at, size, mat, born, card=False):
        body = add("cube", mat, False, .05, size=1, location=at) if card else add("uv_sphere", mat, radius=1, location=at)
        for frame in range(0, frames, 2):
            scale = max(.001, between(frame, born, born + 14) * (1 + .12 * math.sin(max(0, min(1, (frame - born) / 22)) * math.pi)))
            body.scale = (size * 2.1 * scale, size * .5 * scale, size * 1.1 * scale) if card else (size * scale,) * 3
            key(body, frame, "scale")
        return body

    top = (0, 0, 1.25)
    bud(top, .24, bright, 2)
    for one in range(4):
        first = ((one - 1.5) * 1.35, dice.uniform(-.25, .25), .2)
        grow(top, first, 16 + one * 4, .022)
        bud(first, .27, joint[one], 32 + one * 4, True)
        for two in range(3):
            second = (first[0] + (two - 1) * .42, first[1] + dice.uniform(-.3, .3), -.85 + dice.uniform(-.08, .08))
            grow(first, second, 52 + one * 5 + two * 3, .012)
            bud(second, .095, joint[one] if two % 2 else gold, 70 + one * 5 + two * 3)
    lamp((-3.6, -3, 3), 300, 1.8, (1, .72, .46))
    lamp((3.6, 2.4, 2.4), 420, 1.6, (.32, .48, 1))
    dust(50, (3.2, 2, 1.6))
    camera(mix((-.9, -3.9, 1.5), (.35, -6.6, .35)), mix((0, 0, 1.0), (0, 0, .12)), 47, 2.8)
else:
    stage(rough=.16, glow=(.05, .10, .34))
    font = bpy.data.fonts.load(str(assets / "NotoSansSC-Bold.otf"))
    bpy.ops.object.text_add(rotation=(math.pi / 2, 0, 0), location=(.78, 0, -.12))
    word = bpy.context.object
    word.data.body, word.data.font, word.data.size = "OwnNoted", font, .92
    word.data.align_x, word.data.align_y = "CENTER", "CENTER"
    word.data.extrude, word.data.bevel_depth, word.data.bevel_resolution = .05, .012, 4
    word.data.materials.append(paint((.93, .92, .90), .15, .3, .12))
    blue = paint((.09, .16, .78), .1, .22, .12, coat=.8)
    hub = bpy.data.objects.new("mark", None)
    scene.collection.objects.link(hub)
    hub.location = (-1.75, 0, -.1)
    page = add("cube", blue, False, .13, size=1)
    page.scale = (.72, .17, .82)
    page.parent = hub
    for row, (wide, x) in enumerate(((.40, 0), (.40, 0), (.24, -.08))):
        bar = add("cube", paint((1, 1, 1), 0, .4, .7), False, .02, size=1, location=(x, -.095, .2 - row * .19))
        bar.scale = (wide, .02, .055)
        bar.parent = hub
    for frame in range(0, frames, 2):
        come = between(frame, 0, 46)
        hub.rotation_euler = (0, 0, (1 - come) * 3.4 + .16 * math.sin(frame * .03))
        hub.location.z = -.1 + (1 - come) * 1.6
        key(hub, frame, "rotation_euler", "location")
    lamp((-3.4, -3, 3), 260, 2.2, (1, .74, .5))
    lamp((3.4, 2.4, 2.2), 420, 1.8, (.34, .5, 1))
    sweep = lamp((-5, -2.6, 1.6), 300, .7, (1, .95, .85))
    for frame, x in ((0, -5), (frames, 5)):
        sweep.location.x = x
        key(sweep, frame, "location")
    dust(70, (3.6, 2, 1.4))
    camera(mix((.5, -5.2, .35), (0, -6.4, .12)), mix((-.2, 0, -.08), (-.2, 0, -.1)), 56, 3.2)

if "-" in wanted:
    span, _, every = wanted.partition(":")
    low, high = map(int, span.split("-"))
    wanted = range(low, high + 1, int(every or 1))
else:
    wanted = map(int, wanted.split(","))
out.mkdir(parents=True, exist_ok=True)
for frame in wanted:
    target = out / f"{shot}-{frame:04}.png"
    if target.exists():
        continue
    scene.frame_set(frame)
    scene.render.filepath = str(target)
    bpy.ops.render.render(write_still=True)
