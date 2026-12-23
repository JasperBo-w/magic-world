import * as THREE from 'three';

import { createSlam } from './quake-slam.js';

const clamp = x => Math.min(1, Math.max(0, x));
const v = () => new THREE.Vector3();

// Wide visual roll and permanent, walkable plates share the same epicentre.
// The shock sweeps every bearing. Broken structures remain when the land settles.
export function createQuake({world, ruin, fx, air, say, scene, staff, handAt, isThird, onAreaHit = null}) {
  const start=v(), axis=v(), side=v(), lens=new THREE.Vector4();
  const basis=air.uniforms.uTiltBasis.value, motion=air.uniforms.uTiltMotion.value;
  let phase='idle', age=0, charge=0, held=false, released=false;
  let segments=0, next=0, radius=0, struck=0, fired=0, startBroken=0, bossHitFired=-1;
  let cells=0,terrainRadius=0,dirty=0;
  const slam=createSlam(scene,world,staff,handAt,isThird);
  let ground=false, pendingRight=false;
  function finishGround(){
    if(!dirty) return;
    const {x,z}=start;
    world.onDigSoon?.([x-dirty,z-dirty,x+dirty,z+dirty],4);
    dirty=0;
  }
  function cancel(){
    if(phase!=='idle') say('quakeCancel',{});
    finishGround();
    phase='idle'; age=charge=0; held=released=ground=pendingRight=false;
    slam.clear();
    lens.set(0,0,0,0); motion.set(0,0,0,0);
  }
  function release(feet,dir){
    phase='pull'; age=0; fired++;
    start.copy(feet);
    axis.set(dir.x,0,dir.z);
    if(axis.lengthSq()<.00001) axis.set(0,0,-1);
    axis.normalize();
    side.set(-axis.z,0,axis.x);
    if(ground){
      start.addScaledVector(axis,.74).addScaledVector(side,.25);
      start.y=Math.max(world.water,world.ground(start.x,start.z));
    }
    basis.set(start.x,start.z,side.x,side.z);
    segments=4+Math.round(6*charge);
    radius=32+charge*48;
    if(ground) radius=15+charge*30;
    terrainRadius=ground?radius:radius*.8; cells=0;
    next=struck=0; startBroken=ruin?.broken??0;
    say(ground?'quakeSlam':'quakeBreak',{charge});
  }
  function rupture(i){
    const from=radius*i/segments, to=radius*(i+1)/segments;
    if(world.digs){
      const outer=terrainRadius*(i+1)/segments;
      cells+=world.buckle(start.x,start.z,terrainRadius*i/segments,outer,terrainRadius,.7+.3*charge,fired,ground);
      dirty=outer;
      if(i===segments-1) finishGround();
    }
    struck+=ruin?.wave(start,from,to,radius,14+charge*12,.26)??0;
    if (bossHitFired !== fired && onAreaHit) {
      const hitRes = onAreaHit(start, to + 5.5, ground ? (6.2 + charge * 4.8) : (5.0 + charge * 4.4), axis, ground ? 'quakeSlam' : 'quakeBreak');
      if (hitRes) bossHitFired = fired;
    }
    // Air and dust break free all the way around the moving perimeter.
    for(let j=0;j<68;j++){
      const angle=(j+Math.random())*Math.PI*2/68, dx=Math.cos(angle), dz=Math.sin(angle);
      const d=Math.max(ground?1:6,from+(to-from)*Math.random());
      const x=start.x+dx*d, z=start.z+dz*d;
      const gy=Math.max(world.water,world.ground(x,z));
      const y=!ground && start.y>gy+2 ? start.y+(Math.random()-.5)*3.6 : gy;
      const dust=j%3===0, speed=4+Math.random()*9;
      fx.spawn({kind:dust?2:1,x,y:y+.2,z,vx:dx*speed,vy:2+Math.random()*10,vz:dz*speed,
        size:dust?[.47,4.5]:[.054,.009],colour:dust?[.6,.54,.46]:[.65,1.46,2.3],
        life:dust?1.28:.35,alpha:dust ? .32 : .84,grav:-9,drag:1.35});
    }
  }
  return {
    cancel,lens,
    tapRight(){if(phase==='idle'&&!held) pendingRight=true;},
    get dip(){
      if(!ground) return 0;
      return phase==='strike'?clamp(age/.15)**2:phase==='pull'?1-clamp((age-.08)/.59)**.7:0;
    },
    get gesture(){
      if(ground && phase!=='idle') return phase==='gather'?'quakeRaise':phase==='strike'||age<.23?'quakeSmash':'quakeIdle';
      return phase==='gather'?(age<.14?'quakeReach':'quakeGrip'):phase==='pull'?'quakePull':'quakeIdle';},
    get charge(){return charge;},
    get phase(){return phase;},
    get shake(){return phase==='pull'?(.74+.49*charge)*(Math.exp(-age*2.9)+.46*Math.exp(-(((age-.31)/.08)**2))):phase==='gather'?charge*.053:0;},
    get fov(){
      if(ground && phase==='pull')return 11*Math.exp(-age*4);
      return phase==='pull'?18*clamp(age/.16)*clamp((1.65-age)/.8):0;},
    get debug(){return {phase,age,charge,ground,origin:start.toArray(),fired,next,segments,radius,terrainRadius,cells,struck,tilt:motion.toArray(),broken:(ruin?.broken??0)-startBroken,lens:lens.toArray()};},
    update(dt,down,right,ready,feet,dir){
      const pressed=down||right||pendingRight;
      const edge=pressed&&!held;
      held=pressed; pendingRight=false;
      if(phase==='idle' && ready && edge){
        ground=!down;
        phase='gather'; age=0; charge=0; released=false; say('quakeGrip',{});
      }
      if (phase==='idle') return false;
      age+=dt;
      if(phase==='gather'){
        if(!(ground?right:down)) released=true;
        charge=clamp((age-.22)/1.38);
        if(ground) slam.raise(charge,age);
        else lens.set(.095+.32*charge,.16+.57*charge,0,0);
        if((released&&age>=.30)||age>=2.1) {
          if(ground){ phase='strike';age=0; }
          else { release(feet,dir);return true; }
        }
      } else if(phase==='strike'){
        slam.raise(charge,age);
        if(age>=.15){
          release(feet,dir);
          rupture(next++);
          slam.burst(start,radius,age,fired);
          return true;
        }
      } else if(phase==='pull' && ground){
        while(next<segments && age>=next*.68/segments) rupture(next++);
        slam.burst(start,radius,age,fired);
        if(age>=1.55){phase='idle';age=charge=0;slam.clear();}
      } else if(phase==='pull'){
        // The fractures flash first, then clear so the full horizon is readable.
        const lift=clamp((age-.055)/.32), settle=clamp((age-.78)/.92);
        const envelope=Math.sin(lift*Math.PI*.5)*(1-settle*settle*(3-2*settle));
        const rock=Math.cos((age-.33)*5.35);
        motion.set(envelope*(.72+.28*charge),.565*rock,.091-.061*rock,start.y);
        while(next<segments && age>=.205+next*.061) rupture(next++);
        const fade=1-clamp((age-.14)/.29);
        lens.set(.24+clamp(age/.15)*1.12,fade,clamp(age/.12)*fade,age);
        if(age>=1.7){
          phase='idle'; age=charge=0;
          motion.set(0,0,0,0); lens.set(0,0,0,0);
        }
      }
      return false;
    }
  };
}

