import * as T from 'three';
import {Batch,shade,frame,offset,arch,lancet,range,rand,sin,cos,tau,abs,trim,gold} from './masonry.js';
import {verge,pave} from './foreground.js';
import {rockMass,noise} from './valley.js';

export const center=d=>-.225*d+.72*sin(.15*d)*T.MathUtils.smoothstep(49-d,0,12);
export const level=d=>-.169*d+.17*sin(.19*d);
export const start=-1.98, finish=49;
const edgeWidth=d=>3.05+.4*sin(d*.19)+2.82*(1-T.MathUtils.smoothstep(d,-4,7));
export const halfWidth=d=>1.45+T.MathUtils.smoothstep(48-d,0,11)*(.44+.35*Math.max(0,1-abs(d-16)/22));
export const pathWorld={
  home:[0,0],edge:100,colliders:[],start:{x:center(start),z:-start,yaw:Math.PI},
  ground:(_,z)=>level(-z),
  blockers(f){
    const d=T.MathUtils.clamp(-f.z,-8,finish);
    f.z=-d;
    f.x=T.MathUtils.clamp(f.x,center(d)-halfWidth(d),center(d)+halfWidth(d));
  }
};

function ruin(stone,m,leaf){
  const p=frame(.69,0,0);
  const ash=0xa69881, frost=0xbfb39e;
  // A surviving rib and a broken outer moulding above the path.
  for(const [r,h,z,w,col] of [[4.31,3.6,0,1.86,ash],[4.13,3.49,-.86,.35,frost],[4.05,3.43,-1.13,.24,trim],[4.68,3.73,-1.01,.25,ash]]){
    arch(stone,offset(p,0,3.46,z),r,h,0,w,col,.27,23,true);
  }
  for(const s of [-1,1]){
    if(s===1)continue;
    for(let i=0;i<14;i++){
      if(s===1&&i>8)break;
      for(let j=0;j<(i<7?3:2);j++) {
        const w=range(.91,1.08);
        stone.box(p,s*(4.75+j*1.06),i*.573-.42,range(-.09,.09),w+.087,.56,2.14,shade(ash,range(.7,1.19)));
      }
    }
    for(let i=0;i<3;i++){
      const q=offset(p,s*(4.19+i*.37),-.02,-1.09-i*.085);
      stone.lathe(q,[[.37,0],[.37,.42],[.3,.52],[.3,.63],[.23,.74],[.215,2.91],[.26,2.99],[.26,3.14],[.36,3.3],[.37,3.51]],10,i===0?frost:ash);
      for(let k=0;k<3;k++)stone.box(q,0,3.23+k*.12,0,.71+k*.1,.1,.76+k*.1,frost);
    }
    // A hooded stone reader in a pointed niche. Rotate the niche towards
    // the path so its staff and the recessed face are visible from the bend.
    const niche=frame(-3.54,1.68,-.34,1.09);
    stone.box(niche,0,-1.89,.18,1.37,6.16,.43,ash);
    stone.box(niche,0,4.09,0,1.64,.27,.84,frost);
    lancet(m,niche,1.25,4.06,0x252525,true);
    for(const k of [-1,1]){
      const col=offset(niche,.68*k,0,-.18);
      stone.lathe(col,[[.19,-1.4],[.12,.4],[.109,2.97],[.17,3.11],[.16,3.25]],9,frost);
      m.rod(niche(.68*k,3.13,-.19),niche(0,4.18,-.16),.107,frost,8);
    }
    stone.box(niche,0,-.16,-.15,1.67,.18,.94,trim);
    const figure=offset(niche,0,.04,-.36);
    const sandstone=0xbcb29e;
    stone.lathe(figure,[[.42,0],[.42,.15],[.35,.23],[.305,.79],[.234,1.44],[.341,1.97],[.292,2.12],[.168,2.21],[0,2.25]],16,sandstone);
    for(let i=0;i<15;i++){
      const a=i*tau/15,r=.32+.04*sin(i*1.4);
      m.rod(figure(r*sin(a),.17,r*cos(a)),figure(.219*sin(a+.34),1.44,.219*cos(a+.34)),.068,ash,6,.046);
    }
    m.lathe(offset(figure,0,0,-.047),[[.181,2.02],[.245,2.25],[.218,2.47],[.132,2.59],[0,2.64]],16,ash);
    m.lathe(offset(figure,0,0,-.218),[[.045,2.121],[.108,2.203],[.142,2.307],[.14,2.403],[.093,2.49]],16,0xab9e83);
    m.rod(figure(0,2.364,-.346),figure(0,2.273,-.393),.023,sandstone,7,.026);
    m.rod(figure(-.044,2.227,-.343),figure(.044,2.227,-.343),.011,ash,6);
    for(const k of [-1,1]){
      m.rod(figure(k*.02,2.366,-.354),figure(k*.106,2.373,-.321),.018,frost,6,.012);
      m.rod(figure(k*.032,2.326,-.354),figure(k*.092,2.331,-.333),.008,0x584f42,5);
      m.rod(figure(0,2.612,-.151),figure(k*.196,2.41,-.25),.067,frost,7);
      m.rod(figure(k*.196,2.41,-.25),figure(k*.212,2.03,-.169),.064,ash,7,.094);
      m.rod(figure(k*.25,1.96),figure(k*.36,1.569,-.09),.137,ash,8,.191);
      stone.rod(figure(k*.36,1.569,-.09),figure(k*.159+.07,1.792,-.42),.181,sandstone,8,.089);
      m.rod(figure(k*.159+.07,1.792,-.42),figure(k*.077+.063,1.816,-.456),.08,frost,8,.061);
    }
    m.rod(figure(.224,.12,-.447),figure(.224,2.39,-.447),.041,ash,9);
    finialStone(m,offset(figure,.224,2.37,-.447),frost);
    for(let i=0;i<20;i++){
      const x=range(4.06,6.6),y=range(2.3,6.2),z=range(-1.66,-1.19);
      ivy(m,leaf,p(s*x,y,z),range(.46,3.9));
    }
  }
  for(let i=0;i<24;i++) {
    const a=range(.3,1.36);
    ivy(m,leaf,p(-4.46*sin(a),3.69+3.38*cos(a),-1.25),range(.38,1.46));
  }
}

