"""Solid things on a clear background, upright, to lay over a HyperFrames page: solid.py <day|money|books|end> <out> <assets> <frames> <width> <samples> <which, such as 0-89:1>"""
import math, random, sys
from pathlib import Path
import bpy
from mathutils import Vector
shot,out,assets,frames,width,samples,which=sys.argv[1],Path(sys.argv[2]),Path(sys.argv[3]),int(sys.argv[4]),int(sys.argv[5]),int(sys.argv[6]),sys.argv[7]
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; r=sc.render
r.engine="CYCLES"; sc.cycles.samples=samples; sc.cycles.use_denoising=True; sc.cycles.max_bounces=4; r.use_persistent_data=True
r.film_transparent=True; r.image_settings.color_mode="RGBA"; r.resolution_x,r.resolution_y=width,width*16//9; r.fps=30
r.threads_mode="FIXED"; r.threads=1
sc.view_settings.view_transform="Standard"
w=bpy.data.worlds.new("w"); sc.world=w; w.use_nodes=True; w.node_tree.nodes["Background"].inputs[0].default_value=(.55,.62,.9,1); w.node_tree.nodes["Background"].inputs[1].default_value=.55
dice=random.Random(4)
def paint(c,metal=0,rough=.35,coat=0):
    m=bpy.data.materials.new("m"); m.use_nodes=True; b=m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value=(*c,1); b.inputs["Metallic"].default_value=metal; b.inputs["Roughness"].default_value=rough; b.inputs["Coat Weight"].default_value=coat; return m
def shine(path):
    m=bpy.data.materials.new("s"); m.use_nodes=True; t=m.node_tree; b=t.nodes["Principled BSDF"]; g=t.nodes.new("ShaderNodeTexCoord"); s=t.nodes.new("ShaderNodeSeparateXYZ"); c=t.nodes.new("ShaderNodeCombineXYZ"); i=t.nodes.new("ShaderNodeTexImage"); i.image=bpy.data.images.load(str(path))
    t.links.new(g.outputs["Generated"],s.inputs[0]); t.links.new(s.outputs[0],c.inputs[0]); t.links.new(s.outputs[2],c.inputs[1]); t.links.new(c.outputs[0],i.inputs[0]); t.links.new(i.outputs[0],b.inputs["Emission Color"])
    b.inputs["Emission Strength"].default_value=.93; b.inputs["Base Color"].default_value=(0,0,0,1); b.inputs["Roughness"].default_value=.12; b.inputs["Specular IOR Level"].default_value=.25; return m
def slab(wide,high,corner,deep,mat,y=0,bevel=0):
    pts=[]
    for cx,cz,a in ((1,1,0),(-1,1,90),(-1,-1,180),(1,-1,270)):
        for k in range(13):
            t=math.radians(a+k*7.5); pts.append((cx*(wide/2-corner)+corner*math.cos(t),y,cz*(high/2-corner)+corner*math.sin(t)))
    me=bpy.data.meshes.new("slab"); me.from_pydata(pts,[],[tuple(range(len(pts)))]); o=bpy.data.objects.new("slab",me); sc.collection.objects.link(o); me.materials.append(mat)
    if deep: x=o.modifiers.new("s","SOLIDIFY"); x.thickness=deep; x.offset=0
    if bevel: x=o.modifiers.new("b","BEVEL"); x.width=bevel; x.segments=4; x.angle_limit=.6
    for p in me.polygons: p.use_smooth=False
    return o
hub=bpy.data.objects.new("hub",None); sc.collection.objects.link(hub)
def hang(o,to=hub): o.parent=to; return o
smooth=lambda v:(lambda v:v*v*v*(v*(v*6-15)+10))(max(0,min(1,v)))
def back(v): v=max(0,min(1,v))-1; return 1+2.2*v**3+1.2*v**2
moving=[]
if shot=="end":
    hang(slab(1.5,1.66,.34,.36,paint((.12,.2,.85),.1,.25,.6),0,.07))
    for row,(wide,x) in enumerate(((.86,0),(.86,0),(.52,-.17))):
        b=hang(slab(wide,.13,.064,.1,paint((1,1,1),0,.4),-.2,.02)); b.location=(x,0,.36-row*.34)
    gold=paint((1,.62,.12),1,.22)
