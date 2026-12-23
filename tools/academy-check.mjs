import {chromium} from 'playwright-core';
import {guard} from './no-pointer-lock.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {overlapDepth} from '../src/physics/builder.ts';
import {ground} from '../src/meadow/world.js';
import {plan} from '../src/structures.js';
import {academy} from '../src/academy-plan.js';

const url='http://127.0.0.1:5551/?sandbox&academy&first';
const dir='AI_HANDOFF/evidence/academy/'+Date.now()+'/';
mkdirSync(dir,{recursive:true});
console.log(dir);
const report={errors:[],overlaps:[]};
const {builder}=plan(ground);
const grade=[];
for(let z=66;z<=80;z+=.25)grade.push(Math.abs(ground(10.6,z)-ground(13.4,z)));
for(let x=12;x<=29;x+=.25)grade.push(Math.abs(ground(x,78.2)-ground(x,80.5)));
report.crossfall=Math.max(...grade);
report.padError=Math.max(...[-1,1].flatMap(i=>[-1,1].map(j=>
  Math.abs(ground(academy.x+i*9.3,academy.z+j*5.7)-ground(academy.x,academy.z)))));
assert.ok(report.crossfall<.01 && report.padError<.01);
const local=builder.pieces.filter(p=>p.pos[0]>-6&&p.pos[0]<30&&p.pos[1]<-70&&p.pos[1]>-105);
for(const p of local.filter(p=>p.group==='academy'&&!p.fixed)){
  for(const q of local){
    if(q===p||p.pos.some((x,i)=>Math.abs(x-q.pos[i])>(p.size[i]+q.size[i])*.5+.01))continue;
    const depth=overlapDepth(p,q);
    if(depth>.001)report.overlaps.push([p.id,q.id,depth]);
  }
}
guard(chromium);
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio','--ignore-gpu-blocklist','--use-angle=d3d11']});
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  page.on('pageerror',e=>{console.error(e.message);report.errors.push(e.message);});
  page.on('console',m=>{
    if(/shader error|GL_INVALID|no buildings|WebGLProgram|VALIDATION_ERROR|mergeGeometries/i.test(m.text())){
      console.error(m.text().slice(0,850));report.errors.push(m.text().slice(0,850));
    }
  });
  await page.goto(url+'&capture');
  await page.waitForFunction(()=>window.lab?.ready,null,{timeout:90000});
  report.start=await page.evaluate(()=>{
    lab.begin();lab.step(1/60,9);
    const s=lab.ruin.structure;
    const parts=s.pieces.filter(p=>p.group==='academy'&&!p.fixed);
    const lights=lab.scene.getObjectByName('Court lantern light');
    const book=lab.scene.getObjectByName('Academy codex').children[0];
    const leaf=book.children.at(-1).geometry.attributes.position;
    const x=leaf.getX(22),y=book.position.y;
    lab.step(1/30,54);
    return {build:document.querySelector('script[src*="index-"]').src,at:lab.walker.feet.toArray(),
      count:parts.length,loose:parts.filter(p=>!s.weldsOf[p.id].length).map(p=>p.pos),
      lights:lights.count,slots:lights.instanceMatrix.count,lift:book.position.y-y,turn:leaf.getX(22)-x,
      stops:lab.townStops().length,height:lab.ground(12,86.6)+.15};
  });
  console.log(report.start,report.overlaps);
  const H=report.start.height;
  const shot=async(name,eye,aim)=>{
    await page.evaluate(([eye,aim])=>{if(eye)lab.view(eye,aim);lab.step(1/60,4);},[eye,aim]);
    await page.screenshot({path:dir+name+'.jpg',quality:93});
  };
  await shot('arrival');
  await shot('facade',[12,12.8,65],[12,H+11.2,84]);
  await shot('approach',[13.5,11,77.5],[12,H+5.4,84]);
  await shot('court',[12,H+1.68,84.9],[12,H+1.93,89]);
  await shot('book',[11.48,H+2.39,87.18],[12,H+2.03,89]);
  await shot('rear',[15.1,H+2.1,91],[11,H+6,83.7]);
  await shot('skyline',[33,13.6,73],[12,H+8,85]);
  await shot('above',[27,31,96],[12,H+2,86]);
  await page.evaluate(()=>lab.setNight(true,true));
  await shot('night',[12,13.1,65],[12,H+11.2,84]);
  await shot('evening',[12,H+1.76,85.8],[12,H+1.9,89]);
  await page.evaluate(()=>{lab.view(null);lab.setNight(false,true);});
  const walk=()=>page.evaluate(()=>{
    const w=lab.walker,f=w.feet;
    const tour=[[42,76.8],[42,79.35],[12,79.35],[12,86],[9,87],[9,90.4],
      [12,90.9],[15,90.4],[15,87],[12,86],[12,79.35],[12,65.2]];
    const cloister=[[5.9,87],[5.9,90.1],[18.1,90.1],[18.1,87]];
    return [tour,[...tour].reverse(),cloister].map((path,k)=>{
      w.place(...path[0],0);
      let delta=0,length=0;
      for(const [x,z] of path.slice(1)){
        for(let i=0;Math.hypot(f.x-x,f.z-z)>.15;i++){
          if(i>550)return {blocked:f.toArray(),target:[x,z]};
          const old=f.clone();
          w.yaw=Math.atan2(x-f.x,z-f.z);
          w.update(1/60,{look:{x:0,y:0},move:{x:0,y:1},sprint:k===1});
          delta=Math.max(delta,Math.abs(old.y-f.y));
          length+=old.distanceTo(f);
        }
      }
      return {length,delta,ok:true};
    });
  });
  report.walks=await walk();console.log(report.walks);
  report.cameras=await page.evaluate(()=>{
    lab.third=true;
    return [[12,84],[12,87.4],[5.9,87.4],[18.1,90],[14,89]].flatMap(([x,z])=>
      [0,Math.PI/2,Math.PI,-Math.PI/2].map(a=>{
        const w=lab.walker;w.place(x,z,a);w.pitch=.08;lab.step(1/60,4);
        const o=w.feet.clone();o.y+=1.66;
        const d=lab.camera.position.clone().sub(o);
        return {x,z,a,blocked:d.length()>.01&&!!lab.ruin.sweepBall(o,d,.99,.085)};
      }));
  });
  const sample=()=>page.evaluate(()=>{
    const {scene,ruin:r}=lab,b=scene.getObjectByName('Court masonry'),m=new lab.THREE.Matrix4(),moved={};
    for(const {kind,id,instance} of b.userData.displays.filter(p=>p.kind.startsWith('academy'))){
      b.getMatrixAt(instance,m);const [x,y,z]=r.structure.pieces[id].pos;
      if(Math.hypot(m.elements[12]-x,m.elements[13]-z,m.elements[14]+y)>.15)moved[kind]=(moved[kind]||0)+1;
    }
    return {moved,broken:r.broken,book:scene.getObjectByName('Academy codex').visible,
      well:scene.getObjectByName('Star well').visible,errors:lab.errors};
  });
  const reset=()=>page.evaluate(async()=>{
    lab.reset();lab.step(1/60,8);const w=lab.ruin.world;
    await w.device.queue.onSubmittedWorkDone();await w.read();await w.readJoints();lab.step(1/60,4);
  });
  report.before=await sample();
  report.cast=await page.evaluate(()=>{
    const {walker:w,spells:s,ruin:r}=lab;lab.third=false;
    w.place(12,84,0);w.pitch=.14;s.select(0);lab.step(1/60,15);
    let hit=null;const orig=r.fireImpact;
    r.fireImpact=(p,c,t)=>{hit={at:p.toArray(),charge:c,contact:!!t};return orig.call(r,p,c,t);};
    try{s.press();lab.step(1/60,45);s.release();lab.step(1/60,55);}
    finally{r.fireImpact=orig;}
    return hit;
  });
  await reset();console.log('Fire',report.cast);
  for(const [name,x,z,h,radius] of [['portal',12,82,8.7,6.2],['desk',12,90.4,1.25,3.7]]){
    await page.evaluate(async([x,z,h,radius])=>{
      const {ruin:r,THREE}=lab;
      r.blast(new THREE.Vector3(x,h,z),radius,5);
      for(let i=0;i<24;i++){lab.step(1/30,2);await r.world.device.queue.onSubmittedWorkDone();}
    },[x,z,H+h,radius]);
    report[name]=await sample();console.log(name,report[name]);
    if(name==='portal')await shot('blast',[12,13,65],[12,H+9,84]);
    else await shot('desk',[12,H+1.7,84.9],[12,H+1,89]);
    await reset();report[name+'Reset']=await sample();
  }
  await shot('reset',[12,13,65],[12,H+11,84]);
  report.after=await walk();
  await page.goto(url);
  await page.waitForFunction(()=>window.lab?.ready,null,{timeout:90000});
  await page.keyboard.press('Enter');
  await page.waitForFunction(()=>document.querySelector('#title').classList.contains('gone'));
  await page.keyboard.down('w');
  try{await page.waitForFunction(()=>lab.walker.feet.z>86.2,null,{timeout:15000});}
  finally{await page.keyboard.up('w');}
  await page.waitForTimeout(500);
  await page.screenshot({path:dir+'live.jpg',quality:94});
  await page.keyboard.press('v');await page.keyboard.press('l');
  await page.waitForFunction(()=>lab.third&&lab.world.night.value>.95);
  report.live=await page.evaluate(()=>({feet:lab.walker.feet.toArray(),errors:lab.errors}));
  await page.screenshot({path:dir+'live-night.jpg',quality:94});
  assert.deepEqual([...report.errors,...report.live.errors,...report.overlaps,...report.start.loose],[]);
  assert.equal(report.start.stops,10);assert.equal(report.start.lights,report.start.slots);
  assert.ok(Math.abs(report.start.turn)>.01 && Math.abs(report.start.lift)>.001);
  assert.ok([...report.walks,...report.after].every(w=>w.ok&&w.delta<.3));
  assert.ok(report.cameras.every(c=>!c.blocked));
  assert.ok(report.cast?.contact && report.cast.at[2]>87 && report.cast.at[2]<90);
  for(const r of [report.before,report.portalReset,report.deskReset]){
    assert.ok(r.book && r.well && !r.broken && !r.errors.length && !Object.keys(r.moved).length);
  }
  assert.ok(report.portal.moved.academyRose && report.portal.broken && report.portal.well);
  assert.ok(report.desk.moved.academyLectern && !report.desk.book && report.desk.broken && report.desk.well);
  assert.deepEqual([...report.portal.errors,...report.desk.errors],[]);
  report.passed=true;
}finally{
  writeFileSync(dir+'report.json',JSON.stringify(report,null,2));
  await browser.close();
}
