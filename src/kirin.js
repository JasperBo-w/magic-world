import * as THREE from 'three';

// 雷遁·麒麟（Kirin）：
// 蓄力引动高空积雨雷云与千鸟导雷电弧，凝聚高对比度青蓝雷兽麒麟；
// 松手（或蓄满）后麒麟昂首咆哮，以落雷之势贯天俯冲，炸出巨型深坑并连环摧毁大片建筑与树木。

const TAU = Math.PI * 2;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (a, b, v) => {
  const t = clamp01((v - a) / Math.max(1e-6, b - a));
  return t * t * (3 - 2 * t);
};

const KIRIN_TIME = Object.freeze({
  MIN_RELEASE: 0.52,
  FULL_CHARGE: 1.65,
  AUTO_RELEASE: 2.35,
  MANIFEST: 0.58,
  DIVE: 0.30,
  IMPACT: 1.65,
  AFTER: 2.35,
});

const CLOUD_Y = 42;
const smoother = (a, b, v) => {
  const t = clamp01((v - a) / Math.max(1e-6, b - a));
  return t * t * t * (t * (t * 6 - 15) + 10);
};

const CLOUD_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

const CLOUD_FRAG = /* glsl */ `
  uniform float uNow;
  uniform float uPower;
  uniform float uFlash;
  uniform float uLayer;
  varying vec2 vUv;

  float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n2(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x),
               mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  float fbm(vec2 p) {
    float s = 0.0, a = 0.52;
    for (int i = 0; i < 4; i++) {
      s += a * n2(p);
      p = p * 2.08 + vec2(3.7, -5.1);
      a *= 0.5;
    }
    return s;
  }

  void main() {
    vec2 q = (vUv - 0.5) * 2.0;
    float r = length(q);
    if (r > 1.0 || uPower < 0.002) discard;

    float a = atan(q.y, q.x);
    float swirl = a + (1.0 - r) * (2.8 + uLayer * 0.65) - uNow * (0.45 + uLayer * 0.2);
    vec2 p = vec2(cos(swirl), sin(swirl)) * (r * 3.1) + vec2(uNow * 0.12, -uNow * 0.08);
    float cloud = fbm(p + uLayer * 4.3);
    float detail = fbm(p * 2.5 - uNow * 0.42);

    float edge = 1.0 - smoothstep(0.46, 0.99, r + (cloud - 0.5) * 0.25);
    float eyeRing = exp(-pow((r - 0.22) * 8.5, 2.0));
    float eyeCore = 1.0 - smoothstep(0.0, 0.20, r);
    float veins = pow(max(0.0, 1.0 - abs(detail - 0.52) * 12.0), 3.4);
    float pulse = 0.5 + 0.5 * sin(uNow * 15.0 + a * 3.0 + uLayer * 2.1);

    // Brooding dark indigo storm banks with bright electric cracks
    vec3 dark = mix(vec3(0.02, 0.04, 0.10), vec3(0.07, 0.13, 0.26), cloud);
    vec3 elec = mix(vec3(0.14, 0.68, 1.0), vec3(0.88, 0.97, 1.0), clamp(uFlash * 0.65 + veins * 0.5, 0.0, 1.0));
    float glow = (veins * pulse * 0.95 + eyeRing * 0.85 + eyeCore * 0.55) * (0.4 + 1.05 * uFlash);
    vec3 col = dark + elec * glow * 1.15;
    float alpha = clamp(edge * (0.72 + 0.28 * cloud) * uPower, 0.0, 0.96);
    gl_FragColor = vec4(col, alpha);
  }`;

// High-contrast translucent cobalt-plasma shader so Kirin's dragon silhouette, jaw, brow & coils read sharply!
const DRAGON_BODY_VERT = /* glsl */ `
  uniform float uNow;
  uniform float uCrack;
  varying vec3 vN;
  varying vec3 vV;
  varying vec3 vLocal;
  void main() {
    float jitter = sin(position.x * 9.0 + uNow * 27.0)
                 * sin(position.y * 8.0 - uNow * 21.0)
                 * sin(position.z * 9.0 + uNow * 29.0);
    vec3 displaced = position + normal * jitter * uCrack;
    vec4 mv = modelViewMatrix * vec4(displaced, 1.0);
    vN = normalize(normalMatrix * normal);
    vV = normalize(-mv.xyz);
    vLocal = position;
    gl_Position = projectionMatrix * mv;
  }`;

const DRAGON_BODY_FRAG = /* glsl */ `
  uniform float uNow;
  uniform float uPower;
  varying vec3 vN;
  varying vec3 vV;
  varying vec3 vLocal;
  void main() {
    if (uPower < 0.002) discard;
    float ndv = abs(dot(normalize(vN), normalize(vV)));
    float rim = pow(1.0 - ndv, 1.55);
    float arc1 = pow(max(0.0, sin(vLocal.z * 7.5 - uNow * 28.0 + sin(vLocal.x * 6.0 + vLocal.y * 5.0) * 2.1)), 7.0);
    float arc2 = pow(max(0.0, sin(vLocal.y * 11.0 + uNow * 34.0 - vLocal.x * 8.0)), 9.0);
    // Deep electric sapphire interior -> vibrant cyan edge -> blazing white-cyan lightning veins
    vec3 deep = vec3(0.05, 0.22, 0.78);
    vec3 mid = vec3(0.16, 0.72, 1.0);
    vec3 hot = vec3(0.95, 0.99, 1.0);
    vec3 col = mix(deep, mid, clamp(rim * 0.92 + 0.22, 0.0, 1.0));
    col = mix(col, hot, clamp(rim * rim * 0.82 + arc1 * 0.9 + arc2 * 0.65, 0.0, 1.0));
    col *= 1.15 + rim * 0.85 + arc1 * 0.65;
    float alpha = clamp((0.86 + rim * 0.14) * uPower, 0.0, 0.98);
    gl_FragColor = vec4(col, alpha);
  }`;

// Blazing additive shader for horns, fangs, claws, dorsal spikes & glowing halo
const DRAGON_EDGE_FRAG = /* glsl */ `
  uniform float uNow;
  uniform float uPower;
  varying vec3 vN;
  varying vec3 vV;
  varying vec3 vLocal;
  void main() {
    if (uPower < 0.002) discard;
    float ndv = abs(dot(normalize(vN), normalize(vV)));
    float rim = pow(1.0 - ndv, 1.3);
    float pulse = 0.82 + 0.18 * sin(vLocal.y * 14.0 - uNow * 32.0);
    vec3 col = mix(vec3(0.32, 0.88, 1.0), vec3(1.0, 1.0, 1.0), clamp(0.45 + rim * 0.55, 0.0, 1.0));
    gl_FragColor = vec4(col * (1.35 * pulse), clamp((0.68 + rim * 0.32) * uPower, 0.0, 0.98));
  }`;

const PILLAR_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

const PILLAR_FRAG = /* glsl */ `
  uniform float uNow;
  uniform float uPower;
  uniform float uFront;
  uniform float uLayer;
  varying vec2 vUv;

  float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }
  float noise(float x) {
    float i = floor(x), f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(hash(i), hash(i + 1.0), f);
  }

  void main() {
    if (uPower < 0.002) discard;
    float h = vUv.y;
    float a = vUv.x * 6.2831853;
    float twist = sin(a * (6.0 + uLayer * 4.0) - h * 26.0 + uNow * 34.0);
    float bolt = pow(max(0.0, twist), 5.0);
    float zig = pow(max(0.0, sin(a * 11.0 + h * 42.0 - uNow * 48.0 + uLayer * 2.0)), 7.0);
    float flicker = 0.78 + 0.22 * noise(h * 38.0 - uNow * 45.0 + uLayer * 7.0);
    float cut = smoothstep(uFront - 0.12, uFront, h);
    float ends = smoothstep(0.0, 0.03, h) * (1.0 - smoothstep(0.95, 1.0, h));
    vec3 col = mix(vec3(0.14, 0.72, 1.0), vec3(0.96, 0.99, 1.0), clamp(0.4 + bolt * 0.6 + zig * 0.4, 0.0, 1.0));
    float alpha = uPower * cut * ends * flicker * (0.3 + bolt * 0.64 + zig * 0.45);
    gl_FragColor = vec4(col * (1.28 + bolt * 0.92 + zig * 0.65), min(0.95, alpha));
  }`;

const DOME_VERT = /* glsl */ `
  varying vec3 vN;
  varying vec3 vV;
  varying vec3 vP;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vN = normalize(normalMatrix * normal);
    vV = normalize(-mv.xyz);
    vP = position;
    gl_Position = projectionMatrix * mv;
  }`;

