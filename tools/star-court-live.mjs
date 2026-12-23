import {chromium} from 'playwright-core';
import {guard} from './no-pointer-lock.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
guard(chromium);
const gate=process.argv.includes('--gate');
const dir='AI_HANDOFF/evidence/'+(gate?'city-gate':'star-court')+'/';
mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio','--ignore-gpu-blocklist','--use-angle=d3d11']});
const report={errors:[]};
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  page.on('pageerror',e=>report.errors.push(e.message));
  await page.goto('http://127.0.0.1:5551/?sandbox&'+(gate?'gate':'plaza'));
  await page.waitForFunction(()=>window.lab?.ready,null,{timeout:100000});
  await page.keyboard.press('Enter');
  await page.waitForFunction(()=>lab.scene.getObjectByName('Star well')?.visible && document.getElementById('title')?.classList.contains('gone'),null,{timeout:9000});
  await page.waitForTimeout(1700);
  report.entry=await page.evaluate(()=>({feet:lab.walker.feet.toArray(),quality:lab.quality,build:document.querySelector('script[type=module][src*="index-"]').src}));
  await page.screenshot({path:dir+'live.jpg',quality:93});
  assert.equal(report.entry.feet[0],gate?56:42);
  const measure=()=>page.evaluate(async()=>{
    const frame=()=>new Promise(requestAnimationFrame);
    for(let i=0;i<70;i++)await frame();
    const t=[await frame()];
    for(let i=0;i<240;i++) t.push(await frame());
    const delta=t.slice(1).map((x,i)=>x-t[i]).sort((a,b)=>a-b);
    return {fps:+(240000/(t[240]-t[0])).toFixed(1),p95:+delta[227].toFixed(2),over33:delta.filter(x=>x>33.34).length,errors:lab.errors};
  });
  report.day=await measure();
  await page.keyboard.press('l');
  report.night=await measure();
  await page.screenshot({path:dir+'live-night.jpg',quality:93});
  if(gate){
    await page.keyboard.down('w');
    try{
      await page.waitForFunction(()=>lab.walker.feet.z<85,null,{timeout:45000});
    }finally{await page.keyboard.up('w');}
    report.crossing=await page.evaluate(()=>lab.walker.feet.toArray());
    await page.screenshot({path:dir+'walk.jpg',quality:93});
    await page.evaluate(()=>lab.ruin.blast(new lab.THREE.Vector3(56,lab.ground(56,118)+8,118),5.5,5));
    await page.waitForFunction(()=>!lab.scene.getObjectByName('Gate compass').visible && lab.ruin.broken>0);
  }
  await page.keyboard.press('r');
  if(gate){
    await page.waitForFunction(()=>lab.scene.getObjectByName('Gate compass').visible && lab.ruin.broken===0);
    for(let i=0;i<2;i++)await page.keyboard.press('e');
    await page.waitForFunction(()=>lab.walker.feet.x===42);
  }
  await page.keyboard.press('e');
  await page.waitForFunction(()=>lab.walker.feet.x===-18);
  for(let i=0;i<7;i++) await page.keyboard.press('e');
  await page.waitForFunction(()=>lab.walker.feet.z===143);
  report.gateTip=await page.evaluate(()=>document.querySelector('#town-tip .w').textContent);
  assert.ok(report.gateTip.includes('北谷山门'));
  for(let i=0;i<2;i++) await page.keyboard.press('e');
  await page.waitForFunction(()=>lab.walker.feet.x===42);
  report.return=await page.evaluate(()=>({tip:document.querySelector('#town-tip .w').textContent,broken:lab.ruin.broken,night:lab.world.night.value,errors:lab.errors}));
  assert.ok(report.return.tip.includes('星泉广场') && report.return.broken===0 && report.return.night>.8);
  assert.deepEqual([...report.errors,...report.day.errors,...report.night.errors,...report.return.errors],[]);
  report.passed=true;
}finally{
  console.log(report);
  writeFileSync(dir+'live.json',JSON.stringify(report,null,2));
  await browser.close();
}
