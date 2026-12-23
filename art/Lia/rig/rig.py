"""Bind the approved Lia game mesh. Coordinates in this script use glTF Y up."""
from pathlib import Path
from math import sin,pi,radians
from mathutils import Vector, Quaternion
from mathutils.bvhtree import BVHTree
import bpy, hashlib, json, collections
out=Path(__file__).resolve().parent
source=out.parent/'game'/'Lia-game.blend'
assert hashlib.sha256(source.read_bytes()).hexdigest()=='14184c8c75a77168142bcff66b31967a33e1f23e1dbcb2d968a7accff9c52aa6'
bpy.ops.wm.open_mainfile(filepath=str(source))
bpy.context.preferences.filepaths.save_version=0
objects=list(bpy.context.scene.objects)
assert len(objects)==9
def bl(p):return Vector((p[0],-p[2],p[1]))
def xyz(v):return (v.x,v.z,-v.y)
def smooth(a,b,v):
    t=max(0.,min(1.,(v-a)/(b-a)))
    return t*t*(3-2*t)
def drawing(x,y,d):return (x*.0018,(967-y)*.0018,d*.0018)
def hand(s,u,y,v):
    t=y-430
    return drawing(s*(143+.322*t-.202*max(0,t-24)+.724*u+.69*v),y,14+.14*t-.211*max(0,t-25)-.69*u+.724*v)
def hand_local(x,h,d):
    y=967-h/.0018
    t=y-430
    a=abs(x)/.0018-143-.322*t+.202*max(0,t-24)
    b=d/.0018-14-.14*t+.211*max(0,t-25)
    return .724*a-.69*b,y,.69*a+.724*b
fingers=['Index','Middle','Ring','Pinky']
specs=[(-12.35,472.5,-.74,39.1,-2.05,8.3),(-3.68,473.1,.12,42.8,-.73,11.1),
       (4.7,471.1,-.19,40.1,.92,13.35),(12.52,468.4,-1.17,34.1,2.28,13.9)]
def finger(k,t):
    u,y,v,length,fan,curl=specs[k]
    bend=.18*t+.56*max(0,t-.37)/.63+.26*max(0,t-.675)/.325
    return (u+fan*t,y+length*t-(curl-9)*.36*smooth(.4,1,t),v+.52*sin(pi*t)-curl*bend)
thumb=[(-12.7,449,-1.5),(-22.62,462.7,-6.75),(-24.1,475.5,-10.7),(-21.8,487.65,-15.89)]
sides=[(1,'_L'),(-1,'_R')]
skeleton=bpy.data.armatures.new('Lia')
rig=bpy.data.objects.new('Lia_Rig',skeleton)
bpy.context.scene.collection.objects.link(rig)
bpy.context.view_layer.objects.active=rig
rig.select_set(True)
rig.show_in_front=True
skeleton.display_type='STICK'
bpy.ops.object.mode_set(mode='EDIT')
bones=skeleton.edit_bones
def bone(name,parent,a,b):
    ob=bones.new(name)
    ob.head,ob.tail=bl(a),bl(b)
    if parent:
        ob.parent=bones[parent]
        ob.use_connect=(ob.head-ob.parent.tail).length<.00001
    return ob
bone('Root',None,(0,0,0),(0,.12,0))
trunk=[(0,1.012,-.007),(0,1.125,-.009),(0,1.250,-.014),(0,1.401,-.016),(0,1.494,-.006),(0,1.673,-.005)]
parent='Root'
for i,name in enumerate(['Hips','Spine','Chest','Neck','Head']):
    bone(name,parent,trunk[i],trunk[i+1]);parent=name
