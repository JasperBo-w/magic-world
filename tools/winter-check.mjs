import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {guard} from './no-pointer-lock.mjs'; guard(chromium); const dir='AI_HANDOFF/evidence/winter';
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
 await p.keyboard.press('2');
 const result=await p.evaluate(()=>{
 const {world:w,spells:s,scene,fire:f,walker}=lab;
 const step=n=>lab.step(1/30,n), images={}, shot=k=>images[k]=lab.renderer.domElement.toDataURL('image/jpeg',.92);
 const snap=()=>({frozen:w.state.data.reduce((n,x,i)=>n+(i%4===1&&x===255),0),
 trees:w.trees.filter(t=>t&&t.frost===1).length,fire:f.burning,snow:scene.getObjectByName('WinterSnow').visible,front:scene.getObjectByName('GlacierFront').visible});
 lab.third=false;walker.pitch=.19;step(18);
 s.press();s.release();step(10);s.select(0);step(25);
 const cancel=snap();
 f.ignite(0,20,5,1);step(8);const start=snap();
 s.select(1);s.press();s.release();step(32);shot('first');
 lab.third=true;step(10);shot('strike');step(16);shot('wave');const mid=snap();
 s.select(0);step(100);shot('frozen');const end=snap();
 s.select(3);s.press();s.release();step(148);shot('restored');const restored=snap();
 s.select(1);s.press();step(38);s.reset();step(3);const reset=snap();
 return {cancel,start,mid,end,restored,reset,images,total:w.trees.filter(Boolean).length,errors:lab.errors}
 });
 for(const [k,d] of Object.entries(result.images))fs.writeFileSync(dir+'/'+k+'.jpg',Buffer.from(d.split(',')[1],'base64'));
 delete result.images;console.log(result,errors.slice(0,2));
 fs.writeFileSync(dir+'/checks.json',JSON.stringify({...result,errors:[...errors,...result.errors]},null,2));
 const {cancel,start,mid,end,restored,reset,total}=result;
 assert.ok(!cancel.snow&&start.fire>0&&mid.front&&mid.frozen>0&&mid.frozen<65536);
 assert.ok(end.snow&&!end.fire&&end.frozen===65536&&end.trees===total);
 assert.ok(!restored.snow&&!restored.frozen&&!restored.trees&&!reset.front&&!reset.snow);
 assert.deepEqual([...errors,...result.errors],[]);
}finally{await browser.close()}
