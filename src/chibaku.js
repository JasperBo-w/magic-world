import * as THREE from 'three';
import { AIR, GROUND, CELLS } from './air.js';

// 地爆天星 / 天碍震星（Chibaku Tensei & Tengai Shinsei）：
// - 左键按住（>= 0.45s）：合掌凝聚漆黑轮回引力核并升空，展开黑紫引力环与 28 道引力牵引丝，
//   将周围真实建筑石块、树木与带草皮岩块强行撕裂吸上天，层层压实成 25m+ 悬浮巨行星（带碎石星环与紫电裂隙）；
// - 松手悬停：行星在准星前方高空压迫性自转，地面投影紫色落点准环；
// - 再点左键：指哪砸哪，巨星拖着熔岩再入烈焰高速贯地，触发 2 帧黑白漫画冲击帧与巨坑毁灭；
// - 点右键（悬停中或下落途中）：天顶撕开炽红裂隙，降下第二颗 34m 级熔岩巨星「天碍震星」狠狠撞碎并压平山谷！

const TAU = Math.PI * 2;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const sstep = (a, b, v) => {
  const t = clamp01((v - a) / Math.max(1e-6, b - a));
  return t * t * (3 - 2 * t);
};

const SLAB_POOL = 260;
const BELT_COUNT = 72;
const TETHER_COUNT = 28;
const R_MIN = 2.2;
const R_MAX = 12.2;
const HOVER_ALT = 21.5;
const HOVER_LIMIT = 22.0;

