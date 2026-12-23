import {chromium} from 'playwright-core';
import {guard} from './no-pointer-lock.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
guard(chromium);
const out='AI_HANDOFF/evidence/quake-slam/';
fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({channel:'msedge',args:['--mute-audio','--use-angle=d3d11','--enable-unsafe-webgpu']});
try{
 const page=await browser.newPage({viewport:{width:960,height:540}});
 const report={errors:[]};
 await page.addInitScript(()=>{
   window.quakeSamples=[];
   const start=AudioBufferSourceNode.prototype.start;
   AudioBufferSourceNode.prototype.start=function(at,offset,...rest){
     if([.48,.094,1.34].includes(offset)){
       window.quakeSamples.push({offset,duration:this.buffer.duration});
     }
     return start.apply(this,arguments);
   };
 });
 page.on('pageerror',e=>{report.errors.push(e.message);console.error(e.message)});
 page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('Failed to load resource'))report.errors.push(m.text().slice(-500))});
 async function open(seconds){
   await page.goto('http://127.0.0.1:5551/?sandbox&capture&first&sound='+seconds);
   await page.waitForFunction(()=>window.lab?.ready,null,{timeout:60000});
 }
 await open(8);
 await page.evaluate(async()=>{
   lab.begin();await lab.sound.ready;
   Object.defineProperty(document,'pointerLockElement',{get:()=>lab.renderer.domElement,configurable:true});
   window.key=code=>window.dispatchEvent(new KeyboardEvent('keydown',{code,bubbles:true}));
   window.mouse=(button,press)=>lab.renderer.domElement.dispatchEvent(new MouseEvent(press?'mousedown':'mouseup',{button,bubbles:true}));
   lab.step(1/60,45);key('KeyQ');
   const {walker,world}=lab,samples=[];
   for(let x=-46;x<=46;x++)for(let z=-46;z<=46;z++){
     const a=x+walker.feet.x,b=z+walker.feet.z;
     samples.push([a,b,world.ground(a,b)]);
   }
   window.land=()=>{
     let up=0,down=0,wet=0,min=0,max=0;
     for(const [x,z,y] of samples){
       const h=world.ground(x,z),d=h-y;
       if(d>.05)up++;if(d<-.05)down++;if(y>world.water+.1&&h<world.water)wet++;
       min=Math.min(min,d);max=Math.max(max,d);
     }
     return {up,down,wet,min,max};
   };
 });
 async function sample(name,n,action='',shot=false){
   const state=report[name]=await page.evaluate(({n,action})=>{
     if(action==='right')mouse(2,true);
     if(action==='tap'){mouse(2,true);mouse(2,false)}
     if(action==='up')mouse(2,false);
     if(action==='left')mouse(0,true);
     if(action==='release')mouse(0,false);
     if(action==='cancel'){key('Digit1');mouse(2,false)}
     if(action==='third')lab.third=true;
     if(action==='first')lab.third=false;
     if(action==='reset'){lab.view(null);lab.reset();key('KeyQ')}
     if(action==='aerial'){
       const {x,y,z}=lab.walker.feet;
       lab.view([x,y+49,z-18],[x,y,z]);
     }
     lab.step(1/60,n);
     const hand=lab.third?lab.me.handAnchor('right','palm',new lab.THREE.Vector3()):null;
     const gap=hand?hand.y-lab.world.ground(hand.x,hand.z):null;
     return {...lab.spells.__quake,gap,gesture:lab.spells.cast.gesture,errors:lab.errors};
   },{n,action});
   console.log(name,state.phase,state.gesture,state.fired,state.cells,state.gap,state.errors.slice(-1));
   if(shot)await page.screenshot({path:out+name+'.jpg',quality:90});
 }
 await sample('start',8,'right');
 await sample('cancel',4,'cancel');
 await sample('ready',38,'reset');
 await sample('raise',99,'right',true);
 await sample('lower',6,'up',true);
 await sample('hit',6,'',true);
 await sample('wave',11,'',true);
 await sample('overhead',14,'aerial',true);
 await sample('end',129);
 report.land=await page.evaluate(()=>land());
 await sample('reset',50,'reset');
 report.resetLand=await page.evaluate(()=>land());
 await sample('third',4,'third');
 await sample('fist',89,'right',true);
 await sample('auto',51,'',true);
 await sample('held',154);
 await sample('up',4,'up');
 await sample('tap',32,'tap',true);
 await sample('recover',130);
 await sample('left',98,'left');
 await sample('pull',25,'release',true);
 await sample('idle',120);
 report.gameAudio=await page.evaluate(()=>lab.sound.debug().errors);
 report.gameSamples=await page.evaluate(()=>window.quakeSamples);
 assert.deepEqual(report.gameSamples.map(s=>s.offset),[.48,.48,1.34,.48,1.34,.48,1.34,.48,.094]);
 for(const cue of ['quakeBreak','quakeSlam']){
   await open(cue==='quakeSlam'?6:4);
   const {wav,...debug}=await page.evaluate(async cue=>{
     const sound=lab.sound;await sound.ready;
     await sound.advance(.2);sound.cue('quakeGrip',{});await sound.advance(1.2);
     sound.cue(cue,{charge:1});await sound.advance(cue==='quakeSlam'?4.45:2.45);
     return {errors:sound.debug().errors,samples:window.quakeSamples,...await sound.finish()};
   },cue);
   fs.writeFileSync(out+cue+'.wav',Buffer.from(wav,'base64'));
   assert(debug.peak>.01 && debug.peak<1);
   assert.deepEqual(debug.samples.map(s=>s.offset),[.48,cue==='quakeSlam'?1.34:.094]);
   for(const sample of debug.samples) assert(Math.abs(sample.duration-(sample.offset===.094?1.584:5.928))<.05);
   report[cue]=debug;
 }
 fs.writeFileSync(out+'result.json',JSON.stringify(report,null,2));
 console.log(report.land,report.resetLand,report.errors,report.gameAudio,report.quakeSlam,report.quakeBreak);
 assert(!report.errors.length&&!report.gameAudio.length&&!report.quakeSlam.errors.length&&!report.quakeBreak.errors.length);
 assert(!Object.values(report).some(r=>r.errors?.length));
 assert(report.start.ground&&report.cancel.phase==='idle'&&report.raise.charge===1&&report.lower.phase==='strike');
 assert(report.hit.fired===1&&report.end.radius===45&&report.end.next===10&&!report.wave.tilt.some(Boolean));
 assert(report.land.up&&report.land.down&&!report.land.wet&&!report.resetLand.up&&!report.resetLand.down);
 assert(Math.abs(report.auto.gap)<.14 && Math.abs(report.tap.gap)<.14);
 assert(report.auto.fired===2&&report.held.fired===2&&report.tap.fired===3&&report.tap.radius<20);
 assert(report.pull.fired===4&&report.pull.radius===80&&report.pull.tilt[0]>.8&&report.idle.phase==='idle');
}finally{await browser.close()}

