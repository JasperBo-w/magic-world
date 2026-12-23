import {chromium} from 'playwright-core';
import {guard} from './no-pointer-lock.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const before=process.argv.includes('--before');
const out='AI_HANDOFF/evidence/element-damage/'+(before?'before/':'');
mkdirSync(out,{recursive:true});
guard(chromium);
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio','--ignore-gpu-blocklist','--use-angle=d3d11']});
const report={errors:[],cases:{}};
try {
  const page=await browser.newPage({viewport:{width:800,height:450}});
  page.on('pageerror',e=>report.errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('Failed to load resource')) report.errors.push(m.text());});
  await page.goto('http://127.0.0.1:5551/?sandbox&capture&first&quality=low');
  await page.waitForFunction(()=>window.lab?.ready,null,{timeout:90000});
  report.build=await page.evaluate(()=>{
    lab.begin();
    if(!lab.ruin) throw Error('WebGPU buildings missing');
    const dom=lab.renderer.domElement;
    Object.defineProperty(document,'pointerLockElement',{get:()=>dom,configurable:true});
    window.mouse=down=>(down?dom:window).dispatchEvent(new MouseEvent(down?'mousedown':'mouseup',{button:0,bubbles:true}));
    const r=lab.ruin,s=r.structure;
    if(r.fireImpact){
      const fireImpact=r.fireImpact.bind(r);
      r.fireImpact=(p,charge,contact)=>{
        window.impact={x:p.x,y:p.y,z:p.z,charge,contact:!!contact,incidence:contact?.incidence,part:contact?r.memory.what(contact.k):null};
        return fireImpact(p,charge,contact);
      };
    }
    const houses=s.pieces.flatMap((p,i)=>!p.fixed&&p.group.startsWith('street_')?[i]:[]);
    const start=houses.map(i=>s.position(i));
    window.stats=()=>{
      const groups={},roles={};
      let moved=0,frame=0,awake=0;
      houses.forEach((i,j)=>{
        const p=s.pieces[i],b=s.bodies[i];
        if(!b.fixed) awake++;
        const v=s.position(i),a=start[j];
        if(Math.hypot(v[0]-a[0],v[1]-a[1],v[2]-a[2])<.25)return;
        moved++; groups[p.group]=(groups[p.group]||0)+1; roles[p.role]=(roles[p.role]||0)+1;
        if(['base','post','plate','joist','floor','ridge'].includes(p.role))frame++;
      });
      return {broken:r.broken,moved,frame,awake,groups,roles,step:r.world.readStep};
    };
    window.advance=async n=>{
      for(let i=0;i<n;i+=3){
        lab.step(1/30,Math.min(3,n-i));
        await r.world.device.queue.onSubmittedWorkDone();
      }
    };
    return {src:document.querySelector('script[type=module][src*="index-"]').src,houses:houses.length};
  });
  console.log(report.build);
  assert.ok(report.build.houses>1000);
  for(const [name,digit,hold,x,z,tx,tz,pitch] of [
    ['windGraze',3,2,-31,66,-10,66,0],
    ['windDirect',3,40,-25.4,66,-25.4,60,0],
    ['fireNear',1,40,-25.4,66,-25.4,60,.64],
    ['fireTap',1,2,-25.4,66,-25.4,60,.09],
    ['fireCharged',1,40,-25.4,66,-25.4,60,.09],
    ['fireAlongStreet',1,42,-31,62.89,-10,62.89,0],
    ...before?[]:[['fireGraze',0,0,-25.4,66,-25.4,60,.09]],
    ['blastNear',0,0,-25.4,66,-25.4,60,.09],
    ['blast',0,0,-25.4,66,-25.4,60,.09],
  ]){
    const data=report.cases[name]=await page.evaluate(async ({name,digit,hold,x,z,tx,tz,pitch})=>{
      lab.reset(); lab.teleport(x,z,tx,tz); lab.follow.pitch=pitch;
      window.dispatchEvent(new KeyboardEvent('keydown',{code:'Digit'+(digit||1),bubbles:true}));
      await advance(19);
      const initial=stats(),r=lab.ruin;
      window.impact=null;
      if(digit){
        mouse(true); await advance(hold); mouse(false); await advance(digit===3||name==='fireAlongStreet'?60:12);
      }else if(name==='fireGraze'){
        // A known shallow approach against the front panel between two posts.
        const p=new lab.THREE.Vector3(-27.1,lab.ground(-26,60)+1.35,62.99);
        const v=new lab.THREE.Vector3(24,0,-2.4);
        const contact=r.sweepBall(p,v,1/30,.45);
        if(!contact)throw Error('The grazing test missed the facade');
        r.fireImpact(p.addScaledVector(v,contact.time),1,contact);
      }else if(name==='blastNear')r.blast(new lab.THREE.Vector3(x,lab.ground(x,60)+1.4,66),1,1);
      else r.blast(new lab.THREE.Vector3(x,lab.ground(x,60)+1.4,62.4),6,3);
      const hit=stats(),impact=window.impact??r.lastBlast;
      for(let i=0;i<120;i+=3){
        for(let j=0;j<3;j++) r.update(1/30);
        await r.world.device.queue.onSubmittedWorkDone();
      }
      if(digit===1){
        lab.teleport(-25.4,68,-25.4,60); lab.follow.pitch=-.14;
        await advance(85);
      } else lab.step(1/30,2);
      return {initial,hit,impact,end:stats(),key:lab.spells.cast.key,errors:lab.errors};
    },{name,digit,hold,x,z,tx,tz,pitch});
    report.errors.push(...data.errors);
    console.log(name,JSON.stringify(data.end),JSON.stringify(data.impact));
    await page.screenshot({path:out+name+'.jpg'});
  }
  assert.deepEqual(report.errors,[]);
  if(!before){
    const cases=report.cases;
    for(const [name,c] of Object.entries(cases)){
      assert.equal(c.initial.broken,0,name+' reset');
      assert.equal(c.initial.moved,0,name+' reset poses');
      if(name==='blast')continue;
      assert.equal(c.end.frame,0,name+' structure');
      if(name==='fireAlongStreet'){
        assert.ok(c.impact.contact && c.impact.x>-23.5 && c.end.moved<10);
        assert.ok(!c.end.groups.street_0_1);
        continue;
      }
      assert.ok(Object.keys(c.end.groups).every(group=>group==='street_0_1'),name+' neighbour');
    }
    for(const name of ['windGraze','fireNear','fireTap','fireGraze','blastNear']){
      assert.equal(cases[name].end.broken,0,name);
      assert.equal(cases[name].hit.awake,0,name+' wake');
    }
    assert.equal(cases.fireNear.impact.contact,false);
    assert.ok(cases.fireGraze.impact.contact && cases.fireGraze.impact.incidence<.25);
    for(const name of ['fireTap','fireCharged']){
      const hit=cases[name].impact;
      assert.ok(hit.contact&&hit.z>62.4&&hit.z<63.1,name+' front wall');
    }
    assert.ok(cases.windDirect.end.moved>0&&cases.windDirect.end.moved<=6);
    assert.ok(cases.fireCharged.end.moved>0&&cases.fireCharged.end.moved<=12);
    assert.ok(cases.blast.end.frame>0);
  }
}finally{
  writeFileSync(out+'report.json',JSON.stringify(report,null,2));
  await browser.close();
}
