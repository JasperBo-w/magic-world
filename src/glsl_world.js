// ═══ pmar 世界的共享 GLSL 与全局参数 ═══
export const _g = `
float sgGlyph(float id, vec2 uv) {
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return 0.0;
  float g = mod(floor(id), 32.0);
  return texture2D(tRunes, (vec2(mod(g, 8.0), 3.0 - floor(g / 8.0)) + uv) / vec2(8.0, 4.0)).r;
}
// a stroke of half-width w, d away: never thinner than can be drawn, and fainter for it instead
float sgLine(float d, float w, float px) { float ww = max(w, px * 0.75); return (1.0 - smoothstep(ww - px * 0.75, ww + px * 0.75, d)) * min(1.0, w / ww); }
// c: -1 to 1 across the circle. sides: the corners of its figure. turn: how far its parts have turned. written: 0 to 1.
float sigil(vec2 c, float sides, float turn, float written, float px) {
  float r = length(c);
  if (r > 1.0 || written <= 0.0) return 0.0;
  float a = atan(c.y, c.x), seg = 6.2832 / sides, I = 0.0;
  // the rim, and the marks of a dial in it (every eighth one longer)
  I += sgLine(abs(r - 0.972), 0.02, px) + sgLine(abs(r - 0.9), 0.006, px);
  float ta = (a + turn * 0.3) / 6.2832 * 96.0;
  I += sgLine(abs(fract(ta) - 0.5) / 96.0 * 6.2832 * r, 0.004, px) * step(0.908, r) * step(r, 0.927 + 0.022 * step(mod(floor(ta), 8.0), 0.5));
  // a band of runes
  float k1 = (a + turn) / 6.2832 * 22.0;
  I += sgGlyph(floor(k1) * 5.0 + 3.0, vec2(fract(k1) * 1.16 - 0.08, (r - 0.757) / 0.13));
  I += sgLine(abs(r - 0.742), 0.006, px);
  // a broken ring
  I += sgLine(abs(r - 0.705), 0.005, px) * step(0.36, fract((a - turn * 0.6) / 6.2832 * 30.0));
  // the figure, turning the other way: al is the angle from the nearest corner, am from the middle of the nearest side
  float a2 = a - turn * 0.7, f = floor(a2 / seg + 0.5), al = a2 - f * seg, am = a2 + seg * 0.5; am -= floor(am / seg + 0.5) * seg;
  float dR = length(r * vec2(cos(al), sin(al)) - vec2(0.66, 0.0)), clear = smoothstep(0.088, 0.1, dR) * step(r, 0.672);
  I += sgLine(abs(r * cos(am) - 0.66 * cos(seg * 0.5)), 0.006, px) * clear;
  // the star through it (with three corners: the same figure again, turned between them), and the rosette
  float star = 9.0, rose = 9.0;
  for (int j = -1; j <= 1; j++) {
    float aj = al + float(j) * seg; vec2 p = r * vec2(cos(aj), sin(aj));
    if (sides > 3.5) star = min(star, abs(p.x - 0.66 * cos(seg)) + step(seg, abs(aj)) * 9.0);
    rose = min(rose, abs(length(p - vec2(0.33, 0.0)) - 0.33));
  }
  if (sides < 3.5) star = abs(r * cos(al) - 0.66 * cos(seg * 0.5));
  I += sgLine(star, 0.005, px) * clear * 0.9 + sgLine(rose, 0.004, px) * clear * step(0.37, r) * 0.55;
  // a roundel at each corner, with its rune
  vec2 q = r * vec2(cos(al), sin(al)) - vec2(0.66, 0.0);
  I += sgLine(abs(dR - 0.088), 0.006, px) + sgGlyph(f * 7.0 + 11.0, vec2(q.y, q.x) / 0.125 + 0.5) * step(dR, 0.08);
  // within: two rings, a smaller band of runes going the other way, a small figure, and the heart
  I += sgLine(abs(r - 0.36), 0.007, px) + sgLine(abs(r - 0.335), 0.004, px) + sgLine(abs(r - 0.225), 0.005, px);
  float k2 = (a - turn * 1.3) / 6.2832 * 12.0;
  I += sgGlyph(floor(k2) * 3.0 + 17.0, vec2(fract(k2) * 1.2 - 0.1, (r - 0.238) / 0.088));
  float a3 = a + turn * 1.1 + seg * 0.5; a3 -= floor(a3 / seg + 0.5) * seg;
  I += sgLine(abs(r * cos(a3) - 0.2 * cos(seg * 0.5)), 0.005, px) * step(r, 0.205);
  I += (1.0 - smoothstep(0.035, 0.05, r)) * 1.5 + sgLine(abs(r - 0.085), 0.004, px);
  // written: the rim first, then the runes and the figure, then what is within; each drawn round by a bright point
  float zone = r > 0.89 ? 0.0 : r > 0.69 ? 1.0 : r > 0.345 ? 2.0 : 3.0, pz = clamp(written * 4.6 - zone, 0.0, 1.0), af = fract(a / 6.2832 + 0.27 * zone + 0.5);
  return I * (step(af, pz) + (1.0 - step(1.0, pz)) * step(0.001, pz) * exp(-(af - pz) * (af - pz) * 1600.0) * 2.5);
}
`;

