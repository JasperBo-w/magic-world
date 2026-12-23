"""Solve finger flexion against the real binding in the final carry pose."""


obj=sc.objects['Skin | hands']
dep=bpy.context.evaluated_depsgraph_get()
pts=[];faces=[]
for piece in parts:
    m=piece.data
    m.calc_loop_triangles()
    faces.extend(tuple(i+len(pts) for i in f.vertices) for f in m.loop_triangles)
    pts.extend(piece.matrix_world@v.co for v in m.vertices)
cover=BVHTree.FromPolygons(pts,faces,all_triangles=True)
fcs=[tuple(p.vertices) for p in obj.data.polygons]
groups=[obj.vertex_groups[max(list(v.groups)[1:],key=lambda g:g.weight).group].name for v in obj.data.vertices]
def measure(zone):
    bpy.context.view_layer.update()
    geom=obj.evaluated_get(dep).data
    verts=[v.co.copy() for v in geom.vertices]
    hit=BVHTree.FromPolygons(verts,zone[0],all_triangles=True).overlap(cover)
    if hit:return -1
    return min(cover.find_nearest(verts[i])[3]*1000 for i in zone[1])
def group(name,S):
    full={i for i,n in enumerate(groups) if n.startswith(name) and n.endswith(S)}
    tips=[i for i in full if '3' in groups[i]]
    return ([f for f in fcs if any(i in full for i in f)],tips)
def thumb(S,s,angles):
    a,b,c,d,e,f=angles
    for j,(x,y) in enumerate([(a,b),(c,d),(e,f)]):
        local('Thumb'+str(j+1)+S,rot((.724,0,-.69*s),x)@rot((.2,0,-.98*s) if j==0 else (.84,0,.54*s),y))
for S,s in [('_R',-1),('_L',1)]:
    for j,name in enumerate(['Index','Middle','Ring','Pinky']):
        zone=group(name,S)
        lo,hi=-32,8
        def set_angle(x):local(name+'1'+S,rot((.724,0,-.69*s),x))
        for k in range(10):
            x=(lo+hi)/2
            set_angle(x)
            if measure(zone)<.19:hi=x
            else:lo=x
        set_angle(lo)
        print('FITTED',name,S,round(lo,4),round(measure(zone),3),flush=True)
# Abduct the thumb at the saddle, then flex the two distal joints separately.
thumb('_R',-1,[-4.57,-9.01,-4.66,-13.45,-2.10,1.12])
thumb('_L',1,[-2.69,-1.69,4.72,1.67,13.69,10.50])
bpy.context.view_layer.update()
