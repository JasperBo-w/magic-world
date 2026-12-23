import {readFileSync as read,writeFileSync as write,copyFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {rolldown} from 'rolldown';
process.chdir(import.meta.dirname);
const prev='../npc-preview/';
const metadata=JSON.parse(read(prev+'check.json'));
for(const f of ['index.html','shared.glb']){
 const url=metadata.preview+(f==='index.html'?'':f);
 assert.equal(createHash('sha256').update(read(prev+f)).digest('hex'),metadata.http[url].sha256);
}
// The previous controller imports its cast from ./costume.js. Place the identical
// source next to the new provider so both the browser and Node test use it.
copyFileSync(prev+'actor.js','actor.js');
const full=read('../full/viewer.js','utf8'),rig=read('../rig/viewer.js','utf8');
const shaders=full.slice(full.indexOf('const vs='),full.indexOf('const loader=')).replace('const vs=','const rigid=')+
 rig.slice(rig.indexOf('const vs='),rig.indexOf('const $='))
 .replace('#include <skinning_pars_vertex>','#include <skinning_pars_vertex>\n#include <morphtarget_pars_vertex>')
 .replace('#include <skinbase_vertex>','#include <morphtarget_vertex>\n#include <skinbase_vertex>');
const viewer=read(prev+'viewer.js','utf8');
const renderer=viewer.slice(0,viewer.indexOf('const views=')).replace('length:3','length:4')
 .replace('timing[3]','timing[4]').replace('feet[3]','feet[4]')
 .replace('uniform float floorY','uniform int population;uniform float floorY')
 .replace('i<3;i++){','i<4;i++){if(i>=population)break;')
 .replace('uniforms:{source:', 'uniforms:{population,source:');
assert(renderer.includes('i>=population')&&renderer.includes('function shade('));
const code=shaders+'\nconst population={value:4};\n'+renderer+read('viewer.js','utf8');
const bundle=await rolldown({input:'viewer.js',plugins:[{name:'wardrobe',load(id){
 if(id.endsWith('viewer.js'))return code;
}}]});
const {output}=await bundle.generate({format:'iife',minify:true});await bundle.close();
write('index.html',read('index.template.html','utf8').replace('__SCRIPT__',()=>output[0].code.replaceAll('</script','<\\/script')));
console.log('NPC-02 预览已构建');
