import {chromium} from 'playwright-core';
import {existsSync} from 'node:fs';
const b=await chromium.launch({channel:existsSync(chromium.executablePath())?'chromium':'msedge',args:['--mute-audio','--ignore-gpu-blocklist','--use-angle=d3d11']});
try {
 const p=await b.newPage({viewport:{width:1100,height:690}});
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.on('console',m=>{if(m.text().includes('Vesper 加载失败')||m.text().includes('Shader Error'))errors.push(m.text())});
 await p.goto('http://127.0.0.1:5551/?sandbox&first&capture');
 await p.waitForFunction(()=>window.lab?.ready&&lab.staff.scene.getObjectByName('Vesper')&&lab.me.body.getObjectByName('Vesper'),null,{timeout:60000});
 await p.evaluate(()=>lab.begin());
 for(const third of [false,true]){
 const result=await p.evaluate(third=>{
  lab.third=third;lab.step(1/60,20);
  const m=(third?lab.me.body:lab.staff.scene).getObjectByName('Vesper');
  const crystal=m.getObjectByName('Prism'), v=new lab.THREE.Vector3();
  const rot=crystal.rotation.y;
  lab.step(1/60,5);
  const actual=crystal.getWorldPosition(v);
  const target=third?lab.me.held.heart(v.clone()):lab.staff.tip(lab.camera,v.clone());
  if(!third){const k=Math.tan(lab.camera.fov*Math.PI/360)/Math.tan(lab.staff.camera.fov*Math.PI/360);actual.x*=k;actual.y*=k;actual.applyQuaternion(lab.camera.quaternion).add(lab.camera.position)}
  return {third:lab.third,visible:m.parent.visible,motion:rot!==crystal.rotation.y,offset:actual.distanceTo(target),parts:m.children.length,grip:m.position.y};
 },third);
 console.log(result);
 await p.screenshot({path:'AI_HANDOFF/evidence/Vesper/'+(third?'third':'first')+'.png'});
 if(!result.visible||!result.motion||result.offset>.0001||result.third!==third||result.parts<10)throw Error('model mismatch');
 }
 if(errors.length)throw Error(errors.join(' '));
}finally{await b.close()}

