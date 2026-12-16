// Hollow Purple: two opposed forces are held between the palms, folded into
// one violet core, and then driven along the crosshair. The path is not a
// painted line: every stretch of travel asks the physics world to erase what
// it crosses and opens a real furrow in the ground.
import * as THREE from 'three';
import { createField } from './limitless.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (t) => {
  t = clamp(t, 0, 1);
  return t * t * (3 - 2 * t);
};

const CHARGE_TIME = 1.65;
const MAX_FLIGHT = 82;
const WORK_STEP = 1.15;
const GASH_STEP = 3.4;
const AREA_STEP = 6.5;
const WISP_POINTS = 20;

const CORE_VERTEX = /* glsl */ `
  varying vec3 vN;
  varying vec3 vW;
  varying vec3 vL;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vN = normalize(mat3(modelMatrix) * normal);
    vW = world.xyz;
    vL = normalize(position);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const CORE_FRAGMENT = /* glsl */ `
  uniform float uPower;
  uniform float uTime;
  uniform float uMerge;
  varying vec3 vN;
  varying vec3 vW;
  varying vec3 vL;

  void main() {
    vec3 eye = normalize(cameraPosition - vW);
    float face = clamp(dot(normalize(vN), eye), 0.0, 1.0);
    float rim = pow(1.0 - face, 2.15);
    float bands = 0.5 + 0.5 * sin(
      vL.y * 31.0 - uTime * 15.0 + sin(vL.x * 17.0 + uTime * 5.0) * 2.8
    );
    float veins = smoothstep(
      0.55,
      0.98,
      0.5 + 0.5 * sin(vL.x * 24.0 + vL.z * 19.0 - uTime * 11.0)
    );
    float fold = smoothstep(
      0.45,
      0.95,
      0.5 + 0.5 * sin((vL.y + vL.z * 0.35) * 18.0 + uTime * 7.0)
    );
    vec3 dark = vec3(0.018, 0.002, 0.065);
    vec3 violet = vec3(1.34, 0.095, 2.45);
    vec3 blue = vec3(0.055, 0.5, 2.45);
    vec3 red = vec3(2.55, 0.055, 0.04);
    vec3 white = vec3(2.85, 1.62, 3.65);
    vec3 col = mix(dark, violet, smoothstep(0.035, 0.84, face));
    col += mix(blue, red, bands) * (0.055 + 0.17 * uMerge);
    col += violet * (bands * 0.22 + fold * 0.32) * (0.35 + 0.65 * uMerge);
    col += white * pow(rim, 4.0) * (0.34 + 0.28 * veins);
    col += white * veins * fold * 0.34 * uMerge;
    float alpha = clamp((0.36 + 0.31 * face + 0.16 * bands) * uPower, 0.0, 0.92);
    gl_FragColor = vec4(col * uPower, alpha);
  }
`;

const TRAIL_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const TRAIL_FRAGMENT = /* glsl */ `
  uniform float uPower;
  uniform float uTime;
  varying vec2 vUv;
  void main() {
    float edge = smoothstep(0.0, 0.18, vUv.x) * (1.0 - smoothstep(0.82, 1.0, vUv.x));
    float tail = pow(max(vUv.y, 0.0), 1.65);
    float pulse = 0.74 + 0.26 * sin(vUv.y * 52.0 - uTime * 22.0);
    float alpha = edge * tail * pulse * uPower;
    vec3 col = mix(vec3(0.28, 0.04, 0.95), vec3(3.2, 1.05, 4.8), tail);
    gl_FragColor = vec4(col, alpha);
  }
