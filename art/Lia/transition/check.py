"""Evaluate the start and stop in Blender independently of the web viewer."""
import bpy,json,hashlib
from pathlib import Path
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.geometry import intersect_ray_tri
root=Path(__file__).resolve().parent
bpy.ops.wm.open_mainfile(filepath=str(root/'Lia-transition.blend'))
sc=bpy.context.scene
rig=sc.objects['Lia_Rig']
meshes={o.name:o for o in sc.objects if o.type=='MESH'}
faces={k:[tuple(p.vertices) for p in o.data.polygons] for k,o in meshes.items()}
def group(key,word):
    ob=meshes[key]
    names=[ob.vertex_groups[v.groups[0].group].name for v in ob.data.vertices]
    return [f for f in faces[key] if word in names[f[0]]]
cape=group('Twill','cape')
hands='Skin | hands'
arms='Linen bishop'
boots='Saddle'
sole=[v.index for v in meshes[boots].data.vertices if v.co.z<.002]
assert len(sole)>10
def bvh(p,f):return BVHTree.FromPolygons(p,f,all_triangles=True)
def points(key):
    ob=meshes[key].evaluated_get(bpy.context.evaluated_depsgraph_get())
    return [v.co.copy() for v in ob.data.vertices]
def vec(p):return [p.x,p.z,-p.y]
start={}
metrics=[]
markers={}
contactCache={}
def contact_height(a,b):
    # Measure the intersection itself in rest space. A long triangle can extend
    # well into the palm even when only its wrist edge contacts the cuff.
    one=[meshes[hands].data.vertices[i].co for i in faces[hands][a]]
    two=[meshes[arms].data.vertices[i].co for i in faces[arms][b]]
    heights=[]
    for tri,edge in [(one,two),(two,one)]:
        for p,q in zip(edge,edge[1:]+edge[:1]):
            hit=intersect_ray_tri(*tri,q-p,p,True)
            if hit is not None and (hit-p).length<=(q-p).length+1e-6:heights.append(hit.z)
    return min(heights) if heights else None
wool=group('Twill','stockings')
def side_faces(key,fs,s,high):
    return [f for f in fs if all(meshes[key].data.vertices[j].co.x*s>0 and meshes[key].data.vertices[j].co.z<high for j in f)]
legs=[side_faces('Twill',wool,s,.94) for s in [-1,1]]
shoes=[side_faces(boots,faces[boots],s,.34) for s in [-1,1]]
pouch=group(boots,'pouch')
print('Faces',len(wool),list(map(len,legs)),list(map(len,shoes)),len(pouch))
for i in range(451):
    sc.frame_set(i+1)
    if i%30==0:print('Sample',i,flush=True)
    geo={key:points(key) for key in ([hands,arms,boots,'Twill'] if i not in (0,450) else meshes)}
    if i==0:start=geo
    if i==450:end=max((v-u-Vector((0,-4.1,0))).length for k in geo for v,u in zip(geo[k],start[k]))
    floor=[min(geo[boots][v].z for f in fs for v in f) for fs in shoes]
    pants=[bvh(geo['Twill'],fs) for fs in legs]
    shoe=[bvh(geo[boots],fs) for fs in shoes]
    across=pants[0].overlap(pants[1])
    pouchTree=bvh(geo[boots],pouch)
    skin=bvh(geo[hands],faces[hands])
    sleeve=bvh(geo[arms],faces[arms])
    cloth=bvh(geo['Twill'],faces['Twill'])
    bag=bvh(geo[boots],faces[boots])
    hem=bvh(geo['Twill'],cape)
    intersects=sum(1 for a,b in skin.overlap(skin) if a<b and set(faces[hands][a]).isdisjoint(faces[hands][b]))
    cuff=skin.overlap(sleeve)
    # Contacts are expected inside the cuff. Bound them in rest coordinates
    # so moving a fingertip into the sleeve cannot pass as a wrist contact.
    for pair in cuff:
        if pair not in contactCache:contactCache[pair]=contact_height(*pair)
    lowest=min(contactCache[p] for p in cuff if contactCache[p] is not None)
    # Even newly overlapping pairs must belong to the wrist band of the sleeve.
    assert all(min(meshes[arms].data.vertices[v].co.z for v in faces[arms][b])>.954 for a,b in cuff)
    metrics.append(dict(floor=min(floor),swing=max(floor),trouserCross=len(across),shoeCross=len(shoe[0].overlap(shoe[1])),sleeveBag=len(sleeve.overlap(pouchTree)),handSelf=intersects,sleeveCape=len(sleeve.overlap(hem)),handCloth=len(skin.overlap(cloth)),handLeather=len(skin.overlap(bag)),cuff=len(cuff),cuffLowest=lowest))
    if any(metrics[-1][k] for k in ('handSelf','sleeveCape','handCloth','handLeather','trouserCross','shoeCross','sleeveBag')):print('contact',i,{k:v for k,v in metrics[-1].items() if v and k not in ('floor','swing','cuff','cuffLowest')})
    if i%6==0:
        markers[i]={k:vec(rig.pose.bones[k].head) for k in ['Root','Hips','Head','Hand_L','Hand_R','Foot_R','Foot_L','Shin_L','Shin_R','Toe_R','Toe_L']}
result=dict(frames=len(metrics),soleVertices=len(sole),loopGap=end,markers=markers,
    ranges={k:[min(item[k] for item in metrics),max(item[k] for item in metrics)] for k in metrics[0]},
    glb=hashlib.sha256((root/'Lia-transition.glb').read_bytes()).hexdigest())
print(result['ranges'],end)

(root/'geometry.json').write_text(json.dumps(result,indent=2))
assert end<.00001 and max(abs(m['floor']) for m in metrics)<.0001
assert result['ranges']['cuffLowest'][0]>.944
assert not any(result['ranges'][k][1] for k in ('handSelf','sleeveCape','handCloth','handLeather','trouserCross','shoeCross','sleeveBag'))

