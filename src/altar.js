import * as THREE from 'three';
import { createColossusRig } from './colossus-rig.js';

// 古碑召唤祭坛（7 座立石阵 [5, -31]）与 9.6m「远古黑曜魔神巨像（Ancient Obsidian Knight-Titan）」V2
// 交互方式：
// - 走近南坡 7 座发光古石碑（或按 E 传送到「古碑召唤祭坛」），按 Enter 或直接向祭坛施法即可召唤巨像；
// - 巨像可承受沙盒全部 31 个法术的真实伤害、硬直、击退与特殊反应（重力魔法强制压跪、霸王色霸气震慑打断）；
// - 巨像拥有 4 套高张力前摇预警攻击：
//   1. 裂地魔剑斩 · 石刺震波（地面红紫预警线 -> 巨剑劈地 -> 7 道黑曜石刺沿地面连续突刺 32m 并拆毁沿途建筑）
//   2. 苍穹陨落践踏（中距离深蹲预警圈 -> 跃空 14m -> 陨星般砸地轰出 22m 震地冲击波）
//   3. 胸核符文湮灭射线（胸甲利爪张开蓄能瞄准 -> 52m 巨型扇形横扫激光，沿途爆破建筑并点燃焦土）
//   4. 浮空魔碑陨岩齐射（防空/狂暴压制 -> 肩后召唤 4 枚发光黑曜石矛连环锁定齐射）

const TAU = Math.PI * 2;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (a, b, v) => {
  const t = clamp01((v - a) / Math.max(1e-6, b - a));
  return t * t * (3 - 2 * t);
};

// Exact standing-stone ring coordinates from src/meadow/world.js (CIRCLE = [5, -31], r = 6.2m, n = 7, i=4 fallen)
export const ALTAR_POS = Object.freeze({ x: 5, z: -31, r: 6.2 });
export const COLOSSEUM_SUMMON_POS = Object.freeze({ x: 0, z: -340, r: 22 });
const MAX_HP = 3200;

// ---- Shaders for Altar Circle, Conduit Beams, Telegraph Decals & Sweeping Annihilation Beam ----
const QUAD_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

const ALTAR_FRAG = /* glsl */ `
  uniform float uNow;
  uniform float uPower;
  uniform float uRitual;
  varying vec2 vUv;
  void main() {
    if (uPower < 0.004) discard;
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    if (r > 1.0) discard;
    float a = atan(p.y, p.x);

    float ring1 = exp(-pow((r - 0.92) / 0.025, 2.0));
    float ring2 = exp(-pow((r - 0.68) / 0.018, 2.0));
    float ring3 = exp(-pow((r - 0.28) / 0.022, 2.0));
    float star7 = pow(max(0.0, abs(cos(a * 3.5 + uNow * (0.4 + 1.8 * uRitual)))), 14.0) * smoothstep(0.26, 0.92, r) * (1.0 - smoothstep(0.92, 0.98, r));
    float glyphs = pow(max(0.0, sin(a * 28.0 - uNow * (1.6 + 3.5 * uRitual))), 8.0) * exp(-pow((r - 0.80) / 0.06, 2.0));
    float pulse = pow(0.5 + 0.5 * sin(r * 18.0 - uNow * (4.0 + 8.0 * uRitual)), 3.0) * (1.0 - r) * (0.25 + 0.75 * uRitual);

    float intensity = ring1 * 1.15 + ring2 * 0.85 + ring3 * 0.7 + star7 * 0.65 + glyphs * 0.6 + pulse * 0.55;
    vec3 idleCol = vec3(0.32, 0.88, 1.25);
    vec3 ritualCol = vec3(1.15, 0.35, 1.95);
    vec3 goldCore = vec3(1.85, 1.35, 0.65);

    vec3 col = mix(idleCol, ritualCol, uRitual);
    col += goldCore * (ring1 * 0.35 + pulse * 0.45) * uRitual;
    float alpha = clamp(intensity * (1.0 - smoothstep(0.92, 1.0, r)) * uPower, 0.0, 0.92);
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(col, alpha);
  }`;

const BEAM_FRAG = /* glsl */ `
  uniform float uNow;
  uniform float uPower;
  uniform vec3 uColA;
  uniform vec3 uColB;
  varying vec2 vUv;
  void main() {
    if (uPower < 0.004) discard;
    float dx = abs(vUv.x - 0.5) * 2.0;
    float flow = 0.62 + 0.38 * sin(vUv.y * 28.0 - uNow * 22.0);
    float core = exp(-pow(dx / 0.24, 2.0));
    float halo = pow(max(0.0, 1.0 - dx), 1.85);
    float ends = smoothstep(0.0, 0.04, vUv.y) * (1.0 - smoothstep(0.94, 1.0, vUv.y));
    vec3 col = mix(uColA, uColB, flow) * (halo * 0.65 + core * 1.65) + vec3(1.0) * core * core * 0.85;
    float alpha = clamp((halo * 0.48 + core * 0.95) * ends * uPower, 0.0, 0.96);
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(col, alpha);
  }`;

const TELEGRAPH_RING_FRAG = /* glsl */ `
  uniform float uNow;
  uniform float uProgress;
  uniform float uAlpha;
  varying vec2 vUv;
  void main() {
    if (uAlpha < 0.005) discard;
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    if (r > 1.0) discard;
    float outer = exp(-pow((r - 0.94) / 0.035, 2.0));
    float fill = step(r, uProgress) * (0.20 + 0.35 * pow(r / max(0.01, uProgress), 2.0));
    float edge = exp(-pow((r - uProgress) / 0.04, 2.0));
    float a = atan(p.y, p.x);
    float ticks = pow(max(0.0, cos(a * 12.0 + uNow * 3.0)), 10.0) * exp(-pow((r - 0.84) / 0.05, 2.0));
    vec3 col = mix(vec3(1.5, 0.28, 0.72), vec3(2.2, 0.35, 0.22), uProgress);
    float intensity = outer * 1.3 + fill + edge * 1.15 + ticks * 0.7;
    float alpha = clamp(intensity * uAlpha, 0.0, 0.88);
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(col, alpha);
  }`;

const TELEGRAPH_LANE_FRAG = /* glsl */ `
  uniform float uNow;
  uniform float uProgress;
  uniform float uAlpha;
  varying vec2 vUv;
  void main() {
    if (uAlpha < 0.005) discard;
    float dx = abs(vUv.x - 0.5) * 2.0;
    float border = exp(-pow((dx - 0.92) / 0.07, 2.0));
    float fill = step(vUv.y, uProgress) * (0.22 + 0.30 * (1.0 - dx * dx));
    float chev = pow(max(0.0, sin((vUv.y * 8.0 - uNow * 6.0) * 6.283 - dx * 2.2)), 6.0) * (1.0 - dx);
    float endFade = smoothstep(0.0, 0.06, vUv.y) * (1.0 - smoothstep(0.92, 1.0, vUv.y));
    vec3 col = mix(vec3(1.45, 0.25, 0.85), vec3(2.3, 0.32, 0.20), uProgress);
    float alpha = clamp((border * 1.2 + fill + chev * 0.55) * endFade * uAlpha, 0.0, 0.88);
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(col, alpha);
  }`;

