// 王之财宝（Gate of Babylon）+ 乖离剑·Ea（Enuma Elish）
// 左键按住：在施法者身后半空展开 22 道金色空间涟漪传送门，源源不断浮出黄金圣剑/战戟/长枪，
//          随准星倾泻高密度金色光刃暴雨，持续轰碎建筑与地形；松手前齐射一轮皇家总攻。
// 右键按住：召唤旋转的乖离剑·Ea 蓄力，松手轰出暗红空间撕裂漩涡炮（天地乖离开辟之星）。
import * as THREE from 'three';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth5 = (t) => { const x = clamp(t, 0, 1); return x * x * x * (x * (x * 6 - 15) + 10); };

// Sculpted Noble Phantasm weapon geometries (sword, lance, halberd) aligned along +Z (tip at +Z)
function makeSwordGeo() {
  const pts = [];
  const pushBox = (cx, cy, cz, sx, sy, sz) => {
    const g = new THREE.BoxGeometry(sx, sy, sz);
    g.translate(cx, cy, cz);
    const ng = g.toNonIndexed();
    pts.push(ng.attributes.position.array);
    g.dispose(); ng.dispose();
  };
  // Tapered broadsword blade + fuller + ornate crossguard + grip + pommel
  const blade = new THREE.ConeGeometry(0.14, 1.95, 4);
  blade.scale(1.0, 1.0, 0.28);
  blade.rotateX(Math.PI / 2);
  blade.translate(0, 0, 1.15);
  const bNon = blade.toNonIndexed();
  pts.push(bNon.attributes.position.array);
  blade.dispose(); bNon.dispose();

  pushBox(0, 0, 0.16, 0.56, 0.08, 0.10); // royal crossguard
  pushBox(0, 0, -0.18, 0.07, 0.07, 0.56); // hilt
  pushBox(0, 0, -0.50, 0.13, 0.13, 0.13); // pommel

  const total = pts.reduce((a, p) => a + p.length, 0);
  const pos = new Float32Array(total);
  let o = 0;
  for (const p of pts) { pos.set(p, o); o += p.length; }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return geo;
}

function makeLanceGeo() {
  const pts = [];
  const tip = new THREE.ConeGeometry(0.11, 1.35, 6);
  tip.rotateX(Math.PI / 2);
  tip.translate(0, 0, 1.48);
  const tNon = tip.toNonIndexed();
  pts.push(tNon.attributes.position.array);
  tip.dispose(); tNon.dispose();

  const shaft = new THREE.CylinderGeometry(0.036, 0.042, 1.95, 6);
  shaft.rotateX(Math.PI / 2);
  shaft.translate(0, 0, -0.12);
  const sNon = shaft.toNonIndexed();
  pts.push(sNon.attributes.position.array);
  shaft.dispose(); sNon.dispose();

  const collar = new THREE.OctahedronGeometry(0.15, 0);
  collar.scale(1.1, 1.1, 0.6);
  collar.translate(0, 0, 0.78);
  // OctahedronGeometry already supplies a non-indexed triangle list.
  pts.push(collar.attributes.position.array);
  collar.dispose();

  const total = pts.reduce((a, p) => a + p.length, 0);
  const pos = new Float32Array(total);
  let o = 0;
  for (const p of pts) { pos.set(p, o); o += p.length; }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return geo;
}

function makeHalberdGeo() {
  const pts = [];
  const tip = new THREE.ConeGeometry(0.085, 0.85, 4);
  tip.rotateX(Math.PI / 2);
  tip.translate(0, 0, 1.55);
  const tNon = tip.toNonIndexed();
  pts.push(tNon.attributes.position.array);
  tip.dispose(); tNon.dispose();

  const axe = new THREE.BoxGeometry(0.48, 0.045, 0.56);
  axe.translate(0.18, 0, 0.96);
  const aNon = axe.toNonIndexed();
  pts.push(aNon.attributes.position.array);
  axe.dispose(); aNon.dispose();

  const shaft = new THREE.CylinderGeometry(0.034, 0.038, 2.25, 6);
  shaft.rotateX(Math.PI / 2);
  shaft.translate(0, 0, -0.02);
  const sNon = shaft.toNonIndexed();
  pts.push(sNon.attributes.position.array);
  shaft.dispose(); sNon.dispose();

  const total = pts.reduce((a, p) => a + p.length, 0);
  const pos = new Float32Array(total);
  let o = 0;
  for (const p of pts) { pos.set(p, o); o += p.length; }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return geo;
}

