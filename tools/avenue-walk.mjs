// One continuous walk from the gate through all four shops to the fountain and back.
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { apothecary, atlas, forge, tavern } from '../src/entrance-plan.js';
import { guard } from './no-pointer-lock.mjs';

const route = [
  ['gate',56,143], ['arch',56,118], ['crossing',56,apothecary.z],
  ['Moonbrew',apothecary.x+.5,apothecary.z], ['Atlas whale',atlas.x-.5,atlas.z],
  ['street',56,atlas.z], ['junction',56,forge.z],
  ['Wand forge',forge.x+.4,forge.z], ['Golden pour',tavern.x-.4,tavern.z],
  ['avenue',56,tavern.z], ['bridge',55.6,93.2], ['square',55.6,81.4], ['fountain',57.4,79.6],
];
const report = { errors:[], passes:[] };
guard(chromium);
const browser = await chromium.launch({channel:'msedge',headless:true,
  args:['--mute-audio','--ignore-gpu-blocklist','--use-angle=d3d11']});
const dir = 'AI_HANDOFF/evidence/avenue-walk/';
mkdirSync(dir,{recursive:true});
const prefix = dir+Date.now();
try {
  const page = await browser.newPage({viewport:{width:1280,height:720}});
  page.on('pageerror',e=>report.errors.push(e.message));
  await page.goto('http://127.0.0.1:5551/?sandbox&gate&first&capture');
  await page.waitForFunction(()=>window.lab?.ready,null,{timeout:90000});
  report.build = await page.evaluate(()=>{
    lab.begin();
    lab.step(1/60,8);
    return document.querySelector('script[type=module][src*="index-"]').src;
  });
  for(const night of [false,true]){
    const result = await page.evaluate(({path,night})=>{
      const {walker:w,scene}=lab, f=w.feet;
      lab.third=night;
      lab.setNight(night,true);
      const stops=[];
      let length=0, maxStep=0;
      for(const [name,x,z] of path){
        const distance=()=>Math.hypot(x-f.x,z-f.z);
        if(!stops.length && distance()>.2) throw Error('Unexpected start '+f.toArray());
        const limit=Math.ceil((distance()/4.2+2)*60);
        let i=0;
        while(distance()>.11 && i++<limit){
          const old=f.clone();
          w.yaw=Math.atan2(x-f.x,z-f.z);
          w.update(1/60,{look:{x:0,y:0},move:{x:0,y:Math.min(1,distance()*1.8)},sprint:night});
          length+=old.distanceTo(f);
          maxStep=Math.max(maxStep,Math.abs(old.y-f.y));
        }
        if(!(distance()<=.11 && w.grounded)) throw Error('Blocked at '+name+' '+f.toArray());
        // Keep the same walker and velocity across turns and doorways.
        lab.step(1/60,3);
        const display=scene.getObjectByName(name);
        if(['Moonbrew','Atlas whale','Wand forge','Golden pour'].includes(name) && !display?.visible)
          throw Error('Missing display '+name);
        stops.push({name,feet:f.toArray()});
      }
      // Turn back toward the gate at the hilltop and face the fountain in the square.
      w.yaw=night?Math.PI:Math.PI/2;
      w.pitch=night?0.03:-.32;
      lab.step(1/60,18);
      return {night,third:lab.third,avatar:lab.me.body.visible,stops,length,maxStep,
        broken:lab.ruin.broken,errors:lab.errors};
    },{path:night?[...route].reverse():route,night});
    report.passes.push(result);
    console.log(night?'return':'outbound',result.length,result.maxStep,result.stops.length);
    assert.equal(result.third,night);
    assert.equal(result.avatar,night);
    assert.ok(result.maxStep<.3 && result.length>90 && !result.broken);
    assert.deepEqual(result.errors,[]);
    await page.screenshot({path:prefix+(night?'-gate':'-square')+'.jpg',quality:92});
  }
  assert.deepEqual(report.errors,[]);
  report.passed=true;
} finally {
  writeFileSync(prefix+'.json',JSON.stringify(report,null,2));
  await browser.close();
}
