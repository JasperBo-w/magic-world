import * as T from 'three';
import {morningSun} from '../pass/light.js';

// The sun does not move in this study. Integrate the cloud layer once into
// a full upper hemisphere, including the reverse view, on the player's GPU.
function volumes(){
  let seed=759;
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const side=256,levels=48,banks=new Uint8Array(side*side*levels);
  let field=banks;
  const spacing=20/side,dy=1.5/levels;
  function lobe(x,y,z,w,h,d){
    const cx=(x+10)/spacing-.5,cy=(y-.8)/dy-.5,cz=(z+10)/spacing-.5;
    const rx=w/spacing,ry=h/dy,rz=d/spacing;
    const lo=(p,r)=>Math.max(0,Math.floor(p-r*1.5));
    for(let k=lo(cz,rz);k<=Math.min(side-1,cz+1.5*rz);k++){
      for(let j=lo(cy,ry);j<=Math.min(levels-1,cy+1.5*ry);j++){
        const q=((k-cz)/rz)**2+((j-cy)/ry)**2;
        if(q>2.25)continue;
        for(let i=lo(cx,rx);i<=Math.min(side-1,cx+1.5*rx);i++){
          const r=Math.sqrt(q+((i-cx)/rx)**2);
          const index=(k*levels+j)*side+i;
          field[index]=Math.max(field[index],Math.min(255,126+270*(1-r)));
        }
      }
    }
  }
  function cloud(angle,distance,width,rise,base=1){
    const s=Math.sin(angle),c=Math.cos(angle);
    const flatten=Math.min(1,width*2.35);
    const puff=(offset,depth,h,w,r)=>lobe(s*depth+c*offset,base+h*flatten,-c*depth+s*offset,w,r*flatten,w*.86);
    if(field===banks)puff(0,distance,.094,width*.92,.083);
    for(let j=0;j<19;j++){
      const u=2*rnd()-1,v=distance+width*(rnd()-.5)*.61;
      const r=(.115+.218*rnd())*width;
      const tall=rise*(.4+.6*rnd())*(1-.64*u*u);
      puff(u*width*.89,v,.071+.38*tall,r,.065+.49*tall);
      for(let k=0;k<5;k++){
        const size=.19+.51*rnd();
        puff(u*width*.89+(rnd()-.5)*r*1.77,v+r*(rnd()-.5)*1.57,
          .105+tall*(.29+.55*rnd()),r*size,(.07+.32*tall)*size);
      }
    }
  }
  // West-facing cauliflower heads catch the low light. Leave blue sky behind
  // the orrery and several openings between the lower cloud banks.
  cloud(-.477,4.13,.674,.425);
  cloud(-.183,5.43,.73,.33);
  cloud(-.593,4.97,.58,.185);
  cloud(-.114,6.43,.46,.19);
  cloud(-.832,5.25,.76,.53);
  cloud(.14,6.6,.81,.34);
  cloud(.856,5.92,.84,.55);
  for(let i=0;i<29;i++){
    const angle=i*2.4;
    if(Math.cos(angle)>.56)continue;
    cloud(angle,2.25+rnd()*4.3,.41+rnd()*.78,.25+rnd()*.71);
  }
  for(let i=0;i<34;i++)cloud(i*2.4,6.6+2.1*rnd(),.57+rnd()*.91,.19+.57*rnd(),.92);
  const noise=new Uint8Array(64**3);
  for(let i=0;i<noise.length;i++)noise[i]=rnd()*256;
  // A finer grid around the observer gives the overhead banks real depth.
  // The sparse groups follow different bearings, leaving broad clear lanes.
  field=new Uint8Array(banks.length);
  const groups=[
    [-.69,5.68,1.36,.68],[-.53,5.24,.81,.33],[-.29,5.92,.47,.17],
    [-.27,3.26,.71,.49],[-.06,3.68,.43,.19],[.13,3.37,.29,.14],
    [.63,6.05,1.12,.43],[.74,5.81,.89,.63],[.93,5.34,.58,.21],
    [.84,2.49,1.08,.69],[1.12,2.23,.46,.37],[1.24,2.62,.32,.22],
    [-1.48,2.18,.94,.57],[-1.75,2.59,.49,.23],[-2.2,4.72,1.16,.57],
    [2.21,5.46,1.32,.63],[2.6,4.97,.67,.22],[2.89,2.02,.83,.42],
    [-2.79,1.83,.48,.31],[-2.51,1.64,.28,.14],[-2.21,.64,.46,.32],
    [-.37,7.78,.71,.185],[-.22,7.35,.25,.1],[.53,6.85,.48,.145],
    [.42,6.49,.23,.09],[.53,4.95,.21,.11],[-.51,4.82,.35,.17],
    [-.23,4.16,.19,.16],[-.43,2.71,.24,.18],[.42,2.14,.22,.16]
  ];
  for(const [a,r,w,h] of groups)cloud(a,r,w,h,.96+rnd()*.13);
  function volume(data,w,h,d,wrap){
    const t=new T.Data3DTexture(data,w,h,d);
    t.format=T.RedFormat;t.minFilter=t.magFilter=T.LinearFilter;
    t.wrapS=t.wrapT=t.wrapR=wrap;t.needsUpdate=true;return t;
  }
  return {shape:volume(banks,side,levels,side,T.ClampToEdgeWrapping),
    overhead:volume(field,side,levels,side,T.ClampToEdgeWrapping),
    noise:volume(noise,64,64,64,T.RepeatWrapping)};
}

