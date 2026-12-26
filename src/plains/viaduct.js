import * as T from 'three';
import {Batch,shade,tau,frame,offset} from '../pass/masonry.js';
import {deck,station,rail,span,gateT,C,S,grade,along,right,floorY,course,localU} from './viaduct-route.js';
import {landingCourt} from './gate-landing.js';
import {academyPortal} from './academy-portal.js';

const {sin,cos,abs,min,max,PI}=Math;
const brass=0xb37d38,gilt=0xf2c775,verdigris=0x285359,iron=0x253d42;
const {lerp,smoothstep:step}=T.MathUtils;

// Hammered two-piece visors. Give the eye sockets depth beneath the hood
// and repeat the same compass motif worn by the traveller.
function visor(cloth,wool,hem,i){
  const alloy=[0x96633c,0xa99872,0x446163][i%3],ink=0x111b20;
  const rim=(a,k=1)=>[.192-.045*abs(sin(a))+.025*cos(a),1.642+.142*k*cos(a),.125*k*sin(a)];
  for(let j=0;j<32;j++){
    const a=j*tau/32,b=(j+1)*tau/32;
    const back=k=>[.055,1.638+.15*cos(k),.179*sin(k)];
    cloth.quad(rim(a),rim(b),back(b),back(a),shade(wool,.9+.08*sin(7*a)));
    cloth.face([rim(a),rim(b),[.182,1.64,0]],ink);
    cloth.rod(rim(a),rim(b),.012,wool,6);
    cloth.rod(rim(a,.921),rim(b,.921),.0038,hem,4);
  }
  for(const s of [-1,1]){
    const pt=(x,y,z)=>[x,1.64+y,s*z];
    const temple=pt(.165,.033,.086),crest=pt(.215,.096,0),nose=pt(.233,-.028,0);
    const brow=pt(.222,.014,.019),wing=pt(.198,.048,.054),cheek=pt(.203,-.021,.049);
    const jaw=pt(.179,-.051,.059),chin=pt(.209,-.104,0);
    cloth.quad(crest,wing,brow,pt(.22,.012,0),alloy);
    cloth.face([crest,temple,wing],hem);
    cloth.face([temple,pt(.181,.014,.076),wing],alloy);
    cloth.quad(brow,wing,temple,cheek,ink);
    cloth.face([cheek,temple,jaw],alloy);
    cloth.face([cheek,jaw,chin],shade(alloy,.75));
    cloth.face([chin,nose,cheek],alloy);
    cloth.face([nose,pt(.22,.012,0),brow],hem);
    cloth.face([nose,brow,cheek],ink);
    cloth.rod(brow,temple,.0048,hem,5);
    cloth.rod(pt(.219,.007,.024),pt(.195,.017,.057),.0035,0x76c4bf,5,.001);
    cloth.rod(cheek,nose,.004,hem);
    cloth.rod(cheek,chin,.004,hem);
    for(let k=0;k<3;k++)cloth.rod(pt(.217-.003*k,-.047-.012*k,.011),
      pt(.205-.002*k,-.043-.012*k,.028-.005*k),.003,ink,4);
    cloth.rod(pt(.211,.067,0),pt(.21,.044,.017),.004,brass);
    cloth.rod(pt(.21,.044,.017),pt(.222,.022,0),.004,brass);
  }
  cloth.rod([.224,1.676,0],[.229,1.69,0],.01,0x579a98,6,.002);
}

