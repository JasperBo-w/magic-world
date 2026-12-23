"""Lia, travelling uniform. Drawing coordinates: centreline X, down Y, forward D.
One design unit = 1.8 mm. All construction surfaces follow the three-view sheet.
Run in Blender, background mode. The approved head file is only opened for reading.
"""
from pathlib import Path
from math import *
import ast, bpy, bmesh
from mathutils import Vector as V

out = Path(__file__).resolve().parent
base = out.parent
bpy.ops.wm.open_mainfile(filepath=str(base/'Lia.blend'))
bpy.context.preferences.filepaths.save_version=0
sc=bpy.context.scene
for ob in sc.objects:
    ob.location.z += (967-145)*.0018
# Reuse only the existing mesh primitives, without running the head generator.
helpers={'mix','rgb','smooth','spline','sample','finish','grid','strand','ball','ga'}
tree=ast.parse((base/'model.py').read_text(encoding='utf-8-sig'))
tree.body=[node for node in tree.body if isinstance(node,ast.FunctionDef) and node.name in helpers]
exec(compile(tree,'model.py','exec'))
import numpy as np
def sample(P,n):
    P=np.asarray(P,dtype=float)
    values=[spline(P,j/n) for j in range(n+1)]
    return list(map(V,values)) if P.shape[1]==3 else values
vs,fs,cs=[],[],[]
def part(name):
    vs[:]=[(.18*x,.18*(967-y),.18*d) for x,y,d in vs]
    finish(name)

def angles(n):return (tau*i/n for i in range(n))
def sp(x,p):return copysign(abs(x)**p,x)
def tube(P,r,c,n=None,m=7,axis=None):
    if axis is None:
        t=(V(P[1])-V(P[0])).normalized()
        axis=min([(1,0,0),(0,1,0),(0,0,1)],key=lambda a:abs(t.dot(V(a))))
    strand([(*v,r) for v in P],c,n=n or max(6,len(P)*2),m=m,axis=axis)
def ring(o,rx,ry,r,c,tilt=0):
    x,y,d=o
    tube([(x+rx*cos(a)*cos(tilt),y+ry*sin(a),d+rx*cos(a)*sin(tilt)) for a in [i*tau/24 for i in range(25)]],r,c,32,8)
def frame(x,y,d,w,h,r,th,c):
    path=[]
    for i in range(4):
        for j in range(5):
            a=(i+j/4)*pi/2
            path.append((x+([1,-1,-1,1][i]*(w-r)+r*cos(a)),y+([1,1,-1,-1][i]*(h-r)+r*sin(a)),d))
    tube(path+[path[0]],th,c,38,9)
def loft(P,c,n=48,sub=3,warp=None,power=1):
    # height, lateral centre, depth centre, half-width, half-depth
    rows=[]
    for j,(y,x,d,w,h) in enumerate(sample(P,(len(P)-1)*sub)):
        row=[]
        for a in angles(n):
            k=1 if warp is None else warp(y,a)
            row.append((x+w*k*sp(sin(a),power),y,d+h*k*sp(cos(a),power)))
        rows.append(row)
    grid(rows,c,True,True)
def tint(c,f):return rgb(c)*f
gold='dda14e'
brass='a66630'
light='ffd57d'
cream='f8e4cd'
navy='363345'
leather='794534'
edge='45252a'
teal='286564'
def folds(y,a):
    return 1+(.018+.052*ga(y-283,19))*sin(13*a+.041*y+1.6*sin(3*a))+.024*cos(8*a-.033*y)
# Delicate gathered linen shirt. The bib and collar stand proud of the fabric.
shirt=[(163,0,-8,20,20),(179,0,-9,39,29),(193,0,-8,63,39),
       (213,0,-4,68,48),(235,0,1,65,58),(249,0,2,63,61),
       (265,0,1,58,56),(282,0,-1,54,49),(289,0,-2,50,45),(294,0,-2,44,39),(303,0,-2,43,38)]
