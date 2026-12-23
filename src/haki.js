import * as THREE from 'three';

// 霸王色霸气 V3（香克斯登船式 · 单击持续有节奏威压漫步 + 再按终结大解放裂天）
// 操作方式：
// - 左键按一下：开启「霸王漫步」持续释放态 —— 人物进入霸气慢走（约 1.5m/s，自由转向与漫步），
//   每隔 1.10s 有节奏地爆发一圈黑红空气折射波、地面黑红冲击环、分形分叉黑红闪电并逐步压碎周围建筑木石；
// - 左键再按一下：结束漫步并触发「王者威压 · 终结大解放」—— 72ms 真空静默 + 3 帧和之国黑/白/绯红漫画冲击帧
//   + 58m 霸王色灭世巨浪 + 高空暗红雷云正中裂天 + 62 条黑红雷柱狂劈，收尾后恢复正常移速；
// - 右键（点按或蓄力）：「霸缠 · 隔空轰击」定向 66m 黑红贯穿冲击波。

const TAU = Math.PI * 2;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (a, b, v) => {
  const t = clamp01((v - a) / Math.max(1e-6, b - a));
  return t * t * (3 - 2 * t);
};
const smoother = (a, b, v) => {
  const t = clamp01((v - a) / Math.max(1e-6, b - a));
  return t * t * t * (t * (t * 6 - 15) + 10);
};

const HAKI_TIME = Object.freeze({
  BEAT_INTERVAL: 1.10,   // 有节奏威压脉冲节拍间隔（秒）
  BEAT_VISUAL: 0.92,     // 单拍视觉冲击波展开时长
  FINALE_VACUUM: 0.072,  // 终结解放前真空静默时长
  FINALE_DUR: 2.65,      // 终结裂天大解放总时长
  CLASH_FULL: 0.90,
  CLASH_AUTO: 1.55,
  CLASH_DUR: 1.42,
});

// ============================================================================
// 1. SHADERS
// ============================================================================

const BOLT_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

const BOLT_FRAG = /* glsl */ `
  uniform float uPower;
  uniform float uNow;
  uniform float uSeed;
  varying vec2 vUv;
  void main() {
    if (uPower < 0.002) discard;
    float d = abs(vUv.x - 0.5) * 2.0;
    float crack = 0.05 * sin(vUv.y * 46.0 - uNow * 42.0 + uSeed * 19.0);
    float dc = max(0.0, d + crack);

    float tipFade = smoothstep(0.0, 0.08, vUv.y) * (1.0 - smoothstep(0.84, 1.0, vUv.y));
    if (tipFade < 0.004) discard;

    float inkCore = 1.0 - smoothstep(0.14, 0.27, dc);
    float hotRim = exp(-pow((dc - 0.28) / 0.13, 2.0));
    float outerHalo = pow(max(0.0, 1.0 - dc), 2.35);

    vec3 crimson = vec3(1.15, 0.04, 0.14);
    vec3 hotEdge = vec3(2.85, 0.26, 0.34);
    vec3 inkCol = vec3(0.015, 0.001, 0.006);

    vec3 col = crimson * outerHalo * 1.35 + hotEdge * hotRim * 1.45;
    col = mix(col, inkCol, inkCore * 0.96);

    float alpha = clamp((outerHalo * 0.72 + hotRim * 0.92 + inkCore * 0.98) * tipFade * uPower, 0.0, 0.99);
    if (alpha < 0.008) discard;
    gl_FragColor = vec4(col, alpha);
  }`;

const AURA_VERT = /* glsl */ `
  uniform float uNow;
  uniform float uPower;
  varying vec2 vUv;
  varying vec3 vN;
  varying vec3 vV;
  void main() {
    vUv = uv;
    float wave = sin(uv.y * 10.0 - uNow * 14.0 + uv.x * 18.85) * 0.08 * (0.2 + 0.8 * uv.y);
    vec3 p = position + normal * wave * uPower;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vN = normalize(normalMatrix * normal);
    vV = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }`;

const AURA_FRAG = /* glsl */ `
  uniform float uNow;
  uniform float uPower;
  uniform float uLayer;
  varying vec2 vUv;
  varying vec3 vN;
  varying vec3 vV;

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
      p = p * 2.1 + vec2(2.3, -4.1);
      a *= 0.5;
    }
    return s;
  }

  void main() {
    if (uPower < 0.002) discard;
    float h = vUv.y;
    float a = vUv.x * 6.2831853;
    float facing = abs(dot(normalize(vN), normalize(vV)));
    float softSilhouette = smoothstep(0.05, 0.52, facing);

    vec2 fp = vec2(sin(a) * 2.2 + cos(a) * 2.2, h * 4.2 - uNow * (3.6 + uLayer * 1.1));
    float flame = fbm(fp + uLayer * 5.7);
    float wisps = pow(max(0.0, sin(a * (9.0 + uLayer * 3.0) - h * 12.0 + uNow * 9.5 + flame * 5.2)), 4.5);
    float darkStreaks = smoothstep(0.48, 0.74, fbm(fp * 2.0 - vec2(0.0, uNow * 2.4)));

    float foot = smoothstep(0.0, 0.16, h);
    float head = 1.0 - smoothstep(0.32, 0.96, h + (flame - 0.5) * 0.42);
    float tongues = smoothstep(0.32, 0.78, flame + wisps * 0.55);
    float body = foot * head * softSilhouette * tongues;

    vec3 crimson = vec3(1.2, 0.05, 0.14);
    vec3 bright = vec3(2.4, 0.24, 0.28);
    vec3 ink = vec3(0.02, 0.002, 0.008);

    vec3 col = mix(crimson, bright, clamp(wisps * 0.8 + (1.0 - h) * 0.35, 0.0, 1.0));
    col = mix(col, ink, darkStreaks * 0.82);

    float alpha = clamp(body * uPower * (0.64 - uLayer * 0.14), 0.0, 0.80);
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(col, alpha);
  }`;

const CLOUD_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

const CLOUD_FRAG = /* glsl */ `
  uniform float uNow;
  uniform float uPower;
  uniform float uSplit;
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
      p = p * 2.06 + vec2(3.1, -4.7);
      a *= 0.5;
    }
    return s;
  }

  void main() {
    if (uPower < 0.002) discard;
    vec2 q = (vUv - 0.5) * 2.0;
    float r = length(q);
    if (r > 1.0) discard;

    float jag = (n2(vec2(q.x * 5.5 + uNow * 0.35, uLayer * 3.1)) - 0.5) * 0.16;
    float yDist = abs(q.y - jag);
    float splitGap = uSplit * (0.28 + 0.14 * (1.0 - abs(q.x)));
    vec2 cloudQ = vec2(q.x, q.y - sign(q.y - jag) * splitGap * 0.55);

    float a = atan(cloudQ.y, cloudQ.x);
    float cr = length(cloudQ);
    float swirl = a + (1.0 - min(1.0, cr)) * (2.2 + uLayer * 0.6) - uNow * (0.35 + uLayer * 0.15);
    vec2 p = vec2(cos(swirl), sin(swirl)) * (cr * 3.0) + vec2(uNow * 0.08, -uNow * 0.05);
    float cloud = fbm(p + uLayer * 4.7);
    float detail = fbm(p * 2.4 - uNow * 0.35);

    float outerFade = 1.0 - smoothstep(0.42, 0.98, r + (cloud - 0.5) * 0.26);
    float bankMask = smoothstep(splitGap * 0.72, splitGap * 1.25 + 0.06, yDist);
    float splitRim = uSplit * exp(-pow((yDist - splitGap * 0.96) / 0.075, 2.0)) * (1.0 - smoothstep(0.25, 0.95, abs(q.x)));
    float crackLine = uSplit * exp(-pow(yDist / 0.022, 2.0)) * (1.0 - smoothstep(0.1, 0.92, abs(q.x)));
    float veins = pow(max(0.0, 1.0 - abs(detail - 0.50) * 11.0), 3.6);

    vec3 darkStorm = mix(vec3(0.03, 0.008, 0.016), vec3(0.14, 0.025, 0.045), cloud);
    vec3 rimGlow = vec3(2.2, 0.18, 0.24) * (splitRim * 1.55 + veins * (0.45 + 0.95 * uSplit));
    vec3 col = darkStorm + rimGlow;
    col = mix(col, vec3(0.02, 0.002, 0.008), crackLine * 0.85);

    float alpha = clamp((outerFade * bankMask * (0.68 + 0.28 * cloud) + splitRim * 0.85 + crackLine * 0.75) * uPower, 0.0, 0.94);
    if (alpha < 0.008) discard;
    gl_FragColor = vec4(col, alpha);
  }`;

