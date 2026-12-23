import {chromium} from 'playwright-core';
import {guard} from './no-pointer-lock.mjs';
import {mkdirSync,readFileSync,writeFileSync,readdirSync,statSync} from 'node:fs';
import assert from 'node:assert/strict';
guard(chromium);
const hash=readFileSync('dist-plains/index.html','utf8').match(/index-([\w-]+)\.js/)[1];
const root='AI_HANDOFF/evidence/plains-01/'+hash+'/',dir=root+'road/';
const site='http://127.0.0.1:5553/';
const report={hash,errors:[],entries:{}};
mkdirSync(dir,{recursive:true});
const files=readdirSync('dist-plains',{recursive:true}).filter(f=>statSync('dist-plains/'+f).isFile());
const entries=['','?third','?road','?road=crest','?road=stone','?road=start','?road=back','?road&third','?mill','?mill=trail','?mill=view','?mill=back','?mill&third','?brook=shore','?brook=bridge','compare/road.html#crest','compare/mill.html#field','compare/foam.html#bridge'];
if(process.argv.includes('--stone'))entries.push('?road=side','?road=foot','compare/stone.html#side');
if(process.argv.includes('--post'))entries.push('?post','?post=crest','?post=slope','?post=yard','?post=bird',
  '?post=inn','?post=stable','?post=bridge','?post=back','?post&third','compare/post.html#yard');
if(process.argv.includes('--bird'))entries.push('?post=close','compare/bird.html#portrait');
if(process.argv.includes('--climb'))entries.push('?climb','?climb&third','?climb=steps','?climb=turn','?climb=view',
  '?climb=back','?climb=upper','?climb=approach','?climb=gate','?climb=arch','?climb=bridge','compare/climb.html#gate','compare/climb.mp4');
