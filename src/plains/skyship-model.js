import * as T from 'three';
import {Batch,frame,shade,tau} from '../pass/masonry.js';
import {shipSails} from './skyship-sails.js';
import {skyDrive} from './skyship-wind.js';

const {sin,cos,pow,PI}=Math;
const {lerp}=T.MathUtils;
const p=frame(0,0,0),oak=0x633423,wood=0x994c28,iron=0x1c2631,sea=0x123846,
  teal=0x1a6365,gold=0xd49136,bright=0xffd47a,bronze=0x8b5324,ivory=0xffe6af;

function curve(m,at,n,r,tint,r2=r){
  let a=at(0);
  for(let i=1;i<=n;i++){
    const k=i/n,b=at(k);
    m.rod(a,b,lerp(r,r2,k-1/n),tint,5,lerp(r,r2,k));a=b;
  }
}
function hoop(m,x,y,z,r,w,tint,n=32){
  curve(m,k=>p(x+r*cos(tau*k),y+r*sin(tau*k),z),n,w,tint);
}

// Clinker strakes run all the way around a flared hull. The station at
// the transom is deliberately flat to carry the captain's gallery.
function shell(u,h,s,proud=0){
  const stern=pow(1-u,4),bow=pow(u,5);
  const w=3.23*pow(Math.max(0,sin(PI*(.18+.82*u))),.7)*(1-.26*bow);
  const rail=.56+1.43*stern+1.83*bow;
  return [-12+25.4*u+(h-1)*(1.41*bow-.73*stern),lerp(-3.51+1.82*stern+3.36*bow,rail,h),
    s*(w*(.048+.964*sin(1.72*pow(h,.84)))+proud)];
}
function hull(m,glass,cable){
  const belts=[0,.085,.16,.242,.315,.389,.465,.49,.608,.733,.782,.876,.92,.981,1];
  const planks=[iron,oak,wood,oak,0x80391d,0xa95829,gold,sea,0x18404a,gold,teal,bronze,sea,bright];
  for(const s of [-1,1]){
    for(let i=0;i<36;i++){
      const a=i/36,b=(i+1)/36;
      for(let j=1;j<belts.length;j++){
        const lo=belts[j-1],hi=belts[j],q=(u,h)=>shell(u,h,s,h===hi?.023:0);
        m.quad(q(a,lo),q(b,lo),q(b,hi),q(a,hi),shade(planks[j-1],.91+.08*cos(4.1*j+.3*i)));
      }
      for(const [h,r,col] of [[0,.105,bronze],[.46,.076,gold],[.753,.097,gold],[.909,.044,bright],[1,.115,gold]]){
        m.rod(shell(a,h,s,.051),shell(b,h,s,.051),r,col);
      }
      const rail=(u,y)=>{const [x,h,z]=shell(u,1,s);return [x,h+y,z]};
      m.rod(rail(a,0),rail(a,.7),i%3?.041:.073,i%3?oak:gold);
      for(const y of [.26,.68])m.rod(rail(a,y),rail(b,y),y>.5?.069:.03,y>.5?gold:oak);
      const [x,y]=rail(a,0),[x1,y1]=rail(b,0);
      m.quad(shell(a,1,s),[x,y,0],[x1,y1,0],shell(b,1,s),0x89502d);
      if(i%2===0){
        m.rod(shell(a,.12,s,.04),shell(a,.51,s,.084),.038,bronze);
        const [x,y,z]=shell(a+.014,.612,s,.054);
        m.rod([x,y,z],[x,y,z+.13*s],.224,bronze,10,.21);
        glass.rod([x,y,z+.127*s],[x,y,z+.16*s],.146,0xffbc52,10,.01);
        m.rod(shell(a,.69,s,.092),shell(a,.86,s,.084),.034,gold);
      }
    }
    // From keel to beak, with swept gilt scrolls along the cutwater.
    for(let j=0;j<3;j++){
      const q=t=>[8.5+6.8*t-j*.81,-1.62+4.8*t+.59*sin(PI*t)-j*.36,s*(2.1*(1-t)**2+.064)];
      curve(m,q,14,.1,gold,.027);
    }
    m.rod([9.6,1.54,1.34*s],[16.74,4.72,.08*s],.107,bronze,6,.038);
    for(let i=0;i<7;i++){
      const x=13.18-i*.25,y=2.53-i*.092;
      const tip=[x-1.2-i*.54,y+1.5-i*.23,s*(1.62+i*.32)];
      m.face([[x,y,.13*s],[x-.82,y-.35,.32*s],tip,[x-.76,y+.7,.96*s]],i%2?gold:bright);
      m.rod([x,y,.13*s],tip,.066,bright,5,.012);
    }
    cable.rod([11.16,-.26,.57*s],[16.66,4.68,0],.033,bronze);
  }
  const stern=belts.map(h=>shell(0,h,1));
  for(let i=1;i<stern.length;i++)m.quad(stern[i-1],stern[i],shell(0,belts[i],-1),shell(0,belts[i-1],-1),planks[i-1]);
  m.rod([10,.68,0],[16.84,4.79,0],.257,oak,8,.073);
  m.rod([16.68,4.68,0],[17.41,5.04,0],.138,bright,8,.012);
  m.rod([13.51,2.65,0],[14.34,3.93,0],.319,gold,7,.184);
  m.rod([14.21,3.89,0],[14.99,4.02,0],.239,bright,6,.03);
  m.solid(p,[[-10.82,-.79],[-12.17,-1.26],[-13.97,-4.22],[-11.73,-3.57],[-10.8,-2.02]],.34,teal);
  m.rod([-11.71,-1.1,0],[-13.98,-4.28,0],.129,gold);
  m.rod([-13.98,-4.28,0],[-11.73,-3.57,0],.085,gold);
  for(const s of [-1,1]){
    m.rod([-12.86,-3.44,s*.18],[-11.64,-1.83,s*.18],.051,bright);
    m.rod([-12.86,-3.44,s*.18],[-11.75,-3.24,s*.18],.047,bright);
  }
  // Stern gallery, leaded lamps and a stepped copper roof.
  m.box(p,-9.47,1.23,0,5.5,2.14,4.13,sea);
  for(const s of [-1,1]){
    for(let j=0;j<6;j++){
      const x=-11.68+.829*j,z=2.09*s;
      m.box(p,x,2.02,z,.687,1.13,.095,bronze);
      glass.box(p,x,2.13,z+.06*s,.519,.806,.024,0xffb650);
      m.rod([x,2.12,z+.093*s],[x,3.04,z+.093*s],.03,iron);
      m.rod([x-.32,2.57,z+.093*s],[x+.32,2.57,z+.093*s],.032,iron);
      m.rod([x-.405,1.88,z],[x-.405,3.31,z+.26*s],.067,gold);
    }
    m.quad([-12.74,3.36,s*2.56],[-6.5,3.36,s*2.56],[-7,4.33,s*.66],[-12.32,4.33,s*.66],teal);
    for(let i=0;i<=8;i++){
      m.rod([-12.74+.78*i,3.36,s*2.56],[-12.32+.665*i,4.34,s*.66],.04,gold);
    }
    const turret=frame(-12.22,3.3,s*2.01);
    m.lathe(turret,[[.31,0],[.23,.44],[.4,.54],[.4,1.44],[.53,1.49],[.19,1.95],[.04,2.58]],8,gold);
    glass.lathe(turret,[[.414,.63],[.414,1.34]],8,0xffca66);
  }
  for(const [y,len,d] of [[1.93,5.61,4.41],[3.31,6.42,5.18],[4.29,5.44,1.49]])m.box(p,-9.58,y,0,len,.13,d,gold);
  m.box(p,-9.6,3.37,0,5.69,.85,1.29,sea);
  for(let j=-2;j<=2;j++){
    glass.box(p,-12.23,2.08,j*.707,.105,1.04,.58,0xffba58);
    m.box(p,-12.29,2.59,j*.707,.09,.06,.63,iron);
  }
  for(const [x,y,r] of [[-2.25,.71,.59],[6.46,1,.454],[8,1.14,.38]]){
    m.lathe(frame(x,y,1.12),[[r,0],[r*1.1,.54],[r,1.05],[0,1.052]],9,oak);
    for(const h of [.16,.86])m.lathe(frame(x,y,1.12),[[r*1.06,h],[r*1.06,h+.066]],9,bronze);
  }
}

