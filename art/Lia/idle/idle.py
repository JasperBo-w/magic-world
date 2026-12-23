"""A planted, asymmetric twelve-second idle. Model-space axes are glTF Y-up."""
from pathlib import Path
from math import sin, cos, sqrt, pi, tau, radians, exp
from mathutils import Vector, Quaternion
from mathutils.bvhtree import BVHTree
import ast,bpy,hashlib,json
out=Path(__file__).resolve().parent
source=out.parent/'rig'/'Lia-rig.blend'
assert hashlib.sha256(source.read_bytes()).hexdigest()=='a48bb009f581b7c177cd03523c80d2e3d0854b39099af087e46cee1eb3818918'
bpy.ops.wm.open_mainfile(filepath=str(source))
bpy.context.preferences.filepaths.save_version=0
sc=bpy.context.scene
rig=sc.objects['Lia_Rig']
bones=rig.pose.bones
fps=30
last=12*fps
sc.render.fps=fps
sc.frame_start=1
sc.frame_end=last+1
def bl(x,y,z):return Vector((x,-z,y))
def xyz(v):return [v.x,v.z,-v.y]
def ease(t):
    t=max(0,min(1,t))
    return t*t*t*(10+t*(-15+6*t))
def hold(t,a,b,c,d):return ease((t-a)/(b-a))*(1-ease((t-c)/(d-c)))
def rot(axis,angle):return Quaternion(bl(*axis).normalized(),radians(angle))
X=(1,0,0);Y=(0,1,0);Z=(0,0,1)
def orient(pitch=0,yaw=0,roll=0):
    return rot(Y,yaw)@rot(Z,roll)@rot(X,pitch)
bases={b.name:b.bone.matrix_local.to_quaternion() for b in bones}
def local(key,q):
    basis=bases[key]
    bones[key].rotation_quaternion=basis.inverted()@q@basis
def move(key,delta):
    bones[key].location=bases[key].inverted()@delta
def legs(s,S,pelvis,delta):
    # Solve a two-link chain against the original ankle. Use the rest knee's
    # plane as pole, keeping the leg length and sole orientation constant.
    a,b,c=['Thigh'+S,'Shin'+S,'Foot'+S]
    hip,knee,ankle=[bones[k].bone.head_local.copy() for k in (a,b,c)]
    origin=bones['Hips'].bone.head_local
    root=origin+pelvis@(hip-origin)+delta
    upper=knee-hip;lower=ankle-knee
    target=ankle-root
    d=target.length
    assert d<upper.length+lower.length,(s,d)
    axis=target.normalized()
    centre=(d*d+upper.length_squared-lower.length_squared)/(2*d)
    pole=bl(.45*s,0,1)
    side=(pole-axis*axis.dot(pole)).normalized()
    bend=root+centre*axis+sqrt(max(0,upper.length_squared-centre**2))*side
    thigh=upper.rotation_difference(bend-root)
    shin=lower.rotation_difference(ankle-bend)
    local(a,pelvis.inverted()@thigh)
    local(b,thigh.inverted()@shin)
    local(c,shin.inverted())
# Use the same sculpted face profile as the original eye patches.
tree=ast.parse((out.parent/'model.py').read_text(encoding='utf-8-sig'))
tree.body=[n for n in tree.body if (isinstance(n,ast.FunctionDef) and n.name in
    ['mix','smooth','ga','profile','section','depth','eyes','ocular']) or
    (isinstance(n,ast.Assign) and getattr(n.targets[0],'id','') in ('prof','outline'))]
exec(compile(tree,'model.py','exec'))
face=sc.objects['Expression']
face.shape_key_add(name='Basis')
blink=face.shape_key_add(name='Blink')
# Identify complete connected eyelash strips. Freckles, brows and lips stay put.
adj=[set() for _ in face.data.vertices]
for edge in face.data.edges:
    a,b=edge.vertices;adj[a].add(b);adj[b].add(a)
remaining=set(range(len(adj)))
while remaining:
    todo=[remaining.pop()];island=set(todo)
    while todo:
        ns=adj[todo.pop()]&remaining
        remaining-=ns;todo.extend(ns);island.update(ns)
    part=face.vertex_groups[face.data.vertices[next(iter(island))].groups[0].group].name
    points=[(abs(face.data.vertices[i].co.x)*100,(face.data.vertices[i].co.z-1.4796)*100) for i in island]
    mean=sum(p[1] for p in points)/len(points)
    if part=='Expression' and (mean<7.55 or mean>10.3):continue
    for i in island:
        co=face.data.vertices[i].co
        x=abs(co.x)*100;z=(co.z-1.4796)*100
        t=max(0,min(1,(x-1.49)/4.08))
        lo,hi=eyes(t)
        line=8.09+.61*t-.68*sin(pi*t)
        if part!='Expression':
            # Tuck the iris, highlights and sclera just behind the closed lash.
            h=line+.025*(z-line)
            d=depth(x,h)-.12
        else:
            upper=mean>8.4
            if mean>9.64:
                h=z-.43*sin(pi*t);d=depth(x,h)+.05
            else:
                h=line+(.68*(z-hi) if upper else .42*(z-lo))
                d=depth(x,h)+(.135 if upper else .056)+.34*(-co.y*100-ocular(x,z))
        blink.data[i].co=bl(co.x,1.4796+h*.01,d*.01)