const SHELL_VERT = /* glsl */ `
  uniform float uNow;
  varying vec3 vN;
  varying vec3 vV;
  varying vec3 vLocal;
  void main() {
    float ripple = sin(position.y * 22.0 - uNow * 34.0) * 0.012;
    vec4 mv = modelViewMatrix * vec4(position + normal * ripple, 1.0);
    vN = normalize(normalMatrix * normal);
    vV = normalize(-mv.xyz);
    vLocal = position;
    gl_Position = projectionMatrix * mv;
  }`;

const SHELL_FRAG = /* glsl */ `
  uniform float uNow;
  uniform float uPower;
  varying vec3 vN;
  varying vec3 vV;
  varying vec3 vLocal;
  void main() {
    if (uPower < 0.002) discard;
    float ndv = abs(dot(normalize(vN), normalize(vV)));
    float rim = pow(1.0 - ndv, 4.2);
    float razor = pow(1.0 - ndv, 8.0);
    float band = pow(0.5 + 0.5 * sin(vLocal.y * 28.0 - uNow * 36.0), 10.0) * rim;
    vec3 col = vec3(1.1, 0.05, 0.14) * (rim * 0.85 + band * 0.95) + vec3(2.5, 0.35, 0.35) * razor * 1.4;
    float alpha = clamp((rim * 0.34 + razor * 0.52 + band * 0.22) * uPower, 0.0, 0.68);
    if (alpha < 0.006) discard;
    gl_FragColor = vec4(col, alpha);
  }`;

const GROUND_WAVE_FRAG = /* glsl */ `
  uniform float uNow;
  uniform float uPower;
  varying vec2 vUv;
  void main() {
    if (uPower < 0.002) discard;
    vec2 q = (vUv - 0.5) * 2.0;
    float r = length(q);
    if (r > 1.0) discard;
    float a = atan(q.y, q.x);
    float jag = 0.018 * sin(a * 22.0 - uNow * 14.0) + 0.012 * cos(a * 11.0 + uNow * 9.0);
    float rr = r + jag;
    float outerRed = exp(-pow((rr - 0.93) * 42.0, 2.0));
    float midInk = exp(-pow((rr - 0.885) * 46.0, 2.0));
    float innerRed = exp(-pow((rr - 0.84) * 38.0, 2.0)) * 0.65;
    float alpha = clamp((outerRed * 0.88 + midInk * 0.92 + innerRed * 0.55) * uPower, 0.0, 0.92);
    if (alpha < 0.01) discard;
    vec3 col = vec3(1.6, 0.12, 0.20) * (outerRed + innerRed);
    col = mix(col, vec3(0.02, 0.002, 0.008), midInk * 0.92);
    gl_FragColor = vec4(col, alpha);
  }`;

const EMBER_VERT = /* glsl */ `
  uniform float uNow;
  uniform float uPower;
  uniform float uSpread;
  uniform float uBurst;
  attribute float aSeed;
  attribute float aKind;
  varying float vKind;
  varying float vAlpha;
  void main() {
    float life = fract(aSeed * 7.31 + uNow * (0.48 + 0.55 * aSeed));
    float ang = aSeed * 62.8318 + uNow * (1.1 + 1.4 * aSeed) * (aKind > 0.5 ? 1.0 : -1.0);
    float baseR = (0.6 + pow(aSeed, 0.65) * uSpread) * (1.0 - life * 0.25);
    vec3 p = vec3(cos(ang) * baseR, life * (4.2 + 7.5 * aSeed), sin(ang) * baseR);
    if (uBurst > 0.001) {
      float outR = baseR + uBurst * (12.0 + 38.0 * aSeed);
      p.x = cos(ang) * outR;
      p.z = sin(ang) * outR;
      p.y += uBurst * (3.0 + 14.0 * aSeed);
    }
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float sz = (aKind > 0.5 ? 24.0 : 34.0) * (0.55 + 0.85 * aSeed) * (1.0 - life * 0.55);
    gl_PointSize = clamp(sz / max(1.2, -mv.z), 1.5, 9.0);
    vKind = aKind;
    vAlpha = uPower * smoothstep(0.0, 0.14, life) * (1.0 - smoothstep(0.68, 1.0, life));
  }`;

const EMBER_FRAG = /* glsl */ `
  varying float vKind;
  varying float vAlpha;
  void main() {
    if (vAlpha < 0.01) discard;
    vec2 q = gl_PointCoord * 2.0 - 1.0;
    float r = length(q);
    if (r > 1.0) discard;
    float core = 1.0 - smoothstep(0.18, 0.45, r);
    float halo = pow(max(0.0, 1.0 - r), 2.2);
    vec3 col = vKind > 0.5
      ? mix(vec3(1.5, 0.10, 0.18), vec3(2.8, 0.55, 0.52), core)
      : mix(vec3(1.2, 0.05, 0.12), vec3(0.02, 0.002, 0.008), core * 0.95);
    gl_FragColor = vec4(col, clamp((halo * 0.72 + core * 0.95) * vAlpha, 0.0, 0.96));
  }`;

// ============================================================================
// 2. FRACTAL CROSS-RIBBON UV LIGHTNING BUILDER
// ============================================================================

const _dir = V(), _s1 = V(), _s2 = V(), _up = V(0, 1, 0), _alt = V(1, 0, 0);

function makeFractalBolt(segments, root) {
  const vPerStrip = (segments + 1) * 2;
  const totalV = vPerStrip * 2;
  const positions = new Float32Array(totalV * 3);
  const uvs = new Float32Array(totalV * 2);
  const indices = [];

  for (let strip = 0; strip < 2; strip++) {
    const baseV = strip * vPerStrip;
    for (let i = 0; i <= segments; i++) {
      const v = i / segments;
      const idx = (baseV + i * 2) * 2;
      uvs[idx] = 0; uvs[idx + 1] = v;
      uvs[idx + 2] = 1; uvs[idx + 3] = v;
      if (i < segments) {
        const a = baseV + i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, b, c, b, d, c);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uPower: { value: 0 },
      uNow: { value: 0 },
      uSeed: { value: Math.random() * 100 },
    },
    vertexShader: BOLT_VERT,
    fragmentShader: BOLT_FRAG,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.renderOrder = 12;
  root.add(mesh);

  return {
    segments, mesh, geo, mat, positions,
    pts: Array.from({ length: segments + 1 }, () => V()),
    life: 0, maxLife: 0.35, visible: false, seed: Math.random() * 100,
  };
}

function generateFractalPath(pts, segments, start, end, jitter, archY = 0) {
  pts[0].copy(start);
  pts[segments].copy(end);
  _dir.subVectors(end, start);
  const len = Math.max(0.1, _dir.length());
  _dir.multiplyScalar(1 / len);
  const ref = Math.abs(_dir.y) > 0.92 ? _alt : _up;
  _s1.crossVectors(_dir, ref).normalize();
  _s2.crossVectors(_dir, _s1).normalize();

  let step = segments;
  let amp = jitter;
  while (step > 1) {
    const half = step >> 1;
    for (let i = 0; i < segments; i += step) {
      const a = pts[i];
      const b = pts[i + step];
      const m = pts[i + half];
      m.addVectors(a, b).multiplyScalar(0.5);
      const u = (i + half) / segments;
      const env = Math.sin(u * Math.PI);
      const k1 = (Math.random() - 0.5) * 2.0 * amp * (0.35 + 0.65 * env);
      const k2 = (Math.random() - 0.5) * 2.0 * amp * (0.35 + 0.65 * env);
      m.addScaledVector(_s1, k1).addScaledVector(_s2, k2);
      if (step === segments) m.y += archY;
    }
    step = half;
    amp *= 0.54;
  }
}

function fillBoltMesh(bolt, start, end, jitter, archY, width, maxLife) {
  const segs = bolt.segments;
  const pts = bolt.pts;
  generateFractalPath(pts, segs, start, end, jitter, archY);

  const pos = bolt.positions;
  const vPerStrip = (segs + 1) * 2;
  for (let i = 0; i <= segs; i++) {
    const p = pts[i];
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(segs, i + 1)];
    _dir.subVectors(next, prev);
    const len = _dir.length();
    if (len < 1e-5) _dir.set(0, 1, 0);
    else _dir.multiplyScalar(1 / len);

    const ref = Math.abs(_dir.y) > 0.92 ? _alt : _up;
    _s1.crossVectors(_dir, ref).normalize();
    _s2.crossVectors(_dir, _s1).normalize();

    const u = i / segs;
    const w = width * (1.0 - 0.68 * u * u) * (0.65 + 0.35 * Math.sin(Math.min(1, u * 6) * Math.PI * 0.5));

    const o0 = (i * 2) * 3;
    pos[o0] = p.x - _s1.x * w; pos[o0 + 1] = p.y - _s1.y * w; pos[o0 + 2] = p.z - _s1.z * w;
    pos[o0 + 3] = p.x + _s1.x * w; pos[o0 + 4] = p.y + _s1.y * w; pos[o0 + 5] = p.z + _s1.z * w;

    const o1 = (vPerStrip + i * 2) * 3;
    pos[o1] = p.x - _s2.x * w; pos[o1 + 1] = p.y - _s2.y * w; pos[o1 + 2] = p.z - _s2.z * w;
    pos[o1 + 3] = p.x + _s2.x * w; pos[o1 + 4] = p.y + _s2.y * w; pos[o1 + 5] = p.z + _s2.z * w;
  }

  bolt.geo.attributes.position.needsUpdate = true;
  bolt.life = 0;
  bolt.maxLife = maxLife;
  bolt.visible = true;
  bolt.mesh.visible = true;
  bolt.mat.uniforms.uPower.value = 1;
}

