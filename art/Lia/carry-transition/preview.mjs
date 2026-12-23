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
const glb=read('Lia-carry-transition.glb'),validation=JSON.parse(read('geometry.json'));
const hash=createHash('sha256').update(glb).digest('hex');
assert.equal(validation.glb,hash);
const g=await new GLTFLoader().parseAsync(glb.buffer.slice(glb.byteOffset,glb.byteOffset+glb.length),'');
assert.equal(g.animations.length,1);
const clip=g.animations[0],mixer=new T.AnimationMixer(g.scene),action=mixer.clipAction(clip);
assert(Math.abs(clip.duration-7.5)<1e-6);
assert.equal(clip.name,'Lia_CarryStartWalkStop');
action.setLoop(T.LoopOnce,1);action.clampWhenFinished=true;action.play();
const boots=g.scene.getObjectByName('Saddle'),positions=boots.geometry.attributes.position;
const soles=[[],[]],stride=g.scene.getObjectByName('Lia_Rig').userData.strideMeters;
assert.equal(stride,1.23);
for(let i=0;i<positions.count;i++)if(positions.getY(i)<.045)soles[+(positions.getX(i)<0)].push(i);
const keys=['Hips','Head','Hand_L','Hand_R','Shin_L','Shin_R','Foot_L','Foot_R','Toe_L','Toe_R','Atlas'];
const samples=[],previous=[],anchor=[];
const atlas=g.scene.getObjectByName('Atlas');
let skin,gripDrift=0;
g.scene.traverse(o=>{if(o.isMesh&&o.material.name.includes('hands'))skin=o});
const contact=[];
const inv=new T.Matrix4(),point=new T.Vector3();
function inBook(i){return skin.getVertexPosition(i,point).applyMatrix4(skin.matrixWorld).applyMatrix4(inv)}

const route=await new GLTFLoader().parseAsync(Uint8Array.from(read('../transition/Lia-transition.glb')).buffer,'');
const pathMixer=new T.AnimationMixer(route.scene),pathAction=pathMixer.clipAction(route.animations[0]);
pathAction.setLoop(T.LoopOnce,1);pathAction.clampWhenFinished=true;pathAction.play();
let legError=0;
const ref=await new GLTFLoader().parseAsync(Uint8Array.from(read('../carry-walk/Lia-carry-walk.glb')).buffer,'');
const refMixer=new T.AnimationMixer(ref.scene),refAction=refMixer.clipAction(ref.animations[0]).play();
let flatDrift=0,contactSlip=0,maxFloorError=0,clearance=0,minAnkleGap=Infinity,maxWalkDelta=0;
let supportError=0,lastZ=0,peak=0,walkSamples=0,blinkCount=0,lastEye=0;
const divisions=1800,dt=clip.duration/divisions;
const flat=[[[0,1.33],[2.14,2.39],[3.24,3.49],[4.34,4.59],[5.44,7.5]],
            [[0,1.89],[2.69,2.94],[3.79,4.04],[4.89,5.14],[6.05,7.5]]];
const support=[[[0,1.435],[2,2.6314],[3.1,3.7314],[4.2,4.8314],[5.3,7.5]],
               [[0,2.0814],[2.55,3.1814],[3.65,4.2814],[4.75,5.3814],[5.959,7.5]]];
