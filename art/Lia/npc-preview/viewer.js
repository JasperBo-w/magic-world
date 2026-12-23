import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {troupe} from './actor.js';
const $=s=>document.querySelector(s),canvas=$('canvas');
const r=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});
r.info.autoReset=false;
const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.1,4);
cam.position.z=2;
const target=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1),samples:4});
const post=new T.Scene(),flat=new T.OrthographicCamera(-1,1,1,-1,0,1);
const pixel=new T.Vector2(),size=new T.Vector2(),feet=Array.from({length:3},()=>new T.Vector4()),timing=feet.map(()=>new T.Vector2());
const floor={value:0},projection={value:0};
post.add(new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
 uniforms:{source:{value:target.texture},zbuf:{value:target.depthTexture},pixel:{value:pixel},size:{value:size},feet:{value:feet},floorY:floor,projection,timing:{value:timing}},
 vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
 fragmentShader:`varying vec2 v;uniform sampler2D source,zbuf;uniform vec2 pixel,size,timing[3];uniform vec4 feet[3];uniform float floorY,projection;
 void main(){
  float d=texture2D(zbuf,v).r;vec3 c=texture2D(source,v).rgb;
  if(d>.99){
   c=vec3(.93869,.87962,.76815);
   vec2 q=(v-.5)*size;q.y+=floorY;
   float lamp=sin(v.y*3.14159);
   for(int i=0;i<3;i++){
    vec4 f=feet[i];float x=q.x-f.x;
    c+=vec3(.061,.084,.109)*lamp*exp(-x*x*3.);
    float shadow=.17*exp(-8.*x*x-480.*q.y*q.y);
    vec2 dx=vec2(x)-f.yz;
    vec2 contact=exp(-dx*dx*76.-q.y*q.y*3000.);
    shadow+=.3*dot(contact,timing[i]);
    float tick=abs(fract((x-f.w)/(.205*max(.15,abs(projection)))+.5)-.5);
    shadow+=smoothstep(.38,.87,abs(projection))*.23*(1.-smoothstep(.01,.01+fwidth(x)*6.,tick))*(1.-smoothstep(.002,.006,abs(q.y+.031)))*(1.-smoothstep(.32,.48,abs(x)));
    c*=1.-shadow*vec3(.81,1.,1.1);
   }
  }else{
   float edge=0.,ao=0.;
   for(int i=0;i<8;i++){
    float a=float(i)*.785398;vec2 dir=vec2(cos(a),sin(a));
    edge+=smoothstep(.002,.014,texture2D(zbuf,v+pixel*dir).r-d);
    for(int j=1;j<=3;j++){
     float dz=d-texture2D(zbuf,v+vec2(cos(a+float(j)),sin(a+float(j)))*float(j)*.009/size).r;
     ao+=smoothstep(.001,.006,dz)*(1.-smoothstep(.012,.031,dz));
    }
   }
   c=mix(c*(1.-ao*.019),vec3(.014,.004,.005),.91*smoothstep(.16,3.25,edge));
  }
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
 }`
})));
function shade(o){
 if(!o.isMesh)return;
 const name=o.material.name;
 const kind=!o.isSkinnedMesh?4:/hands/.test(name)?7:/Skin/.test(name)?1:/Chestnut/.test(name)?2:/gold/.test(name)?3:/Linen|Twill/.test(name)?4:/Saddle/.test(name)?5:/Jade/.test(name)?6:0;
 o.frustumCulled=false;
 o.material=new T.ShaderMaterial({vertexShader:o.isSkinnedMesh?vs:rigid,fragmentShader:fs,uniforms:{kind:{value:kind},hair:{value:+(kind===2)},isolate:{value:0}},vertexColors:true,side:T.DoubleSide});
}
const views={front:[0,.9,1.02,.84],angle:[-.48,.9,1.02,.85],side:[-Math.PI/2,.9,1.02,1.04],back:[Math.PI,.9,1.02,.84],face:[-.14,1.535,.37,.54],feet:[-Math.PI/2,.35,.465,1.04]};
let actors=[],view='angle',angle,zoom=1,dirty=true,last=0;
function resize(){
 const w=canvas.clientWidth,h=canvas.clientHeight;
 const ratio=Math.min(2,devicePixelRatio*1.4,2400/Math.max(w,h));
 r.setPixelRatio(ratio);r.setSize(w,h,false);target.setSize(canvas.width,canvas.height);
 pixel.set(1/canvas.width,1/canvas.height).multiplyScalar(Math.max(1.07,canvas.height/780));dirty=true;
}
new ResizeObserver(resize).observe(canvas);resize();
function frame(id){
 view=Object.hasOwn(views,id)?id:'angle';angle=views[view][0];zoom=1;dirty=true;
 document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.view===view));
}
function paint(){
 const [,focus,half,gap]=views[view],ratio=canvas.width/canvas.height;
 const h=Math.max(half/zoom,1.5*gap/ratio*Math.max(1,canvas.clientWidth/1320)),w=h*ratio;
 const spacing=w*2/3*Math.min(1,1320/canvas.clientWidth);
 size.set(2*w,2*h);floor.value=focus;projection.value=Math.sin(angle);
 Object.assign(cam,{left:-w,right:w,top:h,bottom:-h});cam.updateProjectionMatrix();
 actors.forEach(({root,mode,action},i)=>{
  root.position.set((i-1)*spacing,-focus,0);root.rotation.y=angle;root.updateMatrixWorld(true);
  const phase=action.time/action.getClip().duration,walk=mode==='walk';
  const anchors=['L','R'].map(s=>root.getObjectByName('Foot_'+s).getWorldPosition(new T.Vector3()).lerp(root.getObjectByName('Toe_'+s).getWorldPosition(new T.Vector3()),.53).x-root.position.x);
  const lift=p=>1-.85*Math.sin(Math.PI*T.MathUtils.clamp((p-.574)/.426,0,1))**2;
  timing[i].set(walk?lift(phase):1,walk?lift((phase+.5)%1):1);
  feet[i].set(root.position.x,...anchors,walk?-phase*1.23*projection.value:0);
 });
 r.info.reset();r.setRenderTarget(target);r.render(scene,cam);r.setRenderTarget(null);r.render(post,flat);dirty=false;
}
function update(){
 actors.forEach((a,i)=>{
  const el=$('section').children[i];
  el.querySelectorAll('[data-move]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.move===a.mode));
  el.querySelector('.pause').textContent=a.paused?'继续':'暂停';
 });
 $('[data-all=pause]').textContent=actors.every(a=>a.paused)?'全部继续':'全部暂停';dirty=true;
}
function all(mode){
 const freeze=actors.some(a=>!a.paused);
 actors.forEach(a=>{if(mode==='pause')a.paused=freeze;else a.play(mode)});update();
}
function animate(t){
 const dt=Math.min((t-last)*.001,.1);last=t;
 if(!document.hidden){
  if(actors.some(a=>!a.paused)){actors.forEach(a=>a.step(dt));dirty=true}
  if(dirty)paint();
 }
 requestAnimationFrame(animate);
}
async function start(){
 const g=await new GLTFLoader().loadAsync('./shared.glb');actors=troupe(g);
 actors.forEach((a,i)=>{
  a.root.traverse(shade);scene.add(a.root);
  const card=document.createElement('article');card.style.setProperty('--ink',a.ink);
  card.innerHTML='<div class="who"><strong>'+a.name+'</strong><em>'+a.role+'</em></div><div class="group"><button data-move="idle">待机</button><button data-move="walk">行走</button><button class="pause">暂停</button></div>';
  card.setAttribute('aria-label',a.name);$('section').append(card);
  card.querySelectorAll('button').forEach(b=>b.onclick=()=>{
   if(b.dataset.move)a.play(b.dataset.move);else a.paused=!a.paused;update();
  });
  a.step([0,3.4,7.2][i]);
 });
 document.querySelectorAll('[data-all]').forEach(b=>b.onclick=()=>all(b.dataset.all));
 document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{frame(b.dataset.view);history.replaceState(null,'','#'+view)});
 window.onhashchange=()=>frame(location.hash.slice(1));
 window.onkeydown=e=>{if(e.code==='Space'&&!e.repeat&&e.target===document.body){e.preventDefault();all('pause')}};
 let x;
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);x=e.clientX};
 canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId)){angle+=(e.clientX-x)*.012;x=e.clientX;dirty=true}};
 canvas.onwheel=e=>{e.preventDefault();zoom=T.MathUtils.clamp(zoom*Math.exp(-.001*e.deltaY),.7,2.4);dirty=true};
 frame(location.hash.slice(1));update();resize();paint();$('#loading').remove();
 if(location.search.includes('test'))window.lab={actors,g,r,paint,frame,all,update};
 window.ready=true;last=performance.now();requestAnimationFrame(animate);
}
start().catch(e=>{$('#loading').textContent='加载失败，请通过 5568 预览服务打开';console.error(e);throw e});
