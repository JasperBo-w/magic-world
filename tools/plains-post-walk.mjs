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
const dir='AI_HANDOFF/evidence/plains-01/'+hash+'/post/';
const report={hash,site,errors:[],views:{},flights:[]};
mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio','--ignore-gpu-blocklist','--use-angle=d3d11']});
let server;
try{
  if(stage){
    server=spawn(process.execPath,['tools/serve.mjs',dist,'15553'],{windowsHide:true});
    await Promise.race([once(server.stdout,'data'),once(server,'exit').then(()=>{throw Error('Staging port unavailable')})]);
  }
  const page=await browser.newPage({viewport:{width:1440,height:810}});
  await page.route('**/__probe__/three.core.js',r=>r.fulfill({path:'node_modules/three/build/three.core.js',contentType:'text/javascript'}));
  page.on('pageerror',e=>{report.errors.push(e.message);console.error(e.message)});
  page.on('console',m=>{if(m.type()==='error'||/GL_(INVALID|OUT_OF_MEMORY)|NaN/.test(m.text()))report.errors.push(m.text())});
  page.on('response',r=>{if(r.status()>=400)report.errors.push(r.url())});
  const press=key=>page.keyboard.press(key);
  const frames=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  async function shot(name){
    const view=await page.evaluate(()=>{
      const {walker:w,third,avatar,camera,renderer,guided,courier:c,scene}=window.plains;
      const hint=document.querySelector('#end'),bird=scene.getObjectByName('Star courier');
      return {feet:w.feet.toArray(),eye:camera.position.toArray(),guided,third,visible:avatar.body.visible,
        elapsed:c.elapsed,position:c.position.toArray(),bird:bird.visible&&bird.parent.visible,
        ndc:c.position.clone().project(camera).toArray(),hint:hint.hidden?'':hint.innerText,
        gl:renderer.getContext().getError()};
    });
    assert.equal(view.gl,0);report.views[name]=view;
    await page.screenshot({path:dir+name+'.jpg',quality:94,type:'jpeg'});
    return view;
  }
  await page.goto(site+'?post=crest');
  await page.waitForFunction(()=>window.plains?.ready,null,{timeout:110000});
  assert.ok(await page.evaluate(h=>document.querySelector('script[type=module]').src.endsWith(h+'.js'),hash));
  await press('h');await press('e');await frames();
  const crest=await shot('live-crest');
  assert.ok(crest.elapsed<0&&crest.feet[2]===-197&&crest.guided);
  report.geometry=await page.evaluate(()=>{
    const scene=window.plains.scene,checked=new Set();let meshes=0,invalid=0;
    for(const root of ['Starling post','Highroad post'])scene.getObjectByName(root).traverse(o=>{
      if(!o.geometry)return;
      meshes++;
      if(checked.has(o.geometry))return;
      checked.add(o.geometry);
      for(const attr of [...Object.values(o.geometry.attributes),...Object.values(o.geometry.morphAttributes).flat()])
        if(attr.array.some(v=>!Number.isFinite(v)))invalid++;
      if(o.geometry.index?.array.some(v=>v>=o.geometry.attributes.position.count))invalid++;
    });
    const bird=scene.getObjectByName('Star courier');
    const wings=['Right wing','Left wing'].map(name=>bird.getObjectByName(name));
    const parts=['Breast and mantle','Amber irises','Banded rectrices','Talons','Harness and scroll'];
    const complete=parts.every(name=>bird.getObjectByName(name)?.geometry.attributes.position.count>0)&&
      wings.every(o=>o?.geometry.morphAttributes.position.length===3&&o.geometry.morphAttributes.normal.length===3);
    return {meshes,geometries:checked.size,invalid,complete};
  });
  assert.ok(report.geometry.complete&&!report.geometry.invalid);
  async function begin(){
    await page.evaluate(()=>{
      const {walker:w,center}=window.plains;
      const f=w.feet,prev=f.clone(),first=performance.now();
      const t=window.trip={length:0,frames:0,step:0,error:0,deviation:0};
      function trace(now){
        if(t.stop)return;
        t.length+=f.distanceTo(prev);t.frames++;t.ms=now-first;
        t.step=Math.max(t.step,Math.abs(f.y-prev.y));
        t.error=Math.max(t.error,Math.abs(f.y-w.world.ground(f.x,f.z)));
        t.deviation=Math.max(t.deviation,Math.abs(f.x-center(-f.z)));
        prev.copy(f);requestAnimationFrame(trace);
      }
      requestAnimationFrame(trace);
    });
  }
  async function end(){
    const t=await page.evaluate(()=>{const t=window.trip;t.stop=true;t.fps=1000*t.frames/t.ms;return t});
    console.log('Road',t);
    assert.ok(t.length>107&&t.length<115&&t.step<.3&&t.error<.001&&t.deviation<.38);
    return t;
  }
  const until=(d,s=1)=>page.waitForFunction(([d,s])=>(-window.plains.walker.feet.z-d)*s>=0,[d,s],{timeout:45000});
  await begin();await page.keyboard.down('Shift');await page.keyboard.down('w');
  await until(226);await shot('descent');
  await until(249);await press('v');await until(267);
  assert.ok((await shot('third-road')).visible);
  await until(273);await press('v');await until(283);await shot('arrival');
  await until(293.94);await page.waitForTimeout(450);
  await page.keyboard.up('w');await page.keyboard.up('Shift');report.outbound=await end();
  const ready=await shot('ready');
  assert.ok(ready.bird&&ready.guided&&ready.hint.includes('放飞信鸟')&&Math.abs(ready.feet[2]+294)<.05);
  await page.keyboard.down('q');await page.waitForTimeout(850);await shot('high-bridge');
  await page.keyboard.up('q');await page.waitForTimeout(850);
  for(const mode of ['first','third']){
    if(mode==='third'){await press('v');await frames();assert.ok((await shot('third-ready')).visible)}
    await press('e');
    await page.evaluate(()=>{
      const {courier:c,camera,scene}=window.plains;
      const bird=scene.getObjectByName('Star courier'),prev=c.position.clone();
      const flight=window.flight={frames:0,offscreen:0,arc:0,peak:0,maxStep:0,trail:0};
      const samples=window.sightlines=[];
      const point=c.position.clone();
      function trace(){
        if(c.elapsed<0||c.elapsed>=c.duration)return;
        const ndc=point.copy(c.position).project(camera);
        if(!bird.visible||!ndc.toArray().every(v=>Math.abs(v)<1))flight.offscreen++;
        if(scene.getObjectByName('Courier light').visible)flight.trail++;
        if(c.elapsed>=3.5+samples.length*.1)
          samples.push([c.elapsed,camera.position.clone(),c.position.clone()]);
        flight.frames++;flight.peak=Math.max(flight.peak,c.position.y);
        flight.maxStep=Math.max(flight.maxStep,prev.distanceTo(c.position));
        flight.arc+=prev.distanceTo(c.position);prev.copy(c.position);
        requestAnimationFrame(trace);
      }
      trace();
    });
    for(const [time,name] of [[.49,'takeoff'],[1.7,'turn'],[3.9,'glide'],[7.6,'gate'],[8.55,'delivery']]){
      await page.waitForFunction(t=>window.plains.courier.elapsed>=t,time,{timeout:15000});
      const frame=await shot(mode+'-'+name);
      if(name==='turn'){
        await press('e');await frames();
        assert.ok(await page.evaluate(()=>window.plains.courier.elapsed>1.65));
      }
      if(name==='delivery')assert.ok(!frame.bird&&frame.hint.includes('已抵达'));
    }
    const result=await page.evaluate(async()=>{
      const {courier:c,third,camera,scene}=window.plains;
      const {Raycaster}=await import('/__probe__/three.core.js');
      // A point inside the viewport can still disappear behind the cliff.
      // Replay the recorded sightlines against rock and masonry after landing.
      const bridge=scene.getObjectByName('High bridge');
      const mountain=scene.getObjectByName('Pilgrim road');
      const solids=[...bridge.parent.children,...scene.getObjectByName('Academy').children,
        ...(mountain?[scene.getObjectByName('Plain'),...mountain.children]:[])]
        .filter(o=>o.isMesh&&!o.isInstancedMesh&&o.name!=='forest'&&!o.material.transparent);
      const ray=new Raycaster(),blocked=[];
      window.sightlines.push([c.duration,camera.position.clone(),c.gate.clone()]);
      for(const [t,eye,target] of window.sightlines){
        target.y+=.18;
        ray.set(eye,target.clone().sub(eye).normalize());ray.far=eye.distanceTo(target)-.02;
        const hit=ray.intersectObjects(solids,false)[0];
        if(hit)blocked.push([t,hit.point.toArray()]);
      }
      return {...window.flight,third,distance:c.position.distanceTo(c.gate),destination:c.gate.toArray(),
        solids:solids.length,samples:window.sightlines.length,blocked};
    });
    report.flights.push(result);console.log(mode,result);
    assert.ok(result.frames>80&&result.arc>50&&result.trail>0&&result.distance<.001&&result.offscreen===0);
    assert.ok(result.samples>=45&&result.solids>=4);assert.deepEqual(result.blocked,[]);
    // The courier now keeps the reply at the bridge until recalled from the yard.
    await page.waitForFunction(()=>window.plains.courier.elapsed>=12.1,null,{timeout:12000});
    const waiting=await shot(mode+'-waiting');
    assert.ok(!waiting.bird&&waiting.hint.includes('召回'));
    assert.equal(await page.evaluate(()=>window.plains.courier.state),'waiting');
    await press('e');await frames();
    const back=await shot(mode+'-rearmed');
    assert.ok(back.bird&&back.hint.includes('放飞信鸟'));assert.deepEqual(back.position,ready.position);
  }
  await begin();await page.keyboard.down('Shift');await page.keyboard.down('s');
  await until(230,-1);await shot('uphill');await until(197.1,-1);
  await page.keyboard.up('s');await page.keyboard.up('Shift');report.inbound=await end();
  await press('a');await frames();
  report.contacts=await page.evaluate(async()=>{
    const {walker:w,camera,renderer}=window.plains;
    const hits=[];
    for(const [name,x,d,a,width,depth] of [
      ['inn',-40.35,296.7,.82,10.5,6.4],['stable',-19.75,295,-.84,9,5],
      ['perch',-27.92,296.65,0,.684,.696],['cart',-34.35,286.58,-.29,2.17,2.62]
    ]){
      for(let i=0;i<4;i++){
        const r=(i%2?width:depth)/2,yaw=a+i*Math.PI/2,dx=Math.sin(yaw),dd=-Math.cos(yaw);
        w.place(x+dx*(r+1.87),-d-dd*(r+1.87),yaw);w.pitch=.03;
        for(let j=0;j<24;j++)w.shove(-dx*.1,dd*.1);
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        const gap=p=>Math.max(Math.abs((p.x-x)*Math.cos(a)+(-p.z-d)*Math.sin(a))-width/2,
          Math.abs((-p.z-d)*Math.cos(a)-(p.x-x)*Math.sin(a))-depth/2);
        hits.push({name,i,feet:w.feet.toArray(),body:gap(w.feet),camera:gap(camera.position)});
      }
    }
    const limit={x:-29,z:-362};w.world.blockers(limit);
    return {hits,limit,gl:renderer.getContext().getError()};
  });
  console.log('Contacts',report.contacts);
  assert.ok(report.contacts.hits.every(o=>o.body>.28&&o.camera>.24));
  assert.ok(-report.contacts.limit.z<=309&&report.contacts.gl===0);
  await press('e');await press('r');await frames();
  const reset=await shot('reset');
  assert.ok(reset.feet[2]===0&&reset.guided&&reset.elapsed<0);
  assert.deepEqual(report.errors,[]);
  writeFileSync(dir+'walk.json',JSON.stringify(report,null,2));
  console.log(hash,'passed',dir);
}finally{server?.kill();await browser.close()}
