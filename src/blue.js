// Blue: a held gravity well that lives between the caster's palms, is thrown
// along the crosshair, and keeps pulling after it lands.
import * as THREE from 'three';
import { createField } from './limitless.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (t) => {
  t = clamp(t, 0, 1);
  return t * t * (3 - 2 * t);
};

const IMPACT_HOLD = 9.2;
const BALL_BASE = 3.1;
const BALL_MAX = 6.7;

const CORE_VERTEX = /* glsl */ `
  varying vec3 vN;
  varying vec3 vView;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vN = normalize(mat3(modelMatrix) * normal);
    vView = normalize(cameraPosition - world.xyz);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const CORE_FRAGMENT = /* glsl */ `
  uniform float uPower;
  uniform float uTime;
  varying vec3 vN;
  varying vec3 vView;
  void main() {
    float face = clamp(dot(normalize(vN), normalize(vView)), 0.0, 1.0);
    float rim = pow(1.0 - face, 2.1);
    float veins = 0.5 + 0.5 * sin(
      vN.x * 17.0 + vN.y * 13.0 + vN.z * 19.0 + uTime * 5.0
    );
    vec3 cold = vec3(0.015, 0.045, 0.16);
    vec3 blue = vec3(0.18, 0.62, 2.5);
    vec3 white = vec3(2.8, 4.4, 6.0);
    vec3 col = mix(cold, blue, smoothstep(0.05, 0.92, face));
    col += white * pow(rim, 3.4) * 0.72;
    col += vec3(0.18, 0.48, 1.2) * veins * (0.12 + rim * 0.45);
    gl_FragColor = vec4(col * uPower, (0.62 + 0.38 * face) * uPower);
  }
`;

const WARP_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const WARP_FRAGMENT = /* glsl */ `
  uniform float uPower;
  uniform float uTime;
  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    float a = atan(p.y, p.x);
    float breakup = hash(floor(p * 48.0) + floor(uTime * 18.0)) - 0.5;
    float warp = sin(a * 5.0 + log(max(r, 0.025)) * 10.0 - uTime * 3.7);
    float warp2 = sin(a * 9.0 - log(max(r, 0.025)) * 15.0 + uTime * 2.9);
    float arcs = smoothstep(0.62, 0.98, warp * 0.72 + warp2 * 0.28 + breakup * 0.18);
    float inward = pow(1.0 - smoothstep(0.08, 0.92, r), 1.35);
    float rim = exp(-pow((r - 0.42) / 0.047, 2.0));
    float rim2 = exp(-pow((r - 0.69) / 0.022, 2.0)) * 0.32;
    float shadow = smoothstep(0.34, 0.035, r) * 0.72;
    float veil = smoothstep(0.96, 0.14, r) * 0.08;
    float alpha = (arcs * inward * 0.28 + rim * 0.78 + rim2 + shadow + veil) * uPower;
    vec3 col = mix(vec3(0.003, 0.012, 0.055), vec3(0.22, 0.62, 2.2), rim);
    col += vec3(0.62, 1.15, 2.8) * arcs * inward * 0.6;
    col += vec3(0.08, 0.24, 0.68) * shadow;
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.92));
  }
