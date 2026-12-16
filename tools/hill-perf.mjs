import { chromium } from 'playwright-core';
import fs from 'node:fs';
const browser = await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',args:['--enable-unsafe-webgpu','--enable-unsafe-swiftshader']});
try {
  const page = await browser.newPage({viewport:{width:960,height:540}});
  const dir = 'AI_HANDOFF/evidence/ruin-perf/';
  await page.goto('http://127.0.0.1:5551/?sandbox&capture');
  await page.waitForFunction(()=>window.lab?.ready,null,{timeout:90000});
  const rows = await page.evaluate(async()=>{
    const {world:w,ruin:r}=lab, rows=[], now=()=>performance.now(), orig=w.onDig;
    let relay=0;
    w.onDig=(...args)=>{const t=now();orig(...args);relay=now()-t};
    lab.step(1/60,8);
    for(const [zone,x,z] of [['top',4,72],['foot',31,69],['flat',-46,-31]]){
      lab.view([x,32,z+26],[x,3,z]);
      for(let i=0;i<3;i++){
        const p=new lab.THREE.Vector3(x,w.ground(x,z)+0.65,z);
        const t=now(), cells=w.dig(x,z,8,4.8), d=now();
        r.blast(p,32.4,9);
        const b=now();
        r.heave(x,z,27,{sods:144,clods:360,power:5.4,up:3.1});
        const h=now();
        lab.step(1/60);
        const e=now();
        rows.push({zone,i,cells,tiles:r.tiles[0],dig:d-t,relay,blast:b-d,heave:h-b,step:e-h,total:e-t});
        for(let k=0;k<6;k++){await new Promise(requestAnimationFrame);lab.step(1/60)}
      }
    }
    if(lab.errors.length)throw Error(lab.errors.join());
    return rows;
  });
  console.table(rows.map(row=>Object.fromEntries(Object.entries(row).map(([k,v])=>[k,typeof v==='number'?+v.toFixed(1):v]))));
  fs.writeFileSync(dir+'hill-'+process.argv[2]+'.json',JSON.stringify(rows));
  await page.screenshot({path:dir+'hill-'+process.argv[2]+'.jpg'});
}finally{await browser.close()}
