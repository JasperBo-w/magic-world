"""Continuous hand cage in drawing units. U points towards the little finger,
Y down the arm and V towards the back of the hand. The thumbnail turns outwards.
Each web is one shared edge chain, including the saddle below the thumb.
"""
from mathutils.bvhtree import BVHTree

def make_hand():
    verts,faces,colors,nails=[],[],[],[]
    def point(p,c):
        verts.append(V(p));colors.append(c);return len(verts)-1
    def join(r,q):
        assert len(r)==len(q)
        for i in range(len(r)):
            faces.append((r[i-1],r[i],q[i],q[i-1]))
    def strip(r,q):
        for i in range(1,len(r)):
            faces.append((r[i-1],r[i],q[i],q[i-1]))
    def skin(warmth=0,light=1):
        return mix(rgb('f1a677'),rgb('e37b61'),warmth)*light

    # Palm pads, cupped middle, dorsal metacarpal slopes. Four spans per digit.
    D=[];P=[];L=[];R=[]
    levels=[(423,9.65,8.05),(430,10.2,8.15),(437,10.65,8.0),
            (443,11.85,8.2),(450,13.2,8.45),(457,14.75,8.25),
            (463,16.1,7.2),(467,16.4,6.35),(472,16.35,5.15)]
    bounds=[-16.65,-8.05,.64,8.87,16.1]
    for j,(y,width,h) in enumerate(levels):
        d=[];p=[]
        for i in range(17):
            k=min(3,i//4);t=(i-4*k)/4
            a=2*i/16-1
            u=mix(width*a,mix(bounds[k],bounds[k+1],t),smooth(452,472,y))
            # Recess the palm boundary inside the thumb saddle, forming the web.
            u+=2.25*ga(i,1.82)*ga(y-462,5.8)
            # The little finger sits lower on the metacarpal arch.
            tip=mix([.15,1.15,.65,-1.4,-4.2][k],[.15,1.15,.65,-1.4,-4.2][k+1],t)
            web=smooth(462,472,y)
            yy=y+web*(tip-1.5*cos(t*tau))
            pad=ga(u+7.8,5.9)*ga(y-452,12)
            edge=1-.43*abs(a)**3.6
            root=sin(pi*t)**2
            arch=-1.6*a*a*smooth(440,470,y)
            back=h*edge+arch+.48*ga(y-456,14)*cos(t*tau-pi)*smooth(440,457,y)
            palm=-h*edge+arch-2.3*pad+2.1*ga(u-1,6.6)*ga(y-454,11)
            back=mix(back,3.12+2.21*root+arch,web)
            palm=mix(palm,-2.9-1.16*root+arch,web)
            c=.12+.22*web*root+.13*ga(y-435,3)
            d.append(point((u,yy-1.6*web,back),skin(c,.99-.13*ga(y-430,4))))
            p.append(point((u,yy+1.25*web,palm),skin(.17+.2*pad+.13*web,1.02)))
        D.append(d);P.append(p)
        for idx,mid,sign in [(0,L,-1),(-1,R,1)]:
            v=(verts[d[idx]]+verts[p[idx]])*.5
            v.x+=sign*mix(1.12,.4,web)
            mid.append(point(v,skin(.19)))
        if j:
            strip(D[j-1],d);strip(P[j-1],p)
            for idx,mid in [(0,L),(-1,R)]:
                if idx==0 and 3<=j<=6:continue
                strip([D[j-1][idx],mid[j-1],P[j-1][idx]],[d[idx],mid[j],p[idx]])
    faces.append(tuple(D[0]+[R[0]]+P[0][::-1]+[L[0]]))
    web=[L[-1]]
    for i in (4,8,12):
        v=.5*(verts[D[-1][i]]+verts[P[-1][i]])
        v.y+=1.45
        web.append(point(v,skin(.4,.92)))
    web.append(R[-1])

    def digit(root,centres,width,thumb=False):
        # Cross sections normal to the centreline. Knuckles and distal pads
        # change in both axes, and the nail bed flattens on the dorsal side.
        previous=root
        frames=[]
        for j,(u,y,v,r) in enumerate(centres):
            C=V((u,y,v))
            T=(V(centres[min(j+1,len(centres)-1)][:3])-V(centres[max(0,j-1)][:3])).normalized()
            if thumb and j<4:
                # At the saddle the section starts parallel to the side of the
                # palm, then rolls outward before turning towards the fingertip.
                T=V([(-1,.085,-.07),(-1,.51,-.16),(-.86,.88,-.28),(-.65,1,-.32)][j]).normalized()
            U=V((T.y,-T.x,0)).normalized()
            B=U.cross(T).normalized()
            twist=(1.12*smooth(451,477,y)) if thumb else .045*(u/12)
            U,B=U*cos(twist)+B*sin(twist),B*cos(twist)-U*sin(twist)
            R=width*r
            frames.append((C,U,B,R))
            row=[]
            for i in range(12):
                a=(i-2)*pi/6
                # Slightly squared sides and a softer, fuller palmar surface.
                f=sp(sin(a),.94)
                g=sp(cos(a),.9)
                if g>0:g*=1-.11*smooth(len(centres)-7,len(centres)-4,j)*g*g
                z=R*(1.01 if g>=0 else 1.075)*g
                pink=.1+.28*(ga(j-3,1.22)+ga(j-7,1.1))+.36*smooth(len(centres)-6,len(centres)-2,j)
                light=1-.11*max(0,-g)*(ga(j-4,.48)+ga(j-8,.48))-.04*abs(f)
                row.append(point(C+R*f*U+z*B,skin(pink,light)))
            join(previous,row);previous=row
        apex=point(C+T*width*.095,skin(.48))
        for i in range(12):faces.append((previous[i-1],previous[i],apex))
        nails.append((frames,width,thumb))

    # PIP and DIP angles increase from index to little finger. The arc at the
    # base and the lengths are independent, leaving a natural space at each tip.
    for k,(x,y,z,w,length,fan,curl) in enumerate([
        (-12.35,472.5,-.74,4.06,39.1,-2.05,8.3),
        (-3.68,473.1,.12,4.21,42.8,-.73,11.1),
        (4.7,471.1,-.19,3.94,40.1,.92,13.35),
        (12.52,468.4,-1.17,3.51,34.1,2.28,13.9)]):
        i=4*k
        root=D[-1][i:i+5]+[web[k+1]]+P[-1][i:i+5][::-1]+[web[k]]
        spine=[]
        for t,r in [(.072,1.018),(.19,.966),(.34,.898),(.412,.977),(.46,.945),
                    (.535,.865),(.625,.83),(.695,.858),(.744,.819),(.812,.795),
                    (.885,.792),(.943,.721),(.978,.538),(.998,.28)]:
            # Curvature is concentrated at the joints, with a soft pad at the tip.
            bend=.18*t+.56*max(0,t-.37)/.63+.26*max(0,t-.675)/.325
            spine.append((x+fan*t,y+length*t-(curl-9)*.36*smooth(.40,1,t),
                          z+.52*sin(pi*t)-curl*bend,r))
        digit(root,spine,w)
    # Use the open thumb-side boundary of the palm, no intersecting thumb cap.
    root=[D[j][0] for j in range(2,7)]+[L[6]]+[P[j][0] for j in range(6,1,-1)]+[L[2]]
    digit(root,[(-16.57,450.75,-2.25,1.57),(-19.4,455.1,-3.93,1.25),
                (-21.82,459.45,-5.45,1.095),(-22.62,462.7,-6.75,1.05),
                (-23.02,465.1,-7.6,1.0),(-23.39,468.7,-8.5,.915),
                (-23.87,472.1,-9.5,.884),(-24.1,475.5,-10.7,.925),
                (-23.84,477.4,-11.53,.884),(-23.58,480.2,-12.65,.852),
                (-23.11,483.1,-13.87,.847),(-22.49,485.6,-14.8,.754),
                (-22.13,486.8,-15.45,.56),(-21.8,487.65,-15.89,.29)],4.87,True)

    # Subdivide as a single manifold before fitting the nails.
    me=bpy.data.meshes.new('Hand control surface');me.from_pydata(verts,[],faces)
    bm=bmesh.new();bm.from_mesh(me)
    assert all(e.is_manifold for e in bm.edges)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces));bm.to_mesh(me);bm.free()
    attr=me.color_attributes.new(name='Tone',type='FLOAT_COLOR',domain='POINT')
    for v,c in zip(attr.data,colors):v.color=(*c,1)
    obj=bpy.data.objects.new('Hand control surface',me);sc.collection.objects.link(obj)
    obj.modifiers.new('Hand smoothing','SUBSURF').levels=2
    deps=bpy.context.evaluated_depsgraph_get()
    ev=obj.evaluated_get(deps);skinmesh=ev.to_mesh()
    pts=[v.co.copy() for v in skinmesh.vertices]
    polys=[tuple(f.vertices) for f in skinmesh.polygons]
    tones=[V(v.color[:3]) for v in skinmesh.color_attributes['Tone'].data]
    ev.to_mesh_clear();bpy.data.objects.remove(obj,do_unlink=True);bpy.data.meshes.remove(me)
    # Local colour and relief follow the flexion creases, nail folds and tendons.
    # These are painted into the same continuous surface as the phalanges.
    for idx,p in enumerate(pts):
        x,y,z=p
        if 432<y<472 and abs(x)<16.5:
            fade=smooth(432,439,y)*smooth(472,467,y)*smooth(16.5,13.5,abs(x))
            if z<0:
                arc=ga(x+2.35+.021*(y-450)**2,.86)*ga(y-451,10)
                fold=ga(y-461+.23*x+.008*x*x,.78)*ga(x-2,10)
                pad=ga(y-467+.17*x,.68)*ga(x-5,9)
                f=(arc+fold+pad)*fade*smooth(0,5,-z)
                p.z+=.15*f
                tones[idx]=mix(tones[idx],rgb('bd6051'),.27*f)
            else:
                f=sum(ga(x-(u*.68+(y-438)*u*.009),1.14) for u in [-12,-3.6,4.7,12.4])
                p.z+=.18*f*ga(y-457,11)*fade
                tones[idx]*=1+.045*f*fade
        if y>460:
            for frames,w,thumb in nails:
                for j in (3,7):
                    C,U,B,_=frames[j];v=p-C
                    if v.length>1.42*w:continue
                    a=v.dot(U)/w;b=v.dot(B)/w
                    h=v.dot(B.cross(U))-.4*a*a
                    crease=ga(h-.57,.48)+.56*ga(h+1.06,.46)
                    f=crease*ga(a,.67)*smooth(.42,.82,abs(b))
                    tones[idx]=mix(tones[idx],rgb('b35649'),f*(.33 if b<0 else .17))
                    p-=B*(.082*f*copysign(1,b))
    surface=BVHTree.FromPolygons(pts,polys)
    clashes=[(a,b) for a,b in surface.overlap(surface) if a<b and set(polys[a]).isdisjoint(polys[b])]
    from collections import Counter
    print('Sectors:',Counter(tuple(round(v/4)*4 for v in pts[polys[a][0]]) for a,b in clashes))
    print('Non-neighbour intersections:',len(clashes),[tuple(round(v,2) for v in pts[polys[a][0]]) for a,b in clashes[:6]])
    import json
    (out/'hand-check.json').write_text(json.dumps(dict(closedCage=True,vertices=len(pts),faces=len(polys),selfIntersections=len(clashes),examples=[list(pts[polys[a][0]]) for a,b in clashes[:5]]),indent=2))
    print('Hand shell',len(pts),'vertices',len(polys),'faces')
    return pts,polys,tones,nails,surface

