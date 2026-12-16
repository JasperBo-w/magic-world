import {chromium} from 'playwright-core';
import {mkdirSync,writeFileSync} from 'node:fs';
const dir='AI_HANDOFF/evidence/LIMITLESS/'+(process.argv[2]||'after');
mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({channel:'msedge',args:['--mute-audio','--ignore-gpu-blocklist','--use-angle=d3d11']});
const page=await browser.newPage({viewport:{width:960,height:600}});
const errors=[], results=[];
page.on('pageerror',e=>errors.push(e.message));
page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('Failed to load resource'))errors.push(m.text().slice(0,900))});
try{
await page.goto('http://127.0.0.1:5551/?sandbox&capture');
await page.waitForFunction(()=>window.lab?.ready&&!!lab.spells,null,{timeout:60000});
await page.evaluate(()=>{lab.begin?.();Object.defineProperty(document,"pointerLockElement",{get:()=>lab.renderer.domElement,configurable:true});lab.step(1/60,50)});
for(const key of ['blue','red','purple']){
 const shot=async(label,n,expected)=>{
 const state=await page.evaluate(({key,n,expected})=>{
 const read=()=>lab.spells['__'+key];
 if(expected==='impact')for(let i=0;i<170&&read().phase!=='impact';i++)lab.step(1/60,1);
 lab.step(1/60,n);
 return [key,read().phase,read().charge,lab.errors.slice(-2)];
 },{key,n,expected});
 results.push(state);console.log(label,state);
 if(state[1]!==expected||state[3].length)process.exitCode=1;
 await page.screenshot({path:dir+'/'+key+'_'+label+'.png'});
 };
 await page.evaluate(k=>{lab.spells.reset();lab.third=false;lab.walker.pitch=-.08;lab.spells.select(lab.spells.keys().indexOf(k));lab.step(1/60,38);lab.renderer.domElement.dispatchEvent(new MouseEvent('mousedown',{button:0,bubbles:true}))},key);
 if(key==='purple')await shot('split',42,'charge');
 await shot('charge',key==='purple'?64:92,'charge');
 await page.evaluate(()=>window.dispatchEvent(new MouseEvent('mouseup',{button:0,bubbles:true})));
 if(key==='purple')await shot('flight',19,'flight');
 await shot('impact',key==='blue'?44:9,'impact');
}
}finally{console.log(errors);writeFileSync(dir+'/report.json',JSON.stringify({results,errors},null,2));if(errors.length)process.exitCode=1;await browser.close()}

