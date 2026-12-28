"""Draws the bottle that stands in for a product in example.json. cup.py <picture.png>"""
import bpy,math,sys
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True); s=bpy.context.scene; r=s.render; r.engine="CYCLES"; s.cycles.samples=24; s.cycles.use_denoising=True; r.film_transparent=True; r.image_settings.color_mode="RGBA"; r.resolution_x,r.resolution_y=700,1050; r.threads_mode="FIXED"; r.threads=1; s.view_settings.view_transform="Standard"
w=bpy.data.worlds.new("w"); s.world=w; w.use_nodes=True; w.node_tree.nodes["Background"].inputs[0].default_value=(.8,.85,1,1); w.node_tree.nodes["Background"].inputs[1].default_value=.6
def mat(c,m,q,k=0):
    x=bpy.data.materials.new("m"); x.use_nodes=True; b=x.node_tree.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value=(*c,1); b.inputs["Metallic"].default_value=m; b.inputs["Roughness"].default_value=q; b.inputs["Coat Weight"].default_value=k; return x
def lathe(pts,m):
    n=96; v=[(a*math.cos(2*math.pi*i/n),a*math.sin(2*math.pi*i/n),z) for a,z in pts for i in range(n)]; f=[(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i) for j in range(len(pts)-1) for i in range(n)]
    me=bpy.data.meshes.new("l"); me.from_pydata(v,[],f); me.materials.append(m); [setattr(p,"use_smooth",True) for p in me.polygons]; o=bpy.data.objects.new("l",me); s.collection.objects.link(o)
green=mat((.03,.22,.20),0,.32,.6); steel=mat((.8,.8,.82),1,.22); dark=mat((.03,.03,.035),0,.4,.3)
lathe([(0,-1.2),(.44,-1.2),(.47,-1.19),(.48,-1.16),(.48,-1.06)],steel); lathe([(.48,-1.06),(.5,-1.05),(.5,.55),(.49,.64),(.45,.72),(.40,.76)],green); lathe([(.40,.76),(.40,.82)],steel); lathe([(.40,.82),(.43,.83),(.43,1.12),(.41,1.17),(.36,1.19),(0,1.19)],dark)
bpy.ops.mesh.primitive_torus_add(major_radius=.16,minor_radius=.035,location=(0,0,1.24),rotation=(math.pi/2,0,0)); bpy.context.object.data.materials.append(dark)
for p,en,z,c in (((-3,-3,2.5),260,1.2,(1,.96,.9)),((3,-1.5,1),160,.7,(.8,.88,1)),((0,3,3),250,2,(1,1,1))):
    l=bpy.data.lights.new("l","AREA"); l.energy=en; l.size=z; l.color=c; o=bpy.data.objects.new("l",l); s.collection.objects.link(o); o.location=p; o.rotation_euler=(-Vector(p)).to_track_quat("-Z","Y").to_euler()
c=bpy.data.cameras.new("c"); o=bpy.data.objects.new("c",c); s.collection.objects.link(o); s.camera=o; c.lens=70; o.location=(0,-6.2,.9); o.rotation_euler=(Vector((0,0,.03))-o.location).to_track_quat("-Z","Y").to_euler(); r.filepath=sys.argv[1]; bpy.ops.render.render(write_still=True)
