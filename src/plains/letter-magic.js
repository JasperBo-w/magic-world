import * as T from 'three';
import {Batch,frame,shade,tau} from '../pass/masonry.js';
import {section,walkLine,summit} from './climb-route.js';
const {sin,cos,PI}=Math,{smoothstep:step,clamp}=T.MathUtils;

export function glintMap(){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=256;
  const g=canvas.getContext('2d'),pixels=g.createImageData(256,256);
  for(let j=0;j<256;j++)for(let i=0;i<256;i++){
    const x=(i-127.5)/128,y=(j-127.5)/128,r=Math.hypot(x,y);
    const halo=Math.exp(-5*r)*(1-step(r,.74,1)),star=(1-step(r,0,.97))**2*Math.exp(-102*Math.abs(x*y));
    pixels.data.set([255,255,255,255*clamp(halo*.52+star*.74,0,1)],4*(i+256*j));
  }
  g.putImageData(pixels,0,0);return new T.CanvasTexture(canvas);
}
export function glint(group,map,color,size){
  const m=new T.SpriteMaterial({map,color,transparent:true,blending:T.AdditiveBlending,depthWrite:false});
  const sprite=new T.Sprite(m);sprite.scale.setScalar(size);group.add(sprite);return sprite;
}

// The feet of the courier curl around the same diameter of oak at either end.
// The two bronze shoes sit on the sloping cap of the first right-hand rail.
export function landing(scene){
  const rail=scene.getObjectByName('High bridge'),u=1.25,z=-2.7,d=Math.hypot(116,104);
  const base=rail.localToWorld(new T.Vector3(-11+(116*u-104*z)/d,0,-54-(104*u+116*z)/d));
  base.y=45.96257;
  const group=new T.Group();group.name='Bridge letter rest';group.position.copy(base);
  const m=new Batch(),p=frame(0,0,0),gold=0xc69a4c,ink=0x193944;
  const yaw=1.604;
  group.rotation.y=yaw-2.42;
  for(const s of [-1,1]){
    const X=.214*s;
    const foot=frame(X,0,0);
    m.lathe(foot,[[.09,-.06],[.092,.036],[.085,.052],[.064,.063],[.043,.08],[.039,.163],[.066,.187],[.051,.237]],12,ink);
    for(const h of [.028,.069,.164])m.lathe(foot,[[h<.04?.095:.058,h],[h<.04?.095:.058,h+.019]],12,gold);
    m.rod(p(.19*s,.137),p(.085*s,.236),.019,gold,8);
    m.rod(p(.243*s,.238),p(.294*s,.238),.076,gold,16,.072);
    m.rod(p(.294*s,.238),p(.351*s,.238),.072,ink,12,.008);
    m.rod(p(.322*s,.238),p(.345*s,.238),.035,gold,10,.014);
  }
  m.rod(p(-.246,.238),p(.246,.238),.067,0x77401a,18);
  for(const x of [-.166,.166])m.rod(p(x-.009,.238),p(x+.009,.238),.069,gold,18);
  m.mesh(new T.MeshStandardMaterial({vertexColors:true,metalness:.32,roughness:.54,side:T.DoubleSide}),group,false);
  scene.add(group);
  return {group,point:base.clone().add(new T.Vector3(0,.305,0)),yaw};
}

function quill(){
  const b=new Batch();
  const at=(t,v=0)=>[.105*t*t-.027*t+v,.54*t,.037*sin(PI*t)+.024*t*t-.39*Math.abs(v)];
  const gold=shade(0xffcc64,2.25),ice=shade(0x67fcff,1.75),blue=shade(0x086f91,.84);
  for(let i=0;i<28;i++){
    const t=i/28,a=(i+1)/28;
    b.rod(at(t),at(a),.006*(1-.82*t),gold,5);
    if(i<5)continue;
    for(const s of [-1,1]){
      if(i===15&&s<0||i===22&&s>0)continue;
      const outer=(u,k)=>{
        const f=(u-.16)/.84,w=(s<0?.085:.063)*Math.max(0,sin(PI*f))**.74;
        return at(u+(1-u)*k*(.18+.042*sin(17*u+3*s)),s*w*k);
      };
      const tip=i%8===0||i>24?gold:ice;
      b.face([at(t),outer(t,.56),outer(a,.56),at(a)],ice,[blue,ice,ice,blue]);
      b.face([outer(t,.56),outer(t,.94),outer(a-.002,1),outer(a,.56)],ice,[ice,tip,tip,ice]);
    }
  }
  const temp=new T.Group();
  return b.mesh(new T.MeshBasicMaterial({vertexColors:true,transparent:true,side:T.DoubleSide,depthWrite:false}),temp,false);
}

