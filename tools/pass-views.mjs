import {chromium} from 'playwright-core';
import {guard} from './no-pointer-lock.mjs';
import {mkdirSync,writeFileSync,readFileSync,existsSync} from 'node:fs';
import assert from 'node:assert/strict';
guard(chromium);
const root='AI_HANDOFF/evidence/pass-01/';
const before=process.argv.includes('--baseline');
const out=root+(before?'v5-views/':'');
const baseline=JSON.parse(readFileSync(root+'BwugtBpf/report.json')).points;
const path=out+'detail.json';
if(before)assert.ok(!existsSync(path),'Baseline already captured');
mkdirSync(out,{recursive:true});
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio','--ignore-gpu-blocklist','--use-angle=d3d11']});
try {
  const page=await browser.newPage({viewport:{width:1440,height:810}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await page.goto('http://127.0.0.1:5552/');
  await page.waitForFunction(()=>window.pass?.ready,null,{timeout:60000});
  const build=await page.locator('script[type=module]').getAttribute('src');
  if(before)assert.match(build,/BwugtBpf/);
  const shots={};
  await page.keyboard.press('h');
  await page.waitForTimeout(750);
  for(const [name,x,z,yaw,pitch] of [
    ['approach',baseline.approach.feet[0],baseline.approach.feet[2],Math.PI,.008],
    ['portal',-8.27,-36,Math.PI+.192,-.217],
    ['span',-1.8,-17.6,Math.PI-.36,.134],
  ]){
    if(name==='portal')await page.keyboard.press('v');
    await page.evaluate(([x,z,yaw,pitch])=>{
      pass.walker.place(x,z,yaw);pass.walker.pitch=pitch;
    },[x,z,yaw,pitch]);
    await page.waitForTimeout(340);
    shots[name]=await page.evaluate(()=>({camera:pass.camera.position.toArray(),rotation:pass.camera.quaternion.toArray(),feet:pass.walker.feet.toArray(),third:pass.third}));
    if(name==='approach')assert.deepEqual(shots[name].camera,baseline.approach.camera);
    if(!before)assert.deepEqual(shots[name],JSON.parse(readFileSync(root+'v5-views/detail.json')).shots[name]);
    await page.screenshot({path:out+name+'.jpg',quality:95});
  }
  console.log(build,shots,errors);
  assert.deepEqual(errors,[]);
  writeFileSync(path,JSON.stringify({build,shots,errors},null,2)+'\n');
} finally {await browser.close()}


