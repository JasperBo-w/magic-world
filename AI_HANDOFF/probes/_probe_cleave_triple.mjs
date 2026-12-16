// Logic probe (node, no browser): the Cleave keeps up to three strokes while time is held, then strikes them in turn.
// Run: node AI_HANDOFF/probes/_probe_cleave_triple.mjs
import * as THREE from 'three';
globalThis.document = { createElement: () => ({ getContext: () => ({ createRadialGradient: () => ({ addColorStop() {} }), fillRect() {}, beginPath() {}, moveTo() {}, quadraticCurveTo() {}, fill() {} }) }) };
const { createCleave } = await import('../../src/cleave.js');
const u = () => ({ value: new THREE.Vector4() });
const air = { uniforms: { uCut: u(), uCutGlow: u(), uCutO: u(), uCutA: u(), uCutB: u(), uShock: u(), uGust: u(), uGustDir: { value: new THREE.Vector2() } } };
const world = { atlas: null, trees: [], aim: () => ({ none: true, dist: 30 }), ground: () => 0, water: -10, grassAt: () => 0, mark() {}, treeChanged() {} };
const camera = new THREE.PerspectiveCamera(70, 16 / 9, 0.1, 1000);
const scene = new THREE.Scene();
const cues = [];
let cuts = 0;
const ruin = { ray: () => null, cleave: () => { cuts++; return { welds: 0, pieces: 0, trees: 0 }; } };
const c = createCleave({ air, world, ruin, fx: { spawn() {}, rnd: () => 0 }, scene, camera, heard: (w, o) => cues.push(o?.what) });
const eye = new THREE.Vector3(0, 2, 0), dir = new THREE.Vector3(0, 0, -1), dt = 1 / 60;
const frame = (down) => { c.hold(down, eye, dir); c.update(dt); };
const swipe = (dx, dy) => { frame(true); for (let i = 0; i < 20; i++) { c.steer(dx / 20, dy / 20); frame(true); } frame(false); };
const fails = [];
const check = (ok, what) => { console.log((ok ? 'PASS ' : 'FAIL ') + what); if (!ok) fails.push(what); };

// A: three swipes -> strike, three cuts in turn
frame(false); frame(true); frame(false); // take the brush out
check(c.phase === 'aim', 'first press aims');
swipe(0.4, 0.1); check(c.phase === 'aim' && c.strokes === 1, 'stroke 1 kept, still aiming');
swipe(-0.3, 0.3); check(c.phase === 'aim' && c.strokes === 2, 'stroke 2 kept, still aiming');
check(scene.children.filter((m) => m.isMesh && m.visible).length >= 2, 'waiting strokes drawn on screen');
c.steer(0.2, -0.4); swipe(0.2, -0.5); check(c.phase === 'strike', 'stroke 3 lets all go');
for (let i = 0; i < 400 && c.phase !== 'idle'; i++) frame(false);
check(cuts === 3, `three cuts made (got ${cuts})`);
check(c.phase === 'idle' && c.strokes === 0, 'back to idle, queue empty');

// B: one swipe then wait -> auto release after ~1.1s
cuts = 0; frame(true); frame(false); swipe(0.4, 0);
check(c.phase === 'aim' && c.strokes === 1, 'single stroke waits');
for (let i = 0; i < 80; i++) frame(false);
check(c.phase === 'strike', 'released after still ~1.1s');
for (let i = 0; i < 400 && c.phase !== 'idle'; i++) frame(false);
check(cuts === 1, `one cut made (got ${cuts})`);

// C: two swipes then cancel -> nothing cut
cuts = 0; frame(true); frame(false); swipe(0.4, 0); swipe(0, 0.4); c.cancel();
for (let i = 0; i < 120; i++) frame(false);
check(c.phase === 'idle' && cuts === 0, 'cancel drops waiting strokes');
console.log(fails.length ? `${fails.length} FAILED` : 'ALL PASS');
process.exit(fails.length ? 1 : 0);
