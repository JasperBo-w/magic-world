import { createWinter } from './winter.js';
import { createElements } from './elements.js';
import { createGrowth, createRestoration } from './growth.js';
// The spells, and casting them.
//
// The staff holds one spell at a time (1 to 4, or the wheel). The left button casts it: some are thrown when the
// button is let go, and are bigger the longer it was held; some pour for as long as it is held.
//   Fire    thrown. A bolt that bursts where it lands and sets light to what will burn. Held: a ball of it.
//   Frost   poured. Cold that whitens the grass, puts out fire, freezes water hard enough to walk on, rimes a tree.
//   Wind    thrown. A gust that lays the grass flat ahead, strips leaves, and drives fire on. Held: a longer, wider one.
//   Growth  poured. What was burnt or frozen comes back, and more: long grass, and flowers where there were none.
//   Tornado  called down over a place (twister.js), then led about by where the staff points for as long as the button is down.
//   Singularity  one click starts the full sky sequence, including automatic collapse.
//   Explosion  gathered: held for some seconds until it goes by itself (blast.js). Let go sooner and it comes to nothing.
//   Gather  held: a dark bead goes up before the sun, and for as long as the button is down the meadow goes up to it and is
//           made into a ball (gather.js); let go, the ball falls.
//   Zenith  held: a sun grows over the staff, then whoever cast it is carried into the sky and it swells over them
//           (zenith.js); let go, it is thrown at where they look.
//   Cleave  drawn: held while the staff is swept across what is to be cut, let go to cut it (cleave.js): a line, a
//           frozen instant, and everything it crossed comes apart along it.
// Every spell is a light, and where a poured one works it draws its seal on the ground.
import * as THREE from 'three';
import { AIR, CELLS } from './air.js';
import { SIGIL } from './sigil.js';
import { createPurple } from './purple.js';
import { createGojo } from './gojo.js';
import { createDomain } from './domain.js';
import { createSolar } from './solar.js';
import { createBloom } from './bloom.js';
import { createQuake } from './quake.js';
import { createTheWorld } from './theworld.js';
import { createAtomic } from './atomic.js';
import { createSkyJudgment } from './skyJudgment.js';
import { createBlue } from './blue.js';
import { createRed } from './red.js';
import { createKirin } from './kirin.js';
import { createShinra } from './shinra.js';
import { createSenbon } from './senbon.js';
import { createBabylon } from './babylon.js';
import { createJce } from './jce.js';
import { createSusanoo } from './susanoo.js';
import { createChibaku } from './chibaku.js';
import { createHaki } from './haki.js';
import { createGravity } from './gravity.js';
import { createRailgun } from './railgun.js';
import { createSpectacle } from './spectacle.js';

