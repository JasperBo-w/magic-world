// Magic: a meadow, seen through the eyes of whoever is walking in it, staff in hand.
//   ?capture       no clock: window.lab.step(dt, n) advances it (for stills and films)
//   ?patch-test=1  as Patch's test opens it: it begins by itself once loaded, never pauses, and reads no controller;
//                  the rival walks about and never attacks, so whoever is walked by the test's keys is never down
//   ?nostaff       the staff is not drawn
//   ?marks         a burnt patch and a frozen one by the start
//   ?noruin        no ruin (the thing there is to break), and so no physics
//   ?sandbox       no duel: the meadow as it was, with all spells and the buildings, and a wizard who rehearses
//   ?bot=0..1      how well the other wizard fights (0.2)
//   ?calm          the other wizard begins calm: he moves and never attacks
//   ?asleep        he begins still: he stands where he is and does nothing (T goes round: fights, calm, still)
//   ?nowizard      no wizards: neither the one by the start nor your own
//   ?still         the wizard by the start stands still (for stills of him)
//   ?first         begins seen through your own eyes, not from behind your wizard (V changes the view)
//   ?quality=...   auto (smooth first), high, balanced or low; auto drops resolution if frames stay slow
import * as THREE from 'three';
import { createAir, SUN } from './air.js';
import { createWorld } from './meadow/world.js';
import { loadSolarBlade } from './solar-blade.js';
import { createStaff } from './staff.js';
import { createPage } from './page.js';
import { Walker } from './player.js';
import { createAvatar } from './avatar.js';
import { Input } from './input.js';
import { createTouchControls } from './touch.js';
import { createFx } from './fx.js';
import { createFire } from './fire.js';
import { createFlames } from './flames.js';
import { createBeam } from './beam.js';
import { createRuin } from './ruin.js';
import { apothecary, atlas, forge, tavern } from './entrance-plan.js';
import { stairXs } from './ramparts.js';
import { academy } from './academy-plan.js';
import { createAcademyCast } from './academy-cast.js';
import { firstHunt } from './first-hunt.js';
import { createBlast } from './blast.js';
import { createHole } from './hole.js';
import { createGather } from './gather.js';
import { createZenith } from './zenith.js';
import { createTwister } from './twister.js';
import { createSpells, SPELLS, COLOSSUS } from './spells.js';
import { createPurple } from './purple.js';
import { createGojo } from './gojo.js';
import { createDomain } from './domain.js';
import { createAltar } from './altar.js';
import { createColosseum } from './colosseum.js';
import { createSound } from './sound.js';
import { createTime } from './time.js';
import { spellBar } from './hud.js';
import { loadWizard, rehearse } from './wizard.js';
import { createDuel, RULES } from './duel.js';
import { createNet } from './net.js';
import { createMenu } from './menu.js';
import { createMusic, createHymn, createAnthem } from './music.js';
import { glyph, kindOf, padNow, KINDS } from './pads.js';
import { createCleave } from './cleave.js';
import { createLattice } from './lattice.js';
import { createGiant } from './giant.js';

const q = new URLSearchParams(location.search);
const capture = q.has('capture'), testing = q.has('patch-test');
const askedQuality = (q.get('quality') || 'auto').toLowerCase();
let shakeScale = 1;
let qualityMode = ['auto', 'high', 'balanced', 'low'].includes(askedQuality) ? askedQuality : 'auto';
const coarsePointer = matchMedia('(pointer: coarse)').matches && 'ontouchstart' in window;
const QUALITY_LEVELS = {
  auto: coarsePointer ? [
    { label: 'smooth', ratio: 0.85, shadows: false },
    { label: 'fast', ratio: 0.7, shadows: false },
    { label: 'minimum', ratio: 0.55, shadows: false },
    { label: 'floor', ratio: 0.45, shadows: false },
  ] : [
    { label: 'smooth', ratio: 1, shadows: false },
    { label: 'fast', ratio: 0.8, shadows: false },
    { label: 'minimum', ratio: 0.65, shadows: false },
  ],
  high: [{ label: 'high', ratio: 1.5, shadows: true }],
  balanced: [{ label: 'balanced', ratio: 1, shadows: true }],
  low: [{ label: 'low', ratio: 0.8, shadows: false }],
};
let qualityIndex = 0;
const qualityState = {
  mode: qualityMode,
  ...QUALITY_LEVELS[qualityMode][0],
  pixelRatio: 0,
  frameMs: 0,
  transitions: [],
};
// ?dev: what is there for making the game, kept from players: the rule sets (a Rules page, the keys 5 to 0 and their name
// under the round), the rival calmed or stilled with T, and Settings' menu sounds and looking about.
const dev = q.has('dev');
if (dev) document.body.classList.add('dev');
// A duel, unless the sandbox is asked for: no buildings to break, and the duel's own spells in place of the sandbox's.
// (And unless there is no wizard to fight as: a copy of the repository has none, and is the sandbox. Said further down.)
let duelling = !q.has('sandbox') && !q.has('nowizard');
// What is missing from this copy, said where it is seen: one line at the foot of the page.
const lacking = [];
// 版本戳：显示当前加载的主包哈希（每次构建必然不同，用于确认刷新）
document.getElementById('ver-x').textContent = 'build ' + (import.meta.url.match(/index-([^.]*).js/)?.[1] ?? '?');
const lack = (text) => { lacking.push(text); const note = document.getElementById('note'); if (note) { note.textContent = lacking.join(' · '); note.hidden = false; } };
if (q.has('shot')) document.body.classList.add('shot');
const timings = {};
let mark = performance.now();
const lap = (name) => { const now = performance.now(); timings[name] = Math.round(now - mark); mark = now; };
const loading = document.getElementById('loading');
// The cover is over everything while the meadow is made, and until they begin.
const title = document.getElementById('title'), bar = document.getElementById('sigil');
if (capture) title?.remove();
let shown = true, loaded = false, told = 0.02, begun = capture, paused = false;
// (the title, where the game is a duel: the meadow is alive behind the menu, and seen from an eye that goes slowly by)
let titled = false, titleT = 0, leaveTitle = null, menuUp = false;
// (a menu over a game: what is typed and moved is the menu's, not the wizard's, whether or not the game has stopped)
let deaf = false;
const titleEye = { position: new THREE.Vector3(), target: new THREE.Vector3() };
const say = (text) => { told = Math.min(0.95, told + 0.1); if (loading) loading.textContent = text; bar?.style.setProperty('--p', told); };
const turn = () => new Promise((resolve) => setTimeout(resolve, 0));
// If making the game fails, they are told so, and are not left looking at a circle that will never close.
let ready = false;
const failed = (e) => { if (ready || !loading?.isConnected) return; loading.textContent = '无法启动：请刷新页面'; loading.classList.add('failed'); console.error('loading failed:', e?.reason ?? e?.error ?? e?.message ?? e); };
addEventListener('error', failed);
addEventListener('unhandledrejection', failed);

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
const qualityRatio = () => capture ? 1 : Math.min(devicePixelRatio, qualityState.ratio);
renderer.setPixelRatio(qualityRatio());
renderer.setSize(innerWidth, innerHeight);
renderer.autoClear = false;
// A browser with its hardware acceleration off draws on the processor: a frame takes seconds, and loading minutes.
// They are told what to change, at once, and nothing more is made. (?slow: go on all the same.)
{
  const gl = renderer.getContext(), named = gl.getExtension('WEBGL_debug_renderer_info');
  const card = named ? String(gl.getParameter(named.UNMASKED_RENDERER_WEBGL)) : '';
  if (!capture && !q.has('slow') && /swiftshader|llvmpipe|softpipe|software|basic render/i.test(card)) {
    if (loading) { loading.textContent = '请在浏览器设置中开启硬件加速'; loading.classList.add('failed'); }
    console.warn('drawn on the processor:', card);
    await new Promise(() => {});
  }
}
renderer.shadowMap.enabled = qualityState.shadows;
renderer.shadowMap.type = THREE.PCFShadowMap;
document.getElementById('view').appendChild(renderer.domElement);
// Listened for from the start, not once loaded: the page may go fullscreen while the world is still being made.
const fitting = [];
let fitW = 0, fitH = 0;
function fitView() {
  fitW = innerWidth; fitH = innerHeight;
  const now = renderer.getSize(new THREE.Vector2());
  if (now.x !== innerWidth || now.y !== innerHeight) renderer.setSize(innerWidth, innerHeight);
  for (const fit of fitting) fit();
}
addEventListener('resize', fitView);
function setQualityLevel(index, reason = 'manual') {
  const levels = QUALITY_LEVELS[qualityMode];
  qualityIndex = Math.max(0, Math.min(levels.length - 1, index));
  Object.assign(qualityState, levels[qualityIndex]);
  qualityState.pixelRatio = qualityRatio();
  renderer.setPixelRatio(qualityState.pixelRatio);
  renderer.shadowMap.enabled = qualityState.shadows;
  document.body.dataset.quality = qualityState.label;
  qualityState.transitions.push({ at: Math.round(performance.now()), label: qualityState.label, reason });
  if (qualityState.transitions.length > 8) qualityState.transitions.shift();
  fitView();
}
setQualityLevel(0, 'initial');

const scene = new THREE.Scene();
lap('start');
const air = createAir();
const world = await createWorld({ air, renderer, scene, say, turn });
const camera = new THREE.PerspectiveCamera(world.fov, innerWidth / innerHeight, 0.12, world.far);
const guardGroundPose = new THREE.Vector3();
fitting.push(() => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });
// ?marks: a burnt patch and a frozen one by the start, to see that the ground takes what magic will write to it
if (q.has('marks')) { world.mark(-5, 27, 4.5, 0, 1); world.mark(5.5, 26, 4.5, 1, 1); }
lap('world');

say('拿起法杖');
await turn();
await loadSolarBlade();
const walker = new Walker(world);
const staff = q.has('nostaff') ? null : createStaff({ air, atlas: world.atlas });
if (staff) { staff.resize(innerWidth / innerHeight); fitting.push(() => staff.resize(innerWidth / innerHeight)); }
// Wizards: the figure every player is seen as. One is your own, seen only when the view is from behind him (V);
// the other stands for another player, and for now goes through what a player does by himself, a few paces along the way.
const wizards = q.has('nowizard') ? null : await loadWizard({ air, world, scene }).catch((e) => { console.warn('no wizard:', e?.message ?? e); return null; });
// (no wizard in this copy: then there is no duel, and it is the sandbox whole, with its spells and its buildings)
if (duelling && !wizards) {
  duelling = false;
  lack('对战角色资源缺失，已切换到自由沙盒');
  console.info('Duel: none, since public/people/wizard.glb is not here. MISSING_ASSETS.md in the repo says what he is and how to get him. The sandbox plays as it is.');
}
const other = wizards?.make() ?? null, me = wizards?.make() ?? await createAvatar({ scene });
if (other) { const s = world.start; other.place(s.x + Math.sin(s.yaw) * 7, s.z + Math.cos(s.yaw) * 7, s.yaw + Math.PI); }
const drill = other && !q.has('still') && !duelling ? rehearse(other, world) : null;
if (me) me.body.visible = false;
let third = (q.has('third') || Boolean(wizards)) && !q.has('first');
// (what the spell in hand is doing, as the staff is told it: your own wizard is told the same)
const spellNow = { colour: '#58d8ff', power: 1, circle: 0, kick: 0 };
if (staff) {
  const cast0 = staff.cast, tip0 = staff.tip;
  staff.cast = (colour, power, circle, kick, dt, sides, skill) => { spellNow.colour = colour; spellNow.power = power; spellNow.circle = circle; spellNow.kick = kick; cast0(colour, power, circle, kick, dt, sides, skill); };
  // (seen from behind, a spell leaves the staff he holds, not the one before the eye)
  staff.tip = (eye, out) => (third && me ? me.held.heart(out) : tip0(eye, out));
}
// Blue leaves from the actual palms; Red leaves from the charge point above the raised fingers.
// First-person hands live in the staff's own scene, so their points are
// brought through the world eye here.
const handAt = (side, out, anchor = 'palm') => {
  if (third && me?.handAnchor) return me.handAnchor(side, anchor, out);
  if (third && me?.held?.heart) return me.held.heart(out);
  return staff.hands.anchor(side, anchor, out).applyQuaternion(camera.quaternion).add(camera.position);
};
const input = new Input(renderer.domElement, { pads: !capture && !testing && !q.has('nopad') });
const touch = createTouchControls({ onFirstTouch: () => { if (!begun) start(true); } });
input.touch = touch.state;
const post = createPage(renderer, { samples: coarsePointer ? 2 : 4 });
// magic: what is seen of it in the air, the fire that spreads by itself, and the spells
const fx = createFx(air);
scene.add(fx.group);
// things to break: what is built in the meadow, standing on Patch's destruction physics. Where there is no WebGPU, none.
// (They are raised before the fire is made: nothing grows through their paving, so nothing burns there.)
say('立起围墙');
await turn();
const ruin = q.has('noruin') || duelling ? null : await createRuin({ air, meadow: world, scene, fx, say, turn, slowCard: Number(q.get('slowcard')) || 1 }).catch((e) => { console.warn('no buildings:', e); return null; });
const colosseum = !duelling ? await createColosseum({ scene, air, world }).catch((e) => { console.warn('no colosseum:', e); return null; }) : null;
world.blockers = (f) => { ruin?.block(f); colosseum?.block(f); world.capBlock?.(f); };
// (no WebGPU, or it failed: the meadow and the spells are all there, the buildings are not, and they are told why)
if (!ruin && !q.has('noruin') && !duelling) lack('浏览器未启用 WebGPU，建筑暂不可用');
lap('ruin');
const academyCast = ruin ? createAcademyCast(scene, air, ruin) : null;
const flames = createFlames(air);
scene.add(flames.mesh);
const fire = createFire({ world, air, fx, flames });
const spellsBar = spellBar(document.getElementById('spells'), SPELLS);
const beam = createBeam(air);
scene.add(beam.mesh);
// (the ground is dug where there are no duels: in one, both would have to see the same holes)
world.digs = !duelling && !q.has('nodig');
const blast = createBlast({ air, world, fx, fire, ruin, scene });
const hole = createHole({ air, world, fx, fire, ruin, scene });
const twister = createTwister({ air, world, fx, fire, ruin, scene });
// (Gather is the sandbox's: what it does to the ground and the buildings is not something two could share in a duel)
const gather = !duelling ? createGather({ air, world, fx, ruin, scene, fire, quality: q.has('gq') ? Number(q.get('gq')) : null, heard: (what, o) => sound?.cue(what, o) }) : null;
// (and its music: fetched when the spell is first taken up, not before)
const zenith = !duelling ? createZenith({ air, world, fx, ruin, scene, fire, heard: (what, o) => sound?.cue(what, o) }) : null;
// (Zenith's music)
const anthem = zenith && !testing && !q.has('nosound') && !q.has('nomusic') ? createAnthem({ ctx: () => sound?.ctx }) : null;
const hymn = gather && !testing && !q.has('nosound') && !q.has('nomusic') ? createHymn({ ctx: () => sound?.ctx }) : null;
const time = createTime({ air, world, fx, fire, ruin, blast, hole, twister, scene });
fitting.push(() => time.resize(innerHeight * renderer.getPixelRatio()));
// (the Cleave draws its stroke in the scene and runs its own instant; its sounds go to the sound, which is made further down)
const cutTip = document.getElementById('cut-tip');
const giant = staff && !duelling && COLOSSUS ? createGiant({ air, world, ruin, fx, scene, wizards, heard: (what, o) => sound?.cue(what, o) }) : null;
const cleave = staff && !duelling ? createCleave({ air, world, ruin, fx, scene, camera, heard: (what, o) => sound?.cue(what, o) }) : null;
const hearWrap = (what, o) => { try { sound?.cue(what, o); } catch (e) {} };
const purpleM = staff && !duelling ? createPurple({
  air, world, fx, ruin, scene, camera, handAt, isThird: () => third, heard: hearWrap,
}) : null;
const gojoM = staff && !duelling ? createGojo({ air, world, fx, ruin, scene, heard: hearWrap }) : null;
const domainM = staff && !duelling ? createDomain({ air, world, fx, fire, ruin, scene, camera, cleave, heard: hearWrap }) : null;
// (the lattice is cleave's grid variant: thrown with the right button while the Cleave is selected)
const gridM = staff && !duelling ? createLattice({ scene, world, ruin, fx, heard: hearWrap }) : null;
const hunt = staff && !duelling && q.has('sandbox') && q.has('hunt')
  ? firstHunt({scene,air,world,walker,ruin,fx,cue:(what,options={})=>sound?.cue(what,options)}) : null;