// Reuse the original procession's moving boots and coats. Reparent before
// adding the hoods: the asymmetric scale of the old vista would stretch a
// standing person almost twice as much east-west as vertically.
export function travellers(scene,marchers,material){
  const crowd=new T.Group();crowd.name='Bridge travellers';scene.add(crowd);
  // Leave room for a passing traveller and the over-shoulder camera. The
  // pass uses the full pool on a longer road; here the two lanes fold back.
  const walkers=marchers.filter((actor,i)=>{
    actor.visible=i%3===0;
    return actor.visible;
  });
  const shadows=new T.InstancedMesh(new T.PlaneGeometry(1.26,.87),new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;void main(){vec2 q=2.*v-1.;float f=max(0.,1.-dot(q,q));gl_FragColor=vec4(.028,.021,.02,.63*f*f);}`
  }),walkers.length);
  shadows.frustumCulled=false;scene.add(shadows);
  const mat=new T.Matrix4(),forward=new T.Vector3(),sideways=new T.Vector3(),n=new T.Vector3();
  const people=walkers.map((actor,i)=>{
    crowd.add(actor);
    const [left,rightBoot,body,bag]=actor.children;
    const wool=[0x713a30,0x294951,0x624536,0x494938,0x422f45][i*3%5];
    const hem=i%3?0xb38b50:0x8b9392,leather=0x473124;
    const cloth=new Batch();
    // Long scalloped mantle, folded shoulder cape and lined hood.
    const ring=(r,h,offset=0)=>Array.from({length:24},(_,j)=>{
      const a=j*tau/24,k=r*(1+.067*cos(7*a+i));
      return [offset+cos(a)*k,h+.017*cos(3*a),sin(a)*k*1.112];
    });
    let last;
    for(const [r,h,x,col] of [[.346,.341,-.041],[.346,.362,-.041,hem],[.34,.474,-.038],
      [.263,.949,-.017],[.269,1,0,leather],[.259,1.052,0,leather],[.29,1.233,0],
      [.343,1.227,-.011],[.343,1.25,-.011,hem],[.293,1.397,0],[.166,1.503,0],
      [.187,1.526,-.034],[.188,1.593,-.049],[.184,1.739,-.041],[.117,1.818,-.036],[0,1.857,-.039]]){
      const row=ring(r,h,x);
      if(last)for(let j=0;j<24;j++){
        const k=(j+1)%24;
        cloth.quad(last[j],last[k],row[k],row[j],shade(col??wool,.87+.16*cos(j*1.82+i)));
      }
      last=row;
    }
    visor(cloth,wool,hem,i);
    for(const s of [-1,1]){
      cloth.rod([.024,1.32,s*.275],[.06,1.069,s*.323],.11,wool,8,.086);
      cloth.rod([.06,1.07,s*.323],[.154,.881,s*.307],.092,wool,8,.082);
      cloth.rod([.142,.91,s*.308],[.153,.88,s*.307],.089,hem,8,.086);
      cloth.rod([.145,1.45,s*.096],[.306,1.23,0],.016,hem);
      cloth.rod([.147,.89,s*.307],[.172,.78,s*.297],.062,leather,7,.044);
      cloth.rod([-.143,1.442,s*.202],[-.314,1.24,s*.118],.018,hem);
    }
    cloth.rod([.293,1.24,0],[.376,1.24,0],.052,hem,9,.034);
    cloth.rod([.376,1.24,0],[.395,1.24,0],.034,0x41898a,9,.001);
    for(let j=0;j<16;j++){
      const f=a=>[.378,1.24+.048*cos(a),.048*sin(a)];
      cloth.rod(f(tau*j/16),f(tau*(j+1)/16),.006,hem,4);
    }
    if(bag){
      bag.position.x=-.102;
      for(const s of [-1,1])cloth.rod([-.469,.89,.141*s],[-.469,1.28,.141*s],.021,leather);
      cloth.rod([-.334,1.291,-.262],[-.334,1.291,.262],.086,0x807356,9);
    }
    const trim=cloth.mesh(material,actor);
    for(const mesh of actor.children)mesh.castShadow=true;
    actor.scale.setScalar(.911+.104*abs(sin(31*i)));
    return {actor,left,rightBoot,body,bag,trim,i,phase:10+i*31.9+9.69*sin(18*i),lane:1.057+.084*cos(13*i)};
  });
  // Rounded turns in front of the doors and above the landing keep the
  // travellers in sight instead of recycling them through a solid wall.
  return (time,feet,pan,eye)=>{
    const playerT=along(feet.x,-feet.z),playerR=right(feet.x,-feet.z);
    const boomT=pan?along(eye.x,-eye.z):0,boomR=pan?right(eye.x,-eye.z):0;
    for(const {actor,left,rightBoot,body,bag,trim,i,phase,lane} of people){
      const run=170,arc=PI*lane,half=run+arc;
      const clock=(phase+time*1.096)%(2*half),dir=clock<half?1:-1;
      const v=clock%half,angle=max(0,(v-run)/lane);
      const t=(dir>0?12.8:12.8+run)+dir*(min(v,run)+lane*sin(angle));
      let r=dir*lane*cos(angle);
      const gap=abs(playerT-t),near=1-step(gap,.4,3.9);
      if(near&&abs(r-playerR)<.84){
        const side=playerR*r>0&&abs(playerR)>.57?-Math.sign(playerR):dir;
        r=lerp(r,T.MathUtils.clamp(playerR+side*.87,-1.24,1.24),near*(1-step(abs(r-playerR),.58,.84)));
      }
      // Step inside the over-shoulder camera only while it swings out to
      // watch the airship. Ease back into the lane before reaching the player.
      if(pan&&r*boomR>0){
        const avoid=pan*step(abs(boomR),.28,1.02)*(1-step(abs(t-boomT),.4,2.86))*step(gap,.79,1.69);
        r=lerp(r,dir*.181,avoid);
      }
      const [x,y,d]=deck(t,r),size=actor.scale.x;
      const swing=left.rotation.z,tilt=Math.atan2(S,C)+(dir<0?PI:0)+angle;
      actor.rotation.y=tilt;
      const stride=sin(swing)*.56*size;
      const boot=side=>floorY(t+side*stride*dir*cos(angle),r+side*.109*dir*size);
      const ground=Math.max(boot(-1),boot(1));
      forward.set(C,floorY(t+.5,r)-floorY(t-.5,r),-S);
      sideways.set(S,floorY(t,r+.5)-floorY(t,r-.5),C);
      mat.makeBasis(forward,sideways,n.crossVectors(forward,sideways)).setPosition(x,y+.032,-d);
      shadows.setMatrixAt(i,mat);
      actor.position.set(x,ground-(1-cos(swing))*.55*size+.007,-d);
      left.position.y=.56+(boot(1)-ground)/size;
      rightBoot.position.y=.56+(boot(-1)-ground)/size;
      body.rotation.y=trim.rotation.y=.082*swing;
      if(bag)bag.rotation.y=trim.rotation.y;
    }
    shadows.instanceMatrix.needsUpdate=true;
  };
}

function pavement(stone,metal){
  const stripe=(a,b,r,w,y,tint)=>{
    metal.quad(deck(a,r-w,y),deck(a,r+w,y),deck(b,r+w,y),deck(b,r-w,y),tint);
  };
  for(let i=4;i<265;i++){
    const a=course(i),b=course(i+1);
    const left=t=>-1.97-.83*(1-step(t,0,29));
    const pt=(u,v,h)=>{
      const t=lerp(a,b,v);
      return deck(t,left(t)*u,h);
    };
    // At the landing the crossfall changes across the width of one course.
    // Keep the joint bed below each slab instead of spanning the bend.
    const parts=i<7?10:1;
    for(let k=0;k<parts;k++){
      const l=k*2/parts-1,r=(k+1)*2/parts-1;
      stone.quad(pt(l,0,-.029),pt(r,0,-.029),pt(r,1,-.029),pt(l,1,-.029),0x514937);
    }
    const count=i%2?6:5;
    for(let j=0;j<count;j++){
      const split=k=>k===0?-1:k===count?1:(k-count*.5)*.402+.033*cos(i*37+k*7);
      const l=split(j),r=split(j+1);
      const tint=shade(j===0||j===count-1?0x908571:0xb8ac94,.89+.107*sin(i*21.81+j*5.133));
      const corners=[[l,0],[r,0],[r,1],[l,1]];
      const rim=(du,dv,h)=>corners.map(([u,v],k)=>pt(u+(k===0||k===3?du:-du),v+(k<2?dv:-dv),h));
      const top=rim(.009,.021,0),edge=rim(.0015,.003,-.031);
      stone.face(top,tint);
      for(let k=0;k<4;k++)stone.quad(top[k],top[(k+1)%4],edge[(k+1)%4],edge[k],shade(tint,.79));
    }
    for(const side of [-1,1]){
      stripe(a,b,side*1.39,.082,.005,verdigris);
      for(const j of [-1,1])stripe(a,b,side*1.39+j*.067,.012,.009,brass);
      if(i%4===2){
        const t=(a+b)*.5,r=side*1.39;
        metal.quad(deck(t-.173,r,.012),deck(t,r-.057,.012),deck(t+.173,r,.012),deck(t,r+.057,.012),gilt);
      }
    }
  }
  for(const t of [5,33,66,98,132,165,190]){
    const q=(a,r,h)=>deck(t+sin(a)*r,cos(a)*r,h);
    for(let i=0;i<48;i++){
      const a=i*tau/48,b=(i+1)*tau/48;
      for(const [r,w,col] of [[0,1.09,verdigris],[1.094,.043,brass],[1.185,.015,brass]]){
        if(!r)metal.face([deck(t,0,.009),q(a,w,.009),q(b,w,.009)],col);
        else metal.quad(q(a,r,.012),q(b,r,.012),q(b,r+w,.012),q(a,r+w,.012),col);
      }
      metal.rod(q(a,.995,.015),q(a,i%3?.94:.86,.015),.011,gilt,4);
    }
    for(let j=0;j<8;j++)for(const k of [-1,1])
      metal.face([deck(t,0,.022),q(j*tau/8,j%2?.59:.938,.022),q((j+.5*k)*tau/8,.211,.022)],k<0?brass:gilt);
  }
}

export function dressBridge(scene,mats,map,night){
  const floor=new Batch(3.51),stone=new Batch(2.14),metal=new Batch(),crystals=new Batch();
  pavement(floor,metal);
  landingCourt(floor,stone,metal);
  const group=new T.Group();group.name='Sunstones';scene.add(group);
  const lamps=[];
  const mist=[];
  for(const side of [-1,1]){
    const point=(u,inset=0,h=0)=>{
      const r=side*(rail(u)-inset);
      const [x,,d]=deck(station(u,r),r);
      return [x,grade(u)+h,d];
    };
    for(let bay=0;bay<6;bay++){
      const u0=bay*span;
      for(let j=0;j<18;j++){
        const a=u0+span*j/18,b=a+span/18;
        for(const [h,r,col] of [[.195,.035,verdigris],[.857,.033,brass],[1.002,.022,brass]]){
          const v=h<.3?.405:bay===0?.314:.268;
          const end=Math.min(b,localU(gateT-1.02,side*(rail(a)-v)));
          if(a<end)metal.rod(point(a,v,h),point(end,v,h),r,col,5);
        }
        // A cusped opening in each bay, with a small gilded drop.
        const middle=(a+b)*.5;
        for(const k of [-1,1]){
          const q=(v,h)=>point(lerp(middle,k<0?a:b,v),.1,h);
          stone.rod(q(0,.81),q(.39,.746),.052,0xb1a185);
          stone.rod(q(.39,.746),q(.71,.589),.052,0xb1a185);
          stone.rod(q(.71,.589),q(1,.31),.057,0xb1a185);
        }
        metal.rod(point(middle,.1,.849),point(middle,.1,.583),.067,brass,6,.009);
      }
      for(let j=0;j<3;j++){
        const u=u0+(j+.67)*span/3;
        const [x,y,d]=point(u,0,1.026),p=frame(x,y,d,Math.atan2(S,C));
        metal.lathe(p,[[.2,-.041],[.207,.021],[.127,.061],[.084,.145],[.181,.204],[.112,.233,brass],[0,.224]],10,iron);
        metal.lathe(p,[[.116,.1],[.153,.131],[.113,.147]],12,gilt);
        for(const s of [-1,1]){
          const edge=(a,h)=>p(s*a,h);
          metal.rod(edge(.129,.184),edge(.264,.48),.022,brass,5,.013);
          metal.rod(edge(.264,.48),edge(.176,.74),.013,brass,5,.006);
        }
        const q=offset(p,0,.492);
        crystals.lathe(q,[[.001,-.17],[.083,-.009,0x159fad],[.091,.045,0x9af6ff],[.003,.216,0xffe9a8]],6,0x266d82);
        for(let i=0;i<20;i++){
          const ring=a=>q(.157*cos(a),.082*sin(a),.132*sin(a));
          crystals.rod(ring(tau*i/20),ring(tau*(i+1)/20),.011,gilt,4);
        }
        lamps.push([x,y+.492,d]);
      }
    }
  }
  floor.mesh(mats.carving,scene,false).name='Viaduct paving';
  stone.mesh(mats.carving,scene,true).name='Bridge tracery';
  metal.mesh(mats.plain,scene,true).name='Meridian inlay';
  const crystalMat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true});
  crystals.mesh(crystalMat,group,false);
  const glowMat=new T.SpriteMaterial({map,color:0x7cefff,transparent:true,opacity:.64,blending:T.AdditiveBlending,depthWrite:false});
  for(const [x,y,d] of lamps){
    const s=new T.Sprite(glowMat);s.position.set(x,y,-d);s.scale.setScalar(.91);group.add(s);
  }
  // Stagger banks of clinging cloud below the deck, leaving the valley
  // floor visible between them. The near edge never enters the walkway.
  for(let i=0;i<32;i++){
    const t=i*6.72,r=(i%3===0?1:-1)*(18+14*sin(i*4.04));
    const [x,y,d]=deck(t,r);
    const mat=new T.SpriteMaterial({map,color:0xb3d1ec,transparent:true,opacity:.36,depthWrite:false});
    const s=new T.Sprite(mat);s.position.set(x,y-21+7*cos(i*7.9),-d);
    s.scale.set(42+16*cos(i*15.73),12+6*sin(i*2.51),1);
    scene.add(s);mist.push([s,x,i]);
  }
  academyPortal(scene,mats);
  return time=>{
    const day=1-step(night.value,.22,.55);
    group.visible=day>0;crystalMat.opacity=day;glowMat.opacity=day*.72;
    group.position.y=.049*sin(time*1.88);
    for(const [m,x,i] of mist){
      m.position.x=x+4*sin(time*.079+i);m.material.opacity=(.28+.11*cos(i*27))*(1-.84*night.value);
    }
  };
}
