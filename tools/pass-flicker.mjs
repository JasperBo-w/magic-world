// Freeze the scene at each viewpoint, then move the camera 0.1–0.5 mm.
// "over" counts pixels whose green channel changes by >20/255 at least
// once. Close vegetation can move visibly, so compare each view separately.
// The second test pans by 1 pixel in eighths and measures interpolation error.
import {build as compile} from 'vite';
import {resolve} from 'node:path';
import {chromium} from 'playwright-core';
import {guard} from './no-pointer-lock.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
guard(chromium);
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio','--ignore-gpu-blocklist','--use-angle=d3d11']});
try{
 const page=await browser.newPage({viewport:{width:1440,height:810}});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text())}});
 const fallback=process.argv.includes('--fallback');
 await page.addInitScript(fallback=>{
   if(fallback){
     const gl=WebGL2RenderingContext.prototype,get=gl.getExtension;
     gl.getExtension=function(name){return name==='EXT_clip_control'?null:get.call(this,name)};
   }
   const raf=requestAnimationFrame.bind(window);
   window.requestAnimationFrame=f=>{if(window.pass?.ready&&(!window.tick||window.tick===f)){window.tick=f;return 0}return raf(f)};
 },fallback);
  if(process.argv.includes('--inspect')){
    const bundle=await compile({root:resolve('src/pass'),configFile:false,publicDir:false,base:'./',logLevel:'error',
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
 const build=await page.locator('script[type=module]').getAttribute('src');
 const out='AI_HANDOFF/evidence/pass-01/flicker/'+(fallback?'fallback-':'')+build.split('index-')[1].split('.')[0]+'/';
 mkdirSync(out,{recursive:true});
 const report={build,errors,views:{}};
 report.info=await page.evaluate(()=>{
   const {renderer:r}=pass,gl=r.getContext();
   window.time=1e7;
   return {sampling:pass.sampling,clip:!!gl.getExtension('EXT_clip_control'),floatSamples:[...gl.getInternalformatParameter(gl.RENDERBUFFER,gl.DEPTH_COMPONENT32F,gl.SAMPLES)]};
 });
 if(fallback)assert.equal(report.info.sampling.reversed,false);
 console.log(build,report.info);
 for(const [name,x,z,b,pitch,zoom] of [['city',-3.3,-15.8,.491,-.208,1],['bridge',-1.8,-17.6,.36,.134,1],['gate',-8.27,-36,-.192,-.217,1],['path',0,1.98,0,.28,1],['windows',-5.5,-24,.55,-.093,2.91]]){
  const {view,still,diff}=await page.evaluate(([x,z,b,pitch,zoom])=>{
   const {camera:c,walker:w,renderer:r,scene}=pass;
   w.place(x,z,Math.PI-b);w.pitch=pitch;c.zoom=zoom;c.updateProjectionMatrix();
   // Capture the two real passes once. Replay them without advancing animation.
   const render=r.render.bind(r);let quad,screen,target;
   r.render=(o,cam)=>{if(o===scene)target=r.getRenderTarget();else {quad=o;screen=cam}render(o,cam)};
   tick(time+=1000/60);r.render=render;
   const canvas=document.createElement('canvas'),W=canvas.width=1440,H=canvas.height=810;
   const ctx=canvas.getContext('2d',{willReadFrequently:true});
   const origin=c.position.clone();
   function frame(dx,pan=0){
     c.position.copy(origin);c.position.x+=dx;c.setViewOffset(W,H,pan,0,W,H);
     r.setRenderTarget(target);render(scene,c);r.setRenderTarget(null);render(quad,screen);
     ctx.drawImage(r.domElement,0,0);return ctx.getImageData(0,0,W,H);
   }
   const a=frame(0),still=canvas.toDataURL('image/jpeg',.95),d=ctx.createImageData(W,H);
   const samples=[.0001,.0002,.0003,.0004,.0005].map(x=>frame(x));
   const pan=Array.from({length:9},(_,j)=>frame(0,j/8));
   c.clearViewOffset();c.position.copy(origin);
   let max=0,over=0,total=0,err=0,sharp=0,big=0;
   for(let k=1;k<a.data.length;k+=4){
     let delta=0;
     for(const f of samples)delta=Math.max(delta,Math.abs(f.data[k]-a.data[k]));
     d.data[k-1]=d.data[k]=d.data[k+1]=delta*6;d.data[k+2]=255;
     max=Math.max(max,delta);over+=delta>20;total+=delta;
     for(let j=1;j<8;j++){
       const e=Math.abs(pan[j].data[k]-((8-j)*pan[0].data[k]+j*pan[8].data[k])/8);
       err+=e;big+=e>30;
     }
     if(k% (W*4)>1)sharp+=Math.abs(a.data[k]-a.data[k-4]);
   }
   ctx.putImageData(d,0,0);
   return {view:{max,over,mean:total/(W*H),panError:err/(W*H*7),largePanErrors:big,contrast:sharp/(W*H)},still,diff:canvas.toDataURL()};
  },[x,z,b,pitch,zoom]);
  assert(view.contrast>0 && Number.isFinite(view.panError),name+' failed to render');
  report.views[name]=view;console.log(name,view);
  for(const [file,data] of [[name+'.jpg',still],[name+'-diff.png',diff]])writeFileSync(out+file,Buffer.from(data.split(',')[1],'base64'));
 }
 assert.deepEqual(errors,[]);writeFileSync(out+'test.json',JSON.stringify(report,null,2));
}finally{await browser.close()}
