// Real scene, fixed animation. A sub-millimetre camera shift exposes competing
// surfaces. A 1-pixel pan in eighths measures shimmer across a moving edge.
import {chromium} from 'playwright-core';
import {guard} from './no-pointer-lock.mjs';
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs';
import {once} from 'node:events';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
import {walkLine,stops,sight} from '../src/plains/climb-route.js';
guard(chromium);
const stage=process.argv.includes('--stage'),quick=process.argv.includes('--quick');
const fallback=process.argv.includes('--fallback'),wide=process.argv.includes('--wide');
const dist=stage?'node_modules/.cache/plains-preview':'dist-plains';
const hash=readFileSync(dist+'/index.html','utf8').match(/index-([\w-]+)\.js/)[1];
const path='AI_HANDOFF/evidence/plains-01/'+hash+'/stability/'+(fallback?'fallback/':wide?'wide/':'');
const site='http://127.0.0.1:'+(stage?15553:5553)+'/';
const report={hash,errors:[],views:{}};
mkdirSync(path,{recursive:true});
const look=(x,d,u,v,pitch)=>[x,d,Math.PI+Math.atan2(x-u,v-d),pitch];
const atInn=(u,z)=>[-40.35+u*Math.cos(.82)-z*Math.sin(.82),296.7+u*Math.sin(.82)+z*Math.cos(.82)];
const high=walkLine(stops.view),steps=walkLine(stops.steps),v=sight(stops.steps);
const shots=wide?{
  facade:look(-31.117,296.701,-35.534,297.171,-.368),
  corner:look(...atInn(7.42,-6.12),...atInn(4.03,-3.2),-.484),
  back:[high.x,high.d,Math.PI*2+.006,.39]
}:{
  corner:look(...atInn(7.42,-6.12),...atInn(4.03,-3.2),-.484),
  back:[high.x,high.d,Math.PI*2+.006,.39],
  slope:[high.x,high.d,Math.PI*2+.697,.524],
  inn:look(-31.6,285.8,-40,297.4,-.19),
  porch:look(-34.35,291.5,-40.35,296.7,-.116),
  rear:look(-47.9,302.8,-40.35,296.7,-.282),
  stable:look(-29,288,-21,297.4,-.046),
  east:look(-77.1,123.2,-82,130,-.166),
  west:look(-103,125,-99,133,-.128),
  steps:[steps.x,steps.d,v.yaw,v.pitch],
  crest:look(10.3,197,-90,126,.14),
  start:[0,0,Math.PI,.051]
};
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio','--ignore-gpu-blocklist','--use-angle=d3d11']});
let server;
try{
  if(stage){
    server=spawn(process.execPath,['tools/serve.mjs',dist,'15553'],{windowsHide:true});
    await Promise.race([once(server.stdout,'data'),once(server,'exit').then(()=>{throw Error('Port in use')})]);
  }
  const page=await browser.newPage({viewport:wide?{width:2088,height:990}:{width:1440,height:810}});
  page.on('pageerror',e=>{report.errors.push(e.message);console.error(e.message)});
  page.on('console',m=>{if(m.type()==='error'||/GL_(INVALID|OUT_OF_MEMORY)|NaN/.test(m.text())){
    report.errors.push(m.text());console.error(m.text().slice(0,2000));
  }});
  page.on('response',r=>{if(r.status()>=400)report.errors.push(r.url())});
  await page.addInitScript(fallback=>{
    if(fallback){
      const gl=WebGL2RenderingContext.prototype,get=gl.getExtension;
      gl.getExtension=function(name){return name==='EXT_clip_control'?null:get.call(this,name)};
    }
    const raf=requestAnimationFrame.bind(window);
    window.requestAnimationFrame=fn=>window.plains?.ready?(window.advance=fn):raf(fn);
  },fallback);
  await page.goto(site);
  await page.waitForFunction(()=>!!window.advance||document.querySelector('#load')?.textContent.includes('失败'),null,{polling:150,timeout:110000});
  assert.deepEqual(report.errors,[]);
  assert.ok(await page.evaluate(h=>document.querySelector('script[type=module]').src.endsWith(h+'.js'),hash));
  await page.keyboard.press('a');
  report.sampling=await page.evaluate(()=>window.plains.sampling);
  if(fallback)assert.equal(report.sampling.reversed,false);
  console.log(hash,report.sampling);
  for(const [name,pose] of Object.entries(shots)){
    const {view,still,diff}=await page.evaluate(([[x,d,yaw,pitch],quick])=>{
      const {scene,walker:w,camera:c,renderer:r}=window.plains;
      w.place(x,-d,yaw);w.pitch=pitch;
      const time=scene.getObjectByName('Wild oats').material.uniforms.time;
      const render=r.render.bind(r);let quad,screen,target;
      r.render=(o,cam)=>{
        if(o===scene&&cam===c)target=r.getRenderTarget();
        if(o.material?.uniforms?.depthTex){quad=o;screen=cam}
        render(o,cam);
      };
      for(let i=0;i<3;i++){
        window.clock=(window.clock||performance.now()+500)+16;time.value=2.2-.016;window.advance(window.clock);
      }
      r.render=render;
      const canvas=document.createElement('canvas'),W=canvas.width=r.domElement.width,H=canvas.height=r.domElement.height;
      const ctx=canvas.getContext('2d',{willReadFrequently:true});
      const origin=c.position.clone(),triangles=r.info.render.triangles;
      function frame(dx,pan=0){
        c.position.copy(origin);c.position.x+=dx;c.setViewOffset(W,H,pan,0,W,H);
        r.setRenderTarget(target);render(scene,c);r.setRenderTarget(null);render(quad,screen);
        ctx.drawImage(r.domElement,0,0);return ctx.getImageData(0,0,W,H).data;
      }
      const a=frame(0),still=canvas.toDataURL('image/jpeg',.96),delta=new Uint8Array(W*H);
      let over=0,total=0,err=0,big=0;
      if(!quick){
        for(let i=1;i<=5;i++){
          const f=frame(i*.0001);
          for(let j=0;j<delta.length;j++){
            const k=j*4+1;delta[j]=Math.max(delta[j],Math.abs(f[k]-a[k]));
          }
        }
        const last=frame(0,1);
        for(let i=1;i<8;i++){
          const f=frame(0,i/8);
          for(let k=1;k<a.length;k+=4){
            const e=Math.abs(f[k]-((8-i)*a[k]+i*last[k])/8);
            err+=e;big+=e>30;
          }
        }
      }
      c.clearViewOffset();c.position.copy(origin);
      const img=ctx.createImageData(W,H);
      for(let j=0;j<delta.length;j++){
        const k=j*4;total+=delta[j];over+=delta[j]>20;
        img.data[k]=img.data[k+1]=img.data[k+2]=delta[j]*7;img.data[k+3]=255;
      }
      ctx.putImageData(img,0,0);
      return {view:{eye:origin.toArray(),rotation:c.quaternion.toArray(),time:time.value,triangles,gl:r.getContext().getError(),
        over,mean:total/(W*H),panError:err/(W*H*7),largePanErrors:big},still,diff:quick?null:canvas.toDataURL()};
    },[pose,quick]);
    assert.equal(view.gl,0);
    if(quick)for(const k of ['over','mean','largePanErrors','panError'])delete view[k];
    report.views[name]=view;
    console.log(name,view.over,view.largePanErrors,view.panError?.toFixed(3),view.triangles);
    for(const [file,data] of [[name+'.jpg',still],[name+'-diff.png',diff]])if(data)
      writeFileSync(path+file,Buffer.from(data.split(',')[1],'base64'));
  }
  assert.deepEqual(report.errors,[]);
  writeFileSync(path+(quick?'quick':'test')+'.json',JSON.stringify(report,null,2));
}finally{server?.kill();await browser.close()}
