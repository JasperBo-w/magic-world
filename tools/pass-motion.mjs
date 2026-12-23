// Record the real renderer with the same 60 Hz input timeline on both builds.
import {chromium} from 'playwright-core';
import {guard} from './no-pointer-lock.mjs';
import {mkdirSync,writeFileSync,readFileSync,existsSync} from 'node:fs';
import {spawn,execFileSync} from 'node:child_process';
import {once} from 'node:events';
import assert from 'node:assert/strict';
guard(chromium);
const base=process.argv.includes('--baseline');
const regression=!base&&process.argv.includes('--verify');
const root='AI_HANDOFF/evidence/pass-01/',out=root+(base?'v6-motion/':regression?'motion-check/':'motion/');
mkdirSync(out,{recursive:true});
if(base)assert(!existsSync(out+'motion.json'));
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio','--ignore-gpu-blocklist','--use-angle=d3d11']});
const errors=[];
let ff;
try {
  const page=await browser.newPage({viewport:{width:1440,height:810}});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await page.addInitScript(()=>{
    const raf=window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame=f=>{
      if(window.pass?.ready&&(!window.tick||window.tick===f)){window.tick=f;return 0}
      return raf(f);
    };
  });
  await page.goto('http://127.0.0.1:5552/');
  await page.waitForFunction(()=>window.tick!==undefined,null,{timeout:60000,polling:60});
  const build=await page.locator('script[type=module]').getAttribute('src');
  if(base)assert.match(build,/CmUgg1ta/);
  const frames=await page.evaluate(()=>{
    const {avatar,renderer}=pass,root=avatar.body,torso=root.getObjectByName('PartTorso').parent;
    const cape=torso.children.find(o=>o.name==='TravelMantle'||o.geometry?.parameters?.widthSegments===36);
    const parts={};
    for(const n of ['Torso','UpperL','Head','ThighL','FootL','TailL']){
      const part=root.getObjectByName('Part'+n);
      part.geometry.computeBoundingBox();
      const {min,max}=part.geometry.boundingBox;
      parts[n]=[min.toArray(),max.toArray(),part.parent.position.toArray()];
    }
    const c=document.createElement('canvas');c.width=660;c.height=530;
    const ctx=c.getContext('2d');
    let frame=0;
    const point=root.position.clone(),palm=point.clone(),staff=root.getObjectByName('AvatarStaff');
    const boots=['L','R'].map(s=>root.getObjectByName('PartFoot'+s));
    const ground=p=>p.y-pass.walker.world.ground(p.x,p.z);
    const read=()=>{
      const a=cape.geometry.attributes.position;
      const local=i=>point.fromBufferAttribute(a,i).toArray();
      const cols=cape.geometry.parameters.widthSegments+1;
      const shoe=boots.map(o=>{
        const pos=o.geometry.attributes.position;
        let min=Infinity;
        for(let i=0;i<pos.count;i++)min=Math.min(min,ground(point.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld)));
        return min;
      });
      let hemClearance=Infinity;
      for(let i=a.count-cols;i<a.count;i++)
        hemClearance=Math.min(hemClearance,ground(point.fromBufferAttribute(a,i).applyMatrix4(cape.matrixWorld)));
      staff.worldToLocal(avatar.handAnchor('right','palm',palm));
      return {hem:local(a.count-Math.ceil(cols/2)),edge:local(a.count-cols),neck:local(Math.floor(cols/2)),
        shoe,hemClearance,grip:palm.toArray(),
        camera:pass.camera.position.toArray(),rotation:pass.camera.quaternion.toArray(),feet:pass.walker.feet.toArray(),
        yaw:root.rotation.y,visible:root.visible,metrics:cape.userData.metrics?{...cape.userData.metrics}:null};
    };
    document.querySelector('#keys').style.display='none';
    window.record=(n)=>{
      const key=(code,on)=>window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code}));
      if(n===33)key('KeyW',true);
      if(n===81)key('ShiftLeft',true);
      if(n===135){key('KeyW',false);key('ShiftLeft',false)}
      if(n===171)key('ArrowRight',true);
      if(n===190)key('ArrowRight',false);
      if(n===196)key('KeyA',true);
      if(n===214)key('KeyA',false);
      if(n===231)key('KeyR',true);
      if(n===232)key('KeyR',false);
      for(let j=0;j<2;j++)window.tick(1e7+(++frame)*1000/60);
      const a=read();
      ctx.drawImage(renderer.domElement,74,280,660,530,0,0,660,530);
      const data=c.toDataURL('image/jpeg',.95).split(',')[1];
      return {a,data};
    };
    return parts;
  });
  console.log(build,frames);
  const ffmpeg=process.env.FFMPEG_PATH||'D:/MagicModelTools/HairDeck/.venv/Lib/site-packages/imageio_ffmpeg/binaries/ffmpeg-win-x86_64-v7.1.exe';
  if(!regression)ff=spawn(ffmpeg,['-loglevel','error','-y','-f','image2pipe','-vcodec','mjpeg','-framerate','30','-i','-','-an','-c:v','libx264','-threads','4','-pix_fmt','yuv420p','-crf','15','-movflags','+faststart',out+'motion.mp4'],{windowsHide:true,stdio:['pipe','ignore','inherit']});
  const log=[],keys={24:'idle',60:'walk',116:'run',141:'brake',164:'settled',186:'turn',210:'strafe',235:'reset'};
  const prev=base?null:JSON.parse(readFileSync(root+(regression?'DM_Fzhfl/motion/':'v6-motion/')+'motion.json')).log;
  for(let n=0;n<255;n++){
    const {data,a}=await page.evaluate(n=>window.record(n),n);
    const buf=Buffer.from(data,'base64');
    if(ff&&!ff.stdin.write(buf))await once(ff.stdin,'drain');
    if(keys[n]){writeFileSync(out+keys[n]+'.jpg',buf);console.log(n,keys[n],a.hem,a.metrics)}
    if(prev)for(const key of regression?['feet','camera','rotation','hem','grip','neck','shoe']:['feet','camera','rotation'])assert.deepEqual(a[key],prev[n][key],key+' '+n);
    log.push(a);
  }
  if(ff){ff.stdin.end();assert.equal((await once(ff,'exit'))[0],0)}
  assert.deepEqual(errors,[]);
  await page.keyboard.press('v');
  const hidden=await page.evaluate(()=>{window.record(256);return !pass.avatar.body.visible});
  assert(hidden);
  if(!base){
    const worst=(fn)=>Math.max(...log.map(fn));
    const min=(fn)=>Math.min(...log.map(fn));
    const summary={frames:log.length,minHem:min(a=>a.hemClearance),minBoot:min(a=>Math.min(...a.shoe)),
      maxSupport:worst(a=>Math.min(...a.shoe)),maxGripDrift:worst(a=>Math.hypot(...a.grip.map((x,i)=>x-log[0].grip[i]))),
      maxNeckDrift:worst(a=>Math.hypot(...a.neck.map((x,i)=>x-log[0].neck[i])))};
    console.log(summary);
    writeFileSync(out+'summary.json',JSON.stringify({build,...summary},null,2));
    assert.ok(summary.minHem>.054&&summary.maxGripDrift<.001&&summary.maxNeckDrift<.001);
    assert.ok(summary.minBoot>-.005&&summary.maxSupport<.012);
    assert.ok(log[116].hem[2]-log[24].hem[2]>.24&&log[141].hem[2]>log[164].hem[2]+.1);
  }
  if(!base&&!regression){
    const label=(title,x,color)=>"drawtext=fontfile='C\\:/Windows/Fonts/msyh.ttc':text='"+title+
      "':fontcolor="+color+":fontsize=24:x="+x+":y=18";
    const filter=['[0:v][1:v]hstack=inputs=2','pad=1320:592:0:62:color=0x111b25',
      'drawbox=x=658:y=62:w=4:h=530:color=0x111b25:t=fill',label('第六版   调整前',26,'0xe4d6bd'),
      label('第七版   调整后',686,'0xf3d39b')].join(',');
    const encode=args=>execFileSync(ffmpeg,['-loglevel','error','-y',...args],{windowsHide:true});
    encode(['-i',root+'v6-motion/motion.mp4','-i',out+'motion.mp4','-filter_complex',filter,'-an',
      '-c:v','libx264','-threads','5','-crf','18','-pix_fmt','yuv420p','-movflags','+faststart',out+'compare.mp4']);
    encode(['-ss','3.8667','-i',out+'compare.mp4','-frames:v','1','-q:v','2',out+'pair.jpg']);
  }
  writeFileSync(out+'motion.json',JSON.stringify({build,frames,errors,hidden,log}));
} finally {if(ff&&ff.exitCode===null)ff.kill();await browser.close()}
