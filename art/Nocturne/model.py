"""Nocturne. Author in game metres, +Y up, -Z forward. Run in Blender 5.x."""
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
ink='1B1227'; shadow='291831'; suit='312941'; slate='51425C'
wine='771B37'; ruby='BC2943'; scarlet='F05452'; silk='511934'
gold='E8AA50'; light='FFE39B'; bronze='9F5427'; gem='55E8D9'
skin='E6A37D'; cheek='B36350'; blush='D48A69'; bone='FFDAAB'
silver='E9E3D7'; frost='FFF7E6'; steel='988EA7'; smoke='5A526E'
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
def jewel(x,y,z,w,h,c=gem):
    pts=[(x,y+h,z),(x+w,y,z),(x,y-h,z),(x-w,y,z)]
    tube('Bezel',gold,pts+pts[:1],w*.15,6)
    for i in range(4):
        patch('Cut crystal',c if i%2 else light,[pts[i],pts[(i+1)%4],(x,y,z+math.copysign(.012,z))])
joint('Torso',(0,0,0))
loft('Pelvis',suit,[(.835,.148,.104),(.91,.229,.146),(.99,.211,.142),(1.06,.184,.128)],20,.84)
loft('Tailored doublet',wine,[(.963,.222,.148),(1.08,.185,.127),(1.17,.193,.139),(1.28,.241,.16),(1.4,.286,.181),(1.492,.307,.168),(1.545,.265,.141),(1.61,.113,.092)],24,.84)
loft('Neck',skin,[(1.51,.119,.102),(1.633,.085,.079),(1.729,.083,.076)],18)
loft('Gorget',ink,[(1.53,.137,.118),(1.592,.115,.1),(1.638,.101,.091)])
loft('Neck braid',gold,[(1.619,.109,.098),(1.632,.107,.096)])
# Fitted black bib with a double row of gold clasps.
for s in (-1,1):
    paths=[(1.04,.062,.134),(1.18,.082,.146),(1.32,.129,.174),(1.435,.177,.188),(1.515,.198,.171),(1.577,.095,.128)]
    for (y,x,d),(Y,X,D) in zip(paths,paths[1:]):
        patch('Waistcoat',suit,sym(s,[(0,y,-d),(x,y,-d*.94),(X,Y,-D*.94),(0,Y,-D)]))
    tube('Piping',gold,sym(s,[(x,y,-d*.95) for y,x,d in paths]),.007)
    for j in range(4):
        y=1.12+j*.075
        oval('Stud',gold,s*(.042+.013*j),y,-.142-.014*j,.012,.012,.009,8)
    for a,b,c in [((.075,1.58,-.121),(.247,1.532,-.13),(.103,1.253,-.17)),((.247,1.532,-.13),(.226,1.412,-.164),(.103,1.253,-.17))]:
        patch('Folded lapel',ruby,sym(s,[a,b,c]))
    tube('Lapel braid',light,sym(s,[(.084,1.585,-.13),(.234,1.534,-.145),(.102,1.255,-.174)]),[.009,.013,.002])
    # Wing collar flares behind the jaw.
    pts=[(.09,1.553,-.128),(.203,1.526,-.068),(.213,1.714,.064),(.145,1.684,.154),(.025,1.642,.123)]
    patch('Raised collar',silk,sym(s,pts))
    tube('High collar edge',gold,sym(s,pts[1:]),[.003,.009,.009,.005])
    tube('Shoulder seam',gold,sym(s,[(.278,1.485,.093),(.19,1.447,.153),(.109,1.405,.184),(.036,1.32,.182)]),[.012,.009,.006,.002])
    tube('Side dart',ruby,sym(s,[(.23,1.41,.117),(.161,1.291,.128),(.112,1.13,.119),(.13,1.04,.118)]),[.012,.019,.009,.003])
jewel(0,1.533,-.17,.039,.06)
loft('Belt',ink,[(.963,.228,.155),(1.015,.218,.15),(1.064,.203,.14)],24,.84)
for y,w,d in [(.97,.229,.158),(1.053,.208,.145)]:
    loft('Belt edge',bronze,[(y,w,d),(y+.012,w,d)],24,.84)
