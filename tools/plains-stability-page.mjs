import {readFileSync,writeFileSync} from 'node:fs';
import {chromium} from 'playwright-core';
import {guard} from './no-pointer-lock.mjs';
import assert from 'node:assert/strict';
guard(chromium);
const hash=readFileSync('dist-plains/index.html','utf8').match(/index-([\w-]+)\.js/)[1];
const dir='AI_HANDOFF/evidence/plains-01/'+hash+'/stability/';
const site='http://127.0.0.1:5553/compare/stability.html';
const report={hash,errors:[],views:[]};
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio','--ignore-gpu-blocklist','--use-angle=d3d11']});
try{
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  page.on('pageerror',e=>report.errors.push(e.message));
  page.on('response',r=>{if(r.status()>=400)report.errors.push(r.url())});
  page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text())});
  await page.goto(site+'#back');
  const keys=await page.locator('nav button').evaluateAll(bs=>bs.map(b=>b.value));
  assert.equal(keys.length,15);
  for(const k of keys.filter(k=>k!=='walk')){
    await page.locator('button[value="'+k+'"]').click();
    const dims=await page.evaluate(async()=>Promise.all([...document.images].map(async img=>{await img.decode();return [img.naturalWidth,img.naturalHeight]})));
    const expected=k==='facade'?[2088,990]:[1440,810];
    assert.deepEqual(dims,[expected,expected]);
    assert.equal(page.url(),site+'#'+k);
    report.views.push(k);
  }
  const split=page.locator('figure input');
  for(const [key,value] of [['Home','0%'],['End','100%']]){
    await split.press(key);
    assert.equal(await page.locator('figure').evaluate(el=>el.style.getPropertyValue('--split')),value);
  }
  await split.fill('50');
  await page.goto(site+'#walk');
  await page.waitForFunction(()=>!document.querySelector('canvas').hidden&&document.querySelector('video').currentTime>.2);
  await page.locator('#toggle').click();
  report.video=await page.evaluate(()=>{
    const v=document.querySelector('video');return [v.videoWidth,v.videoHeight,v.duration,v.paused];
  });
  assert.deepEqual(report.video,[3200,900,11,true]);
  await page.locator('aside input').fill('4.8');
  await page.waitForFunction(()=>{const v=document.querySelector('video');return !v.seeking&&Math.abs(v.currentTime-4.8)<.01});
  await page.waitForTimeout(180);
  await page.screenshot({path:dir+'comparison.jpg',type:'jpeg',quality:94});
  async function sample(fraction){
    await split.fill(String(fraction));
    return page.evaluate(()=>document.querySelector('canvas').getContext('2d').getImageData(610,400,80,80).data.reduce((a,b)=>a+b,0));
  }
  const left=await sample(100),right=await sample(0);
  assert.notEqual(left,right);assert.ok(left>80*80*255&&right>80*80*255);
  await page.locator('#toggle').click();
  await page.waitForFunction(()=>document.querySelector('video').currentTime>5);
  await split.fill('50');
  await page.locator('button[value="back"]').click();
  assert.ok(await page.locator('video').evaluate(v=>v.paused));
  await page.setViewportSize({width:390,height:844});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.screenshot({path:dir+'comparison-mobile.jpg',type:'jpeg',quality:94});
  report.mobile=true;
  assert.deepEqual(report.errors,[]);
  writeFileSync(dir+'page.json',JSON.stringify(report,null,2));
  console.log(report);
}finally{await browser.close()}