export function createAltar({ scene, air, world, fx, fire, ruin, walker, say = () => {} }) {
  const root = new THREE.Group();
  scene?.add(root);

  const groundAt = (x, z) => world?.ground?.(x, z) ?? 0;
  const cx = ALTAR_POS.x;
  const cz = ALTAR_POS.z;
  const cy = groundAt(cx, cz);

  // ---- 1. Summoning Altar Visuals on the 7 Standing Stones Hilltop ----
  const altarGroup = new THREE.Group();
  root.add(altarGroup);

  const circleMat = new THREE.ShaderMaterial({
    uniforms: { uNow: { value: 0 }, uPower: { value: 0.45 }, uRitual: { value: 0 } },
    vertexShader: QUAD_VERT,
    fragmentShader: ALTAR_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const circleMesh = new THREE.Mesh(new THREE.PlaneGeometry(14.2, 14.2, 1, 1), circleMat);
  circleMesh.rotation.x = -Math.PI / 2;
  circleMesh.position.set(cx, cy + 0.18, cz);
  circleMesh.renderOrder = 4;
  altarGroup.add(circleMesh);

  const crystalMat = new THREE.MeshStandardMaterial({
    color: 0x1c152b,
    emissive: 0x56d8ff,
    emissiveIntensity: 1.4,
    roughness: 0.22,
    metalness: 0.65,
  });
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.54, 0), crystalMat);
  crystal.scale.set(0.75, 1.48, 0.75);
  crystal.position.set(cx, cy + 2.15, cz);
  altarGroup.add(crystal);

  const crystalRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.95, 0.048, 8, 32),
    new THREE.MeshBasicMaterial({ color: 0x8beeff, transparent: true, opacity: 0.78, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  crystalRing.position.copy(crystal.position);
  altarGroup.add(crystalRing);

  const skyPillarMat = new THREE.ShaderMaterial({
    uniforms: {
      uNow: { value: 0 },
      uPower: { value: 0 },
      uColA: { value: new THREE.Color(0.45, 0.85, 1.8) },
      uColB: { value: new THREE.Color(1.65, 0.55, 2.4) },
    },
    vertexShader: QUAD_VERT,
    fragmentShader: BEAM_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const skyPillarGeo = new THREE.CylinderGeometry(1.9, 3.4, 56, 24, 1, true);
  skyPillarGeo.translate(0, 28, 0);
  const skyPillar = new THREE.Mesh(skyPillarGeo, skyPillarMat);
  skyPillar.position.set(cx, cy, cz);
  skyPillar.visible = false;
  skyPillar.frustumCulled = false;
  skyPillar.renderOrder = 8;
  altarGroup.add(skyPillar);

  const conduits = [];
  const beamPlaneGeo = new THREE.PlaneGeometry(0.38, 1, 1, 1);
  beamPlaneGeo.translate(0, 0.5, 0);
  const upAxis = V(0, 1, 0);
  const _dir = V();
  const _q = new THREE.Quaternion();

  for (let i = 0; i < 7; i++) {
    if (i === 4) continue;
    const a = (i / 7) * TAU + 0.35;
    const sx = cx + Math.cos(a) * ALTAR_POS.r;
    const sz = cz + Math.sin(a) * ALTAR_POS.r;
    const sy = groundAt(sx, sz) + 2.3;
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uNow: { value: 0 },
        uPower: { value: 0 },
        uColA: { value: new THREE.Color(0.42, 0.88, 1.85) },
        uColB: { value: new THREE.Color(1.55, 0.45, 2.35) },
      },
      vertexShader: QUAD_VERT,
      fragmentShader: BEAM_FRAG,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    const grp = new THREE.Group();
    const p1 = new THREE.Mesh(beamPlaneGeo, mat);
    const p2 = new THREE.Mesh(beamPlaneGeo, mat);
    p2.rotation.y = Math.PI * 0.5;
    grp.add(p1, p2);
    const start = V(sx, sy, sz);
    const end = V(cx, cy + 2.45, cz);
    const len = start.distanceTo(end);
    _dir.copy(end).sub(start).normalize();
    _q.setFromUnitVectors(upAxis, _dir);
    grp.position.copy(start);
    grp.quaternion.copy(_q);
    grp.scale.set(1, len, 1);
    grp.visible = false;
    altarGroup.add(grp);
    conduits.push({ grp, mat, start, lit: false });
  }

  const altarLight = new THREE.PointLight(0x76e0ff, 1.2, 22, 1.6);
  altarLight.position.set(cx, cy + 2.8, cz);
  altarGroup.add(altarLight);

  // ---- 2. Sculpted 9.6m Ancient Obsidian Knight-Titan Rig ----
  const rig = createColossusRig({ air });
  const golemRoot = rig.root;
  golemRoot.visible = false;
  root.add(golemRoot);

  // ---- 3. Boss Combat VFX Pool (Telegraphs, Fissure Spikes, Sweeping Annihilation Beam, Monolith Meteors) ----
  // A. Danger Ground Ring (Leap Slam target & Shockwave ring)
  const warnRingMat = new THREE.ShaderMaterial({
    uniforms: { uNow: { value: 0 }, uProgress: { value: 0 }, uAlpha: { value: 0 } },
    vertexShader: QUAD_VERT,
    fragmentShader: TELEGRAPH_RING_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const warnRing = new THREE.Mesh(new THREE.PlaneGeometry(2, 2, 1, 1), warnRingMat);
  warnRing.rotation.x = -Math.PI / 2;
  warnRing.visible = false;
  warnRing.renderOrder = 6;
  root.add(warnRing);

  // B. Danger Ground Lane (Seismic Greatsword Fissure Wave trajectory)
  const warnLaneMat = new THREE.ShaderMaterial({
    uniforms: { uNow: { value: 0 }, uProgress: { value: 0 }, uAlpha: { value: 0 } },
    vertexShader: QUAD_VERT,
    fragmentShader: TELEGRAPH_LANE_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const warnLaneGeo = new THREE.PlaneGeometry(5.6, 32, 1, 1);
  warnLaneGeo.translate(0, 16, 0);
  warnLaneGeo.rotateX(-Math.PI / 2);
  const warnLane = new THREE.Mesh(warnLaneGeo, warnLaneMat);
  warnLane.visible = false;
  warnLane.renderOrder = 6;
  root.add(warnLane);

  // C. Impact Shockwave Ring
  const slamRingMat = new THREE.ShaderMaterial({
    uniforms: { uNow: { value: 0 }, uPower: { value: 0 }, uRitual: { value: 1 } },
    vertexShader: QUAD_VERT,
    fragmentShader: ALTAR_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const slamRing = new THREE.Mesh(new THREE.PlaneGeometry(2, 2, 1, 1), slamRingMat);
  slamRing.rotation.x = -Math.PI / 2;
  slamRing.visible = false;
  slamRing.renderOrder = 7;
  root.add(slamRing);

  // D. Erupting Basalt Rune Spike Pool (7 colossal jagged spikes per Seismic Greatsword Wave!)
  const SPIKE_COUNT = 7;
  const spikeStoneMat = new THREE.MeshStandardMaterial({
    color: 0x262238,
    emissive: 0x6224b8,
    emissiveIntensity: 0.95,
    roughness: 0.6,
    metalness: 0.25,
  });
  const spikeRuneMat = new THREE.MeshBasicMaterial({
    color: 0xff52b8,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const spikeConeGeo = new THREE.ConeGeometry(1.15, 5.2, 5);
  spikeConeGeo.translate(0, 2.5, 0);
  const spikeSideGeo = new THREE.ConeGeometry(0.68, 3.2, 5);
  spikeSideGeo.translate(0, 1.5, 0);
  const spikeCoreGeo = new THREE.ConeGeometry(0.46, 5.45, 5);
  spikeCoreGeo.translate(0, 2.55, 0);
  const spikes = [];
  for (let i = 0; i < SPIKE_COUNT; i++) {
    const grp = new THREE.Group();
    const rock = new THREE.Mesh(spikeConeGeo, spikeStoneMat);
    const core = new THREE.Mesh(spikeCoreGeo, spikeRuneMat);
    const sideL = new THREE.Mesh(spikeSideGeo, spikeStoneMat);
    sideL.position.set(-0.75, 0, 0.2);
    sideL.rotation.set(0.18, 0, 0.42);
    const sideR = new THREE.Mesh(spikeSideGeo, spikeStoneMat);
    sideR.position.set(0.75, 0, -0.2);
    sideR.rotation.set(-0.18, 0, -0.42);
    grp.add(rock, core, sideL, sideR);
    grp.visible = false;
    root.add(grp);
    spikes.push({ grp, on: false, t: 0, dur: 1.35, pos: V(), targetScale: 1, tiltX: 0, tiltZ: 0 });
  }

  // E. Sweeping Core Annihilation Energy Beam (52m multi-layer plasma laser + ground impact orb!)
  const megaBeamGroup = new THREE.Group();
  megaBeamGroup.visible = false;
  root.add(megaBeamGroup);
  const megaBeamMat = new THREE.ShaderMaterial({
    uniforms: {
      uNow: { value: 0 },
      uPower: { value: 0 },
      uColA: { value: new THREE.Color(0.32, 0.92, 2.2) },
      uColB: { value: new THREE.Color(1.95, 0.35, 2.4) },
    },
    vertexShader: QUAD_VERT,
    fragmentShader: BEAM_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const megaCylGeo = new THREE.CylinderGeometry(0.95, 1.35, 1, 18, 1, true);
  megaCylGeo.translate(0, 0.5, 0);
  const megaInnerGeo = new THREE.CylinderGeometry(0.42, 0.52, 1, 12, 1, true);
  megaInnerGeo.translate(0, 0.5, 0);
  const megaOuterMesh = new THREE.Mesh(megaCylGeo, megaBeamMat);
  const megaInnerMesh = new THREE.Mesh(
    megaInnerGeo,
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  megaBeamGroup.add(megaOuterMesh, megaInnerMesh);
  megaBeamGroup.frustumCulled = false;

  // Laser warning sightline during beam charge
  const beamSightMat = new THREE.MeshBasicMaterial({
    color: 0xff4080,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const beamSightGeo = new THREE.CylinderGeometry(0.08, 0.08, 1, 8, 1, true);
  beamSightGeo.translate(0, 0.5, 0);
  const beamSightMesh = new THREE.Mesh(beamSightGeo, beamSightMat);
  beamSightMesh.visible = false;
  root.add(beamSightMesh);

  // Beam impact explosion plasma sphere & charge orb
  const beamImpactOrb = new THREE.Mesh(
    new THREE.SphereGeometry(2.1, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0xe688ff, transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  beamImpactOrb.visible = false;
  root.add(beamImpactOrb);

  // F. Floating Monolith Meteor Barrage Pool (4 jagged glowing obsidian spear-boulders!)
  const METEOR_COUNT = 4;
  const meteorGeo = new THREE.OctahedronGeometry(0.95, 0);
  meteorGeo.scale(0.65, 1.85, 0.65);
  const meteorMat = new THREE.MeshStandardMaterial({
    color: 0x241936,
    emissive: 0xc23bff,
    emissiveIntensity: 1.75,
    roughness: 0.45,
    metalness: 0.35,
  });
  const meteors = [];
  for (let i = 0; i < METEOR_COUNT; i++) {
    const m = new THREE.Mesh(meteorGeo, meteorMat);
    m.visible = false;
    root.add(m);
    meteors.push({ mesh: m, state: 'off', pos: V(), vel: V(), life: 0, slot: i });
  }

  // ---- 4. Combat State Machine ----
  const st = {
    phase: 'idle', // 'idle' | 'summoning' | 'active' | 'defeated'
    t: 0,
    phaseT: 0,
    hp: MAX_HP,
    maxHp: MAX_HP,
    pos: V(cx, cy, cz),
    vel: V(),
    yaw: 0,
    stride: 0,
    lastStepSign: 1,
    hitFlash: 0,
    staggerT: 0,
    kneelT: 0,
    statusText: '',
    statusT: 0,
    // Attack state: 'none' | 'cleaveWind' | 'cleaveHit' | 'leapWind' | 'leapAir' | 'leapLand' | 'beamWind' | 'beamFire' | 'volleyWind' | 'volleyFire'
    attack: 'none',
    attackT: 0,
    attackCd: 1.6,
    lastAttack: '',
    // Per-attack scratch state
    cleaveYaw: 0,
    cleaveOrigin: V(),
    cleaveSpawned: 0,
    leapStart: V(),
    leapTarget: V(),
    leapY: 0,
    beamBaseYaw: 0,
    beamSweepDir: 1,
    beamTickAcc: 0,
    beamHitCd: 0,
    volleyFired: 0,
    slamRingT: 0,
    slamRingMaxR: 16,
    slamRingPos: V(),
    shake: 0,
    nearAltar: false,
    nearColosseum: false,
    spawnAt: V(cx, cy, cz),
    inColosseum: false,
    defeatCount: 0,
    ritualPillars: 0,
  };

  const tmp = V();
  const tmp2 = V();
  const tmp3 = V();
  const bossCoreWorld = V();

  function setStatus(text, dur = 2.0) {
    st.statusText = text;
    st.statusT = dur;
  }

  function spawnRockDebris(center, count = 18, speed = 9, violet = false) {
    if (!fx?.spawn) return;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * TAU;
      const sp = speed * (0.35 + 0.85 * Math.random());
      const glow = violet ? Math.random() < 0.50 : Math.random() < 0.38;
      fx.spawn({
        quick: true,
        kind: glow ? 1 : 4,
        x: center.x + (Math.random() - 0.5) * 2.6,
        y: center.y + Math.random() * 2.2,
        z: center.z + (Math.random() - 0.5) * 2.6,
        vx: Math.cos(a) * sp,
        vy: 3.0 + Math.random() * speed * 0.85,
        vz: Math.sin(a) * sp,
        life: 0.55 + Math.random() * 0.78,
        size: glow ? [0.11, 0.02] : [0.24, 0.14],
        colour: glow ? (violet ? [0.95, 0.28, 1.0] : [0.35, 0.88, 1.0]) : [0.22, 0.20, 0.28],
        grav: -12,
        drag: 0.4,
      });
    }
  }

  function shovePlayerFrom(ox, oz, radius, pushSpeed, maxY = 5.5) {
    if (!walker?.feet) return;
    const p = walker.feet;
    const gy = groundAt(ox, oz);
    const dx = p.x - ox;
    const dz = p.z - oz;
    const d = Math.hypot(dx, dz);
    if (d < radius && p.y < gy + maxY) {
      const len = d || 1;
      walker.shove?.((dx / len) * pushSpeed, (dz / len) * pushSpeed);
      if (walker.vel && !walker.flying) walker.vel.y = Math.max(walker.vel.y, 4.8);
      st.shake = Math.max(st.shake, 1.2);
    }
  }

  function clearAttackVisuals() {
    warnRing.visible = false;
    warnLane.visible = false;
    megaBeamGroup.visible = false;
    beamSightMesh.visible = false;
    beamImpactOrb.visible = false;
    st.leapY = 0;
  }

  function syncHud() {
    if (typeof document === 'undefined') return;
    const promptEl = document.getElementById('altar-tip');
    if (promptEl) {
      promptEl.hidden = !(st.phase === 'idle' && st.nearAltar);
      if (!promptEl.hidden) {
        const w = promptEl.querySelector('.w');
        if (w) {
          w.textContent = st.nearColosseum
            ? '古罗马大斗兽场 · 按 Enter 或向中央施法召唤魔神巨像'
            : '古碑召唤祭坛 · 按 Enter 或施法唤醒远古魔神巨像';
        }
      }
    }
    const barEl = document.getElementById('boss-hud');
    if (barEl) {
      const showBar = st.phase === 'summoning' || st.phase === 'active' || (st.phase === 'defeated' && st.phaseT < 3.0);
      barEl.hidden = !showBar;
      if (showBar) {
        const fill = barEl.querySelector('.fill');
        const hpTxt = barEl.querySelector('.hp-num');
        const tag = barEl.querySelector('.tag');
        const pct = clamp01(st.hp / st.maxHp);
        if (fill) {
          fill.style.width = `${(pct * 100).toFixed(1)}%`;
          fill.classList.toggle('enraged', pct < 0.50 && st.hp > 0);
        }
        if (hpTxt) hpTxt.textContent = st.phase === 'summoning' ? '魔神苏醒中...' : st.hp > 0 ? `${Math.ceil(st.hp)} / ${st.maxHp}` : '已讨伐';
        if (tag) {
          tag.textContent = st.statusT > 0 ? st.statusText : st.phase === 'defeated' ? '返回古碑祭坛可再次召唤' : pct < 0.50 ? '魔神狂暴 · 血纹觉醒' : '远古黑曜魔神巨像';
        }
      }
    }
  }

  function resetAltar() {
    st.phase = 'idle';
    st.phaseT = 0;
    st.hp = MAX_HP;
    st.pos.set(cx, cy, cz);
    st.vel.set(0, 0, 0);
    st.stride = 0;
    st.hitFlash = 0;
    st.staggerT = 0;
    st.kneelT = 0;
    st.statusText = '';
    st.statusT = 0;
    st.attack = 'none';
    st.attackT = 0;
    st.attackCd = 1.6;
    st.lastAttack = '';
    st.slamRingT = 0;
    st.shake = 0;
    st.ritualPillars = 0;
    clearAttackVisuals();
    golemRoot.visible = false;
    skyPillar.visible = false;
    slamRing.visible = false;
    crystal.visible = true;
    crystalRing.visible = true;
    for (const c of conduits) {
      c.lit = false;
      c.grp.visible = false;
      c.mat.uniforms.uPower.value = 0;
    }
    for (const sp of spikes) { sp.on = false; sp.grp.visible = false; }
    for (const m of meteors) { m.state = 'off'; m.mesh.visible = false; }
    syncHud();
  }

  function startSummon(atX = null, atZ = null) {
    if (st.phase !== 'idle') return false;
    const useCol =
      atX !== null && atZ !== null
        ? Math.hypot(atX - COLOSSEUM_SUMMON_POS.x, atZ - COLOSSEUM_SUMMON_POS.z) < 70
        : st.nearColosseum;
    const sx = atX !== null ? atX : useCol ? COLOSSEUM_SUMMON_POS.x : cx;
    const sz = atZ !== null ? atZ : useCol ? COLOSSEUM_SUMMON_POS.z : cz;
    const sy = groundAt(sx, sz);

    st.phase = 'summoning';
    st.phaseT = 0;
    st.hp = MAX_HP;
    st.inColosseum = useCol;
    st.spawnAt.set(sx, sy, sz);
    st.pos.set(sx, sy, sz);
    st.vel.set(0, 0, 0);
    st.hitFlash = 0;
    st.staggerT = 0;
    st.kneelT = 0;
    st.attack = 'none';
    st.attackCd = 1.4;
    st.lastAttack = '';
    st.ritualPillars = 0;
    clearAttackVisuals();
    for (const sp of spikes) { sp.on = false; sp.grp.visible = false; }
    for (const m of meteors) { m.state = 'off'; m.mesh.visible = false; }
    if (walker?.feet) {
      st.yaw = Math.atan2(walker.feet.x - sx, walker.feet.z - sz);
    }
    for (const c of conduits) { c.lit = false; c.grp.visible = false; }
    skyPillar.position.set(sx, sy, sz);
    skyPillar.visible = true;
    golemRoot.visible = true;
    golemRoot.position.set(sx, sy - 9.2, sz);
    golemRoot.rotation.set(0, st.yaw, 0);
    setStatus(useCol ? '斗兽场地下机关共鸣 · 魔神降临！' : '古碑共鸣 · 魔神召唤仪式启动', 2.6);
    say('altarPillar', { index: 0, x: sx, y: sy + 2, z: sz });
    syncHud();
    return true;
  }

  function triggerAttack(kind) {
    if (st.phase !== 'active' || st.hp <= 0) return false;
    const pFeet = walker?.feet ?? V(st.pos.x, st.pos.y, st.pos.z + 18);
    const dx = pFeet.x - st.pos.x;
    const dz = pFeet.z - st.pos.z;
    const targetYaw = Math.atan2(dx, dz);
    clearAttackVisuals();
    st.staggerT = 0;
    st.kneelT = 0;
    st.attackT = 0;
    st.lastAttack = kind;

    if (kind === 'cleave') {
      st.attack = 'cleaveWind';
      st.yaw = targetYaw;
      st.cleaveYaw = targetYaw;
      st.cleaveOrigin.copy(st.pos);
      st.cleaveSpawned = 0;
      setStatus('警告 · 裂地魔剑斩！', 1.3);
      return true;
    }
    if (kind === 'leap') {
      st.attack = 'leapWind';
      st.yaw = targetYaw;
      st.leapStart.copy(st.pos);
      const dist = Math.hypot(dx, dz) || 1;
      const clamped = Math.min(34, Math.max(8, dist - 2.5));
      const tx = st.pos.x + (dx / dist) * clamped;
      const tz = st.pos.z + (dz / dist) * clamped;
      st.leapTarget.set(tx, groundAt(tx, tz), tz);
      setStatus('警告 · 苍穹陨落践踏！', 1.4);
      return true;
    }
    if (kind === 'beam') {
      st.attack = 'beamWind';
      st.yaw = targetYaw;
      st.beamSweepDir = Math.random() < 0.5 ? 1 : -1;
      st.beamBaseYaw = targetYaw - st.beamSweepDir * 0.55;
      st.beamTickAcc = 0;
      st.beamHitCd = 0;
      setStatus('警告 · 胸核符文湮灭射线！', 1.6);
      say('altarBeamCharge', { x: st.pos.x, y: st.pos.y + 6, z: st.pos.z });
      return true;
    }
    if (kind === 'volley') {
      st.attack = 'volleyWind';
      st.yaw = targetYaw;
      st.volleyFired = 0;
      for (const m of meteors) {
        m.state = 'hover';
        m.life = 0;
        m.mesh.visible = true;
      }
      setStatus('警告 · 浮空魔碑陨岩齐射！', 1.5);
      return true;
    }
    return false;
  }

  // ---- 5. Damage & Spell Reaction API (Called by ALL 31 spells!) ----
  function damage(amount, direction = null, power = 1, source = 'other') {
    if (st.phase === 'idle') {
      startSummon();
      return { awakened: true, phase: st.phase };
    }
    if (st.phase !== 'active' || st.hp <= 0) return null;

    const dmg = Math.max(8, Number.isFinite(amount) ? amount : 25);
    st.hp = Math.max(0, st.hp - dmg);
    st.hitFlash = 1.0;

    if (direction && st.attack !== 'leapAir') {
      const kb = Math.min(13, 2.2 + power * 2.0);
      st.vel.x += direction.x * kb;
      st.vel.z += direction.z * kb;
    }

    const src = String(source || '');
    const isGrav = src.startsWith('gravity');
    const isHaki = src.startsWith('haki');
    const isVoid = src === 'domainVoid';
    const isFrost = src === 'frost';
    const isHeavy = dmg >= 115 || power >= 2.3 || isGrav || isHaki || isVoid || isFrost;

    if (isGrav) {
      st.kneelT = Math.max(st.kneelT, 2.3);
      if (st.attack !== 'none') {
        st.attack = 'none';
        clearAttackVisuals();
      }
      setStatus(`百倍重压 · 强制压跪！ -${Math.round(dmg)}`, 2.3);
      say('altarKneel', { x: st.pos.x, y: st.pos.y + 3, z: st.pos.z });
    } else if (isVoid) {
      st.staggerT = Math.max(st.staggerT, 1.5);
      if (st.attack !== 'none') {
        st.attack = 'none';
        clearAttackVisuals();
      }
      setStatus(`无量空处 · 信息过载停滞！ -${Math.round(dmg)}`, 1.8);
      say('altarHit', { heavy: true, x: st.pos.x, y: st.pos.y + 4.8, z: st.pos.z });
    } else if (isHaki) {
      st.staggerT = Math.max(st.staggerT, 1.6);
      if (st.attack !== 'none') {
        st.attack = 'none';
        clearAttackVisuals();
      }
      setStatus(`霸王色震慑 · 攻击打断！ -${Math.round(dmg)}`, 1.8);
      say('altarKneel', { x: st.pos.x, y: st.pos.y + 4, z: st.pos.z });
    } else if (isFrost) {
      st.staggerT = Math.max(st.staggerT, 1.15);
      setStatus(`冰河寒霜侵蚀！ -${Math.round(dmg)}`, 1.5);
      say('altarHit', { heavy: true, x: st.pos.x, y: st.pos.y + 4.8, z: st.pos.z });
    } else if (isHeavy) {
      st.staggerT = Math.max(st.staggerT, 0.55);
      setStatus(`重创！ -${Math.round(dmg)}`, 1.2);
      say('altarHit', { heavy: true, x: st.pos.x, y: st.pos.y + 4.8, z: st.pos.z });
    } else {
      if (st.statusT <= 0.25) setStatus(`命中！ -${Math.round(dmg)}`, 0.9);
      say('altarHit', { heavy: false, x: st.pos.x, y: st.pos.y + 4.8, z: st.pos.z });
    }

    bossCoreWorld.set(st.pos.x, st.pos.y + 5.6 + st.leapY, st.pos.z);
    spawnRockDebris(bossCoreWorld, isHeavy ? 26 : 12, isHeavy ? 11 : 7, isGrav);

    if (st.hp <= 0) {
      st.phase = 'defeated';
      st.phaseT = 0;
      st.attack = 'none';
      clearAttackVisuals();
      for (const m of meteors) { m.state = 'off'; m.mesh.visible = false; }
      st.defeatCount++;
      st.shake = 2.4;
      setStatus('远古黑曜魔神巨像 已讨伐！', 3.5);
      say('altarDie', { x: st.pos.x, y: st.pos.y + 4.5, z: st.pos.z });
      spawnRockDebris(bossCoreWorld, 85, 17, true);
    }
    syncHud();
    return { hp: st.hp, maxHp: st.maxHp, dead: st.hp <= 0, kneel: st.kneelT > 0, stagger: st.staggerT > 0 };
  }

  function hitArea(point, radius, power = 1, direction = null, source = 'other') {
    if (!point) return null;
    if (st.phase === 'idle') {
      const da = Math.hypot(point.x - cx, point.z - cz);
      if (da <= radius + 6.5) {
        startSummon(cx, cz);
        return { awakened: true, source };
      }
      const dc = Math.hypot(point.x - COLOSSEUM_SUMMON_POS.x, point.z - COLOSSEUM_SUMMON_POS.z);
      if (dc <= radius + 12.0) {
        startSummon(COLOSSEUM_SUMMON_POS.x, COLOSSEUM_SUMMON_POS.z);
        return { awakened: true, source };
      }
      return null;
    }
    if (st.phase !== 'active') return null;
    const hDist = Math.hypot(st.pos.x - point.x, st.pos.z - point.z);
    const yBot = st.pos.y + st.leapY;
    const yTop = yBot + 9.6;
    const clampedY = Math.max(yBot, Math.min(yTop, point.y));
    const vDist = Math.abs(point.y - clampedY);
    const hitR = radius + 3.8;
    if (hDist > hitR || vDist > radius + 4.5) return null;
    const falloff = Math.max(0.32, 1 - hDist / Math.max(1, hitR));
    const dmg = Math.max(24, power * 58 * falloff);
    return damage(dmg, direction, power, source);
  }

  // Fast ray-cylinder intersection so crosshair aiming locks directly onto the 9.6m Titan Boss!
  function ray(origin, dir, maxDist = 110) {
    if (st.phase !== 'active' || st.hp <= 0) return null;
    const ox = origin.x - st.pos.x;
    const oz = origin.z - st.pos.z;
    const dx = dir.x;
    const dz = dir.z;
    const r = 3.0;
    const a = dx * dx + dz * dz;
    const yBot = st.pos.y + st.leapY;
    const yTop = yBot + 9.8;
    if (a < 1e-6) {
      if (ox * ox + oz * oz > r * r) return null;
      const t = dir.y < 0 ? (yTop - origin.y) / dir.y : (yBot - origin.y) / dir.y;
      return t > 0.3 && t < maxDist ? t : null;
    }
    const b = 2 * (ox * dx + oz * dz);
    const c = ox * ox + oz * oz - r * r;
    const disc = b * b - 4 * a * c;
    if (disc < 0) return null;
    const sq = Math.sqrt(disc);
    const t0 = (-b - sq) / (2 * a);
    const t1 = (-b + sq) / (2 * a);
    for (const t of [t0, t1]) {
      if (t > 0.3 && t < maxDist) {
        const py = origin.y + dir.y * t;
        if (py >= yBot - 0.5 && py <= yTop + 0.5) return t;
      }
    }
    return null;
  }

  function hitBall(point, radius = 0.5) {
    if (st.phase === 'idle') {
      const d = Math.hypot(point.x - cx, point.z - cz);
      const dy = Math.abs(point.y - (cy + 1.8));
      return d < radius + 2.4 && dy < 3.0;
    }
    if (st.phase !== 'active') return false;
    const d = Math.hypot(point.x - st.pos.x, point.z - st.pos.z);
    return d < radius + 2.8 && point.y >= st.pos.y + st.leapY - 0.5 && point.y <= st.pos.y + st.leapY + 9.8;
  }

  // ---- 6. Helper: Update Traveling Fissure Spikes & Monolith Meteors ----
  function updateSpikesAndMeteors(dt, pFeet) {
    // A. Erupting Basalt Rune Spikes
    for (const sp of spikes) {
      if (!sp.on) continue;
      sp.t += dt;
      if (sp.t >= sp.dur) {
        sp.on = false;
        sp.grp.visible = false;
        continue;
      }
      const u = sp.t / sp.dur;
      const pop = u < 0.14 ? smooth(0, 0.14, u) : u > 0.72 ? 1 - smooth(0.72, 1.0, u) : 1;
      sp.grp.visible = true;
      sp.grp.position.set(sp.pos.x, sp.pos.y - (1 - pop) * 3.8, sp.pos.z);
      sp.grp.rotation.set(sp.tiltX, 0, sp.tiltZ);
      sp.grp.scale.set(sp.targetScale * (0.75 + 0.25 * pop), sp.targetScale * Math.max(0.05, pop), sp.targetScale * (0.75 + 0.25 * pop));
    }

    // B. Hovering & Flying Obsidian Monolith Meteors
    for (const m of meteors) {
      if (m.state === 'off') continue;
      m.life += dt;
      if (m.state === 'hover') {
        const side = m.slot < 2 ? -1 : 1;
        const row = m.slot % 2;
        const sideOff = side * (3.6 + row * 1.4);
        const hOff = 7.4 + row * 1.35 + Math.sin(st.t * 4.5 + m.slot) * 0.35;
        const backOff = -1.2;
        const sy = Math.sin(st.yaw);
        const csy = Math.cos(st.yaw);
        m.pos.set(
          st.pos.x + csy * sideOff + sy * backOff,
          st.pos.y + st.leapY + hOff,
          st.pos.z - sy * sideOff + csy * backOff,
        );
        m.mesh.position.copy(m.pos);
        m.mesh.lookAt(pFeet.x, pFeet.y + 1.1, pFeet.z);
        m.mesh.rotateX(Math.PI * 0.5);
      } else if (m.state === 'fly') {
        m.vel.y -= 7.5 * dt;
        m.pos.addScaledVector(m.vel, dt);
        m.mesh.position.copy(m.pos);
        tmp.copy(m.pos).add(m.vel);
        m.mesh.lookAt(tmp);
        m.mesh.rotateX(Math.PI * 0.5);

        // Violet ember trail
        if (fx?.spawn && Math.random() < 0.75) {
          fx.spawn({
            quick: true, kind: 1,
            x: m.pos.x, y: m.pos.y, z: m.pos.z,
            vx: (Math.random() - 0.5) * 2, vy: (Math.random() - 0.5) * 2, vz: (Math.random() - 0.5) * 2,
            life: 0.32, size: [0.22, 0.04], colour: [0.95, 0.32, 1.0], grav: 0, drag: 1.5,
          });
        }

        const gy = groundAt(m.pos.x, m.pos.z);
        const hitPlayer = Math.hypot(m.pos.x - pFeet.x, m.pos.z - pFeet.z) < 2.2 && Math.abs(m.pos.y - (pFeet.y + 1.0)) < 2.2;
        if (m.pos.y <= gy + 0.6 || hitPlayer || m.life > 4.2) {
          m.state = 'off';
          m.mesh.visible = false;
          const iy = Math.max(gy, m.pos.y);
          st.shake = Math.max(st.shake, 0.95);
          say('altarSlam', { x: m.pos.x, y: iy + 1, z: m.pos.z });
          try { ruin?.blast?.(V(m.pos.x, iy + 1.0, m.pos.z), 9.5, 2.8); } catch {}
          world?.mark?.(m.pos.x, m.pos.z, 3.2, 0, 0.65);
          spawnRockDebris(V(m.pos.x, iy + 0.8, m.pos.z), 26, 12, true);
          shovePlayerFrom(m.pos.x, m.pos.z, 6.2, 9.5, 5.5);
        }
      }
    }
  }

  // ---- 7. Main Frame Update ----
  function update(dt) {
    st.t += dt;
    st.phaseT += dt;
    st.shake *= Math.exp(-dt * 4.5);
    st.hitFlash *= Math.exp(-dt * 9.0);
    st.staggerT = Math.max(0, st.staggerT - dt);
    st.kneelT = Math.max(0, st.kneelT - dt);
    st.statusT = Math.max(0, st.statusT - dt);
    st.beamHitCd = Math.max(0, st.beamHitCd - dt);

    const pFeet = walker?.feet ?? V(cx, cy, cz + 15);
    const pDist = Math.hypot(pFeet.x - cx, pFeet.z - cz);
    const pColDist = Math.hypot(pFeet.x - COLOSSEUM_SUMMON_POS.x, pFeet.z - COLOSSEUM_SUMMON_POS.z);
    st.nearColosseum = pColDist < COLOSSEUM_SUMMON_POS.r;
    st.nearAltar = pDist < 15.5 || st.nearColosseum;

    // Idle Altar circle & crystal
    const ritualK = st.phase === 'summoning' ? 1 : st.phase === 'idle' && st.nearAltar ? 0.45 : 0.08;
    circleMat.uniforms.uNow.value = st.t;
    circleMat.uniforms.uPower.value = st.phase === 'summoning' ? 0.96 : st.phase === 'active' ? 0.25 : 0.48 + 0.35 * (st.nearAltar ? 1 : 0);
    circleMat.uniforms.uRitual.value = ritualK;

    crystal.visible = st.phase === 'idle' || st.phase === 'summoning';
    crystalRing.visible = crystal.visible;
    if (crystal.visible) {
      const bob = Math.sin(st.t * 2.2) * 0.22;
      crystal.position.y = cy + 2.15 + bob + (st.phase === 'summoning' ? st.phaseT * 1.4 : 0);
      crystal.rotation.y = st.t * (st.phase === 'summoning' ? 4.8 : 1.1);
      crystalRing.position.copy(crystal.position);
      crystalRing.rotation.x = Math.PI * 0.35 + Math.sin(st.t * 1.6) * 0.25;
      crystalRing.rotation.y = -st.t * (st.phase === 'summoning' ? 5.2 : 1.4);
      crystalMat.emissive.setHex(st.phase === 'summoning' ? 0xb85cff : st.nearAltar ? 0x76f0ff : 0x45c8ff);
      crystalMat.emissiveIntensity = st.phase === 'summoning' ? 3.2 : st.nearAltar ? 2.2 : 1.25;
    }
    altarLight.intensity = st.phase === 'summoning' ? 4.2 : st.nearAltar ? 2.0 : 0.9;
    altarLight.color.setHex(st.phase === 'summoning' ? 0xb44eff : 0x6ce2ff);

    if (st.phase === 'idle') {
      for (const c of conduits) {
        c.grp.visible = st.nearAltar;
        if (st.nearAltar) {
          c.mat.uniforms.uNow.value = st.t;
          c.mat.uniforms.uPower.value = 0.28 + 0.14 * Math.sin(st.t * 3.0);
        }
      }
    }

    // ---- Phase: Summoning Ritual (2.6s) ----
    if (st.phase === 'summoning') {
      const dur = 2.6;
      const u = clamp01(st.phaseT / dur);
      const sx = st.spawnAt.x, sy = st.spawnAt.y, sz = st.spawnAt.z;
      if (!st.inColosseum) {
        const targetLit = Math.min(6, 1 + Math.floor(st.phaseT / 0.20));
        while (st.ritualPillars < targetLit) {
          const idx = st.ritualPillars;
          if (conduits[idx]) {
            conduits[idx].lit = true;
            conduits[idx].grp.visible = true;
            if (idx > 0) say('altarPillar', { index: idx, x: conduits[idx].start.x, y: conduits[idx].start.y, z: conduits[idx].start.z });
            spawnRockDebris(conduits[idx].start, 8, 5, true);
          }
          st.ritualPillars++;
        }
        for (const c of conduits) {
          if (c.lit) {
            c.mat.uniforms.uNow.value = st.t;
            c.mat.uniforms.uPower.value = (1 - smooth(0.82, 1.0, u)) * 0.95;
          }
        }
      }

      if (st.phaseT >= 0.95 && st.phaseT - dt < 0.95) {
        say('altarSummon', { x: sx, y: sy + 3, z: sz });
        st.shake = 1.8;
        spawnRockDebris(V(sx, sy + 0.6, sz), 48, 13, true);
      }
      const riseU = smooth(0.30, 0.96, u);
      skyPillar.position.set(sx, sy, sz);
      skyPillar.visible = u > 0.26 && u < 0.98;
      skyPillarMat.uniforms.uNow.value = st.t;
      skyPillarMat.uniforms.uPower.value = Math.sin(clamp01((u - 0.26) / 0.72) * Math.PI) * 0.94;

      golemRoot.visible = u > 0.28;
      golemRoot.position.set(sx, sy - 9.2 * (1 - riseU), sz);
      golemRoot.rotation.set(0, st.yaw, 0);
      const roar = Math.sin(clamp01((u - 0.62) / 0.38) * Math.PI);
      rig.torso.rotation.set(-0.22 * roar, 0, 0);
      rig.armL.shoulder.rotation.set(-0.55 * roar, 0, -0.58 * roar - 0.14);
      rig.armR.shoulder.rotation.set(-0.95 * roar - 0.35, 0, 0.42 * roar + 0.18);
      rig.armL.elbow.rotation.set(-0.45, 0, 0);
      rig.armR.elbow.rotation.set(-0.35, 0, 0);
      rig.haloGroup.rotation.z = st.t * 2.6;
      rig.setVisualState({ runeHex: 0xb852ff, glow: 1.5 + roar, hitFlash: 0, coreOpen: roar * 0.7 });
      rig.light.intensity = 2.0 + 3.0 * riseU;

      if (st.phaseT >= dur) {
        st.phase = 'active';
        st.phaseT = 0;
        st.pos.set(sx, sy, sz);
        skyPillar.visible = false;
        for (const c of conduits) c.grp.visible = false;
        setStatus('远古黑曜魔神巨像 降临！', 2.4);
      }
      syncHud();
      return;
    }

    // ---- Phase: Active Boss Combat (4 Telegraphed Attacks!) ----
    if (st.phase === 'active') {
      const enraged = st.hp < st.maxHp * 0.50;
      const dx = pFeet.x - st.pos.x;
      const dz = pFeet.z - st.pos.z;
      const dist = Math.hypot(dx, dz) || 1;
      const targetYaw = Math.atan2(dx, dz);

      if (st.attack !== 'leapAir') {
        st.pos.x += st.vel.x * dt;
        st.pos.z += st.vel.z * dt;
        st.vel.multiplyScalar(Math.exp(-dt * 6.5));
      }

      const immobilized = st.kneelT > 0 || st.staggerT > 0;
      let coreOpen = 0;
      let runeHex = enraged ? 0xff3248 : 0x46e6ff;
      let runeGlow = enraged ? 1.55 + 0.35 * Math.sin(st.t * 9) : 1.05 + 0.25 * Math.sin(st.t * 3.8);

      if (!immobilized) {
        const turnRate = st.attack === 'beamFire' ? 0 : st.attack === 'none' ? 4.8 : 2.6;
        if (turnRate > 0) {
          const dy = Math.atan2(Math.sin(targetYaw - st.yaw), Math.cos(targetYaw - st.yaw));
          st.yaw += dy * (1 - Math.exp(-dt * turnRate));
        }

        st.attackCd = Math.max(0, st.attackCd - dt);

        if (st.attack === 'none') {
          const moveSpd = enraged ? 5.6 : 4.2;
          if (dist > 9.0) {
            st.pos.x += (dx / dist) * moveSpd * dt;
            st.pos.z += (dz / dist) * moveSpd * dt;
            st.stride += moveSpd * dt * 0.62;
            const sgn = Math.sin(st.stride) >= 0 ? 1 : -1;
            if (sgn !== st.lastStepSign) {
              st.lastStepSign = sgn;
              if (dist < 48) st.shake = Math.max(st.shake, 0.28 * (1 - dist / 48));
              say('altarStep', { x: st.pos.x, y: st.pos.y, z: st.pos.z });
            }
          }

          // Smart Attack Selector (rotates cleanly across all 4 intense attacks!)
          if (st.attackCd <= 0 && dist < 58) {
            const playerHigh = pFeet.y > st.pos.y + 5.2;
            const candidates = [];
            if (playerHigh) {
              candidates.push('volley', 'beam');
            } else if (dist < 15.5) {
              candidates.push('cleave', 'beam');
              if (enraged) candidates.push('volley');
            } else if (dist < 38) {
              candidates.push('leap', 'cleave', 'beam', 'volley');
            } else {
              candidates.push('leap', 'beam', 'volley');
            }
            const pool = candidates.filter((k) => k !== st.lastAttack);
            const pick = (pool.length ? pool : candidates)[Math.floor(Math.random() * (pool.length ? pool.length : candidates.length))];
            triggerAttack(pick);
          }
        }
        // --- ATTACK 1: Seismic Greatsword Fissure Wave ---
        else if (st.attack === 'cleaveWind') {
          st.attackT += dt;
          const u = clamp01(st.attackT / 0.82);
          runeHex = 0xff46d0;
          runeGlow = 2.0 + u;
          st.cleaveYaw = st.yaw;
          warnLane.visible = true;
          warnLane.position.set(st.pos.x, st.pos.y + 0.26, st.pos.z);
          warnLane.rotation.set(0, st.cleaveYaw, 0);
          warnLaneMat.uniforms.uNow.value = st.t;
          warnLaneMat.uniforms.uProgress.value = u;
          warnLaneMat.uniforms.uAlpha.value = 0.88;
          if (st.attackT >= 0.82) {
            st.attack = 'cleaveHit';
            st.attackT = 0;
            st.cleaveOrigin.copy(st.pos);
            st.cleaveSpawned = 0;
            warnLane.visible = false;
            const impX = st.pos.x + Math.sin(st.cleaveYaw) * 5.2;
            const impZ = st.pos.z + Math.cos(st.cleaveYaw) * 5.2;
            const impY = groundAt(impX, impZ);
            st.slamRingPos.set(impX, impY, impZ);
            st.slamRingMaxR = 14;
            st.slamRingT = 0.75;
            slamRing.visible = true;
            st.shake = Math.max(st.shake, 1.75);
            say('altarSlam', { x: impX, y: impY + 1, z: impZ });
            try { ruin?.blast?.(V(impX, impY + 1.2, impZ), 11, 3.2); } catch {}
            spawnRockDebris(V(impX, impY + 1.0, impZ), 36, 14, true);
            shovePlayerFrom(impX, impZ, 7.5, 11.5, 5.2);
          }
        } else if (st.attack === 'cleaveHit') {
          st.attackT += dt;
          runeHex = 0xff46d0;
          runeGlow = 1.8;
          // Erupt 7 giant jagged basalt spikes racing 32m forward along the cleave line!
          const targetSpikes = Math.min(SPIKE_COUNT, 1 + Math.floor(st.attackT / 0.085));
          while (st.cleaveSpawned < targetSpikes) {
            const idx = st.cleaveSpawned;
            const distAlong = 5.5 + idx * 4.3;
            const sx = st.cleaveOrigin.x + Math.sin(st.cleaveYaw) * distAlong;
            const sz = st.cleaveOrigin.z + Math.cos(st.cleaveYaw) * distAlong;
            const sy = groundAt(sx, sz);
            const sp = spikes[idx];
            sp.on = true;
            sp.t = 0;
            sp.dur = 1.35;
            sp.pos.set(sx, sy, sz);
            sp.targetScale = 0.85 + idx * 0.09;
            sp.tiltX = Math.cos(st.cleaveYaw) * 0.22;
            sp.tiltZ = -Math.sin(st.cleaveYaw) * 0.22;
            sp.grp.visible = true;
            say('altarSpike', { x: sx, y: sy + 1.5, z: sz });
            try { ruin?.blast?.(V(sx, sy + 1.6, sz), 7.5, 2.8); } catch {}
            world?.mark?.(sx, sz, 3.4, 0, 0.72);
            spawnRockDebris(V(sx, sy + 1.4, sz), 16, 12, true);
            shovePlayerFrom(sx, sz, 4.6, 11.0, 5.8);
            st.shake = Math.max(st.shake, 0.85);
            st.cleaveSpawned++;
          }
          if (st.attackT >= 0.92) {
            st.attack = 'none';
            st.attackCd = enraged ? 1.35 : 2.1;
          }
        }
        // --- ATTACK 2: Colossal Leap Slam ---
        else if (st.attack === 'leapWind') {
          st.attackT += dt;
          const u = clamp01(st.attackT / 0.65);
          runeHex = 0xff4080;
          runeGlow = 1.9 + u * 0.8;
          // Track player gently during first half of crouch telegraph
          if (u < 0.55) {
            const clamped = Math.min(34, Math.max(8, dist - 2.0));
            const tx = st.pos.x + (dx / dist) * clamped;
            const tz = st.pos.z + (dz / dist) * clamped;
            st.leapTarget.set(tx, groundAt(tx, tz), tz);
          }
          warnRing.visible = true;
          warnRing.position.set(st.leapTarget.x, st.leapTarget.y + 0.28, st.leapTarget.z);
          warnRing.scale.set(14.5, 14.5, 1);
          warnRingMat.uniforms.uNow.value = st.t;
          warnRingMat.uniforms.uProgress.value = u * 0.45;
          warnRingMat.uniforms.uAlpha.value = 0.85;
          if (st.attackT >= 0.65) {
            st.attack = 'leapAir';
            st.attackT = 0;
            st.leapStart.copy(st.pos);
            say('altarLeap', { x: st.pos.x, y: st.pos.y + 2, z: st.pos.z });
            spawnRockDebris(V(st.pos.x, st.pos.y + 0.8, st.pos.z), 30, 12, true);
          }
        } else if (st.attack === 'leapAir') {
          st.attackT += dt;
          const airDur = 0.88;
          const u = clamp01(st.attackT / airDur);
          runeHex = 0xff3868;
          runeGlow = 2.4;
          st.pos.x = st.leapStart.x + (st.leapTarget.x - st.leapStart.x) * u;
          st.pos.z = st.leapStart.z + (st.leapTarget.z - st.leapStart.z) * u;
          st.leapY = Math.sin(u * Math.PI) * 14.5;
          warnRing.visible = true;
          warnRing.position.set(st.leapTarget.x, st.leapTarget.y + 0.28, st.leapTarget.z);
          warnRing.scale.set(14.5, 14.5, 1);
          warnRingMat.uniforms.uNow.value = st.t;
          warnRingMat.uniforms.uProgress.value = 0.45 + u * 0.55;
          warnRingMat.uniforms.uAlpha.value = 0.92;
          if (st.attackT >= airDur) {
            st.attack = 'leapLand';
            st.attackT = 0;
            st.leapY = 0;
            warnRing.visible = false;
            const gy = groundAt(st.pos.x, st.pos.z);
            st.pos.y = gy;
            st.slamRingPos.set(st.pos.x, gy, st.pos.z);
            st.slamRingMaxR = 23;
            st.slamRingT = 0.95;
            slamRing.visible = true;
            st.shake = 2.15;
            say('altarSlam', { x: st.pos.x, y: gy + 1.2, z: st.pos.z });
            try { ruin?.blast?.(V(st.pos.x, gy + 1.4, st.pos.z), 16.5, 4.2); } catch {}
            world?.mark?.(st.pos.x, st.pos.z, 8.5, 0, 0.85);
            spawnRockDebris(V(st.pos.x, gy + 1.0, st.pos.z), 56, 17, true);
            shovePlayerFrom(st.pos.x, st.pos.z, 13.5, 14.5, 6.0);
          }
        } else if (st.attack === 'leapLand') {
          st.attackT += dt;
          runeHex = 0xff3868;
          runeGlow = 1.6;
          if (st.attackT >= 0.72) {
            st.attack = 'none';
            st.attackCd = enraged ? 1.4 : 2.15;
          }
        }
        // --- ATTACK 3: Core Annihilation Sweeping Beam ---
        else if (st.attack === 'beamWind') {
          st.attackT += dt;
          const u = clamp01(st.attackT / 0.95);
          coreOpen = u;
          runeHex = enraged ? 0xff2855 : 0x52f2ff;
          runeGlow = 1.8 + u * 1.8;
          // Aim sightline from chest core to sweep start
          const startYaw = st.beamBaseYaw;
          const origX = st.pos.x + Math.sin(st.yaw) * 1.6;
          const origY = st.pos.y + 6.45;
          const origZ = st.pos.z + Math.cos(st.yaw) * 1.6;
          const endX = origX + Math.sin(startYaw) * 48;
          const endZ = origZ + Math.cos(startYaw) * 48;
          const endY = groundAt(endX, endZ) + 0.6;
          tmp.set(origX, origY, origZ);
          tmp2.set(endX, endY, endZ);
          const len = tmp.distanceTo(tmp2);
          _dir.copy(tmp2).sub(tmp).normalize();
          _q.setFromUnitVectors(upAxis, _dir);
          beamSightMesh.visible = true;
          beamSightMesh.position.copy(tmp);
          beamSightMesh.quaternion.copy(_q);
          beamSightMesh.scale.set(1 + u * 2.2, len, 1 + u * 2.2);
          beamSightMat.opacity = 0.25 + 0.65 * Math.pow(u, 1.5);
          if (st.attackT >= 0.95) {
            st.attack = 'beamFire';
            st.attackT = 0;
            st.beamTickAcc = 0;
            beamSightMesh.visible = false;
            say('altarBeamFire', { x: st.pos.x, y: st.pos.y + 6.4, z: st.pos.z });
          }
        } else if (st.attack === 'beamFire') {
          st.attackT += dt;
          const fireDur = 1.55;
          const u = clamp01(st.attackT / fireDur);
          coreOpen = 1.0;
          runeHex = enraged ? 0xff2855 : 0x56f6ff;
          runeGlow = 3.2;
          // Sweep 68° smoothly across the player's ground area!
          const curYaw = st.beamBaseYaw + st.beamSweepDir * 1.18 * u;
          st.yaw = curYaw;
          const origX = st.pos.x + Math.sin(curYaw) * 1.75;
          const origY = st.pos.y + 6.42;
          const origZ = st.pos.z + Math.cos(curYaw) * 1.75;
          const reach = Math.max(16, Math.min(50, dist + 10));
          const endX = origX + Math.sin(curYaw) * reach;
          const endZ = origZ + Math.cos(curYaw) * reach;
          const endY = groundAt(endX, endZ) + 0.5;
          tmp.set(origX, origY, origZ);
          tmp2.set(endX, endY, endZ);
          const len = tmp.distanceTo(tmp2);
          _dir.copy(tmp2).sub(tmp).normalize();
          _q.setFromUnitVectors(upAxis, _dir);

          const fade = Math.sin(u * Math.PI);
          megaBeamGroup.visible = true;
          megaBeamGroup.position.copy(tmp);
          megaBeamGroup.quaternion.copy(_q);
          const wScale = 0.75 + 0.55 * fade;
          megaBeamGroup.scale.set(wScale, len, wScale);
          megaBeamMat.uniforms.uNow.value = st.t;
          megaBeamMat.uniforms.uPower.value = 0.95 * (0.4 + 0.6 * fade);
          if (enraged) {
            megaBeamMat.uniforms.uColA.value.setRGB(2.2, 0.28, 0.42);
            megaBeamMat.uniforms.uColB.value.setRGB(2.4, 0.75, 0.25);
          } else {
            megaBeamMat.uniforms.uColA.value.setRGB(0.32, 0.95, 2.25);
            megaBeamMat.uniforms.uColB.value.setRGB(1.85, 0.38, 2.45);
          }

          beamImpactOrb.visible = true;
          beamImpactOrb.position.copy(tmp2);
          beamImpactOrb.scale.setScalar(0.85 + 0.55 * Math.sin(st.t * 28));
          st.shake = Math.max(st.shake, 0.65);

          // Continuous terrain scorching, fire ignition & building destruction along sweeping impact point!
          st.beamTickAcc += dt;
          if (st.beamTickAcc >= 0.14) {
            st.beamTickAcc = 0;
            try { ruin?.blast?.(V(endX, endY + 1.0, endZ), 6.5, 2.5); } catch {}
            world?.mark?.(endX, endZ, 3.6, 0, 0.85);
            try { fire?.ignite?.(endX, endZ, 2.4, 0.7); } catch {}
            spawnRockDebris(tmp2, 12, 11, true);
          }
          // Check line-segment distance from beam to player
          if (st.beamHitCd <= 0) {
            tmp3.set(pFeet.x - origX, pFeet.y + 1.0 - origY, pFeet.z - origZ);
            const proj = Math.max(0, Math.min(len, tmp3.dot(_dir)));
            const cxp = origX + _dir.x * proj;
            const cyp = origY + _dir.y * proj;
            const czp = origZ + _dir.z * proj;
            const perpD = Math.hypot(pFeet.x - cxp, pFeet.y + 1.0 - cyp, pFeet.z - czp);
            if (perpD < 3.0) {
              st.beamHitCd = 0.45;
              shovePlayerFrom(origX, origZ, 60, 12.5, 24);
            }
          }

          if (st.attackT >= fireDur) {
            st.attack = 'none';
            st.attackCd = enraged ? 1.5 : 2.3;
            megaBeamGroup.visible = false;
            beamImpactOrb.visible = false;
          }
        }
        // --- ATTACK 4: Monolith Meteor Barrage (Anti-Air / Enraged) ---
        else if (st.attack === 'volleyWind') {
          st.attackT += dt;
          runeHex = 0xc848ff;
          runeGlow = 2.0;
          if (st.attackT >= 0.72) {
            st.attack = 'volleyFire';
            st.attackT = 0;
            st.volleyFired = 0;
          }
        } else if (st.attack === 'volleyFire') {
          st.attackT += dt;
          runeHex = 0xc848ff;
          runeGlow = 2.2;
          const targetFired = Math.min(METEOR_COUNT, 1 + Math.floor(st.attackT / 0.21));
          while (st.volleyFired < targetFired) {
            const m = meteors[st.volleyFired];
            if (m && m.state === 'hover') {
              m.state = 'fly';
              m.life = 0;
              const aimX = pFeet.x + (Math.random() - 0.5) * 2.2;
              const aimY = pFeet.y + 1.1;
              const aimZ = pFeet.z + (Math.random() - 0.5) * 2.2;
              const dToTarget = Math.hypot(aimX - m.pos.x, aimZ - m.pos.z) || 1;
              const flightT = Math.max(0.45, Math.min(1.25, dToTarget / 32));
              m.vel.set(
                (aimX - m.pos.x) / flightT,
                (aimY - m.pos.y + 0.5 * 7.5 * flightT * flightT) / flightT,
                (aimZ - m.pos.z) / flightT,
              );
              say('altarVolley', { x: m.pos.x, y: m.pos.y, z: m.pos.z });
            }
            st.volleyFired++;
          }
          if (st.attackT >= 1.05) {
            st.attack = 'none';
            st.attackCd = enraged ? 1.45 : 2.25;
          }
        }
      }

      // Clamp Boss inside either the 93m x 55m Roman Colosseum sand arena OR the village meadow boundary
      if (st.inColosseum) {
        const cdx = st.pos.x - COLOSSEUM_SUMMON_POS.x;
        const cdz = st.pos.z - COLOSSEUM_SUMMON_POS.z;
        const eu = Math.hypot(cdx / 41.0, cdz / 23.0);
        if (eu > 1.0) {
          st.pos.x = COLOSSEUM_SUMMON_POS.x + cdx / eu;
          st.pos.z = COLOSSEUM_SUMMON_POS.z + cdz / eu;
        }
      } else {
        const homeX = world?.home?.[0] ?? 0;
        const homeZ = world?.home?.[1] ?? 0;
        const maxEdge = (world?.edge ?? 160) - 10;
        const hdx = st.pos.x - homeX;
        const hdz = st.pos.z - homeZ;
        const hd = Math.hypot(hdx, hdz);
        if (hd > maxEdge) {
          st.pos.x = homeX + (hdx / hd) * maxEdge;
          st.pos.z = homeZ + (hdz / hd) * maxEdge;
        }
      }
      st.pos.y = groundAt(st.pos.x, st.pos.z);

      // ---- 8. Expressive Full-Body Titan Rig Animation ----
      const kneelK = smooth(0, 0.25, st.kneelT);
      const stagK = smooth(0, 0.20, st.staggerT);
      const crouchK = st.attack === 'leapWind' ? smooth(0, 0.6, st.attackT) : st.attack === 'leapLand' ? 1 - smooth(0.15, 0.72, st.attackT) : 0;
      const walkSwing = immobilized || st.attack !== 'none' ? 0 : Math.sin(st.stride);

      golemRoot.position.set(st.pos.x, st.pos.y + st.leapY - kneelK * 2.1 - crouchK * 1.15, st.pos.z);
      golemRoot.rotation.set(0, st.yaw, 0);

      // Pelvis & Torso pose
      rig.pelvis.position.y = 3.85 + Math.abs(walkSwing) * 0.20;
      let torsoRx = kneelK * 0.45 - stagK * 0.34 + crouchK * 0.38;
      let torsoRy = walkSwing * 0.08;
      if (st.attack === 'cleaveWind') {
        const w = smooth(0, 0.82, st.attackT);
        torsoRx = -0.28 * w;
        torsoRy = -0.35 * w;
      } else if (st.attack === 'cleaveHit') {
        const h = smooth(0, 0.16, st.attackT);
        torsoRx = -0.28 * (1 - h) + 0.48 * h;
        torsoRy = -0.35 * (1 - h) + 0.28 * h;
      } else if (st.attack === 'beamWind' || st.attack === 'beamFire') {
        torsoRx = -0.18;
        torsoRy = 0;
      }
      rig.torso.rotation.set(torsoRx, torsoRy, 0);
      rig.head.rotation.set(kneelK * 0.32 - stagK * 0.22 - torsoRx * 0.45, -torsoRy * 0.5, 0);

      // Legs pose
      if (kneelK > 0.05) {
        rig.legL.hip.rotation.x = -1.22 * kneelK;
        rig.legL.knee.rotation.x = 1.72 * kneelK;
        rig.legR.hip.rotation.x = -0.58 * kneelK;
        rig.legR.knee.rotation.x = 1.42 * kneelK;
      } else if (crouchK > 0.05) {
        rig.legL.hip.rotation.x = -0.82 * crouchK;
        rig.legL.knee.rotation.x = 1.35 * crouchK;
        rig.legR.hip.rotation.x = -0.82 * crouchK;
        rig.legR.knee.rotation.x = 1.35 * crouchK;
      } else if (st.attack === 'leapAir') {
        rig.legL.hip.rotation.x = -0.45;
        rig.legL.knee.rotation.x = 0.85;
        rig.legR.hip.rotation.x = 0.25;
        rig.legR.knee.rotation.x = 0.45;
      } else {
        rig.legL.hip.rotation.x = walkSwing * 0.44;
        rig.legR.hip.rotation.x = -walkSwing * 0.44;
        rig.legL.knee.rotation.x = Math.max(0, -walkSwing) * 0.48;
        rig.legR.knee.rotation.x = Math.max(0, walkSwing) * 0.48;
      }

      // Arms & 6.8m Runic Greatsword pose
      if (st.attack === 'cleaveWind') {
        const w = smooth(0, 0.82, st.attackT);
        // Dramatic overhead greatsword lift!
        rig.armR.shoulder.rotation.set(-2.65 * w - 0.2, 0.15 * w, 0.25 * w);
        rig.armR.elbow.rotation.set(-0.25, 0, 0);
        rig.armL.shoulder.rotation.set(-1.85 * w, -0.25 * w, -0.42 * w);
        rig.armL.elbow.rotation.set(-0.45, 0, 0);
      } else if (st.attack === 'cleaveHit') {
        const h = smooth(0, 0.16, st.attackT);
        // Violent downward greatsword earth-cleave!
        rig.armR.shoulder.rotation.set(-2.85 * (1 - h) + 0.58 * h, 0, 0.12);
        rig.armR.elbow.rotation.set(-0.12, 0, 0);
        rig.armL.shoulder.rotation.set(-0.35, 0, -0.52);
        rig.armL.elbow.rotation.set(-0.35, 0, 0);
      } else if (st.attack === 'leapWind' || st.attack === 'leapAir') {
        const airK = st.attack === 'leapAir' ? 1 : crouchK;
        rig.armR.shoulder.rotation.set(-2.35 * airK, 0, 0.35);
        rig.armR.elbow.rotation.set(-0.25, 0, 0);
        rig.armL.shoulder.rotation.set(-2.15 * airK, 0, -0.35);
        rig.armL.elbow.rotation.set(-0.25, 0, 0);
      } else if (st.attack === 'leapLand') {
        rig.armR.shoulder.rotation.set(0.52, 0, 0.18);
        rig.armR.elbow.rotation.set(-0.18, 0, 0);
        rig.armL.shoulder.rotation.set(0.45, 0, -0.18);
        rig.armL.elbow.rotation.set(-0.18, 0, 0);
      } else if (st.attack === 'beamWind' || st.attack === 'beamFire') {
        // Arms thrown wide open exposing the blazing Sternum Arcane Furnace!
        rig.armL.shoulder.rotation.set(-0.32, 0, -0.95);
        rig.armL.elbow.rotation.set(-0.42, 0, 0);
        rig.armR.shoulder.rotation.set(-0.32, 0, 0.95);
        rig.armR.elbow.rotation.set(-0.42, 0, 0);
      } else if (st.attack === 'volleyWind' || st.attack === 'volleyFire') {
        // Left clawed war-gauntlet raised to command floating obsidian meteors!
        rig.armL.shoulder.rotation.set(-2.15, 0, -0.38);
        rig.armL.elbow.rotation.set(-0.22, 0, 0);
        rig.armR.shoulder.rotation.set(-0.28, 0, 0.25);
        rig.armR.elbow.rotation.set(-0.38, 0, 0);
      } else if (kneelK > 0.05) {
        // Gravity Kneel: Greatsword plunged downward to brace against 100x gravity!
        rig.armR.shoulder.rotation.set(-0.45 * kneelK, 0, 0.18);
        rig.armR.elbow.rotation.set(-0.15, 0, 0);
        rig.armL.shoulder.rotation.set(-0.78 * kneelK, 0, -0.32);
        rig.armL.elbow.rotation.set(-0.45, 0, 0);
      } else if (stagK > 0.05) {
        rig.armL.shoulder.rotation.set(-0.55 * stagK, 0, -0.75 * stagK - 0.15);
        rig.armR.shoulder.rotation.set(-0.55 * stagK, 0, 0.75 * stagK + 0.15);
      } else {
        // Heroic knight-titan combat stride carrying the 6.8m Greatsword boldly out to the right
        rig.armL.shoulder.rotation.set(-walkSwing * 0.38 - 0.12, 0, -0.18);
        rig.armL.elbow.rotation.set(-0.42, 0, 0);
        rig.armR.shoulder.rotation.set(walkSwing * 0.18 - 0.14, 0, 0.32);
        rig.armR.elbow.rotation.set(-0.22, 0, 0);
      }

      rig.haloGroup.rotation.z = st.t * (enraged ? 3.4 : 1.35) + coreOpen * 0.15;
      rig.setVisualState({
        runeHex,
        glow: runeGlow,
        hitFlash: st.hitFlash,
        coreOpen,
      });
      rig.light.intensity = enraged ? 3.8 : 2.5 + coreOpen * 2.5;
    }

    // ---- Phase: Defeated Collapse (3.5s) -> Re-arm Altar ----
    if (st.phase === 'defeated') {
      const u = clamp01(st.phaseT / 3.4);
      const sink = smooth(0.15, 0.92, u);
      golemRoot.visible = u < 0.94;
      golemRoot.position.set(st.pos.x, st.pos.y - sink * 9.5, st.pos.z);
      rig.torso.rotation.x = 0.72 * sink;
      rig.setVisualState({ runeHex: 0xff3b22, glow: (1 - u) * 2.8, hitFlash: u < 0.15 ? 1 - u * 6 : 0, coreOpen: 1 - u });
      rig.light.intensity = (1 - u) * 3.5;
      if (st.phaseT >= 3.5) {
        resetAltar();
      }
    }

    updateSpikesAndMeteors(dt, pFeet);

    // Slam shockwave ring animation
    if (st.slamRingT > 0) {
      st.slamRingT = Math.max(0, st.slamRingT - dt);
      const su = 1 - st.slamRingT / 0.95;
      slamRing.visible = st.slamRingT > 0.01;
      slamRing.position.set(st.slamRingPos.x, st.slamRingPos.y + 0.26, st.slamRingPos.z);
      const sr = 2.8 + st.slamRingMaxR * Math.pow(Math.max(0, su), 0.68);
      slamRing.scale.set(sr, sr, 1);
      slamRingMat.uniforms.uNow.value = st.t;
      slamRingMat.uniforms.uPower.value = (1 - Math.max(0, su)) * (1 - Math.max(0, su)) * 0.96;
    }

    syncHud();
  }

  return {
    get phase() { return st.phase; },
    get hp() { return st.hp; },
    get maxHp() { return st.maxHp; },
    get dead() { return st.phase !== 'active' || st.hp <= 0; },
    get at() { return tmp2.set(st.pos.x, st.pos.y + 4.8 + st.leapY, st.pos.z); },
    get shake() { return st.shake; },
    get nearAltar() { return st.nearAltar; },
    get debug() {
      return {
        phase: st.phase,
        hp: Math.round(st.hp),
        maxHp: st.maxHp,
        x: +st.pos.x.toFixed(2),
        y: +(st.pos.y + st.leapY).toFixed(2),
        z: +st.pos.z.toFixed(2),
        kneel: +(st.kneelT > 0),
        stagger: +(st.staggerT > 0),
        attack: st.attack,
        nearAltar: st.nearAltar,
        defeatCount: st.defeatCount,
        spikesActive: spikes.filter((s) => s.on).length,
        meteorsActive: meteors.filter((m) => m.state !== 'off').length,
        beamActive: megaBeamGroup.visible,
      };
    },
    summon: startSummon,
    triggerAttack,
    interact() {
      if (st.phase === 'idle' && st.nearAltar) return startSummon();
      return false;
    },
    damage,
    hitArea,
    hitBall,
    ray,
    reset: resetAltar,
    update,
  };
}
