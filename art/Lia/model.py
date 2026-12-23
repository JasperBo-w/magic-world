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
prof=[(-.16,.18,6.04,5.82),(.05,1.18,6.65,4.97),(.65,2.38,6.93,3.26),(1.55,3.76,7.04,1.09),(2.7,5.18,7.21,-1.68),(4.25,6.55,7.55,-4.92),(5.9,7.24,7.82,-7.35),(7.8,7.59,7.76,-8.9),(9.1,7.62,7.81,-9.7),(10.45,7.72,8.13,-10.14),(12.1,7.84,8.11,-10.3),(14.2,7.79,7.68,-10.13),(16.3,7.03,6.4,-9.15),(18.2,5.28,4.64,-7.21),(19.55,3,2.37,-4.9),(20.04,.12,-1.1,-1.42)]
def section(z):
 i=next((j for j in range(len(prof)-1) if prof[j+1][0]>=z),len(prof)-2)
 t=max(0,min(1,(z-prof[i][0])/(prof[i+1][0]-prof[i][0])))
 a,b,c,d=[prof[k] for k in [max(0,i-1),i,i+1,min(i+2,len(prof)-1)]]
 def evalk(k):
  l=(c[0]-b[0]);m=l*(c[k]-a[k])/(c[0]-a[0]);n=l*(d[k]-b[k])/(d[0]-b[0])
  return mix(b[k],c[k],t*t*(3-2*t))+t*(1-t)*((1-t)*m-t*n)
 return [evalk(j) for j in [1,2,3]]
# Sagittal landmarks from the design, sampled with a slope-limited cubic.
# Give the lip roll a continuous surface right into the base of the nose.
outline=[(-.16,6.04),(.05,6.65),(.63,6.93),(1.45,7.0),(2.16,7.12),
 (2.66,7.29),(2.94,7.43),(3.18,7.61),(3.44,7.67),(3.68,7.88),
 (3.92,7.99),(4.26,7.94),(4.68,7.98),(5.08,8.23),(5.51,8.74),
 (5.95,9.205),(6.075,9.25),(6.21,9.215),(6.42,9.08),(7.04,8.64),(7.85,8.23),
 (8.53,8.05),(9.28,8.1),(10.4,8.23),(11.8,8.14)]
def profile(z):
 i=next((j for j in range(len(outline)-1) if outline[j+1][0]>=z),len(outline)-2)
 def slope(k):
  if k==0 or k==len(outline)-1:return 0
  a,b,c=outline[k-1:k+2]
  p=(b[1]-a[1])/(b[0]-a[0]);q=(c[1]-b[1])/(c[0]-b[0])
  return 2*p*q/(p+q) if p*q>0 else 0
 (lo,a),(hi,b)=outline[i:i+2];t=max(0,min(1,(z-lo)/(hi-lo)))
 return mix(a,b,t*t*(3-2*t))+(hi-lo)*t*(1-t)*((1-t)*slope(i)-t*slope(i+1))
def depth(x,z):
 w,f,b=section(z);u=min(abs(x)/w,1);v=sqrt(1-u*u);a=abs(x)
 d=(f+b)/2+(f-b)/2*v*(1+.31*u*u*ga(z-8,7))
 width=1.37-.63*smooth(4.72,5.95,z)+.22*smooth(6.1,8.6,z)
 d+=v*((profile(z)-f)*ga(x,width)*(1-smooth(10.4,11.8,z))
     +.24*ga(a-.67,.36)*ga(z-5.53,.34)
     -1.19*ga(a-3.52,2.74)*ga(z-8.7,1.72)
     -1.15*smooth(1.56,5.64,a)*ga(z-8.85,2.72)
     -.25*ga(a-1.58,1.09)*ga(z-8.42,1.03)
     +.15*ga(a-4.0,1.74)*ga(z-6.48,1.1)
     -.82*smooth(.5,3.2,a)*ga(a-2.55,2.8)*ga(z-3.88,1.89))
 return d
def tint(p,i,j):
 x,z,d=p;a=abs(x);c=rgb('efa376')
 c=mix(c,rgb('c47755'),.56*smooth(5,7.5,a)+.65*smooth(11.5-1.2*smooth(1,5,a),15.5-2*smooth(1,6,a),z))
 c=mix(c,rgb('e67158'),.55*ga(a-4.25,2.2)*ga(z-6.47,1.06)+.36*ga(x,.99)*ga(z-5.95,.63))
 c=mix(c,rgb('a74c3c'),.47*ga(a-3.48,2.24)*ga(z-9.38,1.04)+.32*ga(x,.85)*ga(z-5.32,.23))
 c=mix(c,rgb('c35245'),.78*ga(x,1.7)*ga(z-3.52,.51))
 return mix(rgb('a65840'),c,smooth(-2,4,d))