loft(shirt,lambda p,i,j:tint(cream,(.59+.41*smooth(184,237,p[1]))*(1-.19*ga(p[1]-296,8))*(.93+.11*sin(13*i*tau/96+.041*p[1]+1.6*sin(3*i*tau/96)))),96,4,folds)
# Evaluate front surfaces by interpolating the section at each height.
def section(P,y):
    a,b=0.,1.
    for _ in range(16):
        t=(a+b)/2
        if spline(P,t)[0]<y:a=t
        else:b=t
    return spline(P,(a+b)/2)
def front(P,x,y,power=1):
    _,cx,d,w,h=section(P,y)
    return d+h*max(0,1-abs((x-cx)/w)**(2/power))**(power/2)
shirt=np.array(shirt)
def bib(x,y):
    _,_,d,w,h=section(shirt,y)
    return d+h*folds(y,asin(x/w))*sqrt(1-(x/w)**2)+1.65
grid([[(x,y,bib(x,y)+.55*cos(x*.24)) for x in range(-6,7,2)] for y in range(180,299,2)],'ffedd7')
for s in (-1,1):
    tube([(s*6,y,bib(s*6,y)) for y in range(182,298,3)],.54,'c89974')
    for k in (0,1):
        path=[]
        for y in range(202+10*k,292,3):
            x=s*(14+12*k+sin((y-201)*pi/93)*(4+k*3))
            path.append((x,y,bib(x,y)-1.24))
        tube(path,.41,'cb9f7c')
for y in (210,241,277):
    ball((0,y,bib(0,y)+1),(2.25,3.35,1.5),brass)
    ball((0,y-.5,bib(0,y)+2.1),(1.35,2,1),light)
loft([(148,0,-9,21,24),(155,0,-9,22,25),(167,0,-8,24,26),(173,0,-8,26,27)],cream,96,3,lambda y,a:1+(.062+.02*cos(y*.33))*cos(a*19))
part('Linen | ruffled collar and placket')
for s in (-1,1):
    def gathers(y,a):
        t=(y-225)/160
        return 1+(.042+.11*ga(y-371,24)+.053*ga(y-261,30))*sin(9*a+3*t+1.55*sin(3*a+t))+.045*cos(5*a+t*4)+.014*sin(16*a-t*6)
    puff=[(193,60*s,-8,15,20),(213,70*s,-8,21,26),(249,82*s,-7,25,29),
          (283,92*s,-6,28,32),(315,104*s,-5,32,35),(346,114*s,0,40,41),
          (364,117*s,3,38,39),(381,120*s,6,31,34),(392,125*s,9,20,23),(395,127*s,9,12,16)]
    loft(puff,lambda p,i,j:tint(cream,(.67+.33*smooth(239,287,p[1]))*(1-.25*ga(p[1]-390,13))*(.94+.115*sin(i*tau*9/88+3*(p[1]-225)/160+1.55*sin(3*i*tau/88+(p[1]-225)/160)))),88,4,gathers)
    cuff=[(384,123*s,7,19,21),(389,125*s,8,20,22),(398,129*s,9,17,18),
          (419,139*s,12,12,14),(430,143*s,14,12.5,14),(433,143*s,14,11,12)]
    loft(cuff,navy,44)
    for y,x,d,w,h in [cuff[1],cuff[-2]]:
        loft([(y-1,x,d,w+.25,h+.3),(y+.9,x+.5*s,d,w+.2,h+.4)],'594455',40,1)
    for y,x,d in [(396,132,29),(407,137,28),(419,141,27)]:
        ball((s*x,y,d),(3,3,2),gold)
        ball((s*x-.7,y-.75,d+1.45),(1.05,1.1,.68),light,10,6)