jewel(0,1.015,-.163,.057,.052,ruby)
jewel(0,1.015,.163,.044,.045)
# The back carries a gilded eclipse in a long eight-pointed compass.
for i in range(8):
    a=i*pi/4
    pts=[]
    for da,r in [(-.27,.051),(0,.128 if i%2==0 else .085),(.27,.051)]:
        x=sin(a+da)*r; y=1.414+cos(a+da)*r
        pts.append((x,y,.195-abs(x)*.085-max(0,y-1.46)*.32))
    patch('Compass ray',gold if i%2==0 else bronze,pts)
tube('Eclipse',gold,[(.055*sin(a*pi/16),1.414+.055*cos(a*pi/16),.195) for a in range(33)],.007)
oval('Onyx',ink,0,1.414,.19,.052,.052,.01)
jewel(0,1.414,.204,.015,.038)
tube('Spine piping',gold,[(0,1.31,.174),(0,1.205,.151),(0,1.075,.136)],[.009,.004,.001])
joint('Head',(0,1.79,0),'Torso')
loft('Jaw and brow',skin,[(1.636,.034,.049,-.077),(1.659,.069,.078,-.046),(1.696,.102,.101,-.019),(1.744,.126,.119,-.004),(1.78,.133,.125,.002),(1.81,.133,.126,.003),(1.865,.126,.122,.009),(1.919,.096,.09,.01),(1.94,.038,.044)],24,.8,False)
for s in (-1,1):
    oval('Ear',skin,s*.132,1.746,.004,.023,.044,.021)
    oval('Inner ear',cheek,s*.143,1.749,-.011,.011,.024,.01)
    oval('Obsidian stud',gold,s*.14,1.712,-.012,.01,.01,.01)
    if s==-1:
        tube('Pendant',gold,[(-.14,1.712,-.012),(-.146,1.679,-.016)],.004)
        jewel(-.146,1.665,-.017,.008,.02)
    # Curved graphic eyelids. Front is -Z.
    def mask(name,c,pts,z):
        patch(name,c,[(s*x,y,z+.021*(x/.1)**2.7) for x,y in pts])
    mask('Socket',cheek,[(.011,1.777),(.052,1.803),(.116,1.8),(.09,1.758),(.037,1.752)],-.13)
    mask('Liner',ink,[(.017,1.768),(.048,1.781),(.108,1.786),(.075,1.756),(.037,1.755)],-.133)
    mask('Eye',frost,[(.023,1.766),(.056,1.776),(.093,1.779),(.072,1.759),(.04,1.758)],-.135)
    oval('Iris rim',ink,s*.055,1.767,-.133,.012,.011,.005)
    oval('Iris',gold,s*.055,1.767,-.137,.008,.009,.003)
    oval('Pupil',ink,s*.055,1.768,-.14,.004,.008,.002,10)
    oval('Catchlight',frost,s*.052,1.772,-.143,.002,.002,.001,8)
    mask('Brow',shadow,[(.009,1.78),(.019,1.795),(.085,1.81),(.117,1.799),(.085,1.801),(.031,1.781)],-.14)
    mask('Cheek plane',blush,[(.053,1.744),(.106,1.754),(.083,1.717),(.045,1.693),(.078,1.727)],-.125)
    mask('Cheek cut',cheek,[(.06,1.748),(.1,1.755),(.078,1.747)],-.13)
    tube('Jaw accent',cheek,sym(s,[(.115,1.738,-.07),(.092,1.694,-.075),(.041,1.653,-.103)]),[.001,.003,.001])
