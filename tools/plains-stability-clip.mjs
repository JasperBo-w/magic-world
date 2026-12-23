// Capture the same free walk, moving viewpoint and hilltop pan on each build.
import {chromium} from 'playwright-core';
import {guard} from './no-pointer-lock.mjs';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {once} from 'node:events';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
import {walkLine,stops} from '../src/plains/climb-route.js';
guard(chromium);
const stage=process.argv.includes('--stage'),dist=stage?'node_modules/.cache/plains-preview':'dist-plains';
const hash=readFileSync(dist+'/index.html','utf8').match(/index-([\w-]+)\.js/)[1];
const dir='AI_HANDOFF/evidence/plains-01/'+hash+'/stability/';
const site='http://127.0.0.1:'+(stage?15554:5553)+'/';
mkdirSync(dir,{recursive:true});
const report={hash,errors:[],fps:30,frames:[]};
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio','--ignore-gpu-blocklist','--use-angle=d3d11']});
const ff=spawn(process.env.FFMPEG_PATH||'promo/node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe',
  ['-loglevel','error','-y','-f','image2pipe','-framerate','30','-vcodec','mjpeg','-i','-',
    '-an','-c:v','libx264','-threads','4','-crf','15','-preset','veryfast','-pix_fmt','yuv420p','-movflags','+faststart',dir+'walk.mp4'],
  {windowsHide:true,stdio:['pipe','ignore','inherit']});
const done=once(ff,'exit');
let server;
try{
  if(stage){
    server=spawn(process.execPath,['tools/serve.mjs',dist,'15554'],{windowsHide:true});
    await Promise.race([once(server.stdout,'data'),once(server,'exit').then(()=>{throw Error('Port in use')})]);
  }
  const page=await browser.newPage({viewport:{width:1600,height:900}});
  page.on('pageerror',e=>report.errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'||/GL_(INVALID|OUT_OF_MEMORY)|NaN/.test(m.text()))report.errors.push(m.text())});
  page.on('response',r=>{if(r.status()>=400)report.errors.push(r.url())});
  await page.addInitScript(()=>{
    const raf=requestAnimationFrame.bind(window);
    window.requestAnimationFrame=fn=>window.plains?.ready?(window.advance=fn):raf(fn);
  });
  await page.goto(site+'?post=corner');
  await page.waitForFunction(()=>!!window.advance,null,{polling:150,timeout:110000});
  assert.ok(await page.evaluate(h=>document.querySelector('script[type=module]').src.endsWith(h+'.js'),hash));
  await page.keyboard.press('a');
  const high=walkLine(stops.view);
  const shots=[
    ['inn',[-31.117,296.701,Math.PI+Math.atan2(4.417,.47),-.368],108],
    ['back',[high.x,high.d,2*Math.PI+.006,.39],135],
    ['trail',[0,0,Math.PI,.051],87]
  ];
  for(const [name,pose,n] of shots){
    await page.evaluate(([x,d,angle,pitch])=>{
      const {walker:w,scene}=plains;
      w.place(x,-d,angle);w.pitch=pitch;w.stride=0;
      scene.getObjectByName('Wild oats').material.uniforms.time.value=2.2;
      window.advance(window.clock=(window.clock??performance.now()+500)+1000/30);
    },pose);
    for(let i=0;i<n;i++){
      if(name==='inn'){
        if(i===7||i===91)await page.keyboard.down('a');
        if(i===22||i===102)await page.keyboard.up('a');
        if(i===46)await page.keyboard.down('d');
        if(i===74)await page.keyboard.up('d');
      }
      if(name==='trail'&&i===1)await page.keyboard.down('w');
      const frame=await page.evaluate(([name,i,n])=>{
        const {walker:w,renderer:r,camera:c,scene}=plains;
        if(name==='back'){
          const t=i/(n-1);
          w.yaw=Math.PI*2+.006+.59*Math.sin(2*Math.PI*t)**3;
          w.pitch=.39+.079*Math.sin(Math.PI*t)**2;
        }
        if(name==='inn')w.yaw=Math.PI+Math.atan2(w.feet.x+35.534,297.171+w.feet.z);
        window.advance(window.clock+=1000/30);
        return {image:r.domElement.toDataURL('image/jpeg',.97).split(',')[1],name,i,eye:c.position.toArray(),
          rotation:c.quaternion.toArray(),gl:r.getContext().getError(),time:scene.getObjectByName('Wild oats').material.uniforms.time.value};
      },[name,i,n]);
      assert.equal(frame.gl,0);
      const {image,...data}=frame;
      const bytes=Buffer.from(image,'base64');
      if(!ff.stdin.write(bytes))await once(ff.stdin,'drain');
      if(i%24===0)writeFileSync(dir+name+'-'+i+'.jpg',bytes);
      report.frames.push(data);
    }
    if(name==='trail')await page.keyboard.up('w');
    console.log(hash,name,n,'frames');
  }
  assert.deepEqual(report.errors,[]);
}finally{ff.stdin.end();server?.kill();await browser.close()}
assert.equal((await done)[0],0);
writeFileSync(dir+'walk.json',JSON.stringify(report,null,2));
console.log('Captured',hash,report.frames.length);
