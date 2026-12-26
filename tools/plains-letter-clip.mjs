// Capture a short edit from one real trip. Keep the DOM invitation, the scene
// and the WebAudio cues on a shared 30 Hz clock, including at the two cuts.
// --skyship follows a named star all the way to the academy gate.
import {chromium} from 'playwright-core';
import {guard} from './no-pointer-lock.mjs';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {once} from 'node:events';
import {spawn,execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
guard(chromium);
const stage=process.argv.includes('--stage'),dist=stage?'node_modules/.cache/plains-preview':'dist-plains';
const hash=readFileSync(dist+'/index.html','utf8').match(/index-([\w-]+)\.js/)[1];
const star=process.argv.includes('--star'),voyage=process.argv.includes('--skyship');
const dir='AI_HANDOFF/evidence/plains-01/'+hash+(voyage?'/skyship/':star?'/star/':'/letter/'),site='http://127.0.0.1:'+(stage?15559:5553)+'/';
const info={hash,errors:[],fps:30,frames:0,cuts:[],views:[]};
mkdirSync(dir,{recursive:true});
const ffmpeg=process.env.FFMPEG_PATH||'promo/node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe';
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio','--ignore-gpu-blocklist','--use-angle=d3d11']});
const ff=spawn(ffmpeg,['-loglevel','error','-y','-f','image2pipe','-framerate','30','-vcodec','mjpeg','-i','-','-an',
  '-c:v','libx264','-threads','4','-preset','veryfast','-crf','16','-pix_fmt','yuv420p',dir+'picture.mp4'],
  {windowsHide:true,stdio:['pipe','ignore','inherit']});
const done=once(ff,'exit');
let server;
try{
  if(stage){
    server=spawn(process.execPath,['tools/serve.mjs',dist,'15559'],{windowsHide:true});
    await Promise.race([once(server.stdout,'data'),once(server,'exit').then(()=>{throw Error('Port in use')})]);
  }
  const page=await browser.newPage({viewport:voyage?{width:1920,height:1080}:{width:1280,height:720}});
  page.on('pageerror',e=>info.errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'||/GL_(INVALID|OUT_OF_MEMORY)|NaN/.test(m.text()))info.errors.push(m.text())});
  page.on('response',r=>{if(r.status()>=400)info.errors.push(r.url())});
  await page.addInitScript(()=>{
    const raf=requestAnimationFrame.bind(window);
    window.requestAnimationFrame=fn=>window.plains?.ready?(window.advance=fn):raf(fn);
    window.cueTime=0;
    window.AudioContext=class extends OfflineAudioContext{
      constructor(){super(1,48000*38,48000);window.soundtrack=this}
      get currentTime(){return window.cueTime}
      resume(){return Promise.resolve()}
    };
    window.step=(ms=1000/30)=>window.advance(window.clock=(window.clock??performance.now()+500)+ms);
  });
  await page.goto(site+(voyage?'?climb=bridge&star&third':star?'?climb=bridge&star':'?post=bird'));
  await page.waitForFunction(()=>!!window.advance,null,{polling:100,timeout:120000});
  assert.ok(await page.evaluate(h=>document.querySelector('script[type=module]').src.endsWith(h+'.js'),hash));
  await page.addStyleTag({content:'#keys,#end,#star-watch .leave{display:none!important} #star-name{caret-color:transparent}'});
  async function render(name,frames){
    info.cuts.push([name,info.frames]);
    for(let j=0;j<frames;j++){
      const i=info.frames;
      const f=await page.evaluate(i=>{
        window.cueTime=i/30;window.step();
        const {courier:c,watch,renderer:r,climb,walker,airMail}=window.plains;
        const dom=c.state==='reading'||watch.phase==='writing'||!document.querySelector('.inscribed').hidden;
        return {state:c.state,phase:watch.phase,star:watch.name,flight:airMail?.elapsed,gate:airMail?.delivery,gl:r.getContext().getError(),s:climb.progress,feet:walker.feet.toArray(),
          image:dom?null:r.domElement.toDataURL('image/jpeg',.95).split(',')[1]};
      },i);
      const {image,...data}=f;assert.equal(data.gl,0);
      let bytes;
      if(image)bytes=Buffer.from(image,'base64');
      else{
        await page.evaluate(i=>{
          const dialog=document.querySelector('dialog[open]');
          for(const a of dialog.getAnimations({subtree:true})){
            a.firstFrame??=i;a.pause();a.currentTime=(i-a.firstFrame)*1000/30;
          }
        },i);
        bytes=await page.screenshot({type:'jpeg',quality:95});
      }
      if(!ff.stdin.write(bytes))await once(ff.stdin,'drain');
      if(j===0||j===frames-1||i%15===0)info.views.push({i,name,...data});
      if(j===Math.floor(frames*.6)||name==='bell'&&[38,84].includes(j))writeFileSync(dir+'film-'+name+'-'+j+'.jpg',bytes);
      info.frames++;
    }
    console.log(name,info.frames);
  }
  async function cutTo(target){
    const s=await page.evaluate(target=>{
      window.cueTime=35;
      for(let j=0;j<650&&plains.climb.progress<target;j++)window.step(60);
      return plains.climb.progress;
    },target);assert.ok(s>=target);
  }
  if(voyage){
    // Use the same named trip for the night sky, crest, flight and gate.
    // Trim only the approach to midspan and the middle of the final walk.
    const key=k=>page.keyboard.press(k),down=k=>page.keyboard.down(k),up=k=>page.keyboard.up(k);
    const advance=async target=>{
      const t=await page.evaluate(target=>{
        const p=plains,r=p.renderer,render=r.render;
        r.render=()=>{};
        try{for(let j=0;j<620&&p.viaduct.t<target;j++)window.step(50)}
        finally{r.render=render}
        return p.viaduct.t;
      },target);
      assert.ok(t>=target&&t-target<.5);
    };
    await render('bridge',26);await key('f');await render('rise',105);
    for(const glyph of '风与晨曦'){await page.keyboard.insertText(glyph);await render('write',6)}
    await key('Enter');await render('chart',79);await key('Escape');await render('dawn',33);
    assert.equal(await page.evaluate(()=>plains.watch.name),'风与晨曦');
    await down('Shift');await down('w');await advance(80.8);await render('approach',43);
    await up('w');await up('Shift');await render('look',15);await key('e');
    await render('hail',78);await render('broadside',133);await render('lantern',114);
    await down('w');await down('Shift');await render('guide',59);await advance(172.6);
    await render('door',109);await up('Shift');await up('w');await render('reply',57);
    await down('f');await render('inscription',59);
    assert.ok(await page.evaluate(()=>plains.airMail.delivery>4&&plains.camera.zoom>1.38));
  }else if(star){
    await render('bridge',24);await page.keyboard.press('f');await render('rise',126);
    assert.equal(await page.evaluate(()=>plains.watch.phase),'writing');
    await page.keyboard.insertText('晨');await render('first',13);
    await page.keyboard.insertText('羽');await render('name',25);await page.keyboard.press('Enter');
    await render('chart',144);assert.equal(await page.evaluate(()=>plains.watch.name),'晨羽');
    await page.keyboard.press('Escape');await render('return',36);
    await page.keyboard.press('i');await render('letter',88);
    assert.ok((await page.locator('#star-inscription').textContent()).includes('晨羽'));
  }else{
    await render('post',24);await page.keyboard.press('e');await render('flight',97);
    await page.keyboard.down('Shift');await page.keyboard.down('w');
    await cutTo(16);await render('feather',77);
    await cutTo(194);await render('arch',76);
    await page.keyboard.up('w');await page.keyboard.up('Shift');await render('perch',39);
    assert.equal(await page.evaluate(()=>plains.courier.state),'waiting');
    await page.keyboard.press('e');await render('receive',24);await render('read',107);
    assert.equal(await page.evaluate(()=>plains.courier.state),'reading');
    await page.keyboard.press('e');await render('bell',178);
    assert.equal(await page.evaluate(()=>plains.courier.state),'received');
  }
  const audio=await page.evaluate(async seconds=>{
    const buffer=await window.soundtrack.startRendering(),x=buffer.getChannelData(0);
    const samples=x.subarray(0,Math.round(seconds*buffer.sampleRate));
    let peak=0,bad=0,sum=0;
    for(const v of samples){peak=Math.max(peak,Math.abs(v));if(!Number.isFinite(v))bad++;sum+=v*v}
    const data=new Uint8Array(samples.buffer,0,samples.byteLength);
    let raw='';for(let j=0;j<data.length;j+=16384)raw+=String.fromCharCode(...data.subarray(j,j+16384));
    return {peak,bad,rms:Math.sqrt(sum/samples.length),rate:buffer.sampleRate,data:btoa(raw)};
  },info.frames/30);
  const {data,...stats}=audio;info.audio=stats;
  assert.ok(stats.peak<.98&&stats.rms>.001&&!stats.bad);assert.deepEqual(info.errors,[]);
  ff.stdin.end();assert.equal((await done)[0],0);
  execFileSync(ffmpeg,['-loglevel','error','-y','-i',dir+'picture.mp4','-f','f32le','-ar','48000','-ac','1','-i','-',
    '-af','afade=t=out:st='+(info.frames/30-.5)+':d=0.5','-c:v','copy','-c:a','aac','-b:a','160k','-movflags','+faststart',
    dir+(voyage?'morning-star.mp4':star?'first-star.mp4':'invitation.mp4')],{input:Buffer.from(data,'base64'),windowsHide:true});
  console.log(hash,info.frames,stats);
}finally{
  if(!ff.stdin.writableEnded)ff.stdin.end();
  writeFileSync(dir+'film.json',JSON.stringify(info,null,2));server?.kill();await browser.close();
}
