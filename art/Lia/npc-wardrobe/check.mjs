import './build.mjs';
import {chromium} from 'playwright-core';
import {readFileSync as read,writeFileSync as write,existsSync} from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createCanvas,loadImage} from '../../../promo/node_modules/@napi-rs/canvas/index.js';
const base='http://127.0.0.1:5568/',url=base+'npc-wardrobe/';
const channel=existsSync(chromium.executablePath())?'chromium':'msedge';
const browser=await chromium.launch({channel,args:['--ignore-gpu-blocklist','--use-angle=d3d11']});
const errors=[],requests=[],report={channel,version:browser.version(),errors,requests,preview:url};
try{
 const p=await browser.newPage({viewport:{width:1440,height:925},hasTouch:true});
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
 p.on('console',m=>{if(m.type()==='error'||/PropertyBinding|No target node|shader error/i.test(m.text())){console.log(m.text().slice(0,420));errors.push(m.text())}});
 p.on('request',q=>{if(q.url().endsWith('.glb'))requests.push(q.url())});
 await p.goto(url+'?test');await p.waitForFunction(()=>window.ready,null,{timeout:12000});
 const click=s=>p.locator(s).click(),shot=async name=>{
  await p.mouse.move(1,1);await p.evaluate(()=>lab.paint());await p.screenshot({path:name+'.jpg',quality:95});
 };
 const snapshot=()=>p.evaluate(()=>lab.actors.map(a=>({mode:a.mode,t:a.action.time,paused:a.paused,
  joints:['Head','Hand_L','Foot_R'].map(n=>a.root.getObjectByName(n).matrix.toArray()),uuid:a.root.uuid,
  weights:['Expression','Saddle','Twill','gold'].map(n=>a.root.getObjectByName(n).morphTargetInfluences[0])})));
 await shot('viewer');
 await p.evaluate(()=>lab.seek(.6));
 for(const v of ['front','face','back']){await click('[data-view='+v+']');await shot(v)}
 await click('[data-move=walk]');await p.waitForTimeout(240);await click('#play');
 const stopped=await snapshot();assert(stopped.every(a=>a.paused&&a.mode==='walk'&&a.t>0));
 await p.evaluate(()=>{const input=document.querySelector('input');input.value=.09;input.dispatchEvent(new Event('input'))});
 await click('[data-view=side]');await shot('walk-side');await click('#solo');await shot('solo');
 const before=await snapshot();assert(Math.abs(before[3].t-.09)<1e-5);
 const choices=await p.evaluate(()=>lab.choices);const variants=[];
 for(const [key,[,options]] of Object.entries(choices)){
  for(const id of Object.keys(options)){
   await p.selectOption('select[name='+key+']',id);
   assert.equal(await p.evaluate(k=>lab.config[k],key),id);
   assert.deepEqual(await snapshot(),before);variants.push([key,id]);
  }
 }
 report.pausedSwaps=variants;
 await click('[data-view=angle]');await shot('alternate');await click('#reset');
 assert(await p.evaluate(()=>JSON.stringify(lab.initial)===JSON.stringify(lab.config)));
 await click('[data-view=face]');await shot('portrait');
 await click('#group');await click('[data-view=feet]');await shot('feet');
 await click('#solo');await click('[data-view=face]');
 const board=createCanvas(1200,1170),ctx=board.getContext('2d');
 let cell=0;
 for(const hair of Object.keys(choices.hair[1]))for(const trim of Object.keys(choices.trim[1])){
  const jpg=await p.evaluate(({hair,trim})=>{
   lab.dressUp({hair,trim});lab.seek(.42);lab.paint();
   return document.querySelector('canvas').toDataURL('image/jpeg',.96).split(',')[1];
  },{hair,trim});
  const img=await loadImage(Buffer.from(jpg,'base64')),x=cell%3*400,y=Math.floor(cell/3)*390;
  ctx.drawImage(img,(img.width-img.height)/2,0,img.height,img.height,x,y,400,390);
  cell++;
 }
 write('headwear.jpg',board.toBuffer('image/jpeg',94));report.hairTrimViews=cell;
 await click('#reset');await click('#group');
 await click('[data-view=angle]');await click('#play');
 await p.selectOption('select[name=trim]','ribbon');await p.waitForTimeout(180);
 const running=await snapshot();
 assert(running.every((a,i)=>a.mode==='walk'&&!a.paused&&a.t!==before[i].t&&a.uuid===before[i].uuid&&a.t===running[0].t));
 await click('#reset');await click('[data-move=idle]');
 assert.deepEqual((await snapshot()).map(s=>s.weights.slice(1,3)),[[0,0],[0,0],[0,0],[1,0]]);
 assert.deepEqual(await p.evaluate(()=>lab.actors.map(a=>a.root.getObjectByName('gold').morphTargetInfluences[0])),[0,0,0,1]);
 report.render=await p.evaluate(async()=>{
  const {actors,r,g}=lab,gl=r.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
  const dt=[];let last=performance.now();
  for(let i=0;i<46;i++){const t=await new Promise(requestAnimationFrame);if(i>5)dt.push(t-last);last=t}
  dt.sort((a,b)=>a-b);
  return {gpu:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),pixels:[gl.drawingBufferWidth,gl.drawingBufferHeight],
    frames:dt.length,medianMs:dt[20],p95Ms:dt[37],calls:r.info.render.calls,triangles:r.info.render.triangles,
    uniqueClips:new Set(actors.flatMap(a=>Object.values(a.actions).map(action=>action.getClip()))).size,
    joints:new Set(actors.flatMap(a=>a.root.getObjectByName('Twill').skeleton.bones)).size,
    missing:actors.flatMap(a=>g.animations.flatMap(c=>c.tracks.filter(t=>!a.root.getObjectByName(t.name.split('.')[0])))).length};
 });
 assert.equal(report.render.joints,208);assert.equal(report.render.uniqueClips,2);assert.equal(report.render.missing,0);assert.equal(requests.length,1);
 await p.setViewportSize({width:320,height:690});await p.reload();await p.waitForFunction(()=>window.ready);
 await p.tap('[data-move=walk]');await p.tap('#play');await p.selectOption('[name=hair]','flax');
 assert.equal(await p.getAttribute('#solo','aria-pressed'),'true');await shot('mobile');
 await p.tap('#group');await shot('mobile-group');
 report.mobile=await p.evaluate(()=>({width:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight,overflow:[...document.querySelectorAll('button,select,label,header,footer')].filter(b=>b.scrollWidth>b.clientWidth+1||b.getBoundingClientRect().right>innerWidth+1).map(b=>b.tagName+b.textContent)}));
 console.log(report.render,report.mobile,errors);assert.equal(report.mobile.width,320);assert.deepEqual(report.mobile.overflow,[]);
 assert.deepEqual(errors,[]);assert.equal(requests.length,2);
 report.http={};const game='http://127.0.0.1:5551/';
 for(const [link,file] of [[url,'index.html'],[base+'npc-preview/','../npc-preview/index.html'],[base+'npc-preview/shared.glb','../npc-preview/shared.glb'],[game+'?sandbox','../../../dist/index.html'],[game+'assets/index-C2x6aILb.js','../../../dist/assets/index-C2x6aILb.js']]){
  const res=await fetch(link);assert.equal(res.status,200);const bytes=Buffer.from(await res.arrayBuffer());assert(bytes.equals(read(file)),link);
  report.http[link]={status:res.status,sha256:createHash('sha256').update(bytes).digest('hex')};
 }
 write('check.json',JSON.stringify(report,null,2)+'\n');
}finally{await browser.close()}
