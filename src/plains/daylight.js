import * as T from 'three';
import {morningSun} from '../pass/light.js';
import {noise} from '../pass/valley.js';
import {soil} from './land.js';

// One world-space lighting field for the pasture, including the distant
// impostors outside the directional light's high-resolution shadow frustum.
const span=480,west=-240,south=-110;
export function clearing(x,d){
  const bend=noise(x*.031+15,d*.041)*8;
  const light=.59*noise((x+bend)*.023+5.3,d*.051+1.2)
    +.29*noise(x*.045-3.4,(d+bend)*.092)+.12*noise(x*.14,d*.19);
  const bridge=Math.exp(-(((x+6)/17)**2+((d-25)/12)**2));
  const west=Math.exp(-(((x+39)/31)**2+((d-46)/29)**2));
  const breaks=.18*(noise(x*.079+d*.054,d*.174)-.5);
  return T.MathUtils.smoothstep(light+.37*bridge+.26*west+breaks,.29,.64);
}

export function pastureLight(){
  const canvas=document.createElement('canvas'),n=1536;
  canvas.width=canvas.height=n;
  const ctx=canvas.getContext('2d',{alpha:false});
  const grid=document.createElement('canvas'),m=384;
  grid.width=grid.height=m;
  const paint=grid.getContext('2d'),pixels=paint.createImageData(m,m);
  for(let j=0;j<m;j++)for(let i=0;i<m;i++){
    const lum=Math.round(255*clearing(west+(i+.5)*span/m,south+(j+.5)*span/m));
    // Red includes the cloud cover. Green holds only the tree and wall
    // shadows so roots still have contact with the ground under a cloud.
    pixels.data.set([lum,255,255,255],4*(j*m+i));
  }
  paint.putImageData(pixels,0,0);
  ctx.drawImage(grid,0,0,n,n);
  ctx.scale(n/span,n/span);ctx.translate(-west,-south);
  const map=new T.CanvasTexture(canvas);
  map.flipY=false;
  const project=([x,y,d])=>{
    // Refine the ray intersection on the receiving slope.
    let h=y-soil(x,d),u=x,v=d;
    for(let i=0;i<3;i++){
      u=x-morningSun.x*h/morningSun.y;v=d+morningSun.z*h/morningSun.y;
      h=Math.max(0,y-soil(u,v));
    }
    return [u,v];
  };
  function branch(a,b,r){
    ctx.beginPath();ctx.moveTo(...project(a));ctx.lineTo(...project(b));
    ctx.lineWidth=Math.max(.18,2*r);ctx.lineCap='round';ctx.strokeStyle='#000a';ctx.stroke();
  }
  function shade(point,r,strength){
    const [x,d]=project(point);
    const brush=ctx.createRadialGradient(x,d,0,x,d,r);
    brush.addColorStop(0,'rgba(0,0,0,'+strength+')');brush.addColorStop(1,'#0000');
    ctx.fillStyle=brush;ctx.fillRect(x-r,d-r,2*r,2*r);
  }
  return {map,branch,shade};
}

export const pastureShader=`
  uniform sampler2D pasture;
  vec3 fieldLight(vec3 p){
    vec2 uv=(vec2(p.x,-p.z)-vec2(${west}.,${south}.))/${span}.;
    vec2 sky=texture2D(pasture,uv).rg;
    float edge=max(abs(uv.x-.5),abs(uv.y-.5));
    sky=mix(sky,vec2(.64,1.),smoothstep(.43,.5,edge));
    return mix(vec3(.37,.46,.69),vec3(1.055,.935,.92),sky.x)*(.63+.37*sky.y);
  }
`;

// The bridge casts a long shadow in the low sun. Ease out of the finite
// shadow map into the baked valley lighting before hitting its square edge.
export const groundLighting=T.ShaderChunk.lights_fragment_begin.replace(
  'directionalLightShadow.shadowIntensity,',
  `directionalLightShadow.shadowIntensity*
    (1.-smoothstep(.355,.497,max(abs(vDirectionalShadowCoord[i].x-.5),abs(vDirectionalShadowCoord[i].y-.5))))*
    (1.-smoothstep(47.,134.,length(vViewPosition))),`);

// The academy shares these materials with the little bridge. Only the local
// masonry and river stones should receive the pasture's shadow field.
export function localStone(source,pasture,bridge=false){
  const mat=source.clone();
  mat.customProgramCacheKey=()=>(bridge?'brook-':'pasture-')+source.customProgramCacheKey();
  mat.onBeforeCompile=(sh,renderer)=>{
    source.onBeforeCompile(sh,renderer);
    sh.uniforms.pasture=pasture;
    sh.vertexShader='varying vec3 localStonePos;\n'+sh.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      #ifdef USE_INSTANCING
        localStonePos=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
      #else
        localStonePos=(modelMatrix*vec4(transformed,1.)).xyz;
      #endif
    `);
    sh.fragmentShader=pastureShader+'varying vec3 localStonePos;\n'+sh.fragmentShader.replace('#include <opaque_fragment>',`
      outgoingLight*=mix(vec3(1.),fieldLight(localStonePos),.82);
      ${bridge?`
        vec3 face=transformDirectionByInverseViewMatrix(normal,viewMatrix);
        float facing=dot(face,sunDirection);
        float sunlit=smoothstep(-.07,.37,facing);
        float flecks=stain(bed*8.1)*.33+stain(bed*2.65)*.42+stain(bed*27.)*.25;
        float wet=smoothstep(.55,.76,flecks+.19*(1.-smoothstep(.12,1.24,localStonePos.y)));
        outgoingLight*=mix(vec3(.88,.95,1.08),vec3(1.53,1.33,1.19),sunlit);
        outgoingLight+=vec3(.175,.127,.08)*sunlit*max(0.,face.y)*(.26+flecks);
        outgoingLight*=mix(vec3(1.),vec3(.37,.49,.14),wet);
      `:''}
      // The bridge and pale boulders are also visible from the high pass.
      // Give them the same atmospheric falloff as the distant riverbed.
      float rangeToEye=distance(localStonePos,cameraPosition);
      float valleyAir=1.-exp(-.0027*max(0.,rangeToEye-72.));
      outgoingLight=mix(outgoingLight,vec3(.257,.353,.456),valleyAir);
      #include <opaque_fragment>
    `);
  };
  return mat;
}
