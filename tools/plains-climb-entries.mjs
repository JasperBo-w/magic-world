import {chromium} from 'playwright-core';
import {guard} from './no-pointer-lock.mjs';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
guard(chromium);
const hash=readFileSync('dist-plains/index.html','utf8').match(/index-([\w-]+)\.js/)[1];
const dir='AI_HANDOFF/evidence/plains-01/'+hash+'/climb/';
mkdirSync(dir,{recursive:true});
const report={hash,errors:[],entries:{}};
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio','--ignore-gpu-blocklist','--use-angle=d3d11']});
try{
  const page=await browser.newPage({viewport:{width:1440,height:810}});
  page.on('pageerror',e=>report.errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'||/GL_(INVALID|OUT_OF_MEMORY)|NaN/.test(m.text()))report.errors.push(m.text())});
  page.on('response',r=>{if(r.status()>=400)report.errors.push(r.url())});
  const read=()=>page.evaluate(()=>{
    const {walker:w,camera,third,guided,climb:c,renderer,avatar}=window.plains;
    const el=document.getElementById('end'),r=el.getBoundingClientRect();
    return {feet:w.feet.toArray(),eye:camera.position.toArray(),third,visible:avatar.body.visible,
      s:c.progress,guided,hint:el.innerText,fit:r.left>=0&&r.right<=innerWidth+.5&&r.bottom<innerHeight*.5,
      gl:renderer.getContext().getError(),asset:document.querySelector('script[type=module]').src};
  });
  for(const entry of ['view','back','gate','bridge','bridge&third']){
    await page.goto('http://127.0.0.1:5553/?climb='+entry);
    await page.waitForFunction(()=>window.plains?.ready,null,{timeout:110000});
    await page.keyboard.press('h');await page.waitForTimeout(450);
    const start=report.entries[entry]=await read();
    console.log(entry,start.s,start.guided,start.hint);
    assert.ok(start.asset.endsWith(hash+'.js')&&start.gl===0&&start.fit);
    assert.equal(start.guided,entry!=='back');
    assert.ok(await page.evaluate(k=>{
      const c=window.plains.climb;return Math.abs(c.progress-c.stops[k])<.05;
    },entry==='back'?'view':entry.split('&')[0]));
    if(entry==='bridge&third')assert.ok(start.third&&start.visible);
    await page.screenshot({path:dir+'entry-'+entry.replace('&','-')+'.jpg',type:'jpeg',quality:94});
    if(entry==='view'){
      await page.setViewportSize({width:390,height:844});
      await page.keyboard.down('q');await page.waitForTimeout(840);
      const mobile=report.mobile=await read();assert.ok(mobile.fit&&mobile.hint.includes('松开'));
      await page.screenshot({path:dir+'mobile.jpg',type:'jpeg',quality:92});
      await page.keyboard.up('q');await page.setViewportSize({width:1440,height:810});
    }
    if(entry==='bridge'){
      await page.mouse.move(630,440);await page.mouse.down();await page.mouse.move(798,420,{steps:6});await page.mouse.up();
      await page.keyboard.down('w');await page.waitForTimeout(1500);await page.keyboard.up('w');
      const edge=report.edge=await read();assert.ok(!edge.guided&&edge.feet[2]>=-364.601&&edge.feet[0]<-14.9);
    }
    await page.keyboard.press('r');await page.waitForTimeout(120);
    const home=await read();assert.ok(home.feet[2]===0&&home.guided&&home.gl===0);
  }
  assert.deepEqual(report.errors,[]);
  writeFileSync(dir+'entries.json',JSON.stringify(report,null,2));console.log('Passed',hash);
}finally{await browser.close()}
