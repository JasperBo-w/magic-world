import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';

guard(chromium);
const dir = 'AI_HANDOFF/evidence/avenue-live/';
mkdirSync(dir, {recursive:true});
const browser = await chromium.launch({channel:'msedge', headless:true,
  args:['--mute-audio','--ignore-gpu-blocklist','--use-angle=d3d11']});
const errors = [];
try {
  const page = await browser.newPage({viewport:{width:1280,height:720}});
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('http://127.0.0.1:5551/?sandbox&forge&first&quality=high');
  await page.waitForFunction(()=>window.lab?.ready, null, {timeout:90000});
  await page.keyboard.press('Enter');
  await page.waitForFunction(()=>document.querySelector('#title')?.classList.contains('gone'));
  const result = await page.evaluate(async()=>{
    const {ruin,scene,THREE} = lab;
    const frame = () => new Promise(requestAnimationFrame);
    const build = document.querySelector('script[type=module][src*="index-"]').src.split('/').pop();
    const displays = () => Object.fromEntries(['Wand forge','Floating wand sign','Atlas whale','Moonbrew','Golden pour']
      .map(name=>[name,scene.getObjectByName(name).visible]));
    const measure = async (duration,blast) => {
      const start = await frame(), steps = ruin.world.stepCount;
      const times = [start];
      if(blast) ruin.blast(new THREE.Vector3(56,lab.ground(56,104)+3,104),12,3.5);
      while(times.at(-1)-start<duration) times.push(await frame());
      const seconds = (times.at(-1)-start)/1000;
      const ms = times.slice(1).map((t,i)=>t-times[i]).sort((a,b)=>a-b);
      const round = n => +n.toFixed(1);
      return {frames:ms.length, fps:round(ms.length/seconds), p95ms:round(ms[Math.ceil(.95*ms.length)-1]),
        maxMs:round(ms.at(-1)), over50:ms.filter(n=>n>50).length,
        stepsPerSecond:round((ruin.world.stepCount-steps)/seconds),broken:ruin.broken,displays:displays()};
    };
    lab.view([56,12.3,115],[56,5.1,101]);
    for(let i=0;i<90;i++) await frame();
    const before = await measure(3200,false);
    const collapse = await measure(6500,true);
    return {build,quality:lab.quality,before,collapse};
  });
  const prefix = dir+result.build.replace(/\.js$/,'')+'-'+Date.now();
  await page.screenshot({path:prefix+'-collapse.jpg',quality:91});
  await page.keyboard.press('r');
  await page.waitForFunction(()=>lab.ruin.broken===0 && lab.scene.getObjectByName('Wand forge').visible);
  await page.waitForTimeout(900);
  result.reset = await page.evaluate(()=>({broken:lab.ruin.broken,errors:lab.errors,
    restored:['Wand forge','Floating wand sign','Atlas whale','Moonbrew','Golden pour'].every(name=>lab.scene.getObjectByName(name).visible)}));
  result.errors = errors;
  await page.screenshot({path:prefix+'-reset.jpg',quality:91});
  writeFileSync(prefix+'.json',JSON.stringify(result,null,2));
  console.log(result);
  assert.deepEqual([...result.reset.errors,...errors],[]);
  assert.ok(!result.before.broken && Object.values(result.before.displays).every(Boolean));
  assert.ok(result.collapse.broken>0 && !Object.values(result.collapse.displays).some(Boolean));
  assert.ok(!result.reset.broken && result.reset.restored);
} finally {
  await browser.close();
}