const DOME_FRAG = /* glsl */ `
  uniform float uNow;
  uniform float uPower;
  varying vec3 vN;
  varying vec3 vV;
  varying vec3 vP;
  void main() {
    if (uPower < 0.002) discard;
    float facing = abs(dot(normalize(vN), normalize(vV)));
    float rim = pow(1.0 - facing, 1.75);
    float web = pow(max(0.0, sin(vP.x * 16.0 + uNow * 22.0) * sin(vP.z * 16.0 - uNow * 19.0) + sin(vP.y * 22.0 - uNow * 27.0) * 0.5), 4.0);
    vec3 col = mix(vec3(0.16, 0.74, 1.0), vec3(0.95, 0.99, 1.0), clamp(rim * 0.6 + web * 0.72, 0.0, 1.0));
    float alpha = uPower * (0.08 + rim * 0.68 + web * 0.44);
    gl_FragColor = vec4(col * (1.15 + rim * 1.45 + web), min(0.84, alpha));
  }`;

const RING_FRAG = /* glsl */ `
  uniform float uNow;
  uniform float uPower;
  uniform float uCharge;
  varying vec2 vUv;
  void main() {
    vec2 q = (vUv - 0.5) * 2.0;
    float r = length(q);
    if (r > 1.0 || uPower < 0.002) discard;
    float a = atan(q.y, q.x);
    float jitter = 0.025 * sin(a * 14.0 + uNow * 26.0) + 0.015 * sin(a * 29.0 - uNow * 38.0);
    float ring1 = exp(-pow((r - (0.86 + jitter)) * 22.0, 2.0));
    float ring2 = exp(-pow((r - (0.58 - jitter * 0.8)) * 26.0, 2.0)) * (0.4 + 0.6 * uCharge);
    float spokes = pow(max(0.0, sin(a * 8.0 + sin(r * 16.0 - uNow * 12.0) * 1.8)), 10.0) * smoothstep(0.12, 0.88, r) * (1.0 - smoothstep(0.88, 1.0, r));
    float core = exp(-r * r * 12.0) * (0.28 + 0.55 * uCharge);
    float I = ring1 * 1.3 + ring2 * 0.85 + spokes * (0.45 + 0.75 * uCharge) + core;
    vec3 col = mix(vec3(0.16, 0.74, 1.0), vec3(0.96, 0.99, 1.0), clamp(ring1 * 0.7 + core * 0.6, 0.0, 1.0));
    gl_FragColor = vec4(col * I * uPower * 1.35, clamp(I * uPower * 0.92, 0.0, 0.95));
  }`;

// Glowing cross-ribbon volumetric lightning bolt shader (white-hot center + electric cyan halo!)
const BOLT_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

const BOLT_FRAG = /* glsl */ `
  uniform float uPower;
  uniform vec3 uOuter;
  varying vec2 vUv;
  void main() {
    if (uPower < 0.002) discard;
    float d = abs(vUv.x - 0.5) * 2.0;
    float core = exp(-d * d * 18.0);
    float halo = pow(max(0.0, 1.0 - d), 1.9);
    float endFade = smoothstep(0.0, 0.06, vUv.y) * (1.0 - smoothstep(0.94, 1.0, vUv.y));
    vec3 col = uOuter * halo * 1.35 + vec3(1.0, 1.0, 1.0) * core * 2.1;
    float alpha = clamp((halo * 0.78 + core * 0.95) * endFade * uPower, 0.0, 1.0);
    gl_FragColor = vec4(col, alpha);
  }`;

const _bDir = V(), _bSide1 = V(), _bSide2 = V(), _bUp = V(0, 1, 0), _bAlt = V(1, 0, 0);

/**
 * Reusable volumetric 3D lightning ribbon (two perpendicular crossed strips along a jagged path).
 * Reads cleanly as thick glowing anime lightning from ANY viewing angle, with zero per-frame GC.
 */
function createBoltRibbon(segments, outerHex = '#29b6ff') {
  // 2 crossed strips * (segments + 1) * 2 vertices
  const vertsPerStrip = (segments + 1) * 2;
  const pos = new Float32Array(vertsPerStrip * 2 * 3);
  const uv = new Float32Array(vertsPerStrip * 2 * 2);
  const indices = [];

  for (let strip = 0; strip < 2; strip++) {
    const baseV = strip * vertsPerStrip;
    for (let i = 0; i <= segments; i++) {
      const v = i / segments;
      const idx = (baseV + i * 2) * 2;
      uv[idx] = 0; uv[idx + 1] = v;
      uv[idx + 2] = 1; uv[idx + 3] = v;
    }
    for (let i = 0; i < segments; i++) {
      const a = baseV + i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(indices);

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uPower: { value: 1 },
      uOuter: { value: new THREE.Color(outerHex) },
    },
    vertexShader: BOLT_VERT,
    fragmentShader: BOLT_FRAG,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.renderOrder = 7;
  return { mesh, pos, mat, segments, vertsPerStrip };
}

function writeBoltRibbon(bolt, start, end, jitter, width, seed, bendX = 0, bendZ = 0) {
  const { pos, segments, vertsPerStrip } = bolt;
  _bDir.subVectors(end, start);
  const len = _bDir.length();
  if (len < 1e-4) return;
  _bDir.divideScalar(len);
  const ref = Math.abs(_bDir.y) > 0.92 ? _bAlt : _bUp;
  _bSide1.crossVectors(_bDir, ref).normalize();
  _bSide2.crossVectors(_bDir, _bSide1).normalize();

  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const dz = end.z - start.z;

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const mid = Math.sin(Math.PI * t);
    const k = seed * 19.37 + i * 7.73;
    const j1 = (Math.sin(k * 1.7) * 0.62 + Math.cos(k * 4.1) * 0.38) * jitter * mid;
    const j2 = (Math.cos(k * 2.1) * 0.62 + Math.sin(k * 4.5) * 0.38) * jitter * mid;

    const cx = start.x + dx * t + _bSide1.x * j1 + _bSide2.x * j2 + bendX * mid;
    const cy = start.y + dy * t + _bSide1.y * j1 + _bSide2.y * j2;
    const cz = start.z + dz * t + _bSide1.z * j1 + _bSide2.z * j2 + bendZ * mid;

    const hw = width * (0.42 + 0.58 * Math.sin(Math.PI * (0.15 + 0.7 * t)));

    // Strip 0 (aligned along _bSide1)
    let p0 = i * 2 * 3;
    pos[p0] = cx - _bSide1.x * hw;
    pos[p0 + 1] = cy - _bSide1.y * hw;
    pos[p0 + 2] = cz - _bSide1.z * hw;
    pos[p0 + 3] = cx + _bSide1.x * hw;
    pos[p0 + 4] = cy + _bSide1.y * hw;
    pos[p0 + 5] = cz + _bSide1.z * hw;

    // Strip 1 (aligned along _bSide2)
    let p1 = (vertsPerStrip + i * 2) * 3;
    pos[p1] = cx - _bSide2.x * hw;
    pos[p1 + 1] = cy - _bSide2.y * hw;
    pos[p1 + 2] = cz - _bSide2.z * hw;
    pos[p1 + 3] = cx + _bSide2.x * hw;
    pos[p1 + 4] = cy + _bSide2.y * hw;
    pos[p1 + 5] = cz + _bSide2.z * hw;
  }
  bolt.mesh.geometry.attributes.position.needsUpdate = true;
}

/**
 * Sculpt Sasuke's iconic Kirin (雷兽·麒麟):
 * Deep electric-sapphire translucent dragon body with blazing cyan-white horns, roaring jaws,
 * glowing fierce eyes, spiked lightning mane, sinuous coiling neck/torso, foreclaws & volumetric aura arcs.
 */