function finialStone(m,p,c){
  m.lathe(p,[[.054,0],[.093,.081],[.074,.147],[.022,.21],[0,.248]],9,c);
}

function ivy(m,leaf,[x,y,d],len) {
  let a=[x,y,d];
  const n=Math.ceil(len/.17);
  for(let j=1;j<=n;j++){
    const b=[x+.14*sin(y+j*.4),y-len*j/n,d-.048*sin(j*.64)];
    m.rod(a,b,.013,0x49422a,3);
    const s=j%2?1:-1,w=range(.045,.127),[u,v,k]=b;
    const c=shade(rand()<.28?0x9ca03c:0x587324,range(.82,1.59));
    const curl=sin(u*31+v*12),rib=[u+s*.79*w,v-.32*w,k-.085];
    const edge=[[0,0],[.27,.35],[.62,.26],[1.14,.54],[1.09,.12],[1.5,-.08],[1.31,-.33],
      [1.47,-1.17],[.79,-.68],[.29,-.94],[.34,-.51],[-.12,-.36]].map(([dx,dy])=>
      [u+s*w*(dx+dy*curl*.39),v+w*(dy+dx*curl*.43),k-.03-w*(.21*dx+dy*.36)]);
    for(let l=0;l<edge.length;l++)leaf.face([rib,edge[l],edge[(l+1)%edge.length]],c);
    a=b;
  }
}

function grassPatch(b,x,y,d,size) {
  const palette=rand()<.17?0xc29849:rand()<.54?0x7f832a:0x596724;
  for(let k=0;k<11;k++){
    const a=rand()*tau,u=cos(a),v=sin(a),r=range(.01,.147)*size;
    const h=range(.17,.51)*size,w=range(.012,.037)*size,c=range(.07,.33)*size;
    const base=[x+u*r,y-.032,d+v*r],left=[x+u*r-v*w,y-.03,d+v*r+u*w];
    const mid=[base[0]+u*c*.32,y+h*.67,base[2]+v*c*.32];
    const next=[mid[0]-v*w*.81,mid[1],mid[2]+u*w*.81];
    const tip=[base[0]+u*c,y+h,base[2]+v*c];
    const shade0=shade(palette,.37),shade1=shade(palette,range(.91,1.68)),shade2=shade(0xe2c76c,range(.62,1.11));
    b.face([base,left,next,mid],palette,[shade0,shade0,shade1,shade1]);
    b.face([mid,next,tip],palette,[shade1,shade1,shade2]);
  }
}
function flowers(b,x,y,d){
  for(let k=0;k<4;k++){
    const u=range(-.13,.13),v=range(-.11,.11),h=range(.18,.46),r=range(.033,.057);
    const c=[x+u,y+h,d+v];
    b.rod([x,y,d],c,.005,0x546928,3);
    const tone=rand()<.13?0xf4c149:0xfff4ce;
    for(let j=0;j<7;j++){
      const a=tau*j/7;
      b.face([c,[c[0]+r*cos(a),c[1]+.014+.46*r*sin(a),c[2]+r*sin(a)],
        [c[0]+r*cos(a+.72),c[1]+.017+.46*r*sin(a+.72),c[2]+r*sin(a+.72)]],tone);
    }
    b.rod(c,[c[0],c[1]+.027,c[2]],r*.41,0xffae17,5,.003);
  }
}