function rig(m,ropes){
  for(const [x,top,y0,r] of [[3.36,17.3,.39,.211],[-6.19,12.76,.72,.17],[-12.16,7.26,3.9,.095]]){
    m.rod([x,y0,0],[x,top,0],r,oak,9,r*.41);
    for(const h of [top-.1,top-1.48,y0+1.48])m.rod([x,h,0],[x,h+.21,0],r*.86,gold,8);
    m.rod([x,top,0],[x,top+.65,0],r*.81,bright,6,.009);
    if(x< -10)continue;
    const high=x>0?15.81:11.59;
    m.rod([x,high,0],[x-(x>0?7.82:6.3),high-(x>0?2.34:2.04),0],r*.59,oak,7,r*.33);
    m.lathe(frame(x,high-1.98,0),[[.17,0],[.71,.44],[.72,.56],[.69,.78]],10,bronze);
    for(const s of [-1,1]){
      const side=(k,n)=>[x+lerp(n,0,k),lerp(1.17,high-.91,k),s*lerp(2.91,.19,k)];
      for(const h of [-1.26,-.39,.51,1.4])ropes.rod(side(0,h),side(1,h),.026,iron,4);
      for(let j=1;j<=14;j++)ropes.rod(side(j/17,-1.26),side(j/17,1.4),.016,oak,3);
      ropes.rod([x,high,.13*s],[x+3.61,1.61,2.24*s],.029,iron);
    }
  }
  // Clew lines and the head of the outer flying jib are offset to
  // leeward. Bring them back onto the stay and the tip of the bowsprit.
  for(const [a,b] of [[[3.36,16.41,0],[5.26,14.38,-.59]],[[16.28,4.65,-.59],[16.83,4.79,0]],
    [[13.19,4.1,-.59],[12.86,2.69,0]],[[4.31,3.49,-.19],[3.36,1.37,0]],
    [[11.93,4.04,-.19],[11.51,2.28,0]],[[-12.95,4.83,.16],[-12.27,4.5,0]]]){
    ropes.rod(a,b,.026,iron,4);
  }
  for(const [a,b] of [[[3.36,16.41,0],[16.9,4.83,0]],[[3.36,15.24,0],[11.87,4.03,0]],
    [[3.36,16.78,0],[-6.19,12.46,0]],[[-6.19,12.09,0],[-12.14,7.16,0]],
    [[-5.96,3.46,.12],[-6.31,1.64,1.96]],[[-12.91,4.93,.17],[-12.52,3.37,2.24]]]){
    curve(ropes,k=>[lerp(a[0],b[0],k),lerp(a[1],b[1],k)-.22*sin(k*PI),lerp(a[2],b[2],k)],8,.032,iron);
  }
}

