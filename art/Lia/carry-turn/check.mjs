import './build.mjs';
import {chromium} from 'playwright-core';
import {existsSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:existsSync(chromium.executablePath())?'chromium':'msedge',args:['--ignore-gpu-blocklist','--use-angle=d3d11']});
try{
 const p=await browser.newPage({viewport:{width:1120,height:760},hasTouch:true});
 const errors=[],results=[];
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
 p.on('console',m=>{if(m.type()==='error'){console.log(m.text().slice(0,280));errors.push(m.text())}});
 const url='http://127.0.0.1:5568/carry-turn/';
 await p.goto(url+'?test');
 await p.waitForFunction(()=>window.ready,null,{timeout:8000});
 const step=async n=>{
  const s=await p.evaluate(n=>window.step(n),n);results.push(s);console.log(JSON.stringify(s,(k,v)=>typeof v==='number'?+v.toFixed(6):v));return s;
 };
 const down=k=>p.keyboard.down(k),up=k=>p.keyboard.up(k);
 await down('a');assert.equal((await step(30)).bearing,0);
 await down('w');const left=await step(208);assert(left.bearing>.8);
 await p.screenshot({path:'viewer.jpg'});
 await step(600);await up('a');await down('d');const right=await step(410);
 await p.click('[data-focus=boots]');await step(20);await p.screenshot({path:'boots.jpg'});
 await up('w');const stopped=await step(250);await up('d');assert.equal(stopped.mode,'idle');
 await p.setViewportSize({width:320,height:640});await p.click('[data-focus=full]');
 await p.tap('#auto');await p.locator('#right').hover();await p.mouse.down();const mobile=await step(200);
 await p.screenshot({path:'mobile.jpg'});await p.mouse.move(10,250);await p.mouse.up();
 await p.evaluate(()=>window.dispatchEvent(new Event('blur')));assert.equal((await step(260)).mode,'idle');
 assert(mobile.bearing<stopped.bearing-.7);
 assert(await p.evaluate(()=>[...document.querySelectorAll('button')].every(b=>b.getBoundingClientRect().left>=0&&b.getBoundingClientRect().right<=innerWidth)));
 await p.goto(url+'#demo');await p.waitForFunction(()=>window.ready&&parseFloat(document.querySelector('#meters').textContent)>.15);
 await p.tap('#demo');await p.waitForFunction(()=>document.querySelector('#stage').textContent==='待机');
 assert.deepEqual(errors,[]);
 assert(right.bearing<left.bearing+Math.PI);
 for(const s of results){
  assert.equal(s.contacts,12);
  assert(s.flatDrift<.0003&&s.gripError<.0006&&s.reachError<.00001&&s.closest>.135);
  assert(s.minHeight>-.0002&&s.maxHeight<.0002);
 }
 writeFileSync('check.json',JSON.stringify({results,errors},null,2));
}finally{await browser.close()}


