import './build.mjs';
import {chromium} from 'playwright-core';
import {readFileSync as read,writeFileSync as write,existsSync} from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const base='http://127.0.0.1:5568/',url=base+'npc-preview/';
const channel=existsSync(chromium.executablePath())?'chromium':'msedge';
const browser=await chromium.launch({channel,args:['--ignore-gpu-blocklist','--use-angle=d3d11']});
const errors=[],requests=[],report={channel,version:browser.version(),errors,requests,preview:url};
try{
 const p=await browser.newPage({viewport:{width:1280,height:860},hasTouch:true});
 p.on('pageerror',e=>errors.push(e.message));
 p.on('console',m=>{if(m.type()==='error'||/PropertyBinding|No target node|shader error/i.test(m.text()))errors.push(m.text())});
 p.on('request',q=>{if(q.url().endsWith('.glb'))requests.push(q.url())});
 await p.goto(url+'?test');await p.waitForFunction(()=>window.ready,null,{timeout:15000});
 const snapshot=()=>p.evaluate(()=>lab.actors.map(a=>({
  t:a.action.time,mode:a.mode,paused:a.paused,
  pose:['Foot_L','Hand_R','Head','Hips'].flatMap(n=>a.root.getObjectByName(n).matrixWorld.toArray()),
  weights:['Expression','Twill','Saddle','gold'].map(n=>a.root.getObjectByName(n).morphTargetInfluences[0])
 })));
 const click=s=>p.locator(s).click(),btn=i=>'article:nth-child('+(i+1)+') ';
 const all=m=>click('[data-all='+m+']');
 const shot=async(name)=>p.screenshot({path:name+'.jpg',quality:96});
 report.render=await p.evaluate(async()=>{
  const {r,actors,g}=lab,gl=r.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
  const times=[];let last=performance.now();
  for(let i=0;i<46;i++){
   const t=await new Promise(requestAnimationFrame);if(i>5)times.push(t-last);last=t;
  }
  times.sort((a,b)=>a-b);
  return {renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),
   canvas:[gl.drawingBufferWidth,gl.drawingBufferHeight],viewport:[innerWidth,innerHeight],frames:times.length,
   medianFrameMs:times[20],p95FrameMs:times[37],calls:r.info.render.calls,triangles:r.info.render.triangles,
   clips:g.animations.map(a=>a.name),uniqueClips:new Set(actors.flatMap(a=>Object.values(a.actions).map(b=>b.getClip()))).size,
   skeletons:new Set(actors.map(a=>a.root.getObjectByName('Twill').skeleton)).size,
   jointInstances:new Set(actors.flatMap(a=>a.root.getObjectByName('Twill').skeleton.bones)).size,
   missing:actors.flatMap(a=>g.animations.flatMap(c=>c.tracks.filter(t=>!a.root.getObjectByName(t.name.split('.')[0])))).length};
 });
 assert.equal(report.render.uniqueClips,2);assert.equal(report.render.jointInstances,156);assert.equal(report.render.missing,0);
 assert.equal(requests.length,1);assert.equal(report.render.skeletons,3);
 report.pauseChecks=[];
 for(const mode of ['idle','walk']){
  await all(mode);
  for(let i=0;i<3;i++){
   await click(btn(i)+'.pause');
   const before=await snapshot();await p.waitForTimeout(330);const after=await snapshot();
   for(let k=0;k<3;k++){
    assert.equal(after[k].mode,mode);assert.equal(after[k].paused,k===i);
    if(k===i)assert.deepEqual(before[k],after[k]);
    else{assert.notEqual(before[k].t,after[k].t);assert.notDeepEqual(before[k].pose,after[k].pose)}
   }
   report.pauseChecks.push({mode,paused:i,before:before.map(a=>a.t),after:after.map(a=>a.t)});
   await click(btn(i)+'.pause');
  }
 }
 await click(btn(1)+'[data-move=idle]');
 const mixed=await snapshot();assert.deepEqual(mixed.map(s=>s.mode),['walk','idle','walk']);
 assert.deepEqual(mixed.map(s=>s.weights.slice(2)),[[1,1],[0,0],[1,1]]);
 assert.equal(mixed[1].weights[1],0);
 await all('pause');const frozen=await snapshot();await p.waitForTimeout(180);assert.deepEqual(await snapshot(),frozen);
 await all('pause');assert((await snapshot()).every(a=>!a.paused));
 async function pose(mode,time){
  await p.evaluate(([mode,t])=>{
   lab.all(mode);lab.actors.forEach(a=>{a.step(t);a.paused=true});lab.update();lab.paint();
  },[mode,time]);
 }
 await pose('idle',.48);
 for(const view of ['front','angle','back','face','side']){
  await click('[data-view='+view+']');await shot(view);
 }
 await pose('walk',.09);
 for(const view of ['side','feet','angle']){
  await click('[data-view='+view+']');await shot('walk-'+view);
 }
 await p.mouse.move(550,420);await p.mouse.down();await p.mouse.move(700,420);await p.mouse.up();
 assert(Math.abs(await p.evaluate(()=>lab.actors[0].root.rotation.y)-.0)>.1);
 await click('[data-view=angle]');await all('idle');await p.mouse.move(10,80);await shot('viewer');
 await p.setViewportSize({width:320,height:670});await p.waitForTimeout(200);
 await p.tap(btn(2)+'[data-move=walk]');await p.tap(btn(0)+'.pause');
 const mobile=await snapshot();assert.equal(mobile[2].mode,'walk');assert(mobile[0].paused);
 report.mobile=await p.evaluate(()=>({width:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight,
  overflow:[...document.querySelectorAll('button,article,a')].filter(b=>b.scrollWidth>b.clientWidth+1||b.getBoundingClientRect().right>innerWidth+1).map(b=>b.textContent)}));
 assert.equal(report.mobile.width,320);assert.deepEqual(report.mobile.overflow,[]);await shot('mobile');
 report.http={};
 const game='http://127.0.0.1:5551/';
 for(const [link,file] of [[url,'index.html'],[url+'shared.glb','shared.glb'],...[ 'walk','idle','carry-turn'].map(n=>[base+n+'/','../'+n+'/index.html']),[game+'?sandbox','../../../dist/index.html'],[game+'assets/index-C2x6aILb.js','../../../dist/assets/index-C2x6aILb.js']]){
  const res=await fetch(link);assert.equal(res.status,200);
  const bytes=Buffer.from(await res.arrayBuffer());assert(bytes.equals(read(file)),link);
  report.http[link]={status:res.status,sha256:createHash('sha256').update(bytes).digest('hex')};
 }
 console.log(report.render,report.mobile,errors);assert.deepEqual(errors,[]);
 write('check.json',JSON.stringify(report,null,2)+'\n');
}finally{await browser.close()}
