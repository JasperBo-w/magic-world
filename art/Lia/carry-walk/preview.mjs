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
const glb=read('Lia-carry-walk.glb'),validation=JSON.parse(read('geometry.json'));
const hash=createHash('sha256').update(glb).digest('hex');
assert.equal(validation.glb,hash);
const g=await new GLTFLoader().parseAsync(glb.buffer.slice(glb.byteOffset,glb.byteOffset+glb.length),'');
assert.equal(g.animations.length,1);
const clip=g.animations[0],mixer=new T.AnimationMixer(g.scene),action=mixer.clipAction(clip);
assert(Math.abs(clip.duration-1.1)<1e-6);
assert.equal(clip.name,'Lia_CarryWalk');
action.setLoop(T.LoopOnce,1);action.clampWhenFinished=true;action.play();
const boots=g.scene.getObjectByName('Saddle'),positions=boots.geometry.attributes.position;
const soles=[[],[]],stride=g.scene.getObjectByName('Lia_Rig').userData.strideMeters;
assert.equal(stride,1.23);
for(let i=0;i<positions.count;i++)if(positions.getY(i)<.045)soles[+(positions.getX(i)<0)].push(i);
const keys=['Hips','Head','Hand_L','Hand_R','Shin_L','Shin_R','Foot_L','Foot_R','Toe_L','Toe_R','Atlas'];
const samples=[],previous=[],anchor=[];
let flatDrift=0,contactSlip=0,maxFloorError=0,clearance=0,minAnkleGap=Infinity;
const atlas=g.scene.getObjectByName('Atlas');
let skin,gripDrift=0;
g.scene.traverse(o=>{if(o.isMesh&&o.material.name.includes('hands'))skin=o});
const contact=[];
const inv=new T.Matrix4(),point=new T.Vector3();
function inBook(i){return skin.getVertexPosition(i,point).applyMatrix4(skin.matrixWorld).applyMatrix4(inv)}

