"""Bake one continuous start, walk and halt with forward root motion."""
from pathlib import Path
from math import sin,cos,sqrt,pi,tau,radians
from mathutils import Vector,Quaternion
import bpy,hashlib,ast
out=Path(__file__).resolve().parent
fps=60
end=450
def load(folder,sha):
    src=out.parent/folder/('Lia-'+folder+'.blend')
    assert hashlib.sha256(src.read_bytes()).hexdigest()==sha
    bpy.ops.wm.open_mainfile(filepath=str(src))
    return bpy.context.scene,bpy.context.scene.objects['Lia_Rig']
def sample(i):
    sc.frame_set(1+int(i),subframe=i-int(i))
    return ({b.name:b.rotation_quaternion.copy() for b in rig.pose.bones},
            rig.pose.bones['Hips'].location.copy(),rig.pose.bones['Chest'].scale.copy(),
            sc.objects['Expression'].data.shape_keys.key_blocks['Blink'].value)
sc,rig=load('idle','88caf6f6ec7a136dbb7b8b5a5bbcaf03e05d07233db64543125b686353f52cfb')
# Take the two sides of the same resting pose so the demonstration repeats.
idle=[sample(((i+39-(end if i>=210 else 0))%720)/2) for i in range(end+1)]
sc,rig=load('walk','bda6f0580e75e5772c09a771affff90ee8610c5a37b1147e16de73eeb57bd972')
walk=[sample(i) for i in range(66)]
bones=rig.pose.bones
bpy.context.preferences.filepaths.save_version=0
rig.animation_data_clear()
for k in bpy.data.shape_keys:k.animation_data_clear()
for a in list(bpy.data.actions):bpy.data.actions.remove(a)
fold=sc.objects['Twill'].data.shape_keys.key_blocks['StrideEase']
blink=sc.objects['Expression'].data.shape_keys.key_blocks['Blink']
sc.frame_start=1
sc.frame_end=end+1
sc.render.fps=fps
# Reuse the exact sole profile and model axes of the approved walk, without
# executing its scene setup or changing the original assets.
src=ast.parse((out.parent/'walk'/'walk.py').read_text(encoding='utf-8-sig'))
src.body=[n for n in src.body if isinstance(n,ast.FunctionDef) and n.name in
          ('bl','ease','orient','local','rest','rocker','path')]
exec(compile(src,'walk.py','exec'))
bases={b.name:b.bone.matrix_local.to_quaternion() for b in bones}
sides=[(1,'_L'),(-1,'_R')]
roll={S:rocker(S,s) for s,S in sides}
stride=1.23
speed=stride/1.1
# Distance follows the velocity of the planted stride. Both ends are stationary.
def distance(t):
    knots=[(1.22,0,0),(2,.242,.86),(2.55,.8028,speed),
           (4.75,3.2628,speed),(5.30,3.815,.79),(6.15,4.10,0)]
    if t<=knots[0][0]:return 0
    for (a,x,v),(b,y,w) in zip(knots,knots[1:]):
        if t<=b:
            q=(t-a)/(b-a)
            return x+(y-x)*q*q*(3-2*q)+(b-a)*q*(1-q)*((1-q)*v-q*w)
    return 4.1
def step(a,b,t):return ease((t-a)/(b-a))
def arc(q):return sin(pi*min(1,max(0,q)))**2
def planted(S,s,x,z,pitch,lift):
    return roll[S](pitch)+bl(s*x,lift,z),orient(pitch),orient(-max(0,pitch)*.34)
def feet(i,s,S,z):
    t=i/fps
    ankle=rest('Foot'+S)
    wide=abs(ankle.x)
    start=-ankle.y
    final=start+4.10
    if s==1 and i<120:
        # First swing starts at rest. Float the toe, then present the heel.
        q=(t-1.435)/.565
        a=step(0,1,q)
        pitch=9*step(1.34,1.57,t)-24*step(1.56,1.956,t)
        return planted(S,s,wide+(.09-wide)*a,start+.48*a-z,pitch,.051*arc(q))
    if s==-1 and i<153:
        q=max(0,(t-2.0814)/.4686)
        a=q*q*(3-2*q)+.025*arc(q)
        pitch=36*step(1.895,2.203,t)-51*step(2.156,2.51,t)
        return planted(S,s,wide+(.09-wide)*a+.011*arc(q),start+1.095*a-z,pitch,.054*arc(q))
    if s==1 and i>=318:
        return planted(S,s,wide,final-z,-15*(1-step(5.30,5.4276,t)),0)
    if s==-1 and i>=318:
        q=(t-5.3814)/.577
        a=step(0,1,q)
        # The trailing foot returns beside the lead heel, without a second stride.
        pitch=44*step(5.146,5.531,t)-49*step(5.43,5.868,t)+5*step(5.90,6.04,t)
        return planted(S,s,.09+(wide-.09)*a+.009*arc(q),start+3.555+.545*a-z,pitch,.042*arc(q))
    p=((i-120+(33 if s<0 else 0))%66)/66
    goal,foot,toe=path(p,s,S)
    # Preserve the world-space support anchor through both velocity ramps.
    goal+=bl(0,0,.1878+(t-2)*speed-z)
    if s==1 and i>=252:
        q=max(0,(p-.574)/.426)
        a=q*q*(3-2*q)+.025*arc(q)
        goal+=bl((wide-.09)*a,0,-.07*a)
    return goal,foot,toe

