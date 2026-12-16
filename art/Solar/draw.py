# Additional editable draw action. The two palms travel on the same line
# until the tip clears. Solve the arm lengths in the torso's local frame.
from mathutils import Matrix
draw=[]
sc.frame_end=211
sc.timeline_markers.new('Sheathed',frame=151)
sc.timeline_markers.new('Clear tip',frame=187)
sc.timeline_markers.new('Raise',frame=211)
def solve(side,x,height,depth):
 d=1 if side=='R' else -1
 dx=x-d*.345
 a=math.sqrt(.395**2-dx**2)
 b=math.hypot(.335+.092*1.38,.034*1.38)
 distance=math.hypot(1.47-height,depth)
 tilt=math.atan2(depth,1.47-height)
 assert abs(a-b)<distance<a+b
 shoulder=tilt-math.acos((a*a+distance**2-b*b)/(2*a*distance))
 fore=tilt+math.acos((b*b+distance**2-a*a)/(2*b*distance))
 # -Y is down the arm, the exported right palm is mirrored around X.
 lower=q(fore+d*math.atan2(.034*1.38,.335+.092*1.38),0,0)
 upper=q(shoulder,0,math.asin(dx/.395))
 # Distribute the axial rotation into the shoulder instead of twisting the elbow.

 return upper,upper.inverted() @ lower
def fromrow(row,key):
 x,y,z,w=row[key]
 return Quaternion((w,x,y,z))
def smooth(v):
 v=max(0,min(1,v))
 return v*v*(3-2*v)
for i in range(61):
 f=151+i
 sc.frame_set(f)
 u=smooth(i/36)
 lift=smooth((i-36)/24)
 row=frames[29]
 for o in nodes:
  if o.name in row:o.rotation_quaternion=fromrow(row,o.name)
 torso.rotation_quaternion=q(0,-1.19+.55*u).slerp(fromrow(row,'Torso'),lift)
 head.rotation_quaternion=q(0,.97-.45*u).slerp(fromrow(row,'Head'),lift)
 wrist.rotation_quaternion=q(0,math.pi-.0001).slerp(fromrow(row,'Wrist'),lift)
 torso.location.y=row['drop']*(.4+.6*u)
 torso.keyframe_insert('location',frame=f)
 for side,x in [('R',.012+.675*u),('L',-.231-.456*u)]:
  upper,lower=solve(side,x,1.12+.115*u,.43+.018*u)
  for prefix,v in [('Upper',upper),('Lower',lower)]:
   name=prefix+side
   o=bpy.data.objects[name]
   o.rotation_quaternion=v.slerp(fromrow(row,name),lift) if side=='R' else v.slerp(q(.04,0,-.27) if prefix=='Upper' else q(.57),lift)
 for d,side in [(1,'R'),(-1,'L')]:
  thigh=bpy.data.objects['Thigh'+side]
  thigh.rotation_quaternion=q(.32,.34,d*.125).slerp(fromrow(row,'Thigh'+side),lift)
 data={'drop':round(torso.location.y,6)}
 for o in nodes:
  if o.name not in row:continue
  v=o.rotation_quaternion.normalized()
  if previous[o.name].dot(v)<0:v.negate()
  previous[o.name]=v
  o.rotation_quaternion=v
  o.keyframe_insert('rotation_quaternion',frame=f)
  data[o.name]=[round(w,6) for w in (v.x,v.y,v.z,v.w)]
 # Carry the separate sheath on the support palm for the preview.
 pivot=bpy.data.objects['UpperL'].rotation_quaternion @ bpy.data.objects['LowerL'].rotation_quaternion
 orient=pivot.inverted() @ q(0,math.pi+1.34*lift,-math.pi/2)
 scabbard.rotation_quaternion=orient @ Quaternion((1,0,0),-math.pi/2)
 scabbard.location=Vector((0,-.462,-.047))+orient @ Vector((0,-.29*.84,0))
 scabbard.keyframe_insert('rotation_quaternion',frame=f)
 scabbard.keyframe_insert('location',frame=f)
 draw.append(data)
(root/'src/solar-draw.json').write_text(json.dumps(draw,separators=(',',':')))
