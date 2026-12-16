import { bladeMotion } from './solar-blade.js';
import * as T from 'three';

const clamp=x=>Math.min(1,Math.max(0,x));
const ease=x=>1-(1-clamp(x))**3;
const tau=Math.PI*2;

// Polar plasma. The filaments shear faster close to the dark photosphere.
function sun(){
  return new T.Mesh(new T.PlaneGeometry(4,4),new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    uniforms:{time:{value:0},heat:{value:0}},
    vertexShader:`varying vec2 p;
    void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 p;
    uniform float time,heat;
    float hash(vec2 v){vec3 q=fract(v.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
    float noise(vec2 v){
      vec2 i=floor(v), f=fract(v); f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
    }
    void main(){
      float r=length(p), a=atan(p.y,p.x);
      float d=r-.83;
      float b=a-1.6*time+2.4*sqrt(abs(d));
      vec2 u=vec2(cos(b),sin(b))*(3.+5.*d)+time*.6;
      float f=noise(u)*.57+noise(u*2.6+time)*.27+noise(u*7.)*.16;
      float teeth=pow(.5+.5*cos(b*9.+f*3.),3.);
      float fire=1.-smoothstep(.04,.72,abs(d)*1.65+.38-f*(.74+.48*teeth));
      float core=exp(-abs(d+.055*(f-.5))*41.);
      float arc=exp(-abs(d-.21-.05*sin(3.*a+time*4.))*160.)*smoothstep(.38,.68,f);
      float glint=pow(max(0.,cos(a-time*2.)),54.);
      float glow=exp(-abs(d)*5.);
      vec3 c=vec3(.009,.002,.013)+vec3(1.,.092,.008)*fire*fire*1.8
        +vec3(1.,.37,.018)*(glow*.57+fire*core*4.)+vec3(3.,2.6,1.3)*(core+arc+glint*glow)*(.6+heat);
      float mask=smoothstep(-.16,-.045,d+.12*(f-.5));
      c=mix(vec3(.009,.002,.014)+vec3(.25,.017,.003)*pow(r,5.)*f,c,mask);
      gl_FragColor=vec4(c,(1.-smoothstep(1.48,1.92,r))*clamp(1.-smoothstep(.0,.13,d)+fire+glow*.95+arc,0.,1.));
    }`
  }));
}

