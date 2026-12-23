import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
process.chdir(import.meta.dirname);
function load(path){
 const b=readFileSync(path),end=20+b.readUInt32LE(12),g=JSON.parse(b.subarray(20,end));
 const view=i=>{
   const a=g.accessors[i],v=g.bufferViews[a.bufferView],start=end+8+(v.byteOffset||0)+(a.byteOffset||0);
   assert(!v.byteStride);
   const n=({SCALAR:1,VEC3:3,VEC4:4})[a.type]*({5121:1,5123:2,5125:4,5126:4})[a.componentType]*a.count;
   assert(n<=v.byteLength);return b.subarray(start,start+n);
 };
 const meshes={};let minY=Infinity,maxY=-Infinity,triangles=0;
 for(const node of g.nodes){
   const p=g.meshes[node.mesh].primitives[0],pos=view(p.attributes.POSITION);
   const attrib={};
   for(const [name,i] of Object.entries({...p.attributes,indices:p.indices})){
      attrib[name]=createHash('sha256').update(view(i)).digest('hex');
   }
   meshes[node.name]={attrib,translation:node.translation||[0,0,0]};
   for(let k=0;k<pos.length;k+=4){
     const v=pos.readFloatLE(k);assert(Number.isFinite(v));
     if(k%12===4){const y=v+(node.translation?.[1]||0);minY=Math.min(minY,y);maxY=Math.max(maxY,y)}
   }
   triangles+=g.accessors[p.indices].count/3;
 }
 return {meshes,minY,maxY,triangles,hash:createHash('sha256').update(b).digest('hex')};
}
const head=load('../Lia.glb'),full=load('Lia-full.glb');
assert.equal(head.hash,'c388b1e5d019f9f4a7c724262d65104389bf3267c3a56698adae69e2c5936f1d');
for(const [name,source] of Object.entries(head.meshes)){
 const now=full.meshes[name];assert.deepEqual(now.attrib,source.attrib,name);
 assert(now.translation[0]===0&&now.translation[2]===0&&Math.abs(now.translation[1]-1.4796)<1e-6);
}
assert(Math.abs(full.minY)<.00001&&full.maxY>1.7&&full.maxY<1.73);
assert(readFileSync('index.html','utf8').includes(readFileSync('Lia-full.glb').toString('base64')));
const before=load('v1/Lia-full.glb');
assert.equal(before.hash,'4597c14a3156c3b8c4c9294ef6f4cf32718a626f26d75103ca63f83f3419b4cb');
const fixed=Object.keys(before.meshes).filter(name=>name!=='Skin | hands');
for(const key of fixed)assert.deepEqual(full.meshes[key],before.meshes[key],key);
assert.notDeepEqual(before.meshes['Skin | hands'],full.meshes['Skin | hands']);
const handCheck=JSON.parse(readFileSync('hand-check.json','utf8'));
assert.equal(handCheck.selfIntersections,0);
assert.equal(handCheck.closedCage,true);
const report={unchangedFromV1:fixed.length,handCheck,originalHead:head.hash,unchangedMeshes:Object.keys(head.meshes),height:full.maxY,sole:full.minY,hash:full.hash,triangles:full.triangles,htmlMatches:true};
console.log(report);writeFileSync('geometry.json',JSON.stringify(report,null,2))
