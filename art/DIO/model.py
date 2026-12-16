"""DIO. Author in game metres, +Y up, -Z forward. Run in Blender 5.x."""
import bpy, math
from math import sin,cos,pi,sqrt
from mathutils import Vector
from pathlib import Path
here=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.view_settings.view_transform='Standard'
def xyz(p): return Vector((p[0],-p[2],p[1]))
def color(h):
    return tuple(pow(int(h[i:i+2],16)/255,2.2) for i in (0,2,4))+(1,)
ink='1B1227'; shadow='291831'; suit='242235'; slate='51425C'
wine='103A49'; ruby='187E85'; scarlet='45CBC1'; silk='102539'
gold='E8AA50'; light='FFE39B'; bronze='9F5427'; gem='55E8D9'
skin='E6A37D'; cheek='B36350'; blush='D48A69'; bone='FFDAAB'
silver='D86039'; frost='FFF7E6'; steel='912836'; smoke='431930'
groups={}; origins={}; materials={}
def joint(name,loc,parent=None):
    global node
    node=name
    ob=bpy.data.objects.new(name,None)
    scene.collection.objects.link(ob)
    ob.empty_display_type='PLAIN_AXES'; ob.empty_display_size=.045
    groups[name]=ob; origins[name]=xyz(loc)
    if parent: ob.parent=groups[parent]
    ob.location=origins[name]-(origins[parent] if parent else Vector())
def mesh(name,v,f,c,smooth=False):
    data=bpy.data.meshes.new(name)
    data.from_pydata([xyz(p)-origins[node] for p in v],[],f)
    data.update()
    if c not in materials:
        m=bpy.data.materials.new(c); m.diffuse_color=color(c); materials[c]=m
    data.materials.append(materials[c])
    if smooth:
        for poly in data.polygons: poly.use_smooth=True
    ob=bpy.data.objects.new(name,data); scene.collection.objects.link(ob); ob.parent=groups[node]
    return ob
def loft(name,c,rows,n=16,ex=1,smooth=True):
    # Horizontal cross sections (height, half-width, half-depth, centre z, centre x).
    v=[];f=[]
    for j,row in enumerate(rows):
        y,w,d,z,x=(*row,*([0]*(5-len(row))))
        for i in range(n):
            t=2*pi*i/n
            v.append((x+w*math.copysign(abs(sin(t))**ex,sin(t)),y,z-d*math.copysign(abs(cos(t))**ex,cos(t))))
            a=j*n+i;b=j*n+(i+1)%n
            if j:f.append((a-n,a,b,b-n))
    f+=[tuple(range(n)),tuple(reversed(range(len(v)-n,len(v))))]
    return mesh(name,v,f,c,smooth)
def oval(name,c,x,y,z,w,h,d,n=14):
    return loft(name,c,[(y+h*sin(a),w*cos(a),d*cos(a),z,x) for a in [(i/8-.5)*3.12 for i in range(9)]],n)
def tube(name,c,pts,r=.006,n=7):
    v=[];f=[]; last=None
    for j,p in enumerate(pts):
        t=(Vector(pts[min(len(pts)-1,j+1)])-Vector(pts[max(0,j-1)])).normalized()
        u=t.cross(Vector((0,0,1)) if abs(t.z)<.93 else Vector((0,1,0))).normalized() if last is None else (last-t*last.dot(t)).normalized()
        last=u; b=t.cross(u)
        for i in range(n):
            a=i*2*pi/n
            v.append(Vector(p)+(r[j] if type(r)==list else r)*(u*cos(a)+b*sin(a)))
            k=j*n+i;l=j*n+(i+1)%n
            if j:f.append((k-n,l-n,l,k))
    return mesh(name,v,f,c,True)
def patch(name,c,pts):
    # Two-sided cloth and graphic inlays.
    return mesh(name,pts,[(0,i,i+1) for i in range(1,len(pts)-1)],c)
