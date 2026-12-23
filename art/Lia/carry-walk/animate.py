"""Bake a double-handed atlas hold from the approved static pose."""
from math import sin,cos,tau,radians,sqrt
from pathlib import Path
from mathutils import Quaternion,Vector,Matrix
import ast,bpy,hashlib
out=Path(__file__).resolve().parent
# Sample only the approved gait and its inner-seam fold. The book needs
# the original belt placement instead of the free arm's swing clearance.
walk=out.parent/'walk'/'Lia-walk.blend'
assert hashlib.sha256(walk.read_bytes()).hexdigest()=='bda6f0580e75e5772c09a771affff90ee8610c5a37b1147e16de73eeb57bd972'
bpy.ops.wm.open_mainfile(filepath=str(walk))
sc=bpy.context.scene
garment=sc.objects['Twill'].data.shape_keys.key_blocks['StrideEase']
fold_points=[v.co.copy() for v in garment.data]
gait=[]
for i in range(67):
    sc.frame_set(i+1)
    pose=sc.objects['Lia_Rig'].pose.bones
    gait.append(({b.name:b.rotation_quaternion.copy() for b in pose if b.name.startswith(('Hips','Thigh','Shin','Foot','Toe'))},
        pose['Hips'].location.copy(),garment.value))
src=out.parent/'carry'/'Lia-carry.blend'
assert hashlib.sha256(src.read_bytes()).hexdigest()=='d368c7f9835835b1df3b42896b1f2e8d9d89a22f79f11c29b7c2d71fa5921d9c'
bpy.ops.wm.open_mainfile(filepath=str(src))
bpy.context.preferences.filepaths.save_version=0
sc=bpy.context.scene
sc.frame_start=1
sc.frame_end=67
sc.render.fps=60
rig=sc.objects['Lia_Rig']
atlas=sc.objects['Atlas']
blink=sc.objects['Expression'].data.shape_keys.key_blocks['Blink']
bones=rig.pose.bones
bases={b.name:b.bone.matrix_local.to_quaternion() for b in bones}
X,Y,Z=(1,0,0),(0,1,0),(0,0,1)
# Use the standing pose axes for load and arm corrections.
tree=ast.parse((out.parent/'idle'/'idle.py').read_text(encoding='utf-8-sig'))
tree.body=[n for n in tree.body if isinstance(n,ast.FunctionDef) and n.name in
           ('bl','rot','orient','local')]
exec(compile(tree,'idle.py','exec'))
base={b.name:b.matrix.copy() for b in bones}
rest={b.name:b.rotation_quaternion.copy() for b in bones}
book=atlas.matrix_world.copy()
def add(k,q):
    bones[k].rotation_quaternion=bases[k].inverted()@q@bases[k]@rest[k]
def solve_arm(S,delta,body):
    a,b,c=['UpperArm'+S,'Forearm'+S,'Hand'+S]
    shoulder=bones[a].head.copy()
    wrist=delta@base[c].translation
    v=base[b].translation-base[a].translation
    w=base[c].translation-base[b].translation
    line=wrist-shoulder
    axis=line.normalized()
    d=line.length
    # Ease the right elbow out around the courier pouch without sliding the wrist.
    pole=body@(v+bl(-.017,0,0) if S=='_R' else v)
    side=(pole-axis*pole.dot(axis)).normalized()
    offset=(d*d+v.length_squared-w.length_squared)/(2*d)
    elbow=shoulder+axis*offset+side*sqrt(v.length_squared-offset**2)
    # Parallel transport the original roll. The final wrist orientation is
    # fixed in book space, independent of the bend in either elbow.
    def aim(k,old,new):
        return (body@old).rotation_difference(new)@body@base[k].to_quaternion()@bases[k].inverted()
    upper=aim(a,v,elbow-shoulder)
    lower=aim(b,w,wrist-elbow)
    hand=delta.to_quaternion()@base[c].to_quaternion()@bases[c].inverted()
    parent=bones[a].parent
    local(a,(parent.matrix.to_quaternion()@bases[parent.name].inverted()).inverted()@upper)
    local(b,upper.inverted()@lower)
    local(c,lower.inverted()@hand)
