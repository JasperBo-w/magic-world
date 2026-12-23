// Run after plains-style.mjs. Preserve the two earlier review pages even
// when the current build changes, including the screenshots each one used.
import assert from 'node:assert/strict';
import {copyFileSync,mkdirSync,readFileSync,readdirSync,statSync,writeFileSync} from 'node:fs';
import {chromium} from 'playwright-core';
import {guard} from './no-pointer-lock.mjs';
import {execFileSync} from 'node:child_process';

guard(chromium);
const root='AI_HANDOFF/evidence/plains-01/',out='dist-plains/compare/';
const foam=process.argv.includes('--foam'),flow=foam||process.argv.includes('--current'),ripples=flow||process.argv.includes('--ripples');
const relief=process.argv.includes('--relief'),water=ripples||process.argv.includes('--water');
const site='http://127.0.0.1:5553/',base=foam?'D4k4lbgj':flow?'B0XKDd7G':ripples?'ByYLsshs':water?'qVk-RqUN':relief?'CAYHPIFe':'CLZneySl';
const hash=readFileSync('dist-plains/index.html','utf8').match(/index-([\w-]+)\.js/)[1];
const group=water?'water':relief?'relief':'style',pageName=foam?'foam':flow?'current':ripples?'ripples':group==='style'?'light':group;
const beforePrefix=foam?'current-after-':flow?'ripples-after-':ripples?'water-after-':water?'water-before-':relief?'relief-before-':'style-after-';
const afterPrefix=water?pageName+'-after-':relief?'relief-after-':'light-after-';
const evidence=root+hash+'/',review=evidence+group+'/';
const style=(id,dir=group)=>JSON.parse(readFileSync(root+id+'/'+dir+'/report.json','utf8'));
const old=style(base),current=style(hash);
assert.notEqual(base,hash);
assert.equal(current.hash,hash);
assert.deepEqual(current.views,old.views);
assert.deepEqual(current.plants,old.plants);
assert.deepEqual(current.errors,[]);
const views=Object.keys(current.views);
assert.equal(views.length,water||relief?8:6);
mkdirSync(out,{recursive:true});
for(const [source,dest] of [['grass','index'],['style','style'],['light','light']])
  copyFileSync('AI_HANDOFF/world/plains-'+source+'.html',out+dest+'.html');