def sym(s,pts):return [(s*x,y,z) for x,y,z in pts]
gold='F3B64F'; hi='FFE298'; shade='A45C28'; seam='603518'
green='799B42'; lime='C1DE78'; dark='30461F'; ink='121817'; suit='242F28'
skin='F0C6A6'; cheek='935A46'; blush='C58162'
def heart(x,y,z,r):
    pts=[]
    for i in range(40):
        t=i*pi/20
        pts.append((sin(t)**3,(13*cos(t)-5*cos(2*t)-2*cos(3*t)-cos(4*t))/16))
    v=[]; f=[]
    for j,(scale,d) in enumerate([(1,0),(.91,.21),(.71,.34),(.03,.51)]):
        for i,(a,b) in enumerate(pts):
            v.append((x+a*r*scale,y+b*r*scale,z-r*d))
            k=j*40+i;l=j*40+(i+1)%40
            if j:f.append((k-40,l-40,l,k))
    ob=mesh('Heart cabochon',v,f,green,True)
    tube('Setting',dark,[(x+r*a,y+r*b,z) for a,b in pts+[pts[0]]],r*.082)
    tube('Glint',lime,[(x+r*a,y+r*b,z-r*.36) for a,b in [(-.7,.21),(-.56,.46),(-.33,.52),(-.18,.45)]],[.001,r*.07,r*.06,.001])
joint('Torso',(0,0,0))
loft('Catsuit',ink,[(.846,.115,.119),(.935,.202,.143),(1.06,.169,.13),(1.18,.18,.131),(1.35,.25,.172),(1.48,.296,.165),(1.55,.239,.125),(1.6,.099,.093)],24,.82)
loft('Neck',skin,[(1.53,.114,.105),(1.713,.083,.085)])
loft('High neck',ink,[(1.528,.125,.105),(1.63,.099,.097),(1.65,.101,.099)])
for s in [-1,1]:
    oval('Pectoral',suit,.081*s,1.453,-.122,.097,.096,.077)
    tube('Clavicle','435145',sym(s,[(0,1.49,-.177),(.056,1.527,-.186),(.146,1.54,-.158)]),[.002,.009,.001])
    for j in range(3):
        oval('Abdominal',suit,s*(.056+j*.008),1.115+j*.094,-.116-j*.017,.058+j*.009,.058,.043)
    for j in range(3):
        tube('Oblique',suit,sym(s,[(.097,1.061+j*.076,-.102),(.148+j*.019,1.127+j*.076,-.095),(.166+j*.021,1.17+j*.076,-.054)]),[.006,.027,.008])
    patch('Collar stud',green,sym(s,[(.025,1.642,-.101),(.066,1.642,-.087),(.042,1.607,-.099)]))
    # Wrap open jacket from lapel around to centre back.
    rows=[(1.144,.25,.179,1.04),(1.23,.239,.18,.76),(1.32,.28,.207,.54),(1.445,.311,.249,.36),(1.527,.295,.218,.43),(1.567,.216,.15,.59),(1.595,.137,.123,.83),(1.66,.132,.129,1.13)]
    v=[];f=[]
    for j,(y,w,d,a) in enumerate(rows):
        for i in range(25):
            t=a+(pi-a)*i/24
            v.append((s*w*sin(t),y+.037*cos(t)**2*(j==0)-.015*sin(t)**2*(j==4),-d*cos(t)))
            k=len(v)-1
            if i*j:f.append((k-26,k-25,k,k-1)[::s])
    mesh('Cropped jacket',v,f,gold,True)
    for edge in [v[::25],v[:25],v[-25:]]:
        tube('Rolled hem',shade,edge,.006)
    tube('Lapel',hi,[(x+s*.009,y,z-.004) for x,y,z in v[::25]],.004)
    for j in range(3):
        tube('Drape',shade,sym(s,[(.15,1.29+j*.055,-.184),(.211,1.262+j*.054,-.14),(.253,1.268+j*.061,-.073)]),[.001,.01,.001])
    tube('Back fold',shade,sym(s,[(.014,1.328,.208),(.16,1.3,.166),(.247,1.36,.124)]),[.001,.012,.001])
loft('Trouser seat',gold,[(.82,.085,.084,.052),(.861,.18,.132,.029),(.931,.225,.144,.022),(1.016,.19,.133,.018)],24,.86)
tube('Seat seam',shade,[(0,.823,.14),(0,.923,.169),(0,1.016,.154)],.003)
loft('Waistband',green,[(1.013,.188,.151),(1.033,.194,.158),(1.058,.184,.144)],28)
for i in range(28):
    a=i*pi/14
    tube('Rib',dark,[(w*sin(a),y,-d*cos(a)) for y,w,d in [(1.013,.189,.152),(1.033,.195,.159),(1.058,.185,.145)]],.0024)
