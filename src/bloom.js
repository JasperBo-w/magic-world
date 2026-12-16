import * as THREE from 'three';

const tau = 2 * Math.PI;
const clamp = x => Math.min(1, Math.max(0, x));
const emerge = x => 1 - (1 - clamp(x)) ** 3;

// A tapered petal with a raised spine. Keep the facet colours independent.
function crystal() {
  const xyz = [], rgb = [];
  function face(a,b,c,base,edge,tip) {
    xyz.push(...a,...b,...c);
    rgb.push(...base,...edge,...tip);
  }
  const root = [0,0,0], point = [0,1,0];
  const rim = [[-1,.58,0],[0,.42,.6],[1,.58,0],[0,.65,-.5]];
  const shades = [[1.6,.04,.21],[.66,.008,.15],[1,.13,.37],[.86,.02,.25]];
  for (let i=0;i<4;i++) {
    const a=rim[i], b=rim[(i+1)%4], side=shades[i];
    face(root,a,b,[.09,.002,.075],side,[1.5,.32,.48]);
    face(a,b,point,side,[2,.65,.61],[3,2.1,1.55]);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
  const bary=new Float32Array(xyz.length);
  for(let i=0;i<bary.length;i++) bary[i]=Number(i%9===0 || i%9===4 || i%9===8);
  g.setAttribute('bary',new THREE.Float32BufferAttribute(bary,3));
  return g;
}

// Facet edges have a fixed pixel width, even on the distant bud.
function garnet() {
  return new THREE.ShaderMaterial({
    side:THREE.DoubleSide,vertexColors:true,
    uniforms:{pulse:{value:0},clock:{value:0}},
    vertexShader:`
      attribute vec3 bary;
      varying vec3 vBary,vColour,vWorld,vLocal;
      void main(){
        vBary=bary; vLocal=position; vColour=color;
        vec4 pos=modelMatrix*instanceMatrix*vec4(position,1.);
        vWorld=pos.xyz;
        gl_Position=projectionMatrix*viewMatrix*pos;
      }`,
    fragmentShader:`
      uniform float pulse,clock;
      varying vec3 vBary,vColour,vWorld,vLocal;
      void main(){
        vec3 normal=normalize(cross(dFdx(vWorld),dFdy(vWorld)));
        vec3 eye=normalize(cameraPosition-vWorld);
        float fres=pow(1.-abs(dot(normal,eye)),3.);
        vec3 edge=smoothstep(vec3(0.),fwidth(vBary)*1.18,vBary);
        float rim=1.-min(min(edge.x,edge.y),edge.z);
        float y=vLocal.y;
        float vein=pow(.5+.5*sin(21.*y+vLocal.x*5.+normal.x*6.-clock*3.),12.);
        float face=.46+.54*abs(dot(normal,normalize(vec3(-.6,.7,.3))));
        float sweep=pow(max(0.,1.-abs(y-fract(clock*.72+normal.z*.19))*6.),3.);
        vec3 ruby=vec3(.21,.001,.054)+vColour*vec3(.71,.18,.47);
        vec3 col=ruby*face+vec3(.16,.002,.09)*vein;
        col+=vec3(1.,.32,.24)*(sweep*.65+fres*.72+pulse*.85);
        col+=vec3(1.5,.72,.31)*(rim*(.43+.57*y)+smoothstep(.76,1.,y));
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
}

// Each ribbon follows a different arc from the flower. The tail follows
// the head's trajectory, so it stays curved when seen from the side.
function filaments(scene) {
  const geometry=new THREE.PlaneGeometry(1,1,1,48);
  const mat=new THREE.ShaderMaterial({
    uniforms:{time:{value:0}},transparent:true,depthWrite:false,
    side:THREE.DoubleSide,blending:THREE.AdditiveBlending,forceSinglePass:true,
    vertexShader:`
      uniform float time;
      varying vec2 st;
      varying float opacity;
      void main(){
        st=uv;
        float i=float(gl_InstanceID);
        float seed=fract(i*.6180339);
        float t=time-.16*seed;
        float u=max(0.,t-(1.-uv.y)*.49);
        float a=i*2.39996+u*(1.-2.*mod(i,2.))*.62;
        float r=u*(6.+12.*seed);
        float y=2.+u*(12.+15.*fract(i*.371))-13.*u*u;
        if(i<9.){
          a=i*.69813+u*2.4;
          r=1.+12.*u;
          y=1.+u*(5.+mod(i,3.));
        }
        vec3 p=vec3(r*sin(a),y,r*cos(a));
        vec4 mv=modelViewMatrix*vec4(p,1.);
        mv.x+=(uv.x-.5)*(.15+.34*uv.y);
        gl_Position=projectionMatrix*mv;
        opacity=smoothstep(0.,.1,u)*(1.-smoothstep(.7,1.55,t));
      }`,
    fragmentShader:`
      varying vec2 st;
      varying float opacity;
      void main(){
        float x=abs(st.x*2.-1.);
        float streak=pow(1.-x,6.)+.17*(1.-x);
        gl_FragColor=vec4(mix(vec3(1.,.06,.13),vec3(1.,.78,.35),st.y),
          opacity*streak*st.y*2.);
      }`
  });
  const m=new THREE.InstancedMesh(geometry,mat,48);
  m.visible=false;
  m.frustumCulled=false;
  scene?.add(m);
  return m;
}

export function createBloom({scene,world,ruin,fx,say,areaHit,flash,shock}) {
  const trails=filaments(scene);
  const mesh=new THREE.InstancedMesh(crystal(),garnet(),420);
  let dark=0, fov=0, seedStage=0;
  mesh.name='绯晶花葬';
  mesh.visible=false;
  mesh.frustumCulled=false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene?.add(mesh);
  const pen=new THREE.Object3D(), path=Array.from({length:15},()=>new THREE.Vector3());
  const forward=new THREE.Vector3();
  let phase='idle', age=0, charge=0, count=0, hits=0, shake=0, yaw=0;
  function cancel() {
    phase='idle';
    trails.visible=false;
    dark=fov=0;
    mesh.visible=false;
    mesh.count=age=charge=shake=hits=count=0;
  }
  function petal(p,angle,lean,w,h,offset=0,rise=0,spin=0) {
    if(h<=.001) return;
    pen.position.set(p.x+Math.sin(angle)*offset,p.y+rise,p.z+Math.cos(angle)*offset);
    pen.rotation.set(lean,angle,spin,'YXZ');
    pen.scale.set(w,h,w);
    pen.updateMatrix();
    mesh.setMatrixAt(mesh.count++,pen.matrix);
  }
  function aim(feet,dir) {
    yaw=Math.atan2(dir.x,dir.z);
    forward.set(Math.sin(yaw),0,Math.cos(yaw));
    count=7+Math.round(charge*8);
    for(let i=0;i<count;i++){
      const p=path[i].copy(feet).addScaledVector(forward,3.8+i*1.9);
      p.y=Math.max(world.water,world.ground(p.x,p.z));
    }
  }
  function strike(p,last) {
    const r=last?5+charge*6:2.6;
    ruin?.blast(p,r,last?2+charge*2:1);
    areaHit(p,r,last?3+charge*2:.48,forward,'bloom');
    if(last) {
      say('bloomOpen',{p});
      shake=.29;
      Object.assign(shock,{x:p.x,z:p.z,r:r*1.75,power:1.25});
      Object.assign(flash,{x:p.x,y:p.y+4,z:p.z,r:r*2,power:1.22,c:[2.7,.23,.19]});
    } else if(hits%4===0) say('bloomStep',{ring:hits/4});
    for(let i=0;i<(last?96:8);i++){
      const a=tau*Math.random(), v=r*(.3+Math.random());
      fx.spawn({kind:5,x:p.x,y:p.y+.3,z:p.z,vx:Math.sin(a)*v,vz:Math.cos(a)*v,
        vy:2+Math.random()*r,grav:-6,life:last?1.4:.6,size:[.15,.02],colour:[1,.47,.31],alpha:1});
    }
  }
  function update(dt,down,ready,feet,dir) {
    let fired=false;
    if(phase==='idle'){
      if(!down||!ready) return false;
      phase='aim';
      seedStage=0;
    }
    age+=dt;
    shake=Math.max(0,shake-dt*.85);
    mesh.visible=true;
    mesh.count=0;
    if(phase==='aim'){
      charge=clamp(age/1.35);
      if(down && age >= [0,.49,.89,1.18,1.35][seedStage]){
        say('bloomSeed',{stage:seedStage++});
      }
      aim(feet,dir);
      if(!down){
        phase='wave';
        age=0;
        fired=true;
        say('bloomLaunch',{charge});
      }
    }
    const preview=phase==='aim', end=path[count-1], t=age-(count-1)*.065;
    const burst=t-.42;
    if(!preview && burst>2.55){cancel();return false}
    const pulse=preview ? 0 : clamp(1-Math.abs(burst)*4);
    mesh.material.uniforms.pulse.value=pulse;
    mesh.material.uniforms.clock.value=age;
    dark=preview ? .19*charge : (.24+.5*clamp(age/.9))*clamp(1.3-burst);
    fov=preview ? -3*charge : -6*clamp(age/.9)*clamp(1-burst*6)+8*emerge(burst/.11)*clamp(1-burst*1.9);
    for(let i=0;i<count;i++){
      const p=path[i], local=age-i*.065;
      if(!preview && local<0) break;
      if(!preview && hits===i && (i<count-1 || burst>=0)){strike(p,i===count-1);hits++}
      if(i===count-1) break;
      const size=preview ? .29 : emerge(local/.22)*clamp((1.28-local)/.48);
      for(const sign of [-1,1]){
        const a=yaw+sign*Math.PI/2;
        const h=preview ? .8+.2*Math.sin(age*7-i) : size*(1.9+charge*1.7+.6*Math.sin(i*4));
        petal(p,a,.23+.17*Math.cos(i),size*.57,h,1.15+.24*Math.sin(i),preview ? .76 : -.08,sign*.32);
        if(!preview) petal(p,a,.85,size*.33,h*.63,1.3,0,-sign*.32);
      }
    }
    if(preview){
      for(let i=0;i<8;i++) petal(end,i*tau/8+age,.85,.46,2+charge,0,1.45);
    } else if(t>=0){
      if(phase==='wave' && burst<0) say('bloomBud',{});
      phase=burst<0?'bud':'flower';
      const power=.65+.57*charge;
      const scale=power*emerge(t/.24);
      const fall=clamp((burst-1.1)/1.25);
      trails.visible=burst>0 && burst<1.8;
      trails.position.copy(end);
      trails.scale.setScalar(power);
      trails.material.uniforms.time.value=burst;
      for(let layer=0;layer<4;layer++){
        const n=15-layer*3;
        for(let i=0;i<n;i++){
          const delay=layer*.061+.04*Math.sin(i*5);
          const open=emerge((burst-delay)/.47);
          const a=i*tau/n+layer*.37+age*.12+open*.37;
          const lean=.18-.12*emerge(t/.34)+open*(1.29-layer*.35)+fall*.65;
          const width=scale*(1.89-layer*.31);
          const length=scale*(11.3-layer*1.38+.7*Math.sin(i*4.4));
          const shrink=1-emerge((fall-.05*layer)*1.3);
          petal(end,a,lean,width*shrink,length*shrink,
            scale*(1.35-layer*.3)+fall*length,scale*.55+fall*4,.19+fall*3);
        }
      }
      // A crown of fine golden stamens above the heart.
      for(let i=0;i<32;i++){
        const a=i*2.4+age*.6;
        const h=scale*(6+i%7)*emerge(burst/.25)*(1-fall);
        petal(end,a,.12+.55*(i%5)/5,.096*scale,h,.25,1);
      }
      for(let i=0;i<230;i++){
        const a=i*2.4, u=burst-.003*(i%53);
        if(u<=0) continue;
        const d=power*(2+u*(3+i%14));
        const y=power*(2+u*(7+i%18)-8*u*u);
        if(y<0) continue;
        const size=scale*clamp((2.55-burst)*2)*(.36+i%7*.15);
        petal(end,a+u*.4,u*4+i,.15*size,.77*size,d,y,i+u*3);
      }
    }
    mesh.instanceMatrix.needsUpdate=true;
    return fired;
  }
  return {update,cancel,get dark(){return dark},get fov(){return fov},get shake(){return shake},get charge(){return charge},
    get phase(){return phase},
    get debug(){return {phase,age,charge,hits,count,instances:mesh.count,tip:count?path[count-1].toArray():null}}};
}