loft('Nose',skin,[(1.711,.013,.011,-.129),(1.721,.021,.019,-.139),(1.734,.013,.022,-.136),(1.782,.01,.007,-.126)],8,1,False)
patch('Nose shadow',cheek,[(-.019,1.718,-.143),(0,1.713,-.15),(.021,1.719,-.142),(0,1.721,-.16)])
tube('Smirk',shadow,[(-.044,1.694,-.119),(-.021,1.69,-.127),(0,1.691,-.129),(.026,1.692,-.126),(.047,1.7,-.119)],[.001,.003,.003,.003,.001])
tube('Lower lip',cheek,[(-.024,1.682,-.126),(0,1.68,-.129),(.021,1.684,-.126)],[.001,.004,.001])
# Swept, side-parted hair with individually lofted locks.
loft('Undercut',smoke,[(1.711,.095,.072,.063),(1.799,.141,.108,.04),(1.845,.148,.141,.012),(1.911,.127,.133,.008),(1.968,.067,.074,.003)],22)
def lock(name,c,pts,widths,axis=(0,0,1)):
    v=[];f=[]
    for j,p in enumerate(pts):
        t=(Vector(pts[min(len(pts)-1,j+1)])-Vector(pts[max(0,j-1)])).normalized()
        u=Vector(axis).cross(t).normalized(); b=t.cross(u)
        for i in range(8):
            a=i*pi/4
            v.append(Vector(p)+widths[j]*(u*cos(a)+b*sin(a)*.6))
            k=j*8+i;l=j*8+(i+1)%8
            if j:f.append((k-8,l-8,l,k))
    mesh(name,v,f,c,False)
for i in range(-4,5):
    x=i*.031; h=abs(i)*.014
    lock('Crown sweep',silver if i%3 else steel,[(x,1.863-h*.46,-.095+abs(x)*.4),(x-.024,1.955-h,-.093+abs(x)*.54),(x-.013,1.994-h,.014),(x+.023,1.961-h,.128),(x+.045,1.886-h,.206-abs(x)*.37)],[.027,.041,.039,.037,.001],(0,1,.12))
    lock('Nape',steel if i%3 else smoke,[(x,1.898-h,.088),(x+.011,1.819,.137-abs(x)*.27),(x+.026,1.714+h*.56,.13-abs(x)*.24)],[.036,.031,.001])
for s in (-1,1):
    for j in range(4):
        h=j*.023
        lock('Temple comb',steel if j%2 else silver,sym(s,[(.102,1.926-h,-.075),(.134,1.924-h,-.03),(.148,1.89-h,.065),(.134,1.87-h,.165)]),[.026,.033,.028,.001],(1,0,0))
    lock('Sideburn',smoke,sym(s,[(.109,1.861,-.046),(.129,1.8,-.04),(.12,1.736,-.052)]),[.024,.018,.001],(1,0,0))
for i in range(5):
    x=.07-.03*i
    lock('Asymmetric fringe',frost if i%2 else silver,[(x,1.919,-.074),(x-.002,1.94,-.113),(x-.056,1.903,-.142+i*.004),(x-.091,1.852,-.129+i*.008),(x-.099,1.817+i*.012,-.15+i*.011)],[.026,.038,.032,.022,.001])
