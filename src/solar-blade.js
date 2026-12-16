import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

let asset;
export async function loadSolarBlade(){
  asset=(await new GLTFLoader().loadAsync('./people/solar.glb')).scene;
}

const clamp=x=>Math.min(1,Math.max(0,x));
function smooth(x){x=clamp(x);return x*x*(3-2*x);}
export function bladeMotion(phase,t,age){
  const idle=phase==='idle', cut=phase==='snap', roll=phase==='roll', end=phase==='burst';
  const reach=idle?0:phase==='aim'?clamp(age/.93):end?1-clamp((t-.89)/.94):1;
  const draw=smooth(reach/.6), lift=smooth((reach-.6)/.4);
  const swing=cut?smooth(t/.23):roll?1:end?1-smooth(t/.88):0;
  const frame=idle?1:phase==='aim'?1+29*reach:cut?30+12*clamp(t/.23):
    roll?42+28*(1-Math.exp(-t*5)):70+47*clamp(t/.89);
  return {frame,draw,lift,swing,reach,returning:end?smooth((t-.51)/.38):0,
    trail:cut||roll&&t<.16,wind:lift*(1-swing),pull:draw*(1-draw)*4};
}

// Key the complete orientation, including roll. Projecting the same reference
// vector onto every blade plane became singular in the middle of the slash.
function gripBasis(x,y){
  const a=new T.Vector3(...x).normalize();
  const b=new T.Vector3(...y).projectOnPlane(a).normalize();
  return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(a,b,new T.Vector3().crossVectors(a,b)));
}
const drawn=gripBasis([-1,0,0],[0,.66,-1]);
const raised=gripBasis([0,.83,-.56],[-.95,.55,-.74]);
const follow=gripBasis([-1,-.1,.16],[-.7,.92,-1]);
const support=gripBasis([1,0,0],[0,.64,-1]);
const carryTilt=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),.18);
export function createSolarBlade(parent,first=false){
  const sword=asset.clone();
  sword.name='SolarBlade';
  sword.visible=false;
  const scale=first?.53:.84;
  sword.scale.setScalar(scale);
  const saya=sword.getObjectByName('Saya');
  saya.removeFromParent();
  saya.name='SolarSheath';
  saya.scale.setScalar(scale);
  if(first) sword.scale.x=saya.scale.x=scale*.85;
  saya.visible=false;
  parent.add(sword,saya);
  // The rigid blade crosses the mouth of the curved scabbard. Cull only the
  // concealed part so its edge cannot peek through the outer shell.
  const exposed={value:2}, hot=[];
  const lip=new T.Mesh(new T.TorusGeometry(.052,.006,8,36),new T.MeshStandardMaterial({color:0xffb437,metalness:.32,roughness:.29}));
  lip.rotation.x=Math.PI/2;
  lip.scale.y=.46;
  lip.position.set(-.005,.133,0);
  saya.add(lip);
  sword.traverse(o=>{
    if(!o.isMesh)return;
    o.material=o.material.clone();
    o.material.side=T.DoubleSide;
    o.material.onBeforeCompile=shader=>{
      shader.uniforms.exposed=exposed;
      shader.vertexShader='varying float along;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nalong=position.y;');
      shader.fragmentShader='varying float along;uniform float exposed;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\nif(along>exposed)discard;');
    };
    if(o.material.name==='SolarVein')hot.push(o.material);
  });
  // Store the swept blade in the character's local space, independent of camera shake.
  const g=new T.BufferGeometry(), xyz=new T.BufferAttribute(new Float32Array(14*3*3),3);
  const colors=[],idx=[];
  for(let i=0;i<14;i++){
    const a=(1-i/14)**2;
    colors.push(.18*a,.014*a,0,2*a,.34*a,.01*a,5*a,3*a,.44*a);
    for(let k=0;k<2&&i>0;k++){
      const n=i*3+k;idx.push(n-3,n,n+1,n-3,n+1,n-2);
    }
  }
  g.setAttribute('position',xyz);g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(idx);
  const fireColors=g.getAttribute('color'),iceColors=fireColors.clone();
  for(let i=0;i<fireColors.count;i++){
    const r=fireColors.getX(i);
    iceColors.setXYZ(i,fireColors.getZ(i),r*.7,r);
  }
  const trail=new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
  trail.visible=false;trail.frustumCulled=false;parent.add(trail);
  let samples=0;
  const tmp=new T.Vector3(),axis=new T.Vector3(),rot=new T.Quaternion(),inv=new T.Quaternion();
  const handTarget=new T.Vector3(), rest=new T.Vector3(), supportTarget=new T.Vector3();
  function seat(rig,point){
    const mount=rig.root.parent;
    rig.root.updateWorldMatrix(true,true);
    parent.worldToLocal(rig.anchor('palm',tmp));
    mount.position.add(point).sub(tmp);
    mount.updateWorldMatrix(true,true);
  }
  return function update(m,rig,wrist,left,body){
    sword.visible=saya.visible=!!m;
    if(!m){trail.visible=false;samples=0;return;}
    const {draw,swing,lift,pull}=m;
    for(const mat of hot)mat.emissiveIntensity=1.15+draw*1.85+pull*3;
    if(first){
      wrist.quaternion.copy(drawn).slerp(raised,lift).slerp(follow,swing);
      rot.setFromAxisAngle(axis.set(0,1,0),1.04*lift);
      left.root.quaternion.copy(support).premultiply(rot);
      handTarget.set(-.083+.52*draw,-.163+.04*draw,-.72);
      handTarget.lerp(rest.set(.245,-.157,-.73),lift).lerp(rest.set(-.072,-.19,-.74),swing);
      supportTarget.set(-.237-.205*draw,-.163+.04*draw,-.72);
      supportTarget.lerp(rest.set(-.48,-.34,-.59),lift);
      // Tilt both forearms and their targets as one until the blade clears.
      rot.identity().slerp(carryTilt,1-lift);
      handTarget.applyQuaternion(rot);
      supportTarget.applyQuaternion(rot);
      wrist.quaternion.premultiply(rot);
      left.root.quaternion.premultiply(rot);
      seat(rig,handTarget);
      seat(left,supportTarget);
      sword.quaternion.copy(wrist.quaternion);
      saya.quaternion.copy(drawn).multiply(rot.setFromAxisAngle(axis.set(0,0,1),-Math.PI/2));
      saya.quaternion.premultiply(rot.setFromAxisAngle(axis.set(0,1,0),1.04*lift));
      saya.quaternion.premultiply(rot.identity().slerp(carryTilt,1-lift));
    }else{
      parent.getWorldQuaternion(inv).invert();
      wrist.getWorldQuaternion(sword.quaternion).premultiply(inv);
      body.getWorldQuaternion(saya.quaternion).premultiply(inv);
      saya.quaternion.multiply(rot.setFromAxisAngle(axis.set(0,1,0),Math.PI+1.34*lift));
      saya.quaternion.multiply(rot.setFromAxisAngle(axis.set(0,0,1),-Math.PI/2));
    }
    sword.quaternion.multiply(rot.setFromAxisAngle(axis.set(0,0,1),-Math.PI/2));
    wrist.updateWorldMatrix(true,true);
    parent.worldToLocal(rig.anchor('palm',sword.position));
    parent.worldToLocal(left.anchor('palm',saya.position));
    saya.position.add(tmp.set(0,-.29*scale,0).applyQuaternion(saya.quaternion));
    // Follow the curve through the mouth until the tip clears.
    exposed.value=2;
    if(lift<.12){
      const mouth=handTarget.set(0,.13*scale,0).applyQuaternion(saya.quaternion).add(saya.position);
      exposed.value=Math.max(.176,mouth.distanceTo(sword.position)/scale+.004);
      const travel=clamp((mouth.distanceTo(sword.position)/scale-.13)/1.29);
      const offset=.112*travel**2+.048*Math.max(0,(travel-.82)/.18)**2;
      const dir=mouth.sub(sword.position).normalize();
      const tangent=axis.set(offset*sword.scale.x/scale,.13+1.29*travel,0).normalize().applyQuaternion(sword.quaternion);
      rot.setFromUnitVectors(tangent,dir);
      sword.quaternion.premultiply(inv.identity().slerp(rot,1-smooth(lift/.12)));
    }
    sword.updateMatrix();
    const tint=m.ice?iceColors:fireColors;
    if(g.getAttribute('color')!==tint){g.setAttribute('color',tint);samples=0;}
    if(m.trail){
      xyz.array.copyWithin(9,0,xyz.array.length-9);
      for(let i=0;i<3;i++){
        tmp.set([0,.074,.16][i],[.25,1.17,1.42][i],0).applyMatrix4(sword.matrix);
        xyz.setXYZ(i,tmp.x,tmp.y,tmp.z);
      }
      samples=Math.min(samples+1,14);
      xyz.needsUpdate=true;g.setDrawRange(0,(samples-1)*12);
    }else samples=0;
    trail.visible=samples>1;
  };
}
