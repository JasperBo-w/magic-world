import {chromium} from 'playwright-core';
import {guard} from './no-pointer-lock.mjs';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';

guard(chromium);
const hash=readFileSync('dist-plains/index.html','utf8').match(/index-([\w-]+)\.js/)[1];
const dir='AI_HANDOFF/evidence/plains-01/'+hash+'/court/live/';
const url='http://127.0.0.1:5553/?climb=court',report={hash,url,errors:[]};
mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio','--use-angle=d3d11','--ignore-gpu-blocklist']});
try{
  const page=await browser.newPage({viewport:{width:1440,height:810}});
  page.on('pageerror',e=>report.errors.push(e.message));
  page.on('response',r=>{if(r.status()>=400)report.errors.push(r.url())});
  page.on('console',m=>{if(m.type()==='error'||/GL_(INVALID|OUT_OF_MEMORY)|NaN/.test(m.text()))report.errors.push(m.text().slice(0,512))});
  await page.goto(url);
  await page.waitForFunction(()=>window.plains?.ready,null,{timeout:120000});
  assert.ok(await page.evaluate(h=>document.querySelector('script[type=module]').src.endsWith(h+'.js'),hash));
  const shot=async name=>{
    const p=report[name]=await page.evaluate(()=>({t:plains.viaduct.t,r:plains.viaduct.side,guided:plains.guided,
      third:plains.third,visible:plains.avatar.body.visible,gl:plains.renderer.getContext().getError()}));
    console.log(name,p);assert.equal(p.gl,0);
    await page.screenshot({path:dir+name+'.jpg',quality:94});
    return p;
  };
  await page.keyboard.press('h');await page.waitForTimeout(500);
  const start=await shot('entry');assert.ok(!start.guided&&!start.third);
  await page.keyboard.down('w');
  report.motion=await page.evaluate(async()=>{
    const {walker,viaduct}=plains,start=performance.now(),from=walker.feet.clone(),prev=from.clone(),ms=[];
    let last=start,maxStep=0,error=0;
    while(performance.now()-start<2150){
      await new Promise(r=>requestAnimationFrame(r));
      const now=performance.now(),f=walker.feet;ms.push(now-last);last=now;
      maxStep=Math.max(maxStep,f.distanceTo(prev));prev.copy(f);
      error=Math.max(error,Math.abs(walker.world.ground(f.x,f.z)-f.y));
    }
    ms.sort((a,b)=>a-b);
    return {frames:ms.length,metres:walker.feet.distanceTo(from),maxStep,error,p95ms:ms[Math.floor(ms.length*.95)],
      maxMs:ms.at(-1),t:viaduct.t,r:viaduct.side};
  });
  await page.keyboard.up('w');console.log(report.motion);
  const end=await shot('entry-walk');
  assert.ok(end.t< -5.87&&end.r< -1.66&&report.motion.metres>5.2&&report.motion.maxStep<.29&&report.motion.error<.001);
  await page.keyboard.press('v');await page.waitForTimeout(350);
  const third=await shot('entry-third');assert.ok(third.third&&third.visible);
  await page.keyboard.press('g');await page.waitForTimeout(650);await page.keyboard.down('w');
  await page.waitForFunction(()=>plains.viaduct.t>5,null,{timeout:10000});
  await page.keyboard.up('w');const back=await shot('entry-return');
  assert.ok(back.guided&&back.visible);
  assert.deepEqual(report.errors,[]);report.passed=true;
}finally{
  writeFileSync(dir+'timing.json',JSON.stringify(report,null,2));await browser.close();
}