def solve(S,s,goal,foot,toe,delta,hiprot,weight):
    a,b,c='Thigh'+S,'Shin'+S,'Foot'+S
    hip,knee,ankle=map(rest,(a,b,c))
    top=rest('Hips')+hiprot@(hip-rest('Hips'))+delta
    u,v=knee-hip,ankle-knee
    line=goal-top
    d=line.length
    assert d<u.length+v.length,(i,S,d,u.length+v.length)
    axis=line.normalized()
    pole=bl(s*(.45-.285*weight),0,1)
    bend=(pole-axis*axis.dot(pole)).normalized()
    x=(d*d+u.length_squared-v.length_squared)/(2*d)
    mid=top+axis*x+bend*sqrt(max(0,u.length_squared-x*x))
    thigh=u.rotation_difference(mid-top)
    shin=v.rotation_difference(goal-mid)
    local(a,hiprot.inverted()@thigh)
    local(b,thigh.inverted()@shin)
    local(c,shin.inverted()@foot)
    local('Toe'+S,toe)

def absolute(name):
    q=bases[name]
    return q@bones[name].rotation_quaternion@q.inverted()
def bake(i):
    t=i/fps
    j=(i-120)%66
    r,h,scale,eye=idle[i]
    w,g,_,_=walk[j]
    # Settle the wrists after the shoulders and let the head lead the start.
    drive=step(1.38,2.10,t)*(1-step(5.31,6.055,t))
    arm=step(1.44,2.08,t)*(1-step(5.22,6.04,t))
    z=distance(t)
    bones['Root'].location=bases['Root'].inverted()@bl(0,0,z)
    for b in bones:
        k=b.name
        amount=arm if k.endswith(('_L','_R')) else drive
        b.rotation_quaternion=r[k].slerp(w[k],amount)
    bones['Chest'].scale=scale.lerp(Vector((1,1,1)),drive)
    lean=arc((t-1.04)/1.16)
    brake=arc((t-4.91)/.94)
    settle=arc((t-5.81)/.65)
    local('Spine',orient(4.2*lean-2.8*brake+1.38*settle)@absolute('Spine'))
    local('Head',orient(-2.9*lean+1.6*brake-.71*settle)@absolute('Head'))
    for s,S in sides:
        local('UpperArm'+S,orient(s*(3.2*settle-2.45*arc((t-6.10)/.54)+6.0*arc((t-1.37)/.63)))@absolute('UpperArm'+S))
    shift=-.048*arc((t-1.02)/.98)+.052*arc((t-5.16)/1.17)
    down=.009*arc((t-1.095)/.72)+.012*arc((t-5.32)/.93)
    delta=bases['Hips']@h.lerp(g,drive)+bl(shift,-down,.009*settle)
    rot=absolute('Hips')
    targets=[feet(i,s,S,z) for s,S in sides]
    # Limit leg extension by lowering the pelvis as both feet take the load.
    for (s,S),(goal,_,_) in zip(sides,targets):
        hip,knee,ankle=map(rest,['Thigh'+S,'Shin'+S,'Foot'+S])
        offset=rest('Hips')+rot@(hip-rest('Hips'))+delta-goal
        length=(knee-hip).length+(ankle-knee).length-.0006
        delta.z-=max(0,offset.z-sqrt(length*length-offset.x**2-offset.y**2))
    bones['Hips'].location=bases['Hips'].inverted()@delta
    for (s,S),target in zip(sides,targets):solve(S,s,*target,delta,rot,drive)
    fold.value=(.66+.34*sin(tau*j/66)**2)*step(1.30,1.92,t)*(1-step(5.57,6.075,t))
    # Keep the complete eyelid stroke when the body is still decelerating.
    blink.value=eye if t<1.76 or t>5.31 else 0
    for k in (fold,blink):k.keyframe_insert('value',frame=i+1)
    for b in bones:
        if b.name!='Root':b.keyframe_insert('rotation_quaternion',frame=i+1,group=b.name)
    for k in ['Root','Hips']:bones[k].keyframe_insert('location',frame=i+1,group=k)
    bones['Chest'].keyframe_insert('scale',frame=i+1,group='Chest')
for i in range(end+1):bake(i)
rig.animation_data.action.name='Lia_StartWalkStop'
for a in bpy.data.actions:
    for layer in a.layers:
        for strip in layer.strips:
            for c in strip.channelbags:
                for f in c.fcurves:
                    for k in f.keyframe_points:k.interpolation='LINEAR'
rig['travelMeters']=4.1
rig['walkLoopStart']=2.55
rig['walkLoopEnd']=3.65
for name,frame in [('Rest',0),('Shift',63),('First heel',120),('Walk in',153),('Walk out',219),('Brake',285),('Last heel',318),('Close',358),('Restored',399)]:
    sc.timeline_markers.new(name,frame=frame+1)
sc.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Lia-transition.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(out/'Lia-transition.glb'),export_format='GLB',
    export_extras=True,export_vertex_color='ACTIVE',export_yup=True,export_skins=True,export_morph=True,
    export_animations=True,export_animation_mode='ACTIVE_ACTIONS',export_frame_range=True,
    export_nla_strips_merged_animation_name='Lia_StartWalkStop',
    export_force_sampling=True,export_anim_slide_to_zero=True,export_optimize_animation_size=True)
