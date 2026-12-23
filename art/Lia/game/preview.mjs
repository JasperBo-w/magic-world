import {readFileSync as read,writeFileSync as write,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {rolldown} from 'rolldown';
import {chromium} from 'playwright-core';
import {createCanvas,loadImage} from '../../../promo/node_modules/@napi-rs/canvas/index.js';
import assert from 'node:assert/strict';
process.chdir(import.meta.dirname);
const stats=JSON.parse(read('geometry.json')),geometry=JSON.parse(read('verification.json'));
const sha=b=>createHash('sha256').update(b).digest('hex');
assert.equal(stats.hash,geometry.hash);
assert.equal(stats.hash,sha(read('Lia-game.glb')));
assert.equal(stats.sourceHash,sha(read('../full/Lia-full.glb')));
assert.equal(geometry.parts['Skin | hands'].intersections,0);
for(const part of Object.values(geometry.parts))assert.equal(part.sourceComponents,part.components);
// Share the high-poly viewer's actual shader, hand inspection and camera code.
// Replace its one-model loader only in the generated bundle, never on disk.
const base=read('../full/viewer.js','utf8'),start=base.indexOf('const loader='),end=base.indexOf('const btn=');
assert(start>0&&end>start);
const code=(base.slice(0,start)+base.slice(end)+'\n'+read('compare.js','utf8'))
  .replace('const h=1.015/zoom','const compact=!window.clean&&(innerWidth<=800||innerHeight<=550);const h=1.015/zoom*(compact?innerHeight/Math.max(160,innerHeight-138):1)')
  .replace('(innerWidth<=720?.004:.05)*h','(compact?-.044:.05)*h');
const pack=await rolldown({input:'compare.js',plugins:[{name:'lia-preview',load(id){if(id.endsWith('compare.js'))return code}}]});
const {output}=await pack.generate({format:'iife',minify:true});
await pack.close();
const html=read('index.template.html','utf8')
  .replace('__LIGHT__',read('Lia-game.glb').toString('base64'))
  .replace('__ORIGINAL__',read('../full/Lia-full.glb').toString('base64'))
  .replace('__SCRIPT__',()=>output[0].code.replaceAll('</script','<\\/script'));
write('index.html',html);
const br=await chromium.launch({channel:existsSync(chromium.executablePath())?'chromium':'msedge',args:['--ignore-gpu-blocklist','--use-angle=d3d11']});
try{
  const p=await br.newPage({viewport:{width:900,height:900}});
  const errors=[];
  p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
  p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text())}});
  await p.goto(pathToFileURL(resolve('index.html')).href);
  await p.waitForFunction(()=>window.ready,null,{timeout:18000});
  const reads={};
  for(const id of ['original','light']){
    const state=await p.evaluate(async id=>{await choose(id);window.clean=true;return window.stats},id);
    assert.equal(state.calls,id==='light'?stats.parts:24);
    assert.equal(state.triangles,id==='light'?stats.triangles:stats.original);
    reads[id]=state;
  }
  console.log(reads);
  const shot=async(id,args)=>loadImage(Buffer.from(await p.evaluate(async ([id,args])=>{await choose(id);return shot(...args)},[id,args]),'base64'));
  async function sheet(path,views,w,h){
    await p.setViewportSize({width:w,height:h});
    const canvas=createCanvas(w*views.length,(h+43)*2),ctx=canvas.getContext('2d');
    ctx.fillStyle='#fff9ed';ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.font='bold 20px "Microsoft YaHei"';ctx.textAlign='center';
    for(const [row,id] of ['original','light'].entries()){
      for(const [i,[label,...args]] of views.entries()){
        const y=row*(h+43),pic=await shot(id,args);
        ctx.drawImage(pic,i*w,y,w,h);
        ctx.fillStyle=row?'#195650':'#78543d';
        ctx.fillText((row?'游戏版':'高精版')+'　·　'+label,i*w+w/2,y+h+29);
      }
    }
    write(path,canvas.toBuffer('image/jpeg',97));
  }
  await sheet('compare.jpg',[['正脸',0,0,5.94,1.568],['侧脸',-Math.PI/2,0,5.94,1.568],['手背',-.82,0,9.55,.893,1]],504,550);
  await sheet('outfit.jpg',[['披肩',Math.PI+.14,0,3.62,1.296],['腰饰',.35,0,3.03,1.068],['短靴',-.66,.12,3.81,.19]],500,500);
  await p.setViewportSize({width:465,height:972});
  const canvas=createCanvas(1860,972),ctx=canvas.getContext('2d');
  for(const [i,a] of [0,-.68,-Math.PI/2,Math.PI].entries())ctx.drawImage(await shot('light',[a,0,1.09]),465*i,0,465,972);
  write('views.jpg',canvas.toBuffer('image/jpeg',96));
  await p.evaluate(()=>window.clean=false);
  const click=name=>p.getByRole('button',{name,exact:true}).click({timeout:5000});
  const settle=()=>p.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok()))));
  await p.setViewportSize({width:1280,height:810});
  await click('全身');await click('斜侧');await settle();await p.screenshot({path:'viewer.jpg',quality:94});
  for(const name of ['披肩','背面','腰饰','短靴','脸部','朝左','线框','高精版'])await click(name);
  await p.waitForFunction(()=>window.stats.id==='original');
  await p.keyboard.press('q');await p.waitForFunction(()=>window.stats.id==='light');
  assert.equal(await p.locator('#wire').getAttribute('aria-pressed'),'true');
  await click('线框');await click('自动旋转');await settle();
  await p.mouse.move(600,350);await p.mouse.down();await p.mouse.move(720,400);await p.mouse.up();
  assert.equal(await p.locator('#spin').getAttribute('aria-pressed'),'false');
  const shots=new Set();
  for(const side of ['左手','右手']){
    await click(side);
    for(const angle of ['手背','拇指侧','掌心','小指侧']){
      await click(angle);await settle();
      const data=await p.evaluate(()=>document.querySelector('canvas').toDataURL('image/jpeg',.82));
      assert(data.length>9000);shots.add(sha(data));
    }
  }
  assert.equal(shots.size,8);
  for(const width of [320,360,390]){
    await p.setViewportSize({width,height:760});
    for(const kind of ['全身','左手']){
      await click(kind);await settle();
      assert(await p.evaluate(()=>[...document.querySelectorAll('button,output')].every(b=>b.getBoundingClientRect().left>=0&&b.getBoundingClientRect().right<=innerWidth)));
    }
  }
  await p.screenshot({path:'mobile.jpg',quality:93});
  await click('全身');await click('正面');await settle();
  await p.screenshot({path:'mobile-full.jpg',quality:93});
  assert.deepEqual(errors,[]);
  write('check.json',JSON.stringify({hash:stats.hash,reads,errors,handViews:shots.size,mobileWidths:[320,360,390]},null,2));
}finally{await br.close()}
