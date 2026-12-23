import * as T from 'three';
import {loadForeground} from './foreground.js';
import {Walker} from '../player.js';
import {loadSolarBlade} from '../solar-blade.js';
import {Batch,materials} from './masonry.js';
import {bridge,citadel} from './citadel.js';
import {sky,valley} from './valley.js';
import {center,start,finish,level,pathWorld,trail} from './trail.js';
import {traveller} from './traveller.js';
import {morningSun,valleyLight} from './light.js';

const loading=document.querySelector('#load'),hint=document.querySelector('#keys'),end=document.querySelector('#end');
const params=new URLSearchParams(location.search);
async function mount(){
  const scene=new T.Scene();
  const camera=new T.PerspectiveCamera(61,1,.2,1950);
  const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance',reversedDepthBuffer:true});
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.12;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
  const canvas=renderer.domElement;document.body.append(canvas);
  function resize(){
    camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
    // Preserve the display grid through UHD. Do not lower it while moving.
    const pixels=Math.max(1,innerWidth*innerHeight);
    renderer.setPixelRatio(Math.min(devicePixelRatio,Math.sqrt(8388608/pixels),
      renderer.capabilities.maxTextureSize/Math.max(innerWidth,innerHeight)));
    renderer.setSize(innerWidth,innerHeight);
  }
  resize();addEventListener('resize',resize);
  const sun=new T.DirectionalLight(0xffdfac,8.6);
  sun.target.position.set(54,7,-126);
  sun.position.copy(sun.target.position).addScaledVector(morningSun,346);
  sun.castShadow=true;
  sun.shadow.mapSize.set(4096,4096);
  Object.assign(sun.shadow.camera,{left:-174,right:174,bottom:-126,top:126,near:62,far:575});
  sun.shadow.camera.updateProjectionMatrix();
  // PCF adds this offset to the receiver before the depth comparison.
  sun.shadow.bias=renderer.capabilities.reversedDepthBuffer ? .00012 : -.00012;
  sun.shadow.normalBias=.071;
  sun.shadow.radius=1.5;
  const fill=new T.HemisphereLight(0xc5ddff,0xb29c83,2.08);
  // Warm indirect light from the open valley on the shaded faces of the bridge.
  const bounce=new T.DirectionalLight(0xffe4bd,1.02);
  bounce.position.set(-.54,.17,.86);
  scene.add(sun,sun.target,fill,bounce);
  // Select the existing original player before the avatar module reads its URL.
  if(!params.has('nocturne')){
    const url=new URL(location.href);url.searchParams.set('nocturne','');history.replaceState(null,'',url);
  }
  const [mats,avatar,skyMap,foreground]=await Promise.all([materials(),Promise.all([import('../avatar.js'),loadSolarBlade()])
    .then(([mod])=>mod.createAvatar({scene})),sky(scene),loadForeground()]);
  const mantle=traveller(avatar,scene);
  const cliffs=valley(scene,mats),wind=trail(scene,mats,foreground,skyMap);
  const masonry=new Batch(3.4),detail=new Batch();
  const dressed=new Batch(9.8),carving=new Batch(2.4);
  const procession=bridge(dressed,carving,scene,mats.plain);
  dressed.mesh(mats.ashlar,scene).name='viaduct';
  carving.mesh(mats.carving,scene).name='tracery';
  const astrolabe=citadel(scene,mats.plain,detail,masonry);
  masonry.mesh(mats.wall,scene).name='bridge';detail.mesh(mats.plain,scene).name='towers';
  const walker=new Walker(pathWorld),held=new Set();
  const motion={look:new T.Vector2(),move:new T.Vector2(),sprint:false};
  let third=!params.has('first'),drag=null,elapsed=0,timeout;
  function reset(){
    held.clear();walker.place(center(start),-start,Math.PI);walker.pitch=.008;
    motion.look.set(0,0);avatar.body.position.copy(walker.feet);
  }
  function showHint(){
    clearTimeout(timeout);hint.hidden=false;hint.classList.remove('fade');
    timeout=setTimeout(()=>hint.classList.add('fade'),5200);
  }
  reset();
  addEventListener('keydown',e=>{
    if(e.repeat)return;
    held.add(e.code);
    if(e.code==='KeyV')third=!third;
    if(e.code==='KeyR')reset();
    if(e.code==='KeyH')hint.classList.contains('fade')?showHint():hint.classList.add('fade');
    if(e.code.startsWith('Arrow'))e.preventDefault();
  });
  addEventListener('keyup',e=>held.delete(e.code));
  addEventListener('blur',()=>{held.clear();drag=null;motion.look.set(0,0)});
  canvas.addEventListener('pointerdown',e=>{
    drag={id:e.pointerId,x:e.clientX,y:e.clientY}; canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove',e=>{
    if(!drag||e.pointerId!==drag.id)return;
    motion.look.x+=(e.clientX-drag.x)*.003;motion.look.y+=(e.clientY-drag.y)*.0026;
    drag.x=e.clientX;drag.y=e.clientY;
  });
  canvas.addEventListener('lostpointercapture',()=>drag=null);
  canvas.addEventListener('contextmenu',e=>e.preventDefault());
  const dir=new T.Vector3(),right=new T.Vector3(),aim=new T.Vector3(),desired=new T.Vector3();
  function view(){
    const f=walker.feet;
    walker.look(camera);
    if(!third){avatar.body.visible=false;return}
    camera.getWorldDirection(dir);
    right.set(-dir.z,0,dir.x).normalize();
    aim.copy(f);aim.y+=1.59;
    // Pull the boom in while looking across a pier or under the arch.
    const reveal=1-T.MathUtils.smoothstep(-f.z,8,26);
    desired.copy(aim).addScaledVector(dir,-5.28-.35*reveal).addScaledVector(right,2.02+.66*reveal);
    desired.y+=1.22+.09*reveal;
    const c=center(-desired.z);
    desired.x=T.MathUtils.lerp(desired.x,T.MathUtils.clamp(desired.x,c-2.16,c+2.26+.49*reveal),
      T.MathUtils.smoothstep(Math.abs(dir.z),.68,.93));
    let ratio=1;
    for(let i=1;i<=32;i++){
      const a=i/32, x=T.MathUtils.lerp(aim.x,desired.x,a),z=T.MathUtils.lerp(aim.z,desired.z,a),
        y=T.MathUtils.lerp(aim.y,desired.y,a);
      if(y<level(-z)+.72 || (Math.abs(z)<1.55&&(x< -3.16||y>5.7)) ||
        (Math.abs(z+49)<2.59&&(Math.abs(x+11+.17*(z+49))>2.24||y>level(-z)+4.45)) ||
        (x-center(-z)<-3.42&&z>-12)||z>12.8){ratio=(i-1)/32;break}
    }
    camera.position.lerpVectors(aim,desired,ratio);
    avatar.body.visible=ratio>.21;
  }
  const state={walker,camera,renderer,scene,avatar,get third(){return third},start,finish,ready:false};
  const draw=valleyLight(renderer,scene,camera);
  state.sampling=draw.sampling;
  const pressed=key=>Number(held.has(key));
  function update(dt) {
    elapsed+=dt;
    motion.move.set(pressed('KeyD')-pressed('KeyA'),pressed('KeyW')-pressed('KeyS')).normalize();
    motion.look.x+=dt*1.33*(pressed('ArrowRight')-pressed('ArrowLeft'));
    motion.look.y+=dt*.93*(pressed('ArrowDown')-pressed('ArrowUp'));
    motion.sprint=held.has('ShiftLeft')||held.has('ShiftRight');
    const prevX=walker.feet.x,prevZ=walker.feet.z;
    // At the starting heading, W and S follow the bend without swinging the view.
    // A drag or a turn with the arrow keys restores camera-relative travel.
    if(Math.abs(walker.yaw-Math.PI)<.001&&motion.move.y!==0&&motion.move.x===0){
      const blocked=motion.move.y>0?-prevZ>=finish:prevZ>=8;
      motion.move.x=blocked?0:(center(-prevZ+.25)-center(-prevZ-.25))*2*motion.move.y;
      motion.move.normalize();
    }
    walker.update(dt,motion);motion.look.set(0,0);
    walker.pitch=T.MathUtils.clamp(walker.pitch,-.91,.92);
    const f=walker.feet;
    end.hidden=-f.z<finish-.1;
    avatar.drive({x:f.x,y:f.y,z:f.z,yaw:walker.yaw,grounded:true,vx:(f.x-prevX)/dt,vz:(f.z-prevZ)/dt});
    avatar.update(dt,camera); view();
    mantle(elapsed,dt,Math.hypot(f.x-prevX,f.z-prevZ)/dt);
    wind(elapsed);cliffs(elapsed);astrolabe(elapsed);procession(elapsed);
    draw();
  }
  update(1/60);
  loading.remove();showHint();
  state.ready=true;window.pass=state;
  let prev=performance.now();
  function frame(t){
    const delta=(t-prev)/1000;prev=t;
    if(!document.hidden && delta>0)update(Math.min(.0667,delta));
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
mount().catch(err=>{loading.textContent='样景未能载入，请刷新重试';console.error(err);});
