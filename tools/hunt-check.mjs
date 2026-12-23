import {chromium} from 'playwright-core';
import {guard} from './no-pointer-lock.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const dir='AI_HANDOFF/evidence/combat-01/tempo/';
mkdirSync(dir,{recursive:true});
guard(chromium);
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio','--ignore-gpu-blocklist','--use-angle=d3d11']});
const data={version:browser.version(),errors:[]};
try {
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  page.on('pageerror',e=>{console.error(e.message);data.errors.push(e.message)});
  page.on('console',m=>{if(/shader error|GL_INVALID|no buildings|WebGLProgram|VALIDATION_ERROR|\[frame\]/i.test(m.text())){
    console.log(m.text().slice(-750));data.errors.push(m.text().slice(-750));
  }});
  async function open(params){
    await page.goto('http://127.0.0.1:5551/?sandbox&'+params);
    await page.waitForFunction(()=>window.lab?.ready,null,{timeout:100000});
  }
  const shot=async name=>page.screenshot({path:dir+name+'.jpg',quality:93});
  const status=()=>page.evaluate(()=>{
    const s=lab.hunt.state;
    return {phase:s.phase,life:s.life,hp:s.hp,hits:s.hits,received:s.received,swings:s.swings,settlements:s.settlements,
      feet:lab.walker.feet.toArray(),at:s.at.toArray(),third:lab.third,errors:lab.errors};
  });
  const save=async name=>{data[name]=await status();console.log(name,data[name]);await shot(name)};
  await open('hunt&third');
  data.build=await page.evaluate(()=>document.querySelector('script[src*="index-"]').src);
  console.log(data.build);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1500);
  await save('start');
  await page.keyboard.press('v');
  await page.waitForTimeout(250);
  await save('first');
  await page.keyboard.press('v');
  await page.keyboard.down('w');
  await page.waitForFunction(()=>lab.hunt.state.phase!=='idle',null,{timeout:12000});
  await page.keyboard.up('w');
  await page.waitForFunction(()=>lab.hunt.state.phase==='wind'&&lab.hunt.state.age>.22,null,{timeout:12000});
  await save('wind');
  await page.waitForFunction(()=>lab.hunt.ended,null,{timeout:42000});
  await page.waitForTimeout(850);
  await save('lost');
  await page.keyboard.press('r');
  await page.waitForTimeout(650);
  await save('retry');
  await page.mouse.click(640,360);
  await page.waitForTimeout(650);
  await save('tap');
  assert.ok(data.lost.life===0&&data.lost.swings===3&&data.lost.settlements===1);
  assert.ok(data.retry.hp===168&&data.retry.life===100&&data.retry.phase==='idle');
  assert.ok(data.tap.hits===1&&data.tap.hp===154);
  await page.waitForFunction(()=>lab.hunt.state.phase==='wind',null,{timeout:12000});
  await page.keyboard.down('a');await page.keyboard.press('Shift');await page.keyboard.up('a');
  await page.waitForFunction(()=>lab.hunt.state.phase==='recover',null,{timeout:12000});
  await save('evade');
  await page.keyboard.press('r');
  await page.waitForTimeout(650);
  await page.mouse.down();
  await page.waitForTimeout(1700);
  await page.mouse.up();
  await page.waitForTimeout(650);
  await save('charged');
  // The old stationary strategy is measured separately in hunt-tempo.
  // Move across the committed lane, then aim and fire from the new position.
  await page.evaluate(()=>{
    const {walker:w,hunt,input}=lab,s=hunt.state;
    let lane=0,key;
    function play(){
      input.keys.delete('KeyA');input.keys.delete('KeyD');
      if(s.result)return;
      const d=s.at.clone().sub(w.feet);
      w.yaw=Math.atan2(d.x,d.z);w.pitch=Math.atan2(.49-d.y,Math.hypot(d.x,d.z));
      if(s.phase==='wind'&&s.age>.09){
        if(lane!==s.swings){
          lane=s.swings;
          key=(w.feet.z-79.15)*Math.sin(w.yaw)>0?'KeyA':'KeyD';
        }
        input.keys.add(key);
      }
      requestAnimationFrame(play);
    }
    play();
  });
  for(let i=0;i<32&&!(await page.evaluate(()=>lab.hunt.ended));i++){
    await page.mouse.click(640,360);await page.waitForTimeout(614);
  }
  await page.waitForTimeout(1050);
  await save('won');
  data.sound=await page.evaluate(()=>({ctx:lab.sound?.ctx.state,issues:lab.sound?.debug().errors}));
  console.log(data.sound);
  assert.ok(data.charged.hp===126&&data.won.phase==='won'&&data.won.settlements===1&&data.won.swings>0);
  await open('hunt&first&capture&quality=balanced');
  data.probes=await page.evaluate(()=>{
    const {spells:b,hunt,walker:w,ruin:r}=lab,s=hunt.state,results={};
    const step=(n=1)=>lab.step(1/30,n);
    const reset=()=>{lab.reset();step(15)};
    function until(phase,max=400){
      for(let i=0;i<max&&s.phase!==phase;i++)step();
      if(s.phase!==phase)throw Error(s.phase+' did not reach '+phase);
    }
    const cast=(n=1)=>{b.press();step(n);b.release();step()};
    reset();w.yaw+=.8;cast();step(26);
    results.miss=s.hp;
    reset();cast();results.inFlight=b.busy;reset();step(12);
    results.afterReset=[s.hp,s.life,b.busy,s.phase];
    for(let i=0;i<3;i++){
      reset();lab.teleport(18,79.15,12,79.15);until('wind');step(13);reset();
      if(s.phase!=='idle'||s.hp!==168||s.life!==100||s.swings!==0)throw Error('reset failed');
    }
    results.retries=3;
    lab.teleport(18,79.15,12,79.15);until('wind');w.setFlight(true);w.feet.y+=3;until('recover');
    results.above={life:s.life,dy:w.feet.y-s.at.y};
    reset();cast();until('wind');lab.teleport(36,79,12,79);until('idle');
    results.escape=[s.life,s.hp,s.at.toArray()];
    reset();lab.teleport(18.75,86.8,12.1,79.15);w.pitch=.06;step(6);
    let impact=null;
    const original=r.fireImpact;
    r.fireImpact=(p,c,t)=>{impact={contact:!!t,at:p.toArray()};return original.call(r,p,c,t)};
    try{cast();step(18)}finally{r.fireImpact=original}
    results.wall={impact,hp:s.hp,life:s.life};
    reset();lab.teleport(18,79.15,12,79.15);until('lost');step(8);
    results.loss=[s.life,s.received,s.settlements];
    reset();cast(43);step(15);
    results.charge=[s.hits,s.hp];
    until('wind');
    // Dodge the locked line, then re-aim from the new position using the normal camera and staff.
    lab.input.keys.add('KeyA');step(14);lab.input.keys.delete('KeyA');until('recover');
    results.dodge=[s.life,w.feet.toArray(),s.at.toArray()];
    for(let i=0;i<620&&!s.result;i++){
      const d=s.at.clone().sub(w.feet);
      w.yaw=Math.atan2(d.x,d.z);w.pitch=Math.atan2(.49-d.y,Math.hypot(d.x,d.z));
      lab.input.keys.delete('KeyA');lab.input.keys.delete('KeyD');
      if(s.phase==='wind'&&s.age>.1)lab.input.keys.add(s.swings%2?'KeyA':'KeyD');
      if(i%20===0)b.press();
      if(i%20===2)b.release();
      step();
    }
    lab.input.keys.clear();
    step(30);
    results.win=[s.phase,s.life,s.hits,s.settlements];
    results.errors=lab.errors;
    return results;
  });
  console.log(data.probes);await shot('first-win');
  const p=data.probes;
  assert.equal(p.miss,168);assert.ok(p.inFlight>0);assert.deepEqual(p.afterReset,[168,100,0,'idle']);
  assert.ok(p.wall.impact?.contact&&p.wall.hp===168&&p.wall.life===100);
  assert.deepEqual(p.loss,[0,3,1]);assert.equal(p.above.life,100);
  assert.equal(p.escape[1],168);assert.equal(p.dodge[0],100);
  assert.equal(p.win[0],'won');assert.equal(p.win[3],1);
  assert.deepEqual(p.charge,[1,126]);
  assert.equal(data.evade.life,100);
  assert.deepEqual([...p.errors,...data.errors,...data.sound.issues],[]);
  data.passed=true;
}finally{
  writeFileSync(dir+'report.json',JSON.stringify(data,null,2));await browser.close();
}