else:
    hang(slab(1.1,2.264,.17,.13,paint((.03,.035,.06),.8,.25,.5),0,.03)); hang(slab(1.0,2.164,.125,0,shine(assets/f"{shot}.png"),-.0665))
    lens=hang(slab(.36,.36,.1,.05,paint((.06,.07,.1),.6,.2,1),.08,.02)); lens.location=(-.28,0,.82)
def thing(k):
    if shot=="money":
        bpy.ops.mesh.primitive_cylinder_add(vertices=48,radius=.17,depth=.045); o=bpy.context.object; o.data.materials.append(gold); x=o.modifiers.new("b","BEVEL"); x.width=.012; x.segments=3
        return o
    if shot=="books":
        h=slab(.46,.66,.02,.09,paint(dice.choice([(.5,.1,.08),(.08,.2,.45),(.1,.35,.25)]),0,.5),0,.008); f=slab(.44,.64,.015,0,shine(assets/f"covers/{k*2+4:02}.png"),-.047); f.parent=h; return h
    o=slab(.3,.3,.08,.12,paint([(.1,.55,.95),(1,.55,.1),(.95,.2,.45),(.1,.7,.45)][k%4],0,.3,.5),0,.03)
    for (a,b,l,t) in ((-.05,-.03,.1,-45),(.035,.0,.19,45)):
        q=slab(l,.045,.02,.05,white,-.06,.006); q.location=(a,0,b); q.rotation_euler=(0,math.radians(-t),0); q.parent=o
    return o
gold=paint((1,.55,.09),1,.24); white=paint((1,1,1),0,.4)
if shot!="end":
    n=dict(money=16,books=7,day=8)[shot]
    for k in range(n):
        o=thing(k); side=-1 if k%2 else 1
        moving.append((o,side*(.66+dice.random()*.24),dice.uniform(-.55,.65),dice.uniform(-1.15,1.0),dice.random()*6,dice.uniform(-1,1),k))
def light(p,e,s,c=(1,1,1)):
    l=bpy.data.lights.new("l","AREA"); l.energy=e; l.size=s; l.color=c; o=bpy.data.objects.new("l",l); sc.collection.objects.link(o); o.location=p; o.rotation_euler=(-Vector(p)).to_track_quat("-Z","Y").to_euler()
light((-3,-3.5,3),190,1.6,(1,.93,.85)); light((3.2,-1,1.5),150,1.4,(.6,.72,1)); light((0,3,3),260,2,(.7,.8,1))
cam=bpy.data.cameras.new("c"); co=bpy.data.objects.new("c",cam); sc.collection.objects.link(co); sc.camera=co; cam.lens=60; cam.sensor_fit="VERTICAL"; cam.sensor_height=36; co.rotation_euler=(math.pi/2,0,0)
co.location=(0,-6,0.41) if shot!="end" else (0,-6,-.45)
low,_,rest=which.partition("-"); high,_,step=rest.partition(":"); out.mkdir(parents=True,exist_ok=True)
for f in range(int(low),int(high or low)+1,int(step or 1)):
    p=out/f"{f:04}.png"
    if p.exists(): continue
    t=f/30; come=smooth(t/.8); left=t/(frames/30)
    if shot=="end": hub.scale=[max(.001,back(t/.6))]*3; hub.rotation_euler=(0,0,(1-smooth(t/1.1))*-6.3+.28*math.sin(t*1.5)); hub.location=(0,0,.05*math.sin(t*2))
    else: hub.location=(0,0,(1-come)*-3.4+.025*math.sin(t*2.4)); hub.rotation_euler=(.05,0,(1-smooth(t/1.0))*-5.6+(.34-.62*left)); 
    for o,x,y,z,a,turn,k in moving:
        g=back((t-.45-k*.05)/.45); fall=(-.32*t if shot=="money" else .05*math.sin(t*2+a))
        o.location=(x*(.3+.7*g),y,z*g+fall*g+(.35 if shot=="money" else 0)); o.scale=[max(.001,g)]*3
        o.rotation_euler=(1.2+a+t*2.4*turn,a+t*1.6,a) if shot=="money" else (.12*math.sin(t+a),.25*turn,.45*turn+.2*math.sin(t*1.3+a))
    bpy.context.view_layer.update(); r.filepath=str(p); bpy.ops.render.render(write_still=True)
