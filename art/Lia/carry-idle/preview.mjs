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
const glb=read('Lia-carry-idle.glb'),validation=JSON.parse(read('geometry.json'));
const hash=createHash('sha256').update(glb).digest('hex');
assert.equal(validation.glb,hash);
const g=await new GLTFLoader().parseAsync(glb.buffer.slice(glb.byteOffset,glb.byteOffset+glb.length),'');
assert.equal(g.animations.length,1);
const clip=g.animations[0],mixer=new T.AnimationMixer(g.scene),action=mixer.clipAction(clip);
assert.equal(clip.duration,12);
assert.equal(clip.name,'Lia_CarryIdle');
action.setLoop(T.LoopOnce,1);action.clampWhenFinished=true;action.play();
const boots=g.scene.getObjectByName('Saddle'),positions=boots.geometry.attributes.position;
const soles=[];
for(let i=0;i<positions.count;i++)if(positions.getY(i)<.002)soles.push([i,new T.Vector3().fromBufferAttribute(positions,i)]);
assert(soles.length>10);
let maxDrift=0,blinkCount=0,lastBlink=0;
const point=new T.Vector3(),keys=['Hips','Head','Hand_L','Hand_R','Index3_R','Foot_L','Foot_R','Atlas'];
const samples=[],atlas=g.scene.getObjectByName('Atlas');
let skin,gripDrift=0;
g.scene.traverse(o=>{if(o.isMesh&&o.material.name.includes('hands'))skin=o});
const contact=[];
const inv=new T.Matrix4();
function inBook(i){return skin.getVertexPosition(i,point).applyMatrix4(skin.matrixWorld).applyMatrix4(inv)}

for(let i=0;i<=720;i++){
 action.time=i/60;mixer.update(0);g.scene.updateMatrixWorld(true);
 inv.copy(atlas.matrixWorld).invert();
 if(i===0){
   const vertices=Array.from({length:skin.geometry.attributes.position.count},(_,j)=>inBook(j).clone());
   for(const coords of Object.values(validation.tips)){
     const p=new T.Vector3(...coords);
     const ds=vertices.map(v=>v.distanceToSquared(p));
     const j=ds.indexOf(Math.min(...ds));
     assert(ds[j]<1e-10,Math.sqrt(ds[j]));
     contact.push([j,p]);
   }
 }
 for(const [j,p] of contact)gripDrift=Math.max(gripDrift,inBook(j).distanceTo(p));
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
console.log({gripDrift,maxDrift,loopGap,seamDelta,blinkCount,soleVertices:soles.length});
assert(gripDrift<.00002&&maxDrift<.00001&&loopGap<.00001&&seamDelta<.0001&&blinkCount===4);
const base=read('../full/viewer.js','utf8').replace('if(kind==7.){',`
 if(kind==8.){
  float grain=fract(sin(dot(floor(P.xy*2300.),vec2(47.712,13.171)))*46379.203);
  c*=mix(vec3(.63,.59,.58),vec3(1.09,1.09,1.07),smoothstep(-.35,.65,k))*(.935+.12*grain);
  c+=vec3(.036,.072,.08)*rim;
 }else if(kind==7.){`),rig=read('../rig/viewer.js','utf8');
const shader=rig.slice(rig.indexOf('const vs='),rig.indexOf('const $='))
 .replace('#include <skinning_pars_vertex>','#include <skinning_pars_vertex>\n#include <morphtarget_pars_vertex>')
 .replace('#include <skinbase_vertex>','#include <morphtarget_vertex>\n  #include <skinbase_vertex>');
const code=base.slice(0,base.indexOf('function paint()'))+
  base.slice(base.indexOf('const vs='),base.indexOf('const loader=')).replace('const vs=', 'const solid=')+shader+
  rig.slice(rig.indexOf('canvas.onpointerdown'),rig.indexOf('let last=')).replace('hand?15:5','13')+read('viewer.js','utf8');
const pack=await rolldown({input:'viewer.js',plugins:[{name:'lia-carry-idle',load(id){if(id.endsWith('viewer.js'))return code}}]});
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
 const before=await p.locator('canvas').screenshot();
 await p.mouse.move(582,425);await p.mouse.down();await p.mouse.move(695,432,{steps:5});await p.mouse.up();await settle();
 const spun=await p.locator('canvas').screenshot();assert(!spun.equals(before));
 await p.mouse.wheel(0,-160);await settle();assert(!spun.equals(await p.locator('canvas').screenshot()));
 await click('1×');await click('0.5×');await click('0.25×');
 for(const view of ['神态','正面','抱书','左手','右手','站姿','背面','全身','斜侧'])await click(view);
 await slider.press('End');assert.equal(await now(),12);
 await click('播放');await p.waitForTimeout(210);assert(await now()<1);
 await click('暂停');
 for(const width of [320,360,390]){
   await p.setViewportSize({width,height:760});await settle();
   assert(await p.evaluate(()=>[...document.querySelectorAll('button,input,output')].every(b=>b.getBoundingClientRect().left>=0&&b.getBoundingClientRect().right<=innerWidth)));
 }
 await click('抱书');await settle();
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
 await sheet('poses.jpg',[['等候',.2],['侧望',3.5],['低头托书',8.14],['放松',10.6]].map(([label,t])=>[label,t,'full',-.12,1.98,1.31]),396,536,4);
 await sheet('details.jpg',[['侧望',3.3,'face'],['眨眼',4.7,'face'],['托书',8.15,'hold'],['左手',8.14,'left'],['右手',8.14,'right'],['腰包',3.5,'hold',1.44,2.4,1.09]],412,444,3);
 assert.deepEqual(errors,[]);
 const final=process.argv.includes('--final');
 if(final){
    const ff=String.raw`D:\MagicModelTools\HairDeck\.venv\Lib\site-packages\imageio_ffmpeg\binaries\ffmpeg-win-x86_64-v7.1.exe`;
    await p.setViewportSize({width:1280,height:1080});
    const proc=spawn(ff,['-y','-v','error','-f','image2pipe','-framerate','30','-c:v','mjpeg','-i','-','-c:v','libx264','-preset','fast','-crf','15','-pix_fmt','yuv420p','-movflags','+faststart','Lia-carry-idle.mp4'],{stdio:['pipe','ignore','inherit']});
    const closed=once(proc,'close');
    const board=createCanvas(1280,1080),ctx=board.getContext('2d');
    await p.setViewportSize({width:640,height:1080});
    for(let i=0;i<360;i++){
      ctx.drawImage(await loadImage(await shot(i/30,'full',-.21,1.085)),0,0);
      ctx.drawImage(await loadImage(await shot(i/30,'full',.33,1.93,1.305,.04)),640,0);
      if(!proc.stdin.write(board.toBuffer('image/jpeg',96)))await once(proc.stdin,'drain');
    }
    proc.stdin.end();assert.equal((await closed)[0],0);
    const test=spawn(ff,['-v','error','-xerror','-i','Lia-carry-idle.mp4','-progress','pipe:1','-f','null','-'],{stdio:['ignore','pipe','inherit']});
    let log='';test.stdout.on('data',b=>log+=b);assert.equal((await once(test,'close'))[0],0);
    assert(log.includes('frame=360')&&log.includes('progress=end'));
 }
 assert.deepEqual(errors,[]);
 write('check.json',JSON.stringify({hash,duration:clip.duration,samples:samples.length,soleVertices:soles.length,gripDrift,maxDrift,loopGap,seamDelta,jointError,blinkCount,final,errors},null,2));
}finally{await br.close()}
