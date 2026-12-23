import * as T from 'three';

// Unit vector from the pass towards the sun. The sky, shadows, cloud cover
// and scattering all use this world-space direction.
export const morningSun=new T.Vector3(-.786,.427,-1).normalize();

// Keep the entire pass in linear light. Read the depth of the visible surface
// to darken joints, eaves and contact points without a second geometry pass.
export function valleyLight(renderer,scene,camera,{fineEdges=false}={}){
  if(!renderer.extensions.has('EXT_color_buffer_float'))return ()=>renderer.render(scene,camera);
  const reversed=renderer.capabilities.reversedDepthBuffer;
  const gl=renderer.getContext();
  // Floating-point reverse Z keeps the centimetre offsets between the
  // windows and masonry distinguishable even at the far end of the pass.
  const counts=format=>gl.getInternalformatParameter(gl.RENDERBUFFER,format,gl.SAMPLES);
  const depthCounts=counts(reversed?gl.DEPTH_COMPONENT32F:gl.DEPTH_COMPONENT24);
  const samples=Math.max(0,...counts(gl.RGBA16F).filter(n=>n<=4&&depthCounts.includes(n)));
  const target=new T.WebGLRenderTarget(1,1,{
    type:T.HalfFloatType,samples,
    depthTexture:new T.DepthTexture(1,1,reversed?T.FloatType:T.UnsignedIntType)
  });
  const size=new T.Vector2(),output=new T.Vector2(),lens=new T.Vector2();
  const sunlight=new T.Vector3(),vertical=new T.Vector3();
  const finish=new T.ShaderMaterial({
    defines:fineEdges?{FINE_EDGES:1}:{},
    uniforms:{
      colorTex:{value:target.texture},depthTex:{value:target.depthTexture},lens:{value:lens},scale:{value:1},
      planes:{value:new T.Vector2(camera.near,camera.far)},size:{value:size},sunlight:{value:sunlight},vertical:{value:vertical}
    },
    depthTest:false,depthWrite:false,
    vertexShader:`varying vec2 coord;
      void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
      varying vec2 coord;
      uniform vec2 lens,planes,size;
      uniform float scale;
      uniform vec3 sunlight,vertical;
      uniform sampler2D colorTex,depthTex;
      // Phase-aware separable reconstruction on the current frame. The
      // central pair of the four weights is one hardware bilinear lookup.
      // This keeps a narrow railing equally wide as it crosses pixel centres.
      vec4 weights(float f){
        vec4 d=vec4(1.+f,f,1.-f,2.-f);
        vec4 d2=d*d;
        #ifdef FINE_EDGES
          // A positive, continuous cubic footprint for subpixel leaves and
          // window leads. Retain a narrow core at native resolution.
          vec4 w=max(vec4(0.),2.-d);
          vec4 inner=max(vec4(0.),1.-d);
          vec4 cubic=(w*w*w-4.*inner*inner*inner)/6.;
          vec4 core=max(vec4(0.),1.-d);
          return mix(core,cubic,mix(.58,1.,smoothstep(1.,1.35,scale)));
        #else
        vec4 w=1.-.25*d2;
        // Negative lobes can turn the edge of a sunlit spire into a
        // flashing black pixel as it crosses the sample grid.
        w=max(vec4(0.),w*w*(1.-d2/(scale*scale)));
        return w/dot(w,vec4(1.));
        #endif
      }
      vec3 resolveScene(){
        vec2 px=coord*size-.5;
        vec4 x=weights(fract(px.x)),y=weights(fract(px.y));
        vec3 u=(floor(px.x)+.5+vec3(-1.,x.z/(x.y+x.z),2.))/size.x;
        vec3 v=(floor(px.y)+.5+vec3(-1.,y.z/(y.y+y.z),2.))/size.y;
        vec3 wx=vec3(x.x,x.y+x.z,x.w),wy=vec3(y.x,y.y+y.z,y.w);
        vec3 sum=vec3(0.);
        float norm=0.;
        for(int j=0;j<3;j++){
          for(int i=0;i<3;i++){
            vec3 tap=texture2D(colorTex,vec2(u[i],v[j])).rgb;
            float weight=wx[i]*wy[j];
            #ifdef FINE_EDGES
              // A tiny piece of sky or a white petal should not light an
              // entire output pixel as it slips between two dark edges.
              weight/=1.+.46*dot(tap,vec3(.2126,.7152,.0722));
              norm+=weight;
            #endif
            sum+=weight*tap;
          }
        }
        #ifdef FINE_EDGES
          return max(sum/max(norm,.0001),vec3(0.));
        #else
        // Restore local contrast lost in the reduction. Limit the correction
        // in both directions so bright sky cannot draw a halo around a spire.
        vec2 d=vec2(scale)/size;
        vec3 around=.25*(texture2D(colorTex,coord+vec2(d.x,0.)).rgb+
                         texture2D(colorTex,coord-vec2(d.x,0.)).rgb+
                         texture2D(colorTex,coord+vec2(0.,d.y)).rgb+
                         texture2D(colorTex,coord-vec2(0.,d.y)).rgb);
        sum=max(sum,vec3(0.));
        vec3 limit=.11*sum+.003;
        return max(sum+clamp((sum-around)*.23,-limit,limit)*smoothstep(1.,1.35,scale),vec3(0.));
        #endif
      }
      vec3 surface(vec2 uv){
        float z=texelFetch(depthTex,clamp(ivec2(uv*size),ivec2(0),ivec2(size)-1),0).r;
        #ifndef USE_REVERSED_DEPTH_BUFFER
          z=1.-z;
        #endif
        float depth=planes.x*planes.y/(planes.x+z*(planes.y-planes.x));
        return vec3((uv*2.-1.)*lens,-1.)*depth;
      }
      float occlusion(vec3 p){
        if(p.z < -280.)return 0.;
        // Take a symmetric slope on the depth grid. The colour grid can
        // have a different resolution, and a 2x2 derivative may straddle a
        // gap between two railings or blades of grass.
        vec2 dx=vec2(1./size.x,0.),dy=vec2(0.,1./size.y);
        vec3 l=surface(coord-dx),right=surface(coord+dx);
        vec3 b=surface(coord-dy),t=surface(coord+dy);
        float bend=max(abs(l.z+right.z-2.*p.z),abs(b.z+t.z-2.*p.z));
        float edge=1.-smoothstep(.003,.028,bend/(-p.z));
        if(edge<=0.)return 0.;
        vec3 n=normalize(cross(right-l,t-b));
        float radius=clamp(-p.z*.062,.32,11.);
        vec2 scale=radius/(-2.*p.z*lens);
        float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
        vec2 dir=vec2(cos(jitter*1.5),sin(jitter*1.5));
        float sum=0.;
        for(int j=0;j<20;j++){
          float f=(float(j)+.65)/20.;
          vec3 delta=surface(coord+dir*(.04+f*f)*scale)-p;
          float r=max(.0001,length(delta));
          sum+=max(0.,dot(n,delta)/r-.095)*(1.-smoothstep(radius*.28,radius,r));
          dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
        }
        return edge*min(.51,sum*.082)*(1.-smoothstep(120.,280.,-p.z));
      }
      void main(){
        vec3 p=surface(coord);
        #ifdef FINE_EDGES
          vec3 c=resolveScene();
        #else
          vec3 c=scale>1.?resolveScene():texture2D(colorTex,coord).rgb;
        #endif
        c*=1.-occlusion(p);
        // Sunlit mist fans out from the gap above the west ridge. Evaluate
        // the scattering length per visible surface, including the near arch.
        vec3 ray=normalize(p);
        float facing=max(0.,dot(ray,sunlight));
        // World-space angular gaps hold their bearing while the player turns.
        vec3 across=normalize(cross(sunlight,vertical));
        vec3 up=cross(across,sunlight);
        float angle=atan(-dot(ray,up),dot(ray,across)+.00001);
        float depth=length(p);
        float scatter=(1.-exp(-max(0.,depth-3.)*.006))*(1.-smoothstep(430.,1130.,depth));
        float beams=.42+.19*sin(15.*angle+.65*sin(angle*4.)+1.8)+.075*sin(35.*angle+2.3)+.032*sin(73.*angle);
        float veil=pow(facing,10.)*scatter*max(.06,beams);
        c+=vec3(.315,.217,.115)*veil;
        c+=vec3(.13,.092,.05)*pow(facing,54.)*smoothstep(2.,70.,depth);
        vec2 edge=coord*2.-1.;
        c*=1.-.097*dot(edge,edge);
        float l=dot(c,vec3(.2126,.7152,.0722));
        c=mix(vec3(l),c,1.02);
        c*=mix(vec3(.93,.99,1.06),vec3(1.074,1.018,.946),smoothstep(.08,.65,l));
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb=.012+.98*mix(gl_FragColor.rgb,smoothstep(vec3(-.055),vec3(1.085),gl_FragColor.rgb),.49);
      }`
  });
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),finish);
  quad.frustumCulled=false;
  const screen=new T.OrthographicCamera(-1,1,1,-1,0,1);
  renderer.info.autoReset=false;
  const sampling={samples:target.samples,reversed};
  function draw(){
    renderer.getDrawingBufferSize(output);
    const budget=Math.sqrt(4194304/Math.max(1,output.x*output.y));
    const scale=Math.max(1,Math.min(1.4,budget,renderer.capabilities.maxTextureSize/Math.max(output.x,output.y)));
    size.copy(output).multiplyScalar(scale).round();
    if(size.x!==target.width||size.y!==target.height){
      target.setSize(size.x,size.y);
      finish.uniforms.scale.value=scale;
      sampling.internal=size.toArray();
    }
    lens.set(1/camera.projectionMatrix.elements[0],1/camera.projectionMatrix.elements[5]);
    camera.updateMatrixWorld();
    sunlight.copy(morningSun).transformDirection(camera.matrixWorldInverse);
    vertical.set(0,1,0).transformDirection(camera.matrixWorldInverse);
    renderer.info.reset();
    renderer.setRenderTarget(target);renderer.render(scene,camera);
    renderer.setRenderTarget(null);renderer.render(quad,screen);
  }
  draw.sampling=sampling;
  return draw;
}
