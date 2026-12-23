import {readFileSync as read,writeFileSync as write,existsSync} from 'node:fs';
import {rolldown} from 'rolldown';
process.chdir(import.meta.dirname);
const glb=read('../carry-transition/Lia-carry-transition.glb');
const base=read('../full/viewer.js','utf8').replace('if(kind==7.){',`
 if(kind==8.){
  float grain=fract(sin(dot(floor(P.xy*2300.),vec2(47.712,13.171)))*46379.203);
  c*=mix(vec3(.63,.59,.58),vec3(1.09,1.09,1.07),smoothstep(-.35,.65,k))*(.935+.12*grain);
  c+=vec3(.036,.072,.08)*rim;
 }else if(kind==7.){`)

 .replace('const pixel=', 'const ground=new T.Vector4(),course=new T.Vector4();const pixel=')
 .replace('uniforms:{source:', 'uniforms:{ground:{value:ground},course:{value:course},source:')
 .replace('uniform vec4 feet;', 'uniform vec4 feet,ground,course;')
 .replace(/vec2 a=vec2\(q.x-feet.x[\s\S]*?c\*=1\.-feet.w\*shadow/,`
 vec2 a=q-vec2(feet.x,ground.x),b=q-vec2(feet.y,ground.y);
 vec2 falloff=vec2(65.,1350.);
 float shadow=.155*exp(-8.*q.x*q.x-145.*q.y*q.y)+.32*max((1.-.82*ground.z)*exp(-dot(a*a,falloff)),(1.-.82*ground.w)*exp(-dot(b*b,falloff)));
 vec2 groundPos=vec2(q.x,-q.y/(abs(course.w)<.04?.04:course.w));
 vec2 world=mat2(cos(course.z),sin(course.z),-sin(course.z),cos(course.z))*groundPos+course.xy;
 vec2 grid=abs(fract(world*2.+.5)-.5);
 vec2 aa=max(fwidth(world*2.),vec2(.002));
 vec2 lines=1.-smoothstep(vec2(.0),aa*1.15,grid);
 float fade=smoothstep(.042,.13,abs(course.w))*exp(-.72*dot(groundPos,groundPos));
 shadow+=fade*(.075*max(lines.x,lines.y)+.18*(1.-smoothstep(.009,.024,length(grid))));
 c*=1.-feet.w*shadow`),rig=read('../rig/viewer.js','utf8');
const shader=rig.slice(rig.indexOf('const vs='),rig.indexOf('const $='))
 .replace('#include <skinning_pars_vertex>','#include <skinning_pars_vertex>\n#include <morphtarget_pars_vertex>')
 .replace('#include <skinbase_vertex>','#include <morphtarget_vertex>\n  #include <skinbase_vertex>');
const code=base.slice(0,base.indexOf('function paint()'))+
  base.slice(base.indexOf('const vs='),base.indexOf('const loader=')).replace('const vs=', 'const solid=')+shader+
  rig.slice(rig.indexOf('canvas.onpointerdown'),rig.indexOf('let last='))+read('steer.js','utf8')+read('viewer.js','utf8')+read('probe.js','utf8').replace('__TIPS__',JSON.stringify(Object.values(JSON.parse(read('../carry-transition/geometry.json')).tips)));
const pack=await rolldown({input:'viewer.js',plugins:[{name:'lia-carry-turn',load(id){if(id.endsWith('viewer.js'))return code}}]});
const {output}=await pack.generate({format:'iife',minify:true});
await pack.close();
const html=read('index.template.html','utf8').replace('__ASSET__',glb.toString('base64'))
 .replace('__SCRIPT__',()=>output[0].code.replaceAll('</script','<\\/script'));
write('index.html',html.replace('__IDLE__',read('../carry-idle/Lia-carry-idle.glb').toString('base64')));