for(let i=0;i<=divisions;i++){
 const t=i*dt;
 action.time=t;mixer.update(0);g.scene.updateMatrixWorld(true);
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
 pathAction.time=t;pathMixer.update(0);route.scene.updateMatrixWorld(true);
 for(const k of ['Root','Hips','Thigh_L','Thigh_R','Shin_L','Shin_R','Foot_L','Foot_R','Toe_L','Toe_R']){
   const a=g.scene.getObjectByName(k),b=route.scene.getObjectByName(k);
   legError=Math.max(legError,a.getWorldPosition(new T.Vector3()).distanceTo(b.getWorldPosition(new T.Vector3())));
 }
 const root=g.scene.getObjectByName('Root').position;
 assert(root.z>=lastZ-.000002);
 peak=Math.max(peak,(root.z-lastZ)/dt);lastZ=root.z;
 const eye=g.scene.getObjectByName('Expression').morphTargetInfluences[0];
 if(eye>.85&&lastEye<=.85)blinkCount++;lastEye=eye;
 const floors=[];
 for(const [side,indices] of soles.entries()){
   const world=indices.map(id=>boots.getVertexPosition(id,new T.Vector3()));
   floors.push(Math.min(...world.map(pt=>pt.y)));
   if(support[side].some(([a,b])=>t>=a&&t<=b))supportError=Math.max(supportError,Math.abs(floors[side]));
   if(flat[side].some(([a,b])=>t>=a&&t<=b)){
     if(!anchor[side])anchor[side]=world;
     flatDrift=Math.max(flatDrift,...world.map((pt,j)=>pt.distanceTo(anchor[side][j])));
   }else anchor[side]=null;
   if(previous[side]&&support[side].some(([a,b])=>t-dt>=a&&t<=b)){
     const sum=world.map((pt,j)=>pt.y+previous[side][j].y);
     const j=sum.indexOf(Math.min(...sum));
     contactSlip=Math.max(contactSlip,Math.abs(world[j].z-previous[side][j].z));
   }
   previous[side]=world;
 }
 const joints=keys.map(k=>g.scene.getObjectByName(k).getWorldPosition(new T.Vector3()).sub(root));
 if(i>=612&&i<=1140&&i%4===0){
   refAction.time=((i/4-120)%66)/60;refMixer.update(0);ref.scene.updateMatrixWorld(true);
   keys.forEach((k,j)=>maxWalkDelta=Math.max(maxWalkDelta,joints[j].distanceTo(ref.scene.getObjectByName(k).getWorldPosition(new T.Vector3()))));
   walkSamples++;
 }
 minAnkleGap=Math.min(minAnkleGap,joints[6].x-joints[7].x);
 maxFloorError=Math.max(maxFloorError,Math.abs(Math.min(...floors)));
 clearance=Math.max(clearance,...floors);
 samples.push(joints);
}
const loopGap=Math.max(...samples[0].map((p,i)=>p.distanceTo(samples.at(-1)[i])));
const seamDelta=Math.max(...samples[0].map((p,i)=>samples[1][i].clone().sub(p).sub(p.clone().sub(samples.at(-2)[i])).length()));
const metrics={gripDrift,legError,supportError,flatDrift,contactSlip,loopGap,seamDelta,maxFloorError,clearance,minAnkleGap,walkSamples,maxWalkDelta,travel:lastZ,peak,blinkCount};
console.log(metrics);
assert(legError<.00001&&gripDrift<.0001&&contact.length===12);
assert(flatDrift<.0005&&contactSlip<.0005&&loopGap<.00001&&seamDelta<.0002);
assert(supportError<.0005&&maxFloorError<.0005&&clearance>.045&&minAnkleGap>.16);
assert(Math.abs(lastZ-4.1)<.00001&&peak<1.13&&maxWalkDelta<.00001&&blinkCount===2);
const base=read('../full/viewer.js','utf8').replace('if(kind==7.){',`
 if(kind==8.){
  float grain=fract(sin(dot(floor(P.xy*2300.),vec2(47.712,13.171)))*46379.203);
  c*=mix(vec3(.63,.59,.58),vec3(1.09,1.09,1.07),smoothstep(-.35,.65,k))*(.935+.12*grain);
  c+=vec3(.036,.072,.08)*rim;
 }else if(kind==7.){`)

 .replace('const pixel=', 'const ground=new T.Vector4();const pixel=')
 .replace('uniforms:{source:', 'uniforms:{ground:{value:ground},source:')
 .replace('uniform vec4 feet;', 'uniform vec4 feet,ground;')
 .replace('-9.*q.x*q.x','-9.*pow(abs(q.x-.5*(feet.x+feet.y)),2.)')
 .replace('exp(-1.4*q.x*q.x)','exp(-.105*q.x*q.x)')
 .replace('.21*ticks+.11*','.28*ticks+.16*')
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
  rig.slice(rig.indexOf('canvas.onpointerdown'),rig.indexOf('let last='))+read('viewer.js','utf8');
