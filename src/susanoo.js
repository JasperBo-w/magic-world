// 完全体·须佐能乎（Complete Body Susanoo）+ 因陀罗之矢（Indra's Arrow）
// 切到 U 键后：
//   - 左键：肋骨护体、半身骨架、覆甲和展翼。形态改变不接管玩家移动。
//   - 再按左键：三段连斩，剑气沿准星劈碎塔楼与大地。
//   - 右键按住 → 松手（开启期间）：须佐左臂拉开雷电大弓凝聚「因陀罗之矢」，松手以超音速沿 3D 准星轰穿远方并爆发 38 米紫蓝雷暴巨爆！
import * as THREE from 'three';
import { createChakraGuard } from './susanoo-guard.js';
import { createGuardEffects } from './susanoo-effects.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;
const AWAKEN = 1.68, SCALE = 1.7;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth5 = (t) => { const x = clamp(t, 0, 1); return x * x * x * (x * (x * 6 - 15) + 10); };

// Translucent glowing royal-purple chakra armor shader with upward flame ripples & neon Fresnel rim
function makeChakraMat(coreHex = '#1a063c', rimHex = '#a85cff', opacity = 0.66, blending = THREE.NormalBlending) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending,
    uniforms: {
      uTime: { value: 0 },
      uAlpha: { value: 0 },
      uSurge: { value: 0 },
      uCore: { value: new THREE.Color(coreHex) },
      uRim: { value: new THREE.Color(rimHex) },
      uOpacity: { value: opacity },
    },
    vertexShader: /* glsl */ `
      varying vec3 vN;
      varying vec3 vView;
      varying vec3 vW;
      void main() {
        vN = normalize(normalMatrix * normal);
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        vec4 mv = viewMatrix * w;
        vView = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vN;
      varying vec3 vView;
      varying vec3 vW;
      uniform float uTime;
      uniform float uAlpha;
      uniform float uSurge;
      uniform vec3 uCore;
      uniform vec3 uRim;
      uniform float uOpacity;
      void main() {
        if (uAlpha <= 0.001) discard;
        vec3 n = normalize(vN);
        vec3 v = normalize(vView);
        float ndv = abs(dot(n, v));
        float fres = pow(1.0 - ndv, 2.25);
        float flame = 0.5 + 0.5 * sin(vW.y * 2.2 - uTime * 7.2 + sin(vW.x * 1.9 + vW.z * 1.9) * 1.6);
        float ribs = pow(0.5 + 0.5 * sin(vW.y * 5.8 - uTime * 2.5), 4.0);
        vec3 col = mix(uCore, uRim, clamp(fres * 1.05 + flame * 0.24 + ribs * 0.14, 0.0, 1.0));
        col += vec3(0.74, 0.54, 1.0) * (pow(fres, 3.2) * 0.65 + uSurge * 0.42);
        float a = clamp((0.34 + fres * 0.68 + flame * 0.12) * uOpacity * uAlpha, 0.0, 0.94);
        gl_FragColor = vec4(col * (0.96 + 0.34 * uSurge), a);
      }`,
  });
}

