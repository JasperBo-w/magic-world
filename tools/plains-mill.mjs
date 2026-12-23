// Paired views of the mill. The old build has no playable western path,
// so only its inspection camera may leave the former bounds.
import {chromium} from 'playwright-core';
import {guard} from './no-pointer-lock.mjs';
import {mkdirSync,readFileSync,writeFileSync,copyFileSync} from 'node:fs';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import assert from 'node:assert/strict';
guard(chromium);
const stage=process.argv.includes('--stage'),baseline=process.argv.includes('--before');
const dist=stage?'node_modules/.cache/plains-preview':'dist-plains';
const hash=readFileSync(dist+'/index.html','utf8').match(/index-([\w-]+)\.js/)[1];
assert.equal(baseline,hash==='Z9b8GlSM');
const dir='AI_HANDOFF/evidence/plains-01/'+hash+'/mill/';
mkdirSync(dir,{recursive:true});
const site='http://127.0.0.1:'+(stage?15553:5553)+'/';
const report={hash,errors:[],baseline,views:{}};
const views=[
  ['start',0,0,0,95,.051],['fork',1,41,-14,61,.085],['turn',-27.8,62,-82,121,.045],
  ['field',-66,93,-88,125,-.075],['sails',-77.8,106,-89,125,-.215],
  ['door',-85,117,-90,126,-.197],['cottage',-80,119,-82,130,-.055],
  ['return',-72,98,-5.8,26,.148],['academy',-81,116,250,440,.016],
  ['west',-98.4,121.6,-99,133,-.086]
];
let server;
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio','--ignore-gpu-blocklist','--use-angle=d3d11']});
try{
  if(stage){
    server=spawn(process.execPath,['tools/serve.mjs',dist,'15553'],{windowsHide:true});
    await Promise.race([once(server.stdout,'data'),once(server,'exit').then(()=>{throw Error('Staging port unavailable')})]);
  }
  const page=await browser.newPage({viewport:{width:1440,height:810}});
  page.on('pageerror',e=>report.errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'||/GL_(INVALID|OUT_OF_MEMORY)/.test(m.text())){
    report.errors.push(m.text());console.error(m.text().slice(0,1800));
  }});
  page.on('response',r=>{if(r.status()>=400)report.errors.push(r.url())});
  await page.addInitScript(()=>{
    const raf=requestAnimationFrame.bind(window);
    window.requestAnimationFrame=fn=>window.plains?.ready?(window.advance=fn):raf(fn);
  });
  await page.goto(site);
  await page.waitForFunction(()=>!!window.advance||document.querySelector('#load')?.textContent.includes('失败'),null,{polling:150,timeout:90000});
  assert.deepEqual(report.errors,[]);
  assert.ok(await page.evaluate(h=>document.querySelector('script[type=module]').src.endsWith(h+'.js'),hash));
  await page.addStyleTag({content:'#keys,#end,#fork{display:none!important}'});
  await page.keyboard.press('a');
  if(baseline)await page.evaluate(()=>{const w=window.plains.walker.world;w.blockers=undefined;w.edge=300});
  for(const [name,...pose] of views){
    const view=await page.evaluate(([x,d,tx,td,pitch])=>{
      const {scene,walker:w,camera,renderer}=window.plains;
      w.place(x,-d,Math.PI+Math.atan2(x-tx,td-d));w.pitch=pitch;
      const time=scene.getObjectByName('Wild oats').material.uniforms.time;
      for(let i=0;i<3;i++){
        window.clock=(window.clock||performance.now())+16;time.value=2.2-.016;window.advance(window.clock);
      }
      return {feet:w.feet.toArray(),eye:camera.position.toArray(),rotation:camera.quaternion.toArray(),time:time.value,
        triangles:renderer.info.render.triangles,gl:renderer.getContext().getError()};
    },pose);
    assert.equal(view.gl,0);
    assert.ok(Math.hypot(view.feet[0]-pose[0],view.feet[2]+pose[1])<.01,name+' blocked '+view.feet);
    report.views[name]=view;
    await page.screenshot({path:dir+name+'.jpg',type:'jpeg',quality:95});
  }
  report.heights=await page.evaluate(()=>{
    const {ground}=window.plains.walker.world;
    return Array.from({length:13},(_,j)=>Array.from({length:13},(_,i)=>+ground(-110+i*5,-(85+j*5)).toFixed(2)));
  });
  assert.deepEqual(report.errors,[]);
  writeFileSync(dir+'views.json',JSON.stringify(report,null,2));
  console.log(hash,Object.keys(report.views),dir);
  if(!baseline){
    const old='AI_HANDOFF/evidence/plains-01/Z9b8GlSM/mill/';
    const previous=JSON.parse(readFileSync(old+'views.json'));
    for(const [name] of views)for(const key of ['feet','eye','rotation','time'])
      assert.deepEqual(report.views[name][key],previous.views[name][key],name+' '+key);
    assert.deepEqual(report.heights,previous.heights);
    const out=dist+'/compare/';
    mkdirSync(out,{recursive:true});
    for(const [name] of views)for(const [tag,from] of [['before',old],['after',dir]])
      copyFileSync(from+name+'.jpg',out+'mill-'+tag+'-'+name+'.jpg');
    copyFileSync('AI_HANDOFF/world/plains-mill.html',out+'mill.html');
    const compare=await browser.newPage({viewport:{width:1440,height:900}});
    await compare.goto(site+'compare/mill.html#field');
    for(const [name] of views){
      await compare.click('button[value="'+name+'"]');
      await compare.evaluate(()=>Promise.all([...document.images].map(im=>im.decode())));
      assert.ok(await compare.evaluate(key=>[...document.images].every(im=>im.naturalWidth===1440&&im.src.endsWith('-'+key+'.jpg')),name));
    }
    await compare.click('button[value="field"]');
    await compare.locator('input').focus();
    for(const [key,n] of [['Home',0],['End',100],['Home',0]]){
      await compare.keyboard.press(key);
      assert.equal(await compare.locator('figure').evaluate(el=>el.style.getPropertyValue('--split')),n+'%');
    }
    await compare.setViewportSize({width:390,height:844});
    assert.ok(await compare.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await compare.close();
    console.log('Matched ten cameras, time and terrain. Comparison controls OK.');
  }
}finally{server?.kill();await browser.close()}
