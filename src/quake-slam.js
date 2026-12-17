import * as THREE from 'three';
import { spokes, seamAngle } from './slam-seams.js';

export function createSlam(scene,world,staff,handAt,isThird){
  const shell=new THREE.Mesh(new THREE.SphereGeometry(1,48,32),new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    uniforms:{time:{value:0}},
    vertexShader:`
      varying vec3 n,eye;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        n=normalMatrix*normal;
        eye=-p.xyz;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec3 n,eye;
      uniform float time;
      void main(){
        vec3 v=normalize(n);
        float f=1.-max(0.,dot(v,normalize(eye)));
        float wave=sin(v.x*14.+time*9.)*sin(v.y*19.-time*12.);
        float rim=pow(f,2.)*1.7;
        float filament=1.-smoothstep(.006,.033,abs(f-.52-.06*wave));
        float shimmer=pow(max(0.,dot(v,normalize(vec3(-.5,.6,.62)))),64.);
        gl_FragColor=vec4(vec3(.62,.91,1.)*(.10+rim)+vec3(.86,.98,1.)*(filament*.65+shimmer),1.);
      }`
  }));
  shell.renderOrder=70;
  const front=192, steps=64;
  // One dynamic mesh for the pressure front and the radial fractures.
  const count=(front+1+spokes*(steps+1))*3;
  const geo=new THREE.BufferGeometry(), indices=[];
  const pos=new THREE.BufferAttribute(new Float32Array(count*3),3).setUsage(THREE.DynamicDrawUsage);
  const col=new THREE.BufferAttribute(new Float32Array(count*3),3).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position',pos);geo.setAttribute('color',col);
  let base=0;
  for(let strip=0;strip<=spokes;strip++){
    const n=strip?steps:front;
    for(let i=0;i<n;i++)for(let j=0;j<2;j++){
      const k=base+i*3+j;
      indices.push(k,k+1,k+3,k+3,k+1,k+4);
    }
    base+=3*(n+1);
  }
  geo.setIndex(indices);
  const wave=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({
    vertexColors:true,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide
  }));
  wave.frustumCulled=false;
  wave.visible=false;
  scene.add(wave);
  const chips=new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1),new THREE.MeshBasicMaterial(),120);
  const chip=new THREE.Object3D();
  chips.frustumCulled=false;
  chips.visible=false;
  chips.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(chips);
  const shades=[0x604139,0x825644,0x99745c,0x443436];
  for(let i=0;i<chips.count;i++) chips.setColorAt(i,new THREE.Color(shades[i%4]));
  function debris(origin,radius,t){
    chips.visible=true;
    let count=0;
    for(let i=0;i<120;i++){
      const f=.085+.77*((i*37)%120)/120;
      const time=t-f*.68, speed=5+4*(i%7)/6;
      const h=time*(speed-10*time);
      if(time<0||h<=0)continue;
      const a=i*2.39996, d=f*radius+time*(2+i%4);
      const x=origin.x+Math.cos(a)*d,z=origin.z+Math.sin(a)*d;
      const y=world.ground(x,z);
      if(y<=world.water)continue;
      const s=(.065+.024*(i%8))*Math.min(1,h*4);
      chip.position.set(x,y+h,z);
      chip.rotation.set(i+time*8,a,time*5);
      chip.scale.set(s*1.34,s*.72,s);
      chip.updateMatrix();
      chips.setMatrixAt(count++,chip.matrix);
    }
    chips.count=count;
    chips.instanceMatrix.needsUpdate=true;
  }
  function clear(){shell.removeFromParent();wave.visible=chips.visible=false;}
  function raise(charge,age){
    const third=isThird(), parent=third?scene:staff.scene;
    if(shell.parent!==parent)parent.add(shell);
    if(third)handAt('right',shell.position,'palm');
    else staff.hands.anchor('right','palm',shell.position);
    shell.scale.setScalar((third ? .154 : .079)*(1+.56*charge+.025*Math.sin(age*41)));
    shell.material.uniforms.time.value=age;
  }
  function burst(origin,radius,t,seed){
    shell.removeFromParent();
    debris(origin,radius,t);
    wave.visible=t<1.04;
    if(!wave.visible)return;
    const reach=Math.min(1,t/.68)*radius+.68;
    let k=0;
    function point(x,z,h,power){
      x+=origin.x;z+=origin.z;
      pos.setXYZ(k,x,Math.max(world.water,world.ground(x,z))+h,z);
      col.setXYZ(k++,power*.61,power*.94,power*1.2);
    }
    const energy=Math.max(0,1-t/.78)*Math.min(1,reach/4);
    for(let i=0;i<=front;i++){
      const a=Math.PI*2*i/front, x=Math.cos(a),z=Math.sin(a);
      const d=reach*(1+.009*Math.sin(a*27+12*t));
      point(x*d,z*d,.08,0);
      point(x*d,z*d,.24+.09*Math.sin(a*15+4*t),energy*2.6);
      point(x*(d-.52),z*(d-.52),.55+.18*Math.cos(a*23),0);
    }
    for(let i=0;i<spokes;i++)for(let j=0;j<=steps;j++){
      const d=Math.min(reach,j/steps*radius);
      const a=seamAngle(i,d,seed), x=Math.cos(a), z=Math.sin(a);
      const near=Math.min(1,d/7);
      const w=(.022+.185*near)*(1+.39*Math.sin(i*71+j*5))*(1-d/radius);
      const glow=Math.max(0,1-(t-d/radius*.68)/.38);
      point(x*d-z*w,z*d+x*w,.085,0);
      point(x*d,z*d,.1,glow*(1.1+2*near)*Math.min(1,d*2));
      point(x*d+z*w,z*d-x*w,.085,0);
    }
    pos.needsUpdate=col.needsUpdate=true;
  }
  return {clear,raise,burst};
}
