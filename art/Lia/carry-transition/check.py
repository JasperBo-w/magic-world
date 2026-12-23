"""Measure evaluated geometry in book space, including hands and cuffs."""
import bpy,json,hashlib,numpy as np
from pathlib import Path
from mathutils.bvhtree import BVHTree
from mathutils import Vector
out=Path(__file__).resolve().parent
bpy.ops.wm.open_mainfile(filepath=str(out/'Lia-carry-transition.blend'))
sc=bpy.context.scene
bones=sc.objects['Lia_Rig'].pose.bones
atlas=sc.objects['Atlas']
meshes={o.name:o for o in sc.objects if o.type=='MESH'}
dg=bpy.context.evaluated_depsgraph_get()
def xyz(p):return [p.x,p.z,-p.y]
def get(o):
    ob=o.evaluated_get(dg)
    x=np.empty(3*len(ob.data.vertices),dtype='f')
    ob.data.vertices.foreach_get('co',x)
    m=np.array(ob.matrix_world)
    return x.reshape(-1,3)@m[:3,:3].T+m[:3,3]
def tris(o):
    o.data.calc_loop_triangles()
    return [tuple(f.vertices) for f in o.data.loop_triangles]
def tree(p,f):return BVHTree.FromPolygons(p,f,all_triangles=True)
P=[];F=[]
for o in atlas.children:
    F.extend([tuple(v+len(P) for v in f) for f in tris(o)])
    P.extend([o.matrix_local@v.co for v in o.data.vertices])
book=tree(P,F)
skin='Skin | hands'
sleeve='Linen bishop'
boots='Saddle'

zones={'hands':(skin,None),'sleeve':(sleeve,'bishop'),'collar':('Twill','collar'),
       'cape':('Twill','cape'),'trousers':('Twill','stockings'),'leather':(boots,None),
       'gold':('gold',None),'bag':(boots,'pouch')}
faces={}
for k,(name,part) in zones.items():
    o=meshes[name]
    faces[k]=[f for f in tris(o) if not part or part in o.vertex_groups[o.data.vertices[f[0]].groups[0].group].name]
    assert faces[k],k
markers={};stats=[];tips={};sample={}
o=meshes[skin]
def region(i):
    g=max(list(o.data.vertices[i].groups)[1:],key=lambda g:g.weight)
    return o.vertex_groups[g.group].name
regions=[region(v.index) for v in o.data.vertices]
check=[name+s for s in ('_L','_R') for name in ('Thumb3','Index3','Middle3','Ring3','Pinky3','Hand')]
def split(name,key,limit):
    mesh=meshes[name].data
    parts=[[f for f in faces[key] if all(mesh.vertices[j].co.x*s>0 and mesh.vertices[j].co.z<limit for j in f)] for s in [-1,1]]
    assert all(parts)
    return parts
legs=split('Twill','trousers',.94)
shoes=split(boots,'leather',.34)
sole=list({j for part in shoes for f in part for j in f})
for i in range(451):
    sc.frame_set(i+1)
    world={k:get(meshes[k]) for k in (meshes if i in (0,450) else {n for n,_ in zones.values()})}
    if i==0:start=world
    if i==450:loop=max(np.linalg.norm(world[k]-start[k]-np.array([0,-4.1,0]),axis=1).max() for k in world)
    inv=np.array(atlas.matrix_world.inverted())
    pts={k:(p@inv[:3,:3].T+inv[:3,3]).tolist() for k,p in world.items()}
    trees={k:tree(pts[name],faces[k]) for k,(name,_) in zones.items()}
    record={k+'-book':len(t.overlap(book)) for k,t in trees.items()}
    record['sole_mm']=abs(1000*world[boots][sole,2].min())
    for key,name,parts in [('trouserCross','Twill',legs),('shoeCross',boots,shoes)]:
        left,right=[tree(pts[name],part) for part in parts]
        record[key]=len(left.overlap(right))
    for a,b in [('hands','sleeve'),('hands','trousers'),('hands','bag'),('hands','collar'),('sleeve','cape'),('sleeve','bag'),('sleeve','collar')]:
        pairs=trees[a].overlap(trees[b])
        if b=='sleeve':
            assert all(regions[v].startswith(('Hand','Forearm')) for x,y in pairs for v in faces[a][x])
            assert all(meshes[sleeve].data.vertices[v].co.z>.954 for x,y in pairs for v in faces[b][y])
        if b=='collar' and a=='sleeve':
            record['joinLow']=min(meshes[sleeve].data.vertices[v].co.z for x,y in pairs for v in faces[a][x])
        record[a+'-'+b]=len(pairs)
    record['self']=sum(1 for a,b in trees['hands'].overlap(trees['hands']) if a<b and set(faces['hands'][a]).isdisjoint(faces['hands'][b]))
    if i==0:
        for name in check:
            _,idx=min((book.find_nearest(p)[3],j) for j,p in enumerate(pts[skin]) if regions[j]==name)
            sample[name]=idx
            tips[name]=xyz(Vector(pts[skin][idx]))
    for k,j in sample.items():record[k]=book.find_nearest(pts[skin][j])[3]*1000
    stats.append(record)
    if i%3==0:
        markers[i]={k:xyz(bones[k].head) for k in ('Root','Head','Hips','Hand_L','Hand_R','Foot_L','Foot_R','Index3_L','Pinky3_R')}
        markers[i]['Atlas']=xyz(atlas.matrix_world.translation)
    if record['sleeve-bag']:print('pouch hit',i,record['sleeve-bag'])
ranges={k:[min(r[k] for r in stats),max(r[k] for r in stats)] for k in stats[0]}
report=dict(frames=len(stats),loopGap=loop,ranges=ranges,tips=tips,markers=markers,glb=hashlib.sha256((out/'Lia-carry-transition.glb').read_bytes()).hexdigest())
(out/'geometry.json').write_text(json.dumps(report,indent=2,default=float))
print(ranges,loop)
assert loop<.00001 and ranges['sole_mm'][1]<.1
assert all(0<ranges[k][0]<=ranges[k][1]<(1.5 if k.startswith('Hand') else .5) for k in check)
# The shirt and puff sleeves are sewn together at the upper arm, and the
# hand enters the cuff. Restrict both contacts to their attachment regions.
assert ranges['joinLow'][0]>1.19 and ranges['hands-sleeve'][0]>0
assert not any(r[1] for k,r in ranges.items() if k not in check+['hands-sleeve','sole_mm','joinLow','sleeve-collar'])