const atmosphere=`
  uniform highp sampler3D cloudShape,overhead,erosion;
  uniform vec3 sunDirection;
  varying vec2 st;
  const mat3 turn=mat3(.8,.0,.6,-.36,.8,.48,-.48,-.6,.64);
  float density(vec3 p){
    vec3 uv=(p+vec3(10.,-.8,10.))/vec3(20.,1.5,20.);
    float body=texture(cloudShape,uv).r;
    vec3 top=(p-vec3(0.,1.04,0.))*vec3(3.2,2.15,3.2);
    float small=texture(overhead,top/vec3(20.,1.5,20.)+vec3(.5,.16,.5)).r;
    body=max(body,small);
    if(body<.055)return 0.;
    bool nearCloud=small>body*.5;
    vec3 q=turn*p*(nearCloud?.42:.154);
    float n=texture(erosion,q).r-.5;
    q=q.zxy*2.17;
    n+=.51*(texture(erosion,q).r-.5);
    q=q.zxy*2.113;
    n+=.257*(texture(erosion,q).r-.5);
    n+=.165*(texture(erosion,q.yzx*2.25).r-.5);
    float billow=smoothstep(.49,.82,body+1.03*n)*smoothstep(.93,1.082,p.y+.21*n);
    if(nearCloud){
      // Vary the depth across a single cluster, so small detached tufts
      // transmit sky light instead of becoming uniformly white discs.
      float cover=texture(erosion,turn*p*.116+vec3(.47,.23,.89)).r;
      billow*=smoothstep(.18,.83,cover+.19*body);
    }
    return billow;
  }
  // Broken veils above the cumulus. Sample a continuous direction at every
  // octave so that the poles and the panorama seam use the same neighbours.
  float veil(vec3 d){
    vec3 p=turn*d*.057+vec3(.41,.17,.71);
    vec3 warp=vec3(texture(erosion,p).r,texture(erosion,p.yzx).r,texture(erosion,p.zxy).r);
    vec3 q=turn*(p+.013*(warp-.5))*2.75;
    float n=0.,weight=.43;
    for(int j=0;j<5;j++){
      n+=weight*(texture(erosion,q).r-.5);
      q=turn*q*2.12+vec3(.67,.19,.33);
      weight*=.65;
    }
    return smoothstep(.26,.74,warp.y)*smoothstep(-.02,.28,n)*smoothstep(.12,.4,d.y);
  }
  void main(){
    float a=(st.x-.5)*6.2831853,h=st.y*1.5707963;
    vec3 d=vec3(sin(a)*cos(h),sin(h),-cos(a)*cos(h));
    float mu=clamp(dot(d,sunDirection),0.,1.);
    vec3 clear=mix(vec3(.286,.504,.92),vec3(.05,.137,.415),smoothstep(.052,.413,d.y));
    clear=mix(clear,vec3(.028,.084,.262),smoothstep(.44,.94,d.y));
    clear+=vec3(.26,.162,.105)*pow(mu,12.)+vec3(1.42,.89,.56)*pow(mu,125.);
    clear+=vec3(.16,.182,.21)*veil(d);
    float t=.87/max(.055,d.y),end=min(9.65,2.15/max(.055,d.y));
    // Small wisps have much less depth than the distant cloud banks.
    // Integrate them more finely and stagger the first sample per texel.
    float ds=max(.006,(end-t)/mix(165.,346.,smoothstep(.27,.36,d.y)));
    t+=ds*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    float trans=1.;
    vec3 scatter=vec3(0.);
    for(int i=0;i<347;i++){
      if(t>end||trans<.008)break;
      vec3 p=t*d;
      float rho=density(p);
      if(rho>.001){
        vec3 lightStep=sunDirection*mix(1.,.43,smoothstep(.31,.55,d.y));
        float shadow=.39*density(p+lightStep*.027)+.56*density(p+lightStep*.07)
          +.75*density(p+lightStep*.15)+.9*density(p+lightStep*.31)+.87*density(p+lightStep*.55);
        float sun=exp(-1.81*shadow);
        float up=smoothstep(.975,1.62,p.y);
        vec3 indirect=mix(vec3(.131,.197,.343),vec3(.54,.67,.93),up);
        vec3 direct=vec3(1.59,1.27,1.12)*sun*(.93+2.41*pow(mu,13.));
        float extinction=1.-exp(-rho*ds*27.);
        scatter+=trans*extinction*(indirect+direct);
        trans*=1.-extinction;
      }
      t+=ds;
    }
    vec3 col=scatter+trans*clear;
    col=mix(vec3(.64,.811,1.),col,smoothstep(.045,.215,d.y));
    col+=vec3(.98,.63,.38)*(.21*pow(mu,31.)+1.72*pow(mu,621.));
    // Square-root encoding keeps bright silver linings on RGBA8 devices.
    gl_FragColor=vec4(sqrt(max(col,vec3(0.)))*.5,1.);
  }
`;

