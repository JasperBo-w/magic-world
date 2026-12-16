// 次元斩·绝（Judgement Cut End — 维吉尔 / 阎魔刀空间碎镜延迟崩解）
// 短按（< 0.40s）：在准星落点瞬发「次元斩」（8.5m 银蓝空间斩球，短暂凝滞后爆碎）。
// 长按（>= 0.40s）：居合蓄势后展开半径 32m 满屏银蓝碎镜斩网（46 道立体空间裂隙 + 24 块浮空空间碎镜），
//                   短暂屏息凝滞 → 阎魔刀收刀「咔哒」清脆一声 → 延迟 0.12s 全场建筑与大地瞬间集体崩碎！
import { bladeMotion } from './solar-blade.js';
import * as THREE from 'three';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth5 = (t) => { const x = clamp(t, 0, 1); return x * x * x * (x * (x * 6 - 15) + 10); };

// Dual crossed-quad 3D spatial slash ribbon geometry (visible from every camera angle!)
function makeSlashRibbonGeo() {
  const g1 = new THREE.PlaneGeometry(1.0, 1.0, 16, 1);
  const g2 = new THREE.PlaneGeometry(1.0, 1.0, 16, 1);
  g2.rotateX(Math.PI / 2);
  // Subtle katana arc curvature along X (-0.5..0.5)
  for (const g of [g1, g2]) {
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const bend = (0.25 - x * x) * 0.18;
      pos.setY(i, pos.getY(i) + bend);
    }
    pos.needsUpdate = true;
  }
  const n1 = g1.toNonIndexed(), n2 = g2.toNonIndexed();
  const p1 = n1.attributes.position.array, p2 = n2.attributes.position.array;
  const u1 = n1.attributes.uv.array, u2 = n2.attributes.uv.array;
  const pos = new Float32Array(p1.length + p2.length);
  pos.set(p1, 0); pos.set(p2, p1.length);
  const uv = new Float32Array(u1.length + u2.length);
  uv.set(u1, 0); uv.set(u2, u1.length);
  g1.dispose(); g2.dispose(); n1.dispose(); n2.dispose();

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}

// Incandescent ice-white core + electric sapphire-indigo rim slash shader
function makeSlashMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uDraw: { value: 0 },
      uFade: { value: 0 },
      uBurst: { value: 0 },
      uTime: { value: 0 },
      uSeed: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uDraw;
      uniform float uFade;
      uniform float uBurst;
      uniform float uTime;
      uniform float uSeed;
      void main() {
        if (uFade <= 0.001) discard;
        // Progressive whip draw along U (0 -> uDraw)
        float along = smoothstep(0.0, 0.08, vUv.x) * (1.0 - smoothstep(max(0.02, uDraw - 0.14), uDraw, vUv.x));
        float tipFlare = exp(-pow((vUv.x - uDraw) / 0.06, 2.0)) * step(vUv.x, uDraw + 0.04) * step(0.05, uDraw) * (1.0 - step(0.98, uDraw));
        // Razor thin glowing core across V (center 0.5)
        float dy = abs(vUv.y - 0.5) * 2.0;
        float width = mix(0.18, 0.42, uBurst) * (0.35 + 0.65 * sin(vUv.x * 3.14159));
        float core = exp(-pow(dy / max(0.04, width * 0.42), 2.0));
        float halo = exp(-pow(dy / max(0.12, width * 1.45), 2.0));
        float crack = 0.72 + 0.28 * sin(vUv.x * 34.0 + uSeed * 25.0 + uTime * 16.0);
        vec3 outer = mix(vec3(0.12, 0.42, 1.0), vec3(0.42, 0.78, 1.0), uBurst);
        vec3 inner = vec3(0.92, 0.98, 1.0);
        vec3 col = outer * halo * 1.35 + inner * (core * 2.2 + tipFlare * 2.5);
        float alpha = clamp((halo * 0.78 + core * 1.1 + tipFlare) * along * crack * uFade, 0.0, 1.0);
        gl_FragColor = vec4(col, alpha);
      }`,
  });
}

// Spatial dome shader (translucent sapphire refraction sphere around kill zone)
function makeDomeMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uAlpha: { value: 0 },
      uShatter: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vN;
      varying vec3 vView;
      varying vec3 vObj;
      void main() {
        vObj = normalize(position);
        vN = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vView = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vN;
      varying vec3 vView;
      varying vec3 vObj;
      uniform float uTime;
      uniform float uAlpha;
      uniform float uShatter;
      void main() {
        if (uAlpha <= 0.001) discard;
        float ndv = abs(dot(normalize(vN), normalize(vView)));
        float fres = pow(1.0 - ndv, 2.6);
        // Faceted broken-glass spatial seams across the dome
        float grid = abs(sin(vObj.x * 11.0 + vObj.y * 7.0 + uTime * 0.8) * sin(vObj.z * 13.0 - vObj.y * 9.0));
        float cracks = pow(1.0 - clamp(grid, 0.0, 1.0), 10.0);
        vec3 col = mix(vec3(0.12, 0.45, 0.98), vec3(0.75, 0.94, 1.0), fres + cracks * 0.6);
        col += vec3(0.88, 0.96, 1.0) * cracks * (0.8 + 1.6 * uShatter);
        float alpha = clamp((fres * 0.72 + cracks * 0.45 + 0.08) * uAlpha, 0.0, 1.0);
        gl_FragColor = vec4(col * (1.1 + 0.8 * uShatter), alpha);
      }`,
  });
}

