import * as T from 'three';

// East, elevation, north, full width. Carry both channels across the shelf
// instead of starting a second vertical sheet in front of the first one.
const channels=[
  [[157,12,173,6],[155,11.5,166,4],[153,11,161,5.9],[152.1,9.3,159,5.6],
   [151.2,4,157.5,5.2],[150.6,-3,156.3,5.6],[150,-7.8,155,6.5],
   [148.6,-9,152,8.7],[145,-9.7,146,8.2],[144,-11.6,144,7.5],
   [142.9,-17,142.3,7],[142,-30,140.8,7.6],[141.6,-47,139.5,10],
   [141.4,-64,138,14],[142,-85,136,20]],
  [[159,11.8,172,2.6],[158,11.4,165,2.4],[157.5,10.86,159.6,2.5],[157.4,8.4,157.6,2.1],
   [157,4,156.3,1.8],[156.8,-4,155.2,2.1],[156.2,-8.7,153.8,3.2],
   [153,-9.5,151,3.8],[150,-10.6,146.2,3.7],[150,-12.4,144.4,3],
   [149.8,-18,143,2.6],[149.3,-29,141,3.1],[149,-43,139,4.7],
   [147,-60,137,8],[148,-74,135,12]],
  [[148,-8.9,155,2],[144,-9.24,150,3.1],[140,-9.77,145,3.3],[139,-11,143,2.6],
   [138,-15,141.7,2.2],[137.2,-22,140.6,1.9],[136,-37,139.1,3.5],
   [135,-49,138,6],[134,-62,137,9]]
];

function bed(points,branch){
  const curve=new T.CatmullRomCurve3(points.map(([x,y,d])=>new T.Vector3(x,y,-d)));
  const rows=(points.length-1)*8,cols=16,geo=new T.PlaneGeometry(1,1,cols,rows);
  const pos=geo.attributes.position,flow=[],last=new T.Vector3();
  let seconds=0;
  for(let j=0;j<=rows;j++){
    const p=curve.getPoint(j/rows),k=Math.min(points.length-2,j>>3);
    const width=T.MathUtils.lerp(points[k][3],points[k+1][3],j/8-k);
    // Locally reset the vertical speed as the upper jet strikes the shelf.
    const drop=k<6&&branch!==2?11-p.y:-10-p.y;
    if(j)seconds+=p.distanceTo(last)/Math.sqrt(25+19.62*Math.max(0,drop));
    last.copy(p);
    for(let i=0;i<=cols;i++){
      const u=i/cols-.5,a=u*width*1.32;
      const fold=(.13*Math.sin(u*22+branch)+.1*Math.sin(u*37+seconds))+.83*u*u;
      pos.setXYZ(j*(cols+1)+i,p.x+.79*a+.61*fold,p.y-.35*fold,p.z+.61*a-.79*fold);
      flow.push(seconds,branch,Math.min(1,j/12),1-T.MathUtils.smoothstep(j/rows,.68,1));
    }
  }
  geo.setAttribute('flow',new T.Float32BufferAttribute(flow,4));
  return geo;
}

export function academyFalls(scene,map){
  // Mipmapped random samples keep subpixel spray from sparkling at the gate.
  const data=new Uint8Array(256*256);
  let seed=721;
  for(let i=0;i<data.length;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    data[i]=seed>>>24;
  }
  const field=new T.DataTexture(data,256,256,T.RedFormat);
  field.wrapS=field.wrapT=T.RepeatWrapping;
  field.magFilter=T.LinearFilter;field.minFilter=T.LinearMipmapLinearFilter;
  field.generateMipmaps=true;field.needsUpdate=true;
  const clock={value:0};
  const water=new T.ShaderMaterial({
    transparent:true,side:T.DoubleSide,forceSinglePass:true,depthWrite:false,
    uniforms:{time:clock,field:{value:field}},
    vertexShader:`
      attribute vec4 flow;
      varying vec4 stream;
      varying vec2 coord;
      void main(){
        stream=flow;
        coord=vec2(uv.x-.5,position.y);
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec4 stream;
      varying vec2 coord;
      uniform float time;
      uniform sampler2D field;
      float grain(float x,float y){return texture2D(field,vec2(x,y)/256.).r-.5;}
      void main(){
        float phase=stream.x-time;
        float y=coord.y,seed=stream.y*39.4;
        float lower=smoothstep(13.,64.,-y);
        float churn=1.-smoothstep(0.,4.3,abs(y+9.25));
        float crest=1.-smoothstep(.2,2.2,abs(y-11.));
        float froth=max(.73*churn,crest);
        float u=coord.x, rough=.085+.21*lower+.08*churn;
        float billow=grain(u*6.+seed,phase*3.3);
        float ripple=grain(u*13.+seed,phase*8.8);
        float x=u+rough*(billow+.48*ripple)+.016*grain(31.*u,phase*17.);
        float braid=grain(x*9.+seed,phase*1.7);
        float wisps=grain(x*36.+seed,phase*4.4);
        float spray=grain(x*77.,phase*13.+seed);
        float eddy=grain(x*25.+seed,phase*23.);
        float bubbles=grain(x*53.+seed+2.*eddy,phase*47.);
        float broken=smoothstep(.05,.36,abs(u))+.7*lower+.5*churn;
        float fringe=abs(x)+.105*braid+.074*wisps+.041*spray;
        float coverage=1.-smoothstep(.19,.42,fringe);
        float lanes=.55+.37*grain(x*12.+seed,3.)+.44*braid+.42*wisps+.29*spray;
        float foam=clamp(lanes+.22*froth+.32*eddy*(.4+broken)+.19*ripple+.33*bubbles*broken,0.,1.);
        float alpha=coverage*clamp(.22+lanes*.8+froth*.12-lower*.31,.05,.97);
        vec3 blue=vec3(.098,.166,.222);
        vec3 white=mix(vec3(.59,.72,.82),vec3(.92,.98,1.),froth);
        vec3 col=mix(blue,white,foam*foam);
        gl_FragColor=vec4(col,clamp(alpha+.37*coverage*broken*(bubbles+eddy),0.,1.)*stream.z*stream.w);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  channels.forEach((points,i)=>{
    const mesh=new T.Mesh(bed(points,i),water);
    mesh.name='AcademyCascade'+i;scene.add(mesh);
  });

  const plumes=[];
  function addSpray(i,phase){
    const base=i>=5;
    const plume=new T.Sprite(new T.SpriteMaterial({map,depthWrite:false,fog:false,
      color:base?0xa9c9dc:0xd7e8eb,rotation:phase}));
    const size=base?19+3*(i-5):8+1.5*i;
    plume.scale.set(size,size*.77,1);
    scene.add(plume);
    plumes.push({plume,base,phase,side:(i%5-2)*.5});
  }
  function update(t){
    clock.value=t;
    for(const {plume,base,phase,side} of plumes){
      const a=phase+t*(base?.43:.82);
      const lift=.5+.5*Math.sin(a),drift=side*(base?10:5.1)+Math.cos(a)*(base?3:1.25);
      plume.position.set((base?141:144)+.76*drift,base?-58+7*lift:-10.4+3.5*lift,
        (base?-134:-147)+.65*drift);
      plume.material.opacity=(base?.48:.42)*(.81+.19*Math.cos(a));
    }
  }
  return {addSpray,update};
}
