import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const dir='AI_HANDOFF/evidence/solar';
fs.mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',args:['--enable-unsafe-webgpu','--enable-unsafe-swiftshader']});
try {
 const p=await browser.newPage({viewport:{width:800,height:450}});
 const errors=[],missing=new Set(); p.on('response',r=>{if(r.status()===404)missing.add(r.url())});
 p.on('pageerror',e=>errors.push(e.message));
 p.on('console',m=>{if(/solar sound|no sound:/.test(m.text())||(m.type()==='error'&&!m.text().includes('404 (Not Found)')))errors.push(m.text())});
 await p.goto('http://127.0.0.1:5551/?sandbox');
 await p.waitForFunction(()=>window.lab?.ready,null,{timeout:90000});
 const frames=[],stats=[];
 await p.evaluate(()=>{lab.begin();lab.renderer.setAnimationLoop(null);lab.step(1/60,30)});
 await p.keyboard.press(',');
 for(const third of [false,true]){
   await p.evaluate(t=>{lab.third=t;lab.step(1/60,36);lab.spells.press()},third);
   const shots=[];
   const info=await p.evaluate(()=>{
     const b=lab.third?lab.me.body:lab.staff.scene,h=b.getObjectByName('RightHandRig'),s=b.getObjectByName('SolarBlade');
     const T=lab.THREE, q=()=>new T.Quaternion(), angle=[0,0], images=[];
     let before=[q(),q()];
     for(let i=0;i<342;i++){
       if(i===90)lab.spells.release();
       lab.step(1/60);
       for(const [j,o] of [h,s].entries()){
         const v=o.getWorldQuaternion(q());
         if(i>0)angle[j]=Math.max(angle[j],before[j].angleTo(v)*180/Math.PI);
         before[j]=v;
       }
       if(i%2===0)images.push(lab.renderer.domElement.toDataURL('image/jpeg',.84));
     }
     return {images,angle,phase:lab.spells.__solar.phase}
   });
   console.log(third,info.angle,info.phase,info.images[20].length);
   assert.equal(info.phase,'idle');assert.ok(info.images.every(s=>s.length>10000));
   frames.push(info.images);stats.push(info.angle);
 }
 assert.deepEqual(errors,[]);
 fs.writeFileSync(dir+'/rotation60.json',JSON.stringify(stats));
 fs.writeFileSync(dir+'/review.html',`<!doctype html><meta charset=utf-8><title>日轮断界 · 动作回放</title>
 <style>body{color:#f5e9d6;background:#121116;font:16px system-ui;margin:4vw}main{max-width:1400px;margin:auto}section{display:flex;gap:1%}figure{width:49%;margin:0}img{width:100%}input{width:100%;accent-color:orange}button,select{padding:8px 16px;margin:12px;color:inherit;background:#282330;border:1px solid #8e7857;border-radius:7px}</style>
 <main><h2>日轮断界 · 动作回放</h2><section><figure><img id=a>第一人称</figure><figure><img id=b>第三人称</figure></section>
 <input type=range min=0 max=170 value=0 id=r><button id=play>暂停</button><select id=speed><option value=".25">0.25 倍</option><option value=".5" selected>0.5 倍</option><option value="1">正常速度</option></select><span id=stamp></span>
 <script>const frames=${JSON.stringify(frames)};let t=0,last=0,on=true,n=-1;
 function show(){let i=Math.floor(t);if(i===n)return;n=i;r.value=i;a.src=frames[0][i];b.src=frames[1][i];stamp.textContent=(i/30).toFixed(2)+' 秒'}
 function tick(now){if(on&&last)t=(t+Math.min(70,now-last)*.03*speed.value)%171;last=now;show();requestAnimationFrame(tick)}
 function toggle(v){on=v;play.textContent=v?'暂停':'播放'}
 play.onclick=()=>toggle(!on);r.oninput=()=>{toggle(false);t=+r.value;show()};requestAnimationFrame(tick)</script></main>`);
 await p.goto(new URL('../AI_HANDOFF/evidence/solar/review.html',import.meta.url).href);
 await p.waitForFunction(()=>document.querySelector('img')?.naturalWidth===800);
 await p.locator('#r').evaluate(el=>{el.value=10;el.dispatchEvent(new Event('input'))});
 await p.waitForTimeout(240);
 await p.screenshot({path:dir+'/review.jpg'});
}finally{await browser.close()}
