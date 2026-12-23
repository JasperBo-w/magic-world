import {chromium} from 'playwright-core';
import {readFileSync,existsSync} from 'node:fs';
import {rolldown} from 'rolldown';
import {createCanvas,loadImage} from '../../promo/node_modules/@napi-rs/canvas/index.js';
import {writeFileSync} from 'node:fs';
process.chdir(import.meta.dirname);
let b=await rolldown({input:'study.js'}), {output}=await b.generate({format:'iife'});
let br=await chromium.launch({channel:existsSync(chromium.executablePath())?'chromium':'msedge',args:['--ignore-gpu-blocklist','--use-angle=d3d11']});
try{
let p=await br.newPage({viewport:{width:360,height:360}});
p.on('pageerror',e=>console.log(e.message));await p.setContent('<body style="margin:0"></body>');await p.addScriptTag({content:output[0].code});
let c=createCanvas(1080,1440),ctx=c.getContext('2d');
for(let [i,n] of ['portrait','front'].entries()) for(let k=0;k<2;k++){
 let fn='study/'+n+'/hair_seed'+k+'.glb';if(!existsSync(fn))continue;
 await p.evaluate(str=>window.load(str),readFileSync(fn).toString('base64'));
 for(let j=0;j<3;j++){
 await p.evaluate(t=>spin(t),[0,-1.57,Math.PI][j]);ctx.drawImage(await loadImage(await p.screenshot()),j*360,(i*2+k)*360);
 }}
writeFileSync('candidates.jpg',c.toBuffer('image/jpeg',93));
}finally{await br.close()}
