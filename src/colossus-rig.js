import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { AIR } from './air.js';

// Sculpted 9.5m Ancient Obsidian Knight-Titan (远古黑曜魔神巨像)
// Built with multi-section lofted organic/chiseled armor shells, beveled overlapping plates,
// curved swept horns, floating monolith halo, articulated clawed gauntlets, a 6.8m Runic Greatsword,
// and custom GLSL basalt-fissure + gilded-bronze shaders synced to air.uniforms.

const TAU = Math.PI * 2;

const TITAN_VERT = /* glsl */ `
  varying vec3 vWorld;
  varying vec3 vNorm;
  varying vec3 vLocal;
  void main() {
    vLocal = position;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorld = wp.xyz;
    vNorm = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }`;

const BASALT_FRAG = AIR + /* glsl */ `
  uniform vec3 uBase;
  uniform vec3 uDark;
  uniform vec3 uRuneCol;
  uniform float uGlow;
  uniform float uHit;
  uniform float uCrack;
  varying vec3 vWorld;
  varying vec3 vNorm;
  varying vec3 vLocal;

  void main() {
    vec3 N = normalize(vNorm);
    vec3 V = normalize(cameraPosition - vWorld);

    // Chiseled basalt micro-grain & rock crevice shading
    float n1 = aNoise3(vLocal * 2.4 + vec3(1.7, 3.1, 0.9));
    float n2 = aNoise3(vLocal * 6.8 + vec3(4.2, 0.7, 2.3));
    float grain = n1 * 0.65 + n2 * 0.35;

    // Directional sun + soft cel ramp so every bevel reads cleanly day & night
    float ndl = dot(N, uSun);
    float sunDiff = smoothstep(-0.18, 0.55, ndl) * 0.78 + max(ndl, 0.0) * 0.32;
    float sky = clamp(N.y * 0.5 + 0.5, 0.0, 1.0);

    vec3 albedo = mix(uDark, uBase, smoothstep(0.22, 0.78, grain));
    vec3 col = lit(albedo, sunDiff, sky);

    // Subtle forged-stone specular glint
    vec3 H = normalize(uSun + V);
    float spec = pow(max(dot(N, H), 0.0), 22.0) * 0.24 * smoothstep(0.0, 0.35, ndl);
    col += uSunCol * spec;

    // Restrained, razor-crisp glowing arcane veins inside forged dark obsidian armor
    float fA = abs(aNoise3(vLocal * 2.1 + vec3(0.0, uNow * 0.04, 0.0)) - 0.5);
    float fB = abs(aNoise3(vLocal * 4.4 + vec3(2.1, -uNow * 0.05, 1.3)) - 0.5);
    float veinMask = (1.0 - smoothstep(0.005, 0.022, fA)) * smoothstep(0.46, 0.78, n1);
    veinMask += (1.0 - smoothstep(0.004, 0.015, fB)) * smoothstep(0.55, 0.85, n2) * 0.35;
    float pulse = 0.78 + 0.22 * sin(uNow * 3.8 + vLocal.y * 2.2);
    col += uRuneCol * veinMask * uCrack * uGlow * pulse * 1.35;

    // Crisp colored Fresnel rim separating dark titan silhouette from sky & trees
    float rim = pow(1.0 - max(dot(N, V), 0.0), 3.1);
    col += mix(uSkyCol * 0.65, uRuneCol * 0.95, clamp(uGlow * 0.45, 0.0, 0.85)) * rim * 0.65;

    col += lamps(vWorld) * albedo * 0.85;
    col = mix(col, vec3(1.9, 1.85, 2.0), clamp(uHit * 0.82, 0.0, 0.88));
    col = air(col, vWorld);
    gl_FragColor = vec4(col, 1.0);
  }`;

const BRONZE_FRAG = AIR + /* glsl */ `
  uniform vec3 uBase;
  uniform vec3 uRuneCol;
  uniform float uHit;
  varying vec3 vWorld;
  varying vec3 vNorm;
  varying vec3 vLocal;

  void main() {
    vec3 N = normalize(vNorm);
    vec3 V = normalize(cameraPosition - vWorld);
    float patina = aNoise3(vLocal * 5.2);
    vec3 albedo = mix(uBase * 0.68, uBase * 1.15, patina);

    float ndl = dot(N, uSun);
    float sunDiff = smoothstep(-0.1, 0.6, ndl) * 0.75 + max(ndl, 0.0) * 0.35;
    float sky = clamp(N.y * 0.5 + 0.5, 0.0, 1.0);
    vec3 col = lit(albedo, sunDiff, sky);

    // Metallic forged bronze highlight
    vec3 H = normalize(uSun + V);
    float spec = pow(max(dot(N, H), 0.0), 36.0) * 0.75;
    float rim = pow(1.0 - max(dot(N, V), 0.0), 2.8);
    col += uSunCol * spec + mix(uBase, uRuneCol, 0.25) * rim * 0.42;
    col += lamps(vWorld) * albedo * 0.85;
    col = mix(col, vec3(2.0, 1.9, 1.6), clamp(uHit * 0.8, 0.0, 0.85));
    col = air(col, vWorld);
    gl_FragColor = vec4(col, 1.0);
  }`;

