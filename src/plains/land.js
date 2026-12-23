import {MathUtils} from 'three';
import {noise} from '../pass/valley.js';
import {nearest,distanceToEdge,mountainside,summit} from './climb-route.js';
import {along as deckT,right as deckR,onDeck,boundDeck,floorY,deck,limit,court} from './viaduct-route.js';
import {inCourt,boundCourt,courtLevel} from './gate-footprint.js';
const {cos,sin,abs,min,max,exp}=Math;
const {clamp,smoothstep:step,lerp}=MathUtils;
export const firstRise=95,finish=197,bridgeX=-5.8,bridgeD=26,grade=.49;
export const waystone={x:6.35,d:202.5,angle:.35};
export const postEnd=294,perch={x:-27.92,d:296.65};
export const inn={x:-40.35,d:296.7,a:.82,w:10.5,l:6.4};
export const stable={x:-19.75,d:295,a:-.84,w:9,l:5};
export const c=1/Math.hypot(1,grade),s=c*grade;
export const span=6.5,halfDeck=2.04;
export const along=(x,d)=>(x-bridgeX)*s+(d-bridgeD)*c;
export const across=(x,d)=>(x-bridgeX)*c-(d-bridgeD)*s;
export const bridgePoint=(u,y,t)=>[bridgeX+c*u+s*t,y,bridgeD-s*u+c*t];
export const crown=t=>.76+1.25*Math.pow(max(0,cos(t*Math.PI/(2*span))),1.45);
const knots=[[-15,4,-.15],[0,0,-.23],[6,-2.05,-.56],[15,-9.31,-.23],[19,-9.23,grade],[33,-2.37,grade],
  [43,1.1,-.04],[60,-6.2,.05],[84,5.5,.18],[106,3,-.22],[146,-7,.05],
  [213,12,.12],[294,-29,-.11],[430,20,.2]];
export function center(d){
  return track(knots,d);
}
function track(points,d){
  let k=1;
  while(k<points.length-1 && d>points[k][0])k++;
  const [a,x,l]=points[k-1],[b,y,r]=points[k],h=b-a,t=clamp((d-a)/h,0,1);
  return lerp(x,y,t*t*(3-2*t))+h*t*(1-t)*(l*(1-t)-r*t);
}
export const fork=44,millEnd=118;
const lane=[[fork,center(fork),-.18],[51,-4.8,-1.51],[62,-27.8,-1.43],
  [74,-40.5,-1.27],[83,-51.7,-.93],[95,-69.2,-1.11],[106,-77.8,-.69],
  [113,-83.4,-.72],[122.3,-88.29,-.46]];
