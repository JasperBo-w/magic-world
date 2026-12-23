import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';

guard(chromium);
const before = process.argv.includes('--before');
const out = 'AI_HANDOFF/evidence/susanoo-remake/' + (before ? 'before/' : '');
mkdirSync(out, { recursive:true });
const browser = await chromium.launch({channel:'msedge', headless:true, args:['--mute-audio','--ignore-gpu-blocklist','--use-angle=d3d11']});
const report = { errors:[], resources:[] };
try {
  const page = await browser.newPage({viewport:{width:1152,height:648}});
  page.on('pageerror', e=>report.errors.push(e.message));
  page.on('console', m=>{ if (m.type()==='error' && !m.text().includes('Failed to load resource')) report.errors.push(m.text()); });
  page.on('response', r=>{ if(r.status()>=400)report.resources.push(r.url()); });
  await page.goto('http://127.0.0.1:5551/?sandbox&capture&first&quality=balanced');
  await page.waitForFunction(()=>window.lab?.ready,null,{timeout:90000});
  report.build = await page.evaluate(()=>{
    lab.begin();
    const dom=lab.renderer.domElement;
    Object.defineProperty(document,'pointerLockElement',{get:()=>dom,configurable:true});
    window.key=code=>window.dispatchEvent(new KeyboardEvent('keydown',{code,bubbles:true}));
    window.mouse=(button,down)=>(down?dom:window).dispatchEvent(new MouseEvent(down?'mousedown':'mouseup',{button,bubbles:true}));
    window.framesAt=n=>lab.step(1/30,n);
    window.stage=(night,x=2,z=4)=>{
      lab.view(null); lab.reset(); lab.setNight(night,true);
      lab.teleport(x,z,-22,19.9); lab.follow.pitch=.132; key('KeyU'); framesAt(24);
    };
    stage(false);
    return document.querySelector('script[type=module][src*="index-"]').src;
  });
  async function sample(name,n,action='',shot=true) {
    const state=await page.evaluate(({n,action})=>{
      if (action==='left'||action==='tap') mouse(0,true);
      if (action==='tap') mouse(0,false);
      if (action==='up') mouse(0,false);
      if (action==='draw') mouse(2,true);
      if (action==='loose') mouse(2,false);
      if (action==='switch') key('Digit1');
      if (action==='reset') lab.spells.reset();
      if (action==='fly') lab.setFlight(true);
      framesAt(n);
      const root=lab.scene.getObjectByName('AstralGuard');
      let draws=0, finite=true;
      root?.traverseVisible(m=>{
        if(m.isMesh){draws++; finite&&=m.matrixWorld.elements.every(Number.isFinite)&&m.geometry.attributes.position.array.every(Number.isFinite);}
      });
      return {...lab.spells.__susanoo,key:lab.spells.keys()[lab.spells.selected],third:lab.third,flying:lab.flying,
        lift:lab.spells.susanooSeat?lab.spells.susanooSeat.y-lab.walker.feet.y:0,
        fallen:lab.ruin.fallen,draws,finite,fov:lab.camera.fov,errors:lab.errors};
    }, {n,action});
    report[name]=state;
    console.log(name,state.phase,state.slashCount,state.indraCharge,state.indraBoomT,state.fallen,state.draws);
    if(shot)await page.screenshot({path:out+name+'.jpg',quality:94});
    assert.ok(state.finite);
    report.errors.push(...state.errors);
    return state;
  }
  await sample('rise',8,'left');
  await sample('skeleton',12,'up');
  await sample('armor',11);
  await sample('unfold',16);
  const active=await sample('ready',23);
  await page.evaluate(()=>{
    const {feet:f,yaw:y}=lab.walker;
    const d=lab.spells.susanooSeat?1.7:1;
    lab.view([f.x+(Math.sin(y)*19-Math.cos(y)*2)*d,f.y+14.2*d,f.z+(Math.cos(y)*19+Math.sin(y)*2)*d],[f.x,f.y+8.1*d,f.z]);
  });
  await sample('portrait',10);
  await page.evaluate(()=>lab.view(null));
  await sample('settle',12,'',false);
  await sample('sweep',7,'left');
  await sample('reverse',14);
  await sample('cleave',15);
  const cuts=await sample('aftermath',12,'up');
  await page.evaluate(()=>{key('Digit1');lab.third=true;stage(true,4,2);});
  await sample('nightRise',8, before?'left':'tap',false);
  const night=await sample('night',62,'up');
  await sample('short',4,'draw',false);
  const cancel=await sample('cancel',6,'loose',false);
  await sample('drawing',15,'draw');
  const full=await sample('charged',20);
  const land=()=>page.evaluate(()=>{
    const h=[];
    for(let x=-40;x<0;x+=2)for(let z=0;z<40;z+=2)h.push(lab.ground(x,z));
    return h;
  });
  const ground=await land();
  const shot=await sample('loose',2,'loose');
  await sample('storm',7);
  const boom=await sample('burst',10);
  const end=await sample('clear',43,'',false);
  const changed=await land();
  report.terrainSamplesLowered=changed.filter((h,i)=>h<ground[i]-.1).length;
  if(!before)report.hitError=Math.hypot(...full.target.map((h,i)=>h-boom.impact[i]));
  await sample('redraw',14,'draw',false);
  const off=await sample('switch',4,'switch',false);
  await page.evaluate(()=>{mouse(2,false);stage(false);});
  await sample('retake',4,'left',false);
  await sample('second',66,'up',false);
  const air=await sample('flight',14,'fly');
  await page.evaluate(()=>{
    const {feet:f,yaw:y}=lab.walker;
    f.y+=16;framesAt(14);
    lab.view([f.x+Math.sin(y)*36-Math.cos(y)*10,f.y+11.3,f.z+Math.cos(y)*36+Math.sin(y)*10],[f.x,f.y+12.5,f.z]);
  });
  await sample('flyingFront',12);
  await page.evaluate(()=>lab.view(null));
  await sample('recharge',10,'draw',false);
  const reset=await sample('reset',5,'reset',false);
  await page.evaluate(()=>{mouse(2,false);lab.setFlight(false);lab.reset();framesAt(5);});
  const restored=await land();
  report.terrainRestored=restored.every((h,i)=>Math.abs(h-ground[i])<.01);
  report.checks={
    forms: report.rise.form==='ribs'&&report.skeleton.form==='skeleton'&&report.armor.form==='armor'&&active.form==='complete'&&active.lift>15,
    first: active.phase==='active'&&!active.third&&active.key==='susanoo',
    third: night.phase==='active'&&night.third,
    combo: cuts.slashCount-active.slashCount===3 && cuts.waveCount-active.waveCount===3 && cuts.fallen>active.fallen,
    cancel: cancel.phase==='active'&&cancel.indraFiredCount===night.indraFiredCount,
    full: full.indraCharge===1 && shot.indraFiredCount===full.indraFiredCount+1,
    impact: boom.indraBoomT>=0 && end.fallen>full.fallen && end.indraBoomT===-1 && !end.indraFlying,
    aim:report.hitError<.35,
    terrain:report.terrainSamplesLowered>0 && report.terrainRestored,
    flight:air.flying&&air.phase==='active',
    switch: off.phase==='idle'&&off.draws===0&&off.camK===0&&off.key==='fire',
    reset: reset.phase==='idle'&&reset.draws===0&&reset.camK===0,
    clean: report.errors.length===0,
  };
  console.log(report.checks,report.errors.slice(0,3));
  if(!before)assert.ok(Object.values(report.checks).every(Boolean));
} finally {
  writeFileSync(out+'result.json',JSON.stringify(report,null,2));
  await browser.close();
}
