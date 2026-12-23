import {chapterHouse,rotunda,gallery} from './academy.js';
import {gateBody,turret,standard,ivy} from './gatehouse.js';
import * as T from 'three';
import {parapet,precinct} from './stronghold.js';
import {crossing} from './flight.js';
import {Batch,frame,offset,arch,lancet,shade,range,sin,cos,tau,hypot,gold,pale,trim,dark,slate} from './masonry.js';

function finial(m,p,y,r=1) {
  m.lathe(p,[[r*.33,y],[r*.38,y+r*.34],[r*.16,y+r*.7],[r*.16,y+r*1.45],[r*.04,y+r*2.5]],7,gold);
}

function dome(m,p,y,r,h) {
  const profile=[[1,0],[.98,.22],[.83,.49],[.64,.69],[.4,.83],[.14,.95],[.06,1]];
  m.lathe(p,profile.map(([a,b])=>[a*r,y+b*h]),24,slate);
  for(let i=0;i<12;i++){
    const t=i*tau/12, pt=([a,b])=>p(1.01*a*r*sin(t),y+b*h,1.01*a*r*cos(t));
    for(let j=1;j<profile.length;j++)m.rod(pt(profile[j-1]),pt(profile[j]),.021*r,gold,4);
  }
  finial(m,p,y+h,r*.22);
}

// Bands and deep lancet bays break up the shaft before the copper spire.
function pinnacle(m,p,y,r,h,rich=false) {
  const n=rich?10:7, neck=y+h*.72, ledge=y+h*.5;
  m.lathe(p,[[r*1.14,y],[r,ledge-.24],[r*1.12,ledge],[r*1.12,ledge+.22,trim],[r*.92,ledge+.51],
    [r*.92,neck],[r*1.08,neck+.31],[r*1.08,neck+.51,trim],[r*.89,neck+.56,gold],
    [r*.61,neck+h*.072,slate],[.055,y+h,0x22282e]],n,shade(pale,range(.82,1.08)),n%2?0:Math.PI/n);
  for(let i=0;i<n;i++){
    const a=i*tau/n,label=(x,b,z=0)=>p(x*cos(a)+(r*.92*cos(Math.PI/n)-z)*sin(a),b,x*sin(a)-(r*.92*cos(Math.PI/n)-z)*cos(a));
    lancet(m,offset(label,0,ledge+.64,-.055),r*.42,h*.184,dark,rich);
    if(h>18){
      lancet(m,offset(label,0,y+h*.184,-r*.21),r*.37,h*.23,0x425364);
      m.box(label,r*.31,y+.15,-r*.201,r*.14,h*.49,r*.18,trim);
      m.box(label,0,ledge-.67,-r*.183,r*.76,.34,r*.24,trim);
    }
    if(rich) {
      const u=a+Math.PI/n;
      m.rod(p(sin(u)*r,ledge,-cos(u)*r),p(sin(u)*r,neck+1,-cos(u)*r),r*.099,pale,5);
      m.rod(p(sin(u)*r,neck+.55,-cos(u)*r),p(0,y+h),.066,gold,4,.02);
    }
  }
  finial(m,p,y+h-.15,r*.32);
}

function drum(m,p,r,y,h,n,covered=false) {
  const w=2*r*sin(Math.PI/n);
  // Windows face local -Z, whereas lathe starts at +Z. With an odd
  // number of bays the opposite side is already half a facet ahead.
  m.lathe(p,[[r+.6,y-.5],[r+.6,y+.16],[r,y+.53],[r,y+h-.62],[r+.67,y+h-.19,trim],[r+.67,y+h,pale],[r+.68,y+h+.14,gold],[r-.01,y+h+.39,trim],[0,y+h+.39]],n,pale,n%2?0:Math.PI/n);
  for(let i=0;i<n;i++){
    const t=i*tau/n;
    const q=(x,b,z=0)=>p(x*cos(t)+(r*cos(Math.PI/n)-z)*sin(t),y+b,x*sin(t)-(r*cos(Math.PI/n)-z)*cos(t));
    const b=offset(q,-w/2,0,-.32);
    m.box(b,0,0,0,.48,h-.2,.78,trim);
    m.box(b,0,0,0,.86,1,.91,pale);
    m.box(b,0,h-1,0,.88,.34,1.05,pale);
    lancet(m,offset(q,0,.74,-.065),w*.64,h-1.53,covered?0x233546:0x49556a,covered);
    if(!covered) {
      m.box(q,0,.78,-.14,.16,h-2.1,.24,trim);
      m.rod(q(-w*.38,h*.62,-.17),q(0,h-.54,-.17),.16,trim);
      m.rod(q(w*.38,h*.62,-.17),q(0,h-.54,-.17),.16,trim);
    }
  }
}

