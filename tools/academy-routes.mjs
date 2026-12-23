import {Matrix4,Quaternion,Vector3,Object3D} from 'three';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {plan} from '../src/structures.js';
import {ground} from '../src/meadow/world.js';
import {routines} from '../src/academy-routine.js';
import { academy } from '../src/academy-plan.js';

const dir='AI_HANDOFF/evidence/NPC-04/';
mkdirSync(dir,{recursive:true});
const pieces=plan(ground).builder.pieces.filter(p=>p.group==='academy'&&!p.fixed);
const origin=new Matrix4().makeRotationX(-Math.PI/2),m=new Matrix4();
const array=new Float32Array(pieces.length*16);
for(const [i,p] of pieces.entries()){
  m.compose(new Vector3(...p.pos),new Quaternion(...p.rot),new Vector3(...p.size));
  m.premultiply(origin).toArray(array,i*16);
}
const ruin={mesh:{count:pieces.length,instanceMatrix:{array}},pieceInstance:id=>pieces.findIndex(p=>p.id===id)};
const paving=pieces.filter(p=>p.role==='paving'),floor=ground(12,86.6)+.15;
const actors=Object.entries({lia:[1.55,2.33,2.66,1],pupil:[2.48,1.28,-2.12,1.06],
  mentor:[-1.55,2.33,-2.6,.94],nora:[-2.48,1.28,2.29,.98]}).map(([id,[x,z,yaw,rate]])=>{
    const root=new Object3D();root.position.set(academy.x+x,floor,academy.z+z);root.rotation.y=yaw;
    return {root,id,mixer:{timeScale:rate},actions:{walk:{getClip:()=>({duration:1.1})}}};
  });
const routine=routines(actors,ruin,paving);
const player=new Vector3(12,floor,84.2);
const report={};
for(const hz of [20,60]){
  routine.reset();
  const run=report[hz]={minGap:Infinity,minDesk:Infinity,passes:0,states:{},maxStill:0};
  let close=false;
  for(const a of actors){a.still=0;run.states[a.id]={}}
  for(let i=0;i<120*hz;i++){
    routine.step(1/hz,player);
    let gap=Infinity;
    for(const a of actors){
      const p=a.root.position;
      assert.ok(a.seated);
      run.minDesk=Math.min(run.minDesk,Math.hypot(p.x-12,p.z-89.02));
      a.still=a.speed>0?0:a.still+1/hz;
      run.maxStill=Math.max(run.maxStill,a.still);
      const count=run.states[a.id];
      count[a.state]=(count[a.state]??0)+1;
      for(const b of actors)if(b!==a)gap=Math.min(gap,p.distanceTo(b.root.position));
    }
    if(!close&&gap<1.22){close=true;run.passes++}
    if(gap>1.4)close=false;
    run.minGap=Math.min(run.minGap,gap);
  }
  run.people=actors.map(a=>({id:a.id,metres:a.travel,stops:a.stopsMade,detours:a.detours,
    end:a.root.position.toArray(),state:a.state}));
  console.log(hz,run);
}
routine.reset();
const pupil=actors[1],tile=pieces.findIndex(p=>p.role==='paving'&&Math.abs(p.pos[0]-12)<.3&&Math.abs(-p.pos[1]-87.87)<.3);
assert.ok(tile>=0);
const off=tile*16+13,original=array[off];array[off]-=5;
const obstacle=report.detour={minimum:Infinity};
for(let i=0;i<12*30;i++){
  routine.step(1/30,player);
  const p=pupil.root.position;
  obstacle.minimum=Math.min(obstacle.minimum,Math.hypot(Math.max(0,Math.abs(p.x-12)-.62),
    Math.max(0,Math.abs(p.z+pieces[tile].pos[1])-.63334)));
}
obstacle.metres=pupil.travel;obstacle.detours=pupil.detours;obstacle.stops=pupil.stopsMade;
array[off]=original;
console.log(obstacle);
writeFileSync(dir+'routes.json',JSON.stringify(report,null,2));
for(const r of [report[20],report[60]]){
  assert.ok(r.minGap>.82&&r.minDesk>1.5&&r.maxStill<12&&r.passes>=2);
  assert.ok(r.people.every(p=>p.metres>20&&p.stops>=7));
}
assert.ok(obstacle.minimum>.34&&obstacle.detours>0&&obstacle.stops>0);
