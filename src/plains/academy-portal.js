import {Batch,offset,shade,tau,lancet,frame} from '../pass/masonry.js';
import {ivy} from '../pass/gatehouse.js';
import {deck,C,S,gateT} from './viaduct-route.js';

const {sin,cos,abs,sqrt,PI}=Math;
const chalk=0xd0c0a4,pale=0xe5d7bd,grey=0x918473,bronze=0x805223,brass=0xc48b3e,
  gold=0xf3c76d,slate=0x274d54,deep=0x10262e,glass=0x185367;

// The lower observatory used to end with a horizontal rim above the
// boulders. Continue the same 25-sided drum and its piers into the rock.
export function terraceFooting(stone,trim){
  const forum=frame(88,0,174,-.47),n=25,r=24;
  stone.lathe(forum,[[25.4,-47],[24.04,-4],[23.78,3.95],[24.54,5.23],[24.54,5.57]],n,0x918673);
  stone.lathe(forum,[[23.8,4.58],[24.58,5.11],[24.69,5.31],[24.69,5.52],[24.41,5.62]],n,0xb2a28b);
  for(let j=0;j<n;j++){
    const a=(j-.5)*tau/n;
    const q=(x,h,z=0)=>forum(x*cos(a)+(r-z)*sin(a),h,x*sin(a)-(r-z)*cos(a));
    stone.solid(q,[[-1.24,-38],[1.24,-38],[.482,4.88],[-.482,4.88]],2.51,0xa5977f,-.26);
    for(const [h,w,d] of [[-8.1,1.86,3.34],[3.67,1.43,3.05],[4.54,1.65,3.26]])
      stone.box(q,0,h,-.31,w,.47,d,0xbaaa90);
    if(j%3!==0)ivy(trim,offset(q,0,4.91,-1.97),1.41,2.96+sin(j*19),12,j*4);
  }
}

// All ornaments are modelled on both sides of the seam. The key plates,
// rings and recessed panels remain separate shapes even at arm's length.
function hoop(m,p,r,width,col,n=48){
  const point=i=>p(r*cos(tau*i/n),r*sin(tau*i/n));
  for(let i=0;i<n;i++)m.rod(point(i),point(i+1),width,col,6);
}
function sunburst(m,p,r){
  const pt=(i,k,h)=>p(cos(i*PI/8)*k*r,sin(i*PI/8)*k*r,h*r);
  for(let i=0;i<16;i+=2){
    const tip=pt(i,i%4?.63:1,0);
    for(const s of [-1,1])m.face([tip,p(0,0,-.13*r),pt(i+s,.19,0)],s<0?brass:gold);
  }
}
function doors(m,p){
  const radius=2.24,spring=4.58,rise=3.04;
  const peak=(u,h=0)=>spring+(rise+h)*sqrt(Math.max(0,1-((u+.42)/1.42)**2))/.955256;
  for(const s of [-1,1]){
    for(let i=0;i<14;i++){
      const a=i/14,b=(i+1)/14;
      const face=(u,y)=>[s*(.012+u*(radius-.012)),y];
      m.solid(p,[face(a,-.32),face(b,-.32),face(b,peak(b)),face(a,peak(a))],.29,
        shade(i%3?0x1c3d42:0x244043,.71+.18*cos(9*i)),.19);
      m.rod(p(...face(a,.05),.039),p(...face(a,peak(a)),.039),.012,0x0b1922);
    }
    for(const x of [.09,2.115]){
      m.box(p,s*x,-.12,0,.132,x<1?7.6:4.79,.15,bronze);
      for(const w of [-.057,.057])m.box(p,s*(x+w),-.12,-.089,.021,x<1?7.59:4.77,.045,brass);
    }
    for(const [y,h] of [[.413,1.817],[2.49,1.81]]){
      const q=offset(p,s*1.105,y);
      m.box(q,0,0,-.017,1.75,h,.087,slate);
      for(const k of [-1,1]){
        const a=q(k*.808,.048,-.08),b=q(k*.808,h-.048,-.08);
        m.rod(a,b,.041,bronze);
        m.rod(q(k*.76,h/2,-.078),q(0,h-.108,-.078),.026,brass);
        m.rod(q(k*.76,h/2,-.078),q(0,.108,-.078),.026,brass);
        for(const j of [-1,1]){
          const corner=offset(q,k*.602,h/2+j*(h/2-.261),-.084);
          hoop(m,corner,.132,.018,brass,18);
          sunburst(m,corner,.107);
        }
      }
      sunburst(m,offset(q,0,h*.5,-.114),.452);
      hoop(m,offset(q,0,h*.5,-.107),.304,.027,bronze);
    }
    for(const y of [.267,2.357,4.453]){
      m.box(p,s*1.12,y-.092,-.118,2.16,.184,.068,bronze);
      for(const h of [-.077,.077])m.rod(p(s*.09,y+h,-.16),p(s*2.21,y+h,-.16),.022,brass);
      for(let j=0;j<9;j++)m.rod(p(s*(.216+j*.233),y,-.144),p(s*(.216+j*.233),y,-.188),.041,gold,8,.024);
    }
    const knocker=offset(p,.33*s,1.68,-.219);
    m.rod(p(s*.33,1.68,-.088),knocker(0,0,-.038),.138,brass,10,.086);
    hoop(m,offset(knocker,0,-.153,-.042),.157,.033,gold,24);
    for(let j=0;j<5;j++){
      const x=(.31+.36*j)*s;
      m.rod(p(x,4.58,-.028),p(x,peak(abs(x)/radius)-.16,-.028),.047,bronze);
    }
  }
  const sky=offset(p,0,5.814,-.156);
  m.rod(sky(0,0,.18),sky(0,0),1.16,deep,48);
  m.face(Array.from({length:48},(_,j)=>sky(1.16*cos(tau*j/48),1.16*sin(tau*j/48))),glass);
  for(const r of [.61,.942,1.12])hoop(m,offset(sky,0,0,-.056),r,r===1.12?.064:.023,brass);
  for(let j=0;j<48;j++){
    const a=tau*j/48,q=r=>sky(r*cos(a),r*sin(a),-.083);
    m.rod(q(1.09),q(j%4?.985:.885),.016,gold);
  }
  sunburst(m,offset(sky,0,0,-.103),.882);
}