part('Linen | gathered bishop sleeves and button cuffs')
# Relaxed hands. The palm rotates inward; the thumb opposes the four curled fingers.
for s in (-1,1):
    def hand(u,y,v):
        dx=(y-430)*.314
        return (s*(143+dx+.72*u+.694*v),y,14-.694*u+.72*v+min(6,(y-430)*.17))
    def skin(p,i,j):return mix(rgb('e99568'),rgb('f5b382'),.5+.45*sin(i*.42))
    rows=[]
    for y,u,v,w,h in sample([(424,0,0,9.7,8.2),(432,0,0,10,8.7),(442,0,0,11.4,8.2),
                (456,0,0,15.5,8.5),(468,0,0,15.8,7.7),(476,0,-.4,13,5.8),(478,0,-.6,9,3)],4*6):
        rows.append([hand(u+w*sin(a),y+sin(a)*smooth(450,473,y)*-2,v+h*cos(a)) for a in angles(36)])
    grid(rows,skin,True,True)
    # Tapered phalanges, distal joints and small nail plates.
    for i,(u,length,w,spread) in enumerate([(-11.4,39,4.06,-4.1),(-3.8,45,4.22,-1.4),(4.1,42,3.85,1.8),(11.3,33.5,3.36,4.5)]):
        y0=471-i*.8
        def finger(t):
            return V(hand(u+spread*t,y0+length*t,1.3+2.4*sin(t*pi)-t*t*(8.2+i*1.83)))
        pts=[(*finger(t),w*k) for t,k in [(0,1.08),(.24,.95),(.43,.93),(.60,.8),(.72,.81),(.91,.66),(.975,.47),(1,.09)]]
        strand(pts,lambda p,k,j:mix(rgb('f1a878'),rgb('d87a59'),.35*ga(j-21,3)),axis=(.72*s,0,-.694),n=23,m=12,ratio=.91)
        nail=V((.694*s,.22,.72)).normalized()
        strand([(*(finger(t)+nail*w*.58),w*k) for t,k in [(.76,.13),(.8,.44),(.915,.39),(.95,.07)]],'ffbf9b',axis=(.64*s,0,-.768),n=8,m=8,ratio=.21)
    strand([(*hand(u,y,v),w) for u,y,v,w in [(-5,442,-2,6.5),(-11,455,-3,7),(-17,465,-5,5.7),(-20,477,-8,4.6),(-20,486,-10,3.65),(-20,489,-11,.3)]],'eea174',axis=(.64*s,0,-.768),n=22,m=14)
part('Skin | hands')


# The cape is cut open from the clasp to the front corners. Both panels
# share a centre-back seam. The embroidery is traced on the same surface.
def cape(a,t,extra=0):
    # a runs from 0 at the front opening to pi at the spine.
    side=sin(a); back=(1-cos(a))/2
    stop=.56*smooth(.11,1,t)
    phi=a+stop*(1-a/pi)
    # Sleeves carry most of the width near the shoulder.
    w=spline([30,52,82,95,106,117,124],t)
    h=spline([32,39,46,55,65,74,79],t)
    edgeY=235+25*(sin(a)**1.4)+68*back**3-49*sin(a)*back**4
    y=spline([164,171,180,191,207,223,239],t)+(edgeY-239)*t**2.05
    y+=5*(1-back)**7*(1-t)+2.1*sin(5*a)*t**3
    ripple=(.76+1.95*t)*sin(8*a+1.6*t)*sin(a)**.9 + 1.35*sin(14*a-.8*t)*sin(a)
    # Ease the fabric over the rounded upper arm, flatten the embroidered panel.
    x=(w+extra+ripple)*sin(phi)
    d=-8+(h+ripple+extra)*cos(phi)*(1+.19*sin(phi)**2)
    d+=13*(1-back)**3*sin(t*pi/2)+5*cos(phi)*sin(2*a)**2*t
    return x,y,d
for s in (-1,1):
    def cp(a,t,extra=0):
        x,y,d=cape(a,t,extra)
        return s*x,y,d
    def cloth(p,i,j):
        return tint('3c3546',(.84+.13*smooth(0,12,j)+.06*sin(i*.44+j*.03))*(.90+.1*smooth(0,5,i)))
    grid([[cp(pi*i/100,j/36) for i in range(101)] for j in range(37)],cloth)
    # Bound hem, narrow dark facing and inlaid bullion braid.
    for lo,hi,c in [(.944,.979,gold),(.979,1.004,'211f2e')]:
        grid([[cp(pi*i/100,t,.76) for i in range(101)] for t in [lo,(lo+hi)/2,hi]],c)
    for a,r,c in [(0,2.1,'201d2d'),(.032,1.66,gold)]:
        tube([cp(a,j/30,2.3) for j in range(31)],r,c,42,9)
    tube([cp(pi*i/64,1,0) for i in range(65)],1.12,'211e2c',82,7)
    # High split standing collar.
    grid([[(s*w*sin(a),y+drop*(1-a/pi)**5,-8+h*cos(a))
          for a in [cut+(pi-cut)*i/48 for i in range(49)]]
          for y,w,h,cut,drop in [(151,26,27,.19,7),(154,27,29,.18,7),(164,30,31,.09,8),(171,34,33,.014,7),(177,43,37,0,4)]],navy)
    tube([(s*26*sin(a),151+7*(1-a/pi)**5,-8+27*cos(a)) for a in [.19+(pi-.19)*i/32 for i in range(33)]],1.05,'574356')
