import * as T from 'three';
import {Walker} from '../player.js';
import {loadSolarBlade} from '../solar-blade.js';
import {materials} from '../pass/masonry.js';
import {sky} from '../pass/valley.js';
import {loadForeground} from '../pass/foreground.js';
import {morningSun,valleyLight} from '../pass/light.js';
import {traveller} from '../pass/traveller.js';
import {world,center,firstRise,finish,postEnd,surface,setFootLine,along,across,span,halfDeck,farmCamera,fork,millRoad,millEnd,nearStone,waystone} from './land.js';
import {oldRoad} from './road.js';
import {waypost} from './post.js';
import {borders} from './foothill-detail.js';
import {mountainRoad} from './climb.js';
import {at,nearest,section,summit,overlook,stops,distanceToEdge} from './climb-route.js';
import {inCourt,courtCamera} from './gate-footprint.js';
import {along as deckT,right as deckR,clearance,gateT,limit,entry,endS,onDeck,routeNear,guidePoint,bridgeSight,crossingStops,deck} from './viaduct-route.js';
import {meadow,footbridge,bankStones} from './ground.js';
import {brook,shingle} from './brook.js';
import {horizon,mill} from './horizon.js';
import {grassland,wildflowers,grassBanks} from './vegetation.js';
import {oaks} from './oaks.js';
import {pastureLight,localStone} from './daylight.js';
import {fieldMap,harvest} from './pastures.js';
import {morningSky} from './clouds.js';
import {starWatch} from './star-watch.js';
import {skyship} from './skyship.js';

