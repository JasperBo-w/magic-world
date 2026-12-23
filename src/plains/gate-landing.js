import {frame,offset,shade,tau} from '../pass/masonry.js';
import {ivy} from '../pass/gatehouse.js';
import {deck,court,C,S,east,north} from './viaduct-route.js';
import {mouth,jamb,troughs,troughWidth,seat,cap as flagCap,gateAngle,wallWidth} from './gate-footprint.js';

const {sin,cos,PI,abs,sqrt}=Math;
const limestone=0xbcab90,cap=0xd3c4a8,joint=0x6b6053,plinth=0x887a67,
  brass=0xb28345,iron=0x344046,teal=0x204850;

function lantern(m,p){
  m.lathe(p,[[.19,0],[.19,.06],[.115,.115],[.162,.16],[.157,.207]],8,iron);
  m.lathe(p,[[.146,.48],[.206,.509],[.21,.551],[.081,.675],[.049,.719],[0,.803]],8,iron);
  m.lathe(p,[[.157,.195],[.169,.482]],8,0xffb753);
  for(let j=0;j<8;j++){
    const a=j*tau/8;
    m.rod(p(.154*sin(a),.187,.154*cos(a)),p(.171*sin(a),.501,.171*cos(a)),.014,iron,5);
  }
  for(const h of [.186,.486])m.lathe(p,[[.168,h],[.177,h+.025]],8,brass);
}

// Hang the cloth on the bridge side, parallel to the projecting archivolt.
// Keep the mast out of both sight lines to the courier on the next rail.
export function landingStandard(p){
  const angle=Math.atan2(north,east)-.17;
  return (u,h,v=0)=>p(.36+u*cos(angle)-v*sin(angle),h,-.039-u*sin(angle)-v*cos(angle));
}