for s,suffix in sides:
    wrist=hand(s,0,430,0)
    shoulder=drawing(s*69,210,-8)
    elbow=drawing(s*103,309,-7)
    bone('Clavicle'+suffix,'Chest',(s*.018,1.379,-.018),shoulder)
    bone('UpperArm'+suffix,'Clavicle'+suffix,shoulder,elbow)
    bone('Forearm'+suffix,'UpperArm'+suffix,elbow,wrist)
    bone('Hand'+suffix,'Forearm'+suffix,wrist,hand(s,0,469,0))
    for k,name in enumerate(fingers+['Thumb']):
        points=thumb if k==4 else [finger(k,t) for t in (-.054,.412,.695,1)]
        parent='Hand'+suffix
        for j in range(3):
            key=name+str(j+1)+suffix
            bone(key,parent,hand(s,*points[j]),hand(s,*points[j+1]))
            parent=key
    hip=(s*.063,1.023,-.008)
    knee=drawing(s*68,654,5)
    ankle=drawing(s*83,890,1)
    ball=drawing(s*83,947,63)
    bone('Thigh'+suffix,'Hips',hip,knee)
    bone('Shin'+suffix,'Thigh'+suffix,knee,ankle)
    bone('Foot'+suffix,'Shin'+suffix,ankle,ball)
    bone('Toe'+suffix,'Foot'+suffix,ball,drawing(s*86,949,100))
bpy.ops.object.mode_set(mode='OBJECT')
def blend(a,b,t):
    return {a:1-t,b:t}
def rigid(a):return {a:1.}
def chain(names,ts):
    for j,(a,b,x) in enumerate(ts):
        if x<b:return blend(names[j],names[j+1],smooth(a,b,x))
    return rigid(names[-1])
def trace_digits(ob):
    # Below the webs, use connectivity, not a spatial cut between adjacent fingers.
    local=[hand_local(*xyz(v.co)) for v in ob.data.vertices]
    graph=[set() for _ in local]
    for e in ob.data.edges:
        a,b=e.vertices
        graph[a].add(b);graph[b].add(a)
    digits={}
    active={i for i,(u,y,v) in enumerate(local) if y>476 or (u< -17.7 and y>450 and v<0)}
    while active:
        i=active.pop();todo=[i];island={i}
        while todo:
            for n in graph[todo.pop()]&active:
                active.remove(n);todo.append(n);island.add(n)
        u,y,v=local[max(island,key=lambda i:local[i][1])]
        key=4 if u< -18.5 and y<495 else min(range(4),key=lambda k:abs(u-finger(k,1)[0]))
        for j in island:digits[j]=key
    return digits
digits=trace_digits(bpy.data.objects['Skin | hands'])
def digit_weights(p,S,i):
    u,y,v=hand_local(*p)
    if y<443:return blend('Forearm'+S,'Hand'+S,smooth(425,439,y))
    if digits.get(i)==4 or (i not in digits and u< -12 and y<467 and v<0):
        start=smooth(-12,-18,u)*smooth(442,454,y)*smooth(1,-4,v)
        if y<459:return blend('Hand'+S,'Thumb1'+S,start)
        return chain(['Thumb1'+S,'Thumb2'+S,'Thumb3'+S],[(459,466,y),(473,478,y)])
    if y<462:return rigid('Hand'+S)
    k=digits.get(i,min(range(4),key=lambda i:abs(u-finger(i,(y-specs[i][1])/specs[i][3])[0])))
    t=(y-specs[k][1])/specs[k][3]
    return chain(['Hand'+S]+[fingers[k]+str(j)+S for j in (1,2,3)],
                 [(-.16,.13,t),(.25,.55,t),(.56,.735,t)])
