"""Render a small 3D picture for every book without a picture of its own: python tools/book_covers.py need.json folder [first] [step]
Run with a Python that has Blender's bpy module. need.json is a list of [book id, category]."""
import json, math, random, sys
from pathlib import Path
import bpy
from mathutils import Vector

need, out = json.load(open(sys.argv[1])), Path(sys.argv[2])
first, step = (int(value) for value in (sys.argv[3:5] or (0, 1)))
motif = dict(economics="coins", business="coins", service="coins", management="gears", process="gears", transport="gears", technical="gears", safety="gears",
             world="globe", logic="cubes", office="paper", speaking="paper", care="paper", arts="paper", philosophy="hills", poetry="hills", memoir="hills",
             fiction="towers", new="nodes", nature="trees", food="bowl")
tones = dict(coins=(.09, .25, .22), gears=(.10, .16, .30), globe=(.05, .16, .33), cubes=(.22, .10, .34), paper=(.33, .15, .10), hills=(.34, .20, .10),
             towers=(.30, .07, .10), nodes=(.05, .09, .28), trees=(.08, .24, .12), bowl=(.36, .17, .06))


def material(color, metal=0.0, rough=.4, glow=0.0):
    made = bpy.data.materials.new("m")
    made.use_nodes = True
    shade = made.node_tree.nodes["Principled BSDF"]
    shade.inputs["Base Color"].default_value = (*color, 1)
    shade.inputs["Metallic"].default_value, shade.inputs["Roughness"].default_value = metal, rough
    if glow:
        shade.inputs["Emission Color"].default_value, shade.inputs["Emission Strength"].default_value = (*color, 1), glow
    return made


def put(add, mat, smooth=True, bevel=0.0, **where):
    add(**where)
    body = bpy.context.object
    body.data.materials.append(mat)
    if smooth:
        bpy.ops.object.shade_smooth()
    if bevel:
        soft = body.modifiers.new("b", "BEVEL")
        soft.width, soft.segments = bevel, 3
    return body


def gear(at, size, teeth, mat, tilt):
    disc = put(bpy.ops.mesh.primitive_cylinder_add, mat, False, .03, radius=size, depth=.35, location=at, vertices=64)
    for index in range(teeth):
        turn = index / teeth * math.tau
        tooth = put(bpy.ops.mesh.primitive_cube_add, mat, False, .03, size=1, location=(at[0] + math.cos(turn) * size * 1.06, at[1] + math.sin(turn) * size * 1.06, at[2]), rotation=(0, 0, turn))
        tooth.scale = (size * .26, size * .24, .35)
        tooth.parent = disc
        tooth.matrix_parent_inverse = disc.matrix_world.inverted()
    hole = put(bpy.ops.mesh.primitive_torus_add, mat, location=(at[0], at[1], at[2] + .2), major_radius=size * .45, minor_radius=size * .09)
    hole.parent = disc
    hole.matrix_parent_inverse = disc.matrix_world.inverted()
    disc.rotation_euler = tilt


