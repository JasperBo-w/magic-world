"""The courier's atlas. Local coordinates are millimetres, Y up, +Z on the face."""
import bpy,bmesh,ast
from math import *
from mathutils import Vector as V
helpers={'mix','rgb','smooth','spline','sample','finish','grid','strand','ball','ga'}
tree=ast.parse((out.parent/'model.py').read_text(encoding='utf-8-sig'))
tree.body=[node for node in tree.body if isinstance(node,ast.FunctionDef) and node.name in helpers]
exec(compile(tree,'model.py','exec'))
vs,fs,cs=[],[],[]
parts=[]
def part(name):
    vs[:]=[(x*.1,y*.1,z*.1) for x,y,z in vs]
    finish(name)
    obj=sc.objects[name]
    parts.append(obj)
    mat=obj.data.materials[0].node_tree.nodes.get('Principled BSDF')
    if 'gold' in name:mat.inputs['Metallic'].default_value=.43;mat.inputs['Roughness'].default_value=.38
    for p in obj.data.polygons:
        if len(p.vertices)>5:p.use_smooth=False
def frame(x,y,w,h,r,n=5):
    return [(x+sx*(w-r)+r*cos(a),y+sy*(h-r)+r*sin(a)) for k,(sx,sy) in enumerate([(1,1),(-1,1),(-1,-1),(1,-1)]) for a in [(k+j/n)*pi/2 for j in range(n+1)]]
def slab(x,y,z,w,h,d,r,c,edge=1):
    e=min(d*.86,edge)
    grid([[(u,v,z+t) for u,v in frame(x,y,w-l,h-l,max(.2,r-l))] for l,t in
        [(e,-d),(.21*e,-d+.32*e),(0,-d+e),(0,d-e),(.21*e,d-.32*e),(e,d)]],
        lambda p,i,j:rgb(c)*[.72,.84,1,.98,1.19,1][j],True,True)
def wire(points,r,c,z=None,closed=False,m=6):
    P=[V((p[0],p[1],z) if z!=None else p) for p in points]
    rows=[]
    for j,p in enumerate(P):
        t=(P[(j+1)%len(P) if closed else min(j+1,len(P)-1)]-P[j-1 if closed or j else 0]).normalized()
        u=V((0,0,1))
        if abs(u.dot(t))>.97:u=V((0,1,0))
        v=t.cross(u).normalized();u=v.cross(t)
        rows.append([p+r*(u*cos(i*tau/m)+v*sin(i*tau/m)) for i in range(m)])
    grid(rows+[rows[0]] if closed else rows,c,True,False)
def plaque(path,z,col):
    # Relief facets give the gold leaf a light and a shade side.
    x=sum(p[0] for p in path)/len(path);y=sum(p[1] for p in path)/len(path)
    a=len(vs);vs.append((x,y,z+.43));cs.append(rgb(col)*1.19)
    for xx,yy in path:vs.append((xx,yy,z));cs.append(rgb(col)*(.82+.26*(xx<x)))
    for j in range(len(path)):fs.append((a,a+1+j,a+1+(j+1)%len(path)))
def star(x,y,r,z=25.5,c='f4c46a',n=4):
    plaque([(x+R*cos(i*pi/n),y+R*sin(i*pi/n)) for i in range(n*2)
        for R in [r*(.225 if i%2 else (.58 if i%4 and n==8 else 1))]],z,c)
def hoop(x,y,r,z,w,c,n=56):
    wire([(x+r*cos(tau*i/n),y+r*sin(tau*i/n)) for i in range(n)],w,c,z,True)
gold='eab457';light='ffe195';deep='ae6730'
# Hand-bound, stepped fore-edge. Separate signatures and two pastedowns.
slab(1,0,0,103,136,19,3,'c99c68',.7)
for j in range(16):
    slab(1,0,-17.7+j*2.36,103.23+.32*sin(j*5),136.2+.24*cos(j*2),1.13,3,
        ['f8d9a3','e8c18d','ffdea4','f1cd96'][j%4],.18)
for s in (-1,1):
    slab(1,0,21.85*s,108,141,3.35,7,'174e50',1.42)
    slab(2,0,18.75*s,105,138,.62,4,'845430',.24)
    wire([(-90,-139),(-90,139)],1.06,'0d3438',25.02*s)
    wire([(-87,-139),(-87,139)],.44,'327474',25.23*s)
# Rounded spine, raised bands, turned-in ends.
def binding(y0,y1,R,col):
    grid([[(-97+r*cos(a),y,r*sin(a)) for a in [pi/2+pi*i/28 for i in range(29)]]
        for y,r in [(y0,R-1.4),(y0+1.1,R),(y1-1.1,R),(y1,R-1.4)]],col,False,True)
binding(-141,141,25.2,'154648')
for y in [-121,-97,87,119]:binding(y-3.2,y+3.2,26.5,'246061')
# Satin ribbon emerging from the bottom between pages.
grid([[(x+w*t,y+trim*abs(t),z+1.1*cos(t*pi)) for t in [-1,-.5,0,.5,1]]
    for x,y,z,w,trim in [(-67,-133,2,9,0),(-67,-145,3,9,0),(-68,-157,6,9,0),(-71,-174,7,9,0),(-74,-186,5,9,-8)]],
    lambda p,i,j:rgb('a62d28')*(.76+.35*sin(i*1.27+.2*j)))
