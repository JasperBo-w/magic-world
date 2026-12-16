import bpy,bmesh
from mathutils import Vector as V
from math import *
from pathlib import Path
base=Path(__file__).resolve().parent
root=base.parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
bpy.context.preferences.filepaths.save_version=0
M={}
for i,(name,h) in enumerate(zip("Obsidian Electrum Bronze Steel Walnut Leather Stitch Indigo Opal Frost Rune Violet".split(),"292335 edbd76 956036 696683 492c28 713a2c c88954 6550ea 73caff c6edff b5bdff b083ff".split())):
 m=bpy.data.materials.new(name);m.use_nodes=True
 c=tuple((int(h[j:j+2],16)/255)**2.2 for j in (0,2,4))+(1,)
 m.diffuse_color=c
 p=m.node_tree.nodes.get('Principled BSDF').inputs
 p['Base Color'].default_value=c;p['Metallic'].default_value=.64 if i<4 else .08;p['Roughness'].default_value=.32 if i<4 else .54 if i<7 else .17
 if i>=7:p['Emission Color'].default_value=c;p['Emission Strength'].default_value=.8
 M[i]=m
S=.003
def xyz(v):return V((v[0],-v[2],-v[1]))*S
verts=[];faces=[];ids=[]
def finish(name,origin=(0,512,0)):
 o=xyz(origin);me=bpy.data.meshes.new(name)
 me.from_pydata([xyz(v)-o for v in verts],[],faces)
 keys=sorted(set(ids))
 for k in keys:me.materials.append(M[k])
 for f,k in zip(me.polygons,ids):f.material_index=keys.index(k)
 bm=bmesh.new();bm.from_mesh(me);bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces));bm.to_mesh(me);bm.free()
 ob=bpy.data.objects.new(name,me);sc.collection.objects.link(ob);ob.location=o-xyz((0,512,0))
 verts.clear();faces.clear();ids.clear()
def loft(rows,mat):
 n=len(rows[0]);a=len(verts)
 for row in rows:verts.extend(row)
 for j in range(len(rows)-1):
  for i in range(n):
   b=a+j*n;i1=(i+1)%n
   faces.append((b+i,b+i1,b+i1+n,b+i+n));ids.append(mat(j,i) if callable(mat) else mat)
 for j in [0,len(rows)-1]:
  faces.append(tuple(range(a+n*j,a+n*j+n)));ids.append(mat(0,0) if callable(mat) else mat)
def lathe(prof,m,n=16,x=0,d=0,tw=0):
 loft([[(x+r*cos(a*tau/n+j*tw),y,d+r*sin(a*tau/n+j*tw)) for a in range(n)] for j,(y,r) in enumerate(prof)],m)
def jewel(x,y,d,w,h):
 lathe([(y+h*t,w*r) for t,r in [(-1,.01),(-.4,.94),(.15,1),(.55,.67),(1,.01)]],lambda j,i:[7,8,11,9,8,11,7][(i*3+j*2)%7],6,x,d,.26)
def tube(P,r,m,n=6):
 P=list(map(V,P));rows=[];u=V((0,0,1))
 for i,p in enumerate(P):
  t=(P[min(i+1,len(P)-1)]-P[max(0,i-1)]).normalized()
  if abs(u.dot(t))>.98:u=V((1,0,0))
  u=(u-t*u.dot(t)).normalized();v=t.cross(u)
  rows.append([p+r*(u*cos(a*tau/n)+v*sin(a*tau/n)) for a in range(n)])
 loft(rows,m)
def loop(x,y,d,r,rr=1):
 tube([(x+r*cos(i*pi/10),y+r*sin(i*pi/10),d) for i in range(21)],rr,1)
