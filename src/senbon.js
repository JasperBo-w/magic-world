import * as THREE from 'three';

// 卍解·千本樱景严（死神 / 朽木白哉）
// 原作演出：白哉竖握千本樱，松手让刀身垂直落下、无声没入地面（水面般的涟漪）——低语「卍解」——
// 两侧地面升起两列望不到头的巨大刀刃（「千本樱景严」）——巨刃齐齐碎成亿万粉色刀刃花瓣，环绕使用者呼啸——
// 一抬手，樱花刀刃洪流奔涌向前，吞没目标，在落点卷成樱花漩涡，把一切切成碎片。
//
// 操作：左键按住 → 落刀 + 巨刃升起 + 碎为花瓣环绕（按住期间一直护身环绕）；松手 → 花瓣洪流冲向准星，落点形成樱花漩涡。
//   begin(feet, camera)       开始卍解
//   release(target)           花瓣洪流冲向 target（若还在升刃阶段，会在碎裂后自动出手）
//   update(dt, camera, aim)   每帧；返回 { phase, charge }
//   cancel()                  立即收起

const TAU = Math.PI * 2;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (a, b, v) => { const t = clamp01((v - a) / Math.max(1e-6, b - a)); return t * t * (3 - 2 * t); };

const T = Object.freeze({
  DROP: 0.55,      // 刀身落下、没入地面
  RISE: 1.25,      // 两列巨刃升起（从 DROP 开始计）
  SCATTER: 0.5,    // 巨刃碎成花瓣
  FLOOD: 1.05,     // 花瓣洪流飞向目标
  VORTEX: 2.4,     // 落点樱花漩涡
  RETURN: 1.1,     // 花瓣散去
  MAX_STORM: 9,    // 护身环绕最长时间，到时自动出手
});
const PETALS = 5200, BLADES = 2 * 26;

