"""Lia • study of the academy courier. Dimensions in cm, (right, up, forward)."""
from math import *
import bpy,bmesh,random,json
from mathutils import Vector as V
from pathlib import Path
base=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
sc=bpy.context.scene
rng=random.Random(189)
def mix(a,b,t):return a+(b-a)*max(0,min(t,1))
def rgb(h):return V(tuple((int(h[i:i+2],16)/255)**2.2 for i in (0,2,4))) if isinstance(h,str) else h
def smooth(a,b,x):
 t=max(0,min(1,(x-a)/(b-a)));return t*t*(3-2*t)
def spline(P,t):
 u=min(1,max(t,0))*(len(P)-1);i=min(int(u),len(P)-2);t=u-i
 a,b,c,d=P[max(i-1,0)],P[i],P[i+1],P[min(i+2,len(P)-1)]
 return b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)))
def sample(P,n):
 P=list(map(V,P));return [spline(P,j/n) for j in range(n+1)]
vs=[];fs=[];cs=[]
def finish(name,closed=True):
 me=bpy.data.meshes.new(name);me.from_pydata([(x*.01,-d*.01,z*.01) for x,z,d in vs],[],fs)
 if closed:
  bm=bmesh.new();bm.from_mesh(me);bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces));bm.to_mesh(me);bm.free()
 attr=me.color_attributes.new(name='Paint',type='FLOAT_COLOR',domain='POINT')
 for v,c in zip(attr.data,cs):v.color=(*c,1)
 m=bpy.data.materials.new(name);m.use_nodes=True
 nd=m.node_tree.nodes;bs=nd.get('Principled BSDF');p=nd.new('ShaderNodeVertexColor');p.layer_name='Paint'
 m.node_tree.links.new(p.outputs[0],bs.inputs['Base Color']);bs.inputs['Roughness'].default_value=.68
 me.materials.append(m)
 for f in me.polygons:f.use_smooth=True
 ob=bpy.data.objects.new(name,me);sc.collection.objects.link(ob)
 vs.clear();fs.clear();cs.clear()
def grid(rows,col,loop=False,caps=False,rev=False):
 a=len(vs);n=len(rows[0])
 for j,row in enumerate(rows):
  for i,p in enumerate(row):
   vs.append(p);cs.append(rgb(col(p,i,j) if callable(col) else col))
   if j and (i or loop):
    b=a+(j-1)*n;k=(i-1)%n
    f=(b+k,b+i,b+i+n,b+k+n);fs.append(f[::-1] if rev else f)
 if caps:
  fs.extend([tuple(range(a,a+n))[::-1],tuple(range(len(vs)-n,len(vs)))])
def ball(o,r,col,n=16,m=10):
 grid([[(o[0]+r[0]*cos(b)*sin(a),o[1]+r[1]*sin(b),o[2]+r[2]*cos(b)*cos(a)) for a in [tau*i/n for i in range(n)]] for b in [pi*(.998*j/m-.499) for j in range(m+1)]],col,True,True)
def strand(P,col,axis=(1,0,0),n=24,m=8,ratio=1):
 # Parallel transport keeps the oval cross-section stable around curls.
 pp=sample([v[:3] for v in P],n);ww=[v[3] for v in P];u=V(axis);rows=[]
 for j,p in enumerate(pp):
  t=(pp[min(j+1,n)]-pp[max(j-1,0)]).normalized()
  u=(u-t*u.dot(t)).normalized();v=t.cross(u);w=max(.002,spline(ww,j/n))
  rows.append([p+w*(u*cos(i*tau/m)+v*ratio*sin(i*tau/m)) for i in range(m)])
 grid(rows,col,True,True)
def line(P,c,**kw):strand(P,c,axis=(0,0,1),m=6,**kw)
def ga(x,w):return exp(-(x/w)**2)
# Heights, half-width, facial plane, occiput. The chin returns underneath to the throat.
prof=[(-.16,.18,6.65,6.28),(.05,1.18,7.18,4.7),(.65,2.38,7.45,2.65),(1.55,3.76,7.56,.35),(2.7,5.18,7.7,-2.7),(4.25,6.55,7.68,-5.2),(5.9,7.24,7.84,-7.35),(7.8,7.59,7.84,-8.9),(9.1,7.62,7.93,-9.7),(10.45,7.72,8.13,-10.14),(12.1,7.84,8.11,-10.3),(14.2,7.79,7.68,-10.13),(16.3,7.03,6.4,-9.15),(18.2,5.28,4.64,-7.21),(19.55,3,2.37,-4.9),(20.04,.12,-1.1,-1.42)]
def section(z):
 i=next((j for j in range(len(prof)-1) if prof[j+1][0]>=z),len(prof)-2)
 t=max(0,min(1,(z-prof[i][0])/(prof[i+1][0]-prof[i][0])))
 a,b,c,d=[prof[k] for k in [max(0,i-1),i,i+1,min(i+2,len(prof)-1)]]
 def evalk(k):
  l=(c[0]-b[0]);m=l*(c[k]-a[k])/(c[0]-a[0]);n=l*(d[k]-b[k])/(d[0]-b[0])
  return mix(b[k],c[k],t*t*(3-2*t))+t*(1-t)*((1-t)*m-t*n)
 return [evalk(j) for j in [1,2,3]]
