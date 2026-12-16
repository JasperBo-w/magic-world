"""Run on the original Nocturne.blend. Save into a separate project."""
import bpy,subprocess,json
from pathlib import Path
here=Path(__file__).resolve().parent
hands=json.loads(subprocess.check_output(['node',str(here/'sample-hands.mjs')]))
assert Path(bpy.data.filepath).name=='Nocturne.blend'
nail=bpy.data.materials.new('Nail'); nail.diffuse_color=(.82,.5,.36,1)
for side,data in hands.items():
    parent=bpy.data.objects['Palm'+side]
    for child in list(parent.children):
        bpy.data.objects.remove(child,do_unlink=True)
    geo=bpy.data.meshes.new('HandSurface'+side)
    shapes=data['shapes']
    geo.from_pydata(shapes['idle'],[],data['faces'])
    geo.update()
    for mat in [bpy.data.materials['E6A37D'],nail,bpy.data.materials['B36350']]:
        geo.materials.append(mat)
    for face,idx in zip(geo.polygons,data['slots']):
        face.material_index=idx
        face.use_smooth=True
    ob=bpy.data.objects.new('Hand_'+side,geo)
    bpy.context.scene.collection.objects.link(ob)
    ob.parent=parent
    ob.shape_key_add(name='Basis')
    for name,verts in shapes.items():
        if name=='idle':continue
        key=ob.shape_key_add(name=name,from_mix=False)
        key.value=0.0
        key.data.foreach_set('co',[x for pt in verts for x in pt])
    ob.show_only_shape_key=False
    print(ob.name,len(geo.vertices),len(geo.shape_keys.key_blocks))
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(here/'Nocturne_Hands.blend'))

