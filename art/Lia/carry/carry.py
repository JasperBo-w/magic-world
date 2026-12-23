"""Lia with her atlas. All prop-space coordinates below are in mm."""
from pathlib import Path
from math import *
from mathutils import Vector as V,Matrix,Quaternion
from mathutils.bvhtree import BVHTree
import bpy,hashlib,ast,json
out=Path(__file__).resolve().parent
source=out.parent/'idle'/'Lia-idle.blend'
assert hashlib.sha256(source.read_bytes()).hexdigest()=='88caf6f6ec7a136dbb7b8b5a5bbcaf03e05d07233db64543125b686353f52cfb'
bpy.ops.wm.open_mainfile(filepath=str(source))
bpy.context.preferences.filepaths.save_version=0
sc=bpy.context.scene
rig=sc.objects['Lia_Rig']
bones=rig.pose.bones
sc.frame_set(53)
rig.animation_data_clear()
sc.objects['Expression'].data.shape_keys.animation_data_clear()
for a in list(bpy.data.actions):bpy.data.actions.remove(a)
sc.frame_start=sc.frame_end=1
def bl(x,y,z):return V((x,-z,y))
def xyz(v):return (v.x,v.z,-v.y)
def rot(axis,a):return Quaternion(bl(*axis).normalized(),radians(a))
def orient(p=0,y=0,r=0):return rot((0,1,0),y)@rot((0,0,1),r)@rot((1,0,0),p)
def rest(k):return bones[k].bone.head_local.copy()
basis={b.name:b.bone.matrix_local.to_quaternion() for b in bones}
def local(k,q):bones[k].rotation_quaternion=basis[k].inverted()@q@basis[k]
def absolute(k,q):
    p=bones[k].parent
    par=p.matrix.to_quaternion()@basis[p.name].inverted()
    local(k,par.inverted()@q)
def basisFrame(f,n):
    f=f.normalized();u=f.cross(n).normalized()
    return Matrix((u,f,u.cross(f))).transposed().to_quaternion()
exec(compile((out/'book.py').read_text(encoding='utf-8-sig'),'book.py','exec'))
atlas=bpy.data.objects.new('Atlas',None);sc.collection.objects.link(atlas)
atlas.rotation_mode='QUATERNION'
atlas.rotation_quaternion=orient(1.2,1,-6)
atlas.location=bl(.005,1.202,.176)
for obj in parts:obj.parent=atlas
for k,b in bones.items():
    if k.startswith(('UpperArm','Forearm','Hand','Thumb','Index','Middle','Ring','Pinky','Clavicle')):b.rotation_quaternion=Quaternion()
bones['Chest'].scale=(1,1,1)
local('Spine',orient(-1.4,-2.5,-.8))
local('Chest',orient(1,1.2,1.15))
local('Neck',orient(1.1,2,-.6))
local('Head',orient(2.7,4,-3))
bpy.context.view_layer.update()
def point(x,y,z):return atlas.matrix_world@(bl(x,y,z)*.001)
def hand(s,S,wrist,forward,normal,pole,twist):
    a,b,c=['UpperArm'+S,'Forearm'+S,'Hand'+S]
    shoulder=bones[a].head.copy()
    u=rest(b)-rest(a);v=rest(c)-rest(b)
    line=point(*wrist)-shoulder;d=line.length
    assert d<u.length+v.length,(S,d,u.length+v.length)
    axis=line.normalized()
    dist=(d*d+u.length_squared-v.length_squared)/(2*d)
    bend=bl(*pole)
    bend=(bend-axis*axis.dot(bend)).normalized()
    elbow=shoulder+dist*axis+bend*sqrt(u.length_squared-dist*dist)
    upper=u.rotation_difference(elbow-shoulder)
    lower=point(*wrist)-elbow
    fore=v.rotation_difference(lower)
    ref=basisFrame(bl(.235*s,-1,.056),bl(.69*s,0,.724))
    target=atlas.rotation_quaternion@basisFrame(bl(*forward),bl(*normal))@ref.inverted()
    # Share pronation with the forearm, keeping the wrist inside its cuff.
    q=target@fore.inverted()
    if q.w<0:q.negate()
    roll=2*atan2(V((q.x,q.y,q.z)).dot(lower.normalized()),q.w)
    fore=Quaternion(lower.normalized(),roll*twist)@fore
    absolute(a,upper)
    local(b,upper.inverted()@fore)
    local(c,fore.inverted()@target)
    print('ARM',S,'elbow',list(map(lambda x:round(x,3),xyz(elbow))),'roll',round(degrees(roll)), 'wrist',round(degrees(2*acos(min(1,abs((fore.inverted()@target).w))))))
    for j,name in enumerate(['Index','Middle','Ring','Pinky']):
        for n,x in enumerate([0,-5,-2]):
            local(name+str(n+1)+S,rot((.724,0,-.69*s),x))
hand(1,'_L',(130,-152.25,-9.5),(-1,-.037,.082),(0,-1,.011),(1,-.65,-.32),.75)
hand(-1,'_R',(-140,-83,36.2),(1,.095,.057),(0,0,1),(-1,-.80,-.29),.82)
bpy.context.view_layer.update()
exec(compile((out/'fit.py').read_text(),'fit.py','exec'))
exec(compile((out/'check.py').read_text(encoding='utf-8-sig'),'check.py','exec'))
for screen in bpy.data.screens:
    for ar in screen.areas:
        if ar.type=='VIEW_3D':
            ar.spaces.active.overlay.show_overlays=False
            ar.spaces.active.region_3d.view_location=bl(0,.86,0)
            ar.spaces.active.region_3d.view_distance=2.42
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Lia-carry.blend'),compress=True)
def export(name,selection):
    bpy.ops.object.select_all(action='DESELECT')
    for ob in selection:ob.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(out/name),export_format='GLB',
        use_selection=True,export_vertex_color='ACTIVE',export_yup=True,export_skins=True,export_morph=True,
        export_rest_position_armature=False,export_animations=False)
export('Lia-carry.glb',list(sc.objects))
atlas.location=(0,0,0);atlas.rotation_quaternion=Quaternion()
export('Atlas.glb',[atlas,*parts])
report=json.loads((out/'geometry.json').read_text())
for key,name in [('glb','Lia-carry.glb'),('atlas','Atlas.glb')]:report[key]=hashlib.sha256((out/name).read_bytes()).hexdigest()
(out/'geometry.json').write_text(json.dumps(report,indent=2))
