import { mountVesper } from './vesper.js';
import {astrolabe} from './astrolabe.js';
import drawFrames from './solar-draw.json';
import solarFrames from './solar-motion.json';
import { createEaBlade } from './ea-blade.js';
import { createSolarBlade } from './solar-blade.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createHandRig } from './hand-rig.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const STAFF_GRIP_Y = 0.68;

function toonGradient() {
  const data = new Uint8Array([52, 48, 72, 255, 150, 142, 170, 255, 255, 245, 230, 255]);
  const tex = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}

const params=new URLSearchParams(location.search);
const character=params.has('nocturne')?'nocturne':params.has('aster')?'aster':'dio';
async function loadCharacter() {
  try {
    const { scene } = await new GLTFLoader().loadAsync('./people/'+character+'.glb');
    const names = ['Torso','Head', ...['L','R'].flatMap(side =>
      ['Upper','Lower','Thigh','Shin','Foot','Tail'].map(part => part + side))];
    const parts = new Map(names.map(name => [name, scene.getObjectByName('Part' + name)]));
    for (const [name, part] of parts) {
      if (!part?.geometry?.attributes.color) throw new Error('Invalid avatar mesh: ' + name);
    }
    return parts;
  } catch (error) {
    console.warn('Character unavailable, using built-in avatar', error);
    return null;
  }
}

