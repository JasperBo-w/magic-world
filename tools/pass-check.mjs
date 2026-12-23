import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {copyFileSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {guard} from './no-pointer-lock.mjs';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
guard(chromium);
const out='AI_HANDOFF/evidence/pass-01/';
mkdirSync(out,{recursive:true});
const fast=process.argv.includes('--inspect');
const local=process.argv.includes('--local');
const url=local?'http://127.0.0.1:15552/':'http://127.0.0.1:5552/';
const report={url,errors:[],points:{}};
const launch=()=>chromium.launch({channel:'msedge',headless:true,args:['--mute-audio','--ignore-gpu-blocklist','--use-angle=d3d11']});
let browser=await launch(),server;
try{
  if(local){
    server=spawn(process.execPath,['tools/serve.mjs','dist-pass','15552'],{windowsHide:true});
    await Promise.race([once(server.stdout,'data'),once(server,'exit').then(()=>{throw Error('Preview could not start')})]);
  }
  report.browser=browser.version();
  async function checkedPage(height){
    const page=await browser.newPage({viewport:{width:1440,height}});
    page.on('pageerror',e=>{report.errors.push(e.message);console.error(e.message)});
    page.on('console',m=>{if(m.type()==='error'||m.type()==='warning'){console.log(m.text().slice(0,1200));if(m.type()==='error')report.errors.push(m.text())}});
    page.on('response',r=>{if(r.status()>=400)report.errors.push(r.url())});
    page.on('requestfailed',r=>report.errors.push(page.url()+' '+r.url()+' '+r.failure()?.errorText));
    return page;
  }
  let page=await checkedPage(810);
  await page.addInitScript(()=>{
    new MutationObserver((_,observer)=>{
      if(window.pass?.ready){
        window.passReadyMs=Math.round(performance.now());
        observer.disconnect();
      }
    }).observe(document,{subtree:true,childList:true});
  });
  await page.goto(url);
  await page.waitForFunction(()=>window.pass?.ready||document.querySelector('#load')?.textContent.includes('未能'),null,{timeout:60000});
  assert.ok(await page.evaluate(()=>window.pass?.ready),report.errors.join(' '));
  report.build=await page.evaluate(()=>document.querySelector('script[type=module]').src);
  await page.waitForTimeout(630);
  const shot=async name=>{
    const data=await page.evaluate(()=>{
      const {walker:w,camera,third,renderer,avatar}=window.pass;
      const coords=(x,y,d)=>{
        const p=w.feet.clone().set(x,y,-d).project(camera);
        return [Math.round((p.x+1)*innerWidth/2),Math.round((1-p.y)*innerHeight/2)];
      };
      return {third,feet:w.feet.toArray(),camera:camera.position.toArray(),pitch:w.pitch,yaw:w.yaw,
        error:w.feet.y-w.world.ground(w.feet.x,w.feet.z),avatar:avatar.body.visible,
        gate:coords(-11,1.7,49),dial:coords(122,87,213),pier:coords(38.71,-12,98.57),arch:coords(-3.48,3.5,0),
        calls:renderer.info.render.calls,triangles:renderer.info.render.triangles};
    });
    report.points[name]=data;console.log(name,JSON.stringify(data));
    await page.screenshot({path:out+name+'.jpg',quality:95});
    return data;
  };
  if(await page.locator('#keys').evaluate(e=>!e.classList.contains('fade')))await page.keyboard.press('h');
  await page.waitForTimeout(720);
  const begin=await shot('arch');
  const baseline=JSON.parse(readFileSync(out+'BwugtBpf/report.json','utf8')).points;
  const previous=baseline.arch;
  for(const key of ['camera','feet','pitch','yaw'])assert.deepEqual(begin[key],previous[key]);
  report.lighting=await page.evaluate(()=>{
    const {scene}=pass;
    const sun=scene.children.find(o=>o.isDirectionalLight&&o.castShadow);
    const sky=scene.children.find(o=>o.material?.uniforms?.sunDirection);
    const direction=sun.position.clone().sub(sun.target.position).normalize();
    return {direction:direction.toArray(),skyAngleDeg:direction.angleTo(sky.material.uniforms.sunDirection.value)*180/Math.PI,
      foothills:scene.getObjectByName('foothills').geometry.index.count/3};
  });
  assert.ok(report.lighting.skyAngleDeg<.001&&report.lighting.foothills>0);
  report.foreground=await page.evaluate(()=>{
    const {scene,walker:{world}}=pass;
    const point=pass.walker.feet.clone(),matrix=scene.matrix.clone();
    const stats={readyMs:window.passReadyMs,models:0,rocks:0,ferns:0,clearanceM:Infinity};
    // Check every transformed vertex above the road at the walker's actual
    // lateral limits, including the narrow strip outside the sampling grid.
    for(const mesh of scene.children.filter(m=>m.isInstancedMesh&&/^(fern|moss)-/.test(m.name))){
      stats.models++;
      if(mesh.name.startsWith('fern')){stats.ferns+=mesh.count;continue}
      stats.rocks+=mesh.count;
      const pos=mesh.geometry.attributes.position;
      for(let i=0;i<mesh.count;i++){
        mesh.getMatrixAt(i,matrix);
        for(let j=0;j<pos.count;j++){
          point.fromBufferAttribute(pos,j).applyMatrix4(matrix);
          const a={x:-100,z:point.z},b={x:100,z:point.z};
          world.blockers(a);world.blockers(b);
          const gap=Math.max(a.x-point.x,point.x-b.x);
          stats.clearanceM=Math.min(stats.clearanceM,gap);
        }
      }
    }
    const resources=performance.getEntriesByType('resource').filter(r=>r.name.startsWith(location.origin+'/'));
    stats.localBytes=resources.reduce((n,r)=>n+r.encodedBodySize,0);
    stats.assets=resources.filter(r=>/\/(fern|moss|rock_moss_set|cobbles)/.test(r.name)).map(r=>r.name.split('/').pop());
    return stats;
  });
  console.log('foreground',report.foreground);
  await page.keyboard.press('v');
  await page.mouse.move(935,250);await page.mouse.down();await page.mouse.move(515,450,{steps:8});await page.mouse.up();
  await page.waitForTimeout(260);await shot('foliage');
  await page.keyboard.press('r');
  await page.mouse.move(650,245);await page.mouse.down();await page.mouse.move(650,525,{steps:6});await page.mouse.up();
  await page.waitForTimeout(260);await shot('paving');
  await page.keyboard.press('r');await page.keyboard.press('v');
  async function advance(d,sprint=false){
    if(sprint)await page.keyboard.down('Shift');
    await page.keyboard.down('w');
    await page.waitForFunction(d=>-pass.walker.feet.z>=d,d,{timeout:45000});
    await page.keyboard.up('w');if(sprint)await page.keyboard.up('Shift');
    await page.waitForTimeout(620);
  }
  await advance(3.4);
  const vista=await shot('vista');
  if(!fast){
    // Intersect vertical lines with the rendered triangles independently of
    // Walker.ground(). A successful walk alone cannot detect rocks in the road.
    report.surface=await page.evaluate(()=>{
      const {scene,walker:{world}}=pass,lines=[];
      for(let d=-8;d<=49;d+=.25){
        const a={x:-100,z:-d},b={x:100,z:-d};world.blockers(a);world.blockers(b);
        for(const k of [.08,.3,.5,.7,.92])lines.push({x:a.x+(b.x-a.x)*k,z:-d,y:world.ground(0,-d),road:-Infinity});
      }
      const obstacles={};
      for(const name of ['road','outcrop','valley','parapets','lamps','bridge','viaduct','tracery','forest','towers','verge','spur','foothills']){
        const g=scene.getObjectByName(name).geometry,p=g.attributes.position.array,index=g.index.array;
        for(let i=0;i<index.length;i+=3){
          const a=index[i]*3,b=index[i+1]*3,c=index[i+2]*3;
          const z0=p[a+2],z1=p[b+2],z2=p[c+2],lo=Math.min(z0,z1,z2),hi=Math.max(z0,z1,z2);
          if(hi< -49||lo>8||Math.max(p[a+1],p[b+1],p[c+1])< -9)continue;
          const ax=p[a],bx=p[b],cx=p[c],det=(z1-z2)*(ax-cx)+(cx-bx)*(z0-z2);
          if(Math.abs(det)<1e-9)continue;
          const start=Math.max(0,Math.ceil((8-hi)*4)),end=Math.min(228,Math.floor((8-lo)*4));
          for(let j=start*5;j<(end+1)*5;j++){
            const l=lines[j],u=((z1-z2)*(l.x-cx)+(cx-bx)*(l.z-z2))/det,
              v=((z2-z0)*(l.x-cx)+(ax-cx)*(l.z-z2))/det;
            if(u<-.00001||v<-.00001||u+v>1.00001)continue;
            const h=u*p[a+1]+v*p[b+1]+(1-u-v)*p[c+1]-l.y;
            if(name==='road')l.road=Math.max(l.road,h);
            else if(h>.08&&h<2.06)obstacles[name]??={x:l.x,z:l.z,height:h};
          }
        }
      }
      return {samples:lines.length,maxPavingDelta:Math.max(...lines.map(l=>Math.abs(l.road))),obstacles};
    });
    console.log('surface',report.surface);
    assert.equal(begin.third,true);assert.ok(begin.arch[0]>0&&begin.arch[0]<720);
    // The road bends left, so screen displacement from forward travel alone
    // also depends on bearing. Check the reveal, then compare pure strafing below.
    assert.ok(vista.arch[0]<0&&vista.dial[0]-vista.gate[0]>begin.dial[0]-begin.gate[0]+10);
    await page.keyboard.press('v');await page.waitForTimeout(230);
    const first=await shot('first');assert.ok(!first.third&&!first.avatar);
    await page.keyboard.press('v');await page.keyboard.down('a');await page.waitForTimeout(1550);await page.keyboard.up('a');
    const left=await shot('left');
    await page.keyboard.down('d');await page.waitForTimeout(1650);await page.keyboard.up('d');await page.waitForTimeout(360);
    const right=await shot('right');
    assert.ok(right.feet[0]-left.feet[0]>3);
    report.parallax={strafeM:right.feet[0]-left.feet[0],cameraM:right.camera[0]-left.camera[0],
      gatePx:left.gate[0]-right.gate[0],pierPx:left.pier[0]-right.pier[0],dialPx:left.dial[0]-right.dial[0]};
    assert.ok(report.parallax.gatePx>report.parallax.pierPx&&report.parallax.pierPx>report.parallax.dialPx);
    assert.ok(Math.abs(right.gate[0]-left.gate[0])>Math.abs(right.dial[0]-left.dial[0])*2);
    await page.mouse.move(500,350);await page.mouse.down();await page.mouse.move(590,315,{steps:6});await page.mouse.up();
    await page.waitForTimeout(220);
    const look=await shot('look');assert.ok(look.yaw<begin.yaw-.15&&look.pitch<begin.pitch-.06);
    await page.keyboard.press('r');await page.waitForTimeout(380);
    const reset=await shot('reset');assert.deepEqual(begin.feet,reset.feet);assert.equal(reset.yaw,begin.yaw);
    assert.deepEqual(begin.camera,reset.camera);assert.equal(begin.pitch,reset.pitch);
    report.timing=await page.evaluate(async()=>{
      const gl=pass.renderer.getContext(),debug=gl.getExtension('WEBGL_debug_renderer_info');
      const sample=async count=>{
        const times=[];
        for(let i=0;i<=count;i++)times.push(await new Promise(requestAnimationFrame));
        const dt=times.slice(1).map((t,i)=>t-times[i]).sort((a,b)=>a-b);
        return {frames:count,fps:+(1000*count/(times[count]-times[0])).toFixed(1),medianMs:+dt[count>>1].toFixed(2),p95Ms:+dt[Math.floor(count*.95)].toFixed(2)};
      };
      return {gpu:debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),
        viewport:[innerWidth,innerHeight],buffer:[gl.drawingBufferWidth,gl.drawingBufferHeight],idle:await sample(100)};
    });
    await page.keyboard.down('w');
    report.timing.walk=await page.evaluate(async()=>{
      const samples=[],w=pass.walker,start=w.feet.toArray();
      let err=0;
      do {
        samples.push(await new Promise(requestAnimationFrame));
        err=Math.max(err,Math.abs(w.feet.y-w.world.ground(w.feet.x,w.feet.z)));
      }while(samples.at(-1)-samples[0]<4600);
      const dt=samples.slice(1).map((t,i)=>t-samples[i]).sort((a,b)=>a-b),n=dt.length;
      return {frames:n,fps:+(n*1000/(samples[n]-samples[0])).toFixed(1),medianMs:+dt[n>>1].toFixed(2),p95Ms:+dt[Math.floor(n*.95)].toFixed(2),start,end:w.feet.toArray(),maxGroundError:err};
    });
    await page.keyboard.up('w');console.log(report.timing);
    await advance(24,true);
    // Input latency changes the stopping point. Verify real movement before
    // placing the walker at the archived stance for the matched photograph.
    const stop=await page.evaluate(()=>pass.walker.feet.z);
    assert.ok(Math.abs(stop-baseline.approach.feet[2])<1);
    await page.evaluate(({feet,yaw,pitch})=>{
      pass.walker.place(feet[0],feet[2],yaw);pass.walker.pitch=pitch;
    },baseline.approach);
    await page.waitForTimeout(360);
    const approach=await shot('approach');
    for(const key of ['camera','feet','pitch','yaw'])assert.deepEqual(approach[key],baseline.approach[key]);
    await advance(48.96,true);const end=await shot('gate');
    assert.equal(end.feet[2],-49);assert.equal(end.error,0);assert.ok(end.avatar);
    assert.ok(Math.abs(end.feet[0]+11)<.25);
    assert.ok(await page.locator('#end').isVisible());
    await page.keyboard.down('s');await page.waitForTimeout(600);await page.keyboard.up('s');
    assert.ok(await page.evaluate(()=>pass.walker.feet.z>-48.5));
    await page.keyboard.press('r');await page.setViewportSize({width:1280,height:720});
    await page.waitForTimeout(530);
    assert.equal(await page.evaluate(()=>pass.renderer.domElement.width),1280);
    assert.ok(await page.locator('#end').isHidden());
    assert.ok(await page.evaluate(()=>pass.avatar.body.getObjectByName('PartTorso')?.isMesh&&
      pass.avatar.body.getObjectByName('Vesper')!==undefined));
    assert.deepEqual(report.errors,[]);
    assert.ok(report.foreground.readyMs>0);
    assert.equal(report.foreground.assets.length,9);
    assert.equal(report.foreground.models,8);
    assert.ok(report.foreground.clearanceM>.25);
    assert.ok(report.surface.maxPavingDelta<.055);assert.deepEqual(report.surface.obstacles,{});
    // Make the very same evidence accessible by file path and on the study's port.
    mkdirSync('dist-pass/compare',{recursive:true});mkdirSync('dist-pass/evidence/pass-01',{recursive:true});
    copyFileSync('AI_HANDOFF/world/pass-compare.html','dist-pass/compare/index.html');
    copyFileSync('AI_HANDOFF/world/astral-citadel-v1.png','dist-pass/compare/astral-citadel-v1.png');
    mkdirSync('dist-pass/evidence/pass-01/DaUBujaY',{recursive:true});
    mkdirSync('dist-pass/evidence/pass-01/CXRTsRUG',{recursive:true});
    const fixed=JSON.parse(readFileSync(out+'detail.json','utf8'));
    assert.equal(new URL(fixed.build,url).href,report.build,'Run node tools/pass-views.mjs for this build first');
    assert.deepEqual(fixed.shots,JSON.parse(readFileSync(out+'v5-views/detail.json','utf8')).shots);
    copyFileSync('AI_HANDOFF/world/pass-motion.html','dist-pass/compare/motion.html');
    copyFileSync(out+'DM_Fzhfl/motion/compare.mp4','dist-pass/compare/motion.mp4');
    assert.equal(new URL(JSON.parse(readFileSync(out+'motion-check/summary.json','utf8')).build,url).href,report.build);
    const city=JSON.parse(readFileSync(out+'city.json','utf8'));
    assert.equal(new URL(city.build,url).href,report.build);
    assert.deepEqual(city.shots,JSON.parse(readFileSync(out+'v7-city/city.json','utf8')).shots);
    const clarity=JSON.parse(readFileSync(out+'clarity/test.json'));
    assert.equal(new URL(clarity.build,url).href,report.build);
    assert.deepEqual(clarity.errors,[]);
    const falls=JSON.parse(readFileSync(out+'falls/test.json'));
    const previous=JSON.parse(readFileSync(out+'v8-falls/test.json'));
    assert.equal(new URL(falls.build,url).href,report.build);
    assert.match(previous.build,/pt_mZPjH/);
    assert.deepEqual(falls.poses,previous.poses);
    assert.deepEqual(falls.views,previous.views);
    assert.equal(falls.poses.length,210);
    copyFileSync('AI_HANDOFF/world/pass-falls.html','dist-pass/compare/falls.html');
    for(const [dir,label] of [['v8-falls','before'],['falls','after']]){
      for(const file of ['falls.mp4','wide.png','lip.png','falls.png'])
        copyFileSync(out+dir+'/'+file,'dist-pass/compare/'+label+'-'+file);
    }
    copyFileSync('AI_HANDOFF/world/pass-orbit.html','dist-pass/compare/orbit.html');
    for(const [from,to] of [['v8-clarity/orbit.mp4','before.mp4'],['clarity/orbit.mp4','orbit.mp4'],
        ['v8-clarity/tower.png','before.png'],['clarity/tower.png','tower.png']]){
      copyFileSync(out+from,'dist-pass/compare/'+to);
    }
    for(const dir of ['jKb6sZDG','DM_Fzhfl','v7-city','BwugtBpf','v5-views','CmUgg1ta'])mkdirSync('dist-pass/evidence/pass-01/'+dir,{recursive:true});
    for(const key of ['jKb6sZDG/arch','jKb6sZDG/city','jKb6sZDG/crown','jKb6sZDG/terrace','DM_Fzhfl/arch','v7-city/city','v7-city/crown','v7-city/terrace','city','crown','terrace','CmUgg1ta/arch','CmUgg1ta/portal','CmUgg1ta/span','CmUgg1ta/approach','portal','span','BwugtBpf/arch','BwugtBpf/vista','BwugtBpf/approach','v5-views/portal','v5-views/span','arch','vista','left','right','reset','approach','gate','foliage','paving','DaUBujaY/arch','CXRTsRUG/arch','CXRTsRUG/vista'])
      copyFileSync(out+key+'.jpg','dist-pass/evidence/pass-01/'+key+'.jpg');
    for(const key of ['arch','approach','fortress'])
      copyFileSync('AI_HANDOFF/world/old-'+key+'.jpg','dist-pass/compare/old-'+key+'.jpg');
    await page.goto(url+'compare/');
    await page.setViewportSize({width:1440,height:900});
    for(const button of await page.locator('nav button').all()){
      await button.click();
      await page.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())));
      assert.equal(await button.getAttribute('aria-pressed'),'true');
      await page.locator('input').press('ArrowRight');
      assert.equal(await page.locator('input').inputValue(),'51');
    }
    assert.equal(await page.locator('nav button').count(),21);
    await page.locator('nav button').first().click();
    await page.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())));
    await page.screenshot({path:out+'compare.jpg',quality:93});
    assert.match(await page.locator('#front').getAttribute('src'),/astral-citadel-v1\.png$/);
    assert.match(await page.locator('#back').getAttribute('src'),/pass-01\/arch\.jpg$/);
    await page.goto(url+'compare/#near');await page.waitForFunction(()=>document.querySelector('#front').src.endsWith('/DaUBujaY/arch.jpg'));
    await page.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())));await page.reload();
    await page.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())));
    assert.match(await page.locator('#front').getAttribute('src'),/DaUBujaY\/arch\.jpg$/);
    assert.match(await page.locator('#back').getAttribute('src'),/CXRTsRUG\/arch\.jpg$/);
    await page.screenshot({path:out+'near.jpg',quality:93});
    for(const [hash,key] of [['light','arch'],['valley','vista']]){
      await page.goto(url+'compare/#'+hash);
      await page.waitForFunction(key=>document.querySelector('#front').src.endsWith('/CXRTsRUG/'+key+'.jpg'),key);
      await page.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())));
      assert.equal(await page.locator('#back').getAttribute('src'),'../evidence/pass-01/BwugtBpf/'+key+'.jpg');
      await page.screenshot({path:out+hash+'.jpg',quality:93});
    }
    for(const key of ['portal','span','approach','arch']){
      const base=['portal','span'].includes(key)?'v5-views':'BwugtBpf';
      await page.goto(url+'compare/#'+key);
      await page.waitForFunction(key=>document.querySelector('#back').src.endsWith('/pass-01/CmUgg1ta/'+key+'.jpg'),key);
      await page.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())));
      assert.equal(await page.locator('#front').getAttribute('src'),'../evidence/pass-01/'+base+'/'+key+'.jpg');
      await page.screenshot({path:out+key+'-slider.jpg',quality:93});
    }
    for(const hash of ['academy','city','crown','terrace']){
      const key=hash==='academy'?'arch':hash;
      const old=hash==='academy'?'DM_Fzhfl':'v7-city';
      await page.goto(url+'compare/#'+hash);
      await page.waitForFunction(key=>document.querySelector('#back').src.endsWith('/pass-01/jKb6sZDG/'+key+'.jpg'),key);
      await page.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())));
      assert.equal(await page.locator('#front').getAttribute('src'),'../evidence/pass-01/'+old+'/'+key+'.jpg');
      await page.screenshot({path:out+hash+'-slider.jpg',quality:94});
    }
    await page.locator('a[href="./falls.html"]').click();
    await page.waitForFunction(()=>[...document.querySelectorAll('video')].every(v=>v.currentTime>.2&&v.readyState>=3));
    await page.locator('#slow').click();
    await page.locator('input').press('Home');
    await page.locator('input').press('ArrowRight');
    await page.waitForFunction(()=>[...document.querySelectorAll('video')].every(v=>v.paused&&!v.seeking&&v.currentTime<.05));
    await page.locator('#play').click();
    await page.waitForFunction(()=>document.querySelector('video').currentTime>.45);
    await page.locator('#play').click();
    const videos=await page.evaluate(()=>[...document.querySelectorAll('video')].map(v=>({
      time:v.currentTime,rate:v.playbackRate,paused:v.paused,duration:v.duration,width:v.videoWidth,height:v.videoHeight
    })));
    assert.ok(videos.length===2&&videos.every(v=>v.rate===.5&&v.paused&&v.width===1440&&v.height===810&&Math.abs(v.duration-7)<.01));
    assert.ok(Math.abs(videos[0].time-videos[1].time)<.09);
    for(const shot of ['wide','lip','falls']){
      await page.locator('[data-shot="'+shot+'"]').click();
      await page.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())));
      assert.equal(await page.locator('img:visible').count(),2);
      await page.locator('section').screenshot({path:out+'falls/'+shot+'-pair.png'});
    }
    await page.locator('[data-mode="after"]').click();
    assert.ok(await page.locator('#before').isHidden());
    await page.locator('[data-mode="before"]').click();
    assert.ok(await page.locator('#after').isHidden());
    report.falls={videos,frames:falls.poses.length,shots:Object.keys(falls.views)};
    // Release the WebGL scene and earlier video decoders before the next pair.
    await browser.close();
    browser=await launch();
    page=await checkedPage(900);
    await page.goto(url+'compare/');
    await page.locator('a[href="./orbit.html"]').click();
    await page.waitForFunction(()=>[...document.querySelectorAll('video')].every(v=>v.currentTime>.2&&v.readyState>=3));
    await page.locator('button[data-cut="50"]').click();
    await page.locator('#slow').click();
    await page.waitForFunction(()=>document.querySelector('video').currentTime>3.2);
    await page.locator('#pause').click();
    report.orbit=await page.evaluate(()=>[...document.querySelectorAll('video')].map(v=>({
      time:v.currentTime,rate:v.playbackRate,paused:v.paused,duration:v.duration,width:v.videoWidth,height:v.videoHeight
    })));
    assert.ok(report.orbit.length===2&&report.orbit.every(v=>v.rate===.5&&v.paused&&v.width===1440&&v.height===810&&Math.abs(v.duration-7)<.01));
    assert.ok(Math.abs(report.orbit[0].time-report.orbit[1].time)<.09);
    await page.screenshot({path:out+'clarity/player.jpg',quality:96});
    await page.locator('#still').click();
    await page.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())));
    assert.ok(await page.locator('#photo').isVisible());
    await page.locator('#photo input').press('ArrowRight');
    assert.equal(await page.locator('#photo input').inputValue(),'51');
    await page.screenshot({path:out+'clarity/slider.png'});
    await page.locator('#still').click();
    await page.locator('#pause').click();
    // Verify that playback actually advances after switching back from the
    // still. Let both streams reach the last second before leaving the page.
    await page.locator('#slow').click();
    await page.waitForFunction(()=>[...document.querySelectorAll('video')].every(v=>
      !v.paused&&!v.seeking&&!v.error&&v.playbackRate===1&&v.currentTime>6.6));
    await page.locator('#pause').click();
    await page.goto(url+'compare/#traveller');
    await page.waitForFunction(()=>document.querySelector('#front').src.endsWith('/CmUgg1ta/arch.jpg'));
    await page.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())));
    assert.equal(await page.locator('#back').getAttribute('src'),'../evidence/pass-01/DM_Fzhfl/arch.jpg');
    await page.screenshot({path:out+'traveller-slider.jpg',quality:93});
    await page.locator('a[href="./motion.html"]').click();
    await page.waitForFunction(()=>document.querySelector('video')?.readyState>=3);
    await page.locator('#slow').click();
    await page.locator('button[data-t="5.6"]').click();
    await page.waitForFunction(()=>{const v=document.querySelector('video');return !v.seeking&&v.currentTime>5.65});
    report.motion=await page.evaluate(()=>{
      const v=document.querySelector('video');v.pause();
      return {width:v.videoWidth,height:v.videoHeight,duration:v.duration,time:v.currentTime,rate:v.playbackRate};
    });
    assert.ok(report.motion.rate===.5&&report.motion.width===1320&&Math.abs(report.motion.duration-8.5)<.05);
    await page.screenshot({path:out+'motion/player.jpg',quality:95});
    // Two equal crops of the full-resolution captures per row. No changes
    // to colours, perspective, camera or lighting between the two columns.
    await page.setViewportSize({width:1610,height:1146});
    await page.setContent(`<!doctype html><meta charset="utf-8">
      <style>
        body{margin:0;background:#131c23;display:grid;grid-template-columns:800px 800px;gap:0 10px}
        h2{font:500 24px/64px "Microsoft YaHei",sans-serif;color:#f4e4c8;margin:0;padding-left:24px}
        section{height:580px;overflow:hidden;position:relative}
        img{position:absolute;display:block;max-width:none;width:1040px;left:-110px;top:-3px}
        section:nth-last-child(-n+2){height:492px;margin-top:10px}
        section:nth-last-child(-n+2) img{width:1780px;left:-491px;top:-228px}
      </style>
      <h2>第五版　调整前</h2><h2>第六版　调整后</h2>
      ${['v5-views/portal','CmUgg1ta/portal','v5-views/span','CmUgg1ta/span'].map(k=>
        '<section><img src="'+url+'evidence/pass-01/'+k+'.jpg"></section>').join('')}`);
    await page.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())));
    await page.screenshot({path:out+'gate-bridge-pair.jpg',quality:96});
    report.comparison={modes:21,matched:['arch','approach','portal','span','city','crown','terrace'],imagesLoaded:true,slider:true,firstView:'concept vs current build',sameCameraAs:'BwugtBpf'};
    assert.deepEqual(report.errors,[]);
    writeFileSync(out+'report.json',JSON.stringify(report,null,2)+'\n');
  }
} finally {server?.kill();await browser.close()}