rows=[]
# Avoid nearly coincident rings where profile and uniform samples meet.
levels=[p[0] for p in outline]
for z in [i*.075 for i in range(37,91)]+[mix(-.16,20.04,j/110) for j in range(111)]:
 if all(abs(z-y)>.039 for y in levels):levels.append(z)
for z in sorted(levels):
 w,f,b=section(z)
 rows.append([(w*sin(a),z,depth(w*sin(a),z) if cos(a)>0 else (f+b)/2+(f-b)/2*cos(a)) for a in [tau*i/152 for i in range(152)]])
grid(rows,tint,True,True);finish('Skin')
def lathe(prof,col,n=64):
 grid([[(w*sin(i*tau/n),z,d+r*cos(i*tau/n)) for i in range(n)] for z,w,d,r in prof],col,True,True)
lathe([(-5.4,3.86,-1.46,3.65),(-4,3.42,-1.53,3.53),(-2,3.14,-1.6,3.55),(-.3,3.12,-1.71,3.77),(1.28,3.25,-1.57,4.12),(4.3,4.22,-1.28,4.65),(6,4.66,-.9,5.2)],lambda p,i,j:mix(rgb('f2a876'),rgb('a65337'),smooth(-3.6,1,p[1])))
for s in (-1,1):
 # A cupped auricle. Its upper edge leans outward and toward the nape.
 def ear(u,v,h):
  return (s*(7.6+.47*u+.16*v+h),6.91+v,-.96-u-.30*v+.39*h)
 rings=[]
 for radius,height in [(.01,.14),(.39,.15),(.56,.29),(.7,.53),(.84,.67),(.96,.52),(1,.28),(.89,-.18),(.01,-.58)]:
  rings.append([ear(1.46*radius*cos(t)*(.88+.17*sin(t)),2.36*radius*sin(t),height)
    for t in [tau*i/48 for i in range(48)]])
 grid(rings,lambda p,i,j:['a54c36','ae5237','cc704c','ef9a64','ffc18a','ed9868','ca744a','aa513a','9b4634'][j],True,True)
 for points in [[(-.75,-1.14,.53,.14),(.02,-.56,.45,.19),(.29,.35,.47,.17),(-.22,1.28,.55,.055)],
                [(.17,.12,.45,.18),(.57,.47,.51,.12),(.72,.86,.54,.03)],
                [(-.9,.22,.57,.05),(-.64,-.14,.54,.21),(-.58,-.57,.51,.08)]]:
  strand([(*ear(u,v,h),r) for u,v,h,r in points],'ed9564',axis=(1,0,0),n=15)
finish('Neck and ears')
def track(P,c,offset=.04,fn=depth,n=28):
 line([(x,z,fn(x,z)+offset,r) for x,z,r in P],c,n=n)
def patch(fn,c,n,m,rev=False):
 grid([[fn(i/n,j/m) for i in range(n+1)] for j in range(m+1)],c,rev=rev)
def spot(x,z,w,h,d,col,n=12):
 ball((x,z,d),(w,h,.014),col,n,6)
def eyes(t):
 a=sin(pi*t)**.78 if t>0 and t<1 else 0
 y=8.09+.61*t-.17*sin(pi*t)
 return y-.58*a,y+1.31*a
def ocular(x,z):
 t=max(0,min(1,(abs(x)-1.49)/4.08));lo,hi=eyes(t)
 return depth(x,z)+.051+.46*max(0,(hi-z)*(z-lo))+.057*sin(pi*t)*smooth(lo,hi+.001,z)
for s in (-1,1):
 def white(u,v):
  x=s*(1.49+4.08*u);z=mix(*eyes(u),v);return (x,z,ocular(x,z))
 patch(white,lambda p,i,j:mix(rgb('fff5df'),rgb('b38275'),smooth(.58,1,j/14)*.69),36,14,s<0)