export function academyPortal(scene,mats){
  const [x,y,d]=deck(gateT);
  const p=(u,h,v=0)=>[x+S*u+C*v,y+h,d-C*u+S*v];
  const blocks=new Batch(3.1),stone=new Batch(2.26),m=new Batch();
  doors(m,p);
  // A level sill and stopped ends for the sloping parapets.
  stone.box(p,0,-.335,-.383,4.62,.427,.746,grey);
  stone.box(p,0,.091,-.388,4.64,.058,.756,0xb8aa92);
  m.box(p,0,.092,-.771,4.51,.035,.021,bronze);
  // Tie the front wall and both drum towers into the cliff, below the last
  // arch. The last span runs under the threshold and into this abutment.
  blocks.box(p,0,-61,4.6,15.4,60.63,9.32,grey);
  for(const s of [-1,1]){
    const stop=offset(p,s*2.227,0,-1.044);
    for(const [h,w,l,c] of [[-.52,.59,.71,grey],[.19,.55,.77,0xb7aa93],[.96,.68,.147,pale]])
      stone.box(stop,0,h,0,w,l,w,c);
    m.box(stop,0,.919,0,.604,.046,.604,brass);
    stone.lathe(stop,[[.417,1.107],[.306,1.23],[0,1.23]],4,chalk,PI/4);
    m.lathe(stop,[[.158,1.23],[.175,1.284],[.094,1.38],[0,1.663]],8,brass);
    blocks.box(p,s*5.323,-.38,3.96,6.13,13.16,7.62,chalk);
    const cx=6.08*s,base=offset(p,cx,0,1.63);
    const oct=(r,h,a)=>base(r*sin(a),h,-r*cos(a));
    blocks.lathe(base,[[3.01,-56],[2.74,-4],[2.812,-.8],[2.61,1],[2.46,12.9],[2.94,13.56],
      [2.81,14.02],[2.43,14.32],[2.38,18.5]],12,chalk,PI/12);
    for(const [h,r] of [[-3,3.02],[.21,2.93],[1,2.79],[5.73,2.65],[12.71,2.82],[13.48,3.09],[18.04,2.72]]){
      stone.lathe(base,[[r-.31,h-.23],[r,h],[r,h+.19],[r-.07,h+.29,grey],[r-.3,h+.38]],12,pale,PI/12);
      m.lathe(base,[[r+.016,h+.03],[r+.016,h+.101]],12,brass,PI/12);
    }
    for(let j=0;j<12;j++){
      const a=j*tau/12,q=(u,h,v=0)=>base((2.54-v)*sin(a)+u*cos(a),h,-(2.54-v)*cos(a)+u*sin(a));
      lancet(m,offset(q,0,7.09),1.02,3.87,deep,true);
      lancet(m,offset(q,0,14.39,.18),.84,2.89,glass,true);
      const shaft=(u,h,v=0)=>q(u+.671,h,v);
      stone.lathe(shaft,[[.175,6.03],[.142,6.53],[.12,11.55],[.236,12.39],[.246,12.72]],7,pale);
      m.rod(oct(2.86,18.55,a),oct(.084,26.26,a),.065,brass,5,.027);
      m.rod(oct(2.87,18.55,a),oct(2.87,18.55,a+tau/12),.09,gold);
      m.rod(oct(2.87,18.55,a),oct(2.87,19.49,a),.084,brass,6,.006);
    }
    for(let j=0;j<13;j++){
      const r=k=>2.79*(1-k/13)**1.26+.07,h=18.52+j*.59;
      m.lathe(base,[[r(j)+.08,h],[r(j+1),h+.64]],12,shade(0x367575,.82+.13*sin(j*25)));
    }
    m.lathe(base,[[.13,26.11],[.31,26.61],[.11,27],[.025,28.55]],8,gold);
    for(let i=0;i<12;i++){
      const a=sin(i*PI/24),b=sin((i+1)*PI/24);
      const pt=(u,v)=>[s*u*(2.24+v),4.58+(3.04+v)*sqrt(Math.max(0,1-((u+.42)/1.42)**2))/.955256];
      blocks.solid(p,[pt(a,0),pt(b,0),[s*b*2.24,12.78],[s*a*2.24,12.78]],7.62,chalk,3.96);
      for(const [r,w,z,c] of [[0,.165,-.1,grey],[.165,.115,-.26,brass],[.28,.27,-.36,pale],
        [.55,.185,-.43,grey],[.735,.405,-.61,chalk],[1.14,.183,-.75,pale],[1.323,.086,-.81,brass]]){
        const mesh=c===brass?m:stone,gap=.017*(b-a);
        mesh.solid(p,[pt(a+gap,r),pt(b-gap,r),pt(b-gap,r+w),pt(a+gap,r+w)],.32-z,
          shade(c,.91+.12*cos(13*i+r)),(z+.32)/2);
        if(r===.735)sunburst(m,offset(p,...pt((a+b)/2,r+.204),z-.023),.134);
      }
    }
    for(const [u,r,z] of [[2.37,.158,-.134],[2.75,.26,-.362],[3.19,.251,-.55],[3.51,.155,-.63]]){
      const f=offset(p,u*s,0,z);
      stone.lathe(f,[[1.29*r,-.4],[1.43*r,.43],[r,.67],[r*.87,3.84],[r*1.44,4.32],[r*1.41,4.62]],10,pale);
      for(const h of [.49,.67,3.87,4.29])m.lathe(f,[[r*1.18,h],[r*1.24,h+.059]],10,brass);
    }
    // Indigo swallowtails with the same eight-ray insignia as the door.
    const cloth=offset(p,s*6.08,0,-1.319);
    m.rod(cloth(-1.03,5.55),cloth(1.03,5.55),.072,brass);
    for(const k of [-1,1]){
      m.rod(cloth(k*.942,5.55,-.068),cloth(k*.942,5.55,.873),.058,bronze);
      m.rod(cloth(k*.942,5.55,.093),cloth(k*.942,5.06,.86),.038,bronze);
    }
    for(let i=0;i<12;i++){
      const f=j=>j/6-1,pt=(u,k)=>cloth(.81*u,5.51-k*(4.46-.68*abs(u)),-.101*sin(8*u+.18)*k);
      m.quad(pt(f(i),0),pt(f(i+1),0),pt(f(i+1),1),pt(f(i),1),i===0||i===11?brass:0x14384a);
    }
    sunburst(m,offset(cloth,0,3.62,-.122),.634);
    hoop(m,offset(cloth,0,3.62,-.122),.477,.028,brass,24);
  }
  for(const [h,w,c] of [[9.54,.24,grey],[9.78,.25,pale],[12.63,.41,pale],[13.04,.17,brass]])
    stone.box(p,0,h,3.33,9.24,w,7.74,c);
  blocks.solid(p,[[-4.68,13.17],[4.68,13.17],[0,17.36]],7.66,chalk,3.33);
  for(const s of [-1,1]){
    m.quad(p(s*4.96,13.12,-.71),p(0,17.71,-.71),p(0,17.71,8),p(s*4.96,13.12,8),slate);
    stone.rod(p(s*4.96,13.12,-.74),p(0,17.71,-.74),.186,pale,6);
    m.rod(p(s*4.96,13.29,-.93),p(0,17.88,-.93),.052,gold);
  }
  const rose=offset(p,0,12.57,-.96);
  for(let j=0;j<24;j++){
    const a=tau*j/24,b=tau*(j+1)/24,q=(a,r)=>rose(r*cos(a),r*sin(a));
    m.face([rose(0,0),q(a,2.06),q(b,2.06)],j%2?0x155563:0x173249);
    m.rod(q(a,.54),q(a,1.99),.036,brass);
    if(j%2===0)hoop(m,offset(rose,1.47*cos(a),1.47*sin(a),-.084),.374,.05,pale,18);
  }
  for(const r of [.84,1.014,1.946,2.12,2.28])hoop(m,offset(rose,0,0,-.09),r,r===2.12?.15:.055,r===2.12?pale:gold);
  sunburst(m,offset(rose,0,0,-.18),.951);
  m.rod(p(0,17.55),p(0,21.36),.133,brass,8,.016);
  sunburst(m,offset(p,0,19.36,-.18),1.056);
  blocks.mesh(mats.wall,scene,false).name='Academy east abutment';
  stone.mesh(mats.carving,scene).name='Carved archivolts';
  m.mesh(mats.plain,scene).name='Doors of the first star';
}
