import {CatmullRomCurve3,Vector3,MathUtils} from 'three';

const {clamp,lerp,smoothstep:step}=MathUtils;
const {hypot,atan2,min,max}=Math;
// Coordinates run east, up and north. A single distance along the road can
// distinguish the three passes across the same northing on the cliff.
const marks=[
  [-29,2.38,294],[-29.46,2.98,300],[-29.4,3.56,306],[-31,4.39,312],
  [-38,6.54,318.3],[-54,10.36,317.1],[-66,13.04,315.8],[-77,15.7,318],
  [-82,17.6,325],[-78.5,19.04,331.2],[-68,21.54,332.5],[-55,24.27,328.6],
  [-47,24.58,327.5],[-39,24.94,329.1],[-35.8,26.58,334.6],[-39.4,28.7,340.4],
  [-50,31.68,342.7],[-54.5,34.14,348.4],[-52.2,36.42,353.7],[-43.3,38.66,354.1],
  [-33.1,41.64,351.5],[-24.6,43.95,351.4],[-18.8,44.82,354.1],
  [-17.11,44.87,358.6],[-17.12,44.87,361.9],[-16.85,44.87,364.6]
];
const curve=new CatmullRomCurve3(marks.map(p=>new Vector3(...p)));
const count=(marks.length-1)*40,points=[],bins=new Map();
const cell=(x,d)=>Math.floor(x/6)+64*Math.floor(d/6);
let length=0;
for(let i=0;i<=count;i++){
  const {x,y,z:d}=curve.getPoint(i/count),prev=points.at(-1);
  if(prev){
    prev.dx=x-prev.x;prev.dd=d-prev.d;prev.len=hypot(prev.dx,prev.dd);
    length+=prev.len;
    // Index complete segments, including both endpoints at a cell boundary.
    for(let a=Math.floor((min(prev.x,x)-6)/6);a<=Math.floor((max(prev.x,x)+6)/6);a++)
      for(let b=Math.floor((min(prev.d,d)-6)/6);b<=Math.floor((max(prev.d,d)+6)/6);b++){
        const id=a+64*b;
        if(!bins.has(id))bins.set(id,[]);
        bins.get(id).push(prev);
      }
  }
  points.push({x,y,d,s:length});
}
export const summit=length,overlook=points[12*40].s;
export const stops={foot:0,steps:points[4*40].s,turn:points[8*40].s,view:overlook,
  upper:points[15*40].s,approach:points[19*40].s,gate:points[21*40].s,arch:summit-5,bridge:summit,court:summit};
export function at(s){
  s=clamp(s,0,length);
  let l=0,h=count;
  while(h-l>1){const m=(l+h)>>1;if(points[m].s<=s)l=m;else h=m}
  const a=points[l],b=points[h],v=(s-a.s)/a.len;
  return {x:a.x+a.dx*v,d:a.d+a.dd*v,y:lerp(a.y,b.y,v),s};
}
export function nearest(x,d){
  const list=bins.get(cell(x,d));
  if(!list)return null;
  let best=36,s=-1;
  for(const p of list){
    const u=x-p.x,v=d-p.d,t=clamp((u*p.dx+v*p.dd)/(p.len*p.len),0,1);
    const r=(u-t*p.dx)**2+(v-t*p.dd)**2;
    if(r<best){best=r;s=p.s+t*p.len}
  }
  if(s<0)return null;
  return {...at(s),r:Math.sqrt(best)};
}
// Right-hand edge of the overlook fans out over the valley.
export const terrace=s=>1-step(Math.abs(s-overlook),2.4,8);
export const width=(s,side)=>2.27+(side>0?1.86*terrace(s):0)+.55*step(s,length-26,length-15)-.42*step(s,length-10,length-4);
export function section(s){
  const {x,d,y}=at(s),a=at(s-.37),b=at(s+.37);
  const angle=atan2(b.x-a.x,b.d-a.d),c=Math.cos(angle),k=Math.sin(angle);
  return {x,d,y,c,k,angle,point:(u,h=0,v=0)=>[x+c*u+k*v,y+h,d-k*u+c*v]};
}
export function distanceToEdge(p,x,d){
  const {c,k}=section(p.s);
  return p.r-width(p.s,(x-p.x)*c-(d-p.d)*k);
}
export function walkLine(s){
  const p=at(s),delta=Math.abs(s-overlook);
  if(delta>=11)return p;
  const [x,y,d]=section(s).point(3.16*(1-step(delta,.5,11)));
  return {x,y,d,s:p.s};
}
export function sight(s){
  const a=at(s-1.1),b=at(s+4.9),h=step(s,length-5.6,length-.45);
  const angle=atan2(b.x-a.x,b.d-a.d);
  // Beyond the shadow of the gate the viaduct runs east towards the city.
  const gate=step(s,length-30,length-18)*(1-step(s,length-18,length-9));
  return {yaw:Math.PI-lerp(lerp(angle,atan2(-17.13-a.x,360.96-a.d),gate*.74),1.259,h),
    pitch:lerp(.093-Math.atan2(b.y-a.y,hypot(b.x-a.x,b.d-a.d))*.77-.248*step(s,length-28,length-17)*(1-step(s,length-12,length-5)),-.027,h)};
}
// Each terrace supports the next cut. Blend the rocky buttress into the old
// pasture behind the yard, with a narrow level bed for the stonework.
const ribs=points.filter((p,i)=>i%8===0&&p.s>14);
export function mountainside(x,d,base){
  if(d<=309||d>=385||x< -108||x>4)return base;
  let hill=base;
  for(const p of ribs){
    const u=x-p.x,v=d-p.d;
    if(Math.abs(u)>24||Math.abs(v)>24)continue;
    const r=Math.sqrt(u*u+v*v);
    hill=max(hill,p.y-.22-max(0,r-2.25)*2.55);
  }
  const q=nearest(x,d),crags=1.32*Math.sin(x*.47+d*.32)+.78*Math.sin(d*.89-x*.58)+.42*Math.sin(2*x+d*1.14);
  hill+=crags*step(hill-base,0,4);
  if(q){
    const edge=distanceToEdge(q,x,d);
    hill=lerp(q.y-.22,max(base,hill),step(edge,.16,2.82));
  }
  return lerp(base,hill,step(d,309,313));
}
