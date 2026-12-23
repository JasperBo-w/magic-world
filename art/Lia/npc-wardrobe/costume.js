import * as T from 'three';
import {cast as original,dress as dressOriginal,parts} from '../npc-preview/costume.js';

export const cast=[...original,{id:'nora',name:'诺拉',role:'药剂师',ink:'#a05a23'}];
export function dress(root,id){
 if(id!=='nora')dressOriginal(root,id);
}
export const choices={
 hair:['发型',{crop:'蓝黑短发',chestnut:'栗色挽发',flax:'浅金短卷'}],
 coat:['上装',{amber:'琥珀披肩',ink:'夜蓝披肩',linen:'领结衬衫',pine:'松绿披肩'}],
 legs:['下装',{slim:'酒红窄裤',indigo:'藏蓝裙裤',forest:'松绿裙裤'}],
 trim:['头饰',{bare:'不佩戴',ribbon:'红色发带',hat:'宽檐帽'}],
 glasses:['眼镜',{round:'金边圆镜',bare:'不佩戴'}],
 bag:['腰饰',{pouch:'挎包与钥匙',bare:'仅腰带'}]
};
export const initial={hair:'crop',coat:'amber',legs:'slim',trim:'bare',glasses:'round',bag:'pouch'};
const hair={crop:1,chestnut:0,flax:2},coat={amber:0,ink:0,linen:1,pine:2},legs={slim:1,indigo:0,forest:2};
const clothSlot=name=>{
 if(/library keys|courier pouch/.test(name))return 'bag';
 if(/stockings|walking boots/.test(name))return 'legs';
 if(/Sea silk|^Sun gold$/.test(name))return 'hairTie';
 if(/Chestnut|Chignon|Fringe|Lagoon/.test(name))return 'hair';
 return 'coat';
};
// Separate the existing combined HeadTrim at the gap between the frames and brim.
// Test every triangle in bind space, so the split is independent of vertex order.
function splitHat(donor){
 const mesh=donor.getObjectByName('HeadTrim'),s=donor.getObjectByName('Twill').skeleton;
 const bind=s.boneInverses[s.bones.indexOf(mesh.parent)].clone().invert();
 const pos=mesh.geometry.attributes.position,v=new T.Vector3(),ids=[[],[]];
 for(let i=0;i<pos.count;i+=3){
  const lower=[0,1,2].map(k=>v.fromBufferAttribute(pos,i+k).applyMatrix4(bind).y<1.593);
  if(lower.some(x=>x!==lower[0]))throw Error('眼镜与帽檐分界改变');
  ids[+lower[0]].push(i,i+1,i+2);
 }
 return ids.map(indices=>{
  const geo=mesh.geometry.clone();geo.setIndex(indices);return new T.Mesh(geo,mesh.material);
 });
}
export function wardrobe(actors){
 const originals=actors.slice(0,3).map(a=>a.root),model=actors[3].root;
 // The loose sleeve intersects the original idle pouch. Keep this outfit's
 // pouch and keys in their forward walking position in both poses.
 const fitted=actors[3],play=fitted.play;
 function fitBelt(){
  for(const key of ['Saddle','gold']){
   const mesh=model.getObjectByName(key);
   mesh.morphTargetInfluences[mesh.morphTargetDictionary.ForwardCarry]=1;
  }
 }
 fitted.play=function(mode){play.call(this,mode);fitBelt()};
 fitBelt();
 const [hat,glasses]=splitHat(originals[2]);
 const ornaments={hat,glasses,ribbon:originals[1].getObjectByName('HeadTrim').clone(),
  bow:originals[1].getObjectByName('ChestTrim').clone()};
 for(const [name,obj] of Object.entries(ornaments)){
  obj.name='Wear_'+name;model.getObjectByName(name==='bow'?'Chest':'Head').add(obj);
 }
 const garments=[];
 model.traverse(mesh=>{
  if(!mesh.isSkinnedMesh||mesh.name.startsWith('Skin'))return;
  const sources=originals.map(o=>o.getObjectByName(mesh.name).geometry);
  const visible=sources.map(g=>new Set(g.index.array));
  const groups=parts(mesh).map(({name,index})=>{
   const vertices=[...new Set(index)];
   const enabled=visible.map(set=>{
    const count=vertices.reduce((n,i)=>n+set.has(i),0);
    if(count&&count!==vertices.length)throw Error('部件边界不一致 '+name);
    return count>0;
   });
   return {name,index,vertices,enabled,slot:clothSlot(name)};
  });
  // Keep topology, joint weights and morph arrays stable during live changes.
  const geo=mesh.geometry=mesh.geometry.clone();
  garments.push({mesh,geo,groups,sources});
 });
 const color=new T.Color();
 function equip(config){
  for(const [k,[,options]] of Object.entries(choices)){
   if(!Object.hasOwn(options,config[k]))throw Error('无效部件 '+k);
  }
  const style=hair[config.hair],covered=config.trim==='hat';
  const source={hair:style,hairTie:!covered&&style===0?0:-1,coat:coat[config.coat],
   legs:legs[config.legs],bag:config.bag==='pouch'?0:-1};
  for(const {mesh,geo,groups,sources} of garments){
   const {position,color:rgb}=geo.attributes;
   let count=0;
   for(const {name,index,vertices,enabled,slot} of groups){
    const id=source[slot];
    if(id<0||!enabled[id])continue;
    const original=sources[id].attributes;
    // The mentor's nape is tucked under the hat. Keep the chosen hair colour.
    const fit=covered&&style===0&&mesh.name==='Chestnut'?sources[2].attributes.position:original.position;
    for(const i of vertices){
     position.copyAt(i,fit,i);rgb.copyAt(i,original.color,i);
     if(config.coat!=='amber')continue;
     const r=original.color.getX(i),b=original.color.getZ(i);
     let dye,light;
     if(name.includes('cape')&&b>r*.83){dye=0xc26a29;light=.18+r*18}
     if(name.includes('bishop')&&r<.17&&b>r*.85){dye=0x84402a;light=.21+r*16}
     if(name.includes('Jade')){dye=0x289585;light=.24+original.color.getY(i)*1.5}
     if(dye){
      color.setHex(dye).multiplyScalar(light);
      rgb.setXYZ(i,Math.min(1,color.r),Math.min(1,color.g),Math.min(1,color.b));
     }
    }
    geo.index.array.set(index,count);count+=index.length;
   }
   geo.setDrawRange(0,count);mesh.visible=count>0;
   geo.index.needsUpdate=position.needsUpdate=rgb.needsUpdate=true;
  }
  ornaments.hat.visible=covered;ornaments.glasses.visible=config.glasses==='round';
  ornaments.ribbon.visible=config.trim==='ribbon';ornaments.bow.visible=config.coat==='linen';
 }
 equip(initial);return {equip,garments,ornaments};
}