pts,polys,tones,nails,surface=make_hand()
for s in (-1,1):
    def hand(p):
        u,y,v=p;t=y-430
        # Align the wrist to the cuff; relax the wrist beyond the palm heel.
        dx=.322*t-.202*max(0,t-24)
        d=.14*t-.211*max(0,t-25)
        return (s*(143+dx+.724*u+.69*v),y,14+d-.69*u+.724*v)
    start=len(vs)
    vs.extend(hand(p) for p in pts);cs.extend(tones)
    fs.extend(tuple(start+k for k in f) for f in polys)
    for frames,width,thumb in nails:
        # Raycast from inside the distal pad. The entire rounded nail is fitted
        # to the finished skin, including the cuticle and pale free edge.
        def nail(u,t):
            a=8.32+3.32*t
            j=int(a);q=a-j
            C,U,B,R=[mix(x,y,q) for x,y in zip(frames[j],frames[j+1])]
            origin=C+U.normalized()*width*u*(.517 if thumb else .496)
            hit,n,_,dist=surface.ray_cast(origin,B.normalized(),width*1.9)
            assert hit is not None and dist<width*1.48,(u,t,dist)
            return hand(hit+n*(.051+.105*(1-u*u)*sin(pi*t)))
        def oval(i,j):
            u=i/16-1;t=j/16
            return nail(u*(.69+.31*(1-abs(2*t-1)**5)),.14*u*u+(1-.25*u*u)*t)
        def lacquer(p,i,j):
            c=mix(rgb('e58e79'),rgb('ffb29e'),smooth(0,4,j))
            c=mix(c,rgb('ffddc3'),smooth(13.35,15.35,j))
            return mix(c,rgb('ffe2cf'),.4*ga(i-10,3.7)*ga(j-8,5))
        grid([[oval(i,j) for i in range(33)] for j in range(17)],lacquer)
part('Skin | hands')