function wayLight(m,p) {
  const iron=0x49443c;
  m.lathe(p,[[.158,0],[.17,.06],[.12,.09],[.128,.13],[.073,.21],[.047,.49],[.074,.56],
    [.076,.59,gold],[.052,.63],[.052,.76],[.141,.85],[.144,.9]],10,iron);
  m.lathe(p,[[.116,.9],[.152,1.23]],8,0xffb753);
  m.lathe(p,[[.186,1.22],[.19,1.27],[.08,1.37],[.05,1.42],[.064,1.45,gold],[.009,1.55]],8,iron);
  for(let i=0;i<8;i++){
    const a=i*tau/8;
    m.rod(p(.116*sin(a),.9,.116*cos(a)),p(.155*sin(a),1.23,.155*cos(a)),.012,iron,4);
  }
}

function fern(leaf,x,y,d,scale){
  // Keep the small understory below the scanned fronds.
  scale*=.51;
  for(let j=0;j<10;j++){
    const az=tau*(j+range(-.4,.4))/10,u=cos(az),v=sin(az);
    const len=range(.45,1.03)*scale,h=range(.36,.87)*scale;
    const frond=(t,w=0)=>[x+u*t*len-w*v,y+h*(1.64*t-1.21*t*t)-Math.abs(w)*.4,d+v*t*len+w*u];
    const col=shade(j%3===0?0x788035:0x4c592e,range(.68,1.42));
    for(let k=0;k<14;k++){
      const t=k/14;
      leaf.quad(frond(t,-.008),frond(t,.008),frond(t+.072,.006),frond(t+.072,-.006),col);
      if(!k)continue;
      for(const s of [-1,1]){
        const w=s*scale*(.024+.09*sin(t*3.2));
        leaf.face([frond(t),frond(t+.06),frond(t+.128,w),frond(t+.065,w*.83)],col);
      }
    }
  }
}

function coping(stone,p,h){
  // The chipped edge and the crown share a water-shedding slope.
  const ring=[[-.31,-.46],[-.23,-.49],[.28,-.49],[.34,-.39],[.34,.41],[.22,.49],[-.28,.49],[-.34,.37]];
  const row=(scale,height)=>ring.map(([x,z])=>p(x*scale,height-z*.15-.022*abs(x)+.014*sin(78*x+13*h+z*19),z));
  const bottom=row(1,h-.076),lip=row(1,h+.112),top=row(.89,h+.161);
  const tone=shade(0xb9ac92,.78+.22*noise(h*69,2));
  stone.face(top,tone);
  for(let j=0;j<ring.length;j++){
    const k=(j+1)%ring.length;
    stone.quad(bottom[j],bottom[k],lip[k],lip[j],tone);
    stone.quad(lip[j],lip[k],top[k],top[j],tone);
  }
}

