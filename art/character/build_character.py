"""Initial authoring generator. Refuses to overwrite a manually edited master.
Run Blender --background --python art/character/build_character.py -- --rebuild
for an intentional rebuild. Export subsequent manual edits with export_character.py.
Coordinates below are right/up/forward, converted to Blender right/back/up.
"""
import bpy, math, sys
from pathlib import Path
from mathutils import Vector, Matrix
ROOT=Path(__file__).resolve().parents[2]
MASTER=ROOT/'art/character/developer.blend'
if MASTER.exists() and '--rebuild' not in sys.argv:
    raise RuntimeError('Master exists; open and edit it, or explicitly pass --rebuild')
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
def V(p): return Vector((p[0],-p[2],p[1]))
def mat(name,h,rough=.5,metal=0):
    m=bpy.data.materials.new(name); m.diffuse_color=(*[((int(h[i:i+2],16)/255+.055)/1.055)**2.4 for i in (0,2,4)],1); m.use_nodes=True
    bs=m.node_tree.nodes.get('Principled BSDF'); bs.inputs['Base Color'].default_value=m.diffuse_color; bs.inputs['Roughness'].default_value=rough; bs.inputs['Metallic'].default_value=metal
    return m
skin=mat('Warm peach skin','F8BB87',.57); inner=mat('Ear warmth','E9A477',.65); hair=mat('Espresso hair','332521',.69); hair2=mat('Hair lock highlights','40302B',.65)
shirt=mat('Ivory cotton','F5F4FA',.86); seam=mat('Cotton seams','DADBE5',.83); dark=mat('Charcoal trousers','29292E',.9); chair=mat('Chair upholstery','35333D',.9)
black=mat('Graphite acetate','202024',.36); eye=mat('Dark eyes','110F13',.24); mouth=mat('Smile interior','611621',.7); tongue=mat('Tongue','ED606A',.65); teeth=mat('Teeth','FFF5E8',.4)
silver=mat('Brushed aluminum','BEC3CE',.32,.65); screen=mat('Display glass','202633',.4); keys=mat('Keyboard','323440',.65)
blue=mat('Code blue','5FADEB',.55); green=mat('Code green','85BE74',.55); yellow=mat('Code gold','F4C66A',.55); pink=mat('Code pink','D48BAC',.55)
objects=[]
def finish(o,name,m):
    o.name=name; o.data.materials.append(m); objects.append(o)
    if o.type=='MESH':
        for p in o.data.polygons:p.use_smooth=True
    return o
def apply(o):
    bpy.context.view_layer.objects.active=o; o.select_set(True)
    for md in list(o.modifiers):bpy.ops.object.modifier_apply(modifier=md.name)
    o.select_set(False)
def uv(name,p,s,m,seg=32,rings=20):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg,ring_count=rings,location=V(p)); o=bpy.context.object; o.scale=(s[0],s[2],s[1]); bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);return finish(o,name,m)
def box(name,p,s,m,r=.06):
    bpy.ops.mesh.primitive_cube_add(size=1,location=V(p));o=bpy.context.object;o.scale=(s[0],s[2],s[1]);bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    b=o.modifiers.new('Soft manufactured edges','BEVEL');b.width=r;b.segments=3
    n=o.modifiers.new('Weighted corner normals','WEIGHTED_NORMAL');apply(o);return finish(o,name,m)
def mesh(name,verts,faces,m,sub=0):
    me=bpy.data.meshes.new(name);me.from_pydata([V(p) for p in verts],[],faces);me.update();o=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(o);finish(o,name,m)
    if sub: md=o.modifiers.new('Surface refinement','SUBSURF');md.levels=sub;apply(o)
    return o
def tube(name,pts,r,m):
    cu=bpy.data.curves.new(name,'CURVE');cu.dimensions='3D';cu.use_fill_caps=True;cu.resolution_u=8;cu.bevel_depth=r;cu.bevel_resolution=2
    sp=cu.splines.new('BEZIER');sp.bezier_points.add(len(pts)-1)
    for b,p in zip(sp.bezier_points,pts):b.co=V(p);b.handle_left_type='AUTO';b.handle_right_type='AUTO'
    o=bpy.data.objects.new(name,cu);bpy.context.collection.objects.link(o);bpy.context.view_layer.objects.active=o;o.select_set(True);bpy.ops.object.convert(target='MESH');o.select_set(False);return finish(o,name,m)
