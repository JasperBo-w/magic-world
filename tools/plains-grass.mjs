// Matched walking-height cameras, fixed wind time, then an independent ground-visibility pass.
import {chromium} from 'playwright-core';
import {guard} from './no-pointer-lock.mjs';
import {mkdirSync,readFileSync,writeFileSync,existsSync,copyFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
guard(chromium);
const local=process.argv.includes('--local');
const url=local?'http://127.0.0.1:15553/':'http://127.0.0.1:5553/';
const root='AI_HANDOFF/evidence/plains-01/',base='D5qyrdwZ';
const hash=readFileSync('dist-plains/index.html','utf8').match(/index-([\w-]+)\.js/)[1];
const dir=root+hash+'/grass/';
mkdirSync(dir,{recursive:true});
const shots=[
  ['start',0,0,0,.051],['shoulder',2.4,6,-.11,.53],['bank',-11.6,19,.26,.35],
  ['meadow',4.4,50,-.25,.33],['side',28,64,-1.06,.55],['low',-13,78,.32,.98]
];
const report={hash,errors:[],views:{},fps:[]};
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio','--ignore-gpu-blocklist','--use-angle=d3d11']});
let server;
try{
  if(local){
    server=spawn(process.execPath,['tools/serve.mjs','dist-plains','15553'],{windowsHide:true});
    await Promise.race([once(server.stdout,'data'),once(server,'exit').then(()=>{throw Error('Local preview unavailable')})]);
  }
  const page=await browser.newPage({viewport:{width:1440,height:810}});
  page.on('pageerror',e=>{report.errors.push(e.message);console.error(e.message)});
  page.on('console',m=>{if(m.type()==='error'){report.errors.push(m.text());console.error(m.text().slice(0,1200))}});
  page.on('response',r=>{if(r.status()>=400)report.errors.push(r.url())});
  if(process.argv.includes('--compare')){
    assert.notEqual(hash,base);
    const folder='dist-plains/compare/';
    mkdirSync(folder,{recursive:true});
    copyFileSync('AI_HANDOFF/world/plains-grass.html',folder+'index.html');
    const records=JSON.parse(readFileSync(dir+'report.json'));
    const baseline=JSON.parse(readFileSync(root+base+'/grass/report.json'));
    for(const [name] of shots){
      assert.deepEqual(records.views[name].eye,baseline.views[name].eye);
      assert.deepEqual(records.views[name].aim,baseline.views[name].aim);
      copyFileSync(root+base+'/grass/'+name+'.jpg',folder+'before-'+name+'.jpg');
      copyFileSync(dir+name+'.jpg',folder+'after-'+name+'.jpg');
    }
    await page.goto(url+'compare/');
    for(const [name] of shots){
      await page.click('button[value="'+name+'"]');
      await page.evaluate(()=>Promise.all(Array.from(document.images,img=>img.decode())));
      assert.ok(await page.evaluate(name=>Array.from(document.images).every(img=>
        img.src.endsWith(img.id+'-'+name+'.jpg') && img.naturalWidth===1440),name));
    }
    await page.click('button[value="shoulder"]');
    const slider=page.locator('input');
    await slider.focus();await page.keyboard.press('End');
    assert.equal(await page.locator('figure').evaluate(el=>el.style.getPropertyValue('--split')),'100%');
    const rect=await slider.boundingBox();
    await page.mouse.move(rect.x+rect.width-7,rect.y+rect.height*.5);await page.mouse.down();
    await page.mouse.move(rect.x+rect.width/2,rect.y+rect.height*.5,{steps:6});await page.mouse.up();
    assert.ok(Math.abs(Number(await slider.inputValue())-50)<=1);
    await slider.blur();
    await page.screenshot({path:dir+'compare.jpg',quality:93,type:'jpeg'});
    await page.click('footer a');await page.waitForURL(url+'*');
    assert.deepEqual(report.errors,[]);
    writeFileSync(dir+'comparison.json',JSON.stringify({base,hash,views:shots.length,slider:true,errors:report.errors}));
    console.log('Verified six pairs, input, and return link');
  }else{
  await page.addInitScript(()=>{
    const raf=window.requestAnimationFrame.bind(window);
    window.nativeFrame=raf;
    window.requestAnimationFrame=fn=>raf(t=>{
      if(!window.still)return fn(t);
      window.pending=fn;
    });
  });
  await page.goto(url);
  await page.waitForFunction(()=>window.plains?.ready,null,{timeout:60000});
  assert.ok(await page.evaluate(h=>document.querySelector('script[type=module]').src.endsWith(h+'.js'),hash));
  await page.addStyleTag({content:'#keys,#end{display:none!important}'});
  await page.waitForTimeout(540);
  report.stats=await page.evaluate(()=>{
    const {scene,walker:w,renderer,sampling}=window.plains;
    const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
    const stats={gpu:ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),sampling,meshes:{},flowers:{}};
    scene.traverse(o=>{
      if(o.geometry?.isInstancedBufferGeometry){
        const g=o.geometry,n=g.instanceCount;
        const q=stats.meshes[o.name]??={tufts:0,triangles:0};
        q.tufts+=n;q.triangles+=n*g.index.count/3;
      }
      if(['Lupines','Daisies','Seed heads'].includes(o.name)){
        const buf=new Uint32Array(o.instanceMatrix.array.buffer);
        stats.flowers[o.name]=[o.count,buf.reduce((a,b)=>Math.imul(a^b,16777619),2166136261)];
      }
    });
    return stats;
  });
  for(const [name,x,d,turn,pitch] of shots.slice(0,2)){
    const fps=await page.evaluate(async([x,d,turn,pitch])=>{
      const {walker:w}=window.plains;
      w.place(x,-d,Math.PI+turn);w.pitch=pitch;
      const next=()=>new Promise(resolve=>window.nativeFrame(resolve));
      for(let i=0;i<12;i++)await next();
      let count=0,t0=await next(),now=t0;
      while(now-t0<2450){now=await next();count++}
      return Math.round(count*10000/(now-t0))/10;
    },[x,d,turn,pitch]);
    report.fps.push({name,fps});
  }
  console.log(hash,report.fps,report.stats);
  await page.evaluate(async()=>{
    window.still=true;
    await new Promise(r=>window.nativeFrame(()=>window.nativeFrame(r)));
    const {scene,walker:w}=window.plains;
    window.tick=([x,d,turn,pitch])=>{
      w.place(x,-d,Math.PI+turn);w.pitch=pitch;
      window.now=(window.now||performance.now())+16.667;
      const time=scene.getObjectByName('Wild oats').material.uniforms.time;
      time.value=2.2-1/60;
      window.pending(window.now);
    };
  });
  for(const [name,...pose] of shots){
    const camera=await page.evaluate(pose=>{
      window.tick(pose);window.tick(pose);
      const {camera,renderer}=window.plains;
      return {eye:camera.position.toArray(),aim:camera.quaternion.toArray(),triangles:renderer.info.render.triangles};
    },pose);
    await page.screenshot({path:dir+name+'.jpg',type:'jpeg',quality:96});
    report.views[name]={...camera};
  }
  // Mark only dry pasture away from wheel tracks and water within 18 metres.
  // Count the magenta soil visible with grass and without. All other geometry
  // and the same depth test are present in both passes.
  await page.evaluate(()=>{
    const {scene}=window.plains;
    const soil=scene.getObjectByName('Plain').material,compile=soil.onBeforeCompile;
    soil.onBeforeCompile=sh=>{
      compile(sh);
      sh.fragmentShader=sh.fragmentShader.replace('#include <dithering_fragment>',
        'gl_FragColor=(abs(strip.x)>1.85 && strip.y>1.35 && dist<18.) ? vec4(1.,0.,1.,1.) : vec4(0.,0.,0.,1.);');
    };
    soil.customProgramCacheKey=()=>'plain-pasture-mask';
    soil.needsUpdate=true;
  });
  for(const [name,...pose] of shots){
    const count=await page.evaluate(pose=>{
      const {camera,scene,renderer}=window.plains,gl=renderer.getContext();
      window.tick(pose);
      const pixels=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4);
      const measure=()=>{
        renderer.setRenderTarget(null);renderer.render(scene,camera);
        gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
        let result=0;
        for(let i=0;i<pixels.length;i+=4)if(pixels[i]>184&&pixels[i+1]<75&&pixels[i+2]>184)result++;
        return result;
      };
      const open=measure(),hidden=[];
      scene.traverse(o=>{
        if(o.visible && ['Wild oats','Grass banks','Undergrass'].includes(o.name)){
          hidden.push(o);o.visible=false;
        }
      });
      const total=measure();
      for(const o of hidden)o.visible=true;
      return {open,total,barePct:+(100*open/total).toFixed(2)};
    },pose);
    console.log(name,count);
    assert.ok(count.total>5000 && count.open<=count.total);
    Object.assign(report.views[name],count);
  }
  assert.deepEqual(report.errors,[]);
  const ref=root+base+'/grass/report.json';
  if(hash!==base && existsSync(ref)){
    const before=JSON.parse(readFileSync(ref));
    assert.deepEqual(before.stats.flowers,report.stats.flowers);
    for(const [name,v] of Object.entries(report.views)){
      const prev=before.views[name];
      assert.deepEqual(v.eye,prev.eye);assert.deepEqual(v.aim,prev.aim);
      v.oldBarePct=prev.barePct;
    }
  }
  writeFileSync(dir+'report.json',JSON.stringify(report,null,2));
  copyFileSync('tools/plains-grass.mjs',dir+'probe.mjs');
  }
}finally{server?.kill();await browser.close()}
