// Red: a compressed repulsion charge above the raised twin fingers, released
// along the crosshair and detonated as an outward shock.
import * as THREE from 'three';
import { createField } from './limitless.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (t) => {
  t = clamp(t, 0, 1);
  return t * t * (3 - 2 * t);
};

const CORE_VERTEX = /* glsl */ `
  varying vec3 vN;
  varying vec3 vView;
  varying vec3 vLocal;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vN = normalize(mat3(modelMatrix) * normal);
    vView = normalize(cameraPosition - world.xyz);
    vLocal = normalize(position);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const CORE_FRAGMENT = /* glsl */ `
  uniform float uPower;
  uniform float uTime;
  varying vec3 vN;
  varying vec3 vView;
  varying vec3 vLocal;
  void main() {
    float face = clamp(dot(normalize(vN), normalize(vView)), 0.0, 1.0);
    float rim = pow(1.0 - face, 2.35);
    float twist = sin(vLocal.y * 34.0 - uTime * 15.0 + sin(vLocal.x * 17.0 + uTime * 6.0) * 2.2);
    float bands = smoothstep(0.10, 0.96, 0.5 + 0.5 * twist);
    float fracture = smoothstep(
      0.58,
      0.98,
      0.5 + 0.5 * sin(vLocal.x * 29.0 + vLocal.z * 23.0 - uTime * 11.0)
    );
    vec3 dark = vec3(0.025, 0.0005, 0.0015);
    vec3 red = vec3(3.1, 0.035, 0.012);
    vec3 hot = vec3(3.8, 1.65, 1.20);
    float hotFace = smoothstep(0.68, 0.98, face);
    vec3 col = mix(dark, red, smoothstep(0.03, 0.82, face));
    col += red * bands * (0.25 + rim * 0.85);
    col += hot * pow(rim, 4.2) * (0.72 + 0.38 * fracture);
    col += hot * hotFace * (0.82 + 0.34 * bands);
    col += vec3(2.8, 0.45, 0.18) * fracture * (0.12 + 0.38 * bands);
    float alpha = (0.56 + 0.25 * face + 0.18 * bands) * uPower;
    gl_FragColor = vec4(col * uPower, clamp(alpha, 0.0, 0.94));
  }
`;

const DISC_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const DISC_FRAGMENT = /* glsl */ `
  uniform float uPower;
  uniform float uTime;
  uniform float uCharge;
  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    float a = atan(p.y, p.x);
    float breakup = hash(floor(p * 62.0) + floor(uTime * 22.0)) - 0.5;
    float shear = sin(a * 4.0 + r * 21.0 - uTime * 14.0);
    float shear2 = sin(a * 9.0 - r * 32.0 + uTime * 9.0);
    float wedges = smoothstep(0.74, 0.99, shear * 0.72 + shear2 * 0.28 + breakup * 0.13);
    float inward = pow(max(0.0, 1.0 - r), 1.2);
    float core = exp(-pow(r / (0.13 + 0.025 * sin(uTime * 18.0)), 2.0));
    float rim = exp(-pow((r - (0.42 - 0.06 * uCharge)) / 0.034, 2.0));
    float pressure = exp(-pow((r - 0.68) / 0.018, 2.0)) * 0.35;
    float veil = smoothstep(0.97, 0.16, r) * 0.075;
    float alpha = (core * 0.78 + rim * 0.82 + pressure + wedges * inward * 0.24 + veil) * uPower;
    vec3 col = vec3(2.8, 0.09, 0.025) * (core + rim);
    col += vec3(3.2, 1.25, 0.92) * core * 0.72;
    col += vec3(2.1, 0.22, 0.08) * wedges * inward * 0.72;
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.92));
  }
