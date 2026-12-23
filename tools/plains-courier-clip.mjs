// Record two in-game views and check the actual wing poses in bird space.
import {chromium} from 'playwright-core';
import {guard} from './no-pointer-lock.mjs';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {once} from 'node:events';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
guard(chromium);
const site='http://127.0.0.1:5553/';
const hash=readFileSync('dist-plains/index.html','utf8').match(/index-([\w-]+)\.js/)[1];
const dir='AI_HANDOFF/evidence/plains-01/'+hash+'/bird/';
mkdirSync(dir,{recursive:true});
const report={hash,errors:[],views:{},frames:0,mirrored:0,maxDifference:0,spread:[1,0]};
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio','--ignore-gpu-blocklist','--use-angle=d3d11']});
const ff=spawn(process.env.FFMPEG_PATH||'promo/node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe',
  ['-loglevel','error','-y','-f','image2pipe','-framerate','30','-vcodec','mjpeg','-i','-',
    '-an','-c:v','libx264','-threads','4','-crf','17','-pix_fmt','yuv420p','-movflags','+faststart',dir+'courier.mp4'],
  {windowsHide:true,stdio:['pipe','ignore','inherit']});
const done=once(ff,'exit');
try{
  const page=await browser.newPage({viewport:{width:1440,height:810}});
  page.on('pageerror',e=>report.errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'||/GL_(INVALID|OUT_OF_MEMORY)|NaN/.test(m.text()))report.errors.push(m.text())});
  page.on('response',r=>{if(r.status()>=400)report.errors.push(r.url())});
  await page.addInitScript(()=>{
    const raf=requestAnimationFrame.bind(window);
    window.requestAnimationFrame=fn=>window.plains?.ready?(window.advance=fn):raf(fn);
    window.step=()=>window.advance(window.clock=(window.clock??performance.now()+500)+1000/30);
  });
  for(const [name,count] of [['close',120],['bird',330]]){
    await page.goto(site+'?post='+name);
    await page.waitForFunction(()=>!!window.advance,null,{polling:100,timeout:110000});
    const entry=await page.evaluate(()=>{
      window.step();
      const {walker:w,renderer,guided,courier:c}=window.plains;
      return {js:document.querySelector('script[type=module]').src,feet:w.feet.toArray(),guided,
        nearby:c.nearby(w.feet),gl:renderer.getContext().getError()};
    });
    assert.ok(entry.js.endsWith(hash+'.js')&&entry.nearby&&entry.gl===0);
    assert.equal(entry.guided,name==='bird');report.views[name]=entry;
    for(let i=0;i<count;i++){
      if(name==='bird'&&i===21)await page.keyboard.press('e');
      const frame=await page.evaluate(()=>{
        window.step();
        const {scene,renderer,courier:c}=window.plains,root=scene.getObjectByName('Star courier');
        const right=root.getObjectByName('Right wing'),left=root.getObjectByName('Left wing');
        const a=root.position.clone(),b=a.clone();let error=0;
        const inBird=(mesh,i,p)=>root.worldToLocal(mesh.localToWorld(mesh.getVertexPosition(i,p)));
        for(let j=0;j<right.geometry.attributes.position.count;j+=301){
          inBird(right,j,a);inBird(left,j,b);b.x*=-1;error=Math.max(error,a.distanceTo(b));
        }
        return {jpeg:renderer.domElement.toDataURL('image/jpeg',.96).split(',')[1],error,elapsed:c.elapsed,
          spread:right.morphTargetInfluences.reduce((s,n)=>s+n,0)};
      });
      report.frames++;
      if(frame.elapsed>0&&frame.elapsed<8.2)report.mirrored++;
      report.maxDifference=Math.max(report.maxDifference,frame.error);
      report.spread=[Math.min(report.spread[0],frame.spread),Math.max(report.spread[1],frame.spread)];
      if(!ff.stdin.write(Buffer.from(frame.jpeg,'base64')))await once(ff.stdin,'drain');
    }
    assert.ok(await page.evaluate(guided=>{
      const {courier:c,renderer}=window.plains;
      return (guided?c.elapsed>10:c.elapsed<0)&&renderer.getContext().getError()===0;
    },entry.guided));
    if(name==='close'){
      await page.keyboard.press('e');
      assert.ok(await page.evaluate(()=>{window.step();return window.plains.courier.elapsed>0&&!window.plains.guided}));
    }
    await page.keyboard.press('r');
    entry.reset=await page.evaluate(()=>{
      window.step();const {courier:c,walker:w,guided}=window.plains;
      return c.elapsed<0&&w.feet.z===0&&guided;
    });
    assert.ok(entry.reset);assert.deepEqual(report.errors,[]);console.log(name,'OK');
  }
}finally{ff.stdin.end();await browser.close()}
assert.equal((await done)[0],0);
assert.ok(report.maxDifference<1e-7&&report.spread[0]===0&&report.spread[1]>.999&&report.mirrored>=245);
writeFileSync(dir+'motion.json',JSON.stringify(report,null,2));console.log(report);