heart(0,1.035,-.16,.055)
joint('Head',(0,1.79,0),'Torso')
profile=[(1.616,.029,.042,-.083),(1.623,.053,.061,-.064),(1.654,.081,.083,-.038),(1.67,.092,.092,-.029),(1.714,.108,.105,-.015),(1.745,.12,.119,-.004),(1.77,.118,.119,.001),(1.793,.123,.127,.002),(1.851,.124,.124,.005),(1.918,.095,.094,.012),(1.946,.036,.044)]
loft('Mandible and cheekbones',skin,profile,40,.74,False)
for s in (-1,1):
    oval('Ear',skin,s*.12,1.745,.002,.021,.042,.019)
    oval('Concha',blush,s*.128,1.749,-.009,.009,.023,.009)
    oval('Stud',green,s*.124,1.713,-.014,.006,.007,.006)
    def mask(name,c,pts,z):
        patch(name,c,[(s*x,y,z+.025*(x/.1)**2.7) for x,y in pts])
    mask('Orbital shadow','835F59',[(.009,1.789),(.094,1.809),(.102,1.786),(.063,1.759),(.023,1.761)],-.128)
    mask('Liner','231B1C',[(.018,1.769),(.045,1.782),(.092,1.788),(.074,1.768),(.043,1.762)],-.132)
    mask('Sclera','EEE8D9',[(.025,1.769),(.048,1.777),(.082,1.781),(.067,1.768),(.044,1.764)],-.134)
    oval('Iris rim',ink,s*.044,1.773,-.133,.0068,.0057,.004)
    oval('Iris','91614A',s*.044,1.773,-.136,.0046,.0047,.002)
    oval('Pupil',ink,s*.044,1.774,-.138,.003,.005,.0015,10)
    oval('Glint',frost,s*.042,1.775,-.14,.0014,.0013,.001,8)
    mask('Brow','271A21',[(.005,1.773),(.014,1.785),(.056,1.796),(.081,1.801),(.104,1.795),(.078,1.796),(.034,1.779)],-.137)
    mask('Brow light','694833',[(.022,1.786),(.078,1.8),(.057,1.795)],-.138)
    mask('Lid crease','704434',[(.02,1.775),(.062,1.789),(.089,1.791),(.058,1.786)],-.135)
    mask('Lower lid','724332',[(.028,1.761),(.056,1.758),(.089,1.771),(.067,1.759),(.049,1.755)],-.131)
    # Ink follows the cheek surface, including the turn into the jaw.
    def line(c,points,r):
        path=[]
        for x,y in points:
            a,b=next((a,b) for a,b in zip(profile,profile[1:]) if a[0]<=y<=b[0])
            t=(y-a[0])/(b[0]-a[0])
            w,d,z=[a[k]+(b[k]-a[k])*t for k in range(1,4)]
            path.append((s*x,y,z-d*max(0,1-(x/w)**(2/.74))**(.74/2)-.0016))
        tube('Contour ink',c,path,r,5)
    line('643D38',[(.106,1.754),(.089,1.745),(.08,1.735),(.073,1.709)],[.0002,.0014,.00075,.0001])
    line('B77D64',[(.113,1.746),(.098,1.731),(.085,1.716),(.078,1.698)],[.001,.006,.004,.0001])
    line('704337',[(.098,1.701),(.094,1.674),(.084,1.657),(.051,1.63),(.031,1.62)],[.0001,.0011,.0016,.001,.0002])
    line('A06051',[(.046,1.683),(.052,1.68),(.054,1.672)],[.0001,.001,.0001])
    for j in range(7):
        x=.084+j*.0035
        line('794B42',[(x,1.722+j*.0025),(x+.003,1.733+j*.0023)],[.0002,.0007])
    for j in range(6):
        x=.056+.004*j
        line('946251',[(x,1.64+.003*j),(x+.002,1.648+.003*j)],[.00065,.0001])
    mask('Under eye','A57565',[(.019,1.768),(.053,1.761),(.091,1.778),(.07,1.759),(.044,1.756)],-.13)
    tube('Kohl','251D24',sym(s,[(.023,1.768,-.135),(.044,1.763,-.134),(.062,1.765,-.129),(.082,1.777,-.12)]),[.0005,.0017,.0014,.0002])
    mask('Eye corner','483139',[(.071,1.777),(.102,1.791),(.083,1.778)],-.133)
    mask('Brow plane','81594F',[(.008,1.78),(.024,1.772),(.015,1.759),(.01,1.734)],-.135)
    for j in range(5):
        x=.017+j*.005
        mask('Brow hatch','382427',[(x,1.782+j*.002),(x-.004,1.792+j*.001),(x+.0014,1.782+j*.002)],-.139)
    tube('Glabella','663B32',sym(s,[(.003,1.777,-.14),(.006,1.788,-.138),(.015,1.798,-.133)]),[.0003,.0013,.0001])