const altar = staff && !duelling ? createAltar({ scene, air, world, fx, fire, ruin, walker, say: hearWrap }) : null;
const spells = staff && !duelling ? createSpells({ hunt, altar, purple: purpleM, gojo: gojoM, domain: domainM, lattice: gridM, world, air, fx, fire, staff, beam, ruin, blast, hole, twister, time, cleave, giant, gather, zenith, camera, walker, scene, handAt, dom: renderer.domElement, isThird: () => third, npc: drill, onSelect: (i) => { spellsBar.select(i); if (SPELLS[i]?.key === 'gather') hymn?.ready(); if (SPELLS[i]?.key === 'zenith') anthem?.ready(); } }) : null;
spellsBar.select(spells?.selected ?? 0);
fitting.push(() => post.resize());
lap('staff');

// Sound. A film of the game is made with no clock and no sound card: then the sound is worked out alongside, frame by
// frame, only when it is asked for (?capture&sound=<seconds>).
// (If a browser will not make it, the game is played without: it is never a reason not to load.)
let onQuiet = null;
const sound = q.has('nosound') || (capture && !q.get('sound')) ? null : (() => { try { return createSound({ offline: capture ? Number(q.get('sound')) : 0 }); } catch (e) { console.warn('no sound:', e); return null; } })();
if (sound && !capture) {
  for (const what of ['pointerdown', 'keydown']) addEventListener(what, () => sound.wake());
  addEventListener('keydown', (e) => { if (e.code === 'KeyM') { sound.quiet = !sound.quiet; onQuiet?.(sound.quiet); } });
}

if (sound && spells) spells.hear = (what, o) => sound.cue(what, o);

// The duel: you and the other wizard, by the same rules.
const duel = duelling && me && other ? createDuel({ world, air, fx, scene, camera, walker, staff, me, other, sound, dom: capture ? null : renderer.domElement, view: () => third, skill: q.has('bot') ? Math.min(1, Math.max(0, Number(q.get('bot')))) : 0.2, calm: q.has('calm') || testing, asleep: q.has('asleep'), dev, set: q.get('rules') ?? 'duel' }) : null;
// Another player to fight, where the game is played on Patch (net.js); what the page does about it is said further down.
let onNet = null;
const net = duel ? createNet({ duel, onChange: (s) => onNet?.(s) }) : null;
if (duel) { document.getElementById('spells').hidden = true; const h = document.getElementById('hint'); if (h) h.innerHTML = 'WASD 移动　左键 火焰 / 闪电　右键 护盾　F 石墙　Q 爆炸　E 霜冻　P 菜单'; }

