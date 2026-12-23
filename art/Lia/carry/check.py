"""Check the evaluated surfaces before exporting the pose."""
dg=bpy.context.evaluated_depsgraph_get()
def geo(o):
    ob=o.evaluated_get(dg);me=ob.data;me.calc_loop_triangles()
    return [ob.matrix_world@v.co for v in me.vertices],[tuple(f.vertices) for f in me.loop_triangles]
objects={o.name:geo(o) for o in sc.objects if o.type=='MESH'}
def tree(g):return BVHTree.FromPolygons(*g,all_triangles=True)
def area(k,part):
    p,f=objects[k];o=sc.objects[k]
    return p,[tri for tri in f if part in o.vertex_groups[o.data.vertices[tri[0]].groups[0].group].name]
skin='Skin | hands';sleeve='Linen bishop'
zones={'skin':objects[skin],'sleeve':area(sleeve,'bishop'),'cape':area('Twill','cape'),'shirt':area(sleeve,'collar'),'bag':area('Saddle','pouch'),'pants':area('Twill','stockings'),'leather':objects['Saddle'],'gold':objects['gold']}
P=[];F=[]
for ob in parts:
    pts,fs=objects[ob.name]
    F.extend([tuple(j+len(P) for j in f) for f in fs]);P.extend(pts)
zones['book']=(P,F)
trees={k:tree(v) for k,v in zones.items()}
metrics={}
def overlap(a,b):
    contacts=trees[a].overlap(trees[b])
    if a==b:contacts=[(i,j) for i,j in contacts if i<j and set(zones[a][1][i]).isdisjoint(zones[b][1][j])]
    metrics[a+'-'+b]=len(contacts)
    return contacts
for k in zones:
    if k!='book':overlap(k,'book')
for a,b in [('skin','skin'),('skin','sleeve'),('skin','pants'),('skin','shirt'),('skin','bag'),('sleeve','bag'),('sleeve','cape'),('sleeve','shirt')]:overlap(a,b)
skinobj=sc.objects[skin]
def region(i):
    g=max(list(skinobj.data.vertices[i].groups)[1:],key=lambda g:g.weight)
    return skinobj.vertex_groups[g.group].name
data={}
for i,pt in enumerate(objects[skin][0]):
    nearest,_,_,dist=trees['book'].find_nearest(pt)
    data.setdefault(region(i),[]).append((dist*1000,i,xyz(nearest)))
# Test the cuff regions in rest space, not only their contact count.
for i,j in overlap('skin','sleeve'):
    assert all(region(v).startswith(('Hand','Forearm')) for v in zones['skin'][1][i])
    assert all(sc.objects[sleeve].data.vertices[v].co.z>.954 for v in zones['sleeve'][1][j])
tips={}
for side in ['_L','_R']:
    for name in ['Thumb','Index','Middle','Ring','Pinky']:
        key=name+'3'+side
        d,i,near=min(data[key])
        tips[key]=dict(gap_mm=d,point=xyz(objects[skin][0][i]),book=near)
    assert min(data['Hand'+side])[0]<1.5
print('Contacts',metrics)
print('Tip clearances (mm)',{k:round(v['gap_mm'],3) for k,v in tips.items()})
assert all(0<t['gap_mm']<.5 for t in tips.values())
assert not any(n for k,n in metrics.items() if k!='skin-sleeve')
joints={k:xyz(bones[k].head) for k in bones.keys()}
(out/'geometry.json').write_text(json.dumps(dict(contacts=metrics,tips=tips,
    nearest_mm={k:min(v)[0] for k,v in data.items()},joints=joints),indent=2))