def segment(name,a,b,r1,r2,m):
    a,b=Vector(a),Vector(b);d=(b-a).normalized();u=d.cross(Vector((0,0,1)))
    if u.length<.01:u=Vector((1,0,0))
    u.normalize();v=d.cross(u);verts=[];faces=[]
    for j in range(9):
        t=j/8;rad=(r1*(1-t)+r2*t)*(.7+.3*math.sin(math.pi*t)**.5);c=a.lerp(b,t)
        for i in range(16):verts.append(c+rad*(u*math.cos(i*math.tau/16)+v*math.sin(i*math.tau/16)))
    for j in range(8):
        for i in range(16):k=j*16+i;n=j*16+(i+1)%16;faces.append((k,n,n+16,k+16))
    faces.extend([tuple(reversed(range(16))),tuple(range(128,144))]);return mesh(name,verts,faces,m,1)
# Shaped head: continuous quad rings, a narrower jaw and fuller cheeks.
profile=[(-.99,.10,.14),(-.94,.40,.39),(-.78,.69,.58),(-.51,.91,.70),(-.17,1.01,.77),(.19,1.0,.78),(.51,.94,.74),(.79,.77,.60),(.98,.43,.36),(1.05,.06,.06)]
verts=[];faces=[]
for y,rx,rz in profile:
    for i in range(48):
        a=i*math.tau/48;z=math.cos(a)*rz
        # A slightly flatter front supports glasses without floating facial features.
        if z>0:z=rz*(math.cos(a)*.55+.45*max(0,math.cos(a))**.3)
        verts.append((rx*math.sin(a),1.20+y,.06+z))
for j in range(len(profile)-1):
    for i in range(48):a=j*48+i;b=j*48+(i+1)%48;faces.append((a,b,b+48,a+48))
faces.extend([tuple(reversed(range(48))),tuple(range(432,480))]);mesh('Sculpted cheeks and jaw',verts,faces,skin,1)
uv('Neck',(0,.18,0),(.28,.48,.28),skin)
for s in [-1,1]:
    uv('Ear',(s*1.005,1.17,.02),(.23,.32,.18),skin);uv('Ear concha',(s*1.09,1.18,.16),(.11,.19,.035),inner)
    uv('Oval eye',(s*.39,1.36,.809),(.105,.165,.065),eye)
    uv('Eye catchlight',(s*.39-.025,1.42,.865),(.015,.022,.009),teeth,16,10)
    tube('Expressive brow',[(s*.19,1.74,.76),(s*.37,1.80,.78),(s*.59,1.76,.71)],.067,hair)
    # Rounded rectangular acetate rims, matching the concept rather than circular hoops.
    cx=s*.40; pts=[]
    for i in range(25):
        a=i*math.tau/24;pts.append((cx+.345*math.copysign(abs(math.cos(a))**.65,math.cos(a)),1.36+.278*math.copysign(abs(math.sin(a))**.7,math.sin(a)),.899-.08*abs(math.cos(a))**2))
    tube('Rounded glasses rim',pts,.033,black)
    tube('Glasses temple',[(s*.73,1.46,.85),(s*.97,1.46,.4),(s*1.01,1.36,.02)],.032,black)