// The old approach and the viaduct meet at an angle. This return is built
// in bridge metres so the mortar and every arris use the walker's grade.
export function landingCourt(floor,stone,m){
  const {left,right,near,far}=court;
  const h0=deck(left,0)[1];
  const fixed=(t,r)=>(u,h,v=0)=>{
    const [x,,d]=deck(t+u,r-v);
    return [x,h0+h,d];
  };
  const p=fixed(0,0);
  // Splay the approach out from the last parapet to the two jambs and
  // then into the transverse joint. The walls follow the very same edges.
  const end=[deck(left,near),deck(right,near)];
  const mix=(a,b,t)=>a.map((v,i)=>v+t*(b[i]-v));
  for(const [start,finish,n] of [[mouth,jamb,4],[jamb,end,6]]){
    const pt=(u,v,h)=>{
      const p=mix(mix(...start,u),mix(...finish,u),v);
      p[1]+=h;
      return p;
    };
    for(let i=0;i<n;i++){
      const a=i/n,b=(i+1)/n,count=i%2?10:9;
      for(let j=0;j<count;j++){
        const l=j/count,r=(j+1)/count;
        const c=shade(j===0||j===count-1?plinth:0xbcb098,.9+.115*sin(j*27+i*8.2));
        const rim=(dx,dz,h)=>[pt(l+dx,a+dz,h),pt(r-dx,a+dz,h),pt(r-dx,b-dz,h),pt(l+dx,b-dz,h)];
        const top=rim(.002,.019/n,.005),edge=rim(.00038,.003/n,-.014);
        floor.face(top,c);
        for(let k=0;k<4;k++)floor.quad(top[k],edge[k],edge[(k+1)%4],top[(k+1)%4],shade(c,.72));
        floor.face(rim(0,0,-.026),0x645846);
      }
    }
    for(const side of [0,1]){
      const [x,y,d]=start[side],[X,,D]=finish[side];
      const q=frame(x,y,d,Math.atan2(D-d,X-x)),len=Math.hypot(X-x,D-d);
      if(start===mouth)parapet(q,len+.24);
      else stone.box(q,len*.5,-2.08,0,len,2,.54,plinth);
    }
  }
  // Stagger the ends of the courses, with a continuous dressed edging.
  for(let i=0;i<14;i++){
    const a=left+(right-left)*i/14,b=left+(right-left)*(i+1)/14;
    const lines=[far,far+.47];
    for(let j=0;j<7;j++)lines.push(-2.39+.81*j+.35*(i%2)+.066*sin(j*31+i));
    lines.push(near-.36,near);
    for(let j=1;j<lines.length;j++){
      const l=lines[j-1],r=lines[j];
      const tone=shade(j===1||j===lines.length-1?plinth:0xb7ab94,.93+.12*sin(i*63.3+j*17));
      const rim=(inset,y)=>[[a+inset,l+inset],[b-inset,l+inset],[b-inset,r-inset],[a+inset,r-inset]]
        .map(([t,v])=>deck(t,v,y));
      const top=rim(.018,.004),edge=rim(.003,-.016);
      floor.face(top,tone);
      for(let k=0;k<4;k++)floor.quad(top[k],edge[k],edge[(k+1)%4],top[(k+1)%4],shade(tone,.67));
      floor.face(rim(0,-.028),0x514937);
    }
  }
  // A brass sill receives the two enamel lines. Follow the crossfall in
  // short segments so the transverse strip stays flush at the bend.
  for(let j=0;j<28;j++){
    const a=(j-14)*.18,b=a+.18;
    for(const [t,w,c] of [[right-.26,.216,teal],[right-.295,.034,brass],[right-.044,.031,brass]])
      m.quad(deck(t,a,.016),deck(t+w,a,.016),deck(t+w,b,.016),deck(t,b,.016),c);
  }
  // Close the exposed end of the platform against the flag pedestal.
  function parapet(q,len){
    const n=Math.ceil(len/.88);
    stone.box(q,len/2,-2.24,0,len,2.88,.46,plinth);
    for(let j=0;j<n;j++){
      const w=len/n,x=w*(j+.5);
      for(const [y,h,d,c] of [[-.06,.2,.64,limestone],[.14,.37,.51,0x90816b],[.51,.072,.55,joint],
        [.582,.127,wallWidth,cap],[.709,.052,.59,limestone]])
        stone.box(q,x,y,0,w-.012,h,d,shade(c,.89+.13*sin(j*4.35)));
    }
  }
  parapet(fixed(left,far+.06),5.63);
  parapet((x,h,z)=>p(left+z,h,-far-x),3.86);
  for(const [t,r] of [[left,-3.12],[-4.77,-3.12],[left,-.21]]){
    const q=fixed(t,r);
    for(const [y,w,h,c] of [[-.54,.81,.91,plinth],[.37,.75,.11,limestone],[.48,.615,.54,limestone],
      [1.02,.69,.066,joint],[1.086,.788,.126,cap]])
      stone.box(q,0,y,0,w,h,w,c);
    lantern(m,offset(q,0,1.212));
  }
  // Stone trough, soil, woody stems and low flowering plants beside the
  // return wall. No part of it reaches the playable lane or the mail perch.
  for(const [t,r,yaw,len] of troughs){
    const [x,,d]=deck(t,r),q=frame(x,h0,d,Math.atan2(S,C)+yaw);
    stone.box(q,0,-.15,0,len,.52,.72,plinth);
    stone.box(q,0,.35,0,len+.097,.093,troughWidth,limestone);
    stone.box(q,0,.434,0,len-.083,.031,.609,0x443627);
    for(let j=0;j<37;j++){
      const u=(j/37-.48)*(len-.18),z=.216*sin(31*j),H=.16+.22*(1+sin(j*37));
      const stem=(v,h,w)=>q(u+v,.46+h,z+w);
      m.rod(stem(0,0,0),stem(.02,H,0),.012,0x586332,4);
      for(let k=0;k<8;k++){
        const a=2.4*k+11*j,L=.13+.085*sin(j*19+k),b=H*k*.116;
        const leaf=(l,w,h)=>stem(L*l*cos(a)-w*sin(a),b+h,L*l*sin(a)+w*cos(a));
        const c=shade(k%3?0x53652b:0x849040,.68+.38*sin(j*4+k*14));
        for(const s of [-1,1])m.face([leaf(0,0,0),leaf(.56,.055*s,.045),leaf(1,0,.066),leaf(.44,0,.087)],c);
      }
      if(j%3)for(let k=0;k<5;k++){
        const a=k*tau/5;
        m.face([stem(.02,H,0),stem(.02+.06*cos(a),H+.06,.06*sin(a)),
          stem(.02+.06*cos(a+1.16),H+.067,.06*sin(a+1.16))],j%4?0x9384ae:0xedcf82);
      }
    }
  }
}