export const Sg = `
uniform float uNow; uniform vec3 uSun; uniform vec3 uSunCol; uniform vec3 uSkyCol; uniform vec3 uHaze; uniform vec3 uHazeSun; uniform float uAirK;
uniform vec4 uWind; uniform vec4 uPush[4]; uniform vec4 uGust; uniform vec2 uGustDir; uniform float uGustTail; uniform float uLampOn; uniform vec4 uShock; uniform vec4 uHole; uniform vec4 uTwist;
uniform vec4 uLamp[4]; uniform vec3 uLampCol[4]; uniform sampler2D tTrees;
// The Cleave's seam: a thin band of hot light where its cut lies, on whatever it cut (within its stretch only).
uniform vec4 uCut; uniform vec4 uCutGlow; uniform vec4 uCutO; uniform vec4 uCutA; uniform vec4 uCutB;
vec3 cutSeam(vec3 w) {
  if (uCutGlow.x <= 0.0) return vec3(0.0);
  // (wider further off, so that it is never thinner than a line on the screen)
  vec3 v = w - uCutO.xyz; float far = length(v), wd = uCutGlow.y * (1.0 + far * 0.035);
  float d = abs(dot(w, uCut.xyz) - uCut.w);
  if (d > wd) return vec3(0.0);
  float a = atan(dot(v, uCutB.xyz), dot(v, uCutA.xyz));
  float inside = step(-0.035, a) * step(a, uCutA.w + 0.035) * step(far, uCutO.w);
  float k = 1.0 - smoothstep(wd * 0.25, wd, d);
  return mix(mix(vec3(2.4, 0.9, 0.22), vec3(3.2, 2.6, 1.6), k * k), mix(vec3(2.6, 0.12, 0.06), vec3(3.4, 0.8, 0.5), k * k), uCutGlow.z) * k * uCutGlow.x * inside;
}
// Parts of trees, which can be moved: for each, where it was grown, where it is now (and whether it has moved at all), and how it is turned. (0: no part.)
uniform sampler2D tParts; uniform sampler2D tHeight; uniform vec4 uMap; uniform mat4 uRide[16];
vec3 partTurn(float part, vec3 n) { if (part < 0.5) return n; int i = int(part + 0.5); if (texelFetch(tParts, ivec2(i, 1), 0).w < 0.5) return n; vec4 q = texelFetch(tParts, ivec2(i, 2), 0); return n + 2.0 * cross(q.xyz, cross(q.xyz, n) + q.w * n); }
vec3 partAt(float part, vec3 p) {
  if (part < 0.5) return p;
  int i = int(part + 0.5); vec4 cur = texelFetch(tParts, ivec2(i, 1), 0);
  if (cur.w < 0.5) return p;
  vec3 v = p - texelFetch(tParts, ivec2(i, 0), 0).xyz; vec4 q = texelFetch(tParts, ivec2(i, 2), 0);
  vec3 r = cur.xyz + v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v);
  // (a tree that lies is pressed against the ground: nothing of it goes under)
  if (cur.w > 1.5) r.y = max(r.y, texture2D(tHeight, (r.xz - uMap.xy) * uMap.z).r + 0.07);
  return r;
}
// how much of a part's leaves have been stripped from it (0 to 1)
float partStrip(float part) { return part < 0.5 ? 0.0 : texelFetch(tParts, ivec2(int(part + 0.5), 0), 0).w; }
float aHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float aNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(aHash(i), aHash(i + vec2(1, 0)), f.x), mix(aHash(i + vec2(0, 1)), aHash(i + vec2(1, 1)), f.x), f.y); }
float aHash3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float aNoise3(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(aHash3(i), aHash3(i + vec3(1, 0, 0)), f.x), mix(aHash3(i + vec3(0, 1, 0)), aHash3(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(aHash3(i + vec3(0, 0, 1)), aHash3(i + vec3(1, 0, 1)), f.x), mix(aHash3(i + vec3(0, 1, 1)), aHash3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
// the air between the eye and a place
vec3 air(vec3 col, vec3 world) {
  vec3 v = world - cameraPosition; float d = length(v);
  float f = (1.0 - exp(-d * uAirK)) * 0.97;
  vec3 haze = mix(uHaze, uHazeSun, pow(max(dot(v / max(d, 1e-3), uSun), 0.0), 3.0) * 0.6);
  return mix(col, haze, f);
}
// the light of whatever is burning or aglow nearby, at a place
vec3 lamps(vec3 world) {
  vec3 s = vec3(0.0);
  if (uLampOn < 0.5) return s;
  for (int i = 0; i < 4; i++) { float d = distance(world, uLamp[i].xyz) / max(uLamp[i].w, 0.001); s += uLampCol[i] * (1.0 - smoothstep(0.6, 1.0, d)) / (1.0 + 7.0 * d * d); }
  return s;
}
// a thing's colour under so much sun (0 to 1) and so much open sky (0 to 1)
vec3 lit(vec3 albedo, float sun, float sky) { return albedo * (uSunCol * sun + uSkyCol * (0.42 + 0.58 * sky)); }
`;

