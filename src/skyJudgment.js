// ═══ 天空审判·万符大阵（Celestial Sky Judgment — Exaggerated Sigil & Talisman Array）═══
// 按住左键凌空画符：
//   - 角色剑指凌空挥毫，身前舞动 3D 金青符光笔迹并冲天射出引阵光束，脚下展开 16 米聚灵金阵；
//   - 苍穹层层炸开 9 重超大立体星盘法阵（最宽 92 米、倾角交错反旋、三笔锋流光实时篆刻、成阵瞬间金环震响）；
//   - 24 张巨型凌空浮符（3.4m × 9.2m 竖卷朱砂金纹符箓）双环环绕苍穹，逐笔点亮并随蓄力极速旋聚；
//   - 松手或满蓄后 66 米星核贯通九重巨阵轰下 11 米粗天罚光柱、五重金蓝冲击波与 84 米大地符印！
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

const SIGIL_LAYOUT = Object.freeze({
  coreY: 66.0,
  camera: Object.freeze({
    eyeBack: 58,
    eyeSide: -10,
    eyeY: 16.5,
    targetAhead: 4.0,
    targetY: 38,
  }),
  connector: Object.freeze({
    count: 12,
    opacity: 0.42,
  }),
  layers: Object.freeze([
    { y: 14.0, size: 92.0, sides: 12, tilt:  0.000, yaw:  0.00, speed:  0.11, colour: '#ffcf48', draw: 0.00, brightness: 1.05 },
    { y: 21.0, size: 78.0, sides:  8, tilt:  0.145, yaw:  0.45, speed: -0.16, colour: '#2ea8ff', draw: 0.18, brightness: 0.96 },
    { y: 28.0, size: 68.0, sides:  6, tilt: -0.175, yaw: -0.82, speed:  0.20, colour: '#ff4838', draw: 0.36, brightness: 0.95 },
    { y: 35.0, size: 58.0, sides:  9, tilt:  0.220, yaw:  1.35, speed: -0.24, colour: '#7858ff', draw: 0.54, brightness: 0.94 },
    { y: 41.5, size: 49.0, sides: 12, tilt: -0.125, yaw: -1.60, speed:  0.28, colour: '#ffbe32', draw: 0.72, brightness: 1.00 },
    { y: 48.0, size: 40.0, sides:  5, tilt:  0.255, yaw:  2.10, speed: -0.32, colour: '#2ee2ff', draw: 0.90, brightness: 0.98 },
    { y: 54.0, size: 32.0, sides:  8, tilt: -0.200, yaw: -0.50, speed:  0.36, colour: '#ff7024', draw: 1.08, brightness: 1.00 },
    { y: 59.5, size: 25.0, sides:  6, tilt:  0.155, yaw:  0.90, speed: -0.42, colour: '#ffe27a', draw: 1.26, brightness: 1.04 },
    { y: 65.0, size: 19.0, sides: 12, tilt:  0.000, yaw:  0.00, speed:  0.52, colour: '#66d8ff', draw: 1.44, brightness: 1.08 },
  ]),
  orbits: Object.freeze([
    { radius:  7.8, tube: 0.11, tilt:  0.00, yaw:  0.00, speed:  0.38, colour: 0xffe082, opacity: 0.68 },
    { radius: 10.6, tube: 0.09, tilt:  0.58, yaw:  0.42, speed: -0.48, colour: 0x5cc4ff, opacity: 0.58 },
    { radius: 13.4, tube: 0.08, tilt: -0.74, yaw: -0.68, speed:  0.42, colour: 0xff6b42, opacity: 0.50 },
    { radius: 16.5, tube: 0.07, tilt:  1.05, yaw:  1.15, speed: -0.32, colour: 0xa682ff, opacity: 0.44 },
    { radius: 19.8, tube: 0.06, tilt: -0.36, yaw:  2.10, speed:  0.26, colour: 0xffd25a, opacity: 0.38 },
  ]),
});

const CORE_Y = SIGIL_LAYOUT.coreY;
const LAYER_SPECS = SIGIL_LAYOUT.layers;

const SKY = Object.freeze({
  DRAW: 1.95,
  CHARGE: 2.85,
  BREAK: 3.18,
  FALL: 3.45,
  IMPACT: 3.68,
  BEAM_END: 4.55,
  END: 7.45,
});

const QUAD_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

// Exaggerated Celestial Mandala Sigil Shader: blazing 3-head laser carving + snap lock-in flare!
const ARRAY_FRAG = 'uniform sampler2D tRunes;\n' + SIGIL + /* glsl */ `
  uniform float uNow;
  uniform float uPower;
  uniform float uWrite;
  uniform float uSides;
  uniform float uLayer;
  uniform float uPulse;
  uniform float uSnap;
  uniform vec3 uCool;
  uniform vec3 uWarm;
  varying vec2 vUv;

  void main() {
    vec2 q = (vUv - 0.5) * 2.0;
    float r = length(q);
    if (r > 1.0 || uPower < 0.002) discard;

    float a = atan(q.y, q.x);
    float px = max(fwidth(r) * 1.4, 0.0014);
    float written = clamp(uWrite, 0.0, 1.0);
    float I = sigil(q, uSides, uNow * (0.09 + 0.02 * uLayer) + uLayer * 0.37, written, px);

    // Bold ornate outer celestial rim + twin filigree arcs + sweeping star chevrons
    float outer = sgLine(abs(r - 0.98), 0.014, px);
    float braces = sgLine(abs(r - 0.93), 0.006, px) + sgLine(abs(r - 0.86), 0.004, px);
    float chevrons = pow(max(0.0, sin(a * (12.0 + 2.0 * uLayer) + uNow * (1.2 + 0.16 * uLayer))), 12.0);
    chevrons *= smoothstep(0.85, 0.92, r) * (1.0 - smoothstep(0.975, 1.0, r));
    float spokes = pow(max(0.0, sin(a * (uSides < 4.5 ? 6.0 : 12.0) - uNow * 0.65)), 20.0);
    spokes *= smoothstep(0.18, 0.42, r) * (1.0 - smoothstep(0.74, 0.85, r)) * 0.24;
    float innerArc = pow(max(0.0, sin(a * 4.0 + r * 24.0 - uNow * 2.2)), 10.0);
    innerArc *= smoothstep(0.08, 0.24, r) * (1.0 - smoothstep(0.36, 0.42, r)) * 0.22;
    I += outer * (1.15 + 0.55 * uPulse) + braces * 0.42 + chevrons * 0.52 + spokes + innerArc;

    // 3 blazing calligraphy pen-heads racing around the circle while drawing!
    float drawing = smoothstep(0.0, 0.03, written) * (1.0 - smoothstep(0.92, 1.0, written));
    float head = 0.0;
    for (int k = 0; k < 3; k++) {
      float phase = fract(a / 6.2831853 - written * 1.4 - float(k) * 0.33333 + uLayer * 0.17);
      head += exp(-pow(min(phase, 1.0 - phase) * 16.0, 2.0));
    }
    I += head * drawing * (outer * 3.0 + 0.42);
    // Lock-in snap shockwave across the sigil when completed!
    float snapRing = exp(-pow((r - (0.35 + 0.65 * (1.0 - uSnap))) * 14.0, 2.0)) * uSnap;
    I += snapRing * 1.65;

    vec3 cold = mix(uCool, uWarm, 0.12 + 0.18 * sin(a * 3.0 + uLayer + uNow * 0.6));
    vec3 hot = mix(uWarm, vec3(1.0, 0.97, 0.88), 0.42);
    vec3 col = mix(cold, hot, clamp((1.0 - r) * 0.22 + head * drawing * 0.6 + snapRing * 0.7, 0.0, 1.0));
    float energy = (I + smoothstep(0.86, 1.0, r) * 0.06) * uPower * (1.0 - smoothstep(0.992, 1.0, r));
    float alpha = clamp(energy * 1.05, 0.0, 0.86);
    gl_FragColor = vec4(col * (0.82 + min(I, 1.8) * 0.16 + uSnap * 0.35), alpha);
  }`;