for b in bones:b.rotation_mode='QUATERNION'
def animate(t):
    u=t*tau/12
    def breath(dt):
        a=u+dt*tau/12
        q=3*a-.74+.14*sin(a+.2)+.12*sin(2*a)
        return (.91+.09*cos(a-.3))*(sin(q)+.145*sin(2*q+.3))
    inhale=breath(0)
    lag=breath(-.17)
    weight=.88*sin(u-.73)+.12*sin(2*u-1.3)
    shift=.023*weight
    delta=bl(shift,-.0048+.001*inhale+.0008*weight**2,.0026*cos(u+.37))
    pelvis=orient(.35*cos(u-.21),-1.76*weight,1.92*weight)
    move('Hips',delta);local('Hips',pelvis)
    glance=hold(t,2.03,2.96,4.08,5.58)
    down=hold(t,7.3,8.39,8.91,10.42)
    yaw=14.7*glance-8.8*down+1.85*sin(2*u+.2)
    nod=-1.7*glance+6.0*down+.74*lag+.72*sin(2*u+.53)
    # The rib cage rises and opens slightly ahead of the shoulders.
    local('Spine',orient(.58-.62*inhale,1.26*weight+.12*yaw,-1.33*weight))
    local('Chest',orient(-.91*lag,.14*yaw+.85*sin(u-.7),-1.95*weight))
    bones['Chest'].scale=(1+.006*inhale,1+.013*inhale,1+.012*inhale)
    local('Neck',orient(.43*nod+.46*lag,.25*yaw,.8*weight))
    local('Head',orient(.57*nod+.54*lag,.49*yaw,1.5*glance-1.32*down+.42*sin(3*u)))
    for s,S in [(1,'_L'),(-1,'_R')]:
        legs(s,S,pelvis,delta)
        local('Clavicle'+S,orient(.13*lag,-s*.49*lag,s*(1.12*lag+.47*sin(u+.41*s))))
        local('UpperArm'+S,orient(3.4+.72*lag+s*1.64*weight,-s*2.1,
              -s*(3.9+.51*lag)+1.57*weight))
        local('Forearm'+S,orient(-7.8-1.28*breath(-.34)+s*.93*cos(u),s*1.1,-s*1.34))
        local('Hand'+S,orient(1.25+.93*breath(-.52),s*(2.2+.65*sin(2*u+.4*s)),s*(.94+.8*weight)))
        for j,name in enumerate(['Index','Middle','Ring','Pinky']):
            curl=.079+.018*j+.043*breath(-.42-j*.06+s*.09)+.043*sin(u+.75*s-.12*j)
            curl+=.058*hold(t,6.3+j*.08,7.05+j*.08,7.32,8.44)
            for k,angle in enumerate([39,53,22]):
                local(name+str(k+1)+S,rot((.724,0,-.69*s),angle*curl))
        for j,angle in enumerate([12,14,12]):
            local('Thumb'+str(j+1)+S,rot((.2,0,-.98*s) if not j else (.84,0,.54*s),angle*(.147+.06*lag)))
    blink.value=max(hold(t,c-.10,c,c+.032,c+.20) for c in [1.967,5.067,7.667,10.733])
    for b in bones:
        if b.name!='Root' and not b.name.startswith('Toe'):
            b.keyframe_insert('rotation_quaternion',frame=round(t*fps)+1,group=b.name)
    bones['Hips'].keyframe_insert('location',frame=round(t*fps)+1,group='Hips')
    bones['Chest'].keyframe_insert('scale',frame=round(t*fps)+1,group='Chest')
    blink.keyframe_insert('value',frame=round(t*fps)+1)
for frame in range(last+1):animate(frame/fps)
rig.animation_data.action.name='Lia_Idle'
face.data.shape_keys.animation_data.action.name='Lia_Blink'
for action in bpy.data.actions:
    for layer in action.layers:
        for strip in layer.strips:
            for channel in strip.channelbags:
                for fc in channel.fcurves:
                    for key in fc.keyframe_points:key.interpolation='LINEAR'
sc.frame_set(1)
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':area.spaces.active.overlay.show_overlays=False
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Lia-idle.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(out/'Lia-idle.glb'),export_format='GLB',
    export_vertex_color='ACTIVE',export_yup=True,export_skins=True,export_morph=True,
    export_animations=True,export_animation_mode='ACTIVE_ACTIONS',export_frame_range=True,
    export_nla_strips_merged_animation_name='Lia_Idle',
    export_force_sampling=True,export_anim_slide_to_zero=True,export_optimize_animation_size=True)