def depth(x,z):
 w,f,b=section(z);u=min(abs(x)/w,1);v=sqrt(1-u*u);a=abs(x)
 d=(f+b)/2+(f-b)/2*v*(1+.31*u*u*ga(z-8,7))
 # Projected bridge, rounded tip and nostril wings, orbital recesses, cheeks and lips.
 d+=v*(.56*ga(x,.77)*ga(z-7.25,2.12)+1.16*ga(x,.74)*ga(z-5.76,.76)+.36*ga(a-.64,.40)*ga(z-5.49,.34)
     -.25*ga(a-3.2,1.85)*ga(z-8.6,1.17)+.21*ga(a-4.0,1.74)*ga(z-6.5,1.2)
     +.34*ga(x,1.85)*ga(z-3.55,1.14)+.08*ga(x,1.58)*ga(z-3.73,.26)+.135*ga(x,1.32)*ga(z-3.14,.27)-.12*ga(x,1.65)*ga(z-2.55,.26))
 return d
def tint(p,i,j):
 x,z,d=p;a=abs(x);c=rgb('efa376')
 c=mix(c,rgb('c47755'),.56*smooth(5,7.5,a)+.65*smooth(11.5-1.2*smooth(1,5,a),15.5-2*smooth(1,6,a),z))
 c=mix(c,rgb('e67158'),.55*ga(a-4.25,2.2)*ga(z-6.47,1.06)+.46*ga(x,.99)*ga(z-5.7,.63))
 c=mix(c,rgb('a74c3c'),.5*ga(a-3.48,2.24)*ga(z-9.38,1.04)+.44*ga(x,.85)*ga(z-5.21,.23))
 c=mix(c,rgb('c35245'),.78*ga(x,1.7)*ga(z-3.52,.51))
 return mix(rgb('a65840'),c,smooth(-2,4,d))
rows=[]
for j in range(111):
 z=mix(-.16,20.04,j/110);w,f,b=section(z)
 rows.append([(w*sin(a),z,depth(w*sin(a),z) if cos(a)>0 else (f+b)/2+(f-b)/2*cos(a)) for a in [tau*i/152 for i in range(152)]])
grid(rows,tint,True,True);finish('Skin')
def lathe(prof,col,n=64):
 grid([[(w*sin(i*tau/n),z,d+r*cos(i*tau/n)) for i in range(n)] for z,w,d,r in prof],col,True,True)
lathe([(-5.4,3.86,-.18,3.65),(-4,3.42,-.48,3.53),(-2,3.14,-.72,3.55),(1.1,3.2,-1,3.98),(4.3,4.22,-1.28,4.65),(6,4.66,-.9,5.2)],lambda p,i,j:mix(rgb('f2a876'),rgb('a65337'),smooth(-4,1,p[1])))
for s in (-1,1):
 ball((s*7.48,6.63,.54),(1.28,2.02,.73),'e49a6c',24,16)
 ball((s*7.86,6.86,1.06),(.76,1.36,.29),'b95f46')
 line([(s*x,z,d,r) for x,z,d,r in [(7.4,5.05,1,.09),(8.17,5.94,1.1,.18),(8.6,7.58,1.1,.22),(8.06,8.32,1.13,.18),(7.35,7.9,1.23,.04)]],'f7b887')
 line([(s*x,z,1.37,r) for x,z,r in [(7.35,6.22,.1),(7.91,6.54,.16),(8.09,7.52,.04)]],'eb9567')
finish('Neck and ears')
def track(P,c,offset=.04,fn=depth,n=28):
 line([(x,z,fn(x,z)+offset,r) for x,z,r in P],c,n=n)
def patch(fn,c,n,m,rev=False):
 grid([[fn(i/n,j/m) for i in range(n+1)] for j in range(m+1)],c,rev=rev)
def spot(x,z,w,h,d,col,n=12):
 ball((x,z,d),(w,h,.014),col,n,6)
def eyes(t):
 a=sin(pi*t)**.78 if t>0 and t<1 else 0
 y=8.09+.61*t
 return y-.58*a,y+1.31*a
def ocular(x,z):
 t=max(0,min(1,(abs(x)-1.49)/4.08));lo,hi=eyes(t)
 return depth(x,z)+.047+.42*max(0,(hi-z)*(z-lo))
