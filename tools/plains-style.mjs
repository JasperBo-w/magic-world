// Fixed camera and wind for the plains art review. Run once on each build.
import {chromium} from 'playwright-core';
import {guard} from './no-pointer-lock.mjs';
import {readFileSync,writeFileSync,mkdirSync,copyFileSync,existsSync} from 'node:fs';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
guard(chromium);
const base='TRbVjKIi',root='AI_HANDOFF/evidence/plains-01/';
const stage=process.argv.includes('--stage'),dist=stage?'node_modules/.cache/plains-preview':'dist-plains';
const local=stage||process.argv.includes('--local'),compare=process.argv.includes('--compare');
const site=local?'http://127.0.0.1:15553/':'http://127.0.0.1:5553/';
const hash=readFileSync(dist+'/index.html','utf8').match(/index-([\w-]+)\.js/)[1];
const relief=process.argv.includes('--relief'),water=process.argv.includes('--water');
const folder=id=>root+id+(water?'/water/':relief?'/relief/':'/style/'),dir=folder(hash);
const views=water?[
  ['start',0,0,0,.051],['arch',-14.4,25.19,-1.43,.215],
  ['shore',4,20.21,.10,.79],['bend',14,16.18,1.15,.31],
  ['bridge',-7.05,26.61,1.23,.72],['east',1.3,19.92,.87,.275],
  ['sun',-11.6,19,.26,.35],['reeds',-19.8,32.87,-2.9,.61]
]:relief?[
  ['sky',0,0,0,-.591,true],['high',0,0,0,-1.07],['back',0,0,Math.PI,-.65],
  ['start',0,0,0,.051],['arches',5,94,-.21,.017,false,2.45],
  ['foothills',-5.8,26,.18,.075],['leaves',2.4,6,-.11,.53],['low',-13,78,.32,.98]
]:[
  ['start',0,0,0,.051],['mill',-9,14,.54,.03],['bridge',-5.8,26,0,.056],
  ['grove',-27,37,1.03,-.115],['bend',-4,55,.13,.047],['end',5,94,0,.05]
];
mkdirSync(dir,{recursive:true});
const errors=[],report={hash,views:{},errors};
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio','--ignore-gpu-blocklist','--use-angle=d3d11']});
let server;
try{
  if(local){
    server=spawn(process.execPath,['tools/serve.mjs',dist,'15553'],{windowsHide:true});
    await Promise.race([once(server.stdout,'data'),once(server,'exit').then(()=>{throw Error('Local server unavailable')})]);
  }
  const page=await browser.newPage({viewport:{width:1440,height:810}});
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  page.on('console',m=>{
    if(m.type()==='error'||/GL_(INVALID|OUT_OF_MEMORY)/.test(m.text())){
      errors.push(m.text());console.error(m.text().slice(0,1700));
    }
  });
  page.on('response',r=>{if(r.status()>=400)errors.push(r.url())});
  if(compare){
    assert.notEqual(hash,base);
    const out='dist-plains/compare/';
    const old=JSON.parse(readFileSync(folder(base)+'report.json')),current=JSON.parse(readFileSync(dir+'report.json'));
    assert.deepEqual(old.plants,current.plants);
    mkdirSync(out,{recursive:true});
    copyFileSync('AI_HANDOFF/world/plains-style.html',out+'style.html');
    // Keep the earlier density review at its original URL, with both of the
    // original screenshots. Lighting changes would skew that comparison.
    copyFileSync('AI_HANDOFF/world/plains-grass.html',out+'index.html');
    for(const name of ['start','shoulder','low','meadow','side','bank']){
      for(const [label,id] of [['before','D5qyrdwZ'],['after',base]])
        copyFileSync(root+id+'/grass/'+name+'.jpg',out+label+'-'+name+'.jpg');
    }
    for(const [name] of views){
      assert.deepEqual(old.views[name],current.views[name]);
      for(const [label,id] of [['before',base],['after',hash]])
        copyFileSync(folder(id)+name+'.jpg',out+'style-'+label+'-'+name+'.jpg');
    }
    await page.goto(site+'compare/style.html');
    for(const [name] of views){
      await page.click('button[value="'+name+'"]');
      await page.evaluate(()=>Promise.all(Array.from(document.images,img=>img.decode())));
      assert.ok(await page.evaluate(key=>Array.from(document.images).every(img=>
        img.src.endsWith('style-'+img.id+'-'+key+'.jpg')&&img.naturalWidth===1440),name));
    }
    await page.click('button[value="start"]');
    const slider=page.locator('input');
    await slider.focus();await page.keyboard.press('End');
    assert.equal(await page.locator('figure').evaluate(el=>el.style.getPropertyValue('--split')),'100%');
    await page.keyboard.press('Home');
    assert.equal(await page.locator('figure').evaluate(el=>el.style.getPropertyValue('--split')),'0%');
    const rect=await slider.boundingBox();
    await page.mouse.move(rect.x+rect.width-7,rect.y+rect.height*.5);await page.mouse.down();
    await page.mouse.move(rect.x+rect.width/2,rect.y+rect.height*.5,{steps:6});await page.mouse.up();
    assert.ok(Math.abs(Number(await slider.inputValue())-50)<=1);
    await slider.blur();
    await page.screenshot({path:dir+'compare.jpg',quality:93,type:'jpeg'});
    await page.click('footer a');await page.waitForURL(site+'*');
    assert.deepEqual(errors,[]);
    writeFileSync(dir+'comparison.json',JSON.stringify({base,hash,views:views.length,plantsMatch:true,slider:true,errors}));
    console.log('Checked',hash,'against',base,'including cameras, wind, plants, slider and link');
  }else{
    assert.ok(hash!==base||!existsSync(dir+'report.json'),'Keep the original baseline');
    await page.addInitScript(()=>{
      const raf=window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame=fn=>{
        if(!window.plains?.ready)return raf(fn);
        window.nextSceneFrame=fn;
      };
    });
    await page.goto(site);
    await page.waitForFunction(()=>window.nextSceneFrame!==undefined,null,{polling:150,timeout:70000});
    report.initialGL=await page.evaluate(()=>window.plains.renderer.getContext().getError());
    assert.equal(report.initialGL,0);
    assert.ok(await page.evaluate(h=>document.querySelector('script[type=module]').src.endsWith(h+'.js'),hash));
    await page.addStyleTag({content:'#keys,#end{display:none!important}'});
    report.plants=await page.evaluate(horizontal=>{
      const checks={};
      window.plains.scene.traverse(o=>{
        if(!['Wild oats','Undergrass','Grass banks','Daisies','Lupines','Seed heads'].includes(o.name))return;
        const a=checks[o.name]??={count:0,hash:2166136261};
        a.count+=o.geometry.instanceCount??o.count;
        const items=o.instanceMatrix?[o.instanceMatrix]:Object.values(o.geometry.attributes).filter(attr=>attr.isInstancedBufferAttribute);
        for(const attr of items){
          if(horizontal && attr===o.geometry.attributes.grade)continue;
          const skip=horizontal && (attr===o.geometry.attributes.root||attr===o.geometry.attributes.tuft);
          const data=new Uint32Array(attr.array.buffer);
          for(let i=0;i<data.length;i++){
            if(skip && i%attr.itemSize===1)continue; // Root Y follows the new ground.
            a.hash=Math.imul(a.hash^data[i],16777619);
          }
        }
      });
      return checks;
    },relief);
    for(const [name,...pose] of views){
      const place=([x,d,turn,pitch,third=false,zoom=1])=>{
        const {walker:w,scene,camera}=window.plains;
        if(third!==window.plains.third)dispatchEvent(new KeyboardEvent('keydown',{code:'KeyV'}));
        camera.zoom=zoom;camera.updateProjectionMatrix();
        w.place(x,-d,Math.PI+turn);w.pitch=pitch;
        const time=scene.getObjectByName('Wild oats').material.uniforms.time;
        for(let i=0;i<2;i++){
          window.clock=(window.clock||performance.now())+16;
          time.value=2.2-.016;window.nextSceneFrame(window.clock);
        }
        return {eye:camera.position.toArray(),aim:camera.quaternion.toArray(),time:time.value};
      };
      report.views[name]=await page.evaluate(place,pose);
      await page.screenshot({path:dir+name+'.jpg',type:'jpeg',quality:96});
      if(water&&process.argv.includes('--motion')&&['arch','shore','bridge'].includes(name)){
        const ffmpeg=process.env.FFMPEG_PATH||'promo/node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe';
        const ff=spawn(ffmpeg,['-loglevel','error','-y','-f','image2pipe','-framerate','30','-vcodec','mjpeg','-i','-',
          '-an','-c:v','libx264','-threads','4','-crf','16','-pix_fmt','yuv420p','-movflags','+faststart',dir+name+'.mp4'],
          {windowsHide:true,stdio:['pipe','ignore','inherit']});
        const done=once(ff,'exit');
        for(let i=0;i<90;i++){
          const frame=await page.evaluate(async i=>{
            const {scene,renderer}=window.plains;
            const time=scene.getObjectByName('Wild oats').material.uniforms.time;
            time.value=2.2+(i-1)/30;
            window.nextSceneFrame(window.clock+=1000/30);
            return renderer.domElement.toDataURL('image/jpeg',.97).split(',')[1];
          },i);
          if(!ff.stdin.write(Buffer.from(frame,'base64')))await once(ff.stdin,'drain');
        }
        ff.stdin.end();assert.equal((await done)[0],0);
      }
    }
    report.finalGL=await page.evaluate(()=>window.plains.renderer.getContext().getError());
    assert.equal(report.finalGL,0);
    assert.deepEqual(errors,[]);
    writeFileSync(dir+'report.json',JSON.stringify(report,null,2));
    console.log(hash,report.plants,dir);
  }
}finally{server?.kill();await browser.close()}