const original=await new GLTFLoader().parseAsync(Uint8Array.from(read('../walk/Lia-walk.glb')).buffer,'');
const oldMixer=new T.AnimationMixer(original.scene),oldWalk=oldMixer.clipAction(original.animations[0]);
oldWalk.setLoop(T.LoopOnce,1);oldWalk.clampWhenFinished=true;oldWalk.play();
let legError=0;
const divisions=264;
for(let i=0;i<=divisions;i++){
 const phase=i/divisions;
 action.time=phase*clip.duration;mixer.update(0);g.scene.updateMatrixWorld(true);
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
 oldWalk.time=phase*oldWalk.getClip().duration;oldMixer.update(0);original.scene.updateMatrixWorld(true);
 for(const name of ['Hips','Thigh_L','Thigh_R','Shin_L','Shin_R','Foot_L','Foot_R','Toe_L','Toe_R']){
   const a=g.scene.getObjectByName(name),b=original.scene.getObjectByName(name);
   legError=Math.max(legError,a.getWorldPosition(new T.Vector3()).distanceTo(b.getWorldPosition(new T.Vector3())));
 }
 const floors=[];
 for(const [side,indices] of soles.entries()){
   const p=(phase+.5*side)%1;
   const world=indices.map(id=>{
     const pt=boots.getVertexPosition(id,new T.Vector3());pt.z+=stride*phase;return pt;
   });
   const floor=Math.min(...world.map(pt=>pt.y));
   floors.push(floor);
   if(p>.115&&p<.35){
     if(!anchor[side])anchor[side]=world;
     flatDrift=Math.max(flatDrift,...world.map((pt,j)=>pt.distanceTo(anchor[side][j])));
   }else anchor[side]=null;
   if(previous[side]&&p>.003&&p<.574){
     // Follow the active contact patch, including changes from heel to toe.
     const sum=world.map((pt,j)=>pt.y+previous[side][j].y);
     const j=sum.indexOf(Math.min(...sum));
     contactSlip=Math.max(contactSlip,Math.abs(world[j].z-previous[side][j].z));
   }
   previous[side]=world;
 }
 const joints=keys.map(k=>g.scene.getObjectByName(k).getWorldPosition(new T.Vector3()));
 minAnkleGap=Math.min(minAnkleGap,joints[6].x-joints[7].x);
 maxFloorError=Math.max(maxFloorError,Math.abs(Math.min(...floors)));
 clearance=Math.max(clearance,...floors);
 samples.push(joints);
}
const loopGap=Math.max(...samples[0].map((p,i)=>p.distanceTo(samples.at(-1)[i])));
const seamDelta=Math.max(...samples[0].map((p,i)=>samples[1][i].clone().sub(p).sub(p.clone().sub(samples.at(-2)[i])).length()));
const heights=samples.map(j=>j.at(-1).y),bookRise=Math.max(...heights)-Math.min(...heights);
const metrics={bookRise,gripDrift,legError,flatDrift,contactSlip,loopGap,seamDelta,maxFloorError,clearance,minAnkleGap};
console.log(metrics);
assert(legError<.00001&&gripDrift<.0001&&bookRise>.01&&bookRise<.05);
assert(flatDrift<.0005&&contactSlip<.0005&&loopGap<.00001&&seamDelta<.001);
assert(maxFloorError<.0005&&clearance>.045&&minAnkleGap>.16);
const base=read('../full/viewer.js','utf8').replace('if(kind==7.){',`
 if(kind==8.){
  float grain=fract(sin(dot(floor(P.xy*2300.),vec2(47.712,13.171)))*46379.203);
  c*=mix(vec3(.63,.59,.58),vec3(1.09,1.09,1.07),smoothstep(-.35,.65,k))*(.935+.12*grain);
  c+=vec3(.036,.072,.08)*rim;
 }else if(kind==7.){`)
 .replace('const pixel=', 'const ground=new T.Vector4();const pixel=')
 .replace('uniforms:{source:', 'uniforms:{ground:{value:ground},source:')
 .replace('uniform vec4 feet;', 'uniform vec4 feet,ground;')
 .replace('.29*exp(-min(dot(a*a,falloff),dot(b*b,falloff)))',
   '.29*max((1.-.82*ground.z)*exp(-dot(a*a,falloff)),(1.-.82*ground.w)*exp(-dot(b*b,falloff)))')
 .replace('c*=1.-feet.w*shadow',`
 float side=abs(ground.y);
 if(side>.16){
  float travel=q.x/(ground.y*1.23)+ground.x;
  float grid=abs(fract(travel*6.+.5)-.5);
  float ticks=(1.-smoothstep(.009,.026,grid))*(1.-smoothstep(.005,.012,abs(q.y+.026)));
  shadow+=smoothstep(.16,.7,side)*exp(-1.4*q.x*q.x)*(.21*ticks+.11*(1.-smoothstep(.0005,.003,abs(q.y+.012))));
 }
 c*=1.-feet.w*shadow`),rig=read('../rig/viewer.js','utf8');
const shader=rig.slice(rig.indexOf('const vs='),rig.indexOf('const $='))
 .replace('#include <skinning_pars_vertex>','#include <skinning_pars_vertex>\n#include <morphtarget_pars_vertex>')
 .replace('#include <skinbase_vertex>','#include <morphtarget_vertex>\n  #include <skinbase_vertex>');
const code=base.slice(0,base.indexOf('function paint()'))+
  base.slice(base.indexOf('const vs='),base.indexOf('const loader=')).replace('const vs=', 'const solid=')+shader+
  rig.slice(rig.indexOf('canvas.onpointerdown'),rig.indexOf('let last=')).replace('hand?15:5','13')+read('viewer.js','utf8');
