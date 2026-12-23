import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';

guard(chromium);
const dir='AI_HANDOFF/evidence/ea-blade';
fs.mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--ignore-gpu-blocklist','--use-angle=d3d11','--mute-audio']});
const report={errors:[],missing:[],checks:{}};
try {
  const p=await browser.newPage({viewport:{width:1280,height:720}});
  p.on('pageerror',e=>report.errors.push(e.message));
  p.on('response',r=>{if(r.status()>=400)report.missing.push(r.url())});
  p.on('console',m=>{if(m.type()==='error'&&!m.text().includes('Failed to load resource'))report.errors.push(m.text())});
  await p.goto('http://127.0.0.1:5551/?sandbox&first&capture&quality=balanced');
  await p.waitForFunction(()=>window.lab?.ready,null,{timeout:90000});
  report.build=await p.evaluate(()=>{
    lab.begin();
    const dom=lab.renderer.domElement;
    Object.defineProperty(document,'pointerLockElement',{get:()=>dom,configurable:true});
    window.key=code=>window.dispatchEvent(new KeyboardEvent('keydown',{code,bubbles:true}));
    window.mouse=(button,down)=>(down?dom:window).dispatchEvent(new MouseEvent(down?'mousedown':'mouseup',{button,bubbles:true}));
    lab.teleport(-4,10,-22,19.9); lab.follow.pitch=.035; key('KeyZ');lab.step(1/30,22);
    return document.querySelector('script[type=module][src*="index-"]').src;
  });
  async function sample(name,n,action='',shot=false){
    const state=await p.evaluate(({n,action,shot})=>{
      const {spells,me,staff,scene,THREE:T}=lab;
      if(action==='hold')mouse(2,true);
      if(action==='release')mouse(2,false);
      if(action==='third')lab.third=true;
      if(action==='first')lab.third=false;
      if(action==='switch')key('Digit1');
      if(action==='return')key('KeyZ');
      if(action==='reset')lab.reset();
      if(action==='stop')spells.atomicStop();
      if(action==='left'){
        // Match the original open-sky probe. The tower shot above intersects
        // the tower at close range, so high portals must angle down to hit it.
        lab.third=false;lab.teleport(0,20,0,-20);lab.follow.pitch=-.62;lab.step(1/30,10);
        mouse(0,true);
      }
      if(action==='volley')mouse(0,false);
      if(action==='side'){
        const a=me.body.position;
        lab.view([a.x-2.17,a.y+2.36,a.z+1.77],[a.x-.65,a.y+1.94,a.z-.14]);
      }
      if(action==='aim'){lab.view(null);lab.follow.pitch=-.245}
      const v=()=>new T.Vector3();
      const beam=scene.getObjectByName('EaBeam');
      const fp=staff.scene.getObjectByName('EaBlade'),tp=me.body.getObjectByName('EaBlade');
      let gap=0,tipGap=0,frames=0,beamFrames=0;
      for(let i=0;i<n;i++){
        lab.step(1/30);
        const b=me.body.visible?me.body:staff.scene,s=me.body.visible?tp:fp;
        if(s.visible){
          const palm=b.getObjectByName('RightHandRig').getObjectByName('PalmAnchor').getWorldPosition(v());
          gap=Math.max(gap,palm.distanceTo(s.getWorldPosition(v())));
          if(b.getObjectByName('AvatarStaff')?.visible||b.getObjectByName('SolarBlade').visible)throw Error('overlapping weapons');
          frames++;
        }
        if(beam.visible&&spells.cast.ea?.thrust===1&&spells.cast.ea.fade===1){
          tipGap=Math.max(tipGap,beam.position.distanceTo(tp.getObjectByName('EaTip').getWorldPosition(v())));
          beamFrames++;
        }
      }
      const sword=me.body.visible?tp:fp;
      const rotors=[1,2,3].map(i=>sword.getObjectByName('EaRotor'+i));
      const tip=fp.getObjectByName('EaTip').getWorldPosition(v()).project(staff.camera);
      const image=shot?lab.renderer.domElement.toDataURL('image/jpeg',.96):null;
      return {image,...spells.__babylon,selected:spells.keys()[spells.selected],third:lab.third,
        visible:sword.visible,beam:beam.visible,frames,beamFrames,gap,tipGap,fallen:lab.ruin.fallen,
        angles:rotors.map(o=>o.rotation.y),power:rotors.map(o=>o.material.uniforms.power.value),
        tip:[tip.x,tip.y],errors:lab.errors};
    },{n,action,shot});
    const {image,...stats}=state;
    if(image)fs.writeFileSync(dir+'/'+name+'.jpg',Buffer.from(image.split(',')[1],'base64'));
    report[name]=stats;
    console.log(name,stats.phase,stats.gap,stats.tipGap,stats.fallen);
    report.errors.push(...stats.errors);
    return stats;
  }
  const mid=await sample('drawing',14,'hold',true);
  const first=await sample('first',24,'',true);
  const next=await sample('rotating',2);
  const third=await sample('third',14,'third',true);
  await sample('side',1,'side',true);
  await sample('aim',3,'aim');
  const shot=await sample('fire',13,'release',true);
  const hit=await sample('impact',15,'',true);
  const done=await sample('end',28);
  await sample('reset',16,'reset');
  await sample('short',5,'hold');
  const cancel=await sample('cancel',3,'release');
  await sample('again',16,'hold');
  await sample('switch',4,'switch');
  const back=await sample('back',4,'return');
  await sample('hold2',12,'hold');
  const stop=await sample('stop',4,'stop');
  await sample('hold3',15,'hold');
  const clear=await sample('clear',17,'reset');
  await p.evaluate(()=>{lab.follow.pitch=-.54;mouse(0,true)});
  const tower=await sample('tower',29);
  await sample('towerVolley',1,'volley');
  await sample('clearTower',16,'reset');
  const barrage=await sample('barrage',29,'left');
  const volley=await sample('volley',1,'volley');
  await sample('restart',16,'reset');
  await sample('firstAgain',3,'first');
  await p.evaluate(()=>{lab.teleport(-4,10,-22,19.9);lab.setNight(true,true);lab.follow.pitch=-.12});
  await sample('night',37,'hold',true);
  const pullback=await sample('pullback',11,'release',true);
  const finish=await sample('finish',47);
  const checks=report.checks;
  checks.grip=Object.values(report).filter(v=>v.frames).every(v=>v.gap<.0001)&&first.frames>0&&third.frames>0;
  checks.charge=mid.power[0]>mid.power[1]&&mid.power[1]>mid.power[2]&&first.power.every(x=>x>.99);
  checks.reverseSpin=next.angles.every((a,i)=>(a-first.angles[i])*(i===1?-1:1)>0);
  checks.first=first.visible&&!first.third&&first.tip.every(x=>Math.abs(x)<1);
  checks.third=third.visible&&third.third&&third.eaCharge===1;
  checks.tip=shot.beamFrames>0&&pullback.beamFrames>0&&[shot,hit,pullback].every(s=>s.tipGap<.001);
  checks.fire=shot.beam&&hit.eaBursts===8&&hit.fallen>third.fallen;
  checks.recover=[done,finish].every(s=>s.phase==='idle'&&!s.visible&&!s.beam&&s.cooldown>0);
  checks.short=!cancel.visible&&!cancel.beam&&cancel.eaBursts===0&&cancel.cooldown===0;
  checks.switch=report.switch.selected==='fire'&&back.selected==='babylon'&&back.phase==='idle'&&!back.visible;
  checks.stop=stop.phase==='idle'&&!stop.visible;
  checks.reset=clear.phase==='idle'&&!clear.visible;
  checks.tower=tower.launched>0&&tower.impacted>0&&report.towerVolley.launched>tower.launched;
  checks.barrage=barrage.phase==='barrage'&&barrage.launched>0&&barrage.lastDir[1]>.3&&volley.launched>barrage.launched&&!volley.visible;
  checks.errors=report.errors.length===0;
  console.log(checks,report.errors,report.missing);
  assert.ok(Object.values(checks).every(Boolean));
}finally{
  fs.writeFileSync(dir+'/report.json',JSON.stringify(report,null,2));
  await browser.close();
}
