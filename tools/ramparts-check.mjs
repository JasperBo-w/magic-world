import {chromium} from 'playwright-core';
import {guard} from './no-pointer-lock.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {overlapDepth} from '../src/physics/builder.ts';
import {ground} from '../src/meadow/world.js';
import {plan} from '../src/structures.js';
import {stairXs} from '../src/ramparts.js';

const dir='AI_HANDOFF/evidence/ramparts/',url='http://127.0.0.1:5551/?sandbox&wall&first';
mkdirSync(dir,{recursive:true});
const report={errors:[],overlaps:[]};
{
  const {builder:b}=plan(ground);
  const local=b.pieces.filter(p=>p.pos[0]>20&&p.pos[0]<90&&p.pos[1]<-102&&p.pos[1]>-125);
  for(const p of local.filter(p=>!p.fixed&&(/^(rampart|watch.*Gate)/.test(p.group)||p.group==='northGate'&&p.role==='skyDeck'))){
    for(const q of local){
      if(q===p||p.pos.some((x,i)=>Math.abs(x-q.pos[i])>(p.size[i]+q.size[i])*.5+.01))continue;
      const depth=overlapDepth(p,q);
      if(depth>.001)report.overlaps.push([p.group,p.role,p.pos,q.group,q.role,q.pos,depth]);
    }
  }
}
guard(chromium);
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio','--ignore-gpu-blocklist','--use-angle=d3d11']});
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  page.on('pageerror',e=>{console.error(e);report.errors.push(e.message);});
  page.on('console',m=>{if(/shader error|GL_INVALID|no buildings|WebGLProgram|VALIDATION_ERROR|mergeGeometries/i.test(m.text())){
    console.error(m.text().slice(0,800));report.errors.push(m.text().slice(0,800));
  }});
  await page.goto(url+'&capture');
  await page.waitForFunction(()=>window.lab?.ready,null,{timeout:90000});
  report.start=await page.evaluate(()=>{
    lab.begin(); lab.step(1/60,12);
    const {ruin,scene,walker:w}=lab,s=ruin.structure;
    const lights=scene.getObjectByName('Court lantern light');
    const parts=s.pieces.filter(p=>!p.fixed&&/^(rampart|watch.*Gate)/.test(p.group));
    return {build:document.querySelector('script[src*="index-"]').src,at:w.feet.toArray(),lights:lights.count,
      slots:lights.instanceMatrix.count,parts:parts.length,loose:parts.filter(p=>!s.weldsOf[p.id].length).map(p=>p.pos),
      height:lab.world.walk(56,118,14),stops:lab.townStops().length};
  });
  console.log(report.start,report.overlaps.slice(0,2));
  const shot=async(name,eye,aim)=>{
    await page.evaluate(([eye,aim])=>{if(eye)lab.view(eye,aim);lab.step(1/60,4);},[eye,aim]);
    await page.screenshot({path:dir+name+'.jpg',quality:92});
  };
  await shot('arrival');
  await shot('skyline',[52,26.5,150],[54,14.7,118]);
  await shot('overlook',[28.4,15.1,118],[51,14.5,117.7]);
  await shot('east',[65,15,118],[79,17,118]);
  await shot('stairs',[37.5,6.2,104.2],[37.5,11.2,114]);
  await shot('gate',[51.2,15.05,118],[60,15.63,118]);
  await shot('watch',[38,17.1,130],[28,15.7,118]);
  await page.evaluate(()=>lab.setNight(true,true));
  await shot('night',[50,25,150],[54,14.7,118]);
  await shot('walk-night',[41,15.1,117.7],[28.3,15.8,117.7]);
  const walk=()=>page.evaluate(([a,b])=>{
    lab.setNight(false,true);lab.view(null);lab.third=false;
    const {walker:w}=lab,f=w.feet;
    const path=[[a,105.5],[a,117.92],[28.3,118],[79.3,118],[b,117.92],[b,105.5]];
    return [path,[...path].reverse()].map((route,index)=>{
      w.place(...route[0],0);let delta=0,steps=0,low=99;const stops=[];
      for(const [x,z] of route.slice(1)){
        for(let i=0;Math.hypot(x-f.x,z-f.z)>.16;i++){
          if(i>560)return {blocked:f.toArray(),toward:[x,z],stops};
          w.yaw=Math.atan2(x-f.x,z-f.z);const y=f.y;
          w.update(1/30,{look:{x:0,y:0},move:{x:0,y:1},sprint:!!index});
          steps++;delta=Math.max(delta,Math.abs(f.y-y));
          if(f.z>116.6)low=Math.min(low,f.y);
        }
        stops.push(f.toArray());
        w.vel.set(0,0,0);
      }
      return {delta,steps,low,stops};
    });
  },stairXs);
  report.walks=await walk();console.log(JSON.stringify(report.walks));
  report.cameras=await page.evaluate(H=>{
    lab.third=true;
    return [28.3,50.3,56,61.7,79.3].flatMap(x=>[0,Math.PI/2,Math.PI,-Math.PI/2].map(a=>{
      const w=lab.walker; w.place(x,118,a);w.feet.y=H;w.pitch=.12;lab.step(1/60,6);
      const o=w.feet.clone();o.y+=1.66;
      const d=lab.camera.position.clone().sub(o);
      return {x,a,blocked:d.length()>.01&&!!lab.ruin.sweepBall(o,d,.99,.085)};
    }));
  },report.start.height);
  await shot('third');
  const reset=()=>page.evaluate(async()=>{
    lab.reset();lab.step(1/60,8);const w=lab.ruin.world;
    await w.device.queue.onSubmittedWorkDone();await w.read();await w.readJoints();lab.step(1/60,4);
  });
  const sample=()=>page.evaluate(H=>{
    const {ruin:r,scene,world}=lab,b=scene.getObjectByName('Court masonry'),m=new lab.THREE.Matrix4(),moved={};
    for(const {kind,id,instance} of b.userData.displays.filter(p=>/^(wall|watch)/.test(p.kind))){
      b.getMatrixAt(instance,m);const [x,y,z]=r.structure.pieces[id].pos;
      if(Math.hypot(m.elements[12]-x,m.elements[13]-z,m.elements[14]+y)>.15)moved[kind]=(moved[kind]||0)+1;
    }
    return {moved,broken:r.broken,west:world.walk(42,118,H),east:world.walk(79.3,118,H),errors:lab.errors};
  },report.start.height);
  report.before=await sample();
  report.cast=await page.evaluate(H=>{
    const {walker:w,spells:s,ruin:r}=lab;lab.third=false;
    w.place(44,118,-Math.PI/2);w.feet.y=H;w.pitch=-.12;
    s.select(0);lab.step(1/60,20);
    let hit=null;const orig=r.fireImpact.bind(r);
    r.fireImpact=(p,c,t)=>{hit={at:p.toArray(),charge:c,contact:!!t};return orig(p,c,t);};
    s.press();lab.step(1/60,48);s.release();lab.step(1/60,65);
    r.fireImpact=orig;
    return {key:s.cast.key,feet:w.feet.toArray(),hit};
  },report.start.height);
  console.log('cast',report.cast);
  await reset();
  for(const [name,x] of [['west',42],['east',79.3]]){
    await page.evaluate(async([x,h])=>{
      const {ruin:r,THREE}=lab;
      lab.view([x-5,17,130],[x,13,118]);
      r.blast(new THREE.Vector3(x,h-.6,118),5.4,5);
      for(let i=0;i<25;i++){lab.step(1/30,2);await r.world.device.queue.onSubmittedWorkDone();}
    },[x,report.start.height]);
    report[name]=await sample();await shot('blast-'+name);
    await reset();report[name+'Reset']=await sample();
    console.log(name,report[name],report[name+'Reset']);
  }
  report.after=await walk();
  assert.deepEqual(report.overlaps,[]);assert.deepEqual(report.start.loose,[]);
  assert.equal(report.start.lights,report.start.slots);assert.equal(report.start.stops,10);
  assert.ok(report.cameras.every(c=>!c.blocked));
  assert.ok([...report.walks,...report.after].every(w=>w.delta<.45 && w.low>13));
  for(const item of [report.before,report.westReset,report.eastReset]){
    assert.ok(!item.broken&&!Object.keys(item.moved).length&&!item.errors.length);
    assert.ok(Math.abs(item.west-report.start.height)<.01&&Math.abs(item.east-report.start.height)<.01);
  }
  for(const key of ['west','east']){
    const item=report[key];assert.ok(item.broken>0&&item[key]<report.start.height-1&&Object.keys(item.moved).length&&!item.errors.length);
    assert.ok(Math.abs(item[key==='west'?'east':'west']-report.start.height)<.01,'opposite wing lost its deck');
  }
  assert.ok(report.cast.hit?.contact);
  await page.goto(url);await page.waitForFunction(()=>window.lab?.ready,null,{timeout:90000});
  await page.keyboard.press('Enter');await page.waitForFunction(()=>document.querySelector('#title').classList.contains('gone'));
  await page.keyboard.down('w');
  try{await page.waitForFunction(()=>lab.walker.feet.z>117,null,{timeout:15000});}
  finally{await page.keyboard.up('w');}
  await page.waitForTimeout(480);await page.keyboard.press('v');await page.keyboard.press('l');
  await page.waitForFunction(()=>lab.third&&lab.world.night.value>.95);
  report.live=await page.evaluate(()=>({feet:lab.walker.feet.toArray(),errors:lab.errors}));
  await page.screenshot({path:dir+'live.jpg',quality:93});
  assert.ok(report.live.feet[1]>13);
  assert.deepEqual([...report.errors,...report.live.errors],[]);report.passed=true;
}finally{
  writeFileSync(dir+'report.json',JSON.stringify(report,null,2));await browser.close();
}
