"""Bake a double-handed atlas hold from the approved static pose."""
from math import sin,cos,tau,radians,sqrt
from pathlib import Path
from mathutils import Quaternion,Vector,Matrix
import ast,bpy,hashlib
out=Path(__file__).resolve().parent
src=out.parent/'carry'/'Lia-carry.blend'
assert hashlib.sha256(src.read_bytes()).hexdigest()=='d368c7f9835835b1df3b42896b1f2e8d9d89a22f79f11c29b7c2d71fa5921d9c'
bpy.ops.wm.open_mainfile(filepath=str(src))
bpy.context.preferences.filepaths.save_version=0
sc=bpy.context.scene
sc.frame_start=1
sc.frame_end=361
sc.render.fps=30
rig=sc.objects['Lia_Rig']
atlas=sc.objects['Atlas']
blink=sc.objects['Expression'].data.shape_keys.key_blocks['Blink']
bones=rig.pose.bones
bases={b.name:b.bone.matrix_local.to_quaternion() for b in bones}
X,Y,Z=(1,0,0),(0,1,0),(0,0,1)
# Same axes and planted-leg solver as the standing idle.
tree=ast.parse((out.parent/'idle'/'idle.py').read_text(encoding='utf-8-sig'))
tree.body=[n for n in tree.body if isinstance(n,ast.FunctionDef) and n.name in
           ('bl','rot','orient','local','move','legs','ease','hold')]
exec(compile(tree,'idle.py','exec'))
base={b.name:b.matrix.copy() for b in bones}
rest={b.name:b.rotation_quaternion.copy() for b in bones}
book=atlas.matrix_world.copy()
hip=bases['Hips']@rest['Hips']@bases['Hips'].inverted()
origin=bases['Hips']@bones['Hips'].location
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
prev={}
for i in range(361):
    t=i/30
    u=t*tau/12
    def breath(lag):
        x=u-lag*tau/12
        phase=3*x+.21*sin(x)+.12*sin(2*x)
        return (.9+.1*cos(x))*(sin(phase)+.13*sin(2*phase))
    air=breath(0)
    weight=.83*sin(u)+.17*sin(2*u)
    glance=hold(t,1.93,2.86,3.92,5.14)
    down=hold(t,6.81,7.98,8.92,10.25)
    lift=hold(t,7.34,8.12,8.42,9.91)+.12*hold(t,7.84,8.08,8.10,8.54)
    shift=origin+bl(.019*weight,.0014*air-.0016*weight**2,.0027*sin(2*u))
    pelvis=orient(.28*sin(u),-1.6*weight,1.47*weight)@hip
    move('Hips',shift)
    local('Hips',pelvis)
    for s,S in [(1,'_L'),(-1,'_R')]:
        legs(s,S,pelvis,shift)
    add('Spine',orient(-.66*air+.82*down,1.15*weight-1.8*glance,-1.11*weight))
    add('Chest',orient(-.76*breath(.105)+1.1*down,.61*sin(2*u)-1.85*glance,-1.28*weight))
    yaw=-20*glance-5.2*down+1.35*sin(2*u)
    nod=-2.8*glance+17.6*down+.89*breath(.25)+.54*sin(u)
    add('Neck',orient(.38*nod,.32*yaw,.46*weight))
    add('Head',orient(.62*nod,.68*yaw,3.4*glance+1.5*down+.68*sin(2*u)))
    for s,S in [(1,'_L'),(-1,'_R')]:
        add('Clavicle'+S,orient(.14*air,0,s*(.64*breath(.18)+1.28*lift)))
    bpy.context.view_layer.update()
    chest=bones['Chest'].matrix@base['Chest'].inverted()
    target=chest@book
    target.translation+=chest.to_quaternion()@bl(-.002*lift,.015*lift+.0023*breath(.28),.006*lift)
    target=target@orient(-1.65*lift,.48*sin(u),1.42*lift+.31*breath(.34)).to_matrix().to_4x4()
    atlas.location=target.translation
    atlas.rotation_quaternion=target.to_quaternion()
    for S in ['_L','_R']:solve_arm(S,target@book.inverted(),chest.to_quaternion())
    blink.value=max(hold(t,c-.10,c,c+.034,c+.2) for c in (1.9,4.7,7.1,9.8))
    for ob in [*bones,atlas]:
        if ob!=atlas and ob.name.startswith(('Toe','Root','Thumb','Index','Middle','Ring','Pinky')):continue
        q=ob.rotation_quaternion
        if ob.name in prev and prev[ob.name].dot(q)<0:q.negate()
        prev[ob.name]=q.copy()
        ob.keyframe_insert('rotation_quaternion',frame=i+1,group=ob.name)
    for ob in [bones['Hips'],atlas]:ob.keyframe_insert('location',frame=i+1,group=ob.name)
    blink.keyframe_insert('value',frame=i+1)
rig.animation_data.action.name='Lia_CarryIdle'
atlas.animation_data.action.name='Atlas_Hold'
blink.id_data.animation_data.action.name='Lia_CarryBlink'
for a in bpy.data.actions:
    for layer in a.layers:
        for strip in layer.strips:
            for channel in strip.channelbags:
                for fc in channel.fcurves:
                    for key in fc.keyframe_points:key.interpolation='LINEAR'
for name,i in [('Listen',89),('Look down',224),('Lift',243),('Settle',301)]:
    sc.timeline_markers.new(name,frame=i+1)
sc.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Lia-carry-idle.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(out/'Lia-carry-idle.glb'),export_format='GLB',
    export_vertex_color='ACTIVE',export_yup=True,export_skins=True,export_morph=True,
    export_animations=True,export_animation_mode='ACTIVE_ACTIONS',export_frame_range=True,
    export_nla_strips_merged_animation_name='Lia_CarryIdle',export_force_sampling=True,
    export_anim_slide_to_zero=True,export_optimize_animation_size=True)
