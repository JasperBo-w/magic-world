// Film-Grade Classical Roman Colosseum Region (Flavian Amphitheatre + Imperial Precinct + Sculpted Mediterranean Valley)
// Architecture: Leonxlnx/roma (Blender 5.3.1 -> roman_colosseum.glb + roman_env.glb)
// Materials: Poly Haven CC0 1K Scanned PBR Textures (travertine, marble, sand, cobblestone, grass_rock, cliff)
//            projected via world-space Triplanar Diffuse + OpenGL Normal + Roughness shaders synced to air.uniforms!
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { AIR, GROUND, TILT } from './air.js';

const TAU = Math.PI * 2;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / Math.max(1e-6, b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

// Uniform scale 1.12x gives a colossal 211m x 175m x 54m amphitheatre with a 93m x 55m open golden sand arena!
const COL_SCALE = 1.12;

export const COLOSSEUM = Object.freeze({
  x: 0,
  z: -340,
  y: 2.0,
  scale: COL_SCALE,
  rxIn: 41.55 * COL_SCALE,   // ~46.5m -> 93.1m wide arena
  rzIn: 24.6 * COL_SCALE,    // ~27.6m -> 55.1m deep arena
  rxOut: 94.4 * COL_SCALE,   // ~105.7m -> 211.5m outer width
  rzOut: 78.1 * COL_SCALE,   // ~87.5m -> 174.9m outer depth
  height: 48.5 * COL_SCALE,  // ~54.3m outer wall height
  regionR: 182,
});

// ---- Deterministic Sculpted Mediterranean Roman Hills & Limestone Escarpments Height Function ----
// Shared 1:1 between the 3D terrain mesh AND world.ground(x, z) so players & spells walk/collide on every hill and ridge!
export function romanTerrainY(x, z) {
  const cx = COLOSSEUM.x, cz = COLOSSEUM.z;
  const baseY = COLOSSEUM.y;

  const dx = x - cx;
  const dz = z - cz;
  const ell = Math.hypot(dx / 132, dz / 116);

  // Wide Imperial Cobblestone Boulevard leading North toward the village (z = -340 -> -168)
  const aveMask =
    (1 - smoothstep(20, 44, Math.abs(dx))) *
    smoothstep(-340, -295, z) *
    (1 - smoothstep(-182, -162, z));

  // Level Colosseum precinct apron (ell <= 1.02) & boulevard
  const flatK = Math.max(1 - smoothstep(0.96, 1.16, ell), aveMask);
  if (flatK >= 0.999) return baseY;

  // Sculpted Italian Campagna volcanic hills, gullies, saddles & limestone cliff strata!
  const ang = Math.atan2(dz, dx);
  const distOut = Math.max(0, ell - 0.96);
  const rise = smoothstep(0.0, 0.95, distOut);

  // Dramatic asymmetric amphitheatre of hills wrapping West, South, and East (higher ridges in S/E/W, open valley North)
  const northOpen = 1 - 0.82 * Math.exp(-Math.pow(Math.atan2(Math.sin(ang - Math.PI * 0.5), Math.cos(ang - Math.PI * 0.5)) / 0.55, 2));

  // Multi-octave folded ridges & eroded drainage gullies (inspired by campagna.py)
  const ridge1 = 0.5 + 0.5 * Math.sin(ang * 4.0 + 0.8 + distOut * 1.4);
  const ridge2 = 0.5 + 0.5 * Math.cos(ang * 7.0 - 1.2 - distOut * 2.1);
  const gully = 1.0 - Math.abs(Math.sin(x * 0.022 + Math.sin(z * 0.019) * 1.8));
  const undul =
    5.5 * Math.sin(x * 0.016 + 0.7) * Math.cos(z * 0.014 - 0.4) +
    3.2 * Math.sin(x * 0.037 - z * 0.029 + 1.5) +
    1.6 * Math.cos(x * 0.071 + z * 0.063);

  let h = (14.0 + 26.0 * ridge1 + 11.0 * ridge2 + 9.5 * gully) * rise * northOpen + undul * rise;
  // Subtle terraced Roman limestone cliff ledges on steeper slopes
  const strata = Math.sin(h * 0.46 + Math.sin(x * 0.03 + z * 0.02) * 1.2) * 1.35 * smoothstep(6.0, 22.0, h);
  h += strata;

  // Gently lower right along the village border (z > -188) so village terrain merges smoothly
  const northFade = 1 - smoothstep(-218, -172, z);
  h *= northFade;

  return baseY + Math.max(0, h) * (1 - flatK);
}

// ---- Poly Haven CC0 1K Scanned PBR Texture Loader ----
function loadPbrTex(loader, path, isColor = true) {
  const t = loader.load(path);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 8;
  return t;
}

// ---- Shared GLSL Triplanar PBR + Normal-Perturbation Helpers ----
const TRIPLANAR_GLSL = /* glsl */ `
  vec3 triDiff(sampler2D tex, vec3 wp, vec3 n, float scale) {
    vec3 w = pow(abs(n), vec3(4.0));
    w /= max(w.x + w.y + w.z, 1e-4);
    vec3 cx = texture2D(tex, wp.zy * scale).rgb;
    vec3 cy = texture2D(tex, wp.xz * scale).rgb;
    vec3 cz = texture2D(tex, wp.xy * scale).rgb;
    return cx * w.x + cy * w.y + cz * w.z;
  }

  vec3 triNorm(sampler2D tex, vec3 wp, vec3 n, float scale, float strength) {
    vec3 w = pow(abs(n), vec3(4.0));
    w /= max(w.x + w.y + w.z, 1e-4);
    vec3 tx = texture2D(tex, wp.zy * scale).xyz * 2.0 - 1.0;
    vec3 ty = texture2D(tex, wp.xz * scale).xyz * 2.0 - 1.0;
    vec3 tz = texture2D(tex, wp.xy * scale).xyz * 2.0 - 1.0;
    // Whiteout triplanar normal blend in world space
    vec3 nx = vec3(n.x, tx.y * strength + n.y, tx.x * strength + n.z);
    vec3 ny = vec3(ty.x * strength + n.x, n.y, ty.y * strength + n.z);
    vec3 nz = vec3(tz.x * strength + n.x, tz.y * strength + n.y, n.z);
    return normalize(nx * w.x + ny * w.y + nz * w.z);
  }
`;

// ---- Film-Grade Triplanar PBR Shader for Roman Colosseum & Landmarks ----
const ROMAN_PBR_VERT = TILT + /* glsl */ `
  varying vec3 vWorld;
  varying vec3 vNorm;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorld = wp.xyz;
    vNorm = normalize(mat3(modelMatrix) * normal);
    vec4 mv = viewMatrix * vec4(tiltWorld(wp.xyz), 1.0);
    gl_Position = projectionMatrix * mv;
  }`;

const ROMAN_PBR_FRAG = AIR + GROUND + TRIPLANAR_GLSL + /* glsl */ `
  uniform sampler2D tTravDiff;
  uniform sampler2D tTravNorm;
  uniform sampler2D tMarbDiff;
  uniform sampler2D tMarbNorm;
  uniform sampler2D tSandDiff;
  uniform sampler2D tSandNorm;
  uniform vec3 uBase;
  uniform float uRough;
  uniform float uMetal;
  uniform float uKind; // 0=travertine, 1=marble, 2=sand, 3=fabric/velarium, 4=metal/gold, 5=foliage/wood, 6=water
  uniform vec3 uCenter;
  varying vec3 vWorld;
  varying vec3 vNorm;

  void main() {
    vec3 Ng = normalize(vNorm);
    if (!gl_FrontFacing) Ng = -Ng;

    vec3 N = Ng;
    vec3 albedo = uBase;
    float rough = uRough;
    float metal = uMetal;

    // Sample REAL Poly Haven scanned diffuse & normal maps by material class!
    if (uKind < 0.5) {
      // Roman Travertine / Tufa / Limestone Masonry (large_sandstone_blocks_01)
      vec3 td = triDiff(tTravDiff, vWorld, Ng, 0.14);
      N = triNorm(tTravNorm, vWorld, Ng, 0.14, 0.72);
      // Warm Roman travertine weathering & patina variation
      float patina = 0.86 + 0.24 * aNoise3(vWorld * 0.065);
      albedo = mix(uBase, uBase * (td * 1.48), 0.78) * patina;
      // Subtle age staining under cornices and near ground
      float grime = mix(0.84, 1.0, smoothstep(0.0, 3.2, vWorld.y - uCenter.y));
      albedo *= grime;
    } else if (uKind < 1.5) {
      // Veined Classical Marble (Cavea tiers, Statues, Pulvinar, Porphyry, Siena)
      vec3 md = triDiff(tMarbDiff, vWorld, Ng, 0.22);
      vec3 tdSlab = triDiff(tTravDiff, vWorld, Ng, 0.16);
      N = triNorm(tMarbNorm, vWorld, Ng, 0.22, 0.50);
      // Warm Carrara veining + subtle masonry grain on flat upward treads so Cavea podium never looks flat white!
      float stepShade = mix(0.80, 0.96, smoothstep(0.15, 0.85, Ng.y));
      float flatTop = smoothstep(0.75, 0.95, Ng.y);
      vec3 marbTone = mix(uBase * (0.58 + md * 0.58), uBase * (0.68 + tdSlab * 0.52), flatTop * 0.35);
      albedo = mix(uBase * 0.88, marbTone, 0.82) * stepShade;
    } else if (uKind < 2.5) {
      // Trampled Sunlit Golden Arena Sand (coast_sand_01)
      vec3 sd = triDiff(tSandDiff, vWorld, Ng, 0.11);
      N = triNorm(tSandNorm, vWorld, Ng, 0.11, 0.65);
      float rad = length((vWorld.xz - uCenter.xz) / vec2(46.5, 27.6));
      float track = 1.0 - 0.09 * smoothstep(0.2, 0.95, rad);
      albedo = mix(uBase, sd * vec3(1.22, 1.12, 0.92), 0.75) * track;
    } else if (uKind < 3.5) {
      // Linen Velarium Sails & Imperial SPQR Crimson Banners
      float weave = 0.93 + 0.12 * aNoise3(vWorld * 1.8);
      albedo = uBase * weave;
    } else if (uKind < 4.5) {
      // Gilded Gold Eagle, Bronze Roundels, SPQR Gilt Lettering
      N = triNorm(tMarbNorm, vWorld, Ng, 0.45, 0.18);
      albedo = uBase * 1.15;
    } else if (uKind < 5.5) {
      // Mediterranean Umbrella Stone Pines, Italian Cypresses & Timber
      float leaf = 0.78 + 0.36 * aNoise3(vWorld * 0.85) + 0.14 * aNoise3(vWorld * 2.4);
      albedo = uBase * leaf;
    } else {
      // Meta Sudans Fountain Shimmering Water
      float rip = sin(vWorld.x * 3.5 + uNow * 2.8) * cos(vWorld.z * 3.5 - uNow * 2.3);
      N = normalize(Ng + vec3(rip * 0.08, 0.0, rip * 0.08));
      albedo = mix(vec3(0.18, 0.45, 0.62), vec3(0.65, 0.85, 0.96), 0.45 + 0.2 * rip);
      rough = 0.08;
    }

    // Architectural ambient occlusion inside deep Colosseum vaulted ambulatories & Cavea pockets
    vec2 rel = (vWorld.xz - uCenter.xz) / vec2(46.5, 27.6);
    float ellR = length(rel);
    float hNorm = clamp((vWorld.y - uCenter.y) / 54.0, 0.0, 1.0);
    float ao = 1.0;
    if (ellR > 1.05 && ellR < 2.28 && uKind < 2.5) {
      float innerRing = (1.0 - smoothstep(1.85, 2.26, ellR)) * smoothstep(1.04, 1.38, ellR);
      ao = mix(1.0, 0.56 + 0.34 * max(Ng.y, 0.0), innerRing * (1.0 - hNorm * 0.38));
    }

    // Balanced sunlit Mediterranean stone lighting (crisp relief on marble & travertine, ZERO blown-out white!)
    float ndl = dot(N, uSun);
    float sun = smoothstep(-0.08, 0.88, ndl);
    float bounceDir = smoothstep(-0.25, 0.90, dot(N, normalize(vec3(0.45, 0.55, 0.68))));
    float sky = 0.42 + 0.58 * (N.y * 0.5 + 0.5);

    vec3 sunTerm = uSunCol * (sun * (0.78 + 0.08 * ao) + bounceDir * 0.24 * ao);
    vec3 skyTerm = mix(uSkyCol, vec3(0.74, 0.68, 0.60), 0.34) * (0.34 + 0.56 * sky) * ao;
    vec3 col = albedo * (sunTerm + skyTerm);

    // Translucent warm sunlight glowing through the billowing ivory Velarium awning & crimson banners!
    if (uKind > 2.5 && uKind < 3.5) {
      float backLight = pow(max(dot(-N, uSun), 0.0), 1.4) * 0.55 + 0.16;
      col += albedo * uSunCol * backLight;
    }

    // Blinn-Phong PBR specular sheen for marble, bronze, gold, and fountain water
    vec3 Vdir = normalize(cameraPosition - vWorld);
    vec3 H = normalize(uSun + Vdir);
    float specPow = mix(12.0, 72.0, clamp(1.0 - rough, 0.0, 1.0));
    float specK = mix(0.06, 0.82, max(metal, (1.0 - rough) * 0.55));
    float spec = pow(max(dot(N, H), 0.0), specPow) * smoothstep(-0.05, 0.35, ndl) * specK;
    col += uSunCol * spec * mix(vec3(1.0), albedo * 1.45, metal);

    // Dynamic spell lighting + active ground spell sigil projection on sand floor + Cleave seam
    col += albedo * lamps(vWorld) * 0.85;
    if (uKind > 1.5 && uKind < 2.5) {
      col += sealLight(vWorld.xz) * 0.90;
    }
    col += cutSeam(vWorld);

    // Subtle aerial perspective keeping monumental stone crisp and rich
    vec3 hazy = air(col, vWorld);
    col = mix(col, hazy, 0.38);
    gl_FragColor = vec4(col, 1.0);
  }`;

// ---- Real Sculpted Mediterranean Hillside, Limestone Cliffs, Travertine Piazza & Diggable Arena Sand Shader ----
const VALLEY_VERT = TILT + /* glsl */ `
  uniform sampler2D tColDug;
  uniform vec4 uColMap; // x0, z0, invW, invD
  varying vec3 vWorld;
  varying vec3 vNorm;
  varying float vDug;
  varying float vBare;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vec2 duv = (wp.xz - uColMap.xy) * uColMap.zw;
    float inCol = step(0.0, duv.x) * step(duv.x, 1.0) * step(0.0, duv.y) * step(duv.y, 1.0);
    vec4 ds = inCol > 0.5 ? texture2D(tColDug, duv) : vec4(0.0);
    wp.y += ds.r;
    vWorld = wp.xyz;
    vDug = ds.r;
    vBare = ds.g;
    // Perturb geometric normal with crater slope so blasted craters catch dramatic sunlight & shadow!
    vec3 n = normalize(mat3(modelMatrix) * normal);
    if (inCol > 0.5 && abs(ds.r) > 0.02) {
      vec2 stepUv = vec2(1.0 / 256.0, 1.0 / 256.0);
      float hL = texture2D(tColDug, duv - vec2(stepUv.x, 0.0)).r;
      float hR = texture2D(tColDug, duv + vec2(stepUv.x, 0.0)).r;
      float hD = texture2D(tColDug, duv - vec2(0.0, stepUv.y)).r;
      float hU = texture2D(tColDug, duv + vec2(0.0, stepUv.y)).r;
      float cellX = 1.0 / max(uColMap.z * 256.0, 1e-4);
      float cellZ = 1.0 / max(uColMap.w * 256.0, 1e-4);
      vec3 cn = normalize(vec3(-(hR - hL) / (2.0 * cellX), 1.0, -(hU - hD) / (2.0 * cellZ)));
      n = normalize(n + vec3(cn.x, 0.0, cn.z));
    }
    vNorm = n;
    vec4 mv = viewMatrix * vec4(tiltWorld(wp.xyz), 1.0);
    gl_Position = projectionMatrix * mv;
  }`;

const VALLEY_FRAG = AIR + GROUND + TRIPLANAR_GLSL + /* glsl */ `
  uniform sampler2D tGrassDiff;
  uniform sampler2D tGrassNorm;
  uniform sampler2D tCliffDiff;
  uniform sampler2D tCliffNorm;
  uniform sampler2D tCobbleDiff;
  uniform sampler2D tCobbleNorm;
  uniform sampler2D tSandDiff;
  uniform sampler2D tSandNorm;
  uniform vec3 uCenter;
  varying vec3 vWorld;
  varying vec3 vNorm;
  varying float vDug;
  varying float vBare;

  void main() {
    // STRICTLY ZERO SECOND SKIN under the village terrain box, with a watertight 0.27m overlap at landNear's edge (±191.625)!
    if (abs(vWorld.x) < 191.35 && vWorld.z > -191.35) discard;

    vec3 Ng = normalize(vNorm);
    vec2 xz = vWorld.xz;

    // 1. Sunlit Mediterranean grassy hills seamlessly harmonized with Small Magic's meadow(xz) across the border!
    vec3 grassD = triDiff(tGrassDiff, vWorld, Ng, 0.065);
    vec3 grassN = triNorm(tGrassNorm, vWorld, Ng, 0.065, 0.75);
    vec3 rootG, tipG;
    meadow(xz, rootG, tipG);
    float lD = distance(vWorld, cameraPosition);
    vec3 meadowBase = mix(rootG * 1.18, tipG * 0.80, smoothstep(5.0, 44.0, lD));
    float borderMatch = smoothstep(-275.0, -192.0, xz.y);
    float macroPatch = aNoise(xz * 0.018 + 4.3);
    vec3 medHillCol = mix(meadowBase * (0.78 + grassD.g * 0.55), grassD * vec3(0.95, 1.15, 0.78), 0.28 + 0.16 * macroPatch);
    vec3 hillsideCol = mix(medHillCol, meadowBase, borderMatch * 0.88);
    vec3 grassNBlend = normalize(mix(grassN, Ng, borderMatch * 0.65));

    // 2. Real scanned stratified limestone cliff rock (rock_face_03) on steeper hillside slopes!
    vec3 cliffD = triDiff(tCliffDiff, vWorld, Ng, 0.055) * vec3(1.12, 1.04, 0.90);
    vec3 cliffN = triNorm(tCliffNorm, vWorld, Ng, 0.055, 1.10);
    float slope = 1.0 - clamp(Ng.y, 0.0, 1.0);
    float rockNoise = aNoise3(vWorld * 0.045 + 7.1);
    float cliffMask = smoothstep(0.13, 0.32, slope + (rockNoise - 0.5) * 0.14) * (1.0 - borderMatch * 0.75);

    vec3 terrainCol = mix(hillsideCol, cliffD, cliffMask);
    vec3 N = normalize(mix(grassNBlend, cliffN, cliffMask));

    // 3. Warm Weathered Roman Cobblestone Piazza & Via Triumphalis Boulevard (seamless match to village approach!)
    float edgeWobble = (aNoise(xz * 0.045 + 5.1) - 0.5) * 0.085;
    float ell = length((xz - uCenter.xz) / vec2(126.0, 110.0)) + edgeWobble;
    float plazaMask = 1.0 - smoothstep(0.90, 1.05, ell);
    float aveNoise = (aNoise(xz * 0.14 + 3.7) - 0.5) * 2.4;
    float aveX = abs(xz.x - uCenter.x) + aveNoise;
    float aveMask =
      (1.0 - smoothstep(11.5, 16.5, aveX)) *
      smoothstep(-275.0, -245.0, xz.y);
    float kerb =
      smoothstep(11.6, 12.6, abs(xz.x - uCenter.x)) * (1.0 - smoothstep(13.8, 14.8, abs(xz.x - uCenter.x))) *
      (1.0 - smoothstep(-198.0, -191.0, xz.y)) * smoothstep(-256.0, -246.0, xz.y);

    float paveMask = clamp(max(plazaMask, aveMask), 0.0, 1.0);
    if (paveMask > 0.005) {
      vec3 cobD = texture2D(tCobbleDiff, xz * 0.10).rgb;
      vec3 sandD = texture2D(tSandDiff, xz * 0.075).rgb;
      vec3 cobN = triNorm(tCobbleNorm, vWorld, Ng, 0.10, 0.90);
      // Rich warm weathered sandstone/cobble harmonizing 1:1 with landNear's road (ZERO lavender wash, ZERO seam!)
      vec3 travCobble = mix(vec3(0.42, 0.36, 0.28), vec3(0.60, 0.52, 0.41), clamp(cobD.r * 0.82 + 0.18, 0.0, 1.0));
      float macroWear = aNoise(xz * 0.04 + 1.7);
      travCobble *= (0.90 + 0.16 * macroWear);
      float dust = aNoise(xz * 0.065 + 2.1);
      travCobble = mix(travCobble, sandD * vec3(0.78, 0.69, 0.54), dust * 0.30);
      travCobble = mix(travCobble, vec3(0.64, 0.57, 0.45), kerb * 0.55);
      terrainCol = mix(terrainCol, travCobble, paveMask);
      N = normalize(mix(N, cobN, paveMask));
    }

    // 4. Inside the 93m x 55m Roman Colosseum Arena: Single-Layer Real Scanned Golden Sand Floor (NO duplicate disc!)
    float arenaEll = length((xz - uCenter.xz) / vec2(48.2, 29.2));
    float sandMask = 1.0 - smoothstep(0.94, 1.03, arenaEll);
    if (sandMask > 0.005) {
      vec3 sDiff = texture2D(tSandDiff, xz * 0.11).rgb * vec3(1.22, 1.12, 0.90);
      vec3 sNorm = triNorm(tSandNorm, vWorld, Ng, 0.11, 0.70);
      float track = 1.0 - 0.09 * smoothstep(0.2, 0.95, arenaEll);
      terrainCol = mix(terrainCol, sDiff * track, sandMask);
      N = normalize(mix(N, sNorm, sandMask));
    }

    // 5. Exposed Stratified Earth / Scorched Rock inside Blasted Craters (vDug < 0 / vBare > 0)!
    float dugDepth = max(0.0, -vDug);
    float craterMask = clamp(max(smoothstep(0.08, 0.55, dugDepth), vBare * 0.85), 0.0, 1.0);
    if (craterMask > 0.005) {
      vec3 deepEarth = mix(vec3(0.46, 0.34, 0.23), vec3(0.24, 0.19, 0.16), smoothstep(0.4, 2.6, dugDepth));
      vec3 craterCol = mix(cliffD * 0.65, deepEarth, 0.58) * (0.86 + 0.28 * aNoise3(vWorld * 0.45));
      terrainCol = mix(terrainCol, craterCol, craterMask);
      N = normalize(mix(N, cliffN, craterMask * 0.75));
    }

    // Lighting matching Small Magic's sunlit world + Starry Night (L) seamlessly across the z = -191.5 border!
    float ndl = dot(N, uSun);
    float sun = smoothstep(-0.1, 0.55, ndl);
    vec3 col = lit(terrainCol, sun, 0.5 + 0.5 * clamp(N.y, 0.0, 1.0));

    col += terrainCol * lamps(vWorld) * 0.85 + sealLight(xz) * 0.9;
    col = mix(col, air(col, vWorld), mix(0.62, 1.0, borderMatch));
    gl_FragColor = vec4(col, 1.0);
  }`;

// ---- Animated Brazier Fire Plume & Central Summon Ring Shaders ----
const FLAME_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

const FLAME_FRAG = /* glsl */ `
  uniform float uNow;
  uniform float uSeed;
  varying vec2 vUv;
  void main() {
    vec2 p = vUv;
    float sway = sin(uNow * 6.5 + p.y * 5.0 + uSeed * 6.28) * 0.14 * p.y;
    float dx = abs((p.x - 0.5 + sway) * 2.0);
    float taper = mix(0.88, 0.04, pow(p.y, 0.82));
    float shape = smoothstep(taper, taper * 0.15, dx) * smoothstep(0.0, 0.12, p.y) * (1.0 - smoothstep(0.68, 1.0, p.y));
    float flick = 0.78 + 0.22 * sin(uNow * 11.0 + uSeed * 19.0 - p.y * 9.0);
    float core = smoothstep(taper * 0.52, 0.0, dx) * (1.0 - p.y * 0.72);
    vec3 col = mix(vec3(1.4, 0.32, 0.04), vec3(2.4, 1.25, 0.22), clamp(1.0 - p.y * 0.9, 0.0, 1.0));
    col += vec3(1.6, 1.5, 1.1) * core;
    float alpha = clamp(shape * flick * 0.92, 0.0, 0.95);
    if (alpha < 0.02) discard;
    gl_FragColor = vec4(col, alpha);
  }`;

const SUMMON_FRAG = /* glsl */ `
  uniform float uNow;
  uniform float uNear;
  varying vec2 vUv;
  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    if (r > 1.0) discard;
    float a = atan(p.y, p.x);
    float ring1 = exp(-pow((r - 0.92) / 0.025, 2.0));
    float ring2 = exp(-pow((r - 0.66) / 0.020, 2.0));
    float runes = pow(max(0.0, sin(a * 24.0 - uNow * 1.4)), 8.0) * exp(-pow((r - 0.79) / 0.055, 2.0));
    float pulse = (0.55 + 0.45 * sin(uNow * 2.8 - r * 8.0)) * (0.45 + 0.55 * uNear);
    vec3 col = mix(vec3(0.95, 0.72, 0.28), vec3(1.4, 0.45, 1.85), uNear * 0.55);
    float alpha = clamp((ring1 * 0.95 + ring2 * 0.65 + runes * 0.6) * pulse, 0.0, 0.85);
    if (alpha < 0.015) discard;
    gl_FragColor = vec4(col * 1.35, alpha);
  }`;

function classifyMaterialKind(name) {
  const n = (name || '').toLowerCase();
  if (n.includes('fons') || n.includes('water')) return 6;
  if (n.includes('pine') || n.includes('umber') || n.includes('oak') || n.includes('rope') || n.includes('rigging')) return 5;
  if (n.includes('gold') || n.includes('gilt') || n.includes('bronze') || n.includes('copper') || n.includes('iron') || n.includes('verdigris') || n.includes('embroidery')) return 4;
  if (n.includes('sail') || n.includes('selvedge') || n.includes('crimson') || n.includes('wine') || n.includes('saffron') || n.includes('aurum') || n.includes('oxblood')) return 3;
  if (n.includes('arena') || n.includes('ochre') || n.includes('dust')) return 2;
  if (n.includes('marble') || n.includes('siena') || n.includes('porphyry') || n.includes('indigo')) return 1;
  return 0; // Travertine / Lime / Cornice / Plinth / Tufa / Basalt / Tile
}

function makeRomanPbrMaterial(air, srcMat, tex) {
  const name = srcMat?.name ?? '';
  const kind = classifyMaterialKind(name);
  const baseCol = srcMat?.color ? srcMat.color.clone() : new THREE.Color(0xdcc7a4);
  // Keep bright Carrara marble / travertine cornices richly textured (prevent flat blown-out white!)
  const lum = baseCol.r * 0.299 + baseCol.g * 0.587 + baseCol.b * 0.114;
  if (kind <= 1 && lum > 0.74) {
    baseCol.multiplyScalar(0.74 / lum);
  }
  // Subtle vibrancy boost for crimson SPQR standards & golden eagle
  if (kind === 3 && (name.toLowerCase().includes('crimson') || name.toLowerCase().includes('aurum') || name.toLowerCase().includes('wine'))) {
    baseCol.multiplyScalar(1.22);
  }
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      tTravDiff: { value: tex.travDiff },
      tTravNorm: { value: tex.travNorm },
      tMarbDiff: { value: tex.marbDiff },
      tMarbNorm: { value: tex.marbNorm },
      tSandDiff: { value: tex.sandDiff },
      tSandNorm: { value: tex.sandNorm },
      uBase: { value: baseCol },
      uRough: { value: srcMat?.roughness ?? (kind === 1 ? 0.36 : kind === 4 ? 0.28 : 0.78) },
      uMetal: { value: srcMat?.metalness ?? (kind === 4 ? 0.78 : 0.0) },
      uKind: { value: kind },
      uCenter: { value: V(COLOSSEUM.x, COLOSSEUM.y, COLOSSEUM.z) },
    },
    vertexShader: ROMAN_PBR_VERT,
    fragmentShader: ROMAN_PBR_FRAG,
    side: kind === 3 || kind === 6 ? THREE.DoubleSide : THREE.FrontSide,
  });
  air.share(mat);
  return mat;
}

