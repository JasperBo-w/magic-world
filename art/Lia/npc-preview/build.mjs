import './assets.mjs';
import {readFileSync as read,writeFileSync as write} from 'node:fs';
import {rolldown} from 'rolldown';
// Reuse the approved viewer's cloth, hair and skin shading.
const full=read('../full/viewer.js','utf8'),rig=read('../rig/viewer.js','utf8');
const shaders=full.slice(full.indexOf('const vs='),full.indexOf('const loader=')).replace('const vs=','const rigid=')+
 rig.slice(rig.indexOf('const vs='),rig.indexOf('const $='))
 .replace('#include <skinning_pars_vertex>','#include <skinning_pars_vertex>\n#include <morphtarget_pars_vertex>')
 .replace('#include <skinbase_vertex>','#include <morphtarget_vertex>\n#include <skinbase_vertex>');
const bundle=await rolldown({input:'viewer.js',plugins:[{name:'lia-shaders',load(id){
 if(id.endsWith('viewer.js'))return shaders+read('viewer.js','utf8');
}}]});
const {output}=await bundle.generate({format:'iife',minify:true});await bundle.close();
write('index.html',read('index.template.html','utf8').replace('__SCRIPT__',()=>output[0].code.replaceAll('</script','<\\/script')));
