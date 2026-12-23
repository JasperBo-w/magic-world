// Build a standard, uncompressed glTF from Lia's approved vertex-painted meshes.
import {MeshoptSimplifier as opt} from 'three/addons/libs/meshopt_simplifier.module.js';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
process.chdir(import.meta.dirname);
await opt.ready;
const hash=b=>createHash('sha256').update(b).digest('hex');
const src=readFileSync('../full/Lia-full.glb');
assert.equal(hash(src),'cecac25c2766f72b46544c6a88790e595d5567ff82f40f2ad6aef066b8950b78');
const end=20+src.readUInt32LE(12),original=JSON.parse(src.subarray(20,end));
function read(i){
  const a=original.accessors[i],v=original.bufferViews[a.bufferView];
  const Type={5123:Uint16Array,5126:Float32Array}[a.componentType];
  assert(!v.byteStride && Type);
  return new Type(src.buffer,src.byteOffset+end+8+(v.byteOffset||0)+(a.byteOffset||0),a.count*({VEC3:3,VEC4:4,SCALAR:1}[a.type]));
}
// Target triangles per part. Keep the eye layers independent during simplification.
const plan=[
  ['gold',490],['gold',1000],['Chestnut',6600],['Chestnut',2650],
  ['Expression',2750],['Chestnut',6950],['Expression',260],['Jade',360],
  ['Expression',950],['Linen bishop',3000],['Twill',1850],['Skin',1000],
  ['Expression',720],['Saddle',900],['Saddle',2700],['Saddle',6500],
  ['Chestnut',800],['Skin',6650],['Skin | hands',13600],['gold',480],
  ['gold',180],['gold',810],['Twill',4300],['Twill',5350]
];
function pieces(index,count){
  const parent=Uint32Array.from({length:count},(_,i)=>i);
  function root(i){
    while(i!==parent[i]){parent[i]=parent[parent[i]];i=parent[i]}
    return i;
  }
  for(let i=0;i<index.length;i+=3){
    const a=root(index[i]);
    parent[root(index[i+1])]=a;parent[root(index[i+2])]=a;
  }
  const parts=new Map();
  for(const v of index){
    const r=root(v);
    if(!parts.has(r))parts.set(r,[]);
    parts.get(r).push(v);
  }
  return [...parts.values()].map(a=>new Uint16Array(a));
}
const groups=new Map(),report=[];
for(const [j,node] of original.nodes.entries()){
  const [key,budget]=plan[j],name=node.name;
  const p=original.meshes[node.mesh].primitives[0],pos=read(p.attributes.POSITION),
    normal=read(p.attributes.NORMAL),color=read(p.attributes.COLOR_0),index=read(p.indices);
  const count=pos.length/3,attr=new Float32Array(count*6),lock=new Uint8Array(count);
  const hand=key==='Skin | hands',face=name==='Skin';
  const size=opt.getScale(pos,3);
  // Weights expressed in metres to keep the same trade-off on small and large parts.
  const nw=(hand?.0007:face?.001:.006)/size,cw=(hand?.0025:face?.004:.003)/size;
  for(let i=0;i<count;i++){
    for(let k=0;k<3;k++){
      attr[i*6+k]=normal[i*3+k];attr[i*6+k+3]=color[i*4+k]/65535;
    }
    const x=Math.abs(pos[3*i]),y=pos[3*i+1],z=pos[3*i+2];
    // Retain the centreline of the nose, lips and chin, and the highest hair point.
    if((face && x<.002 && z>.05 && y<.12) || (name==='Fringe'&&y>.2356))lock[i]=1;
  }
  // Reserve an independent budget per strand, stitch and nail. Preserve the
  // extremes of each strand, including very thin tips and little ornaments.
  const reduced=[];let err=0;
  // The approved hands are exact mirrors. Simplify one side and mirror it
  // with reversed winding so both palms have the same topology for rigging.
  const islands=pieces(index,count).filter(a=>!hand||pos[a[0]*3]<0);
  if(hand){
    // Keep a dense patch of skin beneath the thin, fitted nail plates.
    const nails=islands.filter(a=>a.length===3072).map(a=>[...new Set(a)]);
    assert.equal(nails.length,5);
    for(const nail of nails){
      const centre=[0,1,2].map(k=>nail.reduce((s,v)=>s+pos[v*3+k],0)/nail.length);
      for(const a of islands.filter(a=>a.length>3072))for(const i of new Set(a)){
        if(Math.abs(pos[i*3]-centre[0])>.013||Math.abs(pos[i*3+1]-centre[1])>.013)continue;
        if(nail.some(v=>(pos[3*i]-pos[3*v])**2+(pos[3*i+1]-pos[3*v+1])**2+(pos[3*i+2]-pos[3*v+2])**2<.00085**2))lock[i]=1;
      }
    }
  }
  for(const [piece,part] of islands.entries()){
    const nail=hand&&part.length===3072;
    let target=hand?(nail?240:budget/2-1200):Math.max(12,Math.round(budget*part.length/index.length));
    // These narrow overlays are fitted to another surface. In particular,
    // chords across the gold braid must not cut behind the cape.
    const faces=part.length/3;
    if((name.startsWith('Twill')&&faces===400)||(name==='Sea silk'&&faces===672)||
       (key==='Linen bishop'&&faces===156))target=faces;
    if(name.startsWith('Twill')&&faces===7200)target=1850;
    if(key==='Linen bishop'&&faces===1404)target=410;
    if(name.includes('walking boots')){
      if(faces===906)target=266;
      if(faces===3548)target=740;
      if(faces===1820)target=372;
      if(piece%52===13)target=175;
    }
    for(let k=0;k<3;k++){
      let lo=part[0],hi=lo;
      for(const v of part){
        if(pos[v*3+k]<pos[lo*3+k])lo=v;
        if(pos[v*3+k]>pos[hi*3+k])hi=v;
      }
      lock[lo]=lock[hi]=1;
    }
    // Retry thin shells at a higher resolution if a collapse would create
    // duplicate faces, pinch a closed tube apart or discard a component.
    for(;;){
      target=Math.min(target,part.length/3);
      const [idx,error]=opt.simplifyWithAttributes(part,pos,3,attr,6,[nw,nw,nw,cw,cw,cw],lock,target*3,1,[]);
      const seen=new Set();
      for(let i=0;i<idx.length;i+=3)seen.add(idx.slice(i,i+3).sort().join());
      if(seen.size*3===idx.length && pieces(idx,count).length===1){
        for(const v of idx)reduced.push(v);
        err=Math.max(err,error);break;
      }
      assert(target*3<part.length,name);
      target=Math.ceil(target*1.18);
    }
  }
  if(!groups.has(key))groups.set(key,{pos:[],normal:[],color:[],index:[],ranges:[],translation:node.translation||[0,0,0]});
  const dst=groups.get(key),map=new Map(),offset=dst.pos.length/3;
  for(const i of reduced){
    if(!map.has(i)){
      map.set(i,dst.pos.length/3);
      for(let k=0;k<3;k++){
        dst.pos.push(pos[3*i+k]+(node.translation?.[k]||0)-dst.translation[k]);
        dst.normal.push(normal[3*i+k]);
      }
      for(let k=0;k<4;k++)dst.color.push(Math.round(color[i*4+k]/257));
    }
    dst.index.push(map.get(i));
  }
  if(hand){
    assert.equal(offset,0);
    const size=map.size;
    for(let i=0;i<size;i++){
      for(const a of [dst.pos,dst.normal])a.push(-a[i*3],a[i*3+1],a[i*3+2]);
      dst.color.push(...dst.color.slice(i*4,i*4+4));
    }
    for(let i=0;i<reduced.length;i+=3)dst.index.push(size+dst.index[i],size+dst.index[i+2],size+dst.index[i+1]);
  }
  const vertices=dst.pos.length/3-offset;
  dst.ranges.push({name,offset,count:vertices});
  report.push({name,group:key,original:index.length/3,reduced:reduced.length/3*(hand?2:1),vertices,weightedError:+(err*size).toFixed(7)});
}
const gltf={asset:{version:'2.0',generator:'Small Magic / Lia'},scene:0,scenes:[{nodes:[]}],
  nodes:[],materials:[],meshes:[],accessors:[],bufferViews:[],buffers:[]};
