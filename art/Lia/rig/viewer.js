import poses from './poses.json';
// The renderer, post pass and material fragment shader are shared with ../full/viewer.js.
const vs=`
#include <common>
#include <skinning_pars_vertex>
uniform float hair;
varying vec3 N,C,P;
void main(){
  vec3 objectNormal=normal;
  vec3 transformed=position;
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <skinning_vertex>
  N=normalMatrix*objectNormal;
  C=color.rgb;P=position;
  if(hair>0.5)P.y-=1.4796;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(transformed,1.);
}`;
const $=s=>document.querySelector(s);
const hud=document.createElement('canvas');
hud.style.cssText='position:fixed;inset:0;pointer-events:none;width:100%;height:100%';
canvas.after(hud);
const ctx=hud.getContext('2d'),records=new Map(),meshes=[];
let mode='reach',amount=1,playing=false,overlay=false,phase=0;
const range=$('input'),play=$('#play');
const loader=new GLTFLoader();
loader.parse(Uint8Array.from(atob($('#asset').textContent),c=>c.charCodeAt(0)).buffer,'',g=>{
  model=g.scene;pivot.add(model);
  model.updateMatrixWorld(true);
  model.traverse(o=>{
    if(o.isBone)records.set(o.name,{bone:o,rest:o.quaternion.clone(),basis:o.getWorldQuaternion(new T.Quaternion())});
    if(!o.isMesh)return;
    meshes.push(o);
    const name=o.material.name,kind=/hands/.test(name)?7:/Skin/.test(name)?1:/Chestnut/.test(name)?2:/gold/.test(name)?3:/Linen|Twill/.test(name)?4:/Saddle/.test(name)?5:/Jade/.test(name)?6:0;
    o.userData.handPart=/hands|bishop/.test(name);
    o.frustumCulled=false;
    o.material=new T.ShaderMaterial({vertexShader:vs,fragmentShader:fs,uniforms:{kind:{value:kind},hair:{value:kind===2?1:0},isolate},vertexColors:true,side:T.DoubleSide});
  });
  const id=location.hash.slice(1);
  select(Object.hasOwn(poses,id)?id:'reach');
  paint();window.ready=true;
},e=>{throw e});
function applyPose(){
  for(const [key,{bone,rest,basis}] of records){
    const def=poses[mode][key];
    bone.quaternion.copy(rest);
    if(!def)continue;
    const axis=new T.Vector3(...def.slice(0,3)).normalize().applyQuaternion(basis.clone().invert());
    bone.quaternion.multiply(new T.Quaternion().setFromAxisAngle(axis,def[3]*amount*Math.PI/180));
  }
  range.value=Math.round(amount*100);$('output').textContent=range.value+'%';
  dirty=true;
}
function stop(){
  playing=false;play.textContent='往复演示';play.setAttribute('aria-pressed',false);
}
function detail(b){
  hand=Number(b);isolate.value=hand;
  for(const o of meshes)o.visible=!hand||o.userData.handPart;
  focus=b?.905:.86;zoom=b?8.45:1;turn=b?2.25*hand:mode==='step'?-1.03:-.36;tilt=0;
  document.querySelectorAll('[data-hand]').forEach(btn=>btn.setAttribute('aria-pressed',+btn.dataset.hand===hand));
  dirty=true;
}
function select(id){
  stop();mode=id;amount=1;detail(false);
  if(id==='bend')turn=-.69;
  if(id==='look')turn=.19;
  if(id==='curl')detail(true);
  play.disabled=range.disabled=id==='rest';
  document.querySelectorAll('[data-pose]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.pose===id));
  applyPose();
}
function drawBones(){
  if(hud.width!==canvas.width||hud.height!==canvas.height){hud.width=canvas.width;hud.height=canvas.height}
  ctx.clearRect(0,0,hud.width,hud.height);
  if(!overlay)return;
  const d=hud.width/innerWidth;ctx.setTransform(d,0,0,d,0,0);
  const project=v=>{v.project(cam);return [(v.x+1)*innerWidth/2,(1-v.y)*innerHeight/2]};
  const links=[],points=[];
  for(const [name,{bone}] of records){
    if(name==='Root'||(hand&&(!name.endsWith(hand>0?'_L':'_R')||!/^Hand|^Index|^Middle|^Ring|^Pinky|^Thumb/.test(name))))continue;
    const p=project(bone.getWorldPosition(new T.Vector3()));
    points.push(p);
    if(bone.parent.isBone&&bone.parent.name!=='Root')links.push([p,project(bone.parent.getWorldPosition(new T.Vector3()))]);
    if(/3_[LR]$|^Head$|^Toe_/.test(name)){
      const length=name==='Head'?.179:name.startsWith('Toe')?.067:.021;
      links.push([p,project(bone.localToWorld(new T.Vector3(0,length,0)))]);
    }
  }
  ctx.lineCap='round';ctx.lineJoin='round';
  ctx.beginPath();for(const [a,b] of links){ctx.moveTo(...a);ctx.lineTo(...b)}
  ctx.lineWidth=5;ctx.strokeStyle='#133b3ddb';ctx.stroke();ctx.lineWidth=2;ctx.strokeStyle='#82ede4';ctx.stroke();
  for(const p of points){
    ctx.beginPath();ctx.arc(...p,3.3,0,Math.PI*2);ctx.fillStyle='#ffe3a3';ctx.fill();ctx.strokeStyle='#1c4346';ctx.lineWidth=1.5;ctx.stroke();
  }
}
function paint(){
  const small=!window.clean&&(innerWidth<=900||innerHeight<=580);
  const h=1.015/zoom*Math.max(1,(hand?.69:mode==='reach'?.72:.44)*innerHeight/innerWidth,small?innerHeight/Math.max(125,innerHeight-142):1);
  const w=h*innerWidth/innerHeight,shift=window.clean?0:(small?-.045:.04)*h;
  plane.set(.5/w,.5/h);
  feet.set(-.153*Math.cos(turn)+.053*Math.sin(turn),.153*Math.cos(turn)+.053*Math.sin(turn),.5+(shift-focus)/(2*h),hand?0:Math.max(0,1-Math.abs(tilt)*9));
  model.position.set(-hand*.268,-focus,hand?-.021:0);
  Object.assign(cam,{left:-w,right:w,top:h-shift,bottom:-h-shift});cam.updateProjectionMatrix();
  pivot.rotation.set(tilt,turn,0,'XYZ');
  r.setRenderTarget(target);r.render(scene,cam);r.setRenderTarget(null);r.render(post,flat);
  drawBones();dirty=false;
}
document.querySelectorAll('[data-pose]').forEach(b=>b.onclick=()=>select(b.dataset.pose));
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{turn=+b.dataset.view;tilt=0;dirty=true});
document.querySelectorAll('[data-hand]').forEach(b=>b.onclick=()=>{
  if(mode!=='curl')select('curl');
  detail(+b.dataset.hand);
});
$('#reset').onclick=()=>detail(false);
$('#bones').onclick=()=>{overlay=!overlay;$('#bones').setAttribute('aria-pressed',overlay);dirty=true};
range.oninput=()=>{stop();amount=+range.value/100;applyPose()};
play.onclick=()=>{
  if(playing)return stop();
  playing=true;phase=Math.acos(2*amount-1);play.textContent='暂停演示';play.setAttribute('aria-pressed',true);
};
canvas.onpointerdown=e=>{drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId)};
canvas.onpointermove=e=>{if(!drag)return;turn+=(e.clientX-drag[0])*.009;tilt=T.MathUtils.clamp(tilt+(e.clientY-drag[1])*.007,-1.36,1.36);drag=[e.clientX,e.clientY];dirty=true};
canvas.onpointerup=canvas.onpointercancel=()=>drag=null;
canvas.onwheel=e=>{
 const prev=zoom;zoom=T.MathUtils.clamp(zoom*Math.exp(-e.deltaY*.001),hand?5:.8,hand?15:5);
 focus=T.MathUtils.clamp(focus+2.03*(.5-e.clientY/innerHeight)*(1/prev-1/zoom),.1,1.58);
 if(zoom<=1.02)focus=.86;dirty=true
};
let last=performance.now();
function frame(t){
 if(playing){phase+=Math.min(t-last,75)*.002;amount=.5+.5*Math.cos(phase);applyPose()}
 last=t;if(dirty&&model)paint();requestAnimationFrame(frame)
}
requestAnimationFrame(frame);
window.shot=(id,a,show=false,close=false,t=1,z,f)=>{
  select(id);detail(close);amount=t;applyPose();turn=a;overlay=show;
  if(z)zoom=z;if(f)focus=f;paint();
  return [canvas,hud].map(c=>c.toDataURL('image/png').split(',')[1]);
};
window.probe=(id,t)=>{
  select(id);detail(false);amount=t;applyPose();paint();
  const inv=model.matrixWorld.clone().invert(),joints={};
  for(const [name,{bone}] of records)joints[name]=bone.getWorldPosition(new T.Vector3()).applyMatrix4(inv).toArray();
  return joints;
};
