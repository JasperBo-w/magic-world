import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {guard} from './no-pointer-lock.mjs'; guard(chromium); const dir='AI_HANDOFF/evidence/growth';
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
 await p.keyboard.press('4');
 const result=await p.evaluate(()=>{
   const {world:w,ruin:r,fire:f,spells:s,walker,scene,THREE:T}=lab;
   const step=n=>lab.step(1/30,n), d=w.state.data, front=scene.getObjectByName('RestorationFront');
   const shot=()=>lab.renderer.domElement.toDataURL('image/jpeg',.92);
   const state=()=>({broken:r.broken,fallen:r.fallen,bare:w.bared,burning:f.burning,
     damaged:d.reduce((n,v,i)=>n+Number(i%4<2&&v>0),0),corner:d[0],wave:front.visible,
     damagedTrees:w.trees.filter(t=>t&&(t.burnt||t.burning||t.frost)).length,
     standing:r.memory.trees().every(t=>t.state==='stand')});
   lab.third=true;walker.pitch=.23;step(20);
   r.blast(new T.Vector3(-22,w.ground(-22,17)+2,17),9,3);
   r.gust(-5,10,1,0,14,1);
   w.bare(45,32,5);f.ignite(0,20,6,1);
   w.trees[1].burnt=1;w.treeChanged(w.trees[1]);
   step(24);
   for(const x of [-191,191])for(const z of [-191,191]){w.mark(x,z,6,0,1);w.mark(x,z,6,1,1)}
   w.mark(walker.feet.x,walker.feet.z,10,1,1);
   const before=state();
   s.press();s.release();step(21);
   const mid=state(),image=shot();
   step(129);
   const after=state(),final=shot();
   s.press();step(5);s.release();s.select(0);step(2);
   const cancelled=!front.visible;
   s.select(3);s.press();s.release();step(5);s.reset();step(2);
   return {before,mid,after,image,final,cancelled,reset:!front.visible,errors:lab.errors};
 });
 const {image,final,...info}=result; console.log(info,errors,[...missing].slice(0,3));
 for(const [name,data] of Object.entries({wave:image,restored:final}))fs.writeFileSync(dir+'/'+name+'.jpg',Buffer.from(data.split(',')[1],'base64'));
 const {before,mid,after}=info;
 assert.ok(before.broken>0&&before.bare>0&&before.burning>0&&mid.wave&&mid.corner>0&&mid.damaged<before.damaged);
 assert.ok(after.standing&&!after.wave&&info.cancelled&&info.reset);
 for(const k of ['broken','fallen','bare','burning','damaged','damagedTrees'])assert.equal(after[k],0,k);
 assert.deepEqual([...errors,...info.errors],[]);
}finally{await browser.close()}
