import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { shadowed } from './air.js';
import { academy } from './academy-plan.js';
import { routines } from './academy-routine.js';
import modelURL from '../art/Lia/npc-preview/shared.glb?url';

// Offsets from the centre of the court. Leave the runner and the lectern clear.
// Each pair has its own sight lines, breathing rate and start in the idle loop.
const places = {
  lia:    [ 1.55, 2.33,  2.66, .13, 1.00],
  pupil:  [ 2.48, 1.28, -2.12, .67, 1.06],
  mentor: [-1.55, 2.33, -2.60, .39,  .94],
  nora:   [-2.48, 1.28,  2.29, .87,  .98],
};

// SkeletonUtils clones a skeleton per mesh even when all share the same
// joints. Upload one palette per person. Batch the fixed outfit pieces only,
// leaving the named blink, pouch and stride channels intact for the mixer.
function batchOutfit(root) {
  const body=root.getObjectByName('Skin'), pieces=[];
  root.traverse(o=>{
    if (!o.isSkinnedMesh) return;
    if (o.skeleton.bones.some((b,i)=>b!==body.skeleton.bones[i]) ||
        !o.bindMatrix.equals(body.bindMatrix)) throw Error('Incompatible rig: '+o.name);
    o.skeleton=body.skeleton;
    if (o.visible && !o.morphTargetInfluences) pieces.push(o);
  });
  const parts=pieces.map(o=>{
    const g=o.geometry, part=new THREE.BufferGeometry();
    part.attributes=g.attributes;
    // Nora's garment indices have unused capacity beyond the selected outfit.
    part.setIndex(new THREE.BufferAttribute(g.index.array.subarray(0,g.drawRange.count),1));
    return part;
  });
  body.geometry=mergeGeometries(parts);
  for (const o of pieces) if (o!==body) o.removeFromParent();
}

// Use the same shadow, sky, spell lights and distance haze as the stonework.
// vNormal is the skinned view normal, before shadowed() substitutes the sun
// direction to obtain the shadow mask in outgoingLight.g.
function cloth(air, bookLight) {
  const material=shadowed(air, {
    key: 'academy-cast', side: THREE.DoubleSide,
    vertexPars: 'attribute vec3 color; varying vec3 dye;',
    vertex: `#include <begin_vertex>
      dye=color;`,
    fragmentPars: 'varying vec3 dye; uniform vec4 bookLight;',
    fragment: `
      vec3 eye = vViewPosition * mat3(viewMatrix);
      vec3 p = cameraPosition - eye;
      float d = length(eye);
      if (d > 28. && smoothstep(28.,36.,d) > aHash(floor(gl_FragCoord.xy))) discard;
      vec3 n = normalize(vNormal * mat3(viewMatrix)) * (gl_FrontFacing ? 1. : -1.);
      float facing = max(0.,dot(n,eye/d));
      float k = dot(n,uSun);
      float light = clamp(outgoingLight.g,0.,1.) * smoothstep(-.26,.32,k);
      vec3 fill = mix(uSkyCol,vec3(uSkyCol.b),.59) * (.64+.16*n.y+.24*facing);
      vec3 book = bookLight.xyz-p;
      fill += vec3(1.,.64,.28)*bookLight.w*(.16+.84*max(0.,dot(n,normalize(book))))/(1.+dot(book,book));
      vec3 rgb = dye * (fill + uSunCol * (.16 + light*(.37+.23*max(k,0.))) + lamps(p));
      rgb += (.018+.028*light) * uSunCol * pow(1.-min(1.,facing),3.) * smoothstep(-.4,.6,n.y);
      gl_FragColor=vec4(air(rgb,p),1.);`,
  });
  const compile=material.onBeforeCompile;
  material.onBeforeCompile=s=>{compile(s);s.uniforms.bookLight={value:bookLight}};
  return material;
}

