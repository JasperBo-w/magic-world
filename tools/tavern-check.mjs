import {chromium} from 'playwright-core';
import {guard} from './no-pointer-lock.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {tavern} from '../src/entrance-plan.js';

guard(chromium);
const dir='AI_HANDOFF/evidence/golden-wing/';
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
  const url='http://127.0.0.1:5551/?sandbox&tavern&first';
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
    const flask=scene.getObjectByName('Winged flask');
    const tilt=flask.rotation.z,height=flask.position.y;lab.step(1/60,40);
    return {build:document.querySelector('script[type=module][src*="index-"]').src,
      at:walker.feet.toArray(),floor:lab.world.walk(x,z),overlap,lights:lights.count,slots:lights.instanceMatrix.count,
      tilt:flask.rotation.z-tilt,lift:flask.position.y-height,
      parts:scene.getObjectByName('Court masonry').userData.displays.filter(d=>d.kind.startsWith('tavern')).map(d=>[d.kind,s.weldsOf[d.id].length])};
  },tavern);
  console.log(report.start);
  const {x,z}=tavern,H=report.start.floor;
  const shot=async(name,eye,target)=>{
    await page.evaluate(([eye,target])=>{if(eye)lab.view(eye,target);lab.step(1/60,4);},[eye,target]);
    await page.screenshot({path:dir+name+'.jpg',quality:94});
  };
  await shot('arrival');
  await shot('sign',[56.6,H+1.68,z+4.5],[59.2,H+2.11,z+.76]);
  await shot('street',[56,H+1.69,z+6],[56,H+1.84,z]);
  await shot('inside',[x-1.27,H+1.59,z],[x+.7,H+1.46,z]);
  await shot('pour',[x-.42,H+1.59,z+.14],[x+.68,H+1.54,z-.12]);
  await shot('casks',[x-.36,H+1.59,z-.38],[x-.12,H+1.15,z+1.8]);
  await shot('table',[x-.63,H+1.59,z+.55],[x-.24,H+1.29,z-1.52]);
  await page.evaluate(()=>lab.setNight(true,true));
  await shot('night',[x-1.12,H+1.62,z-.09],[x+.64,H+1.47,z]);
  await shot('street-night',[56,H+1.69,z+1.56],[59.2,H+1.64,z]);
  const walk=()=>page.evaluate(({x,z})=>{
    lab.view(null);lab.setNight(false,true);lab.third=false;
    const {walker:w}=lab, f=w.feet;
    const move=(yaw,n)=>{
      w.yaw=yaw;
      for(let i=0;i<n;i++) w.update(1/60,{look:{x:0,y:0},move:{x:0,y:1},sprint:false});
      return f.toArray();
    };
    return [-.36,0,.36].map(offset=>{
      w.place(56,z+offset,Math.PI/2);
      const bar=move(Math.PI/2,120);
      const forge=move(-Math.PI/2,180);
      const back=move(Math.PI/2,180);
      w.place(56,z+1.48,0);
      const window=move(Math.PI/2,110);
      w.place(x-.41,z,0);
      const barrels=move(0,55);
      const table=move(Math.PI,80);
      return {offset,bar,forge,back,window,table,barrels};
    });
  },tavern);
  report.walks=await walk();
  report.cameras=await page.evaluate(({x,z})=>{
    lab.third=true;
    return [0,Math.PI/2,Math.PI,-Math.PI/2].map(a=>{
      lab.walker.place(x-.52,z,a);lab.walker.pitch=.09;lab.step(1/60,10);
      const o=lab.walker.feet.clone();o.y+=1.66;
      const d=lab.camera.position.clone().sub(o),length=d.length();
      return {a,eye:lab.camera.position.toArray(),blocked:length>.01 && lab.ruin.sweepBall(o,d,.99,.085)!==null};
    });
  },tavern);
  const sample=()=>page.evaluate(()=>{
    const {scene,ruin,THREE}=lab,m=new THREE.Matrix4(),b=scene.getObjectByName('Court masonry');
    const moved=[];
    for(const {kind,id,instance} of b.userData.displays.filter(d=>d.kind.startsWith('tavern'))){
      b.getMatrixAt(instance,m);
      const [x,y,z]=ruin.structure.pieces[id].pos;
      if(Math.hypot(m.elements[12]-x,m.elements[13]-z,m.elements[14]+y)>.15)moved.push(kind);
    }
    return {active:scene.getObjectByName('Golden pour').visible,forge:scene.getObjectByName('Wand forge').visible,
      whale:scene.getObjectByName('Atlas whale').visible,brew:scene.getObjectByName('Moonbrew').visible,broken:ruin.broken,moved,errors:[...lab.errors]};
  });
  report.before=await sample();
  for(const i of [1,2]){
    await page.evaluate(async({x,z})=>{
      lab.third=false;const {ruin,world,THREE}=lab;
      lab.view([57,world.walk(x,z)+1.81,z],[x,world.walk(x,z)+1.43,z]);
      // Strike from behind the bar to send the tankard into the aisle.
      ruin.blast(new THREE.Vector3(x+1.1,world.walk(x,z)+.49,z),3.15,4);
      for(let j=0;j<22;j++){lab.step(1/30,2);await ruin.world.device.queue.onSubmittedWorkDone();}
    },tavern);
    report['blast'+i]=await sample();
    if(i===1)await shot('blast');
    await page.evaluate(async()=>{
      lab.reset();lab.step(1/60,8);
      const w=lab.ruin.world;await w.device.queue.onSubmittedWorkDone();await w.read();await w.readJoints();lab.step(1/60,4);
    });
    report['reset'+i]=await sample();
    if(i===1)await shot('reset',[x-1.27,H+1.62,z],[x+.7,H+1.43,z]);
    report['walk'+i]=await walk();
  }
  console.log(report.walks,report.cameras,report.before,report.blast1,report.reset1,report.blast2,report.reset2);
  assert.deepEqual(report.start.overlap,[]);
  assert.equal(report.start.lights,report.start.slots);
  assert.ok(Math.abs(report.start.tilt)>.01);
  assert.ok(Math.abs(report.start.lift)>.001);
  assert.ok(report.start.parts.length===13 && report.start.parts.every(([,n])=>n>0));
  for(const path of [...report.walks,...report.walk1,...report.walk2]){
    assert.ok(Math.abs(path.bar[0]-(x+.01))<.03 && Math.abs(path.forge[0]-51.26)<.03);
    assert.ok(Math.abs(path.back[0]-path.bar[0])<.03 && Math.abs(path.window[0]-(x-1.72))<.03);
    assert.ok(Math.abs(path.table[2]-(z-.59))<.03 && Math.abs(path.barrels[2]-(z+1.17))<.03);
  }
  assert.ok(report.cameras.every(c=>!c.blocked));
  for(const item of [report.before,report.reset1,report.reset2]){
    assert.ok(item.active && item.forge && item.whale && item.brew && !item.broken && !item.moved.length && !item.errors.length);
  }
  for(const item of [report.blast1,report.blast2]){
    assert.ok(!item.active && item.forge && item.whale && item.brew && item.broken>0 && !item.errors.length);
    assert.ok(item.moved.includes('tavernCup') && item.moved.includes('tavernBar'));
    assert.ok(item.moved.includes('tavernShelf') && item.moved.includes('tavernCasks'));
  }
  report.cast=await page.evaluate(({x,z})=>{
    const {walker:w,ruin:r,spells:s}=lab;
    lab.view(null);lab.third=false;
    w.place(56,z,Math.PI/2);w.pitch=.087;
    s.select(0);lab.step(1/60,20);
    const original=r.fireImpact;
    let hit=null;
    r.fireImpact=function(p,charge,contact){
      hit={at:p.toArray(),charge,contact:!!contact};
      return original.call(this,p,charge,contact);
    };
    try{
      s.press();lab.step(1/60,48);s.release();lab.step(1/60,65);
      return {hit,broken:r.broken,errors:[...lab.errors]};
    }finally{r.fireImpact=original;}
  },tavern);
  console.log('Fireball',report.cast);
  assert.ok(report.cast.hit?.contact && report.cast.hit.at[0]>x-1.7 && Math.abs(report.cast.hit.at[2]-z)<.8);
  assert.deepEqual(report.cast.errors,[]);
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
  report.entry=await keyWalk('w',()=>lab.walker.feet.x>59.65);
  await page.screenshot({path:dir+'live.jpg',quality:94});
  await keyWalk('w',()=>lab.walker.feet.x>60.53);
  await page.screenshot({path:dir+'close.jpg',quality:94});
  await page.keyboard.press('v');
  await page.waitForFunction(()=>lab.third);
  await page.keyboard.press('l');
  await page.waitForFunction(()=>lab.world.night.value>.95);
  report.exit=await keyWalk('s',()=>lab.walker.feet.x<51.74);
  assert.ok(report.entry[0]>x-1.16 && report.exit[0]<52.61);
  report.liveErrors=await page.evaluate(()=>lab.errors);
  console.log(report.entry,report.exit);
  assert.deepEqual([...report.errors,...report.liveErrors],[]);
  report.passed=true;
}finally{
  writeFileSync(dir+'report.json',JSON.stringify(report,null,2));
  await browser.close();
}
