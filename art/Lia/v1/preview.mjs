import {chromium} from 'playwright-core';
import {readFileSync,existsSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {rolldown} from 'rolldown';
import {createCanvas,loadImage} from '../../promo/node_modules/@napi-rs/canvas/index.js';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import assert from 'node:assert/strict';
process.chdir(import.meta.dirname);
const final=process.argv.includes('--final');
let pack=await rolldown({input:'viewer.js'}), {output}=await pack.generate({format:'iife',minify:true});
const html=`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>莉娅 · 魔法学院送书员</title>
<style>*{box-sizing:border-box}body{margin:0;overflow:hidden;color:#382824;background:#f8f0e4;font:14px "Microsoft YaHei",sans-serif}canvas{touch-action:none;cursor:grab}canvas:active{cursor:grabbing}header,nav{position:fixed}header{top:5%;left:4%;pointer-events:none}small{color:#87623c;letter-spacing:.22em;font:12px Georgia}h1{font:normal 34px Georgia,"STSong",serif;margin:10px 0}nav{display:flex;bottom:3%;left:50%;transform:translateX(-50%);background:#fffcf5e8;border-radius:32px;box-shadow:0 3px 20px #653d2621;padding:6px;white-space:nowrap;max-width:97vw}button{font:inherit;cursor:pointer;background:none;border:0;color:inherit;border-radius:32px;padding:9px 15px}button:hover,button[aria-pressed=true]{background:#255459;color:white}aside{position:fixed;right:4%;top:5%;color:#775844;pointer-events:none}@media(max-width:720px){button{padding:8px;font-size:12px}aside{display:none}h1{font-size:22px}header{top:2%}}</style>
<header><small>SMALL MAGIC　 /　 01</small><h1>莉娅 · Lia</h1>魔法学院送书员</header><aside>拖动旋转　·　滚轮缩放</aside>
<nav><button data-turn="0">正面</button><button data-turn="-45">斜侧</button><button data-turn="-90">侧面</button><button data-turn="180">背面</button><button id="spin">自动旋转</button><button id="wire">线框</button></nav>
<script id="asset" type="application/octet-stream">${readFileSync('Lia.glb').toString('base64')}</script><script>${output[0].code.replaceAll('</script','<\\/script')}</script></html>`;
writeFileSync('Lia.html',html);
let br=await chromium.launch({channel:existsSync(chromium.executablePath())?'chromium':'msedge',args:['--ignore-gpu-blocklist','--use-angle=d3d11']});
try{
let p=await br.newPage({viewport:{width:final?1080:570,height:final?1080:570}});
let errors=[];p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text())}});
await p.goto(pathToFileURL(resolve('Lia.html')).href);await p.waitForFunction(()=>window.ready,null,{timeout:12000});
const stats=await p.evaluate(()=>window.stats);console.log(stats);
let shot=async(a,x=0,z=1)=>Buffer.from(await p.evaluate(v=>shot(...v),[a,x,z]),'base64');
let w=final?750:475,c=createCanvas(w*2,w*2),ctx=c.getContext('2d');
for(let [j,a] of [0,-Math.PI/4,-Math.PI/2,Math.PI].entries()){
 let img=await shot(a);ctx.drawImage(await loadImage(img),w*(j%2),w*Math.floor(j/2),w,w);
 if(final)writeFileSync(['face','angle','profile','back'][j]+'.jpg',img)
}
writeFileSync('views.jpg',c.toBuffer('image/jpeg',96));
if(final){
 const proc=spawn(String.raw`D:\MagicModelTools\HairDeck\.venv\Lib\site-packages\imageio_ffmpeg\binaries\ffmpeg-win-x86_64-v7.1.exe`,['-y','-v','error','-f','image2pipe','-framerate','30','-c:v','mjpeg','-i','-','-c:v','libx264','-preset','fast','-crf','16','-pix_fmt','yuv420p','-movflags','+faststart','Lia.mp4'],{stdio:['pipe','ignore','inherit']});
 const closed=once(proc,'close');
 for(let i=0;i<240;i++)if(!proc.stdin.write(await shot(-i*Math.PI/120)))await once(proc.stdin,'drain');
 proc.stdin.end();assert.equal((await closed)[0],0);
}
await p.setViewportSize({width:1280,height:800});await p.locator('[data-turn="-45"]').click();await p.waitForTimeout(150);await p.screenshot({path:'viewer.jpg',quality:91});
await p.locator('#spin').click();await p.waitForTimeout(180);await p.locator('#wire').click();await p.mouse.move(580,340);await p.mouse.down();await p.mouse.move(750,420);await p.mouse.up();await p.mouse.wheel(0,-80);
assert.equal(await p.locator('#spin').getAttribute('aria-pressed'),'false');
assert.equal(await p.locator('#wire').getAttribute('aria-pressed'),'true');
await p.setViewportSize({width:360,height:740});assert.ok(await p.evaluate(()=>[...document.querySelectorAll('button')].every(b=>b.getBoundingClientRect().right<=innerWidth)));
assert.deepEqual(errors,[]);writeFileSync('check.json',JSON.stringify({stats,errors,final},null,2))
}finally{await br.close()}
