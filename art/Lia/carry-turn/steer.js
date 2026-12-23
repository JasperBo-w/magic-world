// Walking coordinates are independent of the orbit camera. +X is Lia's left.
const V=T.Vector3,Q=T.Quaternion,up=new V(0,1,0);
const yaw=a=>new Q().setFromAxisAngle(up,a);
let bearing=0,bend=0,lean=0,drop=0;
const here=new V(),history=[new V()];
const legs=['L','R'].map((side,i)=>({
 side,origin:new V(),angle:0,
 swing:i?[[2.0814,2.55],[3.1814,3.65],[5.3814,5.959]]:[[1.435,2],[2.6314,3.1],[4.8314,5.3]]
}));
const node=name=>model.getObjectByName(name);
function point(o){return model.worldToLocal(o.getWorldPosition(new V()))}
function orientation(o){
 return model.getWorldQuaternion(new Q()).invert().multiply(o.getWorldQuaternion(new Q()));
}
function setOrientation(o,q){
 o.quaternion.copy(orientation(o.parent).invert().multiply(q).normalize());
 o.updateWorldMatrix(false,true);
}
function follow(ds,dt,sign){
 const smooth=T.MathUtils.smoothstep;
 const ramp=smooth(time,1.38,1.79)*(1-smooth(time,4.82,5.24));
 bend=T.MathUtils.damp(bend,sign,6.5,dt);
 const delta=ds*.48*bend*ramp;
 const increment=new V(0,0,ds).applyQuaternion(yaw(bearing+delta*.5));
 here.add(increment);bearing+=delta;
 if(here.distanceTo(history.at(-1))>.055){history.push(here.clone());if(history.length>145)history.shift()}
 const localStep=increment.applyQuaternion(yaw(-bearing));
 const hips=node('Hips'),book=node('Atlas');
 model.updateMatrixWorld(true);
 drop=0;
 for(const leg of legs){
  const {side,origin}=leg;
  const [upper,lower,shoe]=['Thigh_','Shin_','Foot_'].map(k=>node(k+side));
  const a=point(upper),b=point(lower),c=point(shoe);
  // Keep a straight reference frame for each planted boot, including heel/toe roll.
  origin.applyQuaternion(yaw(-delta)).sub(localStep);
  leg.angle-=delta;
  origin.add(new V(0,0,ds).applyQuaternion(yaw(leg.angle)));
  // Release only during swing. At the next heel strike the foot faces the new course.
  // The right swing ends on the loop seam, even when the clip jumps to braking.
  for(const [start,end] of leg.swing){
   const t=side==='R'&&time>=4.75&&time<4.85?time-2.2:time;
   if(t+1e-9<start||t-dt>=end)continue;
   const a0=1-smooth(t-dt,start,end),a1=1-smooth(t,start,end);
   const ratio=a0>1e-9?a1/a0:0;
   leg.angle*=ratio;origin.multiplyScalar(ratio);
  }
  if(mode==='idle'||(time>=6.04&&mode==='stop')){leg.angle=0;origin.setScalar(0)}
  const goal=c.clone().applyQuaternion(yaw(leg.angle)).add(origin);
  const l1=a.distanceTo(b),l2=b.distanceTo(c);
  const d=goal.clone().sub(a);
  const reach=l1+l2-.00045;
  drop=Math.max(drop,-d.y-Math.sqrt(Math.max(0,reach*reach-d.x*d.x-d.z*d.z)));
  Object.assign(leg,{upper,lower,shoe,goal,l1,l2,a,b,c});
 }
 // Lower the pelvis only as far as needed to reach the outside footprint.
 hips.position.y-=drop;book.position.y-=drop;
 model.updateMatrixWorld(true);
 for(const {upper,lower,shoe,goal,l1,l2,a,b,c,angle} of legs){
  const boot=yaw(angle).multiply(orientation(shoe));
  const axis=goal.clone().sub(point(upper)),length=axis.length();axis.normalize();
  const oldLine=c.clone().sub(a).normalize();
  const pole=b.clone().sub(a);pole.addScaledVector(oldLine,-pole.dot(oldLine)).normalize();
  pole.applyQuaternion(yaw(angle*.48));
  pole.addScaledVector(axis,-pole.dot(axis)).normalize();
  const along=(length*length+l1*l1-l2*l2)/(2*length);
  const thigh=axis.multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,l1*l1-along*along)));
  const align=(joint,from,to)=>setOrientation(joint,new Q().setFromUnitVectors(from.normalize(),to.normalize()).multiply(orientation(joint)));
  align(upper,b.clone().sub(a),thigh);
  const knee=point(lower);
  align(lower,point(shoe).sub(knee),goal.clone().sub(knee));
  setOrientation(shoe,boot);
 }
 // Turn the gaze into the bend. Rotate the book around the same spine pivot as both arms.
 lean=T.MathUtils.damp(lean,bend*ramp,6,dt);
 const spine=node('Spine'),head=node('Head'),p=point(spine);
 const torso=yaw(.075*lean).multiply(new Q().setFromAxisAngle(new V(0,0,1),-.039*lean));
 setOrientation(spine,torso.clone().multiply(orientation(spine)));
 book.position.sub(p).applyQuaternion(torso).add(p);book.quaternion.premultiply(torso);
 setOrientation(head,yaw(.145*lean).multiply(orientation(head)));
 model.updateMatrixWorld(true);
}
function drawRoute(){
 const pos=p=>((here.x-p.x)*15).toFixed(1)+' '+((here.z-p.z)*15).toFixed(1);
 $('#trail').setAttribute('d','M'+history.map(pos).join(' L')+' L0 0');
 $('#arrow').setAttribute('transform','rotate('+(-bearing*180/Math.PI)+')');
 $('#heading').textContent='航向 '+((Math.round(-bearing*180/Math.PI)%360+360)%360)+'°';
}
