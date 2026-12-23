// build.mjs supplies the existing preview renderer and shaders.
import {choices,initial,wardrobe} from './costume.js';
const views={front:[0,.9,1.01,.78],angle:[-.45,.9,1.01,.83],side:[-Math.PI/2,.9,1.01,1.02],back:[Math.PI,.9,1.01,.8],face:[-.1,1.536,.36,.548],feet:[-Math.PI/2,.341,.44,1.03]};
const params=new URLSearchParams(location.search);
let solo=params.has('solo')||(!params.has('group')&&innerWidth<640),actors,kit,view,angle,zoom=1,dirty=true,last=0;
const range=$('input'),config={...initial};
function resize(){
 const w=canvas.clientWidth,h=canvas.clientHeight,scale=Math.min(2,devicePixelRatio*1.45,2560/Math.max(w,h));
 r.setPixelRatio(scale);r.setSize(w,h,false);target.setSize(canvas.width,canvas.height);
 pixel.set(1/canvas.width,1/canvas.height).multiplyScalar(Math.max(1.08,canvas.height/780));dirty=true;
}
function frame(key){
 view=Object.hasOwn(views,key)?key:'angle';angle=views[view][0];zoom=1;
 document.querySelectorAll('[data-view]').forEach(el=>el.setAttribute('aria-pressed',el.dataset.view===view));dirty=true;
}
function isolateOne(value){
 solo=value;document.body.classList.toggle('solo',solo);population.value=solo?1:4;
 $('#solo').setAttribute('aria-pressed',solo);$('#group').setAttribute('aria-pressed',!solo);
 actors.forEach((a,i)=>a.root.visible=!solo||i===3);zoom=1;resize();
}
function paint(){
 const [,focus,half,gap]=views[view],aspect=canvas.width/canvas.height;
 const minWidth=solo?gap*.5:2*gap*Math.max(1,canvas.clientWidth/1560);
 const h=Math.max(half/zoom,minWidth/aspect),w=h*aspect,spacing=w*.5*Math.min(1,1560/canvas.clientWidth);
 size.set(2*w,2*h);floor.value=focus;projection.value=Math.sin(angle);
 Object.assign(cam,{left:-w,right:w,top:h,bottom:-h});cam.updateProjectionMatrix();
 actors.forEach(({root,mode,action},i)=>{
  if(!root.visible)return;
  const column=solo?0:i;
  root.position.set(solo?0:(i-1.5)*spacing,-focus,0);root.rotation.y=angle;root.updateMatrixWorld(true);
  const phase=action.time/action.getClip().duration,walk=mode==='walk';
  const anchors=['L','R'].map(s=>root.getObjectByName('Foot_'+s).getWorldPosition(new T.Vector3()).lerp(root.getObjectByName('Toe_'+s).getWorldPosition(new T.Vector3()),.53).x-root.position.x);
  const lift=p=>1-.85*Math.sin(Math.PI*T.MathUtils.clamp((p-.574)/.426,0,1))**2;
  timing[column].set(walk?lift(phase):1,walk?lift((phase+.5)%1):1);
  feet[column].set(root.position.x,...anchors,walk?-phase*1.23*projection.value:0);
 });
 r.info.reset();r.setRenderTarget(target);r.render(scene,cam);r.setRenderTarget(null);r.render(post,flat);dirty=false;
 const action=actors[3].action;
 range.value=action.time;$('output').textContent=action.time.toFixed(2)+' s';
}
function pause(value){
 actors.forEach(a=>a.paused=value);$('#play').textContent=value?'继续':'暂停';dirty=true;
}
function move(mode){
 actors.forEach(a=>a.play(mode));range.max=actors[3].action.getClip().duration;pause(false);
 document.querySelectorAll('[data-move]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.move===mode));
}
function seek(seconds){
 pause(true);
 for(const a of actors){a.action.time=Math.min(seconds,a.action.getClip().duration-1e-7);a.mixer.update(0)}
 dirty=true;
}
function dressUp(next){
 Object.assign(config,next);kit.equip(config);
 for(const k of Object.keys(choices))$('select[name='+k+']').value=config[k];
 dirty=true;
}
function controls(){
 for(const [key,[title,options]] of Object.entries(choices)){
  const label=document.createElement('label'),name=document.createElement('span'),select=document.createElement('select');
  name.textContent=title;select.name=key;select.setAttribute('aria-label',title);
  for(const [id,value] of Object.entries(options))select.add(new Option(value,id));
  select.onchange=()=>dressUp({[key]:select.value});select.value=config[key];
  label.append(name,select);$('form').append(label);
 }
 $('#reset').onclick=()=>dressUp(initial);
 $('#solo').onclick=()=>isolateOne(true);$('#group').onclick=()=>isolateOne(false);
 document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{frame(b.dataset.view);history.replaceState(null,'','#'+view)});
 window.onhashchange=()=>frame(location.hash.slice(1));
 document.querySelectorAll('[data-move]').forEach(b=>b.onclick=()=>move(b.dataset.move));
 $('#play').onclick=()=>pause(!actors[3].paused);range.oninput=()=>seek(+range.value);
 window.onkeydown=e=>{if(e.code==='Space'&&!e.repeat&&e.target===document.body){e.preventDefault();pause(!actors[3].paused)}};
 let x;
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);x=e.clientX};
 canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId)){angle+=(e.clientX-x)*.012;x=e.clientX;dirty=true}};
 canvas.onwheel=e=>{e.preventDefault();zoom=T.MathUtils.clamp(zoom*Math.exp(-.001*e.deltaY),.65,2.4);dirty=true};
}
function animate(t){
 const dt=T.MathUtils.clamp((t-last)*.001,0,.1);last=t;
 if(!document.hidden){
  if(!actors[3].paused){actors.forEach(a=>a.step(dt));dirty=true}
  if(dirty)paint();
 }
 requestAnimationFrame(animate);
}
async function start(){
 const g=await new GLTFLoader().loadAsync('../npc-preview/shared.glb');
 actors=troupe(g);kit=wardrobe(actors);
 for(const a of actors){
  a.root.traverse(shade);scene.add(a.root);
  const el=document.createElement('div');el.className='who';el.style.setProperty('--tone',a.ink);
  el.innerHTML='<strong>'+a.name+'</strong><span>'+a.role+'</span>';$('section').append(el);
 }
 controls();frame(location.hash.slice(1));move('idle');isolateOne(solo);new ResizeObserver(resize).observe(canvas);
 paint();$('#loading').remove();
 if(params.has('test'))window.lab={g,r,actors,kit,config,choices,initial,dressUp,frame,paint,move,seek,pause,isolateOne};
 window.ready=true;last=performance.now();requestAnimationFrame(animate);
}
start().catch(e=>{$('#loading').textContent='加载失败，请用 5568 本地服务打开衣装室';console.error(e);throw e});