loft('Bridge',skin,[(1.7,.009,.013,-.133),(1.707,.019,.018,-.137),(1.717,.014,.028,-.14),(1.752,.011,.019,-.13),(1.787,.008,.009,-.125)],10,.8,False)
patch('Nasal plane','B87C5C',[(.006,1.781,-.134),(.017,1.715,-.15),(.004,1.715,-.168),(.007,1.748,-.151)])
patch('Nose shadow','88513E',[(-.018,1.71,-.148),(0,1.699,-.15),(.02,1.708,-.15),(.003,1.714,-.168)])
for s in [-1,1]:
    tube('Nostril','512D22',sym(s,[(.006,1.703,-.155),(.013,1.707,-.156),(.021,1.707,-.143)]),[.0004,.0016,.0004])
# Bowed lip surfaces, with a narrow ridge of reflected light
for s in [-1,1]:
    patch('Upper lip','75403E',sym(s,[(0,1.674,-.14),(0,1.681,-.138),(.011,1.684,-.138),(.027,1.68,-.134),(.041,1.68,-.126),(.022,1.674,-.136)]))
    patch('Lower lip','B37568',sym(s,[(0,1.675,-.139),(.031,1.676,-.133),(.016,1.664,-.134),(0,1.662,-.136)]))
    tube('Mouth','291A23',sym(s,[(0,1.676,-.141),(.012,1.674,-.14),(.029,1.676,-.135),(.043,1.68,-.126)]),[.0009,.0014,.0013,.0003])
    tube('Lower edge','5A3331',sym(s,[(0,1.662,-.137),(.014,1.664,-.135),(.024,1.67,-.135)]),[.0006,.0009,.0001])
    tube('Philtrum','AF7862',sym(s,[(.004,1.697,-.135),(.007,1.689,-.136)]),[.0009,.0001])
patch('Chin plane','94614E',[(-.021,1.655,-.127),(.016,1.655,-.127),(.008,1.648,-.128),(-.011,1.649,-.128)])
tube('Lip gloss','FFCEAE',[(-.012,1.669,-.14),(-.004,1.668,-.14),(.006,1.669,-.14)],[.0001,.001,.0001])
tube('Bridge contour','613D38',[(.006,1.772,-.142),(.008,1.746,-.153),(.012,1.72,-.163),(.019,1.714,-.151)],[.0002,.00065,.001,.0001])
# Swept, side-parted hair with individually lofted locks.
loft('Undercut','BB7F32',[(1.711,.095,.072,.063),(1.799,.141,.108,.04),(1.845,.148,.141,.012),(1.911,.127,.133,.008),(1.968,.067,.074,.003)],22)
def lock(name,tint,pts,widths,axis=(0,0,1)):
    # Cubic interpolation preserves the direction and taper at each tip.
    controls=[Vector((*p,w)) for p,w in zip(pts,widths)]
    samples=[]
    for j in range(len(controls)-1):
        a,b,c,d=[controls[max(0,min(k,len(controls)-1))] for k in [j-1,j,j+1,j+2]]
        for sub in range(4):
            t=sub/4
            samples.append((2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t)*.5)
    samples.append(controls[-1])
    pts=[tuple(p.xyz) for p in samples]; widths=[max(.0002,p.w) for p in samples]
    v=[];f=[]
    for j,p in enumerate(pts):
        t=(Vector(pts[min(len(pts)-1,j+1)])-Vector(pts[max(0,j-1)])).normalized()
        u=Vector(axis).cross(t).normalized(); b=t.cross(u)
        for i in range(8):
            a=i*pi/4
            v.append(Vector(p)+widths[j]*(u*cos(a)+b*sin(a)*.6))
            k=j*8+i;l=j*8+(i+1)%8
            if j:f.append((k-8,l-8,l,k))
    mesh(name,v,f,tint,False)
    if name in ['Crown','Flame curl','Forelock','Temple spike','Nape','Occipital crest']:
        for k,col in [(0,'65401C'),(4,'79451A'),(2,'FFEA9E')]:
            tube('Hair ink',col,v[k::8],[.00015+(.0011 if k!=2 else .0024)*sin(pi*i/(len(pts)-1)) for i in range(len(pts))],4)
