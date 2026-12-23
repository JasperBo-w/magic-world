// 特效增强层 V2（spectacle）：给火焰、爆炸、陨石、风、龙卷风、斩击做高对比度动漫/电影级视觉升级。
//
// 设计硬原则：
//   1. 只叠加视觉特效与轻微震动/屏幕冲击波，绝不修改任何法术的伤害、碰撞、破坏范围和音频状态机。
//   2. 全部着色器强制使用 spPow(max(x, 1e-4), y) 并钳制输出 >= 0，杜绝 D3D11 HalfFloat 产生 NaN 黑点/黑框。
//   3. 关键主体（火球核、月牙风刃、空间斩波、威尔逊音爆云环、粗裂雷柱、龙卷风螺旋风带）采用高对比度
//      NormalBlending（深色轮廓/阴影边 + HDR 白炽/金/翠核心），在明亮白昼草地上依然锐利炸裂，绝不发灰发白糊屏。
import * as THREE from 'three';

const NOISE = /* glsl */ `
float spPow(float x, float y) { return pow(max(x, 1e-4), y); }
float spH(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float spN(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(spH(i), spH(i + vec3(1, 0, 0)), f.x), mix(spH(i + vec3(0, 1, 0)), spH(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(spH(i + vec3(0, 0, 1)), spH(i + vec3(1, 0, 1)), f.x), mix(spH(i + vec3(0, 1, 1)), spH(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float spF(vec3 p) {
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 4; i++) { s += a * spN(p); p = p * 2.03 + vec3(1.7, 9.2, 3.1); a *= 0.5; }
  return s;
}
vec3 spFirePalette(float k) {
  k = clamp(k, 0.0, 1.0);
  vec3 c = mix(vec3(0.14, 0.02, 0.015), vec3(1.25, 0.16, 0.02), smoothstep(0.0, 0.30, k));
  c = mix(c, vec3(2.45, 0.78, 0.08), smoothstep(0.28, 0.62, k));
  c = mix(c, vec3(3.4, 2.75, 1.55), smoothstep(0.62, 0.96, k));
  return c;
}
`;

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V3(0, 1, 0);
const FWD = V3(0, 0, 1);