export function morningSky(renderer,dome,night){
  const {shape,overhead,noise}=volumes();
  const width=Math.min(5120,renderer.capabilities.maxTextureSize);
  const target=new T.WebGLRenderTarget(width,width/4,{
    depthBuffer:false,wrapS:T.RepeatWrapping,minFilter:T.LinearFilter,magFilter:T.LinearFilter
  });
  const bake=new T.ShaderMaterial({
    uniforms:{cloudShape:{value:shape},overhead:{value:overhead},erosion:{value:noise},sunDirection:{value:morningSun}},
    vertexShader:'varying vec2 st; void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:atmosphere,depthWrite:false,depthTest:false
  });
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),bake);
  quad.frustumCulled=false;
  const previous=renderer.getRenderTarget();
  renderer.setRenderTarget(target);renderer.render(quad,new T.OrthographicCamera(-1,1,1,-1,0,1));
  renderer.setRenderTarget(previous);
  quad.geometry.dispose();bake.dispose();shape.dispose();overhead.dispose();noise.dispose();
  const cloudSky=dome.material.uniforms.cloudSky??={value:null};
  cloudSky.value=target.texture;
  dome.material.uniforms.night=night;
  if(!dome.material.uniforms.dust){
    const data=new Uint8Array(256*256);
    let seed=35869;
    for(let i=0;i<data.length;i++)data[i]=(seed=Math.imul(seed,1664525)+1013904223>>>0)>>>24;
    const map=new T.DataTexture(data,256,256,T.RedFormat);
    map.minFilter=map.magFilter=T.LinearFilter;map.wrapS=map.wrapT=T.RepeatWrapping;map.needsUpdate=true;
    dome.material.uniforms.dust={value:map};
  }
  dome.material.fragmentShader=`
    uniform sampler2D cloudSky,dust;
    uniform float night;
    varying vec3 dir;
    float cloudlets(vec2 p){
      float total=0.,k=.51;
      for(int i=0;i<6;i++){
        total+=k*texture2D(dust,p/256.).r;
        p=mat2(1.65,-1.26,1.26,1.65)*p+vec2(15.6,4.7);k*=.52;
      }
      return total;
    }
    vec3 twilight(vec3 d,vec3 day){
      // Rotate the dust lane in world space. Keep the shape of the morning
      // cloud banks at the horizon as they catch the last light.
      vec2 p=vec2(dot(d,vec3(.53,0.,.848)),d.y);
      float h=max(0.,d.y),haze=exp(-6.7*h);
      vec3 sky=mix(vec3(.003,.006,.029),vec3(.021,.066,.171),exp(-3.4*h));
      sky+=vec3(.57,.154,.082)*haze+vec3(.083,.032,.076)*exp(-3.8*h);
      float fluff=smoothstep(.17,1.16,day.r);
      sky+=fluff*mix(vec3(.175,.063,.04),vec3(.016,.018,.05),smoothstep(.04,.36,h));
      vec2 q=mat2(.82,-.57,.57,.82)*p;
      float warp=cloudlets(q*6.+52.);
      float lat=q.y-.432+.16*(warp-.5);
      float core=exp(-52.*lat*lat),band=exp(-11.*lat*lat);
      float gas=cloudlets(q*vec2(45.,64.)+warp*3.);
      float curls=cloudlets(q*vec2(155.,221.)+4.*gas);
      float dustLane=exp(-1100.*pow(abs(lat+.097*(gas-.52)),2.));
      float clouds=pow(max(.01,gas*.73+curls*.51-.28),2.);
      vec3 arms=mix(vec3(.115,.33,.62),vec3(.43,.209,.56),smoothstep(.29,.7,warp));
      sky+=arms*(.36*band+.88*core)*clouds*(1.-.82*dustLane);
      sky+=vec3(.29,.26,.35)*core*pow(max(0.,curls-.31),2.)*(1.-dustLane);
      return sky;
    }
    void main(){
      vec3 d=normalize(dir);
      vec2 st=vec2(.5+atan(d.x,-d.z)*.15915494,asin(clamp(d.y,0.,1.))*.63661977);
      vec3 sky=texture2D(cloudSky,st).rgb;
      vec3 day=4.*sky*sky;
      if(night>0.){
        float sunset=4.*night*(1.-night);
        day=mix(day,twilight(d,day),night);
        day*=mix(vec3(1.),vec3(1.24,.67,.53),sunset);
      }
      gl_FragColor=vec4(day,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;
  dome.material.needsUpdate=true;
  return target;
}