# Layered swept spikes
for i in range(-4,5):
    x=i*.028; h=abs(i)*.015
    for j in range(3):
        z=-.093+j*.087
        lock('Crown', [gold,hi,'D79632'][(i+j)%3],[(x,1.848-h*.4,z),(x*1.13,1.922-h*.56,z-.024),(x*1.27+.016,1.972-h,z+.032),(x*1.56+.014*sin(i*4+j),2.048-h-j*.023+.022*sin(i*4+j),z+.086+j*.025)],[.029,.046,.029,.0005])
    lock('Nape',gold if i%2 else 'C7862F',[(x,1.858,.091),(x,1.79,.153-abs(x)*.32),(x*.9,1.699,.146-abs(x)*.24),(x*1.14,1.574+h,.162)],[.032,.036,.031,.0005])
for s in (-1,1):
    for j in range(4):
        y=1.824+j*.032
        lock('Temple spike',gold if j%2 else 'E1A138',sym(s,[(.104,y,-.063),(.137,y+.016,-.017),(.146,y+.032,.089),(.185+.014*sin(j*4),y+.032+j*.021,.169+.018*sin(j*4))]),[.026,.039,.032,.001],(1,0,0))
    lock('Forelock',gold,sym(s,[(.019,1.891,-.136),(.052,1.919,-.151),(.076,1.9,-.161),(.087,1.871,-.163),(.1,1.843,-.155),(.075,1.791,-.158)]),[.009,.016,.019,.017,.013,.001])
    for j in range(3):
        x=.03+j*.041
        lock('Flame curl',gold if j!=1 else hi,sym(s,[(x,1.861,-.125+j*.018),(x-.017,1.914,-.146+j*.016),(x+.014,1.957-j*.016,-.091),(x+.026,2.009-j*.023,-.037)]),[.012,.027,.017,.001])
        tube('Gold streak',shade,sym(s,[(x,1.87,-.146+j*.018),(x-.017,1.914,-.164+j*.016),(x+.014,1.958-j*.016,-.103)]),[.0004,.003,.0004])
    lock('Side lock',gold,sym(s,[(.112,1.879,-.067),(.125,1.836,-.083),(.14,1.774,-.061)]),[.021,.025,.001])
for i in range(-5,6):
    x=i*.022
    lock('Occipital crest',hi if i%3==1 else gold,[(x,1.839,.124-abs(x)*.43),(x*1.2,1.891,.172-abs(x)*.38),(x*1.32+.016,1.964,.178-abs(x)*.35),(x*1.59,2.026-.013*abs(i)+.024*sin(i*3.5),.195)],[.022,.043,.032,.001])