// Fractured spatial mirror shard shader
function makeShardMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uAlpha: { value: 0 },
      uFlash: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vN;
      varying vec3 vView;
      void main() {
        vN = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vView = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vN;
      varying vec3 vView;
      uniform float uAlpha;
      uniform float uFlash;
      void main() {
        if (uAlpha <= 0.001) discard;
        float ndv = abs(dot(normalize(vN), normalize(vView)));
        float rim = pow(1.0 - ndv, 1.8);
        vec3 col = mix(vec3(0.28, 0.64, 1.0), vec3(0.95, 0.99, 1.0), rim * 0.8 + uFlash * 0.65);
        gl_FragColor = vec4(col * (1.25 + uFlash * 1.1), clamp((0.28 + rim * 0.65) * uAlpha, 0.0, 1.0));
      }`,
  });
}

export function createJce({ scene, world, fx, fire, ruin, onAreaHit, onOrbHit }) {
  const root = new THREE.Group();
  root.visible = false;
  scene?.add(root);

  const ribbonGeo = makeSlashRibbonGeo();
  const SLASH_COUNT = 46;
  const slashes = [];
  for (let i = 0; i < SLASH_COUNT; i++) {
    const mat = makeSlashMaterial();
    mat.uniforms.uSeed.value = (i * 0.6180339) % 1;
    const mesh = new THREE.Mesh(ribbonGeo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 12;
    mesh.visible = false;
    root.add(mesh);
    slashes.push({
      mesh,
      mat,
      startAt: 0,
      basePos: V(),
      outVel: V(),
      baseScale: V(1, 1, 1),
      spin: V(),
      active: false,
    });
  }

  // 24 fractured floating spatial mirror shards
  const shardGeo = new THREE.OctahedronGeometry(1.0, 0);
  shardGeo.scale(1.15, 0.14, 0.65);
  const shardMat = makeShardMaterial();
  const shards = [];
  for (let i = 0; i < 24; i++) {
    const mesh = new THREE.Mesh(shardGeo, shardMat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 11;
    mesh.visible = false;
    root.add(mesh);
    shards.push({
      mesh,
      basePos: V(),
      vel: V(),
      rotVel: V(),
      scale: 1,
    });
  }

  // Spatial Judgement Sphere Dome
  const domeMat = makeDomeMaterial();
  const dome = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), domeMat);
  dome.frustumCulled = false;
  dome.renderOrder = 10;
  dome.visible = false;
  root.add(dome);

  // Sheath-click luminous ring (flashes right at the hilt when Yamato clicks shut!)
  const sheathRingMat = new THREE.MeshBasicMaterial({
    color: 0xbcecff,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const sheathRing = new THREE.Mesh(new THREE.RingGeometry(0.76, 1.0, 48), sheathRingMat);
  sheathRing.frustumCulled = false;
  sheathRing.renderOrder = 14;
  sheathRing.visible = false;
  root.add(sheathRing);

  let phase = 'idle'; // 'idle' | 'gather' | 'quick' | 'slash' | 'pause' | 'shatter' | 'after'
  let t = 0;
  let phaseT = 0;
  let charge = 0;
  let sheathClicked = false;
  let shatterDone = false;
  let shatterWaves = 0;
  let slashSounds = 0;
  let quickDone = false;
  let dark = 0;
  let shake = 0;
  let white = 0;
  let heat = 0;
  let fov = 0;

  const target = V();
  const caster = V();
  const casterFwd = V(0, 0, -1);
  const camStartEye = V();
  const camStartTgt = V();
  const camCurEye = V();
  const camCurTgt = V();
  const view = { k: 0, eye: V(), target: V() };
  const post = { on: false, centre: V(), radius: 1, power: 0, time: 0, warp: 0, glow: 0 };
  const light = { x: 0, y: -999, z: 0, power: 0, radius: 28, colour: [0.65, 1.75, 3.0] };
  const shockPost = { at: V(), r: 1, p: 0 };
  const up = V(0, 1, 0), right = V();

  function say(what, o) {
    try { api.say?.(what, o); } catch (e) {}
  }

  function layoutSlashes(center, radius, count, duration) {
    for (let i = 0; i < SLASH_COUNT; i++) {
      const s = slashes[i];
      if (i >= count) {
        s.active = false;
        s.mesh.visible = false;
        continue;
      }
      s.active = true;
      s.startAt = (i / count) * duration * 0.88;
      // Distribute crisscrossing razor slashes throughout the 3D kill dome
      const a = Math.random() * TAU;
      const rr = radius * (0.1 + 0.72 * Math.sqrt(Math.random()));
      const h = 1.2 + Math.random() * (radius * 0.56);
      s.basePos.set(center.x + Math.cos(a) * rr, center.y + h, center.z + Math.sin(a) * rr);
      s.outVel.copy(s.basePos).sub(center).normalize().multiplyScalar(8 + 14 * Math.random());
      s.outVel.y += 2.5 + 4 * Math.random();
      const len = radius * (0.55 + 0.65 * Math.random());
      const wid = 0.24 + 0.26 * Math.random();
      s.baseScale.set(len, wid, wid);
      s.mesh.position.copy(s.basePos);
      s.mesh.rotation.set(
        (Math.random() - 0.5) * Math.PI,
        Math.random() * TAU,
        (Math.random() - 0.5) * Math.PI
      );
      s.spin.set((Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4);
      s.mesh.scale.copy(s.baseScale);
      s.mat.uniforms.uDraw.value = 0;
      s.mat.uniforms.uFade.value = 0;
      s.mat.uniforms.uBurst.value = 0;
      s.mesh.visible = true;
    }

    for (let i = 0; i < shards.length; i++) {
      const sh = shards[i];
      const a = (i / shards.length) * TAU + (Math.random() - 0.5) * 0.3;
      const rr = radius * (0.28 + 0.62 * Math.random());
      sh.basePos.set(center.x + Math.cos(a) * rr, center.y + 1.8 + Math.random() * (radius * 0.45), center.z + Math.sin(a) * rr);
      sh.vel.copy(sh.basePos).sub(center).normalize().multiplyScalar(14 + 22 * Math.random());
      sh.vel.y += 4 + 8 * Math.random();
      sh.rotVel.set((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9);
      sh.scale = 0.65 + 1.45 * Math.random();
      sh.mesh.position.copy(sh.basePos);
      sh.mesh.rotation.set(Math.random() * TAU, Math.random() * TAU, Math.random() * TAU);
      sh.mesh.scale.setScalar(0.01);
      sh.mesh.visible = count > 16;
    }
  }

  function triggerShatterWave(waveIdx, totalWaves, center, maxRadius) {
    if (waveIdx === 0) {
      // Central dimensional core rupture + crater
      const gy = Math.max(world.ground(center.x, center.z), world.water);
      if (world.digs && world.ground(center.x, center.z) >= world.water) {
        try { world.dig(center.x, center.z, maxRadius * 0.52, 2.3); } catch (e) {}
      }
      try { ruin?.blast?.(V(center.x, gy + 2.2, center.z), maxRadius * 0.85, 6.2); } catch (e) {}
      try { ruin?.heave?.(center.x, center.z, maxRadius * 0.55, { sods: 36, clods: 84, power: 2.1, up: 1.6 }); } catch (e) {}
      onOrbHit?.(center, maxRadius * 0.85, 4.0);
      onAreaHit?.(center, maxRadius * 1.1, 6.4, null, 'jce');
    } else {
      // Radial staggered shatter nodes across the entire slash dome
      const ring = waveIdx <= 7 ? 0.48 : 0.84;
      const seg = waveIdx <= 7 ? 7 : Math.max(1, totalWaves - 8);
      const idx = waveIdx <= 7 ? (waveIdx - 1) : (waveIdx - 8);
      const ang = (idx / seg) * TAU + (ring > 0.6 ? 0.35 : 0);
      const px = center.x + Math.cos(ang) * maxRadius * ring;
      const pz = center.z + Math.sin(ang) * maxRadius * ring;
      const py = Math.max(world.ground(px, pz), world.water);
      const subR = maxRadius * 0.34;
      if (world.digs && world.ground(px, pz) >= world.water) {
        try { world.dig(px, pz, subR * 0.68, 1.05); } catch (e) {}
      }
      try { ruin?.blast?.(V(px, py + 1.8, pz), subR * 1.45, 4.8); } catch (e) {}
      try { ruin?.heave?.(px, pz, subR * 0.72, { sods: 9, clods: 20, power: 1.45, up: 1.35 }); } catch (e) {}
      for (let q = 0; q < 14; q++) {
        const a2 = Math.random() * TAU, sp = 5 + 16 * Math.random();
        fx?.spawn?.({
          kind: q % 3 === 0 ? 5 : 1,
          x: px + (Math.random() - 0.5) * 3,
          y: py + 0.8 + Math.random() * 4,
          z: pz + (Math.random() - 0.5) * 3,
          vx: Math.cos(a2) * sp, vy: 3 + 11 * Math.random(), vz: Math.sin(a2) * sp,
          life: 0.55 + 0.5 * Math.random(), size: [0.07, 0.018],
          colour: q % 2 === 0 ? [0.78, 0.94, 1] : [0.3, 0.66, 1], grav: -8, drag: 0.6,
        });
      }
    }
  }

  function resetAll() {
    phase = 'idle';
    t = 0; phaseT = 0; charge = 0;
    sheathClicked = false; shatterDone = false; shatterWaves = 0; slashSounds = 0; quickDone = false;
    dark = 0; shake = 0; white = 0; heat = 0; fov = 0;
    view.k = 0; post.on = false; shockPost.p = 0; light.power = 0;
    root.visible = false;
    dome.visible = false;
    sheathRing.visible = false;
    for (const s of slashes) { s.active = false; s.mesh.visible = false; }
    for (const sh of shards) sh.mesh.visible = false;
  }

  // Charge freezes at release. Drive both views from the same clip times.
  function swordPose(){
    const ready=.6*Math.min(1,charge/.34)+.4*Math.max(0,(charge-.34)/.66);
    const drawAt=k=>bladeMotion('aim',0,.93*(ready+(1-ready)*k));
    if(phase==='gather')return drawAt(0);
    if(phase==='quick'||phase==='slash'){
      const quick=phase==='quick';
      const drawEnd=quick ? .17 : .18, cutEnd=quick ? .30 : .40;
      const recover=quick ? .32 : .86, lower=quick ? .47 : 1.35;
      if(phaseT<drawEnd)return drawAt(phaseT/drawEnd);
      if(phaseT<cutEnd)return bladeMotion('snap',.23*(phaseT-drawEnd)/(cutEnd-drawEnd));
      if(phaseT<recover)return bladeMotion('roll',phaseT-cutEnd);
      // Lower to the scabbard, then slide home by the quick reset or full click.
      const elapsed=phaseT<lower ? .89*(phaseT-recover)/(lower-recover) : .89+.94*(phaseT-lower)/.21;
      return bladeMotion('burst',elapsed);
    }
    if(phase==='pause')return bladeMotion('burst',.89+.94*Math.min(1,phaseT/.46));
    return bladeMotion('idle',0,0);
  }

  const api = {
    get blade(){return {...swordPose(),ice:true};},
    say: null,
    get active() { return phase !== 'idle'; },
    get phase() { return phase; },
    get blocking() { return phase === 'slash' || phase === 'pause' || phase === 'shatter'; },
    get locked() { return phase === 'slash' || phase === 'pause' || (phase === 'shatter' && phaseT < 0.75); },
    get canAutoRelease() { return phase === 'gather' && charge >= 1; },
    get charge() { return charge; },
    get dark() { return dark; },
    get shake() { return shake; },
    get white() { return white; },
    get heat() { return heat; },
    get fov() { return fov; },
    get view() { return view; },
    get post() { return post; },
    get light() { return light; },
    get shockPost() { return shockPost; },
    get gesture() {
      if (phase === 'gather') return 'jceStance';
      if (phase === 'slash' || phase === 'quick') return 'jceSlash';
      if (phase === 'pause' || phase === 'shatter') return 'jceSheath';
      return 'jceIdle';
    },
    get debug() {
      return {
        phase,
        t: +t.toFixed(2),
        phaseT: +phaseT.toFixed(2),
        charge: +charge.toFixed(2),
        sheathClicked,
        shatterDone,
        shatterWaves,
        target: target.toArray().map((n) => +n.toFixed(2)),
      };
    },
    warm() { root.visible = true; },
    cool() { if (!api.active) root.visible = false; },
    begin(targetPoint, walkerFeet, camera) {
      root.visible = true;
      phase = 'gather';
      t = 0; phaseT = 0; charge = 0;
      sheathClicked = false; shatterDone = false; shatterWaves = 0; slashSounds = 0; quickDone = false;
      target.copy(targetPoint);
      caster.copy(walkerFeet);
      camera.getWorldDirection(casterFwd);
      casterFwd.y = 0;
      if (casterFwd.lengthSq() < 1e-4) casterFwd.set(0, 0, -1);
      else casterFwd.normalize();
      dome.visible = false;
      sheathRing.visible = false;
      say('jceGather', { p: caster });
    },
    aim(targetPoint) {
      if (phase === 'gather') target.copy(targetPoint);
    },
    release(walkerFeet, camera) {
      if (phase !== 'gather') return null;
      caster.copy(walkerFeet);
      camera.getWorldDirection(casterFwd);
      casterFwd.y = 0;
      if (casterFwd.lengthSq() < 1e-4) casterFwd.set(0, 0, -1);
      else casterFwd.normalize();
      camStartEye.copy(camera.position);
      camStartTgt.copy(camera.position).addScaledVector(camera.getWorldDirection(V()), 22);
      camCurEye.copy(camStartEye);
      camCurTgt.copy(camStartTgt);

      if (charge < 0.34) {
        // Quick Single Judgement Cut!
        phase = 'quick';
        phaseT = 0;
        quickDone = false;
        layoutSlashes(target, 8.5, 12, 0.24);
        dome.position.set(target.x, target.y + 3.2, target.z);
        dome.scale.setScalar(8.5);
        dome.visible = true;
        say('jceQuickCut', { p: target });
        return 'quick';
      }

      // Full Judgement Cut End (次元斩·绝)!
      phase = 'slash';
      phaseT = 0;
      slashSounds = 0;
      sheathClicked = false;
      shatterDone = false;
      shatterWaves = 0;
      layoutSlashes(target, 30, SLASH_COUNT, 1.32);
      dome.position.set(target.x, target.y + 8.5, target.z);
      dome.scale.setScalar(1.0);
      dome.visible = true;
      say('jceSlashBurst', { p: target, idx: 0 });
      return 'full';
    },
    cancel() {
      if (phase !== 'idle') say('jceCancel');
      resetAll();
    },
    update(dt, walkerFeet, camera) {
      t += dt;
      phaseT += dt;
      shake = Math.max(0, shake - dt * 2.8);
      white = Math.max(0, white - dt * 2.6);
      shockPost.p = Math.max(0, shockPost.p - dt * 2.0);
      light.power = Math.max(0, light.power - dt * 3.5);

      if (phase === 'gather') {
        charge = clamp(phaseT / 1.18, 0, 1);
        dark = 0.55 * smooth5(charge);
        fov = 6.5 * smooth5(charge);
        // Cool silver-blue resonance motes orbiting caster
        if (Math.random() < 0.85) {
          const a = Math.random() * TAU, rr = 2.6 * (1 - 0.55 * charge) + 0.6;
          fx?.spawn?.({
            kind: 1,
            x: walkerFeet.x + Math.cos(a) * rr,
            y: walkerFeet.y + 0.5 + Math.random() * 1.6,
            z: walkerFeet.z + Math.sin(a) * rr,
            vx: -Math.sin(a) * 3.5, vy: 1.2 + Math.random() * 1.4, vz: Math.cos(a) * 3.5,
            life: 0.34, size: [0.05, 0.014], colour: [0.68, 0.9, 1], alpha: 0.85,
          });
        }
        Object.assign(light, { x: walkerFeet.x, y: walkerFeet.y + 1.6, z: walkerFeet.z, power: 0.9 + 1.2 * charge, radius: 14, colour: [0.55, 1.45, 2.8] });
      } else if (phase === 'quick') {
        const dur = 0.68;
        const u = clamp(phaseT / dur, 0, 1);
        domeMat.uniforms.uTime.value = t;
        domeMat.uniforms.uAlpha.value = (1 - smooth5((u - 0.45) / 0.55)) * 0.72;
        domeMat.uniforms.uShatter.value = smooth5((u - 0.35) / 0.25);
        for (const s of slashes) {
          if (!s.active) continue;
          const st = Math.max(0, phaseT - s.startAt);
          s.mat.uniforms.uTime.value = t;
          s.mat.uniforms.uDraw.value = clamp(st / 0.12, 0, 1);
          s.mat.uniforms.uFade.value = 1 - smooth5((u - 0.5) / 0.5);
          s.mat.uniforms.uBurst.value = quickDone ? 1 : 0;
        }
        if (!quickDone && phaseT >= 0.26) {
          quickDone = true;
          const gy = Math.max(world.ground(target.x, target.z), world.water);
          if (world.digs && world.ground(target.x, target.z) >= world.water) {
            try { world.dig(target.x, target.z, 5.2, 0.9); } catch (e) {}
          }
          try { ruin?.blast?.(V(target.x, gy + 1.5, target.z), 10.5, 3.8); } catch (e) {}
          try { ruin?.heave?.(target.x, target.z, 5.5, { sods: 12, clods: 26, power: 1.4, up: 1.25 }); } catch (e) {}
          onOrbHit?.(target, 9.5, 2.4);
          onAreaHit?.(target, 11, 3.6, null, 'jceQuick');
          shockPost.at.copy(target); shockPost.r = 12; shockPost.p = 0.68;
          shake = 0.85; white = 0.42;
          for (let q = 0; q < 26; q++) {
            const a = Math.random() * TAU, sp = 5 + 14 * Math.random();
            fx?.spawn?.({
              kind: 1, x: target.x, y: gy + 1.8, z: target.z,
              vx: Math.cos(a) * sp, vy: 2 + 9 * Math.random(), vz: Math.sin(a) * sp,
              life: 0.48 + 0.4 * Math.random(), size: [0.06, 0.015], colour: [0.75, 0.94, 1], grav: -8, drag: 0.5,
            });
          }
        }
        dark = 0.48 * (1 - u);
        if (phaseT >= dur) {
          say('jceEnd');
          resetAll();
        }
      } else if (phase === 'slash') {
        const dur = 1.35;
        const u = clamp(phaseT / dur, 0, 1);
        dark = 0.86;
        fov = 11 * smooth5(Math.min(1, phaseT / 0.35));
        dome.scale.setScalar(6 + 26 * smooth5(u));
        domeMat.uniforms.uTime.value = t;
        domeMat.uniforms.uAlpha.value = 0.55 * smooth5(Math.min(1, phaseT / 0.25));
        domeMat.uniforms.uShatter.value = 0;

        // Progressive blazing 3D slash web — all lines stay frozen & glowing in mid-air!
        for (const s of slashes) {
          if (!s.active) continue;
          const st = phaseT - s.startAt;
          if (st <= 0) { s.mat.uniforms.uFade.value = 0; continue; }
          s.mat.uniforms.uTime.value = t;
          s.mat.uniforms.uDraw.value = clamp(st / 0.14, 0, 1);
          s.mat.uniforms.uFade.value = clamp(st / 0.06, 0, 1);
          s.mat.uniforms.uBurst.value = 0;
        }
        // Floating spatial mirror shards materialize silently
        shardMat.uniforms.uAlpha.value = smooth5(Math.min(1, (phaseT - 0.25) / 0.65)) * 0.78;
        shardMat.uniforms.uFlash.value = 0;
        for (let i = 0; i < shards.length; i++) {
          const sh = shards[i];
          const k = smooth5(clamp((phaseT - 0.18 - i * 0.03) / 0.22, 0, 1));
          sh.mesh.scale.setScalar(sh.scale * k);
          sh.mesh.rotation.y += dt * 0.35;
        }

        // Staggered razor slash audio bursts
        const wantSounds = Math.min(7, Math.floor(phaseT / 0.18) + 1);
        while (slashSounds < wantSounds) {
          slashSounds++;
          if (slashSounds > 1) say('jceSlashBurst', { p: target, idx: slashSounds });
        }

        // Keep the grip in frame until the click, even at maximum aim distance.
        view.k = smooth5(phaseT / .42);
        right.crossVectors(casterFwd, up).normalize();
        camCurEye.copy(walkerFeet).addScaledVector(casterFwd,-3.5).addScaledVector(right,1.65);
        camCurEye.y+=1.65;
        camCurTgt.copy(walkerFeet).addScaledVector(casterFwd,.85).addScaledVector(right,.42);
        camCurTgt.y+=1.15;
        view.eye.copy(camCurEye);
        view.target.copy(camCurTgt);

        shake = Math.max(shake, 0.22);
        Object.assign(light, { x: target.x, y: target.y + 8, z: target.z, power: 1.85, radius: 38, colour: [0.6, 1.65, 3.0] });
        if (phaseT >= dur) {
          phase = 'pause';
          phaseT = 0;
        }
      } else if (phase === 'pause') {
        // Famous icy dead-silent pause -> Yamato sheath "CLICK" at 0.46s -> 0.13s breath -> SHATTER!
        const dur = 0.59;
        dark = 0.92;
        domeMat.uniforms.uTime.value = t;
        domeMat.uniforms.uAlpha.value = 0.64;
        for (const s of slashes) {
          if (!s.active) continue;
          s.mat.uniforms.uTime.value = t;
          s.mat.uniforms.uDraw.value = 1;
          s.mat.uniforms.uFade.value = 1;
          s.mat.uniforms.uBurst.value = sheathClicked ? 0.55 : 0.12;
        }
        shardMat.uniforms.uAlpha.value = 0.85;
        shardMat.uniforms.uFlash.value = sheathClicked ? 0.75 : 0.1;

        if (!sheathClicked && phaseT >= 0.46) {
          sheathClicked = true;
          say('jceSheath', { p: caster });
          // Crisp luminous ring flashes around caster's hilt!
          sheathRing.visible = true;
          sheathRing.position.copy(caster).setY(caster.y + 1.15);
          sheathRing.lookAt(camCurEye);
          sheathRing.scale.setScalar(0.35);
          sheathRingMat.opacity = 1.0;
          white = 0.28;
        }
        if (sheathRing.visible) {
          const rk = clamp((phaseT - 0.46) / 0.22, 0, 1);
          sheathRing.scale.setScalar(0.35 + rk * 4.8);
          sheathRingMat.opacity = 1 - rk;
          sheathRing.lookAt(camCurEye);
        }

        view.k = 1;
        view.eye.copy(camCurEye);
        view.target.copy(camCurTgt);

        if (phaseT >= dur) {
          phase = 'shatter';
          phaseT = 0;
          shatterDone = true;
          sheathRing.visible = false;
          white = 0.88;
          shake = 1.9;
          shockPost.at.copy(target).setY(target.y + 4);
          shockPost.r = 38;
          shockPost.p = 1.0;
          say('jceShatter', { p: target });
        }
      } else if (phase === 'shatter') {
        const dur = 1.52;
        const u = clamp(phaseT / dur, 0, 1);
        // 16 rapid cascading shatter waves obliterate the entire 32m kill zone simultaneously!
        const TOTAL_WAVES = 16;
        const wantWaves = Math.min(TOTAL_WAVES, Math.floor(phaseT / 0.032) + 1);
        while (shatterWaves < wantWaves) {
          triggerShatterWave(shatterWaves, TOTAL_WAVES, target, 30);
          shatterWaves++;
        }

        // Violently burst all 46 slash ribbons & 24 glass shards outward!
        const fadeOut = 1 - smooth5(clamp((u - 0.18) / 0.72, 0, 1));
        for (const s of slashes) {
          if (!s.active) continue;
          s.mesh.position.addScaledVector(s.outVel, dt);
          s.mesh.rotation.x += s.spin.x * dt;
          s.mesh.rotation.y += s.spin.y * dt;
          s.mat.uniforms.uTime.value = t;
          s.mat.uniforms.uBurst.value = 1.0;
          s.mat.uniforms.uFade.value = fadeOut;
        }
        shardMat.uniforms.uAlpha.value = fadeOut * 0.95;
        shardMat.uniforms.uFlash.value = 1 - u;
        for (const sh of shards) {
          sh.mesh.position.addScaledVector(sh.vel, dt);
          sh.vel.y -= 14 * dt;
          sh.mesh.rotation.x += sh.rotVel.x * dt;
          sh.mesh.rotation.y += sh.rotVel.y * dt;
          sh.mesh.rotation.z += sh.rotVel.z * dt;
        }
        dome.scale.setScalar(32 + u * 26);
        domeMat.uniforms.uTime.value = t;
        domeMat.uniforms.uShatter.value = 1.0;
        domeMat.uniforms.uAlpha.value = (1 - smooth5(clamp(u / 0.55, 0, 1))) * 0.85;

        // Pull back to the original dome framing as the seals burst.
        const wide=smooth5(phaseT/.53);
        view.eye.copy(target).addScaledVector(casterFwd,-36).addScaledVector(right,10);
        view.eye.y=Math.max(world.ground(view.eye.x,view.eye.z)+5.5,target.y+11.5);
        view.eye.lerp(camCurEye,1-wide);
        view.target.copy(target).setY(target.y+6.5).lerp(camCurTgt,1-wide);
        view.k = 1 - smooth5(clamp((u - 0.35) / 0.65, 0, 1));
        dark = 0.92 * (1 - smooth5(clamp((u - 0.25) / 0.75, 0, 1)));
        fov = 11 * (1 - smooth5(u));
        Object.assign(light, { x: target.x, y: target.y + 8, z: target.z, power: 3.2 * (1 - u), radius: 46, colour: [0.85, 1.95, 3.2] });

        if (phaseT >= dur) {
          phase = 'after';
          phaseT = 0;
          view.k = 0;
          dome.visible = false;
          for (const s of slashes) s.mesh.visible = false;
          for (const sh of shards) sh.mesh.visible = false;
        }
      } else if (phase === 'after') {
        const dur = 0.85;
        dark = Math.max(0, dark - dt * 1.8);
        fov = Math.max(0, fov - dt * 12);
        if (Math.random() < 0.55) {
          const a = Math.random() * TAU, rr = 22 * Math.sqrt(Math.random());
          const px = target.x + Math.cos(a) * rr, pz = target.z + Math.sin(a) * rr;
          fx?.spawn?.({
            kind: 1, x: px, y: Math.max(world.ground(px, pz), world.water) + 0.5, z: pz,
            vx: (Math.random() - 0.5) * 1.5, vy: 1.5 + 2.8 * Math.random(), vz: (Math.random() - 0.5) * 1.5,
            life: 0.7, size: [0.045, 0.012], colour: [0.65, 0.9, 1], alpha: 0.75,
          });
        }
        if (phaseT >= dur) {
          say('jceEnd');
          resetAll();
        }
      }

      return { phase, charge, target, sheathClicked, shatterDone };
    },
  };

  return api;
}
