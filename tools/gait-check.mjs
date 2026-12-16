import {chromium} from 'playwright-core';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const dir='AI_HANDOFF/evidence/gait';
fs.mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',args:['--enable-unsafe-webgpu','--enable-unsafe-swiftshader']});
try{
 const p=await browser.newPage({viewport:{width:900,height:600}});
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.goto('http://127.0.0.1:5551/?sandbox');
 await p.waitForFunction(()=>window.lab?.ready,null,{timeout:90000});
 await p.evaluate(()=>{lab.begin();lab.renderer.setAnimationLoop(null);lab.third=true;lab.step(1/60,40)});
 await p.keyboard.down('w');
 for(let i=0;i<4;i++){
  await p.evaluate(n=>lab.step(1/60,n),i?8:45);
  await p.screenshot({path:dir+'/walk'+i+'.jpg'});
 }
 await p.keyboard.up('w');
 const results=await p.evaluate(()=>{
  const {me,THREE:T}=lab,root=me.body,v=new T.Vector3(),out={};
  const feet=['FootL','FootR'].map(n=>root.getObjectByName("Part"+n).parent);
  for(const [name,vx,vz] of [['forward',0,-4.2],['back',0,4.2],['right',4.2,0],['left',-4.2,0],['run',0,-6.6],['stop',0,0]]){
   const samples=[];
   for(let i=0;i<150;i++){
    me.drive({x:0,y:0,z:0,yaw:Math.PI,vx,vz,grounded:true});
    me.update(1/60,lab.camera);
    if(i<90)continue;
    const [l,r]=feet.map(f=>root.worldToLocal(f.getWorldPosition(v)).clone());
    samples.push([Math.min(l.y,r.y),Math.max(l.y,r.y),r.x-l.x,l.z-r.z,l.x+r.x,feet[0].parent.rotation.x]);
   }
   out[name]=samples[0].map((_,j)=>[Math.min(...samples.map(a=>a[j])),Math.max(...samples.map(a=>a[j]))].map(x=>+x.toFixed(4)));
  }
  return out;
 });
 console.log(JSON.stringify(results),errors);
 fs.writeFileSync(dir+'/results.json',JSON.stringify(results,null,2));
 assert.deepEqual(errors,[]);
 for(const [name,[ground,high,gap,z,x,knee]] of Object.entries(results)){
  assert.ok(ground[0]>.11&&ground[1]<.19&&gap[0]>.15&&knee[1]<=.001,name);
  if(name==='stop')assert.ok(high[1]<.165&&knee[0]===0);
  else assert.ok(high[1]>.22&&(['right','left'].includes(name)?gap[1]>.56&&gap[0]>.19&&gap[1]<.75:z[1]>.45),name);
 }
}finally{await browser.close()}

