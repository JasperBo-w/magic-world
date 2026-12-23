import {chromium} from 'playwright-core';
import {guard} from './no-pointer-lock.mjs';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {deck} from '../src/plains/viaduct-route.js';

guard(chromium);
const stage=process.argv.includes('--stage'),dist=stage?'node_modules/.cache/plains-preview':'dist-plains';
const hash=readFileSync(dist+'/index.html','utf8').match(/index-([\w-]+)\.js/)[1],baseline=hash==='Bq4iWXvJ';
const dir='AI_HANDOFF/evidence/plains-01/'+hash+'/court/'+(stage?'stage/':'live/');
const url='http://127.0.0.1:'+(stage?15576:5553)+'/?climb=portal&nocturne=';
const report={hash,url,errors:[],stops:{}};
mkdirSync(dir,{recursive:true});
let server,browser;
try{
  if(stage){
    server=spawn(process.execPath,['tools/serve.mjs',dist,'15576'],{windowsHide:true});
    await Promise.race([once(server.stdout,'data'),once(server,'exit').then(()=>{throw Error('Stage port busy')})]);
  }
  browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio','--use-angle=d3d11','--ignore-gpu-blocklist']});
  const page=await browser.newPage({viewport:{width:1440,height:810}});
  page.on('pageerror',e=>report.errors.push(e.message));
  page.on('response',r=>{if(r.status()>=400)report.errors.push(r.url())});
  page.on('console',m=>{if(m.type()==='error'||/GL_(INVALID|OUT_OF_MEMORY)|NaN/.test(m.text()))report.errors.push(m.text().slice(0,512))});
  await page.addInitScript(()=>{
    const raf=requestAnimationFrame.bind(window);
    window.requestAnimationFrame=fn=>window.plains?.ready?(window.advance=fn):raf(fn);
  });
  await page.goto(url);
  await page.waitForFunction(()=>!!window.advance,null,{polling:100,timeout:120000});
  assert.ok(await page.evaluate(h=>document.querySelector('script[type=module]').src.endsWith(h+'.js'),hash));
  await page.evaluate(()=>{
    const {renderer,walker:w,avatar,climb,viaduct,camera}=plains,render=renderer.render.bind(renderer);
    let paint=false,clock=performance.now()+300;
    renderer.render=(...args)=>{if(paint)render(...args)};
    window.stats={frames:0,maxStep:0,rise:0,error:0,minY:Infinity};
    window.tick=(frames,draw,stop)=>{
      for(let j=0;j<frames;j++){
        const f=w.feet,{x,y,z}=f;
        paint=draw&&j===frames-1;
        window.advance(clock+=50);
        if(-f.z>350&&f.x< -8){
          stats.frames++;stats.maxStep=Math.max(stats.maxStep,Math.hypot(f.x-x,f.z-z));
          stats.rise=Math.max(stats.rise,Math.abs(y-f.y));stats.minY=Math.min(stats.minY,f.y);
          stats.error=Math.max(stats.error,Math.abs(w.world.ground(f.x,f.z)-f.y));
        }
        if(stop!=null&&climb.progress<=climb.summit+stop)break;
      }
      return {x:w.feet.x,d:-w.feet.z,y:w.feet.y,yaw:w.yaw,pitch:w.pitch,t:viaduct.t,r:viaduct.side,
        s:climb.progress-climb.summit,eye:camera.position.toArray(),third:plains.third,visible:avatar.body.visible,guided:plains.guided};
    };
  });
  const tick=(n,paint=false,stop)=>page.evaluate(a=>tick(...a),[n,paint,stop]);
  const down=k=>page.keyboard.down(k),up=k=>page.keyboard.up(k),key=k=>page.keyboard.press(k);
  async function shot(name){
    const p=report.stops[name]=await tick(1,true);
    console.log(name,...[p.x,p.d,p.t,p.r,p.s].map(v=>v?.toFixed(3)),p.guided,p.visible);
    await page.screenshot({path:dir+name+'.jpg',quality:93});
    return p;
  }
  // No placing the walker or writing to its pose. Turn using real mouse
  // drags and move with the same key events as the player's return trip.
  async function turn(x,d,pitch=.27){
    const p=await tick(1),a=p.yaw-Math.atan2(x-p.x,p.d-d);
    const dx=Math.atan2(Math.sin(a),Math.cos(a))/.003,dy=(pitch-p.pitch)/.0026;
    await page.mouse.move(720-dx/2,405-dy/2);await page.mouse.down();
    await page.mouse.move(720+dx/2,405+dy/2,{steps:4});await page.mouse.up();await tick(2);
  }
  async function walk(x,d,extra=0){
    await turn(x,d);
    const p=await tick(1);
    await down('w');await tick(Math.round(Math.hypot(p.x-x,p.d-d)/.21)+extra);await up('w');return tick(11);
  }
  const go=([x,,d],n)=>walk(x,d,n);
  await key('h');await down('Shift');await down('s');await tick(620,false,.65);await up('s');await up('Shift');await tick(12);
  const start=await shot('return');assert.ok(Math.abs(start.s)<1);
  await go(deck(-5.52,-1.35));
  const flower=await shot('flowers');
  await go(deck(-2,1.25));
  await walk(-14.05,360.4);
  const wall=await shot('wall');
  await walk(-17.05,360.55);
  await walk(-20.35,361.1);
  const left=await shot('west-wall');
  if(!baseline){
    assert.ok(Math.hypot(flower.t+5.52,flower.r+1.35)<.22,'flower bed');
    assert.ok(Math.hypot(wall.x+14.05,wall.d-360.4)<.22,'east wall');
    assert.ok(Math.hypot(left.x+20.35,left.d-361.1)<.22,'west wall');
    // Hold against the stonework, strafe clear, descend and approach again.
    await walk(-22.7,361.1,6);const west=await shot('west-stop');
    assert.ok(west.x< -20.45&&west.x> -20.79);
    await key('g');await tick(14);await down('s');await tick(95,false,-12);await up('s');await tick(12);
    const road=await shot('road');assert.ok(road.s< -11.9&&road.guided);
    await key('v');await down('w');await tick(36);await up('w');await tick(12);
    const arch=await shot('ascent');assert.ok(arch.s> -6&&arch.s< -3&&arch.visible);
    await walk(-14.01,359.65);const east=await shot('east-third');
    assert.ok(east.x> -14.2&&east.visible);
    await walk(-11,359.55,6);const stop=await shot('east-stop');
    assert.ok(stop.x> -13.78&&stop.x< -13.48);
    await key('g');await tick(15);await down('w');await tick(56);await up('w');await tick(12);
    const bird=await shot('courier');assert.ok(Math.abs(bird.s)<.01&&bird.visible);
    await go(deck(-5.5,-1.28));
    const third=await shot('flowers-third');
    assert.ok(third.visible&&third.t< -5.3&&third.r< -1.08);
    await go(deck(-7.3,-2.65),12);
    const corner=await shot('planter-stop');
    assert.ok(Math.abs(corner.t+5.904)<.03&&Math.abs(corner.r+1.694)<.03);
    await key('g');await tick(15);await down('w');await tick(65);await up('w');await tick(12);
    const bridge=await shot('back-on-bridge');assert.ok(bridge.t>6&&bridge.visible&&bridge.guided);
    // Back into the court once more, then run diagonally into the flag base.
    await down('s');await tick(105,false,.66);await up('s');await tick(12);await key('v');
    await go(deck(.43,.28));
    const [x,,d]=deck(1.62,3.16);
    await turn(x,d,.49);await down('Shift');await down('w');await tick(10);await up('w');await up('Shift');await tick(12);
    const post=await shot('flag-stop');assert.ok(Math.abs(post.r-1.95)<.035&&post.t>.35&&post.t<2.35);
    await down('a');await tick(13);await up('a');await tick(11);
    const across=await shot('strafe');assert.ok(Math.hypot(across.x-post.x,across.d-post.d)>1.4);
    await down('d');await tick(13);await up('d');await tick(11);
    const again=await shot('return-strafe');assert.ok(Math.hypot(again.x-across.x,again.d-across.d)>1.4);
  }
  report.stats=await page.evaluate(()=>({...stats,gl:plains.renderer.getContext().getError()}));
  console.log(report.stats);
  assert.deepEqual(report.errors,[]);assert.equal(report.stats.gl,0);
  if(!baseline)assert.ok(report.stats.maxStep<.35&&report.stats.rise<.105&&report.stats.error<.001&&report.stats.minY>44.3);
  report.passed=!baseline;
}finally{
  writeFileSync(dir+'report.json',JSON.stringify(report,null,2));server?.kill();await browser?.close();
}