finish('Porcelain',False)
for s in (-1,1):
 # Iris is clipped against the actual eyelid curves on the corneal surface.
 def iris(u,v):
  x=3.36+1.08*(2*u-1);r=1.28*sqrt(max(0,1-(2*u-1)**2));a,b=eyes((x-1.49)/4.08)
  z=mix(max(a,8.66-r),min(b,8.66+r),v);return s*x,z,ocular(x,z)+.027
 def ic(p,i,j):
  x,z,d=p;u=(abs(x)-3.36)/1.08;v=(z-8.66)/1.28;r=hypot(u,v);a=atan2(v,u)
  c=mix(rgb('9ff0cb'),rgb('117773'),smooth(-1,.18,v));c=mix(c,rgb('132635'),smooth(-.15,.51,v))
  c*=.91+.09*cos(29*a+sin(4*a))+.04*cos(63*a)
  c=mix(c,rgb('101c27'),smooth(.78,.96,r));c=mix(c,rgb('16212a'),smooth(.48,.37,hypot(u,v*.77)))
  return c
 patch(iris,ic,36,22,s<0)
finish('Lagoon',False)
for s in (-1,1):
 for x,z,w,h,c in [(s*3.36-.46,8.96,.225,.185,'fffef8'),(s*3.36+.59,8.30,.087,.104,'ffffec'),(s*3.36+.33,7.84,.117,.064,'c5ffea')]:
  spot(x,z,w,h,ocular(x,z)+.07,c)
finish('Glimmer')
for s in (-1,1):
 def lid(t,top):
  x=s*(1.49+4.08*t);z=eyes(t)[top]
  return x,z+.055*top,.012+(.09+.175*t if top else .032)*sin(t*pi)**.52
 line([(x,z,ocular(x,z-.055)+.045,r) for x,z,r in [lid(i/30,1) for i in range(31)]]+[(s*6.06,9.13,depth(s*6.06,9.13)+.15,.008)],'32171b',n=52)
 def lash(u,v):
  x,z,r=lid(u,1);a=sin(pi*u)**.68
  return x,z+.055*a*v,ocular(x,z-.055)+.035+v*.32*a
 patch(lash,'32171b',36,3,s>0)
 track([lid(i/24,0) for i in range(25)],'74372a',.076)
 for t in [.80,.89,.95]:
  x,z,r=lid(t,1);track([(x,z,.109),(x+.31*s,z+.146,.076),(x+.53*s,z+.39,.006)],'2a181a',.125,n=10)
 track([(s*x,z,r) for x,z,r in [(1.65,8.91,.004),(2.7,9.87,.044),(4,10.08,.041),(5.25,9.55,.004)]],'a4553b',.059)
 track([(s*x,z,r) for x,z,r in [(1.46,10.59,.04),(2.22,11.09,.23),(3.5,11.4,.256),(4.71,11.34,.165),(5.94,10.83,.012)]],'542a24',.06)
 track([(s*x,z,r) for x,z,r in [(.38,5.37,.008),(.59,5.45,.041),(.81,5.39,.009)]],'995035',.021)
 for _ in range(22):
  x=s*rng.uniform(.59,5.65);z=rng.gauss(6.62,.36);r=rng.uniform(.025,.09)
  spot(x,z,r,r*.82,depth(x,z)+.014,rng.choice(['b26546','bb6846','cc7952']),8)
spot(-.11,6.17,.128,.053,depth(-.11,6.17)+.012,'ffd69e')
# A slight asymmetry at the lifted corner of the smile.
def smile(t):
 x=4.57*(t-.5);z=3.66+.39*(abs(2*t-1)**2.1)+.07*t
 return x,z-.20*sin(pi*t),z+.022*sin(pi*3*t)
def lips(u,v):
 x,a,b=smile(u);z=mix(a,b,v);return x,z,depth(x,z)+.036
patch(lips,lambda p,i,j:'fff1cf' if j>=4 else '742f29',64,8)
for k in (1,2):
 def lipEdge(u,v):
  x,z=smile(u)[0],smile(u)[k]
  z+=(2*v-1)*(.041+(.031 if k==2 else .005)*sin(pi*u)+.03*abs(2*u-1)**6)
  return x,z,depth(x,z)+.044
 patch(lipEdge,'63251e' if k==2 else 'af523c',64,4)
for s in (-1,1):track([(s*2.04,4.005+.035*s,.034),(s*2.25,4.08+.035*s,.066),(s*2.41,4.21+.035*s,.008)],'6a3023',.044,n=10)
finish('Expression',False)

exec(compile((base/'hair.py').read_text(encoding='utf-8-sig'), 'hair.py','exec'))