# Swept, double-sided blades with raised bevels and a narrow gold border.
def blade(path,s,z=0,ink=0,runes=False):
 rows=[];centers=[]
 if len(path)>=5:
  P=list(map(V,path));path=[]
  for j in range(len(P)-1):
   a,b,c,d=P[max(0,j-1)],P[j],P[j+1],P[min(len(P)-1,j+2)]
   path.extend([b,(9*(b+c)-a-d)/16])
  path.append(P[-1])
 for i,(x,y,w) in enumerate(path):
  a=path[max(0,i-1)];b=path[min(len(path)-1,i+1)]
  u=V((s*(b[1]-a[1]),a[0]-b[0],0)).normalized()
  h=min(7,w*.88);p=V((s*x,y,z if not callable(z) else z(i/2)))
  rows.append([p+u*w*f+V((0,0,h*g)) for f,g in [(-1,0),(-.81,.76),(-.62,.82),(0,1),(.62,.82),(.81,.76),(1,0),(.81,-.76),(.62,-.82),(0,-1),(-.62,-.82),(-.81,-.76)]])
  centers.append((p,u,h))
 loft(rows,lambda j,i:[2,1,ink,ink,1,2][i%6])
 if runes:
  for i,(p,u,h) in enumerate(centers[1:-1],1):
   if i%2 or path[i][2]<6:continue
   v=V((-u.y,u.x,0))
   for k in [-1,1]:
    q=p+V((0,0,k*(h+.08)))
    tube([q+u*f+v*g for f,g in [(-1.6,-2),(1.6,0),(-1.6,2),(-1.6,-2)]],.5,10,4)
for s in [-1,1]:
 blade([(-15,245,3),(-19,230,7),(-14,218,8),(-5,210,8),(6,204,8),(18,199,8),(30,194,8),(41,188,8),(50,180,8),(56,171,8),(59,160,8),(59,149,8),(56,137,8),(51,125,7),(46,115,3)],s,lambda i:s*10*exp(-((i-3)/2.9)**2),3,True)
 blade([(36,215,.15),(48,202,5),(58,187,8),(64,169,10),(65,152,11),(61,135,10),(53,117,9),(43,101,8),(32,92,7),(21,81,6),(15,68,5),(14,55,3),(17,40,.12)],s)
 for path in [[(59,126,3),(68,133,8),(75,145,7),(80,156,4),(81,169,.1)],[(36,98,4),(48,98,7),(60,101,6),(77,113,.1)],[(23,87,4),(19,94,5),(16,101,4),(12,90,.2)],[(40,99,4),(35,98,5),(28,100,4),(22,111,.15)],[(62,139,5),(54,141,6),(45,145,.12)],[(28,196,4),(23,191,4),(21,179,.1)],[(26,89,4),(32,82,4),(35,69,.1)]]:
  blade(path,s)
finish('Crown')
for s in [-1,1]:
 blade([(0,290,2),(6,272,9),(15,258,10),(30,251,9),(43,244,7),(51,228,.1)],s,0,3)
 for k in [-1,1]:
  blade([(0,278,.1),(6,262,5),(14,250,5),(27,242,3),(32,233,.1)],s,10*k)
  blade([(0,263,.1),(5,250,3),(12,241,3),(15,221,.1)],s,9*k,2)
  jewel(0,241,10*k,6,10)
 loop(32*s,257,0,4,1.5)
lathe([(244,4),(259,16),(274,21),(281,15),(302,10)],0)
finish('Gorget')
lathe([(280,12),(310,11),(360,10),(402,10.6),(456,10)],lambda j,i:4 if i%4 else 0,20,tw=.24)
for a in range(12):
 tube([((10.3+1.3*exp(-i/7))*cos(a*pi/6+i*.075),288+i*5,(10.3+1.3*exp(-i/7))*sin(a*pi/6+i*.075)) for i in range(34)],.46,4 if a%3 else 0,4)
finish('Walnut')
def helix(t,r=12,dy=0):
 a=t*tau*2.8
 return V((r*cos(a),285+t*126+dy,r*sin(a)))
loft([[helix(i/100,r,h) for h,r in [(-6,10),(-5,13),(-4,13.5),(4,13.5),(5,13),(6,10)]] for i in range(101)],lambda j,i:[2,1,3,1,2,0][i])
for i in range(32):
 tube([helix((i+.5+f)/32,13.6,g) for f,g in [(0,-2.4),(.24,0),(0,2.4),(-.24,0),(0,-2.4)]],.44,10,4)
finish('Script')
lathe([(454,10),(575,10)],5,24)
for k in [-1,1]:
 tube([(k*10.25*cos(i*pi/16),463+i*.86,10.25*sin(i*pi/16)) for i in range(121)],.84,6)
