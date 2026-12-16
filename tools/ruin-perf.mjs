import {chromium} from 'playwright-core';
import fs from 'node:fs';
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',args:['--enable-unsafe-webgpu','--enable-unsafe-swiftshader']});
try {
const page=await browser.newPage({viewport:{width:960,height:540}});
await page.goto('http://127.0.0.1:5551/?sandbox&capture');
await page.waitForFunction(()=>window.lab?.ready,null,{timeout:90000});
const result=await page.evaluate(async()=>{
 const r=lab.ruin, rows=[], now=()=>performance.now();
 if(!r) throw Error('No physics');
 let writes=0, queue;
 const write=GPUQueue.prototype.writeBuffer;
 GPUQueue.prototype.writeBuffer=function(...a){writes++;queue=this;return write.apply(this,a)};
 lab.view([46,35,5],[57,2,36]);
 const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
 for(let i=0;i<90;i++){
  const t=now();writes=0;
  if(i>=12 && i<72 && i%6===0){
   const [x,z]=[[56,38],[72,34],[52,24],[59,24],[71,24],[81,35],[72,47],[63,53],[55,53],[46,56]][(i-12)/6];
   r.blast(new lab.THREE.Vector3(x,lab.ground(x,z)+1,z),12,4.5);
  }
  const b=now(),w=writes;
  lab.step(1/60);
  const e=now();
  await frame();
  rows.push({i,blast:+(b-t).toFixed(1),w,tick:+(e-b).toFixed(1),frame:+(now()-t).toFixed(1),writes,broken:r.broken,gpu:r.card.step});
 }
 await queue?.onSubmittedWorkDone();
 return {rows,errors:lab.errors};
});
const dir='AI_HANDOFF/evidence/ruin-perf/';
fs.mkdirSync(dir,{recursive:true});
fs.writeFileSync(dir+process.argv[2]+'.json',JSON.stringify(result));
const a=result.rows.slice(12),hits=a.filter(x=>x.i%6===0&&x.i<72);
console.log(result.errors,hits.map(x=>[x.blast,x.w,x.tick,x.broken]));
for(const [list,key] of [[hits,'blast'],[hits,'w'],[a,'tick'],[a,'frame'],[a,'gpu']]){
 const v=list.map(x=>x[key]).sort((a,b)=>a-b);console.log(key,...[.5,.95,1].map(q=>v[Math.ceil(v.length*q)-1]));
}
}finally{await browser.close()}
