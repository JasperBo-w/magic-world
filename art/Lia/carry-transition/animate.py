"""Bake a single root-motion trip with a two-handed grip on the atlas."""
from pathlib import Path
from math import sin, pi, sqrt, radians
from mathutils import Quaternion, Vector, Matrix
import ast, bpy, hashlib

out = Path(__file__).resolve().parent
def load(folder, digest):
    src = out.parent / folder / ('Lia-' + folder + '.blend')
    assert hashlib.sha256(src.read_bytes()).hexdigest() == digest
    bpy.ops.wm.open_mainfile(filepath=str(src))
    scene = bpy.context.scene
    return scene, scene.objects['Lia_Rig'].pose.bones

def functions(path, names):
    tree = ast.parse((out.parent / path).read_text(encoding='utf-8-sig'))
    tree.body = [n for n in tree.body if isinstance(n, ast.FunctionDef) and n.name in names]
    exec(compile(tree, path, 'exec'), globals())

X,Y,Z = (1,0,0),(0,1,0),(0,0,1)
functions('idle/idle.py', {'bl','rot','orient','local','ease'})
functions('carry-walk/animate.py', {'solve_arm'})
sc,bones = load('transition','8a9f5dceb26d10df67d4287904c468a562c23b0df539746583c52326773339c7')
route = []
for i in range(451):
    sc.frame_set(i+1)
    route.append(({b.name:b.rotation_quaternion.copy() for b in bones
                   if b.name.startswith(('Hips','Thigh','Shin','Foot','Toe'))},
                  bones['Root'].location.copy(), bones['Hips'].location.copy(),
                  sc.objects['Twill'].data.shape_keys.key_blocks['StrideEase'].value,
                  sc.objects['Expression'].data.shape_keys.key_blocks['Blink'].value))

# Sample in chest space so that leaning into a step never pulls the atlas through the shirt.
def carry(frame):
    sc.frame_set(1+int(frame), subframe=frame-int(frame))
    relative = bones['Chest'].matrix.inverted() @ sc.objects['Atlas'].matrix_world
    return ({k:bones[k].rotation_quaternion.copy() for k in
             ('Spine','Chest','Neck','Head','Clavicle_L','Clavicle_R')}, relative)

sc,bones = load('carry-idle','da323ca4cb023171bdab9fd333a9f8e2773177c93132b3a98e152eae55cb4637')
idle = [carry(((i+30-(450 if i>=210 else 0))%720)/2) for i in range(451)]
sc,bones = load('carry-walk','b3bd91d3059499de21d1d768f24597ae506770d3575d68cbc7d4ad33d69ea867')
walk = [carry(j) for j in range(66)]
fold_points = [v.co.copy() for v in sc.objects['Twill'].data.shape_keys.key_blocks['StrideEase'].data]
sc,bones = load('carry','d368c7f9835835b1df3b42896b1f2e8d9d89a22f79f11c29b7c2d71fa5921d9c')
bpy.context.preferences.filepaths.save_version = 0
sc.frame_start,sc.frame_end,sc.render.fps = 1,451,60
rig,atlas,cloth = [sc.objects[k] for k in ('Lia_Rig','Atlas','Twill')]
bases = {b.name:b.bone.matrix_local.to_quaternion() for b in bones}
base = {b.name:b.matrix.copy() for b in bones}
book = atlas.matrix_world.copy()
blink = sc.objects['Expression'].data.shape_keys.key_blocks['Blink']
cloth.shape_key_add(name='Basis')
fold = cloth.shape_key_add(name='StrideEase')
assert len(fold_points)==len(fold.data)
for v,co in zip(fold.data,fold_points): v.co=co

def pulse(a,b):
    return sin(pi*(t-a)/(b-a))**2 if a<t<b else 0
def pitch(k,angle):
    basis=bases[k]
    bones[k].rotation_quaternion = basis.inverted() @ orient(angle) @ basis @ bones[k].rotation_quaternion

prev = {}
for i,(legs,root,hips,crease,eye) in enumerate(route):
    t=i/60
    for name,q in legs.items(): bones[name].rotation_quaternion=q
    bones['Root'].location=root
    bones['Hips'].location=hips
    fold.value,blink.value=crease,eye
    for key in (fold,blink): key.keyframe_insert('value',frame=i+1)
    still,resting=idle[i]
    gait,moving=walk[(i-120)%66]
    drive=ease((t-1.30)/.84)*(1-ease((t-5.29)/.85))
    for k,q in still.items(): bones[k].rotation_quaternion=q.slerp(gait[k],drive)
    lean,brake,settle=pulse(1.03,2.20),pulse(4.91,5.88),pulse(5.81,6.56)
    pitch('Spine',3.45*lean-2.35*brake+1.15*settle)
    pitch('Head',-2.55*lean+1.52*brake-.8*settle)
    bpy.context.view_layer.update()
    chest=bones['Chest'].matrix
    body=(chest @ base['Chest'].inverted()).to_quaternion()
    # Draw the load in before moving. On braking let it travel slightly
    # farther than the torso, then absorb its weight through bent elbows.
    tuck,coast,sink=pulse(1.01,1.97),pulse(5.05,6.04),pulse(5.91,6.63)
    target=chest @ resting.lerp(moving,drive)
    target.translation += body @ bl(0,.009*tuck+.003*coast-.005*sink,.002*tuck+.008*coast)
    target = target @ orient(-1.3*tuck+1.65*coast-.72*sink).to_matrix().to_4x4()
    atlas.location=target.translation
    atlas.rotation_quaternion=target.to_quaternion()
    for side in ('_L','_R'): solve_arm(side,target@book.inverted(),body)
    for ob in [*bones,atlas]:
        if ob.name.startswith(('Root','Thumb','Index','Middle','Ring','Pinky')): continue
        q=ob.rotation_quaternion
        if ob.name in prev and prev[ob.name].dot(q)<0: q.negate()
        prev[ob.name]=q.copy()
        ob.keyframe_insert('rotation_quaternion',frame=i+1,group=ob.name)
    for ob in (bones['Root'],bones['Hips'],atlas): ob.keyframe_insert('location',frame=i+1,group=ob.name)

clip='Lia_CarryStartWalkStop'
rig.animation_data.action.name=clip
atlas.animation_data.action.name='Atlas_StartWalkStop'
rig['travelMeters'],rig['strideMeters']=4.10,1.23
rig['walkLoopStart'],rig['walkLoopEnd']=2.55,3.65
for action in bpy.data.actions:
    for layer in action.layers:
        for strip in layer.strips:
            for channel in strip.channelbags:
                for curve in channel.fcurves:
                    for key in curve.keyframe_points: key.interpolation='LINEAR'
for name,i in [('Rest',0),('Gather',61),('Left heel',120),('Walk in',153),
               ('Walk out',219),('Brake',285),('Last heel',318),('Close',358),('Settle',399)]:
    sc.timeline_markers.new(name,frame=i+1)
sc.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Lia-carry-transition.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(out/'Lia-carry-transition.glb'),export_format='GLB',
    export_extras=True,export_vertex_color='ACTIVE',export_yup=True,export_skins=True,export_morph=True,
    export_animations=True,export_animation_mode='ACTIVE_ACTIONS',export_frame_range=True,
    export_nla_strips_merged_animation_name=clip,export_force_sampling=True,
    export_anim_slide_to_zero=True,export_optimize_animation_size=True)