function pennant(m,p,y,size) {
  const pt=(a,b,z=0)=>p(a*size,y+b*size,z*size);
  m.rod(pt(-.72,0),pt(.72,0),.045*size,gold);
  m.face([pt(-.57,-.02),pt(.57,-.02),pt(.56,-1.64,-.12),pt(0,-2.25,-.19),pt(-.56,-1.64,-.12)],0x642326);
  for(const s of [-1,1]){
    m.rod(pt(s*.51,0,-.03),pt(s*.5,-1.64,-.15),size*.025,gold,4);
    m.rod(pt(0,-.35,-.07),pt(s*.28,-.88,-.105),size*.033,gold,4);
    m.rod(pt(s*.28,-.88,-.105),pt(0,-1.44,-.16),size*.033,gold,4);
  }
  m.rod(pt(0,-.24,-.06),pt(0,-1.75,-.18),size*.024,gold);
}

// Garden terraces follow the curve of the retaining walls. Irregular crowns
// and trailing vines soften the joins between stone, roof and cliff.
function garden(m,p,y,r,count){
  for(let i=0;i<count;i++){
    const a=tau*i/count,c=cos(a),s=sin(a);
    const q=(u,v,w=0)=>p((r+w)*s+u*c,y+v,(r+w)*c-u*s);
    const tone=shade(i%5===0?0x9b9b4e:0x697f37,range(.56,1.46));
    const size=range(.67,1.64);
    m.lathe(q,[[size,-.32],[size*1.1,.26],[size*.81,size*.68],[.18,size*.86],[0,size*.93]],7,tone,a);
    // Break the hedge line with small clusters and flowering sprays.
    for(let k=0;k<(c>.58?1:3);k++){
      const t=i*17.3+k*2.49,b=size*(.28+.12*sin(23*t));
      const bush=offset(q,.84*size*cos(t),size*(.45+.3*sin(8*t)),.77*size*sin(t));
      m.lathe(bush,[[b,-b],[b*1.23,0],[b*.76,b],[0,1.32*b]],5,
        k===0&&i%7<2?0xb490a7:shade(tone,1.1+.43*sin(t)),t);
    }
    if(i%6===0){
      const height=range(2.5,6.4);
      m.lathe(offset(q,0,0,-.92),[[.38,0],[.76,height*.25],[.61,height*.64],[.06,height]],7,0x354d2a);
    }
    if(i%5>1)continue;
    const vines=i%11===0?0x8d6d92:0x74793a;
    for(let j=0;j<9;j++){
      const drop=range(.59,4.8),u=range(-.88,.93);
      const col=shade(vines,range(.67,1.21));
      for(let k=0;k<8;k++){
        const v=k/8,t=i*13+j*5+k*1.4,x=u+.15*sin(t),b=(.32+.13*cos(t))*(1-.56*v);
        const y=.48-v*drop,z=1.03+.35*v+.13*sin(t*9);
        m.face([q(x-b,y,z),q(x,y+.23,z+.16),q(x+b,y,z),q(x+.14,y-drop*.27,z+.11)],shade(col,1.08+.37*cos(t*12)));
      }
    }
  }
}

