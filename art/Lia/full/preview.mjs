import {chromium} from 'playwright-core';
import {readFileSync,existsSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {rolldown} from 'rolldown';
import {createCanvas,loadImage} from '../../../promo/node_modules/@napi-rs/canvas/index.js';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import assert from 'node:assert/strict';
process.chdir(import.meta.dirname);
const final=process.argv.includes('--final');
const pack=await rolldown({input:'viewer.js'}),{output}=await pack.generate({format:'iife',minify:true});
const html=`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>莉娅 · 送书员制服</title>
<style>*{box-sizing:border-box}body{margin:0;overflow:hidden;color:#382824;background:#f8f0e4;font:14px "Microsoft YaHei",sans-serif}canvas{touch-action:none;cursor:grab}canvas:active{cursor:grabbing}header,nav,section,aside{position:fixed}header{top:5%;left:4%;pointer-events:none}small{color:#87623c;font:12px Georgia;letter-spacing:.16em}h1{font:normal 36px Georgia,"STSong",serif;margin:10px 0}nav,section{display:flex;background:#fffcf5e8;border-radius:32px;box-shadow:0 3px 20px #653d2621;padding:5px;white-space:nowrap;max-width:98vw}nav{bottom:2%;left:50%;transform:translateX(-50%)}section{left:4%;top:36%;flex-direction:column}button{font:inherit;cursor:pointer;background:none;border:0;color:inherit;border-radius:32px;padding:9px 15px}button:hover,button[aria-pressed=true]{background:#255459;color:white}aside{right:4%;top:5%;color:#775844;pointer-events:none}@media(max-width:720px){button{padding:8px 5px;font-size:12px}aside,header{display:none}section{top:1%;left:50%;transform:translateX(-50%);flex-direction:row}section button{padding:7px 10px}nav{bottom:1%}}</style>
<header><small>SMALL MAGIC　 /　 02</small><h1>莉娅 · Lia</h1>魔法学院送书员　 /　 出行制服</header><aside>拖动旋转　·　指向细节滚轮缩放</aside>
<section><button data-focus=".86,1">全身</button><button data-focus="1.375,2.44">披肩</button><button data-focus="1.02,2.36">腰饰</button><button data-focus=".191,3.88">短靴</button><button data-hand="1">左手</button><button data-hand="-1">右手</button></section>
<nav><button data-turn="0">正面</button><button data-turn="-45">斜侧</button><button data-turn="-90">朝左</button><button data-turn="90">朝右</button><button data-turn="180">背面</button><button id="spin">自动旋转</button><button id="wire">线框</button></nav>
<script id="asset" type="application/octet-stream">${readFileSync('Lia-full.glb').toString('base64')}</script><script>${output[0].code.replaceAll('</script','<\\/script')}</script></html>`;
writeFileSync('index.html',html);
let br=await chromium.launch({channel:existsSync(chromium.executablePath())?'chromium':'msedge',args:['--ignore-gpu-blocklist','--use-angle=d3d11']});
try{
 const p=await br.newPage({viewport:{width:final?760:520,height:final?1230:790}});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text())}});
 await p.goto(pathToFileURL(resolve('index.html')).href);await p.waitForFunction(()=>window.ready,null,{timeout:18000});
 const stats=await p.evaluate(()=>{window.clean=true;return window.stats});console.log(stats);
 assert.equal(stats.parts,24);assert(stats.triangles>181068);
 const shot=async(...args)=>Buffer.from(await p.evaluate(v=>shot(...v),args),'base64');
 const hands=async(path)=>{
   await p.setViewportSize({width:520,height:660});
   const sheet=createCanvas(1440,1240),ctx=sheet.getContext('2d');
   ctx.fillStyle='#fff9ee';ctx.fillRect(0,0,1440,1240);
   ctx.font='bold 22px "Microsoft YaHei"';ctx.textAlign='center';ctx.fillStyle='#4c362b';
   for(const [j,side] of [1,-1].entries()){
     for(const [i,yaw] of [-.82,2.32,.76].entries()){
       const img=await loadImage(await shot(side*yaw,0,9.55,.893,side));
       ctx.drawImage(img,i*480,j*620,480,578);
       ctx.fillText((side===1?'左手':'右手')+'  ·  '+['手背','掌心','侧面'][i],i*480+240,j*620+607);
     }
   }
   writeFileSync(path,sheet.toBuffer('image/jpeg',97));
 };
 await hands('hands.jpg');
 const comparison=createCanvas(1440,1240),co=comparison.getContext('2d');
 for(const [i,filename] of ['v1/hands.jpg','hands.jpg'].entries()){
   co.drawImage(await loadImage(filename),0,0,1440,578,0,i*620,1440,578);
   co.fillStyle='#fff9ee';co.fillRect(0,578+i*620,1440,42);
   co.font='bold 22px "Microsoft YaHei"';co.textAlign='center';co.fillStyle=i?'#235e5c':'#735849';
   for(const [k,label] of ['手背','掌心','拇指侧'].entries())co.fillText((i?'精修后':'原版')+'   ·   '+label,240+480*k,607+i*620);
 }
 writeFileSync('compare.jpg',comparison.toBuffer('image/jpeg',97));
 if(process.argv.includes('--hands-only')){
   assert.deepEqual(errors,[]);await br.close();process.exit(0)
 }
 await p.setViewportSize({width:final?760:520,height:final?1230:790});
 const h=final?1640:1030,w=Math.round(h*.416),board=createCanvas(w*4,h),b=board.getContext('2d');
 for(const [i,a] of [0,-.69,-Math.PI/2,Math.PI].entries()){
    const pic=await loadImage(await shot(a,0,1.105)),cut=pic.height*w/h;
    b.drawImage(pic,(pic.width-cut)/2,0,cut,pic.height,i*w,0,w,h);
 }
 writeFileSync('views.jpg',board.toBuffer('image/jpeg',96));
 await p.setViewportSize({width:850,height:850});
 const c=createCanvas(1600,1600),cc=c.getContext('2d');
 for(const [i,args] of [[-.23,0,2.82,1.316],[Math.PI+.16,0,3.38,1.296],[.33,0,2.82,1.03],[-.66,.12,3.73,.19]].entries()){
    const img=await loadImage(await shot(...args));cc.drawImage(img,(i%2)*800,Math.floor(i/2)*800,800,800)
 }
 writeFileSync('details.jpg',c.toBuffer('image/jpeg',96));
 if(final){
    await p.setViewportSize({width:800,height:1080});
    const proc=spawn(String.raw`D:\MagicModelTools\HairDeck\.venv\Lib\site-packages\imageio_ffmpeg\binaries\ffmpeg-win-x86_64-v7.1.exe`,['-y','-v','error','-f','image2pipe','-framerate','30','-c:v','mjpeg','-i','-','-c:v','libx264','-preset','fast','-crf','16','-pix_fmt','yuv420p','-movflags','+faststart','Lia-full.mp4'],{stdio:['pipe','ignore','inherit']});
    const closed=once(proc,'close');
    for(let i=0;i<240;i++)if(!proc.stdin.write(await shot(-i*Math.PI/120,0,1.075)))await once(proc.stdin,'drain');
    proc.stdin.end();assert.equal((await closed)[0],0);
 }
 await p.evaluate(()=>window.clean=false);
 await p.setViewportSize({width:1280,height:800});await p.getByText('全身',{exact:true}).click();await p.getByText('斜侧',{exact:true}).click();await p.waitForTimeout(150);await p.screenshot({path:'viewer.jpg',quality:93});
 for(const name of ['披肩','背面','朝左','腰饰','朝右','短靴','正面','左手','右手','全身'])await p.getByText(name,{exact:true}).click();
 await p.locator('#spin').click();await p.waitForTimeout(180);await p.locator('#wire').click();await p.mouse.move(580,340);await p.mouse.down();await p.mouse.move(750,420);await p.mouse.up();await p.mouse.wheel(0,-80);
 assert.equal(await p.locator('#spin').getAttribute('aria-pressed'),'false');assert.equal(await p.locator('#wire').getAttribute('aria-pressed'),'true');
 await p.setViewportSize({width:360,height:740});assert.ok(await p.evaluate(()=>[...document.querySelectorAll('button')].every(b=>b.getBoundingClientRect().right<=innerWidth && b.getBoundingClientRect().left>=0)));
 await p.locator('#wire').click();
 await p.goto(pathToFileURL(resolve('index.html')).href+'#hands');await p.reload();await p.waitForFunction(()=>window.ready);
 assert.equal(await p.locator('[data-hand="1"]').getAttribute('aria-pressed'),'true');
 const renders=new Set();
 for(const side of ['左手','右手']){
   await p.getByText(side,{exact:true}).click();
   for(const view of ['掌心','小指侧','拇指侧','手背']){
     await p.getByText(view,{exact:true}).click();
     await p.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok()))));
     const data=await p.evaluate(()=>document.querySelector('canvas').toDataURL('image/jpeg',.86));
     assert(data.length>5000);renders.add(data);
   }
 }
 assert.equal(renders.size,8);
 assert.ok(await p.evaluate(()=>[...document.querySelectorAll('button')].every(b=>b.getBoundingClientRect().left>=0&&b.getBoundingClientRect().right<=innerWidth)));
 await p.screenshot({path:'hand-mobile.jpg',quality:94});
 await p.setViewportSize({width:1280,height:800});await p.getByText('左手',{exact:true}).click();await p.waitForTimeout(150);
 await p.screenshot({path:'hand-viewer.jpg',quality:94});
 await p.getByText('全身',{exact:true}).click();assert(await p.getByText('正面',{exact:true}).isVisible());
 assert.deepEqual(errors,[]);writeFileSync('check.json',JSON.stringify({stats,errors,final,handViews:renders.size},null,2));
}finally{await br.close()}
