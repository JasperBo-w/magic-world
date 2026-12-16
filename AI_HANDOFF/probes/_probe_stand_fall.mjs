import {chromium} from 'playwright-core';
import {writeFile} from 'node:fs/promises';
const b=await chromium.launch({channel:'msedge',args:['--mute-audio','--use-angle=d3d11','--enable-gpu']});
const page=await b.newPage({viewport:{width:900,height:540}});
page.on('pageerror', e=>console.log(e.message));
try {
 await page.goto('http://127.0.0.1:5551/?sandbox&capture');
 await page.waitForFunction(()=>window.lab?.ready,null,{timeout:60000});
 const logs=process.argv.includes('--logs');
 const data=await page.evaluate(async(logs)=>{
  lab.begin?.();
  const {world,ruin,fx,spells,renderer}=lab, dom=renderer.domElement, mem=ruin.memory;
  Object.defineProperty(document,'pointerLockElement',{get:()=>dom,configurable:true});
  const step=async n=>{for(let i=0;i<n;i+=3){lab.step(1/60,Math.min(3,n-i));await new Promise(r=>setTimeout(r,18))}};
  const click=async (button,n)=>{dom.dispatchEvent(new MouseEvent('mousedown',{button,bubbles:true})); await step(1); window.dispatchEvent(new MouseEvent('mouseup',{button,bubbles:true}));await step(n-1)};
  await step(36); spells.select(spells.keys().indexOf('theworld'));await click(0,36);
  const trees=world.trees.filter(t=>t?.clumps?.length && t.clumps[0][1]>world.ground(t.clumps[0][0],t.clumps[0][2])+2.3).map(t=>t.clumps[0]).sort((a,b)=>Math.hypot(a[0],a[2])-Math.hypot(b[0],b[2]));
  const first=trees[0], second=trees.find(t=>Math.hypot(first[0]-t[0],first[2]-t[2])>38);
  async function aim([x,y,z]){lab.view([x,y,z+5.5],[x,y,z]);await step(3)}
  if(logs){lab.view([first[0], first[1]-5,first[2]+.4], first.slice(0,3)); await step(4)}else await aim(first);
  fx.spawn({kind:4,x:first[0],y:first[1],z:first[2],vx:1,life:6});const before=mem.pos.slice(), down=ruin.treesDown;
  await click(2,53);
  const a=spells.__theworld, treeStates=mem.trees().filter(t=>t.state!=='stand').map(t=>t.state);
  const ids=[];
  for(let i=0;i<mem.count;i++)if(Math.abs(before[i*3]-mem.pos[i*3])+Math.abs(before[i*3+2]-mem.pos[i*3+2])>.05) ids.push(i);
  const frozen=mem.pos.slice(), q=mem.rot.slice();
  const structures=ruin.structure, keys=structures.pieces.flatMap((p,i)=>!p.fixed||p.role==='tree'?[i]:[]);
  function read(i){
    const k=keys[i], body=structures.bodies[k], piece=structures.pieces[k];
    const [x,z,y]=mem.pos.slice(i*3,i*3+3);
    const h=y-world.ground(x,-z);
    return {i,role:piece.role,x,y,z:-z,h,size:piece.size,fixed:body.fixed,bed:ruin.resting.includes(k),v:body.velocity,
      moved:Math.hypot(x-frozen[i*3],z-frozen[i*3+1],y-frozen[i*3+2])};
  }
  const rows=[ids.map(read)];
  const pools=fx.group.children.map(m=>m.geometry);
  const particles=pools.map(g=>g.getAttribute('iA').array.slice(0,g.instanceCount*4));
  const delta=()=>({
    moved:ids.filter(i=>[0,1,2].some(j=>Math.abs(mem.pos[i*3+j]-frozen[i*3+j])>1e-5)).length,
    spun:ids.filter(i=>[0,1,2,3].some(j=>Math.abs(mem.rot[i*4+j]-q[i*4+j])>1e-5)).length,
    particles:particles.reduce((n,arr,k)=>n+arr.filter((v,i)=>i%4===0 && [0,1,2].some(j=>Math.abs(arr[i+j]-pools[k].getAttribute('iA').array[i+j])>1e-5)).length,0)
  });
  lab.view([first[0],first[1],first[2]+5.5],[first[0],first[1]+9,first[2]+9]);await step(3);
  await click(2,20);const airMid=delta();await step(33);const air=delta(),airKind=spells.__theworld.targetKind;
  await aim(second);await click(2,33);const otherMid=delta();await step(20);const other=delta(),secondKind=spells.__theworld.targetKind;
  const repeats=[];
  for(let j=0;j<6;j++){
    const x=first[0]+2+j*.65, z=first[2], y=world.ground(x,z);
    lab.view([x,y+4,z+1],[x,y,z]);await step(3);await click(2,51);
    rows.push(ids.map(read));repeats.push({kind:spells.__theworld.targetKind,...delta()});
  }
  lab.view([first[0]+6,first[1]+4,first[2]+10],first.slice(0,3));await step(3);window.snapResume=async()=>{await click(0,23);rows.push(ids.map(read));const early=delta();await step(75);rows.push(ids.map(read));const mid=delta();await step(180);rows.push(ids.map(read));return {...delta(),early,mid,rows}};
  return {build:document.getElementById('ver')?.textContent,first,second,treeStates,firstKind:a.targetKind,airKind,secondKind,down:ruin.treesDown-down,materials:[...new Set(ids.map(i=>mem.what(i)))],bodies:ids.length,particles:particles.map(a=>a.length/4),airMid,air,otherMid,other,repeats,errors:lab.errors}
 },logs);
 if(logs)data.build+='-logs';
 await page.screenshot({path:'AI_HANDOFF/evidence/world14/'+data.build+'-frozen.png'});
 data.resumed=await page.evaluate(()=>snapResume());
 const rows=data.resumed.rows;delete data.resumed.rows;
 // A piece already resting on terrain may stay put. Require airborne pieces
 // to leave the frozen pose, accounting for their full bounding radius.
 const airborne=rows[0].filter(p=>p.h>Math.hypot(...p.size)/2+.15);
 const stuck=rows.at(-1).filter(p=>p.moved<.01 && airborne.some(a=>a.i===p.i));
 data.airborne=airborne.length;
 data.stuck=stuck;
 data.earlySleep=rows.at(-3).filter(p=>p.bed && p.moved<.01 && airborne.some(a=>a.i===p.i)).length;
 console.log(data.build, data.treeStates, data.resumed, stuck.length,stuck.slice(0,3));
 await writeFile('AI_HANDOFF/evidence/world14/'+data.build+'-fall.json',JSON.stringify(rows));
 await page.screenshot({path:'AI_HANDOFF/evidence/world14/'+data.build+'-fall.png'});
 if((logs&&!data.treeStates.includes('logs'))||data.airKind!=='air'||(!logs && data.firstKind!=='tree')||data.secondKind!=='tree'||data.down<2||
    !data.airborne||data.earlySleep||stuck.length||!data.resumed.moved||!data.resumed.particles||data.errors.length||
    [data.airMid,data.air,data.otherMid,data.other,...data.repeats].some(o=>o.moved||o.spun||o.particles))
    process.exitCode=1;
 await writeFile('AI_HANDOFF/evidence/world14/'+data.build+'-fall-summary.json',JSON.stringify(data,null,2));
}finally{await b.close()}