// Crescent purple-flame sword slash wave shader
function makeWaveMat() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uAlpha: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uTime;
      uniform float uAlpha;
      void main() {
        if (uAlpha <= 0.001) discard;
        // Crescent arc across U (0..1) and sharp leading edge across V (0..1)
        float edge = sin(vUv.x * 3.14159265);
        float front = exp(-pow(abs(vUv.y - 0.86) / 0.115, 2.0));
        float tail = smoothstep(0.0, 0.88, vUv.y) * (1.0 - smoothstep(0.88, 1.0, vUv.y));
        float flare = 0.7 + 0.3 * sin(vUv.x * 28.0 - uTime * 24.0);
        vec3 col = mix(vec3(0.45, 0.12, 0.95), vec3(0.92, 0.78, 1.0), front);
        col += vec3(0.45, 0.85, 1.0) * front * flare * 0.55;
        float a = clamp((front * 1.45 + tail * 0.78) * edge * uAlpha, 0.0, 1.0);
        gl_FragColor = vec4(col * 1.65, a);
      }`,
  });
}

function makeCrescentGeo() {
  const segs = 28;
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const a = (u - 0.5) * 2.05; // wide sweeping crescent
    const rOut = 9.5;
    const rIn = 4.6 + 2.4 * Math.abs(u - 0.5);
    const s = Math.sin(a), c = Math.cos(a);
    pos.push(s * rIn, 0, c * rIn - rOut * 0.65);
    uv.push(u, 0);
    pos.push(s * rOut, 0, c * rOut - rOut * 0.65);
    uv.push(u, 1);
  }
  for (let i = 0; i < segs; i++) {
    const k = i * 2;
    idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  return geo;
}

export function createSusanoo({ scene, world, fx, fire, ruin, altar = null, onAreaHit, onOrbHit }) {
  const root = new THREE.Group();
  root.visible = false;
  scene?.add(root);

  root.name = 'AstralGuard';
  const guard = createChakraGuard(root), arcs = createGuardEffects(root);
  const { titan, projectile: indraProj } = guard;
  titan.scale.setScalar(SCALE);

  // A soft backlight for the rising ribs.
  const pillarMat = makeChakraMat('#3a0d82', '#d286ff', 0.54, THREE.AdditiveBlending);
  const auraPillar = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 6.2, 26, 20, 1, true), pillarMat);
  auraPillar.position.y = 13;
  auraPillar.visible = false;
  auraPillar.frustumCulled = false;
  root.add(auraPillar);

  // Pool of 6 Crescent Purple Sword Waves (Left-Click Attacks)
  const waveGeo = makeCrescentGeo();
  const waves = [];
  for (let i = 0; i < 6; i++) {
    const mat = makeWaveMat();
    const mesh = new THREE.Mesh(waveGeo, mat);
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.renderOrder = 11;
    root.add(mesh);
    waves.push({ mesh, mat, active: false, pos: V(), vel: V(), dir: V(), life: 0, maxLife: 1.3, hitStep: 0, roll: 0 });
  }

  // Lightning impact shell and ground pressure front.
  const indraBoomMat = makeChakraMat('#1b2478', '#8ad8ff', 0.76, THREE.AdditiveBlending);
  const indraBoomSphere = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), indraBoomMat);
  indraBoomSphere.visible = false;
  indraBoomSphere.frustumCulled = false;
  indraBoomSphere.renderOrder = 12;
  root.add(indraBoomSphere);

  const indraRingMat = makeChakraMat('#3c18a8', '#b8e8ff', 0.85, THREE.AdditiveBlending);
  const indraBoomRing = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.09, 10, 40), indraRingMat);
  indraBoomRing.rotation.x = Math.PI / 2;
  indraBoomRing.visible = false;
  indraBoomRing.frustumCulled = false;
  indraBoomRing.renderOrder = 12;
  root.add(indraBoomRing);

  // State
  let phase = 'idle'; // 'idle' | 'awaken' | 'active' | 'indraCharge' | 'dismiss'
  let t = 0;
  let phaseT = 0;
  let alpha = 0;
  let surge = 0;
  let slashT = 0;
  let slashCombo = 0;
  let slashCount = 0;
  let slashCooldown = 0;
  let indraCharge = 0;
  let indraFlying = false;
  let indraPos = V();
  let indraVel = V();
  let indraDir = V(0, 0, -1);
  let indraLife = 0, initialReach = 0;
  let indraBoomT = -1;
  let indraBoomPos = V();
  let indraBoomWaves = 0;
  let indraFiredCount = 0;
  let titanYaw = 0;
  let draw = 0, recoil = 0, currentCut = 0, cutPending = false, chase = 0;
  let lastCut = -2, blastRadius = 0, waveCount = 0;
  const cutTarget = V(), cutOrigin = V(), cutDir = V(), aimPoint = V();
  const pivot = V(), wantEye = V(), wantTgt = V();
  const cutDuration = .46;
  let camK = 0;
  let dark = 0;
  let shake = 0;
  let white = 0;
  let heat = 0;
  let fov = 0;

  const camCurEye = V();
  const camCurTgt = V();
  let camInit = false;
  const view = { k: 0, eye: V(), target: V() };
  const post = { on: false, centre: V(), radius: 1, power: 0, time: 0, warp: 0, glow: 0 };
  const light = { x: 0, y: -999, z: 0, power: 0, radius: 28, colour: [1.5, 0.65, 2.8] };
  const shockPost = { at: V(), r: 1, p: 0 };
  const up = V(0, 1, 0), fwd = V(), right = V(), forwardAxis = V(0, 0, 1), mLook = new THREE.Matrix4();

  function say(what, o) {
    try { api.say?.(what, o); } catch (e) {}
  }

  function spawnSwordWave(origin, dirVec, comboIdx) {
    waveCount++;
    const slot = waves.find((w) => !w.active) ?? waves[0];
    slot.active = true;
    slot.life = 0;
    slot.maxLife = 1.25;
    slot.hitStep = 0;
    slot.dir.copy(dirVec).normalize();
    slot.pos.copy(origin).addScaledVector(slot.dir, 6.8);
    slot.vel.copy(slot.dir).multiplyScalar(64);
    slot.roll = comboIdx === 0 ? .16 : comboIdx === 1 ? -.43 : Math.PI * .48;
    slot.mesh.position.copy(slot.pos);
    mLook.lookAt(slot.pos.clone().add(slot.dir), slot.pos, up);
    slot.mesh.quaternion.setFromRotationMatrix(mLook);
    slot.mesh.rotateZ(slot.roll);
    slot.mesh.scale.setScalar(1.15);
    slot.mesh.visible = true;
  }

  function triggerIndraBoom(pos) {
    indraFlying = false;
    indraProj.visible = false;
    indraBoomT = 0;
    indraBoomWaves = 0;
    indraBoomPos.copy(pos);
    indraBoomSphere.position.copy(pos);
    indraBoomSphere.scale.setScalar(2.0);
    indraBoomSphere.visible = true;
    indraBoomRing.position.copy(pos);
    indraBoomRing.scale.setScalar(2.2);
    indraBoomRing.visible = true;
    white = 0.32;
    shake = 1.34;
    shockPost.at.copy(pos); shockPost.r = 44; shockPost.p = 1.0;
    say('susanooIndraBoom', { p: pos });
  }

  function stepIndraBoom(dt) {
    if (indraBoomT < 0) return;
    indraBoomT += dt;
    const dur = 1.65;
    const u = clamp(indraBoomT / dur, 0, 1);
    const rad = 4 + 34 * smooth5(Math.min(1, u / 0.55));
    blastRadius = rad;
    indraBoomSphere.scale.setScalar(rad);
    indraBoomMat.uniforms.uTime.value = t;
    indraBoomMat.uniforms.uAlpha.value = (1 - smooth5(clamp((u - 0.35) / 0.65, 0, 1))) * 0.46;
    indraBoomMat.uniforms.uSurge.value = (1 - u) * 0.7;
    indraBoomRing.scale.setScalar(rad * 1.18);
    indraRingMat.uniforms.uTime.value = t;
    indraRingMat.uniforms.uAlpha.value = (1 - smooth5(clamp((u - 0.25) / 0.75, 0, 1))) * 0.95;
    indraRingMat.uniforms.uSurge.value = 1 - u;

    // 12 outward electric-violet shatter waves obliterating a 38m radius!
    const wantW = Math.min(12, Math.floor(indraBoomT / 0.045) + 1);
    while (indraBoomWaves < wantW) {
      const k = indraBoomWaves++;
      if (k === 0) {
        const gy = Math.max(world.ground(indraBoomPos.x, indraBoomPos.z), world.water);
        if (world.digs && world.ground(indraBoomPos.x, indraBoomPos.z) >= world.water) {
          try { world.dig(indraBoomPos.x, indraBoomPos.z, 19, 3.2); } catch (e) {}
        }
        try { ruin?.blast?.(V(indraBoomPos.x, gy + 2, indraBoomPos.z), 30, 6.8); } catch (e) {}
        try { ruin?.heave?.(indraBoomPos.x, indraBoomPos.z, 18, { sods: 42, clods: 96, power: 2.3, up: 1.7 }); } catch (e) {}
        try { fire?.scorch?.(indraBoomPos.x, indraBoomPos.z, 18); fire?.ignite?.(indraBoomPos.x, indraBoomPos.z, 12, 0.85); } catch (e) {}
        onOrbHit?.(indraBoomPos, 28, 4.5);
        onAreaHit?.(indraBoomPos, 36, 7.2, indraDir, 'susanooIndra');
      } else {
        const ang = ((k - 1) / 11) * TAU;
        const rr = 14 + (k % 2) * 12;
        const px = indraBoomPos.x + Math.cos(ang) * rr;
        const pz = indraBoomPos.z + Math.sin(ang) * rr;
        const py = Math.max(world.ground(px, pz), world.water);
        if (world.digs && world.ground(px, pz) >= world.water) {
          try { world.dig(px, pz, 8.5, 1.3); } catch (e) {}
        }
        try { ruin?.blast?.(V(px, py + 1.8, pz), 14, 5.2); } catch (e) {}
        try { ruin?.heave?.(px, pz, 8, { sods: 10, clods: 22, power: 1.5, up: 1.4 }); } catch (e) {}
        for (let q = 0; q < 14; q++) {
          const a2 = Math.random() * TAU, sp = 6 + 18 * Math.random();
          fx?.spawn?.({
            kind: 1, x: px, y: py + 1 + Math.random() * 6, z: pz,
            vx: Math.cos(a2) * sp, vy: 4 + 14 * Math.random(), vz: Math.sin(a2) * sp,
            life: 0.65 + 0.55 * Math.random(), size: [0.09, 0.02],
            colour: q % 2 === 0 ? [0.68, 0.86, 1] : [0.76, 0.36, 1], grav: -8, drag: 0.5,
          });
        }
      }
    }
    Object.assign(light, { x: indraBoomPos.x, y: indraBoomPos.y + 6, z: indraBoomPos.z, power: 3.4 * (1 - u), radius: 52, colour: [1.3, 0.9, 3.2] });
    if (indraBoomT >= dur) {
      indraBoomT = -1;
      indraBoomSphere.visible = false;
      indraBoomRing.visible = false;
    }
  }

  function resetAll() {
    phase = 'idle';
    t = 0; phaseT = 0; alpha = 0; surge = 0; slashT = 0; slashCooldown = 0; indraCharge = 0;
    indraFlying = false; indraBoomT = -1; camK = 0; camInit = false;
    dark = 0; shake = 0; white = 0; heat = 0; fov = 0;
    view.k = 0; post.on = false; shockPost.p = 0; light.power = 0;
    root.visible = false;
    auraPillar.visible = false;
    guard.reset(); arcs.clear();
    draw = recoil = chase = slashCombo = currentCut = indraBoomWaves = 0;
    cutPending = false; lastCut = -2;
    indraProj.visible = false;
    indraBoomSphere.visible = false;
    indraBoomRing.visible = false;
    for (const w of waves) { w.active = false; w.mesh.visible = false; }
  }

  const api = {
    say: null,
    get active() { return phase !== 'idle' || indraFlying || indraBoomT >= 0 || waves.some((w) => w.active); },
    get awakened() { return phase === 'awaken' || phase === 'active' || phase === 'indraCharge'; },
    get phase() { return phase; },
    get blocking() { return phase === 'awaken' && phaseT < 0.65; },
    get locked() { return false; }, // Player walks, infinite-jumps, dashes & aims freely inside Susanoo!
    get charge() { return phase === 'indraCharge' ? indraCharge : phase === 'awaken' ? clamp(phaseT / AWAKEN, 0, 1) : phase === 'active' ? 1 : 0; },
    get seat() { return api.awakened && t > AWAKEN*.18 ? guard.seat : null; },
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
      if (phase === 'active' || phase === 'awaken' || phase === 'indraCharge') return 'susanooCast';
      return 'susanooIdle';
    },
    get debug() {
      return {
        phase,
        form: phase === 'idle' ? 'idle' : t<AWAKEN*.23 ? 'ribs' : t<AWAKEN*.53 ? 'skeleton' : t<AWAKEN*.8 ? 'armor' : 'complete',
        awakened: api.awakened,
        alpha: +alpha.toFixed(2),
        slashCount, waveCount, currentCut, cutPending,
        draw: +draw.toFixed(3), recoil: +recoil.toFixed(3),
        tip: guard.arrowTip.toArray(), grip: guard.bowGrip.toArray(),
        impact: indraBoomPos.toArray(), target: aimPoint.toArray(),
        indraCharge: +indraCharge.toFixed(2),
        indraFiredCount,
        indraFlying,
        indraBoomT: +indraBoomT.toFixed(2),
        camK: +camK.toFixed(2),
      };
    },
    warm() { root.visible = true; },
    cool() { if (!api.active) root.visible = false; },
    awaken(walkerFeet, walkerYaw, camera) {
      root.visible = true;
      guard.show();
      phase = 'awaken';
      phaseT = 0;
      surge = 1.0;
      titanYaw = walkerYaw;
      titan.position.copy(walkerFeet);
      titan.rotation.y = titanYaw;
      guard.seat.copy(walkerFeet);
      auraPillar.visible = true;
      auraPillar.position.copy(walkerFeet).setY(walkerFeet.y + 13);
      camCurEye.copy(camera.position);
      camera.getWorldDirection(fwd);
      camCurTgt.copy(camera.position).addScaledVector(fwd, 20);
      camInit = true;
      shake = .76;
      white = .14;
      // Burst of royal-purple chakra flames around feet
      for (let i = 0; i < 42; i++) {
        const a = Math.random() * TAU, rr = 1.5 + 5.5 * Math.random();
        fx?.spawn?.({
          kind: 1, x: walkerFeet.x + Math.cos(a) * rr, y: walkerFeet.y + 0.5 + Math.random() * 4, z: walkerFeet.z + Math.sin(a) * rr,
          vx: Math.cos(a) * 4, vy: 4 + 12 * Math.random(), vz: Math.sin(a) * 4,
          life: 0.75 + 0.55 * Math.random(), size: [0.11, 0.025], colour: i % 2 === 0 ? [0.76, 0.42, 1] : [0.92, 0.8, 1], drag: 0.7,
        });
      }
      try { ruin?.blast?.(V(walkerFeet.x, walkerFeet.y + 1.5, walkerFeet.z), 9, 2.4); } catch (e) {}
      say('susanooAwaken', { p: walkerFeet });
    },
    slash(target) {
      if (phase !== 'active' || slashCooldown > 0 || draw > .45) return false;
      if (t - lastCut > 1.12) slashCombo = 0;
      lastCut = t;
      currentCut = slashCombo;
      slashCombo = (slashCombo + 1) % 3;
      slashCount++;
      slashT = slashCooldown = cutDuration;
      cutPending = true;
      cutTarget.copy(target);
      return true;
    },
    beginIndra(walkerFeet) {
      if (phase !== 'active' || cutPending || indraFlying) return false;
      phase = 'indraCharge'; phaseT = 0; indraCharge = 0;
      slashT = 0;
      say('susanooIndraCharge', { p: walkerFeet });
      return true;
    },
    releaseIndra(target) {
      if (phase !== 'indraCharge') return false;
      phase = 'active'; phaseT = 0;
      if (indraCharge < .25) {
        indraCharge = 0;
        say('susanooIndraCancel');
        return false;
      }
      indraFiredCount++;
      indraFlying = true; indraLife = 0;
      // The front of the visible bolt is also its collision point.
      indraPos.copy(guard.bowGrip);
      initialReach = indraPos.distanceTo(guard.arrowTip);
      indraDir.subVectors(target, indraPos).normalize();
      indraVel.copy(indraDir).multiplyScalar(118);
      indraProj.quaternion.setFromUnitVectors(forwardAxis, indraDir);
      indraProj.scale.setScalar(SCALE * (.65 + .35 * indraCharge));
      indraProj.visible = true;
      indraCharge = 0; recoil = 1;
      surge = 1; shake = .82; white = .14;
      say('susanooIndraFire', { p: indraPos });
      return true;
    },
    dismiss() {
      if (phase === 'idle' || phase === 'dismiss') return;
      phase = 'dismiss';
      phaseT = 0;
      indraCharge = 0;
      say('susanooDismiss');
    },
    cancel() {
      if (phase !== 'idle') say('susanooDismiss');
      resetAll();
    },
    update(dt, walker, camera, target) {
      t += dt;
      phaseT += dt;
      slashCooldown = Math.max(0, slashCooldown - dt);
      slashT = Math.max(0, slashT - dt);
      surge = Math.max(0, surge - dt * 1.8);
      shake = Math.max(0, shake - dt * 2.8);
      white = Math.max(0, white - dt * 2.6);
      shockPost.p = Math.max(0, shockPost.p - dt * 2.0);
      light.power = Math.max(0, light.power - dt * 3.5);

      aimPoint.copy(target);
      const rise = Math.min(1,t/AWAKEN);
      recoil = Math.max(0, recoil - dt * 3.9);
      draw = phase === 'indraCharge' ? smooth5(phaseT / .25) : Math.max(0, draw - dt * 3.45);
      fov += ((phase === 'indraCharge' ? 2.5 * indraCharge : 0) + 3.4 * recoil - fov) * (1 - Math.exp(-dt*10));
      pillarMat.uniforms.uTime.value = t;
      pillarMat.uniforms.uSurge.value = surge;

      // Phase transitions & alpha
      if (phase === 'awaken') {
        const u = rise;
        alpha = smooth5((u-.36) / .32);
        auraPillar.visible = u < 0.95;
        auraPillar.scale.set(1.25 - 0.35 * u, 0.6 + 0.6 * u, 1.25 - 0.35 * u);
        pillarMat.uniforms.uAlpha.value = (1 - u) * .19;
        auraPillar.position.copy(walker.feet).setY(walker.feet.y + 13);
        dark += (0.28 - dark) * Math.min(1, dt * 4);
        if (phaseT >= AWAKEN) {
          phase = 'active';
          phaseT = 0;
          auraPillar.visible = false;
          surge = .68;
          shake = .48;
          say('susanooUnfold',{p:walker.feet});
        }
      } else if (phase === 'active') {
        alpha += (1 - alpha) * Math.min(1, dt * 6);
        dark += (0.24 - dark) * Math.min(1, dt * 3);
      } else if (phase === 'indraCharge') {
        alpha = 1;
        indraCharge = clamp(phaseT / 1.05, 0, 1);
        surge = Math.max(surge, 0.4 + 0.6 * indraCharge);
        dark += (0.65 * indraCharge - dark) * Math.min(1, dt * 4);
        if (Math.random() < 0.9) {
          const a = Math.random() * TAU, rr = 3.5 * (1 - indraCharge) + 1.2;
          const p = walker.feet;
          fx?.spawn?.({
            kind: 1, x: p.x + Math.cos(a) * rr, y: p.y + 7.6 + (Math.random() - 0.5) * 3, z: p.z + Math.sin(a) * rr,
            vx: -Math.cos(a) * 6, vy: (Math.random() - 0.5) * 3, vz: -Math.sin(a) * 6,
            life: 0.24, size: [0.08, 0.02], colour: [0.68, 0.88, 1], alpha: 0.95,
          });
        }
      } else if (phase === 'dismiss') {
        alpha = Math.max(0, alpha - dt * 2.2);
        dark = Math.max(0, dark - dt * 2.0);
        fov = Math.max(0, fov - dt * 14);
        if (alpha <= 0.01 && !indraFlying && indraBoomT < 0 && !waves.some((w) => w.active)) {
          resetAll();
          return api.debug;
        }
      }

      // Position & animate Susanoo Titan tracking player smoothly!
      if (phase === 'awaken' || alpha > 0.01) {
        const f = walker.feet;
        titan.position.lerp(f, 1 - Math.exp(-dt * 18));
        const targetYaw = walker.yaw;
        const dy = Math.atan2(Math.sin(targetYaw - titanYaw), Math.cos(targetYaw - titanYaw));
        titanYaw += dy * (1 - Math.exp(-dt * 10));
        titan.rotation.y = titanYaw;

        const attack = slashT > 0 ? 1 - slashT / cutDuration : 0;
        const behind = (f.x-camera.position.x)*Math.sin(titanYaw)+(f.z-camera.position.z)*Math.cos(titanYaw);
        chase += (smooth5(behind/8)*smooth5((t-AWAKEN+.17)/.57)-chase)*(1-Math.exp(-dt*15));
        guard.animate({dt, t, alpha, surge, rise, walker, draw, charge:indraCharge, chase,
          attack, combo:currentCut, target, recoil});
        if (cutPending && attack >= (currentCut === 2 ? .46 : .37)) {
          cutPending = false;
          cutOrigin.copy(f).setY(f.y + 7.2*SCALE);
          cutDir.subVectors(cutTarget,cutOrigin).normalize();
          spawnSwordWave(cutOrigin,cutDir,currentCut);
          surge = currentCut === 2 ? 1 : .66;
          shake = Math.max(shake,currentCut === 2 ? .92 : .48);
          say('susanooSlash',{p:cutOrigin,combo:currentCut});
        }

        if (Math.random() < 0.75) {
          const a = Math.random() * TAU, rr = 2.2 + 3.5 * Math.random();
          fx?.spawn?.({
            kind: 1, x: f.x + Math.cos(a) * rr, y: f.y + 1.5 + Math.random() * 9.5, z: f.z + Math.sin(a) * rr,
            vx: (Math.random() - 0.5) * 1.4, vy: 2.2 + 3.2 * Math.random(), vz: (Math.random() - 0.5) * 1.4,
            life: 0.45 + 0.35 * Math.random(), size: [0.08, 0.02], colour: [0.76, 0.42, 1], alpha: 0.85,
          });
        }

        Object.assign(light, {
          x: f.x, y: f.y + 8.5*SCALE, z: f.z,
          power: Math.max(light.power, 1.55 * alpha), radius: 32, colour: [1.55, 0.62, 2.9],
        });
      }

      // Silky Over-the-Shoulder Titan Camera tracking live 360° yaw & pitch!
      const wantCam = api.awakened ? 1 : 0;
      camK += (wantCam - camK) * Math.min(1, dt * (wantCam ? 4.2 : 5.2));
      view.k = smooth5(camK);
      if (view.k > 0.002 && camInit) {
        const sy = Math.sin(walker.yaw), cy = Math.cos(walker.yaw);
        const cp = Math.cos(walker.pitch), sp = Math.sin(walker.pitch);
        // Aim direction from walker yaw & pitch (positive pitch looks down)
        fwd.set(sy * cp, -sp, cy * cp).normalize();
        right.crossVectors(fwd, up);
        if (right.lengthSq() < 1e-4) right.set(1, 0, 0);
        else right.normalize();

        const grow = smooth5((rise-.1)/.51);
        pivot.copy(walker.feet).setY(walker.feet.y + 1.58 + 12.65*grow);
        const backDist = 6.6 + 29.3*grow - 5.6*chase - 10.4*draw;
        const sideOff = 1.9 + 5.3*grow + 12.1*chase + 1.3*draw;
        wantEye.copy(pivot).addScaledVector(fwd,-backDist).addScaledVector(right,sideOff);
        wantEye.y = Math.max(world.ground(wantEye.x,wantEye.z)+1.6, wantEye.y+.75+3.55*grow-1.27*draw);
        wantTgt.copy(pivot).addScaledVector(fwd,4+35*grow);
        wantTgt.y += 1.8*Math.sin(grow*Math.PI) - 5.7*grow*chase;

        const damp = 1 - Math.exp(-dt * 10.5);
        camCurEye.lerp(wantEye, damp);
        camCurTgt.lerp(wantTgt, damp);
        view.eye.copy(camCurEye);
        view.target.copy(camCurTgt);
      }

      // Update Crescent Sword Waves (Left-Click Attacks)
      for (const w of waves) {
        if (!w.active) continue;
        w.life += dt;
        w.pos.addScaledVector(w.vel, dt);
        w.mesh.position.copy(w.pos);
        const u = clamp(w.life / w.maxLife, 0, 1);
        w.mesh.scale.setScalar(1.56 + u * 1.1);
        w.mat.uniforms.uTime.value = t;
        w.mat.uniforms.uAlpha.value = (1 - smooth5(clamp((u - 0.55) / 0.45, 0, 1))) * 0.96;

        // Always check Boss / orb collision mid-air (Susanoo's 22m giant waves fly high above ground!)
        if (!w.bossHit && onAreaHit) {
          if (onAreaHit(w.pos, 11.5, 4.2, w.dir, 'susanooSlash')) w.bossHit = true;
        }
        // Carve destruction continuously as the giant purple crescent wave sweeps forward!
        const floor = Math.max(world.ground(w.pos.x, w.pos.z), world.water);
        const nearGround = w.pos.y <= floor + 6.5;
        const hitRuin = Boolean(ruin?.touches?.(w.pos, 3.8));
        if ((nearGround || hitRuin) && w.life > w.hitStep * 0.085) {
          w.hitStep++;
          const py = Math.max(w.pos.y, floor + 0.8);
          if (world.digs && nearGround && world.ground(w.pos.x, w.pos.z) >= world.water) {
            try { world.dig(w.pos.x, w.pos.z, 6.2, 1.35); } catch (e) {}
          }
          try { ruin?.blast?.(V(w.pos.x, py, w.pos.z), 10.5, 4.4); } catch (e) {}
          if (nearGround) {
            try { ruin?.heave?.(w.pos.x, w.pos.z, 6.5, { sods: 8, clods: 18, power: 1.4, up: 1.3 }); } catch (e) {}
            try { fire?.scorch?.(w.pos.x, w.pos.z, 5.5); fire?.ignite?.(w.pos.x, w.pos.z, 4.2, 0.7); } catch (e) {}
          }
          onOrbHit?.(V(w.pos.x, py, w.pos.z), 9.5, 2.5);
          if (!w.bossHit) {
            if (onAreaHit?.(V(w.pos.x, py, w.pos.z), 11, 3.8, w.dir, 'susanooSlash')) w.bossHit = true;
          }
          if (w.hitStep === 1) say('susanooWaveHit', { p: w.pos });
        }
        if (Math.random() < 0.85) {
          fx?.spawn?.({
            kind: 1, x: w.pos.x + (Math.random() - 0.5) * 6, y: w.pos.y + (Math.random() - 0.5) * 2.5, z: w.pos.z + (Math.random() - 0.5) * 6,
            vx: -w.dir.x * 5, vy: 1 + 4 * Math.random(), vz: -w.dir.z * 5,
            life: 0.35, size: [0.09, 0.02], colour: [0.82, 0.48, 1], alpha: 0.9,
          });
        }
        if (w.life >= w.maxLife) {
          w.active = false;
          w.mesh.visible = false;
        }
      }

      // Update Flying Indra's Arrow Projectile
      if (indraFlying) {
        indraLife += dt;
        // Sweep the nocked length on frame one as well, including targets inside the bow.
        const distance = dt * indraVel.length() + initialReach;
        initialReach = 0;
        const land = world.aim(indraPos, indraDir, distance);
        const hit = ruin?.ray?.(indraPos, indraDir, land.dist);
        const bossHit = altar?.ray?.(indraPos, indraDir, hit ?? land.dist) ?? null;
        const bestDist = bossHit ?? hit ?? land.dist;
        indraPos.addScaledVector(indraDir, bestDist);
        indraProj.position.copy(indraPos).addScaledVector(indraDir, -12.7 * indraProj.scale.z);
        indraProj.rotateZ(dt * 8);
        for (let i = 0; i < 3; i++) {
          fx?.spawn?.({
            kind: 1, x: indraPos.x + (Math.random() - 0.5) * 1.5, y: indraPos.y + (Math.random() - 0.5) * 1.5, z: indraPos.z + (Math.random() - 0.5) * 1.5,
            vx: -indraDir.x * 10 + (Math.random() - 0.5) * 4, vy: (Math.random() - 0.5) * 4, vz: -indraDir.z * 10 + (Math.random() - 0.5) * 4,
            life: 0.32, size: [0.12, 0.025], colour: i % 2 === 0 ? [0.72, 0.92, 1] : [0.78, 0.42, 1], alpha: 0.95,
          });
        }
        const floor = Math.max(world.ground(indraPos.x, indraPos.z), world.water);
        if (!land.none || indraPos.y <= floor + .08 || hit != null || bossHit != null || indraLife >= 1.6) {
          if (indraPos.y < floor) indraPos.y = floor;
          triggerIndraBoom(indraPos);
        }
      }

      stepIndraBoom(dt);
      arcs.update({camera, guard, t, rise, attack: slashT>0 ? 1-slashT/cutDuration : 0,
        charge:indraCharge, boom:indraBoomT, impact:indraBoomPos, radius:blastRadius,
        projectile:indraFlying ? indraProj : null});
      return api;
    },
  };

  return api;
}