def weights(part,p,i):
    x,h,d=p
    S='_L' if x>0 else '_R'
    a=abs(x)
    if part=='Skin | hands':return digit_weights(p,S,i)
    if part=='Neck and ears':
        return chain(['Chest','Neck','Head'],[(1.409,1.45,h),(1.462,1.505,h)])
    if part in ('Skin','Chestnut','Chignon','Fringe','Lagoon','Expression','Glimmer','Porcelain','Sun gold','Sea silk'):
        return rigid('Head')
    if 'bishop' in part:
        if h>1.291:
            t=smooth(.065,.144,a)*smooth(1.405,1.321,h)
            return {'Chest':.35*(1-t),'Clavicle'+S:.65*(1-t),'UpperArm'+S:t}
        return blend('Forearm'+S,'UpperArm'+S,smooth(1.119,1.248,h))
    if 'cape' in part or 'open book' in part:
        t=smooth(.052,.173,a)*smooth(1.445,1.341,h)
        return {'Chest':1-t,'Clavicle'+S:t*.035,'UpperArm'+S:t*.965}
    if 'collar' in part:
        return blend('Spine','Chest',smooth(1.184,1.309,h))
    if 'cabochon' in part or 'winged' in part:return rigid('Chest')
    if 'boots' in part:
        if h>.101:return blend('Foot'+S,'Shin'+S,smooth(.110,.192,h))
        return blend('Foot'+S,'Toe'+S,smooth(.094,.144,d))
    if 'stockings' in part:
        if h>.802:
            t=smooth(1.093,.834,h)*(.48+.52*smooth(.001,.072,a))
            return blend('Hips','Thigh'+S,t)
        return blend('Shin'+S,'Thigh'+S,smooth(.478,.671,h))
    assert any(k in part for k in ['pouch','crossed belts','keys','buckle']),part
    return rigid('Hips')
parts={}
counter=collections.Counter()
def soften_webs(ob,weights):
    graph=[set() for _ in weights]
    for e in ob.data.edges:
        a,b=e.vertices
        graph[a].add(b);graph[b].add(a)
    for _ in range(4):
        updated=weights.copy()
        for i,v in enumerate(ob.data.vertices):
            u,y,d=hand_local(*xyz(v.co))
            if not 440<y<482:continue
            mix=.65*smooth(482,476,y)
            w=collections.Counter({k:t*(1-mix) for k,t in weights[i].items()})
            for j in graph[i]:
                for key,value in weights[j].items():w[key]+=mix*value/len(graph[i])
            top=w.most_common(4)
            total=sum(v for k,v in top)
            updated[i]={k:v/total for k,v in top}
        weights=updated
    return weights
for ob in objects:
    parts[ob.name]=[ob.vertex_groups[v.groups[0].group].name for v in ob.data.vertices]
    groups={}
    values=[weights(part,xyz(v.co),v.index) for v,part in zip(ob.data.vertices,parts[ob.name])]
    if ob.name=='Skin | hands':values=soften_webs(ob,values)
    for v,w in zip(ob.data.vertices,values):
        assert abs(sum(w.values())-1)<1.e-6 and min(w.values())>=0 and len(w)<=4
        for key,value in w.items():
            if value<=0:continue
            assert key in skeleton.bones
            if key not in groups:groups[key]=ob.vertex_groups.new(name=key)
            groups[key].add([v.index],value,'REPLACE')
            counter[key]+=1
    mod=ob.modifiers.new('Lia | deformation','ARMATURE')
    mod.object=rig
    mod.use_deform_preserve_volume=False
    ob.parent=rig
assert set(counter)==set(skeleton.bones.keys())-{'Root'}
bpy.context.view_layer.update()
print('Bones:',len(skeleton.bones),'weighted:',len(counter))

# Poses are deformation tests in the independent viewer, not baked game clips.
X,Y,Z=(1,0,0),(0,1,0),(0,0,1)
def twist(axis,degrees):return [*axis,degrees]
poses={'rest':{},'look':{'Neck':twist(Y,-14),'Head':twist(Y,-26),'Chest':twist(Y,-9)},
       'reach':{'Clavicle_L':twist(Z,10),'UpperArm_L':twist((-.48,0,1),57),
                'Forearm_L':twist(X,-30),'Head':twist(Y,18),'Neck':twist(Y,9)},
       'bend':{'UpperArm_L':twist(X,-13),'UpperArm_R':twist(X,-13),
               'Forearm_L':twist((1,-.45,0),-79),'Forearm_R':twist((1,.45,0),-79)},
       'curl':{},'step':{'Thigh_L':twist(X,-34),'Shin_L':twist(X,56),'Foot_L':twist(X,-18),
                         'UpperArm_R':twist(X,-24),'UpperArm_L':twist(X,17),'Forearm_R':twist(X,-19)}}
