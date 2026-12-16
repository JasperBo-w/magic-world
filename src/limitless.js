import * as THREE from 'three';

// Local coordinates are in core radii. The three fields use the same clock as
// their spell so capture, cancellation and time stepping stay deterministic.
const vertexShader = /* glsl */ `
  varying vec2 p;
  void main(){
    p = (uv-.5)*9.;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
  }
`;
const fragmentShader = /* glsl */ `
  varying vec2 p;
  uniform float time, power, burst;
  float ridge(float d,float w){return exp(-abs(d)/w);}
  float grain(vec2 q){
    vec3 h=fract(q.xyx*vec3(.1031,.1030,.0973));
    h+=dot(h,h.yzx+33.33);
    return fract((h.x+h.y)*h.z);
  }
  float noise2(vec2 q){
    vec2 i=floor(q), f=fract(q); f=f*f*(3.-2.*f);
    return mix(mix(grain(i),grain(i+vec2(1,0)),f.x),
               mix(grain(i+vec2(0,1)),grain(i+1.),f.x),f.y);
  }
  void main(){
    float r=length(p);
    if(r>4.49)discard;
    vec2 n=p/max(.001,r);
    float t=time;
    float a=atan(p.y,p.x+.00001);
    float f=noise2(n*5.+p*2.+vec2(t*2.,-t*3.))-.5;
    f+=.48*(noise2(n*13.+p*7.-t*4.)-.5);
    float d=r-1.+f*.16;
    float body=1.-smoothstep(-.06,.05,d);
    float edge=ridge(d,.065);
    float glow=ridge(d,.48);
    vec3 rgb;
    float alpha;
    #if FIELD == 0
      // Inward travelling caustics accelerate as they approach the cavity.
      float s=log(1.+r)*14.+t*10.+f*.85;
      float curl=sin(a*5.+s+sin(3.*a-t)*1.1);
      float arc=ridge(1.-curl,.055)*smoothstep(.68,1.2,r)*ridge(d,.95);
      float fold=ridge(d+.29+.08*sin(a*4.+t*5.),.038);
      rgb=vec3(.001,.004,.052)+vec3(.004,.12,1.5)*(glow+body*.10);
      rgb+=vec3(.14,1.5,3.6)*(edge+arc+fold*.58);
      rgb+=vec3(1.4,2.5,3.)*ridge(d,.023);
      alpha=body+.79*glow+arc+edge;
    #elif FIELD == 1
      float fire=ridge(d+.15,.28);
      float jets=pow(max(0.,sin(13.*a+sin(7.*a+t*3.)+.55*f)),12.);
      float beam=ridge(p.y,.027+.055*burst)*ridge(p.x,2.7);
      float pin=ridge(r,.26);
      rgb=vec3(.27,.0001,.002)+vec3(2.4,.003,.009)*(fire+glow+.36*jets);
      rgb+=vec3(5.,.19,.09)*(edge+beam)+vec3(6.,3.,2.)*pin;
      alpha=body+.86*glow+edge+beam+jets*ridge(d,.85);
    #else
      float marble=noise2(p*3.5+vec2(f*1.8*smoothstep(0.,1.,r),t*2.));
      float tear=ridge(marble-.47,.043)*body;
      float flame=ridge(d+.22,.2);
      float fissure=ridge(p.y+.09*sin(p.x*4.+t)*f,.024)*burst;
      rgb=mix(vec3(.012,.001,.085),vec3(.28,.009,1.45),marble);
      rgb+=vec3(.18,.009,1.8)*(glow+flame);
      rgb+=vec3(1.9,1.1,3.2)*(edge+tear*.63+fissure);
      rgb+=vec3(.22,.12,1.)*burst*body;
      alpha=body+glow*.83+edge+fissure;
    #endif
    gl_FragColor=vec4(rgb,clamp(alpha,0.,1.)*power*(1.-smoothstep(3.3,4.48,r)));
  }
`;

export function createField(parent, kind, count=0) {
  const uniforms={time:{value:0},power:{value:0},burst:{value:0}};
  const sheet=new THREE.Mesh(new THREE.PlaneGeometry(9,9),new THREE.ShaderMaterial({
    vertexShader,fragmentShader,defines:{FIELD:kind},uniforms,
    transparent:true,depthWrite:false,toneMapped:false,
  }));
  const root=new THREE.Group();
  root.visible=false;
  parent.add(root);
  root.add(sheet);
  sheet.renderOrder=18;
  const steps=20;
  const geometry=new THREE.BufferGeometry();
  const pos=new THREE.BufferAttribute(new Float32Array(count*(steps+1)*6),3);
  pos.setUsage(THREE.DynamicDrawUsage);
  const indices=[], colours=[];
  for(let i=0;i<count;i++)for(let j=0;j<=steps;j++){
    const k=(i*(steps+1)+j)*2;
    if(j<steps)indices.push(k,k+1,k+2,k+2,k+1,k+3);
    const ink=kind===0?[.01,.28,1.8]:kind===1?[2.3,.002,.01]:[.54,.04,1.8];
    colours.push(...ink,...(i%3===0?[1.9,1.6,2.4]:ink));
  }
  if(count){
    geometry.setAttribute('position',pos);
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(colours,3));
    geometry.setIndex(indices);
  }
  const strokes=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({
    vertexColors:true,side:THREE.DoubleSide,transparent:true,depthWrite:false,toneMapped:false,
  }));
  strokes.material.forceSinglePass=true;
  strokes.frustumCulled=false;
  strokes.renderOrder=19;
  if(count)root.add(strokes);
  return function draw(radius,t,power,burst=0,rotation=null,offset=null){
    root.visible=radius>.0001 && power>.001;
    if(!root.visible)return;
    if(rotation)root.quaternion.copy(rotation);
    if(offset)root.position.copy(offset);
    root.scale.setScalar(radius);
    uniforms.time.value=t;
    uniforms.power.value=Math.min(1,power);
    uniforms.burst.value=burst;
    strokes.material.opacity=Math.min(1,power)*.88;
    // Tapered streamlines, outward pressure spikes or forked violet arcs.
    for(let i=0;i<count;i++){
      const seed=i*2.39996, cycle=(i*.618+t*(.72+.12*(i%6)))%1;
      const base=seed+(kind===0?t*.83:kind===1 ? .12*Math.sin(t*4+i):t*.56);
      const length=1.1+(i%7)*.42+burst*2;
      for(let j=0;j<=steps;j++){
        const u=j/steps, taper=Math.sin(u*Math.PI);
        let r,a,z;
        if(kind===0){
          const q=1-cycle+.46*u;
          r=.75+q*q*2.7;
          a=base+1.68*Math.log(r);
          z=Math.sin(seed+u)*r*.44;
        }else if(kind===1){
          r=.88+length*(.52*cycle+.7*u);
          a=base+.015*Math.sin(u*7+i);
          z=Math.cos(seed*2)*r*.58;
        }else{
          r=.92+u*length*(.68+.29*Math.sin(i+t*7));
          a=base+.25*Math.sin(5*u+i+t*4)+.09*Math.sin(j*13.12+i*54+Math.floor(t*21));
          z=Math.sin(seed+u*3+t)*r*.46;
        }
        const w=(kind===2 ? .052 : .062)*taper*(1-u*.7)*(.24+.76*Math.sin(cycle*Math.PI));
        const x=Math.cos(a), y=Math.sin(a), k=(i*(steps+1)+j)*2;
        pos.setXYZ(k,x*r-y*w,y*r+x*w,z);
        pos.setXYZ(k+1,x*r+y*w,y*r-x*w,z);
      }
    }
    pos.needsUpdate=true;
  };
}
