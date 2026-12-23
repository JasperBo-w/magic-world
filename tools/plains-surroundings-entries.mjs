import {chromium} from 'playwright-core';
import {guard} from './no-pointer-lock.mjs';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
guard(chromium);
const hash=readFileSync('dist-plains/index.html','utf8').match(/index-([\w-]+)\.js/)[1];
const dir='AI_HANDOFF/evidence/plains-01/'+hash+'/surroundings/';
mkdirSync(dir,{recursive:true});
const site='http://127.0.0.1:5553/',report={hash,errors:[],entries:{}};
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio','--ignore-gpu-blocklist','--use-angle=d3d11']});
try{
  const page=await browser.newPage({viewport:{width:1440,height:810}});
  page.on('pageerror',err=>report.errors.push(err.message));
  page.on('response',r=>{if(r.status()>=400)report.errors.push(r.url())});
  page.on('console',m=>{if(m.type()==='error'||/GL_(INVALID|OUT_OF_MEMORY)|NaN/.test(m.text()))report.errors.push(m.text())});
  for(const [q,x,d] of [['post=corner',-31.117,296.701],['climb=back',-46.918677285,324.341046595],
      ['mill=east',-77.1,123.2],['mill=west',-103,125],['post=inn',-31.6,285.8],['post=stable',-29,288]]){
    await page.goto(site+'?'+q);
    await page.waitForFunction(()=>window.plains?.ready,null,{timeout:95000});
    await page.keyboard.press('h');
    const view=await page.evaluate(()=>{
      const {scene,walker:w,renderer,guided,west}=window.plains;
      const geometry={};
      for(const name of ['Farm leaded windows','Farm ivy','Farm fittings','Farm dressings','Post leaded windows',
        'Post ivy','Post fittings','Post dressings','Fir boughs','Fir trunks','Cut granite','Pasture boundaries','Hedgerows',
        'Orchard hedges','Courtyard hedges']){
        const g=scene.getObjectByName(name).geometry,n=g.attributes.position.count;
        if(Object.values(g.attributes).some(a=>a.array.some(x=>!Number.isFinite(x)))||g.index.array.some(i=>i>=n))throw Error(name);
        geometry[name]=n;
      }
      return {feet:w.feet.toArray(),geometry,guided,west,gl:renderer.getContext().getError(),src:document.querySelector('script[type=module]').src};
    });
    assert.equal(view.src,site+'assets/index-'+hash+'.js');
    assert.equal(view.gl,0);assert.equal(view.guided,false);assert.equal(view.west,q.startsWith('mill'));
    assert.ok(Math.hypot(view.feet[0]-x,view.feet[2]+d)<.01);
    assert.ok(Object.values(view.geometry).every(n=>n>0));
    await page.screenshot({path:dir+'live-'+q.split('=')[1]+'.jpg',quality:94,type:'jpeg'});
    await page.keyboard.press('v');await page.waitForFunction(()=>window.plains.third);
    await page.waitForTimeout(150);
    await page.screenshot({path:dir+'third-'+q.split('=')[1]+'.jpg',quality:94,type:'jpeg'});
    await page.keyboard.press('r');await page.waitForFunction(()=>window.plains.guided&&window.plains.walker.feet.z===0);
    report.entries[q]=view;
  }
  const compare=await browser.newPage({viewport:{width:390,height:844}});
  await compare.goto(site+'compare/surroundings.html#inn');
  await compare.waitForFunction(()=>[...document.images].every(im=>im.naturalWidth===1440));
  assert.equal(await compare.locator('button[aria-pressed=true]').getAttribute('value'),'inn');
  assert.equal(await compare.locator('button').count(),20);
  assert.ok(await compare.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await compare.screenshot({path:dir+'mobile.jpg',quality:93,type:'jpeg'});
  report.mobile=true;
  assert.deepEqual(report.errors,[]);
  writeFileSync(dir+'entries.json',JSON.stringify(report,null,2));
  console.log(hash,Object.keys(report.entries),'entry, geometry, V, R and mobile comparison checks passed');
}finally{await browser.close()}

