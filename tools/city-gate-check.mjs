import assert from 'node:assert/strict';
import { mkdirSync,writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';
import { PADS } from '../src/structures.js';

const dir='AI_HANDOFF/evidence/city-gate/';
mkdirSync(dir,{recursive:true});
guard(chromium);
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio','--ignore-gpu-blocklist','--use-angle=d3d11']});
const report={errors:[]};
try {
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  page.on('pageerror',e=>{console.log(e);report.errors.push(e.message);});
  page.on('console',m=>{
    if(/shader error|GL_INVALID|no buildings|WebGLProgram|VALIDATION_ERROR|mergeGeometries/i.test(m.text())){
      console.log(m.text().slice(0,1300));report.errors.push(m.text().slice(0,1300));
    }
  });
  await page.goto('http://127.0.0.1:5551/?sandbox&gate&first&capture');
  await page.waitForFunction(()=>window.lab?.ready,null,{timeout:90000});
  report.start=await page.evaluate(pads=>{
    lab.begin();lab.step(1/60,10);
    const {scene,ruin,walker,ground}=lab, seal=scene.getObjectByName('Gate compass');
    const h=seal.position.y;
    lab.step(1/30,10);
    const lights=scene.getObjectByName('Court lantern light');
    const bases=pads.map(({name,x,z,hx,hz})=>{
      const diffs=[];
      for(const i of [-1,1])for(const j of [-1,1])diffs.push(Math.abs(ground(x+i*(hx-.22),z+j*(hz-.2))-ground(x,z)));
      return {name,error:Math.max(...diffs)};
    });
    return {build:document.querySelector('script[type=module][src*="index-"]').src,arrival:walker.feet.toArray(),
      motion:seal.position.y-h,lights:lights.count,slots:lights.instanceMatrix.count,bases,broken:ruin.broken,
      houses:new Set(ruin.structure.pieces.filter(p=>p.group.startsWith('avenue_')).map(p=>p.group)).size,
      profile:[143,136,129,118,111,106,100,93,85].map(z=>ground(56,z))};
  },PADS.filter(p=>p.name.startsWith('avenue_')||p.name==='northGate'));
  console.log(report.start);
  const shot=async(name,eye,aim)=>{
    await page.evaluate(([eye,aim])=>{if(eye)lab.view(eye,aim);lab.step(1/60,5);},[eye,aim]);
    await page.screenshot({path:dir+name+'.jpg',quality:93});
  };
  await shot('arrival');
  await page.evaluate(()=>{lab.third=true;lab.step(1/60,12);});
  await shot('third');
  await page.evaluate(()=>lab.third=false);
  await shot('outside',[56,10.35,138],[56,16.2,118]);
  await shot('front',[54,8.3,129.5],[56,14,118]);
  await shot('inside',[56,5.4,100],[56,13.5,118]);
  await shot('avenue',[56,6.96,116],[56,5.66,94]);
  await shot('shops',[55,6.05,106.8],[60.4,6.3,99.7]);
  await shot('bridge',[56,4.86,98],[55.7,5.7,91]);
  await shot('plaza',[55.6,4.64,86],[60,7.42,79.6]);
  await shot('plan',[55,46,126],[56,3.6,106]);
  await page.evaluate(()=>lab.setNight(true,true));
  await shot('night',[56,11.9,142.5],[56,16.4,118]);
  await shot('road-night',[56,6.9,116],[56,5.23,94]);
  await shot('night-close',[56,8.2,131],[56,14,118]);
  report.walks=await page.evaluate(()=>{
    lab.setNight(false,true);lab.view(null);
    const {walker}=lab;
    return [
      [[56,143],[56,94],[55.6,86],[55.6,81.4],[57.4,79.6]],
      [[55.5,80.5],[55.5,90],[56,106],[56,143]],
      [[53.45,130],[53.45,114],[53.45,98],[55.55,94],[55.55,82]],
      [[58.55,130],[58.55,114],[58.55,98],[55.55,94],[55.55,82]],
      [[35,106],[78,106]],[[73,129],[39,129]],
    ].map(path=>{
      walker.place(...path[0],0);
      let length=0,delta=0,above=0;
      const f=walker.feet;
      for(const [x,z] of path.slice(1)){
        for(let i=0;Math.hypot(x-f.x,z-f.z)>.18;i++){
          if(i>800)return {path,blocked:f.toArray(),towards:[x,z]};
          walker.yaw=Math.atan2(x-f.x,z-f.z);
          const old=f.clone();
          walker.update(1/30,{look:{x:0,y:0},move:{x:0,y:1},sprint:false});
          delta=Math.max(delta,Math.abs(old.y-f.y));
          above=Math.max(above,f.y-lab.ground(f.x,f.z));
          length+=old.distanceTo(f);
        }
      }
      return {path,length,delta,above,ok:true};
    });
  });
  console.log(report.walks);
  const sample=()=>page.evaluate(()=>{
    const {scene,ruin,ground}=lab,s=ruin.structure;
    const batch=scene.getObjectByName('Court masonry'),m=new lab.THREE.Matrix4(),moved={};
    for(const {kind,id,instance} of batch.userData.displays){
      batch.getMatrixAt(instance,m);
      const [x,y,z]=s.pieces[id].pos;
      if(Math.hypot(m.elements[12]-x,m.elements[13]-z,m.elements[14]+y)>.15)moved[kind]=(moved[kind]??0)+1;
    }
    return {seal:scene.getObjectByName('Gate compass').visible,well:scene.getObjectByName('Star well').visible,
      broken:ruin.broken,moved,height:ground(56,118),errors:[...lab.errors]};
  });
  const blast=async(side)=>page.evaluate(async side=>{
    const {ground,ruin,THREE}=lab;
    lab.view([56,10.5,137],[56,11,118]);
    for(const [x,z,h,r] of (side?[[50.3,118,10,6],[51.45,99.85,3,4.5]]:[[56,118,8,5.5],[62.15,111.25,1.6,4.5]]))
      ruin.blast(new THREE.Vector3(x,ground(x,z)+h,z),r,5);
    lab.world.dig(56,118,3,2);
    for(let i=0;i<24;i++){lab.step(1/30,2);await ruin.world.device.queue.onSubmittedWorkDone();}
  },side);
  const reset=()=>page.evaluate(async()=>{
    lab.reset();lab.step(1/60,8);
    await lab.ruin.world.device.queue.onSubmittedWorkDone();await lab.ruin.world.read();await lab.ruin.world.readJoints();
    lab.step(1/60,4);
  });
  report.before=await sample();
  await blast(false);report.blast=await sample();await shot('blast');
  await reset();report.reset=await sample();await shot('reset',[56,10.5,137],[56,15.8,118]);
  await blast(true);report.side=await sample();await shot('side');
  await reset();report.final=await sample();
  console.log(report.before,report.blast,report.reset,report.side,report.final);
  assert.equal(report.start.arrival[2],143);
  assert.equal(report.start.houses,4);
  assert.ok(report.start.bases.every(b=>b.error<.01));
  assert.ok(Math.abs(report.start.motion)>.001);
  assert.equal(report.start.lights,report.start.slots);
  assert.ok(report.walks.every(w=>w.ok&&w.above<.3));
  for(const s of [report.before,report.reset,report.final]){
    assert.ok(s.seal&&s.well&&!s.broken&&!Object.keys(s.moved).length);
    assert.equal(s.height,report.before.height);
    assert.deepEqual(s.errors,[]);
  }
  assert.ok(!report.blast.seal&&report.blast.moved.sealBase&&report.blast.moved.atlasEntry);
  assert.ok(report.side.moved.standardN&&report.side.moved.forgeEntry);
  for(const s of [report.blast,report.side]){
    assert.ok(s.broken>0&&s.height<report.before.height-1);
    assert.deepEqual(s.errors,[]);
  }
  assert.deepEqual(report.errors,[]);
  report.passed=true;
}finally{
  writeFileSync(dir+'report.json',JSON.stringify(report,null,2));
  await browser.close();
}
