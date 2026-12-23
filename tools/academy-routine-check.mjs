import {chromium} from 'playwright-core';
import {guard} from './no-pointer-lock.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const dir='AI_HANDOFF/evidence/NPC-04/';
mkdirSync(dir,{recursive:true});
guard(chromium);
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio','--ignore-gpu-blocklist','--use-angle=d3d11']});
const data={errors:[],version:browser.version()};
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  page.on('pageerror',e=>{data.errors.push(e.message);console.error(e.message)});
  page.on('console',m=>{if(/shader error|GL_INVALID|no buildings|WebGLProgram|VALIDATION_ERROR|academy cast|No target node|\[frame\]/i.test(m.text()))data.errors.push(m.text().slice(0,900))});
  const url='http://127.0.0.1:5551/?sandbox&classmates&third';
  const open=async suffix=>{
    await page.goto(url+suffix);
    await page.waitForFunction(()=>window.lab?.ready&&lab.academyCast?.ready,null,{timeout:120000});
  };
  const shot=name=>page.screenshot({path:dir+name+'.jpg',quality:95});
  await open('&capture&quality=balanced');
  data.build=await page.evaluate(()=>{
    lab.begin();lab.third=false;
    const h=lab.ground(12,86.6)+.15;
    lab.view([12,h+2.25,82.55],[12,h+1,88.5]);lab.reset();lab.step(1/60,3);
    return document.querySelector('script[src*="index-"]').src;
  });
  console.log(data.build);
  await shot('start');
  for(const [frames,name] of [[93,'crossing'],[86,'arcade'],[148,'terrace']]){
    data[name]=await page.evaluate(n=>{
      lab.step(1/30,n);
      return lab.academyCast.actors.map(a=>[a.id,a.state,a.travel,a.stopsMade,a.actions.walk.getEffectiveWeight()]);
    },frames);
    console.log(name,data[name]);await shot(name);
  }
  data.watch=await page.evaluate(()=>{
    lab.reset();lab.step(1/60,2);
    const a=lab.academyCast.actors[3],p=a.root.position;
    lab.teleport(p.x-1.28,p.z,p.x,p.z);
    lab.view([p.x-2.3,p.y+1.6,p.z+.02],[p.x,p.y+1.28,p.z]);
    lab.step(1/30,44);
    return {state:a.state,dot:-Math.sin(a.root.rotation.y),speed:a.speed,at:p.toArray(),player:lab.walker.feet.toArray()};
  });
  console.log(data.watch);await shot('watch');
  data.resume=await page.evaluate(()=>{
    const a=lab.academyCast.actors[3];
    lab.teleport(12,84.2,12,89);lab.view([12,10.1,82.55],[12,8.9,88.5]);lab.step(1/30,185);
    return {state:a.state,travel:a.travel};
  });
  data.court=await page.evaluate(()=>{
    const cast=lab.academyCast,actors=cast.actors;
    lab.reset();lab.step(1/60,2);
    const runs=actors.map(a=>({name:a.id,states:{},gap:0,fullStride:0,drift:0}));
    const anchors=actors.map(()=>[null,null]);
    let minDistance=Infinity,passes=0,close=false,hidden=0;
    const v=new lab.THREE.Vector3();
    const boots=actors.map(a=>{
      const mesh=a.root.getObjectByName('Saddle'),pos=mesh.geometry.attributes.position,ids=[[],[]];
      for(let i=0;i<pos.count;i++)if(pos.getY(i)<.045)ids[+(pos.getX(i)<0)].push(i);
      return {mesh,ids};
    });
    for(let i=0;i<60*50;i++){
      cast.update(1/50,lab.camera,lab.walker.feet);
      let gap=Infinity;
      actors.forEach((a,j)=>{
        if(!a.seated)hidden++;
        const run=runs[j];
        run.states[a.state]=(run.states[a.state]??0)+1;
        for(const b of actors)if(b!==a)gap=Math.min(gap,a.root.position.distanceTo(b.root.position));
        const {mesh,ids}=boots[j];
        let low=Infinity;
        for(let side=0;side<2;side++){
          const phase=(a.travel/1.23+side*.5)%1;
          const flat=a.root.visible&&a.actions.walk.weight===1&&a.speed>0&&Math.abs(a.turn)<1e-6&&phase>.115&&phase<.35;
          if(!flat)anchors[j][side]=null;
          if(!a.root.visible)continue;
          let now;
          for(const id of ids[side]){
            mesh.getVertexPosition(id,v).applyMatrix4(mesh.matrixWorld);
            low=Math.min(low,v.y);
            if(!now)now=v.clone();
          }
          if(flat){
            anchors[j][side]??=now;
            run.drift=Math.max(run.drift,anchors[j][side].distanceTo(now));run.fullStride++;
          }
        }
        if(a.root.visible)run.gap=Math.max(run.gap,Math.abs(low-a.root.position.y));
        run.metres=a.travel;run.stops=a.stopsMade;run.detours=a.detours;
      });
      if(!close&&gap<1.25){passes++;close=true}
      if(gap>1.4)close=false;
      minDistance=Math.min(gap,minDistance);
    }
    return {runs,passes,minDistance,hidden};
  });
  console.log(data.court);
  data.blast=await page.evaluate(async()=>{
    const {academyCast:c,ruin:r}=lab;
    lab.reset();lab.step(1/30,3);
    const a=c.actors[1];
    r.blast(a.root.position.clone().add(new lab.THREE.Vector3(0,.25,0)),3.7,6);
    for(let i=0;i<24;i++){lab.step(1/30,2);await r.world.device.queue.onSubmittedWorkDone()}
    const hidden=c.actors.filter(a=>!a.seated&&!a.root.visible).length;
    lab.reset();lab.step(1/30,8);
    const restored=c.actors.every(a=>a.seated&&a.root.visible&&a.root.position.distanceTo(a.home)<.001);
    lab.step(1/30,105);
    return {hidden,restored,walked:a.travel,errors:lab.errors};
  });
  console.log(data.blast);
  await open('');
  await page.keyboard.press('Enter');
  await page.waitForFunction(()=>lab.third&&lab.academyCast.actors.some(a=>a.travel>1),null,{timeout:15000});
  await shot('play');
  await page.keyboard.press('l');
  await page.waitForFunction(()=>lab.world.night.value>.95);
  await shot('night');
  data.live=await page.evaluate(()=>({errors:lab.errors,feet:lab.walker.feet.toArray(),states:lab.academyCast.actors.map(a=>[a.id,a.travel,a.state])}));
  console.log(data.live,data.errors);
  assert.deepEqual([...data.errors,...data.live.errors,...data.blast.errors],[]);
  assert.ok(data.watch.dot>.99&&data.watch.state==='watch'&&!data.watch.speed&&data.resume.travel>.5);
  assert.ok(!data.court.hidden&&data.court.minDistance>.82&&data.court.passes);
  assert.ok(data.court.runs.every(r=>r.metres>10&&r.stops>=3&&r.fullStride&&r.drift<.001&&r.gap<.002));
  assert.ok(data.blast.hidden&&data.blast.restored&&data.blast.walked>.25);
  data.passed=true;
}finally{
  writeFileSync(dir+'game.json',JSON.stringify(data,null,2));
  await browser.close();
}
