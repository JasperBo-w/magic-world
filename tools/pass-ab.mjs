// Run the archived study and current dist-pass serially on the same GPU.
// Build the archive in memory. Verify its entry hash before serving to Edge.
import {build} from 'vite';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve,relative} from 'node:path';
import {chromium} from 'playwright-core';
import {guard} from './no-pointer-lock.mjs';
import assert from 'node:assert/strict';
guard(chromium);
const version=process.argv.includes('--falls')?'pt_mZPjH':process.argv.includes('--fifth')?'BwugtBpf':process.argv.includes('--sixth')?'CmUgg1ta':
  process.argv.includes('--seventh')?'DM_Fzhfl':'jKb6sZDG';
const dir='AI_HANDOFF/evidence/pass-01/',archive=dir+version+'/pass/';
const root=resolve('src/pass');
const prior=await build({root,configFile:false,publicDir:false,base:'./',logLevel:'error',
  plugins:[{name:'archived-pass',enforce:'pre',load(id){
    const name=relative(root,id);
    if(/^[\w.-]+\.js$/.test(name))return readFileSync(archive+name,'utf8');
  }}],
  build:{write:false,outDir:resolve('dist-pass'),target:'es2022',assetsInlineLimit:0,
    chunkSizeWarningLimit:1500,license:{fileName:'THIRD-PARTY-NOTICES.md'}}});
const files=new Map(prior.output.map(f=>['/'+f.fileName,f]));
assert.ok(files.has('/assets/index-'+version+'.js'),[...files.keys()].join(' '));
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio','--ignore-gpu-blocklist','--use-angle=d3d11']});
const report=[];
const large=process.argv.includes('--large');
const viewport=large?{width:2029,height:1341}:{width:1440,height:810};
try{
  for(const old of [true,false,false,true]){
    const page=await browser.newPage({viewport});
    await page.route('**/*',route=>{
      const path=new URL(route.request().url()).pathname;
      const f=files.get(path==='/'?'/index.html':path);
      if(old&&f&&(path==='/'||path.endsWith('.js')))return route.fulfill({
        body:f.code??f.source,contentType:path==='/'?'text/html':'text/javascript'});
      return route.continue();
    });
    await page.goto('http://127.0.0.1:5552/');
    await page.waitForFunction(()=>window.pass?.ready,null,{timeout:60000});
    if(process.argv.includes('--falls')){
      await page.keyboard.press('v');
      await page.evaluate(()=>{
        pass.walker.place(-1.92,-18,Math.PI-.843);
        pass.walker.pitch=.094;
      });
    }
    await page.waitForTimeout(1200);
    await page.keyboard.down('w');
    const run=await page.evaluate(async()=>{
      const frames=[],script=document.querySelector('script[type=module]').src;
      do{frames.push(await new Promise(requestAnimationFrame))}while(frames.at(-1)-frames[0]<4600);
      const n=frames.length-1;
      const dt=frames.slice(1).map((t,i)=>t-frames[i]).sort((a,b)=>a-b);
      return {script,viewport:[innerWidth,innerHeight],buffer:[pass.renderer.domElement.width,pass.renderer.domElement.height],
        frames:n,fps:+(n*1000/(frames[n]-frames[0])).toFixed(1),p95Ms:+dt[Math.floor(.95*n)].toFixed(2),
        end:pass.walker.feet.toArray(),triangles:pass.renderer.info.render.triangles};
    });
    console.log(run);
    assert.equal(run.script.includes(version),old);
    assert.ok(run.end[2]<-15.4);
    report.push(run);
    await page.close();
  }
  writeFileSync(dir+(large?'ab-large.json':'ab.json'),JSON.stringify(report,null,2)+'\n');
} finally {await browser.close()}