for s in (-1,1):
 def white(u,v):
  x=s*(1.49+4.08*u);z=mix(*eyes(u),v);return (x,z,ocular(x,z))
 patch(white,lambda p,i,j:mix(rgb('fff5df'),rgb('b38275'),smooth(.58,1,j/14)*.69),36,14,s<0)
finish('Porcelain',False)
for s in (-1,1):
 # Iris is clipped against the actual eyelid curves on the corneal surface.
 def iris(u,v):
  x=3.36+1.08*(2*u-1);r=1.28*sqrt(max(0,1-(2*u-1)**2));a,b=eyes((x-1.49)/4.08)
  z=mix(max(a,8.8-r),min(b,8.8+r),v);return s*x,z,ocular(x,z)+.027
 def ic(p,i,j):
  x,z,d=p;u=(abs(x)-3.36)/1.08;v=(z-8.8)/1.28;r=hypot(u,v);a=atan2(v,u)
  c=mix(rgb('9ff0cb'),rgb('117773'),smooth(-1,.18,v));c=mix(c,rgb('132635'),smooth(-.15,.51,v))
  c*=.91+.09*cos(29*a+sin(4*a))+.04*cos(63*a)
  c=mix(c,rgb('101c27'),smooth(.78,.96,r));c=mix(c,rgb('16212a'),smooth(.48,.37,hypot(u,v*.77)))
  return c
 patch(iris,ic,36,22,s<0)
finish('Lagoon',False)
for s in (-1,1):
 for x,z,w,h,c in [(s*3.36-.46,9.1,.225,.185,'fffef8'),(s*3.36+.59,8.44,.087,.104,'ffffec'),(s*3.36+.33,7.98,.117,.064,'c5ffea')]:
  spot(x,z,w,h,ocular(x,z)+.07,c)
finish('Glimmer')
for s in (-1,1):
 def lid(t,top):
  x=s*(1.49+4.08*t);z=eyes(t)[top]
  return x,z+.055*top,.012+(.09+.175*t if top else .032)*sin(t*pi)**.52
 line([(x,z,ocular(x,z-.055)+.055,r) for x,z,r in [lid(i/30,1) for i in range(31)]]+[(s*6.06,9.13,depth(s*6.06,9.13)+.15,.008)],'32171b',n=52)
 track([lid(i/24,0) for i in range(25)],'74372a',.076)
 for t in [.80,.89,.95]:
  x,z,r=lid(t,1);track([(x,z,.109),(x+.31*s,z+.146,.076),(x+.53*s,z+.39,.006)],'2a181a',.125,n=10)
 track([(s*x,z,r) for x,z,r in [(1.65,8.91,.004),(2.7,9.87,.044),(4,10.08,.041),(5.25,9.55,.004)]],'a4553b',.059)
 track([(s*x,z,r) for x,z,r in [(1.46,10.59,.04),(2.22,11.09,.23),(3.5,11.4,.256),(4.71,11.34,.165),(5.94,10.83,.012)]],'542a24',.06)
 track([(s*x,z,r) for x,z,r in [(.32,5.29,.008),(.58,5.38,.057),(.84,5.31,.012)]],'995035',.025)
 for _ in range(22):
  x=s*rng.uniform(.59,5.65);z=rng.gauss(6.62,.36);r=rng.uniform(.025,.09)
  spot(x,z,r,r*.82,depth(x,z)+.014,rng.choice(['b26546','bb6846','cc7952']),8)
spot(-.11,5.98,.143,.065,depth(-.11,5.98)+.019,'ffd69e')
# A slight asymmetry at the lifted corner of the smile.
def smile(t):
 x=4.57*(t-.5);z=3.54+.45*(abs(2*t-1)**2.1)+.09*t
 return x,z-.295*sin(pi*t),z+.032*sin(pi*3*t)
def lips(u,v):
 x,a,b=smile(u);z=mix(a,b,v);return x,z,depth(x,z)+.036
patch(lips,lambda p,i,j:'fff1cf' if j>=4 else '742f29',48,8)
for k in (1,2):
 track([(smile(i/32)[0],smile(i/32)[k],.032+(.047 if k==2 else .009)*sin(pi*i/32)) for i in range(33)],'63251e' if k==2 else 'b3543b',.072,n=38)
for s in (-1,1):track([(s*1.89,3.88+.05*s,.045),(s*2.23,4.017+.046*s,.087),(s*2.45,4.17+.046*s,.008)],'6a3023',.068,n=10)
track([(-.67,2.993,.008),(-.15,2.925,.067),(.41,2.97,.01)],'ffd29c',.04)
finish('Expression',False)

exec(compile((base/'hair.py').read_text(encoding='utf-8-sig'), 'hair.py','exec'))
