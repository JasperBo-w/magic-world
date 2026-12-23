"""Evaluate the entire idle in Blender independently of the web viewer."""
import bpy,json,hashlib
from pathlib import Path
from mathutils.bvhtree import BVHTree
from mathutils.geometry import intersect_ray_tri
root=Path(__file__).resolve().parent
bpy.ops.wm.open_mainfile(filepath=str(root/'Lia-idle.blend'))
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
for i in range(361):
    sc.frame_set(i+1)
    if i%30==0:print('Sample',i,flush=True)
    geo={key:points(key) for key in ([hands,arms,boots,'Twill'] if i not in (0,360) else meshes)}
    if i==0:start=geo
    if i==360:end=max((v-u).length for k in geo for v,u in zip(geo[k],start[k]))
    drift=max((geo[boots][j]-meshes[boots].data.vertices[j].co).length for j in sole)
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
    metrics.append(dict(sole=drift,handSelf=intersects,sleeveCape=len(sleeve.overlap(hem)),handCloth=len(skin.overlap(cloth)),handLeather=len(skin.overlap(bag)),cuff=len(cuff),cuffLowest=lowest))
    if i%10==0:
        markers[i]={k:vec(rig.pose.bones[k].head) for k in ['Hips','Head','Hand_L','Hand_R','Foot_R','Index3_L','Pinky3_R']}
result=dict(frames=len(metrics),soleVertices=len(sole),loopGap=end,markers=markers,
    ranges={k:[min(item[k] for item in metrics),max(item[k] for item in metrics)] for k in metrics[0]},
    glb=hashlib.sha256((root/'Lia-idle.glb').read_bytes()).hexdigest())
print(result['ranges'],end)
(root/'geometry.json').write_text(json.dumps(result,indent=2))
assert end<.00001 and result['ranges']['sole'][1]<.00001
assert result['ranges']['cuffLowest'][0]>.944
assert not any(result['ranges'][k][1] for k in ('handSelf','sleeveCape','handCloth','handLeather'))