function buildSculptedRomanValley(air, tex, world, dugTex, dugBounds) {
  // Covers the southern hemisphere (x in [-420..+420], z in [-720..-80]) with high resolution for crater digging,
  // AND physically strips EVERY triangle inside the village terrain box (|x| < 191.5 && z > -191.5)
  // so there is ZERO double-skin terrain anywhere under the village!
  const W = 840, D = 640, segX = 220, segZ = 180;
  const geo = new THREE.PlaneGeometry(W, D, segX, segZ);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const cx = COLOSSEUM.x, cz = COLOSSEUM.z;

  for (let i = 0; i < pos.count; i++) {
    const lx = pos.getX(i);
    const lz = pos.getZ(i);
    const wx = cx + lx;
    const wz = -400 + lz; // spans z = -720 .. -80
    let wy = romanTerrainY(wx, wz);

    // Along the exact outer perimeter of the village heightmap (|x| ~ 192 or z ~ -192),
    // weld height seamlessly to world.baseGround(wx, wz) so the border stitch is invisible!
    if (wz > -202 && Math.abs(wx) < 204 && world?.baseGround) {
      const nearEdgeZ = smoothstep(-202, -191.5, wz);
      const nearEdgeX = 1 - smoothstep(191.5, 204, Math.abs(wx));
      const weld = nearEdgeZ * nearEdgeX;
      const vg = world.baseGround(wx, wz);
      wy = wy * (1 - weld) + vg * weld;
    }
    pos.setXYZ(i, wx, wy, wz);
  }

  // Strip every triangle wholly inside the village terrain box (|x| < 190.2 && z > -190.2) so ZERO double skin exists
  // while keeping a 0.27m height-matched border overlap with landNear's ±191.625 edge!
  const oldIdx = geo.index.array;
  const kept = [];
  for (let t = 0; t < oldIdx.length; t += 3) {
    const a = oldIdx[t], b = oldIdx[t + 1], c = oldIdx[t + 2];
    const ax = pos.getX(a), az = pos.getZ(a);
    const bx = pos.getX(b), bz = pos.getZ(b);
    const cx0 = pos.getX(c), cz0 = pos.getZ(c);
    const inA = Math.abs(ax) < 190.2 && az > -190.2;
    const inB = Math.abs(bx) < 190.2 && bz > -190.2;
    const inC = Math.abs(cx0) < 190.2 && cz0 > -190.2;
    if (inA && inB && inC) continue;
    kept.push(a, b, c);
  }
  geo.setIndex(kept);
  geo.computeVertexNormals();

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      tGrassDiff: { value: tex.grassDiff },
      tGrassNorm: { value: tex.grassNorm },
      tCliffDiff: { value: tex.cliffDiff },
      tCliffNorm: { value: tex.cliffNorm },
      tCobbleDiff: { value: tex.cobbleDiff },
      tCobbleNorm: { value: tex.cobbleNorm },
      tSandDiff: { value: tex.sandDiff },
      tSandNorm: { value: tex.sandNorm },
      tColDug: { value: dugTex },
      uColMap: { value: new THREE.Vector4(dugBounds.x0, dugBounds.z0, 1 / dugBounds.w, 1 / dugBounds.d) },
      uCenter: { value: V(cx, COLOSSEUM.y, cz) },
    },
    vertexShader: VALLEY_VERT,
    fragmentShader: VALLEY_FRAG,
  });
  air.share(mat);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return mesh;
}