// Curved ejecta with a white spine, warm edge and a tapered tail.
function jets(){
  const pos=[],col=[],idx=[];
  for(let j=0;j<64;j++){
    const a=j*2.4, h=j<8?1.4-j*.09:.22+.68*Math.random();
    const reach=j<8?.28: .35+Math.random()*.85;
    const width=j<8?.19:.012+Math.random()*.065;
    for(let i=0;i<=20;i++){
      const u=i/20, r=reach*u*(.6+.4*u), y=h*u*(1.5-.5*u);
      const angle=a+u*.67;
      for(let k=-1;k<=1;k++){
        const v=r+k*width*(1-u)*(.75+.25*Math.sin(15*u+j));
        const n=pos.length/3;
        pos.push(v*Math.cos(angle),y,v*Math.sin(angle));
        if(k===0)col.push(5,3.2,1.1);
        else col.push(2.2,.12+.44*(1-u),.012);
        if(i&&k>-1) idx.push(n-4,n-3,n,n-4,n,n-1);
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(col,3));
  g.setIndex(idx);
  return new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
}

export function createSolar({scene,world,ruin,say,areaHit,flash,shock}){
  const root=new T.Group(), disc=sun(), crown=jets();
  root.visible=false;
  scene.add(root);
  const pen=new T.Object3D();
  function batch(geo,count,bright){
    const m=new T.InstancedMesh(geo,new T.MeshBasicMaterial({transparent:true,depthWrite:!bright,
      blending:bright?T.AdditiveBlending:T.NormalBlending}),count);
    m.frustumCulled=false;
    root.add(m);
    return m;
  }
  const rockGeo=new T.DodecahedronGeometry(1);
  const normals=rockGeo.attributes.normal, shades=[];
  for(let i=0;i<normals.count;i++){
    const value=.56+.39*normals.getY(i)+.23*normals.getX(i);
    shades.push(value*1.3,value,value*.9);
  }
  rockGeo.setAttribute('color',new T.Float32BufferAttribute(shades,3));
  const rocks=batch(rockGeo,168,false);
  rocks.material.vertexColors=true;
  // The pressure front rolls outwards before rising and cooling.
  const dust=new T.InstancedMesh(new T.IcosahedronGeometry(1,3),new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{age:{value:0}},
    vertexShader:`varying vec3 n;
      void main(){
        n=mat3(instanceMatrix)*normal;
        float r=1.+.08*sin(position.x*11.)*sin(position.z*13.+position.y*9.);
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position*r,1.);
      }`,
    fragmentShader:`varying vec3 n;uniform float age;
      void main(){
        vec3 v=normalize(n);
        float hot=pow(.5-.5*v.y,2.)*exp(-age*2.2);
        vec3 c=vec3(.045,.026,.04)+vec3(.22,.15,.09)*max(0.,v.y)+hot*vec3(7.,1.1,.03);
        gl_FragColor=vec4(c,.87*(1.-smoothstep(.8,2.4,age)));
      }`
  }),96);
  dust.frustumCulled=false;
  root.add(dust);
  const sparks=batch(new T.OctahedronGeometry(1),880,true);
  const waves=batch(new T.TorusGeometry(1,.012,5,112),3,true);
  const scar=batch(new T.OctahedronGeometry(1),40,true);
  const flare=batch(new T.OctahedronGeometry(1),2,true);
  root.add(disc,crown);
  disc.renderOrder=1;
  for(const m of [sparks,flare,crown,waves])m.renderOrder=2;
  const gold=new T.Color(3,1.45,.21), white=new T.Color(5,4,2), ember=new T.Color(2,.16,.008);
  const debris=Array.from({length:rocks.count+sparks.count},(_,i)=>{
    const stone=i<rocks.count;
    const m=stone?rocks:sparks, id=stone?i:i-rocks.count;
    m.setColorAt(id,stone?new T.Color().setHSL(.044,.47,.08+Math.random()*.23):i%3?gold:ember);
    return {m,id,stone,a:i*2.4,u:Math.random(),v:Math.random(),w:Math.random()};
  });
  for(const m of [waves,scar,flare])for(let i=0;i<m.count;i++)m.setColorAt(i,i%2?ember:white);
  const forward=new T.Vector3(),base=new T.Vector3(),p=new T.Vector3();
  const path=Array.from({length:13},()=>new T.Vector3());
  let queued=false;
  let phase='idle',t=0,q=0,age=0,hits=0,shake=0,fov=0,dark=0,yaw=0,total=0;
  function place(m,i,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0){
    pen.position.set(x,y,z);pen.scale.set(sx,sy,sz);
    pen.rotation.set(rx,ry,rz,'YXZ');pen.updateMatrix();m.setMatrixAt(i,pen.matrix);
  }
  function strike(point,last){
    const radius=last?14+q*12:5+q*3;
    ruin?.blast(point,radius,last?5:2.6);
    areaHit(point,radius,last?6:2,forward,'solar');
    if(world.digs && point.y>world.water)
      world.dig(point.x,point.z,last?radius*.71:3.6,last?4.8:1.35,{later:true});
    Object.assign(shock,{x:point.x,z:point.z,r:radius*1.8,power:last?1.45:.76});
    shake=last?.87:.16;
  }
  function finish(){
    phase='idle';root.visible=false;shake=fov=dark=0;
  }
  function update(dt,down,ready,feet,dir){
    if(phase==='idle'){
      if(!down||!ready)return false;
      queued=false;phase='aim';t=age=hits=q=0;root.visible=true;say('solarWake',{});
    }
    t+=dt;age+=dt;
    shake=Math.max(0,shake-dt*1.65);
    let fired=false;
    if(phase==='aim'){
      yaw=Math.atan2(dir.x,dir.z);
      forward.set(Math.sin(yaw),0,Math.cos(yaw));
      base.copy(feet);
      if(!queued&&q<1&&t>=1.4)say('solarLock',{});
      if(!queued)q=clamp(t/1.4);
      total=7+Math.round(5*q);
      for(let i=0;i<=total;i++){
        const a=path[i].copy(base).addScaledVector(forward,11+i*5);
        a.y=Math.max(world.water,world.ground(a.x,a.z));
      }
      if(!down)queued=true;
      if(queued&&age>=.93){phase='snap';t=0;say('solarSnap',{});fired=true;}
    }
    if(phase==='snap'&&t>=.23){
      phase='roll';t=0;say('solarRoll',{});
    }
    const progress=phase==='roll'?clamp(t/(.78+.32*q)):phase==='burst'?1:0;
    if(phase==='roll'){
      while(hits<total && hits<=progress*total)strike(path[hits++],false);
      if(progress>=1){
        phase='burst';t=0;strike(path[total],true);say('solarBreak',{});
      }
    }
    const burst=phase==='burst', snap=phase==='snap',aim=phase==='aim';
    if(burst&&t>=1.77&&t-dt<1.77)say('solarSeal',{});
    if(burst&&t>2.45){finish();return false;}
    const j=Math.min(total-1,Math.floor(progress*total));
    p.lerpVectors(path[j],path[j+1],progress*total-j);
    const size=(2.4+q*4.8)*ease(age/.42)*(.56+.44*ease(progress*7));
    const collapse=snap?1-.8*clamp(t/.23)**3:1;
    const lift=size*(.62+.48*(1-ease(progress*7)));
    disc.visible=!burst;
    disc.position.copy(p);disc.position.y+=lift;
    disc.rotation.set(0,yaw+(aim||snap?.24:1.03),-.27,'YXZ');
    disc.scale.setScalar(size*collapse*(phase==='roll'?1.45:1));
    disc.material.uniforms.time.value=age+(aim||snap?0:progress*3);
    disc.material.uniforms.heat.value=q+(snap?t*7:0);
    const radius=14+12*q, fade=burst?clamp(1-t/2.45):1;
    dark=fade*(.23+.52*q); fov=aim?-4*q:snap?-7:burst?10*clamp(1-t*1.65):6;
    const light=burst?3*clamp(1-t):.45+q;
    if(light)Object.assign(flash,{x:p.x,y:p.y+2,z:p.z,r:burst?42:18,power:light,c:[3,.61,.078]});
    dust.visible=burst;
    if(burst){
      dust.material.uniforms.age.value=t;
      for(let i=0;i<dust.count;i++){
        const a=i*2.4, u=(i*.731)%1, v=(i*.319)%1;
        const s=radius*(.09+.16*u)*ease((t-.06-.18*v)/.68);
        const r=radius*(.48+.68*v)*ease(t/.98);
        place(dust,i,p.x+r*Math.cos(a),p.y+s*.36+t*t*(.5+u),p.z+r*Math.sin(a),s,s,s,a-t,a);
      }
      dust.instanceMatrix.needsUpdate=true;
    }
    crown.visible=waves.visible=burst&&t<1.25;
    if(crown.visible){
      crown.position.copy(p);crown.position.y-=2;
      crown.scale.set(radius*ease(t/.63),radius*1.43*ease(t/.42),radius*ease(t/.63));
      crown.rotation.y=t*.47;
      crown.material.opacity=clamp(1.25-t)**2;
      for(let i=0;i<3;i++){
        const r=radius*1.85*ease((t-i*.105)/1.25);
        place(waves,i,p.x,p.y+1+i*r*.13,p.z,r,r,3*r,1.57+.085*i,yaw);
      }
      waves.material.opacity=clamp(1-t*.81);
      waves.instanceMatrix.needsUpdate=true;
    }
    flare.visible=snap||burst&&t<.52||aim&&q===1&&t<1.73;
    if(flare.visible){
      const k=burst?1-t/.52:snap?t/.19:(1.73-t)*3;
      for(let i=0;i<2;i++)place(flare,i,p.x,p.y+(burst?3:lift),p.z,(burst?55:17)*k,.17*k,.18*k,0,yaw,i*.12);
      flare.instanceMatrix.needsUpdate=true;
    }
    scar.count=hits*3;
    for(let i=0;i<hits;i++){
      const a=path[i];
      for(let b=-1;b<=1;b++)place(scar,i*3+b+1,a.x+b*2.1*Math.cos(yaw),a.y+.12,a.z-b*2.1*Math.sin(yaw),
        b?.19:.43,.19,3.6,0,yaw+b*Math.sin(i*13)*.32);
    }
    scar.instanceMatrix.needsUpdate=true;
    scar.material.opacity=fade*.83;
    rocks.visible=!aim&&!snap;
    rocks.material.opacity=clamp(fade*3);
    sparks.material.opacity=fade;
    for(const {m,id,stone,a,u,v,w} of debris){
      if(aim||snap){
        if(stone)continue;
        const k=(u+age*.74)%1, angle=a+age*2+k*2;
        const r=size*(2.05-1.28*k)*collapse;
        place(m,id,p.x+r*Math.cos(angle)*Math.cos(yaw)+forward.x*(v-.5)*2,p.y+lift+r*Math.sin(angle),
          p.z-r*Math.cos(angle)*Math.sin(yaw)+forward.z*(v-.5)*2,.018,.014,.03+.28*k,0,yaw+1.57,-angle);
      }else{
        const h=burst?t:((u+age*1.8)%1)*.49;
        const origin=burst?p:path[Math.max(0,Math.floor(progress*total-h*8))];
        const speed=burst?radius*(.27+v*1.55):stone?4+v*10:6+v*17;
        const vy=burst?9+w*34:4+w*14;
        const r=h*speed, s=stone?(.12+.68*u)*(burst?1.5:.52):.035+.032*v;
        place(m,id,origin.x+r*Math.cos(a),origin.y+h*(vy-16*h),origin.z+r*Math.sin(a),
          s,stone?s*.72:s*17,s,stone?a+h*4:Math.atan2(speed,vy-32*h),1.57-a,stone?h*7:0);
      }
    }
    rocks.instanceMatrix.needsUpdate=sparks.instanceMatrix.needsUpdate=true;
    return fired;
  }
  return {update,cancel(){if(phase!=='idle')say('solarCancel',{});finish();},
    get blade(){return bladeMotion(phase,t,age);},get phase(){return phase;},get charge(){return q;},get shake(){return shake;},get fov(){return fov;},get dark(){return dark;},
    get debug(){return {phase,hits,q,visible:root.visible,point:p.toArray()};}};
}
