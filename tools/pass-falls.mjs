import {chromium} from 'playwright-core';
import {guard} from './no-pointer-lock.mjs';
import {mkdirSync,writeFileSync,readFileSync,existsSync} from 'node:fs';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {build} from 'vite';
import {resolve} from 'node:path';
guard(chromium);
const root='AI_HANDOFF/evidence/pass-01/',before=process.argv.includes('--before'),inspect=process.argv.includes('--inspect');
const out=root+(inspect?'falls-inspect/':before?'v8-falls/':'falls/');
if(before&&!inspect)assert(!existsSync(out+'test.json'));
mkdirSync(out,{recursive:true});
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio','--ignore-gpu-blocklist','--use-angle=d3d11']});
const errors=[],report={errors,views:{},poses:[]};
let ff;
try{
  const page=await browser.newPage({viewport:{width:1440,height:810}});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text())}});
  await page.addInitScript(()=>{
    const raf=requestAnimationFrame.bind(window);
    window.requestAnimationFrame=f=>{
      if(window.pass?.ready&&(!window.tick||window.tick===f)){window.tick=f;return 0}
      return raf(f);
    };
  });
  if(inspect&&!before){
    const bundle=await build({root:resolve('src/pass'),configFile:false,publicDir:false,base:'./',logLevel:'error',
      build:{write:false,outDir:resolve('dist-pass'),target:'es2022',assetsInlineLimit:0}});
    const files=new Map(bundle.output.map(f=>['/'+f.fileName,f]));
    await page.route('**/*',route=>{
      const path=new URL(route.request().url()).pathname;
      const f=files.get(path==='/'?'/index.html':path);
      if(f&&(path==='/'||path.endsWith('.js')))return route.fulfill({
        body:f.code??f.source,contentType:path==='/'?'text/html':'text/javascript'});
      return route.continue();
    });
  }
  await page.goto('http://127.0.0.1:5552/?first');
  await page.waitForFunction(()=>window.tick!==undefined,null,{timeout:60000,polling:60});
  report.build=await page.locator('script[type=module]').getAttribute('src');
  if(!inspect)assert.equal(report.build.includes('pt_mZPjH'),before);
  await page.evaluate(()=>{
    document.querySelector('#keys').style.display='none';
    window.t=1e7;
    window.step=(n=1)=>{for(let i=0;i<n;i++)tick(t+=1000/60)};
    const {walker:w,camera:c}=pass;
    window.pose=()=>[...w.feet.toArray(),...c.position.toArray(),...c.quaternion.toArray(),c.zoom];
    window.setView=(bearing,pitch,zoom)=>{
      w.place(-1.92,-18,Math.PI-bearing);w.pitch=pitch;
      c.zoom=zoom;c.updateProjectionMatrix();step(6);return pose();
    };
  });
  for(const [name,...p] of [['wide',.61,.025,1],['lip',.843,.002,5.5],['falls',.843,.094,2.73]]){
    report.views[name]=await page.evaluate(p=>setView(...p),p);
    await page.screenshot({path:out+name+'.png'});
  }
  console.log(report.build,report.views.falls);
  if(!inspect){
    const ffmpeg=process.env.FFMPEG_PATH||'D:/MagicModelTools/HairDeck/.venv/Lib/site-packages/imageio_ffmpeg/binaries/ffmpeg-win-x86_64-v7.1.exe';
    ff=spawn(ffmpeg,['-loglevel','error','-y','-f','image2pipe','-vcodec','mjpeg','-framerate','30','-i','-','-an','-c:v','libx264','-threads','5','-pix_fmt','yuv420p','-crf','14','-movflags','+faststart',out+'falls.mp4'],{windowsHide:true,stdio:['pipe','ignore','inherit']});
    for(let n=0;n<210;n++){
      const {data,position}=await page.evaluate(n=>{
        const {walker:w,renderer,camera}=pass;
        const u=Math.max(0,(n-89)/120),s=u*u*(3-2*u);
        if(n===90)dispatchEvent(new KeyboardEvent('keydown',{code:'KeyW'}));
        if(n===134)dispatchEvent(new KeyboardEvent('keyup',{code:'KeyW'}));
        w.yaw=Math.PI-.843+.13*s;w.pitch=.094-.075*s;
        camera.zoom=2.73-1.73*s;camera.updateProjectionMatrix();step(2);
        return {data:renderer.domElement.toDataURL('image/jpeg',.975).split(',')[1],position:pose()};
      },n);
      report.poses.push(position);
      const buf=Buffer.from(data,'base64');
      if(!ff.stdin.write(buf))await once(ff.stdin,'drain');
      if([0,89,145,209].includes(n))writeFileSync(out+'frame-'+n+'.jpg',buf);
    }
    ff.stdin.end();assert.equal((await once(ff,'exit'))[0],0);
    assert(report.poses.at(-1)[2]<-20);
    if(!before){
      const old=JSON.parse(readFileSync(root+'v8-falls/test.json'));
      for(const key of ['views','poses'])assert.deepEqual(report[key],old[key]);
    }
    assert.deepEqual(errors,[]);
    writeFileSync(out+'test.json',JSON.stringify(report,null,2)+'\n');
    console.log(report.poses.length,report.poses.at(-1),errors);
  }
}finally{if(ff&&ff.exitCode===null)ff.kill();await browser.close()}