`;

export function createPurple({
  world,
  fx,
  ruin,
  scene,
  camera,
  handAt,
  isThird,
  heard,
}) {
  const up = V(0, 1, 0);
  const right = V(1, 0, 0);
  const forward = V(0, 0, -1);
  const palmL = V();
  const palmR = V();
  const handMid = V();
  const centre = V();
  const aimDir = V(0, 0, -1);
  const flightStart = V();
  const flightPos = V();
  const flightTarget = V();
  const impactAt = V();
  const tangent = V();
  const side = V();
  const lastGround = V();
  const localHit = V();
  const localDir = V();

  const light = { x: 0, y: -999, z: 0, power: 0, radius: 1, colour: [1.8, 0.35, 3.2] };
  const shockView = { x: 0, z: 0, r: 1, power: 0 };
  const lensCentre = V();
  const lensView = { on: false, centre: lensCentre, radius: 0.2, power: 0, pull: 0, reach: 4 };
  const history = [];
  const cueCounts = Object.create(null);
  const pathPoints = [];
  const pathHits = [];
  const hitSectors = new Set();

  const group = new THREE.Group();
  group.visible = false;
  group.frustumCulled = false;
  scene?.add(group);
  const field = createField(group, 2, 23);
  const azure = createField(group, 0, 12), scarlet = createField(group, 1, 12);
  const facing = new THREE.Quaternion();

  const coreMaterial = new THREE.ShaderMaterial({
    uniforms: {
      uPower: { value: 0 },
      uTime: { value: 0 },
      uMerge: { value: 0 },
    },
    vertexShader: CORE_VERTEX,
    fragmentShader: CORE_FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });

  const core = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 26), coreMaterial);
  core.frustumCulled = false;
  core.renderOrder = 14;
  group.add(core);

  const inner = new THREE.Mesh(
    new THREE.SphereGeometry(1, 28, 18),
    new THREE.MeshBasicMaterial({
      color: 0xf4e8ff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    }),
  );
  inner.frustumCulled = false;
  inner.renderOrder = 15;
  group.add(inner);

  const shell = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1, 3),
    new THREE.MeshBasicMaterial({
      color: 0xd08cff,
      wireframe: true,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    }),
  );
  shell.frustumCulled = false;
  shell.renderOrder = 12;
  group.add(shell);

  const blueOrb = new THREE.Mesh(
    new THREE.SphereGeometry(1, 28, 18),
    new THREE.MeshBasicMaterial({
      color: 0x3c9dff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    }),
  );
  blueOrb.frustumCulled = false;
  blueOrb.renderOrder = 13;
  group.add(blueOrb);

  const redOrb = new THREE.Mesh(
    new THREE.SphereGeometry(1, 28, 18),
    new THREE.MeshBasicMaterial({
      color: 0xff2d16,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    }),
  );
  redOrb.frustumCulled = false;
  redOrb.renderOrder = 13;
  group.add(redOrb);

  const blueHalo = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1, 2),
    new THREE.MeshBasicMaterial({
      color: 0x2b85ff,
      wireframe: true,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    }),
  );
  blueHalo.frustumCulled = false;
  blueHalo.renderOrder = 11;
  group.add(blueHalo);

  const redHalo = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1, 2),
    new THREE.MeshBasicMaterial({
      color: 0xff3b1a,
      wireframe: true,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    }),
  );
  redHalo.frustumCulled = false;
  redHalo.renderOrder = 11;
  group.add(redHalo);

  const rings = [];
  for (let i = 0; i < 6; i++) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1, i < 3 ? 0.026 : 0.016, 8, 96),
      new THREE.MeshBasicMaterial({
        color: i % 2 ? 0xff5a3b : i === 0 ? 0xf7ecff : 0x9b55ff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
    );
    ring.frustumCulled = false;
    ring.renderOrder = 10;
    group.add(ring);
    rings.push(ring);
  }

  function makeWisp(color) {
    const positions = new Float32Array(WISP_POINTS * 3);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const material = new THREE.LineBasicMaterial({
      color,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    const line = new THREE.Line(geometry, material);
    line.frustumCulled = false;
    line.renderOrder = 13;
    group.add(line);
    return { line, positions, geometry, material };
  }

  const blueWisps = [];
  const redWisps = [];
  for (let i = 0; i < 4; i++) {
    blueWisps.push(makeWisp(i === 0 ? 0xd6efff : 0x4fa5ff));
    redWisps.push(makeWisp(i === 0 ? 0xffd7c8 : 0xff3d22));
  }

  const contactRing = new THREE.Mesh(
    new THREE.TorusGeometry(1, 0.034, 8, 96),
    new THREE.MeshBasicMaterial({
      color: 0xffd9ff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    }),
  );
  contactRing.frustumCulled = false;
  contactRing.renderOrder = 16;
  group.add(contactRing);

  const collisionDisc = new THREE.Mesh(
    new THREE.RingGeometry(0.2, 1, 80, 1),
    new THREE.MeshBasicMaterial({
      color: 0xf2c7ff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    }),
  );
  collisionDisc.frustumCulled = false;
  collisionDisc.renderOrder = 15;
  group.add(collisionDisc);

  const trail = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.ShaderMaterial({
      uniforms: { uPower: { value: 0 }, uTime: { value: 0 } },
      vertexShader: TRAIL_VERTEX,
      fragmentShader: TRAIL_FRAGMENT,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    }),
  );
  trail.visible = false;
  trail.frustumCulled = false;
  trail.renderOrder = 8;
  scene?.add(trail);

  let phase = 'idle';
  let phaseTime = 0;
  let holdTime = 0;
  let charge = 0;
  let merge = 0;
  let power = 0;
  let viewThird = false;
  let handSource = 'pending';
  let flightLength = 1;
  let flightTravelled = 0;
  let maxDistance = 0;
  let workTravelled = 0;
  let gashTravelled = 0;
  let areaTravelled = 0;
  let workSerial = 0;
  let pathSerial = 0;
  let firedSerial = 0;
  let impactSerial = 0;
  let eventSerial = 0;
  let erased = 0;
  let buildingHits = 0;
  let groundCuts = 0;
  let shakeNow = 0;
  let lastChargeCue = -1;
  let mergedCue = false;
  let mergeFlash = 0;
  let lastImpact = null;
  let handlers = null;
  let flightFormation = 0;

  function mark(what, data = {}) {
    eventSerial++;
    const point = data.point ?? centre;
    history.push({
      n: eventSerial,
      what,
      phase,
      x: +point.x.toFixed(3),
      y: +point.y.toFixed(3),
      z: +point.z.toFixed(3),
      charge: +charge.toFixed(3),
      merge: +merge.toFixed(3),
      ...data,
    });
    if (history.length > 80) history.shift();
  }

  function cue(what, data = {}) {
    cueCounts[what] = (cueCounts[what] ?? 0) + 1;
    mark(what, data);
    try { heard?.(what, data); } catch (e) { /* the visual continues without sound */ }
  }

  function cameraBasis() {
    right.set(1, 0, 0).applyQuaternion(camera.quaternion);
    up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    forward.set(0, 0, -1).applyQuaternion(camera.quaternion);
  }

  function readHands() {
    cameraBasis();
    viewThird = Boolean(isThird?.());
    let leftOK = false;
    let rightOK = false;
    try {
      const left = handAt?.('left', palmL, 'palm');
      const rightHand = handAt?.('right', palmR, 'palm');
      leftOK = Boolean(left && Number.isFinite(palmL.x) && palmL.lengthSq() > 0.0001);
      rightOK = Boolean(rightHand && Number.isFinite(palmR.x) && palmR.lengthSq() > 0.0001);
    } catch (e) {
      leftOK = false;
      rightOK = false;
    }
    if (!leftOK || !rightOK) {
      const base = camera.position.clone()
        .addScaledVector(forward, viewThird ? 0.92 : 0.69)
        .addScaledVector(up, viewThird ? -0.02 : -0.19);
      palmL.copy(base).addScaledVector(right, -0.17);
      palmR.copy(base).addScaledVector(right, 0.17);
      handSource = 'camera-fallback';
    } else {
      handSource = viewThird ? 'third-palm-pair' : 'first-palm-pair';
    }
    handMid.copy(palmL).add(palmR).multiplyScalar(0.5);
    // From behind the player the torso sits directly between the eye and the
    // palm midpoint, so raise the visible core just above the hands while
    // keeping the charge source anchored to the actual palms.
    centre.copy(handMid)
      .addScaledVector(forward, viewThird ? 0.12 : 0.035)
      .addScaledVector(up, viewThird ? 1.22 : 0.075);
  }

  function setVisible(on) {
    group.visible = on;
    trail.visible = on && (phase === 'flight' || phase === 'impact');
  }

  function clearTrail() {
    trail.visible = false;
    trail.position.copy(centre);
    trail.scale.set(0.001, 0.001, 0.001);
    trail.material.uniforms.uPower.value = 0;
  }

  function hideFusionLayers() {
    for (const wisp of blueWisps) wisp.line.visible = false;
    for (const wisp of redWisps) wisp.line.visible = false;
    contactRing.visible = false;
    collisionDisc.visible = false;
  }

  function setLens(at, radius, strength, pull, reach) {
    lensCentre.copy(at);
    lensView.on = strength > 0.001;
    lensView.radius = radius;
    lensView.power = strength;
    lensView.pull = pull;
    lensView.reach = reach;
  }

  function clearLens() {
    lensView.on = false;
    lensView.power = 0;
    lensView.pull = 0;
  }

  function lensRadius(at, factor, cap) {
    return clamp(camera.position.distanceTo(at) * factor, 0.04, cap);
  }

  function safeNumber(value, fallback = 0) {
    return Number.isFinite(value) ? value : fallback;
  }

  function spawnChargeParticles(c, dt) {
    cameraBasis();
    const n = (12 + 26 * c) * dt;
    for (let q = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); q > 0; q--) {
      const a = Math.random() * Math.PI * 2;
      const spread = 0.025 + 0.09 * Math.random() + c * 0.03;
      const speed = 1.8 + 4.6 * Math.random() + c * 3.8;
      const blue = Math.random() < 0.48;
      const sourceX = blue ? palmL.x : palmR.x;
      const sourceY = blue ? palmL.y : palmR.y;
      const sourceZ = blue ? palmL.z : palmR.z;
      const start = 0.22 + Math.random() * 0.55;
      const px = mix(sourceX, centre.x, start) + Math.cos(a) * spread;
      const py = mix(sourceY, centre.y, start) + Math.sin(a) * spread * 0.74;
      const pz = mix(sourceZ, centre.z, start) + fx.rnd(spread * 0.55);
      fx.spawn({
        kind: Math.random() < 0.22 ? 5 : Math.random() < 0.5 ? 3 : 1,
        x: px,
        y: py,
        z: pz,
        vx: (centre.x - px) * speed * 0.58 + Math.cos(a) * speed * 0.16,
        vy: (centre.y - py) * speed * 0.58 + Math.sin(a) * speed * 0.16,
        vz: (centre.z - pz) * speed * 0.58 + Math.cos(a * 0.7) * speed * 0.12,
        life: 0.18 + Math.random() * 0.34,
        size: Math.random() < 0.24 ? [0.009, 0.004] : [0.008 + c * 0.004, 0.003],
        colour: blue
          ? [0.22 + c * 0.32, 0.62 + c * 0.25, 2.4 + c * 1.2]
          : [2.7 + c * 1.0, 0.08 + c * 0.28, 0.035 + c * 0.18],
        grav: 0,
        drag: 0.7,
        rot: Math.random() * 6.283,
        spin: fx.rnd(8),
      });
    }
  }

  function spawnReleaseParticles() {
    for (let i = 0; i < 84; i++) {
      const a = Math.random() * Math.PI * 2;
      const rr = 0.035 + Math.random() * 0.34;
      const sp = 7 + Math.random() * (18 + charge * 18);
      const colour = i % 5 === 0
        ? [4.6, 2.2, 5.4]
        : i % 3 === 0
          ? [1.0 + Math.random() * 1.5, 0.18, 0.08]
          : [0.35, 0.5 + Math.random() * 0.6, 2.6 + Math.random() * 1.8];
      fx.spawn({
        kind: i % 7 === 0 ? 5 : i % 4 === 0 ? 3 : 1,
        x: centre.x + fx.rnd(rr),
        y: centre.y + fx.rnd(rr),
        z: centre.z + fx.rnd(rr),
        vx: aimDir.x * sp + Math.cos(a) * sp * 0.34,
        vy: aimDir.y * sp + Math.sin(a) * sp * 0.34,
        vz: aimDir.z * sp + Math.cos(a * 0.8) * sp * 0.34,
        life: 0.22 + Math.random() * 0.45,
        size: [0.028 + Math.random() * 0.052, 0.01],
        colour,
        drag: 1.2,
        rot: Math.random() * 6.283,
        spin: fx.rnd(12),
      });
    }
  }

  function spawnPathBurst(count, at, wide = 2.5) {
    const n = Math.max(0, Math.floor(count));
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const rr = Math.random() * wide;
      const sp = 3 + Math.random() * 13;
      fx.spawn({
        kind: i % 6 === 0 ? 5 : i % 3 === 0 ? 3 : 1,
        x: at.x + Math.cos(a) * rr,
        y: at.y + Math.sin(a) * rr * 0.62,
        z: at.z + Math.sin(a) * rr,
        vx: -aimDir.x * (7 + Math.random() * 9) + Math.cos(a) * sp,
        vy: 1 + Math.random() * 7 + Math.sin(a) * sp * 0.55,
        vz: -aimDir.z * (7 + Math.random() * 9) + Math.sin(a) * sp,
        life: 0.34 + Math.random() * 0.7,
        size: i % 6 === 0 ? [0.026, 0.008] : [0.045 + Math.random() * 0.09, 0.022],
        colour: i % 5 === 0
          ? [4.0, 1.55, 5.0]
          : i % 2
            ? [0.22, 0.55, 2.7]
            : [1.9, 0.08, 2.8],
        grav: -3,
        drag: 0.8,
        rot: Math.random() * 6.283,
        spin: fx.rnd(12),
      });
    }
  }

  function spawnMergeCollision() {
    for (let i = 0; i < 46; i++) {
      const a = Math.random() * Math.PI * 2;
      const y = Math.random() * 2 - 1;
      const flat = Math.sqrt(Math.max(0, 1 - y * y));
      const speed = 1.2 + Math.random() * 4;
      fx.spawn({
        kind: i % 7 === 0 ? 5 : i % 3 === 0 ? 3 : 1,
        x: centre.x + Math.cos(a) * 0.08,
        y: centre.y + y * 0.07,
        z: centre.z + Math.sin(a) * 0.08,
        vx: Math.cos(a) * flat * speed,
        vy: y * speed,
        vz: Math.sin(a) * flat * speed,
        life: 0.18 + Math.random() * 0.32,
        size: i % 7 === 0 ? [0.026, 0.007] : [0.009 + Math.random() * 0.012, 0.004],
        colour: i % 3 === 0
          ? [0.4, 0.7, 2.8]
          : i % 3 === 1
            ? [2.8, 0.12, 0.08]
            : [3.2, 1.5, 4.2],
        drag: 1.4,
        grav: 0,
        rot: Math.random() * 6.283,
        spin: fx.rnd(10),
      });
    }
  }

  function updateWisps(list, side, spread, c, m) {
    for (let i = 0; i < list.length; i++) {
      const wisp = list[i];
      const strand = i / list.length;
      for (let j = 0; j < WISP_POINTS; j++) {
        const t = j / (WISP_POINTS - 1);
        const ease = t * t * (3 - 2 * t);
        const angle = phaseTime * (4.2 + 2.8 * c) + strand * 6.283 + t * 9.2;
        const radius = mix(0.035, 0.012, m) * (1 - t) + 0.004;
        const x = mix(side * spread, side * 0.025, ease) + Math.cos(angle) * radius;
        const y = Math.sin(angle) * radius
          + Math.sin(t * Math.PI * 2 + phaseTime * 2.2 + strand * 3.1) * mix(0.05, 0.012, m);
        const z = Math.cos(angle * 0.7) * radius * 0.45;
        const k = j * 3;
        wisp.positions[k] = x;
        wisp.positions[k + 1] = y;
        wisp.positions[k + 2] = z;
      }
      wisp.geometry.attributes.position.needsUpdate = true;
      wisp.line.visible = c > 0.015;
      wisp.line.scale.setScalar(1);
      wisp.material.opacity = (0.08 + 0.5 * c) * (1 - 0.32 * m);
    }
  }

  function inspectPathPoint(point, radius, direction) {
    workSerial++;
    let removed = 0;
    let hit = false;
    try {
      hit = Boolean(ruin?.touches?.(point, radius * 1.08));
      if (hit) buildingHits++;
      if (hit && workSerial % 4 === 0) {
        ruin?.blast?.(point, radius * 1.16, 0.9 + 0.7 * charge);
      }
      removed = Number(ruin?.erase?.(point, radius * 0.94)) || 0;
      erased += removed;
    } catch (e) {
      hit = false;
      removed = 0;
    }

    let hitTree = null;
    for (let i = 1; i < (world.trees?.length ?? 0); i++) {
      const tree = world.trees[i];
      if (!tree?.clumps?.length) continue;
      if (tree.clumps.some(([x, y, z, r]) => (
        Math.hypot(x - point.x, y - point.y, z - point.z) < r + radius
      ))) {
        hitTree = tree;
        break;
      }
    }
    const treeHit = Boolean(hitTree);
    if (treeHit) buildingHits++;
    if (hitTree) {
      hitTree.burnt = Math.max(hitTree.burnt ?? 0, 0.96);
      hitTree.burning = 0;
      hitTree.shake = Math.max(hitTree.shake ?? 0, 1);
      try { world.treeChanged?.(hitTree); } catch (e) { /* optional tree feedback */ }
    }

    if (hit || treeHit || removed > 0) {
      const cell = `${Math.floor(point.x / 7)},${Math.floor(point.z / 7)}`;
      let freshSector = false;
      if (!hitSectors.has(cell)) {
        hitSectors.add(cell);
        freshSector = true;
        pathHits.push({
          x: +point.x.toFixed(2),
          y: +point.y.toFixed(2),
          z: +point.z.toFixed(2),
          distance: +flightTravelled.toFixed(2),
          building: hit,
          tree: treeHit,
          removed,
        });
      }
      spawnPathBurst(freshSector ? 11 : 4, point, Math.max(1.1, radius * 0.62));
    }

    if (!hit && !treeHit && removed <= 0 && workSerial % 5 === 0) {
      spawnPathBurst(3, point, Math.max(1.0, radius * 0.56));
    }
    if ((hit || treeHit) && removed === 0) {
      cue('purplePath', {
        point: point.clone(),
        radius,
        removed,
        building: hit,
        tree: treeHit,
      });
    }
    if (removed > 0 && workSerial % 2 === 0) {
      cue('purplePath', { point: point.clone(), radius, removed, building: hit, tree: treeHit });
    }

    if (handlers?.onOrbHit) {
      try {
        handlers.onOrbHit(point, radius * 0.38, 1.7 + charge * 2.1, direction);
      } catch (e) { /* optional cross-spell hit */ }
    }
  }

  function cutGround(from, to, radius) {
    if (!world.gash || pathPoints.length < 2) return;
    const a = Math.max(world.ground(from.x, from.z), world.water);
    const b = Math.max(world.ground(to.x, to.z), world.water);
    if (a <= world.water + 0.05 && b <= world.water + 0.05) return;
    const pts = pathPoints.slice(-7).map(([x, , z]) => [x, z]);
    const width = Math.max(1.05, radius * 0.62);
    const depth = 0.75 + charge * 1.35;
    let made = 0;
    try {
      made = Number(world.gash(pts, width, depth, {
        lip: 0.1 + depth * 0.08,
        small: 2,
        later: true,
      })) || 0;
    } catch (e) {
      made = 0;
    }
    if (made > 0) {
      groundCuts += 1;
      cue('purplePath', { point: to.clone(), radius: width, ground: true });
    }
    if (ruin?.heave) {
      try {
        ruin.heave(to.x, to.z, width * 1.2, {
          sods: 3,
          clods: 7,
          power: 0.38 + charge * 0.45,
          up: 0.75,
        });
      } catch (e) { /* optional physics */ }
    }
  }

  function flushTrail() {
    if (pathPoints.length < 2) {
      clearTrail();
      return;
    }
    const a = pathPoints[Math.max(0, pathPoints.length - 2)];
    const b = pathPoints[pathPoints.length - 1];
    tangent.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    if (tangent.lengthSq() < 1e-8) {
      trail.visible = false;
      return;
    }
    tangent.normalize();
    const tail = Math.max(3, Math.min(20, flightTravelled * 0.52));
    const widthAxis = V().crossVectors(tangent, camera.position.clone().sub(flightPos));
    if (widthAxis.lengthSq() < 1e-6) widthAxis.crossVectors(tangent, up);
    widthAxis.normalize();
    const face = V().crossVectors(widthAxis, tangent).normalize();
    trail.quaternion.setFromRotationMatrix(
      new THREE.Matrix4().makeBasis(widthAxis, tangent, face),
    );
    trail.position.copy(flightPos).addScaledVector(tangent, -tail * 0.5);
    const width = (1.1 + charge * 1.25) * 2 * (0.48 + 0.52 * flightFormation);
    trail.scale.set(width, tail, 1);
    trail.material.uniforms.uPower.value = 0.72 * (0.3 + 0.7 * flightFormation);
    trail.material.uniforms.uTime.value = phaseTime;
    trail.visible = flightFormation > 0.62;
  }

  function startCharge() {
    phase = 'charge';
    phaseTime = 0;
    holdTime = 0;
    charge = 0;
    merge = 0;
    power = 0.18;
    pathPoints.length = 0;
    pathHits.length = 0;
    hitSectors.clear();
    flightTravelled = 0;
    workTravelled = 0;
    gashTravelled = 0;
    areaTravelled = 0;
    flightFormation = 0;
    lastChargeCue = -1;
    mergedCue = false;
    mergeFlash = 0;
    shakeNow = 0;
    shockView.power = 0;
    readHands();
    setVisible(true);
    clearTrail();
    cue('purpleChargeStart', { point: centre, third: viewThird, source: handSource });
  }

  function release(aimPoint, aimDirection) {
    cameraBasis();
    readHands();
    aimDir.copy(aimDirection);
    if (!Number.isFinite(aimDir.x) || aimDir.lengthSq() < 1e-5) camera.getWorldDirection(aimDir);
    aimDir.normalize();

    flightStart.copy(centre);
    flightPos.copy(centre);
    // The generic aim point may already be the first wall it met. Trace the
    // Purple ray itself and stop only where it actually enters the terrain.
    let groundEnd = MAX_FLIGHT;
    let last = 0;
    for (let t = 0.8; t <= MAX_FLIGHT; t += 0.55 + t * 0.018) {
      const x = flightStart.x + aimDir.x * t;
      const y = flightStart.y + aimDir.y * t;
      const z = flightStart.z + aimDir.z * t;
      const floor = Math.max(world.ground(x, z), world.water);
      if (y <= floor + 0.24) {
        let lo = last;
        let hi = t;
        for (let i = 0; i < 7; i++) {
          const mid = (lo + hi) * 0.5;
          const mx = flightStart.x + aimDir.x * mid;
          const my = flightStart.y + aimDir.y * mid;
          const mz = flightStart.z + aimDir.z * mid;
          if (my <= Math.max(world.ground(mx, mz), world.water) + 0.24) hi = mid;
          else lo = mid;
        }
        groundEnd = hi;
        break;
      }
      last = t;
    }
    flightLength = clamp(safeNumber(groundEnd, MAX_FLIGHT), 7.5, MAX_FLIGHT);
    maxDistance = flightLength;
    flightTarget.copy(flightStart).addScaledVector(aimDir, flightLength);
    pathPoints.length = 0;
    pathPoints.push(flightPos.toArray());
    lastGround.copy(flightPos);
    flightTravelled = 0;
    workTravelled = 0;
    gashTravelled = 0;
    areaTravelled = 0;
    flightFormation = 0;
    erased = 0;
    buildingHits = 0;
    groundCuts = 0;
    lastImpact = null;
    phase = 'flight';
    phaseTime = 0;
    power = 1.25 + 0.9 * charge;
    shakeNow = 0.75 + 0.55 * charge;
    firedSerial++;
    setVisible(true);
    spawnReleaseParticles();
    cue('purpleRelease', {
      point: flightStart.clone(),
      target: flightTarget.clone(),
      charge,
      merge,
      third: viewThird,
      source: handSource,
    });
    cue('purpleFlight', { point: flightStart.clone(), charge });
  }

  function beginImpact() {
    phase = 'impact';
    phaseTime = 0;
    impactAt.copy(flightPos);
    const floor = Math.max(world.ground(impactAt.x, impactAt.z), world.water);
    impactAt.y = Math.max(impactAt.y, floor + 0.55);
    centre.copy(impactAt);
    power = 2.2 + 0.8 * charge;
    shakeNow = 2.8 + 1.8 * charge;
    impactSerial++;

    const radius = 6.4 + 7.2 * charge;
    const wet = floor <= world.water + 0.05;
    if (gashTravelled > 0.8) cutGround(lastGround, flightPos, radius);
    if (world.digs && !wet) {
      try { world.dig(impactAt.x, impactAt.z, radius * 0.58, 1.8 + 1.7 * charge); } catch (e) { /* optional */ }
    }
    try {
      erased += Number(ruin?.erase?.(impactAt, radius)) || 0;
      ruin?.blast?.(impactAt, radius * 1.25, 3.2 + 4.4 * charge);
      if (!wet) {
        ruin?.heave?.(impactAt.x, impactAt.z, radius * 0.82, {
          sods: 36 + Math.round(28 * charge),
          clods: 84 + Math.round(70 * charge),
          power: 2.2 + 1.7 * charge,
          up: 2.4,
        });
      }
    } catch (e) { /* optional physics */ }
    try {
      handlers?.onAreaHit?.(impactAt, radius * 1.15, 3.8 + 4.6 * charge, aimDir, 'purple');
      handlers?.onOrbHit?.(impactAt, radius * 0.5, 3.4 + 4.2 * charge, aimDir);
    } catch (e) { /* optional target damage */ }

    const ground = V(impactAt.x, floor, impactAt.z);
    for (let i = 0; i < 380; i++) {
      const a = Math.random() * Math.PI * 2;
      const y = Math.random() * 2 - 1;
      const flat = Math.sqrt(Math.max(0, 1 - y * y));
      const speed = 8 + Math.random() * (28 + 18 * charge);
      fx.spawn({
        kind: i % 8 === 0 ? 5 : i % 4 === 0 ? 3 : 1,
        x: impactAt.x + fx.rnd(1.2),
        y: impactAt.y + fx.rnd(1.2),
        z: impactAt.z + fx.rnd(1.2),
        vx: Math.cos(a) * flat * speed,
        vy: y * speed + 9 + Math.random() * 9,
        vz: Math.sin(a) * flat * speed,
        life: 0.36 + Math.random() * 0.86,
        size: i % 8 === 0 ? [0.1, 0.025] : [0.16 + Math.random() * 0.22, 0.05],
        colour: i % 5 === 0
          ? [4.0, 1.5, 5.4]
          : i % 3 === 0
            ? [0.25, 0.52, 2.8]
            : [2.1, 0.08, 2.8],
        grav: -4,
        drag: 1.0,
        rot: Math.random() * 6.283,
        spin: fx.rnd(14),
      });
    }
    for (let i = 0; i < 110; i++) {
      const a = Math.random() * Math.PI * 2;
      const rr = 2 + Math.random() * radius;
      fx.spawn({
        kind: 2,
        x: ground.x + Math.cos(a) * rr,
        y: ground.y + 0.2 + Math.random() * 2.2,
        z: ground.z + Math.sin(a) * rr,
        vx: Math.cos(a) * (5 + Math.random() * 12),
        vy: 1 + Math.random() * 4,
        vz: Math.sin(a) * (5 + Math.random() * 12),
        life: 1.1 + Math.random() * 1.4,
        size: [0.5 + Math.random() * 1.2, 2.1 + Math.random() * 3.3],
        colour: wet ? [0.9, 0.94, 1] : [0.22, 0.16, 0.3],
        alpha: wet ? 0.42 : 0.3,
        drag: 1.1,
        wind: 0.45,
      });
    }
    fx.spawn({
      kind: 6,
      x: impactAt.x,
      y: impactAt.y + 1.2,
      z: impactAt.z,
      life: 0.42,
      size: [radius * 0.82, radius * 1.9],
      colour: [3.4, 1.2, 5.2],
      alpha: 0.86,
    });
    fx.spawn({
      kind: 6,
      x: impactAt.x,
      y: impactAt.y + 2.4,
      z: impactAt.z,
      life: 1.35,
      size: [radius * 1.5, radius * 2.8],
      colour: [1.45, 0.25, 3.6],
      alpha: 0.18,
    });

    Object.assign(shockView, {
      x: impactAt.x,
      z: impactAt.z,
      r: radius * 1.35,
      power: 3.4 + 2.8 * charge,
    });
    Object.assign(light, {
      x: impactAt.x,
      y: impactAt.y,
      z: impactAt.z,
      power: 2.8 + 2.1 * charge,
      radius: radius * 2.4,
      colour: [1.8, 0.45, 3.6],
    });
    lastImpact = {
      charge: +charge.toFixed(3),
      merge: +merge.toFixed(3),
      radius: +radius.toFixed(2),
      erased,
      buildingHits,
      groundCuts,
      x: +impactAt.x.toFixed(3),
      y: +impactAt.y.toFixed(3),
      z: +impactAt.z.toFixed(3),
    };
    pathPoints.length = 0;
    pathPoints.push(impactAt.toArray());
    spawnPathBurst(100 + Math.round(100 * charge), impactAt, radius * 0.65);
    cue('purpleImpact', { point: impactAt.clone(), charge, merge, radius });
  }

  function beginEnd(cancelled = false) {
    phase = cancelled ? 'cancel' : 'end';
    phaseTime = 0;
    power = cancelled ? 0.42 : 0.72;
    clearLens();
    cue(cancelled ? 'purpleCancel' : 'purpleEnd', { point: centre.clone(), charge, merge });
  }

  function finishIdle() {
    phase = 'idle';
    phaseTime = 0;
    holdTime = 0;
    charge = 0;
    merge = 0;
    power = 0;
    flightTravelled = 0;
    workTravelled = 0;
    gashTravelled = 0;
    areaTravelled = 0;
    shakeNow = 0;
    pathPoints.length = 0;
    lastImpact = null;
    setVisible(false);
    clearTrail();
    clearLens();
    light.power = 0;
    shockView.power = 0;
  }

  function cancel() {
    if (phase === 'idle' || phase === 'cancel') return;
    beginEnd(true);
  }

  function clear() {
    finishIdle();
  }

  function updateCharge(dt) {
    phaseTime += dt;
    holdTime += dt;
    charge = clamp(holdTime / CHARGE_TIME, 0, 1);
    merge = smooth(clamp((charge - 0.53) / 0.47, 0, 1));
    readHands();

    group.position.copy(centre);
    group.quaternion.copy(camera.quaternion);
    const c = smooth(charge);
    const size = clamp(camera.position.distanceTo(centre) * (viewThird ? 0.052 : 0.057), 0.025, 0.22);
    const spread = size * (3.2 + 0.42 * Math.sin(c * Math.PI)) * (1 - smooth(merge));
    const breath = 0.96 + 0.04 * Math.sin(phaseTime * 17);
    const orbit = (1 - merge) * size * 0.8;
    const orbitA = phaseTime * 3.8 + merge * 3.14;
    const orbitB = orbitA + Math.PI;

    blueOrb.visible = true;
    redOrb.visible = true;
    blueHalo.visible = true;
    redHalo.visible = true;
    blueOrb.position.set(
      -spread + Math.cos(orbitA) * orbit,
      Math.sin(orbitA * 0.82) * orbit * 0.8,
      Math.sin(orbitA * 0.63) * orbit * 0.62,
    );
    redOrb.position.set(
      spread + Math.cos(orbitB) * orbit,
      Math.sin(orbitB * 0.78 + 0.8) * orbit * 0.8,
      Math.sin(orbitB * 0.58 + 1.3) * orbit * 0.62,
    );
    blueOrb.scale.setScalar(size * mix(1.08, 0.72, merge) * breath);
    redOrb.scale.setScalar(size * mix(1.02, 0.68, merge) * (1.04 - 0.04 * breath));
    blueOrb.material.opacity = (1 - merge * 0.78) * (0.66 + 0.34 * c);
    redOrb.material.opacity = (1 - merge * 0.78) * (0.62 + 0.38 * c);

    blueHalo.position.copy(blueOrb.position);
    redHalo.position.copy(redOrb.position);
    blueHalo.scale.setScalar(size * (2.3 + 0.8 * c) * (1 - merge * 0.5));
    redHalo.scale.setScalar(size * (2.1 + 0.9 * c) * (1 - merge * 0.5));
    blueHalo.rotation.set(phaseTime * 1.2, -phaseTime * 1.7, phaseTime * 0.4);
    redHalo.rotation.set(-phaseTime * 1.1, phaseTime * 1.5, -phaseTime * 0.55);
    blueHalo.material.opacity = (0.22 + 0.24 * c) * (1 - merge);
    redHalo.material.opacity = (0.2 + 0.25 * c) * (1 - merge);
    updateWisps(blueWisps, -1, spread, c, merge);
    updateWisps(redWisps, 1, spread, c, merge);

    mergeFlash = Math.max(0, mergeFlash - dt * 4.8);
    const clash = smooth((merge - 0.62) / 0.32);
    contactRing.visible = clash > 0.001;
    contactRing.position.set(0, 0, 0);
    contactRing.rotation.set(phaseTime * 0.7, -phaseTime * 1.1, phaseTime * 2.4);
    contactRing.scale.setScalar(Math.max(0.018, size * (1.7 + 3.8 * merge + 2.8 * mergeFlash)));
    contactRing.material.opacity = clash * (0.16 + 0.55 * mergeFlash);
    collisionDisc.visible = clash > 0.001;
    collisionDisc.position.set(0, 0, 0.002);
    collisionDisc.rotation.z = -phaseTime * 1.7;
    collisionDisc.scale.setScalar(Math.max(0.018, size * (0.72 + 1.1 * merge + 1.8 * mergeFlash)));
    collisionDisc.material.opacity = clash * (0.05 + 0.22 * mergeFlash);

    core.visible = merge > 0.58;
    core.scale.setScalar(size * (0.7 + 1.45 * merge) * (0.94 + 0.06 * Math.sin(phaseTime * 21)));
    core.rotation.set(phaseTime * 0.8, -phaseTime * 1.25, phaseTime * 0.35);
    coreMaterial.uniforms.uPower.value = (0.18 + 1.12 * c) * (0.31 + 0.69 * merge);
    coreMaterial.uniforms.uTime.value = phaseTime;
    coreMaterial.uniforms.uMerge.value = merge;

    inner.visible = merge > 0.66;
    inner.scale.setScalar(size * (0.1 + 0.65 * merge) * breath);
    inner.material.opacity = (0.32 + 0.38 * merge) * c;
    shell.visible = merge > 0.05;
    shell.scale.setScalar(size * (1.1 + 2.0 * merge));
    shell.rotation.set(phaseTime * 1.6, -phaseTime * 2.1, phaseTime * 0.7);
    shell.material.opacity = (0.08 + 0.2 * merge) * (0.5 + 0.5 * c);

    for (let i = 0; i < rings.length; i++) {
      const ring = rings[i];
      const offset = i / rings.length;
      const pulse = (phaseTime * (0.45 + 0.7 * c) + offset) % 1;
      ring.visible = merge > 0.02;
      ring.position.set(0, 0, 0);
      ring.scale.setScalar(size * mix(1.5, 6.2, pulse) * (0.9 + merge * 0.7));
      ring.rotation.set(
        phaseTime * (0.5 + i * 0.11),
        phaseTime * (0.35 + i * 0.07) + i * 0.42,
        phaseTime * (0.42 + i * 0.05),
      );
      ring.material.opacity = (0.12 + 0.3 * c) * (1 - pulse) * (0.4 + 0.6 * merge);
    }

    spawnChargeParticles(c, dt);
    if (charge - lastChargeCue > 0.075 || (charge >= 1 && lastChargeCue < 1)) {
      lastChargeCue = charge;
      cue('purpleCharge', { charge, merge, point: centre.clone(), third: viewThird });
    }
    if (!mergedCue && merge >= 0.98) {
      mergedCue = true;
      mergeFlash = 1;
      shakeNow = Math.max(shakeNow, 0.12);
      spawnMergeCollision();
      cue('purpleMerge', { point: centre.clone(), charge, merge });
    }

    setLens(
      centre,
      lensRadius(centre, 0.019 + 0.011 * charge, 1.3),
      merge * (0.062 + 0.09 * charge),
      merge * (0.007 + 0.018 * charge),
      3.5 + 5.5 * charge,
    );
    Object.assign(light, {
      x: centre.x,
      y: centre.y,
      z: centre.z,
      power: 0.38 + 0.92 * c,
      radius: 2.5 + 5.5 * c,
      colour: [0.75 + 1.1 * merge, 0.2 + 0.2 * merge, 2.1 + 1.5 * merge],
    });
    power = 0.28 + 1.15 * c;
  }

  function updateFlight(dt) {
    phaseTime += dt;
    const old = localHit.copy(flightPos);
    const speed = 46 + 42 * charge + Math.min(20, flightTravelled * 0.65);
    const step = speed * dt;
    flightTravelled = Math.min(flightLength, flightTravelled + step);
    const t = clamp(flightTravelled / Math.max(0.001, flightLength), 0, 1);
    flightPos.copy(flightStart).addScaledVector(aimDir, flightTravelled);
    centre.copy(flightPos);
    const travelled = old.distanceTo(flightPos);
    pathPoints.push(flightPos.toArray());
    if (pathPoints.length > 30) pathPoints.shift();

    const radius = 2.7 + 1.9 * smooth(charge);
    workTravelled += travelled;
    while (workTravelled >= WORK_STEP) {
      workTravelled -= WORK_STEP;
      const workAt = old.clone().lerp(flightPos, clamp(1 - workTravelled / Math.max(travelled, 0.001), 0, 1));
      inspectPathPoint(workAt, radius, aimDir);
    }
    gashTravelled += travelled;
    if (gashTravelled >= GASH_STEP) {
      cutGround(lastGround, flightPos, radius);
      lastGround.copy(flightPos);
      gashTravelled = 0;
    }
    areaTravelled += travelled;
    if (areaTravelled >= AREA_STEP) {
      areaTravelled = 0;
      try {
        handlers?.onAreaHit?.(flightPos, radius * 1.7, 1.5 + charge * 2.0, aimDir, 'purple');
      } catch (e) { /* optional target damage */ }
    }

    const floor = Math.max(world.ground(flightPos.x, flightPos.z), world.water);
    // Hollow Purple advances through the obstruction it erases; stopping at the
    // first wall would turn it back into a short-range projectile. Only the
    // aimed endpoint or actual ground penetration ends the flight.
    const groundHit = flightPos.y <= floor + 0.3;
    if (t >= 1 || groundHit) {
      beginImpact();
      return;
    }

    group.position.copy(centre);
    group.quaternion.setFromUnitVectors(V(0, 0, 1), aimDir);
    hideFusionLayers();
    const distance = camera.position.distanceTo(centre);
    const launch = smooth((distance - 1.1) / 7.2);
    flightFormation = launch;
    const formed = 0.24 + 0.76 * launch;
    // Keep the long axis out of the camera while the core is still leaving
    // the palms; otherwise the rear half clips the near plane as a flat wedge.
    const nearForm = smooth((distance - 1.4) / (radius * 1.5));
    const pulse = 0.94 + 0.06 * Math.sin(phaseTime * 31);
    core.visible = true;
    core.scale.set(
      radius * 0.62 * formed * nearForm,
      radius * 0.62 * formed * nearForm,
      radius * 0.64 * pulse * formed * nearForm,
    );
    core.rotation.set(phaseTime * 2.6, -phaseTime * 3.2, phaseTime * 1.9);
    coreMaterial.uniforms.uPower.value = 1.12;
    coreMaterial.uniforms.uTime.value = phaseTime;
    coreMaterial.uniforms.uMerge.value = 1;
    inner.visible = true;
    inner.scale.set(
      radius * 0.17 * formed * nearForm,
      radius * 0.17 * formed * nearForm,
      radius * (1.08 + 0.8 * charge) * pulse * formed * nearForm,
    );
    inner.material.opacity = 0.66;
    shell.visible = true;
    shell.scale.set(
      radius * 0.76 * formed * nearForm,
      radius * 0.76 * formed * nearForm,
      radius * 0.83 * formed * nearForm,
    );
    shell.rotation.set(phaseTime * 3.4, -phaseTime * 2.7, phaseTime * 1.8);
    shell.material.opacity = 0.15;
    blueOrb.visible = false;
    redOrb.visible = false;
    blueHalo.visible = false;
    redHalo.visible = false;
    for (const ring of rings) {
      ring.visible = true;
      ring.position.set(0, 0, -radius * 0.2);
      ring.scale.setScalar(
        radius * formed * (0.55 + 0.45 * nearForm)
          * (1.2 + 0.15 * Math.sin(phaseTime * 10 + rings.indexOf(ring))),
      );
      ring.rotation.set(phaseTime * 2.2 + rings.indexOf(ring), -phaseTime * 1.7, phaseTime * 1.1);
      ring.material.opacity = 0.34;
    }
    flushTrail();
    trail.visible = flightFormation > 0.62;
    trail.material.uniforms.uPower.value = 0.72 * (0.3 + 0.7 * launch);
    trail.material.uniforms.uTime.value = phaseTime;
    Object.assign(light, {
      x: centre.x,
      y: centre.y,
      z: centre.z,
      power: 1.1 + 0.28 * charge,
      radius: 6.5 + 3.8 * charge,
      colour: [1.65, 0.55, 3.2],
    });
    const lensLaunch = smooth((distance - 5.5) / 5.5);
    setLens(
      centre,
      lensRadius(centre, 0.019, 1.35),
      (0.04 + 0.018 * charge) * launch * lensLaunch,
      0.006,
      5.8,
    );
    shakeNow = 0.25 + 0.22 * Math.max(0, 1 - distance / 80);
    power = 1.55;
  }

  function updateImpact(dt) {
    phaseTime += dt;
    const k = clamp(phaseTime / 0.78, 0, 1);
    const arrive = smooth(Math.min(1, phaseTime / 0.12));
    const fade = 1 - smooth(Math.max(0, (k - 0.48) / 0.52));
    group.position.copy(impactAt);
    group.quaternion.copy(camera.quaternion);
    hideFusionLayers();
    const distance = camera.position.distanceTo(impactAt);
    const radius = 6.4 + 7.2 * charge;
    core.visible = true;
    core.scale.setScalar(distance * mix(0.035, 0.088, arrive) * (0.45 + 0.55 * fade));
    core.rotation.set(phaseTime * 2.8, -phaseTime * 3.4, phaseTime * 1.5);
    coreMaterial.uniforms.uPower.value = (1.75 + 0.9 * arrive) * fade;
    coreMaterial.uniforms.uTime.value = phaseTime;
    coreMaterial.uniforms.uMerge.value = 1;
    inner.visible = true;
    inner.scale.setScalar(distance * mix(0.02, 0.055, arrive) * (0.45 + 0.55 * fade));
    inner.material.opacity = 0.88 * fade;
    shell.visible = true;
    shell.scale.setScalar(distance * mix(0.06, 0.18, arrive) * (0.5 + 0.5 * fade));
    shell.rotation.set(phaseTime * 3.2, -phaseTime * 2.7, phaseTime * 1.4);
    shell.material.opacity = 0.22 * fade;
    for (const ring of rings) {
      const i = rings.indexOf(ring);
      ring.visible = true;
      ring.position.set(0, 0, 0);
      ring.scale.setScalar(distance * (0.12 + i * 0.026) * (0.8 + 0.65 * arrive));
      ring.rotation.set(phaseTime * (1.2 + i * 0.16), -phaseTime * 1.4 + i * 0.4, phaseTime * 0.9);
      ring.material.opacity = 0.42 * fade;
    }
    trail.visible = false;
    shockView.power = (3.4 + 2.8 * charge) * fade;
    shockView.r = radius * 1.35 * (0.8 + 0.45 * arrive);
    Object.assign(light, {
      x: impactAt.x,
      y: impactAt.y,
      z: impactAt.z,
      power: (2.35 + 1.65 * charge) * fade,
      radius: radius * 2.05,
      colour: [1.8, 0.45, 3.6],
    });
    setLens(impactAt, lensRadius(impactAt, 0.025, 1.7), 0.16 * fade, 0.012, 7);
    shakeNow = Math.max(0, (2.8 + 1.8 * charge) * Math.exp(-phaseTime * 4.6));
    power = (2.2 + 0.8 * charge) * fade;
    if (k >= 1) beginEnd(false);
  }

  function updateFade(dt, cancelled) {
    phaseTime += dt;
    const duration = cancelled ? 0.24 : 0.62;
    const k = clamp(phaseTime / duration, 0, 1);
    const fade = (1 - k) ** 1.6;
    group.position.copy(centre);
    group.quaternion.copy(camera.quaternion);
    hideFusionLayers();
    const distance = camera.position.distanceTo(centre);
    core.visible = true;
    core.scale.setScalar(distance * mix(0.06, 0.004, k));
    coreMaterial.uniforms.uPower.value = power * fade;
    coreMaterial.uniforms.uTime.value = phaseTime;
    inner.visible = fade > 0.02;
    inner.scale.setScalar(distance * mix(0.045, 0.002, k));
    inner.material.opacity = 0.8 * fade;
    shell.visible = fade > 0.02;
    shell.scale.setScalar(distance * mix(0.09, 0.005, k));
    shell.material.opacity = 0.15 * fade;
    for (const ring of rings) {
      ring.visible = fade > 0.02;
      ring.scale.setScalar(distance * mix(0.2, 0.02, k));
      ring.material.opacity = 0.22 * fade;
    }
    trail.visible = false;
    light.power = power * fade * 0.8;
    shockView.power *= Math.exp(-dt * 8);
    lensView.power *= Math.exp(-dt * 10);
    if (k >= 1) finishIdle();
  }

  function drawField() {
    const charging = phase === 'charge';
    const split = charging ? 1 - smooth((merge - 0.56) / 0.37) : 0;
    const fused = charging ? smooth((merge - 0.56) / 0.41) : 1;
    azure(blueOrb.scale.x, phaseTime, split, 0, null, blueOrb.position);
    scarlet(redOrb.scale.x, phaseTime, split, 0, null, redOrb.position);
    facing.copy(group.quaternion).invert().multiply(camera.quaternion);
    const burst = charging ? mergeFlash : phase === 'impact' ? Math.exp(-phaseTime * 6) : 0;
    field(core.scale.x * (1.04 + burst * 0.22), phaseTime, fused * Math.min(1, coreMaterial.uniforms.uPower.value * 1.6), burst, facing);
    coreMaterial.uniforms.uPower.value *= 0.32;
    inner.material.opacity *= 0.25;
    shell.material.opacity *= 0.08;
    blueHalo.material.opacity *= 0.1;
    redHalo.material.opacity *= 0.1;
    blueOrb.material.opacity *= split;
    redOrb.material.opacity *= split;
    for (const ring of rings) ring.material.opacity *= 0.12;
  }

  function update(dt, active, eye, aimPoint, aimDirection) {
    dt = Math.max(0, Math.min(0.05, dt));
    if (phase === 'idle') {
      if (active) {
        startCharge();
        updateCharge(dt);
        drawField();
      }
      return;
    }
    if (phase === 'charge') {
      if (active) updateCharge(dt);
      else release(aimPoint, aimDirection);
    } else if (phase === 'flight') {
      updateFlight(dt);
    } else if (phase === 'impact') {
      updateImpact(dt);
    } else if (phase === 'end') {
      updateFade(dt, false);
    } else if (phase === 'cancel') {
      updateFade(dt, true);
    }
    if (group.visible) drawField();
  }

  function warm(eye = camera) {
    if (phase !== 'idle') return;
    setVisible(true);
    group.position.copy(eye.position).addScaledVector(forward.set(0, 0, -1).applyQuaternion(eye.quaternion), 6);
    group.quaternion.copy(eye.quaternion);
    core.scale.setScalar(0.04);
    coreMaterial.uniforms.uPower.value = 0.01;
    inner.scale.setScalar(0.02);
    shell.scale.setScalar(0.03);
    setVisible(false);
  }

  return {
    update,
    cancel,
    clear,
    warm,
    setHandlers(next) { handlers = next ?? null; },
    get active() { return phase !== 'idle'; },
    get phase() { return phase; },
    get charge() { return charge; },
    get merge() { return merge; },
    get power() { return power; },
    get fired() { return firedSerial; },
    get impacted() { return impactSerial; },
    get shake() { return shakeNow; },
    get light() { return light; },
    get shock() { return shockView; },
    get lens() { return lensView.on ? lensView : null; },
    get centre() { return centre; },
    get aim() { return aimDir; },
    get debug() {
      return {
        phase,
        t: +phaseTime.toFixed(3),
        hold: +holdTime.toFixed(3),
        charge: +charge.toFixed(3),
        merge: +merge.toFixed(3),
        power: +power.toFixed(3),
        fired: firedSerial,
        impacted: impactSerial,
        distance: +flightTravelled.toFixed(3),
        maxDistance: +maxDistance.toFixed(3),
        formation: +flightFormation.toFixed(3),
        trailVisible: trail.visible,
        erased,
        buildingHits,
        groundCuts,
        lastImpact,
        third: viewThird,
        source: handSource,
        visible: group.visible,
        lens: lensView.on,
        lensPower: +lensView.power.toFixed(3),
        centre: centre.toArray().map((v) => +v.toFixed(3)),
        target: flightTarget.toArray().map((v) => +v.toFixed(3)),
        aim: aimDir.toArray().map((v) => +v.toFixed(3)),
        path: pathPoints.slice(-8).map((p) => p.map((v) => +v.toFixed(3))),
        pathHits: pathHits.slice(),
        sectors: hitSectors.size,
        history: history.slice(),
        cues: { ...cueCounts },
      };
    },
  };
}
