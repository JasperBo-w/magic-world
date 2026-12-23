// ═══ 领域展开（Domain Expansion）双形态完整重做 ═══
// 左键蓄力（约 1 秒 / 满 0.35 秒松手直出）→ 宿傩「伏魔御厨子」（Malevolent Shrine）
//   - 14 米 3D 骸骨神龛 + 四座猩红鸟居 + 暗红血池结界穹顶 + 3072 道「解/捌」立体斩击风暴 + 收尾「灶·开」猩红炎爆
// 右键蓄力（约 1 秒 / 满 0.35 秒松手直出）→ 五条悟「无量空处」（Unlimited Void）
//   - 纯白奇点坍缩 → 漆黑无垠星渊结界 + 11 米苍白事件视界奇点眼 + 四层倾斜信息流光星轨环 + 全场绝对冻结 + 结束空间震碎
import * as THREE from 'three';
import { Sg } from './glsl_world.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth5 = (t) => { const x = clamp(t, 0, 1); return x * x * x * (x * (x * 6 - 15) + 10); };

const MODES = {
  shrine: { kind: 'shrine', name: '伏魔御厨子', n: 1 },
  earth: { kind: 'shrine', name: '伏魔御厨子', n: 1 },
  classic: { kind: 'shrine', name: '伏魔御厨子', n: 1 },
  void: { kind: 'void', name: '无量空处', n: 2 },
  sky: { kind: 'void', name: '无量空处', n: 2 },
  cloth: { kind: 'void', name: '无量空处', n: 2 },
};

const DEFAULT_RADIUS = 30;
const MIN_RADIUS = 14;
const MAX_RADIUS = 56;
const RISE_DUR = 0.85;
const SHRINE_LIVE_DUR = 8.4;
const VOID_LIVE_DUR = 8.4;
const FALL_DUR = 1.15;
const MAX_SLASHES = 3072;
const SLASH_LIFE = 0.28;
const SLASH_RATE = 2400;