// These feathers follow the travelled line around the overlook, so a lower
// switchback never triggers the next tier directly overhead.
export function featherTrail(scene,map){
  const feather=quill(),root=new T.Group();root.name='Courier wind marks';scene.add(root);
  const marks=[11,26,42,57,72,86,102,116,133,148,164,178,190,200].map((s,i)=>{
    const anchor=walkLine(s),q=section(s),side=i%3===1?-1:1;
    const group=new T.Group(),plume=new T.Mesh(feather.geometry,feather.material.clone());
    group.position.set(anchor.x+side*q.c*.86,anchor.y+.82,-anchor.d+side*q.k*.86);
    group.rotation.y=-q.angle;root.add(group);group.add(plume);
    const gleam=glint(group,map,0x67efff,1.22);
    const sparks=Array.from({length:5},(_,j)=>glint(group,map,j%2?0x62f1ff:0xffc95c,.14+j*.032));
    return {group,plume,gleam,sparks,s,side,age:-1};
  });
  return {
    reset(){root.visible=false;for(const m of marks)m.age=-1},
    update(f,dt,t,play){
      let showing=0;
      for(const [i,m] of marks.entries()){
        const {group,plume,gleam,sparks,side}=m;
        const dist=group.position.distanceTo(f);
        if(m.age<0&&dist<2.65){m.age=0;play('feather')}
        if(m.age>=0)m.age+=dt;
        const k=step(m.age,0,1.46),fade=(1-step(dist,12,26))*(1-step(k,.18,.94));
        group.visible=fade>.002&&t>m.s/summit*7.8;
        if(!group.visible)continue;
        showing++;
        const phase=t*2+i*1.5;
        plume.position.set(.081*sin(phase)+side*k*.41,.085*sin(phase*1.23)+k*.74,-k*1.6);
        plume.rotation.set(.28*sin(phase*.63),.46*sin(.72*phase)+k*2.9,-side*.51+.19*cos(phase)+k*side*.77);
        plume.material.opacity=.98*fade;
        gleam.position.copy(plume.position);gleam.position.y+=.21;gleam.material.opacity=fade*(.48+k*.4);
        for(const [j,star] of sparks.entries()){
          const u=(t*.52+j*.2)%1,a=phase*.9+tau*u;
          star.position.copy(plume.position);star.position.x+=(.22+.35*k)*cos(a);
          star.position.y+=.03+.79*u;star.position.z+=.2*sin(a);
          star.material.opacity=fade*sin(PI*u)*1.9;
        }
      }
      root.visible=showing>0;
    }
  };
}

function envelope(){
  const group=new T.Group(),paper=new Batch(),p=frame(0,0,0);
  group.name='Sealed reply';
  paper.box(p,0,-.119,0,.378,.238,.016,0xc99c54);
  paper.box(p,0,-.112,-.009,.366,.223,.007,0xfce4b4);
  for(const s of [-1,1]){
    paper.face([p(s*.18,.105,-.014),p(s*.18,-.108,-.014),p(0,-.012,-.014)],0xffefbc);
    paper.rod(p(s*.18,-.108,-.015),p(0,.02,-.015),.002,0xc89451,6);
  }
  paper.face([p(-.18,.11,-.017),p(.18,.11,-.017),p(0,-.028,-.019)],0xffedc4);
  for(const s of [-1,1])paper.rod(p(s*.18,.11,-.018),p(0,-.028,-.02),.003,0xb68638,7);
  // Stamp the flap with a solid, raised wax seal. The centre and the rolled
  // edge are separate so the paper can't show through at a grazing angle.
  const wax=(a,r,z)=>p(cos(a)*r,-.018+sin(a)*r,-z);
  for(let i=0;i<40;i++){
    const a=tau*i/40,b=tau*(i+1)/40;
    const rim=t=>.043+.0017*sin(7*t)+.0016*cos(11*t);
    paper.quad(wax(a,rim(a),.017),wax(b,rim(b),.017),wax(b,rim(b),.032),wax(a,rim(a),.032),0x65191a);
    paper.quad(wax(a,rim(a),.032),wax(b,rim(b),.032),wax(b,.035,.037),wax(a,.035,.037),shade(0xb73422,.83+.31*sin(a)));
    paper.face([p(0,-.018,-.036),wax(a,.035,.037),wax(b,.035,.037)],0x811717);
    paper.rod(wax(a,.033,.038),wax(b,.033,.038),.0013,0xf6bd6b,5);
    if(i%5===0)paper.rod(wax(a,.026,.039),wax(a,.03,.039),.0014,0xf5ce81,5);
  }
  for(let i=0;i<8;i++){
    const a=tau*i/8,r=i%2?.017:.03;
    paper.rod(p(0,-.018,-.04),p(r*cos(a),-.018+r*sin(a),-.04),.005,0xffca63,5,.0005);
  }
  for(const s of [-1,1])for(const y of [-1,1]){
    const v=(x,h)=>p(s*(.173-x),y*(.103-h),-.021);
    for(const k of [0,.006]){
      paper.rod(v(k,k),v(.055-k,k),.0015,0x956137,5);
      paper.rod(v(k,k),v(k,.041-k),.0015,0x956137,5);
    }
    paper.face([v(.012,.012),v(.027,.017),v(.031,.031),v(.017,.027)],0xb2823d);
  }
  paper.mesh(new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),group,false);
  return group;
}

