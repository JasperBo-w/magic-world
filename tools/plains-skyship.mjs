// Usage: node tools/plains-skyship.mjs [--stage] [--first | --portrait | --named | --manual | --moving | --reset]
// --timing and --moving --timing use real animation frames. The other modes drive the unmodified game clock.
import {chromium} from 'playwright-core';
import {guard} from './no-pointer-lock.mjs';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import assert from 'node:assert/strict';

guard(chromium);
const flag=k=>process.argv.includes('--'+k);
const stage=flag('stage'),third=!flag('first'),live=flag('timing'),portrait=flag('portrait');
const named=flag('named'),manual=flag('manual'),moving=flag('moving'),cancel=flag('reset');
const root=stage?'node_modules/.cache/plains-preview':'dist-plains';
const hash=readFileSync(root+'/index.html','utf8').match(/index-([\w-]+)\.js/)[1];
const tag=(stage?'stage':'live')+'/'+(named?'named':manual?'manual':moving?'moving':cancel?'reset':portrait?'portrait':third?'third':'first');
const dir='AI_HANDOFF/evidence/plains-01/'+hash+'/skyship/'+tag+'/';
const site='http://127.0.0.1:'+(stage?15574:5553)+'/';
const url=site+(named?'?climb=gate&letter':'?climb=midspan')+(third?'&third':'');
const report={hash,url,errors:[],shots:{}};
mkdirSync(dir,{recursive:true});
let server,browser;
try{
  if(stage){
    server=spawn(process.execPath,['tools/serve.mjs',root,'15574','127.0.0.1'],{windowsHide:true});
    await Promise.race([once(server.stdout,'data'),once(server,'exit').then(()=>{throw Error('stage port busy')})]);
  }
  browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio','--ignore-gpu-blocklist','--use-angle=d3d11']});
  const page=await browser.newPage({viewport:portrait?{width:540,height:960}:{width:1440,height:810}});
  page.on('pageerror',e=>{report.errors.push(e.message);console.error(e.message)});
  page.on('console',m=>{if(m.type()==='error'||/GL_(INVALID|OUT_OF_MEMORY)|NaN/.test(m.text())){
    report.errors.push(m.text());console.error(m.text().slice(0,640));
  }});
  page.on('response',r=>{if(r.status()>=400)report.errors.push(r.url())});
  if(!live)await page.addInitScript(()=>{
    const Native=window.AudioContext;window.notes=[];
    window.AudioContext=class extends Native{
      createOscillator(){window.notes.push(this.state);return super.createOscillator()}
    };
    const raf=requestAnimationFrame.bind(window);
    window.requestAnimationFrame=f=>window.plains?.ready?(window.advance=f):raf(f);
  });
  await page.goto(url);
  await page.waitForFunction(()=>window.plains?.ready||document.querySelector('#load')?.textContent.includes('失败'),null,{timeout:120000,polling:100});
  assert.deepEqual(report.errors,[]);
  assert.ok(await page.evaluate(h=>document.querySelector('script[type=module]').src.endsWith(h+'.js'),hash));
  const key=k=>page.keyboard.press(k),down=k=>page.keyboard.down(k),up=k=>page.keyboard.up(k);
  console.log(hash,url);
  if(live){
    await page.waitForTimeout(950);
    // Begin recording before E, including the first audio and WebGL use.
    await page.evaluate(moving=>{
      const {airMail:a,renderer:r}=plains,info=r.info;
      const long=[],spikes=[],programs=[],ms=[];
      const draws=[],direct=r.renderBufferDirect.bind(r);
      r.renderBufferDirect=(...args)=>{
        const c=info.programs.length;
        direct(...args);
        if(c!==info.programs.length){
          const o=args[4];
          draws.push({e:a.elapsed,name:o.name,parent:o.parent?.name,material:o.material?.type,layers:args[0].layers.mask});
        }
      };
      const observer=new PerformanceObserver(list=>{
        for(const item of list.getEntries())long.push([item.startTime,item.duration]);
      });
      observer.observe({type:'longtask',buffered:false});
      window.sample=new Promise(resolve=>{
        let last=performance.now(),start=last,n=info.programs.length;
        const frame=()=>{
          const now=performance.now(),delta=now-last;
          ms.push(delta);last=now;
          const count=info.programs.length;
          const item={now,ms:delta,elapsed:a.elapsed,count,visible:document.visibilityState,objects:info.memory.geometries,
            textures:info.memory.textures,turn:plains.camera.rotation.y};
          if(delta>40)spikes.push(item);
          if(n!==count)programs.push({...item,added:info.programs.slice(n).map(p=>p.cacheKey.slice(0,70))});
          n=count;
          if(a.elapsed<(moving?21:12)&&now-start<34500){requestAnimationFrame(frame);return}
          observer.disconnect();ms.sort((a,b)=>a-b);
          resolve({frames:ms.length,seconds:(now-start)/1000,elapsed:a.elapsed,long,spikes,programs,draws,
            medianMs:ms[ms.length>>1],p95ms:ms[Math.floor(ms.length*.95)],maxMs:ms.at(-1),
            over50:ms.filter(n=>n>50).length,gl:r.getContext().getError()});
        };
        requestAnimationFrame(frame);
      });
    },moving);
    await key('e');
    if(moving){await down('Shift');await down('w')}
    report.timing=await page.evaluate(()=>window.sample);
    if(moving){
      await up('w');await up('Shift');
      assert.ok(await page.evaluate(()=>plains.airMail.delivery>5&&plains.viaduct.t>192));
    }
    console.log(report.timing);assert.ok(report.timing.elapsed>=(moving?21:12)&&report.timing.gl===0);
  }else{
    await page.evaluate(()=>{
      const {renderer,walker:w,camera,viaduct:b,avatar,airMail:a}=plains;
      const render=renderer.render.bind(renderer);
      let paint=false,clock=performance.now()+500;
      renderer.render=(...args)=>{if(paint)render(...args)};
      const projected=w.feet.clone();
      let turn=0,cut=0,minGap=Infinity,clearance=Infinity;
      const people=plains.scene.getObjectByName('Bridge travellers').children;
      const seals=plains.scene.getObjectByName('星穹学院 • 门印');
      const pose=w.feet.clone(),star=w.feet.clone();
      const prev=camera.quaternion.clone();
      window.run=(n,draw=false)=>{
        for(let i=0;i<n;i++){
          paint=draw&&i===n-1;
          prev.copy(camera.quaternion);
          window.advance(clock+=1000/30);
          if(a.elapsed>0&&a.elapsed<11){
            const diff=prev.angleTo(camera.quaternion);
            turn=Math.max(turn,diff);if(diff>.25)cut++;
            for(const actor of people){
              minGap=Math.min(minGap,w.feet.distanceTo(actor.position));
              pose.copy(actor.position);pose.y+=1.55;
              clearance=Math.min(clearance,camera.position.distanceTo(pose));
            }
          }
        }
        camera.updateMatrixWorld();
        const screen=v=>projected.copy(v).applyMatrix4(a.ship.parent.matrixWorld).project(camera).toArray();
        const tip=v=>star.fromArray(v).applyQuaternion(a.ship.quaternion).add(a.ship.position);
        const nose=screen(tip([17.41,5.04,0])),stern=screen(tip([-13.98,-4.28,0]));
        return {name:plains.watch.name,phase:plains.watch.phase,letter:plains.courier.state,notes:window.notes.length,
          lit:seals.visible?seals.children.filter(o=>o.isGroup&&o.visible).length:0,minGap,clearance,nose,stern,
          zoom:camera.zoom,t:b.t,side:b.side,eye:camera.position.toArray(),angles:camera.rotation.toArray(),third:plains.third,
          visible:avatar.body.visible,guided:plains.guided,elapsed:a.elapsed,delivery:a.delivery,tracking:a.tracking,
          ship:a.ship.position.toArray(),rose:a.light.position.toArray(),shipNDC:screen(a.ship.position),starNDC:screen(a.light.position),
          turn,cut,gl:renderer.getContext().getError(),hint:document.querySelector('#end').textContent};
      };
    });
    const run=n=>page.evaluate(n=>window.run(n),n);
    async function shot(name,n=1){
      const s=await page.evaluate(n=>window.run(n,true),n);report.shots[name]=s;
      console.log(name,s.t.toFixed(2),s.elapsed.toFixed(2),s.hint);
      assert.equal(s.gl,0);
      await page.screenshot({path:dir+name+'.jpg',type:'jpeg',quality:95});
      return s;
    }
    if(named){
      await down('w');await run(180);await up('w');const stop=await shot('landing');
      assert.ok(stop.hint.includes('接过回信'));
      await key('e');await run(39);await key('e');await run(171);
      await key('f');assert.equal((await run(104)).phase,'writing');
      await page.locator('#star-name').fill('风与晨曦');await key('Enter');
      const night=await shot('named',66);assert.equal(night.name,'风与晨曦');
      await key('Escape');await run(37);await down('Shift');await down('w');await run(420);
      await up('w');await up('Shift');
    }
    const start=await shot('before',14);
    assert.ok(start.hint.includes('晨星号'));
    await key('e');
    if(cancel){
      await run(224);await key('r');const clean=await shot('cancel',6);
      assert.equal(clean.elapsed,-1);assert.ok(clean.zoom===1&&clean.name===''&&clean.lit===0);
      assert.ok(await page.evaluate(()=>plains.airMail.ship.visible&&
        !plains.scene.getObjectByName('飞帆星灯').visible&&!plains.scene.getObjectByName('Starbridge • light trail').visible));
      await run(167);await key('e');assert.equal((await run(3)).elapsed,-1);
    }else if(manual){
      const wait=await shot('watch',165);assert.ok(wait.tracking);
      await page.mouse.move(500,400);await page.mouse.down();await page.mouse.move(513,409);
      const drag=await shot('drag',1);await page.mouse.up();
      assert.ok(!drag.guided&&!drag.tracking&&drag.cut===0);
      assert.ok(Math.abs(drag.angles[1]-wait.angles[1])<.051&&Math.abs(drag.angles[0]-wait.angles[0])<.041);
      await down('a');await run(16);await up('a');await key('g');await run(48);
      const guide=await shot('guided',104);assert.ok(guide.guided&&guide.elapsed>10);
      await down('q');await shot('valley',30);await up('q');await run(28);
      await key('v');await down('s');await down('Shift');await run(460);
      await up('s');await up('Shift');const back=await shot('return',14);
      assert.ok(back.t<1&&back.rose[0]>=7.95&&back.delivery<0);
      await key('r');assert.ok((await run(4)).elapsed<0);
    }else if(moving){
      await down('w');await down('Shift');
      const first=await shot('moving',72);assert.ok(!first.tracking&&first.t>105);
      await key('e');const mid=await shot('passing',227);
      assert.ok(mid.t>150&&mid.elapsed>9.7&&mid.rose[0]>mid.t+4);
      const end=await shot('sprint',318);assert.ok(end.lit===5&&end.t>192);
      await up('w');await up('Shift');
    }else{
      let last=0;
      for(const [sec,name] of [[.8,'call'],[2,'reply'],[4,'bank'],[5.6,'close'],[6.6,'ship'],[7.7,'gift'],[8.6,'fall'],[9.7,'star'],[11.3,'guide']]){
        const n=Math.round(sec*30);
        const state=await shot(name,n-last);last=n;
        if(sec===2)await key('e'); // Repeated E must not restart the approach.
        assert.ok(Math.abs(state.elapsed-sec)<.045&&state.cut===0&&state.turn<.12);
        assert.ok(state.minGap>.7&&state.clearance>.35);
        if(sec>1.7&&sec<=7.7)assert.ok(Math.abs(state.shipNDC[0])<.38&&Math.abs(state.shipNDC[1])<.55);
        if(sec===7.7)assert.ok(Math.max(Math.abs(state.nose[0]),Math.abs(state.stern[0]))<1.02);
        if(sec>=8.6)assert.ok(Math.abs(state.starNDC[0])<.66&&Math.abs(state.starNDC[1])<.65);
      }
      const guide=report.shots.guide;
      assert.ok(guide.notes>16&&Math.abs(guide.zoom-1)<.01&&guide.lit===0);
      if(named){
        assert.ok(guide.hint.includes('风与晨曦'));
        await key('i');await page.waitForTimeout(1000);
        const read=await shot('letter',13);assert.equal(read.letter,'reading');
        assert.ok((await page.locator('#star-inscription').textContent()).includes('风与晨曦'));
        assert.equal(read.elapsed,guide.elapsed);
        await key('Escape');
      }
      await down('w');await down('Shift');const road=await shot('road',176);await shot('ahead',200);
      assert.ok(road.rose[0]>road.t+5&&road.rose[0]<road.t+8);
      await shot('dock',76);const arrived=await shot('arrived',75);await up('w');await up('Shift');
      assert.equal(arrived.lit,5);assert.ok(arrived.t>192&&arrived.notes>guide.notes);
      if(named)assert.ok(arrived.hint.includes('风与晨曦'));
      const rest=await shot('seal',73);assert.equal(rest.lit,5);
      assert.ok(rest.hint.includes('查看星盘'));await down('f');
      const inspect=await shot('inspect',38);assert.equal(inspect.phase,'off');
      assert.ok(inspect.zoom>1.39&&Math.abs(inspect.starNDC[1])<.59);
      await up('f');assert.ok(Math.abs((await run(47)).zoom-1)<.003);
      await down('s');await down('Shift');const again=await shot('back',460);
      await up('s');await up('Shift');await key('e');
      assert.ok(again.t>78&&again.t<111&&again.lit===5&&(await run(2)).elapsed>again.elapsed);
      await key('r');const reset=await shot('reset',2);
      assert.ok(reset.elapsed<0&&reset.delivery<0&&reset.lit===0&&reset.name==='');
    }
  }
  assert.deepEqual(report.errors,[]);report.passed=true;
}finally{
  writeFileSync(dir+(live?(process.env.TIMING_TAG||'timing'):'report')+'.json',JSON.stringify(report,null,2));
  server?.kill();await browser?.close();
}