function gate(stone,m,p) {
  gateBody(stone,m,p);
  for(const s of [-1,1]){
    const tower=offset(p,s*5.84,0);
    turret(stone,m,tower);
    dome(m,tower,8.88,2.33,1.91);
    standard(m,tower);
    // Wall-mounted lantern with a wrought bracket, pin and glazed cage.
    const bracket=offset(p,s*3.97,2.48,-2.78),iron=0x484039;
    m.box(bracket,0,.47,0,.25,.91,.16,iron);
    m.rod(bracket(0,1.31),bracket(0,1.31,-.72),.036,iron,8);
    m.rod(bracket(0,.71),bracket(0,1.31,-.39),.034,iron,8);
    for(const h of [.55,1.24])m.rod(bracket(0,h,-.06),bracket(0,h,-.13),.05,gold,8,.032);
    const cage=offset(bracket,0,0,-.64);
    m.lathe(cage,[[.012,.39],[.067,.5],[.16,.54],[.173,.58],[.144,.61]],10,iron);
    m.lathe(cage,[[.125,.6],[.154,1.04]],10,0xffb753);
    m.lathe(cage,[[.204,1.03],[.21,1.076],[.056,1.21],[.037,1.32]],10,iron);
    for(let j=0;j<10;j++){
      const a=tau*j/10;
      m.rod(cage(.13*sin(a),.59,.13*cos(a)),cage(.161*sin(a),1.05,.161*cos(a)),.012,iron,5);
      for(const [h,r] of [[.65,.144],[.98,.165]])
        m.rod(cage(r*sin(a),h,r*cos(a)),cage(r*sin(a+tau/10),h,r*cos(a+tau/10)),.008,iron,4);
    }
  }
  // Patinated copper skirt, raised corners and ribs above the narrow gatehouse.
  for(const s of [-1,1]){
    const roof=(u,v)=>p(u*(4.54-1.33*v),10.98+2.91*v+.33*u**6,s*(1-v)*(3.02-1.3*v));
    for(let j=-7;j<7;j++)for(let i=0;i<5;i++){
      const a=j/7,b=(j+1)/7,v=i/5,w=(i+1)/5;
      m.quad(roof(a,v),roof(b,v),roof(b,w),roof(a,w),shade(j%3===0?0x4e7974:0x568680,.85+.16*cos(j*28+i)+v*.22));
      m.rod(roof(a,v),roof(a,w),.042,i===0?gold:0x79735a,5);
      if(i===0)m.rod(roof(a,0),roof(b,0),.101,0x98764a);
      else m.rod(roof(a,v),roof(b,v),.017,0x3e5851,4);
    }

    for(let j=0;j<5;j++){
      const edge=(v,k)=>p(s*(4.54-1.33*v),11.31+2.91*v,k*(1-v)*(3.02-1.3*v));
      const a=j/5,b=(j+1)/5;
      m.quad(edge(a,-1),edge(a,1),edge(b,1),edge(b,-1),slate);
      for(const k of [-1,1])m.rod(edge(a,k),edge(b,k),.074,0xa18a61,6);
    }
    m.rod(roof(s,1),p(s*3.21,15.49),.108,gold,6,.029);
    m.rod(p(s*4.54,11.31,-3.02),p(s*4.54,12.13,-3.02),.095,gold,6,.025);
  }
  const ridge=u=>p(u*3.21,13.91+.33*u**6);
  for(let i=-7;i<7;i++)m.rod(ridge(i/7),ridge((i+1)/7),.111,gold);
  for(const s of [-1,1]) {
    for(let i=-6;i<=6;i++){
      const h=5.49-.144*Math.abs(i)-.019*i*i,x=.344*i;
      m.rod(p(x,6.61,1.67*s),p(x,h,1.67*s),.043,0x493f35,6,.038);
      m.rod(p(x,h+.09,1.67*s),p(x,h-.19,1.67*s),.079,0x524b42,5,.004);
      if(i<6)for(const k of [.22,.61])
        m.rod(p(x,h+k,1.67*s),p(x+.344,5.49-.144*Math.abs(i+1)-.019*(i+1)**2+k,1.67*s),.058,0x4a4037);
    }
  }
}