function makeMat(vertexShader, fragmentShader, uniforms, { side = THREE.DoubleSide, additive = true } = {}) {
  return new THREE.ShaderMaterial({
    vertexShader, fragmentShader, uniforms, side,
    transparent: true, depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
}

// --- 1. 冲击环（支持贴地与任意 3D 平面、支持 NormalBlending 高对比或 Additive 发光） ---
const RING_VS = /* glsl */ `
attribute vec2 aP; varying vec2 vP;
void main() { vP = aP; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const RING_FS = NOISE + /* glsl */ `
uniform float uU, uW, uAlpha, uSeed, uWake, uPow, uContrast;
uniform vec3 uCol, uHot, uDark;
varying vec2 vP;
void main() {
  float u = clamp(uU, 0.0, 0.999);
  float front = 1.0 - spPow(1.0 - u, uPow);
  float d = vP.x - front;
  float ang = vP.y * 6.2831853;
  vec3 sp = vec3(cos(ang) * 4.5, sin(ang) * 4.5, vP.x * 7.0 - u * 5.0 + uSeed);
  float n = spF(sp);
  float rays = spPow(0.5 + 0.5 * sin(ang * 36.0 + n * 5.0), 4.0);
  float w = max(uW * (0.65 + 0.65 * n), 0.008);
  float edge = exp(-d * d / (w * w));
  float sharp = exp(-d * d / (w * w * 0.18));
  float wake = d < 0.0 ? exp(d * 6.8 / max(front, 0.06)) * uWake * (0.35 + 0.85 * n + 0.35 * rays) : 0.0;
  float life = (1.0 - u) * (1.0 - u * 0.55) * smoothstep(0.0, 0.05, vP.x) * (1.0 - smoothstep(0.92, 1.0, vP.x));
  float body = (edge * (0.55 + 0.85 * n) + wake) * life;
  float a = clamp(body * uAlpha, 0.0, 0.98);
  if (a < 0.005) discard;
  vec3 col = mix(uCol, uHot, clamp(sharp * 1.15 + edge * (1.0 - u) * 0.6, 0.0, 1.0));
  if (uContrast > 0.5) {
    float outerRim = exp(-pow((d - w * 0.75) / max(w * 0.55, 0.008), 2.0)) * life;
    col = mix(uDark, col, clamp(edge * 1.15 + sharp, 0.0, 1.0));
    a = clamp((body + outerRim * 0.65) * uAlpha, 0.0, 0.96);
  }
  gl_FragColor = vec4(max(col, vec3(0.0)), a);
}`;

// --- 2. 体积感沸腾等离子/熔岩球（NormalBlending 深红暗壳 + 白炽裂纹核心，白昼极度醒目） ---
const ORB_VS = NOISE + /* glsl */ `
uniform float uT, uDisp, uSeed;
varying vec3 vN; varying vec3 vW; varying float vNz;
void main() {
  vec3 n0 = normalize(position);
  float n = spF(n0 * 2.5 + vec3(0.0, -uT * 2.4, uT * 0.7) + uSeed);
  float n2 = spN(n0 * 6.0 + vec3(uT * 1.8, -uT * 3.8, 0.0) + uSeed * 1.7);
  vNz = clamp(n * 0.72 + n2 * 0.28, 0.0, 1.0);
  vec3 p = position * (1.0 + uDisp * (vNz - 0.44));
  vec4 w = modelMatrix * vec4(p, 1.0);
  vW = w.xyz;
  vN = normalize(mat3(modelMatrix) * n0);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const ORB_FS = NOISE + /* glsl */ `
uniform float uHeat, uFade, uGain, uT, uSeed;
uniform vec3 uTint, uRimCol;
varying vec3 vN; varying vec3 vW; varying float vNz;
void main() {
  vec3 view = normalize(cameraPosition - vW);
  float ndv = clamp(abs(dot(normalize(vN), view)), 0.0, 1.0);
  float fine = spN(vW * 2.2 + vec3(0.0, -uT * 4.5, 0.0) + uSeed);
  float crack = smoothstep(0.36, 0.78, vNz * 0.75 + fine * 0.35);
  float k = clamp(uHeat * (0.28 + 0.78 * ndv) + (crack - 0.42) * 0.85, 0.0, 1.0);
  vec3 col = spFirePalette(k) * uTint * uGain;
  float rim = spPow(1.0 - ndv, 2.0);
  col += uRimCol * rim * (0.45 + 0.9 * uHeat);
  float a = clamp(smoothstep(0.08, 0.45, k + 0.25 * ndv) * uFade, 0.0, 0.96);
  if (a < 0.006) discard;
  gl_FragColor = vec4(max(col, vec3(0.0)), a);
}`;

// --- 3. 3D 音爆云环 / 烈焰冠环（TorusGeometry + NormalBlending 立体翻滚着色） ---
const VAPOR_VS = NOISE + /* glsl */ `
uniform float uT, uDisp, uSeed;
varying vec3 vN; varying vec3 vW; varying vec2 vUv; varying float vNz;
void main() {
  vUv = uv;
  float a = uv.x * 6.2831853, b = uv.y * 6.2831853;
  vec3 p0 = vec3(cos(a) * 3.0, sin(b) * 2.2 - uT * 2.4, sin(a) * 3.0) + uSeed;
  float n = spF(p0);
  vNz = n;
  vec3 p = position + normal * (n - 0.45) * uDisp;
  vec4 w = modelMatrix * vec4(p, 1.0);
  vW = w.xyz;
  vN = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const VAPOR_FS = NOISE + /* glsl */ `
uniform float uU, uAlpha, uT, uSeed, uGlow;
uniform vec3 uBase, uShade, uHot;
varying vec3 vN; varying vec3 vW; varying vec2 vUv; varying float vNz;
void main() {
  float u = clamp(uU, 0.0, 0.999);
  vec3 n = normalize(vN);
  vec3 view = normalize(cameraPosition - vW);
  float ndv = clamp(abs(dot(n, view)), 0.0, 1.0);
  float topLit = smoothstep(-0.35, 0.75, n.y + (vNz - 0.5) * 0.55);
  float fine = spN(vW * 0.65 + vec3(0.0, -uT * 2.0, 0.0) + uSeed);
  float dissolve = smoothstep(u * 0.95 - 0.12, u * 0.95 + 0.18, vNz * 0.7 + fine * 0.35);
  float rim = spPow(1.0 - ndv, 1.8);
  vec3 col = mix(uShade, uBase, topLit);
  float heat = uGlow * spPow(1.0 - u, 1.3) * (0.45 + 0.8 * smoothstep(0.35, 0.8, vNz));
  col += uHot * (heat + rim * uGlow * 0.45 * (1.0 - u));
  float nearFade = smoothstep(0.6, 3.2, distance(cameraPosition, vW));
  float a = clamp(dissolve * (0.55 + 0.45 * ndv) * spPow(1.0 - u, 1.15) * smoothstep(0.0, 0.08, u) * uAlpha * nearFade, 0.0, 0.90);
  if (a < 0.008) discard;
  gl_FragColor = vec4(max(col, vec3(0.0)), a);
}`;

// --- 4. 3D 空气动力学马赫锥 / 陨石再入激波锥（零 NaN，高速等离子流纹） ---
const MACH_VS = /* glsl */ `
varying vec2 vUv; varying vec3 vN; varying vec3 vW;
void main() {
  vUv = uv;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  vN = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const MACH_FS = NOISE + /* glsl */ `
uniform float uAlpha, uT, uSeed, uHeat;
uniform vec3 uCol, uHot, uDark;
varying vec2 vUv; varying vec3 vN; varying vec3 vW;
void main() {
  vec3 view = normalize(cameraPosition - vW);
  float ndv = clamp(abs(dot(normalize(vN), view)), 0.0, 1.0);
  float fresnel = spPow(1.0 - ndv, 1.45);
  // vUv.y = 1 在尖端（迎风激波面），0 在后掠裙尾
  float nose = smoothstep(0.66, 0.95, vUv.y) * (1.0 - smoothstep(0.95, 1.0, vUv.y));
  float skirt = smoothstep(0.03, 0.88, vUv.y) * (1.0 - smoothstep(0.93, 1.0, vUv.y));
  float ang = vUv.x * 6.2831853;
  float turb = spF(vec3(cos(ang) * 3.8, sin(ang) * 3.8, vUv.y * 10.0 + uT * 26.0 + uSeed));
  float ribs = spPow(0.5 + 0.5 * sin(ang * 14.0 + turb * 4.0), 2.5);
  float body = nose * 1.15 + skirt * (0.28 + 0.65 * fresnel + 0.45 * ribs) * (0.45 + 0.85 * turb);
  vec3 col = mix(uDark, uCol, clamp(turb * 1.15 + fresnel * 0.4, 0.0, 1.0));
  col = mix(col, uHot, clamp(nose * 0.95 + ribs * fresnel * 0.55 * uHeat, 0.0, 1.0));
  float a = clamp(body * uAlpha, 0.0, 0.94);
  if (a < 0.008) discard;
  gl_FragColor = vec4(max(col, vec3(0.0)), a);
}`;

// --- 5. 3D 弧月风刃 / 空间断界斩波（NormalBlending 高对比度弧形刀波，两端尖锐收口，零 NaN！） ---
const CRESCENT_VS = /* glsl */ `
attribute vec2 aP; varying vec2 vP;
void main() { vP = aP; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const CRESCENT_FS = NOISE + /* glsl */ `
uniform float uFade, uT, uSeed, uSweep;
uniform vec3 uDark, uMid, uEdge;
varying vec2 vP;
void main() {
  // vP.x = 沿弧线 0..1，vP.y = 0（后缘尾流）..1（最锋利的前刃口）
  float u = clamp(vP.x, 0.0, 1.0);
  float v = clamp(vP.y, 0.0, 1.0);
  float tipMask = spPow(max(sin(3.14159265 * u), 0.0), 0.75);
  // 扫掠遮罩（uSweep < 1 时刀光从左到右高速划出）
  float sweep = uSweep >= 0.999 ? 1.0 : smoothstep(uSweep + 0.14, uSweep - 0.18, u);
  float n1 = spF(vec3(u * 6.5 - uT * 5.0, v * 9.0 - uT * 12.0, uSeed));
  float n2 = spN(vec3(u * 22.0, v * 14.0 - uT * 18.0, uSeed + 7.0));
  // 前刃口极亮白炽线条 + 中段流线风切/空间裂缝纹 + 后缘锯齿拉丝消散
  float razor = exp(-pow((v - 0.91) / 0.065, 2.0));
  float innerArc = exp(-pow((v - 0.72) / 0.11, 2.0)) * (0.4 + 0.7 * n2);
  float tailCut = smoothstep(0.05 + (1.0 - n1) * 0.38, 0.58, v);
  float streaks = smoothstep(0.32, 0.88, n1 * 0.65 + n2 * 0.45);
  float body = tipMask * sweep * (tailCut * (0.34 + 0.72 * streaks) + razor * 1.15 + innerArc * 0.55);
  vec3 col = mix(uDark, uMid, clamp(streaks * 0.85 + v * 0.45, 0.0, 1.0));
  col = mix(col, uEdge, clamp(razor * 1.15 + innerArc * 0.5, 0.0, 1.0));
  float a = clamp(body * uFade, 0.0, 0.96);
  if (a < 0.008) discard;
  gl_FragColor = vec4(max(col, vec3(0.0)), a);
}`;

// --- 6. 冲天光柱（双层核心+螺旋气流纹，零 NaN） ---
const PILLAR_VS = /* glsl */ `
varying vec3 vN; varying vec3 vW; varying vec2 vUv;
void main() {
  vUv = uv;
  vN = normalize(mat3(modelMatrix) * normal);
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const PILLAR_FS = NOISE + /* glsl */ `
uniform float uU, uAlpha, uT, uSeed;
uniform vec3 uCol, uHot;
varying vec3 vN; varying vec3 vW; varying vec2 vUv;
void main() {
  float u = clamp(uU, 0.0, 0.999);
  float f = clamp(abs(dot(normalize(vN), normalize(cameraPosition - vW))), 0.0, 1.0);
  float ang = vUv.x * 6.2831853;
  float swirl = spF(vec3(cos(ang + vUv.y * 5.0) * 2.8, sin(ang + vUv.y * 5.0) * 2.8, vUv.y * 5.5 - uT * 7.5 + uSeed));
  float core = spPow(f, 3.2), glow = spPow(f, 1.25);
  float vFade = smoothstep(0.0, 0.04, vUv.y) * spPow(1.0 - clamp(vUv.y, 0.0, 0.999), 1.25);
  float nearFade = smoothstep(0.45, 2.2, distance(cameraPosition, vW));
  float a = clamp((core * 1.25 + glow * (0.35 + 0.75 * swirl)) * vFade * spPow(1.0 - u, 1.65) * uAlpha * nearFade, 0.0, 0.98);
  if (a < 0.005) discard;
  vec3 col = mix(uCol, uHot, clamp(core * 1.1 + swirl * 0.25, 0.0, 1.0));
  gl_FragColor = vec4(max(col, vec3(0.0)), a);
}`;

// --- 7. 高对比度光带（拖尾 / 粗裂闪电 / 3D 螺旋风带，零 NaN！） ---
const RIBBON_VS = /* glsl */ `
attribute vec2 aT; varying vec2 vT;
void main() { vT = aT; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`;
const RIBBON_FS = NOISE + /* glsl */ `
uniform float uFade, uKind, uT, uSeed;
uniform vec3 uCol, uCore, uDark;
varying vec2 vT;
void main() {
  float across = clamp(1.0 - abs(vT.y), 0.0, 1.0);
  float core = spPow(across, 5.5);
  float mid = spPow(across, 1.55);
  float s = clamp(vT.x, 0.0, 1.0);
  float n = spN(vec3(s * 14.0 - uT * 11.0, vT.y * 2.2, uSeed));
  float body;
  if (uKind < 0.5) {
    // 0: 彗星/火球拖尾（头亮尾渐隐）
    body = smoothstep(0.0, 0.04, s) * spPow(1.0 - s, 1.35);
  } else if (uKind < 1.5) {
    // 1: 高对比度闪电（两端柔和收尖）
    body = smoothstep(0.0, 0.05, s) * (1.0 - smoothstep(0.92, 1.0, s));
  } else {
    // 2: 龙卷风/火焰螺旋风带（两头极尖、中段拉丝高速流动）
    body = spPow(max(sin(3.14159265 * s), 0.0), 0.7) * (0.45 + 0.75 * smoothstep(0.28, 0.82, n));
  }
  vec3 col = mix(uDark, uCol, clamp(mid * (0.55 + 0.75 * n), 0.0, 1.0));
  col = mix(col, uCore, clamp(core * 1.25, 0.0, 1.0));
  float a = clamp((mid * 0.78 + core * 0.6) * body * uFade, 0.0, 0.96);
  if (a < 0.006) discard;
  gl_FragColor = vec4(max(col, vec3(0.0)), a);
}`;

// --- 8. 十字星芒（锐利动漫镜头闪光，零 NaN） ---
const STAR_VS = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const STAR_FS = NOISE + /* glsl */ `
uniform float uAlpha; uniform vec3 uCol, uCore;
varying vec2 vUv;
void main() {
  vec2 q = vUv;
  float r = length(q);
  if (r > 1.0) discard;
  float hBar = exp(-abs(q.y) * 28.0) * exp(-abs(q.x) * 3.4);
  float vBar = exp(-abs(q.x) * 28.0) * exp(-abs(q.y) * 3.4);
  float diag = (exp(-abs(q.x + q.y) * 34.0) + exp(-abs(q.x - q.y) * 34.0)) * exp(-r * 5.2) * 0.45;
  float dotCore = exp(-r * r * 36.0);
  float I = (hBar * 1.35 + vBar * 0.95 + diag + dotCore * 1.6) * (1.0 - smoothstep(0.7, 1.0, r));
  float a = clamp(I * uAlpha, 0.0, 0.98);
  if (a < 0.006) discard;
  vec3 col = mix(uCol, uCore, clamp(dotCore + (hBar + vBar) * 0.5, 0.0, 1.0));
  gl_FragColor = vec4(max(col, vec3(0.0)), a);
}`;

// --- 9. 精密魔导瞄准环 / 天体运转环（零 NaN，锐利刻度+旋转符纹） ---
const SIGIL_VS = /* glsl */ `
varying vec2 vQ;
void main() { vQ = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const SIGIL_FS = NOISE + /* glsl */ `
uniform float uT, uAlpha, uSpin, uMode;
uniform vec3 uCol, uHot;
varying vec2 vQ;
void main() {
  float r = length(vQ);
  if (r > 1.0 || uAlpha < 0.005) discard;
  float ang = atan(vQ.y, vQ.x);
  float a1 = ang + uT * uSpin, a2 = ang - uT * uSpin * 1.45;
  float outer = exp(-pow((r - 0.94) / 0.018, 2.0));
  float mid = exp(-pow((r - 0.72) / 0.014, 2.0));
  float inner = exp(-pow((r - 0.44) / 0.014, 2.0));
  float ticks = step(0.55, fract(a1 / 6.2831853 * 36.0)) * exp(-pow((r - 0.83) / 0.065, 2.0)) * 0.75;
  float dashes = step(0.32, fract(a2 / 6.2831853 * 12.0)) * exp(-pow((r - 0.58) / 0.025, 2.0)) * 0.85;
  // 瞄准十字准星（uMode > 0.5 用于陨石地面锁定阵）
  float crossMark = 0.0;
  if (uMode > 0.5) {
    float c = max(exp(-abs(vQ.x) * 32.0), exp(-abs(vQ.y) * 32.0)) * smoothstep(0.18, 0.30, r) * (1.0 - smoothstep(0.88, 0.96, r));
    float rift = spF(vec3(vQ * 3.8, uT * 1.8));
    crossMark = c * 0.9 + (1.0 - smoothstep(0.0, 0.72, r)) * smoothstep(0.45, 0.88, rift) * 0.65;
  }
  float I = outer * 1.2 + mid * 0.9 + inner * 0.75 + ticks + dashes + crossMark;
  float a = clamp(I * uAlpha, 0.0, 0.98);
  if (a < 0.006) discard;
  vec3 col = mix(uCol, uHot, clamp(outer * 0.7 + crossMark * 0.5, 0.0, 1.0));
  gl_FragColor = vec4(max(col, vec3(0.0)), a);
}`;

export function createSpectacle({ scene, world, fx }) {
  const root = new THREE.Group();
  root.name = 'Spectacle';
  root.renderOrder = 9;
  scene?.add(root);

  const rnd = fx?.rnd ?? ((a = 1) => (Math.random() - 0.5) * 2 * a);
  const groundAt = (x, z) => { try { return Math.max(world.ground(x, z), world.water ?? -1e9); } catch (e) { return 0; } };
  const list = [];
  const camPos = V3();
  const shockWave = { at: V3(), r: 0, p: 0, age: 0, life: 0, maxR: 0 };
  let shakeAmp = 0;

  // ---- 共用几何体 ----
  const NR = 24, NA = 72;
  function makePolar(conform, cx, cy, cz, R, lift) {
    const pos = new Float32Array((NR + 1) * (NA + 1) * 3), ap = new Float32Array((NR + 1) * (NA + 1) * 2), idx = [];
    for (let i = 0; i <= NR; i++) for (let j = 0; j <= NA; j++) {
      const r = i / NR, a = (j / NA) * Math.PI * 2, k = i * (NA + 1) + j;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      const y = conform ? (groundAt(cx + x * R, cz + z * R) - cy + lift) / R : 0;
      pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z;
      ap[k * 2] = r; ap[k * 2 + 1] = j / NA;
    }
    for (let i = 0; i < NR; i++) for (let j = 0; j < NA; j++) {
      const a = i * (NA + 1) + j, b = a + NA + 1;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aP', new THREE.BufferAttribute(ap, 2));
    g.setIndex(idx);
    return g;
  }
  const flatDisc = makePolar(false);
  const orbGeo = new THREE.IcosahedronGeometry(1, 4);
  const vaporGeo = new THREE.TorusGeometry(1, 0.24, 22, 64).rotateX(Math.PI / 2);
  // 开放马赫锥：尖端在 +Z（前进方向），裙尾拖向 -Z
  const machGeo = new THREE.ConeGeometry(1, 1, 40, 8, true).rotateX(Math.PI / 2).translate(0, 0, -0.5);
  const pillarGeo = new THREE.CylinderGeometry(1, 1, 1, 40, 1, true).translate(0, 0.5, 0);
  const quadGeo = new THREE.PlaneGeometry(2, 2);
  const flatQuad = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);

  // 真正的 3D 月牙弧形刀波几何（水平面 XZ 展开，朝 +Z 方向凸出，两端优雅收成尖角！）
  const crescentGeo = (() => {
    const S = 44, V = 8, pos = [], ap = [], idx = [];
    const span = 1.95; // 约 112 度饱满月牙
    for (let i = 0; i <= S; i++) {
      const u = i / S;
      const a = (u - 0.5) * span;
      const sinU = Math.sin(Math.PI * u);
      const chord = 0.08 + 0.52 * Math.pow(sinU, 0.85); // 中央厚、两角尖
      for (let j = 0; j <= V; j++) {
        const v = j / V; // 0 = 后缘, 1 = 锋利前刃
        const r = 1.0 - (1.0 - v) * chord;
        const archY = Math.sin(Math.PI * v) * 0.08 * sinU; // 微微拱起有立体厚度感
        pos.push(Math.sin(a) * r, archY, Math.cos(a) * r - 1.0);
        ap.push(u, v);
      }
    }
    for (let i = 0; i < S; i++) for (let j = 0; j < V; j++) {
      const a = i * (V + 1) + j, b = a + V + 1;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aP', new THREE.Float32BufferAttribute(ap, 2));
    g.setIndex(idx);
    return g;
  })();

  function add(e) {
    if (list.length >= 110) kill(0);
    e.age = 0;
    list.push(e);
    return e;
  }
  function kill(i) {
    const e = list[i];
    list.splice(i, 1);
    if (e.mesh) { root.remove(e.mesh); e.mesh.material?.dispose?.(); if (e.ownGeo) e.mesh.geometry.dispose(); }
    if (e.onKill) e.onKill();
    e.dead = true;
  }
  const col3 = (c, d) => new THREE.Vector3(...(c ?? d));

  // ---- 屏幕折射冲击波 + 轻微相机震动 ----
  function pulseShock(p, maxR = 28, life = 0.75, power = 0.85, shake = 0) {
    if (power >= shockWave.p * 0.7 || shockWave.p < 0.05) {
      shockWave.at.copy(p); shockWave.r = 1; shockWave.maxR = maxR; shockWave.life = life; shockWave.age = 0; shockWave.p = power;
    }
    if (shake > shakeAmp) shakeAmp = shake;
  }

  // ---- 1. 冲击环 ----
  function ring(p, o = {}) {
    const R = o.r ?? 10, conform = !o.normal && o.conform !== false, contrast = !!o.contrast;
    const geo = conform ? makePolar(true, p.x, p.y, p.z, R, o.lift ?? 0.2) : flatDisc;
    const uni = {
      uU: { value: 0 }, uW: { value: o.width ?? 0.055 }, uAlpha: { value: o.alpha ?? 1 }, uSeed: { value: Math.random() * 50 },
      uWake: { value: o.wake ?? 0.35 }, uPow: { value: o.ease ?? 2.6 }, uContrast: { value: contrast ? 1 : 0 },
      uCol: { value: col3(o.colour, [2.4, 0.85, 0.2]) }, uHot: { value: col3(o.hot, [3.3, 2.8, 2.0]) },
      uDark: { value: col3(o.dark, [0.05, 0.03, 0.08]) },
    };
    const m = new THREE.Mesh(geo, makeMat(RING_VS, RING_FS, uni, { additive: !contrast }));
    m.frustumCulled = false; m.renderOrder = 9;
    m.position.copy(p); m.scale.setScalar(R);
    if (o.normal) m.quaternion.setFromUnitVectors(UP, o.normal.clone().normalize());
    root.add(m);
    return add({ mesh: m, ownGeo: conform, life: o.life ?? 0.9, delay: o.delay ?? 0, real: !!o.real, step(u) { uni.uU.value = u; } });
  }

  // ---- 2. 沸腾熔岩/等离子球 ----
  function orb(p, o = {}) {
    const R = o.r ?? 2.5, persistent = !!o.persistent;
    const uni = {
      uT: { value: Math.random() * 10 }, uDisp: { value: o.disp ?? 0.38 }, uSeed: { value: Math.random() * 50 },
      uHeat: { value: o.heat ?? 1.0 }, uFade: { value: 1 }, uGain: { value: o.gain ?? 1.1 },
      uTint: { value: col3(o.tint, [1, 1, 1]) }, uRimCol: { value: col3(o.rim, [2.6, 0.9, 0.2]) },
    };
    const m = new THREE.Mesh(orbGeo, makeMat(ORB_VS, ORB_FS, uni, { side: THREE.FrontSide, additive: !!o.additive }));
    m.frustumCulled = false; m.renderOrder = o.additive ? 11 : 8;
    m.position.copy(p); m.scale.setScalar(persistent ? R : 0.01);
    root.add(m);
    const rise = o.rise ?? 0.65, grow = o.grow ?? 9;
    const e = add({
      mesh: m, life: persistent ? 1e9 : (o.life ?? 0.9), delay: o.delay ?? 0, real: !!o.real,
      step(u, dt) {
        uni.uT.value += dt * (o.speed ?? 1.2);
        if (persistent) { e.idle = (e.idle ?? 0) + dt; if (e.idle > 0.45 && !e.fadeOut) e.end(); return; }
        const k = 1 - Math.exp(-grow * u);
        m.scale.setScalar(R * (0.18 + 0.82 * k) * (1 + 0.28 * u));
        m.position.y += rise * R * dt * (1 - u);
        uni.uHeat.value = Math.max(0.05, 1.05 - 0.95 * Math.pow(u, 0.72));
        uni.uFade.value = Math.min(1, u * 18) * Math.pow(1 - u, 1.15);
      },
    });
    e.set = (pos, rad, heat = 1, alpha = 1) => {
      m.position.copy(pos); m.scale.setScalar(Math.max(0.01, rad));
      uni.uHeat.value = heat; if (!e.fadeOut) uni.uFade.value = alpha;
      e.idle = 0;
    };
    e.end = () => { if (!e.dead && !e.fadeOut) { e.life = e.age + 0.14; e.fadeOut = true; } };
    e.fadeStep = (k) => { uni.uFade.value = k; };
    return e;
  }

  // ---- 3. 3D 音爆云环 / 烈焰冠环（Wilson Cloud / Fire Crown / Dust Collar） ----
  function vaporRing(p, o = {}) {
    const r0 = o.r0 ?? 1.2, r1 = o.r1 ?? 16, persistent = !!o.persistent;
    const uni = {
      uU: { value: 0 }, uAlpha: { value: o.alpha ?? 0.85 }, uT: { value: Math.random() * 8 },
      uSeed: { value: Math.random() * 50 }, uDisp: { value: o.disp ?? 0.16 }, uGlow: { value: o.glow ?? 0.6 },
      uBase: { value: col3(o.base, [0.96, 0.92, 0.88]) },
      uShade: { value: col3(o.shade, [0.22, 0.18, 0.20]) },
      uHot: { value: col3(o.hot, [2.6, 1.15, 0.35]) },
    };
    const m = new THREE.Mesh(vaporGeo, makeMat(VAPOR_VS, VAPOR_FS, uni, { additive: false }));
    m.frustumCulled = false; m.renderOrder = 8;
    m.position.copy(p);
    root.add(m);
    const rise = o.rise ?? 0, spin = o.spin ?? 0.5, squash = o.squash ?? 0.85;
    const e = add({
      mesh: m, life: persistent ? 1e9 : (o.life ?? 1.6), delay: o.delay ?? 0, real: !!o.real,
      step(u, dt) {
        uni.uT.value += dt * (o.speed ?? 1.3);
        m.rotation.y += spin * dt;
        if (persistent) { e.idle = (e.idle ?? 0) + dt; if (e.idle > 0.35 && !e.fadeOut) e.end(); return; }
        const k = 1 - Math.pow(1 - u, o.ease ?? 2.6);
        const rad = r0 + (r1 - r0) * k;
        m.scale.set(rad, rad * squash * (0.55 + 0.55 * (1 - u * 0.35)), rad);
        m.position.y += rise * dt * (1 - u * 0.5);
        uni.uU.value = u;
      },
    });
    e.set = (pos, rad, thick = 1, alpha = 0.78, base, shade, hot, glow) => {
      m.position.copy(pos);
      m.scale.set(rad, rad * thick, rad);
      uni.uU.value = 0.22; uni.uAlpha.value = alpha;
      if (base) uni.uBase.value.set(...base);
      if (shade) uni.uShade.value.set(...shade);
      if (hot) uni.uHot.value.set(...hot);
      if (glow !== undefined) uni.uGlow.value = glow;
      e.idle = 0;
    };
    e.end = () => { if (!e.dead && !e.fadeOut) { e.life = e.age + 0.25; e.fadeOut = true; } };
    e.fadeStep = (k) => { uni.uAlpha.value = k * (o.alpha ?? 0.8); };
    return e;
  }

  // ---- 4. 3D 马赫锥 / 陨石再入激波锥 ----
  function machCone(p, dir, o = {}) {
    const persistent = !!o.persistent;
    const uni = {
      uAlpha: { value: o.alpha ?? 0.9 }, uT: { value: Math.random() * 10 }, uSeed: { value: Math.random() * 50 },
      uHeat: { value: o.heat ?? 1.0 },
      uCol: { value: col3(o.colour, [2.6, 0.82, 0.16]) },
      uHot: { value: col3(o.hot, [3.4, 2.9, 2.0]) },
      uDark: { value: col3(o.dark, [0.22, 0.04, 0.02]) },
    };
    const m = new THREE.Mesh(machGeo, makeMat(MACH_VS, MACH_FS, uni, { additive: o.additive !== false }));
    m.frustumCulled = false; m.renderOrder = 10;
    m.position.copy(p);
    const d0 = (dir ? dir.clone() : FWD.clone()).normalize();
    m.quaternion.setFromUnitVectors(FWD, d0);
    const r0 = o.r ?? 2.2, len0 = o.len ?? 6.5;
    m.scale.set(r0, r0, len0);
    root.add(m);
    const grow = o.grow ?? 1.8;
    const e = add({
      mesh: m, life: persistent ? 1e9 : (o.life ?? 0.45), delay: o.delay ?? 0, real: !!o.real,
      step(u, dt) {
        uni.uT.value += dt * (o.speed ?? 1.2);
        if (persistent) { e.idle = (e.idle ?? 0) + dt; if (e.idle > 0.45 && !e.fadeOut) e.end(); return; }
        const k = 1 + (grow - 1) * (1 - Math.pow(1 - u, 2.5));
        m.scale.set(r0 * k, r0 * k, len0 * (0.85 + 0.35 * u));
        uni.uAlpha.value = (o.alpha ?? 0.9) * Math.pow(1 - u, 1.35);
      },
    });
    e.set = (pos, forward, rad, len, alpha = 0.92) => {
      m.position.copy(pos);
      if (forward && forward.lengthSq() > 1e-6) m.quaternion.setFromUnitVectors(FWD, forward.clone().normalize());
      m.scale.set(rad, rad, len);
      if (!e.fadeOut) uni.uAlpha.value = alpha;
      e.idle = 0;
    };
    e.end = () => { if (!e.dead && !e.fadeOut) { e.life = e.age + 0.16; e.fadeOut = true; } };
    e.fadeStep = (k) => { uni.uAlpha.value = k * (o.alpha ?? 0.9); };
    return e;
  }

  // ---- 5. 3D 弧月风刃 / 空间断界斩波 ----
  function crescent(p, o = {}) {
    const persistent = !!o.persistent;
    const uni = {
      uFade: { value: o.alpha ?? 0.95 }, uT: { value: Math.random() * 6 }, uSeed: { value: Math.random() * 50 },
      uSweep: { value: persistent ? 1.0 : 0.0 },
      uDark: { value: col3(o.dark, [0.03, 0.24, 0.24]) },
      uMid: { value: col3(o.mid, [0.22, 1.05, 0.88]) },
      uEdge: { value: col3(o.edge, [2.6, 3.3, 3.0]) },
    };
    const m = new THREE.Mesh(crescentGeo, makeMat(CRESCENT_VS, CRESCENT_FS, uni, { additive: !!o.additive }));
    m.frustumCulled = false; m.renderOrder = 10;
    m.position.copy(p);
    root.add(m);
    const r0 = o.r0 ?? 6, r1 = o.r1 ?? 28, speed = o.speed ?? 1.5;
    const e = add({
      mesh: m, life: persistent ? 1e9 : (o.life ?? 0.55), delay: o.delay ?? 0, real: !!o.real,
      step(u, dt) {
        uni.uT.value += dt * speed;
        if (persistent) { e.idle = (e.idle ?? 0) + dt; if (e.idle > 0.5 && !e.fadeOut) e.end(); return; }
        const k = 1 - Math.pow(1 - u, 2.8);
        const s = r0 + (r1 - r0) * k;
        m.scale.set(s, s * (o.heightScale ?? 1.0), s * (o.depthScale ?? 1.15));
        uni.uSweep.value = Math.min(1, u * 4.5);
        uni.uFade.value = (o.alpha ?? 0.95) * Math.min(1, u * 16) * Math.pow(1 - u, 1.45);
      },
    });
    // 给风术实时更新姿态（支持滚转倾角，造出三连交叉月牙！）
    e.setWind = (x, y, z, dx, dz, wide, fade, dy = 0, roll = 0, lift = 1.0) => {
      m.position.set(x, y, z);
      m.rotation.set(-dy * 0.85, Math.atan2(dx, dz), roll, 'YXZ');
      m.scale.set(wide * 0.72, wide * 0.42 * lift, wide * 0.68);
      uni.uSweep.value = 1.0;
      if (!e.fadeOut) uni.uFade.value = fade * (o.alpha ?? 0.95);
      e.idle = 0;
    };
    // 给斩击精确贴合切割平面（tilt 可略微绕切线偏转，让第一人称眼里看到空间裂开的立体弧面）
    e.orientPlane = (origin, forward, normal, tilt = 0) => {
      const f = forward.clone().normalize();
      const up = normal.clone().normalize();
      const right = V3().crossVectors(up, f).normalize();
      const fOrth = V3().crossVectors(right, up).normalize();
      if (tilt) {
        const qTilt = new THREE.Quaternion().setFromAxisAngle(right, tilt);
        up.applyQuaternion(qTilt);
        fOrth.applyQuaternion(qTilt);
      }
      const mat4 = new THREE.Matrix4().makeBasis(right, up, fOrth);
      m.quaternion.setFromRotationMatrix(mat4);
      m.position.copy(origin);
    };
    e.end = () => { if (!e.dead && !e.fadeOut) { e.life = e.age + 0.14; e.fadeOut = true; } };
    e.fadeStep = (k) => { uni.uFade.value = k * (o.alpha ?? 0.95); };
    return e;
  }

  // ---- 6. 光柱 ----
  function pillar(p, o = {}) {
    const R = o.r ?? 2, H = o.h ?? 40;
    const uni = {
      uU: { value: 0 }, uAlpha: { value: o.alpha ?? 1 }, uT: { value: 0 }, uSeed: { value: Math.random() * 50 },
      uCol: { value: col3(o.colour, [2.4, 0.85, 0.22]) }, uHot: { value: col3(o.hot, [3.3, 2.9, 2.2]) },
    };
    const m = new THREE.Mesh(pillarGeo, makeMat(PILLAR_VS, PILLAR_FS, uni));
    m.frustumCulled = false; m.renderOrder = 9;
    m.position.copy(p);
    root.add(m);
    return add({
      mesh: m, life: o.life ?? 1, delay: o.delay ?? 0, real: !!o.real,
      step(u, dt) {
        const w = R * (0.4 + 1.45 * Math.pow(u, 0.45)) * (1 - 0.55 * u);
        m.scale.set(w, H * Math.min(1, u * 10 + 0.15), w);
        uni.uU.value = u; uni.uT.value += dt;
      },
    });
  }

  // ---- 7. 通用光带基础设施（拖尾 / 高对比闪电 / 3D 螺旋风火带） ----
  const CAP = 96;
  function makeRibbonMesh(o, kind) {
    const pos = new THREE.BufferAttribute(new Float32Array(CAP * 2 * 3), 3).setUsage(THREE.DynamicDrawUsage);
    const at = new THREE.BufferAttribute(new Float32Array(CAP * 2 * 2), 2).setUsage(THREE.DynamicDrawUsage);
    const idx = [];
    for (let i = 0; i < CAP - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', pos); g.setAttribute('aT', at); g.setIndex(idx); g.setDrawRange(0, 0);
    const uni = {
      uFade: { value: 1 }, uKind: { value: kind }, uT: { value: Math.random() * 6 }, uSeed: { value: Math.random() * 50 },
      uCol: { value: col3(o.colour, [2.5, 0.82, 0.18]) },
      uCore: { value: col3(o.core, [3.4, 2.9, 2.1]) },
      uDark: { value: col3(o.dark, [0.10, 0.03, 0.02]) },
    };
    const m = new THREE.Mesh(g, makeMat(RIBBON_VS, RIBBON_FS, uni, { additive: o.additive !== false }));
    m.frustumCulled = false; m.renderOrder = o.additive === false ? 9 : 10;
    root.add(m);
    return { m, pos, at, uni, g };
  }
  const tA = V3(), tB = V3(), tC = V3();
  function layRibbon(r, pts) {
    const n = Math.min(pts.length, CAP);
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)].p, b = pts[Math.min(n - 1, i + 1)].p, p = pts[i].p;
      tA.subVectors(b, a); if (tA.lengthSq() < 1e-8) tA.set(0, 1, 0);
      tB.subVectors(camPos, p);
      tC.crossVectors(tA, tB); const l = tC.length() || 1; tC.multiplyScalar(pts[i].w / l);
      r.pos.setXYZ(i * 2, p.x - tC.x, p.y - tC.y, p.z - tC.z);
      r.pos.setXYZ(i * 2 + 1, p.x + tC.x, p.y + tC.y, p.z + tC.z);
      r.at.setXY(i * 2, pts[i].s, -1); r.at.setXY(i * 2 + 1, pts[i].s, 1);
    }
    r.pos.needsUpdate = true; r.at.needsUpdate = true;
    r.g.setDrawRange(0, Math.max(0, n - 1) * 6);
  }

  // 7a. 拖尾
  function trail(o = {}) {
    const r = makeRibbonMesh(o, 0), pts = [], keep = o.keep ?? 0.45, W = o.width ?? 0.6;
    let open = true, idle = 0;
    const e = add({
      mesh: r.m, ownGeo: true, life: 1e9,
      step(u, dt) {
        r.uni.uT.value += dt;
        idle += dt; if (idle > 1.2) open = false;
        for (const q of pts) q.age += dt;
        while (pts.length && pts[pts.length - 1].age > keep) pts.pop();
        if (!open && pts.length < 2) { e.life = e.age; return; }
        const lay = pts.map((q) => { const s = q.age / keep; return { p: q.p, w: W * Math.pow(Math.max(0, 1 - s), 0.72) + W * 0.04, s }; });
        if (lay.length >= 2) layRibbon(r, lay); else r.g.setDrawRange(0, 0);
      },
    });
    e.push = (p) => { if (!open) return; idle = 0; pts.unshift({ p: p.clone(), age: 0 }); if (pts.length > CAP) pts.pop(); };
    e.done = () => { open = false; };
    return e;
  }

  // 7b. 高对比度多分支动漫闪电
  function jag(a, b, depth, rough) {
    let pts = [a.clone(), b.clone()];
    let off = a.distanceTo(b) * rough;
    for (let d = 0; d < depth; d++) {
      const next = [pts[0]];
      for (let i = 0; i < pts.length - 1; i++) {
        const m = pts[i].clone().lerp(pts[i + 1], 0.5);
        m.x += rnd(off); m.y += rnd(off * 0.45); m.z += rnd(off);
        next.push(m, pts[i + 1]);
      }
      pts = next; off *= 0.54;
    }
    return pts;
  }
  function bolt(a, b, o = {}) {
    const W = o.width ?? 0.48, life = o.life ?? 0.34, additive = o.additive ?? false;
    const make = (from, to, w, depth) => {
      const r = makeRibbonMesh({
        colour: o.colour ?? [0.35, 1.35, 3.0],
        core: o.core ?? [3.2, 3.4, 3.6],
        dark: o.dark ?? [0.03, 0.08, 0.28],
        additive,
      }, 1);
      const p = jag(from, to, depth, o.rough ?? 0.17);
      const lay = p.map((q, i) => ({ p: q, w: w * (1 - 0.55 * (i / (p.length - 1))), s: i / (p.length - 1) }));
      const flick = Math.random() * 10;
      add({
        mesh: r.m, ownGeo: true, life, delay: o.delay ?? 0, real: !!o.real,
        step(u, dt) {
          r.uni.uT.value += dt;
          const on = Math.sin((u * 10 + flick) * 6.283) > -0.35 ? 1 : 0.32;
          r.uni.uFade.value = on * Math.pow(1 - u, 1.25) * (o.alpha ?? 1);
          layRibbon(r, lay);
        },
      });
      return p;
    };
    const main = make(a, b, W, 5);
    const forks = o.forks ?? 3;
    for (let f = 0; f < forks; f++) {
      const s = main[Math.floor(main.length * (0.14 + 0.62 * Math.random()))];
      const len = a.distanceTo(b) * (0.20 + 0.28 * Math.random());
      const d = tA.subVectors(b, a).normalize().clone();
      d.x += rnd(1.05); d.z += rnd(1.05); d.y += rnd(0.25); d.normalize();
      make(s, s.clone().addScaledVector(d, len), W * 0.48, 4);
    }
  }

  // 7c. 3D 螺旋风火带（用于龙卷风全高风切带 & 蓄力火柱螺旋火焰）
  function helix(p, o = {}) {
    const persistent = !!o.persistent;
    const r = makeRibbonMesh({
      colour: o.colour ?? [0.55, 1.45, 1.65],
      core: o.core ?? [2.5, 3.0, 3.1],
      dark: o.dark ?? [0.06, 0.18, 0.22],
      additive: !!o.additive,
    }, 2);
    const segs = 46;
    const pts = Array.from({ length: segs }, () => ({ p: V3(), w: 0.5, s: 0 }));
    const phase0 = o.phase ?? Math.random() * 6.283;
    const turns = o.turns ?? 2.2, spin = o.spin ?? 5.5, dirSign = o.dir ?? 1;
    const r0 = o.r0 ?? 1.5, r1 = o.r1 ?? 4.5, h0 = o.h0 ?? 0.2, h1 = o.h1 ?? 14, width = o.width ?? 0.7;
    let clock = 0;
    const state = { base: p.clone(), leanX: 0, leanZ: 0, r0, r1, h0, h1, alpha: o.alpha ?? 0.85, power: 1 };
    function rebuild(u) {
      const climb = persistent ? 0 : u * (o.climb ?? 0.5);
      for (let i = 0; i < segs; i++) {
        const s = i / (segs - 1);
        const hFrac = Math.min(1, s * (o.span ?? 1) + climb);
        const hh = Math.max(0, hFrac);
        const bend = Math.pow(hh, 1.6);
        const rad = state.r0 + (state.r1 - state.r0) * Math.pow(hh, o.curve ?? 1.6);
        const ang = phase0 + dirSign * (clock * spin + s * turns * 6.2831853);
        const y = state.base.y + state.h0 + (state.h1 - state.h0) * hh * state.power;
        pts[i].p.set(
          state.base.x + state.leanX * bend + Math.cos(ang) * rad,
          y,
          state.base.z + state.leanZ * bend + Math.sin(ang) * rad
        );
        pts[i].s = s;
        pts[i].w = width * (0.45 + 0.85 * Math.sin(Math.PI * s)) * (0.7 + 0.5 * hh);
      }
      layRibbon(r, pts);
    }
    const e = add({
      mesh: r.m, ownGeo: true, life: persistent ? 1e9 : (o.life ?? 0.9), delay: o.delay ?? 0, real: !!o.real,
      step(u, dt) {
        clock += dt; r.uni.uT.value += dt * 1.4;
        if (persistent) {
          e.idle = (e.idle ?? 0) + dt;
          if (e.idle > 0.35 && !e.fadeOut) e.end();
          rebuild(0);
          if (!e.fadeOut) r.uni.uFade.value = state.alpha;
          return;
        }
        rebuild(u);
        r.uni.uFade.value = state.alpha * Math.min(1, u * 14) * Math.pow(1 - u, 1.25);
      },
    });
    e.set = (base, leanX, leanZ, power, alpha, colour, core, dark) => {
      state.base.copy(base); state.leanX = leanX; state.leanZ = leanZ; state.power = Math.max(0.05, power); state.alpha = alpha;
      if (colour) r.uni.uCol.value.set(...colour);
      if (core) r.uni.uCore.value.set(...core);
      if (dark) r.uni.uDark.value.set(...dark);
      e.idle = 0;
    };
    e.end = () => { if (!e.dead && !e.fadeOut) { e.life = e.age + 0.22; e.fadeOut = true; } };
    e.fadeStep = (k) => { r.uni.uFade.value = k * state.alpha; };
    return e;
  }

  // ---- 8. 十字星芒（面向镜头的锐利闪光） ----
  function starburst(p, o = {}) {
    const uni = {
      uAlpha: { value: o.alpha ?? 1.0 },
      uCol: { value: col3(o.colour, [2.8, 2.0, 0.7]) },
      uCore: { value: col3(o.core, [3.6, 3.4, 3.0]) },
    };
    const m = new THREE.Mesh(quadGeo, makeMat(STAR_VS, STAR_FS, uni));
    m.frustumCulled = false; m.renderOrder = 12;
    m.position.copy(p);
    root.add(m);
    const sx = o.sx ?? (o.size ?? 8), sy = o.sy ?? (o.size ?? 8) * 0.65, rotZ = o.rot ?? 0;
    return add({
      mesh: m, life: o.life ?? 0.32, delay: o.delay ?? 0, real: !!o.real,
      step(u) {
        m.lookAt(camPos);
        if (rotZ) m.rotateZ(rotZ);
        const pop = Math.sin(Math.PI * Math.min(1, u * 1.4));
        const scale = 0.25 + 0.95 * Math.pow(pop, 0.6);
        m.scale.set(sx * scale, sy * scale, 1);
        uni.uAlpha.value = (o.alpha ?? 1.0) * Math.pow(1 - u, 1.5);
      },
    });
  }

  // ---- 9. 精密魔导环 / 陨石地面锁定阵 / 爆裂天空天体环 ----
  function sigilDisc(p, o = {}) {
    const persistent = !!o.persistent;
    const uni = {
      uT: { value: Math.random() * 6 }, uAlpha: { value: o.alpha ?? 0.95 },
      uSpin: { value: o.spin ?? 0.9 }, uMode: { value: o.target ? 1 : 0 },
      uCol: { value: col3(o.colour, [2.6, 0.72, 0.16]) },
      uHot: { value: col3(o.hot, [3.4, 2.7, 1.5]) },
    };
    const m = new THREE.Mesh(flatQuad, makeMat(SIGIL_VS, SIGIL_FS, uni));
    m.frustumCulled = false; m.renderOrder = 10;
    m.position.copy(p);
    const r0 = o.r ?? 4;
    m.scale.setScalar(r0);
    if (o.tilt) m.rotation.set(o.tilt[0], o.tilt[1], o.tilt[2]);
    root.add(m);
    const e = add({
      mesh: m, life: persistent ? 1e9 : (o.life ?? 0.7), delay: o.delay ?? 0, real: !!o.real,
      step(u, dt) {
        uni.uT.value += dt;
        if (persistent) { e.idle = (e.idle ?? 0) + dt; if (e.idle > 0.25 && !e.fadeOut) e.end(); return; }
        const s = r0 * (1 + (o.grow ?? 0.4) * u);
        m.scale.setScalar(s);
        uni.uAlpha.value = (o.alpha ?? 0.95) * Math.pow(1 - u, 1.4);
      },
    });
    e.set = (pos, rad, alpha = 0.9, normal = null, euler = null) => {
      m.position.copy(pos); m.scale.setScalar(Math.max(0.05, rad));
      if (normal && normal.lengthSq() > 1e-6) m.quaternion.setFromUnitVectors(UP, normal.clone().normalize());
      else if (euler) m.rotation.set(euler[0], euler[1], euler[2]);
      if (!e.fadeOut) uni.uAlpha.value = alpha;
      e.idle = 0;
    };
    e.end = () => { if (!e.dead && !e.fadeOut) { e.life = e.age + 0.12; e.fadeOut = true; } };
    e.fadeStep = (k) => { uni.uAlpha.value = k * (o.alpha ?? 0.9); };
    return e;
  }

  // ---- 10. 立体飞石 / 熔岩破片 / 龙卷风螺旋卷石 ----
  const DCAP = 280;
  const rockGeo = (() => {
    const g = new THREE.DodecahedronGeometry(1, 0).toNonIndexed();
    const n = g.attributes.normal, c = [];
    for (let i = 0; i < n.count; i++) { const s = 0.42 + 0.58 * (n.getY(i) * 0.5 + 0.5); c.push(s, s, s); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    return g;
  })();
  const rocks = new THREE.InstancedMesh(rockGeo, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), DCAP);
  rocks.frustumCulled = false; rocks.count = 0; rocks.renderOrder = 6;
  const black = new THREE.Color(0, 0, 0);
  for (let i = 0; i < DCAP; i++) rocks.setColorAt(i, black);
  root.add(rocks);
  const chunks = [];
  const dObj = new THREE.Object3D(), dCol = new THREE.Color();
  const vortexRef = { active: false, x: 0, y: 0, z: 0, lx: 0, lz: 0 };

  function debris(p, o = {}) {
    const n = o.n ?? 20, sp = o.speed ?? 14, up = o.up ?? 1, hot = o.hot ?? [3.2, 1.15, 0.24], size = o.size ?? 0.35;
    const sparks = o.sparks !== false, mode = o.mode ?? 'ballistic';
    for (let i = 0; i < n; i++) {
      if (chunks.length >= DCAP) chunks.shift();
      const a = Math.random() * Math.PI * 2, s = sp * (0.35 + 0.65 * Math.random()), lift = up * (0.45 + 0.85 * Math.random());
      let vx = Math.cos(a) * s, vz = Math.sin(a) * s;
      if (o.dir) { vx += o.dir.x * sp * 0.6; vz += o.dir.z * sp * 0.6; }
      chunks.push({
        mode,
        p: new THREE.Vector3(p.x + rnd(o.spread ?? 0.5), p.y + 0.3 + Math.random() * 0.7, p.z + rnd(o.spread ?? 0.5)),
        v: new THREE.Vector3(vx, s * lift + 4, vz),
        r: new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6),
        w: new THREE.Vector3(rnd(9), rnd(9), rnd(9)),
        ang: a, rad: (o.rad ?? 2.6) + Math.random() * 4.5, h: 0.4 + Math.random() * 6, hSpd: 4.5 + Math.random() * 5, aSpd: 4.2 + Math.random() * 3.5,
        s: size * (0.45 + Math.random() * 1.15), heat: mode === 'vortex' ? (o.heat ?? 0.15) : 1,
        age: 0, life: (o.life ?? 3.2) * (0.7 + 0.6 * Math.random()), hot, rest: false, sparks,
      });
    }
  }

  function stepRocks(dt) {
    let k = 0;
    for (let i = chunks.length - 1; i >= 0; i--) {
      const c = chunks[i];
      c.age += dt;
      if (c.age > c.life) { chunks.splice(i, 1); continue; }
      if (c.mode === 'vortex' && vortexRef.active) {
        c.ang += c.aSpd * dt;
        c.h += c.hSpd * dt;
        const hh = Math.min(1, c.h / 32);
        const bend = Math.pow(hh, 1.6);
        const R = c.rad + 10.5 * Math.pow(hh, 1.75);
        c.p.set(
          vortexRef.x + vortexRef.lx * bend + Math.cos(c.ang) * R,
          vortexRef.y + c.h,
          vortexRef.z + vortexRef.lz * bend + Math.sin(c.ang) * R
        );
        c.r.x += c.w.x * dt; c.r.y += c.w.y * dt; c.r.z += c.w.z * dt;
        if (c.h > 30) {
          c.mode = 'ballistic';
          c.v.set(-Math.sin(c.ang) * 18, 6, Math.cos(c.ang) * 18);
        }
      } else if (!c.rest) {
        c.v.y -= 24 * dt;
        c.p.addScaledVector(c.v, dt);
        c.r.x += c.w.x * dt; c.r.y += c.w.y * dt; c.r.z += c.w.z * dt;
        const g = groundAt(c.p.x, c.p.z) + c.s * 0.55;
        if (c.p.y < g) {
          c.p.y = g;
          if (Math.abs(c.v.y) < 2.5) { c.rest = true; c.v.set(0, 0, 0); }
          else { c.v.y *= -0.32; c.v.x *= 0.55; c.v.z *= 0.55; c.w.multiplyScalar(0.6); }
        }
        if (fx && c.sparks && c.heat > 0.22) {
          if (Math.random() < 32 * dt) fx.spawn({ kind: 1, x: c.p.x, y: c.p.y, z: c.p.z, vx: c.v.x * 0.2 + rnd(1.2), vy: c.v.y * 0.2 + rnd(1.2), vz: c.v.z * 0.2 + rnd(1.2), life: 0.35 + 0.4 * Math.random(), size: [0.055 * c.s / 0.35, 0.012], colour: [1, 0.55, 0.15], grav: -6, drag: 1.2 });
          if (Math.random() < 11 * dt) fx.spawn({ kind: 2, x: c.p.x, y: c.p.y, z: c.p.z, vy: 0.85, life: 1.0 + Math.random(), size: [0.28, 1.25], colour: [0.10, 0.09, 0.10], alpha: 0.36, wind: 1, drag: 0.8 });
        }
      }
      if (c.mode !== 'vortex') c.heat = Math.max(0, c.heat - dt * 0.36);
      const shrink = Math.min(1, (c.life - c.age) / 0.55);
      dObj.position.copy(c.p); dObj.rotation.copy(c.r); dObj.scale.setScalar(c.s * shrink); dObj.updateMatrix();
      rocks.setMatrixAt(k, dObj.matrix);
      const h = c.heat * c.heat;
      dCol.setRGB(0.09 + c.hot[0] * h, 0.08 + c.hot[1] * h, 0.075 + c.hot[2] * h);
      rocks.setColorAt(k, dCol);
      k++;
    }
    rocks.count = k;
    rocks.visible = k > 0;
    if (k) { rocks.instanceMatrix.needsUpdate = true; if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true; }
  }

  return {
    root,
    ring, orb, vaporRing, machCone, crescent, pillar, trail, bolt, helix, starburst, sigilDisc, debris, pulseShock,
    setVortex(active, x = 0, y = 0, z = 0, lx = 0, lz = 0) {
      vortexRef.active = !!active; vortexRef.x = x; vortexRef.y = y; vortexRef.z = z; vortexRef.lx = lx; vortexRef.lz = lz;
    },
    get shock() { return shockWave.p > 0.004 ? shockWave : null; },
    get shake() { return shakeAmp; },
    get count() { return list.length + chunks.length; },
    update(dt, camera, realDt = dt) {
      if (camera) camPos.copy(camera.position ?? camera);
      if (!(dt > 0)) dt = 0;
      if (!(realDt > 0)) realDt = 0;
      shakeAmp *= Math.exp(-realDt * 6.5);
      if (shakeAmp < 0.004) shakeAmp = 0;
      if (shockWave.p > 0) {
        shockWave.age += realDt;
        const u = shockWave.age / Math.max(0.05, shockWave.life);
        if (u >= 1) { shockWave.p = 0; }
        else { shockWave.r = shockWave.maxR * (1 - Math.pow(1 - u, 2.4)); shockWave.p *= Math.exp(-realDt * 2.2); }
      }
      for (let i = list.length - 1; i >= 0; i--) {
        const e = list[i], h = e.real ? realDt : dt;
        if (e.delay > 0) { e.delay -= h; e.mesh.visible = false; continue; }
        e.mesh.visible = true;
        e.age += h;
        if (e.age >= e.life) { kill(i); continue; }
        const u = e.life > 1e8 ? 0 : e.age / e.life;
        e.step(u, h);
        if (e.fadeOut && e.fadeStep) e.fadeStep(Math.max(0, (e.life - e.age) / 0.16));
      }
      stepRocks(dt);
    },
    clear() {
      while (list.length) kill(list.length - 1);
      chunks.length = 0; rocks.count = 0; rocks.visible = false;
      shockWave.p = 0; shakeAmp = 0; vortexRef.active = false;
    },
  };
}
