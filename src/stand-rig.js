import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// Local -Z faces the target. The +Z plates are what the player sees at rest.
export function sculptStand(rig, add, gold, rim, shadow, ink, fire) {
  const group = (p,x,y,z) => {
    const g = new THREE.Group();
    p.add(g); g.position.set(x,y,z);
    return g;
  };
  const muscle = (p,m,x,y,z,w,h,d,tilt=0) => {
    const a = add(new THREE.SphereGeometry(1,14,10),m,p,x,y,z,w,h,d);
    a.rotation.z = tilt;
    return a;
  };
  const plate = (p,m,x,y,z,w,h,d,tilt=0) => {
    const a = add(new RoundedBoxGeometry(w,h,d,1,Math.min(w,h,d)*.29),m,p,x,y,z);
    a.rotation.z = tilt;
    return a;
  };
  // Sections run from bottom to top, with independently swept front/back edges.
  function shell(p,m,rows,n=12) {
    const xyz=[], faces=[];
    rows.forEach(([y,w,d,z=0],j)=>{
      for(let i=0;i<n;i++){
        const a=i*2*Math.PI/n;
        xyz.push(w*Math.sin(a),y,z+d*Math.cos(a));
        const k=j*n+i,l=j*n+(i+1)%n;
        if(j) faces.push(k-n,l-n,k,k,l-n,l);
      }
    });
    const k=(rows.length-1)*n;
    for(let i=1;i<n-1;i++) faces.push(0,i+1,i,k,k+i,k+i+1);
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
    geo.setIndex(faces); geo.computeVertexNormals();
    // Keep the outline expansion centered on the actual plate.
    geo.computeBoundingBox();
    const c=geo.boundingBox.getCenter(new THREE.Vector3());
    geo.translate(-c.x,-c.y,-c.z);
    return add(geo,m,p,c.x,c.y,c.z);
  }
  shell(rig,ink,[[1,.23,.18],[1.22,.32,.23],[1.49,.25,.18],[2.23,.52,.29],[2.42,.42,.23],[2.61,.17,.15]]);
  shell(rig,gold,[[1.13,.34,.25],[1.23,.37,.26],[1.29,.31,.23]]);
  const head=group(rig,0,2.81,-.045);
  shell(head,shadow,[[-.29,.095,.12,-.07],[-.17,.19,.21,-.04],[.09,.243,.23],[.21,.16,.16]]);
  shell(head,gold,[[0,.257,.265],[.14,.275,.28,.02],[.26,.21,.24,.07],[.33,.115,.18,.13],[.37,.025,.08,.21]]);
  shell(head,rim,[[.01,.024,.27],[.18,.04,.3,.04],[.37,.035,.17,.22],[.43,.008,.025,.4]],6);
  plate(head,ink,0,-.052,-.238,.395,.094,.05);
  plate(head,gold,0,-.125,-.266,.062,.12,.045);
  plate(head,ink,0,-.207,-.227,.136,.018,.025);
  for(const s of [-1,1]){
    plate(head,rim,s*.12,.005,-.251,.22,.052,.054,s*.29);
    plate(head,fire,s*.1,-.054,-.269,.128,.026,.014,s*.23);
    plate(head,gold,s*.186,-.133,-.163,.072,.208,.14,-s*.44);
    muscle(head,ink,s*.239,-.02,0,.045,.104,.103);
    muscle(head,rim,s*.26,-.02,0,.035,.076,.077);
    plate(head,gold,s*.145,-.075,.185,.14,.245,.09,s*.31);
    muscle(rig,gold,s*.235,2.235,-.205,.29,.207,.174,s*.13);
    muscle(rig,rim,s*.23,2.426,-.127,.27,.071,.145,s*-.17);
    muscle(rig,gold,s*.245,2.204,.173,.248,.334,.146,-s*.48);
    muscle(rig,rim,s*.215,2.412,.145,.29,.098,.145,-s*.36);
    for(let j=0;j<3;j++){
      muscle(rig,shadow,s*.123,1.91-j*.183,-.206,.136,.112,.092,s*.15);
      plate(rig,gold,s*(.222+j*.038),1.49+j*.158,.095,.125,.175,.24,-s*.45);
    }
    // Swept vanes converge on a recessed spine.
    for(let j=0;j<3;j++)
      plate(rig,j===0?rim:gold,s*(.206-j*.023),2.245-j*.143,.297-j*.032,.4-j*.048,.101,.059,s*.54);
    plate(rig,rim,s*.112,1.22,.235,.241,.061,.06,s*.3);
  }
  for(let j=0;j<5;j++) plate(rig,shadow,0,1.395+j*.145,.211,.135,.096,.076);
  for(const [m,r,z] of [[ink,.205,.32],[rim,.16,.355],[shadow,.127,.38],[fire,.074,.408]])
    add(new THREE.OctahedronGeometry(r),m,rig,0,2.24,z,.77,1.38,.29);

  function arm(s){
    const pivot=group(rig,s*.544,2.335,0);
    muscle(pivot,gold,0,-.033,0,.253,.262,.269);
    muscle(pivot,rim,s*.04,.084,0,.213,.136,.228);
    muscle(pivot,shadow,0,-.398,0,.169,.332,.167);
    muscle(pivot,gold,s*.041,-.389,.076,.145,.266,.12,s*.1);
    muscle(pivot,ink,0,-.68,0,.139,.153,.137);
    const elbow=group(pivot,0,-.68,0);
    shell(elbow,gold,[[-.519,.127,.123],[-.42,.143,.145],[-.158,.202,.196],[-.06,.16,.16]]);
    shell(elbow,rim,[[-.185,.207,.202],[-.128,.208,.199]]);
    shell(elbow,ink,[[-.551,.148,.146],[-.468,.153,.15]]);
    const fist=group(elbow,0,-.667,0);
    plate(fist,shadow,0,0,0,.295,.253,.239);
    for(let i=0;i<4;i++){
      const x=s*(i-1.5)*.078;
      plate(fist,rim,x,-.082+i*.009,.051,.076,.167,.157);
      plate(fist,gold,x,-.111+i*.009,-.044,.075,.108,.117);
    }
    plate(fist,gold,-s*.122,-.014,-.105,.116,.215,.102,s*.63);
    return {pivot,elbow,fist,side:s};
  }
  const legs=[-1,1].map(s=>{
    const hip=group(rig,s*.181,1.09,0);
    hip.rotation.z=s*.17;
    muscle(hip,shadow,0,-.27,0,.183,.361,.19);
    muscle(hip,gold,s*.048,-.28,-.058,.155,.324,.17);
    const knee=group(hip,0,-.616,0);
    knee.rotation.x=s>0?-.65:-1.06;
    muscle(knee,ink,0,0,0,.157,.148,.153);
    plate(knee,rim,0,0,-.139,.203,.211,.087,.785);
    shell(knee,gold,[[-.57,.11,.126],[-.407,.125,.13],[-.174,.173,.19,.02],[-.076,.144,.136]]);
    plate(knee,shadow,0,-.579,-.065,.247,.185,.402);
    plate(knee,gold,0,-.585,-.216,.251,.154,.18);
    return hip;
  });
  return {head,legs,armL:arm(-1),armR:arm(1)};
}