// The one clock. Everything that moves is a function of it; `pace` is how fast it runs (1 as a rule).
const clock = { pace: 1 };
let padCast = false;
let free = null;
let shaking = 0;
const blastAt = new THREE.Vector3(), behind = new THREE.Vector3(), anchor = new THREE.Vector3(), eyeAt = { position: new THREE.Vector3() };
// The sandbox put back as it was: the buildings raised again, every tree standing, the ground unburnt and unfrozen,
// the earth untorn, no fire anywhere, nothing in the air. Whoever plays stays where they stand. (R, or the top button held.)
const state0 = world.state.data.slice(), woods0 = world.trees.map((t) => (t ? [t.burnt ?? 0, t.frost ?? 0] : null));
const resetTip = document.getElementById('reset-tip');
if (resetTip) resetTip.hidden = Boolean(duel) || !spells || capture;
const skyTip = document.getElementById('sky-tip');
if (skyTip) skyTip.hidden = capture;
const syncSkyTip = () => {
  if (!skyTip) return;
  const w = skyTip.querySelector('.w');
  if (w) w.textContent = world.night?.active ? '晨光草甸' : '星河夜空';
};
function toggleSkyMode() {
  const st = world.toggleNight?.();
  syncSkyTip();
  if (skyTip) {
    skyTip.classList.remove('done'); void skyTip.offsetWidth; skyTip.classList.add('done');
    setTimeout(() => skyTip.classList.remove('done'), 450);
  }
  return st;
}
syncSkyTip();
const treeTip = document.getElementById('tree-tip');
const tourTrees = world.trees.filter((t) => t && t.id >= 35 && t.id <= 42);
let tourTreeAt = -1;
if (treeTip) treeTip.hidden = Boolean(duel) || !spells || capture;
const wideQ = new THREE.Quaternion(), wideM = new THREE.Matrix4();
function tourTree(step = 1) {
  if (!spells || duel || !tourTrees.length) return null;
  tourTreeAt = (tourTreeAt + step + tourTrees.length) % tourTrees.length;
  const t = tourTrees[tourTreeAt];
  const dx = t.x - world.home[0], dz = t.z - world.home[1], d = Math.max(1e-4, Math.hypot(dx, dz));
  const x = t.x - (dx / d) * 5, z = t.z - (dz / d) * 5;
  walker.place(x, z, Math.atan2(t.x - x, t.z - z));
  walker.pitch = 0.03;
  tick(1 / 60);
  if (treeTip) {
    treeTip.querySelector('.w').textContent = `试点树 ${tourTreeAt + 1}/${tourTrees.length} · ID${t.id}`;
    treeTip.classList.remove('done'); void treeTip.offsetWidth; treeTip.classList.add('done');
    setTimeout(() => treeTip.classList.remove('done'), 450);
  }
  return { index: tourTreeAt, count: tourTrees.length, id: t.id, x: walker.feet.x, z: walker.feet.z };
}
const TOWN_STOPS = [
  { name: '古碑召唤祭坛', x: 5, z: -18, fx: 5, fz: -31, pitch: -0.04 },
  { name: '古罗马大斗兽场 · 竞技沙场', x: -24, z: -340, fx: 12, fz: -340, pitch: -0.10 },
  { name: '古罗马大斗兽场 · 凯旋门大道', x: 0, z: -178, fx: 0, fz: -340, pitch: -0.10 },
  { name: '奥术高塔', x: 90, z: -84, fx: 124, fz: -84, pitch: -0.22 },
  { name: '集市酒馆', x: -18, z: 36, fx: -22, fz: 48 },
  { name: '西河石桥', x: -34, z: 16, fx: -34, fz: 5 },
  { name: '东区市政厅', x: 44, z: 26, fx: 58, fz: 38 },
  { name: '东翼城塞', x: 102, z: 4, fx: 118, fz: 12 },
  { name: '南区庄园', x: -40, z: -38, fx: -52, fz: -52 },
  { name: '西翼哨所', x: -106, z: -18, fx: -120, fz: -12 },
  { name: '北谷远村', x: 18, z: 110, fx: 10, fz: 124 },
  { name: '北谷山门', x: 56, z: 143, fx: 56, fz: 118, pitch: -0.144 },
  { name: '东岭风车坡', x: 118, z: 87, fx: 118, fz: 66, pitch: -0.32 },
  { name: '星泉广场', x: 42, z: 76.8, fx: 56, fz: 88.3, pitch: -0.305 },
];
const townTip = document.getElementById('town-tip');
let tourTownAt = -1;
if (townTip) townTip.hidden = Boolean(duel) || !spells || capture;
function tourTown(step = 1) {
  if (!spells || duel || !TOWN_STOPS.length) return null;
  tourTownAt = (tourTownAt + step + TOWN_STOPS.length) % TOWN_STOPS.length;
  const s = TOWN_STOPS[tourTownAt];
  walker.place(s.x, s.z, Math.atan2(s.fx - s.x, s.fz - s.z));
  walker.pitch = s.pitch ?? 0.02;
  tick(1 / 60);
  if (townTip) {
    const w = townTip.querySelector('.w');
    if (w) w.textContent = `${tourTownAt + 1}/${TOWN_STOPS.length} ${s.name}`;
    townTip.classList.remove('done'); void townTip.offsetWidth; townTip.classList.add('done');
    setTimeout(() => townTip.classList.remove('done'), 450);
  }
  return { index: tourTownAt, count: TOWN_STOPS.length, name: s.name, x: walker.feet.x, z: walker.feet.z };
}
const ruinTip = document.getElementById('ruin-tip'), ruinNum = ruinTip?.querySelector('b');
if (ruinTip) ruinTip.hidden = Boolean(duel) || !spells || !ruin || capture;
const flyTip = document.getElementById('fly-tip');
if (flyTip) flyTip.hidden = Boolean(duel) || !spells || capture;
let lastFlying = null, flyTrailT = 0, flyFov = 0;
function syncFlyTip(pulse = false) {
  if (!flyTip) return;
  const on = Boolean(walker.flying);
  if (on !== lastFlying) {
    lastFlying = on;
    flyTip.classList.toggle('on', on);
    const w = flyTip.querySelector('.w');
    if (w) w.textContent = on ? '飞行中 · 空格上升 / Alt 下降' : '自由飞行';
  }
  if (pulse) {
    flyTip.classList.remove('done'); void flyTip.offsetWidth; flyTip.classList.add('done');
    setTimeout(() => flyTip.classList.remove('done'), 450);
  }
}
function setFlightMode(on) {
  if (!spells || duel || walker.kit || walker.aloft != null) return false;
  const was = walker.flying;
  const now = walker.setFlight(on);
  if (!was && now) {
    const f = walker.feet;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * 6.283;
      fx.spawn({ kind: 7, x: f.x + Math.cos(a) * 0.65, y: f.y + 0.2, z: f.z + Math.sin(a) * 0.65, vx: Math.cos(a) * 1.6, vy: 0.4, vz: Math.sin(a) * 1.6, life: 0.42, size: [0.22, 0.34], colour: HOP_COLOUR });
    }
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * 6.283;
      fx.spawn({ kind: 3, x: f.x + Math.cos(a) * 0.35, y: f.y + 0.3 + i * 0.08, z: f.z + Math.sin(a) * 0.35, vx: Math.cos(a) * 1.2, vy: 1.5, vz: Math.sin(a) * 1.2, life: 0.45, size: [0.16, 0.03], colour: HOP_COLOUR });
    }
    sound?.cue('windThrow', { charge: 0.15 });
  }
  syncFlyTip(true);
  return now;
}
function toggleFlightMode() {
  return setFlightMode(!walker.flying);
}
syncFlyTip();
let lastBroken = -1, ruinFlash = 0;
function syncRuinTip() {
  if (!ruinNum) return;
  const n = ruin?.broken ?? 0;
  if (n === lastBroken) return;
  const grew = lastBroken >= 0 && n > lastBroken;
  lastBroken = n;
  ruinNum.textContent = n.toLocaleString();
  if (grew && ruinTip) {
    ruinTip.classList.add('done');
    clearTimeout(ruinFlash);
    ruinFlash = setTimeout(() => ruinTip.classList.remove('done'), 260);
  }
}
syncRuinTip();
function resetMeadow() {
  if (!spells || duel) return;
  if (resetTip) { resetTip.classList.add('done'); setTimeout(() => resetTip.classList.remove('done'), 450); }
  spells.reset();
  time.forget();
  // (the ground first, filled where it was dug: then what stands on it is put back)
  world.unbare(0);
  world.unboil?.();
  ruin?.reset();
  altar?.reset();
    academyCast?.reset();
  syncRuinTip();
  fire.reset();
  if (hunt) {
    hop.t=hop.wait=hop.up=0; hop.since=9;
    hunt.reset();
    me?.body.position.copy(walker.feet);
  }
  world.state.data.set(state0); world.state.touch();
  world.trees.forEach((t, i) => { if (!t || !woods0[i]) return; t.burnt = woods0[i][0]; t.frost = woods0[i][1]; t.burning = 0; t.warm = 0; t.shake = 0; world.treeChanged(t); });
}
// The sandbox has rapid-tap dash: pressing Shift chains dashes immediately (even mid-dash or mid-air),
// and upward with Space held. It has no medallion: it is not a spell.
const hop = { t: 0, way: [0, 0], up: 0, far: 0, wait: 0, since: 9, count: 0 }, HOP_COLOUR = [0.75, 0.95, 1];
let lastAirSteps = 0;
function gustOn(dt, inp) {
  const D = RULES.dash;
  hop.wait = Math.max(0, hop.wait - dt);
  if (walker.steps !== lastAirSteps) {
    lastAirSteps = walker.steps;
    // Crisp airy step ring under feet on each mid-air infinite jump
    const f = walker.feet;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * 6.283;
      fx.spawn({ kind: 7, x: f.x + Math.cos(a) * 0.52, y: f.y + 0.08, z: f.z + Math.sin(a) * 0.52, vx: Math.cos(a) * 1.4, vy: -0.25, vz: Math.sin(a) * 1.4, life: 0.34, size: [0.16, 0.24], colour: HOP_COLOUR });
    }
    sound?.cue('windThrow', { charge: 0 });
  }
  if (inp.jump && hop.t > 0 && hop.up === 0) {
    // Allow seamless Space jump out of a horizontal dash
    hop.t = 0;
    walker.hang = false;
  }
  if (inp.dash && hop.wait <= 0 && !paused) {
    const sy = Math.sin(walker.yaw), cy = Math.cos(walker.yaw), x = inp.move.y * sy - inp.move.x * cy, z = inp.move.y * cy + inp.move.x * sy, l = Math.hypot(x, z);
    if (inp.jumpHeld) { hop.up = l > 0.1 ? 0.87 : 1; hop.way = l > 0.1 ? [(x / l) * 0.5, (z / l) * 0.5] : [0, 0]; hop.far = D.up; }
    else if (walker.flying && inp.descend) { hop.up = l > 0.1 ? -0.6 : -0.9; hop.way = l > 0.1 ? [(x / l) * 0.75, (z / l) * 0.75] : [0, 0]; hop.far = D.up; }
    else { hop.up = 0; hop.way = l > 0.1 ? [x / l, z / l] : [sy, cy]; hop.far = D.far; }
    hop.t = D.takes; hop.wait = 0.06; hop.count++;
    // (where he left: a ring of runes, and the grass's leaves thrown up)
    const f = walker.feet;
    for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; fx.spawn({ kind: 7, x: f.x + Math.cos(a) * 0.7, y: f.y + 0.25, z: f.z + Math.sin(a) * 0.7, vx: Math.cos(a) * 1.5, vy: 0.8, vz: Math.sin(a) * 1.5, life: 0.5, size: [0.2, 0.3], colour: HOP_COLOUR }); }
    for (let i = 0; i < 14; i++) fx.spawn({ kind: 4, x: f.x + fx.rnd(0.5), y: f.y + 0.2, z: f.z + fx.rnd(0.5), vx: -hop.way[0] * 3 + fx.rnd(2), vy: 2 + 2 * Math.random(), vz: -hop.way[1] * 3 + fx.rnd(2), life: 0.9 + 0.6 * Math.random(), size: [0.07, 0.07], colour: [0.36, 0.7, 0.24], grav: -6, drag: 1, spin: fx.rnd(8) });
    sound?.cue('windThrow', { charge: 0 });
  }
  if (hop.t > 0) {
    // (fastest as it takes him, easing as it sets him down; he does not fall while it has him)
    const sp = (hop.far / D.takes) * 3 * (hop.t / D.takes) ** 2, f = walker.feet;
    walker.shove(hop.way[0] * sp * dt, hop.way[1] * sp * dt);
    const floorNow = (world.walk ?? world.ground)(f.x, f.z, f.y);
    f.y = Math.max(floorNow + (walker.flying ? 0.05 : 0), Math.min(floorNow + 120, f.y + hop.up * sp * dt));
    walker.vel.y = 0; walker.hang = true;
    if (hop.up > 0) walker.grounded = false;
    // (the gust he rides is seen: a ribbon of light and moving air where he has just been)
    for (let q = Math.max(2, sp * dt * 7); q > 0; q--) {
      const back = Math.random() * sp * dt, x = f.x - hop.way[0] * back, z = f.z - hop.way[1] * back, y = f.y + 0.25 + 1.5 * Math.random();
      fx.spawn({ kind: 3, x: x + fx.rnd(0.25), y, z: z + fx.rnd(0.25), vx: hop.way[0] * 2 + fx.rnd(0.6), vy: fx.rnd(0.6), vz: hop.way[1] * 2 + fx.rnd(0.6), life: 0.45 + 0.4 * Math.random(), size: [0.14, 0.03], colour: HOP_COLOUR });
      if (q % 2 < 1) fx.spawn({ kind: 5, x, y, z, vx: hop.way[0] * 20, vy: 0, vz: hop.way[1] * 20, life: 0.22 + 0.15 * Math.random(), size: [0.016, 0.016], colour: [0.92, 1, 0.96], alpha: 0.6, rot: 30 + 30 * Math.random() });
    }
    fx.spawn({ kind: 6, x: f.x, y: f.y + 1.0, z: f.z, life: 0.32, size: [1.5, 0.5], colour: HOP_COLOUR, alpha: 0.22 });
  }
  const rode = hop.t; hop.t = Math.max(0, hop.t - dt);
  // (as it sets him down he keeps some of its speed: a jump made then goes far)
  if (rode > 0 && hop.t <= 0) {
    walker.vel.x += hop.way[0] * D.carry; walker.vel.z += hop.way[1] * D.carry;
    if (walker.flying) walker.vel.y = hop.up * 4;
    else if (hop.up > 0) walker.vel.y = 2;
    walker.hang = false;
  }
  if (walker.flying && hop.t <= 0 && !paused) {
    flyTrailT += dt;
    const interval = walker.speed > 12 ? 0.06 : 0.16;
    if (flyTrailT >= interval) {
      flyTrailT = 0;
      const f = walker.feet;
      fx.spawn({ kind: 3, x: f.x + fx.rnd(0.32), y: f.y + 0.12 + Math.random() * 0.2, z: f.z + fx.rnd(0.32), vx: -walker.vel.x * 0.12 + fx.rnd(0.5), vy: -0.35 + fx.rnd(0.3), vz: -walker.vel.z * 0.12 + fx.rnd(0.5), life: 0.35 + 0.2 * Math.random(), size: [0.12, 0.025], colour: HOP_COLOUR });
    }
  } else {
    flyTrailT = 0;
  }
  hop.since = hop.t > 0 ? 0 : hop.since + dt;
}
// 一帧里的一段代码抛异常，后面的技能更新和绘制就全跳过 —— 画面上看起来就是「技能用不了、声音也没了」。
// 每个可能抛的环节单独兜住：写进 #ver 和 lab.errors，帧继续跑。异常不再能让游戏停摆。
const tickErrs = [];
function safe(what, fn) {
  try { return fn(); }
  catch (e) {
    const msg = what + ': ' + (e && e.message ? e.message : e);
    if (!tickErrs.includes(msg)) {
      tickErrs.push(msg); if (tickErrs.length > 20) tickErrs.shift();
      console.error('[frame]', what, e);
      const v = document.getElementById('ver');
      if (v) v.textContent = 'ERR ' + msg.slice(0, 90);
    }
    return undefined;
  }
}
function tick(dt) {
  dt = Math.min(dt, 1 / 20);
  // (a blast all but stops time for the instant it lands)
  // (and the spell of time stops it, and winds it back)
  // (and the Cleave stops it for its instant)
  const pace = clock.pace * blast.pace * hole.pace * time.pace * (spells?.worldPace ?? 1) * (cleave?.pace ?? 1) * (giant?.pace ?? 1) * (gather?.pace ?? 1) * (zenith?.pace ?? 1), back = time.back;
  // The stand may advance only the current contact's debris, never the world clock.
  const punchDt = spells?.standAttacking ? dt : 0;
  // (a singularity opens the eye wider)
  const wantFlyFov = !duel && walker.flying ? Math.min(7, Math.max(0, (walker.speed - 11) / 11) * 6.5) : 0;
  flyFov += (wantFlyFov - flyFov) * (1 - Math.exp(-dt * 7));
  const fovNow = world.fov + hole.fov + (gather?.fov ?? 0) + (zenith?.fov ?? 0) + (duel?.fov ?? 0) + (cleave?.fov ?? 0) + (giant?.fov ?? 0) + (spells?.atomicFov ?? 0) + (duel ? 0 : 9 * Math.sin(Math.PI * Math.min(1, hop.t / RULES.dash.takes))) + flyFov;
  if (Math.abs(camera.fov - fovNow) > 0.01) { camera.fov = fovNow; camera.updateProjectionMatrix(); }
  air.uniforms.uNow.value += dt * pace - dt * back;
  const inp = input.read(dt);
  if (deaf) { inp.move.x = inp.move.y = 0; inp.look.x = inp.look.y = 0; inp.jump = inp.jumpHeld = false; inp.descend = false; inp.flightToggle = false; inp.sprint = false; inp.cast = null; inp.spell = 0; inp.zoom = 0; inp.duel = null; inp.view = false; }
  if (inp.view && me) third = !third;
  duel?.shape(inp);
  if (inp.cast !== null && spells) { if (inp.cast !== padCast) { padCast = inp.cast; if (padCast) spells.press(); else spells.release(); } if (inp.spell) spells.select(spells.selected + inp.spell); }
  if (inp.any) sound?.wake();
  if (inp.reset && !deaf) resetMeadow();
  if (hunt?.ended) {
    inp.move.x=inp.move.y=0;
    inp.jump=inp.jumpHeld=inp.dash=inp.flightToggle=inp.descend=false;
    hop.t=0; walker.hang=false;
  }
  if (resetTip && !resetTip.hidden) resetTip.style.setProperty('--g', inp.resetHold ?? 0);
  // (while the Cleave is drawn the look moves its brush, and the view holds still)
  // (and while its brush is out he stands where he is; the right button, or a pad's left trigger, puts it away)
  if (cleave?.locked && inp.strafe) { cleave.cancel(); inp.flightToggle = false; }
  if (cleave?.steer(inp.look.x, inp.look.y)) { inp.look.x = 0; inp.look.y = 0; inp.move.x = 0; inp.move.y = 0; inp.jump = inp.jumpHeld = false; inp.descend = false; inp.flightToggle = false; inp.sprint = false; inp.dash = false; inp.spell = 0; }
  if (cutTip) cutTip.hidden = cleave?.phase !== 'aim';
  // (while the giant stands they stand where they are, and turn: he turns with them)
  if (giant?.locked) { inp.move.x = 0; inp.move.y = 0; inp.jump = inp.jumpHeld = false; inp.descend = false; inp.flightToggle = false; inp.sprint = false; inp.dash = false; inp.spell = 0; }
  // (and while Zenith holds them in the sky they hang where they are, and look about)
  if (zenith?.locked) { inp.move.x = 0; inp.move.y = 0; inp.jump = inp.jumpHeld = false; inp.descend = false; inp.flightToggle = false; inp.sprint = false; inp.dash = false; inp.spell = 0; }
  // (the Cleave's stopped and slowed time is his as well: he walks, jumps and falls as slowly as the world goes, and
  // only his look is his own. Otherwise he ran about at full speed among things hanging in the air.)
  if (spells?.atomicLocked) { inp.move.x = inp.move.y = 0; inp.look.x = inp.look.y = 0; inp.jump = inp.jumpHeld = false; inp.descend = false; inp.flightToggle = false; inp.sprint = false; inp.dash = false; inp.spell = 0; inp.cast = null; }
  // 霸王色漫步态：自动向前沉稳慢走（约 1.45m/s），按 WASD 可按慢走速度自由转向与走位，屏蔽冲刺/闪避
  if (spells?.hakiWalk) {
    if (Math.hypot(inp.move.x, inp.move.y) > 0.05) {
      inp.move.x *= 0.36;
      inp.move.y *= 0.36;
    } else {
      inp.move.x = 0;
      inp.move.y = 0.34;
    }
    inp.sprint = false;
    inp.dash = false;
  }
  if (inp.flightToggle && spells && !duel && !paused && walker.aloft == null) toggleFlightMode();
  walker.update(dt * (cleave?.pace ?? 1), inp);
  syncFlyTip();
  if (spells && !duel) gustOn(dt * (cleave?.pace ?? 1), inp);
  // (the title's eye: behind your own wizard and to his left, a little above his shoulder, swaying slowly. It looks
  // along the way he faces and a little to the left of it, so that he stands large in the right of the view with
  // his rival beyond him, and the menu has the left.)
  if (titled && duel) {
    titleT += dt;
    const a = duel.you.feet, b = duel.foe.feet, far = Math.hypot(b.x - a.x, b.z - a.z) || 1, dx = (b.x - a.x) / far, dz = (b.z - a.z) / far, lx = dz, lz = -dx;
    const back = 4.3 + 0.35 * Math.sin(titleT * 0.05), side = 2.5 + 0.45 * Math.sin(titleT * 0.071 + 1), ex = a.x - dx * back + lx * side, ez = a.z - dz * back + lz * side;
    titleEye.position.set(ex, Math.max(world.ground(ex, ez) + 0.9, a.y + 1.75 + 0.12 * Math.sin(titleT * 0.09)), ez);
    titleEye.target.set(a.x + dx * 10 + lx * 4.2, a.y + 1.45, a.z + dz * 10 + lz * 4.2);
  }
  const skyShot = hole.shot(walker.feet);
  if (!free && skyShot.k===1 && hole.open) {
    walker.pitch=-.51;
    walker.yaw=Math.atan2(hole.sky.x,hole.sky.z);
  }
  document.body.classList.toggle('singularity-shot',!free && skyShot.k>.30);
  if (free) { camera.position.copy(free.position); camera.lookAt(free.target); } else walker.look(camera);
  eyeAt.position.copy(walker.feet).setY(walker.feet.y + 1.66);
  // (from behind your own wizard: back along the way you look, a little over his right shoulder, never under the ground)
  let closeWall=false;
  if (third && me && !free) {
    // (in a dash the eye is left behind a moment and comes after, so that he is seen to go)
    const keep = duel?.follow ?? (hop.since > 0.7 ? 0 : 6 + 39 * (hop.since / 0.7));
    if (keep > 0) camera.position.copy(anchor.lerp(camera.position, 1 - Math.exp(-dt * keep))); else anchor.copy(camera.position);
    camera.updateMatrixWorld(true);
    camera.position.addScaledVector(behind.setFromMatrixColumn(camera.matrixWorld, 2), hunt?3.95:3.3).addScaledVector(behind.setFromMatrixColumn(camera.matrixWorld, 0), hunt?1.7:0.62);
    camera.position.y = Math.max(camera.position.y + (hunt?1.12:0.22), world.ground(camera.position.x, camera.position.z) + 0.35);
    // Clip the shoulder camera against surviving walls in the shop and towers.
    const onWall=walker.feet.x>25 && walker.feet.x<82 && walker.feet.z>105 && walker.feet.z<121 &&
      (walker.feet.z>115 || stairXs.some(x=>Math.abs(x-walker.feet.x)<1.5));
    const inShops=(Math.abs(walker.feet.z-apothecary.z)<6 && walker.feet.x>apothecary.x-5.6 && walker.feet.x<atlas.x+5.6)
      || (Math.abs(walker.feet.z-forge.z)<5 && walker.feet.x>forge.x-5.6 && walker.feet.x<tavern.x+5.6);
    const inAcademy=Math.abs(walker.feet.x-academy.x)<12 && Math.abs(walker.feet.z-academy.z)<9;
    if (ruin && (hunt || onWall || inShops || inAcademy)) {
      const boom=behind.subVectors(camera.position,eyeAt.position);
      const hit=ruin.sweepBall(eyeAt.position,boom,1,.19);
      if(hit){
        closeWall=hit.time*boom.length()<.86;
        camera.position.copy(eyeAt.position).addScaledVector(boom,closeWall?0:hit.time);
      }
    }
    if (hunt) {
      // Converge the shoulder view on the player's aim line, never snap to the target.
      const depth=THREE.MathUtils.clamp(walker.feet.distanceTo(hunt.state.at),3,10);
      camera.lookAt(camera.getWorldDirection(behind).multiplyScalar(depth).add(eyeAt.position));
    }
  }
  // (the giant: the eye is taken back and up behind him, so that he, they and what he strikes are all in it)
  // (and Zenith: back behind whoever hangs in the sky under their sun)
  const farView = skyShot.k > 0 ? skyShot : giant && giant.view.k > 0 ? giant.view : zenith && zenith.view.k > 0 ? zenith.view : spells?.atomicView?.k > 0 ? spells.atomicView : null, wide = !free && farView ? farView.k : 0;
  if (wide > 0) { camera.updateMatrixWorld(true); wideQ.setFromRotationMatrix(wideM.lookAt(farView.eye, farView.target, camera.up)); camera.position.lerp(farView.eye, wide); camera.quaternion.slerp(wideQ, wide); }
  // (and shakes the eye)
  if (blast.shake + hole.shake + twister.shake + (spells?.shake ?? 0) + (altar?.shake ?? 0) + (gather?.shake ?? 0) + (zenith?.shake ?? 0) + (duel?.shake ?? 0) + (cleave?.shake ?? 0) + (giant?.shake ?? 0) > 0.002) { const s = shakeScale * (blast.shake + hole.shake + (spells?.shake ?? 0) + (altar?.shake ?? 0) + (gather?.shake ?? 0) + (zenith?.shake ?? 0) + twister.shake * 0.5 + (duel?.shake ?? 0) + (cleave?.shake ?? 0) * 0.8 + (giant?.shake ?? 0) * 0.6); shaking += dt; camera.rotateX(Math.sin(shaking * 61) * Math.sin(shaking * 37 + 1) * 0.03 * s); camera.rotateY(Math.sin(shaking * 53 + 2) * Math.sin(shaking * 29) * 0.03 * s); camera.rotateZ(Math.sin(shaking * 47 + 4) * 0.018 * s); }
  if (!free && spells?.quakeDip) {
    const dip=spells.quakeDip;
    camera.rotateX((walker.pitch-(third ? .36 : .82))*dip);
    if (!third) camera.position.y-=.48*dip;
  }
  if (!free && spells?.gravityDip > 0.002) {
    const gd = spells.gravityDip;
    camera.position.y -= (third ? 0.20 : 0.30) * gd;
    camera.rotateX(-0.065 * gd);
  }
  const fallen=hunt?.state.result==='lost'?THREE.MathUtils.smoothstep(hunt.state.age,0,.61):0;
  if (fallen && !third && !free) {
    camera.position.y-=fallen*1.23;
    camera.rotateZ(-fallen*.52);
  }
  const fault = spells?.quakeLens;
  if (fault?.z>0) camera.rotateZ(.045*fault.z*Math.cos(fault.w*6));
  // (and the Cleave's blows)
  if (cleave && (cleave.jolt.x || cleave.jolt.y || cleave.jolt.z)) { camera.rotateX(cleave.jolt.x); camera.rotateY(cleave.jolt.y); camera.rotateZ(cleave.jolt.z); }
  camera.updateMatrixWorld(true);
  world.update(dt, walker.feet, camera, walker.speed);
  if (staff) staff.bladeMotion = spells?.cast.ea ?? spells?.cast.blade;
  staff?.update(dt, walker, camera, world.sunAt?.(camera.position) ?? 1);
  if (me && !duel) {
    me.body.visible = (third && !closeWall) || (skyShot.k > 0 ? camera.position.distanceTo(eyeAt.position) > 1.35 : wide > 0.03);
    // Keep the world-space grip current before Ea pulls out of first person.
    if (me.body.visible || closeWall || spells?.cast.ea) {
      // (a spell that is poured is neither gathered nor thrown: his arms are not raised for it)
      const pours = Boolean(SPELLS[spells?.selected ?? 0]?.pour);
      me.drive({ ea: spells?.cast.ea, blade: spells?.cast.blade, x: walker.feet.x, y: walker.feet.y, z: walker.feet.z, yaw: walker.yaw, vx: walker.vel.x, vy: walker.vel.y, vz: walker.vel.z, grounded: walker.grounded, flying: walker.flying, circle: pours ? 0 : spellNow.circle, kick: pours ? 0 : spellNow.kick, pour: Boolean(spells?.cast.pour), colour: spellNow.colour, power: spellNow.power, spell: spells?.cast.gesture ?? SPELLS[spells?.selected ?? 0]?.key });
      // Whoever the eye belongs to goes on moving inside stopped time; only the world around them is held.
      me.update(dt, camera);
    } else {
      me.syncLight?.(false);
    }
  }
  drill?.update(dt * pace, eyeAt);
  if (!duel) other?.update(dt * pace, camera);
  time.before(dt);
  safe('ruin.update', () => ruin?.update(dt * pace, punchDt));
  if (academyCast) safe('academyCast.update', () => academyCast.update(back ? 0 : dt * pace, camera, walker.feet));
  if (hunt && begun) safe('hunt.update', () => hunt.update(dt*pace));
  if (altar) safe('altar.update', () => altar.update(dt * pace));
  if (colosseum) safe('colosseum.update', () => colosseum.update(dt * pace, walker.feet));
  syncRuinTip();
  // (what the Cleave cut off the land: hung by the clock on the wall, slid by the world's)
  world.slide?.(dt * pace, dt, fx, ruin?.heave);
  if (spells) safe('spells.update', () => spells.update(dt * pace, dt)); else { blast.update(dt * pace, dt, camera.position); hole.update(dt * pace, dt, camera.position); twister.update(dt * pace, dt, camera.position); }
  syncFlyTip();
  fire.step(dt * pace, camera.position);
  // (what the Cleave's blast throws is not slowed by the Cleave's own slowing of the world: by everything else, it is)
  { const cp = cleave?.pace ?? 1; fx.update(dt * pace - time.went, cp > 0.02 ? (dt * pace) / cp - time.went : dt * pace - time.went, punchDt); }
  time.after(dt * pace);
  duel?.update(dt * pace);
  safe('sound.update', () => sound?.update(dt, { blast, hole, twister, time, ruin, camera, fire, cast: duel ? duel.cast : spells?.cast, theirs: duel?.theirs, world, walker, gather, zenith }));
  hymn?.drive(gather, sound ? sound.quiet : true, dt);
  anthem?.drive(zenith, sound ? sound.quiet : true, dt);
  // (the rim of the spell in hand fills as it is gathered, and stands full while it is poured or held open)
  if (spells) { const c = spells.cast; spellsBar.charge(time.phase !== 'idle' ? time.left : spells.standOn ? 1 : spells.atomicCharge > 0 ? spells.atomicCharge : c.holding ? c.charge : blast.charge > 0 ? blast.charge : cleave?.charge > 0 ? cleave.charge : giant?.charge > 0 ? giant.charge : zenith?.heat > 0 ? zenith.heat : gather?.heat > 0 ? gather.heat : c.pour || hole.phase === 'open' || twister.phase === 'gather' || twister.phase === 'live' ? 1 : 0); }
  // (the day goes dark red for a blast being gathered, and violet for a singularity)
  // (and the grey of a storm for a whirlwind)
  // (and the cold silver of stopped time, gold while it is wound back)
  post.doomWarm = time.dark > Math.max(twister.dark, hole.dark, blast.dark) ? 1 : 0;
  if (time.dark > Math.max(twister.dark, hole.dark, blast.dark)) { post.doom = time.dark; const c = time.tint; post.doomTint(c[0], c[1], c[2], c[3]); }
  else if (twister.dark > hole.dark && twister.dark > blast.dark) { post.doom = twister.dark; post.doomTint(0.2 + 0.3 * twister.fire, 0.25 - 0.08 * twister.fire, 0.34 - 0.24 * twister.fire, 0.3); }
  else if (hole.dark > blast.dark) { post.doom = hole.dark; const g = hole.gone; post.doomTint(0.022 * (1 - g), 0.04 * (1 - g), 0.085 * (1 - g), 0.08 * (1 - g)); } else { post.doom = blast.dark; post.doomTint(0.5, 0.06, 0.05); }
  // (and a deep gold for Gather, while something stands before the sun)
  if (gather && gather.dark > Math.max(time.dark, twister.dark, hole.dark, blast.dark)) { post.doomWarm = 1; post.doom = gather.dark; post.doomTint(0.3, 0.23, 0.13, 0.55); }
  // (and storm/chakra/domain gloom tints for Domain, Kirin, Shinra, Babylon/Ea, JCE, and Susanoo)
  {
    const baseDark = Math.max(time.dark, twister.dark, hole.dark, blast.dark, gather?.dark ?? 0);
    const dd = domainM?.dark ?? 0;
    const jd = spells?.jceDark ?? 0, bd = spells?.babylonDark ?? 0, sd = spells?.shinraDark ?? 0, kd = spells?.kirinDark ?? 0, sud = spells?.susanooDark ?? 0, chd = spells?.chibakuDark ?? 0, hkd = spells?.hakiDark ?? 0, grd = spells?.gravityDark ?? 0, rgd = spells?.railgunDark ?? 0;
    const bloomDark = spells?.bloomDark ?? 0;
    const solarDark = spells?.solarDark ?? 0;
    const peak = Math.max(dd, jd, bd, sd, kd, sud, chd, hkd, grd, rgd, bloomDark, solarDark);
    if (peak > baseDark) {
      if (rgd === peak) { post.doomWarm = 0; post.doom = rgd * 0.56; post.doomTint(0.06, 0.16, 0.34, 0.28); }
      else if (grd === peak) { post.doomWarm = 0; post.doom = grd * 0.68; post.doomTint(0.16, 0.035, 0.28, 0.24); }
      else if (hkd === peak) { post.doomWarm = 0; post.doom = hkd * 0.44; post.doomTint(0.22, 0.028, 0.048, 0.36); }
      else if (solarDark === peak) { post.doomWarm = 0; post.doom = solarDark * .77; post.doomTint(.17,.036,.018,.18); }
      else if (bloomDark === peak) { post.doomWarm = 0; post.doom = bloomDark * .83; post.doomTint(.22,.026,.15,.22); }
      else if (chd === peak) { post.doomWarm = 0; post.doom = chd * 0.72; post.doomTint(0.14, 0.06, 0.28, 0.22); }
      else if (dd === peak) {
        if (domainM?.kind === 'void') { post.doomWarm = 0; post.doom = dd * 0.78; post.doomTint(0.04, 0.14, 0.36, 0.14); }
        else { post.doomWarm = 0; post.doom = dd * 0.68; post.doomTint(0.46, 0.04, 0.05, 0.24); }
      }
      else if (sud === peak) { post.doomWarm = 0; post.doom = sud * 0.58; post.doomTint(0.22, 0.08, 0.38, 0.28); }
      else if (jd === peak) { post.doomWarm = 0; post.doom = jd * 0.72; post.doomTint(0.06, 0.16, 0.36, 0.16); }
      else if (bd === peak) { post.doomWarm = 1; post.doom = bd * 0.56; post.doomTint(0.42, 0.14, 0.08, 0.34); }
      else if (sd === peak) { post.doomWarm = 0; post.doom = sd * 0.6; post.doomTint(0.18, 0.16, 0.34, 0.28); }
      else { post.doomWarm = 0; post.doom = kd * 0.65; post.doomTint(0.08, 0.18, 0.38, 0.24); }
    }
  }
  const nightV = world.night?.value ?? 0;
  post.sunDim = (1 - 0.8 * (gather?.cover ?? 0)) * (1 - 0.58 * nightV);
  {
    const duskK = Math.sin(Math.min(1, Math.max(0, nightV)) * Math.PI);
    const r = (1 - nightV) * 1.0 + nightV * 0.52 + duskK * 0.25;
    const g = (1 - nightV) * 0.87 + nightV * 0.68 - duskK * 0.08;
    const b = (1 - nightV) * 0.64 + nightV * 0.98 - duskK * 0.24;
    post.sunTint?.(Math.min(1, Math.max(0, r)), Math.min(1, Math.max(0, g)), Math.min(1, Math.max(0, b)));
  }
  post.ink = blast.ink !== 0 ? blast.ink : gather && gather.ink !== 0 ? gather.ink : (spells?.chibakuInk ?? 0) !== 0 ? spells.chibakuInk : (spells?.hakiInk ?? 0) !== 0 ? spells.hakiInk : (spells?.gravityInk ?? 0) !== 0 ? spells.gravityInk : (spells?.railgunInk ?? 0) !== 0 ? spells.railgunInk : time.ink; post.wave = time.wave; post.rewind = time.streak; post.white = Math.max(blast.white, hole.white, twister.white, time.white, gather?.white ?? 0, zenith?.white ?? 0, duel?.white ?? 0, spells?.atomicWhite ?? 0); post.blaze = Math.max(blast.blaze * (1 - 0.88 * time.on), gather?.blaze ?? 0, zenith?.blaze ?? 0, spells?.chibakuBlaze ?? 0);
  post.atomic(camera, spells?.atomicPost ?? null);
  post.haki(camera, spells?.hakiScreenFx ?? null);
  if (spells?.kirinShock?.p > 0) post.shock(camera, spells.kirinShock.at, spells.kirinShock.r, spells.kirinShock.p);
  else if (zenith?.shockP > 0) post.shock(camera, zenith.shockAt, zenith.shockR, zenith.shockP);
  else if (gather?.shockP > 0) post.shock(camera, gather.shockAt, gather.shockR, gather.shockP);
  else if (time.shockP > 0) post.shock(camera, time.centre, time.shockR, time.shockP);
  else if (hole.shockP > 0) post.shock(camera, hole.centre, hole.shockR, hole.shockP); else post.shock(camera, blastAt.copy(blast.centre).setY(blast.centre.y + 3), blast.shockR, blast.shockP);
  post.quake(spells?.quakeLens,camera,third && me ? handAt : null);
  const blueLens = spells?.blueLens;
  const redLens = spells?.redLens;
  const purpleLens = spells?.purpleLens;
  const shinraLens = spells?.shinraLens;
  const hakiLens = spells?.hakiLens;
  const chibakuLens = spells?.chibakuLens;
  const gravityLens = spells?.gravityLens;
  if (hakiLens?.on) post.pressure(camera, hakiLens.centre, hakiLens.radius, hakiLens.power);
  else if (gravityLens?.on) post.hole(camera, gravityLens.centre, gravityLens.radius, gravityLens.power, gravityLens.pull, 0, gravityLens.reach * 2.5, 2);
  else if (shinraLens?.on) post.pressure(camera, shinraLens.centre, shinraLens.radius, shinraLens.power);
  else if (purpleLens?.on) post.hole(camera, purpleLens.centre, purpleLens.radius, purpleLens.power, purpleLens.pull, 0, purpleLens.reach * 3, 2);
  else if (redLens?.on) post.pressure(camera, redLens.centre, redLens.radius, redLens.power);
  else if (blueLens?.on) post.hole(camera, blueLens.centre, blueLens.radius, blueLens.power, blueLens.pull, 0, blueLens.reach * 3, 1);
  else if (chibakuLens?.on) post.hole(camera, chibakuLens.centre, chibakuLens.radius, chibakuLens.power, chibakuLens.pull, 0, chibakuLens.reach * 3, 0);
  else if (gather && gather.lens > 0 && hole.phase === 'idle') post.hole(camera, gather.centre, gather.radius * 0.75, gather.lens, gather.lensPull, 0, gather.radius * 3);
  else post.hole(camera, hole.centre, hole.radius, hole.power, hole.blur, hole.reach * 1.05, 0, -1, hole);
  { const cp = gather?.post.on ? gather.post : cleave?.post; if (cp) post.cleave(cp); }
  post.dust(camera, zenith?.dust.on ? zenith.dust : gather?.dust);
  post.nova(zenith?.nova);
  post.sear(camera, zenith?.sear, air.uniforms.uNow.value);
  // (in stopped time the eye has all the time it wants to get used to a glare: the blaze over the whole view and the closing of the eye for fire ease off)
  post.heat = Math.min(1, fire.glare * 0.85 + (spells?.glare ?? 0) * 0.6 + (spells?.atomicHeat ?? 0)) * (1 - 0.6 * time.on);
  // Only the rendered caster rides in the forehead. Keep locomotion and anchors on the walker.
  const seat = me?.body.visible && spells?.susanooSeat;
  if (seat) { guardGroundPose.copy(me.body.position); me.body.position.copy(seat); }
  if (fallen && me?.body.visible) {
    me.body.rotateZ(fallen*1.47);
    me.body.position.y+=.19*fallen;
  }
  safe('post.render', () => post.render(scene, camera, free || skyShot.k > .04 || (third && me) || (giant?.view.k ?? 0) > 0.03 || (zenith?.view.k ?? 0) > 0.03 || (spells?.atomicView?.k ?? 0) > 0.03 ? null : staff, SUN));
  if (seat) { me.body.position.copy(guardGroundPose); me.body.updateMatrixWorld(true); }
  if (fallen && me?.body.visible) {
    me.body.rotateZ(-fallen*1.47);
    me.body.position.y-=.19*fallen;
  }
}