copyFileSync('AI_HANDOFF/world/academy-from-plains-v1.png',out+'concept.png');
for(const [id,prefix] of [['D5qyrdwZ','before'],['TRbVjKIi','after']]){
  for(const name of ['start','shoulder','low','meadow','side','bank'])
    copyFileSync(root+id+'/grass/'+name+'.jpg',out+prefix+'-'+name+'.jpg');
}
for(const [id,prefix] of [['TRbVjKIi','style-before'],['CLZneySl','style-after'],[water||relief?'CAYHPIFe':hash,'light-after']]){
  for(const name of Object.keys(style(id,'style').views))
    copyFileSync(root+id+'/style/'+name+'.jpg',out+prefix+'-'+name+'.jpg');
}
if(water||relief){
  copyFileSync('AI_HANDOFF/world/plains-light.html',out+'relief.html');
  for(const name of Object.keys(style('CAYHPIFe','relief').views)){
    copyFileSync(root+'CAYHPIFe/relief/'+name+'.jpg',out+'relief-before-'+name+'.jpg');
    copyFileSync(root+(water?'qVk-RqUN':hash)+'/relief/'+name+'.jpg',out+'relief-after-'+name+'.jpg');
  }
}
if(water){
  copyFileSync('AI_HANDOFF/world/plains-light.html',out+'water.html');
  if(ripples){
    // The first stream comparison keeps its original URLs and footage.
    copyFileSync('AI_HANDOFF/world/plains-light.html',out+'ripples.html');
    copyFileSync(root+'ByYLsshs/water/water.mp4',out+'water.mp4');
    for(const name of views)copyFileSync(root+'qVk-RqUN/water/'+name+'.jpg',out+'water-before-'+name+'.jpg');
  }
  if(flow){
    copyFileSync('AI_HANDOFF/world/plains-light.html',out+'current.html');
    copyFileSync(root+'B0XKDd7G/water/water.mp4',out+'ripples.mp4');
    for(const name of views)copyFileSync(root+'ByYLsshs/water/'+name+'.jpg',out+'water-after-'+name+'.jpg');
  }
  if(foam){
    copyFileSync('AI_HANDOFF/world/plains-light.html',out+'foam.html');
    copyFileSync(root+base+'/water/water.mp4',out+'current.mp4');
    for(const name of views)copyFileSync(root+'B0XKDd7G/water/'+name+'.jpg',out+'ripples-after-'+name+'.jpg');
  }
  for(const name of views){
    copyFileSync(root+base+'/water/'+name+'.jpg',out+beforePrefix+name+'.jpg');
    copyFileSync(review+name+'.jpg',out+afterPrefix+name+'.jpg');
  }
  const clips=['arch','shore','bridge'];
  const inputs=clips.flatMap(name=>['-i',root+base+'/water/'+name+'.mp4','-i',review+name+'.mp4']);
  const filter=clips.map((_,i)=>'['+2*i+':v]['+(2*i+1)+':v]hstack=inputs=2[p'+i+'];').join('')
    +'[p0][p1][p2]concat=n=3:v=1:a=0,scale=2560:720[v]';
  const ff=process.env.FFMPEG_PATH||'promo/node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe';
  execFileSync(ff,['-loglevel','error','-y',...inputs,'-filter_complex',filter,'-map','[v]','-an',
    '-c:v','libx264','-crf','17','-threads','4','-pix_fmt','yuv420p','-movflags','+faststart',review+'water.mp4'],{windowsHide:true});
  copyFileSync(review+'water.mp4',out+pageName+'.mp4');
}