const RUNE_FRAG = AIR + /* glsl */ `
  uniform vec3 uRuneCol;
  uniform float uGlow;
  uniform float uHit;
  varying vec3 vWorld;
  varying vec3 vNorm;
  varying vec3 vLocal;

  void main() {
    vec3 N = normalize(vNorm);
    vec3 V = normalize(cameraPosition - vWorld);
    float ndv = max(dot(N, V), 0.0);
    float flow = 0.78 + 0.22 * sin(uNow * 6.5 - vLocal.y * 4.0 + aNoise3(vLocal * 4.0) * 3.0);
    vec3 hot = mix(uRuneCol, vec3(1.55, 1.65, 1.85), pow(ndv, 1.8) * 0.65);
    vec3 col = hot * (1.05 + uGlow * 0.65) * flow;
    col = mix(col, vec3(2.4, 2.4, 2.5), clamp(uHit, 0.0, 1.0));
    col = air(col, vWorld);
    gl_FragColor = vec4(col, 1.0);
  }`;

function makeTitanShader(air, frag, extraUniforms) {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uNow: { value: 0 },
      uSun: { value: new THREE.Vector3(-0.5, 0.56, -0.66).normalize() },
      uSunCol: { value: new THREE.Color(0xfff0d2) },
      uSkyCol: { value: new THREE.Color(0x7c92ff) },
      uHaze: { value: new THREE.Color(0x8fbdf6) },
      uHazeSun: { value: new THREE.Color(0xe9e2d2) },
      uAirK: { value: 0.0044 },
      uLampOn: { value: 0 },
      uLamp: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, -999, 0, 1)) },
      uLampCol: { value: [0, 1, 2, 3].map(() => new THREE.Vector3()) },
      ...extraUniforms,
    },
    vertexShader: TITAN_VERT,
    fragmentShader: frag,
  });
  air?.share?.(mat);
  return mat;
}