`;

export function createRed({ scene, world, fx, ruin, camera, handAt, isThird, say, onImpact, onAreaHit }) {
  const up = V(0, 1, 0), right = V(1, 0, 0), forward = V(0, 0, -1);
  const finger = V(), centre = V(), aimDir = V();
  const flightStart = V(), flightTarget = V(), flightPos = V(), impactAt = V();
  const tangent = V(), side = V();
  const lensCentre = V();
  const lensView = { on: false, centre: lensCentre, radius: 0.2, power: 0, pull: 0, reach: 4 };
  const light = { x: 0, y: -999, z: 0, power: 0, radius: 1, colour: [3.2, 0.22, 0.08] };
  const shockView = { x: 0, z: 0, r: 1, power: 0 };
  const history = [];

  const group = new THREE.Group();
  group.visible = false;
  scene?.add(group);
  const field = createField(group, 1, 28);

  const core = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1, 5),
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
  core.renderOrder = 11;
  core.frustumCulled = false;
  group.add(core);

  const hotPin = new THREE.Mesh(
    new THREE.SphereGeometry(1, 24, 16),
    new THREE.MeshBasicMaterial({
      color: 0xffe8dc,
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    }),
  );
  hotPin.renderOrder = 14;
  hotPin.frustumCulled = false;
  group.add(hotPin);

  const disc = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.ShaderMaterial({
      uniforms: { uPower: { value: 0 }, uTime: { value: 0 }, uCharge: { value: 0 } },
      vertexShader: DISC_VERTEX,
      fragmentShader: DISC_FRAGMENT,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    }),
  );
  disc.renderOrder = 12;
  disc.frustumCulled = false;
  group.add(disc);

  const shell = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1, 2),
    new THREE.MeshBasicMaterial({
      color: 0xff2b13,
      wireframe: true,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    }),
  );
  shell.renderOrder = 10;
  shell.frustumCulled = false;
  group.add(shell);

  const shard = new THREE.Mesh(
    new THREE.ConeGeometry(0.42, 1, 20, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xfff1e8,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    }),
  );
  shard.renderOrder = 13;
  shard.frustumCulled = false;
  group.add(shard);

  const rings = [];
  for (let i = 0; i < 5; i++) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1, i < 3 ? 0.025 : 0.018, 8, 80),
      new THREE.MeshBasicMaterial({
        color: i === 0 ? 0xfff4ea : 0xff3b18,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
    );
    ring.renderOrder = 9;
    ring.frustumCulled = false;
    group.add(ring);
    rings.push(ring);
  }

  let phase = 'idle';
  let phaseTime = 0;
  let holdTime = 0;
  let charge = 0;
  let power = 0;
  let returnTime = 0;
  let viewThird = false;
  let handSource = 'pending';
  let flightLength = 1;
  let flightTravelled = 0;
  let shakeNow = 0;
  let pushed = 0;
  let lastChargeCue = -1;
  let chargedCue = false;
  let eventSerial = 0;
  let firedSerial = 0;
  let impactSerial = 0;
  let chainHits = 0;
  let aftershock = 0;
  let lastImpact = null;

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
      ...data,
    });
    if (history.length > 64) history.shift();
  }

  function cue(what, data = {}) {
    mark(what, data);
    try { say?.(what, data); } catch (e) { /* the visual continues */ }
  }

  function gestureName() {
    if (phase === 'charge') return 'red';
    if (phase !== 'idle' && returnTime < 0.24) return 'redReturn';
    if (phase !== 'idle') return 'redIdle';
    return '';
  }

  function cameraBasis() {
    right.set(1, 0, 0).applyQuaternion(camera.quaternion);
    up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    forward.set(0, 0, -1).applyQuaternion(camera.quaternion);
  }

  function readFinger() {
    cameraBasis();
    viewThird = Boolean(isThird?.());
    let ok = false;
    try {
      const got = handAt?.('right', finger, viewThird ? 'redChargeThird' : 'redChargeFirst');
      ok = Boolean(got && Number.isFinite(finger.x) && finger.lengthSq() > 0.0001);
    } catch (e) {
      ok = false;
    }
    if (!ok) {
      finger.copy(camera.position)
        .addScaledVector(forward, viewThird ? 0.9 : 0.62)
        .addScaledVector(up, viewThird ? 0.34 : 0.08)
        .addScaledVector(right, viewThird ? 0.24 : 0.12);
      handSource = 'camera-fallback';
    } else {
      handSource = viewThird ? 'third-red-charge' : 'first-red-charge';
    }
    centre.copy(finger).addScaledVector(forward, viewThird ? 0.02 : 0.008).addScaledVector(up, viewThird ? 0.12 : 0.04);
  }

  function setRings(normal, scale, time, mode) {
    for (let i = 0; i < rings.length; i++) {
      const ring = rings[i];
      const offset = i / rings.length;
      const pulse = (time * (mode === 'charge' ? 0.78 : 1.45) + offset) % 1;
      const radius = mode === 'charge'
        ? scale * mix(0.42, 1, pulse)
        : scale * mix(0.18, 1, smooth(pulse));
      ring.scale.setScalar(Math.max(0.0001, radius));
      ring.quaternion.copy(normal);
      ring.rotateZ(time * (i % 2 ? -0.8 : 0.65) + i * 0.74);
      ring.material.opacity = (mode === 'impact' ? 0.45 : 0.09) * (1 - pulse) ** 1.25;
    }
  }

  function clearLens() {
    lensView.on = false;
    lensView.power = 0;
    lensView.pull = 0;
  }

  function setLens(at, radius, strength, pull, reach) {
    lensCentre.copy(at);
    lensView.on = strength > 0.001;
    lensView.radius = radius;
    lensView.power = strength;
    lensView.pull = pull;
    lensView.reach = reach;
  }

  function lensRadius(at, factor, cap) {
    return clamp(camera.position.distanceTo(at) * factor, 0.04, cap);
  }

  function setVisible(on) {
    group.visible = on;
  }

  function spawnCharge(dt, c) {
    const n = (14 + 32 * c) * dt;
    for (let q = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); q > 0; q--) {
      const a = Math.random() * Math.PI * 2;
      const spread = 0.018 + 0.06 * Math.random();
      const speed = 0.65 + 1.35 * Math.random() + 0.65 * c;
      const px = centre.x + Math.cos(a) * spread;
      const py = centre.y + Math.sin(a) * spread;
      const pz = centre.z + fx.rnd(0.18);
      const hot = Math.random() < 0.22;
      fx.spawn({
        kind: hot ? 5 : 3,
        x: px, y: py, z: pz,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        vz: fx.rnd(1.2) + forward.z * 0.8,
        life: 0.18 + Math.random() * 0.28,
        size: hot ? [0.025, 0.006] : [0.009 + 0.005 * c, 0.003],
        colour: hot ? [4.6, 1.65, 1.25] : (Math.random() < 0.48 ? [3.6, 0.12, 0.04] : [2.8, 0.65, 0.35]),
        drag: 2.2,
        rot: Math.random() * 6.283,
        spin: fx.rnd(10),
      });
    }
    if (c > 0.72 && Math.random() < 18 * dt) {
      const a = Math.random() * 6.283;
      const rr = 0.18 + 0.45 * Math.random();
      fx.spawn({
        kind: 2,
        x: centre.x + Math.cos(a) * rr,
        y: centre.y + Math.sin(a) * rr,
        z: centre.z + fx.rnd(0.2),
        vx: Math.cos(a) * (2.5 + 4 * Math.random()),
        vy: Math.sin(a) * (2.5 + 4 * Math.random()),
        vz: -0.7,
        life: 0.42 + Math.random() * 0.35,
        size: [0.12, 0.46],
        colour: [0.52, 0.35, 0.34],
        alpha: 0.16,
        drag: 1.4,
      });
    }
  }

  function spawnReleaseWake(c) {
    for (let i = 0; i < 40 + Math.round(40 * c); i++) {
      const a = Math.random() * Math.PI * 2;
      const rr = 0.03 + Math.random() * 0.16;
      const speed = 5 + Math.random() * 14;
      fx.spawn({
        kind: Math.random() < 0.3 ? 5 : 1,
        x: centre.x + Math.cos(a) * rr,
        y: centre.y + Math.sin(a) * rr,
        z: centre.z + fx.rnd(0.16),
        vx: Math.cos(a) * speed + aimDir.x * (24 + Math.random() * 34),
        vy: Math.sin(a) * speed + aimDir.y * (24 + Math.random() * 34),
        vz: Math.sin(a) * speed + aimDir.z * (24 + Math.random() * 34),
        life: 0.18 + Math.random() * 0.28,
        size: [0.035 + 0.045 * Math.random(), 0.014],
        colour: Math.random() < 0.7 ? [2.8, 0.055, 0.015] : [3.4, 1.15, 1.05],
        drag: 2.5,
      });
    }
  }

  function spawnImpact(c) {
    const radius = 14 + 16 * c;
    const ground = Math.max(world.ground(impactAt.x, impactAt.z), world.water);
    const origin = V(impactAt.x, impactAt.y, impactAt.z);
    try { world.dig?.(impactAt.x, impactAt.z, 3.2 + 4.8 * c, 1.6 + 3.2 * c); } catch (e) { /* optional */ }
    try { pushed = ruin?.blast?.(origin, radius * 1.08, 4.8 + 4.2 * c) ?? 0; } catch (e) { pushed = 0; }
    try { ruin?.heave?.(impactAt.x, impactAt.z, radius * 0.9, { sods: 72 + Math.round(72 * c), clods: 170 + Math.round(190 * c), power: 3.2 + 2.2 * c, up: 3.1 }); } catch (e) { /* optional */ }
    try { fireScorch(impactAt.x, impactAt.z, radius * 0.42); } catch (e) { /* optional */ }
    try { onAreaHit?.(origin, radius * 1.12, 2.5 + 2.8 * c, aimDir, 'red'); } catch (e) { /* optional target damage */ }

    for (let i = 0; i < 340 + Math.round(330 * c); i++) {
      const a = Math.random() * Math.PI * 2;
      const y = (Math.random() - 0.38) * 0.9;
      const flat = Math.sqrt(Math.max(0, 1 - y * y));
      const sp = (18 + Math.random() * 54) * (0.55 + 0.7 * c);
      fx.spawn({
        kind: i % 5 === 0 ? 5 : 1,
        x: impactAt.x,
        y: impactAt.y,
        z: impactAt.z,
        vx: Math.cos(a) * flat * sp,
        vy: y * sp + 7 + 10 * Math.random(),
        vz: Math.sin(a) * flat * sp,
        life: 0.35 + Math.random() * 0.62,
        size: i % 5 === 0 ? [0.11, 0.025] : [0.16 + Math.random() * 0.14, 0.018],
        colour: Math.random() < 0.64 ? [4.2, 0.12, 0.035] : [4.0, 1.7, 1.25],
        grav: -4,
        drag: 1.15,
      });
    }
    for (let i = 0; i < 135; i++) {
      const a = Math.random() * Math.PI * 2;
      fx.spawn({
        kind: 2,
        x: impactAt.x + Math.cos(a) * (1 + Math.random() * 5),
        y: ground + 0.2 + Math.random() * 1.5,
        z: impactAt.z + Math.sin(a) * (1 + Math.random() * 5),
        vx: Math.cos(a) * (8 + Math.random() * 17),
        vy: 0.8 + Math.random() * 4,
        vz: Math.sin(a) * (8 + Math.random() * 17),
        life: 1.1 + Math.random() * 1.2,
        size: [0.65 + Math.random() * 1.2, 2.8 + Math.random() * 2.8],
        colour: [0.62, 0.48, 0.42],
        alpha: 0.24,
        drag: 1.2,
        wind: 0.5,
      });
    }
    for (let i = 0; i < 82; i++) {
      const a = Math.random() * Math.PI * 2;
      const rr = 2 + Math.random() * radius;
      fx.spawn({
        kind: 6,
        x: impactAt.x + Math.cos(a) * rr,
        y: ground + 0.35 + Math.random() * 3,
        z: impactAt.z + Math.sin(a) * rr,
        vx: Math.cos(a) * (7 + Math.random() * 12),
        vy: 2 + Math.random() * 8,
        vz: Math.sin(a) * (7 + Math.random() * 12),
        life: 0.25 + Math.random() * 0.55,
        size: [1.0 + Math.random() * 2.4, 0.25],
        colour: [3.2, 0.18, 0.055],
        alpha: 0.25,
        drag: 1.2,
      });
    }

    for (let t = 1; t < world.trees.length; t++) {
      const tree = world.trees[t];
      const d = Math.hypot(tree.x - impactAt.x, tree.z - impactAt.z);
      if (d > radius * 1.25 || !tree.clumps?.length) continue;
      tree.shake = Math.max(tree.shake ?? 0, 1.15 * (1 - d / (radius * 1.25)));
      world.treeChanged?.(tree);
      const count = Math.round(30 * (1 - d / (radius * 1.25)));
      for (let i = 0; i < count; i++) {
        const clump = tree.clumps[Math.floor(Math.random() * tree.clumps.length)];
        if (!clump) continue;
        const [x, y, z, rr] = clump;
        const dx = x - impactAt.x, dz = z - impactAt.z;
        const len = Math.hypot(dx, dz) || 1;
        const sp = 8 + Math.random() * 18;
        fx.spawn({
          kind: 4,
          x: x + fx.rnd(rr),
          y: y + fx.rnd(rr * 0.5),
          z: z + fx.rnd(rr),
          vx: (dx / len) * sp + fx.rnd(3),
          vy: 2 + Math.random() * 7,
          vz: (dz / len) * sp + fx.rnd(3),
          life: 0.8 + Math.random() * 1.3,
          size: [0.09, 0.09],
          colour: tree.frost > 0.5 ? [0.82, 0.92, 1] : [0.3, 0.56, 0.12],
          grav: -4,
          drag: 0.55,
          rot: Math.random() * 6.283,
          spin: fx.rnd(11),
        });
      }
    }
    return {
      radius,
      pushed,
      damage: +(88 + 112 * c).toFixed(1),
      breakRadius: +(radius * 1.08).toFixed(1),
    };
  }

  function fireScorch(x, z, radius) {
    // Red sears the ground without becoming a fire spell.
    const mark = world.mark;
    if (typeof mark === 'function') world.mark(x, z, radius, 0, 0.6);
  }

  function beginCharge() {
    phase = 'charge';
    phaseTime = 0;
    holdTime = 0;
    charge = 0;
    power = 0.18;
    returnTime = 0;
    lastChargeCue = -1;
    chargedCue = false;
    readFinger();
    setVisible(true);
    cue('redChargeStart', { point: centre, third: viewThird, source: handSource });
  }

  function release(aimPoint, aimDirection) {
    cameraBasis();
    readFinger();
    flightStart.copy(centre);
    flightPos.copy(centre);
    flightTarget.copy(aimPoint);
    aimDir.copy(aimDirection);
    if (!Number.isFinite(flightTarget.x)) flightTarget.copy(camera.position).addScaledVector(forward, 42);
    const floor = Math.max(world.ground(flightTarget.x, flightTarget.z), world.water);
    flightTarget.y = Math.max(flightTarget.y, floor + 0.45);
    const flatDistance = Math.hypot(flightTarget.x - flightStart.x, flightTarget.z - flightStart.z);
    if (flatDistance < 5) {
      flightTarget.copy(flightStart).addScaledVector(aimDir, 5);
      flightTarget.y = Math.max(flightTarget.y, Math.max(world.ground(flightTarget.x, flightTarget.z), world.water) + 0.65);
    }
    flightLength = Math.max(0.001, flightStart.distanceTo(flightTarget));
    flightTravelled = 0;
    returnTime = 0;
    phase = 'flight';
    phaseTime = 0;
    power = 0.9 + 0.25 * charge;
    shakeNow = 0.55 + 0.3 * charge;
    firedSerial++;
    spawnReleaseWake(charge);
    cue('redRelease', { point: flightStart, charge, target: flightTarget.clone(), third: viewThird, source: handSource });
    cue('redFlight', { point: flightStart, charge });
  }

  function beginImpact() {
    phase = 'impact';
    phaseTime = 0;
    impactAt.copy(flightPos);
    const floor = Math.max(world.ground(impactAt.x, impactAt.z), world.water);
    impactAt.y = Math.max(impactAt.y, floor + 0.55);
    centre.copy(impactAt);
    power = 1.6 + 0.5 * charge;
    impactSerial++;
    aftershock = 0;
    chainHits = 0;
    shakeNow = 1.7 + 1.2 * charge;
    Object.assign(shockView, {
      x: impactAt.x,
      z: impactAt.z,
      r: 28 + 20 * charge,
      power: 3.6 + 2.8 * charge,
    });
    const area = spawnImpact(charge) ?? { radius: 14 + 16 * charge, pushed, damage: 88 + 112 * charge };
    lastImpact = {
      charge: +charge.toFixed(3),
      radius: +area.radius.toFixed(2),
      breakRadius: +(area.breakRadius ?? area.radius * 1.08).toFixed(2),
      damage: +(area.damage ?? 88 + 112 * charge).toFixed(1),
      pushed: area.pushed ?? pushed,
      chain: chainHits,
      x: +impactAt.x.toFixed(3),
      y: +impactAt.y.toFixed(3),
      z: +impactAt.z.toFixed(3),
    };
    try { onImpact?.({ point: impactAt, radius: area.radius, power: 3.2 + 5.8 * charge, charge, direction: aimDir }); } catch (e) { /* optional cross-spell hit */ }
    cue('redImpact', { point: impactAt, charge, radius: area.radius });
  }

  function beginEnd(cancelled = false) {
    phase = cancelled ? 'cancel' : 'end';
    phaseTime = 0;
    clearLens();
    cue(cancelled ? 'redCancel' : 'redEnd', { point: centre, charge });
  }

  function finishIdle() {
    phase = 'idle';
    phaseTime = 0;
    holdTime = 0;
    charge = 0;
    power = 0;
    returnTime = 0;
    shakeNow = 0;
    pushed = 0;
    setVisible(false);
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
    charge = clamp(holdTime / 1.32, 0, 1);
    readFinger();
    group.position.copy(centre);
    const distance = camera.position.distanceTo(centre);
    const compression = smooth(charge);
    const breath = 0.94 + 0.06 * Math.sin(phaseTime * 12.5);
    const coreScale = distance * mix(0.041, 0.029, compression) * breath;
    core.scale.setScalar(coreScale);
    core.rotation.set(phaseTime * 0.72, -phaseTime * 1.2, phaseTime * 0.43);
    core.material.uniforms.uTime.value = phaseTime;
    disc.quaternion.copy(camera.quaternion);
    disc.scale.setScalar(distance * mix(0.105, 0.165, compression) * breath);
    disc.material.uniforms.uTime.value = phaseTime;
    disc.material.uniforms.uCharge.value = charge;
    shell.scale.setScalar(distance * mix(0.042, 0.032, compression));
    shell.rotation.set(phaseTime * 1.4, -phaseTime * 1.9, phaseTime * 0.7);
    const normal = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), forward);
    setRings(normal, distance * mix(0.11, 0.17, compression), phaseTime, 'charge');
    shard.material.opacity = 0;
    power = 0.22 + 0.9 * compression;
    core.material.uniforms.uPower.value = power;
    hotPin.scale.setScalar(distance * mix(0.005, 0.0065, compression));
    hotPin.material.opacity = 0.82 + 0.16 * compression;
    disc.material.uniforms.uPower.value = power;
    shell.material.opacity = (0.09 + 0.18 * compression) * power;
    spawnCharge(dt, charge);
    setLens(centre, lensRadius(centre, 0.075 + 0.035 * charge, 2.2), 0.12 + 0.28 * charge, -0.005 - 0.014 * charge, 2.5 + 5 * charge);
    Object.assign(light, {
      x: centre.x, y: centre.y, z: centre.z,
      power: 0.52 + 0.88 * charge,
      radius: 2 + 4 * charge,
      colour: [3.4, 0.16, 0.055],
    });
    if (lastChargeCue < 0 || charge - lastChargeCue > 0.07 || (charge >= 1 && lastChargeCue < 1)) {
      lastChargeCue = charge;
      try { say?.('redCharge', { charge, x: centre.x, y: centre.y, z: centre.z, third: viewThird }); } catch (e) { /* optional */ }
    }
    if (!chargedCue && charge >= 0.985) {
      chargedCue = true;
      cue('redCharged', { point: centre, charge });
    }
  }

  function updateFlight(dt) {
    phaseTime += dt;
    const speed = 48 + 68 * charge + Math.min(18, flightTravelled * 0.7);
    flightTravelled += speed * dt;
    const t = clamp(flightTravelled / flightLength, 0, 1);
    flightPos.lerpVectors(flightStart, flightTarget, t);
    centre.copy(flightPos);
    group.position.copy(centre);
    const distance = camera.position.distanceTo(centre);
    const pulse = 0.95 + 0.05 * Math.sin(phaseTime * 28);
    core.scale.setScalar(distance * 0.028 * pulse);
    core.rotation.set(phaseTime * 2.6, -phaseTime * 3.4, phaseTime * 1.8);
    core.material.uniforms.uTime.value = phaseTime;
    disc.quaternion.copy(camera.quaternion);
    disc.scale.setScalar(distance * 0.13 * pulse);
    disc.material.uniforms.uTime.value = phaseTime;
    disc.material.uniforms.uCharge.value = charge;
    shell.scale.setScalar(distance * 0.043);
    shell.rotation.set(phaseTime * 3.2, -phaseTime * 3.9, phaseTime * 2.4);
    shard.quaternion.setFromUnitVectors(up, aimDir);
    shard.position.set(0, 0, 0).addScaledVector(aimDir, -0.48 - 0.2 * charge);
    shard.scale.set(0.8 + 0.25 * charge, 2.1 + 1.8 * charge, 0.8 + 0.25 * charge);
    shard.material.opacity = 0.8;
    const normal = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), aimDir);
    setRings(normal, 0.48 + 0.22 * charge, phaseTime, 'flight');
    power = 1.2;
    core.material.uniforms.uPower.value = power;
    hotPin.scale.setScalar(distance * 0.0085 * pulse);
    hotPin.material.opacity = 0.96;
    disc.material.uniforms.uPower.value = power;
    shell.material.opacity = 0.2;
    const n = 82 * dt;
    for (let q = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); q > 0; q--) {
      fx.spawn({
        kind: Math.random() < 0.3 ? 5 : 1,
        x: centre.x - aimDir.x * Math.random() * 1.1 + fx.rnd(0.12),
        y: centre.y - aimDir.y * Math.random() * 1.1 + fx.rnd(0.12),
        z: centre.z - aimDir.z * Math.random() * 1.1 + fx.rnd(0.12),
        vx: -aimDir.x * (16 + Math.random() * 22) + fx.rnd(4),
        vy: -aimDir.y * (16 + Math.random() * 22) + fx.rnd(4),
        vz: -aimDir.z * (16 + Math.random() * 22) + fx.rnd(4),
        life: 0.16 + Math.random() * 0.22,
        size: [0.035 + 0.055 * Math.random(), 0.012],
        colour: Math.random() < 0.72 ? [2.9, 0.06, 0.018] : [3.2, 1.05, 0.9],
        drag: 0.8,
      });
    }
    setLens(centre, lensRadius(centre, 0.05, 2.4), 0.42, -0.018, 7);
    Object.assign(light, {
      x: centre.x, y: centre.y, z: centre.z,
      power: 1.18,
      radius: 6,
      colour: [3.6, 0.16, 0.055],
    });
    const floor = Math.max(world.ground(centre.x, centre.z), world.water);
    let treeHit = false;
    for (let i = 1; i < world.trees.length; i++) {
      const tree = world.trees[i];
      if (!tree.clumps?.some(([x, y, z, r]) => Math.hypot(x - centre.x, y - centre.y, z - centre.z) < r + 0.4)) continue;
      treeHit = true;
      break;
    }
    let blockHit = false;
    try { blockHit = Boolean(ruin?.touches?.(centre, 0.38)); } catch (e) { blockHit = false; }
    if (t >= 1 || centre.y <= floor + 0.18 || treeHit || blockHit) beginImpact();
  }

  function updateImpact(dt) {
    phaseTime += dt;
    const dur = 0.64;
    const k = clamp(phaseTime / dur, 0, 1);
    const arrive = smooth(Math.min(1, k / 0.13));
    const fade = (1 - smooth(Math.max(0, (k - 0.55) / 0.45)));
    centre.copy(impactAt);
    group.position.copy(centre);
    const distance = camera.position.distanceTo(centre);
    core.scale.setScalar(distance * mix(0.024, 0.072, arrive) * (0.55 + 0.45 * fade));
    core.rotation.set(phaseTime * 2.1, -phaseTime * 2.7, phaseTime * 1.3);
    core.material.uniforms.uTime.value = phaseTime;
    disc.quaternion.copy(camera.quaternion);
    disc.scale.setScalar(distance * mix(0.18, 0.52, arrive) * (0.65 + 0.35 * fade));
    disc.material.uniforms.uTime.value = phaseTime;
    disc.material.uniforms.uCharge.value = charge;
    shell.scale.setScalar(distance * mix(0.05, 0.13, arrive) * (0.6 + 0.4 * fade));
    shell.rotation.set(phaseTime * 2.8, -phaseTime * 2.2, phaseTime);
    shard.material.opacity = 0;
    const normal = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), aimDir);
    const front = (1 - (1 - k) ** 3) * (lastImpact?.radius ?? 16);
    for (let i = 0; i < rings.length; i++) {
      const ring = rings[i];
      ring.quaternion.copy(normal);
      ring.scale.setScalar(front * (1 - i * 0.085));
      ring.material.opacity = fade * (i === 0 ? 0.72 : 0.23);
    }
    power = (1.7 + 0.6 * arrive) * fade;
    core.material.uniforms.uPower.value = power;
    hotPin.scale.setScalar(distance * mix(0.012, 0.024, arrive) * (0.72 + 0.28 * fade));
    hotPin.material.opacity = 0.94 * fade;
    disc.material.uniforms.uPower.value = power;
    shell.material.opacity = 0.24 * fade;
    setLens(impactAt, Math.max(0.1, front * 0.64), (0.62 * arrive + 0.18) * fade, -0.025 - 0.04 * arrive, 15 + 8 * arrive);
    shockView.x = impactAt.x;
    shockView.z = impactAt.z;
    shockView.r = (28 + 20 * charge) * (0.78 + 0.42 * arrive);
    shockView.power = (3.6 + 2.8 * charge) * fade;
    Object.assign(light, {
      x: centre.x, y: centre.y, z: centre.z,
      power: (1.45 + 1.7 * arrive) * fade,
      radius: 11 + 12 * arrive,
      colour: [4.2, 0.2, 0.065],
    });
    shakeNow = Math.max(0, (1.65 + 1.2 * charge) * Math.exp(-phaseTime * 4.2));
    if (aftershock === 0 && phaseTime >= 0.09) {
      aftershock = 1;
      try { chainHits += ruin?.blast?.(impactAt, 9 + 8 * charge, 2.2 + 1.8 * charge) ?? 0; } catch (e) { /* optional */ }
      if (lastImpact) lastImpact.chain = chainHits;
    } else if (aftershock === 1 && phaseTime >= 0.24) {
      aftershock = 2;
      try { chainHits += ruin?.blast?.(impactAt, 6 + 4 * charge, 1.2 + 1.1 * charge) ?? 0; } catch (e) { /* optional */ }
      if (lastImpact) lastImpact.chain = chainHits;
    }
    if (k >= 1) beginEnd(false);
  }

  function updateFade(dt, cancelled) {
    phaseTime += dt;
    const dur = cancelled ? 0.22 : 0.5;
    const k = clamp(phaseTime / dur, 0, 1);
    const fade = (1 - k) ** 1.45;
    group.position.copy(centre);
    const distance = camera.position.distanceTo(centre);
    core.scale.setScalar(distance * mix(0.045, 0.005, k));
    disc.quaternion.copy(camera.quaternion);
    disc.scale.setScalar(distance * mix(0.26, 0.025, k));
    shell.scale.setScalar(distance * mix(0.08, 0.008, k));
    shard.material.opacity = 0;
    const normal = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), aimDir);
    setRings(normal, distance * mix(0.36, 0.04, k), phaseTime + 0.6, 'impact');
    power = fade * (cancelled ? 0.34 : 0.65);
    core.material.uniforms.uPower.value = power;
    hotPin.scale.setScalar(distance * mix(0.02, 0.002, k));
    hotPin.material.opacity = 0.8 * fade;
    disc.material.uniforms.uPower.value = power;
    shell.material.opacity = 0.12 * fade;
    light.power = power * 0.7;
    shockView.power *= Math.exp(-dt * 7);
    lensView.power *= Math.exp(-dt * 10);
    if (k >= 1) finishIdle();
  }

  function drawField() {
    const blast = phase === 'impact' ? Math.exp(-phaseTime * 4.5) : 0;
    field(core.scale.x * (1.12 + blast), phaseTime, Math.min(1, power * 1.5), blast, camera.quaternion);
    shell.material.opacity *= 0.12;
    disc.material.uniforms.uPower.value *= 0.25;
    core.material.uniforms.uPower.value *= 0.34;
  }

  function update(dt, active, eye, aimPoint, aimDirection) {
    dt = Math.max(0, Math.min(0.05, dt));
    if (phase === 'idle') {
      if (active) {
        beginCharge();
        updateCharge(dt);
        drawField();
      }
      return;
    }
    if (phase === 'charge') {
      if (active) updateCharge(dt);
      else release(aimPoint, aimDirection);
    } else if (phase === 'flight') {
      returnTime += dt;
      updateFlight(dt);
    } else if (phase === 'impact') {
      returnTime += dt;
      updateImpact(dt);
    } else if (phase === 'end') {
      returnTime += dt;
      updateFade(dt, false);
    } else if (phase === 'cancel') {
      returnTime += dt;
      updateFade(dt, true);
    }
    if (group.visible) drawField();
  }

  function warm(eye = camera) {
    if (phase !== 'idle') return;
    setVisible(true);
    group.position.copy(eye.position).addScaledVector(forward.set(0, 0, -1).applyQuaternion(eye.quaternion), 6);
    core.scale.setScalar(0.05);
    disc.scale.setScalar(0.1);
    shell.scale.setScalar(0.06);
    core.material.uniforms.uPower.value = 0.01;
    disc.material.uniforms.uPower.value = 0.01;
    setVisible(false);
  }

  return {
    update,
    cancel,
    clear,
    warm,
    get active() { return phase !== 'idle'; },
    get phase() { return phase; },
    get charge() { return charge; },
    get fired() { return firedSerial; },
    get impacted() { return impactSerial; },
    get gesture() { return gestureName(); },
    get shake() { return shakeNow; },
    get light() { return light; },
    get shock() { return shockView; },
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
        pushed,
        chain: chainHits,
        lastImpact,
        lens: lensView.on,
        lensPower: +lensView.power.toFixed(3),
        third: viewThird,
        source: handSource,
        gesture: gestureName(),
        visible: group.visible,
        core: centre.toArray().map((v) => +v.toFixed(3)),
        finger: finger.toArray().map((v) => +v.toFixed(3)),
        target: flightTarget.toArray().map((v) => +v.toFixed(3)),
        history: history.slice(),
      };
    },
  };
}
