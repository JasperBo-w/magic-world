import {MathUtils} from 'three';
import {section,width} from './climb-route.js';
import {along,right,deck,court,C,S,crossScale,station,east,north,stretch,scale,clearance} from './viaduct-route.js';

// The paving, masonry, player and camera share the same survey. Coordinates
// inside the outline are metres along and across the bridge, even in the arch.
const road=section(court.s),height=deck(court.left)[1];
export const mouth=[-1,1].map(s=>road.point(s*width(court.s,s)));
export const jamb=[[-21.69,height,358.91],[-12.64,height,357.32]];
export const troughs=[[-6.65,-1.23,Math.PI/2,2.41],[-4.98,-2.44,0,2.88]];
export const troughWidth=.813,seat={x:2.632,width:.87,length:5.09},cap={offset:2.63,width:1.38,depth:1.44};
export const gateAngle=.17,wallWidth=.68;
const {cos,sin,hypot}=Math,{clamp}=MathUtils;
const local=(x,d)=>[along(x,d),right(x,d)];
const front=(x,d)=>(x-road.x)*road.k+(d-road.d)*road.c;
const apron=([x,,d],[u,,v],side)=>{
  const length=hypot(u-x,v-d),w=side*wallWidth*.5/length;
  return [local(x-road.k+(v-d)*w,d-road.c-(u-x)*w),local(x+(v-d)*w,d-(u-x)*w),
    local(u+(v-d)*w,v-(u-x)*w)];
};
// The gate is rotated in the original city frame, then stretched along
// the east axis. The two flag bases consequently have skewed footprints.
function gate(u,v){
  const x=stretch*(u*cos(gateAngle)-v*sin(gateAngle)),d=u*sin(gateAngle)+v*cos(gateAngle)-5;
  return [(x*east*stretch+d*north)/scale,(x*north-d*east*stretch)/scale];
}
const pillar=(s,k)=>gate(s*(seat.x-seat.width/2),k*seat.length/2);
const flag=(s,k=1)=>{
  const r=s*(cap.offset-k*cap.depth/2)*crossScale;
  return [station(-cap.width/2,r),r];
};
const [side,end]=troughs,tx=side[0]+troughWidth/2,rz=end[1]+troughWidth/2;
const lip=end[0]+(end[3]+.097)/2,back=court.far+.06+wallWidth/2;
const [ft,fr]=flag(-1),[ot,or]=flag(-1,-1);
const railPoint=(t,s)=>[t,s*clearance(t,s*2.5)];
// End caps are outside the handoff planes so there is no collision
// across the open stair or across the threshold onto the bridge.
const outline=[
  ...apron(mouth[0],jamb[0],1),pillar(-1,-1),pillar(-1,1),
  gate(-2.54,seat.length/2),[tx,-.21],[tx,rz],[lip,rz],[lip,back],
  [ft+(ot-ft)*(back-fr)/(or-fr),back],[ft,fr],[station(cap.width/2,fr),fr],
  [station(cap.width/2,back),back],railPoint(1,-1),railPoint(3,-1),railPoint(5,-1),
  railPoint(5,1),railPoint(3,1),[station(cap.width/2,-fr),-fr],flag(1),flag(1,-1),
  gate(seat.x-seat.width/2,1.8),pillar(1,-1),...apron(mouth[1],jamb[1],-1).reverse()
];
const edges=outline.map(([a,b],i)=>{
  const [c,d]=outline[(i+1)%outline.length],u=c-a,v=d-b;
  return {a,b,d,u,v,l:u*u+v*v};
});
export function inCourt(x,d){
  return x> -25&&x< -10&&d>354&&d<371&&front(x,d)>=0&&along(x,d)<4;
}
export function courtLevel(x,d){
  // The apron rises less than 2 cm between the flat jambs and the final stair.
  const [a,b]=jamb,dx=b[0]-a[0],dd=b[2]-a[2];
  const gap=((a[2]-d)*dx+(x-a[0])*dd)/hypot(dx,dd);
  return gap<=0?height:height+(road.y-height)*gap/(gap+Math.max(0,front(x,d)));
}
// Measure the distance to the masonry. Circular clearance keeps the feet
// sliding around corners instead of snapping onto a different guide line.
function contact(t,r,radius){
  let inside=false,best=Infinity,edge,x,z;
  for(const e of edges){
    const {a,b,d,u,v,l}=e;
    if((b>r)!==(d>r)&&t<a+(r-b)*u/v)inside=!inside;
    const f=clamp(((t-a)*u+(r-b)*v)/l,0,1);
    const dx=t-a-f*u,dz=r-b-f*v,q=dx*dx+dz*dz;
    if(q<best){best=q;edge=e;x=dx;z=dz}
  }
  if(inside&&best>=radius*radius-1e-9)return null;
  if(best<1e-12){
    const k=radius/Math.sqrt(edge.l);
    return [t-edge.v*k,r+edge.u*k];
  }
  const k=(inside?1:-1)*radius/Math.sqrt(best)-1;
  return [t+x*k,r+z*k];
}
export function boundCourt(f){
  let t=along(f.x,-f.z),r=right(f.x,-f.z);
  // Usually one edge. A tight inside corner can require both constraints.
  for(let i=0;i<24;i++){
    const hit=contact(t,r,.34);
    if(!hit)return;
    f.x+=C*(hit[0]-t)+S*(hit[1]-r);
    f.z+=C*(hit[1]-r)-S*(hit[0]-t);
    [t,r]=hit;
  }
}
export const courtCamera=(x,d)=>!!contact(along(x,d),right(x,d),.17);
