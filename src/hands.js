import { createEaBlade } from './ea-blade.js';
import { createSolarBlade } from './solar-blade.js';
import * as THREE from 'three';
import { createHandRig, HAND_FINGER_NAMES, HAND_POSES } from './hand-rig.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

function skinMaterial(colour, roughness = 0.76) {
  return new THREE.MeshPhysicalMaterial({
    color: colour,
    roughness,
    metalness: 0,
    emissive: colour,
    emissiveIntensity: 0.10,
    sheen: 0.08,
    sheenRoughness: 0.82,
    sheenColor: new THREE.Color(0xffd8c2),
  });
}

function addMesh(geo, material, parent, x, y, z, sx = 1, sy = 1, sz = 1, outline = true) {
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set(x, y, z);
  mesh.scale.set(sx, sy, sz);
  parent.add(mesh);
  if (outline) {
    const edge = new THREE.Mesh(geo, addMesh.ink);
    edge.scale.setScalar(1.02);
    edge.renderOrder = 1;
    mesh.add(edge);
  }
  return mesh;
}

export function createHands() {
  const group = new THREE.Group();
  group.visible = false;

  const materials = {
    skin: skinMaterial(0xd69874, 0.79),
    skinLight: skinMaterial(0xe4a780, 0.74),
    skinDark: skinMaterial(0xae7055, 0.86),
    nail: skinMaterial(0xe4b598, 0.56),
  };
  const cloth = skinMaterial(0x211426, 0.9);
  const clothLight = skinMaterial(0x471b32, 0.84);
  const magenta = skinMaterial(0xb5354b, 0.58);
  const gold = new THREE.MeshStandardMaterial({ color: 0xc99d42, roughness: 0.42, metalness: 0.34 });
  addMesh.ink = new THREE.MeshBasicMaterial({ color: 0x090710, side: THREE.BackSide });

  function makeHand(side) {
    const root = new THREE.Group();
    root.scale.setScalar(0.74);
    const rig = createHandRig({ side, scale: 1, materials, outlineMaterial: addMesh.ink, detail: true });
    root.add(rig.root);
    rig.setMirrored(true);

    const sleeve=addMesh(new THREE.CylinderGeometry(0.045, 0.06, 0.33, 18), cloth, rig.forearm, 0, -0.23, 0, 1.02, 1, 0.86);
    addMesh(new THREE.CylinderGeometry(0.052, 0.045, 0.082, 18), clothLight, rig.forearm, 0, -0.045, 0);
    addMesh(new THREE.TorusGeometry(0.047, 0.006, 8, 28), gold, rig.forearm, 0, -0.009, 0).rotation.x = Math.PI / 2;
    addMesh(new THREE.TorusGeometry(0.049, 0.0035, 6, 26), magenta, rig.forearm, 0, -0.096, 0).rotation.x = Math.PI / 2;
    return { side, root, rig, sleeve, angles: new THREE.Euler(), target: new THREE.Quaternion() };
  }

  const left = makeHand(-1), right = makeHand(1);
  group.add(left.root, right.root);
  const blade=createSolarBlade(group,true);
  const eaBlade=createEaBlade(group,true);

  const POSES = {
    idle: {
      left: { pos: [-0.205, -0.265, -0.69], rot: [-0.2, 0.42, -0.08] },
      right: { pos: [0.205, -0.262, -0.69], rot: [-0.2, -0.42, 0.08] },
    },
    open: {
      left: { pos: [-0.18, -0.225, -0.64], rot: [-0.14, 0.50, -0.08] },
      right: { pos: [0.18, -0.225, -0.64], rot: [-0.14, -0.50, 0.08] },
    },
    fist: {
      left: { pos: [-0.185, -0.235, -0.65], rot: [-0.51, 2.18, -0.18] },
      right: { pos: [0.185, -0.235, -0.65], rot: [-0.51, -2.18, 0.18] },
    },
    point: {
      left: { pos: [-0.2, -0.27, -0.69], rot: [-0.18, 0.46, -0.08] },
      right: { pos: [0.115, -0.16, -0.56], rot: [-0.1, 0.08, 0.035] },
    },
    blue: {
      left: { pos: [-0.17, -0.225, -0.64], rot: [-0.26, 2.26, -0.18] },
      right: { pos: [0.17, -0.22, -0.64], rot: [-0.26, -2.26, 0.18] },
    },
    red: {
      left: { pos: [-0.225, -0.285, -0.67], rot: [-0.2, 0.42, -0.08] },
      right: { pos: [0.13, -0.095, -0.5], rot: [0.005, 0.055, -0.02] },
    },
    redReturn: {
      left: { pos: [-0.22, -0.278, -0.675], rot: [-0.2, 0.42, -0.08] },
      right: { pos: [0.165, -0.17, -0.59], rot: [-0.06, -0.18, 0.025] },
    },
    redIdle: {
      left: { pos: [-0.22, -0.278, -0.675], rot: [-0.2, 0.42, -0.08] },
      right: { pos: [0.205, -0.262, -0.69], rot: [-0.2, -0.42, 0.08] },
    },
    purple: {
      left: { pos: [-0.085, -0.215, -0.61], rot: [-0.21, 2.17, -0.18] },
      right: { pos: [0.085, -0.215, -0.61], rot: [-0.21, -2.17, 0.18] },
    },
    kirinCharge: {
      left: { pos: [-0.22, -0.285, -0.68], rot: [-0.2, 0.42, -0.08] },
      right: { pos: [0.175, -0.155, -0.56], rot: [0.26, 2.66, -0.10] },
    },
    kirinDrop: {
      left: { pos: [-0.22, -0.285, -0.68], rot: [-0.2, 0.42, -0.08] },
      right: { pos: [0.155, -0.255, -0.58], rot: [0.76, 2.74, -0.08] },
    },
    kirinIdle: {
      left: { pos: [-0.22, -0.28, -0.68], rot: [-0.2, 0.42, -0.08] },
      right: { pos: [0.195, -0.275, -0.67], rot: [0.18, 2.52, -0.08] },
    },
    quakeIdle: {
      left:{pos:[-.25,-.29,-.64],rot:[-.3,2.35,-.28]},
      right:{pos:[.25,-.29,-.64],rot:[-.3,-2.35,.28]},
    },
    quakeReach: {
      left:{pos:[-.285,-.024,-.59],rot:[.21,-2.82,.28]},
      right:{pos:[.285,-.024,-.59],rot:[.21,2.82,-.28]},
    },
    quakeGrip: {
      left:{pos:[-.202,-.012,-.57],rot:[-.44,2.33,-.22]},
      right:{pos:[.202,-.012,-.57],rot:[-.44,-2.33,.22]},
    },
    quakeRaise: {
      left:{pos:[-.245,-.174,-.67],rot:[-.62,2.42,-.46]},
      right:{pos:[.218,.012,-.60],rot:[-.41,-2.45,.48]},
    },
    quakeSmash: {
      left:{pos:[-.31,-.21,-.63],rot:[-.65,2.31,-.5]},
      right:{pos:[.079,-.116,-.69],rot:[-.67,-2.54,.14]},
    },
    quakePull: {
      left:{pos:[-.335,-.127,-.59],rot:[-.88,2.08,-.59]},
      right:{pos:[.335,-.127,-.59],rot:[-.88,-2.08,.59]},
    },
    shinraIdle: {
      left: { pos: [-0.20, -0.265, -0.65], rot: [0.22, -2.62, 0.08] },
      right: { pos: [0.20, -0.265, -0.65], rot: [0.22, 2.62, -0.08] },
    },
    shinraCharge: {
      left: { pos: [-0.24, -0.21, -0.58], rot: [0.34, -2.84, 0.22] },
      right: { pos: [0.24, -0.21, -0.58], rot: [0.34, 2.84, -0.22] },
    },
    shinraPush: {
      left: { pos: [-0.175, -0.17, -0.50], rot: [0.68, -2.96, 0.14] },
      right: { pos: [0.175, -0.17, -0.50], rot: [0.68, 2.96, -0.14] },
    },
    babylonIdle: {
      left: { pos: [-0.23, -0.285, -0.68], rot: [-0.2, 0.42, -0.08] },
      right: { pos: [0.195, -0.265, -0.66], rot: [0.20, 2.58, -0.08] },
    },
    babylonOpen: {
      left: { pos: [-0.22, -0.27, -0.66], rot: [-0.18, 0.42, -0.08] },
      right: { pos: [0.175, -0.145, -0.54], rot: [0.36, 2.74, -0.12] },
    },
    babylonEa: {
      left: { pos: [-0.23, -0.28, -0.68], rot: [-0.2, 0.42, -0.08] },
      right: { pos: [0.14, -0.17, -0.52], rot: [0.46, 2.72, -0.06] },
    },
    jceIdle: {
      left: { pos: [-0.19, -0.25, -0.62], rot: [0.18, -2.54, 0.10] },
      right: { pos: [0.19, -0.25, -0.62], rot: [0.18, 2.54, -0.10] },
    },
    jceStance: {
      left: { pos: [-0.14, -0.24, -0.56], rot: [0.28, -2.42, 0.22] },
      right: { pos: [0.06, -0.22, -0.54], rot: [0.34, 2.48, -0.24] },
    },
    jceSlash: {
      left: { pos: [-0.21, -0.26, -0.64], rot: [0.18, -2.62, 0.12] },
      right: { pos: [0.22, -0.15, -0.52], rot: [0.58, 2.84, -0.22] },
    },
    jceSheath: {
      left: { pos: [-0.13, -0.23, -0.55], rot: [0.30, -2.38, 0.24] },
      right: { pos: [-0.02, -0.21, -0.53], rot: [0.36, 2.38, -0.28] },
    },
    susanooIdle: {
      left: { pos: [-0.21, -0.26, -0.64], rot: [0.20, -2.58, 0.10] },
      right: { pos: [0.21, -0.26, -0.64], rot: [0.20, 2.58, -0.10] },
    },
    susanooCast: {
      left: { pos: [-0.22, -0.20, -0.58], rot: [0.32, -2.76, 0.18] },
      right: { pos: [0.22, -0.20, -0.58], rot: [0.32, 2.76, -0.18] },
    },
    domainIdle: {
      left: { pos: [-0.20, -0.27, -0.64], rot: [0.22, -2.56, 0.10] },
      right: { pos: [0.20, -0.27, -0.64], rot: [0.22, 2.56, -0.10] },
    },
    domainShrineCharge: {
      left: { pos: [-0.044, -0.17, -0.47], rot: [0.36, -1.94, 0.22] },
      right: { pos: [0.044, -0.17, -0.47], rot: [0.36, 1.94, -0.22] },
    },
    domainShrineLive: {
      left: { pos: [-0.036, -0.16, -0.45], rot: [0.38, -1.88, 0.24] },
      right: { pos: [0.036, -0.16, -0.45], rot: [0.38, 1.88, -0.24] },
    },
    domainVoidCharge: {
      left: { pos: [-0.24, -0.34, -0.68], rot: [0.16, -2.5, 0.08] },
      right: { pos: [0.08, -0.12, -0.48], rot: [0.38, 2.52, -0.12] },
    },
    domainVoidLive: {
      left: { pos: [-0.24, -0.36, -0.68], rot: [0.14, -2.5, 0.08] },
      right: { pos: [0.06, -0.10, -0.46], rot: [0.42, 2.48, -0.10] },
    },
    sigilIdle: {
      left: { pos: [-0.17, -0.22, -0.56], rot: [0.32, -2.36, 0.16] },
      right: { pos: [0.17, -0.19, -0.54], rot: [0.34, 2.52, -0.16] },
    },
    sigilDraw: {
      left: { pos: [-0.14, -0.17, -0.50], rot: [0.44, -2.18, 0.24] },
      right: { pos: [0.12, -0.11, -0.46], rot: [0.48, 2.42, -0.18] },
    },
    sigilRelease: {
      left: { pos: [-0.18, -0.18, -0.52], rot: [0.38, -2.32, 0.20] },
      right: { pos: [0.08, -0.06, -0.42], rot: [0.62, 2.66, -0.12] },
    },
    chibakuIdle: {
      left: { pos: [-0.20, -0.26, -0.64], rot: [0.22, -2.60, 0.08] },
      right: { pos: [0.20, -0.26, -0.64], rot: [0.22, 2.60, -0.08] },
    },
    chibakuClap: {
      left: { pos: [-0.044, -0.17, -0.47], rot: [0.36, -1.94, 0.22] },
      right: { pos: [0.044, -0.17, -0.47], rot: [0.36, 1.94, -0.22] },
    },
    chibakuHold: {
      left: { pos: [-0.21, -0.16, -0.54], rot: [0.42, -2.74, 0.16] },
      right: { pos: [0.21, -0.16, -0.54], rot: [0.42, 2.74, -0.16] },
    },
    chibakuDrop: {
      left: { pos: [-0.18, -0.24, -0.48], rot: [0.64, -2.86, 0.14] },
      right: { pos: [0.18, -0.24, -0.48], rot: [0.64, 2.86, -0.14] },
    },
    hakiIdle: {
      left: { pos: [-0.21, -0.27, -0.64], rot: [0.18, -2.56, 0.08] },
      right: { pos: [0.21, -0.27, -0.64], rot: [0.18, 2.56, -0.08] },
    },
    hakiWalk: {
      left: { pos: [-0.25, -0.30, -0.60], rot: [0.22, -2.62, 0.14] },
      right: { pos: [0.25, -0.30, -0.60], rot: [0.22, 2.62, -0.14] },
    },
    hakiGather: {
      left: { pos: [-0.16, -0.22, -0.54], rot: [0.32, -2.30, 0.24] },
      right: { pos: [0.16, -0.22, -0.54], rot: [0.32, 2.30, -0.24] },
    },
    hakiBurst: {
      left: { pos: [-0.27, -0.25, -0.52], rot: [0.34, -2.74, 0.26] },
      right: { pos: [0.27, -0.25, -0.52], rot: [0.34, 2.74, -0.26] },
    },
    hakiStrike: {
      left: { pos: [-0.24, -0.28, -0.66], rot: [0.16, -2.45, 0.10] },
      right: { pos: [0.10, -0.15, -0.44], rot: [0.62, 2.74, -0.12] },
    },
    gravityIdle: {
      left: { pos: [-0.22, -0.28, -0.66], rot: [0.18, -2.56, 0.08] },
      right: { pos: [0.20, -0.26, -0.64], rot: [0.20, 2.58, -0.08] },
    },
    gravityPress: {
      left: { pos: [-0.25, -0.32, -0.68], rot: [0.14, -2.48, 0.10] },
      right: { pos: [0.14, -0.10, -0.46], rot: [-1.15, -0.15, 0.14] },
    },
    gravitySlam: {
      left: { pos: [-0.26, -0.34, -0.68], rot: [0.14, -2.48, 0.10] },
      right: { pos: [0.14, -0.24, -0.48], rot: [-1.42, -0.12, 0.10] },
    },
    gravityOrb: {
      left: { pos: [-0.24, -0.30, -0.66], rot: [0.18, -2.52, 0.08] },
      right: { pos: [0.13, -0.15, -0.48], rot: [-0.25, -0.22, 0.14] },
    },
    gravityThrow: {
      left: { pos: [-0.25, -0.30, -0.66], rot: [0.18, -2.50, 0.10] },
      right: { pos: [0.11, -0.16, -0.40], rot: [-0.45, -0.12, 0.08] },
    },
    railgunIdle: {
      left: { pos: [-0.22, -0.28, -0.66], rot: [0.18, -2.56, 0.08] },
      right: { pos: [0.18, -0.22, -0.60], rot: [-0.08, 0.12, 0.04] },
    },
    railgunCharge: {
      left: { pos: [-0.24, -0.30, -0.68], rot: [0.16, -2.50, 0.08] },
      right: { pos: [0.11, -0.11, -0.46], rot: [0.02, 0.06, -0.02] },
    },
    railgunFire: {
      left: { pos: [-0.25, -0.30, -0.68], rot: [0.16, -2.50, 0.08] },
      right: { pos: [0.11, -0.08, -0.54], rot: [0.22, 0.06, -0.02] },
    },
  };

  let active = false, clock = 0, poseName = 'idle';

  function shapeFingers(hand, key, charge, flutter) {
    const oneHandPose = key === 'red' || key === 'redReturn' || key === 'redIdle' || key === 'kirinCharge' || key === 'kirinDrop' || key === 'kirinIdle' || key === 'babylonIdle' || key === 'babylonOpen' || key === 'babylonEa' || key === 'domainVoidCharge' || key === 'domainVoidLive';
    const pose = oneHandPose && hand.side < 0 ? HAND_POSES.idle : HAND_POSES[key] ?? HAND_POSES.idle;
    for (const name of HAND_FINGER_NAMES) {
      const base = pose.fingers[name] ?? HAND_POSES.idle.fingers[name];
      const amount = name === 'pinky' ? 1.035 : 1;
      const curls = base.map((v, i) => v * amount + Math.sin(clock * (2.8 + i * 0.22) + name.length) * (0.008 + 0.025 * charge) * flutter);
      const spread = pose.spread ?? 0;
      hand.rig.setFinger(name, curls, spread, false);
    }
    hand.rig.setThumb(pose.thumb, pose.thumbBase, false);
  }

  function blendHand(hand, pose, key, charge, push, dt) {
    const oneHandPose = key === 'red' || key === 'redReturn' || key === 'redIdle' || key === 'kirinCharge' || key === 'kirinDrop' || key === 'kirinIdle' || key === 'babylonIdle' || key === 'babylonOpen' || key === 'babylonEa' || key === 'domainVoidCharge' || key === 'domainVoidLive';
    const poseKey = oneHandPose && hand.side < 0 ? 'idle' : key;
    const k = 1 - Math.exp(-dt * (key==='quakeSmash'?24:14));
    hand.root.position.lerp(V(pose.pos[0], pose.pos[1], pose.pos[2]), k);
    hand.target.setFromEuler(hand.angles.set(...pose.rot));
    hand.root.quaternion.slerp(hand.target,k);
    const grip = hand.side<0 && (key==='quakeRaise'||key==='quakeSmash')?'open':key==='quakeReach'?'open':key==='quakeIdle'?'idle':key.startsWith('quake')?'fist':key==='chibakuClap'?'domainShrineCharge':key==='chibakuHold'?'open':key==='chibakuDrop'?'fist':key==='chibakuIdle'?'idle':key==='hakiWalk'?'fist':key==='hakiGather'?'fist':key==='hakiBurst'?'fist':key==='hakiStrike'?(hand.side>0?'fist':'open'):key==='hakiIdle'?'idle':key==='gravityPress'||key==='gravitySlam'||key==='gravityOrb'||key==='gravityThrow'?(hand.side>0?'open':'idle'):key==='gravityIdle'?'idle':key==='railgunCharge'||key==='railgunFire'?(hand.side>0?'point':'idle'):key==='railgunIdle'?'idle':poseKey;
    hand.rig.setPose(grip);
    if(grip!=='solarGrip') shapeFingers(hand, grip, charge, 1);
    hand.rig.update(dt);

  }

  return {
    group,
    get visible() { return group.visible; },
    show(on) {
      if (active === on) return;
      active = on;
      group.visible = on;
    },
    pose(key, charge = 0, kick = 0, dt = 1 / 60, motion) {
      eaBlade(null);
      if(poseName==='solar' || poseName==='babylonEa'){
        left.rig.root.quaternion.identity();
        right.rig.root.quaternion.identity();
        for(const hand of [left,right]){
          hand.rig.forearm.quaternion.identity();
          hand.sleeve.scale.y=1;
          hand.sleeve.position.y=-.23;
        }
        for(const hand of [left,right])hand.rig.wristSkin.quaternion.identity();
      }
      if(motion?.kind==='ea' && key==='babylonEa'){
        blade(null);
        group.visible=active=true;
        poseName=key;
        left.root.visible=false;
        right.root.quaternion.identity();
        right.rig.setPose('solarGrip');
        right.rig.update(dt);
        eaBlade(motion,right.rig,right.rig.root);
        const elbow=group.localToWorld(V(.46,-.43,-.14));
        const local=right.rig.root.worldToLocal(elbow);
        const length=local.length()-.065;
        right.rig.forearm.quaternion.setFromUnitVectors(V(0,-1,0),local.normalize());
        right.rig.wristSkin.quaternion.copy(right.rig.forearm.quaternion);
        right.sleeve.scale.y=length/.33;
        right.sleeve.position.y=-.065-length/2;
        return;
      }
      if(motion && (key==='solar'||String(key).startsWith('jce'))){
        group.visible=active=true;poseName='solar';left.root.visible=true;
        for(const hand of [left,right]){
          blendHand(hand,{pos:[0,0,0],rot:[0,0,0]},'solarGrip',0,0,dt);
          hand.root.quaternion.identity();
        }
        blade(motion,right.rig,right.rig.root,left.rig);
        if(motion.ice)for(const hand of [left,right]){
          // Anchor the elbow outside the view as the wrist crosses the screen.
          const elbow=group.localToWorld(new THREE.Vector3(hand.side*.44,-.43,-.12));
          const local=hand.rig.root.worldToLocal(elbow);
          const length=local.length()-.065;
          hand.rig.forearm.quaternion.setFromUnitVectors(new THREE.Vector3(0,-1,0),local.normalize());
          hand.rig.wristSkin.quaternion.copy(hand.rig.forearm.quaternion);
          hand.sleeve.scale.y=length/.33;
          hand.sleeve.position.y=-.065-length/2;
        }
        return;
      }
      blade(null);
      const wanted = POSES[key];
      if (!wanted) {
        group.visible = false;
        active = false;
        poseName = 'idle';
        return;
      }
      group.visible = active = true;
      poseName = key;
      left.root.visible = !(key === 'red' || key === 'redReturn' || key === 'redIdle' || key === 'kirinCharge' || key === 'kirinDrop' || key === 'kirinIdle' || key === 'domainVoidCharge' || key === 'domainVoidLive' || key === 'gravityPress' || key === 'gravitySlam' || key === 'gravityOrb' || key === 'gravityThrow' || key === 'gravityIdle');
      clock += dt;
      const draw = Math.min(1, Math.max(0, charge));
      const push = Math.min(1, Math.max(0, kick));
      const beat = Math.sin(clock * 2.35), beat2 = Math.cos(clock * 1.8), flutter = 0.6 + 0.4 * draw;
      const leftTarget = { pos: [...wanted.left.pos], rot: [...wanted.left.rot] };
      const rightTarget = { pos: [...wanted.right.pos], rot: [...wanted.right.rot] };
      if (key === 'blue') {
        const near = draw * 0.012;
        leftTarget.pos[0] += near + beat * 0.006;
        rightTarget.pos[0] -= near - beat * 0.006;
        leftTarget.pos[1] += beat2 * 0.005;
        rightTarget.pos[1] -= beat2 * 0.005;
        leftTarget.rot[2] += Math.sin(clock * 7.2) * draw * 0.035;
        rightTarget.rot[2] -= Math.sin(clock * 7.2) * draw * 0.035;
      } else if (key === 'red') {
        leftTarget.pos[0] += Math.sin(clock * 2.1) * 0.003;
        leftTarget.rot[2] += Math.sin(clock * 3.2) * 0.018 * (0.5 + draw);
        rightTarget.pos[2] -= push * 0.038;
        rightTarget.pos[1] += push * 0.018;
        rightTarget.rot[0] -= push * 0.2;
        rightTarget.rot[2] += beat * 0.012;
      } else if (key === 'redReturn') {
        rightTarget.pos[1] -= push * 0.012;
        rightTarget.rot[0] += push * 0.16;
      } else if (key === 'purple') {
        const orbit = clock * (1.15 + draw * 0.9);
        leftTarget.pos[0] += Math.cos(orbit) * 0.009;
        leftTarget.pos[1] += Math.sin(orbit) * 0.007;
        rightTarget.pos[0] -= Math.cos(orbit) * 0.009;
        rightTarget.pos[1] -= Math.sin(orbit) * 0.007;
        leftTarget.rot[1] += Math.sin(orbit) * 0.1;
        rightTarget.rot[1] -= Math.sin(orbit) * 0.1;
      } else if (key === 'kirinCharge') {
        rightTarget.pos[1] += 0.045 * draw + Math.sin(clock * 29) * 0.004 * (0.4 + draw);
        rightTarget.pos[0] += Math.cos(clock * 34) * 0.003 * (0.4 + draw);
        rightTarget.rot[0] += 0.12 * draw;
      } else if (key === 'kirinDrop') {
        rightTarget.pos[1] -= 0.045;
        rightTarget.pos[2] -= 0.03;
      } else if (key === 'shinraCharge') {
        const spreadOut = draw * 0.055;
        leftTarget.pos[0] -= spreadOut;
        rightTarget.pos[0] += spreadOut;
        leftTarget.pos[1] += draw * 0.03 + beat * 0.004;
        rightTarget.pos[1] += draw * 0.03 - beat * 0.004;
      } else if (key === 'shinraPush') {
        leftTarget.pos[2] -= 0.045;
        rightTarget.pos[2] -= 0.045;
      } else if (key === 'sigilDraw') {
        // Stylish live figure-8 sword-finger calligraphy brush sweep in mid-air!
        rightTarget.pos[0] += Math.sin(clock * 6.4) * 0.088;
        rightTarget.pos[1] += Math.sin(clock * 12.8) * 0.048 + draw * 0.02;
        rightTarget.pos[2] += Math.cos(clock * 6.4) * 0.025;
        rightTarget.rot[2] -= Math.cos(clock * 6.4) * 0.28;
        leftTarget.pos[1] += beat * 0.008;
      } else if (key === 'sigilRelease') {
        rightTarget.pos[1] += 0.035;
        rightTarget.pos[2] -= 0.055;
      } else if (key === 'chibakuClap') {
        leftTarget.pos[1] += beat * 0.004;
        rightTarget.pos[1] += beat * 0.004;
      } else if (key === 'chibakuHold') {
        leftTarget.pos[1] += 0.025 * draw + beat * 0.005;
        rightTarget.pos[1] += 0.025 * draw - beat * 0.005;
      } else if (key === 'chibakuDrop') {
        leftTarget.pos[1] -= 0.04;
        rightTarget.pos[1] -= 0.04;
      } else if (key === 'hakiWalk') {
        const sway = Math.sin(clock * 3.2) * 0.008;
        const pulse = Math.pow(draw, 3.0) * 0.012;
        leftTarget.pos[1] += sway - pulse;
        rightTarget.pos[1] -= sway + pulse;
        leftTarget.pos[0] -= pulse * 1.4;
        rightTarget.pos[0] += pulse * 1.4;
      } else if (key === 'hakiGather') {
        const tremble = Math.sin(clock * 34) * 0.004 * (0.35 + draw);
        leftTarget.pos[0] += tremble;
        rightTarget.pos[0] -= tremble;
        leftTarget.pos[1] -= draw * 0.015;
        rightTarget.pos[1] -= draw * 0.015;
      } else if (key === 'hakiBurst') {
        leftTarget.pos[0] -= 0.045;
        rightTarget.pos[0] += 0.045;
        leftTarget.pos[2] -= 0.03;
        rightTarget.pos[2] -= 0.03;
      } else if (key === 'hakiStrike') {
        rightTarget.pos[2] -= 0.055;
      } else if (key === 'gravityPress') {
        rightTarget.pos[1] -= draw * 0.065;
        rightTarget.rot[0] += draw * 0.26;
      } else if (key === 'gravitySlam') {
        rightTarget.pos[1] -= 0.075;
        rightTarget.pos[2] -= 0.035;
      } else if (key === 'gravityOrb') {
        rightTarget.pos[0] += Math.sin(clock * 26) * 0.003 * (0.3 + draw);
        rightTarget.pos[1] += Math.cos(clock * 22) * 0.003 * (0.3 + draw);
      } else if (key === 'gravityThrow') {
        rightTarget.pos[2] -= 0.055;
      } else if (key === 'railgunCharge') {
        rightTarget.pos[0] += Math.sin(clock * 42) * 0.002 * (0.3 + draw);
        rightTarget.pos[1] += Math.cos(clock * 38) * 0.002 * (0.3 + draw);
      } else if (key === 'railgunFire') {
        rightTarget.pos[2] += 0.055;
        rightTarget.pos[1] += 0.025;
      }
      blendHand(left, leftTarget, key, draw, push, dt);
      blendHand(right, rightTarget, key, draw, push, dt);
      const t = clock;
      left.root.position.y += Math.sin(t * 1.55) * 0.0012;
      right.root.position.y += Math.sin(t * 1.55 + 1.3) * 0.0012;
    },
    anchor(side, name, out = V()) {
      return (side === 'left' || side < 0 ? left : right).rig.anchor(name, out);
    },
    palm(side, out = V()) { return this.anchor(side, 'palm', out); },
    indexTip(side, out = V()) { return this.anchor(side, 'indexTip', out); },
    get debug() {
      return {
        visible: group.visible,
        pose: poseName,
        left: left.rig.debug,
        right: right.rig.debug,
      };
    },
  };
}
