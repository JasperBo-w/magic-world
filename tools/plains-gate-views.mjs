import {chromium} from 'playwright-core';
import {guard} from './no-pointer-lock.mjs';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {deck,gateT,limit} from '../src/plains/viaduct-route.js';
import {at,summit} from '../src/plains/climb-route.js';
guard(chromium);
const stage=process.argv.includes('--stage');
const dist=stage?'node_modules/.cache/plains-preview':'dist-plains';
const hash=readFileSync(dist+'/index.html','utf8').match(/index-([\w-]+)\.js/)[1];
const root='AI_HANDOFF/evidence/plains-01/',base='QvgEKS6k';
const dir=root+hash+'/gates/'+(stage?'stage/':'live/');
const site='http://127.0.0.1:'+(stage?15574:5553)+'/';
mkdirSync(dir,{recursive:true});
const report={hash,views:{},errors:[]},shots=[];
function aim(name,[x,,d],[u,,v],pitch){
  shots.push([name,x,d,Math.PI+Math.atan2(x-u,v-d),pitch]);
}
const road=s=>{const {x,y,d}=at(summit-s);return [x,y,d]};
aim('gate',road(14.8),road(4),-.26);
aim('passage',road(5.3),road(0),-.29);
aim('inner',road(4.3),[-22,0,361],-.1);
aim('front-left',road(7.5),[-22,0,358],.47);
aim('front-right',road(7.5),[-13,0,357],.49);
aim('inside-left',road(4.2),[-21,0,358],.57);
aim('inside-right',road(4.2),[-13,0,358],.57);
aim('turn',road(5.5),deck(1),.51);
aim('crest',road(9.9),road(4),.36);
aim('west',road(.12),[-24,0,367],.28);
aim('north',road(.12),[-17,0,370],.53);
aim('south',road(.12),[-17,0,360],-.36);
aim('foot',road(.12),[-15,0,362],.77);
aim('departure',road(0),deck(24),-.034);
aim('seam',deck(2),road(1.7),.65);
aim('reverse',deck(4,-1.22),road(4),-.24);
aim('pole',deck(3,1.3),deck(2,3.2),-.71);
aim('post',deck(4,-.83),deck(1,3.2),.27);
aim('rear',deck(10,-1.4),road(4),-.19);
aim('return',deck(24),road(4),-.1);
aim('ledge',deck(7,-1.2),[-19,0,371],.54);
aim('rose',deck(165),deck(gateT),-.178);
aim('cliff',deck(175,-1.15),deck(gateT,-14),.26);
aim('towers',deck(182),deck(gateT),-.448);
aim('jamb',deck(189,1),deck(gateT,4.1),-.08);
aim('threshold',deck(limit),deck(gateT),.54);
aim('doors',deck(limit),deck(gateT),-.21);
aim('rail',deck(limit,-1),deck(gateT-3,-5),.55);
let server,browser;
try{
  if(stage){
    server=spawn(process.execPath,['tools/serve.mjs',dist,'15574'],{windowsHide:true});
    await Promise.race([once(server.stdout,'data'),once(server,'exit').then(()=>{throw Error('Stage port busy')})]);
  }
  browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio','--ignore-gpu-blocklist','--use-angle=d3d11']});
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  page.on('pageerror',e=>{report.errors.push(e.message);console.error(e.message)});
  page.on('console',m=>{if(m.type()==='error'||/GL_(INVALID|OUT_OF_MEMORY)|NaN/.test(m.text())){
    report.errors.push(m.text());console.error(m.text().slice(0,600));
  }});
  page.on('response',r=>{if(r.status()>=400)report.errors.push(r.url())});
  await page.addInitScript(()=>{
    const raf=requestAnimationFrame.bind(window);
    window.requestAnimationFrame=fn=>window.plains?.ready?(window.advance=fn):raf(fn);
  });
  await page.goto(site+'?climb=bridge');
  await page.waitForFunction(()=>!!window.advance||document.querySelector('#load')?.textContent.includes('失败'),null,{polling:150,timeout:110000});
  assert.deepEqual(report.errors,[]);
  assert.ok(await page.evaluate(h=>document.querySelector('script[type=module]').src.endsWith(h+'.js'),hash));
  await page.addStyleTag({content:'#keys,#end{display:none!important}'});
  await page.keyboard.press('a');
  for(const [name,...pose] of shots){
    const view=await page.evaluate(([x,d,yaw,pitch])=>{
      const {scene,walker:w,camera,renderer}=plains;
      w.place(x,-d,yaw);w.pitch=pitch;
      const time=scene.getObjectByName('Wild oats').material.uniforms.time;
      for(let i=0;i<4;i++){
        window.clock=(window.clock||performance.now()+500)+16;time.value=2.2-.016;window.advance(window.clock);
      }
      const p=document.createElement('canvas'),ctx=p.getContext('2d');
      p.width=1280;p.height=720;ctx.drawImage(renderer.domElement,0,0);
      const data=ctx.getImageData(0,0,p.width,p.height).data;
      let white=0;
      for(let i=0;i<data.length;i+=4)if(data[i]>245&&data[i+1]>234&&data[i+2]>199)white++;
      return {feet:w.feet.toArray(),eye:camera.position.toArray(),rotation:camera.quaternion.toArray(),time:time.value,
        white,triangles:renderer.info.render.triangles,gl:renderer.getContext().getError(),offset:Math.hypot(w.feet.x-x,w.feet.z+d)};
    },pose);
    assert.equal(view.gl,0);report.views[name]=view;
    console.log(name,view.offset.toFixed(3),view.white);
    await page.screenshot({path:dir+name+'.jpg',type:'jpeg',quality:95});
  }
  assert.deepEqual(report.errors,[]);
  if(hash!==base){
    const old=JSON.parse(readFileSync(root+base+'/gates/live/views.json'));
    for(const [name] of shots){
      const current=report.views[name],previous=old.views[name];
      for(const key of ['rotation','time'])assert.deepEqual(current[key],previous[key],name+' '+key);
      for(const key of ['feet','eye']){
        const [x,y,z]=current[key],[a,b,c]=previous[key];
        // The regraded approach differs from the original spline by a
        // few millimetres. Never allow a lateral shift to pass unnoticed.
        assert.ok(Math.hypot(x-a,z-c)<1e-6&&Math.abs(y-b)<.005,name+' '+key);
      }
    }
  }
  report.passed=true;
}finally{
  writeFileSync(dir+'views.json',JSON.stringify(report,null,2));
  server?.kill();await browser?.close();
}
