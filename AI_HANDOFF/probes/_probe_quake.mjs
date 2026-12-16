import {chromium} from 'playwright-core';
import {writeFile} from 'node:fs/promises';
const out='AI_HANDOFF/evidence/quake-wide/';
const browser=await chromium.launch({channel:'msedge',args:['--mute-audio','--use-angle=d3d11']});
const page=await browser.newPage({viewport:{width:1280,height:720}});
const errors=[];
page.on('pageerror',e=>errors.push(e.message));
page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('Failed to load resource'))errors.push(m.text().slice(-900))});
try{
 await page.goto('http://127.0.0.1:5551/?sandbox&capture&first&sound=8');
 await page.waitForFunction(()=>window.lab?.ready,null,{timeout:60000});
 await page.evaluate(async()=>{
   lab.begin();await lab.sound.ready;
   Object.defineProperty(document,'pointerLockElement',{get:()=>lab.renderer.domElement, configurable:true});
   window.key=code=>window.dispatchEvent(new KeyboardEvent('keydown',{code,bubbles:true}));
   window.press=()=>lab.renderer.domElement.dispatchEvent(new MouseEvent('mousedown',{button:0,bubbles:true}));
   window.up=()=>window.dispatchEvent(new MouseEvent('mouseup',{button:0,bubbles:true}));
   lab.step(1/60,50);key('KeyQ');
 });
 const report={errors};
 async function sample(name,frames,action){
   report[name]=await page.evaluate(async({frames,action})=>{
    if(action==='hold')press();if(action==='up')up();
    if(action==='cancel'){key('Digit1');up()}
    if(action==='third'){lab.third=true;key('KeyQ')}
    lab.step(1/60,frames);
    const {spells}=lab;
    return {key:spells.keys()[spells.selected],gesture:spells.cast.gesture,...spells.__quake}
   },{frames,action});
   await page.screenshot({path:out+name+'.png'});
 }
 await sample('idle',12);
 await page.evaluate(()=>{
   const {world,walker}=lab;
   const samples=[];
   for(let i=-60;i<=60;i++)for(let j=-60;j<=60;j++){
     const x=walker.feet.x+i,z=walker.feet.z+j;
     samples.push({i,j,x,z,y:world.ground(x,z)});
   }
   window.inspectLand=()=>{
     const quadrants=[0,0,0,0]; let raised=0,sunk=0,wet=0,lo=0,hi=0,walk=0;
     for(const {i,j,x,z,y} of samples){
       const h=world.ground(x,z), delta=h-y;
       if(y>world.water+.1&&h<world.water)wet++;
       if(Math.abs(delta)<.05)continue;
       if(delta>0)raised++;else sunk++;
       if(Math.abs(world.walk(x,z,Infinity)-y)>.05)walk++;
       quadrants[(i<0?1:0)+(j<0?2:0)]++;
       lo=Math.min(lo,delta);hi=Math.max(hi,delta);
     }
     return {quadrants,raised,sunk,wet,lo,hi,walk};
   };
 });

 await sample('grip',86,'hold');
 await sample('split',10,'up');
 await sample('crest',6);
 await sample('lift',12);
 await sample('wave',16);
 await sample('roll',22);
 await sample('after',120);
 report.land=await page.evaluate(()=>inspectLand());
 report.terrain=await page.evaluate(()=>{
   const {world,walker,camera,THREE}=lab;
   const dir=camera.getWorldDirection(new THREE.Vector3());dir.y=0;dir.normalize();
   const side=new THREE.Vector3(-dir.z,0,dir.x),feet=walker.feet.clone();
   const cross=[-39,-19,19,39].map(d=>{
     let lo=0,hi=0;
     for(let i=3;i<23;i+=.25){
       const p=feet.clone().addScaledVector(side,d).addScaledVector(dir,i);
       const h=world.dugAt(p.x,p.z);
       lo=Math.min(h,lo);hi=Math.max(h,hi);
     }
     return {d,lo,hi};
   });
   const eye=feet.clone().addScaledVector(dir,-13);eye.y+=32;
   lab.view(eye.toArray(),feet.clone().addScaledVector(dir,10).toArray());lab.step(1/60,3);
   return cross;
 });
 await page.screenshot({path:out+'aerial.png'});
 await page.evaluate(()=>{lab.view(null);lab.step(1/60,3)});
 await sample('cancelStart',18,'hold');
 await sample('cancel',5,'cancel');
 await sample('third',16,'third');
 await sample('tap',3,'hold');
 await sample('short',27,'up');
 await sample('done',110);
 await sample('full',98,'hold');
 await sample('auto',54);
 await sample('reverse',30);
 await sample('held',95);
 await sample('end',4,'up');
 report.repeated=await page.evaluate(()=>inspectLand());
 report.reset=await page.evaluate(()=>{lab.reset();lab.step(1/60,5);return inspectLand()});
 // Render one isolated take without the fast-forwarded game cues at t=0.
 report.gameAudioErrors=await page.evaluate(()=>lab.sound.debug().errors);
 report.gameErrors=await page.evaluate(()=>lab.errors);
 await page.goto('http://127.0.0.1:5551/?sandbox&capture&sound=4');
 await page.waitForFunction(()=>window.lab?.ready,null,{timeout:60000});
 const {wav,...rest}=await page.evaluate(async()=>{
   const sound=lab.sound;await sound.ready;
   await sound.advance(.2);sound.cue('quakeGrip',{});await sound.advance(1.2);
   sound.cue('quakeBreak',{charge:1});
   await sound.advance(2.25);
   return {build:document.getElementById('ver')?.textContent,audioErrors:sound.debug().errors,labErrors:lab.errors,...await sound.finish()};
 });
 Object.assign(report,rest);
 await writeFile(out+'sound.wav',Buffer.from(wav,'base64'));
 await writeFile(out+'result.json',JSON.stringify(report,null,2));
 console.log(JSON.stringify([report.land,report.reset,report.after,report.end,rest,errors.slice(0,2)]));
 if(report.gameAudioErrors.length||report.gameErrors.length||report.end.radius!==80||report.land.quadrants.some(n=>n<200)||!report.land.raised||!report.land.sunk||report.land.wet||report.repeated.wet||report.reset.raised||report.reset.sunk||report.lift.tilt[0]<.8||report.after.tilt.some(Boolean)||report.roll.tilt[1]>=0||errors.length||rest.audioErrors.length||rest.labErrors.length||report.grip.charge<.7||report.split.phase!=='pull'||!report.after.struck||report.done.fired!==2||report.full.charge!==1||report.auto.phase!=='pull'||report.held.fired!==3||report.end.lens.some(Boolean)||report.end.segments!==10||report.done.phase!=='idle'||report.cancel.phase!=='idle')process.exitCode=1;
}finally{await browser.close()}




