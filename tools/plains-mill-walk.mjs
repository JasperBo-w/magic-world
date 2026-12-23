import {chromium} from 'playwright-core';
import {guard} from './no-pointer-lock.mjs';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import assert from 'node:assert/strict';
guard(chromium);
const stage=process.argv.includes('--stage'),dist=stage?'node_modules/.cache/plains-preview':'dist-plains';
const hash=readFileSync(dist+'/index.html','utf8').match(/index-([\w-]+)\.js/)[1];
const dir='AI_HANDOFF/evidence/plains-01/'+hash+'/mill/';
const url='http://127.0.0.1:'+(stage?15553:5553)+'/';
const report={hash,errors:[],views:{}};
mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio','--ignore-gpu-blocklist','--use-angle=d3d11']});
let server;
try{
  if(stage){
    server=spawn(process.execPath,['tools/serve.mjs',dist,'15553'],{windowsHide:true});
    await Promise.race([once(server.stdout,'data'),once(server,'exit').then(()=>{throw Error('Staging port unavailable')})]);
  }
  const page=await browser.newPage({viewport:{width:1440,height:810}});
  page.on('pageerror',e=>report.errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'||/GL_(INVALID|OUT_OF_MEMORY)/.test(m.text()))report.errors.push(m.text())});
  page.on('response',r=>{if(r.status()>=400)report.errors.push(r.url())});
  async function open(search){
    await page.goto(url+search);
    await page.waitForFunction(()=>window.plains?.ready,null,{timeout:90000});
    assert.ok(await page.evaluate(h=>document.querySelector('script[type=module]').src.endsWith(h+'.js'),hash));
    await page.keyboard.press('h');await page.waitForTimeout(620);
  }
  const shot=async name=>{
    const view=await page.evaluate(()=>{
      const {walker:w,third,guided,west,renderer,camera,avatar}=window.plains;
      const end=document.querySelector('#end');
      return {feet:w.feet.toArray(),camera:camera.position.toArray(),guided,third,west,visible:avatar.body.visible,
        gl:renderer.getContext().getError(),info:end.hidden?'':end.textContent};
    });
    report.views[name]=view;
    assert.equal(view.gl,0);
    await page.screenshot({path:dir+name+'.jpg',type:'jpeg',quality:92});
    return view;
  };
  const until=(d,sign=1)=>page.waitForFunction(([d,s])=>s*(-window.plains.walker.feet.z-d)>=0,[d,sign],{timeout:42000});
  await open('?mill');
  const entry=await shot('live-mill');
  assert.ok(entry.guided&&entry.west&&Math.abs(entry.feet[2]+93)<.05);
  await page.keyboard.press('r');await page.waitForTimeout(320);
  assert.ok(await page.evaluate(()=>!window.plains.west&&window.plains.guided&&window.plains.walker.feet.z===0));
  await page.evaluate(()=>{
    const {walker:w,millRoad,scene}=window.plains,f=w.feet,last=f.clone();
    const rotor=scene.getObjectByName('Windmill');
    const r=window.trip={start:performance.now(),length:0,frames:0,step:0,error:0,deviation:0,angle:rotor.rotation.z};
    function sample(now){
      if(r.stop)return;
      r.frames++;r.elapsed=now-r.start;r.length+=last.distanceTo(f);
      r.step=Math.max(r.step,Math.abs(last.y-f.y));r.rotation=rotor.rotation.z-r.angle;
      r.deviation=Math.max(r.deviation,Math.abs(f.x-millRoad(-f.z)));
      r.error=Math.max(r.error,Math.abs(f.y-w.world.ground(f.x,f.z)));
      last.copy(f);requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
  });
  await page.keyboard.down('Shift');await page.keyboard.down('w');
  await until(36);
  assert.match((await shot('choice')).info,/风车坡/);
  await page.keyboard.press('m');await until(57);await shot('lane');
  await until(80);await page.keyboard.press('v');await until(93);
  const third=await shot('thirdMill');
  assert.ok(third.visible&&third.third&&third.west&&third.guided);
  await until(107);await page.keyboard.press('v');await until(117.9);
  await page.keyboard.up('w');await page.waitForTimeout(560);
  const arrival=await shot('arrival');
  report.outbound=await page.evaluate(()=>{const t=window.trip;t.stop=true;t.fps=1000*t.frames/t.elapsed;return t});
  console.log('Outbound',report.outbound);
  assert.ok(arrival.west&&arrival.guided&&/风车坡/.test(arrival.info));
  const q=report.outbound;
  assert.ok(q.length>155&&q.length<190&&q.error<.001&&q.step<.32&&q.deviation<.38&&q.rotation< -1);
  await page.keyboard.press('v');await page.keyboard.down('s');
  await until(89,-1);assert.ok((await shot('downhill')).visible);
  await until(25,-1);assert.ok((await shot('backBridge')).visible);
  await until(2,-1);await page.keyboard.up('s');await page.keyboard.up('Shift');
  await page.keyboard.press('r');await page.waitForTimeout(240);
  await page.keyboard.press('a');
  report.contacts=await page.evaluate(async()=>{
    const {walker:w,camera,renderer}=window.plains;
    const result=[];
    for(const [x,d,a,radius] of [[-82,130,.664,2.1],[-99,133,-.492,2.1],[-90,126,.46,3.92]]){
      const dx=Math.sin(a),dd=-Math.cos(a);
      w.place(x+dx*6,-d-dd*6,a);
      for(let i=0;i<60;i++)w.shove(-dx*.12,dd*.12);
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      const depth=(u,v)=>(u-x)*dx+(-v-d)*dd-radius;
      result.push({x,d,bodyGap:depth(w.feet.x,w.feet.z),cameraGap:depth(camera.position.x,camera.position.z)});
    }
    const {world}=w;
    // The centre now follows the academy road. East of this strip the
    // original straight meadow boundary still applies.
    const edge={x:28,z:-99};world.blockers(edge);
    return {buildings:result,edge:-edge.z,gl:renderer.getContext().getError()};
  });
  console.log('Contacts',report.contacts);
  assert.ok(report.contacts.buildings.every(c=>c.bodyGap>.26&&c.bodyGap<.95&&c.cameraGap>.21));
  assert.equal(report.contacts.edge,95);assert.equal(report.contacts.gl,0);
  assert.deepEqual(report.errors,[]);
  writeFileSync(dir+'walk.json',JSON.stringify(report,null,2));
}finally{server?.kill();await browser.close()}
