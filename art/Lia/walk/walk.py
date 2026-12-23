"""Bake Lia's in-place walk. Model-space vectors here use glTF Y up, +Z forward."""
import bpy, hashlib
from pathlib import Path
from math import sin,cos,sqrt,pi,tau,radians
from mathutils import Vector,Quaternion
out=Path(__file__).resolve().parent
source=out.parent/'idle'/'Lia-idle.blend'
assert hashlib.sha256(source.read_bytes()).hexdigest()=='88caf6f6ec7a136dbb7b8b5a5bbcaf03e05d07233db64543125b686353f52cfb'
bpy.ops.wm.open_mainfile(filepath=str(source))
bpy.context.preferences.filepaths.save_version=0
sc=bpy.context.scene
rig=sc.objects['Lia_Rig']
bones=rig.pose.bones
rig.animation_data_clear()
keys=sc.objects['Expression'].data.shape_keys
keys.animation_data_clear()
keys.key_blocks['Blink'].value=0
for act in list(bpy.data.actions):bpy.data.actions.remove(act)
for b in bones:b.matrix_basis.identity()
frames=66
stride=1.23
sc.render.fps=60
sc.frame_start=1
sc.frame_end=frames+1
def bl(x,y,z):return Vector((x,-z,y))
def ease(t):
    t=max(0,min(1,t))
    return t*t*t*(10+t*(-15+6*t))
def orient(pitch=0,yaw=0,roll=0):
    return Quaternion(bl(0,1,0),radians(yaw))@Quaternion(bl(0,0,1),radians(roll))@Quaternion(bl(1,0,0),radians(pitch))
bases={b.name:b.bone.matrix_local.to_quaternion() for b in bones}
def local(key,q):
    basis=bases[key]
    bones[key].rotation_quaternion=basis.inverted()@q@basis
def rest(key):return bones[key].bone.head_local.copy()