part('Twill | midnight cape with bound hem')
def stitch(x,y,off=1.45):
    # Invert the back panel using its near-orthogonal warp and weft.
    a=pi-abs(x)/100;t=(y-164)/137
    for _ in range(6):
        X,Y,D=cape(a,t)
        a=min(pi,max(pi*.62,a+(X-abs(x))/max(45,120*t+29*(1-t))))
        t=max(.05,min(1,t+(y-Y)/max(67,70+125*t)))
    X,Y,D=cape(a,t)
    return -copysign(X,x),Y,D-off
def sew(P,r=.8,c=gold):
    tube([stitch(x,y) for x,y in sample(P,16)],r,c,19,6,axis=(0,0,1))
def spark(x,y,r):
    for i in range(8):
        p,q=[stitch(x+sin(a)*l,y+cos(a)*l) for a,l in [(j*pi/4,r*(1 if j%2==0 else .34)) for j in (i,i+1)]]
        k=len(vs);vs.extend([stitch(x,y,3),p,q]);cs.extend(map(rgb,[light,gold,light if i%2 else brass]));fs.append((k,k+1,k+2))
for s in (-1,1):
    for j in range(3):
        sew([(0,249+j*1.4),(s*7,239+j*3),(s*19,234+j*3.5),(s*(27+j*2),236+j*4)],.78)
    sew([(0,253),(s*10,249),(s*23,248),(s*34,251),(s*30,244)],1.18)
    sew([(0,256),(s*6,253),(s*22,252),(s*34,254)],.65)
sew([(-26,218),(-10,205),(5,199),(18,198)],.95)
sew([(-26,218),(-8,210),(4,207),(15,204)],.48)
for x,y,r in [(20,200,8.7),(-36,228,4.5),(-23,202,2.8),(0,220,6.4),(-4,191,3.2),(14,185,2.6),(32,217,2.9),(-27,214,2.6)]:
    spark(x,y,r)
for x,y in [(-13,220),(-13,197),(8,190),(11,218),(30,203),(-20,226),(36,212),(-31,208)]:
    ball(stitch(x,y),(.96,.96,.87),light,8,5)
sew([(0,274),(0,283),(0,294)],1.1)
part('Antique gold | shooting star and open book')
# Gem setting, winged clasp and suspended drop.
for s in (-1,1):
    tube([(s*6,180,46),(s*12,180,46),(s*20,180,44),(s*15,185,46),(s*7,187,46)],1.62,gold)
    ball((s*13,183,40),(2.6,2.2,2.1),brass)