loft('Headband',dark,[(1.811,.155,.157),(1.843,.157,.159)],32)
loft('Headband inset',green,[(1.819,.157,.159),(1.837,.159,.161)],32)
heart(0,1.84,-.165,.034)
for s,label in [(-1,'L'),(1,'R')]:
    x=.345*s
    joint('Upper'+label,(x,1.47,0),'Torso')
    def limb(name,c,rows,n=16):
        loft(name,c,[(y,w,d,z,x) for y,w,d,z in rows],n)
    limb('Sleeve',gold,[(1.034,.069,.074,0),(1.108,.083,.081,0),(1.137,.071,.075,0),(1.244,.102,.097,-.007),(1.295,.092,.093,0),(1.327,.116,.109,0),(1.37,.098,.104,0),(1.442,.119,.12,0),(1.507,.104,.107,0),(1.542,.077,.078,0),(1.553,.031,.036,0)],16)
    for y in (1.142,1.333):
        tube('Sleeve crease',shade,[(x-s*.079,y+.043,-.048),(x,y,-.101),(x+s*.078,y-.008,-.06)],[.001,.012,.002])
    for d in [-1,1]:
        patch('Sleeve sheen',hi,[(x+s*.019,1.385,d*.111),(x+s*.051,1.462,d*.114),(x+s*.02,1.512,d*.109),(x-s*.007,1.465,d*.122)])
    joint('Lower'+label,(x,1.075,0),'Upper'+label)
    limb('Puffed sleeve',gold,[(.81,.062,.061,0),(.85,.098,.091,0),(.886,.079,.086,0),(.982,.094,.095,0),(1.047,.076,.074,0),(1.09,.083,.084,0),(1.125,.055,.059,0)],14) 
    for j in range(5):
        y=.727+j*.022
        limb('Bangle','CF8F35',[(y,.056,.059,0),(y+.004,.064,.064,0),(y+.016,.064,.064,0),(y+.021,.056,.059,0)])
        limb('Bangle edge',hi,[(y+.012,.065,.065,0),(y+.016,.065,.065,0)])
    # Editable relaxed hands in the blend. Runtime supplies animated finger rigs.
    joint('Palm'+label,(x,.74,0),'Lower'+label)
    oval('Hand',skin,x,.696,0,.046,.068,.056)
    for j in range(4):
        z=(j-1.5)*.026
        tube('Finger',skin,[(x,.67,z),(x,.627,z),(x-s*.017,.589+.011*abs(j-1),z),(x-s*.033,.58+.011*abs(j-1),z)],[.014,.014,.012,.008])
    tube('Thumb',skin,[(x,.714,-.033),(x-s*.024,.67,-.062),(x-s*.043,.64,-.052)],[.022,.018,.012])
    x=.135*s
    joint('Thigh'+label,(x,.96,0),'Torso')
    limb('Trousers',gold,[(.537,.081,.087,0),(.594,.103,.104,0),(.628,.122,.116,0),(.658,.107,.111,0),(.76,.138,.144,0),(.868,.131,.149,0),(.953,.119,.139,0),(1.018,.071,.101,0)],16)
    for d in [-1,1]:
        for j in range(3):
            y=.66+j*.109
            tube('Pleat',shade,[(x-s*.102,y+.066,d*.074),(x-s*.041,y+.017,d*(.126+j*.009)),(x+s*.014,y,d*(.129+j*.008))],[.001,.009,.001])
    for d in [-1,1]:
        patch('Satin highlight',hi,[(x+s*.044,.686,d*.135),(x+s*.102,.767,d*.103),(x+s*.081,.821,d*.129),(x+s*.083,.763,d*.123)])
        tube('Crease',shade,[(x+s*.11,.639,d*.064),(x+s*.059,.62,d*.108),(x-s*.011,.613,d*.121)],[.002,.011,.001])
    joint('Shin'+label,(x,.555,0),'Thigh'+label)
    limb('Calf',gold,[(.157,.089,.092,0),(.235,.067,.079,0),(.363,.096,.104,.014),(.438,.092,.093,0),(.546,.072,.082,0),(.595,.072,.066,0)])
    limb('Knee band',dark,[(.51,.092,.094,0),(.544,.1,.104,0),(.586,.094,.094,0)])
    limb('Knee braid',green,[(.535,.101,.105,0),(.556,.101,.105,0)])
    heart(x,.55,-.109,.069)
    limb('Hem',green,[(.154,.091,.093,0),(.17,.09,.094,0)])
    patch('Split hem',seam,[(x-.043,.153,-.091),(x,.293,-.091),(x+.043,.153,-.091)])
    tube('Split trim',green,[(x-.043,.157,-.093),(x,.293,-.093),(x+.043,.157,-.093)],.006)
    joint('Foot'+label,(x,.15,0),'Shin'+label)
    limb('Heel',seam,[(.008,.062,.058,.018),(.06,.067,.061,.018)])
    limb('Ankle','BA7830',[(.041,.07,.102,-.021),(.107,.069,.086,0),(.196,.056,.063,0)])
    pts=[(x,.079,.014),(x,.074,-.064),(x,.06,-.125),(x,.048,-.193),(x,.052,-.232),(x,.101,-.267)]
    tube('Upturned shoe','C18B3D',pts,[.064,.067,.06,.047,.034,.001],16)
    for j in range(6):
        z=-.056-j*.032; r=.07-j*.005
        tube('Boot rib',seam,[(x+r*cos(a*pi/12),.072-j*.004+r*sin(a*pi/12),z) for a in range(13)],.003)
    joint('Tail'+label,(s*.145,.98,.14),'Torso')
    path=sym(s,[(.061,1.012,-.154),(.159,.89,-.158),(.269,.835,-.094),(.287,.83,0),(.259,.844,.111),(.151,.908,.162),(.063,1.016,.15)])
    tube('Hip belt',dark,path,.023)
    tube('Belt stripe',green,[(x*1.025,y,z*1.052) for x,y,z in path],.019)
    for p in (path[0],path[-1]):oval('Rivet',lime,*p,.014,.014,.014)
