import {readFileSync as read,writeFileSync as write,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {rolldown} from 'rolldown';
import {chromium} from 'playwright-core';
import {createCanvas,loadImage} from '../../../promo/node_modules/@napi-rs/canvas/index.js';
import assert from 'node:assert/strict';
process.chdir(import.meta.dirname);
const glb=read('Lia-rig.glb'),end=20+glb.readUInt32LE(12),g=JSON.parse(glb.subarray(20,end));
const checks=JSON.parse(read('binding.json')).checks;
assert.equal(g.skins.length,1);
assert.equal(g.skins[0].joints.length,52);
assert.equal(g.nodes.filter(n=>n.skin===0).length,9);
function values(i){
 const a=g.accessors[i],v=g.bufferViews[a.bufferView],T={5121:Uint8Array,5123:Uint16Array,5126:Float32Array}[a.componentType];
 assert(!v.byteStride && !a.normalized);
 return new T(glb.buffer,glb.byteOffset+end+8+(v.byteOffset||0)+(a.byteOffset||0),a.count*4);
}
let vertices=0,triangles=0,maxError=0,maxWeights=0;
for(const m of g.meshes){
 const p=m.primitives[0],a=p.attributes,js=values(a.JOINTS_0),ws=values(a.WEIGHTS_0);
 assert.equal(js.length,ws.length);assert.equal(ws.length,g.accessors[a.POSITION].count*4);
 assert(a.COLOR_0!==undefined && !a.JOINTS_1);
 triangles+=g.accessors[p.indices].count/3;
 for(let i=0;i<ws.length;i+=4){
   vertices++;let sum=0,n=0;
   for(let j=i;j<i+4;j++){
     assert(ws[j]>=0&&ws[j]<=1&&js[j]<52);
     sum+=ws[j];if(ws[j]>0)n++;
   }
   maxError=Math.max(maxError,Math.abs(1-sum));maxWeights=Math.max(maxWeights,n);
 }
}
assert(triangles===79945&&maxError<1e-5&&maxWeights<=4);
const base=read('../full/viewer.js','utf8');
const code=base.slice(0,base.indexOf('function paint()'))+
  base.slice(base.indexOf('const fs='),base.indexOf('const loader='))+read('viewer.js','utf8');
const pack=await rolldown({input:'viewer.js',plugins:[{name:'lia-preview',load(id){if(id.endsWith('viewer.js'))return code}}]});
const {output}=await pack.generate({format:'iife',minify:true});
await pack.close();
const html=read('index.template.html','utf8')
 .replace('__ASSET__',glb.toString('base64'))
 .replace('__SCRIPT__',()=>output[0].code.replaceAll('</script','<\\/script'));
write('index.html',html);
const br=await chromium.launch({channel:existsSync(chromium.executablePath())?'chromium':'msedge',args:['--ignore-gpu-blocklist','--use-angle=d3d11']});
try{
 const p=await br.newPage({viewport:{width:600,height:850}});
 const errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
 p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text())}});
 await p.goto(pathToFileURL(resolve('index.html')).href);
 await p.waitForFunction(()=>window.ready,null,{timeout:12000});
 await p.evaluate(()=>window.clean=true);
 let jointError=0,samples=0;
 for(const [id,rows] of Object.entries(checks)){
   for(const [i,row] of rows.entries()){
     const js=await p.evaluate(([id,t])=>probe(id,t),[id,(i+1)/rows.length]);
     assert.equal(Object.keys(js).length,52);
     for(const [name,v] of Object.entries(row.joints)){
       jointError=Math.max(jointError,Math.hypot(...v.map((x,k)=>x-js[name][k])));
     }
     samples++;
   }
 }
 console.log({vertices,triangles,maxWeights,maxError,jointError,samples});
 assert(jointError<.00001 && samples===101);
 const shot=async(args)=>Promise.all((await p.evaluate(v=>shot(...v),args)).map(base64=>loadImage(Buffer.from(base64,'base64'))));
 async function sheet(file,views,w,h,n){
   await p.setViewportSize({width:w,height:h});
   const board=createCanvas(n*w,(h+42)*Math.ceil(views.length/n)),ctx=board.getContext('2d');
   ctx.fillStyle='#fff9ee';ctx.fillRect(0,0,board.width,board.height);
   ctx.fillStyle='#235253';ctx.font='bold 20px "Microsoft YaHei"';ctx.textAlign='center';
   for(const [i,[label,...args]] of views.entries()){
     const x=i%n*w,y=Math.floor(i/n)*(h+42);
     for(const layer of await shot(args))ctx.drawImage(layer,x,y,w,h);
     ctx.fillText(label,x+w/2,y+h+28);
   }
   write(file,board.toBuffer('image/jpeg',97));
 }
 await sheet('poses.jpg',[['原姿 · 骨骼','rest',0,true],['转头','look',.1],['抬臂','reach',-.38],
   ['屈肘','bend',-.88],['屈膝','step',-1.28],['抬臂 · 背面','reach',Math.PI]],480,806,3);
 await sheet('hands.jpg',[['自然垂手','curl',2.3,false,true,0],['半握','curl',2.3,false,true,.5],['握指','curl',2.3,false,true],
   ['拇指侧','curl',.69,false,true],['手背','curl',-.86,false,true],['关节','curl',2.3,true,true]],438,505,3);
 await sheet('detail.jpg',[['肩与披肩','reach',-.3,false,false,1,2.1,1.301],['手肘与袖口','bend',-1.13,false,false,1,2.27,1.205],['膝与裤腿','step',-1.23,false,false,1,1.97,.55]],550,550,3);
 await p.evaluate(()=>{window.clean=false;shot('reach',-.36,false)});
 await p.setViewportSize({width:1280,height:820});
 const click=name=>p.getByRole('button',{name,exact:true}).click({timeout:3500});
 const settle=()=>p.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok()))));
 await click('抬臂');await settle();await p.screenshot({path:'viewer.jpg',quality:94});
 await click('骨骼');await click('往复演示');await p.waitForTimeout(450);await click('暂停演示');
 assert(Number(await p.locator('input').inputValue())<100);
 await click('屈膝');await click('侧面');await click('握指');await click('全身');await click('左手');
 await settle();
 const capture=()=>p.evaluate(()=>document.querySelector('canvas').toDataURL('image/jpeg',.9));
 const left=await capture();
 await click('右手');await settle();
 const right=await capture();
 assert(left!==right&&left.length>12000&&right.length>12000);
 await p.screenshot({path:'right.jpg',quality:94});
 await p.locator('input').press('Home');assert.equal(await p.locator('output').textContent(),'0%');
 await settle();assert.notEqual(await capture(),right);
 await p.locator('input').press('End');assert.equal(await p.locator('output').textContent(),'100%');
 for(const width of [320,360,390]){
   await p.setViewportSize({width,height:760});
   await click('抬臂');await settle();
   assert(await p.evaluate(()=>[...document.querySelectorAll('button,output')].every(b=>b.getBoundingClientRect().left>=0&&b.getBoundingClientRect().right<=innerWidth)));
 }
 await p.screenshot({path:'mobile.jpg',quality:95});
 assert.deepEqual(errors,[]);
 write('check.json',JSON.stringify({sha256:createHash('sha256').update(glb).digest('hex'),bones:52,meshes:9,vertices,triangles,maxWeights,maxError,jointError,samples,errors},null,2));
}finally{await br.close()}
