import {chromium} from 'playwright-core';
import {guard} from './no-pointer-lock.mjs';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {once} from 'node:events';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
guard(chromium);
const site='http://127.0.0.1:5553/';
const hash=readFileSync('dist-plains/index.html','utf8').match(/index-([\w-]+)\.js/)[1];
const dir='AI_HANDOFF/evidence/plains-01/'+hash+'/climb/';
mkdirSync(dir,{recursive:true});
const report={hash,errors:[],views:[],frames:0,rate:30};
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio','--ignore-gpu-blocklist','--use-angle=d3d11']});
const ff=spawn(process.env.FFMPEG_PATH||'promo/node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe',
  ['-loglevel','error','-y','-f','image2pipe','-framerate','30','-vcodec','mjpeg','-i','-',
    '-an','-c:v','libx264','-threads','4','-crf','18','-pix_fmt','yuv420p','-movflags','+faststart',dir+'climb.mp4'],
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
  });
  await page.goto(site+'?climb');
  await page.waitForFunction(()=>!!window.advance,null,{polling:100,timeout:110000});
  assert.ok(await page.evaluate(h=>document.querySelector('script[type=module]').src.endsWith(h+'.js'),hash));
  await page.keyboard.down('Shift');
  let pause=null,end=null,third=false;
  for(let i=0;i<1260;i++){
    if(i===18)await page.keyboard.down('w');
    if(pause!==null){
      if(i===pause+5)await page.keyboard.down('q');
      if(i===pause+86)await page.keyboard.up('q');
      if(i===pause+111)await page.keyboard.down('w');
    }
    const frame=await page.evaluate(()=>{
      window.advance(window.clock=(window.clock??performance.now()+500)+1000/30);
      const {renderer,walker:w,climb:c,camera,third}=window.plains;
      return {jpeg:renderer.domElement.toDataURL('image/jpeg',.94).split(',')[1],third,feet:w.feet.toArray(),
        eye:camera.position.toArray(),s:c.progress,landing:c.summit,gl:renderer.getContext().getError()};
    });
    assert.equal(frame.gl,0);
    const {jpeg,...state}=frame;
    if(!ff.stdin.write(Buffer.from(jpeg,'base64')))await once(ff.stdin,'drain');
    if(i%30===0)report.views.push({i,...state});
    report.frames++;
    if(!third&&frame.s>39&&frame.s<44){await page.keyboard.press('v');third=true}
    if(third&&frame.s>88){await page.keyboard.press('v');third=false}
    if(pause===null&&frame.s>=115.56){pause=i;await page.keyboard.up('w');console.log('overlook',i)}
    if(end===null&&frame.s>frame.landing-.06){end=i;await page.keyboard.up('w');console.log('gate',i)}
    if(end&&i-end>=94)break;
  }
  assert.ok(pause&&end);assert.deepEqual(report.errors,[]);
}finally{ff.stdin.end();await browser.close()}
assert.equal((await done)[0],0);
writeFileSync(dir+'film.json',JSON.stringify(report,null,2));console.log(hash,report.frames,'frames');
