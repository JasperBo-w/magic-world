import {chromium} from 'playwright-core';
import {guard} from './no-pointer-lock.mjs';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import assert from 'node:assert/strict';
guard(chromium);
const stage=process.argv.includes('--stage');
const dist=stage?'node_modules/.cache/plains-preview':'dist-plains';
const hash=readFileSync(dist+'/index.html','utf8').match(/index-([\w-]+)\.js/)[1];
const site='http://127.0.0.1:'+(stage?15553:5553)+'/';
const dir='AI_HANDOFF/evidence/plains-01/'+hash+'/climb/';
const report={hash,site,errors:[],walk:{},views:{}};
mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio','--ignore-gpu-blocklist','--use-angle=d3d11']});
let server;
try{
  if(stage){
    server=spawn(process.execPath,['tools/serve.mjs',dist,'15553'],{windowsHide:true});
    await Promise.race([once(server.stdout,'data'),once(server,'exit').then(()=>{throw Error('Staging port unavailable')})]);
  }
  const page=await browser.newPage({viewport:{width:1440,height:810}});
  page.on('pageerror',e=>{report.errors.push(e.message);console.error(e.message)});
  page.on('console',m=>{if(m.type()==='error'||/GL_(INVALID|OUT_OF_MEMORY)|NaN/.test(m.text()))report.errors.push(m.text())});
  page.on('response',r=>{if(r.status()>=400)report.errors.push(r.url())});
  await page.addInitScript(()=>{
    const raf=requestAnimationFrame.bind(window);
    window.requestAnimationFrame=fn=>window.plains?.ready?(window.advance=fn):raf(fn);
    window.run=(steps=1)=>{
      const {walker:w,climb:c,camera,avatar,third}=window.plains;
      const old=w.feet.clone();
      for(let i=0;i<steps;i++){
        old.copy(w.feet);
        window.advance(window.clock=(window.clock??performance.now()+500)+50);
        const trip=window.trip;
        if(!trip)continue;
        const f=w.feet,p=c.nearest(f.x,-f.z);
        trip.frames++;trip.length+=f.distanceTo(old);
        trip.step=Math.max(trip.step,Math.abs(f.y-old.y));
        trip.jump=Math.max(trip.jump,f.distanceTo(old));
        trip.ground=Math.max(trip.ground,Math.abs(f.y-w.world.ground(f.x,f.z)));
        if(p)trip.width=Math.max(trip.width,p.r);
        if(third){trip.third++;if(!avatar.body.visible)trip.hidden++}
        if(!Number.isFinite(camera.position.length()+camera.quaternion.length()+f.length()))trip.nan++;
      }
    };
  });
  const press=k=>page.keyboard.press(k);
  const run=n=>page.evaluate(n=>window.run(n),n);
  const shot=async name=>{
    const view=await page.evaluate(()=>{
      const {walker:w,climb:c,renderer,camera,third,guided,avatar,scene}=window.plains;
      const mill=scene.getObjectByName('Windmill').getWorldPosition(w.feet.clone()).project(camera);
      const yard=w.feet.clone().set(-29,3.2,-294).project(camera);
      return {at:c.progress,feet:w.feet.toArray(),eye:camera.position.toArray(),visible:avatar.body.visible,third,guided,
        mill:mill.toArray(),yard:yard.toArray(),gl:renderer.getContext().getError(),hint:document.querySelector('#end').innerText};
    });
    assert.equal(view.gl,0);report.views[name]=view;
    await page.screenshot({path:dir+name+'.jpg',type:'jpeg',quality:93});
    return view;
  };
  await page.goto(site+'?post=bird');
  await page.waitForFunction(()=>!!window.advance,null,{polling:100,timeout:110000});
  assert.ok(await page.evaluate(h=>document.querySelector('script[type=module]').src.endsWith(h+'.js'),hash));
  await press('h');await run(3);await shot('live-post');
  report.geometry=await page.evaluate(()=>{
    const {scene,climb:c,walker:w}=window.plains;
    let meshes=0,invalid=0,points=0;
    scene.getObjectByName('Pilgrim road').traverse(o=>{
      if(!o.geometry)return;
      meshes++;points+=o.geometry.attributes.position.count;
      for(const a of Object.values(o.geometry.attributes))if(a.array.some(x=>!Number.isFinite(x)))invalid++;
      if(o.geometry.index?.array.some(i=>i>=o.geometry.attributes.position.count))invalid++;
    });
    let hits=0,crossings=0,worst=0,maxSlope=0;
    for(let i=22;i<c.summit-.5;i++){
      const a=c.at(i-.1),b=c.at(i+.1),p=c.at(i),d=Math.hypot(b.x-a.x,b.d-a.d);
      maxSlope=Math.max(maxSlope,(b.y-a.y)/d);
      for(const side of [-1,1]){
        const v=w.feet.clone().set(p.x,p.y,-p.d);
        for(let n=0;n<22;n++){
          v.x+=side*.18*(b.d-a.d)/d;v.z+=side*.18*(b.x-a.x)/d;w.world.blockers(v);
        }
        const t=c.nearest(v.x,-v.z);
        if(!t||Math.abs(t.s-i)>1)crossings++;
        worst=Math.max(worst,t?.r??Infinity);
        hits++;
      }
    }
    return {meshes,invalid,points,hits,crossings,worst,maxSlope,summit:c.summit};
  });
  console.log(report.geometry);
  const begin=()=>page.evaluate(()=>window.trip={frames:0,step:0,jump:0,length:0,ground:0,width:0,third:0,hidden:0,nan:0});
  const end=()=>page.evaluate(()=>{const t=window.trip;window.trip=null;return t});
  async function until(to,up=true){
    const ok=await page.evaluate(([target,up])=>{
      const c=window.plains.climb;
      for(let i=0;i<140;i++){
        if(up?c.progress>=target:c.progress<=target)return true;
        window.run();
      }
      return false;
    },[to,up]);
    if(!ok)throw Error('Failed at '+JSON.stringify(await shot('blocked'))+' target '+to);
  }
  await begin();await page.keyboard.down('Shift');await page.keyboard.down('w');
  for(const [s,k] of [[17,'trail'],[44,'first'],[76,'bend'],[96,'balcony'],[115.9,'lookout']]){
    await until(s);await shot('live-'+k);
    if(s===44||s===76)await press('v');
  }
  await page.keyboard.up('w');await run(10);await page.keyboard.down('q');await run(15);
  const back=await shot('live-back');
  await page.keyboard.up('q');await run(15);await page.keyboard.down('w');
  for(const [s,k] of [[130,'corner'],[148,'ascent'],[163,'last'],[180,'stairs'],[191,'gate'],[202,'under'],[report.geometry.summit-.07,'landing']]){
    await until(s);await shot('live-'+k);
    if(s===130||s===180)await press('v');
  }
  await run(20);const summit=await shot('live-summit');
  await page.keyboard.up('w');report.walk.outbound=await end();console.log(report.walk.outbound,summit);
  await press('v');await run(5);await shot('live-third');await begin();await page.keyboard.down('s');
  for(const s of [196,163,130,115,90,60,30,5]){
    await until(s,false);
    if(s===196||s===115||s===30)await shot('down-'+s);
  }
  await until(.7,false);await page.keyboard.up('s');await run(15);
  report.walk.return=await end();console.log(report.walk.return);
  await page.keyboard.up('Shift');const home=await shot('home');
  await press('r');await run(3);const reset=await shot('reset');
  console.log('Back',back,'home',home.feet,'errors',report.errors);
  writeFileSync(dir+'walk.json',JSON.stringify(report,null,2));
  assert.ok(report.geometry.invalid===0&&report.geometry.meshes>=9&&report.geometry.crossings===0);
  assert.ok(summit.feet[2]>=-364.61&&summit.at>report.geometry.summit-.05&&summit.hint.includes('长桥'));
  assert.ok(back.mill.concat(back.yard).every(v=>Math.abs(v)<1));
  for(const v of Object.values(report.walk))assert.ok(v.length>210&&v.length<223&&v.jump<.5&&v.step<.22&&!v.nan&&v.ground<.001);
  assert.ok(Math.abs(-home.feet[2]-294)<1&&reset.feet[2]===0&&reset.guided);
  assert.deepEqual(report.errors,[]);console.log(hash,'passed');
}finally{server?.kill();await browser.close()}
