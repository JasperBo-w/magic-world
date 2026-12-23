import {chromium} from 'playwright-core';
import {guard} from './no-pointer-lock.mjs';
import {mkdirSync,writeFileSync,readFileSync,existsSync} from 'node:fs';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import assert from 'node:assert/strict';
guard(chromium);
const root='AI_HANDOFF/evidence/pass-01/',prior=process.argv.includes('--eighth');
const out=root+(prior?'v8-clarity/':'clarity/');
if(prior)assert(!existsSync(out+'test.json'));
mkdirSync(out,{recursive:true});
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio','--ignore-gpu-blocklist','--use-angle=d3d11']});
const errors=[],report={errors};
let ff;
try{
  const page=await browser.newPage({viewport:{width:2029,height:1341}});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await page.addInitScript(()=>{
    const raf=requestAnimationFrame.bind(window);
    window.requestAnimationFrame=f=>{
      if(window.pass?.ready&&(!window.tick||window.tick===f)){window.tick=f;return 0}
      return raf(f);
    };
  });
  await page.goto('http://127.0.0.1:5552/');
  await page.waitForFunction(()=>window.tick!==undefined,null,{timeout:60000,polling:60});
  report.build=await page.locator('script[type=module]').getAttribute('src');
  assert.equal(report.build.includes('jKb6sZDG'),prior);
  report.view=await page.evaluate(()=>{
    document.querySelector('#keys').style.display='none';
    const {walker:w,camera,renderer,scene}=pass;
    window.t=1e7;
    window.step=(n=1)=>{for(let i=0;i<n;i++)tick(t+=1000/60)};
    w.place(-3.3,-15.8,Math.PI-.491);w.pitch=-.208;
    window.rig=scene.children.find(o=>o.position.x===122&&o.position.z===-213&&o.isGroup);
    window.readSize=()=>({viewport:[innerWidth,innerHeight],canvas:[renderer.domElement.width,renderer.domElement.height],target:pass.sampling??null});
    step(12);
    return {camera:camera.position.toArray(),rotation:camera.quaternion.toArray(),...readSize()};
  });
  console.log(report.build,report.view);
  await page.screenshot({path:out+'view.png'});
  await page.screenshot({path:out+'tower.png',clip:{x:665,y:140,width:800,height:710}});
  if(!prior){
    const old=JSON.parse(readFileSync(root+'v8-clarity/test.json'));
    for(const key of ['camera','rotation'])assert.deepEqual(report.view[key],old.view[key]);
    assert.deepEqual(report.view.canvas,[2029,1341]);
  }
  await page.setViewportSize({width:1440,height:810});
  await page.waitForFunction(()=>pass.renderer.domElement.width===1440,null,{polling:30});
  report.pan=await page.evaluate(()=>{
    const {camera,renderer}=pass;
    const c=document.createElement('canvas');c.width=1440;c.height=810;
    const ctx=c.getContext('2d',{willReadFrequently:true});
    const images=[];
    // Subpixel pan across the static arcades below the clock. Compare the
    // intermediate frames with the two endpoints of the same one-pixel move.
    for(let j=0;j<=8;j++){
      camera.setViewOffset(1440,810,j/8,0,1440,810);
      step();
      ctx.drawImage(renderer.domElement,0,0);
      images.push(ctx.getImageData(546,367,475,94).data);
    }
    camera.clearViewOffset();step();
    let error=0,detail=0,n=0;
    for(let k=0;k<images[0].length;k+=4){
      const value=i=>images[i][k+1];
      if(k%1900>0)detail+=Math.abs(value(0)-images[0][k-3]);
      for(let j=1;j<8;j++){
        error+=Math.abs(value(j)-(value(0)*(8-j)+value(8)*j)/8);n++;
      }
    }
    return {...readSize(),meanDeviation:error/n,horizontalContrast:detail*7/n};
  });
  console.log('pan',report.pan);
  report.rings=await page.evaluate(()=>{
    window.ringRead=()=>rig.children.map(b=>({axis:b.quaternion.toArray(),center:b.position.toArray(),spin:(b.children[0]??b).rotation.z}));
    return [ringRead()];
  });
  const ffmpeg=process.env.FFMPEG_PATH||'D:/MagicModelTools/HairDeck/.venv/Lib/site-packages/imageio_ffmpeg/binaries/ffmpeg-win-x86_64-v7.1.exe';
  ff=spawn(ffmpeg,['-loglevel','error','-y','-f','image2pipe','-vcodec','mjpeg','-framerate','30','-i','-','-an','-c:v','libx264','-threads','5','-pix_fmt','yuv420p','-crf','15','-movflags','+faststart',out+'orbit.mp4'],{windowsHide:true,stdio:['pipe','ignore','inherit']});
  for(let n=0;n<210;n++){
    const {data,rings,pose}=await page.evaluate(n=>{
      const {walker:w,renderer,camera}=pass;
      if(n>=90){
        const u=(n-90)/119,t=u*u*(3-2*u);
        w.yaw=Math.PI-.491+.113*t;w.pitch=-.208+.067*t;
      }
      if(n===90)dispatchEvent(new KeyboardEvent('keydown',{code:'KeyW'}));
      if(n===184)dispatchEvent(new KeyboardEvent('keyup',{code:'KeyW'}));
      step(2);
      return {data:renderer.domElement.toDataURL('image/jpeg',.97).split(',')[1],
        rings:(n+1)%30===0?ringRead():null,pose:[...camera.position.toArray(),...camera.quaternion.toArray()]};
    },n);
    (report.poses??=[]).push(pose);
    if(rings)report.rings.push(rings);
    const buf=Buffer.from(data,'base64');
    if(!ff.stdin.write(buf))await once(ff.stdin,'drain');
    if([0,89,152,209].includes(n))writeFileSync(out+'frame-'+n+'.jpg',buf);
  }
  ff.stdin.end();assert.equal((await once(ff,'exit'))[0],0);
  if(!prior){
    const old=JSON.parse(readFileSync(root+'v8-clarity/test.json'));
    assert.deepEqual(report.poses,old.poses);
    assert.equal(report.rings[0].length,3);
    for(let j=1;j<report.rings.length;j++){
      const moves=report.rings[j].map((a,i)=>a.spin-report.rings[j-1][i].spin);
      assert(moves[0]>.1&&moves[1]<-.1&&moves[2]>moves[0]);
    }
  }
  await page.setViewportSize({width:2560,height:1440});
  await page.waitForFunction(()=>pass.renderer.domElement.clientWidth===2560,null,{polling:30});
  report.large=await page.evaluate(()=>{step(3);return readSize()});
  if(!prior)assert.deepEqual(report.large.canvas,[2560,1440]);
  assert.deepEqual(errors,[]);
  writeFileSync(out+'test.json',JSON.stringify(report,null,2)+'\n');
  console.log('poses',report.poses.length,report.large,errors);
}finally{if(ff&&ff.exitCode===null)ff.kill();await browser.close()}