function buildKirinDragon(bodyMat, edgeMat, eyeMat) {
  const beast = new THREE.Group();
  beast.visible = false;

  // --- Sculpted Dragon Head (looking along +Z in local space) ---
  const head = new THREE.Group();
  beast.add(head);

  const skull = new THREE.Mesh(new THREE.OctahedronGeometry(2.05, 2), bodyMat);
  skull.scale.set(0.98, 0.9, 1.55);
  head.add(skull);

  // Elongated fierce upper snout
  const snout = new THREE.Mesh(new THREE.ConeGeometry(1.42, 4.6, 7), bodyMat);
  snout.rotation.x = Math.PI / 2;
  snout.scale.set(0.86, 1.0, 0.58);
  snout.position.set(0, 0.34, 3.15);
  head.add(snout);

  // Snout crest & brow horns
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.62, 3.8), edgeMat);
  ridge.position.set(0, 1.15, 2.25);
  ridge.rotation.x = 0.14;
  head.add(ridge);

  for (const s of [-1, 1]) {
    const brow = new THREE.Mesh(new THREE.ConeGeometry(0.5, 2.6, 5), edgeMat);
    brow.position.set(s * 1.02, 1.05, 1.25);
    brow.rotation.set(-0.48, s * 0.24, s * -0.58);
    head.add(brow);
  }

  // Roaring lower jaw
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.52, 0.55);
  head.add(jaw);
  const lowerJaw = new THREE.Mesh(new THREE.ConeGeometry(1.12, 3.9, 6), bodyMat);
  lowerJaw.rotation.x = Math.PI / 2;
  lowerJaw.scale.set(0.82, 1.0, 0.45);
  lowerJaw.position.set(0, -0.18, 2.2);
  jaw.add(lowerJaw);

  // Inner blazing mouth plasma glow
  const mouthGlow = new THREE.Mesh(new THREE.SphereGeometry(0.95, 12, 10), eyeMat);
  mouthGlow.position.set(0, -0.22, 1.85);
  mouthGlow.scale.set(0.85, 0.65, 1.45);
  head.add(mouthGlow);

  // Sharp lightning fangs
  for (const s of [-1, 1]) {
    const uf = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.25, 4), eyeMat);
    uf.rotation.x = Math.PI;
    uf.position.set(s * 0.72, -0.45, 3.45);
    head.add(uf);

    const lf = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.95, 4), eyeMat);
    lf.position.set(s * 0.56, 0.26, 2.95);
    jaw.add(lf);
  }

  // Slanted blazing eyes
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.OctahedronGeometry(0.54, 1), eyeMat);
    eye.scale.set(0.55, 0.42, 1.65);
    eye.position.set(s * 1.15, 0.48, 1.45);
    eye.rotation.set(0.1, s * 0.38, s * -0.34);
    head.add(eye);
  }

  // Signature giant swept-back branching Kirin horns!
  for (const s of [-1, 1]) {
    const hornBase = new THREE.Mesh(new THREE.ConeGeometry(0.55, 7.2, 6), edgeMat);
    hornBase.position.set(s * 1.5, 2.55, -2.15);
    hornBase.rotation.set(-1.02, s * 0.26, s * -0.46);
    head.add(hornBase);

    const hornFork = new THREE.Mesh(new THREE.ConeGeometry(0.32, 4.4, 5), eyeMat);
    hornFork.position.set(s * 2.5, 3.9, -3.4);
    hornFork.rotation.set(-0.78, s * 0.46, s * -0.72);
    head.add(hornFork);

    const whisker = new THREE.Mesh(new THREE.ConeGeometry(0.2, 5.6, 5), edgeMat);
    whisker.position.set(s * 1.75, -0.4, 1.4);
    whisker.rotation.set(-1.35, s * 0.58, s * -0.75);
    head.add(whisker);
  }

  // Explosive jagged lightning mane spikes behind the skull
  const maneSpikes = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    const len = 4.2 + (i % 3) * 1.65;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.52, len, 5), i % 2 === 0 ? bodyMat : edgeMat);
    spike.position.set(Math.cos(a) * 1.95, Math.sin(a) * 1.75, -1.75 - (i % 2) * 0.5);
    spike.rotation.set(-Math.PI / 2 - 0.36, 0, a - Math.PI / 2);
    head.add(spike);
    maneSpikes.push(spike);
  }

  // --- Long Sinuous Lightning Dragon Torso (28 dynamic segments) ---
  const segCount = 28;
  const segments = [];
  const spines = [];
  const segGeo = new THREE.OctahedronGeometry(1, 2);
  const finGeo = new THREE.ConeGeometry(0.45, 3.4, 4);
  for (let i = 0; i < segCount; i++) {
    const u = i / (segCount - 1);
    const radius = (1.92 * (1 - 0.7 * u)) * (0.94 + 0.12 * Math.sin(u * Math.PI * 3));
    const mesh = new THREE.Mesh(segGeo, bodyMat);
    mesh.scale.set(radius * 0.96, radius * 0.96, radius * 1.6);
    mesh.frustumCulled = false;
    beast.add(mesh);
    segments.push({ mesh, u, radius });

    if (i < segCount - 2 && i % 2 === 0) {
      const fin = new THREE.Mesh(finGeo, edgeMat);
      fin.scale.setScalar(1.15 - 0.65 * u);
      fin.frustumCulled = false;
      beast.add(fin);
      spines.push({ fin, segIndex: i });
    }
  }

  // --- Foreclaws reaching fiercely toward target ---
  const claws = [];
  for (const s of [-1, 1]) {
    const arm = new THREE.Group();
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.36, 4.6, 6), bodyMat);
    upper.position.set(0, -2.1, 0);
    arm.add(upper);
    for (let f = -1; f <= 1; f++) {
      const talon = new THREE.Mesh(new THREE.ConeGeometry(0.2, 2.2, 4), eyeMat);
      talon.position.set(f * 0.36, -4.8, 0.48);
      talon.rotation.x = 0.55;
      arm.add(talon);
    }
    beast.add(arm);
    claws.push({ arm, side: s });
  }

  // --- Volumetric lightning ribbons wrapping the Kirin's torso & horns ---
  const auraBolts = Array.from({ length: 10 }, (_, i) => {
    const b = createBoltRibbon(12, i % 2 === 0 ? '#5ce6ff' : '#2498ff');
    beast.add(b.mesh);
    return b;
  });

  beast.traverse((o) => { o.frustumCulled = false; });

  return { beast, head, jaw, maneSpikes, segments, spines, claws, auraBolts };
}