// (the measuring tools were written for a figure seen from behind: these are the same handles on one seen from within)
const head = new THREE.Vector3();
const lab = window.lab = {
  academyCast, hunt, altar, colosseum,
  giant, gather, zenith, hymn, anthem, THREE, camera, input, post, renderer, scene, timings, world, walker, clock, air, fx, fire, flames, spells, ruin, blast, hole, twister, time, wizard: other, me, staff, drill, duel, net, grid: gridM, set third(v) { third = Boolean(v); }, get third() { return third; }, way: world.way, heightAt: world.ground, ground: world.ground, counts: world.counts,
  quality: qualityState, setQualityLevel,
  player: walker,
  follow: { get yaw() { return walker.yaw; }, set yaw(v) { walker.yaw = v; }, get pitch() { return walker.pitch; }, set pitch(v) { walker.pitch = v; }, want: 0, distance: 0, pivot: new THREE.Vector3() },
  doll: { man: { bones: { Head: { getWorldPosition: (v) => v.copy(walker.feet).setY(walker.feet.y + 1.66) } } } },
  step(dt = 1 / 60, n = 1) { for (let i = 0; i < n; i++) tick(dt); },
  sound,
  /** 声音回来的现场值：lab.audio() 与 lab.sound.debug() 一样，看 hush/ctx 是否卡住。 */
  audio: () => (sound ? sound.debug() : null),
  errors: tickErrs,
  /** One frame, and the sound of it worked out before the next (films with sound). */
  async stepSound(dt = 1 / 60) { tick(dt); await sound.advance(dt); },
  setInput(fn) { input.override = fn; },
  /** Puts them at (x, z), facing (fx, fz). */
  teleport(x, z, fx, fz) { walker.place(x, z, Math.atan2(fx - x, fz - z)); tick(1 / 60); },
  /** Cycles the eight Stage 2A trees, standing five metres in front of each and facing its trunk. */
  tourTree(step = 1) { return tourTree(step); },
  tourTrees: () => tourTrees.map((t) => ({ id: t.id, kind: t.kind, x: t.x, z: t.z })),
  tourTown(step = 1) { return tourTown(step); },
  townStops: () => TOWN_STOPS.map((s) => ({ ...s })),
  get night() { return world.night; },
  setNight(on, instant = false) { const st = world.setNight?.(on, instant); syncSkyTip(); return st; },
  toggleNight() { return toggleSkyMode(); },
  get flying() { return walker.flying; },
  setFlight(on) { return setFlightMode(on); },
  toggleFlight() { return toggleFlightMode(); },
  /** A fixed view for stills: eye and what it looks at. Call with nothing to see through their eyes again. */
  view(eye, target) { free = eye ? { position: new THREE.Vector3(...eye), target: new THREE.Vector3(...target) } : null; },
};
void head;