cloth=sc.objects['Twill']
cloth.shape_key_add(name='Basis')
fold=cloth.shape_key_add(name='StrideEase')
assert len(fold_points)==len(fold.data)
for v,co in zip(fold.data,fold_points):v.co=co
blink.value=0
prev={}
for i,(lower,shift,fold_value) in enumerate(gait):
    u=tau*(i%66)/66
    for name,q in lower.items():bones[name].rotation_quaternion=q
    bones['Hips'].location=shift
    fold.value=fold_value
    fold.keyframe_insert('value',frame=i+1)
    # Absorb a portion of hip turn in the spine and carry the load slightly
    # forward. Keep the head facing along the direction of travel.
    weight=sin(u-.23)
    add('Spine',orient(.72-.38*sin(2*u-.32),5.1*cos(u-.16),-2.04*weight))
    add('Chest',orient(-.48+.45*cos(2*u-.2),3.82*cos(u-.26),-1.66*sin(u-.49)))
    local('Neck',orient(-1.2-.39*sin(2*u-.38),-1.45*cos(u-.26),.43*weight))
    local('Head',orient(.36+.46*sin(2*u-.87),1.29-1.36*cos(u-.57),.55*sin(u-.74)))
    for s,S in [(1,'_L'),(-1,'_R')]:
        add('Clavicle'+S,orient(.35*sin(2*u),.59*cos(u-.38),s*.76*sin(2*u-.63)))
    bpy.context.view_layer.update()
    chest=bones['Chest'].matrix@base['Chest'].inverted()
    target=chest@book
    # Forearms cushion heel strike, with a slight delay before the book settles.
    target.translation+=chest.to_quaternion()@bl(-.0025*sin(u-.42),.004+.005*cos(2*u-.12),.004+.002*cos(2*u-.84))
    target=target@orient(.59*sin(2*u-.56),-.75*cos(u+.08),.75*sin(u-.47)).to_matrix().to_4x4()
    atlas.location=target.translation
    atlas.rotation_quaternion=target.to_quaternion()
    for S in ['_L','_R']:solve_arm(S,target@book.inverted(),chest.to_quaternion())
    for ob in [*bones,atlas]:
        if ob!=atlas and ob.name.startswith(('Root','Thumb','Index','Middle','Ring','Pinky')):continue
        q=ob.rotation_quaternion
        if ob.name in prev and prev[ob.name].dot(q)<0:q.negate()
        prev[ob.name]=q.copy()
        ob.keyframe_insert('rotation_quaternion',frame=i+1,group=ob.name)
    for ob in [bones['Hips'],atlas]:ob.keyframe_insert('location',frame=i+1,group=ob.name)
rig['strideMeters']=1.23
rig['stanceFraction']=.574
rig.animation_data.action.name='Lia_CarryWalk'
atlas.animation_data.action.name='Atlas_Walk'
fold.id_data.animation_data.action.name='Lia_CarryFold'
for a in bpy.data.actions:
    for layer in a.layers:
        for strip in layer.strips:
            for channel in strip.channelbags:
                for fc in channel.fcurves:
                    for key in fc.keyframe_points:key.interpolation='LINEAR'
for name,i in [('Left heel',0),('Right passing',16),('Right heel',33),('Left passing',49)]:
    sc.timeline_markers.new(name,frame=i+1)
sc.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Lia-carry-walk.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(out/'Lia-carry-walk.glb'),export_format='GLB',
    export_extras=True,export_vertex_color='ACTIVE',export_yup=True,export_skins=True,export_morph=True,
    export_animations=True,export_animation_mode='ACTIVE_ACTIONS',export_frame_range=True,
    export_nla_strips_merged_animation_name='Lia_CarryWalk',export_force_sampling=True,
    export_anim_slide_to_zero=True,export_optimize_animation_size=True)
