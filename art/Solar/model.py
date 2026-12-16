import bpy,math
from math import sin,cos,pi,tau
from pathlib import Path
home=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
def mat(name,c,e=0):
 m=bpy.data.materials.new(name)
 m.use_nodes=True
 b=m.node_tree.nodes.get('Principled BSDF')
 b.inputs['Base Color'].default_value=(*c,1)
 b.inputs['Metallic'].default_value=.28
 b.inputs['Roughness'].default_value=.34
 b.inputs['Emission Color'].default_value=(*c,1)
 b.inputs['Emission Strength'].default_value=e
 return m
ink=mat('Obsidian',(.017,.011,.036))
steel=mat('Midnight',(.07,.073,.16))
edge=mat('Moonsteel',(.75,.83,1),.32)
gold=mat('Orichalcum',(1,.47,.064),.21)
fire=mat('SolarVein',(1,.246,.015),2)
silk=mat('Wine',(.25,.012,.033))
mats=[ink,steel,edge,gold,fire,silk]
def mesh(name,v,f,ids):
 g=bpy.data.meshes.new(name)
 g.from_pydata(v,[],f)
 for m in mats:g.materials.append(m)
 for face,i in zip(g.polygons,ids):face.material_index=i
 g.update()
 o=bpy.data.objects.new(name,g)
 bpy.context.collection.objects.link(o)
 return o
def loft(name,rows,colors,cap):
 n=len(rows[0]);end=(len(rows)-1)*n
 faces=[list(reversed(range(n))),list(range(end,end+n))]
 ids=[cap,cap]
 for a in range(0,end,n):
  for i in range(n):
   j=(i+1)%n
   faces.append((a+i,a+j,a+n+j,a+n+i));ids.append(colors[i])
 return mesh(name,sum(rows,[]),faces,ids)
def loop(z,x,y,n=24,cx=0):
 return [(cx+x*cos(i*tau/n),y*sin(i*tau/n),z) for i in range(n)]
def band(name,z,r,h,m):
 loft(name,[loop(z+u*h,r*w,r*w*.76) for u,w in [(-.5,.88),(-.32,1),(.32,1),(.5,.88)]],[m]*24,m)
rows=[];cover=[]
for i in range(81):
 t=i/80;z=.13+1.29*t
 cx=.112*t*t+.048*max(0,(t-.82)/.18)**2
 w=(1-.24*t)*max(.002,1-max(0,(t-.84)/.16)**1.6)
 ham=.0028*sin(t*48)+.001*sin(t*121)
 half=[(-.046,0),(-.028+ham,.006),(-.024+ham,.007),(.006,.013),(.012,.012),(.029,.007),(.033,0)]
 rows.append([(cx+x*w,y*w,z) for x,y in half+[(x,-y) for x,y in half[-2:0:-1]]][::-1])
 cover.append(loop(z,.054-.009*t,.023,16,cx-.005))
loft('Sunfang',rows,[4,0,4,1,3,3,1,4,0,4,2,2],3)
loft('Saya',cover,[0,0,1,0,0,3,0,0]*2,3)
band('Hilt',-.082,.023,.45,5)
for i in range(18):
 z=-.297+i*.023
 for side in [-1,1]:
  loft('Braid', [[(x,y,h+side*x*.55) for x,y,h in loop(z+dz,.024,.019)] for dz in [-.005,.005]],[0]*24,0)
for z in [-.316,-.28,.082,.104,.154,.172]:band('Collar',z,.029,.017,3)
band('Ruby',-.3,.028,.014,4)
band('Guard',.127,.085,.032,0)
for z in [.108,.146]:band('Filigree',z,.087,.008,3)
for j in range(8):
 a=j*tau/8
 outline=[(.046,-.018),(.106,-.027),(.165,.041),(.099,.012),(.075,.018)]
 loft('Corona',[[(x*cos(a)-y*sin(a),x*sin(a)+y*cos(a),z+.22*(x-.05)) for x,y in outline] for z in [.115,.135]],[3,4,3,3,3],3)
for side in [-1,1]:
 for i in range(5):
  z=.223+.059*i
  mesh('Inlay',[(.004+dx,side*.014,z+dz) for dx,dz in [(-.012,0),(0,-.022),(.012,0),(0,.022)]],[(0,1,2,3)],[3 if i%2 else 4])
# Keep sheath independent for the animated reveal.
for name in ['Mounts','Saya']:
 bpy.ops.object.select_all(action='DESELECT')
 parts=[o for o in bpy.context.scene.objects if (o.name=='Saya')==(name=='Saya') and o.name!='Mounts']
 for o in parts:o.select_set(True)
 bpy.context.view_layer.objects.active=parts[0]
 bpy.ops.object.join()
 bpy.context.object.name=name
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(home/'Solar.blend'))
bpy.ops.export_scene.gltf(filepath=str(home.parents[1]/'public/people/solar.glb'),export_format='GLB',export_yup=True)

