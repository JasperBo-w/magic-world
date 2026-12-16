import {chromium} from 'playwright-core';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const dir='AI_HANDOFF/evidence/bloom/'+(process.argv[2]||'new')+'/';
fs.mkdirSync(dir,{recursive:true});
const b=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',args:['--enable-unsafe-swiftshader']});
try{
const p=await b.newPage({viewport:{width:960,height:540}});
const errors=[], frames=[];
p.on('pageerror',e=>errors.push(e.message));
p.on('console',m=>{if(m.type()==='error' && /shader|GL_INVALID/i.test(m.text())) errors.push(m.text())});
await p.goto('http://127.0.0.1:5551/?sandbox&capture&slow');
await p.waitForFunction(()=>window.lab?.ready,null,{timeout:90000});
if(process.argv[2]==='night') await p.evaluate(()=>lab.setNight(true,true));
await p.keyboard.press('i');
await p.evaluate(third=>{lab.third=third;lab.spells.press()},process.argv[2]==='third');
for(const [name,n,action] of [['aim',30],['wave',11,'release'],['bud',12],['flash',6],['flower',10],['rain',19],['end',25],['tap',2,'press'],['short',29,'release'],['reset',1,'reset'],['gather',14,'press'],['cancel',1,'switch']]){
 const state=await p.evaluate(([n,action])=>{
 const {spells:s,post}=lab,render=post.render;
 if(action==='switch'){s.select(0);s.release()}else if(action==='reset') lab.reset();else if(action)s[action]();
 try{post.render=()=>{};if(n>1)lab.step(.05,n-1)}finally{post.render=render}
 lab.step(.05);return {...s.__bloom,selected:s.selected,errors:lab.errors};
 },[n,action]);
 console.log(name,state.phase,state.hits,state.instances,state.selected);frames.push(state);
 if(['aim','wave','bud','flash','flower','rain','short'].includes(name))await p.screenshot({path:dir+name+'.jpg',quality:92});
}
fs.writeFileSync(dir+'report.json',JSON.stringify({frames,errors},null,2));
assert(frames[0].charge===1&&frames[1].phase==='wave'&&frames[2].phase==='bud'&&frames[4].hits===15&&frames[6].phase==='idle'&&frames[8].phase==='flower'&&frames[8].hits<10&&frames[9].instances===0&&frames[10].phase==='aim'&&frames[11].phase==='idle'&&frames.every(f=>!Object.keys(f.errors).length)&&!errors.length);
}finally{await b.close()}
