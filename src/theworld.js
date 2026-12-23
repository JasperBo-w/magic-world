import { createPunchMarks } from './stand-impact.js';
import { sculptStand, stopWave, standAura } from './stand-rig.js';
import * as THREE from 'three';

const UP = new THREE.Vector3(0, 1, 0);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const flat = V();
const right = V();
const anchor = V();
const target = V();
const aimDir = V();
const strikeAnchor = V();
const BASE_SCALE = 0.84;

const easeOut = (t) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;
function toonGradient() {
  const data = new Uint8Array([38, 30, 52, 255, 126, 104, 128, 255, 255, 238, 194, 255]);
  const tex = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}
const pulse = (t, a, b) => {
  if (t <= a || t >= b) return 0;
  return Math.sin(((t - a) / (b - a)) * Math.PI);
};

export function createTheWorld({ scene, world, ruin, fx, camera, heard, onAreaHit = null, altar = null }) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  const rig = new THREE.Group();
  const clock = new THREE.Group();
  const seal = new THREE.Group();
  root.visible = false;
  body.add(rig);
  root.add(body, clock, seal);
  scene?.add(root);

  const faded = [];
  const finish = (material, base = 1) => {
    material.transparent = true;
    material.opacity = 0;
    material.depthWrite = material.depthWrite !== false;
    faded.push({ material, base });
    return material;
  };

  const gradientMap = toonGradient();
  const gold = finish(new THREE.MeshToonMaterial({
    color: 0xd5a82f, emissive: 0x4b2600, emissiveIntensity: 0.85, gradientMap,
  }));
  const paleGold = finish(new THREE.MeshToonMaterial({
    color: 0xffe39a, emissive: 0x8e5600, emissiveIntensity: 1.15, gradientMap,
  }));
  const purple = finish(new THREE.MeshToonMaterial({
    color: 0x424359, emissive: 0x12152c, emissiveIntensity: 1.25, gradientMap,
  }));
  const dark = finish(new THREE.MeshToonMaterial({
    color: 0x17101f, emissive: 0x120016, emissiveIntensity: 0.75, gradientMap,
  }));
  const glow = finish(new THREE.MeshBasicMaterial({
    color: 0xffe27a, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  const violetGlow = finish(new THREE.MeshBasicMaterial({
    color: 0x67ffe1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  }), 0.85);
  const ink = finish(new THREE.MeshBasicMaterial({ color: 0x08050c, side: THREE.BackSide }), 0.95);

  function add(geo, material, parent, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) {
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    parent?.add(mesh);
    if (material !== glow && material !== violetGlow && material !== ink) {
      const outline = new THREE.Mesh(geo, ink);
      outline.scale.setScalar(1.037);
      outline.renderOrder = 1;
      mesh.add(outline);
    }
    return mesh;
  }


  const { head, legs, armL, armR } = sculptStand(rig, add, gold, paleGold, purple, dark, glow);
  const wave = stopWave(root);
  const aura = standAura(root);

  // The World's clock, in gold and violet, stands behind the body and turns while time is being wound back.
  clock.position.set(0, 2.28, 0.55);
  add(new THREE.TorusGeometry(1.47, 0.045, 10, 96), paleGold, clock);
  add(new THREE.TorusGeometry(1.24, 0.018, 8, 96), violetGlow, clock);
  add(new THREE.TorusGeometry(0.82, 0.012, 6, 72), gold, clock);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const mark = add(new THREE.BoxGeometry(0.035, i % 3 === 0 ? 0.24 : 0.12, 0.025), i % 3 === 0 ? paleGold : gold, clock);
    mark.position.set(Math.sin(a) * 1.36, Math.cos(a) * 1.36, 0);
    mark.rotation.z = -a;
  }
  const handA = new THREE.Group();
  const handB = new THREE.Group();
  clock.add(handA, handB);
  add(new THREE.BoxGeometry(0.04, 1.05, 0.035), paleGold, handA, 0, 0.47, 0);
  add(new THREE.BoxGeometry(0.06, 0.76, 0.04), violetGlow, handB, 0, 0.33, 0.01);
  add(new THREE.SphereGeometry(0.09, 12, 8), paleGold, clock, 0, 0, 0.02);
  clock.rotation.z = 0.15;

  // A rune circle on the ground.
  seal.position.y = 0.025;
  const sealRing = add(new THREE.TorusGeometry(1.46, 0.025, 8, 96), glow, seal);
  sealRing.rotation.x = Math.PI / 2;
  const sealRing2 = add(new THREE.TorusGeometry(1.02, 0.018, 8, 80), violetGlow, seal);
  sealRing2.rotation.x = Math.PI / 2;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const mark = add(new THREE.BoxGeometry(0.035, 0.2, 0.025), i % 2 ? glow : violetGlow, seal);
    mark.position.set(Math.cos(a) * 1.25, 0.01, Math.sin(a) * 1.25);
    mark.rotation.y = -a;
  }

  const light = new THREE.PointLight(0xffd36a, 0, 8, 2);
  light.position.set(0, 2.3, 0);
  root.add(light);

  const marks = createPunchMarks(scene, camera);

  let mode = 'hidden';
  let lastActive = false;
  let shown = 0;
  let emerge = 0;
  let idleT = 0;
  let lastRmb = false;
  let attackT = -1;
  let hitAt = 0;
  let attacks = 0;
  let damage = 0;
  let blocks = 0;
  let craters = 0;
  let targetKind = 'ground';
  let canDamage = false;
  let cooldown = 0;
  let shake = 0;
  let flash = 0;

  const times = [.06,.16,.26,.36,.48];
  function effectPose() {
    const u = Math.min(1, Math.max(0, attackT / 0.74));
    const beat = (i,w) => pulse(attackT,times[i]-w,times[i]+w);
    const strikeR = Math.max(beat(0,.06),beat(2,.076),beat(4,.108));
    const strikeL = Math.max(beat(1,.074),beat(3,.072));
    const turn = strikeR-strikeL;
    const drive = Math.sin(u*Math.PI);
    body.rotation.set(-.15*drive,.39*turn,-.082*turn);
    body.position.z = -.18*drive;
    body.position.x = -.073*turn;
    for (const arm of [armR,armL]) {
      const k=arm===armR?strikeR:strikeL;
      arm.pivot.rotation.set(.12+1.36*k,arm.side*.18*k,arm.side*(.34-.29*k));
      arm.elbow.rotation.x=1.96-1.85*k;
    }
    return { strikeR, strikeL };
  }

  function endContact(release = false) {
    if (release) ruin?.releasePunches();
    else ruin?.endPunch();
    fx.endPunch();
  }

  function crush(p, final, index) {
    if (!canDamage) return;
    if (index === 0) {
      ruin?.beginPunch();
      fx.beginPunch();
    }
    const before = ruin?.broken ?? 0;
    const reached = ruin?.blast(p, final ? 7.2 : 3.6, final ? 3.15 : 1.02 + index * 0.14) ?? 0;
    const after = ruin?.broken ?? before;
    damage += reached;
    blocks += Math.max(0, after - before);

    const wet = world.ground(p.x, p.z) < world.water + 0.3;
    if (final && world.digs && !wet) {
      const radius = 4.6;
      const depth = 2.35;
      world.dig(p.x, p.z, radius, depth, { rays: 1, spread: 2.05, later: true });
      ruin?.heave?.(p.x, p.z, radius, {
        sods: 14,
        clods: 34,
        power: 1.2,
        up: 1,
      });
      craters++;
      world.mark(p.x, p.z, radius * 1.15, 0, 0.72);
    }
  }

  function impact(p, final, index) {
    crush(p, final, index);
    try { onAreaHit?.(p, final ? 8.5 : 5.4, final ? 4.4 : 1.75, aimDir, 'theworld'); } catch (e) {}
    marks.hit(index, p, right);
    flash = final ? 1 : 0.55;
    shake = Math.max(shake, final ? 0.7 : 0.28);
    heard?.('theworld', { what: 'hit', index: hitAt, x: p.x, y: p.y, z: p.z, final });
  }

  function startAttack() {
    attackT = 0;
    hitAt = 0;
    attacks++;
    cooldown = 0.78;
    camera.getWorldDirection(aimDir).normalize();
    flat.set(aimDir.x, 0, aimDir.z);
    if (flat.lengthSq() < 1e-5) flat.set(0, 0, -1);
    flat.normalize();
    const hit = world.aim(camera.position, aimDir, 8.8);
    const wall = ruin ? ruin.ray(camera.position, aimDir, 8.8) : null;
    const boss = altar?.ray ? altar.ray(camera.position, aimDir, 13.5) : null;
    targetKind = 'ground';
    canDamage = false;
    if (boss !== null && (wall === null || boss < wall)) {
      target.copy(camera.position).addScaledVector(aimDir, Math.max(1.8, boss));
      targetKind = 'boss';
      canDamage = true;
    } else if (wall !== null) {
      target.copy(camera.position).addScaledVector(aimDir, Math.max(1.6, wall));
      targetKind = 'building';
      canDamage = true;
    } else if (!hit.none && hit.dist <= 8.8) {
      target.copy(hit.point);
      targetKind = hit.tree ? 'tree' : 'ground';
      canDamage = true;
    } else {
      target.copy(camera.position).addScaledVector(aimDir, 4.2);
      targetKind = 'air';
    }
    const floor = Math.max(world.ground(target.x, target.z), world.water);
    target.y = Math.max(target.y, floor + 0.85);
    const reach = Math.hypot(target.x - camera.position.x, target.z - camera.position.z);
    const advance = canDamage ? Math.min(1.35, Math.max(0.42, reach - 2.2)) : 0.92;
    strikeAnchor.copy(anchor).addScaledVector(flat, advance).addScaledVector(right, .64);
    strikeAnchor.y = Math.max(world.ground(strikeAnchor.x, strikeAnchor.z), world.water);
    heard?.('theworld', { what: 'attack' });
  }

  return {
    get state() {
      return {
        mode, marks: marks.active, hits: hitAt, shown: +shown.toFixed(2), attacking: attackT >= 0, attacks, damage, blocks, craters, targetKind,
        attackT: +attackT.toFixed(2),
        cooldown: +cooldown.toFixed(2), shake: +shake.toFixed(2), target: target.toArray().map((n) => +n.toFixed(2)),
        at: root.position.toArray().map((n) => +n.toFixed(2)),
        yaw: +root.rotation.y.toFixed(3),
        forward: [+(-Math.sin(root.rotation.y)).toFixed(3), 0, +(-Math.cos(root.rotation.y)).toFixed(3)],
      };
    },
    get shake() { return shake; },
    get busy() { return mode !== 'hidden'; },
    clear() {
      endContact(true);
      marks.clear();
      if (mode !== 'hidden' && mode !== 'leave') heard?.('theworld', { what: 'leave' });
      mode = 'hidden'; lastActive = false; shown = 0; attackT = -1; cooldown = 0; shake = 0;
      damage = 0; blocks = 0; craters = 0;
      canDamage = false;
      root.visible = false;
    },
    update(dt, feet, dir, active, rmb, rewinding = false) {
      idleT += dt;
      cooldown = Math.max(0, cooldown - dt);
      shake = Math.max(0, shake - dt * 7.2);
      flash = Math.max(0, flash - dt * 4.8);

      if (active && !lastActive) {
        mode = 'emerge';
        emerge = 0;
        shown = 0.001;
        root.visible = true;
        attackT = -1; flash = 0; hitAt = 0;
        heard?.('theworld', { what: 'manifest' });
      } else if (!active && lastActive) {
        if (mode !== 'hidden') heard?.('theworld', { what: 'leave' });
        endContact(true);
        marks.clear();
        mode = 'leave'; attackT = -1;
      }
      lastActive = active;

      flat.set(dir.x, 0, dir.z);
      if (flat.lengthSq() < 1e-5) flat.set(0, 0, -1);
      flat.normalize();
      right.crossVectors(flat, UP).normalize();

      const footY = Math.max(world.ground(feet.x, feet.z), world.water);
      anchor.copy(feet).addScaledVector(flat, 3.32).addScaledVector(right, -1.36);
      anchor.y = footY;
      if (mode === 'emerge') {
        emerge = Math.min(1, emerge + dt / 0.44);
        const e = easeOut(emerge);
        root.position.lerpVectors(
          V(feet.x + flat.x * 3.52 + right.x * 0.18, footY, feet.z + flat.z * 3.52 + right.z * 0.18),
          anchor,
          e,
        );
        root.scale.setScalar(BASE_SCALE * (0.92 + 0.08 * e));
        shown = Math.min(1, shown + dt / 0.13);
        if (emerge >= 1) mode = 'idle';
      } else {
        root.position.lerp(anchor, 1 - Math.exp(-dt * 11));
        root.scale.lerp(V(BASE_SCALE, BASE_SCALE, BASE_SCALE), 1 - Math.exp(-dt * 8));
      }
      if (attackT >= 0) {
        const inK = easeOut(attackT / 0.1);
        const outK = attackT <= 0.55 ? 1 : 1 - easeOut((attackT - 0.55) / 0.18);
        root.position.lerpVectors(anchor, strikeAnchor, Math.min(inK, outK));
      }
      root.position.y = Math.max(root.position.y, world.ground(root.position.x, root.position.z), world.water);

      if (active && (mode === 'idle' || (mode === 'emerge' && emerge >= 0.45)) && !rewinding && rmb && cooldown <= 0 && attackT < 0) startAttack();
      lastRmb = rmb;

      if (!active) {
        shown = Math.max(0, shown - dt * 3.7);
        if (shown <= 0.001) {
          mode = 'hidden';
          root.visible = false;
        }
      } else if (mode === 'idle') {
        shown = Math.min(1, shown + dt * 5);
      }

      root.rotation.y = Math.atan2(-flat.x, -flat.z);
      const reveal = mode === 'emerge' ? 1-easeOut(Math.max(0,(emerge-.43)/.57)) : 0;
      body.position.y = .46 + Math.sin(idleT*2.2)*.047 - .23*reveal;
      body.rotation.y = -.32 - 1.86*reveal + Math.sin(idleT*.82)*.03;
      head.rotation.set(-.09+.19*reveal,.34-1.03*reveal,-.06);
      legs[0].rotation.x=.74+.06*Math.sin(idleT*2);
      legs[1].rotation.x=-.12-.07*Math.sin(idleT*2);

      let strike = { strikeR: 0, strikeL: 0 };
      if (attackT >= 0) {
        attackT += dt;
        strike = effectPose();

        while (hitAt < times.length && attackT >= times[hitAt]) {
          impact(target, hitAt === times.length - 1, hitAt);
          hitAt++;
        }
        if (attackT >= 0.74) {
          endContact();
          attackT = -1;
          effectPose();
        }
      } else {
        for(const arm of [armR,armL]){
          const a=arm===armR;
          const k=mode==='emerge'?1:Math.min(1,dt*12);
          arm.pivot.rotation.x+=((a ? .46 : .04)-reveal*.42-arm.pivot.rotation.x)*k;
          arm.pivot.rotation.z+=(arm.side*(.38+.37*reveal)-arm.pivot.rotation.z)*k;
          arm.pivot.rotation.y*=1-k;
          arm.elbow.rotation.x+=((a ? 1.91 : 1.42)-arm.elbow.rotation.x)*k;
        }
        body.rotation.x += (0 - body.rotation.x) * Math.min(1, dt * 8);
        body.rotation.z += (0 - body.rotation.z) * Math.min(1, dt * 8);
        body.position.x += (0 - body.position.x) * Math.min(1, dt * 8);
        body.position.z += (0 - body.position.z) * Math.min(1, dt * 8);
      }

      const flight = .94 + .06*shown;
      const leaving = mode === 'leave';
      const sweep = leaving ? shown : emerge;
      wave(sweep*1.6-.3, flash, camera.aspect, shown);
      clock.visible = (mode==='emerge'||leaving) && sweep<.28;
      seal.visible = (mode==='emerge'||leaving) && sweep<.53;
      clock.position.z=-.72;
      seal.position.y=.08+sweep*.36;
      body.scale.setScalar(Math.max(0.001, flight));
      clock.scale.setScalar(Math.max(0.001, sweep*4.7));
      seal.scale.setScalar(Math.max(0.001, sweep*2.45));
      clock.rotation.z += dt * (rewinding ? -4.8 : 0.28);
      handA.rotation.z -= dt * (rewinding ? 7.5 : 0.42);
      handB.rotation.z -= dt * (rewinding ? 4.1 : 0.22);
      seal.rotation.y += dt * (rewinding ? -1.8 : 0.35);
      light.intensity = shown * (.85 + flash * 1.2);
      aura(idleT, shown*(.54 + flash*.51 + reveal*.32));

      for (const item of faded) item.material.opacity = item.base * Math.min(1, shown);


      marks.update(dt);
      return strike;
    },
  };
}

