import {chromium} from 'playwright-core';
import {guard} from './no-pointer-lock.mjs';
import {mkdirSync,readFileSync,writeFileSync,copyFileSync} from 'node:fs';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {walkLine,stops,sight} from '../src/plains/climb-route.js';
guard(chromium);
const stage=process.argv.includes('--stage'),before=process.argv.includes('--before');
const dist=stage?'node_modules/.cache/plains-preview':'dist-plains';
const hash=readFileSync(dist+'/index.html','utf8').match(/index-([\w-]+)\.js/)[1];
const base='CaRBPeso',topic='surroundings';
assert.equal(before,hash===base);
const root='AI_HANDOFF/evidence/plains-01/',dir=root+hash+'/'+topic+'/';
const site='http://127.0.0.1:'+(stage?15553:5553)+'/';
const report={hash,errors:[],views:{}};
mkdirSync(dir,{recursive:true});
const look=(key,x,d,u,v,pitch)=>[key,x,d,Math.PI+Math.atan2(x-u,v-d),pitch];
const shots=[
  ['start',0,0,Math.PI,.051],
  look('mill',-77,105,-90,126,-.197),
  look('east',-77.1,123.2,-82,130,-.166),
  look('door',-79.29,126.3,-82,130,-.02),
  look('west',-103,125,-99,133,-.128),
  look('side',-92.9,132,-99,133,-.117),
  look('yard',-28,281,-30,295,-.128),
  look('inn',-31.6,285.8,-40,297.4,-.19),
  look('porch',-34.35,291.5,-40.35,296.7,-.116),
  look('gable',-42.2,285.9,-40.35,296.7,-.221),
  look('rear',-47.9,302.8,-40.35,296.7,-.282),
  look('stable',-29,288,-21,297.4,-.046),
  look('hay',-21.35,284,-19.75,295,-.104),
  ['foot',-29.38,305,Math.PI+.49,-.109]
];
for(const name of ['steps','turn','back','upper','gate','bridge']){
  const s=stops[name==='back'?'view':name],p=walkLine(s),v=sight(s);
  shots.push([name,p.x,p.d,name==='back'?Math.PI*2+.006:v.yaw,name==='back'?.39:v.pitch]);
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
  for(const [name,...pose] of shots){
    const view=await page.evaluate(([x,d,yaw,pitch])=>{
      const {scene,walker:w,camera,renderer}=window.plains;
      w.place(x,-d,yaw);w.pitch=pitch;
      const time=scene.getObjectByName('Wild oats').material.uniforms.time;
      for(let i=0;i<4;i++){
        window.clock=(window.clock||performance.now()+500)+16;time.value=2.2-.016;window.advance(window.clock);
      }
      return {feet:w.feet.toArray(),eye:camera.position.toArray(),rotation:camera.quaternion.toArray(),time:time.value,
        triangles:renderer.info.render.triangles,gl:renderer.getContext().getError(),offset:Math.hypot(w.feet.x-x,w.feet.z+d)};
    },pose);
    assert.equal(view.gl,0);assert.ok(view.offset<.01,name+' blocked at '+view.feet);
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
    report.cost=Object.fromEntries(shots.map(([name])=>[name,{
      previous:previous.views[name].triangles,current:report.views[name].triangles,
      deltaPercent:+((report.views[name].triangles/previous.views[name].triangles-1)*100).toFixed(1)
    }]));
    writeFileSync(dir+'views.json',JSON.stringify(report,null,2));
    const out=dist+'/compare/';
    mkdirSync(out,{recursive:true});
    for(const [name] of shots)for(const [tag,from] of [['before',old],['after',dir]])
      copyFileSync(from+name+'.jpg',out+topic+'-'+tag+'-'+name+'.jpg');
    copyFileSync('AI_HANDOFF/world/plains-'+topic+'.html',out+topic+'.html');
    const compare=await browser.newPage({viewport:{width:1440,height:900}});
    await compare.goto(site+'compare/'+topic+'.html#inn');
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