const limestone=0xd6c6af;
const gateX=-11,gateY=-8.35,gateD=49;
export function bridge(stone,m,scene,material,landingStandard) {
  gate(stone,m,frame(gateX,gateY,gateD,.17));
  const spans=7,w=hypot(116,104)/spans,angle=Math.atan2(104,116);
  const base=frame(gateX,gateY,gateD+5,angle);
  const deck=x=>x*20/(w*spans);
  stone.box(frame(-11,gateY,52),0,-5,0,14,4.88,7.7,trim);
  for(let i=0;i<=spans;i++) {
    const x=i*w,y=deck(x),q=offset(base,x,y);
    stone.box(q,0,-104,0,4.28,103,6.44,trim);
    // Carry each spring line across the full width of the pier. These
    // transverse courses and ribs are visible through the neighbouring span.
    for(const y of [-20,-52.5]){
      for(const [v,w,h,c] of [[-.98,4.54,.33,0x847764],[-.67,4.78,.47,limestone],[-.22,4.91,.26,pale]])
        m.box(q,0,y+v,0,w,h,6.74,c);
      for(const s of [-1,1])for(const z of [-1.8,0,1.8]){
        const shaft=offset(q,s*2.08,y,z);
        m.lathe(shaft,[[.38,-12.88],[.4,-12.09],[.26,-11.87],[.24,-1.68],[.42,-1.14],[.42,-.95]],8,trim);
      }
    }
    for(const side of [-1,1]){
      const face=offset(q,0,0,side*2.63);
      stone.solid(face,[[-3.55,-91],[3.55,-91],[1.48,-1],[-1.48,-1]],2.85,pale);
      for(const h of [-33,-18,-4.2,-1.5])stone.box(face,0,h,0,4.57,.76,3.64,trim);
      stone.solid(offset(face,0,0,side*1.48),[[-1.48,-62],[1.48,-62],[.52,-6],[-.52,-6]],1.33,trim);
      for(const h of [-35,-21,-10])stone.box(face,0,h,side*1.9,2.25,.69,1.13,pale);
      // Stepped springing seats and shafts continue below each vault.
      for(const y of [-20,-52.5]){
        stone.box(face,0,y-.71,0,4.66,.75,3.62,trim);
        m.box(face,0,y-.23,0,4.97,.32,3.86,pale);
        m.box(face,0,y-.92,0,4.59,.22,3.58,0x716250);
        for(const k of [-1,1]){
          const shaft=offset(face,k*1.78,y,side*1.19);
          m.lathe(shaft,[[.44,-12.9],[.46,-12.21],[.31,-11.99],[.31,-1.54],[.48,-1.07],[.48,-.71]],8,limestone);
        }
      }
      const spur=offset(face,0,0,side*1.63);
      stone.solid(spur,[[-.83,-17.72],[.83,-17.72],[.65,-4.27],[-.65,-4.27]],1.44,trim);
      m.box(spur,0,-4.43,0,1.87,.37,1.83,pale);
      m.solid(spur,[[-.83,-4.08],[.83,-4.08],[0,-2.83]],1.52,limestone);
      for(const k of [-1,1]){
        const roll=offset(spur,k*.74,0,side*.63);
        m.lathe(roll,[[.31,-18],[.31,-17.32],[.19,-16.98],[.15,-5.2],[.26,-4.85],[.26,-4.34]],8,limestone);
      }
      if(side<0&&i>0&&i<5){
        ivy(m,offset(spur,.09,-4.08,-.92),1.67,i%2?1.52:3.32,13,13*i);
        ivy(m,offset(face,-.82,-20.22,-1.97),2.65,3.88,15,17*i);
      }
      if(i%2===1)pennant(m,offset(spur,0,0,side*.79),-5.22,1.16);
      stone.box(face,0,0,0,1.18,1.33,1.29,pale);
      stone.box(face,0,1.21,0,1.38,.22,1.44,trim);
      const mast=i===0&&side<0&&landingStandard?landingStandard(face):face;
      finial(m,mast,1.34,.48);
      m.rod(mast(0,1),mast(0,5.4),.09,dark);
      finial(m,mast,5.31,.34);
      pennant(m,offset(mast,0,0,-.14),5.02,.88);
    }
    if(i===spans)break;
    // Build the two vaults in deck coordinates. Both ends meet the
    // neighbouring capitals even with the 2.86 m rise of each span.
    const slope=(u,v,z=0)=>q(u,v+deck(u),z);
    const mid=offset(slope,w/2,-20),r=w*.5-1.96;
    arch(stone,mid,r,16.42,18.54,4.94,limestone,.77,16);
    arch(stone,mid,r-.48,15.94,17.14,4.31,0x827666,.43,16);
    for(const z of [-1.8,0,1.8]){
      for(const k of [-1,1]){
        const point=(j,a)=>{
          const u=sin(j*Math.PI/32),v=Math.sqrt(Math.max(0,1-((u+.38)/1.38)**2))/.96134;
          return mid(k*u*(r-.48+a),v*(15.94+a),z);
        };
        for(let j=0;j<16;j++)m.rod(point(j,0),point(j+1,0),.185,limestone,6);
      }
    }
    for(const side of [-1,1]){
      const rib=offset(mid,0,0,side*2.58);
      for(let j=0;j<18;j++){
        const point=(k,s,a)=>{
          const u=sin(k*Math.PI/36);
          const v=Math.sqrt(Math.max(0,1-((u+.38)/1.38)**2))/.96134;
          return [s*u*(r+a),(16.42+a)*v];
        };
        for(const s of [-1,1]){
          const tone=range(.82,1.1);
          for(const [a,b,z,d,c] of [[-.32,.03,-.17,.55,0xb5a793],[.03,.29,.035,.41,0x625849],
              [.29,.93,.14,.62,limestone],[.93,1.03,.09,.42,0x746655],[1.03,1.24,.24,.52,pale]]){
            const e=a===.29?.018:0;
            m.solid(rib,[point(j+e,s,a),point(j+1-e,s,a),point(j+1-e,s,b),point(j+e,s,b)],d,shade(c,tone),side*z);
          }
        }
      }
    }
    arch(stone,offset(mid,0,-32.5),r,16.24,18.6,4.81,trim,.94,13);
    for(const h of [0,-32.5]){
      stone.box(slope,w/2,h-2.14,0,w,2.14,5.68,limestone);
      for(const s of [-1,1]) {
        const z=2.7*s;
        for(const [a,b,c,d] of [[-2.02,.29,0x756853,.73],[-1.74,.23,pale,.94],[-.48,.24,trim,.89],[-.25,.36,pale,.94],[.96,.23,limestone,.61]]) {
          m.box(slope,w/2,h+a,z,w,b,d,c);
        }
        for(let j=1;j<18;j++){
          const u=w*j/18;
          const post=offset(q,u,h+deck(u),z);
          m.box(post,0,.05,0,.25,1,.34,trim);
          for(const y of [.07,.8])m.box(post,0,y,0,.39,.19,.48,pale);
          m.box(post,0,-1.32,0,.31,.87,.82,limestone);
          m.box(post,0,-.73,0,.46,.32,1.02,trim);
        }
      }
    }
    // Hooded recesses sit above the haunches, clear of the open arch.
    for(const side of [-1,1]){
      const niche=offset(q,w/2+side*7.31,deck(w/2+side*7.31)-5.93,-2.49);
      lancet(m,niche,1.32,3.71,0x635949,true);
      m.box(niche,0,-.18,-.19,1.82,.22,.74,trim);
      for(const s of [-1,1]){
        m.box(niche,s*.78,0,-.155,.19,2.79,.54,limestone);
        m.rod(niche(s*.78,2.79,-.18),niche(0,3.87,-.18),.143,pale,6);
      }
    }
    // Break up the clean line of the parapet with trailing plants.
    for(let j=0;j<11;j++){
      const a=range(.7,w-.7),len=range(.51,2.78)*(i%3===1?1.51:.86);
      for(let k=0;k<6;k++){
        const u=a+range(-.82,.82),top=deck(u)-1.61,z=range(-3.19,-3.11);
        const drop=len*range(.4,1),tone=range(.58,1.4);
        for(let n=0;n<6;n++){
          const v=n/6,x=u+.09*sin(n*1.6+u),y=top-drop*v,b=.24*(1-v*.66);
          m.face([q(x-b,y,z),q(x,y+.12,z-.12),q(x+b,y-.05,z),q(x+.035,y-drop*.27,z-.07)],
            shade((i+j)%8===0?0x867750:0x596537,tone*(1-.41*v)));
        }
      }
    }
  }
  return crossing(scene,base,w*spans,deck,material);
}