// Soft occlusion under both soles is still visible in the archway's shade
// and at quality levels where the directional shadow map is disabled.
function footShadow() {
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms:{soles:{value:[new THREE.Vector3(),new THREE.Vector3()]}},
    vertexShader: `varying vec2 st;
      void main(){ st=uv-.5; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec2 st; uniform vec3 soles[2];
      void main(){
        float contact=0.;
        for(int i=0;i<2;i++){
          vec2 f=st*vec2(1.12,1.42)-soles[i].xy;
          contact+=soles[i].z*exp(-dot(f*f,vec2(165.,65.)));
        }
        gl_FragColor=vec4(.026,.016,.05,.55*contact+.29*exp(-19.*dot(st,st)));
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.12,1.42).rotateX(-Math.PI/2),mat);
  mesh.position.y=.003;
  return mesh;
}

// Keep the two original clips on one mixer. Walking is sampled by metres,
// while breathing and blinking use the resident's own clock.
function motion(a){
  const {walk,idle}=a.actions, stride=a.root.getObjectByName('Lia_Rig').userData.strideMeters;
  const node=name=>a.root.getObjectByName(name);
  const belt=[node('Saddle'),node('gold')];
  const boots=belt[0],vertices=boots.geometry.attributes.position,sole=[];
  for(let i=0;i<vertices.count;i++)if(vertices.getY(i)<.02)sole.push(i);
  const head=node('Head'),hips=node('Hips');
  const feet=['L','R'].map(side=>({ankle:node('Foot_'+side),toe:node('Toe_'+side),
    thigh:node('Thigh_'+side),shin:node('Shin_'+side)}));
  const point=new THREE.Vector3(),toe=new THREE.Vector3(),inv=new THREE.Matrix4();
  const soles=a.shadow.material.uniforms.soles.value;
  let weight=0,turnPhase=0,turnWeight=0,glance=0;
  walk.play().setEffectiveWeight(0);walk.paused=true;
  const bones=[hips,head,...feet.flatMap(f=>[f.thigh,f.shin,f.ankle])];
  const base=bones.map(b=>({p:b.position.clone(),q:b.quaternion.clone()}));
  return function pose(dt,reset=false){
    for(let i=0;i<bones.length;i++){
      bones[i].position.copy(base[i].p);bones[i].quaternion.copy(base[i].q);
    }
    if(reset)weight=turnPhase=turnWeight=glance=0;
    const walking=a.speed>.005;
    weight=THREE.MathUtils.damp(weight,walking?1:0,walking?12:14,dt);
    if(weight<.001)weight=0;
    if(weight>.999)weight=1;
    walk.time=(a.travel%stride)/stride*walk.getClip().duration;
    walk.setEffectiveWeight(weight);idle.setEffectiveWeight(1-weight);
    a.step(dt);
    for(const mesh of belt)mesh.morphTargetInfluences[0]=a.id==='nora'?1:weight;
    for(let i=0;i<bones.length;i++){
      base[i].p.copy(bones[i].position);base[i].q.copy(bones[i].quaternion);
    }
    // Short alternating steps on a tight pivot. Let the head lead the torso.
    const pivot=!walking&&Math.abs(a.turn)>.001;
    turnWeight=THREE.MathUtils.damp(turnWeight,pivot?1:0,13,dt);
    turnPhase+=dt*11.5;
    const lead=dt>0?THREE.MathUtils.clamp(a.turn/dt*.095,-.34,.34):0;
    glance=THREE.MathUtils.damp(glance,lead,9,dt);
    head.rotateY(glance);
    for(let i=0;i<2;i++){
      const f=feet[i],lift=turnWeight*Math.max(0,Math.sin(turnPhase+i*Math.PI));
      f.thigh.rotateX(-.22*lift);
      f.shin.rotateX(.44*lift);
      f.ankle.rotateX(-.22*lift);
    }
    a.root.updateMatrixWorld(true);
    // Interpolating joint rotations between planted poses can shorten the
    // leg temporarily. Seat the lowest deformed sole, not the standing ankle.
    if((weight>0&&weight<1)||turnWeight>.001){
      let low=Infinity;
      for(const i of sole)low=Math.min(low,boots.getVertexPosition(i,point).y);
      hips.position.y-=low;
      hips.updateMatrixWorld(true);
    }
    inv.copy(a.root.matrixWorld).invert();
    for(let i=0;i<2;i++){
      const f=feet[i];
      point.setFromMatrixPosition(f.ankle.matrixWorld);
      toe.setFromMatrixPosition(f.toe.matrixWorld);
      point.lerp(toe,.53).applyMatrix4(inv);
      soles[i].set(point.x,-point.z,1-THREE.MathUtils.smoothstep(point.y,.085,.165));
    }
  };
}

export function createAcademyCast(scene, air, ruin) {
  let loading=false;
  const centre=new THREE.Vector3(academy.x,academy.y+1,academy.z+2);
  const frustum=new THREE.Frustum(), clip=new THREE.Matrix4();
  const group=new THREE.Group();
  const codex=scene.getObjectByName('Academy codex'), bookLight=new THREE.Vector4();
  group.name='Academy residents';
  let routine;
  const state={ready:false,error:null,actors:[],update,reset(){
    routine?.reset();
    for(const a of state.actors){a.elapsed=0;a.pose(0,true)}
  }};

  async function load() {
    loading=true;
    const [gltf,{troupe},{wardrobe}]=await Promise.all([
      new GLTFLoader().loadAsync(modelURL),
      import('../art/Lia/npc-wardrobe/actor.js'),
      import('../art/Lia/npc-wardrobe/costume.js'),
    ]);
    const actors=troupe(gltf);
    wardrobe(actors);
    const material=cloth(air,bookLight), shade=footShadow();
    const paving=ruin.structure.pieces.filter(p=>p.group==='academy' && p.role==='paving');
    for (const a of actors) {
      const [dx,dz,yaw,phase,rate]=places[a.id];
      const x=academy.x+dx,z=academy.z+dz;
      const tile=paving.find(p=>Math.abs(p.pos[0]-x)<p.size[0]/2 && Math.abs(p.pos[1]+z)<p.size[1]/2);
      a.instance=ruin.pieceInstance(tile.id);
      if (a.instance===undefined) throw Error('Missing paving under '+a.id);
      a.tile=tile;
      a.root.name=a.name;
      a.root.position.set(x,tile.pos[2]+tile.size[2]/2,z);
      a.root.rotation.y=yaw;
      batchOutfit(a.root);
      a.casters=[];
      a.root.traverse(o=>{
        if (!o.isMesh) return;
        o.material=material;
        o.receiveShadow=true;
        if (o.visible && ['Skin','Twill','Saddle','HeadTrim'].includes(o.name)) a.casters.push(o);
        o.frustumCulled=false; // Cull by character, including hats and animated limbs.
      });
      a.shadow=shade.clone();
      a.shadow.material=shade.material.clone();
      a.root.add(a.shadow);
      a.bounds=new THREE.Sphere(a.root.position.clone(),1.08);
      a.bounds.center.y+=.91;
      a.mixer.timeScale=rate;
      a.step(a.action.getClip().duration*phase/rate);
      a.pose=motion(a);
      a.elapsed=0;
      a.root.visible=false;
      group.add(a.root);
    }
    routine=routines(actors,ruin,paving);
    state.actors=actors;
    scene.add(group);
    state.ready=true;
  }

  function update(dt,camera,player) {
    const distance=camera.position.distanceTo(centre);
    if (!loading && distance<46) load().catch(e=>{
      state.error=String(e);
      console.warn('academy cast:',e);
    });
    if (!state.ready) return;
    group.visible=distance<45;
    if (!group.visible) return;
    routine.step(dt,player);
    if (codex?.visible) bookLight.set(codex.position.x,codex.position.y+.86,codex.position.z,1.45);
    else bookLight.w=0;
    frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    for (const a of state.actors) {
      a.bounds.center.copy(a.root.position);a.bounds.center.y+=.91;
      const d=camera.position.distanceTo(a.bounds.center);
      a.root.visible=a.seated && d<37 && frustum.intersectsSphere(a.bounds);
      if (!a.root.visible) continue;
      for (const mesh of a.casters) mesh.castShadow=d<18;
      a.shadow.visible=d<20;
      a.elapsed+=dt;
      if (d<12 || a.elapsed>=1/15) {
        a.pose(a.elapsed);
        a.elapsed=0;
      }
    }
  }
  return state;
}
