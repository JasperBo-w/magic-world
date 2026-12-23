import {chromium} from 'playwright-core';
import {guard} from './no-pointer-lock.mjs';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {clearance,deck,entry,limit,court} from '../src/plains/viaduct-route.js';
import {section,summit} from '../src/plains/climb-route.js';
import {inCourt,boundCourt} from '../src/plains/gate-footprint.js';

guard(chromium);
const stage=process.argv.includes('--stage'),live=process.argv.includes('--timing');
const root=stage?'node_modules/.cache/plains-preview':'dist-plains';
const hash=readFileSync(root+'/index.html','utf8').match(/index-([\w-]+)\.js/)[1];
const dir='AI_HANDOFF/evidence/plains-01/'+hash+'/viaduct/'+(stage?'stage/':'live/');
const site='http://127.0.0.1:'+(stage?15573:5553)+'/';
const url=site+(live?'?climb=midspan&third':'?climb=gate&letter');
const report={hash,url,errors:[],shots:{},timing:live};
mkdirSync(dir,{recursive:true});
let server,browser;
try{
  if(stage){
    server=spawn(process.execPath,['tools/serve.mjs',root,'15573'],{windowsHide:true});
    await Promise.race([once(server.stdout,'data'),once(server,'exit').then(()=>{throw Error('stage port busy')})]);
  }
  browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio','--ignore-gpu-blocklist','--use-angle=d3d11']});
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  page.on('pageerror',e=>{report.errors.push(e.message);console.error(e.message)});
  page.on('console',m=>{if(m.type()==='error'||/GL_(INVALID|OUT_OF_MEMORY)|NaN/.test(m.text())){
    report.errors.push(m.text());console.error(m.text().slice(0,480));
  }});
  page.on('response',r=>{if(r.status()>=400)report.errors.push(r.url())});
  if(!live)await page.addInitScript(()=>{
    const raf=requestAnimationFrame.bind(window);
    window.requestAnimationFrame=f=>window.plains?.ready?(window.advance=f):raf(f);
  });
  await page.goto(url);
  await page.waitForFunction(()=>window.plains?.ready||document.querySelector('#load')?.textContent.includes('失败'),null,{timeout:120000,polling:100});
  assert.deepEqual(report.errors,[]);
  assert.ok(await page.evaluate(h=>document.querySelector('script[type=module]').src.endsWith(h+'.js'),hash));
  report.gpu=await page.evaluate(()=>{
    const gl=plains.renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
    return ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'unknown';
  });
  console.log(hash,report.gpu);
  const key=k=>page.keyboard.press(k),down=k=>page.keyboard.down(k),up=k=>page.keyboard.up(k);
  if(live){
    await page.waitForTimeout(800);
    await down('Shift');await down('w');
    report.timing=await page.evaluate(async()=>{
      const p=plains,ms=[],t=p.viaduct.t,initial=performance.now();
      let last=initial;
      do{
        await new Promise(r=>requestAnimationFrame(r));
        const now=performance.now();ms.push(now-last);last=now;
      }while(last-initial<5400);
      ms.sort((a,b)=>a-b);
      return {frames:ms.length,seconds:(last-initial)/1000,metres:p.viaduct.t-t,
        medianMs:ms[ms.length>>1],p95ms:ms[Math.floor(ms.length*.95)],maxMs:ms.at(-1),
        over50:ms.filter(n=>n>50).length,gl:p.renderer.getContext().getError()};
    });
    await up('w');await up('Shift');console.log(report.timing);
    assert.ok(report.timing.metres>0&&report.timing.gl===0);
  }else{
    // Skip rasterisation between captures. All input, motion, animation,
    // camera and collision code still runs. Measure real rAF separately.
    await page.evaluate(()=>{
      const {scene,renderer,walker:w,camera,viaduct:b,avatar,climb}=plains;
      const render=renderer.render.bind(renderer);
      let paint=false;
      renderer.render=(...args)=>{if(paint)render(...args)};
      const visitors=scene.getObjectByName('Bridge travellers').children;
      const prev=w.feet.clone();
      window.stats={frames:0,jump:0,rise:0,error:0,hidden:0,closest:1e6,invalid:0};
      window.run=(n,draw=false)=>{
        for(let i=0;i<n;i++){
          prev.copy(w.feet);paint=draw&&i===n-1;
          window.advance(window.clock=(window.clock??performance.now()+400)+50);
          const f=w.feet,stats=window.stats;
          if(!Number.isFinite(camera.position.length()+camera.quaternion.length()+f.length()))stats.invalid++;
          if(f.x< -16.85||f.z> -364.5)continue;
          stats.frames++;stats.jump=Math.max(stats.jump,f.distanceTo(prev));
          stats.rise=Math.max(stats.rise,Math.abs(f.y-prev.y));
          stats.error=Math.max(stats.error,Math.abs(f.y-w.world.ground(f.x,f.z)));
          if(plains.third&&!avatar.body.visible)stats.hidden++;
          for(const a of visitors)stats.closest=Math.min(stats.closest,f.distanceTo(a.position));
        }
        return {t:b.t,r:b.side,feet:w.feet.toArray(),eye:camera.position.toArray(),angles:camera.rotation.toArray(),
          at:climb.progress,third:plains.third,visible:avatar.body.visible,guided:plains.guided,letter:plains.courier.state,
          phase:plains.watch.phase,name:plains.watch.name,gl:renderer.getContext().getError(),
          hint:document.querySelector('#end').textContent,stats:window.stats};
      };
    });
    const run=n=>page.evaluate(n=>window.run(n),n);
    async function shot(name){
      const s=await page.evaluate(()=>window.run(1,true));report.shots[name]=s;
      console.log(name,s.t.toFixed(2),s.r.toFixed(2),s.at?.toFixed(2),s.hint);
      assert.equal(s.gl,0);
      await page.screenshot({path:dir+name+'.jpg',type:'jpeg',quality:94});
      return s;
    }
    await key('h');await down('w');await run(112);await up('w');
    const stop=await shot('landing');
    assert.ok(Math.abs(stop.t-entry)<.05&&stop.hint.includes('接过回信'));
    await key('e');await run(22);await key('e');await run(114);await key('f');await run(69);
    assert.equal((await run(1)).phase,'writing');
    await page.locator('#star-name').fill('长桥之晨');await key('Enter');await run(44);
    assert.equal((await shot('star')).name,'长桥之晨');
    await key('Escape');await run(26);await down('w');await down('Shift');
    await run(37);await shot('first');
    await key('v');await run(242);await up('w');await run(13);
    const mid=await shot('middle');assert.ok(mid.t>78&&mid.t<120&&mid.visible);
    await down('q');await run(18);await shot('valley-third');
    await key('v');await shot('valley');await up('q');await run(17);
    await shot('academy');
    for(const k of ['a','d']){
      await down(k);await run(20);await up(k);await run(7);
      const side=await shot('rail-'+k);
      assert.ok(Math.abs(side.r)>1&&Math.abs(side.r)<clearance(side.t,side.r)-.31);
    }
    await key('g');await down('w');await run(219);await shot('approach');
    await run(33);await shot('portal');await key('v');await run(112);
    const end=await shot('doors');assert.ok(Math.abs(end.t-limit)<.05&&end.visible);
    await key('v');await shot('brass');
    await key('i');await run(2);assert.equal((await shot('letter')).letter,'reading');
    await key('Escape');await up('w');await up('Shift');await down('Shift');await down('s');await run(270);
    await key('v');await shot('return');await run(382);await up('s');await up('Shift');
    const back=await shot('descent');assert.ok(back.at<198&&back.at>158&&back.name==='长桥之晨');
    report.walk=back.stats;
    assert.ok(!back.stats.invalid&&back.stats.frames>1150&&back.stats.jump<.54&&back.stats.rise<.16&&back.stats.error<.001,
      JSON.stringify(back.stats));
    await key('r');const reset=await shot('reset');assert.equal(reset.feet[2],0);assert.equal(reset.name,'');
    const sample=points=>page.evaluate(points=>{
      // Compare the walker's height with the rendered triangles, including
      // the chamfered joints. Bucket by x so each ray tests only a few slabs.
      const w=plains.walker.world,tiles=plains.scene.getObjectByName('Viaduct paving');
      const {position}=tiles.geometry.attributes,ids=tiles.geometry.index.array;
      const buckets=new Map();
      let max=0,missing=0,deepest=0,highest=0;
      for(let i=0;i<ids.length;i+=3){
        const a=position.getX(ids[i]),b=position.getX(ids[i+1]),c=position.getX(ids[i+2]);
        for(let cell=Math.floor(Math.min(a,b,c));cell<=Math.max(a,b,c);cell++){
          if(!buckets.has(cell))buckets.set(cell,[]);
          buckets.get(cell).push(i);
        }
      }
      for(const [x,y,d] of points){
        const p={x,y,z:-d};w.blockers(p);
        max=Math.max(max,Math.hypot(p.x-x,p.z+d),Math.abs(y-w.ground(p.x,p.z)));
        let hit=-Infinity;
        for(const i of buckets.get(Math.floor(x))??[]){
          const a=ids[i],b=ids[i+1],c=ids[i+2],px=position.getX(a),pz=position.getZ(a);
          const u=position.getX(b)-px,v=position.getZ(b)-pz,r=position.getX(c)-px,s=position.getZ(c)-pz;
          const det=u*s-r*v;
          if(Math.abs(det)<1e-9)continue;
          const f=((x-px)*s+(d+pz)*r)/det,g=(-(d+pz)*u-(x-px)*v)/det;
          if(f>=-1e-6&&g>=-1e-6&&f+g<=1.000001)
            hit=Math.max(hit,(1-f-g)*position.getY(a)+f*position.getY(b)+g*position.getY(c));
        }
        if(!Number.isFinite(hit)){missing++;continue}
        deepest=Math.max(deepest,y-hit);highest=Math.max(highest,hit-y);
      }
      return {points:points.length,max,missing,deepest,highest};
    },points);
    report.edges=await sample(Array.from({length:Math.floor((limit-2)*4)},(_,i)=>[0,-1.16,1.16].map(r=>deck(2+i*.25,r))).flat());
    // Include the turn, where a single broad mortar face once broke through
    // the deck. Sample both sides of the transverse joint and the guided line.
    const courtPoints=[];
    for(let i=1;i<=85;i++){
      const q=section(court.s+(summit-court.s)*i/85);
      for(const side of [-1.55,-.8,0,.8,1.55]){
        if(i>66&&side!==0)continue;
        courtPoints.push(q.point(side));
      }
    }
    for(let i=0;i<101;i++)for(let j=-6;j<=6;j++)courtPoints.push(deck(i*.045,j*.2));
    report.court=await sample(courtPoints);
    // Test open space independently of the old centre lane. A collision
    // regression must fail even when all the guided paving samples pass.
    const full=[];
    for(let i=-227;i<=-107;i++)for(let j=3550;j<=3695;j++){
      const x=i/10,d=j/10,p={x,z:-d};
      if(!inCourt(x,d))continue;
      boundCourt(p);
      if(Math.hypot(p.x-x,p.z+d)<1e-6)full.push([x,d]);
    }
    const sites=await page.evaluate(pts=>pts.map(([x,d])=>[x,plains.walker.world.ground(x,-d),d]),full);
    report.fullCourt=await sample(sites);
    console.log(report.walk,report.edges,report.court,report.fullCourt);
    assert.ok(report.fullCourt.points>8000&&report.fullCourt.max<.001&&report.fullCourt.missing===0&&
      report.fullCourt.deepest<.04&&report.fullCourt.highest<.027);
    assert.ok(report.court.max<.01&&report.court.missing===0&&report.court.deepest<.04&&report.court.highest<.027);
    assert.ok(report.edges.max<.001&&report.edges.missing===0&&report.edges.deepest<.04&&report.edges.highest<.01);
  }
  assert.deepEqual(report.errors,[]);report.passed=true;
}finally{
  writeFileSync(dir+(live?'timing':'report')+'.json',JSON.stringify(report,null,2));
  server?.kill();await browser?.close();
}



