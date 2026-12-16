import { chromium } from 'playwright-core';
import { mkdirSync,writeFileSync } from 'node:fs';
const dir='AI_HANDOFF/evidence/HANDS/'+(process.argv[2]||'current')+'/';
mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({channel:'msedge',args:['--mute-audio','--ignore-gpu-blocklist','--use-angle=d3d11']});
const p=await browser.newPage({viewport:{width:920,height:620}});
const errors=[],data=[];
p.on('pageerror',e=>errors.push(e.message));
p.on('console',m=>{if(m.type()==='error'&&!m.text().includes('Failed to load resource'))errors.push(m.text().slice(0,300))});
try {
await p.goto('http://127.0.0.1:5551/?sandbox&capture');
await p.waitForFunction(()=>window.lab?.ready&&!!lab.spells,null,{timeout:60000});
await p.evaluate(()=>{lab.begin?.();lab.third=true;lab.step(1/60,80)});
for(const name of ['staff','open','fist','point','blue','red','purple','staff']){
 const state=await p.evaluate(name=>{
 const {me,THREE}=lab,hand=me.body.getObjectByName('RightHandRig'),wrist=hand.parent;
 const last=wrist.quaternion.clone(), elbow=wrist.parent.quaternion.clone();
 let max=0;
 me.setHandPose(name);
 for(let i=0;i<45;i++){
 lab.step(1/60,1);
 max=Math.max(max,last.angleTo(wrist.quaternion),elbow.angleTo(wrist.parent.quaternion));
 last.copy(wrist.quaternion);elbow.copy(wrist.parent.quaternion);
 }
 const palm=hand.getObjectByName('Palm');
 const pos=(x,y,z)=>palm.localToWorld(new THREE.Vector3(x,y,z)).toArray();
 lab.view(pos(-.13,.086,.29),pos(0,.037,.015));lab.step(1/60,2);
 const tips=['index','middle','ring','pinky','thumbTip'].map(k=>palm.worldToLocal(me.handAnchor('right',k)).toArray().map(x=>Math.round(x*1000)));
 return {name,maxDeg:Math.round(max*180/Math.PI),tips,errors:lab.errors.slice(-2)};
 },name);
 data.push(state);await p.screenshot({path:dir+'third_'+name+'.png'});
}
await p.evaluate(()=>{lab.me.setHandPose(null);lab.view();lab.third=false;lab.step(1/60,10)});
for(const key of ['open','fist','red','blue','purple']){
 await p.evaluate(k=>{lab.staff.testHandPose(k);lab.step(1/60,48)},key);
 await p.screenshot({path:dir+'first_'+key+'.png'});
}
const build=await p.evaluate(()=>document.getElementById('ver').textContent);
errors.push(...await p.evaluate(()=>lab.errors));
console.log(build,errors,data.map(d=>d.maxDeg));
writeFileSync(dir+'report.json',JSON.stringify({build,errors,data},null,2));
if(errors.length||data.some(d=>d.maxDeg>40||d.tips.flat().includes(null)))process.exitCode=1;
}finally{await browser.close()}
