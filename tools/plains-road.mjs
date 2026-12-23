import {chromium} from 'playwright-core';
import {guard} from './no-pointer-lock.mjs';
import {mkdirSync,readFileSync,writeFileSync,copyFileSync} from 'node:fs';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import assert from 'node:assert/strict';
guard(chromium);
const stage=process.argv.includes('--stage'),before=process.argv.includes('--before');
const dist=stage?'node_modules/.cache/plains-preview':'dist-plains';
const hash=readFileSync(dist+'/index.html','utf8').match(/index-([\w-]+)\.js/)[1];
const post=process.argv.includes('--post'),stone=process.argv.includes('--stone');
const base=post?'B1l_3b6P':stone?'B9xae3bX':'DHR-aHbQ',topic=post?'post':stone?'stone':'road';
assert.equal(before,hash===base);
const root='AI_HANDOFF/evidence/plains-01/',dir=root+hash+'/'+topic+'/';
const site='http://127.0.0.1:'+(stage?15553:5553)+'/';
const report={hash,errors:[],views:{}};
mkdirSync(dir,{recursive:true});
const shots=post?[
  ['start',0,0,0,95,.051],['mill',-66,93,-88,125,-.075],
  ['crest',null,197,35,297,-.012],['slope',null,226,-25,290,.139],
  ['approach',null,266,-31,296,-.061],['yard',null,283,-31,297,-.094],
  ['inn',-31.6,285.8,-40,297.4,-.124],['stable',-29,288,-21,297.4,-.034],
  ['perch',-29,294,-28,296.65,.082],['bridge',-29,294,-14,351,-.43],
  ['return',-31,299,-17,264,.093]
]:stone?[
  ['start',0,0,0,95,.051],['mill',-66,93,-88,125,-.075],['approach',null,181,23,247,.035],
  ['crest',null,197,35,297,-.012],['detail',7.7,199.3,6.35,202.5,.08],
  ['foot',8.1,200.3,6.35,202.5,.54],['pavers',null,197,10,202,.78],
  ['side',3.6,201.4,6.35,202.5,.15],['east',9.4,201,6.35,202.5,.21],
  ['back',6.4,205.1,6.35,202.5,.18],['valley',10.8,202.1,47,290,.22]
]:[
  ['start',0,0,0,95,.051],['farm',-81,116,250,440,.016],['mill',-66,93,-88,125,-.075],
  ['bend',null,95,5.3,195,.051],['rise',null,143,2,208,.018],
  ['approach',null,181,23,247,.035],['crest',null,197,35,297,-.012],
  ['back',null,197,-90,126,.095],['detail',7.7,199.3,6.9,202,.08]
];
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio','--ignore-gpu-blocklist','--use-angle=d3d11']});
let server;
try{
  if(stage){
    server=spawn(process.execPath,['tools/serve.mjs',dist,'15553'],{windowsHide:true});
    await Promise.race([once(server.stdout,'data'),once(server,'exit').then(()=>{throw Error('Staging port unavailable')})]);
  }
  const page=await browser.newPage({viewport:{width:1440,height:810}});
  page.on('pageerror',e=>{report.errors.push(e.message);console.error(e.message)});
  page.on('console',m=>{if(m.type()==='error'||/GL_(INVALID|OUT_OF_MEMORY)/.test(m.text())){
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
  // Only the pre-extension inspection camera may travel past the old stopping point.
  if(before&&!stone)await page.evaluate(()=>{window.plains.walker.world.blockers=undefined;window.plains.walker.world.edge=280});
  for(const [name,...pose] of shots){
    const view=await page.evaluate(([x,d,tx,td,pitch])=>{
      const {scene,walker:w,center,camera,renderer}=window.plains;
      x??=center(d);
      w.place(x,-d,Math.PI+Math.atan2(x-tx,td-d));w.pitch=pitch;
      const time=scene.getObjectByName('Wild oats').material.uniforms.time;
      // Allow the stone's proximity animation to complete at both close stops.
      if(d>=197)for(let i=0;i<28;i++){
        window.clock+=64;window.advance(window.clock);
      }
      for(let i=0;i<3;i++){
        window.clock=(window.clock||performance.now())+16;time.value=2.2-.016;window.advance(window.clock);
      }
      return {feet:w.feet.toArray(),eye:camera.position.toArray(),rotation:camera.quaternion.toArray(),time:time.value,
        triangles:renderer.info.render.triangles,gl:renderer.getContext().getError(),offset:Math.hypot(w.feet.x-x,w.feet.z+d),
        charge:scene.getObjectByName('Waystone compass')?.material.uniforms.charge.value};
    },pose);
    assert.equal(view.gl,0);assert.ok(view.offset<.01,name+' blocked '+view.feet);
    if(post)assert.equal(view.charge,name==='crest'?1:0);
    else if(!before||stone)assert.equal(view.charge,pose[1]>=197?1:0);
    report.views[name]=view;
    await page.screenshot({path:dir+name+'.jpg',type:'jpeg',quality:95});
  }
  report.heights=await page.evaluate(post=>{
    const {ground}=window.plains.walker.world;
    return Array.from({length:post?64:42},(_,j)=>Array.from({length:30},(_,i)=>+ground(-110+i*5,-(j*5)).toFixed(4)));
  },post);
  assert.deepEqual(report.errors,[]);
  writeFileSync(dir+'views.json',JSON.stringify(report,null,2));
  console.log(hash,Object.keys(report.views),dir);
  if(!before){
    const old=root+base+'/'+topic+'/',previous=JSON.parse(readFileSync(old+'views.json'));
    for(const [name] of shots)for(const key of ['feet','eye','rotation','time'])
      assert.deepEqual(report.views[name][key],previous.views[name][key],name+' '+key);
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