// Lock the light to the face of the existing clock and its raised brass rim.
// World space avoids stretching the flare with the academy's vertical scale.
export function letterMagic(scene,perch){
  const map=glintMap(),trail=featherTrail(scene,map);
  const letter=envelope();scene.add(letter);
  const star=glint(letter,map,0xffcb5a,.16);star.position.set(.024,.005,.047);
  const aurora=glint(letter,map,0x59f5ff,1.08);aurora.position.z=-.06;
  const city=scene.getObjectByName('Academy'),face=frame(122,0,213,-.514);
  const local=(x,y,r)=>{
    const [X,Y,D]=face(x,y,r);
    return city.localToWorld(new T.Vector3(X,Y,-D));
  };
  const centre=local(0,81,-25.1);
  const top=local(0,139,-.3);
  const answer=new T.Group();answer.name='Observatory reply';scene.add(answer);
  const dial=new T.Group();dial.position.copy(centre);dial.rotation.y=-.774;dial.scale.y=.86;
  answer.add(dial);
  const metal=new Batch(),at=(a,r)=>[r*cos(a),r*sin(a),0];
  for(let i=0;i<96;i++){
    const a=tau*i/96,b=tau*(i+1)/96;
    for(const r of [6.64,8.12])metal.rod(at(a,r),at(b,r),.133,0xffc968,5);
    if(i%4===0)metal.rod(at(a,7.7),at(a,i%12?7.05:4.98),.18,0xffde8b,6);
    if(i%12===0)metal.rod(at(a,.47),at(a,5.32),.36,0xffeb9f,6,.07);
  }
  const gilt=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
  metal.mesh(gilt,dial,false);
  const beacon=glint(answer,map,0xffbc4f,70);beacon.position.copy(centre);
  const heart=glint(answer,map,0xffefaa,29);heart.position.copy(centre);
  const tip=glint(answer,map,0xffe29c,52);tip.position.copy(top);
  const stars=Array.from({length:24},(_,i)=>glint(answer,map,i%3?0xffcc65:0x7defff,3+i%4));
  const initial=perch.clone().add(new T.Vector3(-.28,.66,-.41));
  const path=new T.CatmullRomCurve3([initial,initial.clone().add(new T.Vector3(4,1.4,-.15)),
    new T.Vector3(15,53,-362),new T.Vector3(62,68,-360),new T.Vector3(134,93,-376),
    new T.Vector3(187,116,-397),centre]);
  // An opaque turquoise edge keeps the warm core legible even over sunlit
  // limestone. Both tapered vanes share the same leading star in world space.
  const vanes=[-1,1].map(side=>{
    const g=new T.BufferGeometry(),idx=[],uv=[];
    for(let i=0;i<=52;i++){
      uv.push(i/52,0,i/52,1);
      if(i){const k=2*i;idx.push(k-2,k-1,k,k,k-1,k+1)}
    }
    const v=new T.BufferAttribute(new Float32Array(53*6),3);
    g.setAttribute('position',v);g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);
    const material=new T.ShaderMaterial({
      side:T.DoubleSide,depthWrite:false,transparent:true,uniforms:{power:{value:0},side:{value:side}},
      vertexShader:`varying vec2 st;
        void main(){st=uv;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 st;uniform float power,side;
        void main(){
          float d=abs(st.y*2.-1.);
          vec3 tint=side>0.?vec3(.007,.24,.39):vec3(.62,.205,.026);
          vec3 core=side>0.?vec3(1.5,4.,6.):vec3(6.,3.1,.52);
          gl_FragColor=vec4(mix(tint,core,1.-smoothstep(.05,.53,d)),
            power*(1.-smoothstep(.44,1.,d))*(1.-smoothstep(.24,1.,st.x)));
        }`
    });
    const ribbon=new T.Mesh(g,material);ribbon.frustumCulled=false;
    ribbon.name='Clockbound ribbon';answer.add(ribbon);return {ribbon,v,side};
  });
  const pt=new T.Vector3(),axis=new T.Vector3(),look=new T.Vector3();
  const flight=Array.from({length:30},(_,i)=>glint(answer,map,i%4?0xffc05c:0x7bf6ff,1));
  const goal=new T.Vector3(),aim=new T.Quaternion();
  function reset(){trail.reset();answer.visible=false;letter.visible=false}
  reset();
  function update(camera,t,hand,age){
    letter.visible=age<0&&hand<.74;
    if(letter.visible){
      const k=step(hand,0,.73);
      letter.position.copy(initial);letter.position.y+=.056*sin(t*2.63);
      goal.set(0,-.035,-.61).applyQuaternion(camera.quaternion).add(camera.position);
      letter.position.lerp(goal,k);letter.position.y+=.37*sin(PI*k);
      letter.lookAt(camera.position);letter.rotateZ(.14*sin(t*1.76)*(1-k));
      aim.copy(camera.quaternion);letter.quaternion.slerp(aim,k);
      star.material.opacity=(.53+.35*sin(t*4.36))*(1-k);
      aurora.material.opacity=.87+.16*sin(t*1.63);
    }
    answer.visible=age>=0;
    if(!answer.visible)return;
    const position=u=>clamp(u,0,1)**1.62;
    for(const {ribbon,v,side} of vanes){
      ribbon.visible=age<2.41;
      if(!ribbon.visible)continue;
      ribbon.material.uniforms.power.value=step(age,0,.18)*(1-step(age,1.69,2.4));
      for(let i=0;i<=52;i++){
        const f=i/52,u=position((age-f*.71)/1.72);
        path.getPointAt(u,pt);path.getTangentAt(u,axis);
        axis.cross(look.subVectors(camera.position,pt)).normalize();
        const l=.16+u*3.7;
        pt.addScaledVector(axis,side*l*sin(14*u)*sin(f*PI));
        const w=l*(side>0?1:.61)*(1-.88*f);
        for(const k of [-1,1])v.setXYZ(i*2+(k+1)/2,pt.x+axis.x*w*k,pt.y+axis.y*w*k,pt.z+axis.z*w*k);
      }
      v.needsUpdate=true;
    }
    for(const [i,s] of flight.entries()){
      const u=(age-.018*i)/1.72;
      s.visible=u>=0&&u<=1;
      if(!s.visible)continue;
      const h=position(u);
      path.getPointAt(h,s.position);
      s.position.y+=(.09+h*4.5)*sin(u*25+i*1.92)*sin(i*.45);
      s.scale.setScalar((i===0?1.27:.28)*(1+h*19)*(1-i/40));
      s.material.opacity=(1-i/30)*3.85;
    }
    const a=age-1.67,lit=step(a,-.08,.39),wave=step(a,.1,2.67),pulse=lit*(1-step(a,.52,2.65));
    gilt.opacity=lit*(1.66+.26*sin(t*2))+pulse*3.5;
    beacon.material.opacity=lit*(.67+.088*sin(t*2.06))+pulse*1.5;
    heart.material.opacity=lit*1.5+pulse*2.98;
    tip.material.opacity=step(a,.47,1.17)*(.91+.15*cos(t*2.15)+1.7*(1-step(a,1.21,2.94)));
    for(const [i,s] of stars.entries()){
      const b=tau*i/stars.length+.43*wave,r=10+wave*(28+i%4*4);
      s.position.set(cos(b)*r,sin(b)*r*.85,0).applyQuaternion(dial.quaternion).add(centre);
      s.material.opacity=sin(PI*wave)*(1.2+sin(t*5+i)*.64);
      s.visible=wave>0&&wave<1;
    }
  }
  return {trail,update,reset,centre};
}