export function createChibaku({
  scene,
  world,
  air,
  fx,
  fire = null,
  ruin = null,
  gather = null,
  flash = null,
  shock = null,
  onAreaHit = null,
  onOrbHit = null,
  say = null,
}) {
  const U = air.uniforms;
  const rnd = fx.rnd;
  const Y = V(0, 1, 0);
  const axis = V(0.24, 1.0, 0.18).normalize();
  const Qm = new THREE.Quaternion();
  const Qi = new THREE.Quaternion();
  const qA = new THREE.Quaternion();
  const qB = new THREE.Quaternion();
  const M = new THREE.Matrix4();
  const S = V();
  const tA = V();
  const tB = V();
  const tC = V();
  const flat = V();

  // ---- 1. Pitch-black gravity core + Rinnegan ripple aura ----
  const orb = new THREE.Mesh(
    new THREE.SphereGeometry(1, 36, 24),
    new THREE.MeshBasicMaterial({ color: 0x05020a, fog: false }),
  );
  const aura = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uNow: { value: 0 },
        uOn: { value: 0 },
        uTint: { value: new THREE.Vector3(0.68, 0.42, 1.0) },
      },
      vertexShader: /* glsl */ `
        varying vec2 vC;
        void main() {
          vC = uv * 2.0 - 1.0;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float uNow, uOn;
        uniform vec3 uTint;
        varying vec2 vC;
        void main() {
          float r = length(vC) * 4.5;
          float out_ = max(r - 0.92, 0.0);
          float a = atan(vC.y, vC.x);
          float rim = exp(-out_ * 8.5) * 1.65 + exp(-out_ * 1.9) * 0.55;
          float ripple = 0.72 + 0.28 * sin(r * 11.0 - uNow * 10.0 + sin(a * 4.0));
          float mask = smoothstep(0.84, 0.98, r) * (1.0 - smoothstep(3.2, 4.5, r));
          float intensity = rim * ripple * mask * uOn;
          if (intensity < 0.003) discard;
          gl_FragColor = vec4(mix(uTint, vec3(0.95, 0.88, 1.0), exp(-out_ * 6.0)) * intensity, 1.0);
        }`,
    }),
  );
  aura.renderOrder = 8;

  // ---- 2. Inner core sphere of star 1 (packed earth & glowing electric-violet fractures) ----
  const core = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1, 4),
    new THREE.ShaderMaterial({
      uniforms: {
        uCrack: { value: 0 },
        uHot: { value: 0 },
        uPurple: { value: 1 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vW, vO, vN;
        void main() {
          vO = position;
          vN = normalize(mat3(modelMatrix) * position);
          vec4 w = modelMatrix * vec4(position, 1.0);
          vW = w.xyz;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: AIR + GROUND + CELLS + /* glsl */ `
        uniform float uCrack, uHot, uPurple;
        varying vec3 vW, vO, vN;
        void main() {
          vec3 n = normalize(vN);
          vec3 qo = vO * 2.6 + (vec3(aNoise3(vO * 2.1), aNoise3(vO * 2.1 + 7.0), aNoise3(vO * 2.1 + 13.0)) - 0.5) * 1.25;
          float edge, e2; vec3 id, cen, id2, c2;
          cells3(qo, edge, id, cen);
          cells3(qo * 2.7 + 3.0, e2, id2, c2);
          vec3 nf = normalize(n + (id - 0.5) * 0.85 + (id2 - 0.5) * 0.42);
          vec3 vv = normalize(vW - cameraPosition);
          vec3 alb = mix(uEarth * vec3(0.28, 0.23, 0.21), vec3(0.36, 0.34, 0.35), step(0.45, id.x))
                   * (0.65 + 0.5 * id.y) * (0.28 + 0.72 * smoothstep(0.0, 0.08, edge));
          vec3 body = lit(alb, max(dot(nf, uSun), 0.0), 0.45 + 0.55 * nf.y);
          float rim = pow(1.0 - abs(dot(nf, vv)), 2.4);
          vec3 violet = vec3(0.68, 0.38, 1.0) * (1.0 - smoothstep(0.0, 0.1, edge)) * (0.35 + uCrack * 2.6) * uPurple;
          violet += vec3(0.55, 0.32, 0.96) * rim * 0.65 * uPurple;
          vec3 magma = vec3(1.0, 0.34, 0.06) * uHot * smoothstep(0.15, -1.0, n.y) * 1.5;
          gl_FragColor = vec4(air(body, vW) + violet + magma, 1.0);
        }`,
    }),
  );
  air.share(core.material);

  // ---- 3. Faceted rock & turf slabs sucked up into star 1 ----
  const stoneGeo = (() => {
    const g = new THREE.IcosahedronGeometry(1, 2);
    const p = g.attributes.position;
    const h = (x, y, z) => {
      const s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453;
      return s - Math.floor(s);
    };
    const noise = (x, y, z) => {
      const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
      const fx_ = x - ix, fy = y - iy, fz = z - iz;
      const w = (t) => t * t * (3 - 2 * t);
      const a = w(fx_), b = w(fy), c = w(fz);
      const L = (u, v, t) => u + (v - u) * t;
      return L(
        L(L(h(ix, iy, iz), h(ix + 1, iy, iz), a), L(h(ix, iy + 1, iz), h(ix + 1, iy + 1, iz), a), b),
        L(L(h(ix, iy, iz + 1), h(ix + 1, iy, iz + 1), a), L(h(ix, iy + 1, iz + 1), h(ix + 1, iy + 1, iz + 1), a), b),
        c,
      );
    };
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const k = 0.72 + 0.52 * noise(x * 1.4 + 4, y * 1.4, z * 1.4) + 0.22 * noise(x * 3.1, y * 3.1 + 8, z * 3.1);
      const top = y > 0 ? 0.44 * Math.pow(y, 0.62) : y * 0.9 * (0.75 + 0.5 * noise(x * 2 + 1, 4, z * 2));
      const wide = y > 0 ? 1 : 1 - 0.44 * y * y;
      p.setXYZ(i, x * k * wide, top, z * k * wide);
    }
    return g;
  })();
  const lookAttr = new THREE.InstancedBufferAttribute(new Float32Array(SLAB_POOL * 2), 2);
  const hitAttr = new THREE.InstancedBufferAttribute(new Float32Array(SLAB_POOL).fill(-99), 1);
  stoneGeo.setAttribute('aLook', lookAttr);
  stoneGeo.setAttribute('aHit', hitAttr);

  const slabMat = new THREE.ShaderMaterial({
    uniforms: {
      uCrack: { value: 0 },
      uDeep: { value: 0 },
      uHot: { value: 0 },
      uBall: { value: new THREE.Vector4(0, -999, 0, 1) },
    },
    vertexShader: /* glsl */ `
      attribute vec2 aLook;
      attribute float aHit;
      varying vec3 vW, vL;
      varying vec2 vLook;
      varying float vHit;
      void main() {
        vL = position;
        vLook = aLook;
        vHit = aHit;
        vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: AIR + GROUND + CELLS + /* glsl */ `
      uniform float uCrack, uDeep, uHot;
      uniform vec4 uBall;
      varying vec3 vW, vL;
      varying vec2 vLook;
      varying float vHit;
      void main() {
        vec3 n = normalize(cross(dFdx(vW), dFdy(vW)));
        vec3 v = normalize(vW - cameraPosition);
        float turf = step(vLook.x, 0.5) * smoothstep(0.2, 0.36, vL.y + 0.1 * aNoise3(vL * 5.0 + vLook.y * 9.0));
        vec3 green = mix(mix(uG1, uG2, vLook.y), uG4, 0.35 * aNoise3(vL * 2.3 + vLook.y * 31.0)) * (0.62 + 0.38 * aNoise3(vL * 9.0));
        float band = aNoise3(vec3(vL.x * 1.5, vL.y * 7.0, vL.z * 1.5) + vLook.y * 17.0);
        vec3 earth = mix(uEarth * vec3(0.34, 0.27, 0.21), uEarth * vec3(0.60, 0.48, 0.36), band);
        vec3 rock = mix(vec3(0.28, 0.26, 0.30), vec3(0.48, 0.45, 0.46), band);
        vec3 albedo = mix(vLook.x > 1.5 ? rock : earth, green, turf);
        float fis = 0.0, lightIn = 0.0;
        float fresh = exp(-max(uNow - vHit, 0.0) * 4.5) * step(vHit - 0.01, uNow);
        if (uDeep > 0.0 || fresh > 0.02) {
          float e1; vec3 i1, c1;
          cells3((vL + vLook.y * 23.0) * 1.55, e1, i1, c1);
          fis = (1.0 - smoothstep(0.0, 0.024, e1)) * min(uDeep, 1.0);
          lightIn = max((1.0 - smoothstep(0.0, 0.09, e1)) * uCrack, (1.0 - smoothstep(0.0, 0.12, e1)) * fresh);
          lightIn *= 1.0 - smoothstep(uBall.w * 1.1, uBall.w * 1.55, distance(vW, uBall.xyz));
        }
        albedo *= 1.0 - 0.7 * fis;
        vec3 col = lit(albedo, max(dot(n, uSun), 0.0), 0.45 + 0.55 * n.y);
        float rim = pow(1.0 - abs(dot(n, v)), 2.6);
        col += vec3(0.55, 0.32, 1.0) * rim * 0.42;
        vec3 heatIn = vec3(0.0);
        if (uHot > 0.0) {
          float low = (uBall.y - vW.y) / max(uBall.w, 1.0);
          heatIn = mix(vec3(1.0, 0.22, 0.04), vec3(1.0, 0.82, 0.5), smoothstep(0.35, 1.0, low))
                 * smoothstep(-0.25, 0.9, low) * (0.35 + 0.65 * max(-n.y, 0.0)) * uHot * 1.6;
        }
        gl_FragColor = vec4(air(col, vW) + vec3(0.74, 0.46, 1.0) * lightIn * 2.4 + heatIn, 1.0);
      }`,
  });
  air.share(slabMat);
  const slabs = new THREE.InstancedMesh(stoneGeo, slabMat, SLAB_POOL);
  slabs.frustumCulled = false;
  slabs.count = 0;
  scene.add(slabs);

  // ---- 4. Orbiting equatorial shard belt ----
  const beltMat = new THREE.ShaderMaterial({
    uniforms: { uGlow: { value: 1 } },
    vertexShader: /* glsl */ `
      varying vec3 vW, vN;
      void main() {
        vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vW = w.xyz;
        vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: AIR + /* glsl */ `
      uniform float uGlow;
      varying vec3 vW, vN;
      void main() {
        vec3 n = normalize(vN);
        vec3 v = normalize(vW - cameraPosition);
        float rim = pow(1.0 - abs(dot(n, v)), 2.2);
        vec3 col = lit(vec3(0.24, 0.21, 0.26), max(dot(n, uSun), 0.0), 0.5 + 0.5 * n.y);
        col += vec3(0.66, 0.40, 1.0) * rim * 0.9 * uGlow;
        gl_FragColor = vec4(air(col, vW), 1.0);
      }`,
  });
  air.share(beltMat);
  const belt = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), beltMat, BELT_COUNT);
  belt.frustumCulled = false;
  belt.count = 0;
  scene.add(belt);
  const beltSeeds = Array.from({ length: BELT_COUNT }, (_, i) => ({
    angle: (i / BELT_COUNT) * TAU + (i % 5) * 0.13,
    radK: 1.24 + (i % 7) * 0.085,
    yOff: ((i % 9) - 4) * 0.42,
    speed: (0.65 + (i % 5) * 0.16) * (i % 2 === 0 ? 1 : -0.82),
    sx: 0.45 + (i % 4) * 0.24,
    sy: 0.35 + (i % 3) * 0.22,
    sz: 0.45 + ((i + 2) % 4) * 0.22,
  }));

  // ---- 5. Three counter-rotating tilted violet-black gravity rings ----
  const gravGroup = new THREE.Group();
  gravGroup.visible = false;
  scene.add(gravGroup);
  const gravRingMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uNow: { value: 0 }, uPower: { value: 0 }, uHue: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uNow, uPower, uHue;
      varying vec2 vUv;
      void main() {
        if (uPower < 0.004) discard;
        vec2 q = (vUv - 0.5) * 2.0;
        float r = length(q);
        if (r > 1.0 || r < 0.62) discard;
        float a = atan(q.y, q.x);
        float ring = exp(-pow((r - 0.86) * 24.0, 2.0)) * 1.4 + exp(-pow((r - 0.72) * 32.0, 2.0)) * 0.65;
        float arc = 0.5 + 0.5 * sin(a * 5.0 - uNow * 7.5 + uHue * 3.0);
        float glyph = step(0.35, sin(a * 24.0 + uNow * 4.0)) * exp(-pow((r - 0.79) * 28.0, 2.0)) * 0.55;
        float I = (ring * (0.45 + 0.55 * arc) + glyph) * uPower;
        vec3 col = mix(vec3(0.56, 0.28, 1.0), vec3(0.92, 0.78, 1.0), arc * 0.5);
        gl_FragColor = vec4(col * I * 1.35, clamp(I, 0.0, 0.95));
      }`,
  });
  const gravRings = [0, 1, 2].map((idx) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), gravRingMat);
    m.rotation.set(0.45 + idx * 0.72, idx * 1.05, idx * 0.64);
    m.scale.setScalar(1 + idx * 0.18);
    gravGroup.add(m);
    return m;
  });

  // ---- 6. 28 gravitational tether ribbons pulling debris from ground to core ----
  const tetherFromAttr = new THREE.InstancedBufferAttribute(new Float32Array(TETHER_COUNT * 3), 3);
  const tetherSeedAttr = new THREE.InstancedBufferAttribute(new Float32Array(TETHER_COUNT * 2), 2);
  const tetherGeo = new THREE.PlaneGeometry(1, 1, 1, 22);
  tetherGeo.setAttribute('aFrom', tetherFromAttr);
  tetherGeo.setAttribute('aSeed', tetherSeedAttr);
  const tetherMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uNow: { value: 0 },
      uPower: { value: 0 },
      uCore: { value: new THREE.Vector4(0, 30, 0, 6) },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aFrom;
      attribute vec2 aSeed;
      uniform float uNow;
      uniform vec4 uCore;
      varying vec2 vSt;
      varying float vSeed;
      void main() {
        vSt = uv;
        vSeed = aSeed.x;
        float s = uv.y;
        float twist = aSeed.y + uNow * (1.8 + aSeed.x * 1.1) + s * 4.5;
        vec3 arch = vec3(cos(twist), 0.15, sin(twist)) * sin(s * 3.14159) * (2.4 + aSeed.x * 3.6);
        vec3 center = mix(aFrom, uCore.xyz, pow(s, 0.78)) + arch;
        vec3 camDir = normalize(cameraPosition - center);
        vec3 tangent = normalize(uCore.xyz - aFrom + vec3(0.001));
        vec3 side = normalize(cross(camDir, tangent));
        float width = mix(0.32, 0.07, s) * (0.7 + 0.5 * sin(s * 18.0 - uNow * 9.0 + aSeed.y));
        vec3 worldPos = center + side * (uv.x - 0.5) * width;
        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uNow, uPower;
      varying vec2 vSt;
      varying float vSeed;
      void main() {
        if (uPower < 0.004) discard;
        float edge = 1.0 - abs(vSt.x * 2.0 - 1.0);
        float coreLine = pow(edge, 2.4);
        float pulse = 0.45 + 0.55 * sin(vSt.y * 22.0 - uNow * 14.0 + vSeed * 12.0);
        float endFade = smoothstep(0.0, 0.14, vSt.y) * smoothstep(1.0, 0.85, vSt.y);
        float I = coreLine * pulse * endFade * uPower;
        vec3 col = mix(vec3(0.42, 0.16, 0.92), vec3(0.88, 0.72, 1.0), coreLine * 0.7);
        gl_FragColor = vec4(col * I * 1.45, clamp(I, 0.0, 0.9));
      }`,
  });
  const tetherInst = new THREE.InstancedMesh(tetherGeo, tetherMat, TETHER_COUNT);
  tetherInst.frustumCulled = false;
  tetherInst.visible = false;
  tetherInst.renderOrder = 7;
  scene.add(tetherInst);

  // ---- 7. Re-entry fire cap & tail for dropping stars ----
  const makeBurnShell = () => {
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uHot: { value: 0 }, uNow: { value: 0 }, uViolet: { value: 0.4 } },
      vertexShader: /* glsl */ `
        varying vec3 vP, vW, vNw;
        void main() {
          vec3 p = position;
          vP = position;
          if (p.y > 0.0) { p.xz *= 1.0 - 0.52 * p.y * p.y; p.y *= 3.8; }
          vNw = normalize(position * vec3(1.0, position.y > 0.0 ? 0.3 : 1.0, 1.0));
          vec4 w = modelMatrix * vec4(p, 1.0);
          vW = w.xyz;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: AIR + /* glsl */ `
        uniform float uHot, uViolet;
        varying vec3 vP, vW, vNw;
        void main() {
          if (uHot < 0.004) discard;
          float h = vP.y;
          float a = atan(vP.z, vP.x);
          float rim = 1.0 - abs(dot(normalize(vNw), normalize(cameraPosition - vW)));
          float lick = aNoise(vec2(a * 4.0, h * 2.6 - uNow * 7.5)) * 0.6 + aNoise(vec2(a * 11.0 + 3.0, h * 6.0 - uNow * 14.0)) * 0.4;
          float front = smoothstep(0.25, -1.0, h);
          float tail = step(0.0, h) * (1.0 - h) * (1.0 - h);
          float I = (front * (0.14 + 1.85 * pow(rim, 2.0)) * (0.6 + 0.6 * lick) + tail * pow(rim, 2.1) * smoothstep(0.22, 0.78, lick + 0.35 * (1.0 - h)) * 1.15) * uHot;
          vec3 col = mix(vec3(1.0, 0.24, 0.04), vec3(1.0, 0.72, 0.28), smoothstep(0.45, -0.55, h));
          col = mix(col, vec3(0.76, 0.45, 1.0), uViolet * smoothstep(0.0, 0.8, h) * 0.6);
          col = mix(col, vec3(1.0, 0.96, 0.88), smoothstep(-0.48, -1.0, h) * 0.85);
          if (I < 0.004) discard;
          gl_FragColor = vec4(col * I * 1.65, 1.0);
        }`,
    });
    air.share(mat);
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), mat);
    m.visible = false;
    m.frustumCulled = false;
    m.renderOrder = 7;
    scene.add(m);
    return m;
  };
  const burn1 = makeBurnShell();
  const burn2 = makeBurnShell();

  // ---- 8. Tengai Shinsei second colossal volcanic meteor + sky rift ----
  const meteor2Geo = (() => {
    const g = new THREE.IcosahedronGeometry(1, 4);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const disp = 0.84 + 0.18 * Math.sin(x * 5.2 + y * 3.1) * Math.cos(z * 4.7 - x * 2.1)
                 + 0.09 * Math.sin(y * 11.0 + z * 8.0);
      p.setXYZ(i, x * disp, y * disp * 0.94, z * disp);
    }
    g.computeVertexNormals();
    return g;
  })();
  const meteor2 = new THREE.Mesh(
    meteor2Geo,
    new THREE.ShaderMaterial({
      uniforms: { uHot: { value: 0.85 }, uCrack: { value: 1.0 } },
      vertexShader: /* glsl */ `
        varying vec3 vW, vO, vN;
        void main() {
          vO = position;
          vN = normalize(mat3(modelMatrix) * normal);
          vec4 w = modelMatrix * vec4(position, 1.0);
          vW = w.xyz;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: AIR + GROUND + CELLS + /* glsl */ `
        uniform float uHot, uCrack;
        varying vec3 vW, vO, vN;
        void main() {
          vec3 n = normalize(vN);
          vec3 qo = vO * 2.4 + (vec3(aNoise3(vO * 2.0), aNoise3(vO * 2.0 + 5.0), aNoise3(vO * 2.0 + 11.0)) - 0.5) * 1.1;
          float edge; vec3 id, cen;
          cells3(qo, edge, id, cen);
          vec3 nf = normalize(n + (id - 0.5) * 0.72);
          vec3 basalt = mix(vec3(0.14, 0.11, 0.13), vec3(0.30, 0.24, 0.22), id.x);
          vec3 body = lit(basalt, max(dot(nf, uSun), 0.0), 0.45 + 0.55 * nf.y);
          float seam = 1.0 - smoothstep(0.0, 0.095, edge);
          vec3 lava = vec3(1.0, 0.36, 0.06) * seam * (0.9 + 1.5 * uCrack);
          float under = smoothstep(0.2, -1.0, n.y) * uHot;
          vec3 glow = mix(vec3(1.0, 0.28, 0.05), vec3(1.0, 0.82, 0.38), under) * under * 1.45;
          gl_FragColor = vec4(air(body, vW) + lava + glow, 1.0);
        }`,
    }),
  );
  air.share(meteor2.material);

  const skyRift = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: { uNow: { value: 0 }, uOn: { value: 0 } },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float uNow, uOn;
        varying vec2 vUv;
        void main() {
          if (uOn < 0.004) discard;
          vec2 q = (vUv - 0.5) * 2.0;
          float r = length(q);
          if (r > 1.0) discard;
          float a = atan(q.y, q.x);
          float swirl = 0.5 + 0.5 * sin(a * 6.0 - uNow * 4.5 + r * 8.0);
          float ring = exp(-pow((r - 0.64) * 8.0, 2.0)) * 1.15;
          float core = exp(-r * r * 3.8) * 1.3;
          float I = (ring * (0.6 + 0.4 * swirl) + core) * (1.0 - smoothstep(0.8, 1.0, r)) * uOn;
          vec3 col = mix(vec3(0.72, 0.24, 0.96), vec3(1.0, 0.42, 0.14), core * 0.7 + swirl * 0.25);
          gl_FragColor = vec4(col * I, clamp(I, 0.0, 0.95));
        }`,
    }),
  );
  skyRift.rotation.x = -Math.PI * 0.5;
  skyRift.renderOrder = 7;

  // ---- 9. Ground aim reticle during hover + mid-air collision shockwave ring ----
  const aimRing = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: { uNow: { value: 0 }, uOn: { value: 0 } },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float uNow, uOn;
        varying vec2 vUv;
        void main() {
          if (uOn < 0.004) discard;
          vec2 q = (vUv - 0.5) * 2.0;
          float r = length(q);
          if (r > 1.0) discard;
          float a = atan(q.y, q.x);
          float outer = exp(-pow((r - 0.92) * 28.0, 2.0));
          float inner = exp(-pow((r - 0.56) * 26.0, 2.0)) * 0.65;
          float crossMark = exp(-pow(min(abs(q.x), abs(q.y)) * 34.0, 2.0)) * step(0.18, r) * step(r, 0.92) * 0.45;
          float spin = 0.75 + 0.25 * sin(a * 6.0 - uNow * 4.5);
          float I = (outer + inner + crossMark) * spin * uOn;
          gl_FragColor = vec4(vec3(0.72, 0.45, 1.0) * I * 1.4, clamp(I, 0.0, 0.9));
        }`,
    }),
  );
  aimRing.rotation.x = -Math.PI * 0.5;
  aimRing.renderOrder = 6;

  const collideRing = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: { uOn: { value: 0 } },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float uOn;
        varying vec2 vUv;
        void main() {
          if (uOn < 0.004) discard;
          float r = length((vUv - 0.5) * 2.0);
          if (r > 1.0) discard;
          float band = exp(-pow((r - 0.85) * 18.0, 2.0));
          vec3 col = mix(vec3(0.74, 0.42, 1.0), vec3(1.0, 0.62, 0.22), 0.45);
          gl_FragColor = vec4(col * band * uOn * 2.2, clamp(band * uOn, 0.0, 0.95));
        }`,
    }),
  );
  collideRing.rotation.x = -Math.PI * 0.5;
  collideRing.renderOrder = 8;

  for (const m of [orb, aura, core, meteor2, skyRift, aimRing, collideRing]) {
    m.visible = false;
    m.frustumCulled = false;
    scene.add(m);
  }

  // ---- 10. State & slab pool ----
  const C = V();
  const G = V();
  const dropFrom = V();
  const dropTarget = V();
  const dropAim = V();
  const coreStart = V();
  const M2 = V();
  const shockPost = { at: V(), r: 1, p: 0 };
  const light = { x: 0, y: -999, z: 0, power: 0, radius: 56, colour: [0.66, 0.38, 1.0] };
  const lens = { on: false, centre: V(), radius: 1, power: 0, pull: 0, reach: 30 };

  const pool = [];
  const free = [];
  for (let i = SLAB_POOL - 1; i >= 0; i--) free.push(i);
  let used = 0;

  let phase = 'idle';
  let age = 0;
  let phaseT = 0;
  let hoverT = 0;
  let charge = 0;
  let R = R_MIN;
  let R2 = 15;
  let spin = 0;
  let heldStones = 0;
  let crushStage = 0;
  let digTimer = 0;
  let crack = 0;
  let deep = 0;
  let hot1 = 0;
  let hot2 = 0;
  let dark = 0;
  let fov = 0;
  let white = 0;
  let blaze = 0;
  let shake = 0;
  let pace = 1;
  let pausePaceT = 0;
  let ink = 0;
  let inkQueue = [];
  let collided = false;
  let collideRingT = 9;
  let prevDown = false;
  let prevRmb = false;
  let cooldownOut = 0;
  let warming = 0;
  let lastImpactTengai = false;
  let chargeAudioT = 0;
  let slabAudioT = 0;

  const clampX = (v) => Math.max(-180, Math.min(180, v));
  const clampZ = (v) => Math.max(-500, Math.min(180, v));

  function computeAimPoint(camera, dir, hit, minDist = 18, maxDist = 76) {
    flat.set(dir.x, 0, dir.z);
    if (flat.lengthSq() < 1e-4) flat.set(0, 0, -1);
    else flat.normalize();
    if (!hit?.none && hit?.point) tA.copy(hit.point);
    else tA.copy(camera.position).addScaledVector(flat, 36);
    const d = Math.hypot(tA.x - camera.position.x, tA.z - camera.position.z);
    const lo = hit?.boss ? 8 : minDist;
    if (d < lo) {
      tA.x = camera.position.x + flat.x * lo;
      tA.z = camera.position.z + flat.z * lo;
    } else if (d > maxDist) {
      tA.x = camera.position.x + flat.x * maxDist;
      tA.z = camera.position.z + flat.z * maxDist;
    }
    tA.x = clampX(tA.x);
    tA.z = clampZ(tA.z);
    tA.y = Math.max(world.ground(tA.x, tA.z), world.water);
    return tA;
  }

  function resetVisuals() {
    orb.visible = false;
    aura.visible = false;
    core.visible = false;
    gravGroup.visible = false;
    tetherInst.visible = false;
    burn1.visible = false;
    burn2.visible = false;
    meteor2.visible = false;
    skyRift.visible = false;
    aimRing.visible = false;
    collideRing.visible = false;
    belt.count = 0;
    belt.instanceMatrix.needsUpdate = true;
    for (const s of pool) if (s?.on) s.on = false;
    free.length = 0;
    for (let i = SLAB_POOL - 1; i >= 0; i--) free.push(i);
    for (let i = 0; i < used; i++) slabs.setMatrixAt(i, M.makeScale(0, 0, 0));
    slabs.instanceMatrix.needsUpdate = true;
    used = 0;
    slabs.count = 0;
  }

  function cancel() {
    if (phase !== 'idle' && phase !== 'after') say?.('chibakuCancel', {});
    if (heldStones > 0 && (!gather || gather.phase === 'idle')) {
      try { ruin?.moonBurst?.(C, 0); } catch {}
    }
    heldStones = 0;
    phase = 'idle';
    age = 0;
    phaseT = 0;
    hoverT = 0;
    charge = 0;
    R = R_MIN;
    crack = 0;
    deep = 0;
    hot1 = 0;
    hot2 = 0;
    dark = 0;
    fov = 0;
    white = 0;
    blaze = 0;
    shake = 0;
    pace = 1;
    pausePaceT = 0;
    ink = 0;
    inkQueue.length = 0;
    collided = false;
    collideRingT = 9;
    prevDown = false;
    prevRmb = false;
    shockPost.p = 0;
    light.power = 0;
    lens.on = false;
    lens.power = 0;
    if (U.uHole?.value) U.uHole.value.w = 0;
    resetVisuals();
  }

  function seedTethers() {
    tetherInst.count = TETHER_COUNT;
    for (let i = 0; i < TETHER_COUNT; i++) {
      const a = (i / TETHER_COUNT) * TAU + rnd(0.22);
      const r = 6 + (i % 7) * 4.5 + Math.random() * 5;
      const x = clampX(G.x + Math.cos(a) * r);
      const z = clampZ(G.z + Math.sin(a) * r);
      const y = Math.max(world.ground(x, z), world.water) - 0.3;
      tetherFromAttr.setXYZ(i, x, y, z);
      tetherSeedAttr.setXY(i, 0.35 + (i % 5) * 0.22, i * 1.37);
      tetherInst.setMatrixAt(i, M.makeTranslation(0, 0, 0));
    }
    tetherFromAttr.needsUpdate = true;
    tetherSeedAttr.needsUpdate = true;
    tetherInst.instanceMatrix.needsUpdate = true;
  }

  function seatOnSphere(toward) {
    let best = null;
    let bestD = -2;
    for (let n = 0; n < 10; n++) {
      tB.set(toward.x + rnd(1.5), toward.y + rnd(1.5) + 0.15, toward.z + rnd(1.5)).normalize();
      let near = 2;
      for (const s of pool) {
        if (s.on && s.mode === 'dock' && s.rad > R - s.size * 0.6) {
          const d = 1 - tB.dot(s.u);
          if (d < near) near = d;
        }
      }
      if (near > bestD) { bestD = near; best = tB.clone(); }
    }
    return best;
  }

  function spawnSlab(x, z, size) {
    let i = free.pop();
    if (i === undefined) {
      let deepSlab = null;
      for (const s of pool) {
        if (s.on && s.mode === 'dock' && (!deepSlab || s.rad < deepSlab.rad)) deepSlab = s;
      }
      if (!deepSlab) return false;
      i = deepSlab.i;
      deepSlab.on = false;
    }
    const y = Math.max(world.ground(x, z), world.water);
    const turf = world.grassAt(x, z) > 0.28 && y > world.water + 0.2;
    const kind = turf ? 0 : Math.random() < 0.35 ? 2 : 1;
    const s = pool[i] ?? (pool[i] = {
      i, u: V(), p: V(), v: V(), q: new THREE.Quaternion(), q0: new THREE.Quaternion(), ql: new THREE.Quaternion(),
      from: V(), side: V(), ax: V(),
    });
    tB.set(x - C.x, y - C.y, z - C.z).normalize().applyQuaternion(Qi);
    Object.assign(s, {
      on: true,
      gone: false,
      mode: 'fly',
      e: 0,
      t: 0,
      T: 0.95 + 0.65 * Math.random(),
      size,
      wide: size * (0.9 + 0.32 * Math.random()),
      long: size * (0.9 + 0.32 * Math.random()),
      thick: size * (0.55 + 0.24 * Math.random()),
      spin: 1.2 + 2.4 * Math.random(),
      yaw: Math.random() * TAU,
      rad: R * 0.92,
      bounced: 0,
      sq: 1,
    });
    s.u.copy(seatOnSphere(tB));
    s.from.set(x, y - s.thick * 0.2, z);
    s.p.copy(s.from);
    s.v.set(0, 0, 0);
    s.side.set(rnd(0.35), 0, rnd(0.35));
    s.ax.set(rnd(1), rnd(0.4), rnd(1)).normalize();
    s.q0.setFromAxisAngle(Y, s.yaw);
    s.q.copy(s.q0);
    lookAttr.setXY(i, kind, Math.random());
    lookAttr.needsUpdate = true;
    hitAttr.setX(i, -99);
    hitAttr.needsUpdate = true;
    used = Math.max(used, i + 1);
    slabs.count = used;
    return true;
  }

  function updateSlabs(dt) {
    let moved = false;
    for (let i = 0; i < used; i++) {
      const s = pool[i];
      if (!s || !s.on) {
        if (s && !s.gone) {
          s.gone = true;
          slabs.setMatrixAt(i, M.makeScale(0, 0, 0));
          moved = true;
        }
        continue;
      }
      s.gone = false;
      if (s.mode === 'rest') continue;
      if (s.mode === 'fly') {
        s.t += dt;
        s.e = Math.min(1, s.e + dt / s.T);
        tA.copy(s.u).applyQuaternion(Qm);
        const targetRad = Math.max(1.2, R * 0.94 - s.thick * 0.25);
        tB.copy(C).addScaledVector(tA, targetRad);
        const k = Math.pow(s.e, 3.6);
        const a = (1 - k) * (1 - k);
        const b = 2 * k * (1 - k);
        const c = k * k;
        const lift = Math.max(3, (C.y - s.from.y) * 0.4);
        s.p.set(
          a * s.from.x + b * (s.from.x + s.side.x * lift) + c * tB.x,
          a * s.from.y + b * (s.from.y + lift) + c * tB.y,
          a * s.from.z + b * (s.from.z + s.side.z * lift) + c * tB.z,
        );
        qA.setFromAxisAngle(s.ax, s.spin * s.t).multiply(s.q0);
        qB.setFromUnitVectors(Y, tA);
        s.q.copy(qA).slerp(qB.multiply(s.q0), sstep(0.5, 1, s.e));
        if (s.e >= 1) {
          s.mode = 'dock';
          s.rad = targetRad;
          s.ql.copy(Qi).multiply(s.q);
          hitAttr.setX(i, U.uNow.value);
          hitAttr.needsUpdate = true;
          if (phase === 'gather' && slabAudioT <= 0) {
            slabAudioT = 0.22;
            say?.('chibakuSlab', { size: s.size, pan: (Math.random() - 0.5) * 1.4 });
          }
          fx.spawn({ kind: 6, x: s.p.x, y: s.p.y, z: s.p.z, life: 0.16, size: [s.size * 0.7, s.size * 2.0], colour: [0.72, 0.46, 1.0], alpha: 0.45 });
        }
      } else if (s.mode === 'dock') {
        const targetRad = Math.max(1.1, R * 0.94 - s.thick * 0.26);
        s.rad += (targetRad - s.rad) * Math.min(1, dt * 8);
        tA.copy(s.u).applyQuaternion(Qm);
        s.p.copy(C).addScaledVector(tA, s.rad);
        s.q.copy(Qm).multiply(s.ql);
      } else if (s.mode === 'debris') {
        s.t += dt;
        s.v.y -= 24 * dt;
        s.p.addScaledVector(s.v, dt);
        qA.setFromAxisAngle(s.ax, s.spin * dt);
        s.q.premultiply(qA);
        const floor = world.ground(s.p.x, s.p.z) + s.thick * 0.18;
        if (s.p.y < floor) {
          s.p.y = floor;
          const hard = Math.hypot(s.v.x, s.v.y, s.v.z);
          if (hard > 9 && s.bounced < 1) {
            s.bounced++;
            s.v.set(s.v.x * 0.45, -s.v.y * 0.25, s.v.z * 0.45);
            s.spin *= 0.5;
          } else {
            s.mode = 'rest';
            s.p.y = floor - s.thick * 0.12;
          }
        }
      }
      const shrink = phase === 'after' && s.mode === 'rest' ? Math.max(0, 1 - Math.max(0, phaseT - 1.2) / 1.4) : 1;
      slabs.setMatrixAt(
        i,
        M.compose(s.p, s.q, S.set(s.wide * 0.52 * shrink, s.thick * shrink, s.long * 0.52 * shrink)),
      );
      moved = true;
    }
    if (moved) slabs.instanceMatrix.needsUpdate = true;
  }

  function updateBelt(dt, radScale = 1, activeFlag = true) {
    if (!activeFlag) {
      belt.count = 0;
      belt.instanceMatrix.needsUpdate = true;
      return;
    }
    belt.count = BELT_COUNT;
    for (let i = 0; i < BELT_COUNT; i++) {
      const b = beltSeeds[i];
      b.angle += b.speed * dt;
      const rr = R * b.radK * radScale;
      tA.set(Math.cos(b.angle) * rr, b.yOff * radScale, Math.sin(b.angle) * rr);
      tA.applyQuaternion(Qm).add(C);
      qA.setFromAxisAngle(axis, b.angle * 1.4);
      belt.setMatrixAt(i, M.compose(tA, qA, S.set(b.sx * radScale, b.sy * radScale, b.sz * radScale)));
    }
    belt.instanceMatrix.needsUpdate = true;
  }

  function triggerCrush(stage) {
    crushStage = stage;
    crack = 1.65;
    deep = Math.max(deep, stage * 1.15);
    fov = Math.max(fov, 4.2 + stage * 1.5);
    shake = Math.max(shake, 1.3 + stage * 0.35);
    white = Math.max(white, 0.22);
    shockPost.at.copy(C);
    shockPost.r = R * 2.6;
    shockPost.p = 0.85;
    say?.('chibakuCrush', { stage, R, x: C.x, y: C.y, z: C.z });
    for (let i = 0; i < 48; i++) {
      tA.set(rnd(1), rnd(1), rnd(1)).normalize();
      const sp = 14 + 22 * Math.random();
      fx.spawn({
        kind: 1,
        x: C.x + tA.x * R * 0.9,
        y: C.y + tA.y * R * 0.9,
        z: C.z + tA.z * R * 0.9,
        vx: tA.x * sp,
        vy: tA.y * sp,
        vz: tA.z * sp,
        life: 0.45 + 0.4 * Math.random(),
        size: [0.11, 0.025],
        colour: [0.76, 0.48, 1.0],
        drag: 1.4,
      });
    }
    fx.spawn({ kind: 6, x: C.x, y: C.y, z: C.z, life: 0.28, size: [R * 2.2, R * 6.0], colour: [0.82, 0.56, 1.0], alpha: 0.8 });
  }

  function startGather(feet, camera, dir, hit, handPos) {
    phase = 'gather';
    age = 0;
    phaseT = 0;
    hoverT = 0;
    charge = 0;
    R = R_MIN;
    spin = 0;
    heldStones = 0;
    crushStage = 0;
    digTimer = 0;
    crack = 0;
    deep = 0;
    hot1 = 0;
    hot2 = 0;
    collided = false;
    collideRingT = 9;
    inkQueue.length = 0;
    ink = 0;
    lastImpactTengai = false;

    const aim = computeAimPoint(camera, dir, hit, 24, 52);
    G.copy(aim);
    C.set(G.x, G.y + HOVER_ALT, G.z);
    if (handPos) coreStart.copy(handPos);
    else coreStart.copy(feet).setY(feet.y + 1.5).addScaledVector(dir, 1.4);

    seedTethers();
    chargeAudioT = 0;
    slabAudioT = 0;
    say?.('chibakuStart', { x: G.x, y: G.y, z: G.z });
  }

  function enterHover() {
    phase = 'hover';
    phaseT = 0;
    hoverT = 0;
    say?.('chibakuHover', { R, x: C.x, y: C.y, z: C.z });
  }

  function startDrop(camera, dir, hit) {
    phase = 'drop';
    phaseT = 0;
    dropFrom.copy(C);
    const aim = computeAimPoint(camera, dir, hit, 14, 84);
    dropTarget.copy(aim);
    aimRing.visible = false;
    say?.('chibakuDrop', { R, x: dropTarget.x, y: dropTarget.y, z: dropTarget.z });
  }

  function startTengai(camera, dir, hit) {
    const fromHover = phase === 'hover';
    phase = 'tengai';
    phaseT = 0;
    collided = false;
    collideRingT = 9;
    dropFrom.copy(C);
    if (fromHover || C.y > G.y + R + 6) {
      const aim = computeAimPoint(camera, dir, hit, 18, 78);
      dropTarget.set(
        clampX(G.x * 0.45 + aim.x * 0.55),
        0,
        clampZ(G.z * 0.45 + aim.z * 0.55),
      );
      dropTarget.y = Math.max(world.ground(dropTarget.x, dropTarget.z), world.water);
    } else {
      dropTarget.set(clampX(C.x), Math.max(world.ground(C.x, C.z), world.water), clampZ(C.z));
    }
    R2 = Math.max(14.5, R * 1.28);
    M2.set(C.x, C.y + 46, C.z);
    aimRing.visible = false;
    say?.('chibakuTengai', { R, R2, x: dropTarget.x, y: dropTarget.y, z: dropTarget.z });
  }

  function executeImpact(feet, isTengai) {
    lastImpactTengai = isTengai;
    const gx = dropTarget.x;
    const gz = dropTarget.z;
    const gy = Math.max(world.ground(gx, gz), world.water);
    const wet = world.ground(gx, gz) < world.water + 0.15;
    const impactR = isTengai ? R2 : R;
    const impactPos = V(gx, gy + 1.0, gz);

    C.set(gx, gy + R * 0.35, gz);
    phase = 'after';
    phaseT = 0;
    cooldownOut = isTengai ? 4.8 : 3.2;

    // 2~3 real manga impact frames + brief hitstop
    inkQueue = isTengai ? [1, -1, 1] : [1, -1];
    ink = inkQueue.shift();
    pausePaceT = isTengai ? 0.12 : 0.09;
    pace = isTengai ? 0.05 : 0.06;
    white = isTengai ? 0.95 : 0.84;
    blaze = isTengai ? 0.9 : 0.65;
    shake = Math.max(shake, isTengai ? 4.2 : 3.1);
    fov = Math.max(fov, isTengai ? 11 : 8);

    shockPost.at.set(gx, gy + 2, gz);
    shockPost.r = 1;
    shockPost.p = isTengai ? 1.55 : 1.25;
    if (shock) Object.assign(shock, { x: gx, z: gz, r: isTengai ? 86 : 62, power: isTengai ? 1.7 : 1.35 });
    if (flash) Object.assign(flash, { x: gx, y: gy + 6, z: gz, power: isTengai ? 2.4 : 1.8, r: isTengai ? 72 : 52, c: [1.4, 0.72, 2.2] });
    light.x = gx; light.y = gy + 8; light.z = gz; light.power = isTengai ? 2.2 : 1.6; light.radius = isTengai ? 74 : 56;

    say?.('chibakuImpact', { tengai: isTengai, R, R2, x: gx, y: gy, z: gz });

    // Terrain crater (protect player feet & water)
    const distToPlayer = Math.hypot(gx - feet.x, gz - feet.z);
    if (world.digs && !wet && distToPlayer > 5.5) {
      const craterR = Math.min(isTengai ? 23 : 18.5, impactR * 1.48);
      const craterD = Math.min(isTengai ? 7.6 : 6.0, impactR * 0.46);
      world.dig(gx, gz, craterR, craterD, { rays: 1, later: true });
      if (isTengai) {
        for (let n = 0; n < 6; n++) {
          const a = (n / 6) * TAU + rnd(0.35);
          const d = craterR * (1.25 + 0.55 * Math.random());
          const fx_ = clampX(gx + Math.cos(a) * d);
          const fz_ = clampZ(gz + Math.sin(a) * d);
          if (Math.hypot(fx_ - feet.x, fz_ - feet.z) > 5.5 && world.ground(fx_, fz_) > world.water + 0.35) {
            world.dig(fx_, fz_, 3.2 + 1.8 * Math.random(), 1.4 + 1.2 * Math.random(), { later: true });
          }
        }
        world.scour?.(gx, gz, 0, 68, 86);
      }
      world.tellDug?.(Infinity, 3, true);
    }

    if (!wet) {
      fire?.scorch?.(gx, gz, impactR * (isTengai ? 2.6 : 2.1));
      world.mark(gx, gz, impactR * 2.4, 0, 0.85);
    }

    // Physics destruction
    if (!gather || gather.phase === 'idle') {
      try { ruin?.moonBurst?.(C, isTengai ? 34 : 26, isTengai ? 0.95 : 0.9); } catch {}
    }
    heldStones = 0;
    try { ruin?.blast?.(impactPos, impactR * (isTengai ? 3.8 : 3.1), isTengai ? 6.0 : 4.5); } catch {}
    if (isTengai) {
      try { ruin?.wave?.(impactPos, 0, 74, 88, 40, 0.34); } catch {}
    }
    if (world.digs && !wet) {
      try { ruin?.heave?.(gx, gz, impactR * 1.4, { sods: isTengai ? 52 : 34, clods: isTengai ? 120 : 80, power: isTengai ? 1.8 : 1.4 }); } catch {}
    }

    try { onAreaHit?.(impactPos, impactR * (isTengai ? 3.2 : 2.5), isTengai ? 6.8 : 4.8, Y, 'chibaku'); } catch {}
    try { onOrbHit?.(impactPos, impactR * 1.5, isTengai ? 5.2 : 3.6); } catch {}

    // Scatter slabs outward as ballistic debris
    for (let i = 0; i < used; i++) {
      const s = pool[i];
      if (!s || !s.on || s.mode === 'rest') continue;
      tA.set(s.p.x - gx, 0, s.p.z - gz);
      const d = tA.length() || 1;
      tA.multiplyScalar(1 / d);
      const outSp = (14 + 34 * Math.random()) * (isTengai ? 1.25 : 1.0);
      const upSp = (8 + 24 * Math.random()) * (isTengai ? 1.2 : 1.0);
      s.mode = 'debris';
      s.t = 0;
      s.bounced = 0;
      s.v.set(tA.x * outSp + rnd(3), upSp, tA.z * outSp + rnd(3));
      s.spin = rnd(4);
      s.p.y = Math.max(s.p.y, gy + s.thick * 0.5);
    }

    // Impact particles
    const dustCount = isTengai ? 140 : 95;
    for (let i = 0; i < dustCount; i++) {
      const a = Math.random() * TAU;
      const sp = 14 + (isTengai ? 38 : 28) * Math.random();
      const r0 = impactR * (0.3 + 0.9 * Math.random());
      fx.spawn({
        kind: 2,
        x: gx + Math.cos(a) * r0,
        y: gy + 0.8 + 2 * Math.random(),
        z: gz + Math.sin(a) * r0,
        vx: Math.cos(a) * sp,
        vy: 2 + 8 * Math.random(),
        vz: Math.sin(a) * sp,
        life: 3.2 + 2.8 * Math.random(),
        size: [3.2, isTengai ? 15 : 11],
        colour: wet ? [0.9, 0.94, 1.0] : [0.44, 0.36, 0.30],
        alpha: 0.48,
        drag: 0.75,
      });
    }
    for (let i = 0; i < (isTengai ? 160 : 100); i++) {
      const a = Math.random() * TAU;
      const sp = 10 + 40 * Math.random();
      fx.spawn({
        kind: 1,
        x: gx + rnd(impactR * 0.6),
        y: gy + 0.6,
        z: gz + rnd(impactR * 0.6),
        vx: Math.cos(a) * sp,
        vy: 10 + 28 * Math.random(),
        vz: Math.sin(a) * sp,
        life: 1.2 + 1.4 * Math.random(),
        size: [0.12, 0.025],
        colour: i % 3 === 0 ? [0.76, 0.46, 1.0] : [1.0, 0.46, 0.14],
        grav: -15,
        drag: 0.45,
      });
    }
    fx.spawn({
      kind: 6,
      x: gx,
      y: gy + 4,
      z: gz,
      life: 0.55,
      size: [impactR * 2.2, impactR * 8.5],
      colour: isTengai ? [1.0, 0.72, 0.42] : [0.85, 0.65, 1.0],
      alpha: 1.15,
    });

    // Hide star bodies once shattered into debris
    orb.visible = false;
    aura.visible = false;
    core.visible = false;
    gravGroup.visible = false;
    tetherInst.visible = false;
    burn1.visible = false;
    burn2.visible = false;
    meteor2.visible = false;
    skyRift.visible = false;
    belt.count = 0;
    belt.instanceMatrix.needsUpdate = true;
  }

  function update(dt, down, rmb, canCast, feet, camera, dir, hit, handPos) {
    cooldownOut = 0;
    const pressDown = down && !prevDown;
    const pressRmb = rmb && !prevRmb;
    if (phase !== 'idle' || canCast) prevDown = down;
    else if (!down) prevDown = false;
    prevRmb = rmb;

    if (warming > 0) {
      if (--warming === 0) {
        orb.visible = aura.visible = core.visible = meteor2.visible = false;
        slabs.count = used;
        belt.count = 0;
        tetherInst.visible = false;
      }
      return 0;
    }

    // Impact frame & hitstop decay (always in real dt)
    if (inkQueue.length > 0) {
      ink = inkQueue.shift();
    } else {
      ink = 0;
    }
    if (pausePaceT > 0) {
      pausePaceT = Math.max(0, pausePaceT - dt);
      if (pausePaceT === 0) pace = 1;
    } else {
      pace = 1;
    }

    crack = Math.max(0, crack - dt * 1.45);
    white = Math.max(0, white - dt * 3.8);
    blaze = Math.max(0, blaze - dt * 1.2);
    shake = Math.max(0, shake - dt * 2.1);
    collideRingT += dt;
    light.power = Math.max(0, light.power - dt * 2.4);

    if (shockPost.p > 0) {
      shockPost.r += dt * (lastImpactTengai ? 68 : 52);
      shockPost.p = Math.max(0, shockPost.p - dt * 1.25);
    }

    if (phase === 'idle') {
      dark = Math.max(0, dark - dt * 2.0);
      fov = Math.max(0, fov - dt * 14);
      lens.on = false;
      if (pressDown && canCast) {
        startGather(feet, camera, dir, hit, handPos);
      }
      return 0;
    }

    age += dt;
    phaseT += dt;
    slabAudioT = Math.max(0, slabAudioT - dt);
    spin += dt * (phase === 'gather' ? 0.55 + charge * 0.85 : 0.48);
    Qm.setFromAxisAngle(axis, spin);
    Qi.copy(Qm).invert();

    const now = U.uNow.value;
    aura.material.uniforms.uNow.value = now;
    gravRingMat.uniforms.uNow.value = now;
    tetherMat.uniforms.uNow.value = now;
    burn1.material.uniforms.uNow.value = now;
    burn2.material.uniforms.uNow.value = now;
    skyRift.material.uniforms.uNow.value = now;
    aimRing.material.uniforms.uNow.value = now;

    if (phase === 'gather') {
      if (!down) {
        if (age < 0.45) {
          cancel();
          return 0;
        }
        enterHover();
      } else if (age >= 5.2) {
        enterHover();
      } else {
        const riseU = sstep(0, 0.55, age);
        const goalC = tA.set(G.x, G.y + HOVER_ALT, G.z);
        C.lerpVectors(coreStart, goalC, riseU);
        C.y += Math.sin(riseU * Math.PI) * 3.5;
        charge = clamp01((age - 0.45) / 2.6);
        R = R_MIN + (R_MAX - R_MIN) * Math.pow(charge, 0.82);

        if (charge >= 0.45 && crushStage < 1) triggerCrush(1);
        if (charge >= 0.85 && crushStage < 2) triggerCrush(2);

        chargeAudioT += dt;
        if (chargeAudioT >= 0.1) {
          chargeAudioT = 0;
          say?.('chibakuCharge', { charge, R, x: C.x, y: C.y, z: C.z });
        }

        // Pull slabs from ground around G
        const wantSlabs = Math.round(16 + charge * 210);
        const activeSlabs = pool.reduce((acc, s) => acc + (s?.on ? 1 : 0), 0);
        if (age > 0.4 && activeSlabs < wantSlabs) {
          const perFrame = Math.min(4, wantSlabs - activeSlabs);
          for (let k = 0; k < perFrame; k++) {
            const a = Math.random() * TAU;
            const d = 4 + (14 + 34 * charge) * Math.sqrt(Math.random());
            const sx = clampX(G.x + Math.cos(a) * d);
            const sz = clampZ(G.z + Math.sin(a) * d);
            if (Math.hypot(sx - feet.x, sz - feet.z) > 6.0 && world.ground(sx, sz) > world.water + 0.15) {
              spawnSlab(sx, sz, 1.3 + 2.4 * Math.random());
            }
          }
        }

        // Pull real physics blocks & trees via ruin.moon (when gather.js is idle)
        if (age > 0.5 && (!gather || gather.phase === 'idle') && ruin?.moon) {
          try {
            heldStones = ruin.moon(
              C,
              R * 0.9,
              [axis.x, axis.y, axis.z, spin],
              G,
              24 + 26 * charge,
              1.2 + 2.6 * charge,
              dt,
              false,
              1.15 - 0.15 * charge,
              1.4,
              220,
            );
          } catch {}
        }

        // Periodic ground stripping underneath G
        digTimer += dt;
        if (age > 0.8 && digTimer >= 0.36 && world.digs) {
          digTimer = 0;
          const a = Math.random() * TAU;
          const d = 3 + 14 * Math.random();
          const dx = clampX(G.x + Math.cos(a) * d);
          const dz = clampZ(G.z + Math.sin(a) * d);
          if (Math.hypot(dx - feet.x, dz - feet.z) > 6.5 && world.ground(dx, dz) > world.water + 0.4) {
            world.dig(dx, dz, 2.2 + 2.0 * charge, 0.75 + 0.6 * charge, { rays: 0, spread: 1.7, later: true });
            world.tellDug?.(Infinity, 2, true);
          }
        }

        // Visuals
        orb.visible = true;
        orb.position.copy(C);
        orb.scale.setScalar(1.1 + 0.35 * (1 - charge));
        aura.visible = true;
        aura.position.copy(C);
        aura.quaternion.copy(camera.quaternion);
        aura.scale.setScalar(Math.max(1.5, R * 0.92) * 3.8);
        aura.material.uniforms.uOn.value = 0.75 + 0.35 * charge;

        core.visible = age > 0.45;
        core.position.copy(C);
        core.quaternion.copy(Qm);
        core.scale.setScalar(Math.max(0.4, R * 0.86));
        core.material.uniforms.uCrack.value = crack;
        core.material.uniforms.uHot.value = hot1;

        gravGroup.visible = age > 0.35;
        gravGroup.position.copy(C);
        gravGroup.scale.setScalar(Math.max(2.4, R * 1.48));
        gravRingMat.uniforms.uPower.value = 0.65 + 0.45 * charge;
        gravRings[0].rotation.z += dt * 1.1;
        gravRings[1].rotation.z -= dt * 1.45;
        gravRings[2].rotation.x += dt * 0.95;

        tetherInst.visible = age > 0.45;
        tetherMat.uniforms.uPower.value = 0.5 + 0.55 * charge;
        tetherMat.uniforms.uCore.value.set(C.x, C.y, C.z, R);

        updateBelt(dt, 0.45 + 0.55 * charge, age > 0.55);

        dark += (0.25 + 0.42 * charge - dark) * Math.min(1, dt * 3.5);
        fov += (2.5 + 4.5 * charge - fov) * Math.min(1, dt * 4);
        shake = Math.max(shake, 0.25 + 0.55 * charge);
        light.x = C.x; light.y = C.y; light.z = C.z;
        light.power = 0.65 + 0.55 * charge;
        light.radius = 48;

        lens.on = false;
      }
    } else if (phase === 'hover') {
      hoverT += dt;
      // Keep physics stones rotating smoothly with star
      if (heldStones > 0 && (!gather || gather.phase === 'idle') && ruin?.moon) {
        try {
          heldStones = ruin.moon(C, R * 0.9, [axis.x, axis.y, axis.z, spin], G, 20, 0, dt, true, 1.0, 1.4, 220);
        } catch {}
      }

      // Compute ground aim point for player click
      dropAim.copy(computeAimPoint(camera, dir, hit, 14, 84));
      aimRing.visible = true;
      aimRing.position.set(dropAim.x, dropAim.y + 0.14, dropAim.z);
      aimRing.scale.setScalar(Math.max(7, R * 1.35));
      aimRing.material.uniforms.uOn.value = 0.85 + 0.15 * Math.sin(now * 6);

      // Visuals steady at C
      orb.visible = false;
      aura.visible = true;
      aura.position.copy(C);
      aura.quaternion.copy(camera.quaternion);
      aura.scale.setScalar(R * 3.5);
      aura.material.uniforms.uOn.value = 0.72;
      core.visible = true;
      core.position.copy(C);
      core.quaternion.copy(Qm);
      core.scale.setScalar(R * 0.86);
      core.material.uniforms.uCrack.value = 0.25 + crack;
      gravGroup.visible = true;
      gravGroup.position.copy(C);
      gravGroup.scale.setScalar(R * 1.45);
      gravRingMat.uniforms.uPower.value = 0.78;
      gravRings[0].rotation.z += dt * 0.9;
      gravRings[1].rotation.z -= dt * 1.2;
      tetherInst.visible = false;
      updateBelt(dt, 1.0, true);

      dark += (0.55 - dark) * Math.min(1, dt * 3);
      fov += (3.5 - fov) * Math.min(1, dt * 4);
      lens.on = false;

      if (pressRmb) {
        startTengai(camera, dir, hit);
      } else if (pressDown || hoverT >= HOVER_LIMIT) {
        startDrop(camera, dir, hit);
      }
    } else if (phase === 'drop') {
      if (pressRmb && phaseT < 0.65) {
        startTengai(camera, dir, hit);
      } else {
        const dur = 0.85;
        const u = clamp01(phaseT / dur);
        const k = u * u * (0.35 + 0.65 * u);
        C.lerpVectors(dropFrom, dropTarget, k);
        C.y += (1 - k) * 2.0;

        if (heldStones > 0 && (!gather || gather.phase === 'idle') && ruin?.moon) {
          try {
            heldStones = ruin.moon(C, R * 0.9, [axis.x, axis.y, axis.z, spin], G, 20, 0, dt, true, 1.0, 1.4, 220);
          } catch {}
        }

        hot1 = sstep(0.15, 0.85, u);
        core.visible = true;
        core.position.copy(C);
        core.quaternion.copy(Qm);
        core.scale.setScalar(R * 0.86);
        core.material.uniforms.uHot.value = hot1;

        burn1.visible = hot1 > 0.05;
        burn1.position.copy(C);
        burn1.scale.setScalar(R * 1.06);
        burn1.material.uniforms.uHot.value = hot1 * 1.25;
        burn1.material.uniforms.uViolet.value = 0.18;
        tA.subVectors(dropTarget, dropFrom).normalize();
        burn1.quaternion.setFromUnitVectors(V(0, -1, 0), tA);

        aura.visible = false;
        gravGroup.visible = false;
        tetherInst.visible = false;
        updateBelt(dt, 1.0, true);

        if (Math.random() < 0.85) {
          fx.spawn({
            kind: 0,
            x: C.x + rnd(R * 0.6),
            y: C.y + rnd(R * 0.6),
            z: C.z + rnd(R * 0.6),
            vx: rnd(4),
            vy: 6 + 6 * Math.random(),
            vz: rnd(4),
            life: 0.45 + 0.3 * Math.random(),
            size: [R * 0.25, R * 0.65],
            colour: [1.0, 0.52, 0.22],
            alpha: 0.55,
          });
        }

        dark += (0.72 - dark) * Math.min(1, dt * 5);
        fov += (7.5 - fov) * Math.min(1, dt * 6);
        shake = Math.max(shake, 0.85 + u * 1.2);
        lens.on = false;

        if (u >= 1 || C.y <= dropTarget.y + R * 0.45) {
          executeImpact(feet, false);
        }
      }
    } else if (phase === 'tengai') {
      // Phase 1 (0..1.05s): sky rift opens, colossal meteor2 dives down onto star 1!
      // Phase 2 (1.05..1.58s): mid-air collision smash + both meteors slam down together!
      const collideT = 0.95;
      const impactT = 1.50;
      const riftU = sstep(0, 0.24, phaseT) * (1 - sstep(1.15, 1.45, phaseT));

      skyRift.visible = riftU > 0.01;
      skyRift.position.set(dropFrom.x, dropFrom.y + 44, dropFrom.z);
      skyRift.scale.setScalar(26 + 18 * sstep(0, 0.45, phaseT));
      skyRift.material.uniforms.uOn.value = riftU;

      if (!collided) {
        const u = clamp01(phaseT / collideT);
        const dropK = u * u * (0.4 + 0.6 * u);
        const startY = dropFrom.y + 46;
        const hitY = C.y + R * 0.85 + R2 * 0.82;
        M2.set(
          dropFrom.x + (C.x - dropFrom.x) * dropK,
          startY + (hitY - startY) * dropK,
          dropFrom.z + (C.z - dropFrom.z) * dropK,
        );
        hot2 = 0.55 + 0.45 * u;

        if (heldStones > 0 && (!gather || gather.phase === 'idle') && ruin?.moon) {
          try {
            heldStones = ruin.moon(C, R * 0.9, [axis.x, axis.y, axis.z, spin], G, 20, 0, dt, true, 1.0, 1.4, 220);
          } catch {}
        }

        if (u >= 1) {
          collided = true;
          collideRingT = 0;
          dropFrom.copy(C);
          crack = 1.8;
          deep = 3.0;
          inkQueue = [1, -1];
          ink = inkQueue.shift();
          pausePaceT = 0.11;
          pace = 0.04;
          white = 0.82;
          shake = Math.max(shake, 2.8);
          fov = Math.max(fov, 9.5);
          shockPost.at.copy(C);
          shockPost.r = 2;
          shockPost.p = 1.25;
          say?.('chibakuCollide', { R, R2, x: C.x, y: C.y, z: C.z });
          fx.spawn({ kind: 6, x: C.x, y: C.y + R * 0.5, z: C.z, life: 0.35, size: [R * 2.5, R * 7.5], colour: [1.0, 0.72, 0.55], alpha: 1.0 });
        }
      } else {
        const u2 = clamp01((phaseT - collideT) / (impactT - collideT));
        const k2 = u2 * u2;
        C.lerpVectors(dropFrom, dropTarget, k2);
        M2.set(C.x, C.y + R * 0.75 + R2 * 0.72, C.z);
        hot1 = 0.85 + 0.15 * u2;
        hot2 = 1.0;

        if (heldStones > 0 && (!gather || gather.phase === 'idle') && ruin?.moon) {
          try {
            heldStones = ruin.moon(C, R * 0.9, [axis.x, axis.y, axis.z, spin], G, 20, 0, dt, true, 1.0, 1.4, 220);
          } catch {}
        }

        if (u2 >= 1 || C.y <= dropTarget.y + R * 0.4) {
          executeImpact(feet, true);
          return cooldownOut;
        }
      }

      // Draw both stars during Tengai
      core.visible = true;
      core.position.copy(C);
      core.quaternion.copy(Qm);
      core.scale.setScalar(R * 0.86);
      core.material.uniforms.uCrack.value = crack;
      core.material.uniforms.uHot.value = hot1;

      meteor2.visible = true;
      meteor2.position.copy(M2);
      meteor2.rotation.y += dt * 0.45;
      meteor2.rotation.x += dt * 0.25;
      meteor2.scale.setScalar(R2);
      meteor2.material.uniforms.uHot.value = hot2;
      meteor2.material.uniforms.uCrack.value = collided ? 1.8 : 1.0;

      burn2.visible = true;
      burn2.position.copy(M2);
      burn2.scale.setScalar(R2 * 1.08);
      burn2.material.uniforms.uHot.value = hot2 * 1.25;
      burn2.material.uniforms.uViolet.value = 0.12;
      burn2.quaternion.set(0, 0, 0, 1);

      if (collideRingT < 0.75) {
        const cu = collideRingT / 0.75;
        collideRing.visible = true;
        collideRing.position.set(C.x, C.y + R * 0.65, C.z);
        collideRing.scale.setScalar(R * (1.4 + cu * 4.5));
        collideRing.material.uniforms.uOn.value = 1 - cu;
      } else {
        collideRing.visible = false;
      }

      gravGroup.visible = !collided;
      gravGroup.position.copy(C);
      gravGroup.scale.setScalar(R * 1.45);
      tetherInst.visible = false;
      aura.visible = false;
      updateBelt(dt, 1.0, true);

      dark += (0.82 - dark) * Math.min(1, dt * 4);
      fov += (8.5 - fov) * Math.min(1, dt * 5);
      shake = Math.max(shake, collided ? 2.2 : 0.9);
      light.x = M2.x; light.y = M2.y - R2 * 0.5; light.z = M2.z;
      light.power = 1.2 + hot2 * 0.8;
      light.radius = 70;
      lens.on = false;
    } else if (phase === 'after') {
      dark = Math.max(0, dark - dt * 0.9);
      fov = Math.max(0, fov - dt * 9);
      lens.on = false;
      if (collideRingT < 0.75) {
        const cu = collideRingT / 0.75;
        collideRing.visible = true;
        collideRing.scale.setScalar(R * (1.4 + cu * 5.0));
        collideRing.material.uniforms.uOn.value = 1 - cu;
      } else {
        collideRing.visible = false;
      }
      if (phaseT >= 2.6) {
        cancel();
        return 0;
      }
    }

    slabMat.uniforms.uCrack.value = crack;
    slabMat.uniforms.uDeep.value = deep;
    slabMat.uniforms.uHot.value = hot1;
    slabMat.uniforms.uBall.value.set(C.x, C.y, C.z, R);
    updateSlabs(dt);

    return cooldownOut;
  }

  return {
    get active() { return phase !== 'idle'; },
    get phase() { return phase; },
    get charge() { return charge; },
    get gesture() {
      if (phase === 'idle') return 'chibakuIdle';
      if (phase === 'gather' && age < 0.55) return 'chibakuClap';
      if (phase === 'gather' || phase === 'hover') return 'chibakuHold';
      if (phase === 'drop' || phase === 'tengai') return 'chibakuDrop';
      return 'chibakuIdle';
    },
    get dark() { return dark; },
    get fov() { return fov; },
    get white() { return white; },
    get blaze() { return blaze; },
    get shake() { return shake; },
    get pace() { return pace; },
    get ink() { return ink; },
    get lens() { return lens; },
    get shockPost() { return shockPost; },
    get light() { return light; },
    get blocking() { return phase === 'drop' || phase === 'tengai'; },
    get locked() { return false; },
    warm() {
      orb.visible = aura.visible = core.visible = meteor2.visible = skyRift.visible = aimRing.visible = collideRing.visible = true;
      orb.position.set(0, -180, 0);
      aura.position.set(0, -180, 0);
      core.position.set(0, -180, 0);
      meteor2.position.set(0, -180, 0);
      skyRift.position.set(0, -180, 0);
      aimRing.position.set(0, -180, 0);
      collideRing.position.set(0, -180, 0);
      slabs.count = 1;
      slabs.setMatrixAt(0, M.makeScale(0.01, 0.01, 0.01).setPosition(0, -180, 0));
      slabs.instanceMatrix.needsUpdate = true;
      belt.count = 1;
      belt.setMatrixAt(0, M.makeScale(0.01, 0.01, 0.01).setPosition(0, -180, 0));
      belt.instanceMatrix.needsUpdate = true;
      tetherInst.visible = true;
      tetherInst.count = 1;
      tetherInst.setMatrixAt(0, M.makeScale(0.01, 0.01, 0.01).setPosition(0, -180, 0));
      tetherInst.instanceMatrix.needsUpdate = true;
      warming = 2;
    },
    cool() {
      warming = 0;
      resetVisuals();
    },
    cancel,
    update,
    get debug() {
      return {
        phase,
        age: +age.toFixed(2),
        phaseT: +phaseT.toFixed(2),
        charge: +charge.toFixed(2),
        R: +R.toFixed(2),
        R2: +R2.toFixed(2),
        slabs: pool.filter((s) => s?.on).length,
        heldStones,
        collided,
        ink,
        pace: +pace.toFixed(2),
        tengai: lastImpactTengai,
        C: [+C.x.toFixed(1), +C.y.toFixed(1), +C.z.toFixed(1)],
        G: [+G.x.toFixed(1), +G.y.toFixed(1), +G.z.toFixed(1)],
      };
    },
  };
}
