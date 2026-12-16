import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {guard} from './no-pointer-lock.mjs'; guard(chromium); const dir='AI_HANDOFF/evidence/elements';
fs.mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',args:['--enable-unsafe-webgpu','--enable-unsafe-swiftshader']});
try {
 const p=await browser.newPage({viewport:{width:800,height:450}});
 const errors=[],missing=new Set(); p.on('response',r=>{if(r.status()===404)missing.add(r.url())});
 p.on('pageerror',e=>errors.push(e.message));
 p.on('console',m=>{if(/solar sound|no sound:/.test(m.text())||(m.type()==='error'&&!m.text().includes('404 (Not Found)')))errors.push(m.text())});
 await p.goto('http://127.0.0.1:5551/?sandbox');
 await p.waitForFunction(()=>window.lab?.ready,null,{timeout:90000});
 await p.evaluate(()=>{lab.begin();lab.renderer.setAnimationLoop(null);lab.step(1/60,35)});
 const data=await p.evaluate(()=>{
   const {spells:s,scene,walker}=lab, root=scene.getObjectByName('ElementCasts');
   const step=n=>lab.step(1/30,n), images={}, checks={};
   for(const third of [false,true]) for(const i of [0,1,2,4]){
     s.reset();s.select(i);lab.third=third;walker.pitch=i===0?.16:i===4?.12:.43;step(25);
     const key=(i+1)+(third?'third':'first');
     s.press();step(i===4?64:i===1?40:34);
     checks[key+'Hold']=root.visible;
     if(i===0||i===2){s.release();step(i===0?3:10)}
     checks[key]=root.visible;
     images[key]=lab.renderer.domElement.toDataURL('image/jpeg',.91);
     s.release();
     if(i===0){
       checks[key+'Flight']=s.busy>0;
       for(let n=0;n<95&&s.busy;n++)step(1);
       step(2);
       checks[key+'Impact']=!s.busy&&root.visible;
     }
     step(i===1?125:80);
     checks[key+'End']=!root.visible;
     s.press();step(12);s.select(3);step(2);
     checks[key+'Switch']=!root.visible;
     s.reset();checks[key+'Reset']=!root.visible;
   }
   s.select(4);step(25);s.press();step(91);s.release();
   step(16);
   checks.trigger=s.blast.phase==='boom'&&root.visible;
   images.boom=lab.renderer.domElement.toDataURL('image/jpeg',.91);
   return {images,checks,phase:s.blast.phase,errors:lab.errors};
 });
 for(const [k,d] of Object.entries(data.images))fs.writeFileSync(dir+'/'+k+'.jpg',Buffer.from(d.split(',')[1],'base64'));
 delete data.images;console.log(data,errors,[...missing].slice(0,3));
 fs.writeFileSync(dir+'/checks.json',JSON.stringify({...data,errors:[...errors,...data.errors]},null,2));
 assert.deepEqual([...errors,...data.errors],[]);
 assert.ok(Object.values(data.checks).every(Boolean));
}finally{await browser.close()}
