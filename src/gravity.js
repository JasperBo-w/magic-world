import * as THREE from 'three';

// 《黑色五叶草》但丁 · 重力魔法（Presence of the Demon King & Gravity Singularity）
// 操作方式：
// - 左键按住/短按：「魔王的御前（Presence of the Demon King）」
//   单手下压，天色转入深紫黑恶魔暮色，高空与地面同步展开暗紫恶魔重力压界与垂直重力压线；
//   按住期间方圆 42m 施加持续递增的百倍垂直超重力（建筑从屋顶向下逐层压塌、碎砖死死钉地不乱飞、地面下陷）；
//   松手（或蓄满）触发「魔王镇压 · 绝对重压」终结一压，彻底碾平街区并压出平整重力深坑。
// - 右键按住/点按：「重力奇点（Gravity Singularity）」
//   掌心凝聚漆黑紫晕的空间吞噬奇点，松手沿准星缓缓推进（52m），所过之处空间强烈弯曲，
//   直接吞噬擦除沿途建筑与树木，终点发生剧烈空间塌缩。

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

const GRAV_TIME = Object.freeze({
  TAP_THRESH: 0.28,    // < 0.28s 短按瞬发「魔王重压·瞬砸」，>= 0.28s 展开全域「魔王的御前」
  PRESS_FULL: 1.35,    // 左键长按蓄满绝对重压时间（紧凑干脆）
  PRESS_AUTO: 2.25,    // 左键按住自动触发终结镇压时间
  SLAM_VACUUM: 0.045,  // 终结镇压前极限真空气压断层
  SLAM_DUR: 1.45,      // 终结镇压演出总时长
  TAP_SLAM_DUR: 1.05,  // 短按瞬砸演出时长
  ORB_TAP: 0.22,       // < 0.22s 短按右键高速瞬发奇点
  ORB_FULL: 0.85,      // 右键蓄满巨型魔王奇点
  ORB_AUTO: 1.45,      // 右键自动发射
  ORB_FLIGHT_FAST: 1.55,
  ORB_FLIGHT_BIG: 2.15,
  ORB_COLLAPSE: 0.92,
});

// ============================================================================
// 1. SHADERS — Black Clover Lucifero Violet-Black Demon Gravity Aesthetics
// ============================================================================

// Demon Gravity Seal / Ground Compression Disc (dark void ring + arcane violet ridges + inward compression ripples)
const DISC_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

const DISC_FRAG = /* glsl */ `
  uniform float uNow;
  uniform float uPower;
  uniform float uPress;
  uniform float uSlam;
  varying vec2 vUv;

  float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n2(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x),
               mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y);
  }

  void main() {
    if (uPower < 0.002) discard;
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    if (r > 1.0) discard;
    float a = atan(p.y, p.x);

    // Outer demon gravity circle + inner concentric crushing rings pulling inward
    float outerRing = exp(-pow((r - 0.92) / 0.036, 2.0));
    float innerRing = exp(-pow((r - 0.62) / 0.025, 2.0));
    float coreRing  = exp(-pow((r - 0.28) / 0.022, 2.0));

    // Geometric 6-point Lucifero star / dark arcane radial pressure spokes
    float spoke6 = pow(max(0.0, abs(cos(a * 3.0 + uNow * 0.45))), 16.0) * smoothstep(0.18, 0.92, r) * (1.0 - smoothstep(0.92, 0.99, r));
    float spoke12 = pow(max(0.0, abs(cos(a * 6.0 - uNow * 0.25))), 28.0) * smoothstep(0.58, 0.93, r) * (1.0 - smoothstep(0.92, 0.99, r));

    // Inward-sinking gravity ripples (feels like space is being dragged DOWN into the earth!)
    float ripple = pow(0.5 + 0.5 * sin(r * 26.0 + uNow * (8.0 + uPress * 7.0)), 4.0) * (1.0 - r);
    float darkFill = (1.0 - smoothstep(0.0, 0.95, r)) * (0.28 + 0.24 * uPress);
    float grain = n2(vec2(a * 4.0, r * 10.0 + uNow * 2.5));

    // Slam shock ring expanding outward on absolute crush
    float slamWave = uSlam > 0.001 ? exp(-pow((r - uSlam) / 0.085, 2.0)) * (1.0 - uSlam * 0.6) : 0.0;

    float lines = outerRing * 1.15 + innerRing * 0.72 + coreRing * 0.55 + spoke6 * 0.52 + spoke12 * 0.45 + ripple * 0.34 + slamWave * 1.65;

    vec3 voidBlack = vec3(0.025, 0.004, 0.045);
    vec3 deepViolet = vec3(0.62, 0.14, 1.35);
    vec3 hotMagenta = vec3(1.55, 0.42, 2.35);

    vec3 col = mix(voidBlack, deepViolet, clamp(lines * 0.75 + grain * 0.15, 0.0, 1.0));
    col += hotMagenta * (outerRing * 0.55 + slamWave * 1.1 + spoke6 * 0.28);

    float edgeFade = 1.0 - smoothstep(0.90, 1.0, r);
    float alpha = clamp((darkFill + lines * 0.72) * edgeFade * uPower, 0.0, 0.90);
    if (alpha < 0.008) discard;
    gl_FragColor = vec4(col, alpha);
  }`;

