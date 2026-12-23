const $=s=>document.querySelector(s);
let root,travel=0,mixer,action,rest,route,clock=0,time=0,baseMeters=0,speed=1,framing='full',mode='idle';
const fixed=false;
const views={full:[.85,.995,0],boots:[.215,3.05,0],hold:[1.19,2.62,0]};
const loader=new GLTFLoader();
loader.parse(Uint8Array.from(atob($('#asset').textContent),c=>c.charCodeAt(0)).buffer,'',async g=>{
  model=g.scene;pivot.add(model);root=model.getObjectByName('Root');
  model.traverse(o=>{
    if(!o.isMesh)return;
    const name=o.material.name,kind=/^Atlas/.test(name)?8:/hands/.test(name)?7:/Skin/.test(name)?1:/Chestnut/.test(name)?2:/gold/.test(name)?3:/Linen|Twill/.test(name)?4:/Saddle/.test(name)?5:/Jade/.test(name)?6:0;
    o.frustumCulled=false;
    if(name==='Saddle'){
      const pos=o.geometry.attributes.position;
      o.userData.R=[];o.userData.L=[];
      for(let j=0;j<pos.count;j++)if(pos.getY(j)<.045)o.userData[pos.getX(j)<0?'R':'L'].push(j);
    }
    o.material=new T.ShaderMaterial({vertexShader:o.isSkinnedMesh?vs:solid,fragmentShader:fs,uniforms:{kind:{value:kind},hair:{value:kind===2?1:0},isolate},vertexColors:true,side:T.DoubleSide});
  });
  mixer=new T.AnimationMixer(model);
  const clip=g.animations[0];

  // Keep both actions in place so blending never pulls the book back to the origin.
  route=clip.tracks.find(t=>t.name==='Root.position').clone().createInterpolant();
  for(const track of clip.tracks.filter(t=>['Root.position','Atlas.position'].includes(t.name))){
    for(let i=0;i<track.times.length;i++)track.values[3*i+2]-=route.evaluate(track.times[i])[2];
  }
  const idle=await loader.parseAsync(Uint8Array.from(atob($('#idle').textContent),c=>c.charCodeAt(0)).buffer,'');
  action=mixer.clipAction(clip).play();
  rest=mixer.clipAction(idle.animations[0]).play();
  frameView('full');if(location.hash==='#demo'){demo=true;intent()}advance(0);paint();window.ready=true;
},e=>{throw e});
function frameView(id){
 framing=id;[focus,zoom,hand]=views[id];isolate.value=hand;
 turn=-bearing+(id==='boots'?-Math.PI/2:id==='hold'?-.33:-.88);tilt=id==='hold'?.08:id==='boots'?.135:.165;
 document.querySelectorAll('[data-focus]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.focus===id));
 dirty=true;
}
function paint(){
 drawRoute();const view=turn+bearing;
 const small=!window.clean&&(innerWidth<=850||innerHeight<=600);
 const widthFactor=framing==='full'?.465:framing==='hold'?1.03:1.63;
 const h=fixed?Math.max(1.28,(small?2.7:3.45)*innerHeight/innerWidth)*.995/zoom:1.015/zoom*Math.max(1,widthFactor*innerHeight/innerWidth,small?innerHeight/Math.max(125,innerHeight-202):1);
 const w=h*innerWidth/innerHeight,shift=window.clean?0:(small?-.044:.044)*h;
 plane.set(.5/w,.5/h);
 const offset=(framing==='hold'?.135:0);
 model.updateMatrixWorld(true);const shadows=[],depths=[],lifts=[];
 for(const side of ['R','L']){
   const ankle=model.getObjectByName('Foot_'+side),toe=model.getObjectByName('Toe_'+side);
   const mid=ankle.getWorldPosition(new T.Vector3()).lerp(toe.getWorldPosition(new T.Vector3()),.53);
   model.worldToLocal(mid);
   shadows.push(mid.x*Math.cos(view)+(mid.z-offset)*Math.sin(view));
   depths.push((mid.x*Math.sin(view)-(mid.z-offset)*Math.cos(view))*Math.sin(tilt));
   const sole=model.getObjectByName('Saddle');
   let height=1;
   const pt=new T.Vector3();
   for(const i of sole.userData[side])height=Math.min(height,sole.getVertexPosition(i,pt).y);
   lifts.push(T.MathUtils.smoothstep(height,0,.052));
 }
 feet.set(...shadows,.5+(shift-focus*Math.cos(tilt))/(2*h),1);
 ground.set(...depths,...lifts);
 course.set(here.x+offset*Math.sin(bearing),here.z+offset*Math.cos(bearing),turn,Math.sin(tilt));
 model.position.set(0,-focus,-offset);
 cam.position.z=fixed?4:2;cam.far=fixed?8:4;
 Object.assign(cam,{left:-w,right:w,top:h-shift,bottom:-h-shift});cam.updateProjectionMatrix();
 pivot.rotation.set(tilt,view,0,'XYZ');
 r.setRenderTarget(target);r.render(scene,cam);r.setRenderTarget(null);r.render(post,flat);dirty=false;
}

let auto=false,demo=false;
const held=new Set(),touch=new Map(),keys={KeyW:'go',KeyA:'left',KeyD:'right'};
const pressed=id=>held.has(id)||[...touch.values()].includes(id);
const moving=()=>pressed('go')||auto||demo;
const steer=()=>pressed('left')||pressed('right')?Number(pressed('left'))-Number(pressed('right')):Number(demo);
function intent(){
 for(const id of Object.values(keys))$('#'+id).setAttribute('aria-pressed',pressed(id));
 $('#auto').setAttribute('aria-pressed',auto||demo);
 $('#auto').textContent=auto||demo?'收步':'连续走';
 $('#demo').setAttribute('aria-pressed',demo);
 $('#demo').textContent=demo?'结束演示':'绕圈演示';
}
function cancel(){held.clear();touch.clear();auto=demo=false;intent()}
window.addEventListener('blur',cancel);
document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel()});
window.addEventListener('keydown',e=>{if(keys[e.code]&&!e.repeat){held.add(keys[e.code]);intent()}});
window.addEventListener('keyup',e=>{if(keys[e.code]){held.delete(keys[e.code]);intent()}});
for(const id of Object.values(keys)){
 const button=$('#'+id);
 button.onpointerdown=e=>{
  if(e.button!==0)return;
  touch.set(e.pointerId,id);button.setPointerCapture(e.pointerId);intent();
 };
 button.onpointerup=button.onpointercancel=button.onlostpointercapture=e=>{touch.delete(e.pointerId);intent()};
 button.oncontextmenu=e=>e.preventDefault();
 button.onkeydown=e=>{if(['Space','Enter'].includes(e.code)){e.preventDefault();touch.set('kbd',id);intent()}};
 button.onkeyup=button.onblur=e=>{if(e.type==='blur'||['Space','Enter'].includes(e.code)){touch.delete('kbd');intent()}};
}
$('#auto').onclick=()=>{auto=!(auto||demo);demo=false;intent()};
$('#demo').onclick=()=>{demo=!demo;auto=false;intent()};
$('#rate').onclick=()=>{speed=speed===1?.5:speed===.5?.25:1;$('#rate').textContent=speed+'×'};
document.querySelectorAll('[data-focus]').forEach(b=>b.onclick=()=>frameView(b.dataset.focus));
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{turn=+b.dataset.view-bearing;tilt=.139;dirty=true});
let original=[];
function advance(dt){
 // Short substeps keep a slow render frame from skipping a foot release.
 while(dt>1/60+1e-8){simulate(1/60);dt-=1/60}
 simulate(dt);
}
function simulate(dt){
 for(const [o,p,q] of original){o.position.copy(p);o.quaternion.copy(q)}
 clock=(clock+dt)%12;
 if(mode==='idle'&&moving()){mode='start';time=.81}
 if(mode!=='idle')time+=dt;
 // The same planted pose occurs at 2.55, 3.65 and 4.75 seconds.
 if(mode==='start'&&time>=2.55)mode='gate';
 if(mode==='walk'&&time>=3.65){time-=1.1;baseMeters+=1.23;mode='gate'}
 if(mode==='gate'){
   if(moving())mode='walk';
   else{mode='stop';time+=2.2;baseMeters-=2.46}
 }
 if(mode==='stop'&&time>=7.5){mode='idle';time=0;baseMeters+=4.10}
 const smooth=T.MathUtils.smoothstep;
 const weight=smooth(time,.81,1.17)*(1-smooth(time,6.64,7.5));
 action.time=time;rest.time=clock;
 action.setEffectiveWeight(weight);rest.setEffectiveWeight(1-weight);mixer.update(0);
 original=['Atlas','Hips','Spine','Head','Thigh_L','Shin_L','Foot_L','Thigh_R','Shin_R','Foot_R'].map(k=>{
  const o=node(k);return [o,o.position.clone(),o.quaternion.clone()];
 });
 const previous=travel;
 travel=baseMeters+route.evaluate(time)[2];
 follow(travel-previous,dt,steer());
 $('#meters').textContent=travel.toFixed(2)+' 米';
 $('#stage').textContent=mode==='idle'?'待机':mode==='stop'?(moving()?'收步后再走':time<6.1?'收步':'站稳'):!moving()?'准备收步':mode==='start'?'起步':Math.abs(bend)<.08?'行走':bend>0?'左转':'右转';
 dirty=true;
}
let last=performance.now();
function frame(t){
 if(window.ready&&!document.hidden&&!window.testing){advance(Math.min(.1,(t-last)/1000)*speed)}
 last=t;if(dirty&&window.ready)paint();requestAnimationFrame(frame)
}
requestAnimationFrame(frame);



