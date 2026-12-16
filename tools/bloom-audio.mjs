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
await p.goto('http://127.0.0.1:5551/?sandbox&capture&slow&sound=6');
await p.waitForFunction(()=>window.lab?.ready,null,{timeout:90000});
const {wav,peak,events}=await p.evaluate(async()=>{
 const render=lab.post.render, events=[];
 const cue=lab.sound.cue;
 lab.sound.cue=(name,o)=>{if(name.startsWith('bloom')||name==='sigilWrite')events.push(name);return cue(name,o)};
 lab.post.render=()=>{};
 try{
 lab.spells.select(lab.spells.keys().indexOf('bloom'));
 lab.spells.press();
 for(let i=0;i<105;i++){if(i===30)lab.spells.release();await lab.stepSound(.05)}
 return {...await lab.sound.finish(),events};
 }finally{lab.post.render=render}
});
console.log({peak,events,errors});
fs.writeFileSync(dir+'bloom.wav',Buffer.from(wav,'base64'));
assert(peak>0 && peak<1 && !errors.length);
assert.deepEqual(events,[...Array(5).fill('bloomSeed'),'bloomLaunch',...Array(4).fill('bloomStep'),'bloomBud','bloomOpen']);
}finally{await b.close()}