for y in [455,575]:
 lathe([(y+h,r) for h,r in [(-9,10),(-5,13),(-2,13),(0,15),(2,15),(3,13),(6,13),(10,10)]],lambda j,i:[2,1,2,1,2,1,2][j])
finish('Grip')
for s in [-1,1]:
 blade([(1,581,6),(8,593,9),(17,604,7),(25,609,7),(24,620,7),(19,631,4),(16,645,.1)],s)
 blade([(19,606,3),(25,605,5),(27,597,.1)],s)
 for k in [-1,1]:blade([(0,623,.1),(5,606,4),(11,595,4),(18,589,.1)],s,k*9,2)
jewel(0,621,0,11,41)
lathe([(641,6),(646,10),(669,.1)],0,7)
finish('Finial')
jewel(0,146,0,20,43)
finish('Prism',(0,146,0))
for s in [-1,1]:
 jewel(s*32,146+s*14,0,4,10);jewel(s*24,146+s*26,0,2.6,6)
finish('Splinters',(0,146,0))
u=V((.87,-.493,0));v=V((.493,.87,0))*.31+V((0,0,.951))
def ring(a,r,h):return V((0,146,0))+(u*cos(a)+v*sin(a))*r+u.cross(v)*h
loft([[ring(i*tau/80,r,h) for r,h in [(41,-2),(42,-3),(44,-3),(45,-2),(45,2),(44,3),(42,3),(41,2)]] for i in range(81)],lambda j,i:[1,2,1,3 if j%4 else 10,1,2,1,0][i])
finish('Ecliptic',(0,146,0))
for s in [-1,1]:
 x=s*32
 tube([(x,258,0),(x,277,0)],1,2);loop(x,272,0,4,1.4)
 y=279
 if s<0:
  loop(x,281,0,3);tube([(x+6*cos(i*.29+.55),292+6*sin(i*.29+.55),0) for i in range(19)],1.6,1);y=298
 lathe([(y,1),(y+6,4),(y+13,3),(y+19,5),(y+30,.1)],lambda j,i:1 if i%2 else 2,6,x)
 finish('DropL' if s<0 else 'DropR',(x,257,0))
bpy.ops.export_scene.gltf(filepath=str(root/'public/staff/vesper.glb'),export_format='GLB',export_yup=True)
sc.world=bpy.data.worlds.new('Pearl');sc.world.use_nodes=True;sc.world.node_tree.nodes.get('Background').inputs[0].default_value=(.38,.42,.52,1);sc.world.color=(.38,.42,.52)
for x,y,z,power in [(-2,-3,3,300),(2,1,2,230),(2,-2,0,90)]:
 bpy.ops.object.light_add(type='AREA',location=(x,y,z));l=bpy.context.object;l.data.energy=power;l.data.size=2;l.rotation_euler=(V((0,0,.48))-l.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add(location=(0,-5,.47),rotation=(pi/2,0,0))
cam=sc.camera=bpy.context.object;cam.data.type='ORTHO';cam.data.ortho_scale=2.04
sc.render.engine='CYCLES';sc.cycles.samples=5;sc.render.resolution_percentage=100
sc.render.resolution_x=480;sc.render.resolution_y=1440
for area in bpy.context.screen.areas:
 if area.type=='VIEW_3D':
  area.spaces.active.region_3d.view_perspective='CAMERA'
  area.spaces.active.shading.color_type='MATERIAL'
  area.spaces.active.overlay.show_overlays=False
bpy.ops.object.select_all(action='DESELECT')
bpy.ops.wm.save_as_mainfile(filepath=str(base/'Vesper.blend'))
for i,name in enumerate(['front','side','back','detail']):
 a=i*pi/2 if i<3 else 0
 cam.location=(5*sin(a),-5*cos(a),.47 if i<3 else 1.01);cam.rotation_euler.z=a
 if i==3:cam.data.ortho_scale=.96;sc.render.resolution_x=900;sc.render.resolution_y=1410
 sc.render.filepath=str(root/'AI_HANDOFF/evidence/Vesper'/f'{name}.png')
 bpy.ops.render.render(write_still=True)