# Scale around neck socket while preserving the game pivot.
for ob in groups['Head'].children:
    for v in ob.data.vertices:
        v.co=Vector((v.co.x*.85,v.co.y*.88,(v.co.z+.154)*.86-.154))
# Save the editable components before baking one vertex-coloured mesh per joint.
bpy.context.view_layer.update()
for s,label in [(-1,'L'),(1,'R')]:
    groups['Upper'+label].rotation_euler.y=-s*.17
    groups['Lower'+label].rotation_euler.x=.19
    groups['Thigh'+label].rotation_euler.y=-s*.043
    groups['Tail'+label].rotation_euler.y=0
def aim(object_,target):
    object_.rotation_euler=(Vector(target)-object_.location).to_track_quat('-Z','Y').to_euler()
cam=bpy.data.objects.new('Portrait',bpy.data.cameras.new('Portrait'))
scene.collection.objects.link(cam);scene.camera=cam
cam.location=(1.35,4.8,1.48);cam.data.lens=70
aim(cam,(0,0,1.025))
scene.render.engine='BLENDER_WORKBENCH'
scene.display.shading.light='STUDIO'
scene.display.shading.color_type='MATERIAL'
scene.display.shading.show_cavity=True
scene.display.shading.cavity_type='WORLD'
scene.render.resolution_x=1050;scene.render.resolution_y=1280
scene.render.film_transparent=True
scene.world=bpy.data.worlds.new('Studio')
scene.world.color=(.15,.15,.18)
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        area.spaces.active.region_3d.view_distance=3.6
        area.spaces.active.region_3d.view_rotation=cam.rotation_euler.to_quaternion()
        area.spaces.active.region_3d.view_location=(0,0,1)
        area.spaces.active.shading.color_type='MATERIAL'
        area.spaces.active.overlay.show_overlays=False
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(here/'DIO.blend'))
baked=bpy.data.materials.new('DIOPalette')

baked.use_backface_culling=False
for name,ob in groups.items():
    if name.startswith('Palm'): continue
    vertices=[]; faces=[]; colors=[]; smooth=[]
    for child in ob.children:
        if child.type!='MESH':continue
        m=child.data; off=len(vertices)
        vertices.extend([v.co.copy() for v in m.vertices])
        faces.extend([tuple(off+i for i in p.vertices) for p in m.polygons])
        colors.extend([tuple(m.materials[0].diffuse_color)]*len(m.vertices))
        smooth.extend(p.use_smooth for p in m.polygons)
    data=bpy.data.meshes.new(name+'Skin');data.from_pydata(vertices,[],faces);data.update()
    for p,sm in zip(data.polygons,smooth):p.use_smooth=sm
    attr=data.color_attributes.new(name='Color',type='FLOAT_COLOR',domain='POINT')
    for v,c in zip(attr.data,colors):v.color=c
    data.materials.append(baked)
    part=bpy.data.objects.new('Part'+name,data);scene.collection.objects.link(part)
    part.location=origins[name];part.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(here.parents[1]/'public/people/dio.glb'),export_format='GLB',use_selection=True,export_vertex_color='ACTIVE',export_all_vertex_colors=True,export_yup=True)

