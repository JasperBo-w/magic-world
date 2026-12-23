import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {readFileSync as read,writeFileSync as write} from 'node:fs';
import assert from 'node:assert/strict';
import {troupe} from './actor.js';
process.chdir(import.meta.dirname);
const b=read('shared.glb'),g=await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),'');
const actors=troupe(g),results=[];
const ray=new T.Ray(),hit=new T.Vector3();
function crosses(p,q,tri){
 ray.origin.copy(p);const len=ray.direction.subVectors(q,p).length();ray.direction.normalize();
 return ray.intersectTriangle(...tri,false,hit)&&p.distanceTo(hit)<=len+1e-8;
}
function intersects(a,b){
 for(let i=0;i<3;i++)if(crosses(a[i],a[(i+1)%3],b)||crosses(b[i],b[(i+1)%3],a))return true;
 return false;
}
// AABB sweep followed by edge vs. triangle tests. Exclude the joined waist.
function region(mesh,filter){
 const ids=mesh.geometry.index.array,pos=mesh.geometry.attributes.position,points=new Map(),faces=[];
 for(let i=0;i<ids.length;i+=3){
  const tri=[ids[i],ids[i+1],ids[i+2]];
  if(!tri.every(v=>filter(pos.getX(v),pos.getY(v))))continue;
  for(const v of tri)if(!points.has(v))points.set(v,new T.Vector3());
  faces.push({tri:tri.map(v=>points.get(v)),box:new T.Box3()});
 }
 assert(faces.length);
 return ()=>{
  for(const [id,p] of points)mesh.getVertexPosition(id,p);
  for(const f of faces)f.box.setFromPoints(f.tri);
  return faces.sort((a,b)=>a.box.min.y-b.box.min.y);
 };
}
function overlap(a,b){
 let j=0;
 for(const f of a){
  while(j<b.length&&b[j].box.max.y<f.box.min.y)j++;
  for(let k=j;k<b.length&&b[k].box.min.y<=f.box.max.y;k++){
   if(f.box.intersectsBox(b[k].box)&&intersects(f.tri,b[k].tri))return true;
  }
 }
 return false;
}
for(const actor of actors){
 const get=n=>actor.root.getObjectByName(n),boot=get('Saddle'),leg=get('Twill'),pos=boot.geometry.attributes.position;
 const soles=[[],[]];
 for(let i=0;i<pos.count;i++)if(pos.getY(i)<.045)soles[+(pos.getX(i)<0)].push(i);
 const pants=[-1,1].map(s=>region(leg,(x,y)=>s*x>0&&y<.94));
 const shoe=[-1,1].map(s=>region(boot,(x,y)=>s*x>0&&y<.34));
 const hands=region(get('Skin_|_hands'),()=>true),cloth=region(leg,()=>true);
 for(const mode of ['idle','walk']){
  actor.play(mode);
  const action=actor.action,clip=action.getClip(),walking=mode==='walk',stride=walking?get('Lia_Rig').userData.strideMeters:0;
  const div=walking?264:360,anchor=[],samples=[];
  const m={id:actor.id,mode,samples:div+1,intersectionSamples:0,legCross:0,bootCross:0,handCloth:0,maxFloorError:0,flatDrift:0,loopGap:0,morphGap:0};
  action.setLoop(T.LoopOnce,1);action.clampWhenFinished=true;
  for(let j=0;j<=div;j++){
   const phase=j/div;action.time=phase*clip.duration;actor.mixer.update(0);actor.root.updateMatrixWorld(true);
   if(j===0||j===div)samples.push({joints:leg.skeleton.bones.map(b=>b.getWorldPosition(new T.Vector3())),weights:['Twill','Saddle','gold','Expression'].map(n=>get(n).morphTargetInfluences[0])});
   let floor=Infinity;
   for(const [side,ids] of soles.entries()){
    const step=(phase+side*.5)%1;
    const wp=ids.map(i=>{const p=boot.getVertexPosition(i,new T.Vector3());p.z+=stride*phase;floor=Math.min(floor,p.y);return p});
    if(!walking||(step>.115&&step<.35)){
     anchor[side]??=wp;
     m.flatDrift=Math.max(m.flatDrift,...wp.map((p,i)=>p.distanceTo(anchor[side][i])));
    }else anchor[side]=null;
   }
   m.maxFloorError=Math.max(m.maxFloorError,Math.abs(floor));
   if(j%(walking?4:6)===0){
    m.intersectionSamples++;
    m.legCross+=+overlap(pants[0](),pants[1]());
    m.bootCross+=+overlap(shoe[0](),shoe[1]());
    m.handCloth+=+overlap(hands(),cloth());
   }
  }
  m.loopGap=Math.max(...samples[0].joints.map((p,i)=>p.distanceTo(samples[1].joints[i])));
  m.morphGap=Math.max(...samples[0].weights.map((w,i)=>Math.abs(w-samples[1].weights[i])));
  results.push(m);console.log(m);
 }
}
write('geometry.json',JSON.stringify(results,null,2)+'\n');
for(const m of results){
 assert(m.loopGap<1e-5&&m.morphGap<1e-5&&m.flatDrift<.0002&&m.maxFloorError<.0002);
 assert.equal(m.legCross+m.bootCross+m.handCloth,0);
}