`;

export function createBlue({ scene, world, fx, ruin, camera, handAt, isThird, say, onAreaHit }) {
  const up = V(0, 1, 0), right = V(1, 0, 0), forward = V(0, 0, -1);
  const centre = V(), palmL = V(), palmR = V(), aimDir = V();
  const flightStart = V(), flightTarget = V(), flightPos = V(), impactAt = V();
  const tangentA = V(), tangentB = V(), handMid = V();
  const lensCentre = V();
  const pull = { x: 0, y: 0, z: 0, pull: 0, swirl: 0.9, kill: 0.25, range: 14 };
  const lensView = { on: false, centre: lensCentre, radius: 0.2, power: 0, pull: 0, reach: 4 };
  const light = { x: 0, y: -999, z: 0, power: 0, radius: 1, colour: [0.35, 0.78, 2.6] };
  const struckDir = V();
  const history = [];

  const group = new THREE.Group();
  group.visible = false;
  scene?.add(group);
  const field = createField(group, 0, 39);

  // Loose gravel traces the well even when there are no destructible walls.
  // The fragments travel in world space independently of camera rotation.
  const gravel = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1),
    new THREE.MeshBasicMaterial({ color: 0x52485a }), 76);
  gravel.frustumCulled = false;
  gravel.visible = false;
  scene?.add(gravel);
  const pebble = new THREE.Object3D();
  function drawIntake(t, strength) {
    gravel.visible = strength > 0.01;
    for (let i = 0; i < gravel.count; i++) {
      const age = (t * (0.54 + i % 6 * 0.07) + i * 0.618) % 1;
      const angle = i * 2.4 + age * age * 2.7;
      const radius = (8 + i % 10) * (1 - age * age);
      const lift = Math.sin(age * Math.PI);
      pebble.position.set(impactAt.x + Math.cos(angle) * radius,
        impactAt.y - (1 - age) * 1.2 + lift * (0.4 + i % 11 * 0.46),
        impactAt.z + Math.sin(angle) * radius);
      pebble.rotation.set(i + t * 3, angle, t * 5);
      const size = (0.06 + i % 9 * 0.026) * lift * strength;
      pebble.scale.set(size, size * 0.62, size * 1.32);
      pebble.updateMatrix();
      gravel.setMatrixAt(i, pebble.matrix);
    }
    gravel.instanceMatrix.needsUpdate = true;
  }

  const warp = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.ShaderMaterial({
      uniforms: { uPower: { value: 0 }, uTime: { value: 0 } },
      vertexShader: WARP_VERTEX,
      fragmentShader: WARP_FRAGMENT,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    }),
  );
  warp.renderOrder = 8;
  warp.frustumCulled = false;
  group.add(warp);

  const horizon = new THREE.Mesh(
    new THREE.SphereGeometry(1, 24, 16),
    new THREE.MeshBasicMaterial({
      color: 0x000107,
      transparent: true,
      opacity: 0.93,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  horizon.renderOrder = 9;
  horizon.frustumCulled = false;
  group.add(horizon);

  const core = new THREE.Mesh(
    new THREE.SphereGeometry(1, 36, 24),
    new THREE.ShaderMaterial({
      uniforms: { uPower: { value: 0 }, uTime: { value: 0 } },
      vertexShader: CORE_VERTEX,
      fragmentShader: CORE_FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    }),
  );
  core.renderOrder = 10;
  core.frustumCulled = false;
  group.add(core);

  const shell = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1, 2),
    new THREE.MeshBasicMaterial({
      color: 0x76caff,
      wireframe: true,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    }),
  );
  shell.renderOrder = 11;
  shell.frustumCulled = false;
  group.add(shell);

  const wisps = [];
  for (let i = 0; i < 7; i++) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(38 * 3), 3));
    const line = new THREE.Line(
      geometry,
      new THREE.LineBasicMaterial({
        color: i % 3 === 0 ? 0xeaf8ff : 0x4b9dff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
    );
    line.visible = false;
    line.frustumCulled = false;
    line.renderOrder = 12;
    group.add(line);
    wisps.push({ line, phase: i * 1.73 + Math.random() * 0.9, span: 1.7 + (i % 4) * 0.44 });
  }

  const handLines = [];
  for (let side = 0; side < 2; side++) {
    for (let strand = 0; strand < 2; strand++) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(24 * 3), 3));
      const line = new THREE.Line(
        geometry,
        new THREE.LineBasicMaterial({
          color: strand ? 0xe8f8ff : 0x2d83ff,
          transparent: true,
          opacity: 0,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          toneMapped: false,
        }),
      );
      line.visible = false;
      line.frustumCulled = false;
      line.renderOrder = 12;
      scene?.add(line);
      handLines.push({ line, side, strand });
    }
  }

  let phase = 'idle';
  let phaseTime = 0;
  let holdTime = 0;
  let charge = 0;
  let power = 0;
  let visual = 0;
  let flightLength = 1;
  let flightDuration = 0.45;
  let flightTravelled = 0;
  let lastChargeCue = -1;
  let eventSerial = 0;
  let firedSerial = 0;
  let impactSerial = 0;
  let attractOwned = false;
  let impactOrbiting = false;
  let viewThird = false;
  let handSource = 'pending';
  let shakeNow = 0;
  let smallImpact = 0;
  let impactRadius = 0;
  let stability = 0;
  let ballHits = 0;
  let releasedTotal = 0;
  let struckFlash = 0;
  let lastHit = null;
  let impactDmgTick = 0;

  function mark(what, data = {}) {
    eventSerial++;
    const point = data.point ?? centre;
    const event = {
      n: eventSerial,
      what,
      phase,
      x: +point.x.toFixed(3),
      y: +point.y.toFixed(3),
      z: +point.z.toFixed(3),
      charge: +charge.toFixed(3),
      ...data,
    };
    history.push(event);
    if (history.length > 64) history.shift();
  }

  function cue(what, data = {}) {
    mark(what, data);
    try { say?.(what, data); } catch (e) { /* the effect continues without a cue */ }
  }

  function clearAttract() {
    if (fx.attract === pull) fx.attract = null;
    attractOwned = false;
    impactOrbiting = false;
  }

  function ownAttract(at, strength, range) {
    if (fx.attract && fx.attract !== pull) return false;
    pull.x = at.x;
    pull.y = at.y;
    pull.z = at.z;
    pull.pull = strength;
    pull.range = range;
    pull.kill = 0.22 + 0.16 * clamp(charge, 0, 1);
    pull.swirl = 0.72 + 0.5 * clamp(charge, 0, 1);
    fx.attract = pull;
    attractOwned = true;
    return true;
  }

  function cameraBasis() {
    right.set(1, 0, 0).applyQuaternion(camera.quaternion);
    up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    forward.set(0, 0, -1).applyQuaternion(camera.quaternion);
  }

  function readHands() {
    cameraBasis();
    const third = Boolean(isThird?.());
    viewThird = third;
    let leftOK = false, rightOK = false;
    try {
      const left = handAt?.('left', palmL);
      const rightHand = handAt?.('right', palmR);
      leftOK = Boolean(left && Number.isFinite(palmL.x) && palmL.lengthSq() > 0.0001);
      rightOK = Boolean(rightHand && Number.isFinite(palmR.x) && palmR.lengthSq() > 0.0001);
    } catch (e) {
      leftOK = rightOK = false;
    }
    if (!leftOK || !rightOK) {
      const base = camera.position.clone()
        .addScaledVector(forward, third ? 0.82 : 0.67)
        .addScaledVector(up, third ? -0.05 : -0.22);
      palmL.copy(base).addScaledVector(right, -0.17);
      palmR.copy(base).addScaledVector(right, 0.17);
      handSource = 'camera-fallback';
    } else {
      handSource = third ? 'third-palm' : 'first-palm';
    }
    handMid.copy(palmL).add(palmR).multiplyScalar(0.5);
    centre.copy(handMid).addScaledVector(forward, third ? 0.14 : 0.035).addScaledVector(up, third ? 1.12 : 0.045);
  }

  function setLens(at, radius, strength, pullStrength, reach) {
    lensCentre.copy(at);
    lensView.on = strength > 0.001;
    lensView.radius = radius;
    lensView.power = strength;
    lensView.pull = pullStrength;
    lensView.reach = reach;
  }

  function clearLens() {
    lensView.on = false;
    lensView.power = 0;
    lensView.pull = 0;
  }

  function lensRadius(at, factor, cap = 3.4) {
    return clamp(camera.position.distanceTo(at) * factor, 0.045, cap);
  }

  function exposed() {
    return phase === 'impact' && impactRadius > 0.05;
  }

  function radiusNow() {
    const mass = Math.pow(clamp(smallImpact / 1000, 0, 1), 0.42);
    return mix(BALL_BASE, BALL_MAX, mass);
  }

  function ray(origin, direction, max = 80) {
    if (!exposed()) return null;
    tangentA.subVectors(impactAt, origin);
    const along = tangentA.dot(direction);
    if (along < -impactRadius || along > max + impactRadius) return null;
    const off2 = tangentA.lengthSq() - along * along;
    const rr = impactRadius * impactRadius;
    if (off2 > rr) return null;
    const t = along - Math.sqrt(Math.max(0, rr - off2));
    if (t < 0 || t > max) return null;
    return {
      t,
      point: V(origin.x + direction.x * t, origin.y + direction.y * t, origin.z + direction.z * t),
      radius: impactRadius,
    };
  }

  function setVisible(on) {
    group.visible = on;
    if (!on) gravel.visible = false;
    for (const w of wisps) w.line.visible = on;
    for (const h of handLines) h.line.visible = on;
  }

  function setOpacities(fade, isCharge) {
    warp.material.uniforms.uPower.value = power * fade;
    core.material.uniforms.uPower.value = power * fade;
    horizon.material.opacity = (phase === 'impact' ? 0.82 : 0.93) * fade;
    shell.material.opacity = (isCharge ? 0.16 : 0.1) * fade;
    for (const w of wisps) w.line.material.opacity = (phase === 'impact' ? 0.66 : 0.42) * fade;
    for (const h of handLines) h.line.material.opacity = (isCharge ? 0.56 : 0) * fade;
  }

  function updateHandFilaments(fade) {
    for (const h of handLines) {
      const from = h.side ? palmR : palmL;
      const arr = h.line.geometry.attributes.position.array;
      const n = arr.length / 3;
      tangentA.subVectors(centre, from);
      const length = tangentA.length() || 1;
      tangentA.multiplyScalar(1 / length);
      tangentB.crossVectors(tangentA, up).normalize();
      if (!Number.isFinite(tangentB.x) || tangentB.lengthSq() < 0.01) tangentB.copy(right);
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1);
        const bend = Math.sin(Math.PI * t) * (0.12 + h.strand * 0.055) * (1 - 0.35 * t);
        const spin = Math.sin(t * 9.5 + phaseTime * 5.8 + h.side * 1.7 + h.strand * 2.1);
        const p = tangentB.clone().multiplyScalar(bend * spin);
        p.addScaledVector(up, Math.sin(Math.PI * t) * 0.075 * (h.strand ? -1 : 1));
        arr[i * 3] = mix(from.x, centre.x, t) + p.x;
        arr[i * 3 + 1] = mix(from.y, centre.y, t) + p.y;
        arr[i * 3 + 2] = mix(from.z, centre.z, t) + p.z;
      }
      h.line.geometry.attributes.position.needsUpdate = true;
      h.line.material.opacity = 0.55 * fade;
    }
  }

  function updateWisps(scale, fade) {
    const time = phaseTime;
    for (let w = 0; w < wisps.length; w++) {
      const item = wisps[w], arr = item.line.geometry.attributes.position.array, n = arr.length / 3;
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1);
        const inward = Math.pow(1 - t, 1.35);
        const radius = core.scale.x * mix(0.72, item.span * 1.6, inward) * (0.8 + 0.22 * scale);
        const angle = item.phase + t * item.span * 0.79 + time * (1.2 + w * 0.09);
        const flatten = 0.62 + 0.22 * Math.sin(item.phase + t * 5.2);
        arr[i * 3] = Math.cos(angle) * radius;
        arr[i * 3 + 1] = Math.sin(angle) * radius * flatten;
        arr[i * 3 + 2] = Math.sin(angle * 0.83 + item.phase) * radius * 0.35;
      }
      item.line.geometry.attributes.position.needsUpdate = true;
      item.line.material.opacity = (phase === 'impact' ? 0.38 : 0.21) * fade;
    }
  }

  function spawnIntake(amount, radius, inward, colour = 0) {
    const n = Math.max(0, Math.floor(amount) + (Math.random() < amount % 1 ? 1 : 0));
    for (let i = 0; i < n; i++) {
      const angle = Math.random() * Math.PI * 2;
      const dist = radius * (0.25 + Math.random() * 0.9);
      const vertical = (Math.random() - 0.42) * radius * 0.8;
      const sx = centre.x + Math.cos(angle) * dist;
      const sy = centre.y + vertical;
      const sz = centre.z + Math.sin(angle) * dist;
      const swirl = inward * (0.32 + Math.random() * 0.25);
      const speed = inward * (0.8 + Math.random() * 0.65);
      const hot = colour || (Math.random() < 0.2 ? 1 : 0);
      const grain = Math.random() < 0.58 ? 3 : 1;
      fx.spawn({
        kind: hot ? 5 : grain,
        x: sx,
        y: sy,
        z: sz,
        vx: -Math.cos(angle) * speed - Math.sin(angle) * swirl,
        vy: -vertical * 0.85 + (Math.random() - 0.5) * 1.2,
        vz: -Math.sin(angle) * speed + Math.cos(angle) * swirl,
        life: 0.32 + Math.random() * 0.5,
        size: hot ? [0.014, 0.004] : [0.025 + Math.random() * 0.045, 0.014],
        colour: hot ? [1.2, 1.8, 3.5] : [0.22 + Math.random() * 0.2, 0.58 + Math.random() * 0.3, 1.8 + Math.random() * 1.1],
        grav: 0,
        drag: 0.22,
        rot: Math.random() * 6.283,
        spin: (Math.random() - 0.5) * 7,
      });
    }
  }

  function beginCharge(eye) {
    phase = 'charge';
    phaseTime = 0;
    holdTime = 0;
    charge = 0;
    power = 0.2;
    lastChargeCue = -1;
    readHands();
    setVisible(true);
    cue('blueChargeStart', { point: centre, third: viewThird, source: handSource });
  }

  function release(aimPoint, aimDirection) {
    cameraBasis();
    readHands();
    flightStart.copy(centre);
    flightPos.copy(centre);
    flightTarget.copy(aimPoint);
    aimDir.copy(aimDirection);
    if (!Number.isFinite(flightTarget.x)) flightTarget.copy(camera.position).addScaledVector(forward, 38);
    const ground = Math.max(world.ground(flightTarget.x, flightTarget.z), world.water);
    if (flightTarget.y < ground + 0.65) flightTarget.y = ground + 0.65;
    const flatDistance = Math.hypot(flightTarget.x - flightStart.x, flightTarget.z - flightStart.z);
    const minDistance = 7;
    if (flatDistance < minDistance) {
      flightTarget.copy(flightStart).addScaledVector(aimDir, minDistance);
      flightTarget.y = Math.max(flightTarget.y, Math.max(world.ground(flightTarget.x, flightTarget.z), world.water) + 1.05);
    }
    flightLength = Math.max(0.001, flightStart.distanceTo(flightTarget));
    flightTravelled = 0;
    flightDuration = clamp(flightLength / (34 + 23 * charge), 0.12, 1.35);
    phase = 'flight';
    phaseTime = 0;
    power = 0.78 + 0.32 * charge;
    firedSerial++;
    cue('blueRelease', { point: flightStart, charge, target: flightTarget.clone(), third: viewThird, source: handSource });
    cue('blueFlight', { point: flightStart, charge });
  }

  function beginImpact() {
    phase = 'impact';
    phaseTime = 0;
    impactAt.copy(flightTarget);
    const ground = Math.max(world.ground(impactAt.x, impactAt.z), world.water);
    impactAt.y = Math.max(impactAt.y, ground + 0.95);
    centre.copy(impactAt);
    power = 1.35 + 0.35 * charge;
    impactSerial++;
    impactOrbiting = false;
    impactDmgTick = 0;
    smallImpact = 0;
    impactRadius = BALL_BASE;
    stability = 105 + 120 * charge;
    ballHits = 0;
    releasedTotal = 0;
    struckFlash = 0;
    lastHit = null;
    shakeNow = 0.65 + 0.4 * charge;
    spawnImpactDebris();
    try { onAreaHit?.(impactAt, 12 + 8 * charge, 3.4 + 2.4 * charge, aimDir, 'blue'); } catch (e) {}
    cue('blueImpact', { point: impactAt, charge });
  }

  function spawnImpactDebris() {
    const ground = Math.max(world.ground(impactAt.x, impactAt.z), world.water);
    for (let i = 0; i < 180; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 2.5 + Math.random() * 13;
      const y = ground + 0.3 + Math.random() * 6;
      const inward = 8 + Math.random() * 11;
      fx.spawn({
        kind: Math.random() < 0.62 ? 3 : 1,
        x: impactAt.x + Math.cos(a) * r,
        y,
        z: impactAt.z + Math.sin(a) * r,
        vx: -Math.cos(a) * inward - Math.sin(a) * 5,
        vy: (impactAt.y - y) * 0.42,
        vz: -Math.sin(a) * inward + Math.cos(a) * 5,
        life: 0.55 + Math.random() * 0.75,
        size: [0.09 + Math.random() * 0.1, 0.018],
        colour: [0.25 + Math.random() * 0.18, 0.65 + Math.random() * 0.3, 2.1 + Math.random() * 1.3],
        grav: 0,
        drag: 0.28,
        rot: Math.random() * 6.283,
        spin: (Math.random() - 0.5) * 10,
      });
    }
    for (let t = 1; t < world.trees.length; t++) {
      const tree = world.trees[t];
      const d = Math.hypot(tree.x - impactAt.x, tree.z - impactAt.z);
      if (d > 25 || !tree.clumps.length) continue;
      tree.shake = Math.max(tree.shake ?? 0, 0.65 * (1 - d / 25));
      world.treeChanged(tree);
      const count = Math.round(22 * (1 - d / 25));
      for (let i = 0; i < count; i++) {
        const clump = tree.clumps[Math.floor(Math.random() * tree.clumps.length)];
        if (!clump) continue;
        const [x, y, z, rr] = clump;
        fx.spawn({
          kind: 4,
          x: x + fx.rnd(rr),
          y: y + fx.rnd(rr * 0.5),
          z: z + fx.rnd(rr),
          vx: (impactAt.x - x) * 0.45 + fx.rnd(2),
          vy: (impactAt.y - y) * 0.35 + 2,
          vz: (impactAt.z - z) * 0.45 + fx.rnd(2),
          life: 0.8 + Math.random() * 0.8,
          size: [0.09, 0.09],
          colour: tree.frost > 0.5 ? [0.83, 0.93, 1] : [0.28 + Math.random() * 0.25, 0.56, 0.12],
          grav: -3,
          drag: 0.5,
          rot: Math.random() * 6.283,
          spin: fx.rnd(9),
        });
      }
    }
  }

  function beginEnd(cancelled = false) {
    gravel.visible = false;
    phase = cancelled ? 'cancel' : 'end';
    phaseTime = 0;
    const hadOrbit = impactOrbiting;
    clearAttract();
    clearLens();
    lastChargeCue = -1;
    if (hadOrbit && ruin?.fling) {
      const released = ruin.releaseOrbit?.(impactAt, cancelled ? 0.8 : 2.2);
      releasedTotal += released?.released ?? 0;
      ruin.fling(impactAt, cancelled ? 0.8 : 1.8);
    }
    impactOrbiting = false;
    cue(cancelled ? 'blueCancel' : 'blueEnd', { point: centre, charge });
  }

  function finishIdle() {
    phase = 'idle';
    phaseTime = 0;
    holdTime = 0;
    charge = 0;
    power = 0;
    visual = 0;
    shakeNow = 0;
    smallImpact = 0;
    impactRadius = 0;
    stability = 0;
    struckFlash = 0;
    lastHit = null;
    setVisible(false);
    clearAttract();
    clearLens();
  }

  /**
   * A projectile or another spell strikes the exposed ball. Low blows peel off a
   * bounded number of blocks; a strong blow releases the whole orbit through the
   * same queue used by the physics return path. No decorative-only hit state.
   */
  function strike(point, radius = 0.4, strength = 1, direction = null, source = 'other') {
    if (!exposed()) return null;
    const reach = impactRadius + Math.max(0, radius);
    const d = point.distanceTo(impactAt);
    if (d > reach) return null;
    const falloff = clamp(1 - 0.45 * d / Math.max(reach, 0.001), 0.35, 1);
    const scale = {
      fire: 4.2,
      meteor: 13,
      purple: 28,
      sigil: 38,
      atomic: 82,
      red: 61,
      explosion: 24,
      wind: 2.4,
      other: 3.5,
    }[source] ?? 3.5;
    const damage = Math.max(1, strength * scale * falloff);
    const before = stability;
    stability = Math.max(0, stability - damage);
    ballHits++;
    struckFlash = Math.min(1.6, struckFlash + 0.28 + damage * 0.008);
    shakeNow = Math.max(shakeNow, 0.9 + Math.min(1.8, damage * 0.015));
    if (direction && direction.lengthSq() > 1e-4) struckDir.copy(direction).normalize();
    else struckDir.subVectors(impactAt, point).normalize();

    const whole = source === 'atomic' || damage >= before * 0.78;
    const held = Math.max(0, ruin?.held ?? smallImpact);
    const share = whole ? 1 : clamp(damage / Math.max(24, before), 0.04, 0.72);
    const count = whole ? Infinity : Math.max(6, Math.min(240, Math.round(held * share)));
    const speed = 3.4 + Math.min(26, damage * 0.075);
    let out = { released: 0, trees: 0, remaining: held };
    try { out = ruin?.releaseOrbit?.(impactAt, speed, count) ?? out; } catch (e) { /* the visual hit still lands */ }
    releasedTotal += out.released;
    smallImpact = Math.max(0, smallImpact - out.released);

    const hitRadius = Math.max(3.2, Math.min(12, impactRadius * 0.62 + Math.sqrt(damage) * 0.8));
    try { ruin?.blast?.(impactAt, hitRadius, 1.1 + damage * 0.026); } catch (e) { /* optional physics */ }
    if (whole && strength > 2.4) {
      try { ruin?.heave?.(impactAt.x, impactAt.z, 5 + hitRadius, { sods: 16, clods: 34, power: 1.2, up: 1.4 }); } catch (e) { /* optional */ }
      try { world.dig?.(impactAt.x, impactAt.z, 1.8 + hitRadius * 0.22, 1.1); } catch (e) { /* optional */ }
    }
    try { onAreaHit?.(impactAt, hitRadius, strength * falloff, struckDir, source); } catch (e) { /* optional target damage */ }

    const n = Math.round(38 + Math.min(230, damage * 1.8));
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, up = (Math.random() - 0.25) * 0.9;
      const flat = Math.sqrt(Math.max(0, 1 - up * up)), sp = 8 + Math.random() * (12 + damage * 0.4);
      fx.spawn({
        kind: i % 6 === 0 ? 5 : i % 3 === 0 ? 3 : 1,
        x: impactAt.x + fx.rnd(impactRadius * 0.45),
        y: impactAt.y + fx.rnd(impactRadius * 0.45),
        z: impactAt.z + fx.rnd(impactRadius * 0.45),
        vx: struckDir.x * sp * 0.55 + Math.cos(a) * flat * sp,
        vy: up * sp + 4 + Math.random() * 8,
        vz: struckDir.z * sp * 0.55 + Math.sin(a) * flat * sp,
        life: 0.4 + Math.random() * 0.8,
        size: i % 6 === 0 ? [0.07, 0.02] : [0.12 + Math.random() * 0.18, 0.035],
        colour: i % 6 === 0 ? [2.8, 3.2, 4.8] : [0.24, 0.64, 2.5],
        grav: -3,
        drag: 0.75,
        rot: Math.random() * 6.283,
        spin: fx.rnd(12),
      });
    }

    lastHit = {
      source,
      damage: +damage.toFixed(2),
      released: out.released,
      remaining: out.remaining,
      whole,
      x: impactAt.x,
      y: impactAt.y,
      z: impactAt.z,
    };
    mark('blueStruck', { source, damage: +damage.toFixed(2), released: out.released, remaining: out.remaining, point: impactAt });

    if (whole || out.remaining === 0) beginEnd(false);
    else {
      // A surviving ball is visibly displaced and deformed, while the physics centre follows it.
      const shove = Math.min(1.4, 0.18 + damage / Math.max(40, before) * 1.8);
      impactAt.addScaledVector(struckDir, shove);
      const ground = Math.max(world.ground(impactAt.x, impactAt.z), world.water);
      impactAt.y = Math.max(ground + 0.95, impactAt.y - shove * 0.12);
      centre.copy(impactAt);
    }
    return lastHit;
  }

  function cancel() {
    if (phase === 'idle' || phase === 'cancel') return;
    beginEnd(true);
  }

  function updateCharge(dt) {
    phaseTime += dt;
    holdTime += dt;
    charge = clamp(holdTime / 1.28, 0, 1);
    readHands();
    group.position.copy(centre);
    group.quaternion.copy(camera.quaternion);
    const breath = 0.92 + 0.08 * Math.sin(phaseTime * 7.2);
    const distance = camera.position.distanceTo(centre);
    const coreScale = distance * mix(0.035, 0.066, smooth(charge)) * breath;
    horizon.scale.setScalar(distance * mix(0.022, 0.038, smooth(charge)) * breath);
    core.scale.setScalar(coreScale);
    shell.scale.setScalar(distance * mix(0.045, 0.078, smooth(charge)) * (1 + 0.08 * Math.sin(phaseTime * 4.6)));
    shell.rotation.set(phaseTime * 0.7, -phaseTime * 1.1, phaseTime * 0.45);
    warp.scale.setScalar(distance * mix(0.28, 0.42, smooth(charge)));
    warp.material.uniforms.uTime.value = phaseTime;
    core.material.uniforms.uTime.value = phaseTime;
    power = 0.25 + 0.75 * smooth(charge);
    visual = 1;
    setOpacities(1, true);
    updateHandFilaments(1);
    updateWisps(mix(0.65, 1.35, charge) * (viewThird ? 1.45 : 1), 0.75 + 0.25 * charge);
    spawnIntake((36 + 138 * charge) * dt, 3.2 + 7.5 * charge, 7 + 14 * charge);
    ownAttract(centre, 16 + 58 * charge, 10 + 13 * charge);
    setLens(centre, lensRadius(centre, 0.055 + 0.025 * charge, 1.8), 0.14 + 0.42 * charge, 0.006 + 0.02 * charge, 3.5 + 9 * charge);
    Object.assign(light, {
      x: centre.x, y: centre.y, z: centre.z,
      power: 0.45 + 0.75 * charge,
      radius: 3 + 5 * charge,
      colour: [0.24, 0.7, 2.8],
    });
    if (lastChargeCue < 0 || charge - lastChargeCue > 0.075 || (charge >= 1 && lastChargeCue < 1)) {
      lastChargeCue = charge;
      try { say?.('blueCharge', { charge, x: centre.x, y: centre.y, z: centre.z, third: viewThird }); } catch (e) { /* audio update is optional */ }
    }
  }

  function updateFlight(dt) {
    phaseTime += dt;
    const speed = 34 + 23 * charge + Math.min(12, flightTravelled * 0.65);
    flightTravelled += speed * dt;
    const t = clamp(flightTravelled / flightLength, 0, 1);
    flightPos.lerpVectors(flightStart, flightTarget, t);
    centre.copy(flightPos);
    group.position.copy(centre);
    group.quaternion.copy(camera.quaternion);
    const pulse = 0.94 + 0.06 * Math.sin(phaseTime * 18);
    const distance = camera.position.distanceTo(centre);
    horizon.scale.setScalar(distance * 0.032 * pulse);
    core.scale.setScalar(distance * 0.048 * pulse);
    shell.scale.setScalar(distance * 0.07 * pulse);
    shell.rotation.set(phaseTime * 2.2, -phaseTime * 3.1, phaseTime * 1.5);
    warp.scale.setScalar(distance * (0.29 + 0.03 * Math.sin(phaseTime * 9)));
    warp.material.uniforms.uTime.value = phaseTime;
    core.material.uniforms.uTime.value = phaseTime;
    power = 0.9;
    setOpacities(1, false);
    updateHandFilaments(0);
    updateWisps(1.2, 0.9);
    spawnIntake(125 * dt, 4.4, 18);
    for (let i = 0; i < 3; i++) {
      fx.spawn({
        kind: i === 0 ? 5 : 3,
        x: centre.x + fx.rnd(0.28),
        y: centre.y + fx.rnd(0.28),
        z: centre.z + fx.rnd(0.28),
        vx: -aimDir.x * (17 + Math.random() * 12) + fx.rnd(3),
        vy: -aimDir.y * 17 + fx.rnd(3),
        vz: -aimDir.z * (17 + Math.random() * 12) + fx.rnd(3),
        life: 0.24 + Math.random() * 0.22,
        size: [0.15, 0.02],
        colour: [0.32, 0.78, 2.7],
        drag: 0.4,
      });
    }
    ownAttract(centre, 55 + 20 * charge, 13);
    setLens(centre, lensRadius(centre, 0.06, 2.8), 0.68, 0.075, 9);
    Object.assign(light, {
      x: centre.x, y: centre.y, z: centre.z,
      power: 1.25,
      radius: 9,
      colour: [0.28, 0.8, 3.2],
    });
    if (t >= 1 || flightTravelled >= flightLength) beginImpact();
  }

  function updateImpact(dt) {
    phaseTime += dt;
    const arrive = smooth(Math.min(1, phaseTime / 0.46));
    const closing = smooth(Math.min(1, phaseTime / 1.15));
    const hold = 1 - smooth(clamp((phaseTime - (IMPACT_HOLD - 0.75)) / 0.75, 0, 1));
    centre.copy(impactAt);
    group.position.copy(centre);
    if (struckFlash > 0.001) {
      const a = phaseTime * 77;
      group.position.x += Math.sin(a * 1.7) * struckFlash * 0.24;
      group.position.y += Math.sin(a * 2.3) * struckFlash * 0.17;
      group.position.z += Math.cos(a * 1.3) * struckFlash * 0.24;
    }
    group.quaternion.copy(camera.quaternion);
    const deform = 0.82 + 0.18 * Math.sin(phaseTime * 13 + struckFlash * 9);
    const pulse = 0.94 + 0.06 * Math.sin(phaseTime * 21);
    const distance = camera.position.distanceTo(centre);
    const radius = radiusNow();
    impactRadius = radius * (0.76 + 0.08 * Math.sin(phaseTime * 4.2)) * mix(0.65, 1, hold);
    drawIntake(phaseTime, arrive * hold);
    const horizonScale = distance * mix(0.012, 0.032, arrive) * (1 - 0.32 * (1 - hold)) * pulse;
    horizon.scale.setScalar(horizonScale);
    core.scale.setScalar(distance * mix(0.025, 0.068, arrive) * (1 - 0.25 * (1 - hold)) * pulse * deform);
    shell.scale.set(distance * mix(0.027, 0.07, arrive) * (struckFlash > 0.1 ? deform : 1), distance * mix(0.027, 0.07, arrive) * (1 - 0.1 * deform), distance * mix(0.027, 0.07, arrive) * (1 - 0.24 * (1 - hold)));
    shell.rotation.set(phaseTime * 2.8 + struckFlash, -phaseTime * 2.1, phaseTime * 0.9 - struckFlash * 0.7);
    warp.scale.setScalar(distance * mix(0.25, 0.47, arrive) * (0.76 + 0.24 * hold) * (1 + struckFlash * 0.055));
    warp.material.uniforms.uTime.value = phaseTime;
    core.material.uniforms.uTime.value = phaseTime;
    power = (0.62 + 1.05 * arrive + struckFlash * 0.38) * hold;
    setOpacities(1, false);
    updateHandFilaments(0);
    updateWisps(mix(0.8, 2.6, arrive), 0.75 + 0.25 * hold);
    spawnIntake((110 + 340 * arrive) * dt * (0.5 + 0.5 * hold), mix(4.2, 19, arrive), 14 + 22 * arrive);
    if (!impactOrbiting && ruin?.orbit) {
      impactOrbiting = true;
      smallImpact = 0;
    }
    if (impactOrbiting && ruin?.orbit) {
      ruin.orbit(impactAt, aimDir, mix(7, 19, arrive), 1.2 + 0.82 * arrive, clamp(closing * 1.1, 0, 0.92), dt);
      smallImpact = ruin.held ?? smallImpact;
      impactRadius = Math.max(impactRadius, radiusNow() * 0.88);
    }
    ownAttract(impactAt, 64 + 78 * arrive, 14 + 16 * arrive);
    impactDmgTick += dt;
    if (impactDmgTick >= 0.38) {
      impactDmgTick = 0;
      try { onAreaHit?.(impactAt, 13 + 8 * charge, 1.55 + 0.95 * charge, aimDir, 'blue'); } catch (e) {}
    }
    setLens(impactAt, lensRadius(impactAt, 0.052 + 0.025 * arrive, 3.4) * (0.7 + 0.3 * hold), (0.62 + 0.45 * arrive) * hold, (0.022 + 0.034 * arrive) * hold, 18 + 13 * arrive);
    Object.assign(light, {
      x: centre.x, y: centre.y, z: centre.z,
      power: (1.55 + 1.55 * arrive + struckFlash) * hold,
      radius: 16 + 14 * arrive,
      colour: [0.32, 0.88, 3.5],
    });
    struckFlash = Math.max(0, struckFlash - dt * 3.6);
    shakeNow = Math.max(0, (0.62 + 0.45 * charge) * Math.exp(-phaseTime * 2.8) + struckFlash * 0.8);
    if (phaseTime >= IMPACT_HOLD) beginEnd(false);
  }

  function updateFade(dt, cancelled) {
    phaseTime += dt;
    const dur = cancelled ? 0.3 : 0.72;
    const k = clamp(phaseTime / dur, 0, 1);
    const fade = (1 - k) ** 1.7;
    group.position.copy(centre);
    group.quaternion.copy(camera.quaternion);
    const distance = camera.position.distanceTo(centre);
    warp.scale.setScalar(distance * mix(0.36, 0.1, k));
    horizon.scale.setScalar(distance * mix(0.032, 0.006, k));
    core.scale.setScalar(distance * mix(0.044, 0.006, k));
    shell.scale.setScalar(distance * mix(0.068, 0.008, k));
    power = fade * (cancelled ? 0.45 : 0.7);
    setOpacities(fade, false);
    updateHandFilaments(0);
    updateWisps(mix(1.4, 0.3, k), fade);
    light.power = power * 0.75;
    if (!cancelled && phaseTime < 0.25) spawnIntake(45 * dt, 7, 5);
    if (k >= 1) finishIdle();
  }

  function drawField() {
    field(core.scale.x * 1.1, phaseTime, Math.min(1, power * 1.65), struckFlash);
    shell.material.opacity *= 0.1;
    warp.material.uniforms.uPower.value *= 0.18;
    core.material.uniforms.uPower.value *= 0.35;
  }

  function update(dt, active, eye, aimPoint, aimDirection) {
    dt = Math.max(0, Math.min(0.05, dt));
    if (phase === 'idle') {
      if (active) {
        beginCharge(eye);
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
    warp.scale.setScalar(1.2);
    horizon.scale.setScalar(0.08);
    core.scale.setScalar(0.08);
    shell.scale.setScalar(0.1);
    power = 0.01;
    setOpacities(0.01, true);
    updateWisps(0.5, 0.01);
    setVisible(false);
  }

  return {
    update,
    cancel,
    warm,
    ray,
    strike,
    get active() { return phase !== 'idle'; },
    get exposed() { return exposed(); },
    get phase() { return phase; },
    get charge() { return charge; },
    get power() { return power; },
    get fired() { return firedSerial; },
    get impacted() { return impactSerial; },
    get shake() { return shakeNow; },
    get light() { return light; },
    get lens() { return lensView.on ? lensView : null; },
    get debug() {
      return {
        phase,
        t: +phaseTime.toFixed(3),
        hold: +holdTime.toFixed(3),
        charge: +charge.toFixed(3),
        power: +power.toFixed(3),
        fired: firedSerial,
        impacted: impactSerial,
        attractOwned,
        attract: fx.attract === pull,
        lens: lensView.on,
        lensPower: +lensView.power.toFixed(3),
        held: smallImpact,
        releases: releasedTotal,
        radius: +impactRadius.toFixed(3),
        stability: +stability.toFixed(3),
        hits: ballHits,
        exposed: exposed(),
        lastHit,
        shake: +shakeNow.toFixed(3),
        third: viewThird,
        source: handSource,
        visible: group.visible,
        core: centre.toArray().map((v) => +v.toFixed(3)),
        target: flightTarget.toArray().map((v) => +v.toFixed(3)),
        history: history.slice(),
      };
    },
  };
}
