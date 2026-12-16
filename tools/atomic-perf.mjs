import { chromium } from 'playwright-core';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',args:['--enable-unsafe-webgpu','--enable-unsafe-swiftshader']});
try {
 const page=await browser.newPage({viewport:{width:960,height:540}});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const warm=process.argv.includes('--warm');
 await page.goto('http://127.0.0.1:5551/?sandbox'+(warm?'':'&capture'));
 await page.waitForFunction(()=>window.lab?.ready,null,{timeout:90000});
 if(warm)await page.evaluate(()=>{lab.begin();lab.renderer.setAnimationLoop(null)});
 const cast=async()=>page.evaluate(async()=>{
   const {spells:s,ruin:r,world:w}=lab,rows=[],now=()=>performance.now();
   lab.teleport(44,26,0,0);lab.step(1/60,30);s.select(13);s.press();
   let row,post=0,hit=false;
   const restore=[];
   const gl=lab.renderer.getContext();
   const link=gl.linkProgram;
   gl.linkProgram=function(...args){row.links++;return link.apply(this,args)};
   for(const [o,k] of [[w,'dig'],[r,'blast'],[r,'update'],[r,'heave'],[lab.post,'render']]){
     const orig=o[k];restore.push(()=>{o[k]=orig});o[k]=function(...args){const t=now();try{return orig.apply(this,args)}finally{row[k]+=now()-t;if(k==='blast'){row.n++;hit=true}}};
   }
   for(let i=0;i<650&&post<150;i++){
     if(i===33)s.release();
     const t=now();row={i,dig:0,blast:0,update:0,heave:0,render:0,n:0,links:0};
     lab.step(1/30);row.tick=now()-t;
     const a=s.__atomic;
     row.phase=a.phase;row.stage=!hit?'start':a.active?'burst':'post';
     if(row.stage==='post')post++;
     row.gpu=r.card.step;row.broken=r.broken;row.pending=r.pendingTerrain;row.rest=r.abed;row.stir=r.stir;
     await new Promise(requestAnimationFrame);row.frame=now()-t;rows.push(row);
     if(i===55&&!a.active)throw Error(JSON.stringify(a));
   }
   gl.linkProgram=link;
   restore.forEach(fn=>fn());
   return {rows,errors:lab.errors,tiles:r.tiles,post};
 });
 for(let run=0; run<(process.argv.includes('--twice')?2:1);run++){
 if(run) await page.evaluate(async()=>{lab.reset();for(let i=0;i<45;i++){lab.step(1/30);await new Promise(requestAnimationFrame)}});
 const data=await cast();
 console.log('links',data.rows.filter(r=>r.links).map(r=>[r.i,r.links]));
 const dir='AI_HANDOFF/evidence/ruin-perf/atomic-'+process.argv[2]+(run?'-second':'');
 data.errors.push(...errors);
 fs.writeFileSync(dir+'.json',JSON.stringify(data));
 await page.screenshot({path:dir+'.jpg'});
 for(const stage of ['start','burst','post']){
   const a=data.rows.filter(r=>r.stage===stage);
   console.log(stage,a.length,'>100',a.filter(r=>r.frame>100).length);
   for(const k of ['frame','tick','update','render','gpu']){
     const v=a.map(r=>r[k]).sort((a,b)=>a-b);console.log(k,...[.5,.95,1].map(q=>v[Math.ceil(q*v.length)-1]?.toFixed(1)));
   }
 }
 console.log(data.rows.at(-1),data.errors,data.tiles);
 assert.equal(data.errors.length,0);assert.equal(data.post,150);assert.equal(data.rows.reduce((n,r)=>n+r.n,0),9);
 }
}finally{await browser.close()}
