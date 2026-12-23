import {MathUtils} from 'three';
import {at,nearest,sight,summit,walkLine} from './climb-route.js';

// The seven original spans were stretched in the academy's east axis, before
// rotating the whole city. Use metres along the resulting centre line (t)
// and perpendicular to it (r, positive towards the plain) for play.
const {hypot,cos,sin,atan2,abs,min}=Math;
const {clamp,lerp,smoothstep:step}=MathUtils;
export const bridgeLength=hypot(116,104),east=116/bridgeLength,north=104/bridgeLength;
export const stretch=1.78,turn=-.26,scale=hypot(east*stretch,north);
const bearing=atan2(north,east*stretch)+turn;
export const C=cos(bearing),S=sin(bearing),crossScale=stretch/scale;
const skew=(stretch*stretch-1)*east*north/scale/crossScale;
const dx=105-116*stretch-122,dd=54-213;
const X=241+dx*cos(turn)-dd*sin(turn),D=462+dx*sin(turn)+dd*cos(turn);
export const span=bridgeLength/7,gateT=194.84,limit=gateT-2.6;
// Common cut lines for the last stair, the turning court and the first bay.
export const course=i=>lerp(-.95,gateT+.22,i/265);
export const court={s:summit-8.5,left:-7.56,right:course(4),near:3.45,far:-3.18};
export const along=(x,d)=>(x-X)*C+(d-D)*S;
export const right=(x,d)=>(x-X)*S-(d-D)*C;
export const localU=(t,r)=>(t-skew*r)/scale;
export const station=(u,r=0)=>u*scale+skew*r;
const landing=at(summit);
export const entry=along(landing.x,landing.d);
const offset=right(landing.x,landing.d);
export const endS=summit+limit-entry;
export const westDrop=u=>14*(1-step(u,6,bridgeLength));
// The stone deck is made from straight chords, not the smooth curve of
// the distant arch undersides. Survey the crossfall as well as the rise.
export function grade(u){
  const j=clamp(Math.floor(u/span),0,6);
  return 64+.86*(-8.35+20*u/bridgeLength-lerp(westDrop(j*span),westDrop((j+1)*span),u/span-j));
}
export function floorY(t,r){
  const u=localU(t,r);
  return lerp(landing.y,grade(u)+.084,step(u,-.66,.8));
}
export function deck(t,r=0,h=0){
  return [X+C*t+S*r,floorY(t,r)+h,D+S*t-C*r];
}
export function rail(u){return crossScale*(1.89+.81*clamp(1-u/span,0,1))}
// The deeper plinths at the banner poles project into the walking lane.
export function clearance(t,r){
  const u=localU(t,r),near=abs(u-span*Math.round(u/span));
  const edge=rail(u)-.32-.31*(1-step(near,.49,1.35));
  // The first two pedestals are offset along the span. The court handles
  // those individually. Beyond them follow the exposed inner rail.
  if(t<28)return min(rail(u)-.405,lerp(2.8,1.99,step(t,0,28)));
  return min(edge,1.99-.38*step(t,gateT-5,gateT-1));
}
export function onDeck(x,d){
  return d>363.22&&x>=landing.x&&(x> -14.88||d>=364.53+.14*(landing.x-x));
}
export function boundDeck(f){
  const t=clamp(along(f.x,-f.z),entry,limit),r=right(f.x,-f.z);
  const edge=clearance(t,r)-.36;
  const side=clamp(r,-edge,edge);
  f.x=X+C*t+S*side;f.z=-(D+S*t-C*side);
}
export function spanPoint(s){
  const t=clamp(entry+s-summit,entry,limit);
  const [x,y,d]=deck(t,offset*(1-step(t,entry,4.8)));
  return {x,y,d,s:t-entry+summit};
}
export const guidePoint=s=>s>summit?spanPoint(s):walkLine(s);
export function routeNear(x,d){
  if(onDeck(x,d)){
    const t=along(x,d);
    if(t>=entry)return spanPoint(summit+t-entry);
  }
  return nearest(x,d);
}
export function bridgeSight(s){
  if(s<=summit)return sight(s);
  const t=entry+s-summit,k=step(t,entry,9),towardGate=step(t,87,164);
  // Allow the crown of the observatory into view on the central spans,
  // then settle on the rose above the doors, keeping the road in frame.
  const yaw=lerp(1.259,Math.PI/2-bearing-.14*(1-towardGate),k);
  const pitch=lerp(-.027,-.089-.102*step(t,19,99)+.119*towardGate-.15*step(t,168,192),k);
  return {yaw:Math.PI-yaw,pitch};
}
export const crossingStops={midspan:summit+91-entry,portal:summit+163-entry,doors:endS};