ball((0,184,40),(11.8,14.7,8.7),brass,28,16)
ring((0,183,46),9,12.2,1.85,light)
ring((0,183,48),8.1,10.7,.82,brass)
ring((0,199,45),3.45,5.1,.89,gold)
strand([(0,200,45,.4),(0,203,46,2.8),(0,209,48,.18)],light,n=10,m=7)
part('Sun gold | winged setting')
ball((0,183,47),(7.92,10.57,5.74),lambda p,i,j:mix(rgb('43c3ab'),rgb('10484c'),smooth(191,177,p[1])),32,18)
ball((-2.5,178.9,52.16),(1.9,2.55,.63),'c8fff2')
ball((3.6,187.5,51.78),(.78,1.12,.51),'8dffdd')
part('Jade cabochon')
# High rise and wide split skirts. Each leg is a half pelvis at the waist,
# smoothly opening to a full bell with inset teal godets below the knee.
loft([(292,0,-2,51,47),(294,0,-2,51,47),(309,0,-2,48,45),(331,0,-2,52,47)],navy,64,3,power=.89)
for s in (-1,1):
    P=[(321,25,-2,25,46),(341,28,-3,28,50),(368,34,-5,34,56),
       (399,39,-6,39,59),(425,41,-6,41,57),(448,43,-6,42,54),
       (491,46,-5,44,55),(535,49,-3,47,57),(615,61,-1,58,68),(688,74,0,71,79)]
    def leg(q,a,lift=0):
        y,x,d,w,h=spline(P,q)
        # Flatten the inside of each leg where both panels meet at the rise.
        u=sin(a);v=cos(a)
        rise=1-smooth(392,459,y)
        lateral=x+w*sp(u,.86)
        flat=sp((u+1)*.5,.85)
        high=2*w*flat
        desired=h*sp(sqrt(max(0,1-flat**2)),.84)*copysign(1,v)
        depth=mix(h*sp(v,.86),desired,rise)
        width=mix(lateral,high,rise)
        pleat=.042*cos(8*a+.14*sin(y*.03))+.026*cos(12*a+.3)+.017*sin(5*a+y*.02)
        k=(.78+.22*cos(y*.017))*pleat*(.4+.6*smooth(333,579,y))
        g=smooth(504,685,y)
        z=asin(sin(a))
        wedge=abs(z-.034)
        crease=(1-smooth(.028,.083,abs(wedge-.211*g)))*smooth(489,557,y)
        inset=(1-smooth(.2*g,.2*g+.03,wedge))*smooth(502,550,y)
        depth+=v*(h*k+1.6*crease-2.6*inset+lift) -v*5.4*ga(y-439,13)*ga(width-19,17)
        width+=w*k*u*smooth(0,18,width)
        return (s*width,y+smooth(583,685,y)*(9-15*max(u,0)**2+1.4*cos(7*a)),d+depth)
    P=np.array(P)
    # Each ring has four spans. Both godets share vertices with their borders.
    # Fade the narrow pleat to wool above the knee, keeping the topology continuous.
    rings=[];samples=[]
    for j in range(73):
        q=j/72;y=spline(P,q)[0]
        spread=.013+.2*smooth(502,685,y)+.11*(1-smooth(415,503,y))
        cuts=[.034-spread,.034+spread,pi-.034-spread,pi-.034+spread,tau+.034-spread]
        aa=[mix(cuts[k],cuts[k+1],l/n) for k,n in enumerate([12,50,12,50]) for l in range(n)]
        rings.append([leg(q,a) for a in aa]);samples.append(aa)
    def wool(p,i,j):
        a=samples[j][i];y=p[1];k=i%62
        shade=(.96+.07*sin(a*8)+.045*cos(a*12))*(1-.27*ga(y-331,14)-.24*ga(abs(p[0]),24)*ga(y-445,30))
        c=tint('39384a',shade)
        if k<=12:
            panel=tint('357471',.55+.45*sin(pi*k/12))
            c=mix(c,panel if 0<k<12 else rgb('1c1c2b'),smooth(498,532,y))
        return c
    grid(rings,wool,True,True)
    for i in (0,12,62,74):
        tube([row[i] for row in rings[50:]],.72,'211f30',32,6)
    for side in (0,pi):
        tube([leg(j/50,side-.63*cos(side),.4) for j in range(4,51)],.55,'242331',58,6)
    tube(rings[-1]+[rings[-1][0]],.93,'242233',135,6)
    loft([(655,71*s,0,26,29),(684,72*s,-1,28,29),(717,74*s,-4,28,30),(743,76*s,-6,26,28),
          (788,80*s,-6,20,22),(819,82*s,-6,18,20)],lambda p,i,j:tint('352e3c',.58+.39*smooth(687,735,p[1])),44,4)
part('Wool | divided culottes, godets and stockings')

# Double belt and brass tongue. The diagonal baldric takes the weight of the pouch.
def belt(a,j,lower=False,lift=0):
    y=(321-13*sin(a)-4*cos(a)+17*j) if lower else (305+21*j+1.4*sin(a))
    w=51+.19*(y-311)+lift-(1.6 if lower else 0)
    return (w*sp(sin(a),.89),y,-2+(w*.923+1.3)*sp(cos(a),.89))