export function createDomain({
  air,
  world,
  fx,
  fire,
  ruin,
  scene,
  camera,
  cleave,
  heard,
  strikes = true,
  onAreaHit = null,
}) {
  let areaHitCb = onAreaHit;
  let dmgTickAcc = 0;
  let radius = DEFAULT_RADIUS;
  const U = air.uniforms;
  const rnd = fx.rnd;
  const airUni = () => Object.fromEntries(Object.keys(U).map((k) => [k, U[k]]));

  // =========================================================================
  // 1. MALEVOLENT SHRINE (伏魔御厨子) — 3D Monumental Sculpture & Crimson Dome
  // =========================================================================
  const shrineRoot = new THREE.Group();
  shrineRoot.visible = false;
  scene.add(shrineRoot);

  // Translucent dark-crimson cursed barrier dome (NormalBlending — never washes out to pink!)
  const shrineDomeMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    uniforms: {
      ...airUni(),
      uOn: { value: 0 },
      uFlash: { value: 0 },
      uFuga: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vL; varying vec3 vW; varying vec3 vN;
      void main() {
        vL = position;
        vN = normalize(mat3(modelMatrix) * normal);
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: Sg + /* glsl */ `
      uniform float uOn; uniform float uFlash; uniform float uFuga;
      varying vec3 vL; varying vec3 vW; varying vec3 vN;
      void main() {
        if (uOn <= 0.001) discard;
        float edge = 1.0 - abs(dot(normalize(vN), normalize(cameraPosition - vW)));
        float foot = 1.0 - smoothstep(0.0, 0.22, vL.y);
        float n = aNoise3(vL * 3.4 + vec3(0.0, -uNow * 0.35, 0.0)) * 0.65
                + aNoise3(vL * 9.5 + vec3(uNow * 0.48, 0.0, 0.0)) * 0.35;
        vec3 base = mix(vec3(0.08, 0.005, 0.012), vec3(0.56, 0.03, 0.035), smoothstep(0.28, 0.85, n));
        vec2 g = vec2(atan(vL.z, vL.x) * 10.0, vL.y * 16.0);
        float sl = abs(fract(g.x * 0.72 + g.y * 0.44 + floor(uNow * 4.5 + aHash(floor(g * 0.5)) * 7.0) * 0.37) - 0.5);
        base += vec3(1.15, 0.14, 0.08) * smoothstep(0.025, 0.0, sl) * step(0.88, aHash(floor(g * 0.5) + floor(uNow * 5.0)));
        base += vec3(1.4, 0.14, 0.07) * (pow(edge, 2.8) * 0.85 + foot * 0.95);
        base += vec3(1.6, 0.45, 0.12) * uFuga * (0.4 + 0.8 * foot) + vec3(1.5, 0.4, 0.3) * uFlash * 0.65;
        float a = clamp((0.28 + 0.34 * pow(edge, 2.0) + 0.32 * foot + 0.14 * uFuga) * uOn, 0.0, 0.86);
        gl_FragColor = vec4(base, a);
      }`,
  });
  const shrineDome = new THREE.Mesh(
    new THREE.SphereGeometry(1, 72, 40, 0, TAU, 0, Math.PI * 0.52),
    shrineDomeMat,
  );
  shrineDome.frustumCulled = false;
  shrineDome.renderOrder = 8;
  shrineRoot.add(shrineDome);

  // Rippling Crimson Blood-Pool Floor Disk under the Shrine
  const bloodPoolMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    uniforms: {
      uTime: { value: 0 },
      uOn: { value: 0 },
      uFuga: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vP;
      void main() {
        vP = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vP;
      uniform float uTime; uniform float uOn; uniform float uFuga;
      void main() {
        if (uOn <= 0.001) discard;
        float r = length(vP);
        if (r > 1.0) discard;
        float ring = sin(r * 28.0 - uTime * 3.8) * 0.5 + 0.5;
        float rune = smoothstep(0.015, 0.0, abs(r - 0.94)) + smoothstep(0.012, 0.0, abs(r - 0.46));
        float edgeFade = 1.0 - smoothstep(0.72, 1.0, r);
        vec3 col = mix(vec3(0.16, 0.008, 0.015), vec3(0.58, 0.035, 0.04), ring * 0.65);
        col += vec3(1.35, 0.16, 0.08) * rune * 1.1;
        col += vec3(1.6, 0.48, 0.1) * uFuga * (0.6 + 0.5 * ring);
        float a = clamp((0.46 * edgeFade + rune * 0.55) * uOn, 0.0, 0.78);
        gl_FragColor = vec4(col, a);
      }`,
  });
  const bloodPoolGeo = new THREE.CircleGeometry(1, 64);
  bloodPoolGeo.rotateX(-Math.PI / 2);
  const bloodPool = new THREE.Mesh(bloodPoolGeo, bloodPoolMat);
  bloodPool.position.y = 0.18;
  bloodPool.frustumCulled = false;
  bloodPool.renderOrder = 6;
  shrineRoot.add(bloodPool);

  // Materials for the 3D 14m Sculpted Malevolent Shrine Structure
  const obsidianMat = new THREE.MeshStandardMaterial({ color: 0x160a0d, roughness: 0.78, metalness: 0.25, emissive: 0x1c0205, emissiveIntensity: 0.5 });
  const lacquerMat = new THREE.MeshStandardMaterial({ color: 0x6b0d14, roughness: 0.42, metalness: 0.22, emissive: 0x3b0408, emissiveIntensity: 0.65 });
  const boneMat = new THREE.MeshStandardMaterial({ color: 0xdccbb8, roughness: 0.62, metalness: 0.08, emissive: 0x2a0808, emissiveIntensity: 0.3 });
  const mawGlowMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv; uniform float uTime;
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p * vec2(0.85, 1.0));
        if (r > 1.0) discard;
        // Deep abyssal black throat ringed by pulsing blood-crimson aura
        float rim = smoothstep(0.32, 0.96, r) * (1.0 - smoothstep(0.92, 1.0, r));
        float pulse = 0.78 + 0.22 * sin(uTime * 4.2 + p.x * 5.0);
        vec3 col = mix(vec3(0.03, 0.0, 0.005), vec3(0.95, 0.08, 0.05) * pulse, rim);
        gl_FragColor = vec4(col, 0.96);
      }`,
  });
  const eyeRedMat = new THREE.MeshBasicMaterial({ color: 0xff2614 });
  const fugaMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uAlpha: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv; uniform float uTime; uniform float uAlpha;
      void main() {
        if (uAlpha <= 0.001) discard;
        float core = sin(vUv.x * 3.14159265);
        float flame = 0.5 + 0.5 * sin(vUv.y * 18.0 - uTime * 22.0 + sin(vUv.x * 24.0) * 1.8);
        vec3 col = mix(vec3(1.0, 0.16, 0.04), vec3(1.0, 0.85, 0.38), flame * core);
        float a = clamp((0.35 + 0.65 * flame) * (1.0 - smoothstep(0.65, 1.0, vUv.y)) * uAlpha, 0.0, 1.0);
        gl_FragColor = vec4(col * 1.75, a);
      }`,
  });

  const shrineEdifice = new THREE.Group();
  shrineRoot.add(shrineEdifice);

  const addMesh = (parent, geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.scale.set(sx, sy, sz);
    m.frustumCulled = false;
    parent.add(m);
    return m;
  };

  // Tiered Obsidian & Skull-Heaped Foundation Dais
  addMesh(shrineEdifice, new THREE.CylinderGeometry(5.6, 6.8, 1.3, 8), obsidianMat, 0, 0.65, 0);
  addMesh(shrineEdifice, new THREE.BoxGeometry(8.2, 0.85, 8.2), obsidianMat, 0, 1.55, 0);
  // Skull clusters ringing the pedestal
  const skullGeo = new THREE.DodecahedronGeometry(0.42, 0);
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * TAU + (i % 3) * 0.12;
    const rr = 4.9 + (i % 2) * 0.75;
    addMesh(shrineEdifice, skullGeo, boneMat, Math.cos(a) * rr, 1.28 + (i % 3) * 0.22, Math.sin(a) * rr, i * 0.5, a, 0, 1.0, 1.15, 1.0);
  }
  // Core Shrine Sanctum & 4 Gaping Fanged Demonic Maws
  addMesh(shrineEdifice, new THREE.BoxGeometry(5.4, 4.4, 5.4), obsidianMat, 0, 4.0, 0);
  // 4 Crimson Corner Pillars + Rib-Cage Arches
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addMesh(shrineEdifice, new THREE.CylinderGeometry(0.36, 0.44, 5.0, 8), lacquerMat, sx * 3.1, 4.2, sz * 3.1);
      addMesh(shrineEdifice, new THREE.TorusGeometry(1.1, 0.12, 6, 12, Math.PI), boneMat, sx * 2.75, 5.2, sz * 2.75, 0, Math.atan2(sx, sz), 0);
    }
  }
  // 4 Sculpted Arched Demonic Maws on the 4 Shrine Faces (dark abyssal throat + curved ivory fangs)
  const fangGeo = new THREE.ConeGeometry(0.10, 0.62, 5);
  for (let side = 0; side < 4; side++) {
    const mouth = new THREE.Group();
    mouth.rotation.y = side * (Math.PI / 2);
    shrineEdifice.add(mouth);
    // Dark recessed jaw frame + abyssal crimson-rimmed mouth
    addMesh(mouth, new THREE.TorusGeometry(1.45, 0.22, 8, 18, Math.PI), lacquerMat, 0, 3.1, 2.72);
    addMesh(mouth, new THREE.PlaneGeometry(3.0, 2.35), mawGlowMat, 0, 3.55, 2.74);
    for (let f = -3; f <= 3; f++) {
      const archY = Math.cos((f / 3.4) * 1.1) * 0.38;
      addMesh(mouth, fangGeo, boneMat, f * 0.36, 4.18 + archY, 2.8, Math.PI, 0, f * 0.08);
      addMesh(mouth, fangGeo, boneMat, f * 0.36, 2.72 - archY * 0.35, 2.8, 0, 0, -f * 0.06);
    }
  }
  // Lower Sweeping Pagoda Roof (Dark Lacquer + Upturned Blood-Vermilion Eaves)
  addMesh(shrineEdifice, new THREE.ConeGeometry(7.2, 2.6, 4), obsidianMat, 0, 7.6, 0, 0, Math.PI / 4, 0);
  addMesh(shrineEdifice, new THREE.BoxGeometry(10.6, 0.34, 10.6), lacquerMat, 0, 6.45, 0);
  // Upturned Horned Eave Tips on Lower Roof
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addMesh(shrineEdifice, new THREE.ConeGeometry(0.38, 2.4, 4), lacquerMat, sx * 5.6, 7.1, sz * 5.6, -sz * 0.52, 0, sx * 0.52);
    }
  }
  // Upper Shrine Tier + Massive Horned Bull-Skull Crests!
  addMesh(shrineEdifice, new THREE.BoxGeometry(3.8, 2.4, 3.8), lacquerMat, 0, 9.4, 0);
  addMesh(shrineEdifice, new THREE.ConeGeometry(5.2, 2.8, 4), obsidianMat, 0, 11.8, 0, 0, Math.PI / 4, 0);
  // Giant Bleached-Bone Horned Demon Skull on Front & Back Gables
  for (const dirZ of [-1, 1]) {
    const skullG = new THREE.Group();
    skullG.position.set(0, 9.6, dirZ * 2.15);
    skullG.rotation.y = dirZ > 0 ? 0 : Math.PI;
    shrineEdifice.add(skullG);
    addMesh(skullG, new THREE.DodecahedronGeometry(1.15, 1), boneMat, 0, 0.2, 0, 0, 0, 0, 1.0, 1.25, 0.82);
    // Glowing crimson eye sockets
    addMesh(skullG, new THREE.SphereGeometry(0.24, 8, 8), eyeRedMat, -0.42, 0.32, 0.85);
    addMesh(skullG, new THREE.SphereGeometry(0.24, 8, 8), eyeRedMat, 0.42, 0.32, 0.85);
    // Curved colossal demon horns
    for (const hs of [-1, 1]) {
      addMesh(skullG, new THREE.ConeGeometry(0.32, 3.6, 6), boneMat, hs * 1.55, 1.45, 0.15, 0.25, 0, -hs * 0.72);
      addMesh(skullG, new THREE.ConeGeometry(0.20, 2.2, 6), boneMat, hs * 2.65, 2.75, 0.45, 0.15, 0, -hs * 0.22);
    }
  }
  // Crown Spire Finial
  addMesh(shrineEdifice, new THREE.ConeGeometry(0.45, 2.4, 6), boneMat, 0, 14.0, 0);

  // Four Cardinal Crimson Torii Gates Surrounding the Shrine
  function makeTorii(angle, dist) {
    const g = new THREE.Group();
    g.position.set(Math.sin(angle) * dist, 0, Math.cos(angle) * dist);
    g.rotation.y = angle;
    addMesh(g, new THREE.CylinderGeometry(0.34, 0.42, 7.2, 8), lacquerMat, -2.5, 3.6, 0);
    addMesh(g, new THREE.CylinderGeometry(0.34, 0.42, 7.2, 8), lacquerMat, 2.5, 3.6, 0);
    addMesh(g, new THREE.BoxGeometry(7.8, 0.58, 0.72), obsidianMat, 0, 7.25, 0); // top kasagi
    addMesh(g, new THREE.BoxGeometry(6.8, 0.38, 0.56), lacquerMat, 0, 6.75, 0);
    addMesh(g, new THREE.BoxGeometry(6.2, 0.36, 0.46), lacquerMat, 0, 5.45, 0); // nuki tie beam
    addMesh(g, new THREE.BoxGeometry(0.7, 1.2, 0.42), boneMat, 0, 6.1, 0); // center tablet
    return g;
  }
  for (let i = 0; i < 4; i++) {
    shrineRoot.add(makeTorii((i / 4) * TAU, 17.5));
  }

  // Fuga (灶·开) Climax Crimson-Gold Flame Pillar
  const fugaPillar = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 8.8, 36, 24, 1, true), fugaMat);
  fugaPillar.position.y = 18;
  fugaPillar.visible = false;
  fugaPillar.frustumCulled = false;
  fugaPillar.renderOrder = 11;
  shrineRoot.add(fugaPillar);

  // GPU-Instanced Dismantle / Cleave Slash Storm (3072 ribbons!)
  const slashGeo = new THREE.InstancedBufferGeometry();
  {
    const pos = [], idx = [];
    for (let i = 0; i <= 12; i++) pos.push(i / 12, -1, 0, i / 12, 1, 0);
    for (let i = 0; i < 12; i++) idx.push(2 * i, 2 * i + 2, 2 * i + 3, 2 * i, 2 * i + 3, 2 * i + 1);
    slashGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    slashGeo.setIndex(idx);
  }
  const aA = new THREE.InstancedBufferAttribute(new Float32Array(MAX_SLASHES * 3), 3);
  const aB = new THREE.InstancedBufferAttribute(new Float32Array(MAX_SLASHES * 3), 3);
  const aT = new THREE.InstancedBufferAttribute(new Float32Array(MAX_SLASHES * 2), 2);
  const aW = new THREE.InstancedBufferAttribute(new Float32Array(MAX_SLASHES).fill(1), 1);
  const aK = new THREE.InstancedBufferAttribute(new Float32Array(MAX_SLASHES), 1);
  for (const attr of [aA, aB, aT, aW, aK]) attr.setUsage(THREE.DynamicDrawUsage);
  slashGeo.setAttribute('aA', aA);
  slashGeo.setAttribute('aB', aB);
  slashGeo.setAttribute('aT', aT);
  slashGeo.setAttribute('aW', aW);
  slashGeo.setAttribute('aK', aK);
  slashGeo.instanceCount = MAX_SLASHES;
  aT.array.fill(-99);
  for (let i = 0; i < MAX_SLASHES; i++) aT.array[i * 2 + 1] = SLASH_LIFE;

  const slashMesh = new THREE.Mesh(
    slashGeo,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: { uNowCut: { value: 0 } },
      vertexShader: /* glsl */ `
        attribute vec3 aA; attribute vec3 aB; attribute vec2 aT; attribute float aW; attribute float aK;
        uniform float uNowCut;
        varying float vY; varying float vOn; varying float vK;
        void main() {
          float age = uNowCut - aT.x, u = age / aT.y;
          float head = clamp(age / 0.032, 0.0, 1.0);
          float on = step(0.0, age) * (1.0 - smoothstep(0.35, 1.0, u)) * step(u, 1.0);
          on *= step(-50.0, aT.x) * step(0.0, aT.y);
          vec3 p = mix(aA, aA + (aB - aA) * head, position.x);
          vec3 across = normalize(cross(aB - aA + 1e-4, cameraPosition - p));
          float w = aW * (0.028 + 0.0028 * distance(cameraPosition, p)) * pow(sin(3.14159 * position.x), 1.65) * (1.0 + 0.85 * (1.0 - smoothstep(0.0, 0.3, u)));
          p += across * position.y * w * on;
          vY = position.y; vOn = on; vK = aK;
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        varying float vY; varying float vOn; varying float vK;
        void main() {
          float k = 1.0 - abs(vY);
          if (vOn <= 0.0) discard;
          vec3 red = mix(vec3(0.02, 0.0, 0.005), vec3(3.2, 0.14, 0.07), smoothstep(0.32, 0.68, k)) + vec3(2.2, 0.55, 0.38) * pow(k, 7.0);
          vec3 white = mix(vec3(1.5, 0.08, 0.05), vec3(3.6, 3.4, 3.2), smoothstep(0.42, 0.78, k));
          vec3 black = mix(vec3(2.2, 0.08, 0.05), vec3(0.01, 0.0, 0.0), smoothstep(0.3, 0.6, k));
          vec3 c = vK < 0.5 ? red : vK < 1.5 ? white : black;
          gl_FragColor = vec4(c, smoothstep(0.0, 0.25, k) * vOn);
        }`,
    }),
  );
  slashMesh.frustumCulled = false;
  slashMesh.visible = false;
  slashMesh.renderOrder = 10;
  scene.add(slashMesh);

  // =========================================================================
  // 2. UNLIMITED VOID (无量空处) — Cosmic Abyss Dome, Singularity Eye & Rings
  // =========================================================================
  const voidRoot = new THREE.Group();
  voidRoot.visible = false;
  scene.add(voidRoot);

  // Pitch-black infinite cosmos dome with flowing milky-white information ribbons & starfield
  const voidDomeMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    uniforms: {
      uTime: { value: 0 },
      uOn: { value: 0 },
      uCrack: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vL; varying vec3 vW; varying vec3 vN;
      void main() {
        vL = normalize(position);
        vN = normalize(mat3(modelMatrix) * normal);
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: Sg + /* glsl */ `
      uniform float uTime; uniform float uOn; uniform float uCrack;
      varying vec3 vL; varying vec3 vW; varying vec3 vN;
      void main() {
        if (uOn <= 0.001) discard;
        // Deep infinite abyssal cosmos
        vec3 col = vec3(0.006, 0.010, 0.032);
        // Sweeping luminous milky-white & sapphire infinite information aurora
        float az = atan(vL.z, vL.x);
        float el = vL.y;
        float band = exp(-pow((el - 0.24 + 0.14 * sin(az * 2.0 + uTime * 0.18)) / 0.28, 2.0));
        float flow1 = aNoise3(vL * 4.2 + vec3(uTime * 0.24, -uTime * 0.12, uTime * 0.18));
        float flow2 = aNoise3(vL * 11.5 - vec3(uTime * 0.42, uTime * 0.18, -uTime * 0.25));
        float streak = smoothstep(0.42, 0.86, flow1 * 0.62 + flow2 * 0.38);
        col += mix(vec3(0.14, 0.44, 0.96), vec3(0.92, 0.96, 1.0), streak) * band * (0.42 + 0.85 * streak);
        // Subtle silk warp waves evoking infinite sensory flow
        float lines = pow(0.5 + 0.5 * sin(el * 68.0 + flow1 * 6.5 - uTime * 2.8), 14.0);
        col += vec3(0.48, 0.78, 1.0) * lines * 0.24;
        // Pinpoint anti-aliased radial stars (zero blocky cells!)
        vec2 su = vec2(az * 22.0, el * 34.0);
        vec2 si = floor(su);
        vec2 sf = fract(su) - 0.5;
        vec2 sj = vec2(aHash(si) - 0.5, aHash(si + 17.3) - 0.5) * 0.58;
        float sd = length(sf - sj);
        float star = exp(-sd * sd * 78.0) * step(0.84, aHash(si + 5.7)) * (0.6 + 0.4 * sin(uTime * 3.8 + aHash(si + 9.1) * 19.0));
        col += vec3(0.9, 0.96, 1.0) * star * 2.1;
        // Horizon rim glow & shattering crack lines on collapse
        float foot = 1.0 - smoothstep(0.0, 0.16, abs(vL.y));
        col += vec3(0.24, 0.58, 1.0) * foot * 0.48;
        if (uCrack > 0.01) {
          float cr = smoothstep(0.032, 0.0, abs(fract(az * 6.0 + flow2 * 2.4) - 0.5));
          col += vec3(0.95, 0.98, 1.0) * cr * uCrack * 2.4;
        }
        float a = clamp((0.91 + 0.09 * uCrack) * uOn, 0.0, 0.97);
        gl_FragColor = vec4(col, a);
      }`,
  });
  const voidDome = new THREE.Mesh(
    new THREE.SphereGeometry(1, 72, 42, 0, TAU, 0, Math.PI * 0.62),
    voidDomeMat,
  );
  voidDome.frustumCulled = false;
  voidDome.renderOrder = 7;
  voidRoot.add(voidDome);

  // Mirror-Black Starlit Reflection Floor under Unlimited Void
  const voidFloorMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    uniforms: { uTime: { value: 0 }, uOn: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vP;
      void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      varying vec2 vP; uniform float uTime; uniform float uOn;
      void main() {
        if (uOn <= 0.001) discard;
        float r = length(vP);
        if (r > 1.0) discard;
        float wave = 0.5 + 0.5 * sin(r * 34.0 - uTime * 2.8);
        float ring = smoothstep(0.012, 0.0, abs(r - 0.95)) + smoothstep(0.01, 0.0, abs(r - 0.52));
        float edge = 1.0 - smoothstep(0.75, 1.0, r);
        vec3 col = mix(vec3(0.015, 0.025, 0.07), vec3(0.24, 0.58, 1.0), wave * 0.35 + ring * 0.9);
        col += vec3(0.88, 0.96, 1.0) * ring * 0.95;
        gl_FragColor = vec4(col, clamp((0.52 * edge + ring * 0.65) * uOn, 0.0, 0.82));
      }`,
  });
  const voidFloor = new THREE.Mesh(bloodPoolGeo, voidFloorMat);
  voidFloor.position.y = 0.2;
  voidFloor.frustumCulled = false;
  voidFloor.renderOrder = 6;
  voidRoot.add(voidFloor);

  // Colossal Pale Singularity Eye (Event Horizon Black Core + Blinding White-Cyan Accretion Halo)
  const voidEyeGroup = new THREE.Group();
  voidRoot.add(voidEyeGroup);

  const blackCoreMat = new THREE.MeshBasicMaterial({ color: 0x02030a, transparent: true, opacity: 0.98 });
  const blackCore = new THREE.Mesh(new THREE.SphereGeometry(4.4, 40, 28), blackCoreMat);
  blackCore.renderOrder = 9;
  blackCore.frustumCulled = false;
  voidEyeGroup.add(blackCore);

  const haloMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uOn: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec3 vN; varying vec3 vView; varying vec3 vP;
      void main() {
        vP = position;
        vN = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vView = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vN; varying vec3 vView; varying vec3 vP;
      uniform float uTime; uniform float uOn;
      void main() {
        if (uOn <= 0.001) discard;
        float ndv = abs(dot(normalize(vN), normalize(vView)));
        float rim = pow(1.0 - ndv, 2.8);
        float pulse = 0.8 + 0.2 * sin(atan(vP.y, vP.x) * 8.0 - uTime * 5.0);
        vec3 col = mix(vec3(0.32, 0.72, 1.0), vec3(0.95, 0.98, 1.0), pow(rim, 1.6));
        gl_FragColor = vec4(col * 2.1 * pulse, clamp(rim * 1.45 * uOn, 0.0, 1.0));
      }`,
  });
  const eyeHalo = new THREE.Mesh(new THREE.SphereGeometry(5.55, 40, 28), haloMat);
  eyeHalo.renderOrder = 10;
  eyeHalo.frustumCulled = false;
  voidEyeGroup.add(eyeHalo);

  // 4 Tilted Luminous Information-Stream Orbital Rings around the Singularity Eye
  const infoRingMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uOn: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv; uniform float uTime; uniform float uOn;
      void main() {
        if (uOn <= 0.001) discard;
        float dash = 0.45 + 0.55 * sin(vUv.x * 48.0 - uTime * 6.5);
        float glow = sin(vUv.y * 3.14159265);
        vec3 col = mix(vec3(0.32, 0.72, 1.0), vec3(0.94, 0.98, 1.0), pow(dash, 2.0));
        gl_FragColor = vec4(col * 1.55, clamp(glow * (0.35 + 0.65 * dash) * uOn, 0.0, 1.0));
      }`,
  });
  const voidRings = [];
  const ringConfigs = [
    { r: 7.4, tube: 0.14, rx: 1.28, ry: 0.2, spd: 0.42 },
    { r: 9.8, tube: 0.11, rx: 1.45, ry: -0.55, spd: -0.34 },
    { r: 12.6, tube: 0.09, rx: 1.12, ry: 0.95, spd: 0.28 },
    { r: 15.8, tube: 0.075, rx: 1.52, ry: -1.1, spd: -0.22 },
  ];
  for (const cfg of ringConfigs) {
    const rm = new THREE.Mesh(new THREE.TorusGeometry(cfg.r, cfg.tube, 8, 72), infoRingMat);
    rm.rotation.set(cfg.rx, cfg.ry, 0);
    rm.frustumCulled = false;
    rm.renderOrder = 10;
    voidEyeGroup.add(rm);
    voidRings.push({ mesh: rm, spd: cfg.spd });
  }

  // 36 Suspended Translucent Information Crystal Shards floating motionless around the player
  const shardMat = new THREE.MeshBasicMaterial({
    color: 0xb8ecff,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const shardGeo = new THREE.OctahedronGeometry(0.42, 0);
  shardGeo.scale(0.45, 2.1, 0.45);
  const voidShards = [];
  for (let i = 0; i < 36; i++) {
    const m = new THREE.Mesh(shardGeo, shardMat);
    const a = (i / 36) * TAU + (i % 5) * 0.17;
    const rr = 6 + (i % 7) * 3.1;
    const yy = 2.2 + (i % 6) * 2.4;
    m.position.set(Math.cos(a) * rr, yy, Math.sin(a) * rr);
    m.rotation.set(i * 0.4, a, i * 0.25);
    m.frustumCulled = false;
    m.renderOrder = 9;
    voidRoot.add(m);
    voidShards.push({ mesh: m, baseY: yy, phase: i * 0.73 });
  }

  // =========================================================================
  // 3. STATE MACHINE & DESTRUCTION LOGIC
  // =========================================================================
  const centre = V();
  const tmp1 = V(), tmp2 = V(), tmp3 = V(), tmp4 = V(), tmp5 = V();
  const aimFwd = V(), aimSide = V(), slashA = V(), slashB = V(), pickP = V();

  let phase = 'idle'; // 'idle' | 'choose' | 'rise' | 'live' | 'fall'
  let kind = null;    // 'shrine' | 'void' | null
  let pendingKind = null;
  let chargeT = 0;
  let phaseT = 0;
  let liveT = 0;
  let slashAccum = 0;
  let cutClock = 0;
  let cutIdx = 0;
  let lastCutClock = -99;
  let gashBudget = 0;
  let cooldown = 0;
  let lastHitSnd = -9;
  let lastCutSnd = -9;
  let lastTreeScan = -9;
  let strikeTimer = 0;
  let strikeCount = 0;
  let fugaFired = false;
  let voidShatterFired = false;
  let shrineYaw = 0;

  let dark = 0;
  let white = 0;
  let flashVal = 0;
  let shake = 0;
  let fov = 0;
  let pace = 1;
  let cachedTrees = [];
  let cachedVictims = [];
  const victimsRef = { victims: null };
  const light = { x: 0, y: -999, z: 0, r: 1, c: [1, 1, 1], power: 0 };
  const shockPost = { at: V(), r: 1, p: 0 };

  function pickSlashTarget(out) {
    const u = Math.random();
    if (u < 0.35 && cachedTrees.length) {
      const tr = cachedTrees[Math.floor(Math.random() * cachedTrees.length)];
      return out.set(tr.x + rnd(0.5), tr.y + 0.6 + Math.random() * Math.min(6, tr.h ?? 6), tr.z + rnd(0.5));
    }
    for (let k = 0; k < 8; k++) {
      const a = Math.random() * TAU;
      const rr = 3.5 + (radius * 0.9 - 3.5) * Math.sqrt(Math.random());
      const x = centre.x + Math.cos(a) * rr;
      const z = centre.z + Math.sin(a) * rr;
      out.set(x, Math.max(world.ground(x, z), world.water) + 0.15 + Math.random() * Math.random() * 8, z);
      if (Math.hypot(x - centre.x, z - centre.z) > 3.2) return out;
    }
    return out;
  }

  function emitSlash(pA, pB, doRuin = true, width = 1) {
    const idx = cutIdx++ % MAX_SLASHES;
    lastCutClock = cutClock;
    aA.array.set([pA.x, pA.y, pA.z], idx * 3);
    aB.array.set([pB.x, pB.y, pB.z], idx * 3);
    aT.array[idx * 2] = cutClock;
    aT.array[idx * 2 + 1] = SLASH_LIFE * (0.7 + 0.6 * Math.random());
    aW.array[idx] = width;
    const pal = Math.random();
    aK.array[idx] = pal < 0.52 ? 0 : pal < 0.8 ? 1 : 2;
    aA.needsUpdate = aB.needsUpdate = aT.needsUpdate = aW.needsUpdate = aK.needsUpdate = true;

    if (width < 1.5) {
      for (const vic of cachedVictims) {
        const seg = tmp1.copy(pB).sub(pA);
        const proj = clamp(tmp5.copy(vic.p).sub(pA).dot(seg) / Math.max(1e-6, seg.lengthSq()), 0, 1);
        if (tmp5.copy(pA).addScaledVector(seg, proj).distanceTo(vic.p) < 0.95) vic.hurt(1);
      }
    }

    tmp1.copy(pA).lerp(pB, 0.5);
    let hitN = 0;
    if (doRuin && ruin) {
      try {
        ruin.blast?.(tmp1, 4.6, 2.8);
        hitN = 4;
      } catch (e) {}
    }
    tmp1.copy(pA).lerp(pB, Math.random());

    if (Math.random() < 0.055) {
      for (let q = 0; q < 2; q++) {
        fx.spawn({
          kind: 1, x: tmp1.x, y: tmp1.y, z: tmp1.z,
          vx: rnd(5.5), vy: rnd(5.5), vz: rnd(5.5),
          life: 0.22 + 0.22 * Math.random(), size: [0.055, 0.014],
          colour: Math.random() < 0.55 ? [1, 0.2, 0.1] : [1, 0.9, 0.85], drag: 2,
        });
      }
    }
    if (hitN && Math.random() < 0.34) {
      fx.spawn({
        kind: 2, x: tmp1.x + rnd(0.6), y: tmp1.y, z: tmp1.z + rnd(0.6),
        vx: rnd(1.2), vy: 0.7 + Math.random(), vz: rnd(1.2),
        life: 1 + Math.random(), size: [0.45, 1.8], colour: [0.72, 0.58, 0.54], alpha: 0.32, drag: 1,
      });
    }
    const gA = world.ground(pA.x, pA.z), gB = world.ground(pB.x, pB.z);
    if (world.digs && (pA.y < gA + 0.18 || pB.y < gB + 0.18) && gashBudget > 0 && Math.max(gA, gB) > world.water) {
      gashBudget--;
      world.gash([[pA.x, pA.z], [pB.x, pB.z]], 0.32, 0.82, { lip: 0.08, small: 2, later: true, relay: false });
    }
    if (hitN > 3 && cutClock - lastHitSnd > 0.13) {
      lastHitSnd = cutClock;
      heard?.('domain', { what: 'hit', kind: 'shrine', n: hitN, p: tmp1.clone() });
    }
    if (cutClock - lastCutSnd > 0.085) {
      lastCutSnd = cutClock;
      heard?.('domain', { what: 'cut', kind: 'shrine', p: tmp1.clone() });
    }
    return hitN;
  }

  function fireSweepCleave(camPos) {
    if (!cleave || cleave.phase !== 'idle') return false;
    camera.getWorldDirection(aimFwd);
    let found = false;
    for (let k = 0; k < 12 && !found; k++) {
      pickSlashTarget(pickP);
      tmp1.copy(pickP).sub(camPos);
      const len = tmp1.length();
      found = len > 4 && len < radius * 2 && tmp1.normalize().dot(aimFwd) > Math.cos(0.55);
    }
    if (!found) {
      tmp1.copy(aimFwd).applyAxisAngle(V(0, 1, 0), rnd(0.35));
      tmp1.y += rnd(0.2) - 0.1;
      tmp1.normalize();
    }
    aimSide.crossVectors(tmp1, V(0, 1, 0)).normalize().applyAxisAngle(tmp1, Math.random() * Math.PI);
    const span = Math.tan(0.22 + 0.22 * Math.random());
    slashA.copy(tmp1).addScaledVector(aimSide, -span).normalize();
    slashB.copy(tmp1).addScaledVector(aimSide, span).normalize();
    cleave.strike(camPos.clone(), slashA, slashB, {
      reach: radius * 1.55, red: 1, circle: true, after: false, pace: 4, stops: false, hold: false,
    });
    strikeCount++;
    return true;
  }

  function triggerExpansion(modeKey, pos) {
    const resolved = MODES[modeKey]?.kind ?? 'shrine';
    kind = resolved;
    phase = 'rise';
    phaseT = 0;
    liveT = 0;
    slashAccum = 0;
    gashBudget = 0;
    strikeTimer = 0.25;
    strikeCount = 0;
    fugaFired = false;
    voidShatterFired = false;
    centre.copy(pos);
    centre.y = Math.max(world.ground(centre.x, centre.z), world.water);

    camera.getWorldDirection(aimFwd);
    shrineYaw = Math.atan2(aimFwd.x, aimFwd.z);

    // Place Malevolent Shrine monolith 17.5m ahead facing the player so the FULL double-roofed horned shrine & Torii frame gloriously!
    shrineRoot.position.copy(centre);
    shrineEdifice.position.set(Math.sin(shrineYaw) * 17.5, 0, Math.cos(shrineYaw) * 17.5);
    shrineEdifice.rotation.y = shrineYaw + Math.PI;
    shrineEdifice.scale.setScalar(0.01);
    shrineDome.scale.setScalar(0.01);
    bloodPool.scale.setScalar(0.01);
    fugaPillar.visible = false;

    // Place Unlimited Void Singularity Eye centered majestically in the open sky ahead!
    voidRoot.position.copy(centre);
    voidEyeGroup.position.set(Math.sin(shrineYaw) * 21.5, 10.6, Math.cos(shrineYaw) * 21.5);
    voidEyeGroup.scale.setScalar(0.01);
    voidDome.scale.setScalar(0.01);
    voidFloor.scale.setScalar(0.01);

    white = resolved === 'void' ? 0.92 : 0.45;
    flashVal = 1.0;
    shake = resolved === 'void' ? 1.15 : 1.5;
    shockPost.at.copy(centre).setY(centre.y + 3);
    shockPost.r = radius * 1.25;
    shockPost.p = 1.0;

    heard?.('domain', { what: 'expand', kind: resolved, p: centre.clone() });

    const isVoid = resolved === 'void';
    for (let i = 0; i < 160; i++) {
      const a = Math.random() * TAU;
      const sp = 8 + 22 * Math.random();
      fx.spawn({
        kind: 1,
        x: centre.x, y: centre.y + 0.8 + Math.random() * 2.5, z: centre.z,
        vx: Math.cos(a) * sp, vy: rnd(3.5) + (isVoid ? 2.5 : 0.5), vz: Math.sin(a) * sp,
        life: 0.65 + 0.55 * Math.random(), size: [0.09, 0.02],
        colour: isVoid ? [0.78, 0.92, 1.0] : [1.0, 0.14, 0.08],
        drag: 1.4,
      });
    }
  }

  function clearAll() {
    phase = 'idle';
    kind = null;
    pendingKind = null;
    chargeT = 0;
    phaseT = 0;
    liveT = 0;
    dark = 0;
    white = 0;
    flashVal = 0;
    shake = 0;
    fov = 0;
    pace = 1;
    light.power = 0;
    shockPost.p = 0;
    shrineRoot.visible = false;
    voidRoot.visible = false;
    fugaPillar.visible = false;
    slashMesh.visible = false;
    aT.array.fill(-99);
    aT.needsUpdate = true;
  }

  const api = {
    get phase() { return phase; },
    get busy() { return phase !== 'idle'; },
    get charge() {
      if (phase === 'choose') return clamp(chargeT / 1.0, 0, 1);
      return (phase === 'rise' || phase === 'live') ? 1 : 0;
    },
    get centre() { return centre; },
    get radius() { return radius; },
    get size() { return radius; },
    set size(v) { radius = clamp(v, MIN_RADIUS, MAX_RADIUS); },
    set victims(fn) { victimsRef.victims = fn; },
    get kind() { return kind ?? pendingKind; },
    get pace() { return pace; },
    get dark() { return dark; },
    get white() { return white; },
    get shake() { return shake; },
    get fov() { return fov; },
    get shockPost() { return shockPost; },
    get gesture() {
      const k = kind ?? pendingKind ?? 'shrine';
      if (phase === 'choose') return k === 'void' ? 'domainVoidCharge' : 'domainShrineCharge';
      if (phase === 'rise' || phase === 'live') return k === 'void' ? 'domainVoidLive' : 'domainShrineLive';
      return 'domainIdle';
    },
    get tip() { return '左键: 伏魔御厨子   右键: 无量空处'; },
    light,
    get made() { return cutIdx; },
    get debug() {
      return {
        phase,
        kind: kind ?? pendingKind,
        radius: +radius.toFixed(1),
        charge: +api.charge.toFixed(2),
        liveT: +liveT.toFixed(2),
        pace: +pace.toFixed(3),
        dark: +dark.toFixed(2),
        slashes: cutIdx,
        strikes: strikeCount,
        fugaFired,
        voidShatterFired,
        shrineVisible: shrineRoot.visible,
        voidVisible: voidRoot.visible,
      };
    },
    mark(pA, pB, width = 1, life = SLASH_LIFE) {
      const idx = cutIdx++ % MAX_SLASHES;
      lastCutClock = cutClock;
      aA.array.set([pA.x, pA.y, pA.z], idx * 3);
      aB.array.set([pB.x, pB.y, pB.z], idx * 3);
      aT.array[idx * 2] = cutClock;
      aT.array[idx * 2 + 1] = life * (0.7 + 0.6 * Math.random());
      aW.array[idx] = width;
      const pal = Math.random();
      aK.array[idx] = pal < 0.5 ? 0 : pal < 0.8 ? 1 : 2;
      aA.needsUpdate = aB.needsUpdate = aT.needsUpdate = aW.needsUpdate = aK.needsUpdate = true;
      slashMesh.visible = true;
    },
    /**
     * Quick-cast hold flow:
     *   mode = 'shrine' (Left Click) or 'void' (Right Click).
     *   Hold 1.0s auto-expands, OR release after >=0.35s for snappy instant expansion!
     */
    hold(isDown, pos, dt, mode = 'shrine') {
      cooldown = Math.max(0, cooldown - dt);
      const want = MODES[mode]?.kind ?? 'shrine';
      if (phase === 'idle' && isDown && cooldown <= 0) {
        phase = 'choose';
        chargeT = 0;
        pendingKind = want;
        centre.copy(pos);
        heard?.('domain', { what: 'gather', kind: want, p: pos.clone() });
      }
      if (phase === 'choose') {
        if (!isDown) {
          if (chargeT >= 0.35) {
            triggerExpansion(pendingKind ?? want, pos);
          } else {
            phase = 'idle';
            pendingKind = null;
            chargeT = 0;
            cooldown = 0.22;
            heard?.('domain', { what: 'none' });
          }
          return;
        }
        centre.copy(pos);
        chargeT += dt;
        if (chargeT >= 1.0) {
          triggerExpansion(pendingKind ?? want, pos);
        }
      }
    },
    choose(modeKey) {
      if (phase !== 'choose') return false;
      const m = MODES[modeKey];
      if (!m) { heard?.('domain', { what: 'none' }); return true; }
      pendingKind = m.kind;
      triggerExpansion(m.kind, centre);
      return true;
    },
    cast(modeKey, pos) {
      if (phase !== 'idle') return false;
      triggerExpansion(modeKey, pos);
      return true;
    },
    cancel() {
      if (phase === 'choose') {
        phase = 'idle';
        pendingKind = null;
        chargeT = 0;
        cooldown = 0.2;
      }
    },
    clear() { clearAll(); },
    update(dt, realDt, camPos, timeStopped = false) {
      const simDt = timeStopped ? 0 : dt;
      const rDt = timeStopped ? 0 : realDt;
      cutClock += rDt;
      slashMesh.material.uniforms.uNowCut.value = cutClock;

      shake = Math.max(0, shake - realDt * 3.2);
      flashVal = Math.max(0, flashVal - realDt * 4.2);
      white = Math.max(0, white - realDt * 2.8);
      shockPost.p = Math.max(0, shockPost.p - realDt * 2.1);
      fov += (0 - fov) * Math.min(1, realDt * 4.5);
      light.power = 0;

      let targetDark = 0;
      let targetPace = 1;

      if (phase === 'choose') {
        const isVoid = pendingKind === 'void';
        const u = clamp(chargeT / 1.0, 0, 1);
        const rate = 68 * rDt;
        for (let k = Math.floor(rate) + +(Math.random() < rate % 1); k > 0; k--) {
          const a = Math.random() * TAU;
          const rr = (1.6 - 0.8 * u) + 0.6 * Math.random();
          fx.spawn({
            kind: 3,
            x: centre.x + Math.cos(a) * rr,
            y: centre.y + 0.15 + Math.random() * 1.9,
            z: centre.z + Math.sin(a) * rr,
            vx: -Math.sin(a) * (2.6 + 2.0 * u),
            vy: 0.45 + 0.6 * u,
            vz: Math.cos(a) * (2.6 + 2.0 * u),
            life: 0.42,
            size: [0.095, 0.025],
            colour: isVoid
              ? (Math.random() < 0.6 ? [0.68, 0.9, 1.0] : [0.22, 0.42, 0.98])
              : (Math.random() < 0.65 ? [1.0, 0.14, 0.08] : [0.22, 0.02, 0.04]),
          });
        }
        targetDark = 0.25 + 0.35 * u;
        fov = Math.min(fov, -5.5 * u);
        Object.assign(light, {
          x: centre.x, y: centre.y + 1.6, z: centre.z,
          r: 10 + 8 * u,
          c: isVoid ? [0.65, 1.25, 2.2] : [2.1, 0.22, 0.12],
          power: 0.55 + 0.65 * u,
        });
      } else if (phase === 'rise' || phase === 'live' || phase === 'fall') {
        phaseT += rDt;
        liveT += rDt;
        const isVoid = kind === 'void';
        let domeScale = 1;
        let domAlpha = 1;
        let crack = 0;
        let fugaK = 0;

        if (phase === 'rise') {
          const u = clamp(phaseT / RISE_DUR, 0, 1);
          const s5 = smooth5(u);
          domeScale = Math.max(0.02, s5);
          domAlpha = Math.min(1, u * 2.6);
          shake = Math.max(shake, (isVoid ? 0.55 : 0.95) * (1 - u) + 0.15);
          fov = -7.5 * (1 - s5);
          if (isVoid) {
            targetPace = 1 - 0.975 * s5;
          } else {
            // Crimson ground shock dust expanding outward with the dome
            const rate = 130 * rDt;
            for (let k = Math.floor(rate) + +(Math.random() < rate % 1); k > 0; k--) {
              const a = Math.random() * TAU;
              const px = centre.x + Math.cos(a) * radius * domeScale;
              const pz = centre.z + Math.sin(a) * radius * domeScale;
              fx.spawn({
                kind: 2, x: px, y: world.ground(px, pz) + 0.35, z: pz,
                vx: Math.cos(a) * 6.5, vy: 1.2 + Math.random(), vz: Math.sin(a) * 6.5,
                life: 1.1, size: [0.85, 3.0], colour: [0.34, 0.05, 0.05], alpha: 0.36, drag: 1.2,
              });
            }
          }
          if (u >= 1) {
            phase = 'live';
            phaseT = 0;
            liveT = 0;
            dmgTickAcc = 0;
            flashVal = 0.85;
            shake = Math.max(shake, isVoid ? 0.65 : 1.1);
            if (!isVoid) {
              try { ruin?.blast?.(V(centre.x, centre.y + 1.5, centre.z), 12, 2.2); } catch (e) {}
              try { areaHitCb?.(V(centre.x, centre.y + 2, centre.z), radius * 0.95, 2.8, null, 'domainShrine'); } catch (e) {}
            } else {
              try { areaHitCb?.(V(centre.x, centre.y + 2, centre.z), radius * 1.05, 1.8, null, 'domainVoid'); } catch (e) {}
            }
          }
        } else if (phase === 'live') {
          domAlpha = 1;
          if (isVoid) {
            // UNLIMITED VOID: absolute time/world freeze + surreal floating sensory overload!
            targetPace = 0.025;
            const dur = VOID_LIVE_DUR;
            dmgTickAcc += realDt;
            if (dmgTickAcc >= 0.42) {
              dmgTickAcc = 0;
              try { areaHitCb?.(V(centre.x, centre.y + 2, centre.z), radius * 1.05, 1.55, null, 'domainVoid'); } catch (e) {}
            }
            // Gentle luminous floating info motes
            if (Math.random() < 0.9) {
              const a = Math.random() * TAU;
              const rr = 3 + Math.random() * (radius * 0.78);
              fx.spawn({
                kind: 3,
                x: centre.x + Math.cos(a) * rr,
                y: centre.y + 0.8 + Math.random() * 14,
                z: centre.z + Math.sin(a) * rr,
                vx: rnd(0.25), vy: 0.25 + Math.random() * 0.5, vz: rnd(0.25),
                life: 1.4, size: [0.11, 0.03],
                colour: Math.random() < 0.5 ? [0.85, 0.95, 1.0] : [0.35, 0.72, 1.0],
              });
            }
            if (liveT >= dur - 0.55) {
              crack = clamp((liveT - (dur - 0.55)) / 0.55, 0, 1);
            }
            if (liveT >= dur) {
              // Spatial overload collapse shatter!
              phase = 'fall';
              phaseT = 0;
              if (!voidShatterFired) {
                voidShatterFired = true;
                white = 0.88;
                shake = 1.85;
                shockPost.at.copy(centre).setY(centre.y + 4);
                shockPost.r = radius * 1.45;
                shockPost.p = 1.0;
                if (world.digs && world.ground(centre.x, centre.z) >= world.water) {
                  try { world.dig(centre.x, centre.z, 13, 1.85); } catch (e) {}
                }
                try { ruin?.blast?.(V(centre.x, centre.y + 2.5, centre.z), radius * 0.95, 5.4); } catch (e) {}
                try { areaHitCb?.(V(centre.x, centre.y + 2.5, centre.z), radius * 1.15, 8.8, null, 'domainVoid'); } catch (e) {}
                try { ruin?.heave?.(centre.x, centre.z, 14, { sods: 28, clods: 64, power: 1.8, up: 1.5 }); } catch (e) {}
              }
              heard?.('domain', { what: 'end', kind: 'void', p: centre.clone() });
            }
          } else {
            // MALEVOLENT SHRINE: relentless Dismantle & Cleave slash storm + Fuga climax!
            dmgTickAcc += rDt;
            if (dmgTickAcc >= 0.30) {
              dmgTickAcc = 0;
              try { areaHitCb?.(V(centre.x, centre.y + 2, centre.z), radius * 1.05, 1.85, null, 'domainShrine'); } catch (e) {}
            }
            slashAccum -= rDt;
            gashBudget = Math.min(34, gashBudget + rDt * 88);
            cachedVictims = victimsRef.victims?.() ?? [];
            if (cutClock - lastTreeScan > 1) {
              lastTreeScan = cutClock;
              cachedTrees = world.trees.filter((tr, idx) => idx && !tr.gone && Math.hypot(tr.x - centre.x, tr.z - centre.z) < radius * 0.92);
            }
            while (slashAccum <= 0) {
              slashAccum += 1 / SLASH_RATE;
              if (cachedVictims.length && Math.random() < 0.008) {
                const vic = cachedVictims[Math.floor(Math.random() * cachedVictims.length)];
                tmp2.copy(vic.p).add(tmp1.set(rnd(0.6), rnd(0.6), rnd(0.6)));
              } else if (Math.random() < 0.34) {
                const a = Math.random() * TAU;
                const rr = 2.4 + (radius * 0.9 - 2.4) * Math.sqrt(Math.random());
                const gx = centre.x + Math.cos(a) * rr;
                const gz = centre.z + Math.sin(a) * rr;
                tmp2.set(gx, world.ground(gx, gz) - 0.15, gz);
              } else if (Math.random() < 0.5) {
                camera.getWorldDirection(aimFwd);
                tmp2.copy(camera.position).addScaledVector(aimFwd, 4.5 + 18 * Math.random()).add(tmp1.set(rnd(7.5), rnd(3.8), rnd(7.5)));
              } else {
                pickSlashTarget(tmp2);
              }
              tmp4.set(rnd(1), rnd(0.65), rnd(1)).normalize();
              const len = 2.4 + 4.4 * Math.random();
              tmp3.copy(tmp2).addScaledVector(tmp4, len * 0.5);
              tmp2.addScaledVector(tmp4, -len * 0.5);
              emitSlash(tmp2, tmp3, Math.random() < 0.012, 0.58 + 0.52 * Math.random());
            }
            if (strikes && (strikeTimer -= rDt) <= 0 && fireSweepCleave(camPos)) {
              strikeTimer = 0.34 * (0.85 + 0.3 * Math.random());
            }
            shake = Math.max(shake, 0.18);

            // Climax Finale: Fuga (灶·开) crimson furnace pillar in final 1.25s!
            if (liveT >= SHRINE_LIVE_DUR - 1.25) {
              fugaK = clamp((liveT - (SHRINE_LIVE_DUR - 1.25)) / 0.45, 0, 1);
              if (!fugaFired) {
                fugaFired = true;
                white = 0.58;
                shake = 1.65;
                shockPost.at.copy(centre).setY(centre.y + 5);
                shockPost.r = radius * 1.3;
                shockPost.p = 0.95;
                try { ruin?.blast?.(V(centre.x, centre.y + 2, centre.z), radius * 0.85, 5.2); } catch (e) {}
                try { areaHitCb?.(V(centre.x, centre.y + 2.5, centre.z), radius * 1.15, 9.5, null, 'domainFuga'); } catch (e) {}
                try { fire?.scorch?.(centre.x, centre.z, 18); fire?.ignite?.(centre.x, centre.z, 14, 0.85); } catch (e) {}
                heard?.('domain', { what: 'fuga', kind: 'shrine', p: centre.clone() });
              }
            }
            if (liveT >= SHRINE_LIVE_DUR) {
              phase = 'fall';
              phaseT = 0;
              heard?.('domain', { what: 'end', kind: 'shrine', p: centre.clone() });
            }
          }
        } else {
          // FALL / COLLAPSE
          const u = clamp(phaseT / FALL_DUR, 0, 1);
          domAlpha = (1 - u) ** 2;
          domeScale = 1 + 0.08 * u;
          crack = isVoid ? 1 : 0;
          fugaK = !isVoid && fugaFired ? (1 - u) : 0;
          if (u >= 1) {
            clearAll();
            cooldown = 1.1;
            return;
          }
        }

        // Update Active Form Visuals
        if (isVoid) {
          shrineRoot.visible = false;
          slashMesh.visible = cutClock - lastCutClock < 0.8;
          voidRoot.visible = domAlpha > 0.01;
          voidDome.scale.setScalar(Math.max(0.02, radius * 1.08 * domeScale));
          voidFloor.scale.setScalar(Math.max(0.02, radius * domeScale));
          voidDomeMat.uniforms.uTime.value = cutClock;
          voidDomeMat.uniforms.uOn.value = domAlpha;
          voidDomeMat.uniforms.uCrack.value = crack;
          voidFloorMat.uniforms.uTime.value = cutClock;
          voidFloorMat.uniforms.uOn.value = domAlpha;

          const eyeScale = smooth5(clamp(domeScale * 1.1, 0, 1)) * (phase === 'fall' ? (1 - clamp(phaseT / FALL_DUR, 0, 1)) : 1);
          voidEyeGroup.scale.setScalar(Math.max(0.01, eyeScale));
          voidEyeGroup.position.y = 10.6 + Math.sin(cutClock * 1.2) * 0.45;
          haloMat.uniforms.uTime.value = cutClock;
          haloMat.uniforms.uOn.value = domAlpha;
          infoRingMat.uniforms.uTime.value = cutClock;
          infoRingMat.uniforms.uOn.value = domAlpha;
          for (const r of voidRings) {
            r.mesh.rotation.z += realDt * r.spd;
          }
          shardMat.opacity = domAlpha * 0.72;
          for (const s of voidShards) {
            s.mesh.position.y = s.baseY + Math.sin(cutClock * 0.7 + s.phase) * 0.25;
            s.mesh.rotation.y += realDt * 0.25;
          }

          targetDark = 0.82 * domAlpha;
          Object.assign(light, {
            x: centre.x + voidEyeGroup.position.x * 0.5,
            y: centre.y + 12,
            z: centre.z + voidEyeGroup.position.z * 0.5,
            r: radius * 1.8,
            c: [0.55, 1.35, 2.6],
            power: domAlpha * (0.95 + 0.55 * flashVal),
          });
        } else {
          voidRoot.visible = false;
          shrineRoot.visible = domAlpha > 0.01;
          slashMesh.visible = phase !== 'rise' || cutClock - lastCutClock < 0.8;
          shrineDome.scale.setScalar(Math.max(0.02, radius * domeScale));
          bloodPool.scale.setScalar(Math.max(0.02, radius * domeScale));
          shrineDomeMat.uniforms.uOn.value = domAlpha;
          shrineDomeMat.uniforms.uFlash.value = flashVal;
          shrineDomeMat.uniforms.uFuga.value = fugaK;
          bloodPoolMat.uniforms.uTime.value = cutClock;
          bloodPoolMat.uniforms.uOn.value = domAlpha;
          bloodPoolMat.uniforms.uFuga.value = fugaK;
          mawGlowMat.uniforms.uTime.value = cutClock;

          // Shrine rises majestically from the blood pool!
          const riseK = phase === 'rise' ? smooth5(clamp(phaseT / RISE_DUR, 0, 1)) : phase === 'fall' ? (1 - smooth5(clamp(phaseT / FALL_DUR, 0, 1))) : 1;
          shrineEdifice.scale.setScalar(Math.max(0.01, 0.2 + 0.8 * riseK));
          shrineEdifice.position.y = -4.2 * (1 - riseK);

          fugaPillar.visible = fugaK > 0.02;
          if (fugaPillar.visible) {
            fugaPillar.position.set(shrineEdifice.position.x, 18, shrineEdifice.position.z);
            fugaPillar.scale.set(0.75 + 0.85 * fugaK, 0.6 + 0.5 * fugaK, 0.75 + 0.85 * fugaK);
            fugaMat.uniforms.uTime.value = cutClock;
            fugaMat.uniforms.uAlpha.value = fugaK * 0.92;
          }

          targetDark = 0.66 * domAlpha;
          Object.assign(light, {
            x: centre.x,
            y: centre.y + 8,
            z: centre.z,
            r: radius * 1.7,
            c: fugaK > 0.1 ? [2.8, 0.85, 0.22] : [2.4, 0.22, 0.12],
            power: domAlpha * (0.78 + 0.65 * flashVal + 0.9 * fugaK),
          });
        }

        const distFade = Math.max(0.15, 1 - Math.hypot(centre.x - camPos.x, centre.z - camPos.z) / (radius * 3));
        shake *= distFade;
      } else {
        shrineRoot.visible = false;
        voidRoot.visible = false;
        slashMesh.visible = cutClock - lastCutClock < 0.8;
      }

      dark += (targetDark - dark) * Math.min(1, realDt * (targetDark > dark ? 4.5 : 2.6));
      pace += (targetPace - pace) * Math.min(1, realDt * 8.5);
    },
    setHandlers({ onAreaHit: cb } = {}) {
      if (cb) areaHitCb = cb;
    },
  };

  return api;
}