const loading=document.querySelector('#load'),keys=document.querySelector('#keys'),end=document.querySelector('#end');
async function start(){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(57,1,.17,2100);
  const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance',reversedDepthBuffer:true});
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.1;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
  const canvas=renderer.domElement;document.body.append(canvas);
  const resize=()=>{
    camera.aspect=innerWidth/innerHeight;
    camera.fov=T.MathUtils.clamp(2*Math.atan(.885/camera.aspect)*180/Math.PI,57,76);
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(devicePixelRatio,Math.sqrt(5900000/(innerWidth*innerHeight)),
      renderer.capabilities.maxTextureSize/Math.max(innerWidth,innerHeight)));
    renderer.setSize(innerWidth,innerHeight);
  };
  resize();addEventListener('resize',resize);
  // This standalone entry shares a single solar vector with the valley
  // shaders, the water, the cached sky and the meadow's projected shadows.
  morningSun.set(-1.095,.361,-1).normalize();
  const sun=new T.DirectionalLight(0xffe3ae,8.25);
  sun.target.position.set(-8,0,-53);sun.position.copy(sun.target.position).addScaledVector(morningSun,246);
  sun.castShadow=true;sun.shadow.mapSize.set(3072,3072);
  Object.assign(sun.shadow.camera,{left:-102,right:102,top:90,bottom:-90,near:48,far:426});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias=renderer.capabilities.reversedDepthBuffer?.00008:-.00008;
  sun.shadow.normalBias=.035;sun.shadow.radius=1.35;
  // Keep world-space shadow samples fixed as the light follows the switchbacks.
  // Only the two axes of the orthographic map need quantising.
  const shadowX=new T.Vector3(morningSun.z,0,-morningSun.x).normalize();
  const shadowY=new T.Vector3().crossVectors(morningSun,shadowX);
  function alignShadow(axis,texel){
    const target=sun.target.position,u=target.dot(axis);
    target.addScaledVector(axis,Math.round(u/texel)*texel-u);
  }
  const bounce=new T.DirectionalLight(0xffdfaf,1.43);bounce.position.set(-.86,.29,.56);
  const ambient=new T.HemisphereLight(0xb9d9ff,0x99928b,2.09);
  scene.add(sun,sun.target,bounce,ambient);
  const url=new URL(location.href);
  if(!url.searchParams.has('nocturne')){
    url.searchParams.set('nocturne','');history.replaceState(null,'',url);
  }
  const [mats,,assets,avatar]=await Promise.all([materials(),sky(scene),loadForeground(),
    Promise.all([import('../avatar.js'),loadSolarBlade()]).then(([mod])=>mod.createAvatar({scene}))]);
  const time={value:0},cloak=traveller(avatar,scene);
  const dome=scene.children.find(mesh=>mesh.material?.uniforms?.skyMap);
  const night={value:0};
  let skyCache=morningSky(renderer,dome,night);
  canvas.addEventListener('webglcontextrestored',()=>{
    skyCache.dispose();skyCache=morningSky(renderer,dome,night);
  });
  const light=pastureLight(),pasture={value:light.map},parcels=fieldMap();
  const distant=horizon(scene,mats,light,night),sails=mill(scene,mats,time,pasture);
  const stone={};
  for(const key of ['cliff','wall','carving','ashlar'])stone[key]=localStone(mats[key],pasture,key!=='cliff');
  const streamGravel=shingle();
  meadow(scene,mats,pasture,streamGravel,assets,parcels);footbridge(scene,stone);
  bankStones(scene,{...assets,rock:localStone(assets.rock,pasture)},stone);oaks(scene,light,time);
  const fields=grassland(scene,time,pasture),flowers=wildflowers(scene,time,pasture),banks=grassBanks(scene,time,pasture,parcels);
  const lightStone=oldRoad(scene,stone,light,time,assets);
  const courier=waypost(scene,mats,light,time);
  const airMail=skyship(scene,courier);
  const watch=starWatch(scene,camera,canvas,night,{sun,bounce,ambient},courier);
  const pathDetails=mountainRoad(scene,mats,assets,time);
  const edges=borders(scene,assets,light,mats);
  harvest(scene,stone,light,pasture,time);
  const reflectBrook=brook(renderer,scene,camera,time,pasture,stone.cliff,streamGravel,dome.material.uniforms.cloudSky);
  const draw=valleyLight(renderer,scene,camera,{fineEdges:true});
  // Compile the unseen sky and lamps on the main camera's first daylight
  // pass, using its actual render target rather than the brook reflection.
  const beforeRender=scene.onBeforeRender;
  scene.onBeforeRender=function(r,scene,eye,target){
    beforeRender.call(this,r,scene,eye,target);
    if(eye!==camera)return;
    scene.onBeforeRender=beforeRender;
    r.compile(scene.getObjectByName('First light'),eye,scene);
    r.compile(scene.getObjectByName('Bridge night lamps'),eye,scene);
    r.compile(airMail.group,eye,scene);
    // Direct arrivals skip the ascent that normally loads the roadside scans.
    if(climbing&&-walker.feet.z>350){
      // The ship's first starboard turn reveals the glider, woodland
      // and river together, even from a cold midspan shortcut.
      for(const name of ['Pilgrim road','Brook','Valley glider','Valley canopy','Valley woodlands','Grass banks','Field margins']){
        const part=scene.getObjectByName(name);
        r.compile(part,eye,scene);
      }
      for(const {map,normalMap} of [assets.rock,assets.fern]){
        r.initTexture(map);r.initTexture(normalMap);
      }
    }
  };
  const walker=new Walker(world),held=new Set();
  const motion={look:new T.Vector2(),move:new T.Vector2(),sprint:false};
  let third=url.searchParams.has('third'),guided=true,west=false,drag=null,timer;
  let message='',glance=0,climbing=false,crossing=false;
  function sign(text){
    if(message===text)return;
    message=text;end.hidden=!text;end.innerHTML=text;
    const star=end.querySelector('[data-star]');
    if(star)star.textContent=courier.starName;
  }
  function reset(){
    held.clear();guided=true;west=false;climbing=crossing=false;drag=null;glance=0;motion.look.set(0,0);
    watch.reset();courier.reset();airMail.reset();
    walker.place(0,0,Math.PI);walker.pitch=.051;avatar.body.position.copy(walker.feet);
  }
  const showKeys=()=>{
    clearTimeout(timer);keys.hidden=false;keys.classList.remove('fade');
    timer=setTimeout(()=>keys.classList.add('fade'),5100);
  };
  function freeLook(){
    if(guided)airMail.release(camera,walker,third);
    guided=false;
  }
  addEventListener('keydown',e=>{
    // Native editing, including Chinese IME candidates and letter shortcuts,
    // belongs entirely to the star-name field while the chart is open.
    if(watch.active){
      if(e.code==='KeyR'&&!e.repeat&&watch.phase!=='writing')reset();
      // A new movement press during the fade belongs to the walk back.
      // A release or blur before daylight cancels it through the usual handlers.
      else if(watch.phase==='return'&&!e.repeat&&['KeyW','KeyA','KeyS','KeyD','ShiftLeft','ShiftRight'].includes(e.code)){
        held.add(e.code);
        if(e.code==='KeyW'&&guided)crossing=true;
      }
      else watch.key(e);
      return;
    }
    if(e.repeat)return;
    if(e.code==='KeyR'){reset();return}
    if(courier.locked){
      if(e.code==='KeyE'||e.code==='Escape'||e.code==='KeyI'){
        e.preventDefault();courier.close();
      }
      return;
    }
    if(e.code==='KeyF'&&courier.canObserve(walker.feet)){
      e.preventDefault();watch.begin();
      held.clear();drag=null;motion.look.set(0,0);walker.vel.set(0,0,0);
      keys.classList.add('fade');sign('');return;
    }
    if(e.code==='KeyE'||e.code==='KeyI'){
      if(e.code==='KeyE'){
        if(!airMail.signal(walker.feet,guided))courier.send(walker.feet);
      }
      else courier.reread();
      if(courier.locked){
        held.clear();drag=null;motion.look.set(0,0);walker.vel.set(0,0,0);
        keys.classList.add('fade');sign('');
      }
      return;
    }
    held.add(e.code);
    if(e.code==='KeyV')third=!third;
    // Arriving at the courier still pauses at the stone. A fresh W press
    // heads through the two standards without forcing a delivery first.
    if(e.code==='KeyW'&&guided&&!west&&-walker.feet.z>postEnd-.42)climbing=true;
    if(e.code==='KeyG'&&inCourt(walker.feet.x,-walker.feet.z)){
      guided=climbing=crossing=true;drag=null;motion.look.set(0,0);
    }else if((e.code==='KeyW'||e.code==='KeyG')&&-walker.feet.z>363){
      const pos=routeNear(walker.feet.x,-walker.feet.z);
      if(pos&&pos.s>summit-1.1){
        crossing=true;
        if(e.code==='KeyG'){guided=climbing=true;drag=null;motion.look.set(0,0)}
      }
    }
    if(e.code==='KeyM'&&-walker.feet.z<=52&&Math.abs(walker.feet.x-center(-walker.feet.z))<6){
      west=!west;guided=true;motion.look.set(0,0);
    }
    if(e.code==='KeyH')keys.classList.contains('fade')?showKeys():keys.classList.add('fade');
    if(e.code.startsWith('Arrow'))e.preventDefault();
    if(['KeyA','KeyD','ArrowRight','ArrowLeft'].includes(e.code))freeLook();
  });
  addEventListener('keyup',e=>held.delete(e.code));
  addEventListener('blur',()=>{held.clear();drag=null;motion.look.set(0,0)});
  canvas.addEventListener('pointerdown',e=>{
    if(courier.locked||watch.active)return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY};
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove',e=>{
    if(!drag||e.pointerId!==drag.id)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(dx||dy&&(airMail.pan||airMail.lift))freeLook();
    motion.look.x+=dx*.003;motion.look.y+=dy*.0026;
    drag.x=e.clientX;drag.y=e.clientY;
  });
  canvas.addEventListener('lostpointercapture',()=>drag=null);
  canvas.addEventListener('contextmenu',e=>e.preventDefault());
  const direction=new T.Vector3(),right=new T.Vector3(),from=new T.Vector3(),to=new T.Vector3();
  function view(){
    walker.look(camera);avatar.body.visible=third;
    // Ease the view up slightly as the tower grows in the last stretch.
    const lift=T.MathUtils.smoothstep(-walker.feet.z,22,firstRise);
    camera.rotation.x+=lift*.066;
    if(guided && !west && camera.aspect<1.46&&-walker.feet.z<225){
      camera.rotation.y-=T.MathUtils.smoothstep(1.46-camera.aspect,0,.71)*(.22+.12*lift)*(1-T.MathUtils.smoothstep(-walker.feet.z,202,225));
    }
    const k=T.MathUtils.smoothstep(glance,0,1);
    if(k>0&&climbing&&walker.feet.x> -14&&-walker.feet.z>363){
      const yaw=camera.rotation.y,back=Math.PI-Math.atan2(walker.feet.x+74,-walker.feet.z-135);
      camera.rotation.y+=k*Math.atan2(Math.sin(back-yaw),Math.cos(back-yaw));
      camera.rotation.x=T.MathUtils.lerp(camera.rotation.x,-.185,k);
      camera.position.y+=k*.86;
    }else if(k>0&&climbing&&-walker.feet.z>310){
      const yaw=camera.rotation.y;
      camera.rotation.y+=k*Math.atan2(Math.sin(Math.PI+.006-yaw),Math.cos(Math.PI+.006-yaw));
      camera.rotation.x=T.MathUtils.lerp(camera.rotation.x,-.324,k);
    }else if(k>0){
      const gate=T.MathUtils.smoothstep(-walker.feet.z,222,256);
      const back=2*Math.PI+T.MathUtils.lerp(Math.atan2(walker.feet.x+90,126+walker.feet.z),-.54,gate);
      camera.rotation.y=T.MathUtils.lerp(camera.rotation.y,back,k);
      camera.rotation.x=T.MathUtils.lerp(camera.rotation.x,-.029+gate*.432,k);
    }
    if(guided&&!west){
      courier.follow(camera,walker.feet);airMail.follow(camera,glance,third);
    }
    if(!third)return;
    camera.getWorldDirection(direction);right.set(-direction.z,0,direction.x).normalize();
    from.copy(walker.feet);from.y+=1.57+(onDeck(walker.feet.x,-walker.feet.z)?k*.65:0);
    // Cross shoulders during the turn so the staff clears the traveller's face.
    const mountain=smooth(-walker.feet.z,304,314);
    const pan=guided?airMail.pan:0;
    const shoulder=T.MathUtils.lerp(2.04,-2.35,k)*(1-.67*mountain)+pan*(.25+.48*smooth(camera.aspect,.53,1.18));
    to.copy(from).addScaledVector(direction,-5.95+2.37*mountain).addScaledVector(right,shoulder);to.y+=.85;
    if(guided&&onDeck(from.x,-from.z)){
      to.y+=airMail.lift*(1-k)*Math.max(0,3.58*direction.y-.61)+pan*.46;
      // The camera looks slightly left towards the high observatory. Keep
      // its boom between the two pedestrian lanes even during that pan.
      const w=smooth(from.x,-16,-8)*(1-k)*(1-pan);
      to.addScaledVector(right,w*(.29-deckR(to.x,-to.z)));
    }
    let fraction=1;
    for(let i=1;i<=32;i++){
      const k=i/32,x=T.MathUtils.lerp(from.x,to.x,k),d=-T.MathUtils.lerp(from.z,to.z,k);
      const parapet=Math.abs(along(x,d))<span && Math.abs(Math.abs(across(x,d))-halfDeck)<.37;
      const y=T.MathUtils.lerp(from.y,to.y,k);
      if(inCourt(x,d)){
        if(courtCamera(x,d)){fraction=(i-1)/32;break}
      }else if(onDeck(x,d)){
        const t=deckT(x,d),r=deckR(x,d);
        if(t>gateT-.64||Math.abs(r)>clearance(t,r)-.18){fraction=(i-1)/32;break}
      }else if(d>311){
        const road=nearest(x,d);
        if(!road||distanceToEdge(road,x,d)>-.36){fraction=(i-1)/32;break}
      }
      if(y<surface(x,d)+(parapet?1.16:.42)||farmCamera(x,y,d)||nearStone(x,d,.26)){fraction=(i-1)/32;break}
    }
    camera.position.lerpVectors(from,to,fraction);avatar.body.visible=fraction>.22;
    camera.rotation.x-=.024;
  }
  const down=key=>Number(!watch.active&&held.has(key));
  const smooth=T.MathUtils.smoothstep;
  const roadTurn=d=>.26*smooth(d,firstRise,finish)-.904*smooth(d,197,235)+.54*smooth(d,258,285)+.466*smooth(d,285,294);
  const roadPitch=d=>.051-.063*smooth(d,firstRise,finish)+.14*smooth(d,201,231)-.231*smooth(d,232,274)+.196*smooth(d,282,294);
  function update(dt){
    time.value+=dt;
    const f=walker.feet,x=f.x,z=f.z;
    motion.move.set(down('KeyD')-down('KeyA'),down('KeyW')-down('KeyS')).normalize();
    if(motion.move.x)freeLook();
    motion.look.x+=dt*1.34*(down('ArrowRight')-down('ArrowLeft'));
    motion.look.y+=dt*.94*(down('ArrowDown')-down('ArrowUp'));
    motion.sprint=held.has('ShiftLeft')||held.has('ShiftRight');
    const route=west?millRoad:center;
    const track=guided&&climbing?routeNear(x,-z):null;
    if(track&&track.s<summit-1.2)crossing=false;
    if(track){
      const v=bridgeSight(track.s),delta=v.yaw-walker.yaw;
      walker.yaw+=Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-6*dt));
      if(motion.move.y&&!motion.look.y)walker.pitch=T.MathUtils.damp(walker.pitch,v.pitch,4.4,dt);
      if(motion.move.y<0&&track.s<.37)climbing=false;
    }else if(guided){
      const d=-z;
      const turn=west?T.MathUtils.smoothstep(d,fork-8,fork+8):0;
      const bearing=Math.atan2(route(d-2)-route(d+7),9);
      walker.yaw=T.MathUtils.damp(walker.yaw,Math.PI+(west?turn*bearing:-roadTurn(d)),4,dt);
      if(!west&&d>firstRise&&motion.move.y&&!motion.look.y)
        walker.pitch=T.MathUtils.damp(walker.pitch,roadPitch(d),3,dt);
      if(west&&motion.move.y&&!motion.look.y)walker.pitch=T.MathUtils.damp(walker.pitch,
        .051-.23*T.MathUtils.smoothstep(d,91,112),3,dt);
    }
    if(guided&&motion.move.y){
      const y=motion.move.y,d=-z;
      const ahead=T.MathUtils.clamp(d+y*.62,-9,west?millEnd:postEnd);
      const point=track&&climbing?guidePoint(Math.min(crossing?endS:summit,track.s+y*.62)):null;
      const dx=(point?point.x:route(ahead))-x,dd=(point?point.d:ahead)-d;
      // The Walker expects local strafe/forward input, even when the
      // guided camera turns independently of the avatar on the bend.
      const sy=Math.sin(walker.yaw),cy=Math.cos(walker.yaw);
      motion.move.set(-cy*dx-sy*dd,sy*dx-cy*dd);
      if(motion.move.length()>.62)motion.move.normalize();
      else motion.move.multiplyScalar(1/.62);
    }
    // A sprint can cover 44 cm in one long frame. Substep free movement
    // around the projecting flag bases, applying the mouse delta only once.
    const steps=!guided&&inCourt(x,-z)?Math.ceil(dt*60):1;
    for(let i=0;i<steps;i++){
      walker.update(dt/steps,motion);motion.look.set(0,0);
    }
    // Keep the letter and the optional star watch at the original stopping
    // place. A fresh press takes the eastward turn, with or without a letter.
    if(track&&!crossing&&track.s>summit-1&&-f.z>=364.6){
      const p=at(summit);f.set(p.x,p.y,-p.d);walker.vel.set(0,0,0);
    }
    // Use the existing sun camera. Move its footprint only after the crest.
    const hill=smooth(-f.z,207,253);
    const climb=smooth(-f.z,306,354);
    sun.target.position.set(-8-22*hill-11*climb,2*hill+39*climb,-53-238*hill-60*climb);
    if(onDeck(f.x,-f.z)){
      const follow=smooth(f.x,-16,37);
      sun.target.position.lerp(to.set(f.x,f.y,f.z),follow);
    }
    const shadow=sun.shadow;
    alignShadow(shadowX,(shadow.camera.right-shadow.camera.left)/shadow.mapSize.x);
    alignShadow(shadowY,(shadow.camera.top-shadow.camera.bottom)/shadow.mapSize.y);
    sun.position.copy(sun.target.position).addScaledVector(morningSun,246);
    courier.update(f,dt);
    // Look back independently of travel. Releasing Q restores the guided view.
    const looking=guided&&!west&&held.has('KeyQ')&&(track?track.s>summit+6||track.s<5||Math.abs(track.s-overlook)<14:
      -f.z>170&&(-f.z<223||-f.z>256));
    glance=T.MathUtils.clamp(glance+(looking?1:-1)*dt*1.55,0,1);
    const manual=!guided||looking||!!drag||motion.move.lengthSq()>0||down('ArrowUp')||down('ArrowDown');
    airMail.update(f,dt,manual,guided&&!looking&&down('KeyF'));
    walker.pitch=T.MathUtils.clamp(walker.pitch,-1.08,1.13);
    const vx=(f.x-x)/dt,vz=(f.z-z)/dt;
    const yaw=track&&track.s>summit?bridgeSight(track.s).yaw:track?Math.PI-section(track.s).angle:
      guided?Math.PI-Math.atan((route(-f.z+.12)-route(-f.z-.12))/.24):walker.yaw;
    avatar.drive({x:f.x,y:f.y,z:f.z,yaw:guided?airMail.facing(yaw,f):yaw,grounded:true,vx,vz});
    avatar.update(dt,camera);setFootLine(avatar.body.position.x);view();cloak(time.value,dt,Math.hypot(vx,vz));
    if(!watch.active)airMail.lens(camera,dt);
    watch.update(dt);
    courier.present(camera);
    pathDetails(camera);edges(camera);
    distant(time.value,f,third&&guided?airMail.pan:0,camera.position);sails(time.value,camera);fields(camera);flowers(camera);banks(camera);lightStone(f,dt);
    const atFork=guided&&-f.z<=52&&(-f.z>=33||west);
    const bridge=onDeck(f.x,-f.z)?deckT(f.x,-f.z):entry;
    const spanHint=(looking?null:airMail.hint(bridge,guided))??(!guided?'星穹长桥　 <b>G</b> 恢复沿桥行走':
      looking?'松开 <b>Q</b> 望向学院':bridge>limit-3?'星穹学院正门　 <b>S</b> 沿桥返回':
      bridge>78&&bridge<120?'长桥中央　 按住 <b>Q</b> 俯瞰平原':
      bridge<16?'星穹长桥　 <b>W</b> 走向学院　 <b>S</b> 返回　 <b>Q</b> 回望':'');
    sign(watch.active?'':courier.hint(f)??(!guided&&inCourt(f.x,-f.z)?'长桥门楼　 <b>G</b> 恢复沿路行走':
      bridge>entry+.7?spanHint:
      track&&track.s>summit-.8?'长桥门楼　 再按 <b>W</b> 过桥　 <b>S</b> 沿古道下山':
      track&&Math.abs(track.s-overlook)<11?(looking?'松开 <b>Q</b> 望向山路':'半山观景台　 按住 <b>Q</b> 回望平原'):
      track&&track.s>4?(track.s<23?'盘山古道　 <b>W</b> 登山　 <b>S</b> 返回驿站':''):
      courier.nearby(f)?(courier.elapsed<0?
      '山脚驿站　 <b>E</b> 放飞信鸟'+(guided?'　 <b>Q</b> 仰望长桥　 <b>W</b> 登山　 <b>S</b> 返回':''):
      ''):
      guided&&west&&-f.z>=millEnd-.12?'风车坡　 拖动环视，自由走动　 <b>S</b> 原路返回':
      guided&&!west&&-f.z>=finish-.12&&-f.z<205?(looking?'松开 <b>Q</b> 望向学院':'学院古道　 <b>Q</b> 回望风车　 <b>W</b> 下坡去驿站'):
      guided&&-f.z>=276?'山脚驿站　 <b>W</b> 走近信鸟　 拖动环视':
      atFork?(west?'已选风车坡　 <b>M</b> 改走古道':'<b>M</b> 左转去风车坡　 <b>W</b> 直行去学院古道'):''));
    reflectBrook();draw();
  }
  reset();
  if(url.searchParams.has('climb')){
    const stop=url.searchParams.get('climb'),back=stop==='back';
    crossing=Object.hasOwn(crossingStops,stop);
    const s=crossing?crossingStops[stop]:back?overlook:Object.hasOwn(stops,stop)?stops[stop]:0;
    const p=guidePoint(s),v=bridgeSight(s);
    climbing=true;walker.place(p.x,-p.d,v.yaw);walker.pitch=v.pitch;
    if(stop==='court'){
      const [x,,d]=deck(-5.6,-1.4);
      walker.place(p.x,-p.d,Math.atan2(x-p.x,p.d-d));
      walker.pitch=.25;guided=false;
    }else if(stop==='rear'){
      // Leave enough room on the valley side for the over-shoulder boom.
      const [x,,d]=deck(11.5,.32),gate=at(summit-4);
      walker.place(x,-d,Math.PI+Math.atan2(x-gate.x,gate.d-d));
      walker.pitch=-.206;guided=false;crossing=true;
    }
    if(stop==='midspan')courier.prepareChime();
    if(stop==='bridge'&&url.searchParams.has('star'))courier.preview(true);
    else if(url.searchParams.has('letter'))courier.preview();
    if(back){walker.yaw=Math.PI*2+.006;walker.pitch=.39;guided=false}
    avatar.body.position.copy(walker.feet);
  }
  if(url.searchParams.has('post')){
    const stop=url.searchParams.get('post');
    const d=stop==='crest'?finish:stop==='slope'?226:stop==='yard'?283:stop==='bird'?postEnd:266;
    walker.place(center(d),-d,Math.PI-roadTurn(d));walker.pitch=roadPitch(d);
    const pose={close:[-27.85,295.58,-27.92,296.65,.188],
      corner:[-31.117,296.701,-35.534,297.171,-.368],
      inn:[-31.6,285.8,-40,297.4,-.124],stable:[-29,288,-21,297.4,-.034],
      bridge:[-29,294,-14,351,-.43],back:[-31,299,-17,264,.093]}[stop];
    if(Array.isArray(pose)){
      const [x,b,u,v,p]=pose;walker.place(x,-b,Math.PI+Math.atan2(x-u,v-b));walker.pitch=p;guided=false;
    }
    avatar.body.position.copy(walker.feet);
  }
  if(url.searchParams.has('road')){
    const stop=url.searchParams.get('road');
    const close=new Map([['stone',[7.7,199.3,.08]],['side',[9.4,201,.21]],['foot',[8.1,200.3,.54]]]).get(stop);
    const d=close?.[1]??(stop==='back'||stop==='crest'?finish:stop==='start'?firstRise:177);
    const x=close?.[0]??center(d);
    walker.place(x,-d,Math.PI-roadTurn(d));walker.pitch=roadPitch(d);
    if(stop==='back'||close){
      const back=stop==='back';
      walker.yaw=Math.PI+Math.atan2(x-(back?-90:waystone.x),(back?126:waystone.d)-d);
      walker.pitch=back?.095:close[2];guided=false;
    }
    avatar.body.position.copy(walker.feet);
  }
  if(url.searchParams.has('mill')){
    const stop=url.searchParams.get('mill');
    west=true;
    const d=stop==='trail'?0:stop==='yard'?115:93;
    const yaw=d===0?Math.PI:Math.PI+Math.atan2(millRoad(d-2)-millRoad(d+7),9);
    walker.place(millRoad(d),-d,yaw);
    walker.pitch=d>110?-.21:.051;
    if(stop==='east'||stop==='west'){
      const [x,d,u,v]=stop==='east'?[-77.1,123.2,-82,130]:[-103,125,-99,133];
      walker.place(x,-d,Math.PI+Math.atan2(x-u,v-d));walker.pitch=-.118;guided=false;
    }
    if(stop==='view'||stop==='back'){
      const back=stop==='back';
      const [x,d,a,b]=back?[-72,98,-5.8,26]:[-81,116,250,440];
      walker.place(x,-d,Math.PI+Math.atan2(x-a,b-d));
      walker.pitch=back?.148:.016;guided=false;
    }
    avatar.body.position.copy(walker.feet);
  }
  // Optional live water review. R still returns to the normal trailhead.
  if(url.searchParams.has('brook')){
    const bridge=url.searchParams.get('brook')==='bridge';
    if(bridge)walker.place(-7.05,-26.61,Math.PI+1.23);
    else walker.place(4,-20.21,Math.PI+.1);
    walker.pitch=bridge?.72:.79;guided=false;
    avatar.body.position.copy(walker.feet);
  }
  update(1/60);
  loading.remove();showKeys();
  window.plains={ready:true,walker,camera,renderer,scene,avatar,center,finish,postEnd,courier,watch,airMail,
    climb:{at,nearest,stops,summit,overlook,get active(){return climbing},get progress(){return routeNear(walker.feet.x,-walker.feet.z)?.s}},
    viaduct:{entry,limit,stops:crossingStops,get t(){return deckT(walker.feet.x,-walker.feet.z)},get side(){return deckR(walker.feet.x,-walker.feet.z)}},
    get third(){return third},get guided(){return guided},get west(){return west},millRoad,millEnd,sampling:draw.sampling};
  let prev=performance.now();
  function frame(now){
    const dt=(now-prev)/1000;prev=now;
    if(!document.hidden && dt>0)update(Math.min(.0667,dt));
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
start().catch(error=>{loading.textContent='平原载入失败，请刷新重试';console.error(error)});