// Multi-section lofted sculpted shell (supports angular armor beveling & front/back sweep)
function createLoftGeo(rows, n = 14, ridge = 0.0) {
  const xyz = [];
  const faces = [];
  rows.forEach(([y, rx, rz, zOff = 0, xOff = 0], j) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      let sx = Math.sin(a);
      let cz = Math.cos(a);
      if (ridge > 0) {
        // Subtle diamond-chiseled knight-armor crest along front/back & sides
        const k = 1 + ridge * Math.pow(Math.abs(Math.cos(a * 2)), 2.2);
        sx *= k;
        cz *= k;
      }
      xyz.push(xOff + rx * sx, y, zOff + rz * cz);
      const k = j * n + i;
      const l = j * n + ((i + 1) % n);
      if (j > 0) faces.push(k - n, l - n, k, k, l - n, l);
    }
  });
  const top = (rows.length - 1) * n;
  for (let i = 1; i < n - 1; i++) {
    faces.push(0, i + 1, i);
    faces.push(top, top + i, top + i + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
  geo.setIndex(faces);
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  const c = geo.boundingBox.getCenter(new THREE.Vector3());
  geo.translate(-c.x, -c.y, -c.z);
  return { geo, center: c };
}

// Swept curved tapered horn / claw / spike along a sequence of [x, y, z, rx, rz]
function createCurvedHornGeo(pts, n = 8) {
  const xyz = [];
  const faces = [];
  const vPrev = new THREE.Vector3();
  const vCur = new THREE.Vector3();
  const vNext = new THREE.Vector3();
  const tang = new THREE.Vector3();
  const side = new THREE.Vector3();
  const up = new THREE.Vector3();
  const ref = new THREE.Vector3(0, 0, 1);

  for (let j = 0; j < pts.length; j++) {
    const [x, y, z, rx, rz] = pts[j];
    vCur.set(x, y, z);
    if (j === 0) {
      vNext.set(pts[1][0], pts[1][1], pts[1][2]);
      tang.subVectors(vNext, vCur).normalize();
    } else if (j === pts.length - 1) {
      vPrev.set(pts[j - 1][0], pts[j - 1][1], pts[j - 1][2]);
      tang.subVectors(vCur, vPrev).normalize();
    } else {
      vPrev.set(pts[j - 1][0], pts[j - 1][1], pts[j - 1][2]);
      vNext.set(pts[j + 1][0], pts[j + 1][1], pts[j + 1][2]);
      tang.subVectors(vNext, vPrev).normalize();
    }
    if (Math.abs(tang.dot(ref)) > 0.92) ref.set(1, 0, 0);
    else ref.set(0, 0, 1);
    side.crossVectors(tang, ref).normalize();
    up.crossVectors(side, tang).normalize();

    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      const ca = Math.cos(a) * rx;
      const sa = Math.sin(a) * rz;
      xyz.push(
        x + side.x * ca + up.x * sa,
        y + side.y * ca + up.y * sa,
        z + side.z * ca + up.z * sa,
      );
      const k = j * n + i;
      const l = j * n + ((i + 1) % n);
      if (j > 0) faces.push(k - n, l - n, k, k, l - n, l);
    }
  }
  const top = (pts.length - 1) * n;
  for (let i = 1; i < n - 1; i++) {
    faces.push(0, i + 1, i);
    faces.push(top, top + i, top + i + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
  geo.setIndex(faces);
  geo.computeVertexNormals();
  return geo;
}

// Faceted double-edged colossal greatsword blade along +Y
function createGreatswordBladeGeo(length = 5.4, baseW = 0.58, midW = 0.46, thick = 0.14) {
  // 4-point diamond cross-section: [leftEdge, frontRidge, rightEdge, backRidge]
  const sections = [
    [0.0, baseW * 0.85, thick * 1.1],
    [0.45, baseW * 1.05, thick * 1.05],
    [length * 0.42, midW * 1.06, thick * 0.95],
    [length * 0.78, midW * 0.84, thick * 0.78],
    [length * 0.92, midW * 0.45, thick * 0.52],
    [length, 0.015, 0.012],
  ];
  const xyz = [];
  const faces = [];
  const n = 4;
  sections.forEach(([y, w, t], j) => {
    xyz.push(-w, y, 0);
    xyz.push(0, y, t);
    xyz.push(w, y, 0);
    xyz.push(0, y, -t);
    if (j > 0) {
      for (let i = 0; i < n; i++) {
        const k = j * n + i;
        const l = j * n + ((i + 1) % n);
        faces.push(k - n, l - n, k, k, l - n, l);
      }
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
  geo.setIndex(faces);
  geo.computeVertexNormals();
  return geo;
}

export function createColossusRig({ air } = {}) {
  const root = new THREE.Group();

  // Shared reactive uniform values
  const uRuneCol = { value: new THREE.Color(0x46e6ff) };
  const uGlow = { value: 1.0 };
  const uHit = { value: 0.0 };

  const obsidianMat = makeTitanShader(air, BASALT_FRAG, {
    uBase: { value: new THREE.Color(0x36344c) },
    uDark: { value: new THREE.Color(0x161524) },
    uRuneCol,
    uGlow,
    uHit,
    uCrack: { value: 0.72 },
  });
  const plateMat = makeTitanShader(air, BASALT_FRAG, {
    uBase: { value: new THREE.Color(0x525070) },
    uDark: { value: new THREE.Color(0x242236) },
    uRuneCol,
    uGlow,
    uHit,
    uCrack: { value: 0.42 },
  });
  const bronzeMat = makeTitanShader(air, BRONZE_FRAG, {
    uBase: { value: new THREE.Color(0xcfa558) },
    uRuneCol,
    uHit,
  });
  const runeMat = makeTitanShader(air, RUNE_FRAG, {
    uRuneCol,
    uGlow,
    uHit,
  });
  const outlineMat = new THREE.MeshBasicMaterial({ color: 0x0c0914, side: THREE.BackSide });

  const addMesh = (geo, mat, parent, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, outline = true) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.castShadow = true;
    m.receiveShadow = true;
    if (outline && mat !== runeMat) {
      const ink = new THREE.Mesh(geo, outlineMat);
      ink.scale.setScalar(1.024);
      m.add(ink);
    }
    parent.add(m);
    return m;
  };

  const addLoft = (parent, mat, rows, n = 14, ridge = 0.0, ox = 0, oy = 0, oz = 0, rx = 0, ry = 0, rz = 0, outline = true) => {
    const { geo, center } = createLoftGeo(rows, n, ridge);
    return addMesh(geo, mat, parent, ox + center.x, oy + center.y, oz + center.z, rx, ry, rz, outline);
  };

  const addPlate = (parent, mat, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0, outline = true) => {
    const rad = Math.min(w, h, d) * 0.24;
    const geo = new RoundedBoxGeometry(w, h, d, 2, rad);
    return addMesh(geo, mat, parent, x, y, z, rx, ry, rz, outline);
  };

  // =========================================================================
  // 1. PELVIS & REGAL KNIGHT TASSET SKIRT (y = 3.85m, total height ~9.6m!)
  // =========================================================================
  const pelvis = new THREE.Group();
  pelvis.position.set(0, 3.85, 0);
  root.add(pelvis);

  // Sculpted armored hip core + ornate gilded knight belt
  addLoft(pelvis, obsidianMat, [
    [-0.55, 1.05, 0.78],
    [-0.12, 1.28, 0.92],
    [0.32, 1.24, 0.88],
    [0.62, 1.08, 0.76],
  ], 12, 0.08);
  addLoft(pelvis, bronzeMat, [
    [0.14, 1.36, 0.98],
    [0.36, 1.40, 1.01],
    [0.52, 1.30, 0.94],
  ], 12, 0.06);
  // Central diamond belt buckle with inset glowing crystal
  addPlate(pelvis, bronzeMat, 0, 0.30, 1.02, 0.62, 0.68, 0.26, 0, 0, Math.PI * 0.25);
  addMesh(new THREE.OctahedronGeometry(0.28, 0), runeMat, pelvis, 0, 0.30, 1.18, 0, 0, 0, false);

  // Layered hanging armored tassets (front banner + twin flared hip faulds + rear cape-plates)
  addPlate(pelvis, plateMat, 0, -0.58, 0.95, 0.72, 1.35, 0.20, -0.14, 0, 0);
  addPlate(pelvis, bronzeMat, 0, -1.16, 1.06, 0.56, 0.34, 0.24, -0.14, 0, 0);
  addPlate(pelvis, runeMat, 0, -0.55, 1.06, 0.14, 0.92, 0.06, -0.14, 0, 0, false);
  for (const s of [-1, 1]) {
    addPlate(pelvis, plateMat, s * 1.18, -0.45, 0.32, 0.76, 1.38, 0.96, -0.06, s * 0.25, s * 0.24);
    addPlate(pelvis, bronzeMat, s * 1.32, -0.96, 0.35, 0.62, 0.28, 0.92, -0.06, s * 0.25, s * 0.24);
    addPlate(pelvis, obsidianMat, s * 0.78, -0.62, -0.88, 0.88, 1.48, 0.22, 0.16, -s * 0.22, s * 0.08);
  }

  // =========================================================================
  // 2. HEROIC V-TAPER TORSO, SCULPTED BREASTPLATE & OPENING CHEST CORE
  // =========================================================================
  const torso = new THREE.Group();
  torso.position.set(0, 0.55, 0);
  pelvis.add(torso);

  // Muscular heroic obsidian torso core (narrow armored waist -> massive chest -> broad traps)
  addLoft(torso, obsidianMat, [
    [0.0, 1.02, 0.74],
    [0.55, 1.18, 0.86, 0.04],
    [1.15, 1.62, 1.12, 0.10],
    [1.95, 2.24, 1.34, 0.12],
    [2.65, 2.38, 1.28, 0.04],
    [3.12, 1.56, 0.98, -0.04],
    [3.38, 0.78, 0.72, -0.02],
  ], 16, 0.10);

  // Sculpted abdominal lamellar plates (3 stacked V-plates)
  for (let i = 0; i < 3; i++) {
    const y = 0.36 + i * 0.34;
    const w = 1.38 + i * 0.24;
    addPlate(torso, plateMat, 0, y, 0.82 + i * 0.09, w, 0.30, 0.36, -0.10, 0, 0);
    addPlate(torso, bronzeMat, 0, y - 0.10, 0.95 + i * 0.09, w * 0.74, 0.09, 0.22, -0.10, 0, 0);
  }

  // Sculpted dual angled breastplate pectorals & heavy rib-armor flanks
  for (const s of [-1, 1]) {
    addPlate(torso, plateMat, s * 1.18, 2.08, 0.96, 1.55, 1.18, 0.74, -0.12, -s * 0.32, s * 0.12);
    addPlate(torso, bronzeMat, s * 1.15, 2.58, 1.05, 1.48, 0.22, 0.66, -0.18, -s * 0.32, s * 0.18);
    // Glowing chest seam slash
    addPlate(torso, runeMat, s * 1.15, 1.98, 1.34, 0.86, 0.11, 0.10, -0.12, -s * 0.32, s * 0.24, false);
    // Broad armored traps / collar ridges framing neck
    addPlate(torso, plateMat, s * 1.08, 2.98, 0.12, 1.25, 0.68, 1.32, 0.15, -s * 0.18, -s * 0.36);
    addPlate(torso, bronzeMat, s * 0.88, 3.22, 0.22, 0.82, 0.24, 1.16, 0.18, -s * 0.18, -s * 0.42);
    // Rear shoulder-blade wing plates
    addPlate(torso, plateMat, s * 1.12, 2.25, -1.08, 1.42, 1.36, 0.52, 0.20, s * 0.28, -s * 0.16);
  }

  // High Gothic Gorget Collar protecting the jaw/neck
  addLoft(torso, bronzeMat, [
    [2.95, 1.18, 1.05, 0.10],
    [3.32, 1.34, 1.18, 0.06],
    [3.52, 1.22, 1.04, 0.02],
  ], 12, 0.09);

  // Recessed Sternum Arcane Furnace Core (with 4 animated bronze talon shutters that open during Beam!)
  const chestCore = new THREE.Group();
  chestCore.position.set(0, 2.02, 1.38);
  torso.add(chestCore);
  const coreCrystal = addMesh(new THREE.OctahedronGeometry(0.62, 1), runeMat, chestCore, 0, 0, 0.06, 0, 0, 0, false);
  const coreRing = addMesh(new THREE.TorusGeometry(0.84, 0.11, 10, 24), bronzeMat, chestCore, 0, 0, 0.05);
  const coreClaws = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI * 0.25;
    const pivot = new THREE.Group();
    pivot.position.set(Math.cos(a) * 0.82, Math.sin(a) * 0.82, 0.12);
    pivot.rotation.z = a;
    addPlate(pivot, bronzeMat, -0.28, 0, 0.08, 0.62, 0.20, 0.22, 0, 0.25, 0);
    chestCore.add(pivot);
    coreClaws.push(pivot);
  }

  // Dorsal Obsidian Spine Ridges running down the Titan's back
  for (let i = 0; i < 5; i++) {
    const y = 0.72 + i * 0.56;
    const sc = 0.65 + Math.sin((i / 4) * Math.PI) * 0.55;
    addMesh(
      createCurvedHornGeo([
        [0, 0, 0, 0.24 * sc, 0.34 * sc],
        [0, 0.26 * sc, -0.45 * sc, 0.16 * sc, 0.22 * sc],
        [0, 0.52 * sc, -0.88 * sc, 0.03, 0.04],
      ], 6),
      i % 2 === 0 ? plateMat : bronzeMat,
      torso, 0, y, -1.06 - (i === 2 ? 0.16 : 0),
    );
  }

  // Iconic Floating Rune Crown Halo behind shoulders (8 jagged tapered monolith blades + glowing inner ring)
  const haloGroup = new THREE.Group();
  haloGroup.position.set(0, 3.85, -1.35);
  torso.add(haloGroup);
  addMesh(new THREE.TorusGeometry(2.38, 0.075, 8, 40), bronzeMat, haloGroup, 0, 0, 0);
  addMesh(new THREE.TorusGeometry(2.14, 0.045, 8, 40), runeMat, haloGroup, 0, 0, 0.02, 0, 0, 0, false);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const shard = new THREE.Group();
    shard.position.set(Math.cos(a) * 2.55, Math.sin(a) * 2.55, 0);
    shard.rotation.z = a - Math.PI * 0.5;
    addLoft(shard, plateMat, [
      [-0.45, 0.06, 0.05],
      [-0.12, 0.24, 0.14],
      [0.32, 0.22, 0.13],
      [0.82, 0.04, 0.04],
    ], 6, 0.12);
    addPlate(shard, runeMat, 0, 0.12, 0.13, 0.09, 0.62, 0.05, 0, 0, 0, false);
    haloGroup.add(shard);
  }

  // =========================================================================
  // 3. HORNED KNIGHT-TITAN HELM & BLAZING VISOR
  // =========================================================================
  const head = new THREE.Group();
  head.position.set(0, 3.45, 0.22);
  torso.add(head);

  // Sculpted angular knight helm (swept crown + recessed visor + armored chin)
  addLoft(head, obsidianMat, [
    [-0.18, 0.44, 0.48, -0.05],
    [0.24, 0.58, 0.68, 0.08],
    [0.72, 0.68, 0.78, 0.06],
    [1.18, 0.62, 0.72, -0.04],
    [1.48, 0.34, 0.46, -0.14],
  ], 10, 0.16);
  // Gilded brow crest + vertical central nasal ridge
  addPlate(head, bronzeMat, 0, 1.06, 0.48, 1.18, 0.22, 0.76, 0.18, 0, 0);
  addPlate(head, bronzeMat, 0, 0.58, 0.80, 0.18, 0.86, 0.24, -0.08, 0, 0);
  // Crown central obsidian crest fin sweeping backward
  addMesh(
    createCurvedHornGeo([
      [0, 1.35, 0.32, 0.14, 0.24],
      [0, 1.82, -0.10, 0.10, 0.32],
      [0, 2.28, -0.78, 0.02, 0.05],
    ], 6),
    bronzeMat,
    head,
  );
  // Armored cheek guards & glowing recessed visor eyes
  for (const s of [-1, 1]) {
    addPlate(head, plateMat, s * 0.46, 0.42, 0.52, 0.38, 0.64, 0.56, 0, -s * 0.35, s * 0.12);
    // Fierce angled glowing eyes
    addPlate(head, runeMat, s * 0.28, 0.78, 0.80, 0.34, 0.11, 0.10, 0, -s * 0.22, -s * 0.18, false);
    // Twin colossal sweeping curved obsidian Demon-Knight Great-Horns!
    addMesh(
      createCurvedHornGeo([
        [s * 0.52, 1.15, 0.08, 0.22, 0.24],
        [s * 1.08, 1.56, -0.10, 0.18, 0.20],
        [s * 1.46, 2.18, -0.02, 0.12, 0.14],
        [s * 1.28, 2.86, 0.28, 0.04, 0.04],
      ], 8),
      plateMat,
      head,
    );
    // Gilded horn base collar
    addMesh(new THREE.TorusGeometry(0.24, 0.06, 6, 12), bronzeMat, head, s * 0.62, 1.22, 0.05, 0.2, 0, -s * 0.7);
  }
  // Brow third-eye rune gem
  addMesh(new THREE.OctahedronGeometry(0.15, 0), runeMat, head, 0, 1.12, 0.84, 0, 0, 0, false);

  // =========================================================================
  // 4. SCULPTED ARMS, LAYERED PAULDRONS, CLAWED GAUNTLETS & 6.8m GREATSWORD
  // =========================================================================
  function makeArm(side, withSword = false) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 2.52, 2.56, 0.06);
    torso.add(shoulder);

    // 3-Tier Multi-Layered Jagged Knight Pauldron (huge heroic silhouette!)
    addLoft(shoulder, plateMat, [
      [-0.55, 0.92, 0.98, 0, side * 0.22],
      [0.08, 1.28, 1.24, 0, side * 0.34],
      [0.62, 1.08, 1.02, 0, side * 0.26],
      [0.92, 0.52, 0.56, 0, side * 0.08],
    ], 10, 0.16);
    addPlate(shoulder, bronzeMat, side * 0.45, 0.58, 0.04, 1.48, 0.24, 1.38, 0, 0, -side * 0.32);
    addPlate(shoulder, plateMat, side * 0.84, -0.25, 0.02, 1.16, 0.72, 1.24, 0, 0, -side * 0.22);
    // Dramatic sweeping upward pauldron war-horn + glowing fissure crest
    addMesh(
      createCurvedHornGeo([
        [side * 0.58, 0.72, 0.0, 0.28, 0.32],
        [side * 1.18, 1.34, -0.12, 0.18, 0.22],
        [side * 1.62, 2.02, -0.26, 0.04, 0.05],
      ], 6),
      obsidianMat,
      shoulder,
    );
    addPlate(shoulder, runeMat, side * 0.96, 0.32, 0.54, 0.16, 0.82, 0.16, 0, side * 0.35, -side * 0.32, false);

    // Sculpted muscular armored upper arm (deltoid -> bicep/tricep -> elbow)
    addLoft(shoulder, obsidianMat, [
      [-2.35, 0.52, 0.54, 0, side * 0.28],
      [-1.55, 0.68, 0.72, 0.04, side * 0.30],
      [-0.78, 0.74, 0.78, 0.02, side * 0.26],
      [-0.25, 0.64, 0.66, 0, side * 0.20],
    ], 12, 0.08);
    addPlate(shoulder, plateMat, side * 0.56, -1.28, 0.18, 0.52, 1.12, 0.88, 0, side * 0.18, -side * 0.08);

    const elbow = new THREE.Group();
    elbow.position.set(side * 0.28, -2.35, 0);
    shoulder.add(elbow);

    // Armored elbow couter guard + rear elbow blade
    addMesh(new THREE.OctahedronGeometry(0.56, 1), bronzeMat, elbow, side * 0.12, 0.02, -0.22);
    addMesh(
      createCurvedHornGeo([
        [side * 0.16, 0.0, -0.45, 0.18, 0.22],
        [side * 0.24, 0.22, -0.96, 0.04, 0.05],
      ], 6),
      plateMat,
      elbow,
    );

    // Massive flared obsidian vambrace / forearm gauntlet
    addLoft(elbow, plateMat, [
      [-2.38, 0.62, 0.68, 0.14],
      [-1.55, 0.82, 0.88, 0.12],
      [-0.65, 0.74, 0.78, 0.06],
      [-0.08, 0.56, 0.58, 0.0],
    ], 12, 0.14);
    addPlate(elbow, bronzeMat, 0, -1.96, 0.16, 1.24, 0.32, 1.32);
    const fistGlow = addPlate(elbow, runeMat, side * 0.68, -1.35, 0.24, 0.14, 1.18, 0.22, 0, 0, -side * 0.06, false);

    // Articulated Armored Gauntlet Hand + 4 Clawed Fingers + Thumb
    const hand = new THREE.Group();
    hand.position.set(0, -2.52, 0.16);
    elbow.add(hand);
    addPlate(hand, obsidianMat, 0, -0.18, 0.02, 0.96, 0.78, 0.86);
    addPlate(hand, bronzeMat, side * 0.28, -0.16, 0.42, 0.64, 0.48, 0.24);
    const fingerCurl = withSword ? 1.15 : 0.62;
    for (let i = 0; i < 4; i++) {
      const fz = -0.30 + i * 0.21;
      const fg = new THREE.Group();
      fg.position.set(side * 0.24, -0.48, fz);
      fg.rotation.z = -side * fingerCurl;
      addPlate(fg, plateMat, 0, -0.26, 0, 0.22, 0.52, 0.19);
      addMesh(new THREE.ConeGeometry(0.11, 0.38, 5), bronzeMat, fg, -side * 0.08, -0.62, 0, 0, 0, -side * 0.35);
      hand.add(fg);
    }
    // Opposing armored thumb
    addPlate(hand, plateMat, -side * 0.44, -0.32, 0.34, 0.26, 0.54, 0.24, 0.45, 0, side * 0.58);

    // Colossal 6.8m Runic Obsidian Greatsword (Right hand!)
    let blade = null;
    let bladeTip = null;
    if (withSword) {
      blade = new THREE.Group();
      // Held pointing boldly forward-outward & slightly downward away from the forearm (zero clipping!)
      blade.position.set(0.24, -0.44, 0.34);
      blade.rotation.set(Math.PI * 0.68, 0.14, -0.34);
      hand.add(blade);

      // Wrapped obsidian hilt & glowing pommel crystal
      addMesh(new THREE.CylinderGeometry(0.13, 0.15, 1.45, 8), obsidianMat, blade, 0, -0.62, 0);
      addMesh(new THREE.OctahedronGeometry(0.28, 0), bronzeMat, blade, 0, -1.42, 0);
      addMesh(new THREE.OctahedronGeometry(0.18, 0), runeMat, blade, 0, -1.62, 0, 0, 0, 0, false);

      // Winged Gothic Gilded-Bronze Crossguard
      addPlate(blade, bronzeMat, 0, 0.14, 0, 1.92, 0.30, 0.44);
      for (const qs of [-1, 1]) {
        addMesh(
          createCurvedHornGeo([
            [qs * 0.85, 0.14, 0, 0.16, 0.16],
            [qs * 1.38, 0.42, 0, 0.12, 0.12],
            [qs * 1.65, 0.92, 0, 0.03, 0.04],
          ], 6),
          bronzeMat,
          blade,
        );
      }
      addMesh(new THREE.OctahedronGeometry(0.26, 0), runeMat, blade, 0, 0.14, 0.24, 0, 0, 0, false);
      addMesh(new THREE.OctahedronGeometry(0.26, 0), runeMat, blade, 0, 0.14, -0.24, 0, 0, 0, false);

      // Massive Double-Edged Obsidian Greatsword Blade (5.6m!) + Inlaid Glowing Rune Fuller
      addMesh(createGreatswordBladeGeo(5.65, 0.62, 0.48, 0.16), obsidianMat, blade, 0, 0.24, 0);
      addMesh(createGreatswordBladeGeo(4.55, 0.18, 0.12, 0.185), runeMat, blade, 0, 0.45, 0, 0, 0, 0, false);
      // Bronze blade collar chevrons near base
      addPlate(blade, bronzeMat, 0, 0.72, 0, 1.05, 0.18, 0.34);
      addPlate(blade, bronzeMat, 0, 1.48, 0, 0.96, 0.14, 0.30);

      bladeTip = new THREE.Object3D();
      bladeTip.position.set(0, 5.85, 0);
      blade.add(bladeTip);
    }

    return { shoulder, elbow, hand, fistGlow, blade, bladeTip };
  }

  const armL = makeArm(-1, false);
  const armR = makeArm(1, true);

  // =========================================================================
  // 5. HEAVY ARMORED GREAVE LEGS & SABATON BOOTS
  // =========================================================================
  function makeLeg(side) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.98, -0.32, 0);
    pelvis.add(hip);

    // Sculpted armored thigh (broad upper cuisse tapering toward knee)
    addLoft(hip, obsidianMat, [
      [-1.72, 0.56, 0.60, 0.02],
      [-1.05, 0.74, 0.80, 0.06],
      [-0.35, 0.82, 0.86, 0.04],
      [0.05, 0.68, 0.72, 0.0],
    ], 12, 0.10);
    addPlate(hip, plateMat, side * 0.34, -0.88, 0.28, 0.78, 1.24, 0.78, -0.06, -side * 0.22, side * 0.06);

    const knee = new THREE.Group();
    knee.position.set(0, -1.78, 0.04);
    hip.add(knee);

    // Diamond-faceted spiked knee-cop shield
    addPlate(knee, bronzeMat, 0, 0.04, 0.58, 0.76, 0.82, 0.36, 0, 0, Math.PI * 0.25);
    addMesh(new THREE.OctahedronGeometry(0.24, 0), runeMat, knee, 0, 0.04, 0.80, 0, 0, 0, false);

    // Flared Gothic Obsidian Greave (calf + shin ridge + ankle flange)
    addLoft(knee, plateMat, [
      [-1.68, 0.64, 0.76, 0.06],
      [-1.12, 0.78, 0.88, 0.08],
      [-0.45, 0.72, 0.82, 0.06],
      [0.02, 0.58, 0.64, 0.02],
    ], 12, 0.16);
    // Glowing vertical shin rune vein
    addPlate(knee, runeMat, 0, -0.78, 0.86, 0.14, 0.98, 0.08, 0, 0, 0, false);

    // Heavy Multi-Plate Armored Sabaton Foot
    addPlate(knee, obsidianMat, 0, -1.62, 0.28, 1.18, 0.44, 1.88);
    addPlate(knee, bronzeMat, 0, -1.56, 0.96, 0.98, 0.34, 0.66, 0.16, 0, 0);
    addPlate(knee, bronzeMat, 0, -1.52, -0.48, 0.92, 0.38, 0.48);

    return { hip, knee };
  }

  const legL = makeLeg(-1);
  const legR = makeLeg(1);

  const light = new THREE.PointLight(0x46e6ff, 0, 32, 1.4);
  light.position.set(0, 5.8, 1.8);
  root.add(light);

  const _col = new THREE.Color();
  function setVisualState({ runeHex = 0x46e6ff, glow = 1.0, hitFlash = 0.0, coreOpen = 0.0 } = {}) {
    _col.setHex(runeHex);
    uRuneCol.value.copy(_col);
    uGlow.value = glow;
    uHit.value = hitFlash;
    light.color.copy(_col);
    // Open/close the 4 bronze chest-core talon shutters smoothly (opens wide during Annihilation Beam!)
    for (let i = 0; i < coreClaws.length; i++) {
      const a = (i / 4) * TAU + Math.PI * 0.25;
      const spread = 0.82 + coreOpen * 0.55;
      coreClaws[i].position.set(Math.cos(a) * spread, Math.sin(a) * spread, 0.12 + coreOpen * 0.18);
      coreClaws[i].rotation.y = coreOpen * 0.55;
    }
    const cs = 1 + coreOpen * 0.52;
    coreCrystal.scale.setScalar(cs);
    coreRing.rotation.z += 0.025 * (1 + coreOpen * 4);
  }

  return {
    root,
    pelvis,
    torso,
    chestCore,
    coreCrystal,
    head,
    haloGroup,
    armL,
    armR,
    legL,
    legR,
    blade: armR.blade,
    bladeTip: armR.bladeTip,
    light,
    setVisualState,
  };
}