/** The Colossus is not finished: he is in the game only when the address says ?colossus. */
export const COLOSSUS = new URLSearchParams(location.search).has('colossus');
export const SPELLS = [
  { key: 'fire', name: '火焰', colour: '#ff7a1c', pour: false, sides: 3 },
  { key: 'frost', name: '冰河时代', colour: '#9fe6ff', pour: true, sides: 6 },
  { key: 'wind', name: '风', colour: '#dffff0', pour: false, sides: 4 },
  { key: 'growth', name: '生长', colour: '#7dff5a', pour: true, sides: 5 },
  { key: 'explosion', name: '爆炸', colour: '#ff4a1c', pour: false, sides: 8 },
  { key: 'singularity', name: '奇点', colour: '#a06bff', pour: false, sides: 7 },
  { key: 'tornado', name: '龙卷风', colour: '#8fe0e4', pour: false, sides: 9 },
  { key: 'time', name: '时间', colour: '#ffd98a', pour: false, sides: 12 },
  { key: 'cleave', name: '斩击', colour: '#fff1c9', pour: false, sides: 2 },
  { key: 'gather', name: '聚日', colour: '#f1e6c8', pour: false, sides: 11, sandbox: true },
  { key: 'zenith', name: '天顶', colour: '#ffb42a', pour: false, sides: 6, sandbox: true },
  // 二改：陨石。蓄力越久砸下来的越大，落点就在准星上（spells.js 里 throwMeteor）
  { key: 'meteor', name: '陨石', colour: '#ff5a1a', pour: false, sides: 5 },
  // 二改：天空审判。按住逐层绘制天空法阵，成形后松手，能量垂直轰落（skyJudgment.js）
  { key: 'sigil', name: '符阵', colour: '#ffe08a', pour: false, sides: 3 },
  // 二改：原子。按住把光收进杖里，松手整片抹掉（spells.js 的 castAtomic）
  { key: 'atomic', name: '原子', colour: '#eae8ff', pour: false, sides: 1 },
  // 二改：pmar 法术 —— 虚式茈 / 蓝 / 红
  { key: 'purple', name: '虚式茈', colour: '#b46bff', pour: false, sides: 6 },
  { key: 'blue', name: '苍', colour: '#4f8dff', pour: false, sides: 7 },
  { key: 'red', name: '赫', colour: '#ff3b2f', pour: false, sides: 9 },
  // 领域展开：按住进入选择态，默认经典形态，蓄力中按单引号改为神社形态
  { key: 'domain', name: '领域展开', colour: '#ff2020', pour: false, sides: 12 },
  // 替身·世界：左键开启/结束时停，时停期间右键由替身连续出拳
  { key: 'theworld', name: '替身·世界', colour: '#ffd35a', pour: false, sides: 12 },
  // 雷遁·麒麟：佐助天象雷遁大招，长按引动雷云凝聚麒麟，松手天降雷龙轰碎大片建筑与地形
  { key: 'kirin', name: '麒麟', colour: '#5ce6ff', pour: false, sides: 8 },
  // 神罗天征：佩恩轮回眼斥力，点按瞬发周身斥力波，长按浮空升天释放「超·神罗天征」夷平大片村庄与地形
  { key: 'shinra', name: '神罗天征', colour: '#b4a2ff', pour: false, sides: 6 },
  // 王之财宝：吉尔伽美什金色空间传送门群，左键按住万剑弹幕暴雨轰炸，右键蓄力释放乖离剑·Ea
  { key: 'babylon', name: '王之财宝', colour: '#ffd154', pour: false, sides: 8 },
  // 次元斩·绝：维吉尔阎魔刀，短按次元斩，长按展开满屏银蓝空间斩网，收刀「咔哒」后延迟集体崩解
  { key: 'jce', name: '次元斩·绝', colour: '#72d4ff', pour: false, sides: 10 },
  // 须佐能乎：佐助完全体紫色巨铠武神，左键开启并挥砍紫炎巨刃波，右键蓄力射出「因陀罗之矢」
  { key: 'susanoo', name: '须佐能乎', colour: '#b46eff', pour: false, sides: 8 },
  { key:'quake', name:'空震', colour:'#90f2ff', pour:false, sides:8 },
  { key:'bloom', name:'绯晶花葬', colour:'#ff7393', pour:false, sides:6 },
  { key:'chibaku', name:'地爆天星', colour:'#9b6bff', pour:false, sides:10 },
  // 卍解·千本樱景严：朽木白哉落刀卍解，两列巨刃升起碎为亿万樱花刀刃，按住环绕护身，松手洪流冲向准星卷成樱花漩涡
  { key:'senbon', name:'千本樱景严', colour:'#ff8ab8', pour:false, sides:5 },
  { key:'solar', name:'日轮断界', colour:'#ffb34a', pour:false, sides:9 },
  // 霸王色霸气：左键按一下开启持续节奏威压漫步（慢走），再按左键终结大解放裂天；右键「霸缠·隔空轰击」
  { key:'haki', name:'霸王色霸气', colour:'#ff1f38', pour:false, sides:8 },
  // 重力魔法（黑色五叶草 · 但丁）：左键按住「魔王的御前」百倍垂直压塌，松手终结镇压；右键「重力奇点」空间吞噬
  { key:'gravity', name:'重力魔法', colour:'#9d4edd', pour:false, sides:6 },
  // 超电磁炮（Railgun）：左键短按瞬射、长按硬币弹起电磁加速环轰出 135m 贯穿炮；右键瞬发电磁穿甲枪
  { key:'railgun', name:'超电磁炮', colour:'#ff9e2c', pour:false, sides:6 },
].filter((s) => s.key !== 'colossus' || COLOSSUS);
const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function createSpells({ hunt, altar, world, air, fx, fire, staff, beam, ruin, blast, hole, twister, time, cleave, giant, gather, zenith, camera, walker, dom, onSelect, scene, handAt, purple: purpleM, gojo: gojoM, domain: domainM, lattice: gridM, isThird, npc }) {
  const U = air.uniforms, rnd = fx.rnd, cols = SPELLS.map((s) => new THREE.Color(s.colour));
  const dir = V(0, 0, -1), tip = V(0, 0, 0), tmp = V(0, 0, 0), flat = V(0, 0, 0), blueAim = V(0, 0, 0), redAim = V(0, 0, 0), purpleAim = V(0, 0, 0), kirinHand = V(0, 0, 0);
  const bolts = [], gusts = [], flash = { x: 0, y: -999, z: 0, power: 0, r: 1, c: [1, 1, 1] }, shock = { x: 0, z: 0, r: 1, power: 0 };
  let aimed = null, origin = null;
  let selected = 0, down = false, hold = 0, sealPower = 0, cooldown = 0, kick = 0, beamPower = 0, beamKind = 'frost', channel = false, tether = false, leash = false, moon = false, noon = false;
  let domainHoldT = 0;
  let tremor = 0; // 陨石落地前，地一下一下地抖
  let lastAreaHit = null;
  let atomicDone = false; // 落地之后，要松开按键才能再蓄
  let atomicPhase = null, atomicFallT = 0, atomicSparkMesh = null; // 蓄满之后：光弹坠向落点的演出
  let rmb = false; // 右键（格网斩 / 替身出拳用）
  let gridEdge = false; // 右键格网斩：按住一次只发一道
  let standWorldOn = false, standClick = false, susanooEdge = false, susanooTap = false, hakiEdge = false, hakiTap = false;
  function clearGuardInput() {
    if (SPELLS[selected].key === 'susanoo' || SPELLS[selected].key === 'babylon' || SPELLS[selected].key === 'haki' || SPELLS[selected].key === 'gravity' || SPELLS[selected].key === 'railgun') down = rmb = false;
    susanooTap = susanooEdge = hakiTap = hakiEdge = false;
  }
  const gridUp = V(0, 1, 0);
  let winterBossHit = false, winterTickAcc = 0;
  let sigilBossHit = false;
  let holeTickAcc = 0, holeWasPhase = 'idle';
  let twisterTickAcc = 0, twisterWasPhase = 'idle';
  let gatherWasPhase = 'idle', zenithWasPhase = 'idle';
  const standWorld = createTheWorld({ scene, world, ruin, fx, camera, heard: (w, o) => { try { heard?.(w, o); } catch (e) {} }, onAreaHit: areaHit, altar });
  const atomic = createAtomic({ scene, world, fx, ruin, isThird, onAreaHit: areaHit });
  const skySigil = createSkyJudgment({ scene, world, fx, ruin, isThird });
  const blue = createBlue({ scene, world, fx, ruin, camera, handAt, isThird, onAreaHit: areaHit, say: (what, o) => { try { heard?.(what, o); } catch (e) {} } });
  const red = createRed({ scene, world, fx, ruin, camera, handAt, isThird, onAreaHit: areaHit, onImpact: orbImpact, say: (what, o) => { try { heard?.(what, o); } catch (e) {} } });
  const kirin = createKirin({
    scene,
    world,
    fx,
    fire,
    ruin,
    isThird,
    onAreaHit: areaHit,
    onOrbHit: (point, radius, strength) => strikeOrb(point, radius, strength, V(0, -1, 0), 'kirin'),
  });
  const shinra = createShinra({
    scene,
    world,
    fx,
    fire,
    ruin,
    walker,
    onAreaHit: areaHit,
    onOrbHit: (point, radius, strength) => strikeOrb(point, radius, strength, V(0, 0.3, 0), 'shinra'),
  });
  const senbon = createSenbon({ scene, world, fx, ruin, onAreaHit: areaHit });
  const babylon = createBabylon({
    scene,
    world,
    fx,
    fire,
    ruin,
    onAreaHit: areaHit,
    onOrbHit: (point, radius, strength) => strikeOrb(point, radius, strength, dir, 'babylon'),
  });
  const jce = createJce({
    scene,
    world,
    fx,
    fire,
    ruin,
    onAreaHit: areaHit,
    onOrbHit: (point, radius, strength) => strikeOrb(point, radius, strength, V(0, 0.1, 0), 'jce'),
  });
  const susanoo = createSusanoo({
    scene,
    world,
    fx,
    fire,
    ruin,
    altar,
    onAreaHit: areaHit,
    onOrbHit: (point, radius, strength) => strikeOrb(point, radius, strength, dir, 'susanoo'),
  });
  purpleM?.setHandlers?.({
    onAreaHit: areaHit,
    onOrbHit: (point, radius, strength, direction) => strikeOrb(point, radius, strength, direction, 'purple'),
  });
  domainM?.setHandlers?.({ onAreaHit: areaHit });
  zenith?.setAltar?.(altar);
  // 原子：蓄了多久、收在哪儿、天暗到什么程度
  let atomicOn = false, atomicT = 0, atomicAt = null, atomicDim = 0;
  const sunCol0 = U.uSunCol.value.clone();
  const pending = [];
  const beamTo = V(0, 0, -1);
  // Latch a tap even when both edges arrive between simulation ticks.
  let skyTap=false;
  function pressCast() {
    if (hunt?.ended) return;
    if (hunt && !down && cooldown<=0 && hold===0) hold=Number.EPSILON;
    if (!down && SPELLS[selected].key === 'susanoo') susanooTap = true;
    if (!down && SPELLS[selected].key === 'haki') hakiTap = true;
    // Preserve a short wind tap even when mouseup precedes the next tick.
    if(!down && SPELLS[selected].key==='wind' && cooldown<=0 && hold===0) hold=Number.EPSILON;
    if(!down && SPELLS[selected].key==='singularity' && !hole.busy && cooldown<=0) skyTap=true;
    if (!down && SPELLS[selected].key==='growth' && !hole.busy && cooldown<=0) { winter.clear(); restoration.begin(walker.feet); }
    if (!down && SPELLS[selected].key==='frost' && !hole.busy && cooldown<=0) winter.begin(walker.feet);
    down=true;
  }
  const select = (i) => {
    if (hunt && i!==0) return;
    skyTap=false;
    if (quake.phase === 'strike' || quake.phase === 'pull' || atomic.active || skySigil.blocking || kirin.blocking || shinra.blocking || babylon.blocking || jce.blocking || susanoo.blocking || chibaku.blocking || haki.blocking || gravity.blocking) return;
    const next = ((i % SPELLS.length) + SPELLS.length) % SPELLS.length;
    // (领域选种类时，把当前法术键交给领域形态选择；此时仍留在领域上)
    if (domainM?.phase === 'choose' && SPELLS[next]?.key !== 'domain') { domainM.choose(SPELLS[next]?.key); return; }
    if (SPELLS[next]?.key !== 'theworld') {
      standWorldOn = false;
      time?.look?.(false, walker.feet, tip);
    }
    if (time && time.phase !== 'idle' && next !== selected) time.end();
    if (channel) { channel = false; blast.cancel(); }
    if (tether) { tether = false; hole.release(); }
    if (leash) { leash = false; twister.release(); }
    if (moon) { moon = false; gather.release(); }
    if (noon) { noon = false; zenith.release(); }
    cleave?.cancel();
    atomicOn = false; atomicT = 0; atomic.cancel(); skySigil.cancel(); kirin.cancel(); shinra.cancel(); senbon.cancel(); babylon.cancel(); jce.cancel(); susanoo.cancel(); haki.cancel(); gravity.cancel(); railgun.cancel(); clearGuardInput();
    if (blue.phase === 'charge' || blue.phase === 'flight') blue.cancel();
    red.cancel();
    purpleM?.cancel?.(); gojoM?.cancel?.();
    domainM?.cancel();
    gridM?.clear();
    if (giant?.busy && giant.phase !== 'after') giant.clear();
    if (solar.phase === 'aim' || bloom.phase === 'aim') down = false;
    solar.cancel(); bloom.cancel(); if (SPELLS[selected].key==='quake') { down=rmb=false; } quake.cancel(); chibaku.cancel();
    cast.blade = selectedBlade(SPELLS[next].key);
    if (next !== selected) winter.cancel();
    if (next !== selected && restoration.active) { restoration.clear(); growth.clear(); down=false; }
    if (next !== selected && ['fire','wind','frost','explosion'].includes(SPELLS[selected].key)) down = false;
    selected = next; hold = 0; domainHoldT = 0; onSelect?.(selected);
  };
  function pressSecondary(){
    if (!rmb && SPELLS[selected].key==='quake' && cooldown<=0 && !down) quake.tapRight();
    rmb=true;
  }
  if (dom) {
    dom.addEventListener('mousedown', (e) => { if (e.button === 0 && document.pointerLockElement === dom) pressCast(); if (e.button === 2 && document.pointerLockElement === dom) pressSecondary(); });
    addEventListener('mouseup', (e) => { if (e.button === 0) down = false; if (e.button === 2) rmb = false; });
    addEventListener('keydown', (e) => {
      if (e.code === 'Quote' && domainM?.phase === 'choose') { domainM.choose('shrine'); return; }
      const n = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal', 'BracketLeft', 'BracketRight', 'KeyB', 'KeyC', 'KeyN', 'KeyG', 'KeyT', 'KeyK', 'KeyX', 'KeyZ', 'KeyJ', 'KeyU', 'KeyQ', 'KeyI', 'KeyO', 'Semicolon', 'Comma', 'Period', 'Slash', 'Backslash'].indexOf(e.code);
      if (n >= 0 && n < SPELLS.length) select(n);
    });
    dom.addEventListener('wheel', (e) => select(selected + Math.sign(e.deltaY)));
  }
  let lit = false;
  // What is being cast, for whoever makes the sound of it: which spell; whether one is being gathered to throw and how far;
  // whether one is being poured, where it lands, how wide it has spread there, whether that is water. And `heard` is
  // told of what happens at an instant (a thing thrown, a thing landing, a tree shaken).
  let heard = null;
  function selectedBlade(key){
    return key==='jce' ? jce.blade : key==='solar' ? solar.blade : null;
  }
  const winter = createWinter(scene, world, fire, camera, fx);
  const restoration = createRestoration(scene, world, fire, ruin, fx);
  const elements = createElements(scene, world);
  // 特效增强层 V2：高对比度动漫/电影级视觉强化（只叠画面与轻震/折射，不动判定、伤害和音频）
  const spectacle = createSpectacle({ scene, world, fx });
  let blastMine = false, blastWas = 'idle', blastArcCd = 0, blastFallHit = 0;
  let stormBolt = 0.6, stormRing = 0, stormDebrisCd = 0, cleaveBurstWas = false, cleaveCutSeq = 0;
  let fireFullPopped = false;
  let chargeOrb = null, chargeSigil = null, meteorGroundSigil = null, meteorSkySigil = null, meteorSkyOrb = null;
  let blastCoreOrb = null, blastAstro = null;
  let stormHelices = null, stormCollar = null;
  const stormPrevBase = V(0, 0, 0), stormLean = V(0, 0, 0);
  const sheathAt = V(0, 0, 0), sheathDir = V(0, 0, 0), meteorAimPt = V(0, 0, 0), meteorEntryPt = V(0, 0, 0);
  const floorAt = (x, z) => Math.max(world.ground(x, z), world.water);
  const BLAST_DISC_Y = [27, 21, 16, 11.5, 7.5, 3.5];

  function clearSpectacleHandles() {
    chargeOrb?.end(); chargeOrb = null;
    chargeSigil?.end(); chargeSigil = null;
    meteorGroundSigil?.end(); meteorGroundSigil = null;
    meteorSkySigil?.end(); meteorSkySigil = null;
    meteorSkyOrb?.end(); meteorSkyOrb = null;
    blastCoreOrb?.end(); blastCoreOrb = null;
    if (blastAstro) { for (const r of blastAstro) r.end(); blastAstro = null; }
    if (stormHelices) { for (const h of stormHelices) h.end(); stormHelices = null; }
    stormCollar?.end(); stormCollar = null;
    spectacle.setVortex(false);
    fireFullPopped = false;
  }

  // 火球落地：高对比沸腾熔岩核 + 螺旋烈焰冠环 + 贴地焦灼冲击环 + 满蓄业火柱与三股螺旋火龙 + 飞溅熔岩块
  function fireImpactFx(b, floor) {
    const big = b.big, P = b.p.clone(), groundHit = P.y - floor < 2.4;
    const G = V(P.x, floor, P.z);
    spectacle.orb(V(P.x, P.y + 0.35 + 0.4 * big, P.z), { r: 1.4 + 2.3 * big, life: 0.72 + 0.42 * big, rise: 0.75, disp: 0.46, gain: 1.25 });
    spectacle.starburst(V(P.x, P.y + 0.5, P.z), { size: 4.5 + 8.5 * big, life: 0.24, colour: [3.0, 1.35, 0.28] });
    if (groundHit) {
      spectacle.ring(G, { r: 5 + 9 * big, life: 0.55 + 0.35 * big, width: 0.065, colour: [2.8, 0.88, 0.18], hot: [3.5, 2.9, 1.9], dark: [0.10, 0.02, 0.01], contrast: true, wake: 0.5 });
      spectacle.vaporRing(V(P.x, floor + 0.55, P.z), {
        r0: 0.7 + 0.4 * big, r1: 3.8 + 6.5 * big, life: 0.9 + 0.45 * big, rise: 2.2 + 2.5 * big, spin: 3.2,
        base: [0.32, 0.24, 0.22], shade: [0.06, 0.04, 0.04], hot: [3.0, 0.95, 0.16], glow: 1.15, alpha: 0.82,
      });
    } else {
      spectacle.ring(P, { normal: b.v.clone().normalize(), r: 3.6 + 6 * big, life: 0.48, width: 0.085, colour: [2.8, 0.95, 0.2], contrast: true });
    }
    if (big > 0.45) {
      spectacle.pillar(G, { r: 1.0 + 1.1 * big, h: 15 + 14 * big, life: 0.65, colour: [2.7, 0.85, 0.16] });
      for (let k = 0; k < 3; k++) {
        spectacle.helix(G, {
          phase: k * 2.094, turns: 1.8, spin: 7.5, r0: 0.7 + 0.4 * big, r1: 2.8 + 3.0 * big,
          h0: 0.2, h1: 9 + 11 * big, width: 0.55 + 0.45 * big, life: 0.75 + 0.3 * big,
          colour: [2.9, 0.85, 0.14], core: [3.5, 2.9, 1.8], dark: [0.16, 0.02, 0.01], additive: false,
        });
      }
      spectacle.pulseShock(P, 12 + 16 * big, 0.55, 0.45 + 0.4 * big, 0.22 + 0.28 * big);
    }
    spectacle.debris(P, { n: Math.round(7 + 16 * big), speed: 7 + 8 * big, size: 0.12 + 0.15 * big, life: 2.4 });
  }

  // 陨石落地：高对比度火山爆裂领环 + 威尔逊音爆云环 + 三重冲击环 + 85米贯天火柱 + 熔岩雨（零发白糊屏）
  function meteorImpactFx(b, floor) {
    const big = b.big, P = V(b.p.x, floor, b.p.z), wet = !(floor > world.water);
    spectacle.starburst(V(P.x, P.y + 3.5, P.z), { size: 22 + 12 * big, life: 0.38, colour: [3.2, 1.45, 0.35] });
    spectacle.vaporRing(V(P.x, P.y + 1.2, P.z), {
      r0: 2.5, r1: 24 + 9 * big, life: 2.0, rise: 1.8, spin: 1.4, squash: 0.72,
      base: wet ? [0.92, 0.96, 1.0] : [0.34, 0.26, 0.24],
      shade: wet ? [0.32, 0.42, 0.54] : [0.06, 0.04, 0.04],
      hot: wet ? [1.2, 1.8, 2.4] : [3.0, 0.92, 0.16], glow: wet ? 0.55 : 1.1, alpha: 0.88,
    });
    spectacle.vaporRing(V(P.x, P.y + 6.5, P.z), {
      r0: 3.5, r1: 34 + 10 * big, life: 1.45, rise: 3.5, spin: -0.9, squash: 0.45, delay: 0.06,
      base: [0.98, 0.94, 0.88], shade: [0.35, 0.32, 0.36], hot: [2.4, 1.4, 0.7], glow: 0.38, alpha: 0.78,
    });
    spectacle.ring(P, { r: 46 + 15 * big, life: 1.15, width: 0.028, colour: [2.9, 1.35, 0.42], hot: [3.5, 3.1, 2.5], wake: 0.42 });
    spectacle.ring(P, { r: 26 + 9 * big, life: 2.1, width: 0.065, colour: wet ? [0.7, 1.5, 2.4] : [2.7, 0.72, 0.14], dark: [0.08, 0.02, 0.01], contrast: !wet, delay: 0.05, ease: 3.3, wake: 0.55 });
    if (!wet) spectacle.ring(P, { r: 7 + 4.5 * big, life: 5.5, width: 0.11, colour: [2.1, 0.48, 0.06], ease: 8.5, alpha: 0.8, wake: 0.85 });
    spectacle.pillar(P, { r: 2.6 + big, h: 78 + 20 * big, life: 0.85, colour: [2.8, 1.05, 0.28] });
    if (!wet) spectacle.debris(P, { n: Math.round(42 + 18 * big), speed: 20 + 7 * big, size: 0.44 + 0.22 * big, up: 1.3, life: 4.6 });
    spectacle.pulseShock(V(P.x, P.y + 2, P.z), 48 + 16 * big, 0.95, 1.05, 0.85);
  }

  // 爆裂魔法起爆：保留高对比度原版翻滚蘑菇云，叠加 3D 威尔逊音爆云环 + 焦土火山领环 + 155米冲天火柱 + 三重冲击环 + 76块熔岩雨
  function boomFx(C) {
    const P = V(C.x, floorAt(C.x, C.z), C.z);
    spectacle.starburst(V(P.x, P.y + 6, P.z), { size: 36, life: 0.45, colour: [3.2, 1.5, 0.4] });
    // 经典威尔逊音爆云环：清晰立体云体，绝不糊屏！
    spectacle.vaporRing(V(P.x, P.y + 8.5, P.z), {
      r0: 5, r1: 48, life: 2.1, rise: 4.5, spin: 0.8, squash: 0.42, delay: 0.06,
      base: [0.98, 0.93, 0.86], shade: [0.28, 0.24, 0.28], hot: [2.6, 1.35, 0.55], glow: 0.42, alpha: 0.84,
    });
    // 贴地高温焦烟领环
    spectacle.vaporRing(V(P.x, P.y + 1.4, P.z), {
      r0: 3.5, r1: 32, life: 2.6, rise: 1.4, spin: -1.1, squash: 0.65,
      base: [0.30, 0.22, 0.20], shade: [0.05, 0.035, 0.04], hot: [3.0, 0.88, 0.14], glow: 1.15, alpha: 0.88,
    });
    spectacle.ring(P, { r: 84, life: 1.3, width: 0.025, colour: [3.1, 1.6, 0.55], hot: [3.6, 3.2, 2.7], wake: 0.38 });
    spectacle.ring(P, { r: 54, life: 2.4, width: 0.055, colour: [2.7, 0.68, 0.12], dark: [0.08, 0.02, 0.015], contrast: true, delay: 0.08, ease: 3.2, wake: 0.58 });
    spectacle.ring(P, { r: 18, life: 7.2, width: 0.095, colour: [2.1, 0.45, 0.06], ease: 9, alpha: 0.82, wake: 0.9 });
    spectacle.pillar(P, { r: 5.2, h: 155, life: 1.25, colour: [2.8, 0.98, 0.26] });
    spectacle.debris(P, { n: 76, speed: 28, size: 0.56, up: 1.38, life: 5.5 });
  }

  // 龙卷风：高对比度粗裂多分支雷柱（自动适配常规雷暴 / 火龙卷 / 冰龙卷配色）
  function stormStrike(base, many) {
    const hot = twister.fire > 0.3, cold = !hot && twister.frost > 0.3;
    const colour = hot ? [3.0, 0.92, 0.18] : cold ? [0.45, 1.65, 3.1] : [0.38, 1.4, 3.0];
    const core = hot ? [3.5, 2.8, 1.7] : [3.2, 3.4, 3.7];
    const dark = hot ? [0.16, 0.02, 0.01] : [0.03, 0.08, 0.28];
    const n = many ? 5 : 1;
    for (let k = 0; k < n; k++) {
      const a = Math.random() * 6.283, r = many ? 0.8 + 3.5 * Math.random() : 2.8 + 10 * Math.random();
      const to = V(base.x + Math.cos(a) * r, 0, base.z + Math.sin(a) * r); to.y = floorAt(to.x, to.z);
      const from = V(base.x + stormLean.x * 0.8 + rnd(8), base.y + 32 + 4 * Math.random(), base.z + stormLean.z * 0.8 + rnd(8));
      spectacle.bolt(from, to, { width: many ? 0.72 : 0.46, life: many ? 0.48 : 0.32, colour, core, dark, forks: many ? 4 : 3, delay: many ? k * 0.035 : 0 });
      spectacle.ring(to, { r: many ? 11 : 5.5, life: 0.42, width: 0.085, colour, hot: core, dark, contrast: true, wake: 0.35 });
      if (k === 0) spectacle.starburst(V(to.x, to.y + 1.2, to.z), { size: many ? 13 : 7, life: 0.22, colour });
      fx.spawn({ kind: 6, x: to.x, y: to.y + 1, z: to.z, life: 0.22, size: [3, 6], colour: hot ? [1, 0.6, 0.3] : [0.7, 0.85, 1], alpha: 0.9 });
      for (let q = 0; q < 16; q++) fx.spawn({ kind: 1, x: to.x, y: to.y + 0.2, z: to.z, vx: rnd(8), vy: 3 + 8 * Math.random(), vz: rnd(8), life: 0.4 + 0.4 * Math.random(), size: [0.055, 0.012], colour: hot ? [1, 0.6, 0.2] : [0.7, 0.92, 1], grav: -12, drag: 0.8 });
    }
  }

  // 斩击：划斩瞬间沿着真实切面推出巨型 3D 靛金空间月牙斩波 + 十字星芒；震波爆发时再推切面对比冲击盘与熔金碎片
  function cleaveSlashFx(post) {
    const C = post.C.clone(), N = post.N.clone(), M = post.M.clone().normalize();
    const cutDir = M.clone().sub(N.clone().multiplyScalar(M.dot(N)));
    if (cutDir.lengthSq() < 1e-4) cutDir.copy(M); else cutDir.normalize();
    const c1 = spectacle.crescent(C, {
      r0: 14, r1: 58, heightScale: 0.42, depthScale: 1.08, life: 0.54, real: true, speed: 2.2,
      dark: [0.035, 0.028, 0.16], mid: [0.58, 0.36, 1.48], edge: [3.6, 2.95, 1.55], alpha: 0.96,
    });
    c1.orientPlane(C.clone().addScaledVector(cutDir, 10), cutDir, N, 0.24);
    const c2 = spectacle.crescent(C, {
      r0: 10, r1: 42, heightScale: 0.30, depthScale: 0.98, life: 0.46, delay: 0.03, real: true, speed: 2.6,
      dark: [0.06, 0.04, 0.20], mid: [2.5, 1.72, 0.55], edge: [3.8, 3.4, 2.5], alpha: 0.94,
    });
    c2.orientPlane(C.clone().addScaledVector(cutDir, 7), cutDir, N, -0.22);
    const tangent = V().crossVectors(N, cutDir).normalize();
    spectacle.starburst(C, { size: 18, sx: 24, sy: 10, life: 0.32, real: true, colour: [3.0, 2.2, 0.75] });
    spectacle.starburst(C.clone().addScaledVector(tangent, 9), { size: 10, life: 0.26, delay: 0.03, real: true, colour: [1.4, 1.1, 3.0] });
    spectacle.starburst(C.clone().addScaledVector(tangent, -9), { size: 10, life: 0.26, delay: 0.03, real: true, colour: [1.4, 1.1, 3.0] });
  }
  function cleaveBurstFx(post) {
    const C = post.C.clone(), N = post.N.clone();
    spectacle.ring(C, { normal: N, r: 78, life: 0.85, width: 0.022, colour: [2.8, 2.05, 0.75], hot: [3.6, 3.3, 2.6], dark: [0.04, 0.03, 0.14], contrast: true, wake: 0.28, real: true });
    spectacle.ring(C, { normal: N, r: 46, life: 1.25, width: 0.048, colour: [0.95, 0.72, 2.6], hot: [2.8, 2.5, 3.4], dark: [0.03, 0.02, 0.11], contrast: true, delay: 0.06, wake: 0.4, real: true });
    spectacle.ring(C, { normal: N, r: 22, life: 0.55, width: 0.075, colour: [3.2, 2.35, 0.9], real: true });
    spectacle.debris(C, { n: 28, speed: 14, size: 0.22, hot: [3.4, 2.5, 0.9], life: 2.6 });
    spectacle.pulseShock(C, 42, 0.65, 0.75, 0.4);
    for (let q = 0; q < 110; q++) fx.spawn({ kind: 1, x: C.x, y: C.y, z: C.z, vx: rnd(16), vy: 2 + 12 * Math.random(), vz: rnd(16), life: 0.6 + 0.9 * Math.random(), size: [0.06, 0.014], colour: [1, 0.82, 0.4], grav: -9, drag: 0.7 });
    fx.spawn({ kind: 6, x: C.x, y: C.y, z: C.z, life: 0.4, size: [6, 22], colour: [1, 0.85, 0.5], alpha: 0.9 });
  }
  const growth = createGrowth(scene, world, fx, camera);
  const solar=createSolar({scene,world,ruin,flash,shock,areaHit,say:(what,o)=>heard?.(what,o)});
  const bloom=createBloom({scene,world,ruin,fx,flash,shock,areaHit,say:(what,o)=>heard?.(what,o)});
  const quake=createQuake({world,ruin,fx,air,scene,staff,handAt,isThird,onAreaHit:areaHit,say:(what,o)=>heard?.(what,o)});
  const chibaku = createChibaku({
    scene,
    world,
    air,
    fx,
    fire,
    ruin,
    gather,
    flash,
    shock,
    onAreaHit: areaHit,
    onOrbHit: (point, radius, strength) => strikeOrb(point, radius, strength, V(0, -1, 0), 'chibaku'),
    say: (what, o) => { try { heard?.(what, o); } catch (e) {} },
  });
  const haki = createHaki({
    scene,
    world,
    fx,
    fire,
    ruin,
    onAreaHit: areaHit,
    onOrbHit: (point, radius, strength) => strikeOrb(point, radius, strength, dir, 'haki'),
  });
  haki.say = (what, o) => { try { heard?.(what, o); } catch (e) {} };
  const gravity = createGravity({
    scene,
    world,
    fx,
    ruin,
    onAreaHit: areaHit,
    onOrbHit: (point, radius, strength) => strikeOrb(point, radius, strength, dir, 'gravity'),
  });
  gravity.say = (what, o) => { try { heard?.(what, o); } catch (e) {} };
  const railgun = createRailgun({
    scene,
    world,
    fx,
    fire,
    ruin,
    onAreaHit: areaHit,
  });
  railgun.say = (what, o) => { try { heard?.(what, o); } catch (e) {} };
  atomic.say = (what, o) => { try { heard?.(what, o); } catch (e) {} };
  skySigil.say = (what, o) => { try { heard?.(what, o); } catch (e) {} };
  kirin.say = (what, o) => { try { heard?.(what, o); } catch (e) {} };
  shinra.say = (what, o) => { try { heard?.(what, o); } catch (e) {} };
  senbon.say = (what, o) => { try { heard?.(what, o); } catch (e) {} };
  babylon.say = (what, o) => { try { heard?.(what, o); } catch (e) {} };
  jce.say = (what, o) => { try { heard?.(what, o); } catch (e) {} };
  susanoo.say = (what, o) => { try { heard?.(what, o); } catch (e) {} };
  const cast = { get ea() { return babylon.weapon; }, key: 'fire', gesture: 'fire', holding: false, charge: 0, pour: null, target: null, spread: 0, water: false };
  const lamp = (i, x, y, z, r, c, power) => { if (power > 0.004) lit = true; U.uLamp.value[i].set(x, y, z, r); U.uLampCol.value[i].set(c[0] * power, c[1] * power, c[2] * power); };

  // --- fire ---
  function throwFire(charge, hit) {
    heard?.('fireThrow', { charge });
    const big = charge, speed = 36 - 12 * big, to = tmp.copy(hit.point).sub(tip), far = to.length();
    const v = to.normalize().multiplyScalar(speed); v.y += (far / speed) * 1.6;
    bolts.push({
      p: tip.clone(), v: v.clone(), life: 0, big, machCd: 0.14,
      coreOrb: spectacle.orb(tip, { persistent: true, r: 0.22 + 0.34 * big, disp: 0.42, speed: 2.6, gain: 1.25 }),
      trail: spectacle.trail({ width: 0.38 + 0.62 * big, keep: 0.3 + 0.22 * big, colour: [2.8, 0.82, 0.14], core: [3.5, 2.8, 1.6], dark: [0.16, 0.02, 0.01], additive: false }),
      sheath: big > 0.35 ? spectacle.machCone(tip, v, { persistent: true, r: 0.55 + 0.75 * big, len: 2.2 + 2.6 * big, alpha: 0.72, colour: [2.7, 0.9, 0.18], hot: [3.5, 3.0, 2.1] }) : null,
    });
    spectacle.ring(tip.clone(), { normal: dir.clone(), r: 1.2 + 2.0 * big, life: 0.28, width: 0.11, colour: [2.8, 1.05, 0.24], wake: 0.25 });
    if (big > 0.4) spectacle.starburst(tip.clone(), { size: 2.4 + 3.2 * big, life: 0.18, colour: [3.0, 1.5, 0.4] });
    kick = 0.6 + 0.6 * big; cooldown = hunt ? .55 : .25;
    for (let i = 0; i < 14; i++) fx.spawn({ kind: 1, x: tip.x, y: tip.y, z: tip.z, vx: dir.x * 6 + rnd(3), vy: dir.y * 6 + rnd(3), vz: dir.z * 6 + rnd(3), life: 0.3 + 0.3 * Math.random(), size: [0.03, 0.01], colour: [1, 0.6, 0.15], drag: 2 });
  }
  function burst(p, big, meteor, contact) {
    const onWater = world.ground(p.x, p.z) < world.water, r = 1.5 + 2.3 * big;
    heard?.('fireBurst', { p, big, water: onWater });
    for (let i = 0, n = 70 + 150 * big; i < n; i++) {
      const a = Math.random() * 6.283, up = Math.random(), sp = (2 + 7 * Math.random()) * (1 + big);
      fx.spawn({ kind: 0, x: p.x + rnd(0.3), y: p.y + 0.2, z: p.z + rnd(0.3), vx: Math.cos(a) * sp * (1 - up * 0.6), vy: 1 + up * sp * 0.8, vz: Math.sin(a) * sp * (1 - up * 0.6), life: 0.35 + 0.55 * Math.random(), size: [0.5 + 0.6 * big, 1.0 + 1.3 * big], colour: [1, 1, 1], drag: 2.4 });
    }
    for (let i = 0, n = 40 + 90 * big; i < n; i++) { const a = Math.random() * 6.283, sp = 4 + 12 * Math.random(); fx.spawn({ kind: 1, x: p.x, y: p.y + 0.3, z: p.z, vx: Math.cos(a) * sp, vy: 3 + 9 * Math.random(), vz: Math.sin(a) * sp, life: 0.8 + 1.2 * Math.random(), size: [0.045, 0.012], colour: [1, 0.6, 0.15], grav: -9, drag: 0.6 }); }
    for (let i = 0, n = 7 + 9 * big; i < n; i++) fx.spawn({ kind: 2, x: p.x + rnd(r * 0.5), y: p.y + 0.6 + Math.random(), z: p.z + rnd(r * 0.5), vx: rnd(1.2), vy: 1.8 + 1.8 * Math.random(), vz: rnd(1.2), life: 2.6 + 2 * Math.random(), size: [0.9 + big, 3.2 + 2.4 * big], colour: onWater ? [0.9, 0.93, 1] : [0.1, 0.1, 0.13], alpha: onWater ? 0.5 : 0.5, wind: 1, drag: 0.5 });
    fx.spawn({ kind: 6, x: p.x, y: p.y + 0.8, z: p.z, life: 0.28, size: [2 + 2.5 * big, 5 + 7 * big], colour: [1, 0.86, 0.55], alpha: 0.7 });
    fx.spawn({ kind: 6, x: p.x, y: p.y + 1.2, z: p.z, life: 1.3, size: [3 + 3 * big, 6 + 7 * big], colour: [1, 0.4, 0.08], alpha: 0.16 });
    Object.assign(flash, { x: p.x, y: p.y + 1, z: p.z, power: 1, r: 10 + 10 * big, c: [2.2, 1.0, 0.3] });
    Object.assign(shock, { x: p.x, z: p.z, r: 3.5 + 5.5 * big, power: 1 });
    // The fire footprint can reach past a wall. Only a direct hit can break its facing.
    if (meteor) ruin?.blast(p, 1.7 + 2.1 * big, 1 + 0.9 * big);
    else ruin?.fireImpact(p, big, contact);
    altar?.hitArea?.(p, (meteor ? 6.5 : 2.6) + 2.8 * big, meteor ? 3.5 + 2.0 * big : 1.15 + 1.35 * big, null, meteor ? 'meteor' : 'fire');
    // it melts frost where it lands, and sets light to what will burn
    if (melt(p.x, p.z, r * 1.2) > 0) for (let i = 0; i < 10; i++) fx.spawn({ kind: 2, x: p.x + rnd(r), y: p.y + 0.5, z: p.z + rnd(r), vy: 2, life: 2, size: [0.8, 2.6], colour: [0.92, 0.95, 1], alpha: 0.4, wind: 0.6 });
    if (!onWater) fire.ignite(p.x, p.z, r, 0.6);
    for (let t = 1; t < world.trees.length; t++) { const tree = world.trees[t]; if (tree.clumps.some(([x, y, z, cr]) => Math.hypot(x - p.x, y - p.y, z - p.z) < cr + 0.6 + 1.5 * big)) { tree.frost = 0; fire.kindle(tree); world.treeChanged(tree); } }
  }
  /** Takes frost off the ground within r of a place. Says how much there was. */
  function melt(x, z, r) {
    const S = world.state; let had = 0;
    for (let j = Math.floor((z - r - S.z0) / S.cell); j <= (z + r - S.z0) / S.cell; j++) for (let i = Math.floor((x - r - S.x0) / S.cell); i <= (x + r - S.x0) / S.cell; i++) {
      if (i < 0 || j < 0 || i >= S.N || j >= S.N) continue;
      if (Math.hypot(S.x0 + (i + 0.5) * S.cell - x, S.z0 + (j + 0.5) * S.cell - z) < r) { had += S.data[(j * S.N + i) * 4 + 1]; S.data[(j * S.N + i) * 4 + 1] = 0; }
    }
    if (had) S.touch();
    return had;
  }

  // --- wind ---
  function throwWind(charge) {
    heard?.('windThrow', { charge });
    flat.set(dir.x, 0, dir.z); if (flat.lengthSq() < 1e-4) flat.set(0, 0, -1); else flat.normalize();
    const gy0 = Math.max(world.water, world.ground(walker.feet.x, walker.feet.z));
    const aerial = walker.feet.y > gy0 + 2.2;
    gusts.push({
      x: walker.feet.x + flat.x * 1.5,
      y: aerial ? walker.feet.y + 0.9 : gy0,
      z: walker.feet.z + flat.z * 1.5,
      dx: flat.x,
      dy: aerial ? dir.y : 0,
      dz: flat.z,
      aerial,
      t: 0, life: 1.1 + 0.8 * charge, wide: 4.5 + 4.5 * charge, speed: 22, hit: new Set(), ringCd: 0.14,
      blade: spectacle.crescent(V(walker.feet.x, gy0 + 1, walker.feet.z), { persistent: true, alpha: 0.95, speed: 1.9, dark: [0.02, 0.22, 0.22], mid: [0.22, 1.15, 0.95], edge: [2.8, 3.5, 3.2] }),
      blade2: spectacle.crescent(V(walker.feet.x, gy0 + 1, walker.feet.z), { persistent: true, alpha: 0.82, speed: 2.3, dark: [0.03, 0.26, 0.25], mid: [0.35, 1.3, 1.1], edge: [2.6, 3.3, 3.0] }),
      blade3: spectacle.crescent(V(walker.feet.x, gy0 + 1, walker.feet.z), { persistent: true, alpha: 0.82, speed: 2.3, dark: [0.03, 0.26, 0.25], mid: [0.35, 1.3, 1.1], edge: [2.6, 3.3, 3.0] }),
    });
    spectacle.machCone(tip.clone().addScaledVector(dir, 1.2), dir.clone(), { r: 1.2 + 1.4 * charge, len: 4.2 + 3.8 * charge, life: 0.34, grow: 2.1, colour: [0.35, 1.45, 1.25], hot: [2.5, 3.2, 2.9], dark: [0.03, 0.2, 0.2], alpha: 0.8 });
    spectacle.ring(tip.clone(), { normal: dir.clone(), r: 1.8 + 2.8 * charge, life: 0.32, width: 0.09, colour: [0.55, 1.75, 1.5], hot: [2.5, 3.2, 3.0], dark: [0.02, 0.18, 0.18], contrast: true, wake: 0.2 });
    if (!aerial) spectacle.ring(V(walker.feet.x, gy0, walker.feet.z), { r: 3.5 + 4 * charge, life: 0.48, width: 0.065, colour: [0.55, 1.55, 1.32], alpha: 0.75 });
    if (charge > 0.35) spectacle.pulseShock(tip.clone().addScaledVector(dir, 4), 14 + 12 * charge, 0.42, 0.42 + 0.35 * charge, 0.15 + 0.18 * charge);
    kick = 0.5 + 0.5 * charge; cooldown = 0.3;
    for (let i = 0; i < 26; i++) fx.spawn({ kind: 5, x: tip.x + rnd(0.3), y: tip.y + rnd(0.3), z: tip.z + rnd(0.3), vx: dir.x * 26 + rnd(7), vy: dir.y * 26 + rnd(5), vz: dir.z * 26 + rnd(7), life: 0.22 + 0.15 * Math.random(), size: [0.012, 0.012], colour: [0.92, 1, 0.96], alpha: 0.5, rot: 30 + 30 * Math.random() });
  }


  // --- atomic (二改) ---
  // 蓄力时往中心收的三个硬边环：几何是真的，边缘是硬的，收起来才有张力。
  const atomicRings = [];
  for (let g = 0; g < 3; g++) {
    for (let k = 0; k < 3; k++) {
      const m = new THREE.Mesh(
        new THREE.RingGeometry(0.93, 1.0, 128),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      m.rotation.x = -Math.PI / 2;
      m.visible = false; m.frustumCulled = false; m.renderOrder = 9;
      scene?.add(m);
      atomicRings.push({ m, g, k });
    }
  }

  // --- atomic (二改) ---
  // 不是炸开，是抹掉：一个碗一样的坑，范围内的一切连石头带树一起没了。
  function castAtomic(p) {
    atomicPhase = 'fall'; atomicFallT = 0;
    heard?.('atomicDrop');
    // 落地时机用纯计时排定：演出只是演出，轰一定会来
    pending.push({ t: 0.38, x: p.x, z: p.z, y: p.y, atomic: true });
    if (!atomicSparkMesh) {
      atomicSparkMesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.6, 20, 14),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      scene?.add(atomicSparkMesh);
    }
    atomicSparkMesh.visible = true;
    atomicSparkMesh.scale.setScalar(1);
    atomicSparkMesh.position.set(p.x, p.y + 6.4, p.z);
    cooldown = 2.5; // 放完必须等冷却（跟第五个一致）
    kick = 1.4;
  }

  // --- meteor (二改) ---
  // 一颗石头，不是一颗火球：二十面体按噪声推成不规则的块，裂缝里透出烧红的光，
  // 冷下来（uHot 落下去）之后就是一块黑石头。
  function makeMeteor(rad) {
    const geo = new THREE.IcosahedronGeometry(1, 3);
    const mat = new THREE.ShaderMaterial({
      uniforms: { uHot: { value: 1 } },
      vertexShader: /* glsl */ `
        varying vec3 vW; varying vec3 vN; varying vec3 vO;
        float vh(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
        float vNoise3(vec3 p) {
          vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(vh(i), vh(i + vec3(1,0,0)), f.x), mix(vh(i + vec3(0,1,0)), vh(i + vec3(1,1,0)), f.x), f.y),
                     mix(mix(vh(i + vec3(0,0,1)), vh(i + vec3(1,0,1)), f.x), mix(vh(i + vec3(0,1,1)), vh(i + vec3(1,1,1)), f.x), f.y), f.z);
        }
        void main() {
          float h = vNoise3(position * 2.1) * 0.42 + vNoise3(position * 4.6 + 2.0) * 0.16 + vNoise3(position * 9.0 + 5.0) * 0.05;
          vec3 p = position * (1.0 + h);
          vO = p; vN = normalize(mat3(modelMatrix) * normal);
          vec4 w = modelMatrix * vec4(p, 1.0); vW = w.xyz;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: AIR + CELLS + /* glsl */ `
        uniform float uHot; varying vec3 vW; varying vec3 vN; varying vec3 vO;
        void main() {
          vec3 n = normalize(vN);
          float edge; vec3 id, cen;
          cells3(vO * 5.2 + 5.0, edge, id, cen);
          // 玄武岩：冷的时候是发蓝的黑，块面之间是深缝
          vec3 alb = mix(vec3(0.085, 0.08, 0.088), vec3(0.26, 0.245, 0.235), id.x) * (0.74 + 0.46 * id.y);
          alb *= 0.30 + 0.70 * smoothstep(0.0, 0.045, edge);
          vec3 c = alb * (uSunCol * max(dot(n, uSun), 0.0) + uSkyCol * 0.35);
          // 缝里烧着白炽熔岩脉；迎风朝下的那一面被气动激波烤得赤红白亮
          float veins = smoothstep(0.28, 0.74, aNoise3(vO * 3.4 + 7.0));
          float hot = uHot * (1.0 - smoothstep(0.0, 0.055, edge)) * (0.35 + 0.85 * veins);
          c += mix(vec3(1.8, 0.32, 0.03), vec3(3.4, 2.2, 0.8), smoothstep(0.45, 0.95, hot)) * hot * 3.4;
          float down = clamp(-n.y * 0.5 + 0.5, 0.0, 1.0);
          c += vec3(1.6, 0.48, 0.08) * uHot * down * 0.55;
          float rim = pow(max(1.0 - max(dot(n, normalize(cameraPosition - vW)), 0.0), 1e-4), 2.0);
          c += vec3(1.8, 0.72, 0.18) * rim * uHot * 0.75;
          gl_FragColor = vec4(air(c, vW), 1.0);
        }`
    });
    air.share(mat);
    const m = new THREE.Mesh(geo, mat);
    m.frustumCulled = false;
    m.scale.setScalar(rad);
    scene?.add(m);
    return m;
  }

  // 从天上叫一块烧着的石头下来：按得越久越大，砸在准星指着的地方。
  function throwMeteor(charge, hit) {
    flat.set(dir.x, 0, dir.z);
    if (flat.lengthSq() < 1e-4) flat.set(0, 0, -1);
    flat.normalize();
    const p = hit.none ? tmp.copy(camera.position).addScaledVector(flat, 36) : tmp.copy(hit.point);
    p.y = Math.max(world.ground(p.x, p.z), world.water);
    const up = 28 + 10 * charge, back = 12 + 7 * charge;
    const sideX = -flat.z, sideZ = flat.x;
    const start = new THREE.Vector3(p.x + flat.x * back + sideX * 7.5, p.y + up, p.z + flat.z * back + sideZ * 7.5);
    const speed = 34 + 10 * charge;
    const delta = new THREE.Vector3().subVectors(p, start);
    const flightT = delta.length() / speed;
    // 补偿重力下落，确保斜向滑落仍精准砸中准星落点
    const v = delta.clone().divideScalar(Math.max(0.05, flightT));
    v.y += 1.6 * flightT;
    const rad = 2.0 + 1.55 * charge;
    const mesh = makeMeteor(rad);
    if (mesh) mesh.position.copy(start);
    bolts.push({
      p: start, v, life: 0, big: 1.4 + 1.2 * charge, meteor: true, mesh, spin: 2.2 + 1.8 * Math.random(), hot: 1, tremors: [0.95, 0.76, 0.57, 0.38, 0.19], rad, machCd: 0.22,
      trail: spectacle.trail({ width: rad * 1.45, keep: 0.95, colour: [2.8, 0.75, 0.12], core: [3.6, 2.8, 1.7], dark: [0.14, 0.03, 0.02], additive: false }),
      sheath: spectacle.machCone(start, v, { persistent: true, r: rad * 1.7, len: rad * 5.2, alpha: 0.92, colour: [2.9, 0.85, 0.14], hot: [3.6, 3.1, 2.2], dark: [0.22, 0.04, 0.02], additive: false }),
    });
    // 撕裂天穹的大气突入冲击环 + 星芒闪光 + 伴随剥落小陨片
    spectacle.ring(start.clone(), { normal: v.clone().normalize(), r: 15 + 8 * charge, life: 0.85, width: 0.048, colour: [2.8, 1.1, 0.32], hot: [3.5, 3.0, 2.3], wake: 0.42 });
    spectacle.starburst(start.clone(), { size: 16 + 8 * charge, life: 0.36, colour: [3.0, 1.35, 0.3] });
    spectacle.debris(start.clone(), { n: 10, speed: 12, dir: v.clone().normalize(), size: 0.35 + 0.2 * charge, up: 0.1, life: 1.8 });
    kick = 1.5 + 0.9 * charge;
    heard?.('fireThrow', { charge });
    // 天上那道被点着的来路
    for (let q = 0; q < 70; q++) {
      const t = q / 70;
      fx.spawn({ kind: 0, x: start.x + (p.x - start.x) * t * 0.5 + rnd(0.5), y: start.y + (p.y - start.y) * t * 0.5 + rnd(0.5), z: start.z + (p.z - start.z) * t * 0.5 + rnd(0.5), vx: rnd(1), vy: rnd(1), vz: rnd(1), life: 0.35 + 0.45 * Math.random(), size: [0.18, 0.5], colour: [1, 0.84, 0.58], alpha: 0.55 });
    }
  }

  function areaHit(point, radius, power, direction, source = 'other') {
    const altarRes = altar?.hitArea?.(point, radius, power, direction, source) ?? null;
    if (!npc?.damage || !npc.at) return altarRes;
    const at = npc.at;
    const d = Math.hypot(at.x - point.x, at.y - point.y, at.z - point.z);
    if (d > radius || npc.dead) return altarRes;
    const falloff = Math.max(0.18, 1 - d / Math.max(0.001, radius));
    const amount = power * 34 * falloff;
    npc.damage(amount, direction, power);
    lastAreaHit = {
      source,
      amount: +amount.toFixed(2),
      distance: +d.toFixed(3),
      radius: +radius.toFixed(3),
      hp: npc.hp,
      dead: npc.dead,
    };
    return lastAreaHit;
  }

  function orbImpact(hit) {
    return blue.strike(hit.point, hit.radius * 0.55, hit.power, hit.direction, 'red');
  }

  function strikeOrb(point, radius, power, direction = null, source = 'other') {
    return blue.strike(point, radius, power, direction, source);
  }

  const api = {
    get selected() { return selected; }, select,
    /** 测试用：当前列表里每个法术的 key（顺序就是 select 的下标） */
    keys: () => SPELLS.map((s) => s.key),
    /** 测试钩子：在任意坐标直接排入一次原子爆炸（自动化验证用） */
    atomicBoom(x, z) { pending.push({ t: 0.01, x, z, y: 0, atomic: true }); },
    get __modules() { const t = (o) => typeof (o && o.cancel) === 'function' ? 'ok' : typeof o; return { purple: t(purpleM), gojo: t(gojoM), domain: t(domainM), theworld: t(standWorld), cleave: t(cleave), grid: t(gridM), kirin: t(kirin), shinra: t(shinra), babylon: t(babylon), jce: t(jce), susanoo: t(susanoo), chibaku: t(chibaku), haki: t(haki) }; },
    get __grid() { return gridM ? { count: gridM.count, shake: +gridM.shake.toFixed(2) } : null; },
    get __domain() { return domainM ? { ...(domainM.debug ?? { phase: domainM.phase, kind: domainM.kind, radius: +domainM.radius.toFixed(1) }), progress: +domainHoldT.toFixed(2), selected } : null; },
    get __theworld() { return { on: standWorldOn, ...standWorld.state }; },
    gridTest() { try { gridM.fire(camera.position, dir, gridUp.set(0, 1, 0).applyQuaternion(camera.quaternion), { red: false, owner: 'player' }); return { count: gridM.count }; } catch (e) { return { err: e.message }; } },
    /** 蓄力被打断（暂停/失去鼠标）时，把原子的状态收拾干净 */
    get __solar(){return {...solar.debug,cooldown};},
    get __bloom(){return bloom.debug;},
    get __quake(){return quake.debug;},
    get __chibaku(){return { ...chibaku.debug, cooldown: +cooldown.toFixed(2) };},
    get __haki(){return { ...haki.debug, cooldown: +cooldown.toFixed(2) };},
    get quakeDip(){return quake.dip;},
    get quakeLens(){return quake.lens;},
    atomicStop() {
      solar.cancel(); bloom.cancel(); if (SPELLS[selected].key==='quake') { down=rmb=false; } quake.cancel(); chibaku.cancel(); haki.cancel();
      atomic.cancel();
      kirin.cancel();
      shinra.cancel();
      babylon.cancel();
      jce.cancel();
      susanoo.cancel();
      clearGuardInput();
      blue.cancel();
      red.cancel();
      purpleM?.cancel?.();
      atomicOn = false; atomicT = 0; atomicPhase = null; atomicDone = false; atomicDim = 0; sealPower = 0; U.uSeal.value.w = 0;
      world.eclipse?.(0, 0, 0);
      for (const ring of atomicRings) ring.m.visible = false;
      if (atomicSparkMesh) { scene?.remove(atomicSparkMesh); atomicSparkMesh = null; }
      const el = document.getElementById('dim');
      if (el) el.style.opacity = '0';
      heard?.('atomicCancel');
    },
    /** 陨石落地前，地抖的劲儿（主循环拿去做镜头震动） */
    get shake() { return Math.max(tremor, spectacle.shake, solar.shake, bloom.shake, quake.shake, standWorld.shake, atomic.shake, skySigil.shake, kirin.shake, shinra.shake, senbon.shake, babylon.shake, jce.shake, susanoo.shake, chibaku.shake, haki.shake, gravity.shake, railgun.shake, domainM?.shake ?? 0, blue.shake, red.shake, purpleM?.shake ?? 0); },
    get __atomic() { return { on: atomicOn, t: +atomicT.toFixed(2), cd: +cooldown.toFixed(2), ...atomic.debug, down }; },
    get __sigil() { return skySigil.debug; },
    get __kirin() { return { ...kirin.debug, cooldown: +cooldown.toFixed(2) }; },
    get __senbon() { return { ...senbon.debug, cooldown }; },
    get __shinra() { return { ...shinra.debug, cooldown: +cooldown.toFixed(2) }; },
    get __babylon() { return { ...babylon.debug, cooldown: +cooldown.toFixed(2) }; },
    get __jce() { return { ...jce.debug, cooldown: +cooldown.toFixed(2) }; },
    get __susanoo() { return { ...susanoo.debug, cooldown: +cooldown.toFixed(2) }; },
    get __blue() { return blue.debug; },
    get __orb() { return blue.debug; },
    get __red() { return { ...red.debug, cooldown: +cooldown.toFixed(2) }; },
    get __purple() { return { ...(purpleM?.debug ?? { phase: 'missing' }), cooldown: +cooldown.toFixed(2) }; },
    get __combat() { return { lastAreaHit, npc: npc ? { hp: npc.hp, maxHp: npc.maxHp, dead: npc.dead } : null }; },
    orbRay(origin, direction, max = 80) { return blue.ray(origin, direction, max); },
    orbStrike(point, radius = 1, power = 1, source = 'test') { return strikeOrb(point, radius, power, dir, source); },
    get atomicLocked() { return atomic.locked || skySigil.locked || kirin.locked || shinra.locked || babylon.locked || jce.locked || susanoo.locked || haki.locked; },
    get atomicView() { return susanoo.active && susanoo.view.k > 0 ? susanoo.view : jce.active && jce.view.k > 0 ? jce.view : babylon.active && babylon.view.k > 0 ? babylon.view : shinra.active && shinra.view.k > 0 ? shinra.view : kirin.active && kirin.view.k > 0 ? kirin.view : skySigil.active ? skySigil.view : atomic.view; },
    get atomicFov() { return solar.fov + bloom.fov + Math.max(quake.fov, atomic.fov, skySigil.fov, kirin.fov, shinra.fov, senbon.fov, babylon.fov, jce.fov, susanoo.fov, chibaku.fov, haki.fov, gravity.fov) + railgun.fov + (domainM?.fov ?? 0); },
    get atomicWhite() { return Math.max(atomic.white, skySigil.white, kirin.white, shinra.white, babylon.white, jce.white, susanoo.white, chibaku.white, haki.white, gravity.white, railgun.white, domainM?.white ?? 0); },
    get atomicHeat() { return Math.max(atomic.heat, skySigil.heat, kirin.heat, shinra.heat, babylon.heat, jce.heat, susanoo.heat, haki.heat); },
    get atomicPost() { return shinra.active && shinra.post.on ? shinra.post : kirin.active && kirin.post.on ? kirin.post : skySigil.active ? skySigil.post : atomic.post; },
    get solarDark() { return solar.dark; },
    get bloomDark() { return bloom.dark; },
    get chibakuDark() { return chibaku.dark; },
    get chibakuInk() { return chibaku.ink; },
    get chibakuBlaze() { return chibaku.blaze; },
    get chibakuLens() { return chibaku.lens; },
    get hakiDark() { return haki.dark; },
    get hakiInk() { return haki.ink; },
    get hakiLens() { return haki.pressureLens; },
    get hakiScreenFx() { return haki.screenFx; },
    get hakiWalk() { return haki.walking; },
    get __gravity() { return { ...gravity.debug, cooldown: +cooldown.toFixed(2) }; },
    get __railgun() { return { ...railgun.debug, cooldown: +cooldown.toFixed(2) }; },
    get railgunDark() { return railgun.dark; },
    get railgunInk() { return railgun.ink; },
    get gravityDark() { return gravity.dark; },
    get gravityInk() { return gravity.ink; },
    get gravityLens() { return gravity.lens; },
    get gravityDip() { return gravity.dip; },
    get kirinDark() { return kirin.dark; },
    get shinraDark() { return shinra.dark; },
    get babylonDark() { return babylon.dark; },
    get jceDark() { return jce.dark; },
    get susanooDark() { return susanoo.dark; },
    get susanooSeat() { return susanoo.seat; },
    get kirinShock() {
      const list = [susanoo.shockPost, jce.shockPost, babylon.shockPost, shinra.shockPost, kirin.shockPost, chibaku.shockPost, haki.shockPost, gravity.shockPost, railgun.shockPost];
      if (domainM?.shockPost) list.unshift(domainM.shockPost);
      if (spectacle.shock) list.push(spectacle.shock);
      let best = kirin.shockPost;
      for (const s of list) if (s.p > best.p) best = s;
      return best;
    },
    get shinraLens() { return shinra.pressureLens; },
    get blueLens() { return blue.lens; },
    get redLens() { return red.lens; },
    get purpleLens() { return purpleM?.lens ?? null; },
    get atomicCharge() { return atomic.active ? Math.min(1, atomic.debug.t / 4.35) : kirin.active && kirin.phase === 'gather' ? kirin.charge : shinra.active && shinra.phase === 'gather' ? shinra.charge : haki.active && (haki.phase === 'walk' || haki.phase === 'clashCharge') ? haki.charge : gravity.active && (gravity.phase === 'press' || gravity.phase === 'orbCharge') ? gravity.charge : babylon.active && (babylon.phase === 'barrage' || babylon.phase === 'eaCharge') ? babylon.charge : jce.active && jce.phase === 'gather' ? jce.charge : susanoo.active ? susanoo.charge : chibaku.active && chibaku.phase === 'gather' ? chibaku.charge : domainM?.busy ? domainM.charge : 0; },
    atomicWarm() { atomic.warm(); skySigil.warm(); kirin.warm(); shinra.warm(); babylon.warm(); jce.warm(); susanoo.warm(); chibaku.warm(); haki.warm(); gravity.warm(); blue.warm(camera); red.warm(camera); purpleM?.warm?.(camera); },
    atomicCool() { atomic.cool(); skySigil.cool(); kirin.cool(); shinra.cool(); babylon.cool(); jce.cool(); susanoo.cool(); chibaku.cool(); haki.cool(); gravity.cool(); },
    get cast() { return cast; }, set hear(fn) { heard = fn; },
    press: pressCast, release() { down = false; },
    pressRight() { pressSecondary(); }, releaseRight() { rmb = false; },
    /** Spells go this way and not the way the eye looks (a hand held up to a camera: hands.js); nothing gives the eye its say back. */
    aimAt(v) { aimed = v ? (aimed ?? new THREE.Vector3()).copy(v) : null; },
    /** And they leave from here, not from the staff's head (their own hand: hands.js). */
    from(v) { origin = v ? (origin ?? new THREE.Vector3()).copy(v) : null; },
    get busy() { return bolts.length + gusts.length; },
    /** 预热特效增强层的着色器（开场暖机时画一帧小的），免得第一次施法卡一下。 */
    warmSpectacle(p) {
      try {
        const o = { r: 0.3, life: 0.05, alpha: 0.02 };
        spectacle.ring(p, { ...o, conform: false });
        spectacle.ring(p, { ...o, conform: false, contrast: true });
        spectacle.orb(p, { ...o, r: 0.05 });
        spectacle.vaporRing(p, { r0: 0.1, r1: 0.2, life: 0.05, alpha: 0.02 });
        spectacle.machCone(p, V(0, 0, -1), { r: 0.1, len: 0.2, life: 0.05, alpha: 0.02 });
        spectacle.crescent(p, { r0: 0.1, r1: 0.2, life: 0.05, alpha: 0.02 });
        spectacle.pillar(p, { ...o, h: 0.3 });
        spectacle.starburst(p, { size: 0.2, life: 0.05, alpha: 0.02 });
        spectacle.sigilDisc(p, { r: 0.2, life: 0.05, alpha: 0.02, target: true });
        const t = spectacle.trail({ width: 0.01, keep: 0.05 }); t.push(p); t.push(p.clone().setY(p.y + 0.1)); t.done();
        spectacle.bolt(p, p.clone().setY(p.y + 0.3), { width: 0.01, life: 0.05, forks: 0, alpha: 0.02 });
        spectacle.helix(p, { r0: 0.05, r1: 0.1, h0: 0, h1: 0.2, width: 0.02, life: 0.05, alpha: 0.02 });
        spectacle.debris(p, { n: 1, size: 0.01, life: 0.05, sparks: false });
        spectacle.update(1 / 60, camera, 1 / 60);
      } catch (e) { console.error('spectacle warm:', e); }
    },
    /** Whatever is being cast or is in the air comes to nothing (the world is being put back). */
    reset() { winter.clear(); elements.clear(); restoration.clear(); growth.clear(); skyTap=false; tether=false; hole.reset(); solar.cancel(); bloom.cancel(); if (SPELLS[selected].key==='quake') { down=rmb=false; } quake.cancel(); chibaku.cancel(); haki.cancel(); gravity.cancel(); railgun.reset(); bolts.length = 0; gusts.length = 0; pending.length = 0; clearSpectacleHandles(); spectacle.clear(); standWorldOn = false; standClick = false; clearGuardInput(); standWorld.clear(); senbon.cancel(); atomic.cancel(); skySigil.cancel(); kirin.cancel(); shinra.cancel(); babylon.cancel(); jce.cancel(); susanoo.cancel(); blue.cancel(); red.clear(); purpleM?.clear?.(); world.eclipse?.(0, 0, 0); for (const ring of atomicRings) ring.m.visible = false; atomicOn = false; atomicT = 0; atomicDim = 0; sealPower = 0; U.uSeal.value.w = 0; if (world.applyAtmosphere) world.applyAtmosphere(); else U.uSunCol.value.copy(sunCol0); if (channel) { channel = false; blast.cancel(); } if (leash) { leash = false; twister.release(); } moon = false; gather?.clear(); noon = false; zenith?.clear(); cleave?.clear(); gridM?.clear(); giant?.clear(); domainM?.clear(); down = false; hold = 0; domainHoldT = 0; cooldown = 0.4; flash.power = 0; shock.power = 0; },
    /** How bright the last burst still is to the eye, 0 to 1. */
    get glare() { return flash.power * flash.power * Math.max(0, 1 - Math.hypot(flash.x - camera.position.x, flash.z - camera.position.z) / 50); },
    get worldPace() { return standWorldOn && SPELLS[selected]?.key === 'theworld' ? 0 : Math.min(atomic.slow, chibaku.pace, domainM?.pace ?? 1); },
    get standOn() { return standWorldOn && SPELLS[selected]?.key === 'theworld'; },
    get standAttacking() { return standWorldOn && SPELLS[selected]?.key === 'theworld' && standWorld.state.attacking; },
    blast, hole, twister, cleave, giant, gather, zenith,
    update(dt, realDt = dt) {
      if (hunt?.ended) { down=false; hold=0; bolts.length=0; }
      elements.begin(dt, blast);
      const spell = SPELLS[selected], col = cols[selected];
      camera.getWorldDirection(dir);
      if (aimed) dir.copy(aimed);
      staff.tip(camera, tip);
      if (origin) tip.copy(origin);
      const hit = world.aim(camera.position, dir, 70), reach = spell.key === 'frost' ? 17 : 34;
      // (a block of the ruin or the active Titan Boss may stand nearer than the ground or a tree)
      const block = ruin ? ruin.ray(camera.position, dir, hit.dist) : null;
      if (block !== null) { hit.point.copy(camera.position).addScaledVector(dir, block); hit.dist = block; hit.ground = hit.water = hit.none = false; hit.tree = null; }
      const bossHitDist = altar?.ray ? altar.ray(camera.position, dir, hit.dist) : null;
      if (bossHitDist !== null) { hit.point.copy(camera.position).addScaledVector(dir, bossHitDist); hit.dist = bossHitDist; hit.ground = hit.water = hit.none = false; hit.tree = null; hit.boss = true; }
      if (hunt && spell.key==='fire') {
        const distance=hunt.sweep(camera.position,dir,hit.dist,0);
        if (distance!==null) {
          hit.point.copy(camera.position).addScaledVector(dir,distance);
          hit.dist=distance; hit.ground=hit.water=hit.none=false; hit.tree=null;
        }
      }
      if (spell.key !== 'blue') {
        const orb = blue.ray(camera.position, dir, Math.max(hit.dist, 72));
        if (orb && orb.t < hit.dist) {
          hit.point.copy(orb.point);
          hit.dist = orb.t;
          hit.ground = hit.water = hit.none = false;
          hit.tree = null;
          hit.orb = true;
        }
      }
      cooldown = Math.max(0, cooldown - dt);
      if(hunt) hunt.state.cooldown=cooldown/.55;
      restoration.update(dt);
      const previousIce = winter.age;
      winter.update(dt,tip);
      const iceCast = winter.age>=0 && winter.age<1.55;
      const iceStrike = iceCast && winter.age>=.75;
      if (iceStrike && previousIce<.75) kick=1.1;
      if (winter.age < 0.75) {
        winterBossHit = false;
        winterTickAcc = 0;
      } else if (altar && !altar.dead) {
        const bAt = altar.at;
        const bDist = Math.hypot(bAt.x - winter.centre.x, bAt.z - winter.centre.z);
        if (!winterBossHit && winter.radius >= bDist - 4.5) {
          winterBossHit = true;
          areaHit(bAt, 18, 6.2, null, 'frost');
        } else if (winterBossHit) {
          winterTickAcc += dt;
          if (winterTickAcc >= 0.65) {
            winterTickAcc = 0;
            areaHit(bAt, 14, 1.35, null, 'frost');
          }
        }
      }
      let growthRadius = 0;
      let power = 1, circle = 0, seal = 0, sealR = 0, target = null;
      if (down && cooldown <= 0) hold += dt;
      const charge = Math.min(1, Math.max(0, (hold - 0.25) / 1.1));
      if (hit.none) blueAim.copy(camera.position).addScaledVector(dir, 40);
      else blueAim.copy(hit.point);
      if (camera.position.distanceTo(blueAim) > 48) blueAim.copy(camera.position).addScaledVector(dir, 48);
      if (hit.none) redAim.copy(camera.position).addScaledVector(dir, 46);
      else redAim.copy(hit.point);
      if (camera.position.distanceTo(redAim) > 58) redAim.copy(camera.position).addScaledVector(dir, 58);
      // Hollow Purple must not inherit the first wall/tree the crosshair meets.
      // Its own module resolves the terrain end point and leaves every ordinary
      // obstacle in the path to the penetration/destruction pass.
      purpleAim.copy(camera.position).addScaledVector(dir, 82);
      const blueWasFired = blue.fired;
      blue.update(realDt, spell.key === 'blue' && down && cooldown <= 0, camera, blueAim, dir);
      if (blue.fired !== blueWasFired) { cooldown = 0.9; kick = 2.4; }
      const redWasFired = red.fired;
      red.update(realDt, spell.key === 'red' && down && cooldown <= 0, camera, redAim, dir);
      if (red.fired !== redWasFired) { cooldown = 1.85; kick = 2.8; }
      const purpleWasFired = purpleM?.fired;
      purpleM?.update(realDt, spell.key === 'purple' && down && cooldown <= 0, camera, purpleAim, dir);
      if (purpleM && purpleM.fired !== purpleWasFired) { cooldown = 2.5; kick = 3.5; }

      if (spell.key === 'time') {
        // Time: pressed it stops, held it is wound back, pressed again it is let go (time.js)
        time?.hold(down, realDt, walker.feet, tip);
        // (a bolt or a gust that was on its way when time was wound back is unmade)
        if (time?.phase === 'back') { elements.clear(); bolts.length = 0; gusts.length = 0; gather?.clear(); noon = false; zenith?.clear(); }
        hold = 0;
        // (the seal another spell left on the ground would stand there for as long as time did: it goes out)
        if (time && time.phase !== 'idle') { power = 1.6 + 0.5 * time.back; circle = 1; sealPower = Math.max(0, sealPower - realDt * 2.5); }
      } else if (spell.key === 'theworld') {
        // 替身·世界：点击切换时停，右键交给替身攻击；世界恢复后替身淡出。
        if (down && !standClick) {
          standWorldOn = !standWorldOn;
          kick = standWorldOn ? 2.2 : 0.8;
        }
        standClick = down;
        time?.look?.(standWorldOn, walker.feet, tip);
        if (standWorldOn) {
          power = 1.35 + 0.25 * Math.sin(U.uNow.value * 8);
          circle = 1;
          sealPower = 0.9;
          if (rmb) kick = Math.max(kick, 1.7);
        }
        hold = 0;
      } else if (spell.key === 'tornado') {
        if (down && cooldown <= 0 && (leash || !twister.busy)) {
          // where the staff points on the ground: it is called down there, and afterwards led toward there
          flat.set(dir.x, 0, dir.z).normalize();
          // (looking up at it, at the sky, leaves it where it is)
          const p = leash && hit.none ? tmp.copy(twister.base) : hit.none || hit.tree ? tmp.copy(camera.position).addScaledVector(flat, hit.tree ? hit.dist : 40) : tmp.copy(hit.point);
          if (!leash && Math.hypot(p.x - camera.position.x, p.z - camera.position.z) < 16) { p.x = camera.position.x + flat.x * 16; p.z = camera.position.z + flat.z * 16; }
          p.y = Math.max(world.ground(p.x, p.z), world.water);
          if (!leash) { leash = true; twister.begin(p); }
          if (twister.steer(p, dt)) { twister.release(); leash = false; cooldown = 2.5; }
        } else if (leash) { leash = false; twister.release(); cooldown = 2.5; }
        // (its circle is on the ground from the first instant, and is gone once it has struck)
        if (leash) { power = 1.2 + 0.15 * Math.sin(U.uNow.value * 12); circle = 0.25; target = twister.base; seal = twister.mark; U.uSeal.value.z = 8; sealR = U.uSeal.value.z; }
        hold = 0;
      } else if (spell.key === 'cleave' && cleave) {
        // The Cleave: held, the staff draws its line across the view; let go, everything it crossed is cut (cleave.js)
        const was = cleave.phase;
        cleave.hold(down && (cooldown <= 0 || cleave.phase !== 'idle'), camera.position, dir);
        // (right button: pmar's grid variant — a lattice of cuts thrown where the staff points)
        if (rmb && !gridEdge && cooldown <= 0 && gridM) {
          gridEdge = true;
          gridM.fire(camera.position, dir, gridUp.set(0, 1, 0).applyQuaternion(camera.quaternion), {
            red: false,
            owner: 'player',
            passed: (p, s) => {
              if (!s._bossHit && altar?.hitArea?.(p, 6.2, 4.8, s.d, 'cleaveGrid')) s._bossHit = true;
            },
          });
          kick = Math.max(kick, 1.2); cooldown = 0.9;
        }
        if (!rmb) gridEdge = false;
        if (cleave.phase === 'aim') { power = 1.1; circle = 0.25; }
        else if (cleave.phase === 'draw') {
          power = 1.1 + 0.8 * cleave.charge; circle = 0.3 + 0.7 * cleave.charge;
          // (light gathers at the staff's head as it draws, and is drawn out along the way it is swept)
          const n = 30 * realDt;
          for (let q = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); q > 0; q--) fx.spawn({ kind: 3, x: tip.x + rnd(0.04), y: tip.y + rnd(0.04), z: tip.z + rnd(0.04), vx: rnd(0.3), vy: rnd(0.3), vz: rnd(0.3), life: 0.25 + 0.2 * Math.random(), size: [0.06, 0.02], colour: [1, 0.95, 0.8] });
        } else if (cleave.phase === 'strike') { power = 1.6; circle = 1; }
        if (was !== 'strike' && cleave.phase === 'strike') { kick = 1.5; cooldown = 0.9; altar?.hitArea?.(tmp.copy(camera.position).addScaledVector(dir, 18), 22, 3.6, dir, 'cleave'); }
        hold = 0;
      } else if (spell.key === 'colossus' && giant) {
        // The Colossus: held, a giant is written behind them and raises his staff as they do; let go, his comes down (giant.js)
        giant.hold(down && (cooldown <= 0 || giant.busy), walker.feet, walker.yaw);
        if (giant.charge > 0) { power = 1.3 + 1.3 * giant.charge; circle = 0.35 + 0.65 * giant.charge; }
        if (giant.aiming) { target = giant.aim; seal = 0.4 + 0.6 * giant.charge; U.uSeal.value.z = 5.5; sealR = U.uSeal.value.z; }
        if (giant.kick > 1.5) { kick = 1.7; cooldown = 3.2; }
        if (giant.phase === 'strike') { power = 2.6; circle = 1; }
        hold = 0;
      } else if (spell.key === 'zenith' && zenith) {
        // Zenith: held, a sun grows over the staff and they are carried up with it; let go, it is thrown where they look (zenith.js)
        if (down && cooldown <= 0 && (noon || !zenith.busy)) {
          if (!noon) { noon = true; zenith.begin(walker); }
          if (zenith.hold(dt)) { zenith.release(); noon = false; cooldown = 3; }
        } else if (noon) { noon = false; zenith.release(); cooldown = 3; }
        if (noon) {
          const h = zenith.heat; power = 1.4 + 1.5 * h + 0.25 * Math.sin(U.uNow.value * 23); circle = 0.3 + 0.7 * h;
          // (its circle is on the ground where it will go, as wide as what it will burn)
          if (zenith.aiming) { target = zenith.aim; seal = 0.45 + 0.55 * h; U.uSeal.value.z = zenith.reach; sealR = U.uSeal.value.z; }
        }
        if (zenith.kick > 0) kick = Math.max(kick, 1.7 * zenith.kick);
        hold = 0;
      } else if (spell.key === 'gather' && gather) {
        // Gather: held, the meadow goes up to the bead before the sun; let go, what it has made falls (gather.js)
        if (down && cooldown <= 0 && (moon || !gather.busy)) {
          if (!moon) { moon = true; gather.begin(tip, camera.position); }
          if (gather.hold(dt)) { gather.release(); moon = false; cooldown = 5; kick = 1.4; }
        } else if (moon) { moon = false; gather.release(); cooldown = 5; kick = 1.4; }
        if (moon) {
          // (the staff shakes in the hand, harder as the ball grows)
          const h = gather.heat; power = 1.3 + 1.3 * h + 0.3 * h * Math.sin(U.uNow.value * 31); circle = 0.3 + 0.7 * h;
          kick = Math.max(kick, gather.tremble * (0.55 + 0.45 * Math.sin(U.uNow.value * 53) * Math.sin(U.uNow.value * 37)));
          // (its circle on the ground is under the ball only: drawn as wide as the ball reaches, its light bleached the grass for fifty metres)
          target = gather.ground; seal = 0.3 + 0.3 * h; U.uSeal.value.z = 6 + 8 * h; sealR = U.uSeal.value.z;
        }
        hold = 0;
      } else if (spell.key === 'singularity') {
        if (skyTap && cooldown <= 0 && !hole.busy) {
          // over the place aimed at (never nearer than thirty-four metres)
          flat.set(dir.x, 0, dir.z).normalize();
          const p = hit.none ? tmp.copy(camera.position).addScaledVector(flat, 40) : tmp.copy(hit.point);
          if (Math.hypot(p.x - camera.position.x, p.z - camera.position.z) < 34) { p.x = camera.position.x + flat.x * 34; p.z = camera.position.z + flat.z * 34; }
          p.y = Math.max(world.ground(p.x, p.z), world.water);
          tether = true; hole.begin(p, camera.position);
        }
        skyTap=false;
        if (tether && hole.hold(dt)) { hole.release(); tether = false; cooldown = 3; kick = 1.3; }
        if (tether) { power = 1.5 + 0.2 * Math.sin(U.uNow.value * 16); circle = 0.3; target = hole.centre; seal = 0; U.uSeal.value.z = 6 + 2.6 * hole.radius; sealR = U.uSeal.value.z; }
        hold = 0;
      } else if (spell.key === 'explosion') {
        if (down && cooldown <= 0 && !blast.busy) {
          if (!channel) {
            // over the place aimed at (never nearer than sixteen metres: it is not a thing to stand under)
            flat.set(dir.x, 0, dir.z).normalize();
            const p = hit.none ? tmp.copy(camera.position).addScaledVector(flat, 45) : tmp.copy(hit.point);
            if (Math.hypot(p.x - camera.position.x, p.z - camera.position.z) < 16) { p.x = camera.position.x + flat.x * 16; p.z = camera.position.z + flat.z * 16; }
            p.y = Math.max(world.ground(p.x, p.z), world.water);
            channel = true; blast.begin(p);
          }
          elements.gather(blast.centre, blast.charge);
          if (blast.gather(dt)) {
            elements.drop();
            blast.fire(); blastMine = true;
            strikeOrb(blast.centre, 9, 2.2 + 1.8 * blast.charge, dir, 'explosion');
            altar?.hitArea?.(blast.centre, 14, 4.2, dir, 'explosion');
            channel = false; cooldown = 2.5; kick = 1.6;
          }
        } else if (channel) { channel = false; blast.cancel(); }
        if (blast.charge > 0) { power = 2.4 + 0.4 * Math.sin(U.uNow.value * 18); circle = 0.4 + 0.6 * blast.charge; target = blast.centre; seal = blast.charge; U.uSeal.value.z = 4 + 8 * blast.charge; sealR = U.uSeal.value.z; }
        hold = 0;
      } else if (spell.key === 'atomic') {
        // 原子：按下开始六阶段演出；前 0.8 秒松手可以取消，之后由模块自走完蓄力、压缩、法阵、台词与爆发。
        if (!atomic.active && down && cooldown <= 0 && !atomicDone) {
          atomicAt = walker.feet.clone();
          atomic.begin(walker.feet, camera);
          sealPower = 0; U.uSeal.value.w = 0;
          cooldown = 8.5;
          atomicDone = false;
          kick = 2.8;
        }
        if (atomic.active) {
          const a = atomic.update(realDt, camera);
          if (!down && a.phase === 'gather' && a.t < 0.82) {
            atomic.cancel(); cooldown = 0; sealPower = 0; U.uSeal.value.w = 0;
          }
          if (!a.active) { sealPower = 0; U.uSeal.value.w = 0; }
          atomicOn = a.active;
          atomicT = a.t;
          atomicAt = atomic.impactPoint;
          if (a.flash > 0) Object.assign(flash, { x: a.impactPoint.x, y: a.impactPoint.y + 5, z: a.impactPoint.z, power: a.flash, r: a.flashRadius, c: [1.2, 1.7, 3.0] });
          if (a.shockPower > 0) Object.assign(shock, { x: a.impactPoint.x, z: a.impactPoint.z, r: a.shockRadius, power: a.shockPower });
          power = 2.2 + 2.4 * (1 - a.progress);
          circle = 0.22 + 0.7 * Math.sin(Math.PI * Math.min(1, a.t / 4.35));
        }
        if (!down) atomicDone = false;
        hold = 0;
      } else if (spell.key === 'purple' && purpleM) {
        // Hollow Purple: two palms hold opposing blue and red pressure, fold
        // them into one violet core, then send that core along the crosshair.
        const phase = purpleM.phase;
        const charge = purpleM.charge;
        const merge = purpleM.merge;
        if (phase === 'charge') {
          power = 1.15 + 1.65 * charge + 0.16 * Math.sin(U.uNow.value * 19);
          circle = 0.2 + 0.66 * charge;
          kick = Math.max(kick, 1.7 + 1.0 * charge);
          target = purpleM.centre;
          seal = 0;
          U.uSeal.value.z = 4.5 + 9 * charge;
          sealR = U.uSeal.value.z;
          sealPower = 0;
        } else if (phase === 'flight') {
          target = null;
          seal = 0;
          power = 1.9 + 0.35 * merge;
          circle = 0.82;
          kick = Math.max(kick, 3.1);
          sealPower = Math.max(0, sealPower - dt * 7);
        } else if (phase === 'impact') {
          target = purpleM.centre;
          seal = 0;
          U.uSeal.value.z = 16 + 10 * charge;
          sealR = U.uSeal.value.z;
          power = 2.8;
          circle = 1;
          kick = Math.max(kick, 4.2);
          sealPower = 0;
        } else {
          target = null;
          seal = 0;
          power = Math.max(0.4, purpleM.power);
          circle = 0.12;
          kick = Math.max(kick, 0.8);
          sealPower = Math.max(0, sealPower - dt * 5);
        }
        const pl = purpleM.light;
        if (pl.power > 0.002) Object.assign(flash, {
          x: pl.x, y: pl.y, z: pl.z,
          power: pl.power,
          r: pl.radius,
          c: pl.colour,
        });
        const ps = purpleM.shock;
        if (ps.power > 0.002) Object.assign(shock, ps);
        hold = 0;
      } else if (spell.key === 'blue') {
        // 苍：双掌之间压出引力核心。按住只蓄力和预瞄，松手才把它沿准星打出去；
        // 命中后由 blue.js 维持一段吸附核心，再自然衰减。
        const phase = blue.phase, charge = blue.charge;
        const pulsing = 0.88 + 0.12 * Math.sin(U.uNow.value * 17);
        kick = Math.max(kick, phase === 'charge' ? 1.4 + charge : phase === 'flight' ? 2.1 : phase === 'impact' ? 2.5 : 0.9);
        if (phase === 'charge') {
          target = blueAim;
          seal = 0.16 + 0.38 * charge;
          U.uSeal.value.z = 4 + 8 * charge;
          sealR = U.uSeal.value.z;
          power = (1.15 + 1.15 * charge) * pulsing;
          circle = 0.18 + 0.62 * charge;
          sealPower = 0.2 + 0.52 * charge;
        } else if (phase === 'flight' || phase === 'impact') {
          target = null;
          seal = 0;
          power = (phase === 'impact' ? 2.2 : 1.55) * pulsing;
          circle = phase === 'impact' ? 1 : 0.82;
          sealPower = Math.max(0, sealPower - dt * 4);
        } else {
          sealPower = Math.max(0, sealPower - dt * 5);
        }
        const bl = blue.light;
        if (bl.power > 0.002) Object.assign(flash, {
          x: bl.x, y: bl.y, z: bl.z,
          power: bl.power,
          r: bl.radius,
          c: bl.colour,
        });
        hold = 0;
      } else if (spell.key === 'red') {
        // 赫：食指压缩排斥力，松手才沿准星发射；命中后由 red.js 向外炸开并推动土石。
        const phase = red.phase, rc = red.charge;
        if (phase === 'charge') {
          power = 1.2 + 1.45 * rc;
          circle = 0.22 + 0.7 * rc;
          kick = Math.max(kick, 1.55 + 0.8 * rc);
          sealPower = Math.max(0, sealPower - dt * 5);
        } else if (phase === 'flight') {
          power = 1.8;
          circle = 0.9;
          kick = Math.max(kick, 2.55);
          sealPower = Math.max(0, sealPower - dt * 7);
        } else if (phase === 'impact') {
          power = 2.4;
          circle = 1;
          kick = Math.max(kick, 3.4);
          sealPower = Math.max(0, sealPower - dt * 8);
        } else {
          kick = Math.max(kick, 0.9);
          sealPower = Math.max(0, sealPower - dt * 5);
        }
        const rl = red.light;
        if (rl.power > 0.002) Object.assign(flash, {
          x: rl.x, y: rl.y, z: rl.z,
          power: rl.power,
          r: rl.radius,
          c: rl.colour,
        });
        const rs = red.shock;
        if (rs.power > 0.002) Object.assign(shock, rs);
        hold = 0;
      } else if (spell.key === 'domain' && domainM) {
        // 领域展开双形态爽快直出：左键「伏魔御厨子」（宿傩 3D 骸骨神龛 + 斩击风暴），右键「无量空处」（五条悟 漆黑星渊 + 全场冻结）
        // 按住约 1 秒自动展开，或按满 0.35 秒松手即刻展开；展开后自由行走/无限跳/冲刺！
        const wantVoid = rmb && !down;
        const domainDown = (down || rmb) && cooldown <= 0;
        const mode = domainM.phase === 'choose' ? (domainM.kind ?? (wantVoid ? 'void' : 'shrine')) : (wantVoid ? 'void' : 'shrine');
        domainM.hold(domainDown, walker.feet, realDt, mode);
        if (domainM.phase === 'idle') {
          domainHoldT = domainDown ? realDt : 0;
          kick = 1.2; sealPower = 0.25;
        } else if (domainM.phase === 'choose') {
          domainHoldT = Math.min(1, domainHoldT + realDt);
          const h = domainM.charge;
          target = domainM.centre;
          seal = 0.45 + 0.55 * h;
          U.uSeal.value.z = 5 + 16 * h; sealR = U.uSeal.value.z;
          power = 1.35 + 0.75 * h; circle = 0.45 + 0.55 * h;
          kick = 1.6 + 0.4 * Math.sin(U.uNow.value * 9) + 0.5 * h; sealPower = 0.45 + 0.55 * h;
        } else if (domainM.phase === 'rise' || domainM.phase === 'live' || domainM.phase === 'fall') {
          target = domainM.centre;
          seal = domainM.phase === 'fall' ? 0.55 : 1;
          U.uSeal.value.z = domainM.radius; sealR = U.uSeal.value.z;
          power = 2.4; circle = 1; kick = 2.2; sealPower = 1;
        }
        hold = 0;
      } else if (spell.key === 'susanoo') {
        // 须佐能乎：首次左键从护体肋骨觉醒至完全体，保留移动、飞行与冲刺。
        // 觉醒后左键挥砍紫炎巨刃三段剑气波，右键按住蓄力松手射出「因陀罗之矢」轰爆 38m！
        const casting = down || susanooTap;
        susanooTap = false;
        if (!down) susanooEdge = false;
        // Converge from the displaced bow/giant to the point under the camera reticle.
        const pastCaster = tmp.copy(walker.feet).setY(walker.feet.y+13).sub(camera.position).dot(dir)+6;
        const aim = tmp.copy(camera.position).addScaledVector(dir, hit.none || hit.dist < pastCaster ? 105 : hit.dist);
        if (!susanoo.awakened) {
          if (casting && !susanooEdge && cooldown <= 0) {
            susanooEdge = down;
            susanoo.awaken(walker.feet, walker.yaw, camera);
            kick = 2.6;
          }
        } else {
          if (rmb && susanoo.phase !== 'indraCharge') {
            susanoo.beginIndra(walker.feet);
          } else if (!rmb && susanoo.phase === 'indraCharge') {
            if (susanoo.releaseIndra(aim)) kick = 3.4;
          } else if (casting && !susanooEdge && susanoo.phase !== 'indraCharge') {
            if (susanoo.slash(aim)) kick = 2.2;
          }
        }
        if (susanoo.active) {
          const sState = susanoo.update(realDt, walker, camera, aim);
          power = 1.5 + 1.4 * susanoo.charge;
          circle = sState.awakened ? 0.85 : 0.35;
          const sl = susanoo.light;
          if (sl.power > 0.002) {
            Object.assign(flash, { x: sl.x, y: sl.y, z: sl.z, power: sl.power, r: sl.radius, c: sl.colour });
          }
        }
        hold = 0;
      } else if (spell.key === 'babylon') {
        // 王之财宝：左键按住展开 22 道金色空间传送门群，完全跟随屏幕中心原点准星的 3D 方向倾泻圣剑暴雨；
        // 右键按住蓄力乖离剑·Ea，松手轰出暗红空间撕裂炮。
        const ruinHit = ruin?.ray?.(camera.position, dir, 120);
        let aimDist = hit.none ? 72 : hit.dist;
        if (ruinHit && ruinHit.dist > 1.5 && ruinHit.dist < aimDist) aimDist = ruinHit.dist;
        const babBoss = altar?.ray ? altar.ray(camera.position, dir, aimDist) : null;
        if (babBoss !== null && babBoss > 1.5 && babBoss < aimDist) aimDist = babBoss;
        const bp = tmp.copy(camera.position).addScaledVector(dir, Math.max(8, aimDist));

        if (rmb && !down && cooldown <= 0) {
          if (babylon.phase === 'idle' || babylon.phase === 'closing') babylon.beginEa(walker.feet);
        } else if (!rmb && babylon.phase === 'eaCharge') {
          if (babylon.releaseEa(walker.feet, camera)) { cooldown = 4.6; kick = 3.6; }
        } else if (down && cooldown <= 0 && babylon.phase !== 'eaCharge' && babylon.phase !== 'eaFire') {
          if (babylon.phase !== 'barrage') babylon.beginBarrage(walker.feet, camera);
        } else if (!down && babylon.phase === 'barrage') {
          babylon.releaseBarrage(bp, dir);
          cooldown = 0.8;
          kick = 2.2;
        }
        if (babylon.active) {
          const bState = babylon.update(realDt, walker.feet, camera, bp, dir);
          power = 1.45 + 1.45 * bState.charge;
          circle = bState.phase === 'barrage' || bState.phase === 'eaCharge' ? 0.3 + 0.7 * bState.charge : 0.9;
          const bl = babylon.light;
          if (bl.power > 0.002) {
            Object.assign(flash, { x: bl.x, y: bl.y, z: bl.z, power: bl.power, r: bl.radius, c: bl.colour });
          }
        }
        hold = 0;
      } else if (spell.key === 'jce') {
        // 次元斩·绝：短按在准星处瞬发次元斩；长按居合蓄势后展开满屏 46 道银蓝空间斩网，收刀「咔哒」后延迟集体崩解。
        flat.set(dir.x, 0, dir.z);
        if (flat.lengthSq() < 1e-4) flat.set(0, 0, -1);
        else flat.normalize();
        const jp = hit.none ? tmp.copy(camera.position).addScaledVector(dir, 24) : tmp.copy(hit.point);
        const jDist = Math.hypot(jp.x - camera.position.x, jp.z - camera.position.z);
        if (jDist < 12) { jp.x = camera.position.x + flat.x * 12; jp.z = camera.position.z + flat.z * 12; }
        else if (jDist > 52) { jp.x = camera.position.x + flat.x * 52; jp.z = camera.position.z + flat.z * 52; }
        jp.y = Math.max(jp.y, world.ground(jp.x, jp.z), world.water);

        if (down && cooldown <= 0) {
          if (!jce.active) jce.begin(jp, walker.feet, camera);
          else if (jce.phase === 'gather') jce.aim(jp);
        } else if (jce.active && jce.phase === 'gather') {
          const mode = jce.release(walker.feet, camera);
          cooldown = mode === 'full' ? 5.6 : 1.1;
          kick = mode === 'full' ? 3.4 : 2.1;
        }
        if (jce.active) {
          const jState = jce.update(realDt, walker.feet, camera);
          if (down && jce.canAutoRelease) {
            jce.release(walker.feet, camera);
            cooldown = 5.6;
            kick = 3.4;
          }
          power = 1.45 + 1.45 * jState.charge;
          circle = jState.phase === 'gather' ? 0.3 + 0.7 * jState.charge : 1.0;
          if (jState.phase === 'shatter') {
            Object.assign(shock, { x: jState.target.x, z: jState.target.z, r: 36, power: Math.max(shock.power, 1.4) });
          }
          const jl = jce.light;
          if (jl.power > 0.002) {
            Object.assign(flash, { x: jl.x, y: jl.y, z: jl.z, power: jl.power, r: jl.radius, c: jl.colour });
          }
        }
        hold = 0;
      } else if (spell.key === 'solar') {
        if (solar.update(realDt,down,cooldown<=0,walker.feet,dir)) {
          cooldown=4;
          kick=1.1;
        }
        circle=solar.phase==='aim'?solar.charge:0;
        hold=0;
      } else if (spell.key === 'bloom') {
        if (bloom.update(realDt,down,cooldown<=0,walker.feet,dir)) {
          cooldown=1.8;
          kick=1.4;
        }
        circle=bloom.phase==='aim'?bloom.charge:0;
        hold=0;
      } else if (spell.key === 'quake') {
        if (quake.update(realDt,down,rmb,cooldown<=0,walker.feet,dir)) {
          cooldown=1.65+quake.charge*.65;
          kick=2;
        }
        circle=quake.charge;
        hold=0;
      } else if (spell.key === 'chibaku') {
        const handPos = handAt ? handAt('right', kirinHand, 'palm') : tip;
        const cd = chibaku.update(realDt, down, rmb, cooldown <= 0, walker.feet, camera, dir, hit, handPos);
        if (cd > 0) {
          cooldown = cd;
          kick = 3.6;
        }
        if (chibaku.active) {
          power = 1.45 + 1.55 * chibaku.charge;
          circle = chibaku.phase === 'gather' ? 0.3 + 0.7 * chibaku.charge : 1.0;
          const cl = chibaku.light;
          if (cl.power > 0.002) {
            Object.assign(flash, { x: cl.x, y: cl.y, z: cl.z, power: cl.power, r: cl.radius, c: cl.colour });
          }
        }
        hold = 0;
      } else if (spell.key === 'haki') {
        // 霸王色霸气 V3：
        // - 左键按一下：开启持续有节奏霸王漫步（慢走 + 每 1.1s 威压脉冲击碎木石）；
        // - 左键再按一下：结束漫步并触发 58m「终结解放 · 黑红裂天」；
        // - 右键点按或蓄力：「霸缠 · 隔空轰击」（66m 定向黑红冲击波）。
        const handPos = handAt ? handAt('right', kirinHand, 'palm') : tip;
        const leftTrig = hakiTap || (down && !hakiEdge);
        hakiTap = false;
        hakiEdge = down;
        if (rmb && !down && cooldown <= 0) {
          if (!haki.active || haki.phase === 'walk') haki.beginClash(walker.feet, camera, dir);
        } else if (!rmb && haki.active && haki.phase === 'clashCharge') {
          if (haki.releaseClash(walker.feet, camera, dir, handPos)) {
            cooldown = 2.4;
            kick = 2.9;
          }
        } else if (leftTrig && haki.phase === 'walk') {
          const mode = haki.toggle(walker.feet, camera);
          if (mode === 'finale') {
            cooldown = 5.4;
            kick = 3.6;
          }
        } else if (leftTrig && cooldown <= 0 && !haki.active) {
          const mode = haki.toggle(walker.feet, camera);
          if (mode === 'walk') {
            kick = 2.0;
          }
        }
        if (haki.active) {
          const hkState = haki.update(realDt, walker.feet, camera, dir, handPos);
          if (rmb && haki.canAutoClash) {
            haki.releaseClash(walker.feet, camera, dir, handPos);
            cooldown = 2.4;
            kick = 2.9;
          }
          power = 1.5 + 1.5 * hkState.charge;
          circle = hkState.phase === 'walk' || hkState.phase === 'clashCharge' ? 0.25 + 0.75 * hkState.charge : 1.0;
          if (hkState.phase === 'walk' && hkState.beatPulse > 0.35) {
            Object.assign(shock, { x: hkState.origin.x, z: hkState.origin.z, r: 28, power: Math.max(shock.power, 0.95 * hkState.beatPulse) });
          } else if (hkState.phase === 'finale') {
            Object.assign(shock, { x: hkState.origin.x, z: hkState.origin.z, r: 58 * hkState.scale, power: Math.max(shock.power, 1.55) });
          }
          const hl = haki.light;
          if (hl.power > 0.002) {
            Object.assign(flash, { x: hl.x, y: hl.y, z: hl.z, power: hl.power, r: hl.radius, c: hl.colour });
          }
        }
        hold = 0;
      } else if (spell.key === 'gravity') {
        // 重力魔法（黑色五叶草 · 但丁）：
        // - 左键按住「魔王的御前」：准星处持续展开 42m 紫黑重力压界，建筑垂直压塌钉地；松手（或蓄满）降下「魔王镇压」终结一压；
        // - 右键按住/松手「重力奇点」：掌心凝聚空间黑球沿准星缓慢碾穿并吞噬沿途建筑，终点剧烈空间塌缩。
        const handPos = handAt ? handAt('right', kirinHand, 'palm') : tip;
        flat.set(dir.x, 0, dir.z); if (flat.lengthSq() < 1e-4) flat.set(0, 0, -1); else flat.normalize();
        const gp = hit.none ? tmp.copy(camera.position).addScaledVector(dir, 26) : tmp.copy(hit.point);
        const gd = Math.hypot(gp.x - camera.position.x, gp.z - camera.position.z);
        if (gd < 8) { gp.x = camera.position.x + flat.x * 8; gp.z = camera.position.z + flat.z * 8; }
        else if (gd > 54) { gp.x = camera.position.x + flat.x * 54; gp.z = camera.position.z + flat.z * 54; }
        gp.y = Math.max(gp.y, world.ground(gp.x, gp.z), world.water);

        if (rmb && !down && cooldown <= 0) {
          if (!gravity.active) gravity.beginOrb(walker.feet, camera, dir);
        } else if (!rmb && gravity.active && gravity.phase === 'orbCharge') {
          const orbMode = gravity.releaseOrb(walker.feet, camera, dir, handPos);
          if (orbMode) {
            cooldown = orbMode === 'fast' ? 1.55 : 2.6;
            kick = orbMode === 'fast' ? 2.2 : 2.8;
          }
        } else if (down && cooldown <= 0 && !gravity.active) {
          gravity.beginPress(gp, walker.feet, camera);
          kick = 1.8;
        } else if (!down && gravity.active && gravity.phase === 'press') {
          const pressMode = gravity.releasePress();
          if (pressMode) {
            cooldown = pressMode === 'tap' ? 0.95 : 2.4;
            kick = pressMode === 'tap' ? 2.6 : 3.6;
          }
        }
        if (gravity.active) {
          const gState = gravity.update(realDt, walker.feet, camera, dir, handPos, gp);
          if (down && gravity.canAutoSlam) {
            gravity.releasePress();
            cooldown = 2.4;
            kick = 3.6;
          } else if (rmb && gravity.canAutoOrb) {
            gravity.releaseOrb(walker.feet, camera, dir, handPos);
            cooldown = 2.6;
            kick = 2.8;
          }
          power = 1.5 + 1.4 * gState.charge;
          circle = gState.phase === 'press' || gState.phase === 'orbCharge' ? 0.25 + 0.75 * gState.charge : 1.0;
          if (gState.phase === 'slam') {
            Object.assign(shock, { x: gState.origin.x, z: gState.origin.z, r: gState.radius, power: Math.max(shock.power, 1.4) });
          }
          const gl = gravity.light;
          if (gl.power > 0.002) {
            Object.assign(flash, { x: gl.x, y: gl.y, z: gl.z, power: gl.power, r: gl.radius, c: gl.colour });
          }
        }
        hold = 0;
      } else if (spell.key === 'railgun') {
        // 超电磁炮（Railgun）：
        // - 左键短按瞬射 / 长按硬币弹起三重电磁环蓄力 → 135m 金橙贯穿炮 + 7 道马赫音爆环 + 穿墙隧道拆楼；
        // - 右键瞬发蓝白高速「电磁穿甲枪」（85m，0.55s 冷却）。
        const handPos = handAt ? handAt('right', kirinHand, 'indexTip') : tip;
        if (rmb && !down && cooldown <= 0 && railgun.phase !== 'charge') {
          railgun.fireLance(handPos, dir, walker.feet);
          cooldown = 0.55;
          kick = 1.9;
        } else if (down && cooldown <= 0 && !railgun.active) {
          railgun.beginCharge(handPos, dir);
          kick = 0.8;
        } else if (!down && railgun.phase === 'charge') {
          const mode = railgun.releaseShot(handPos, dir);
          if (mode) {
            cooldown = mode === 'full' ? 1.85 : 0.90;
            kick = mode === 'full' ? 3.5 : 2.3;
          }
        }
        if (railgun.active) {
          const rState = railgun.update(realDt, handPos, dir, camera, walker.feet);
          if (down && railgun.canAutoFire) {
            railgun.releaseShot(handPos, dir);
            cooldown = 1.85;
            kick = 3.5;
          }
          power = 1.4 + 1.6 * rState.charge;
          circle = rState.phase === 'charge' ? 0.25 + 0.75 * rState.charge : 1.0;
          const rl = railgun.light;
          if (rl.power > 0.002) {
            Object.assign(flash, { x: rl.x, y: rl.y, z: rl.z, power: rl.power, r: rl.radius, c: rl.colour });
          }
        }
        hold = 0;
      } else if (spell.key === 'senbon') {
        // 卍解·千本樱景严：按住落刀卍解（巨刃升起→碎为樱花刀刃环绕），松手花瓣洪流冲向准星并卷成漩涡。
        flat.set(dir.x, 0, dir.z); if (flat.lengthSq() < 1e-4) flat.set(0, 0, -1); else flat.normalize();
        const sp = hit.none ? tmp.copy(camera.position).addScaledVector(dir, 40) : tmp.copy(hit.point);
        const sd = Math.hypot(sp.x - camera.position.x, sp.z - camera.position.z);
        if (sd < 12) { sp.x = camera.position.x + flat.x * 12; sp.z = camera.position.z + flat.z * 12; }
        else if (sd > 85) { sp.x = camera.position.x + flat.x * 85; sp.z = camera.position.z + flat.z * 85; }
        sp.y = Math.max(sp.y, world.ground(sp.x, sp.z), world.water);
        if (down && cooldown <= 0 && !senbon.active) senbon.begin(walker.feet, camera);
        if (senbon.active) {
          senbon.aim(sp);
          const previous = senbon.phase;
          if (!down && (previous === 'rise' || senbon.canFire)) senbon.release(sp);
          const sb = senbon.update(realDt, camera);
          if (previous !== 'flood' && sb.phase === 'flood') { cooldown = 3.2; kick = 2.6; }
          power = 1.3 + 1.2 * sb.charge; circle = sb.phase === 'rise' ? 0.3 + 0.7 * sb.charge : 1.0;
          const sl = senbon.light;
          if (sl.power > 0.002) Object.assign(flash, { x: sl.x, y: sl.y, z: sl.z, power: sl.power, r: sl.radius, c: sl.colour });
        }
        hold = 0;
      } else if (spell.key === 'shinra') {
        // 神罗天征：短按瞬发 24m 斥力波，长按 >= 0.55s 浮空升天释放「超·神罗天征」夷平周围建筑与大地。
        if (down && cooldown <= 0) {
          if (!shinra.active) shinra.begin(walker.feet, camera);
        } else if (shinra.active && shinra.phase === 'gather') {
          const mode = shinra.release(camera);
          cooldown = mode === 'super' ? 6.2 : 1.75;
          kick = mode === 'super' ? 3.5 : 2.4;
        }
        if (shinra.active) {
          const shState = shinra.update(realDt, camera);
          if (down && shinra.canAutoRelease) {
            shinra.release(camera);
            cooldown = 6.2;
            kick = 3.5;
          }
          power = 1.4 + 1.5 * shState.charge;
          circle = shState.phase === 'gather' ? 0.28 + 0.72 * shState.charge : 1.0;
          if (shState.phase === 'push' || shState.phase === 'pulse') {
            const rad = shState.phase === 'push' ? 54 * shState.scale : 24;
            Object.assign(shock, { x: shState.origin.x, z: shState.origin.z, r: rad, power: Math.max(shock.power, 1.45 * Math.exp(-shState.phaseT * 1.4)) });
          }
          const sl = shinra.light;
          if (sl.power > 0.002) {
            Object.assign(flash, { x: sl.x, y: sl.y, z: sl.z, power: sl.power, r: sl.radius, c: sl.colour });
          }
        }
        hold = 0;
      } else if (spell.key === 'kirin') {
        // 雷遁·麒麟：长按在准星落点上方汇聚积雨雷云与雷兽麒麟，松手（或蓄满）后雷龙俯冲轰碎大片地形与建筑。
        flat.set(dir.x, 0, dir.z);
        if (flat.lengthSq() < 1e-4) flat.set(0, 0, -1);
        else flat.normalize();
        const kp = hit.none ? tmp.copy(camera.position).addScaledVector(flat, 36) : tmp.copy(hit.point);
        const kDist = Math.hypot(kp.x - camera.position.x, kp.z - camera.position.z);
        const kMin = hit.boss ? 8 : 18;
        if (kDist < kMin) { kp.x = camera.position.x + flat.x * kMin; kp.z = camera.position.z + flat.z * kMin; }
        else if (kDist > 76) { kp.x = camera.position.x + flat.x * 76; kp.z = camera.position.z + flat.z * 76; }
        kp.y = Math.max(world.ground(kp.x, kp.z), world.water);

        if (down && cooldown <= 0) {
          if (!kirin.active) kirin.begin(kp, camera);
          else if (kirin.phase === 'gather' && !hit.none) kirin.aim(kp);
        } else if (kirin.active && kirin.phase === 'gather') {
          if (kirin.canRelease) {
            kirin.release(camera);
            cooldown = 5.4;
            kick = 3.2;
          } else {
            kirin.cancel();
          }
        }
        if (kirin.active) {
          const handPos = handAt ? handAt('right', kirinHand, 'palm') : tip;
          const kState = kirin.update(realDt, camera, handPos);
          if (down && kirin.canAutoRelease) {
            kirin.release(camera);
            cooldown = 5.4;
            kick = 3.2;
          }
          power = 1.45 + 1.4 * kState.charge;
          circle = kState.phase === 'gather' ? 0.25 + 0.72 * kState.charge : 1.0;
          if (kState.phase === 'impact') {
            Object.assign(shock, { x: kState.target.x, z: kState.target.z, r: 44 * kState.scale, power: Math.max(shock.power, 1.35 * Math.exp(-kState.phaseT * 1.4)) });
          }
          const kl = kirin.light;
          if (kl.power > 0.002) {
            Object.assign(flash, { x: kl.x, y: kl.y, z: kl.z, power: kl.power, r: kl.radius, c: kl.colour });
          }
        }
        hold = 0;
      } else if (spell.key === 'sigil') {
        // 天空审判：按住画出多层天空法阵，至少四层成形后松手开阵；之后由模块自行完成
        // 聚合、坠落、地面爆炸与余波。落点在按下时锁定，镜头和角色移动不会带走法阵。
        if (down && cooldown <= 0) {
          if (!skySigil.active) {
            flat.set(dir.x, 0, dir.z).normalize();
            const sp = hit.none ? tmp.copy(camera.position).addScaledVector(flat, 30) : tmp.copy(hit.point);
            sp.y = Math.max(world.ground(sp.x, sp.z), world.water);
            skySigil.begin(sp, camera, walker.feet);
          }
          power = 1.4 + 0.8 * skySigil.charge;
          circle = 0.3 + 0.62 * skySigil.charge;
          target = null;
          seal = 0;
        } else if (skySigil.active) {
          if (down) {
            power = 1.4 + 0.8 * skySigil.charge;
            circle = 0.3 + 0.62 * skySigil.charge;
            target = null;
            seal = 0;
          } else if (!skySigil.armed && !skySigil.releaseQueued) {
            if (skySigil.canRelease) {
              skySigil.release();
              cooldown = 6.2;
              kick = 2.8;
            } else {
              skySigil.cancel();
              heard?.('sigilFizzle', {});
              seal = 0;
            }
          }
        } else if (!down) {
          seal = 0;
        }
        if (skySigil.active) {
          const s = skySigil.update(realDt, camera, walker.feet);
          if (down && skySigil.canAutoRelease) {
            skySigil.release();
            cooldown = 6.2;
            kick = 2.8;
          }
          power = Math.max(power, 1.4 + 0.8 * s.charge);
          circle = Math.max(circle, 0.3 + 0.62 * s.charge);
          if (s.struck && !sigilBossHit) {
            sigilBossHit = true;
            Object.assign(flash, { x: s.target.x, y: s.target.y + 3, z: s.target.z, power: skySigil.white, r: 48, c: [0.8, 1.25, 2.8] });
            strikeOrb(s.target, 16, 3.8, dir, 'sigil');
            areaHit(s.target, 30, 8.2, dir, 'sigil');
          } else if (!s.struck) {
            sigilBossHit = false;
          }
        }
        hold = 0;
      } else if (!spell.pour) {
        // gathered while the button is held, and thrown when it is let go
        if (down && cooldown <= 0) {
          power = 1.3 + 1.7 * charge; circle = 0.35 + 0.65 * charge;
          if (spell.key === 'fire' || spell.key === 'wind') elements.charge(tip, dir, charge, spell.key === 'fire', isThird?.());
          if (spell.key === 'fire') {
            const n = (24 + 50 * charge) * dt;
            for (let q = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); q > 0; q--) fx.spawn({ kind: 0, x: tip.x + rnd(0.05), y: tip.y - 0.03, z: tip.z + rnd(0.05), vx: rnd(0.12), vy: 0.2 + 0.3 * Math.random(), vz: rnd(0.12), life: 0.2 + 0.18 * Math.random(), size: [0.022 + 0.04 * charge, 0.04 + 0.055 * charge], colour: [1, 1, 1], alpha: 0.9 });
            // 蓄力时法杖前端凝聚微型恒星火核 + 精致旋转烈焰魔导环（第一人称紧凑不遮屏）
            if (charge > 0.04) {
              const thirdNow = isThird?.();
              const sigPos = tmp.copy(tip).addScaledVector(dir, thirdNow ? 0.16 : 0.12);
              if (!chargeOrb || chargeOrb.dead) chargeOrb = spectacle.orb(tip, { persistent: true, r: 0.05, disp: 0.45, speed: 2.8, gain: 1.25 });
              chargeOrb.set(tip, (thirdNow ? 0.13 : 0.055) * (0.45 + 1.25 * charge), 0.72 + 0.38 * charge, 0.65 + 0.35 * charge);
              if (!chargeSigil || chargeSigil.dead) chargeSigil = spectacle.sigilDisc(sigPos, { persistent: true, r: 0.2, spin: 2.4, colour: [2.8, 0.85, 0.16], hot: [3.6, 2.9, 1.7] });
              chargeSigil.set(sigPos, (thirdNow ? 0.42 : 0.135) * (0.45 + 0.85 * charge), 0.45 + 0.5 * charge, dir);
              if (charge > 0.94 && !fireFullPopped) {
                fireFullPopped = true;
                spectacle.starburst(sigPos.clone(), { size: thirdNow ? 2.1 : 0.85, life: 0.22, colour: [3.2, 1.6, 0.35] });
              }
            }
            if (hit.ground && !hit.water) { seal = 0.5 + 0.5 * charge; target = hit.point; U.uSeal.value.z = 1.5 + 3.4 * charge; sealR = U.uSeal.value.z; }
          } else if (spell.key === 'meteor') {
            // 地面末日锁定阵 + 高空撕裂烈焰天幕，指哪砸哪一目了然
            flat.set(dir.x, 0, dir.z); if (flat.lengthSq() < 1e-4) flat.set(0, 0, -1); else flat.normalize();
            const mp = hit.none ? meteorAimPt.copy(camera.position).addScaledVector(flat, 36) : meteorAimPt.copy(hit.point);
            mp.y = floorAt(mp.x, mp.z);
            if (hit.ground && !hit.water) { seal = 0.45 + 0.55 * charge; target = hit.point; U.uSeal.value.z = 2.6 + 5.0 * charge; sealR = U.uSeal.value.z; }
            if (!meteorGroundSigil || meteorGroundSigil.dead) meteorGroundSigil = spectacle.sigilDisc(mp, { persistent: true, r: 4, spin: 1.4, target: true, colour: [2.9, 0.55, 0.12], hot: [3.6, 2.7, 1.4] });
            meteorGroundSigil.set(V(mp.x, mp.y + 0.25, mp.z), 3.6 + 6.8 * charge, 0.55 + 0.45 * charge);
            const sideX = -flat.z, sideZ = flat.x;
            meteorEntryPt.set(mp.x + flat.x * (12 + 7 * charge) + sideX * 7.5, mp.y + 28 + 10 * charge, mp.z + flat.z * (12 + 7 * charge) + sideZ * 7.5);
            if (!meteorSkySigil || meteorSkySigil.dead) meteorSkySigil = spectacle.sigilDisc(meteorEntryPt, { persistent: true, r: 8, spin: -1.8, target: true, colour: [2.8, 0.72, 0.14], hot: [3.5, 2.8, 1.6] });
            meteorSkySigil.set(meteorEntryPt, 6.5 + 8.5 * charge, 0.45 + 0.55 * charge, V().subVectors(mp, meteorEntryPt).normalize());
            if (!meteorSkyOrb || meteorSkyOrb.dead) meteorSkyOrb = spectacle.orb(meteorEntryPt, { persistent: true, r: 1.5, disp: 0.52, speed: 2.2, gain: 1.35 });
            meteorSkyOrb.set(meteorEntryPt, 1.2 + 2.4 * charge, 0.8 + 0.35 * charge, 0.5 + 0.5 * charge);
            const n = (18 + 34 * charge) * dt;
            for (let q = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); q > 0; q--) {
              const a = Math.random() * 6.283, rr = 0.25 + 1.3 * Math.random();
              fx.spawn({ kind: 0, x: tip.x + Math.cos(a) * rr, y: tip.y + 0.9 + rnd(0.7), z: tip.z + Math.sin(a) * rr, vx: Math.cos(a) * 0.5, vy: 0.8 + 1.0 * Math.random(), vz: Math.sin(a) * 0.5, life: 0.35 + 0.35 * Math.random(), size: [0.05, 0.11], colour: [1, 0.62, 0.2], alpha: 0.9 });
              if (Math.random() < 0.45) fx.spawn({ kind: 1, x: mp.x + rnd(4 + 5 * charge), y: mp.y + 0.3, z: mp.z + rnd(4 + 5 * charge), vx: rnd(1.5), vy: 3.5 + 5 * Math.random(), vz: rnd(1.5), life: 0.6 + 0.5 * Math.random(), size: [0.07, 0.02], colour: [1, 0.55, 0.14], drag: 0.5 });
            }
          } else {
            if (charge > 0.06) {
              const thirdNow = isThird?.();
              const sigPos = tmp.copy(tip).addScaledVector(dir, thirdNow ? 0.18 : 0.12);
              if (!chargeSigil || chargeSigil.dead) chargeSigil = spectacle.sigilDisc(sigPos, { persistent: true, r: 0.2, spin: 3.6, colour: [0.35, 1.65, 1.38], hot: [2.6, 3.3, 3.0] });
              chargeSigil.set(sigPos, (thirdNow ? 0.48 : 0.15) * (0.45 + 0.85 * charge), 0.45 + 0.5 * charge, dir);
            }
            const n = 40 * dt * (0.4 + charge);
            for (let q = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); q > 0; q--) { const a = Math.random() * 6.283, r = 0.05 + 0.05 * Math.random(); fx.spawn({ kind: 5, x: tip.x + Math.cos(a) * r, y: tip.y + rnd(0.05), z: tip.z + Math.sin(a) * r, vx: -Math.sin(a) * 0.5, vy: rnd(0.1), vz: Math.cos(a) * 0.5, life: 0.3, size: [0.004, 0.004], colour: [0.9, 1, 0.95], alpha: 0.5 }); }
          }
        } else if (hold > 0) {
          chargeOrb?.end(); chargeOrb = null; chargeSigil?.end(); chargeSigil = null;
          meteorGroundSigil?.end(); meteorGroundSigil = null; meteorSkySigil?.end(); meteorSkySigil = null; meteorSkyOrb?.end(); meteorSkyOrb = null;
          fireFullPopped = false;
          if (spell.key === 'fire') throwFire(charge, hit); else if (spell.key === 'meteor') throwMeteor(charge, hit); else throwWind(charge);
          hold = 0;
        } else {
          if (chargeOrb) { chargeOrb.end(); chargeOrb = null; }
          if (chargeSigil) { chargeSigil.end(); chargeSigil = null; }
          if (meteorGroundSigil) { meteorGroundSigil.end(); meteorGroundSigil = null; }
          if (meteorSkySigil) { meteorSkySigil.end(); meteorSkySigil = null; }
          if (meteorSkyOrb) { meteorSkyOrb.end(); meteorSkyOrb = null; }
          fireFullPopped = false;
        }
      } else if (spell.key === 'frost' && iceCast && !iceStrike) {
        power=1+winter.age*3;circle=winter.age/.75;
        target=winter.centre;seal=circle;sealR=3.5-2.5*circle;
      } else if (spell.key === 'growth' ? restoration.active : spell.key === 'frost' ? iceStrike : down) {
        power = 2.2 + 0.3 * Math.sin(U.uNow.value * 14); circle = 0.7;
        if (!hit.none && hit.dist < reach) { target = hit.point; seal = 1; U.uSeal.value.z = spell.key === 'frost' ? 3.1 : 3.4; sealR = U.uSeal.value.z; }
        if (spell.key === 'frost') {
          target=winter.centre;seal=1;hold=winter.age-.75;
          const dir=tmp.copy(target).sub(tip).normalize();
          // Cold streams from the staff to the place in lines that show against anything, with ice in it. Where it
          // lands it rolls outward along the ground, and the frost spreads from there for as long as it is poured.
          const far = tip.distanceTo(target), spread = Math.min(5.5,winter.radius), n = 130 * dt;
          for (let q = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); q > 0; q--) {
            const sp = 16 + 6 * Math.random(), wide = sp * 0.055, pick = Math.random(), life = Math.min(1.1, far / sp);
            const vx = dir.x * sp + rnd(wide), vy = dir.y * sp + rnd(wide), vz = dir.z * sp + rnd(wide);
            if (pick < 0.36) fx.spawn({ kind: 1, x: tip.x, y: tip.y, z: tip.z, vx, vy, vz, life, size: [0.03, 0.06], colour: Math.random() < 0.5 ? [0.3, 0.72, 1] : [0.75, 0.95, 1] });
            else if (pick < 0.6) fx.spawn({ kind: 3, x: tip.x, y: tip.y, z: tip.z, vx: vx * 0.95, vy: vy * 0.95, vz: vz * 0.95, life, size: [0.05, 0.11], colour: [0.85, 0.97, 1], drag: 0.1 });
            else if (pick < 0.8) fx.spawn({ kind: 6, x: tip.x, y: tip.y, z: tip.z, vx, vy, vz, life, size: [0.12, 0.75], colour: [0.25, 0.65, 1], alpha: 0.2 });
            else fx.spawn({ kind: 2, x: tip.x, y: tip.y, z: tip.z, vx, vy, vz, life: Math.min(0.9, far / sp), size: [0.07, 0.8], colour: [0.42, 0.66, 1], alpha: 0.3, drag: 0.2 });
          }
          if (target) {
            U.uSeal.value.z = spread; sealR = U.uSeal.value.z;
            const floor = (x, z) => Math.max(world.ground(x, z), world.water);
            elements.frost(target, spread, hold);
            world.mark(target.x, target.z, spread, 1, dt * 1.3);
            if (fire.quench(target.x, target.z, spread * 0.9)) for (let i = 0; i < 3; i++) fx.spawn({ kind: 2, x: target.x + rnd(1.5), y: target.y + 0.4, z: target.z + rnd(1.5), vy: 2.2, life: 1.8, size: [0.6, 2.2], colour: [0.92, 0.95, 1], alpha: 0.4, wind: 0.5 });
            // cold rolling outward over the ground from where it lands: mist that keeps low, and lines of it
            const n2 = 46 * dt;
            for (let q = Math.floor(n2) + (Math.random() < n2 % 1 ? 1 : 0); q > 0; q--) {
              const a = Math.random() * 6.283, r = spread * 0.2 * Math.random(), x = target.x + Math.cos(a) * r, z = target.z + Math.sin(a) * r, sp = 2.4 + 3 * Math.random();
              fx.spawn({ kind: 2, x, y: floor(x, z) + 0.2, z, vx: Math.cos(a) * sp, vy: 0.15, vz: Math.sin(a) * sp, life: 0.8 + 0.6 * Math.random(), size: [0.25, 1.0], colour: [0.48, 0.7, 1], alpha: 0.2, drag: 0.9 });
            }
            const n3 = 34 * dt;
            for (let q = Math.floor(n3) + (Math.random() < n3 % 1 ? 1 : 0); q > 0; q--) {
              const a = Math.random() * 6.283, r = spread * 0.12, x = target.x + Math.cos(a) * r, z = target.z + Math.sin(a) * r, sp = 6 + 3 * Math.random();
              fx.spawn({ kind: 5, x, y: floor(x, z) + 0.14, z, vx: Math.cos(a) * sp, vy: 0, vz: Math.sin(a) * sp, life: Math.min(1.1, (spread * 0.9) / sp), size: [0.012, 0.012], colour: [0.35, 0.78, 1], alpha: 0.8, rot: 14 + 12 * Math.random() });
            }
            // and crystals glinting where the frost has just reached
            const n4 = 40 * dt;
            for (let q = Math.floor(n4) + (Math.random() < n4 % 1 ? 1 : 0); q > 0; q--) { const a = Math.random() * 6.283, r = spread * (0.75 + 0.25 * Math.random()), x = target.x + Math.cos(a) * r, z = target.z + Math.sin(a) * r; fx.spawn({ kind: 3, x, y: floor(x, z) + 0.1 + 0.4 * Math.random(), z, vy: 0.5, life: 0.6, size: [0.07, 0.02], colour: [0.8, 0.95, 1] }); }
            for (let t = 1; t < world.trees.length; t++) { const tree = world.trees[t]; if (Math.hypot(tree.x - target.x, tree.z - target.z) < spread * 0.7) { tree.frost = Math.min(1, tree.frost + dt * (0.35)); if (tree.frost > 0.4) tree.burning = 0; world.treeChanged(tree); } }
          }
        } else {
          // Local blossoms follow the leading edge until it leaves the caster.
          target = restoration.centre;
          if (target) {
            const far = Math.max(.1,tmp.copy(target).sub(tip).length()), spread = Math.min(11,restoration.radius), G = 7, n = 150 * dt;
            growthRadius = spread;
            const PETALS = [[1, 0.55, 0.75], [1, 0.97, 0.9], [1, 0.85, 0.3], [0.35, 0.72, 0.16], [0.5, 0.82, 0.2]];
            U.uSeal.value.z = spread; sealR = U.uSeal.value.z;
            for (let q = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); q > 0; q--) {
              // (lobbed, so that it arcs over and comes down on the place)
              const sp = 13 + 4 * Math.random(), T = far / sp, pick = Math.random(), c = Math.random() < 0.35 ? [1, 0.88, 0.4] : [0.45, 1, 0.3];
              const o = { x: tip.x, y: tip.y, z: tip.z, vx: (target.x - tip.x) / T + rnd(0.7), vy: (target.y - tip.y) / T + 0.5 * G * T + rnd(0.7), vz: (target.z - tip.z) / T + rnd(0.7), life: T, grav: -G };
              if (pick < 0.34) fx.spawn({ ...o, kind: 1, size: [0.03, 0.06], colour: c });
              else if (pick < 0.58) fx.spawn({ ...o, kind: 3, size: [0.05, 0.1], colour: c });
              else if (pick < 0.78) fx.spawn({ ...o, kind: 6, size: [0.1, 0.6], colour: [0.35, 0.9, 0.25], alpha: 0.16 });
              else fx.spawn({ ...o, kind: 4, size: [0.012, 0.085], colour: PETALS[Math.floor(Math.random() * PETALS.length)], rot: Math.random() * 6.283, spin: rnd(9) });
            }
            const n2 = 150 * dt;
            for (let q = Math.floor(n2) + (Math.random() < n2 % 1 ? 1 : 0); q > 0; q--) {
              const a = Math.random() * 6.283, r = spread * Math.sqrt(Math.random()), x = target.x + Math.cos(a) * r, z = target.z + Math.sin(a) * r, y = world.ground(x, z), pick = Math.random();
              const c = Math.random() < 0.4 ? [1, 0.9, 0.45] : [0.5, 1, 0.35];
              // light welling up in motes and in wavering threads; leaves and petals winding upward round the place;
              // lines of it running out along the ground; and a glow over all
              if (pick < 0.3) fx.spawn({ kind: 3, x, y: y + 0.1, z, vx: rnd(0.2), vy: 0.8 + 1.8 * Math.random(), vz: rnd(0.2), life: 1 + Math.random(), size: [0.13, 0.04], colour: c });
              else if (pick < 0.5) fx.spawn({ kind: 5, x, y: y + 0.3, z, vx: rnd(0.3), vy: 2.2 + 1.5 * Math.random(), vz: rnd(0.3), life: 0.9 + 0.6 * Math.random(), size: [0.02, 0.02], colour: c, alpha: 0.7, rot: 22 + 16 * Math.random() });
              else if (pick < 0.78) fx.spawn({ kind: 4, x, y: y + 0.2, z, vx: -Math.sin(a) * 2.4 + rnd(0.4), vy: 0.9 + 1.8 * Math.random(), vz: Math.cos(a) * 2.4 + rnd(0.4), life: 1.4 + Math.random(), size: [0.1, 0.15], colour: PETALS[Math.floor(Math.random() * PETALS.length)], grav: -0.6, drag: 0.5, rot: Math.random() * 6.283, spin: rnd(8) });
              else if (pick < 0.9) { const sp = 4 + 2.5 * Math.random(), r0 = spread * 0.12; fx.spawn({ kind: 5, x: target.x + Math.cos(a) * r0, y: world.ground(target.x + Math.cos(a) * r0, target.z + Math.sin(a) * r0) + 0.16, z: target.z + Math.sin(a) * r0, vx: Math.cos(a) * sp, vy: 0, vz: Math.sin(a) * sp, life: Math.min(1.2, (spread * 0.9) / sp), size: [0.02, 0.02], colour: c, alpha: 0.8, rot: 12 + 10 * Math.random() }); }
              else fx.spawn({ kind: 6, x, y: y + 0.6, z, life: 1 + 0.6 * Math.random(), size: [1.0, 2.4], colour: [0.6, 1, 0.3], alpha: 0.09 });
            }
            // where it has just reached, the flowers come out: a puff of petals and a wink of light at the edge of it
            const n3 = 22 * dt;
            for (let q = Math.floor(n3) + (Math.random() < n3 % 1 ? 1 : 0); q > 0; q--) {
              const a = Math.random() * 6.283, r = spread * (0.8 + 0.2 * Math.random()), x = target.x + Math.cos(a) * r, z = target.z + Math.sin(a) * r, y = world.ground(x, z), petal = PETALS[Math.floor(Math.random() * 3)];
              fx.spawn({ kind: 3, x, y: y + 0.35, z, life: 0.4, size: [0.3, 0.08], colour: [1, 0.95, 0.6] });
              for (let k = 0; k < 6; k++) fx.spawn({ kind: 4, x, y: y + 0.35, z, vx: rnd(1.3), vy: 1.4 + 1.6 * Math.random(), vz: rnd(1.3), life: 0.9 + 0.6 * Math.random(), size: [0.07, 0.1], colour: petal, grav: -4, drag: 0.6, rot: Math.random() * 6.283, spin: rnd(10) });
            }

          }
        }
        hold += 0;
      } else hold = 0;

      growth.update(dt, growthRadius ? target : null, growthRadius);
      // Continue animating any already-released spell to completion when the player quick-switches to another spell!
      tmp.copy(camera.position).addScaledVector(dir, 32);
      if (spell.key !== 'railgun' && railgun.active) railgun.update(realDt, tip, dir, camera, walker.feet);
      if (spell.key !== 'gravity' && gravity.active) gravity.update(realDt, walker.feet, camera, dir, tip, tmp);
      if (spell.key !== 'haki' && haki.active) haki.update(realDt, walker.feet, camera, dir, tip);
      if (spell.key !== 'senbon' && senbon.active) senbon.update(realDt, camera);
      if (spell.key !== 'shinra' && shinra.active) shinra.update(realDt, camera);
      if (spell.key !== 'kirin' && kirin.active) kirin.update(realDt, camera, tip);
      if (spell.key !== 'babylon' && babylon.active) babylon.update(realDt, walker.feet, camera, tmp, dir);
      if (spell.key !== 'jce' && jce.active) jce.update(realDt, walker.feet, camera);
      if (spell.key !== 'susanoo' && susanoo.active) susanoo.update(realDt, walker, camera, tmp);
      if (spell.key !== 'atomic' && atomic.active) atomic.update(realDt, camera);
      if (spell.key !== 'sigil' && skySigil.active) {
        const s = skySigil.update(realDt, camera, walker.feet);
        if (s?.struck && !sigilBossHit) {
          sigilBossHit = true;
          strikeOrb(s.target, 16, 3.8, dir, 'sigil');
          areaHit(s.target, 30, 8.2, dir, 'sigil');
        } else if (!s?.struck) {
          sigilBossHit = false;
        }
      } else if (!skySigil.active) {
        sigilBossHit = false;
      }
      if (spell.key !== 'solar' && solar.phase !== 'idle') solar.update(realDt, false, false, walker.feet, dir);
      if (spell.key !== 'bloom' && bloom.phase !== 'idle') bloom.update(realDt, false, false, walker.feet, dir);
      if (spell.key !== 'quake' && quake.phase !== 'idle') quake.update(realDt, false, false, false, walker.feet, dir);
      if (spell.key !== 'chibaku' && chibaku.active) chibaku.update(realDt, false, false, false, walker.feet, camera, dir, hit, tip);
      cast.key = spell.key;
      cast.blade = selectedBlade(spell.key);
      cast.gesture = spell.key==='frost' && iceCast ? (iceStrike?'iceStrike':'iceCharge') : spell.key === 'quake' ? quake.gesture : spell.key === 'chibaku' ? chibaku.gesture : spell.key === 'haki' ? haki.gesture : spell.key === 'gravity' ? gravity.gesture : spell.key === 'railgun' ? railgun.gesture : spell.key === 'red' ? red.gesture : spell.key === 'kirin' ? kirin.gesture : spell.key === 'shinra' ? shinra.gesture : spell.key === 'babylon' ? babylon.gesture : spell.key === 'jce' ? jce.gesture : spell.key === 'susanoo' ? susanoo.gesture : spell.key === 'domain' && domainM ? domainM.gesture : spell.key === 'sigil' ? skySigil.gesture : spell.key;
      cast.holding = (spell.key === 'solar' && solar.phase === 'aim') || (spell.key === 'bloom' && bloom.phase === 'aim') || (spell.key === 'quake' && quake.phase === 'gather') || (spell.key === 'chibaku' && (chibaku.phase === 'gather' || chibaku.phase === 'hover')) || (spell.key === 'haki' && (haki.phase === 'walk' || haki.phase === 'clashCharge')) || (spell.key === 'gravity' && (gravity.phase === 'press' || gravity.phase === 'orbCharge')) || (spell.key === 'railgun' && railgun.phase === 'charge') || ((spell.key === 'fire' || spell.key === 'wind') && down && cooldown <= 0)
        || (spell.key === 'red' && red.phase === 'charge')
        || (spell.key === 'purple' && purpleM?.phase === 'charge')
        || (spell.key === 'kirin' && kirin.phase === 'gather')
        || (spell.key === 'shinra' && shinra.phase === 'gather')
        || (spell.key === 'babylon' && (babylon.phase === 'barrage' || babylon.phase === 'eaCharge'))
        || (spell.key === 'jce' && jce.phase === 'gather')
        || (spell.key === 'susanoo' && susanoo.phase === 'indraCharge')
        || (spell.key === 'domain' && domainM?.phase === 'choose');
      cast.charge = cast.holding
        ? (spell.key === 'solar' ? solar.charge : spell.key === 'bloom' ? bloom.charge : spell.key === 'quake' ? quake.charge : spell.key === 'chibaku' ? chibaku.charge : spell.key === 'haki' ? haki.charge : spell.key === 'gravity' ? gravity.charge : spell.key === 'railgun' ? railgun.charge : spell.key === 'red' ? red.charge : spell.key === 'purple' ? purpleM?.charge ?? 0 : spell.key === 'kirin' ? kirin.charge : spell.key === 'shinra' ? shinra.charge : spell.key === 'senbon' ? senbon.charge : spell.key === 'babylon' ? babylon.charge : spell.key === 'jce' ? jce.charge : spell.key === 'susanoo' ? susanoo.charge : spell.key === 'domain' ? domainM?.charge ?? 0 : charge)
        : 0;
      cast.pour = spell.pour && (spell.key === 'growth' ? restoration.active : spell.key==='frost' ? iceStrike : down) ? spell.key : null; cast.target = cast.pour && target ? target : null;
      cast.spread = spell.key === 'frost' ? 1.2 + 4.3 * (1 - Math.exp(-hold * 0.55)) : 1.4 + 4.4 * (1 - Math.exp(-hold * 0.5));
      if (spell.key === 'growth') cast.spread = growthRadius;
      cast.water = Boolean(cast.target) && world.ground(target.x, target.z) < world.water;

      // --- 原子：白弹坠向落点的演出 ---
      if (atomicPhase === 'fall' && atomicSparkMesh) {
        atomicFallT += realDt;
        const kk = Math.min(1, atomicFallT / 0.38);
        const gy = Math.max(world.ground(atomicAt.x, atomicAt.z), world.water);
        const topY = atomicAt.y + 6.4;
        atomicSparkMesh.position.set(atomicAt.x, topY + (gy - topY) * kk, atomicAt.z);
        atomicSparkMesh.scale.setScalar(1 + kk * 1.5);
        if (Math.random() < 0.9) fx.spawn({ kind: 5, x: atomicSparkMesh.position.x + rnd(0.2), y: atomicSparkMesh.position.y + rnd(0.3), z: atomicSparkMesh.position.z + rnd(0.2), vx: 0, vy: 2, vz: 0, life: 0.28, size: [0.05, 0.05], colour: [1, 1, 1], alpha: 0.9 });
        // 符圈跟着坠下来
        for (let i = 0; i < atomicRings.length; i++) {
          const ring = atomicRings[i], m = ring.m;
          m.visible = true;
          const base = 1.1 + ring.g * 0.7;
          m.position.set(atomicAt.x, atomicAt.y + base * (1 - kk) + 0.1, atomicAt.z);
          m.material.opacity = Math.max(0, 0.5 * (1 - kk));
        }
        if (kk >= 1) {
          scene?.remove(atomicSparkMesh);
          atomicSparkMesh = null;
          atomicPhase = null; atomicDone = true;
        }
      }

      // --- 原子：抹掉 ---
      for (let i = pending.length - 1; i >= 0; i--) {
        const q = pending[i];
        if (!q.atomic) continue;
        q.t -= realDt;
        if (q.t > 0) continue;
        pending.splice(i, 1);
        const ay = Math.max(world.ground(q.x, q.z), world.water);
        // 每一步独立防护：任何一步失败，只丢那一步的效果，声音/闪光/字幕/天色保证执行
        const step = (label, fn) => { try { fn(); } catch (err) { const v = document.getElementById('ver'); if (v) v.textContent = 'ERR ' + label + ': ' + (err && err.message); console.error('atomic ' + label + ':', err); } };
        // 声音与光先走（一定执行）
        heard?.('atomicFire', { x: q.x, y: ay + 2, z: q.z });
        // 白闪交给 blast 自己的 wink（white/ink/pace）；这里只留一点余晖，太亮会把火球洗成一片白
        Object.assign(flash, { x: q.x, y: ay + 6, z: q.z, power: 0.5, r: 44, c: [2.4, 2.2, 2.0] });
        Object.assign(shock, { x: q.x, z: q.z, r: 64, power: 1.2 });
        world.eclipse?.(0, 0, 0);
        const el = document.getElementById('atomic');
        if (el) { el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('on'), 2200); }
        tremor = Math.min(2.6, tremor + 1.6);
        const crater = 23; // 半径（米）：再大就把镜头本身也包进坑里，前景只剩一片土色
        strikeOrb(V(q.x, ay + 2, q.z), crater, 3, null, 'atomic');
        areaHit(V(q.x, ay + 1, q.z), crater * 1.25, 6.2, null, 'atomic');
        step('dig', () => world.dig(q.x, q.z, crater, 7.5)); // 一次算完
        step('boom', () => blast?.boom?.(V(q.x, ay + 1, q.z))); // 火球、烟柱、冲击环（和沙盒里那颗陨石同一套）
        step('blast', () => ruin?.blast(V(q.x, ay + 1, q.z), crater, 6));
        step('heave', () => ruin?.heave?.(q.x, q.z, crater * 0.9, { sods: 70, clods: 170, power: 1.9, up: 1.5 })); // 掀上天的土石
        step('dust', () => {        step('flood', () => {
          // 低洼处坑底会到水位线：炸出一个 84 米的弹坑湖，配落水爆喷的场面
          const floor = world.ground(q.x, q.z);
          if (floor < world.water - 0.05) {
            for (let n = 0; n < 240; n++) {
              const a0 = Math.random() * 6.283, sp = 10 + 30 * Math.random();
              fx.spawn({ kind: 2, x: q.x + rnd(6), y: world.water + 0.2, z: q.z + rnd(6), vx: Math.cos(a0) * sp, vy: 8 + 14 * Math.random(), vz: Math.sin(a0) * sp, life: 1.2 + Math.random(), size: [0.8, 2.5], colour: [0.55, 0.75, 1], alpha: 0.5, drag: 1.2 });
            }
            heard?.('atomicFlood', { x: q.x, y: world.water, z: q.z });
          }
        });
          for (let n = 0; n < 120; n++) {
            const a0 = Math.random() * 6.283, sp = 12 + 44 * Math.random();
            fx.spawn({ kind: 5, x: q.x, y: ay + 1 + 2 * Math.random(), z: q.z, vx: Math.cos(a0) * sp, vy: 1 + 4 * Math.random(), vz: Math.sin(a0) * sp, life: 0.55 + 0.5 * Math.random(), size: [0.05, 0.05], colour: [1, 1, 1], alpha: 0.9, rot: Math.random() * 6.283 });
          }
          for (let n = 0; n < 120; n++) {
            const a0 = Math.random() * 6.283, sp = 6 + 26 * Math.random();
            fx.spawn({ kind: 2, x: q.x + Math.cos(a0) * 4, y: ay + 1.5, z: q.z + Math.sin(a0) * 4, vx: Math.cos(a0) * sp, vy: 2 + 6 * Math.random(), vz: Math.sin(a0) * sp, life: 2.5 + 2 * Math.random(), size: [1.5, 5], colour: [0.82, 0.82, 0.84], alpha: 0.28, drag: 1.1 });
          }
        });
      }

      // --- what has been thrown ---
      let carried = null;
      for (let i = bolts.length - 1; i >= 0; i--) {
        const b = bolts[i];
        b.life += dt; b.v.y -= 3.2 * dt;
        const radius = 0.25 + 0.2 * b.big;
        let contact = !b.meteor && ruin?.sweepBall(b.p, b.v, dt, radius);
        const targetTime=hunt && !b.meteor ? hunt.sweep(b.p,b.v,dt,radius) : null;
        const beastHit=targetTime!==null && (!contact || targetTime<contact.time);
        if(beastHit)contact=null;
        b.p.addScaledVector(b.v, beastHit ? targetTime : contact ? contact.time : dt);
        if (!b.meteor) elements.bolt(b);
        b.trail?.push(b.p);
        if (b.coreOrb) b.coreOrb.set(b.p, (0.24 + 0.38 * b.big) * Math.min(1, 0.35 + b.life * 4), 1.0, 0.95);
        if (b.sheath) {
          sheathDir.copy(b.v).normalize();
          if (b.meteor) {
            const sr = (b.rad ?? 2) * 1.65, sl = sr * 3.2;
            sheathAt.copy(b.p).addScaledVector(sheathDir, (b.rad ?? 2) * 1.35);
            b.sheath.set(sheathAt, sheathDir, sr, sl, 0.94);
          } else {
            const sr = 0.55 + 0.72 * b.big, sl = 2.0 + 2.4 * b.big;
            sheathAt.copy(b.p).addScaledVector(sheathDir, 0.35 + 0.3 * b.big);
            b.sheath.set(sheathAt, sheathDir, sr, sl, 0.72);
          }
        }
        // 蓄力火球与陨石在空中周期性撕开马赫气波环
        if (b.machCd !== undefined && (b.meteor || b.big > 0.45)) {
          b.machCd -= dt;
          if (b.machCd <= 0) {
            b.machCd = b.meteor ? 0.19 : 0.16;
            spectacle.ring(b.p.clone(), { normal: b.v.clone().normalize(), r: b.meteor ? (b.rad ?? 2) * 4.4 : 2.2 + 2.2 * b.big, life: b.meteor ? 0.55 : 0.32, width: 0.06, colour: [2.8, 1.2, 0.38], hot: [3.5, 3.0, 2.3], wake: 0.22, alpha: 0.75 });
          }
        }
        if (b.mesh && b.tremors && b.tremors.length) {
          const left = (b.p.y - Math.max(world.ground(b.p.x, b.p.z), world.water)) / Math.max(1e-3, -b.v.y);
          while (b.tremors.length && left < b.tremors[0]) {
            b.tremors.shift();
            tremor = Math.min(2.4, tremor + 0.55);
            const gy = Math.max(world.ground(b.p.x, b.p.z), world.water);
            for (let q = 0; q < 26; q++) {
              const a = Math.random() * 6.283, rr = 1.2 + 5.5 * Math.random();
              fx.spawn({ kind: 2, x: b.p.x + Math.cos(a) * rr, y: gy + 0.25, z: b.p.z + Math.sin(a) * rr, vx: Math.cos(a) * 1.6, vy: 0.7 + 1.4 * Math.random(), vz: Math.sin(a) * 1.6, life: 1.2 + 0.9 * Math.random(), size: [0.5, 2.2], colour: [0.72, 0.62, 0.46], alpha: 0.34, wind: 1, drag: 1.1 });
            }
            Object.assign(shock, { x: b.p.x, z: b.p.z, r: 5 + 4 * Math.random(), power: Math.max(shock.power, 0.55) });
          }
        }
        if (b.mesh) {
          b.mesh.position.copy(b.p);
          b.mesh.rotation.x += b.spin * dt;
          b.mesh.rotation.z += b.spin * 0.7 * dt;
          b.mesh.material.uniforms.uHot.value = b.hot;
          b.hot = Math.max(0.45, b.hot - dt * 0.22);
          // 它自己在天上就是一盏灯
          Object.assign(flash, { x: b.p.x, y: b.p.y, z: b.p.z, power: Math.max(flash.power, 1.5), r: 18, c: [2.2, 1.05, 0.35] });
          Object.assign(shock, { x: b.p.x, z: b.p.z, r: 6, power: Math.max(shock.power, 0.5) });
        }
        const n = (130 + 150 * b.big) * dt;
        for (let q = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); q > 0; q--) fx.spawn({ kind: 0, x: b.p.x + rnd(0.1 + 0.2 * b.big), y: b.p.y + rnd(0.1 + 0.2 * b.big), z: b.p.z + rnd(0.1 + 0.2 * b.big), vx: b.v.x * 0.12 + rnd(0.6), vy: b.v.y * 0.12 + 0.8, vz: b.v.z * 0.12 + rnd(0.6), life: 0.22 + 0.25 * Math.random(), size: [(0.13 + 0.2 * b.big) * Math.min(1, 0.25 + b.life * 3), (0.24 + 0.34 * b.big) * Math.min(1, 0.25 + b.life * 3)], colour: [1, 1, 1], rot: Math.random() * 6.283 });
        fx.spawn({ kind: 1, x: b.p.x, y: b.p.y, z: b.p.z, vx: b.v.x, vy: b.v.y, vz: b.v.z, life: 0.05, size: [(0.12 + 0.14 * b.big) * Math.min(1, 0.2 + b.life * 3), 0.1 + 0.1 * b.big], colour: [1, 0.72, 0.3], alpha: 0.9 });
        fx.spawn({ kind: 6, x: b.p.x, y: b.p.y, z: b.p.z, life: 0.07, size: [0.6 + 0.6 * b.big, 0.6 + 0.6 * b.big], colour: [1, 0.5, 0.12], alpha: 0.16 });
        if (Math.random() < 20 * dt) fx.spawn({ kind: 1, x: b.p.x, y: b.p.y, z: b.p.z, vx: rnd(3), vy: rnd(3), vz: rnd(3), life: 0.5 + 0.5 * Math.random(), size: [0.035, 0.01], colour: [1, 0.6, 0.15], grav: -4, drag: 1 });
        if (Math.random() < 14 * dt) fx.spawn({ kind: 2, x: b.p.x, y: b.p.y, z: b.p.z, life: 1.1, size: [0.25, 1.1 + b.big], colour: [0.12, 0.12, 0.15], alpha: 0.3, vy: 0.6 });
        carried = b;
        const floor = Math.max(world.ground(b.p.x, b.p.z), world.water);
        const inTree = world.trees.some((t, k) => k && t.burnt < 0.9 && t.clumps.some(([x, y, z, r]) => Math.hypot(x - b.p.x, y - b.p.y, z - b.p.z) < r * 0.75));
        const orbHit = strikeOrb(b.p, 0.35 + 0.3 * b.big, 0.8 + 0.85 * b.big, tmp.copy(b.v).normalize(), b.meteor ? 'meteor' : 'fire');
        const altarHit = !b.meteor && Boolean(altar?.hitBall?.(b.p, radius));
        if (beastHit && !orbHit && !inTree && b.p.y>floor+.1) hunt.hit(b.big);
        if (beastHit || orbHit || altarHit || b.p.y <= floor + 0.1 || inTree || b.life > 4 || contact || (b.meteor && ruin?.touches(b.p, radius))) {
          const wallHit = !orbHit && !inTree && b.p.y > floor + 0.1 ? contact : null;
          if (b.p.y < floor) b.p.y = floor;
          // 陨石是砸下来的：地上要留一个真坑（落在水里就是水柱，不放坑）
          if (b.meteor) {
            const wet = !(b.p.y > world.water);
            const cr = 5.5 + 4.5 * b.big; // 坑的半径（米）
            if (world.digs && !wet) world.dig(b.p.x, b.p.z, cr, 1.8 + 1.3 * b.big);
            // 砸下来要炸开：火球、烟柱、冲击环、土石（和原子、沙盒的陨石同一套）
            try { blast?.boom?.(V(b.p.x, b.p.y + 0.6, b.p.z), 0.55 + 0.3 * b.big); } catch (e) { console.error('meteor boom:', e); }
            if (!wet) {
              try { ruin?.blast?.(V(b.p.x, b.p.y + 1, b.p.z), cr, 1.6 + b.big); } catch (e) { }
              try { ruin?.heave?.(b.p.x, b.p.z, cr * 0.9, { sods: 26, clods: 60, power: 1 + 0.4 * b.big, up: 1.2 }); } catch (e) { }
              try { fire.scorch(b.p.x, b.p.z, cr * 0.7); fire.ignite(b.p.x, b.p.z, cr * 0.55, 0.8); } catch (e) { }
            } else {
              // 落水：水柱和蒸汽
              for (let q = 0; q < 90; q++) {
                const a = Math.random() * 6.283, sp = 3 + 9 * Math.random();
                fx.spawn({ kind: 2, x: b.p.x + rnd(2), y: world.water + 0.3, z: b.p.z + rnd(2), vx: Math.cos(a) * sp, vy: 7 + 12 * Math.random(), vz: Math.sin(a) * sp, life: 1.4 + Math.random(), size: [0.7, 2.6], colour: [0.92, 0.96, 1], alpha: 0.5, drag: 1.1 });
              }
            }
            const n = 40 + 40 * b.big;
            for (let q = 0; q < n; q++) {
              const a = Math.random() * 6.283, sp = 4 + 9 * Math.random();
              fx.spawn({ kind: 1, x: b.p.x, y: b.p.y + 0.4, z: b.p.z, vx: Math.cos(a) * sp, vy: 4 + 9 * Math.random(), vz: Math.sin(a) * sp, life: 0.9 + 1.1 * Math.random(), size: [0.05, 0.014], colour: [0.55, 0.4, 0.22], grav: -11, drag: 0.5 });
            }
          }
          if (b.mesh) {
            // 石头碎了：再飞一段时间的是它的渣
            const m = b.mesh;
            for (let q = 0; q < 26; q++) {
              const a = Math.random() * 6.283, sp = 3 + 8 * Math.random();
              fx.spawn({ kind: 1, x: b.p.x, y: b.p.y + 0.5, z: b.p.z, vx: Math.cos(a) * sp, vy: 3 + 7 * Math.random(), vz: Math.sin(a) * sp, life: 1.0 + 1.0 * Math.random(), size: [0.09, 0.02], colour: [0.2, 0.18, 0.17], grav: -12, drag: 0.4 });
            }
            scene?.remove(m); m.geometry.dispose(); m.material.dispose();
            b.mesh = null;
          }
          if (!b.meteor) elements.impact(b.p, b.big);
          b.trail?.done(); b.sheath?.end(); b.coreOrb?.end();
          try { if (b.meteor) meteorImpactFx(b, floor); else fireImpactFx(b, floor); } catch (e) { console.error('spectacle impact:', e); }
          burst(b.p, b.big, b.meteor, wallHit); bolts.splice(i, 1); carried = null;
        }
      }
      let blowing = null;
      for (let i = gusts.length - 1; i >= 0; i--) {
        const g = gusts[i];
        g.t += dt; g.x += g.dx * g.speed * dt; g.z += g.dz * g.speed * dt;
        if (g.aerial) g.y = Math.max(world.ground(g.x, g.z) + 0.3, g.y + (g.dy ?? 0) * g.speed * dt);
        const u = Math.min(1, g.t / g.life), fade = Math.min(1, g.t / 0.12) * (1 - Math.max(0, (u - 0.55) / 0.45) ** 2);
        const span = elements.gust(g, fade);
        const gustY = g.aerial ? g.y : Math.max(world.water, world.ground(g.x, g.z));
        const pitchDy = g.aerial ? (g.dy ?? 0) : 0;
        const wSpan = g.wide * (0.45 + 0.72 * Math.min(1, g.t * 4.5));
        g.blade?.setWind(g.x + g.dx * 1.1, gustY + (g.aerial ? 0.15 : 1.05), g.z + g.dz * 1.1, g.dx, g.dz, wSpan * 1.28, fade, pitchDy, 0, 1.05);
        g.blade2?.setWind(g.x - g.dx * 1.4, gustY + (g.aerial ? 0.65 : 1.75), g.z - g.dz * 1.4, g.dx, g.dz, wSpan * 0.98, fade * 0.9, pitchDy, 0.42, 0.9);
        g.blade3?.setWind(g.x - g.dx * 1.8, gustY + (g.aerial ? -0.35 : 1.55), g.z - g.dz * 1.8, g.dx, g.dz, wSpan * 0.98, fade * 0.9, pitchDy, -0.42, 0.9);
        g.ringCd -= dt;
        if (g.ringCd <= 0 && fade > 0.25) {
          g.ringCd = 0.18;
          spectacle.ring(V(g.x, gustY + 1.25, g.z), { normal: V(g.dx, pitchDy, g.dz), r: 1.8 + wSpan * 0.42, life: 0.36, width: 0.065, colour: [0.45, 1.65, 1.45], hot: [2.4, 3.2, 2.9], wake: 0.18, alpha: 0.65 * fade });
        }
        // Keep spray and leaves on the surface actually crossed by each wing (or mid-air when cast while flying!).
        const n = 38 * dt * fade * (g.wide / 4.5);
        for (let q = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); q > 0; q--) { const s = rnd(span), back = Math.min(g.t*g.speed*.75,7) * Math.random(), up = Math.random(); fx.spawn({ kind: 5, x: g.x - g.dz * s - g.dx * back, y: gustY + (g.aerial ? (up - 0.5) * 3.4 : 0.25 + 3.2 * up * up), z: g.z + g.dx * s - g.dz * back, vx: g.dx * g.speed * 1.15, vy: g.aerial ? (g.dy ?? 0) * g.speed + rnd(1.4) : rnd(1.2), vz: g.dz * g.speed * 1.15, life: 0.35 + 0.3 * Math.random(), size: [0.016, 0.016], colour: [0.94, 1, 0.97], alpha: 0.5, rot: 55 + 70 * Math.random() }); }
        const lifted = dt * fade * (48 + 38 * span / 9);
        for (let q = Math.floor(lifted + Math.random()); q > 0; q--) {
          const s = rnd(span), x = g.x - g.dz*s, z = g.z + g.dx*s;
          const floor = world.ground(x,z), wet = floor < world.water;
          const y = Math.max(floor,world.water), outward = 4*s/span;
          if (wet || Math.random() < .48) {
            fx.spawn({ kind:2, x, y:y+.14, z, vx:g.dx*11-g.dz*outward, vy:wet ? 2.8 : 1.2,
              vz:g.dz*11+g.dx*outward, life:.65+Math.random()*.5, size:[.24,wet ? 2.3 : 1.6],
              colour:wet ? [.69,.94,1] : [.97,.98,.9], alpha:wet ? .29 : .16, drag:1.4 });
          }
          if (wet) {
            fx.spawn({ kind:1, x, y:y+.08, z, vx:g.dx*9-g.dz*outward, vy:2+Math.random()*4,
              vz:g.dz*9+g.dx*outward, grav:-12, life:.55, size:[.035,.006], colour:[.68,.95,1], alpha:.85 });
          } else if (Math.random() < world.grassAt(x,z)) {
            const petal = Math.random() < .25, speed = 9 + 9*Math.random();
            fx.spawn({ kind:4, x, y:y+.25, z, vx:g.dx*speed-g.dz*outward, vy:2+4*Math.random(),
              vz:g.dz*speed+g.dx*outward, life:1.2+Math.random(), size:petal ? .065 : .1,
              colour:petal ? [[.9,.2,.12],[.2,.35,.9],[1,.95,.85],[.95,.75,.1]][Math.floor(Math.random()*4)] : [.3,.62,.12],
              grav:-5, drag:.9, rot:Math.random()*6.283, spin:rnd(9) });
          }
        }
        // it strips leaves off the trees it passes, and drives fire on ahead of it
        for (let t = 1; t < world.trees.length; t++) {
          const tree = world.trees[t];
          if (g.hit.has(t) || !tree.clumps.length || tree.burnt > 0.6 || Math.hypot(tree.x - g.x, tree.z - g.z) > g.wide + tree.r) continue;
          g.hit.add(t); tree.shake = 1; world.treeChanged(tree); heard?.('treeShake', { x: tree.x, z: tree.z });
          for (let q = 0; q < 130; q++) { const [x, cy, z, r] = tree.clumps[Math.floor(Math.random() * tree.clumps.length)]; fx.spawn({ kind: 4, x: x + rnd(r), y: cy + rnd(r * 0.6), z: z + rnd(r), vx: g.dx * (8 + 10 * Math.random()) + rnd(3), vy: 1 + 3 * Math.random(), vz: g.dz * (8 + 10 * Math.random()) + rnd(3), life: 1.6 + 1.4 * Math.random(), size: [0.13, 0.13], colour: tree.frost > 0.5 ? [0.85, 0.94, 1] : [0.3 + 0.3 * Math.random(), 0.62, 0.12], grav: -3.5, drag: 0.7, rot: Math.random() * 6.283, spin: rnd(9) }); }
        }
        fire.fan(g.x, g.z, g.dx, g.dz, g.wide);
        if (!g.hit.has('altar') && altar?.hitArea?.(V(g.x, world.ground(g.x, g.z) + 2, g.z), g.wide, 1.0, V(g.dx, 0, g.dz), 'wind')) g.hit.add('altar');
        const strength = (g.wide - 4.5) / 4.5;
        ruin?.push(g.x, g.z, g.dx, g.dz, span, 20 * fade, dt, strength, g.t * g.speed);
        ruin?.gust(g.x, g.z, g.dx, g.dz, span, strength);
        blowing = { g, fade };
        if (g.t >= g.life) { g.blade?.end(); g.blade2?.end(); g.blade3?.end(); gusts.splice(i, 1); }
      }
      if (blowing) { U.uGust.value.set(blowing.g.x, blowing.g.z, blowing.g.wide * 1.4, 1.9 * blowing.fade); U.uGustDir.value.set(blowing.g.dx, blowing.g.dz); U.uGustTail.value = Math.min(blowing.g.t * blowing.g.speed, 16); } else U.uGust.value.w = 0;
      // (a tree a gust has struck goes on shaking for a moment)
      for (let t = 1; t < world.trees.length; t++) { const tree = world.trees[t]; if (tree.shake > 0) { tree.shake = Math.max(0, tree.shake - dt * 0.8); world.treeChanged(tree); } }

      // --- light, the seal, the shock in the grass, and the staff ---
      lit = false;
      {
        const wish = Math.max(solar.dark, bloom.dark, chibaku.dark, haki.dark, gravity.dark, railgun.dark, atomic.active ? atomic.dark : 0, skySigil.dark, kirin.dark, shinra.dark, babylon.dark, jce.dark, susanoo.dark, domainM?.dark ?? 0);
        atomicDim += (wish - atomicDim) * Math.min(1, dt * 2.6);
        // 用原版自己的黄昏机制：天压暗，地平线留一圈火光和金色的芒
        world.eclipse?.(0, Math.min(0.94, atomicDim * 1.18), Math.min(0.22, atomicDim * 0.32));
      }
      tremor = Math.max(0, tremor - dt * 2.4);
      flash.power = Math.max(0, flash.power - dt * 2.6); shock.power = Math.max(0, shock.power - dt * 2.2);
      U.uPush.value[1].set(shock.x, shock.z, shock.r * (1.3 - 0.5 * shock.power), 2.2 * shock.power);
      if (carried) lamp(0, carried.p.x, carried.p.y, carried.p.z, 5 + 5 * carried.big, [1.2, 0.5, 0.13], Math.min(1, carried.life * 2.5));
      else if (target && down) lamp(0, target.x, target.y + 1, target.z, 9, spell.key === 'growth' ? [0.8, 1, 0.42] : [col.r, col.g, col.b], spell.key === 'growth' ? 0.6 : spell.pour ? 0.9 : 0.5 * charge);
      else lamp(0, 0, -999, 0, 1, [0, 0, 0], 0);
      blast.update(dt, realDt, camera.position);
      // 爆裂魔法蓄力：高空汇聚恒星核 + 3道倾斜旋转天体魔导环 + 阵间绯金闪电；坠落时逐层崩裂光环与马赫锥
      if (blast.phase === 'gather') {
        const bc = blast.centre, bq = blast.charge, bTop = V(bc.x, bc.y + 31, bc.z);
        if (!blastCoreOrb || blastCoreOrb.dead) blastCoreOrb = spectacle.orb(bTop, { persistent: true, r: 0.6, disp: 0.45, speed: 2.6, gain: 1.45 });
        blastCoreOrb.set(bTop, 0.45 + 2.5 * bq, 0.75 + 0.4 * bq, 0.5 + 0.5 * bq);
        if (!blastAstro || blastAstro.some((r) => r.dead)) {
          if (blastAstro) for (const r of blastAstro) r.end();
          blastAstro = [
            spectacle.sigilDisc(bTop, { persistent: true, r: 4.5, spin: 1.5, colour: [3.0, 0.8, 0.16], hot: [3.6, 2.9, 1.8] }),
            spectacle.sigilDisc(bTop, { persistent: true, r: 7.4, spin: -1.1, colour: [2.8, 0.55, 0.12], hot: [3.5, 2.6, 1.5] }),
            spectacle.sigilDisc(bTop, { persistent: true, r: 10.6, spin: 0.85, colour: [2.6, 0.42, 0.10], hot: [3.3, 2.4, 1.3] }),
          ];
        }
        const nt = U.uNow.value;
        blastAstro[0].set(bTop, (3.2 + 3.0 * bq), 0.55 + 0.45 * bq, null, [0.55, nt * 0.9, 0.35]);
        blastAstro[1].set(bTop, (5.2 + 4.4 * bq), 0.45 + 0.5 * bq, null, [-0.62, -nt * 0.65, 0.48]);
        blastAstro[2].set(bTop, (7.4 + 5.8 * bq), 0.35 + 0.5 * bq, null, [0.38, nt * 0.45, -0.72]);
        if (bq > 0.42) {
          blastArcCd -= dt;
          if (blastArcCd <= 0) {
            blastArcCd = 0.22 - 0.12 * bq;
            const a1 = Math.random() * 6.283, a2 = a1 + rnd(1.2), r1 = 3.5 + 6 * Math.random(), r2 = 4 + 8 * bq;
            const h1 = BLAST_DISC_Y[Math.floor(Math.random() * BLAST_DISC_Y.length)];
            spectacle.bolt(
              V(bc.x + Math.cos(a1) * r1, bc.y + h1, bc.z + Math.sin(a1) * r1),
              V(bc.x + Math.cos(a2) * r2, floorAt(bc.x + Math.cos(a2) * r2, bc.z + Math.sin(a2) * r2) + 0.4, bc.z + Math.sin(a2) * r2),
              { width: 0.34, life: 0.24, colour: [3.0, 0.85, 0.18], core: [3.6, 3.0, 2.0], dark: [0.18, 0.02, 0.01], forks: 2 }
            );
          }
        }
        blastFallHit = 0;
      } else if (blast.phase === 'fall') {
        if (blastCoreOrb) { blastCoreOrb.end(); blastCoreOrb = null; }
        if (blastAstro) { for (const r of blastAstro) r.end(); blastAstro = null; }
        if (blastWas !== 'fall') {
          const bc = blast.centre;
          spectacle.starburst(V(bc.x, bc.y + 31, bc.z), { size: 22, life: 0.32, colour: [3.2, 1.8, 0.6] });
          for (let i = 0; i < BLAST_DISC_Y.length; i++) {
            const dly = i * 0.038;
            const dp = V(bc.x, bc.y + BLAST_DISC_Y[i], bc.z);
            spectacle.ring(dp, { normal: V(0, 1, 0), r: 10 + i * 2.2, life: 0.36, delay: dly, width: 0.075, colour: [3.2, 1.4, 0.35], hot: [3.8, 3.4, 2.6], wake: 0.25 });
            if (i % 2 === 0) spectacle.machCone(dp, V(0, -1, 0), { r: 3.4 + i * 0.6, len: 7, life: 0.28, delay: dly, grow: 1.9, colour: [3.0, 1.2, 0.28], hot: [3.6, 3.1, 2.2] });
          }
        }
      } else {
        if (blastCoreOrb) { blastCoreOrb.end(); blastCoreOrb = null; }
        if (blastAstro) { for (const r of blastAstro) r.end(); blastAstro = null; }
      }
      if (blast.phase === 'boom' && blastWas !== 'boom' && blastMine) { try { boomFx(blast.centre); } catch (e) { console.error('spectacle boom:', e); } }
      if (blast.phase === 'boom' || blast.phase === 'idle') blastMine = false;
      blastWas = blast.phase;
      cleave?.update(realDt);
      if (cleave) {
        const seq = cleave.post?.cutSeq ?? 0;
        if (seq !== cleaveCutSeq && cleave.post?.C) { cleaveCutSeq = seq; try { cleaveSlashFx(cleave.post); } catch (e) { console.error('spectacle cleave slash:', e); } }
        const cb = !!cleave.post?.burst;
        if (cb && !cleaveBurstWas && cleave.post?.C) { try { cleaveBurstFx(cleave.post); } catch (e) { console.error('spectacle cleave burst:', e); } }
        cleaveBurstWas = cb;
      }
      gridM?.update(realDt);
      // 苍、赫与茈各自在输入阶段推进自己的状态机；这里只推进后续独立演出。
      gojoM?.update(air, realDt, camera.position);
      domainM?.update(dt, realDt, camera.position, !!(time && time.phase !== 'idle'));
      if (domainM?.light?.power > 0.004 && domainM.light.power > flash.power) {
        const dl = domainM.light;
        Object.assign(flash, { x: dl.x, y: dl.y, z: dl.z, power: dl.power, r: dl.r, c: dl.c });
      }
      giant?.update(realDt);
      standWorld.update(realDt, walker.feet, dir, standWorldOn && spell.key === 'theworld', rmb, false);
      hole.update(dt, realDt, camera.position);
      if (hole.phase === 'open' || hole.phase === 'shut') {
        holeTickAcc += realDt;
        if (holeTickAcc >= 0.42) {
          holeTickAcc = 0;
          areaHit(hole.ground, 38, 2.2, null, 'singularity');
        }
      } else {
        holeTickAcc = 0;
      }
      if (hole.phase === 'burst' && holeWasPhase !== 'burst') {
        areaHit(hole.ground, 54, 9.5, null, 'singularity');
      }
      holeWasPhase = hole.phase;

      gather?.update(dt, realDt, camera);
      if (gather) {
        if (gather.phase === 'after' && gatherWasPhase !== 'after') {
          areaHit(gather.ground, Math.max(48, gather.radius * 5.0), 11.5, null, 'gather');
        }
        gatherWasPhase = gather.phase;
      }

      zenith?.update(dt, realDt, camera);
      if (zenith) {
        if (zenith.phase === 'after' && zenithWasPhase !== 'after') {
          areaHit(zenith.ground, Math.max(26, zenith.reach * 1.8), 10.5, null, 'zenith');
        }
        zenithWasPhase = zenith.phase;
      }

      twister.update(dt, realDt, camera.position);
      // 追踪龙卷风移动倾斜，让 5 股 3D 螺旋风带与卷起的立体碎石紧密贴合主风柱
      if (twister.phase === 'live' || twister.phase === 'slam') {
        const vx = dt > 1e-4 ? (twister.base.x - stormPrevBase.x) / dt : 0;
        const vz = dt > 1e-4 ? (twister.base.z - stormPrevBase.z) / dt : 0;
        stormLean.x += (-vx * 1.2 - stormLean.x) * Math.min(1, dt * 1.6);
        stormLean.z += (-vz * 1.2 - stormLean.z) * Math.min(1, dt * 1.6);
      } else { stormLean.set(0, 0, 0); }
      stormPrevBase.copy(twister.base);
      if (twister.phase === 'gather') {
        stormBolt -= realDt;
        if (stormBolt <= 0) { stormBolt = 0.38; try { stormStrike(twister.base, false); } catch (e) { } }
      }
      if (twister.phase === 'slam' && twisterWasPhase !== 'slam') {
        areaHit(twister.base, 18, 4.8, null, 'tornado');
        try {
          const b0 = twister.base, P = V(b0.x, floorAt(b0.x, b0.z), b0.z), hot = twister.fire > 0.3;
          stormStrike(b0, true);
          spectacle.ring(P, { r: 38, life: 1.05, width: 0.032, colour: hot ? [2.9, 0.9, 0.18] : [0.45, 1.55, 1.85], hot: [3.0, 3.2, 3.4], dark: [0.04, 0.12, 0.18], contrast: true, wake: 0.45 });
          spectacle.vaporRing(V(P.x, P.y + 1.0, P.z), {
            r0: 2.2, r1: 22, life: 1.5, rise: 1.6, spin: 2.6, squash: 0.65,
            base: [0.72, 0.74, 0.76], shade: [0.16, 0.18, 0.22], hot: hot ? [2.8, 0.9, 0.2] : [0.65, 1.55, 1.9], glow: 0.6, alpha: 0.85,
          });
          spectacle.debris(P, { n: 28, speed: 15, size: 0.34, up: 1.4, hot: [0.12, 0.11, 0.10], sparks: false, mode: 'vortex', spread: 3.5, life: 4.5 });
          spectacle.pulseShock(P, 34, 0.75, 0.85, 0.45);
        } catch (e) { console.error('spectacle twister:', e); }
      }
      if (twister.phase === 'live' || twister.phase === 'slam') {
        const b0 = twister.base, gy = floorAt(b0.x, b0.z);
        const hot = twister.fire > 0.3, cold = !hot && twister.frost > 0.3;
        const hCol = hot ? [2.9, 0.78, 0.14] : cold ? [0.45, 1.65, 2.9] : [0.48, 1.48, 1.72];
        const hCore = hot ? [3.6, 2.9, 1.7] : [2.8, 3.3, 3.5];
        const hDark = hot ? [0.14, 0.02, 0.01] : cold ? [0.05, 0.16, 0.34] : [0.05, 0.16, 0.20];
        if (!stormHelices || stormHelices.some((h) => h.dead)) {
          if (stormHelices) for (const h of stormHelices) h.end();
          stormHelices = [
            ...Array.from({ length: 5 }, (_, k) => spectacle.helix(b0, {
              persistent: true, phase: k * (6.283 / 5), turns: 2.5 + 0.35 * (k % 2), spin: 6.2 + k * 0.45,
              r0: 2.3 + 0.45 * k, r1: 12.6 + 1.1 * k, h0: 0.4, h1: 33.5, width: 1.1 + 0.25 * (k % 2),
              colour: hCol, core: hCore, dark: hDark, additive: false,
            })),
            // 两股紧贴风核高速旋转的内层风刃带，让白昼下风柱轮廓像动漫龙卷一样凌厉
            ...Array.from({ length: 2 }, (_, k) => spectacle.helix(b0, {
              persistent: true, phase: k * Math.PI + 0.6, turns: 3.4, spin: 9.8, dir: -1,
              r0: 1.5, r1: 6.8, h0: 0.6, h1: 24, width: 0.72,
              colour: hCol, core: hCore, dark: hDark, additive: false,
            })),
          ];
        }
        for (const h of stormHelices) h.set(V(b0.x, gy, b0.z), stormLean.x, stormLean.z, twister.power, 0.86 * twister.power, hCol, hCore, hDark);
        if (!stormCollar || stormCollar.dead) {
          stormCollar = spectacle.vaporRing(V(b0.x, gy + 0.8, b0.z), { persistent: true, spin: 4.5, disp: 0.22, alpha: 0.8 });
        }
        stormCollar.set(
          V(b0.x, gy + 0.9, b0.z), 4.6 + 1.4 * twister.power, 0.62, 0.74 * twister.power,
          hot ? [0.35, 0.22, 0.18] : cold ? [0.85, 0.95, 1.0] : [0.68, 0.66, 0.62],
          hot ? [0.08, 0.03, 0.02] : [0.18, 0.20, 0.22],
          hCol, hot ? 1.1 : 0.48
        );
        spectacle.setVortex(true, b0.x, gy, b0.z, stormLean.x, stormLean.z);
        if (twister.phase === 'live') {
          stormBolt -= realDt; stormRing -= realDt; stormDebrisCd -= realDt;
          if (stormBolt <= 0) { stormBolt = 0.42 + 0.75 * Math.random(); try { stormStrike(b0, false); } catch (e) { } }
          if (stormRing <= 0) { stormRing = 0.48; try { spectacle.ring(V(b0.x, gy, b0.z), { r: 12.5, life: 0.95, width: 0.048, alpha: 0.62, colour: hCol, hot: hCore, wake: 0.45 }); } catch (e) { } }
          if (stormDebrisCd <= 0) { stormDebrisCd = 0.35; try { spectacle.debris(V(b0.x, gy + 0.5, b0.z), { n: 4, size: 0.32, mode: 'vortex', spread: 3.5, hot: hot ? [3.0, 0.9, 0.2] : [0.1, 0.1, 0.1], heat: hot ? 0.85 : 0.05, sparks: hot, life: 4.2 }); } catch (e) { } }
        }
      } else {
        if (stormHelices) { for (const h of stormHelices) h.end(); stormHelices = null; }
        if (stormCollar) { stormCollar.end(); stormCollar = null; }
        spectacle.setVortex(false);
        if (twister.phase === 'idle') { stormBolt = 0.35; stormRing = 0; stormDebrisCd = 0; }
      }
      if (twister.phase === 'live') {
        twisterTickAcc += realDt;
        if (twisterTickAcc >= 0.36) {
          twisterTickAcc = 0;
          areaHit(twister.base, 16, 1.9, null, 'tornado');
        }
      } else {
        twisterTickAcc = 0;
      }
      twisterWasPhase = twister.phase;
      const hl = hole.light.power >= twister.light.power ? hole.light : twister.light, bl0 = blast.light.power >= hl.power ? blast.light : hl, bl1 = gather && gather.light.power > bl0.power ? gather.light : bl0, bl = zenith && zenith.light.power > bl1.power ? zenith.light : bl1;
      if (bl.power > flash.power * flash.power) lamp(1, bl.x, bl.y, bl.z, bl.r, bl.c, bl.power); else lamp(1, flash.x, flash.y, flash.z, flash.r, flash.c, flash.power * flash.power);
      const [ground, tree] = fire.lamps();
      lamp(2, ground.x, ground.y, ground.z, 15, [2.2, 0.85, 0.2], ground.power);
      lamp(3, tree.x, tree.y, tree.z, 20, [2.2, 0.85, 0.22], tree.power);
      U.uLampOn.value = lit ? 1 : 0;
      // (a blast leaves its circle branded on the burnt ground for a while)
      let branded = false;
      if (seal <= 0 && blast.brand > 0) { branded = true; target = blast.centre; seal = blast.brand; U.uSeal.value.z = 12; }
      U.uSealSides.value = branded ? 8 : spell.sides;
      sealPower += ((seal > 0 ? seal : 0) - sealPower) * Math.min(1, dt * (seal > 0 ? 8 : 5));
      if (target) { U.uSeal.value.x = target.x; U.uSeal.value.y = target.z; }
      if (!branded) U.uSeal.value.z = sealR || 6; U.uSeal.value.w = sealPower; if (branded) U.uSealCol.value.set(3.4, 0.75, 0.1); else if (spell.key === 'domain' && domainM?.kind === 'void') U.uSealCol.value.set(1.2, 2.6, 5.2); else if (spell.key === 'tornado' && twister.fire > 0.3) U.uSealCol.value.set(5, 1.4, 0.3); else if (spell.key === 'growth') U.uSealCol.value.set(0.85, 1.35, 0.4); else if (spell.key === 'explosion') U.uSealCol.value.set(7, 1.6, 0.3); else U.uSealCol.value.set(col.r * 2.4, col.g * 2.4, col.b * 2.4);
      staff.cast(col, power, circle, kick, dt, spell.sides, cast.gesture);
      // the stream from the staff, for a spell that is poured
      // (a whirlwind is on a lead only once it stands: until then nothing goes from the staff, it all happens over there)
      const pouring = (spell.pour && (spell.key==='frost' ? iceStrike : down)) || tether || moon || (leash && twister.down);
      beamPower += ((pouring ? 1 : 0) - beamPower) * Math.min(1, dt * (pouring ? 10 : 7));
      if (pouring) { beamKind = spell.key; if (moon) beamTo.copy(gather.centre); else if (tether) beamTo.copy(hole.centre); else if (leash) beamTo.copy(twister.base).setY(twister.base.y + 5); else if (target) beamTo.copy(target); else beamTo.copy(tip).addScaledVector(dir, Math.min(hit.dist, reach)); }
      const span = tip.distanceTo(beamTo);
      if (beamKind === 'tornado') beam.set(tip, beamTo, 0, 0.012, 0.35, [0.25, 0.7, 0.75], [0.9, 1, 1], beamPower * 0.4);
      else if (beamKind === 'gather') beam.set(tip, beamTo, 0, 0.01, 0.2, [0.75, 0.7, 0.55], [1, 0.98, 0.9], beamPower * 0.55);
      else if (beamKind === 'singularity') beam.set(tip, beamTo, 0, 0.012, 0.28, [1,.42,.09], [1,.92,.7], 0);
      else if (beamKind === 'frost') beam.set(tip, beamTo, 0, 0.02, 0.5, [0.16, 0.5, 1], [0.75, 0.95, 1], beamPower * 1.3);
      else beam.set(tip, beamTo, (7 * (span / 15) ** 2) / 8, 0.02, 0.36, [0.25, 0.85, 0.15], [1, 0.9, 0.4], beamPower * 1.1);
      spectacle.update(dt, camera, realDt);
      elements.end();
      kick = Math.max(0, kick - dt * 5);
    },
    // (for the probes: what the ground seal is doing, and whether a blast left one branded)
    __seal: () => ({ z: U.uSeal.value.z, w: U.uSeal.value.w, x: U.uSeal.value.x, y: U.uSeal.value.y, col: U.uSealCol.value.toArray(), brand: blast.brand, phase: blast.phase }),
  };
  select(0);
  return api;
}
