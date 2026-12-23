import {chromium} from 'playwright-core';
import {guard} from './no-pointer-lock.mjs';
import assert from 'node:assert/strict';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
guard(chromium);
const stage=process.argv.includes('--stage'),quick=process.argv.includes('--quick'),letter=process.argv.includes('--letter');
const starName=process.argv.includes('--long')?'山风送信越过星穹学院长桥':'晨羽';
const dist=stage?'node_modules/.cache/plains-preview':'dist-plains';
const hash=readFileSync(dist+'/index.html','utf8').match(/index-([\w-]+)\.js/)[1];
const dir='AI_HANDOFF/evidence/plains-01/'+hash+'/star/'+(letter?'letter':stage?'stage':'live')+'/';
const url='http://127.0.0.1:'+(stage?15567:5553)+'/?climb=bridge&'+(letter?'letter':'star');
const result={hash,url,shots:{},errors:[]};
mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio','--ignore-gpu-blocklist','--use-angle=d3d11']});
let server;
try{
  if(stage){
    server=spawn(process.execPath,['tools/serve.mjs',dist,'15567'],{windowsHide:true});
    await Promise.race([once(server.stdout,'data'),once(server,'exit').then(()=>{throw Error('Stage port busy')})]);
  }
  const page=await browser.newPage({viewport:{width:1440,height:810}});
  page.on('pageerror',e=>{console.error(e.message);result.errors.push(e.message)});
  page.on('console',m=>{if(m.type()==='error'||/GL_(INVALID|OUT_OF_MEMORY)|NaN/.test(m.text())){
    console.error(m.text().slice(0,1000));result.errors.push(m.text());
  }});
  page.on('response',r=>{if(r.status()>=400)result.errors.push(r.url())});
  await page.addInitScript(()=>{
    const raf=requestAnimationFrame.bind(window);
    window.requestAnimationFrame=fn=>window.plains?.ready?(window.advance=fn):raf(fn);
    window.tick=n=>{for(let i=0;i<n;i++)window.advance(window.clock=(window.clock??performance.now()+500)+50)};
    const Context=window.AudioContext;window.notes=[];
    window.AudioContext=class extends Context{
      constructor(...args){super(...args);window.audio=this}
      createOscillator(){window.notes.push(this.state);return super.createOscillator()}
    };
  });
  const key=k=>page.keyboard.press(k),tick=n=>page.evaluate(n=>window.tick(n),n);
  const input=page.locator('#star-name'),leave=page.locator('#star-watch .leave');
  async function resize(width,height){
    await page.setViewportSize({width,height});
    // The manual frame clock must not draw before the browser's resize
    // handler clears the WebGL backing store.
    await page.waitForFunction(([w,h])=>{
      const {domElement:c}=plains.renderer;
      return c.width===w&&c.height===h&&plains.camera.aspect===w/h;
    },[width,height],{polling:25,timeout:5000});
    await tick(3);
  }
  const state=()=>page.evaluate(()=>{
    const {camera,walker:w,courier:c,watch,renderer,scene,third}=window.plains;
    const el=s=>document.querySelector(s),d=el('#star-watch'),g=scene.getObjectByName('First light');
    const bounds=s=>{const r=el(s).getBoundingClientRect();
      return {x:r.x,y:r.y,w:r.width,h:r.height,inside:r.x>=0&&r.y>=0&&r.right<=innerWidth&&r.bottom<=innerHeight&&r.width>0}};
    const attr=g.children[0].geometry.attributes.position;
    const star=w.feet.clone().fromBufferAttribute(attr,attr.count-1).add(camera.position).project(camera);
    const edge=g.children[1].geometry.attributes.position,pt=w.feet.clone();
    let extent=0;
    for(let i=0;i<edge.count;i++){
      pt.fromBufferAttribute(edge,i).add(camera.position).project(camera);
      extent=Math.max(extent,Math.abs(pt.x),Math.abs(pt.y));
    }
    return {phase:watch.phase,name:watch.name,night:watch.light,visible:g.visible,third,star:star.toArray(),
      zoom:camera.zoom,extent,lamps:scene.getObjectByName('Bridge night lamps').visible,
      paper:el('#invitation').open,text:el('#star-inscription').textContent,
      dialog:d.open,edit:document.activeElement===el('#star-name'),field:el('#star-name').value,
      nameTag:bounds('#star-watch .inscribed'),button:bounds('#star-watch .quill button'),close:bounds('#star-watch .leave'),
      feet:w.feet.toArray(),angles:camera.rotation.toArray(),hint:el('#end').innerText,
      letter:c.state,gl:renderer.getContext().getError(),draws:renderer.info.render.calls,notes:window.notes.length,
      audio:window.audio?.state,programs:renderer.info.programs.length,guided:plains.guided};
  });
  async function shot(name,delay=0){
    if(delay)await page.waitForTimeout(delay);
    const s=await state();result.shots[name]=s;console.log(name,s.phase,s.name,s.night,s.gl);
    assert.equal(s.gl,0);
    const jpg=await page.screenshot({path:dir+name+'.jpg',type:'jpeg',quality:95});
    // Inspect the captured picture as well as the scene graph. A clear canvas
    // with just a DOM label and a back button used to pass the ultrawide test.
    s.colourBins=await page.evaluate(async data=>{
      const img=new Image();img.src='data:image/jpeg;base64,'+data;await img.decode();
      const ctx=new OffscreenCanvas(40,24).getContext('2d');
      ctx.drawImage(img,0,0,40,24);
      const pixels=ctx.getImageData(0,0,40,24).data,bins=new Set();
      for(let i=0;i<pixels.length;i+=4)bins.add((pixels[i]>>4)*256+(pixels[i+1]>>4)*16+(pixels[i+2]>>4));
      return bins.size;
    },jpg.toString('base64'));
    assert.ok(s.colourBins>20,'Empty scene in '+name);
    return s;
  }
  await page.goto(url);
  await page.waitForFunction(()=>!!window.advance||document.querySelector('#load')?.textContent.includes('失败'),null,{polling:100,timeout:120000});
  assert.deepEqual(result.errors,[]);
  assert.ok(await page.evaluate(h=>document.querySelector('script[type=module]').src.endsWith(h+'.js'),hash));
  await key('h');await tick(10);
  if(letter){
    await key('f');await tick(2);assert.equal((await state()).phase,'off');
    await key('e');await tick(22);assert.ok((await state()).paper);
    await key('e');await tick(28);await key('f');assert.equal((await state()).phase,'off');
    await tick(91);
  }
  const base=await shot('day');assert.ok(base.hint.includes('观星')&&base.letter==='received'&&!base.visible);
  if(!letter)assert.equal(base.notes,0);
  if(!quick){
    await key('f');await tick(14);await key('Escape');await key('s');await key('a');await tick(21);
    const cancelled=await state();assert.equal(cancelled.phase,'off');
    assert.deepEqual(cancelled.feet,base.feet);assert.equal(cancelled.guided,base.guided);
  }
  await key('f');await tick(29);await shot('sunset');await tick(20);await shot('rising');
  await tick(22);const form=await shot('name',670);
  assert.ok(form.edit&&form.button.inside&&form.close.inside&&form.night===1);
  assert.equal(form.audio,'running');
  assert.deepEqual(form.feet,base.feet);
  if(!quick){
    await page.keyboard.type('wRaSdFeiv');await tick(3);const s=await state();
    assert.equal(s.field,'wRaSdFeiv');assert.equal(s.third,base.third);assert.deepEqual(s.feet,base.feet);
    for(const bad of ['   ','\u200b','一二三四五六七八九十十一二']){
      await input.fill(bad);await key('Enter');await tick(2);
      assert.equal((await state()).phase,'writing');assert.equal(await input.getAttribute('aria-invalid'),'true');
    }
    for(const [width,height] of [[390,844],[844,390],[1280,720]]){
      await resize(width,height);await input.fill('晨羽');
      const s=await shot('write-'+width);assert.ok(s.button.inside&&s.close.inside);
    }
    await leave.click();await page.keyboard.down('s');await tick(3);
    await page.evaluate(()=>window.dispatchEvent(new Event('blur')));await tick(21);await page.keyboard.up('s');
    const blurred=await state();assert.equal(blurred.name,'');assert.deepEqual(blurred.feet,base.feet);
    await resize(1440,810);await key('f');await tick(72);
    assert.ok((await state()).edit);
  }
  await input.fill('  '+starName+'  ');await key('Enter');await tick(13);await shot('drawing');
  await tick(38);const chart=await shot('chart',1090);
  assert.ok(!chart.edit&&chart.nameTag.inside&&chart.name===starName&&chart.phase==='chart'&&chart.notes>form.notes);
  assert.ok(chart.star.every(v=>Math.abs(v)<1)&&chart.extent<1&&chart.lamps);assert.deepEqual(chart.feet,base.feet);
  await key('Escape');await tick(23);const day=await shot('return');
  assert.ok(day.phase==='off'&&!day.visible&&!day.dialog&&day.night===0&&!day.lamps&&day.zoom===base.zoom);
  assert.deepEqual(day.feet,base.feet);
  assert.ok(day.angles.slice(0,3).every((v,i)=>Math.abs(v-base.angles[i])<.0001));
  await key('i');await tick(2);const letterView=await shot('inscription',1110);
  assert.ok(letterView.paper&&letterView.text.includes(starName));await key('i');await tick(3);
  await key('v');await key('f');await tick(103);
  const repeat=await shot('third',1090);assert.ok(repeat.third&&repeat.phase==='chart'&&repeat.nameTag.inside);
  if(!quick){
    for(const [width,height] of [[390,844],[844,390],[1920,810]]){
      await resize(width,height);
      const s=await shot('chart-'+width);assert.ok(s.nameTag.inside&&s.close.inside&&s.extent<1&&s.star.every(v=>Math.abs(v)<1));
    }
    await resize(1440,810);
  }
  await key('f');await tick(3);await page.keyboard.down('s');await tick(9);
  const fading=await shot('return-held');assert.equal(fading.phase,'return');assert.deepEqual(fading.feet,base.feet);
  await tick(41);await page.keyboard.up('s');
  const walk=await shot('walk');assert.ok(walk.feet[2]>base.feet[2]+2&&walk.name===starName);
  await key('f');await tick(3);assert.equal((await state()).phase,'off');
  await key('r');await tick(3);const end=await shot('reset');
  assert.ok(!end.name&&!end.visible&&end.phase==='off'&&end.letter==='idle'&&end.feet[2]===0&&!end.text.includes(starName));
  assert.deepEqual(result.errors,[]);console.log('Passed',hash,url);
}finally{
  writeFileSync(dir+'report.json',JSON.stringify(result,null,2));server?.kill();await browser.close();
}