export function createSenbon({ scene, world, fx, ruin, onAreaHit }) {
  let say = () => {};
  const root = new THREE.Group(); root.visible = false; scene.add(root);

  // ---- 千本樱（落下的刀） ----
  const swordShape = new THREE.Shape();
  swordShape.moveTo(-0.035, 0); swordShape.lineTo(0.035, 0); swordShape.lineTo(0.03, 1.0); swordShape.lineTo(0, 1.12); swordShape.lineTo(-0.03, 1.0); swordShape.closePath();
  const swordGeo = new THREE.ExtrudeGeometry(swordShape, { depth: 0.008, bevelEnabled: false }); swordGeo.translate(0, 0, -0.004);
  const steel = new THREE.MeshStandardMaterial({ color: 0xe8ecf4, metalness: 1, roughness: 0.18, emissive: 0x2a1622 });
  const sword = new THREE.Group();
  const blade = new THREE.Mesh(swordGeo, steel); blade.rotation.z = Math.PI; sword.add(blade); // 刀尖朝下
  const guard = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.02, 24), new THREE.MeshStandardMaterial({ color: 0x1a1a1a, metalness: 0.6, roughness: 0.4 })); sword.add(guard);
  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.26, 10), new THREE.MeshStandardMaterial({ color: 0xf2efe8, roughness: 0.8 })); hilt.position.y = 0.14; sword.add(hilt);
  root.add(sword);

  // ---- 涟漪（刀没入地面处，水面般荡开） ----
  const rippleMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uT: { value: 0 }, uA: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `varying vec2 vUv; uniform float uT; uniform float uA;
      void main(){ float r = length(vUv - 0.5) * 2.0; if (r > 1.0) discard;
        float w = 0.0; for (int i = 0; i < 4; i++) { float f = fract(uT * 0.55 - float(i) * 0.22); w += exp(-pow((r - f) / 0.018, 2.0)) * (1.0 - f); }
        gl_FragColor = vec4(vec3(1.0, 0.78, 0.88) * w * 1.6, w * uA); }`,
  });
  const ripple = new THREE.Mesh(new THREE.PlaneGeometry(26, 26), rippleMat); ripple.rotation.x = -Math.PI / 2; root.add(ripple);

  // ---- 两列巨刃（千本樱景严） ----
  const bigShape = new THREE.Shape();
  bigShape.moveTo(-0.5, 0); bigShape.lineTo(0.5, 0); bigShape.lineTo(0.42, 0.86); bigShape.lineTo(0, 1); bigShape.lineTo(-0.42, 0.86); bigShape.closePath();
  const bigGeo = new THREE.ExtrudeGeometry(bigShape, { depth: 0.06, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 1 }); bigGeo.translate(0, 0, -0.03);
  const bigMat = new THREE.MeshStandardMaterial({ color: 0xdfe4ee, metalness: 1, roughness: 0.14, emissive: 0x5a2040, emissiveIntensity: 0.35, transparent: true });
  const blades = new THREE.InstancedMesh(bigGeo, bigMat, BLADES); blades.frustumCulled = false; root.add(blades);
  const bladeInfo = [];
  for (let i = 0; i < BLADES; i++) {
    const side = i < BLADES / 2 ? -1 : 1, k = i % (BLADES / 2);
    bladeInfo.push({ side, along: -10 + k * 4.2 + Math.random() * 0.8, out: 7.5 + Math.random() * 1.2 + k * 0.08, h: 11 + Math.random() * 6, w: 1.6 + Math.random() * 0.5, delay: k * 0.028 + Math.random() * 0.05, tilt: (Math.random() - 0.5) * 0.08 });
  }

  // ---- 刀刃花瓣 ----
  const petalGeo = new THREE.BufferGeometry();
  // 一片樱花瓣：细长、尖端略凹，像小刀片
  petalGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, -0.5, 0, 0.32, -0.05, 0, 0.12, 0.5, 0, 0, 0.36, 0, -0.12, 0.5, 0, -0.32, -0.05, 0], 3));
  petalGeo.setAttribute('uv', new THREE.Float32BufferAttribute([0.5, 0, 1, 0.45, 0.68, 1, 0.5, 0.86, 0.32, 1, 0, 0.45], 2));
  petalGeo.setIndex([0, 1, 3, 1, 2, 3, 0, 3, 5, 3, 4, 5]);
  const petalMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uFade: { value: 1 }, uT: { value: 0 } },
    vertexShader: `attribute float aSeed; varying vec2 vUv; varying float vGlint; uniform float uT;
      void main(){ vUv = uv; vec4 wp = instanceMatrix * vec4(position, 1.0);
        vec3 n = normalize(mat3(instanceMatrix) * vec3(0.0, 0.0, 1.0));
        vec4 mv = modelViewMatrix * wp; vec3 vn = normalize(normalMatrix * n);
        vGlint = pow(abs(dot(vn, normalize(-mv.xyz))), 18.0) + 0.25 * step(0.97, fract(aSeed * 13.7 + uT * 2.3));
        gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec2 vUv; varying float vGlint; uniform float uFade;
      void main(){ float edge = smoothstep(0.0, 0.5, min(vUv.x, 1.0 - vUv.x)) ;
        vec3 pink = mix(vec3(1.0, 0.36, 0.6), vec3(1.0, 0.82, 0.9), vUv.y);
        vec3 col = pink * (0.55 + 0.6 * edge) + vec3(1.0, 0.95, 0.98) * vGlint * 2.4;
        gl_FragColor = vec4(col * uFade, uFade); }`,
  });
  const petals = new THREE.InstancedMesh(petalGeo, petalMat, PETALS); petals.frustumCulled = false; petals.count = 0; root.add(petals);
  const seedArr = new Float32Array(PETALS); for (let i = 0; i < PETALS; i++) seedArr[i] = Math.random();
  petalGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seedArr, 1));
  const P = [];
  for (let i = 0; i < PETALS; i++) {
    P.push({
      a: Math.random() * TAU, r: 2.2 + Math.pow(Math.random(), 0.7) * 7.5, y: 0.2 + Math.random() * 7, w: (0.7 + Math.random() * 1.1) * (Math.random() < 0.12 ? -1 : 1),
      bob: Math.random() * TAU, s: 0.09 + Math.random() * 0.1, spin: V(Math.random() * 9 - 4.5, Math.random() * 9 - 4.5, Math.random() * 9 - 4.5), rot: V(Math.random() * TAU, Math.random() * TAU, Math.random() * TAU),
      blade: Math.floor(Math.random() * BLADES), u: Math.random(), delay: Math.random() * 0.45, lane: V(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(2.6),
      vr: 1.5 + Math.random() * 9, vy: Math.random() * 16, vw: (2.2 + Math.random() * 2.5),
    });
  }

  // ---- 文字「卍解」「千本樱景严」 ----
  let words = null;
  const showWords = (txt, sub) => {
    if (typeof document === 'undefined' || !document.body) return;
    if (!words) {
      words = document.createElement('div');
      Object.assign(words.style, { position: 'fixed', left: '0', right: '0', top: '34%', textAlign: 'center', pointerEvents: 'none', zIndex: 40, fontFamily: '"STKaiti","KaiTi","Noto Serif SC",serif', color: '#fff', textShadow: '0 0 18px rgba(255,120,170,0.9), 0 0 2px #000', transition: 'opacity 0.5s', opacity: '0' });
      document.body.appendChild(words);
    }
    words.innerHTML = `<div style="font-size:64px;letter-spacing:0.4em">${txt}</div>${sub ? `<div style="font-size:26px;letter-spacing:0.6em;margin-top:8px;color:#ffd6e6">${sub}</div>` : ''}`;
    words.style.opacity = '1';
  };
  const hideWords = () => { if (words) words.style.opacity = '0'; };

  // ---- 状态 ----
  const st = { phase: 'idle', t: 0, total: 0, origin: V(), fwd: V(0, 0, -1), right: V(1, 0, 0), target: V(), from: V(), wantFire: false, hitT: 0, shake: 0, fov: 0, said: {} };
  const light = { x: 0, y: 0, z: 0, power: 0, radius: 18, colour: [1, 0.45, 0.7] };
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = V(), pos = V(), tmp = V(), tmp2 = V();
  const ground = (x, z) => Math.max(world.ground(x, z), world.water ?? -1e9);

  function bladeBase(b, out) {
    return out.copy(st.origin).addScaledVector(st.right, b.side * b.out).addScaledVector(st.fwd, b.along);
  }
  function hitAt(p, r, power) {
    try { ruin?.blast?.(V(p.x, p.y + 1.2, p.z), r, power); } catch (err) {}
    try { ruin?.heave?.(p.x, p.z, r * 0.55, { sods: 6, clods: 14, power: 0.9, up: 1.1 }); } catch (err) {}
    try { onAreaHit?.(p, r * 1.1, power * 0.3, st.fwd, 'senbon'); } catch (err) {}
    try { world.mark?.(p.x, p.z, r * 0.5, 0, 0.5); } catch (err) {}
  }

  function scatterNow() {
    st.phase = 'storm'; st.t = 0; petals.count = PETALS;
    say('senbonScatter', { x: st.origin.x, y: st.origin.y + 6, z: st.origin.z });
    showWords('卍解', '千本樱景严');

    // 起飞时每片花瓣从所属巨刃的表面出发
    for (const p of P) { const b = bladeInfo[p.blade]; bladeBase(b, tmp); p.sx = tmp.x + (Math.random() - 0.5) * b.w; p.sy = tmp.y + p.u * b.h; p.sz = tmp.z; }
  }

  function placePetals(dt) {
    const ph = st.phase, t = st.t, c = st.origin;
    petalMat.uniforms.uT.value = st.total;
    const tgt = st.target;
    for (let i = 0; i < petals.count; i++) {
      const p = P[i];
      p.rot.addScaledVector(p.spin, dt);
      // 环绕使用者的位置
      p.a += p.w * dt * (ph === 'storm' ? 1.4 : 1);
      const orbit = tmp.set(c.x + Math.cos(p.a) * p.r, c.y + p.y + Math.sin(st.total * 1.3 + p.bob) * 0.6, c.z + Math.sin(p.a) * p.r);
      if (ph === 'storm') {
        const k = smooth(0, T.SCATTER + p.delay, t);
        pos.set(p.sx, p.sy, p.sz).lerp(orbit, k);
      } else if (ph === 'flood') {
        // 洪流：从环绕位置汇成一束，沿弧线奔向目标
        const u = clamp01((t - p.delay * 0.6) / (T.FLOOD * 0.75));
        const e2 = u * u * (3 - 2 * u);
        tmp2.copy(st.from).lerp(tgt, e2); tmp2.y += Math.sin(e2 * Math.PI) * 6;
        const spread = 1.2 + 2.2 * Math.sin(e2 * Math.PI);
        tmp2.addScaledVector(p.lane, spread);
        const lead = smooth(0, 0.18, u);
        pos.copy(orbit).lerp(tmp2, lead);
        if (u >= 1) { p.va = Math.atan2(pos.z - tgt.z, pos.x - tgt.x); }
      } else if (ph === 'vortex' || ph === 'return') {
        // 樱花漩涡：越高越宽，越往里转得越快
        p.va = (p.va ?? p.a) + (p.vw + 6 / (1 + p.vr)) * dt;
        const h = (p.vy + st.total * 3 * (0.4 + p.u)) % 18, R = p.vr * (0.45 + h / 14);
        pos.set(tgt.x + Math.cos(p.va) * R, tgt.y + h, tgt.z + Math.sin(p.va) * R);
        if (ph === 'return') { const k = smooth(0, T.RETURN, t); pos.y += k * 10 * p.u; pos.x += Math.cos(p.va) * k * 12; pos.z += Math.sin(p.va) * k * 12; }
      }
      q.setFromEuler(e.set(p.rot.x, p.rot.y, p.rot.z));
      m4.compose(pos, q, sc.setScalar(p.s * (ph === 'storm' ? smooth(0, 0.3, t) : 1)));
      petals.setMatrixAt(i, m4);
    }
    petals.instanceMatrix.needsUpdate = true;
    petalMat.uniforms.uFade.value = ph === 'return' ? 1 - smooth(0.2, T.RETURN, t) : 1;
  }

  function placeBlades() {
    const t = st.t - T.DROP;
    const aerial = st.origin.y > ground(st.origin.x, st.origin.z) + 1.8;
    for (let i = 0; i < BLADES; i++) {
      const b = bladeInfo[i];
      const k = st.phase === 'rise' ? smooth(b.delay, b.delay + 0.55, t) : 1;
      bladeBase(b, pos); pos.y = (aerial ? st.origin.y : ground(pos.x, pos.z)) - b.h * (1 - k) - 0.3;
      q.setFromEuler(e.set(0, Math.atan2(st.fwd.x, st.fwd.z) + Math.PI / 2, b.tilt * b.side));
      m4.compose(pos, q, sc.set(b.w, b.h, 1)); blades.setMatrixAt(i, m4);
    }
    blades.instanceMatrix.needsUpdate = true;
  }

  const api = {
    set say(fn) { say = typeof fn === 'function' ? fn : () => {}; },
    get active() { return st.phase !== 'idle'; },
    get phase() { return st.phase; },
    get blocking() { return st.phase === 'rise'; },
    get shake() { return st.shake; },
    get fov() { return st.fov; },
    get light() { return light; },
    get charge() { return st.phase === 'rise' ? clamp01(st.t / (T.DROP + T.RISE)) : st.phase === 'storm' ? 1 : 0; },
    get canFire() { return st.phase === 'storm' && st.t > T.SCATTER * 0.6; },
    get debug() { return { phase: st.phase, t: +st.t.toFixed(2), petals: petals.count }; },
    begin(feet, camera) {
      if (st.phase !== 'idle') return false;
      camera.getWorldDirection(st.fwd); st.fwd.y = 0; if (st.fwd.lengthSq() < 1e-4) st.fwd.set(0, 0, -1); st.fwd.normalize();
      st.right.set(-st.fwd.z, 0, st.fwd.x);
      st.origin.copy(feet); st.origin.y = Math.max(feet.y, ground(feet.x, feet.z));
      st.phase = 'rise'; st.t = 0; st.total = 0; st.wantFire = false; st.said = {};
      root.visible = true; sword.visible = true; blades.visible = true; bigMat.opacity = 1; petals.count = 0; ripple.visible = true;
      ripple.position.set(st.origin.x + st.fwd.x * 1.6, st.origin.y + 0.05, st.origin.z + st.fwd.z * 1.6);
      placeBlades();
      say('senbonDrop', { x: ripple.position.x, y: st.origin.y, z: ripple.position.z });
      return true;
    },
    aim(target) { if (st.phase === 'rise' || st.phase === 'storm') st.target.copy(target); },
    release(target) {
      if (st.phase === 'rise') { st.wantFire = true; st.target.copy(target); return 'queued'; }
      if (st.phase !== 'storm') return null;
      st.target.copy(target); st.target.y = Math.max(target.y, ground(target.x, target.z));
      st.from.set(st.origin.x, st.origin.y + 4, st.origin.z);
      st.phase = 'flood'; st.t = 0; st.hitT = 0;
      say('senbonFlood', { x: st.origin.x, y: st.origin.y + 3, z: st.origin.z, tx: st.target.x, tz: st.target.z });
      return 'flood';
    },
    cancel() {
      if (st.phase === 'idle') return;
      st.phase = 'idle'; root.visible = false; petals.count = 0; hideWords(); st.shake = 0; st.fov = 0; light.power = 0;
      say('senbonEnd', { cancelled: true });
    },
    update(dt, camera) {
      if (st.phase === 'idle') return { phase: 'idle', charge: 0 };
      st.t += dt;
      const titleEnd = T.DROP + T.RISE + 1.4;
      if (st.total < titleEnd && st.total + dt >= titleEnd) hideWords();
      st.total += dt;
      st.shake *= Math.exp(-dt * 3); st.fov *= Math.exp(-dt * 2.5);
      light.power *= Math.exp(-dt * 2);
      rippleMat.uniforms.uT.value = st.total;
      if (st.phase === 'rise') {
        // 刀从手中落下，刀尖朝下没入地面
        const hand = tmp.copy(st.origin).addScaledVector(st.fwd, 1.6); hand.y = st.origin.y + 1.3;
        const g = ground(hand.x, hand.z);
        const f = clamp01(st.t / T.DROP);
        sword.position.set(hand.x, hand.y + (g - 0.5 - hand.y) * f * f, hand.z);
        sword.rotation.set(0, Math.atan2(st.fwd.x, st.fwd.z), 0);
        if (f >= 1 && !st.said.sink) { st.said.sink = true; sword.visible = false; say('senbonSink', { x: hand.x, y: g, z: hand.z }); st.shake = 0.25; showWords('卍解', ''); }
        rippleMat.uniforms.uA.value = f >= 1 ? 1 : 0;
        if (st.t > T.DROP && !st.said.rise) { st.said.rise = true; say('senbonRise', { x: st.origin.x, y: st.origin.y, z: st.origin.z }); }
        if (st.t > T.DROP) { st.shake = Math.max(st.shake, 0.55); for (let n = 0; n < 6; n++) { const b = bladeInfo[(Math.random() * BLADES) | 0]; bladeBase(b, tmp2); fx?.spawn?.({ quick: true, kind: 2, x: tmp2.x, y: ground(tmp2.x, tmp2.z) + 0.3, z: tmp2.z, vx: fx.rnd?.(3) ?? 0, vy: 2 + Math.random() * 4, vz: fx.rnd?.(3) ?? 0, life: 1.2, size: [0.8, 3], colour: [0.72, 0.66, 0.6], alpha: 0.25, drag: 1.2 }); } }
        placeBlades();
        light.x = st.origin.x; light.y = st.origin.y + 6; light.z = st.origin.z; light.power = Math.max(light.power, 0.6 * smooth(T.DROP, T.DROP + T.RISE, st.t)); light.radius = 22;
        if (st.t >= T.DROP + T.RISE) { scatterNow(); if (!st.wantFire) {} }
      } else if (st.phase === 'storm') {
        // 巨刃从刀尖开始碎成花瓣
        bigMat.opacity = 1 - smooth(0, T.SCATTER, st.t); blades.visible = bigMat.opacity > 0.01;
        rippleMat.uniforms.uA.value = 1 - smooth(0, 0.8, st.t);
        if (st.t < 0.1) { st.shake = Math.max(st.shake, 0.6); st.fov = Math.max(st.fov, 6); light.power = 1.4; }
        light.x = st.origin.x; light.y = st.origin.y + 4; light.z = st.origin.z; light.power = Math.max(light.power, 0.5); light.radius = 16;
        if (st.wantFire && st.t > T.SCATTER + 0.25) { st.wantFire = false; api.release(st.target); }
        else if (st.t > T.MAX_STORM) api.release(st.target.lengthSq() ? st.target : tmp.copy(st.origin).addScaledVector(st.fwd, 30));
      } else if (st.phase === 'flood') {
        // 洪流头部沿途切开建筑；抵达后持续切割
        const head = clamp01(st.t / (T.FLOOD * 0.75));
        st.hitT -= dt;
        if (st.hitT <= 0) {
          st.hitT = 0.12;
          tmp.copy(st.from).lerp(st.target, head); tmp.y = ground(tmp.x, tmp.z);
          hitAt(tmp, head < 1 ? 4.5 : 8, head < 1 ? 2.2 : 3.6);
          if (head >= 1 && !st.said.land) { st.said.land = true; say('senbonVortex', { x: st.target.x, y: st.target.y + 4, z: st.target.z }); st.shake = Math.max(st.shake, 0.9); st.fov = Math.max(st.fov, 8); }
        }
        light.x = st.target.x; light.y = st.target.y + 5; light.z = st.target.z; light.power = Math.max(light.power, 1.1 * head); light.radius = 20;
        if (st.t >= T.FLOOD) { st.phase = 'vortex'; st.t = 0; st.hitT = 0; }
      } else if (st.phase === 'vortex') {
        st.hitT -= dt;
        if (st.hitT <= 0) { st.hitT = 0.22; const a = Math.random() * TAU, r = Math.random() * 6; hitAt(tmp.set(st.target.x + Math.cos(a) * r, st.target.y, st.target.z + Math.sin(a) * r), 7.5, 3.2); }
        st.shake = Math.max(st.shake, 0.3);
        light.x = st.target.x; light.y = st.target.y + 6; light.z = st.target.z; light.power = Math.max(light.power, 0.9); light.radius = 22;
        if (st.t >= T.VORTEX) { st.phase = 'return'; st.t = 0; say('senbonEnd', { cancelled: false }); }
      } else if (st.phase === 'return') {
        if (st.t >= T.RETURN) { st.phase = 'idle'; root.visible = false; petals.count = 0; }
      }
      if (petals.count) placePetals(dt);
      return { phase: st.phase, charge: api.charge };
    },
  };
  return api;
}
