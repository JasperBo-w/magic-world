 // Offline packing only. The study loads the results directly with no CDN or build plugin.
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
const sharp=createRequire(import.meta.url)('sharp');
const src=process.argv[2]??'AI_HANDOFF/evidence/pass-01/sources';
const dest='src/pass/maps/';
const file=name=>join(src,name);
const image=name=>sharp(file(name+'.jpg'));
const write=(img,key,quality=88)=>img.webp({quality,alphaQuality:95,effort:5}).toFile(dest+key+'.webp');

// Repack the selected meshes without the catalogue display transforms or external references.
function model(name,keep){
  const input=JSON.parse(readFileSync(file(name+'_2k.gltf')));
  const bin=readFileSync(file(name+'.bin'));
  const gltf={asset:{version:'2.0',copyright:'Poly Haven CC0'},scene:0,scenes:[{nodes:[]}],
    nodes:[],meshes:[],accessors:[],bufferViews:[],buffers:[]};
  const chunks=[];let bytes=0;
  function take(id){
    const a=input.accessors[id],v=input.bufferViews[a.bufferView],offset=v.byteOffset??0;
    const index=gltf.accessors.length;
    gltf.accessors.push({...a,bufferView:index});
    gltf.bufferViews.push({...v,byteOffset:bytes});
    const padding=(4-v.byteLength%4)%4;
    chunks.push(bin.subarray(offset,offset+v.byteLength),Buffer.alloc(padding));
    bytes+=v.byteLength+padding;
    return index;
  }
  for(const id of keep){
    const node=input.nodes[id],p=input.meshes[node.mesh].primitives[0],mesh=gltf.meshes.length;
    gltf.scenes[0].nodes.push(mesh);gltf.nodes.push({name:node.name,mesh});
    const attributes=Object.fromEntries(Object.entries(p.attributes).map(([key,i])=>[key,take(i)]));
    gltf.meshes.push({primitives:[{attributes,indices:take(p.indices)}]});
  }
  gltf.buffers.push({byteLength:bytes});
  const json=JSON.stringify(gltf),meta=Buffer.from(json.padEnd(Math.ceil(json.length/4)*4));
  function ints(...values){return Buffer.from(new Uint32Array(values).buffer)}
  writeFileSync(dest+name+'.glb',Buffer.concat([ints(0x46546c67,2,28+meta.length+bytes,meta.length,0x4e4f534a),
    meta,ints(bytes,0x004e4942),...chunks]));
}
model('rock_moss_set_02',[0,1,2,5]);
model('fern_02',[0,1,2,3]);
const alpha=await image('fern_02_alpha_2k').extractChannel(0).raw().toBuffer();
await write(image('fern_02_diff_2k').joinChannel(alpha,{raw:{width:2048,height:2048,channels:1}}),'fern',85);
await write(image('fern_02_nor_gl_2k').resize(1024),'fern-normal',86);
await write(image('rock_moss_set_02_diff_2k'),'moss');
await write(image('rock_moss_set_02_nor_gl_2k'),'moss-normal',90);
await write(image('cobblestone_floor_001_diff_2k'),'cobbles',89);
await write(image('cobblestone_floor_001_nor_gl_2k'),'cobbles-normal',90);
const packed=await image('cobblestone_floor_001_arm_1k').raw().toBuffer();
const height=await image('cobblestone_floor_001_disp_1k').extractChannel(0).raw().toBuffer();
for(let i=0;i<height.length;i++)packed[i*3+2]=height[i];
await write(sharp(packed,{raw:{width:1024,height:1024,channels:3}}),'cobbles-arh',93);