for lower in (True,False):
    grid([[belt(a,t,lower,r) for a in angles(88)] for t,r in [(0,-.5),(0,1),(.085,2),(.5,2.3),(.92,2),(1,1),(1,-.5)]],
         lambda p,i,j:[edge,'61352a','935c41',leather,'865238','64352a',edge][j],True)
    for t in (.15,.84):
        tube([belt(i*tau/92,t,lower,2.22) for i in range(93)],.39,'be8053',99,5)
for a in (-1.06,.62,1.18,2.67,-2.45):
    grid([[belt(a+(i-3)*.031,j/6,False,2.95 if j in range(0,7) else -.7) for i in range(7)] for j in range(-1,8)],'64382d')
frame(8,315,51,13,12,3,2.86,edge)
for x in (-21,-14,-7,9):
    ball((x,315,48.9-.005*x*x),(1.45,1.5,1.25),edge,10,7)
part('Saddle leather | crossed belts')
frame(8,315,54,13,11.5,3,2.01,gold)
tube([(-6,315,55),(0,315,56),(5,315,55.5)],1.6,light)
part('Sun gold | buckle')
# Shaped leather satchel on her right hip. Local x follows the belt tangent.
def bag(u,y,v):
    return (-61+.807*u+.59*(345-y)*.24-.59*v,y,45+.59*u+.807*v+(y-345)*.13)
def bagsection(profile,col):
    grid([[bag(w*sp(sin(a),.35),y,d+h*sp(cos(a),.39)) for a in angles(40)] for y,w,d,h in profile],col,True,True)
bagsection([(333,22,0,7),(341,26,0,12),(382,27,0,13),(394,25,0,12),(398,19,0,8)],'6b392c')
bagsection([(332,21,2,7),(335,26,3,12),(350,26,4,12),(357,24,5,11),(363,17,7,9),(365,6,8,8)],'8a5037')
for w,d,c,r in [(25,12,edge,1.36),(22,13.2,'b87b52',.52)]:
    tube([bag(x,y,d) for x,y in [(-w,353),(-w,380),(-w+3,392),(0,394),(w-3,392),(w,380),(w,353)]],r,c,38)
for w,d,c,r in [(25,16,edge,1.32),(22,16.7,'da9860',.48)]:
    tube([bag(x,y,d-3.5*ga(y-336,6)-1.7*ga(abs(x)-24,4)) for x,y in [(-w+4,336),(-w+1,352),(-w+4,358),(0,364),(w-4,358),(w-1,352),(w-4,336)]],r,c,30)
for u,a in [(-16,-1.22),(16,-.59)]:
    # Bridge the pocket to actual points on the curved belt, folding over its top.
    anchors=[belt(a,0,False,-2),belt(a,0,False,3),belt(a,.62,False,4),bag(u,333,-3),bag(u,343,1)]
    strand([(*p,5.2) for p in anchors],'794432',axis=(.81,0,.59),ratio=.45,n=18)
ball(bag(0,357,17),(4.1,4.4,3.3),gold)
tube([(-24,326,45),(-25,337,51),(-26,350,57)],5.4,'70402f',axis=(1,0,0))
part('Saddle leather | courier pouch')
ring((-26,350,61),6.4,7.5,1.36,gold)
for i,s in enumerate((-1,1)):
    x=-26+s*5;d=64+3*i;y=407-6*i
    ring((x,363,d),5.4,6.6,1.24,gold,s*.32)
    tube([(x,369,d),(x+s*2,381,d+1),(x+s*5,y,d+2)],1.55,gold)
    for h,w in [(3,5.7),(8,3.4)]:
        tube([(x+s*4.5,y-h,d+1.95),(x+s*(4.5-w),y-h,d+2)],1.55,gold,5)
    ball((x+s*1,375,d+.5),(2.3,2.1,2.4),light)