def scene(kind, dice):
    gold, light = material((.95, .62, .22), 1, .22), material((.93, .90, .84), 0, .5)
    base = tones[kind]
    vivid = material(tuple(min(1, part * 2.6) for part in base), .1, .35)
    if kind == "coins":
        for stack in range(dice.randint(3, 5)):
            high = dice.randint(3, 6 + stack * 2)
            for coin in range(high):
                put(bpy.ops.mesh.primitive_cylinder_add, gold, False, .03, radius=.55, depth=.17, vertices=64, location=(-1.7 + stack * 1.05 + dice.uniform(-.05, .05), dice.uniform(-.05, .05) + stack % 2 * .5, -1.4 + coin * .19))
    elif kind == "gears":
        for index in range(dice.randint(2, 4)):
            gear((dice.uniform(-1.1, 1.1), index * .5, dice.uniform(-1.2, 1.6)), dice.uniform(.65, 1.15), dice.randint(9, 15), (gold, light, vivid)[index % 3], (math.pi / 2 + dice.uniform(-.4, .4), dice.uniform(-.5, .5), 0))
    elif kind == "globe":
        put(bpy.ops.mesh.primitive_uv_sphere_add, vivid, radius=1.25, segments=64, ring_count=32, location=(0, 0, .1))
        wire = put(bpy.ops.mesh.primitive_uv_sphere_add, gold, radius=1.28, segments=16, ring_count=9, location=(0, 0, .1), rotation=(dice.uniform(-.5, .5), dice.uniform(-.4, .4), 0))
        wire.modifiers.new("w", "WIREFRAME").thickness = .025
        for ring in range(dice.randint(1, 3)):
            put(bpy.ops.mesh.primitive_torus_add, gold, major_radius=1.65 + ring * .22, minor_radius=.025, location=(0, 0, .1), rotation=(dice.uniform(.9, 1.9), dice.uniform(-.7, .7), 0))
    elif kind == "cubes":
        square = dice.random() < .5
        shape = bpy.ops.mesh.primitive_cube_add if square else bpy.ops.mesh.primitive_ico_sphere_add
        for index in range(dice.randint(4, 8)):
            size = dice.uniform(.45, .95)
            more = dict(size=size) if square else dict(radius=size * .62, subdivisions=1)
            put(shape, (gold, light, vivid)[index % 3], False, .03, location=(dice.uniform(-1.3, 1.3), dice.uniform(-.6, 1), -1.2 + index * .5), rotation=[dice.uniform(0, 3) for _ in range(3)], **more)
    elif kind == "paper":
        for index in range(dice.randint(5, 9)):
            sheet = put(bpy.ops.mesh.primitive_cube_add, (light, light, vivid)[index % 3], False, .02, size=1, location=(dice.uniform(-.15, .15), 0, -1.35 + index * .2), rotation=(0, 0, dice.uniform(-.35, .35)))
            sheet.scale = (2.2, 1.6, .16)
        pen = put(bpy.ops.mesh.primitive_cylinder_add, gold, radius=.07, depth=2.4, location=(.3, 0, 1.1), rotation=(.5, dice.uniform(-.7, .7), 0))
    elif kind in ("hills", "trees"):
        for index in range(7):
            shade = .35 + index * .11
            ridge = put(bpy.ops.mesh.primitive_cone_add, material(tuple(min(1, part * shade * 3) for part in base), 0, .8), kind == "hills", vertices=5 if kind == "hills" else 32, radius1=dice.uniform(.9, 1.6) if kind == "hills" else .55, depth=dice.uniform(1.6, 3), location=(dice.uniform(-1.8, 1.8), 2.4 - index * .5, -1.2), rotation=(0, 0, dice.uniform(0, 3)))
        put(bpy.ops.mesh.primitive_uv_sphere_add, material((1, .45, .2), 0, .5, 1.6), radius=dice.uniform(.4, .65), location=(dice.uniform(-1, 1), 3.4, dice.uniform(1.1, 1.8)))
    elif kind == "towers":
        for index in range(dice.randint(3, 5)):
            x, y, floors, wide = -1.5 + index * .95, dice.uniform(-.2, 1.2), dice.randint(2, 5), dice.uniform(.38, .55)
            for floor in range(floors):
                put(bpy.ops.mesh.primitive_cube_add, light, False, .01, size=1, location=(x, y, -1.45 + floor * .55)).scale = (wide * 1.3, wide * 1.3, .4)
                put(bpy.ops.mesh.primitive_cone_add, vivid if floor < floors - 1 else gold, False, vertices=4, radius1=wide * 1.45, radius2=wide * .7 if floor < floors - 1 else 0, depth=.24, location=(x, y, -1.15 + floor * .55), rotation=(0, 0, math.pi / 4))
        put(bpy.ops.mesh.primitive_uv_sphere_add, material((1, .86, .6), 0, .5, 1.3), radius=.5, location=(dice.uniform(-1, 1), 3, 1.7))
    elif kind == "nodes":
        spots = [Vector((dice.uniform(-1.5, 1.5), dice.uniform(-.6, .9), dice.uniform(-1.5, 1.9))) for _ in range(11)]
        glow = material((.35, .6, 1), 0, .3, 2.5)
        for index, spot in enumerate(spots):
            put(bpy.ops.mesh.primitive_uv_sphere_add, glow if index % 3 else gold, radius=dice.uniform(.1, .26), location=spot)
            for other in sorted(spots, key=lambda place: (place - spot).length)[1:3]:
                line = other - spot
                put(bpy.ops.mesh.primitive_cylinder_add, light, radius=.018, depth=line.length, location=(spot + other) / 2, rotation=line.to_track_quat("Z", "Y").to_euler())
    else:
        bowl = put(bpy.ops.mesh.primitive_uv_sphere_add, light, radius=1.3, location=(0, 0, -.2))
        bowl.scale = (1, 1, .75)
        cut = bowl.modifiers.new("c", "BOOLEAN")
        block = put(bpy.ops.mesh.primitive_cube_add, light, False, size=3, location=(0, 0, 1.3))
        cut.object, block.hide_render = block, True
        for index in range(12):
            put(bpy.ops.mesh.primitive_uv_sphere_add, (gold, vivid, light)[index % 3], radius=dice.uniform(.25, .4), location=(dice.uniform(-.75, .75), dice.uniform(-.7, .7), dice.uniform(-.2, .25)))


def light(kind, at, power, size, color):
    bpy.ops.object.light_add(type=kind, location=at)
    lamp = bpy.context.object
    lamp.data.energy, lamp.data.size, lamp.data.color = power, size, color
    lamp.rotation_euler = (Vector((0, 0, 0)) - Vector(at)).to_track_quat("-Z", "Y").to_euler()


for book, category in need[first::step]:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    dice, kind = random.Random(book), motif.get(category, "paper")
    world = bpy.context.scene
    world.render.engine = "CYCLES"
    world.cycles.samples, world.cycles.use_denoising, world.cycles.max_bounces = 24, True, 5
    world.render.threads_mode, world.render.threads = "FIXED", 2
    world.render.resolution_x, world.render.resolution_y = 240, 344
    world.view_settings.view_transform = "AgX"
    world.world = bpy.data.worlds.new("w")
    world.world.use_nodes = True
    world.world.node_tree.nodes["Background"].inputs[0].default_value = (*(part * .5 for part in tones[kind]), 1)
    back = material(tones[kind], 0, .75)
    put(bpy.ops.mesh.primitive_plane_add, back, size=40, location=(0, 0, -1.6))
    put(bpy.ops.mesh.primitive_plane_add, back, size=40, location=(0, 6, 0), rotation=(math.pi / 2, 0, 0))
    scene(kind, dice)
    light("AREA", (-4, -4, 5), 620, 3, (1, .92, .8))
    light("AREA", (4, -1, 3), 330, 2, (.6, .75, 1))
    light("AREA", (0, 4, 5), 260, 3, (1, .8, .6))
    bpy.ops.object.camera_add(location=(dice.uniform(-1.4, 1.4), -9, dice.uniform(.8, 2.4)))
    eye = bpy.context.object
    eye.data.lens = 52
    eye.rotation_euler = (Vector((0, 0, .1)) - eye.location).to_track_quat("-Z", "Y").to_euler()
    world.camera = eye
    world.render.filepath = str(out / f"{book}.png")
    bpy.ops.render.render(write_still=True)