const errors=[],browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio']});
try{
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(r.status()>=400)errors.push(r.url())});
  const address=site+'compare/'+pageName+'.html';
  const images=async (left,right)=>{
    const names=await page.evaluate(async()=>Promise.all(['left','right'].map(async id=>{
      const img=document.getElementById(id);
      await img.decode();
      if(img.naturalWidth<1440)throw Error(img.src);
      return img.getAttribute('src');
    })));
    assert.deepEqual(names,[left,right]);
  };
  if(relief||water){
    await page.goto(address);
    const key=water?'arch':'sky';
    await images(beforePrefix+key+'.jpg',afterPrefix+key+'.jpg');
    assert.ok(await page.locator('figure.split').isVisible());
    await page.screenshot({path:review+key+'-comparison.jpg',type:'jpeg',quality:95});
    if(water){
      const duration=await page.evaluate(async()=>{
        const video=document.createElement('video');video.muted=true;
        video.src=document.querySelector('a[href$=".mp4"]').href;
        await video.play();
        await new Promise(resolve=>video.requestVideoFrameCallback(resolve));
        video.pause();return video.duration;
      });
      assert.ok(Math.abs(duration-9)<.05);
    }
  }
  await page.goto(address+'#match');
  if(relief||water)await page.reload(); // A hash change on its own keeps the current tab.
  await images('concept.png',afterPrefix+'start.jpg');
  assert.ok(await page.locator('figure.split').isVisible());
  await page.screenshot({path:review+'concept-comparison.jpg',type:'jpeg',quality:95});
  for(const [i,mode] of ['concept','before','after','split','match'].entries()){
    await page.keyboard.press(String(i+1));
    assert.equal(await page.locator('.modes [aria-pressed=true]').getAttribute('value'),mode);
    const before=beforePrefix+'start.jpg',after=afterPrefix+'start.jpg';
    await images(mode==='match'?'concept.png':before,mode==='concept'?'concept.png':mode==='before'?before:after);
  }
  for(const name of views){
    await page.click('nav [value="'+name+'"]');
    const before=beforePrefix+name+'.jpg',after=afterPrefix+name+'.jpg';
    for(const mode of ['before','after','split']){
      await page.click('.modes [value="'+mode+'"]');
      await images(before,mode==='before'?before:after);
    }
  }
  await page.click('nav [value="start"]');
  const slider=page.locator('input'),position=()=>page.locator('figure').evaluate(el=>el.style.getPropertyValue('--pos'));
  await slider.focus();
  await page.keyboard.press('End');assert.equal(await position(),'100%');
  await page.keyboard.press('Home');assert.equal(await position(),'0%');
  const rect=await slider.boundingBox();
  await page.mouse.move(rect.x+8,rect.y+rect.height*.5);await page.mouse.down();
  await page.mouse.move(rect.x+rect.width*.5,rect.y+rect.height*.5,{steps:8});await page.mouse.up();
  assert.ok(Math.abs(Number(await slider.inputValue())-50)<=1);
  await slider.blur();
  await page.screenshot({path:review+'compare.jpg',type:'jpeg',quality:94});
  await page.setViewportSize({width:390,height:844});
  await page.click('.modes [value="match"]');await images('concept.png',afterPrefix+'start.jpg');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.click('footer a');await page.waitForURL(site+'*');
  assert.equal(await page.locator('script[type=module]').getAttribute('src'),'./assets/index-'+hash+'.js');
  assert.deepEqual(errors,[]);
  writeFileSync(review+'comparison.json',JSON.stringify({base,hash,views,plantsMatch:true,camerasAndTimeMatch:true,
    plantCheck:relief?'Counts, instance attributes except grass elevation and terrain slope, full flower and seed matrices':'All instance attributes',
    concept:true,modes:5,keyboard:true,slider:true,phoneWidth:390,returnLink:true,videoSeconds:water?9:undefined,errors},null,2));
}finally{await browser.close()}

const results=[];
for(const file of readdirSync('dist-plains',{recursive:true})){
  const path='dist-plains/'+file;
  if(!statSync(path).isFile())continue;
  const response=await fetch(site+file.replaceAll('\\','/'));
  const bytes=Buffer.from(await response.arrayBuffer());
  const match=bytes.equals(readFileSync(path));
  assert.ok(response.status===200&&match,file);
  results.push({name:file,status:response.status,bytes:bytes.length,match});
}
const otherSites=process.argv.includes('--plains-only')?[]:[['5551/?sandbox','dist/index.html'],['5552/','dist-pass/index.html']];
for(const [address,path] of [...otherSites,
  ['5553/','dist-plains/index.html'],['5553/compare/',out+'index.html'],
  ['5553/compare/style.html',out+'style.html'],['5553/compare/light.html',out+'light.html'],
  ...(water||relief?[['5553/compare/relief.html',out+'relief.html']]:[]),
  ...(water?[['5553/compare/water.html',out+'water.html']]:[]),
  ...(ripples?[['5553/compare/ripples.html',out+'ripples.html']]:[]),
  ...(foam?[['5553/compare/foam.html',out+'foam.html']]:[]),
  ...(flow?[['5553/compare/current.html',out+'current.html'],['5553/?brook=shore','dist-plains/index.html'],
    ['5553/?brook=bridge','dist-plains/index.html']]:[])]){
  const response=await fetch('http://127.0.0.1:'+address),body=await response.text();
  const match=body===readFileSync(path,'utf8');
  assert.ok(match&&response.status===200,address);
  results.push({address,status:response.status,build:body.match(/index-([\w-]+)\.js/)?.[1],match});
}
writeFileSync(evidence+'http.json',JSON.stringify(results,null,2));
console.log(hash,'vs',base,views.length,'matched views, 5 modes and',results.length,'HTTP checks OK');
