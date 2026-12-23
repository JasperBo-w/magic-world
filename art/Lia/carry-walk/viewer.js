// Render the baked GLB with the same skinning and palette as the rig preview.
const $=s=>document.querySelector(s);
const range=$('input'),play=$('#play');
let mixer,action,duration,time=0,speed=1,playing=true;
const looks={full:[.84,1.015,-.64,0,0,0],legs:[.555,1.59,-1.57,0,0,0],boots:[.215,3.05,-1.57,0,0,0],hold:[1.21,2.84,-.29,.08,.0,.138],
 left:[1.064,6.25,-.48,-.43,.052,.18],right:[1.165,5.58,.38,.15,-.071,.187]};
let id;
function setLook(key){
 id=key;[focus,zoom,turn,tilt]=looks[key];dirty=true;

 document.querySelectorAll('[data-focus]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.focus===key));
}
function applyViewLink(){
 const key=location.hash.slice(1);
 setLook(Object.hasOwn(looks,key)?key:'full');
 if(key==='side')turn=-Math.PI/2;
}
const loader=new GLTFLoader();
loader.parse(Uint8Array.from(atob($('#asset').textContent),c=>c.charCodeAt(0)).buffer,'',g=>{
 model=g.scene;pivot.add(model);
 model.traverse(o=>{
  if(!o.isMesh)return;
  o.frustumCulled=false;
  const name=o.material.name,kind=/hands/.test(name)?7:/Skin/.test(name)?1:/Chestnut/.test(name)?2:/gold/.test(name)?3:/Linen|Twill/.test(name)?4:/Saddle/.test(name)?5:/Jade/.test(name)?6:/Atlas/.test(name)?8:0;

  o.material=new T.ShaderMaterial({vertexShader:o.isSkinnedMesh?vs:solid,fragmentShader:fs,
   uniforms:{kind:{value:kind},hair:{value:kind===2?1:0},isolate},vertexColors:true,side:T.DoubleSide});
 });
  mixer=new T.AnimationMixer(model);
  const clip=g.animations[0];
  duration=+clip.duration.toFixed(2);range.max=duration;
  action=mixer.clipAction(clip).play();
  applyViewLink();
  window.addEventListener('hashchange',applyViewLink);
  seek(0);paint();window.ready=true;
},e=>{throw e});
function seek(t){
 time=t;action.time=Math.min(t,duration-1e-7);mixer.update(0);dirty=true;
 range.value=t;$('output').textContent=t.toFixed(2)+' / '+duration.toFixed(2)+' s';
}
function paint(){
 const small=!window.clean&&(innerWidth<=850||innerHeight<=600);
 const widthFactor=({full:.465,boots:1.63,legs:.86,left:1.22,right:1.28,hold:1.05})[id];
 const h=1.015/zoom*Math.max(1,widthFactor*innerHeight/innerWidth,small?innerHeight/Math.max(125,innerHeight-158):1);
 const w=h*innerWidth/innerHeight,shift=window.clean?0:(small?-.044:.044)*h;
 plane.set(.5/w,.5/h);
 const shadows=[];
 for(const side of ['R','L']){
   const ankle=model.getObjectByName('Foot_'+side),toe=model.getObjectByName('Toe_'+side);
   const mid=ankle.getWorldPosition(new T.Vector3()).lerp(toe.getWorldPosition(new T.Vector3()),.53);
   model.worldToLocal(mid);
   shadows.push(mid.x*Math.cos(turn)+mid.z*Math.sin(turn));
 }
 feet.set(...shadows,.5+(shift-focus)/(2*h),Math.max(0,1-Math.abs(tilt)*9));
 const lift=p=>Math.sin(Math.PI*T.MathUtils.clamp((p-.574)/.426,0,1))**2;
 ground.set(time/duration,Math.sin(turn),lift((time/duration+.5)%1),lift(time/duration));
 model.position.set(-looks[id][4],-focus,-looks[id][5]);
 Object.assign(cam,{left:-w,right:w,top:h-shift,bottom:-h-shift});cam.updateProjectionMatrix();
 pivot.rotation.set(tilt,turn,0,'XYZ');
 r.setRenderTarget(target);r.render(scene,cam);r.setRenderTarget(null);r.render(post,flat);dirty=false;
}
document.querySelectorAll('[data-focus]').forEach(b=>b.onclick=()=>setLook(b.dataset.focus));
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{turn=+b.dataset.view;tilt=0;dirty=true});
function playback(active){playing=active;play.textContent=active?'暂停':'播放'}
range.oninput=()=>{playback(false);seek(+range.value)};
play.onclick=()=>playback(!playing);
$('#rate').onclick=()=>{speed=speed===1?.5:speed===.5?.25:1;$('#rate').textContent=speed+'×'};
document.addEventListener('keydown',e=>{
 if(e.code==='Space'&&!e.repeat&&e.target===document.body){e.preventDefault();playback(!playing)}
});
let last=performance.now();
function frame(t){
 if(mixer&&playing&&!document.hidden)seek((time+Math.min(t-last,100)*.001*speed)%duration);
 last=t;if(dirty&&model)paint();requestAnimationFrame(frame)
}
requestAnimationFrame(frame);
window.shot=(t,id='full',a,z,f,tiltOverride)=>{
 playback(false);setLook(id);turn=a??turn;tilt=tiltOverride??tilt;if(z)zoom=z;if(f)focus=f;seek(t);paint();
 return canvas.toDataURL('image/jpeg',.976).split(',')[1];
};
window.stateAt=t=>{
 playback(false);seek(t);model.updateMatrixWorld(true);
 const inv=model.matrixWorld.clone().invert(),joints={};
 model.traverse(o=>{if(o.isBone||o.name==="Atlas")joints[o.name]=o.getWorldPosition(new T.Vector3()).applyMatrix4(inv).toArray()});
 const fold=model.getObjectByName('Twill').morphTargetInfluences[0];
 return {joints,fold,duration};
};
