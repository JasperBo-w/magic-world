// 天空审判 · 万符大阵。近景挥毫，九层阵盘分三组升起，金印收束后天光贯穿。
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
  coreY: 69,
  camera: { eyeBack: 73, eyeSide: 0, eyeY: 23, targetAhead: 0, targetY: 32 },
  connector: { count: 4, opacity: 0.36 },
  seal: { y: 37, size: 44 },
  // 宽阔的阵基、留空的中层和托住星核的上层。中层仅在两翼刻弧。
  layers: Object.freeze([
    { y: 12, size: 92, sides: 12, tilt: 0, yaw: 0, speed: .062, colour: '#ffbc56', draw: 0, brightness: 1.18 },
    { y: 18, size: 83, sides: 8, tilt: 0, yaw: 0, speed: -.085, colour: '#64e6ee', draw: .18, brightness: .78 },
    { y: 24, size: 76, sides: 6, tilt: .025, yaw: .3, speed: .095, colour: '#ffcc72', draw: .36, brightness: .9 },
    { y: 30, size: 70, sides: 8, tilt: 0, yaw: 0, speed: -.11, colour: '#79ebf6', draw: .54, brightness: .72 },
    { y: 36, size: 65, sides: 12, tilt: 0, yaw: 0, speed: .078, colour: '#ffce71', draw: .72, brightness: .86 },
    { y: 42, size: 60, sides: 8, tilt: 0, yaw: 0, speed: -.104, colour: '#6df2ee', draw: .9, brightness: .82 },
    { y: 48, size: 54, sides: 6, tilt: -.032, yaw: -.25, speed: .126, colour: '#ffd47e', draw: 1.08, brightness: .94 },
    { y: 54, size: 42, sides: 8, tilt: 0, yaw: 0, speed: -.14, colour: '#88eeee', draw: 1.26, brightness: .82 },
    { y: 60, size: 30, sides: 12, tilt: 0, yaw: 0, speed: .165, colour: '#ffc563', draw: 1.44, brightness: 1 },
  ]),
  orbits: Object.freeze([
    { radius: 6, tube: .09, tilt: 0, yaw: 0, speed: .18, colour: 0xffd77d, opacity: .76 },
    { radius: 8, tube: .10, tilt: .48, yaw: .4, speed: -.32, colour: 0x6ceafa, opacity: .75 },
    { radius: 10, tube: .09, tilt: -.58, yaw: -.55, speed: .26, colour: 0xffc96b, opacity: .83 },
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

const ARRAY_FRAG = 'uniform sampler2D tRunes;\n' + SIGIL + /* glsl */ `
  uniform float uNow;
  uniform float uPower;
  uniform float uWrite;
  uniform float uFacing;
  uniform float uSides;
  uniform float uLayer;
  uniform float uPulse;
  uniform float uSnap;
  uniform vec3 uCool;
  varying vec2 vUv;

  void main() {
    vec2 q = (vUv - 0.5) * 2.0;
    float r = length(q);
    if (r > 1.0 || uPower < 0.002) discard;

    float a = atan(q.y, q.x);
    float px = max(fwidth(r) * 1.4, 0.0014);
    float written = clamp(uWrite, 0.0, 1.0);
    // Ground imprints keep the full rosette. Sky tiers have a real aperture.
    float line = 0.0;
    float glow = 0.0;
    if (uLayer < 0.0) {
      line = sigil(q, uSides, uNow * .09, written, px);
    } else {
      float angle = a + uFacing;
      float sector = fract(a * uSides / 6.2831853 + .5) - .5;
      float split = abs(cos(angle));
      float sweep = smoothstep(0., .06, written - acos(clamp(split,0.,1.)) / 1.68);
      float band = sgLine(abs(r - .966), .009, px);
      float trim = sgLine(abs(r - .905), .004, px);
      float diamond = sgLine(abs(abs(sector) * .38 + abs(r-.936) - .048), .006, px);
      float ticks = sgLine(abs(fract(sector*8.)-.5)*.058, .004, px) * smoothstep(.912,.93,r) * (1.-smoothstep(.94,.955,r));
      float mask = 1.;
      if (uLayer > 1.5 && uLayer < 6.5) {
        mask = smoothstep(.66,.81,split);
      }
      if (uLayer == 0. || uLayer == 8.) {
        float k = a * 24. / 6.2831853;
        float letters = sgGlyph(floor(k)*7.+3.,vec2(fract(k)*1.3-.15,(r-.708)/.167));
        line += letters + sgLine(abs(r-.68), .006, px);
        float theta = sector * 6.2831853 / uSides;
        float leaf = abs(r*sin(theta)) + abs(r*cos(theta)-.52)*.68;
        line += sgLine(abs(leaf-.113),.006,px) + sgLine(abs(r-.345),.006,px);
      } else {
        band *= .34 + .66 * smoothstep(.04,.10,abs(sector));
        trim *= 1.-smoothstep(.2,.36,abs(sector));
      }
      line = (line + band + trim*.85 + diamond + ticks*.58) * sweep * mask;
      glow = exp(-abs(r-.95)*21.) * (.17 + .45*uSnap) * mask * sweep;
    }
    vec3 col = mix(uCool, vec3(1.,.94,.72), .15 + .25*uSnap);
    float power = uPower * (1. + .18*uPulse);
    gl_FragColor = vec4(col * (1.25 + uSnap*.35), min(.97,(line+glow)*power));
  }`;

// A sun seal in the plane perpendicular to the cast direction. Its ink darkens
// the sky locally so the gold filigree reads equally well at noon and at night.
const SEAL_FRAG = 'uniform sampler2D tRunes;\n' + SIGIL + /* glsl */ `
  varying vec2 vUv;
  uniform float uTime, uOpen, uFocus;
  void main() {
    vec2 p = (vUv-.5)*2.;
    float r = length(p);
    float a = atan(p.y,p.x);
    float px = max(.002, fwidth(r));
    if (r>1.) discard;
    float k = (a + uTime*.085) * 16. / 6.2831853;
    float d = (fract(k+.5)-.5)*.392699;
    vec2 petal = vec2(cos(d),sin(d))*r;
    float lens = length(vec2(petal.x-.43,abs(petal.y)+.34))-.416;
    float veins = sgLine(abs(lens),.007,px) + sgLine(abs(lens+.038),.003,px);
    float rune = sgGlyph(floor(k)*3.+7., vec2(fract(k)*1.35-.175,(r-.745)/.13));
    float rim = sgLine(abs(r-.90),.009,px) + sgLine(abs(r-.72),.005,px)
              + sgLine(abs(r-.33),.008,px) + sgLine(abs(r-.296),.004,px);
    float notch = abs(petal.y) + abs(petal.x-.91)*.55;
    rim += sgLine(abs(notch-.042),.006,px);
    vec2 axis = abs(p);
    float star = min(axis.x+axis.y*.12,axis.y+axis.x*.18);
    float sun = (1.-smoothstep(.068,.085,star)) + exp(-r*9.)*2.;
    float diamond = sgLine(abs(axis.x+axis.y*.63-.255),.011,px);
    float shine = exp(-abs(r-.9)*43.) + exp(-abs(r-.33)*38.) + .54*exp(-abs(lens)*31.);
    float reveal = smoothstep(0.,.16,uOpen*1.16-abs(r-.55)*1.7);
    vec3 ink = mix(vec3(.006,.022,.068),vec3(.01,.15,.19),smoothstep(.0,.8,r));
    vec3 gold = vec3(1.,.53,.115);
    vec3 col = ink + gold*(rim*1.45 + rune + veins*.85 + shine*.39 + sun*.8)
             + vec3(1.,.88,.53)*(diamond + sun*(.8+uFocus) + .4*rim);
    float edge = 1.-smoothstep(.89,1.,r);
    gl_FragColor = vec4(col, reveal * min(1.,.87*edge + rim + sun + veins + rune));
  }`;

// Pin the head of each scroll and let the lower hem trail.
const SCROLL_VERT = /* glsl */ `
  varying vec2 vUv;
  uniform float uNow, uSeed;
  void main() {
    vUv = uv;
    vec3 p = position;
    float t = uSeed * 5. + uNow * 2.8 - uv.y * 5.;
    p.z += (1.-uv.y) * (.31*sin(t)+.16) * abs(position.x) * 2.;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
  }`;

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

    float x = abs(vUv.x-.5);
    float edge = min(.48-x, min(vUv.y-.10+x*.18, .99-vUv.y)*3.);
    float px = max(fwidth(edge),.008);
    float frame = 1.-smoothstep(.013,.013+px,abs(edge-.058));
    float gy = (vUv.y-.19)*4.6;
    float glyph = glyphAt(floor(gy)*5.+uSeed*19.,vec2((vUv.x-.5)*1.47+.5,fract(gy)));
    glyph *= step(0.,gy)*step(gy,3.);
    float stamp = abs(x + abs(vUv.y-.89)*2.8 - .185);
    float ink = frame*.8 + glyph + (1.-smoothstep(.026,.063,stamp));
    float tip = (1.-smoothstep(0.,.08,abs(topDown-uWrite))) * (1.-smoothstep(.85,1.,uWrite));
    vec3 paper = uPaper * (.86+.14*sin(vUv.y*6.-uNow*2.+uSeed));
    vec3 col = mix(paper,uInk*1.45,min(1.,ink)) + vec3(1.,.66,.24)*tip;
    gl_FragColor = vec4(col, smoothstep(-px,px,edge)*reveal*min(1.,uPower));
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
    // Mesh length already tracks the falling front. A second UV cut separated the shells.
    float facing = abs(dot(normalize(cross(dFdx(vP),dFdy(vP))),normalize(vP)));
    float edge = smoothstep(0.,.85,facing);
    float foot = smoothstep(0.0, 0.04, h);
    float head = 1.0 - smoothstep(0.95, 1.0, h);
    float bands = pow(max(0.0, sin(h * 90.0 + uNow * 30.0 + uLayer * 2.0)), 9.0);
    vec3 col = mix(uWarm, uCool, 0.42 + 0.3 * grain);
    col = mix(col, uCool * 1.4, ribbons * 0.5);
    float alpha = uPower * foot * head * edge * (.26 + ribbons*.46 + grain*.14 + bands*.12);
    gl_FragColor = vec4(col * (1.2 + ribbons*.48 + bands*.3), min(.94,alpha));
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
    float y = mix(aHeight, 69.0 + (aSeed - 0.5) * 6.0, smoothstep(0.0, 0.9, g));
    vec3 p = vec3(cos(angle) * radius, y, sin(angle) * radius);
    p.y += sin(uNow * (2.4 + aSeed * 5.0) + aAngle * 7.0) * (0.15 + 0.85 * g);

    if (uBeam > 0.001) {
      float stream = fract(aSeed * 17.13 + uNow * (0.38 + aSeed * 0.28));
      float fall = mix(69.0, 0.7, stream);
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

  const cool = new THREE.Color('#5ce6f2');
  const deep = new THREE.Color('#187793');
  const gold = new THREE.Color('#ffc35a');

  const sealMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 }, uOpen: { value: 0 }, uFocus: { value: 0 },
      tRunes: { value: world.atlas ?? null },
    },
    vertexShader: QUAD_VERT, fragmentShader: SEAL_FRAG,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
  });
  const seal = new THREE.Mesh(new THREE.PlaneGeometry(SIGIL_LAYOUT.seal.size, SIGIL_LAYOUT.seal.size), sealMat);
  seal.position.y = SIGIL_LAYOUT.seal.y;
  seal.renderOrder = 17;
  root.add(seal);

  const layers = LAYER_SPECS.map((spec, index) => {
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uNow: { value: 0 },
        uPower: { value: 0 },
        uWrite: { value: 0 },
        uSides: { value: spec.sides },
        uLayer: { value: index },
        uFacing: { value: 0 },
        uPulse: { value: 0 },
        uSnap: { value: 0 },
        uCool: { value: new THREE.Color(spec.colour) },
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

  const talismanGeo = new THREE.PlaneGeometry(2.55, 7.8, 1, 12);
  const talismanPalettes = [
    { paper: new THREE.Color('#7f2116'), ink: new THREE.Color('#ffca67') },
    { paper: new THREE.Color('#092c42'), ink: new THREE.Color('#ffdb81') },
  ];
  const talismans = [];
  for (let i = 0; i < 24; i++) {
    const outerRing = i >= 12;
    const idxInRing = i % 12;
    const pal = talismanPalettes[outerRing ? 0 : 1];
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
      vertexShader: SCROLL_VERT,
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
      side: idxInRing % 2 ? 1 : -1,
      rank: Math.floor(idxInRing / 2),
      drawAt: .55 + Math.floor(idxInRing / 2)*.16 + (outerRing ? .26 : 0),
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
      uLayer: { value: -1 },
      uFacing: { value: 0 },
      uPulse: { value: 1 },
      uSnap: { value: 0 },
      uCool: { value: gold.clone() },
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

  // Six small scrolls flank the caster.
  const miniTalismanGeo = new THREE.PlaneGeometry(.32, .94, 1, 10);
  const miniTalismans = [];
  for (let i = 0; i < 6; i++) {
    const pal = talismanPalettes[i < 2 ? 0 : 1];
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
      vertexShader: SCROLL_VERT,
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
    miniTalismans.push({ mesh: m, mat, side: i % 2 ? 1 : -1, rank: Math.floor(i / 2) });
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
    mesh.rotation.order = 'YXZ';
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
    { radius: 7.4, layer: 0, colour: cool },
    { radius: 5.2, layer: 1, colour: cool },
    { radius: 3.1, layer: 2, colour: gold },
  ];
  for (const spec of beamSpecs) {
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uNow: { value: 0 },
        uPower: { value: 0 },
        uLayer: { value: spec.layer },
        uCool: { value: spec.colour.clone() },
        uWarm: { value: spec.layer === 2 ? new THREE.Color(0xfff5cb) : deep.clone() },
      },
      vertexShader: BEAM_VERT,
      fragmentShader: BEAM_FRAG,
      transparent: true,
      depthWrite: false,
      side: THREE.FrontSide,
      blending: spec.layer === 1 ? THREE.NormalBlending : THREE.AdditiveBlending,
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

  // A hot leading edge, held briefly at contact.
  const beamTip = new THREE.Sprite(glow.material.clone());
  beamTip.renderOrder = 30;
  beamGroup.add(beamTip);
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
      uLayer: { value: -1 },
      uFacing: { value: 0 },
      uPulse: { value: 1 },
      uSnap: { value: 0 },
      uCool: { value: gold.clone() },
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
  let castYaw = 0;
  let say = () => {};
  let lastPhase = 'idle';
  let lastLayer = -1;

  function volumeVariant(index) {
    return [
      [1.0, 0.86, 0.36],
      [0.42, 0.84, 1.0],
      [1.0, 0.68, 0.18],
    ][index % 3];
  }

  function updateConnectors(power) {
    const array = lineGeo.attributes.position.array;
    let at = 0;
    for (let strand = 0; strand < lineCount; strand++) {
      const a = castYaw + (strand % 2) * Math.PI + (strand < 2 ? .38 : -.38);
      for (let s = 0; s < lineSegments; s++) {
        for (let j = s; j <= s + 1; j++) {
          const layer = layers[j];
          const r = layer.size * .483 * layer.mesh.scale.x;
          array[at++] = Math.cos(a) * r;
          array[at++] = layer.y + r * Math.sin(a + layer.yaw) * Math.tan(layer.tilt);
          array[at++] = Math.sin(a) * r;
        }
      }
    }
    lineGeo.attributes.position.needsUpdate = true;
    lineMat.opacity = power;
  }

  function updateCalligraphyBrush(now, power) {
    // Sample by elapsed time so the ink trail keeps its length at low frame rates.
    const pos = brushGeo.attributes.position.array;
    let px, py, pz;
    for (let i = 0; i <= BRUSH_SEGS; i++) {
      const u = i / BRUSH_SEGS;
      const t = Math.max(0, now - .67 * (1-u));
      const a = t * 5.1;
      const side = Math.sin(a) * 1.23;
      const forward = 1.45 + .21 * Math.cos(a);
      px = baseForward.x * forward + baseSide.x * side;
      pz = baseForward.z * forward + baseSide.z * side;
      py = 1.95 + .54 * Math.sin(a * 2) + .32 * Math.cos(a);
      const dx = 1.23 * Math.cos(a), dy = 1.08 * Math.cos(2*a) - .32 * Math.sin(a);
      const w = (.008 + .074 * u) / Math.hypot(dx,dy);
      for (let j = 0; j < 2; j++) {
        const h = (2*j-1) * w;
        const at = i*6+j*3;
        pos[at] = px - baseSide.x * dy * h;
        pos[at+1] = py + dx * h;
        pos[at+2] = pz - baseSide.z * dy * h;
      }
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
      state.shake = .54;
      state.white = .3;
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
    seal.visible = false;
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
    get fov() { return view.k * 3.5; },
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
      seal.visible = false;

      if (camera) {
        camera.getWorldDirection(baseForward);
        baseForward.y = 0;
        if (baseForward.lengthSq() < 1e-5) baseForward.set(0, 0, -1);
        else baseForward.normalize();
        baseSide.set(-baseForward.z, 0, baseForward.x);
        castYaw = Math.atan2(baseSide.z, baseSide.x);
        seal.rotation.y = -castYaw;

        // Start near the caster, then frame the array from the locked cast direction.
        drawEyeStart.copy(state.casterPos)
          .addScaledVector(baseForward, -5.8)
          .addScaledVector(baseSide, -2.2);
        drawEyeStart.y = Math.max(world.ground(drawEyeStart.x, drawEyeStart.z) + 1.5, state.casterPos.y + 2.0);
        drawTgtStart.copy(state.casterPos).addScaledVector(baseForward, 7.5);
        drawTgtStart.y = state.casterPos.y + 4.6;

        const distance = SIGIL_LAYOUT.camera.eyeBack * Math.max(1, 1.36 / camera.aspect);
        wideEyeEnd.copy(state.target)
          .addScaledVector(baseForward, -distance)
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
      seal.visible = true;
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

        for (const mt of miniTalismans) {
          const a = .36 * now + mt.rank * .57;
          const x = mt.side * (1.32 + mt.rank * .56 + .12 * Math.sin(a));
          mt.mesh.position.copy(baseSide).multiplyScalar(x).addScaledVector(baseForward, 1.42 - mt.rank * .86);
          mt.mesh.position.y = 1.26 + mt.rank * .45 + Math.sin(a*4.) * .12;
          mt.mesh.rotation.set(0, -castYaw - mt.side*.34, -mt.side*(.12+.07*mt.rank), 'YXZ');
          mt.mat.uniforms.uNow.value = now;
          mt.mat.uniforms.uPower.value = drawPower * (1-smooth(.9,1.6,now));
          mt.mat.uniforms.uWrite.value = clamp01(now * 3.1 - mt.rank * .32);
        }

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
        }
        layer.snapT = Math.max(0, layer.snapT - step * 3.8);

        const drain = smooth(SKY.BREAK + (8-i)*.05, SKY.IMPACT + .4 + (8-i)*.06, now);
        const burn = smooth(SKY.IMPACT + .15 + (8-i)*.07, SKY.BEAM_END + 1.05, now);
        const power = smooth(0, 0.14, local) * (1 - burn) * (0.76 + 0.32 * state.charge);
        layer.mat.uniforms.uNow.value = now;
        layer.mat.uniforms.uWrite.value = local;
        layer.mat.uniforms.uPower.value = layer.mesh.visible ? Math.min(1.35, power * layer.brightness) : 0;
        layer.mat.uniforms.uPulse.value = state.charge;
        layer.mat.uniforms.uSnap.value = layer.snapT;

        layer.spin = i*.43 + layer.speed * (now + .65 * state.charge);
        layer.mesh.rotation.z = layer.spin;
        layer.mat.uniforms.uFacing.value = layer.spin + layer.yaw + castYaw;
        layer.mesh.scale.setScalar((.84 + .16*smooth5(local)) * (1 - .58*drain));

        if (local >= 0.04 && i > lastLayer) {
          lastLayer = i;
          state.drawCount = i + 1;
          state.shootFlash = 1.0;
          state.shootLayerY = layer.y;
          say('sigilLayer', { index: i, x: state.target.x, y: state.ground + layer.y, z: state.target.z });
        }
      });

      const converge = smooth(SKY.CHARGE, SKY.FALL, now);
      const inscription = smooth(.92, 2.23, now) * (1 - smooth(SKY.BREAK, SKY.FALL+.05, now));
      seal.visible = inscription > .001;
      seal.scale.setScalar(.78 + .22*smooth(.85,2.3,now) - .72*converge);
      sealMat.uniforms.uTime.value = now;
      sealMat.uniforms.uOpen.value = inscription;
      sealMat.uniforms.uFocus.value = state.charge + 2*converge;

      // Two mirrored fans. Their inner edges stay outside the seal until it closes.
      for (const tal of talismans) {
        const tw = clamp01((now - tal.drawAt) / .46);
        const fade = 1 - smooth(SKY.CHARGE+.19 + tal.rank*.038, SKY.FALL+.14, now);
        tal.mesh.visible = tw > .002 && fade > .005;
        if (!tal.mesh.visible) continue;
        const a = .18 + tal.rank*.21 + .035*Math.sin(now*1.7);
        const arc = Math.pow(tal.rank/5, 1.46);
        const lateral = (tal.outerRing ? 58-20*arc : 46-18*arc) + .7*Math.sin(now*2+a);
        const x = tal.side * (lateral + 5*(1-smooth5(tw))) * (1-.56*converge);
        const ahead = (tal.outerRing ? 6 : 10) + tal.rank * 1.25;
        tal.mesh.position.copy(baseSide).multiplyScalar(x).addScaledVector(baseForward, ahead);
        tal.mesh.position.y = 20 + tal.rank*7 + (tal.outerRing ? 4 : 0)
          + Math.sin(now*2+a)*.62 + 4*converge - 4*(1-smooth5(tw));
        tal.mesh.rotation.set(.05, -castYaw - tal.side*.19, -tal.side*(a*.52+converge*.8), 'YXZ');
        tal.mesh.scale.setScalar((.7+.3*smooth5(tw))*(1-.78*converge));
        tal.mat.uniforms.uNow.value = now;
        tal.mat.uniforms.uWrite.value = tw;
        tal.mat.uniforms.uPower.value = smooth(0,.22,tw)*fade;
      }

      if (!state.drawCount) state.drawCount = Math.min(layers.length, Math.floor(state.draw * 5.2));
      if (!state.armed && state.t > state.audioTick) {
        state.audioTick = state.t + 0.055;
        say('sigilCharge', { charge: state.charge, x: state.target.x, y: state.ground + 58, z: state.target.z });
      }

      updateConnectors(smooth(1.56, 2.26, now) * (1 - smooth(SKY.BREAK, SKY.FALL, now)) * SIGIL_LAYOUT.connector.opacity);
      if (now < SKY.BREAK) {
        emitDrawMotes(now);
        if (state.charge > .06) emitGatherMotes(state.charge);
      }

      const coreLife = smooth(1.42,2.04,now) * (1-smooth(SKY.FALL, SKY.IMPACT+.24,now));
      const coreVisible = coreLife > .001;
      core.visible = coreVisible;
      pressureShell.visible = coreVisible;
      glow.visible = coreVisible;
      for (const { mesh } of coreRings) mesh.visible = coreVisible;
      const coreCharge = smooth(SKY.DRAW * 0.35, SKY.BREAK, now);
      coreMat.uniforms.uNow.value = now;
      coreMat.uniforms.uCharge.value = coreCharge;
      coreMat.uniforms.uBurst.value = smooth(SKY.BREAK, SKY.IMPACT, now);
      coreMat.uniforms.uPower.value = coreLife * (.36 + coreCharge);
      const coreScale = .75 + coreCharge*3.5 - 1.25*converge;
      core.scale.setScalar(coreScale);
      core.position.y = CORE_Y;
      shellMat.uniforms.uNow.value = now;
      shellMat.uniforms.uPower.value = coreLife * .52;
      pressureShell.scale.setScalar(coreScale*1.3);
      glow.material.opacity = coreLife * (.45 + coreCharge*.46);
      glow.position.copy(core.position);
      glow.scale.setScalar(8.5 + coreCharge*12);
      for (const { mesh: ring, spec } of coreRings) {
        ring.rotation.y = spec.yaw + now * spec.speed - castYaw;
        ring.material.opacity = coreLife * spec.opacity;
        ring.scale.setScalar(.62+.38*coreCharge-.35*converge);
      }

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
          mat.uniforms.uPower.value = fade * [0.84, 0.90, 0.98][i] * (0.76 + 0.24 * Math.sin(now * 9 + i) ** 2);
        }
        beamTip.position.y = CORE_Y - length;
        const tipLife = 1 - smooth(SKY.IMPACT, SKY.IMPACT+.42, now);
        beamTip.scale.set(17+front*15, 16+front*5, 1);
        beamTip.material.opacity = tipLife * 1.45;
        beamCore.visible = true;
        beamCore.scale.set(1 + 0.14 * Math.sin(now * 20), Math.max(0.1, length), 1 + 0.14 * Math.cos(now * 18));
        beamCore.position.y = CORE_Y - length * 0.5;
        beamCore.material.opacity = fade * .66 * (.92 + .08 * Math.sin(now * 12) ** 2);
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

      // A single continuous pullback. Keep the same framing through auto-release.
      const sweepU = smooth5((now-.52)/2.18);
      view.eye.lerpVectors(drawEyeStart, wideEyeEnd, sweepU);
      view.target.lerpVectors(drawTgtStart, wideTgtEnd, sweepU);
      view.target.y -= 5 * smooth(SKY.FALL, SKY.BEAM_END+.35, now);
      const warp = .12 * state.charge * (1-smooth(SKY.BREAK, SKY.IMPACT, now))
        + .32 * smooth(SKY.FALL, SKY.IMPACT, now) * (1-smooth(SKY.IMPACT, SKY.BEAM_END, now));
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

      view.k = smooth5(now/.72) * (1-smooth5((now-4.85)/2.49));

      if (now >= SKY.END - 0.02) {
        say('sigilEnd');
        finish(true);
      }
      return state;
    },
  };

  function armedOrDark(now) {
    return .78 * smooth(.08, 2.72, now) * (1-smooth(SKY.BEAM_END, SKY.END-.5, now));
  }
}
