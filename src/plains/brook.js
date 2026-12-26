import * as T from 'three';
import {Batch,shade} from '../pass/masonry.js';
import {morningSun} from '../pass/light.js';
import {stream,soil,bedWidth,bridgeX,bridgeD,c,s} from './land.js';
import {pastureShader} from './daylight.js';
import {solveCurrent} from './current.js';

const level=.012,slices=88,columns=3360,block=128;
const {sin,cos,PI}=Math;
function random(seed){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}
function repeat(map){
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.generateMipmaps=true;map.anisotropy=4;
  map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;
  map.needsUpdate=true;return map;
}

// A continuous, periodic height field. The two derivatives travel together
// so the ripples refract the bottom and bend the reflected image consistently.
function ripples(){
  const n=512,rnd=random(368),h=new Float32Array(n*n),data=new Uint8ClampedArray(n*n*4);
  const ease=x=>x*x*(3-2*x);
  for(const [cells,gain] of [[6,1],[13,.61],[25,.37],[49,.18],[91,.079],[173,.03]]){
    const grid=Float32Array.from({length:cells*cells},()=>rnd()-.5);
    for(let y=0;y<n;y++){
      const v=y*cells/n,j=Math.floor(v),a=j*cells,b=(j+1)%cells*cells,t=ease(v-j);
      for(let x=0;x<n;x++){
        const u=x*cells/n,i=Math.floor(u),k=(i+1)%cells,r=ease(u-i);
        h[y*n+x]+=gain*((grid[a+i]*(1-r)+grid[a+k]*r)*(1-t)+(grid[b+i]*(1-r)+grid[b+k]*r)*t);
      }
    }
  }
  const at=(x,y)=>h[(y&(n-1))*n+(x&(n-1))];
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=(y*n+x)*4;
    data[i]=128+1310*(at(x-1,y)-at(x+1,y));
    data[i+1]=128+1310*(at(x,y-1)-at(x,y+1));
    data[i+2]=128+176*at(x,y);
  }
  // Use the remaining channel for clusters of entrained air. Small bubbles
  // merge into froth at a distance, larger ones retain a translucent centre.
  for(let j=0;j<10500;j++){
    const x=rnd()*n,y=rnd()*n,r=1.1+3.5*rnd()**2;
    for(let b=Math.floor(y-r);b<=y+r;b++)for(let a=Math.floor(x-r);a<=x+r;a++){
      const d=((x-a)**2+(y-b)**2)/(r*r);
      if(d>=1)continue;
      const k=4*((b&(n-1))*n+(a&(n-1)))+3;
      data[k]=Math.max(data[k],255*Math.min(1,(1-d)*4,d+.32+1/r));
    }
  }
  return repeat(new T.DataTexture(new Uint8Array(data.buffer),n,n));
}

// Submerged gravel in linear colour, with the bright shoulder and occluded
// side of each stone oriented to the same morning light as the dry banks.
export function shingle(){
  const n=1024,data=new Uint8ClampedArray(n*n*4),rnd=random(17239);
  for(let i=0;i<data.length;i+=4){
    const l=13+24*rnd();
    data.set([l,l*.85,l*.62,255],i);
  }
  for(let i=0;i<28300;i++){
    const x=Math.floor(n*rnd()),y=Math.floor(n*rnd());
    const r=1.2+4*rnd()+14*rnd()**10,a=PI*rnd(),ratio=.43+.56*rnd();
    const C=cos(a),S=sin(a),tone=15+74*rnd()**1.7,warm=rnd(),m=Math.ceil(r*1.32);
    for(let dy=-m;dy<=m;dy++)for(let dx=-m;dx<=m;dx++){
      const u=(C*dx+S*dy)/r,v=(C*dy-S*dx)/(r*ratio);
      const q=u*u+v*v+.22*u*v+.18*v*u*u+.09*u*u*u;
      const k=4*(((y+dy)&(n-1))*n+((x+dx)&(n-1)));
      const light=(dx*morningSun.x+dy*morningSun.z)/r;
      if(q<1){
        const value=tone*(.38+.58*Math.sqrt(1-q)+.74*light)*(.84+.31*rnd());
        data[k]=value*(.74+.58*warm);data[k+1]=value*(.87+.13*warm);data[k+2]=value*(.93-.45*warm);
      }else if(q+.56*light<1.36){
        data[k]*=.56;data[k+1]*=.57;data[k+2]*=.61;
      }
    }
  }
  return repeat(new T.DataTexture(new Uint8Array(data.buffer),n,n));
}

