import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

const dir = 'AI_HANDOFF/evidence/market-cargo/';
mkdirSync(dir, { recursive:true });
guard(chromium);
const browser = await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio','--ignore-gpu-blocklist','--use-angle=d3d11']});
const report = {errors:[]};
try {
  const page = await browser.newPage({viewport:{width:1280,height:720}});
  page.on('pageerror',e=>report.errors.push(e.message));
  page.on('console',m=>{
    if (/shader error|GL_INVALID|no buildings|WebGLProgram|VALIDATION_ERROR/i.test(m.text())) {
      console.log(m.text().slice(0,1600)); report.errors.push(m.text().slice(0,1600));
    }
  });
  await page.goto('http://127.0.0.1:5551/?sandbox&first&capture');
  await page.waitForFunction(()=>window.lab?.ready,null,{timeout:120000});
  report.start = await page.evaluate(()=>{
    lab.begin();
    lab.step(1/60,6);
    const stop=lab.tourTown();
    const batch=lab.scene.getObjectByName('Market displays');
    if (!lab.ruin || !batch) throw Error('market not loaded '+lab.errors);
    const s=lab.ruin.structure;
    const links=batch.userData.displays.map(({kind,id})=>[kind,s.welds.filter(w=>w.a===id || w.b===id).length]);
    const loose=batch.userData.displays.filter(({id})=>s.pieces[id].manual).map(({id})=>s.pieces[id]);
    const overlap=[];
    for(const p of loose) for(const other of s.pieces){
      if(other===p || other.group!=='tavern' || other.role==='ground') continue;
      const depth=Math.min(...p.size.map((v,i)=>(v+other.size[i])/2-Math.abs(p.pos[i]-other.pos[i])));
      if(depth>1e-5) overlap.push([p.role,other.role,depth]);
    }
    return {build:document.querySelector('script[type=module][src*="index-"]').src,stop,links,
      loose:loose.length,overlap,ground:lab.ground(-34,46),
      broken:lab.ruin.broken,triangles:batch.geometry.index.count/3,smoke:lab.scene.getObjectByName('Tavern smoke').visible};
  });
  console.log(report.start);
  const shot=async(name,eye,target)=>{
    await page.evaluate(([eye,target])=>{
      if(eye) lab.view(eye,target);
      lab.step(1/60,4);
    },[eye,target]);
    await page.screenshot({path:dir+name+'.jpg',quality:93});
  };
  await shot('arrival');
  await shot('stalls',[-24,4,49],[-23.5,2.8,44]);
  await shot('bread',[-22.62,3.53,47.2],[-22.05,2.91,44.8]);
  await shot('inn',[-24,4,39],[-31,5.2,45]);
  await shot('porch',[-29,4.3,55],[-34,4.5,48.5]);
  await shot('door',[-33.5,3.5,52.1],[-33.4,3.6,48.5]);
  const floor=report.start.ground;
  await shot('casks',[-34.83,floor+1.12,51.06],[-36.24,floor+.44,49.23]);
  await shot('boxes',[-33.1,floor+1.13,51.17],[-31.46,floor+.49,49.24]);
  await shot('cargo',[-30.3,floor+1.45,53.4],[-33.4,floor+1.03,49]);
  await shot('wagon',[-19.4,4.25,55.4],[-23.6,3.38,50.92]);
  await shot('flowers',[-31.1,4,40.9],[-32.2,4,43.6]);
  await shot('lane',[-29,4,37],[-34,4.6,43.6]);
  await shot('sign',[-27,5.5,41],[-29.22,5.22,44.8]);
  await shot('chimney',[-20,8.5,34],[-32,9.6,45]);
  await shot('square',[-12,5,53],[-12,2.4,45]);
  await shot('pottery',[-9,3.9,54],[-7.6,3,50.5]);
  await page.evaluate(()=>lab.setNight(true,true));
  await shot('night',[-25,3.9,49.6],[-23.6,3.1,44]);
  await shot('inn-night',[-24,4.5,39],[-31,5.2,45]);
  await shot('porch-night',[-32,3.7,54.6],[-33.9,4.2,48.5]);
  await shot('wagon-night',[-26.5,3.65,54.4],[-23,3.32,50.92]);
  report.walks = await page.evaluate(()=>{
    lab.setNight(false,true);
    lab.view(null);
    const paths=[[[-18,36],[-20,40],[-20,47.4],[-28,47.4]], [[-28,47.4],[-28,51.7],[-31,52],[-33.4,51],[-33.4,49.4]], [[-19.5,48],[-15,48]], [[-28,42],[-33,42],[-38,42]]];
    const {walker}=lab;
    return paths.map(path=>{
      walker.place(...path[0],0);
      for(const [x,z] of path.slice(1)){
        const f=walker.feet;
        for(let i=0;Math.hypot(x-f.x,z-f.z)>.23;i++){
          if(i>300) return {blocked:[f.x,f.z],towards:[x,z]};
          walker.yaw=Math.atan2(x-f.x,z-f.z);
          walker.update(1/30,{look:{x:0,y:0},move:{x:0,y:1},sprint:true});
        }
      }
      return {path,ok:true};
    });
  });
  console.log(report.walks);
  const state=()=>page.evaluate(()=>{
    const b=lab.scene.getObjectByName('Market displays'),m=new lab.THREE.Matrix4(),w=new lab.THREE.Matrix4();
    const disp={},drift=[];
    for(const {instance,id,k,kind} of b.userData.displays){
      b.getMatrixAt(instance,m);lab.ruin.mesh.getMatrixAt(k,w);
      const [x,y,z]=lab.ruin.structure.pieces[id].pos;
      const v=new lab.THREE.Vector3().setFromMatrixPosition(m);
      disp[/Flowers$|Box$|cask$/i.test(kind) ? kind+id : kind]=+v.distanceTo(new lab.THREE.Vector3(x,z,-y)).toFixed(4);
      const yUp = new lab.THREE.Matrix4().makeRotationX(Math.PI/2);
      const piece = new lab.THREE.Matrix4().extractRotation(w).multiply(yUp).copyPosition(w);
      drift.push(...m.elements.map((c,i)=>Math.abs(c-piece.elements[i])));
    }
    return {disp,drift:Math.max(...drift),smoke:lab.scene.getObjectByName('Tavern smoke').visible,broken:lab.ruin.broken,errors:[...lab.errors]};
  });
  report.before=await state();
  await page.evaluate(async()=>{
    const {ruin,ground,THREE}=lab;
    lab.view([-17,8,57],[-23,3.4,46]);
    for(const [x,z,h,r] of [[-23.5,44.8,1.2,6],[-29.3,44.8,4,5],[-30,46,10,4],[-12,48,1,8],[-34,48.5,3,6],[-34,43.5,3,6],[-23,51,1,4]])
      ruin.blast(new THREE.Vector3(x,ground(x,z)+h,z),r,5);
    for(let i=0;i<20;i++){
      lab.step(1/30,2);
      await ruin.world.device.queue.onSubmittedWorkDone();
    }
  });
  report.blast=await state();
  await shot('blast',[-17,8,57],[-23,3.4,46]);
  await shot('porch-blast',[-29,4.3,55],[-34,4.5,48.5]);
  report.resetTrace=await page.evaluate(async()=>{
    const {ruin:r}=lab, trace=[];
    const mark=stage=>trace.push({stage,broken:r.broken,missing:r.structure.joints.filter(j=>!j).length});
    lab.reset();
    mark('reset');
    lab.step(1/60,8);
    mark('submitted');
    await r.world.device.queue.onSubmittedWorkDone();
    await r.world.read();
    mark('readback');
    await r.world.readJoints();
    mark('full');
    return trace;
  });
  console.log(report.resetTrace);
  await shot('reset',[-24,4,49],[-23.5,2.8,44]);
  await shot('porch-reset',[-29,4.3,55],[-34,4.5,48.5]);
  report.reset=await state();
  console.log(report.before,report.blast,report.reset);
  assert.equal(report.start.links.length,35);
  assert.equal(report.start.loose,5);
  assert.deepEqual(report.start.overlap,[]);
  const cargo=Object.keys(report.blast.disp).filter(k=>/Box\d+$|cask\d+$/i.test(k));
  assert.equal(cargo.length,9);
  for(const kind of cargo) assert.ok(report.blast.disp[kind]>.2,kind);
  const planters=Object.keys(report.blast.disp).filter(k=>k.includes('Flowers'));
  assert.equal(planters.length,8);
  for(const kind of [...planters,'porch','oakDoor']) assert.ok(report.blast.disp[kind]>.2,kind);
  for(const [kind,w] of report.start.links)
    assert.ok(['cask','tapCask','innBox'].includes(kind) ? w===0 : w>0,kind);
  assert.equal(report.start.broken,0);
  assert.ok(report.start.smoke && report.reset.smoke && !report.blast.smoke);
  assert.ok(report.blast.broken>0 && report.blast.disp.tankard>.2 && report.blast.disp.apples>.2);
  assert.ok(report.walks.every(w=>w.ok));
  assert.ok(report.resetTrace.every(t=>t.broken===0 && t.missing===0));
  assert.equal(report.reset.broken,0);
  assert.ok(Math.max(...Object.values(report.reset.disp))<.01);
  for(const s of [report.before,report.blast,report.reset]){
    assert.deepEqual(s.errors,[]);assert.ok(s.drift<.001);
  }
  assert.deepEqual(report.errors,[]);
  report.passed=true;
} finally {
  writeFileSync(dir+'report.json',JSON.stringify(report,null,2));
  await browser.close();
}