const pack=await rolldown({input:'viewer.js',plugins:[{name:'lia-carry-walk',load(id){if(id.endsWith('viewer.js'))return code}}]});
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
 const a=await now();await p.waitForTimeout(300);assert(await now()!==a);
 await p.screenshot({path:'viewer.jpg',quality:95});
 await click('暂停');const b=await now();await p.waitForTimeout(130);assert.equal(await now(),b);
 const fullView=await p.locator('canvas').screenshot();
 for(const key of ['hold','boots','side','']){
   await p.evaluate(key=>{location.hash=key},key);await settle();
   assert.equal(await p.locator('[data-focus][aria-pressed=true]').getAttribute('data-focus'),
     key==='side'||!key?'full':key);
   assert.equal((await p.locator('canvas').screenshot()).equals(fullView),!key);
   assert.equal(await now(),b);
 }
 const before=await p.locator('canvas').screenshot();
 await p.mouse.move(582,425);await p.mouse.down();await p.mouse.move(695,432,{steps:5});await p.mouse.up();await settle();
 const spun=await p.locator('canvas').screenshot();assert(!spun.equals(before));
 await p.mouse.wheel(0,-160);await settle();assert(!spun.equals(await p.locator('canvas').screenshot()));
 await click('1×');await click('0.5×');await click('0.25×');
 for(const view of ['抱书','左手','右手','正面','步态','侧面','脚步','背面','全身','斜侧'])await click(view);
 await slider.press('End');assert.equal(await now(),1.1);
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
   const {joints,duration}=await p.evaluate(t=>stateAt(t),i/60);assert.equal(duration,1.1);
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
 const stages=['左脚跟落地','双脚承重','右脚蹬地','双腿交错','右腿前摆','右脚跟落地'];
 const times=[0,.052,.098,.272,.414,.55];
 await sheet('walk.jpg',times.map((t,i)=>[stages[i],t,'full',-1.45,1.108,.834]),382,618,3);
 await sheet('angles.jpg',[-.04,-.83,1.56,3.08].map((a,i)=>[['正面','斜侧','侧面','背面'][i],.035,'full',a,1.12,.834]),410,700,4);
 await sheet('grip.jpg',[['左足承重',.21,'hold'],['右足承重',.76,'hold'],['腰包',.03,'hold',1.28,2.56,1.11],['左手托底',.17,'left'],['右手扶书',.72,'right'],['迈步',.46,'full',-.56,1.85,1.246]],420,470,3);
 await sheet('boots.jpg',times.map((t,i)=>[stages[i],t,'boots',-1.57,3.25,.206]),576,342,3);
 assert.deepEqual(errors,[]);
 const final=process.argv.includes('--final');
 if(final){
    const ff=String.raw`D:\MagicModelTools\HairDeck\.venv\Lib\site-packages\imageio_ffmpeg\binaries\ffmpeg-win-x86_64-v7.1.exe`;
    await p.setViewportSize({width:900,height:1152});
    const proc=spawn(ff,['-y','-v','error','-f','image2pipe','-framerate','30','-c:v','mjpeg','-i','-','-c:v','libx264','-preset','fast','-crf','15','-pix_fmt','yuv420p','-movflags','+faststart','Lia-carry-walk.mp4'],{stdio:['pipe','ignore','inherit']});
    const closed=once(proc,'close');
    for(let i=0;i<264;i++){
      const [view,angle,zoom,focus]=[['full',-.68,1.08,.84],['full',1.57,1.08,.84],['hold',.27,1.96,1.25],['full',.05,1.08,.84]][Math.floor(i/66)];
      if(!proc.stdin.write(await shot(i%33/30,view,angle,zoom,focus)))await once(proc.stdin,'drain');
    }
    proc.stdin.end();assert.equal((await closed)[0],0);
    const test=spawn(ff,['-v','error','-xerror','-i','Lia-carry-walk.mp4','-progress','pipe:1','-f','null','-'],{stdio:['ignore','pipe','inherit']});
    let log='';test.stdout.on('data',b=>log+=b);assert.equal((await once(test,'close'))[0],0);
    assert(log.includes('frame=264')&&log.includes('progress=end'));
 }
 assert.deepEqual(errors,[]);
 write('check.json',JSON.stringify({hash,duration:clip.duration,samples:samples.length,stride,...metrics,jointError,final,errors},null,2));
}finally{await br.close()}