tube('Glasses bridge',[(-.08,1.42,.90),(0,1.45,.92),(.08,1.42,.90)],.029,black)
uv('Nose bridge',(0,1.18,.80),(.125,.20,.13),skin);uv('Nose tip',(0,1.04,.90),(.16,.15,.17),skin)
# A curved, open U-shaped smile, inset into the rounded lower face.
smile_points=[(-.36,.855,.742),(-.31,.71,.764),(-.17,.62,.779),(0,.60,.786),(.17,.62,.779),(.31,.71,.764),(.36,.855,.742),(.18,.822,.797),(0,.815,.814),(-.18,.822,.797)]
mesh('Open smile',smile_points,[tuple(range(10))],mouth)
tube('Smile lower lip',[(-.35,.842,.742),(-.22,.637,.772),(0,.59,.786),(.22,.637,.772),(.35,.842,.742)],.021,inner)
tube('Visible upper teeth',[(-.28,.836,.782),(0,.808,.824),(.28,.836,.782)],.041,teeth)
uv('Tongue in smile',(0,.652,.791),(.155,.045,.016),tongue)
# Continuous scalp and layered, tapered ribbon-like locks.
uv('Hair foundation',(0,1.66,-.22),(1.07,.94,.79),hair)
def lock(name,control,width,depth,m):
    # Cubic path and flattened cross section, narrowing to a swept tip.
    p=[Vector(c) for c in control];vs=[];fs=[]
    for j in range(21):
        t=j/20;c=(1-t)**3*p[0]+3*(1-t)**2*t*p[1]+3*(1-t)*t*t*p[2]+t**3*p[3]
        tangent=(3*(1-t)**2*(p[1]-p[0])+6*(1-t)*t*(p[2]-p[1])+3*t*t*(p[3]-p[2])).normalized()
        outward=Vector((c.x*.35,max(.15,c.y-1.2)*.3,c.z+.15)).normalized();u=tangent.cross(outward).normalized();v=u.cross(tangent).normalized()
        taper=max(.015,math.sin(math.pi*(.12+.88*t))**.65)
        for i in range(12):a=i*math.tau/12;vs.append(c+u*math.cos(a)*width*taper+v*math.sin(a)*depth*taper)
    for j in range(20):
        for i in range(12):a=j*12+i;b=j*12+(i+1)%12;fs.append((a,b,b+12,a+12))
    fs.extend([tuple(reversed(range(12))),tuple(range(240,252))]);return mesh(name,vs,fs,m,1)
for s in [-1,1]:
    lock('Parted fringe',[(s*.04,2.15,.63),(s*.28,2.95,1.01),(s*.60,2.00,1.02),(s*1.06,1.91,.60)],.36 if s<0 else .29,.19,hair2)
    lock('Crown sweep',[(s*.12,2.38,.15),(s*.47,2.92,.41),(s*.93,2.24,.56),(s*1.15,2.02,.18)],.34,.20,hair)
    lock('Temple sweep',[(s*.64,2.3,.02),(s*1.13,2.26,.23),(s*1.22,1.75,.25),(s*1.02,1.42,-.08)],.26,.16,hair2)
    lock('Sideburn',[(s*.97,1.75,.20),(s*1.04,1.55,.26),(s*.94,1.35,.33),(s*.93,1.12,.20)],.09,.08,hair)
uv('Rear hair foundation',(0,1.31,-.37),(1.00,.94,.65),hair)
# Long staggered locks flow down the occiput; their ends overlap at different heights.
for i in range(7):
    x=(i-3)*.27;top=2.48-.12*abs(i-3);end=.53+.11*((i*3)%4)
    lock('Swept rear lock',[(x*.72,top,-.48),(x+.18,top-.18,-1.10),(x-.12,1.20,-1.08),(x-.10,end,-.57)],.255,.14,hair2 if i%3==0 else hair)
for s in [-1,1]:
    lock('Rear side layer',[(s*.68,2.18,-.36),(s*1.16,1.99,-.61),(s*.99,1.18,-.83),(s*.64,.56,-.45)],.26,.16,hair)
# A small head turn toward the visitor while the shoulders face the keyboard.
pivot=V((0,.2,0)); head_rotation=Matrix.Rotation(math.radians(-14),4,'Z')
for o in list(bpy.context.scene.objects):
    if o.type=='MESH':o.matrix_world=Matrix.Translation(pivot)@head_rotation@Matrix.Translation(-pivot)@o.matrix_world
# Tailored shirt body with shoulder slope and tapered waist.
vs=[];fs=[]
for y,rx,rz in [(-1.55,.68,.40),(-1.48,.75,.46),(-1.0,.76,.49),(-.55,.79,.48),(-.15,.71,.42),(.06,.43,.30)]:
    for i in range(32):a=i*math.tau/32;vs.append((rx*math.sin(a),y,rz*math.cos(a)-.03))
