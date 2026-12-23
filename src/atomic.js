// 原子 · 剑尖收束、紫昼、退潮。时间轴与原有音频事件同步。
import * as THREE from 'three';
import { SIGIL } from './sigil.js';

const TAU = Math.PI * 2;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (a, b, v) => {
  const t = clamp01((v - a) / Math.max(1e-6, b - a));
  return t * t * (3 - 2 * t);
};
const smooth5 = (t) => { const x = clamp01(t); return x * x * x * (x * (x * 6 - 15) + 10); };

// Timeline in real seconds (slowed world time never stalls the anime sequence!)
const AT = Object.freeze({
  GATHER: 0.95,
  COMPRESS: 1.85,
  ARRAY: 3.25,
  BEAT_I: 3.25,
  BEAT_AM: 4.00,
  BEAT_ATOMIC: 4.82,
  BURST: 5.25,
  AFTER: 8.40,
  END: 11.40,
});

const QUAD_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

// Razor-crisp Eminence in Shadow sapphire-violet concentric magic array
const CIRCLE_FRAG = 'uniform sampler2D tRunes;\n' + SIGIL + /* glsl */ `
  uniform float uNow;
  uniform float uPower;
  uniform float uReveal;
  uniform float uBurst;
  uniform vec3 uBlue;
  uniform vec3 uViolet;
  varying vec2 vUv;

  float band(float r, float at, float w) {
    float aa = max(fwidth(r) * 1.4, 0.0014);
    return 1.0 - smoothstep(w, w + aa, abs(r - at));
  }

  void main() {
    vec2 q = (vUv - 0.5) * 2.0;
    float r = length(q);
    float reveal = max(0.012, uReveal);
    float mask = 1.0 - smoothstep(reveal - 0.018, reveal, r);
    if (mask < 0.002 || r > 1.0 || uPower < 0.002) discard;

    float a = atan(q.y, q.x);
    float turn = uNow * 0.11;
    float I = 0.0;
    I += band(r, 0.28, 0.0055);
    I += band(r, 0.54, 0.0045);
    I += band(r, 0.78, 0.006);
    I += band(r, 0.95, 0.0045);

    float ticks = fract((a + turn * 0.22) / 6.2831853 * 120.0);
    I += (1.0 - smoothstep(0.0, 0.12, min(ticks, 1.0 - ticks))) * band(r, 0.90, 0.042);
    float longTicks = fract((a - turn * 0.34) / 6.2831853 * 24.0);
    I += (1.0 - smoothstep(0.0, 0.16, min(longTicks, 1.0 - longTicks))) * band(r, 0.73, 0.055);

    float spiral = pow(max(0.0, sin(a * 6.0 + log(max(r, 0.04)) * 14.0 - uNow * 3.4)), 12.0);
    I += spiral * smoothstep(0.14, 0.26, r) * (1.0 - smoothstep(0.9, 0.98, r)) * 0.65;

    I += sigil(q / max(reveal, 0.03), 12.0, uNow * 0.12, 1.0, max(fwidth(r) * 1.2, 0.0014)) * 0.78;

    vec3 cold = mix(uBlue, uViolet, 0.42 + 0.24 * sin(a * 3.0 - uNow * 0.9));
    vec3 hot = mix(vec3(0.88, 0.96, 1.0), uBlue, 0.25);
    vec3 col = mix(cold, hot, clamp(uBurst * 0.65 + (1.0 - r) * 0.2, 0.0, 1.0));
    float energy = (I + smoothstep(0.76, 1.0, r) * 0.05) * uPower * mask;
    gl_FragColor = vec4(col * energy * 1.45, min(0.95, energy));
  }`;

// Iconic Anime Sapphire-Violet Atomic Nuclear Dome Shader (NormalBlending so it NEVER washes out to flat white!)
const DOME_VERT = /* glsl */ `
  varying vec3 vN;
  varying vec3 vView;
  varying vec3 vL;
  void main() {
    vL = normalize(position);
    vN = normalize(normalMatrix * normal);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vView = -mv.xyz;
    gl_Position = projectionMatrix * mv;
  }`;

const DOME_FRAG = /* glsl */ `
  uniform float uNow;
  uniform float uPower;
  uniform float uFlash;
  varying vec3 vN;
  varying vec3 vView;
  varying vec3 vL;
  void main() {
    if (uPower <= 0.002) discard;
    vec3 n = normalize(vN);
    vec3 v = normalize(vView);
    float ndv = abs(dot(n, v));
    float rim = pow(1.0 - ndv, 2.2);
    float az = atan(vL.z, vL.x);
    float el = vL.y;
    // Advect the bright fronts up the shell. A second, thinner front trails each crest.
    float curl = sin(az*9.0 + el*7.0 + uNow*1.7) + .38*sin(az*23.0 - el*14.0);
    float h = el + .018*curl*(1.0-el);
    float front = fract(h*3.2-uNow*.83);
    float crest = exp(-front*17.0) + .42*exp(-abs(front-.13)*95.0);
    float rays = pow(.5+.5*sin(az*78.0+curl*3.0),8.0)*(1.0-el);
    float ground = exp(-abs(el)*8.0);
    vec3 col = mix(vec3(.105,.008,.38),vec3(.58,.055,1.0), .45+.4*sin(h*14.0-uNow*4.0));
    col += vec3(.58,.22,1.)*(crest*.72+rays*.54+ground+rim*2.2);
    col += vec3(1.,.92,1.)*(pow(rim,2.)*2.5+ground*1.8+uFlash);
    float furnace = pow(max(0.,ndv),2.) * (1.2+.34*sin(az*19.+curl*3.));
    col += vec3(1.8,.95,2.)*furnace;
    float a = clamp((.97+rim+ground)*uPower,0.,1.);
    gl_FragColor = vec4(col, a);
  }`;

const CORE_VERT = /* glsl */ `
  uniform float uNow;
  uniform float uCharge;
  varying vec3 vN;
  varying vec3 vP;
  varying float vWave;
  void main() {
    float n = sin(position.x * 8.0 + uNow * 12.0) * sin(position.y * 9.0 - uNow * 9.0) * sin(position.z * 7.0 + uNow * 14.0);
    float shell = 1.0 + n * mix(0.015, 0.08, uCharge);
    vec4 mv = modelViewMatrix * vec4(position * shell, 1.0);
    vN = normalize(normalMatrix * normal);
    vP = mv.xyz;
    vWave = n;
    gl_Position = projectionMatrix * mv;
  }`;

const CORE_FRAG = /* glsl */ `
  uniform float uNow;
  uniform float uPower;
  uniform float uBurst;
  uniform vec3 uBlue;
  uniform vec3 uViolet;
  varying vec3 vN;
  varying vec3 vP;
  varying float vWave;
  void main() {
    if (uPower <= 0.002) discard;
    float rim = pow(1.0 - abs(dot(normalize(vN), normalize(-vP))), 2.1);
    float pulse = 0.78 + 0.22 * sin(uNow * 22.0 + vWave * 7.0);
    vec3 col = mix(uViolet, uBlue, 0.58) + vec3(0.45, 0.72, 1.0) * rim * 1.7 + vec3(1.0) * pow(rim, 5.0) * 2.2;
    col = mix(col, vec3(0.94, 0.98, 1.0), uBurst * 0.75);
    float a = uPower * (0.32 + rim * 0.82) * pulse;
    gl_FragColor = vec4(col * a, min(1.0, a));
  }`;