// Giant Floating Glowing 3D Arcane/Daoist Talisman Banner (凌空巨符) Shader!
const TALISMAN_FRAG = 'uniform sampler2D tRunes;\n' + /* glsl */ `
  uniform float uNow;
  uniform float uPower;
  uniform float uWrite;
  uniform float uSeed;
  uniform vec3 uPaper;
  uniform vec3 uInk;
  varying vec2 vUv;

  float glyphAt(float id, vec2 uv) {
    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return 0.0;
    float g = mod(floor(id), 32.0);
    return texture2D(tRunes, (vec2(mod(g, 8.0), 3.0 - floor(g / 8.0)) + uv) / vec2(8.0, 4.0)).r;
  }

  void main() {
    if (uPower <= 0.002 || uWrite <= 0.002) discard;
    // Progressive top-to-bottom brushstroke reveal!
    float topDown = 1.0 - vUv.y;
    float reveal = smoothstep(topDown - 0.08, topDown + 0.02, uWrite * 1.08);
    if (reveal <= 0.002) discard;

    // Sacred rectangular border & double inner calligraphy frame
    float bx = min(vUv.x, 1.0 - vUv.x);
    float by = min(vUv.y, 1.0 - vUv.y);
    float border = smoothstep(0.08, 0.045, min(bx, by)) * step(0.01, min(bx, by));
    float innerFrame = smoothstep(0.018, 0.004, abs(min(bx, by) - 0.11)) * step(0.09, min(bx, by));

    // Top sacred three-dot / tri-crown Daoist header seal
    float crown = exp(-pow(length((vUv - vec2(0.5, 0.87)) * vec2(1.0, 2.4)) * 7.0, 2.0))
                + exp(-pow(length((vUv - vec2(0.32, 0.85)) * vec2(1.0, 2.4)) * 9.0, 2.0))
                + exp(-pow(length((vUv - vec2(0.68, 0.85)) * vec2(1.0, 2.4)) * 9.0, 2.0));

    // Vertical column of 5 blazing calligraphic runes + sweeping thunder zig-zag spine
    float colRune = 0.0;
    if (vUv.x > 0.18 && vUv.x < 0.82 && vUv.y > 0.12 && vUv.y < 0.80) {
      float ry = (vUv.y - 0.12) / 0.68 * 5.0;
      float idx = floor(ry);
      vec2 guv = vec2((vUv.x - 0.18) / 0.64, fract(ry));
      colRune = glyphAt(idx * 5.0 + uSeed * 19.0, guv);
    }
    // Stylized flowing brush spine connecting the vertical runes
    float zig = sin(vUv.y * 26.0 + uSeed * 9.0) * 0.18;
    float spine = exp(-pow((vUv.x - 0.5 - zig) * 20.0, 2.0)) * step(0.14, vUv.y) * step(vUv.y, 0.82);

    float ink = clamp(border * 1.15 + innerFrame * 0.9 + crown * 1.1 + colRune * 1.35 + spine * 0.65, 0.0, 1.5);

    // Blazing calligraphy pen-tip glow right along the reveal frontier!
    float tip = exp(-pow((topDown - uWrite) * 14.0, 2.0)) * (1.0 - smoothstep(0.92, 1.0, uWrite));
    float flameEdge = (1.0 - smoothstep(0.0, 0.14, min(bx, by))) * (0.65 + 0.35 * sin(vUv.y * 18.0 - uNow * 14.0 + uSeed * 7.0));

    vec3 paperCol = uPaper * (0.62 + 0.38 * sin(vUv.y * 9.0 - uNow * 3.5 + uSeed * 5.0));
    vec3 col = mix(paperCol, uInk * 1.65, clamp(ink, 0.0, 1.0));
    col += vec3(1.0, 0.92, 0.65) * (tip * 2.2 + flameEdge * 0.55);

    float alpha = clamp((0.68 + ink * 0.28 + tip * 0.4) * reveal * uPower, 0.0, 0.95);
    gl_FragColor = vec4(col, alpha);
  }`;

const CORE_VERT = /* glsl */ `
  uniform float uNow;
  uniform float uCharge;
  varying vec3 vN;
  varying vec3 vP;
  varying float vWave;
  void main() {
    float n = sin(position.x * 7.0 + uNow * 10.0) *
              sin(position.y * 9.0 - uNow * 8.0) *
              sin(position.z * 8.0 + uNow * 12.0);
    float shell = 1.0 + n * mix(0.03, 0.18, uCharge);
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
  uniform vec3 uCool;
  uniform vec3 uWarm;
  varying vec3 vN;
  varying vec3 vP;
  varying float vWave;
  void main() {
    float facing = abs(dot(normalize(vN), normalize(-vP)));
    float rim = pow(1.0 - facing, 2.0);
    float vein = pow(max(0.0, sin(vWave * 19.0 + uNow * 18.0)), 7.0);
    vec3 col = mix(uWarm, uCool, 0.55) + uCool * rim * 1.6 + uWarm * vein * 1.3;
    col = mix(col, vec3(1.0), uBurst * 0.82);
    float alpha = uPower * (0.24 + rim * 0.68 + vein * 0.18);
    gl_FragColor = vec4(col * alpha * 1.15, min(0.84, alpha));
  }`;

