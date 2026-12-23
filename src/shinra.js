import * as THREE from 'three';

// 神罗天征 / 超·神罗天征（Shinra Tensei — 佩恩·天道）：
// - 短按（< 0.55s 松手）：瞬发「神罗天征」，以自身为中心爆开半径 24m 的透明折光引力斥力波，瞬间震碎并掀飞周围建筑与碎石；
// - 长按（>= 0.55s）：浮空升天进入「超·神罗天征」，周身展开轮回眼引力涟漪，真空倒吸凝压后爆发 54m 灭世球形斥力穹顶，
//   沿冲击波前锋逐圈向外碾碎大片建筑、压出佩恩木叶式碗状环形巨坑，再柔和降落并无缝交还镜头。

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

const SHINRA_TIME = Object.freeze({
  SUPER_HOLD: 0.55,
  FULL_CHARGE: 1.80,
  AUTO_RELEASE: 2.45,
  PULSE_DUR: 0.92,
  COMPRESS: 0.48,
  PUSH: 1.75,
  DESCEND: 1.55,
});

const SHELL_VERT = /* glsl */ `
  uniform float uNow;
  uniform float uRipple;
  varying vec3 vN;
  varying vec3 vV;
  varying vec3 vLocal;
  void main() {
    float wave = sin(position.y * 16.0 - uNow * 24.0) * 0.018 * uRipple
               + sin(length(position.xz) * 20.0 - uNow * 30.0) * 0.014 * uRipple;
    vec3 p = position + normal * wave;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vN = normalize(normalMatrix * normal);
    vV = normalize(-mv.xyz);
    vLocal = position;
    gl_Position = projectionMatrix * mv;
  }`;

// Translucent refractive gravitational shock dome: crisp silver-violet Rinnegan interference ripples + blinding white leading rim!
const SHELL_FRAG = /* glsl */ `
  uniform float uNow;
  uniform float uPower;
  uniform float uLayer;
  varying vec3 vN;
  varying vec3 vV;
  varying vec3 vLocal;
  void main() {
    if (uPower < 0.002) discard;
    float ndv = abs(dot(normalize(vN), normalize(vV)));
    float rim = pow(1.0 - ndv, 2.05);
    float crispRim = pow(1.0 - ndv, 4.6);
    float rings = pow(0.5 + 0.5 * sin(vLocal.y * (18.0 + uLayer * 6.0) - uNow * 22.0 + uLayer * 1.7), 4.0);
    float meridian = pow(0.5 + 0.5 * sin(atan(vLocal.z, vLocal.x) * 12.0 + uNow * 6.0), 6.0);
    vec3 silver = vec3(0.84, 0.88, 1.0);
    vec3 rinne = vec3(0.64, 0.54, 0.98);
    vec3 col = mix(rinne, silver, clamp(rim * 0.8 + rings * 0.35, 0.0, 1.0));
    col += vec3(1.0, 0.99, 1.0) * (crispRim * 1.8 + rings * rim * 0.85 + meridian * rim * 0.45);
    float alpha = clamp((0.03 + rim * 0.62 + crispRim * 0.42 + rings * rim * 0.28) * uPower, 0.0, 0.92);
    gl_FragColor = vec4(col * (1.1 + crispRim * 1.2), alpha);
  }`;

const RINNE_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

// Concentric Rinnegan ripple rings (used under levitating caster and as ground gravity wave)
const RINNE_FRAG = /* glsl */ `
  uniform float uNow;
  uniform float uPower;
  uniform float uSpeed;
  uniform float uMode;
  varying vec2 vUv;
  void main() {
    vec2 q = (vUv - 0.5) * 2.0;
    float r = length(q);
    if (r > 1.0 || uPower < 0.002) discard;
    float a = atan(q.y, q.x);
    float phase = r * 26.0 - uNow * uSpeed;
    float concentric = pow(max(0.0, sin(phase)), 12.0);
    float outer = exp(-pow((r - 0.93) * 24.0, 2.0));
    float inner = exp(-pow((r - 0.55) * 22.0, 2.0)) * 0.65;
    float shimmer = 0.78 + 0.22 * sin(a * 6.0 + uNow * 8.0);
    float mask = smoothstep(0.06, 0.22, r) * (1.0 - smoothstep(0.95, 1.0, r));
    float I = (concentric * 0.78 * mask + outer * 1.45 + inner * (1.0 - uMode * 0.5)) * shimmer;
    vec3 col = mix(vec3(0.62, 0.52, 0.98), vec3(0.96, 0.97, 1.0), clamp(outer * 0.75 + concentric * 0.45, 0.0, 1.0));
    gl_FragColor = vec4(col * I * uPower * 1.3, clamp(I * uPower * 0.88, 0.0, 0.94));
  }`;

const CORE_FRAG = /* glsl */ `
  uniform float uNow;
  uniform float uPower;
  varying vec3 vN;
  varying vec3 vV;
  varying vec3 vLocal;
  void main() {
    if (uPower < 0.002) discard;
    float ndv = abs(dot(normalize(vN), normalize(vV)));
    float rim = pow(1.0 - ndv, 1.8);
    float pulse = 0.75 + 0.25 * sin(uNow * 34.0 + vLocal.y * 14.0);
    vec3 col = mix(vec3(0.45, 0.35, 0.92), vec3(1.0, 0.99, 1.0), clamp(rim * 0.85 + 0.25, 0.0, 1.0));
    gl_FragColor = vec4(col * (1.45 * pulse), clamp((0.35 + rim * 0.65) * uPower, 0.0, 0.96));
  }`;