// Difference blending creates a moving negative exposure without sampling the framebuffer.
export function stopWave(root) {
  const uniforms = { wave:{value:0}, hit:{value:0}, aspect:{value:1}, held:{value:0} };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({
    uniforms, transparent:true, depthWrite:false, depthTest:false, toneMapped:false,
    blending:THREE.CustomBlending, blendSrc:THREE.OneMinusDstColorFactor,
    blendDst:THREE.OneMinusSrcColorFactor, blendSrcAlpha:THREE.ZeroFactor, blendDstAlpha:THREE.OneFactor,
    vertexShader:`varying vec2 v; void main(){ v=position.xy; gl_Position=vec4(v,0.,1.); }`,
    fragmentShader:`varying vec2 v; uniform float wave,hit,aspect,held;
      void main(){
        vec2 p=v*vec2(aspect,1.);
        float d=length(p), r=d/length(vec2(aspect,1.));
        float a=floor(atan(p.y,p.x+0.00001)*55.);
        float seed=fract(sin(a*51.37)*4375.);
        float edge=abs(r-wave);
        float rim=1.-smoothstep(.001,.014,edge);
        float arc=1.-smoothstep(.012,.108,edge);
        float rays=smoothstep(.26+seed*.65,1.32,d)*step(.71,seed);
        vec3 c=vec3(.54,.74,.97)*(arc*.68+held*.086*smoothstep(.1,1.,r));
        c+=vec3(1.,.84,.41)*(rim*.73+rays*(arc+.95*hit));
        gl_FragColor=vec4(min(c,vec3(1.)),1.);
      }`
  }));
  mesh.frustumCulled=false;
  mesh.renderOrder=5000;
  root.add(mesh);
  return (wave,hit,aspect,held)=>{
    uniforms.wave.value=wave;
    uniforms.hit.value=hit;
    uniforms.aspect.value=aspect;
    uniforms.held.value=held;
  };
}


// Two banks of tapered, upward travelling energy strands, behind the shoulders.
export function standAura(root) {
  const uniforms = {time:{value:0}, power:{value:0}};
  const mat = new THREE.ShaderMaterial({
    uniforms, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
    vertexShader:`varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader:`varying vec2 v; uniform float time,power;
      void main(){
        float h=v.y, x=2.*v.x-1.;
        float a=h*19.-time*5.+sign(x)*2.;
        float flow=sin(a)*.048+sin(a*2.7)*.016;
        float d=abs(x)-(.29+.31*sin(h*3.14)+flow);
        float heat=exp(-abs(d)*7.);
        float tongue=sin(48.*x+2.7*sin(a*.45)+flow*17.);
        float mask=smoothstep(.0,.24,h)*(1.-smoothstep(.64,1.,h+.08*tongue));
        float intensity=heat*(.42+.47*smoothstep(.39,.97,tongue))+.7*exp(-abs(d)*106.);
        gl_FragColor=vec4(1.,.51+.29*heat,.084,power*intensity*mask);
      }`
  });
  const aura=new THREE.Mesh(new THREE.PlaneGeometry(2.97,3.98),mat);
  aura.position.set(0,2.13,-.48);
  root.add(aura);
  return (time,power)=>{ uniforms.time.value=time; uniforms.power.value=power; };
}
