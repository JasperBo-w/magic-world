import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
const dir = 'AI_HANDOFF/evidence/market-cargo/';
mkdirSync(dir, { recursive:true });
const browser = await chromium.launch({ channel:'msedge', headless:true,
  args:['--mute-audio','--ignore-gpu-blocklist','--use-angle=d3d11'] });
try {
  const page = await browser.newPage({viewport:{width:1280,height:720}});
  const errors = [];
  page.on('pageerror', e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:5551/?sandbox&quality=high&first');
  await page.waitForFunction(()=>window.lab?.ready,null,{timeout:120000});
  const stats = await page.evaluate(async()=>{
    lab.begin();
    lab.tourTown();
    const batch=lab.scene.getObjectByName('Market displays');
    const build=document.querySelector('script[type=module][src*="index-"]').src.split('/').pop();
    const frame=()=>new Promise(requestAnimationFrame);
    const rounds=[];
    for(const night of [false,true,false,true]){
      lab.setNight(night,true);
      lab.view([-29,4.3,55],[-34,4.5,48.5]);
      for(let i=0;i<70;i++) await frame();
      const t=[await frame()];
      for(let i=0;i<240;i++) t.push(await frame());
      const ms=t.slice(1).map((v,i)=>v-t[i]).sort((a,b)=>a-b);
      rounds.push({night, fps:+(240000/(t[240]-t[0])).toFixed(1),
        p95ms:+ms[227].toFixed(2),over33:ms.filter(x=>x>33.34).length});
    }
    return {build,quality:lab.quality,displays:batch.userData.displays.length,
      triangles:batch.geometry.index.count/3,rounds,errors:[...lab.errors]};
  });
  stats.errors.push(...errors);
  console.log(stats);
  writeFileSync(dir+stats.build.replace('.js','.json'),JSON.stringify(stats,null,2));
  assert.deepEqual(stats.errors,[]);
} finally {
  await browser.close();
}
