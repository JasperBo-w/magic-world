import * as T from 'three';
import {Batch,frame,offset,shade,tau} from '../pass/masonry.js';
import {inn,stable,soil,obstacle,perch,center,yardWear} from './land.js';
import {joinery,timberMaterial,barrel,wagon} from './farm.js';
import {workshop} from './craft.js';
import {messenger} from './messenger.js';

const {cos,sin,PI}=Math;
const dark=0x40291f,oak=0x744729,honey=0x956237,iron=0x343535,bronze=0xbc873d;
const lime=0xe6cda7,stone=0xb7a486,cream=0xf2d99c,blue=0x1c4755;
const stationColors=[0x2f565f,0x385962,0x3c6068,0x35505d,0x3a5960,0x48686f];

// All joints are expressed in the house frame, including the open stable bays.
export function waypost(scene,mats,light,time){
  const yard=new T.Group();yard.name='Highroad post';scene.add(yard);
  const wood=joinery(),wall=new Batch(3.35),plaster=new Batch(2.2),tile=new Batch(1.6);
  const metal=new Batch(.9),glow=new Batch(),cloth=new Batch(),leaf=new Batch();
  const craft=workshop(wood);
  let seed=916511;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const tint=(c,amount=.3)=>shade(c,1+amount*(rand()-.5));
  const block=(p,u,d,w,l,top,a=0)=>{
    const [x,y,z]=p(u,0,d);obstacle(x,z,w,l,a,y+top);
  };
  function lamp(p){
    metal.rod(p(0,0,0),p(0,-.26,0),.014,iron,6);
    metal.lathe(p,[[0,-.13],[.19,-.275],[.164,-.306]],6,bronze);
    glow.lathe(p,[[.14,-.29],[.105,-.605]],6,0xffbd5e);
    for(let j=0;j<6;j++){
      const a=j*tau/6;
      metal.rod(p(.144*sin(a),-.286,.144*cos(a)),p(.107*sin(a),-.61,.107*cos(a)),.014,iron);
    }
    metal.lathe(p,[[.137,-.6],[.14,-.64],[.057,-.695],[0,-.737]],6,bronze);
  }
  function crest(m,p,k){
    const q=(x,y,lift=0)=>p(x*k,y*k,lift);
    for(let i=0;i<32;i++){
      const a=tau*i/32,b=tau*(i+1)/32;
      m.quad(q(.74*sin(a),.74*cos(a)),q(.74*sin(b),.74*cos(b)),q(.69*sin(b),.69*cos(b)),q(.69*sin(a),.69*cos(a)),cream);
    }
    for(let i=0;i<8;i++){
      const a=i*PI/4,r=i%2?.57:1;
      const at=(u,h)=>q(u*cos(a)+h*sin(a),h*cos(a)-u*sin(a),.008);
      m.face([at(-.126,.178),at(0,r),at(0,.25)],0xfbd691);
      m.face([at(.126,.178),at(0,r),at(0,.25)],0xc7964f);
    }
  }
  // A weighted, forked silk standard. Its hem and embroidered star share the
  // same world-space displacement, so the design follows the fabric in wind.
  function standard(p,width,height){
    const h=width*.5;
    metal.rod(p(-h-.16,0,0),p(h+.16,0,0),.036,bronze,8);
    const silk=(u,v,z=0)=>p(u*h,-v*height-.26*Math.abs(u)*v**5,z+.067*sin(u*6+.82*v)+.098*v*v);
    for(let j=0;j<20;j++)for(let i=0;i<16;i++){
      const u=i/8-1,v=j/20,w=u+.125,t=v+.05;
      const border=j===18||j===1||i===1||i===14;
      cloth.quad(silk(u,v),silk(w,v),silk(w,t),silk(u,t),border?0xd8a864:shade(0x732342,.89+.15*sin(i*.67)));
    }
    for(const s of [-1,1])for(let i=0;i<3;i++)
      metal.rod(p(s*(h-.09)+i*.025,.033,-.027),p(s*(h-.09)+i*.025,-.088,-.027),.019,bronze);
    for(const s of [-1,1])crest(cloth,(x,y,lift)=>silk(x/h,.42-y/height,s*(.044+lift)),width*.344);
  }
  // Staggered slate courses with a shadow lip, ridge caps and exposed rafters.
  function roof(p,length,half,ridge,rise,red=false){
    const rows=Math.ceil(Math.hypot(half,rise)/.337),n=Math.ceil(length/.317);
    for(const s of [-1,1]){
      const q=(x,v,h=0)=>p(x,ridge-v*rise+h,s*v*half);
      const edge=length/2;
      wood.quad(q(-edge,0),q(edge,0),q(edge,1),q(-edge,1),dark);
      for(let i=0;i<=Math.ceil(length/.66);i++){
        const x=length*(i/Math.ceil(length/.66)-.5);
        wood.rod(q(x,0,-.12),q(x,1,-.09),.099,oak,4);
      }
      for(let j=0;j<rows;j++)for(let i=0;i<=n;i++){
        const u=(i-(j%2)*.5)*length/n-edge;
        const a=Math.max(-edge,u),b=Math.min(edge,u+length/n-.004);
        if(b<=a)continue;
        const v=j/rows,t=(j+1)/rows,h=.078+.024*rand();
        const col=red?tint(0x945038,.48):tint(stationColors[Math.floor(rand()*stationColors.length)],.29);
        const A=q(a,t,h),B=q(b,t,h);
        tile.quad(q(a,v,.024),q(b,v,.024),B,A,col);
        tile.quad(A,B,q(b,t,.004),q(a,t,.004),col.clone().multiplyScalar(.48));
      }
      for(const i of [-1,1])wood.rod(q(i*edge,0,.08),q(i*edge,1,.033),.115,oak,6);
      wood.rod(q(-edge,1,-.08),q(edge,1,-.08),.124,dark,6);
    }
    for(let i=0;i<n;i++)tile.rod(p(length*(i/n-.5),ridge+.085),p(length*((i+1)/n-.5),ridge+.085),.126,
      tint(red?0xb36a49:0x467879),9,.105);
  }
  function chimney(p){
    wall.box(p,0,0,0,.88,3.39,.86,stone);
    for(let j=0;j<3;j++)wall.box(p,0,3.08+j*.14,0,[1.06,.98,1.19][j],.12,[1.04,.95,1.14][j],j===1?0x91765a:lime);
    for(const u of [-.224,.224])tile.lathe(offset(p,u,3.47),[[.173,0],[.145,.41],[.194,.44],[.194,.52],[.117,.54],[.117,.32]],9,0x8b452e);
  }
  function planter(p,n=74){
    // Seat the boards inside the two rails. Only the lower rail has an
    // exposed underside, even when looking straight up from the courtyard.
    wood.box(p,0,.029,0,1.46,.195,.4,honey);
    for(const h of [0,.207])wood.box(p,0,h,0,1.51,.047,.44,dark);
    for(let j=0;j<n;j++){
      const u=(rand()-.5)*1.42,h=.29+.36*rand(),v=rand()*.49-.32;
      const tip=p(u,h,v),root=p(u*.87,.24,.026);
      leaf.face([root,p(u-.064,h*.78,v),tip,p(u+.053,h*.81,v+.069)],tint(0x577735,.85));
      if(j%3===0)leaf.lathe(offset(p,u,h,v),[[.013,-.047],[.052,0],[.029,.034],[0,.027]],6,j%2?0xad3746:0xf4ad72);
    }
  }
  function house(){
    const {x,d,a,w,l}=inn,y=soil(x,d)-.06,p=frame(x,y,d,a);
    block(p,0,0,w+.24,l+.26,7,a);
    wall.box(p,0,-1.41,0,w,4.51,l,stone);
    plaster.box(p,0,3.06,0,w+.26,2.94,l+.26,lime);
    for(const s of [-1,1]){
      const front=(u,h,z=0)=>p(s*u,h,s*(z-l*.5));
      const gable=(u,h,z=0)=>p(s*(w*.5-z),h,s*u);
      for(const [f,W] of [[front,w],[gable,l]]){
        // Front beams run through the corners. Shorter side rails meet the
        // inside of those beams, with recessed shoulders at the joint.
        const side=f===gable,seat=side?.009:0;
        const rail=(h,z,height,depth,color)=>{
          const span=side?W+2*z+depth+.024:W-2*z+depth+.028;
          wood.box(f,0,h+seat,z,span,height-2*seat,depth,color);
        };
        for(const h of [.52,2.76,3.04,3.87,5.56,5.88])rail(h,-.103,.159,.21,dark);
        rail(3.043,-.252,.111,.498,dark);
        rail(3.148,-.192,.073,.511,honey);
        const bays=f===front?5:3;
        for(let i=0;i<=bays;i++){
          const u=W*(i/bays-.5);
          wood.box(f,u,2.91+seat,-.156,.167,3.04-2*seat,.201,oak);
          wood.box(f,u,-.62+seat,-.043,.195,3.48-2*seat,.16,dark);
          // The knee braces bear on the projecting floor, not empty air.
          wood.rod(f(u,2.33,-.108),f(u,2.984,-.412),.092,oak,4);
          wood.box(f,u,2.926+seat,-.219,.186,.177-2*seat,.548,oak);
          if(!i)continue;
          const mid=u-W/bays/2;
          for(const sign of [-1,1]){
            wood.rod(f(mid,3.9,-.193),f(mid+sign*.92,3.18,-.193),.077,oak,4);
            wood.rod(f(mid+sign*.76,5.62,-.189),f(mid+sign*.98,5.05,-.189),.091,oak,4);
          }
          craft.window(offset(f,mid,4.161,-.21),blue,false);
          if(s===1&&f===front&&i===3)continue;
          craft.window(offset(f,mid,1.01,-.11),blue,true,.381);
          if(s===1&&(f===front?i===2||i===4:i%2))planter(offset(f,mid,3.874,-.43));
        }
        for(const end of [-1,1])for(let i=0;i<11;i++){
          // One quoin wraps each corner. Keep both original tint draws so
          // later roof tiles and plants retain their positions.
          const color=tint(0xb29a72);
          if(side)continue;
          const width=i%2?.553:.438,depth=i%2?.438:.553;
          wall.box(f,end*(W/2+.14-width/2),-.51+i*.294,depth/2-.14,width,.281,depth,color);
        }
      }
      for(const [f,u] of [[front,-4.97],[gable,2.836]]){
        craft.ivy(f,u,5.634,2.571,1.119,-.283);
        craft.ivy(f,u*.948,3.064,2.994,.972,-.398);
      }
      const top=offset(gable,0,0,-.128);
      plaster.solid(top,[[-3.33,5.93],[3.33,5.93],[0,9.34]],.05,0xe5c18b);
      wood.box(top,0,6.32,-.082,5.77,.152,.15,dark);
      for(let j=-3;j<=3;j++)wood.box(top,j*.78,5.975,-.04,.116,3.345-.8*Math.abs(j),.17,oak);
      for(const sign of [-1,1])wood.rod(top(0,6.44,-.09),top(sign*1.47,7.76,-.09),.106,dark,4);
      craft.window(offset(top,0,6.63,-.139),blue,false);
    }
    roof(p,w+1.26,3.99,9.61,3.98);
    for(const s of [-1,1]){
      craft.dormer(offset(p,s*3.619,6.29,-3.459),blue,0x395963,1.068);
      craft.dormer((x,h,v=0)=>p(s*2.415-x,6.21+h,3.562-v),blue,0x415c64,1.198);
    }
    chimney(offset(p,-3.51,6.94,.83));
    chimney(offset(p,4.07,6.5,1.52));
    // A narrow timber gallery on the valley side, below the rear dormers.
    const gallery=(x,y,z=0)=>p(-x,y,3.2-z);
    for(let i=0;i<7;i++)wood.box(gallery,0,3.739,-.276-i*.149,6.701,.091,.143,shade(oak,.85+.15*sin(i)));
    wood.box(gallery,0,3.597,-1.191,6.863,.218,.163,dark);
    for(let i=-3;i<=3;i++){
      const x=i*1.083;
      wood.rod(gallery(x,2.663,-.173),gallery(x,3.694,-1.141),.123,oak,5);
      wood.box(gallery,x,3.722,-1.172,.139,1.174,.145,oak);
      metal.lathe(offset(gallery,x,4.827,-1.172),[[.119,0],[.107,.096],[0,.168]],6,bronze);
      if(i<3)for(const s of [-1,1])wood.rod(gallery(x+.535+s*.435,3.965,-1.169),gallery(x+.535-s*.435,4.713,-1.169),.047,oak,5);
      if(i%2===0)craft.ivy(gallery,x,4.782,1.57,.831,-1.27);
    }
    for(const y of [3.905,4.72]){
      wood.box(gallery,0,y,-1.178,6.82,.097,.141,oak);
      for(const s of [-1,1])wood.box(gallery,3.247*s,y+.008,-.576,.119,.081,1.11,oak);
    }
    // A projecting cross-gable and a sheltered, but solid, front door.
    const porch=offset(p,0,0,-3.2);
    craft.entrance(offset(porch,0,.23,-.146),1.6,true);
    for(let i=0;i<3;i++){
      wall.box(porch,0,-.57+i*.02,-.58-i*.25,2.36+i*.24,.81-.128*i,.64,tint(stone));
    }
    block(p,0,-3.84,2.73,1.25,.45,a);
    const cross=(u,h,v=0)=>porch(v,h,u+1.14);
    plaster.solid(porch,[[-1.61,5.9],[1.61,5.9],[0,8.42]],1.48,lime,.29);
    roof(cross,3.86,1.87,8.62,2.84);
    for(const s of [-1,1]){
      wood.rod(porch(0,8.42,-.508),porch(1.69*s,5.81,-.508),.123,dark,4);
      wood.box(porch,1.37*s,-.36,-1.207,.19,3.46,.19,oak);
      wood.rod(porch(1.37*s,2.17,-1.21),porch(.63*s,2.96,-1.21),.096,dark,4);
      block(p,1.37*s,-4.407,.23,.22,3.05,a);
      wall.box(porch,1.37*s,-.62,-1.21,.335,1.16,.336,stone);
      lamp(offset(porch,s*1.07,2.91,-.68));
    }
    wood.box(porch,0,2.95,-.83,3.58,.164,1.91,oak);
    for(let j=0;j<6;j++)tile.box(porch,0,3.067+j*.102,-1.62+j*.27,3.61-j*.016,.123,.36,tint(0x31505a));
    for(const s of [-1,1]){
      const at=offset(porch,1.37*s,0,-1.207);
      for(const y of [.487,.563,2.664,2.823]){
        wood.box(at,0,y,0,.294,.074,.293,honey);
        metal.box(at,0,y+.078,0,.252,.039,.252,bronze);
      }
      for(let i=0;i<5;i++){
        const y=.692+i*.371;
        wood.box(at,0,y,0,.211,.293,.218,oak);
        metal.solid(at,[[-.063,y+.154],[0,y+.059],[.063,y+.154],[0,y+.25]],.019,bronze,-.116);
      }
      wood.rod(porch(1.39*s,2.915,-1.594),porch(1.39*s,2.16,-1.275),.078,dark,5);
      craft.ivy(porch,1.539*s,3.178,.673,.492,-1.841);
    }
    wood.box(porch,0,2.913,-1.771,3.689,.186,.151,dark);
    metal.box(porch,0,3.048,-1.853,3.725,.042,.037,bronze);
    for(let i=-7;i<=7;i++){
      const tip=offset(porch,i*.228,2.935,-1.749);
      wood.solid(tip,[[-.109,0],[0,-.117],[.109,0]],.126,oak);
      craft.rivet(tip,0,.061,-.101,.026);
    }
    for(const h of [.73,2.069]){
      const y=h+.23;
      for(const s of [-1,1])craft.rivet(porch,.874*s,y,-.38,.035);
    }
    metal.rod(porch(0,6.99,-.461),porch(0,6.99,-.573),.71,blue,32);
    wood.lathe((u,h,v)=>porch(u,6.99+v,-.57-h),[[.715,0],[.684,.029],[0,.03]],32,blue);
    crest(metal,(x,y,lift)=>porch(x,6.99+y,-.616-lift),.573);
    for(const u of [-4.21,4.21]){
      wood.rod(porch(u,5.67,0),porch(u,5.67,-.735),.083,dark,6);
      standard(offset(porch,u,5.62,-.695),.964,2.47);
    }
    // Projecting bird sign visible on approach from the valley.
    const sign=(u,h,v=0)=>porch(-3.08+v,3.51+h,-1.05+u);
    wood.rod(sign(-1.03,0),sign(.91,0),.079,dark,6);
    wood.rod(sign(.8,-.73),sign(.08,0),.065,oak,5);
    for(const u of [-.512,.512])metal.rod(sign(u,0),sign(u,-.371),.018,iron);
    wood.solid(sign,[[-.715,-.39],[.715,-.39],[.714,-1.07],[0,-1.29],[-.714,-1.07]],.123,blue);
    for(const s of [-1,1]){
      const side=(u,h)=>sign(u,h,s*.066);
      for(const k of [-1,1]){
        metal.rod(side(k*.702,-.4),side(k*.702,-1.08),.025,bronze);
        metal.rod(side(k*.702,-1.08),side(0,-1.29),.025,bronze);
        metal.face([side(0,-.99),side(.12*k,-.705),side(.574*k,-.594),side(.339*k,-.838)],cream);
      }
      metal.rod(side(-.7,-.393),side(.7,-.393),.024,bronze);
      crest(metal,(u,h,lift)=>sign(u,h-.892,s*(.079+lift)),.186);
    }
  }
  function stalls(){
    const {x,d,w,l,a}=stable,p=frame(x,soil(x,d),d,a);
    block(p,0,0,w+.18,l+.08,4.66,a);
    wall.box(p,0,-1.3,0,w,1.63,l,stone);
    for(const s of [-1,1]){
      const side=(u,h,v=0)=>p(s*(w/2-v),h,s*u);
      for(let j=0;j<22;j++)wood.box(side,(j-10.5)*.226,.31,0,.218,2.81,.144,tint(honey,.56));
      wood.solid(side,[[-2.55,3.04],[2.55,3.04],[0,5.16]],.171,oak);
      wood.rod(side(-2.4,.37,-.09),side(2.4,3.03,-.09),.126,dark,4);
      for(const h of [.42,2.86])wood.box(side,0,h,-.111,l+.11,.174,.149,dark);
      wood.box(side,0,.293,-.11,.184,4.737,.162,dark);
      // Framed hayloft vents, with a projecting hoist on the log-yard side.
      wood.box(side,0,3.129,-.182,1.41,.993,.086,0x241b16);
      for(const k of [-1,1]){
        wood.box(side,k*.74,3.105,-.205,.133,1.036,.129,dark);
        wood.rod(side(k*.913,3.074,-.16),side(k*1.481,3.655,-.16),.075,oak,4);
      }
      for(let i=0;i<6;i++)wood.box(side,0,3.176+i*.151,-.25,1.302,.099,.157,honey);
      for(const h of [3.055,4.081])wood.box(side,0,h,-.234,1.709,.118,.277,dark);
      for(const k of [-1,1])wood.rod(side(0,5.14,-.151),side(k*2.573,3.006,-.151),.116,dark,5);
      craft.ivy(side,1.86,2.951,2.264,.889,-.227);
      if(s>0){
        wood.rod(side(0,4.521,.12),side(0,4.521,-1.29),.086,oak,6);
        wood.rod(side(0,4.14,-.136),side(0,4.513,-.936),.073,dark,5);
        craft.ring(side,0,4.391,-1.14,.121,.029,bronze);
        for(const x of [-.103,.103])wood.rod(side(x,4.37,-1.14),side(x,2.294,-1.14),.014,0xaf8a53,5);
        craft.ring(side,0,2.284,-1.14,.112,.021,iron);
      }
    }
    for(let j=0;j<42;j++)wood.box(p,(j-20.5)*.214,.23,l/2,.209,3.22,.12,tint(0x5a3d29));
    roof(p,9.86,3.26,5.32,2.56,true);
    for(const s of [-1,1]){
      // Two ridge vents draw air through the three bays.
      const c=offset(p,s*2.848,5.05);
      wood.box(c,0,0,0,1.003,.95,.852,dark);
      for(const k of [-1,1]){
        wood.box(c,k*.521,.026,0,.122,1.033,.995,oak);
        for(let j=0;j<4;j++)wood.box(c,0,.371+j*.144,k*.441,.958,.087,.127,honey);
        tile.quad(c(-.737,1.01,k*.655),c(.737,1.01,k*.655),c(.737,1.532),c(-.737,1.532),0x814533);
        wood.rod(c(-.75,1.001,k*.65),c(.75,1.001,k*.65),.078,dark,5);
        wood.solid(offset(c,k*.615,0),[[-.119,.944],[.119,.944],[0,1.51]],.168,oak);
        const cap=(x,h,z=0)=>c(k*(.617+z),h,x);
        wood.solid(cap,[[-.621,1.005],[.621,1.005],[0,1.52]],.102,oak);
      }
      tile.rod(c(-.779,1.56),c(.779,1.56),.089,0xb5653f,8);
    }
    for(let i=0;i<=3;i++){
      const x=i*3-4.5;
      wood.box(p,x,.247,0,.131,2.85,l-.084,dark);
      wood.box(p,x,-.44,-2.54,.219,3.54,.242,oak);
      for(const s of [-1,1])if(i+(s>0?1:0)>0&&i+(s>0?1:0)<4)
        wood.rod(p(x,2.02,-2.56),p(x+s*.913,2.87,-2.56),.118,oak,4);
      if(i===3)break;
      const front=offset(p,x+1.5,.04,-2.53);
      for(let j=0;j<15;j++)wood.box(front,(j-7)*.184,-.45,0,.176,1.76,.143,tint(honey,.53));
      for(const h of [.22,1.18])wood.box(front,0,h,-.089,2.81,.139,.157,dark);
      wood.rod(front(-1.32,.23,-.13),front(1.32,1.29,-.13),.09,oak,4);
      for(const v of [.27,1.19])metal.box(front,-1.097,v,-.18,.61,.086,.043,iron);
      wood.box(front,0,2.78,0,3,.235,.296,oak);
      // Leave a real recess behind each half door. The old slats filled
      // the opening visually and protruded into the roof.
      for(let k=-2;k<=2;k++)wood.box(front,k*.51,1.33,3.94,.144,2.293,.14,tint(0x332820));
      wood.box(front,0,1.279,4.86,2.92,2.039,.084,0x312417);
      wood.box(front,0,1.285,-.034,2.78,.085,.22,0x502e1e);
      for(const s of [-1,1]){
        wood.box(front,s*1.384,1.31,-.101,.113,1.473,.155,dark);
        wood.rod(front(s*1.344,1.969,-.14),front(s*.656,2.77,-.14),.087,dark,5);
        metal.box(front,s*.576,.83,-.536,.066,.307,.038,iron);
        for(const h of [.896,1.077])craft.rivet(front,s*.576,h,-.56,.017);
      }
      const plaque=offset(front,0,2.621,-.26);
      wood.solid(plaque,[[-.353,.194],[.353,.194],[.284,-.104],[0,-.203],[-.284,-.104]],.135,0x2b4650);
      for(const s of [-1,1])craft.rivet(plaque,s*.258,.081,-.071,.021);
      const hook=offset(front,1.032,1.217,-.269);
      metal.rod(hook(0,0,.157),hook(0,0,-.063),.031,iron,7);
      craft.ring(hook,0,-.092,-.04,.108,.018,bronze);
      for(let j=0;j<(i===1?4:2);j++){
        const pt=t=>hook(.14*cos(t+j*.024),-.349-.026*j+.318*sin(t),-.062-.027*j);
        for(let n=0;n<17;n++)wood.rod(pt(n*tau/17),pt((n+1)*tau/17),.018,0xa77a47,5);
      }
      // Mangers, cut hay and a curved iron shoe above each stall.
      wood.box(front,0,.87,-.29,1.34,.237,.456,oak);
      block(p,x+1.5,-2.78,1.38,.493,1.29,a);
      for(let j=0;j<163;j++){
        const u=rand()*1.25-.625,v=-.443+rand()*.324;
        leaf.face([front(u,1.085,v),front(u+.03,1.085,v),front(u+rand()*.32-.16,1.103+rand()*.185,v-.129)],tint(0xd1a34e,.52));
      }
      const shoe=t=>front(.129*cos(t),2.688-.161*sin(t),-.35);
      for(let j=-2;j<14;j++)metal.rod(shoe(j*PI/12),shoe((j+1)*PI/12),.03,bronze,5);
    }
    for(const s of [-1,1]){
      const q=offset(p,s*1.5,0,-2.628);
      wood.rod(q(0,2.79),q(0,2.79,-.648),.055,dark,6);
      lamp(offset(q,0,2.792,-.582));
      for(const h of [.51,1.564,1.81]){
        metal.box(q,0,h,.09,.256,.093,.256,iron);
        craft.rivet(q,0,h+.047,-.042,.021);
      }
      craft.ivy(p,s*4.28,2.811,1.364,.692,-3.29);
    }
    for(let i=0;i<=4;i++)wood.box(p,-4.45+i*2.222,.282,2.588,.153,2.942,.186,dark);
    for(const h of [.473,2.839])wood.box(p,0,h,2.615,9.18,.148,.163,dark);
    // Stacked hand-split logs under the south eave, ends facing the road.
    const bed=(u,v)=>{const [X,y,D]=p(u,0,v);return soil(X,D)-y};
    // Set sleepers on individual stone pads down the slope.
    const base=Math.max(bed(4.63,-1.08),bed(7.318,-1.08),bed(4.63,.72),bed(7.318,.72))+.07;
    for(const d of [-1.08,.72]){
      wood.box(p,5.99,base,d,3.03,.112,.164,dark);
      for(const x of [4.703,5.943,7.281]){
        const y=bed(x,d)-.127;
        wall.box(p,x,y,d,.313,base+.013-y,.373,stone);
      }
    }
    for(let j=0;j<4;j++)for(let i=0;i<8-j;i++){
      const x=4.69+j*.182+i*.35,h=base+.273+j*.294+.012*rand();
      const r=.153+.022*rand(),d=-1.461+rand()*.211;
      wood.rod(p(x,h,d),p(x,h,d+2.49),r,tint(dark,.6),9,r*.92);
      const end=(a,b,v)=>p(x+a,h+v,d-b);
      wood.lathe(end,[[r,0],[r*.82,.015],[0,.015]],12,tint(0xad8051,.52));
      const round=(a,v,z=0)=>end(a,-z,v);
      for(const scale of [.3,.58])craft.ring(round,.012,.004,-.016,r*scale,.0036,0x885833,10);
      wood.rod(end(0,.017,0),end(r*.73*cos(i*7+j),.017,r*.73*sin(i*7+j)),.005,dark,4);
      wood.lathe((a,b,v)=>p(x+a,h+v,d+2.49+b),[[r*.92,0],[0,.012]],9,tint(honey));
    }
    block(p,5.97,-.15,2.98,2.68,base+1.34,a);
  }
  function fence(x,d,X,D,n,joined=false){
    const a=Math.atan2(D-d,X-x),len=Math.hypot(X-x,D-d)/n;
    let prev;
    for(let i=0;i<=n;i++){
      const u=x+(X-x)*i/n,v=d+(D-d)*i/n,y=soil(u,v),p=frame(u,y,v,a);
      const post=tint(oak),cap=tint(honey);
      if(i||!joined){
        wood.box(p,0,-.19,0,.169,1.38,.17,post);
        wood.solid(p,[[-.085,1.19],[.085,1.19],[.085,1.237],[0,1.293],[-.085,1.237]],.17,cap);
      }
      if(prev){
        const rise=y-prev[1],rail=(k,h,z)=>p(k-len*.5,h+(k/len-.5)*rise,z);
        for(const h of [.388,.859])wood.box(rail,0,h,.09,len-.036,.147,.079,tint(honey));
        if(i%3===0)wood.rod(rail(-len*.5,.34,-.076),rail(len*.5,1,-.076),.064,oak,4);
        obstacle((u+prev[0])/2,(v+prev[2])/2,len+.07,.194,a,y+1.27);
      }
      prev=[u,y,v];
    }
  }
  house();stalls();
  fence(-31.6,280,-42,282.3,5);fence(-42,282.3,-45.8,287.9,3,true);
  fence(-19.25,280.4,-13.52,283.4,3);fence(-13.52,283.4,-12.47,290.9,4,true);
  fence(-44.62,305.21,-32.96,306.77,6);fence(-25.39,306.66,-14.47,303.6,5);
  for(const [x,d] of [[-31.6,280],[-19.25,280.4],[-32.96,306.77],[-25.39,306.66]]){
    const p=frame(x,soil(x,d),d);
    wall.lathe(p,[[.376,-.31],[.323,.44],[.274,.524],[.195,.56],[.158,.641]],8,stone);
    wood.lathe(p,[[.124,.44],[.089,4.31],[.065,5.33]],9,oak);
    for(const h of [.64,3.29,4.04,4.89])metal.lathe(p,[[.135,h],[.129,h+.11]],9,bronze);
    metal.lathe(p,[[.049,5.293],[.122,5.443],[0,5.75]],6,bronze);
    const s=x< -28?1:-1;
    standard(offset(p,s*.77,4.97,-.066),1.272,2.45);
    wood.rod(p(0,3.99),p(s*.874,4.93),.046,oak,6);
    obstacle(x,d,.52,.52,0,soil(x,d)+5.42);
  }
  wagon(wood,-34.35,286.58,-.29);
  // Bind the cargo, and darken the seams where the wheel rims touch the track.
  const cart=frame(-34.35,soil(-34.35,286.58),286.58,-.29);
  for(const x of [-.32,.32])for(const d of [-.74,0,.74]){
    const sack=offset(cart,x,.694,d);
    for(let i=0;i<3;i++)wood.lathe(sack,[[.087,.739+i*.019],[.092,.758+i*.019]],13,0x725633);
  }
  for(const x of [-.96,.96])light.shade(cart(x,0),.56,.92);
  for(const [x,d] of [[-25.44,295.78],[-36.25,288.26],[-40.34,290.57],[-32.61,298.53]]){
    const angle=rand()*.63,p=frame(x,soil(x,d)-.047,d,angle);
    for(let j=0;j<3;j++){
      const at=offset(p,(j%2)*.59,j===2?.508:-.054,j===2?.01:0);
      for(let k=0;k<4;k++)wood.box(at,0,k*.126,0,.554,.121,.567,tint(honey,.52));
      for(const s of [-1,1]){
        for(const h of [.009,.41])wood.box(at,0,h,s*.297,.578,.083,.041,dark);
        wood.rod(at(-.248,.061,s*.312),at(.246,.453,s*.312),.044,oak,4);
      }
    }
    const [u,,v]=p(.28,0);
    obstacle(u,v,1.17,.64,angle,soil(x,d)+1.1);
    light.shade(p(.28,0),1.13,.85);
  }
  for(const [x,d] of [[-35.65,287.77],[-36.34,287.44],[-35.66,288.53],[-25.72,296.89],[-24.88,297.50],[-33.22,298.243]])barrel(wood,x,d);
  const pole=frame(perch.x,soil(perch.x,perch.d),perch.d);
  obstacle(perch.x,perch.d,.684,.696,0,soil(perch.x,perch.d)+1.82);
  wall.lathe(pole,[[.476,-.19],[.47,.12],[.377,.225],[.295,.284],[.225,.291],[.225,.76],[.31,.833],[.368,.945],[.352,1.02],[0,1.02]],8,stone,PI/8);
  for(const h of [.287,.729,.934])metal.lathe(pole,[[h>.9?.368:.242,h],[h>.9?.369:.247,h+.054]],8,bronze,PI/8);
  wood.rod(pole(-.474,1.075),pole(.474,1.075),.067,oak,10);
  for(const s of [-1,1])metal.rod(pole(.46*s,1.076),pole(.513*s,1.076),.077,bronze,9,.035);
  const rubble=new Batch(.68);
  for(let i=0;i<2310;i++){
    const d=211+rand()*96,x=center(d)+(rand()-.5)*(d>281?21:3.69);
    if(d>281&&yardWear(x,d)<.06)continue;
    const p=frame(x,soil(x,d)-.009,d,rand()*tau),r=.014+.061*rand()**4;
    rubble.lathe((a,b,c)=>p(a,b+.16*a,c*.675),[[r,-.018],[r*.917,r*.159],[r*.56,.34*r],[0,.42*r]],5,tint(0x8b7860,.61));
  }
  craft.finish(yard,mats,'Post');
  rubble.mesh(mats.cliff,yard,false).name='Post gravel';
  wall.mesh(mats.wall,yard).name='Post masonry';
  plaster.mesh(mats.carving,yard).name='Post limewash';
  wood.mesh(timberMaterial(mats.plain,mats.cliff.map),yard).name='Post joinery';
  tile.mesh(mats.carving,yard).name='Post slates';
  metal.mesh(new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.48,metalness:.47}),yard).name='Post brass';
  glow.mesh(new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),yard,false).name='Post lanterns';
  leaf.mesh(mats.plain,yard,false).name='Post flowers';
  const silk=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.94});
  silk.onBeforeCompile=sh=>{
    sh.uniforms.postTime=time;
    sh.vertexShader='uniform float postTime;\n'+sh.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float wave=postTime*2.43+position.x*2.5+position.y*3.5;
      transformed.z+=.042*sin(wave)+.018*sin(2.4*wave);
    `);
  };
  cloth.mesh(silk,yard,false).name='Academy standards';
  for(const {x,d,w} of [inn,stable]){
    light.shade([x,soil(x,d)+.08,d],w*.76,.99);
    light.branch([x,soil(x,d),d],[x,soil(x,d)+5,d],w*.347);
  }
  light.shade(pole(0,.016),.92,.89);
  const bird=messenger(scene,perch,pole(0,1.142)[1]);
  return bird;
}
