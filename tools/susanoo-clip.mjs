// Short continuous gameplay capture. Playwright never requests the OS pointer.
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';
import { spawn, execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { writeFileSync, mkdirSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { resolve } from 'node:path';
guard(chromium);
const out=resolve('AI_HANDOFF/evidence/susanoo-remake');
mkdirSync(out,{recursive:true});
const ff=resolve('promo/node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe');
const browser=await chromium.launch({channel:'msedge',args:['--mute-audio','--use-angle=d3d11','--ignore-gpu-blocklist']});
const errors=[];
const fps=24,frames=192;
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('Failed to load resource'))errors.push(m.text().slice(-500));});
  await page.goto('http://127.0.0.1:5551/?sandbox&capture&quality=balanced&third&sound=8.2');
  await page.waitForFunction(()=>window.lab?.ready,null,{timeout:90000});
  const build=await page.evaluate(async()=>{
    lab.begin();await lab.sound.ready;
    lab.sound.master=.62;
    lab.setNight(true,true);
    lab.teleport(2,4,-22,19.9);lab.walker.pitch=.132;
    const s=lab.spells;
    s.select(s.keys().indexOf('susanoo'));
    lab.step(1/30,21);
    window.events=[];
    const cue=lab.sound.cue;
    lab.sound.cue=(name,o)=>{
      if(name.startsWith('susanoo'))events.push([window.frame,name,o?.combo]);
      return cue(name,o);
    };
    return document.querySelector('script[src*="index-"]').src;
  });
  const encode=spawn(ff,['-hide_banner','-loglevel','error','-y','-f','image2pipe','-vcodec','mjpeg','-framerate',String(fps),'-i','pipe:0','-an','-c:v','libx264','-crf','17','-preset','veryfast','-pix_fmt','yuv420p','video-only.mp4'],{cwd:out,stdio:['pipe','ignore','inherit'],windowsHide:true});
  const closed=once(encode,'close');
  try{
    for(let i=0;i<frames;i++){
      const frame=await page.evaluate(async i=>{
        window.frame=i;
        const s=lab.spells;
        if(i===6){s.press();s.release();}
        if(i===62)s.press();
        if(i===93)s.release();
        if(i===94)s.pressRight();
        if(i===97)s.releaseRight();
        if(i===105)s.pressRight();
        if(i===140)s.releaseRight();
        lab.step(1/24);
        const pixels=lab.renderer.domElement.toDataURL('image/jpeg',.957).split(',')[1];
        await lab.sound.advance(1/24);
        return pixels;
      },i);
      const data=Buffer.from(frame,'base64');
      assert.ok(data.length>24000,'Empty WebGL frame '+i);
      if(i%24===0)console.log(i,data.length);
      if([14,22,35,48,69,91,116,139,151,183].includes(i))writeFileSync(out+'/clip-'+i+'.jpg',data);
      if(!encode.stdin.write(data))await once(encode.stdin,'drain');
    }
  }finally{encode.stdin.end();}
  assert.equal((await closed)[0],0);
  const {wav,...result}=await page.evaluate(async()=>{
    const state=lab.spells.__susanoo;
    const audio=await lab.sound.finish();
    return {...audio,state,events,audioErrors:lab.sound.debug().errors,labErrors:lab.errors};
  });
  writeFileSync(out+'/game.wav',Buffer.from(wav,'base64'));
  const run=args=>execFileSync(ff,['-loglevel','error','-y',...args],{cwd:out,windowsHide:true});
  run(['-i','video-only.mp4','-i','game.wav','-t','8','-c:v','copy','-c:a','aac','-b:a','192k','-movflags','+faststart','Susanoo.mp4']);
  run(['-xerror','-i','Susanoo.mp4','-f','null','-']);
  writeFileSync(out+'/clip.json',JSON.stringify({build,frames,fps,errors,...result},null,2));
  console.log(build,result.events,result.peak,result.audioErrors,errors);
  assert.equal(result.events.filter(([,k])=>k==='susanooSlash').length,3);
  for(const cue of ['Awaken','Unfold','IndraCancel','IndraFire','IndraBoom'])assert.ok(result.events.some(([,k])=>k==='susanoo'+cue));
  assert.ok(result.peak>.01&&result.peak<=1&&!errors.length&&!result.labErrors.length&&!result.audioErrors.length);
}finally{await browser.close();}