function orrery(scene,mat) {
  const rig=new T.Group();
  rig.name='Orrery';
  rig.position.set(122,93,-213);
  rig.rotation.y=-.51;
  scene.add(rig);
  const bands=[];
  // A partial ecliptic with gilded rails, minute marks and a smaller meridian.
  for(const [r,bank,tilt,arc,start] of [[49,.263,1.66,5.95,.23],[41,-.356,1.53,5.84,-.14],[34,.48,1.71,5.76,-.41]]){
    const b=new Batch();
    const pt=(a,dr=0,h=0)=>[(r+dr)*cos(a),(r+dr)*sin(a),h];
    const n=144,h=r*(r>45?.061:.027);
    for(let j=0;j<n;j++){
      const a=start+arc*j/n,u=start+arc*(j+1)/n;
      b.quad(pt(a,0,-h),pt(a,0,h),pt(u,0,h),pt(u,0,-h),j%12===0?gold:0x795e3e);
      for(const s of [-1,1])b.rod(pt(a,0,s*h),pt(u,0,s*h),.31,0xf8d48a,5);
      if(j%2===0)b.rod(pt(a,.1,-h),pt(a,.1,h*(j%6===0?1:-.33)),.115,0xb9955e,4);
      if(r>45){
        const z=t=>h*(.17+.59*t);
        for(const s of [-1,1]){
          b.rod(pt(a,.13,s*z(cos(a*24))),pt(u,.13,s*z(cos(u*24))),.104,0xf5c477,4);
          b.rod(pt(a,-.13,s*z(cos(a*24))),pt(u,-.13,s*z(cos(u*24))),.104,0xf5c477,4);
        }
      }
      if(j%12===0) {
        b.rod(pt(a,-2.33,0),pt(a,2.33,0),.54,gold,6,.2);
        b.rod(pt(a,0,-h),pt(a,0,-h-2.1),.59,0xfadb8f,5,.01);
      }
    }
    // A pointed brass end cap on each exposed cut of the ecliptic.
    for(const [a,side] of [[start,-1],[start+arc,1]]){
      const tip=pt(a+side*.089),heel=pt(a,0,-h),head=pt(a,0,h);
      b.face([heel,head,tip],0xa27945);
      for(const v of [heel,head])b.rod(v,tip,.32,0xffda8a,6,.071);
      b.rod(heel,head,.29,gold,6);
      b.rod(pt(a,-.88),pt(a,.88),.59,0x72a6ae,8,.19);
    }
    // The ornament and the open ends travel with the band, in its own XY
    // plane. Keep the tilt on a separate pivot so it never rolls the tower.
    const pivot=new T.Group();
    rig.add(pivot);
    pivot.rotation.set(tilt,0,bank,'ZXY');
    const band=b.mesh(mat,pivot);
    band.name='OrreryBand'+bands.length;
    bands.push({pivot,band,tilt,bank});
  }
  const periods=[30,-20,15];
  return t=>bands.forEach(({pivot,band,tilt,bank},i)=>{
    band.rotation.z=t*tau/periods[i];
    pivot.rotation.x=tilt+.062*sin(t*.32+i*2);
    pivot.rotation.z=bank+.085*sin(t*.23+i*2.1);
  });
}

