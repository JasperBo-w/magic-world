// Compare captures produced by plains-stability.mjs and plains-stability-clip.mjs.
// Keep this step in the staged folder so the running preview stays available.
import {copyFileSync,mkdirSync,readFileSync,writeFileSync,statSync} from 'node:fs';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
const stage='node_modules/.cache/plains-preview/',out=stage+'compare/';
const before=process.argv[2]||'BojKmF9X';
const after=readFileSync(stage+'index.html','utf8').match(/index-([\w-]+)\.js/)[1];
assert.match(before,/^[\w-]+$/);
assert.notEqual(before,after);
const root=h=>'AI_HANDOFF/evidence/plains-01/'+h+'/stability/';
const read=(hash,file)=>{
  const r=JSON.parse(readFileSync(root(hash)+file,'utf8'));
  assert.equal(r.hash,hash);assert.deepEqual(r.errors,[]);
  return r;
};
const report={before,after,views:{},wide:{},frames:0,maxDelta:0};
function match(a,b){
  assert.equal(a.gl,0);assert.equal(b.gl,0);
  const vector=v=>[...v.eye,...v.rotation,v.time];
  const delta=Math.max(...vector(a).map((v,i)=>Math.abs(v-vector(b)[i])));
  assert.ok(delta<1e-7,'Mismatch in camera pose or animation clock');
  report.maxDelta=Math.max(report.maxDelta,delta);
}
for(const folder of ['','wide/']){
  const [a,b]=[before,after].map(h=>read(h,folder+'test.json'));
  assert.deepEqual(a.sampling,b.sampling);
  assert.deepEqual(Object.keys(a.views),Object.keys(b.views));
  assert.equal(Object.keys(a.views).length,folder?3:12);
  for(const [k,newView] of Object.entries(b.views)){
    const old=a.views[k];match(old,newView);
    const {over,largePanErrors}=newView;
    assert.ok(over<old.over&&largePanErrors<old.largePanErrors,k);
    (folder?report.wide:report.views)[k]={over:[old.over,over],largePanErrors:[old.largePanErrors,largePanErrors]};
  }
}
const fallback=read(after,'fallback/test.json');
assert.equal(fallback.sampling.reversed,false);
assert.deepEqual(Object.keys(fallback.views),Object.keys(report.views));
for(const view of Object.values(fallback.views))assert.equal(view.gl,0);
const [a,b]=[before,after].map(h=>read(h,'walk.json'));
assert.equal(a.frames.length,b.frames.length);assert.equal(a.frames.length,330);
assert.equal(a.fps,b.fps);assert.equal(a.fps,30);
for(const [i,f] of a.frames.entries()){
  const g=b.frames[i];assert.equal(f.name,g.name);assert.equal(f.i,g.i);match(f,g);
  report.frames++;
}
const pair=root(after)+'side-by-side.mp4';
const clips=[before,after].map(h=>root(h)+'walk.mp4');
if(!statSync(pair,{throwIfNoEntry:false})||clips.some(f=>statSync(f).mtimeMs>statSync(pair).mtimeMs)){
  execFileSync(process.env.FFMPEG_PATH||'promo/node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe',
    ['-loglevel','error','-y','-i',clips[0],'-i',clips[1],'-filter_complex','hstack=inputs=2:shortest=1',
      '-c:v','libx264','-threads','5','-preset','veryfast','-crf','15','-pix_fmt','yuv420p','-movflags','+faststart',pair],{windowsHide:true});
}
mkdirSync(out,{recursive:true});
for(const [tag,hash] of [['before',before],['after',after]]){
  const prefix=out+'stability-'+tag+'-';
  for(const k of Object.keys(report.views))copyFileSync(root(hash)+k+'.jpg',prefix+k+'.jpg');
  copyFileSync(root(hash)+'wide/facade.jpg',prefix+'facade.jpg');
  copyFileSync(root(hash)+'corner-diff.png',prefix+'flash.png');
}
copyFileSync('AI_HANDOFF/world/plains-stability.html',out+'stability.html');
copyFileSync(pair,out+'stability-pair.mp4');
copyFileSync(clips[1],out+'stability-walk.mp4');
writeFileSync(root(after)+'comparison.json',JSON.stringify(report,null,2));
console.log(report);
