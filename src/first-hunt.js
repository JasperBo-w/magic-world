import * as T from 'three';
import { cinderBeast } from './cinder-beast.js';
import { huntHud } from './hunt-hud.js';

const V=T.Vector3, clamp=T.MathUtils.clamp;
const ALERT=.23, WIND=.58, FLIGHT=.27, CHASE=6.4;
const HIT_REST=.61, MISS_REST=.82, MAX_HP=168, DAMAGE=34;
const HALF_WIDTH=.94, BITE=.82;
const spawn=[21.55,79.15], den=[12.1,79.15];

// Continuous collision against the chest and head. t has the same units as
// the incoming sweep (seconds for bolts, metres for a unit camera ray).
export function sphereTime(origin,v,limit,r,centre){
  const x=centre.x-origin.x,y=centre.y-origin.y,z=centre.z-origin.z;
  const b=x*v.x+y*v.y+z*v.z,a=v.lengthSq(),c=x*x+y*y+z*z-r*r;
  if(c<=0)return 0;
  if(b<=0||!a||b*b<a*c)return null;
  const t=c/(b+Math.sqrt(b*b-a*c));
  return t<=limit?t:null;
}

export function firstHunt({scene,air,world,walker,ruin,fx,cue}){
  const {root,pose}=cinderBeast(air),hud=huntHud();
  const home=new V(den[0],world.ground(...den),den[1]),at=root.position,player=walker.feet;
  const dir=new V(),target=new V(),tmp=new V(),chest=new V(),head=new V(),from=new V();
  const state={at,dir,maxHp:MAX_HP};
  const tell=new T.Group();
  const warning=new T.MeshBasicMaterial({color:0xff4b16,side:T.DoubleSide,transparent:true,depthWrite:false});
  // Two edges and three forward chevrons follow the actual slope.
  const lines=[];
  for(const sign of [-1,1]){
    for(let i=0;i<10;i++)lines.push([sign*HALF_WIDTH,i/10,sign*HALF_WIDTH,(i+.85)/10,.065]);
    for(let i=0;i<3;i++)lines.push([sign*.43,.22+i*.3,0,.32+i*.3,.11]);
  }
  const strip=new T.PlaneGeometry(1,1);
  for(const line of lines)tell.add(new T.Mesh(strip,warning));
  function mark(){
    lines.forEach(([x,a,u,b,width],i)=>{
      const p=along(x,a),q=along(u,b),m=tell.children[i];
      m.position.lerpVectors(p,q,.5);m.scale.set(width,p.distanceTo(q),1);
      m.lookAt(q);m.rotateX(-Math.PI/2);
    });
    function along(x,t){
      const p=at.clone().addScaledVector(dir,t*(state.reach+BITE+HALF_WIDTH));
      p.x+=dir.z*x;p.z-=dir.x*x;p.y=world.ground(p.x,p.z)+.075;
      return p;
    }
  }
  const shade=new T.Mesh(new T.PlaneGeometry(2.9,3.7).rotateX(-Math.PI/2),new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`varying vec2 st;
      void main(){st=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 st;
      void main(){gl_FragColor=vec4(.025,.014,.045,.54*exp(-17.*dot(st,st)));}`
  }));
  scene.add(root,tell,shade);
  function enter(phase){
    state.phase=phase;state.age=0;
    if(phase==='wind'){
      state.swings++;state.connected=false;
      // Commit to this lane. A short retreat no longer evades the whole leap.
      state.reach=clamp(Math.hypot(at.x-player.x,at.z-player.z)-.58,0,5.95);
      state.blocked=0;
      mark();cue('beastWind',{duration:WIND});
    }
    if(phase==='recover')cue('beastLand');
    if(phase==='won'||phase==='lost'){
      state.result=phase;state.settlements++;
      cue(phase==='won'?'beastDown':'fallen');
    }
  }
  function reset(){
    walker.place(...spawn,-Math.PI/2);
    walker.pitch=.055;walker.landed=walker.steps=0;
    dir.set(1,0,0);at.copy(home);
    Object.assign(state,{hp:MAX_HP,life:100,result:null,flash:0,pain:0,hits:0,swings:0,
      received:0,settlements:0,lastDamage:0,reach:0,connected:false,blocked:0,cooldown:0});
    enter('idle');render(0,0);
  }
  function blocked(a,b,r){
    from.copy(a);from.y+=.88;
    tmp.subVectors(b,a);
    if(ruin?.sweepBall(from,tmp,1,r))return true;
    for(const c of world.colliders){
      if(c.tree?.down)continue;
      const x=c.x-a.x,z=c.z-a.z;
      const t=clamp((x*tmp.x+z*tmp.z)/(tmp.x*tmp.x+tmp.z*tmp.z||1),0,1);
      if(Math.hypot(x-t*tmp.x,z-t*tmp.z)<c.r+r)return true;
    }
    const steps=Math.ceil(tmp.length()/.45);
    for(let i=1;i<steps;i++){
      const t=i/steps;
      if(world.ground(a.x+t*tmp.x,a.z+t*tmp.z)>from.y+t*tmp.y-r)return true;
    }
    return false;
  }
  function move(length){
    target.copy(at).addScaledVector(dir,length);
    target.y=world.ground(target.x,target.z);
    if(target.y<world.water||Math.abs(target.y-at.y)>.56||blocked(at,target,.51))return false;
    at.copy(target);return true;
  }
  function sweep(p,v,limit,r){
    if(state.result||state.phase==='return'||limit<=0)return null;
    const a=sphereTime(p,v,limit,.69+r,chest),b=sphereTime(p,v,limit,.49+r,head);
    return a===null?b:b===null?a:Math.min(a,b);
  }
  function hit(charge){
    if(state.result||state.phase==='return')return;
    state.lastDamage=Math.min(state.hp,Math.round(14+28*charge));
    state.hp=Math.max(0,state.hp-state.lastDamage);
    state.hits++;state.flash=1;
    cue('beastHit');
    if(!state.hp)enter('won');
    else if(state.phase==='idle')enter('alert');
    render(0,0);
  }
  function update(dt){
    const s=state;
    s.age+=dt;s.flash=Math.max(0,s.flash-dt*4);s.pain=Math.max(0,s.pain-dt*2.8);
    let speed=0;
    if(!s.result&&dt>0){
      const distance=Math.hypot(player.x-at.x,player.z-at.z);
      const far=distance>18||player.distanceTo(home)>21||at.distanceTo(home)>16;
      if(s.phase!=='idle'&&s.phase!=='return'&&(far||s.blocked>2.3))enter('return');
      if(s.phase==='return'){
        dir.subVectors(home,at).setY(0).normalize();
        if(at.distanceTo(home)<.18){
          at.copy(home);s.hp=MAX_HP;s.blocked=0;enter('idle');
        }else if(move(Math.min(4.4*dt,at.distanceTo(home))))speed=4.4;
        else if(s.age>2.5){at.copy(home);s.hp=MAX_HP;s.blocked=0;enter('idle')}
      }else if(s.phase==='wind'){
        if(s.age>=WIND)enter('pounce');
      }else if(s.phase==='pounce'){
        const step=(T.MathUtils.smoothstep(s.age,0,FLIGHT)-T.MathUtils.smoothstep(s.age-dt,0,FLIGHT))*s.reach;
        if(!move(step))enter('recover');
        else{
          const dy=player.y-at.y, dx=player.x-at.x, dz=player.z-at.z;
          // The jaw reaches forward. Its lateral hit area matches the red lane.
          const forward=clamp(dx*dir.x+dz*dir.z,0,BITE);
          if(!s.connected&&dy<1.46&&dy> -1.72&&Math.hypot(dx-forward*dir.x,dz-forward*dir.z)<HALF_WIDTH&&!blocked(at,player,.16)){
            s.connected=true;s.received++;s.pain=1;s.life=Math.max(0,s.life-DAMAGE);
            if(!s.life)enter('lost');else cue('beastHurt');
          }
          if(!s.result&&(s.connected||s.age>=FLIGHT))enter('recover');
        }
      }else if(s.phase==='recover'){
        // Spring back on the same line after contact, leaving room for the next dodge.
        if(s.connected && s.age>.09 && s.age<.4 && distance<3.7 && move(-dt*6.1))speed=-6.1;
        if(s.age>=(s.connected?HIT_REST:MISS_REST))enter('chase');
      }else{
        if(distance>.01)dir.subVectors(player,at).setY(0).normalize();
        if(s.phase==='idle'){
          if(distance<8.1&&!blocked(at,player,.19))enter('alert');
        }else if(s.phase==='alert'){
          if(s.age>=ALERT)enter('chase');
        }else if(distance<6.5&&Math.abs(at.y-player.y)<2.4&&!blocked(at,player,.19)){
          enter('wind');
        }else if(distance>1.5&&move(Math.min(dt*CHASE,distance-1.5))){
          speed=CHASE;s.blocked=0;
        }else s.blocked+=dt;
      }
    }
    render(dt,speed);
  }
  function render(dt,speed){
    const s=state;
    const wind=s.phase==='wind'?Math.min(1,s.age/WIND):0;
    const leap=s.phase==='pounce'?Math.sin(Math.PI*Math.min(1,s.age/FLIGHT)):0;
    const settle=s.phase==='recover'?Math.max(0,1-s.age/.22):0;
    const fall=s.phase==='won'?T.MathUtils.smoothstep(s.age,0,.68):0;
    root.rotation.y=Math.atan2(dir.x,dir.z);
    const h=t=>world.ground(at.x+dir.x*t,at.z+dir.z*t);
    const slope=clamp(Math.atan2(h(-.55)-h(.55),1.1),-.41,.41);
    const lift=.51*leap;
    shade.position.copy(at);shade.position.y+=.035;
    shade.rotation.set(slope,root.rotation.y,0,'YXZ');
    pose(dt,speed,wind+.61*settle,leap,fall,s.flash,s.phase==='alert'?Math.sin(Math.PI*s.age/ALERT):0,slope,lift);
    chest.copy(at).addScaledVector(dir,.13);chest.y+=1.04+lift-.24*wind;
    head.copy(chest).addScaledVector(dir,.91);head.y+=.21-slope-.14*wind;
    tell.visible=s.phase==='wind';
    warning.opacity=.72+.28*wind;
    if((leap||settle||fall>0&&fall<1)&&dt){
      for(let i=0;i<4;i++)fx.spawn({kind:1,x:at.x+fx.rnd(.67),z:at.z+fx.rnd(.67),y:at.y+.18+fall*.8,
        vx:fx.rnd(2),vy:Math.random()*2,vz:fx.rnd(2),life:.35,size:[.067,.01],colour:[1,.37,.06],alpha:.95});
    }
    hud(s);
  }
  reset();
  return {state,reset,update,sweep,hit,get ended(){return !!state.result}};
}
