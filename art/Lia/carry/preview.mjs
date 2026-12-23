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
const glb=read('Lia-carry.glb'),validation=JSON.parse(read('geometry.json'));
const hash=createHash('sha256').update(glb).digest('hex');
assert.equal(validation.glb,hash);
const g=await new GLTFLoader().parseAsync(glb.buffer.slice(glb.byteOffset,glb.byteOffset+glb.length),'');
assert.equal(g.animations.length,0);
g.scene.updateMatrixWorld(true);
const prop=read('Atlas.glb');
assert.equal(createHash('sha256').update(prop).digest('hex'),validation.atlas);
const atlas=await new GLTFLoader().parseAsync(Uint8Array.from(prop).buffer,'');
let figureTris=0,bookTris=0,bones=0,meshes=0,bookParts=0;
const surface=[],hands=[];
g.scene.traverse(o=>{
 if(o.isBone)bones++;
 if(!o.isMesh)return;
 meshes++;
 const geom=o.geometry;
 if(!o.material.name.startsWith('Atlas')){
   figureTris+=geom.index.count/3;
   if(o.material.name.includes('hands'))for(let i=0;i<geom.attributes.position.count;i++)
    hands.push(o.getVertexPosition(i,new T.Vector3()).applyMatrix4(o.matrixWorld));
   return;
 }
 bookParts++;bookTris+=geom.index.count/3;
 const component=atlas.scene.getObjectByName(o.name);
 for(const key of ['position','color','normal'])assert.deepEqual(geom.attributes[key].array,component.geometry.attributes[key].array);
 assert.deepEqual(geom.index.array,component.geometry.index.array);
 const vertices=Array.from({length:geom.attributes.position.count},(_,i)=>o.getVertexPosition(i,new T.Vector3()).applyMatrix4(o.matrixWorld));
 const idx=geom.index.array;
 for(let i=0;i<idx.length;i+=3)surface.push(new T.Triangle(vertices[idx[i]],vertices[idx[i+1]],vertices[idx[i+2]]));
});
assert.equal(figureTris,79945);assert.equal(bones,52);assert.equal(bookParts,3);
const gaps={};let vertexError=0,distError=0;
for(const [key,tip] of Object.entries(validation.tips)){
 const test=new T.Vector3(...tip.point);
 const closest=hands.reduce((a,b)=>a.distanceToSquared(test)<b.distanceToSquared(test)?a:b);
 vertexError=Math.max(vertexError,test.distanceTo(closest));
 let d=Infinity;
 const tmp=new T.Vector3();
 for(const tri of surface)d=Math.min(d,tri.closestPointToPoint(closest,tmp).distanceTo(closest));
 gaps[key]=d*1000;distError=Math.max(distError,Math.abs(d*1000-tip.gap_mm));
}
console.log({vertexError,distError,gaps,figureTris,bookTris});
assert(vertexError<.00001&&distError<.01);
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
const pack=await rolldown({input:'viewer.js',plugins:[{name:'lia-carry',load(id){if(id.endsWith('viewer.js'))return code}}]});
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
 const joints=await p.evaluate(()=>positions());
 let jointError=0;
 for(const [name,v] of Object.entries(validation.joints))jointError=Math.max(jointError,Math.hypot(...v.map((x,k)=>x-joints[name][k])));
 console.log({jointError});assert(jointError<.00001);
 await p.screenshot({path:'viewer.jpg',quality:94});
 await click('魔法书');await settle();
 const start=await p.locator('canvas').screenshot();
 await p.mouse.move(590,420);await p.mouse.down();await p.mouse.move(715,430,{steps:5});await p.mouse.up();await settle();
 const spun=await p.locator('canvas').screenshot();assert(!spun.equals(start));
 await p.mouse.wheel(0,-150);await settle();assert(!spun.equals(await p.locator('canvas').screenshot()));
 await click('全身');
 for(const name of ['抱书','左手','右手','魔法书','侧面','背面','全身','斜侧','自动旋转','停止旋转'])await click(name);
 for(const width of [320,360,390]){
   await p.setViewportSize({width,height:760});await settle();
   assert(await p.evaluate(()=>[...document.querySelectorAll('button')].every(b=>b.getBoundingClientRect().left>=0&&b.getBoundingClientRect().right<=innerWidth)));
 }
 await click('抱书');await settle();await p.screenshot({path:'mobile.jpg',quality:94});
 await p.evaluate(()=>window.clean=true);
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
 await sheet('views.jpg',[['正面','full',0],['斜侧','full',-.72],['侧面','full',1.57],['背面','full',3.14]],395,778,4);
 await sheet('hold.jpg',[['正面','hold',.02,.06],['左侧','hold',-.86,.14],['右侧','hold',.96,.15],['下方','hold',-.18,-.93]],598,552,2);
 await sheet('hands.jpg',[['左手 · 托底','left',-.18,-.48],['左手 · 掌下','left',-.61,-1.18],['右手 · 封面','right',.22,.05],['右手 · 书脊','right',1.03,.28]],600,487,2);
 await sheet('atlas.jpg',[['封面','book',-.19,.14],['书脊','book',1.17,.25],['书口与书签','book',-.98,-.56]],434,540,3);
 assert.deepEqual(errors,[]);
 const final=process.argv.includes('--final');
 if(final){
    const ff=String.raw`D:\MagicModelTools\HairDeck\.venv\Lib\site-packages\imageio_ffmpeg\binaries\ffmpeg-win-x86_64-v7.1.exe`;
    await p.setViewportSize({width:896,height:1120});
    const proc=spawn(ff,['-y','-v','error','-f','image2pipe','-framerate','30','-c:v','mjpeg','-i','-','-c:v','libx264','-preset','fast','-crf','15','-pix_fmt','yuv420p','-movflags','+faststart','Lia-carry.mp4'],{stdio:['pipe','ignore','inherit']});
    const closed=once(proc,'close');
    for(let i=0;i<360;i++)if(!proc.stdin.write(await shot(...(i<120?['full',.83-i*.014,0,1.06]:i<270?['hold',-1.16+(i-120)*.015,.17,2.52]:['book',.84-(i-270)*.018,.24,4.53]))))await once(proc.stdin,'drain');
    proc.stdin.end();assert.equal((await closed)[0],0);
    const test=spawn(ff,['-v','error','-xerror','-i','Lia-carry.mp4','-progress','pipe:1','-f','null','-'],{stdio:['ignore','pipe','inherit']});
    let log='';test.stdout.on('data',b=>log+=b);assert.equal((await once(test,'close'))[0],0);
    assert(log.includes('frame=360')&&log.includes('progress=end'));
 }
 assert.deepEqual(errors,[]);
 write('check.json',JSON.stringify({hash,atlas:validation.atlas,figureTris,bookTris,bones,meshes,bookParts,gaps_mm:gaps,vertexError,distError_mm:distError,jointError,final,errors},null,2));
}finally{await br.close()}