const PARTICLE_VERT = /* glsl */ `
  uniform float uNow;
  uniform float uStage;
  uniform float uBurst;
  uniform float uPower;
  attribute float aSeed;
  varying float vSeed;
  varying float vFade;
  void main() {
    float stage = clamp(uStage, 0.0, 1.0);
    // Six tapered streams wind around the blade, then drain into its tip.
    float lane = floor(aSeed*6.);
    float along = fract(aSeed*123.4-uNow*(.46+.05*lane));
    float angle = lane*1.0472+along*3.5+uNow*.8;
    float radius = along*along*mix(15.,6.,stage)+.06;
    vec3 p = vec3(cos(angle)*radius,along*(1.2+mod(lane,3.)*1.7),sin(angle)*radius);
    p += normalize(position)*along*.19;
    if (uBurst > 0.0) {
      float b = uBurst;
      vec3 dir = normalize(position + vec3(sin(aSeed * 17.0), cos(aSeed * 23.0) * 0.55, cos(aSeed * 31.0)));
      p = dir * (1.2 + b * (24.0 + 82.0 * aSeed));
      p.y = abs(p.y)*.32 + b*(5.+32.*aSeed) - b*b*7. - max(uNow-8.4,0.)*6.;
    }

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = clamp((61.0 * (0.38 + aSeed)) / max(1.0, -mv.z), 1.2, 5.0);
    vSeed = aSeed;
    vFade = uPower * mix(.42,1.,step(.001,uBurst));
  }`;

const PARTICLE_FRAG = /* glsl */ `
  uniform vec3 uBlue;
  uniform vec3 uViolet;
  varying float vSeed;
  varying float vFade;
  void main() {
    vec2 q = gl_PointCoord * 2.0 - 1.0;
    float r = length(q);
    if (r > 1.0) discard;
    float core = pow(max(0.0, 1.0 - r), 3.8);
    float star = pow(max(0.0, 1.0 - abs(q.x) * 9.0 - abs(q.y) * 1.4), 2.0) +
                 pow(max(0.0, 1.0 - abs(q.y) * 9.0 - abs(q.x) * 1.4), 2.0);
    vec3 col = mix(uViolet, uBlue, vSeed) + vec3(0.92, 0.97, 1.0) * core * 1.7;
    float a = min(1.0, (core + star * 0.55) * vFade);
    gl_FragColor = vec4(col * (1.15 + core * 2.1), a);
  }`;

const BEAM_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

const BEAM_FRAG = /* glsl */ `
  uniform float uNow;
  uniform float uPower;
  uniform vec3 uBlue;
  uniform vec3 uViolet;
  varying vec2 vUv;
  float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }
  float noise(float x) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(hash(i), hash(i + 1.0), f); }
  void main() {
    if (uPower <= 0.002) discard;
    float h = vUv.y;
    float around = vUv.x * 6.2831853;
    float ribbons = pow(max(0.0, sin(around * 16.0 + uNow * 14.0 + h * 22.0)), 7.0);
    ribbons += pow(max(0.0, sin(around * 8.0 - uNow * 9.0 - h * 34.0)), 10.0) * 0.8;
    float grain = noise(h * 62.0 - uNow * 22.0);
    float foot = smoothstep(0.0, 0.08, h);
    float head = 1.0 - smoothstep(0.84, 1.0, h);
    vec3 col = mix(uViolet, uBlue, 0.52 + 0.25 * grain) + vec3(0.75, 0.92, 1.0) * ribbons;
    float a = uPower * foot * head * (0.24 + ribbons * 0.72 + grain * 0.14);
    gl_FragColor = vec4(col * (1.15 + ribbons * 1.9), min(0.95, a));
  }`;

function radialTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.14, 'rgba(210,242,255,.95)');
  grad.addColorStop(0.38, 'rgba(72,158,255,.55)');
  grad.addColorStop(0.72, 'rgba(116,66,255,.18)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function basicAdditive(colour, opacity = 1) {
  return new THREE.MeshBasicMaterial({
    color: colour,
    transparent: true,
    opacity,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

export function createAtomic({ scene, world, fx, ruin, isThird, onAreaHit = null }) {
  const group = new THREE.Group();
  group.visible = false;
  scene?.add(group);

  const originRoot = new THREE.Group();
  const impactRoot = new THREE.Group();
  group.add(originRoot, impactRoot);

  const blue = new THREE.Color('#cdbaff');
  const violet = new THREE.Color('#903aff');

  // === 1. SHADOW'S JET-BLACK & ELECTRIC-VIOLET SLIME KATANA (暗影史莱姆魔剑) ===
  const swordGroup = new THREE.Group();
  swordGroup.visible = false;
  originRoot.add(swordGroup);
  const slimeMetalMat = new THREE.MeshStandardMaterial({
    color: 0x0b0a14,
    roughness: 0.22,
    metalness: 0.85,
    emissive: 0x26125c,
    emissiveIntensity: 0.9,
  });
  const swordEdgeMat = basicAdditive(0xeadcff, 0);
  const swordAuraMat = basicAdditive(0x8624ff, 0);
  // Hilt + Tsuba guard + 1.65m razor katana pointing straight down (-Y) toward epicenter!
  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.42, 8), slimeMetalMat);
  hilt.position.y = 0.24;
  const tsuba = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.02, 8, 20), slimeMetalMat);
  tsuba.rotation.x = Math.PI / 2;
  tsuba.position.y = 0.02;
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.058, 1.68, 0.022), slimeMetalMat);
  blade.position.y = -0.84;
  const bladeTip = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.28, 4), slimeMetalMat);
  bladeTip.rotation.x = Math.PI;
  bladeTip.position.y = -1.80;
  const bladeGlow = new THREE.Mesh(new THREE.BoxGeometry(0.10, 1.92, 0.05), swordEdgeMat);
  bladeGlow.position.y = -0.92;
  const bladeSheath = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.04, 2.05, 12, 1, true), swordAuraMat);
  bladeSheath.position.y = -0.92;
  for (const part of [hilt, tsuba, blade, bladeTip, bladeGlow, bladeSheath]) {
    part.frustumCulled = false;
    part.renderOrder = 14;
    swordGroup.add(part);
  }

  // Horizontal Anamorphic Cyan-Violet Lens Flare Bar across sword tip on "ATOMIC." freeze!
  const flareBarMat = basicAdditive(0x9ee8ff, 0);
  flareBarMat.map = radialTexture();
  const flareBar = new THREE.Mesh(new THREE.PlaneGeometry(12, 0.065), flareBarMat);
  flareBar.position.y = 1.45;
  flareBar.renderOrder = 16;
  flareBar.frustumCulled = false;
  flareBar.visible = false;
  originRoot.add(flareBar);

  // === 2. 86m SAPPHIRE-VIOLET GROUND ARRAY & 12-RING SPHERICAL MAGIC CAGE ===
  const circleMat = new THREE.ShaderMaterial({
    uniforms: {
      uNow: { value: 0 },
      uPower: { value: 0 },
      uReveal: { value: 0.03 },
      uBurst: { value: 0 },
      uBlue: { value: blue.clone() },
      uViolet: { value: violet.clone() },
      tRunes: { value: world.atlas ?? null },
    },
    vertexShader: QUAD_VERT,
    fragmentShader: CIRCLE_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const circle = new THREE.Mesh(new THREE.PlaneGeometry(86, 86), circleMat);
  circle.rotation.x = -Math.PI / 2;
  circle.position.y = 0.09;
  circle.renderOrder = 6;
  circle.frustumCulled = false;
  originRoot.add(circle);

  const impactCircleMat = circleMat.clone();
  const impactCircle = new THREE.Mesh(new THREE.PlaneGeometry(68, 68), impactCircleMat);
  impactCircle.rotation.x = -Math.PI / 2;
  impactCircle.position.y = 0.14;
  impactCircle.renderOrder = 7;
  impactCircle.frustumCulled = false;
  impactRoot.add(impactCircle);

  // 12 Interlocking Spherical Cyan-Violet Magic Rings (the iconic Eminence in Shadow sphere!)
  const rings = [];
  const ringColours = [0xe1acff, 0x9355ff, 0x7643ff, 0xeacfff, 0x913aff, 0xb264ff];
  for (let i = 0; i < 12; i++) {
    const m = new THREE.Mesh(
      new THREE.TorusGeometry(1, i % 3 === 0 ? 0.006 : 0.002, 8, 160),
      basicAdditive(ringColours[i % ringColours.length], 0),
    );
    m.position.y = 1.6 + (i % 4) * 0.35;
    m.rotation.set(i * 0.56, i * 0.78, i * 0.34);
    m.renderOrder = 9;
    m.frustumCulled = false;
    originRoot.add(m);
    rings.push(m);
  }

  // Two Sonar Radar Ping Rings ("I..." expands outward, "I AM..." snaps inward!)
  const pingRing1Mat = basicAdditive(0x88e4ff, 0);
  const pingRing1 = new THREE.Mesh(new THREE.RingGeometry(0.955, 1.0, 160), pingRing1Mat);
  pingRing1.rotation.x = -Math.PI / 2;
  pingRing1.position.y = 0.35;
  pingRing1.renderOrder = 12;
  pingRing1.frustumCulled = false;
  pingRing1.visible = false;
  originRoot.add(pingRing1);

  const pingRing2Mat = basicAdditive(0x9d68ff, 0);
  const pingRing2 = new THREE.Mesh(new THREE.RingGeometry(0.945, 1.0, 160), pingRing2Mat);
  pingRing2.rotation.x = -Math.PI / 2;
  pingRing2.position.y = 0.42;
  pingRing2.renderOrder = 12;
  pingRing2.frustumCulled = false;
  pingRing2.visible = false;
  originRoot.add(pingRing2);

  // Electric Mana Filaments + Radial Storm Lines
  const filamentPos = [];
  for (let i = 0; i < 110; i++) {
    const a = Math.random() * TAU, b = Math.random() * Math.PI;
    const r0 = 1.0 + Math.random() * 8.5, r1 = 1.0 + Math.random() * 8.5;
    const y0 = 0.25 + Math.random() * 6.0, y1 = 0.25 + Math.random() * 6.0;
    filamentPos.push(Math.cos(a) * r0, y0, Math.sin(a) * r0, Math.cos(a + b * 0.14) * r1, y1, Math.sin(a + b * 0.14) * r1);
  }
  const filamentGeo = new THREE.BufferGeometry();
  filamentGeo.setAttribute('position', new THREE.Float32BufferAttribute(filamentPos, 3));
  const filamentMat = new THREE.LineBasicMaterial({ color: 0x98dcff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const filaments = new THREE.LineSegments(filamentGeo, filamentMat);
  filaments.renderOrder = 9;
  filaments.frustumCulled = false;
  originRoot.add(filaments);

  const stormPos = [], stormCol = [];
  for (let i = 0; i < 160; i++) {
    const u = Math.random() * 2 - 1, a = Math.random() * TAU, s = Math.sqrt(Math.max(0, 1 - u * u));
    const dx = Math.cos(a) * s, dy = u * (0.35 + Math.random() * 0.65), dz = Math.sin(a) * s;
    stormPos.push(0, 0, 0, dx, dy, dz);
    const c = Math.random() < 0.65 ? [0.62, 0.88, 1.0] : [0.58, 0.36, 1.0];
    stormCol.push(...c, ...c);
  }
  const stormGeo = new THREE.BufferGeometry();
  stormGeo.setAttribute('position', new THREE.Float32BufferAttribute(stormPos, 3));
  stormGeo.setAttribute('color', new THREE.Float32BufferAttribute(stormCol, 3));
  const stormMat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const storm = new THREE.LineSegments(stormGeo, stormMat);
  storm.position.y = 1.4;
  storm.renderOrder = 10;
  storm.frustumCulled = false;
  originRoot.add(storm);

  // === 3. COLOSSAL ANIME SAPPHIRE-VIOLET NUCLEAR LIGHT DOME (78m RADIUS!) ===
  const atomicDomeMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    uniforms: { uNow: { value: 0 }, uPower: { value: 0 }, uFlash: { value: 0 } },
    vertexShader: DOME_VERT,
    fragmentShader: DOME_FRAG,
  });
  const atomicDome = new THREE.Mesh(
    new THREE.SphereGeometry(1, 64, 36, 0, TAU, 0, Math.PI * 0.56),
    atomicDomeMat,
  );
  atomicDome.position.y = 0.0;
  atomicDome.renderOrder = 11;
  atomicDome.frustumCulled = false;
  atomicDome.visible = false;
  originRoot.add(atomicDome);

  // Outer trailing violet shock hemisphere
  const outerDomeMat = atomicDomeMat.clone();
  const outerDome = new THREE.Mesh(
    new THREE.SphereGeometry(1, 48, 28, 0, TAU, 0, Math.PI * 0.56),
    outerDomeMat,
  );
  outerDome.renderOrder = 10;
  outerDome.frustumCulled = false;
  outerDome.visible = false;
  originRoot.add(outerDome);

  // Compressed Pinpoint Singularity Core + Halo
  const coreMat = new THREE.ShaderMaterial({
    uniforms: {
      uNow: { value: 0 }, uPower: { value: 0 }, uCharge: { value: 0 }, uBurst: { value: 0 },
      uBlue: { value: blue.clone() }, uViolet: { value: violet.clone() },
    },
    vertexShader: CORE_VERT,
    fragmentShader: CORE_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), coreMat);
  core.position.y = 1.6;
  core.renderOrder = 12;
  core.frustumCulled = false;
  originRoot.add(core);

  const glowTex = radialTexture();
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex, color: 0xba57ff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  halo.position.copy(core.position);
  halo.scale.setScalar(2);
  halo.renderOrder = 13;
  halo.frustumCulled = false;
  originRoot.add(halo);

  // 2000 Swirling Blue-Violet Mana Motes
  const COUNT = 2000;
  const pos = new Float32Array(COUNT * 3);
  const seed = new Float32Array(COUNT);
  for (let i = 0; i < COUNT; i++) {
    const u = Math.random() * 2 - 1, a = Math.random() * TAU, s = Math.sqrt(Math.max(0, 1 - u * u));
    const r = 18 + 46 * Math.pow(Math.random(), 0.58);
    pos[i * 3] = Math.cos(a) * s * r;
    pos[i * 3 + 1] = u * r * 0.58;
    pos[i * 3 + 2] = Math.sin(a) * s * r;
    seed[i] = Math.random();
  }
  const pointGeo = new THREE.BufferGeometry();
  pointGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  pointGeo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const pointMat = new THREE.ShaderMaterial({
    uniforms: {
      uNow: { value: 0 }, uStage: { value: 0 }, uBurst: { value: 0 }, uPower: { value: 0 },
      uBlue: { value: blue.clone() }, uViolet: { value: violet.clone() },
    },
    vertexShader: PARTICLE_VERT,
    fragmentShader: PARTICLE_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(pointGeo, pointMat);
  points.position.y = 1.6;
  points.renderOrder = 8;
  points.frustumCulled = false;
  originRoot.add(points);

  // === 4. HEAVEN-SPLITTING 140m ATOMIC PILLAR & HORIZON SHOCK RINGS ===
  const beamOuterMat = new THREE.ShaderMaterial({
    uniforms: { uNow: { value: 0 }, uPower: { value: 0 }, uBlue: { value: blue.clone() }, uViolet: { value: violet.clone() } },
    vertexShader: BEAM_VERT,
    fragmentShader: BEAM_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const beamOuter = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.9, 1, 64, 20, true), beamOuterMat);
  beamOuter.position.y = 70;
  beamOuter.scale.set(6.8, 140, 6.8);
  beamOuter.renderOrder = 12;
  beamOuter.frustumCulled = false;
  impactRoot.add(beamOuter);

  const beamCore = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 1.1, 1, 40, 12, true), basicAdditive(0xdcf6ff, 0));
  beamCore.position.y = 70;
  beamCore.scale.y = 140;
  beamCore.renderOrder = 13;
  beamCore.frustumCulled = false;
  impactRoot.add(beamCore);

  // 3 Rising Horizontal Cloud-Parting Halo Rings climbing up the Atomic Beam!
  const beamHalos = [];
  for (let i = 0; i < 3; i++) {
    const m = new THREE.Mesh(new THREE.TorusGeometry(10 + i * 5.5, 0.32, 8, 96), basicAdditive(i % 2 === 0 ? 0x8ce4ff : 0x9b66ff, 0));
    m.rotation.x = Math.PI / 2;
    m.frustumCulled = false;
    m.renderOrder = 13;
    m.visible = false;
    impactRoot.add(m);
    beamHalos.push({ mesh: m, delay: i * 0.22 });
  }

  // Blinding Horizon-Slicing Razor Shock Ring + 3 Ground Shockwaves
  const shockMat = basicAdditive(0xaef0ff, 0);
  const shock = new THREE.Mesh(new THREE.RingGeometry(0.955, 1, 192), shockMat);
  shock.rotation.x = -Math.PI / 2;
  shock.position.y = 0.28;
  shock.renderOrder = 12;
  shock.frustumCulled = false;
  impactRoot.add(shock);

  const shockWaves = [];
  const shockWaveGeo = new THREE.RingGeometry(0.935, 1, 192);
  for (const [colour, y, delay, span] of [
    [0xc8f4ff, 0.34, 0.08, 1.9],
    [0x5eb2ff, 0.42, 0.28, 2.35],
    [0x864eff, 0.50, 0.54, 2.85],
  ]) {
    const mat = basicAdditive(colour, 0);
    const mesh = new THREE.Mesh(shockWaveGeo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = y;
    mesh.renderOrder = 11;
    mesh.frustumCulled = false;
    impactRoot.add(mesh);
    shockWaves.push({ mesh, mat, delay, span });
  }

  // Radial Electric-Blue Ground Fractures
  const crackPositions = [];
  for (let i = 0; i < 120; i++) {
    const angle = Math.random() * TAU;
    const start = 1.4 + Math.random() * 4.0;
    const bend = (Math.random() - 0.5) * 0.16;
    const far = start + 8 + Math.random() * 38;
    crackPositions.push(Math.cos(angle) * start, 0.14, Math.sin(angle) * start, Math.cos(angle + bend) * far, 0.12, Math.sin(angle + bend) * far);
  }
  const crackGeo = new THREE.BufferGeometry();
  crackGeo.setAttribute('position', new THREE.Float32BufferAttribute(crackPositions, 3));
  const crackMat = new THREE.LineBasicMaterial({ color: 0x8ee2ff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const cracks = new THREE.LineSegments(crackGeo, crackMat);
  cracks.renderOrder = 12;
  cracks.frustumCulled = false;
  originRoot.add(cracks);

  // === 5. SUBTITLE & STATE MACHINE ===
  const lineEl = document.getElementById('atomic');
  const enEl = lineEl?.querySelector('.en') ?? null;
  const cnEl = lineEl?.querySelector('.cn') ?? null;
  const stageEl = document.getElementById('atomic-stage');
  const gradeEl = document.getElementById('atomic-grade');

  const state = {
    active: false,
    phase: 'idle',
    t: 0,
    progress: 0,
    completed: false,
    struck: false,
    impactStage: 0,
    lineBeat: 0, // 0 none, 1 "I...", 2 "I AM...", 3 "ATOMIC."
    origin: V(),
    impact: V(),
    originGround: 0,
    impactGround: 0,
    shake: 0,
    white: 0,
    dark: 0,
    heat: 0,
    warp: 0,
    glow: 0,
    fov: 0,
    slow: 1,
    locked: false,
    firstPerson: true,
    ringHoles: [],
    craterPlans: [],
    flash: 0,
    flashRadius: 0,
    shockRadius: 0,
    shockPower: 0,
    justStruck: false,
  };
  state.impactPoint = state.impact;
  const view = { eye: V(0, 4, 0), target: V(0, 2, 0), k: 0 };
  const post = { on: false, centre: V(), radius: 1, time: 0, warp: 0, glow: 0, power: 0 };
  const baseForward = V(0, 0, -1);
  const baseSide = V(1, 0, 0);
  let say = () => {};
  let lastPhase = 'idle';
  let lineAnim = null;

  const stageNames = {
    gather: '凝 刃',
    compress: '聚 流',
    array: '临 界',
    line: '影 之 实 力 者 · 终 焉 低 语',
    burst: 'I   A M   A T O M I C',
    after: '核 光 余 烬',
  };

  function phaseAt(t) {
    if (t < AT.GATHER) return 'gather';
    if (t < AT.COMPRESS) return 'compress';
    if (t < AT.ARRAY) return 'array';
    if (t < AT.BURST) return 'line';
    if (t < AT.AFTER) return 'burst';
    return 'after';
  }

  function label(text, on = true) {
    if (!stageEl) return;
    stageEl.textContent = text || '';
    stageEl.classList.toggle('on', Boolean(on && text));
  }

  function setSubtitle(en, cn, burst = false) {
    if (!lineEl) return;
    if (enEl) enEl.textContent = en;
    if (cnEl) cnEl.textContent = cn;
    lineEl.classList.add('on');
    lineEl.classList.toggle('burst', Boolean(burst));
    lineAnim?.cancel?.();
    lineAnim = lineEl.animate?.(
      [
        { opacity: 0, transform: 'translate(-50%,-50%) scale(1.035)' },
        { opacity: 1, transform: 'translate(-50%,-50%) scale(1)' },
      ],
      { duration: 720, easing: 'cubic-bezier(.18,.84,.18,1)' },
    ) ?? null;
  }

  function resetDom() {
    lineAnim?.cancel?.();
    lineAnim = null;
    lineEl?.classList.remove('on', 'burst');
    if (enEl) enEl.textContent = 'I AM ATOMIC';
    if (cnEl) cnEl.textContent = '吾 乃 原 子';
    stageEl?.classList.remove('on');
    if (stageEl) stageEl.textContent = '';
    if (gradeEl) gradeEl.style.opacity = '0';
    document.body.classList.remove('atomic-cinema');
  }

  function emitImpact() {
    const p = state.impact;
    const gy = Math.max(world.ground(p.x, p.z), world.water);
    for (let i = 0; i < 240; i++) {
      const a = Math.random() * TAU, sp = 22 + 64 * Math.random();
      fx?.spawn?.({
        kind: 5,
        x: p.x + Math.cos(a) * (1 + Math.random() * 6),
        y: gy + 0.8 + Math.random() * 10,
        z: p.z + Math.sin(a) * (1 + Math.random() * 6),
        vx: Math.cos(a) * sp, vy: 5 + 32 * Math.random(), vz: Math.sin(a) * sp,
        life: 0.7 + Math.random() * 1.2, size: [0.04 + Math.random() * 0.06, 0.01],
        colour: Math.random() < 0.58 ? [0.45, 0.88, 2.9] : [1.35, 0.62, 3.2],
        alpha: 0.94, grav: -3.5, drag: 0.52,
      });
    }
    for (let i = 0; i < 110; i++) {
      const a = Math.random() * TAU, sp = 6 + 24 * Math.random();
      fx?.spawn?.({
        kind: 2,
        x: p.x + Math.cos(a) * (2 + Math.random() * 10),
        y: gy + 0.6 + Math.random() * 3,
        z: p.z + Math.sin(a) * (2 + Math.random() * 10),
        vx: Math.cos(a) * sp, vy: 3.5 + 15 * Math.random(), vz: Math.sin(a) * sp,
        life: 2.4 + Math.random() * 2.6, size: [1.6 + Math.random() * 3.2, 4.5 + Math.random() * 7],
        colour: [0.24, 0.38, 0.82], alpha: 0.24, drag: 0.78,
      });
    }
    if (world.ground(p.x, p.z) < world.water - 0.05) {
      say('atomicFlood', { x: p.x, y: world.water, z: p.z });
    }
  }

  function enter(next) {
    lastPhase = next;
    if (next === 'gather') {
      label(stageNames.gather, true);
      say('atomicGatherStart');
    } else if (next === 'compress') {
      label(stageNames.compress, true);
    } else if (next === 'array') {
      label(stageNames.array, true);
      say('atomicArray');
    } else if (next === 'line') {
      label(stageNames.line, true);
      document.body.classList.add('atomic-cinema');
      state.lineBeat = 1;
      setSubtitle('I . . .', '吾 . . .', false);
      say('atomicLine', { beat: 1 });
    } else if (next === 'burst') {
      label(stageNames.burst, true);
      setSubtitle('I   A M   A T O M I C .', '吾   乃   原   子', true);
      say('atomicFire', { x: state.impact.x, y: state.impactGround + 2, z: state.impact.z });
      emitImpact();
      state.struck = true;
      state.impactStage = 0;
      state.justStruck = true;
    } else if (next === 'after') {
      label(stageNames.after, true);
      lineAnim?.cancel?.();
      lineAnim = null;
      lineEl?.classList.remove('on', 'burst');
      say('atomicAfter');
    }
  }

  function clearShapes() {
    circleMat.uniforms.uPower.value = 0;
    impactCircleMat.uniforms.uPower.value = 0;
    coreMat.uniforms.uPower.value = 0;
    pointMat.uniforms.uPower.value = 0;
    beamOuterMat.uniforms.uPower.value = 0;
    atomicDomeMat.uniforms.uPower.value = 0;
    outerDomeMat.uniforms.uPower.value = 0;
    filamentMat.opacity = 0;
    stormMat.opacity = 0;
    crackMat.opacity = 0;
    beamCore.material.opacity = 0;
    halo.material.opacity = 0;
    shockMat.opacity = 0;
    flareBarMat.opacity = 0;
    pingRing1Mat.opacity = 0;
    pingRing2Mat.opacity = 0;
    swordEdgeMat.opacity = 0;
    swordAuraMat.opacity = 0;
    for (const wave of shockWaves) { wave.mat.opacity = 0; wave.mesh.visible = false; }
    for (const r of rings) { r.material.opacity = 0; r.visible = false; }
    for (const h of beamHalos) { h.mesh.material.opacity = 0; h.mesh.visible = false; }
    swordGroup.visible = false;
    flareBar.visible = false;
    pingRing1.visible = false;
    pingRing2.visible = false;
    atomicDome.visible = false;
    outerDome.visible = false;
    beamOuter.visible = false;
    beamCore.visible = false;
    impactCircle.visible = false;
    filaments.visible = false;
    storm.visible = false;
    cracks.visible = false;
    shock.visible = false;
  }

  function finish(silent = false) {
    if (!state.active) return;
    if (!silent) say('atomicCancel');
    state.active = false;
    state.phase = 'idle';
    state.craterPlans.length = 0;
    state.locked = false;
    state.slow = 1;
    state.completed = true;
    state.lineBeat = 0;
    view.k = 0;
    post.on = false;
    post.power = 0;
    group.visible = false;
    clearShapes();
    resetDom();
    document.body.classList.remove('atomic-cinema');
    try { world.eclipse?.(0, 0, 0); } catch {}
  }

  return {
    get active() { return state.active; },
    get locked() { return state.locked; },
    get phase() { return state.phase; },
    get view() { return view; },
    get post() { return post; },
    get shake() { return state.shake; },
    get white() { return state.white; },
    get dark() { return state.dark; },
    get heat() { return state.heat; },
    get fov() { return state.fov; },
    get slow() { return state.slow; },
    get flash() { return state.flash; },
    get flashRadius() { return state.flashRadius; },
    get shockRadius() { return state.shockRadius; },
    get shockPower() { return state.shockPower; },
    get impactPoint() { return state.impact; },
    get debug() {
      return {
        phase: state.phase,
        t: +state.t.toFixed(2),
        progress: +state.progress.toFixed(2),
        active: state.active,
        completed: state.completed,
        struck: state.struck,
        locked: state.locked,
        lineBeat: state.lineBeat,
        swordVisible: swordGroup.visible,
        domeVisible: atomicDome.visible,
        domeRadius: atomicDome.visible ? +atomicDome.scale.x.toFixed(1) : 0,
        view: +view.k.toFixed(2),
        camera: state.firstPerson ? 'first' : 'third',
      };
    },
    set say(fn) { say = typeof fn === 'function' ? fn : () => {}; },
    warm() {
      group.visible = true;
      flareBar.visible = pingRing1.visible = pingRing2.visible = true;
      for (const h of beamHalos) h.mesh.visible = true;
      swordGroup.visible = true;
      circle.visible = true;
      impactCircle.visible = true;
      atomicDome.visible = outerDome.visible = true;
      filaments.visible = storm.visible = cracks.visible = true;
      core.visible = halo.visible = points.visible = true;
      for (const r of rings) r.visible = true;
      beamOuter.visible = beamCore.visible = shock.visible = true;
      for (const wave of shockWaves) wave.mesh.visible = true;
    },
    cool() {
      group.visible = false;
      clearShapes();
    },
    begin(origin, camera) {
      finish(true);
      state.active = true;
      state.phase = 'gather';
      state.t = 0;
      state.progress = 0;
      state.completed = false;
      state.struck = false;
      state.impactStage = 0;
      state.lineBeat = 0;
      state.justStruck = false;
      state.origin.copy(origin);
      state.impact.copy(origin);
      state.originGround = Math.max(world.ground(origin.x, origin.z), world.water);
      state.impactGround = state.originGround;
      state.origin.y = state.originGround;
      state.impact.y = state.impactGround;
      state.firstPerson = !(isThird?.() ?? false);
      state.locked = true;
      if (camera) {
        camera.getWorldDirection(baseForward);
        baseForward.y = 0;
        if (baseForward.lengthSq() < 1e-5) baseForward.set(0, 0, -1);
        else baseForward.normalize();
        baseSide.set(-baseForward.z, 0, baseForward.x);
      }
      state.ringHoles = Array.from({ length: 8 }, (_, i) => {
        const a = (i / 8) * TAU + 0.17;
        return [origin.x + Math.cos(a) * 16.5, origin.z + Math.sin(a) * 16.5];
      });
      group.visible = true;
      originRoot.position.set(origin.x, state.originGround, origin.z);
      impactRoot.position.set(origin.x, state.impactGround, origin.z);
      clearShapes();
      enter('gather');
    },
    cancel() { finish(false); },
    update(dt, camera) {
      state.justStruck = false;
      state.flash = 0;
      if (!state.active) return state;
      state.firstPerson = isThird ? !Boolean(isThird()) : state.firstPerson;
      state.t = Math.min(AT.END, state.t + Math.max(0, Math.min(dt, 0.06)));
      const phase = phaseAt(state.t);
      // Prepare only the shape. The actual heights are sampled at impact as before.
      if (state.t > 0.82 && !state.struck && world.digPlan) {
        const plans = state.craterPlans;
        if (!plans.length || plans[plans.length-1].done) {
          if (!plans.length) plans.push(world.digPlan(state.origin.x,state.origin.z,24,6.2));
          else if (plans.length <= state.ringHoles.length) {
            const [x,z] = state.ringHoles[plans.length-1];
            plans.push(world.digPlan(x,z,7.6,5.2));
          }
        }
        const next = plans[plans.length-1];
        if (!next.done) next.work(0.65);
      }
      if (phase !== lastPhase) enter(phase);
      state.phase = phase;

      // Staged anime trilogy whispers during `line` phase!
      if (phase === 'line') {
        if (state.t >= AT.BEAT_AM && state.lineBeat < 2) {
          state.lineBeat = 2;
          setSubtitle('I   A M . . .', '吾   乃 . . .', false);
          say('atomicWhisper', { beat: 2 });
        }
        if (state.t >= AT.BEAT_ATOMIC && state.lineBeat < 3) {
          state.lineBeat = 3;
          setSubtitle('A T O M I C .', '原   子', true);
          say('atomicWhisper', { beat: 3 });
        }
      }

      if (phase === 'gather') state.progress = clamp01(state.t / AT.GATHER);
      else if (phase === 'compress') state.progress = clamp01((state.t - AT.GATHER) / (AT.COMPRESS - AT.GATHER));
      else if (phase === 'array') state.progress = clamp01((state.t - AT.COMPRESS) / (AT.ARRAY - AT.COMPRESS));
      else if (phase === 'line') state.progress = clamp01((state.t - AT.ARRAY) / (AT.BURST - AT.ARRAY));
      else if (phase === 'burst') state.progress = clamp01((state.t - AT.BURST) / (AT.AFTER - AT.BURST));
      else state.progress = clamp01((state.t - AT.AFTER) / (AT.END - AT.AFTER));

      if (phase === 'gather' || phase === 'compress' || phase === 'array') {
        say('atomicGather', { charge: clamp01(state.t / AT.ARRAY) });
      }

      const now = state.t;
      const pre = clamp01(now / AT.BURST);
      const arrayP = smooth(AT.COMPRESS, AT.ARRAY, now);
      const lineP = smooth(AT.ARRAY, AT.BURST, now);
      const vacuumP = smooth(AT.BEAT_ATOMIC, AT.BURST, now);
      const burstAge = Math.max(0, now - AT.BURST);
      const burstP = clamp01(burstAge / (AT.AFTER - AT.BURST));
      const afterP = clamp01((now - AT.AFTER) / (AT.END - AT.AFTER));
      const alive = 1 - smooth(AT.AFTER + 0.5, AT.END - 0.2, now);
      const originAlive = 1 - smooth(AT.BURST + 0.35, AT.BURST + 2.4, now);
      const struck = now >= AT.BURST;

      // === 1. SHADOW'S SLIME KATANA: rises as magic condenses, then PLUNGES straight into the epicenter! ===
      swordGroup.visible = now < AT.BURST + 0.22;
      if (swordGroup.visible) {
        const riseK = smooth(0.2, AT.ARRAY, now);
        const plungeK = smooth5(clamp01((now - 4.32) / 0.44)); // dramatic downward plunge right before "ATOMIC."!
        const swordY = 2.06 + riseK * 0.76 - plungeK * 0.83;
        swordGroup.position.set(baseForward.x * 0.95, swordY, baseForward.z * 0.95);
        swordGroup.rotation.set(0, Math.atan2(baseForward.x, baseForward.z), Math.sin(now * 6) * 0.02 * (1 - plungeK));
        swordEdgeMat.opacity = (0.35 + 0.65 * pre) * (1 - smooth(AT.BURST, AT.BURST + 0.2, now));
        swordAuraMat.opacity = (0.09 + 0.16 * arrayP + 0.12 * lineP) * (1 - vacuumP * 0.5);
        bladeSheath.rotation.y = now * 9.0;
      }

      // === 2. PINPOINT SINGULARITY CORE & HORIZONTAL ANAMORPHIC FLARE ON "ATOMIC." ===
      coreMat.uniforms.uNow.value = now;
      coreMat.uniforms.uCharge.value = pre;
      coreMat.uniforms.uBurst.value = smooth(AT.BEAT_ATOMIC, AT.BURST + 0.15, now);
      coreMat.uniforms.uPower.value = (0.14 + 1.15 * smooth(0, AT.GATHER, now) + 1.6 * lineP) * (1 - smooth(AT.BURST, AT.BURST + 0.28, now));
      // Compresses down to an ultra-dense blinding star right at the sword tip!
      const coreScale = (.045 + .19 * arrayP) * (1 - .8 * smooth(AT.BEAT_AM, AT.BEAT_ATOMIC, now)) + .08 * vacuumP;
      core.scale.setScalar(coreScale);
      core.position.copy(swordGroup.position);
      core.position.y -= 1.92;
      points.position.copy(core.position);
      halo.position.copy(core.position);
      halo.material.opacity = coreMat.uniforms.uPower.value * (0.42 + 0.25 * vacuumP);
      halo.scale.setScalar(Math.max(0.4, coreScale * (3.6 + 5.5 * vacuumP)));

      // Signature horizontal anamorphic cyan-white lens flare bar slicing across the sword tip!
      flareBar.visible = now >= AT.BEAT_ATOMIC - 0.05 && now < AT.BURST + 0.35;
      if (flareBar.visible) {
        flareBar.position.copy(core.position);
        if (camera) flareBar.quaternion.copy(camera.quaternion);
        const fK = struck ? Math.max(0, 1 - burstAge / 0.35) : smooth(AT.BEAT_ATOMIC - 0.05, AT.BURST, now);
        flareBarMat.opacity = fK * 0.95;
        flareBar.scale.set(0.35 + fK * 1.4, 0.5 + fK * 1.6, 1);
      }

      // === 3. GROUND ARRAY, 12-RING SPHERICAL MAGIC CAGE & SONAR PING RINGS ===
      circleMat.uniforms.uNow.value = now;
      circleMat.uniforms.uPower.value = state.active ? (0.14 + 0.32 * pre) * originAlive * (1 - vacuumP * 0.45) : 0;
      circleMat.uniforms.uReveal.value = 0.1 + 0.9 * smooth(0, AT.ARRAY, now);
      circleMat.uniforms.uBurst.value = smooth(AT.BURST, AT.BURST + 0.5, now) * (1 - afterP);

      rings.forEach((r, i) => {
        r.visible = now >= AT.GATHER * 0.6 && now < AT.BURST + 1.6;
        // Expand into huge 18m spherical cage, then collapse violently inward on "I AM..."!
        const expandR = (1.6 + 15.5 * smooth(AT.GATHER * 0.6, AT.ARRAY, now)) * (1 - 0.82 * smooth(AT.BEAT_AM, AT.BURST, now));
        r.scale.setScalar(Math.max(0.2, expandR * (0.68 + (i % 4) * 0.14)));
        r.rotation.x = i * 0.56 + now * (0.38 + i * 0.04);
        r.rotation.y = i * 0.78 - now * (0.52 + i * 0.03);
        r.rotation.z = i * 0.34 + now * (0.18 + i * 0.02);
        r.material.opacity = (0.16 + 0.5 * arrayP) * (1 - smooth(AT.BURST, AT.BURST + 1.5, now));
      });

      // Beat 1 ("I..."): outward cyan sonar radar ring
      const p1Age = now - AT.BEAT_I;
      pingRing1.visible = p1Age >= 0 && p1Age < 0.85;
      if (pingRing1.visible) {
        const u = clamp01(p1Age / 0.85);
        pingRing1.scale.setScalar(1.5 + u * 44);
        pingRing1Mat.opacity = (1 - u) * 0.88;
      }
      // Beat 2 ("I AM..."): inward collapsing violet convergence ring!
      const p2Age = now - AT.BEAT_AM;
      pingRing2.visible = p2Age >= 0 && p2Age < 0.82;
      if (pingRing2.visible) {
        const u = clamp01(p2Age / 0.82);
        pingRing2.scale.setScalar(Math.max(0.3, 46 * (1 - smooth5(u))));
        pingRing2Mat.opacity = Math.sin(u * Math.PI) * 0.95;
      }

      filaments.visible = now < AT.BURST + 1.2;
      filaments.rotation.y = now * (0.28 + pre * 1.1);
      filamentMat.opacity = (0.015 + 0.11 * smooth(0, AT.ARRAY, now)) * (1 - smooth(AT.BURST, AT.BURST + 1.1, now));

      pointMat.uniforms.uNow.value = now;
      pointMat.uniforms.uStage.value = smooth(0, AT.BURST, now);
      pointMat.uniforms.uBurst.value = burstP;
      pointMat.uniforms.uPower.value = struck ? alive : (.48 + .84 * pre) * (1 - vacuumP);
      // The field goes dark just before contact. Keep the blade and its glint.
      const hush = 1 - smooth(AT.BEAT_AM + .35, AT.BEAT_ATOMIC + .1, now);
      for (const r of rings) r.material.opacity *= hush;
      circleMat.uniforms.uPower.value *= hush;
      filamentMat.opacity *= hush;
      points.visible = now < AT.END - 0.4;

      // === 4. ANIME DETONATION: 78m SAPPHIRE-VIOLET LIGHT DOME + 140m BEAM + CRATER ===
      const impactFloor = Math.max(world.ground(state.impact.x, state.impact.z), world.water);
      state.impact.y = impactFloor;
      impactRoot.position.y = impactFloor;

      impactCircle.visible = struck && burstAge < 3.6;
      impactCircleMat.uniforms.uNow.value = now;
      impactCircleMat.uniforms.uReveal.value = 0.25 + 0.75 * smooth(0, 0.5, burstAge);
      impactCircleMat.uniforms.uBurst.value = Math.max(0, 1 - burstAge / 3.0);
      impactCircleMat.uniforms.uPower.value = struck ? smooth(0, 0.12, burstAge) * (1 - smooth(2.2, 3.5, burstAge)) * 0.95 : 0;
      impactCircle.scale.setScalar(0.75 + 0.45 * smooth(0, 1.8, burstAge));

      if (struck && state.impactStage === 0) {
        try { world.dig?.(state.origin.x, state.origin.z, 24, 6.2, { plan:state.craterPlans[0] }); } catch {}
        try { ruin?.blast?.(V(state.origin.x, state.originGround + 1.5, state.origin.z), 36, 9.2); } catch {}
        try { onAreaHit?.(V(state.origin.x, state.originGround + 1.5, state.origin.z), 46, 14.5, null, 'atomic'); } catch {}
        state.impactStage = 1;
      } else if (struck && state.impactStage <= 8 && burstAge >= 0.05 + (state.impactStage - 1) * 0.06) {
        const [hx, hz] = state.ringHoles[state.impactStage - 1];
        try { world.dig?.(hx, hz, 7.6, 5.2, { plan:state.craterPlans[state.impactStage] }); } catch {}
        try { ruin?.blast?.(V(hx, state.originGround + 1.2, hz), 14, 5.4); } catch {}
        if (state.impactStage === 4) {
          try { onAreaHit?.(V(state.origin.x, state.originGround + 1.5, state.origin.z), 54, 4.5, null, 'atomic'); } catch {}
        }
        state.impactStage++;
      } else if (struck && state.impactStage === 9 && burstAge >= 0.55) {
        try { ruin?.heave?.(state.origin.x, state.origin.z, 36, { sods: 140, clods: 340, power: 3.2, up: 3.0 }); } catch {}
        state.impactStage = 10;
      }

      // Colossal 78m Radiant Sapphire-Violet Atomic Dome (the iconic Eminence in Shadow hemisphere!)
      atomicDome.visible = struck && burstAge < 4.2;
      if (atomicDome.visible) {
        const domeRad = 3.0 + 75.0 * smooth5(clamp01(burstAge / 1.45));
        atomicDome.scale.set(domeRad, domeRad * 0.88, domeRad);
        atomicDomeMat.uniforms.uNow.value = now;
        atomicDomeMat.uniforms.uPower.value = smooth(0, 0.08, burstAge) * (1 - smooth(1.64, 3.18, burstAge));
        atomicDomeMat.uniforms.uFlash.value = Math.exp(-burstAge * 3.8);
      }
      const outerAge = burstAge - 0.18;
      outerDome.visible = struck && outerAge >= 0 && outerAge < 3.6;
      if (outerDome.visible) {
        const oRad = 8.0 + 84.0 * smooth5(clamp01(outerAge / 1.75));
        outerDome.scale.set(oRad, oRad * 0.72, oRad);
        outerDomeMat.uniforms.uNow.value = now + 1.2;
        outerDomeMat.uniforms.uPower.value = smooth(0, 0.1, outerAge) * (1 - smooth(1.25, 2.8, outerAge)) * 0.26;
        outerDomeMat.uniforms.uFlash.value = 0;
      }

      // 140m Heaven-Splitting Atomic Pillar + 3 Rising Cloud-Parting Halo Rings!
      beamOuter.visible = beamCore.visible = struck && burstAge < 3.8;
      beamOuterMat.uniforms.uNow.value = now;
      beamOuterMat.uniforms.uPower.value = struck ? Math.max(0, 1 - burstAge / 3.8) * (0.65 + 0.35 * smooth(0, 0.15, burstAge)) : 0;
      beamCore.material.opacity = beamOuterMat.uniforms.uPower.value * 0.92;
      const beamW = 0.65 + 0.45 * Math.exp(-burstAge * 0.95);
      beamOuter.scale.set(6.8 * beamW, 140, 6.8 * beamW);
      beamCore.scale.set(1.6 + 1.6 * Math.exp(-burstAge * 1.8), 140, 1.6 + 1.6 * Math.exp(-burstAge * 1.8));

      for (const h of beamHalos) {
        const ha = burstAge - h.delay;
        h.mesh.visible = struck && ha >= 0 && ha < 2.6;
        if (!h.mesh.visible) continue;
        const u = clamp01(ha / 2.6);
        h.mesh.position.y = 4 + u * 86;
        h.mesh.scale.setScalar(0.6 + u * 2.4);
        h.mesh.material.opacity = (1 - u) * 0.75;
      }

      // Horizon-slicing light ring + 3 trailing shockwaves
      shock.visible = struck && burstAge < 2.5;
      shockMat.opacity = shock.visible ? Math.exp(-burstAge * 0.72) * 0.85 : 0;
      shock.scale.setScalar(3 + burstAge * 52);

      for (let i = 0; i < shockWaves.length; i++) {
        const wave = shockWaves[i];
        const age = burstAge - wave.delay;
        const aliveWave = struck && age >= 0 && age < wave.span;
        wave.mesh.visible = aliveWave;
        if (!aliveWave) continue;
        const k = clamp01(age / wave.span);
        wave.mat.opacity = Math.pow(1 - k, 1.3) * (0.58 + i * 0.1);
        wave.mesh.scale.setScalar(4 + (38 + i * 18) * (1 - Math.pow(1 - k, 2.3)));
      }

      storm.visible = struck && burstAge < 1.65;
      storm.scale.setScalar(1.0 + burstAge * 96);
      storm.rotation.y = now * 1.1;
      stormMat.opacity = struck ? Math.max(0, 1 - burstAge / 1.65) ** 1.35 * 0.88 : 0;

      cracks.visible = struck && burstAge < 2.2;
      crackMat.opacity = cracks.visible ? Math.pow(1 - burstAge / 2.2, 0.7) * 0.86 : 0;
      cracks.scale.setScalar(0.85 + 0.5 * smooth(0, 0.75, burstAge));

      // === 5. ATMOSPHERE, SLOW-MO & ANIME CINEMATIC CAMERA ===
      state.warp = Math.max(
        smooth(AT.COMPRESS, AT.ARRAY, now) * 0.35,
        lineP * 0.95,
        struck ? Math.exp(-burstAge * 1.35) * 1.35 : 0,
      );
      state.glow = state.warp * 0.75 + (struck ? Math.exp(-burstAge * 0.75) * 0.65 : 0);
      // Controlled crisp white flash on detonation that decays cleanly in 0.28s so the Sapphire-Violet Dome shines!
      state.white = struck ? Math.max(0, 1 - burstAge / 0.32) ** 2.2 * 0.72 : 0;
      state.dark = !struck
        ? 0.24 + 0.68 * smooth(0, AT.BEAT_AM, now)
        : 0.9 * (1 - smooth(AT.BURST + 1.2, AT.END - 0.6, now));
      state.heat = !struck
        ? 0.04 * arrayP * (1-lineP)
        : 0.68 * Math.exp(-burstAge * 0.55) + 0.08 * (1 - afterP);
      state.shake = !struck
        ? (0.16 * smooth(AT.ARRAY, AT.BEAT_ATOMIC, now)) * (1 - vacuumP * 0.85)
        : (3.8 * Math.exp(-burstAge * 1.6) + 0.3 * Math.exp(-burstAge * 0.35)) * alive;

      state.flash = struck ? Math.max(0, 1 - burstAge / 0.45) * 2.0 : lineP * 0.26;
      state.flashRadius = struck ? 145 : 14 + 6 * lineP;
      state.shockRadius = struck ? 26 + burstAge * 68 : 0;
      state.shockPower = struck ? Math.exp(-burstAge * 0.52) * 2.4 : 0;
      state.locked = true;
      // Dead-still freeze right on "ATOMIC.", then slow-mo epic detonation!
      state.slow = now < AT.ARRAY ? 1
        : now < AT.BEAT_ATOMIC ? 0.35
        : !struck ? 0.04
        : 0.25 + 0.75 * smooth(AT.BURST + 1.6, AT.AFTER + 1.5, now);

      // Dramatic Anime Camera:
      //   gather/array/line: heroic low-angle orbit around Shadow & his glowing Slime Katana;
      //   burst: pulls rapidly far back & high to witness the colossal 78m Sapphire-Violet Light Dome swallowing the valley!
      const focus = smooth(AT.ARRAY, AT.BEAT_ATOMIC, now);
      const orbitAng = .93 * smooth(0, AT.ARRAY, now) + .21 * focus;
      const pullBack = smooth5(clamp01(burstAge / 1.1));
      const settle = smooth(2.55, 5.95, burstAge);
      state.fov = -9 * focus * (1-pullBack) + 6 * pullBack * (1-settle);
      const close = (state.firstPerson ? 4.6 : 6.8) + 2.4 * arrayP;
      const dist = close * (1-focus) + 2.15 * focus + pullBack * (148 - 146 * settle);
      const elev = 2.4 + 1.4 * arrayP - 2.84 * focus + pullBack * (59 + 32 * smooth(1.4,3.1,burstAge)) * (1-settle);
      const dirX = Math.sin(orbitAng) * baseSide.x - Math.cos(orbitAng) * baseForward.x;
      const dirZ = Math.sin(orbitAng) * baseSide.z - Math.cos(orbitAng) * baseForward.z;
      view.eye.set(
        state.origin.x + dirX * dist,
        Math.max(world.ground(state.origin.x + dirX * dist, state.origin.z + dirZ * dist) + .8, state.originGround + elev),
        state.origin.z + dirZ * dist,
      );
      view.target.set(
        state.origin.x + baseForward.x * ((.6 + .35 * focus) * (1 - pullBack)),
        state.originGround + 1.65 - 1.06 * focus + pullBack * (18 * (1 - smooth(2.2, 3.85, burstAge)) + (impactFloor-state.originGround)*(1-settle)),
        state.origin.z + baseForward.z * ((.6 + .35 * focus) * (1 - pullBack)),
      );
      view.k = smooth(0.15, 0.9, now) * (1 - smooth(AT.AFTER + 0.6, AT.END - 0.2, now));

      post.on = state.active;
      post.centre.copy(state.origin).setY(state.originGround + 2.2);
      post.radius = 1.6 + 8.5 * arrayP + 2.5 * lineP + (struck ? 12 * Math.exp(-burstAge * 0.75) : 0);
      post.time = now;
      post.warp = state.warp * (struck ? Math.exp(-burstAge*2) : .14);
      post.glow = state.glow;
      post.power = alive * .22;
      post.radiance = struck ? smooth(.08,.62,burstAge)*(1-smooth(1.85,3.24,burstAge)) : 0;
      post.eclipse = struck ? .53 * (1 - smooth(2.2,5,burstAge)) : .76 * smooth(0,AT.ARRAY,now) + .13 * vacuumP;
      if (burstAge > .72) {
        if (lineEl?.classList.contains('on')) {
          lineAnim?.cancel?.();
          lineAnim = null;
        }
        lineEl?.classList.remove('on', 'burst');
      }

      if (gradeEl) gradeEl.style.opacity = String((state.dark * 0.58 + state.white * 0.22) * alive);
      if (stageEl) stageEl.classList.toggle('on', now < AT.ARRAY);

      if (state.t >= AT.END) finish(true);
      return state;
    },
  };
}