export function trail(scene,mats,foreground,skyMap){
  const stone=new Batch(1.53),detail=new Batch(),rock=new Batch(2.8),tufts=new Batch(),bank=new Batch(3.1);
  ruin(stone,detail,tufts);
  const pt=(d,x,y=0)=>[center(d)+x,level(d)+y,d];
  pave(scene,foreground,center,level,skyMap);
  for(const s of [-1,1]){
    for(let i=-16;i<50;i++){
      const edge=d=>s*(s>0||d>=16?edgeWidth(d):5.2+.45*sin(d*.4));
      bank.quad(pt(i,s*1.99,-.13),pt(i,edge(i),.115),pt(i+1,edge(i+1),.115),pt(i+1,s*1.99,-.13),0x75693b);
      bank.quad(pt(i,edge(i),.115),pt(i+1,edge(i+1),.115),pt(i+1,edge(i+1),-5),pt(i,edge(i),-5),0x756c59);
      if(i<32&&i%3===0)rockMass(rock,center(i)+s*4.54,level(i)+range(-1.58,-.84),i,2.28,4.8,14,0x7d7563);
      if(s===-1&&i<12&&i%2===0){
        rockMass(rock,center(i)-7.21,level(i)+range(.76,2.12),i,3.08,3.82,8,0x857b66);
      }
      const ld=i+.5,ang=Math.atan2(center(i)-center(i+1),1);
      const margin=edgeWidth(ld);
      const slope=center(i+1)-center(i)+s*(edgeWidth(i+1)-edgeWidth(i));
      const rot=s>0?Math.atan(-slope):ang;
      const section=frame(center(ld)+s*margin,level(ld),ld,rot);
      const p=(x,y,z=0)=>section(x,y,z/Math.cos(rot));
      if((s===1&&i>=-8||i>=16)&&i<46){
        const h=(i>14?.81:.51)+range(-.056,.043);
        for(let j=0;j<3;j++){
          const x=range(-.025,.025);
          stone.box(p,x,h-.33*(j+1),0,.55,.32,1.043,shade(0x958770,range(.72,1.05)));
        }
        coping(stone,p,h);
        if(i%8===0 && i!==0) {
          stone.box(p,0,0,0,.77,h+.39,.74,trim);
          stone.box(p,0,h+.39,0,.87,.14,.85,0xd0ba97);
          if(i>10)wayLight(detail,offset(p,0,h+.53));
        }
      }
      for(let j=0;j<37;j++){
        const d=range(i,i+1),u=range(1.66,s>0?edgeWidth(d)+.46:3.74);
        const x=center(d)+s*u, y=level(d)+(u>3?.046:0);
        if(j<4&&u>2.18)rockMass(rock,x,y+.03,d,range(.028,.164),range(.027,.15),.11,shade(0x978b75,range(.7,1.32)),5);
        if(i>39||rand()<.16)continue;
        const size=(u<2.02?.46:1)*range(.44,1.57)*(i<12?.67:1);
        grassPatch(tufts,x,y,d,size);
        if(rand()<.062)flowers(tufts,x,y,d);
      }
    }
  }
  for(let d=-14;d<50;d+=2.95) {
    const p=frame(center(d),level(d),d);
    stone.box(p,0,-8.8,0,5.93,8.29,3.1,0x83775b);
    if(d>18)rockMass(rock,center(d),level(d)-3.15,d,3.94,4.12,63,0x786f5a);
  }
  // Broken outcrop at the back of the pass.
  for(let i=-3;i<=3;i++)rockMass(rock,i*2.5,range(4,9),-18,3.7,4.2,20,0x7f7460);
  // Vegetation colonises breaks in the masonry and pockets of the talus.
  for(let i=0;i<34;i++){
    const d=range(-5,13),u=range(2.21,3.51);
    fern(tufts,center(d)-u,level(d)+.01,d,range(.48,1.28));
  }
  for(let i=0;i<72;i++){
    const d=range(-5,15),x=center(d)-range(4.15,5.6),r=range(.18,1.05);
    rockMass(rock,x,level(d)+r*range(.21,.88),d,r,r*1.21,r*2.3,0x736c58,9);
  }
  for(let i=0;i<30;i++){
    const a=range(.025,1.49),x=.69-4.36*sin(a),y=3.63+3.55*cos(a);
    ivy(detail,tufts,[x,y,-1.37],range(.25,1.05));
  }
  for(let i=0;i<25;i++){
    const d=range(-6,15),x=center(d)+edgeWidth(d);
    for(let j=0;j<4;j++)ivy(detail,tufts,[x-.34,level(d)+.61,d+range(-.14,.14)],range(.23,.74));
  }
  for(let i=0;i<89;i++){
    const d=range(-5,7.5),z=range(-1.5,-.76);
    if(i<55)ivy(detail,tufts,[range(-3.66,-3.3),range(2.6,5.4),z],range(.55,3.15));
    else ivy(detail,tufts,[range(-1.14,.63),range(6.84,7.19),z],range(.25,1.21));
    if(i<35){
      const x=center(d)+range(2.19,edgeWidth(d)-.27);
      fern(tufts,x,level(d)+.022,d,range(.34,.64));
    }
  }
  for(let i=0;i<23;i++){
    const a=i/22;
    ivy(detail,tufts,[-3.41+.22*sin(i),5.41+.24*sin(a*3),-.88+1.47*a],range(.36,1.47));
    fern(tufts,-2.88+range(-.18,.14),.18+range(.1,.24),range(-2.62,-.95),range(.68,1.35));
  }
  stone.mesh(mats.wall,scene).name='parapets';
  detail.mesh(mats.plain,scene).name='lamps';
  rock.mesh(mats.cliff,scene).name='outcrop';
  bank.mesh(mats.cliff,scene).name='verge';
  const herb=mats.plain.clone();
  const time={value:0};
  verge(scene,foreground,center,level,time);
  herb.onBeforeCompile=shader=>{
    mats.plain.onBeforeCompile(shader);
    shader.uniforms.windTime=time;
    shader.vertexShader='uniform float windTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float height=clamp(position.y-position.z*.169+.17*sin(position.z*.19),0.,.5);
      transformed.x+=height*height*.34*sin(position.x*1.1+position.z*1.7+windTime*2.);
    `);
  };
  herb.customProgramCacheKey=()=>'wind';
  tufts.mesh(herb,scene,false);
  return t=>{time.value=t};
}
