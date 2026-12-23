import {chromium} from 'playwright-core';
import {guard} from './no-pointer-lock.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {forge} from '../src/entrance-plan.js';

guard(chromium);
const dir='AI_HANDOFF/evidence/forge/';
mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio','--ignore-gpu-blocklist','--use-angle=d3d11']});
const report={errors:[]};
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  page.on('pageerror',e=>{console.error(e);report.errors.push(e.message);});
  page.on('console',m=>{
    if(/shader error|GL_INVALID|no buildings|WebGLProgram|VALIDATION_ERROR|mergeGeometries/i.test(m.text())){
      console.error(m.text().slice(0,1400));report.errors.push(m.text().slice(0,1400));
    }
  });
  const url='http://127.0.0.1:5551/?sandbox&forge&first';
  await page.goto(url+'&capture');
  await page.waitForFunction(()=>window.lab?.ready,null,{timeout:90000});
  report.start=await page.evaluate(({name,x,z})=>{
    lab.begin();lab.step(1/60,9);
    const {scene,ruin,walker}=lab;
    const s=ruin.structure,parts=s.pieces.filter(p=>p.group===name),overlap=[];
    for(const a of parts.filter(p=>['cupboard','counter','iron'].includes(p.role))){
      for(const b of parts){
        if(a===b)continue;
        const depth=Math.min(...a.size.map((v,i)=>(v+b.size[i])*.5-Math.abs(a.pos[i]-b.pos[i])));
        if(depth>1e-5)overlap.push([a.role,b.role,depth]);
      }
    }
    const lights=scene.getObjectByName('Court lantern light');
    const wand=scene.getObjectByName('Turning wand');
    const sign=scene.getObjectByName('Sign miniature');
    const yaw=wand.rotation.y,signY=sign.position.y;lab.step(1/60,40);
    return {build:document.querySelector('script[type=module][src*="index-"]').src,
      at:walker.feet.toArray(),floor:lab.world.walk(x,z),overlap,lights:lights.count,slots:lights.instanceMatrix.count,
      motion:wand.rotation.y-yaw,signMotion:sign.position.y-signY,
      parts:scene.getObjectByName('Court masonry').userData.displays.filter(d=>d.kind.startsWith('forge')).map(d=>[d.kind,s.weldsOf[d.id].length])};
  },forge);
  console.log(report.start);
  const {x,z}=forge,H=report.start.floor;
  const shot=async(name,eye,target)=>{
    await page.evaluate(([eye,target])=>{if(eye)lab.view(eye,target);lab.step(1/60,4);},[eye,target]);
    await page.screenshot({path:dir+name+'.jpg',quality:94});
  };
  await shot('arrival');
  await shot('sign',[55.5,H+1.68,z+4.6],[52.9,H+2.13,z+.64]);
  await shot('street',[56,H+1.69,z+6],[54,H+1.74,z]);
  await shot('inside',[x+1.27,H+1.62,z],[x-.7,H+1.43,z]);
  await shot('wand',[x+.55,H+1.72,z+.23],[x-.82,H+1.44,z]);
  await shot('rack',[x+.41,H+1.6,z-.4],[x-.13,H+1.35,z+1.9]);
  await page.evaluate(()=>lab.setNight(true,true));
  await shot('night',[x+1.08,H+1.63,z+.16],[x-.77,H+1.42,z]);
  await shot('street-night',[56,H+1.69,z+1.6],[52.8,H+1.64,z]);
  const walk=()=>page.evaluate(({x,z})=>{
    lab.view(null);lab.setNight(false,true);lab.third=false;
    const {walker:w}=lab, f=w.feet;
    const move=(yaw,n)=>{
      w.yaw=yaw;
      for(let i=0;i<n;i++) w.update(1/60,{look:{x:0,y:0},move:{x:0,y:1},sprint:false});
      return f.toArray();
    };
    return [-.36,0,.36].map(offset=>{
      w.place(56,z+offset,-Math.PI/2);
      const desk=move(-Math.PI/2,120);
      const street=move(Math.PI/2,75);
      const back=move(-Math.PI/2,100);
      w.place(56,z+1.48,0);
      const window=move(-Math.PI/2,110);
      w.place(x+.51,z,0);
      const shelf=move(0,55);
      return {offset,desk,street,back,window,shelf};
    });
  },forge);
  report.walks=await walk();
  report.cameras=await page.evaluate(({x,z})=>{
    lab.third=true;
    return [0,Math.PI/2,Math.PI,-Math.PI/2].map(a=>{
      lab.walker.place(x+.52,z,a);lab.walker.pitch=.09;lab.step(1/60,10);
      const o=lab.walker.feet.clone();o.y+=1.66;
      const d=lab.camera.position.clone().sub(o),length=d.length();
      return {a,eye:lab.camera.position.toArray(),blocked:length>.01 && lab.ruin.sweepBall(o,d,.99,.085)!==null};
    });
  },forge);
  const sample=()=>page.evaluate(()=>{
    const {scene,ruin,THREE}=lab,m=new THREE.Matrix4(),b=scene.getObjectByName('Court masonry');
    const moved=[];
    for(const {kind,id,instance} of b.userData.displays.filter(d=>d.kind.startsWith('forge'))){
      b.getMatrixAt(instance,m);
      const [x,y,z]=ruin.structure.pieces[id].pos;
      if(Math.hypot(m.elements[12]-x,m.elements[13]-z,m.elements[14]+y)>.15)moved.push(kind);
    }
    return {active:scene.getObjectByName('Wand forge').visible,sign:scene.getObjectByName('Floating wand sign').visible,
      whale:scene.getObjectByName('Atlas whale').visible,brew:scene.getObjectByName('Moonbrew').visible,broken:ruin.broken,moved,errors:[...lab.errors]};
  });
  report.before=await sample();
  for(const i of [1,2]){
    await page.evaluate(async({x,z})=>{
      lab.third=false;const {ruin,world,THREE}=lab;
      lab.view([57,world.walk(x,z)+1.81,z],[x,world.walk(x,z)+1.43,z]);
      // Strike the bench from the rear so both halves can move towards the aisle.
      ruin.blast(new THREE.Vector3(x-1.1,world.walk(x,z)+.49,z),3.15,4);
      for(let j=0;j<22;j++){lab.step(1/30,2);await ruin.world.device.queue.onSubmittedWorkDone();}
    },forge);
    report['blast'+i]=await sample();
    if(i===1)await shot('blast');
    await page.evaluate(async()=>{
      lab.reset();lab.step(1/60,8);
      const w=lab.ruin.world;await w.device.queue.onSubmittedWorkDone();await w.read();await w.readJoints();lab.step(1/60,4);
    });
    report['reset'+i]=await sample();
    if(i===1)await shot('reset',[x+1.27,H+1.62,z],[x-.7,H+1.43,z]);
    report['walk'+i]=await walk();
  }
  console.log(report.walks,report.cameras,report.before,report.blast1,report.reset1,report.blast2,report.reset2);
  assert.deepEqual(report.start.overlap,[]);
  assert.equal(report.start.lights,report.start.slots);
  assert.ok(Math.abs(report.start.motion)>.01);
  assert.ok(Math.abs(report.start.signMotion)>.001);
  assert.ok(report.start.parts.length===11 && report.start.parts.every(([,n])=>n>0));
  for(const path of [...report.walks,...report.walk1,...report.walk2]){
    assert.ok(Math.abs(path.desk[0]-(x-.19))<.03 && path.street[0]>55.6);
    assert.ok(Math.abs(path.back[0]-path.desk[0])<.03 && Math.abs(path.window[0]-(x+1.72))<.03);
    assert.ok(Math.abs(path.shelf[2]-(z+1.44))<.03);
  }
  assert.ok(report.cameras.every(c=>!c.blocked));
  for(const item of [report.before,report.reset1,report.reset2]){
    assert.ok(item.active && item.sign && item.whale && item.brew && !item.broken && !item.moved.length && !item.errors.length);
  }
  for(const item of [report.blast1,report.blast2]){
    assert.ok(!item.active && item.whale && item.brew && item.broken>0 && !item.errors.length);
    assert.ok(item.moved.includes('forgeSocket') && item.moved.includes('forgeBench'));
    assert.ok(item.moved.includes('forgeSign') && !item.sign);
  }
  await page.goto(url);
  await page.waitForFunction(()=>window.lab?.ready,null,{timeout:90000});
  await page.keyboard.press('Enter');
  await page.waitForFunction(()=>document.querySelector('#title')?.classList.contains('gone'));
  const keyWalk=async(key,test)=>{
    await page.keyboard.down(key);
    try {await page.waitForFunction(test,null,{timeout:12000});}
    finally {await page.keyboard.up(key);}
    await page.waitForTimeout(480);
    return page.evaluate(()=>lab.walker.feet.toArray());
  };
  report.entry=await keyWalk('w',()=>lab.walker.feet.x<51.98);
  await page.screenshot({path:dir+'live.jpg',quality:94});
  await keyWalk('w',()=>lab.walker.feet.x<51.29);
  await page.screenshot({path:dir+'close.jpg',quality:94});
  await page.keyboard.press('v');
  await page.waitForFunction(()=>lab.third);
  await page.keyboard.press('l');
  await page.waitForFunction(()=>lab.world.night.value>.95);
  report.exit=await keyWalk('s',()=>lab.walker.feet.x>55.75);
  report.liveErrors=await page.evaluate(()=>lab.errors);
  console.log(report.entry,report.exit);
  assert.deepEqual([...report.errors,...report.liveErrors],[]);
  report.passed=true;
}finally{
  writeFileSync(dir+'report.json',JSON.stringify(report,null,2));
  await browser.close();
}
