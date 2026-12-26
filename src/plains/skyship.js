import * as T from 'three';
import {deck,C,S,along,floorY,gateT,onDeck} from './viaduct-route.js';
import {buildSkyship} from './skyship-model.js';
import {guideLight} from './skyship-light.js';
import {beaconY} from './skyship-wind.js';

const {sin,cos,PI,atan2,hypot}=Math;
const {lerp,smoothstep:step,damp}=T.MathUtils;
const lower=78,upper=111;
const nearRose=t=>t>=lower&&t<=upper;

// Bridge local +X heads towards the academy and +Z looks out over the plain.
// Keep the keel, rigging and swept vanes entirely outside the walking space.
export function skyship(scene,courier){
  const root=new T.Group(),[x,,d]=deck(0);
  root.name='Starbridge • sky mail';root.position.set(x,0,-d);root.rotation.y=atan2(S,C);
  scene.add(root);root.updateMatrixWorld();
  const {ship,animate}=buildSkyship(),light=guideLight(root);
  root.add(ship);
  const launch=new T.Vector3(),handoff=new T.Vector3(),keel=new T.Vector3(),target=new T.Vector3(),focus=new T.Vector3();
  const arrived=new T.Vector3(gateT-.522,floorY(gateT,0)+5.814,0);
  const eye=new T.Vector3(),up=new T.Vector3(0,1,0);
  function tracking(){return pan*step(elapsed,.04,1.32)*(1-step(elapsed,9.11,10.92))}
  let elapsed,origin,clock,delivery,auto,pan,starAim,stepT,inspect;
  const station=f=>onDeck(f.x,-f.z)?along(f.x,-f.z):-1;
  function reset(){
    elapsed=delivery=-1;clock=origin=pan=starAim=inspect=0;auto=false;
    light.reset();ship.visible=true;
  }
  function signal(f,guided){
    const t=station(f);
    if(elapsed>=0||!nearRose(t))return false;
    elapsed=0;origin=t;stepT=t+6;launch.copy(ship.position);auto=guided;
    courier.chime('sky-call');return true;
  }
  function update(f,dt,manual,lookUp){
    if(courier.locked)return;
    const t=station(f);
    clock+=dt;
    if(elapsed>=0){
      const previous=elapsed;elapsed+=dt;
      if(previous<1.85&&elapsed>=1.85)courier.chime('sky-bell');
      if(previous<6.52&&elapsed>=6.52)courier.chime('sky-release');
      if(previous<9.58&&elapsed>=9.58)courier.chime('sky-gift');
    }
    const e=elapsed,recall=step(e,0,7.8),answer=step(e,1.31,1.94)*(1-step(e,2.2,3.82)),
      gift=step(e,5.36,6.6)*(1-step(e,6.85,8.07)),wind=step(e,0,3.3)-step(e,3.3,7.1)+step(e,8,12);
    const lift=sin(clock*.81),roll=cos(clock*.62);
    if(e<0)ship.position.set(156+6*cos(.134*clock),75.4+1.28*lift,24.5+3.36*sin(.134*clock));
    else{
      const away=Math.max(0,e-7.8),k=step(e,7.8,16.3);
      ship.position.set(lerp(launch.x,origin+12.75,recall)-away*(3.24+1.19*k),
        lerp(launch.y,floorY(origin,0)+4.6,recall)+.52*lift*recall+away*(.21+2.38*k),
        lerp(launch.z,27.2,recall)+8.31*sin(PI*recall)+away*(.4+13.91*k));
    }
    ship.rotation.order='YXZ';
    ship.rotation.y=-PI+.89*(1-step(e,0,4.65))-.21*step(e,2.72,4.89)+1.57*step(e,4.91,10.28)+.073*roll;
    ship.rotation.z=-.031*lift-.105*wind*(1-step(e,3,7.2))+.16*step(e,8.24,13);
    ship.rotation.x=.036*roll+.128*sin(PI*recall)-.129*step(e,6.2,10.8)*(1-step(e,11,15.6));
    // Let it recede into the far valley instead of popping out in a
    // rearward view. The scene's far plane is 2100 m.
    ship.visible=e<148;
    // The stitched panels occupy only a few pixels from the meadow.
    // Leave a steady rhythm there and update every frame on the bridge.
    if(ship.visible&&(ship.position.distanceToSquared(eye.copy(f).sub(root.position).applyAxisAngle(up,-root.rotation.y))<165**2||
      Math.floor(clock*15)!==Math.floor((clock-dt)*15)))animate(clock,wind,answer+gift);
    if(e<0)return;
    keel.set(0,beaconY,0).applyQuaternion(ship.quaternion).add(ship.position);
    // An unanswered approach is harmless. Movement or a manual look always
    // releases the guided glance without cancelling the courier's delivery.
    if(manual||Math.abs(t-origin)>3.2)auto=false;
    pan=damp(pan,auto?1:0,6.8,dt);
    focus.copy(ship.position);focus.y+=4.85;
    if(delivery<0&&e>=9.57&&t>=178.8){
      delivery=0;handoff.copy(light.position);courier.chime('sky-arrival');
    }
    if(delivery>=0){
      delivery+=dt;
      const k=step(delivery,0,2.32);
      target.lerpVectors(handoff,arrived,k);target.y+=.86*sin(k*PI);target.z-=1.04*sin(k*PI);
    }else{
      // A returned star waits just beyond the bridge entrance if its
      // traveller heads downhill. It cannot be lost by backtracking.
      stepT=damp(stepT,T.MathUtils.clamp(t+7.55,8,gateT-1.6),6,dt);
      target.set(stepT,floorY(stepT,0)+2.83+.16*sin(clock*2.1),-.57+.51*sin(clock*1.1));
    }
    const signal=step(e,.01,1.8),fall=step(e,6.48,9.73);
    if(e<1.81){
      light.position.set(origin+1.84,floorY(origin,0)+1.13,.47).lerp(keel,signal);
      light.position.y+=4.3*sin(PI*signal)*(1-step(signal,.41,.97));
    }else if(e<9.73){
      light.position.lerpVectors(keel,target,fall);
      // The beacon drops clear of the gimbals, then rises beyond the
      // vanes before taking the shorter path back to the traveller.
      light.position.y+=5.27*sin(PI*fall)*step(fall,.07,.47)-1.22*sin(PI*step(fall,0,.24));
      light.position.z-=4.62*sin(PI*fall);
    }else light.position.copy(target);
    focus.lerp(light.position,step(e,6.65,9.12));
    const read=lookUp&&delivery>2.54&&t>185;
    inspect=T.MathUtils.clamp(inspect+(read?1:-1)*dt*1.64,0,1);
    const greeting=step(t,178,190)*step(delivery,.01,1.74)*(1-step(delivery,3.47,5.4));
    starAim=Math.max(greeting,step(inspect,0,1));
    light.update(clock,e,delivery,dt,courier.starName);
  }
  function release(camera,walker,third){
    if(!tracking()&&!starAim)return;
    // Carry the view across the input boundary. The first drag delta
    // must start from the visible heading, not the old road tangent.
    walker.yaw=camera.rotation.y-PI;
    walker.pitch=-camera.rotation.x+.066-(third?.024:0);
    auto=false;pan=inspect=0;
  }
  function facing(yaw,f){
    const k=tracking();
    if(!k)return yaw;
    eye.copy(focus).applyMatrix4(root.matrixWorld).sub(f);
    const turn=atan2(eye.x,eye.z)-yaw;
    return yaw+k*atan2(sin(turn),cos(turn));
  }
  function lens(camera,dt){
    // Keep the bow and stern inside a tall viewport. Restore the normal
    // lens smoothly on manual takeover, including on the R shortcut.
    const narrow=1-step(camera.aspect,.48,1.04);
    const wide=tracking()*narrow*step(elapsed,.12,5.6)*(1-step(elapsed,7.96,9.71));
    const zoom=damp(camera.zoom,1-wide*.334+.43*step(inspect,0,1),8.71,dt);
    const next=Math.abs(zoom-1)<.0001?1:zoom;
    if(next!==camera.zoom){camera.zoom=next;camera.updateProjectionMatrix()}
  }
  function follow(camera,glance,third){
    const k=Math.max(tracking(),starAim)*(1-step(glance,0,.91));
    if(!k)return;
    eye.copy(starAim>0?arrived:focus).applyMatrix4(root.matrixWorld).sub(camera.position);
    const delta=atan2(-eye.x,-eye.z)-camera.rotation.y;
    const distance=hypot(eye.x,eye.z);
    // The over-shoulder boom sits several metres behind the eyes. Aim
    // from its effective distance when the gift reaches the high gate.
    const turn=third&&starAim===0?.106*step(camera.aspect,.57,1.27)*(1-step(elapsed,7.6,9.39)):0;
    camera.rotation.y+=k*(atan2(sin(delta),cos(delta))+turn);
    const range=third?distance+3.1*starAim:distance;
    const pitch=atan2(eye.y-(third?.69*starAim:0),range);
    camera.rotation.x=lerp(camera.rotation.x,pitch-(third?.051:.087)*starAim,k);
  }
  function hint(t,guided){
    if(elapsed<0&&nearRose(t))return '晨星号　 <b>E</b> 向飞帆船示意　 '+(guided?'<b>Q</b> 回望平原':'<b>G</b> 恢复沿桥行走');
    if(elapsed<0||t<6||!guided)return null;
    const name=courier.starName?'「<b data-star></b>」':'星灯';
    if(inspect>.05)return '';
    if(delivery>=0&&delivery<5.48&&t>167)return delivery<2.12?'星灯正在归位':name+'点亮了学院的星盘';
    if(delivery>=5.48&&t>185)return '星穹学院　 按住 <b>F</b> 查看星盘　 <b>S</b> 沿桥返回';
    if(elapsed<8.58)return '';
    if(elapsed<10.96)return '晨星号送来了一盏星灯';
    if(elapsed<16.42)return '跟随'+name+'　 <b>W</b> 走向学院';
    return null;
  }
  reset();
  return {group:root,reset,update,signal,follow,lens,hint,ship,light,facing,release,
    get pan(){return tracking()},get lift(){return starAim},
    get elapsed(){return elapsed},get delivery(){return delivery},get tracking(){return auto&&elapsed<10.92}};
}