lock('Wine streak',ruby,[(.06,1.936,-.124),(.021,1.918,-.162),(-.018,1.873,-.16),(-.035,1.827,-.154)],[.004,.008,.006,.001])
for s,label in [(-1,'L'),(1,'R')]:
    x=.345*s
    joint('Upper'+label,(x,1.47,0),'Torso')
    def limb(name,c,rows,n=16):
        loft(name,c,[(y,w,d,z,x) for y,w,d,z in rows],n)
    limb('Fitted sleeve',suit,[(1.05,.074,.072,0),(1.146,.085,.083,.006),(1.258,.11,.107,-.009),(1.345,.105,.098,0),(1.436,.118,.118,0),(1.521,.086,.092,0)])
    limb('Mantle',ruby,[(1.349,.11,.108,0),(1.413,.137,.134,0),(1.497,.131,.132,0),(1.556,.092,.091,0),(1.57,.043,.058,0)])
    for y,w in [(1.36,.12),(1.394,.133),(1.529,.119)]:
        limb('Shoulder braid',gold,[(y,w,w,0),(y+.012,w-.001,w-.001,0)])
    for z in [-.085,0,.085]:
        oval('Mantle clasp',light,x+s*(.135-abs(z)*.34),1.452,z,.009,.015,.012,9)
    limb('Elbow seam',silk,[(1.095,.087,.083,0),(1.13,.09,.086,0)])
    joint('Lower'+label,(x,1.075,0),'Upper'+label)
    limb('Bracer',shadow,[(.732,.056,.056,0),(.8,.065,.062,0),(.943,.094,.09,0),(1.015,.093,.092,0),(1.082,.078,.079,0),(1.132,.058,.06,0)])
    for y,w in [(.746,.066),(.782,.07),(.965,.1)]:
        limb('Cuff',gold,[(y,w,w,0),(y+.016,w,w,0)],12)
    jewel(x,.881,.085,.03,.062,ruby)
    # Editable relaxed hands in the blend. Runtime supplies animated finger rigs.
    joint('Palm'+label,(x,.74,0),'Lower'+label)
    oval('Hand',skin,x,.696,0,.046,.068,.056)
    for j in range(4):
        z=(j-1.5)*.026
        tube('Finger',skin,[(x,.67,z),(x,.627,z),(x-s*.017,.589+.011*abs(j-1),z),(x-s*.033,.58+.011*abs(j-1),z)],[.014,.014,.012,.008])
    tube('Thumb',skin,[(x,.714,-.033),(x-s*.024,.67,-.062),(x-s*.043,.64,-.052)],[.022,.018,.012])
    x=.135*s
    joint('Thigh'+label,(x,.96,0),'Torso')
    limb('Breeches',suit,[(.515,.078,.08,0),(.6,.092,.094,0),(.73,.109,.121,-.012),(.826,.12,.132,-.009),(.932,.109,.117,0),(.985,.081,.082,0)])
    tube('Trouser braid',bronze,[(x+s*.107,.94,0),(x+s*.122,.826,0),(x+s*.112,.73,0),(x+s*.09,.596,0)],.006)
    joint('Shin'+label,(x,.555,0),'Thigh'+label)
    limb('Riding boot',ink,[(.111,.064,.07,0),(.203,.061,.065,0),(.353,.084,.093,.017),(.434,.092,.098,.014),(.54,.086,.092,0),(.606,.077,.079,0)])
    limb('Turnover',wine,[(.473,.094,.103,.009),(.542,.097,.104,.002),(.583,.089,.093,0)])
    limb('Knee trim',gold,[(.555,.097,.103,0),(.578,.094,.098,0)])
    tube('Greave ridge',bronze,[(x,.516,-.103),(x,.38,-.08),(x,.18,-.067)],[.022,.012,.003])
    joint('Foot'+label,(x,.15,0),'Shin'+label)
    limb('Sole',ink,[(.009,.079,.163,-.076),(.042,.088,.166,-.076)],18)
    limb('Boot',suit,[(.037,.087,.165,-.076),(.083,.083,.16,-.074),(.116,.078,.106,-.018),(.18,.068,.077,0)],18)
    limb('Spur strap',gold,[(.127,.08,.094,-.009),(.15,.078,.089,-.005)])
    joint('Tail'+label,(s*.145,.98,.14),'Torso')
    def cloth(u,v):
        return (s*(.008+u*.232+v*(.18*u+.04)),1.01-v*(.782-.242*u),.164-.109*u*u+.14*v+.034*sin(u*7)*v)
    for j in range(14):
        u=j/14;U=(j+1)/14
        for a,b,c in [(0,.89,wine if j<10 else silk),(.89,.913,gold),(.913,1,ruby)]:
            patch('Split riding coat',c,[cloth(u,a),cloth(U,a),cloth(U,b),cloth(u,b)])
    for u in [.02,.95]:
        tube('Hem piping',gold,[cloth(u,v) for v in [0,.25,.5,.75,1]],.005)
    tube('Embroidered dart',ruby,[cloth(.18,.135),cloth(.29,.46),cloth(.48,.8)],[.001,.021,.001])
# Save the editable components before baking one vertex-coloured mesh per joint.
bpy.context.view_layer.update()
for s,label in [(-1,'L'),(1,'R')]:
    groups['Upper'+label].rotation_euler.y=-s*.17
    groups['Lower'+label].rotation_euler.x=.19
    groups['Thigh'+label].rotation_euler.y=-s*.043
    groups['Tail'+label].rotation_euler.y=-s*.055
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
bpy.ops.wm.save_as_mainfile(filepath=str(here/'Nocturne.blend'))
baked=bpy.data.materials.new('NocturnePalette')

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
bpy.ops.export_scene.gltf(filepath=str(here.parents[1]/'public/people/nocturne.glb'),export_format='GLB',use_selection=True,export_vertex_color='ACTIVE',export_all_vertex_colors=True,export_yup=True)