export async function createColosseum({ scene, air, world }) {
  const root = new THREE.Group();
  root.name = 'RomanColosseumRegion';
  scene?.add(root);

  // 1. Load Real Poly Haven CC0 1K Scanned PBR Textures
  const texLoader = new THREE.TextureLoader();
  const tex = {
    travDiff: loadPbrTex(texLoader, './colosseum/tex/travertine_Diffuse.jpg', true),
    travNorm: loadPbrTex(texLoader, './colosseum/tex/travertine_nor_gl.jpg', false),
    marbDiff: loadPbrTex(texLoader, './colosseum/tex/marble_Diffuse.jpg', true),
    marbNorm: loadPbrTex(texLoader, './colosseum/tex/marble_nor_gl.jpg', false),
    sandDiff: loadPbrTex(texLoader, './colosseum/tex/sand_Diffuse.jpg', true),
    sandNorm: loadPbrTex(texLoader, './colosseum/tex/sand_nor_gl.jpg', false),
    cobbleDiff: loadPbrTex(texLoader, './colosseum/tex/cobble_Diffuse.jpg', true),
    cobbleNorm: loadPbrTex(texLoader, './colosseum/tex/cobble_nor_gl.jpg', false),
    grassDiff: loadPbrTex(texLoader, './colosseum/tex/grass_rock_Diffuse.jpg', true),
    grassNorm: loadPbrTex(texLoader, './colosseum/tex/grass_rock_nor_gl.jpg', false),
    cliffDiff: loadPbrTex(texLoader, './colosseum/tex/cliff_Diffuse.jpg', true),
    cliffNorm: loadPbrTex(texLoader, './colosseum/tex/cliff_nor_gl.jpg', false),
  };

  // 2. Deformable Crater Heightmap for the Roman Valley & Colosseum Arena (256x256 HalfFloat RGBA, 100% GPU+SwiftShader LinearFilter safe!)
  const DUG_N = 256;
  const dugBounds = { x0: -256, z0: -592, w: 512, d: 416 };
  const dugData = new Float32Array(DUG_N * DUG_N * 4);
  const dugHalf = new Uint16Array(DUG_N * DUG_N * 4);
  const dugTex = new THREE.DataTexture(dugHalf, DUG_N, DUG_N, THREE.RGBAFormat, THREE.HalfFloatType);
  dugTex.magFilter = THREE.LinearFilter;
  dugTex.minFilter = THREE.LinearFilter;
  dugTex.wrapS = THREE.ClampToEdgeWrapping;
  dugTex.wrapT = THREE.ClampToEdgeWrapping;
  dugTex.needsUpdate = true;
  let colDugAny = false;

  function dugAt(x, z) {
    if (!colDugAny) return 0;
    const u = ((x - dugBounds.x0) / dugBounds.w) * DUG_N - 0.5;
    const v = ((z - dugBounds.z0) / dugBounds.d) * DUG_N - 0.5;
    const i = Math.floor(u), j = Math.floor(v);
    if (i < 0 || j < 0 || i >= DUG_N - 1 || j >= DUG_N - 1) return 0;
    const fu = u - i, fv = v - j;
    const k00 = (j * DUG_N + i) * 4;
    const k10 = k00 + 4;
    const k01 = k00 + DUG_N * 4;
    const k11 = k01 + 4;
    return (
      (dugData[k00] * (1 - fu) + dugData[k10] * fu) * (1 - fv) +
      (dugData[k01] * (1 - fu) + dugData[k11] * fu) * fv
    );
  }

  function dig(x, z, r, depth, { lip = 0.16 * depth } = {}) {
    const far = r * 1.8;
    if (z - far > dugBounds.z0 + dugBounds.d || z + far < dugBounds.z0) return 0;
    if (x - far > dugBounds.x0 + dugBounds.w || x + far < dugBounds.x0) return 0;
    const cxStep = dugBounds.w / DUG_N;
    const czStep = dugBounds.d / DUG_N;
    const i0 = Math.max(0, Math.floor((x - far - dugBounds.x0) / cxStep));
    const i1 = Math.min(DUG_N - 1, Math.ceil((x + far - dugBounds.x0) / cxStep));
    const j0 = Math.max(0, Math.floor((z - far - dugBounds.z0) / czStep));
    const j1 = Math.min(DUG_N - 1, Math.ceil((z + far - dugBounds.z0) / czStep));
    let changed = 0;
    for (let j = j0; j <= j1; j++) {
      const pz = dugBounds.z0 + (j + 0.5) * czStep;
      for (let i = i0; i <= i1; i++) {
        const px = dugBounds.x0 + (i + 0.5) * cxStep;
        const d = Math.hypot(px - x, pz - z);
        const u = d / Math.max(0.5, r);
        if (u > 1.75) continue;
        // Fade crater carving cleanly at the village seam (z = -192)
        const seamFade = 1 - smoothstep(-195, -188, pz);
        let dl = 0;
        if (u < 1.0) dl -= depth * Math.pow(1 - u * u, 1.35);
        dl += lip * Math.exp(-Math.pow((u - 1.12) / 0.22, 2));
        dl *= seamFade;
        const k = (j * DUG_N + i) * 4;
        const nextH = Math.max(-7.5, Math.min(2.2, dugData[k] + dl));
        const bare = Math.max(dugData[k + 1], (1 - smoothstep(0.75, 1.45, u)) * seamFade);
        if (nextH !== dugData[k] || bare !== dugData[k + 1]) {
          dugData[k] = nextH;
          dugData[k + 1] = bare;
          dugHalf[k] = THREE.DataUtils.toHalfFloat(nextH);
          dugHalf[k + 1] = THREE.DataUtils.toHalfFloat(bare);
          changed++;
        }
      }
    }
    if (changed > 0) {
      colDugAny = true;
      dugTex.needsUpdate = true;
    }
    return changed;
  }

  function gash(pts, w, depth) {
    let total = 0;
    for (let i = 0; i < pts.length; i += 2) {
      const [px, pz] = pts[i];
      if (pz < -176) total += dig(px, pz, Math.max(2.2, w * 1.15), depth * 0.78);
    }
    return total;
  }

  function resetDig() {
    if (!colDugAny) return;
    dugData.fill(0);
    dugHalf.fill(0);
    colDugAny = false;
    dugTex.needsUpdate = true;
  }

  // 3. Sculpted Mediterranean Roman Valley Terrain (Single-Layer, ZERO village overlap, Diggable Arena Sand & Hills!)
  const valleyMesh = buildSculptedRomanValley(air, tex, world, dugTex, dugBounds);
  root.add(valleyMesh);

  // 3. Load Film-Grade Flavian Amphitheatre (roman_colosseum.glb) + Imperial Precinct & Groves (roman_env.glb)
  const gltfLoader = new GLTFLoader();
  const rayMeshes = [];
  let loaded = false;
  const stats = { meshes: 0, tris: 0, envMeshes: 0, envTris: 0 };
  const matCache = new Map();

  const applyPbrToScene = (grp, isEnv = false) => {
    grp.traverse((obj) => {
      if (!obj.isMesh) return;
      const nm = (obj.name || '').toLowerCase();
      // Hide duplicate static Sand floor disc inside GLB — valleyMesh itself renders the single-layer diggable scanned arena sand!
      if (!isEnv && (nm.includes('sand floor') || (obj.material?.name || '').toLowerCase() === 'arena')) {
        obj.visible = false;
        return;
      }
      const idx = obj.geometry?.index;
      const tCount = idx ? idx.count / 3 : (obj.geometry?.attributes?.position?.count ?? 0) / 3;
      if (isEnv) {
        stats.envMeshes++;
        stats.envTris += tCount;
      } else {
        stats.meshes++;
        stats.tris += tCount;
      }
      if (Array.isArray(obj.material)) {
        obj.material = obj.material.map((m) => {
          if (!matCache.has(m)) matCache.set(m, makeRomanPbrMaterial(air, m, tex));
          return matCache.get(m);
        });
      } else if (obj.material) {
        if (!matCache.has(obj.material)) matCache.set(obj.material, makeRomanPbrMaterial(air, obj.material, tex));
        obj.material = matCache.get(obj.material);
      }
      obj.frustumCulled = false;
      // Only include major architectural meshes (skip tiny statues/banners) in raycast list to keep aiming blazing fast!
      if (!nm.includes('figure') && !nm.includes('roundel') && !nm.includes('cypress') && !nm.includes('pine') && !nm.includes('gonfalon') && !nm.includes('hanging')) {
        rayMeshes.push(obj);
      }
    });
  };

  const [colRes, envRes] = await Promise.allSettled([
    gltfLoader.loadAsync('./colosseum/roman_colosseum.glb'),
    gltfLoader.loadAsync('./colosseum/roman_env.glb'),
  ]);

  if (colRes.status === 'fulfilled') {
    const glb = colRes.value.scene;
    glb.position.set(COLOSSEUM.x, COLOSSEUM.y - 0.02, COLOSSEUM.z);
    glb.scale.setScalar(COL_SCALE);
    glb.rotation.y = Math.PI;
    applyPbrToScene(glb, false);
    glb.updateMatrixWorld(true);
    root.add(glb);
    loaded = true;
  } else {
    console.warn('Roman Colosseum GLB failed to load:', colRes.reason);
  }

  if (envRes.status === 'fulfilled') {
    const env = envRes.value.scene;
    env.position.set(COLOSSEUM.x, COLOSSEUM.y, COLOSSEUM.z);
    env.rotation.y = Math.PI;
    applyPbrToScene(env, true);
    // Snap every cypress & stone pine tree onto the exact sculpted hillside height romanTerrainY(x, z)!
    env.updateMatrixWorld(true);
    const wp = V();
    env.traverse((obj) => {
      const nm = (obj.name || '').toLowerCase();
      if (nm.includes('cypress') || nm.includes('pine')) {
        obj.getWorldPosition(wp);
        const gy = romanTerrainY(wp.x, wp.z);
        obj.position.y = gy - COLOSSEUM.y - 0.15;
      }
    });
    env.updateMatrixWorld(true);
    root.add(env);
  } else {
    console.warn('Roman Environment GLB failed to load:', envRes.reason);
  }

  // 4. 16 Animated Bronze Fire-Brazier Plumes ringing the 93m x 55m Golden Sand Arena!
  const flameGeo = new THREE.PlaneGeometry(1.35, 2.45, 1, 1);
  flameGeo.translate(0, 1.2, 0);
  const tripodMat = makeRomanPbrMaterial(air, { name: 'Bronze', color: new THREE.Color(0x523b26), roughness: 0.42, metalness: 0.72 }, tex);
  const tripodGeo = new THREE.CylinderGeometry(0.62, 0.34, 1.65, 10);
  tripodGeo.translate(0, 0.82, 0);

  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU + Math.PI / 16;
    const bx = COLOSSEUM.x + Math.cos(a) * (COLOSSEUM.rxIn * 0.90);
    const bz = COLOSSEUM.z + Math.sin(a) * (COLOSSEUM.rzIn * 0.90);

    const bowl = new THREE.Mesh(tripodGeo, tripodMat);
    bowl.position.set(bx, COLOSSEUM.y, bz);
    root.add(bowl);

    const fMat = new THREE.ShaderMaterial({
      uniforms: { uNow: air.uniforms.uNow, uSeed: { value: i / 16 } },
      vertexShader: FLAME_VERT,
      fragmentShader: FLAME_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const p1 = new THREE.Mesh(flameGeo, fMat);
    p1.position.set(bx, COLOSSEUM.y + 1.55, bz);
    p1.rotation.y = a;
    const p2 = new THREE.Mesh(flameGeo, fMat);
    p2.position.set(bx, COLOSSEUM.y + 1.55, bz);
    p2.rotation.y = a + Math.PI * 0.5;
    root.add(p1, p2);
  }

  // 5. Central Arena Boss Summoning Rune Circle at [0, -340]
  const summonMat = new THREE.ShaderMaterial({
    uniforms: { uNow: air.uniforms.uNow, uNear: { value: 0 } },
    vertexShader: FLAME_VERT,
    fragmentShader: SUMMON_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const summonMesh = new THREE.Mesh(new THREE.PlaneGeometry(16.5, 16.5, 1, 1), summonMat);
  summonMesh.rotation.x = -Math.PI / 2;
  summonMesh.position.set(COLOSSEUM.x, COLOSSEUM.y + 0.14, COLOSSEUM.z);
  summonMesh.renderOrder = 4;
  root.add(summonMesh);

  // ---- Analytical Walkable Surface matching Leonxlnx/roma's EXACT 5 Cavea Tier Radii & Heights ----
  // From Leonxlnx/roma cavea.py: A0=41.55, B0=24.6; tiers = (r0, z0, rowW, rowH, rows)
  const CAVEA_TIERS = [
    [1.25, 4.26, 1.03, 0.456, 4],
    [6.95, 6.61, 0.76, 0.477, 8],
    [14.55, 11.50, 0.735, 0.48, 14],
    [27.11, 22.51, 0.727, 0.58, 11],
    [37.55, 29.70, 0.657, 0.595, 11],
  ];
  const inAxialTunnel = (dx, dz, halfW = 6.2) => Math.abs(dx) < halfW || Math.abs(dz) < halfW;

  function exactCaveaSeatLocalY(dx, dz) {
    // Solve local radial offset rOff outside inner ellipse (A0=41.55, B0=24.6) via 4 fast Newton steps
    const lx = Math.abs(dx) / COL_SCALE;
    const lz = Math.abs(dz) / COL_SCALE;
    let r = 10.0;
    for (let it = 0; it < 4; it++) {
      const a = 41.55 + r, b = 24.6 + r;
      const f = (lx * lx) / (a * a) + (lz * lz) / (b * b) - 1.0;
      const df = -2.0 * ((lx * lx) / (a * a * a) + (lz * lz) / (b * b * b));
      r -= f / Math.min(-1e-6, df);
    }
    if (r < 0.0) return 0.0;
    for (let k = 0; k < CAVEA_TIERS.length; k++) {
      const [r0, z0, rw, rh, rows] = CAVEA_TIERS[k];
      const r1 = r0 + rw * rows;
      if (r <= r1 + 1.6 || k === CAVEA_TIERS.length - 1) {
        const frac = clamp((r - r0) / Math.max(0.01, rw), 0, rows);
        return z0 + frac * rh;
      }
    }
    return 36.2;
  }

  function walkY(x, z, curY) {
    const dx = x - COLOSSEUM.x;
    const dz = z - COLOSSEUM.z;
    const uIn = Math.hypot(dx / COLOSSEUM.rxIn, dz / COLOSSEUM.rzIn);
    const uOut = Math.hypot(dx / COLOSSEUM.rxOut, dz / COLOSSEUM.rzOut);
    if (uOut > 1.25) return -1e9;

    const base = COLOSSEUM.y;
    const dOff = dugAt(x, z);
    // Open golden sand battle arena floor (93m x 55m, follows blasted craters!)
    if (uIn <= 1.02) return base + dOff;

    // 4 Grand Cardinal Axial Entry Tunnels (WIDE OPEN from exterior piazza straight into the sand arena!)
    if (uOut <= 1.05 && inAxialTunnel(dx, dz, 5.4)) {
      if (curY === undefined || curY < base + 6.8) return base + dOff;
    }

    // 5-Tier Stepped Marble Cavea Seating Bowl (exact height match to Leonxlnx/roma geometry!)
    if (uIn > 1.02 && uOut <= 0.92) {
      const seatY = base + exactCaveaSeatLocalY(dx, dz) * COL_SCALE;
      if (curY === undefined || curY >= seatY - 1.8) return seatY;
      return base;
    }

    // Upper Colonnade & Attic Crown
    if (uOut > 0.92 && uOut <= 1.04) {
      const atticY = base + COLOSSEUM.height;
      const galleryY = base + 39.0 * COL_SCALE;
      if (curY !== undefined && curY >= atticY - 1.8) return atticY;
      if (curY !== undefined && curY >= galleryY - 1.8) return galleryY;
      return base;
    }

    return -1e9;
  }

  function block(feet) {
    const dx = feet.x - COLOSSEUM.x;
    const dz = feet.z - COLOSSEUM.z;
    const uIn = Math.hypot(dx / COLOSSEUM.rxIn, dz / COLOSSEUM.rzIn);
    const uOut = Math.hypot(dx / COLOSSEUM.rxOut, dz / COLOSSEUM.rzOut);
    if (uOut > 1.12 || uIn < 0.94) return;
    const relY = feet.y - COLOSSEUM.y;

    if (relY < 3.8 * COL_SCALE && !inAxialTunnel(dx, dz, 5.2)) {
      if (uIn > 0.985 && uIn < 1.12) {
        const push = 0.985 / Math.max(uIn, 1e-4);
        feet.x = COLOSSEUM.x + dx * push;
        feet.z = COLOSSEUM.z + dz * push;
        return;
      }
      if (uOut >= 0.90 && uOut < 1.03) {
        const targetU = uOut > 0.965 ? 1.03 : 0.90;
        const scale = targetU / Math.max(uOut, 1e-4);
        feet.x = COLOSSEUM.x + dx * scale;
        feet.z = COLOSSEUM.z + dz * scale;
      }
    }
  }

  // ---- Fast Bounding-Sphere Guarded Raycast for ALL 32 Spells ----
  const raycaster = new THREE.Raycaster();
  const sphereCenter = V(COLOSSEUM.x, COLOSSEUM.y + 24, COLOSSEUM.z);
  const sphereR = 165;
  const _toC = V();

  function ray(origin, dir, maxDist = 180) {
    if (!loaded || !rayMeshes.length) return null;
    _toC.subVectors(sphereCenter, origin);
    const proj = _toC.dot(dir);
    if (proj < -sphereR || proj - sphereR > maxDist) return null;
    const d2 = _toC.lengthSq() - proj * proj;
    if (d2 > sphereR * sphereR) return null;

    raycaster.set(origin, dir);
    raycaster.near = 0.2;
    raycaster.far = maxDist;
    const hits = raycaster.intersectObjects(rayMeshes, false);
    if (!hits.length) return null;
    return hits[0].distance;
  }

  function update(dt, playerFeet) {
    if (!playerFeet) return;
    const d = Math.hypot(playerFeet.x - COLOSSEUM.x, playerFeet.z - COLOSSEUM.z);
    const targetNear = d < 22 ? 1.0 : 0.0;
    summonMat.uniforms.uNear.value += (targetNear - summonMat.uniforms.uNear.value) * Math.min(1, dt * 6);
    summonMesh.position.y = COLOSSEUM.y + dugAt(COLOSSEUM.x, COLOSSEUM.z) + 0.14;
  }

  const api = {
    root,
    info: COLOSSEUM,
    get loaded() { return loaded; },
    get stats() { return { ...stats, loaded }; },
    walkY,
    block,
    ray,
    dugAt,
    dig,
    gash,
    resetDig,
    update,
  };

  world?.setColosseum?.(api);
  return api;
}