// ============================================================================
// 3. MAIN HAKI MODULE (Dominance Slow-Walk Toggle + Rhythmic Beats + Finale)
// ============================================================================

export function createHaki({ scene, world, fx, fire, ruin, onAreaHit, onOrbHit }) {
  let say = () => {};

  const root = new THREE.Group();
  root.visible = false;
  scene.add(root);

  // --- A. 2-Layer Rising Crimson-Black Haki Flame Aura Pillar ---
  const auraCylGeo = new THREE.CylinderGeometry(1.15, 0.72, 1.0, 32, 10, true);
  auraCylGeo.translate(0, 0.5, 0);
  const auraLayers = [0, 1].map((layer) => {
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { uNow: { value: 0 }, uPower: { value: 0 }, uLayer: { value: layer } },
      vertexShader: AURA_VERT, fragmentShader: AURA_FRAG,
    });
    const mesh = new THREE.Mesh(auraCylGeo, mat);
    mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 9 + layer;
    root.add(mesh);
    return { mesh, mat, layer };
  });

  // --- B. 2-Layer Overhead Storm Clouds that Split on Finale ---
  const cloudGeo = new THREE.PlaneGeometry(190, 190);
  const cloudLayers = [0, 1].map((layer) => {
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { uNow: { value: 0 }, uPower: { value: 0 }, uSplit: { value: 0 }, uLayer: { value: layer } },
      vertexShader: CLOUD_VERT, fragmentShader: CLOUD_FRAG,
    });
    const mesh = new THREE.Mesh(cloudGeo, mat);
    mesh.rotation.x = Math.PI / 2;
    mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 7 + layer;
    root.add(mesh);
    return { mesh, mat, layer };
  });

  // --- C. 2 Sleek Refractive Shock Shells ---
  const shellGeo = new THREE.SphereGeometry(1, 36, 22);
  const shells = [1.0, 0.72].map((mult) => {
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { uNow: { value: 0 }, uPower: { value: 0 } },
      vertexShader: SHELL_VERT, fragmentShader: SHELL_FRAG,
    });
    const mesh = new THREE.Mesh(shellGeo, mat);
    mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 10;
    root.add(mesh);
    return { mesh, mat, mult };
  });

  // --- D. 4 Staggered Razor-Sharp Ground Shockwave Rings ---
  const ringPlane = new THREE.PlaneGeometry(1, 1);
  const groundWaves = [0, 0.11, 0.25, 0.42].map((delay) => {
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { uNow: { value: 0 }, uPower: { value: 0 } },
      vertexShader: CLOUD_VERT, fragmentShader: GROUND_WAVE_FRAG,
    });
    const mesh = new THREE.Mesh(ringPlane, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 8;
    root.add(mesh);
    return { mesh, mat, delay };
  });

  // --- E. 320 GPU Anti-Gravity Conqueror's Embers ---
  const EMBER_COUNT = 320;
  const emberGeo = new THREE.BufferGeometry();
  const emberPos = new Float32Array(EMBER_COUNT * 3);
  const emberSeed = new Float32Array(EMBER_COUNT);
  const emberKind = new Float32Array(EMBER_COUNT);
  for (let i = 0; i < EMBER_COUNT; i++) {
    emberSeed[i] = Math.random();
    emberKind[i] = Math.random() < 0.55 ? 1 : 0;
  }
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
  emberGeo.setAttribute('aSeed', new THREE.BufferAttribute(emberSeed, 1));
  emberGeo.setAttribute('aKind', new THREE.BufferAttribute(emberKind, 1));
  const emberMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uNow: { value: 0 }, uPower: { value: 0 }, uSpread: { value: 6.0 }, uBurst: { value: 0 } },
    vertexShader: EMBER_VERT, fragmentShader: EMBER_FRAG,
  });
  const embers = new THREE.Points(emberGeo, emberMat);
  embers.frustumCulled = false; embers.visible = false; embers.renderOrder = 11;
  root.add(embers);

  // --- F. Right-Click Conqueror's Coating Core Orb & 8 Directional Shock Rings ---
  const clashOrbCore = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.32, 2),
    new THREE.MeshBasicMaterial({ color: 0x050103, transparent: true, opacity: 0, depthWrite: false })
  );
  clashOrbCore.renderOrder = 13; clashOrbCore.frustumCulled = false; clashOrbCore.visible = false;
  root.add(clashOrbCore);

  const clashOrbAura = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.56, 2),
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { uNow: { value: 0 }, uPower: { value: 0 } },
      vertexShader: SHELL_VERT, fragmentShader: SHELL_FRAG,
    })
  );
  clashOrbAura.renderOrder = 12; clashOrbAura.frustumCulled = false; clashOrbAura.visible = false;
  root.add(clashOrbAura);

  const clashRings = Array.from({ length: 8 }, () => {
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { uNow: { value: 0 }, uPower: { value: 0 } },
      vertexShader: CLOUD_VERT, fragmentShader: GROUND_WAVE_FRAG,
    });
    const mesh = new THREE.Mesh(ringPlane, mat);
    mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 11;
    root.add(mesh);
    return { mesh, mat };
  });

  // --- G. Fractal UV Black-Red Lightning Pools ---
  const mainBolts = Array.from({ length: 34 }, () => makeFractalBolt(16, root));
  const forkBolts = Array.from({ length: 28 }, () => makeFractalBolt(8, root));
  const allBolts = [...mainBolts, ...forkBolts];
  let mainCursor = 0;
  let forkCursor = 0;

  // --- Subtle Anime Title Overlay ---
  let words = null;
  const showWords = (txt, sub) => {
    if (typeof document === 'undefined' || !document.body) return;
    if (!words) {
      words = document.createElement('div');
      Object.assign(words.style, {
        position: 'fixed', left: '0', right: '0', top: '26%', textAlign: 'center',
        pointerEvents: 'none', zIndex: 42,
        fontFamily: '"STKaiti","KaiTi","Songti SC","Noto Serif SC",serif',
        color: '#fff5f7',
        textShadow: '0 0 4px #000, 0 0 14px rgba(255,14,34,0.95), 0 0 34px rgba(150,0,20,0.85)',
        transition: 'opacity 0.3s ease-out, transform 0.42s cubic-bezier(.18,.88,.2,1)',
        opacity: '0', transform: 'scale(0.88)',
      });
      document.body.appendChild(words);
    }
    words.innerHTML = `<div style="font-size:clamp(34px,5.2vw,62px);letter-spacing:0.38em;font-weight:700">${txt}</div>`
      + (sub ? `<div style="font-size:clamp(13px,1.7vw,22px);letter-spacing:0.6em;margin-top:8px;color:#ffb4be">${sub}</div>` : '');
    words.style.opacity = '1';
    words.style.transform = 'scale(1)';
  };
  const hideWords = () => {
    if (!words) return;
    words.style.opacity = '0';
    words.style.transform = 'scale(1.06)';
  };

  // --- Runtime State ---
  const st = {
    active: false,
    mode: 'none',   // none | walk | finale | clash
    phase: 'idle',  // idle | walk | vacuum | finale | clashCharge | clashFire
    t: 0,
    phaseT: 0,
    beatT: 0,       // time since last rhythmic pulse beat during walk
    beatCount: 0,
    beatOrigin: V(),
    charge: 0,
    scale: 1,
    locked: false,
    dark: 0,
    shake: 0,
    white: 0,
    ink: 0,
    heat: 0,
    fov: 0,
    audioTick: 0,
    sparkTick: 0,
    waveStage: 0,
    clashStage: 0,
    clashBoomDone: false,
    origin: V(),
    fwd: V(0, 0, -1),
    right: V(1, 0, 0),
    clashAim: V(0, 0, -1),
    clashStart: V(),
    clashEnd: V(),
    view: { k: 0, eye: V(), target: V() },
    light: { x: 0, y: 0, z: 0, power: 0, radius: 26, colour: [1.4, 0.12, 0.18] },
    shockPost: { at: V(), r: 1, p: 0 },
    pressureLens: { on: false, centre: V(), radius: 1, power: 0 },
    screenFx: { on: false, power: 0, burst: 0, time: 0, impact: 0, centre: V(), radius: 1 },
  };

  const tmp = V(), tmp2 = V(), tmp3 = V(), forkEnd = V(), _q = new THREE.Quaternion(), _zAxis = V(0, 0, 1);
  const groundAt = (x, z) => Math.max(world.ground(x, z), world.water ?? -1e9);

  function hideVisuals() {
    root.visible = false;
    for (const a of auraLayers) a.mesh.visible = false;
    for (const c of cloudLayers) c.mesh.visible = false;
    for (const s of shells) s.mesh.visible = false;
    for (const g of groundWaves) g.mesh.visible = false;
    embers.visible = false;
    clashOrbCore.visible = false;
    clashOrbAura.visible = false;
    for (const r of clashRings) r.mesh.visible = false;
    for (const b of allBolts) { b.visible = false; b.mesh.visible = false; }
    hideWords();
  }

  function spawnForkedBolt(start, end, jitter, archY, width, maxLife, forks = 1) {
    const main = mainBolts[mainCursor++ % mainBolts.length];
    fillBoltMesh(main, start, end, jitter, archY, width, maxLife);
    const span = start.distanceTo(end);
    for (let f = 0; f < forks; f++) {
      const idx = 5 + ((Math.random() * 6) | 0);
      const mid = main.pts[idx];
      const ang = Math.random() * TAU;
      const forkLen = span * (0.24 + 0.26 * Math.random());
      forkEnd.set(
        mid.x + Math.cos(ang) * forkLen,
        mid.y + (Math.random() - 0.35) * forkLen * 0.75,
        mid.z + Math.sin(ang) * forkLen
      );
      const fk = forkBolts[forkCursor++ % forkBolts.length];
      fillBoltMesh(fk, mid, forkEnd, jitter * 0.45, 0, width * 0.56, maxLife * 0.78);
    }
  }

  function emitAuraArcs(origin, count, spread, maxH, width) {
    const fwdAng = Math.atan2(st.fwd.z, st.fwd.x);
    for (let i = 0; i < count; i++) {
      const a0 = Math.random() * TAU;
      const r0 = 0.32 + Math.random() * 0.65;
      tmp.set(origin.x + Math.cos(a0) * r0, origin.y + 0.5 + Math.random() * 1.6, origin.z + Math.sin(a0) * r0);
      const a1 = Math.random() < 0.6 ? fwdAng + (Math.random() - 0.5) * 1.9 : a0 + (Math.random() - 0.5) * 2.4;
      const r1 = spread * (0.55 + 0.75 * Math.random());
      const up = Math.random() < 0.48;
      const tx = origin.x + Math.cos(a1) * r1;
      const tz = origin.z + Math.sin(a1) * r1;
      const aerial = origin.y > groundAt(origin.x, origin.z) + 2.2;
      const ty = up ? origin.y + 1.4 + Math.random() * maxH : (aerial ? origin.y + (Math.random() - 0.5) * 4.5 : groundAt(tx, tz) + 0.1 + Math.random() * 1.6);
      tmp2.set(tx, ty, tz);
      spawnForkedBolt(tmp, tmp2, 0.55 + 0.45 * Math.random(), up ? 0.6 : 1.0, width, 0.24 + 0.18 * Math.random(), 1);
    }
  }

  function emitBeatBolts(origin, radius) {
    const fwdAng = Math.atan2(st.fwd.z, st.fwd.x);
    for (let i = 0; i < 14; i++) {
      const isFront = i < 9;
      const a = isFront
        ? fwdAng + (i / 9 - 0.5) * 2.0 + (Math.random() - 0.5) * 0.22
        : (i / 14) * TAU + (Math.random() - 0.5) * 0.3;
      tmp.set(origin.x + Math.cos(a) * 0.75, origin.y + 0.9 + Math.random() * 1.1, origin.z + Math.sin(a) * 0.75);
      const reach = radius * (0.35 + 0.55 * Math.random());
      const tx = origin.x + Math.cos(a) * reach;
      const tz = origin.z + Math.sin(a) * reach;
      const high = Math.random() < 0.45;
      const aerial = origin.y > groundAt(origin.x, origin.z) + 2.2;
      const ty = high ? origin.y + 2.5 + Math.random() * 10.5 : (aerial ? origin.y + (Math.random() - 0.5) * 6.0 : groundAt(tx, tz) + 0.2 + Math.random() * 2.2);
      tmp2.set(tx, ty, tz);
      spawnForkedBolt(tmp, tmp2, 1.4 + 0.7 * Math.random(), high ? 1.8 : 1.4, 0.13 + 0.07 * Math.random(), 0.36 + 0.24 * Math.random(), 1);
    }
  }

  function emitFinaleBolts(origin, radius) {
    const fwdAng = Math.atan2(st.fwd.z, st.fwd.x);
    for (let i = 0; i < 28; i++) {
      const isSky = i < 9;
      const isFront = !isSky && i < 20;
      const a = isFront
        ? fwdAng + ((i - 9) / 11 - 0.5) * 1.9 + (Math.random() - 0.5) * 0.22
        : (i / 28) * TAU + (Math.random() - 0.5) * 0.3;
      tmp.set(origin.x + Math.cos(a) * 0.8, origin.y + 1.0 + Math.random() * 1.2, origin.z + Math.sin(a) * 0.8);
      if (isSky) {
        const sa = fwdAng + (Math.random() - 0.5) * 2.2;
        const sr = 6 + Math.random() * 24;
        tmp2.set(origin.x + Math.cos(sa) * sr, origin.y + 44 + Math.random() * 8, origin.z + Math.sin(sa) * sr);
        spawnForkedBolt(tmp, tmp2, 3.8 + Math.random() * 2.2, 0, 0.26 + Math.random() * 0.12, 0.62 + Math.random() * 0.35, 2);
      } else {
        const reach = radius * (isFront ? (0.34 + 0.5 * Math.random()) : (0.45 + 0.52 * Math.random()));
        const tx = origin.x + Math.cos(a) * reach;
        const tz = origin.z + Math.sin(a) * reach;
        const high = isFront ? Math.random() < 0.52 : Math.random() < 0.35;
        const aerial = origin.y > groundAt(origin.x, origin.z) + 2.2;
        const ty = high ? origin.y + 3.0 + Math.random() * 12.0 : (aerial ? origin.y + (Math.random() - 0.5) * 8.0 : groundAt(tx, tz) + 0.25 + Math.random() * 2.4);
        tmp2.set(tx, ty, tz);
        spawnForkedBolt(tmp, tmp2, 2.2 * (0.65 + 0.55 * Math.random()), high ? 2.2 : 1.6, 0.16 + 0.10 * Math.random(), 0.48 + 0.36 * Math.random(), 1);
      }
    }
  }

  function emitClashBolts(start, dir, length, charge) {
    const right = tmp3.set(-dir.z, 0, dir.x);
    if (right.lengthSq() < 1e-4) right.set(1, 0, 0);
    else right.normalize();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU + Math.random() * 0.5;
      const r0 = 0.2 + Math.random() * 0.38;
      tmp.copy(start).addScaledVector(right, Math.cos(a) * r0);
      tmp.y += Math.sin(a) * r0;
      const far = length * (0.42 + 0.58 * Math.random());
      const spread = (0.9 + far * 0.075) * (0.65 + 0.5 * charge);
      tmp2.copy(start).addScaledVector(dir, far).addScaledVector(right, Math.cos(a) * spread);
      tmp2.y += Math.sin(a) * spread * 0.7;
      spawnForkedBolt(tmp, tmp2, 1.15 + far * 0.038, 0.25, 0.14 + 0.10 * charge, 0.28 + 0.22 * Math.random(), 1);
    }
  }

  function updateBolts(dt) {
    for (let i = 0; i < allBolts.length; i++) {
      const b = allBolts[i];
      if (!b.visible) continue;
      b.life += dt;
      if (b.life >= b.maxLife) { b.visible = false; b.mesh.visible = false; continue; }
      const u = b.life / b.maxLife;
      const flicker = 0.78 + 0.22 * Math.sin(st.t * 88 + b.seed);
      const fade = (1 - smooth(0.38, 1.0, u)) * flicker;
      b.mat.uniforms.uNow.value = st.t;
      b.mat.uniforms.uPower.value = clamp01(fade);
    }
  }

  function spawnCrackleSparks(centre, radius, count, speed, upward = 2.6) {
    if (!fx?.spawn) return;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * TAU;
      const rr = radius * Math.sqrt(Math.random());
      const x = centre.x + Math.cos(a) * rr;
      const z = centre.z + Math.sin(a) * rr;
      const aerial = centre.y > groundAt(centre.x, centre.z) + 2.2;
      const y = (aerial ? centre.y + (Math.random() - 0.4) * 3.5 : groundAt(x, z)) + 0.2 + Math.random() * 1.5;
      const red = Math.random() < 0.72;
      fx.spawn({
        quick: true, kind: 1, x, y, z,
        vx: Math.cos(a) * speed * (0.4 + 0.8 * Math.random()),
        vy: upward * (0.35 + Math.random()),
        vz: Math.sin(a) * speed * (0.4 + 0.8 * Math.random()),
        life: 0.34 + 0.34 * Math.random(),
        size: red ? [0.06, 0.012] : [0.075, 0.018],
        colour: red ? [1.0, 0.08, 0.16] : [0.04, 0.006, 0.014],
        alpha: 0.94, drag: 1.5,
      });
    }
  }

  function blastRing(origin, radius, power, isHeavy) {
    try { ruin?.blast?.(V(origin.x, origin.y + 1.4, origin.z), radius, power); } catch {}
    try {
      ruin?.heave?.(origin.x, origin.z, Math.min(radius * 0.72, 34), {
        sods: isHeavy ? 18 : 8,
        clods: isHeavy ? 44 : 18,
        power: isHeavy ? 1.7 : 1.05,
        up: isHeavy ? 1.55 : 0.95,
      });
    } catch {}
    try { onAreaHit?.(origin, radius * 1.05, power * 0.55, st.fwd, 'haki'); } catch {}
    try { onOrbHit?.(origin, radius * 0.8, power * 0.65); } catch {}
    try { world.mark?.(origin.x, origin.z, radius * 0.36, 0, isHeavy ? 0.35 : 0.12); } catch {}
  }

  // Trigger one rhythmic Dominance Walk pulse beat around the walking Conqueror!
  function triggerWalkBeat(feet, isOpening = false) {
    st.beatT = 0;
    st.beatCount++;
    st.beatOrigin.copy(feet);
    st.beatOrigin.y = Math.max(feet.y, groundAt(feet.x, feet.z));
    st.shake = Math.max(st.shake, isOpening ? 0.85 : 0.62);
    st.fov = isOpening ? 5.2 : 3.6;
    st.white = isOpening ? 0.16 : 0.08;
    emitBeatBolts(st.beatOrigin, 26);
    spawnCrackleSparks(st.beatOrigin, 9, 26, 12, 3.2);
    // Shanks-on-Whitebeard's-ship progressive cracking of surrounding structures with every beat!
    blastRing(st.beatOrigin, 18, 2.25, false);
    if (!isOpening) {
      say('hakiBeat', { beat: st.beatCount, x: st.beatOrigin.x, y: st.beatOrigin.y + 1.5, z: st.beatOrigin.z });
    }
  }

  function resetFields() {
    st.active = false;
    st.mode = 'none';
    st.phase = 'idle';
    st.t = 0;
    st.phaseT = 0;
    st.beatT = 0;
    st.beatCount = 0;
    st.charge = 0;
    st.scale = 1;
    st.locked = false;
    st.dark = 0;
    st.shake = 0;
    st.white = 0;
    st.ink = 0;
    st.heat = 0;
    st.fov = 0;
    st.waveStage = 0;
    st.clashStage = 0;
    st.clashBoomDone = false;
    st.view.k = 0;
    st.light.power = 0;
    st.shockPost.p = 0;
    st.pressureLens.on = false;
    st.pressureLens.power = 0;
    st.screenFx.on = false;
    st.screenFx.power = 0;
    st.screenFx.burst = 0;
    st.screenFx.impact = 0;
    hideVisuals();
  }

  const api = {
    set say(fn) { say = typeof fn === 'function' ? fn : () => {}; },
    get active() { return st.active; },
    get walking() { return st.phase === 'walk'; },
    get phase() { return st.phase; },
    get mode() { return st.mode; },
    get blocking() { return st.phase === 'vacuum'; },
    get locked() { return st.locked; },
    get charge() { return st.phase === 'walk' ? 1 - clamp01(st.beatT / HAKI_TIME.BEAT_INTERVAL) : st.charge; },
    get canAutoClash() { return st.phase === 'clashCharge' && st.phaseT >= HAKI_TIME.CLASH_AUTO; },
    get dark() { return st.dark; },
    get shake() { return st.shake; },
    get white() { return st.white; },
    get ink() { return st.ink; },
    get heat() { return st.heat; },
    get fov() { return st.fov; },
    get view() { return st.view; },
    get light() { return st.light; },
    get shockPost() { return st.shockPost; },
    get pressureLens() { return st.pressureLens; },
    get screenFx() { return st.screenFx; },
    get gesture() {
      if (st.phase === 'walk') return 'hakiWalk';
      if (st.phase === 'clashCharge') return 'hakiGather';
      if (st.phase === 'vacuum' || (st.phase === 'finale' && st.phaseT < 1.05)) return 'hakiBurst';
      if (st.phase === 'clashFire' && st.phaseT < 0.65) return 'hakiStrike';
      return 'hakiIdle';
    },
    get debug() {
      return {
        active: st.active,
        walking: st.phase === 'walk',
        mode: st.mode,
        phase: st.phase,
        t: +st.t.toFixed(2),
        phaseT: +st.phaseT.toFixed(2),
        beatCount: st.beatCount,
        dark: +st.dark.toFixed(2),
        impact: st.screenFx.impact,
        boltsLive: allBolts.reduce((n, b) => n + (b.visible ? 1 : 0), 0),
        skyRift: cloudLayers[0].mesh.visible && cloudLayers[0].mat.uniforms.uSplit.value > 0.05,
      };
    },
    warm() {
      root.visible = true;
      for (const a of auraLayers) a.mesh.visible = true;
      for (const c of cloudLayers) c.mesh.visible = true;
      for (const s of shells) s.mesh.visible = true;
      embers.visible = true;
    },
    cool() {
      if (!st.active) hideVisuals();
    },

    // Toggle Left-Click:
    // - When idle: starts rhythmic Dominance Slow-Walk!
    // - When walking: ends walk and unleashes the cataclysmic Finale Sky-Split release!
    toggle(feet, camera) {
      if (st.phase === 'idle') {
        camera.getWorldDirection(st.fwd);
        st.fwd.y = 0;
        if (st.fwd.lengthSq() < 1e-4) st.fwd.set(0, 0, -1);
        else st.fwd.normalize();
        st.right.set(-st.fwd.z, 0, st.fwd.x);
        st.origin.copy(feet);
        st.origin.y = Math.max(feet.y, groundAt(feet.x, feet.z));
        st.active = true;
        st.mode = 'walk';
        st.phase = 'walk';
        st.t = 0;
        st.phaseT = 0;
        st.beatT = 0;
        st.beatCount = 0;
        st.sparkTick = 0;
        root.visible = true;
        for (const a of auraLayers) a.mesh.visible = true;
        for (const c of cloudLayers) { c.mesh.visible = true; c.mat.uniforms.uSplit.value = 0; }
        for (const s of shells) s.mesh.visible = true;
        embers.visible = true;
        say('hakiWalkStart', { x: st.origin.x, y: st.origin.y + 1.4, z: st.origin.z });
        triggerWalkBeat(feet, true);
        showWords('霸王色霸气', '威 压 行 进 · 再 按 终 结 释 放');
        return 'walk';
      }
      if (st.phase === 'walk') {
        camera.getWorldDirection(st.fwd);
        st.fwd.y = 0;
        if (st.fwd.lengthSq() < 1e-4) st.fwd.set(0, 0, -1);
        else st.fwd.normalize();
        st.right.set(-st.fwd.z, 0, st.fwd.x);
        st.origin.copy(feet);
        st.origin.y = Math.max(feet.y, groundAt(feet.x, feet.z));
        st.mode = 'finale';
        st.phase = 'vacuum';
        st.phaseT = 0;
        st.waveStage = 0;
        st.scale = 1.08;
        hideWords();
        say('hakiFinale', { x: st.origin.x, y: st.origin.y + 2, z: st.origin.z });
        return 'finale';
      }
      return null;
    },

    beginClash(feet, camera, dir) {
      if (st.active && st.phase !== 'walk') return false;
      if (st.phase === 'walk') {
        // Cancel walk cleanly if user triggers right-click Conqueror's Coating blast
        say('hakiCancel', {});
        hideVisuals();
      }
      st.origin.copy(feet);
      st.origin.y = Math.max(feet.y, groundAt(feet.x, feet.z));
      st.clashAim.copy(dir).normalize();
      st.fwd.set(dir.x, 0, dir.z);
      if (st.fwd.lengthSq() < 1e-4) st.fwd.set(0, 0, -1);
      else st.fwd.normalize();
      st.right.set(-st.fwd.z, 0, st.fwd.x);
      st.active = true;
      st.mode = 'clash';
      st.phase = 'clashCharge';
      st.t = 0;
      st.phaseT = 0;
      st.charge = 0;
      st.clashStage = 0;
      st.clashBoomDone = false;
      st.audioTick = 0;
      st.sparkTick = 0;
      root.visible = true;
      clashOrbCore.visible = true;
      clashOrbAura.visible = true;
      embers.visible = true;
      say('hakiClashCharge', { x: st.origin.x, y: st.origin.y + 1.5, z: st.origin.z });
      return true;
    },

    releaseClash(feet, camera, dir, handPos) {
      if (st.phase !== 'clashCharge') return false;
      st.origin.copy(feet);
      st.origin.y = Math.max(feet.y, groundAt(feet.x, feet.z));
      st.clashAim.copy(dir).normalize();
      st.fwd.set(dir.x, 0, dir.z);
      if (st.fwd.lengthSq() < 1e-4) st.fwd.set(0, 0, -1);
      else st.fwd.normalize();
      st.right.set(-st.fwd.z, 0, st.fwd.x);
      if (handPos) st.clashStart.copy(handPos);
      else st.clashStart.copy(camera.position).addScaledVector(st.clashAim, 1.8);
      const reach = 44 + 24 * st.charge;
      st.clashEnd.copy(st.clashStart).addScaledVector(st.clashAim, reach);
      st.phase = 'clashFire';
      st.phaseT = 0;
      st.clashStage = 0;
      st.clashBoomDone = false;
      say('hakiClashFire', { x: st.clashStart.x, y: st.clashStart.y, z: st.clashStart.z, charge: st.charge });
      emitClashBolts(st.clashStart, st.clashAim, reach, st.charge);
      for (const r of clashRings) r.mesh.visible = true;
      return true;
    },

    cancel() {
      if (!st.active) return;
      say('hakiCancel', {});
      resetFields();
    },

    update(dt, feet, camera, dir, handPos) {
      if (!st.active) return { phase: 'idle', charge: 0, origin: st.origin, scale: 1 };
      st.t += dt;
      st.phaseT += dt;
      st.ink = 0;
      st.white *= Math.exp(-dt * 14);
      st.shake *= Math.exp(-dt * 4.5);
      st.heat *= Math.exp(-dt * 3.5);
      st.shockPost.p *= Math.exp(-dt * 4.0);
      st.light.power *= Math.exp(-dt * 3.2);
      st.view.k = 0;
      st.screenFx.on = false;
      st.screenFx.impact = 0;
      st.screenFx.time = st.t;

      updateBolts(dt);

      // ---- Phase: Walk (持续有节奏霸王漫步释放) ----
      if (st.phase === 'walk') {
        camera.getWorldDirection(st.fwd);
        st.fwd.y = 0;
        if (st.fwd.lengthSq() < 1e-4) st.fwd.set(0, 0, -1);
        else st.fwd.normalize();
        st.right.set(-st.fwd.z, 0, st.fwd.x);

        st.origin.copy(feet);
        st.origin.y = Math.max(feet.y, groundAt(feet.x, feet.z));
        st.beatT += dt;

        // Fade opening title smoothly after 1.6s so it doesn't clutter the walk
        if (st.phaseT >= 1.65) hideWords();

        // Fire rhythmic Conqueror's Haki pulse beat every 1.10s!
        if (st.beatT >= HAKI_TIME.BEAT_INTERVAL) {
          triggerWalkBeat(feet, false);
        }

        const bu = clamp01(st.beatT / HAKI_TIME.BEAT_VISUAL);
        const beatPulse = Math.exp(-st.beatT * 4.2); // sharp swell right on each beat!
        st.dark = 0.44 + 0.22 * beatPulse;
        st.fov = 3.8 * Math.exp(-st.beatT * 4.8) - 1.5;

        // Swirling Crimson-Black Aura Pillar follows the walking Conqueror and flares on each beat!
        for (const a of auraLayers) {
          a.mesh.visible = true;
          a.mesh.position.set(st.origin.x, st.origin.y, st.origin.z);
          const rad = (1.35 + 1.25 * beatPulse) * (1 + a.layer * 0.42);
          const h = (5.0 + 3.8 * beatPulse) * (1 + a.layer * 0.22);
          a.mesh.scale.set(rad, h, rad);
          a.mat.uniforms.uNow.value = st.t;
          a.mat.uniforms.uPower.value = 0.55 + 0.42 * beatPulse;
        }

        // Brooding crimson storm clouds slowly swirling overhead
        const cPow = smooth(0, 1.2, st.phaseT) * (0.72 + 0.18 * beatPulse);
        for (const c of cloudLayers) {
          c.mesh.visible = cPow > 0.01;
          c.mesh.position.set(st.origin.x, st.origin.y + 42 + c.layer * 5.5, st.origin.z);
          c.mesh.rotation.z = st.t * 0.08 + c.layer * 0.25;
          c.mat.uniforms.uNow.value = st.t;
          c.mat.uniforms.uPower.value = cPow;
          c.mat.uniforms.uSplit.value = 0;
        }

        // Expanding sleek refractive shock shell on every beat!
        const shellR = 2.0 + 28.0 * (1 - Math.pow(1 - bu, 2.4));
        const shellFade = (1 - smooth(0.30, 1.0, bu)) * (0.4 + 0.6 * Math.sin(Math.min(1, bu * 6) * Math.PI * 0.5));
        for (const s of shells) {
          s.mesh.visible = shellFade > 0.01;
          s.mesh.position.set(st.beatOrigin.x, st.beatOrigin.y + 1.1, st.beatOrigin.z);
          s.mesh.scale.setScalar(shellR * s.mult);
          s.mat.uniforms.uNow.value = st.t;
          s.mat.uniforms.uPower.value = shellFade * 0.72;
        }

        // 2 Staggered black-red ground shock rings radiating outward on every beat!
        for (let i = 0; i < groundWaves.length; i++) {
          const g = groundWaves[i];
          if (i >= 2) { g.mesh.visible = false; continue; }
          const gt = st.beatT - i * 0.14;
          if (gt <= 0) { g.mesh.visible = false; continue; }
          const gu = clamp01(gt / 0.82);
          g.mesh.visible = gu < 1;
          g.mesh.position.set(st.beatOrigin.x, st.beatOrigin.y + 0.14 + i * 0.06, st.beatOrigin.z);
          const gr = 3.2 + 34.0 * Math.pow(gu, 0.74);
          g.mesh.scale.set(gr, gr, 1);
          g.mat.uniforms.uNow.value = st.t;
          g.mat.uniforms.uPower.value = (1 - gu) * (1 - gu) * 0.86;
        }

        // Anti-gravity rising black-red embers following feet
        embers.visible = true;
        embers.position.set(st.origin.x, st.origin.y + 0.1, st.origin.z);
        emberMat.uniforms.uNow.value = st.t;
        emberMat.uniforms.uPower.value = 0.78 + 0.22 * beatPulse;
        emberMat.uniforms.uSpread.value = 7.5 + 3.5 * beatPulse;
        emberMat.uniforms.uBurst.value = 0.22 * beatPulse;

        // Rhythmic screen-space air-pressure shock ripple + subtle vignette + speedlines on each beat
        st.screenFx.on = true;
        st.screenFx.power = 0.36 + 0.44 * (1 - smooth(0.15, 0.85, bu));
        st.screenFx.burst = bu;
        st.screenFx.impact = 0;
        st.screenFx.centre.set(st.origin.x, st.origin.y + 1.5, st.origin.z);
        st.screenFx.radius = shellR * 0.6;

        st.shockPost.at.set(st.beatOrigin.x, st.beatOrigin.y + 1.8, st.beatOrigin.z);
        st.shockPost.r = shellR * 0.65;
        st.shockPost.p = 0.58 * (1 - smooth(0.12, 0.78, bu));

        st.light.x = st.origin.x; st.light.y = st.origin.y + 2.8; st.light.z = st.origin.z;
        st.light.radius = 22;
        st.light.power = 0.42 + 0.45 * beatPulse;

        // Ongoing crackling black-red arcs off the walking Conqueror between beats
        st.sparkTick += dt;
        if (st.sparkTick >= 0.085) {
          st.sparkTick = 0;
          emitAuraArcs(st.origin, 2, 5.2, 5.8, 0.10 + 0.04 * beatPulse);
        }

        return { phase: 'walk', charge: 1 - clamp01(st.beatT / HAKI_TIME.BEAT_INTERVAL), origin: st.beatOrigin, scale: 1, beatPulse };
      }

      // ---- Phase: Vacuum Pause (终结解放前真空静默) ----
      if (st.phase === 'vacuum') {
        st.dark = 0.90;
        st.fov = -13.5;
        st.screenFx.on = true;
        st.screenFx.power = 0.96;
        st.screenFx.burst = 0;
        st.screenFx.impact = 0;
        st.screenFx.centre.set(st.origin.x, st.origin.y + 1.5, st.origin.z);
        st.screenFx.radius = 1.6;
        if (st.phaseT >= HAKI_TIME.FINALE_VACUUM) {
          st.phase = 'finale';
          st.phaseT = 0;
          st.waveStage = 0;
          st.white = 0.48;
          st.shake = 2.6;
          for (const s of shells) s.mesh.visible = true;
          for (const g of groundWaves) g.mesh.visible = true;
          for (const c of cloudLayers) c.mesh.visible = true;
          showWords('霸王色霸气', '终 结 解 放 · 黑 红 裂 天');
          emitFinaleBolts(st.origin, 58 * st.scale);
          spawnCrackleSparks(st.origin, 15, 72, 24, 6.8);
          blastRing(st.origin, 22 * st.scale, 4.8, true);
        }
        return { phase: st.phase, charge: 1, origin: st.origin, scale: st.scale };
      }

      // ---- Phase: Finale (再按结束 · 霸王色终结大解放裂天!) ----
      if (st.phase === 'finale') {
        const dur = HAKI_TIME.FINALE_DUR;
        const u = clamp01(st.phaseT / dur);
        const maxR = 58 * st.scale;

        let impactFrame = 0;
        if (st.phaseT < 0.036) impactFrame = 1;
        else if (st.phaseT < 0.072) impactFrame = 2;
        else if (st.phaseT < 0.105) impactFrame = 3;

        if (st.phaseT >= 1.55) hideWords();

        st.fov = 15.0 * Math.exp(-st.phaseT * 2.1);
        st.dark = 0.80 * (1 - smoother(0.32, 1.0, u));
        st.shake = Math.max(st.shake, 2.0 * Math.exp(-st.phaseT * 2.4));

        const auraFade = 1 - smooth(0.18, 0.85, u);
        for (const a of auraLayers) {
          a.mesh.visible = auraFade > 0.01;
          a.mesh.position.set(st.origin.x, st.origin.y, st.origin.z);
          const rad = (2.6 + 3.4 * smooth(0, 0.25, u)) * (1 + a.layer * 0.45);
          const h = 17.0 * (1 + a.layer * 0.22);
          a.mesh.scale.set(rad, h, rad);
          a.mat.uniforms.uNow.value = st.t;
          a.mat.uniforms.uPower.value = auraFade;
        }

        const shellU = clamp01(st.phaseT / 1.35);
        const shellR = 2.0 + maxR * (1 - Math.pow(1 - shellU, 2.8));
        const shellFade = (1 - smooth(0.35, 1.0, shellU)) * (0.4 + 0.6 * Math.sin(Math.min(1, shellU * 6) * Math.PI * 0.5));
        for (const s of shells) {
          s.mesh.visible = shellFade > 0.01;
          s.mesh.position.set(st.origin.x, st.origin.y + 1.1, st.origin.z);
          s.mesh.scale.setScalar(shellR * s.mult);
          s.mat.uniforms.uNow.value = st.t;
          s.mat.uniforms.uPower.value = shellFade * 0.92;
        }

        for (const g of groundWaves) {
          const gt = st.phaseT - g.delay;
          if (gt <= 0) { g.mesh.visible = false; continue; }
          const gu = clamp01(gt / 1.55);
          g.mesh.visible = gu < 1;
          g.mesh.position.set(st.origin.x, st.origin.y + 0.14 + g.delay * 0.35, st.origin.z);
          const gr = 3.5 + maxR * 1.45 * Math.pow(gu, 0.74);
          g.mesh.scale.set(gr, gr, 1);
          g.mat.uniforms.uNow.value = st.t;
          g.mat.uniforms.uPower.value = (1 - gu) * (1 - gu) * 0.96;
        }

        const cFade = 1 - smooth(1.65, dur, st.phaseT);
        const splitAmt = smoother(0.0, 0.55, st.phaseT);
        for (const c of cloudLayers) {
          c.mesh.visible = cFade > 0.01;
          c.mesh.position.set(st.origin.x, st.origin.y + 42 + c.layer * 5.5, st.origin.z);
          c.mesh.rotation.z = Math.atan2(st.fwd.x, st.fwd.z) + c.layer * 0.18;
          c.mat.uniforms.uNow.value = st.t;
          c.mat.uniforms.uPower.value = cFade * 0.96;
          c.mat.uniforms.uSplit.value = splitAmt;
        }

        embers.visible = u < 0.92;
        embers.position.set(st.origin.x, st.origin.y + 0.1, st.origin.z);
        emberMat.uniforms.uNow.value = st.t;
        emberMat.uniforms.uPower.value = (1 - smooth(0.45, 0.95, u)) * 0.96;
        emberMat.uniforms.uSpread.value = 10.0;
        emberMat.uniforms.uBurst.value = smooth(0, 0.65, u);

        st.screenFx.on = u < 0.85;
        st.screenFx.power = 1.0 * (1 - smooth(0.18, 0.85, u));
        st.screenFx.burst = clamp01(st.phaseT / 1.15);
        st.screenFx.impact = impactFrame;
        st.screenFx.centre.set(st.origin.x, st.origin.y + 1.8, st.origin.z);
        st.screenFx.radius = shellR * 0.7;

        st.shockPost.at.set(st.origin.x, st.origin.y + 2.0, st.origin.z);
        st.shockPost.r = shellR * 0.75;
        st.shockPost.p = 1.1 * (1 - smooth(0.15, 0.82, shellU));

        st.light.x = st.origin.x; st.light.y = st.origin.y + 4.5; st.light.z = st.origin.z;
        st.light.radius = maxR * 0.75;
        st.light.power = 0.92 * (1 - smooth(0.08, 0.85, u));

        const waveMarks = [
          [0.14, 30, 4.8],
          [0.32, 40, 4.9],
          [0.54, 50, 4.6],
          [0.80, 58, 4.4],
        ];
        while (st.waveStage < waveMarks.length && st.phaseT >= waveMarks[st.waveStage][0]) {
          const [, wr, wp] = waveMarks[st.waveStage];
          blastRing(st.origin, wr * st.scale, wp, true);
          say('hakiWave', { index: st.waveStage, x: st.origin.x, y: st.origin.y + 2, z: st.origin.z });
          const fwdAng = Math.atan2(st.fwd.z, st.fwd.x);
          for (let k = 0; k < 5; k++) {
            const a = fwdAng + (Math.random() - 0.5) * 2.4;
            const r0 = wr * 0.38;
            const r1 = wr * (0.85 + 0.25 * Math.random());
            tmp.set(st.origin.x + Math.cos(a) * r0, st.origin.y + 1.4 + Math.random() * 4, st.origin.z + Math.sin(a) * r0);
            const tx = st.origin.x + Math.cos(a + (Math.random() - 0.5) * 0.35) * r1;
            const tz = st.origin.z + Math.sin(a + (Math.random() - 0.5) * 0.35) * r1;
            const aerialWave = st.origin.y > groundAt(st.origin.x, st.origin.z) + 2.2;
            tmp2.set(tx, (aerialWave ? st.origin.y + (Math.random() - 0.4) * 6 : groundAt(tx, tz) + 0.4 + Math.random() * 6), tz);
            spawnForkedBolt(tmp, tmp2, 2.0, 1.8, 0.17 + Math.random() * 0.08, 0.34 + Math.random() * 0.2, 1);
          }
          spawnCrackleSparks(st.origin, wr * 0.72, 24, 15, 4.6);
          st.waveStage++;
        }

        st.sparkTick += dt;
        if (u < 0.74 && st.sparkTick >= 0.06) {
          st.sparkTick = 0;
          emitAuraArcs(feet, 2, 5.2 * (1 - u * 0.35), 7.2, 0.13 * (1 - u * 0.35));
        }

        if (st.phaseT >= dur) {
          say('hakiEnd', {});
          resetFields();
        }
        return { phase: st.phase, charge: 1 - u, origin: st.origin, scale: st.scale };
      }

      // ---- Phase: Right-Click Clash Charge (霸缠蓄势) ----
      if (st.phase === 'clashCharge') {
        st.origin.copy(feet);
        st.origin.y = Math.max(feet.y, groundAt(feet.x, feet.z));
        st.clashAim.copy(dir).normalize();
        st.charge = clamp01(st.phaseT / HAKI_TIME.CLASH_FULL);
        st.dark = 0.20 + 0.36 * st.charge;
        st.fov = -2.5 - 4.5 * st.charge;
        st.shake = 0.08 + 0.22 * st.charge;

        const orbAt = handPos ? tmp.copy(handPos).addScaledVector(st.clashAim, 0.40) : tmp.copy(camera.position).addScaledVector(st.clashAim, 1.6);
        const s = 0.45 + 0.75 * st.charge + 0.05 * Math.sin(st.t * 42);
        clashOrbCore.visible = true;
        clashOrbAura.visible = true;
        clashOrbCore.position.copy(orbAt);
        clashOrbAura.position.copy(orbAt);
        clashOrbCore.scale.setScalar(s);
        clashOrbAura.scale.setScalar(s * 1.55);
        clashOrbCore.rotation.set(st.t * 5, st.t * 7, 0);
        clashOrbCore.material.opacity = 0.90 + 0.09 * st.charge;
        clashOrbAura.material.uniforms.uNow.value = st.t;
        clashOrbAura.material.uniforms.uPower.value = 0.7 + 0.3 * st.charge;

        embers.visible = true;
        embers.position.set(st.origin.x, st.origin.y + 0.1, st.origin.z);
        emberMat.uniforms.uNow.value = st.t;
        emberMat.uniforms.uPower.value = 0.5 + 0.4 * st.charge;
        emberMat.uniforms.uSpread.value = 4.0;
        emberMat.uniforms.uBurst.value = 0;

        st.screenFx.on = true;
        st.screenFx.power = 0.25 + 0.35 * st.charge;
        st.screenFx.burst = 0;
        st.screenFx.impact = 0;
        st.screenFx.centre.copy(orbAt);
        st.screenFx.radius = 2.0;

        st.light.x = orbAt.x; st.light.y = orbAt.y; st.light.z = orbAt.z;
        st.light.radius = 12 + 10 * st.charge;
        st.light.power = 0.55 + 0.65 * st.charge;

        st.audioTick += dt;
        if (st.audioTick >= 0.05) { st.audioTick = 0; say('hakiCharge', { charge: st.charge }); }
        st.sparkTick += dt;
        if (st.sparkTick >= Math.max(0.032, 0.075 - 0.04 * st.charge)) {
          st.sparkTick = 0;
          const a = Math.random() * TAU;
          const r = 1.6 + 2.8 * st.charge;
          tmp2.set(orbAt.x + Math.cos(a) * r, orbAt.y + (Math.random() - 0.5) * r, orbAt.z + Math.sin(a) * r);
          spawnForkedBolt(orbAt, tmp2, 0.55, 0, 0.08 + 0.06 * st.charge, 0.15, 1);
          if (Math.random() < 0.42) say('hakiSpark', { charge: st.charge, pan: Math.random() - 0.5 });
        }
        return { phase: st.phase, charge: st.charge, origin: st.origin, scale: 1 };
      }

      // ---- Phase: Right-Click Clash Fire (霸缠 · 隔空轰击) ----
      if (st.phase === 'clashFire') {
        const dur = HAKI_TIME.CLASH_DUR;
        const u = clamp01(st.phaseT / dur);
        const reach = st.clashStart.distanceTo(st.clashEnd);
        const headDist = reach * Math.min(1, st.phaseT / 0.34);

        const impactFrame = st.phaseT < 0.034 ? 2 : st.phaseT < 0.064 ? 1 : 0;
        st.white = Math.max(st.white, 0.36 * Math.exp(-st.phaseT * 14));
        st.fov = 10.5 * Math.exp(-st.phaseT * 4.2);
        st.dark = 0.56 * (1 - smooth(0.22, 1.0, u));
        st.shake = Math.max(st.shake, 1.55 * Math.exp(-st.phaseT * 3.2));

        const orbFade = 1 - smooth(0, 0.15, st.phaseT);
        clashOrbCore.visible = orbFade > 0.02;
        clashOrbAura.visible = orbFade > 0.02;
        clashOrbCore.material.opacity = orbFade * 0.92;
        clashOrbAura.material.uniforms.uPower.value = orbFade * 0.95;
        clashOrbAura.scale.setScalar(1.0 + st.phaseT * 10);

        _q.setFromUnitVectors(_zAxis, st.clashAim);
        for (let i = 0; i < clashRings.length; i++) {
          const r = clashRings[i];
          const delay = i * 0.03;
          const rt = st.phaseT - delay;
          if (rt <= 0) { r.mesh.visible = false; continue; }
          const ru = clamp01(rt / 0.72);
          r.mesh.visible = ru < 1;
          const dAlong = ((i + 1) / clashRings.length) * reach * Math.min(1, rt * 4.6 + 0.14);
          r.mesh.position.copy(st.clashStart).addScaledVector(st.clashAim, dAlong);
          r.mesh.quaternion.copy(_q);
          const rad = (2.8 + 11.5 * ru) * (0.75 + 0.5 * st.charge);
          r.mesh.scale.set(rad, rad, 1);
          r.mat.uniforms.uNow.value = st.t;
          r.mat.uniforms.uPower.value = (1 - ru) * (1 - ru) * 0.95;
        }

        const stations = 7;
        while (st.clashStage < stations) {
          const frac = (st.clashStage + 1) / stations;
          if (headDist < reach * frac) break;
          tmp.lerpVectors(st.clashStart, st.clashEnd, frac);
          const gy = groundAt(tmp.x, tmp.z);
          if (tmp.y < gy + 1.2) tmp.y = gy + 1.2;
          const blastR = (7.5 + 5.0 * st.charge) * (0.85 + 0.35 * frac);
          try { ruin?.blast?.(tmp, blastR, 3.8 + 1.4 * st.charge); } catch {}
          try { ruin?.heave?.(tmp.x, tmp.z, blastR * 0.75, { sods: 10, clods: 22, power: 1.45, up: 1.3 }); } catch {}
          try { onAreaHit?.(tmp, blastR * 1.1, 2.8 + st.charge, st.clashAim, 'hakiClash'); } catch {}
          try { onOrbHit?.(tmp, blastR * 0.85, 2.4); } catch {}
          try { world.mark?.(tmp.x, tmp.z, blastR * 0.45, 0, 0.32); } catch {}
          spawnCrackleSparks(tmp, blastR * 0.5, 14, 13, 3.8);
          st.clashStage++;
        }

        if (!st.clashBoomDone && headDist >= reach * 0.98) {
          st.clashBoomDone = true;
          const endP = tmp.copy(st.clashEnd);
          const gy = groundAt(endP.x, endP.z);
          if (endP.y < gy + 1.2) endP.y = gy + 1.2;
          const boomR = 16 + 10 * st.charge;
          blastRing(endP, boomR, 4.8 + 1.2 * st.charge, true);
          emitFinaleBolts(endP, boomR * 1.2);
          spawnCrackleSparks(endP, boomR * 0.6, 38, 18, 5.2);
          st.shockPost.at.copy(endP);
          st.shockPost.r = boomR;
          st.shockPost.p = 0.95;
          say('hakiClashBoom', { x: endP.x, y: endP.y, z: endP.z });
        }

        st.sparkTick += dt;
        if (u < 0.52 && st.sparkTick >= 0.06) {
          st.sparkTick = 0;
          emitClashBolts(st.clashStart, st.clashAim, Math.max(10, headDist), st.charge);
        }

        tmp2.copy(st.clashStart).addScaledVector(st.clashAim, headDist);
        st.screenFx.on = u < 0.65;
        st.screenFx.power = 0.85 * (1 - smooth(0.15, 0.65, u));
        st.screenFx.burst = clamp01(st.phaseT / 0.65);
        st.screenFx.impact = impactFrame;
        st.screenFx.centre.copy(tmp2);
        st.screenFx.radius = 6.0;

        st.light.x = tmp2.x; st.light.y = tmp2.y + 1.5; st.light.z = tmp2.z;
        st.light.radius = 24;
        st.light.power = 1.25 * (1 - smooth(0.15, 0.9, u));

        if (st.phaseT >= dur) {
          say('hakiEnd', {});
          resetFields();
        }
        return { phase: st.phase, charge: 1 - u, origin: st.clashEnd, scale: 1 };
      }

      return { phase: st.phase, charge: st.charge, origin: st.origin, scale: st.scale };
    },
  };

  return api;
}
