import {chromium} from 'playwright-core';
import {existsSync} from 'node:fs';
const b=await chromium.launch({...(existsSync(chromium.executablePath())?{channel:'chromium'}:{channel:'msedge'}),args:['--mute-audio','--ignore-gpu-blocklist','--use-angle=d3d11']});
try{
 const p=await b.newPage({viewport:{width:800,height:500}});
 p.on('pageerror',e=>console.error(e.message));
 for(const [query,expected] of [['&third',true],['&first',false],['',false]]){
 await p.goto('http://127.0.0.1:5551/?sandbox'+query);
 await p.waitForFunction(()=>window.lab?.ready,null,{timeout:60000});
 await p.evaluate(()=>lab.begin());
 for(const view of [expected,!expected,expected]){
 if(view!==expected || await p.evaluate(()=>lab.third)!==expected)await p.keyboard.press('v');
 await p.waitForTimeout(450);
 const state=await p.evaluate(()=>[lab.third,lab.me.body.visible,JSON.parse(localStorage.getItem('small-magic.settings')).behind]);
 console.log(query,view,state);
 if(state.some(x=>x!==view))throw Error('view mismatch');
 }
 }
}finally{await b.close()}
