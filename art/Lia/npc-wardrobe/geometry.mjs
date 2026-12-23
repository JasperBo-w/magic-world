import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {readFileSync as read,writeFileSync as write} from 'node:fs';
import assert from 'node:assert/strict';
import {troupe} from './actor.js';
import {wardrobe,initial,choices} from './costume.js';
import {createHash} from 'node:crypto';
process.chdir(import.meta.dirname);
const b=read('../npc-preview/shared.glb'),g=await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),'');
const actors=troupe(g),actor=actors[3],get=n=>actor.root.getObjectByName(n);
const hash=data=>createHash('sha256').update(data).digest('hex');
const perMesh=m=>[m.name,hash(m.geometry.index.array),hash(m.geometry.attributes.position.array),hash(m.geometry.attributes.color.array)];
function originals(){
 const data=[];for(const a of actors.slice(0,3))a.root.traverse(m=>{if(m.isSkinnedMesh)data.push(perMesh(m))});return data;
}
const unchanged=originals(),kit=wardrobe(actors);
const report={controllerIdentical:read('actor.js').equals(read('../npc-preview/actor.js')),configs:0,checks:[],seams:[],originalsUnchanged:false};
assert(report.controllerIdentical);
const profiles=[
 {hair:'chestnut',coat:'ink',legs:'indigo',trim:'bare',glasses:'bare',bag:'pouch'},
 {hair:'crop',coat:'linen',legs:'slim',trim:'ribbon',glasses:'bare',bag:'bare'},
 {hair:'flax',coat:'pine',legs:'forest',trim:'hat',glasses:'round',bag:'bare'}
];
for(const [id,config] of profiles.entries()){
 kit.equip(config);
 for(const {mesh,geo} of kit.garments){
  const donor=actors[id].root.getObjectByName(mesh.name).geometry;
  const index=geo.index.array.subarray(0,geo.drawRange.count);
  assert.deepEqual(index,donor.index.array);
  for(const k of ['position','color','skinIndex','skinWeight']){
   const a=geo.attributes[k],b=donor.attributes[k];
   for(const i of new Set(index))for(let j=0;j<a.itemSize;j++)assert.equal(a.array[i*a.itemSize+j],b.array[i*a.itemSize+j],mesh.name+' '+k);
  }
 }
}
const configs=Object.entries(choices).reduce((list,[name,[,opts]])=>list.flatMap(c=>Object.keys(opts).map(k=>({...c,[name]:k}))),[{}]);
for(const config of configs){
 kit.equip(config);
 const {hat,glasses,ribbon,bow}=kit.ornaments;
 assert.equal(hat.visible,config.trim==='hat');assert.equal(ribbon.visible,config.trim==='ribbon');
 assert.equal(glasses.visible,config.glasses==='round');assert.equal(bow.visible,config.coat==='linen');
 for(const {mesh,geo,groups} of kit.garments){
  let n=0;
  for(const {name,index} of groups){
   if(/Sea silk|^Sun gold$/.test(name)&&(config.hair!=='chestnut'||config.trim==='hat'))continue;
   if(/Chignon/.test(name)&&config.hair==='crop')continue;
   if(/library keys|courier pouch/.test(name)&&config.bag==='bare')continue;
   if(/open book|winged setting|Jade|cape/.test(name)&&config.coat==='linen')continue;
   assert.equal(geo.index.array[n],index[0]);n+=index.length;
  }
  assert.equal(n,geo.drawRange.count);assert.equal(mesh.visible,n>0);
 }
 report.configs++;
}
assert.deepEqual(originals(),unchanged);report.originalsUnchanged=true;
kit.equip(initial);
console.log('Checked combinations',report.configs);
// Construct a bounding volume hierarchy once per region, then refit for each pose.
const ray=new T.Ray(),hit=new T.Vector3();
function edge(p,q,tri){
 ray.origin.copy(p);const len=ray.direction.subVectors(q,p).length();ray.direction.normalize();
 return ray.intersectTriangle(...tri,false,hit)&&p.distanceTo(hit)<=len+1e-8;
}
function intersects(a,b){
 for(let i=0;i<3;i++)if(edge(a[i],a[(i+1)%3],b)||edge(b[i],b[(i+1)%3],a))return true;
 return false;
}
function tree(faces){
 const node={box:new T.Box3(),n:faces.length};
 if(node.n<=6){node.faces=faces;return node}
 for(const f of faces)node.box.union(f.box);
 const axis=node.box.getSize(new T.Vector3()).toArray();
 const k=['x','y','z'][axis.indexOf(Math.max(...axis))];
 faces.sort((a,b)=>a.box.min[k]-b.box.min[k]);
 const mid=faces.length>>1;node.l=tree(faces.slice(0,mid));node.r=tree(faces.slice(mid));return node;
}
function refit(n){
 if(!n.faces)return n.box.copy(refit(n.l)).union(refit(n.r));
 n.box.makeEmpty();for(const f of n.faces)n.box.union(f.box.setFromPoints(f.tri));return n.box;
}
function region(mesh,filter=()=>true,indices=null){
 const geo=mesh.geometry,ids=indices||geo.index.array.subarray(0,geo.drawRange.count),pos=geo.attributes.position;
 const points=new Map(),faces=[];
 for(let i=0;i<ids.length;i+=3){
  const tri=[ids[i],ids[i+1],ids[i+2]];
  if(!tri.every(v=>filter(pos.getX(v),pos.getY(v))))continue;
  for(const id of tri)if(!points.has(id))points.set(id,new T.Vector3().fromBufferAttribute(pos,id));
  const xyz=tri.map(v=>points.get(v));faces.push({tri:xyz,box:new T.Box3().setFromPoints(xyz)});
 }
 assert(faces.length);const root=tree(faces);
 return ()=>{
  for(const [id,p] of points)mesh.getVertexPosition(id,p);
  refit(root);return root;
 };
}
function overlap(a,b){
 if(!a.box.intersectsBox(b.box))return false;
 if(a.faces&&b.faces)return a.faces.some(f=>b.faces.some(g=>f.box.intersectsBox(g.box)&&intersects(f.tri,g.tri)));
 if(!b.faces&&(a.faces||b.n>a.n))return overlap(a,b.l)||overlap(a,b.r);
 return overlap(a.l,b)||overlap(a.r,b);
}
const twill=get('Twill'),leather=get('Saddle'),arm=get('Linen_bishop'),hands=get('Skin_|_hands');
const group=(mesh,keyword)=>kit.garments.find(g=>g.mesh===mesh).groups.find(o=>o.name.includes(keyword)).index;
const regions={
 left:region(twill,(x,y)=>x>0&&y<.94),right:region(twill,(x,y)=>x<0&&y<.94),
 hand:region(hands),cloth:region(twill),sleeve:region(arm),bag:region(leather,undefined,group(leather,'pouch')),
 cape:region(twill,undefined,group(twill,'cape')),keys:region(get('gold'),undefined,group(get('gold'),'library keys'))
};
// The upper seam and waist use original Lia's cuts, the lower hem uses the pupil's.
// Sample both sides of the joins against the corresponding animated donor.
const borders=[
 [arm,0,'sleeveRoot',y=>y>1.35],[arm,0,'cuffs',y=>y<1.02],
 [twill,0,'blouse',y=>y>1.19&&y<1.233],[leather,0,'belt',y=>y>1.1],
 [twill,1,'hem',y=>y>.44&&y<.53],[leather,1,'bootTops',y=>y>.25&&y<.35],
 [get('Chestnut'),1,'nape',y=>y<1.565]
].map(([mesh,id,name,accept])=>{
 const donor=actors[id].root.getObjectByName(mesh.name),pos=mesh.geometry.attributes.position;
 const ids=name==='belt'?group(leather,'crossed belts'):mesh.geometry.index.array.subarray(0,mesh.geometry.drawRange.count);
 const indices=[...new Set(ids)].filter(i=>accept(pos.getY(i)));
 assert(indices.length);const info={name,vertices:indices.length,maxDelta:0};report.seams.push(info);return {mesh,donor,indices,info};
});
const v=new T.Vector3(),w=new T.Vector3(),sole=[[],[]],pos=leather.geometry.attributes.position;
for(let i=0;i<pos.count;i++)if(pos.getY(i)<.045)sole[+(pos.getX(i)<0)].push(i);
for(const mode of ['idle','walk']){
 const walk=mode==='walk',div=walk?264:360,step=walk?4:6,samples=[],anchor=[];
 const m={mode,samples:div+1,geometryFrames:0,maxFlatDrift:0,maxFloorError:0,loopGap:0,collisions:{legs:0,handCloth:0,handPouch:0,sleevePouch:0,sleeveCape:0,handKeys:0}};
 for(const a of actors){a.play(mode);a.action.setLoop(T.LoopOnce,1);a.action.clampWhenFinished=true}
 for(const mesh of [leather,get('gold')])assert.equal(mesh.morphTargetInfluences[0],1);
 for(let j=0;j<=div;j++){
  const phase=j/div;
  for(const a of actors){a.action.time=a.action.getClip().duration*phase;a.mixer.update(0);a.root.updateMatrixWorld(true)}
  if(j===0||j===div)samples.push(twill.skeleton.bones.map(b=>b.getWorldPosition(new T.Vector3())));
  let floor=Infinity;
  for(const [i,ids] of sole.entries()){
   const u=(phase+i*.5)%1;
   const world=ids.map(id=>{const p=leather.getVertexPosition(id,new T.Vector3());if(walk)p.z+=phase*1.23;floor=Math.min(floor,p.y);return p});
   if(!walk||(u>.115&&u<.35)){
    anchor[i]??=world;
    m.maxFlatDrift=Math.max(m.maxFlatDrift,...world.map((p,k)=>p.distanceTo(anchor[i][k])));
   }else anchor[i]=null;
  }
  m.maxFloorError=Math.max(m.maxFloorError,Math.abs(floor));
  if(j%step){
   if(overlap(regions.sleeve(),regions.bag()))m.collisions.sleevePouch++;
   continue;
  }
  m.geometryFrames++;
  for(const {mesh,donor,indices,info} of borders)for(const i of indices){
   info.maxDelta=Math.max(info.maxDelta,mesh.getVertexPosition(i,v).distanceTo(donor.getVertexPosition(i,w)));
  }
  const q=Object.fromEntries(Object.entries(regions).map(([k,fn])=>[k,fn()]));
  const c=m.collisions;
  c.legs+=+overlap(q.left,q.right);c.handCloth+=+overlap(q.hand,q.cloth);c.handPouch+=+overlap(q.hand,q.bag);
  c.sleevePouch+=+overlap(q.sleeve,q.bag);c.sleeveCape+=+overlap(q.sleeve,q.cape);c.handKeys+=+overlap(q.hand,q.keys);
 }
 m.loopGap=Math.max(...samples[0].map((p,i)=>p.distanceTo(samples[1][i])));
 report.checks.push(m);console.log(m);
}
console.log(report.seams);
write('geometry.json',JSON.stringify(report,null,2)+'\n');
for(const m of report.checks){
 assert(m.maxFlatDrift<.0002&&m.maxFloorError<.0002&&m.loopGap<1e-5);assert(Object.values(m.collisions).every(n=>n===0));
}
assert(report.seams.every(s=>s.maxDelta<1e-6));
