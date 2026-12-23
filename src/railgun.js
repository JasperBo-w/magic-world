import * as THREE from 'three';

// 第 32 个法术 · 超电磁炮 V2（Full-Power Anime Railgun，\ 键）
// - 左键短按：瞬发「硬币超电磁炮」（95m 直线贯穿拆楼 + 3D 马赫音爆锥 + 电磁螺旋电弧，冷却 0.90s）；
// - 左键长按（0.45s–1.25s）：金属硬币弹起「叮！」闪星芒落回指尖 → 地面高压静电弧乱窜 + 双轨电磁加速器锁定 + 视角拉紧；
//   松手/蓄满后 38ms 真空切音 + 2 帧冲击帧 + FOV 后坐力爆发 → 145m 金橙白炽等离子主炮 + 6 道真实 3D 马赫锥 + 双股螺旋蓝金闪电 + 贯穿焦土沟壑与大楼洞穿！
// - 右键：瞬发 90m 蓝白高速「电磁穿甲枪」（0.55s 冷却，干净从指尖射出不穿身）。

const TAU = Math.PI * 2;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (a, b, v) => {
  const t = clamp01((v - a) / Math.max(1e-6, b - a));
  return t * t * (3 - 2 * t);
};

// ============================================================================
// 1. CUSTOM VOLUMETRIC GLSL SHADERS (Zero blobby flat circles!)
// ============================================================================