say('点亮晨光');
await turn();
const meWas = me?.body.visible;
if (me) me.body.visible = true;
spells?.atomicWarm?.();
if (!capture) await post.compile(scene, camera, staff);
lap('shaders');
// The first frames are drawn before Patch is told the demo is ready, and each is waited for: the card builds a
// good deal the first time it draws a thing, after JavaScript has gone on, and that must not land after ready.
function gpuDone() {
  const gl = renderer.getContext(), sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush();
  return new Promise((resolve) => {
    const poll = () => {
      if (gl.clientWaitSync(sync, 0, 0) === gl.TIMEOUT_EXPIRED) return void setTimeout(poll, 4);
      gl.deleteSync(sync);
      resolve();
    };
    poll();
  });
}
// Everything magic draws is drawn in these frames too, small, a few metres ahead and gone again at once: a card
// builds a thing the first time it is really drawn, and that must not be the first time a spell is cast.
const ahead = new THREE.Vector3();
function warmMagic() {
  camera.getWorldDirection(ahead).multiplyScalar(7).add(camera.position);
  for (let kind = 0; kind <= 7; kind++) fx.spawn({ kind, x: ahead.x + (kind - 3) * 0.2, y: ahead.y, z: ahead.z, vx: 0.1, life: 0.04, size: 0.05, alpha: 0.03 });
  flames.extra = [ahead.x, world.ground(ahead.x, ahead.z), ahead.z];
  beam.warm(ahead.clone().setY(ahead.y - 0.6), ahead);
  blast.warm(ahead.clone().setY(world.ground(ahead.x, ahead.z)));
  hole.warm(ahead.clone());
  twister.warm(ahead.clone().setY(world.ground(ahead.x, ahead.z)));
  time.warm();
  gather?.warm(ahead.clone());
  spells?.warmSpectacle?.(ahead.clone());
  world.warm?.(true);
}
timings.warm = [];
for (let i = 0; i < (capture ? 3 : 6); i++) {
  const t = performance.now();
  if (i > 0) warmMagic();
  tick(1 / 60);
  if (!capture) { await gpuDone(); say('点亮晨光'); await turn(); }
  timings.warm.push(Math.round(performance.now() - t));
}
world.warm?.(false);
spells?.atomicCool?.();
if (me) {
  me.body.visible = Boolean(meWas);
  me.syncLight?.(me.body.visible);
}
lap('first frames');
if (hunt) { hunt.reset(); tick(1/60); }
else if (q.has('plaza') && q.has('sandbox') && !duel) tourTown(TOWN_STOPS.length);
else if (q.has('classmates') && q.has('sandbox') && !duel) {
  walker.place(academy.x,84.2,0);
  walker.pitch=.15;
  tick(1/60);
}
else if (q.has('academy') && q.has('sandbox') && !duel) {
  walker.place(academy.x,65.2,0);
  walker.pitch=-.34;
  tick(1/60);
}
else if (q.has('gate') && q.has('sandbox') && !duel) tourTown(TOWN_STOPS.findIndex(s=>s.name==='北谷山门')+1);
else if (q.has('wall') && q.has('sandbox') && !duel) {
  walker.place(stairXs[0],104.9,0);
  walker.pitch=-.57;
  tick(1/60);
}
else if ((q.has('apothecary') || q.has('atlas') || q.has('forge') || q.has('tavern')) && q.has('sandbox') && !duel) {
  const shop=q.has('tavern')?tavern:q.has('forge')?forge:q.has('atlas')?atlas:apothecary;
  walker.place(56,shop.z,Math.sign(shop.x-56)*Math.PI/2);
  walker.pitch=-.08;
  tick(1/60);
}

