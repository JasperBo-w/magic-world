import {offset,frame,shade,range,lancet,trim,pale,slate,dark,gold,sin,cos,tau} from './masonry.js';

// Work in each wall's own plane. A negative offset projects out of the façade.
export function parapet(stone,p,width,step=1.68,h=1.1){
  const n=Math.max(1,Math.round(width/step)),pitch=width/n;
  stone.box(p,0,-.41,0,width,.36,1.18,trim);
  stone.box(p,0,-.05,0,width,.68,.88,pale);
  for(let i=0;i<n;i++){
    const x=(i+.5)*pitch-width*.5,top=h*range(.91,1.06);
    stone.box(p,x,.56,0,pitch*.57,top,.83,pale);
    stone.box(p,x,.52+top,0,pitch*.615,.16,.96,trim);
    stone.solid(offset(p,x,-.4),[[-.3,0],[.3,0],[.18,-.8],[-.18,-.8]],.78,trim);
  }
}

// The two slopes meet at a ridge. Lead seams, ridge tiles and dormers also
// read in silhouette against the mist, even when the roof faces away.
export function pitched(stone,m,p,w,l,h,dormers=true){
  const x=w/2+.42,z=l/2+.45;
  for(const s of [-1,1]){
    stone.face([p(-x+.4,0,s*(z-.45)),p(x-.4,0,s*(z-.45)),p(0,h,s*(z-.45))],trim);
    const rows=Math.ceil(h/.26);
    for(let i=0;i<rows;i++){
      const u=i/rows,v=(i+1)/rows;
      const eave=t=>s*x*(1-t);
      const e=i===0?0:.054;
      const c=shade(s<0?0x454d50:slate,.85+.2*Math.sin(i*76.2));
      m.quad(p(eave(u)+s*e,h*u,-z),p(eave(u)+s*e,h*u,z),p(eave(v),h*v,z),p(eave(v),h*v,-z),c);
      if(i>0)m.quad(p(eave(u),h*u,-z),p(eave(u),h*u,z),p(eave(u)+s*e,h*u,z),p(eave(u)+s*e,h*u,-z),dark);
    }
    m.box(p,s*(x-.22),-.39,0,.46,.43,z*2,0x433d35);
    for(const k of [-1,1])m.rod(p(s*x,.045,k*z),p(0,h+.045,k*z),.15,trim,5);
    if(!dormers)continue;
    for(let b=2-z;b<z-1;b+=3.4){
      const window=(a,v,c=0)=>p(s*(x*.74-c),v+h*.19,b+a);
      stone.box(window,0,0,.52,1.44,1.64,1.32,trim);
      lancet(m,offset(window,0,.17,-.18),.66,1.34,b>0?0xffb753:dark);
      m.box(window,0,.15,-.21,.084,1.26,.11,0x382c24);
      m.box(window,0,.94,-.21,.72,.095,.12,0x382c24);
      for(const k of [-1,1]){
        m.quad(window(0,2.68,-.27),window(k*.91,1.58,-.27),window(k*.91,1.58,2.2),window(0,2.68,2.2),slate);
      }
      m.face([window(-.87,1.58,-.21),window(.87,1.58,-.21),window(0,2.68,-.21)],0x544537);
    }
  }
  m.rod(p(0,h,-z),p(0,h,z),.24,0x635846,6);
}

function slit(stone,m,p,w,h,light){
  stone.box(p,0,-.12,-.2,w*1.36,.21,.53,trim);
  lancet(m,offset(p,0,0,-.05),w,h,light?0xffb753:0x141719);
  for(const s of [-1,1]){
    stone.box(p,s*w*.54,0,-.13,w*.14,h-w*.57,.42,pale);
    m.rod(p(s*w*.55,h-w*.64,-.21),p(0,h+.08,-.21),.1,pale,5);
  }
  m.box(p,0,0,-.12,.09,h*.87,.15,trim);
  m.box(p,0,h*.68,-.13,w,.1,.12,trim);
}

function hall(stone,m,p,w,l,h,roof,bays){
  stone.box(p,0,-5,0,w,h+5,l,shade(pale,range(.76,.98)));
  const sides=[[-1,0],[1,0],[0,-1],[0,1]];
  for(const [dx,dz] of sides){
    const width=dx?l:w;
    const q=(a,b,c=0)=>p(dx*(w*.5-c)-dz*a,b,dz*(l*.5-c)+dx*a);
    const n=dx?bays:Math.max(2,Math.round(w/4.2));
    const step=width/n;
    const levels=Math.max(1,Math.floor((h-3)/6.6));
    for(let j=0;j<n;j++){
      const x=(j+.5)*step-width/2;
      for(let k=0;k<levels;k++){
        slit(stone,m,offset(q,x,h-5.7-k*6.25),Math.min(1.64,step*.5),k===0?4.54:3.12,range(0,1)<.14);
      }
    }
    for(let j=0;j<=n;j++){
      const x=step*j-width*.5;
      stone.box(q,x,-3,-.31,.89,h+2.75,1.13,trim);
      stone.box(q,x,-3,-.84,1.29,h*.57+3,1.24,trim);
      stone.box(q,x,h*.57,-.76,1.43,.4,1.55,pale);
      stone.box(q,x,h-1.46,-.37,1.23,.42,1.29,pale);
    }
    for(const y of [h-6.11,h-.76])stone.box(q,0,y,-.23,width+.77,.39,1,trim);
    if(!roof)parapet(stone,offset(q,0,h,-.48),width+.92,2.25,1.38);
  }
  if(roof)pitched(stone,m,offset(p,0,h),w,l,roof);
}

