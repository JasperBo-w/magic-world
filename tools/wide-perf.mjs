import {chromium} from 'playwright-core';
import fs from 'node:fs';
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',args:['--enable-unsafe-webgpu','--enable-unsafe-swiftshader']});
try {
const page=await browser.newPage({viewport:{width:960,height:540}});
page.on('pageerror',e=>console.error(e.message));
await page.goto('http://127.0.0.1:5551/?sandbox&capture');
await page.waitForFunction(()=>window.lab?.ready,null,{timeout:90000});
const data=await page.evaluate(async()=>{
 const {spells:s,ruin:r,world:w}=lab,rows=[],now=()=>performance.now();
 lab.teleport(44,26,0,0);lab.step(1/60,30);s.select(20);s.press();lab.step(1/60,110);s.release();
 let row;
 for(const [o,k] of [[w,'dig'],[r,'blast'],[r,'update'],[r,'heave']]){
  const orig=o[k];o[k]=function(...args){const t=now();try{return orig.apply(this,args)}finally{row[k]+=now()-t;if(k==='blast')row.n++}};
 }
 for(let i=0;i<225;i++){
  const t=now();row={i,dig:0,blast:0,update:0,heave:0,n:0};
  lab.step(1/30);row.tick=now()-t;row.phase=s.__shinra.phase;row.gpu=r.card.step;row.broken=r.broken;row.pending=r.pendingTerrain;
  await new Promise(requestAnimationFrame);row.frame=now()-t;rows.push(row);
 }
 return {rows,errors:lab.errors,tiles:r.tiles};
});
const dir='AI_HANDOFF/evidence/ruin-perf/wide-'+process.argv[2];
fs.writeFileSync(dir+'.json',JSON.stringify(data));
await page.screenshot({path:dir+'.jpg'});
console.log(data.errors,data.tiles);
const a=data.rows;
for(const r of a.filter(r=>r.n||r.tick>60).slice(0,16))console.log(r.i,r.phase,r.n,...['tick','dig','blast','update','frame','gpu'].map(k=>Math.round(r[k])));
for(const b of [a,a.slice(120)])for(const k of ['tick','frame','update','gpu']){
 const v=b.map(r=>r[k]).sort((a,b)=>a-b);console.log(k,...[.5,.95,1].map(q=>v[Math.ceil(q*v.length)-1].toFixed(1)));
}
console.log(a.at(-1));
if(data.errors.length||a.reduce((n,r)=>n+r.n,0)!==31)throw Error('incomplete cast');
} finally {await browser.close()}
