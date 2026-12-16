import {chromium} from 'playwright-core';
import {writeFileSync} from 'node:fs';
const dir='AI_HANDOFF/evidence/dio/';
const browser=await chromium.launch({channel:'msedge',args:['--mute-audio','--ignore-gpu-blocklist','--use-angle=d3d11']});
const p=await browser.newPage({viewport:{width:960,height:800}});
const errors=[];
p.on('pageerror',e=>{console.error(e.message);errors.push(e.message)});
p.on('console',m=>{if(m.type()==='error'&&!m.text().includes('Failed to load resource'))errors.push(m.text().slice(0,500))});
try {
 await p.goto('http://127.0.0.1:5551/?sandbox&third&capture');
 await p.waitForFunction(()=>window.lab?.ready&&!!lab.spells,null,{timeout:60000});
 if(!await p.evaluate(()=>performance.getEntriesByType('resource').some(e=>e.name.endsWith('/dio.glb'))))throw Error('DIO not requested');
 const info=await p.evaluate(()=>{
  lab.begin?.(); if (!lab.third) throw Error('third view disabled');lab.step(1/60,90);
  const parts=[];lab.me.body.traverse(m=>{if(m.isMesh&&m.name.startsWith('Part'))parts.push(m.name)});
  return {parts,build:document.getElementById('ver').textContent,at:lab.me.debug.at}
 });
 console.log(info);
 if(info.parts.length!==14)throw Error('Expected 14 Blender meshes');
 const shot=async name=>p.screenshot({path:dir+name+'.png'});
 await shot('play');
 await p.evaluate(()=>{lab.third=false;lab.step(1/60,12)});
 await shot('first');
 await p.evaluate(()=>{lab.third=true;lab.me.setHandPose("idle");lab.step(1/60,12)});
 for(const [name,x,y,z,h] of [['front',0,1.07,-2.26,1.02],['face',0,1.758,-.54,1.786],['portrait',.3,1.76,-.49,1.786],['back',0,1.07,2.26,1.02],['profile',2.26,1.07,0,1.02]]){
  await p.evaluate(({x,y,z,h})=>{
    const pos=(x,y,z)=>lab.me.body.localToWorld(new lab.THREE.Vector3(x,y,z)).toArray();
    lab.view(pos(x,y,z),pos(0,h,0));lab.step(1/60,3);
  },{x,y,z,h});await shot(name);
 }
 const motion=await p.evaluate(()=>{
   const me=lab.me, drive=me.drive, out={};
   const shin=me.body.getObjectByName('PartShinL').parent;
   for(const [name,vx,vy,grounded,n] of [['idle',0,0,true,40],['walk',3,0,true,14],['run',7,0,true,14],['jump',5,6,false,24],['land',0,0,true,1],['rest',0,0,true,60]]){
     me.drive=o=>drive.call(me,{...o,vx,vy,grounded});
     lab.step(1/60,n);
     out[name]=shin.rotation.x;
   }
   me.drive=drive;
   return out;
 });
 console.log(motion);
 if(!(motion.jump<-.6 && motion.land<-.25 && Math.abs(motion.rest)<.01))throw Error('Jump transition');
 const state=await p.evaluate(()=>{
   lab.me.setHandPose(null);lab.view();lab.third=false;lab.step(1/60,4);const hidden=!lab.me.body.visible;
   lab.third=true;lab.spells.select(lab.spells.keys().indexOf('red'));lab.step(1/60,6);
   lab.spells.press();lab.step(1/60,84);
   return {hidden,visible:lab.me.body.visible,phase:lab.spells.__red.phase,staff:lab.scene.getObjectByName('AvatarStaff').visible,errors:lab.errors}
 });
 await shot('cast');console.log(state,errors);
 writeFileSync(dir+'probe.json',JSON.stringify({info,state,motion,errors},null,2));
 if(!state.hidden||!state.visible||state.phase!=='charge'||state.staff||state.errors.length||errors.length)process.exitCode=1;
}finally{await browser.close()}