for j in range(5):
    for i in range(32):a=j*32+i;b=j*32+(i+1)%32;fs.append((a,b,b+32,a+32))
fs.extend([tuple(reversed(range(32))),tuple(range(160,192))]);mesh('Tailored shirt',vs,fs,shirt,2)
for s in [-1,1]:
    o=mesh('Folded collar',[(s*.04,.08,.27),(s*.30,.21,.13),(s*.49,-.10,.38),(s*.29,-.37,.48),(s*.12,-.12,.40)],[(0,1,2,3,4)],shirt)
    md=o.modifiers.new('Cotton thickness','SOLIDIFY');md.thickness=.055;b=o.modifiers.new('Collar edges','BEVEL');b.width=.055;b.segments=3;apply(o)
tube('Shirt placket',[(0,-.18,.44),(0,-.70,.472),(0,-1.40,.43)],.025,seam)
for y in [-.40,-.73,-1.06,-1.37]:uv('Pearl button',(0,y,.488),(.048,.049,.025),shirt,16,12)
# Lower seated anatomy and rounded upholstery.
box('Chair back',(0,-1.33,-.66),(1.75,1.45,.27),chair,.22);box('Chair seat',(0,-1.77,.02),(1.72,.22,1.25),chair,.12)
uv('Trouser hips',(0,-1.55,.06),(.72,.30,.47),dark)
for s in [-1,1]:
    segment('Seated thigh',(s*.36,-1.59,.15),(s*.4,-1.75,1.04),.32,.27,dark)
    segment('Lower trouser',(s*.4,-1.75,1.01),(s*.4,-2.67,.99),.26,.20,dark)
    box('Sneaker',(s*.4,-2.78,1.19),(.46,.27,.78),shirt,.13)
# Laptop is in the same authored coordinate system as the hands.
box('Laptop base',(0,-1.31,1.65),(2.06,.10,1.24),silver,.055)
box('Trackpad',(0,-1.251,1.19),(.65,.015,.26),silver,.035)
for row in range(5):
    for col in range(12):box('Key',(-.88+col*.16,-1.242,1.48+row*.125),(.138,.025,.10),keys,.015)
box('Space bar',(0,-1.233,1.37),(.66,.025,.08),keys,.014)
segment('Hinge',(-.91,-1.26,2.20),(.91,-1.26,2.20),.061,.061,black)
lid=box('Laptop lid',(0,-.52,2.36),(2.10,1.47,.085),silver,.07)
# Tilt about the hinge; interior faces the character, the plain metal rear faces viewers.
lid.rotation_euler.x=math.radians(12)
panel=box('Laptop display',(0,-.51,2.303),(1.91,1.27,.016),screen,.04);panel.rotation_euler.x=math.radians(12)
for row in range(14):
    y=.02-row*.077;z=2.303+(y+.51)*.213-.03
    for col in range(2):
        w=.18+((row*7+col*3)%5)*.055;x=-.49+col*.49
        o=box('Editor syntax',(x,y,z),(w,.027,.009),[blue,green,yellow,pink][(row+col)%4],.008);o.rotation_euler.x=math.radians(12)
anchor=bpy.data.objects.new('LaptopScreenAnchor',None);bpy.context.collection.objects.link(anchor);anchor.location=V((0,.21,2.51))
# Rig: shoulders, elbows, wrists, individual fingers. Skin volumes blended at joints.
bpy.ops.object.armature_add();rig=bpy.context.object;rig.name='DeveloperRig';bpy.ops.object.mode_set(mode='EDIT');rig.data.edit_bones.remove(rig.data.edit_bones[0])
bones={}
for s,side in [(-1,'L'),(1,'R')]:
    shoulder=(s*.62,-.14,0);elbow=(s*.99,-1.06,.40);wrist=(s*.57,-1.10,1.50);tip=(s*.57,-1.18,1.84)
    chain=[('Shoulder',shoulder,elbow),('Elbow',elbow,wrist),('Wrist',wrist,tip)]
    parent=None
    for name,a,b in chain:
        n=f'{name}.{side}';bone=rig.data.edit_bones.new(n);bone.head=V(a);bone.tail=V(b);bone.parent=parent;parent=bone;bones[n]=(a,b)
    for i in range(5):
        x=s*.57+(i-1.5)*.145;a=(x,-1.10,1.70);b=(x,-1.14,2.18-abs(i-1.5)*.055)
        if i==4:a=(s*.57-s*.19,-1.10,1.55);b=(s*.57-s*.30,-1.15,1.83)
        n=f'Finger{i}.{side}';bone=rig.data.edit_bones.new(n);bone.head=V(a);bone.tail=V(b);bone.parent=parent;bones[n]=(a,b)
