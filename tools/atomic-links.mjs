import {chromium} from 'playwright-core';
const b=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',args:['--enable-unsafe-webgpu','--enable-unsafe-swiftshader']});
try{
const p=await b.newPage({viewport:{width:960,height:540}});
await p.goto('http://127.0.0.1:5551/?sandbox');
await p.waitForFunction(()=>window.lab?.ready,null,{timeout:120000});
console.log(await p.evaluate(async()=>{
lab.begin();lab.renderer.setAnimationLoop(null);lab.teleport(44,26,0,0);lab.step(1/60,30);
const list=lab.renderer.info.programs;
const orig=list.map(p=>p.cacheKey);
const log=[];
lab.spells.select(13);lab.spells.press();
for(let i=0;i<151;i++){
if(i===33)lab.spells.release();
const n=list.length;
lab.step(1/30);
for(const p of list.slice(n)){
const v=p.cacheKey.split(',');
const diff=orig.map(k=>v.map((s,j)=>s===k.split(',')[j]?null:[j,k.split(',')[j],s]).filter(Boolean)).sort((a,b)=>a.length-b.length)[0];
log.push([i,p.name,p.cacheKey.slice(0,100),JSON.stringify(diff).slice(0,170)]);
}
if(i%3===0)await new Promise(requestAnimationFrame);
}
return log;
}));
}finally{await b.close()}
