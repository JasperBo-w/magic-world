import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const dir='AI_HANDOFF/evidence/senbon';
fs.mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',args:['--enable-unsafe-webgpu','--enable-unsafe-swiftshader']});
try {
 const p=await browser.newPage({viewport:{width:960,height:540}});
 const errors=[],missing=new Set(); p.on('response',r=>{if(r.status()===404)missing.add(r.url())});
 p.on('pageerror',e=>errors.push(e.message));
 p.on('console',m=>{if(/senbon sound|no sound:/.test(m.text())||(m.type()==='error'&&!m.text().includes('404 (Not Found)')))errors.push(m.text())});
 await p.goto('http://127.0.0.1:5551/?sandbox');
 await p.waitForFunction(()=>window.lab?.ready,null,{timeout:90000});
 await p.evaluate(()=>{lab.begin();lab.renderer.setAnimationLoop(null);lab.step(1/30,20);
 window.cues=[];const cue=lab.sound.cue;lab.sound.cue=function(k,...a){if(k.startsWith('senbon'))cues.push(k);return cue.call(this,k,...a)}});
 const step=async(n,phase,shot=false)=>{
 const s=await p.evaluate(n=>{lab.step(1/30,n);return lab.spells.__senbon},n);
 console.log(s,errors.slice(0,2));assert.equal(s.phase,phase);
 if(shot)await p.screenshot({path:dir+'/'+phase+'.jpg'});
 return s};
 await p.keyboard.press(';');
 await p.evaluate(()=>lab.spells.press());
 await step(49,'rise',true);
 assert.equal((await step(36,'storm',true)).petals,5200);
 await p.evaluate(()=>lab.spells.release());
 await step(15,'flood',true);await step(40,'vortex',true);await step(65,'return');await step(40,'idle');
 await p.evaluate(()=>lab.spells.press());await step(75,'storm');await p.keyboard.press('1');await step(1,'idle');
 const data=await p.evaluate(()=>({cues,errors:lab.errors}));
 console.log(data,[...missing].slice(0,6),missing.size);for(const url of missing) assert.match(url,/\/(people\/wizard\.glb|ui\/(1[2-9]|2[0-7])\.webp)$/);assert.deepEqual([...errors,...data.errors],[]);
 assert.deepEqual(data.cues.slice(0,7),['Drop','Sink','Rise','Scatter','Flood','Vortex','End'].map(k=>'senbon'+k));
}finally{await browser.close()}