function shoals(scene,stone){
  const rnd=random(5821),batch=new Batch(1.25);
  // Each little gravel bar has one or two crowns in the current. Leave
  // the main channel open, with quieter pools between the riffles.
  for(const [cx,offset,size] of [[-30,1.1,.49],[-22,-1.31,.58],[-17.3,1.28,.46],[-13.45,-.39,.35],
    [-10.7,1.42,.52],[-9.81,.81,.33],[-1.48,-.96,.46],[2.63,1.23,.54],[5.38,-1.43,.39],
    [8.71,.42,.37],[12.24,1.15,.64],[16.85,-1.36,.42],[21.8,.79,.53],[28,-.48,.5]]){
    for(let i=0;i<15;i++){
      const x=cx+(i?rnd()-.5:0)*2.71*size,d=stream(x)+offset+(i?rnd()-.5:0)*2.4*size;
      const w=size*(i?.18+.67*rnd():1),depth=w*(.56+.47*rnd()),a=PI*rnd();
      const bottom=soil(x,d)-.044;
      const top=i?Math.min(.06,bottom+w*(.67+.87*rnd())):Math.max(bottom+.36*w,-.01+.22*rnd());
      const tint=shade(rnd()<.54?0x948879:0x746d61,.55+.48*rnd());
      const profile=Array.from({length:11},()=>.84+.28*rnd());
      let prev;
      for(const [f,r] of [[0,1.45],[.46,1.22],[.78,1.0],[.93,.76],[1,.37],[1.02,0]]){
        const row=profile.map((v,j)=>{
          const u=2*PI*j/profile.length,dx=w*r*v*sin(u),dz=depth*r*v*cos(u);
          return [x+cos(a)*dx-sin(a)*dz+.17*w*f,bottom+f*(top-bottom)+r*w*.17*(v-1),d+sin(a)*dx+cos(a)*dz];
        });
        if(prev)for(let j=0;j<row.length;j++){
          const k=(j+1)%row.length;
          if(r)batch.quad(prev[j],prev[k],row[k],row[j],tint);
          else batch.face([prev[j],prev[k],row[j]],tint);
        }
        prev=row;
      }
    }
  }
  batch.mesh(stone,scene,false).name='Stream cobbles';
}

