import * as T from 'three';
import {courierModel} from './courier-model.js';
import {landing,letterMagic} from './letter-magic.js';
import {letterSound} from './letter-sound.js';

const {sin,cos,PI}=Math;
const {smoothstep:step,lerp}=T.MathUtils;

export function messenger(scene,perch,height){
  const flight=new T.Group();flight.name='Starling post';scene.add(flight);
  const bird=new T.Group();bird.name='Star courier';flight.add(bird);
  const pose=courierModel(bird);
  const start=new T.Vector3(perch.x,height,-perch.d);
  // Meet the seal on the near face of the gatehouse. The rocky spur hides
  // the arch from the yard, so gain height before crossing the cliff edge.
  const gate=scene.getObjectByName('High bridge').localToWorld(new T.Vector3(-10.36,-13.56,-45.2));
  const curve=new T.CatmullRomCurve3([start,new T.Vector3(-27.55,height+.93,-297.68),
    new T.Vector3(-29.52,height+2.51,-300.21),new T.Vector3(-31.22,10.82,-306.13),
    new T.Vector3(-28,15.45,-314.6),new T.Vector3(-15,26,-322.75),
    new T.Vector3(-7.5,43,-332.2),new T.Vector3(-11,53.7,-346.5),gate]);
  const next=new T.Vector3(),dir=new T.Vector3(),tip=new T.Vector3(),point=new T.Vector3();
  const count=103,traces=new Float32Array(count*3),fades=new Float32Array(count);
  const geo=new T.BufferGeometry(),xyz=new T.BufferAttribute(traces,3),fade=new T.BufferAttribute(fades,1);
  geo.setAttribute('position',xyz);geo.setAttribute('fade',fade);
  const sparks=new T.Points(geo,new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`attribute float fade; varying float strength;
      void main(){
        strength=fade;vec4 p=modelViewMatrix*vec4(position,1.);
        gl_PointSize=clamp((89./max(.75,-p.z)+8.)*fade,1.25,25.);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`varying float strength;
      void main(){
        vec2 p=gl_PointCoord*2.-1.;float r=length(p);
        float core=pow(max(0.,1.-r),3.);
        float star=pow(max(0.,1.-abs(p.x*p.y)*22.),4.)*max(0.,1.-r);
        gl_FragColor=vec4(mix(vec3(.17,.83,1.),vec3(1.,.91,.46),strength),strength*(core+.78*star));
      }`
  }));
  sparks.name='Courier stardust';sparks.frustumCulled=false;flight.add(sparks);
  // Two tapered, fading ribbons follow the curve through the air. Their
  // width grows in world units as the courier crosses the distant cliffs.
  const streams=[-1,1].map(s=>{
    const g=new T.BufferGeometry(),idx=[],uv=[];
    const strip=new T.BufferAttribute(new Float32Array(65*3*3),3);
    for(let j=0;j<=64;j++){
      for(let i=0;i<3;i++){
        const q=j*3+i;uv.push(j/64,i/2);
        if(i&&j)idx.push(q-4,q-3,q,q-4,q,q-1);
      }
    }
    g.setAttribute('position',strip);g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);
    const amount={value:0};
    const m=new T.ShaderMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      uniforms:{amount,shade:{value:new T.Color(s<0?0x61eaff:0xffc564)}},
      vertexShader:`varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 st;uniform float amount;uniform vec3 shade;
        void main(){float f=max(0.,1.-abs(st.y*2.-1.));
          gl_FragColor=vec4(shade+.68*pow(f,8.),amount*pow(max(0.,1.-st.x),1.45)*(.48*f+1.47*pow(f,5.)));}`});
    const mesh=new T.Mesh(g,m);mesh.name='Courier light';mesh.frustumCulled=false;flight.add(mesh);
    return {s,strip,mesh,amount};
  });
  const map=document.createElement('canvas');map.width=map.height=128;
  const ctx=map.getContext('2d'),grad=ctx.createRadialGradient(64,64,0,64,64,64);
  for(const [k,c] of [[0,'#fff'],[.102,'#fff6b7'],[.32,'#90eaff66'],[1,'#59efff00']])grad.addColorStop(k,c);
  ctx.fillStyle=grad;ctx.fillRect(0,0,128,128);
  const halo=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(map),depthWrite:false,blending:T.AdditiveBlending}));
  halo.name='Courier beacon';flight.add(halo);
  const duration=8.2,settle=duration+2.5;
  const rest=landing(scene),magic=letterMagic(scene,rest.point),sound=letterSound();
  const paper=document.querySelector('#invitation');
  let elapsed=-1,clock=0,hand=-1,answer=-1,greeted=false,aim=0,owned=false;
  const inscription=paper.querySelector('#star-inscription'),promise=inscription.textContent;
  let starName='';
  const nearby=f=>Math.hypot(f.x-perch.x,f.z+perch.d)<4.6;
  const atBridge=f=>f.z< -363.4&&Math.abs(f.x+16.85)<2.6&&Math.abs(f.y-44.87)<1;
  const progress=t=>Math.min(1,Math.max(0,t-.26)/(duration-.26))**1.56;
  function reset(){
    elapsed=hand=answer=-1;greeted=owned=false;aim=0;
    if(paper.open)paper.close();
    bird.position.copy(start);bird.visible=true;sound.stop();magic.reset();
  }
  function open(){
    paper.querySelector('button').lastChild.textContent=hand>=0?'收好邀请函':'合上邀请函';
    paper.showModal();paper.scrollTop=0;sound.play('open');
  }
  function close(){
    if(!paper.open)return;
    paper.close();sound.play('fold');
    if(hand>=0){answer=0;owned=true;magic.trail.reset();sound.play('answer')}
    hand=-1;
  }
  paper.addEventListener('cancel',e=>{e.preventDefault();close()});
  paper.querySelector('form').addEventListener('submit',e=>{e.preventDefault();close()});
  function send(f){
    if(paper.open){close();return}
    if(hand>=0)return;
    if(nearby(f)){
      if(elapsed<0){sound.unlock();sound.play('send');elapsed=0}
      else if(elapsed>=duration+3.8){
        const keep=owned;reset();owned=keep;
        sound.unlock();sound.play('recall');
      }
    }else if(atBridge(f)&&elapsed>=settle){
      sound.unlock();
      if(answer>=0)open();
      else hand=0;
    }
  }
  function hint(f){
    if(paper.open||hand>=0)return '';
    if(elapsed>=settle&&atBridge(f)){
      if(answer>=0)return answer<1.72?'信上的星印飞向钟楼':
        answer<5.3?'星穹学院　 钟楼回应了你的来信':
        '<b>F</b> '+(starName?'再看星图':'观星，为初星命名')+'　 <b>I</b> 重读邀请函　 <b>W</b> 过桥　 <b>S</b> 下山';
      return '桥头信鸟　 <b>E</b> 接过回信　 <b>W</b> 过桥';
    }
    if(elapsed>=duration&&nearby(f)){
      if(answer>=0)return '已收到邀请函　 <b>I</b> 重读　 <b>E</b> 召回信鸟';
      return '信鸟已抵达桥头　 <b>W</b> 循光羽登山'+(elapsed>=duration+3.8?'　 <b>E</b> 召回':'');
    }
    return null;
  }
  function update(f,dt){
    clock+=dt;
    if(elapsed>=0)elapsed+=dt;
    if(answer>=0)answer+=dt;
    if(hand>=0&&!paper.open){
      hand+=dt;
      if(hand>=.74)open();
    }
    const waiting=elapsed>=settle;
    const distance=rest.point.distanceTo(f);
    if(elapsed>=0&&answer<0)magic.trail.update(f,dt,elapsed,sound.play);
    if(waiting&&answer<0&&distance<8.7&&!greeted){greeted=true;sound.play('greet')}
    aim=T.MathUtils.damp(aim,waiting&&answer<0&&!paper.open?step(-f.z,362.6,364.55)*(1-step(f.x,-16.85,-14)):0,4.7,dt);
    rest.group.visible=distance<62;
    flight.visible=waiting?distance<49:Math.hypot(f.x-perch.x,f.z+perch.d)<92;
    if(!flight.visible)return;
    if(waiting){
      bird.position.copy(rest.point);bird.rotation.set(0,rest.yaw,0);
      bird.visible=true;pose(-1,clock*2.64,0,0,0,0);
      for(const {mesh} of streams)mesh.visible=false;
      sparks.visible=halo.visible=false;
      return;
    }
    sparks.visible=true;
    const t=elapsed,k=step(t,0,.51),lift=step(t,.14,.48);
    const phase=clock*2.64,flap=(t-.15)*22.1+2.4*sin(t*1.64);
    const beat=1-.82*step(t,2.1,3.12)*(1-step(t,4.3,5.07));
    const cruising=t>=0&&t<duration;
    bird.visible=t<duration;
    if(cruising){
      curve.getPointAt(progress(t),bird.position);curve.getTangentAt(progress(t),dir);
      curve.getTangentAt(progress(t+.22),next);
      bird.rotation.set(k*Math.asin(dir.y)*.77,lerp(2.42,Math.atan2(-dir.x,-dir.z),k),
        k*T.MathUtils.clamp((next.x-dir.x)*1.6,-.48,.48),'YXZ');
      bird.position.y+=.076*cos(flap)*beat*lift-.074*sin(PI*step(t,0,.29));
    }else if(t<0){bird.position.copy(start);bird.rotation.set(0,2.42,0)}
    pose(t,phase,k,lift,flap,beat);
    if(!bird.visible)bird.position.copy(gate);
    const flash=step(t,duration-.32,duration)*(1-step(t,duration,duration+.84));
    halo.visible=t>.23&&t<duration+.85;
    halo.position.copy(bird.position);halo.position.y+=.22;
    halo.scale.setScalar(.84+progress(t)*3.21+flash*6.2);
    halo.material.opacity=.24+.47*step(t,1.1,4.2)+flash*.87;
    if(t>duration)halo.material.opacity*=1-step(t,duration+.12,duration+.84);
    for(const {s,strip,mesh,amount} of streams){
      mesh.visible=t>.27&&t<duration+1.65;
      if(!mesh.visible)continue;
      amount.value=step(t,.27,1.1)*(1-step(t,duration,duration+1.65));
      for(let j=0;j<=64;j++){
        const u=j/64,a=t-u*1.65,h=progress(a);
        curve.getPointAt(h,point);
        const r=(.058+.23*h)*(1-u*.65),b=s*(.11+.26*h);
        for(let i=0;i<3;i++)strip.setXYZ(j*3+i,point.x+b*cos(5*a),point.y+.18+b*sin(5*a)+(i-1)*r,point.z);
      }
      strip.needsUpdate=true;
    }
    for(let i=0;i<count;i++){
      const u=i/count,s=i*2.39996+clock*1.43;
      if(t<0){
        const v=(u+.19*clock)%1,r=.22+.107*sin(3*s);
        point.set(start.x+cos(s)*r,start.y+.78*v-.16,start.z+sin(s)*r);
        fades[i]=i%4===0?.39*sin(v*PI)**2:0;
      }else{
        curve.getPointAt(progress(t-u*1.29),point);
        const w=.046+.62*u;
        point.x+=cos(s)*w;point.z+=sin(s)*w;point.y+=sin(3*s)*w*.61-.32*u;
        fades[i]=(1-u)*(.47+.5*sin(s*6.7)**2)*(1-step(t,duration,duration+1.23));
      }
      point.toArray(traces,i*3);
    }
    xyz.needsUpdate=fade.needsUpdate=true;
  }
  return {update,reset,nearby,send,hint,close,
    get locked(){return hand>=0||paper.open},
    get state(){return paper.open?'reading':hand>=0?'receiving':answer>=0?'received':
      elapsed>=settle?'waiting':elapsed>=0?'flying':'idle'},
    get replyTime(){return answer},
    reread(){if(owned&&!paper.open){sound.unlock();open()}},
    // Standalone review link, equivalent to finishing the first flight.
    preview(received=false){elapsed=settle;if(received){owned=true;answer=6;sound.prepare()}},
    canObserve(f){return atBridge(f)&&answer>=5.3&&owned&&!paper.open},
    prepareChime:sound.prepare,
    chime(cue){sound.unlock();sound.play(cue)},
    get starName(){return starName},
    inscribe(name){
      starName=name;
      inscription.textContent=name?'初星「'+name+'」已载入星图。':promise;
    },
    present(camera){
      if(elapsed>=settle)magic.update(camera,clock,hand,answer);
    },
    get elapsed(){return elapsed},get duration(){return duration},get gate(){return gate},get position(){return bird.position},
    // Blend a look-up into guided travel only. Manual look always wins.
    follow(camera,f){
      if(elapsed<0)return;
      if(aim>.001){
        camera.rotation.y-=aim*(.16+.24*(1-step(camera.aspect,.55,1.5)));
        camera.rotation.x-=aim*.052;
      }
      const k=step(elapsed,.28,1.24)*(1-step(elapsed,duration+.21,duration+1.92))*
        (1-step(Math.hypot(f.x-perch.x,f.z+perch.d),5,11));
      if(!k)return;
      tip.copy(bird.position).sub(camera.position);
      camera.rotation.y=lerp(camera.rotation.y,2*PI+Math.atan2(-tip.x,-tip.z),k);
      camera.rotation.x=lerp(camera.rotation.x,Math.atan2(tip.y,Math.hypot(tip.x,tip.z))-.055,k);
    }
  };
}
