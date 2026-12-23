import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';

guard(chromium);
const before = process.argv.includes('--before');
const out = 'AI_HANDOFF/evidence/wind/' + (before ? 'before/' : '');
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel:'msedge', args:['--mute-audio','--ignore-gpu-blocklist','--use-angle=d3d11'] });
const report = { errors: [] };
try {
  const page = await browser.newPage({viewport:{width:1024,height:576}});
  page.on('pageerror', e => report.errors.push(e.message));
  page.on('console', m => {
    if (m.type()==='error' && !m.text().includes('Failed to load resource')) report.errors.push(m.text());
  });
  await page.goto('http://127.0.0.1:5551/?sandbox&capture&first');
  await page.waitForFunction(()=>window.lab?.ready,null,{timeout:90000});
  report.build = await page.evaluate(()=>{
    lab.begin();
    const dom=lab.renderer.domElement;
    Object.defineProperty(document,'pointerLockElement',{get:()=>dom,configurable:true});
    window.key = n=>window.dispatchEvent(new KeyboardEvent('keydown',{code:'Digit'+n,bubbles:true}));
    window.mouse = down=>dom.dispatchEvent(new MouseEvent(down?'mousedown':'mouseup',{button:0,bubbles:true}));
    lab.step(1/30,25);
    return document.querySelector('script[type=module][src*="index-"]').src;
  });
  async function sample(name,n,action,shot=true){
    const s = report[name] = await page.evaluate(({n,action})=>{
      if (typeof action==='boolean') mouse(action);
      if (typeof action==='number') key(action);
      lab.step(1/30,n);
      const {spells,scene,air}=lab, root=scene.getObjectByName('ElementCasts');
      const positions=root.children.filter(m=>root.visible&&m.visible&&m.geometry.index).map(m=>{
        const g=m.geometry;
        const last=g.index.array[g.drawRange.count-1]+1;
        const xyz=g.attributes.position.array.subarray(0,3*(last+1));
        return xyz.every(Number.isFinite);
      });
      const wind=root.getObjectByName('WindFront');
      return {key:spells.cast.key,charge:spells.cast.charge,busy:spells.busy,visible:root.visible,
        triangles:wind?.visible ? wind.geometry.drawRange.count/3 : 0,
        finite:positions.every(Boolean),gust:air.uniforms.uGust.value.toArray(),errors:lab.errors};
    },{n,action});
    if(shot) await page.screenshot({path:out+name+'.jpg', quality:93});
    console.log(name,s.busy,s.charge,s.visible);
    report.errors.push(...s.errors);
    assert.ok(s.finite);
    return s;
  }
  for(const view of ['first','third']){
    await page.evaluate(view=>{
      lab.spells.reset();lab.third=view==='third';
      lab.teleport(2,4,-22,19.9); lab.follow.pitch=lab.third?.23:.125;
    },view);
    assert.equal((await sample(view+'Ready',22,3,false)).key,'wind');
    assert.equal((await sample(view+'Charge',45,true)).charge,1);
    assert.equal((await sample(view+'Push',2,false)).busy,1);
    await sample(view+'Open',4);
    const wave=await sample(view+'Roll',10);
    assert.ok(wave.visible && wave.gust[3]>0);
    if(!before)assert.ok(wave.triangles>0 && report[view+'Charge'].triangles>0);
    await sample(view+'Far',18);
    const end=await sample(view+'End',28,undefined,false);
    assert.ok(!end.visible&&!end.busy&&!end.gust[3]);
  }
  await sample('start',9,true,false);
  const cancel=await sample('cancel',2,1,false);
  assert.ok(!cancel.busy&&!cancel.visible);
  await sample('back',3,3,false);
  await sample('tap',3,true,false);
  const short=await sample('short',13,false);
  assert.ok(short.gust[2]<report.firstRoll.gust[2]&&short.busy===1);
  assert.equal((await sample('switch',2,1,false)).busy,1);
  assert.equal((await sample('expired',20,3,false)).busy,0);
  for(let i=0;i<3;i++){
    await sample('press'+i,2,true,false);
    assert.equal((await sample('release'+i,i===2?4:10,false,i===2)).busy,i+1);
  }
  await page.evaluate(()=>lab.spells.reset());
  const reset=await sample('reset',2,undefined,false);
  assert.ok(!reset.visible&&!reset.busy&&!reset.gust[3]);
  if(!before){
    await page.evaluate(()=>{ lab.step(1/30,15); mouse(true); mouse(false); });
    assert.equal((await sample('fastTap',2,undefined,false)).busy,1);
    await page.evaluate(()=>{
      lab.spells.reset(); lab.setNight(true,false);
      lab.teleport(0,0,16,-8); lab.follow.pitch=.16;
    });
    await sample('nightReady',22,3,false);
    await sample('nightHold',42,true,false);
    const night=await sample('night',17,false);
    assert.ok(night.visible && night.triangles>0);
  }
  assert.deepEqual(report.errors,[]);
}finally{
  writeFileSync(out+'result.json',JSON.stringify(report,null,2));
  await browser.close();
}