let length=0;const chunks=[];
function add(array,type,componentType,extra={}){
  const data=Buffer.from(array.buffer),pad=(-data.length)&3;
  const view=gltf.bufferViews.push({buffer:0,byteOffset:length,byteLength:data.length,target:type==='SCALAR'?34963:34962})-1;
  chunks.push(data,Buffer.alloc(pad));length+=data.length+pad;
  return gltf.accessors.push({bufferView:view,type,componentType,count:array.length/({VEC3:3,VEC4:4,SCALAR:1}[type]),...extra})-1;
}
for(const [name,g] of groups){
  const mesh=gltf.meshes.length,points=new Float32Array(g.pos);
  assert(points.length/3<65535);
  const min=[Infinity,Infinity,Infinity],max=min.map(x=>-x);
  points.forEach((x,i)=>{const k=i%3;min[k]=Math.min(min[k],x);max[k]=Math.max(max[k],x)});
  const attributes={POSITION:add(points,'VEC3',5126,{min,max}),NORMAL:add(new Float32Array(g.normal),'VEC3',5126),
    COLOR_0:add(new Uint8Array(g.color),'VEC4',5121,{normalized:true})};
  const indices=add(new Uint16Array(g.index),'SCALAR',5123);
  gltf.scenes[0].nodes.push(mesh);
  gltf.nodes.push({name,mesh,translation:g.translation,extras:{sourceParts:g.ranges}});
  gltf.materials.push({name,doubleSided:true,pbrMetallicRoughness:{metallicFactor:0,roughnessFactor:.68}});
  gltf.meshes.push({name,primitives:[{attributes,indices,material:mesh}]});
}
gltf.buffers.push({byteLength:length});
const json=Buffer.from(JSON.stringify(gltf)),jsonSize=(json.length+3)&~3;
const ints=(...values)=>Buffer.from(new Uint32Array(values).buffer);
const out=Buffer.concat([ints(0x46546c67,2,28+jsonSize+length,jsonSize,0x4e4f534a),json,
  Buffer.alloc(jsonSize-json.length,32),ints(length,0x004e4942),...chunks]);
const sum=key=>report.reduce((n,x)=>n+x[key],0);
const stats={sourceHash:hash(src),hash:hash(out),original:sum('original'),triangles:sum('reduced'),
  vertices:sum('vertices'),parts:groups.size,sourceBytes:src.length,bytes:out.length};
console.table(report);console.log(stats);
assert(stats.triangles<85000 && stats.original===455614);
writeFileSync('Lia-game.glb',out);
writeFileSync('geometry.json',JSON.stringify({...stats,report},null,2));


