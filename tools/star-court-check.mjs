import {chromium} from 'playwright-core';
import {guard} from './no-pointer-lock.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';

guard(chromium);
const dir='AI_HANDOFF/evidence/star-court/';
mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--ignore-gpu-blocklist','--use-angle=d3d11','--mute-audio']});
const report={errors:[]};
try {
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  page.on('pageerror',e=>{console.log(e.message);report.errors.push(e.message);});
  page.on('console',m=>{
    if(/shader error|GL_INVALID|no buildings|WebGLProgram|VALIDATION_ERROR/i.test(m.text())){
      console.log(m.text().slice(0,1400));report.errors.push(m.text().slice(0,1400));
    }
  });
  await page.goto('http://127.0.0.1:5551/?sandbox&first&capture&plaza');
  await page.waitForFunction(()=>window.lab?.ready,null,{timeout:90000});
  report.start=await page.evaluate(()=>{
    lab.begin();lab.step(1/60,6);
    const {ruin,walker,scene}=lab;
    const a=scene.getObjectByName('Armillary');
    const lights=scene.getObjectByName('Court lantern light');
    const r=a?.children[0].rotation.z;
    lab.step(1/30,8);
    return {build:document.querySelector('script[type=module][src*="index-"]').src,arrival:walker.feet.toArray(),stops:lab.townStops().length,
      parts:scene.getObjectByName('Court masonry')?.userData.displays.length,
      lights:lights.count,slots:lights.instanceMatrix.count,
      motion:a?.children[0].rotation.z-r,broken:ruin?.broken,errors:lab.errors};
  });
  console.log(report.start);
  assert.ok(report.start.parts);
  assert.equal(report.start.lights,report.start.slots);
  const shot=async(name,eye,target)=>{
    await page.evaluate(([eye,target])=>{if(eye)lab.view(eye,target);lab.step(1/60,3);},[eye,target]);
    await page.screenshot({path:dir+name+'.jpg',quality:94});
  };
  await shot('entry');
  await page.evaluate(()=>{lab.third=true;lab.step(1/60,10);});
  await shot('third');
  await page.evaluate(()=>{lab.third=false;lab.step(1/60,3);});
  await shot('wide',[45,7,74.5],[56,7.2,84]);
  await shot('east',[74,4.55,76.4],[57,8,83]);
  await shot('gateway',[78,4.56,77.45],[56,9.7,82.2]);
  await shot('road',[44.8,4.52,71.3],[56,9,83.25]);
  await shot('west',[41,4.48,78.4],[56,8.68,83.4]);
  await shot('arch',[55.95,4.55,85.2],[55.3,6.11,94]);
  await shot('spire',[46.5,5.4,76.6],[35,11.7,86]);
  await shot('well',[53,4.6,77],[60,7,80]);
  await shot('tower',[58,4.7,76.3],[51,8.3,88]);
  await shot('shops',[54.7,4.45,80.8],[65,6.2,84.5]);
  await shot('overlook',[55.55,8.7,93.3],[58.4,6.4,79.6]);
  await shot('above',[41,30,67],[57,4,85]);
  await page.evaluate(()=>lab.setNight(true,true));
  await shot('night',[42,4.5,76.8],[56,8.8,88.3]);
  await shot('evening',[74,4.55,77.3],[57,8.6,83]);
  await shot('moon',[68,4.5,76.1],[56,8.4,83]);
  report.walks=await page.evaluate(()=>{
    lab.setNight(false,true);lab.view(null);
    const {walker}=lab;
    const paths=[
      [[44,76.4],[55.5,77],[55.5,89],[56,106]],
      [[46.4,80],[46.4,93.2],[69.8,93.2],[73,93.2],[78,93],[78,80]],
      [[72,93.2],[46.4,93.2],[46.4,80]],
      [[57,84.55],[77,84.55]],
      [[43,78],[55,77.1],[65,77.1],[70,81.8],[56,81.8],[44,81.8]],
      [[44,82],[32,106]]
    ];
    return paths.map(path=>{
      walker.place(...path[0],0);
      let height=0,delta=0;
      for(const [x,z] of path.slice(1)){
        const f=walker.feet;
        for(let i=0;Math.hypot(x-f.x,z-f.z)>.225;i++){
          if(i>390) return {blocked:f.toArray(),towards:[x,z],height,delta};
          walker.yaw=Math.atan2(x-f.x,z-f.z);
          const old=f.y;
          walker.update(1/30,{look:{x:0,y:0},move:{x:0,y:1},sprint:true});
          height=Math.max(height,f.y-lab.ground(f.x,f.z));
          delta=Math.max(delta,Math.abs(old-f.y));
        }
      }
      return {path,height,delta,ok:true};
    });
  });
  console.log(report.walks);
  const sample=()=>page.evaluate(()=>{
    const {scene,ruin,ground,world}=lab;
    const y=ground(55.5,93.2)+4.15;
    const links=scene.getObjectByName('Court masonry'),m=new lab.THREE.Matrix4();
    const moved={};
    for(const {kind,id,instance} of links.userData.displays){
      links.getMatrixAt(instance,m);
      const [x,z,h]=ruin.structure.pieces[id].pos;
      const d=Math.hypot(m.elements[12]-x,m.elements[13]-h,m.elements[14]+z);
      if(d>.15) moved[kind]=(moved[kind]??0)+1;
    }
    return {well:scene.getObjectByName('Star well').visible,broken:ruin.broken,
      deck:world.walk(55.5,93.2,y)-ground(55.5,93.2),moved,errors:lab.errors};
  });
  report.before=await sample();
  const blast=(offset=0)=>page.evaluate(async offset=>{
    const {ruin,ground,THREE}=lab;
    lab.view([44,7,76],[56,6,85]);
    for(const [x,z,h,r] of [[60+offset,79.6,.86,4.8],[55.5,93.2,4.1,5.4],[66,83.4,2.4,5],[51,88,8,5],[35,86,12,6]])
      ruin.blast(new THREE.Vector3(x,ground(x,z)+h,z),r,5);
    for(let i=0;i<22;i++){lab.step(1/30,2);await ruin.world.device.queue.onSubmittedWorkDone();}
  },offset);
  const reset=()=>page.evaluate(async()=>{
    lab.reset();lab.step(1/60,8);
    await lab.ruin.world.device.queue.onSubmittedWorkDone();await lab.ruin.world.read();await lab.ruin.world.readJoints();
    lab.step(1/60,3);
  });
  await blast();report.blast=await sample();await shot('blast');
  await reset();report.reset=await sample();await shot('reset',[44,6,76.4],[56,8,84.3]);
  await blast(.72);report.again=await sample();await reset();report.final=await sample();
  console.log(report.before,report.blast,report.reset,report.again,report.final);
  assert.equal(report.start.broken,0);
  assert.equal(report.start.arrival[0],42);
  assert.equal(report.start.stops,10);
  assert.ok(Math.abs(report.start.motion)>.001);
  assert.ok(report.walks.every(w=>w.ok));
  assert.ok(report.walks[1].height>4 && report.walks[2].height>4 && report.walks[0].height<.3);
  for(const s of [report.before,report.reset,report.final]){
    assert.ok(s.well && s.broken===0 && s.deck>4 && !Object.keys(s.moved).length);
    assert.deepEqual(s.errors,[]);
  }
  for(const s of [report.blast,report.again]){
    assert.ok(!s.well && s.broken>0 && s.deck<.3 && s.moved.bridge && s.moved.naveEast);
    assert.deepEqual(s.errors,[]);
  }
  assert.ok(report.again.moved.basin);
  assert.deepEqual(report.errors,[]);
  report.passed=true;
} finally {
  writeFileSync(dir+'report.json',JSON.stringify(report,null,2));
  await browser.close();
}
