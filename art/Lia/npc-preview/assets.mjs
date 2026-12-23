import {readFileSync as read,writeFileSync as write} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import * as T from 'three';
process.chdir(import.meta.dirname);
const hashes={},loader=new GLTFLoader();
async function source(id){
 const b=read('../'+id+'/Lia-'+id+'.glb'),check=JSON.parse(read('../'+id+'/check.json'));
 hashes[id]=createHash('sha256').update(b).digest('hex');
 assert.equal(hashes[id],check.hash||check.sha256);
 const end=20+b.readUInt32LE(12);
 return {json:JSON.parse(b.subarray(20,end)),bin:b.subarray(end+8),...await loader.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),'')};
}
const rig=await source('rig'),idle=await source('idle'),walk=await source('walk');
function skeleton({scene}){
 const s=scene.getObjectByName('Twill').skeleton;
 assert.equal(s.bones.length,52);
 const structure=s.bones.map(b=>[b.name,b.parent.name]);
 const rest=s.bones.flatMap(b=>b.matrix.elements),inverse=s.boneInverses.flatMap(m=>m.elements);
 scene.traverse(o=>{if(o.isSkinnedMesh){
  assert.deepEqual(o.skeleton.bones.map(b=>b.name),structure.map(x=>x[0]));
  assert.deepEqual(o.skeleton.boneInverses.flatMap(m=>m.elements),inverse);
 }});
 return {structure,rest,inverse};
}
const ref=skeleton(rig),comparison={},clips=[];
for(const src of [idle,walk]){
 const test=skeleton(src),clip=src.animations[0];
 assert.deepEqual(test.structure,ref.structure);
 const max=k=>Math.max(...test[k].map((x,i)=>Math.abs(x-ref[k][i])));
 comparison[clip.name]={maxLocalMatrixDelta:max('rest'),maxInverseBindDelta:max('inverse')};
 assert(max('rest')<1e-6&&max('inverse')<1e-6);
 const morphs={};
 for(const t of clip.tracks){
  const [node,prop]=t.name.split('.'),target=walk.scene.getObjectByName(node);
  assert(target&&target[prop]!==undefined,t.name);
  if(prop==='morphTargetInfluences'){
   assert.deepEqual(target.morphTargetDictionary,src.scene.getObjectByName(node).morphTargetDictionary);
   morphs[node]=Object.keys(target.morphTargetDictionary);
  }else assert(target.isBone);
 }
 clips.push({name:clip.name,tracks:clip.tracks.length,morphs});
}
// Keep one skin and append just the idle samplers. Node indices are file-local.
const j=walk.json,bins=[walk.bin],map=new Map(),a=idle.json.animations[0];
let size=walk.bin.length;
function append(i){
 if(map.has(i))return map.get(i);
 const ac=idle.json.accessors[i],v=idle.json.bufferViews[ac.bufferView];
 assert(!ac.sparse);
 const offset=v.byteOffset||0,pad=(4-v.byteLength%4)%4;
 bins.push(idle.bin.subarray(offset,offset+v.byteLength),Buffer.alloc(pad));
 const bufferView=j.bufferViews.push({...v,byteOffset:size})-1;
 size+=v.byteLength+pad;
 const id=j.accessors.push({...ac,bufferView})-1;map.set(i,id);return id;
}
for(const s of a.samplers){s.input=append(s.input);s.output=append(s.output)}
for(const {target} of a.channels){
 const name=idle.json.nodes[target.node].name;
 target.node=j.nodes.findIndex(n=>n.name===name);assert(target.node>=0);
}
j.animations.push(a);j.buffers[0].byteLength=size;
const json=Buffer.from(JSON.stringify(j)),n=(json.length+3)&~3;
const out=Buffer.alloc(28+n+size,32);
[0x46546c67,2,out.length,n,0x4e4f534a].forEach((v,i)=>out.writeUInt32LE(v,i*4));
json.copy(out,20);out.writeUInt32LE(size,20+n);out.writeUInt32LE(0x004e4942,24+n);
Buffer.concat(bins).copy(out,28+n);
const shared=await loader.parseAsync(out.buffer,'');
const mixer=new T.AnimationMixer(shared.scene);
let jointError=0,morphError=0;
for(const src of [idle,walk]){
 const original=src.animations[0],own=new T.AnimationMixer(src.scene),act=own.clipAction(original).play();
 const replay=mixer.clipAction(shared.animations.find(c=>c.name===original.name)).play();
 for(const mesh of ['Expression','Saddle','Twill','gold']){
  shared.scene.getObjectByName(mesh).morphTargetInfluences[0]=src.scene.getObjectByName(mesh).morphTargetInfluences?.[0]||0;
 }
 for(let i=0;i<81;i++){
  act.time=replay.time=original.duration*i/81;own.update(0);mixer.update(0);
  src.scene.updateMatrixWorld(true);shared.scene.updateMatrixWorld(true);
  src.scene.traverse(o=>{
   const p=shared.scene.getObjectByName(o.name);
   if(o.isBone)jointError=Math.max(jointError,...o.matrixWorld.elements.map((x,k)=>Math.abs(x-p.matrixWorld.elements[k])));
   if(o.isSkinnedMesh)morphError=Math.max(morphError,Math.abs((o.morphTargetInfluences?.[0]||0)-(p.morphTargetInfluences?.[0]||0)));
  });
 }
 replay.stop();
}
assert(jointError<1e-6&&morphError<1e-6);
export const report={hashes,bones:ref.structure.length,comparison,clips,samplesPerClip:81,jointError,morphError,packedBytes:out.length};
console.log(report);
write('shared.glb',out);write('compatibility.json',JSON.stringify(report,null,2)+'\n');