export function createKirin({ scene, world, fx, fire, ruin, isThird, onAreaHit, onOrbHit }) {
  let say = () => {};

  const root = new THREE.Group();
  root.visible = false;
  scene.add(root);

  // --- 1. Rolling Storm Thundercloud Vortex ---
  const cloudMats = [];
  const cloudMeshes = [];
  const cloudSpecs = [
    { y: CLOUD_Y + 4, size: 122, layer: 0 },
    { y: CLOUD_Y, size: 96, layer: 1 },
    { y: CLOUD_Y - 4, size: 70, layer: 2 },
  ];
  const cloudGeo = new THREE.PlaneGeometry(1, 1);
  for (const spec of cloudSpecs) {
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uNow: { value: 0 },
        uPower: { value: 0 },
        uFlash: { value: 0 },
        uLayer: { value: spec.layer },
      },
      vertexShader: CLOUD_VERT,
      fragmentShader: CLOUD_FRAG,
    });
    const mesh = new THREE.Mesh(cloudGeo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = spec.y;
    mesh.scale.setScalar(spec.size);
    mesh.frustumCulled = false;
    mesh.renderOrder = 4;
    root.add(mesh);
    cloudMats.push(mat);
    cloudMeshes.push(mesh);
  }

  // --- 2. High-Contrast Sculpted Kirin Beast ---
  const dragonBodyMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    side: THREE.DoubleSide,
    uniforms: {
      uNow: { value: 0 },
      uPower: { value: 0 },
      uCrack: { value: 0.14 },
    },
    vertexShader: DRAGON_BODY_VERT,
    fragmentShader: DRAGON_BODY_FRAG,
  });

  const dragonEdgeMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uNow: { value: 0 },
      uPower: { value: 0 },
      uCrack: { value: 0.08 },
    },
    vertexShader: DRAGON_BODY_VERT,
    fragmentShader: DRAGON_EDGE_FRAG,
  });

  const eyeMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.98,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const dragon = buildKirinDragon(dragonBodyMat, dragonEdgeMat, eyeMat);
  root.add(dragon.beast);

  // --- 3. Sky-Piercing Lightning Pillar ---
  const pillarGroup = new THREE.Group();
  pillarGroup.visible = false;
  root.add(pillarGroup);

  const pillarCylGeo = new THREE.CylinderGeometry(1, 1.15, 1, 28, 1, true);
  const pillarLayers = [
    { radius: 6.2, layer: 0, alpha: 0.65 },
    { radius: 3.8, layer: 1, alpha: 0.88 },
    { radius: 1.9, layer: 2, alpha: 1.0 },
  ].map((cfg) => {
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uNow: { value: 0 },
        uPower: { value: 0 },
        uFront: { value: 0 },
        uLayer: { value: cfg.layer },
      },
      vertexShader: PILLAR_VERT,
      fragmentShader: PILLAR_FRAG,
    });
    const mesh = new THREE.Mesh(pillarCylGeo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 6;
    pillarGroup.add(mesh);
    return { mesh, mat, cfg };
  });

  // --- 4. Volumetric Branching Sky-to-Ground Bolts (14 thick glowing ribbons!) ---
  const skyBolts = Array.from({ length: 14 }, (_, i) => {
    const b = createBoltRibbon(18, i % 3 === 0 ? '#7ef0ff' : '#1fa4ff');
    root.add(b.mesh);
    return b;
  });

  // Volumetric Chidori guide bolts around raised hand + guiding arc to thundercloud
  const guideGroup = new THREE.Group();
  guideGroup.visible = false;
  scene.add(guideGroup);
  const guideBolts = Array.from({ length: 7 }, (_, i) => {
    const b = createBoltRibbon(i === 0 ? 18 : 8, i % 2 === 0 ? '#78eeff' : '#26a8ff');
    guideGroup.add(b.mesh);
    return b;
  });

  // --- 5. Ground Lock Ring & Post-Impact Electric Spiderweb ---
  const groundRingMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uNow: { value: 0 },
      uPower: { value: 0 },
      uCharge: { value: 0 },
    },
    vertexShader: CLOUD_VERT,
    fragmentShader: RING_FRAG,
  });
  const groundRing = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), groundRingMat);
  groundRing.rotation.x = -Math.PI / 2;
  groundRing.position.y = 0.22;
  groundRing.frustumCulled = false;
  groundRing.visible = false;
  root.add(groundRing);

  // --- 6. Plasma Impact Dome & 4 Staggered Shockwave Rings ---
  const domeMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uNow: { value: 0 },
      uPower: { value: 0 },
    },
    vertexShader: DOME_VERT,
    fragmentShader: DOME_FRAG,
  });
  const impactDome = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 18, 0, TAU, 0, Math.PI * 0.52), domeMat);
  impactDome.frustumCulled = false;
  impactDome.visible = false;
  root.add(impactDome);

  const shockGeo = new THREE.RingGeometry(0.78, 1.0, 48);
  const shockRings = [0, 0.09, 0.21, 0.36].map((delay, i) => {
    const mat = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? 0xeefbff : 0x3ec8ff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(shockGeo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = 0.35 + i * 0.14;
    mesh.frustumCulled = false;
    mesh.visible = false;
    root.add(mesh);
    return { mesh, mat, delay, span: 1.05 + i * 0.22 };
  });

  // --- Runtime State ---
  const state = {
    active: false,
    phase: 'idle',
    t: 0,
    phaseT: 0,
    charge: 0,
    scale: 1,
    struck: false,
    locked: false,
    dark: 0,
    shake: 0,
    white: 0,
    heat: 0,
    fov: 0,
    audioTick: 0,
    impactStage: 0,
    target: V(),
    ground: 0,
    handPos: V(),
    craterDepth: 0,
    blastCount: 0,
  };

  const view = { eye: V(), target: V(), k: 0 };
  const camStartEye = V(), camStartTarget = V(), camDesiredEye = V(), camDesiredTarget = V();
  const camAnchorEye = V(), camPlayerPos = V(), camHeadWorld = V(), camLookDir = V();
  let camBlend = 0;
  const post = { on: false, centre: V(), radius: 14, power: 0, time: 0, warp: 0, glow: 0 };
  const shockPost = { at: V(), r: 10, p: 0 };
  const light = { x: 0, y: -999, z: 0, radius: 1, power: 0, colour: [0.45, 0.9, 1.0] };
  const tmpA = V(), tmpB = V(), tmpC = V(), baseFwd = V(0, 0, -1), baseSide = V(1, 0, 0);

  function hideAll() {
    root.visible = false;
    guideGroup.visible = false;
    dragon.beast.visible = false;
    pillarGroup.visible = false;
    groundRing.visible = false;
    impactDome.visible = false;
    for (const s of shockRings) s.mesh.visible = false;
    for (const b of skyBolts) b.mesh.visible = false;
    for (const b of guideBolts) b.mesh.visible = false;
    for (const b of dragon.auraBolts) b.mesh.visible = false;
  }

  function finish(natural) {
    const wasActive = state.active;
    hideAll();
    state.active = false;
    state.phase = 'idle';
    state.t = 0;
    state.phaseT = 0;
    state.charge = 0;
    state.struck = false;
    state.locked = false;
    state.dark = 0;
    state.shake = 0;
    state.white = 0;
    state.heat = 0;
    state.fov = 0;
    state.impactStage = 0;
    view.k = 0;
    post.on = false;
    post.power = 0;
    post.warp = 0;
    post.glow = 0;
    shockPost.p = 0;
    light.power = 0;
    if (wasActive && !natural) {
      say('kirinCancel');
    }
  }

  function updateDragonPose(now, headHeight, coilTightness, jawOpen, scale, diveK) {
    dragon.beast.visible = true;
    // Dramatic 3/4 swoop offset so the full horned dragon profile + coiling serpentine body reads clearly!
    const swoop = (1 - diveK * 0.92) * 5.8 * scale;
    const headX = baseSide.x * swoop + Math.sin(now * 2.2) * 1.4 * (1 - diveK);
    const headZ = baseSide.z * swoop + Math.cos(now * 1.8) * 1.4 * (1 - diveK);
    dragon.head.position.set(headX, headHeight, headZ);

    // Look menacingly down toward the ground target
    tmpA.set(0, Math.max(0.4, headHeight - 18), 0);
    dragon.head.lookAt(root.position.x + tmpA.x, root.position.y + tmpA.y, root.position.z + tmpA.z);
    dragon.head.scale.setScalar(1.48 * scale * (1 + diveK * 0.14));
    dragon.jaw.rotation.x = 0.28 + jawOpen * 0.72;

    for (let i = 0; i < dragon.maneSpikes.length; i++) {
      const sp = dragon.maneSpikes[i];
      sp.scale.setScalar(0.88 + 0.26 * Math.sin(now * 31 + i * 1.7));
    }

    // 28 sinuous torso segments forming a dramatic anime S-coil descending out of the storm eye
    const bodyLen = 36 + 14 * scale;
    for (let i = 0; i < dragon.segments.length; i++) {
      const seg = dragon.segments[i];
      const u = seg.u;
      const y = headHeight + 2.6 + u * bodyLen;
      const coilR = (2.4 + 8.6 * Math.sin(u * Math.PI) * coilTightness) * (1 - diveK * 0.72);
      const ang = u * 4.8 - now * 3.1;
      const x = headX * (1 - u * 0.85) + Math.cos(ang) * coilR;
      const z = headZ * (1 - u * 0.85) + Math.sin(ang) * coilR;
      seg.mesh.position.set(x, y, z);

      const u2 = Math.min(1, u + 0.04);
      const y2 = headHeight + 2.6 + u2 * bodyLen;
      const coilR2 = (2.4 + 8.6 * Math.sin(u2 * Math.PI) * coilTightness) * (1 - diveK * 0.72);
      const ang2 = u2 * 4.8 - now * 3.1;
      tmpB.set(
        root.position.x + headX * (1 - u2 * 0.85) + Math.cos(ang2) * coilR2,
        root.position.y + y2,
        root.position.z + headZ * (1 - u2 * 0.85) + Math.sin(ang2) * coilR2,
      );
      seg.mesh.lookAt(tmpB);
      seg.mesh.scale.set(
        seg.radius * scale * 1.15,
        seg.radius * scale * 1.15,
        seg.radius * scale * (1.85 + diveK * 0.7),
      );
    }

    for (const sp of dragon.spines) {
      const seg = dragon.segments[sp.segIndex];
      sp.fin.position.copy(seg.mesh.position);
      sp.fin.position.y += 1.05 * scale;
      sp.fin.rotation.set(0.55, now * 2 + sp.segIndex, Math.sin(now * 19 + sp.segIndex) * 0.35);
    }

    for (const cl of dragon.claws) {
      const neck = dragon.segments[3].mesh.position;
      cl.arm.position.set(neck.x + cl.side * 3.1 * scale, neck.y - 1.5 * scale, neck.z + 1.3 * scale);
      cl.arm.rotation.set(0.55 + diveK * 0.55, cl.side * 0.25, cl.side * (0.45 - diveK * 0.25));
      cl.arm.scale.setScalar(1.25 * scale);
    }

    for (let i = 0; i < dragon.auraBolts.length; i++) {
      const b = dragon.auraBolts[i];
      b.mesh.visible = true;
      b.mat.uniforms.uPower.value = 0.95;
      const idx0 = (i * 2) % (dragon.segments.length - 4);
      const idx1 = Math.min(dragon.segments.length - 1, idx0 + 4 + (i % 3));
      const p0 = i < 2 ? dragon.head.position : dragon.segments[idx0].mesh.position;
      const p1 = dragon.segments[idx1].mesh.position;
      writeBoltRibbon(b, p0, p1, 2.2 * scale, 0.34 * scale, now * 16 + i * 3.1, Math.sin(now * 9 + i) * 1.8, Math.cos(now * 11 + i) * 1.8);
    }
  }

  function triggerMainImpact() {
    const tx = state.target.x;
    const tz = state.target.z;
    const ty = Math.max(world.ground(tx, tz), world.water);
    const sc = state.scale;
    const hitPoint = V(tx, ty + 1.0, tz);

    state.struck = true;
    state.impactStage = 0;
    state.white = 0.55;
    state.shake = 2.9;
    state.heat = 0.65;
    shockPost.at.copy(hitPoint);
    shockPost.r = 2.0;
    shockPost.p = 1.35;

    say('kirinImpact', { x: tx, y: ty, z: tz });

    const step = (label, fn) => {
      try { fn(); }
      catch (err) { console.error(`kirin ${label}:`, err); }
    };

    const craterR = 17.5 * sc;
    const craterDepth = 5.2 * sc;
    const blastR = 24.5 * sc;

    step('dig', () => {
      if (world.digs) {
        const before = world.ground(tx, tz);
        world.dig(tx, tz, craterR, craterDepth);
        const after = world.ground(tx, tz);
        state.craterDepth = +(before - after).toFixed(3);
      }
    });

    step('blast', () => {
      ruin?.blast?.(hitPoint, blastR, 6.4 * sc);
      state.blastCount++;
    });

    step('heave', () => {
      ruin?.heave?.(tx, tz, craterR * 0.95, { sods: 64, clods: 148, power: 2.05 * sc, up: 1.75 });
    });

    step('fire', () => {
      fire?.scorch?.(tx, tz, 22 * sc);
      fire?.ignite?.(tx, tz, 15 * sc, 0.92);
      world.boil?.(tx, tz, 14 * sc);
      for (let t = 1; t < world.trees.length; t++) {
        const tree = world.trees[t];
        const dist = Math.hypot(tree.x - tx, tree.z - tz);
        if (dist < 26 * sc) {
          tree.frost = 0;
          tree.shake = 1;
          if (dist < 19 * sc) fire?.kindle?.(tree);
          world.treeChanged(tree);
        }
      }
    });

    step('combat', () => {
      onOrbHit?.(hitPoint, blastR * 0.9, 4.2 * sc);
      onAreaHit?.(hitPoint, 27 * sc, 6.8 * sc, V(0, -1, 0), 'kirin');
    });

    step('water', () => {
      if (world.ground(tx, tz) < world.water - 0.05) {
        for (let i = 0; i < 120; i++) {
          const a = Math.random() * TAU;
          const sp = 8 + 26 * Math.random();
          fx.spawn({
            kind: 2,
            x: tx + fx.rnd(5),
            y: world.water + 0.25,
            z: tz + fx.rnd(5),
            vx: Math.cos(a) * sp,
            vy: 9 + 15 * Math.random(),
            vz: Math.sin(a) * sp,
            life: 1.1 + 0.9 * Math.random(),
            size: [0.8, 2.7],
            colour: [0.62, 0.86, 1.0],
            alpha: 0.55,
            drag: 1.15,
          });
        }
        say('kirinWater', { x: tx, y: world.water, z: tz });
      }
    });

    for (let i = 0; i < 240; i++) {
      const a = Math.random() * TAU;
      const elev = Math.random();
      const sp = (10 + 38 * Math.random()) * sc;
      fx.spawn({
        kind: 1,
        x: tx + fx.rnd(3.5),
        y: ty + 0.6 + Math.random() * 5,
        z: tz + fx.rnd(3.5),
        vx: Math.cos(a) * sp * (1 - elev * 0.4),
        vy: 4 + elev * 24 * sc,
        vz: Math.sin(a) * sp * (1 - elev * 0.4),
        life: 0.55 + 0.95 * Math.random(),
        size: [0.09, 0.018],
        colour: Math.random() < 0.45 ? [0.95, 0.99, 1.0] : [0.22, 0.82, 1.0],
        grav: -12,
        drag: 0.55,
      });
    }
    for (let i = 0; i < 110; i++) {
      const a = Math.random() * TAU;
      const sp = (18 + 42 * Math.random()) * sc;
      fx.spawn({
        kind: 5,
        x: tx + Math.cos(a) * 2.2,
        y: ty + 0.8 + Math.random() * 2.5,
        z: tz + Math.sin(a) * 2.2,
        vx: Math.cos(a) * sp,
        vy: 0.8 + 4.5 * Math.random(),
        vz: Math.sin(a) * sp,
        life: 0.35 + 0.45 * Math.random(),
        size: [0.045, 0.045],
        colour: i % 2 === 0 ? [0.92, 0.98, 1.0] : [0.25, 0.84, 1.0],
        alpha: 0.95,
        rot: 36 + 34 * Math.random(),
      });
    }
    for (let i = 0; i < 115; i++) {
      const a = Math.random() * TAU;
      const r = (2 + 12 * Math.random()) * sc;
      const sp = (7 + 22 * Math.random()) * sc;
      fx.spawn({
        kind: 2,
        x: tx + Math.cos(a) * r,
        y: ty + 0.8 + Math.random() * 2.4,
        z: tz + Math.sin(a) * r,
        vx: Math.cos(a) * sp,
        vy: 3.5 + 9 * Math.random(),
        vz: Math.sin(a) * sp,
        life: 1.9 + 1.8 * Math.random(),
        size: [1.5 * sc, 5.2 * sc],
        colour: i % 3 === 0 ? [0.35, 0.48, 0.62] : [0.16, 0.17, 0.22],
        alpha: 0.42,
        drag: 1.05,
        wind: 0.4,
      });
    }
    for (let i = 0; i < 36; i++) {
      const a = Math.random() * TAU;
      const r = 3 * Math.random() * sc;
      fx.spawn({
        kind: 6,
        x: tx + Math.cos(a) * r,
        y: ty + 1.5 + i * 0.45,
        z: tz + Math.sin(a) * r,
        life: 0.42 + 0.35 * Math.random(),
        size: [5.5 * sc, 13 * sc],
        colour: [0.35, 0.88, 1.0],
        alpha: 0.45,
      });
    }
  }

  function triggerSecondaryChain(stage) {
    const tx = state.target.x;
    const tz = state.target.z;
    const sc = state.scale;
    const angle = (stage / 6) * TAU + 0.35;
    const dist = (10.5 + (stage % 2) * 4.2) * sc;
    const sx = tx + Math.cos(angle) * dist;
    const sz = tz + Math.sin(angle) * dist;
    const sy = Math.max(world.ground(sx, sz), world.water);
    const p = V(sx, sy + 0.8, sz);

    try {
      if (world.digs && stage < 4) world.dig(sx, sz, 4.8 * sc, 1.45 * sc);
      ruin?.blast?.(p, 11.5 * sc, 4.3 * sc);
      ruin?.heave?.(sx, sz, 6.0 * sc, { sods: 14, clods: 32, power: 1.35 * sc, up: 1.3 });
      fire?.scorch?.(sx, sz, 7.5 * sc);
      if (stage % 2 === 0) fire?.ignite?.(sx, sz, 5.0 * sc, 0.75);
      state.blastCount++;
    } catch (err) {
      console.error('kirin chain:', err);
    }

    say('kirinChain', { index: stage, x: sx, y: sy, z: sz });
    state.shake = Math.max(state.shake, 1.55);

    for (let i = 0; i < 34; i++) {
      const a = Math.random() * TAU;
      const sp = 6 + 18 * Math.random();
      fx.spawn({
        kind: 1,
        x: sx + fx.rnd(1.5),
        y: sy + 0.5,
        z: sz + fx.rnd(1.5),
        vx: Math.cos(a) * sp,
        vy: 5 + 14 * Math.random(),
        vz: Math.sin(a) * sp,
        life: 0.4 + 0.55 * Math.random(),
        size: [0.08, 0.015],
        colour: i % 2 === 0 ? [0.95, 0.99, 1.0] : [0.22, 0.84, 1.0],
        grav: -11,
        drag: 0.5,
      });
    }
    fx.spawn({
      kind: 6,
      x: sx,
      y: sy + 1.2,
      z: sz,
      life: 0.32,
      size: [3.2 * sc, 7.5 * sc],
      colour: [0.42, 0.92, 1.0],
      alpha: 0.52,
    });
  }

  return {
    get active() { return state.active; },
    get phase() { return state.phase; },
    get charge() { return state.charge; },
    get canRelease() { return state.active && state.phase === 'gather' && state.t >= KIRIN_TIME.MIN_RELEASE; },
    get canAutoRelease() { return state.active && state.phase === 'gather' && state.t >= KIRIN_TIME.AUTO_RELEASE; },
    get blocking() { return state.active && state.phase !== 'gather'; },
    get locked() { return state.locked; },
    get dark() { return state.dark; },
    get shake() { return state.shake; },
    get white() { return state.white; },
    get heat() { return state.heat; },
    get fov() { return state.fov; },
    get view() { return view; },
    get post() { return post; },
    get shockPost() { return shockPost; },
    get light() { return light; },
    get target() { return state.target; },
    get gesture() {
      if (!state.active) return 'kirinIdle';
      if (state.phase === 'gather') return 'kirinCharge';
      if (state.phase === 'manifest' || state.phase === 'dive') return 'kirinDrop';
      return 'kirinIdle';
    },
    get debug() {
      return {
        active: state.active,
        phase: state.phase,
        t: +state.t.toFixed(2),
        phaseT: +state.phaseT.toFixed(2),
        charge: +state.charge.toFixed(2),
        scale: +state.scale.toFixed(2),
        canRelease: this.canRelease,
        struck: state.struck,
        locked: state.locked,
        viewK: +view.k.toFixed(3),
        craterDepth: state.craterDepth,
        blastCount: state.blastCount,
        target: [
          +state.target.x.toFixed(2),
          +state.target.y.toFixed(2),
          +state.target.z.toFixed(2),
        ],
      };
    },
    set say(fn) { say = typeof fn === 'function' ? fn : () => {}; },

    begin(place, camera) {
      finish(true);
      const gy = Math.max(world.ground(place.x, place.z), world.water);
      state.active = true;
      state.phase = 'gather';
      state.t = 0;
      state.phaseT = 0;
      state.charge = 0;
      state.scale = 1;
      state.struck = false;
      state.locked = false;
      state.craterDepth = 0;
      state.blastCount = 0;
      state.audioTick = 0;
      state.target.set(place.x, gy, place.z);
      state.ground = gy;

      root.position.set(place.x, gy, place.z);
      root.visible = true;
      guideGroup.visible = true;
      groundRing.visible = true;

      if (camera) {
        camera.getWorldDirection(baseFwd);
        baseFwd.y = 0;
        if (baseFwd.lengthSq() < 1e-5) baseFwd.set(0, 0, -1);
        else baseFwd.normalize();
        baseSide.set(-baseFwd.z, 0, baseFwd.x);
      }
      say('kirinGatherStart', { x: place.x, y: gy, z: place.z });
    },

    aim(place) {
      if (!state.active || state.phase !== 'gather') return;
      const gy = Math.max(world.ground(place.x, place.z), world.water);
      state.target.lerp(tmpC.set(place.x, gy, place.z), 0.24);
      state.target.y = Math.max(world.ground(state.target.x, state.target.z), world.water);
      state.ground = state.target.y;
      root.position.set(state.target.x, state.ground, state.target.z);
    },

    release(camera) {
      if (!state.active || state.phase !== 'gather' || !this.canRelease) return false;
      state.phase = 'manifest';
      state.phaseT = 0;
      state.scale = 0.8 + 0.34 * state.charge;
      state.locked = true;
      state.shake = Math.max(state.shake, 0.75);
      camBlend = 0;

      if (camera) {
        // Start from the player's EXACT camera pose at release so there is zero jump or snap!
        camStartEye.copy(camera.position);
        camera.getWorldDirection(camLookDir);
        const rawDx = state.target.x - camera.position.x;
        const rawDz = state.target.z - camera.position.z;
        const rawDist = Math.hypot(rawDx, rawDz);
        if (rawDist > 0.5) {
          baseFwd.set(rawDx / rawDist, 0, rawDz / rawDist);
        } else {
          baseFwd.set(camLookDir.x, 0, camLookDir.z);
          if (baseFwd.lengthSq() < 1e-5) baseFwd.set(0, 0, -1);
          else baseFwd.normalize();
        }
        baseSide.set(-baseFwd.z, 0, baseFwd.x);
        const lookDist = Math.max(18, Math.min(44, rawDist || 32));
        camStartTarget.copy(camera.position).addScaledVector(camLookDir, lookDist);

        // Anchor cinematic crane gracefully behind player's right shoulder (keeping 34..44m ideal framing to target)
        camPlayerPos.copy(camera.position);
        const extraBack = Math.max(7.5, Math.min(18, 38 - rawDist));
        const eyeX = camera.position.x - baseFwd.x * extraBack + baseSide.x * 3.8;
        const eyeZ = camera.position.z - baseFwd.z * extraBack + baseSide.z * 3.8;
        const eyeGround = Math.max(world.ground(eyeX, eyeZ), world.water);
        const eyeY = Math.max(eyeGround + 3.2, Math.max(camera.position.y + 3.8, state.ground + 5.8));
        camAnchorEye.set(eyeX, eyeY, eyeZ);

        view.eye.copy(camStartEye);
        view.target.copy(camStartTarget);
        view.k = 0;
      }

      say('kirinManifest', { x: state.target.x, y: state.ground + 24, z: state.target.z });
      return true;
    },

    cancel() {
      finish(false);
    },

    warm() {
      root.visible = true;
      guideGroup.visible = true;
      dragon.beast.visible = true;
      pillarGroup.visible = true;
      groundRing.visible = true;
      impactDome.visible = true;
      for (const s of shockRings) s.mesh.visible = true;
      for (const b of skyBolts) b.mesh.visible = true;
      for (const b of guideBolts) b.mesh.visible = true;
      for (const b of dragon.auraBolts) b.mesh.visible = true;
      for (const m of cloudMats) m.uniforms.uPower.value = 0.05;
      dragonBodyMat.uniforms.uPower.value = 0.05;
      dragonEdgeMat.uniforms.uPower.value = 0.05;
      for (const l of pillarLayers) l.mat.uniforms.uPower.value = 0.05;
      groundRingMat.uniforms.uPower.value = 0.05;
      domeMat.uniforms.uPower.value = 0.05;
    },

    cool() {
      hideAll();
    },

    update(dt, camera, handWorldPos) {
      if (!state.active) return state;
      const step = Math.max(0, Math.min(dt, 0.05));
      state.t += step;
      state.phaseT += step;
      const now = state.t;

      if (handWorldPos) state.handPos.copy(handWorldPos);
      else if (camera) state.handPos.copy(camera.position).add(V(0, -0.2, -0.6).applyQuaternion(camera.quaternion));

      state.shake = Math.max(0, state.shake - step * (state.struck ? 1.45 : 2.2));
      state.white = Math.max(0, state.white - step * 5.2);
      state.heat = Math.max(0, state.heat - step * 0.85);
      shockPost.p = Math.max(0, shockPost.p - step * 1.45);
      if (shockPost.p > 0) shockPost.r += step * 52;

      const phase = state.phase;
      let cloudPower = 0;
      let cloudFlash = 0;
      let dragonPower = 0;

      for (let i = 0; i < cloudMats.length; i++) {
        cloudMeshes[i].rotation.z = now * (0.18 + i * 0.11) * (i % 2 === 0 ? 1 : -1);
      }

      if (phase === 'gather') {
        state.charge = smooth(0, KIRIN_TIME.FULL_CHARGE, now);
        cloudPower = smooth(0, 0.75, now) * (0.68 + 0.32 * state.charge);
        cloudFlash = 0.25 + 0.55 * state.charge + 0.25 * Math.pow(Math.max(0, Math.sin(now * 19)), 6);
        state.dark = 0.22 + 0.68 * state.charge;
        state.fov = 3.8 * state.charge;
        state.shake = Math.max(state.shake, 0.14 * state.charge);
        view.k = 0;

        groundRing.visible = true;
        const ringSize = 11 + 17 * state.charge;
        groundRing.scale.setScalar(ringSize);
        groundRingMat.uniforms.uNow.value = now;
        groundRingMat.uniforms.uPower.value = 0.48 + 0.52 * state.charge;
        groundRingMat.uniforms.uCharge.value = state.charge;

        if (Math.random() < step * (28 + 56 * state.charge)) {
          const a = Math.random() * TAU;
          const r = ringSize * 0.45 * Math.sqrt(Math.random());
          const px = state.target.x + Math.cos(a) * r;
          const pz = state.target.z + Math.sin(a) * r;
          const py = Math.max(world.ground(px, pz), world.water);
          fx.spawn({
            kind: Math.random() < 0.65 ? 1 : 3,
            x: px,
            y: py + 0.15,
            z: pz,
            vx: fx.rnd(0.6),
            vy: 2.2 + 5.5 * Math.random() * (0.4 + state.charge),
            vz: fx.rnd(0.6),
            life: 0.45 + 0.45 * Math.random(),
            size: [0.065, 0.018],
            colour: Math.random() < 0.5 ? [0.88, 0.98, 1.0] : [0.25, 0.84, 1.0],
          });
        }

        // Volumetric Chidori arcs tightly crackling around the raised palm + thin sky guide thread
        guideGroup.visible = true;
        const skyCenter = tmpA.set(state.target.x, state.ground + CLOUD_Y - 2, state.target.z);
        guideBolts[0].mesh.visible = true;
        guideBolts[0].mat.uniforms.uPower.value = 0.65 + 0.35 * state.charge;
        writeBoltRibbon(guideBolts[0], state.handPos, skyCenter, 1.8 + 1.5 * state.charge, 0.14 + 0.1 * state.charge, now * 14);

        for (let i = 1; i < guideBolts.length; i++) {
          const b = guideBolts[i];
          b.mesh.visible = true;
          b.mat.uniforms.uPower.value = 0.85 + 0.15 * state.charge;
          const ang = now * 11 + i * 1.12;
          const rad = 0.14 + 0.22 * state.charge;
          tmpB.set(
            state.handPos.x + Math.cos(ang) * rad,
            state.handPos.y + 0.06 + Math.sin(ang * 1.9) * rad,
            state.handPos.z + Math.sin(ang) * rad,
          );
          writeBoltRibbon(b, state.handPos, tmpB, 0.06 + 0.05 * state.charge, 0.016 + 0.014 * state.charge, now * 24 + i * 5);
        }

        if (Math.random() < step * (36 + 52 * state.charge)) {
          fx.spawn({
            kind: 1,
            x: state.handPos.x + fx.rnd(0.12),
            y: state.handPos.y + fx.rnd(0.12),
            z: state.handPos.z + fx.rnd(0.12),
            vx: fx.rnd(2.2),
            vy: 0.8 + Math.random() * 2.2,
            vz: fx.rnd(2.2),
            life: 0.16 + 0.18 * Math.random(),
            size: [0.038, 0.008],
            colour: [0.68, 0.96, 1.0],
          });
        }

        for (let i = 0; i < skyBolts.length; i++) {
          const b = skyBolts[i];
          const show = i < 4 + Math.floor(state.charge * 8);
          b.mesh.visible = show;
          if (!show) continue;
          b.mat.uniforms.uPower.value = 0.85;
          const a0 = i * 0.9 + Math.floor(now * 9) * 0.7;
          const a1 = a0 + 1.6 + (i % 3) * 0.5;
          const r0 = 5 + (i % 4) * 8;
          const r1 = 15 + (i % 5) * 9;
          tmpA.set(Math.cos(a0) * r0, CLOUD_Y - 1 + (i % 3) * 1.6, Math.sin(a0) * r0);
          tmpB.set(Math.cos(a1) * r1, CLOUD_Y - 5 - (i % 3) * 2.2, Math.sin(a1) * r1);
          writeBoltRibbon(b, tmpA, tmpB, 3.6, 0.42, Math.floor(now * 16) + i * 7.3);
        }

        if (state.charge > 0.32) {
          const emerge = smooth(0.32, 1.0, state.charge);
          dragonPower = emerge * 0.96;
          const headY = CLOUD_Y + 6 - emerge * 20;
          updateDragonPose(now, headY, 1.0, emerge * 0.55, 0.76 + 0.34 * emerge, 0);
        } else {
          dragon.beast.visible = false;
        }

        if (now >= state.audioTick) {
          state.audioTick = now + 0.08;
          say('kirinGather', { charge: state.charge, x: state.target.x, y: state.ground + 24, z: state.target.z });
        }

        light.x = state.target.x;
        light.y = state.ground + 24;
        light.z = state.target.z;
        light.radius = 52;
        light.power = (0.3 + 0.9 * state.charge) * (0.75 + 0.25 * Math.sin(now * 26));
        light.colour = [0.35, 0.85, 1.0];
      } else if (phase === 'manifest') {
        const k = clamp01(state.phaseT / KIRIN_TIME.MANIFEST);
        const ease = smoother(0, 1, k);
        cloudPower = 1.0;
        cloudFlash = 0.72 + 0.45 * Math.sin(now * 38) ** 2;
        dragonPower = 1.0;
        state.dark = 0.92;
        state.fov = 4.2 + 4.0 * ease;
        state.shake = Math.max(state.shake, 0.5 + 0.45 * ease);
        guideGroup.visible = false;

        const headY = 25.5 - ease * 3.5;
        updateDragonPose(now, headY, 1.15 - ease * 0.2, 0.78 + 0.22 * ease, state.scale * (1.12 + 0.1 * ease), ease * 0.14);

        // Silky quintic ease-in from player camera into sweeping over-shoulder crane tracking Kirin's roaring head
        camBlend = Math.min(1, camBlend + step / 0.44);
        view.k = smoother(0, 1, camBlend);
        camHeadWorld.copy(dragon.head.position).add(root.position);
        camDesiredEye.copy(camAnchorEye).addScaledVector(baseSide, ease * 2.2);
        camDesiredEye.y = camAnchorEye.y + ease * 1.4;
        // Frame slightly below Kirin's head so both the towering storm dragon AND village below stay in view
        camDesiredTarget.set(
          state.target.x * 0.65 + camHeadWorld.x * 0.35,
          state.ground + 15.5 + (headY - 15.5) * 0.52,
          state.target.z * 0.65 + camHeadWorld.z * 0.35,
        );
        const eyeFollow = 1 - Math.exp(-step * 5.2);
        const tgtFollow = 1 - Math.exp(-step * 6.0);
        view.eye.lerp(camDesiredEye, eyeFollow);
        view.target.lerp(camDesiredTarget, tgtFollow);

        for (let i = 0; i < skyBolts.length; i++) {
          const b = skyBolts[i];
          b.mesh.visible = true;
          b.mat.uniforms.uPower.value = 0.96;
          const a = (i / skyBolts.length) * TAU + now * 1.4;
          const rad = 24 + (i % 3) * 14;
          tmpA.set(Math.cos(a) * rad, CLOUD_Y + 2, Math.sin(a) * rad);
          writeBoltRibbon(b, tmpA, dragon.head.position, 4.4, 0.52 * state.scale, Math.floor(now * 22) + i * 4.1);
        }

        groundRing.visible = true;
        groundRing.scale.setScalar((26 + 5 * k) * state.scale);
        groundRingMat.uniforms.uNow.value = now;
        groundRingMat.uniforms.uPower.value = 1.0;
        groundRingMat.uniforms.uCharge.value = 1.0;

        light.x = state.target.x;
        light.y = state.ground + headY;
        light.z = state.target.z;
        light.radius = 70;
        light.power = 1.55;
        light.colour = [0.5, 0.9, 1.0];

        if (state.phaseT >= KIRIN_TIME.MANIFEST) {
          state.phase = 'dive';
          state.phaseT = 0;
          say('kirinDive', { x: state.target.x, y: state.ground + 16, z: state.target.z });
        }
      } else if (phase === 'dive') {
        const k = clamp01(state.phaseT / KIRIN_TIME.DIVE);
        const plunge = smoother(0, 1, k);
        cloudPower = 1.0;
        cloudFlash = 1.25;
        dragonPower = 1.0;
        state.dark = 0.94;
        state.fov = 8.2 + 4.8 * plunge;
        state.shake = Math.max(state.shake, 1.25);

        const headY = 22.0 * (1 - plunge) + 1.2;
        updateDragonPose(now, headY, 0.35, 1.0, state.scale * 1.18, 0.18 + 0.82 * plunge);

        // Fluid chase-follow tracking Kirin's plunging head straight down into the impact point!
        camBlend = Math.min(1, camBlend + step / 0.44);
        view.k = smoother(0, 1, camBlend);
        camHeadWorld.copy(dragon.head.position).add(root.position);
        camDesiredEye.copy(camAnchorEye)
          .addScaledVector(baseFwd, plunge * 3.8)
          .addScaledVector(baseSide, 2.2 - plunge * 1.2);
        camDesiredEye.y = camAnchorEye.y + 1.4 - plunge * 1.1;
        camDesiredTarget.set(
          state.target.x * 0.7 + camHeadWorld.x * 0.3,
          state.ground + Math.max(3.2, headY * 0.72),
          state.target.z * 0.7 + camHeadWorld.z * 0.3,
        );
        view.eye.lerp(camDesiredEye, 1 - Math.exp(-step * 6.5));
        view.target.lerp(camDesiredTarget, 1 - Math.exp(-step * 10.5));

        pillarGroup.visible = true;
        const len = Math.max(2, CLOUD_Y - headY + 2);
        for (const l of pillarLayers) {
          l.mesh.scale.set(l.cfg.radius * state.scale * 0.85, len, l.cfg.radius * state.scale * 0.85);
          l.mesh.position.y = CLOUD_Y - len * 0.5;
          l.mat.uniforms.uNow.value = now;
          l.mat.uniforms.uFront.value = 0;
          l.mat.uniforms.uPower.value = l.cfg.alpha * (0.65 + 0.35 * plunge);
        }

        for (let i = 0; i < skyBolts.length; i++) {
          const b = skyBolts[i];
          b.mesh.visible = true;
          b.mat.uniforms.uPower.value = 1.0;
          const a = (i / skyBolts.length) * TAU;
          tmpA.set(Math.cos(a) * (4 + (i % 4) * 4), CLOUD_Y, Math.sin(a) * (4 + (i % 4) * 4));
          tmpB.set(Math.cos(a + 0.5) * 2.4, Math.max(0.4, headY - 2), Math.sin(a + 0.5) * 2.4);
          writeBoltRibbon(b, tmpA, tmpB, 3.8, 0.62 * state.scale, Math.floor(now * 28) + i * 5.7);
        }

        light.x = state.target.x;
        light.y = state.ground + headY + 2;
        light.z = state.target.z;
        light.radius = 85;
        light.power = 2.4;
        light.colour = [0.75, 0.96, 1.0];

        if (state.phaseT >= KIRIN_TIME.DIVE) {
          state.phase = 'impact';
          state.phaseT = 0;
          triggerMainImpact();
        }
      } else if (phase === 'impact') {
        const age = state.phaseT;
        const k = clamp01(age / KIRIN_TIME.IMPACT);
        cloudPower = 1.0 - 0.25 * k;
        cloudFlash = Math.max(0.35, 1.45 * Math.exp(-age * 2.4));
        dragonPower = Math.max(0, 1 - smooth(0.08, 0.52, k));
        state.dark = 0.88 * (1 - 0.3 * k);
        state.fov = 12.5 * Math.exp(-age * 2.0);

        const chainDue = Math.floor(age / 0.085);
        while (state.impactStage < 6 && state.impactStage <= chainDue) {
          triggerSecondaryChain(state.impactStage);
          state.impactStage++;
        }

        if (dragonPower > 0.01) {
          updateDragonPose(now, 1.5 - k * 3.0, 0.25, 1.0, state.scale * (1.18 + k * 0.4), 1.0);
        } else {
          dragon.beast.visible = false;
        }

        const pillarFade = 1 - smooth(0.45, 1.0, k);
        pillarGroup.visible = pillarFade > 0.01;
        if (pillarGroup.visible) {
          const swell = 1.15 + 0.45 * Math.sin(k * Math.PI) + 0.12 * Math.sin(now * 44);
          for (const l of pillarLayers) {
            const r = l.cfg.radius * state.scale * swell;
            l.mesh.scale.set(r, CLOUD_Y + 4, r);
            l.mesh.position.y = CLOUD_Y * 0.5;
            l.mat.uniforms.uNow.value = now;
            l.mat.uniforms.uFront.value = 0;
            l.mat.uniforms.uPower.value = l.cfg.alpha * pillarFade;
          }
        }

        for (let i = 0; i < skyBolts.length; i++) {
          const b = skyBolts[i];
          b.mesh.visible = pillarFade > 0.05;
          if (!b.mesh.visible) continue;
          const a = (i / skyBolts.length) * TAU + Math.floor(now * 18) * 0.31;
          const topR = i < 6 ? 3.5 : 12 + (i % 4) * 6;
          const botR = (i < 6 ? 2.5 : 11 + (i % 5) * 4.8) * state.scale;
          tmpA.set(Math.cos(a) * topR, CLOUD_Y, Math.sin(a) * topR);
          tmpB.set(Math.cos(a + 0.25) * botR, 0.2, Math.sin(a + 0.25) * botR);
          const w = (i < 6 ? 0.92 : 0.62) * state.scale;
          writeBoltRibbon(b, tmpA, tmpB, 4.8 * state.scale, w, Math.floor(now * 26) + i * 9.1);
          b.mat.uniforms.uPower.value = Math.min(1, pillarFade * 1.15);
        }

        impactDome.visible = k < 0.85;
        if (impactDome.visible) {
          const dk = k / 0.85;
          const dr = (3.5 + 30 * Math.pow(dk, 0.65)) * state.scale;
          impactDome.scale.set(dr, dr * 0.68, dr);
          domeMat.uniforms.uNow.value = now;
          domeMat.uniforms.uPower.value = Math.pow(1 - dk, 1.35) * 0.92;
        }

        for (const s of shockRings) {
          const wa = age - s.delay;
          const alive = wa >= 0 && wa < s.span;
          s.mesh.visible = alive;
          if (!alive) continue;
          const wk = clamp01(wa / s.span);
          const sr = (3.5 + 42 * (1 - Math.pow(1 - wk, 2.2))) * state.scale;
          s.mesh.scale.setScalar(sr);
          s.mat.opacity = Math.pow(1 - wk, 1.35) * 0.85;
        }

        groundRing.visible = true;
        groundRing.scale.setScalar((30 + 10 * k) * state.scale);
        groundRingMat.uniforms.uNow.value = now;
        groundRingMat.uniforms.uPower.value = (1 - k * 0.55) * 0.92;
        groundRingMat.uniforms.uCharge.value = 1 - k * 0.4;

        // Cushioned recoil pull-back on impact, then silky quintic handoff starting gently at k=0.58
        const recoil = Math.sin(Math.min(1, age / 0.9) * Math.PI * 0.5) * 3.2;
        camDesiredEye.copy(camAnchorEye)
          .addScaledVector(baseFwd, 3.8 - recoil * 1.4)
          .addScaledVector(baseSide, 1.0);
        camDesiredEye.y = camAnchorEye.y + 0.6 + recoil * 0.35;
        camDesiredTarget.set(state.target.x, state.ground + 5.2, state.target.z);
        view.eye.lerp(camDesiredEye, 1 - Math.exp(-step * 3.8));
        view.target.lerp(camDesiredTarget, 1 - Math.exp(-step * 5.2));
        view.k = 1 - smoother(0.56, 1.0, k) * 0.72;

        light.x = state.target.x;
        light.y = state.ground + 9;
        light.z = state.target.z;
        light.radius = 95;
        light.power = 2.8 * Math.exp(-age * 1.65);
        light.colour = [0.65, 0.94, 1.0];

        if (age >= KIRIN_TIME.IMPACT) {
          state.phase = 'after';
          state.phaseT = 0;
          state.locked = false;
          say('kirinAfter', { x: state.target.x, y: state.ground, z: state.target.z });
        }
      } else if (phase === 'after') {
        const k = clamp01(state.phaseT / KIRIN_TIME.AFTER);
        cloudPower = 0.75 * (1 - k);
        cloudFlash = 0.25 * (1 - k) * Math.pow(Math.max(0, Math.sin(now * 17)), 4);
        dragonPower = 0;
        dragon.beast.visible = false;
        pillarGroup.visible = false;
        impactDome.visible = false;
        state.dark = 0.55 * (1 - k);
        state.fov = 0;
        // Finish the remaining 28% camera handoff over 0.65s with quintic easing -> completely imperceptible return!
        view.k = 0.28 * (1 - smoother(0, 0.28, k));
        view.target.lerp(camDesiredTarget.set(state.target.x, state.ground + 3.0, state.target.z), 1 - Math.exp(-step * 3.0));

        for (const s of shockRings) s.mesh.visible = false;

        for (let i = 0; i < skyBolts.length; i++) {
          const b = skyBolts[i];
          const activeBolt = i < 6 && k < 0.85 && Math.sin(now * 13 + i * 2.7) > -0.15;
          b.mesh.visible = activeBolt;
          if (!activeBolt) continue;
          const a0 = i * 1.1 + Math.floor(now * 8) * 0.9;
          const a1 = a0 + 1.4;
          const r0 = (2 + (i % 3) * 4.5) * state.scale;
          const r1 = (5 + (i % 4) * 3.8) * state.scale;
          tmpA.set(Math.cos(a0) * r0, 0.3, Math.sin(a0) * r0);
          tmpB.set(Math.cos(a1) * r1, 2.8 + (i % 3) * 2.2, Math.sin(a1) * r1);
          writeBoltRibbon(b, tmpA, tmpB, 1.45, 0.24 * state.scale, Math.floor(now * 16) + i * 3.7);
          b.mat.uniforms.uPower.value = (1 - k) * 0.9;
        }

        if (k < 0.78 && Math.random() < step * 24 * (1 - k)) {
          const a = Math.random() * TAU;
          const r = 14 * state.scale * Math.sqrt(Math.random());
          fx.spawn({
            kind: Math.random() < 0.55 ? 1 : 2,
            x: state.target.x + Math.cos(a) * r,
            y: state.ground + 0.3,
            z: state.target.z + Math.sin(a) * r,
            vx: fx.rnd(1.2),
            vy: 1.5 + 3.2 * Math.random(),
            vz: fx.rnd(1.2),
            life: 0.75 + 0.8 * Math.random(),
            size: [0.6, 2.2],
            colour: Math.random() < 0.5 ? [0.35, 0.88, 1.0] : [0.22, 0.24, 0.3],
            alpha: 0.35 * (1 - k),
            drag: 0.9,
          });
        }

        groundRing.visible = k < 0.85;
        groundRingMat.uniforms.uNow.value = now;
        groundRingMat.uniforms.uPower.value = Math.max(0, (1 - k / 0.85) * 0.42);

        light.power = 0.65 * (1 - k);

        if (state.phaseT >= KIRIN_TIME.AFTER) {
          say('kirinEnd');
          finish(true);
          return state;
        }
      }

      for (const m of cloudMats) {
        m.uniforms.uNow.value = now;
        m.uniforms.uPower.value = cloudPower;
        m.uniforms.uFlash.value = cloudFlash;
      }
      dragonBodyMat.uniforms.uNow.value = now;
      dragonBodyMat.uniforms.uPower.value = dragonPower;
      dragonEdgeMat.uniforms.uNow.value = now;
      dragonEdgeMat.uniforms.uPower.value = dragonPower;
      eyeMat.opacity = Math.min(1, dragonPower * 1.1);

      const warpAmt = phase === 'manifest'
        ? 0.45
        : phase === 'dive'
          ? 0.85
          : phase === 'impact'
            ? Math.exp(-state.phaseT * 1.8) * 1.15
            : 0;
      post.on = warpAmt > 0.02 || cloudFlash > 0.35;
      post.power = Math.max(cloudFlash * 0.2, warpAmt * 0.68);
      post.radius = state.struck ? 18 + state.phaseT * 8 : 10 + state.charge * 10;
      post.centre.copy(state.target);
      if (!state.struck) post.centre.y += 28;
      post.time = now;
      post.warp = warpAmt * 0.82;
      post.glow = Math.min(0.85, warpAmt * 0.35 + state.white * 0.28);

      return state;
    },
  };
}