// Golden spatial ripple portal shader (Gilgamesh's signature concentric golden water-like portal)
function makePortalMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uOpen: { value: 0 },
      uSeed: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv * 2.0 - 1.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uTime;
      uniform float uOpen;
      uniform float uSeed;
      void main() {
        float r = length(vUv);
        if (r > 1.0 || uOpen <= 0.001) discard;
        float a = atan(vUv.y, vUv.x);
        float t = uTime * 4.2 + uSeed * 6.283;
        float ripple = 0.5 + 0.5 * sin(r * 30.0 - t * 2.4 + 0.12 * sin(a * 8.0 + t * 0.9));
        float rings = smoothstep(0.62, 0.98, ripple) * (1.0 - smoothstep(0.72, 1.0, r));
        float outerRim = exp(-pow((r - 0.86) / 0.048, 2.0)) * (0.82 + 0.18 * sin(a * 16.0 - t));
        float midRim = exp(-pow((r - 0.54) / 0.036, 2.0));
        float innerCore = exp(-r * r * 7.5);
        float runes = smoothstep(0.45, 0.92, sin(a * 18.0 + t * 1.4) * sin(a * 6.0 - t * 0.8)) * exp(-pow((r - 0.70) / 0.045, 2.0));
        vec3 col = mix(vec3(0.95, 0.52, 0.08), vec3(1.0, 0.86, 0.36), clamp(innerCore + rings * 0.65, 0.0, 1.0));
        col += vec3(1.0, 0.96, 0.76) * (innerCore * 1.15 + outerRim * 0.9 + midRim * 0.65 + runes * 0.75);
        float alpha = clamp((innerCore * 0.88 + rings * 0.46 + outerRim * 0.88 + midRim * 0.5 + runes * 0.48) * (1.0 - smoothstep(0.88, 1.0, r)), 0.0, 1.0) * uOpen;
        gl_FragColor = vec4(col * 1.25, alpha);
      }`,
  });
}

// Radiant metallic gold/ivory/ruby shader for Noble Phantasms
function makeWeaponMaterial(accentHex = '#ffd45e') {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    uniforms: {
      uAccent: { value: new THREE.Color(accentHex) },
      uGlow: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vN;
      varying vec3 vView;
      varying float vZ;
      void main() {
        vZ = position.z;
        vN = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vView = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vN;
      varying vec3 vView;
      varying float vZ;
      uniform vec3 uAccent;
      uniform float uGlow;
      void main() {
        vec3 n = normalize(vN);
        vec3 v = normalize(vView);
        float ndv = abs(dot(n, v));
        float fres = pow(1.0 - ndv, 2.2);
        float glint = pow(max(dot(n, normalize(vec3(0.4, 0.8, 0.5))), 0.0), 8.0);
        vec3 base = mix(vec3(0.88, 0.62, 0.18), uAccent, smoothstep(-0.3, 1.2, vZ));
        vec3 col = base * (0.68 + 0.55 * ndv) + vec3(1.0, 0.96, 0.78) * (fres * 1.25 + glint * 0.95);
        gl_FragColor = vec4(col * (0.95 + 0.45 * uGlow), 1.0);
      }`,
  });
}

