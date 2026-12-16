// 完全体·须佐能乎（Complete Body Susanoo）+ 因陀罗之矢（Indra's Arrow）
// 切到 U 键后：
//   - 左键（未开启时）：觉醒 13.5 米高的紫色完全体须佐能乎，玩家驾驭巨型武神自由行走、无限跳翱翔、连按冲刺！
//   - 左键（开启期间）：挥舞 15 米查克拉太刀释放三段连斩，斩出横跨 22 米的紫炎剑气波沿 3D 准星方向劈碎塔楼与大地！
//   - 右键按住 → 松手（开启期间）：须佐左臂拉开雷电大弓凝聚「因陀罗之矢」，松手以超音速沿 3D 准星轰穿远方并爆发 38 米紫蓝雷暴巨爆！
import * as THREE from 'three';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth5 = (t) => { const x = clamp(t, 0, 1); return x * x * x * (x * (x * 6 - 15) + 10); };

// Translucent glowing royal-purple chakra armor shader with upward flame ripples & neon Fresnel rim
function makeChakraMat(coreHex = '#1a063c', rimHex = '#a85cff', opacity = 0.66, blending = THREE.NormalBlending) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending,
    uniforms: {
      uTime: { value: 0 },
      uAlpha: { value: 0 },
      uSurge: { value: 0 },
      uCore: { value: new THREE.Color(coreHex) },
      uRim: { value: new THREE.Color(rimHex) },
      uOpacity: { value: opacity },
    },
    vertexShader: /* glsl */ `
      varying vec3 vN;
      varying vec3 vView;
      varying vec3 vW;
      void main() {
        vN = normalize(normalMatrix * normal);
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        vec4 mv = viewMatrix * w;
        vView = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vN;
      varying vec3 vView;
      varying vec3 vW;
      uniform float uTime;
      uniform float uAlpha;
      uniform float uSurge;
      uniform vec3 uCore;
      uniform vec3 uRim;
      uniform float uOpacity;
      void main() {
        if (uAlpha <= 0.001) discard;
        vec3 n = normalize(vN);
        vec3 v = normalize(vView);
        float ndv = abs(dot(n, v));
        float fres = pow(1.0 - ndv, 2.25);
        float flame = 0.5 + 0.5 * sin(vW.y * 2.2 - uTime * 7.2 + sin(vW.x * 1.9 + vW.z * 1.9) * 1.6);
        float ribs = pow(0.5 + 0.5 * sin(vW.y * 5.8 - uTime * 2.5), 4.0);
        vec3 col = mix(uCore, uRim, clamp(fres * 1.05 + flame * 0.24 + ribs * 0.14, 0.0, 1.0));
        col += vec3(0.74, 0.54, 1.0) * (pow(fres, 3.2) * 0.65 + uSurge * 0.42);
        float a = clamp((0.34 + fres * 0.68 + flame * 0.12) * uOpacity * uAlpha, 0.0, 0.94);
        gl_FragColor = vec4(col * (0.96 + 0.34 * uSurge), a);
      }`,
  });
}

// Crescent purple-flame sword slash wave shader
function makeWaveMat() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uAlpha: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uTime;
      uniform float uAlpha;
      void main() {
        if (uAlpha <= 0.001) discard;
        // Crescent arc across U (0..1) and sharp leading edge across V (0..1)
        float edge = sin(vUv.x * 3.14159265);
        float front = exp(-pow((vUv.y - 0.82) / 0.18, 2.0));
        float tail = smoothstep(0.0, 0.88, vUv.y) * (1.0 - smoothstep(0.88, 1.0, vUv.y));
        float flare = 0.7 + 0.3 * sin(vUv.x * 28.0 - uTime * 24.0);
        vec3 col = mix(vec3(0.45, 0.12, 0.95), vec3(0.92, 0.78, 1.0), front);
        col += vec3(0.45, 0.85, 1.0) * front * flare * 0.55;
        float a = clamp((front * 1.1 + tail * 0.55) * edge * uAlpha, 0.0, 1.0);
        gl_FragColor = vec4(col * 1.65, a);
      }`,
  });
}

// Electric Indra's Arrow lightning spear shader
function makeIndraMat() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uAlpha: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uTime;
      uniform float uAlpha;
      void main() {
        if (uAlpha <= 0.001) discard;
        float arc = 0.5 + 0.5 * sin(vUv.y * 42.0 - uTime * 36.0 + sin(vUv.x * 18.0) * 2.2);
        vec3 col = mix(vec3(0.32, 0.58, 1.0), vec3(0.88, 0.96, 1.0), pow(arc, 2.0));
        col += vec3(0.7, 0.32, 1.0) * (1.0 - arc) * 0.8;
        gl_FragColor = vec4(col * 2.2, uAlpha);
      }`,
  });
}

function makeCrescentGeo() {
  const segs = 28;
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const a = (u - 0.5) * 2.05; // wide sweeping crescent
    const rOut = 9.5;
    const rIn = 4.6 + 2.4 * Math.abs(u - 0.5);
    const s = Math.sin(a), c = Math.cos(a);
    pos.push(s * rIn, 0, c * rIn - rOut * 0.65);
    uv.push(u, 0);
    pos.push(s * rOut, 0, c * rOut - rOut * 0.65);
    uv.push(u, 1);
  }
  for (let i = 0; i < segs; i++) {
    const k = i * 2;
    idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  return geo;
}

