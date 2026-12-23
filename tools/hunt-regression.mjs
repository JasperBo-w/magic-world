import {chromium} from 'playwright-core';
import {guard} from './no-pointer-lock.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const dir='AI_HANDOFF/evidence/combat-01/tempo/';
mkdirSync(dir,{recursive:true});
guard(chromium);
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio','--ignore-gpu-blocklist','--use-angle=d3d11']});
const report={errors:[]};
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  page.on('pageerror',e=>report.errors.push(e.message));
  const open=async query=>{
    await page.goto('http://127.0.0.1:5551/?sandbox&'+query);
    await page.waitForFunction(()=>window.lab?.ready&&lab.academyCast?.ready,null,{timeout:110000});
  };
  await open('classmates&third&capture');
  report.plain=await page.evaluate(()=>{
    const {academyCast:cast,spells}=lab;
    lab.reset();lab.step(1/30,180);
    const travel=cast.actors.map(a=>[a.id,a.travel,a.state]);
    spells.select(15);const blue=spells.selected;spells.select(0);
    lab.reset();lab.step(1/30,2);
    return {build:document.querySelector('script[src*="index-"]').src,travel,blue,
      hunt:!!lab.hunt||!!document.querySelector('#hunt'),keys:spells.keys().length,
      reset:cast.actors.map(a=>a.root.position.distanceTo(a.home)),errors:lab.errors};
  });
  console.log(report.plain);
  assert.ok(!report.plain.hunt&&report.plain.blue===15&&report.plain.keys===29);
  assert.ok(report.plain.travel.length===4&&report.plain.travel.some(a=>a[1]>.5)&&report.plain.reset.every(v=>v<.001));
  await open('hunt&third&capture');
  report.obstacles=await page.evaluate(()=>{
    const {hunt,walker:w,spells}=lab,s=hunt.state;
    const step=n=>lab.step(1/30,n);
    // Set up on opposite faces of the solid east tower. The distance is
    // inside aggro range and the direct path crosses standing masonry.
    lab.reset();lab.teleport(17.05,86.45,17.05,79.15);
    s.at.set(17.05,lab.ground(17.05,79.15),79.15);step(40);
    const idle=[s.phase,s.life,s.swings,w.feet.distanceTo(s.at)];
    lab.reset();lab.teleport(17.05,79.15,12.1,79.15);step(13);
    const wind=s.phase;
    lab.teleport(17.05,86.45,17.05,79.15);step(160);
    const blocked=[s.phase,s.life,s.received,s.at.toArray()];
    lab.reset();step(18);spells.press();step(12);lab.reset();spells.release();step(42);
    const resetCharge=[s.hp,s.hits,spells.busy];
    spells.press();step(2);spells.release();step(12);
    const before=s.hp;lab.third=false;step(2);const after=s.hp;
    return {idle,wind,blocked,resetCharge,before,after,errors:lab.errors};
  });
  console.log(report.obstacles);
  const {idle,wind,blocked,resetCharge,before,after}=report.obstacles;
  assert.ok(idle[0]==='idle'&&idle[3]<8.1&&wind==='wind'&&blocked[1]===100&&blocked[2]===0);
  assert.deepEqual(resetCharge,[168,0,0]);assert.equal(before,154);assert.equal(after,before);
  assert.deepEqual([...report.plain.errors,...report.obstacles.errors,...report.errors],[]);
  report.passed=true;
}finally{
  writeFileSync(dir+'regression.json',JSON.stringify(report,null,2));await browser.close();
}
