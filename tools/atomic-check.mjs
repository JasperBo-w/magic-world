import {chromium} from 'playwright-core';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const dir='AI_HANDOFF/evidence/atomic-v2/'+(process.argv[2]||'new')+'/';
fs.mkdirSync(dir,{recursive:true});
const b=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',args:['--enable-unsafe-swiftshader']});
try{
const p=await b.newPage({viewport:{width:960,height:540}});
const errors=[], frames=[];
p.on('pageerror',e=>errors.push(e.message));
p.on('console',m=>{if(m.type()==='error' && /shader|GL_INVALID/i.test(m.text())) errors.push(m.text())});
await p.goto('http://127.0.0.1:5551/?sandbox&capture&slow');
await p.waitForFunction(()=>window.lab?.ready,null,{timeout:90000});
const cancel=await p.evaluate(processThird=>{
 lab.third=processThird; const s=lab.spells;
 s.select(s.keys().indexOf('atomic'));s.press();lab.step(.05,4);const started=s.__atomic.active;s.release();lab.step(.05);
 const ok=started&&!s.__atomic.active&&!s.atomicLocked;s.press();return ok;
},process.argv[2]==='third');
console.log({cancel});
for(const time of [3.4,4.6,5.15,5.65,6.9,8.7,9.55,11.55]){
 const state=await p.evaluate(t=>{
 const {spells:s,post}=lab,render=post.render;
 try{post.render=()=>{};for(let i=0;i<300&&s.__atomic.t<t-.06;i++){lab.step(.05);if(s.__atomic.t>1)s.release();if(!s.__atomic.active)break}}
 finally{post.render=render}
 lab.step(.05);return {...s.__atomic,cinema:document.body.classList.contains("atomic-cinema"),errors:lab.errors,post:s.atomicPost.on};
 },time);
 console.log(time,state.t,state.phase);frames.push(state);
 await p.screenshot({path:dir+time+'.jpg',quality:93});
}
fs.writeFileSync(dir+'report.json',JSON.stringify({cancel,frames,errors},null,2));
assert(cancel&&frames[2].lineBeat===3&&frames[4].domeVisible&&frames[4].struck&&!frames.at(-1).locked&&!frames.at(-1).post&&!frames.at(-1).cinema&&frames.at(-1).view===0&&frames.every(f=>!Object.keys(f.errors).length)&&!errors.length);
}finally{await b.close()}

