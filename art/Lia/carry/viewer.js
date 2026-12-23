const $=s=>document.querySelector(s);
let id='full',atlas,meshes=[],turntable=false;
const looks={full:[.85,1.025,-.27,0,0,0],hold:[1.218,2.99,-.17,.08,.0,.138],
 left:[1.064,6.25,-.48,-.43,.052,.18],right:[1.165,5.58,.38,.15,-.071,.187],book:[1.19,4.91,-.26,.15,.005,.17]};
function setLook(key){
 id=key;[focus,zoom,turn,tilt]=looks[key];dirty=true;
 for(const o of meshes)o.visible=id!=='book'||o.userData.atlas;
 document.querySelectorAll('[data-focus]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.focus===key));
}
const loader=new GLTFLoader();
loader.parse(Uint8Array.from(atob($('#asset').textContent),c=>c.charCodeAt(0)).buffer,'',g=>{
 model=g.scene;pivot.add(model);atlas=model.getObjectByName('Atlas');
 model.traverse(o=>{
  if(!o.isMesh)return;
  meshes.push(o);o.frustumCulled=false;
  const name=o.material.name,kind=/hands/.test(name)?7:/Skin/.test(name)?1:/Chestnut/.test(name)?2:/gold/.test(name)?3:/Linen|Twill/.test(name)?4:/Saddle/.test(name)?5:/Jade/.test(name)?6:/Atlas/.test(name)?8:0;
  o.userData.atlas=name.startsWith('Atlas');
  o.material=new T.ShaderMaterial({vertexShader:o.isSkinnedMesh?vs:solid,fragmentShader:fs,
   uniforms:{kind:{value:kind},hair:{value:kind===2?1:0},isolate},vertexColors:true,side:T.DoubleSide});
 });
 const key=location.hash.slice(1);
 setLook(Object.hasOwn(looks,key)?key:'full');
 paint();window.ready=true;
},e=>{throw e});
function paint(){
 const narrow=!window.clean&&(innerWidth<=850||innerHeight<=620);
 const need=({full:.43,hold:1.08,book:.89,left:1.16,right:1.22})[id];
 const h=1.015/zoom*Math.max(1,need*innerHeight/innerWidth,narrow?innerHeight/Math.max(120,innerHeight-142):1);
 const w=h*innerWidth/innerHeight,shift=window.clean?0:(narrow?-.015:.013)*h;
 plane.set(.5/w,.5/h);
 feet.set(-.15*Math.cos(turn)+.05*Math.sin(turn),.15*Math.cos(turn)+.05*Math.sin(turn),.5+(shift-focus)/(2*h),id==='full'?Math.max(0,1-Math.abs(tilt)*9):0);
 model.position.set(-looks[id][4],-focus,-looks[id][5]);
 Object.assign(cam,{left:-w,right:w,top:h-shift,bottom:-h-shift});cam.updateProjectionMatrix();
 pivot.rotation.set(tilt,turn,0,'XYZ');
 r.setRenderTarget(target);r.render(scene,cam);r.setRenderTarget(null);r.render(post,flat);dirty=false;
}
function auto(b){turntable=b;$('#spin').textContent=b?'停止旋转':'自动旋转';$('#spin').setAttribute('aria-pressed',b)}
document.querySelectorAll('[data-focus]').forEach(b=>b.onclick=()=>{auto(false);setLook(b.dataset.focus)});
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{auto(false);turn=+b.dataset.view;tilt=0;dirty=true});
$('#spin').onclick=()=>auto(!turntable);
canvas.addEventListener('pointerdown',()=>auto(false));
let last=performance.now();
function frame(t){
 if(turntable&&model){turn+=Math.min(t-last,100)*.00057;dirty=true}
 last=t;if(model&&dirty)paint();requestAnimationFrame(frame)
}
requestAnimationFrame(frame);
window.shot=(key,a,b,z,f,x,d)=>{
 auto(false);setLook(key);
 turn=a??turn;tilt=b??tilt;zoom=z??zoom;focus=f??focus;
 const old=looks[id].slice();looks[id][4]=x??old[4];looks[id][5]=d??old[5];
 paint();looks[id]=old;
 return canvas.toDataURL('image/jpeg',.977).split(',')[1];
};
window.positions=()=>{
 model.updateMatrixWorld(true);const inv=model.matrixWorld.clone().invert(),joints={};
 model.traverse(o=>{if(o.isBone)joints[o.name]=o.getWorldPosition(new T.Vector3()).applyMatrix4(inv).toArray()});
 return joints;
};
