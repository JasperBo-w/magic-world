import {chromium} from 'playwright-core';
import {guard} from './no-pointer-lock.mjs';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';

guard(chromium);
const stage=process.argv.includes('--stage'),dist=stage?'node_modules/.cache/plains-preview':'dist-plains';
const hash=readFileSync(dist+'/index.html','utf8').match(/index-([\w-]+)\.js/)[1];
const dir='AI_HANDOFF/evidence/plains-01/'+hash+'/gates/'+(stage?'stage/':'live/');
const url='http://127.0.0.1:'+(stage?15575:5553)+'/',report={hash,errors:[]};
mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio','--use-angle=d3d11','--ignore-gpu-blocklist']});
let server;
try{
  if(stage){
    server=spawn(process.execPath,['tools/serve.mjs',dist,'15575'],{windowsHide:true});
    await Promise.race([once(server.stdout,'data'),once(server,'exit').then(()=>{throw Error('Stage port busy')})]);
  }
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  page.on('pageerror',e=>report.errors.push(e.message));
  page.on('response',r=>{if(r.status()>=400)report.errors.push(r.url())});
  page.on('console',m=>{if(m.type()==='error'||/GL_(INVALID|OUT_OF_MEMORY)|NaN/.test(m.text()))report.errors.push(m.text().slice(0,512))});
  if(stage)await page.goto(url+'?climb=rear');
  else{
    await page.goto(url+'compare/gates.html#rear');
    const buttons=page.locator('nav button');
    report.views=await buttons.count();
    assert.equal(report.views,14);
    for(let i=0;i<report.views;i++){
      const b=buttons.nth(i);await b.click();
      const key=await b.getAttribute('value');
      assert.ok(await page.evaluate(async k=>{
        await Promise.all([...document.images].map(im=>im.decode()));
        return [...document.images].every(im=>im.naturalWidth===1280&&im.src.endsWith('-'+k+'.jpg'));
      },key));
    }
    await buttons.first().click();
    await page.locator('input').focus();await page.keyboard.press('Home');
    assert.equal(await page.locator('figure').evaluate(f=>f.style.getPropertyValue('--split')),'0%');
    await page.keyboard.press('End');
    assert.equal(await page.locator('figure').evaluate(f=>f.style.getPropertyValue('--split')),'100%');
    await page.locator('header a').click();
  }
  await page.waitForFunction(()=>window.plains?.ready,null,{timeout:100000});
  assert.ok(await page.evaluate(h=>document.querySelector('script[type=module]').src.endsWith(h+'.js'),hash));
  const key=k=>page.keyboard.press(k),down=k=>page.keyboard.down(k),up=k=>page.keyboard.up(k);
  await key('h');await page.waitForTimeout(800);
  const state=()=>page.evaluate(()=>({t:plains.viaduct.t,r:plains.viaduct.side,
    s:plains.climb.progress,third:plains.third,guide:plains.guided,eye:plains.camera.position.toArray(),gl:plains.renderer.getContext().getError()}));
  report.start=await state();assert.ok(!report.start.guide&&Math.abs(report.start.t-11.5)<.01);
  await page.screenshot({path:dir+'rear-entry.jpg',quality:94});
  await key('v');await page.waitForTimeout(450);
  assert.ok(await page.evaluate(()=>plains.third&&plains.avatar.body.visible));
  await page.screenshot({path:dir+'rear-third.jpg',quality:94});
  await key('g');await page.waitForTimeout(840);
  await down('Shift');await down('s');
  report.timing=await page.evaluate(async()=>{
    const {walker,viaduct,climb,renderer,avatar}=plains,steps=[],slow=[];
    const start=performance.now(),from=climb.progress,lastPos=walker.feet.clone();
    let last=start,delta=0,hidden=0,footError=0;
    while(performance.now()-start<18000&&climb.progress>climb.summit-12){
      await new Promise(r=>requestAnimationFrame(r));
      const now=performance.now(),f=walker.feet;
      if(now-last>30)slow.push({ms:now-last,at:climb.progress,programs:renderer.info.programs.length});
      steps.push(now-last);last=now;
      delta=Math.max(delta,lastPos.distanceTo(f));lastPos.copy(f);
      footError=Math.max(footError,Math.abs(f.y-walker.world.ground(f.x,f.z)));
      if(!avatar.body.visible)hidden++;
    }
    const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
    steps.sort((a,b)=>a-b);
    return {frames:steps.length,seconds:(last-start)/1000,metres:from-climb.progress,
      medianMs:steps[steps.length>>1],p95ms:steps[Math.floor(steps.length*.95)],maxMs:steps.at(-1),
      slow,over50:steps.filter(n=>n>50).length,delta,hidden,footError,gl:gl.getError(),
      gpu:ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),landing:viaduct.entry};
  });
  await up('s');report.down=await state();console.log(report.timing);
  assert.ok(report.down.guide&&report.down.third&&report.timing.metres>23&&report.timing.footError<.001&&report.timing.gl===0);
  await key('v');await down('w');
  await page.waitForFunction(()=>Math.abs(plains.viaduct.t-plains.viaduct.entry)<.02,null,{timeout:15000});
  await page.waitForTimeout(220);await up('w');report.return=await state();
  assert.ok(Math.abs(report.return.t-report.timing.landing)<.01);
  await down('w');await page.waitForFunction(()=>plains.viaduct.t>7,null,{timeout:15000});
  await up('w');await up('Shift');report.bridge=await state();
  assert.ok(!report.bridge.third&&report.bridge.gl===0&&report.bridge.t>7);
  assert.deepEqual(report.errors,[]);report.passed=true;console.log('Passed',hash);
}finally{
  writeFileSync(dir+'walk.json',JSON.stringify(report,null,2));server?.kill();await browser.close();
}