let last = performance.now();
function run() {
  last = performance.now();
  // (every frame also looks at the window's size itself, in case a resize was ever missed)
  const going = shown && (begun || titled) && !paused && !capture;
  // 声音一旦被手势唤醒就保持运行：菜单期间由 dull() 把世界声音调低，不 suspend。
  // 之前每帧在 going/menuUp 之间反复 wake/sleep，挂起期间音效仍在调度，时间轴错乱 → 恢复时爆音、滤波器状态损坏。
  if (sound && !capture && shown) sound.wake();
  renderer.setAnimationLoop(going ? () => {
    if (innerWidth !== fitW || innerHeight !== fitH) fitView();
    const now = performance.now(), frameMs = now - last;
    safe('tick', () => tick(frameMs / 1000));
    watchQuality(frameMs);
    last = now;
  } : null);
}
let qualityEmaMs = 16.7, qualitySlowMs = 0;
function watchQuality(frameMs) {
  if (qualityMode !== 'auto' || capture || !begun || paused || document.hidden || frameMs <= 0 || frameMs > 250) return;
  qualityEmaMs = qualityEmaMs * 0.9 + frameMs * 0.1;
  qualityState.frameMs = Math.round(qualityEmaMs * 10) / 10;
  if (qualityEmaMs > 20) {
    qualitySlowMs += frameMs;
  } else {
    qualitySlowMs = Math.max(0, qualitySlowMs - frameMs * 1.5);
  }
  if (qualitySlowMs >= (coarsePointer ? 700 : 1800) && qualityIndex < QUALITY_LEVELS.auto.length - 1) {
    setQualityLevel(qualityIndex + 1, `slow ${qualityState.frameMs}ms`);
    qualitySlowMs = 0;
    qualityEmaMs = 16.7;
  }
}
fitView();
loaded = true;
run();
const hint = document.getElementById('hint');
if (capture) { hint?.remove(); document.getElementById('guide')?.remove(); }
if (sound && capture) await sound.ready;
let armBackGuard = () => {};
if (!capture) {
  // Stopped: when the window is left, when the mouse is let go (Esc is Patch's, and lets it go), on P, or on a pad's
  // Start. Never while Patch tests it: its window cannot hold the mouse.
  const pauseEl = document.getElementById('pause'), resume = document.getElementById('resume'), begin = document.getElementById('begin');
  const dom = renderer.domElement;
  let byPad = false, locked = false, device = 'keys';
  // what they are told follows what they last used: a pad left plugged in changes nothing for someone on the keys
  // (and a pad is shown as the kind it is: a PlayStation pad's shapes, or another's letters; `SET.pad` can say which)
  let padKind = 'xbox';
  const kind = () => (SET.pad === 'ps' || SET.pad === 'xbox' ? SET.pad : padKind);
  const G = (b) => glyph(kind(), b), dot = ' &middot; ';
  const keysTold = hint.innerHTML;
  const padTold = () => duel
    ? `${G('ls')} 移动　${G('r1')} 攻击　${G('l2')} 护盾　${G('start')} 菜单`
    : `${G('ls')} 移动　${G('r2')} 施法　${G('l1')} / ${G('r1')} 切换法术　${G('start')} 菜单`;
  let shownAs = '';
  const showDevice = () => {
    const as = device === 'pad' ? kind() : 'keys';
    if (as === shownAs) return;
    shownAs = as;
    document.body.classList.toggle('gamepad', as !== 'keys');
    hint.innerHTML = as === 'keys' ? keysTold : padTold();
    if (resetTip) { resetTip.querySelector('.k').innerHTML = as === 'keys' ? '<span class="pb pill">R</span>' : G('north'); resetTip.querySelector('.w').textContent = as === 'keys' ? '重置草甸' : '按住重置'; }
    if (treeTip) treeTip.hidden = as !== 'keys' || Boolean(duel) || !spells || capture;
    resume.textContent = as === 'keys' ? '点击继续' : '按 Start 键继续';
    if (cutTip) cutTip.innerHTML = as === 'keys' ? '拖动切割' : `按住 ${G('r2')}，移动 ${G('rs')} 切割`;
    if (duel) duel.device = as;
    menu?.foot(as === 'keys' ? `<kbd>方向键</kbd> 移动　<kbd>Enter</kbd> 确认　<kbd>Esc</kbd> 返回` : `${G('dpad')} 移动${dot}${G('south')} 确认${dot}${G('east')} 返回`);
    if (menu?.shown) menu.draw();
    told();
  };
  const useDevice = (d) => { if (d !== device) device = d; showDevice(); };
  // (never while another player is being fought: their page goes on, and so must this)
  // (stopped, the menu is over it: to carry on, to see the controls, to change a setting, or to leave)
  const setPaused = (v) => {
    if (!begun || testing || v === paused || (v && net?.playing)) return;
    paused = v;
    if (v && document.pointerLockElement) document.exitPointerLock();
    if (menu) { menuUp = v; sound?.dull(v); if (v) page('pause'); else shut(); } else pauseEl.hidden = !v;
    if (v) { spells?.release(); spells?.atomicStop?.(); padCast = false; }
    run();
  };
  // Edge/browser right-drag mouse gestures (and mouse side buttons) can fire History Back or Forward
  // while holding right-click to charge a spell. Keep a same-document history sandwich
  // [back2, back1, *active*, forward1] around the live game and silently re-center by slot name
  // on popstate without ever pausing or dropping a right-click charge.
  let backGuardArmed = false;
  let guardBooting = false;
  let guardBlockedCount = 0;
  armBackGuard = () => {
    if (backGuardArmed) return;
    backGuardArmed = true;
    try {
      const url = location.href;
      history.replaceState({ ...(history.state || {}), smallMagicSlot: 'back2' }, '', url);
      history.pushState({ smallMagicSlot: 'back1' }, '', url);
      history.pushState({ smallMagicSlot: 'active' }, '', url);
      history.pushState({ smallMagicSlot: 'forward1' }, '', url);
      guardBooting = true;
      history.back();
    } catch { /* sandboxed or restricted history */ }
  };
  if (typeof window.navigation?.addEventListener === 'function') {
    window.navigation.addEventListener('navigate', (e) => {
      if (guardBooting || !begun) return;
      if (e.navigationType === 'traverse' && e.cancelable) {
        const destSlot = e.destination?.getState?.()?.smallMagicSlot;
        if (destSlot !== 'active') {
          e.preventDefault();
          guardBlockedCount++;
        }
      }
    });
  }
  addEventListener('popstate', (e) => {
    const slot = e.state?.smallMagicSlot;
    if (slot === 'active') {
      guardBooting = false;
      return;
    }
    if (!begun) return;
    guardBlockedCount++;
    try {
      if (slot === 'back1') {
        history.forward();
      } else if (slot === 'forward1') {
        history.back();
      } else if (slot === 'back2') {
        history.go(2);
      } else {
        history.pushState({ smallMagicSlot: 'active' }, '', location.href);
      }
    } catch { /* ignore */ }
  });
  lab.backGuard = () => ({ armed: backGuardArmed, blocked: guardBlockedCount, slot: history.state?.smallMagicSlot ?? null });
  // The title: the meadow alive behind the menu, the two wizards standing in the ring, the eye going slowly by.
  // (Where the game is a duel; the sandbox keeps its plain cover for now.)
  const titleOn = Boolean(duel) && !testing, online = Boolean(net?.available);
  const toTitle = (page = 'main') => {
    titled = true; free = titleEye; titleT = 0;
    document.body.classList.add('titled'); document.body.classList.remove('menued'); document.body.classList.toggle('blurred', page !== 'main');
    duel.held = true; duel.again(rulesKey);
    menuUp = true; deaf = true; duel.deaf = true; if (music) music.on = true; menu.show(page); run();
  };
  const fromTitle = () => {
    if (!titled) return;
    titled = false; free = null;
    document.body.classList.remove('titled', 'blurred');
    duel.held = false; menuUp = false; deaf = false; duel.deaf = false; if (music) music.on = false; menu?.hide();
  };
  leaveTitle = fromTitle;
  const start = (pad) => {
    if (begun) return;
    if (titled) { fromTitle(); duel.again(rulesKey); duel.forget(); }
    input.hush = true;
    begun = true; byPad = pad;
    armBackGuard();
    title.classList.add('gone'); setTimeout(() => { if (begun) title.hidden = true; }, 1400);
    if (!pad && !testing) dom.requestPointerLock?.()?.catch?.(() => {});
    clearTimeout(hintTimer); hintTimer = setTimeout(() => hint.classList.add('faded'), 9000);
    run();
  };
  // The ways in, and the rest of what the title's menu holds. A duel with a friend (a room of your own, and a link to
  // send them) and a quick match with whoever else is looking are there where another player can be fought (the game
  // is on Patch); practice against the rival the game makes, and the sandbox, are there anywhere.
  const lobby = document.getElementById('lobby'), grab = document.getElementById('grab');
  const WHY = { left: '对手已离开', lost: '连接已断开', room_full: '对战房间已满', room_not_found: '这场对战已结束', room_needs_update: '刷新页面后才能继续对战' };
  let copied = null;
  // (in a game with the mouse let go and no menu up, they are told how to take it up again)
  const told = () => { if (grab) grab.hidden = !(begun && !paused && !locked && !menu?.shown && !testing && device !== 'pad'); };
  // (what is kept from one visit to the next)
  // (`volume`: how loud all of it is, 0 to 1 along its slider, 1 as made. `mouse`: how fast the mouse turns the view,
  // as a part of how it was made, 1 as made)
  let hintTimer;
  const choices = {
    quality: { auto: '自动', low: '流畅', balanced: '均衡', high: '高清' },
    hud: { normal: '标准', compact: '精简', hidden: '隐藏' },
    aim: { ring: '圆环', dot: '圆点', off: '关闭' },
    hints: { auto: '自动淡出', always: '常显', off: '关闭' },
  };
  const AS_MADE = { quality: 'auto', hud: 'normal', aim: 'ring', hints: 'auto', shake: 1, sound: true, music: true, piece: 'achaidh', menu: 'paper', behind: true, look: 2, pad: 'auto', volume: 1, mouse: 1 };
  const SET = { ...AS_MADE };
  // The mouse's slider: from a tenth of how it was made to three times it, in steps that are finer below it (a
  // mouse that counts many dots to the inch wants far less; few want more). As made stands near its middle.
  const MOUSE = [...Array.from({ length: 19 }, (_, i) => 10 + 5 * i), ...Array.from({ length: 20 }, (_, i) => 110 + 10 * i)];
  const mouseAt = () => { let best = 0; MOUSE.forEach((v, i) => { if (Math.abs(v - SET.mouse * 100) < Math.abs(MOUSE[best] - SET.mouse * 100)) best = i; }); return best; };
  const MENUS = [['paper', '纸页'], ['clicks', '轻触'], ['balafon', '巴拉风'], ['off', '关闭']];
  try { Object.assign(SET, JSON.parse(localStorage.getItem('small-magic.settings') ?? '{}')); } catch { /* nothing kept */ }
  for (const [k, map] of Object.entries(choices)) if (!Object.hasOwn(map, SET[k])) SET[k] = AS_MADE[k];
  if (q.has('quality')) SET.quality = qualityMode;
  // URL view flags choose the starting camera only. V and the menu can still switch it.
  if (q.has('first') || q.has('third')) SET.behind = !q.has('first');
  if (!Number.isFinite(SET.shake) || SET.shake < 0 || SET.shake > 1) SET.shake = 1;
  if (!(SET.volume >= 0 && SET.volume <= 1)) SET.volume = 1;
  if (!(SET.mouse >= 0.1 && SET.mouse <= 3)) SET.mouse = 1;
  const LOOK = [0.6, 0.8, 1, 1.3, 1.7], LOOKS = ['慢', '柔和', '默认', '快', '很快'], look0 = input.sensitivity;
  const settle = () => {
    // (half way along its slider is about half as loud to the ear, which is a quarter of the signal)
    shakeScale = SET.shake;
    Object.assign(document.body.dataset, { hud: SET.hud, aim: SET.aim, hints: SET.hints });
    if (qualityMode !== SET.quality) {
      qualityState.mode = qualityMode = SET.quality;
      qualitySlowMs = 0; qualityEmaMs = 16.7;
      setQualityLevel(0, 'settings');
    }
    const loud = SET.volume * SET.volume;
    if (sound) { sound.quiet = !SET.sound; sound.master = loud; }
    if (music) { music.quiet = !SET.sound; music.off = !SET.music; music.piece = SET.piece; music.master = loud; }
    if (hymn) { hymn.off = !SET.music; hymn.master = loud; }
    if (anthem) { anthem.off = !SET.music; anthem.master = loud; }
    third = Boolean(SET.behind && me);
    input.sensitivity = look0 * (LOOK[SET.look] ?? 1) * SET.mouse; input.padLook = LOOK[SET.look] ?? 1;
    try { localStorage.setItem('small-magic.settings', JSON.stringify(SET)); } catch { /* nowhere to keep it */ }
  };
  // (what only ?dev can change is as made for everyone else, whatever was kept from a visit with ?dev)
  if (!dev) { SET.menu = 'paper'; SET.look = 2; }
  // The title's music (music.js): on while the title is up, and waiting for the first key or click as all sound must.
  const music = !testing && !q.has('nosound') && !q.has('nomusic') ? createMusic() : null;
  if (music) { for (const what of ['pointerdown', 'keydown']) addEventListener(what, () => music.wake()); }
  onQuiet = (v) => { SET.sound = !v; settle(); };
  lab.music = music; lab.sound = sound;
  if (!testing) settle();
  const BACK = { do: 'back', text: '返回' };
  const key = (k, what) => `<div class="binding"><i>${k}</i><span>${what}</span></div>`;
  const pages = {
    main: () => ({
      text: net?.state.why ? `<p><b>${WHY[net.state.why] ?? '连接失败'}</b></p>` : '',
      lines: [
        { do: 'sandbox', text: '沙盒模式' },
        { do: 'friend', text: '与好友对战', off: !online },
        { do: 'quick', text: '快速匹配', off: !online },
        { do: 'practise', text: '练习' },
        dev && { do: 'rules', text: '对战规则', value: duel.sets[rulesKey].name },
        { do: 'controls', text: '操作说明' },
        { do: 'settings', text: '游戏设置' },
        { do: 'credits', text: '制作人员' },
      ],
      after: online ? '' : '<p class="small">与其他玩家的对战由 Patch 提供</p>',
    }),
    friend: () => ({ title: '与好友对战', text: `<p>把下面的链接发送给好友</p>${copied && !copied.copied ? `<p class="link">${copied.link}</p>` : ''}`, lines: [{ do: 'copy', text: copied?.copied ? '链接已复制' : '复制链接' }, BACK] }),
    // (nobody may be looking just then: the wait can be spent against the game's own rival, and the match begins
    // over it when someone comes)
    quick: () => ({ title: '快速匹配', text: '<p>正在寻找对手……</p>', lines: [{ do: 'warmup', text: '等待时先练习' }, BACK] }),
    joining: () => ({ title: '与好友对战', text: '<p>正在加入……</p>', lines: [] }),
    rules: () => ({ title: '对战规则', text: '<p class="small">选择本次对战使用的规则</p>', lines: [...Object.entries(duel.sets).map(([k, v]) => ({ do: 'pick', rules: k, text: v.name, on: k === rulesKey })), BACK] }),
    controls: () => ({
      title: '操作说明',
      text: `<div class="keys">${(device === 'pad' ? (duel
        ? [[G('ls'), '移动'], [G('rs'), '瞄准'], [G('south'), '跳跃，空中可再跳一次'], [G('r2'), `冲刺；按住 ${G('south')} 时向上冲`], [`轻按 ${G('r1')}`, '闪电'], [`按住 ${G('r1')}`, '火焰，蓄力越久越大'], [G('l2'), '护盾'], [G('west'), '石墙'], [G('north'), '爆炸'], [`按住 ${G('l1')}`, '霜冻'], [G('r3'), '切换视角'], [G('start'), '暂停']]
        : [[G('ls'), '移动'], [G('rs'), '观察'], [G('l3'), '冲刺'], [G('south'), '跳跃'], [G('east'), `冲刺；按住 ${G('south')} 时向上冲`], [G('r2'), '施法；按住蓄力'], [`${G('l1')} / ${G('r1')}`, '切换法术'], [`${G('r2')}，再按住 ${G('r2')} 并移动 ${G('rs')}`, '斩击：时间暂停；画线后松手切割'], [G('l2'), '斩击：取消'], ...(gather ? [[`面向太阳按住 ${G('r2')}`, '聚日：松手后落下'], ...(zenith ? [[`按住 ${G('r2')}`, '天顶：瞄准后松手投掷']] : [])] : []), [`按住 ${G('north')}`, '重置草甸'], [G('r3'), '切换视角'], [G('start'), '暂停']])
        : duel ? [['W A S D', '移动'], ['Space', '跳跃，空中可再跳一次'], ['Shift', '冲刺；按住空格时向上冲'], ['左键轻按', '闪电'], ['左键按住', '火焰，蓄力越久越大'], ['右键', '护盾'], ['F', '石墙'], ['Q 或滚轮', '爆炸'], ['E 按住', '霜冻'], ['V', '切换视角'], ['P 或 Esc', '暂停'], ['M', '声音开关']]
        : [['WASD', '移动'], ['Shift', '冲刺，配合空格向上冲'], ['空格', '连续跳跃'], ['F', '飞行 / 悬停，空格升、Alt 降、Shift 加速'], ['E', '切换街区传送'], ['Tab', '法术书，选择后继续游戏'], ['L', '切换昼夜'], ['Y', '下一棵试点树'], ['左键', '施法；按住蓄力'], ['滚轮', '切换法术，快捷键见法术书'], ['9', '斩击，按住左键画线后松开'], ['右键', '取消斩击'], ...(gather ? [['0', '聚日，面向太阳蓄力后松开'], ...(zenith ? [['-', '天顶，瞄准后松手投掷']] : [])] : []), ['R', '重置草甸'], ['V', '切换视角'], ['P / Esc', '暂停'], ['M', '声音开关'], ['H', '显示或隐藏提示']]).map(([a, b]) => key(a, b)).join('')}</div>`,
      lines: [BACK],
    }),
    book: () => ({
      title: '法术书', grid: true, text: '<p class="book-note">已装备　<b>' + SPELLS[spells.selected].name + '</b></p>',
      lines: [...SPELLS.map((s, i) => ({ do: 'equip', index: i, text: spellsBar.entry(i), on: spells.selected === i })), BACK],
    }),
    settings: () => ({
      title: '游戏设置',
      lines: [
        ...Object.keys(choices).filter(k => spells || k !== 'hud').map(k => ({
          do: k, text: { quality: '画质', hud: '法术栏', aim: '准星', hints: '操作提示' }[k], value: choices[k][SET[k]],
        })),
        { do: 'shake', text: '镜头震动', slide: SET.shake, home: 1, value: Math.round(100 * SET.shake) + '%' },
        { do: 'sound', text: '声音', value: SET.sound ? '开' : '关' },
        { do: 'volume', text: '音量', slide: SET.volume, home: 1, value: `${Math.round(SET.volume * 100)}%`, off: !SET.sound },
        dev && { do: 'menus', text: '菜单音效', value: MENUS.find(([k]) => k === SET.menu)?.[1] ?? '纸页', off: !SET.sound },
        music && { do: 'music', text: '音乐', value: SET.music ? '开' : '关' },
        music && !begun && { do: 'piece', text: '曲目', value: music.pieces.find((p) => p.id === SET.piece)?.name ?? '', off: !SET.music || !SET.sound },
        { do: 'view', text: '视角', value: SET.behind ? '第三人称' : '第一人称' },
        { do: 'mouse', text: '鼠标灵敏度', slide: mouseAt() / (MOUSE.length - 1), home: MOUSE.indexOf(100) / (MOUSE.length - 1), value: `${MOUSE[mouseAt()]}%` },
        dev && { do: 'look', text: '视角灵敏度', value: LOOKS[SET.look] ?? '默认' },
        { do: 'padkind', text: '手柄图标', value: KINDS.find(([k]) => k === SET.pad)?.[1] ?? KINDS[0][1] },
        { do: 'defaults', text: '恢复默认设置' },
        BACK,
      ],
    }),
    // (in a game: stopped, or, against another player, only the mouse let go, for their page goes on)
    pause: () => ({
      title: net?.playing ? '' : '已暂停', esc: 'resume',
      lines: [{ do: 'resume', text: '继续游戏' }, spells && { do: 'book', text: '法术书', value: device === 'pad' ? '' : 'Tab' }, { do: 'controls', text: '操作说明' }, { do: 'settings', text: '游戏设置' }, { do: 'leave', text: net?.playing ? '离开对战' : '返回标题界面' }],
    }),
    credits: () => ({
      title: '制作人员',
      text: '<p><b>魔法世界</b> 基于原作《Small Magic》改编。原作由 blendi 制作，Patch 参与开发。</p><p>音乐：“Achaidh Cheide”“Enchanted Valley”“Evening Fall (Harp)”，作者 Kevin MacLeod（incompetech.com），依 Creative Commons 署名 4.0 许可使用。</p><p>聚日合唱：“Agnus Dei X”，作者 Kevin MacLeod，许可同上。天顶音乐：“Fate and Fortune”，作者 Scott Buckley，依 CC-BY 4.0 许可使用。</p><p>草地、法杖、法术与符阵均由代码绘制；徽章与生命值边框由图像模型生成。</p><p>巫师模型及动作来自 Mixamo，录音素材来自 Sonniss GDC Game Audio Bundles。</p><p>基于 three.js 与 Steven Bobyn 的 three-avbd 构建。</p>',
      lines: [BACK],
    }),
  };
  // Looking for a rival while practising: said on the page, and what it says when one comes.
  let warming = false, seekT = 0;
  const seek = document.getElementById('seek');
  const seekSay = (text, ms = 0) => { if (!seek) return; clearTimeout(seekT); seek.hidden = !text; seek.textContent = text ?? ''; seek.classList.toggle('here', ms > 0); if (ms) seekT = setTimeout(() => { seek.hidden = true; }, ms); };
  const page = (to) => { document.body.classList.toggle('blurred', to !== 'main' && !net?.playing); document.body.classList.toggle('menued', begun); if (begun) { deaf = true; if (duel) duel.deaf = true; spells?.release(); } menu.show(to); told(); };
  // (the menu taken off a game that goes on: the keys are the wizard's again, and nothing typed meanwhile is cast)
  const shut = () => { menu.hide(); document.body.classList.remove('blurred', 'menued'); deaf = false; input.hush = true; if (duel) { duel.deaf = false; duel.forget(); } told(); };
  // Out of a game, back to the title. (The sandbox is a different loading of the page: it is left by loading the other.)
  const leave = () => {
    if (!duel) { const u = new URL(location.href); u.searchParams.delete('sandbox'); location.href = u.toString(); return; }
    if (net?.playing || warming) net.leave();
    warming = false; seekSay(null);
    begun = false; paused = false; menuUp = false; sound?.dull(false); document.exitPointerLock?.();
    if (net) net.state.why = null;
    toTitle('main');
  };
  const menu = !testing ? createMenu({
    root: lobby, name: '<span class="logo">魔法世界</span>', under: duel ? '巫师对决' : '自由沙盒', pages,
    hear: (what, l) => { if (l?.do !== 'menus') sound?.cue('menu', { set: SET.menu, what: what === 'choose' && ['practise', 'friend', 'quick', 'sandbox'].includes(l?.do) ? 'start' : what }); },
    act: (l) => {
      const act = l.do;
      if (act === 'resume') { dom.requestPointerLock?.()?.catch?.(() => {}); if (net?.playing) shut(); else setPaused(false); return; }
      if (act === 'equip') { spells.select(l.index); dom.requestPointerLock?.()?.catch?.(() => {}); setPaused(false); return; }
      if (Object.hasOwn(choices, act)) {
        const values = Object.keys(choices[act]);
        SET[act] = values[(values.indexOf(SET[act]) + 1) % values.length];
        if (act === 'hints' || act === 'hud') hint.classList.remove('off');
        settle(); menu.draw(); return;
      }
      if (act === 'shake') {
        SET.shake = Math.min(1, Math.max(0, Math.round((l.to ?? (SET.shake + l.by * 0.05)) * 20) / 20));
        settle(); menu.draw(); return;
      }
      if (act === 'back' && !begun && !titleOn) { shut(); return; }
      if (act === 'leave') return leave();
      if (act === 'practise') start(device === 'pad');
      else if (act === 'friend') { copied = null; net.friend(); }
      else if (act === 'quick') net.quick();
      else if (act === 'warmup') { warming = true; seekSay('Looking for a rival'); start(device === 'pad'); }
      else if (act === 'copy') net.invite().then((r) => { copied = r; menu.draw(); });
      else if (act === 'sandbox') { const u = new URL(location.href); u.searchParams.set('sandbox', ''); location.href = u.toString().replace('sandbox=', 'sandbox'); }
      else if (act === 'pick') pickRules(l.rules);
      else if (act === 'sound') { SET.sound = !SET.sound; settle(); menu.draw(); }
      else if (act === 'music') { SET.music = !SET.music; settle(); menu.draw(); }
      else if (act === 'volume') { const v = Math.min(1, Math.max(0, Math.round((l.to !== undefined ? l.to : SET.volume + 0.05 * l.by) * 20) / 20)); if (v !== SET.volume) { SET.volume = v; settle(); menu.draw(); } }
      else if (act === 'mouse') { const n = MOUSE.length - 1, i = Math.min(n, Math.max(0, l.to !== undefined ? Math.round(l.to * n) : mouseAt() + l.by)); if (MOUSE[i] / 100 !== SET.mouse) { SET.mouse = MOUSE[i] / 100; settle(); menu.draw(); } }
      // (all of Settings as it was made; what only ?dev shows is left as it is)
      else if (act === 'defaults') { hint.classList.remove('off'); Object.assign(SET, AS_MADE, dev ? { menu: SET.menu, look: SET.look } : null); settle(); showDevice(); menu.draw(); }
      else if (act === 'menus') { const i = MENUS.findIndex(([k]) => k === SET.menu); SET.menu = MENUS[(i + 1) % MENUS.length][0]; settle(); menu.draw(); setTimeout(() => sound?.cue('menu', { what: 'choose', set: SET.menu }), 260); }
      else if (act === 'piece') { const all = music.pieces, i = all.findIndex((p) => p.id === SET.piece); SET.piece = all[(i + 1) % all.length].id; settle(); menu.draw(); }
      else if (act === 'view') { SET.behind = !SET.behind; settle(); menu.draw(); }
      else if (act === 'look') { SET.look = (SET.look + 1) % LOOK.length; settle(); menu.draw(); }
      else if (act === 'padkind') { const i = KINDS.findIndex(([k]) => k === SET.pad); SET.pad = KINDS[(i + 1) % KINDS.length][0]; settle(); showDevice(); menu.draw(); }
      else if (act === 'back') { if (!begun && (net?.state.phase === 'waiting' || net?.state.phase === 'joining')) net.leave(); else page(begun ? 'pause' : 'main'); }
      else if (pages[act]) page(act);
    },
  }) : null;
  lab.menu = menu;
  // The spell shortcuts listen on window too. Keep menu navigation out of gameplay.
  addEventListener('keydown', e => {
    if (!menu?.shown || e.altKey || e.metaKey || e.ctrlKey || /^F\d+$/.test(e.code)) return;
    if (e.code === 'KeyP' || e.code === 'Tab') return;
    e.stopImmediatePropagation();
    useDevice('keys');
    if (menu.key(e)) e.preventDefault();
  }, true);
  showDevice();
  // (what the menu shows follows what is going on with the other player)
  const draw = () => {
    if (!menu || !titled) return;
    const s = net.state, on = menu.page;
    const want = s.phase === 'joining' ? 'joining' : s.phase === 'waiting' ? (s.mode === 'quick' ? 'quick' : 'friend') : ['friend', 'quick', 'joining'].includes(on) ? 'main' : on;
    if (want !== on) page(want); else menu.draw();
  };
  // Which rules: kept from one visit to the next; in a duel, the keys 5 6 7 8 9 0 change them (the room's maker's do, for both).
  const KEYS = { Digit5: 'duel', Digit6: 'blast', Digit7: 'now', Digit8: 'ring', Digit9: 'fade', Digit0: 'spark' };
  let rulesKey = q.get('rules') ?? 'duel';
  try { if (dev && !q.has('rules')) rulesKey = localStorage.getItem('duel-rules-3') ?? 'duel'; } catch { /* nowhere to keep it */ }
  if (!duel?.sets[rulesKey]) rulesKey = 'duel';
  const pickRules = (key) => {
    rulesKey = key;
    try { localStorage.setItem('duel-rules-3', key); } catch { /* nowhere to keep it */ }
    if (net.playing) net.setRules(key); else { net.setRules(key); duel.again(key); }
    draw();
  };
  if (duel) { net.setRules(rulesKey); duel.use(rulesKey); }
  onNet = (s) => {
    if (warming && s.phase === 'playing') {
      // a rival has come while the wait was being spent practising: the match begins over the practice, from its
      // first round, whatever was going on (a menu up, the game stopped)
      warming = false;
      seekSay('Your rival is here', 3200);
      if (paused) setPaused(false);
      if (menu?.shown) shut();
      input.hush = true; duel.forget();
    } else if (warming && s.phase !== 'waiting' && s.phase !== 'joining') {
      // (the looking came to nothing: the practice goes on as plain practice)
      warming = false; seekSay(null);
    } else if (s.phase === 'playing' && !begun) {
      // the other player is here: the title goes, and the page runs whatever the mouse is doing
      fromTitle(); input.hush = true;
      begun = true; paused = false; pauseEl.hidden = true;
      title.classList.add('gone'); setTimeout(() => { if (begun) title.hidden = true; }, 1400);
      dom.requestPointerLock?.()?.catch?.(() => {});
      run();
    } else if (begun && s.phase === 'idle' && s.why) {
      // the duel ended under them: back to the title, which says why
      begun = false; document.exitPointerLock?.();
      paused = false; menuUp = false; sound?.dull(false);
      if (titleOn) toTitle('main'); else { title.hidden = false; title.classList.remove('gone'); run(); }
    }
    draw(); told();
  };
  addEventListener('blur', () => setPaused(true));
  document.addEventListener('visibilitychange', () => { shown = !document.hidden; if (music) music.hidden = document.hidden; if (document.hidden) setPaused(true); else run(); });
  document.addEventListener('pointerlockchange', () => {
    const now = document.pointerLockElement === dom;
    if (locked && !now && !byPad) setPaused(true);
    // (against another player nothing stops: the menu is only laid over the fight, and goes when the mouse is taken up)
    if (menu && begun && net?.playing) { if (locked && !now) page('pause'); else if (now && menu.shown) shut(); }
    locked = now; if (now) byPad = false; told();
  });
  addEventListener('keydown', (e) => {
    useDevice('keys');
    if (!begun && !titleOn && menu?.shown) { if (menu.key(e)) e.preventDefault(); return; }
    if (begun && !menu?.shown && e.code === 'KeyH' && !e.repeat) {
      clearTimeout(hintTimer);
      if (SET.hints === 'auto' && hint.classList.contains('faded')) hint.classList.remove('faded','off');
      else hint.classList.toggle('off');
    }
    if (begun && spells && menu && e.code === 'Tab' && !e.altKey && !e.ctrlKey) {
      e.preventDefault();
      if (!e.repeat && !menu.shown) { setPaused(true); page('book'); }
      else if (!e.repeat && menu.page === 'book') { dom.requestPointerLock?.()?.catch?.(() => {}); setPaused(false); }
      return;
    }
    if (!begun) { if (titleOn) { if (menu.key(e)) e.preventDefault(); } else if (!['F11', 'F12'].includes(e.code) && !e.ctrlKey && !e.metaKey && !e.altKey) start(false); return; }
    // (a menu over the game takes the keys; P carries on as it stopped)
    if (menu?.shown) { if (e.code === 'KeyP' && !e.repeat) { if (paused) { dom.requestPointerLock?.()?.catch?.(() => {}); setPaused(false); } else if (net?.playing) shut(); } else if (menu.key(e)) e.preventDefault(); return; }
    // (P stops the game; against another player nothing can stop, and it only lets the mouse go and lays the menu over the fight)
    if (e.code === 'KeyP' && !e.repeat) { if (net?.playing) { document.exitPointerLock?.(); if (menu) page('pause'); } else setPaused(!paused); }
    if (e.code === 'KeyV' && me && !e.repeat) { SET.behind = !third; settle(); }
    if (e.code === 'KeyL' && !e.repeat && begun && !paused) toggleSkyMode();
    if (e.code === 'KeyR' && !e.repeat && spells && begun && !paused) resetMeadow();
    if (e.code === 'KeyY' && !hunt && !e.repeat && spells && begun && !paused) tourTree();
    if (e.code === 'KeyE' && !hunt && !e.repeat && spells && !duel && begun && !paused) tourTown();
    if (e.code === 'Enter' && !e.repeat && altar && !duel && begun && !paused) altar.interact();
    // (which rules: against the game's own rival, anyone's keys; against a player, the room's maker's)
    if (dev && duel && KEYS[e.code] && !e.repeat && (!net.playing || net.state.maker)) pickRules(KEYS[e.code]);
  });
  addEventListener('mousedown', (e) => { useDevice('keys'); if (!begun) { if (!titleOn && !menu?.shown && e.target.id !== 'options') start(false); } else if (paused) { if (!menu) { dom.requestPointerLock?.()?.catch?.(() => {}); setPaused(false); } } else if (!locked && !menu?.shown && !testing) dom.requestPointerLock?.()?.catch?.(() => {}); });
  // A pad, looked at every frame, even while the game is stopped: any of its buttons says it is what is in hand; in a
  // menu its d-pad or left stick moves, its bottom button chooses and its right one goes back; and Start stops the
  // game and starts it again (against another player, lays the menu over the fight and takes it off).
  const was = { start: false, south: false, east: false, way: 0, since: 0, side: 0, sideSince: 0, last: performance.now() };
  const padWatch = () => {
    const pad = testing || q.has('nopad') ? null : padNow();
    const now = performance.now(), dt = (now - was.last) / 1000; was.last = now;
    const down = (i) => Boolean(pad?.buttons[i]?.pressed);
    const any = Boolean(pad?.buttons.some((b, i) => i !== 16 && (b.pressed || b.value > 0.4))), tilt = pad ? Math.max(...pad.axes.slice(0, 4).map(Math.abs)) : 0;
    if (pad && (any || tilt > 0.5)) { padKind = kindOf(pad.id); useDevice('pad'); if (begun) byPad = true; }
    if (any && !begun && !titleOn && !menu?.shown) start(true);
    const startDown = down(9), south = down(0), east = down(1);
    if (menu?.shown) {
      // (held, a way goes on being stepped: after a moment, and then quickly)
      const ay = pad?.axes[1] ?? 0, way = down(12) || ay < -0.6 ? -1 : down(13) || ay > 0.6 ? 1 : 0;
      if (way !== was.way) { was.since = 0; if (way) menu.key({ code: way < 0 ? 'ArrowUp' : 'ArrowDown' }); }
      else if (way) { was.since += dt; if (was.since > 0.42) { was.since -= 0.13; menu.key({ code: way < 0 ? 'ArrowUp' : 'ArrowDown' }); } }
      was.way = way;
      // (and left or right moves a slider, a step at a time and then, held, quickly)
      const ax = pad?.axes[0] ?? 0, side = way ? 0 : down(14) || ax < -0.6 ? -1 : down(15) || ax > 0.6 ? 1 : 0;
      if (side !== was.side) { was.sideSince = 0; if (side) menu.key({ code: side < 0 ? 'ArrowLeft' : 'ArrowRight' }); }
      else if (side) { was.sideSince += dt; if (was.sideSince > 0.36) { was.sideSince -= 0.07; menu.key({ code: side < 0 ? 'ArrowLeft' : 'ArrowRight' }); } }
      was.side = side;
      if (south && !was.south) menu.key({ code: 'Enter' });
      else if (east && !was.east) menu.key({ code: 'Escape' });
      else if (startDown && !was.start && begun) { if (paused) setPaused(false); else if (net?.playing) shut(); }
    } else if (begun && startDown && !was.start) { byPad = true; if (net?.playing) page('pause'); else setPaused(true); }
    was.start = startDown; was.south = south; was.east = east;
    requestAnimationFrame(padWatch);
  };
  requestAnimationFrame(padWatch);
  // (with a pad plugged in, they are told it can begin the game too)
  addEventListener('gamepadconnected', () => { if (!testing) begin.textContent = '点击或按任意键开始'; });
  // Patch may ask for less to be drawn on a PC that struggles.
  window.patch?.addEventListener?.('qualitychange', () => {
    if (qualityMode !== 'auto') return;
    const wanted = window.patch?.quality;
    setQualityLevel(wanted === 'low' ? 2 : wanted === 'medium' ? 1 : 0, `patch ${wanted || 'high'}`);
  });
  // ready: the bar is full, and they are asked to begin
  ready = true;
  bar?.style.setProperty('--p', 1);
  loading?.remove();
  if (begin) begin.hidden = titleOn;
  const options = document.getElementById('options');
  if (options && !titleOn && menu) {
    options.hidden = false;
    options.onclick = () => page('settings');
  }
  // (a duel: the cover goes, and there is the meadow with the menu over it)
  if (titleOn) { title.classList.add('gone'); setTimeout(() => { title.hidden = true; }, 1400); toTitle('main'); }
  if (testing) start(false);
  // (Patch's test holds the walking keys for a few seconds, several times over, and looks for the picture moving each
  // time: so once they have been let go a while, the duel is begun again, and he walks from his own end each time and
  // not into the ring's edge.)
  if (testing && duel) {
    const walk = new Set(); let idle = 0, from = null;
    addEventListener('keydown', (e) => { if (['KeyW', 'ArrowUp'].includes(e.code)) walk.add(e.code); });
    addEventListener('keyup', (e) => walk.delete(e.code));
    setInterval(() => {
      if (!begun || duel.game.phase !== 'fight') { from = null; idle = 0; return; }
      from ??= { x: walker.feet.x, z: walker.feet.z };
      idle = walk.size ? 0 : idle + 0.25;
      if (idle >= 2 && Math.hypot(walker.feet.x - from.x, walker.feet.z - from.z) > 3) { from = null; idle = 0; duel.again(rulesKey); }
    }, 250);
  }
  // (opened from a friend's link: straight into their room)
  net?.launched().then((code) => { if (code) net.join(code); });
}
lab.reset = resetMeadow;
lab.world = world;
lab.atomicBoom = (x, z) => spells?.atomicBoom(x, z);
lab.ready = true;
// for the measuring tools
window.__block = { ready: true, timings, set() {} };
// (the measuring tools go straight in)
lab.begin = () => { if (!begun) { leaveTitle?.(); begun = true; armBackGuard(); title?.remove(); run(); } };
