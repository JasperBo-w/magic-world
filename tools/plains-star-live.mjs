// Check normal rAF timing separately from deterministic lab captures.
import {chromium} from 'playwright-core';
import {guard} from './no-pointer-lock.mjs';
import assert from 'node:assert/strict';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
guard(chromium);
const hash=readFileSync('dist-plains/index.html','utf8').match(/index-([\w-]+)\.js/)[1];
const site='http://127.0.0.1:5553/',dir='AI_HANDOFF/evidence/plains-01/'+hash+'/star/';
mkdirSync(dir,{recursive:true});
const result={hash,site,viewport:{width:1280,height:720},errors:[]};
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio','--ignore-gpu-blocklist','--use-angle=d3d11']});
try{
  const page=await browser.newPage({viewport:result.viewport});
  page.on('pageerror',e=>result.errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'||/GL_(INVALID|OUT_OF_MEMORY)|NaN/.test(m.text()))result.errors.push(m.text())});
  page.on('response',r=>{if(r.status()>=400)result.errors.push(r.url())});
  await page.goto(site+'first-star.html');
  await page.waitForFunction(()=>document.querySelector('video').readyState>=2);
  result.movie=await page.evaluate(async()=>{
    const video=document.querySelector('video');
    video.muted=true;await video.play();
    if(video.currentTime<.1)await new Promise(resolve=>video.ontimeupdate=resolve);
    const start=video.currentTime;
    video.currentTime=9;await new Promise(resolve=>video.onseeked=resolve);video.pause();
    return {start,seek:video.currentTime,duration:video.duration,width:video.videoWidth,height:video.videoHeight,error:video.error};
  });
  assert.ok(result.movie.start>0&&Math.abs(result.movie.duration-15.2)<.15&&result.movie.seek>=9&&!result.movie.error);
  const approach=process.argv.includes('--approach');
  await page.goto(site+(approach?'?climb=gate&letter':'?climb=bridge&star'));
  await page.waitForFunction(()=>window.plains?.ready,null,{timeout:120000});
  assert.ok(await page.evaluate(h=>document.querySelector('script[type=module]').src.endsWith(h+'.js'),hash));
  result.gpu=await page.evaluate(()=>{
    const gl=plains.renderer.getContext(),d=gl.getExtension('WEBGL_debug_renderer_info');
    return d?gl.getParameter(d.UNMASKED_RENDERER_WEBGL):'not reported';
  });
  // Arm the clock before each key. Starting after the keydown loses the
  // first audio setup, shader link or texture upload we're trying to measure.
  async function sample(ms,trigger){
    await page.evaluate(ms=>new Promise(armed=>{
      const frames=[];let start,last;
      const {walker,renderer,watch}=plains;
      const a=walker.feet.clone(),programs=renderer.info.programs.length;
      window.measured=new Promise(resolve=>{
        function next(){
          const t=performance.now();
          if(!start){start=t;armed()}
          if(last)frames.push(t-last);
          last=t;
          if(t-start<ms)return requestAnimationFrame(next);
          frames.sort((a,b)=>a-b);
          resolve({frames:frames.length,elapsed:t-start,meanFPS:1000*frames.length/(t-start),
            medianMs:frames[Math.floor(frames.length*.5)],p95ms:frames[Math.floor(frames.length*.95)],maxMs:frames.at(-1),
            over50:frames.filter(t=>t>50).length,newPrograms:renderer.info.programs.length-programs,
            distance:a.distanceTo(walker.feet),phase:watch.phase,draws:renderer.info.render.calls,
            triangles:renderer.info.render.triangles,gl:renderer.getContext().getError()});
        }
        requestAnimationFrame(next);
      });
    }),ms);
    if(trigger)await trigger();
    return page.evaluate(()=>window.measured);
  }
  const key=k=>page.keyboard.press(k);
  if(approach){
    await page.keyboard.down('w');
    await page.waitForFunction(()=>plains.climb.progress>=plains.climb.summit-.04);
    await page.keyboard.up('w');await page.waitForTimeout(400);await key('e');
    await page.waitForFunction(()=>plains.courier.state==='reading');
    await page.waitForTimeout(940);await key('e');
    await page.waitForFunction(()=>plains.courier.replyTime>5.4);
  }
  await page.waitForTimeout(1000);result.day=await sample(2100);
  result.dusk=await sample(3600,()=>key('f'));
  await page.locator('#star-name').fill('晚风');await page.waitForTimeout(500);
  result.ink=await sample(1850,()=>key('Enter'));
  result.chart=await sample(2300);
  assert.equal(result.chart.phase,'chart');assert.equal(result.chart.distance,0);
  result.return=await sample(1150,()=>key('Escape'));
  assert.equal(result.return.phase,'off');assert.equal(result.return.distance,0);
  result.descent=await sample(4600,()=>page.keyboard.down('s'));await page.keyboard.up('s');
  assert.ok(result.descent.distance>12);
  await key('i');await page.waitForTimeout(860);
  assert.ok((await page.locator('#star-inscription').textContent()).includes('晚风'));
  await key('Escape');await key('r');await page.waitForTimeout(230);
  assert.equal(await page.evaluate(()=>plains.watch.name),'');
  for(const r of [result.day,result.dusk,result.ink,result.chart,result.return,result.descent])assert.equal(r.gl,0);
  assert.deepEqual(result.errors,[]);console.log(result);
}finally{
  writeFileSync(dir+(process.argv.includes('--approach')?'timing-approach.json':'timing-direct.json'),JSON.stringify(result,null,2));await browser.close();
}
