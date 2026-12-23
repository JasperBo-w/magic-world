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

 .replace('const pixel=', 'const ground=new T.Vector4();const pixel=')
 .replace('uniforms:{source:', 'uniforms:{ground:{value:ground},source:')
 .replace('uniform vec4 feet;', 'uniform vec4 feet,ground;')
 .replace('-9.*q.x*q.x','-9.*pow(abs(q.x-.5*(feet.x+feet.y)),2.)')
 .replace('exp(-1.4*q.x*q.x)','exp(-.105*q.x*q.x)')
 .replace('.21*ticks+.11*','.28*ticks+.16*')
 .replace('.29*exp(-min(dot(a*a,falloff),dot(b*b,falloff)))',
   '.29*max((1.-.82*ground.z)*exp(-dot(a*a,falloff)),(1.-.82*ground.w)*exp(-dot(b*b,falloff)))')
 .replace('c*=1.-feet.w*shadow',`
 float side=abs(ground.y);
 if(side>.16){
  float travel=q.x/(ground.y*1.23)+ground.x;
  float grid=abs(fract(travel*6.+.5)-.5);
  float ticks=(1.-smoothstep(.009,.026,grid))*(1.-smoothstep(.005,.012,abs(q.y+.026)));
  shadow+=smoothstep(.16,.7,side)*exp(-1.4*q.x*q.x)*(.21*ticks+.11*(1.-smoothstep(.0005,.003,abs(q.y+.012))));
 }
 c*=1.-feet.w*shadow`),rig=read('../rig/viewer.js','utf8');
const shader=rig.slice(rig.indexOf('const vs='),rig.indexOf('const $='))
 .replace('#include <skinning_pars_vertex>','#include <skinning_pars_vertex>\n#include <morphtarget_pars_vertex>')
 .replace('#include <skinbase_vertex>','#include <morphtarget_vertex>\n  #include <skinbase_vertex>');
const code=base.slice(0,base.indexOf('function paint()'))+
  base.slice(base.indexOf('const vs='),base.indexOf('const loader=')).replace('const vs=', 'const solid=')+shader+
  rig.slice(rig.indexOf('canvas.onpointerdown'),rig.indexOf('let last='))+read('viewer.js','utf8');
const pack=await rolldown({input:'viewer.js',plugins:[{name:'lia-carry-control',load(id){if(id.endsWith('viewer.js'))return code}}]});
const {output}=await pack.generate({format:'iife',minify:true});
await pack.close();
const html=read('index.template.html','utf8').replace('__ASSET__',glb.toString('base64'))
 .replace('__SCRIPT__',()=>output[0].code.replaceAll('</script','<\\/script'));
write('index.html',html.replace('__IDLE__',read('../carry-idle/Lia-carry-idle.glb').toString('base64')));