bpy.ops.object.mode_set(mode='OBJECT');rig.select_set(False)
def bind(o,weights):
    # weights list of (bone, per vertex function) normalized by Blender skinning.
    for name,fn in weights:
        vg=o.vertex_groups.new(name=name)
        for v in o.data.vertices:
            w=fn(o.matrix_world@v.co)
            if w>0:vg.add([v.index],w,'REPLACE')
    md=o.modifiers.new('Deform with developer rig','ARMATURE');md.object=rig
    o.parent=rig
for s,side in [(-1,'L'),(1,'R')]:
    a,b=bones[f'Shoulder.{side}'];w=bones[f'Elbow.{side}'][1]
    upper=segment('Shirt sleeve',a,b,.32,.235,shirt);bind(upper,[(f'Shoulder.{side}',lambda v:1)])
    cuff=segment('Rolled cuff',tuple(Vector(a).lerp(Vector(b),.80)),tuple(Vector(b).lerp(Vector(w),.09)),.255,.25,shirt);bind(cuff,[(f'Shoulder.{side}',lambda v:1)])
    fore=segment('Forearm',b,w,.205,.135,skin);bind(fore,[(f'Elbow.{side}',lambda v:1)])
    palm=uv('Palm',(s*.57,-1.10,1.62),(.26,.12,.22),skin)
    handparts=[palm]
    for i in range(4):
        x=s*.57+(i-1.5)*.145
        handparts.append(tube('Finger',[(x,-1.09,1.65),(x,-1.06,1.85),(x,-1.20,2.18-(abs(i-1.5)*.055))],.050,skin))
    handparts.append(tube('Thumb',[(s*.57-s*.18,-1.10,1.54),(s*.57-s*.28,-1.10,1.66),(s*.57-s*.25,-1.19,1.78)],.075,skin))
    # Voxel union removes palm/finger seams and gives connected hand anatomy.
    bpy.ops.object.select_all(action='DESELECT')
    for o in handparts:o.select_set(True)
    bpy.context.view_layer.objects.active=palm;bpy.ops.object.join();md=palm.modifiers.new('Connected hand sculpt','REMESH');md.mode='VOXEL';md.voxel_size=.014;apply(palm)
    md=palm.modifiers.new('Smooth knuckles','SMOOTH');md.factor=.65;md.iterations=2;apply(palm)
    md=palm.modifiers.new('Runtime hand topology','DECIMATE');md.ratio=.40;apply(palm)
    def hand_weights(v):
        x,z=v.x,-v.y
        # Every vertex retains normalized weights, including the thumb webbing.
        finger=[max(0,1-abs(x-(s*.57+(i-1.5)*.145))/.14) for i in range(4)]
        thumb_side=(s*.57-x)*s
        if thumb_side>.20 and z<1.82:
            t=max(0,min(1,(thumb_side-.17)/.1));return [1-t,0,0,0,0,t]
        t=max(0,min(1,(z-1.74)/.15));total=sum(finger)
        if total<.01:return [1,0,0,0,0,0]
        return [1-t]+[t*f/total for f in finger]+[0]
    bind(palm,[(f'Wrist.{side}',lambda v:hand_weights(v)[0])]+[(f'Finger{i}.{side}',lambda v,i=i:hand_weights(v)[i+1]) for i in range(5)])