export function citadel(scene,mat,m,stone) {
  const p=frame(122,0,213,-.514);
  drum(stone,p,30,21,13,22);
  chapterHouse(stone,m,p);
  pinnacle(m,p,88,6.1,51,true);
  for(let i=0;i<7;i++){
    const a=i*tau/7;
    pinnacle(m,offset(p,13.3*cos(a),0,13.3*sin(a)),65,1.98,range(40,58),true);
  }
  // Suspended astronomical clock set in front of the crown.
  const clock=offset(p,0,81,-23.48);
  const at=(a,r,z=0)=>clock(cos(a)*r,sin(a)*r,z);
  for(let j=0;j<48;j++){
    const a=j*tau/48,b=(j+1)*tau/48;
    m.face([clock(0,0,.43),at(a,8.16,.43),at(b,8.16,.43)],0x223548);
    m.rod(at(a,8.1),at(b,8.1),.48,gold,6);
    m.rod(at(a,6.74),at(b,6.74),.13,trim,4);
    m.rod(at(a,7.79),at(a,j%4?7.2:6.04),.119,gold,4);
    if(j%6===0)m.rod(at(a,5.9,-.24),clock(0,0,-.24),.13,0xc39958,5,.37);
  }
  for(let j=0;j<60;j++){
    const a=j*tau/60,b=(j+1)*tau/60;
    m.rod(at(a,4.78,-.46),at(b,4.78,-.46),.084,0xcca560,4);
    if(j%5===0){
      for(const s of [-1,1])m.rod(at(a,6.64,-.52),at(a+s*.044,5.53,-.52),.123,0xffdb8d,4);
    }
    if(j%10===0)m.rod(at(a,4.78,-.53),at(a,4.79,-.91),.38,0xffc661,6,.19);
  }
  m.rod(clock(0,0,-.5),clock(0,0,-1.23),1.18,gold,10,.39);
  for(const angle of [.52,1.86])m.rod(clock(0,0,-.6),at(angle,7.4,-.6),.51,0xffd78d,6,.08);
  for(let i=0;i<12;i++){
    const t=tau*(i+.5)/12,st=sin(t),ct=cos(t),size=i%3===0?41:i%2===0?32:24;
    pinnacle(m,offset(p,19*st,47,19*ct),0,2.46,size,true);
    const a=offset(p,29.2*st,27,29.2*ct);
    pinnacle(m,a,0,2.28,range(15,23));
    const radial=(u,v,w)=>p(u*st+w*ct,v,u*ct-w*st);
    stone.solid(radial,[[19.8,47],[29,36],[29,39],[19.8,53]],1.46,pale);
    stone.solid(radial,[[17,62],[23,45],[23,50],[17,67]],1.21,trim);
  }
  // Front observatory and its nested terraces.
  const forum=frame(88,0,174,-.47);
  drum(stone,forum,24,6,9,25);
  drum(stone,forum,19,15.22,5,22,true);
  const library=offset(forum,-3.6,0,1.6);
  rotunda(stone,m,library);
  dome(m,library,30.38,13.18,7.46);
  dome(m,library,41.56,3.03,3.54);
  precinct(stone,m,22);
  for(const [x,d,y,r,h] of [[39,191,7,19,13],[139,192,12,22,14],[172,217,24,16,14],[3,230,-3,19,12],[47,232,10,23,15]]){
    const base=frame(x+22,0,d);
    const n=13;
    stone.lathe(base,[[r*1.08,y-14],[r,y+h*.48],[r+.5,y+h*.48+.6],[0,y+h*.48+.6]],n,trim,Math.PI/n);
    for(let j=0;j<n;j++){
      const a=j*tau/n;
      const wall=(u,v,k=0)=>base(u*cos(a)+(r-.42-k)*sin(a),y+h*.48+v,u*sin(a)-(r-.42-k)*cos(a));
      parapet(stone,wall,2*r*sin(Math.PI/n),2.18,1.14);
      stone.box(wall,0,-11,0,1.89,10.55,2.92,trim);
    }
  }
  for(const [a,b,n] of [
    [[24,226,18],[62,202,24],3],[[62,202,47],[112,215,56],3],
    [[131,217,59],[196,213,68],4],[[141,186,27],[185,211,35],3]
  ])gallery(m,a,b,n);
  for(let i=0;i<17;i++){
    const x=range(16,169), d=range(206,237);
    pinnacle(m,frame(x+22,0,d),6,range(1.3,3.3),range(14,37));
  }
  garden(m,forum,15.47,23.56,87);
  garden(m,forum,20.69,18.36,69);
  garden(m,p,34.36,29.62,105);
  for(const [x,y,d,r] of [[61,14.6,191,19],[161,20.9,192,22],[194,32,217,16],[25,4,230,19]])
    garden(m,frame(x,0,d),y,r,66);
  return orrery(scene,mat);
}