const Cg = `
uniform sampler2D tKind; uniform sampler2D tState;
uniform vec3 uG1; uniform vec3 uG2; uniform vec3 uG3; uniform vec3 uG4; uniform vec3 uEarth; uniform vec3 uSand; uniform vec3 uAsh; uniform vec3 uFrost;
vec2 mapUv(vec2 xz) { return (xz - uMap.xy) * uMap.z; }
// what has been done to the ground at a place (its edges are ragged: it is read a little to one side, differently everywhere)
vec4 stateAt(vec2 xz) { return texture2D(tState, mapUv(xz + vec2(sin(xz.y * 1.31 + sin(xz.x * 0.53) * 2.0), sin(xz.x * 1.17 + sin(xz.y * 0.61) * 2.0)) * 0.55 + vec2(sin(xz.y * 4.3), sin(xz.x * 3.9)) * 0.16)); }
// A seal: the circle a spell draws on the ground where it works. Rings, a three-cornered figure turning inside
// them, and runes round the rim, in light.
uniform vec4 uSeal; uniform vec3 uSealCol; uniform float uSealSides; uniform vec4 uRing[6]; uniform vec3 uRingCol[6]; uniform float uRingSides[6]; uniform sampler2D tRunes;
` + _g + `
float sealOf(vec2 xz, vec4 s, float sides) {
  if (s.w <= 0.0) return 0.0;
  vec2 q = (xz - s.xy) / s.z;
  if (dot(q, q) > 1.0) return 0.0;
  return min(sigil(q, sides, uNow * 0.45, 1.0, 0.014), 1.6) * s.w;
}
float seal(vec2 xz) { return sealOf(xz, uSeal, uSealSides); }
// the light of every circle there is at a place
vec3 sealLight(vec2 xz) { vec3 c = uSealCol * sealOf(xz, uSeal, uSealSides); for (int i = 0; i < 6; i++) c += uRingCol[i] * sealOf(xz, uRing[i], uRingSides[i]); return c; }
// the meadow's colour at a place: at the foot of its grass, and at the tips
void meadow(vec2 xz, out vec3 root, out vec3 tip) {
  float a = aNoise(xz * 0.03 + 3.0) * 0.65 + aNoise(xz * 0.09 + 31.0) * 0.35, lush = aNoise(xz * 0.07 + 17.0), dry = aNoise(xz * 0.016 + 40.0);
  tip = mix(uG1, uG2, smoothstep(0.3, 0.72, a));
  tip = mix(tip, uG3, smoothstep(0.6, 0.86, dry) * 0.45);
  tip = mix(tip, uG4, smoothstep(0.58, 0.9, lush) * 0.6);
  root = tip * vec3(0.2, 0.42, 0.5);
}
`,
    wg = `
vec3 cHash3(vec3 p) { p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6))); return fract(sin(p) * 43758.5453); }
void cells3(vec3 p, out float edge, out vec3 id, out vec3 centre) {
  vec3 n = floor(p), f = fract(p), mg = vec3(0.0), mr = vec3(0.0); float md = 8.0;
  for (int k = -1; k <= 1; k++) for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec3 g = vec3(float(i), float(j), float(k)), r = g + cHash3(n + g) - f; float d = dot(r, r);
    if (d < md) { md = d; mr = r; mg = g; }
  }
  md = 8.0;
  for (int k = -1; k <= 1; k++) for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec3 g = mg + vec3(float(i), float(j), float(k)), r = g + cHash3(n + g) - f, dr = r - mr;
    if (dot(dr, dr) > 1e-5) md = min(md, dot(0.5 * (mr + r), normalize(dr)));
  }
  edge = md; id = cHash3(n + mg + 17.0); centre = mr;
}
`;

export { Cg };

export const vg = { isVector3: true, x: -.5, y: .56, z: -.66, clone() { return { x: this.x, y: this.y, z: this.z, copy(v) { v && (this.x = v.x, this.y = v.y, this.z = v.z); return this; } }; } };

export const yg = {
        x0: -192,
        z0: -192,
        size: 384
    };
