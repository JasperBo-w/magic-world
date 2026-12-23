import {frame,offset,arch,lancet,pale,trim,slate,gold,sin,cos,tau,hypot} from './masonry.js';

const ivory=0xf5e6c8, sandstone=0xd1b993, bronze=0x88653d, shadow=0x534c45;

// Local -Z is always outwards. The facet plane touches both adjacent
// vertices, so the jambs meet even on the smaller upper storeys.
function bays(p,r,n,draw){
  const apothem=r*cos(Math.PI/n),width=2*r*sin(Math.PI/n);
  for(let j=0;j<n;j++){
    const a=j*tau/n;
    draw((u,v,z=0)=>p(u*cos(a)+(apothem-z)*sin(a),v,u*sin(a)-(apothem-z)*cos(a)),width,j);
  }
}

function rose(m,p,r,n){
  const at=(a,k,z=0)=>p(r*k*sin(a),r*k*cos(a),z);
  for(let i=0;i<n;i++){
    const a=i*tau/n,b=(i+1)*tau/n,t=(a+b)/2;
    const petal=[at(a,.35),at(a,.71),at(t,.93),at(b,.71),at(b,.35),at(t,.19)];
    m.face(petal,i%2?0x679aab:0x416b8e);
    for(let k=0;k<6;k++)m.rod(petal[k],petal[(k+1)%6],r*.027,ivory,4);
    m.rod(at(a,1),at(t,1),r*.068,sandstone,5);
    m.rod(at(t,1),at(b,1),r*.068,sandstone,5);
    m.face([p(0,0),at(a,.24),at(b,.24)],gold);
  }
}

// A recessed, leaded window with a separate hood moulding. Each light
// reflects a different strip of sky, with darker glass under the tracery.
function glass(m,q,w,h,count,large=false){
  const r=w/2, spring=h-.78*w,step=w/count;
  lancet(m,q,w,h,0x263d51);
  for(let i=0;i<count;i++){
    const x=-r+(i+.5)*step,top=spring+(.5-Math.abs(x)/w)*w*.5;
    const light=offset(q,x,.23,-.1);
    lancet(m,light,step*.88,top,[0x47718a,0x58829b,0x365671,0x63859a][i%4]);
    if(i)m.box(q,x-step/2,0,-.2,w*.026,top-step*.34,.37,ivory);
    for(let j=1;j<(large?7:4);j++){
      const y=spring*j/(large?7:4);
      m.box(q,x,y,-.19,step,.11,.15,bronze);
      if(large){
        const k=step*(j===5?.32:.19);
        m.face([q(x-k,y,-.23),q(x,y+k*1.52,-.23),q(x+k,y,-.23),q(x,y-k*1.52,-.23)],j===5||j===1?0xcca66a:0x6b96af);
      }
    }
  }
  for(const s of [-1,1]){
    for(const [dr,z,t,c] of [[.02,-.26,.043,sandstone],[.12,-.48,.033,ivory]]){
      const x=s*r*(1+dr);
      m.rod(q(x,0,z),q(x,spring,z),t*w,c,6);
      const pt=v=>q(x*(1-v*v),spring+(h-spring+dr*r)*v,z);
      for(let j=0;j<6;j++)m.rod(pt(j/6),pt((j+1)/6),t*w,c,6);
    }
  }
  m.box(q,0,-.28,-.24,w*1.22,.36,.92,pale);
  if(large)rose(m,offset(q,0,spring+w*.31,-.43),w*.232,10);
}

