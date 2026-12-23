import {chromium} from 'playwright-core';
import {guard} from './no-pointer-lock.mjs';
import {mkdirSync,writeFileSync,readFileSync,existsSync} from 'node:fs';
import assert from 'node:assert/strict';
guard(chromium);
const root='AI_HANDOFF/evidence/pass-01/',previous=process.argv.includes('--seventh');
const dest=root+(previous?'v7-city/':'');
if(previous)assert(!existsSync(dest+'city.json'));
mkdirSync(dest,{recursive:true});
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio','--ignore-gpu-blocklist','--use-angle=d3d11']});
try{
  const page=await browser.newPage({viewport:{width:1440,height:810}});
  const errors=[],shots={};
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await page.addInitScript(()=>{
    const raf=requestAnimationFrame.bind(window);
    window.requestAnimationFrame=f=>{
      if(window.pass?.ready&&(!window.tick||window.tick===f)){window.tick=f;return 0}
      return raf(f);
    };
  });
  await page.goto('http://127.0.0.1:5552/?first');
  await page.waitForFunction(()=>window.tick!==undefined,null,{timeout:60000,polling:60});
  const build=await page.locator('script[type=module]').getAttribute('src');
  if(previous)assert.match(build,/DM_Fzhfl/);
  await page.keyboard.press('h');
  await page.waitForTimeout(680);
  for(const [name,d,bearing,pitch,zoom] of [['city',12,.495,.216,1.54],['crown',28,.592,.345,2.63],['terrace',24,.55,.093,2.91]]){
    shots[name]=await page.evaluate(([d,bearing,pitch,zoom])=>{
      const {walker,camera}=pass;
      walker.place(-.225*d+.72*Math.sin(.15*d),-d,Math.PI-bearing);
      walker.pitch=-pitch;camera.zoom=zoom;camera.updateProjectionMatrix();
      window.t??=performance.now()+100;
      for(let i=0;i<8;i++)window.tick(window.t+=1000/60);
      return {camera:camera.position.toArray(),rotation:camera.quaternion.toArray(),zoom,feet:walker.feet.toArray()};
    },[d,bearing,pitch,zoom]);
    await page.screenshot({path:dest+name+'.jpg',quality:96});
  }
  if(!previous)assert.deepEqual(shots,JSON.parse(readFileSync(root+'v7-city/city.json')).shots);
  assert.deepEqual(errors,[]);
  writeFileSync(dest+'city.json',JSON.stringify({build,shots,errors},null,2)+'\n');
  console.log(build,Object.keys(shots),errors);
}finally{await browser.close()}
