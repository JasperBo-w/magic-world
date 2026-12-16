import {chromium} from 'playwright-core';
import {writeFile} from 'node:fs/promises';
const browser=await chromium.launch({channel:'msedge',headless:true});
try {
  const p=await browser.newPage();
  await p.goto('http://127.0.0.1:5551/?sandbox&capture&sound=4');
  await p.waitForFunction(()=>window.lab?.ready);
  const {wav,...result}=await p.evaluate(async()=>{
    const s=lab.sound;
    await s.ready;
    const cue=(what,index=0)=>s.cue('theworld',{what,index,final:index===4});
    cue('manifest');await s.advance(1.15);
    cue('attack');
    for(const [i,dt] of [.06,.10,.10,.10,.12].entries()){await s.advance(dt);cue('hit',i);}
    await s.advance(.85);cue('leave');await s.advance(.7);
    return {errors:s.debug().errors,...await s.finish()};
  });
  await writeFile('AI_HANDOFF/evidence/world14/stand.wav',Buffer.from(wav,'base64'));
  console.log(result);
} finally {await browser.close()}