export async function createAvatar({ scene }) {
  const parts = await loadCharacter();
  const gradientMap = toonGradient();
  const root = new THREE.Group();
  root.visible = false;
  scene.add(root);

  const body = new THREE.Group();
  root.add(body);

  const ink = new THREE.MeshBasicMaterial({ color: 0x08070d, side: THREE.BackSide });
  const coat = new THREE.MeshToonMaterial({ color: 0x111a35, gradientMap });
  const coatLight = new THREE.MeshToonMaterial({ color: 0x29477f, gradientMap });
  const coatDeep = new THREE.MeshToonMaterial({ color: 0x090e1e, gradientMap });
  const magenta = new THREE.MeshToonMaterial({ color: 0x8f2ca8, emissive: 0x280035, emissiveIntensity: 0.48, gradientMap });
  const gold = new THREE.MeshToonMaterial({ color: 0xd6ad46, emissive: 0x3a2200, emissiveIntensity: 0.32, gradientMap });
  const skin = new THREE.MeshToonMaterial({ color: 0xdea783, gradientMap });
  const skinLight = new THREE.MeshToonMaterial({ color: 0xf0bf9b, gradientMap });
  const skinDark = new THREE.MeshToonMaterial({ color: 0xa96f57, gradientMap });
  const nail = new THREE.MeshToonMaterial({ color: 0xf2cbb4, gradientMap });
  const hair = new THREE.MeshToonMaterial({ color: 0x30225f, emissive: 0x12051f, emissiveIntensity: 0.34, gradientMap });
  const hairLight = new THREE.MeshToonMaterial({ color: 0x59489c, emissive: 0x16052e, emissiveIntensity: 0.38, gradientMap });
  const dark = new THREE.MeshToonMaterial({ color: 0x090a11, gradientMap });
  const trim = new THREE.MeshBasicMaterial({ color: 0xb9f6ff, transparent: true, opacity: 0.86, blending: THREE.AdditiveBlending, depthWrite: false });
  const wood = new THREE.MeshToonMaterial({ color: 0x6b391d, gradientMap });
  const glow = new THREE.MeshBasicMaterial({ color: 0xa7f3ff, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false });
  const eyeGlow = new THREE.MeshBasicMaterial({ color: 0xc8fbff, blending: THREE.AdditiveBlending, depthWrite: false });

  function add(geo, material, parent, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, outline = true) {
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    if (outline && material !== glow && material !== eyeGlow) {
      const line = new THREE.Mesh(geo, ink);
      line.scale.setScalar(1.045);
      line.renderOrder = 1;
      mesh.add(line);
    }
    return mesh;
  }

  if (!parts) {
    // A complete human silhouette: hips, narrow waist, layered jacket and a mantle over the shoulders.
    add(new THREE.CylinderGeometry(0.215, 0.235, 0.22, 16), coatDeep, body, 0, 0.93, 0, 1, 1, 0.72);
    add(new THREE.CylinderGeometry(0.225, 0.215, 0.16, 16), coat, body, 0, 1.075, 0, 1, 1, 0.72);
    add(new THREE.TorusGeometry(0.22, 0.026, 7, 28), gold, body, 0, 1.0, 0, 1, 1, 0.72).rotation.x = Math.PI / 2;
    add(new THREE.CylinderGeometry(0.345, 0.225, 0.54, 18), coat, body, 0, 1.34, 0, 1, 1, 0.7);
    add(new THREE.CylinderGeometry(0.285, 0.23, 0.16, 18), coatLight, body, 0, 1.53, 0, 1, 1, 0.68);
    add(new THREE.BoxGeometry(0.055, 0.46, 0.024), magenta, body, 0, 1.33, -0.236);
    add(new THREE.OctahedronGeometry(0.075, 0), trim, body, 0, 1.5, -0.255, 0.8, 1.1, 0.35, false);
    for (const side of [-1, 1]) {
      const lapel = add(new THREE.BoxGeometry(0.16, 0.42, 0.04), gold, body, side * 0.15, 1.35, -0.235);
      lapel.rotation.z = side * 0.24;
      add(new THREE.SphereGeometry(0.155, 16, 12), coatLight, body, side * 0.34, 1.47, 0, 1.18, 0.78, 0.9);
      add(new THREE.BoxGeometry(0.09, 0.09, 0.035), gold, body, side * 0.34, 1.51, -0.115);
      const sideTail = add(new THREE.BoxGeometry(0.17, 0.55, 0.045), coatDeep, body, side * 0.185, 0.73, 0.03);
      sideTail.rotation.z = side * 0.035;
    }
    add(new THREE.CylinderGeometry(0.15, 0.19, 0.15, 12), coatDeep, body, 0, 1.585, 0);
    const collarL = add(new THREE.ConeGeometry(0.12, 0.3, 5), coatLight, body, -0.17, 1.66, 0.01);
    collarL.rotation.z = -0.28;
    const collarR = add(new THREE.ConeGeometry(0.12, 0.3, 5), coatLight, body, 0.17, 1.66, 0.01);
    collarR.rotation.z = 0.28;

    // Neck and a readable anime head, with a hair cap and separate tapered locks.
    add(new THREE.CylinderGeometry(0.075, 0.09, 0.15, 12), skin, body, 0, 1.63, 0, 1, 1, 0.88);
  }
  const head = new THREE.Group();
  head.position.set(0, 1.79, 0);
  body.add(head);
  if (!parts) {
    add(new THREE.SphereGeometry(0.19, 20, 16), skin, head, 0, 0, 0, 0.9, 1.06, 0.88);
    add(new THREE.SphereGeometry(0.045, 10, 8), skin, head, -0.17, -0.005, 0, 0.55, 1, 0.7);
    add(new THREE.SphereGeometry(0.045, 10, 8), skin, head, 0.17, -0.005, 0, 0.55, 1, 0.7);
    add(new THREE.SphereGeometry(0.2, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.6), hair, head, 0, 0.035, 0.01, 1.02, 1.02, 1.02);
    for (let i = -2; i <= 2; i++) {
      const lock = add(new THREE.ConeGeometry(0.042 + Math.abs(i) * 0.006, 0.19 + Math.abs(i) * 0.025, 5), i % 2 ? hair : hairLight, head, i * 0.064, 0.1, -0.17);
      lock.rotation.z = Math.PI + i * 0.035;
      lock.rotation.x = -0.14 + Math.abs(i) * 0.025;
    }
    for (let i = -2; i <= 2; i++) {
      const spike = add(new THREE.ConeGeometry(0.06, 0.26 + (2 - Math.abs(i)) * 0.045, 5), i % 2 ? hairLight : hair, head, i * 0.075, 0.17, 0.09);
      spike.rotation.x = 0.32 + Math.abs(i) * 0.07;
      spike.rotation.z = i * 0.14;
    }
    for (const side of [-1, 1]) {
      const sideburn = add(new THREE.ConeGeometry(0.045, 0.24, 5), hairLight, head, side * 0.17, -0.035, -0.02);
      sideburn.rotation.z = Math.PI + side * 0.16;
    }
    add(new THREE.BoxGeometry(0.29, 0.068, 0.025), dark, head, 0, 0.028, -0.165, 1, 1, 1, false);
    add(new THREE.BoxGeometry(0.065, 0.018, 0.012), eyeGlow, head, -0.075, 0.03, -0.181, 1, 1, 1, false);
    add(new THREE.BoxGeometry(0.065, 0.018, 0.012), eyeGlow, head, 0.075, 0.03, -0.181, 1, 1, 1, false);
    add(new THREE.BoxGeometry(0.07, 0.012, 0.012), dark, head, 0, -0.085, -0.168, 1, 1, 1, false);
  }
  function arm(side) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.345, 1.47, 0);
    body.add(pivot);
    if (!parts) {
      add(new THREE.SphereGeometry(0.115, 14, 10), coatLight, pivot, 0, -0.055, 0, 1, 0.9, 0.95);
      add(new THREE.CapsuleGeometry(0.085, 0.25, 7, 12), coatLight, pivot, 0, -0.21, 0);
      add(new THREE.TorusGeometry(0.09, 0.018, 6, 20), gold, pivot, 0, -0.37, 0).rotation.x = Math.PI / 2;
    }
    const elbow = new THREE.Group();
    elbow.position.y = -0.395;
    pivot.add(elbow);
    if (!parts) {
      add(new THREE.SphereGeometry(0.082, 12, 9), coat, elbow, 0, 0, 0);
      add(new THREE.CapsuleGeometry(0.073, 0.2, 7, 12), coat, elbow, 0, -0.155, 0);
      add(new THREE.CylinderGeometry(0.094, 0.078, 0.14, 10), dark, elbow, 0, -0.25, 0);
      add(new THREE.TorusGeometry(0.086, 0.014, 6, 18), gold, elbow, 0, -0.185, 0).rotation.x = Math.PI / 2;
    }
    const hand = new THREE.Group();
    hand.position.y = -0.335;
    elbow.add(hand);
    const handRig = createHandRig({
      side,
      scale: 1.38,
      materials: { skin, skinLight, skinDark, nail },
      outlineMaterial: ink,
      detail: true,
    });
    // The rig is authored with fingers toward +Y and the palm toward +Z.
    // From this elbow the fingers hang toward -Y and the backs of the hands face the rear camera.
    handRig.root.rotation.x = Math.PI;
    handRig.setMirrored(true);
    hand.add(handRig.root);
    // Arms hang outside the shoulder line. The old sign folded both elbows toward
    // the sternum even before the walk cycle started.
    pivot.rotation.z = side * 0.14;
    elbow.rotation.x = 0.24;
    return { pivot, elbow, hand, handRig, side,
      upperQ:pivot.quaternion.clone(), lowerQ:elbow.quaternion.clone(), wristQ:new THREE.Quaternion() };
  }
  const armL = arm(-1), armR = arm(1);

  function leg(side) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.135, 0.96, 0);
    body.add(pivot);
    if (!parts) {
      add(new THREE.CapsuleGeometry(0.095, 0.28, 7, 12), coatDeep, pivot, 0, -0.18, 0);
    }
    const knee = new THREE.Group();
    knee.position.y = -0.405;
    pivot.add(knee);
    if (!parts) {
      add(new THREE.SphereGeometry(0.098, 12, 9), coat, knee, 0, -0.01, -0.025, 1.05, 0.86, 0.9);
      add(new THREE.CapsuleGeometry(0.073, 0.2, 7, 12), coat, knee, 0, -0.18, 0);
      add(new THREE.CylinderGeometry(0.085, 0.08, 0.15, 10), dark, knee, 0, -0.3, 0);
      add(new THREE.TorusGeometry(0.083, 0.014, 6, 18), gold, knee, 0, -0.245, 0).rotation.x = Math.PI / 2;
    }
    const ankle = new THREE.Group();
    ankle.position.y = -0.405;
    knee.add(ankle);
    if (!parts) {
      add(new THREE.BoxGeometry(0.15, 0.11, 0.28), dark, ankle, 0, -0.055, -0.07);
      add(new THREE.BoxGeometry(0.12, 0.055, 0.12), coatLight, ankle, 0, -0.015, 0.065);
      add(new THREE.BoxGeometry(0.145, 0.035, 0.29), gold, ankle, 0, -0.105, -0.07);
    }
    return { pivot, knee, ankle };
  }
  const legL = leg(-1), legR = leg(1);

  const tailL = new THREE.Group();
  const tailR = new THREE.Group();
  tailL.position.set(-0.145, 0.98, 0.14);
  tailR.position.set(0.145, 0.98, 0.14);
  body.add(tailL, tailR);
  if (!parts) {
    for (const [g, side] of [[tailL, -1], [tailR, 1]]) {
      const tail = add(new THREE.BoxGeometry(0.2, 0.67, 0.04), coat, g, side * 0.025, -0.325, 0.02);
      tail.rotation.z = side * 0.05;
      add(new THREE.BoxGeometry(0.145, 0.55, 0.018), magenta, g, side * 0.025, -0.31, 0.045);
      add(new THREE.BoxGeometry(0.205, 0.055, 0.048), gold, g, side * 0.025, -0.63, 0.02);
    }
  }
  if (parts) {
    // Blender exports joint-local vertices and a world-space rest position.
    // Only the vertices are needed once attached to the animated pivot.
    const material = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap, side: THREE.DoubleSide });
    const attach = (name, pivot) => {
      const mesh = parts.get(name);
      mesh.position.set(0, 0, 0);
      mesh.material = material;
      mesh.castShadow = mesh.receiveShadow = true;
      pivot.add(mesh);
    };
    attach('Torso', body);
    attach('Head', head);
    for (const [side, arm, leg, tail] of [['L', armL, legL, tailL], ['R', armR, legR, tailR]]) {
      attach('Upper' + side, arm.pivot);
      attach('Lower' + side, arm.elbow);
      attach('Thigh' + side, leg.pivot);
      attach('Shin' + side, leg.knee);
      attach('Foot' + side, leg.ankle);
      attach('Tail' + side, tail);
    }
  }

  const blade = createSolarBlade(root);
  const eaBlade = createEaBlade(root);
  const joints={Torso:body,Head:head,UpperR:armR.pivot,LowerR:armR.elbow,Wrist:armR.hand,
    UpperL:armL.pivot,LowerL:armL.elbow,ThighR:legR.pivot,ShinR:legR.knee,FootR:legR.ankle,
    ThighL:legL.pivot,ShinL:legL.knee,FootL:legL.ankle};
  const drawQ=new THREE.Quaternion(),actionQ=new THREE.Quaternion(), nextQ=new THREE.Quaternion();
  function poseSolar(m,planted,walk,swing,run){
    const {frame,reach,returning}=m;
    const blend=reach<1?1:returning;
    const ix=Math.min(59,Math.floor(reach*60)), off=reach*60-ix;
    const pa=drawFrames[ix],pb=drawFrames[ix+1];
    const n=Math.floor(frame)-1, a=solarFrames[n], b=solarFrames[Math.min(n+1,149)], u=frame-n-1;
    body.position.y+=planted*THREE.MathUtils.lerp(THREE.MathUtils.lerp(a.drop,b.drop,u),THREE.MathUtils.lerp(pa.drop,pb.drop,off),blend);
    const carry=1-THREE.MathUtils.smoothstep(reach,0,1);
    armL.hand.quaternion.identity();
    for(const name in joints){
      actionQ.fromArray(a[name]).slerp(nextQ.fromArray(b[name]),u);
      const mix=name.endsWith("L")&&(name==="UpperL"||name==="LowerL")?1:blend;
      actionQ.slerp(nextQ.fromArray(pa[name]).slerp(drawQ.fromArray(pb[name]),off),mix);
      if(name==='Torso'||name==='Head'){
        const turn=-.23*planted+.065*swing*walk;
        if(name==='Torso') body.rotation.set(-.02-walk*(.045+.085*run),turn,.025*swing*walk);
        else head.rotation.set(.04,-turn,0);
        actionQ.slerp(joints[name].quaternion,carry);
      }
      const weight=/^(Thigh|Shin|Foot)/.test(name)?planted:1;
      joints[name].quaternion.slerp(actionQ,weight);
    }
    for(const arm of [armR,armL]){
      arm.upperQ.copy(arm.pivot.quaternion);
      arm.lowerQ.copy(arm.elbow.quaternion);
      arm.wristQ.copy(arm.hand.quaternion);
    }
  }
  const staff = new THREE.Group();
  staff.name = 'AvatarStaff';
  staff.position.set(0.54, 0.02, 0);
  root.add(staff);
  add(new THREE.CylinderGeometry(.018,.023,1.64,12),coatDeep,staff,0,.81,0);
  const orbit=astrolabe(staff,V(0,1.78,0),1.65);
  const orb=add(new THREE.OctahedronGeometry(.06,0),glow,staff,0,1.78,0,1,1,1,false);
  const animateVesper = mountVesper(staff, orb.position, (1.78 - STAFF_GRIP_Y) / 1.098);
  const staffLight = new THREE.PointLight(0x8eeeff, 0, 3.3, 2);
  scene.add(staffLight);
  const lightPos = V();

  let breathing = 0, flyBlend = 0, hoverT = 0;
  // Solve a two-link leg in character space. Each segment is 40.5 cm.
  const hipOffset=V(), hipInverse=new THREE.Quaternion(), thighQ=new THREE.Quaternion();
  const ankleQ=new THREE.Quaternion(), gaitEuler=new THREE.Euler();
  let forward=0, lateral=0;
  function stepLeg(leg, side, cycle, support, run, weight, drop) {
    const lift=Math.max(0,-support);
    const reach=cycle*(.30+.07*run);
    // Keep the trailing foot outside the other boot during lateral steps.
    const across=side*lateral*reach;
    const limit=across < 0 ? .035 : .23;
    const dx=side*limit*Math.tanh(across/limit);
    const dz=-forward*reach;
    const down=.81-drop-(.115+.105*run)*lift*lift;
    const plane=Math.hypot(dx,down);
    const half=Math.acos(Math.min(1,Math.hypot(plane,dz)/.81));
    const pitch=Math.atan2(-dz,plane)+half;
    const roll=Math.atan2(dx,down);
    thighQ.setFromEuler(gaitEuler.set(pitch,0,roll,'ZXY')).premultiply(hipInverse);
    leg.pivot.quaternion.slerp(thighQ,weight);
    leg.knee.rotation.x+=(-2*half-leg.knee.rotation.x)*weight;
    // Roll off the toe on pickup, then lift the toe before heel contact.
    const toe=forward*lift*(.32*cycle-.09);
    ankleQ.setFromEuler(gaitEuler.set(2*half-pitch,0,-roll,'XYZ'));
    ankleQ.multiply(thighQ.setFromAxisAngle(xAxis,toe));
    leg.ankle.quaternion.slerp(ankleQ,weight);
  }
  let pace=0, airborne=0, landing=0, wasJumping=false;
  let target = null, yaw = 0, speed = 0, stride = 0, cast = 0, kick = 0, pour = false, flying = false, vy = 0, redBlend = 0;
  let slamBend=0, slamRaise=0;
  let iceBend=0, iceRaise=0;
  let spell = '', handPose = 'idle', handPoseL = 'idle', handPoseR = '', forcedHandPose = null;
  const want = V();
  const grip = V(), staffGrip = V(), shaftAxis = V(), inverseBody = new THREE.Quaternion();
  const localWrist = new THREE.Quaternion(), twist = new THREE.Quaternion();
  const yAxis = V(0,1,0);
  function settleArm(arm, pose, dt) {
    const {pivot,elbow,hand,side}=arm;
    const grip = pose === 'staff';
    const palmIn = grip || pose === 'purple' || pose === 'blue' || pose === 'idle';
    // Rotate around the long axis, never flip the hand's scale mid-gesture.
    const roll = side * (grip ? 1.51 : palmIn ? 1.18 : pose === 'red' ? .48 : .24);
    if (grip) {
      elbow.rotation.x += 1.07;
      pivot.rotation.z += .14;
    }
    elbow.rotation.x = THREE.MathUtils.clamp(elbow.rotation.x, 0, 2.38);
    const follow = 1 - Math.exp(-dt * 19);
    pivot.quaternion.copy(arm.upperQ.slerp(pivot.quaternion, follow));
    elbow.quaternion.copy(arm.lowerQ.slerp(elbow.quaternion, follow));
    localWrist.setFromAxisAngle(yAxis, roll);
    twist.setFromAxisAngle(xAxis, grip ? .14 : pose === 'red' ? .34 : pose==='purple' ? .42 : .08);
    localWrist.premultiply(twist);
    hand.quaternion.copy(arm.wristQ.slerp(localWrist,follow));
  }
  const xAxis = V(1,0,0);
  const staffAim = new THREE.Quaternion(), staffRest = new THREE.Euler();

  return {
    body: root,
    get debug() {
      return {
        at: root.position.toArray().map((n) => +n.toFixed(2)),
        bob: +body.position.y.toFixed(3),
        armL: +armL.pivot.rotation.x.toFixed(3),
        armR: +armR.pivot.rotation.x.toFixed(3),
        handPose,
        handPoseL,
        handPoseR,
        handL: armL.handRig.debug,
        handR: armR.handRig.debug,
      };
    },
    held: {
      heart(out) {
        orb.getWorldPosition(out);
        return out;
      },
    },
    drive(o) {
      target = o;
      speed = Math.hypot(o.vx ?? 0, o.vz ?? 0);
      cast = Math.max(0, Math.min(1, o.circle ?? 0));
      kick = Math.max(0, Math.min(1, o.kick ?? 0));
      pour = Boolean(o.pour);
      flying = Boolean(o.flying);
      vy = o.vy ?? 0;
      spell = o.spell ?? '';
    },
    setHandPose(name) {
      forcedHandPose = name || null;
      return forcedHandPose;
    },
    syncLight(on) {
      if (!on || !root.visible || !staff.visible) {
        staffLight.intensity = 0;
        return;
      }
      orb.getWorldPosition(lightPos);
      staffLight.position.copy(lightPos);
      staffLight.intensity = 0.55 + cast * 1.7 + kick * 0.8;
    },
    handAnchor(side, name, out = V()) {
      return (side === 'left' || side < 0 ? armL : armR).handRig.anchor(name, out);
    },
    update(dt, camera) {
      if (!target) return;
      const step = Math.max(0.001, dt);
      want.set(target.x, target.y, target.z);
      root.position.lerp(want, 1 - Math.exp(-step * 16));
      // The footing drops under the punch. Follow it on the same tick as the walker.
      if(target.spell==='quakeSmash' && target.grounded) root.position.y=want.y;
      const dy = Math.atan2(Math.sin(target.yaw + Math.PI - yaw), Math.cos(target.yaw + Math.PI - yaw));
      yaw += dy * (1 - Math.exp(-step * 14));
      root.rotation.y = yaw;
      const jumping=target.grounded===false && !flying;
      if(wasJumping && target.grounded && !flying) landing=airborne;
      wasJumping=jumping;
      landing*=Math.exp(-step*11);
      airborne+=((jumping?1:0)-airborne)*(1-Math.exp(-step*15));
      pace+=(speed-pace)*(1-Math.exp(-step*14));
      const dirBlend=(1-Math.exp(-step*18))*Math.min(1,speed);
      const vx=(target.vx??0)/Math.max(speed,.001), vz=(target.vz??0)/Math.max(speed,.001);
      forward+=(-vx*Math.sin(yaw)-vz*Math.cos(yaw)-forward)*dirBlend;
      lateral+=(vx*Math.cos(yaw)-vz*Math.sin(yaw)-lateral)*dirBlend;
      stride+=Math.min(pace,6.6)*step*(1-flyBlend)*(1-airborne);
      orbit.rotation.y=hoverT*1.15;
      flyBlend += ((flying ? 1 : 0) - flyBlend) * (1 - Math.exp(-step * 10));
      if (flyBlend < 1e-4) flyBlend = 0;
      hoverT += step;
      const walk = Math.min(1, pace / 4.2), run = Math.min(1, Math.max(0, (pace - 4.2) / 2.4));
      const groundWalk = walk * (1 - flyBlend) * (1-airborne);
      const flySpeed = Math.min(1, speed / 20);
      const climbTilt = THREE.MathUtils.clamp(vy / 12, -1, 1);
      const phase=stride*2.35, swing=Math.cos(phase), support=Math.sin(phase);
      const armSwing=Math.cos(phase+.32)*forward*(.43+.19*run);
      const drop=.018+(.056+.022*run)*swing*swing*(1-.70*lateral*lateral);
      for(const leg of [legL,legR]){
        leg.pivot.rotation.set(0,0,0);
        leg.knee.rotation.set(0,0,0);
        leg.ankle.rotation.set(0,0,0);
      }
      body.rotation.y=0;
      body.position.y = -drop * groundWalk
        + flyBlend * (0.055 + 0.032 * Math.sin(hoverT * 2.4));
      body.rotation.z = support * .024 * groundWalk;
      body.rotation.x = -0.02 - forward * groundWalk * (0.04 + 0.09 * run) - cast * 0.075 + kick * 0.055
        + flyBlend * (0.06 + flySpeed * 0.24 - climbTilt * 0.08);
      legL.pivot.rotation.x = flyBlend * (0.26 - flySpeed * 0.42);
      legR.pivot.rotation.x = flyBlend * (-0.14 - flySpeed * 0.56);
      // A knee folds the shin backward; the old positive sign bent both knees forward.
      legL.knee.rotation.x = flyBlend * (-0.52 - flySpeed * 0.2);
      legR.knee.rotation.x = flyBlend * (-0.24 - flySpeed * 0.18);
      const tuck=airborne*(.74+.26*climbTilt);
      legL.pivot.rotation.x+=.83*tuck+.24*landing;
      legR.pivot.rotation.x+=-.14*tuck+.24*landing;
      legL.knee.rotation.x-=1.04*tuck+.49*landing;
      legR.knee.rotation.x-=.66*tuck+.49*landing;
      body.position.y-=.046*landing;
      body.rotation.x-=.095*tuck+.12*landing;
      legL.ankle.rotation.x = -(legL.pivot.rotation.x + legL.knee.rotation.x) * 0.42;
      legR.ankle.rotation.x = -(legR.pivot.rotation.x + legR.knee.rotation.x) * 0.42;
      armL.pivot.rotation.set(0, 0, 0);
      armR.pivot.rotation.set(0, 0, 0);
      armL.elbow.rotation.set(0, 0, 0);
      armR.elbow.rotation.set(0, 0, 0);
      armL.pivot.rotation.x = 0.055 - armSwing * groundWalk + cast * 0.16 - kick * 0.08 + flyBlend * (0.12 - flySpeed * 0.34);
      // The staff hand steadies the shaft; the free hand keeps the full walking swing.
      armR.pivot.rotation.x = 0.055 + armSwing * groundWalk * 0.16 + cast * 0.38 - kick * 0.16 + flyBlend * (0.08 - flySpeed * 0.22);
      armL.pivot.rotation.z = -0.14 - cast * 0.05 - flyBlend * (0.16 + flySpeed * 0.14);
      armR.pivot.rotation.z = 0.14 + cast * 0.05 + flyBlend * (0.14 + flySpeed * 0.12);
      armR.elbow.rotation.x = 0.18 + groundWalk * 0.035 + run * 0.05 * (1 - flyBlend) + cast * 0.34 + kick * 0.08 + flyBlend * 0.16;
      armL.elbow.rotation.x = 0.24 + groundWalk * 0.08 + run * 0.11 * (1 - flyBlend) + cast * 0.16 + flyBlend * 0.22;
      armL.elbow.rotation.x+=groundWalk*(.32*run-.15*armSwing);
      armL.pivot.rotation.z-=groundWalk*(.055+.085*lateral*swing);
      body.rotation.y=forward*swing*groundWalk*(.075+.035*run);
      if(spell==='wind'){
        const sweep=kick*1.25-cast*.52;
        body.rotation.y+=sweep*.32;
        armR.pivot.rotation.x+=kick*1.12;
        armR.pivot.rotation.z-=sweep*.32;
        armL.pivot.rotation.z-=cast*.42+kick*.26;
        armL.pivot.rotation.x+=cast*.54-kick*.28;
      }
      const redTarget = spell === 'red' || spell === 'redReturn' ? 1 : 0;
      redBlend += (redTarget - redBlend) * (1 - Math.exp(-Math.max(0, dt) * 12));
      const quake = String(spell).startsWith('quake');
      const chibaku = String(spell).startsWith('chibaku');
      const hakiSpell = String(spell).startsWith('haki');
      const gravSpell = String(spell).startsWith('gravity');
      const railSpell = String(spell).startsWith('railgun');
      const spellGesture = quake ? (spell==='quakeIdle'?'idle':spell==='quakeReach'?'open':'fist') : chibaku ? (spell==='chibakuClap'?'domainShrineCharge':spell==='chibakuHold'?'open':spell==='chibakuDrop'?'fist':'idle') : hakiSpell ? (spell==='hakiWalk'?'fist':spell==='hakiGather'?'fist':spell==='hakiBurst'?'open':spell==='hakiStrike'?'fist':'idle') : gravSpell ? (spell==='gravityIdle'?'idle':'open') : railSpell ? (spell==='railgunIdle'?'idle':'point') : spell === 'blue' ? 'blue'
        : spell === 'red' || spell === 'redReturn' ? 'red'
        : spell === 'purple' ? 'purple'
        : spell === 'kirinCharge' ? 'kirinCharge'
        : spell === 'kirinDrop' ? 'kirinDrop'
        : spell === 'kirinIdle' ? 'kirinIdle'
        : spell === 'shinraCharge' ? 'shinraCharge'
        : spell === 'shinraPush' ? 'shinraPush'
        : spell === 'shinraIdle' ? 'shinraIdle'
        : spell === 'babylonOpen' ? 'babylonOpen'
        : spell === 'babylonEa' ? 'babylonEa'
        : spell === 'babylonIdle' ? 'babylonIdle'
        : spell === 'jceStance' ? 'jceStance'
        : spell === 'jceSlash' ? 'jceSlash'
        : spell === 'jceSheath' ? 'jceSheath'
        : spell === 'jceIdle' ? 'jceIdle'
        : spell === 'susanooCast' ? 'susanooCast'
        : spell === 'susanooIdle' ? 'susanooIdle'
        : spell === 'domainShrineCharge' ? 'domainShrineCharge'
        : spell === 'domainShrineLive' ? 'domainShrineLive'
        : spell === 'domainVoidCharge' ? 'domainVoidCharge'
        : spell === 'domainVoidLive' ? 'domainVoidLive'
        : spell === 'domainIdle' ? 'domainIdle'
        : spell === 'sigilDraw' ? 'sigilDraw'
        : spell === 'sigilRelease' ? 'sigilRelease'
        : spell === 'sigilIdle' ? 'sigilIdle'
        : '';
      const isKirin = spellGesture === 'kirinCharge' || spellGesture === 'kirinDrop' || spellGesture === 'kirinIdle';
      const isShinra = spellGesture === 'shinraCharge' || spellGesture === 'shinraPush' || spellGesture === 'shinraIdle';
      const isBabylon = spellGesture === 'babylonOpen' || spellGesture === 'babylonEa' || spellGesture === 'babylonIdle';
      const isJce = spellGesture === 'jceStance' || spellGesture === 'jceSlash' || spellGesture === 'jceSheath' || spellGesture === 'jceIdle';
      const isSusanoo = spellGesture === 'susanooCast' || spellGesture === 'susanooIdle';
      const isDomShrine = spellGesture === 'domainShrineCharge' || spellGesture === 'domainShrineLive';
      const isDomVoid = spellGesture === 'domainVoidCharge' || spellGesture === 'domainVoidLive';
      const isDomain = isDomShrine || isDomVoid || spellGesture === 'domainIdle';
      const isSigil = spellGesture === 'sigilDraw' || spellGesture === 'sigilRelease' || spellGesture === 'sigilIdle';
      const leftGesture = forcedHandPose || (spell==='quakeRaise'||spell==='quakeSmash'?'open':null) || (target.blade && "solarGrip") || (spellGesture === 'red' || isKirin || isBabylon || isDomVoid || gravSpell || railSpell ? '' : spellGesture) || 'idle';
      const rightGesture = forcedHandPose || (target.blade || target.ea ? 'solarGrip' : spellGesture) || 'staff';

      handPose = spellGesture || forcedHandPose || 'staff';
      if (leftGesture !== handPoseL) {
        handPoseL = leftGesture;
        armL.handRig.setPose(leftGesture);
      }
      if (rightGesture !== handPoseR) {
        handPoseR = rightGesture;
        armR.handRig.setPose(rightGesture);
      }
      const open = spellGesture === 'open' || forcedHandPose === 'open' ? 1 : 0;
      const point = spellGesture === 'point' || forcedHandPose === 'point' ? 1 : 0;
      const fist = spellGesture === 'fist' || forcedHandPose === 'fist' ? 1 : 0;
      const blue = spellGesture === 'blue' ? 1 : 0;
      const red = redBlend;
      const purple = spellGesture === 'purple' ? 1 : 0;
      const kirinUp = spellGesture === 'kirinCharge' ? 1 : 0;
      const kirinDn = spellGesture === 'kirinDrop' ? 1 : 0;
      const shinraUp = spellGesture === 'shinraCharge' ? 1 : 0;
      const shinraOut = spellGesture === 'shinraPush' ? 1 : 0;
      const babOpen = spellGesture === 'babylonOpen' || spellGesture === 'babylonEa' ? 1 : 0;
      const jceSt = spellGesture === 'jceStance' || spellGesture === 'jceSheath' ? 1 : 0;
      const jceSl = spellGesture === 'jceSlash' ? 1 : 0;
      const susCast = spellGesture === 'susanooCast' ? 1 : 0;
      const domS = isDomShrine ? 1 : 0;
      const domV = isDomVoid ? 1 : 0;
      const sigDr = spellGesture === 'sigilDraw' ? 1 : 0;
      const sigRel = spellGesture === 'sigilRelease' ? 1 : 0;
      const brushSw = sigDr ? Math.sin(performance.now() * 0.0064) : 0;
      const chibakuLift = chibaku && spell !== 'chibakuIdle' ? (spell === 'chibakuClap' ? 0.95 : spell === 'chibakuHold' ? 1.55 : 0.75) : 0;
      const hakiLiftR = hakiSpell ? (spell === 'hakiWalk' ? -0.46 : spell === 'hakiGather' ? 0.78 : spell === 'hakiBurst' ? 0.24 : spell === 'hakiStrike' ? 0.92 : 0) : 0;
      const hakiLiftL = hakiSpell ? (spell === 'hakiWalk' ? -0.38 : spell === 'hakiGather' ? 0.78 : spell === 'hakiBurst' ? 0.34 : spell === 'hakiStrike' ? -0.18 : 0) : 0;
      const gravLiftR = gravSpell ? (spell === 'gravityPress' ? 0.96 : spell === 'gravitySlam' ? 0.42 : spell === 'gravityOrb' ? 0.88 : spell === 'gravityThrow' ? 1.05 : 0) : 0;
      const gravLiftL = gravSpell && spell !== 'gravityIdle' ? -0.42 : 0;
      const railLiftR = railSpell ? (spell === 'railgunCharge' ? 0.48 : spell === 'railgunFire' ? 0.62 : 0) : 0;
      const railLiftL = railSpell && spell !== 'railgunIdle' ? -0.35 : 0;
      const quakeLift=quake && spell!=='quakeIdle' ? (spell==='quakePull' ? .53 : 1.32) : 0;
      const liftR = chibakuLift + hakiLiftR + gravLiftR + railLiftR + quakeLift + open * 0.58 + point * 0.92 + fist * 0.58 + blue * 1.55 + red * 1.24 + purple * 0.60 + kirinUp * 2.45 + kirinDn * 0.45 + shinraUp * 0.72 + shinraOut * 1.45 + babOpen * 1.55 + jceSt * 0.65 + jceSl * 1.65 + susCast * 1.15 + domS * 1.1 + domV * 1.48 + sigDr * (1.72 + brushSw * 0.26) + sigRel * 2.15;
      const liftL = chibakuLift + hakiLiftL + gravLiftL + railLiftL + quakeLift + open * 0.46 + fist * 0.48 + blue * 1.42 + purple * 0.46 + shinraUp * 0.72 + shinraOut * 1.45 + jceSt * 0.58 + susCast * 1.15 + domS * 1.1 + (sigDr || sigRel ? 1.05 : 0);
      if (spell === 'hakiWalk') {
        // 香克斯登船式王者慢走：双臂微张垂于身侧紧握，昂首挺胸，气浪掀动衣摆
        body.rotation.x += 0.065;
        armR.pivot.rotation.z += 0.11;
        armL.pivot.rotation.z -= 0.11;
      }
      if (spell === 'hakiBurst') {
        // 终结解放双臂霸气外展（正 z 右臂外展、负 z 左臂外展，修正原先反号导致双臂内收穿胸）
        body.rotation.x += 0.08;
        armR.pivot.rotation.z += 0.58;
        armL.pivot.rotation.z -= 0.58;
      }
      if (spell === 'chibakuClap') {
        armR.pivot.rotation.z += 0.48;
        armL.pivot.rotation.z -= 0.48;
      }
      if(spell==='quakePull'){
        armR.pivot.rotation.z += 1.04;
        armL.pivot.rotation.z -= 1.04;
      }
      armR.pivot.rotation.x += liftR;
      armR.pivot.rotation.z += point * 0.16 + blue * 0.38 + red * 0.30 + purple * 0.12 + kirinUp * 0.22 - shinraUp * 0.85 - shinraOut * 0.25 + babOpen * 0.18 + jceSt * 0.42 - jceSl * 0.45 - susCast * 0.45 + domS * 0.55 + domV * 0.22 + sigDr * (0.28 + Math.cos(performance.now() * 0.0064) * 0.32) - sigRel * 0.12;
      armR.elbow.rotation.x += point * 0.58 + open * 0.40 + blue * 0.82 + red * 0.72 + purple * 0.44 + kirinUp * 0.18 + kirinDn * 0.35 + shinraOut * 0.25 + babOpen * 0.22 + jceSt * 0.75 + susCast * 0.32 + domS * 0.95 + domV * 0.62 + sigDr * 0.48 + sigRel * 0.22;
      armL.pivot.rotation.x += liftL;
      armL.pivot.rotation.z -= blue * 0.38 + purple * 0.16 + open * 0.08 - shinraUp * 0.85 - shinraOut * 0.25 + jceSt * 0.28 - susCast * 0.45 + domS * 0.55 + (sigDr || sigRel ? 0.38 : 0);
      armL.elbow.rotation.x += open * 0.34 + blue * 0.82 + purple * 0.54 + shinraOut * 0.25 + jceSt * 0.65 + susCast * 0.32 + domS * 0.95 + (sigDr || sigRel ? 0.85 : 0);
      if (parts) {
        breathing += step * 2.1;
        const idle = (1 - groundWalk) * (1 - cast) * (1 - flyBlend);
        body.rotation.y += idle * 0.105;
        body.rotation.z -= idle * 0.026;
        body.position.y += idle * 0.004 * Math.sin(breathing);
        armL.pivot.rotation.z -= idle * 0.073;
        armL.elbow.rotation.x += idle * 0.12;
        legL.pivot.rotation.z = -idle * 0.065 - flyBlend * 0.05;
        legR.pivot.rotation.z = idle * 0.032 + flyBlend * 0.05;
        head.rotation.x = idle * (0.075 + 0.013 * Math.sin(breathing)) - flyBlend * (flySpeed * 0.14 - climbTilt * 0.08);
      }
      if(target.ea){
        const {draw,thrust,pitch,fade}=target.ea;
        const raise=draw*fade;
        body.rotation.y+=.08*raise*(1-thrust);
        armR.pivot.rotation.set(.49+.85*raise+thrust*(.15-.75*pitch),-.31*(1-thrust),.42-.33*thrust);
        armR.elbow.rotation.x=.52+.58*raise-.91*thrust*raise;
        armL.pivot.rotation.z-=.24*raise;
        armL.pivot.rotation.x-=.27*raise;
      }
      settleArm(armR, rightGesture, step);
      settleArm(armL, leftGesture, step);
      iceBend+=((spell==='iceStrike'?1:0)-iceBend)*(1-Math.exp(-step*16));
      iceRaise+=((spell==='iceCharge'?1:0)-iceRaise)*(1-Math.exp(-step*10));
      body.position.z=.96*Math.sin(.63*iceBend);
      if(iceBend+iceRaise>.001){
        body.rotation.x-=iceBend*.63;
        body.position.y+=.96*(1-Math.cos(.63*iceBend))-.29*iceBend;
        armL.pivot.rotation.x+=iceRaise*1.45+iceBend*.54;
        armR.pivot.rotation.z+=iceBend*.54;
        legL.pivot.rotation.x+=iceBend*1.81;
        legL.knee.rotation.x-=iceBend*1.58;
        legR.knee.rotation.x-=iceBend*1.43;
        legR.pivot.rotation.x+=iceBend*.97;
      }
      slamBend+=((spell==='quakeSmash'?1:0)-slamBend)*(1-Math.exp(-step*23));
      slamRaise+=((spell==='quakeRaise'?1:0)-slamRaise)*(1-Math.exp(-step*13));
      if(slamBend+slamRaise>.001){
        const b=slamBend, a=slamRaise, lean=.96*b;
        body.rotation.x-=lean;
        body.rotation.y+=.28*a-.19*b;
        body.position.z+=.96*Math.sin(lean);
        body.position.y+=.96*(1-Math.cos(lean))-.51*b;
        legL.pivot.rotation.x+=2.36*b;
        legL.knee.rotation.x-=1.99*b;
        legR.pivot.rotation.x+=1.15*b;
        legR.knee.rotation.x-=1.87*b;
        armR.pivot.rotation.x=THREE.MathUtils.lerp(armR.pivot.rotation.x,1.97,a);
        armR.elbow.rotation.x=THREE.MathUtils.lerp(armR.elbow.rotation.x,1.16,a);
        armR.pivot.rotation.z+=.62*a;
        armR.pivot.rotation.x=THREE.MathUtils.lerp(armR.pivot.rotation.x,1.06,b);
        armR.elbow.rotation.x*=1-b;
        armL.pivot.rotation.x=THREE.MathUtils.lerp(armL.pivot.rotation.x,.66,a+b);
        armL.pivot.rotation.z-=.61*b;
      }
      // The torso pivots at the origin. Keep its lean centred over the hips.
      const gait=groundWalk*(1-iceBend)*(1-slamBend);
      hipOffset.set(0,.96,0).applyQuaternion(body.quaternion);
      body.position.x=(-hipOffset.x-.025*support-.035*lateral)*gait;
      body.position.z-=hipOffset.z*gait;
      body.position.y+=(.96-hipOffset.y)*gait;
      hipInverse.copy(body.quaternion).invert();
      stepLeg(legL,-1,swing,support,run,gait,drop);
      stepLeg(legR,1,-swing,-support,run,gait,drop);
      if(target.blade)poseSolar(target.blade,(1-groundWalk)*(1-flyBlend),groundWalk,swing,run);
      root.updateMatrixWorld(true);
      armL.handRig.update(dt);
      armR.handRig.update(dt);
      // The simple staff used by the built-in avatar is not a loose prop: its
      // shaft passes through the right palm and follows that hand every frame.
      staffAim.setFromEuler(staffRest.set(-0.10 - (pour ? 0.12 : 0), 0, -0.065 - cast * 0.08));
      armR.handRig.anchor('palm', grip);
      root.worldToLocal(grip);
      if (rightGesture === 'staff') {
        // Follow the actual knuckle line when the arm moves.
        root.getWorldQuaternion(inverseBody).invert();
        shaftAxis.set(-1,0,0).transformDirection(armR.handRig.palm.matrixWorld).applyQuaternion(inverseBody);
        if (shaftAxis.y > .72) staffAim.setFromUnitVectors(yAxis,shaftAxis);
      }
      staff.quaternion.rotateTowards(staffAim, step * 8);
      staffGrip.set(0, STAFF_GRIP_Y, 0).applyQuaternion(staff.quaternion);
      staff.position.copy(grip).sub(staffGrip);
      const billow = flyBlend * (-0.18 - flySpeed * 0.32 + climbTilt * 0.14 + Math.sin(hoverT * (3.2 + flySpeed * 4.5)) * 0.08);
      const hakiBillow = spell === 'hakiWalk' ? -0.22 - 0.08 * Math.sin(hoverT * 5.6) : spell === 'hakiBurst' ? -0.42 : 0;
      tailL.rotation.x = (-0.04 - speed * 0.022 + Math.sin(stride * 1.45 + 0.7) * 0.09 * (0.35 + groundWalk)) * (1 - flyBlend) + billow + hakiBillow;
      tailR.rotation.x = (-0.04 - speed * 0.022 + Math.sin(stride * 1.45) * 0.09 * (0.35 + groundWalk)) * (1 - flyBlend) + billow + flyBlend * Math.sin(hoverT * 3.7 + 0.8) * 0.04 + hakiBillow;
      tailL.rotation.z = (-0.05 - swing * 0.055 * groundWalk) * (1 - flyBlend) - flyBlend * 0.08;
      tailR.rotation.z = (0.05 - swing * 0.055 * groundWalk) * (1 - flyBlend) + flyBlend * 0.08;
      if(character==='dio' && parts){
        // The hip straps are anchored to the waistband on both sides.
        tailL.rotation.set(0,0,0);
        tailR.rotation.set(0,0,0);
      }
      if(!target.blade) head.rotation.y = Math.sin(stride * 0.75) * 0.028 * groundWalk - body.rotation.y;
      head.rotation.z = -body.rotation.z * 0.35;
      blade(target.blade,armR.handRig,armR.hand,armL.handRig,body);
      eaBlade(target.ea,armR.handRig,armR.hand);
      staff.visible = !target.blade && !quake && !chibaku && !hakiSpell && !gravSpell && !railSpell && (!forcedHandPose || forcedHandPose === 'staff') && !(blue || red || purple || isKirin || isShinra || isBabylon || isJce || isSusanoo || isDomain || isSigil);
      if (root.visible && staff.visible) {
        orb.getWorldPosition(lightPos);
        staffLight.position.copy(lightPos);
        staffLight.intensity = 0.55 + cast * 1.7 + kick * 0.8;
      } else {
        staffLight.intensity = 0;
      }
      animateVesper(hoverT, 0, -staff.rotation.z, cast);
      orb.scale.setScalar(1 + cast * 0.5 + kick * 0.2);
    },
  };
}