// Volumetric 3D Plasma Cylinder with true view-angle Fresnel edge falloff + supersonic FBM flow!
const PLASMA_BEAM_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNorm;
  varying vec3 vView;
  void main() {
    vUv = uv;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vNorm = normalize(normalMatrix * normal);
    vView = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }`;

const PLASMA_BEAM_FRAG = /* glsl */ `
  uniform float uNow;
  uniform float uPower;
  uniform float uMode; // 0 = Golden-Orange Railgun, 1 = Electric Cyan Lance
  uniform float uLayer; // 0 = white-hot inner core, 1 = roaring plasma sheath
  varying vec2 vUv;
  varying vec3 vNorm;
  varying vec3 vView;

  float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n2(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x),
               mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y);
  }

  void main() {
    if (uPower < 0.005) discard;
    float facing = abs(dot(normalize(vNorm), normalize(vView)));
    // Keep strong visibility even when looking straight down the barrel in 1st/3rd person!
    float vol = uLayer < 0.5 ? (0.62 + 0.38 * smoothstep(0.0, 0.45, facing)) : (0.35 + 0.65 * pow(facing, 0.95));
    float ends = smoothstep(0.0, 0.012, vUv.y) * (1.0 - smoothstep(0.96, 1.0, vUv.y));

    // Supersonic Mach-3 plasma streaks tearing downrange!
    float flow1 = n2(vec2(vUv.x * 10.0, vUv.y * 36.0 - uNow * 68.0));
    float flow2 = n2(vec2(vUv.x * 22.0 + 3.1, vUv.y * 74.0 - uNow * 95.0));
    float streaks = 0.62 + 0.38 * (flow1 * 0.65 + flow2 * 0.35);

    vec3 orangeHot = vec3(2.85, 1.28, 0.18);
    vec3 orangeEdge = vec3(2.35, 0.42, 0.06);
    vec3 cyanHot = vec3(0.42, 1.85, 2.95);
    vec3 cyanEdge = vec3(0.14, 0.72, 2.35);

    vec3 edgeCol = mix(orangeEdge, cyanEdge, uMode);
    vec3 midCol = mix(orangeHot, cyanHot, uMode);
    vec3 coreCol = vec3(3.1, 2.98, 2.72);

    vec3 col;
    float alpha;
    if (uLayer < 0.5) {
      col = mix(midCol, coreCol, smoothstep(0.25, 0.78, facing)) * (0.85 + 0.35 * streaks);
      alpha = clamp(vol * ends * uPower * 1.15, 0.0, 0.99);
    } else {
      float rib = smoothstep(0.25, 0.85, streaks);
      col = mix(edgeCol, midCol, rib * facing) * (0.78 + 0.55 * streaks);
      alpha = clamp(vol * ends * (0.36 + 0.52 * rib) * uPower, 0.0, 0.86);
    }
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(col, alpha);
  }`;

// True 3D Swept-Back Mach-Cone Vapor Shockwave Shader (Open ConeGeometry pointing downrange!)
const MACH_CONE_FRAG = /* glsl */ `
  uniform float uNow;
  uniform float uPower;
  uniform float uMode;
  varying vec2 vUv;
  varying vec3 vNorm;
  varying vec3 vView;

  float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n2(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x),
               mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y);
  }

  void main() {
    if (uPower < 0.005) discard;
    // vUv.y = 1 at sharp leading tip, 0 at swept trailing rim
    float lead = smoothstep(0.70, 0.96, vUv.y) * (1.0 - smoothstep(0.96, 1.0, vUv.y));
    float body = smoothstep(0.06, 0.92, vUv.y) * (1.0 - smoothstep(0.94, 1.0, vUv.y));
    float turb = n2(vec2(vUv.x * 16.0, vUv.y * 8.0 + uNow * 24.0));
    float fresnel = pow(1.0 - abs(dot(normalize(vNorm), normalize(vView))), 1.35);

    vec3 railCol = mix(vec3(2.4, 0.88, 0.22), vec3(0.45, 1.55, 2.75), uMode);
    vec3 rimCol = mix(vec3(3.0, 2.45, 1.65), vec3(1.85, 2.65, 3.0), uMode);
    vec3 col = mix(railCol, rimCol, lead * 0.85 + fresnel * 0.45);
    float alpha = clamp((lead * 0.95 + body * (0.22 + 0.55 * fresnel) * (0.6 + 0.5 * turb)) * uPower, 0.0, 0.88);
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(col, alpha);
  }`;

// Volumetric Electric Ribbon Shader (real 3D ribbon strips with blazing white core + electric cyan/gold aura!)
const ARC_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

const ARC_FRAG = /* glsl */ `
  uniform float uPower;
  uniform vec3 uCol;
  varying vec2 vUv;
  void main() {
    if (uPower < 0.005) discard;
    float d = abs(vUv.x - 0.5) * 2.0;
    float core = exp(-pow(d / 0.28, 2.0));
    float halo = pow(max(0.0, 1.0 - d), 1.9);
    float ends = smoothstep(0.0, 0.08, vUv.y) * (1.0 - smoothstep(0.90, 1.0, vUv.y));
    vec3 col = uCol * (halo * 0.95 + core * 1.1) + vec3(2.4, 2.5, 2.6) * core * core;
    float alpha = clamp((halo * 0.55 + core * 0.96) * ends * uPower, 0.0, 0.98);
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(col, alpha);
  }`;

// Crisp Starburst Coin Glint & Accelerator Gate Ring Shader (thin razor-sharp anime tech-magic!)
const GATE_FRAG = /* glsl */ `
  uniform float uNow;
  uniform float uPower;
  uniform float uCharge;
  varying vec2 vUv;
  void main() {
    if (uPower < 0.005) discard;
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    if (r > 1.0) discard;
    float a = atan(p.y, p.x);
    // Razor-thin segmented electromagnetic rail gate (never a thick cyan blob!)
    float thinRing = exp(-pow((r - 0.88) / 0.028, 2.0));
    float seg = smoothstep(0.12, 0.35, cos(a * 6.0 + uNow * 5.0));
    float innerTick = exp(-pow((r - 0.68) / 0.018, 2.0)) * smoothstep(0.45, 0.72, cos(a * 12.0 - uNow * 7.0));
    float crossHair = (exp(-pow(abs(p.x) / 0.02, 2.0)) + exp(-pow(abs(p.y) / 0.02, 2.0))) * step(0.55, r) * step(r, 0.95);
    vec3 col = mix(vec3(0.38, 1.55, 2.75), vec3(2.8, 1.45, 0.35), uCharge * 0.45);
    float val = thinRing * (0.45 + 0.75 * seg) + innerTick * 0.75 + crossHair * 0.65;
    float alpha = clamp(val * uPower, 0.0, 0.92);
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(col, alpha);
  }`;

const FLARE_FRAG = /* glsl */ `
  uniform float uPower;
  uniform vec3 uCol;
  varying vec2 vUv;
  void main() {
    if (uPower < 0.005) discard;
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    if (r > 1.0) discard;
    float core = exp(-r * r * 24.0);
    float hSpike = exp(-abs(p.y) * 28.0) * exp(-abs(p.x) * 3.2);
    float vSpike = exp(-abs(p.x) * 28.0) * exp(-abs(p.y) * 3.2);
    float diag = (exp(-abs(p.x - p.y) * 34.0) + exp(-abs(p.x + p.y) * 34.0)) * exp(-r * 4.5) * 0.55;
    float i = core * 1.4 + hSpike * 1.15 + vSpike * 0.95 + diag;
    vec3 col = uCol * i + vec3(2.4) * core;
    float alpha = clamp(i * uPower, 0.0, 0.98);
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(col, alpha);
  }`;

// Helper: creates a dynamic 3D camera-facing volumetric lightning ribbon strip (much thicker & brighter than 1px THREE.Line!)
function createRibbonPool(parent, count, segs, colHex) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uPower: { value: 0 }, uCol: { value: new THREE.Color(colHex) } },
    vertexShader: ARC_VERT,
    fragmentShader: ARC_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const list = [];
  for (let k = 0; k < count; k++) {
    const verts = new Float32Array(segs * 2 * 3);
    const uvs = new Float32Array(segs * 2 * 2);
    const idx = [];
    for (let i = 0; i < segs; i++) {
      const v = i / (segs - 1);
      uvs[i * 4] = 0;
      uvs[i * 4 + 1] = v;
      uvs[i * 4 + 2] = 1;
      uvs[i * 4 + 3] = v;
      if (i < segs - 1) {
        const a = i * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.renderOrder = 10;
    parent.add(mesh);
    list.push({ mesh, verts, segs });
  }
  return { list, mat };
}

function writeRibbon(ribbon, pts, width, camPos) {
  const { verts, segs } = ribbon;
  const _t = V();
  const _toCam = V();
  const _side = V();
  for (let i = 0; i < segs; i++) {
    const p = pts[i];
    const pPrev = pts[Math.max(0, i - 1)];
    const pNext = pts[Math.min(segs - 1, i + 1)];
    _t.subVectors(pNext, pPrev).normalize();
    _toCam.subVectors(camPos, p).normalize();
    _side.crossVectors(_t, _toCam);
    if (_side.lengthSq() < 1e-5) _side.set(1, 0, 0);
    else _side.normalize();
    const taper = Math.sin((i / (segs - 1)) * Math.PI);
    const hw = width * (0.35 + 0.65 * taper);
    const o = i * 6;
    verts[o] = p.x - _side.x * hw;
    verts[o + 1] = p.y - _side.y * hw;
    verts[o + 2] = p.z - _side.z * hw;
    verts[o + 3] = p.x + _side.x * hw;
    verts[o + 4] = p.y + _side.y * hw;
    verts[o + 5] = p.z + _side.z * hw;
  }
  ribbon.mesh.geometry.attributes.position.needsUpdate = true;
}

export function createRailgun({ scene, world, fx, fire, ruin, onAreaHit = null }) {
  const root = new THREE.Group();
  root.visible = false;
  scene?.add(root);

  const upAxis = V(0, 1, 0);
  const _q = new THREE.Quaternion();
  const _tmp = V();
  const _tmp2 = V();
  const _right = V();
  const _up = V();

  // ---- 1. Sculpted Detailed Arcade Coin + Crisp Anime "DING!" Star-Flare ----
  const coinGroup = new THREE.Group();
  coinGroup.visible = false;
  root.add(coinGroup);
  const coinBodyMat = new THREE.MeshStandardMaterial({
    color: 0xffd166,
    emissive: 0xff8818,
    emissiveIntensity: 1.35,
    roughness: 0.16,
    metalness: 0.94,
  });
  const coinRimMat = new THREE.MeshStandardMaterial({
    color: 0xffe9a8,
    emissive: 0xffb740,
    emissiveIntensity: 1.8,
    roughness: 0.12,
    metalness: 0.96,
  });
  const coinDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.018, 24), coinBodyMat);
  const coinRim = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.012, 8, 24), coinRimMat);
  coinRim.rotation.x = Math.PI * 0.5;
  coinGroup.add(coinDisc, coinRim);

  // Star-glint flare on coin apex & muzzle flash!
  const coinFlareMat = new THREE.ShaderMaterial({
    uniforms: { uPower: { value: 0 }, uCol: { value: new THREE.Color(1.4, 1.9, 2.8) } },
    vertexShader: ARC_VERT,
    fragmentShader: FLARE_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const coinFlare = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.3), coinFlareMat);
  coinFlare.visible = false;
  coinFlare.renderOrder = 12;
  root.add(coinFlare);

  const muzzleFlareMat = new THREE.ShaderMaterial({
    uniforms: { uPower: { value: 0 }, uCol: { value: new THREE.Color(2.6, 1.25, 0.25) } },
    vertexShader: ARC_VERT,
    fragmentShader: FLARE_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const muzzleFlare = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7), muzzleFlareMat);
  muzzleFlare.visible = false;
  muzzleFlare.renderOrder = 12;
  root.add(muzzleFlare);

  // ---- 2. Razor-Sharp Electromagnetic Accelerator Gates & Twin Parallel Rails (Charge Phase) ----
  const GATE_COUNT = 4;
  const chargeGates = [];
  const gateMat = new THREE.ShaderMaterial({
    uniforms: { uNow: { value: 0 }, uPower: { value: 0 }, uCharge: { value: 0 } },
    vertexShader: ARC_VERT,
    fragmentShader: GATE_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  for (let i = 0; i < GATE_COUNT; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.1 + i * 0.25, 1.1 + i * 0.25), gateMat);
    m.visible = false;
    m.renderOrder = 9;
    root.add(m);
    chargeGates.push(m);
  }

  // Twin parallel glowing electromagnetic rail tracks + crisp laser lock sightline
  const railTrackMat = new THREE.MeshBasicMaterial({
    color: 0x62eeff,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const railTrackGeo = new THREE.CylinderGeometry(0.018, 0.018, 1, 8, 1, true);
  railTrackGeo.translate(0, 0.5, 0);
  const railTrackL = new THREE.Mesh(railTrackGeo, railTrackMat);
  const railTrackR = new THREE.Mesh(railTrackGeo, railTrackMat);
  railTrackL.visible = false;
  railTrackR.visible = false;
  root.add(railTrackL, railTrackR);

  const sightMat = new THREE.MeshBasicMaterial({
    color: 0xffa638,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sightMesh = new THREE.Mesh(railTrackGeo, sightMat);
  sightMesh.visible = false;
  root.add(sightMesh);

  // ---- 3. Full-Power Volumetric 145m Plasma Railgun Beam (Inner Core + Roaring Plasma Sheath) ----
  const beamGroup = new THREE.Group();
  beamGroup.visible = false;
  beamGroup.frustumCulled = false;
  root.add(beamGroup);

  const coreMat = new THREE.ShaderMaterial({
    uniforms: { uNow: { value: 0 }, uPower: { value: 0 }, uMode: { value: 0 }, uLayer: { value: 0 } },
    vertexShader: PLASMA_BEAM_VERT,
    fragmentShader: PLASMA_BEAM_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const sheathMat = new THREE.ShaderMaterial({
    uniforms: { uNow: { value: 0 }, uPower: { value: 0 }, uMode: { value: 0 }, uLayer: { value: 1 } },
    vertexShader: PLASMA_BEAM_VERT,
    fragmentShader: PLASMA_BEAM_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const coreGeo = new THREE.CylinderGeometry(0.42, 0.54, 1, 18, 1, true);
  coreGeo.translate(0, 0.5, 0);
  const sheathGeo = new THREE.CylinderGeometry(1.12, 1.48, 1, 24, 1, true);
  sheathGeo.translate(0, 0.5, 0);
  const coreMesh = new THREE.Mesh(coreGeo, coreMat);
  const sheathMesh = new THREE.Mesh(sheathGeo, sheathMat);
  coreMesh.renderOrder = 10;
  sheathMesh.renderOrder = 9;
  beamGroup.add(sheathMesh, coreMesh);

  // Camera-facing golden-orange / cyan plasma ribbon down the full 145m barrel so 1st & 3rd person NEVER thin out!
  const BEAM_RIBBON_SEGS = 18;
  const beamRibbonPool = createRibbonPool(root, 1, BEAM_RIBBON_SEGS, 0xff8c1a);
  const beamRibbonPts = Array.from({ length: BEAM_RIBBON_SEGS }, () => V());

  // ---- 4. 6 True 3D Swept-Back Mach-Cone Vapor Shockwaves (Open ConeGeometry!) ----
  const CONE_COUNT = 6;
  const machConeMat = new THREE.ShaderMaterial({
    uniforms: { uNow: { value: 0 }, uPower: { value: 0 }, uMode: { value: 0 } },
    vertexShader: PLASMA_BEAM_VERT,
    fragmentShader: MACH_CONE_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  // Open cone: sharp leading tip at +Y, swept trailing vapor skirt toward -Y!
  const machConeGeo = new THREE.ConeGeometry(1.0, 2.8, 28, 1, true);
  machConeGeo.translate(0, -1.4, 0);
  const machCones = [];
  for (let i = 0; i < CONE_COUNT; i++) {
    const m = new THREE.Mesh(machConeGeo, machConeMat);
    m.visible = false;
    m.frustumCulled = false;
    m.renderOrder = 11;
    root.add(m);
    machCones.push(m);
  }

  // ---- 5. Volumetric 3D Lightning Ribbons (Helical Beam Arcs + Ground Electrostatic Discharges!) ----
  const HELIX_SEGS = 34;
  const helixPool = createRibbonPool(root, 3, HELIX_SEGS, 0x5ae8ff);
  const GROUND_ARC_SEGS = 12;
  const groundArcPool = createRibbonPool(root, 6, GROUND_ARC_SEGS, 0x48dcff);
  const helixPts = Array.from({ length: HELIX_SEGS }, () => V());
  const groundPts = Array.from({ length: GROUND_ARC_SEGS }, () => V());

  // ---- State ----
  const st = {
    phase: 'idle', // 'idle' | 'charge' | 'vacuum' | 'fire' | 'lance'
    t: 0,
    phaseT: 0,
    charge: 0,
    fullShot: false,
    origin: V(),
    dir: V(0, 0, -1),
    reach: 145,
    firedCount: 0,
    lanceCount: 0,
    shake: 0,
    fov: 0,
    dark: 0,
    white: 0,
    ink: 0,
    shockPost: { at: V(), r: 1, p: 0 },
    light: { x: 0, y: -999, z: 0, radius: 18, colour: [2.6, 1.35, 0.35], power: 0 },
    pendingOrigin: V(),
    pendingDir: V(0, 0, -1),
  };

  let sayFn = () => {};

  function hideAll() {
    root.visible = false;
    coinGroup.visible = false;
    coinFlare.visible = false;
    muzzleFlare.visible = false;
    railTrackL.visible = false;
    railTrackR.visible = false;
    sightMesh.visible = false;
    beamGroup.visible = false;
    for (const g of chargeGates) g.visible = false;
    for (const c of machCones) c.visible = false;
    for (const r of helixPool.list) r.mesh.visible = false;
    for (const r of groundArcPool.list) r.mesh.visible = false;
    for (const r of beamRibbonPool.list) r.mesh.visible = false;
    st.light.power = 0;
    st.shockPost.p = 0;
    st.ink = 0;
    st.white = 0;
    st.fov = 0;
    st.dark = 0;
  }

  function reset() {
    st.phase = 'idle';
    st.phaseT = 0;
    st.charge = 0;
    st.fullShot = false;
    st.shake = 0;
    hideAll();
  }

  function getBasis(dir) {
    _up.set(0, 1, 0);
    if (Math.abs(dir.dot(_up)) > 0.92) _up.set(1, 0, 0);
    _right.crossVectors(dir, _up).normalize();
    _up.crossVectors(_right, dir).normalize();
  }

  // Clean muzzle offset strictly IN FRONT of the outstretched fingertip & raised to shoulder height (never clipping hip!)
  function computeMuzzle(handPos, dir, out, walkerFeet = null) {
    out.copy(handPos);
    if (walkerFeet && out.y < walkerFeet.y + 1.34) out.y = walkerFeet.y + 1.34;
    return out.addScaledVector(dir, 0.72);
  }

  function executePiercingShot(muzzleOrigin, dir, full, isLance = false) {
    const reach = isLance ? 92 : full ? 145 : 95;
    const step = isLance ? 4.2 : full ? 3.2 : 4.0;
    const blastR = isLance ? 4.2 : full ? 7.6 : 5.2;
    const eraseR = isLance ? 1.4 : full ? 3.5 : 2.3;
    const power = isLance ? 3.8 : full ? 7.2 : 4.8;

    st.origin.copy(muzzleOrigin);
    st.dir.copy(dir).normalize();
    st.reach = reach;

    let bossHitOnce = false;
    let firstImpactPos = null;
    for (let d = 3.2; d <= reach; d += step) {
      _tmp.copy(st.origin).addScaledVector(st.dir, d);
      const gy = world?.ground?.(_tmp.x, _tmp.z) ?? 0;

      if (_tmp.y < gy - 5.2) {
        st.reach = d;
        try { ruin?.blast?.(V(_tmp.x, gy + 1.0, _tmp.z), blastR * 1.45, power * 1.3); } catch {}
        if (d >= 10 && world?.digs) {
          try { world.dig(_tmp.x, _tmp.z, blastR * 0.65, full ? 1.2 : 0.7); } catch {}
        }
        world?.mark?.(_tmp.x, _tmp.z, blastR * 1.15, 0, 0.95);
        if (d >= 12) try { fire?.ignite?.(_tmp.x, _tmp.z, blastR * 0.7, 0.75); } catch {}
        break;
      }

      // Punch clean cylindrical plasma tunnel straight through multi-storey buildings, towers & Colosseum walls!
      const beforeBroken = ruin?.broken ?? 0;
      try {
        if (eraseR > 0) ruin?.erase?.(_tmp, eraseR);
        ruin?.blast?.(_tmp, blastR, power);
      } catch {}
      const hitBuilding = (ruin?.broken ?? 0) > beforeBroken;
      if (hitBuilding && !firstImpactPos) firstImpactPos = _tmp.clone();

      // Carve scorched plasma trench ONLY beyond 11m (never lights grass right under player's own feet!)
      if (d >= 11 && _tmp.y - gy < 6.0) {
        world?.mark?.(_tmp.x, _tmp.z, blastR * 0.62, 0, 0.85);
        if (full && world?.digs && d % 6.4 < step) {
          try { world.dig(_tmp.x, _tmp.z, 2.4, 0.62); } catch {}
        }
        if (!isLance && hitBuilding) {
          try { fire?.ignite?.(_tmp.x, _tmp.z, blastR * 0.55, 0.72); } catch {}
        }
      }

      // Armor-piercing hit on Obsidian Titan Boss & hunt targets
      if (!bossHitOnce && onAreaHit) {
        const res = onAreaHit(_tmp, blastR * 0.9, isLance ? 4.2 : full ? 9.5 : 6.2, st.dir, isLance ? 'railgun_lance' : 'railgun');
        if (res) bossHitOnce = true;
      }

      // High-energy ionized molten sparks & blue lightning flecks spraying off the beam!
      if (fx?.spawn) {
        const sparks = hitBuilding ? (full ? 12 : 7) : (isLance ? 2 : full ? 4 : 2);
        for (let k = 0; k < sparks; k++) {
          const sp = (hitBuilding ? 9 : 5) + Math.random() * 14;
          const a = Math.random() * TAU;
          fx.spawn({
            quick: true,
            kind: 1,
            x: _tmp.x + (Math.random() - 0.5) * 1.5,
            y: _tmp.y + (Math.random() - 0.5) * 1.5,
            z: _tmp.z + (Math.random() - 0.5) * 1.5,
            vx: st.dir.x * 11 + Math.cos(a) * sp,
            vy: 1.5 + Math.random() * 8,
            vz: st.dir.z * 11 + Math.sin(a) * sp,
            life: 0.42 + Math.random() * 0.58,
            size: [hitBuilding ? 0.16 : 0.10, 0.02],
            colour: isLance ? [0.42, 0.94, 1.0] : (k % 3 === 0 ? [0.45, 0.92, 1.0] : [1.0, 0.65, 0.16]),
            grav: -10,
            drag: 0.65,
          });
        }
      }
    }

    // Orient volumetric plasma beam & 6 swept-back 3D Mach-cone shockwaves (starting >= 11m downrange!)
    _q.setFromUnitVectors(upAxis, st.dir);
    beamGroup.visible = true;
    beamGroup.position.copy(st.origin);
    beamGroup.quaternion.copy(_q);

    const coneStart = isLance ? 10 : 12;
    const coneSpan = Math.min(st.reach - 4, isLance ? 58 : 108);
    const activeCones = isLance ? 3 : CONE_COUNT;
    for (let i = 0; i < CONE_COUNT; i++) {
      const m = machCones[i];
      if (i >= activeCones) { m.visible = false; continue; }
      const dist = coneStart + (i / Math.max(1, activeCones - 1)) * Math.max(8, coneSpan - coneStart);
      m.visible = dist < st.reach;
      m.position.copy(st.origin).addScaledVector(st.dir, dist);
      m.quaternion.copy(_q);
    }

    // Muzzle starburst flare + shockwave post-distortion!
    muzzleFlare.visible = true;
    muzzleFlare.position.copy(st.origin).addScaledVector(st.dir, 0.45);
    st.shockPost.at.copy(firstImpactPos ?? _tmp.copy(st.origin).addScaledVector(st.dir, 14));
    st.shockPost.r = full ? 14 : 8;
    st.shockPost.p = isLance ? 0.45 : full ? 1.15 : 0.72;

    st.shake = isLance ? 0.85 : full ? 2.4 : 1.45;
    st.fov = isLance ? 5.5 : full ? 14.5 : 8.5;
    st.white = isLance ? 0.20 : full ? 0.62 : 0.34;
    st.light.x = st.origin.x + st.dir.x * 14;
    st.light.y = st.origin.y + st.dir.y * 14;
    st.light.z = st.origin.z + st.dir.z * 14;
    st.light.radius = full ? 42 : 24;
    st.light.colour = isLance ? [0.55, 1.55, 2.9] : [3.0, 1.45, 0.32];
    st.light.power = full ? 2.2 : 1.4;
  }

  function beginCharge(handPos, dir) {
    st.phase = 'charge';
    st.phaseT = 0;
    st.charge = 0;
    st.fullShot = false;
    computeMuzzle(handPos, dir, st.origin);
    st.dir.copy(dir).normalize();
    root.visible = true;
    coinGroup.visible = true;
    coinFlare.visible = true;
    beamGroup.visible = false;
    muzzleFlare.visible = false;
    for (const c of machCones) c.visible = false;
    sayFn('railgunCoin', { x: handPos.x, y: handPos.y, z: handPos.z });
    sayFn('railgunCharge', { x: handPos.x, y: handPos.y, z: handPos.z });
    return true;
  }

  function releaseShot(handPos, dir) {
    if (st.phase !== 'charge') return null;
    const full = st.phaseT >= 0.42;
    st.fullShot = full;
    computeMuzzle(handPos, dir, st.pendingOrigin);
    st.pendingDir.copy(dir).normalize();
    coinGroup.visible = false;
    coinFlare.visible = false;
    railTrackL.visible = false;
    railTrackR.visible = false;
    sightMesh.visible = false;
    for (const g of chargeGates) g.visible = false;
    for (const r of groundArcPool.list) r.mesh.visible = false;

    if (full) {
      // Iconic 38ms anime vacuum freeze + dark impact frame right before Mach-3 blast!
      st.phase = 'vacuum';
      st.phaseT = 0;
      st.ink = 0.85;
      st.fov = -5.5;
      sayFn('railgunFire', { full: true, x: handPos.x, y: handPos.y, z: handPos.z });
      return 'full';
    }
    st.phase = 'fire';
    st.phaseT = 0;
    st.firedCount++;
    executePiercingShot(st.pendingOrigin, st.pendingDir, false, false);
    sayFn('railgunFire', { full: false, x: handPos.x, y: handPos.y, z: handPos.z });
    return 'tap';
  }

  function fireLance(handPos, dir, walkerFeet = null) {
    st.phase = 'lance';
    st.phaseT = 0;
    st.fullShot = false;
    st.lanceCount++;
    root.visible = true;
    coinGroup.visible = false;
    coinFlare.visible = false;
    railTrackL.visible = false;
    railTrackR.visible = false;
    sightMesh.visible = false;
    for (const g of chargeGates) g.visible = false;
    for (const r of groundArcPool.list) r.mesh.visible = false;
    computeMuzzle(handPos, dir, st.pendingOrigin, walkerFeet);
    executePiercingShot(st.pendingOrigin, dir, false, true);
    sayFn('railgunLance', { x: handPos.x, y: handPos.y, z: handPos.z });
    return 'lance';
  }

  function cancel() {
    if (st.phase === 'charge') {
      sayFn('railgunCancel', {});
      reset();
    }
  }

  function update(dt, handPos, dir, camera, walkerFeet) {
    st.t += dt;
    st.phaseT += dt;
    st.shake *= Math.exp(-dt * 6.5);
    st.white *= Math.exp(-dt * 16.0);
    st.ink *= Math.exp(-dt * 32.0);
    const camPos = camera?.position ?? handPos;

    if (st.phase === 'idle') {
      st.dark *= Math.exp(-dt * 5.0);
      st.fov *= Math.exp(-dt * 8.0);
      st.shockPost.p *= Math.exp(-dt * 9.0);
      return debugState();
    }

    // ---- PHASE: CHARGE (Coin flip -> "DING!" flare -> Twin rails + Ground Electrostatic Arcs!) ----
    if (st.phase === 'charge') {
      st.charge = clamp01(st.phaseT / 1.05);
      computeMuzzle(handPos, dir, st.origin);
      st.dir.copy(dir).normalize();
      getBasis(st.dir);

      st.dark = 0.42 * smooth(0.15, 0.95, st.charge);
      st.fov = -4.2 * smooth(0.0, 1.0, st.charge);

      // 1. Coin Flip Physics: arcs 0.48m upward in first 0.28s, lands vibrating on outstretched thumb!
      const flipU = clamp01(st.phaseT / 0.28);
      const coinArc = Math.sin(flipU * Math.PI) * 0.48;
      coinGroup.visible = true;
      coinGroup.position.copy(handPos).addScaledVector(st.dir, 0.28);
      coinGroup.position.y += 0.08 + coinArc + Math.sin(st.t * 34) * 0.012 * st.charge;
      coinGroup.rotation.set(st.t * (flipU < 1 ? 38 : 16), st.t * 5, Math.PI * 0.5);
      coinBodyMat.emissiveIntensity = 1.4 + st.charge * 3.4;

      // Iconic anime "DING!" star-flare peaks at coin apex (0.14s) and glows softly at full charge!
      const dingPeak = Math.exp(-Math.pow((st.phaseT - 0.14) / 0.09, 2));
      coinFlare.visible = true;
      coinFlare.position.copy(coinGroup.position);
      coinFlare.lookAt(camPos);
      coinFlare.scale.setScalar(0.65 + dingPeak * 1.15 + st.charge * 0.45);
      coinFlareMat.uniforms.uPower.value = Math.max(dingPeak * 1.1, st.charge * 0.65);

      // 2. 4 Razor-Thin Electromagnetic Accelerator Gates aligned forward along the rail
      gateMat.uniforms.uNow.value = st.t;
      gateMat.uniforms.uPower.value = 0.35 + 0.65 * st.charge;
      gateMat.uniforms.uCharge.value = st.charge;
      for (let i = 0; i < GATE_COUNT; i++) {
        const g = chargeGates[i];
        g.visible = true;
        const dist = 0.85 + i * 1.65 * (0.45 + 0.55 * st.charge);
        g.position.copy(st.origin).addScaledVector(st.dir, dist);
        g.lookAt(_tmp2.copy(g.position).add(st.dir));
        g.rotation.z = st.t * (i % 2 ? 3.8 : -4.6) + i;
        g.scale.setScalar(0.55 + st.charge * 0.55 - i * 0.06);
      }

      // 3. Twin Parallel Glowing Electromagnetic Rail Tracks + Crisp Target Sightline
      _q.setFromUnitVectors(upAxis, st.dir);
      const railOffset = 0.36;
      const railLen = 2.8 + st.charge * 4.8;
      railTrackL.visible = true;
      railTrackR.visible = true;
      railTrackL.position.copy(st.origin).addScaledVector(_right, -railOffset);
      railTrackR.position.copy(st.origin).addScaledVector(_right, railOffset);
      railTrackL.quaternion.copy(_q);
      railTrackR.quaternion.copy(_q);
      railTrackL.scale.set(1 + st.charge * 1.1, railLen, 1 + st.charge * 1.1);
      railTrackR.scale.set(1 + st.charge * 1.1, railLen, 1 + st.charge * 1.1);
      railTrackMat.opacity = 0.35 + 0.58 * st.charge;

      sightMesh.visible = true;
      sightMesh.position.copy(st.origin);
      sightMesh.quaternion.copy(_q);
      sightMesh.scale.set(0.85 + st.charge * 0.8, 120, 0.85 + st.charge * 0.8);
      sightMat.opacity = 0.22 + 0.52 * st.charge;

      // 4. 6 Volumetric Ground Electrostatic Discharge Ribbons crackling around the player!
      groundArcPool.mat.uniforms.uPower.value = 0.45 + 0.55 * st.charge;
      const feet = walkerFeet ?? handPos;
      for (let k = 0; k < groundArcPool.list.length; k++) {
        const rib = groundArcPool.list[k];
        rib.mesh.visible = true;
        const ang = (k / groundArcPool.list.length) * TAU + Math.floor(st.t * 14 + k * 2.1) * 0.72;
        const rad = 1.6 + (k % 3) * 1.35 + st.charge * 1.8;
        const gx = feet.x + Math.cos(ang) * rad;
        const gz = feet.z + Math.sin(ang) * rad;
        const gy = (world?.ground?.(gx, gz) ?? feet.y) + 0.08;
        for (let i = 0; i < GROUND_ARC_SEGS; i++) {
          const u = i / (GROUND_ARC_SEGS - 1);
          const jit = Math.sin(u * Math.PI) * (0.28 + 0.22 * st.charge);
          const seed = Math.floor(st.t * 22) * 17.3 + k * 31.7 + i * 7.1;
          const jx = Math.sin(seed) * jit;
          const jy = Math.cos(seed * 1.3) * jit;
          const jz = Math.sin(seed * 1.7) * jit;
          groundPts[i].set(
            handPos.x + (gx - handPos.x) * u + jx,
            handPos.y + (gy - handPos.y) * u + jy,
            handPos.z + (gz - handPos.z) * u + jz,
          );
        }
        writeRibbon(rib, groundPts, 0.065 + st.charge * 0.045, camPos);
      }

      // Live blue-white electrostatic sparks peeling off arm & ground
      if (fx?.spawn && Math.random() < 0.85) {
        fx.spawn({
          quick: true, kind: 1,
          x: st.origin.x + (Math.random() - 0.5) * 0.6,
          y: st.origin.y + (Math.random() - 0.5) * 0.6,
          z: st.origin.z + (Math.random() - 0.5) * 0.6,
          vx: st.dir.x * 6 + (Math.random() - 0.5) * 5,
          vy: 1.0 + Math.random() * 3.5,
          vz: st.dir.z * 6 + (Math.random() - 0.5) * 5,
          life: 0.24, size: [0.065, 0.015], colour: [0.42, 0.94, 1.0], grav: 0, drag: 2.2,
        });
      }

      st.light.x = st.origin.x;
      st.light.y = st.origin.y;
      st.light.z = st.origin.z;
      st.light.radius = 16 + st.charge * 12;
      st.light.colour = [0.52, 1.45, 2.75];
      st.light.power = 0.85 + st.charge * 1.15;
      return debugState();
    }

    // ---- PHASE: 38ms ANIME VACUUM IMPACT FREEZE ----
    if (st.phase === 'vacuum') {
      st.ink = 1.0;
      st.dark = 0.55;
      if (st.phaseT >= 0.042) {
        st.phase = 'fire';
        st.phaseT = 0;
        st.ink = 0; // Crisp cutoff so post.ink turns cleanly off the instant the full-color golden Railgun erupts!
        st.firedCount++;
        executePiercingShot(st.pendingOrigin, st.pendingDir, true, false);
      }
      return debugState();
    }

    // ---- PHASE: FIRE / LANCE (Blazing 145m Volumetric Plasma Beam + 3D Mach Cones + Helical Ribbons!) ----
    if (st.phase === 'fire' || st.phase === 'lance') {
      const isLance = st.phase === 'lance';
      const dur = isLance ? 0.44 : st.fullShot ? 1.18 : 0.72;
      const u = clamp01(st.phaseT / dur);
      const fade = Math.pow(1 - u, 1.42);
      const snap = u < 0.06 ? 0.65 + (u / 0.06) * 0.55 : 1.0;

      st.ink = 0;
      st.dark = (st.fullShot ? 0.46 : 0.20) * fade;
      st.fov *= Math.exp(-dt * 5.8);
      st.shockPost.p *= Math.exp(-dt * 4.2);
      st.shockPost.r += dt * (st.fullShot ? 52 : 34);

      // Volumetric Dual-Layer Beam Scale + Camera-Facing Core Ribbon
      const baseW = isLance ? 0.52 : st.fullShot ? 1.48 : 1.02;
      const curW = baseW * snap * (0.28 + 0.72 * fade);
      beamGroup.visible = true;
      beamGroup.scale.set(curW, st.reach, curW);

      const mainRib = beamRibbonPool.list[0];
      mainRib.mesh.visible = true;
      beamRibbonPool.mat.uniforms.uPower.value = fade * 0.96;
      beamRibbonPool.mat.uniforms.uCol.value.setHex(isLance ? 0x3ee8ff : 0xff7b14);
      for (let i = 0; i < BEAM_RIBBON_SEGS; i++) {
        const d = (i / (BEAM_RIBBON_SEGS - 1)) * st.reach;
        beamRibbonPts[i].copy(st.origin).addScaledVector(st.dir, d);
      }
      writeRibbon(mainRib, beamRibbonPts, (isLance ? 0.65 : st.fullShot ? 1.85 : 1.25) * snap * (0.3 + 0.7 * fade), camPos);

      coreMat.uniforms.uNow.value = st.t;
      coreMat.uniforms.uPower.value = fade * 1.05;
      coreMat.uniforms.uMode.value = isLance ? 1.0 : 0.0;
      sheathMat.uniforms.uNow.value = st.t;
      sheathMat.uniforms.uPower.value = fade * 0.95;
      sheathMat.uniforms.uMode.value = isLance ? 1.0 : 0.0;

      // Muzzle Starburst Flare (crisp compact starburst right at muzzle so beam & 3D Mach cones stay razor-clear!)
      muzzleFlare.visible = fade > 0.12;
      muzzleFlare.lookAt(camPos);
      muzzleFlare.scale.setScalar((isLance ? 0.45 : st.fullShot ? 0.85 : 0.65) * (0.65 + 0.35 * fade));
      muzzleFlareMat.uniforms.uPower.value = fade * fade * 0.85;
      muzzleFlareMat.uniforms.uCol.value.setRGB(
        isLance ? 0.45 : 2.8,
        isLance ? 1.65 : 1.35,
        isLance ? 3.0 : 0.35,
      );

      // 6 True 3D Swept-Back Mach-Cone Vapor Shockwaves expanding & rushing downrange!
      machConeMat.uniforms.uNow.value = st.t;
      machConeMat.uniforms.uPower.value = fade * 0.92;
      machConeMat.uniforms.uMode.value = isLance ? 1.0 : 0.0;
      for (let i = 0; i < CONE_COUNT; i++) {
        const m = machCones[i];
        if (!m.visible) continue;
        const rad = (isLance ? 1.1 : st.fullShot ? 3.1 : 2.1) * (0.48 + 0.95 * Math.pow(u, 0.55)) * (1 - i * 0.06);
        const len = (isLance ? 1.3 : st.fullShot ? 2.4 : 1.8) * (0.75 + 0.45 * u);
        m.scale.set(rad, len, rad);
      }

      // 3 Volumetric 3D Helical Lightning Ribbons spiraling down the entire 145m barrel!
      getBasis(st.dir);
      helixPool.mat.uniforms.uPower.value = fade * 0.95;
      helixPool.mat.uniforms.uCol.value.setHex(isLance ? 0x58efff : 0x62e8ff);
      const helixLen = Math.min(st.reach, isLance ? 80 : 128);
      for (let k = 0; k < helixPool.list.length; k++) {
        const rib = helixPool.list[k];
        rib.mesh.visible = true;
        const spinDir = k % 2 === 0 ? 1 : -1;
        const phase = st.t * 28 * spinDir + k * (TAU / 3);
        const baseRad = (isLance ? 0.55 : st.fullShot ? 1.45 : 0.95) * (0.45 + 0.55 * fade);
        for (let i = 0; i < HELIX_SEGS; i++) {
          const frac = i / (HELIX_SEGS - 1);
          const dist = frac * helixLen;
          const ang = frac * 22 * spinDir + phase;
          const jit = (0.18 + 0.24 * Math.sin(frac * 45 + st.t * 40 + k * 7)) * baseRad;
          const r = baseRad * (0.45 + 0.55 * Math.sin(frac * Math.PI)) + jit;
          helixPts[i].set(
            st.origin.x + st.dir.x * dist + (_right.x * Math.cos(ang) + _up.x * Math.sin(ang)) * r,
            st.origin.y + st.dir.y * dist + (_right.y * Math.cos(ang) + _up.y * Math.sin(ang)) * r,
            st.origin.z + st.dir.z * dist + (_right.z * Math.cos(ang) + _up.z * Math.sin(ang)) * r,
          );
        }
        writeRibbon(rib, helixPts, (isLance ? 0.14 : st.fullShot ? 0.28 : 0.20) * (0.4 + 0.6 * fade), camPos);
      }

      st.light.power = (st.fullShot ? 2.2 : 1.35) * fade;

      if (st.phaseT >= dur) {
        st.phase = 'idle';
        st.phaseT = 0;
        st.charge = 0;
        hideAll();
      }
      return debugState();
    }

    return debugState();
  }

  function debugState() {
    return {
      phase: st.phase,
      charge: +st.charge.toFixed(3),
      fullShot: st.fullShot,
      reach: +st.reach.toFixed(1),
      firedCount: st.firedCount,
      lanceCount: st.lanceCount,
      beamVisible: beamGroup.visible,
    };
  }

  return {
    get active() { return st.phase !== 'idle'; },
    get phase() { return st.phase; },
    get charge() { return st.charge; },
    get canAutoFire() { return st.phase === 'charge' && st.phaseT >= 1.22; },
    get shake() { return st.shake; },
    get fov() { return st.fov; },
    get dark() { return st.dark; },
    get white() { return st.white; },
    get ink() { return st.ink; },
    get shockPost() { return st.shockPost; },
    get light() { return st.light; },
    get gesture() {
      if (st.phase === 'charge' || st.phase === 'vacuum') return 'railgunCharge';
      if (st.phase === 'fire' || st.phase === 'lance') return 'railgunFire';
      return 'railgunIdle';
    },
    get debug() { return debugState(); },
    set say(fn) { sayFn = typeof fn === 'function' ? fn : () => {}; },
    beginCharge,
    releaseShot,
    fireLance,
    cancel,
    reset,
    update,
  };
}