// The wings are a fan of overlapping vanes, not a single flat silhouette.
// Each twists outward from a bronze shoulder underneath the engine.
function vanes(s){
  const m=new Batch();
  for(let j=0;j<8;j++){
    const k=j/7;
    const blade=(t,w=0)=>{
      const span=.59*(.1+sin(PI*pow(t,.74))**.72)*(1-.36*k)*w;
      return [1.46-4.7*k-(8.27+3*k)*t+2.52*t*(1-t)+span*.64,
        -.29+.35*k+.1*t+(2.71-3.38*k)*t*t+span*.47+.16*(1-w*w)*sin(PI*t),
        s*(.22+(6.39-4.7*k)*t+1.16*sin(t*PI)+span)];
    };
    for(let i=0;i<10;i++){
      const a=i/10,b=(i+1)/10;
      for(const w of [1,-1]){
        const tint=i===9?gold:j%3===0?teal:w<0?0xc7964e:ivory;
        m.quad(blade(a),blade(a,w),blade(b,w),blade(b),tint);
      }
    }
    curve(m,t=>blade(t,1),9,.059,bright,.017);
    curve(m,t=>blade(t),9,.085,bronze,.009);
  }
  curve(m,t=>[2.38-7.24*t,1.27*t+.48*sin(PI*t),s*(.12+5.4*t)],11,.169,gold,.064);
  for(const j of [-1,0,1])m.rod([1.37,0,.1*s],[-3.78-1.31*j,.45-.49*j,s*(5-j)],.141,teal,6,.042);
  return m;
}

// Two deck hands keep a watch on the bridge. One lifts a signal wand as
// the ship answers. The crimson officer is set against the pale fore sail.
function crew(m,ship,material){
  const arm=new Batch();
  for(const [x,z,y,coat] of [[5.45,-1.45,.903,0x90231f],[-3.23,-1.94,.842,0x174454]]){
    const q=frame(x,y,z),a=x>0?1:-1;
    for(const s of [-1,1])m.rod(q(s*.105,0),q(s*.092,.78),.076,iron,6,.094);
    m.lathe(q,[[.349,.31],[.353,.38,gold],[.228,.94],[.28,1.29],[.148,1.42]],9,coat);
    m.lathe(q,[[.155,1.35],[.201,1.56],[.178,1.68],[.034,1.89]],9,coat);
    m.rod(q(0,1.55,-.15),q(0,1.55,-.21),.137,iron,8,.103);
    m.rod(q(0,1.54,-.233),q(0,1.47,-.236),.061,gold,6,.007);
    m.rod(q(-a*.195,1.26),q(-a*.32,.92,-.184),.098,coat,6,.073);
    m.rod(q(-a*.32,.92,-.184),q(-a*.232,.76,-.32),.076,oak,6,.049);
    m.lathe(q,[[.229,.89],[.25,.973]],9,bronze);
    if(x<0)m.rod(q(-.23,1.21),q(-.34,.84,-.2),.1,coat,6,.071);
    else{
      arm.rod([0,0,0],[.21,-.24,-.23],.118,coat,7,.091);
      arm.rod([.21,-.24,-.23],[.166,-.541,-.296],.089,coat,7,.067);
      arm.rod([.171,-.464,-.28],[.164,-.54,-.29],.089,gold,7);
      arm.rod([.154,-.59,-.181],[.393,-1.105,-.581],.042,bright,5,.031);
      arm.rod([.393,-1.105,-.581],[.413,-1.182,-.63],.101,bright,6,.016);
    }
  }
  const signal=arm.mesh(material,ship,false);signal.position.set(5.66,2.166,1.46);
  return (t,answer)=>{signal.rotation.z=.24+answer*(2.11+.14*sin(t*8.7))};
}

