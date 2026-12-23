import {chromium} from 'playwright-core';
import {guard} from './no-pointer-lock.mjs';
import {mkdirSync,readFileSync,writeFileSync,copyFileSync} from 'node:fs';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import assert from 'node:assert/strict';
guard(chromium);
const stage=process.argv.includes('--stage'),before=process.argv.includes('--before');
const dist=stage?'node_modules/.cache/plains-preview':'dist-plains',base='B6X8QBEF';
const hash=readFileSync(dist+'/index.html','utf8').match(/index-([\w-]+)\.js/)[1];
assert.equal(hash===base,before);
const site='http://127.0.0.1:'+(stage?15553:5553)+'/';
const root='AI_HANDOFF/evidence/plains-01/',dir=root+hash+'/bird/',old=root+base+'/bird/';
mkdirSync(dir,{recursive:true});
const report={hash,errors:[],views:{}};
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio','--ignore-gpu-blocklist','--use-angle=d3d11']});
let server;
try{
  if(stage){
    server=spawn(process.execPath,['tools/serve.mjs',dist,'15553'],{windowsHide:true});
    await Promise.race([once(server.stdout,'data'),once(server,'exit').then(()=>{throw Error('Staging port unavailable')})]);
  }
  const page=await browser.newPage({viewport:{width:1440,height:810}});
  page.on('pageerror',e=>{report.errors.push(e.message);console.error(e.message)});
  page.on('console',m=>{if(m.type()==='error'||/GL_(INVALID|OUT_OF_MEMORY)|NaN/.test(m.text()))report.errors.push(m.text())});
  page.on('response',r=>{if(r.status()>=400)report.errors.push(r.url())});
  await page.addInitScript(()=>{
    const raf=requestAnimationFrame.bind(window);
    window.requestAnimationFrame=fn=>window.plains?.ready?(window.advance=fn):raf(fn);
    window.tick=(n=1)=>{while(n-->0)window.advance(window.clock=(window.clock??performance.now()+1000)+1000/60)};
  });
  await page.goto(site+'?post=bird');
  await page.waitForFunction(()=>!!window.advance||document.querySelector('#load')?.textContent.includes('失败'),null,{polling:100,timeout:110000});
  assert.deepEqual(report.errors,[]);
  assert.ok(await page.evaluate(h=>document.querySelector('script[type=module]').src.endsWith(h+'.js'),hash));
  await page.addStyleTag({content:'#keys,#end{display:none!important}'});
  async function shot(name,n){
    const state=await page.evaluate(n=>{
      window.tick(n);
      const {walker,camera,courier:c,scene,renderer}=window.plains;
      return {feet:walker.feet.toArray(),eye:camera.position.toArray(),quaternion:camera.quaternion.toArray(),
        at:c.position.toArray(),elapsed:c.elapsed,time:scene.getObjectByName('Wild oats').material.uniforms.time.value,
        gl:renderer.getContext().getError()};
    },n);
    assert.equal(state.gl,0);report.views[name]=state;
    await page.screenshot({path:dir+name+'.jpg',type:'jpeg',quality:96});
  }
  await shot('normal',31);
  await page.keyboard.press('e');
  let frame=0;
  for(const [i,name] of [[12,'spring'],[22,'open'],[29,'launch'],[40,'climb'],[56,'air'],[104,'turn'],[457,'gate']]){
    await shot(name,i-frame);frame=i;
  }
  await page.keyboard.press('r');await page.keyboard.press('a');
  for(const [key,x,z] of [['portrait',.07,1.07],['side',.84,.71],['front',-.705,.873],['back',.41,-1.12],['sun',-1.08,-.44]]){
    await page.evaluate(([x,z])=>{
      const {walker:w,courier:c}=window.plains;
      const p=c.position;
      w.place(p.x+x,p.z+z,Math.PI+Math.atan2(x,z));
      w.pitch=.066+Math.atan2(w.feet.y+1.66-(p.y+.233),Math.hypot(x,z));
    },[x,z]);
    await shot(key,3);
  }
  report.model=await page.evaluate(()=>{
    const root=window.plains.scene.getObjectByName('Star courier'),seen=new Set();
    let draw=0,triangles=0,invalid=0;
    root.traverseVisible(o=>{
      if(!o.isMesh)return;
      draw++;const g=o.geometry;
      triangles+=(g.index?.count||g.attributes.position.count)/3;
      if(seen.has(g))return;seen.add(g);
      for(const a of [...Object.values(g.attributes),...Object.values(g.morphAttributes).flat()])
        if(a.array.some(v=>!Number.isFinite(v)))invalid++;
      if(g.index?.array.some(i=>i>=g.attributes.position.count))invalid++;
    });
    return {draw,triangles,invalid};
  });
  assert.equal(report.model.invalid,0);assert.deepEqual(report.errors,[]);
  writeFileSync(dir+'views.json',JSON.stringify(report,null,2));
  console.log(hash,dir,report.model);
  if(!before){
    const previous=JSON.parse(readFileSync(old+'views.json'));
    const out=dist+'/compare/';mkdirSync(out,{recursive:true});
    for(const [key,view] of Object.entries(report.views)){
      const ref=previous.views[key];
      for(const [field,data] of Object.entries(view)){
        const a=[data].flat(),b=[ref[field]].flat();
        assert.ok(a.length===b.length&&a.every((value,i)=>Math.abs(value-b[i])<1e-8),key+' '+field);
      }
      for(const [which,from] of [['before',old],['after',dir]])copyFileSync(from+key+'.jpg',out+'bird-'+which+'-'+key+'.jpg');
    }
    copyFileSync('AI_HANDOFF/world/plains-bird.html',out+'bird.html');
    await page.goto(site+'compare/bird.html#portrait');
    for(const name of Object.keys(report.views)){
      await page.click('button[value="'+name+'"]',{timeout:3000});
      await page.evaluate(()=>Promise.all([...document.images].map(im=>im.decode())));
      assert.ok(await page.evaluate(k=>[...document.images].every(im=>im.naturalWidth===1440&&im.src.endsWith('-'+k+'.jpg')),name));
    }
    await page.locator('input').focus();
    for(const [key,n] of [['Home',0],['End',100]]){
      await page.keyboard.press(key);
      assert.equal(await page.locator('figure').evaluate(el=>el.style.getPropertyValue('--split')),n+'%');
    }
    await page.setViewportSize({width:390,height:844});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert.deepEqual(report.errors,[]);console.log('Matched',Object.keys(report.views).length,'views');
  }
}finally{server?.kill();await browser.close()}