// The gate is in the original pass's local coordinates, before the city
// transform. Match the existing spring line and the 12 segments of its vault.
export function gateReturn(stone,m){
  const gate=frame(-11,-8.35,49,gateAngle);
  const back=(x,y,z=0)=>gate(x,y,2.35-z);
  const bridge=frame(-11,-8.35,54,Math.atan2(north,east));
  for(const s of [-1,1]){
    // Dress the exposed faces of the two first pier blocks. Keep the
    // crest and reverse hem on the cloth clear of the pole and its foot.
    const base=offset(bridge,0,0,s*flagCap.offset);
    const mast=s<0?landingStandard(base):base;
    for(const [y,h,w,d,c] of [[-.26,.546,1.26,1.361,plinth],[.286,.082,1.31,1.409,limestone],
      [1.071,.065,1.24,1.352,joint],[1.136,.09,1.297,1.394,cap]])
      stone.box(base,0,y,0,w,h,d,c);
    const badge=(x,y,z=0)=>base(x,y,-s*(.654-z));
    m.solid(badge,[[-.181,.961],[.181,.961],[.181,.628],[0,.471],[-.181,.628]],.04,teal);
    for(const k of [-1,1]){
      m.rod(badge(.18*k,.957,-.027),badge(.18*k,.627,-.027),.015,brass);
      m.rod(badge(.18*k,.627,-.027),badge(0,.478,-.027),.015,brass);
      m.face([badge(0,.89,-.034),badge(.1*k,.751,-.034),badge(0,.598,-.034)],k<0?0xf2d17b:brass);
    }
    m.rod(badge(-.18,.96,-.027),badge(.18,.96,-.027),.022,brass);
    const reverse=(u,v,z=0)=>mast(.88*u,5.02-.88*v,-.14-.88*.12*v/1.64+.025+z);
    for(const k of [-1,1]){
      m.rod(reverse(k*.503,.06),reverse(k*.503,1.59),.013,brass,5);
      m.rod(reverse(k*.503,1.59),reverse(0,2.148,-.008),.015,brass,5);
      m.rod(reverse(0,.38),reverse(.314*k,.934),.02,brass);
      m.rod(reverse(0,1.48),reverse(.314*k,.934),.02,brass);
    }
    for(const y of [1.82,4.87,5.111])m.lathe(mast,[[.104,y],[.11,y+.061]],8,brass);
    m.rod(mast(0,5.02,.039),mast(0,5.02,-.161),.054,brass,8);
    const arch=(i,r)=>{
      const u=sin(i*PI/24),v=sqrt(Math.max(0,1-((u+.38)/1.38)**2))/sqrt(1-(.38/1.38)**2);
      return [s*u*(2.66+r),2.95+(3.45+r)*v];
    };
    for(let i=0;i<12;i++){
      for(const [a,b,out,c] of [[-.053,.107,.16,plinth],[.107,.211,.306,cap],[.211,.295,.214,joint],
        [.295,.642,.354,limestone],[.642,.71,.293,joint],[.71,.817,.428,cap]]){
        const k=a===.295?.016:.004;
        const depth=out+.14+(a===.295?.021*sin(17*i):0);
        stone.solid(back,[arch(i+k,a),arch(i+1-k,a),arch(i+1-k,b),arch(i+k,b)],depth,
          shade(c,.86+.161*cos(36*i+4*a+s)),.14-depth*.5);
      }
    }
    for(const [x,r,z] of [[2.746,.125,-.164],[3.016,.172,-.295],[3.353,.129,-.312]]){
      const q=offset(back,x*s,0,z);
      stone.lathe(q,[[1.55*r,-.36],[1.55*r,.396],[1.77*r,.491],[1.42*r,.625],[r,.737],
        [r,2.48],[1.26*r,2.54],[1.24*r,2.62],[1.63*r,2.86],[1.66*r,2.95]],10,limestone);
      for(const y of [.591,2.54])m.lathe(q,[[1.34*r,y],[1.46*r,y+.051],[1.25*r,y+.084]],10,brass);
    }
    stone.box(back,s*3.08,2.889,-.24,1.01,.153,.714,cap);
    stone.box(back,s*3.08,2.8,-.214,.96,.089,.65,joint);
    const pier=offset(back,s*4.06,0,-.137);
    stone.box(pier,0,-.39,0,.684,8.01,.56,plinth);
    for(let j=0;j<12;j++){
      const y=j*.594;
      stone.box(pier,0,y,-.093,.705,.578,.513,shade(limestone,.76+.19*cos(j*37)));
    }
    for(const y of [.44,.68,3,5.93,7.16])stone.box(pier,0,y,-.055,.868,.182,.772,cap);
    const shelf=offset(pier,0,3.43,-.64);
    stone.solid(shelf,[[-.078,-.409],[.078,-.409],[.186,.041],[-.186,.041]],.623,plinth);
    stone.box(shelf,0,0,0,.535,.107,.704,cap);
    lantern(m,offset(shelf,0,.107,-.144));
    // An indigo standard on each drum facing the bridge. Raised trim and
    // embroidery track the folds of the cloth on both sides of the seam.
    const q=offset(gate,s*5.84,0,2.348);
    const flag=(u,v,h=0)=>q(.773*u+.026*sin(4*v),6.22-3.52*v-.61*(1-abs(u))*v**4,
      .116-.106*u*u+.045*cos(u*10+v*2)+.067*sin(v*5+u)+h);
    m.rod(q(-.949,6.36,.17),q(.949,6.36,.17),.053,brass,8);
    for(const k of [-1,1])m.rod(q(.79*k,6.36,-.49),q(.79*k,6.36,.2),.047,iron,6);
    for(let i=0;i<18;i++)for(let j=0;j<16;j++){
      const a=i/9-1,b=(i+1)/9-1,v=j/16,w=(j+1)/16;
      m.quad(flag(a,v),flag(b,v),flag(b,w),flag(a,w),i===1||i===16||j===15?brass:shade(teal,.73+.19*sin(37*i)));
    }
    for(const k of [-1,0,1])m.rod(q(k*.535,6.39,.17),flag(.69*k,.047),.038,brass);
    const sigil=(a,r)=>flag(cos(a)*r,.485+sin(a)*r*.286,.073);
    for(let j=0;j<32;j++)m.rod(sigil(j*tau/32,.508),sigil((j+1)*tau/32,.508),.018,brass,5);
    for(let j=0;j<8;j++)for(const k of [-1,1]){
      const a=j*tau/8;
      m.face([sigil(a,0),sigil(a,j%2?.33:.68),sigil(a+k*PI/8,.149)],k<0?0xe5bc70:brass);
    }
    for(const [x,y,z,w,l,n] of [[3.81,7.6,-.54,1.51,2.31,20],[2.68,7.53,-.35,1.28,1.52,14],
      [4.19,6.04,-.51,.81,1.4,11],[6.91,6.47,.42,1.06,2.28,13]])
      ivy(m,offset(back,x*s,y,z),w,l*(s<0?.78:1.13),n,x*s*43);
    // A raised plinth seats the inside piers where the mountain path used
    // to end short of the walls. The last course is a continuous seat.
    for(const [h,w,height,c] of [[-1.92,.77,2.19,plinth],[.27,.81,.103,joint],[.373,seat.width,.152,cap]])
      stone.box(gate,seat.x*s,h,0,w,height,seat.length,c);
    stone.box(gate,2.647*s,2.789,0,.32,.125,4.84,plinth);
    for(const z of [-.53,1.024]){
      const lamp=offset(gate,2.41*s,1.487,z);
      stone.box(lamp,.091*s,0,0,.508,.102,.48,limestone);
      m.box(lamp,.246*s,-.429,0,.083,.535,.134,iron);
      for(const y of [-.387,-.081])m.rod(lamp(.206*s,y),lamp(.182*s,y),.034,brass,8);
      m.rod(lamp(.26*s,-.34),lamp(-.12*s,.025),.037,iron,6);
      lantern(m,offset(lamp,0,.101));
    }
  }
  stone.solid(back,[[-.13,6.47],[.13,6.47],[.265,7.157],[0,7.401],[-.265,7.157]],.522,cap,-.297);
  m.solid(back,[[-.112,6.987],[0,6.702],[.112,6.987],[0,7.237]],.065,brass,-.577);
}
