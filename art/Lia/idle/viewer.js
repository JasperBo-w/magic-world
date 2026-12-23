// Render the baked GLB with the same skinning and palette as the rig preview.
const $=s=>document.querySelector(s);
const range=$('input'),play=$('#play');
let mixer,action,duration,time=0,speed=1,playing=true,framing='full',meshes=[];
const views={full:[.86,1,0],face:[1.553,5.55,0],chest:[1.359,2.66,0],
 left:[.895,7.6,1],right:[.895,7.6,-1],boots:[.186,3.48,0]};
const loader=new GLTFLoader();
loader.parse(Uint8Array.from(atob($('#asset').textContent),c=>c.charCodeAt(0)).buffer,'',g=>{
  model=g.scene;pivot.add(model);
  meshes=[];
  model.traverse(o=>{
    if(!o.isMesh)return;
    meshes.push(o);
    const name=o.material.name,kind=/hands/.test(name)?7:/Skin/.test(name)?1:/Chestnut/.test(name)?2:/gold/.test(name)?3:/Linen|Twill/.test(name)?4:/Saddle/.test(name)?5:/Jade/.test(name)?6:0;
    o.userData.handPart=/hands|bishop/.test(name);
    o.frustumCulled=false;
    o.material=new T.ShaderMaterial({vertexShader:vs,fragmentShader:fs,uniforms:{kind:{value:kind},hair:{value:kind===2?1:0},isolate},vertexColors:true,side:T.DoubleSide});
  });
  mixer=new T.AnimationMixer(model);
  const clip=g.animations[0];
  duration=clip.duration;range.max=duration;
  action=mixer.clipAction(clip).play();
  const id=location.hash.slice(1);
  frameView(Object.hasOwn(views,id)?id:'full');
  seek(0);paint();window.ready=true;
},e=>{throw e});
function seek(t){
 time=t;action.time=Math.min(t,duration-1e-7);mixer.update(0);dirty=true;
 range.value=t;$('output').textContent=t.toFixed(1)+' / '+duration+' s';
}
function frameView(id){
 framing=id;[focus,zoom,hand]=views[id];isolate.value=hand;
 for(const o of meshes)o.visible=!hand||o.userData.handPart;
 turn=hand?-.87*hand:id==='face'?- .07:-.29;tilt=0;
 document.querySelectorAll('[data-focus]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.focus===id));
 dirty=true;
}
function paint(){
 const small=!window.clean&&(innerWidth<=850||innerHeight<=600);
 const widthFactor=hand?.71:framing==='face'?.94:framing==='full'?.41:.78;
 const h=1.015/zoom*Math.max(1,widthFactor*innerHeight/innerWidth,small?innerHeight/Math.max(125,innerHeight-142):1);
 const w=h*innerWidth/innerHeight,shift=window.clean?0:(small?-.044:.044)*h;
 plane.set(.5/w,.5/h);
 feet.set(-.153*Math.cos(turn)+.053*Math.sin(turn),.153*Math.cos(turn)+.053*Math.sin(turn),.5+(shift-focus)/(2*h),hand?0:Math.max(0,1-Math.abs(tilt)*9));
 model.position.set(-hand*.233,-focus,hand?-.039:0);
 Object.assign(cam,{left:-w,right:w,top:h-shift,bottom:-h-shift});cam.updateProjectionMatrix();
 pivot.rotation.set(tilt,turn,0,'XYZ');
 r.setRenderTarget(target);r.render(scene,cam);r.setRenderTarget(null);r.render(post,flat);dirty=false;
}
document.querySelectorAll('[data-focus]').forEach(b=>b.onclick=()=>frameView(b.dataset.focus));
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
window.shot=(t,id='full',a=-.25,z,f)=>{
 playback(false);frameView(id);turn=a;if(z)zoom=z;if(f)focus=f;seek(t);paint();
 return canvas.toDataURL('image/jpeg',.976).split(',')[1];
};
window.stateAt=t=>{
 playback(false);seek(t);model.updateMatrixWorld(true);
 const inv=model.matrixWorld.clone().invert(),joints={};
 model.traverse(o=>{if(o.isBone)joints[o.name]=o.getWorldPosition(new T.Vector3()).applyMatrix4(inv).toArray()});
 const blink=model.getObjectByName('Expression').morphTargetInfluences[0];
 return {joints,blink,duration};
};