# Integrate the rolling contact over the actual curved welt and heel. At each
# small increment keep the current supporting vertex still on the ground.
def rocker(S,s):
    ankle,ball=rest('Foot'+S),rest('Toe'+S)
    boot=sc.objects['Saddle']
    toe=boot.vertex_groups['Toe'+S].index
    pts=[(v.co-ankle,next((g.weight for g in v.groups if g.group==toe),0))
        for v in boot.data.vertices if v.co.z<.045 and v.co.x*s>0]
    def rotated(a):
        foot=orient(a)
        flex=orient(-max(0,a)*.34)
        return [foot@(v+w*(flex@(v+ankle-ball)-(v+ankle-ball))) for v,w in pts]
    table={}
    for direction in (1,-1):
        prev=rotated(0);z=0
        for i in range(0,181):
            angle=direction*i*.25
            cur=rotated(angle)
            j=min(range(len(cur)),key=lambda n:cur[n].z+prev[n].z)
            z+=cur[j].y-prev[j].y
            table[direction*i]=bl(0,-min(v.z for v in cur),z)
            prev=cur
    def lookup(a):
        i=int(a*4//1)
        return table[i].lerp(table[i+1],a*4-i)
    return lookup
sides=[(1,'_L'),(-1,'_R')]
roll={S:rocker(S,s) for s,S in sides}

def path(p,s,S):
    # Heel, flat support, forefoot, toe-off, recovery and terminal swing.
    pitch=-15*(1-ease(p/.116))+44*ease((p-.36)/.35)-59*ease((p-.62)/.34)
    swing=max(0,min(1,(p-.574)/.426))
    clearance=sin(pi*swing)**2*(.056+.013*cos(tau*(swing-.20)))
    travel=swing*swing*(3-2*swing)+.025*sin(pi*swing)**2
    pos=roll[S](pitch)
    pos+=bl(s*(.090+.014*sin(pi*swing)**2),clearance,.294+stride*(travel-p))
    return pos,orient(pitch),orient(-max(0,pitch)*.34)

def leg(p,s,S,pelvis,delta):
    a,b,c=['Thigh'+S,'Shin'+S,'Foot'+S]
    hip,knee,ankle=map(rest,(a,b,c))
    origin=rest('Hips')
    root=origin+pelvis@(hip-origin)+delta
    upper=knee-hip;lower=ankle-knee
    goal,foot,toe=path(p,s,S)
    target=goal-root
    d=target.length
    assert d<upper.length+lower.length,(p,d,d-upper.length-lower.length)
    axis=target.normalized()
    centre=(d*d+upper.length_squared-lower.length_squared)/(2*d)
    pole=bl(s*.165,0,1)
    side=(pole-axis*axis.dot(pole)).normalized()
    bend=root+centre*axis+sqrt(max(0,upper.length_squared-centre**2))*side
    thigh=upper.rotation_difference(bend-root)
    shin=lower.rotation_difference(goal-bend)
    local(a,pelvis.inverted()@thigh)
    local(b,thigh.inverted()@shin)
    local(c,shin.inverted()@foot)
    local('Toe'+S,toe)

# The wide culottes fold inward when both legs pass each other. Keep the
# outside silhouette and the stitching, taking up fabric at the inner seam.
cloth=sc.objects['Twill']
cloth.shape_key_add(name='Basis')
fold=cloth.shape_key_add(name='StrideEase')
for v in cloth.data.vertices:
    if 'stockings' not in cloth.vertex_groups[v.groups[0].group].name:continue
    x,h=v.co.x,v.co.z
    taper=1-ease((abs(x)-.005)/.093)
    amount=(.014+.022*ease((.79-h)/.31))*ease((1.022-h)/.155)
    fold.data[v.index].co.x+=(1 if x>0 else -1)*amount*taper

# Swing the pouch forward on the belt so the right sleeve has room to pass.
for name in ['Saddle','gold']:
    leather=sc.objects[name]
    leather.shape_key_add(name='Basis')
    tuck=leather.shape_key_add(name='ForwardCarry')
    for v in leather.data.vertices:
        part=leather.vertex_groups[v.groups[0].group].name
        if not ('pouch' in part or 'keys' in part):continue
        tuck.data[v.index].co=orient(0,20)@v.co
    tuck.value=1

def pose(t):
    u=tau*t
    weight=sin(u-.23)
    twist=cos(u-.08)
    rise=-cos(2*u-.55)
    delta=bl(.026*weight,-.023+.017*rise,-.005*sin(2*u-.3))
    pelvis=orient(1.1+.58*sin(2*u),-5.8*twist,2.7*weight)
    bones['Hips'].location=bases['Hips'].inverted()@delta
    local('Hips',pelvis)
    local('Spine',orient(1.05-.38*sin(2*u-.32),5.4*cos(u-.16),-2.1*weight))
    local('Chest',orient(-.48+.45*cos(2*u-.2),5.65*cos(u-.26),-1.87*sin(u-.49)))
    local('Neck',orient(-.86-.39*sin(2*u-.38),-2.2*cos(u-.26),.45*weight))
    local('Head',orient(.31+.40*sin(2*u-.87),-2.21*cos(u-.57),.52*sin(u-.74)))
    for s,S in sides:
        leg((t+(0 if s==1 else .5))%1,s,S,pelvis,delta)
        swing=s*cos(u-.20)
        local('Clavicle'+S,orient(0,1.7*cos(u-.24),s*.66*sin(2*u-.22) + (-2.4 if s<0 else 0)))
        local('UpperArm'+S,orient(5.15+14*swing,-s*2.9,-s*(3.15+.94*sin(2*u))+.74*weight - (4.4-1.1*swing if s<0 else 0)))
        local('Forearm'+S,orient(-11.4+4.6*s*cos(u-.78),s*1.55,-s*1.3))
        local('Hand'+S,orient(2.4+3.2*s*cos(u-1.18),s*2.5,s*1.2+.8*weight))
        for j,name in enumerate(['Index','Middle','Ring','Pinky']):
            curl=.11+.024*j+.042*s*cos(u-1.21-j*.1)
            for k,angle in enumerate([39,53,22]):
                local(name+str(k+1)+S,Quaternion(bl(.724,0,-.69*s).normalized(),radians(angle*curl)))
        for j,angle in enumerate([12,14,12]):
            axis=bl(.2,0,-.98*s) if not j else bl(.84,0,.54*s)
            local('Thumb'+str(j+1)+S,Quaternion(axis.normalized(),radians(angle*(.17+.03*swing))))
for i in range(frames+1):
    pose(i/frames%1)
    fold.value=.66+.34*sin(tau*i/frames)**2
    fold.keyframe_insert('value',frame=i+1)
    for b in bones:
        if b.name!='Root':b.keyframe_insert('rotation_quaternion',frame=i+1,group=b.name)
    bones['Hips'].keyframe_insert('location',frame=i+1,group='Hips')
rig.animation_data.action.name='Lia_Walk'
for layer in rig.animation_data.action.layers:
    for strip in layer.strips:
        for channel in strip.channelbags:
            for fc in channel.fcurves:
                for key in fc.keyframe_points:key.interpolation='LINEAR'
rig['strideMeters']=stride
rig['stanceFraction']=.574
sc.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Lia-walk.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(out/'Lia-walk.glb'),export_format='GLB',
    export_extras=True,export_vertex_color='ACTIVE',export_yup=True,export_skins=True,export_morph=True,
    export_animations=True,export_animation_mode='ACTIVE_ACTIONS',export_frame_range=True,
    export_nla_strips_merged_animation_name='Lia_Walk',
    export_force_sampling=True,export_anim_slide_to_zero=True,export_optimize_animation_size=True)
