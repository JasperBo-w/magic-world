import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const dir='AI_HANDOFF/evidence/jce-blade';
fs.mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',args:['--enable-unsafe-webgpu','--enable-unsafe-swiftshader']});
try {
 const p=await browser.newPage({viewport:{width:800,height:450}});
 const errors=[],missing=new Set(); p.on('response',r=>{if(r.status()===404)missing.add(r.url())});
 p.on('pageerror',e=>errors.push(e.message));
 p.on('console',m=>{if(/solar sound|no sound:/.test(m.text())||(m.type()==='error'&&!m.text().includes('404 (Not Found)')))errors.push(m.text())});
 await p.goto('http://127.0.0.1:5551/?sandbox');
 await p.waitForFunction(()=>window.lab?.ready,null,{timeout:90000});
 await p.evaluate(()=>{lab.begin();lab.renderer.setAnimationLoop(null);lab.step(1/60,35)});
 const reports=[];
 for(const third of [false,true]){
   await p.keyboard.press('j');
   await p.evaluate(t=>{lab.third=t;lab.step(1/60,40);lab.spells.press();lab.step(1/60,8)},third);
   await p.keyboard.press('1');
   assert.ok(await p.evaluate(()=>{lab.spells.release();lab.step(1/60,3);return !lab.spells.cast.blade&&lab.spells.__jce.phase==='idle'&&!lab.me.body.getObjectByName('SolarBlade').visible&&!lab.staff.scene.getObjectByName('SolarBlade').visible}));
   await p.keyboard.press('j');
   for(const mode of ['quick','full']){
     const r=await p.evaluate(({third,mode})=>{
       const {spells,THREE:T}=lab, quick=mode==='quick';
       lab.step(1/60,45);
       spells.press();
       const images={}, phases=new Set(),v=()=>new T.Vector3();
       let gap=0,leftGap=0,click=false,swing=0,frames=0;
       for(let i=0;i<(quick?85:342);i++){
         if(i===(quick?5:third?76:40))spells.release();
         lab.step(1/60);
         const {phase,phaseT,sheathClicked}=spells.__jce,m=spells.cast.blade;
         phases.add(phase);
         const b=lab.me.body.visible?lab.me.body:lab.staff.scene;
         const s=b.getObjectByName('SolarBlade'),a=b.getObjectByName('SolarSheath');
         if(!s?.visible||!a?.visible||!m?.ice||b.getObjectByName('AvatarStaff')?.visible)throw Error('visibility '+phase+' '+i);
         const palm=name=>b.getObjectByName(name+'HandRig').getObjectByName('PalmAnchor').getWorldPosition(v());
         gap=Math.max(gap,palm('Right').distanceTo(s.getWorldPosition(v())));
         leftGap=Math.max(leftGap,palm('Left').distanceTo(a.localToWorld(v().set(0,.29,0))));
         swing=Math.max(swing,m.swing);
         if(phase==='pause'&&sheathClicked&&m.reach===0)click=true;
         frames++;
         const key=phase==='quick'&&phaseT===.25?'cut':phase==='gather'&&phaseT===.5?'ready':phase==='pause'&&phaseT===.25?'return':phase==='slash'&&phaseT===.33?'slash':phase==='idle'&&i===80?'idle':null;
         if(key)images[key]=lab.renderer.domElement.toDataURL('image/jpeg',.92);
       }
       return {gap,leftGap,swing,click,frames,phases:[...phases],images,end:spells.__jce.phase};
     },{third,mode});
     const {images,...stats}=r;
     console.log(third,mode,stats,errors.slice(0,2));reports.push({third,mode,...stats});
     for(const [key,url] of Object.entries(images))fs.writeFileSync(dir+'/'+(third?'tp':'fp')+'-'+key+'.jpg',Buffer.from(url.split(',')[1],'base64'));
     assert.ok(r.gap<.001&&r.leftGap<.001&&r.swing>.99&&r.end==='idle');
     assert.ok(mode==='quick'?r.phases.includes('quick'):r.click&&r.phases.includes('shatter'));
   }
 }
 assert.deepEqual(errors,[]);
 fs.writeFileSync(dir+'/report.json',JSON.stringify(reports,null,2));
}finally{await browser.close()}
