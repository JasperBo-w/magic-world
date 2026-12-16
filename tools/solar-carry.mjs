import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const dir='AI_HANDOFF/evidence/solar';
fs.mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',args:['--enable-unsafe-webgpu','--enable-unsafe-swiftshader']});
try {
 const p=await browser.newPage({viewport:{width:800,height:450}});
 const errors=[],missing=new Set(); p.on('response',r=>{if(r.status()===404)missing.add(r.url())});
 p.on('pageerror',e=>errors.push(e.message));
 p.on('console',m=>{if(/solar sound|no sound:/.test(m.text())||(m.type()==='error'&&!m.text().includes('404 (Not Found)')))errors.push(m.text())});
 await p.goto('http://127.0.0.1:5551/?sandbox');
 await p.waitForFunction(()=>window.lab?.ready,null,{timeout:90000});

 await p.evaluate(()=>{lab.begin();lab.renderer.setAnimationLoop(null);lab.step(1/60,30)});
 await p.keyboard.press(',');
 await p.evaluate(()=>{lab.third=true;lab.step(1/60,35)});
 await p.keyboard.down('w');
 const walk=[];
 for(let i=0;i<7;i++){
   walk.push(await p.evaluate(()=>{
     lab.step(1/60,10);
     const root=lab.me.body;
     let torso=root.getObjectByName('RightHandRig');
     while(torso.parent!==root)torso=torso.parent;
     return [root.position.z,torso.rotation.y*180/Math.PI];
   }));
   if(i%2===0)await p.screenshot({path:dir+'/walk'+i+'.jpg'});
 }
 await p.keyboard.up('w');
 const grip=await p.evaluate(()=>{
   lab.third=false;lab.step(1/60,20);
   const host=lab.staff.scene,T=lab.THREE,v=new T.Vector3(),mat=new T.Matrix4();
   const mins={};
   for(let i=0;i<342;i++){
     if(i===1)lab.spells.press();
     if(i===90)lab.spells.release();
     lab.step(1/60);
     for(const left of [false,true]){
       const part=host.getObjectByName(left?'SolarSheath':'SolarBlade');
       const hand=host.getObjectByName(left?'LeftHandRig':'RightHandRig');
       hand.traverse(o=>{
         if(!o.isMesh||!o.name.endsWith('Surface'))return;
         mat.copy(part.matrixWorld).invert().multiply(o.matrixWorld);
         const pos=o.geometry.attributes.position,key=(left?'L':'R')+o.name;
         for(let k=0;k<pos.count;k++){
           const {x,y,z}=v.fromBufferAttribute(pos,k).applyMatrix4(mat);
           const t=(y-.13)/1.29;
           const ratio=left?Math.hypot((x+.005-.112*t*t)/(.054-.009*t),z/.023):Math.hypot(x/.024,z/.019);
           if(!mins[key]||ratio<mins[key][0])mins[key]=[+ratio.toFixed(5),i];
         }
       })
     }
   }
   return mins;
 });
 console.log({walk,grip,errors});
 fs.writeFileSync(dir+'/carry.json',JSON.stringify({walk,grip,errors},null,2));
 assert.deepEqual(errors,[]);
 assert.ok(Math.abs(walk.at(-1)[0]-walk[0][0])>1 && walk.every(x=>Math.abs(x[1])<10));
 assert.ok(Object.values(grip).every(a=>a[0]>=1));
}finally{await browser.close()}

