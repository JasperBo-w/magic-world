import {chromium} from 'playwright-core';
import {guard} from './no-pointer-lock.mjs';
import {writeFileSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
guard(chromium);
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio','--ignore-gpu-blocklist','--use-angle=d3d11']});
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  await page.goto('http://127.0.0.1:5551/?sandbox&hunt&first&capture&quality=balanced');
  await page.waitForFunction(()=>window.lab?.ready,null,{timeout:110000});
  const data=await page.evaluate(()=>{
    const {hunt,walker,spells}=lab,s=hunt.state;
    const timing=hz=>{
      lab.reset();walker.place(19.9,79.15,-Math.PI/2);
      const starts=[],hits=[];
      for(let i=1;i<=hz*15&&!hunt.ended;i++){
        hunt.update(1/hz);
        if(s.swings>starts.length)starts.push(+(i/hz).toFixed(3));
        if(s.received>hits.length)hits.push(+(i/hz).toFixed(3));
      }
      return {hz,starts,hits,result:s.result,life:s.life};
    };
    const runs=[20,30,60,120].map(timing);
    // Identical stationary opener: a full charge, then one tap every 0.7 seconds.
    lab.reset();lab.step(1/30,18);spells.press();lab.step(1/30,43);spells.release();
    lab.step(1/30,15);
    for(let i=0;i<16&&!s.result;i++){
      const d=s.at.clone().sub(walker.feet);
      walker.yaw=Math.atan2(d.x,d.z);walker.pitch=Math.atan2(.49-d.y,Math.hypot(d.x,d.z));
      spells.press();lab.step(1/30,2);spells.release();lab.step(1/30,19);
    }
    const turret={result:s.result,life:s.life,hp:s.hp,received:s.received,hits:s.hits};
    return {build:document.querySelector('script[src*="index-"]').src,runs,turret,errors:lab.errors};
  });
  const dir='AI_HANDOFF/evidence/combat-01/tempo/';
  mkdirSync(dir,{recursive:true});
  const baseline=data.build.endsWith('index-D5u0QpF-.js');
  writeFileSync(dir+(baseline?'before':'after')+'.json',JSON.stringify(data,null,2));
  console.log(JSON.stringify(data));
  assert.deepEqual(data.errors,[]);
  for(const run of data.runs){
    assert.equal(run.result,'lost');
    assert.equal(run.hits.length,run.starts.length);
    if(!baseline){
      assert.ok(run.hits[0]<1.5&&run.hits.at(-1)<5);
      assert.ok(run.hits.slice(1).every((t,i)=>t-run.hits[i]>1&&t-run.hits[i]<1.6));
    }
  }
  if(!baseline)assert.equal(data.turret.result,'lost');
}finally{await browser.close()}