part('Antique gold | library keys')
# Boot pattern, instep loft, curved welt, separate heel, folded top, lacing.
for s in (-1,1):
    def boot(x,y,d):
        return (s*(83+.989*x+.148*d+.022*(y-888)),y,-5-.148*x+.989*d)
    def shoe(P,c,n=48,sub=3,power=.72):
        rows=[]
        for y,w,b,f in sample(P,(len(P)-1)*sub):
            rows.append([boot(w*sp(sin(a),power)*(1+.074*cos(a)),y,b+(f-b)*(.5+.5*sp(cos(a),power))) for a in angles(n)])
        grid(rows,c,True,True)
    upper=np.array([(792,20,-23,21),(825,25,-27,25),(854,22,-26,23),(880,20,-25,21),
          (887,22,-24,24),(894,21,-26,23),(903,22,-27,32),(915,24,-29,43),
          (924,25,-31,60),(931,27,-32,85),(938,28,-32,98),(950,28,-31,101),(955,27,-30,101)])
    shoe(upper,
          lambda p,i,j:tint('804832',.86+.13*cos(i*tau/48)-.2*ga(p[1]-834,7)-.15*ga(p[1]-896,4)),48,3,.83)
    shoe([(790,25,-26,27),(793,29,-31,30),(801,28,-30,29),(814,27,-30,29),
          (826,30,-32,32),(829,29,-31,31),(830,26,-28,28)],'895139',48,3,.77)
    for y,w,b,f in [(793,29,-31,30),(826,30,-32,32),(952,29,-33,103)]:
        tube([boot(w*sp(sin(a),.77)*(1+.074*cos(a)),y,b+(f-b)*(.5+.5*sp(cos(a),.77))) for a in [i*tau/52 for i in range(53)]],1.28,edge,64)
    shoe([(949,28,-33,102),(951,30,-34,104),(955,30,-34,104),(957,29,-33,103)],'4b2c26',48,2)
    shoe([(956,27,-33,14),(965,27,-32,14),(967,26,-32,14)],'3a2625',40,2,.46)
    shoe([(956,29,30,103),(964,29,32,101),(967,27,34,98)],'402927',44,2,.74)
    def upper_at(y,a,offset=.52):
        _,w,b,f=section(upper,y)
        return boot((w+offset)*sp(sin(a),.83)*(1+.074*cos(a)),y,b+(f-b)*(.5+.5*sp(cos(a),.83))+offset*cos(a))
    for u in (-1,1):
        tube([upper_at(y,u*(2.47-.38*smooth(892,938,y))) for y in range(827,952,3)],.9,'512c26',55)
        tube([upper_at(y,u*(1.85+.41*smooth(895,951,y))) for y in range(895,952,2)],.89,'532b25',37)
    tube([upper_at(y,pi) for y in range(828,952,3)],1.45,'522c25',48)
    # The toe seam follows the rounded vamp rather than a flat arc.
    for dy,r,col in [(0,1.05,edge),(1.8,.44,'b87850')]:
        tube([upper_at(926+dy+23*(a/1.52)**2,a) for a in [-1.52+j*3.04/36 for j in range(37)]],r,col,48)
    holes=[(817,30,12),(840,24,12),(857,23,12),(873,22,11),(888,24,11),(901,30,12),(912,40,13),(922,54,14)]
    for u in (-1,1):
        tube([boot(u*(w+4),y,d-3.8) for y,d,w in holes],1.48,'4a2824')
        for j,(y,d,w) in enumerate(holes):
            x,yy,z=boot(u*w,y,d)
            ring((x,yy,z),2.5,2.8,.91,brass,-s*u*.26)
            if j:
                Y,D,W=holes[j-1]
                tube([boot(u*w,y,d+1),boot(0,(y+Y)*.5,(d+D)*.5+4.6+u),boot(-u*W,Y,D+1)],1.44,'522d23',9)
        tube([boot(u*x,y,d) for x,y,d in [(0,820,34),(10,829,34),(22,844,34),(23,853,34),(15,851,33),(8,834,33),(0,820,34)]],1.63,'5b3226',27)
        tube([boot(u*x,y,d) for x,y,d in [(0,820,35),(6,844,34),(10,866+u*6,31)]],1.46,'603627')
    ball(boot(0,821,35),(4.3,4,3.2),'613125')
part('Saddle leather | lace-up walking boots')
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            v=area.spaces.active.region_3d
            v.view_distance=2.65
            v.view_location=(0,0,.86)
print('LIA FULL',len(sc.objects),sum(len(o.data.vertices) for o in sc.objects))
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Lia-full.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(out/'Lia-full.glb'),export_format='GLB',export_vertex_color='ACTIVE',export_yup=True,export_cameras=False,export_lights=False)


