"""Check the actual glTF streams, then build an editable Blender copy with source selection groups."""
import bpy, json, hashlib, struct
from pathlib import Path
import numpy as np
from mathutils.bvhtree import BVHTree
from collections import Counter
root=Path(__file__).resolve().parent
stats=json.loads((root/'geometry.json').read_text())
def meshes(path,sha):
    data=path.read_bytes()
    assert hashlib.sha256(data).hexdigest()==sha
    end=20+struct.unpack_from('<I',data,12)[0]
    g=json.loads(data[20:end])
    def array(i):
        a=g['accessors'][i]
        v=g['bufferViews'][a['bufferView']]
        dt={5121:'u1',5123:'<u2',5126:'<f4'}[a['componentType']]
        arr=np.frombuffer(data,dtype=dt,count=v['byteLength']//np.dtype(dt).itemsize,offset=end+8+v.get('byteOffset',0)).reshape(a['count'],-1)
        return arr/np.iinfo(arr.dtype).max if a.get('normalized') else arr
    for node in g['nodes']:
        p=g['meshes'][node['mesh']]['primitives'][0]
        xyz,n,c=[array(p['attributes'][k]) for k in ('POSITION','NORMAL','COLOR_0')]
        xyz=xyz+np.array(node.get('translation',[0,0,0]))
        f=array(p['indices']).reshape(-1,3).astype(int)
        assert np.isfinite(xyz).all() and np.isfinite(n).all() and f.max()<len(xyz)
        assert np.allclose(np.linalg.norm(n,axis=1),1,atol=.001)
        assert len(n)==len(c)==len(xyz) and (c[:,3]==1).all()
        yield node,xyz,n,c,f

def tree(x,f):
    return BVHTree.FromPolygons(x.tolist(),f.tolist(),all_triangles=True)

def components(f):
    # Count disconnected pieces by shared vertex, including individual nail plates.
    parent={}
    def find(i):
        while parent.setdefault(i,i)!=i:
            parent[i]=parent[parent[i]]
            i=parent[i]
        return i
    for a,b,c in f.tolist():
        parent[find(b)]=find(a)
        parent[find(c)]=find(a)
    return Counter(find(i) for i in parent)

source={node['name']:(p,f) for node,p,n,c,f in meshes(root.parent/'full'/'Lia-full.glb',stats['sourceHash'])}
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
results={}
allpoints=[]
total=0
for node,x,n,c,f in meshes(root/'Lia-game.glb',stats['hash']):
    key=node['name']
    total+=len(f)
    allpoints.append(x)
    assert len(np.unique(f))==len(x)
    def to_blender(v):
        return np.column_stack((v[:,0],-v[:,2],v[:,1])).tolist()
    m=bpy.data.meshes.new(key)
    m.from_pydata(to_blender(x),[],f.tolist())
    assert not m.validate()
    m.polygons.foreach_set('use_smooth',np.ones(len(f),dtype=bool))
    m.normals_split_custom_set_from_vertices(to_blender(n))
    paint=m.color_attributes.new(name='Paint',type='FLOAT_COLOR',domain='POINT')
    paint.data.foreach_set('color',c.astype('f').ravel())
    mat=bpy.data.materials.new(key)
    mat.use_nodes=True
    nodes=mat.node_tree.nodes
    paintnode=nodes.new('ShaderNodeVertexColor')
    paintnode.layer_name='Paint'
    mat.node_tree.links.new(paintnode.outputs[0],nodes['Principled BSDF'].inputs['Base Color'])
    nodes['Principled BSDF'].inputs['Roughness'].default_value=.68
    m.materials.append(mat)
    ob=bpy.data.objects.new(key,m)
    bpy.context.scene.collection.objects.link(ob)
    for part in node['extras']['sourceParts']:
        name=part['name']
        start=part['offset']
        end=start+part['count']
        ob.vertex_groups.new(name=name).add(list(range(start,end)),1.,'REPLACE')
        faces=f[(f[:,0]>=start)&(f[:,0]<end)]-start
        assert faces.min()>=0 and faces.max()<end-start
        pos=x[start:end]
        original,origfaces=source[name]
        surface=tree(pos,faces)
        dist=np.array([surface.find_nearest(v)[3] for v in original.tolist()])*1000
        result=dict(triangles=len(faces),sourceComponents=len(components(origfaces)),components=len(components(faces)),
                    p99mm=round(np.percentile(dist,99).item(),4),maxmm=round(dist.max().item(),4))
        if name=='Skin | hands':
            clashes=[(a,b) for a,b in surface.overlap(surface) if a<b and set(faces[a]).isdisjoint(faces[b])]
            result.update(intersections=len(clashes),pieces=sorted(components(faces).values()))
            print('hand contacts',clashes[:6])
        results[name]=result
        print(name,result)
points=np.concatenate(allpoints)
report=dict(hash=stats['hash'],height=float(np.ptp(points[:,1])),sole=float(points[:,1].min()),triangles=total,parts=results)
(root/'verification.json').write_text(json.dumps(report,indent=2))
assert abs(report['sole'])<1e-6 and abs(report['height']-1.71531716)<.0001
assert total==stats['triangles'] and len(results)==24
assert all(r['sourceComponents']==r['components'] for r in results.values())
assert results['Skin']['maxmm']<.3 and results['Skin | hands']['maxmm']<.4
assert results['Skin | hands']['components']==12 and results['Skin | hands']['intersections']==0
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            space=area.spaces.active
            space.shading.color_type='VERTEX'
            space.overlay.show_overlays=False
            space.region_3d.view_distance=2.7
            space.region_3d.view_location=(0,0,.86)
            space.region_3d.view_rotation=(.70710678,.70710678,0,0)
bpy.ops.wm.save_as_mainfile(filepath=str(root/'Lia-game.blend'),compress=True)