const pack=await rolldown({input:'viewer.js',plugins:[{name:'lia-carry-transition',load(id){if(id.endsWith('viewer.js'))return code}}]});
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
 for(const key of ['start','stop']){
   await p.evaluate(key=>{location.hash=key},key);await settle();
   const target=key==='start'?.91:4.52;
   assert(await now()>=target&&await now()<target+.6);await click('暂停');
 }
 await click('1×');await click('0.5×');await click('0.25×');
 for(const view of ['抱书','正面','侧面','脚步','背面','全身','斜侧'])await click(view);
 await slider.press('End');assert.equal(await now(),7.5);
 await click('播放');await p.waitForTimeout(210);assert(await now()<1);
 await click('暂停');
 await click('看起步');assert(await now()>=.91&&await now()<1.5);
 await click('看停步');assert(await now()>=4.52&&await now()<5);
 await click('固定机位');await slider.press('End');await slider.press('ArrowLeft');await click('播放');await p.waitForTimeout(125);await settle();
 assert.equal(await p.locator('#stage').innerText(),'待机');
 await p.screenshot({path:'fixed.jpg',quality:94});
 await click('重播');await p.waitForTimeout(130);assert(await now()<1);
 await click('全身');await click('暂停');
 for(const width of [320,360,390]){
   await p.setViewportSize({width,height:760});await settle();
   assert(await p.evaluate(()=>[...document.querySelectorAll('button,input,output')].every(b=>b.getBoundingClientRect().left>=0&&b.getBoundingClientRect().right<=innerWidth)));
 }
 await p.screenshot({path:'mobile.jpg',quality:94});
 await p.evaluate(()=>window.clean=true);
 let jointError=0;
 for(const [i,record] of Object.entries(validation.markers)){
   const {joints,duration}=await p.evaluate(t=>stateAt(t),i/60);assert.equal(duration,7.5);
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
 const phases=[['移重',1.2],['迈出左脚',1.75],['进入行走',2.55],['减速',5.23],['收回右脚',5.72],['站稳',6.38]];
 await sheet('transition.jpg',phases.map(([label,t])=>[label,t,'full',-1.12,1.075,.85]),380,644,3);
 await sheet('grip.jpg',phases.map(([label,t],i)=>[label,t,'hold',i%3===0?-.55:i%3===1?.3:-1.05,2.63,1.18]),480,480,3);
 await sheet('boots.jpg',phases.map(([label,t])=>[label,t,'boots',-1.57,3.11,.21]),515,320,3);
 await sheet('route.jpg',[.84,3.6,6.7].map((t,i)=>[['出发前','行走中','停步后'][i],t,'fixed',-Math.PI/2]),1050,365,1);
 assert.deepEqual(errors,[]);
 const final=process.argv.includes('--final');
 if(final){
    const ff=String.raw`D:\MagicModelTools\HairDeck\.venv\Lib\site-packages\imageio_ffmpeg\binaries\ffmpeg-win-x86_64-v7.1.exe`;
    await p.setViewportSize({width:1280,height:800});
    const proc=spawn(ff,['-y','-v','error','-f','image2pipe','-framerate','30','-c:v','mjpeg','-i','-','-c:v','libx264','-preset','fast','-crf','15','-pix_fmt','yuv420p','-movflags','+faststart','Lia-carry-transition.mp4'],{stdio:['pipe','ignore','inherit']});
    const closed=once(proc,'close');
    for(const args of [['full',-.94,1.075,.85],['hold',-.39,2.65,1.18],['fixed',-Math.PI/2,1,.85]]){
      for(let i=0;i<225;i++)if(!proc.stdin.write(await shot(i/30,...args)))await once(proc.stdin,'drain');
    }
    proc.stdin.end();assert.equal((await closed)[0],0);
    const test=spawn(ff,['-v','error','-xerror','-i','Lia-carry-transition.mp4','-progress','pipe:1','-f','null','-'],{stdio:['ignore','pipe','inherit']});
    let log='';test.stdout.on('data',b=>log+=b);assert.equal((await once(test,'close'))[0],0);
    assert(log.includes('frame=675')&&log.includes('progress=end'));
 }
 assert.deepEqual(errors,[]);
 write('check.json',JSON.stringify({hash,duration:clip.duration,samples:samples.length,stride,...metrics,jointError,final,errors},null,2));
}finally{await br.close()}