export function watch(stone,m,p,r,h,spire=0){
  const n=16;
  stone.lathe(p,[[r*1.2,-9],[r*1.13,h*.23],[r,h*.29],[r,h-2.5],[r*1.09,h-1.35,trim],
    [r*1.14,h-1.2],[r*1.14,h-.9],[r*1.08,h-.67,trim],[r*1.08,h+.3],[0,h+.3]],n,pale);
  for(let i=0;i<n;i++){
    const t=(i+.5)*tau/n;
    const q=(a,b,c=0)=>p(cos(t)*(r*.981-c)-sin(t)*a,b,sin(t)*(r*.981-c)+cos(t)*a);
    const u=r*tau/n;
    stone.box(q,0,h-2.96,-.24,u*.48,1.7,.87,trim);
    if(!spire){
      stone.box(q,0,h+.22,-r*.05,u*.68,r*.27+.48,1,pale);
      stone.box(q,0,h+.68+r*.27,-r*.05,u*.77,.23,1.12,trim);
    }
    if(i%2===0){
      slit(stone,m,offset(q,0,h-6.44),Math.min(.95,r*.22),2.59,i===10);
      for(let y=h-11;y>1;y-=5.8)m.box(q,0,y,-.045,.25,1.71,.16,dark);
    }
  }
  if(spire){
    const neck=h+spire*.27;
    m.lathe(p,[[r*1.18,h+.24],[r*.87,h+.96],[r*.87,neck],[r*.98,neck+.32,trim],
      [r*1.02,neck+.61],[r*.69,neck+1.64,slate],[r*.17,h+spire*.88,slate],[.075,h+spire,slate]],n,pale);
    for(let i=0;i<8;i++){
      const a=i*tau/8;
      const face=(x,y,z=0)=>p(x*cos(a)+(r*.866-z)*sin(a),y,x*sin(a)-(r*.866-z)*cos(a));
      lancet(m,offset(face,0,h+1.07,-.04),r*.36,neck-h-1.12,0x304251);
      m.box(face,0,h-2.14,-r*.26,r*.28,.47,r*.32,pale);
      m.rod(face(0,h-2,-r*.26),face(0,h+1.58,-r*.26),r*.11,trim,5);
      m.rod(face(0,h+1.58,-r*.26),face(0,neck+2.88,-r*.26),r*.17,slate,5,.02);
      m.rod(face(0,neck+.63,-r*.15),face(0,neck+1.64,r*.17),.072,gold,5);
    }
    for(let i=0;i<n;i+=2){
      const a=i*tau/n;
      m.rod(p(cos(a)*r*.69,neck+1.64,sin(a)*r*.69),p(0,h+spire+.2),.085,0x69675d,4);
    }
    m.rod(p(0,h+spire-.4),p(0,h+spire+2.2),.23,gold,5,.033);
  }
}

export function precinct(stone,m,shift){
  // Keep the roof lines below the sky bridges. Leave the gorge visible between
  // the central observatory and the outlying chapels.
  const site=(x,y,d,rot=0)=>frame(x+shift,y,d,rot);
  const keep=site(158,17,222,-.45);
  hall(stone,m,keep,16,22,18,10,5);
  for(const [x,z,h,tip] of [[-9,-9,39,16],[9,-8,27,12],[11,10,47,21],[-7,10,31,14]]){
    watch(stone,m,offset(keep,x,0,z),2.34,h,tip);
  }
  const nave=site(42,9,201,-.55);
  hall(stone,m,nave,12,26,17,8,7);
  hall(stone,m,site(45,8,195,1.02),10,27,12,5,6);
  watch(stone,m,offset(nave,-6,0,-9),2.83,35,15);
  watch(stone,m,offset(nave,6,0,-9),2.21,29,14);
  for(const [x,y,z,w,l,h,rot] of [
    [9,-1,224,9,18,10,-.23],[26,1,209,10,21,10,-.61],[62,2,177,9,21,12,-.62],
    [111,6,178,10,23,11,-1.07],[151,12,207,9,19,12,-.33],[170,19,216,12,26,17,-.49]
  ])hall(stone,m,site(x,y,z,rot),w,l,h,w*.53,Math.round(l/4.4));
  for(const [x,y,z,r,h,top] of [[3,-3,225,2.95,31,14],[22,1,224,2.2,24,12],[51,8,202,3.2,47,18],
    [105,7,173,2.3,21,10],[119,8,173,2.8,25,13],[160,11,197,3,31,15],[177,19,217,3.1,52,18]]){
    watch(stone,m,site(x,y,z),r,h,top);
  }
}
