import {chromium} from 'playwright-core';
import {mkdirSync,writeFileSync} from 'node:fs';
const dir='AI_HANDOFF/evidence/singularity/';
mkdirSync(dir,{recursive:true});
const b=await chromium.launch({channel:"msedge",args:['--ignore-gpu-blocklist','--use-angle=d3d11']});
try{
const p=await b.newPage({viewport:{width:960,height:600}});
const errors=[];
p.on('response',r=>{if(r.status()>=400)console.log('missing',r.url())});
p.on('pageerror',e=>errors.push(e.message));
p.on('console',m=>{if((m.type()==='error'&&!m.text().includes('404'))||m.text().includes('no sound:')){console.log(m.text().slice(-450));errors.push(m.text())}});
await p.goto('http://127.0.0.1:5551/?sandbox&capture&sound=18&first');
await p.waitForFunction(()=>window.lab?.ready,null,{timeout:60000});
await p.evaluate(()=>{lab.begin();lab.spells.select(5);lab.spells.press();lab.spells.release()});
for(const [n,key] of [[13,'birth'],[47,'rise'],[78,'hold'],[22,'wide'],[44,'free'],[71,'third'],[15,'shut'],[10,'wave'],[85,'idle']]){
const state=await p.evaluate(async([n,key])=>{
if(key==='third'){lab.third=true;}
if(key==='rise'){lab.spells.press();lab.spells.release();}
for(let i=0;i<n;i++)await lab.stepSound(1/25);
const shot=document.body.classList.contains('singularity-shot');
if(key==='birth'&&lab.hole.radius<7)throw Error('late horizon');
if(key==='hold'&&(!shot||!lab.me.body.visible))throw Error('missing wide shot');
if(key==='free'&&(shot||lab.me.body.visible||Math.abs(lab.walker.pitch+.51)>.05))throw Error('camera return');
return [lab.hole.phase,lab.hole.radius,lab.hole.centre.toArray(),lab.errors,lab.ruin.swallowed]
},[n,key]);
console.log(key,state[0],state[4]);if(state[3].length||state[0]!==({shut:'shut',wave:'burst',idle:'idle'}[key]??'open'))throw Error(JSON.stringify(state));
await p.screenshot({path:dir+key+'.png'});
}
const result=await p.evaluate(()=>{
 const n=lab.ruin.swallowed;
 const count=()=>lab.world.trees.filter(t=>t?.gone).length;
 const before=count();
 const parked=()=>lab.ruin.memory.pos.reduce((n,x,i)=>n+Number(i%3===2&&x<-60),0);
 const hidden=parked();
 lab.reset(); lab.step(1/25,12);
 return {n,before,hidden,resetHidden:parked(),after:count(),held:lab.ruin.held,errors:lab.errors};
});
console.log(result);
if(result.hidden<result.n.pieces||result.resetHidden>=result.hidden||result.n.total!==result.n.trees+result.n.pieces||result.after||result.held||result.errors.length)throw Error('missing matter or reset');
const {wav,peak}=await p.evaluate(()=>lab.sound.finish());
const buf=Buffer.from(wav,'base64'); writeFileSync(dir+'cast.wav',buf);
const rate=buf.readUInt32LE(24);
const rms=(a,b)=>{let s=0,n=0;for(let i=Math.floor(a*rate);i<b*rate;i++){s+=(buf.readInt16LE(44+i*4)/32768)**2;n++}return Math.sqrt(s/n)};
const levels={peak,hold:rms(4,6),gap:rms(11.82,11.88),burst:rms(11.98,12.55)};
console.log(levels);
if(errors.length||!levels.hold||!levels.burst||levels.gap>levels.hold*.5||peak>=1)throw Error('probe failed');
}finally{await b.close()}