// Vertical Falling Gravity Pressure Curtain (feathered silhouette cylinder with relentless DOWNWARD violet-black lines)
const CURTAIN_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vN;
  varying vec3 vV;
  void main() {
    vUv = uv;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vN = normalize(normalMatrix * normal);
    vV = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }`;

const CURTAIN_FRAG = /* glsl */ `
  uniform float uNow;
  uniform float uPower;
  uniform float uSpeed;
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

  void main() {
    if (uPower < 0.002) discard;
    float facing = abs(dot(normalize(vN), normalize(vV)));
    float feather = smoothstep(0.04, 0.45, facing);

    // Relentless DOWNWARD streaming gravity streaks (+uNow*uSpeed moves vUv.y downward!)
    float ang = vUv.x * 48.0;
    float colId = floor(ang);
    float colFrac = fract(ang) - 0.5;
    float streakSeed = h2(vec2(colId, 3.7));
    float streakX = exp(-pow(colFrac / (0.14 + 0.08 * streakSeed), 2.0));
    float streakY = pow(max(0.0, sin((vUv.y * 5.0 + uNow * uSpeed * (1.2 + streakSeed * 0.8) + streakSeed * 12.0) * 3.14159)), 6.0);
    float sheetNoise = n2(vec2(vUv.x * 16.0, vUv.y * 4.5 + uNow * uSpeed * 1.4));

    float verticalFade = smoothstep(0.0, 0.14, vUv.y) * (1.0 - smoothstep(0.62, 1.0, vUv.y));
    float body = (streakX * streakY * 0.95 + sheetNoise * 0.24) * verticalFade * feather;

    vec3 ink = vec3(0.03, 0.004, 0.055);
    vec3 violet = vec3(0.85, 0.18, 1.65);
    vec3 whiteCore = vec3(1.85, 0.82, 2.55);

    vec3 col = mix(ink, violet, clamp(streakX * streakY * 0.85 + 0.18, 0.0, 1.0));
    col += whiteCore * pow(streakX * streakY, 2.5) * 0.65;

    float alpha = clamp(body * uPower * 0.72, 0.0, 0.82);
    if (alpha < 0.008) discard;
    gl_FragColor = vec4(col, alpha);
  }`;

// Overhead Demon Gravity Sky Canopy (swirling oppressive purple-black distortion halo pressing down from above)
const CANOPY_FRAG = /* glsl */ `
  uniform float uNow;
  uniform float uPower;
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
    for (int i = 0; i < 4; i++) { s += a * n2(p); p = p * 2.06 + vec2(3.1, -2.4); a *= 0.5; }
    return s;
  }

  void main() {
    if (uPower < 0.002) discard;
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    if (r > 1.0) discard;
    float a = atan(p.y, p.x);

    float swirl = fbm(vec2(cos(a - r * 2.2 + uNow * 0.35), sin(a - r * 2.2 + uNow * 0.35)) * (2.6 + r * 2.2) + uNow * 0.25);
    float ring = exp(-pow((r - 0.72) / 0.14, 2.0)) * (0.65 + 0.35 * swirl);
    float halo = exp(-pow((r - 0.32) / 0.10, 2.0)) * 0.55;
    float fade = 1.0 - smoothstep(0.55, 1.0, r);

    vec3 col = mix(vec3(0.03, 0.005, 0.06), vec3(0.75, 0.14, 1.45), clamp(swirl * 0.8 + ring * 0.6, 0.0, 1.0));
    col += vec3(1.5, 0.45, 2.4) * (ring * 0.5 + halo * 0.4);

    float alpha = clamp((swirl * 0.45 + ring * 0.65 + halo * 0.35) * fade * uPower, 0.0, 0.78);
    if (alpha < 0.008) discard;
    gl_FragColor = vec4(col, alpha);
  }`;

// Gravity Singularity Sphere (Pitch-black event horizon + searing violet-magenta gravitational rim + swirling void)
const ORB_VERT = /* glsl */ `
  varying vec3 vN;
  varying vec3 vV;
  varying vec3 vL;
  void main() {
    vL = position;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vN = normalize(normalMatrix * normal);
    vV = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }`;

const ORB_FRAG = /* glsl */ `
  uniform float uNow;
  uniform float uPower;
  varying vec3 vN;
  varying vec3 vV;
  varying vec3 vL;

  void main() {
    if (uPower < 0.002) discard;
    float ndv = clamp(dot(normalize(vN), normalize(vV)), 0.0, 1.0);
    float fres = pow(1.0 - ndv, 2.6);
    float swirl = 0.5 + 0.5 * sin(vL.x * 16.0 + vL.y * 14.0 - uNow * 14.0 + vL.z * 12.0);
    // Pure pitch-black event horizon center with blinding violet-white photon ring edge
    vec3 core = vec3(0.005, 0.001, 0.012);
    vec3 rim = mix(vec3(0.75, 0.12, 1.85), vec3(2.4, 0.85, 3.0), pow(fres, 1.8) * (0.65 + 0.35 * swirl));
    vec3 col = mix(core, rim, smoothstep(0.18, 0.92, fres));
    float alpha = clamp((0.92 + 0.08 * fres) * uPower, 0.0, 0.99);
    gl_FragColor = vec4(col, alpha);
  }`;

// Sharp 3D Vertical Falling Gravity Pressure Blade (black core + searing violet rim plunging straight down!)
const BLADE_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

const BLADE_FRAG = /* glsl */ `
  uniform float uNow;
  uniform float uPower;
  uniform float uSpeed;
  uniform float uSeed;
  varying vec2 vUv;
  void main() {
    if (uPower < 0.002) discard;
    float dx = abs(vUv.x - 0.5) * 2.0;
    // Rapidly falling segmented vertical pressure pulse (moves strictly DOWNWARD!)
    float flow = fract(vUv.y * 1.6 + uNow * uSpeed + uSeed);
    float seg = smoothstep(0.0, 0.18, flow) * (1.0 - smoothstep(0.52, 0.92, flow));
    float ends = smoothstep(0.0, 0.08, vUv.y) * (1.0 - smoothstep(0.86, 1.0, vUv.y));
    float envY = seg * ends;
    if (envY < 0.01) discard;

    float inkCore = 1.0 - smoothstep(0.10, 0.24, dx);
    float hotRim = exp(-pow((dx - 0.28) / 0.14, 2.0));
    float halo = pow(max(0.0, 1.0 - dx), 2.2);

    vec3 violet = vec3(0.88, 0.16, 1.85);
    vec3 bright = vec3(1.85, 0.65, 2.85);
    vec3 ink = vec3(0.02, 0.002, 0.04);

    vec3 col = violet * halo * 1.25 + bright * hotRim * 1.35;
    col = mix(col, ink, inkCore * 0.92);

    float alpha = clamp((halo * 0.55 + hotRim * 0.9 + inkCore * 0.92) * envY * uPower, 0.0, 0.95);
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(col, alpha);
  }`;

// GPU Falling Gravity Sparks (tiny sharp violet-black pressure motes)
const STREAK_VERT = /* glsl */ `
  attribute vec4 aSeed;
  uniform float uNow;
  uniform float uPower;
  uniform float uRadius;
  uniform float uHeight;
  uniform float uSpeed;
  varying float vFade;
  varying float vHot;
  void main() {
    float cycle = fract(aSeed.w + uNow * uSpeed * (0.65 + 0.65 * aSeed.z));
    float ang = aSeed.x * 6.2831853 + uNow * 0.15;
    float rad = uRadius * sqrt(aSeed.y);
    float y = (1.0 - cycle) * uHeight;
    vec3 pos = vec3(cos(ang) * rad, y, sin(ang) * rad);
    vFade = smoothstep(0.0, 0.12, cycle) * (1.0 - smoothstep(0.84, 1.0, cycle)) * uPower;
    vHot = aSeed.z;
    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = clamp((10.0 + 14.0 * aSeed.z) / max(1.0, -mv.z), 2.0, 9.0);
  }`;

const STREAK_FRAG = /* glsl */ `
  varying float vFade;
  varying float vHot;
  void main() {
    if (vFade < 0.01) discard;
    vec2 p = gl_PointCoord - 0.5;
    float d = length(vec2(p.x * 3.8, p.y * 1.05));
    if (d > 0.5) discard;
    float core = 1.0 - smoothstep(0.08, 0.25, d);
    float glow = pow(1.0 - d * 2.0, 2.2);
    vec3 col = mix(vec3(0.06, 0.008, 0.12), vec3(1.15, 0.26, 2.25), glow);
    col += vec3(1.9, 0.9, 2.6) * core * vHot * 0.6;
    gl_FragColor = vec4(col, clamp((glow * 0.75 + core * 0.85) * vFade, 0.0, 0.92));
  }`;

// ============================================================================
// 2. GRAVITY MAGIC MODULE
// ============================================================================

export function createGravity({ scene, world, fx, ruin, onAreaHit, onOrbHit }) {
  let say = () => {};
  const root = new THREE.Group();
  root.visible = false;
  scene?.add(root);

  const groundAt = (x, z) => Math.max(world?.ground?.(x, z) ?? 0, world?.water ?? -99);

  // ---- Ground Demon Gravity Compression Disc ----
  const discMat = new THREE.ShaderMaterial({
    uniforms: {
      uNow: { value: 0 },
      uPower: { value: 0 },
      uPress: { value: 0 },
      uSlam: { value: 0 },
    },
    vertexShader: DISC_VERT,
    fragmentShader: DISC_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const discMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2, 1, 1), discMat);
  discMesh.rotation.x = -Math.PI / 2;
  discMesh.visible = false;
  discMesh.frustumCulled = false;
  discMesh.renderOrder = 6;
  root.add(discMesh);

  // ---- Secondary Expanding Ground Slam Ring ----
  const slamRingMat = new THREE.ShaderMaterial({
    uniforms: {
      uNow: { value: 0 },
      uPower: { value: 0 },
      uPress: { value: 1 },
      uSlam: { value: 0.5 },
    },
    vertexShader: DISC_VERT,
    fragmentShader: DISC_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const slamRingMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2, 1, 1), slamRingMat);
  slamRingMesh.rotation.x = -Math.PI / 2;
  slamRingMesh.visible = false;
  slamRingMesh.frustumCulled = false;
  slamRingMesh.renderOrder = 7;
  root.add(slamRingMesh);

  // ---- 2 Concentric Vertical Falling Gravity Pressure Curtains ----
  const curtains = [];
  const curtainGeo = new THREE.CylinderGeometry(1, 1, 1, 48, 8, true);
  curtainGeo.translate(0, 0.5, 0);
  for (let i = 0; i < 2; i++) {
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uNow: { value: 0 },
        uPower: { value: 0 },
        uSpeed: { value: 1.8 + i * 0.7 },
      },
      vertexShader: CURTAIN_VERT,
      fragmentShader: CURTAIN_FRAG,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(curtainGeo, mat);
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.renderOrder = 8 + i;
    root.add(mesh);
    curtains.push({ mesh, mat, mult: i === 0 ? 0.58 : 1.0 });
  }

  // ---- 3 Descending Horizontal Demon Gravity Press Rings (like a colossal hydraulic press crushing the town!) ----
  const pressRings = [];
  for (let i = 0; i < 3; i++) {
    const mat = new THREE.ShaderMaterial({
      uniforms: { uNow: { value: 0 }, uPower: { value: 0 }, uPress: { value: 0.8 }, uSlam: { value: 0 } },
      vertexShader: DISC_VERT,
      fragmentShader: DISC_FRAG,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2, 1, 1), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.renderOrder = 7 + i;
    root.add(mesh);
    pressRings.push({ mesh, mat, offset: i / 3 });
  }

  // ---- 36 Sharp 3D Vertical Black-Violet Gravity Pressure Blades (cross-plane ribbons plunging straight down) ----
  const blades = [];
  const bladeGeo = new THREE.PlaneGeometry(0.42, 1, 1, 1);
  bladeGeo.translate(0, 0.5, 0);
  for (let i = 0; i < 36; i++) {
    const ang = (i / 36) * TAU + (i % 3) * 0.17;
    const radFrac = 0.18 + 0.80 * (((i * 7) % 13) / 13);
    const mat = new THREE.ShaderMaterial({
      uniforms: { uNow: { value: 0 }, uPower: { value: 0 }, uSpeed: { value: 1.6 }, uSeed: { value: (i * 0.37) % 1 } },
      vertexShader: BLADE_VERT,
      fragmentShader: BLADE_FRAG,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const grp = new THREE.Group();
    const m1 = new THREE.Mesh(bladeGeo, mat);
    const m2 = new THREE.Mesh(bladeGeo, mat);
    m2.rotation.y = Math.PI * 0.5;
    grp.add(m1, m2);
    grp.visible = false;
    grp.frustumCulled = false;
    m1.frustumCulled = m2.frustumCulled = false;
    m1.renderOrder = m2.renderOrder = 9;
    root.add(grp);
    blades.push({ grp, mat, ang, radFrac, hMult: 0.72 + 0.35 * ((i * 5) % 7) / 7 });
  }

  // ---- Overhead Lucifero Gravity Sky Canopy ----
  const canopyMat = new THREE.ShaderMaterial({
    uniforms: { uNow: { value: 0 }, uPower: { value: 0 } },
    vertexShader: DISC_VERT,
    fragmentShader: CANOPY_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const canopyMesh = new THREE.Mesh(new THREE.PlaneGeometry(110, 110, 1, 1), canopyMat);
  canopyMesh.rotation.x = Math.PI / 2;
  canopyMesh.visible = false;
  canopyMesh.frustumCulled = false;
  canopyMesh.renderOrder = 5;
  root.add(canopyMesh);

  // ---- 280 GPU Vertical Falling Gravity Needles ----
  const STREAK_COUNT = 280;
  const streakGeo = new THREE.BufferGeometry();
  const sPos = new Float32Array(STREAK_COUNT * 3);
  const sSeed = new Float32Array(STREAK_COUNT * 4);
  for (let i = 0; i < STREAK_COUNT; i++) {
    sSeed[i * 4 + 0] = Math.random();
    sSeed[i * 4 + 1] = 0.06 + 0.94 * Math.random();
    sSeed[i * 4 + 2] = Math.random();
    sSeed[i * 4 + 3] = Math.random();
  }
  streakGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  streakGeo.setAttribute('aSeed', new THREE.BufferAttribute(sSeed, 4));
  const streakMat = new THREE.ShaderMaterial({
    uniforms: {
      uNow: { value: 0 },
      uPower: { value: 0 },
      uRadius: { value: 26 },
      uHeight: { value: 26 },
      uSpeed: { value: 0.75 },
    },
    vertexShader: STREAK_VERT,
    fragmentShader: STREAK_FRAG,
    transparent: true,
    depthWrite: false,
  });
  const streaks = new THREE.Points(streakGeo, streakMat);
  streaks.visible = false;
  streaks.frustumCulled = false;
  streaks.renderOrder = 10;
  root.add(streaks);

  // ---- Right-Click Gravity Singularity Sphere + Warping Accretion Ring ----
  const orbMat = new THREE.ShaderMaterial({
    uniforms: { uNow: { value: 0 }, uPower: { value: 0 } },
    vertexShader: ORB_VERT,
    fragmentShader: ORB_FRAG,
    transparent: true,
    depthWrite: true,
  });
  const orbMesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), orbMat);
  orbMesh.visible = false;
  orbMesh.frustumCulled = false;
  orbMesh.renderOrder = 11;
  root.add(orbMesh);

  const orbHaloMat = new THREE.ShaderMaterial({
    uniforms: { uNow: { value: 0 }, uPower: { value: 0 }, uPress: { value: 1 }, uSlam: { value: 0 } },
    vertexShader: DISC_VERT,
    fragmentShader: DISC_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const orbHalo = new THREE.Mesh(new THREE.PlaneGeometry(2, 2, 1, 1), orbHaloMat);
  orbHalo.visible = false;
  orbHalo.frustumCulled = false;
  orbHalo.renderOrder = 12;
  root.add(orbHalo);

  // ---- Subtle Title Banner (reuses #atomic DOM overlay cleanly) ----
  let wordEl = null;
  function showWords(mainText, subText) {
    if (typeof document === 'undefined') return;
    const el = document.getElementById('atomic');
    if (!el) return;
    wordEl = el;
    const spans = el.querySelectorAll('span');
    if (spans[0]) spans[0].textContent = mainText;
    if (spans[1]) spans[1].textContent = subText;
    el.classList.remove('on');
    void el.offsetWidth;
    el.classList.add('on');
    clearTimeout(el._t);
  }
  function hideWords() {
    if (!wordEl) return;
    clearTimeout(wordEl._t);
    wordEl.classList.remove('on');
  }

  // ---- Runtime State ----
  const st = {
    active: false,
    mode: 'idle',    // 'idle' | 'press' | 'orb'
    phase: 'idle',   // 'idle' | 'press' | 'vacuum' | 'slam' | 'orbCharge' | 'orbFlight' | 'orbCollapse'
    t: 0,
    phaseT: 0,
    charge: 0,
    tapSlam: false,
    orbFlightDur: GRAV_TIME.ORB_FLIGHT_FAST,
    crushTick: 0,
    audioTick: 0,
    devourTick: 0,
    digStage: 0,
    slamDigDone: false,
    origin: V(),
    fwd: V(0, 0, -1),
    orbPos: V(),
    orbDir: V(0, 0, -1),
    orbStart: V(),
    orbEnd: V(),
    dark: 0,
    shake: 0,
    white: 0,
    ink: 0,
    fov: 0,
    dip: 0,
    light: { x: 0, y: -999, z: 0, radius: 1, power: 0, colour: [0.95, 0.28, 1.95] },
    shockPost: { at: V(), r: 1, p: 0 },
    lens: { on: false, centre: V(), radius: 1, power: 0, pull: 0, reach: 1 },
  };

  const tmp = V();

  function hideVisuals() {
    root.visible = false;
    discMesh.visible = false;
    slamRingMesh.visible = false;
    for (const c of curtains) c.mesh.visible = false;
    for (const pr of pressRings) pr.mesh.visible = false;
    for (const b of blades) b.grp.visible = false;
    canopyMesh.visible = false;
    streaks.visible = false;
    orbMesh.visible = false;
    orbHalo.visible = false;
    hideWords();
  }

  function resetFields() {
    st.active = false;
    st.mode = 'idle';
    st.phase = 'idle';
    st.t = 0;
    st.phaseT = 0;
    st.charge = 0;
    st.crushTick = 0;
    st.audioTick = 0;
    st.devourTick = 0;
    st.digStage = 0;
    st.slamDigDone = false;
    st.dark = 0;
    st.shake = 0;
    st.white = 0;
    st.ink = 0;
    st.fov = 0;
    st.dip = 0;
    st.tapSlam = false;
    st.light.power = 0;
    st.shockPost.p = 0;
    st.lens.on = false;
    st.lens.power = 0;
    hideVisuals();
  }

  function spawnGravityDust(center, radius, count, downward = true) {
    if (!fx?.spawn) return;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * TAU;
      const rr = radius * Math.sqrt(Math.random());
      const x = center.x + Math.cos(a) * rr;
      const z = center.z + Math.sin(a) * rr;
      const gy = groundAt(x, z);
      const violet = Math.random() < 0.65;
      fx.spawn({
        quick: true,
        kind: violet ? 1 : 2,
        x,
        y: gy + (downward ? 2.5 + Math.random() * 14 : 0.4 + Math.random() * 2.5),
        z,
        vx: Math.cos(a) * (downward ? 1.2 : 5.5) * Math.random(),
        vy: downward ? -(12 + 16 * Math.random()) : 0.6 + 1.8 * Math.random(),
        vz: Math.sin(a) * (downward ? 1.2 : 5.5) * Math.random(),
        life: downward ? 0.35 + 0.3 * Math.random() : 0.75 + 0.65 * Math.random(),
        size: violet ? [0.06, 0.018] : [0.9, 2.4],
        colour: violet ? [0.68, 0.16, 1.0] : [0.22, 0.16, 0.26],
        alpha: violet ? 0.92 : 0.34,
        drag: downward ? 0.2 : 1.8,
      });
    }
  }

  function applyVerticalCrush(center, radius, downSpeed, breakFrac, digDepth = 0) {
    try { ruin?.crush?.(center, radius, downSpeed, breakFrac); } catch {}
    if (digDepth > 0.05) {
      try {
        // Flat heavy gravity depression (never digs underwater into an accidental pond)
        const gy = world?.ground?.(center.x, center.z) ?? 0;
        const maxSafe = Math.max(0, gy - (world?.water ?? -99) - 0.35);
        const d = Math.min(digDepth, maxSafe);
        if (d > 0.08 && world?.dig) world.dig(center.x, center.z, radius * 0.58, d);
      } catch {}
    }
    try { world?.mark?.(center.x, center.z, radius * 0.42, 0, Math.min(0.45, 0.14 + breakFrac * 0.24)); } catch {}
    try { onAreaHit?.(center, radius * 1.05, downSpeed * 0.18, V(0, -1, 0), 'gravity'); } catch {}
    try { onOrbHit?.(center, radius * 0.8, downSpeed * 0.14); } catch {}
  }

  const api = {
    set say(fn) { say = typeof fn === 'function' ? fn : () => {}; },
    get active() { return st.active; },
    get phase() { return st.phase; },
    get mode() { return st.mode; },
    get blocking() { return st.phase === 'vacuum'; },
    get charge() { return st.charge; },
    get canAutoSlam() { return st.phase === 'press' && st.phaseT >= GRAV_TIME.PRESS_AUTO; },
    get canAutoOrb() { return st.phase === 'orbCharge' && st.phaseT >= GRAV_TIME.ORB_AUTO; },
    get dark() { return st.dark; },
    get shake() { return st.shake; },
    get white() { return st.white; },
    get ink() { return st.ink; },
    get fov() { return st.fov; },
    get dip() { return st.dip; },
    get light() { return st.light; },
    get shockPost() { return st.shockPost; },
    get lens() { return st.lens; },
    get gesture() {
      if (st.phase === 'press' || st.phase === 'vacuum') return 'gravityPress';
      if (st.phase === 'slam' && st.phaseT < 0.85) return 'gravitySlam';
      if (st.phase === 'orbCharge') return 'gravityOrb';
      if (st.phase === 'orbFlight' && st.phaseT < 0.55) return 'gravityThrow';
      return 'gravityIdle';
    },
    get debug() {
      return {
        active: st.active,
        mode: st.mode,
        phase: st.phase,
        t: +st.t.toFixed(2),
        phaseT: +st.phaseT.toFixed(2),
        charge: +st.charge.toFixed(2),
        dark: +st.dark.toFixed(2),
        discVisible: discMesh.visible,
        orbVisible: orbMesh.visible,
      };
    },
    warm() {
      root.visible = true;
      discMesh.visible = true;
      slamRingMesh.visible = true;
      for (const c of curtains) c.mesh.visible = true;
      for (const pr of pressRings) pr.mesh.visible = true;
      for (const b of blades) b.grp.visible = true;
      canopyMesh.visible = true;
      streaks.visible = true;
      orbMesh.visible = true;
      orbHalo.visible = true;
    },
    cool() {
      if (!st.active) hideVisuals();
    },

    // Left-Click Start: Presence of the Demon King (魔王的御前)
    beginPress(targetPos, feet, camera) {
      if (st.active) return false;
      camera.getWorldDirection(st.fwd);
      st.fwd.y = 0;
      if (st.fwd.lengthSq() < 1e-4) st.fwd.set(0, 0, -1);
      else st.fwd.normalize();

      if (targetPos) st.origin.copy(targetPos);
      else st.origin.copy(feet).addScaledVector(st.fwd, 18);
      st.origin.y = Math.max(st.origin.y, groundAt(st.origin.x, st.origin.z));

      st.active = true;
      st.mode = 'press';
      st.phase = 'press';
      st.t = 0;
      st.phaseT = 0;
      st.charge = 0;
      st.tapSlam = false;
      st.crushTick = 0.04;
      st.audioTick = 0;
      st.digStage = 0;
      st.slamDigDone = false;
      st.dip = 0.42;
      st.shake = 0.95;
      root.visible = true;
      discMesh.visible = true;
      for (const c of curtains) c.mesh.visible = true;
      canopyMesh.visible = true;
      streaks.visible = true;
      say('gravityPressStart', { x: st.origin.x, y: st.origin.y + 1, z: st.origin.z });
      showWords('重力魔法', '魔 王 的 御 前 · 百 倍 重 压');
      // Subtle initial roof-creak & dust on press (save the cataclysmic full-town pancake for tap/release slam!)
      applyVerticalCrush(st.origin, 18, 9, 0.12, 0);
      spawnGravityDust(st.origin, 22, 24, true);
      return true;
    },

    // Left-Click Release:
    // - Short tap (< 0.28s): INSTANT snappy 'tap' crush slam (zero wait, short 0.95s cooldown!)
    // - Sustained hold (>= 0.28s): 45ms crisp vacuum cut -> titanic 'full' Absolute Crush Slam!
    releasePress() {
      if (st.phase !== 'press') return null;
      const isTap = st.phaseT < GRAV_TIME.TAP_THRESH;
      st.tapSlam = isTap;
      st.slamDigDone = false;
      if (isTap) {
        st.phase = 'slam';
        st.phaseT = 0;
        st.white = 0.24;
        st.ink = 0.55;
        st.shake = 1.95;
        st.dip = 0.85;
        slamRingMesh.visible = true;
        showWords('重力魔法', '魔 王 重 压 · 瞬 砸');
        say('gravityTapSlam', { x: st.origin.x, y: st.origin.y + 1, z: st.origin.z });
        applyVerticalCrush(st.origin, 28, 32, 1.0, 1.15);
        spawnGravityDust(st.origin, 26, 52, true);
        st.shockPost.at.set(st.origin.x, st.origin.y + 1.2, st.origin.z);
        st.shockPost.r = 26;
        st.shockPost.p = 0.95;
        return 'tap';
      }
      st.phase = 'vacuum';
      st.phaseT = 0;
      say('gravitySlam', { charge: Math.max(0.4, st.charge), x: st.origin.x, y: st.origin.y + 1, z: st.origin.z });
      return 'full';
    },

    // Right-Click Start: Gravity Singularity (重力奇点)
    beginOrb(feet, camera, dir) {
      if (st.active) return false;
      st.origin.copy(feet);
      st.origin.y = Math.max(feet.y, groundAt(feet.x, feet.z));
      st.orbDir.copy(dir).normalize();
      st.active = true;
      st.mode = 'orb';
      st.phase = 'orbCharge';
      st.t = 0;
      st.phaseT = 0;
      st.charge = 0;
      st.audioTick = 0;
      st.devourTick = 0;
      root.visible = true;
      orbMesh.visible = true;
      orbHalo.visible = true;
      say('gravityOrbStart', { x: feet.x, y: feet.y + 1.5, z: feet.z });
      return true;
    },

    // Right-Click Release: Launch Gravity Singularity (fast snappy orb on tap, colossal devourer on hold!)
    releaseOrb(feet, camera, dir, handPos) {
      if (st.phase !== 'orbCharge') return null;
      const isFast = st.phaseT < GRAV_TIME.ORB_TAP;
      st.orbDir.copy(dir).normalize();
      if (handPos) st.orbStart.copy(handPos).addScaledVector(st.orbDir, 0.8);
      else st.orbStart.copy(camera.position).addScaledVector(st.orbDir, 2.2);
      const reach = isFast ? 40 : 48 + 16 * st.charge;
      st.orbFlightDur = isFast ? GRAV_TIME.ORB_FLIGHT_FAST : GRAV_TIME.ORB_FLIGHT_BIG;
      st.orbEnd.copy(st.orbStart).addScaledVector(st.orbDir, reach);
      st.orbPos.copy(st.orbStart);
      st.phase = 'orbFlight';
      st.phaseT = 0;
      st.devourTick = 0;
      st.dip = 0.25;
      say('gravityOrbLaunch', { x: st.orbStart.x, y: st.orbStart.y, z: st.orbStart.z, charge: st.charge });
      showWords('重力魔法', isFast ? '重 力 奇 点' : '重 力 奇 点 · 魔 王 吞 噬');
      return isFast ? 'fast' : 'big';
    },

    cancel() {
      if (!st.active) return;
      say('gravityCancel', {});
      resetFields();
    },

    update(dt, feet, camera, dir, handPos, aimPoint) {
      if (!st.active) return { phase: 'idle', charge: 0, origin: st.origin, radius: 1 };
      st.t += dt;
      st.phaseT += dt;
      st.ink = 0;
      st.white *= Math.exp(-dt * 14);
      st.shake *= Math.exp(-dt * 4.8);
      st.dip *= Math.exp(-dt * 7.5);
      st.shockPost.p *= Math.exp(-dt * 4.2);
      st.light.power *= Math.exp(-dt * 3.5);
      st.lens.on = false;
      st.lens.power = 0;

      // ---- Phase: Left-Click Sustained Hyper-Gravity Press (魔王的御前 · 持续压塌) ----
      if (st.phase === 'press') {
        if (aimPoint) {
          tmp.copy(aimPoint);
          tmp.y = Math.max(tmp.y, groundAt(tmp.x, tmp.z));
          st.origin.lerp(tmp, 1 - Math.exp(-dt * 4.5));
          st.origin.y = Math.max(st.origin.y, groundAt(st.origin.x, st.origin.z));
        }
        st.charge = clamp01(st.phaseT / GRAV_TIME.PRESS_FULL);
        const rad = 22 + 20 * smoother(0, 1, st.charge); // expands 22m -> 42m
        st.dark = 0.42 + 0.44 * st.charge;
        st.fov = -2.2 - 5.2 * st.charge;
        st.shake = Math.max(st.shake, 0.14 + 0.36 * st.charge);

        // Ground Demon Gravity Circle (elevated cleanly above terrain dips)
        discMesh.visible = true;
        discMesh.position.set(st.origin.x, st.origin.y + 0.65, st.origin.z);
        discMesh.scale.set(rad, rad, 1);
        discMat.uniforms.uNow.value = st.t;
        discMat.uniforms.uPower.value = 0.76 + 0.22 * st.charge;
        discMat.uniforms.uPress.value = st.charge;
        discMat.uniforms.uSlam.value = 0;

        // 3 Descending Hydraulic Demon Gravity Circles pressing down from +22m to ground!
        for (const pr of pressRings) {
          const cyc = (st.t * (0.55 + 0.55 * st.charge) + pr.offset) % 1;
          const yOff = (1 - cyc) * 22 + 1.2;
          const rRing = rad * (0.72 + 0.28 * cyc);
          const pFade = Math.sin(cyc * Math.PI) * (0.55 + 0.4 * st.charge);
          pr.mesh.visible = pFade > 0.02;
          pr.mesh.position.set(st.origin.x, st.origin.y + yOff, st.origin.z);
          pr.mesh.scale.set(rRing, rRing, 1);
          pr.mat.uniforms.uNow.value = st.t;
          pr.mat.uniforms.uPower.value = pFade;
          pr.mat.uniforms.uPress.value = st.charge;
        }

        // 36 Sharp 3D Black-Violet Vertical Gravity Pressure Blades plunging onto roofs!
        for (const b of blades) {
          b.grp.visible = true;
          const br = rad * b.radFrac;
          b.grp.position.set(st.origin.x + Math.cos(b.ang) * br, st.origin.y - 0.5, st.origin.z + Math.sin(b.ang) * br);
          b.grp.scale.set(1.0 + 0.4 * st.charge, (24 + 10 * st.charge) * b.hMult, 1.0 + 0.4 * st.charge);
          b.mat.uniforms.uNow.value = st.t;
          b.mat.uniforms.uPower.value = 0.62 + 0.36 * st.charge;
          b.mat.uniforms.uSpeed.value = 1.6 + 2.2 * st.charge;
        }

        // Vertical Falling Gravity Curtains
        for (const c of curtains) {
          c.mesh.visible = true;
          c.mesh.position.set(st.origin.x, st.origin.y, st.origin.z);
          const rC = rad * c.mult;
          const hC = 24 + 10 * st.charge;
          c.mesh.scale.set(rC, hC, rC);
          c.mat.uniforms.uNow.value = st.t;
          c.mat.uniforms.uPower.value = 0.34 + 0.36 * st.charge;
          c.mat.uniforms.uSpeed.value = 1.8 + 2.4 * st.charge;
        }

        // Overhead Lucifero Canopy
        canopyMesh.visible = true;
        canopyMesh.position.set(st.origin.x, st.origin.y + 30, st.origin.z);
        const cScale = 0.65 + 0.45 * st.charge;
        canopyMesh.scale.set(cScale, cScale, 1);
        canopyMat.uniforms.uNow.value = st.t;
        canopyMat.uniforms.uPower.value = 0.62 + 0.34 * st.charge;

        // Sharp falling gravity sparks
        streaks.visible = true;
        streaks.position.set(st.origin.x, st.origin.y, st.origin.z);
        streakMat.uniforms.uNow.value = st.t;
        streakMat.uniforms.uPower.value = 0.55 + 0.35 * st.charge;
        streakMat.uniforms.uRadius.value = rad * 0.92;
        streakMat.uniforms.uHeight.value = 26;
        streakMat.uniforms.uSpeed.value = 0.85 + 0.95 * st.charge;

        st.light.x = st.origin.x; st.light.y = st.origin.y + 4.5; st.light.z = st.origin.z;
        st.light.radius = rad * 0.85;
        st.light.power = 0.52 + 0.48 * st.charge;

        // Keep scene razor-sharp during Presence of the Demon King (no radial blur smear!)
        st.lens.on = false;

        // Continuous audio charge modulation
        st.audioTick += dt;
        if (st.audioTick >= 0.05) {
          st.audioTick = 0;
          say('gravityCharge', { charge: st.charge });
        }

        // Periodic roof-creaking progressive crush during hold (escalates tension for the massive release slam!)
        st.crushTick += dt;
        if (st.crushTick >= 0.26) {
          st.crushTick = 0;
          const bFrac = 0.14 + 0.26 * st.charge;
          const downSpd = 10 + 12 * st.charge;
          const digD = st.digStage < 2 && st.charge > 0.45 ? 0.35 : 0;
          if (digD > 0) st.digStage++;
          st.dip = Math.max(st.dip, 0.16 + 0.18 * st.charge);
          applyVerticalCrush(st.origin, rad * 0.85, downSpd, bFrac, digD);
          spawnGravityDust(st.origin, rad * 0.82, 18, true);
          say('gravityCrack', { heavy: st.charge > 0.5, pan: (Math.random() - 0.5) * 1.2 });
        }

        return { phase: 'press', charge: st.charge, origin: st.origin, radius: rad };
      }

      // ---- Phase: Barometric Vacuum Pause before Final Slam ----
      if (st.phase === 'vacuum') {
        st.dark = 0.90;
        st.fov = -9.5;
        st.lens.on = false;
        if (st.phaseT >= GRAV_TIME.SLAM_VACUUM) {
          st.phase = 'slam';
          st.phaseT = 0;
          st.white = 0.30;
          st.ink = 0.70;
          st.shake = 2.6;
          st.dip = 1.0;
          slamRingMesh.visible = true;
          showWords('魔王镇压', '百 倍 超 重 · 绝 对 碾 碎');
          const rad = 28 + 18 * Math.max(0.3, st.charge); // up to 46m!
          applyVerticalCrush(st.origin, rad, 38 + 14 * st.charge, 1.0, 2.0 + 1.4 * st.charge);
          spawnGravityDust(st.origin, rad * 0.9, 68, true);
          spawnGravityDust(st.origin, rad * 0.65, 36, false);
          st.shockPost.at.set(st.origin.x, st.origin.y + 1.2, st.origin.z);
          st.shockPost.r = rad * 0.92;
          st.shockPost.p = 1.2;
        }
        return { phase: 'vacuum', charge: st.charge, origin: st.origin, radius: 36 };
      }

      // ---- Phase: Absolute Crush Slam (终结一压 / 短按瞬砸) ----
      if (st.phase === 'slam') {
        const dur = st.tapSlam ? GRAV_TIME.TAP_SLAM_DUR : GRAV_TIME.SLAM_DUR;
        const u = clamp01(st.phaseT / dur);
        const rad = st.tapSlam ? 28 : 28 + 18 * Math.max(0.3, st.charge);

        if (st.phaseT >= 1.25) hideWords();

        st.fov = 9.5 * Math.exp(-st.phaseT * 3.2);
        st.dark = 0.84 * (1 - smoother(0.22, 1.0, u));
        st.shake = Math.max(st.shake, 1.65 * Math.exp(-st.phaseT * 3.0));
        if (st.phaseT < 0.055) st.ink = 0.75;

        const fade = 1 - smooth(0.25, 1.0, u);
        discMesh.visible = fade > 0.01;
        discMesh.position.set(st.origin.x, st.origin.y + 0.65, st.origin.z);
        discMesh.scale.set(rad * (1 + 0.12 * smooth(0, 0.35, u)), rad * (1 + 0.12 * smooth(0, 0.35, u)), 1);
        discMat.uniforms.uNow.value = st.t;
        discMat.uniforms.uPower.value = fade * 0.96;
        discMat.uniforms.uPress.value = 1;
        discMat.uniforms.uSlam.value = clamp01(st.phaseT / 0.68);

        for (const pr of pressRings) {
          pr.mesh.visible = fade > 0.04;
          pr.mesh.position.set(st.origin.x, st.origin.y + Math.max(0.8, (1 - smooth(0, 0.28, u)) * (6 + pr.offset * 14)), st.origin.z);
          pr.mesh.scale.set(rad * (0.9 + 0.25 * u), rad * (0.9 + 0.25 * u), 1);
          pr.mat.uniforms.uNow.value = st.t;
          pr.mat.uniforms.uPower.value = fade * 0.72;
          pr.mat.uniforms.uSlam.value = clamp01(st.phaseT / 0.55);
        }
        for (const b of blades) {
          b.grp.visible = fade > 0.04;
          const br = rad * b.radFrac;
          b.grp.position.set(st.origin.x + Math.cos(b.ang) * br, st.origin.y - 0.5, st.origin.z + Math.sin(b.ang) * br);
          b.grp.scale.set(1.45, 34 * b.hMult, 1.45);
          b.mat.uniforms.uNow.value = st.t;
          b.mat.uniforms.uPower.value = fade * 0.92;
          b.mat.uniforms.uSpeed.value = 4.2;
        }

        const sU = clamp01(st.phaseT / 0.85);
        slamRingMesh.visible = sU < 1;
        slamRingMesh.position.set(st.origin.x, st.origin.y + 0.25, st.origin.z);
        const sr = 6 + rad * 1.28 * Math.pow(sU, 0.68);
        slamRingMesh.scale.set(sr, sr, 1);
        slamRingMat.uniforms.uNow.value = st.t;
        slamRingMat.uniforms.uPower.value = (1 - sU) * (1 - sU) * 0.95;
        slamRingMat.uniforms.uSlam.value = 0.85;

        for (const c of curtains) {
          c.mesh.visible = fade > 0.02;
          c.mesh.position.set(st.origin.x, st.origin.y, st.origin.z);
          c.mesh.scale.set(rad * c.mult * (1 + 0.15 * u), 34 * (1 - 0.35 * u), rad * c.mult * (1 + 0.15 * u));
          c.mat.uniforms.uNow.value = st.t;
          c.mat.uniforms.uPower.value = fade * 0.88;
          c.mat.uniforms.uSpeed.value = 5.5;
        }

        canopyMesh.visible = fade > 0.02;
        canopyMesh.position.set(st.origin.x, st.origin.y + 32 - 8 * smooth(0, 0.35, u), st.origin.z);
        canopyMat.uniforms.uNow.value = st.t;
        canopyMat.uniforms.uPower.value = fade * 0.85;

        streaks.visible = u < 0.75;
        streaks.position.set(st.origin.x, st.origin.y, st.origin.z);
        streakMat.uniforms.uNow.value = st.t;
        streakMat.uniforms.uPower.value = (1 - smooth(0.15, 0.75, u));
        streakMat.uniforms.uRadius.value = rad;
        streakMat.uniforms.uSpeed.value = 2.6;

        // Follow-up pinning pulse at 0.22s so nothing bounces back up!
        if (!st.slamDigDone && st.phaseT >= 0.22) {
          st.slamDigDone = true;
          applyVerticalCrush(st.origin, rad, 26, 1.0, 0);
        }

        st.light.x = st.origin.x; st.light.y = st.origin.y + 3.5; st.light.z = st.origin.z;
        st.light.radius = rad * 0.9;
        st.light.power = 1.05 * fade;

        if (st.phaseT >= dur) {
          say('gravityEnd', {});
          resetFields();
        }
        return { phase: 'slam', charge: 1 - u, origin: st.origin, radius: rad };
      }

      // ---- Phase: Right-Click Singularity Charge (重力奇点凝聚) ----
      if (st.phase === 'orbCharge') {
        st.orbDir.copy(dir).normalize();
        st.charge = clamp01(st.phaseT / GRAV_TIME.ORB_FULL);
        st.dark = 0.26 + 0.34 * st.charge;
        st.fov = -2.0 - 4.0 * st.charge;
        st.shake = 0.06 + 0.16 * st.charge;

        const atPos = handPos ? tmp.copy(handPos).addScaledVector(st.orbDir, 0.55) : tmp.copy(camera.position).addScaledVector(st.orbDir, 1.8);
        st.orbPos.copy(atPos);
        const r = 0.32 + 0.65 * st.charge + 0.04 * Math.sin(st.t * 32);

        orbMesh.visible = true;
        orbMesh.position.copy(atPos);
        orbMesh.scale.setScalar(r);
        orbMat.uniforms.uNow.value = st.t;
        orbMat.uniforms.uPower.value = 0.88 + 0.12 * st.charge;

        orbHalo.visible = true;
        orbHalo.position.copy(atPos);
        orbHalo.quaternion.copy(camera.quaternion);
        orbHalo.scale.setScalar(r * 2.6);
        orbHaloMat.uniforms.uNow.value = st.t;
        orbHaloMat.uniforms.uPower.value = 0.65 + 0.35 * st.charge;

        st.lens.on = true;
        st.lens.centre.copy(atPos);
        st.lens.radius = r * 1.15;
        st.lens.power = 0.55 + 0.35 * st.charge;
        st.lens.pull = 0.06;
        st.lens.reach = r * 2.2;

        st.light.x = atPos.x; st.light.y = atPos.y; st.light.z = atPos.z;
        st.light.radius = 12 + 10 * st.charge;
        st.light.power = 0.55 + 0.55 * st.charge;

        st.audioTick += dt;
        if (st.audioTick >= 0.05) { st.audioTick = 0; say('gravityCharge', { charge: st.charge }); }
        return { phase: 'orbCharge', charge: st.charge, origin: st.orbPos, radius: r };
      }

      // ---- Phase: Right-Click Singularity Flight (重力奇点推进吞噬) ----
      if (st.phase === 'orbFlight') {
        const u = clamp01(st.phaseT / st.orbFlightDur);
        st.orbPos.lerpVectors(st.orbStart, st.orbEnd, smooth(0, 1, u));
        const gy = groundAt(st.orbPos.x, st.orbPos.z);
        if (st.orbPos.y < gy + 2.2) st.orbPos.y = gy + 2.2;

        if (st.phaseT >= 1.35) hideWords();

        const r = (1.6 + 1.15 * st.charge) * (0.94 + 0.08 * Math.sin(st.t * 24));
        st.dark = 0.52 * (1 - 0.3 * u);
        st.shake = Math.max(st.shake, 0.25 + 0.2 * st.charge);

        orbMesh.visible = true;
        orbMesh.position.copy(st.orbPos);
        orbMesh.scale.setScalar(r);
        orbMat.uniforms.uNow.value = st.t;
        orbMat.uniforms.uPower.value = 1.0;

        orbHalo.visible = true;
        orbHalo.position.copy(st.orbPos);
        orbHalo.quaternion.copy(camera.quaternion);
        orbHalo.scale.setScalar(r * 3.1);
        orbHaloMat.uniforms.uNow.value = st.t;
        orbHaloMat.uniforms.uPower.value = 0.92;

        // Ground shadow ring gliding underneath the Singularity
        discMesh.visible = true;
        discMesh.position.set(st.orbPos.x, gy + 0.16, st.orbPos.z);
        discMesh.scale.set(r * 4.5, r * 4.5, 1);
        discMat.uniforms.uNow.value = st.t;
        discMat.uniforms.uPower.value = 0.72;
        discMat.uniforms.uPress.value = 0.9;
        discMat.uniforms.uSlam.value = 0;

        // Tight black-hole gravitational space lensing right around the Singularity (zero full-screen smear!)
        st.lens.on = true;
        st.lens.centre.copy(st.orbPos);
        st.lens.radius = r * 1.25;
        st.lens.power = 0.95;
        st.lens.pull = 0.08;
        st.lens.reach = r * 2.4;

        st.light.x = st.orbPos.x; st.light.y = st.orbPos.y; st.light.z = st.orbPos.z;
        st.light.radius = 24;
        st.light.power = 0.95;

        // Continuous space-erasing devour + outer gravity crush along its path!
        st.devourTick += dt;
        if (st.devourTick >= 0.11) {
          st.devourTick = 0;
          let erased = 0;
          try { erased = ruin?.erase?.(st.orbPos, r * 2.15) ?? 0; } catch {}
          try { ruin?.crush?.(st.orbPos, r * 4.2, 18, 0.75); } catch {}
          try { world?.mark?.(st.orbPos.x, st.orbPos.z, r * 2.2, 0, 0.30); } catch {}
          try { onAreaHit?.(st.orbPos, r * 3.6, 3.2, st.orbDir, 'gravityOrb'); } catch {}
          try { onOrbHit?.(st.orbPos, r * 2.6, 2.8); } catch {}
          spawnGravityDust(st.orbPos, r * 2.8, 12, false);
          if (erased > 0) {
            st.shake = Math.max(st.shake, 0.65);
            say('gravityOrbDevour', { x: st.orbPos.x, y: st.orbPos.y, z: st.orbPos.z });
          }
        }

        if (st.phaseT >= st.orbFlightDur) {
          st.phase = 'orbCollapse';
          st.phaseT = 0;
          st.white = 0.34;
          st.shake = 2.1;
          st.dip = 0.62;
          st.shockPost.at.copy(st.orbPos);
          st.shockPost.r = 24;
          st.shockPost.p = 1.15;
          say('gravityOrbCollapse', { x: st.orbPos.x, y: st.orbPos.y, z: st.orbPos.z });
          try { ruin?.erase?.(st.orbPos, r * 3.4); } catch {}
          applyVerticalCrush(st.orbPos, 26 + 10 * st.charge, 32, 1.0, 1.3);
          spawnGravityDust(st.orbPos, 24, 52, true);
        }
        return { phase: 'orbFlight', charge: 1 - u, origin: st.orbPos, radius: r };
      }

      // ---- Phase: Singularity Final Spatial Collapse ----
      if (st.phase === 'orbCollapse') {
        const u = clamp01(st.phaseT / GRAV_TIME.ORB_COLLAPSE);
        const fade = 1 - smooth(0.15, 1.0, u);
        st.dark = 0.48 * fade;
        st.fov = 7.5 * Math.exp(-st.phaseT * 4.5);

        const impl = 1 - smooth(0, 0.35, u);
        orbMesh.visible = impl > 0.02;
        orbMesh.scale.setScalar((2.4 + st.charge) * impl);
        orbMat.uniforms.uPower.value = impl;

        orbHalo.visible = fade > 0.02;
        orbHalo.quaternion.copy(camera.quaternion);
        orbHalo.scale.setScalar((3.2 + 12 * u) * (0.6 + 0.4 * fade));
        orbHaloMat.uniforms.uNow.value = st.t;
        orbHaloMat.uniforms.uPower.value = fade * 0.85;

        discMesh.visible = fade > 0.02;
        discMat.uniforms.uPower.value = fade * 0.65;
        discMat.uniforms.uSlam.value = u;

        st.lens.on = fade > 0.05;
        st.lens.centre.copy(st.orbPos);
        st.lens.radius = 2.4 * (1 + u * 1.6);
        st.lens.power = 0.9 * fade;
        st.lens.pull = 0.08 * fade;
        st.lens.reach = 6.5;

        if (st.phaseT >= GRAV_TIME.ORB_COLLAPSE) {
          say('gravityEnd', {});
          resetFields();
        }
        return { phase: 'orbCollapse', charge: fade, origin: st.orbPos, radius: 16 };
      }

      return { phase: st.phase, charge: st.charge, origin: st.origin, radius: 1 };
    },
  };

  return api;
}