part('Atlas | ocean calfskin')
# A saddle-leather wrap, folded tongue and keeper.
for s in (-1,1):
    slab(-.5,-9,s*27,109.5,13.5,2.15,3,'723a23',.86)
    for d in [-1,1]:
        wire([(-106,-9+d*10.55),(107,-9+d*10.55)],.53,'b77542',s*29.03)
        wire([(-106,-9+d*12.3),(107,-9+d*12.3)],.42,'472528',s*28.85)
grid([[(-96+29.24*cos(a),y,29.24*sin(a)) for a in [pi/2+pi*i/28 for i in range(29)]] for y in (-22.5,4.5)],'733e29')
slab(109.6,-9,0,2.45,13.5,28.45,1.4,'67321f',.9)
slab(22,-9,30.5,35,10.3,1.43,4,'88462a',.7)
plaque([(54,-19),(64,-9),(54,1),(48,-9)],31.7,'8b472b')
slab(40,-9,32.15,3.65,12.6,1.55,1.6,'512726',.68)
for x in [-39,-25,9,24,51]:ball((x,-9,32.02 if x>0 else 29.21),(1.63,1.61,.48),'361b18',9,4)
# The carrying loop lies along the upper spine, away from the fingers.
loop=[(-119,114,7),(-134,104,3),(-142,86,-4),(-147,43,-6),(-143,14,-3),(-135,1,0),(-120,-7,4)]
strand([(*p,6.8) for p in loop],'6e3927',axis=(0,0,1),n=42,m=8,ratio=.34)
for side in [-1,1]:strand([(x-1.46,y,z+side*4.7,.44) for x,y,z in loop],'d19455',axis=(0,0,1),n=36,m=5)
part('Atlas | Saddle strap')
# Gold corner tooling, two orbit rings and a compass rose.
for s in (-1,1):
    for w,h,r,th in [(91,133,4,.92),(87.9,130,3,.35)]:
        wire(frame(7,0,w,h,r),th,gold,25.43*s,True)
    for a in [-1,1]:
        for b in [-1,1]:
            def corner(x,y):return (7+a*(90-x),b*(133-y))
            for q in [[(1,24),(6,16),(6,8),(14,8),(20,4),(25,1)],[(3,16),(10,15),(15,10),(15,4)]]:
                wire([corner(*p) for p in q],.82,gold,25.55*s)
            star(*corner(8,8),4.2,25.62*s,light)
            star(*corner(15,15),2.45,25.52*s,gold)
    hoop(7,39,58,25.47*s,.54,gold,86)
    hoop(7,39,39,25.44*s,.43,'c49550')
    for j in range(36):
        a=j*tau/36
        star(7+48*cos(a),39+48*sin(a),2.5 if j%3==0 else 1.02,25.51*s,light)
    star(7,39,32,25.63*s,gold,8)
    star(7,39,19,26.06*s,light)
    for x,y,r in [(-51,39,4.6),(65,39,4.6),(7,97,7.4),(-8,106,2),(24,110,3),(17,119,1.8),(7,-50,5)]:
        star(x,y,r,25.67*s,light)
    # Open folio with fanned pages and laurel sprigs.
    for side in (-1,1):
        for j in range(4):
            wire([(7+side*(1+39*t),-98+4*j+7*sin(pi*t)+1.7*t-j*1.55*t) for t in [i/14 for i in range(15)]],.94,gold,25.6*s)
        wire([(7,-99),(7+side*9,-96),(7+side*44,-100),(7+side*36,-84)],1.18,gold,25.6*s)
        wire([(7+side*43,-91),(7+side*57,-80),(7+side*65,-66),(7+side*67,-51)],.75,gold,25.54*s)
        for j in range(6):
            x=7+side*(47+4.7*j-.23*j*j);y=-88+j*6.7
            a=(.47 if j%2 else 2.17)
            dx=side*cos(a)*12;dy=sin(a)*12
            plaque([(x,y),(x+dx*.43-2.1,y+dy*.46+dx*.14),(x+dx,y+dy),(x+dx*.57+2.1,y+dy*.56-dx*.14)],25.53*s,gold)
for y in [-121,-97,87,119]:
    wire([(-97+26.62*cos(a),y,26.62*sin(a)) for a in [pi/2+j*pi/22 for j in range(23)]],.62,gold)
for y in [-7,114]:
    hoop(-121,y,7.75,8,2.34,gold,18)
    ball((-114,y,10),(4,4,3),light,12,6)
wire(frame(0,-9,22,17,6),2.73,deep,33.5,True,9)
wire(frame(0,-9,22,17,6),2.12,gold,34.86,True,9)
wire([(-23,-9,35),(-13,-9,37),(-6,-9,35)],2.02,light)
for x in (-56,83):ball((x,-9,29.5),(3.05,3.05,1.64),gold,12,6)
wire([(111,7,-15),(114,9,-15),(114,9,15),(111,7,15)],1.9,gold)
part('Atlas | gold leaf')
