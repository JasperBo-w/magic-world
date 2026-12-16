import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const dir='AI_HANDOFF/evidence/solar';
fs.mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',args:['--enable-unsafe-webgpu','--enable-unsafe-swiftshader']});
try {
 const p=await browser.newPage({viewport:{width:960,height:540}});
 const errors=[],missing=new Set(); p.on('response',r=>{if(r.status()===404)missing.add(r.url())});
 p.on('pageerror',e=>errors.push(e.message));
 p.on('console',m=>{if(/solar sound|no sound:/.test(m.text())||(m.type()==='error'&&!m.text().includes('404 (Not Found)')))errors.push(m.text())});
 await p.goto('http://127.0.0.1:5551/?sandbox');
 await p.waitForFunction(()=>window.lab?.ready,null,{timeout:90000});
 await p.evaluate(()=>{lab.begin();lab.renderer.setAnimationLoop(null);lab.step(1/30,20);
 window.cues=[];const cue=lab.sound.cue;lab.sound.cue=function(k,...a){if(k.startsWith('solar'))cues.push(k);return cue.call(this,k,...a)}});
 const step=async(n,phase,shot=false)=>{
 const s=await p.evaluate(n=>{for(let i=0;i<n;i++){
    lab.step(1/30);
    const host=lab.third?lab.me.body:lab.staff.scene;
    const blade=host.getObjectByName('SolarBlade'), hand=host.getObjectByName('RightHandRig');
    if(!blade?.visible||!hand){window.lastQ=null;continue;}
    const T=lab.THREE, v=()=>new T.Vector3(), world=o=>o.getWorldPosition(v());
    const axis=(o,y)=>v().set(0,y,0).transformDirection(o.matrixWorld);
    const forearm=lab.third?hand.parent.parent:hand.getObjectByName('ForearmMount');
    const left=host.getObjectByName('LeftHandRig'), sheath=host.getObjectByName('SolarSheath');
    const support=world(left.getObjectByName('PalmAnchor'));
    const leftGap=support.distanceTo(sheath.localToWorld(v().set(0,.29,0)));
    const quat=hand.getWorldQuaternion(new T.Quaternion());
    const rotation=window.lastQ?quat.angleTo(lastQ)*180/Math.PI:0;
    window.lastQ=quat;
    const angle=axis(hand,1).angleTo(axis(forearm,lab.third?-1:1))*180/Math.PI;
    const gap=world(hand.getObjectByName('PalmAnchor')).distanceTo(world(blade));
    window.check??={rotation:0,leftGap:0,angle:0,gap:0,frames:0};
    check.leftGap=Math.max(check.leftGap,leftGap);
    check.rotation=Math.max(check.rotation,rotation);
    if(!lab.third)assertDepth(blade.position.z);
    function assertDepth(z){if(z>-.4)throw Error('near clip '+z)}
    check.angle=Math.max(check.angle,angle);check.gap=Math.max(check.gap,gap);check.frames++;
   }return lab.spells.__solar},n);
 console.log(s,errors.slice(0,2));assert.equal(s.phase,phase);
 if(shot)await p.screenshot({path:dir+'/'+phase+'.jpg'});
 return s};

 const first=process.argv.includes('--first');
 await p.evaluate(first=>lab.third=!first,first);
 const view=async name=>{
  const result=await p.evaluate(()=>{
   const host=lab.third?lab.me.body:lab.staff.scene;
   return [host.getObjectByName('SolarBlade')?.visible,lab.me.body.getObjectByName('AvatarStaff')?.visible,lab.staff.hands.visible];
  });
  console.log(name,result,errors.slice(0,2));
  await p.screenshot({path:dir+'/'+(first?'fp-':'tp-')+name+'.jpg'});
  assert.equal(result[0],name!=='restore');
  if(!first)assert.equal(result[1],name==='restore');
 };
 await p.keyboard.press(',');
 await step(18,'idle');await view('ready');
 await p.evaluate(()=>{
   window.blasts=[];window.digs=[];
   for(const [obj,k,a] of [[lab.ruin,'blast',blasts],[lab.world,'dig',digs]]){
     if(!obj)continue;
     const original=obj[k];obj[k]=function(...args){a.push(args[k==='blast'?1:2]);return original.apply(this,args)}
   }
   lab.spells.press();
 });
 await step(9,'aim');await view('draw');await step(9,'aim');await view('clear');await step(33,'aim');await view('aim');
 await p.evaluate(()=>lab.spells.release());
 await step(4,'snap');await view('cut');
 await step(14,'roll');await view('roll');
 await step(33,'burst');await view('burst');
 await step(35,'burst');await view('seal');assert.equal((await step(41,'idle')).visible,false);
 await p.evaluate(()=>lab.spells.press());await step(12,'aim');await p.keyboard.press('1');await step(1,'idle');await view('restore');
 const data=await p.evaluate(()=>({check,cues,blasts,digs,broken:lab.ruin.broken,errors:lab.errors}));
 console.log(data,missing.size);assert.deepEqual([...errors,...data.errors],[]);
 assert.deepEqual(data.cues,['Wake','Lock','Snap','Roll','Break','Seal','Wake','Cancel'].map(k=>'solar'+k));
 assert.equal(data.blasts.at(-1),26);
 assert.ok(data.check.rotation<50 && data.check.leftGap<.001 && data.check.frames>150 && data.check.angle<18 && data.check.gap<.001);
 assert.ok(data.broken>0);
 assert.ok(data.digs.length>0);
 await p.keyboard.press(',');
 await p.evaluate(()=>lab.spells.press());
 await step(6,'aim');
 await p.evaluate(()=>lab.spells.release());
 await step(13,'aim');await step(22,'roll');
 await p.evaluate(()=>lab.spells.reset());
 await step(1,'idle');
 const source=fs.readFileSync('src/solar-audio.js','utf8');
 data.audio=await p.evaluate(async src=>{
   const mod=await import(URL.createObjectURL(new Blob([src],{type:'text/javascript'})));
   const ctx=new OfflineAudioContext(2,48000*6,48000), cue=mod.solarAudio(ctx,ctx.destination);
   [0,1.4,1.7,1.89,2.99,4.76].forEach((t,i)=>cue('solar'+['Wake','Lock','Snap','Roll','Break','Seal'][i],t));
   const buf=await ctx.startRendering();
   return [0,1].map(ch=>buf.getChannelData(ch).reduce((a,b)=>Math.max(a,Math.abs(b)),0));
 },source);
 console.log(data.audio);assert.ok(data.audio.every(x=>x>.1&&x<1));
 fs.writeFileSync(dir+(first?'/fp-result.json':'/result.json'),JSON.stringify(data));
}finally{await browser.close()}
