import {chromium} from 'playwright-core';
import {guard} from './no-pointer-lock.mjs';
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const before=process.argv.includes('--before');
const label=before?'before':'after';
const dir='AI_HANDOFF/evidence/NPC-03/';
mkdirSync(dir,{recursive:true});
guard(chromium);
const browser=await chromium.launch({channel:'msedge',headless:true,
  args:['--mute-audio','--ignore-gpu-blocklist','--use-angle=d3d11','--enable-precise-memory-info']});
const data={errors:[],version:browser.version()};
try {
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  data.models=[];
  page.on('response',r=>{if(/shared-.*\.glb/.test(r.url()))data.models.push([r.status(),r.url()])});
  const cdp=await page.context().newCDPSession(page);
  page.on('pageerror',e=>data.errors.push(e.message));
  page.on('console',m=>{if(/shader error|GL_INVALID|no buildings|WebGLProgram|VALIDATION_ERROR|academy cast|No target node/i.test(m.text()))data.errors.push(m.text().slice(0,900))});
  await page.goto('http://127.0.0.1:5551/?sandbox&academy&first&capture&quality=balanced');
  await page.waitForFunction(()=>window.lab?.ready,null,{timeout:90000});
  data.start=await page.evaluate(()=>{
    lab.begin();
    const h=lab.ground(12,86.6)+.15;
    lab.teleport(12,84.2,12,89);
    lab.view([12,h+1.55,84.2],[12,h+1.03,88.5]);lab.step(1/60,5);
    const gl=lab.renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
    return {h,gpu:ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),build:document.querySelector('script[src*="index-"]').src,
      player:!!lab.me,other:!!lab.wizard,drill:!!lab.drill,spells:lab.spells.keys(),quality:lab.quality.label};
  });
  console.log(data.start);
  if(!before)await page.waitForFunction(()=>window.lab.academyCast?.ready||window.lab.academyCast?.error,null,{timeout:30000});
  await page.evaluate(()=>lab.step(1/60,12));
  await cdp.send('HeapProfiler.collectGarbage');
  data.perf=await page.evaluate(async()=>{
    const r=lab.renderer,info=r.info;info.autoReset=false;
    const times=[],next=()=>new Promise(resolve=>requestAnimationFrame(resolve));
    let t=await next();
    for(let i=0;i<115;i++){
      info.reset();lab.step(1/60);
      const now=await next();if(i>=25)times.push(now-t);t=now;
    }
    info.autoReset=true;
    const avg=times.reduce((a,b)=>a+b)/times.length;
    times.sort((a,b)=>a-b);
    return {samples:times.length,fps:1000/avg,median:times[45],p95:times[85],calls:info.render.calls,
      triangles:info.render.triangles,...info.memory,view:lab.camera.position.toArray()};
  });
  await cdp.send('HeapProfiler.collectGarbage');
  data.heap=await cdp.send('Runtime.getHeapUsage');
  console.log(data.perf,data.heap);
  await page.screenshot({path:dir+label+'.jpg',quality:95});
  if(!before){
    data.people=await page.evaluate(()=>{
      const {actors,error}=lab.academyCast;
      if(error)throw Error(error);
      const v=new lab.THREE.Vector3();
      const people=actors.map(a=>({id:a.id,visible:a.root.visible,position:a.root.position.toArray(),time:a.action.time,
        head:a.root.getObjectByName('Head').getWorldPosition(v).y-a.root.position.y,maxGap:0}));
      for(let k=0;k<12;k++){
        lab.step(1/30,3);
        actors.forEach((a,i)=>{
          const boots=a.root.getObjectByName('Saddle'),pos=boots.geometry.attributes.position;
          const low=[Infinity,Infinity];
          for(let j=0;j<pos.count;j++)if(pos.getY(j)<.045){
            const side=+(pos.getX(j)<0);
            boots.getVertexPosition(j,v).applyMatrix4(boots.matrixWorld);
            low[side]=Math.min(low[side],v.y);
          }
          const m=new lab.THREE.Matrix4();
          lab.ruin.mesh.getMatrixAt(a.instance,m);
          const top=m.elements[13]+m.elements[9]*.5;
          people[i].maxGap=Math.max(people[i].maxGap,...low.map(y=>Math.abs(y-top)));
          people[i].end=a.action.time;
        });
      }
      return people;
    });
    console.log(data.people);
    const h=data.start.h;
    async function shot(name,eye,aim,night=false){
      const result=await page.evaluate(([eye,aim,night])=>{
        lab.setNight(night,true);lab.view(eye,aim);lab.step(1/60,4);
        return lab.academyCast.actors.map(a=>a.root.visible&&a.root.parent.visible);
      },[eye,aim,night]);
      await page.screenshot({path:dir+name+'.jpg',quality:95});
      return result;
    }
    await shot('evening',[12,h+1.55,84.2],[12,h+1.03,88.5],true);
    await shot('nora',[10.41,h+1.55,86.89],[9.52,h+1.4,87.88]);
    await shot('shoes',[13.93,h+.4,86.77],[14.48,h+.18,87.88]);
    data.medium=await shot('approach',[12,h+1.55,72],[12,h+1.1,89]);
    data.far=await shot('far',[12,h+2.5,45],[12,h+1,88]);
    data.returned=await shot('return',[12,h+1.55,84.2],[12,h+1.03,88.5]);
    data.destruction=await page.evaluate(async()=>{
      const {ruin:r,academyCast:cast}=lab;
      const a=cast.actors[0];
      r.blast(a.root.position.clone().add(new lab.THREE.Vector3(0,.25,0)),3.7,6);
      for(let i=0;i<24;i++){lab.step(1/30,2);await r.world.device.queue.onSubmittedWorkDone()}
      const during=cast.actors.map(a=>({id:a.id,seated:a.seated,visible:a.root.visible}));
      const broken=r.broken;
      lab.reset();lab.step(1/60,8);await r.world.device.queue.onSubmittedWorkDone();
      await r.world.read();await r.world.readJoints();lab.step(1/60,4);
      return {broken,during,restored:cast.actors.map(a=>a.root.visible)};
    });
    console.log(data.destruction,data.errors);
    assert.equal(data.models.length,1);assert.equal(data.models[0][0],200);
    assert.equal(data.people.length,4);
    assert.ok(data.people.every(a=>a.visible&&a.maxGap<.001&&a.time!==a.end&&a.head>1.3&&a.head<1.8));
    assert.ok(data.medium.every(Boolean)&&data.far.every(v=>!v)&&data.returned.every(Boolean));
    assert.ok(data.destruction.broken&&data.destruction.during.some(a=>!a.seated&&!a.visible)&&data.destruction.restored.every(Boolean));
    const base=JSON.parse(readFileSync(dir+'before.json'));
    for(const k of ['player','other','drill','spells','quality'])assert.deepEqual(data.start[k],base.start[k]);
    assert.deepEqual(data.perf.view,base.perf.view);
    data.captureErrors=await page.evaluate(()=>lab.errors);
    assert.deepEqual(data.captureErrors,[]);
    await page.goto('http://127.0.0.1:5551/?sandbox&classmates&first');
    await page.waitForFunction(()=>window.lab?.ready,null,{timeout:90000});
    await page.keyboard.press('Enter');
    await page.waitForFunction(()=>lab.academyCast?.ready && lab.academyCast.actors.every(a=>a.root.visible));
    await page.waitForTimeout(650);
    await page.screenshot({path:dir+'play.jpg',quality:95});
    await page.keyboard.press('v');
    await page.waitForFunction(()=>lab.third&&lab.me.body.visible);
    await page.waitForTimeout(500);
    await page.screenshot({path:dir+'third.jpg',quality:95});
    data.live=await page.evaluate(()=>({feet:lab.walker.feet.toArray(),third:lab.third,
      models:lab.academyCast.actors.map(a=>a.root.visible),quality:lab.quality.label,
      palettes:lab.academyCast.actors.map(a=>{
        const bones=new Set();a.root.traverse(o=>{if(o.isSkinnedMesh)bones.add(o.skeleton)});return bones.size;
      })}));
    assert.ok(data.live.palettes.every(n=>n===1)&&data.live.models.every(Boolean));
    assert.ok(Math.abs(data.live.feet[2]-84.2)<.1);
  }
  data.tickErrors=await page.evaluate(()=>lab.errors);
  assert.deepEqual([...data.errors,...data.tickErrors],[]);
  data.passed=true;
}finally{
  writeFileSync(dir+label+'.json',JSON.stringify(data,null,2));
  await browser.close();
}