export function createShinra({ scene, world, fx, fire, ruin, walker, onAreaHit, onOrbHit }) {
  let say = () => {};

  const root = new THREE.Group();
  root.visible = false;
  scene.add(root);

  // --- 1. 3 Layered Refractive Gravitational Shock Domes ---
  const sphereGeo = new THREE.SphereGeometry(1, 36, 24);
  const domes = [
    { scaleMult: 1.0, layer: 0, alpha: 0.95 },
    { scaleMult: 0.84, layer: 1, alpha: 0.68 },
    { scaleMult: 0.66, layer: 2, alpha: 0.48 },
  ].map((cfg) => {
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uNow: { value: 0 },
        uPower: { value: 0 },
        uRipple: { value: 1 },
        uLayer: { value: cfg.layer },
      },
      vertexShader: SHELL_VERT,
      fragmentShader: SHELL_FRAG,
    });
    const mesh = new THREE.Mesh(sphereGeo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 8;
    mesh.visible = false;
    root.add(mesh);
    return { mesh, mat, cfg };
  });

  // --- 2. Compressed Gravitational Core (during compress beat before release) ---
  const coreMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uNow: { value: 0 },
      uPower: { value: 0 },
      uRipple: { value: 1.4 },
    },
    vertexShader: SHELL_VERT,
    fragmentShader: CORE_FRAG,
  });
  const coreMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), coreMat);
  coreMesh.frustumCulled = false;
  coreMesh.visible = false;
  coreMesh.renderOrder = 9;
  root.add(coreMesh);

  // --- 3. Rinnegan Halo Rings (vertical behind caster + ground gravity ripple) ---
  const planeGeo = new THREE.PlaneGeometry(1, 1);
  const groundRippleMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uNow: { value: 0 },
      uPower: { value: 0 },
      uSpeed: { value: 10 },
      uMode: { value: 0 },
    },
    vertexShader: RINNE_VERT,
    fragmentShader: RINNE_FRAG,
  });
  const groundRipple = new THREE.Mesh(planeGeo, groundRippleMat);
  groundRipple.rotation.x = -Math.PI / 2;
  groundRipple.frustumCulled = false;
  groundRipple.visible = false;
  root.add(groundRipple);

  const haloMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uNow: { value: 0 },
      uPower: { value: 0 },
      uSpeed: { value: -12 },
      uMode: { value: 1 },
    },
    vertexShader: RINNE_VERT,
    fragmentShader: RINNE_FRAG,
  });
  const casterHalo = new THREE.Mesh(planeGeo, haloMat);
  casterHalo.frustumCulled = false;
  casterHalo.visible = false;
  casterHalo.renderOrder = 7;
  root.add(casterHalo);

  // --- 4. 5 Staggered Ground Air-Pressure Shock Rings ---
  const shockRingGeo = new THREE.RingGeometry(0.84, 1.0, 56);
  const shockRings = [0, 0.08, 0.19, 0.34, 0.52].map((delay, i) => {
    const mat = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? 0xf2f0ff : 0x9b86ff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(shockRingGeo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.frustumCulled = false;
    mesh.visible = false;
    root.add(mesh);
    return { mesh, mat, delay, span: 1.05 + i * 0.2 };
  });

  // --- Runtime State ---
  const state = {
    active: false,
    mode: 'none', // none | pulse | super
    phase: 'idle', // idle | gather | pulse | compress | push | descend
    t: 0,
    phaseT: 0,
    charge: 0,
    scale: 1,
    locked: false,
    struck: false,
    dark: 0,
    shake: 0,
    white: 0,
    heat: 0,
    fov: 0,
    audioTick: 0,
    waveStage: 0,
    origin: V(),
    baseGround: 0,
    altitude: 0,
    peakAltitude: 13.5,
    craterDepth: 0,
    blastCount: 0,
  };

  const view = { eye: V(), target: V(), k: 0 };
  const camStartEye = V(), camStartTarget = V(), camAnchorEye = V(), camDesiredEye = V(), camDesiredTarget = V();
  const baseFwd = V(0, 0, -1), baseSide = V(1, 0, 0), tmpDir = V();
  let camBlend = 0;

  const shockPost = { at: V(), r: 4, p: 0 };
  const pressureLens = { on: false, centre: V(), radius: 4, power: 0 };
  const post = { on: false, centre: V(), radius: 12, power: 0, time: 0, warp: 0, glow: 0 };
  const light = { x: 0, y: -999, z: 0, radius: 1, power: 0, colour: [0.8, 0.76, 1.0] };

  function hideAll() {
    root.visible = false;
    coreMesh.visible = false;
    groundRipple.visible = false;
    casterHalo.visible = false;
    for (const d of domes) d.mesh.visible = false;
    for (const r of shockRings) r.mesh.visible = false;
  }

  function releaseAloft() {
    if (walker && walker.aloft != null) {
      walker.aloft = null;
      walker.vel.y = 0;
    }
  }

  function finish(natural) {
    const wasActive = state.active;
    hideAll();
    releaseAloft();
    state.active = false;
    state.mode = 'none';
    state.phase = 'idle';
    state.t = 0;
    state.phaseT = 0;
    state.charge = 0;
    state.locked = false;
    state.struck = false;
    state.dark = 0;
    state.shake = 0;
    state.white = 0;
    state.heat = 0;
    state.fov = 0;
    state.altitude = 0;
    state.waveStage = 0;
    view.k = 0;
    camBlend = 0;
    shockPost.p = 0;
    pressureLens.on = false;
    pressureLens.power = 0;
    post.on = false;
    post.power = 0;
    light.power = 0;
    if (wasActive && !natural) {
      say('shinraCancel');
    }
  }

  function spawnPushDustRing(cx, cz, radius, count, speed) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * TAU;
      const r = radius * (0.85 + 0.3 * Math.random());
      const px = cx + Math.cos(a) * r;
      const pz = cz + Math.sin(a) * r;
      const py = Math.max(world.ground(px, pz), world.water);
      fx.spawn({
        kind: 2,
        x: px,
        y: py + 0.5 + Math.random() * 1.4,
        z: pz,
        vx: Math.cos(a) * speed * (0.7 + 0.6 * Math.random()),
        vy: 1.6 + 4.8 * Math.random(),
        vz: Math.sin(a) * speed * (0.7 + 0.6 * Math.random()),
        life: 1.4 + 1.4 * Math.random(),
        size: [1.3, 4.4],
        colour: i % 3 === 0 ? [0.76, 0.74, 0.84] : [0.54, 0.46, 0.38],
        alpha: 0.42,
        drag: 1.15,
        wind: 0.35,
      });
    }
    for (let i = 0; i < Math.floor(count * 0.6); i++) {
      const a = Math.random() * TAU;
      const px = cx + Math.cos(a) * radius;
      const pz = cz + Math.sin(a) * radius;
      const py = Math.max(world.ground(px, pz), world.water);
      fx.spawn({
        kind: 5,
        x: px,
        y: py + 0.7 + Math.random() * 3.5,
        z: pz,
        vx: Math.cos(a) * (speed * 1.8),
        vy: 0.4 + 2.2 * Math.random(),
        vz: Math.sin(a) * (speed * 1.8),
        life: 0.28 + 0.28 * Math.random(),
        size: [0.036, 0.036],
        colour: i % 2 === 0 ? [0.95, 0.94, 1.0] : [0.72, 0.64, 1.0],
        alpha: 0.88,
        rot: 32 + 28 * Math.random(),
      });
    }
  }

  function triggerInstantPulse() {
    const cx = state.origin.x;
    const cz = state.origin.z;
    const cy = Math.max(world.ground(cx, cz), world.water);
    const p = V(cx, cy + 1.2, cz);

    state.mode = 'pulse';
    state.phase = 'pulse';
    state.phaseT = 0;
    state.scale = 0.85;
    state.struck = true;
    state.locked = false;
    state.white = 0.24;
    state.shake = 1.65;
    shockPost.at.copy(p);
    shockPost.r = 2.0;
    shockPost.p = 0.95;

    say('shinraPulse', { x: cx, y: cy, z: cz });

    try {
      ruin?.blast?.(p, 22, 4.8);
      state.blastCount++;
      ruin?.heave?.(cx, cz, 14, { sods: 28, clods: 68, power: 1.55, up: 1.15 });
      if (world.digs) {
        const before = world.ground(cx, cz);
        world.dig(cx, cz, 9.5, 1.25);
        state.craterDepth = +(before - world.ground(cx, cz)).toFixed(3);
      }
      for (let t = 1; t < world.trees.length; t++) {
        const tree = world.trees[t];
        if (Math.hypot(tree.x - cx, tree.z - cz) < 26) {
          tree.shake = 1;
          tree.frost = Math.max(0, tree.frost - 0.8);
          world.treeChanged(tree);
        }
      }
      onOrbHit?.(p, 22, 3.6);
      onAreaHit?.(p, 24, 4.8, V(0, 0.4, 0), 'shinra');
    } catch (err) {
      console.error('shinra pulse:', err);
    }

    spawnPushDustRing(cx, cz, 5.5, 65, 22);
    spawnPushDustRing(cx, cz, 12, 55, 18);
  }

  function triggerSuperPushMain() {
    const cx = state.origin.x;
    const cz = state.origin.z;
    const cy = Math.max(world.ground(cx, cz), world.water);
    const sc = state.scale;
    const center = V(cx, cy + 1.5, cz);

    state.struck = true;
    state.waveStage = 0;
    state.white = 0.46;
    state.shake = 3.1;
    state.heat = 0.5;
    shockPost.at.set(cx, cy + state.altitude * 0.55, cz);
    shockPost.r = 2.5;
    shockPost.p = 1.45;

    say('shinraSuperPush', { x: cx, y: cy + state.altitude, z: cz });

    const step = (label, fn) => {
      try { fn(); }
      catch (err) { console.error(`shinra ${label}:`, err); }
    };

    // 1. Pain's Konoha-style giant wide bowl crater directly beneath the caster!
    step('dig', () => {
      if (world.digs) {
        const before = world.ground(cx, cz);
        world.dig(cx, cz, 25 * sc, 4.6 * sc);
        const after = world.ground(cx, cz);
        state.craterDepth = +(before - after).toFixed(3);
      }
    });

    // 2. Massive central repulsive blast + turf heave
    step('blast', () => {
      ruin?.blast?.(center, 26 * sc, 6.8 * sc);
      state.blastCount++;
      ruin?.heave?.(cx, cz, 22 * sc, { sods: 76, clods: 170, power: 2.35 * sc, up: 1.5 });
    });

    // 3. Quench/scorch ring, shatter frost, shake all trees in 54m radius
    step('world', () => {
      fire?.quench?.(cx, cz, 36 * sc);
      for (let t = 1; t < world.trees.length; t++) {
        const tree = world.trees[t];
        const dist = Math.hypot(tree.x - cx, tree.z - cz);
        if (dist < 54 * sc) {
          tree.shake = 1;
          tree.frost = 0;
          world.treeChanged(tree);
        }
      }
      onOrbHit?.(center, 36 * sc, 5.2 * sc);
      onAreaHit?.(center, 44 * sc, 7.5 * sc, V(0, 0.35, 0), 'shinra');
    });

    spawnPushDustRing(cx, cz, 6 * sc, 90, 32 * sc);
    for (let i = 0; i < 160; i++) {
      const a = Math.random() * TAU;
      const elev = Math.random();
      const sp = (14 + 40 * Math.random()) * sc;
      fx.spawn({
        kind: 1,
        x: cx + Math.cos(a) * 3,
        y: cy + state.altitude * 0.4 + Math.random() * 4,
        z: cz + Math.sin(a) * 3,
        vx: Math.cos(a) * sp * (1 - elev * 0.35),
        vy: 3 + elev * 16,
        vz: Math.sin(a) * sp * (1 - elev * 0.35),
        life: 0.45 + 0.75 * Math.random(),
        size: [0.085, 0.016],
        colour: i % 2 === 0 ? [0.95, 0.94, 1.0] : [0.68, 0.58, 1.0],
        grav: -10,
        drag: 0.55,
      });
    }
  }

  // Sweeping concentric destruction waves radiating outward from r = 15m -> 25m -> 35m -> 43m!
  function triggerSweepingWave(stage) {
    const cx = state.origin.x;
    const cz = state.origin.z;
    const sc = state.scale;
    const ringRadii = [15.5, 24.5, 33.5, 42.0];
    const counts = [6, 8, 8, 8];
    const r = (ringRadii[stage] ?? 36) * sc;
    const n = counts[stage] ?? 6;
    const power = (5.8 - stage * 0.85) * sc;
    const blastR = (13.5 + stage * 1.4) * sc;

    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + stage * 0.38;
      const sx = cx + Math.cos(a) * r;
      const sz = cz + Math.sin(a) * r;
      const sy = Math.max(world.ground(sx, sz), world.water);
      try {
        ruin?.blast?.(V(sx, sy + 1.0, sz), blastR, power);
        state.blastCount++;
        if (stage <= 1 && i % 2 === 0 && world.digs) {
          world.dig(sx, sz, 6.5 * sc, 1.35 * sc);
        }
        if (i % 2 === 0) {
          ruin?.heave?.(sx, sz, 7.5 * sc, { sods: 10, clods: 24, power: 1.45 * sc, up: 1.25 });
        }
      } catch (err) {
        console.error('shinra wave:', err);
      }
    }

    say('shinraWave', { stage, x: cx, y: state.baseGround, z: cz });
    state.shake = Math.max(state.shake, 1.8 - stage * 0.28);
    spawnPushDustRing(cx, cz, r, 68, (26 - stage * 3) * sc);
  }

  return {
    get active() { return state.active; },
    get phase() { return state.phase; },
    get mode() { return state.mode; },
    get charge() { return state.charge; },
    get isSuperReady() { return state.active && state.phase === 'gather' && state.t >= SHINRA_TIME.SUPER_HOLD; },
    get canAutoRelease() { return state.active && state.phase === 'gather' && state.t >= SHINRA_TIME.AUTO_RELEASE; },
    get blocking() { return state.active && (state.phase === 'compress' || state.phase === 'push' || state.phase === 'descend'); },
    get locked() { return state.locked; },
    get dark() { return state.dark; },
    get shake() { return state.shake; },
    get white() { return state.white; },
    get heat() { return state.heat; },
    get fov() { return state.fov; },
    get view() { return view; },
    get post() { return post; },
    get shockPost() { return shockPost; },
    get pressureLens() { return pressureLens; },
    get light() { return light; },
    get gesture() {
      if (!state.active) return 'shinraIdle';
      if (state.phase === 'gather' || state.phase === 'compress') return 'shinraCharge';
      if (state.phase === 'pulse' || state.phase === 'push') return 'shinraPush';
      return 'shinraIdle';
    },
    get debug() {
      return {
        active: state.active,
        mode: state.mode,
        phase: state.phase,
        t: +state.t.toFixed(2),
        phaseT: +state.phaseT.toFixed(2),
        charge: +state.charge.toFixed(2),
        altitude: +state.altitude.toFixed(2),
        scale: +state.scale.toFixed(2),
        struck: state.struck,
        locked: state.locked,
        viewK: +view.k.toFixed(3),
        craterDepth: state.craterDepth,
        blastCount: state.blastCount,
      };
    },
    set say(fn) { say = typeof fn === 'function' ? fn : () => {}; },

    begin(feetPos, camera) {
      finish(true);
      const gy = Math.max(world.ground(feetPos.x, feetPos.z), world.water);
      const startY = Math.max(feetPos.y, gy);
      state.active = true;
      state.mode = 'none';
      state.phase = 'gather';
      state.t = 0;
      state.phaseT = 0;
      state.charge = 0;
      state.scale = 1;
      state.struck = false;
      state.locked = false;
      state.altitude = 0;
      state.craterDepth = 0;
      state.blastCount = 0;
      state.waveStage = 0;
      state.audioTick = 0;
      state.origin.set(feetPos.x, startY, feetPos.z);
      state.baseGround = startY;

      root.position.set(feetPos.x, startY, feetPos.z);
      root.visible = true;
      groundRipple.visible = true;
      casterHalo.visible = true;

      if (camera) {
        camStartEye.copy(camera.position);
        camera.getWorldDirection(tmpDir);
        baseFwd.set(tmpDir.x, 0, tmpDir.z);
        if (baseFwd.lengthSq() < 1e-5) baseFwd.set(0, 0, -1);
        else baseFwd.normalize();
        baseSide.set(-baseFwd.z, 0, baseFwd.x);
        camStartTarget.copy(camera.position).addScaledVector(tmpDir, 24);
        view.eye.copy(camStartEye);
        view.target.copy(camStartTarget);
        view.k = 0;
      }

      say('shinraAscendStart', { x: feetPos.x, y: gy, z: feetPos.z });
    },

    release(camera) {
      if (!state.active || state.phase !== 'gather') return false;
      if (state.t < SHINRA_TIME.SUPER_HOLD) {
        // Short tap -> Instant Almighty Push (瞬发·神罗天征)!
        releaseAloft();
        triggerInstantPulse();
        return 'pulse';
      }
      // Held >= 0.55s -> Super Shinra Tensei (超·神罗天征)!
      state.mode = 'super';
      state.phase = 'compress';
      state.phaseT = 0;
      state.scale = 0.85 + 0.28 * state.charge;
      state.locked = true;
      if (camera) {
        if (view.k < 0.05) {
          camStartEye.copy(camera.position);
          camera.getWorldDirection(tmpDir);
          camStartTarget.copy(camera.position).addScaledVector(tmpDir, 26);
          view.eye.copy(camStartEye);
          view.target.copy(camStartTarget);
        }
        const eyeX = state.origin.x - baseFwd.x * 26 + baseSide.x * 8.5;
        const eyeZ = state.origin.z - baseFwd.z * 26 + baseSide.z * 8.5;
        const eg = Math.max(world.ground(eyeX, eyeZ), world.water);
        camAnchorEye.set(eyeX, Math.max(eg + 5.0, state.baseGround + state.altitude + 5.5), eyeZ);
      }
      say('shinraCompress', { x: state.origin.x, y: state.baseGround + state.altitude, z: state.origin.z });
      return 'super';
    },

    cancel() {
      finish(false);
    },

    warm() {
      root.visible = true;
      coreMesh.visible = true;
      groundRipple.visible = true;
      casterHalo.visible = true;
      for (const d of domes) { d.mesh.visible = true; d.mat.uniforms.uPower.value = 0.05; }
      for (const r of shockRings) r.mesh.visible = true;
      coreMat.uniforms.uPower.value = 0.05;
      groundRippleMat.uniforms.uPower.value = 0.05;
      haloMat.uniforms.uPower.value = 0.05;
    },

    cool() {
      hideAll();
    },

    update(dt, camera) {
      if (!state.active) return state;
      const step = Math.max(0, Math.min(dt, 0.05));
      state.t += step;
      state.phaseT += step;
      const now = state.t;

      state.shake = Math.max(0, state.shake - step * (state.struck ? 1.55 : 2.2));
      state.white = Math.max(0, state.white - step * 4.5);
      state.heat = Math.max(0, state.heat - step * 0.8);
      shockPost.p = Math.max(0, shockPost.p - step * 1.2);
      if (shockPost.p > 0) shockPost.r += step * (state.mode === 'super' ? 46 : 32);

      const phase = state.phase;

      if (phase === 'gather') {
        // Keep origin locked to player feet (including aerial flight altitude!), then smoothly levitate upward!
        if (state.t < SHINRA_TIME.SUPER_HOLD) {
          const curY = Math.max(walker.feet.y, world.ground(walker.feet.x, walker.feet.z), world.water);
          state.origin.set(walker.feet.x, curY, walker.feet.z);
          state.baseGround = curY;
          root.position.set(state.origin.x, state.baseGround, state.origin.z);
          state.charge = (state.t / SHINRA_TIME.SUPER_HOLD) * 0.25;
          state.altitude = 0;
        } else {
          const riseK = smoother(SHINRA_TIME.SUPER_HOLD, SHINRA_TIME.FULL_CHARGE, state.t);
          state.charge = 0.25 + 0.75 * riseK;
          state.altitude = riseK * state.peakAltitude;
          state.locked = true;
          if (walker) walker.aloft = state.baseGround + state.altitude;
          state.dark = 0.12 + 0.58 * riseK;
          state.fov = 5.5 * riseK;

          // Gracefully pull out into a smooth sweeping ascending crane view showing the levitating caster!
          if (camera) {
            camBlend = Math.min(1, camBlend + step / 0.85);
            view.k = smoother(0, 1, camBlend);
            const eyeX = state.origin.x - baseFwd.x * (12 + 12 * riseK) + baseSide.x * (3.2 + 4.8 * riseK);
            const eyeZ = state.origin.z - baseFwd.z * (12 + 12 * riseK) + baseSide.z * (3.2 + 4.8 * riseK);
            const eg = Math.max(world.ground(eyeX, eyeZ), world.water);
            camDesiredEye.set(eyeX, Math.max(eg + 2.8, state.baseGround + 2.5 + state.altitude * 0.88), eyeZ);
            camDesiredTarget.set(
              state.origin.x + baseFwd.x * 4.5,
              state.baseGround + 1.4 + state.altitude * 0.92,
              state.origin.z + baseFwd.z * 4.5,
            );
            view.eye.lerp(camDesiredEye, 1 - Math.exp(-step * 4.2));
            view.target.lerp(camDesiredTarget, 1 - Math.exp(-step * 5.0));
          }
        }

        // Ground gravity depression ripple + caster vertical Rinnegan halo
        groundRipple.visible = true;
        groundRipple.position.y = 0.22;
        groundRipple.scale.setScalar(6 + 24 * state.charge);
        groundRippleMat.uniforms.uNow.value = now;
        groundRippleMat.uniforms.uPower.value = 0.35 + 0.65 * state.charge;
        groundRippleMat.uniforms.uSpeed.value = -10 - 12 * state.charge;

        casterHalo.visible = true;
        casterHalo.position.set(0, state.altitude + 1.35, 0);
        if (camera) casterHalo.lookAt(camera.position);
        casterHalo.scale.setScalar(1.8 + 4.8 * state.charge);
        haloMat.uniforms.uNow.value = now;
        haloMat.uniforms.uPower.value = 0.45 + 0.55 * state.charge;

        // Rising dust & pebbles drawn gently toward the levitating caster
        if (Math.random() < step * (24 + 54 * state.charge)) {
          const a = Math.random() * TAU;
          const r = 3 + 18 * Math.random();
          const px = state.origin.x + Math.cos(a) * r;
          const pz = state.origin.z + Math.sin(a) * r;
          const py = Math.max(world.ground(px, pz), world.water);
          fx.spawn({
            kind: Math.random() < 0.5 ? 1 : 3,
            x: px,
            y: py + 0.2,
            z: pz,
            vx: (state.origin.x - px) * 0.35,
            vy: 2.2 + 5.5 * Math.random(),
            vz: (state.origin.z - pz) * 0.35,
            life: 0.55 + 0.5 * Math.random(),
            size: [0.06, 0.015],
            colour: Math.random() < 0.5 ? [0.92, 0.9, 1.0] : [0.68, 0.58, 1.0],
          });
        }

        if (now >= state.audioTick) {
          state.audioTick = now + 0.08;
          say('shinraAscend', { charge: state.charge, x: state.origin.x, y: state.baseGround + state.altitude, z: state.origin.z });
        }

        light.x = state.origin.x;
        light.y = state.baseGround + state.altitude + 1.5;
        light.z = state.origin.z;
        light.radius = 28 + 24 * state.charge;
        light.power = 0.25 + 0.85 * state.charge;
        light.colour = [0.76, 0.72, 1.0];
      } else if (phase === 'pulse') {
        const k = clamp01(state.phaseT / SHINRA_TIME.PULSE_DUR);
        const expand = 1 - Math.pow(1 - k, 2.6);
        const fade = 1 - smooth(0.38, 1.0, k);

        casterHalo.visible = false;
        coreMesh.visible = false;
        groundRipple.visible = fade > 0.02;
        groundRipple.scale.setScalar(6 + 26 * expand);
        groundRippleMat.uniforms.uNow.value = now;
        groundRippleMat.uniforms.uPower.value = fade * 0.85;
        groundRippleMat.uniforms.uSpeed.value = 18;

        for (const d of domes) {
          d.mesh.visible = fade > 0.01;
          const r = (1.6 + 23.5 * expand) * d.cfg.scaleMult;
          d.mesh.position.set(0, 1.3, 0);
          d.mesh.scale.setScalar(r);
          d.mat.uniforms.uNow.value = now;
          d.mat.uniforms.uPower.value = fade * d.cfg.alpha;
        }

        for (let i = 0; i < 3; i++) {
          const s = shockRings[i];
          const wa = state.phaseT - s.delay;
          const alive = wa >= 0 && wa < 0.72;
          s.mesh.visible = alive;
          if (!alive) continue;
          const wk = clamp01(wa / 0.72);
          s.mesh.position.y = 0.35 + i * 0.14;
          s.mesh.scale.setScalar(2.5 + 26 * (1 - Math.pow(1 - wk, 2.2)));
          s.mat.opacity = Math.pow(1 - wk, 1.4) * 0.82;
        }

        pressureLens.on = fade > 0.04;
        pressureLens.centre.set(state.origin.x, state.baseGround + 1.3, state.origin.z);
        pressureLens.radius = 2.0 + 22 * expand;
        pressureLens.power = fade * 0.95;

        light.x = state.origin.x;
        light.y = state.baseGround + 2.5;
        light.z = state.origin.z;
        light.radius = 38;
        light.power = fade * 1.65;
        light.colour = [0.85, 0.82, 1.0];

        if (state.phaseT >= SHINRA_TIME.PULSE_DUR) {
          say('shinraEnd');
          finish(true);
          return state;
        }
      } else if (phase === 'compress') {
        const k = clamp01(state.phaseT / SHINRA_TIME.COMPRESS);
        const ease = smoother(0, 1, k);
        if (walker) walker.aloft = state.baseGround + state.altitude;
        state.dark = 0.7 + 0.22 * ease;
        state.fov = 5.5 - 3.2 * ease; // Slight breathless zoom-in right before Almighty Push!
        state.shake = Math.max(state.shake, 0.35 + 0.55 * ease);

        // Imploding compressed gravity core around the floating caster
        coreMesh.visible = true;
        coreMesh.position.set(0, state.altitude + 1.35, 0);
        const coreR = 5.8 * (1 - 0.74 * ease) + 0.4;
        coreMesh.scale.setScalar(coreR);
        coreMat.uniforms.uNow.value = now;
        coreMat.uniforms.uPower.value = 0.65 + 0.35 * ease;

        // Contracting Rinnegan halo & ground pressure ring
        casterHalo.visible = true;
        casterHalo.position.set(0, state.altitude + 1.35, 0);
        if (camera) casterHalo.lookAt(camera.position);
        casterHalo.scale.setScalar(7.5 * (1 - 0.62 * ease));
        haloMat.uniforms.uNow.value = now;
        haloMat.uniforms.uPower.value = 1.0;

        groundRipple.visible = true;
        groundRipple.scale.setScalar(30 * (1 - 0.35 * ease));
        groundRippleMat.uniforms.uNow.value = now;
        groundRippleMat.uniforms.uPower.value = 0.95;
        groundRippleMat.uniforms.uSpeed.value = -24;

        // Silky camera gliding into elevated dramatic overlook angle framing caster + entire village
        camBlend = Math.min(1, camBlend + step / 0.45);
        view.k = smoother(0, 1, camBlend);
        camDesiredEye.copy(camAnchorEye).addScaledVector(baseFwd, ease * 2.5);
        camDesiredEye.y = camAnchorEye.y + ease * 1.8;
        camDesiredTarget.set(state.origin.x, state.baseGround + state.altitude * 0.72 + 1.2, state.origin.z);
        view.eye.lerp(camDesiredEye, 1 - Math.exp(-step * 4.5));
        view.target.lerp(camDesiredTarget, 1 - Math.exp(-step * 5.2));

        pressureLens.on = true;
        pressureLens.centre.set(state.origin.x, state.baseGround + state.altitude + 1.3, state.origin.z);
        pressureLens.radius = coreR * 2.4;
        pressureLens.power = 0.55 + 0.65 * ease;

        light.x = state.origin.x;
        light.y = state.baseGround + state.altitude + 1.5;
        light.z = state.origin.z;
        light.radius = 48;
        light.power = 1.25 + 0.9 * ease;

        if (state.phaseT >= SHINRA_TIME.COMPRESS) {
          state.phase = 'push';
          state.phaseT = 0;
          triggerSuperPushMain();
        }
      } else if (phase === 'push') {
        const age = state.phaseT;
        const k = clamp01(age / SHINRA_TIME.PUSH);
        const expand = 1 - Math.pow(1 - k, 2.5);
        const domeFade = 1 - smooth(0.45, 1.0, k);
        if (walker) walker.aloft = state.baseGround + state.altitude;
        state.dark = 0.88 * (1 - 0.45 * k);
        state.fov = 13.5 * Math.exp(-age * 1.55);

        // Sweeping concentric destruction waves matching the expanding spherical shock front!
        const waveTimes = [0.11, 0.25, 0.42, 0.62];
        while (state.waveStage < waveTimes.length && age >= waveTimes[state.waveStage]) {
          triggerSweepingWave(state.waveStage);
          state.waveStage++;
        }

        coreMesh.visible = k < 0.22;
        if (coreMesh.visible) {
          coreMesh.scale.setScalar(1.5 + k * 28);
          coreMat.uniforms.uPower.value = (1 - k / 0.22) * 0.95;
        }
        casterHalo.visible = k < 0.35;
        if (casterHalo.visible) {
          casterHalo.scale.setScalar(3.5 + k * 34);
          haloMat.uniforms.uPower.value = (1 - k / 0.35) * 0.85;
        }

        // Giant 54m spherical refractive gravitational shock domes!
        const maxR = 54 * state.scale;
        for (const d of domes) {
          d.mesh.visible = domeFade > 0.01;
          if (!d.mesh.visible) continue;
          const r = (2.4 + maxR * expand) * d.cfg.scaleMult;
          d.mesh.position.set(0, state.altitude * (1 - 0.55 * expand) + 1.2, 0);
          d.mesh.scale.set(r, r * 0.86, r);
          d.mat.uniforms.uNow.value = now;
          d.mat.uniforms.uPower.value = domeFade * d.cfg.alpha;
        }

        // 5 staggered ground shock rings racing outward
        for (const s of shockRings) {
          const wa = age - s.delay;
          const alive = wa >= 0 && wa < s.span;
          s.mesh.visible = alive;
          if (!alive) continue;
          const wk = clamp01(wa / s.span);
          s.mesh.position.y = 0.45;
          s.mesh.scale.setScalar((3.5 + 56 * (1 - Math.pow(1 - wk, 2.2))) * state.scale);
          s.mat.opacity = Math.pow(1 - wk, 1.3) * 0.88;
        }

        groundRipple.visible = domeFade > 0.02;
        groundRipple.scale.setScalar((16 + 52 * expand) * state.scale);
        groundRippleMat.uniforms.uNow.value = now;
        groundRippleMat.uniforms.uPower.value = domeFade * 0.9;
        groundRippleMat.uniforms.uSpeed.value = 20;

        // Smooth cinema pull-back revealing the colossal 54m shock dome sweeping across the entire meadow!
        const widePull = smoother(0, 0.85, k);
        const eyeX = state.origin.x - baseFwd.x * (26 + 22 * widePull) + baseSide.x * (8.5 + 5.5 * widePull);
        const eyeZ = state.origin.z - baseFwd.z * (26 + 22 * widePull) + baseSide.z * (8.5 + 5.5 * widePull);
        const eg = Math.max(world.ground(eyeX, eyeZ), world.water);
        camDesiredEye.set(eyeX, Math.max(eg + 6.5, state.baseGround + state.altitude + 9.5 + widePull * 6.5), eyeZ);
        camDesiredTarget.set(state.origin.x, state.baseGround + 4.5 + state.altitude * 0.35 * (1 - widePull), state.origin.z);
        view.eye.lerp(camDesiredEye, 1 - Math.exp(-step * 3.4));
        view.target.lerp(camDesiredTarget, 1 - Math.exp(-step * 4.2));
        view.k = 1;

        pressureLens.on = domeFade > 0.05;
        pressureLens.centre.set(state.origin.x, state.baseGround + state.altitude * 0.45 + 1.5, state.origin.z);
        pressureLens.radius = (4 + 46 * expand) * state.scale;
        pressureLens.power = domeFade * 1.15;

        light.x = state.origin.x;
        light.y = state.baseGround + state.altitude + 3;
        light.z = state.origin.z;
        light.radius = 95;
        light.power = 2.6 * Math.exp(-age * 1.55);
        light.colour = [0.85, 0.82, 1.0];

        if (age >= SHINRA_TIME.PUSH) {
          state.phase = 'descend';
          state.phaseT = 0;
        }
      } else if (phase === 'descend') {
        const k = clamp01(state.phaseT / SHINRA_TIME.DESCEND);
        const ease = smoother(0, 1, k);
        const floorNow = Math.max(world.ground(state.origin.x, state.origin.z), world.water);
        const curY = (state.baseGround + state.altitude) * (1 - ease) + floorNow * ease;
        if (walker) {
          if (k < 0.96) walker.aloft = curY;
          else releaseAloft();
        }
        state.dark = 0.48 * (1 - ease);
        state.fov = 0;

        for (const d of domes) d.mesh.visible = false;
        for (const s of shockRings) s.mesh.visible = false;
        coreMesh.visible = false;
        casterHalo.visible = false;
        groundRipple.visible = k < 0.45;
        if (groundRipple.visible) groundRippleMat.uniforms.uPower.value = (1 - k / 0.45) * 0.35;

        // Silky quintic handoff back to player's own camera as they touch down inside the crater!
        view.k = 1 - smoother(0.08, 0.96, k);
        camDesiredTarget.set(state.origin.x, curY + 1.6, state.origin.z);
        view.target.lerp(camDesiredTarget, 1 - Math.exp(-step * 4.0));

        pressureLens.on = false;
        pressureLens.power = 0;
        light.power = 0.4 * (1 - k);

        if (state.phaseT >= SHINRA_TIME.DESCEND) {
          say('shinraEnd');
          finish(true);
          return state;
        }
      }

      // Subtle atmospheric violet-silver post grade during compress & push
      const warpAmt = phase === 'compress'
        ? 0.45
        : phase === 'push'
          ? Math.exp(-state.phaseT * 1.7) * 1.05
          : 0;
      post.on = warpAmt > 0.02;
      post.power = warpAmt * 0.62;
      post.radius = state.struck ? 18 + state.phaseT * 10 : 8 + state.charge * 10;
      post.centre.set(state.origin.x, state.baseGround + state.altitude + 1.4, state.origin.z);
      post.time = now;
      post.warp = warpAmt * 0.72;
      post.glow = Math.min(0.65, warpAmt * 0.3 + state.white * 0.25);

      return state;
    },
  };
}
