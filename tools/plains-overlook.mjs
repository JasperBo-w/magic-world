import {chromium} from 'playwright-core';
import {guard} from './no-pointer-lock.mjs';
import {mkdirSync,readFileSync,writeFileSync,copyFileSync} from 'node:fs';
import {spawn,execFileSync} from 'node:child_process';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {walkLine,stops} from '../src/plains/climb-route.js';
guard(chromium);
const stage=process.argv.includes('--stage'),quick=process.argv.includes('--quick');
const dist=stage?'node_modules/.cache/plains-preview':'dist-plains';
const trees=process.argv.includes('--trees'),album=trees?'trees':'overlook';
const hash=readFileSync(dist+'/index.html','utf8').match(/index-([\w-]+)\.js/)[1],base=trees?'CdiIicoU':'CQNgDQ-8';
const root='AI_HANDOFF/evidence/plains-01/',dir=root+hash+'/'+album+'/',old=root+base+'/'+album+'/';
const site='http://127.0.0.1:'+(stage?15553:5553)+'/';
const report={hash,errors:[],views:{}};
mkdirSync(dir,{recursive:true});
const hill=(stop,yaw,pitch)=>{const {x,d}=walkLine(stops[stop]);return [x,d,2*Math.PI+yaw,pitch]};
const look=(x,d,u,v,p)=>[x,d,Math.PI+Math.atan2(x-u,v-d),p];
const shots={
  ...(trees?{oak:look(-30.5,53,-43.4,47,-.22),stable:look(-18,282,-9.2,286.3,-.12),
    grove:look(-44.2,283,-51,291,-.23),lane:look(-30,81,-35,91,-.16)}:{}),
  back:hill('view',.006,.39),west:hill('view',-.57,.48),slope:hill('view',.697,.524),
  bend:hill('turn',.43,.32),high:hill('gate',-.71,.51),down:hill('view',-.27,.766),
  crest:[10.3,197,Math.PI+Math.atan2(100.3,-71),.14],trail:[-10,254,Math.PI+.47,.146],
  start:[0,0,Math.PI,.051]
};
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio','--ignore-gpu-blocklist','--use-angle=d3d11']});
let server;
try{
  if(stage){
    server=spawn(process.execPath,['tools/serve.mjs',dist,'15553'],{windowsHide:true});
    await Promise.race([once(server.stdout,'data'),once(server,'exit').then(()=>{throw Error('Staging port unavailable')})]);
  }
  const page=await browser.newPage({viewport:{width:1440,height:810}});
  page.on('pageerror',e=>{report.errors.push(e.message);console.error(e.message)});
  page.on('console',m=>{if(m.type()==='error'||/GL_(INVALID|OUT_OF_MEMORY)|NaN/.test(m.text())){
    report.errors.push(m.text());console.error(m.text().slice(0,1600));
  }});
  page.on('response',r=>{if(r.status()>=400)report.errors.push(r.url())});
  await page.addInitScript(()=>{
    const raf=requestAnimationFrame.bind(window);
    window.requestAnimationFrame=fn=>window.plains?.ready?(window.advance=fn):raf(fn);
  });
  await page.goto(site+'?climb=back');
  await page.waitForFunction(()=>!!window.advance||document.querySelector('#load')?.textContent.includes('失败'),null,{polling:150,timeout:110000});
  assert.deepEqual(report.errors,[]);
  assert.ok(await page.evaluate(h=>document.querySelector('script[type=module]').src.endsWith(h+'.js'),hash));
  await page.addStyleTag({content:'#keys,#end{display:none!important}'});
  if(trees)report.meshes=await page.evaluate(()=>{
    const {scene}=window.plains,result={};
    for(const name of ['Oak limbs','Oak sprays','Valley woodlands','Valley canopy','Pasture fir trunks','Pasture fir boughs']){
      const g=scene.getObjectByName(name).geometry,n=g.attributes.position.count;
      if(!n||Object.values(g.attributes).some(a=>a.array.some(x=>!Number.isFinite(x)))||g.index.array.some(i=>i>=n))throw Error(name);
      result[name]={vertices:n,triangles:g.index.count/3};
    }
    return result;
  });
  report.heights=await page.evaluate(()=>{
    const {ground}=window.plains.walker.world;
    return Array.from({length:77},(_,j)=>Array.from({length:35},(_,i)=>+ground(-120+i*5,-(j*5)).toFixed(4)));
  });
  for(const [name,pose] of Object.entries(shots)){
    if(quick&&['bend','high','start','down','crest'].includes(name))continue;
    const view=await page.evaluate(([x,d,yaw,pitch])=>{
      const {scene,walker:w,camera,renderer}=window.plains;
      w.place(x,-d,yaw);w.pitch=pitch;
      const time=scene.getObjectByName('Wild oats').material.uniforms.time;
      for(let i=0;i<4;i++){
        window.clock=(window.clock||performance.now()+500)+16;time.value=2.2-.016;window.advance(window.clock);
      }
      return {feet:w.feet.toArray(),eye:camera.position.toArray(),rotation:camera.quaternion.toArray(),time:time.value,
        triangles:renderer.info.render.triangles,gl:renderer.getContext().getError(),offset:Math.hypot(w.feet.x-x,w.feet.z+d)};
    },pose);
    assert.equal(view.gl,0);assert.ok(view.offset<.01,name+' blocked at '+view.feet);
    report.views[name]=view;
    await page.screenshot({path:dir+name+'.jpg',type:'jpeg',quality:96});
    console.log(name,view.triangles);
  }
  assert.deepEqual(report.errors,[]);
  if(!quick)writeFileSync(dir+'views.json',JSON.stringify(report,null,2));
  console.log(hash,dir);
  if(hash!==base&&!quick){
    const previous=JSON.parse(readFileSync(old+'views.json'));
    for(const name of Object.keys(shots))for(const key of ['feet','eye','rotation','time'])
      assert.deepEqual(report.views[name][key],previous.views[name][key],name+' '+key);
    assert.deepEqual(report.heights,previous.heights);
    report.cost=Object.fromEntries(Object.keys(shots).map(name=>[name,{
      previous:previous.views[name].triangles,current:report.views[name].triangles,
      deltaPercent:+((report.views[name].triangles/previous.views[name].triangles-1)*100).toFixed(2)
    }]));
    writeFileSync(dir+'views.json',JSON.stringify(report,null,2));
    const out=dist+'/compare/';
    mkdirSync(out,{recursive:true});
    for(const name of Object.keys(shots))for(const [tag,from] of [['before',old],['after',dir]])
      copyFileSync(from+name+'.jpg',out+album+'-'+tag+'-'+name+'.jpg');
    const template=readFileSync('AI_HANDOFF/world/plains-overlook.html','utf8');
    writeFileSync(out+album+'.html',trees?template.replaceAll('overlook-',album+'-')
      .replaceAll('从山上看田野','林带与田边的树').replace("const names={","const names={oak:'溪旁老树',stable:'马厩旁',grove:'驿舍旁',lane:'岔路边',"):template);
    const compare=await browser.newPage({viewport:{width:1440,height:900}});
    await compare.goto(site+'compare/'+album+'.html#back');
    for(const name of Object.keys(shots)){
      await compare.locator('button[value="'+name+'"]').click({timeout:3000});
      await compare.evaluate(()=>Promise.all([...document.images].map(im=>im.decode())));
      assert.ok(await compare.evaluate(key=>[...document.images].every(im=>im.naturalWidth===1440&&im.src.endsWith('-'+key+'.jpg')),name));
    }
    const slider=compare.locator('figure input');
    await slider.focus();
    for(const [key,n] of [['Home',0],['End',100]]){
      await compare.keyboard.press(key);
      assert.equal(await compare.locator('figure').evaluate(el=>el.style.getPropertyValue('--split')),n+'%');
    }
    if(process.argv.includes('--motion')){
      // Source captures come from plains-stability-clip.mjs. Share the same
      // decoded frame on both halves even after a pause, seek or loop.
      const source=h=>root+h+'/stability/';
      const [a,b]=[base,hash].map(h=>JSON.parse(readFileSync(source(h)+'walk.json')));
      const pose=f=>[...f.eye,...f.rotation,f.time];
      let maxDelta=0;
      for(const clip of [a,b]){
        assert.equal(clip.fps,30);assert.deepEqual(clip.errors,[]);
        assert.equal(clip.frames.length,330);
      }
      for(const [i,f] of a.frames.entries()){
        const g=b.frames[i];assert.equal(f.name,g.name);assert.equal(f.i,g.i);
        assert.equal(f.gl,0);assert.equal(g.gl,0);
        maxDelta=Math.max(maxDelta,...pose(f).map((x,j)=>Math.abs(x-pose(g)[j])));
      }
      assert.ok(maxDelta<1e-7);
      const pan=a.frames.filter(f=>f.name==='back').length;
      assert.equal(pan,135);assert.ok(a.frames.slice(108,243).every(f=>f.name==='back'));
      const video=out+album+'-pair.mp4';
      if(stage)execFileSync(process.env.FFMPEG_PATH||'promo/node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe',
        ['-loglevel','error','-y',...[base,hash].flatMap(h=>['-ss','3.6','-t','4.5','-i',source(h)+'walk.mp4']),
         '-filter_complex','hstack=inputs=2:shortest=1','-an','-c:v','libx264','-threads','5','-preset','veryfast',
         '-crf','15','-pix_fmt','yuv420p','-movflags','+faststart',video],{windowsHide:true});
      await slider.fill('50');
      await compare.locator('button[value="walk"]').click();
      await compare.waitForFunction(()=>document.querySelector('video').currentTime>.2);
      await compare.locator('#toggle').click();
      const decoded=await compare.locator('video').evaluate(v=>[v.videoWidth,v.videoHeight,v.duration,v.paused]);
      assert.deepEqual(decoded,[3200,900,4.5,true]);
      await compare.locator('aside input').fill('3.2');
      await compare.waitForFunction(()=>{const v=document.querySelector('video');return !v.seeking&&Math.abs(v.currentTime-3.2)<.01});
      const samples=[];
      for(const value of ['0','100','50']){
        await slider.fill(value);
        samples.push(await compare.locator('canvas').evaluate(c=>c.getContext('2d').getImageData(680,398,450,152).data.reduce((a,b)=>a+b,0)));
      }
      assert.notEqual(samples[0],samples[1]);
      await compare.screenshot({path:dir+'comparison.jpg',type:'jpeg',quality:94});
      await compare.locator('#toggle').click();
      await compare.waitForFunction(()=>document.querySelector('video').currentTime>3.35);
      await compare.locator('button[value="back"]').click();
      assert.ok(await compare.locator('video').evaluate(v=>v.paused));
      writeFileSync(dir+'motion.json',JSON.stringify({before:base,after:hash,total:a.frames.length,pan,maxDelta,decoded,samples},null,2));
    }
    await compare.setViewportSize({width:390,height:844});
    assert.ok(await compare.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    console.log('Matched poses, time,',report.heights.flat().length,'terrain samples and checked comparison page.');
  }
}finally{server?.kill();await browser.close()}