# Join static meshes by material; animated volumes retain weights and are joined together.
bpy.ops.object.select_all(action='DESELECT')
for m in list(bpy.data.materials):
    obs=[o for o in bpy.context.scene.objects if o.type=='MESH' and not o.vertex_groups and o.data.materials[0]==m]
    if len(obs)<2:continue
    for o in obs:o.select_set(True)
    bpy.context.view_layer.objects.active=obs[0];bpy.ops.object.join();obs[0].name=m.name;obs[0].select_set(False)
bpy.context.scene.render.fps=30
# Idle is a quiet typing/rest clip. Wave includes lift, greeting and exact rest return.
rig.animation_data_create()
for action_name in ['Idle','Wave']:
    action=bpy.data.actions.new(action_name);rig.animation_data.action=action
    frames=[1,25,49,73] if action_name=='Idle' else [1,10,24,32,40,48,56,64,78,94]
    for f in frames:
        for pb in rig.pose.bones:pb.rotation_mode='QUATERNION';pb.rotation_quaternion=(1,0,0,0);pb.location=(0,0,0)
        if action_name=='Wave' and 10<f<78:
            # World-space target matrices for a bent elbow beside the face.
            pts=[(-.62,-.14,0),(-1.43,-.42,.28),(-1.63,.57,.39),(-1.63,.96,.38)]
            for idx,name in enumerate(['Shoulder.L','Elbow.L','Wrist.L']):
                pb=rig.pose.bones[name];a,b=V(pts[idx]),V(pts[idx+1]);q=(b-a).to_track_quat('Y','Z');pb.matrix=Matrix.Translation(a)@q.to_matrix().to_4x4();bpy.context.view_layer.update()
            wrist=rig.pose.bones['Wrist.L'];wrist.rotation_quaternion @= __import__('mathutils').Quaternion((0,1,0),math.sin((f-24)*.32)*.18)
            for i in range(5):
                pb=rig.pose.bones[f'Finger{i}.L']
                pb.rotation_quaternion=__import__('mathutils').Euler((-.10,0,(i-1.5)*.14 if i<4 else -.35)).to_quaternion()
        for pb in rig.pose.bones:
            if action_name=='Idle' and pb.name.startswith('Finger'):pb.rotation_quaternion=__import__('mathutils').Quaternion((1,0,0),.025*math.sin(f*.15+len(pb.name)))
            pb.keyframe_insert(data_path='rotation_quaternion',frame=f);pb.keyframe_insert(data_path='location',frame=f)
    track=rig.animation_data.nla_tracks.new();track.name=action_name;track.strips.new(action_name,1,action)
rig.animation_data.action=None
for track in rig.animation_data.nla_tracks:track.mute=True
bpy.context.scene.frame_set(1)
# Authoring studio only: excluded from GLB by export selection.
def aim(o,p):o.rotation_euler=(V(p)-o.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add(location=V((5.7,3.6,9)));cam=bpy.context.object;cam.name='Review camera';aim(cam,(0,.1,.4));cam.data.type='ORTHO';cam.data.ortho_scale=6.5;bpy.context.scene.camera=cam
for name,p,power,size in [('Warm key',(-4,6,6),700,5),('Fill',(4,3,3),450,4),('Hair rim',(0,4,-4),800,3)]:
    bpy.ops.object.light_add(type='AREA',location=V(p));o=bpy.context.object;o.name=name;o.data.energy=power;o.data.shape='DISK';o.data.size=size;aim(o,(0,0,0))
sc=bpy.context.scene;sc.render.engine='CYCLES';sc.cycles.samples=32;sc.render.resolution_x=900;sc.render.resolution_y=900;sc.render.resolution_percentage=100;sc.world.color=(.3,.3,.3);sc.render.film_transparent=True
sc.view_settings.view_transform='AgX'
bpy.ops.wm.save_as_mainfile(filepath=str(MASTER))
exec(compile((ROOT/'art/character/export_character.py').read_text(),str(ROOT/'art/character/export_character.py'),'exec'))
sc.render.filepath='/tmp/developer-static.png';bpy.ops.render.render(write_still=True)
