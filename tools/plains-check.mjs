import {chromium} from 'playwright-core';
import {guard} from './no-pointer-lock.mjs';
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
guard(chromium);
const stage=process.argv.includes('--stage'),local=stage||process.argv.includes('--local');
const dist=stage?'node_modules/.cache/plains-preview':'dist-plains';
const url=local?'http://127.0.0.1:15553/':'http://127.0.0.1:5553/';
const quick=process.argv.includes('--quick');
const build=readFileSync(dist+'/index.html','utf8').match(/index-([\w-]+)\.js/)[1];
const dir='AI_HANDOFF/evidence/plains-01/'+build+'/';
mkdirSync(dir,{recursive:true});
const report={build,url,errors:[],views:{}};
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio','--ignore-gpu-blocklist','--use-angle=d3d11']});
let server;
try{
  if(local){
    server=spawn(process.execPath,['tools/serve.mjs',dist,'15553'],{windowsHide:true});
    await Promise.race([once(server.stdout,'data'),once(server,'exit').then(()=>{throw Error('Local server unavailable')})]);
  }
  const page=await browser.newPage({viewport:{width:1440,height:810}});
  page.on('pageerror',e=>{report.errors.push(e.message);console.error(e.message)});
  page.on('console',m=>{
    if(m.type()==='error'||/GL_(INVALID|OUT_OF_MEMORY)/.test(m.text())){
      report.errors.push(m.text());console.error(m.text().slice(0,2200))
    }else if(m.type()==='warning')console.log(m.text().slice(0,265));
  });
  page.on('response',r=>{if(r.status()>=400)report.errors.push(r.url())});
  page.on('requestfailed',r=>report.errors.push(r.url()+' '+r.failure()?.errorText));
  const start=Date.now();
  // The first WebGL frame can outlast Playwright's 30 s navigation
  // default. Keep the explicit game-ready check in charge of the deadline.
  await page.goto(url,{waitUntil:'domcontentloaded',timeout:90000});
  await page.waitForFunction(()=>window.plains?.ready||document.querySelector('#load')?.textContent.includes('失败'),null,{timeout:90000});
  assert.ok(await page.evaluate(()=>window.plains?.ready));
  assert.equal(await page.evaluate(()=>document.querySelector('script[type=module]').src),url+'assets/index-'+build+'.js');
  report.loadMs=Date.now()-start;console.log('Ready',report.loadMs,build);
  await page.keyboard.press('h');
  await page.waitForTimeout(750);
  async function shot(name){
    const data=await page.evaluate(()=>{
      const {walker,camera,renderer,third,guided,avatar,scene}=window.plains;
      const f=walker.feet;
      const brook=scene.getObjectByName('Brook');
      const waterTriangles=brook?.visible?Math.min(brook.geometry.drawRange.count,brook.geometry.index.count)/3:0;
      const orbit=scene.getObjectByName('Orrery').getWorldPosition(f.clone()).project(camera);
      const head=avatar.body.getObjectByName('PartHead').parent.getWorldPosition(f.clone());
      return {headHeight:head.y-f.y,headNdc:head.project(camera).toArray(),feet:f.toArray(),camera:camera.position.toArray(),third,guided,visible:avatar.body.visible,
        astrolabeUV:[(orbit.x+1)*.5,(1-orbit.y)*.5],calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,waterTriangles};
    });
    report.views[name]=data;
    await page.screenshot({path:dir+name+'.jpg',quality:94,type:'jpeg'});
    console.log(name,JSON.stringify(data));
  }
  await shot('start');
  if(quick){
    await page.keyboard.press('v');await page.waitForTimeout(260);await shot('thirdStart');await page.keyboard.press('v');
    for(const [name,x,d,yaw,pitch] of [['approach',-9.31,15,2.87,.12],['bridge',-5.8,26,Math.PI,.065],['meadow',0,43,Math.PI,.045]]){
      await page.evaluate(([x,d,yaw,pitch])=>{const w=window.plains.walker;w.place(x,-d,yaw);w.pitch=pitch},[x,d,yaw,pitch]);
      await page.waitForTimeout(180);await shot(name);
    }
    await page.keyboard.press('v');await page.waitForTimeout(325);await shot('thirdMeadow');
  }
  if(!quick){
    await page.keyboard.press('v');await page.waitForTimeout(350);await shot('thirdStart');
    await page.keyboard.press('v');await page.waitForTimeout(220);
    report.gpu=await page.evaluate(()=>{
      const {renderer,scene,sampling}=window.plains,gl=renderer.getContext();
      const ext=gl.getExtension('WEBGL_debug_renderer_info'),meshStats=[];
      scene.traverse(o=>{
        if(o.isMesh)meshStats.push([o.name||o.material.type,Math.round((o.geometry.index?.count||o.geometry.attributes.position.count)/3*(o.isInstancedMesh?o.count:1))]);
      });
      return {name:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'',sampling,
        heavy:meshStats.sort((a,b)=>b[1]-a[1]).slice(0,11)};
    });
    await page.evaluate(()=>{
      const {walker:w,center,scene}=window.plains;
      const f=w.feet,prev=f.clone(),ring=scene.getObjectByName('OrreryBand0'),mill=scene.getObjectByName('Windmill');
      window.route={length:0,step:0,error:0,deviation:0,frames:0,first:performance.now(),ring:ring.rotation.z,mill:mill.rotation.z};
      const compass=scene.getObjectByName('Waystone compass')?.material.uniforms.charge;
      window.route.light=[];
      const trace=now=>{
        const q=window.route;
        if(q.stop)return;
        q.frames++;
        q.step=Math.max(q.step,Math.abs(f.y-prev.y));
        q.length+=f.distanceTo(prev);
        q.error=Math.max(q.error,Math.abs(w.world.ground(f.x,f.z)-f.y));
        q.deviation=Math.max(q.deviation,Math.abs(f.x-center(-f.z)));
        if(-f.z>=94.9&&!q.firstRise)q.firstRise={length:q.length,frames:q.frames,ms:now-q.first};
        if(compass&&-f.z>=180+q.light.length*2&&q.light.length<9)
          q.light.push({d:-f.z,value:compass.value});
        q.last=now;prev.copy(f);requestAnimationFrame(trace);
      };
      requestAnimationFrame(trace);
    });
    const until=async d=>page.waitForFunction(d=>-window.plains.walker.feet.z>=d,d,{timeout:45000});
    const back=async d=>page.waitForFunction(d=>-window.plains.walker.feet.z<=d,d,{timeout:45000});
    await page.keyboard.down('w');await until(6);
    report.walkSpeed=await page.evaluate(()=>window.plains.walker.speed);
    await page.keyboard.down('Shift');await until(14);await shot('approach');
    await until(24.4);await shot('bridge');
    await until(40);await shot('meadow');
    const finish=await page.evaluate(()=>window.plains.finish);
    await until(94.9);
    if(finish>95){
      await shot('firstRise');await until(144);await shot('climb');await until(181);await shot('oldRoad');
      await until(finish-.1);
      // The crest is now a through road. Release the key here for the
      // original compass, return view and glancing checks.
      if(await page.evaluate(()=>!!window.plains.postEnd))await page.keyboard.up('w');
    }
    await page.waitForTimeout(640);
    await page.keyboard.up('w');await page.keyboard.up('Shift');
    report.route=await page.evaluate(()=>{
      const q=window.route,s=window.plains;
      q.stop=true;q.fps=1000*q.frames/(q.last-q.first);
      q.rotation=s.scene.getObjectByName('OrreryBand0').rotation.z-q.ring;
      q.sails=s.scene.getObjectByName('Windmill').rotation.z-q.mill;
      q.end=!document.querySelector('#end').hidden;
      q.gl=s.renderer.getContext().getError();
      q.charge=s.scene.getObjectByName('Waystone compass')?.material.uniforms.charge.value;
      return q;
    });
    console.log('Route',JSON.stringify(report.route));
    await shot('end');
    assert.ok(report.route.firstRise.length>94&&report.route.firstRise.length<116);
    if(finish>95){
      assert.equal(finish,197);
      const {length,charge,light,gl}=report.route;
      assert.ok(length>208&&length<220);
      assert.equal(gl,0);assert.equal(charge,1);
      assert.ok(light.length===9&&light[0].value===0&&light.some(s=>s.value>0&&s.value<1));
      assert.ok(light.every((s,i)=>!i||s.value>=light[i-1].value));
    }
    assert.ok(report.route.step<.29 && report.route.error<.001 && report.route.deviation<.36);
    assert.ok(report.route.end && report.route.rotation>0 && report.route.sails<0);
    assert.ok(report.walkSpeed>3.6 && report.walkSpeed<4.4);
    await page.keyboard.press('v');await page.waitForTimeout(400);await shot('third');
    assert.ok(report.views.third.third&&report.views.third.visible);
    const checkTraveller=({headHeight,headNdc})=>{
      assert.ok(headHeight>1.28&&headHeight<2.2,'Head height '+headHeight);
      assert.ok(headNdc.every(n=>Math.abs(n)<1),'Head outside camera '+headNdc);
    };
    checkTraveller(report.views.third);checkTraveller(report.views.thirdStart);
    for(const view of Object.values(report.views)){
      assert.ok(view.astrolabeUV.every(v=>v>.02 && v<.98),'Astrolabe left the frame');
    }
    if(finish>95){
      await page.keyboard.down('q');await page.waitForTimeout(900);await shot('lookBackThird');
      checkTraveller(report.views.lookBackThird);
      await page.keyboard.press('v');await page.waitForTimeout(180);await shot('lookBack');
      report.glance=await page.evaluate(()=>{
        const {walker,camera,scene,guided}=window.plains;
        const mill=scene.getObjectByName('Windmill').getWorldPosition(walker.feet.clone()).project(camera);
        return {mill:mill.toArray(),guided};
      });
      assert.ok(report.glance.guided&&report.glance.mill.every(v=>Math.abs(v)<1)&&Math.abs(report.glance.mill[0])<.12);
      await page.keyboard.up('q');await page.waitForTimeout(860);await shot('release');
      assert.ok(report.views.release.astrolabeUV.every(v=>v>.02&&v<.98));
      await page.keyboard.press('v');
    }
    await page.evaluate(()=>{
      const {walker,avatar}=window.plains;
      const head=avatar.body.getObjectByName('PartHead').parent,p=walker.feet.clone();
      window.reverse={minEye:Infinity,maxEye:-Infinity,samples:0,archSamples:0};
      const trace=()=>{
        const q=window.reverse,f=walker.feet;
        const h=head.getWorldPosition(p).y-f.y;
        q.samples++;if(-f.z>20&&-f.z<32)q.archSamples++;
        q.minEye=Math.min(q.minEye,h);q.maxEye=Math.max(q.maxEye,h);
        if(-f.z>8)requestAnimationFrame(trace);
      };
      requestAnimationFrame(trace);
    });
    await page.keyboard.down('Shift');await page.keyboard.down('s');
    if(finish>95){
      await back(176);await shot('downRoad');
      assert.equal(await page.evaluate(()=>window.plains.scene.getObjectByName('Waystone compass').material.uniforms.charge.value),0);
    }
    await back(28.5);await shot('return');checkTraveller(report.views.return);
    await back(8);await page.keyboard.up('s');await page.keyboard.up('Shift');
    report.reverse=await page.evaluate(()=>window.reverse);
    console.log('Third-person return',report.reverse);
    assert.ok(report.reverse.archSamples>10 && report.reverse.minEye>1.25 && report.reverse.maxEye<2.26);
    await page.keyboard.press('r');await page.keyboard.press('v');
    await page.waitForTimeout(240);
    const input=await page.evaluate(()=>{const {walker:w,third,guided}=window.plains;return {x:w.feet.x,z:w.feet.z,yaw:w.yaw,third,guided}});
    assert.ok(Math.hypot(input.x,input.z)<.001 && !input.third && input.guided);
    await page.mouse.move(612,344);await page.mouse.down();await page.mouse.move(714,355,{steps:6});await page.mouse.up();
    await page.keyboard.down('a');await page.waitForTimeout(480);await page.keyboard.up('a');
    report.free=await page.evaluate(()=>{const {walker:w,guided}=window.plains;return {x:w.feet.x,yaw:w.yaw,guided}});
    assert.ok(!report.free.guided && report.free.x<-.3 && report.free.yaw<input.yaw-.1);
    await page.keyboard.press('r');
    report.bridge=await page.evaluate(()=>{
      const {walker:w,center}=window.plains,world=w.world;
      let maxRise=0,maxShift=0,count=0;
      for(let j=-10;j<=10;j++){
        let prev;
        for(let k=0;k<=600;k++){
          const d=18+k*.025,f={x:center(d)+j*.115,z:-d},old=f.x;
          world.blockers(f);const y=world.ground(f.x,f.z);
          if(prev!==undefined)maxRise=Math.max(maxRise,Math.abs(y-prev));
          maxShift=Math.max(maxShift,Math.abs(f.x-old));prev=y;count++;
        }
      }
      const side={x:0,z:-24},before=side.z;world.blockers(side);
      return {maxRise,maxShift,count,bankStop:Math.abs(side.z-before)};
    });
    console.log('Bridge grid',JSON.stringify(report.bridge));
    await page.setViewportSize({width:1280,height:960});
    await page.waitForTimeout(320);
    await shot('standard');
    assert.ok(report.views.standard.astrolabeUV.every(v=>v>.01&&v<.99));
    assert.ok(report.bridge.maxRise<.065 && report.bridge.maxShift<.01 && report.bridge.bankStop>.05);
    if(process.argv.includes('--water')||process.argv.includes('--current')){
      // The route faces along the road. Exercise the more expensive case
      // too, with the stream filling the frame and the reflection changing.
      await page.setViewportSize({width:1440,height:810});
      report.water={};
      for(const [name,x,d,yaw,pitch] of [['shore',4,20.21,.1,.79],['bridge',-7.05,26.61,1.23,.72]]){
        const sample=await page.evaluate(async ([x,d,yaw,pitch])=>{
          const {walker,scene,renderer}=window.plains;
          const u=scene.getObjectByName('Brook').material.uniforms;
          const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
          walker.place(x,-d,Math.PI+yaw);walker.pitch=pitch;
          for(let i=0;i<20;i++)await frame();
          let now=await frame(),start=now,frames=0,changes=0;
          const previous=u.mirrorVP.value.clone(),t0=u.time.value;
          while(now-start<2200){
            walker.yaw=Math.PI+yaw+.39*Math.sin((now-start)*.0029);
            now=await frame();frames++;
            if(!previous.equals(u.mirrorVP.value))changes++;
            previous.copy(u.mirrorVP.value);
          }
          return {frames,changes,elapsed:now-start,fps:1000*frames/(now-start),flowSeconds:u.time.value-t0,
            gl:renderer.getContext().getError()};
        },[x,d,yaw,pitch]);
        report.water[name]=sample;
        console.log('Water',name,sample);
        assert.ok(sample.changes>sample.frames*.9&&sample.flowSeconds>1&&sample.gl===0);
      }
    }
    if(process.argv.includes('--current')){
      report.current=await page.evaluate(()=>{
        const {scene}=window.plains;
        const foam=scene.getObjectByName('Stream foam');
        const paths=foam.material.uniforms.paths.value.image;
        const seeds=foam.geometry.attributes.seed.array;
        const field=scene.getObjectByName('Brook').material.uniforms.current.value.image;
        const center=[],shelf=[],travel=[];
        let through=0,left=0,right=0,largestStep=0;
        // Measure the middle and both margins of the same cross section.
        // Skip cells covered by dry stones so a zero cannot bias the banks.
        for(let i=0;i<field.height;i++){
          const d=5+(i+.5)/16,offset=Math.abs(d-26);
          const k=4*(i*field.width+Math.floor((48-5.8)*16));
          const v=Math.hypot(field.data[k]-128,field.data[k+1]-128)/59;
          if(v>.02 && offset<.78)center.push(v);
          if(v>.02 && offset>2.16&&offset<3.7)shelf.push(v);
        }
        for(let j=0;j<foam.geometry.instanceCount;j++){
          const k=4*paths.width*j,n=seeds[4*j+2],p=paths.data;
          let length=0;
          for(let i=k+4;i<=k+4*n;i+=4){
            const step=Math.hypot(p[i]-p[i-4],p[i+1]-p[i-3]);
            length+=step;largestStep=Math.max(largestStep,step);
            // Both shoulders of the isolated mid-channel stone upstream.
            if(p[i-4]<-13.45&&p[i]>=-13.45&&Math.abs(p[i+1]+28.01)<1.25){
              if(p[i+1]<-28.01)left++;else right++;
            }
          }
          const across=i=>(p[i]+5.8+.49*(p[i+1]+26))/Math.hypot(1,.49);
          if(across(k)<-2.04&&across(k+4*n)>2.04)through++;
          travel.push(length);
        }
        const median=a=>a.sort((a,b)=>a-b)[a.length>>1];
        return {paths:travel.length,medianPathMetres:median(travel),largestStep,through,left,right,
          centerMps:median(center),bankMps:median(shelf),centerCells:center.length,bankCells:shelf.length};
      });
      const flow=report.current;
      console.log('Current',flow);
      assert.ok(flow.paths>0&&flow.through>0&&flow.left>0&&flow.right>0);
      assert.ok(flow.centerMps>flow.bankMps&&flow.largestStep<.18&&flow.medianPathMetres>1);
      report.entries={};
      for(const [entry,x,z] of [['shore',4,-20.21],['bridge',-7.05,-26.61]]){
        await page.goto(url+'?brook='+entry,{waitUntil:'domcontentloaded',timeout:90000});
        await page.waitForFunction(()=>window.plains?.ready,null,{timeout:90000});
        await page.waitForTimeout(350);
        const view=await page.evaluate(()=>{
          const {walker,renderer,guided,scene}=window.plains;
          const water=scene.getObjectByName('Brook'),foam=scene.getObjectByName('Stream foam');
          return {feet:walker.feet.toArray(),guided,gl:renderer.getContext().getError(),
            waterVisible:water.visible&&foam.visible,waterTriangles:water.geometry.drawRange.count/3};
        });
        assert.ok(view.waterVisible&&view.waterTriangles>0&&!view.guided&&view.gl===0&&Math.hypot(view.feet[0]-x,view.feet[2]-z)<.01);
        await page.keyboard.press('h');
        await page.screenshot({path:dir+'live-'+entry+'.jpg',quality:94,type:'jpeg'});
        await page.keyboard.press('r');
        await page.waitForFunction(()=>window.plains.guided&&Math.abs(window.plains.walker.feet.z)<.001);
        report.entries[entry]={...view,reset:true};
      }
    }
  }
  assert.deepEqual(report.errors,[]);
  writeFileSync(dir+'report.json',JSON.stringify(report,null,2));
}finally{server?.kill();await browser.close()}