export function createSusanoo({ scene, world, fx, fire, ruin, onAreaHit, onOrbHit }) {
  const root = new THREE.Group();
  root.visible = false;
  scene?.add(root);

  const armorMat = makeChakraMat('#1b053f', '#a85aff', 0.66, THREE.NormalBlending);
  const brightMat = makeChakraMat('#340d7e', '#d89eff', 0.78, THREE.NormalBlending);
  const bladeMat = makeChakraMat('#4a14b8', '#f0d8ff', 0.88, THREE.AdditiveBlending);
  const wingMat = makeChakraMat('#1f064d', '#a254ff', 0.56, THREE.NormalBlending);
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffe97d, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const gemMat = new THREE.MeshBasicMaterial({ color: 0x8ef2ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });

  // === Sculpted 13.5m Complete-Body Susanoo Samurai ===
  const titan = new THREE.Group();
  root.add(titan);

  const addPart = (parent, geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.frustumCulled = false;
    m.renderOrder = 9;
    parent.add(m);
    return m;
  };

  // Pelvis & Samurai Tasset Skirt (y = 4.6)
  const hips = new THREE.Group();
  hips.position.y = 4.8;
  titan.add(hips);
  addPart(hips, new THREE.CylinderGeometry(1.55, 1.95, 1.35, 8), armorMat, 0, 0, 0);
  // Layered Samurai tasset plates (草摺)
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + Math.PI / 6;
    addPart(hips, new THREE.BoxGeometry(1.35, 2.2, 0.22), brightMat, Math.sin(a) * 1.85, -1.15, Math.cos(a) * 1.85, -0.22 * Math.cos(a), a, 0.22 * Math.sin(a));
  }

  // Articulated Armored Legs
  function makeLeg(side) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 1.15, 4.5, 0);
    titan.add(pivot);
    addPart(pivot, new THREE.CylinderGeometry(0.68, 0.52, 2.35, 7), armorMat, 0, -1.15, 0);
    addPart(pivot, new THREE.OctahedronGeometry(0.58, 0), brightMat, 0, -2.3, 0.25); // knee plate
    const shin = new THREE.Group();
    shin.position.set(0, -2.35, 0);
    pivot.add(shin);
    addPart(shin, new THREE.CylinderGeometry(0.52, 0.42, 2.25, 7), armorMat, 0, -1.1, 0);
    addPart(shin, new THREE.BoxGeometry(0.85, 0.48, 1.45), brightMat, 0, -2.1, 0.35); // samurai greave foot
    return { pivot, shin };
  }
  const legL = makeLeg(-1);
  const legR = makeLeg(1);

  // Upper Torso (Heroic V-Tapered Samurai Chest + Ribcage + Pauldrons)
  const torso = new THREE.Group();
  torso.position.y = 0.65;
  hips.add(torso);
  addPart(torso, new THREE.CylinderGeometry(2.55, 1.45, 3.65, 8), armorMat, 0, 2.0, 0);
  // Glowing Samurai Chest Plates & Rib Stripes
  addPart(torso, new THREE.BoxGeometry(2.85, 1.6, 1.65), brightMat, 0, 2.7, 0.42, 0.12, 0, 0);
  for (let i = 0; i < 3; i++) {
    addPart(torso, new THREE.TorusGeometry(1.65 + i * 0.26, 0.11, 6, 16, Math.PI * 1.35), brightMat, 0, 0.95 + i * 0.65, 0.25, Math.PI / 2, 0, -Math.PI * 0.175);
  }
  // Massive Layered Samurai Shoulder Pauldrons (大袖肩甲)
  for (const s of [-1, 1]) {
    addPart(torso, new THREE.BoxGeometry(1.9, 0.45, 2.25), brightMat, s * 2.95, 3.65, 0, 0, 0, -s * 0.32);
    addPart(torso, new THREE.BoxGeometry(2.2, 0.42, 2.05), armorMat, s * 3.3, 3.15, 0, 0, 0, -s * 0.55);
    addPart(torso, new THREE.ConeGeometry(0.32, 1.35, 4), brightMat, s * 3.15, 4.2, -0.1, 0, 0, -s * 0.45);
  }

  // Head: Fierce Tengu Samurai Kabuto Helmet + Glowing Forehead Diamond Crystal Chamber
  const head = new THREE.Group();
  head.position.set(0, 4.35, 0.2);
  torso.add(head);
  addPart(head, new THREE.OctahedronGeometry(1.22, 1), armorMat, 0, 0.65, 0);
  // Sweeping Kabuto V-Horns (兜前立)
  for (const s of [-1, 1]) {
    addPart(head, new THREE.ConeGeometry(0.24, 2.55, 4), brightMat, s * 1.05, 1.85, 0.55, 0.25, 0, -s * 0.65);
    addPart(head, new THREE.BoxGeometry(0.42, 0.95, 1.25), armorMat, s * 1.15, 0.45, -0.25, 0, 0, -s * 0.18);
  }
  // Iconic Tengu Long Nose & Chin Guard
  addPart(head, new THREE.ConeGeometry(0.22, 1.1, 5), brightMat, 0, 0.52, 1.32, Math.PI / 2 + 0.15, 0, 0);
  // Fierce Glowing Eyes
  addPart(head, new THREE.BoxGeometry(0.46, 0.14, 0.18), eyeMat, -0.44, 0.72, 1.05, 0, 0, -0.22);
  addPart(head, new THREE.BoxGeometry(0.46, 0.14, 0.18), eyeMat, 0.44, 0.72, 1.05, 0, 0, 0.22);
  // Luminous Forehead Diamond Crystal (眉心晶核)
  const crownGem = addPart(head, new THREE.OctahedronGeometry(0.48, 0), gemMat, 0, 1.32, 0.92);
  crownGem.scale.set(0.85, 1.35, 0.65);

  // Colossal Twin Feathered-Blade Chakra Wings (18m wingspan — broad layered samurai pinions!)
  function makeWing(side) {
    const wing = new THREE.Group();
    wing.position.set(side * 1.75, 3.35, -1.25);
    torso.add(wing);
    // Upper armored wing-spar ridge
    const spar = new THREE.BoxGeometry(4.6, 0.55, 0.34);
    spar.translate(side * 2.1, 0, 0);
    addPart(wing, spar, brightMat, 0, 0.85, -0.2, -0.18, -side * 0.25, side * 0.38);
    // 6 broad layered Tengu samurai blade-feathers
    for (let i = 0; i < 6; i++) {
      const len = 5.4 + (5 - i) * 0.92;
      const w = 1.12 - i * 0.08;
      const feather = new THREE.ConeGeometry(w, len, 4);
      feather.scale(1.0, 1.0, 0.16);
      feather.translate(0, len * 0.48, 0);
      const angZ = -side * (0.72 + i * 0.22);
      const angX = -0.26 - i * 0.05;
      addPart(wing, feather, i % 2 === 0 ? wingMat : brightMat, side * (0.65 + i * 0.42), 1.05 - i * 0.48, -0.25 - i * 0.14, angX, -side * 0.22, angZ);
    }
    return wing;
  }
  const wingL = makeWing(-1);
  const wingR = makeWing(1);

  // Right Arm + 15m Glowing Purple Chakra Odachi Greatsword
  const armR = new THREE.Group();
  armR.position.set(3.25, 3.25, 0.15);
  torso.add(armR);
  addPart(armR, new THREE.CylinderGeometry(0.62, 0.50, 2.75, 7), armorMat, 0.35, -1.25, 0, 0, 0, 0.18);
  const foreR = new THREE.Group();
  foreR.position.set(0.62, -2.55, 0);
  armR.add(foreR);
  addPart(foreR, new THREE.CylinderGeometry(0.52, 0.44, 2.65, 7), brightMat, 0, -1.2, 0.25, -0.22, 0, 0);
  // Colossal 15m Chakra Odachi Greatsword
  const swordGroup = new THREE.Group();
  swordGroup.position.set(0, -2.45, 0.55);
  foreR.add(swordGroup);
  addPart(swordGroup, new THREE.CylinderGeometry(0.16, 0.16, 2.6, 8), armorMat, 0, 0, -0.5, Math.PI / 2, 0, 0); // hilt
  addPart(swordGroup, new THREE.TorusGeometry(0.52, 0.11, 6, 16), brightMat, 0, 0, 0.72); // tsuba guard
  const odachiBlade = new THREE.ConeGeometry(0.56, 13.8, 4);
  odachiBlade.scale(0.28, 1.0, 1.0);
  odachiBlade.rotateX(Math.PI / 2);
  odachiBlade.translate(0, 0, 7.6);
  addPart(swordGroup, odachiBlade, bladeMat, 0, 0, 0);

  // Left Arm + 9m Chakra Thunder Bow + Chargeable Indra's Arrow
  const armL = new THREE.Group();
  armL.position.set(-3.25, 3.25, 0.15);
  torso.add(armL);
  addPart(armL, new THREE.CylinderGeometry(0.62, 0.50, 2.75, 7), armorMat, -0.35, -1.25, 0, 0, 0, -0.18);
  const foreL = new THREE.Group();
  foreL.position.set(-0.62, -2.55, 0);
  armL.add(foreL);
  addPart(foreL, new THREE.CylinderGeometry(0.52, 0.44, 2.65, 7), brightMat, 0, -1.2, 0.25, -0.22, 0, 0);

  // Chakra Thunder Bow mounted on left hand: rotate +90deg around X so when armL raises forward (rx = -PI/2),
  // bowGroup +Z aims STRAIGHT FORWARD along the crosshair and bowArc stands vertically bulging forward!
  const bowGroup = new THREE.Group();
  bowGroup.position.set(0, -2.55, 0.42);
  bowGroup.rotation.x = Math.PI / 2;
  foreL.add(bowGroup);
  const bowArc = addPart(bowGroup, new THREE.TorusGeometry(4.2, 0.24, 8, 28, Math.PI * 1.15), bladeMat, 0, 0, -1.6, 0, -Math.PI / 2, -Math.PI * 0.575);
  bowArc.scale.set(1.0, 1.12, 1.0);
  // Charged Indra's Arrow hovering along bowGroup +Z (points dead-forward when aiming!)
  const indraMat = makeIndraMat();
  const indraShaftGeo = new THREE.CylinderGeometry(0.16, 0.30, 13.5, 8);
  indraShaftGeo.rotateX(Math.PI / 2);
  const indraTipGeo = new THREE.ConeGeometry(0.68, 2.9, 6);
  indraTipGeo.rotateX(Math.PI / 2);
  indraTipGeo.translate(0, 0, 7.8);
  const bowArrow = new THREE.Group();
  bowArrow.add(new THREE.Mesh(indraShaftGeo, indraMat), new THREE.Mesh(indraTipGeo, indraMat));
  // Glowing upper & lower bowstring lines meeting the arrow nock
  const bowStrTop = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 4.9, 6), indraMat);
  bowStrTop.position.set(0, 2.3, -2.6);
  bowStrTop.rotation.x = -0.35;
  const bowStrBot = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 4.9, 6), indraMat);
  bowStrBot.position.set(0, -2.3, -2.6);
  bowStrBot.rotation.x = 0.35;
  bowArrow.add(bowStrTop, bowStrBot);
  bowArrow.visible = false;
  bowGroup.add(bowArrow);

  // Awakening Aura Pillar + Ground Chakra Ring
  const pillarMat = makeChakraMat('#3a0d82', '#d286ff', 0.54, THREE.AdditiveBlending);
  const auraPillar = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 6.2, 26, 20, 1, true), pillarMat);
  auraPillar.position.y = 13;
  auraPillar.visible = false;
  auraPillar.frustumCulled = false;
  root.add(auraPillar);

  // Pool of 6 Crescent Purple Sword Waves (Left-Click Attacks)
  const waveGeo = makeCrescentGeo();
  const waves = [];
  for (let i = 0; i < 6; i++) {
    const mat = makeWaveMat();
    const mesh = new THREE.Mesh(waveGeo, mat);
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.renderOrder = 11;
    root.add(mesh);
    waves.push({ mesh, mat, active: false, pos: V(), vel: V(), dir: V(), life: 0, maxLife: 1.3, hitStep: 0, roll: 0 });
  }

  // Flying Indra's Arrow Projectile + Cataclysmic Lightning Sphere
  const indraProj = new THREE.Group();
  indraProj.add(new THREE.Mesh(indraShaftGeo, indraMat), new THREE.Mesh(indraTipGeo, indraMat));
  indraProj.visible = false;
  root.add(indraProj);

  const indraBoomMat = makeChakraMat('#1b2478', '#8ad8ff', 0.76, THREE.AdditiveBlending);
  const indraBoomSphere = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), indraBoomMat);
  indraBoomSphere.visible = false;
  indraBoomSphere.frustumCulled = false;
  indraBoomSphere.renderOrder = 12;
  root.add(indraBoomSphere);

  const indraRingMat = makeChakraMat('#3c18a8', '#b8e8ff', 0.85, THREE.AdditiveBlending);
  const indraBoomRing = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.09, 10, 40), indraRingMat);
  indraBoomRing.rotation.x = Math.PI / 2;
  indraBoomRing.visible = false;
  indraBoomRing.frustumCulled = false;
  indraBoomRing.renderOrder = 12;
  root.add(indraBoomRing);

  // State
  let phase = 'idle'; // 'idle' | 'awaken' | 'active' | 'indraCharge' | 'dismiss'
  let t = 0;
  let phaseT = 0;
  let alpha = 0;
  let surge = 0;
  let slashT = 0;
  let slashCombo = 0;
  let slashCount = 0;
  let slashCooldown = 0;
  let indraCharge = 0;
  let indraFlying = false;
  let indraPos = V();
  let indraVel = V();
  let indraDir = V(0, 0, -1);
  let indraLife = 0;
  let indraBoomT = -1;
  let indraBoomPos = V();
  let indraBoomWaves = 0;
  let indraFiredCount = 0;
  let titanYaw = 0;
  let strideT = 0;
  let camK = 0;
  let dark = 0;
  let shake = 0;
  let white = 0;
  let heat = 0;
  let fov = 0;

  const camCurEye = V();
  const camCurTgt = V();
  let camInit = false;
  const view = { k: 0, eye: V(), target: V() };
  const post = { on: false, centre: V(), radius: 1, power: 0, time: 0, warp: 0, glow: 0 };
  const light = { x: 0, y: -999, z: 0, power: 0, radius: 28, colour: [1.5, 0.65, 2.8] };
  const shockPost = { at: V(), r: 1, p: 0 };
  const up = V(0, 1, 0), fwd = V(), right = V(), aimDir = V(0, 0, -1), mLook = new THREE.Matrix4();

  function say(what, o) {
    try { api.say?.(what, o); } catch (e) {}
  }

  function spawnSwordWave(origin, dirVec, comboIdx) {
    const slot = waves.find((w) => !w.active) ?? waves[0];
    slot.active = true;
    slot.life = 0;
    slot.maxLife = 1.25;
    slot.hitStep = 0;
    slot.dir.copy(dirVec).normalize();
    slot.pos.copy(origin).addScaledVector(slot.dir, 5.5);
    slot.vel.copy(slot.dir).multiplyScalar(64);
    slot.roll = comboIdx === 0 ? 0.16 : comboIdx === 1 ? -0.34 : Math.PI * 0.48;
    slot.mesh.position.copy(slot.pos);
    mLook.lookAt(slot.pos.clone().add(slot.dir), slot.pos, up);
    slot.mesh.quaternion.setFromRotationMatrix(mLook);
    slot.mesh.rotateZ(slot.roll);
    slot.mesh.scale.setScalar(1.15);
    slot.mesh.visible = true;
  }

  function triggerIndraBoom(pos) {
    indraFlying = false;
    indraProj.visible = false;
    indraBoomT = 0;
    indraBoomWaves = 0;
    indraBoomPos.copy(pos);
    indraBoomSphere.position.copy(pos);
    indraBoomSphere.scale.setScalar(2.0);
    indraBoomSphere.visible = true;
    indraBoomRing.position.copy(pos);
    indraBoomRing.scale.setScalar(2.2);
    indraBoomRing.visible = true;
    white = 0.88;
    shake = 2.1;
    shockPost.at.copy(pos); shockPost.r = 44; shockPost.p = 1.0;
    say('susanooIndraBoom', { p: pos });
  }

  function stepIndraBoom(dt) {
    if (indraBoomT < 0) return;
    indraBoomT += dt;
    const dur = 1.65;
    const u = clamp(indraBoomT / dur, 0, 1);
    const rad = 4 + 34 * smooth5(Math.min(1, u / 0.55));
    indraBoomSphere.scale.setScalar(rad);
    indraBoomMat.uniforms.uTime.value = t;
    indraBoomMat.uniforms.uAlpha.value = (1 - smooth5(clamp((u - 0.35) / 0.65, 0, 1))) * 0.78;
    indraBoomMat.uniforms.uSurge.value = (1 - u) * 0.7;
    indraBoomRing.scale.setScalar(rad * 1.18);
    indraRingMat.uniforms.uTime.value = t;
    indraRingMat.uniforms.uAlpha.value = (1 - smooth5(clamp((u - 0.25) / 0.75, 0, 1))) * 0.95;
    indraRingMat.uniforms.uSurge.value = 1 - u;

    // 12 outward electric-violet shatter waves obliterating a 38m radius!
    const wantW = Math.min(12, Math.floor(indraBoomT / 0.045) + 1);
    while (indraBoomWaves < wantW) {
      const k = indraBoomWaves++;
      if (k === 0) {
        const gy = Math.max(world.ground(indraBoomPos.x, indraBoomPos.z), world.water);
        if (world.digs && world.ground(indraBoomPos.x, indraBoomPos.z) >= world.water) {
          try { world.dig(indraBoomPos.x, indraBoomPos.z, 19, 3.2); } catch (e) {}
        }
        try { ruin?.blast?.(V(indraBoomPos.x, gy + 2, indraBoomPos.z), 30, 6.8); } catch (e) {}
        try { ruin?.heave?.(indraBoomPos.x, indraBoomPos.z, 18, { sods: 42, clods: 96, power: 2.3, up: 1.7 }); } catch (e) {}
        try { fire?.scorch?.(indraBoomPos.x, indraBoomPos.z, 18); fire?.ignite?.(indraBoomPos.x, indraBoomPos.z, 12, 0.85); } catch (e) {}
        onOrbHit?.(indraBoomPos, 28, 4.5);
        onAreaHit?.(indraBoomPos, 36, 7.2, indraDir, 'susanooIndra');
      } else {
        const ang = ((k - 1) / 11) * TAU;
        const rr = 14 + (k % 2) * 12;
        const px = indraBoomPos.x + Math.cos(ang) * rr;
        const pz = indraBoomPos.z + Math.sin(ang) * rr;
        const py = Math.max(world.ground(px, pz), world.water);
        if (world.digs && world.ground(px, pz) >= world.water) {
          try { world.dig(px, pz, 8.5, 1.3); } catch (e) {}
        }
        try { ruin?.blast?.(V(px, py + 1.8, pz), 14, 5.2); } catch (e) {}
        try { ruin?.heave?.(px, pz, 8, { sods: 10, clods: 22, power: 1.5, up: 1.4 }); } catch (e) {}
        for (let q = 0; q < 14; q++) {
          const a2 = Math.random() * TAU, sp = 6 + 18 * Math.random();
          fx?.spawn?.({
            kind: 1, x: px, y: py + 1 + Math.random() * 6, z: pz,
            vx: Math.cos(a2) * sp, vy: 4 + 14 * Math.random(), vz: Math.sin(a2) * sp,
            life: 0.65 + 0.55 * Math.random(), size: [0.09, 0.02],
            colour: q % 2 === 0 ? [0.68, 0.86, 1] : [0.76, 0.36, 1], grav: -8, drag: 0.5,
          });
        }
      }
    }
    Object.assign(light, { x: indraBoomPos.x, y: indraBoomPos.y + 6, z: indraBoomPos.z, power: 3.4 * (1 - u), radius: 52, colour: [1.3, 0.9, 3.2] });
    if (indraBoomT >= dur) {
      indraBoomT = -1;
      indraBoomSphere.visible = false;
      indraBoomRing.visible = false;
    }
  }

  function resetAll() {
    phase = 'idle';
    t = 0; phaseT = 0; alpha = 0; surge = 0; slashT = 0; slashCooldown = 0; indraCharge = 0;
    indraFlying = false; indraBoomT = -1; camK = 0; camInit = false;
    dark = 0; shake = 0; white = 0; heat = 0; fov = 0;
    view.k = 0; post.on = false; shockPost.p = 0; light.power = 0;
    root.visible = false;
    auraPillar.visible = false;
    bowArrow.visible = false;
    indraProj.visible = false;
    indraBoomSphere.visible = false;
    indraBoomRing.visible = false;
    for (const w of waves) { w.active = false; w.mesh.visible = false; }
  }

  const api = {
    say: null,
    get active() { return phase !== 'idle' || indraFlying || indraBoomT >= 0 || waves.some((w) => w.active); },
    get awakened() { return phase === 'awaken' || phase === 'active' || phase === 'indraCharge'; },
    get phase() { return phase; },
    get blocking() { return phase === 'awaken' && phaseT < 0.65; },
    get locked() { return false; }, // Player walks, infinite-jumps, dashes & aims freely inside Susanoo!
    get charge() { return phase === 'indraCharge' ? indraCharge : phase === 'awaken' ? clamp(phaseT / 0.85, 0, 1) : phase === 'active' ? 1 : 0; },
    get dark() { return dark; },
    get shake() { return shake; },
    get white() { return white; },
    get heat() { return heat; },
    get fov() { return fov; },
    get view() { return view; },
    get post() { return post; },
    get light() { return light; },
    get shockPost() { return shockPost; },
    get gesture() {
      if (phase === 'active' || phase === 'awaken' || phase === 'indraCharge') return 'susanooCast';
      return 'susanooIdle';
    },
    get debug() {
      return {
        phase,
        awakened: api.awakened,
        alpha: +alpha.toFixed(2),
        slashCount,
        indraCharge: +indraCharge.toFixed(2),
        indraFiredCount,
        indraFlying,
        indraBoomT: +indraBoomT.toFixed(2),
        camK: +camK.toFixed(2),
      };
    },
    warm() { root.visible = true; },
    cool() { if (!api.active) root.visible = false; },
    awaken(walkerFeet, walkerYaw, camera) {
      root.visible = true;
      phase = 'awaken';
      phaseT = 0;
      surge = 1.0;
      titanYaw = walkerYaw;
      titan.position.copy(walkerFeet);
      titan.rotation.y = titanYaw;
      auraPillar.visible = true;
      auraPillar.position.copy(walkerFeet).setY(walkerFeet.y + 13);
      camCurEye.copy(camera.position);
      camera.getWorldDirection(fwd);
      camCurTgt.copy(camera.position).addScaledVector(fwd, 20);
      camInit = true;
      shake = 1.25;
      white = 0.42;
      // Burst of royal-purple chakra flames around feet
      for (let i = 0; i < 42; i++) {
        const a = Math.random() * TAU, rr = 1.5 + 5.5 * Math.random();
        fx?.spawn?.({
          kind: 1, x: walkerFeet.x + Math.cos(a) * rr, y: walkerFeet.y + 0.5 + Math.random() * 4, z: walkerFeet.z + Math.sin(a) * rr,
          vx: Math.cos(a) * 4, vy: 4 + 12 * Math.random(), vz: Math.sin(a) * 4,
          life: 0.75 + 0.55 * Math.random(), size: [0.11, 0.025], colour: i % 2 === 0 ? [0.76, 0.42, 1] : [0.92, 0.8, 1], drag: 0.7,
        });
      }
      try { ruin?.blast?.(V(walkerFeet.x, walkerFeet.y + 1.5, walkerFeet.z), 9, 2.4); } catch (e) {}
      say('susanooAwaken', { p: walkerFeet });
    },
    slash(walkerFeet, dirVec) {
      if ((phase !== 'active' && phase !== 'awaken') || slashCooldown > 0) return false;
      slashT = 0.52;
      slashCooldown = 0.46;
      const combo = slashCombo;
      slashCombo = (slashCombo + 1) % 3;
      slashCount++;
      surge = 0.85;
      shake = Math.max(shake, 0.65);
      const origin = walkerFeet.clone().setY(walkerFeet.y + 7.2);
      spawnSwordWave(origin, dirVec, combo);
      say('susanooSlash', { p: origin, combo });
      return true;
    },
    beginIndra(walkerFeet) {
      if (phase !== 'active' && phase !== 'awaken') return false;
      phase = 'indraCharge';
      phaseT = 0;
      indraCharge = 0;
      bowArrow.visible = true;
      say('susanooIndraCharge', { p: walkerFeet });
      return true;
    },
    releaseIndra(walkerFeet, dirVec) {
      if (phase !== 'indraCharge') return false;
      bowArrow.visible = false;
      phase = 'active';
      phaseT = 0;
      if (indraCharge < 0.25) {
        indraCharge = 0;
        return false;
      }
      indraFiredCount++;
      indraFlying = true;
      indraLife = 0;
      indraDir.copy(dirVec).normalize();
      indraPos.copy(walkerFeet).setY(walkerFeet.y + 7.8).addScaledVector(indraDir, 4.5);
      indraVel.copy(indraDir).multiplyScalar(118);
      indraProj.position.copy(indraPos);
      mLook.lookAt(indraPos.clone().add(indraDir), indraPos, up);
      indraProj.quaternion.setFromRotationMatrix(mLook);
      indraProj.visible = true;
      indraCharge = 0;
      surge = 1.0;
      shake = 1.1;
      white = 0.45;
      say('susanooIndraFire', { p: indraPos });
      return true;
    },
    dismiss() {
      if (phase === 'idle' || phase === 'dismiss') return;
      phase = 'dismiss';
      phaseT = 0;
      bowArrow.visible = false;
      say('susanooDismiss');
    },
    cancel() {
      if (phase !== 'idle') say('susanooDismiss');
      resetAll();
    },
    update(dt, walker, camera, dirVec) {
      t += dt;
      phaseT += dt;
      slashCooldown = Math.max(0, slashCooldown - dt);
      slashT = Math.max(0, slashT - dt);
      surge = Math.max(0, surge - dt * 1.8);
      shake = Math.max(0, shake - dt * 2.8);
      white = Math.max(0, white - dt * 2.6);
      shockPost.p = Math.max(0, shockPost.p - dt * 2.0);
      light.power = Math.max(0, light.power - dt * 3.5);

      aimDir.copy(dirVec).normalize();

      // Update shaders
      for (const m of [armorMat, brightMat, bladeMat, wingMat, pillarMat]) {
        m.uniforms.uTime.value = t;
        m.uniforms.uAlpha.value = alpha;
        m.uniforms.uSurge.value = surge;
      }
      eyeMat.opacity = alpha * 0.96;
      gemMat.opacity = alpha * 0.92;
      indraMat.uniforms.uTime.value = t;
      indraMat.uniforms.uAlpha.value = indraFlying ? 1.0 : indraCharge;

      // Phase transitions & alpha
      if (phase === 'awaken') {
        const u = clamp(phaseT / 0.85, 0, 1);
        alpha = smooth5(u);
        titan.scale.setScalar(0.55 + 0.45 * alpha);
        auraPillar.visible = u < 0.95;
        auraPillar.scale.set(1.25 - 0.35 * u, 0.6 + 0.6 * u, 1.25 - 0.35 * u);
        pillarMat.uniforms.uAlpha.value = (1 - u) * 0.9;
        dark += (0.28 - dark) * Math.min(1, dt * 4);
        if (phaseT >= 0.85) {
          phase = 'active';
          phaseT = 0;
          auraPillar.visible = false;
          titan.scale.setScalar(1.0);
        }
      } else if (phase === 'active') {
        alpha += (1 - alpha) * Math.min(1, dt * 6);
        dark += (0.24 - dark) * Math.min(1, dt * 3);
      } else if (phase === 'indraCharge') {
        alpha = 1;
        indraCharge = clamp(phaseT / 1.05, 0, 1);
        surge = Math.max(surge, 0.4 + 0.6 * indraCharge);
        dark += (0.65 * indraCharge - dark) * Math.min(1, dt * 4);
        fov += (9 * indraCharge - fov) * Math.min(1, dt * 4);
        bowArrow.visible = true;
        bowArrow.position.set(0, 0, 4.6 - indraCharge * 2.2);
        bowArrow.scale.setScalar(0.62 + 0.42 * indraCharge);
        if (Math.random() < 0.9) {
          const a = Math.random() * TAU, rr = 3.5 * (1 - indraCharge) + 1.2;
          const p = walker.feet;
          fx?.spawn?.({
            kind: 1, x: p.x + Math.cos(a) * rr, y: p.y + 7.6 + (Math.random() - 0.5) * 3, z: p.z + Math.sin(a) * rr,
            vx: -Math.cos(a) * 6, vy: (Math.random() - 0.5) * 3, vz: -Math.sin(a) * 6,
            life: 0.24, size: [0.08, 0.02], colour: [0.68, 0.88, 1], alpha: 0.95,
          });
        }
      } else if (phase === 'dismiss') {
        alpha = Math.max(0, alpha - dt * 2.2);
        dark = Math.max(0, dark - dt * 2.0);
        fov = Math.max(0, fov - dt * 14);
        if (alpha <= 0.01 && !indraFlying && indraBoomT < 0 && !waves.some((w) => w.active)) {
          resetAll();
          return api.debug;
        }
      }

      // Position & animate Susanoo Titan tracking player smoothly!
      if (alpha > 0.01) {
        const f = walker.feet;
        titan.position.lerp(f, 1 - Math.exp(-dt * 18));
        const targetYaw = walker.yaw;
        const dy = Math.atan2(Math.sin(targetYaw - titanYaw), Math.cos(targetYaw - titanYaw));
        titanYaw += dy * (1 - Math.exp(-dt * 10));
        titan.rotation.y = titanYaw;

        const sp = Math.min(1, walker.speed / 6.2);
        strideT += dt * (1.2 + sp * 4.8);
        const airborne = !walker.grounded;
        const walkSw = airborne ? 0 : Math.sin(strideT) * 0.42 * sp;
        legL.pivot.rotation.x = airborne ? -0.35 : walkSw;
        legR.pivot.rotation.x = airborne ? -0.52 : -walkSw;
        legL.shin.rotation.x = airborne ? 0.55 : Math.max(0, -walkSw) * 0.6;
        legR.shin.rotation.x = airborne ? 0.72 : Math.max(0, walkSw) * 0.6;
        hips.position.y = 4.8 + (airborne ? Math.sin(t * 2.6) * 0.25 : Math.abs(Math.sin(strideT)) * 0.22 * sp);

        // Majestic Chakra Wings breathing & flapping when soaring
        const flap = airborne ? Math.sin(t * 5.2) * 0.28 : Math.sin(t * 1.8) * 0.08;
        wingL.rotation.y = 0.24 + flap;
        wingR.rotation.y = -0.24 - flap;

        // Right Arm Greatsword Swing Animation (3-hit combo!)
        if (slashT > 0) {
          const su = 1 - slashT / 0.52;
          const sw = smooth5(su);
          if (slashCombo === 1) {
            // Horizontal right-to-left cleave
            armR.rotation.set(-1.35, -1.1 + sw * 2.35, -0.45);
            foreR.rotation.set(-0.35, 0, 0);
          } else if (slashCombo === 2) {
            // Reverse diagonal slash
            armR.rotation.set(-1.1 - sw * 0.5, 1.25 - sw * 2.4, 0.35);
            foreR.rotation.set(-0.25, 0, 0);
          } else {
            // Overhead vertical mountain-splitter!
            armR.rotation.set(-2.55 + sw * 2.45, 0.15, -0.1);
            foreR.rotation.set(-0.2, 0, 0);
          }
        } else if (phase === 'indraCharge') {
          // Right hand draws the lightning bowstring back
          armR.rotation.set(-1.42, 0.55 + indraCharge * 0.45, -0.25);
          foreR.rotation.set(-0.65, 0.4, 0);
        } else {
          armR.rotation.set(-0.28 + Math.sin(t * 1.6) * 0.06, -0.18, -0.14);
          foreR.rotation.set(-0.42, 0, 0);
        }

        // Left Arm Bow Aiming (armL raises forward so bowGroup +Z aims dead-on along crosshair!)
        if (phase === 'indraCharge') {
          armL.rotation.set(-Math.PI / 2 + clamp(walker.pitch, -0.65, 0.65), 0.14, 0.08);
          foreL.rotation.set(0, 0, 0);
        } else {
          armL.rotation.set(-0.24 + Math.cos(t * 1.5) * 0.06, 0.18, 0.14);
          foreL.rotation.set(-0.38, 0, 0);
        }

        // Crown gem spin + ambient purple chakra sparks
        crownGem.rotation.y = t * 1.8;
        if (Math.random() < 0.75) {
          const a = Math.random() * TAU, rr = 2.2 + 3.5 * Math.random();
          fx?.spawn?.({
            kind: 1, x: f.x + Math.cos(a) * rr, y: f.y + 1.5 + Math.random() * 9.5, z: f.z + Math.sin(a) * rr,
            vx: (Math.random() - 0.5) * 1.4, vy: 2.2 + 3.2 * Math.random(), vz: (Math.random() - 0.5) * 1.4,
            life: 0.45 + 0.35 * Math.random(), size: [0.08, 0.02], colour: [0.76, 0.42, 1], alpha: 0.85,
          });
        }

        Object.assign(light, {
          x: f.x, y: f.y + 8.5, z: f.z,
          power: Math.max(light.power, 1.55 * alpha), radius: 32, colour: [1.55, 0.62, 2.9],
        });
      }

      // Silky Over-the-Shoulder Titan Camera tracking live 360° yaw & pitch!
      const wantCam = api.awakened ? 1 : 0;
      camK += (wantCam - camK) * Math.min(1, dt * (wantCam ? 4.2 : 5.2));
      view.k = smooth5(camK);
      if (view.k > 0.002 && camInit) {
        const sy = Math.sin(walker.yaw), cy = Math.cos(walker.yaw);
        const cp = Math.cos(walker.pitch), sp = Math.sin(walker.pitch);
        // Aim direction from walker yaw & pitch (positive pitch looks down)
        fwd.set(sy * cp, -sp, cy * cp).normalize();
        right.crossVectors(fwd, up);
        if (right.lengthSq() < 1e-4) right.set(1, 0, 0);
        else right.normalize();

        const pivot = walker.feet.clone().setY(walker.feet.y + 9.8);
        const backDist = phase === 'indraCharge' ? 14.5 : 17.5;
        const sideOff = phase === 'indraCharge' ? 3.2 : 4.2;
        const wantEye = pivot.clone()
          .addScaledVector(fwd, -backDist)
          .addScaledVector(right, sideOff);
        wantEye.y = Math.max(world.ground(wantEye.x, wantEye.z) + 2.2, wantEye.y + 2.8);
        const wantTgt = pivot.clone().addScaledVector(fwd, 36);

        const damp = 1 - Math.exp(-dt * 10.5);
        camCurEye.lerp(wantEye, damp);
        camCurTgt.lerp(wantTgt, damp);
        view.eye.copy(camCurEye);
        view.target.copy(camCurTgt);
      }

      // Update Crescent Sword Waves (Left-Click Attacks)
      for (const w of waves) {
        if (!w.active) continue;
        w.life += dt;
        w.pos.addScaledVector(w.vel, dt);
        w.mesh.position.copy(w.pos);
        const u = clamp(w.life / w.maxLife, 0, 1);
        w.mesh.scale.setScalar(1.15 + u * 1.1);
        w.mat.uniforms.uTime.value = t;
        w.mat.uniforms.uAlpha.value = (1 - smooth5(clamp((u - 0.55) / 0.45, 0, 1))) * 0.96;

        // Carve destruction continuously as the giant purple crescent wave sweeps forward!
        const floor = Math.max(world.ground(w.pos.x, w.pos.z), world.water);
        const nearGround = w.pos.y <= floor + 6.5;
        const hitRuin = Boolean(ruin?.touches?.(w.pos, 3.8));
        if ((nearGround || hitRuin) && w.life > w.hitStep * 0.085) {
          w.hitStep++;
          const py = Math.max(w.pos.y, floor + 0.8);
          if (world.digs && nearGround && world.ground(w.pos.x, w.pos.z) >= world.water) {
            try { world.dig(w.pos.x, w.pos.z, 6.2, 1.35); } catch (e) {}
          }
          try { ruin?.blast?.(V(w.pos.x, py, w.pos.z), 10.5, 4.4); } catch (e) {}
          if (nearGround) {
            try { ruin?.heave?.(w.pos.x, w.pos.z, 6.5, { sods: 8, clods: 18, power: 1.4, up: 1.3 }); } catch (e) {}
            try { fire?.scorch?.(w.pos.x, w.pos.z, 5.5); fire?.ignite?.(w.pos.x, w.pos.z, 4.2, 0.7); } catch (e) {}
          }
          onOrbHit?.(V(w.pos.x, py, w.pos.z), 9.5, 2.5);
          onAreaHit?.(V(w.pos.x, py, w.pos.z), 11, 3.8, w.dir, 'susanooSlash');
          if (w.hitStep === 1) say('susanooWaveHit', { p: w.pos });
        }
        if (Math.random() < 0.85) {
          fx?.spawn?.({
            kind: 1, x: w.pos.x + (Math.random() - 0.5) * 6, y: w.pos.y + (Math.random() - 0.5) * 2.5, z: w.pos.z + (Math.random() - 0.5) * 6,
            vx: -w.dir.x * 5, vy: 1 + 4 * Math.random(), vz: -w.dir.z * 5,
            life: 0.35, size: [0.09, 0.02], colour: [0.82, 0.48, 1], alpha: 0.9,
          });
        }
        if (w.life >= w.maxLife) {
          w.active = false;
          w.mesh.visible = false;
        }
      }

      // Update Flying Indra's Arrow Projectile
      if (indraFlying) {
        indraLife += dt;
        indraPos.addScaledVector(indraVel, dt);
        indraProj.position.copy(indraPos);
        indraProj.rotation.z += dt * 16;
        for (let i = 0; i < 3; i++) {
          fx?.spawn?.({
            kind: 1, x: indraPos.x + (Math.random() - 0.5) * 1.5, y: indraPos.y + (Math.random() - 0.5) * 1.5, z: indraPos.z + (Math.random() - 0.5) * 1.5,
            vx: -indraDir.x * 10 + (Math.random() - 0.5) * 4, vy: (Math.random() - 0.5) * 4, vz: -indraDir.z * 10 + (Math.random() - 0.5) * 4,
            life: 0.32, size: [0.12, 0.025], colour: i % 2 === 0 ? [0.72, 0.92, 1] : [0.78, 0.42, 1], alpha: 0.95,
          });
        }
        const floor = Math.max(world.ground(indraPos.x, indraPos.z), world.water);
        if (indraPos.y <= floor + 0.8 || ruin?.touches?.(indraPos, 1.8) || indraLife >= 1.6) {
          if (indraPos.y < floor) indraPos.y = floor;
          triggerIndraBoom(indraPos);
        }
      }

      stepIndraBoom(dt);
      return api.debug;
    },
  };

  return api;
}
