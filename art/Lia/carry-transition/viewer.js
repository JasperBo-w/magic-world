// Render the baked GLB with the same skinning and palette as the rig preview.
const $=s=>document.querySelector(s);
const range=$('input'),play=$('#play');
let fixed=false,root,travel=0,mixer,action,duration,time=0,speed=1,playing=true,framing='full';
const views={full:[.85,.995,0],boots:[.215,3.05,0],hold:[1.19,2.62,0]};
const loader=new GLTFLoader();
loader.parse(Uint8Array.from(atob($('#asset').textContent),c=>c.charCodeAt(0)).buffer,'',g=>{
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
  duration=+clip.duration.toFixed(2);range.max=duration;
  action=mixer.clipAction(clip).play();
  applyViewLink();window.addEventListener('hashchange',applyViewLink);
  paint();window.ready=true;
},e=>{throw e});
function applyViewLink(){
 const id=location.hash.slice(1);
 setFixed(id==='fixed');
 if(Object.hasOwn(views,id))frameView(id);
 if(id==='side')turn=-Math.PI/2;
 if(id==='start'||id==='stop'){seek(id==='start'?.91:4.52);playback(true)}
 else seek(time);
}
function seek(t){
 time=t;action.time=Math.min(t,duration-1e-7);mixer.update(0);dirty=true;
 travel=root.position.z;
 $('#meters').textContent=travel.toFixed(2)+' / 4.10 米';
 $('#stage').textContent=t<1.02?'待机':t<1.435?'移重':t<2.55?'起步':t<4.75?'行走':t<5.38?'减速':t<6.04?'收脚':t<6.65?'站稳':'待机';
 range.value=t;$('output').textContent=t.toFixed(2)+' / '+duration.toFixed(2)+' s';
}
function frameView(id){
 framing=id;[focus,zoom,hand]=views[id];isolate.value=hand;
 turn=id==='boots'?-Math.PI/2:id==='hold'?-.33:-.88;tilt=id==='hold'?.08:0;
 document.querySelectorAll('[data-focus]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.focus===id));
 dirty=true;
}
function paint(){
 const small=!window.clean&&(innerWidth<=850||innerHeight<=600);
 const widthFactor=framing==='full'?.465:framing==='hold'?1.03:1.63;
 const h=fixed?Math.max(1.28,(small?2.7:3.45)*innerHeight/innerWidth)*.995/zoom:1.015/zoom*Math.max(1,widthFactor*innerHeight/innerWidth,small?innerHeight/Math.max(125,innerHeight-202):1);
 const w=h*innerWidth/innerHeight,shift=window.clean?0:(small?-.044:.044)*h;
 plane.set(.5/w,.5/h);
 const offset=fixed?2.05:travel+(framing==='hold'?.135:0);
 model.updateMatrixWorld(true);const shadows=[],lifts=[];
 for(const side of ['R','L']){
   const ankle=model.getObjectByName('Foot_'+side),toe=model.getObjectByName('Toe_'+side);
   const mid=ankle.getWorldPosition(new T.Vector3()).lerp(toe.getWorldPosition(new T.Vector3()),.53);
   model.worldToLocal(mid);
   shadows.push(mid.x*Math.cos(turn)+(mid.z-offset)*Math.sin(turn));
   const sole=model.getObjectByName('Saddle');
   let height=1;
   const pt=new T.Vector3();
   for(const i of sole.userData[side])height=Math.min(height,sole.getVertexPosition(i,pt).y);
   lifts.push(T.MathUtils.smoothstep(height,0,.052));
 }
 feet.set(...shadows,.5+(shift-focus)/(2*h),Math.max(0,1-Math.abs(tilt)*9));
 ground.set(offset/1.23,Math.sin(turn),...lifts);
 model.position.set(0,-focus,-offset);
 cam.position.z=fixed?4:2;cam.far=fixed?8:4;
 Object.assign(cam,{left:-w,right:w,top:h-shift,bottom:-h-shift});cam.updateProjectionMatrix();
 pivot.rotation.set(tilt,turn,0,'XYZ');
 r.setRenderTarget(target);r.render(scene,cam);r.setRenderTarget(null);r.render(post,flat);dirty=false;
}
function setFixed(value){
 fixed=value;$('#track').setAttribute('aria-pressed',value);
 frameView('full');if(value){turn=-Math.PI/2;document.querySelector('[data-focus=full]').setAttribute('aria-pressed','false')}if(!playing)playback(false);
}
$('#track').onclick=()=>setFixed(!fixed);
document.querySelectorAll('[data-jump]').forEach(b=>b.onclick=()=>{seek(+b.dataset.jump);playback(true)});
document.querySelectorAll('[data-focus]').forEach(b=>b.onclick=()=>{if(fixed)setFixed(false);frameView(b.dataset.focus)});
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{turn=+b.dataset.view;tilt=0;dirty=true});
function playback(active){playing=active;play.textContent=active?'暂停':(fixed&&time>=duration?'重播':'播放')}
range.oninput=()=>{seek(+range.value);playback(false)};
play.onclick=()=>{if(time>=duration)seek(0);playback(!playing)};
$('#rate').onclick=()=>{speed=speed===1?.5:speed===.5?.25:1;$('#rate').textContent=speed+'×'};
document.addEventListener('keydown',e=>{
 if(e.code==='Space'&&!e.repeat&&e.target===document.body){e.preventDefault();play.click()}
});
let last=performance.now();
function frame(t){
 if(mixer&&playing&&!document.hidden){
   const next=time+Math.min(t-last,100)*.001*speed;
   if(fixed&&next>=duration){seek(duration);playback(false)}
   else seek(next%duration);
 }
 last=t;if(dirty&&model)paint();requestAnimationFrame(frame)
}
requestAnimationFrame(frame);
window.shot=(t,id='full',a=-.25,z,f)=>{
 playback(false);setFixed(id==='fixed');if(!fixed)frameView(id);turn=a;if(z)zoom=z;if(f)focus=f;seek(t);paint();
 return canvas.toDataURL('image/jpeg',.976).split(',')[1];
};
window.stateAt=t=>{
 playback(false);seek(t);model.updateMatrixWorld(true);
 const inv=model.matrixWorld.clone().invert(),joints={};
 model.traverse(o=>{if(o.isBone||o.name==='Atlas')joints[o.name]=o.getWorldPosition(new T.Vector3()).applyMatrix4(inv).toArray()});
 const fold=model.getObjectByName('Twill').morphTargetInfluences[0];
 return {joints,fold,duration};
};