export function chapterHouse(stone,m,p){
  // The large west window sits between projecting stair turrets. The
  // clock is carried by the gable and its piers, clear of the sky rings.
  for(const [r,y,h,n] of [[21.5,33,26,16],[16.7,59,15,16],[12.4,74,18,14]]){
    stone.lathe(p,[[r,y],[r,y+h-1],[r+.58,y+h-.49,trim],[r+.63,y+h,pale],[0,y+h]],n,ivory,Math.PI/n);
    bays(p,r,n,(q,w,i)=>{
      const x=-w*.5;
      m.box(q,x,y,-.38,.87,h,1.58,sandstone);
      m.box(q,x,y,-1.07,.54,h-.83,.68,ivory);
      m.box(q,x,y+h-1.6,-.74,1.48,.42,2.01,pale);
      if(i!==0||y===74)glass(m,offset(q,0,y+1.4,-.05),w*.58,h-3.25,2);
    });
  }
  const face=offset(p,0,0,-22.9);
  stone.solid(face,[[-8,33],[8,33],[8,58],[0,70],[-8,58]],6.4,pale,2.85);
  glass(m,offset(face,0,35,-.48),11.8,26.2,5,true);
  for(const s of [-1,1]){
    const pier=offset(face,s*7.93,0);
    for(const [w,y,h,z] of [[3.1,33,14,-.54],[2.38,47,18,-.35],[1.68,65,22,.08]]){
      m.box(pier,0,y,z,w,h,4.4,ivory);
      m.box(pier,0,y+h-.65,z,w+.64,.66,5.1,sandstone);
      // Stop the rib at the underside of the cap, whose face is flush with it.
      m.box(pier,0,y,z-2.26,w*.38,h-.65,.58,pale);
    }
    m.rod(pier(0,87),pier(0,98),1.12,slate,8,.03);
    m.rod(face(s*8.2,57,-1),face(0,70.4,-1),.52,ivory,6);
    m.rod(face(s*8.2,58,-1),face(0,71.4,-1),.18,gold,5);
    m.rod(face(s*7.9,70,1),face(0,78,1),1.44,trim,6);
    m.rod(face(s*7.9,87,.4),face(0,101,.4),.45,ivory,6);
  }
  rose(m,offset(face,0,64,-.53),1.81,8);
  // Recessed bronze clock case. Its back joins the upper drum.
  for(let i=0;i<48;i++){
    const point=(j,r,z)=>face(r*cos(j*tau/48),81+r*sin(j*tau/48),z);
    m.quad(point(i,8.25,.07),point(i+1,8.25,.07),point(i+1,8.25,15),point(i,8.25,15),bronze);
    if(i%4===0)m.rod(point(i,8.38,-.6),point(i,9.18,-.6),.22,gold,5,.06);
  }
}

// Real open bays around the reading room. A smaller inner wall catches
// shadows behind the colonnade. No dark window cards fill the openings.
export function rotunda(stone,m,p){
  const r=12.7,n=20;
  stone.lathe(p,[[7.45,20],[7.45,30],[0,30]],n,0xa79278);
  m.lathe(p,[[13.3,20.4],[13.5,20.86],[12.95,21.37,ivory],[0,21.37]],n,sandstone,Math.PI/n);
  bays(p,r,n,(q,w,j)=>{
    const col=offset(q,-w*.5,21.15);
    m.lathe(col,[[.64,0],[.61,.57],[.39,.83],[.32,5.15],[.53,5.44],[.66,5.69]],8,ivory);
    arch(m,offset(q,0,26.81),w*.5,2.03,2.73,.95,pale,.24,7);
    m.box(q,0,21.27,0,w,.48,.62,trim);
    if(j%2===0)m.rod(q(-w/2,29.8),q(-w/2,31.63),.18,gold,5,.03);
  });
  m.lathe(p,[[13.21,29.48],[13.47,29.75],[13.49,30,ivory],[13.14,30.4,bronze],[0,30.4]],n,trim,Math.PI/n);
  bays(p,7.45,n,(q,w)=>glass(m,offset(q,0,21.81,-.15),w*.68,7.1,1));
  const top=offset(p,0,36.94);
  m.lathe(top,[[3.17,0],[3.06,.92],[2.43,1.24],[2.42,4.08],[2.98,4.24],[2.98,4.64]],12,pale,Math.PI/12);
  bays(top,2.42,12,(q,w)=>lancet(m,offset(q,0,1.3,-.06),w*.6,2.55,0x304859));
}

