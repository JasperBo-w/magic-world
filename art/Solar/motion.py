"""Editable Nocturne joint animation. Bake game-local rotations at 60 Hz."""
import bpy, json, math
from pathlib import Path
from mathutils import Quaternion, Vector
root=Path(__file__).resolve().parents[2]
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
sc.render.fps=60
sc.frame_start=1
sc.frame_end=150
def load(file):
 bpy.ops.import_scene.gltf(filepath=str(root/'public/people'/file))
load('nocturne.glb')
def joint(name,parent,pos):
 o=bpy.data.objects.new(name,None)
 sc.collection.objects.link(o)
 o.empty_display_size=.08
 o.parent=parent
 o.location=pos
 o.rotation_mode='QUATERNION'
 return o
# Work in the same y-up local coordinates as the exported character.
base=joint('Root',None,(0,0,0))
base.rotation_quaternion=Quaternion((1,0,0),math.pi/2)
torso=joint('Torso',base,(0,0,0))
head=joint('Head',torso,(0,1.79,0))
nodes=[torso,head]
for side,d in [('R',1),('L',-1)]:
 upper=joint('Upper'+side,torso,(d*.345,1.47,0))
 lower=joint('Lower'+side,upper,(0,-.395,0))
 thigh=joint('Thigh'+side,torso,(d*.135,.96,0))
 shin=joint('Shin'+side,thigh,(0,-.405,0))
 foot=joint('Foot'+side,shin,(0,-.405,0))
 tail=joint('Tail'+side,torso,(d*.145,.98,.14))
 nodes.extend([upper,lower,thigh,shin,foot,tail])
for o in nodes:
 part=bpy.data.objects.get('Part'+o.name)
 if part:
  part.parent=o
  part.location=(0,0,0)
  part.rotation_mode='XYZ'
  part.rotation_euler=(-math.pi/2,0,0)
wrist=joint('Wrist',bpy.data.objects['LowerR'],(0,-.335,0))
nodes.append(wrist)
load('solar.glb')
for o in list(bpy.context.selected_objects):
 if not o.parent:
  o.scale=(.84,.84,.84)
  o.parent=wrist
  o.location=(0,-.127,-.047)
  o.rotation_mode='QUATERNION'
  o.rotation_quaternion=Quaternion((0,0,1),-math.pi/2) @ Quaternion((1,0,0),-math.pi/2)
scabbard=bpy.data.objects['Saya']
scabbard.parent=bpy.data.objects['LowerL']
scabbard.rotation_mode='QUATERNION'
def q(x=0,y=0,z=0):
 return Quaternion((0,1,0),y) @ Quaternion((1,0,0),x) @ Quaternion((0,0,1),z)
# Frame, torso yaw, shoulder pitch/yaw/abduction, elbow, forearm roll,
# wrist flex, free arm pitch/abduction/elbow and knee compression.
keys=[
 (1,0,.04,0,.24,.69,.68,.14,.08,-.21,.33,.06),
 (11,-.13,.12,.45,.14,1.17,1.13,.09,.39,-.22,.85,.15),
 (24,-.38,.45,-.02,.52,1.48,1.25,-.12,.68,-.31,.67,.26),
 (30,-.48,.54,-.13,.65,1.41,1.11,-.12,.77,-.32,.56,.32),
 (34,-.36,.87,.12,.6,1.24,1.32,-.11,.58,-.47,.54,.35),
 (38,.16,1.26,.06,.22,.58,2.07,.17,.12,-.7,.58,.39),
 (42,.54,1.05,.38,-.24,.36,2.84,.22,-.31,-.58,.39,.44),
 (50,.64,.83,.46,-.33,.45,3.18,.14,-.43,-.46,.27,.38),
 (70,.46,.72,.34,-.24,.56,2.98,.1,-.27,-.42,.35,.29),
 (96,.27,.62,.27,-.13,.69,2.68,.06,.05,-.32,.48,.24),
 (117,.04,.39,.11,.2,1.04,1.67,.04,.31,-.22,.83,.14),
 (134,-.12,.12,-.12,.38,.81,.91,.12,.15,-.29,.44,.1)]
keys.append((150,*keys[0][1:]))
previous={}
for f,y,a,b,c,e,r,w,l,m,n,k in keys:
 torso.rotation_quaternion=q(0,y)
 head.rotation_quaternion=q(.12*k,-y*.84)
 torso.location.y=-.81*(1-math.cos(k))
 torso.keyframe_insert('location',frame=f)
 wrist.rotation_quaternion=q(w,r)
 for side,d in [('R',1),('L',-1)]:
  def setrot(part,value):bpy.data.objects[part+side].rotation_quaternion=value
  setrot('Upper',q(a,b,c) if d==1 else q(l,0,m))
  setrot('Lower',q(e if d==1 else n))
  setrot('Thigh',q(k,-y,d*.39*k))
  setrot('Shin',q(-2*k))
  setrot('Foot',q(k,0,-d*.39*k))
 for o in nodes:
  v=o.rotation_quaternion.copy()
  if o.name in previous and previous[o.name].dot(v)<0:v.negate()
  previous[o.name]=v
  o.rotation_quaternion=v
  o.keyframe_insert('rotation_quaternion',frame=f)
for f,name in [(1,'Ready'),(11,'Draw'),(30,'Hold'),(38,'Cut'),(50,'Follow'),(96,'Recover'),(134,'Seal')]:
 sc.timeline_markers.new(name,frame=f)
frames=[]
for f in range(1,151):
 sc.frame_set(f)
 row={}
 for o in nodes:
  if o.name.startswith('Tail'):continue
  v=o.rotation_quaternion.normalized()
  row[o.name]=[round(x,6) for x in (v.x,v.y,v.z,v.w)]
 row['drop']=round(torso.location.y,6)
 frames.append(row)
(root/'src/solar-motion.json').write_text(json.dumps(frames,separators=(',',':')))
exec((root/'art/Solar/draw.py').read_text())
sc.frame_set(30)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(root/'art/Solar/Motion.blend'))