// Record the actual terrain and stone tops once. A vertical centimetre-scale
// depth map also works under the arch, where screen-space depth sees the deck.
function bedMap(renderer,scene){
  const target=new T.WebGLRenderTarget(3072,1280);
  const view=new T.OrthographicCamera(-48,48,20,-20,.1,12);
  view.position.set(0,6,-25);view.up.set(0,0,-1);view.lookAt(0,0,-25);view.layers.set(2);
  const height=new T.ShaderMaterial({
    uniforms:{rock:{value:0}},
    side:T.DoubleSide,
    vertexShader:`varying float elevation;
      void main(){
        vec4 p=vec4(position,1.);
        #ifdef USE_INSTANCING
          p=instanceMatrix*p;
        #endif
        p=modelMatrix*p;elevation=p.y;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:`varying float elevation;uniform float rock;
      void main(){gl_FragColor=vec4(elevation+.75,rock,0.,1.);}`
  });
  height.onBeforeRender=(_renderer,_scene,_camera,_geo,object)=>{
    height.uniforms.rock.value=object.name==='Plain'?0:1;
    height.uniformsNeedUpdate=true;
  };
  const bake=()=>{
    const previous=renderer.getRenderTarget(),override=scene.overrideMaterial,shadows=renderer.shadowMap.autoUpdate;
    try{
      renderer.shadowMap.autoUpdate=false;
      scene.overrideMaterial=height;renderer.setRenderTarget(target);renderer.render(scene,view);
    }finally{
      scene.overrideMaterial=override;renderer.setRenderTarget(previous);renderer.shadowMap.autoUpdate=shadows;
    }
  };
  bake();renderer.domElement.addEventListener('webglcontextrestored',bake);
  return target;
}

const reflectionLimit=290;
// Render above-water geometry from the mirrored eye. Using a world-space
// clip plane keeps the projection valid with both depth buffer conventions.
function reflections(renderer,scene,camera,time,uniforms,boxes,water,foam){
  const mirror=new T.PerspectiveCamera(),direction=new T.Vector3();
  mirror.layers.set(1);
  const clip=[new T.Plane(new T.Vector3(0,1,0),-level+.013)];
  const target=new T.WebGLRenderTarget(1,1,{
    type:renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType
  });
  uniforms.mirrorMap.value=target.texture;
  const matrix=uniforms.mirrorVP.value,frustum=new T.Frustum(),vp=new T.Matrix4(),last=new T.Matrix4();
  let updated=-1;
  renderer.domElement.addEventListener('webglcontextrestored',()=>{updated=-1});
  return ()=>{
    camera.updateMatrixWorld();
    vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(vp,camera.coordinateSystem,camera.reversedDepth);
    // The full mesh spans 210 m. Restrict its indexed draw to the visible
    // river bends and skip the foam pass entirely beyond its fade distance.
    let first=boxes.length,lastBlock=-1,nearest=Infinity;
    foam.visible=false;
    for(let i=0;i<boxes.length;i++){
      if(!frustum.intersectsBox(boxes[i]))continue;
      first=Math.min(first,i);lastBlock=i;
      nearest=Math.min(nearest,boxes[i].distanceToPoint(camera.position));
      if(nearest<33)foam.visible=true;
    }
    water.visible=lastBlock>=0;
    if(!water.visible)return;
    const stride=block*slices*6;
    water.geometry.setDrawRange(first*stride,Math.min((lastBlock+1)*stride,water.geometry.index.count)-first*stride);
    // On the high bridge each bend is just a few pixels deep. All visible
    // fragments then sample the cached sky, so a glimpse between balusters
    // need not render the entire valley a second time with a clipping plane.
    if(nearest>=reflectionLimit)return;
    const width=Math.min(1024,Math.ceil(renderer.domElement.width*.68)),height=Math.min(1024,Math.ceil(width/camera.aspect));
    if(target.width!==width||target.height!==height){target.setSize(width,height);updated=-1}
    if(updated>=0&&time.value>=updated&&time.value-updated<.067&&last.equals(vp))return;
    const firstFrame=updated<0;
    last.copy(vp);updated=time.value;
    mirror.position.copy(camera.position);mirror.position.y=2*level-camera.position.y;
    camera.getWorldDirection(direction);direction.y*=-1;
    mirror.up.setFromMatrixColumn(camera.matrixWorld,1);mirror.up.y*=-1;
    mirror.lookAt(direction.add(mirror.position));
    mirror.near=camera.near;mirror.far=camera.far;mirror.aspect=camera.aspect;
    mirror.fov=camera.fov;mirror.zoom=camera.zoom*.93;
    mirror.updateProjectionMatrix();mirror.updateMatrixWorld();
    const prev=renderer.getRenderTarget(),planes=renderer.clippingPlanes,auto=renderer.shadowMap.autoUpdate;
    try{
      renderer.clippingPlanes=clip;
      // The mirror may draw before the main camera has allocated the
      // comparison depth texture. Reuse shadows only after this first draw.
      renderer.shadowMap.autoUpdate=firstFrame&&auto;
      renderer.setRenderTarget(target);renderer.render(scene,mirror);
      matrix.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
    }finally{
      renderer.setRenderTarget(prev);renderer.clippingPlanes=planes;renderer.shadowMap.autoUpdate=auto;
    }
  };
}

const streamField=`
    uniform sampler2D current;
    uniform float time;
    const float level=${level};
    vec2 bedUV(vec2 p){return (p*vec2(1.,-1.)-vec2(-48.,5.))/vec2(96.,40.);}
    vec4 field(vec2 p){
      vec4 s=texture2D(current,bedUV(p));
      return vec4((s.rg*255.-128.)/59.,s.b,(s.a*255.-128.)/1680.);
    }
    float waterHeight(vec2 p,vec4 f){
      float a=5.1*p.x+1.83*p.y-5.6*time;
      float b=8.4*p.x-3.67*p.y-9.58*time+sin(p.x*2.8+p.y*4.);
      float swell=.005*sin(a+.86*sin(b*.36))+.003*sin(b);
      float broken=sin(15.6*p.x+6.*p.y-14.*time+1.5*sin(b));
      return level+f.w+(.45+length(f.xy)*.5)*swell+f.z*(.011*broken+.009*sin(b));
    }`;
const surface=pastureShader+streamField+`
    uniform sampler2D mirrorMap,bed,gravel,waves,rockFace,cloudSky;
    uniform mat4 mirrorVP;
    uniform vec3 sun;
    uniform vec4 crossing;
    centroid varying vec3 pos,channel;
    float bottom(vec2 p){
      vec2 uv=bedUV(p);
      float edge=max(abs(uv.x-.5),abs(uv.y-.5));
      return mix(texture2D(bed,uv).r-.75,-.52,smoothstep(.466,.498,edge));
    }
    // Follow Snell's law into the channel. Stop at the first submerged
    // surface, including the shoulders of stones projecting above the water.
    vec3 traceBed(vec3 ray){
      vec2 delta=ray.xz/max(.3,-ray.y);
      float start=0.,end=.72;
      for(int j=1;j<=7;j++){
        float test=float(j)*.103;
        if(pos.y-test<=bottom(pos.xz+delta*test)){end=test;break;}
        start=test;
      }
      for(int j=0;j<5;j++){
        float mid=.5*(start+end);
        if(pos.y-mid>bottom(pos.xz+delta*mid))start=mid;
        else end=mid;
      }
      return vec3(pos.xz+delta*end,end);
    }
    // Backtrace along the curved flow, instead of sliding one flat normal
    // map through a bend. Only the middle of each time window is visible.
    vec2 upstream(vec2 p,vec2 velocity,float age){
      float h=age/3.;
      for(int j=0;j<3;j++){
        vec2 mid=field(p-.5*h*velocity).xy;
        p-=h*mid;
        velocity=field(p).xy;
      }
      return p;
    }
    vec3 advect(vec2 a,vec2 b,float w,vec2 scale){
      vec3 A=texture2D(waves,a*scale).rgb-.5;
      vec3 B=texture2D(waves,b*scale).rgb-.5;
      return mix(A,B,w)*inversesqrt(w*w+(1.-w)*(1.-w));
    }
    void main(){
      vec2 p=pos.xz;
      vec3 eye=normalize(cameraPosition-pos);
      float distanceToEye=length(cameraPosition-pos);
      float depth=max(0.,pos.y-bottom(p));
      vec4 f=field(p);
      float speed=length(f.xy);
      vec2 flow=normalize(f.xy+vec2(1.,-channel.z)*.015),side=vec2(-flow.y,flow.x);
      float contact=1.-smoothstep(.004,.055,depth);
      float wake=f.z;
      float t=time*.91;
      vec2 cycle=floor(vec2(t,t+.5));
      vec2 age=(vec2(t,t+.5)-cycle-.5)/.91;
      float w=smoothstep(0.,1.,abs(age.x)*1.82);
      vec2 a=upstream(p,f.xy,age.x)+mod(cycle.x*vec2(3.17,1.83),23.);
      vec2 b=upstream(p,f.xy,age.y)+mod(cycle.y*vec2(2.41,4.13),19.)+vec2(5.,8.);
      vec3 broad=advect(a,b,w,vec2(.237,.16));
      vec3 fine=advect(a,b,w,vec2(.63,.44));
      vec3 cap=advect(a,b,w,vec2(1.59,1.28));
      // Stationary shoulders rise where water backs up in front of a
      // boulder. Smaller features travel over them and fan out in its lee.
      vec2 lift=vec2(field(p-vec2(.09,0.)).w-field(p+vec2(.09,0.)).w,
                     field(p-vec2(0.,.09)).w-field(p+vec2(0.,.09)).w)/.18;
      float breaker=smoothstep(.042,.22,length(lift)+.13*wake);
      float riffle=.49+.54*speed+1.45*wake;
      vec2 tilt=lift*.73+(broad.xy*.106+fine.xy*.086+cap.xy*.048)*riffle;
      float phase=19.*p.x+5.5*p.y-20.*time+6.*broad.b+1.8*sin(5.*p.y-2.*time);
      float small=35.*p.x-14.*p.y-31.*time+7.*fine.b;
      float crest=sin(phase)+.52*sin(small)*(1.-smoothstep(.65,2.5,fwidth(small)));
      tilt+=flow*crest*(.007+.016*speed+.048*wake)+side*(.034*fine.b+.064*breaker*cap.b);
      tilt*=mix(1.,.47,smoothstep(15.,55.,distanceToEye));
      vec3 n=normalize(vec3(tilt.x,1.,tilt.y));
      float cosine=clamp(dot(eye,n),0.,1.);
      vec3 ray=refract(-eye,n,1./1.333);
      vec3 hit=traceBed(ray);
      vec2 q=hit.xy;
      float path=hit.z/max(.3,-ray.y);
      vec2 grad=vec2(bottom(q+vec2(.04,0.))-bottom(q-vec2(.04,0.)),
                     bottom(q+vec2(0.,.04))-bottom(q-vec2(0.,.04)));
      vec3 rockN=normalize(vec3(-grad.x,.08,-grad.y));
      vec3 stones=texture2D(gravel,q*.243).rgb;
      vec3 sand=texture2D(gravel,q*.671).rgb;
      float grain=texture2D(waves,q*.092).b;
      vec3 seabed=mix(stones,sand,smoothstep(.22,.81,grain)*.72);
      seabed*=mix(vec3(.74,.83,.79),vec3(1.24,1.12,.81),grain);
      // The sides of immersed boulders use the same rock texture above
      // and below the surface. Project it in 3D to avoid vertical smears.
      vec3 face=texture2D(rockFace,(q+vec2(.45,.86)*hit.z)*.92).rgb;
      vec3 sideFace=mix(texture2D(rockFace,vec2(q.y,hit.z)*1.43).rgb,
                        texture2D(rockFace,vec2(q.x,hit.z)*1.43).rgb,
                        smoothstep(.18,.82,abs(rockN.z)));
      float wall=1.-smoothstep(.23,.67,rockN.y);
      face=mix(face,sideFace,wall);
      face=mix(face,vec3(dot(face,vec3(.23,.59,.18))),.65);
      // The height field spans a cliff at the silhouette of an overhang.
      // Sample the rock face there, never stretch a gravel texel down it.
      float boulder=max(wall,texture2D(bed,bedUV(q)).g);
      seabed=mix(seabed,vec3(.016,.016,.017)+face*vec3(.53,.54,.51),boulder);
      float lit=clamp(dot(rockN,sun),0.,1.);
      lit=mix(lit,.17+.16*lit,wall);
      vec2 offset=p-crossing.xy;
      float vault=1.-smoothstep(1.84,2.34,abs(dot(offset,crossing.zw)));
      float shade=1.-.78*vault;
      float bankLight=smoothstep(-.055,.15,.22-bottom(q+sun.xz*.41));
      float obstruction=bottom(q+sun.xz*.32)-(.13+pos.y-hit.z);
      obstruction=max(obstruction,bottom(q+sun.xz*.64)-(.26+pos.y-hit.z));
      float shelter=1.-.56*smoothstep(-.04,.18,obstruction);
      vec3 light=fieldLight(pos)*shade*(.49+.51*bankLight);
      // Focussed sunlight travels over the gravel, separate from glints
      // on the air/water interface.
      vec2 caustic=advect(a+(q-p),b+(q-p),w,vec2(.303)).rg;
      vec2 causticB=texture2D(waves,q*.37+.096*caustic).rg-.5;
      float focus=pow(max(0.,1.-length(caustic+causticB)*2.21),3.)*(1.-wall);
      seabed*=light*shelter*(.47+1.18*lit)*(1.+1.28*focus*smoothstep(.01,.21,hit.z));
      vec3 trans=exp(-path*vec3(1.85,1.25,1.06));
      vec3 body=seabed*trans+vec3(.027,.073,.072)*light*(1.-trans);
      vec4 uv=mirrorVP*vec4(p.x,level,p.y,1.);
      vec3 waveView=(viewMatrix*vec4(tilt.x,0.,tilt.y,0.)).xyz;
      vec2 distortion=vec2(-waveView.x*.22,waveView.z*.48)*smoothstep(.004,.125,depth);
      vec3 reflected=vec3(0.);
      float distant=smoothstep(225.,${reflectionLimit}.,distanceToEye);
      if(distant<1.)reflected=texture2D(mirrorMap,clamp(.5+.5*uv.xy/uv.w+distortion,.002,.998)).rgb;
      if(distant>0.){
        vec3 d=reflect(-eye,n);
        vec2 st=vec2(.5+atan(d.x,-d.z)*.15915494,asin(clamp(d.y,0.,1.))*.63661977);
        vec3 sky=texture2D(cloudSky,st).rgb;
        reflected=mix(reflected,mix(vec3(.133,.194,.225),4.*sky*sky,.59),distant);
      }
      // Keep the bank and arch legible, with a soft shoulder for bright
      // clouds. Reserve the sharp sun highlights for individual facets.
      float luminance=dot(reflected,vec3(.2126,.7152,.0722));
      reflected=mix(reflected,vec3(luminance),.27)/(1.+.68*max(0.,luminance-.11));
      float fresnel=.0204+.9796*pow(1.-cosine,5.);
      vec3 colour=mix(body,reflected,fresnel);
      vec3 halfway=normalize(eye+sun);
      float glint=pow(clamp(dot(n,halfway),0.,1.),3900.);
      colour+=vec3(4.9,4.2,3.4)*glint*light*light*mix(.18,1.,bankLight);
      vec3 swirl=advect(a,b,w,vec2(2.83,4.6));
      float lace=smoothstep(.16,.46,.41*fine.b+.55*cap.b+.67*swirl.b+.29*swirl.g);
      float rim=texture2D(bed,bedUV(p+flow*.065)).g;
      // A rippled wake can stay clear. Entrained air appears only at the
      // steeper, turbulent crests, leaving gaps even along the waterline.
      float breaking=smoothstep(.29,.82,wake)*breaker;
      float crestAir=smoothstep(.05,1.22,crest+.73*cap.r);
      float foam=breaking*(.15*lace+.064*crestAir*(.24+.76*lace));
      foam+=contact*rim*smoothstep(.23,.78,speed)*.08*lace;
      colour=mix(colour,vec3(.63,.76,.74)*(.25+.75*light),foam);
      // In the last few centimetres, let the real bank and wet rock
      // surfaces meet the refracted image without a hard colour seam.
      float coverage=mix(.1+.48*fresnel,1.,smoothstep(.0,.068,depth));
      gl_FragColor=vec4(colour,coverage);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;

// These small, irregular rafts keep moving for several metres after they
// leave the patch of white water that produced them. Their ends follow the
// same path at slightly different times, stretching around the rock.
function foamRafts(scene,uniforms,paths,seeds){
  const geo=new T.InstancedBufferGeometry();
  const strip=new T.PlaneGeometry(2,2,5,2);
  geo.setIndex(strip.index);
  geo.setAttribute('position',strip.attributes.position);
  geo.setAttribute('seed',new T.InstancedBufferAttribute(seeds,4));
  geo.instanceCount=seeds.length/4;
  const mat=new T.ShaderMaterial({
    uniforms:{...uniforms,paths:{value:paths}},
    transparent:true,side:T.DoubleSide,depthWrite:false,forceSinglePass:true,
    vertexShader:streamField+`
      uniform sampler2D paths;
      attribute vec4 seed;
      varying vec3 point;
      varying vec2 st,pattern;
      varying float coverage;
      void main(){
        float age=fract(time/seed.y+seed.x);
        float at=clamp(age*seed.z+position.x*(.48+seed.w*1.32),0.,seed.z-.0001);
        ivec2 k=ivec2(int(at),gl_InstanceID);
        vec4 track=mix(texelFetch(paths,k,0),texelFetch(paths,k+ivec2(1,0),0),fract(at));
        vec2 side=normalize(vec2(-track.w,track.z));
        float width=(.012+.032*seed.w)*(.86+.26*age);
        vec2 p=track.xy+side*width*(position.y+.29*sin(2.7*position.x+seed.x*37.+time*2.2));
        vec4 f=field(p);
        point=vec3(p.x,waterHeight(p,f)+.005,p.y);
        st=position.xy;
        pattern=st*vec2(.39,.11)+vec2(11.3,24.1)*seed.x+vec2(.092,-.11)*age;
        coverage=smoothstep(0.,.09,age)*(1.-smoothstep(.18,.71,age))*(.22+.17*seed.w);
        coverage*=1.-smoothstep(14.,33.,distance(cameraPosition,point));
        gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
      }`,
    fragmentShader:pastureShader+`
      uniform sampler2D waves;
      uniform vec4 crossing;
      varying vec3 point;
      varying vec2 st,pattern;
      varying float coverage;
      void main(){
        vec4 patchSample=texture2D(waves,pattern);
        vec3 form=patchSample.rgb-.5;
        vec3 detail=texture2D(waves,pattern*2.6).rgb-.5;
        float air=form.b+.71*detail.b+.38*detail.g+.16*form.r;
        float froth=smoothstep(-.09,.29,air+.087-.26*dot(st,st))*(.13+.87*patchSample.a);
        float shade=smoothstep(1.8,2.35,abs(dot(point.xz-crossing.xy,crossing.zw)));
        vec3 light=fieldLight(point)*(.18+.82*shade);
        gl_FragColor=vec4(vec3(.73,.86,.87)*(.18+.82*light),coverage*froth*(1.-smoothstep(.58,1.,dot(st,st))));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.Mesh(geo,mat);mesh.name='Stream foam';mesh.renderOrder=1;
  mesh.frustumCulled=false;scene.add(mesh);
  return mesh;
}

export function brook(renderer,scene,camera,time,pasture,stone,streamGravel,cloudSky){
  shoals(scene,stone);
  const bedObjects=new Set(['Plain','Bank stones','Mossy stones','Stream cobbles']);
  // Fine grass is represented by the grass banks in the reflection.
  const skip=new Set(['Undergrass','Wild oats','Seed heads','Daisies','Lupines',
    'Mill wheat','Mill Seed heads','Mill Daisies','Mill Lupines','Stacked straw',
    'Road Seed heads','Road Daisies','Road Lupines']);
  scene.traverse(o=>{
    if(bedObjects.has(o.name))o.layers.enable(2);
    if(!skip.has(o.name))o.layers.enable(1);
  });
  const pos=new Float32Array((columns+1)*(slices+1)*3),banks=new Float32Array(pos.length);
  const idx=new Uint32Array(columns*slices*6),boxes=[];
  let index=0;
  for(let i=0;i<=columns;i++){
    const x=i*.0625-105,d=stream(x),slope=(stream(x+.125)-stream(x-.125))/.25;
    const width=bedWidth(x);
    if(i%block===0&&i<columns)boxes.push(new T.Box3());
    for(let j=0;j<=slices;j++){
      const offset=(j/slices-.5)*8.9,k=i*(slices+1)+j;
      pos[3*k]=x;pos[3*k+1]=level;pos[3*k+2]=-d+offset;
      banks[3*k]=offset;banks[3*k+1]=width;banks[3*k+2]=slope;
      if(i&&j){
        idx[index++]=k-slices-2;idx[index++]=k-slices-1;idx[index++]=k-1;
        idx[index++]=k-1;idx[index++]=k-slices-1;idx[index++]=k;
      }
      if(j===0||j===slices){
        const v=new T.Vector3(x,level,-d+offset);
        boxes.at(-1).expandByPoint(v);
        if(i&&i%block===0)boxes.at(-2).expandByPoint(v);
      }
    }
  }
  for(const box of boxes)box.expandByScalar(.11);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(pos,3));geo.setIndex(new T.BufferAttribute(idx,1));
  geo.setAttribute('bankProfile',new T.BufferAttribute(banks,3));
  const bed=bedMap(renderer,scene);
  const {current,paths,seeds}=solveCurrent(renderer,bed,level);
  const uniforms={time,pasture,cloudSky,sun:{value:morningSun},crossing:{value:new T.Vector4(bridgeX,-bridgeD,c,s)},
    mirrorMap:{value:null},mirrorVP:{value:new T.Matrix4()},bed:{value:bed.texture},
    current:{value:current},
    gravel:{value:streamGravel},waves:{value:ripples()},rockFace:{value:stone.map}};
  const mat=new T.ShaderMaterial({side:T.DoubleSide,transparent:true,forceSinglePass:true,depthWrite:true,uniforms,
    vertexShader:streamField+`attribute vec3 bankProfile;
      centroid varying vec3 pos,channel;
      void main(){
        pos=position;channel=bankProfile;
        pos.y=waterHeight(pos.xz,field(pos.xz));
        gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
      }`,fragmentShader:surface});
  const mesh=new T.Mesh(geo,mat);mesh.name='Brook';scene.add(mesh);
  const foam=foamRafts(scene,uniforms,paths,seeds);
  return reflections(renderer,scene,camera,time,uniforms,boxes,mesh,foam);
}