// Ea crimson spatial rupture vortex beam shader
function makeEaBeamMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uPower: { value: 0 },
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
      uniform float uPower;
      void main() {
        if (uPower <= 0.001) discard;
        float z = vUv.y;
        float a = vUv.x * 6.283185;
        float helix = sin(a * 4.0 - z * 22.0 + uTime * 18.0) * 0.5 + 0.5;
        float shear = sin(a * 9.0 + z * 34.0 - uTime * 28.0) * 0.5 + 0.5;
        float fade = smoothstep(0.0, 0.08, z) * (1.0 - smoothstep(0.82, 1.0, z));
        vec3 darkRed = vec3(0.75, 0.04, 0.06);
        vec3 brightRed = vec3(1.6, 0.18, 0.12);
        vec3 goldEdge = vec3(1.8, 0.82, 0.25);
        vec3 col = mix(darkRed, brightRed, helix);
        col = mix(col, goldEdge, pow(shear, 4.0) * 0.65);
        float alpha = (0.35 + 0.65 * helix) * fade * uPower;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
      }`,
  });
}

const PORTAL_SLOTS = [];
{
  // 22 golden portals arranged in a majestic layered Gilgamesh halo behind & flanking the caster
  const rows = [
    { count: 8, rad: 3.6, yBase: 2.35, yArc: 1.65, back: 2.3 },
    { count: 8, rad: 5.5, yBase: 3.55, yArc: 2.25, back: 3.2 },
    { count: 6, rad: 7.2, yBase: 4.85, yArc: 2.55, back: 4.0 },
  ];
  let idx = 0;
  for (const row of rows) {
    for (let i = 0; i < row.count; i++) {
      const u = row.count > 1 ? (i / (row.count - 1)) * 2 - 1 : 0; // -1..1
      const ang = u * 1.18;
      PORTAL_SLOTS.push({
        idx: idx++,
        side: Math.sin(ang) * row.rad,
        up: row.yBase + Math.cos(ang * 1.1) * row.yArc,
        back: row.back + Math.abs(u) * 0.9,
        scale: 0.78 + 0.34 * ((idx * 37) % 10) / 10,
        seed: (idx * 0.371) % 1,
        weaponKind: idx % 3,
      });
    }
  }
}

export function createBabylon({ scene, world, fx, fire, ruin, onAreaHit, onOrbHit }) {
  const root = new THREE.Group();
  root.visible = false;
  scene?.add(root);

  const portalGeo = new THREE.PlaneGeometry(1.55, 1.55);
  const weaponGeos = [makeSwordGeo(), makeLanceGeo(), makeHalberdGeo()];
  const weaponMats = [
    makeWeaponMaterial('#ffe27a'),
    makeWeaponMaterial('#ffd0a0'),
    makeWeaponMaterial('#ff9c54'),
  ];
  const trailGeo = new THREE.CylinderGeometry(0.035, 0.14, 3.8, 6, 1, true);
  trailGeo.rotateX(Math.PI / 2);
  trailGeo.translate(0, 0, -1.9);
  const trailMat = new THREE.MeshBasicMaterial({
    color: 0xffd86b,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  // 22 golden portals with poised weapons
  const portals = PORTAL_SLOTS.map((slot) => {
    const mat = makePortalMaterial();
    mat.uniforms.uSeed.value = slot.seed;
    const mesh = new THREE.Mesh(portalGeo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 10;
    mesh.visible = false;
    root.add(mesh);

    const poised = new THREE.Mesh(weaponGeos[slot.weaponKind], weaponMats[slot.weaponKind]);
    poised.frustumCulled = false;
    poised.visible = false;
    root.add(poised);

    return {
      ...slot,
      mesh,
      mat,
      poised,
      open: 0,
      reload: 0,
      emerge: 0,
      pos: V(),
    };
  });

  // Pool of 40 active flying Noble Phantasms
  const flying = [];
  const freePool = [];
  for (let i = 0; i < 40; i++) {
    const g = new THREE.Group();
    const kind = i % 3;
    const body = new THREE.Mesh(weaponGeos[kind], weaponMats[kind]);
    const trail = new THREE.Mesh(trailGeo, trailMat);
    body.frustumCulled = false;
    trail.frustumCulled = false;
    g.add(body);
    g.add(trail);
    g.visible = false;
    root.add(g);
    freePool.push({ group: g, body, trail, kind });
  }

  // Ea (Sword of Rupture) visual assembly for right-click Enuma Elish
  const eaGroup = new THREE.Group();
  eaGroup.visible = false;
  root.add(eaGroup);
  const eaCoreMat = new THREE.MeshBasicMaterial({ color: 0xff2818 });
  const eaGoldMat = new THREE.MeshBasicMaterial({ color: 0xffc84a });
  const eaDarkMat = new THREE.MeshBasicMaterial({ color: 0x1a0810 });
  const eaSegs = [];
  for (let i = 0; i < 3; i++) {
    const seg = new THREE.Group();
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.14 - i * 0.02, 0.16 - i * 0.02, 0.56, 8), eaDarkMat);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.165 - i * 0.02, 0.028, 6, 16), eaCoreMat);
    band.rotation.x = Math.PI / 2;
    seg.add(cyl, band);
    seg.position.y = 0.55 + i * 0.6;
    eaGroup.add(seg);
    eaSegs.push(seg);
  }
  const eaGuard = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.055, 8, 18), eaGoldMat);
  eaGuard.rotation.x = Math.PI / 2;
  eaGuard.position.y = 0.18;
  eaGroup.add(eaGuard);

  const eaBeamMat = makeEaBeamMaterial();
  const eaBeamGeo = new THREE.CylinderGeometry(3.8, 0.75, 68, 22, 1, true);
  eaBeamGeo.rotateX(Math.PI / 2);
  eaBeamGeo.translate(0, 0, 34);
  const eaBeam = new THREE.Mesh(eaBeamGeo, eaBeamMat);
  eaBeam.visible = false;
  eaBeam.frustumCulled = false;
  eaBeam.renderOrder = 11;
  root.add(eaBeam);

  const eaInnerGeo = new THREE.CylinderGeometry(1.4, 0.35, 68, 16, 1, true);
  eaInnerGeo.rotateX(Math.PI / 2);
  eaInnerGeo.translate(0, 0, 34);
  const eaInnerMat = new THREE.MeshBasicMaterial({
    color: 0xff6a30,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const eaInner = new THREE.Mesh(eaInnerGeo, eaInnerMat);
  eaInner.visible = false;
  eaInner.frustumCulled = false;
  eaInner.renderOrder = 12;
  root.add(eaInner);

  // State
  let phase = 'idle'; // 'idle' | 'barrage' | 'closing' | 'eaCharge' | 'eaFire'
  let t = 0;
  let phaseT = 0;
  let openAmt = 0;
  let fireAccum = 0;
  let nextPortal = 0;
  let launchedCount = 0;
  let impactedCount = 0;
  let eaCharge = 0;
  let eaOrigin = V();
  let eaDir = V(0, 0, -1);
  let eaBurstsDone = 0;
  let dark = 0;
  let shake = 0;
  let white = 0;
  let heat = 0;
  let fov = 0;
  let camStartEye = V();
  let camStartTarget = V();
  let camCurEye = V();
  let camCurTarget = V();
  let camActive = false;

  const light = { x: 0, y: -999, z: 0, power: 0, radius: 18, colour: [2.4, 1.85, 0.65] };
  const shockPost = { at: V(), r: 1, p: 0 };
  const view = { k: 0, eye: V(), target: V() };
  const post = { on: false, centre: V(), radius: 1, power: 0, time: 0, warp: 0, glow: 0 };

  const fwd = V(), right = V(), up = V(0, 1, 0), tmp = V(), aimPt = V(), aimRay = V(0, 0, -1), lastLaunchDir = V(0, 0, -1), rayR = V(), rayU = V(), vel = V();
  const qLook = new THREE.Quaternion(), mLook = new THREE.Matrix4();

  function say(what, o) {
    try { api.say?.(what, o); } catch (e) {}
  }

  function emitPortalSpark(p, count = 4) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * TAU;
      const r = 0.25 + 0.65 * Math.random();
      fx?.spawn?.({
        kind: 1,
        x: p.x + Math.cos(a) * r,
        y: p.y + Math.sin(a) * r,
        z: p.z + (Math.random() - 0.5) * 0.4,
        vx: (Math.random() - 0.5) * 2.2,
        vy: 0.4 + Math.random() * 1.6,
        vz: (Math.random() - 0.5) * 2.2,
        life: 0.28 + 0.22 * Math.random(),
        size: [0.055, 0.015],
        colour: [1, 0.88, 0.35],
        alpha: 0.9,
      });
    }
  }

  function launchFromPortal(pSlot, targetPoint, rayDir = aimRay) {
    if (!freePool.length) return false;
    const item = freePool.pop();
    const start = pSlot.pos.clone();
    // Spread tightly perpendicular to the 3D crosshair ray so every sword flies where the center dot aims
    const rd = tmp.copy(rayDir).normalize();
    rayR.crossVectors(rd, up);
    if (rayR.lengthSq() < 1e-4) rayR.set(1, 0, 0);
    else rayR.normalize();
    rayU.crossVectors(rayR, rd).normalize();
    const spread = 0.55 + 1.35 * Math.random();
    const ang = Math.random() * TAU;
    const dest = targetPoint.clone()
      .addScaledVector(rayR, Math.cos(ang) * spread)
      .addScaledVector(rayU, Math.sin(ang) * spread);

    const dir = dest.clone().sub(start);
    const dist = Math.max(4, dir.length());
    dir.divideScalar(dist);
    const speed = 78 + 18 * Math.random();
    item.group.position.copy(start);
    mLook.lookAt(dest, start, up);
    item.group.quaternion.setFromRotationMatrix(mLook);
    item.group.scale.setScalar(1.05 + 0.35 * Math.random());
    item.group.visible = true;

    const flyDir = dir.clone().normalize();
    lastLaunchDir.copy(flyDir);
    flying.push({
      item,
      pos: start,
      vel: dir.multiplyScalar(speed),
      dir: flyDir,
      life: 0,
      maxLife: 2.1,
    });

    pSlot.reload = 0.42 + 0.25 * Math.random();
    pSlot.emerge = 0;
    pSlot.poised.visible = false;
    launchedCount++;
    emitPortalSpark(start, 5);
    say('babylonFire', { p: start, count: launchedCount });
    return true;
  }

  function detonateWeapon(pos, dirVec, hitGround = true) {
    impactedCount++;
    const gy = Math.max(world.ground(pos.x, pos.z), world.water);
    const py = hitGround ? Math.max(pos.y, gy) : pos.y;
    const nearGround = Math.abs(py - gy) < 2.2;
    const wet = nearGround && world.ground(pos.x, pos.z) < world.water - 0.05;
    const r = 3.2 + 1.4 * Math.random();

    if (world.digs && nearGround && !wet) {
      try { world.dig(pos.x, pos.z, r * 0.72, 0.55 + 0.35 * Math.random()); } catch (e) {}
    }
    try { ruin?.blast?.(V(pos.x, py + 0.3, pos.z), r * 1.35, 2.5); } catch (e) {}
    if (nearGround && !wet) {
      try { ruin?.heave?.(pos.x, pos.z, r * 0.65, { sods: 4, clods: 10, power: 0.95, up: 1.05 }); } catch (e) {}
      if (Math.random() < 0.45) {
        try { fire?.scorch?.(pos.x, pos.z, r * 0.5); fire?.ignite?.(pos.x, pos.z, r * 0.4, 0.45); } catch (e) {}
      }
    } else if (wet) {
      for (let i = 0; i < 12; i++) {
        const a = Math.random() * TAU, sp = 2.5 + 5 * Math.random();
        fx?.spawn?.({
          kind: 2, x: pos.x, y: world.water + 0.2, z: pos.z,
          vx: Math.cos(a) * sp, vy: 4 + 7 * Math.random(), vz: Math.sin(a) * sp,
          life: 0.75 + 0.45 * Math.random(), size: [0.45, 1.5], colour: [0.92, 0.96, 1], alpha: 0.45, drag: 1.1,
        });
      }
    }
    onOrbHit?.(V(pos.x, py, pos.z), r * 0.9, 1.35);
    onAreaHit?.(V(pos.x, py, pos.z), r * 1.25, 1.9, dirVec, 'babylon');

    // Radiant golden burst + sparks right at the 3D impact point (wall, tower, tree, or ground)
    fx?.spawn?.({ kind: 6, x: pos.x, y: py + 0.5, z: pos.z, life: 0.24, size: [1.6, 5.2], colour: [1, 0.86, 0.38], alpha: 0.78 });
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * TAU, sp = 4 + 13 * Math.random();
      fx?.spawn?.({
        kind: 1, x: pos.x, y: py + 0.25, z: pos.z,
        vx: Math.cos(a) * sp, vy: 2.5 + 8.5 * Math.random(), vz: Math.sin(a) * sp,
        life: 0.45 + 0.55 * Math.random(), size: [0.06, 0.015], colour: i % 3 === 0 ? [1, 0.96, 0.8] : [1, 0.74, 0.2], grav: -11, drag: 0.5,
      });
    }
    for (let i = 0; i < 4; i++) {
      fx?.spawn?.({
        kind: 2, x: pos.x + (Math.random() - 0.5) * 1.5, y: py + 0.4, z: pos.z + (Math.random() - 0.5) * 1.5,
        vx: (Math.random() - 0.5) * 3, vy: 1.8 + 2.4 * Math.random(), vz: (Math.random() - 0.5) * 3,
        life: 1.1 + 0.6 * Math.random(), size: [0.7, 2.4], colour: [0.75, 0.68, 0.54], alpha: 0.3, drag: 1.0,
      });
    }
    Object.assign(light, { x: pos.x, y: py + 1.5, z: pos.z, power: 1.8, radius: 22, colour: [2.5, 1.9, 0.65] });
    shake = Math.max(shake, 0.36);
    say('babylonImpact', { p: pos, wet });
  }

  function updatePortals(dt, walkerFeet, camera, targetPoint, wantOpen) {
    camera.getWorldDirection(fwd);
    fwd.y = 0;
    if (fwd.lengthSq() < 1e-4) fwd.set(0, 0, -1);
    else fwd.normalize();
    right.crossVectors(fwd, up).normalize();

    openAmt += ((wantOpen ? 1 : 0) - openAmt) * Math.min(1, dt * (wantOpen ? 7.5 : 4.2));
    for (let i = 0; i < portals.length; i++) {
      const p = portals[i];
      const stagger = clamp((openAmt * 1.45 - (i / portals.length) * 0.45), 0, 1);
      p.open = smooth5(stagger);
      p.pos.copy(walkerFeet)
        .addScaledVector(right, p.side)
        .addScaledVector(fwd, -p.back);
      p.pos.y += p.up + Math.sin(t * 2.2 + i * 0.9) * 0.16;

      p.mesh.visible = p.open > 0.01;
      if (p.mesh.visible) {
        p.mesh.position.copy(p.pos);
        p.mesh.lookAt(targetPoint);
        p.mesh.scale.setScalar(p.scale * (0.25 + 0.75 * p.open));
        p.mat.uniforms.uTime.value = t;
        p.mat.uniforms.uOpen.value = p.open;
      }

      if (p.reload > 0) p.reload = Math.max(0, p.reload - dt);
      if (wantOpen && p.open > 0.45 && p.reload <= 0) {
        p.emerge = Math.min(1, p.emerge + dt * 5.2);
        p.poised.visible = true;
        tmp.copy(targetPoint).sub(p.pos).normalize();
        p.poised.position.copy(p.pos).addScaledVector(tmp, 0.35 + 0.65 * p.emerge);
        mLook.lookAt(targetPoint, p.pos, up);
        p.poised.quaternion.setFromRotationMatrix(mLook);
        p.poised.scale.setScalar(0.95 * p.emerge);
      } else {
        p.poised.visible = false;
      }
    }
  }

  function stepFlying(dt) {
    for (let i = flying.length - 1; i >= 0; i--) {
      const f = flying[i];
      f.life += dt;
      f.pos.addScaledVector(f.vel, dt);
      f.item.group.position.copy(f.pos);
      f.item.body.rotation.z += dt * 10;

      if (Math.random() < 0.7) {
        fx?.spawn?.({
          kind: 1, x: f.pos.x, y: f.pos.y, z: f.pos.z,
          vx: -f.dir.x * 4 + (Math.random() - 0.5) * 1.5,
          vy: -f.dir.y * 4 + (Math.random() - 0.5) * 1.5,
          vz: -f.dir.z * 4 + (Math.random() - 0.5) * 1.5,
          life: 0.16 + 0.12 * Math.random(), size: [0.045, 0.01], colour: [1, 0.86, 0.36], alpha: 0.85,
        });
      }

      const floor = Math.max(world.ground(f.pos.x, f.pos.z), world.water);
      const hitFloor = f.pos.y <= floor + 0.18;
      const hitRuin = Boolean(ruin?.touches?.(f.pos, 0.55));
      let hitTree = false;
      for (let ti = 1; ti < world.trees.length; ti++) {
        const tr = world.trees[ti];
        if (!tr || tr.burnt > 0.9 || tr.down) continue;
        if (tr.clumps?.some(([tx, ty, tz, cr]) => Math.hypot(tx - f.pos.x, ty - f.pos.y, tz - f.pos.z) < cr * 0.72)) {
          hitTree = true;
          try { fire?.kindle?.(tr); world.treeChanged?.(tr); } catch (e) {}
          break;
        }
      }
      if (hitFloor || hitRuin || hitTree) {
        if (hitFloor && f.pos.y < floor) f.pos.y = floor;
        detonateWeapon(f.pos, f.dir, hitFloor);
        f.item.group.visible = false;
        freePool.push(f.item);
        flying.splice(i, 1);
      } else if (f.life >= f.maxLife) {
        // Weapons aimed into open sky vanish cleanly far away instead of exploding on the ground
        f.item.group.visible = false;
        freePool.push(f.item);
        flying.splice(i, 1);
      }
    }
  }

  function fireEaWave(stepIdx) {
    const dist = 7 + stepIdx * 7.8;
    const p = eaOrigin.clone().addScaledVector(eaDir, dist);
    p.y = Math.max(world.ground(p.x, p.z), world.water);
    const rad = 8.5 + stepIdx * 0.75;
    if (world.digs && world.ground(p.x, p.z) >= world.water) {
      try { world.dig(p.x, p.z, rad * 0.85, 2.2); } catch (e) {}
    }
    try { ruin?.blast?.(V(p.x, p.y + 1.4, p.z), rad * 1.35, 5.2); } catch (e) {}
    try { ruin?.heave?.(p.x, p.z, rad * 0.8, { sods: 16, clods: 36, power: 1.75, up: 1.45 }); } catch (e) {}
    try { fire?.scorch?.(p.x, p.z, rad * 0.8); fire?.ignite?.(p.x, p.z, rad * 0.55, 0.85); } catch (e) {}
    onOrbHit?.(p, rad, 3.2);
    onAreaHit?.(p, rad * 1.25, 4.8, eaDir, 'babylonEa');

    for (let i = 0; i < 28; i++) {
      const a = Math.random() * TAU, sp = 6 + 18 * Math.random();
      fx?.spawn?.({
        kind: i % 3 === 0 ? 0 : 1,
        x: p.x + Math.cos(a) * 2.2, y: p.y + 0.8 + Math.random() * 2.5, z: p.z + Math.sin(a) * 2.2,
        vx: Math.cos(a) * sp + eaDir.x * 14, vy: 3 + 11 * Math.random(), vz: Math.sin(a) * sp + eaDir.z * 14,
        life: 0.65 + 0.55 * Math.random(), size: [0.16, 0.04],
        colour: i % 2 === 0 ? [1, 0.14, 0.12] : [1, 0.75, 0.24], grav: -8, drag: 0.6,
      });
    }
    shockPost.at.copy(p); shockPost.r = rad * 1.6; shockPost.p = 0.85;
    shake = Math.max(shake, 1.35);
  }

  function resetAll() {
    phase = 'idle';
    t = 0; phaseT = 0; openAmt = 0; fireAccum = 0; eaCharge = 0; eaBurstsDone = 0;
    dark = 0; shake = 0; white = 0; heat = 0; fov = 0;
    view.k = 0; camActive = false; post.on = false; shockPost.p = 0; light.power = 0;
    root.visible = false;
    eaGroup.visible = false; eaBeam.visible = false; eaInner.visible = false;
    for (const p of portals) { p.open = 0; p.reload = 0; p.emerge = 0; p.mesh.visible = false; p.poised.visible = false; }
    while (flying.length) {
      const f = flying.pop();
      f.item.group.visible = false;
      freePool.push(f.item);
    }
  }

  const api = {
    say: null,
    get active() { return phase !== 'idle' || flying.length > 0; },
    get phase() { return phase; },
    get blocking() { return phase === 'eaFire'; },
    get locked() { return phase === 'eaFire' && phaseT < 1.0; },
    get charge() { return phase === 'eaCharge' ? eaCharge : phase === 'barrage' ? openAmt : 0; },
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
      if (phase === 'eaCharge' || phase === 'eaFire') return 'babylonEa';
      if (phase === 'barrage') return 'babylonOpen';
      return 'babylonIdle';
    },
    get debug() {
      return {
        phase,
        t: +t.toFixed(2),
        open: +openAmt.toFixed(2),
        flying: flying.length,
        launched: launchedCount,
        impacted: impactedCount,
        lastDir: lastLaunchDir.toArray().map((n) => +n.toFixed(3)),
        eaCharge: +eaCharge.toFixed(2),
        eaBursts: eaBurstsDone,
      };
    },
    warm() { root.visible = true; },
    cool() { if (!api.active) root.visible = false; },
    beginBarrage(walkerFeet, camera) {
      root.visible = true;
      phase = 'barrage';
      phaseT = 0;
      fireAccum = 0.04;
      launchedCount = 0;
      impactedCount = 0;
      say('babylonOpen', { p: walkerFeet });
    },
    releaseBarrage(targetPoint, rayDir) {
      if (phase !== 'barrage') return;
      if (rayDir) aimRay.copy(rayDir).normalize();
      // Royal Final Volley: fire up to 8 poised weapons simultaneously along the live 3D crosshair ray!
      let volley = 0;
      for (const p of portals) {
        if (p.open > 0.45 && p.reload <= 0 && volley < 8) {
          if (launchFromPortal(p, targetPoint, aimRay)) volley++;
        }
      }
      phase = 'closing';
      phaseT = 0;
      say('babylonClose');
    },
    beginEa(walkerFeet, camera) {
      root.visible = true;
      phase = 'eaCharge';
      phaseT = 0;
      eaCharge = 0;
      eaBurstsDone = 0;
      eaGroup.visible = true;
      eaBeam.visible = false;
      eaInner.visible = false;
      camStartEye.copy(camera.position);
      camera.getWorldDirection(fwd);
      camStartTarget.copy(camera.position).addScaledVector(fwd, 20);
      camCurEye.copy(camStartEye);
      camCurTarget.copy(camStartTarget);
      camActive = true;
      say('babylonEaCharge', { p: walkerFeet });
    },
    releaseEa(walkerFeet, camera) {
      if (phase !== 'eaCharge') return false;
      if (eaCharge < 0.35) {
        phase = 'closing';
        phaseT = 0;
        eaGroup.visible = false;
        say('babylonClose');
        return false;
      }
      phase = 'eaFire';
      phaseT = 0;
      eaBurstsDone = 0;
      camera.getWorldDirection(eaDir).normalize();
      eaOrigin.copy(walkerFeet).setY(walkerFeet.y + 1.8);
      eaBeam.position.copy(eaOrigin);
      mLook.lookAt(eaOrigin.clone().add(eaDir), eaOrigin, up);
      eaBeam.quaternion.setFromRotationMatrix(mLook);
      eaInner.position.copy(eaOrigin);
      eaInner.quaternion.copy(eaBeam.quaternion);
      eaBeam.visible = true;
      eaInner.visible = true;
      white = 0.72;
      say('babylonEaFire', { p: eaOrigin });
      return true;
    },
    cancel() {
      if (phase !== 'idle') say('babylonClose');
      resetAll();
    },
    update(dt, walkerFeet, camera, targetPoint, rayDir) {
      t += dt;
      phaseT += dt;
      shake = Math.max(0, shake - dt * 2.8);
      white = Math.max(0, white - dt * 2.4);
      shockPost.p = Math.max(0, shockPost.p - dt * 2.2);
      light.power = Math.max(0, light.power - dt * 4.5);

      aimPt.copy(targetPoint);
      if (rayDir) aimRay.copy(rayDir).normalize();
      else camera.getWorldDirection(aimRay);
      const wantPortals = phase === 'barrage' || phase === 'eaCharge';
      updatePortals(dt, walkerFeet, camera, aimPt, wantPortals);
      stepFlying(dt);

      if (phase === 'barrage') {
        const rate = 11 + 8 * Math.min(1, phaseT / 1.4);
        fireAccum += dt * rate;
        while (fireAccum >= 1) {
          fireAccum -= 1;
          for (let tries = 0; tries < portals.length; tries++) {
            const p = portals[(nextPortal++) % portals.length];
            if (p.open > 0.45 && p.reload <= 0) {
              launchFromPortal(p, aimPt, aimRay);
              break;
            }
          }
        }
        dark += (0.22 - dark) * Math.min(1, dt * 3.5);
        fov += (5.5 - fov) * Math.min(1, dt * 4.0);
        heat += (0.18 - heat) * Math.min(1, dt * 4.0);
        Object.assign(light, {
          x: walkerFeet.x, y: walkerFeet.y + 3.4, z: walkerFeet.z,
          power: Math.max(light.power, 1.35 * openAmt), radius: 18, colour: [2.4, 1.85, 0.55],
        });
      } else if (phase === 'eaCharge') {
        eaCharge = clamp(phaseT / 1.15, 0, 1);
        camera.getWorldDirection(fwd);
        right.crossVectors(fwd, up).normalize();
        eaGroup.visible = true;
        eaGroup.position.copy(walkerFeet).addScaledVector(fwd, 1.9).addScaledVector(right, 0.45);
        eaGroup.position.y += 1.75 + Math.sin(t * 4) * 0.08;
        eaGroup.rotation.set(0.32, Math.atan2(fwd.x, fwd.z), -0.18);
        for (let i = 0; i < eaSegs.length; i++) {
          eaSegs[i].rotation.y += dt * (4 + 14 * eaCharge) * (i % 2 === 0 ? 1 : -1);
        }
        dark += (0.68 * eaCharge - dark) * Math.min(1, dt * 4);
        heat += (0.45 * eaCharge - heat) * Math.min(1, dt * 4);
        fov += (8 * eaCharge - fov) * Math.min(1, dt * 4);
        shake = Math.max(shake, 0.14 * eaCharge);
        if (Math.random() < 0.8) {
          const a = Math.random() * TAU, rr = 1.6 + 2.5 * (1 - eaCharge);
          fx?.spawn?.({
            kind: 1,
            x: eaGroup.position.x + Math.cos(a) * rr,
            y: eaGroup.position.y + (Math.random() - 0.5) * 1.4,
            z: eaGroup.position.z + Math.sin(a) * rr,
            vx: -Math.cos(a) * 5, vy: (Math.random() - 0.5) * 2, vz: -Math.sin(a) * 5,
            life: 0.25, size: [0.06, 0.015], colour: [1, 0.15, 0.12], alpha: 0.9,
          });
        }
        Object.assign(light, { x: eaGroup.position.x, y: eaGroup.position.y, z: eaGroup.position.z, power: 1.5 + 1.5 * eaCharge, radius: 22, colour: [2.8, 0.35, 0.2] });
      } else if (phase === 'eaFire') {
        const dur = 1.65;
        const u = clamp(phaseT / dur, 0, 1);
        const beamPow = smooth5(Math.min(1, phaseT / 0.12)) * (1 - smooth5((u - 0.58) / 0.42));
        eaBeamMat.uniforms.uTime.value = t;
        eaBeamMat.uniforms.uPower.value = beamPow;
        const scl = 0.75 + 0.7 * smooth5(Math.min(1, phaseT / 0.25));
        eaBeam.scale.set(scl, scl, 1);
        eaInner.scale.set(scl * 0.85, scl * 0.85, 1);
        eaInnerMat.opacity = beamPow * 0.88;
        eaGroup.visible = u < 0.75;
        for (let i = 0; i < eaSegs.length; i++) eaSegs[i].rotation.y += dt * 24 * (i % 2 === 0 ? 1 : -1);

        const wantBursts = Math.min(8, Math.floor(phaseT / 0.11) + 1);
        while (eaBurstsDone < wantBursts) {
          fireEaWave(eaBurstsDone);
          eaBurstsDone++;
        }

        // Smooth quintic pullback camera during Enuma Elish release
        if (camActive) {
          const kIn = smooth5(Math.min(1, phaseT / 0.28));
          const kOut = 1 - smooth5((u - 0.68) / 0.32);
          view.k = kIn * kOut;
          right.crossVectors(eaDir, up).normalize();
          const wantEye = eaOrigin.clone().addScaledVector(eaDir, -7.5).addScaledVector(right, 3.2);
          wantEye.y = Math.max(world.ground(wantEye.x, wantEye.z) + 1.6, eaOrigin.y + 2.4);
          const wantTgt = eaOrigin.clone().addScaledVector(eaDir, 24);
          const damp = 1 - Math.exp(-dt * 6.5);
          camCurEye.lerp(wantEye, damp);
          camCurTarget.lerp(wantTgt, damp);
          view.eye.copy(camCurEye);
          view.target.copy(camCurTarget);
        }

        dark = 0.72 * (1 - smooth5((u - 0.65) / 0.35));
        heat = 0.65 * beamPow;
        fov = 11 * beamPow;
        Object.assign(light, { x: eaOrigin.x + eaDir.x * 16, y: eaOrigin.y + 2, z: eaOrigin.z + eaDir.z * 16, power: 2.8 * beamPow, radius: 42, colour: [3.2, 0.32, 0.22] });
        if (phaseT >= dur) {
          eaBeam.visible = false;
          eaInner.visible = false;
          eaGroup.visible = false;
          view.k = 0;
          camActive = false;
          phase = 'closing';
          phaseT = 0;
        }
      } else if (phase === 'closing') {
        dark = Math.max(0, dark - dt * 1.6);
        heat = Math.max(0, heat - dt * 2.2);
        fov = Math.max(0, fov - dt * 14);
        view.k = Math.max(0, view.k - dt * 3.5);
        if (openAmt < 0.02 && flying.length === 0) {
          resetAll();
        }
      }

      return {
        phase,
        charge: api.charge,
        open: openAmt,
        flying: flying.length,
        launched: launchedCount,
      };
    },
  };

  return api;
}