const BEAM_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vP;
  void main() {
    vUv = uv;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vP = mv.xyz;
    gl_Position = projectionMatrix * mv;
  }`;

const BEAM_FRAG = /* glsl */ `
  uniform float uNow;
  uniform float uPower;
  uniform float uFront;
  uniform float uLayer;
  uniform vec3 uCool;
  uniform vec3 uWarm;
  varying vec2 vUv;
  varying vec3 vP;

  float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }
  float noise(float x) {
    float i = floor(x), f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(hash(i), hash(i + 1.0), f);
  }

  void main() {
    float h = vUv.y;
    float around = vUv.x * 6.2831853;
    float ribbons = pow(max(0.0, sin(around * (15.0 + uLayer * 4.0) + uNow * (13.0 + uLayer) + h * 26.0)), 6.0);
    ribbons += pow(max(0.0, sin(around * 7.0 - uNow * 10.0 - h * 38.0 + uLayer)), 9.0) * 0.75;
    float grain = noise(h * 74.0 - uNow * 26.0 + around * 0.55);
    float vertical = smoothstep(uFront - 0.16, uFront, h);
    float foot = smoothstep(0.0, 0.04, h);
    float head = 1.0 - smoothstep(0.95, 1.0, h);
    float bands = pow(max(0.0, sin(h * 90.0 + uNow * 30.0 + uLayer * 2.0)), 9.0);
    vec3 col = mix(uWarm, uCool, 0.42 + 0.3 * grain);
    col = mix(col, uCool * 1.4, ribbons * 0.5);
    float alpha = uPower * vertical * foot * head * (0.24 + ribbons * 0.72 + grain * 0.14 + bands * 0.12);
    gl_FragColor = vec4(col * (1.1 + ribbons * 0.55 + bands * 0.3), min(0.92, alpha));
  }`;

const SHELL_VERT = /* glsl */ `
  varying vec3 vN;
  varying vec3 vP;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vN = normalize(normalMatrix * normal);
    vP = mv.xyz;
    gl_Position = projectionMatrix * mv;
  }`;

const SHELL_FRAG = /* glsl */ `
  uniform float uNow;
  uniform float uPower;
  uniform vec3 uCool;
  uniform vec3 uWarm;
  varying vec3 vN;
  varying vec3 vP;
  void main() {
    float facing = abs(dot(normalize(vN), normalize(-vP)));
    float rim = pow(1.0 - facing, 1.85);
    float bands = 0.5 + 0.5 * sin(vP.y * 21.0 - uNow * 25.0 + sin(vP.x * 8.0 + vP.z * 6.0));
    vec3 col = mix(uWarm, uCool, 0.62) + mix(uCool, vec3(1.0, 0.94, 0.72), 0.35) * (rim * 1.35 + bands * 0.22);
    float alpha = uPower * (0.02 + rim * 0.28 + bands * 0.022);
    gl_FragColor = vec4(col * (0.72 + rim * 1.4), min(0.46, alpha));
  }`;

const MOTE_VERT = /* glsl */ `
  uniform float uNow;
  uniform float uGather;
  uniform float uBurst;
  uniform float uPower;
  uniform float uBeam;
  attribute float aSeed;
  attribute float aAngle;
  attribute float aRadius;
  attribute float aHeight;
  varying float vSeed;
  varying float vFade;
  void main() {
    float g = clamp(uGather, 0.0, 1.0);
    float angle = aAngle + uNow * (0.26 + g * 2.2) * (aSeed > 0.5 ? 1.0 : -1.0);
    float radius = mix(aRadius, 0.65 + 2.8 * aSeed, smoothstep(0.0, 0.92, g));
    float y = mix(aHeight, 52.0 + (aSeed - 0.5) * 6.0, smoothstep(0.0, 0.9, g));
    vec3 p = vec3(cos(angle) * radius, y, sin(angle) * radius);
    p.y += sin(uNow * (2.4 + aSeed * 5.0) + aAngle * 7.0) * (0.15 + 0.85 * g);

    if (uBeam > 0.001) {
      float stream = fract(aSeed * 17.13 + uNow * (0.38 + aSeed * 0.28));
      float fall = mix(64.0, 0.7, stream);
      p = vec3((aSeed - 0.5) * (2.2 + 5.5 * aSeed), fall, (fract(aSeed * 31.7) - 0.5) * 7.0);
      p.xz *= 0.35 + uBeam;
    }
    if (uBurst > 0.001) {
      vec3 d = normalize(vec3(cos(aAngle * 3.0) * (0.4 + aSeed), 0.25 + aSeed * 1.8, sin(aAngle * 5.0) * (0.4 + aSeed)));
      p = d * (2.5 + uBurst * (26.0 + 68.0 * aSeed));
      p.y += uBurst * (4.5 + 18.0 * aSeed) - uBurst * uBurst * 8.0;
    }

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = clamp((115.0 * (0.32 + aSeed)) / max(1.0, -mv.z), 1.5, 13.0);
    vSeed = aSeed;
    vFade = uPower * (1.0 - smoothstep(0.76, 1.0, uBurst));
  }`;

const MOTE_FRAG = /* glsl */ `
  uniform vec3 uCool;
  uniform vec3 uWarm;
  varying float vSeed;
  varying float vFade;
  void main() {
    vec2 q = gl_PointCoord * 2.0 - 1.0;
    float r = length(q);
    if (r > 1.0) discard;
    float core = pow(max(0.0, 1.0 - r), 3.6);
    float cross = pow(max(0.0, 1.0 - abs(q.x) * 9.0 - abs(q.y) * 1.5), 2.0) +
                  pow(max(0.0, 1.0 - abs(q.y) * 9.0 - abs(q.x) * 1.5), 2.0);
    vec3 col = mix(uWarm, uCool, vSeed) + vec3(1.0, 0.96, 0.85) * core * 1.7;
    float alpha = min(1.0, (core + cross * 0.52) * vFade);
    gl_FragColor = vec4(col * (1.15 + core * 2.1), alpha);
  }`;

function additive(colour, opacity = 0) {
  return new THREE.MeshBasicMaterial({
    color: colour,
    transparent: true,
    opacity,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

function radialTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const g = canvas.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.14, 'rgba(255,232,148,.96)');
  grad.addColorStop(0.38, 'rgba(72,175,255,.65)');
  grad.addColorStop(0.70, 'rgba(102,68,220,.22)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSkyJudgment({ scene, world, fx, ruin, isThird }) {
  const root = new THREE.Group();
  root.visible = false;
  scene?.add(root);

  // Separate world-space group anchored to the CASTER for stylish mid-air calligraphy drawing!
  const casterRoot = new THREE.Group();
  casterRoot.visible = false;
  scene?.add(casterRoot);

  const cool = new THREE.Color('#2aa8ff');
  const deep = new THREE.Color('#133088');
  const violet = new THREE.Color('#5a32cc');
  const gold = new THREE.Color('#ffbe32');

  // === 1. NINE COLOSSAL INTERLOCKING SKY SIGIL MANDALAS (Up to 92m wide!) ===
  const layers = LAYER_SPECS.map((spec, index) => {
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uNow: { value: 0 },
        uPower: { value: 0 },
        uWrite: { value: 0 },
        uSides: { value: spec.sides },
        uLayer: { value: index },
        uPulse: { value: 0 },
        uSnap: { value: 0 },
        uCool: { value: new THREE.Color(spec.colour) },
        uWarm: { value: gold.clone() },
        tRunes: { value: world.atlas ?? null },
      },
      vertexShader: QUAD_VERT,
      fragmentShader: ARRAY_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(spec.size, spec.size), mat);
    mesh.position.y = spec.y;
    mesh.rotation.order = 'YXZ';
    mesh.rotation.x = -Math.PI / 2 + spec.tilt;
    mesh.rotation.y = spec.yaw;
    mesh.renderOrder = 8 + index;
    mesh.frustumCulled = false;
    root.add(mesh);
    return { ...spec, index, mesh, mat, spin: index * 0.43, snapT: 0, lockedIn: false };
  });

  // === 2. 24 GIANT FLOATING 3D CALLIGRAPHY TALISMAN BANNERS (凌空巨符) ===
  const talismanGeo = new THREE.PlaneGeometry(3.4, 9.2);
  const talismanPalettes = [
    { paper: new THREE.Color('#3b1c04'), ink: new THREE.Color('#ffd84d') }, // Imperial Gold
    { paper: new THREE.Color('#380a08'), ink: new THREE.Color('#ff482e') }, // Vermilion Crimson
    { paper: new THREE.Color('#071f3b'), ink: new THREE.Color('#54d8ff') }, // Celestial Azure
  ];
  const talismans = [];
  for (let i = 0; i < 24; i++) {
    const outerRing = i >= 12;
    const idxInRing = i % 12;
    const pal = talismanPalettes[i % 3];
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uNow: { value: 0 },
        uPower: { value: 0 },
        uWrite: { value: 0 },
        uSeed: { value: (i + 1) * 0.37 },
        uPaper: { value: pal.paper },
        uInk: { value: pal.ink },
        tRunes: { value: world.atlas ?? null },
      },
      vertexShader: QUAD_VERT,
      fragmentShader: TALISMAN_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(talismanGeo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 18;
    mesh.visible = false;
    root.add(mesh);
    talismans.push({
      mesh,
      mat,
      outerRing,
      baseAngle: (idxInRing / 12) * TAU + (outerRing ? Math.PI / 12 : 0),
      baseRadius: outerRing ? 45.0 : 27.5,
      baseY: outerRing ? 22.0 + (idxInRing % 3) * 5.2 : 30.0 + (idxInRing % 3) * 5.8,
      drawAt: 0.08 + (i / 24) * 1.45,
      spinDir: outerRing ? -1 : 1,
    });
  }

  // === 3. STYLISH MID-AIR CALLIGRAPHY BRUSH RIBBON + GROUND MANDALA + SKY BEAMS AT CASTER ===
  // Caster Ground Summoning Mandala (16m golden-azure circle blazing right under your feet!)
  const casterSealMat = new THREE.ShaderMaterial({
    uniforms: {
      uNow: { value: 0 },
      uPower: { value: 0 },
      uWrite: { value: 0 },
      uSides: { value: 8 },
      uLayer: { value: 0 },
      uPulse: { value: 1 },
      uSnap: { value: 0 },
      uCool: { value: gold.clone() },
      uWarm: { value: cool.clone() },
      tRunes: { value: world.atlas ?? null },
    },
    vertexShader: QUAD_VERT,
    fragmentShader: ARRAY_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const casterSeal = new THREE.Mesh(new THREE.PlaneGeometry(18, 18), casterSealMat);
  casterSeal.rotation.x = -Math.PI / 2;
  casterSeal.position.y = 0.14;
  casterSeal.frustumCulled = false;
  casterSeal.renderOrder = 10;
  casterRoot.add(casterSeal);

  // Swirling 3D Glowing Calligraphy Brush Trail (凌空画符金光笔迹) in front of caster!
  const BRUSH_SEGS = 56;
  const brushPos = new Float32Array((BRUSH_SEGS + 1) * 2 * 3);
  const brushUv = new Float32Array((BRUSH_SEGS + 1) * 2 * 2);
  const brushIdx = [];
  for (let i = 0; i <= BRUSH_SEGS; i++) {
    const u = i / BRUSH_SEGS;
    brushUv[i * 4] = u; brushUv[i * 4 + 1] = 0;
    brushUv[i * 4 + 2] = u; brushUv[i * 4 + 3] = 1;
    if (i < BRUSH_SEGS) {
      const k = i * 2;
      brushIdx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }
  const brushGeo = new THREE.BufferGeometry();
  brushGeo.setAttribute('position', new THREE.BufferAttribute(brushPos, 3));
  brushGeo.setAttribute('uv', new THREE.BufferAttribute(brushUv, 2));
  brushGeo.setIndex(brushIdx);
  const brushMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uAlpha: { value: 0 }, uNow: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv; uniform float uAlpha; uniform float uNow;
      void main() {
        if (uAlpha <= 0.002) discard;
        float core = sin(vUv.y * 3.14159265);
        float head = pow(vUv.x, 1.6);
        float spark = 0.78 + 0.22 * sin(vUv.x * 36.0 - uNow * 24.0);
        vec3 col = mix(vec3(0.22, 0.74, 1.0), vec3(1.0, 0.85, 0.35), head);
        col += vec3(1.0, 0.98, 0.9) * pow(head, 4.0) * 1.4;
        gl_FragColor = vec4(col * 1.65 * spark, clamp(core * head * uAlpha, 0.0, 1.0));
      }`,
  });
  const brushRibbon = new THREE.Mesh(brushGeo, brushMat);
  brushRibbon.frustumCulled = false;
  brushRibbon.renderOrder = 22;
  casterRoot.add(brushRibbon);

  const brushTipSprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: radialTexture(),
    color: 0xffe48c,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  }));
  brushTipSprite.scale.setScalar(1.35);
  brushTipSprite.renderOrder = 23;
  casterRoot.add(brushTipSprite);

  // 4 Mini Floating Talisman Cards Orbiting Right Around the Caster while Drawing!
  const miniTalismanGeo = new THREE.PlaneGeometry(0.52, 1.35);
  const miniTalismans = [];
  for (let i = 0; i < 6; i++) {
    const pal = talismanPalettes[i % 3];
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uNow: { value: 0 },
        uPower: { value: 0 },
        uWrite: { value: 1 },
        uSeed: { value: 0.91 + i * 0.53 },
        uPaper: { value: pal.paper },
        uInk: { value: pal.ink },
        tRunes: { value: world.atlas ?? null },
      },
      vertexShader: QUAD_VERT,
      fragmentShader: TALISMAN_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      side: THREE.DoubleSide,
    });
    const m = new THREE.Mesh(miniTalismanGeo, mat);
    m.frustumCulled = false;
    m.renderOrder = 21;
    casterRoot.add(m);
    miniTalismans.push({ mesh: m, mat, offset: (i / 6) * TAU });
  }

  // Ascending Golden-Cyan Ignition Beam Shooting from Caster Hand up to Sky Array!
  const skyShootGeo = new THREE.BufferGeometry();
  skyShootGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(2 * 3), 3));
  const skyShootMat = new THREE.LineBasicMaterial({
    color: 0xffe07d,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const skyShootLine = new THREE.Line(skyShootGeo, skyShootMat);
  skyShootLine.frustumCulled = false;
  skyShootLine.renderOrder = 24;
  scene?.add(skyShootLine);

  // === 4. CONNECTORS, CELESTIAL CORE, ASTROLABE RINGS & MOTES ===
  const lineCount = SIGIL_LAYOUT.connector.count;
  const lineSegments = layers.length - 1;
  const linePos = new Float32Array(lineCount * lineSegments * 2 * 3);
  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute('position', new THREE.BufferAttribute(linePos, 3));
  const lineMat = new THREE.LineBasicMaterial({
    color: 0xffd268,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const connectors = new THREE.LineSegments(lineGeo, lineMat);
  connectors.frustumCulled = false;
  connectors.renderOrder = 16;
  root.add(connectors);

  const coreMat = new THREE.ShaderMaterial({
    uniforms: {
      uNow: { value: 0 },
      uPower: { value: 0 },
      uCharge: { value: 0 },
      uBurst: { value: 0 },
      uCool: { value: cool.clone() },
      uWarm: { value: gold.clone() },
    },
    vertexShader: CORE_VERT,
    fragmentShader: CORE_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), coreMat);
  core.position.y = CORE_Y;
  core.renderOrder = 20;
  core.frustumCulled = false;
  root.add(core);

  const shellMat = new THREE.ShaderMaterial({
    uniforms: {
      uNow: { value: 0 },
      uPower: { value: 0 },
      uCool: { value: cool.clone() },
      uWarm: { value: gold.clone() },
    },
    vertexShader: SHELL_VERT,
    fragmentShader: SHELL_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const pressureShell = new THREE.Mesh(new THREE.SphereGeometry(1, 56, 32), shellMat);
  pressureShell.position.y = CORE_Y;
  pressureShell.renderOrder = 19;
  pressureShell.frustumCulled = false;
  root.add(pressureShell);

  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: radialTexture(),
    color: 0xffe6a8,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  }));
  glow.position.y = CORE_Y;
  glow.renderOrder = 21;
  root.add(glow);

  const coreRings = SIGIL_LAYOUT.orbits.map((spec) => {
    const mesh = new THREE.Mesh(
      new THREE.TorusGeometry(spec.radius, spec.tube, 8, 160),
      additive(spec.colour, 0),
    );
    mesh.position.y = CORE_Y;
    mesh.rotation.set(Math.PI / 2 + spec.tilt, spec.yaw, 0);
    mesh.renderOrder = 18;
    mesh.frustumCulled = false;
    root.add(mesh);
    return { mesh, spec };
  });

  const moteCount = 420;
  const motePos = new Float32Array(moteCount * 3);
  const moteSeed = new Float32Array(moteCount);
  const moteAngle = new Float32Array(moteCount);
  const moteRadius = new Float32Array(moteCount);
  const moteHeight = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i++) {
    moteSeed[i] = Math.random();
    moteAngle[i] = Math.random() * TAU;
    moteRadius[i] = 18 + 56 * Math.pow(Math.random(), 0.7);
    moteHeight[i] = 8 + 68 * Math.random();
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  moteGeo.setAttribute('aSeed', new THREE.BufferAttribute(moteSeed, 1));
  moteGeo.setAttribute('aAngle', new THREE.BufferAttribute(moteAngle, 1));
  moteGeo.setAttribute('aRadius', new THREE.BufferAttribute(moteRadius, 1));
  moteGeo.setAttribute('aHeight', new THREE.BufferAttribute(moteHeight, 1));
  const moteMat = new THREE.ShaderMaterial({
    uniforms: {
      uNow: { value: 0 },
      uGather: { value: 0 },
      uBurst: { value: 0 },
      uPower: { value: 0 },
      uBeam: { value: 0 },
      uCool: { value: cool.clone() },
      uWarm: { value: gold.clone() },
    },
    vertexShader: MOTE_VERT,
    fragmentShader: MOTE_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  motes.frustumCulled = false;
  motes.renderOrder = 17;
  root.add(motes);

  // === 5. COLOSSAL 11m CELESTIAL JUDGMENT PILLAR & IMPACT SCAR ===
  const beamGroup = new THREE.Group();
  beamGroup.visible = false;
  root.add(beamGroup);
  const beamMats = [];
  const beamMeshes = [];
  const beamSpecs = [
    { radius: 7.4, layer: 0, colour: violet },
    { radius: 5.2, layer: 1, colour: cool },
    { radius: 3.1, layer: 2, colour: gold },
  ];
  for (const spec of beamSpecs) {
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uNow: { value: 0 },
        uPower: { value: 0 },
        uFront: { value: 0 },
        uLayer: { value: spec.layer },
        uCool: { value: spec.colour.clone() },
        uWarm: { value: deep.clone() },
      },
      vertexShader: BEAM_VERT,
      fragmentShader: BEAM_FRAG,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.NormalBlending,
    });
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(spec.radius, spec.radius * 0.85, 1, 64, 26, true), mat);
    mesh.position.y = CORE_Y * 0.5;
    mesh.frustumCulled = false;
    mesh.renderOrder = 24 + spec.layer;
    beamGroup.add(mesh);
    beamMeshes.push(mesh);
    beamMats.push(mat);
  }
  const beamCore = new THREE.Mesh(
    new THREE.CylinderGeometry(1.15, 1.55, 1, 36, 18, true),
    additive(0xfff0b8, 0),
  );
  beamCore.position.y = CORE_Y * 0.5;
  beamCore.frustumCulled = false;
  beamCore.renderOrder = 28;
  beamGroup.add(beamCore);

  const beamBands = [];
  for (let i = 0; i < 10; i++) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(3.8 + (i % 3) * 1.45, 0.08 + (i % 2) * 0.04, 8, 128),
      additive(i % 2 ? 0xffcf54 : 0x76d8ff, 0),
    );
    ring.rotation.x = Math.PI / 2;
    ring.frustumCulled = false;
    ring.renderOrder = 29;
    beamGroup.add(ring);
    beamBands.push({ mesh: ring, offset: i / 10, speed: 0.22 + i * 0.02 });
  }

  const impactMat = new THREE.ShaderMaterial({
    uniforms: {
      uNow: { value: 0 },
      uPower: { value: 0 },
      uWrite: { value: 1 },
      uSides: { value: 12 },
      uLayer: { value: 5 },
      uPulse: { value: 1 },
      uSnap: { value: 0 },
      uCool: { value: gold.clone() },
      uWarm: { value: cool.clone() },
      tRunes: { value: world.atlas ?? null },
    },
    vertexShader: QUAD_VERT,
    fragmentShader: ARRAY_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const impactDisc = new THREE.Mesh(new THREE.PlaneGeometry(84, 84), impactMat);
  impactDisc.rotation.x = -Math.PI / 2;
  impactDisc.position.y = 0.12;
  impactDisc.renderOrder = 12;
  impactDisc.frustumCulled = false;
  impactDisc.visible = false;
  root.add(impactDisc);

  const shockWaves = [];
  const waveGeo = new THREE.RingGeometry(0.91, 1, 192);
  for (let i = 0; i < 6; i++) {
    const mat = additive(i % 2 ? 0xffcf54 : 0x86e0ff, 0);
    const mesh = new THREE.Mesh(waveGeo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = 0.2 + i * 0.04;
    mesh.renderOrder = 13 + i;
    mesh.frustumCulled = false;
    mesh.visible = false;
    root.add(mesh);
    shockWaves.push({ mesh, mat, delay: i * 0.10, span: 2.0 + i * 0.26 });
  }

  const burstShell = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 36), shellMat.clone());
  burstShell.material.uniforms.uNow.value = 0;
  burstShell.material.uniforms.uPower.value = 0;
  burstShell.position.y = 0.7;
  burstShell.renderOrder = 22;
  burstShell.frustumCulled = false;
  burstShell.visible = false;
  root.add(burstShell);

  const crackPos = [];
  for (let i = 0; i < 144; i++) {
    const a = Math.random() * TAU;
    const near = 1.5 + Math.random() * 4.5;
    const far = 12 + Math.random() * 48;
    const bend = (Math.random() - 0.5) * 0.18;
    crackPos.push(
      Math.cos(a) * near, 0.16, Math.sin(a) * near,
      Math.cos(a + bend) * far, 0.14, Math.sin(a + bend) * far,
    );
  }
  const crackGeo = new THREE.BufferGeometry();
  crackGeo.setAttribute('position', new THREE.Float32BufferAttribute(crackPos, 3));
  const crackMat = new THREE.LineBasicMaterial({
    color: 0xffe28a,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const cracks = new THREE.LineSegments(crackGeo, crackMat);
  cracks.frustumCulled = false;
  cracks.renderOrder = 30;
  cracks.visible = false;
  root.add(cracks);

  // === 6. STATE & UPDATE LOOP ===
  const state = {
    active: false,
    armed: false,
    releaseQueued: false,
    completed: false,
    locked: false,
    t: 0,
    phase: 'idle',
    draw: 0,
    charge: 0,
    drawCount: 0,
    struck: false,
    impactStage: 0,
    shake: 0,
    white: 0,
    heat: 0,
    dark: 0,
    firstPerson: true,
    target: V(),
    casterPos: V(),
    ground: 0,
    audioTick: 0,
    shootFlash: 0,
    shootLayerY: 14,
  };
  const view = { eye: V(), target: V(), k: 0 };
  const post = { on: false, centre: V(), radius: 1, time: 0, warp: 0, glow: 0, power: 0 };
  const baseForward = V(0, 0, -1);
  const baseSide = V(1, 0, 0);
  const drawEyeStart = V(), drawTgtStart = V(), wideEyeEnd = V(), wideTgtEnd = V();
  const brushHistory = [];
  let say = () => {};
  let lastPhase = 'idle';
  let lastLayer = -1;

  function volumeVariant(index) {
    return [
      [1.0, 0.86, 0.36],
      [0.42, 0.84, 1.0],
      [1.0, 0.42, 0.28],
    ][index % 3];
  }

  function updateConnectors(now, power) {
    const array = lineGeo.attributes.position.array;
    let at = 0;
    for (let strand = 0; strand < lineCount; strand++) {
      const a = (strand / lineCount) * TAU + now * 0.08;
      for (let s = 0; s < lineSegments; s++) {
        const from = layers[s];
        const to = layers[s + 1];
        const r0 = from.size * 0.47;
        const r1 = to.size * 0.47;
        array[at++] = Math.cos(a) * r0;
        array[at++] = from.y;
        array[at++] = Math.sin(a) * r0;
        array[at++] = Math.cos(a + 0.08) * r1;
        array[at++] = to.y;
        array[at++] = Math.sin(a + 0.08) * r1;
      }
    }
    lineGeo.attributes.position.needsUpdate = true;
    lineMat.opacity = power;
  }

  function updateCalligraphyBrush(now, power) {
    // Sweeping figure-8 + soaring sacred circle calligraphy curve right in front of the caster!
    const omega = now * 5.8;
    const rad = 1.65 + 0.45 * Math.sin(now * 2.4);
    const px = baseForward.x * (1.85 + 0.35 * Math.cos(omega * 0.5)) + baseSide.x * (Math.sin(omega) * rad);
    const py = 1.95 + Math.sin(omega * 2.0) * 0.72 + Math.cos(omega) * 0.38;
    const pz = baseForward.z * (1.85 + 0.35 * Math.cos(omega * 0.5)) + baseSide.z * (Math.sin(omega) * rad);

    brushHistory.push(V(px, py, pz));
    while (brushHistory.length > BRUSH_SEGS + 1) brushHistory.shift();

    const pos = brushGeo.attributes.position.array;
    const n = brushHistory.length;
    for (let i = 0; i <= BRUSH_SEGS; i++) {
      const pt = brushHistory[Math.min(n - 1, Math.floor((i / BRUSH_SEGS) * n))] ?? V(px, py, pz);
      const u = i / BRUSH_SEGS;
      const w = 0.04 + 0.14 * u;
      pos[i * 6]     = pt.x;
      pos[i * 6 + 1] = pt.y - w;
      pos[i * 6 + 2] = pt.z;
      pos[i * 6 + 3] = pt.x;
      pos[i * 6 + 4] = pt.y + w;
      pos[i * 6 + 5] = pt.z;
    }
    brushGeo.attributes.position.needsUpdate = true;
    brushMat.uniforms.uNow.value = now;
    brushMat.uniforms.uAlpha.value = power;
    brushTipSprite.position.set(px, py, pz);
    brushTipSprite.material.opacity = power * 0.95;

    // Emit crisp golden calligraphy sparks right off the moving brush tip!
    if (power > 0.15 && Math.random() < 0.85) {
      fx?.spawn?.({
        kind: 3,
        x: state.casterPos.x + px,
        y: state.casterPos.y + py,
        z: state.casterPos.z + pz,
        vx: (Math.random() - 0.5) * 2.2,
        vy: 1.8 + Math.random() * 3.5,
        vz: (Math.random() - 0.5) * 2.2,
        life: 0.45 + Math.random() * 0.4,
        size: [0.11, 0.025],
        colour: Math.random() < 0.6 ? [1.0, 0.86, 0.36] : [0.42, 0.88, 1.0],
        alpha: 0.9,
      });
    }
    return V(state.casterPos.x + px, state.casterPos.y + py, state.casterPos.z + pz);
  }

  function emitDrawMotes(now) {
    if (Math.random() > 0.88) return;
    const a = Math.random() * TAU;
    const layer = layers[Math.floor(Math.random() * layers.length)];
    const y = layer.y + (Math.random() - 0.5) * 1.5;
    const radius = layer.size * (0.42 + Math.random() * 0.08);
    fx?.spawn?.({
      kind: 3,
      x: state.target.x + Math.cos(a) * radius,
      y: state.ground + y,
      z: state.target.z + Math.sin(a) * radius,
      vx: -Math.sin(a) * (2.2 + Math.random() * 2.8),
      vy: 2.2 + Math.random() * 4.2,
      vz: Math.cos(a) * (2.2 + Math.random() * 2.8),
      life: 0.85 + Math.random() * 0.85,
      size: [0.16 + Math.random() * 0.14, 0.04],
      colour: volumeVariant(Math.floor(now * 3)),
      alpha: 0.88,
      drag: 0.32,
    });
  }

  function emitGatherMotes(charge) {
    const count = Math.max(1, Math.floor((8 + charge * 36) * 0.02));
    for (let i = 0; i < count; i++) {
      const a = Math.random() * TAU;
      const y = 12 + Math.random() * 62;
      const radius = 26 + Math.random() * 44;
      const x = state.target.x + Math.cos(a) * radius;
      const z = state.target.z + Math.sin(a) * radius;
      fx?.spawn?.({
        kind: 7,
        x, y: state.ground + y, z,
        vx: (state.target.x - x) * (0.95 + charge),
        vy: (state.ground + CORE_Y - y) * (0.85 + charge * 0.8),
        vz: (state.target.z - z) * (0.95 + charge),
        life: 0.38 + Math.random() * 0.55,
        size: [0.22 + Math.random() * 0.14, 0.045],
        colour: volumeVariant(i),
        alpha: 0.88,
        drag: 0.12,
      });
    }
  }

  function emitImpact() {
    const x = state.target.x;
    const z = state.target.z;
    const y = state.ground;

    for (let i = 0; i < 280; i++) {
      const a = Math.random() * TAU;
      const sp = 20 + Math.random() * 72;
      fx?.spawn?.({
        kind: 5,
        x: x + Math.cos(a) * Math.random() * 9,
        y: y + 0.8 + Math.random() * 12,
        z: z + Math.sin(a) * Math.random() * 9,
        vx: Math.cos(a) * sp,
        vy: 6 + Math.random() * 32,
        vz: Math.sin(a) * sp,
        life: 0.7 + Math.random() * 1.1,
        size: [0.045 + Math.random() * 0.06, 0.01],
        colour: i % 3 === 0 ? [1.0, 0.86, 0.35] : [0.42, 0.82, 2.6],
        alpha: 0.95,
        grav: -4,
        drag: 0.5,
      });
    }
    for (let i = 0; i < 180; i++) {
      const a = Math.random() * TAU;
      const sp = 3 + Math.random() * 24;
      fx?.spawn?.({
        kind: 2,
        x: x + Math.cos(a) * (2 + Math.random() * 12),
        y: y + 0.5 + Math.random() * 3.5,
        z: z + Math.sin(a) * (2 + Math.random() * 12),
        vx: Math.cos(a) * sp,
        vy: 3.5 + Math.random() * 16,
        vz: Math.sin(a) * sp,
        life: 2.4 + Math.random() * 2.6,
        size: [1.4 + Math.random() * 3.8, 4.2 + Math.random() * 7.5],
        colour: [0.45, 0.62, 0.98],
        alpha: 0.24,
        drag: 0.75,
      });
    }
    for (let i = 0; i < 110; i++) {
      const a = Math.random() * TAU;
      const sp = 5 + Math.random() * 22;
      fx?.spawn?.({
        kind: 7,
        x: x + Math.cos(a) * (1.8 + Math.random() * 9),
        y: y + 0.8 + Math.random() * 16,
        z: z + Math.sin(a) * (1.8 + Math.random() * 9),
        vx: Math.cos(a) * sp,
        vy: 5 + Math.random() * 20,
        vz: Math.sin(a) * sp,
        life: 1.2 + Math.random() * 1.8,
        size: [0.26 + Math.random() * 0.2, 0.045],
        colour: volumeVariant(i),
        alpha: 0.92,
        drag: 0.55,
      });
    }
  }

  function emitGroundDamage(stage) {
    const x = state.target.x;
    const z = state.target.z;
    if (stage === 0) {
      try { world.dig?.(x, z, 24.5, 8.8); } catch {}
      try { ruin?.blast?.(V(x, state.ground + 1, z), 30.0, 10.5); } catch {}
      return;
    }
    if (stage >= 1 && stage <= 8) {
      const a = ((stage - 1) / 8) * TAU;
      const px = x + Math.cos(a) * 17.5;
      const pz = z + Math.sin(a) * 17.5;
      try { world.dig?.(px, pz, 9.5, 5.8); } catch {}
      try { ruin?.blast?.(V(px, state.ground + 0.8, pz), 12.0, 5.2); } catch {}
      return;
    }
    if (stage >= 9 && stage <= 16) {
      const a = ((stage - 9) / 8) * TAU + 0.3927;
      const px = x + Math.cos(a) * 29.0;
      const pz = z + Math.sin(a) * 29.0;
      try { world.dig?.(px, pz, 6.0, 3.6); } catch {}
      try { ruin?.blast?.(V(px, state.ground + 0.6, pz), 7.6, 3.4); } catch {}
      return;
    }
    if (stage === 17) {
      try { ruin?.heave?.(x, z, 52, { sods: 200, clods: 500, power: 4.0, up: 3.6 }); } catch {}
    }
  }

  function enter(phase) {
    lastPhase = phase;
    if (phase === 'draw') {
      say('sigilSkyStart', { x: state.target.x, y: state.ground + 44, z: state.target.z });
    } else if (phase === 'charge') {
      say('sigilExpand', { x: state.target.x, y: state.ground + 56, z: state.target.z });
    } else if (phase === 'break') {
      say('sigilPreRelease', { x: state.target.x, y: state.ground + 14, z: state.target.z });
    } else if (phase === 'fall') {
      state.locked = true;
      say('sigilBeamStart', { x: state.target.x, y: state.ground + 8, z: state.target.z });
    } else if (phase === 'impact') {
      say('sigilImpact', { x: state.target.x, y: state.ground + 2, z: state.target.z });
      emitImpact();
      state.struck = true;
      state.impactStage = 0;
      state.shake = 3.6;
      state.white = 0.62;
    } else if (phase === 'after') {
      say('sigilAfter', { x: state.target.x, y: state.ground + 3, z: state.target.z });
    }
  }

  function phaseAt(t) {
    if (t < SKY.CHARGE) return 'draw';
    if (t < SKY.BREAK) return 'charge';
    if (t < SKY.FALL) return 'break';
    if (t < SKY.IMPACT) return 'fall';
    if (t < SKY.BEAM_END) return 'impact';
    return 'after';
  }

  function clearVisual() {
    root.visible = false;
    casterRoot.visible = false;
    skyShootLine.visible = false;
    for (const layer of layers) {
      layer.mat.uniforms.uPower.value = 0;
      layer.mat.uniforms.uWrite.value = 0;
      layer.mat.uniforms.uSnap.value = 0;
      layer.snapT = 0;
      layer.lockedIn = false;
    }
    for (const tal of talismans) {
      tal.mesh.visible = false;
      tal.mat.uniforms.uPower.value = 0;
    }
    connectors.visible = false;
    core.visible = false;
    pressureShell.visible = false;
    glow.visible = false;
    motes.visible = false;
    beamGroup.visible = false;
    impactDisc.visible = false;
    burstShell.visible = false;
    cracks.visible = false;
    for (const { mesh } of coreRings) mesh.visible = false;
    for (const wave of shockWaves) {
      wave.mesh.visible = false;
      wave.mat.opacity = 0;
    }
    brushHistory.length = 0;
  }

  function finish(silent = false) {
    if (!state.active) return;
    if (!silent) say('sigilCancel', { x: state.target.x, y: state.ground + 5, z: state.target.z });
    if (!silent) say('sigilEnd');
    state.active = false;
    state.armed = false;
    state.releaseQueued = false;
    state.locked = false;
    state.completed = true;
    state.phase = 'idle';
    state.draw = 0;
    state.charge = 0;
    state.drawCount = 0;
    state.struck = false;
    state.impactStage = 0;
    state.shake = 0;
    state.white = 0;
    state.heat = 0;
    state.dark = 0;
    view.k = 0;
    post.on = false;
    post.power = 0;
    clearVisual();
  }

  return {
    get active() { return state.active; },
    get armed() { return state.armed; },
    get releaseQueued() { return state.releaseQueued; },
    get blocking() { return state.active && (state.armed || state.releaseQueued); },
    get locked() { return state.locked; },
    get phase() { return state.phase; },
    get progress() { return clamp01(state.t / SKY.END); },
    get draw() { return state.draw; },
    get charge() { return state.charge; },
    get drawCount() { return state.drawCount; },
    get canRelease() { return state.active && !state.armed && state.drawCount >= 4; },
    get canAutoRelease() { return state.active && !state.armed && state.t >= SKY.CHARGE - 0.01; },
    get shake() { return state.shake; },
    get white() { return state.white; },
    get heat() { return state.heat; },
    get dark() { return state.dark; },
    get fov() { return state.phase === 'impact' ? 10 * Math.exp(-Math.max(0, state.t - SKY.IMPACT) * 2.1) : view.k * 6.5; },
    get view() { return view; },
    get post() { return post; },
    get gesture() {
      if (!state.active) return 'sigilIdle';
      if (state.phase === 'draw' || state.phase === 'charge') return 'sigilDraw';
      return 'sigilRelease';
    },
    get debug() {
      return {
        active: state.active,
        armed: state.armed,
        releaseQueued: state.releaseQueued,
        completed: state.completed,
        phase: state.phase,
        t: +state.t.toFixed(2),
        draw: +state.draw.toFixed(2),
        charge: +state.charge.toFixed(2),
        drawCount: state.drawCount,
        talismanCount: talismans.length,
        canRelease: this.canRelease,
        struck: state.struck,
        locked: state.locked,
        viewK: +view.k.toFixed(3),
        layout: {
          coreY: CORE_Y,
          layers: layers.map((layer) => ({
            x: layer.mesh.position.x,
            y: layer.y,
            z: layer.mesh.position.z,
            size: layer.size,
            tilt: layer.tilt,
            speed: layer.speed,
            brightness: layer.brightness,
          })),
          orbits: SIGIL_LAYOUT.orbits.map((orbit) => ({ tilt: orbit.tilt, speed: orbit.speed })),
        },
      };
    },
    set say(fn) { say = typeof fn === 'function' ? fn : () => {}; },
    begin(place, camera, casterFeet = null) {
      finish(true);
      const ground = Math.max(world.ground(place.x, place.z), world.water);
      state.active = true;
      state.armed = false;
      state.releaseQueued = false;
      state.completed = false;
      state.locked = false;
      state.t = 0;
      state.phase = 'draw';
      state.draw = 0;
      state.charge = 0;
      state.drawCount = 0;
      state.struck = false;
      state.impactStage = 0;
      state.shake = 0;
      state.white = 0;
      state.heat = 0;
      state.dark = 0;
      state.audioTick = 0;
      state.shootFlash = 0;
      state.target.set(place.x, ground, place.z);
      state.ground = ground;
      if (casterFeet) {
        state.casterPos.copy(casterFeet);
      } else if (camera) {
        state.casterPos.set(camera.position.x, Math.max(world.ground(camera.position.x, camera.position.z), world.water), camera.position.z);
      } else {
        state.casterPos.copy(state.target);
      }
      state.firstPerson = !(isThird?.() ?? false);
      lastLayer = -1;
      lastPhase = 'idle';
      brushHistory.length = 0;

      if (camera) {
        camera.getWorldDirection(baseForward);
        baseForward.y = 0;
        if (baseForward.lengthSq() < 1e-5) baseForward.set(0, 0, -1);
        else baseForward.normalize();
        baseSide.set(-baseForward.z, 0, baseForward.x);

        // Heroic stylish close-up shot framing the CASTER sweeping golden calligraphy brush + orbiting talismans with sky sigils rising behind!
        drawEyeStart.copy(state.casterPos)
          .addScaledVector(baseForward, -5.8)
          .addScaledVector(baseSide, -2.2);
        drawEyeStart.y = Math.max(world.ground(drawEyeStart.x, drawEyeStart.z) + 1.5, state.casterPos.y + 2.0);
        drawTgtStart.copy(state.casterPos).addScaledVector(baseForward, 7.5);
        drawTgtStart.y = state.casterPos.y + 4.6;

        // Grand celestial wide shot framing all 92m sky sigils + 24 floating talismans + judgment pillar!
        wideEyeEnd.copy(state.target)
          .addScaledVector(baseForward, -SIGIL_LAYOUT.camera.eyeBack)
          .addScaledVector(baseSide, SIGIL_LAYOUT.camera.eyeSide);
        wideEyeEnd.y = ground + SIGIL_LAYOUT.camera.eyeY;
        wideTgtEnd.copy(state.target).addScaledVector(baseForward, SIGIL_LAYOUT.camera.targetAhead);
        wideTgtEnd.y = ground + SIGIL_LAYOUT.camera.targetY;

        view.eye.copy(drawEyeStart);
        view.target.copy(drawTgtStart);
      }
      view.k = 0;
      post.on = true;
      root.position.set(state.target.x, ground, state.target.z);
      root.visible = true;
      casterRoot.position.copy(state.casterPos);
      casterRoot.visible = true;
      connectors.visible = true;
      core.visible = true;
      pressureShell.visible = true;
      glow.visible = true;
      motes.visible = true;
      for (const layer of layers) { layer.mesh.visible = false; layer.lockedIn = false; layer.snapT = 0; }
      for (const tal of talismans) tal.mesh.visible = false;
      for (const { mesh } of coreRings) mesh.visible = false;
      enter('draw');
    },
    release() {
      if (!state.active || state.armed || !this.canRelease) return false;
      if (state.t < SKY.CHARGE - 0.01) state.releaseQueued = true;
      else {
        state.armed = true;
      }
      return true;
    },
    cancel() { finish(false); },
    warm() {
      root.visible = true;
      casterRoot.visible = true;
      for (const layer of layers) {
        layer.mesh.visible = true;
        layer.mat.uniforms.uPower.value = 0.05;
      }
      for (const tal of talismans) {
        tal.mesh.visible = true;
        tal.mat.uniforms.uPower.value = 0.05;
      }
      connectors.visible = true;
      core.visible = true;
      pressureShell.visible = true;
      glow.visible = true;
      motes.visible = true;
      beamGroup.visible = true;
      impactDisc.visible = true;
      burstShell.visible = true;
      cracks.visible = true;
      for (const { mesh } of coreRings) mesh.visible = true;
      for (const wave of shockWaves) wave.mesh.visible = true;
    },
    cool() {
      clearVisual();
    },
    update(dt, camera, casterFeet = null) {
      if (!state.active) return state;
      state.firstPerson = isThird ? !Boolean(isThird()) : state.firstPerson;
      if (casterFeet) {
        state.casterPos.copy(casterFeet);
        casterRoot.position.copy(casterFeet);
      }
      const step = Math.max(0, Math.min(dt, 0.06));
      state.t = Math.min(SKY.END, state.t + step);
      if (!state.armed && state.releaseQueued && state.t >= SKY.CHARGE - 0.01) {
        state.releaseQueued = false;
        state.armed = true;
      }
      const phase = state.armed ? phaseAt(state.t) : (state.t < SKY.CHARGE ? 'draw' : 'charge');
      if (phase !== lastPhase) enter(phase);
      state.phase = phase;

      if (!state.armed && !state.releaseQueued && state.t >= SKY.CHARGE) {
        state.t = SKY.CHARGE;
      }

      const now = state.t;
      state.draw = smooth(0, SKY.DRAW, now);
      state.charge = smooth(SKY.DRAW * 0.5, SKY.CHARGE, now);
      state.dark = armedOrDark(now);
      state.heat = 0.16 * state.charge + (state.struck ? 0.1 : 0);
      state.shake = Math.max(0, state.shake - step * (state.struck ? 1.8 : 2.6));
      state.white = Math.max(0, state.white - step * 3.6);
      state.shootFlash = Math.max(0, state.shootFlash - step * 5.2);

      // Update Caster-side Stylish Calligraphy Drawing Visuals (0..SKY.FALL)
      const drawPower = smooth(0, 0.14, now) * (1 - smooth(SKY.CHARGE, SKY.FALL, now));
      casterRoot.visible = drawPower > 0.01;
      if (casterRoot.visible) {
        casterSealMat.uniforms.uNow.value = now;
        casterSealMat.uniforms.uWrite.value = smooth(0, 0.55, now);
        casterSealMat.uniforms.uPower.value = drawPower * 1.15;
        casterSealMat.uniforms.uPulse.value = 0.5 + 0.5 * state.charge;
        casterSeal.rotation.z = now * 0.65;
        const tipWorld = updateCalligraphyBrush(now, drawPower);

        // Orbiting 6 miniature glowing talismans swirling around the caster while drawing!
        miniTalismans.forEach((mt, idx) => {
          const a = mt.offset + now * (2.4 + state.charge * 3.2);
          const rr = 2.15 + 0.35 * Math.sin(now * 3.2 + idx);
          mt.mesh.position.set(Math.cos(a) * rr, 1.55 + Math.sin(now * 2.8 + idx) * 0.45, Math.sin(a) * rr);
          mt.mesh.rotation.set(0, -a + Math.PI / 2, Math.sin(now * 4 + idx) * 0.12);
          mt.mat.uniforms.uNow.value = now;
          mt.mat.uniforms.uPower.value = drawPower * 0.95;
          mt.mat.uniforms.uWrite.value = clamp01(now * 2.8 - idx * 0.12);
        });

        // Shooting laser beam from brush tip up to newly ignited sky sigil layer!
        skyShootLine.visible = state.shootFlash > 0.02;
        if (skyShootLine.visible) {
          const arr = skyShootGeo.attributes.position.array;
          arr[0] = tipWorld.x; arr[1] = tipWorld.y; arr[2] = tipWorld.z;
          arr[3] = state.target.x; arr[4] = state.ground + state.shootLayerY; arr[5] = state.target.z;
          skyShootGeo.attributes.position.needsUpdate = true;
          skyShootMat.opacity = state.shootFlash;
        }
      } else {
        skyShootLine.visible = false;
      }

      // Update 9 Colossal Interlocking Sky Sigils!
      layers.forEach((layer, i) => {
        const local = clamp01((now - layer.draw) / 0.44);
        layer.mesh.visible = local > 0.001 && now < SKY.END;
        if (local >= 0.98 && !layer.lockedIn) {
          layer.lockedIn = true;
          layer.snapT = 1.0;
          state.shake = Math.max(state.shake, 0.24);
        }
        layer.snapT = Math.max(0, layer.snapT - step * 3.8);

        const burn = smooth(SKY.IMPACT + 0.4 + i * 0.14, SKY.END - 0.55, now);
        const power = smooth(0, 0.14, local) * (1 - burn) * (0.76 + 0.32 * state.charge);
        layer.mat.uniforms.uNow.value = now;
        layer.mat.uniforms.uWrite.value = local;
        layer.mat.uniforms.uPower.value = layer.mesh.visible ? Math.min(1.35, power * layer.brightness) : 0;
        layer.mat.uniforms.uPulse.value = state.charge;
        layer.mat.uniforms.uSnap.value = layer.snapT;

        layer.spin = (layer.spin ?? i * 0.43) + step * layer.speed * (0.85 + state.charge * 3.4 + (state.struck ? 4.2 : 0));
        layer.mesh.rotation.order = 'YXZ';
        layer.mesh.rotation.x = -Math.PI / 2 + layer.tilt;
        layer.mesh.rotation.y = layer.yaw;
        layer.mesh.rotation.z = layer.spin;

        // Snappy dramatic expand-punch when locking in!
        const open = 0.72 + 0.28 * smooth5(local) + layer.snapT * 0.14;
        layer.mesh.scale.setScalar(open * (1 + 0.03 * Math.sin(now * 2.2 + i)));

        if (local >= 0.04 && i > lastLayer) {
          lastLayer = i;
          state.drawCount = i + 1;
          state.shootFlash = 1.0;
          state.shootLayerY = layer.y;
          say('sigilLayer', { index: i, x: state.target.x, y: state.ground + layer.y, z: state.target.z });
        }
      });

      // Update 24 Giant Floating 3D Talisman Banners (凌空巨符)!
      const talFade = 1 - smooth(SKY.IMPACT + 0.5, SKY.END - 0.9, now);
      const converge = smooth(SKY.CHARGE, SKY.FALL, now);
      talismans.forEach((tal, i) => {
        const tw = clamp01((now - tal.drawAt) / 0.36);
        tal.mesh.visible = tw > 0.002 && talFade > 0.01;
        if (!tal.mesh.visible) return;
        const spinSpd = (tal.outerRing ? 0.16 : 0.28) * (1 + state.charge * 2.6 + converge * 2.8);
        const ang = tal.baseAngle + now * spinSpd * tal.spinDir;
        const rad = tal.baseRadius * (1 - converge * 0.48);
        const y = tal.baseY + Math.sin(now * 2.4 + i) * 1.15 + converge * (CORE_Y - tal.baseY) * 0.35;
        tal.mesh.position.set(Math.cos(ang) * rad, y, Math.sin(ang) * rad);
        tal.mesh.rotation.set(
          converge * 0.38 * (tal.outerRing ? 1 : -1),
          -ang + Math.PI / 2,
          Math.sin(now * 3.1 + i) * 0.08,
        );
        const sc = 0.75 + 0.25 * smooth5(tw) + converge * 0.25;
        tal.mesh.scale.setScalar(sc);
        tal.mat.uniforms.uNow.value = now;
        tal.mat.uniforms.uWrite.value = tw;
        tal.mat.uniforms.uPower.value = smooth(0, 0.15, tw) * talFade * (0.88 + 0.25 * state.charge);
      });

      if (!state.drawCount) state.drawCount = Math.min(layers.length, Math.floor(state.draw * 5.2));
      if (!state.armed && state.t > state.audioTick) {
        state.audioTick = state.t + 0.055;
        say('sigilCharge', { charge: state.charge, x: state.target.x, y: state.ground + 58, z: state.target.z });
      }

      updateConnectors(now, smooth(0.45, 1.5, now) * (1 - smooth(SKY.IMPACT, SKY.END - 1.1, now)) * SIGIL_LAYOUT.connector.opacity);
      emitDrawMotes(now);
      if (state.charge > 0.06) emitGatherMotes(state.charge);

      // Update Celestial Core & 5 Thick Glowing Astrolabe Rings
      const coreVisible = now > SKY.DRAW * 0.35 && now < SKY.IMPACT + 0.25;
      core.visible = coreVisible;
      pressureShell.visible = coreVisible;
      glow.visible = coreVisible;
      for (const { mesh } of coreRings) mesh.visible = coreVisible;
      const coreCharge = smooth(SKY.DRAW * 0.35, SKY.BREAK, now);
      coreMat.uniforms.uNow.value = now;
      coreMat.uniforms.uCharge.value = coreCharge;
      coreMat.uniforms.uBurst.value = smooth(SKY.BREAK, SKY.IMPACT, now);
      coreMat.uniforms.uPower.value = coreVisible ? 0.18 + coreCharge * 0.9 + 0.2 * Math.sin(now * 14) ** 2 : 0;
      const coreScale = 0.75 + coreCharge * 4.2 + (state.armed ? 0.8 * smooth(SKY.BREAK, SKY.IMPACT, now) : 0);
      core.scale.setScalar(coreScale * (0.95 + 0.07 * Math.sin(now * 11)));
      core.position.y = CORE_Y - 0.6 * smooth(SKY.BREAK, SKY.IMPACT, now);

      shellMat.uniforms.uNow.value = now;
      shellMat.uniforms.uPower.value = coreVisible ? 0.12 + coreCharge * 0.42 : 0;
      pressureShell.scale.setScalar(2.0 + coreCharge * 5.2 + smooth(SKY.BREAK, SKY.IMPACT, now) * 3.8);
      glow.material.opacity = coreVisible ? 0.22 + coreCharge * 0.38 : 0;
      glow.position.copy(core.position);
      glow.scale.setScalar(5.5 + coreCharge * 8.5 + smooth(SKY.BREAK, SKY.IMPACT, now) * 5.2);

      coreRings.forEach(({ mesh: ring, spec }, i) => {
        ring.position.copy(core.position);
        ring.rotation.x = Math.PI / 2 + spec.tilt + Math.sin(now * 0.4 + i) * 0.04;
        ring.rotation.y = spec.yaw - now * spec.speed * 0.35;
        ring.rotation.z = now * spec.speed * (1 + coreCharge * 1.8);
        ring.material.opacity = coreVisible ? spec.opacity * (0.75 + coreCharge * 0.55) * (1 - smooth(SKY.IMPACT, SKY.IMPACT + 0.5, now)) : 0;
      });

      moteMat.uniforms.uNow.value = now;
      moteMat.uniforms.uGather.value = smooth(SKY.DRAW * 0.4, SKY.BREAK, now);
      moteMat.uniforms.uBurst.value = state.struck ? clamp01((now - SKY.IMPACT) / 2.0) : 0;
      moteMat.uniforms.uBeam.value = smooth(SKY.FALL, SKY.IMPACT, now) * (1 - smooth(SKY.BEAM_END, SKY.END - 1.5, now));
      moteMat.uniforms.uPower.value = now < SKY.END - 0.6 ? 0.24 + state.charge * 0.76 : 0;
      motes.visible = now < SKY.END - 0.45;

      // Update Colossal Celestial Judgment Beam
      const beamStart = SKY.FALL;
      const beamAge = now - beamStart;
      const beamVisible = beamAge >= 0 && now < SKY.BEAM_END + 1.25;
      beamGroup.visible = beamVisible;
      if (beamVisible) {
        const front = now < SKY.IMPACT ? smooth(beamStart, SKY.IMPACT, now) : 1;
        const fade = now < SKY.BEAM_END ? 1 : 1 - smooth(SKY.BEAM_END, SKY.BEAM_END + 1.25, now);
        const length = CORE_Y * Math.max(0.02, front);
        for (let i = 0; i < beamMeshes.length; i++) {
          const mesh = beamMeshes[i];
          const mat = beamMats[i];
          const rScale = [1.0, 0.74, 0.48][i];
          mesh.scale.set(rScale * (1 + 0.05 * Math.sin(now * 16 + i)), Math.max(0.1, length), rScale * (1 + 0.05 * Math.cos(now * 14 + i)));
          mesh.position.y = CORE_Y - length * 0.5;
          mat.uniforms.uNow.value = now;
          mat.uniforms.uFront.value = Math.max(0, 1 - front);
          mat.uniforms.uPower.value = fade * [0.84, 0.90, 0.98][i] * (0.76 + 0.24 * Math.sin(now * 9 + i) ** 2);
        }
        beamCore.visible = true;
        beamCore.scale.set(1 + 0.14 * Math.sin(now * 20), Math.max(0.1, length), 1 + 0.14 * Math.cos(now * 18));
        beamCore.position.y = CORE_Y - length * 0.5;
        beamCore.material.opacity = fade * 0.34 * (0.82 + 0.18 * Math.sin(now * 22) ** 2);
        beamBands.forEach((band, i) => {
          const k = (band.offset + now * band.speed) % 1;
          band.mesh.visible = front >= 1;
          band.mesh.position.y = CORE_Y - k * (CORE_Y - 1);
          band.mesh.scale.setScalar(1 + 0.15 * Math.sin(now * 10 + i));
          band.mesh.rotation.z = now * (1.2 + i * 0.22);
          band.mesh.material.opacity = fade * (0.26 + (1 - k) * 0.44);
        });
      }

      if (state.struck) {
        const age = Math.max(0, now - SKY.IMPACT);
        const stageDue = Math.floor(age / 0.055);
        while (state.impactStage <= Math.min(17, stageDue)) {
          emitGroundDamage(state.impactStage);
          state.impactStage++;
        }

        const scarLife = SKY.END - SKY.IMPACT;
        impactDisc.visible = age < scarLife;
        impactMat.uniforms.uNow.value = now;
        impactMat.uniforms.uWrite.value = 0.25 + 0.75 * smooth(0, 0.55, age);
        impactMat.uniforms.uPower.value = smooth(0, 0.1, age) * (1 - smooth(scarLife - 1.5, scarLife, age)) * 1.15;
        impactMat.uniforms.uPulse.value = Math.max(0, 1 - age / 1.3);
        impactDisc.scale.setScalar(0.55 + 0.78 * smooth(0, 4.2, age));

        shockWaves.forEach((wave) => {
          const waveAge = age - wave.delay;
          const alive = waveAge >= 0 && waveAge < wave.span;
          wave.mesh.visible = alive;
          if (!alive) return;
          const k = clamp01(waveAge / wave.span);
          wave.mat.opacity = Math.pow(1 - k, 1.2) * (0.82 - wave.delay * 0.3);
          wave.mesh.scale.setScalar(3.0 + (44 + wave.delay * 90) * (1 - Math.pow(1 - k, 2.1)));
        });

        burstShell.visible = age < 2.2;
        if (burstShell.visible) {
          const bm = burstShell.material.uniforms;
          bm.uNow.value = now;
          bm.uPower.value = Math.pow(1 - age / 2.2, 1.2) * 0.72;
          const blastR = 3.5 + age * 72;
          burstShell.scale.set(blastR, Math.max(1.4, blastR * 0.22), blastR);
        }

        cracks.visible = age < 2.8;
        crackMat.opacity = cracks.visible ? Math.pow(1 - age / 2.8, 0.7) * 0.92 : 0;
        cracks.scale.setScalar(0.74 + smooth(0, 1.2, age) * 0.48);
      } else {
        impactDisc.visible = false;
        burstShell.visible = false;
        cracks.visible = false;
        for (const wave of shockWaves) wave.mesh.visible = false;
      }

      // Dynamic Heroic Camera: stylish foreground calligraphy hero shot (0..0.75s) → grand celestial wide panorama!
      const sweepU = smooth5(clamp01((now - 0.65) / (SKY.CHARGE - 0.65)));
      view.eye.lerpVectors(drawEyeStart, wideEyeEnd, sweepU);
      view.target.lerpVectors(drawTgtStart, wideTgtEnd, sweepU);
      // Subtle heroic orbital drift so the sky array feels alive and monumental
      const orbitDrift = Math.sin(now * 0.45) * 3.8 * sweepU;
      view.eye.addScaledVector(baseSide, orbitDrift);

      const warp = Math.max(
        smooth(SKY.DRAW * 0.55, SKY.BREAK, now) * 0.62,
        state.armed ? smooth(SKY.BREAK, SKY.IMPACT, now) * 1.12 : 0,
        state.struck ? Math.exp(-(now - SKY.IMPACT) * 1.45) * 1.42 : 0,
      );
      const postReturn = state.armed ? smooth(SKY.BEAM_END + 0.75, SKY.END - 0.08, now) : 0;
      const postFade = 1 - postReturn;
      post.on = true;
      post.power = Math.max(0.08, warp * 0.85) * postFade;
      post.radius = state.struck ? 20 + Math.max(0, now - SKY.IMPACT) * 5.5 : 10 + state.charge * 14;
      post.centre.copy(state.struck ? state.target : core.position);
      if (!state.struck) post.centre.add(root.position);
      post.time = now;
      post.warp = warp * postFade;
      post.glow = (warp * 0.34 + state.white * 0.32) * postFade;

      if (state.armed) view.k = 1 - smooth(SKY.BEAM_END + 0.35, SKY.END - 0.08, now);
      else view.k = smooth5(clamp01(now / 0.65)) * 0.92;

      if (now >= SKY.END - 0.02) {
        say('sigilEnd');
        finish(true);
      }
      return state;
    },
  };

  function armedOrDark(now) {
    if (now < SKY.BREAK) return 0.24 + 0.62 * smooth(0.45, SKY.BREAK, now);
    if (now < SKY.END - 1.2) return 0.82 * (1 - smooth(SKY.BEAM_END + 0.3, SKY.END - 1.2, now));
    return 0.04;
  }
}
