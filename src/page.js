// How the painted world is finally seen.
//   1. shafts of sun: where the sun is in front of the eye and things stand between, light streams past them;
//   2. bright things glow a little into what is round them;
//   3. it is brought into the range a screen can show, kept rich in colour, and the corners are let fall away.
// The staff is drawn last, by itself, over everything.
import { fractureMap } from './quake.js';
import * as THREE from 'three';
import { SIGIL } from './sigil.js';

const QUAD = /* glsl */ `out vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

export function createPage(renderer, { samples = 4 } = {}) {
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  const scene = new THREE.WebGLRenderTarget(size.x, size.y, { samples, type: THREE.HalfFloatType, depthBuffer: true, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
  scene.depthTexture = new THREE.DepthTexture(size.x, size.y, THREE.UnsignedIntType);
  const skyRotation=new THREE.Matrix3();
  const print = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false,
    uniforms: { uHaki:{value:new THREE.Vector4()}, uHakiAt:{value:new THREE.Vector3(0.5,0.5,0.1)}, uSkyBasis:{value:new THREE.Matrix3()}, uOrbit: {value:new THREE.Vector4()}, uAtomicNight:{value:new THREE.Vector2()}, uGrips:{value:new THREE.Vector4()}, tFracture:{value:null}, uQuake:{value:new THREE.Vector4()}, tDrawn: { value: scene.texture }, tDepth: { value: scene.depthTexture }, uSize: { value: size.clone() }, uSunUv: { value: new THREE.Vector3() }, uSunCol: { value: new THREE.Color('#fff0d2') }, uHeat: { value: 0 }, uNova: { value: new THREE.Vector4() }, uNovaAt: { value: new THREE.Vector3(0.5, 0.5, 0.1) }, uSear: { value: new THREE.Vector4() }, uSearB: { value: new THREE.Vector4() }, uCutLine: { value: new THREE.Vector4() }, uCutFx: { value: new THREE.Vector4() }, uCutRing: { value: new THREE.Vector2() }, uCutDraw: { value: new THREE.Vector4() }, uCutWorld: { value: new THREE.Vector4() }, uCutWorldN: { value: new THREE.Vector4(0, 1, 0, 0) }, uCutInvVP: { value: new THREE.Matrix4() }, uCutCam: { value: new THREE.Vector3() }, uCutMid: { value: new THREE.Vector3(0, 0, 1) }, uCutDome: { value: new THREE.Vector2(0.5, 0.5) }, uCutStep: { value: new THREE.Vector4() }, tRunes: { value: null }, uDoom: { value: 0 }, uDoomWarm: { value: 0 }, uRewind: { value: 0 }, uWave: { value: 9 }, uInk: { value: 0 }, uWhite: { value: 0 }, uBlaze: { value: 0 }, uShock: { value: new THREE.Vector4(0.5, 0.5, 0, 0) }, uPressure: { value: new THREE.Vector4(0.5, 0.5, 0, 0) }, uHole: { value: new THREE.Vector4(0.5, 0.5, 0, 0) }, uHoleB: { value: new THREE.Vector4(0, 0, 0, 0) }, uHoleC: { value: new THREE.Vector4(0.1, 1000, 1, 1) }, uAtomic: { value: new THREE.Vector4(0.5, 0.5, 0.1, 0) }, uAtomicFx: { value: new THREE.Vector4(0, 0, 0, 0) }, uDoomCol: { value: new THREE.Vector3(0.5, 0.06, 0.05) }, uDoomKeep: { value: 0.05 }, uDust: { value: new THREE.Vector4() }, uDustB: { value: new THREE.Vector4(10, 0, 0, 8) }, uDustCam: { value: new THREE.Vector3() }, uDustInvVP: { value: new THREE.Matrix4() }, uDustNF: { value: new THREE.Vector2(0.12, 6000) } },
    vertexShader: QUAD,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform vec4 uHaki; uniform vec3 uHakiAt; uniform mat3 uSkyBasis; uniform vec4 uOrbit; uniform vec2 uAtomicNight; uniform vec4 uGrips; uniform sampler2D tFracture; uniform vec4 uQuake; uniform sampler2D tDrawn; uniform sampler2D tDepth; uniform vec2 uSize; uniform vec3 uSunUv; uniform vec3 uSunCol; uniform float uHeat; uniform vec4 uCutLine; uniform vec4 uCutFx; uniform vec2 uCutRing; uniform vec4 uCutDraw; uniform vec4 uCutWorld; uniform vec4 uCutWorldN; uniform mat4 uCutInvVP; uniform vec3 uCutCam; uniform vec3 uCutMid; uniform vec2 uCutDome; uniform vec4 uCutStep; uniform sampler2D tRunes; uniform float uDoom; uniform float uDoomWarm; uniform float uRewind; uniform float uWave; uniform float uInk; uniform float uWhite; uniform float uBlaze; uniform vec4 uShock; uniform vec4 uPressure; uniform vec4 uHole; uniform vec4 uHoleB; uniform vec4 uHoleC; uniform vec4 uAtomic; uniform vec4 uAtomicFx; uniform vec3 uDoomCol; uniform float uDoomKeep;
      in vec2 vUv;
      layout(location = 0) out vec4 outC;
      uniform vec4 uSear; uniform vec4 uSearB; uniform vec4 uNova; uniform vec3 uNovaAt;
      uniform vec4 uDust; uniform vec4 uDustB; uniform vec3 uDustCam; uniform mat4 uDustInvVP; uniform vec2 uDustNF;
      // (where a ray from o along d goes into and out of a ball of radius R about the middle: no hit, the first is past the second)
      vec2 dustBall(vec3 o, vec3 d, float R) { float b = dot(o, d), h = b * b - dot(o, o) + R * R; if (h < 0.0) return vec2(1e9, -1e9); h = sqrt(h); return vec2(-b - h, -b + h); }
      float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float sn2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
      ${SIGIL}
      // The sky rotates with the view, never with screen coordinates.
      float galacticDust(vec2 p) {
        float n=0., a=.51;
        for(int i=0;i<6;i++){
          n+=a*sn2(p);
          p=mat2(1.64,1.23,-1.23,1.64)*p+vec2(17.4,3.7);
          a*=.5;
        }
        return n;
      }
      vec3 stellarLayer(vec2 uv,float cells,float density,float size,float time){
        vec2 grid=uv*cells, id=floor(grid);
        if(hash(id+32.)>density)return vec3(0.);
        vec2 d=fract(grid)-.16-.68*vec2(hash(id+5.),hash(id-17.));
        float r=length(d)/size, temp=hash(id+77.);
        vec3 tint=mix(vec3(.37,.63,1.),vec3(1.,.96,.91),smoothstep(.12,.75,temp));
        tint=mix(tint,vec3(1.,.55,.24),smoothstep(.77,1.,temp));
        float light=exp(-r*r);
        if(cells<45.){
          light+=.105*exp(-r*.45)+.13*exp(-min(abs(d.x),abs(d.y))*90.-r*.32);
          light*=1.+.12*sin(time*2.+temp*96.);
        }
        return tint*light*(.26+1.65*pow(hash(id+11.),3.));
      }
      // The rim of the game's own circle, as every spell writes it (sigil.js): its two rings with the marks of a dial
      // between them, its band of runes, and its broken ring. c: across the circle; r: how far out (it lies from 0.69 to 1).
      float sgBand(vec2 c, float r, float turn, float px, float rim) {
        float a = atan(c.y, c.x), I = sgLine(abs(r - 0.972), rim, px) + sgLine(abs(r - 0.9), 0.006, px);
        float ta = (a + turn * 0.3) / 6.2832 * 96.0;
        I += sgLine(abs(fract(ta) - 0.5) / 96.0 * 6.2832 * r, 0.004, px) * step(0.908, r) * step(r, 0.927 + 0.022 * step(mod(floor(ta), 8.0), 0.5));
        float k1 = (a + turn) / 6.2832 * 22.0;
        I += sgGlyph(floor(k1) * 5.0 + 3.0, vec2(fract(k1) * 1.16 - 0.08, (r - 0.757) / 0.13));
        I += sgLine(abs(r - 0.742), 0.006, px);
        I += sgLine(abs(r - 0.705), 0.005, px) * step(0.36, fract((a - turn * 0.6) / 6.2832 * 30.0));
        return I;
      }
      float vnoise(float x) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(hash(vec2(i, 1.7)), hash(vec2(i + 1.0, 1.7)), f); }
      // The Cleave's rings lie in the world, round the middle of the cut, each in a sheet of its own (N: which way
      // that sheet faces): where the ray through a point of the view meets it, and how far that is from the middle
      // (1e4: it does not).
      float cutR(vec2 uv, vec3 N, out vec3 P) {
        vec4 q = uCutInvVP * vec4(uv * 2.0 - 1.0, 1.0, 1.0); vec3 dir = normalize(q.xyz / q.w - uCutCam);
        float dn = dot(dir, N); P = vec3(0.0);
        if (abs(dn) < 1e-5) return 1e4;
        float t = dot(uCutWorld.xyz - uCutCam, N) / dn;
        if (t <= 0.0) return 1e4;
        P = uCutCam + dir * t; return length(P - uCutWorld.xyz);
      }
      void main() {
        // a blast's ring in the air bends what is seen through it, and splits its colours a little
        vec2 at = vUv, asp0 = vec2(uSize.x / uSize.y, 1.0), sd = (vUv - uShock.xy) * asp0; float sl = length(sd), bend = 0.0;
        if (uShock.w > 0.0) { float so = (sl - uShock.z) / (0.02 + uShock.z * 0.08); bend = exp(-so * so) * uShock.w; at -= (sd / max(sl, 1e-4)) / asp0 * bend * 0.035; }
        // Red: compressed air pushes outward around the charge without opening a singularity.
        vec2 pq = (vUv - uPressure.xy) * asp0;
        float pr = length(pq), prad = max(uPressure.z, 0.004);
        float pN = pr / prad;
        float pRim = exp(-pow((pr - prad) / max(prad * 0.12, 0.0035), 2.0));
        float pCore = 1.0 - smoothstep(0.28, 0.96, pN);
        if (uPressure.w > 0.0 && pN < 3.4) {
          float pRipple = sin(pN * 20.0) * 0.012 + sin(pN * 47.0) * 0.004;
          at += (pq / max(pr, 1e-4)) / asp0 * prad * uPressure.w * (pRim * 0.12 - pCore * 0.055 + pRipple * pCore);
          at = clamp(at, vec2(0.001), vec2(0.999));
        }
        if (uNova.x > 2.5 && uNova.x < 3.5) { float nj = floor(uNova.z); at += (vec2(hash(vec2(nj, 11.0)), hash(vec2(nj, 12.0))) - 0.5) * vec2(0.02, 0.015); at = 0.5 + (at - 0.5) * (1.0 - 0.04 * hash(vec2(nj, 13.0))); at = clamp(at, vec2(0.001), vec2(0.999)); }
        // Zenith's heat: the air wavers, a little everywhere and hard about the sun itself, rising as it goes (what is in the hand is left still)
        if (uSear.w > 0.0 && textureLod(tDepth, vUv, 0.0).r > 0.011) {
          vec2 hp = vUv * asp0; float ht = uSearB.x;
          float hn = exp(-length((vUv - uSear.xy) * asp0) / max(uSear.z * 2.4, 0.06)) * uSearB.z;
          float ha = uSear.w * (0.0014 + 0.008 * hn);
          at += vec2(sn2(vec2(hp.x * 34.0, hp.y * 21.0 - ht * 2.6)) - 0.5, sn2(vec2(hp.x * 27.0 + 9.0, hp.y * 16.0 - ht * 3.4)) - 0.5) * ha * 2.0 / asp0;
          at = clamp(at, vec2(0.001), vec2(0.999));
        }
        // A singularity. It has no light of its own: it is seen by what it does to the light from behind it, which is
        // bent round it (what is seen at an angle from it comes from nearer it, and close in, from its other side).
        // What stands nearer the eye than it does is left alone.
        vec2 hd = (vUv - uHole.xy) * asp0; float hl = length(hd), hdep = textureLod(tDepth, vUv, 0.0).r, hback = uHole.w > 0.0 ? step(uHoleB.y, hdep) : 0.0, hworld = uHole.w > 0.0 ? step(0.011, hdep) : 0.0;
        // (what is nearer the eye than it is left alone, its own disc where that crosses in front of it too; and from there back the bending comes on by degrees, so that there is no seam)
        vec2 skyP=vec2(10.);
        vec3 skyRay=vec3(0.);
        if (uHoleB.w < -.5 && uHole.w > 0.) {
          // Ray in a fixed celestial frame. Resolve near silhouettes before bending the sky.
          vec3 ray=normalize(uSkyBasis*vec3((vUv-.5)*asp0*uOrbit.x,-1.));
          skyRay=ray;
          hback=step(uHoleB.y,hdep)*step(.01,ray.z);
          skyP=ray.xy/(max(.01,ray.z)*max(.0001,uHoleB.x));
          float sr=length(skyP);
          if(hback>.5 && ray.z>.27 && sr<5. && sr>1.){
            vec2 q=clamp(at-hd/asp0*(.71*uHole.w*(1.-smoothstep(1.2,5.,sr))/(sr*sr)),vec2(.001),vec2(.999));
            if(textureLod(tDepth,q,0.).r>=uHoleB.y)at=q;
          }
        } else if (hworld > 0.5 && uHoleB.w > 0.5) {
          // Sample farther out to compress the background towards Blue.
          // Keep the core intact and never paint the singularity mask on Purple.
          float x = hl / max(.001, uHole.z);
          float annulus = smoothstep(.55,1.25,x) * (1. - smoothstep(1.25,4.5,x));
          float bendField = annulus * uHole.w * (uHoleB.w < 1.5 ? .31 : .10);
          at = clamp(at + (hd + vec2(-hd.y,hd.x)*.24) * bendField / asp0,vec2(.001),vec2(.999));
        } else if (hworld > 0.5 && hl > uHoleB.x) {
          float fall = 1.0 - smoothstep(uHole.z * 1.5, uHole.z * 6.0, hl);
          float hz = uHoleC.x * uHoleC.y / (uHoleC.y - hdep * (uHoleC.y - uHoleC.x)), hw = smoothstep(uHoleC.w - 2.4 * uHoleC.z, uHoleC.w + 0.3 * uHoleC.z, hz);
          at = clamp(uHole.xy + hd * (1.0 - (uHole.z * uHole.z) / (hl * hl) * fall * uHole.w * hw) / asp0, vec2(0.001), vec2(0.999));
        }
        // Conqueror's Haki: concentric anime air-pressure shock ripples + radial chromatic pull
        vec2 hkQ = (vUv - uHakiAt.xy) * asp0;
        float hkR = max(length(hkQ), 1e-4);
        float hkWarp = 0.0;
        if (uHaki.x > 0.002) {
          float wavePos = uHaki.y * 1.35;
          float ring1 = exp(-pow((hkR - wavePos) / 0.075, 2.0));
          float ring2 = exp(-pow((hkR - max(0.0, wavePos - 0.24)) / 0.095, 2.0)) * 0.72;
          float ripple = sin(hkR * 36.0 - uHaki.z * 26.0) * (ring1 + ring2 * 0.6) * uHaki.x * step(0.005, uHaki.y);
          hkWarp = (ring1 * 0.024 + ring2 * 0.014 + ripple * 0.007) * uHaki.x;
          at -= (hkQ / hkR) / asp0 * hkWarp;
        }
        // I AM ATOMIC: the air is bent toward a compressed centre, then torn outward by the release.
        vec2 aq = (vUv - uAtomic.xy) * asp0;
        float ar = max(length(aq), 1e-4);
        float aRad = max(uAtomic.z, 0.008);
        float aCore = exp(-pow((ar - aRad * 0.28) / max(aRad * 0.34, 0.01), 2.0));
        float aRim = exp(-pow((ar - aRad) / max(aRad * 0.11, 0.008), 2.0));
        float aWave = sin(ar * 54.0 - uAtomicFx.x * 11.0 + aRim * 4.0);
        if (uAtomic.w > 0.0) at += (aq / ar) / asp0 * (aWave * aCore + aRim * sin(uAtomicFx.x * 19.0)) * uAtomicFx.y * 0.018;
        vec2 fissure=vec2(0.);
        if(uQuake.y>0.){
          float pull=uQuake.z;
          vec2 uv=vUv;
          float side=sign(uv.x-.5);
          float releaseMix=smoothstep(0.,.16,uQuake.w);
          float middleX=mix((uGrips.x+uGrips.z)*.5,.5,releaseMix);
          vec2 grip=uv.x<middleX ? uGrips.xy : uGrips.zw;
          vec2 normalGrip=vec2(uv.x<middleX ? .2637 : .7363,.5295);
          vec2 endGrip=vec2(.5+side*(.24+.12*pull),.55-.06*pull);
          uv=normalGrip+(uv-mix(grip,endGrip,releaseMix));
          vec3 plate=texture2D(tFracture,clamp(uv,0.,1.)).rgb;
          float r=length((uv-normalGrip)*vec2(1.778,1.));
          float mask=(1.-smoothstep(uQuake.x*.48,uQuake.x,r))*uQuake.y;
          fissure=plate.rg*mask;
          at+=(plate.b-.5)*mask*vec2(.023,.018+.035*pull);
          at=.5+(at-.5)*(1.-.115*pull);
        }
        at = clamp(at, vec2(0.002), vec2(0.998));
        // The Cleave's line on the screen: how far from it this is (in heights of the view), and how far along it
        vec2 cA = uCutLine.xy, cAB = (uCutLine.zw - uCutLine.xy) * asp0, cP = (vUv - cA) * asp0;
        float cH = clamp(dot(cP, cAB) / max(dot(cAB, cAB), 1e-6), 0.0, 1.0); vec2 cOff = cP - cAB * cH; float cD = length(cOff), cRing = 0.0;
        // After the cut: rings go out in the cut's own sheet, round its middle (the sheet is tipped a little, so that
        // the eye is just over it and sees them: flat rings hugging the cut, then great arcs as they come at the eye,
        // and far out, lines along the cut itself). First dark rings, thin, several, broken, at their own speeds;
        // through them a thick shell of glass that bends all that is seen through it and splits its colours; it is
        // past the eye in a tenth of a second, and the thin rings trail after it.
        float cutGold = 0.0, cutBand = 0.0, cutWave = 0.0, cGap = 0.0, domeRim = 0.0, domeIn = 0.0, cutSplitK = 0.16; vec2 cutDisp = vec2(0.0);
        // The cut itself is a sheet through the eye, seen as a line. The rings are ON it: each lies in a sheet through
        // the line of the cut where that crosses what was struck, turned a little about that line, some one way and some
        // the other (as rings round a planet seen nearly from their own level, each at its own slant). So together
        // they straddle the cut, the flattest of them all but lying along it, and they have a thickness to be seen by.
        if (uCutWorld.w > 0.0) {
          float age = uCutWorld.w, ce = 0.003, Dd = max(uCutStep.z, 6.0);
          // (they are there all at once, large enough to be read, and for three frames all but still: only then do
          // they burst outward, and the shell of glass with them. Seen moving from the first, they were not seen.)
          float cHold = 0.1, bu = max(age - cHold, 0.0), pop = 1.0 + 0.07 * min(age / cHold, 1.0);
          vec3 kN = uCutWorldN.xyz, kM = uCutMid, kA = normalize(cross(kN, kM));
          // (they are out in the world, not on the glass of the eye: whatever stands nearer than they do hides them)
          vec4 qf = uCutInvVP * vec4(0.0, 0.0, 1.0, 1.0); vec3 fwd = normalize(qf.xyz / qf.w - uCutCam);
          float sz0 = textureLod(tDepth, vUv, 0.0).r, sz = 0.12 * uCutDraw.w / (uCutDraw.w - sz0 * (uCutDraw.w - 0.12));
          // The shock itself: a ball of glass that swells from the middle of the cut. Seen from outside it is a lens:
          // all that is seen through it is drawn larger, and pinched hard round its edge, with facets radiating in it
          // and its colours parted; it takes in whoever stands before the eye as well as what is behind. When it has
          // passed over the eye the whole picture shudders, two or three times, its colours parting toward its edges,
          // and is still.
          if (bu > 0.0001) {
            vec3 toC = uCutWorld.xyz - uCutCam; float dist = max(length(toC), 0.5); vec3 dC = toC / dist;
            vec4 q0 = uCutInvVP * vec4(vUv * 2.0 - 1.0, 1.0, 1.0); vec3 dir = normalize(q0.xyz / q0.w - uCutCam);
            float Rs = Dd * (0.3 + 7.5 * bu);
            vec2 dv = (vUv - uCutDome) * asp0; float dl = max(length(dv), 1e-4); vec2 dn = dv / dl / asp0;
            if (Rs < dist) {
              float sa = Rs / dist, ct = dot(dir, dC), rho = ct > 0.0 ? sqrt(max(1.0 - ct * ct, 0.0)) / sa : 9.0;
              if (rho < 1.0) {
                // (as it comes to fill the view its middle is drawn less large, or the whole picture would leap)
                float m0 = mix(0.58, 0.86, smoothstep(0.45, 1.0, sa)), m = m0 + (1.0 - m0) * rho * rho;
                float facet = (vnoise(atan(dv.y, dv.x) * 9.0 + 3.0) - 0.5) * 0.36 * rho * (1.0 - rho);
                float rim = smoothstep(0.76, 0.96, rho) * (1.0 - smoothstep(0.96, 1.0, rho));
                cutDisp = (vUv - uCutDome) * (1.0 - m) + dn * (facet * 0.12 - rim * 0.05);
                cutWave = 0.3 + 0.7 * rim; cutSplitK = 0.05 + 0.3 * rim;
                domeRim = smoothstep(0.93, 0.985, rho) * (1.0 - smoothstep(0.985, 1.0, rho)) * 0.5;
                domeIn = 1.0 - rho * rho;
              } else cutDisp = -dn * 0.012 * exp(-(rho - 1.0) * 9.0);
            } else {
              float tw = bu - max((dist / Dd - 0.3) / 7.5, 0.0), k = exp(-tw * 15.0);
              if (k > 0.01) { cutDisp = dn * 0.022 * k * sin(dl * 24.0 - tw * 90.0); cutWave = k * (0.35 + 1.3 * smoothstep(0.15, 0.9, dl)); cutSplitK = 0.1 + 0.5 * smoothstep(0.25, 0.9, dl); }
            }
            // (never so far as to look off the edge of the picture: there it is turned back, as in a mirror)
            at -= cutDisp; at = 1.0 - abs(1.0 - abs(at));
          }
          // three of the circle's rims, one inside another, turning against each other, each going out at its own
          // speed and each at its own slant about the cut: one over the line, one under it, one all but on it
          for (int i = 0; i < 3; i++) {
            float fi = float(i), tip = i == 0 ? 0.2 : i == 1 ? -0.13 : 0.06;
            vec3 Ni = normalize(kN * cos(tip) - kM * sin(tip)), P0, P1, P2;
            float r0 = cutR(vUv, Ni, P0), r1 = cutR(vUv + vec2(ce, 0.0), Ni, P1), r2 = cutR(vUv + vec2(0.0, ce), Ni, P2);
            if (r0 > 1e3 || r1 > 1e3 || r2 > 1e3) continue;
            float Ri = Dd * ((0.52 - 0.12 * fi) * pop + (7.4 - 2.2 * fi) * bu), rn = r0 / Ri;
            if (rn < 0.6 || rn > 1.03) continue;
            float gl = max(length(vec2(r1 - r0, r2 - r0)) / ce, 1e-4), rz = dot(P0 - uCutCam, fwd), seen = smoothstep(rz - 0.9, rz - 0.15, sz);
            vec3 rel = P0 - uCutWorld.xyz; vec2 cc = vec2(dot(rel, kA), dot(rel, cross(Ni, kA)));
            float fadeI = smoothstep(0.0, 0.012, age) * (1.0 - smoothstep(0.85, 2.3, Ri / Dd)) * (1.0 - smoothstep(0.2, 0.4, bu)) * seen;
            cutGold = max(cutGold, sgBand(cc / Ri, rn, (age * 5.0 + fi * 2.1) * (i == 1 ? -1.0 : 1.0), gl / (uSize.y * Ri), 0.008) * fadeI * 0.92);
            // (a band of shade under each, broad, and broader for the outermost: ink laid on with the flat of the brush)
            cutBand = max(cutBand, smoothstep(0.6, 0.7, rn) * (1.0 - smoothstep(0.99, 1.03, rn)) * fadeI * (i == 0 ? 0.95 : 0.7));
          }
          // and thin rings of light after them, broken, close about the cut on either side of it: far out they lie along it
          for (int i = 0; i < 5; i++) {
            float fi = float(i), h1 = hash(vec2(fi, 9.0)), h2 = hash(vec2(fi, 4.0));
            float tip = i == 0 ? 0.035 : i == 1 ? -0.06 : i == 2 ? 0.095 : i == 3 ? -0.028 : 0.15;
            vec3 Ni = normalize(kN * cos(tip) - kM * sin(tip)), P0, P1, P2;
            float r0 = cutR(vUv, Ni, P0), r1 = cutR(vUv + vec2(ce, 0.0), Ni, P1), r2 = cutR(vUv + vec2(0.0, ce), Ni, P2);
            if (r0 > 1e3 || r1 > 1e3 || r2 > 1e3) continue;
            float gl = max(length(vec2(r1 - r0, r2 - r0)) / ce, 1e-4), rz = dot(P0 - uCutCam, fwd), seen = smoothstep(rz - 0.9, rz - 0.15, sz);
            vec3 rel = P0 - uCutWorld.xyz; float ang = atan(dot(rel, cross(Ni, kA)), dot(rel, kA));
            float Ri = Dd * ((0.2 + 0.085 * fi) * pop + (8.6 - 1.5 * fi) * (0.85 + 0.3 * h1) * bu);
            float px = abs(r0 - Ri) / gl, wpx = (0.001 + 0.0018 * h2) * (0.5 + 1.0 * vnoise(ang * (3.0 + fi) + fi * 13.0));
            float gate = smoothstep(0.3, 0.5, vnoise(ang * (1.3 + 0.45 * fi) + fi * 7.3 + age * 2.0));
            float fadeI = smoothstep(0.0, 0.012, age) * (1.0 - smoothstep(1.5, 3.4, Ri / Dd)) * (1.0 - smoothstep(0.2, 0.42, bu)) * seen;
            cutGold = max(cutGold, exp(-(px * px) / (wpx * wpx)) * gate * fadeI * 0.8);
          }
        }
        // While it is aimed and drawn the eye is held on the middle of the view: the view opens wide, as through a
        // wide lens, and toward its edges goes dark and soft, its colours parting. (Dark, not pale: the world is
        // bright, and it is the dark that makes the middle shine.)
        float cFocus = uCutDraw.x, cR = length((vUv - 0.5) * asp0), cEdge = smoothstep(0.26, 0.92, cR), cLens = cFocus * 0.3;
        if (abs(cLens) > 0.001) { vec2 lq = (at - 0.5) * asp0; float lr = dot(lq, lq); at = 0.5 + lq * (1.0 - cLens * lr) / (1.0 + cLens * 0.25) / asp0; }
        // The instant: the picture itself is cut. What lies to either side of the line is moved along it, opposite ways,
        // and a little apart, and light stands in the gap. (Less beyond the ends of the stroke, and nothing far past them.)
        // (It is shown as it will happen: what is above the cut is lifted off it, by about as much as it will really
        // have risen by then, and what is below stays; only within the stroke's own length; and only what the cut can
        // reach, so the sky, and whoever stands before the eye, are left whole.)
        if (uCutStep.w > 0.0) {
          vec2 ld = normalize(cAB + vec2(1e-5)), ln = vec2(-ld.y, ld.x) * uCutDraw.z;
          float sd = dot(cP, ln), hh = dot(cP, ld) / max(length(cAB), 1e-4), win = 1.0 - smoothstep(0.0, 0.1, max(-hh, hh - 1.0));
          float dz = textureLod(tDepth, vUv, 0.0).r, zz = 0.12 * uCutDraw.w / (uCutDraw.w - dz * (uCutDraw.w - 0.12));
          float lift = 0.024 * uCutStep.w * win * smoothstep(4.5, 6.5, zz) * (1.0 - smoothstep(85.0, 95.0, zz));
          if (sd > 0.0 && lift > 0.0002) { at -= (ln * lift + ld * lift * 0.15) / asp0; cGap = 1.0 - smoothstep(lift * 0.7, lift, sd); }
        }
        // (in the dark of the instant the picture itself is knocked about: each beat it is somewhere else, and a
        // little nearer or further)
        if (uCutFx.x > 2.5 && uCutFx.x < 3.5) { float jf = floor(uCutStep.x); at += (vec2(hash(vec2(jf, 1.0)), hash(vec2(jf, 2.0))) - 0.5) * vec2(0.016, 0.012); at = 0.5 + (at - 0.5) * (1.0 - 0.03 * hash(vec2(jf, 3.0))); }
        at = clamp(at, vec2(0.002), vec2(0.998));
        float cLod = cEdge * cFocus * 2.4;
        vec3 c = textureLod(tDrawn, at, cLod).rgb;
        // (the colours part toward the edge of the view: as it is aimed, and as it comes back from the instant)
        float cSplit = uCutFx.w + cFocus * cEdge * 2.6;
        if (cSplit > 0.0) { vec2 fo = (vUv - 0.5) * min(cSplit, 2.6) * 0.009; c.r = textureLod(tDrawn, clamp(at + fo, vec2(0.002), vec2(0.998)), cLod).r; c.b = textureLod(tDrawn, clamp(at - fo, vec2(0.002), vec2(0.998)), cLod).b; }
        if (cFocus > 0.0) { float cl = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(c, vec3(cl), cEdge * cFocus * 0.35) * (1.0 - cFocus * 0.86 * pow(cEdge, 1.25)); c *= 1.0 + 0.1 * cFocus * (1.0 - cEdge); }
        if (abs(cutWave) > 0.002) {
          c.r = textureLod(tDrawn, clamp(1.0 - abs(1.0 - abs(at - cutDisp * cutSplitK)), vec2(0.002), vec2(0.998)), 0.0).r;
          c.b = textureLod(tDrawn, clamp(1.0 - abs(1.0 - abs(at + cutDisp * cutSplitK)), vec2(0.002), vec2(0.998)), 0.0).b;
          c += (0.5 + 0.5 * cos(6.2832 * (cutWave * 1.6 + vec3(0.0, 0.33, 0.67)))) * abs(cutWave) * 0.07;
        }
        // (the ball of glass: a little light held in it, and a bright line round its edge)
        if (domeIn + domeRim > 0.0) c = c * (1.0 + 0.1 * domeIn) + vec3(1.0, 0.96, 0.86) * domeRim;
        // (and for a moment after, the day is pale, as if the light had been knocked out of it)
        if (uCutWorldN.w > 0.0) { float hl = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(c, vec3(hl) * 1.1 + vec3(0.24, 0.2, 0.12), uCutWorldN.w * 0.3); }
        // Gather's shock (gather.js): not a skin but a thickness of dust, as a great blast raises: a ball of it that
        // swells from the place, thickest just behind its front and thinning for many metres behind that, thick along
        // the ground it has torn up and thin overhead. It is looked through as far as whatever stands in the view, so
        // it is in front of what is beyond it and behind what is nearer; and whoever it goes over is inside it.
        if (uDust.w > 0.0) {
          vec4 dq = uDustInvVP * vec4(vUv * 2.0 - 1.0, 1.0, 1.0); vec3 dd = normalize(dq.xyz / dq.w - uDustCam);
          vec4 df = uDustInvVP * vec4(0.0, 0.0, 1.0, 1.0); vec3 dfw = normalize(df.xyz / df.w - uDustCam);
          float ddep = textureLod(tDepth, vUv, 0.0).r, dzz = uDustNF.x * uDustNF.y / (uDustNF.y - ddep * (uDustNF.y - uDustNF.x)), tEnd = dzz / max(dot(dd, dfw), 0.05);
          vec3 oo = uDustCam - uDust.xyz; float Rw = uDust.w, Tk = uDustB.x;
          vec2 so = dustBall(oo, dd, Rw), si = dustBall(oo, dd, max(Rw - Tk, 0.01));
          float od = 0.0, pale = 0.0, jit = hash(gl_FragCoord.xy + 7.0);
          for (int seg = 0; seg < 2; seg++) {
            if (seg == 1 && si.x >= si.y) break;
            float a0 = seg == 0 ? max(so.x, 0.0) : max(si.y, 0.0), a1 = min(seg == 0 ? (si.x < si.y ? si.x : so.y) : so.y, tEnd);
            if (a1 <= a0) continue;
            // (looked at closely where it is thick, which is just behind its front: the steps along the way are
            // short at whichever end of this stretch is nearer the front, and longer and longer away from it)
            float len = a1 - a0; bool atA = length(oo + dd * a0) > length(oo + dd * a1);
            for (int i = 0; i < 9; i++) {
              float ua = float(i) / 9.0, ub = float(i + 1) / 9.0, um = (float(i) + jit) / 9.0, st = len * (ub * ub - ua * ua), tq = len * um * um;
              vec3 pp = oo + dd * (atA ? a0 + tq : a1 - tq); float rr = max(length(pp), 0.01), sb = Rw - rr;
              float dn = smoothstep(0.0, 0.9, sb) * exp(-sb / (Tk * 0.4));
              // (not even: it is torn, in streaks that lie along the way it goes)
              dn *= 0.35 + 0.65 * (vnoise(pp.x / rr * 13.0 + sb * 0.2) + vnoise(pp.z / rr * 13.0 - sb * 0.16 + 5.0)) * (0.6 + 0.6 * vnoise(pp.y * 0.45 + pp.x / rr * 37.0));
              dn *= 0.22 + 0.78 * exp(-max(pp.y + uDust.y - uDustB.z, 0.0) / uDustB.w);
              od += dn * st; pale += dn * st * exp(-sb / 2.2);
            }
          }
          float cover = 1.0 - exp(-od * uDustB.y);
          vec3 dustC = mix(vec3(0.5, 0.41, 0.3), vec3(0.93, 0.88, 0.78), clamp(pale / max(od, 1e-3), 0.0, 1.0) * 0.7);
          c = mix(c, dustC * (0.9 + 0.25 * jit), cover * 0.98);
        }
        // time wound back: the colours part, more toward the edge of the view, and the picture is drawn out along the way to its middle
        if (uRewind > 0.0) {
          vec2 rd = at - 0.5, off = rd * length(rd * asp0) * 0.03 * uRewind; vec3 acc = vec3(0.0);
          for (int i = 0; i < 4; i++) { float k = float(i) / 3.0; acc += vec3(textureLod(tDrawn, at - off * (0.5 + k), 0.0).r, textureLod(tDrawn, at - off * k * 0.5, 0.0).g, textureLod(tDrawn, at + off * (0.4 + k), 0.0).b); }
          c = mix(c, acc * 0.25, min(1.0, uRewind * 1.4));
        }
        // (and all that is seen is drawn out toward it)
        if (uHoleB.z > 0.0 && hworld > 0.5) { float localPull = uHoleB.w < 0.5 ? 1.0 : 1.0 - smoothstep(1.5, 5.0, hl / max(.001, uHole.z)); vec2 to = (uHole.xy - at) * uHoleB.z * localPull; vec3 acc = c; float got = 1.0, hj = hash(gl_FragCoord.xy + 3.0); for (int i = 0; i < 10; i++) { vec2 q = at + to * (float(i) + hj) * 0.1; float back = step(0.011, textureLod(tDepth, q, 0.0).r); acc += textureLod(tDrawn, q, 0.0).rgb * back; got += back; } c = acc / got; }
        if (bend > 0.01) c.r = textureLod(tDrawn, at - (sd / max(sl, 1e-4)) / asp0 * bend * 0.012, 0.0).r;
        if (hkWarp > 0.001) {
          vec2 hOff = (hkQ / hkR) / asp0 * hkWarp * 0.55;
          c.r = textureLod(tDrawn, clamp(at - hOff, vec2(0.002), vec2(0.998)), 0.0).r;
          c.b = textureLod(tDrawn, clamp(at + hOff, vec2(0.002), vec2(0.998)), 0.0).b;
        }
        // --- shafts of sun ---
        if (uSunUv.z > 0.0) {
          vec2 asp = vec2(uSize.x / uSize.y, 1.0), to = uSunUv.xy - vUv;
          float acc = 0.0, j = hash(gl_FragCoord.xy);
          for (int i = 0; i < 24; i++) {
            vec2 uv = vUv + to * ((float(i) + j) / 24.0);
            if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) continue;
            // (open sky, near the sun: light comes from there)
            acc += step(0.9999999, textureLod(tDepth, uv, 0.0).r) * exp(-length((uv - uSunUv.xy) * asp) * 3.2);
          }
          c += uSunCol * (acc / 24.0) * uSunUv.z * 0.5;
        }
        c += vec3(.16,1.12,1.76)*fissure.y + vec3(2.6,3.1,3.2)*fissure.x;
        // --- glow ---
        vec3 glow = vec3(0.0);
        for (int i = 2; i <= 6; i++) glow += max(textureLod(tDrawn, vUv, float(i)).rgb - 0.95, 0.0) * (i < 4 ? 0.14 : 0.22);
        c += glow * (0.55 + 0.3 * uHeat);
        c += vec3(3.2, 0.14, 0.045) * pRim * uPressure.w * 0.24;
        c += vec3(3.0, 1.45, 1.2) * pCore * uPressure.w * 0.045;
        // the hole itself: nothing; with the last light that gets round it as a thin bright ring at its edge
        if (hback > 0.5 && uHoleB.w == 0.0) {
          float hpx = 1.5 / uSize.y, ho = (hl - uHoleB.x * 1.07) / (uHoleB.x * 0.04 + hpx);
          c *= smoothstep(uHoleB.x - hpx, uHoleB.x + hpx, hl);
          c += (vec3(3.4, 2.9, 2.4) * exp(-ho * ho) + vec3(0.45, 0.25, 1.0) * exp(-max(hl - uHoleB.x, 0.0) / (uHoleB.x * 0.7)) * 0.3 * step(uHoleB.x, hl)) * uHole.w;
        }
        // by a fire everything is seen a little through its light
        // (the eye closes down for it: all else is darker and redder, and the fire itself still white)
        c *= mix(vec3(1.0), vec3(0.76, 0.6, 0.52), uHeat);
        // a great spell being gathered: the day goes dark and red, and only what burns keeps its light
        float dl = dot(c, vec3(0.2126, 0.7152, 0.0722));
        // (stopped time drains the colour from everything but what is warm: fire, embers and red flowers keep theirs)
        float warm = uDoomWarm * smoothstep(0.25, 0.6, (c.r - c.b) / max(c.r, 0.001)) * smoothstep(0.0, 0.25, (c.r - c.g) / max(c.r, 0.001)) * smoothstep(0.015, 0.06, c.r);
        c = mix(c, dl * uDoomCol + c * uDoomKeep, uDoom * (1.0 - smoothstep(1.5, 3.0, dl)) * (1.0 - 0.9 * warm) * (uWave > 8.0 ? 1.0 : 1.0 - smoothstep(uWave - 0.2, uWave, length((vUv - 0.5) * asp0))));
        // Extinguish the solar bloom behind the disk without dimming near debris.
        if(uHoleB.w<-.5 && uHole.w>0. && hdep>=uHoleB.y){
          // Stars are anchored to sky directions. Leave a lightless gulf around the horizon.
          float dist=length(skyP);
          float outer=smoothstep(1.75,3.65,dist);
          vec2 coords=vec2(atan(skyRay.x,skyRay.z),asin(clamp(skyRay.y,-1.,1.)));
          // A tilted galactic plane with a broken dust rift and a field of faint suns.
          vec2 plane=mat2(.858,-.514,.514,.858)*skyRay.xy;
          vec2 cloudUV=plane*vec2(4.,8.)+skyRay.z*vec2(2.,5.);
          float clouds=galacticDust(cloudUV);
          float dust=galacticDust(cloudUV*2.7+vec2(4.,-9.)+clouds);
          float latitude=plane.y+.135*(clouds-.5)+.055*(dust-.5);
          float band=exp(-abs(latitude)*7.);
          float lane=exp(-abs(latitude+.045*(dust-.48))*37.);
          float lit=band*smoothstep(.19,.82,clouds*.62+dust*.38)*(1.-.91*lane);
          vec3 gas=mix(vec3(.083,.045,.21),vec3(.035,.16,.32),smoothstep(.24,.69,clouds));
          gas=mix(gas,vec3(.29,.085,.18),smoothstep(.47,.86,dust));
          vec3 space=vec3(.00028,.00045,.0012)+outer*(vec3(.001,.002,.006)+gas*lit
            +vec3(.018,.009,.045)*smoothstep(.3,.75,clouds)*(1.-lane));
          space+=outer*(stellarLayer(coords,286.,.009+.13*lit,.29,uOrbit.w)*(.21+lit)
            +stellarLayer(coords,109.,.026,.166,uOrbit.w)*.86
            +stellarLayer(coords,27.,.019,.056,uOrbit.w)*2.4);
          // Keep a cool atmospheric horizon below the void for distance cues.
          float elevation=dot(skyRay.yz,uOrbit.yz);
          float haze=1.-smoothstep(.02,.42,elevation);
          space+=vec3(.024,.052,.097)*haze*haze*outer;
          c=mix(c,space,uHole.w);

        }
        // Singularity only. Approximate the two bent images of the far disk
        // and the direct near-side image in the projected orbital plane.
        if (uHoleB.w < -.5 && hback > .5 && length(skyP) < 5.) {
          float rad = max(.0001,uHoleB.x);
          vec2 p=mat2(.997,.077,-.077,.997)*skyP;
          float r=length(p), px=uOrbit.x/(uSize.y*rad);
          float inc=.094;
          float mu = p.y/max(r,.001);
          float arc = max(0.,r-1.025)/(.095 + max(mu,0.)*.34 + max(-mu,0.)*.13);
          float direct = length(vec2(p.x,(p.y+.058)/inc));
          float a = atan(p.y,p.x+.00001);
          float beam = clamp(1.-.48*p.x/max(1.,r),.48,1.5);
          vec3 hot = mix(vec3(1.,.31,.055),vec3(1.,.86,.61),smoothstep(.52,1.5,beam));
          vec3 flux = vec3(0.);
          for (int i=0;i<2;i++) {
            float d = i==0 ? arc : (direct-1.16)*.69;
            if (d < 0. || d > 2.5) continue;
            float az = (i==0 ? a : atan(p.y/inc,p.x+.00001)) - 2.3*uOrbit.w/pow(1.+d,1.5);
            vec2 dir = vec2(cos(az),sin(az));
            float lane = d+.068*sn2(dir*2.5+d*3.);
            float gas = .52*sn2(vec2(lane*12.,dir.y*3.))+.31*sn2(vec2(lane*42.,dir.x*7.))+.17*sn2(vec2(lane*93.,dir.y*10.));
            float edge = smoothstep(0.,.13,d)*(1.-smoothstep(.16,2.19,d));
            float side = i==0 ? mix(.32,1.,smoothstep(-.35,.35,mu))*(1.-inc*.75) : smoothstep(-.13,.01,mu);
            flux += mix(hot,vec3(1.,.21,.035),smoothstep(.05,1.8,d))*edge*side*beam*pow(gas,2.4)*9.;
          }
          float rim = abs(r-1.012);
          flux += smoothstep(.94,1.015,r)*hot*beam*(2.8*exp(-rim/(.009+px*.55))+.32*exp(-rim/.093)+.13*exp(-rim/.57));
          flux += hot*.16*smoothstep(.99,1.11,r)*exp(-abs(p.y)/.27)*exp(-abs(p.x)*.48);
          c *= smoothstep(1.-px,1.+px,r)*mix(.12,1.,smoothstep(1.,3.8,r));
          c += flux*uHole.w*(1.-smoothstep(4.3,5.,r));
        }
        // (time stopping: the edge of that wave, as it goes out from the middle of the view)
        if (uWave < 8.0) { float wd = (length((vUv - 0.5) * asp0) - uWave) / 0.018; c += vec3(1.0, 0.85, 0.55) * exp(-wd * wd) * 0.5 * (1.0 - uWave / 1.5); }
        // Zenith: a second sun. All that is seen is brighter and warmer for it, what was light already gone to white-gold, and its glare stands in the air about it
        if (uSearB.y > 0.0) {
          float nl = dot(c, vec3(0.2126, 0.7152, 0.0722));
          c = c * (1.0 + 0.3 * uSearB.y) * mix(vec3(1.0), vec3(1.08, 0.99, 0.82), uSearB.y) + vec3(1.0, 0.78, 0.36) * 0.2 * smoothstep(0.45, 1.1, nl) * uSearB.y;
          c += vec3(1.0, 0.72, 0.3) * exp(-length((vUv - uSear.xy) * asp0) / max(uSear.z * 1.6, 0.06)) * 0.1 * uSearB.y * uSearB.z;
        }
        // a blast's light is on everything: shade goes red-brown and the whole of what is seen is lifted toward its orange
        c = mix(c, c * vec3(0.55, 0.25, 0.16), min(1.0, uBlaze * 1.2) * (1.0 - smoothstep(1.2, 2.6, dl))) + vec3(1.0, 0.33, 0.08) * min(uBlaze, 1.2) * 0.6;
        // --- seen ---
        c *= 1.02;
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c *= (1.0 + l / 9.0) / (1.0 + l * 0.62);
        l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c = mix(vec3(l), c, 1.16);
        c = pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
        // a little more depth in the darks, and the corners eased
        c = mix(c, c * c * (3.0 - 2.0 * c), 0.22);
        // The atomic's own grade: cold edges, a white-blue core, and a violet after-light that clears without a cut.
        vec2 aq2 = (vUv - uAtomic.xy) * asp0;
        float ar2 = length(aq2);
        float acore = exp(-ar2 / max(uAtomic.z * 1.45, 0.015));
        float aring = exp(-pow((ar2 - uAtomic.z * 1.08) / max(uAtomic.z * 0.08, 0.008), 2.0));
        vec3 cold = c * vec3(0.82, 0.93, 1.22) + vec3(0.08, 0.24, 0.72) * acore * uAtomicFx.w;
        cold = mix(cold, vec3(0.74, 0.9, 1.0), aring * uAtomicFx.w * 0.42);
        cold += vec3(0.38, 0.18, 0.95) * acore * uAtomicFx.z * 0.24;
        c = mix(c, cold, clamp(uAtomicFx.w, 0.0, 1.0));
        if (uAtomicNight.x > 0.) {
          float light = smoothstep(.44,1.10,max(c.r,c.b*.78));
          vec3 dusk = c * vec3(.062,.026,.14) + vec3(.009,.002,.026);
          vec3 glow = vec3(c.r*.72+c.b*.46,c.g*.5,c.b*1.28);
          c = mix(c,mix(dusk,glow,light),uAtomicNight.x);
          float flare = exp(-ar2*ar2*14.);
          c += uAtomicNight.y * (vec3(1.45,.84,1.6)*flare + vec3(.68,.2,1.)*exp(-abs(aq2.y)*32.-abs(aq2.x)*2.));
        }
        // the instant it lands: ink. Black and white and nothing between, with rays from the place, then the same turned about.
        if (uInk != 0.0) {
          float k = smoothstep(0.3, 0.36, dot(c, vec3(0.299, 0.587, 0.114))), cell = floor(atan(sd.y, sd.x) * 44.0);
          float ray = step(0.74, hash(vec2(cell, 3.0))) * smoothstep(0.3, 0.42, sl - 0.3 * hash(vec2(cell, 9.0)));
          // (and the burst itself: a hard disc of light at the place)
          k = max(k, 1.0 - smoothstep(0.0, 0.006, sl - (uInk > 0.0 ? 0.07 : 0.13)));
          k = mix(k, 1.0 - k, ray);
          c = uInk > 0.0 ? vec3(k) : vec3(1.0 - k);
        } else c = mix(c, vec3(1.0, 0.97, 0.9), uWhite);
        c *= 1.0 - (0.3 + 0.25 * uDoom) * pow(length(vUv - 0.5) * 1.25, 3.0);
        // Zenith's instant (zenith.js, nova), in the sun's own colours: (1) white, the world in flat black, black
        // lines of speed from where it struck; (2) black, the place a disc of light with rays of gold, the world's
        // edges drawn in fire; (3) three flat tones of fire, rays of white and black by turns, new each beat; (4) a
        // blink of white with the world drawn in fire; (5) the day coming back through gold.
        if (uNova.x > 0.5) {
          float nm = uNova.x, nf = floor(uNova.z), nlum = dot(c, vec3(0.299, 0.587, 0.114));
          vec2 npx = 1.6 / uSize; float n1 = dot(textureLod(tDrawn, at + vec2(npx.x, 0.0), 0.0).rgb, vec3(0.3, 0.59, 0.11)), n2 = dot(textureLod(tDrawn, at - vec2(npx.x, 0.0), 0.0).rgb, vec3(0.3, 0.59, 0.11)), n3 = dot(textureLod(tDrawn, at + vec2(0.0, npx.y), 0.0).rgb, vec3(0.3, 0.59, 0.11)), n4 = dot(textureLod(tDrawn, at - vec2(0.0, npx.y), 0.0).rgb, vec3(0.3, 0.59, 0.11));
          float nedge = smoothstep(0.15, 0.4, abs(n1 - n2) + abs(n3 - n4));
          vec2 nq = (vUv - uNovaAt.xy) * asp0; float nr = length(nq), na = atan(nq.y, nq.x), nR = uNovaAt.z;
          // (rays from the place, every one new each beat: some long, some short, each a wedge that widens as it goes; they leave a ragged disc clear about the place)
          float nbt = na / 6.2832 * 84.0 + hash(vec2(nf, 7.0)), nid = floor(nbt), nh = hash(vec2(nid, nf + 9.0)), nw = abs(fract(nbt) - 0.5) * 2.0;
          float nfrom = nR * (0.9 + 2.6 * nh * nh), nray = step(0.42, nh) * step(nw, 0.18 + 0.7 * hash(vec2(nid, nf + 3.0))) * step(nfrom, nr) * smoothstep(nfrom, nfrom + nR * 0.6, nr);
          // (and finer ones between, far out: lines of speed at the edges of the view)
          float nbt2 = na / 6.2832 * 260.0 + hash(vec2(nf, 17.0)), nid2 = floor(nbt2), nh2 = hash(vec2(nid2, nf + 5.0));
          float nfine = step(0.6, nh2) * step(abs(fract(nbt2) - 0.5) * 2.0, 0.5) * step(0.32 + 0.4 * nh2, nr);
          float ncore = 1.0 - smoothstep(nR * 0.82, nR, nr + (hash(vec2(nid, nf)) - 0.5) * nR * 0.45);
          vec3 INK = vec3(0.035, 0.012, 0.0), EMBER = vec3(0.72, 0.09, 0.01), FLAME = vec3(1.0, 0.44, 0.04), SUN = vec3(1.0, 0.8, 0.24), HOT = vec3(1.0, 0.98, 0.9);
          if (nm < 1.5) {
            float shade = 1.0 - smoothstep(0.3, 0.34, nlum);
            c = mix(HOT, INK, max(shade, nedge * 0.75));
            c = mix(c, INK, max(nray, nfine) * 0.96);
            c = mix(c, HOT, ncore);
            c = mix(c, INK, (1.0 - smoothstep(0.0, 0.012, abs(nr - nR * (1.05 + 0.5 * uNova.y)))) * 0.9);
          } else if (nm < 2.5) {
            c = mix(INK, EMBER * 0.55, smoothstep(0.2, 0.9, nlum) * (0.35 + 0.4 * uNova.y));
            c = mix(c, FLAME, nedge * 0.85);
            c = mix(c, SUN, nray);
            c = mix(c, FLAME * 0.8, nfine * 0.7);
            c += SUN * exp(-nr / (nR * 1.4)) * 0.55;
            c = mix(c, HOT, ncore);
          } else if (nm < 3.5) {
            float tone = smoothstep(0.2, 0.25, nlum) + smoothstep(0.48, 0.55, nlum);
            c = tone < 1.0 ? mix(EMBER * 0.32, FLAME, tone) : mix(FLAME, SUN, tone - 1.0);
            c = mix(c, INK, nedge * 0.62);
            c = mix(c, mod(nid, 2.0) < 0.5 ? HOT : INK, nray * 0.94);
            c = mix(c, INK, nfine * 0.6);
            c += SUN * exp(-nr / (nR * (1.3 + 1.2 * uNova.y))) * 0.6;
            c = mix(c, HOT, ncore);
          } else if (nm < 4.5) {
            c = mix(HOT, FLAME, nedge * 0.9);
            c = mix(c, EMBER, (1.0 - smoothstep(0.2, 0.24, nlum)) * 0.92);
            c = mix(c, EMBER, nfine * 0.5);
          } else {
            vec3 warm = mix(EMBER * 0.45, SUN, smoothstep(0.1, 0.7, nlum));
            c = mix(warm, c, uNova.y) + SUN * exp(-nr / (nR * 2.2)) * (1.0 - uNova.y) * 0.7;
          }
        }
        // The Cleave's instant: (1) two colours, frozen, light cracking in at the edge of the view; (2) turned about:
        // white, with what is dark in black; (3) black, with white streaks bursting from the line; (4) back again
        // from white with black streaks. And as it is let go, a thin ring round the view.
        // The Cleave's own colours: the indigo and the parchment gold of the game's circles and its frames.
        vec3 INDIGO = vec3(0.055, 0.04, 0.12), VIOLET = vec3(0.3, 0.22, 0.5), GOLD = vec3(0.96, 0.84, 0.56), LIGHT = vec3(1.0, 0.97, 0.88);
        // (after: the rings, written in gold, on a shade of their own so that they are read against a bright day)
        if (cutBand > 0.0) c = mix(c, c * 0.42 + INDIGO * 0.5, min(cutBand * 0.72, 0.8));
        if (cutGold > 0.0) { c = mix(c, GOLD, min(cutGold, 1.0)); c += LIGHT * max(cutGold - 1.0, 0.0) * 0.5; }
        // The instant, in its own beats (cleave.js): (1) the day in two colours, indigo and gold, and light spilling
        // from the line; (2) a blink of light, all that is dark in indigo; (3) the dark: the world in indigo, its edges
        // drawn in gold, parted along the line with light in the gap and slivers of gold thrown from it; (4) the day
        // coming back through gold.
        if (uCutFx.x > 0.5) {
          float mode = uCutFx.x, lum = dot(c, vec3(0.299, 0.587, 0.114)), ky = uCutFx.y, fs = uCutStep.x, fo = floor(uCutStep.x);
          // (what the view holds, as lines: where its light changes sharply)
          vec2 px = 1.6 / uSize; float l1 = dot(textureLod(tDrawn, at + vec2(px.x, 0.0), 0.0).rgb, vec3(0.3, 0.59, 0.11)), l2 = dot(textureLod(tDrawn, at - vec2(px.x, 0.0), 0.0).rgb, vec3(0.3, 0.59, 0.11)), l3 = dot(textureLod(tDrawn, at + vec2(0.0, px.y), 0.0).rgb, vec3(0.3, 0.59, 0.11)), l4 = dot(textureLod(tDrawn, at - vec2(0.0, px.y), 0.0).rgb, vec3(0.3, 0.59, 0.11));
          float lines = smoothstep(0.3, 0.6, abs(l1 - l2) + abs(l3 - l4));
          vec2 ld = normalize(cAB + vec2(1e-5)), ln = vec2(-ld.y, ld.x);
          float sd = dot(cP, ln), hh = dot(cP, ld) / max(length(cAB), 1e-4), win = 1.0 - smoothstep(0.0, 0.45, max(-hh, hh - 1.0));
          float core = (1.0 - smoothstep(0.0022, 0.006, abs(sd))) * win;
          // (slivers: long thin splinters of light thrown off the line to both sides, lying mostly along it, further off
          // each frame; and here and there a four-pointed glint)
          float sliver = 0.0;
          for (int i = 0; i < 22; i++) {
            float fi = float(i), re = mod(fi, 2.0) > 0.5 ? fo * 1.7 : 0.0, h1 = hash(vec2(fi, 3.3 + re)), h2 = hash(vec2(fi, 8.1 + re)), sgn = h2 < 0.5 ? -1.0 : 1.0;
            vec2 pc = cAB * (0.04 + 0.92 * h1) + ln * sgn * (0.006 + (0.02 + 0.2 * fract(h2 * 7.0) * fract(h2 * 7.0)) * ky) + ld * (hash(vec2(fi, 12.7)) - 0.5) * 0.05 * ky;
            float tilt = (hash(vec2(fi, 5.5)) - 0.5) * 1.1 + sgn * 0.3 * ky + (hash(vec2(fi, fs)) - 0.5) * 0.25;
            vec2 dr = ld * cos(tilt) + ln * sin(tilt), q = cP - pc;
            float x = dot(q, dr), y = dot(q, vec2(-dr.y, dr.x)), len = 0.02 + 0.075 * hash(vec2(fi, 6.6)), wid = 0.002 + 0.0042 * hash(vec2(fi, 7.7));
            if (mod(fi, 5.0) > 3.5) sliver = max(sliver, max(step(abs(x) / (len * 0.55) + abs(y) / (wid * 0.7), 1.0), step(abs(y) / (len * 0.55) + abs(x) / (wid * 0.7), 1.0)));
            else sliver = max(sliver, step(abs(x) / len + abs(y) / wid, 1.0));
          }
          // (a burst of rays from the middle of the cut, long along it and short across, every ray new each beat)
          vec2 bq = cP - cAB * 0.5; float br = length(bq), ba = atan(dot(bq, ln), dot(bq, ld)), bt = ba / 6.2832 * 120.0 + hash(vec2(fo, 7.0));
          float rid = floor(bt), rh = hash(vec2(rid, fo + 9.0)), rr = (0.04 + 0.62 * rh * rh) * (0.22 + 0.78 * abs(cos(ba))) * (0.75 + 0.45 * ky);
          float burst = step(0.004, br) * step(br, rr) * step(0.3, rh) * step(abs(fract(bt) - 0.5) * 2.0, (0.25 + 0.6 * hash(vec2(rid, 3.0))) * (1.0 - br / rr));
          burst = max(burst, exp(-br / 0.016));
          if (mode < 1.5) {
            float tone = smoothstep(0.2, 0.26, lum) + smoothstep(0.55, 0.62, lum);
            c = tone < 1.0 ? mix(INDIGO, VIOLET, tone) : mix(VIOLET, GOLD, tone - 1.0);
            c = mix(c, INDIGO * 0.7, lines * 0.45);
            // light from the line: a sheet of it to both sides, in rays, wider at the second beat
            float ray = 0.75 + 0.25 * step(0.5, hash(vec2(floor(hh * 70.0), 2.0 + fs)));
            c = mix(c, LIGHT, exp(-abs(sd) / ((0.012 + 0.07 * ky) * ray)) * win * 0.9);
            c = mix(c, vec3(1.0), core);
          } else if (mode < 2.5) {
            // A blink of light, and the world is still there in it: what is dark in the view stays, as flat shapes of
            // indigo; what is half dark, as indigo hatched across; and the edges of things as thin lines. (All light,
            // it was the world gone for an instant, and the cut had nothing to be a cut of.) The blink after the dark
            // keeps less, and has the burst in it, dark on light.
            float after = step(0.6, ky), d0 = after > 0.5 ? 0.23 : 0.31, d1 = after > 0.5 ? 0.36 : 0.47;
            float fha = 0.9 + 1.4 * hash(vec2(fo, 6.0)), fhatch = step(0.5, fract((gl_FragCoord.x * cos(fha) + gl_FragCoord.y * sin(fha)) * (1080.0 / uSize.y) / 6.0));
            float shade = 1.0 - smoothstep(d0, d0 + 0.03, lum), half_ = (1.0 - smoothstep(d1, d1 + 0.03, lum)) * fhatch;
            c = mix(LIGHT, INDIGO, max(shade, half_ * 0.85));
            c = mix(c, mix(INDIGO, VIOLET, 0.35), lines * (after > 0.5 ? 0.35 : 0.6) * (1.0 - shade));
            c = mix(c, INDIGO, max(max(sliver, core), after * burst * 0.9));
          } else if (mode < 3.5) {
            // The dark, and no two beats of it alike. One beat the world is its edges, drawn in gold; the next it is
            // what was bright in it, as shards of gold hatched across, the hatching laid a new way; and so on by turns,
            // the dark itself deeper or paler. And from the middle of the cut a burst of rays, long along the cut and
            // short across it, every ray new each beat.
            float odd = mod(fo, 2.0), edges = smoothstep(0.15, 0.4, abs(l1 - l2) + abs(l3 - l4));
            c = mix(vec3(0.02, 0.014, 0.05), VIOLET * (0.48 + 0.26 * hash(vec2(fo, 4.0))), smoothstep(0.1, 0.8, lum));
            if (odd < 0.5) c = mix(c, GOLD * 0.9, edges * 0.8);
            else {
              float th = 0.36 + 0.2 * hash(vec2(fo, 5.0)), ha = 0.5 + 2.2 * hash(vec2(fo, 6.0));
              float hatch = step(0.4, fract((gl_FragCoord.x * cos(ha) + gl_FragCoord.y * sin(ha)) * (1080.0 / uSize.y) / 5.5));
              // (in long splinters lying the way of the hatching, here and there: the frame stays dark)
              vec2 hu = vUv * asp0, hv = vec2(dot(hu, vec2(cos(ha), sin(ha))), dot(hu, vec2(-sin(ha), cos(ha))));
              float srow = floor(hv.y * 30.0 + fo * 2.7), scol = floor(hv.x * 2.4 + hash(vec2(srow, fo)) * 7.0), sx = fract(hv.x * 2.4 + hash(vec2(srow, fo)) * 7.0);
              // (each splinter thin, and pointed at both ends)
              float strip = step(0.68, hash(vec2(scol, srow) + fo)) * step(abs(fract(hv.y * 30.0 + fo * 2.7) - 0.5) * 2.0, 4.0 * sx * (1.0 - sx));
              c = mix(c, GOLD * 0.88, smoothstep(th, th + 0.03, lum) * hatch * strip * 0.85);
              c = mix(c, GOLD * 0.9, edges * 0.3);
            }
            c += GOLD * exp(-abs(sd) / (0.018 + 0.03 * hash(vec2(fo, 8.0)))) * win * 0.35;
            c = mix(c, LIGHT, max(max(max(sliver, core), cGap), burst));
          } else {
            c = mix(LIGHT, mix(c, GOLD, 0.35 * (1.0 - ky)), smoothstep(0.0, 1.0, ky));
            c = mix(c, LIGHT, cGap);
          }
        }
        // The game's circle round the view, from the instant it is let go: written round in two frames, turning a
        // notch each beat; gold, and indigo over the blinks of light.
        if (uCutStep.y > 0.5) {
          vec2 qc = (vUv - 0.5) * asp0 / 0.47; float rn = length(qc);
          if (rn > 0.66 && rn < 1.03) {
            float written = uCutStep.y < 1.5 ? uCutFx.z : 1.0, aa = fract(atan(qc.x, qc.y) / 6.2832);
            float I = sgBand(qc, rn, floor(uCutStep.x) * 0.26, (1.0 / uSize.y) / 0.47, 0.013) * step(aa, written);
            c = mix(c, uCutStep.y > 2.5 ? INDIGO : mix(GOLD, LIGHT, 0.4), min(I, 1.0));
          }
        }
        // Conqueror's Haki post-grade: Wano red-black-white impact frames, radial anime speed-lines & crimson pressure aura
        if (uHaki.x > 0.002) {
          float hkP = uHaki.x, hkB = uHaki.y, hkT = uHaki.z, hkImp = uHaki.w;
          float hkA = atan(hkQ.y, hkQ.x);
          // Radial anime ink speed-lines near viewport edges (sleek & tapered, never cluttering center)
          float sb = hkA / 6.2831853 * 180.0 + floor(hkT * 24.0) * 3.7;
          float sid = floor(sb), sh = hash(vec2(sid, floor(hkT * 24.0)));
          float sw = abs(fract(sb) - 0.5) * 2.0;
          float edgeMask = smoothstep(0.46, 0.96, hkR);
          float speedLine = step(0.68, sh) * (1.0 - smoothstep(0.0, 0.24, sw)) * edgeMask * hkP;
          vec3 crimson = vec3(0.92, 0.05, 0.14), inkCol = vec3(0.02, 0.003, 0.01);
          c = mix(c, mod(sid, 3.0) < 1.0 ? crimson : inkCol, speedLine * (0.22 + 0.28 * step(0.01, hkB)));
          // Subtle crimson-dark pressure vignette around outer frame
          float vig = smoothstep(0.42, 1.08, length((vUv - 0.5) * asp0));
          c = mix(c, c * vec3(0.58, 0.20, 0.24) + vec3(0.14, 0.006, 0.018), vig * hkP * 0.36);
          // Expanding crimson shock ring on screen
          if (hkB > 0.005) {
            float rimR = exp(-pow((hkR - hkB * 1.35) / 0.024, 2.0)) * (1.0 - hkB) * hkP;
            c += vec3(1.25, 0.12, 0.20) * rimR * 0.52;
          }
          // 3-Frame Wano One Piece Black/White/Crimson Impact Frames!
          if (hkImp > 0.5) {
            float hLum = dot(c, vec3(0.299, 0.587, 0.114));
            vec2 hpx = 1.6 / uSize;
            float e1 = dot(textureLod(tDrawn, at + vec2(hpx.x, 0.0), 0.0).rgb, vec3(0.3, 0.59, 0.11));
            float e2 = dot(textureLod(tDrawn, at - vec2(hpx.x, 0.0), 0.0).rgb, vec3(0.3, 0.59, 0.11));
            float e3 = dot(textureLod(tDrawn, at + vec2(0.0, hpx.y), 0.0).rgb, vec3(0.3, 0.59, 0.11));
            float e4 = dot(textureLod(tDrawn, at - vec2(0.0, hpx.y), 0.0).rgb, vec3(0.3, 0.59, 0.11));
            float hEdge = smoothstep(0.14, 0.38, abs(e1 - e2) + abs(e3 - e4));
            float ibt = hkA / 6.2831853 * 72.0 + hkImp * 9.0;
            float iid = floor(ibt), ih = hash(vec2(iid, hkImp * 7.0));
            float iRay = step(0.45, ih) * step(abs(fract(ibt) - 0.5) * 2.0, 0.48) * smoothstep(0.12, 0.48, hkR);
            vec3 W = vec3(1.0, 0.96, 0.96), R = vec3(0.95, 0.04, 0.14), K = vec3(0.02, 0.003, 0.008);
            if (hkImp < 1.5) {
              // Frame 1: stark white flash, ink-black silhouettes, crimson rays & edges
              c = mix(W, K, max(1.0 - smoothstep(0.28, 0.34, hLum), iRay * 0.85));
              c = mix(c, R, max(hEdge * 0.9, iRay * step(0.76, ih)));
            } else if (hkImp < 2.5) {
              // Frame 2: iconic inverted pitch-black void with blazing crimson edges & white-red Conqueror rays!
              c = mix(K, R * 0.65, smoothstep(0.38, 0.72, hLum) * 0.55);
              c = mix(c, R * 1.25, max(hEdge * 0.95, iRay * 0.75));
              c = mix(c, W, iRay * step(0.78, ih));
            } else {
              // Frame 3: blazing crimson-black anime contrast settling back to world
              vec3 crTone = mix(K, R, smoothstep(0.18, 0.58, hLum));
              c = mix(c, crTone, 0.62);
              c = mix(c, W, hEdge * 0.45);
            }
          }
        }
        outC = vec4(c, 1.0);
      }`,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), print);
  quad.frustumCulled = false;
  const stage = new THREE.Scene();
  stage.add(quad);
  const flat = new THREE.Camera(), v = new THREE.Vector3(), fwd = new THREE.Vector3();
  const domeAt = new THREE.Vector3();
  const palmL=new THREE.Vector3(), palmR=new THREE.Vector3();
  let sunDim = 1;
  return {
    quake(v,camera,anchor){
      const grips=print.uniforms.uGrips.value;
      if (anchor && v?.y>0 && v.w<.14) {
        const l=anchor('left',palmL).project(camera);
        const r=anchor('right',palmR).project(camera);
        grips.set(.5+l.x*.5,.5+l.y*.5,.5+r.x*.5,.5+r.y*.5);
      } else grips.set(.323,.554,.677,.554);
      if(v?.y && !print.uniforms.tFracture.value) print.uniforms.tFracture.value=fractureMap();
      if(v) print.uniforms.uQuake.value.copy(v);
      else print.uniforms.uQuake.value.set(0,0,0,0);
    },
    depth: scene.depthTexture,
    /** How much fire is in the eye, 0 to 1. */
    set heat(v) { print.uniforms.uHeat.value = v; },
    /** A great spell: how dark and red the day is, the ink of the instant it lands (1, -1 or 0), and how white-blind. */
    set doom(v) { print.uniforms.uDoom.value = v; },
    set doomWarm(v) { print.uniforms.uDoomWarm.value = v; },
    set rewind(v) { print.uniforms.uRewind.value = v; },
    set wave(v) { print.uniforms.uWave.value = v; },
    /** The colour the day goes dark to. */
    doomTint(r, g, b, keep = 0.05) { print.uniforms.uDoomCol.value.set(r, g, b); print.uniforms.uDoomKeep.value = keep; },
    /** A singularity as the eye sees it: at a place in the world, of so great a radius (m), so strongly there (0 none), and how hard the view is drawn to it. */
    hole(camera, place, radius, power, pull, front = 0, back = 0, field = 0, pit = null) {
      print.uniforms.uPressure.value.w = 0;
      const u = print.uniforms.uHole.value, b = print.uniforms.uHoleB.value;
      if (pit) {
        if(power<=0 || radius<=0){u.w=0;b.z=0;return;}
        const s=pit.sky, h=Math.hypot(s.x,s.z)||1, x=-s.z/h, z=s.x/h;
        const basis=print.uniforms.uSkyBasis.value;
        basis.set(x,0,z,-z*s.y,h,x*s.y,s.x,s.y,s.z);
        basis.multiply(skyRotation.setFromMatrix4(camera.matrixWorld));
        print.uniforms.uOrbit.value.set(2*Math.tan(camera.fov*Math.PI/360),h,s.y,pit.orbitTime*.48);
        v.copy(camera.position).addScaledVector(s,100).project(camera);
        u.set(v.x*.5+.5,v.y*.5+.5,0,power);
        const near=camera.near,far=camera.far;
        b.set(pit.angularRadius,far/(far-near)*(1-near/360),pull,field);
        return;
      }
      v.copy(place).project(camera);
      if (power <= 0 || v.z > 1 || v.z < -1) { u.w = 0; b.z = 0; return; }
      const k = 1 / (2 * Math.tan((camera.fov * Math.PI) / 360) * Math.max(camera.position.distanceTo(place), 1));
      u.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5, radius * 1.6 * k, power); b.set(radius * k, v.z * 0.5 + 0.5, pull, field);
      // (`back`: only what is so much further off than the place is bent: a thing that stands there itself is left as it is)
      print.uniforms.uHoleC.value.set(camera.near, camera.far, radius, -v.copy(place).applyMatrix4(camera.matrixWorldInverse).z + back);
    },
    /** Red's pressure field: an outward ripple with no event horizon or centre darkness. */
    pressure(camera, place, radius, power) {
      const u = print.uniforms.uPressure.value;
      print.uniforms.uHole.value.w = 0;
      print.uniforms.uHoleB.value.z = 0;
      v.copy(place).project(camera);
      if (power <= 0 || v.z > 1 || v.z < -1) { u.w = 0; return; }
      const k = 1 / (2 * Math.tan((camera.fov * Math.PI) / 360) * Math.max(camera.position.distanceTo(place), 1));
      u.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5, radius * k, power);
    },
    set ink(v) { print.uniforms.uInk.value = v; },
    /** The Cleave (cleave.js → post): its line on the screen, which beat of its instant, the ring as it is let go, the colours parting, and its rings. */
    cleave(o) {
      const u = print.uniforms;
      u.uCutLine.value.set(o.a.x, o.a.y, o.b.x, o.b.y);
      u.uCutFx.value.set(o.mode, o.k, o.written, o.fringe);
      if (o.atlas && !u.tRunes.value) u.tRunes.value = o.atlas;
      u.uCutRing.value.set(o.ring, o.ringPower);
      u.uCutDraw.value.set(o.focus, o.pulse, o.up ?? 1, o.camera?.far ?? 6000);
      u.uCutWorld.value.set(o.C.x, o.C.y, o.C.z, o.age);
      // (where the middle of the cut is on the picture: the ball of glass swells from there)
      if (o.age > 0 && o.camera) { domeAt.copy(o.C).project(o.camera); u.uCutDome.value.set(domeAt.x * 0.5 + 0.5, domeAt.y * 0.5 + 0.5); }
      u.uCutWorldN.value.set(o.N.x, o.N.y, o.N.z, o.haze); if (o.M) u.uCutMid.value.copy(o.M);
      u.uCutStep.value.set(o.frame, o.circle, o.D ?? 20, o.split);
      if (o.age > 0 && o.camera) { u.uCutInvVP.value.multiplyMatrices(o.camera.matrixWorld, o.camera.projectionMatrixInverse); u.uCutCam.value.copy(o.camera.position); }
    },
    set white(v) { print.uniforms.uWhite.value = v; },
    /** Gather's shock, a ball of dust (o: `on`, where its middle is `C`, how far out its front `R`, how thick `T`, how dense `power`, the ground's height `floor`, how high it stands `tall`). */
    dust(camera, o) {
      const u = print.uniforms;
      if (!o || !o.on) { u.uDust.value.w = 0; return; }
      u.uDust.value.set(o.C.x, o.C.y, o.C.z, o.R); u.uDustB.value.set(o.T, o.power, o.floor, o.tall);
      u.uDustInvVP.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse); u.uDustCam.value.copy(camera.position); u.uDustNF.value.set(camera.near, camera.far);
    },
    /** Zenith's landing (zenith.js `nova`): which frame of its instant, and where on the picture it struck. */
    nova(o) { const u = print.uniforms.uNova.value; if (!o || !o.on) { u.x = 0; return; } u.set(o.mode, o.k, o.frame, 0); print.uniforms.uNovaAt.value.set(o.at.x, o.at.y, o.r); },
    /** Zenith (zenith.js `sear`): where its sun is and how big, how hard the air wavers with it (`power`), and how far the day has gone white-gold (`noon`). `now`: the world's clock. */
    sear(camera, o, now) {
      const u = print.uniforms.uSear.value, b = print.uniforms.uSearB.value;
      if (!o || !o.on) { u.w = 0; b.y = 0; return; }
      v.copy(o.C).project(camera);
      const front = v.z < 1 && v.z > -1 ? 1 : 0;
      u.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5, o.R / (2 * Math.tan((camera.fov * Math.PI) / 360) * Math.max(camera.position.distanceTo(o.C), 1)), o.power);
      b.set(now % 1000, o.noon, front, 0);
    },
    /** How much of the sun's shafts are left (1: all; less while something stands before it). */
    set sunDim(v) { sunDim = v; },
    /** Tints the sun/moon shafts smoothly across day, dusk, and starry night. */
    sunTint(r, g, b) { print.uniforms.uSunCol.value.setRGB(r, g, b); },
    set blaze(v) { print.uniforms.uBlaze.value = v; },
    /** The ring a blast sends out, as the eye sees it: round a place in the world, so far out, so strong. */
    shock(camera, place, radius, power) {
      const u = print.uniforms.uShock.value, d = camera.position.distanceTo(place);
      v.copy(place).project(camera);
      if (v.z > 1 || v.z < -1) { u.w = 0; return; }
      u.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5, radius / (2 * Math.tan((camera.fov * Math.PI) / 360) * Math.max(d, 1)), power);
    },
    /** Conqueror's Haki screen-space shock ripples, speed-lines & Wano red-black-white impact frames. */
    haki(camera, o) {
      const u = print.uniforms.uHaki.value, atU = print.uniforms.uHakiAt.value;
      if (!o?.on || o.power <= 0.002 || !camera) {
        u.set(0, 0, 0, 0);
        return;
      }
      v.copy(o.centre).project(camera);
      const sx = (v.z > -1 && v.z < 1) ? Math.max(0.1, Math.min(0.9, v.x * 0.5 + 0.5)) : 0.5;
      const sy = (v.z > -1 && v.z < 1) ? Math.max(0.1, Math.min(0.9, v.y * 0.5 + 0.5)) : 0.48;
      atU.set(sx, sy, Math.max(0.02, o.radius || 0.1));
      u.set(o.power, o.burst || 0, o.time || 0, o.impact || 0);
    },
    /** I AM ATOMIC: where the compression sits on the screen, its apparent radius, and its warp/glow over the eye. */
    atomic(camera, o) {
      print.uniforms.uAtomicNight.value.set(o?.on ? o.eclipse ?? 0 : 0, o?.on ? o.radiance ?? 0 : 0);
      const u = print.uniforms.uAtomic.value, q = print.uniforms.uAtomicFx.value;
      if (!o?.on || o.power <= 0 || !camera) {
        u.w = 0; q.w = 0; q.z = 0;
        return;
      }
      v.copy(o.centre).project(camera);
      if (v.z > 1 || v.z < -1) { u.w = 0; q.w = 0; return; }
      const d = Math.max(camera.position.distanceTo(o.centre), 1);
      const radius = o.radius / (2 * Math.tan((camera.fov * Math.PI) / 360) * d);
      u.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5, Math.max(0.008, radius), o.power);
      q.set(o.time, o.warp, o.glow, o.power);
    },
    resize() {
      renderer.getDrawingBufferSize(size);
      scene.setSize(size.x, size.y);
      print.uniforms.uSize.value.copy(size);
    },
    /**
     * Has the card build what the world and the hand are drawn with, without the page waiting on it: resolves when
     * all of it is built. It is asked for as it will be drawn, onto the page's own sheet, since a thing drawn there
     * is built differently from the same thing drawn straight to the screen.
     */
    async compile(world, camera, hand) {
      renderer.setRenderTarget(scene);
      const waits = [renderer.compileAsync(world, camera)];
      if (hand) waits.push(renderer.compileAsync(hand.scene, hand.camera));
      renderer.setRenderTarget(null);
      waits.push(renderer.compileAsync(stage, flat));
      await Promise.all(waits);
    },
    /** world, camera: what is seen. hand: { scene, camera }, drawn over it. sun: the way to the sun. */
    render(world, camera, hand, sun) {
      // where the sun is on the page, and how squarely the eye faces it
      camera.getWorldDirection(fwd);
      const facing = fwd.dot(sun);
      v.copy(camera.position).addScaledVector(sun, 1000).project(camera);
      print.uniforms.uSunUv.value.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5, facing > 0 ? Math.min(1, facing * 1.6) * sunDim : 0);
      renderer.setRenderTarget(scene);
      renderer.setClearColor(0x000000, 1);
      renderer.clear();
      renderer.render(world, camera);
      if (hand) renderer.render(hand.scene, hand.camera);
      renderer.setRenderTarget(null);
      renderer.render(stage, flat);
    },
  };
}