// Gallery decks climb between the terraces. Vaults, railings and imposts
// share the slope while shafts and needles stay vertical.
export function gallery(m,a,b,n){
  const len=hypot(b[0]-a[0],b[1]-a[1]),w=len/n;
  const base=frame(a[0],a[2],a[1],Math.atan2(b[1]-a[1],b[0]-a[0]));
  const p=(x,y,z=0)=>base(x,y+x*(b[2]-a[2])/len,z);
  const rise=w*.62,r=w*.5-1.28;
  for(let j=0;j<=n;j++){
    const x=w*j,q=offset(p,x,0),tall=j===0||j===n||j===Math.floor(n/2);
    m.box(q,0,-70,0,2.61,69.85,4.25,sandstone);
    if(j===0||j===n){
      const end=offset(q,0,0);
      m.lathe(end,[[3.31,-57],[2.88,-14],[3.26,-13.4],[3.26,-12.91],[2.61,-12.7],
        [2.61,4],[2.86,4.38],[2.86,4.88],[2.36,5.31],[2.36,10.21],[2.66,10.63],[2.66,11.16],
        [1.93,12.15,slate],[.09,20.2,slate]],10,pale,Math.PI/10);
      bays(end,2.61,10,(f,w)=>{
        glass(m,offset(f,0,-10.5,-.04),w*.72,9.45,1);
        lancet(m,offset(f,0,5.68,.17),w*.65,4.28,0x243d50);
        m.rod(f(-w*.5,-12.74),f(-w*.5,10.64),.18,ivory,5);
      });
      m.rod(end(0,19),end(0,22.47),.22,gold,6,.02);
    }
    for(const s of [-1,1]){
      const f=offset(q,0,0,s*2.14);
      // At the two end towers keep the support inside the drum. The full
      // shaft projected through the recess to within 2 mm of the glass.
      m.box(f,0,-64,0,1.48,64,(j===0||j===n) ? .66 : .96,ivory);
      for(const y of [-rise-2,-rise-1,-2])m.box(f,0,y,0,2.5,.38,1.72,pale);
      for(const k of [-1,1])m.rod(f(k*.78,-42,s*.32),f(k*.78,-rise-1.54,s*.32),.22,trim,5);
      const h=tall?4.45:1.92;
      m.box(f,0,-.6,0,1.25,h,1.25,pale);
      m.rod(f(0,h-.7),f(0,h+(tall?5.32:1.45)),.84,slate,6,.02);
      if(tall)m.rod(f(0,h+4.97),f(0,h+6.88),.13,gold,5,.02);
    }
    if(j===n)break;
    const spring=offset(q,w/2,-rise-1.1);
    arch(m,spring,r,rise,rise+1.15,3.56,0xd7c4a8,.54,11);
    for(const s of [-1,1]){
      const rail=offset(q,0,0,s*1.88);
      for(const [y,h,c] of [[-1.12,.29,shadow],[-.83,.34,ivory],[-.43,.43,sandstone],[.89,.26,pale]])
        m.box(rail,w/2,y,0,w,h,.74,c);
      const count=Math.ceil(w/1.18);
      for(let k=1;k<count;k++)m.box(rail,w*k/count,0,0,.23,.94,.38,pale);
      for(const side of [-1,1]){
        const point=i=>{
          const u=sin(i*Math.PI/20),v=Math.sqrt(1-((u+.38)/1.38)**2)/.96134;
          return spring(side*u*(r+.32),v*(rise+.32),s*1.88);
        };
        for(let i=0;i<10;i++)m.rod(point(i),point(i+1),.28,ivory,5);
        lancet(m,offset(rail,w/2+side*r*.81,-rise*.57,s*.07),1.02,rise*.37,0x695f52);
      }
    }
    m.box(q,w/2,0,0,w,.14,4,pale);
  }
}