if(process.argv.includes('--surroundings'))entries.push('?mill=east','?mill=west','compare/surroundings.html#inn');
if(process.argv.includes('--stability'))entries.push('?post=corner','compare/stability.html#back','compare/stability.html#walk','compare/stability-walk.mp4','compare/stability-pair.mp4');
if(process.argv.includes('--star'))entries.push('?climb=bridge&letter','?climb=bridge&star','?climb=bridge&star&third','first-star.mp4','first-star.html');
if(process.argv.includes('--viaduct'))entries.push('?climb=midspan','?climb=midspan&third','?climb=portal','?climb=doors','?climb=bridge&third','?climb=rear','?climb=court','?climb=court&third','compare/gates.html#rear');
const results=[];
for(const path of [...files,...entries]){
  const key=path.replaceAll('\\','/'),res=await fetch(site+key);
  const bytes=Buffer.from(await res.arrayBuffer()),match=bytes.equals(readFileSync('dist-plains/'+(key.split(/[?#]/)[0]||'index.html')));
  assert.ok(res.status===200&&match,key);
  results.push({key,status:res.status,bytes:bytes.length,match});
}
writeFileSync(root+'http.json',JSON.stringify({files:files.length,entries:entries.length,results},null,2));
console.log(hash,files.length,entries.length,'HTTP 200 and byte match');
if(process.argv.includes('--http'))process.exit(0);
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio','--ignore-gpu-blocklist','--use-angle=d3d11']});
try{
  const page=await browser.newPage({viewport:{width:1440,height:810}});
  page.on('pageerror',e=>{report.errors.push(e.message);console.error(e.message)});
  page.on('console',m=>{if(m.type()==='error'||/GL_(INVALID|OUT_OF_MEMORY)/.test(m.text()))report.errors.push(m.text())});
  page.on('response',r=>{if(r.status()>=400)report.errors.push(r.url())});
  async function view(name){
    const result=await page.evaluate(()=>{
      const {walker:w,camera,renderer,scene,guided,third,west}=window.plains;
      const hint=document.querySelector('#end');
      const stone=scene.getObjectByName('Waystone compass');
      const at=stone.geometry.boundingSphere.center.clone().project(camera);
      const mill=scene.getObjectByName('Windmill').getWorldPosition(w.feet.clone()).project(camera);
      return {feet:w.feet.toArray(),camera:camera.position.toArray(),guided,third,west,mill:mill.toArray(),
        charge:stone.material.uniforms.charge.value,stone:at.toArray(),hint:hint.hidden?'':hint.textContent,gl:renderer.getContext().getError()};
    });
    assert.equal(result.gl,0);report.entries[name]=result;
    await page.screenshot({path:dir+name+'.jpg',type:'jpeg',quality:94});
    return result;
  }
  const stops=[['',177,true],['stone',199.3,false],['back',197,false],['crest',197,true],['start',95,true]];
  if(process.argv.includes('--stone'))stops.unshift(['side',201,false],['foot',200.3,false]);
  for(const [entry,d,guided] of stops){
    await page.goto(site+'?road'+(entry?'='+entry:''));
    await page.waitForFunction(()=>window.plains?.ready,null,{timeout:105000});
    assert.ok(await page.evaluate(h=>document.querySelector('script[type=module]').src.endsWith(h+'.js'),hash));
    await page.keyboard.press('h');
    const close=['stone','crest','side','foot'].includes(entry);
    await page.waitForTimeout(close?1890:720);
    const state=await view('live-'+(entry||'approach'));
    assert.ok(Math.abs(state.feet[2]+d)<.01&&!state.west&&state.guided===guided);
    if(entry==='back')assert.ok(state.mill.every(x=>Math.abs(x)<1)&&Math.abs(state.mill[0])<.12);
    else if(close)assert.ok(state.charge===1&&state.stone.every(x=>Math.abs(x)<1));
    else assert.equal(state.charge,0);
    if(entry===''){
      await page.keyboard.down('w');
      await page.waitForFunction(()=>window.plains.scene.getObjectByName('Waystone compass').material.uniforms.charge.value>.38);
      const mid=await view('part-lit');
      assert.ok(mid.charge>.3&&mid.charge<.95);
      await page.waitForFunction(()=>-window.plains.walker.feet.z>196.92);await page.keyboard.up('w');
      await page.waitForTimeout(250);
      assert.equal((await view('lit')).charge,1);
    }
    if(entry==='stone'){
      await page.keyboard.press('v');
      report.contacts=await page.evaluate(async()=>{
        const {walker:w,camera,renderer}=window.plains;
        const world=w.world,clearance=(x,z)=>Math.hypot(x-6.35,z+202.5);
        let body=Infinity,boom=Infinity;
        for(let i=0;i<16;i++){
          const a=i*Math.PI/8,dx=Math.cos(a),dz=Math.sin(a);
          w.place(6.35+dx*1.91,-202.5+dz*1.91,Math.atan2(dx,dz));
          for(let j=0;j<16;j++)w.shove(-dx*.1,-dz*.1);
          await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
          body=Math.min(body,clearance(w.feet.x,w.feet.z));
          boom=Math.min(boom,clearance(camera.position.x,camera.position.z));
        }
        const far={x:8.3,z:-330};world.blockers(far);
        const side={x:29,z:-150};world.blockers(side);
        return {body,boom,far,side,limit:window.plains.postEnd?309:206,gl:renderer.getContext().getError()};
      });
      const {body,boom,far,side,gl}=report.contacts;
      assert.ok(body>1.23&&boom>1.16&&-far.z<=report.contacts.limit&&side.x<7&&gl===0);
      await page.keyboard.press('v');
    }
    if(entry==='crest'){
      await page.setViewportSize({width:390,height:844});await page.waitForTimeout(370);
      assert.ok(await page.evaluate(()=>{const rect=document.querySelector('#end').getBoundingClientRect();return rect.left>=0&&rect.right<=innerWidth}));
      await page.setViewportSize({width:1440,height:810});
    }
    await page.keyboard.press('r');await page.waitForTimeout(170);
    assert.ok(await page.evaluate(()=>{const p=window.plains;return p.guided&&!p.west&&p.walker.feet.z===0&&p.scene.getObjectByName('Waystone compass').material.uniforms.charge.value===0}));
    assert.deepEqual(report.errors,[]);
    writeFileSync(dir+'entries.json',JSON.stringify(report,null,2));console.log(entry||'approach','OK');
  }
}finally{await browser.close()}
