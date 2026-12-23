import {readFileSync as read,writeFileSync as write,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {rolldown} from 'rolldown';
import {chromium} from 'playwright-core';
import {createCanvas,loadImage} from '../../../promo/node_modules/@napi-rs/canvas/index.js';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import * as T from 'three';
process.chdir(import.meta.dirname);
const glb=read('Lia-idle.glb'),validation=JSON.parse(read('geometry.json'));
const hash=createHash('sha256').update(glb).digest('hex');
assert.equal(validation.glb,hash);
const g=await new GLTFLoader().parseAsync(glb.buffer.slice(glb.byteOffset,glb.byteOffset+glb.length),'');
assert.equal(g.animations.length,1);
const clip=g.animations[0],mixer=new T.AnimationMixer(g.scene),action=mixer.clipAction(clip);
assert.equal(clip.duration,12);
assert.equal(clip.name,'Lia_Idle');
action.setLoop(T.LoopOnce,1);action.clampWhenFinished=true;action.play();
const boots=g.scene.getObjectByName('Saddle'),positions=boots.geometry.attributes.position;
const soles=[];
for(let i=0;i<positions.count;i++)if(positions.getY(i)<.002)soles.push([i,new T.Vector3().fromBufferAttribute(positions,i)]);
assert(soles.length>10);
let maxDrift=0,blinkCount=0,lastBlink=0;
const point=new T.Vector3(),keys=['Hips','Head','Hand_L','Hand_R','Index3_R','Foot_L','Foot_R'];
const samples=[];
for(let i=0;i<=720;i++){
 action.time=i/60;mixer.update(0);g.scene.updateMatrixWorld(true);
 for(const [index,v] of soles){
   boots.getVertexPosition(index,point);
   maxDrift=Math.max(maxDrift,point.distanceTo(v));
 }
 const b=g.scene.getObjectByName('Expression').morphTargetInfluences[0];
 if(b>.95&&lastBlink<=.95)blinkCount++;lastBlink=b;
 samples.push(keys.map(k=>g.scene.getObjectByName(k).getWorldPosition(new T.Vector3())));
}
const loopGap=Math.max(...samples[0].map((p,i)=>p.distanceTo(samples.at(-1)[i])));
const seamDelta=Math.max(...samples[0].map((p,i)=>samples[1][i].clone().sub(p).sub(p.clone().sub(samples.at(-2)[i])).length()));
console.log({maxDrift,loopGap,seamDelta,blinkCount,soleVertices:soles.length});
assert(maxDrift<.00001&&loopGap<.00001&&seamDelta<.0001&&blinkCount===4);
const base=read('../full/viewer.js','utf8'),rig=read('../rig/viewer.js','utf8');
const shader=rig.slice(rig.indexOf('const vs='),rig.indexOf('const $='))
 .replace('#include <skinning_pars_vertex>','#include <skinning_pars_vertex>\n#include <morphtarget_pars_vertex>')
 .replace('#include <skinbase_vertex>','#include <morphtarget_vertex>\n  #include <skinbase_vertex>');
const code=base.slice(0,base.indexOf('function paint()'))+
  base.slice(base.indexOf('const fs='),base.indexOf('const loader='))+shader+
  rig.slice(rig.indexOf('canvas.onpointerdown'),rig.indexOf('let last='))+read('viewer.js','utf8');
const pack=await rolldown({input:'viewer.js',plugins:[{name:'lia-idle',load(id){if(id.endsWith('viewer.js'))return code}}]});
const {output}=await pack.generate({format:'iife',minify:true});
await pack.close();
const html=read('index.template.html','utf8').replace('__ASSET__',glb.toString('base64'))
 .replace('__SCRIPT__',()=>output[0].code.replaceAll('</script','<\\/script'));
write('index.html',html);
const br=await chromium.launch({channel:existsSync(chromium.executablePath())?'chromium':'msedge',args:['--ignore-gpu-blocklist','--use-angle=d3d11']});
try{
 const p=await br.newPage({viewport:{width:1280,height:820}});
 const errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
 p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text())}});
 await p.goto(pathToFileURL(resolve('index.html')).href);
 await p.waitForFunction(()=>window.ready,null,{timeout:12000});
 const click=name=>p.getByRole('button',{name,exact:true}).click({timeout:4000});
 const settle=()=>p.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok()))));
 const slider=p.locator('input'),now=async()=>Number(await slider.inputValue());
 const a=await now();await p.waitForTimeout(300);assert(await now()>a);
 await p.screenshot({path:'viewer.jpg',quality:95});
 await click('暂停');const b=await now();await p.waitForTimeout(130);assert.equal(await now(),b);
 await click('1×');await click('0.5×');await click('0.25×');
 for(const view of ['神态','正面','呼吸','左手','右手','脚步','背面','全身','斜侧'])await click(view);
 await slider.press('End');assert.equal(await now(),12);
 await click('播放');await p.waitForTimeout(210);assert(await now()<1);
 await click('暂停');
 for(const width of [320,360,390]){
   await p.setViewportSize({width,height:760});await settle();
   assert(await p.evaluate(()=>[...document.querySelectorAll('button,input,output')].every(b=>b.getBoundingClientRect().left>=0&&b.getBoundingClientRect().right<=innerWidth)));
 }
 await p.screenshot({path:'mobile.jpg',quality:94});
 await p.evaluate(()=>window.clean=true);
 let jointError=0;
 for(const [i,record] of Object.entries(validation.markers)){
   const {joints,duration}=await p.evaluate(t=>stateAt(t),i/30);assert.equal(duration,12);
   for(const [name,v] of Object.entries(record))jointError=Math.max(jointError,Math.hypot(...v.map((x,k)=>x-joints[name][k])));
 }
 console.log({jointError});assert(jointError<.00001);
 const shot=async(...args)=>Buffer.from(await p.evaluate(v=>shot(...v),args),'base64');
 async function sheet(file,views,w,h,n){
   await p.setViewportSize({width:w,height:h});
   const board=createCanvas(n*w,(h+40)*Math.ceil(views.length/n)),ctx=board.getContext('2d');
   ctx.fillStyle='#fff9ee';ctx.fillRect(0,0,board.width,board.height);
   ctx.fillStyle='#235253';ctx.font='bold 18px "Microsoft YaHei"';ctx.textAlign='center';
   for(const [i,[label,...args]] of views.entries()){
     const x=i%n*w,y=Math.floor(i/n)*(h+40);
     ctx.drawImage(await loadImage(await shot(...args)),x,y,w,h);ctx.fillText(label,x+w/2,y+h+26);
   }
   write(file,board.toBuffer('image/jpeg',97));
 }
 await sheet('blink.jpg',[1.86,1.915,1.967,2.06,2.1,5.08].map(t=>[t+' s',t,'face',0,6.6,1.565]),430,430,3);
 await sheet('idle.jpg',[['放松',.2],['侧望',3.65],['低头',8.56]].map(([label,t])=>[label,t,'full',-.19,1.095]),425,882,3);
 await sheet('details.jpg',[['神态',3.64,'face',-.15],['呼吸',5.61,'chest',-.51],['左手',7.22,'left',-.84],
   ['右手',4.23,'right',.86],['侧面',8.62,'face',-1.36],['落脚',9.05,'boots',-.57]],410,440,3);
 assert.deepEqual(errors,[]);
 const final=process.argv.includes('--final');
 if(final){
    const ff=String.raw`D:\MagicModelTools\HairDeck\.venv\Lib\site-packages\imageio_ffmpeg\binaries\ffmpeg-win-x86_64-v7.1.exe`;
    await p.setViewportSize({width:800,height:1080});
    const proc=spawn(ff,['-y','-v','error','-f','image2pipe','-framerate','30','-c:v','mjpeg','-i','-','-c:v','libx264','-preset','fast','-crf','15','-pix_fmt','yuv420p','-movflags','+faststart','Lia-idle.mp4'],{stdio:['pipe','ignore','inherit']});
    const closed=once(proc,'close');
    for(let i=0;i<360;i++)if(!proc.stdin.write(await shot(i/30,'full',-.18,1.085)))await once(proc.stdin,'drain');
    proc.stdin.end();assert.equal((await closed)[0],0);
    const test=spawn(ff,['-v','error','-xerror','-i','Lia-idle.mp4','-progress','pipe:1','-f','null','-'],{stdio:['ignore','pipe','inherit']});
    let log='';test.stdout.on('data',b=>log+=b);assert.equal((await once(test,'close'))[0],0);
    assert(log.includes('frame=360')&&log.includes('progress=end'));
 }
 assert.deepEqual(errors,[]);
 write('check.json',JSON.stringify({hash,duration:clip.duration,samples:samples.length,soleVertices:soles.length,maxDrift,loopGap,seamDelta,jointError,blinkCount,final,errors},null,2));
}finally{await br.close()}
