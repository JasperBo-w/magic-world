import {chromium} from 'playwright-core';
import {guard} from './no-pointer-lock.mjs';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import assert from 'node:assert/strict';
guard(chromium);
const stage=process.argv.includes('--stage'),preview=process.argv.includes('--preview');
const dist=stage?'node_modules/.cache/plains-preview':'dist-plains';
const hash=readFileSync(dist+'/index.html','utf8').match(/index-([\w-]+)\.js/)[1];
const url='http://127.0.0.1:'+(stage?15556:5553)+'/';
const dir='AI_HANDOFF/evidence/plains-01/'+hash+'/letter/'+(preview?'preview/':stage?'stage/':'live/');
const result={hash,url,errors:[],shots:{}};
mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio','--ignore-gpu-blocklist','--use-angle=d3d11']});
let server;
try{
  if(stage){
    server=spawn(process.execPath,['tools/serve.mjs',dist,'15556'],{windowsHide:true});
    await Promise.race([once(server.stdout,'data'),once(server,'exit').then(()=>{throw Error('stage port busy')})]);
  }
  const page=await browser.newPage({viewport:{width:1440,height:810}});
  page.on('pageerror',e=>{result.errors.push(e.message);console.log(e.message)});
  page.on('console',m=>{if(m.type()==='error'||/GL_(INVALID|OUT_OF_MEMORY)|NaN/.test(m.text())){result.errors.push(m.text());console.log(m.text().slice(0,280))}});
  page.on('response',r=>{if(r.status()>=400)result.errors.push(r.url())});
  await page.addInitScript(()=>{
    const raf=requestAnimationFrame.bind(window);
    window.requestAnimationFrame=fn=>window.plains?.ready?(window.advance=fn):raf(fn);
    window.tick=n=>{
      for(let i=0;i<n;i++)window.advance(window.clock=(window.clock??performance.now()+500)+50);
    };
    const Context=window.AudioContext;window.notes=[];
    window.AudioContext=class extends Context{
      createOscillator(){const o=super.createOscillator();window.notes.push(this.state);return o}
    };
  });
  const key=k=>page.keyboard.press(k),tick=n=>page.evaluate(n=>window.tick(n),n);
  const read=()=>page.evaluate(()=>{
    const {camera,walker:w,courier:c,scene,renderer,climb,third}=window.plains;
    const get=name=>scene.getObjectByName(name);
    const bird=get('Star courier'),letter=get('Sealed reply'),msg=document.querySelector('#invitation');
    const hint=document.querySelector('#end'),target=get('Observatory reply');
    const ndc=p=>p.clone().project(camera).toArray();
    return {state:c.state,elapsed:c.elapsed,answer:c.replyTime,feet:w.feet.toArray(),distance:climb.progress,
      camera:camera.position.toArray(),third,bird:bird.visible&&bird.parent.visible,
      birdAt:bird.position.toArray(),birdNdc:ndc(bird.position),letter:letter.visible,letterNdc:ndc(letter.position),
      marks:get('Courier wind marks').visible,answerVisible:target.visible,dialog:msg.open,
      hint:hint.hidden?'':hint.innerText,notes:window.notes.length,gl:renderer.getContext().getError()};
  });
  async function shot(name){
    const r=await read();result.shots[name]=r;
    console.log(name,r.state,r.distance?.toFixed(2),r.hint);
    assert.equal(r.gl,0);
    await page.screenshot({path:dir+name+'.jpg',type:'jpeg',quality:94,timeout:20000});
    return r;
  }
  async function walk(s,up=true){
    const dist=await page.evaluate(([s,up])=>{
      const c=window.plains.climb;
      for(let i=0;i<145;i++){
        if((up?c.progress>=s:c.progress<=s)&&c.progress!=null)return c.progress;
        window.tick(1);
      }
      return null;
    },[s,up]);
    assert.notEqual(dist,null,'route blocked at '+s);
  }
  const wait=async name=>{
    await page.waitForTimeout(1040);
    const bounds=await page.evaluate(()=>{
      const d=document.querySelector('#invitation'),b=d.querySelector('button').getBoundingClientRect();
      return {width:d.scrollWidth-d.clientWidth,height:d.scrollHeight-d.clientHeight,inside:b.x>=0&&b.right<=innerWidth&&b.top>=0&&b.bottom<=innerHeight};
    });
    const r=await shot(name);r.layout=bounds;
    assert.ok(bounds.width<=1&&bounds.inside&&bounds.height<=1,JSON.stringify(bounds));assert.equal(r.state,'reading');
  };
  await page.goto(url+(preview?'?climb=bridge&letter':'?post=bird'));
  await page.waitForFunction(()=>!!window.advance||document.querySelector('#load')?.textContent.includes('失败'),null,{polling:100,timeout:130000});
  assert.deepEqual(result.errors,[]);
  assert.ok(await page.evaluate(h=>document.querySelector('script[type=module]').src.endsWith(h+'.js'),hash));
  await key('h');await tick(4);
  if(!preview){
    const ready=await shot('start');assert.ok(ready.bird&&ready.state==='idle'&&!ready.marks&&!ready.letter);
    await key('e');await tick(23);assert.equal((await shot('flight')).state,'flying');
    await key('e');await tick(148);const gate=await shot('arrived');assert.ok(gate.elapsed>8.4&&gate.hint.includes('已抵达'));
    await tick(94);const stay=await read();assert.ok(!stay.bird&&stay.state==='waiting'&&stay.hint.includes('召回'));
    await key('e');await tick(4);assert.ok((await read()).bird&&(await read()).state==='idle');
    await key('e');await tick(7);
    await page.keyboard.down('Shift');await page.keyboard.down('w');
    for(const [s,name] of [[5,'path'],[20,'stairs'],[52,'turn'],[97,'ledge'],[116,'terrace'],[141,'high'],[172,'flags'],[194,'gate'],[202,'arch'],[207.91,'end']]){
      await walk(s);const view=await shot(name);
      if(s===20||s===116||s===172)assert.ok(view.marks);
      if(s===20||s===97||s===141||s===194)await key('v');
    }
    await page.keyboard.up('w');await page.keyboard.up('Shift');
  }
  await tick(32);
  const bridge=await shot('bridge');
  assert.ok(bridge.bird&&bridge.letter&&bridge.hint.includes('接过回信')&&bridge.feet[2]>=-364.601);
  for(const name of ['bridge-third','bridge-mobile']){
    if(name==='bridge-mobile')await page.setViewportSize({width:390,height:844});
    await key('v');await tick(27);const r=await shot(name);
    assert.ok([...r.birdNdc,...r.letterNdc].every(x=>Math.abs(x)<1));
  }
  await page.setViewportSize({width:1440,height:810});await tick(22);
  await key('e');await tick(10);const hand=await shot('handover');assert.equal(hand.state,'receiving');
  await tick(8);await wait('invitation');
  await page.keyboard.down('s');await key('v');await tick(8);await page.keyboard.up('s');
  const check=await read();assert.deepEqual(check.feet,hand.feet);assert.equal(check.third,hand.third);
  for(const [width,height] of [[390,844],[844,390],[1280,720]]){
    await page.setViewportSize({width,height});await tick(2);await wait('paper-'+width);
  }
  await page.setViewportSize({width:1440,height:810});await tick(3);
  await key('e');await tick(13);await shot('signal');
  await tick(32);const a=await shot('clock');
  assert.ok(!a.dialog&&!a.letter&&a.answerVisible&&a.state==='received'&&a.notes>0);
  await tick(19);await shot('light');await tick(53);await shot('after');
  await key('i');await tick(2);assert.ok((await read()).dialog);
  await key('Escape');await tick(3);assert.ok((await read()).answer>5);
  await key('e');await tick(3);await page.locator('#invitation button').click();await tick(5);
  assert.equal((await read()).state,'received');
  if(process.argv.includes('--star')){
    await key('f');await tick(72);assert.ok(await page.locator('#star-name').isVisible());
    await page.locator('#star-name').fill('越过长桥的第一缕晨光');
    await page.locator('#star-watch button[type=submit]').click();await tick(46);await page.waitForTimeout(1050);
    await shot('star-chart');
    assert.equal(await page.evaluate(()=>plains.watch.name),'越过长桥的第一缕晨光');
    await key('Escape');await tick(22);
  }
  if(!preview){
    await page.keyboard.down('s');await page.keyboard.down('Shift');await walk(192,false);await walk(155,false);
    await page.keyboard.up('s');await page.keyboard.up('Shift');await tick(6);
    await key('i');await tick(4);assert.ok((await read()).dialog);
    if(process.argv.includes('--star')){
      assert.ok((await page.locator('#star-inscription').textContent()).includes('越过长桥的第一缕晨光'));
      await wait('star-letter');
      await key('Escape');await page.keyboard.down('s');await page.keyboard.down('Shift');
      for(const s of [115,75,35,.8])await walk(s,false);
      await page.keyboard.up('s');await page.keyboard.up('Shift');await tick(10);
      await key('e');await tick(4);assert.equal((await read()).state,'idle');
      await key('i');await tick(4);assert.ok((await read()).dialog);
      assert.ok((await page.locator('#star-inscription').textContent()).includes('越过长桥的第一缕晨光'));
    }
  }else await key('i');
  await key('r');await tick(4);const reset=await shot('reset');
  assert.ok(!reset.dialog&&!reset.answerVisible&&!reset.letter&&!reset.marks&&reset.state==='idle'&&reset.feet[2]===0);
  assert.deepEqual(result.errors,[]);console.log('Passed',hash,dir);
}finally{writeFileSync(dir+'report.json',JSON.stringify(result,null,2));server?.kill();await browser.close()}