for s,S in sides:
    for k,name in enumerate(fingers):
        for j,angle in enumerate([39,53,22]):
            poses['curl'][name+str(j+1)+S]=twist((.724,0,-.69*s),angle+(k-1)*1.5)
    for j,angle in enumerate([12,14,12]):
        poses['curl']['Thumb'+str(j+1)+S]=twist((.2,0,-.98*s) if not j else (.84,0,.54*s),angle)
def set_pose(name,t):
    for pb in rig.pose.bones:
        pb.rotation_mode='QUATERNION'
        motion=poses[name].get(pb.name)
        if motion:
            q=pb.bone.matrix_local.to_quaternion()
            pb.rotation_quaternion=q.inverted()@Quaternion(bl(motion[:3]).normalized(),radians(motion[3]*t))@q
        else:pb.rotation_quaternion=Quaternion()
    bpy.context.view_layer.update()
def get_geo(ob):
    ev=ob.evaluated_get(bpy.context.evaluated_depsgraph_get())
    return [v.co.copy() for v in ev.data.vertices],[tuple(p.vertices) for p in ev.data.polygons]
def bvh(g):
    return BVHTree.FromPolygons(*g,all_triangles=True)
def contact(a,b):return len(a.overlap(b))
seam=set()
def inspect(name,t):
    set_pose(name,t)
    hand=get_geo(bpy.data.objects['Skin | hands'])
    skin=bvh(hand)
    sleeve=bvh(get_geo(bpy.data.objects['Linen bishop']))
    garment=get_geo(bpy.data.objects['Twill'])
    labels=parts['Twill']
    cape=bvh((garment[0],[f for f in garment[1] if 'cape' in labels[f[0]]]))
    hits=[(a,b) for a,b in skin.overlap(skin) if a<b and set(hand[1][a]).isdisjoint(hand[1][b])]
    if hits:
        ob=bpy.data.objects['Skin | hands']
        def dominant(f):
            vert=ob.data.vertices[hand[1][f][0]]
            return ob.vertex_groups[max(list(vert.groups)[1:],key=lambda g:g.weight).group].name[:-2]
        print('zones',collections.Counter((dominant(a),dominant(b)) for a,b in hits).most_common(8))
    tip={key:list(xyz(rig.pose.bones[key].head)) for key in ('Head','Hand_L','Hand_R','Index3_L','Foot_L')}
    pairs=set(skin.overlap(sleeve))
    if name=='rest':seam.update(pairs)
    result=dict(joints=tip,handSelf=len(hits),cuff=len(pairs),newCuff=len(pairs-seam),sleeveCape=contact(sleeve,cape),
                handCape=contact(skin,cape))
    print(name,t,{k:v for k,v in result.items() if k!='joints'},hits[:2])
    return result
checks={name:[inspect(name,t) for t in ([0] if name=='rest' else [i/20 for i in range(1,21)])] for name in poses}
for name,rows in checks.items():
    for row in rows:
        assert not any(row[k] for k in ('handSelf','newCuff','sleeveCape','handCape')),(name,row)
set_pose('rest',0)
for ob in objects:
    ev=ob.evaluated_get(bpy.context.evaluated_depsgraph_get())
    assert max((v.co-w.co).length for v,w in zip(ob.data.vertices,ev.data.vertices))<.00001
(out/'poses.json').write_text(json.dumps(poses,indent=2))
(out/'binding.json').write_text(json.dumps(dict(bones=len(skeleton.bones),influences=counter,checks=checks),indent=2))
for scr in bpy.data.screens:
    for area in scr.areas:
        if area.type=='VIEW_3D':
            space=area.spaces.active
            space.overlay.show_overlays=True
            space.overlay.show_floor=False
            space.overlay.show_axis_x=False
            space.overlay.show_axis_y=False
            space.overlay.show_cursor=False
            space.region_3d.view_perspective='ORTHO'
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Lia-rig.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(out/'Lia-rig.glb'),export_format='GLB',export_vertex_color='ACTIVE',
    export_yup=True,export_cameras=False,export_lights=False,export_skins=True,export_animations=False)

