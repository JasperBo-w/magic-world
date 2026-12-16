import {chromium} from 'playwright-core';
import {writeFileSync} from 'node:fs';
const dir='AI_HANDOFF/evidence/NOCTURNE/';
const browser=await chromium.launch({channel:'msedge',args:['--mute-audio','--ignore-gpu-blocklist','--use-angle=d3d11']});
const p=await browser.newPage({viewport:{width:960,height:800}});
const errors=[];
p.on('pageerror',e=>errors.push(e.message));
p.on('console',m=>{if(m.type()==='error'&&!m.text().includes('Failed to load resource'))errors.push(m.text().slice(0,500))});
try {
 await p.goto('http://127.0.0.1:5551/?sandbox&third&capture');
 await p.waitForFunction(()=>window.lab?.ready&&!!lab.spells,null,{timeout:60000});
 const info=await p.evaluate(()=>{
  lab.begin?.(); if (!lab.third) throw Error('third view disabled');lab.step(1/60,90);
  const parts=[];lab.me.body.traverse(m=>{if(m.isMesh&&m.name.startsWith('Part'))parts.push(m.name)});
  return {parts,build:document.getElementById('ver').textContent,at:lab.me.debug.at}
 });
 console.log(info);
 if(info.parts.length!==14)throw Error('Expected 14 Blender meshes');
 const shot=async name=>p.screenshot({path:dir+name+'.png'});
 await shot('play');
 for(const [name,x,y,z,h] of [['front',.33,1.23,-2.1,1.05],['face',.06,1.806,-.57,1.795],['back',-.55,1.44,2.1,1.05],['profile',1.29,1.58,-.84,1.36]]){
  await p.evaluate(({x,y,z,h})=>{
    const pos=(x,y,z)=>lab.me.body.localToWorld(new lab.THREE.Vector3(x,y,z)).toArray();
    lab.view(pos(x,y,z),pos(0,h,0));lab.step(1/60,3);
  },{x,y,z,h});await shot(name);
 }
 const state=await p.evaluate(()=>{
   lab.view();lab.third=false;lab.step(1/60,4);const hidden=!lab.me.body.visible;
   lab.third=true;lab.spells.select(lab.spells.keys().indexOf('red'));lab.step(1/60,6);
   lab.spells.press();lab.step(1/60,84);
   return {hidden,visible:lab.me.body.visible,phase:lab.spells.__red.phase,staff:lab.scene.getObjectByName('AvatarStaff').visible,errors:lab.errors}
 });
 await shot('cast');console.log(state,errors);
 writeFileSync(dir+'probe.json',JSON.stringify({info,state,errors},null,2));
 if(!state.hidden||!state.visible||state.phase!=='charge'||state.staff||state.errors.length||errors.length)process.exitCode=1;
}finally{await browser.close()}