export function buildSkyship(){
  const ship=new T.Group();ship.name='晨星号';
  const enamel=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.6,metalness:.13});
  const warm=new T.MeshBasicMaterial({vertexColors:true,color:new T.Color(2.6,1.91,1.47),side:T.DoubleSide});
  const m=new Batch(),glass=new Batch(),ropes=new Batch(),wings=[],wheels=[];
  hull(m,glass,ropes);rig(m,ropes);
  const sails=shipSails(ship),drive=skyDrive(ship,enamel),lookout=crew(m,ship,enamel);
  for(const s of [-1,1]){
    const wing=vanes(s).mesh(enamel,ship);wing.position.set(1.47,-.86,-s*2.87);wings.push(wing);
    const z=s*3.58;
    m.rod([1.47,-.58,s*2.42],[1.47,-.58,z],1.33,sea,24,1.51);
    m.rod([1.47,-.58,z],[1.47,-.58,z+.01*s],1.48,iron,24,.02);
    for(const [r,w,tint] of [[1.63,.093,bronze],[1.48,.086,bright],[1.21,.041,gold]]){
      hoop(m,1.47,-.58,z+s*.115,r,w,tint);
    }
    const wheel=new Batch();
    for(let i=0;i<16;i++){
      const q=(j,r,h)=>[r*cos(j*PI/8),r*sin(j*PI/8),s*h];
      wheel.rod(q(i,1.19,.03),q(i,1.37,.03),.046,gold);
      if(i%2)continue;
      for(const dir of [-1,1])wheel.face([[0,0,s*.31],q(i,i%4?.83:1.2,.046),q(i+dir,.33,.08)],dir<0?gold:bright);
    }
    const rim=wheel.mesh(enamel,ship,false);rim.position.set(1.47,-.58,-s*3.757);wheels.push(rim);
    glass.rod([1.47,-.58,s*4.08],[1.47,-.58,s*4.25],.318,0x7ffaff,10,.052);
    // Underslung lanterns share the gilded suspension of the keel beacon.
    for(const x of [-8.45,7.55]){
      const b=frame(x,-3,s*1.69);
      m.lathe(b,[[.06,-1.11],[.27,-.61],[.2,-.53],[.23,.03],[.31,.09],[.08,.31],[.075,1.1]],7,bronze);
      glass.lathe(b,[[.136,-.56],[.258,-.38],[.23,-.03]],7,0xffb742);
    }
  }
  m.lathe(frame(0,-3.3,0),[[.094,-1.56],[.41,-1.11],[.57,-.99],[.61,-.31],[.82,-.21],[.72,.14]],10,gold);
  glass.lathe(frame(0,-3.3,0),[[.1,-1.45],[.6,-1.08],[.65,-.32]],10,0x7ffffe);
  m.mesh(enamel,ship).name='Morning Star • broadside';
  glass.mesh(warm,ship,false).name='Morning Star • cabin lamps';
  ropes.mesh(enamel,ship,false).name='Morning Star • standing rigging';
  return {ship,animate(t,wind,signal){
    sails(t,wind);drive(t,wind,signal);lookout(t,signal);
    warm.color.setRGB(2.6+signal*1.9,1.91+signal*2.48,1.47+signal*3.2);
    for(let i=0;i<2;i++){
      wings[i].rotation.x=(i===0?1:-1)*(.09+.056*sin(t*1.35)+wind*.085+signal*.21);
      wheels[i].rotation.z=(1-2*i)*(t*.23+wind*.75+signal*.78);
    }
  }};
}