// RGB stores narrow seams, their halo and a per-pane displacement field.
export function fractureMap(){
  const canvas=document.createElement('canvas');
  canvas.width=2048;canvas.height=1152;
  const g=canvas.getContext('2d');
  g.fillStyle='#000080';g.fillRect(0,0,2048,1152);
  let seed=538;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  const cracks=[];
  function branch(x,y,angle,length,width,depth){
    const points=[[x,y]];
    let a=angle;
    for(let i=0;i<7;i++){
      const step=length*(.055+.17*rand());
      a=angle+(rand()-.5)*.77;
      x+=Math.cos(a)*step;y+=Math.sin(a)*step;
      points.push([x,y]);
      if(depth && (i===1||i===4)) branch(x,y,a+(rand()<.5?-1:1)*(.44+rand()*.83),length*(.18+.25*rand()),width*.48,depth-1);
    }
    cracks.push({points,width});
    return points;
  }
  for(const x of [540,1508]){
    const fans=[];
    for(let j=0;j<10;j++) fans.push(branch(x,542,j*Math.PI/5+rand()*.35,390+rand()*460,4+5*rand(),2));
    for(let i=0;i<fans.length;i++){
      const path=[...fans[i],...fans[(i+1)%fans.length].slice().reverse()];
      g.beginPath();for(const [a,b] of path)g.lineTo(a,b);
      g.fillStyle='rgb(0,0,'+Math.floor(28+rand()*199)+')';g.fill();
    }
  }
  g.globalCompositeOperation='lighter';
  for(const {points,width} of cracks){
    for(const [w,c] of [[5,'#001700'],[2,'#003f00'],[1,'#ff9900']]){
      g.strokeStyle=c;
      for(let i=1;i<points.length;i++){
        g.lineWidth=Math.max(.5,width*w*(1-i/8));
        g.beginPath();g.moveTo(...points[i-1]);g.lineTo(...points[i]);g.stroke();
      }
    }
  }
  const map=new THREE.CanvasTexture(canvas);
  map.generateMipmaps=false;map.minFilter=THREE.LinearFilter;
  return map;
}

