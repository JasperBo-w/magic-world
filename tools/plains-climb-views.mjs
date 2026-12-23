import {chromium} from 'playwright-core';
import {guard} from './no-pointer-lock.mjs';
import {mkdirSync,readFileSync,writeFileSync,copyFileSync} from 'node:fs';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {walkLine,nearest,stops,sight} from '../src/plains/climb-route.js';
guard(chromium);
const stage=process.argv.includes('--stage'),before=process.argv.includes('--before');
const dist=stage?'node_modules/.cache/plains-preview':'dist-plains';
const hash=readFileSync(dist+'/index.html','utf8').match(/index-([\w-]+)\.js/)[1];
const base='CC7LGIJc',topic='climb';
assert.equal(before,hash===base);
const root='AI_HANDOFF/evidence/plains-01/',dir=root+hash+'/'+topic+'/';
const site='http://127.0.0.1:'+(stage?15553:5553)+'/';
const report={hash,errors:[],views:{}};
mkdirSync(dir,{recursive:true});
const shots=[
  ['start',0,0,Math.PI,.051],['crest',null,197,Math.PI-.26,-.012],
  ['yard',-29,294,Math.PI+.07,-.127],['flight',-29,294,Math.PI-.24,-.48],
  ['foot',-29.38,305,Math.PI+.49,-.109]
];
for(const [name,s] of Object.entries({...stops,back:stops.view})){
  if(name==='foot')continue;
  const p=walkLine(s),v=sight(s);
  shots.push([name,p.x,p.d,name==='back'?Math.PI*2+.006:v.yaw,name==='back'?.39:v.pitch,nearest(p.x,p.d).y]);
}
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
  await page.goto(site);
  await page.waitForFunction(()=>!!window.advance||document.querySelector('#load')?.textContent.includes('失败'),null,{polling:150,timeout:110000});
  assert.deepEqual(report.errors,[]);
  assert.ok(await page.evaluate(h=>document.querySelector('script[type=module]').src.endsWith(h+'.js'),hash));
  await page.addStyleTag({content:'#keys,#end{display:none!important}'});
  await page.keyboard.press('a');
  report.heights=await page.evaluate(()=>{
    const {ground}=window.plains.walker.world;
    return Array.from({length:62},(_,j)=>Array.from({length:30},(_,i)=>+ground(-110+i*5,-(j*5)).toFixed(4)));
  });
  // Only the old comparison camera floats where the new climb will be.
  if(before)await page.evaluate(()=>{const w=window.plains.walker.world;w.blockers=undefined;w.edge=360;window.low=w.ground});
  for(const [name,...pose] of shots){
    const view=await page.evaluate(([x,d,yaw,pitch,y])=>{
      const {scene,walker:w,center,camera,renderer}=window.plains;
      x??=center(d);
      if(window.low)w.world.ground=y===undefined?window.low:()=>y;
      w.place(x,-d,yaw);w.pitch=pitch;
      const time=scene.getObjectByName('Wild oats').material.uniforms.time;
      for(let i=0;i<4;i++){
        window.clock=(window.clock||performance.now()+500)+16;time.value=2.2-.016;window.advance(window.clock);
      }
      return {feet:w.feet.toArray(),eye:camera.position.toArray(),rotation:camera.quaternion.toArray(),time:time.value,
        triangles:renderer.info.render.triangles,gl:renderer.getContext().getError(),offset:Math.hypot(w.feet.x-x,w.feet.z+d)};
    },pose);
    assert.equal(view.gl,0);assert.ok(view.offset<.01,name+' blocked '+view.feet);
    report.views[name]=view;
    await page.screenshot({path:dir+name+'.jpg',type:'jpeg',quality:95});
  }
  assert.deepEqual(report.errors,[]);
  writeFileSync(dir+'views.json',JSON.stringify(report,null,2));
  console.log(hash,Object.keys(report.views),dir);
  if(!before){
    const old=root+base+'/'+topic+'/',previous=JSON.parse(readFileSync(old+'views.json'));
    for(const [name] of shots)for(const key of ['feet','eye','rotation','time']){
      const diff=[report.views[name][key]].flat().map((v,i)=>Math.abs(v-[previous.views[name][key]].flat()[i]));
      assert.ok(Math.max(...diff)<1e-7,name+' '+key+' '+diff);
    }
    assert.deepEqual(report.heights,previous.heights);
    const out=dist+'/compare/';
    mkdirSync(out,{recursive:true});
    for(const [name] of shots)for(const [tag,from] of [['before',old],['after',dir]])
      copyFileSync(from+name+'.jpg',out+topic+'-'+tag+'-'+name+'.jpg');
    copyFileSync('AI_HANDOFF/world/plains-'+topic+'.html',out+topic+'.html');
    const compare=await browser.newPage({viewport:{width:1440,height:900}});
    await compare.goto(site+'compare/'+topic+'.html#crest');
    for(const [name] of shots){
      await compare.click('button[value="'+name+'"]',{timeout:3000});
      await compare.evaluate(()=>Promise.all([...document.images].map(im=>im.decode())));
      assert.ok(await compare.evaluate(key=>[...document.images].every(im=>im.naturalWidth===1440&&im.src.endsWith('-'+key+'.jpg')),name));
    }
    await compare.locator('input').focus();
    for(const [key,n] of [['Home',0],['End',100]]){
      await compare.keyboard.press(key);
      assert.equal(await compare.locator('figure').evaluate(el=>el.style.getPropertyValue('--split')),n+'%');
    }
    await compare.setViewportSize({width:390,height:844});
    assert.ok(await compare.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    console.log('Matched poses, time,',report.heights.flat().length,'terrain samples and checked comparison page.');
  }
}finally{server?.kill();await browser.close()}
