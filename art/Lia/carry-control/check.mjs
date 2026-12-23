import './build.mjs';
import {chromium} from 'playwright-core';
import {existsSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:existsSync(chromium.executablePath())?'chromium':'msedge',args:['--ignore-gpu-blocklist','--use-angle=d3d11']});
try{
 const p=await browser.newPage({viewport:{width:1000,height:720},hasTouch:true});
 const errors=[],results=[];
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
 p.on('console',m=>{if(['error','warning'].includes(m.type()))console.log(m.text().slice(0,140));if(m.type()==='error')errors.push(m.text())});
 await p.goto('http://127.0.0.1:5568/carry-control/?test');
 await p.waitForFunction(()=>window.ready,null,{timeout:10000});
 const step=async(n,mode)=>{
  const s=await p.evaluate(n=>window.step(n),n);console.log(s);results.push({...s,n});
  assert.equal(s.mode,mode);assert(s.back<.00001&&s.peak<.019&&s.gap<.002);return s;
 };
 await step(750,'idle');
 await p.keyboard.down('w');await step(12,'start');await p.keyboard.up('w');
 const short=await step(300,'idle');assert(Math.abs(short.travel-1.64)<.001);
 await p.click('#auto');await step(370,'walk');
 await p.screenshot({path:'viewer.jpg'});
 await p.click('#auto');await step(70,'stop');
 await p.keyboard.down('w');await step(210,'start');await step(65,'walk');
 await p.evaluate(()=>window.dispatchEvent(new Event('blur')));await p.keyboard.up('w');
 await step(240,'idle');
 await p.setViewportSize({width:320,height:640});
 await p.click('[data-focus=boots]');await p.click('#rate');
 const b=await p.locator('#go').boundingBox();await p.mouse.move(b.x+10,b.y+10);await p.mouse.down();await step(135,'walk');
 await p.mouse.move(5,100);await p.mouse.up();await step(250,'idle');
 await p.click('[data-focus=full]');await p.screenshot({path:'mobile.jpg'});
 assert(await p.evaluate(()=>[...document.querySelectorAll('button')].every(b=>b.getBoundingClientRect().left>=0&&b.getBoundingClientRect().right<=innerWidth)));
 await p.goto('http://127.0.0.1:5568/carry-control/');
 await p.waitForFunction(()=>window.ready);await p.tap('#auto');await p.waitForFunction(()=>parseFloat(document.querySelector('#meters').textContent)>.05);
 await p.tap('#auto');await p.waitForFunction(()=>document.querySelector('#stage').textContent==='待机');
 assert.deepEqual(errors,[]);writeFileSync('check.json',JSON.stringify({results,errors},null,2));
}finally{await browser.close()}