export const millRoad=d=>d<=fork?center(d):track(lane,d);
// Use the same perpendicular distance for the worn tracks and the plants.
// Tabulate the local tangent once for the millions of grass roots.
const laneX=[],laneScale=[];
for(let i=0;i<=800;i++){
  const d=fork+i*.1;
  laneX.push(millRoad(d));
  laneScale.push(1/Math.hypot(1,(millRoad(d+.05)-millRoad(d-.05))*10));
}
export function laneDistance(x,d){
  if(d<fork||d>=124||x>4||x< -97)return 12;
  const t=(d-fork)*10,k=t|0,f=t-k;
  return min(12,abs(x-lerp(laneX[k],laneX[k+1],f))*lerp(laneScale[k],laneScale[k+1],f));
}
export function yardWear(x,d){
  if(d>270){
    if(d>299&&d<324&&x> -56&&x< -24){
      const trail=nearest(x,d);
      if(trail&&trail.s<49&&trail.r<2.7)
        return max(1-step(trail.r,1.34,2.65),1-step(d,299,301));
    }
    if(d>310||x< -54||x> -8)return 0;
    // Foot traffic fans out to the front doors and contracts at the gate.
    const court=1-step(((x+29.8)/8.55)**2+((d-293.9)/8.4)**2,.24,1.16);
    const entry=(1-step(abs(x-center(d)),1.05,2.6))*step(d,277,288)*(1-step(d,297,305));
    const doorstep=({x:u,d:v,a,w,l})=>{
      const along=abs((x-u)*cos(a)+(d-v)*sin(a));
      const depth=(d-v)*cos(a)-(x-u)*sin(a);
      return (1-step(along,w*.5-.35,w*.5+.93))*step(depth,-l*.5-4.15,-l*.5-1.35)*(1-step(depth,l*.5-.12,l*.5+1));
    };
    return max(court,entry,doorstep(inn),doorstep(stable));
  }
  if(d<111||x> -73||x< -106||d>140)return 0;
  const path=(a,b,u,v,w)=>{
    const t=clamp(((x-a)*u+(d-b)*v)/(u*u+v*v),0,1);
    return 1-step((x-a-t*u)**2+(d-b-t*v)**2,.15,w*w);
  };
  const turn=((x+87)/5.9)**2+((d-120.5)/4.65)**2;
  return max(1-step(turn,.15,1.15),path(-86,119,5.5,9.3,1.66),path(-89,120,-11.3,11,1.57));
}
export const cottages=[[-82,130,.664],[-99,133,-.492]];
// A narrow extension along the surveyed cart track, ending in a small
// turning area. Keep the old meadow and western lane bounds intact.
const crestX=center(finish),turnRadius=9;
export function nearStone(x,d,margin){
  const dx=x-waystone.x,dd=d-waystone.d;
  return dx*dx+dd*dd<(.91+margin)**2;
}
// Simple oriented footprints shared by walking and the third-person boom.
const obstacles=[];
export function obstacle(x,d,w,l,angle=0,top=8){
  obstacles.push({x,d,w:w/2,l:l/2,c:cos(angle),s:sin(angle),top});
}
export function farmCamera(x,y,d){
  if(d<54||d<270&&x> -25)return false;
  return obstacles.some(o=>y<o.top&&abs((x-o.x)*o.c+(d-o.d)*o.s)<o.w+.38&&
    abs((d-o.d)*o.c-(x-o.x)*o.s)<o.l+.38);
}
function farmBounds(f){
  const x=f.x,d=-f.z;
  if(inCourt(x,d)){boundCourt(f);return}
  if(onDeck(x,d)){boundDeck(f);return}
  if(d>309){
    const trail=nearest(x,d);
    if(trail&&(d>310||trail.r<2.3)){
      const gap=max(0,distanceToEdge(trail,x,d)+.57);
      const k=gap/(trail.r||1);
      f.x=x+(trail.x-x)*k;f.z=-(d+(trail.d-d)*k);
      if(trail.s>=summit-.001)f.z=max(f.z,-trail.d);
      return;
    }
  }
  let X=clamp(x,-31,31),D=clamp(d,-9,firstRise),best=(x-X)**2+(d-D)**2;
  if(d>firstRise){
    const end=min(d,postEnd),cx=center(end);
    const width=turnRadius+4*(1-step(end,firstRise,finish));
    const u=clamp(x,cx-width,cx+width),dist=(x-u)**2+(d-end)**2;
    if(dist<best){best=dist;X=u;D=end}
    if(d>finish){
      const dx=x-crestX,dd=d-finish,r=Math.hypot(dx,dd),gap=max(0,r-turnRadius);
      if(gap*gap<best){best=gap*gap;X=x-dx*gap/r;D=d-dd*gap/r}
    }
    if(d>268){
      // Rounded yard including a passage behind both buildings.
      const u=clamp(x,-43,-17),v=clamp(d,288,302);
      const dx=x-u,dd=d-v,r=Math.hypot(dx,dd),gap=max(0,r-7);
      if(gap*gap<best){best=gap*gap;X=x-dx*gap/(r||1);D=d-dd*gap/(r||1)}
    }
  }
  if(best>0&&x< -20&&d>43){
    // Join the original rectangle to a strip along the lane and a round
    // farmyard. Project to the nearest edge, including at inside corners.
    for(let i=2;i<lane.length;i++){
      const [a,b]=lane[i-1],[c,e]=lane[i],dx=e-b,dd=c-a;
      const t=clamp(((x-b)*dx+(d-a)*dd)/(dx*dx+dd*dd),0,1);
      const u=x-b-t*dx,v=d-a-t*dd,r=Math.hypot(u,v),gap=max(0,r-12);
      if(gap*gap<best){best=gap*gap;X=x-u*gap/(r||1);D=d-v*gap/(r||1)}
    }
    const r=Math.hypot(x+90,d-126),gap=max(0,r-19);
    if(gap*gap<best){X=x-(x+90)*gap/(r||1);D=d-(d-126)*gap/(r||1)}
  }
  if(X< -25&&D>54||D>270)for(const o of obstacles){
    const a=(X-o.x)*o.c+(D-o.d)*o.s,b=(D-o.d)*o.c-(X-o.x)*o.s;
    const u=clamp(a,-o.w,o.w),v=clamp(b,-o.l,o.l),r=Math.hypot(a-u,b-v);
    if(r>=.34)continue;
    let dx=0,dd=0;
    if(r>0){dx=(a-u)*(.34/r-1);dd=(b-v)*(.34/r-1)}
    else if(o.w-abs(a)<o.l-abs(b))dx=(a<0?-1:1)*(o.w+.34)-a;
    else dd=(b<0?-1:1)*(o.l+.34)-b;
    X+=o.c*dx-o.s*dd;D+=o.s*dx+o.c*dd;
  }
  if(nearStone(X,D,.33)){
    const a=Math.atan2(D-waystone.d,X-waystone.x);
    X=waystone.x+1.24*cos(a);D=waystone.d+1.24*sin(a);
  }
  f.x=X;f.z=-D;
}
export function stream(x){
  const dx=x-bridgeX;
  return bridgeD-grade*dx+step(abs(dx),3,18)*(grade*dx+2.8*sin(dx*.24)-.24*dx+2*sin(dx*.091));
}
export const bank=(x,d)=>abs(d-stream(x))*(c+(1-c)*step(abs(x-bridgeX),3,15));
export const bedWidth=x=>2.32+.37*sin(x*.57)+.21*sin(x*1.48);
// The walk, stream crossing and wildflower patches keep their surveyed
// heights. Outside them, broad offset ridges catch the light from the west.
function foothills(x,d){
  const weight=max(step(abs(x),36,58),step(d,113,142))*
    step(d,35,78)*(1-step(d,265,355))*(1-step(abs(x),188,282));
  if(!weight)return 0;
  const u=x+.21*d+6*sin(d*.058);
  const v=d+7*sin(x*.036)+.14*x;
  const rise=(cx,cd,w,r)=>exp(-(((u-cx)/w)**2+((v-cd)/r)**2));
  return weight*(2.95*rise(-33,80,29,22)+3.5*rise(78,106,41,22)
    +4.5*rise(-57,163,53,31)+5.1*rise(98,165,54,28)
    +4.9*rise(31,205,68,30)+7.7*rise(172,251,62,43)+5.9*rise(-102,245,67,38)
    +.83*sin(v*.087+.8*sin(u*.061))+1.32*(noise(u*.031,v*.04)-.48));
}
export function soil(x,d){
  const t=along(x,d),u=across(x,d),dist=bank(x,d);
  const hills=(noise(x*.019,d*.014+35)-.47)*4.8+1.5*sin(.043*d+.4)*cos(.038*x)+
    .65*(noise(x*.07,d*.051)-.5);
  const near=5.12-4.05*step(d,-4,21)+.24*sin(x*.36+d*.14)+.23*cos(.46*d+x*.13);
  // Beyond the last grass instances, low sunlit folds mask the straight
  // seam between the plain and the distant pine forest.
  const distant=d>240&&d<452?step(d,240,306)*(1-step(d,374,452))*
    (3.25+2.46*sin(x*.029+.042*d)+1.05*cos(d*.077+x*.035)+2.5*noise(x*.046,d*.022)):0;
  const meadow=distant+foothills(x,d)+lerp(near,1.02+hills,step(d,28,68))+
    4.9*exp(-(((x+90)/30)**2+((d-126)/34)**2))+.045*(noise(x*1.6,d*1.2)-.5);
  const edge=dist-bedWidth(x);
  const shelf=lerp(-.58,.68,step(edge,-1.02,1.55));
  let y=lerp(shelf,meadow,step(edge,1.37,8.8));
  const landing=(1-step(abs(u),2.1,3.73))*step(abs(t),3.1,5.8)*(1-step(abs(t),6.5,10.2));
  const ruts=abs(abs(x-center(d))-.68);
  const base=lerp(y-.033*(1-step(ruts,.02,.4))*(1-step(abs(d-52),75,122)),.755,landing);
  return d>309?mountainside(x,d,base):base;
}
export function surface(x,d){
  if(inCourt(x,d))return deckR(x,d)<=court.near?floorY(deckT(x,d),deckR(x,d)):courtLevel(x,d);
  if(onDeck(x,d))return floorY(deckT(x,d),deckR(x,d));
  if(d>309){
    const p=nearest(x,d);
    if(p&&distanceToEdge(p,x,d)<.2)return d>=312?p.y:lerp(soil(x,d),p.y,step(d,309,312));
  }
  const t=along(x,d);
  return abs(t)<=span && abs(across(x,d))<=halfDeck ? crown(t):soil(x,d);
}
// Sample the longitudinal grade underneath the traveller, including lateral detours.
let focusX=0;
export const setFootLine=x=>{focusX=x};
export const level=d=>surface(focusX,d);
const [doorX,,doorD]=deck(limit);
export const world={
  start:{x:0,z:0,yaw:Math.PI},ground:(x,z)=>surface(x,-z),home:[0,-42],
  edge:Math.ceil(Math.hypot(doorX,doorD-42)+2),colliders:[],
  blockers(f){
    farmBounds(f);
    let d=-f.z;
    const u=across(f.x,d),t=along(f.x,d);
    // A player may approach either bank. Only the arch provides a dry crossing.
    if(abs(t)<span && abs(u)<halfDeck){
      const limit=halfDeck-.55;
      const side=clamp(u,-limit,limit);
      f.x=bridgeX+c*side+s*t;
      d=bridgeD-s*side+c*t;
    }else{
      const b=stream(f.x),margin=bedWidth(f.x)+.69;
      if(abs(d-b)<margin)d=b+(d>=b?margin:-margin);
      if(abs(t)<span && abs(u)>=halfDeck && abs(u)<halfDeck+.28){
        const side=Math.sign(u)*(halfDeck+.28);
        f.x=bridgeX+c*side+s*t;d=bridgeD-s*side+c*t;
      }
    }
    f.z=-d;
  }
};
