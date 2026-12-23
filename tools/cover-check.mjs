import { chromium } from 'playwright-core'
import { guard } from './no-pointer-lock.mjs'
import assert from 'node:assert/strict'
guard(chromium)
const b=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',args:['--enable-unsafe-webgpu','--enable-unsafe-swiftshader','--mute-audio']})
try {
 const p=await b.newPage({viewport:{width:1440,height:810}})
 const errors=[]
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 const shot=name=>p.screenshot({path:'AI_HANDOFF/evidence/cover-dusk/'+name+'.jpg',quality:92})
 const url='http://127.0.0.1:5551/?sandbox'
 let release
 const hold=new Promise(r=>release=r)
 await p.route('**/assets/index-*.js',async r=>{await hold;await r.continue()})
 assert.equal((await p.goto(url,{waitUntil:'commit'})).status(),200)
 await p.waitForTimeout(1600)
 assert.equal(await p.title(),'魔法世界')
 assert.equal(await p.locator('#front .logo').innerText(),'魔法世界')
 const frame=()=>p.evaluate(()=>getComputedStyle(document.querySelector('.star-stream i')).transform)
 const first=await frame()
 await shot('loading')
 await p.waitForTimeout(820)
 assert.notEqual(await frame(),first)
 await shot('motion')
 // Track the upper scarf edge and lower hem independently.
 const cloth=()=>p.locator('#wind').evaluate(c=>{
   const ctx=c.getContext('2d')
   function span(x,y,h){
     const data=ctx.getImageData(2*(x-1192),2*(y-220),1,h*2).data
     const edge=[]
     for(let i=3;i<data.length;i+=4) if(data[i]>100) edge.push(y+(i-3)/8)
     return [edge[0],edge.at(-1)]
   }
   return [span(1565,225,220),span(1410,365,270)]
 })
 const samples=[]
 for(let i=0;i<15;i++){samples.push(await cloth());await p.waitForTimeout(150)}
 const range=(index,edge)=> {
   const marks=samples.map(s=>s[index][edge])
   return Math.max(...marks)-Math.min(...marks)
 }
 const scarf=range(0,0), cape=range(1,1)
 console.log('fabric travel (art pixels)',{scarf,cape})
 assert(scarf>5 && cape>3)
 const still=async()=>{const before=await cloth();await p.waitForTimeout(300);assert.deepEqual(await cloth(),before)}
 await p.emulateMedia({reducedMotion:'reduce'})
 await p.waitForTimeout(100)
 await still()
 assert.equal(await p.locator('#title').evaluate(n=>n.getAnimations({subtree:true}).length),0)
 await p.emulateMedia({reducedMotion:'no-preference'})
 const pos=()=>p.locator('#front .logo').boundingBox()
 const initial=await pos()
 release()
 await p.locator('#begin').waitFor({timeout:90000})
 await shot('desktop')
 if(process.argv.includes('--record')) await recordCover(p)
 assert.deepEqual(await pos(),initial)
 for(const [width,height] of [[390,844],[844,390],[1024,768],[320,568],[768,1024],[2560,1080]]){
   await p.setViewportSize({width,height})
   await shot('size'+width)
   console.log(width,await p.locator('#said button').evaluateAll(ns=>ns.map(n=>[n.offsetWidth,n.getBoundingClientRect().x,n.getBoundingClientRect().bottom])))
 }
 await p.setViewportSize({width:1440,height:810})
 await p.click('#options',{timeout:5000})
 await p.locator('#lobby button').first().waitFor({timeout:5000})
 await p.keyboard.press('Escape')
 await p.waitForTimeout(500)
 await p.click('#begin',{timeout:5000})
 await p.locator('#title').waitFor({state:'hidden',timeout:10000})
 assert.equal(await p.evaluate(()=>document.querySelector('#title')?.getAnimations({subtree:true}).length ?? 0),0)
 if(await p.locator('#wind').count()) await still()
 console.log('entered',errors)
 assert.deepEqual(errors,[])
 const {writeFileSync}=await import('node:fs')
 writeFileSync('AI_HANDOFF/evidence/cover-dusk/result.json',JSON.stringify({scarf,cape,samples,errors},null,2))
} finally {await b.close()}

// Encode actual browser frames at their observed presentation times.
async function recordCover(p) {
 const {spawn}=await import('node:child_process')
 const {once}=await import('node:events')
 const cdp=await p.context().newCDPSession(p), frames=[]
 cdp.on('Page.screencastFrame',({sessionId,data,metadata})=>{
   frames.push({t:metadata.timestamp,buffer:Buffer.from(data,'base64')})
   cdp.send('Page.screencastFrameAck',{sessionId}).catch(()=>{}) // last ack can race detach
 })
 await cdp.send('Page.startScreencast',{format:'jpeg',quality:93,everyNthFrame:1})
 await p.waitForTimeout(8400)
 await cdp.send('Page.stopScreencast')
 await cdp.detach()
 console.log('recorded',frames.length,'frames',frames.at(-1).t-frames[0].t)
 const ff=spawn('promo/node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe',[
  '-y','-v','error','-f','image2pipe','-framerate','30','-c:v','mjpeg','-i','-',
  '-c:v','libx264','-threads','4','-crf','16','-pix_fmt','yuv420p','-movflags','+faststart','AI_HANDOFF/evidence/cover-dusk/wind.mp4'
 ],{stdio:['pipe','ignore','inherit'],windowsHide:true})
 const closed=once(ff,'close')
 let j=0
 for(let i=0;i<240;i++){
   while(j+1<frames.length && frames[j+1].t<=frames[0].t+i/30) j++
   if(!ff.stdin.write(frames[j].buffer))await once(ff.stdin,'drain')
 }
 ff.stdin.end()
 assert.equal((await closed)[0],0)
}
