import { solarAudio } from './solar-audio.js';
import { crystalAudio } from './bloom-audio.js';
import { chibakuAudio } from './chibaku-audio.js';
import { hakiAudio } from './haki-audio.js';
import { gravityAudio } from './gravity-audio.js';
import { altarAudio } from './altar-audio.js';
import { railgunAudio } from './railgun-audio.js';
// Sound. Every sound here is built from layers at the moment it is wanted. The first spells, footsteps and the place
// have a part made in code: tones, noise shaped by filters, and the room they are heard in. Over those, where the
// files are there, go recordings (public/audio, cut by tools/sounds.mjs; a game without them still sounds, thinner).
// What came later (the Cleave, Gather, a duel's sounds, the menus') is recordings alone: silent without them.
//
// What everything passes through, in order: the world's sounds are mixed, hushed for the instant a blast lands,
// dulled as ears are after one, pressed so that nothing clips, and let out. Two rooms are sent to: the air round
// about (a short wide tail) and the hills (the same sound come back late and dull).
//
// Nothing here is timed by the page's clock. A sound is asked for at a time on the sound card's own clock, so that
// what belongs together lands together whatever the frame rate; and the same code can be run with no sound card at
// all, as fast as it will go, to write down what would have been heard (`offline`, for films of the game).
import { FALL, HEIGHTS } from './blast.js';
import { SHUT } from './hole.js';
import { BOB } from './player.js';
import { SITES } from './structures.js';

// The rate the sound is made at. A sound card may run at another (44.1 kHz is common, a headset on a call far lower):
// the browser is asked for this one all the same and converts, so it sounds as it was made. If it will not, the
// sound is made at whatever rate it gives: everything written by hand below is written at the context's own rate,
// which a convolver insists on.
const WANTED = 48000;
// the six notes the circles of a blast are written to, lowest circle first
const NOTES = [110.0, 130.81, 146.83, 164.81, 196.0, 220.0];
// Sky Judgment has its own harmonic ladder: open fifths and glassy upper octaves, never the blast's low drone.
const SKY_NOTES = [146.83, 164.81, 196.0, 220.0, 246.94, 293.66, 329.63];
const RECORDINGS = 'audio/';

export function createSound({ offline = 0 } = {}) {
  const AC = window.AudioContext ?? window.webkitAudioContext;
  let ctx;
  if (offline) ctx = new OfflineAudioContext(2, Math.ceil(offline * WANTED), WANTED);
  else { try { ctx = new AC({ latencyHint: 'interactive', sampleRate: WANTED }); } catch { ctx = new AC({ latencyHint: 'interactive' }); } }
  const RATE = ctx.sampleRate;
  const t = () => ctx.currentTime;
  const R = Math.random;
  // For diagnosis: a register of every filter, gain and oscillator (filled once lab.sound.spy(true)).
  var spying = false, probes = [];
  // Everything that can make a sound is listed here: when the mix tap sees a bad number, this is how the node is found.
  var nodes = [];
  const note = (node, kind) => { if (nodes.length > 4000) nodes.shift(); nodes.push({ node, kind, from: '' }); };
  /**
   * An AudioParam quietly keeps a NaN:
   * `param.value = NaN`, `setValueAtTime(NaN)`, `setTargetAtTime(NaN)` and an exponential ramp under zero.
   * From then on that node makes NaN for ever - one node silences the whole mix and nothing throws. So it is stopped at the source.
   */
  function guardParam(param, label) {
    const raw = {};
    for (const m of ['setValueAtTime', 'linearRampToValueAtTime', 'exponentialRampToValueAtTime', 'setTargetAtTime']) {
      const orig = param[m].bind(param);
      raw[m] = orig;
      param[m] = (v, ...rest) => {
        if (typeof v !== 'number') return orig(v, ...rest);
        if (!Number.isFinite(v)) { noteErr('param.' + m, label + ' ' + v + ' - dropped'); return undefined; }
        if (m === 'exponentialRampToValueAtTime' && v <= 0) { noteErr('param.exp', label + ' ' + v + ' - dropped'); return undefined; }
        return orig(v, ...rest);
      };
    }
    param.__raw = raw;
    return param;
  }
  function scanBad() {
    const out = [];
    for (const e of nodes) {
      const n = e.node; let bad = null;
      try {
        if (e.kind === 'gain') { const v = n.gain.value; if (!Number.isFinite(v)) bad = 'gain ' + v; }
        else if (e.kind === 'filter') { const f = n.frequency.value, q = n.Q.value; if (!Number.isFinite(f) || !Number.isFinite(q) || f <= 0) bad = 'filter f=' + f + ' Q=' + q; }
        else if (e.kind === 'osc') { const v = n.frequency.value; if (!Number.isFinite(v)) bad = 'osc ' + v; }
        else if (e.kind === 'pan') { const v = n.pan.value; if (!Number.isFinite(v)) bad = 'pan ' + v; }
        else if (e.kind === 'src') { const v = n.playbackRate.value; if (!Number.isFinite(v)) bad = 'rate ' + v; }
      } catch (err) { continue; }
      if (bad) out.push({ node: n, kind: e.kind, bad });
    }
    return out;
  }
  const G = (v = 1) => { const g = ctx.createGain(); guardParam(g.gain, 'gain'); g.gain.value = Number.isFinite(v) ? v : (noteErr('gain.value', String(v)), 1); note(g, 'gain'); if (spying) probes.push({ node: g, name: 'gain', at: +t().toFixed(2), from: where() }); return g; };
  const made = [];
  // For diagnosis: hang an ear on every filter and watch its own output go non-finite - that is how the one making
  // "state is bad" is found. Off by default (lab.sound.spy(true)); scanned every frame once on, because a latched
  // state stays until its parameters are reset, so a late read still catches it.
  const spies = new Map(); let spyHits = [];
  /** The source line that made a node - for finding which sound it was. */
  function where() {
    try { const s = (new Error().stack || '').split('\n').slice(3, 5).join(' | '); return s.replace(/\s+/g, ' ').slice(-160); } catch (e) { return ''; }
  }
  function spying_attach(b, type, q) {
    if (!spying || offline || spies.has(b)) return;
    try {
      const a = ctx.createAnalyser(); a.fftSize = 256; b.connect(a);
      spies.set(b, { a, type, q, at: +t().toFixed(2), buf: new Float32Array(256), top: 0, from: where() });
    } catch (e) { /* nothing to watch with */ }
  }  function spyScan() {
    if (!spies.size && !probes.length) return;
    for (const p of probes) {
      if (p.hit) continue;
      if (p.name === 'gain') { const v = p.node.gain.value; if (!Number.isFinite(v) || v < -8 || v > 8) { p.hit = true; if (spyHits.length < 24) spyHits.push({ type: 'GAIN ' + v, q: null, at: p.at, bad: 0, peak: 0, f: null, Q: null, now: +t().toFixed(2), from: p.from }); } }
    }
    for (const [b, s] of spies) {
      try { s.a.getFloatTimeDomainData(s.buf); } catch (e) { continue; }
      let bad = 0, peak = 0;
      for (let i = 0; i < s.buf.length; i++) { const v = s.buf[i]; if (!Number.isFinite(v)) bad++; else { const m = v < 0 ? -v : v; if (m > peak) peak = m; } }
      // (the loudest any node has been: a node that keeps getting louder is the one running away)
      if (peak > s.top) s.top = peak;
      // (a filter that is ringing up is caught too: a bang should not put more than 8 out of any one node)
      if ((bad || peak > 8) && !s.hit) {
        s.hit = true;
        if (spyHits.length < 24) spyHits.push({ type: s.type, q: s.q, at: s.at, bad, peak: +peak.toFixed(1), loud: peak > 8, f: b.frequency ? Math.round(b.frequency.value) : null, Q: b.Q ? +b.Q.value.toFixed(2) : null, now: +t().toFixed(2) });
      }
    }
  }
  const F = (type, f, q = 0.7) => {
    const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = Math.min(Math.max(f, 10), RATE * 0.45); b.Q.value = q; note(b, 'filter');
    if (!offline) {
      made.push(b); if (made.length > 600) made.shift();
      // A filter fed 0, a negative frequency, a NaN or anything above Nyquist has its state ruined, and the browser
      // says "BiquadFilterNode: state is bad" - after which that path is NaN for ever: silent, and no error.
      // So every frequency automation is clamped into [10Hz, 0.45 x the sample rate]: on a 16kHz device (a headset
      // in a call) 20000Hz sits above Nyquist, the poles leave the unit circle and it goes bad as it opens - which
      // is the user's two state-is-bad lines at load. Anything clamped is recorded, so it shows up in
      // lab.sound.debug().errors when something is wrong.
      const hi = RATE * 0.45, fp = b.frequency;
      for (const m of ['setValueAtTime', 'linearRampToValueAtTime', 'exponentialRampToValueAtTime', 'setTargetAtTime']) {
        const orig = fp[m].bind(fp);
        fp[m] = (v, ...rest) => {
          if (typeof v !== 'number') return orig(v, ...rest);
          if (!Number.isFinite(v)) { noteErr('filter.' + m, type + ' got ' + v + ' - dropped'); return undefined; }
          const x = Math.min(Math.max(v, 10), hi);
          if (x !== v) noteErr('filter.clamp', type + ' Q=' + q + ' ' + Math.round(v) + 'Hz -> ' + Math.round(x) + 'Hz (at ' + RATE + ')');
          return orig(x, ...rest);
        };
      }
    }
    if (spying) { spying_attach(b, type, q); probes.push({ node: b, name: 'filter:' + type, at: +t().toFixed(2), from: where() }); }
    return b;
  };
  const O = (type, f) => { const o = ctx.createOscillator(); o.type = type; guardParam(o.frequency, 'osc'); o.frequency.value = Number.isFinite(f) ? f : (noteErr('osc.freq', String(f)), 440); note(o, 'osc'); return o; };
  const P = (pan = 0) => { const p = ctx.createStereoPanner(); p.pan.value = Number.isFinite(pan) ? Math.max(-1, Math.min(1, pan)) : (noteErr('pan', String(pan)), 0); note(p, 'pan'); return p; };
  // A record of the graph, so an experiment can ask "who is feeding the reverb" without guessing.
  const edges = [];
  /** Joins them in a row; gives back the last. */
  const chain = (...nodes) => { for (let i = 0; i < nodes.length - 1; i++) { nodes[i].connect(nodes[i + 1]); edges.push([nodes[i], nodes[i + 1]]); } if (edges.length > 4000) edges.splice(0, 2000); return nodes[nodes.length - 1]; };
  const wire = (a, b) => { a.connect(b); edges.push([a, b]); return b; };
  // ---- what went wrong in the sound, kept where lab.sound.debug() can read it
  // A single NaN or Infinity handed to an AudioParam throws a TypeError. That throw happens inside the frame's tick,
  // so everything after it - the spells' own update, the drawing - is skipped for that frame, and if the bad number
  // keeps coming back every frame the game looks frozen and no skill works. A bad number must never travel that far:
  // drop the envelope, write down why, and let the frame carry on.
  const audioErr = [];
  const noteErr = (what, why) => {
    const msg = what + ': ' + why;
    if (audioErr.includes(msg)) return;
    audioErr.push(msg); if (audioErr.length > 24) audioErr.shift();
    console.warn('[sound]', msg);
  };
  const finite = (v) => typeof v === 'number' && Number.isFinite(v);
  /** A value over time: [[seconds after `at`, value], ...], in straight lines, or falling away as sounds do (`curve`). */
  const env = (param, at, points, curve = false) => {
    if (!finite(at)) { noteErr('env.at', String(at)); return false; }
    if (!Array.isArray(points) || points.length < 2) { noteErr('env.points', String(points)); return false; }
    for (const p of points) if (!Array.isArray(p) || !finite(p[0]) || !finite(p[1])) { noteErr('env.value', JSON.stringify(p)); return false; }
    param.cancelScheduledValues(at);
    param.setValueAtTime(points[0][1], at + points[0][0]);
    for (let i = 1; i < points.length; i++) {
      if (curve && points[i][1] > 0 && points[i - 1][1] > 0) param.exponentialRampToValueAtTime(points[i][1], at + points[i][0]);
      else param.linearRampToValueAtTime(points[i][1], at + points[i][0]);
    }
    return true;
  };

  // ---- hunting a latched filter
  // The browser throws on `param.value = NaN` and on `setValueAtTime(NaN)`, so a bad number can only come from an
  // extreme-but-finite automation, or from a runaway feedback loop: a BiquadFilter's internal state goes NaN and it
  // then makes NaN for ever. That cannot be seen from the parameters - only by listening to its output: when the mix
  // tap goes bad, hang an ear on the filters made recently and pull the one making it (and its downstream path).
  let hunting = null;
  function huntBad() {
    if (hunting) return;
    const cands = made.slice(-40);
    hunting = cands.map((b) => {
      const a = ctx.createAnalyser(); a.fftSize = 256;
      try { b.connect(a); } catch (e) { /* gone already */ }
      return { b, a, buf: new Float32Array(256), t0: t() };
    });
    noteErr('hunt', 'the mix is bad - listening to ' + hunting.length + ' recent filters for the one making it');
  }
  function huntStep() {
    if (!hunting) return 0;
    let cut = 0;
    for (const h of hunting) {
      try { h.a.getFloatTimeDomainData(h.buf); } catch (e) { continue; }
      let bad = 0;
      for (let i = 0; i < h.buf.length; i++) if (!Number.isFinite(h.buf[i])) bad++;
      if (bad) {
        try { h.b.disconnect(); } catch (e) { }
        cut++;
        noteErr('hunt.cut', h.b.type + ' at ' + Math.round(h.b.frequency.value) + 'Hz was making ' + bad + ' bad samples - cut off');
      }
    }
    if (cut || t() - hunting[0].t0 > 3) {
      for (const h of hunting) { try { h.a.disconnect(); } catch (e) { } }
      if (!cut) noteErr('hunt', 'nothing among the recent filters was making it');
      hunting = null;
    }
    return cut;
  }
  // A different failure, and the one that is heard: no bad numbers, just a level that keeps doubling. The mix runs
  // away (a bang is loud, not a hundred million), the guard passes it, the press flattens it into a roar and the
  // game sounds dead. Nothing about the parameters looks wrong, so the filters made most recently are cut one at a
  // time until the mix comes back - and the log says which one it was.
  let hotHunt = null;
  function huntHot() {
    if (hotHunt) return;
    hotHunt = { list: made.slice(-60), i: 0 };
    noteErr('hunt.hot', 'the mix is running away - cutting the last ' + hotHunt.list.length + ' filters one at a time');
  }
  function huntHotStep() {
    if (!hotHunt) return false;
    const level = mixLevel();
    if (level < 40) { if (hotHunt.i) noteErr('hunt.hot', 'back to ' + level.toFixed(2) + ' after cutting ' + hotHunt.i + ' filter(s)'); hotHunt = null; return true; }
    if (hotHunt.i >= hotHunt.list.length) { noteErr('hunt.hot', 'not one of those filters: ' + hotHunt.i + ' cut, still ' + level.toFixed(0)); hotHunt = null; return true; }
    const b = hotHunt.list[hotHunt.i++];
    let f = null; try { f = Math.round(b.frequency.value); } catch (e) { /* not a filter */ }
    try { b.disconnect(); } catch (e) { }
    noteErr('hunt.hot.cut', (b.type || 'node') + (f === null ? '' : ' at ' + f + 'Hz') + ' cut #' + hotHunt.i + ' (mix ' + level.toFixed(0) + ')');
    return true;
  }

  // ---- what everything passes through
  const mix = G(1), hush = G(1), out = G(0.9);
  // ears / pre / press / soft are the only part of the chain that can be replaced at run time: see rebuildMaster().
  let ears = F('lowpass', 20000, 0.5), pre = G(0.5), press = ctx.createDynamicsCompressor(), soft = ctx.createWaveShaper();
  const pressSetup = (p) => { Object.assign(p.threshold, { value: -6 }); Object.assign(p.knee, { value: 6 }); Object.assign(p.ratio, { value: 8 }); Object.assign(p.attack, { value: 0.003 }); Object.assign(p.release, { value: 0.3 }); };
  const softCurve = () => Float32Array.from({ length: 2049 }, (_, i) => Math.tanh(((i - 1024) / 1024) * 1.5) / Math.tanh(1.5));
  pressSetup(press);
  soft.curve = softCurve();
  soft.oversample = '2x';
  // An ear at the output: one NaN/Inf in the master chain ruins the lowpass inside ears (the browser says
  // "BiquadFilterNode: state is bad, probably due to unstable filter") and from then on the chain makes nothing but
  // NaN - no error at all, just no sound. Listen for 400ms; if it is bad, put a fresh master chain in its place.
  const watch = ctx.createAnalyser(); watch.fftSize = 512;
  const watchBuf = new Float32Array(watch.fftSize);
  // The mix itself gets an ear too, and it sits BEFORE the guard. The guard turns bad numbers into 0, so the output
  // can never show the problem - only here can "something is still making NaN" be seen, which is exactly
  // "one cast and the whole game goes quiet".
  const mixTap = ctx.createAnalyser(); mixTap.fftSize = 512;
  const mixBuf = new Float32Array(mixTap.fftSize);
  try { mix.connect(mixTap); } catch (e) { /* nothing to listen with */ }
  chain(mix, hush, ears, pre, press, soft, watch, out, ctx.destination);
  /**
   * How much is actually moving at the mix, 0..1-ish. `pre.value` only says what a gain is set to; this says whether
   * any sound is going through it - the difference between "the volume knob is up" and "you can hear something".
   */
  function mixLevel() {
    try { mixTap.getFloatTimeDomainData(mixBuf); } catch (e) { return 0; }
    let sum = 0, n = 0;
    for (let i = 0; i < mixBuf.length; i++) { const v = mixBuf[i]; if (!Number.isFinite(v)) continue; sum += v * v; n++; }
    return n ? Math.sqrt(sum / n) : 0;
  }
  /** Where the energy is: RMS at every bus, so an over-loud path is found by name instead of guessed at. */
  let tapList = null;
  // The nodes worth cutting one at a time when the mix runs away, to see which one is the amplifier.
  const parts = () => {
    const tags = new Map([[mix, 'mix'], [pre, 'pre'], [hush, 'hush'], [out, 'out'], [beds, 'beds'], [ears, 'ears'], [press, 'press'], [soft, 'soft'], [roomIn, 'roomIn'], [room, 'room'], [hillsIn, 'hillsIn'], [far, 'far'], [farLow, 'farLow'], [ringing, 'ringing'], [guard, 'guard'], [airGuard, 'airGuard'], [hillGuard, 'hillGuard']]);
    if (lastBody) tags.set(lastBody, 'body');
    return { ears, farLow, far, room, body: lastBody, ringing, hillsIn, roomIn, mix, pre, made: made.length, edges, tags, parents: (n) => edges.filter(([, d]) => d === n).map(([s]) => s) };
  };
  function levels() {
    if (!tapList) {
      tapList = [['mix', mix], ['hush', hush], ['pre', pre], ['out', out], ['beds', beds], ['hillsIn', hillsIn], ['roomIn', roomIn], ['ringing', ringing]]
        .map(([name, node]) => { const a = ctx.createAnalyser(); a.fftSize = 512; try { node.connect(a); } catch (e) { } return [name, a, new Float32Array(512)]; });
      // (the two paths that carry a bang back into the mix, and the body every voice of it goes through)
      tapList.push(['room', roomTap, new Float32Array(512)]);
      tapList.push(['body', bodyTap, new Float32Array(512)]);
      const fa = ctx.createAnalyser(); fa.fftSize = 512; try { far.connect(fa); } catch (e) { }
      tapList.push(['far', fa, new Float32Array(512)]);
    }
    const got = {};
    for (const [name, a, buf] of tapList) {
      try { a.getFloatTimeDomainData(buf); } catch (e) { got[name] = 0; continue; }
      let s = 0, n = 0;
      for (let i = 0; i < buf.length; i++) { const v = buf[i]; if (!Number.isFinite(v)) continue; s += v * v; n++; }
      got[name] = n ? +Math.sqrt(s / n).toFixed(3) : 0;
    }
    return got;
  }
  // If the master chain is bad, replace it. Only ears/pre/press/soft (the ones with internal state that NaN ruins),
  // so hush and out stay put and whatever is already playing does not stop.
  let masterRebuilds = 0;
  function rebuildMaster(why) {
    if (offline) return;
    const at = t();
    try { hush.disconnect(); } catch (e) { /* not connected, no matter */ }
    try { soft.disconnect(); } catch (e) { }
    try { ringing.disconnect(); } catch (e) { }
    ears = F('lowpass', 20000, 0.5); pre = G(0.5);
    press = ctx.createDynamicsCompressor(); soft = ctx.createWaveShaper();
    pressSetup(press); soft.curve = softCurve(); soft.oversample = '2x';
    chain(hush, ears, pre, press, soft, watch); ringing.connect(pre);
    masterRebuilds++;
    noteErr('master.rebuild', why + ' - ears/press replaced, sound restored');
  }
  /** How many samples at the very output are not numbers: anything above zero means the chain is poisoned. */
  function badAtOutput() {
    try { watch.getFloatTimeDomainData(watchBuf); } catch (e) { return 0; }
    let n = 0;
    for (let i = 0; i < watchBuf.length; i++) if (!Number.isFinite(watchBuf[i])) n++;
    return n;
  }
  /** The same question asked before the firewall: is a sound itself still making bad numbers? */
  function badAtMix() {
    try { mixTap.getFloatTimeDomainData(mixBuf); } catch (e) { return 0; }
    let n = 0;
    for (let i = 0; i < mixBuf.length; i++) if (!Number.isFinite(mixBuf[i])) n++;
    return n;
  }
  // The guard: an AudioWorklet between the mix and hush that turns NaN/Inf into 0, so no bad number can reach ears.
  // It must pass everything else through untouched: a bang is genuinely loud (the mix reaches 40-100 before the
  // compressor), and clamping loud-but-finite samples would turn every explosion into silence - which is exactly the
  // "cast a spell, the game goes quiet" the player keeps meeting.
  let guard = null, airGuard = null, hillGuard = null;
  if (!offline && ctx.audioWorklet) {
    try {
      const src = 'class Sane extends AudioWorkletProcessor{process(i,o){const a=i[0];for(let c=0;c<o.length;c++){const d=o[c][0];const s=a&&a[c]?a[c]:null;if(!s){d.fill(0);continue}for(let n=0;n<d.length;n++){const v=s[n];d[n]=(v===v&&v!==Infinity&&v!==-Infinity)?v:0}}return true}}registerProcessor("sane",Sane)';
      const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
      ctx.audioWorklet.addModule(url).then(() => {
        const san = new AudioWorkletNode(ctx, 'sane', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2] });
        try { mix.disconnect(); } catch (e) { }
        mix.connect(san); san.connect(hush); guard = san;
        // mix.disconnect() above also unhooked the tap that watches for bad numbers - put it back, or the watchdog is blind
        try { mix.connect(mixTap); } catch (e) { }
        // Two more guards: the air reverb and the hills echo are both feedback loops, and one bad number latches the
        // filter inside for ever (that is why state is bad leaves no echo behind). Clean them at the loop's mouth.
        try {
          const a = new AudioWorkletNode(ctx, 'sane', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2] });
          roomIn.disconnect(room); roomIn.connect(a); a.connect(room); airGuard = a;
        } catch (e) { noteErr('guard.air', 'no firewall on the air: ' + ((e && e.message) || e)); }
        try {
          const h = new AudioWorkletNode(ctx, 'sane', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2] });
          hillsIn.disconnect(far); hillsIn.connect(h); h.connect(far); hillGuard = h;
        } catch (e) { noteErr('guard.hills', 'no firewall on the hills: ' + ((e && e.message) || e)); }
      }).catch((e) => noteErr('guard', 'no firewall: ' + ((e && e.message) || e)));
    } catch (e) { noteErr('guard', 'no firewall: ' + ((e && e.message) || e)); }
  }
  // (the ringing of ears is not dulled with the rest: it is inside the head)
  const ringing = G(1); ringing.connect(pre);
  // (what tells you a spell has landed is inside the head too, and louder things do not press it down; the world
  // steps back for the moment of it: `duck`)
  // (it has a squeeze of its own, so that its parts together never go over; and with the world stepped back, the two never do)
  const head = G(1), headPress = ctx.createDynamicsCompressor(), headSoft = ctx.createWaveShaper();
  Object.assign(headPress.threshold, { value: -10 }); Object.assign(headPress.knee, { value: 4 }); Object.assign(headPress.ratio, { value: 10 }); Object.assign(headPress.attack, { value: 0.002 }); Object.assign(headPress.release, { value: 0.15 });
  headSoft.curve = Float32Array.from({ length: 2049 }, (_, i) => Math.tanh(((i - 1024) / 1024) * 1.5) / Math.tanh(1.5));
  const headOut = G(0.6);
  chain(head, headPress, headSoft, headOut, ctx.destination);
  // A direct meter for sounds that are meant to stay clear while the world is hushed (The World).
  const headTap = ctx.createAnalyser(); headTap.fftSize = 512;
  const headBuf = new Float32Array(headTap.fftSize);
  try { head.connect(headTap); } catch (e) { /* nothing to listen with */ }
  function headLevel() {
    try { headTap.getFloatTimeDomainData(headBuf); } catch (e) { return 0; }
    let sum = 0, n = 0;
    for (let i = 0; i < headBuf.length; i++) {
      const v = headBuf[i];
      if (!Number.isFinite(v)) continue;
      sum += v * v; n++;
    }
    return n ? Math.sqrt(sum / n) : 0;
  }
  // (a menu's sounds are nobody's and nowhere: they are heard as they are, whatever the world is doing)
  const ui = G(1); ui.connect(ctx.destination);
  const duck = (at, to, lasts) => { env(hush.gain, at, [[0, 1], [0.012, to], [lasts * 0.55, to], [lasts, 1]]); ensureHush(lasts + 0.15); };
  // hush silences the whole world. It is shared by duck, pause, the time spell and (before) the bang, so any one
  // "restore" that a later cancelScheduledValues wipes leaves it stuck at 0: everything silent - the user's
  // "all quiet after the bang". Two safety nets: a one-shot timer that checks once the noise has passed, and a 400ms
  // watchdog. It only rescues when there ought to be sound: hushTarget 0.16 is the pause, and that is left alone.
  let hushTimer = null, hushTarget = 1, hushWatch = null;
  function hushRescue(why) {
    if (offline || !ctx) return;
    const v = hush.gain.value;
    if (!(v < 0.05) || !(hushTarget > 0.5)) return;
    const at = t();
    hush.gain.cancelScheduledValues(at); hush.gain.setTargetAtTime(hushTarget, at, 0.06);
    noteErr('hush.' + why, 'stuck at ' + v.toFixed(4) + ', restored to ' + hushTarget);
  }
  function ensureHush(after = 1.2) {
    if (offline) return;
    if (hushTimer) clearTimeout(hushTimer);
    hushTimer = setTimeout(() => { hushTimer = null; hushRescue('timer'); }, after * 1000);
    if (!hushWatch) hushWatch = setInterval(watchdog, 400);
  }
  /** Every 400ms: is the master chain still carrying numbers? is the world still audible when it should be? */
  function watchdog() {
    if (offline || !ctx) return;
    // (a bang sits around 10-13 at the mix: anything past 120 is not a bang, it is a number doubling)
    if (!globalThis.__noHunt && mixLevel() > 120) { huntHot(); huntHotStep(); }
    const bad = badAtOutput();
    if (bad > 0) rebuildMaster(bad + ' bad samples at the output');
    const pre = badAtMix();
    if (pre > 0) {
      // The guard turns bad numbers into 0, so the output is always clean - and the sound is dead. Here is the only
      // place that can be seen.
      mixBadFrames++;
      huntBad();
      const cut = huntStep();
      const bads = scanBad();
      for (const b of bads) {
        try { b.node.disconnect(); } catch (e) { }
        try { b.node.stop(0); } catch (e) { }
      }
      if (bads.length) nodes = nodes.filter((e) => !bads.some((b) => b.node === e.node));
      if (mixBadFrames === 1 || mixBadFrames % 25 === 0) {
        noteErr('mix.tap', pre + ' bad samples at the mix - ' + (cut ? 'cut ' + cut + ' latched filter(s)' : bads.length ? 'cut ' + bads.length + ' node(s) with a bad parameter' : 'hunting (frame ' + mixBadFrames + ')'));
      }
    } else if (mixBadFrames) {
      if (mixBadFrames > 2) noteErr('mix.clean', 'the mix is carrying numbers again after ' + mixBadFrames + ' bad frames');
      mixBadFrames = 0;
    }
    hushRescue('watch');
  }
  let mixBadFrames = 0;
  // The watchdog runs from the start, not from the first duck or bang: a bad number can arrive before either one
  // (the user saw state is bad on the pause menu).
  if (!offline) hushWatch = setInterval(watchdog, 400);
  // (what is always there, wind and the like, steps back for what is loud)
  const beds = G(1); beds.connect(mix);

  // the air round about: a burst of noise dying away, duller as it dies, with a few early returns
  const room = ctx.createConvolver(), roomIn = G(1);
  const roomTap = ctx.createAnalyser(); roomTap.fftSize = 512; room.connect(roomTap);
  const bodyTap = ctx.createAnalyser(); bodyTap.fftSize = 512;
  {
    const n = Math.floor(RATE * 3.2), b = ctx.createBuffer(2, n, RATE);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c); let lp = 0;
      for (let i = 0; i < n; i++) { const s = i / RATE; lp += (0.03 + 0.55 * Math.exp(-s * 1.6)) * (R() * 2 - 1 - lp); d[i] = lp * Math.exp(-s * 2.1) * Math.min(1, s / 0.01); }
      for (let k = 0; k < 7; k++) { const at = Math.floor(RATE * (0.018 + 0.14 * R())); d[at] += (R() < 0.5 ? -1 : 1) * (0.9 - 0.08 * k); }
    }
    room.buffer = b;
  }
  chain(roomIn, room, G(0.8), mix);
  // the hills: it comes back, late and dull, and comes back again fainter
  const hillsIn = G(1), far = ctx.createDelay(2), farLow = F('lowpass', 1250, 0.5);
  far.delayTime.value = 0.71;
  chain(hillsIn, far, farLow, G(0.85), mix); chain(farLow, G(0.34), far);

  // ---- what sounds are made of
  const noises = {};
  for (const kind of ['white', 'pink', 'brown']) {
    const n = Math.floor(RATE * 3), b = ctx.createBuffer(2, n, RATE);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c); let b0 = 0, b1 = 0, b2 = 0, last = 0;
      for (let i = 0; i < n; i++) {
        const w = R() * 2 - 1;
        if (kind === 'white') d[i] = w;
        else if (kind === 'pink') { b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913; d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.24; }
        else { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.2; }
      }
    }
    noises[kind] = b;
  }
  const noise = (kind, at, until) => { const s = ctx.createBufferSource(); s.buffer = noises[kind]; s.loop = true; s.start(at, R() * 2.5); if (until) s.stop(until); return s; };
  // a click with a little body: an ember, a grain of what falls
  const grain = ctx.createBuffer(1, Math.floor(RATE * 0.04), RATE);
  { const d = grain.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (R() * 2 - 1) * Math.exp(-i / (RATE * 0.006)); }
  /** A slow uneven swell on a level: so that what burns and what rumbles is never still. */
  const waver = (node, at, until, rates, depth) => { for (const r of rates) { const l = O('sine', r * (0.9 + 0.2 * R())); chain(l, G(depth / rates.length), node.gain); l.start(at); if (until) l.stop(until); } };
  /** Where a sound goes: the world, and how much of it to the air and to the hills. */
  const send = (node, { air = 0, hills = 0, to = mix } = {}) => {
    // A send taken from the master chain is a loop: (something) -> roomIn/hillsIn -> mix -> (that something) again, and
    // with the reverb's own gain around it the loop is louder than 1. It ran away to 1e36 and took the sound with it,
    // so a send from anything downstream of the mix is dropped rather than built. (Once, `chain(..., mix)` in a send
    // did exactly that: chain gives back its last node, and the last node was the mix.)
    if (node === mix || node === pre || node === hush || node === out || node === roomIn || node === hillsIn || node === ringing) {
      noteErr('send.loop', 'a send from the master chain would feed back - dropped');
      return node;
    }
    if (to === roomIn || to === hillsIn) to = mix;
    node.connect(to);
    if (air) chain(node, G(air), roomIn);
    if (hills) chain(node, G(hills), hillsIn);
    return node;
  };

  // ---- recordings
  const buffers = {};
  let loaded = false;
  const ready = (async () => {
    let names = [];
    // (?bare: as a copy of the repo sounds, with no recordings)
    if (!new URLSearchParams(location.search).has('bare')) try { const r = await fetch(`${RECORDINGS}manifest.json`); if (r.ok) names = await r.json(); } catch { /* none: all of it is made here */ }
    await Promise.all(names.map(async (name) => {
      try { const r = await fetch(`${RECORDINGS}${name}.ogg`); if (r.ok) buffers[name] = await ctx.decodeAudioData(await r.arrayBuffer()); } catch { /* that one is done without */ }
    }));
    if (!new URLSearchParams(location.search).has('bare')) {
      await Promise.all(['quake-air', 'quake-ground'].map(async name => {
        try {
          const r = await fetch(`sfx/${name}.mp3`);
          if (r.ok) buffers[name] = await ctx.decodeAudioData(await r.arrayBuffer());
        } catch { /* quakeSound can synthesize each missing cue independently */ }
      }));
    }
    await Promise.all([1, 2, 3, 4, 5].map(async (i) => { try { const r = await fetch(`sfx/step${i}.ogg`); if (r.ok) buffers[`free${i}`] = await ctx.decodeAudioData(await r.arrayBuffer()); } catch { /* none */ } }));
    // (turned round now, not in the middle of a spell)
    // (said once, where an agent or a person looking will see it; not an error)
    if (!names.length) console.info('Sound: playing with no recordings, only what is made in code. MISSING_ASSETS.md in the repo says what the published game adds and how to get it: node tools/sounds.mjs fetch');
    for (const name of ['slam', 'deep', 'boom', 'far', 'tail']) turned(name);
    loaded = true;
    bedsBegin();
  })();
  const back = {};
  /** A recording turned round, so that it swells to where it began. */
  const turned = (name) => {
    const b = buffers[name];
    if (!b) return null;
    if (!back[name]) { const r = ctx.createBuffer(b.numberOfChannels, b.length, b.sampleRate); for (let c = 0; c < b.numberOfChannels; c++) r.getChannelData(c).set(Float32Array.from(b.getChannelData(c)).reverse()); back[name] = r; }
    return back[name];
  };
  /** Plays a recording, if it is there. */
  function play(name, { at = t(), gain = 1, rate = 1, pan = 0, low = 0, air = 0, hills = 0, to = mix, loop = false, fadeIn = 0, shape = null, rev = false, from = 0, bend = null, high = 0 } = {}) {
    const b = rev ? turned(name) : buffers[name];
    if (!b) return null;
    const s = ctx.createBufferSource(), g = G(gain);
    guardParam(s.playbackRate, 'rate');
    s.buffer = b; s.playbackRate.value = Number.isFinite(rate) ? rate : (noteErr('play.rate', name + ' rate ' + rate), 1); s.loop = loop;
    note(s, 'src');
    if (fadeIn) env(g.gain, at, [[0, 0], [fadeIn, gain]]);
    // (`shape`: how its level goes, as parts of `gain` over seconds, falling away as sounds do)
    if (shape) env(g.gain, at, shape.map(([s, v]) => [s, Math.max(v * gain, 0.0001)]), true);
    // (`low`: nothing above this is let through; `high`: nothing below)
    const cut = low ? chain(s, F('lowpass', low, 0.5)) : s;
    send(chain(high ? chain(cut, F('highpass', high, 0.5)) : cut, g, P(pan)), { air, hills, to });
    // (`bend`: [how many times slower it ends, over how many seconds]: as a record does when its power is cut)
    if (bend) env(s.playbackRate, at, [[0, rate], [bend[1], rate / bend[0]]], true);
    s.start(at, loop ? R() * b.duration : from);
    s.level = g;
    return s;
  }

  // ---- who hears
  const eye = { x: 0, y: 0, z: 0, rx: 1, rz: 0 };
  /** How a place is heard from where they stand: how far, how much to one side, and how near (1 beside them, 0 far off). */
  function hear(p) {
    const dx = p.x - eye.x, dz = p.z - eye.z, d = Math.hypot(dx, dz);
    return { d, pan: d > 0.5 ? ((dx * eye.rx + dz * eye.rz) / d) * Math.min(1, d / 8) : 0, near: Math.max(0, 1 - d / 110) };
  }

  // ---- what is always there: wind over open ground
  function bedsBegin() {
    const at = t(), low = F('lowpass', 420, 0.6), g = G(0.04);
    chain(noise('pink', at), low, g, beds);
    const l = O('sine', 0.07); chain(l, G(170), low.frequency); l.start(at);
    waver(g, at, undefined, [0.11, 0.23], 0.03);
    play('wind', { at, gain: 0.45, loop: true, to: beds, fadeIn: 2 });
  }

  // ---- the blast
  // While it is gathered: a low drone that climbs and opens and begins to shake and tear, the ground under it, a beat
  // that quickens, tones and hiss climbing, air drawn in, light gathering high up, and a stroke of magic as each
  // circle is written. As it falls: all of that snatched away, one falling line, the
  // circles ringing as the spark passes them. Then nothing at all, for as long as the picture is ink. Then the blast.
  let gathering = null;
  let lastBody = null;
  const shaper = (hard) => { const w = ctx.createWaveShaper(); w.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh(((i - 512) / 512) * hard)); return w; };
  /** A level that rises and falls with no edge to it: nothing at `at`, `peak` part-way, nothing again `lasts` later. */
  const swell = (param, at, lasts, peak, lean = 1) => param.setValueCurveAtTime(Float32Array.from({ length: 48 }, (_, i) => peak * Math.sin(Math.PI * (i / 47) ** lean) ** 2), at, lasts);
  /** A circle written: a swish of air drawn round in a ring, with a thin high note sliding up inside it and glints after. Nothing is struck. Each is bigger than the last. */
  function seal(i, at, scale = 1, plain = false) {
    const f = NOTES[i], k = 1 + 0.12 * i, lasts = 0.6 + 0.05 * i, big = (0.28 + 0.13 * i) * scale, side = i % 2 ? 1 : -1, bus = G(big), pan = P(0);
    // (it goes round: from one side across to the other)
    env(pan.pan, at, [[0, -0.75 * side], [lasts, 0.75 * side]]);
    send(chain(bus, pan), { air: 0.6 });
    // the swish: its pitch goes up and comes down as it passes, and it is doubled against itself a hair late, which is
    // what makes air sound swept and not merely blown
    const band = F('bandpass', 500 * k, 1.1), e = G(0), late = ctx.createDelay(0.02);
    env(band.frequency, at, [[0, 500 * k], [lasts * 0.55, 3800 * k], [lasts, 1500 * k]], true);
    env(late.delayTime, at, [[0, 0.006], [lasts * 0.6, 0.0012], [lasts, 0.004]]);
    swell(e.gain, at, lasts, 0.9, 0.8);
    chain(noise('white', at, at + lasts + 0.05), band, e, bus); chain(band, late, e);
    // the breath on top of it
    const airE = G(0);
    swell(airE.gain, at + 0.04, lasts, 0.3, 0.7);
    chain(noise('white', at, at + lasts + 0.1), F('highpass', 6000), airE, bus);
    // a note inside it, high and thin, sliding up: what makes it magic and not wind
    if (!plain) {
    const toneE = G(0);
    swell(toneE.gain, at, lasts * 1.5, 0.07, 0.6);
    for (const ratio of [8, 12.02, 16, 24.05]) { const o = O('sine', f * ratio); env(o.detune, at, [[0, -250], [lasts * 1.5, 150]]); chain(o, toneE); o.start(at); o.stop(at + lasts * 1.5 + 0.02); }
    chain(toneE, bus); chain(toneE, G(1.5), roomIn);
    // glints, climbing, scattered to either side
    for (let g = 0; g < 9; g++) {
      const when = at + lasts * (0.25 + 0.1 * g) + 0.02 * R(), o = O('sine', f * (16 + 3 * g)), pe = G(0);
      env(pe.gain, when, [[0, 0.0001], [0.004, 0.05 * big], [0.08, 0.0001]], true);
      send(chain(o, pe, P(R() * 1.6 - 0.8)), { air: 0.9 }); o.start(when); o.stop(when + 0.09);
    }
    }
    // and under it a swell too low to have an edge
    const lo = O('sine', 52), loE = G(0);
    env(lo.frequency, at, [[0, 52], [lasts, 74]], true); swell(loE.gain, at, lasts * 1.2, 0.25, 0.9);
    chain(lo, loE, bus); lo.start(at); lo.stop(at + lasts * 1.2 + 0.02);
  }
  /** One beat of what quickens under it. */
  function pulse(when, c, to) {
    const o = O('sine', 78), e = G(0);
    env(o.frequency, when, [[0, 78], [0.12, 38]], true); env(e.gain, when, [[0, 0.0001], [0.005, 0.1 + 1.15 * c], [0.16, 0.0001]], true);
    chain(o, e, to); o.start(when); o.stop(when + 0.18);
  }
  function begin() {
    if (gathering) stop(gathering, 0.05);
    const at = t(), bus = G(0), low = F('lowpass', 90, 2.5), shake = G(1), lfo = O('sine', 2.5), depth = G(0), stuff = [];
    const oscs = [['sawtooth', 41.2, 0.5], ['sawtooth', 41.5, 0.5], ['square', 82.1, 0.2], ['sine', 41.2, 0.9], ['sawtooth', 61.7, 0.22]].map(([type, f, level]) => { const o = O(type, f); chain(o, G(level), low); o.start(at); return o; });
    // (the drone is pushed harder and harder into something that tears it)
    const droneG = G(0.03), push = G(1);
    chain(low, shake, push, shaper(2), droneG, bus); chain(lfo, depth, shake.gain); lfo.start(at);
    // tones that climb two octaves while it gathers, and a hiss that climbs with them
    const riseF = F('bandpass', 300, 1.2), riseG = G(0);
    const rise = [[110, 0.5], [110.7, 0.5], [165.3, 0.3], [220.4, 0.25]].map(([f, level]) => { const o = O('sawtooth', f); chain(o, G(level), riseF); o.start(at); return o; });
    chain(riseF, riseG, bus);
    const whineG = G(0), whine = [['sine', 520, 0.6], ['sawtooth', 523, 0.1], ['sine', 782, 0.3]].map(([type, f, level]) => { const o = O(type, f); chain(o, G(level), whineG); o.start(at); return o; });
    chain(whineG, bus); chain(whineG, G(0.6), roomIn);
    const roarF = F('lowpass', 200, 0.7), roarG = G(0), roar = noise('pink', at);
    chain(roar, roarF, roarG, bus);
    const hissF = F('highpass', 1200), hissG = G(0), hiss = noise('white', at);
    chain(hiss, hissF, hissG, bus);
    const air = noise('pink', at), band = F('bandpass', 250, 0.9), airG = G(0);
    chain(air, band, airG, bus);
    // the ground under it
    const quakeG = G(0), quake = play('quake', { at, loop: true, low: 240, to: quakeG });
    quakeG.connect(bus);
    const high = G(0);
    for (const ratio of [1, 1.26, 1.5, 1.89, 2.52]) {
      const o = O('sine', 1568 * ratio * (1 + (R() - 0.5) * 0.01)), g = G(0.2), l = O('sine', 0.7 + 2.3 * R());
      chain(l, G(0.2), g.gain); chain(o, g, high); o.start(at); l.start(at); stuff.push(o, l);
    }
    chain(high, bus); chain(high, G(1.6), roomIn);
    send(bus, { air: 0.3 });
    bus.gain.setTargetAtTime(0.9, at, 0.08);
    gathering = { whine, whineG, roarF, roarG, bus, low, lfo, depth, band, airG, high, oscs, drone: shake, droneG, push, rise, riseF, riseG, hissF, hissG, quakeG, beat: at + 0.3, stuff: [...oscs, ...rise, ...whine, roar, lfo, air, hiss, ...(quake ? [quake] : []), ...stuff], written: 0 };
  }
  function stop(v, over) { const at = t(); v.bus.gain.cancelScheduledValues(at); v.bus.gain.setTargetAtTime(0, at, over / 3); for (const s of v.stuff) s.stop(at + over * 2 + 0.05); }
  function charge(c) {
    const v = gathering, at = t(), k = 0.06;
    for (const o of v.oscs) o.detune.setTargetAtTime(1200 * c ** 1.6, at, k);
    v.low.frequency.setTargetAtTime(90 + 2600 * c * c, at, k); v.droneG.gain.setTargetAtTime(0.03 + 0.44 * c ** 1.6, at, k); v.push.gain.setTargetAtTime(1 + 3 * c, at, k);
    v.lfo.frequency.setTargetAtTime(2.5 + 15 * c * c, at, k); v.depth.gain.setTargetAtTime(0.5 * c, at, k);
    for (const o of v.rise) o.detune.setTargetAtTime(2400 * c ** 1.5, at, k);
    v.riseF.frequency.setTargetAtTime(300 + 3400 * c ** 1.5, at, k); v.riseG.gain.setTargetAtTime(0.26 * c * c, at, k);
    v.hissF.frequency.setTargetAtTime(1200 + 5200 * c, at, k); v.hissG.gain.setTargetAtTime(0.13 * c ** 3, at, k);
    v.band.frequency.setTargetAtTime(250 + 3200 * c ** 1.5, at, k); v.airG.gain.setTargetAtTime(0.6 * c * c, at, k);
    v.quakeG.gain.setTargetAtTime(1.4 * c ** 2, at, k);
    for (const o of v.whine) o.detune.setTargetAtTime(3600 * c ** 1.3, at, k);
    v.whineG.gain.setTargetAtTime(0.11 * c ** 3, at, k);
    v.roarF.frequency.setTargetAtTime(200 + 5200 * c * c, at, k); v.roarG.gain.setTargetAtTime(0.6 * c * c, at, k);
    // (and in the last of it, all of it surges)
    v.bus.gain.setTargetAtTime(0.9 * (1 + 0.45 * c ** 8), at, k); pre.gain.setTargetAtTime(0.5 + 0.22 * c ** 6, at, k);
    v.high.gain.setTargetAtTime(0.08 * c, at, k);
    // (a beat under it, twice a second at first, a roll of fifteen a second when it is full)
    while (v.beat <= at + 0.03) { pulse(Math.max(v.beat, at), c, v.bus); v.beat += Math.max(0.065, 0.5 - 0.45 * c); }
    // (each circle is struck as it begins to be written: blast.js writes them by the same rule)
    while (v.written < NOTES.length && c * (HEIGHTS.length + 0.7) - v.written > 0.05) seal(v.written++, at);
    beds.gain.setTargetAtTime(1 - 0.85 * c, at, 0.2);
  }
  function cancel() {
    const v = gathering, at = t();
    if (!v) return;
    for (const o of v.oscs) o.detune.setTargetAtTime(-700, at, 0.15);
    stop(v, 0.4); gathering = null;
    pre.gain.setTargetAtTime(0.5, at, 0.1);
    beds.gain.setTargetAtTime(1, at, 0.6);
  }
  function fall() {
    const v = gathering, at = t();
    if (v) {
      v.drone.gain.cancelScheduledValues(at); v.drone.gain.setTargetAtTime(0, at, 0.012); v.depth.gain.setTargetAtTime(0, at, 0.01); v.high.gain.setTargetAtTime(0, at, 0.02);
      v.bus.gain.cancelScheduledValues(at); v.bus.gain.setTargetAtTime(0.9, at, 0.02); pre.gain.setTargetAtTime(0.5, at, 0.02); v.whineG.gain.setTargetAtTime(0, at, 0.015); v.roarG.gain.setTargetAtTime(0, at, 0.015);
      v.riseG.gain.setTargetAtTime(0, at, 0.015); v.quakeG.gain.setTargetAtTime(0, at, 0.02); v.hissG.gain.setTargetAtTime(0.3, at, 0.03);
      v.airG.gain.setTargetAtTime(0.95, at, 0.03); v.band.frequency.cancelScheduledValues(at); v.band.frequency.setTargetAtTime(7500, at, 0.09);
      for (const s of v.stuff) s.stop(at + FALL + 0.05);
      gathering = null;
    }
    // the spark coming down
    const zip = G(0); send(zip, { air: 0.4 });
    for (const [type, octave, level] of [['sine', 1, 0.2], ['triangle', 0.5, 0.1]]) { const o = O(type, 5200 * octave); env(o.frequency, at, [[0, 5200 * octave], [FALL, 230 * octave]], true); chain(o, G(level), zip); o.start(at); o.stop(at + FALL + 0.02); }
    env(zip.gain, at, [[0, 0.5], [FALL, 1.3], [FALL + 0.015, 0]]);
    // each circle rings like glass as it is passed, the highest first
    const top = HEIGHTS[HEIGHTS.length - 1];
    HEIGHTS.forEach((h, i) => {
      const when = at + (1 - h / top) * FALL, e = G(0);
      env(e.gain, when, [[0, 0.0001], [0.003, 0.2], [0.13, 0.0001]], true);
      for (const ratio of [4, 11.04]) { const o = O('sine', NOTES[i] * ratio); chain(o, e); o.start(when); o.stop(when + 0.15); }
      send(chain(e, P(i % 2 ? -0.3 : 0.3)), { air: 0.6 });
    });
  }
  // Note: the options used to destructure `ears`, which shadowed the master lowpass called ears, so `ears.frequency`
  // was `true.frequency` = undefined and env() threw a TypeError - the whole impact never ran past its first line:
  // the bang was heard once and the rest of that frame's sound was skipped. Hence openEars.
  function impact(place, { ring: withRing = true, ears: openEars = true } = {}) {
    const at = t(), { d, pan, near } = hear(place), level = 0.3 + 0.7 * near;
    // (it is seen before it is heard, by as long as sound takes to come: and until it comes there is nothing)
    const tb = at + 0.14 + Math.min(d / 343, 0.2), recorded = Boolean(buffers.boom);
    // This used to push hush to 0 and back, to make way for the bang. hush is shared, so that restore was wiped by a
    // later cancelScheduledValues and left hush at 0 for ever: all quiet after every bang. Not worth it - the bang
    // keeps its own ducking; the safety check stays, so whoever lowers hush gets it back afterwards.
    ensureHush();
    // ears: open for the crack, then dulled, and a long while clearing; and they ring
    const dull = 20000 * (2000 / 20000) ** Math.min(1, near * 1.1);
    env(ears.frequency, tb, [[0, 20000], [0.1, 20000], [0.45, dull], [1.2, dull], [openEars ? 5 : 1.6, 20000]], true);
    const ring = G(0);
    const ringHold = withRing ? 6.6 : 0.9, ringPeak = withRing ? 0.022 * near * near + 0.0001 : 0.005, ringEnd = withRing ? 6.5 : 1.0;
    for (const f of [5900, 6035]) { const o = O('sine', f); chain(o, ring); o.start(tb); o.stop(tb + ringHold); }
    env(ring.gain, tb, [[0, 0.0001], [0.4, ringPeak], [ringEnd, 0.0001]], true);
    ring.connect(ringing);
    env(beds.gain, tb, [[0, 0.08], [2.5, 0.08], [10, 1]]);

    // everything of the blast's body goes through this: its low end lifted
    const body = G(1), shelf = F('lowshelf', 130); lastBody = body; try { body.connect(bodyTap); } catch (e) { }
    shelf.gain.value = 10; chain(body, shelf, mix);
    // (for its first seconds everything is pushed past what the press will pass cleanly: as loud things are when they are too loud)
    env(pre.gain, tb, [[0, 0.5], [0.004, 0.95], [1.4, 0.95], [5.5, 0.5]]);
    // the crack: twice, a breath apart
    for (const [after, lasts, cut, amount] of [[0, 0.11, 1200, 1], [0.045, 0.17, 700, 0.6]]) {
      const e = G(0);
      env(e.gain, tb + after, [[0, amount * level], [lasts, 0.0001]], true);
      send(chain(noise('white', tb + after, tb + after + lasts + 0.02), F('highpass', cut), e, P(pan * 0.6)), { air: 0.35, hills: 0.6 });
    }
    // the body, made here: a roar of noise that closes down as it dies
    {
      const low = F('lowpass', 4200, 0.6), e = G(0);
      env(low.frequency, tb, [[0, 4200], [1.5, 170]], true); env(e.gain, tb, [[0, (recorded ? 0.5 : 1.15) * level], [3.6, 0.0001]], true);
      send(chain(noise('pink', tb, tb + 3.7), low, e), { air: 0.3, hills: 0.7, to: body });
    }
    // under it: a note that drops out of hearing, pushed hard enough to be heard on small speakers too; and a thump
    {
      const o = O('sine', 86), e = G(0);
      env(o.frequency, tb, [[0, 86], [0.5, 30]], true); env(e.gain, tb, [[0, 0.0001], [0.008, 1.5], [6, 0.0001]], true);
      chain(o, e, shaper(2.6), G(1.0 * level), mix); o.start(tb); o.stop(tb + 6.1);
      // (a second, lower and slower, that is felt more than heard)
      const o2 = O('sine', 52), e2 = G(0);
      env(o2.frequency, tb, [[0, 52], [1.4, 24]], true); env(e2.gain, tb, [[0, 0.0001], [0.02, 1.3], [7.5, 0.0001]], true);
      chain(o2, e2, shaper(2.2), G(0.9 * level), mix); o2.start(tb); o2.stop(tb + 7.6);
      const th = O('triangle', 140), te = G(0);
      env(th.frequency, tb, [[0, 140], [0.18, 48]], true); env(te.gain, tb, [[0, 1.0 * level], [0.36, 0.0001]], true);
      chain(th, te, mix); th.start(tb); th.stop(tb + 0.4);
      // (and a growl an octave up from the floor, shuddering, for speakers that have no floor)
      const growl = F('lowpass', 210, 1), ge = G(0), gw = G(1);
      waver(gw, tb, tb + 2.6, [11, 7.3], 0.9);
      env(ge.gain, tb, [[0, 0.0001], [0.01, 0.6 * level], [2.5, 0.0001]], true);
      for (const f of [55, 55.7, 82.4]) { const g = O('sawtooth', f); chain(g, growl); g.start(tb); g.stop(tb + 2.6); }
      chain(growl, gw, ge, mix);
    }
    // the ground going on shaking, and the fire's own roar: neither of them steady
    {
      const wob = G(1), e = G(0);
      waver(wob, tb, tb + 8.2, [2.7, 4.3, 0.8], 0.6);
      env(e.gain, tb, [[0, 0.0001], [0.1, 1.0 * level], [2.5, 0.42 * level], [5, 0.12 * level], [7.9, 0.012 * level], [8.15, 0.0001]], true);
      chain(noise('brown', tb, tb + 8.2), F('lowpass', 150, 0.7), wob, e, mix);
      const wob2 = G(1), e2 = G(0);
      waver(wob2, tb, tb + 6.2, [5.3, 0.9, 8.1], 0.55);
      env(e2.gain, tb, [[0, 0.0001], [0.25, 0.4 * level], [2.5, 0.06 * level], [6, 0.0001]], true);
      send(chain(noise('pink', tb, tb + 6.2), F('bandpass', 340, 0.6), wob2, e2, P(pan * 0.5)), { air: 0.3 });
    }
    // recordings over all that: the blast close, its weight, what rolls on, the fire, and the hills' answer
    play('boom', { at: tb, gain: 1.0 * level, rate: 0.8, pan: pan * 0.4, air: 0.35, hills: 0.5, to: body });
    play('deep', { at: tb, gain: 1.0 * level, rate: 0.66, to: body });
    play('dark', { at: tb, gain: 0.9 * level, rate: 0.7, to: body });
    play('slam', { at: tb, gain: 0.9 * level, rate: 0.5, air: 0.3, to: body });
    play('tail', { at: tb + 0.06, gain: 0.5 * level, rate: 0.78, air: 0.3, to: body, shape: [[0, 1], [2, 0.8], [5, 0.4], [9, 0.1], [15, 0.003]] });
    play('quake', { at: tb, gain: 1.2 * level, rate: 0.85, low: 260, shape: [[0, 1], [2, 0.8], [5, 0.4], [9, 0.06], [11.5, 0.001]] });
    // (it rolls: once more, lower, and once more again, as thunder does going away)
    play('deep', { at: tb + 1.15, gain: 0.75 * level, rate: 0.5, to: body, air: 0.3 });
    play('boom', { at: tb + 2.2, gain: 0.55 * level, rate: 0.55, low: 900, pan: -pan * 0.4, to: body, air: 0.4 });
    play('dark', { at: tb + 3.3, gain: 0.45 * level, rate: 0.55, low: 600, pan: pan * 0.4, to: body, air: 0.4 });
    play('fireball', { at: tb + 0.05, gain: 0.4 * level, pan: pan * 0.5, air: 0.2, shape: [[0, 1], [1.5, 0.4], [5, 0.07], [9.5, 0.002]] });
    play('far', { at: tb + 0.9, gain: 0.42 * level, rate: 0.9, low: 1500, pan: -pan * 0.5, shape: [[0, 1], [3, 0.5], [7, 0.02]] });
    // embers coming down: many small ticks, thinning out
    for (let k = 0; k < 70; k++) {
      const s = ctx.createBufferSource(), when = tb + 0.5 + 9.5 * R() ** 1.7;
      s.buffer = grain; s.playbackRate.value = 0.5 + 1.6 * R();
      send(chain(s, F('bandpass', 2200 + 4500 * R(), 2), G((0.05 + 0.2 * R()) * near), P(pan + R() - 0.5)), { air: 0.2 });
      s.start(when);
    }
  }
  // ---- pass two: the atomic sound. Same shape as the bang: begin starts the long tone, charge pushes it each frame,
  // end finishes it and fires. ----
  let atomicG = null;
  let sigilSkyG = null;
  let sigilBeamG = null;
  let sigilTailG = null;
  function atomicBegin() {
    if (atomicG) return;
    const at = t(), bus = G(0), low = F('lowpass', 90, 2.5), shake = G(1), lfo = O('sine', 2.5), depth = G(0);
    const oscs = [['sawtooth', 41.2, 0.5], ['sawtooth', 41.5, 0.5], ['square', 82.1, 0.2], ['sine', 41.2, 0.9], ['sawtooth', 61.7, 0.22]].map(([type, f, level]) => { const o = O(type, f); chain(o, G(level), low); o.start(at); return o; });
    const droneG = G(0.03), push = G(1);
    chain(low, shake, push, shaper(2), droneG, bus); chain(lfo, depth, shake.gain); lfo.start(at);
    const riseF = F('bandpass', 300, 1.2), riseG = G(0);
    const rise = [[110, 0.5], [110.7, 0.5], [165.3, 0.3], [220.4, 0.25]].map(([f, level]) => { const o = O('sawtooth', f); chain(o, G(level), riseF); o.start(at); return o; });
    chain(riseF, riseG, bus);
    const whineG = G(0), whine = [['sine', 520, 0.6], ['sawtooth', 523, 0.1], ['sine', 782, 0.3]].map(([type, f, level]) => { const o = O(type, f); chain(o, G(level), whineG); o.start(at); return o; });
    chain(whineG, bus); chain(whineG, G(0.6), roomIn);
    const roarF = F('lowpass', 200, 0.7), roarG = G(0), roar = noise('pink', at);
    chain(roar, roarF, roarG, bus);
    const hissF = F('highpass', 1200), hissG = G(0), hiss = noise('white', at);
    chain(hiss, hissF, hissG, bus);
    const air = noise('pink', at), band = F('bandpass', 250, 0.9), airG = G(0);
    chain(air, band, airG, bus);
    const high = G(0), highStuff = [];
    for (const ratio of [1, 1.26, 1.5, 1.89, 2.52]) {
      const o = O('sine', 1568 * ratio * (1 + (R() - 0.5) * 0.01)), g = G(0.2), l = O('sine', 0.7 + 2.3 * R());
      chain(l, G(0.2), g.gain); chain(o, g, high); o.start(at); l.start(at);
      highStuff.push(o, l);
    }
    chain(high, bus); chain(high, G(1.6), roomIn);
    send(bus, { air: 0.3 });
    bus.gain.setTargetAtTime(0.85, at, 0.08);
    atomicG = { bus, low, shake, lfo, depth, droneG, push, oscs, rise, riseF, riseG, whine, whineG, roarF, roarG, hissF, hissG, band, airG, high, beat: at + 0.3, stuff: [...oscs, ...rise, ...whine, roar, lfo, air, hiss, ...highStuff] };
  }
  function atomicChargeSnd(c) {
    if (!atomicG) return;
    const at = t(), k = 0.06, v = atomicG;
    for (const o of v.oscs) o.detune.setTargetAtTime(1100 * c ** 1.6, at, k);
    v.low.frequency.setTargetAtTime(90 + 2400 * c * c, at, k); v.droneG.gain.setTargetAtTime(0.03 + 0.4 * c ** 1.6, at, k); v.push.gain.setTargetAtTime(1 + 2.6 * c, at, k);
    v.lfo.frequency.setTargetAtTime(2.5 + 14 * c * c, at, k); v.depth.gain.setTargetAtTime(0.5 * c, at, k);
    for (const o of v.rise) o.detune.setTargetAtTime(2200 * c ** 1.5, at, k);
    v.riseF.frequency.setTargetAtTime(300 + 3100 * c ** 1.5, at, k); v.riseG.gain.setTargetAtTime(0.24 * c * c, at, k);
    v.hissF.frequency.setTargetAtTime(1200 + 4800 * c, at, k); v.hissG.gain.setTargetAtTime(0.12 * c ** 3, at, k);
    v.band.frequency.setTargetAtTime(250 + 3000 * c ** 1.5, at, k); v.airG.gain.setTargetAtTime(0.55 * c * c, at, k);
    for (const o of v.whine) o.detune.setTargetAtTime(3300 * c ** 1.3, at, k);
    v.whineG.gain.setTargetAtTime(0.1 * c ** 3, at, k);
    v.roarF.frequency.setTargetAtTime(200 + 4800 * c * c, at, k); v.roarG.gain.setTargetAtTime(0.55 * c * c, at, k);
    v.bus.gain.setTargetAtTime(0.85 * (1 + 0.4 * c ** 8), at, k); v.high.gain.setTargetAtTime(0.08 * c, at, k);
    while (v.beat <= at + 0.03) { pulse(Math.max(v.beat, at), c, v.bus); v.beat += Math.max(0.065, 0.5 - 0.45 * c); }
  }
  function atomicStop(over) {
    if (!atomicG) return;
    stop(atomicG, over); atomicG = null;
    const at = t();
    ears.frequency.cancelScheduledValues(at);
    ears.frequency.setTargetAtTime(20000, at, 0.12);
  }
  function atomicArraySnd() {
    const at = t(), bus = G(0);
    chain(bus, mix); chain(bus, G(0.32), roomIn);
    env(bus.gain, at, [[0, 0.0001], [0.08, 0.16], [1.9, 0.09], [3.1, 0.0001]], true);
    for (const [f, pan, level] of [[82.41, -0.6, 0.34], [123.47, 0.6, 0.24], [164.81, -0.2, 0.18], [246.94, 0.25, 0.1]]) {
      const o = O('sine', f), g = G(level), l = O('sine', 2.1 + R() * 1.5), lg = G(f * 0.012);
      chain(l, lg, o.frequency); chain(o, g, P(pan), bus); o.start(at); l.start(at);
      o.stop(at + 3.2); l.stop(at + 3.2);
    }
    const air = noise('pink', at, at + 3.1), band = F('bandpass', 260, 1.4), ae = G(0);
    env(band.frequency, at, [[0, 260], [2.8, 3100]], true);
    env(ae.gain, at, [[0, 0.0001], [0.4, 0.11], [2.8, 0.0001]], true);
    chain(air, band, ae, bus);
  }
  function atomicLineSnd() {
    const at = t();
    if (atomicG) {
      atomicG.bus.gain.cancelScheduledValues(at);
      atomicG.bus.gain.setTargetAtTime(0.14, at, 0.14);
      atomicG.high.gain.setTargetAtTime(0.01, at, 0.12);
      atomicG.hissG.gain.setTargetAtTime(0.015, at, 0.12);
      atomicG.roarG.gain.setTargetAtTime(0.08, at, 0.14);
    }
    ears.frequency.cancelScheduledValues(at);
    ears.frequency.setTargetAtTime(1800, at, 0.16);
    hushed(2.4, 9);
    const sub = O('sine', 43), e = G(0);
    env(sub.frequency, at, [[0, 43], [1.9, 24]], true);
    env(e.gain, at, [[0, 0.0001], [0.08, 0.52], [1.9, 0.0001]], true);
    chain(sub, e, shaper(1.8), G(0.72), mix);
    sub.start(at); sub.stop(at + 2.0);
    const ring = O('sine', 1760), re = G(0);
    env(ring.frequency, at + 0.55, [[0, 1760], [1.1, 1180]], true);
    env(re.gain, at + 0.55, [[0, 0.0001], [0.02, 0.035], [1.2, 0.0001]], true);
    send(chain(ring, re, P(0)), { air: 0.65, hills: 0.2 });
    ring.start(at + 0.55); ring.stop(at + 1.78);
  }
  function atomicAfterSnd() {
    const at = t();
    const wash = noise('brown', at, at + 6.8), low = F('lowpass', 230, 0.8), e = G(0);
    env(low.frequency, at, [[0, 230], [6.4, 42]], true);
    env(e.gain, at, [[0, 0.0001], [0.5, 0.16], [4.8, 0.045], [6.7, 0.0001]], true);
    chain(wash, low, e, shaper(1.25), G(0.72), mix);
    const shimmer = O('sine', 392), se = G(0);
    env(shimmer.frequency, at, [[0, 392], [5.5, 98]], true);
    env(se.gain, at, [[0, 0.0001], [0.8, 0.025], [5.6, 0.0001]], true);
    send(chain(shimmer, se, P(0)), { air: 0.7, hills: 0.2 });
    shimmer.start(at); shimmer.stop(at + 5.8);
  }
  function atomicWhisperSnd(o = {}) {
    const at = t();
    if (o.beat === 2) {
      // "I AM..." — deeper heartbeat thump + inward convergence sweep + crystal radar ping
      const sub = O('sine', 54), se = G(0.0001);
      env(sub.frequency, at, [[0, 54], [0.52, 24]], true);
      env(se.gain, at, [[0, 0.0001], [0.02, 0.62], [0.58, 0.0001]], true);
      chain(sub, se, shaper(1.75), G(0.76), mix);
      sub.start(at); sub.stop(at + 0.62);
      const sw = noise('pink', at, at + 0.76), bp = F('bandpass', 1800, 2.4), sg = G(0.0001);
      env(bp.frequency, at, [[0, 2400], [0.72, 180]], true);
      env(sg.gain, at, [[0, 0.0001], [0.22, 0.22], [0.74, 0.0001]], true);
      send(chain(sw, bp, sg, P(0)), { air: 0.68 });
      const ping = O('sine', 1320), pg = G(0.0001);
      env(pg.gain, at, [[0, 0.0001], [0.012, 0.14], [0.72, 0.0001]], true);
      send(chain(ping, pg, P(0)), { air: 0.85 });
      ping.start(at); ping.stop(at + 0.76);
      return;
    }
    if (o.beat === 3) {
      // "ATOMIC." — 0.38s TOTAL DEAD-SILENCE VACUUM FREEZE + chilling crystal pin-drop!
      atomicStop(0.05);
      duck(at, 0.36, 0.92);
      const pin = O('sine', 2093), pg = G(0.0001);
      env(pg.gain, at, [[0, 0.0001], [0.006, 0.11], [0.34, 0.0001]], true);
      send(chain(pin, pg, P(0)), { air: 0.9 });
      pin.start(at); pin.stop(at + 0.38);
    }
  }
  function atomicBrassDropSnd() {
    // Signature Eminence in Shadow metallic-brass sub-bass "BWAHHHHHHM" atomic drop!
    const at = t();
    const lp = F('lowpass', 1100, 1.4), bus = G(0.0001);
    env(lp.frequency, at, [[0, 1450], [0.45, 580], [2.6, 95]], true);
    env(bus.gain, at, [[0, 0.0001], [0.025, 0.72], [0.85, 0.48], [2.8, 0.0001]], true);
    for (const [hz, vol] of [[44.0, 0.42], [44.38, 0.42], [65.9, 0.26], [88.0, 0.22]]) {
      const o = O('sawtooth', hz);
      chain(o, G(vol), lp);
      o.start(at); o.stop(at + 2.95);
    }
    send(chain(lp, shaper(1.85), bus, P(0)), { air: 0.62, hills: 0.48 });
    const sub = O('sine', 64), sg = G(0.0001);
    env(sub.frequency, at, [[0, 64], [0.32, 30], [2.5, 21]], true);
    env(sg.gain, at, [[0, 0.0001], [0.02, 0.92], [2.65, 0.0001]], true);
    chain(sub, sg, shaper(1.6), G(0.85), mix);
    sub.start(at); sub.stop(at + 2.75);
  }
  // ---- Sky Judgment: its own celestial voice. Glass bells and an open-fifth choir charge overhead, the air is
  // pulled upward, and the fall is a clean harmonic crack followed by a long cloud of resonance. None of this uses
  // the atomic / blast drone, pulse or impact chain.
  function sigilSkyLayer(index) {
    const i = Math.max(0, Math.min(SKY_NOTES.length - 1, index));
    const at = t(), f = SKY_NOTES[i], side = i % 2 ? 0.52 : -0.52, bus = G(0), pan = P(side);
    send(chain(bus, pan), { air: 0.72, hills: 0.14 });
    env(bus.gain, at, [[0, 0.0001], [0.012, 0.34 + i * 0.015], [0.42, 0.085], [0.82, 0.0001]], true);
    for (const [ratio, type, level] of [[1, 'sine', 0.42], [2.01, 'sine', 0.2], [3.98, 'triangle', 0.08]]) {
      const o = O(type, f * ratio), e = G(level);
      env(o.detune, at, [[0, 18 + i * 5], [0.55, -12 - i * 3]], true);
      chain(o, e, bus);
      o.start(at); o.stop(at + 0.86);
    }
    const brush = noise('white', at, at + 0.56), band = F('bandpass', 1600 + i * 260, 1.5), e = G(0);
    env(band.frequency, at, [[0, 1200 + i * 220], [0.48, 4400 + i * 360]], true);
    env(e.gain, at, [[0, 0.0001], [0.08, 0.055], [0.55, 0.0001]], true);
    chain(brush, band, e, bus);
  }
  function sigilSkyBegin() {
    if (sigilSkyG) sigilSkyStop(0.08);
    const at = t(), bus = G(0), low = F('lowpass', 260, 0.8), airF = F('bandpass', 320, 1.25);
    const lowG = G(0), airG = G(0), choirG = G(0), stuff = [];
    const lowTone = O('sine', 55), lowFifth = O('sine', 82.41);
    lowTone.start(at); lowFifth.start(at); stuff.push(lowTone, lowFifth);
    chain(lowTone, G(0.55), low); chain(lowFifth, G(0.26), low); chain(low, lowG, bus);
    for (const [f, pan, level] of [[146.83, -0.56, 0.18], [220, 0.42, 0.12], [293.66, -0.18, 0.08], [440, 0.58, 0.045]]) {
      const o = O('sine', f), e = G(level);
      const breathe = O('sine', 0.33 + f / 2400), bg = G(f * 0.0035);
      chain(breathe, bg, o.detune); chain(o, e, P(pan), choirG);
      o.start(at); breathe.start(at); stuff.push(o, breathe);
    }
    chain(choirG, bus);
    const air = noise('pink', at);
    stuff.push(air);
    chain(air, airF, airG, bus);
    send(bus, { air: 0.58, hills: 0.2 });
    chain(bus, G(0.32), roomIn);
    env(bus.gain, at, [[0, 0.0001], [0.24, 0.24], [2.8, 0.32]], true);
    env(low.frequency, at, [[0, 260], [2.8, 170]], true);
    env(lowG.gain, at, [[0, 0.0001], [0.4, 0.18], [2.8, 0.24]], true);
    env(airF.frequency, at, [[0, 320], [2.8, 820]], true);
    env(airG.gain, at, [[0, 0.0001], [0.7, 0.018], [2.8, 0.065]], true);
    env(choirG.gain, at, [[0, 0.0001], [0.55, 0.55], [2.8, 0.78]], true);
    sigilSkyG = { bus, stuff, low, lowG, airF, airG, choirG, lowTone, lowFifth };
  }
  function sigilSkyCharge(c) {
    if (!sigilSkyG) return;
    const at = t(), k = 0.075, v = sigilSkyG, q = Math.min(1, Math.max(0, c));
    v.bus.gain.setTargetAtTime(0.22 + 0.22 * q, at, k);
    v.low.frequency.setTargetAtTime(170 + 620 * q * q, at, k);
    v.lowG.gain.setTargetAtTime(0.26 + 0.28 * q * q, at, k);
    v.lowTone.detune.setTargetAtTime(-220 * q, at, k);
    v.lowFifth.detune.setTargetAtTime(460 * q, at, k);
    v.airF.frequency.setTargetAtTime(820 + 5200 * q ** 1.5, at, k);
    v.airG.gain.setTargetAtTime(0.03 + 0.2 * q ** 1.7, at, k);
    v.choirG.gain.setTargetAtTime(0.55 + 0.9 * q * q, at, k);
  }
  function sigilSkyExpand() {
    const at = t(), bus = G(0);
    send(bus, { air: 0.82, hills: 0.25 });
    env(bus.gain, at, [[0, 0.0001], [0.16, 0.28], [1.8, 0.15], [3.0, 0.0001]], true);
    for (const [f, pan, level] of [[146.83, -0.46, 0.24], [220, 0.4, 0.18], [293.66, -0.16, 0.12], [440, 0.55, 0.07], [587.33, -0.64, 0.04]]) {
      const o = O('sine', f), e = G(level);
      chain(o, e, P(pan), bus);
      o.start(at); o.stop(at + 3.15);
    }
    const air = noise('white', at, at + 3.0), band = F('bandpass', 900, 1.6), e = G(0);
    env(band.frequency, at, [[0, 900], [2.7, 6800]], true);
    env(e.gain, at, [[0, 0.0001], [0.45, 0.045], [2.8, 0.0001]], true);
    chain(air, band, e, bus);
  }
  function sigilSkyPreRelease() {
    const at = t();
    if (sigilSkyG) {
      sigilSkyG.bus.gain.cancelScheduledValues(at);
      sigilSkyG.bus.gain.setTargetAtTime(0.035, at, 0.1);
      sigilSkyG.airG.gain.setTargetAtTime(0.018, at, 0.1);
    }
    duck(at, 0.18, 0.24);
    ears.frequency.cancelScheduledValues(at);
    ears.frequency.setTargetAtTime(6800, at, 0.12);
    const inhaleAt = at + 0.03, inhale = noise('white', inhaleAt, inhaleAt + 0.56);
    const band = F('bandpass', 480, 1.8), e = G(0);
    env(band.frequency, inhaleAt, [[0, 480], [0.54, 8900]], true);
    env(e.gain, inhaleAt, [[0, 0.0001], [0.2, 0.16], [0.54, 0.48], [0.56, 0.0001]], true);
    send(chain(inhale, band, e), { air: 0.7, hills: 0.12 });
    for (const [delay, f, pan, level] of [[0.08, 1174.66, -0.42, 0.16], [0.22, 1567.98, 0.48, 0.11], [0.38, 880, 0, 0.1]]) {
      const o = O('sine', f), oe = G(0);
      env(oe.gain, at + delay, [[0, 0.0001], [0.008, level], [0.58, 0.0001]], true);
      send(chain(o, oe, P(pan)), { air: 0.78 });
      o.start(at + delay); o.stop(at + delay + 0.62);
    }
  }
  function sigilSkyImpact(place) {
    sigilSkyStop(0.06);
    const at = t(), h = hear(place), pan = h?.pan ?? 0, bus = G(0), p = P(pan * 0.55);
    send(chain(bus, p), { air: 0.62, hills: 0.38 });
    env(bus.gain, at, [[0, 0.0001], [0.02, 1.25], [0.55, 0.72], [2.5, 0.0001]], true);
    duck(at, 0.2, 0.42);
    ears.frequency.cancelScheduledValues(at);
    ears.frequency.setTargetAtTime(2900, at + 0.01, 0.08);
    ears.frequency.setTargetAtTime(20000, at + 0.8, 0.3);
    const sub = O('sine', 62), subE = G(0);
    env(sub.frequency, at, [[0, 62], [1.9, 27]], true);
    env(subE.gain, at, [[0, 0.0001], [0.025, 0.62], [1.9, 0.0001]], true);
    chain(sub, subE, shaper(1.45), G(0.72), bus);
    sub.start(at); sub.stop(at + 2.0);
    const wash = noise('brown', at, at + 2.7), low = F('lowpass', 340, 0.85), lowE = G(0);
    env(low.frequency, at, [[0, 340], [2.5, 38]], true);
    env(lowE.gain, at, [[0, 0.0001], [0.18, 0.46], [1.6, 0.18], [2.65, 0.0001]], true);
    chain(wash, low, lowE, bus);
    const crack = noise('white', at, at + 0.28), high = F('bandpass', 2400, 1.7), crackE = G(0);
    env(high.frequency, at, [[0, 2400], [0.25, 7200]], true);
    env(crackE.gain, at, [[0, 0.0001], [0.008, 0.7], [0.25, 0.0001]], true);
    chain(crack, high, crackE, bus);
    for (const [f, pan2, level] of [[1174.66, -0.62, 0.13], [880, 0.55, 0.1], [587.33, -0.24, 0.08], [440, 0.22, 0.06]]) {
      const o = O('sine', f), oe = G(0);
      env(oe.gain, at + 0.015, [[0, 0.0001], [0.018, level], [1.65, 0.0001]], true);
      chain(o, oe, P(pan2), bus);
      o.start(at + 0.015); o.stop(at + 1.72);
    }
  }
  function sigilSkyStop(over = 0.3) {
    if (!sigilSkyG) return;
    stop(sigilSkyG, over);
    sigilSkyG = null;
  }
  function sigilBeamStart(place) {
    sigilBeamStop(0.12);
    const at = t(), h = hear(place), bus = G(0), pan = P((h?.pan ?? 0) * 0.72);
    const lowF = F('lowpass', 180, 1.1), lowG = G(0);
    const rushF = F('bandpass', 720, 1.3), rushG = G(0);
    const highG = G(0);
    const sources = [];
    const low = noise('brown', at), rush = noise('pink', at);
    sources.push(low, rush);
    chain(low, lowF, lowG, bus);
    chain(rush, rushF, rushG, bus);
    for (const [f, level] of [[82.4, 0.22], [123.6, 0.12], [247.2, 0.065], [494.4, 0.028]]) {
      const osc = O('sine', f), e = G(level);
      chain(osc, e, highG);
      osc.start(at);
      sources.push(osc);
    }
    chain(highG, bus);
    chain(bus, pan, mix);
    send(bus, { air: 0.42, hills: 0.18 });
    chain(bus, G(0.3), roomIn);
    env(bus.gain, at, [[0, 0.0001], [0.16, 0.72], [1.35, 0.56], [6.8, 0.36]], true);
    env(lowF.frequency, at, [[0, 180], [1.8, 92], [5.8, 38]], true);
    env(lowG.gain, at, [[0, 0.0001], [0.12, 0.9], [4.2, 0.72], [6.6, 0.24]], true);
    env(rushF.frequency, at, [[0, 720], [1.1, 2450], [4.6, 640]], true);
    env(rushG.gain, at, [[0, 0.0001], [0.2, 0.34], [4.5, 0.26], [6.8, 0.1]], true);
    sigilBeamG = { bus, sources, rushF, lowF };
  }
  function sigilBeamStop(over = 0.35) {
    if (!sigilBeamG) return;
    const at = t(), v = sigilBeamG, end = at + Math.max(0.08, over);
    v.bus.gain.cancelScheduledValues(at);
    v.bus.gain.setTargetAtTime(0.0001, at, Math.max(0.03, over / 3));
    for (const source of v.sources) {
      try { source.stop(end + 0.08); } catch { /* already stopped */ }
    }
    sigilBeamG = null;
  }
  function sigilAfterSnd(place) {
    sigilTailStop(0.08);
    const at = t(), h = hear(place), bus = G(0), pan = P((h?.pan ?? 0) * 0.55);
    const sources = [];
    const wash = noise('brown', at), low = F('lowpass', 190, 0.9), washG = G(0);
    const air = noise('pink', at), airF = F('bandpass', 720, 1.1), airG = G(0);
    sources.push(wash, air);
    chain(wash, low, washG, bus);
    chain(air, airF, airG, bus);
    for (const [f, level] of [[98, 0.055], [147, 0.03], [294, 0.018]]) {
      const osc = O('sine', f), gain = G(level);
      chain(osc, gain, bus);
      osc.start(at);
      sources.push(osc);
    }
    chain(bus, pan, mix);
    send(bus, { air: 0.42, hills: 0.2 });
    env(bus.gain, at, [[0, 0.0001], [0.18, 0.42], [1.6, 0.2], [2.55, 0.0001]], true);
    env(low.frequency, at, [[0, 190], [2.5, 44]], true);
    env(washG.gain, at, [[0, 0.0001], [0.25, 0.6], [1.8, 0.24], [2.55, 0.0001]], true);
    env(airF.frequency, at, [[0, 720], [2.4, 180]], true);
    env(airG.gain, at, [[0, 0.0001], [0.35, 0.16], [2.5, 0.0001]], true);
    sigilTailG = { bus, sources };
  }
  function sigilTailStop(over = 0.3) {
    if (!sigilTailG) return;
    const at = t(), v = sigilTailG;
    v.bus.gain.cancelScheduledValues(at);
    v.bus.gain.setTargetAtTime(0.0001, at, Math.max(0.03, over / 3));
    for (const source of v.sources) {
      try { source.stop(at + over + 0.08); } catch { /* already stopped */ }
    }
    sigilTailG = null;
  }
  function atomicFire(place, opts = {}) {
    atomicStop(0.05);
    impact(place, opts);
    const at = t() + 0.06;
    for (const [dt0, gain, rate, pan] of [[2.6, 0.3, 0.4, 0.3], [4.4, 0.2, 0.34, -0.25]]) {
      const o2 = O('sine', 60 * rate), e = G(0);
      env(o2.frequency, at + dt0, [[0, 60 * rate], [3, 24]], true);
      env(e.gain, at + dt0, [[0, 0.0001], [0.1, gain], [3.6, 0.0001]], true);
      chain(o2, e, shaper(2.4), G(0.85), P(pan), mix);
      o2.start(at + dt0); o2.stop(at + dt0 + 3.8);
    }
  }

  /** The ring of air from it reaching them. */
  function gust(power, pan) {
    const at = t(), band = F('bandpass', 260, 0.8), e = G(0), p = P(pan * 0.8);
    env(band.frequency, at, [[0, 260], [0.25, 1500], [1.1, 380]], true); env(e.gain, at, [[0, 0.0001], [0.18, 0.75 * power + 0.0001], [1.6, 0.0001]], true);
    env(p.pan, at, [[0, pan * 0.8], [1.2, -pan * 0.6]]);
    send(chain(noise('pink', at, at + 1.7), band, e, p), { air: 0.25 });
    const b = G(0);
    env(b.gain, at, [[0, 0.0001], [0.08, 1.4 * power + 0.0001], [1.1, 0.0001]], true);
    chain(noise('brown', at, at + 1.2), F('lowpass', 140), b, mix);
  }
  /** What it broke coming down: `amount` 0 to 1. */
  function debris(amount, pan) {
    const at = t(), recorded = Boolean(buffers.rubble);
    play('bricks', { at, gain: 0.7 * amount, pan: pan * 0.6, air: 0.25 });
    play('rubble', { at: at + 0.25, gain: 0.8 * amount, rate: 0.9, pan: pan * 0.7, air: 0.25 });
    play('dust', { at: at + 1.3, gain: 0.7 * amount, pan: pan * 0.5, air: 0.2 });
    play('rubble', { at: at + 1.9, gain: 0.4 * amount, rate: 0.75, pan: pan * 0.4, air: 0.3 });
    for (let k = 0, n = 8 + 30 * amount; k < n; k++) {
      const when = at + 3.2 * R() ** 1.4, lasts = 0.07 + 0.25 * R(), e = G(0);
      env(e.gain, when, [[0, (0.15 + 0.5 * R()) * amount * (recorded ? 0.35 : 1)], [lasts, 0.0001]], true);
      send(chain(noise('brown', when, when + lasts + 0.02), F('lowpass', 260 + 1100 * R()), e, P(pan + (R() - 0.5) * 0.7)), { air: 0.2 });
    }
  }

  // ---- the singularity
  let pit = null;
  /** The last `seconds` of a recording played backwards at `rate`: it swells and stops dead `seconds` after `at`. */
  const intake = (name, at, seconds, o) => { const b = buffers[name]; return b ? play(name, { ...o, rev: true, at, from: Math.max(0, b.duration - seconds * (o.rate ?? 1)) }) : null; };
  /** Something very heavy landing, made of noise (and never of a note that slides, which sounds like a machine). */
  function thud(at, level, lasts, to) {
    const low = F('lowpass', 260, 0.8), e = G(0);
    env(low.frequency, at, [[0, 260], [lasts * 0.6, 55]], true); env(e.gain, at, [[0, 0.0001], [0.006, level], [lasts, 0.0001]], true);
    chain(noise('brown', at, at + lasts + 0.05), low, e, shaper(3), to);
  }
  // Celestial score. All partials are synthesized here, independent of the sample bank.
  let organWave;
  function skyVoice(group, hz, pan, at, points, reed=false) {
    const o=O('sine',hz), gain=G(0);
    if (reed) {
      organWave ??= ctx.createPeriodicWave(new Float32Array(10),
        Float32Array.of(0,1,.42,.28,.11,.09,.035,.02,.012,.006));
      o.setPeriodicWave(organWave);
    }
    chain(o,gain,P(pan),group.bus);
    env(gain.gain,at,points);
    o.start(at);
    const last=points.at(-1);
    if(last[1]===0) o.stop(at+last[0]+.02);
    else group.voices.push(o);
  }
  function pitOpen() {
    if(pit) pitShut(pit);
    const at=t(), bus=G(.58);
    pit={bus,voices:[]};
    bus.connect(pre);
    // Glass overtones first, then a slowly voiced C minor ninth as the sky opens.
    for(const [i,hz] of [784,1176,1581,2129,2730].entries()) {
      skyVoice(pit,hz,(i%2?1:-1)*.63,at+i*.065,
        [[0,0],[.035,.078/(i+1)],[.63,.017/(i+1)],[2.8,0]]);
    }
    for(const [i,hz] of [65.406,98,130.813,155.563,196,293.665].entries()) {
      const level=[.24,.15,.105,.072,.062,.04][i];
      for(const side of [-1,1]) {
        skyVoice(pit,hz*(1+side*.0016),side*(.16+i*.125),at,
          [[0,0],[.17+i*.3,0],[1.3+i*.42,level*.38],[4.9,level],[6.2,level*.61],[8,level*.8]],true);
      }
    }
    skyVoice(pit,32.703,0,at,[[0,0],[1.55,0],[3,.24],[5,.4],[7,.22]]);
    beds.gain.setTargetAtTime(.14,at,.38);
  }
  function pitClose() {
    const at=t();
    // The chord narrows to a single octave before cutting to silence.
    for(const [i,hz] of [261.626,523.25,1046.5].entries())
      skyVoice(pit,hz,(i-1)*.58,at,[[0,0],[SHUT*.73,.115/(i+1)],[SHUT*.97,0]]);
    pit.bus.gain.setTargetAtTime(0,at+SHUT*.66,.055);
  }
  function pitShut(v) {
    const at=t();
    v.bus.gain.cancelScheduledValues(at);
    v.bus.gain.setTargetAtTime(0,at,.006);
    for(const o of v.voices)o.stop(at+.06);
    beds.gain.setTargetAtTime(1,at,.68);
    pit=null;
  }
  function pitBurst() {
    if(pit) pitShut(pit);
    const at=t(), strike=at+.16, tail={bus:G(.64),voices:[]};
    tail.bus.connect(pre);
    env(pre.gain,at,[[0,.5],[.012,.0001],[.159,.0001],[.17,.56],[1.6,.5]]);
    // A single resonant strike, then a suspended chord resolving into daylight.
    for(const [i,hz] of [43.65,87.31,131.4,184.2,277.5,391.8,576.6,853.2,1370].entries()) {
      const level=.78/(1+i*.71);
      skyVoice(tail,hz,Math.sin(i*4)*.68,strike+i*.002,
        [[0,0],[.009,level],[.16,level*.56],[.88,level*.15],[3.6-i*.31,0]]);
    }
    for(const [i,hz] of [174.61,261.63,349.23,440,523.25,784].entries())
      skyVoice(tail,hz,(i%2?1:-1)*.74,strike+.24+i*.087,
        [[0,0],[.43,.081/(1+i*.35)],[1.5,.023],[4.1,0]],true);
  }

  // ---- the whirlwind
  let gale = null;
  /** Static: a scatter of sharp ticks, thick at first. */
  function crackle(at, lasts, level, to = mix) {
    for (let n = Math.floor(lasts * 90), q = 0; q < n; q++) {
      const s = ctx.createBufferSource(), when = at + lasts * R() ** 1.5;
      s.buffer = grain; s.playbackRate.value = 0.5 + 1.2 * R();
      chain(s, F('bandpass', 900 + 1600 * R(), 0.8), G(level * (0.3 + 0.7 * R())), P(R() * 1.6 - 0.8), to); s.start(when);
    }
  }
  /** Thunder a little way off: no crack, only its roll. */
  function mutter(level, pan) {
    const at = t();
    if (!play('far', { at, gain: 0.35 * level, rate: 0.75 + 0.4 * R(), low: 900, pan, air: 0.3, shape: [[0, 1], [1.5, 0.5], [5, 0.01]] })) {
      const e = G(0);
      env(e.gain, at, [[0, 0.0001], [0.08, 0.5 * level], [2.2, 0.0001]], true);
      send(chain(noise('brown', at, at + 2.3), F('lowpass', 220), e, P(pan)), { air: 0.3 });
    }
  }
  function galeBegin(place) {
    if (gale) galeEnd(gale, 0.1);
    const at = t(), h = hear(place), stuff = [];
    // all of its roar is driven a little and its low end lifted; how loud it is, is set after that
    const bus = G(0), post = G(0.05), shelf = F('lowshelf', 110), out = G(1), pan = P(h.pan * 0.7), rough = G(1), growl = O('sine', 27), growlDepth = G(0);
    shelf.gain.value = 11;
    chain(growl, growlDepth, rough.gain); growl.start(at);
    chain(bus, rough, G(1.0), shaper(3), post, shelf, out, pan, mix); chain(out, G(0.3), roomIn);
    // (a floor under it that does not turn with it: two notes at the bottom of hearing, a hair apart; these are not torn)
    const floorG = G(0), floor = [[33, -0.6], [35.2, 0.6]].map(([f, side]) => { const o = O('sine', f); chain(o, P(side), floorG); o.start(at); return o; });
    chain(floorG, shaper(2.2), G(0.3), out);
    env(bus.gain, at, [[0, 0], [0.25, 1]]);
    // recordings, each on its own level: hard gusts and the open wind slowed (its body), the ground, stone and timber
    // carried round, fire rumbling and rushing, a fast stream
    const loop = (name, rate, low = 0) => { const g = G(0), s = play(name, { at, loop: true, rate, low, to: g }); g.connect(bus); if (s) stuff.push(s); return { g, s, rate }; };
    const gusts = loop('gusts', 0.7), wind = loop('wind', 0.55), quake = loop('quake', 0.7, 200), quake2 = loop('quake', 0.42, 140), deepfire = loop('firetex', 0.35, 300), grind = loop('grind', 0.9), stress = loop('stress', 0.7), fireA = loop('firetex', 0.8), fireB = loop('firewind', 1), rush = loop('rush', 1);
    // made here: its roar, low, chopped by its own turning; its middle, going round from ear to ear; the hiss of what it carries
    const chop = G(1), roarG = G(0), turn = O('sine', 3.2), flutter = O('sine', 13.5), low = noise('brown', at);
    chain(turn, G(0.35), chop.gain); chain(flutter, G(0.2), chop.gain); turn.start(at); flutter.start(at);
    chain(low, F('lowpass', 200, 0.9), chop, roarG, bus);
    const midG = G(0), midPan = P(0), round = O('sine', 1.6), mid = noise('pink', at);
    chain(round, G(0.9), midPan.pan); round.start(at); chain(mid, F('bandpass', 520, 0.7), midG, midPan, bus);
    const hissG = G(0), hissPan = P(0), round2 = O('sine', 2.3), hiss = noise('white', at);
    chain(round2, G(-0.9), hissPan.pan); round2.start(at); chain(hiss, F('highpass', 3500), hissG, hissPan, bus);
    // its voice: wind whistling, heard through three narrow gaps that waver; this is not torn, and comes from far off too
    const howlIn = G(5), howlG = G(0), voice = play('whistle', { at, loop: true, to: howlIn }) ?? noise('pink', at);
    if (!buffers.whistle) voice.connect(howlIn);
    const howls = [392, 587.3, 784].map((f, i) => { const band = F('bandpass', f, 14), l = O('sine', 0.21 + 0.13 * i); chain(l, G(f * 0.05), band.frequency); l.start(at); chain(howlIn, band, howlG); return l; });
    chain(howlG, out); chain(howlG, G(1.2), roomIn);
    gale = { growlDepth, floorG, quake2, deepfire, bus, post, out, pan, gusts, wind, quake, grind, stress, fireA, fireB, rush, roarG, turn, midG, hissG, howlG, written: 0, stuff: [...stuff, growl, ...floor, turn, flutter, low, round, mid, round2, hiss, voice, ...howls] };
    // the air snatched in toward the place
    const band = F('bandpass', 300, 1.2), e = G(0);
    env(band.frequency, at, [[0, 300], [0.9, 2600]], true); swell(e.gain, at, 1.1, 0.5 * (0.4 + 0.6 * h.near), 1.6);
    send(chain(noise('pink', at, at + 1.15), band, e, P(h.pan * 0.6)), { air: 0.3 });
  }
  /** Each frame while it is there. `p`: how fully (0 to 1); and where, what it has taken up, and how many pieces of buildings. */
  function galeFeed(place, p, written, fire, frost, spout, held, lifting, dt) {
    const v = gale, at = t(), c = 0.1, h = hear(place), near = Math.max(0, 1 - h.d / 80), taken = Math.min(1, held / 40);
    v.pan.pan.setTargetAtTime(h.pan * 0.7, at, 0.1);
    v.post.gain.setTargetAtTime((0.03 + 0.2 * p * p) * (0.5 + 0.5 * near) * (1 + 0.35 * fire), at, c);
    v.growlDepth.gain.setTargetAtTime(0.4 * p, at, c); v.floorG.gain.setTargetAtTime(0.5 * p * p * (0.4 + 0.6 * near), at, c);
    v.quake2.g.gain.setTargetAtTime(1.3 * p * (0.5 + 0.5 * near), at, c); v.deepfire.g.gain.setTargetAtTime(0.7 * p, at, c);
    pre.gain.setTargetAtTime(0.5 + 0.2 * p * near, at, 0.2);
    // (as it draws back up, all of it runs down)
    const run = lifting ? 0.55 + 0.45 * p : 1;
    for (const l of [v.gusts, v.wind, v.quake, v.grind, v.fireA]) l.s?.playbackRate.setTargetAtTime(l.rate * run * (1 + 0.15 * p), at, c);
    v.gusts.g.gain.setTargetAtTime(2.2 * p, at, c); v.wind.g.gain.setTargetAtTime(1.4 * p, at, c); v.quake.g.gain.setTargetAtTime(1.5 * p * (0.5 + 0.5 * near), at, c);
    v.grind.g.gain.setTargetAtTime(0.25 * p + 0.5 * taken, at, 0.3); v.stress.g.gain.setTargetAtTime(0.5 * taken, at, 0.3);
    v.fireA.g.gain.setTargetAtTime(1.0 * fire, at, 0.2); v.fireB.g.gain.setTargetAtTime(0.6 * fire, at, 0.2); v.rush.g.gain.setTargetAtTime(0.8 * spout * p, at, 0.2);
    v.roarG.gain.setTargetAtTime(1.4 * p, at, c); v.midG.gain.setTargetAtTime(1.7 * p, at, c); v.hissG.gain.setTargetAtTime(0.22 * p + 0.2 * frost + 0.12 * spout, at, c);
    v.turn.frequency.setTargetAtTime((2.5 + 1.2 * p) * run, at, c);
    v.howlG.gain.setTargetAtTime(0.5 * p * (1 + frost) * (0.3 + 0.7 * near), at, c);
    // its three rings, each a swish as it is written
    while (v.written < 3 && written > [0.1, 0.4, 0.7][v.written]) seal(1 + 2 * v.written++, at, 0.6 * (0.4 + 0.6 * near), true);
    // fire in it spits; frost in it is broken ice, falling without end
    if (fire > 0.2 && R() < dt * 45 * fire) { const s = ctx.createBufferSource(); s.buffer = grain; s.playbackRate.value = 0.4 + 0.9 * R(); chain(s, F('bandpass', 900 + 2500 * R(), 1.5), G((0.2 + 0.5 * R()) * fire * near), P(h.pan + R() - 0.5), mix); s.start(at); }
    if (frost > 0.2 && R() < dt * 22 * frost && !play('ice', { at, gain: 0.3 * frost * near, rate: 0.8 + 1.5 * R(), pan: h.pan + R() - 0.5, air: 0.3 })) { const s = ctx.createBufferSource(); s.buffer = grain; s.playbackRate.value = 2 + 2 * R(); chain(s, F('highpass', 5000), G(0.3 * frost * near), P(h.pan + R() - 0.5), mix); s.start(at); }
    beds.gain.setTargetAtTime(1 - 0.75 * p, at, 0.3);
  }
  function galeEnd(v, over) { const at = t(); v.bus.gain.cancelScheduledValues(at); v.bus.gain.setTargetAtTime(0, at, over / 3); v.howlG.gain.setTargetAtTime(0, at, over / 3); for (const s of v.stuff) s.stop(at + over * 2 + 0.05); beds.gain.setTargetAtTime(1, at, 1.5); pre.gain.setTargetAtTime(0.5, at, 0.5); v.floorG.gain.setTargetAtTime(0, at, over / 3); if (gale === v) gale = null; }
  /** The stroke of lightning that brings it down: seen, then heard, as thunder is; and the funnel slammed to the ground after it. */
  function galeStrike(place) {
    const at = t(), { d, pan, near } = hear(place), level = 0.35 + 0.65 * near, tb = at + Math.min(d / 343, 0.25), recorded = Boolean(buffers.boom);
    const clap = G(level), lift = F('lowshelf', 120);
    lift.gain.value = 9;
    send(chain(clap, lift, P(pan * 0.5)), { air: 0.35, hills: 0.7 });
    play('deep', { at: tb, gain: 1.0, rate: 0.5, to: clap, shape: [[0, 1], [2, 0.5], [6, 0.01]] });
    play('quake', { at: tb, gain: 1.2, rate: 0.6, low: 220, to: clap, shape: [[0, 1], [1.5, 0.6], [5, 0.01]] });
    { const floor = G(0); env(floor.gain, tb, [[0, 0.0001], [0.015, 1.2], [4, 0.0001]], true); for (const [f, side] of [[30, -0.7], [32.6, 0.7]]) { const o = O('sine', f); chain(o, P(side), floor); o.start(tb); o.stop(tb + 4.1); } chain(floor, shaper(2.4), clap); }
    // the crack: the air torn, three times in a tenth of a second, each lower than the last
    for (const [after, lasts, cut, amount] of [[0, 0.07, 2200, 1.2], [0.035, 0.1, 1200, 0.9], [0.09, 0.2, 500, 0.8]]) {
      const e = G(0);
      env(e.gain, tb + after, [[0, amount], [lasts, 0.0001]], true);
      chain(noise('white', tb + after, tb + after + lasts + 0.02), F('highpass', cut), e, clap);
    }
    crackle(tb, 0.18, 0.5 * level);
    // its body, and then its roll, going away
    play('boom', { at: tb, gain: 1.0, rate: 1.2, to: clap });
    play('slam', { at: tb, gain: 0.9, rate: 0.7, to: clap });
    play('dark', { at: tb + 0.02, gain: 0.7, rate: 0.8, to: clap, shape: [[0, 1], [1.5, 0.3], [4, 0.001]] });
    play('far', { at: tb + 0.25, gain: 0.7, rate: 0.8, to: clap, shape: [[0, 1], [3, 0.5], [8, 0.01]] });
    play('tail', { at: tb + 0.1, gain: 0.5, rate: 0.7, to: clap, shape: [[0, 1], [2, 0.6], [6, 0.1], [12, 0.002]] });
    play('deep', { at: tb + 0.6, gain: 0.5, rate: 0.6, low: 700, pan: -pan, to: clap });
    thud(tb, recorded ? 1.2 : 1.6, 1.6, clap);
    if (!recorded) { const low = F('lowpass', 3000, 0.6), e = G(0); env(low.frequency, tb, [[0, 3000], [2.5, 120]], true); env(e.gain, tb, [[0, 1.1], [3.5, 0.0001]], true); chain(noise('pink', tb, tb + 3.6), low, e, clap); }
    // and the funnel comes down: drawn breath, then the ground struck
    const land = at + 0.3;
    intake('deep', at, 0.3, { rate: 0.7, gain: 0.7 * level });
    const ground = G(level), groundLift = F('lowshelf', 120);
    groundLift.gain.value = 9; chain(ground, groundLift, mix);
    thud(land, 1.5, 1.4, ground);
    play('slam', { at: land, gain: 1.0, rate: 0.4, to: ground });
    play('dark', { at: land, gain: 0.8, rate: 0.5, to: ground, shape: [[0, 1], [1.5, 0.3], [4, 0.001]] });
  }

  // ---- the four plain spells
  /** A sound that lasts as long as something is held: its own way out, its own place from side to side, and all that must stop with it. */
  const voice = (sends = { air: 0.2 }) => {
    const bus = G(0), out = P(0), stuff = [];
    send(chain(bus, out), sends);
    return {
      bus, out, stuff,
      /** A recording going round and round, on its own level. */
      loop(name, o = {}) { const g = G(0), s = play(name, { ...o, at: t(), loop: true, to: g }); g.connect(bus); if (s) stuff.push(s); return { g, s, rate: o.rate ?? 1 }; },
      /** Noise through whatever is given, on its own level. */
      noise(kind, ...through) { const n = noise(kind, t()), g = G(0); stuff.push(n); chain(n, ...through, g, bus); return g; },
      /** Something that swings a value to and fro. */
      swing(f, depth, param) { const o = O('sine', f); chain(o, G(depth), param); o.start(t()); stuff.push(o); return o; },
      place(p) { const h = hear(p); out.pan.setTargetAtTime(h.pan * 0.8, t(), 0.1); return h; },
      end(over = 0.3) { const at = t(); bus.gain.cancelScheduledValues(at); bus.gain.setTargetAtTime(0, at, over / 3); for (const s of stuff) s.stop(at + over * 2 + 0.05); },
    };
  };
  const to = (param, value, k = 0.08) => param.setTargetAtTime(value, t(), k);
  /** One short piece of a recording, somewhere, if it is there. */
  const shot = (names, o) => play(names[Math.floor(R() * names.length)], o);
  let flame = null, drawn = null, jet = null, bloom = null, blaze = null, blazeLook = 0, blazeAmount = 0, crack = 0, boom = 0, sprout = 0, jetAge = 0, bloomAge = 0;

  // Fire gathered at the staff: crackle close by, and under it a roar that grows as it is held.
  function flameFeed(c) {
    if (!flame) {
      const v = voice({ air: 0.15 });
      v.stove = v.loop('stove', { rate: 1.15 }); v.tex = v.loop('firetex', { rate: 0.7, low: 600 });
      v.roar = v.noise('pink', F('bandpass', 320, 0.6)); v.low = v.noise('brown', F('lowpass', 130));
      flame = v;
    }
    to(flame.stove.g.gain, 0.6 + 0.9 * c); to(flame.tex.g.gain, 1.0 * c); to(flame.roar.gain, 0.12 + 0.5 * c); to(flame.low.gain, 0.2 + 0.8 * c);
    to(flame.bus.gain, 0.3 + 0.5 * c);
  }
  // Wind gathered: the air round about drawn in to the staff, faster the longer it is held.
  function drawnFeed(c) {
    if (!drawn) {
      const v = voice({ air: 0.2 });
      v.gusts = v.loop('gusts', { rate: 0.9 }); v.band = F('bandpass', 500, 0.9); v.air = v.noise('pink', v.band); v.low = v.noise('brown', F('lowpass', 150));
      v.turn = v.swing(1.2, 0.7, v.out.pan);
      drawn = v;
    }
    to(drawn.gusts.g.gain, 1.0 + 1.6 * c); drawn.gusts.s?.playbackRate.setTargetAtTime(0.9 + 0.6 * c, t(), 0.08);
    to(drawn.band.frequency, 500 + 1300 * c); to(drawn.air.gain, 0.15 + 0.5 * c); to(drawn.low.gain, 0.15 + 0.7 * c); to(drawn.turn.frequency, 1.2 + 4 * c);
    to(drawn.bus.gain, 0.5 + 0.6 * c);
  }
  // Frost poured: a hard hissing jet from the staff with a cold wind in it and weight under it; and where it lands, ice
  // forming and breaking, heard from there. Over water the ice is thick, and booms.
  function jetFeed(c, dt) {
    if (!jet) {
      const v = voice({ air: 0.2 }), w = voice({ air: 0.35 });
      v.hiss = v.noise('white', F('bandpass', 4200, 0.6)); v.body = v.noise('pink', F('bandpass', 900, 0.7)); v.low = v.noise('brown', F('lowpass', 170));
      v.whistle = v.loop('whistle', { rate: 1.4 }); v.gusts = v.loop('gusts', { rate: 1.15 }); v.burn = v.loop('iceburn', {});
      v.there = w;
      // (it starts with a rush)
      const e = G(0), at = t(); swell(e.gain, at, 0.45, 0.6, 0.5); send(chain(noise('white', at, at + 0.5), F('highpass', 1800), e), { air: 0.2 });
      jet = v; jetAge = 0; crack = 0.15; boom = 0.6;
    }
    jetAge += dt;
    const v = jet, on = Math.min(1, jetAge / 0.25);
    to(v.hiss.gain, 0.42); to(v.body.gain, 0.4); to(v.low.gain, 0.85); to(v.whistle.g.gain, 0.7); to(v.gusts.g.gain, 0.9); to(v.burn.g.gain, 0.8);
    to(v.bus.gain, 0.75 * on);
    if (!c.target) return;
    const h = v.there.place(c.target), level = 0.35 + 0.65 * h.near, grown = Math.min(1, c.spread / 5.5);
    to(v.there.bus.gain, 1);
    crack -= dt; boom -= dt;
    // ice breaking as it forms, far below its own pitch so that it cracks and does not tinkle; more of it as it spreads
    if (crack <= 0) { crack = (0.14 + 0.3 * R()) / (0.6 + 0.8 * grown); shot(['ice', 'ice3', 'ice4', 'icescrape'], { gain: (0.3 + 0.5 * R()) * level, rate: 0.4 + 0.45 * R(), low: 5000, pan: h.pan + R() * 0.6 - 0.3, to: v.there.bus }); }
    if (boom <= 0) {
      boom = c.water ? 0.7 + 0.8 * R() : 1.5 + 1.5 * R();
      shot(['ice2'], { gain: (c.water ? 0.9 : 0.5) * level, rate: 0.28 + 0.2 * R(), low: 2500, pan: h.pan, to: v.there.bus });
      thud(t(), (c.water ? 0.7 : 0.35) * level, 0.5, v.there.bus);
    }
  }
  // Another's frost (a duel): the same sound, kept apart from your own, and quieter the further off they stand.
  const other = { jet: null, jetAge: 0, crack: 0, boom: 0 };
  function jetFeedTheirs(c, dt) {
    const mine = [jet, jetAge, crack, boom];
    [jet, jetAge, crack, boom] = [other.jet, other.jetAge, other.crack, other.boom];
    jetFeed(c, dt);
    if (c.from) to(jet.bus.gain, 0.75 * Math.min(1, jetAge / 0.25) * (0.25 + 0.75 * hear(c.from).near));
    [other.jet, other.jetAge, other.crack, other.boom] = [jet, jetAge, crack, boom];
    [jet, jetAge, crack, boom] = mine;
  }
  // Growth poured: the ground stirring, deep; grass, leaves and tree tops in a breeze that was not there; wood creaking as
  // it grows; and, the longer it is poured, birds. Heard from where it lands.
  function bloomFeed(c, dt) {
    if (!bloom) {
      const v = voice({ air: 0.3 });
      v.quake = v.loop('quake', { rate: 0.5, low: 130 }); v.low = v.noise('brown', F('lowpass', 95));
      v.band = F('bandpass', 1200, 0.8); v.airy = v.noise('pink', v.band); v.swing(0.7, 450, v.band.frequency);
      v.grass = v.loop('grassy', { rate: 1.1 }); v.trees = v.loop('treetops', { high: 300 }); v.birds = v.loop('birds', { high: 1100 }); v.creaks = v.loop('creaks', { rate: 0.8 });
      bloom = v; bloomAge = 0; sprout = 0.2;
      // (it lands with a soft rush of air and leaves)
      const at = t(), h = hear(c.target), e = G(0); swell(e.gain, at, 0.7, 0.35 * (0.4 + 0.6 * h.near), 0.6); send(chain(noise('pink', at, at + 0.75), F('bandpass', 900, 0.8), e, P(h.pan)), { air: 0.3 });
      play('leaves', { gain: 0.5 * (0.4 + 0.6 * h.near), rate: 1.1, pan: h.pan, air: 0.3 });
    }
    bloomAge += dt;
    const v = bloom, h = v.place(c.target), level = 0.4 + 0.6 * h.near, grown = Math.min(1, c.spread / 5.8), k = 0.4;
    to(v.quake.g.gain, 0.7 * grown, k); to(v.low.gain, 0.3 + 0.4 * grown, k); to(v.airy.gain, 0.16, k);
    to(v.grass.g.gain, 1.3, k); to(v.trees.g.gain, 0.9 * grown, k); to(v.creaks.g.gain, 0.9, k);
    // (the birds are not there at once: they come)
    to(v.birds.g.gain, 1.4 * Math.min(1, Math.max(0, bloomAge - 1) / 3.5), 0.6);
    to(v.bus.gain, 0.7 * level, 0.3);
    sprout -= dt;
    if (sprout <= 0) { sprout = 0.25 + 0.4 * R(); shot(['leaves'], { gain: (0.2 + 0.25 * R()) * level, rate: 1.1 + 0.6 * R(), pan: h.pan + R() - 0.5, air: 0.3 }); }
  }
  // Fire burning near them: crackle and a low roar, as much as there is of it within a stone's throw; and it spits.
  function blazeFeed(fire, dt) {
    blazeLook -= dt;
    if (blazeLook <= 0) { blazeLook = 0.25; blazeAmount = Math.min(1, (fire.near(eye.x, eye.z, 26) / 110) ** 0.6 + 0.2 * Math.min(1, fire.burning / 700)); }
    if (!blaze && loaded && blazeAmount > 0.01) {
      const v = voice({ air: 0.25 });
      v.stove = v.loop('stove', { rate: 0.9 }); v.stove2 = v.loop('stove', { rate: 0.62, low: 1800 }); v.tex = v.loop('firetex', { rate: 0.6, low: 700 });
      v.roar = v.noise('pink', F('bandpass', 280, 0.6)); v.low = v.noise('brown', F('lowpass', 140));
      // (nothing here swings a level to and fro: a roar that beats is a rotor, and a swing left running when its level has
      // gone to nothing is still heard)
      to(v.bus.gain, 1, 0.3);
      blaze = v;
    }
    if (!blaze) return;
    const a = blazeAmount, k = 0.5;
    to(blaze.stove.g.gain, 1.1 * a, k); to(blaze.stove2.g.gain, 0.9 * a, k); to(blaze.tex.g.gain, 0.9 * a * a, k); to(blaze.roar.gain, 0.22 * a, k); to(blaze.low.gain, 0.6 * a, k);
    // (and when there is none left, none of it is left)
    to(blaze.bus.gain, a > 0.004 ? 1 : 0, 0.3);
    if (a > 0.05 && R() < dt * 14 * a) { const s = ctx.createBufferSource(); s.buffer = grain; s.playbackRate.value = 0.35 + 0.8 * R(); chain(s, F('bandpass', 800 + 2200 * R(), 1.5), G((0.15 + 0.45 * R()) * a), P(R() * 1.6 - 0.8), mix); s.start(t()); }
  }
  /** Something that happens at an instant. */
  let bite = null;
  const wards = { you: null, foe: null };
  let cleaveDraw = null;
  // ---- Gather: the ground groaning as it is pulled up, stone grinding in the air, the wind going up to the ball; slab
  // after slab tearing out of the meadow and striking it; then nothing at all; then it lands. All of it recordings
  // (the ones the hill and the Cleave have), none of it made here.
  let moon = null, moonTore = 0, moonStruck = 0, moonFell = 0;
  function moonShut(v, fade = 0.3) { const at = t(); v.bus.gain.cancelScheduledValues(at); v.bus.gain.setTargetAtTime(0, at, fade / 3); for (const s of v.stuff) s?.stop(at + fade * 2 + 0.1); moon = null; }
  // What of it sounds for long (its landing rolls on for a quarter of a minute) is kept count of, so that it can be
  // stopped: at once when the meadow is put back or time is wound back over it, and gently when another is begun.
  const moonVoices = [];
  const mp = (name, o) => { const v = play(name, o); if (v) { if (moonVoices.length > 240) moonVoices.splice(0, 120); moonVoices.push(v); } return v; };
  function moonHush(fade) {
    const at = t();
    for (const v of moonVoices) { try { v.level.gain.cancelScheduledValues(at); v.level.gain.setTargetAtTime(0, at, fade / 3); v.stop(at + fade + 0.05); } catch { /* it had ended */ } }
    moonVoices.length = 0;
  }
  function moonOpen() {
    moonHush(1.2);
    if (moon) moonShut(moon, 0.1);
    const at = t(), bus = G(1), stuff = [];
    chain(bus, pre); chain(bus, G(0.3), roomIn);
    const loop = (name, rate, low = 0) => { const g = G(0), s = play(name, { at, loop: true, rate, low, to: g }); g.connect(bus); if (s) stuff.push(s); return { g, s }; };
    moon = { bus, stuff, quake: loop('quake', 0.8, 300), grind: loop('grind', 0.5), wind: loop('wind', 0.55), stress: loop('stress', 0.42) };
    play('swoosh', { at, gain: 0.45, rate: 0.55 }); play('glint', { at, gain: 0.22, rate: 0.5, air: 0.3 });
  }
  function moonFeed(g) {
    const at = t(), ph = g.phase;
    if ((ph === 'rise' || ph === 'gather') && !moon) moonOpen();
    if (!moon) return;
    if (ph === 'idle' || ph === 'after' || ph === 'fade') { moonShut(moon, ph === 'after' ? 0.05 : 0.4); return; }
    // (louder and lower the bigger the ball; and when it is let go, all of it stops)
    const h = g.heat, still = ph === 'fall' ? 0 : 1 - g.quiet, c = ph === 'gather' ? 0.14 : 0.05;
    // (kept under the choir, which is what is to be heard: these are felt more than heard)
    moon.quake.g.gain.setTargetAtTime((0.16 + 0.62 * h) * still, at, c);
    moon.grind.g.gain.setTargetAtTime((0.03 + 0.34 * h) * still, at, c);
    moon.wind.g.gain.setTargetAtTime((0.12 + 0.4 * h) * still, at, c);
    moon.stress.g.gain.setTargetAtTime((0.06 + 0.3 * h + 0.5 * (g.tremble > 0.9 ? 1 : 0)) * still, at, c);
    if (moon.wind.s) moon.wind.s.playbackRate.setTargetAtTime(0.55 + 0.5 * h, at, 0.3);
  }
  function moonCue(what, o) {
    const at = t();
    if (what === 'gatherClear') { moonHush(0.18); return; }
    if (what === 'gatherTear') {
      // a slab comes out of the ground: rock cracking and lifting, lower the bigger it is (no more than ten a second are heard)
      if (at - moonTore < 0.1) return; moonTore = at;
      const { pan, near } = hear(o), big = Math.min(1, o.size / 6), name = ['rockup', 'rockbreak', 'crack'][Math.floor(Math.random() * 3)];
      mp(name, { at, gain: (0.22 + 0.5 * big) * (0.3 + 0.7 * near), rate: 1.15 - 0.5 * big + 0.12 * (Math.random() - 0.5), pan: pan * 0.8 });
    } else if (what === 'gatherDock') {
      // and strikes the ball, far up: a dull knock, late by the time it takes to come down
      if (at - moonStruck < 0.13) return; moonStruck = at;
      const big = Math.min(1, o.size / 6);
      mp(Math.random() < 0.5 ? 'rockhit' : 'thump', { at: at + 0.15, gain: 0.16 + 0.42 * big, rate: 0.78 - 0.3 * big + 0.1 * (Math.random() - 0.5), low: 1700 });
    } else if (what === 'gatherBeam') {
      // its beam strikes the ground: a crack of light, and the ground answering low
      const { pan, near } = hear(o), level = 0.5 + 0.5 * near;
      mp('zap', { at, gain: 0.5 * level, rate: 0.55, pan: pan * 0.5, air: 0.3 });
      mp('thunder', { at, gain: 0.55 * level, rate: 1.25, pan: pan * 0.4, air: 0.3, shape: [[0, 1], [1.2, 0.5], [2.6, 0.001]] })?.stop(at + 2.8);
      mp('slam', { at: at + 0.03, gain: 0.6 * level, rate: 0.6, air: 0.25 });
      mp('deep', { at: at + 0.05, gain: 0.5 * level, rate: 0.8 });
      mp('rockbreak', { at: at + 0.12, gain: 0.5 * level, rate: 0.7, pan: pan * 0.6 });
    } else if (what === 'gatherStrain') {
      // the ball strains against itself before it is crushed: stone under load, rising
      mp('stress', { at, gain: 0.7, rate: 0.7, shape: [[0, 0.05], [0.45, 0.8], [0.6, 1], [0.66, 0.001]] })?.stop(at + 0.72);
      mp('creaks', { at, gain: 0.45, rate: 0.6, shape: [[0, 0.1], [0.55, 1], [0.66, 0.001]] })?.stop(at + 0.72);
    } else if (what === 'gatherCrush') {
      // and is crushed: everything in it breaks at once, far up, and the blow of it comes down
      duck(at, 0.5, 0.5);
      mp('rockbreak', { at, gain: 1.0, rate: 0.52 - 0.05 * o.n, air: 0.2 });
      mp('crack', { at, gain: 0.95, rate: 0.6, air: 0.25 });
      mp('crack', { at: at + 0.06, gain: 0.7, rate: 0.9, air: 0.25 });
      mp('thunder', { at, gain: 0.6, rate: 1.5, air: 0.3, shape: [[0, 1], [0.5, 0.5], [1.1, 0.001]] })?.stop(at + 1.2);
      mp('boom', { at: at + 0.03, gain: 0.55, rate: 0.8, air: 0.3 });
      mp('slam', { at: at + 0.02, gain: 0.9, rate: 0.5, air: 0.25 });
      mp('deep', { at: at + 0.04, gain: 0.85, rate: 0.7 });
      mp('rubble', { at: at + 0.1, gain: 0.5, rate: 0.75, low: 2600, shape: [[0, 1], [0.8, 0.4], [1.6, 0.001]] })?.stop(at + 1.8);
      mp('shock', { at: at + 0.05, gain: 0.4, rate: 0.6, air: 0.3 });
    } else if (what === 'gatherWhoosh') {
      // The shock is heard coming and going by: a rush of air that swells to the instant it is there (`lead` s from
      // now) and tears away after it. It is inside the head, with what tells you a blow has landed: the roar of the
      // landing does not press it down.
      const tp = at + o.lead, v = 0.75 + 0.5 * o.near;
      mp('swoosh', { at: tp - 0.5, gain: 1.5 * v, rate: 0.55, to: head, shape: [[0, 0.05], [0.42, 0.7], [0.5, 1], [1.2, 0.5], [2.6, 0.001]] })?.stop(tp + 2.3);
      mp('swoosh', { at: tp - 0.22, gain: 1.1 * v, rate: 0.9, to: head });
      mp('rush', { at: Math.max(at, tp - 0.4), gain: 1.3 * v, rate: 1.0, to: head, shape: [[0, 0.05], [0.36, 0.8], [0.44, 1], [1.0, 0.45], [2.4, 0.001]] })?.stop(tp + 2.2);
      mp('gusts', { at: Math.max(at, tp - 0.3), gain: 1.0 * v, rate: 1.15, to: head, shape: [[0, 0.1], [0.3, 1], [1.2, 0.5], [3.2, 0.001]] })?.stop(tp + 3.1);
      mp('wind', { at: tp, gain: 0.8 * v, rate: 0.8, shape: [[0, 0.6], [0.2, 1], [2, 0.4], [4.5, 0.001]] })?.stop(tp + 4.7);
    } else if (what === 'gatherWave') {
      // the wall of air from where it landed reaches whoever cast it
      // (the blow of it on the body as it arrives; its rush is `gatherWhoosh`)
      mp('thump', { at, gain: 0.9 + 0.5 * o.near, rate: 0.55, to: head });
      mp('shock', { at, gain: 0.6 + 0.4 * o.near, rate: 0.7, to: head });
      mp('dust', { at: at + 0.1, gain: 0.7, rate: 0.9 });
      mp('leaves', { at: at + 0.15, gain: 0.4, rate: 0.9, shape: [[0, 1], [1.5, 0.5], [3, 0.001]] })?.stop(at + 3.2);
    } else if (what === 'gatherHush') {
      // let go: everything stops, and the stillness is all but silence
      duck(at, 0.05, 1.7);
      mp('glint', { at, gain: 0.18, rate: 0.4, rev: true, low: 2400, shape: [[0, 1], [0.5, 0.001]] })?.stop(at + 0.6);
    } else if (what === 'gatherFall') {
      // it comes down: the air it pushes, louder until it lands
      mp('rush', { at, gain: 0.7, rate: 0.5, shape: [[0, 0.03], [1.1, 0.5], [1.8, 1], [2.2, 0.001]] })?.stop(at + 2.4);
      // (and the fire it falls in: a roar that comes up under the choir)
      mp('fireball', { at: at + 0.1, gain: 0.6, rate: 0.6, shape: [[0, 0.05], [0.8, 0.6], [1.7, 1], [2.1, 0.001]] })?.stop(at + 2.3);
      mp('firewind', { at: at + 0.1, gain: 0.5, rate: 0.75, shape: [[0, 0.05], [1.0, 0.7], [1.8, 1], [2.1, 0.001]] })?.stop(at + 2.3);
    } else if (what === 'gatherImpact') {
      const { pan, near } = hear(o), level = 0.55 + 0.45 * near;
      mp('boom', { at, gain: 1.0 * level, rate: 0.6, pan: pan * 0.4, air: 0.35, hills: 0.5 });
      mp('boom', { at: at + 0.35, gain: 0.7 * level, rate: 0.42, pan: -pan * 0.3, air: 0.4, hills: 0.7 });
      mp('thunder', { at: at + 0.1, gain: 0.7 * level, rate: 0.7, air: 0.4, hills: 0.6 });
      // (and the fire of it: a ball of it going up, and the place burning after)
      mp('fireball', { at: at + 0.35, gain: 0.9 * level, rate: 0.45, air: 0.3 });
      mp('firewind', { at: at + 0.4, gain: 0.7 * level, rate: 0.6, shape: [[0, 1], [3, 0.7], [7, 0.3], [11, 0.001]] })?.stop(at + 11.5);
      mp('thunder', { at: at + 1.1, gain: 0.5 * level, rate: 0.5, air: 0.5, hills: 0.8 });
      mp('rockbreak', { at, gain: 0.9 * level, rate: 0.45, pan: pan * 0.5 });
      mp('slam', { at, gain: 0.95 * level, rate: 0.4, air: 0.3 });
      mp('deep', { at, gain: 1.0 * level, rate: 0.6 });
      mp('dark', { at: at + 0.4, gain: 0.7 * level, rate: 0.6 });
      mp('quake', { at, gain: 1.3 * level, rate: 0.8, low: 280, shape: [[0, 1], [2, 0.8], [5, 0.4], [9, 0.06], [11.5, 0.001]] })?.stop(at + 12);
      mp('rubble', { at: at + 0.25, gain: 0.9 * level, rate: 0.85, pan: pan * 0.7, air: 0.25 });
      mp('rubble', { at: at + 1.8, gain: 0.5 * level, rate: 0.7, pan: -pan * 0.4, air: 0.3 });
      mp('dust', { at: at + 1.2, gain: 0.7 * level, pan: pan * 0.5, air: 0.2 });
      mp('far', { at: at + 0.9, gain: 0.45 * level, rate: 0.8, low: 1500, pan: -pan * 0.5, shape: [[0, 1], [3, 0.5], [7, 0.02]] })?.stop(at + 8.5);
      mp('tail', { at: at + 0.06, gain: 0.5 * level, rate: 0.7, air: 0.3, shape: [[0, 1], [2, 0.8], [5, 0.4], [9, 0.1], [15, 0.003]] })?.stop(at + 16);
    } else if (what === 'gatherLand') {
      // a piece of it lands
      if (at - moonFell < 0.09) return; moonFell = at;
      const { pan, near } = hear(o), big = Math.min(1, o.size / 6);
      mp('rockhit', { at, gain: (0.25 + 0.5 * big) * (0.25 + 0.75 * near), rate: 0.95 - 0.4 * big, pan: pan * 0.8 });
    }
  }

  // ---- Zenith (zenith.js): a fire burning over the staff, louder and lower the bigger it is; the leap; the throw;
  // the landing. Recordings the other spells have, until it has its own. ----
  let sun = null;
  function sunShut(fade = 0.3) { if (!sun) return; const at = t(), v = sun; v.bus.gain.cancelScheduledValues(at); v.bus.gain.setTargetAtTime(0, at, fade / 3); for (const s of v.stuff) s?.stop(at + fade * 2 + 0.1); sun = null; }
  function sunFeed(z) {
    const at = t(), ph = z.phase, on = ph === 'form' || ph === 'rise' || ph === 'aloft' || ph === 'flight';
    if (on && !sun) {
      const bus = G(1), stuff = [];
      chain(bus, pre); chain(bus, G(0.25), roomIn);
      const loop = (name, rate) => { const g = G(0), s = play(name, { at, loop: true, rate, to: g }); g.connect(bus); if (s) stuff.push(s); return { g, s }; };
      sun = { bus, stuff, fire: loop('firetex', 0.8), wind: loop('firewind', 0.7), stove: loop('stove', 0.9), low: loop('quake', 0.7) };
    }
    if (!sun) return;
    if (!on) { sunShut(0.12); return; }
    const k = Math.min(1, z.might / 9), c = 0.12;
    sun.fire.g.gain.setTargetAtTime(0.25 + 0.75 * k, at, c);
    sun.wind.g.gain.setTargetAtTime(0.1 + 0.8 * k, at, c);
    sun.stove.g.gain.setTargetAtTime(0.5 * (1 - k), at, c);
    sun.low.g.gain.setTargetAtTime(0.45 * k, at, c);
    if (sun.fire.s) sun.fire.s.playbackRate.setTargetAtTime(0.9 - 0.3 * k, at, 0.3);
  }
  // Everything of it that sounds for long (its landing rolls on for a quarter of a minute) is kept count of, so that it
  // can be stopped: at once when the meadow is put back or time is wound back over it, and gently when another is begun.
  const sunVoices = [];
  const sp = (name, o) => { const v = play(name, o); if (v) { if (sunVoices.length > 160) sunVoices.splice(0, 80); sunVoices.push(v); } return v; };
  function sunHush(fade) {
    const at = t();
    for (const v of sunVoices) { try { v.level.gain.cancelScheduledValues(at); v.level.gain.setTargetAtTime(0, at, fade / 3); v.stop(at + fade + 0.05); } catch { /* it had ended */ } }
    sunVoices.length = 0;
  }
  function sunCue(what, o) {
    const at = t();
    if (what === 'sunClear') { sunHush(0.18); sunShut(0.12); return; }
    if (what === 'sunForm') sunHush(1.2);
    if (what === 'sunForm') {
      sp('fireball', { at, gain: 0.35, rate: 1.5, shape: [[0, 1], [0.5, 0.3], [1.2, 0.001]] })?.stop(at + 1.3);
      sp('glint', { at, gain: 0.2, rate: 0.7, air: 0.3 });
    } else if (what === 'sunOut') {
      sp('swoosh', { at, gain: 0.3, rate: 1.4 });
    } else if (what === 'sunRise') {
      // they leave the ground: a rush upward, and the thump of the leap
      sp('swoosh', { at, gain: 1.0, rate: 0.8, to: head });
      sp('thump', { at, gain: 0.9, rate: 0.6, to: head });
      sp('rush', { at, gain: 0.7, rate: 0.9, shape: [[0, 0.2], [0.3, 1], [0.9, 0.3], [1.4, 0.001]] })?.stop(at + 1.5);
      sp('dust', { at: at + 0.05, gain: 0.5 });
    } else if (what === 'sunSwell') {
      // it swells over them: fire taking, low and long
      sp('fireball', { at, gain: 0.95, rate: 0.5, air: 0.3, shape: [[0, 0.2], [1.2, 1], [2.6, 0.5], [4, 0.001]] })?.stop(at + 4.2);
      sp('deep', { at: at + 0.2, gain: 0.5, rate: 0.6 });
    } else if (what === 'sunThrow') {
      // thrown: the roar of it leaving, rising all the way down
      const T = o.T ?? 1;
      sp('swoosh', { at, gain: 1.3, rate: 0.6, to: head });
      sp('rush', { at, gain: 1.0, rate: 0.6, shape: [[0, 0.3], [T * 0.7, 0.8], [T, 1], [T + 0.15, 0.001]] })?.stop(at + T + 0.3);
      sp('firewind', { at, gain: 0.9, rate: 0.9, shape: [[0, 0.3], [T, 1], [T + 0.1, 0.001]] })?.stop(at + T + 0.3);
    } else if (what === 'sunImpact') {
      // It lands: the blow Gather's ball lands with (the same recordings, as loud), and the fire of a sun over it.
      // Nothing is hushed for it: it is the loudest thing there is. A small one, thrown from the ground, is less.
      const { pan, near } = hear(o), big = Math.min(1, (o.R ?? 9) / 9), level = (0.55 + 0.45 * near) * (0.4 + 0.6 * big);
      sp('boom', { at, gain: 1.0 * level, rate: 0.6, pan: pan * 0.4, air: 0.35, hills: 0.5 });
      sp('boom', { at: at + 0.35, gain: 0.7 * level, rate: 0.42, pan: -pan * 0.3, air: 0.4, hills: 0.7 });
      sp('thunder', { at: at + 0.1, gain: 0.7 * level, rate: 0.7, air: 0.4, hills: 0.6 });
      sp('thunder', { at: at + 1.1, gain: 0.5 * level, rate: 0.5, air: 0.5, hills: 0.8 });
      sp('rockbreak', { at, gain: 0.9 * level, rate: 0.45, pan: pan * 0.5 });
      sp('slam', { at, gain: 0.95 * level, rate: 0.4, air: 0.3 });
      sp('deep', { at, gain: 1.0 * level, rate: 0.6 });
      sp('dark', { at: at + 0.4, gain: 0.7 * level, rate: 0.6 });
      sp('quake', { at, gain: 1.3 * level, rate: 0.8, low: 280, shape: [[0, 1], [2, 0.8], [5, 0.4], [9, 0.06], [11.5, 0.001]] })?.stop(at + 12);
      sp('rubble', { at: at + 0.25, gain: 0.9 * level, rate: 0.85, pan: pan * 0.7, air: 0.25 });
      sp('rubble', { at: at + 1.8, gain: 0.5 * level, rate: 0.7, pan: -pan * 0.4, air: 0.3 });
      sp('dust', { at: at + 1.2, gain: 0.7 * level, pan: pan * 0.5, air: 0.2 });
      sp('far', { at: at + 0.9, gain: 0.45 * level, rate: 0.8, low: 1500, pan: -pan * 0.5, shape: [[0, 1], [3, 0.5], [7, 0.02]] })?.stop(at + 8.5);
      sp('tail', { at: at + 0.06, gain: 0.5 * level, rate: 0.7, air: 0.3, shape: [[0, 1], [2, 0.8], [5, 0.4], [9, 0.1], [15, 0.003]] })?.stop(at + 16);
      // (and the fire of it: a ball of it going up, and the place burning after)
      sp('fireball', { at: at + 0.05, gain: 1.0 * level, rate: 0.5, air: 0.3 });
      sp('fireball', { at: at + 0.4, gain: 0.8 * level, rate: 0.42, air: 0.3 });
      sp('firewind', { at: at + 0.4, gain: 0.75 * level, rate: 0.6, shape: [[0, 1], [3, 0.7], [7, 0.3], [11, 0.001]] })?.stop(at + 11.5);
    } else if (what === 'sunSteam') {
      // water gone to steam all at once: a great hiss, long, over the roar of it going up
      const { pan, near } = hear(o), v = (0.55 + 0.45 * near) * (0.4 + 0.6 * (o.amount ?? 1));
      sp('iceburn', { at, gain: 1.5 * v, rate: 0.75, loop: true, pan: pan * 0.5, air: 0.3, shape: [[0, 0.3], [0.25, 1], [2.5, 0.7], [5, 0.3], [7, 0.001]] })?.stop(at + 7.2);
      sp('iceburn', { at: at + 0.05, gain: 1.0 * v, rate: 1.2, loop: true, pan: -pan * 0.3, shape: [[0, 0.5], [0.2, 1], [3, 0.4], [5.5, 0.001]] })?.stop(at + 5.7);
      sp('rush', { at, gain: 1.1 * v, rate: 1.7, high: 900, pan: pan * 0.5, air: 0.3, shape: [[0, 0.2], [0.3, 1], [2.5, 0.6], [6, 0.001]] })?.stop(at + 6.2);
      sp('whistle', { at: at + 0.1, gain: 0.6 * v, rate: 1.5, shape: [[0, 0.2], [0.5, 1], [3, 0.4], [5, 0.001]] })?.stop(at + 5.2);
    } else if (what === 'sunShock') {
      // the frames let go, and its shock sets out: a crack over the place
      sp('crack', { at, gain: 0.9 * o.near, rate: 0.7, air: 0.3 });
      sp('thunder', { at, gain: 0.7 * o.near, rate: 1.3, air: 0.35, shape: [[0, 1], [0.6, 0.5], [1.4, 0.001]] })?.stop(at + 1.5);
    } else if (what === 'sunCrack') {
      // its first front is on them: one hard blow, in the head
      sp('snap', { at, gain: 1.0, rate: 0.8, to: head });
      sp('thump', { at, gain: 1.0 + 0.4 * o.near, rate: 0.5, to: head });
      sp('shock', { at, gain: 0.5 + 0.4 * o.near, rate: 0.75, to: head });
    } else if (what === 'sunWhoosh') {
      // the wind is heard coming, and swells to the instant it is there
      const tp = at + o.lead, v = 0.7 + 0.5 * o.near;
      sp('swoosh', { at: Math.max(at, tp - 0.5), gain: 1.4 * v, rate: 0.5, to: head, shape: [[0, 0.05], [0.42, 0.7], [0.5, 1], [1.3, 0.5], [2.8, 0.001]] })?.stop(tp + 2.6);
      sp('rush', { at: Math.max(at, tp - 0.4), gain: 1.2 * v, rate: 0.9, to: head, shape: [[0, 0.05], [0.4, 1], [1.2, 0.5], [2.6, 0.001]] })?.stop(tp + 2.4);
    } else if (what === 'sunGale') {
      // and then it blows over them, howling, and dies away
      const L = o.lasts ?? 2.8, v = 0.75 + 0.5 * o.near;
      sp('gusts', { at, gain: 1.5 * v, rate: 1.3, to: head, shape: [[0, 0.5], [0.25, 1], [L * 0.5, 0.7], [L, 0.25], [L + 1.4, 0.001]] })?.stop(at + L + 1.5);
      sp('whistle', { at, gain: 1.0 * v, rate: 1.25, to: head, shape: [[0, 0.3], [0.4, 1], [L * 0.6, 0.6], [L + 1, 0.001]] })?.stop(at + L + 1.1);
      sp('wind', { at, gain: 1.1 * v, rate: 1.15, shape: [[0, 0.6], [0.3, 1], [L, 0.4], [L + 2.5, 0.001]] })?.stop(at + L + 2.6);
      sp('dust', { at: at + 0.1, gain: 0.8 * v, rate: 0.9 });
      sp('leaves', { at: at + 0.15, gain: 0.5 * v, rate: 0.9, shape: [[0, 1], [1.5, 0.5], [3, 0.001]] })?.stop(at + 3.2);
    }
  }

  // ---- The World
  // Its sound has to stand outside the hushed world: a stopped clock under everything, a gold-and-violet pressure
  // round the head, and a hard metal crack for every fist. All of it is made here, so it still lands when the optional
  // recordings are missing. The drone is stopped by the leave cue, including a reset.
  let worldStop = null;
  function worldTone(at, from, to, lasts, level, pan = 0, type = 'sine') {
    const o = O(type, from), e = G(0);
    env(o.frequency, at, [[0, from], [lasts, Math.max(20, to)]], true);
    env(e.gain, at, [[0, 0.0001], [0.006, level], [lasts, 0.0001]], true);
    chain(o, e, P(pan), head);
    o.start(at); o.stop(at + lasts + 0.04);
    return o;
  }
  function worldBreath(at, from, to, lasts, level, grows) {
    const band = F('bandpass', from, 1.35), e = G(0);
    env(band.frequency, at, [[0, from], [lasts, to]], true);
    env(e.gain, at, grows
      ? [[0, 0.0001], [lasts * 0.94, level], [lasts, 0.0001]]
      : [[0, 0.0001], [0.025, level], [lasts, 0.0001]], true);
    send(chain(noise('white', at, at + lasts + 0.06), band, e, P(0)), { air: 0.24, hills: 0.08, to: head });
  }
  function worldStopEnd(at, restore) {
    const loop = worldStop;
    worldStop = null;
    if (loop) {
      env(loop.bus.gain, at, [[0, loop.level], [0.42, 0.0001]], true);
      for (const src of loop.sources) { try { src.stop(at + 0.46); } catch (e) { /* already ending */ } }
    }
    if (!restore) return;
    hushTarget = 1;
    hush.gain.cancelScheduledValues(at);
    hush.gain.setTargetAtTime(1, at + 0.18, 0.11);
    ensureHush(1.2);
    ears.frequency.cancelScheduledValues(at);
    ears.frequency.setTargetAtTime(20000, at + 0.16, 0.13);
    worldBreath(at, 180, 5200, 0.52, 0.62, true);
    worldTone(at + 0.08, 784, 1176, 0.7, 0.22, 0.12, 'triangle');
    worldTone(at + 0.11, 1176, 1760, 0.54, 0.12, -0.1, 'sine');
    thud(at + 0.22, 0.75, 0.65, head);
  }
  function worldStopBegin(at) {
    worldStopEnd(at, false);
    const bus = G(0.0001), low = F('lowpass', 175, 0.9), rough = shaper(1.8), out = G(0.42);
    send(chain(bus, low, rough, out, P(0)), { air: 0.28, hills: 0.14, to: head });

    const sub = O('sine', 43.65), sub2 = O('sawtooth', 65.41);
    chain(sub, G(0.42), P(-0.6), bus);
    chain(sub2, F('lowpass', 105, 0.8), G(0.13), P(0.62), bus);

    const air = noise('pink', at), airBand = F('bandpass', 760, 1.6), airG = G(0.12);
    chain(air, airBand, airG, P(0), bus);

    const tick = noise('white', at), tickBand = F('bandpass', 2450, 7), tickG = G(0.009);
    const tickPulse = O('square', 1.08);
    chain(tickPulse, G(0.008), tickG.gain);
    chain(tick, tickBand, tickG, P(0.18), bus);

    const breathe = O('sine', 0.17), breatheDepth = G(0.055);
    chain(breathe, breatheDepth, out.gain);

    for (const o of [sub, sub2, tickPulse, breathe]) o.start(at);
    env(bus.gain, at, [[0, 0.0001], [0.42, 0.68]], false);
    env(airBand.frequency, at, [[0, 760], [4.5, 510]], true);
    worldStop = { bus, level: 0.68, sources: [sub, sub2, air, tick, tickPulse, breathe] };
  }
  function standSwipe(at, side) {
    const band=F('bandpass',510,.9), gain=G(0);
    env(band.frequency,at,[[0,510],[.044,3200],[.075,680]],true);
    env(gain.gain,at,[[0,.0001],[.038,.36],[.075,.0001]],true);
    chain(noise('white',at,at+.08),band,gain,P(side*.48),head);
  }

  function worldPunch(at, o) {
    const index=o.index ?? 0, last=Boolean(o.final);
    const side=index%2 ? -1 : 1;
    const pan=Number.isFinite(o.x) && Number.isFinite(o.z) ? hear(o).pan*.46 : 0;
    // Dry crack, compressed body and a short low resonance. No pitched bleeps.
    function crack(delay,hz,length,level,q) {
      const start=at+delay, gain=G(0);
      env(gain.gain,start,[[0,.0001],[.0015,level],[length*.27,level*.42],[length,.0001]],true);
      chain(noise('white',start,start+length+.01),F('bandpass',hz,q),gain,P(pan+side*.19),head);
    }
    crack(0,last ? 2380 : 3200,.022,last ? .93 : .56,.84);
    crack(.004,last ? 255 : 420,last ? .24 : .074,last ? 2.4 : 1.8,1.1);
    const low=O('sine',205), amp=G(0), end=last ? .39 : .093;
    env(low.frequency,at,[[0,205],[.02,last ? 66 : 93],[end,last ? 32 : 56]],true);
    env(amp.gain,at,[[0,.0001],[.004,last ? .95 : .59],[end*.33,.23],[end,.0001]],true);
    chain(low,amp,P(pan),head);
    low.start(at); low.stop(at+end+.01);
    if (last) {
      crack(.061,138,.37,1.9,.85);
      crack(.087,760,.21,.48,1.5);
    } else {
      standSwipe(at+.033,-side);
    }
  }
  function worldCue(o) {
    const at = t();
    if (o.what === 'manifest') {
      worldStopBegin(at);
      // Converging channels click shut as the stand turns into guard.
      for (const side of [-1,1]) {
        worldTone(at+.08, 84, 390+side*8, .22, .17, side*.76, 'triangle');
        worldBreath(at+.25, 3700, 320, .115, .22, false);
      }
      play('clang', { at: at+.31, gain:.32, rate:1.43, to:head });
      hushTarget = 0.28;
      hush.gain.cancelScheduledValues(at);
      hush.gain.setTargetAtTime(0.28, at + 0.03, 0.055);
      ensureHush(1.4);
      duck(at, 0.17, 0.2);
      ears.frequency.cancelScheduledValues(at);
      ears.frequency.setTargetAtTime(520, at + 0.015, 0.055);
      worldBreath(at, 3400, 105, 0.34, 0.72, false);
      thud(at + 0.02, 1.65, 1.35, head);
      thud(at + 0.07, 1.12, 0.48, head);
      worldTone(at + 0.03, 196, 24, 0.9, 0.78, 0, 'sine');
      worldTone(at + 0.06, 1046, 523, 0.72, 0.34, -0.42, 'triangle');
      worldTone(at + 0.075, 1568, 784, 0.58, 0.22, 0.42, 'triangle');
      play('boom', { at: at + 0.015, gain: 0.82, rate: 0.5, to: head });
      play('clang', { at: at + 0.08, gain: 0.58, rate: 0.72, to: head });
    } else if (o.what === 'attack') {
      standSwipe(at,1);
    } else if (o.what === 'hit') {
      worldPunch(at, o);
    } else if (o.what === 'leave') {
      worldStopEnd(at, true);
      worldBreath(at, 125, 4600, .235, .34, false);
      worldTone(at+.19, 92, 39, .32, .42, 0, 'sine');
      play('glint', { at, gain: 0.22, rate: 0.68, rev: true, to: head });
    }
  }
  // ---- Blue: a pressure vessel rather than a bright projectile
  // The charge is one continuous graph whose pitch and intake level rise with
  // the hand charge. Release and impact are separate transient layers.
  let blueDrone = null, blueGrip = null;
  function blueStopLoop(loop, at, fade = 0.24) {
    if (!loop) return;
    try {
      env(loop.bus.gain, at, [[0, loop.level], [fade, 0.0001]], true);
      for (const src of loop.sources) {
        try { src.stop(at + fade + 0.05); } catch (e) { /* already stopped */ }
      }
    } catch (e) { /* the transient still lands */ }
  }
  function blueStop(at, fade = 0.24, grip = true) {
    blueStopLoop(blueDrone, at, fade);
    blueDrone = null;
    if (grip) {
      blueStopLoop(blueGrip, at, Math.max(0.18, fade));
      blueGrip = null;
    }
  }
  function blueChargeStart(at) {
    blueStop(at, 0.12, true);
    const bus = G(0.0001), sub = O('sine', 45), subG = G(0.2);
    const pull = O('sawtooth', 93), pullF = F('lowpass', 210, 2.4), pullG = G(0.025);
    const air = noise('pink', at), airF = F('bandpass', 420, 1.7), airG = G(0.025);
    const fine = O('sine', 186), fineG = G(0.004);
    chain(sub, subG, P(-0.18), bus);
    chain(pull, pullF, pullG, P(0.24), bus);
    chain(air, airF, airG, P(0), bus);
    chain(fine, fineG, P(0.42), bus);
    send(bus, { air: 0.24, hills: 0.08, to: head });
    env(bus.gain, at, [[0, 0.0001], [0.18, 0.36]], false);
    for (const src of [sub, pull, fine]) src.start(at);
    blueDrone = {
      bus, sub, subG, pull, pullF, pullG, air, airF, airG, fine, fineG,
      level: 0.36,
      sources: [sub, pull, air, fine],
    };
  }
  function blueCharge(at, chargeValue) {
    if (!blueDrone) return;
    const c = Math.max(0, Math.min(1, Number(chargeValue) || 0));
    const d = blueDrone;
    d.sub.frequency.setTargetAtTime(45 + 27 * c, at, 0.08);
    d.pull.frequency.setTargetAtTime(93 + 47 * c, at, 0.08);
    d.pullF.frequency.setTargetAtTime(210 + 520 * c * c, at + 0.01, 0.09);
    d.airF.frequency.setTargetAtTime(420 + 520 * c, at + 0.01, 0.1);
    d.fine.frequency.setTargetAtTime(186 + 154 * c, at, 0.08);
    d.subG.gain.setTargetAtTime(0.2 + 0.13 * c, at + 0.01, 0.09);
    d.pullG.gain.setTargetAtTime(0.025 + 0.075 * c, at + 0.01, 0.09);
    d.airG.gain.setTargetAtTime(0.025 + 0.08 * c, at + 0.01, 0.09);
    d.fineG.gain.setTargetAtTime(0.004 + 0.014 * c, at + 0.01, 0.09);
    d.bus.gain.setTargetAtTime(0.36 + 0.22 * c, at + 0.01, 0.09);
    d.level = 0.36 + 0.22 * c;
  }
  function blueStartGrip(at, o) {
    blueStopLoop(blueGrip, at, 0.12);
    blueGrip = null;
    const bus = G(0.0001), low = O('sine', 48), lowG = G(0.22);
    const grind = noise('pink', at), grindF = F('lowpass', 640, 1.2), grindG = G(0.11);
    const pressure = O('triangle', 123), pressureG = G(0.025);
    chain(low, lowG, P(-0.22), bus);
    chain(grind, grindF, grindG, P(0.18), bus);
    chain(pressure, pressureG, P(0.46), bus);
    send(bus, { air: 0.27, hills: 0.14, to: head });
    env(bus.gain, at, [[0, 0.0001], [0.045, 0.42], [0.42, 0.31], [1.35, 0.0001]], true);
    for (const src of [low, pressure]) src.start(at);
    for (const src of [low, grind, pressure]) src.stop(at + 1.48);
    blueGrip = {
      bus, low, lowG, grind, grindF, grindG, pressure, pressureG,
      level: 0.42,
      sources: [low, grind, pressure],
    };
    duck(at, 0.25, 0.24);
  }
  function blueReleaseSound(at, o) {
    const c = Math.max(0, Math.min(1, Number(o?.charge) || 0));
    blueStop(at, 0.13, false);
    play('boom', { at, gain: 0.72 + 0.3 * c, rate: 0.64, to: head });
    play('wardzap', { at: at + 0.015, gain: 0.34 + 0.2 * c, rate: 0.82, to: head });
    thud(at, 0.72 + 0.35 * c, 0.28, head);
    worldTone(at, 152 + 24 * c, 42, 0.42, 0.68 + 0.15 * c, 0, 'triangle');
    worldBreath(at, 780 + 320 * c, 185, 0.32, 0.3 + 0.14 * c, false);
  }
  function blueFlightSound(at, o) {
    const c = Math.max(0, Math.min(1, Number(o?.charge) || 0));
    const air = noise('pink', at, at + 0.56), band = F('bandpass', 680 + 340 * c, 1.4), e = G(0);
    env(band.frequency, at, [[0, 620 + 280 * c], [0.5, 1180 + 420 * c]], true);
    env(e.gain, at, [[0, 0.0001], [0.05, 0.11 + 0.06 * c], [0.42, 0.0001]], true);
    send(chain(air, band, e, P(0)), { air: 0.24, hills: 0.1, to: head });
  }
  function blueImpactSound(at, o) {
    const c = Math.max(0, Math.min(1, Number(o?.charge) || 0));
    blueStop(at, 0.16, false);
    blueStartGrip(at, o);
    worldBreath(at, 180, 2450, 0.46, 0.32, true);
    worldTone(at, 62, 186, 0.46, 0.23, -0.25, 'sine');
    play('boom', { at, gain: 0.38 + 0.14 * c, rate: 0.55, to: head });
    play('slam', { at: at + 0.012, gain: 0.68 + 0.2 * c, rate: 0.5, to: head });
    play('rockbreak', { at: at + 0.035, gain: 0.24 + 0.12 * c, rate: 0.68, to: head });
    thud(at, 1.18 + 0.28 * c, 0.86, head);
    worldTone(at, 148, 31, 1.12, 0.92, 0, 'sine');
    worldTone(at + 0.018, 960, 280, 0.62, 0.22, 0.36, 'square');
    worldBreath(at, 980, 96, 0.72, 0.5, false);
  }
  function blueEndSound(at, cancelled) {
    blueStop(at, cancelled ? 0.2 : 0.48, true);
    if (cancelled) {
      play('glint', { at, gain: 0.12, rate: 0.7, rev: true, low: 1800 });
      return;
    }
    const air = noise('pink', at, at + 0.82), band = F('highpass', 260, 0.8), e = G(0);
    env(band.frequency, at, [[0, 260], [0.66, 1800]], true);
    env(e.gain, at, [[0, 0.0001], [0.05, 0.12], [0.72, 0.0001]], true);
    send(chain(air, band, e, P(0)), { air: 0.2, hills: 0.24, to: head });
    worldTone(at, 116, 52, 0.82, 0.18, 0, 'sine');
  }
  // ---- Red: pressure held at the fingertip, then driven outward
  // The loop compresses rather than drawing in: a hard low body, a gritty
  // pressure band, and two close upper tones that beat against each other.
  let redDrone = null;
  function redStop(at, fade = 0.2) {
    blueStopLoop(redDrone, at, fade);
    redDrone = null;
  }
  function redChargeStart(at) {
    redStop(at, 0.1);
    const bus = G(0.0001), sub = O('sine', 54), subG = G(0.22);
    const press = O('sawtooth', 86), pressF = F('lowpass', 270, 2.8), pressG = G(0.032);
    const grit = noise('pink', at), gritF = F('bandpass', 520, 1.4), gritG = G(0.028);
    const edge = O('triangle', 246.94), edgeG = G(0.006);
    const bite = O('square', 329.63), biteF = F('lowpass', 780, 1.6), biteG = G(0.0035);
    chain(sub, subG, P(-0.16), bus);
    chain(press, pressF, pressG, P(0.24), bus);
    chain(grit, gritF, gritG, P(0), bus);
    chain(edge, edgeG, P(-0.4), bus);
    chain(bite, biteF, biteG, P(0.4), bus);
    send(bus, { air: 0.23, hills: 0.06, to: head });
    env(bus.gain, at, [[0, 0.0001], [0.12, 0.34]], false);
    for (const src of [sub, press, edge, bite]) src.start(at);
    redDrone = {
      bus, sub, subG, press, pressF, pressG, grit, gritF, gritG, edge, edgeG, bite, biteF, biteG,
      level: 0.34,
      sources: [sub, press, grit, edge, bite],
    };
  }
  function redCharge(at, chargeValue) {
    if (!redDrone) return;
    const c = Math.max(0, Math.min(1, Number(chargeValue) || 0));
    const d = redDrone, tight = c * c;
    d.sub.frequency.setTargetAtTime(54 + 18 * c, at, 0.055);
    d.press.frequency.setTargetAtTime(86 + 44 * c, at, 0.055);
    d.pressF.frequency.setTargetAtTime(270 + 920 * tight, at + 0.01, 0.065);
    d.gritF.frequency.setTargetAtTime(520 + 1060 * c, at + 0.01, 0.07);
    d.edge.frequency.setTargetAtTime(246.94 + 88 * c, at, 0.055);
    d.bite.frequency.setTargetAtTime(329.63 + 142 * c, at, 0.055);
    d.biteF.frequency.setTargetAtTime(780 + 680 * tight, at + 0.01, 0.065);
    d.subG.gain.setTargetAtTime(0.22 + 0.18 * c, at + 0.01, 0.06);
    d.pressG.gain.setTargetAtTime(0.032 + 0.092 * tight, at + 0.01, 0.06);
    d.gritG.gain.setTargetAtTime(0.028 + 0.074 * c, at + 0.01, 0.07);
    d.edgeG.gain.setTargetAtTime(0.006 + 0.018 * tight, at + 0.01, 0.06);
    d.biteG.gain.setTargetAtTime(0.0035 + 0.012 * c, at + 0.01, 0.06);
    d.bus.gain.setTargetAtTime(0.34 + 0.25 * c, at + 0.01, 0.07);
    d.level = 0.34 + 0.25 * c;
  }
  function redCharged(at, o) {
    const c = Math.max(0, Math.min(1, Number(o?.charge) || 1));
    play('glint', { at, gain: 0.22 + 0.1 * c, rate: 0.72, rev: true, to: head });
    worldTone(at, 740 + 120 * c, 1480 + 180 * c, 0.12, 0.24 + 0.08 * c, 0, 'triangle');
    worldTone(at + 0.012, 1110 + 160 * c, 2220 + 180 * c, 0.08, 0.14, 0.3, 'sine');
  }
  function redReleaseSound(at, o) {
    const c = Math.max(0, Math.min(1, Number(o?.charge) || 0));
    redStop(at, 0.075);
    play('boom', { at, gain: 0.82 + 0.3 * c, rate: 0.64 - 0.08 * c, to: head });
    play('slam', { at: at + 0.008, gain: 0.5 + 0.24 * c, rate: 0.62, to: head });
    play('wardzap', { at: at + 0.014, gain: 0.3 + 0.18 * c, rate: 1.18, to: head });
    thud(at, 0.82 + 0.4 * c, 0.34 + 0.18 * c, head);
    worldTone(at, 172 + 26 * c, 42, 0.34, 0.7 + 0.16 * c, 0, 'triangle');
    worldBreath(at, 1420 + 420 * c, 240, 0.28, 0.32 + 0.14 * c, false);
  }
  function redFlightSound(at, o) {
    const c = Math.max(0, Math.min(1, Number(o?.charge) || 0));
    const air = noise('pink', at, at + 0.38), band = F('bandpass', 980 + 420 * c, 1.1), e = G(0);
    env(band.frequency, at, [[0, 1820 + 680 * c], [0.32, 1160 + 300 * c]], true);
    env(e.gain, at, [[0, 0.0001], [0.018, 0.12 + 0.08 * c], [0.31, 0.0001]], true);
    send(chain(air, band, e, P(0)), { air: 0.3, hills: 0.12, to: head });
  }
  function redImpactSound(at, o) {
    const c = Math.max(0, Math.min(1, Number(o?.charge) || 0));
    redStop(at, 0.1);
    worldBreath(at, 4600, 420, 0.11, 0.28, false);
    worldTone(at + 0.09, 94, 32, 0.42, 0.32, 0, 'sine');
    play('boom', { at, gain: 0.98 + 0.18 * c, rate: 0.5, to: head });
    play('slam', { at: at + 0.008, gain: 0.86 + 0.18 * c, rate: 0.46, to: head });
    play('rockbreak', { at: at + 0.028, gain: 0.34 + 0.16 * c, rate: 0.72, to: head });
    play('tail', { at: at + 0.13, gain: 0.45 + 0.12 * c, rate: 0.82, air: 0.5, hills: 0.34 });
    thud(at, 1.34 + 0.28 * c, 0.96, head);
    worldTone(at, 126, 29, 0.92, 1, 0, 'sine');
    worldTone(at + 0.012, 820, 142, 0.46, 0.34, 0.38, 'square');
    worldBreath(at, 1260, 82, 0.7, 0.58, false);
    duck(at, 0.22, 0.28);
  }
  function redEndSound(at, cancelled) {
    redStop(at, cancelled ? 0.14 : 0.38);
    if (cancelled) {
      play('glint', { at, gain: 0.1, rate: 0.58, rev: true, low: 1500 });
      return;
    }
    const air = noise('pink', at, at + 0.9), band = F('highpass', 340, 0.8), e = G(0);
    env(band.frequency, at, [[0, 340], [0.76, 2200]], true);
    env(e.gain, at, [[0, 0.0001], [0.04, 0.11], [0.82, 0.0001]], true);
    send(chain(air, band, e, P(0)), { air: 0.22, hills: 0.28, to: head });
    worldTone(at, 96, 34, 0.8, 0.2, 0, 'sine');
  }
  // ---- Hollow Purple: blue intake and red compression are played together,
  // then collapse into one violet body before the release transient.
  function purpleChargeStart(at) {
    blueChargeStart(at);
    redChargeStart(at);
    worldTone(at, 73.4, 146.8, 0.72, 0.16, 0, 'sine');
  }
  function purpleCharge(at, value) {
    const c = Math.max(0, Math.min(1, Number(value) || 0));
    blueCharge(at, c);
    redCharge(at, c);
    if (c > 0.52) {
      const fold = Math.min(1, (c - 0.52) / 0.48);
      worldTone(at, 196 + 73 * fold, 73 + 55 * fold, 0.08, 0.04 + 0.05 * fold, 0, 'triangle');
    }
  }
  function purpleMerge(at, o) {
    worldTone(at, 293.66, 587.33, 0.24, 0.12, -0.68, 'sine');
    worldTone(at, 1174.66, 587.33, 0.24, 0.12, 0.68, 'sine');
    worldBreath(at, 2100, 130, 0.23, 0.18, false);
    const c = Math.max(0, Math.min(1, Number(o?.charge) || 1));
    play('glint', { at, gain: 0.26 + 0.12 * c, rate: 0.56, rev: true, to: head });
    play('wardzap', { at: at + 0.01, gain: 0.18 + 0.1 * c, rate: 0.72, to: head });
    thud(at + 0.02, 0.48 + 0.25 * c, 0.2, head);
    worldTone(at, 392 + 98 * c, 130 + 34 * c, 0.2, 0.34 + 0.12 * c, 0, 'triangle');
    worldTone(at + 0.014, 659.25 + 147 * c, 329.63, 0.16, 0.16 + 0.08 * c, 0.34, 'sine');
  }
  function purpleReleaseSound(at, o) {
    const c = Math.max(0, Math.min(1, Number(o?.charge) || 0));
    blueStop(at, 0.08, false);
    redStop(at, 0.08);
    play('boom', { at, gain: 0.86 + 0.26 * c, rate: 0.58 - 0.05 * c, to: head });
    play('slam', { at: at + 0.008, gain: 0.58 + 0.24 * c, rate: 0.5, to: head });
    play('wardzap', { at: at + 0.018, gain: 0.34 + 0.2 * c, rate: 0.72, to: head });
    thud(at, 0.92 + 0.42 * c, 0.34 + 0.2 * c, head);
    worldTone(at, 146.8 + 24 * c, 36.7, 0.46, 0.82 + 0.16 * c, 0, 'triangle');
    worldTone(at + 0.012, 880 + 180 * c, 220, 0.28, 0.22, 0.36, 'square');
    worldBreath(at, 880 + 480 * c, 170, 0.34, 0.34 + 0.15 * c, false);
  }
  function purpleFlightSound(at, o) {
    const c = Math.max(0, Math.min(1, Number(o?.charge) || 0));
    const air = noise('pink', at, at + 0.48);
    const band = F('bandpass', 920 + 460 * c, 1.4);
    const e = G(0);
    env(band.frequency, at, [[0, 760 + 420 * c], [0.42, 2300 + 720 * c]], true);
    env(e.gain, at, [[0, 0.0001], [0.035, 0.15 + 0.09 * c], [0.4, 0.0001]], true);
    send(chain(air, band, e, P(0)), { air: 0.3, hills: 0.12, to: head });
  }
  function purplePathSound(at, o) {
    const level = Math.max(0.18, Math.min(1, (Number(o?.removed) || 0) / 8 + 0.18));
    if (o?.ground) {
      play('grind', { at, gain: 0.24 + 0.28 * level, rate: 0.72, air: 0.28, to: head });
      play('rubble', { at: at + 0.04, gain: 0.16 + 0.2 * level, rate: 0.92, air: 0.2, to: head });
    } else {
      play('rockbreak', { at, gain: 0.18 + 0.24 * level, rate: 0.8, to: head });
      play('grind', { at: at + 0.02, gain: 0.16 + 0.22 * level, rate: 1.04, air: 0.2, to: head });
    }
  }
  function purpleImpactSound(at, o) {
    const c = Math.max(0, Math.min(1, Number(o?.charge) || 0));
    blueStop(at, 0.18, false);
    redStop(at, 0.18);
    play('boom', { at, gain: 1.0 + 0.2 * c, rate: 0.46, to: head });
    play('slam', { at: at + 0.01, gain: 0.9 + 0.2 * c, rate: 0.42, to: head });
    play('rockbreak', { at: at + 0.035, gain: 0.4 + 0.2 * c, rate: 0.66, to: head });
    play('tail', { at: at + 0.15, gain: 0.54 + 0.16 * c, rate: 0.72, air: 0.52, hills: 0.4, to: head });
    thud(at, 1.5 + 0.34 * c, 1.05, head);
    worldTone(at, 110, 24, 1.2, 1.08, 0, 'sine');
    worldTone(at + 0.016, 740, 92, 0.52, 0.38, 0.4, 'square');
    worldBreath(at, 1160, 72, 0.82, 0.62, false);
    duck(at, 0.2, 0.31);
  }
  function purpleEndSound(at, cancelled) {
    blueStop(at, cancelled ? 0.16 : 0.48, true);
    redStop(at, cancelled ? 0.16 : 0.48);
    if (cancelled) {
      play('glint', { at, gain: 0.13, rate: 0.62, rev: true, low: 1600, to: head });
      return;
    }
    const air = noise('pink', at, at + 0.98);
    const band = F('highpass', 290, 0.82);
    const e = G(0);
    env(band.frequency, at, [[0, 290], [0.82, 2100]], true);
    env(e.gain, at, [[0, 0.0001], [0.06, 0.13], [0.86, 0.0001]], true);
    send(chain(air, band, e, P(0)), { air: 0.22, hills: 0.3, to: head });
    worldTone(at, 104, 32, 0.94, 0.22, 0, 'sine');
  }

  // ---- Kirin (雷遁·麒麟): bespoke Chidori thousand-birds chorus, storm pressure, electric beast roar & thunderclap ----
  let kirinG = null;
  function kirinStopLoop(at, fade = 0.22) {
    if (!kirinG) return;
    const v = kirinG;
    kirinG = null;
    try {
      v.bus.gain.cancelScheduledValues(at);
      v.bus.gain.setTargetAtTime(0.0001, at, Math.max(0.02, fade / 3));
      const end = at + Math.max(0.08, fade) * 2.2 + 0.06;
      for (const s of v.stuff) { try { s.stop(end); } catch { /* already stopped */ } }
    } catch { /* ignore */ }
  }
  function kirinGatherStart(at, o) {
    kirinStopLoop(at, 0.08);
    const { pan } = hear(o ?? { x: 0, y: 0, z: 0 });
    const bus = G(0.0001);
    const outPan = P((pan || 0) * 0.45);
    const stuff = [];
    send(chain(bus, outPan), { air: 0.34, hills: 0.24 });
    env(bus.gain, at, [[0, 0.0001], [0.14, 0.65]], true);

    // 1. Chidori "Thousand Birds" high-frequency chirping electric chorus (4 FM voices + bandpass)
    const chidoriBus = G(0.18);
    const chidoriF = F('bandpass', 2650, 2.2);
    chain(chidoriBus, chidoriF, shaper(1.8), bus);
    const birds = [];
    const birdSpecs = [
      [1980, 23, 520, -0.55],
      [2640, 31, 680, 0.48],
      [3320, 41, 790, -0.28],
      [4150, 53, 920, 0.36],
    ];
    for (const [baseF, rate, depth, bPan] of birdSpecs) {
      const car = O('triangle', baseF);
      const mod = O('sine', rate);
      const modG = G(depth);
      const vG = G(0.16);
      chain(mod, modG, car.frequency);
      chain(car, vG, P(bPan), chidoriBus);
      car.start(at); mod.start(at);
      stuff.push(car, mod);
      birds.push({ car, mod, modG, baseF, rate, depth });
    }

    // 2. High-voltage ozone sizzle & electric crackle noise
    const sizzle = noise('white', at);
    const sizzleF = F('bandpass', 4200, 1.4);
    const sizzleG = G(0.06);
    chain(sizzle, sizzleF, sizzleG, bus);
    stuff.push(sizzle);

    // 3. Gathering thundercloud atmospheric sub-pressure
    const storm = noise('brown', at);
    const stormF = F('lowpass', 175, 0.8);
    const stormG = G(0.24);
    chain(storm, stormF, stormG, bus);
    stuff.push(storm);

    const subA = O('sine', 37);
    const subB = O('sine', 39.6);
    const subG = G(0.14);
    chain(subA, P(-0.5), subG);
    chain(subB, P(0.5), subG);
    chain(subG, shaper(1.6), bus);
    subA.start(at); subB.start(at);
    stuff.push(subA, subB);

    kirinG = { bus, outPan, chidoriBus, chidoriF, birds, sizzleF, sizzleG, stormF, stormG, subA, subB, subG, stuff, nextSnap: at + 0.08 };
    crackle(at, 0.22, 0.42);
    play('zap', { at, gain: 0.36, rate: 1.35, pan: (pan || 0) * 0.4, air: 0.25 });
  }
  function kirinGatherUpdate(at, o) {
    if (!kirinG) return;
    const c = Math.max(0, Math.min(1, Number(o?.charge) || 0));
    const k = 0.07;
    kirinG.bus.gain.setTargetAtTime(0.42 + 0.58 * c, at, k);
    kirinG.chidoriBus.gain.setTargetAtTime(0.16 + 0.34 * c, at, k);
    kirinG.chidoriF.frequency.setTargetAtTime(2300 + 1850 * c, at, k);
    kirinG.sizzleF.frequency.setTargetAtTime(3600 + 2800 * c, at, k);
    kirinG.sizzleG.gain.setTargetAtTime(0.05 + 0.19 * c, at, k);
    kirinG.stormF.frequency.setTargetAtTime(140 + 210 * c, at, k);
    kirinG.stormG.gain.setTargetAtTime(0.22 + 0.48 * c, at, k);
    kirinG.subG.gain.setTargetAtTime(0.14 + 0.32 * c, at, k);
    kirinG.subA.frequency.setTargetAtTime(36 + 22 * c, at, k);
    kirinG.subB.frequency.setTargetAtTime(38.5 + 24.5 * c, at, k);
    for (let i = 0; i < kirinG.birds.length; i++) {
      const b = kirinG.birds[i];
      b.car.frequency.setTargetAtTime(b.baseF * (1 + 0.34 * c), at, k);
      b.mod.frequency.setTargetAtTime(b.rate * (1 + 0.85 * c), at, k);
      b.modG.gain.setTargetAtTime(b.depth * (0.85 + 0.75 * c), at, k);
    }
    if (at >= kirinG.nextSnap) {
      kirinG.nextSnap = at + Math.max(0.09, 0.28 - 0.18 * c);
      crackle(at, 0.09 + 0.07 * c, 0.24 + 0.38 * c);
      if (c > 0.35 && R() < 0.55) {
        const snapE = G(0.0001);
        env(snapE.gain, at, [[0, 0.0001], [0.004, 0.24 + 0.28 * c], [0.065, 0.0001]], true);
        send(chain(noise('white', at, at + 0.08), F('bandpass', 2400 + 2200 * R(), 1.8), snapE, P((R() - 0.5) * 1.1)), { air: 0.28 });
      }
    }
  }
  function kirinManifestSound(at, o) {
    // Tighten gather chorus into a piercing electric beast roar (麒麟龙吟) + sky-splitting crack!
    kirinStopLoop(at, 0.14);
    const { pan, near } = hear(o ?? { x: 0, y: 20, z: 0 });
    const level = 0.55 + 0.45 * near;

    // 1. Electric dragon roar: FM metallic sawtooth + formant sweep + throat flutter
    const roarBus = G(0.0001);
    env(roarBus.gain, at, [[0, 0.0001], [0.035, 0.72 * level], [0.28, 0.62 * level], [0.56, 0.0001]], true);
    const formant = F('bandpass', 780, 2.4);
    env(formant.frequency, at, [[0, 620], [0.14, 1340], [0.52, 290]], true);
    send(chain(roarBus, formant, shaper(3.0), P(pan * 0.45)), { air: 0.48, hills: 0.52 });

    const r1 = O('sawtooth', 420);
    const r2 = O('sawtooth', 632);
    const rMod = O('sine', 34);
    const rModG = G(140);
    chain(rMod, rModG, r1.frequency);
    chain(rMod, G(190), r2.frequency);
    env(r1.frequency, at, [[0, 380], [0.12, 740], [0.54, 165]], true);
    env(r2.frequency, at, [[0, 570], [0.12, 1120], [0.54, 248]], true);
    chain(r1, G(0.5), roarBus);
    chain(r2, G(0.4), roarBus);
    r1.start(at); r2.start(at); rMod.start(at);
    r1.stop(at + 0.6); r2.stop(at + 0.6); rMod.stop(at + 0.6);

    // 2. High-voltage corona shriek over the roar
    const shriek = O('triangle', 2950);
    const shMod = O('sine', 62);
    const shE = G(0.0001);
    chain(shMod, G(950), shriek.frequency);
    env(shriek.frequency, at, [[0, 2400], [0.16, 4100], [0.52, 1750]], true);
    env(shE.gain, at, [[0, 0.0001], [0.025, 0.24 * level], [0.5, 0.0001]], true);
    send(chain(shriek, F('bandpass', 3100, 1.5), shE, P(pan * 0.35)), { air: 0.35 });
    shriek.start(at); shMod.start(at); shriek.stop(at + 0.55); shMod.stop(at + 0.55);

    // 3. Sky-splitting thunder tear
    const crackE = G(0.0001);
    env(crackE.gain, at, [[0, 0.0001], [0.006, 0.85 * level], [0.18, 0.0001]], true);
    send(chain(noise('white', at, at + 0.22), F('highpass', 1450), crackE, P(pan * 0.5)), { air: 0.45, hills: 0.4 });
    crackle(at, 0.38, 0.62 * level);
    play('thunder', { at, gain: 0.65 * level, rate: 1.15, pan: pan * 0.4, air: 0.4, hills: 0.45 });
  }
  function kirinDiveSound(at, o) {
    // Supersonic plunging lightning shriek (0.28s Doppler tear straight into the earth)
    const { pan, near } = hear(o ?? { x: 0, y: 12, z: 0 });
    const level = 0.6 + 0.4 * near;
    const sweep = O('sawtooth', 3200);
    const swF = F('bandpass', 2600, 1.8);
    const swE = G(0.0001);
    env(sweep.frequency, at, [[0, 3200], [0.27, 190]], true);
    env(swF.frequency, at, [[0, 2900], [0.27, 260]], true);
    env(swE.gain, at, [[0, 0.0001], [0.02, 0.42 * level], [0.27, 0.65 * level], [0.31, 0.0001]], true);
    send(chain(sweep, swF, shaper(2.2), swE, P(pan * 0.4)), { air: 0.35 });
    sweep.start(at); sweep.stop(at + 0.34);

    const ripE = G(0.0001);
    const ripF = F('bandpass', 2400, 0.9);
    env(ripF.frequency, at, [[0, 2800], [0.28, 420]], true);
    env(ripE.gain, at, [[0, 0.0001], [0.04, 0.62 * level], [0.28, 0.0001]], true);
    send(chain(noise('white', at, at + 0.31), ripF, ripE, P(pan * 0.35)), { air: 0.3 });
  }
  function kirinImpactSound(at, o) {
    // Brief vacuum duck -> razor-sharp 3-stage lightning whip-crack -> catastrophic dual sub thunderclap -> mountain echoes!
    kirinStopLoop(at, 0.05);
    const { pan, near } = hear(o ?? { x: 0, y: 0, z: 0 });
    const level = 0.62 + 0.38 * near;
    duck(at, 0.04, 0.24);
    const tb = at + 0.028;

    const bus = G(level);
    const shelf = F('lowshelf', 115);
    shelf.gain.value = 10;
    send(chain(bus, shelf, P(pan * 0.45)), { air: 0.42, hills: 0.72 });

    // 1. Razor-sharp close-range triple lightning whip-crack
    for (const [dt0, dur, cut, amt] of [[0, 0.065, 2900, 1.35], [0.028, 0.11, 1450, 1.05], [0.075, 0.22, 620, 0.92]]) {
      const e = G(0.0001);
      env(e.gain, tb + dt0, [[0, 0.0001], [0.003, amt], [dur, 0.0001]], true);
      chain(noise('white', tb + dt0, tb + dt0 + dur + 0.03), F('highpass', cut), e, bus);
    }
    crackle(tb, 0.35, 0.72 * level);

    // 2. Earth-shattering stereo sub-bass thunder drop
    const subE = G(0.0001);
    env(subE.gain, tb, [[0, 0.0001], [0.012, 1.25], [2.8, 0.0001]], true);
    for (const [f0, f1, side] of [[68, 27, -0.65], [71.5, 29.5, 0.65]]) {
      const oSub = O('sine', f0);
      env(oSub.frequency, tb, [[0, f0], [0.42, f1]], true);
      chain(oSub, P(side), subE);
      oSub.start(tb); oSub.stop(tb + 2.95);
    }
    chain(subE, shaper(2.6), bus);
    thud(tb, 1.55, 1.5, bus);

    // 3. Synthesized thunder body + optional recording layers
    const bodyF = F('lowpass', 2400, 0.65);
    const bodyE = G(0.0001);
    env(bodyF.frequency, tb, [[0, 2400], [1.9, 130]], true);
    env(bodyE.gain, tb, [[0, 0.0001], [0.015, 0.95], [3.2, 0.0001]], true);
    chain(noise('pink', tb, tb + 3.35), bodyF, bodyE, bus);

    play('boom', { at: tb, gain: 0.95, rate: 0.72, to: bus });
    play('thunder', { at: tb, gain: 0.9, rate: 0.9, to: bus });
    play('slam', { at: tb + 0.02, gain: 0.85, rate: 0.52, to: bus });
    play('quake', { at: tb + 0.04, gain: 0.9, rate: 0.55, low: 240, to: bus });

    // 4. Rolling mountain thunder echoes panning left <-> right
    const echoes = [
      [0.45, 0.56, 360, -0.52, 1.9],
      [1.25, 0.44, 240, 0.48, 2.4],
      [2.3, 0.32, 175, -0.36, 2.8],
      [3.55, 0.21, 135, 0.3, 3.1],
    ];
    for (const [dt0, gain, cut, ePan, dur] of echoes) {
      const ee = G(0.0001);
      env(ee.gain, tb + dt0, [[0, 0.0001], [0.16, gain * level], [dur, 0.0001]], true);
      send(chain(noise('brown', tb + dt0, tb + dt0 + dur + 0.08), F('lowpass', cut), ee, P(ePan)), { air: 0.45, hills: 0.65 });
    }
  }
  function kirinChainSound(at, o) {
    const i = o?.index ?? 0;
    const { pan, near } = hear(o ?? { x: 0, y: 0, z: 0 });
    const side = ((i % 2 ? 1 : -1) * 0.42) + pan * 0.35;
    const level = (0.48 + 0.42 * near);
    const cE = G(0.0001);
    env(cE.gain, at, [[0, 0.0001], [0.004, 0.65 * level], [0.11, 0.0001]], true);
    send(chain(noise('white', at, at + 0.14), F('highpass', 1500 + i * 160), cE, P(Math.max(-0.9, Math.min(0.9, side)))), { air: 0.35 });

    const bOsc = O('sine', 125 + i * 10);
    const bE = G(0.0001);
    env(bOsc.frequency, at, [[0, 125 + i * 10], [0.22, 36]], true);
    env(bE.gain, at, [[0, 0.0001], [0.008, 0.72 * level], [0.42, 0.0001]], true);
    chain(bOsc, bE, shaper(2.2), P(Math.max(-0.9, Math.min(0.9, side))), mix);
    bOsc.start(at); bOsc.stop(at + 0.48);
    crackle(at, 0.14, 0.42 * level);
    play('rockbreak', { at, gain: 0.42 * level, rate: 0.95 + (i % 3) * 0.08 });
  }
  function kirinAfterSound(at, o) {
    const { pan, near } = hear(o ?? { x: 0, y: 0, z: 0 });
    const level = 0.45 + 0.45 * near;
    crackle(at, 1.55, 0.46 * level);
    const hum = O('triangle', 110);
    const humE = G(0.0001);
    env(hum.frequency, at, [[0, 132], [1.9, 62]], true);
    env(humE.gain, at, [[0, 0.0001], [0.08, 0.16 * level], [2.1, 0.0001]], true);
    send(chain(hum, F('lowpass', 460), humE, P(pan * 0.4)), { air: 0.35 });
    hum.start(at); hum.stop(at + 2.2);
  }
  function kirinWaterSound(at, o) {
    // High-voltage lightning vaporizing water: sharp steam hiss + low hydro-shock thump
    const { pan, near } = hear(o ?? { x: 0, y: 0, z: 0 });
    const level = 0.5 + 0.5 * near;
    const steamE = G(0.0001);
    const steamF = F('bandpass', 2400, 0.8);
    env(steamF.frequency, at, [[0, 3400], [1.3, 950]], true);
    env(steamE.gain, at, [[0, 0.0001], [0.03, 0.58 * level], [1.45, 0.0001]], true);
    send(chain(noise('white', at, at + 1.55), steamF, steamE, P(pan * 0.4)), { air: 0.35 });
    const sub = O('sine', 96);
    const subE = G(0.0001);
    env(sub.frequency, at, [[0, 96], [0.55, 34]], true);
    env(subE.gain, at, [[0, 0.0001], [0.02, 0.55 * level], [0.75, 0.0001]], true);
    chain(sub, subE, mix);
    sub.start(at); sub.stop(at + 0.82);
  }
  function kirinEndSound(at, cancelled) {
    kirinStopLoop(at, cancelled ? 0.16 : 0.38);
    if (cancelled) {
      const e = G(0.0001);
      const f = F('bandpass', 2600, 1.6);
      env(f.frequency, at, [[0, 2800], [0.26, 620]], true);
      env(e.gain, at, [[0, 0.0001], [0.012, 0.24], [0.28, 0.0001]], true);
      send(chain(noise('white', at, at + 0.32), f, e, P(0)), { air: 0.22 });
    }
  }

  // ---- Shinra Tensei (神罗天征 / 超·神罗天征): solemn Rinnegan gravity hum, vacuum inhale & colossal repulsive bass wave ----
  let shinraG = null;
  function shinraStopLoop(at, fade = 0.24) {
    if (!shinraG) return;
    const v = shinraG;
    shinraG = null;
    try {
      v.bus.gain.cancelScheduledValues(at);
      v.bus.gain.setTargetAtTime(0.0001, at, Math.max(0.02, fade / 3));
      const end = at + Math.max(0.08, fade) * 2.2 + 0.06;
      for (const s of v.stuff) { try { s.stop(end); } catch { /* already stopped */ } }
    } catch { /* ignore */ }
  }
  function shinraAscendStart(at, o) {
    shinraStopLoop(at, 0.08);
    const { pan } = hear(o ?? { x: 0, y: 0, z: 0 });
    const bus = G(0.0001);
    const outPan = P((pan || 0) * 0.35);
    const stuff = [];
    send(chain(bus, outPan), { air: 0.45, hills: 0.35 });
    env(bus.gain, at, [[0, 0.0001], [0.18, 0.62]], true);

    // 1. Solemn Rinnegan gravity drone chord (A1 / E2 / A2 with gentle LFO throb)
    const chordG = G(0.24);
    const throb = O('sine', 2.4);
    const throbG = G(0.06);
    chain(throb, throbG, chordG.gain);
    throb.start(at);
    stuff.push(throb);
    const drones = [];
    for (const [freq, pSide, amp] of [[55, -0.45, 0.42], [82.41, 0.45, 0.28], [110, 0, 0.22]]) {
      const osc = O('sine', freq);
      chain(osc, G(amp), P(pSide), chordG);
      osc.start(at);
      stuff.push(osc);
      drones.push({ osc, freq });
    }
    chain(chordG, shaper(1.4), bus);

    // 2. Ethereal spatial glass resonance (high fifths)
    const glassG = G(0.05);
    const glassF = F('bandpass', 660, 4.5);
    const g1 = O('triangle', 440);
    const g2 = O('triangle', 659.25);
    chain(g1, G(0.5), P(-0.4), glassF);
    chain(g2, G(0.4), P(0.4), glassF);
    chain(glassF, glassG, bus);
    g1.start(at); g2.start(at);
    stuff.push(g1, g2);

    // 3. Soft upward levitation draft wind
    const wind = noise('pink', at);
    const windF = F('bandpass', 240, 1.1);
    const windG = G(0.14);
    chain(wind, windF, windG, bus);
    stuff.push(wind);

    shinraG = { bus, chordG, throb, drones, glassG, glassF, g1, g2, windF, windG, stuff };
  }
  function shinraAscendUpdate(at, o) {
    if (!shinraG) return;
    const c = Math.max(0, Math.min(1, Number(o?.charge) || 0));
    const k = 0.08;
    shinraG.bus.gain.setTargetAtTime(0.45 + 0.55 * c, at, k);
    shinraG.chordG.gain.setTargetAtTime(0.22 + 0.36 * c, at, k);
    shinraG.throb.frequency.setTargetAtTime(2.2 + 5.8 * c, at, k);
    shinraG.glassG.gain.setTargetAtTime(0.04 + 0.16 * c, at, k);
    shinraG.glassF.frequency.setTargetAtTime(520 + 780 * c, at, k);
    shinraG.windF.frequency.setTargetAtTime(210 + 620 * c, at, k);
    shinraG.windG.gain.setTargetAtTime(0.12 + 0.32 * c, at, k);
    for (const d of shinraG.drones) {
      d.osc.frequency.setTargetAtTime(d.freq * (1 + 0.12 * c), at, k);
    }
  }
  function shinraCompressSound(at, o) {
    // Dramatic reverse-gravity inhale pulling all air inward before total silence!
    shinraStopLoop(at, 0.14);
    const { pan, near } = hear(o ?? { x: 0, y: 12, z: 0 });
    const level = 0.6 + 0.4 * near;

    const inhF = F('bandpass', 160, 2.2);
    const inhE = G(0.0001);
    env(inhF.frequency, at, [[0, 140], [0.34, 1650], [0.43, 2800]], true);
    env(inhE.gain, at, [[0, 0.0001], [0.16, 0.35 * level], [0.42, 0.78 * level], [0.455, 0.0001]], true);
    send(chain(noise('pink', at, at + 0.48), inhF, inhE, P(pan * 0.3)), { air: 0.4 });

    const squeeze = O('sine', 155);
    const sqE = G(0.0001);
    env(squeeze.frequency, at, [[0, 155], [0.42, 42]], true);
    env(sqE.gain, at, [[0, 0.0001], [0.06, 0.45 * level], [0.43, 0.72 * level], [0.46, 0.0001]], true);
    chain(squeeze, shaper(2.0), sqE, P(pan * 0.25), mix);
    squeeze.start(at); squeeze.stop(at + 0.48);

    // High crystalline Rinnegan lock ping right before vacuum cut
    const ping = O('sine', 1318);
    const pE = G(0.0001);
    env(ping.frequency, at + 0.22, [[0, 1318], [0.22, 1760]], true);
    env(pE.gain, at + 0.22, [[0, 0.0001], [0.04, 0.22 * level], [0.23, 0.0001]], true);
    send(chain(ping, pE, P(0)), { air: 0.55 });
    ping.start(at + 0.22); ping.stop(at + 0.47);
  }
  function shinraPulseSound(at, o) {
    // Crisp, heavy gravitational bass pulse ("DOOOM-WOOOSH!")
    shinraStopLoop(at, 0.05);
    const { pan, near } = hear(o ?? { x: 0, y: 1, z: 0 });
    const level = 0.65 + 0.35 * near;
    duck(at, 0.22, 0.26);

    const bus = G(level);
    const shelf = F('lowshelf', 110);
    shelf.gain.value = 9;
    send(chain(bus, shelf, P(pan * 0.35)), { air: 0.42, hills: 0.52 });

    // Punchy gravity drop
    for (const [f0, f1, side, dur] of [[175, 28, -0.5, 0.85], [182, 30, 0.5, 0.85]]) {
      const osc = O('sine', f0);
      const e = G(0.0001);
      env(osc.frequency, at, [[0, f0], [0.16, 52], [0.75, f1]], true);
      env(e.gain, at, [[0, 0.0001], [0.01, 0.95], [dur, 0.0001]], true);
      chain(osc, shaper(2.3), e, P(side), bus);
      osc.start(at); osc.stop(at + dur + 0.06);
    }
    thud(at, 1.3, 1.15, bus);

    // Expanding pressurized air rush
    const airF = F('bandpass', 1400, 0.75);
    const airE = G(0.0001);
    env(airF.frequency, at, [[0, 1800], [0.85, 180]], true);
    env(airE.gain, at, [[0, 0.0001], [0.015, 0.82], [0.95, 0.0001]], true);
    chain(noise('pink', at, at + 1.05), airF, airE, bus);

    // Spatial glass shimmer
    const gl = O('triangle', 880);
    const glE = G(0.0001);
    env(gl.frequency, at, [[0, 960], [0.55, 420]], true);
    env(glE.gain, at, [[0, 0.0001], [0.012, 0.2], [0.6, 0.0001]], true);
    send(chain(gl, glE, P(0)), { air: 0.5 });
    gl.start(at); gl.stop(at + 0.65);
  }
  function shinraSuperPushSound(at, o) {
    // 60ms breathless vacuum silence -> colossal Pain "BWWWOOOOOOMM!!" spherical gravity shockwave!
    shinraStopLoop(at, 0.04);
    const { pan, near } = hear(o ?? { x: 0, y: 12, z: 0 });
    const level = 0.68 + 0.32 * near;
    duck(at, 0.02, 0.34);
    const tb = at + 0.055;

    const bus = G(level);
    const shelf = F('lowshelf', 115);
    shelf.gain.value = 11;
    send(chain(bus, shelf, P(pan * 0.35)), { air: 0.52, hills: 0.78 });

    // 1. Triple-detuned colossal gravitational bass drop (iconic resonant metallic weight)
    const subs = [
      [98, 22, -0.68, 3.1, 1.05],
      [103, 24.5, 0.68, 3.1, 1.05],
      [148, 34, 0, 2.5, 0.68],
    ];
    for (const [f0, f1, side, dur, amp] of subs) {
      const osc = O('sawtooth', f0);
      const lp = F('lowpass', 380, 1.2);
      const e = G(0.0001);
      env(osc.frequency, tb, [[0, f0], [0.24, f1 * 1.45], [dur, f1]], true);
      env(lp.frequency, tb, [[0, 620], [0.45, 220], [dur, 85]], true);
      env(e.gain, tb, [[0, 0.0001], [0.016, amp], [0.45, amp * 0.72], [dur, 0.0001]], true);
      chain(osc, lp, shaper(2.6), e, P(side), bus);
      osc.start(tb); osc.stop(tb + dur + 0.08);
    }
    thud(tb, 1.75, 1.65, bus);

    // 2. Massive spherical shockwall air blast sweeping outward for 3.2s
    const blastF = F('bandpass', 2200, 0.65);
    const blastE = G(0.0001);
    env(blastF.frequency, tb, [[0, 2400], [0.6, 520], [3.0, 110]], true);
    env(blastE.gain, tb, [[0, 0.0001], [0.012, 1.15], [0.85, 0.62], [3.2, 0.0001]], true);
    chain(noise('pink', tb, tb + 3.35), blastF, blastE, bus);

    // 3. Sharp initial air-snap shockfront
    const snapE = G(0.0001);
    env(snapE.gain, tb, [[0, 0.0001], [0.004, 1.1], [0.14, 0.0001]], true);
    chain(noise('white', tb, tb + 0.18), F('highpass', 1200), snapE, bus);

    // 4. Haunting detuning Rinnegan spatial crystal echo
    for (const [f0, f1, side] of [[880, 392, -0.55], [1318.5, 587.3, 0.55]]) {
      const cOsc = O('sine', f0);
      const cE = G(0.0001);
      env(cOsc.frequency, tb, [[0, f0], [2.2, f1]], true);
      env(cE.gain, tb, [[0, 0.0001], [0.03, 0.16 * level], [2.4, 0.0001]], true);
      send(chain(cOsc, cE, P(side)), { air: 0.65, hills: 0.55 });
      cOsc.start(tb); cOsc.stop(tb + 2.5);
    }

    play('boom', { at: tb, gain: 0.95, rate: 0.45, to: bus });
    play('slam', { at: tb + 0.02, gain: 0.9, rate: 0.38, to: bus });
    play('quake', { at: tb + 0.04, gain: 1.0, rate: 0.46, low: 220, to: bus });
  }
  function shinraWaveSound(at, o) {
    const st = o?.stage ?? 0;
    const side = (st % 2 ? 1 : -1) * 0.45;
    const gain = Math.max(0.28, 0.72 - st * 0.11);
    const e = G(0.0001);
    const lp = F('lowpass', 780 - st * 110, 0.8);
    env(e.gain, at, [[0, 0.0001], [0.025, gain], [0.75, 0.0001]], true);
    send(chain(noise('brown', at, at + 0.85), lp, e, P(side)), { air: 0.45, hills: 0.55 });

    const rOsc = O('sine', 92 - st * 10);
    const rE = G(0.0001);
    env(rOsc.frequency, at, [[0, 92 - st * 10], [0.35, 28]], true);
    env(rE.gain, at, [[0, 0.0001], [0.012, gain * 0.85], [0.55, 0.0001]], true);
    chain(rOsc, shaper(2.0), rE, P(-side * 0.7), mix);
    rOsc.start(at); rOsc.stop(at + 0.6);
    play('rockbreak', { at, gain: gain * 0.65, rate: 0.78 - st * 0.06, pan: side });
  }
  // ---- 卍解·千本樱景严 原创合成音效（仿原作：落刀金属清音 + 水面没入 + 低语卍解低频 + 巨刃破土 + 亿万刀刃花瓣的金属沙沙与细碎铃音）----
  let senbonLoop = null;
  function senbonStopLoop(at, fade = 0.4) {
    if (!senbonLoop) return;
    const g = senbonLoop; senbonLoop = null;
    try { g.bus.gain.cancelScheduledValues(at); g.bus.gain.setTargetAtTime(0.0001, at, Math.max(0.02, fade / 3)); const end = at + fade * 2.2 + 0.06; for (const s of g.stuff) { try { s.stop(end); } catch (e) {} } } catch (e) {}
  }
  // 一颗金属铃音（刀刃花瓣相互碰擦的“叮”）
  function senbonTink(at, freq, gain, pan, dest) {
    const o1 = O('sine', freq), o2 = O('sine', freq * 2.76), e = G(0.0001);
    env(e.gain, at, [[0, 0.0001], [0.003, gain], [0.09 + Math.random() * 0.12, 0.0001]], true);
    chain(o1, e); chain(o2, G(0.35), e); chain(e, P(pan), dest);
    o1.start(at); o2.start(at); o1.stop(at + 0.3); o2.stop(at + 0.3);
  }
  function senbonDropSound(at, o) {
    // 竖握松手：极短的出鞘般清亮金属“铮——”，留出原作那一拍的寂静
    const { pan, near } = hear(o ?? { x: 0, y: 0, z: 0 }); const lv = 0.6 + 0.4 * near;
    for (const [f, g, d] of [[1870, 0.2, 2.2], [3010, 0.11, 1.6], [4980, 0.06, 1.0]]) {
      const osc = O('sine', f), e = G(0.0001);
      env(e.gain, at, [[0, 0.0001], [0.004, g * lv], [d, 0.0001]], true);
      send(chain(osc, e, P(pan * 0.3)), { air: 0.6 }); osc.start(at); osc.stop(at + d + 0.05);
    }
  }
  function senbonSinkSound(at, o) {
    // 刀身没入地面：像落入水面的低沉“咚”与回荡涟漪，随后是低语般的“卍解”低频气声
    const { pan, near } = hear(o ?? { x: 0, y: 0, z: 0 }); const lv = 0.6 + 0.4 * near;
    duck(at, 0.15, 0.4);
    const b = O('sine', 120), be = G(0.0001);
    env(b.frequency, at, [[0, 140], [0.5, 46]], true);
    env(be.gain, at, [[0, 0.0001], [0.01, 0.7 * lv], [1.4, 0.0001]], true);
    send(chain(b, be, P(pan * 0.2)), { air: 0.5, hills: 0.5 }); b.start(at); b.stop(at + 1.5);
    const ring = O('sine', 620), re = G(0.0001), lfo = O('sine', 5.5), lg = G(30);
    chain(lfo, lg, ring.frequency); env(re.gain, at, [[0, 0.0001], [0.02, 0.09 * lv], [2.4, 0.0001]], true);
    send(chain(ring, re, P(0)), { air: 0.8 }); ring.start(at); lfo.start(at); ring.stop(at + 2.5); lfo.stop(at + 2.5);
    // 低语：滤波噪声像一口气“ban—kai”两拍
    for (const [dt, f0, f1] of [[0.25, 520, 380], [0.6, 900, 600]]) {
      const nf = F('bandpass', f0, 3), ne = G(0.0001);
      env(nf.frequency, at + dt, [[0, f0], [0.28, f1]], true);
      env(ne.gain, at + dt, [[0, 0.0001], [0.05, 0.12 * lv], [0.32, 0.0001]], true);
      send(chain(noise('pink', at + dt, at + dt + 0.4), nf, ne, P(0)), { air: 0.4 });
    }
  }
  function senbonRiseSound(at, o) {
    // 两列巨刃破土升起：低沉岩层摩擦 + 层层叠起的金属长鸣（和弦逐个进入）
    const { pan, near } = hear(o ?? { x: 0, y: 0, z: 0 }); const lv = 0.65 + 0.35 * near;
    const r = F('lowpass', 260, 0.9), re = G(0.0001);
    env(r.frequency, at, [[0, 120], [1.2, 420]], true);
    env(re.gain, at, [[0, 0.0001], [0.2, 0.7 * lv], [1.1, 0.6 * lv], [1.5, 0.0001]], true);
    send(chain(noise('brown', at, at + 1.6), r, re, P(pan * 0.3)), { hills: 0.6 });
    thud(at + 0.05, 1.0, 0.9, mix);
    [220, 277.18, 329.63, 440, 554.37].forEach((f, i) => {
      const s = at + 0.12 + i * 0.16, osc = O('sawtooth', f), lp = F('lowpass', 1400, 1.2), e = G(0.0001);
      env(e.gain, s, [[0, 0.0001], [0.08, 0.05 * lv], [1.3 - i * 0.12, 0.0001]], true);
      send(chain(osc, lp, e, P((i % 2 ? 1 : -1) * 0.5)), { air: 0.5 }); osc.start(s); osc.stop(s + 1.4);
    });
    for (let i = 0; i < 10; i++) play('rockbreak', { at: at + 0.1 + i * 0.1, gain: 0.25 * lv, rate: 0.7 + Math.random() * 0.2, pan: (Math.random() - 0.5) });
  }
  function senbonScatterSound(at, o) {
    // 巨刃碎裂成亿万花瓣：一声玻璃般的爆碎 + 铺天盖地的细碎铃音，随后进入持续的“沙沙——”花瓣刀刃风暴
    const { pan, near } = hear(o ?? { x: 0, y: 0, z: 0 }); const lv = 0.65 + 0.35 * near;
    duck(at, 0.05, 0.3);
    const hf = F('highpass', 2500, 0.7), he = G(0.0001);
    env(he.gain, at, [[0, 0.0001], [0.006, 0.6 * lv], [0.9, 0.0001]], true);
    send(chain(noise('white', at, at + 1), hf, he, P(pan * 0.3)), { air: 0.7 });
    for (let i = 0; i < 70; i++) senbonTink(at + Math.pow(Math.random(), 1.6) * 1.2, 2600 + Math.random() * 4200, 0.05 * lv, Math.random() * 2 - 1, mix);
    senbonStopLoop(at, 0.05);
    const bus = G(0.0001), stuff = [];
    send(chain(bus, P(0)), { air: 0.55 });
    env(bus.gain, at, [[0, 0.0001], [0.5, 0.55 * lv]], true);
    // 金属沙沙：两层带通噪声，被快速起伏调制（无数刃片翻转）
    for (const [f, q, g, rate] of [[5200, 1.4, 0.32, 13], [2600, 1.1, 0.22, 7.5]]) {
      const n = noise('white', at), bf = F('bandpass', f, q), mg = G(g * 0.6), lfo = O('sine', rate), lg = G(g * 0.4);
      chain(lfo, lg, mg.gain); chain(n, bf, mg, bus); lfo.start(at); stuff.push(n, lfo);
    }
    // 低处的风啸
    const w = noise('pink', at), wf = F('bandpass', 380, 0.8), wg = G(0.25);
    chain(w, wf, wg, bus); stuff.push(w);
    senbonLoop = { bus, stuff, wf, tinkT: at };
  }
  function senbonFloodSound(at, o) {
    // 洪流奔涌：风暴音陡然升高、拉远，带一声撕裂空气的“呼——”
    const { pan, near } = hear(o ?? { x: 0, y: 0, z: 0 }); const lv = 0.7 + 0.3 * near;
    if (senbonLoop) { try { senbonLoop.bus.gain.setTargetAtTime(0.9 * lv, at, 0.05); senbonLoop.wf.frequency.setTargetAtTime(1400, at, 0.25); } catch (e) {} }
    const f = F('bandpass', 600, 0.9), e = G(0.0001);
    env(f.frequency, at, [[0, 400], [0.5, 3600], [1.2, 900]], true);
    env(e.gain, at, [[0, 0.0001], [0.12, 0.8 * lv], [1.3, 0.0001]], true);
    send(chain(noise('pink', at, at + 1.4), f, e, P(pan * 0.4)), { air: 0.5 });
    for (let i = 0; i < 40; i++) senbonTink(at + Math.random() * 1.0, 3000 + Math.random() * 4000, 0.04 * lv, Math.random() * 2 - 1, mix);
  }
  function senbonVortexSound(at, o) {
    // 落点樱花漩涡：撞击的低频 + 连绵的切割碎响
    const { pan, near } = hear(o ?? { x: 0, y: 0, z: 0 }); const lv = 0.6 + 0.4 * near;
    thud(at, 1.2, 1.0, mix);
    for (let i = 0; i < 14; i++) play('rockbreak', { at: at + i * 0.15 + Math.random() * 0.05, gain: 0.3 * lv, rate: 0.85 + Math.random() * 0.3, pan: pan + (Math.random() - 0.5) * 0.6 });
    for (let i = 0; i < 60; i++) senbonTink(at + Math.random() * 2.2, 2400 + Math.random() * 4500, 0.035 * lv, pan + (Math.random() - 0.5), mix);
  }
  function shinraEndSound(at, cancelled) {
    shinraStopLoop(at, cancelled ? 0.15 : 0.45);
    if (cancelled) {
      const e = G(0.0001);
      const f = F('lowpass', 900, 0.8);
      env(f.frequency, at, [[0, 900], [0.24, 180]], true);
      env(e.gain, at, [[0, 0.0001], [0.02, 0.18], [0.28, 0.0001]], true);
      send(chain(noise('pink', at, at + 0.32), f, e, P(0)), { air: 0.25 });
    }
  }
  // ---- 王之财宝（Gate of Babylon）+ 乖离剑·Ea 原创合成音效（零复用旧技能）----
  const sClamp = (v, a, b) => Math.max(a, Math.min(b, v));
  let babylonLoop = null;
  function babylonStopLoop(at, fade = 0.22) {
    if (!babylonLoop) return;
    const g = babylonLoop; babylonLoop = null;
    try { g.bus.gain.cancelScheduledValues(at); g.bus.gain.setTargetAtTime(0.0001, at, Math.max(0.02, fade * 0.35)); } catch (e) {}
    setTimeout(() => { for (const n of g.nodes) { try { n.stop?.(); } catch (e) {} try { n.disconnect?.(); } catch (e) {} } }, Math.round((fade + 0.3) * 1000));
  }
  function babylonOpenSound(at, o) {
    const h = hear(o?.p ?? eye), pan = (h?.pan ?? 0) * 0.45;
    // Crystalline golden chime arpeggio + liquid dimensional ripple shimmer
    const notes = [587.33, 880, 1174.66, 1479.98, 1760];
    notes.forEach((f, idx) => {
      const st = at + idx * 0.042;
      const osc = O('triangle', f), o2 = O('sine', f * 2.01), g = G(0.0001);
      env(g.gain, st, [[0, 0.0001], [0.012, 0.12 - idx * 0.012], [0.55, 0.0001]], true);
      send(chain(osc, g, P(pan + (idx - 2) * 0.2)), { air: 0.72, hills: 0.18 });
      send(chain(o2, G(0.32), g), { air: 0.65 });
      osc.start(st); osc.stop(st + 0.62);
      o2.start(st); o2.stop(st + 0.62);
    });
    const bp = F('bandpass', 1400, 3.2), ng = G(0.0001);
    env(bp.frequency, at, [[0, 620], [0.32, 3400], [0.68, 1100]], true);
    env(ng.gain, at, [[0, 0.0001], [0.08, 0.18], [0.7, 0.0001]], true);
    send(chain(noise('pink', at, at + 0.75), bp, ng, P(pan)), { air: 0.6 });
  }
  let babylonFireLast = 0;
  function babylonFireSound(at, o) {
    if (at - babylonFireLast < 0.055) return;
    babylonFireLast = at;
    const h = hear(o?.p ?? eye), pan = sClamp((h?.pan ?? 0) + (Math.random() - 0.5) * 0.7, -0.85, 0.85);
    const pitch = 0.86 + Math.random() * 0.34;
    // Crisp metallic blade unsheathe ring + supersonic whip
    const blade = O('sine', 2100 * pitch), harm = O('triangle', 3240 * pitch), bg = G(0.0001);
    env(blade.frequency, at, [[0, 2100 * pitch], [0.16, 1380 * pitch]], true);
    env(bg.gain, at, [[0, 0.0001], [0.006, 0.11], [0.18, 0.0001]], true);
    send(chain(blade, bg, P(pan)), { air: 0.48 });
    send(chain(harm, G(0.38), bg), { air: 0.42 });
    blade.start(at); blade.stop(at + 0.2);
    harm.start(at); harm.stop(at + 0.2);
    const whip = F('bandpass', 2400 * pitch, 2.2), wg = G(0.0001);
    env(whip.frequency, at, [[0, 3600 * pitch], [0.16, 520]], true);
    env(wg.gain, at, [[0, 0.0001], [0.015, 0.16], [0.18, 0.0001]], true);
    send(chain(noise('white', at, at + 0.22), whip, wg, P(pan)), { air: 0.35 });
  }
  let babylonImpactLast = 0;
  function babylonImpactSound(at, o) {
    if (at - babylonImpactLast < 0.07) return;
    babylonImpactLast = at;
    const h = hear(o?.p ?? eye), near = h?.near ?? 0.75, pan = (h?.pan ?? 0) * 0.75;
    const sub = O('sine', 96 + Math.random() * 24), sg = G(0.0001);
    env(sub.frequency, at, [[0, 110], [0.22, 34]], true);
    env(sg.gain, at, [[0, 0.0001], [0.01, 0.32 * near], [0.28, 0.0001]], true);
    send(chain(sub, sg, shaper(1.3), P(pan)), { air: 0.35, hills: 0.22 });
    sub.start(at); sub.stop(at + 0.32);
    const clang = O('triangle', 1240 + Math.random() * 520), cg = G(0.0001);
    env(cg.gain, at, [[0, 0.0001], [0.005, 0.1 * near], [0.22, 0.0001]], true);
    send(chain(clang, cg, P(pan)), { air: 0.48 });
    clang.start(at); clang.stop(at + 0.25);
  }
  function babylonEaChargeSound(at, o) {
    babylonStopLoop(at, 0.08);
    const bus = G(0.0001), nodes = [];
    // Counter-rotating crimson turbine hum (beating dual sawtooth + lowpass)
    const o1 = O('sawtooth', 62), o2 = O('sawtooth', 65.5), lp = F('lowpass', 380, 2.4);
    env(o1.frequency, at, [[0, 62], [1.15, 118]], true);
    env(o2.frequency, at, [[0, 65.5], [1.15, 127]], true);
    env(lp.frequency, at, [[0, 320], [1.15, 1650]], true);
    chain(o1, G(0.26), lp); chain(o2, G(0.24), lp); chain(lp, bus);
    o1.start(at); o2.start(at); nodes.push(o1, o2, lp);
    const wind = noise('pink', at), bp = F('bandpass', 520, 1.8);
    env(bp.frequency, at, [[0, 420], [1.15, 2800]], true);
    chain(wind, bp, G(0.24), bus); nodes.push(wind, bp);
    env(bus.gain, at, [[0, 0.0001], [0.18, 0.32], [1.15, 0.62]], true);
    send(bus, { air: 0.55, hills: 0.25 });
    babylonLoop = { bus, nodes };
  }
  function babylonEaFireSound(at, o) {
    babylonStopLoop(at, 0.06);
    const h = hear(o?.p ?? eye), pan = (h?.pan ?? 0) * 0.4;
    duck(at, 0.22, 0.45);
    const sub = O('sine', 76), subG = G(0.0001);
    env(sub.frequency, at, [[0, 76], [0.22, 32], [1.6, 22]], true);
    env(subG.gain, at, [[0, 0.0001], [0.025, 0.75], [1.65, 0.0001]], true);
    send(chain(sub, subG, shaper(1.8), P(pan)), { air: 0.45, hills: 0.42 });
    sub.start(at); sub.stop(at + 1.72);
    // Tearing crimson spatial roar
    const tear = noise('brown', at, at + 1.85), lp = F('lowpass', 1400, 1.6), tg = G(0.0001);
    env(lp.frequency, at, [[0, 2200], [0.55, 920], [1.75, 180]], true);
    env(tg.gain, at, [[0, 0.0001], [0.03, 0.65], [1.2, 0.32], [1.8, 0.0001]], true);
    send(chain(tear, lp, shaper(1.4), tg, P(pan)), { air: 0.52, hills: 0.45 });
    const shriek = O('sawtooth', 440), shF = F('bandpass', 1100, 3.0), shG = G(0.0001);
    env(shriek.frequency, at, [[0, 620], [1.4, 190]], true);
    env(shG.gain, at, [[0, 0.0001], [0.04, 0.22], [1.45, 0.0001]], true);
    send(chain(shriek, shF, shG, P(pan)), { air: 0.68 });
    shriek.start(at); shriek.stop(at + 1.5);
  }
  function babylonCloseSound(at) {
    babylonStopLoop(at, 0.16);
    const osc = O('sine', 1174.66), g = G(0.0001);
    env(osc.frequency, at, [[0, 1174.66], [0.32, 587.33]], true);
    env(g.gain, at, [[0, 0.0001], [0.015, 0.09], [0.34, 0.0001]], true);
    send(chain(osc, g, P(0)), { air: 0.58 });
    osc.start(at); osc.stop(at + 0.38);
  }
  // ---- 次元斩·绝（Judgement Cut End）原创合成音效（阎魔刀金属斩裂 + 静默收刀「咔哒」+ 空间碎镜爆裂）----
  let jceLoop = null;
  function jceStopLoop(at, fade = 0.12) {
    if (!jceLoop) return;
    const g = jceLoop; jceLoop = null;
    try { g.bus.gain.cancelScheduledValues(at); g.bus.gain.setTargetAtTime(0.0001, at, Math.max(0.015, fade * 0.35)); } catch (e) {}
    setTimeout(() => { for (const n of g.nodes) { try { n.stop?.(); } catch (e) {} try { n.disconnect?.(); } catch (e) {} } }, Math.round((fade + 0.25) * 1000));
  }
  function jceGatherSound(at) {
    jceStopLoop(at, 0.06);
    const bus = G(0.0001), nodes = [];
    // Icy resonant katana steel hum + sub-bass tension breath
    const steel = O('sine', 660), steel2 = O('sine', 1324), sub = O('sine', 52);
    env(steel.frequency, at, [[0, 620], [1.18, 980]], true);
    env(steel2.frequency, at, [[0, 1245], [1.18, 1970]], true);
    chain(steel, G(0.11), bus); chain(steel2, G(0.055), bus); chain(sub, G(0.24), bus);
    steel.start(at); steel2.start(at); sub.start(at);
    nodes.push(steel, steel2, sub);
    const air = noise('white', at), bp = F('bandpass', 1800, 4.2);
    env(bp.frequency, at, [[0, 1200], [1.18, 4800]], true);
    chain(air, bp, G(0.14), bus); nodes.push(air, bp);
    env(bus.gain, at, [[0, 0.0001], [0.16, 0.28], [1.18, 0.56]], true);
    send(bus, { air: 0.7, hills: 0.15 });
    jceLoop = { bus, nodes };
  }
  function jceQuickCutSound(at, o) {
    jceStopLoop(at, 0.05);
    const h = hear(o?.p ?? eye), pan = (h?.pan ?? 0) * 0.65;
    for (let i = 0; i < 4; i++) {
      const st = at + i * 0.05;
      const bp = F('bandpass', 4200 - i * 420, 4.5), g = G(0.0001);
      env(bp.frequency, st, [[0, 5600], [0.09, 1200]], true);
      env(g.gain, st, [[0, 0.0001], [0.004, 0.24], [0.11, 0.0001]], true);
      send(chain(noise('white', st, st + 0.13), bp, g, P(pan + (i - 1.5) * 0.3)), { air: 0.55 });
    }
    const popAt = at + 0.26;
    const sub = O('sine', 84), sg = G(0.0001);
    env(sub.frequency, popAt, [[0, 84], [0.32, 26]], true);
    env(sg.gain, popAt, [[0, 0.0001], [0.01, 0.52], [0.35, 0.0001]], true);
    send(chain(sub, sg, shaper(1.5), P(pan)), { air: 0.45, hills: 0.28 });
    sub.start(popAt); sub.stop(popAt + 0.38);
  }
  function jceSlashBurstSound(at, o) {
    jceStopLoop(at, 0.05);
    const idx = o?.idx ?? 0;
    // Rapid ultra-sharp Yamato steel-slice + glass-tear whips across stereo field!
    for (let k = 0; k < 3; k++) {
      const st = at + k * 0.052;
      const pan = sClamp(((idx * 3 + k) % 2 === 0 ? -1 : 1) * (0.35 + 0.5 * Math.random()), -0.9, 0.9);
      const baseF = 2400 + Math.random() * 2800;
      const whip = F('bandpass', baseF, 5.2), wg = G(0.0001);
      env(whip.frequency, st, [[0, baseF * 1.6], [0.085, baseF * 0.28]], true);
      env(wg.gain, st, [[0, 0.0001], [0.004, 0.24], [0.105, 0.0001]], true);
      send(chain(noise('white', st, st + 0.12), whip, wg, P(pan)), { air: 0.58 });
      const steel = O('triangle', baseF * 0.72), sg = G(0.0001);
      env(steel.frequency, st, [[0, baseF * 0.88], [0.11, baseF * 0.45]], true);
      env(sg.gain, st, [[0, 0.0001], [0.003, 0.095], [0.12, 0.0001]], true);
      send(chain(steel, sg, P(pan)), { air: 0.65 });
      steel.start(st); steel.stop(st + 0.14);
    }
  }
  function jceSheathSound(at) {
    // Iconic razor-crisp metallic Yamato "CLICK" cutting through dead silence!
    duck(at, 0.14, 0.22);
    const freqs = [3120, 6780, 4890];
    freqs.forEach((f, i) => {
      const st = at + i * 0.011;
      const osc = O('sine', f), g = G(0.0001);
      env(g.gain, st, [[0, 0.0001], [0.0015, i === 0 ? 0.34 : 0.22], [0.075, 0.0001]], true);
      send(chain(osc, g, P(0)), { air: 0.42 });
      osc.start(st); osc.stop(st + 0.09);
    });
    const clack = F('highpass', 2600, 1.4), cg = G(0.0001);
    env(cg.gain, at, [[0, 0.0001], [0.002, 0.38], [0.045, 0.0001]], true);
    send(chain(noise('white', at, at + 0.06), clack, cg, P(0)), { air: 0.35 });
  }
  function jceShatterSound(at, o) {
    const h = hear(o?.p ?? eye), pan = (h?.pan ?? 0) * 0.4;
    duck(at, 0.25, 0.52);
    // Monstrous sub-bass spatial implosion-explosion
    const sub = O('sine', 82), sg = G(0.0001);
    env(sub.frequency, at, [[0, 82], [0.18, 30], [1.4, 21]], true);
    env(sg.gain, at, [[0, 0.0001], [0.018, 0.88], [1.5, 0.0001]], true);
    send(chain(sub, sg, shaper(1.9), P(pan)), { air: 0.5, hills: 0.48 });
    sub.start(at); sub.stop(at + 1.56);
    // Cascading shattered spatial glass chimes
    const glass = [2480, 3160, 3890, 4620, 5410, 6240, 2890, 4180];
    glass.forEach((f, i) => {
      const st = at + 0.01 + i * 0.032;
      const osc = O('sine', f), o2 = O('triangle', f * 1.414), g = G(0.0001);
      const p = sClamp(((i % 2 === 0 ? -1 : 1) * (0.25 + 0.6 * (i / glass.length))), -0.85, 0.85);
      env(g.gain, st, [[0, 0.0001], [0.004, 0.16], [0.42, 0.0001]], true);
      send(chain(osc, g, P(p)), { air: 0.76 });
      send(chain(o2, G(0.45), g), { air: 0.7 });
      osc.start(st); osc.stop(st + 0.46);
      o2.start(st); o2.stop(st + 0.46);
    });
    // Thunderous spatial glass burst + rubble roar
    const burst = noise('white', at, at + 1.3), hp = F('bandpass', 3200, 0.9), bg = G(0.0001);
    env(hp.frequency, at, [[0, 5200], [1.1, 780]], true);
    env(bg.gain, at, [[0, 0.0001], [0.015, 0.56], [1.25, 0.0001]], true);
    send(chain(burst, hp, bg, P(pan)), { air: 0.62, hills: 0.35 });
    const rumble = noise('brown', at, at + 1.9), lp = F('lowpass', 320, 0.9), rg = G(0.0001);
    env(rg.gain, at, [[0, 0.0001], [0.08, 0.55], [1.85, 0.0001]], true);
    send(chain(rumble, lp, rg, P(pan)), { air: 0.4, hills: 0.42 });
  }
  function jceEndSound(at, cancelled) {
    jceStopLoop(at, cancelled ? 0.08 : 0.3);
  }
  // ---- 完全体·须佐能乎 + 因陀罗之矢 原创合成音效（零复用旧技能）----
  let susanooLoop = null;
  function susanooStopLoop(at, fade = 0.25) {
    if (!susanooLoop) return;
    const g = susanooLoop; susanooLoop = null;
    try { g.bus.gain.cancelScheduledValues(at); g.bus.gain.setTargetAtTime(0.0001, at, Math.max(0.02, fade * 0.35)); } catch (e) {}
    setTimeout(() => { for (const n of g.nodes) { try { n.stop?.(); } catch (e) {} try { n.disconnect?.(); } catch (e) {} } }, Math.round((fade + 0.3) * 1000));
  }
  function susanooAwakenSound(at, o) {
    susanooStopLoop(at, 0.08);
    const h = hear(o?.p ?? eye), pan = (h?.pan ?? 0) * 0.35;
    duck(at, 0.16, 0.36);
    // Colossal chakra ignition sub-surge + crystalline samurai harmonic chord
    const sub = O('sine', 44), sg = G(0.0001);
    env(sub.frequency, at, [[0, 44], [0.42, 72], [1.15, 36]], true);
    env(sg.gain, at, [[0, 0.0001], [0.06, 0.65], [1.2, 0.0001]], true);
    send(chain(sub, sg, shaper(1.6), P(pan)), { air: 0.45, hills: 0.4 });
    sub.start(at); sub.stop(at + 1.28);
    const chord = [110, 164.81, 246.94, 329.63, 440];
    chord.forEach((f, idx) => {
      const st = at + idx * 0.055;
      const osc = O('sawtooth', f), lp = F('lowpass', 1400, 1.5), g = G(0.0001);
      env(lp.frequency, st, [[0, 480], [0.45, 2400], [1.1, 680]], true);
      env(g.gain, st, [[0, 0.0001], [0.08, 0.14], [1.15, 0.0001]], true);
      send(chain(osc, lp, g, P(pan + (idx - 2) * 0.22)), { air: 0.72, hills: 0.28 });
      osc.start(st); osc.stop(st + 1.25);
    });
    const roar = noise('brown', at, at + 1.3), bp = F('bandpass', 320, 1.1), rg = G(0.0001);
    env(bp.frequency, at, [[0, 240], [0.55, 1600], [1.2, 360]], true);
    env(rg.gain, at, [[0, 0.0001], [0.1, 0.42], [1.25, 0.0001]], true);
    send(chain(roar, bp, rg, P(pan)), { air: 0.55, hills: 0.35 });
  }
  function susanooUnfoldSound(at) {
    for (const side of [-1, 1]) {
      const wind = noise('pink', at, at + .68), filter = F('bandpass', 960, .84), gain = G(.0001);
      env(filter.frequency, at, [[0, 1580], [.17, 440], [.65, 115]], true);
      env(gain.gain, at, [[0, .0001], [.026, .29], [.63, .0001]], true);
      send(chain(wind, filter, gain, P(side * .76)), { air: .53, hills: .22 });
    }
    const thud = O('sine', 87), gain = G(.0001);
    env(thud.frequency, at, [[0, 87], [.15, 43], [.67, 29]], true);
    env(gain.gain, at, [[0, .0001], [.02, .47], [.67, .0001]], true);
    send(chain(thud, gain), { hills: .21 });
    thud.start(at); thud.stop(at + .71);
  }
  function susanooSlashSound(at, o) {
    const combo = o?.combo ?? 0;
    const pitch = combo === 0 ? 1.0 : combo === 1 ? 1.16 : 0.84;
    const pan = combo === 0 ? -0.3 : combo === 1 ? 0.3 : 0;
    // Colossal 15m chakra greatsword air-cleave + violet plasma steel ring
    const whoosh = noise('pink', at, at + 0.52), bp = F('bandpass', 620 * pitch, 1.3), wg = G(0.0001);
    env(bp.frequency, at, [[0, 1800 * pitch], [0.14, 340 * pitch], [0.48, 140]], true);
    env(wg.gain, at, [[0, 0.0001], [0.035, 0.54], [0.5, 0.0001]], true);
    send(chain(whoosh, bp, shaper(1.35), wg, P(pan)), { air: 0.55, hills: 0.3 });
    const ring = O('triangle', 920 * pitch), harm = O('sine', 1480 * pitch), rg = G(0.0001);
    env(ring.frequency, at, [[0, 1120 * pitch], [0.35, 420 * pitch]], true);
    env(rg.gain, at, [[0, 0.0001], [0.012, 0.18], [0.38, 0.0001]], true);
    send(chain(ring, rg, P(pan)), { air: 0.65 });
    send(chain(harm, G(0.35), rg), { air: 0.55 });
    ring.start(at); ring.stop(at + 0.42);
    harm.start(at); harm.stop(at + 0.42);
  }
  function susanooWaveHitSound(at, o) {
    const h = hear(o?.p ?? eye), near = h?.near ?? 0.8, pan = (h?.pan ?? 0) * 0.65;
    const sub = O('sine', 78), sg = G(0.0001);
    env(sub.frequency, at, [[0, 86], [0.32, 28]], true);
    env(sg.gain, at, [[0, 0.0001], [0.015, 0.56 * near], [0.38, 0.0001]], true);
    send(chain(sub, sg, shaper(1.5), P(pan)), { air: 0.42, hills: 0.35 });
    sub.start(at); sub.stop(at + 0.42);
  }
  function susanooIndraChargeSound(at) {
    susanooStopLoop(at, 0.06);
    const bus = G(0.0001), nodes = [];
    const o1 = O('sawtooth', 220), o2 = O('sine', 330), bp = F('bandpass', 640, 2.8);
    env(o1.frequency, at, [[0, 220], [1.05, 980]], true);
    env(o2.frequency, at, [[0, 330], [1.05, 1480]], true);
    env(bp.frequency, at, [[0, 640], [1.05, 3600]], true);
    chain(o1, G(0.16), bp); chain(o2, G(0.14), bp); chain(bp, bus);
    o1.start(at); o2.start(at); nodes.push(o1, o2, bp);
    const crack = noise('white', at), hp = F('bandpass', 3200, 3.6);
    env(hp.frequency, at, [[0, 2200], [1.05, 5800]], true);
    chain(crack, hp, G(0.18), bus); nodes.push(crack, hp);
    env(bus.gain, at, [[0, 0.0001], [0.14, 0.34], [1.05, 0.65]], true);
    send(bus, { air: 0.68, hills: 0.22 });
    susanooLoop = { bus, nodes };
  }
  function susanooIndraFireSound(at, o) {
    susanooStopLoop(at, 0.04);
    const h = hear(o?.p ?? eye), pan = (h?.pan ?? 0) * 0.4;
    // Thunderous bowstring twang + supersonic plasma spear tear
    const twang = O('triangle', 540), tg = G(0.0001);
    env(twang.frequency, at, [[0, 680], [0.08, 190], [0.42, 95]], true);
    env(tg.gain, at, [[0, 0.0001], [0.005, 0.48], [0.46, 0.0001]], true);
    send(chain(twang, tg, shaper(1.5), P(pan)), { air: 0.62, hills: 0.28 });
    twang.start(at); twang.stop(at + 0.5);
    const zip = noise('white', at, at + 0.45), bp = F('bandpass', 4200, 2.5), zg = G(0.0001);
    env(bp.frequency, at, [[0, 6200], [0.4, 920]], true);
    env(zg.gain, at, [[0, 0.0001], [0.008, 0.44], [0.42, 0.0001]], true);
    send(chain(zip, bp, zg, P(pan)), { air: 0.58 });
  }
  function susanooIndraBoomSound(at, o) {
    susanooStopLoop(at, 0.05);
    const h = hear(o?.p ?? eye), pan = (h?.pan ?? 0) * 0.45;
    duck(at, 0.25, 0.55);
    // Stage 1: blinding electric crack
    const crack = noise('white', at, at + 0.55), hp = F('highpass', 1800, 1.1), cg = G(0.0001);
    env(cg.gain, at, [[0, 0.0001], [0.006, 0.68], [0.5, 0.0001]], true);
    send(chain(crack, hp, cg, P(pan)), { air: 0.65, hills: 0.32 });
    // Stage 2: colossal Indra lightning-nuke sub drop + rolling thunder
    const sub = O('sine', 92), sg = G(0.0001);
    env(sub.frequency, at, [[0, 92], [0.22, 34], [1.7, 22]], true);
    env(sg.gain, at, [[0, 0.0001], [0.02, 0.92], [1.8, 0.0001]], true);
    send(chain(sub, sg, shaper(1.95), P(pan)), { air: 0.52, hills: 0.5 });
    sub.start(at); sub.stop(at + 1.88);
    const thunder = noise('brown', at + 0.04, at + 2.3), lp = F('lowpass', 420, 0.9), lg = G(0.0001);
    env(lp.frequency, at + 0.04, [[0, 720], [1.8, 120]], true);
    env(lg.gain, at + 0.04, [[0, 0.0001], [0.08, 0.62], [2.2, 0.0001]], true);
    send(chain(thunder, lp, lg, P(pan)), { air: 0.45, hills: 0.48 });
  }
  function susanooDismissSound(at) {
    susanooStopLoop(at, 0.18);
    const osc = O('sine', 440), g = G(0.0001);
    env(osc.frequency, at, [[0, 440], [0.42, 165]], true);
    env(g.gain, at, [[0, 0.0001], [0.02, 0.12], [0.45, 0.0001]], true);
    send(chain(osc, g, P(0)), { air: 0.6 });
    osc.start(at); osc.stop(at + 0.48);
  }
  // === Domain Expansion Remake: Bespoke Web Audio for Malevolent Shrine (伏魔御厨子) & Unlimited Void (无量空处) ===
  let domainLoop = null;
  function domainStopLoop(at, fade = 0.18) {
    if (!domainLoop) return;
    const lp = domainLoop; domainLoop = null;
    try {
      lp.bus.gain.cancelScheduledValues(at);
      lp.bus.gain.setValueAtTime(Math.max(0.0001, lp.bus.gain.value || 0.0001), at);
      lp.bus.gain.exponentialRampToValueAtTime(0.0001, at + fade);
      for (const n of lp.nodes) { try { n.stop?.(at + fade + 0.05); } catch (e) {} }
    } catch (e) {}
  }
  function domainCueSound(at, o = {}) {
    const what = o.what;
    const isVoid = o.kind === 'void' || o.kind === 'cloth';
    const h = hear(o.p ?? eye), near = h?.near ?? 0.9, pan = (h?.pan ?? 0) * 0.5;
    if (what === 'gather') {
      domainStopLoop(at, 0.08);
      if (isVoid) {
        // Crystalline harmonic glass chime + vacuum pull
        const freqs = [528, 792, 1188];
        for (let i = 0; i < freqs.length; i++) {
          const osc = O('sine', freqs[i]), g = G(0.0001);
          env(osc.frequency, at, [[0, freqs[i] * 0.92], [0.95, freqs[i] * 1.06]], true);
          env(g.gain, at, [[0, 0.0001], [0.18, 0.11 / (i + 1)], [0.98, 0.0001]], true);
          send(chain(osc, g, P((i - 1) * 0.25)), { air: 0.78 });
          osc.start(at); osc.stop(at + 1.02);
        }
        const vac = noise('pink', at, at + 1.0), bp = F('bandpass', 420, 2.2), vg = G(0.0001);
        env(bp.frequency, at, [[0, 320], [0.95, 2200]], true);
        env(vg.gain, at, [[0, 0.0001], [0.3, 0.16], [0.96, 0.0001]], true);
        send(chain(vac, bp, vg, P(0)), { air: 0.65 });
      } else {
        // Ominous low temple bronze bell + demonic bass pulse
        const bell = [110, 166, 294];
        for (let i = 0; i < bell.length; i++) {
          const osc = O(i === 0 ? 'triangle' : 'sine', bell[i]), g = G(0.0001);
          env(osc.frequency, at, [[0, bell[i]], [0.95, bell[i] * 0.96]], true);
          env(g.gain, at, [[0, 0.0001], [0.06, 0.22 / (i + 1)], [1.0, 0.0001]], true);
          send(chain(osc, g, P(pan)), { air: 0.55, hills: 0.28 });
          osc.start(at); osc.stop(at + 1.05);
        }
        const sub = O('sawtooth', 54), lp = F('lowpass', 180, 1.4), sg = G(0.0001);
        env(sg.gain, at, [[0, 0.0001], [0.25, 0.28], [0.98, 0.0001]], true);
        send(chain(sub, lp, sg, P(0)), { air: 0.35 });
        sub.start(at); sub.stop(at + 1.02);
      }
      return;
    }
    if (what === 'expand') {
      domainStopLoop(at, 0.06);
      if (isVoid) {
        // Iconic dead-silent vacuum beat → cosmic crystalline infinity chord & serene sub-floor
        duck(at, 0.14, 0.72);
        const dropAt = at + 0.14;
        const sub = O('sine', 64), sg = G(0.0001);
        env(sub.frequency, dropAt, [[0, 64], [0.65, 36]], true);
        env(sg.gain, dropAt, [[0, 0.0001], [0.04, 0.72], [2.4, 0.0001]], true);
        send(chain(sub, sg, P(0)), { air: 0.72, hills: 0.32 });
        sub.start(dropAt); sub.stop(dropAt + 2.5);
        // Sustained ethereal cosmic infinity pad (stopped on end/none)
        const bus = G(0.0001), nodes = [];
        for (const [hz, vol, pOff] of [[264, 0.075, -0.35], [396, 0.065, 0.35], [528, 0.055, -0.15], [792, 0.04, 0.2]]) {
          const osc = O('sine', hz), g = G(vol);
          chain(osc, g, P(pOff), bus);
          osc.start(dropAt); nodes.push(osc);
        }
        env(bus.gain, dropAt, [[0, 0.0001], [0.45, 0.55], [7.8, 0.42]], true);
        send(bus, { air: 0.88, hills: 0.25 });
        domainLoop = { bus, nodes };
      } else {
        // Colossal Malevolent Shrine temple gong + demonic sub-boom + crimson gale
        duck(at, 0.12, 0.55);
        const sub = O('sine', 78), sg = G(0.0001);
        env(sub.frequency, at, [[0, 78], [0.28, 28], [1.4, 22]], true);
        env(sg.gain, at, [[0, 0.0001], [0.018, 0.88], [1.5, 0.0001]], true);
        send(chain(sub, sg, shaper(1.85), P(0)), { air: 0.5, hills: 0.48 });
        sub.start(at); sub.stop(at + 1.56);
        for (const [hz, vol] of [[146, 0.36], [220, 0.24], [388, 0.18], [582, 0.12]]) {
          const gong = O('triangle', hz), gg = G(0.0001);
          env(gong.frequency, at, [[0, hz * 1.02], [2.1, hz * 0.985]], true);
          env(gg.gain, at, [[0, 0.0001], [0.01, vol], [2.1, 0.0001]], true);
          send(chain(gong, gg, P(pan)), { air: 0.72, hills: 0.4 });
          gong.start(at); gong.stop(at + 2.2);
        }
        // Dark eerie shrine wind loop
        const bus = G(0.0001), nodes = [];
        const gale = noise('brown', at), bp = F('bandpass', 240, 1.8);
        chain(gale, bp, G(0.26), bus); nodes.push(gale, bp);
        env(bus.gain, at, [[0, 0.0001], [0.35, 0.45], [7.8, 0.36]], true);
        send(bus, { air: 0.52, hills: 0.3 });
        domainLoop = { bus, nodes };
      }
      return;
    }
    if (what === 'cut' || what === 'hit') {
      const pitch = 0.82 + Math.random() * 0.48;
      const sp = (Math.random() - 0.5) * 1.4;
      const sw = noise('white', at, at + 0.16), bp = F('bandpass', 3400 * pitch, 3.2), sg = G(0.0001);
      env(bp.frequency, at, [[0, 5200 * pitch], [0.14, 1400 * pitch]], true);
      env(sg.gain, at, [[0, 0.0001], [0.004, (what === 'hit' ? 0.34 : 0.2) * near], [0.15, 0.0001]], true);
      send(chain(sw, bp, sg, P(sp)), { air: 0.55 });
      if (what === 'hit') {
        const ping = O('triangle', 1180 * pitch), pg = G(0.0001);
        env(ping.frequency, at, [[0, 1480 * pitch], [0.18, 620 * pitch]], true);
        env(pg.gain, at, [[0, 0.0001], [0.004, 0.22 * near], [0.2, 0.0001]], true);
        send(chain(ping, pg, P(sp)), { air: 0.6 });
        ping.start(at); ping.stop(at + 0.22);
      }
      return;
    }
    if (what === 'fuga') {
      // Climax Malevolent Shrine Furnace (灶·开) crimson flame pillar burst!
      duck(at, 0.16, 0.5);
      const sub = O('sine', 86), sg = G(0.0001);
      env(sub.frequency, at, [[0, 86], [0.26, 30], [1.35, 22]], true);
      env(sg.gain, at, [[0, 0.0001], [0.015, 0.9], [1.45, 0.0001]], true);
      send(chain(sub, sg, shaper(1.9), P(0)), { air: 0.55, hills: 0.45 });
      sub.start(at); sub.stop(at + 1.5);
      const roar = noise('brown', at, at + 1.65), lp = F('lowpass', 920, 1.1), rg = G(0.0001);
      env(lp.frequency, at, [[0, 1800], [1.45, 240]], true);
      env(rg.gain, at, [[0, 0.0001], [0.05, 0.72], [1.6, 0.0001]], true);
      send(chain(roar, lp, rg, P(0)), { air: 0.58, hills: 0.42 });
      return;
    }
    if (what === 'end') {
      domainStopLoop(at, 0.12);
      if (isVoid) {
        // Crystalline glass-shatter cascade + spatial crush sub-drop!
        duck(at, 0.18, 0.58);
        const sub = O('sine', 76), sg = G(0.0001);
        env(sub.frequency, at, [[0, 76], [0.22, 26], [1.3, 19]], true);
        env(sg.gain, at, [[0, 0.0001], [0.012, 0.86], [1.35, 0.0001]], true);
        send(chain(sub, sg, shaper(1.75), P(0)), { air: 0.55, hills: 0.45 });
        sub.start(at); sub.stop(at + 1.4);
        const sh = noise('white', at, at + 0.65), hp = F('highpass', 2400, 1.2), hg = G(0.0001);
        env(hg.gain, at, [[0, 0.0001], [0.008, 0.58], [0.6, 0.0001]], true);
        send(chain(sh, hp, hg, P(0)), { air: 0.78 });
        for (let i = 0; i < 6; i++) {
          const t0 = at + i * 0.032;
          const hz = 1650 + i * 340 + Math.random() * 220;
          const gl = O('sine', hz), gg = G(0.0001);
          env(gg.gain, t0, [[0, 0.0001], [0.005, 0.14], [0.34, 0.0001]], true);
          send(chain(gl, gg, P((i - 2.5) * 0.3)), { air: 0.85 });
          gl.start(t0); gl.stop(t0 + 0.38);
        }
      } else {
        // Heavy stone shrine collapse rumble
        const rum = noise('brown', at, at + 1.2), lp = F('lowpass', 320, 1.0), rg = G(0.0001);
        env(rg.gain, at, [[0, 0.0001], [0.04, 0.52], [1.15, 0.0001]], true);
        send(chain(rum, lp, rg, P(0)), { air: 0.42, hills: 0.4 });
      }
      return;
    }
    // Cancel / none
    domainStopLoop(at, 0.12);
    const osc = O('sine', 320), g = G(0.0001);
    env(osc.frequency, at, [[0, 320], [0.22, 160]], true);
    env(g.gain, at, [[0, 0.0001], [0.015, 0.09], [0.24, 0.0001]], true);
    send(chain(osc, g, P(0)), { air: 0.5 });
    osc.start(at); osc.stop(at + 0.26);
  }
  // A dry, very short attack over a long torn-stone tail. The two fronts
  // leave the centre together and reach the sides slightly out of sync.
  let quakeVoice;
  function fadeQuake(now) {
    if (!quakeVoice) return;
    const {source, bus} = quakeVoice;
    env(bus.gain, now, [[0,1],[.036,0]]);
    source.stop(now+.04);
    quakeVoice=null;
  }
  function quakeSample(now, name, options) {
    const bus=G(1);
    bus.connect(head);
    const source=play(name,{at:now,to:bus,...options});
    quakeVoice={source,bus};
    source.onended=()=>{
      bus.disconnect();
      if(quakeVoice?.source===source) quakeVoice=null;
    };
  }
  function quakeSound(now, release, charge, slam) {
    fadeQuake(now);
    const strength=release ? .8+.2*charge : .55;
    function fracture(delay,seconds,lo,hi,gain,pan,q=.76,attack=.001){
      const at=now+delay, band=F('bandpass',lo,q), amp=G(0);
      env(band.frequency,at,[[0,lo],[seconds,hi]],true);
      env(amp.gain,at,[[0,.0001],[attack,gain*strength],[seconds*.41,gain*.32*strength],[seconds,.0001]],true);
      chain(noise('white',at,at+seconds+.01),band,amp,P(pan),head);
    }
    function pressure(delay,top,bottom,seconds,level){
      const at=now+delay, wave=O('sine',top), amp=G(0);
      env(wave.frequency,at,[[0,top],[.043,bottom*1.64],[seconds,bottom]],true);
      env(amp.gain,at,[[0,.0001],[.004,level*strength],[seconds*.36,level*.48*strength],[seconds,.0001]],true);
      chain(wave,amp,head);
      wave.start(at);wave.stop(at+seconds+.02);
    }
    if(!release){
      // The long take opens with a resonant wind-up. Cut before the rubble at 1.35s.
      if(buffers['quake-ground']){
        quakeSample(now,'quake-ground',{from:.48,gain:1.26,shape:[[0,1],[.65,.94],[.84,.0001]]});
        quakeVoice.source.stop(now+.85);
        return;
      }
      fracture(0,.21,180,880,1.55,0,1,.06);
      for(const side of [-1,1]){
        fracture(.13+side*.022,.12,3600,760,1.02,side*.48,1.5);
        fracture(.15,.23,740,137,.98,side*.51);
      }
      pressure(.14,146,49,.31,.57);
      return;
    }
    duck(now,.17,.62);
    if(slam && buffers['quake-ground']){
      quakeSample(now,'quake-ground',{from:1.34,gain:1.94*strength,
        shape:[[0,.02],[.008,1],[1.34,1],[2.75,.43],[4.36,.0001]]});
      pressure(0,176,36,.71,.77);
      return;
    }
    if(!slam && buffers['quake-air']){
      quakeSample(now,'quake-air',{from:.094,gain:.91*strength,
        shape:[[0,1],[1.34,1],[1.48,.0001]]});
      pressure(.09,186,42,.74,.49);
      return;
    }
    if(slam){
      pressure(0,192,36,.78,1.45);
      pressure(.014,313,76,.31,.74);
      fracture(0,.14,2380,183,3.3,0);
      fracture(.018,1.58,248,48,4.7,0);
      for(let i=0;i<9;i++){
        const time=.045+i*.064, pan=(i%2?1:-1)*(.16+i*.083);
        fracture(time,.12,1860-i*125,223,1.68,pan);
        fracture(time+.015,.56,420,66,1.96,pan,.81,.014);
      }
      return;
    }
    // Initial snap, a short gap, then the mass of the two plates moving.
    fracture(0,.062,4600,690,1.75,0);
    // Short inharmonic overtones spread from the first split to both hands.
    for(const [i,hz] of [976,1520,2227,3510,2683,1250,4310,1803].entries()){
      const at=now+.012+i*.023, tone=O('sine',hz), amp=G(0);
      env(tone.frequency,at,[[0,hz],[.18,hz*.91]],true);
      env(amp.gain,at,[[0,.0001],[.002,.077*strength],[.052,.017],[.29,.0001]],true);
      chain(tone,amp,P((i%2?1:-1)*(.25+i*.09)),head);
      tone.start(at);tone.stop(at+.30);
    }
    fracture(.009,.071,980,300,2.8,0);
    pressure(.089,234,45,.77,1.34);
    pressure(.093,327,89,.36,.66);
    fracture(.088,.29,1800,125,3.6,0);
    fracture(.098,1.65,195,47,4.6,0,.68,.018);
    for(const side of [-1,1]){
      for(let j=0;j<7;j++){
        const delay=.105+j*.033+side*.006*(j%3), pan=side*(.14+.125*j);
        fracture(delay,.049+.016*(j%3),4900-j*328,680,.86-.06*j,pan,1.3);
        fracture(delay+.011,.175,560+j*63,94,1.4,pan);
      }
      fracture(.265+side*.036,.68,750,69,2.86,side*.81);
      fracture(.4+side*.063,1.65,360,52,1.96,side*.54,.87,.06);
    }
    pressure(.287,138,35,1.19,.98);
  }

  let solarCue, crystalCue, chibakuCue, hakiCue, gravityCue, altarCue, railgunCue;
  function cue(what, o) {
    if (what.startsWith('beast')) {
      // A rising growl warns of the leap. The short crack and low fall use
      // the same mix as the player's other cues, without optional samples.
      const at=t(), wind=what==='beastWind', down=what==='beastDown';
      const hit=what==='beastHit', end=wind ? o.duration : down ? .8 : hit ? .16 : .29;
      const gain=G(0), band=F('bandpass',wind?310:hit?1480:230,1.25);
      env(band.frequency,at,[[0,band.frequency.value],[end,wind?920:88]],true);
      env(gain.gain,at,[[0,0],[wind?.14:.009,.19],[end*.72,.09],[end,0]]);
      chain(noise('pink',at,at+end),band,gain,head);
      if(!wind)thud(at,hit?.19:.32,end,head);
      if(wind||down||hit){
        const note=O(wind?'sawtooth':'triangle',90), amp=G(0);
        env(note.frequency,at,[[0,wind?57:hit?580:143],[end,wind?126:hit?117:36]],true);
        env(amp.gain,at,[[0,0],[wind?.11:.006,wind?.039:.097],[end,0]]);
        chain(note,F('lowpass',540),amp,head);note.start(at);note.stop(at+end+.01);
      }
      return;
    }
    if (what.startsWith('solar')) {
      solarCue ??= solarAudio(ctx,head);
      solarCue(what,t());
      return;
    }
    if (what.startsWith('bloom')) {
      crystalCue ??= crystalAudio(ctx,head);
      crystalCue(what,o,t());
      return;
    }
    if (what.startsWith('chibaku')) {
      chibakuCue ??= chibakuAudio(ctx, head, { send, duck, thud, shaper, noise, hear, mix, play });
      chibakuCue(what, o, t());
      return;
    }
    if (what.startsWith('haki')) {
      hakiCue ??= hakiAudio(ctx, head, { send, duck, thud, shaper, noise, hear, mix, play });
      hakiCue(what, o, t());
      return;
    }
    if (what.startsWith('gravity')) {
      gravityCue ??= gravityAudio(ctx, head, { send, duck, thud, shaper, noise, hear, mix, play });
      gravityCue(what, o, t());
      return;
    }
    if (what.startsWith('altar')) {
      altarCue ??= altarAudio(ctx, head, { send, duck, thud, shaper, noise, hear, mix, play });
      altarCue(what, o, t());
      return;
    }
    if (what.startsWith('railgun')) {
      railgunCue ??= railgunAudio(ctx, head, { send, duck, thud, shaper, noise, hear, mix, play });
      railgunCue(what, o, t());
      return;
    }
    if (what === 'quakeCancel') { fadeQuake(t()); return; }
    if (what === 'quakeGrip' || what === 'quakeBreak' || what === 'quakeSlam') {
      quakeSound(t(),what!=='quakeGrip',o?.charge??0,what==='quakeSlam');
      return;
    }
    if (what.startsWith('gather')) { moonCue(what, o); return; }
    if (what === 'blueChargeStart') { blueChargeStart(t()); return; }
    if (what === 'blueCharge') { blueCharge(t(), o?.charge); return; }
    if (what === 'blueRelease') { blueReleaseSound(t(), o); return; }
    if (what === 'blueFlight') { blueFlightSound(t(), o); return; }
    if (what === 'blueImpact') { blueImpactSound(t(), o); return; }
    if (what === 'blueEnd') { blueEndSound(t(), false); return; }
    if (what === 'blueCancel') { blueEndSound(t(), true); return; }
    if (what === 'redChargeStart') { redChargeStart(t()); return; }
    if (what === 'redCharge') { redCharge(t(), o?.charge); return; }
    if (what === 'redCharged') { redCharged(t(), o); return; }
    if (what === 'redRelease') { redReleaseSound(t(), o); return; }
    if (what === 'redFlight') { redFlightSound(t(), o); return; }
    if (what === 'redImpact') { redImpactSound(t(), o); return; }
    if (what === 'redEnd') { redEndSound(t(), false); return; }
    if (what === 'redCancel') { redEndSound(t(), true); return; }
    if (what === 'purpleChargeStart') { purpleChargeStart(t()); return; }
    if (what === 'purpleCharge' || what === 'purpleBlueCharge' || what === 'purpleRedCharge') { purpleCharge(t(), o?.charge); return; }
    if (what === 'purpleMerge') { purpleMerge(t(), o); return; }
    if (what === 'purpleRelease') { purpleReleaseSound(t(), o); return; }
    if (what === 'purpleFlight') { purpleFlightSound(t(), o); return; }
    if (what === 'purplePath') { purplePathSound(t(), o); return; }
    if (what === 'purpleImpact') { purpleImpactSound(t(), o); return; }
    if (what === 'purpleEnd') { purpleEndSound(t(), false); return; }
    if (what === 'purpleCancel') { purpleEndSound(t(), true); return; }
    if (what === 'kirinGatherStart') { try { kirinGatherStart(t(), o); } catch (e) { console.warn('kirin sound:', e); } return; }
    if (what === 'kirinGather') { try { kirinGatherUpdate(t(), o); } catch (e) { console.warn('kirin sound:', e); } return; }
    if (what === 'kirinManifest') { try { kirinManifestSound(t(), o); } catch (e) { console.warn('kirin sound:', e); } return; }
    if (what === 'kirinDive') { try { kirinDiveSound(t(), o); } catch (e) { console.warn('kirin sound:', e); } return; }
    if (what === 'kirinImpact') { try { kirinImpactSound(t(), o); } catch (e) { console.warn('kirin sound:', e); } return; }
    if (what === 'kirinChain') { try { kirinChainSound(t(), o); } catch (e) { console.warn('kirin sound:', e); } return; }
    if (what === 'kirinAfter') { try { kirinAfterSound(t(), o); } catch (e) { console.warn('kirin sound:', e); } return; }
    if (what === 'kirinWater') { try { kirinWaterSound(t(), o); } catch (e) { console.warn('kirin sound:', e); } return; }
    if (what === 'kirinEnd') { try { kirinEndSound(t(), false); } catch (e) {} return; }
    if (what === 'kirinCancel') { try { kirinEndSound(t(), true); } catch (e) {} return; }
    if (what === 'shinraAscendStart') { try { shinraAscendStart(t(), o); } catch (e) { console.warn('shinra sound:', e); } return; }
    if (what === 'shinraAscend') { try { shinraAscendUpdate(t(), o); } catch (e) { console.warn('shinra sound:', e); } return; }
    if (what === 'shinraCompress') { try { shinraCompressSound(t(), o); } catch (e) { console.warn('shinra sound:', e); } return; }
    if (what === 'shinraPulse') { try { shinraPulseSound(t(), o); } catch (e) { console.warn('shinra sound:', e); } return; }
    if (what === 'shinraSuperPush') { try { shinraSuperPushSound(t(), o); } catch (e) { console.warn('shinra sound:', e); } return; }
    if (what === 'shinraWave') { try { shinraWaveSound(t(), o); } catch (e) { console.warn('shinra sound:', e); } return; }
    if (what === 'shinraEnd') { try { shinraEndSound(t(), false); } catch (e) {} return; }
    if (what === 'shinraCancel') { try { shinraEndSound(t(), true); } catch (e) {} return; }
    if (what === 'senbonDrop') { try { senbonDropSound(t(), o); } catch (e) { console.warn('senbon sound:', e); } return; }
    if (what === 'senbonSink') { try { senbonSinkSound(t(), o); } catch (e) { console.warn('senbon sound:', e); } return; }
    if (what === 'senbonRise') { try { senbonRiseSound(t(), o); } catch (e) { console.warn('senbon sound:', e); } return; }
    if (what === 'senbonScatter') { try { senbonScatterSound(t(), o); } catch (e) { console.warn('senbon sound:', e); } return; }
    if (what === 'senbonFlood') { try { senbonFloodSound(t(), o); } catch (e) { console.warn('senbon sound:', e); } return; }
    if (what === 'senbonVortex') { try { senbonVortexSound(t(), o); } catch (e) { console.warn('senbon sound:', e); } return; }
    if (what === 'senbonEnd') { try { senbonStopLoop(t(), o?.cancelled ? 0.15 : 1.0); } catch (e) {} return; }
    if (what === 'babylonOpen') { try { babylonOpenSound(t(), o); } catch (e) { console.warn('babylon sound:', e); } return; }
    if (what === 'babylonFire') { try { babylonFireSound(t(), o); } catch (e) {} return; }
    if (what === 'babylonImpact') { try { babylonImpactSound(t(), o); } catch (e) {} return; }
    if (what === 'babylonEaCharge') { try { babylonEaChargeSound(t(), o); } catch (e) { console.warn('babylon sound:', e); } return; }
    if (what === 'babylonEaFire') { try { babylonEaFireSound(t(), o); } catch (e) { console.warn('babylon sound:', e); } return; }
    if (what === 'babylonClose') { try { babylonCloseSound(t()); } catch (e) {} return; }
    if (what === 'jceGather') { try { jceGatherSound(t()); } catch (e) { console.warn('jce sound:', e); } return; }
    if (what === 'jceQuickCut') { try { jceQuickCutSound(t(), o); } catch (e) { console.warn('jce sound:', e); } return; }
    if (what === 'jceSlashBurst') { try { jceSlashBurstSound(t(), o); } catch (e) {} return; }
    if (what === 'jceSheath') { try { jceSheathSound(t()); } catch (e) { console.warn('jce sound:', e); } return; }
    if (what === 'jceShatter') { try { jceShatterSound(t(), o); } catch (e) { console.warn('jce sound:', e); } return; }
    if (what === 'jceEnd') { try { jceEndSound(t(), false); } catch (e) {} return; }
    if (what === 'jceCancel') { try { jceEndSound(t(), true); } catch (e) {} return; }
    if (what === 'susanooAwaken') { try { susanooAwakenSound(t(), o); } catch (e) { console.warn('susanoo sound:', e); } return; }
    if (what === 'susanooSlash') { try { susanooSlashSound(t(), o); } catch (e) {} return; }
    if (what === 'susanooWaveHit') { try { susanooWaveHitSound(t(), o); } catch (e) {} return; }
    if (what === 'susanooIndraCharge') { try { susanooIndraChargeSound(t()); } catch (e) {} return; }
    if (what === 'susanooIndraCancel') { susanooStopLoop(t(), 0.065); return; }
    if (what === 'susanooUnfold') { susanooUnfoldSound(t()); return; }
    if (what === 'susanooIndraFire') { try { susanooIndraFireSound(t(), o); } catch (e) {} return; }
    if (what === 'susanooIndraBoom') { try { susanooIndraBoomSound(t(), o); } catch (e) {} return; }
    if (what === 'susanooDismiss') { try { susanooDismissSound(t()); } catch (e) {} return; }
    // ---- pass two: the rune ----
    if (what === 'sigilSkyStart') {
      try { atomicBegin(); } catch (e) { console.warn('sigil sound:', e); }
      seal(0, t(), 1.65, false);
      worldTone(t(), 196, 73.4, 0.09, 1.8, -0.25, 'sine');
      return;
    }
    if (what === 'sigilLayer') {
      const i = Math.max(0, Math.min(11, o?.index ?? 0));
      seal(i, t(), 0.65 + i * 0.1, false);
      worldTone(t() + 0.16, 196 * (1 + i * 0.08), 98, 0.045 + i * 0.004, 0.7, i % 2 ? 0.34 : -0.34, 'sine');
      return;
    }
    if (what === 'sigilExpand') { try { atomicArraySnd(); } catch (e) { console.warn('sigil sound:', e); } return; }
    if (what === 'sigilCharge') {
      try { atomicChargeSnd(Math.min(1, o?.charge ?? 0)); } catch (e) { console.warn('sigil sound:', e); }
      return;
    }
    if (what === 'sigilPreRelease') {
      try { atomicLineSnd(); } catch (e) { console.warn('sigil sound:', e); }
      return;
    }
    if (what === 'sigilBeamStart') {
      try { sigilBeamStart(o); } catch (e) { console.warn('sigil beam sound:', e); }
      return;
    }
    if (what === 'sigilImpact') {
      try { atomicFire({ x: o.x, y: o.y, z: o.z }, { ring: false, ears: false }); }
      catch (e) { try { impact({ x: o.x, y: o.y, z: o.z }); } catch (e2) { /* the visual can still run */ } }
      try {
        const h = hear(o);
        gust(1.15, h?.pan ?? 0);
        play('tail', { at: t() + 0.18, gain: 0.72, rate: 0.74, pan: (h?.pan ?? 0) * 0.4, air: 0.5, hills: 0.4 });
      } catch (e) { /* optional recorded layers */ }
      return;
    }
    if (what === 'sigilAfter') {
      try { atomicAfterSnd(); } catch (e) { console.warn('sigil sound:', e); }
      return;
    }
    if (what === 'sigilEnd') {
      try { sigilBeamStop(0.45); atomicStop(0.35); } catch (e) { /* already ended */ }
      return;
    }
    if (what === 'sigilCancel') {
      try { sigilBeamStop(0.28); atomicStop(0.28); } catch (e) { /* already ended */ }
      return;
    }
    if (what === 'sigilWrite') { seal(o.ring ?? 0, t(), 1.2, false); return; }
    if (what === 'sigilStrike') {
      const at0 = t() + Math.max(0, o.delay ?? 0), k = 1 + 0.085 * (o.i ?? 0), pan = ((o.i ?? 0) % 2 ? 0.35 : -0.35);
      const crack = G(0);
      env(crack.gain, at0, [[0, 0.55], [0.09, 0.0001]], true);
      send(chain(noise('white', at0, at0 + 0.14), F('highpass', 1100 * k), crack, P(pan)), { air: 0.4 });
      const th = O('sine', 130 * k), e = G(0);
      env(th.frequency, at0, [[0, 130 * k], [0.26, 40]], true);
      env(e.gain, at0, [[0, 0.0001], [0.006, 0.85], [0.55, 0.0001]], true);
      chain(th, e, shaper(2.4), G(0.85), mix);
      th.start(at0); th.stop(at0 + 0.65);
      play('rockbreak', { at: at0, gain: 0.45, rate: 1.05 });
      return;
    }
    if (what === 'sigilBurst') {
      impact({ x: o.x, y: o.y, z: o.z });
      const base = t() + 0.06;
      const rolls = [[1.05, 0.62, 0.52, -0.35], [2.15, 0.48, 0.44, 0.4], [3.4, 0.34, 0.36, -0.22], [4.9, 0.22, 0.3, 0.28]];
      for (const [dt0, gain, rate, pan] of rolls) {
        const o2 = O('sine', 64 * rate), e = G(0);
        env(o2.frequency, base + dt0, [[0, 64 * rate], [2.8, 26]], true);
        env(e.gain, base + dt0, [[0, 0.0001], [0.09, gain], [3.4, 0.0001]], true);
        chain(o2, e, shaper(2.4), G(0.9), P(pan), mix);
        o2.start(base + dt0); o2.stop(base + dt0 + 3.6);
      }
      return;
    }
    if (what === 'sigilFizzle') {
      play('glint', { at: t(), gain: 0.18, rate: 0.7, rev: true, low: 2200, shape: [[0, 1], [0.35, 0.001]] });
      return;
    }
    // ---- pass two: the atomic ----
    if (what === 'atomicFlood') {
      // A splash of water and a low thud.
      try {
        const at0 = t(), band = F('lowpass', 900, 0.6), e = G(0);
        env(e.gain, at0, [[0, 1e-4], [0.02, 0.7], [1.2, 0.0001]], true);
        send(chain(noise('white', at0, at0 + 1.3), band, e, P(0)), { air: 0.3, hills: 0.4 });
        const th = O('sine', 90), te = G(0);
        env(th.frequency, at0, [[0, 90], [0.5, 38]], true);
        env(te.gain, at0, [[0, 1e-4], [0.03, 0.5], [1.1, 1e-4]], true);
        chain(th, te, shaper(2.2), G(0.8), mix); th.start(at0); th.stop(at0 + 1.2);
      } catch (e) {}
      return;
    }
    const at = t();
    // New spells: grid slash / colossus / purple / blue and red / domain - a first pass with the sounds already here.
    if (what === 'grid') {
      if (o.what === 'fire') play('slash', { at, gain: 0.7, rate: 1.35, air: 0.3, to: head });
      return;
    }
    if (what === 'golem') {
      if (o.what === 'rise' || o.what === 'step') play('rockhit', { at, gain: 0.35, rate: 0.7 });
      else if (o.what === 'slam') { play('boom', { at, gain: 0.85, rate: 0.72 }); play('slam', { at, gain: 0.85, rate: 0.5 }); }
      return;
    }
    if (what === 'purple') {
      if (o.what === 'gather') play('glint', { at, gain: 0.16, rate: 0.7, rev: true, shape: [[0, 0.2], [0.4, 1], [1, 0.001]] });
      else if (o.what === 'merge' || o.what === 'fire' || o.what === 'cut') { play('boom', { at, gain: 0.9, rate: 0.6 }); play('wardzap', { at, gain: 0.45, rate: 0.8 }); }
      else if (o.what === 'eat') play('grind', { at, gain: 0.4, rate: 0.8, air: 0.3 });
      else play('glint', { at, gain: 0.1, rate: 1.3, shape: [[0, 1], [0.2, 0.001]] });
      return;
    }
    if (what === 'gojo') {
      if (o.what === 'red' || o.what === 'shot') play('wardzap', { at, gain: 0.45, rate: 1.2 });
      else if (o.what === 'blue' || o.what === 'go') play('glint', { at, gain: 0.22, rate: 1.5, rev: true });
      else if (o.what === 'burst') play('boom', { at, gain: 0.6, rate: 0.8 });
      else if (o.what === 'shut') play('glint', { at, gain: 0.12, rate: 0.9, rev: true });
      return;
    }
    if (what === 'domain') {
      try { domainCueSound(at, o); } catch (e) { console.warn('domain sound:', e); }
      return;
    }
    if (what === 'theworld') {
      worldCue(o);
      return;
    }
    if (what === 'atomicGatherStart') { try { atomicBegin(); } catch (e) { console.warn('atomic sound:', e); } return; }
    if (what === 'atomicGather') { try { atomicChargeSnd(Math.min(1, o.charge ?? 0)); } catch (e) { console.warn('atomic sound:', e); } return; }
    if (what === 'atomicArray') { try { atomicArraySnd(); } catch (e) { console.warn('atomic sound:', e); } return; }
    if (what === 'atomicLine') { try { atomicLineSnd(); } catch (e) { console.warn('atomic sound:', e); } return; }
    if (what === 'atomicWhisper') { try { atomicWhisperSnd(o); } catch (e) { console.warn('atomic sound:', e); } return; }
    if (what === 'atomicCancel') { try { atomicStop(0.35); } catch (e) {} return; }
    if (what === 'atomicFire') {
      try { atomicBrassDropSnd(); } catch (e) {}
      try { atomicFire({ x: o.x, y: o.y, z: o.z }, { ring: false, ears: false }); }
      catch (e) { try { impact({ x: o.x, y: o.y, z: o.z }); } catch (e2) { /* at least try the old bang */ } }
      return;
    }
    if (what === 'atomicAfter') { try { atomicAfterSnd(); } catch (e) { console.warn('atomic sound:', e); } return; }
    if (what.startsWith('sun')) { sunCue(what, o); return; }
    // The Cleave: a soft glowing swoosh while the line is drawn; let go, a short ringing swoosh like a blade drawn,
    // and the world falls silent for the frozen instant; then the cut lands, a deep heavy hit, and stone grinds as
    // the halves begin to slide, with masonry breaking under it.
    // The meadow put back as it was: a soft rush of light, and leaves settling.
    // The Colossus: a stand-in made of what is already recorded here, until he has sounds of his own.
    if (what === 'giant') {
      if (o.what === 'rise') play('glint', { at, gain: 0.5, rate: 0.5 });
      else if (o.what === 'swing') play('slash', { at, gain: 0.6, rate: 0.45 });
      else { play('boom', { at, gain: 0.9, rate: 0.7 }); play('slam', { at, gain: 1.0, rate: 0.4 }); }
      return;
    }
    if (what === 'cleave') {
      if (o.what === 'draw') { cleaveDraw?.stop(at + 0.05); cleaveDraw = play('glint', { at, gain: 0.3, rate: 1.05, air: 0.25, shape: [[0, 0.2], [0.25, 1], [1.4, 0.8], [2.8, 0.001]] }); return; }
      if (o.what === 'cancel') { cleaveDraw?.stop(at + 0.12); cleaveDraw = null; play('glint', { at, gain: 0.12, rate: 0.8, rev: true, low: 2500, shape: [[0, 1], [0.3, 0.001]] })?.stop(at + 0.35); return; }
      if (o.what === 'release') {
        cleaveDraw?.stop(at + 0.03); cleaveDraw = null;
        duck(at, 0.08, 0.42);
        play('slash', { at, gain: 0.85, rate: 1.0, air: 0.3, to: head });
        // The piercing part of it. Steel drawn hard across steel, begun as it is let go so that it is at its sharpest
        // just as the cut is made (a sixth of a second on: cleave.js, T.duo); there, steel struck once; and the blade
        // ringing on after, one high clear note, through the dark of the instant.
        const cutAt = at + 0.167;
        play('shing', { at, gain: 0.85, rate: 1.05, to: head });
        play('clang', { at: cutAt - 0.04, gain: 0.5, rate: 1.1, to: head });
        play('bladering', { at: cutAt - 0.14, gain: 0.36, air: 0.35, to: head, shape: [[0, 0.4], [0.14, 1], [0.95, 0.001]] })?.stop(cutAt + 0.9);
        return;
      }
      if (o.what === 'hit') {
        const much = Math.min(1, (o.welds ?? 0) / 40 + (o.trees ?? 0) * 0.3 + (o.ground ?? 0) / 200);
        play('cuthit', { at, gain: 0.75 + 0.25 * much, to: head });
        play('slam', { at, gain: 0.25 + 0.3 * much, rate: 0.7, air: 0.3 });
        if (o.welds > 0) {
          play('grind', { at: at + 0.25, gain: 0.35 + 0.4 * much, rate: 0.9, from: 3, air: 0.2, shape: [[0, 0.2], [0.4, 1], [1.6, 0.7], [2.6, 0.001]] })?.stop(at + 2.9);
          play('rockbreak', { at: at + 0.08, gain: 0.3 + 0.3 * much, rate: 0.95 });
        }
        if (o.trees > 0) play('creaks', { at: at + 0.3, gain: 0.5, rate: 1.4, from: 4, shape: [[0, 0.3], [0.3, 1], [1.4, 0.001]] })?.stop(at + 1.5);
        return;
      }
      return;
    }
    // A ward (a duel): heard going up; it sings, a crystal glass, for as long as it is held; and heard coming down.
    // Another's is the same, a little lower, and quieter the further off they stand.
    if (what === 'ward') {
      const level = o.who === 'you' ? 1 : 0.3 + 0.7 * hear(o.p).near;
      if (!wards[o.who] && buffers.wardhum) { const g = G(0); play('wardhum', { at, loop: true, rate: o.who === 'you' ? 1 : 0.89, to: g }); send(g, { air: 0.3 }); wards[o.who] = g; }
      if (o.on) play('wardup', { at, gain: 0.6 * level, rate: 1.2, air: 0.2, shape: [[0, 1], [0.35, 0.5], [0.75, 0.001]] });
      else play('wardup', { at, gain: 0.2 * level, rate: 0.8, rev: true, low: 3000 });
      if (wards[o.who]) to(wards[o.who].gain, o.on ? 2.9 * level : 0, o.on ? 0.02 : 0.1);
      return;
    }
    // A menu: quiet, and never sharp. Which sounds it has is theirs to choose (`o.set`):
    //   paper     a sheet slid as the choice moves, slid further as one is made, drawn back for going back, and a
    //             paper opened for going into a game
    //   clicks    one very small dull click to move, a brighter one to choose, a few bubbles for going into a game
    //   balafon   a small click to move, two notes on a balafon to choose, the same lower for going back
    if (what === 'menu') {
      const k = o?.what, set = o?.set ?? 'paper';
      if (set === 'paper') {
        if (k === 'move') play('page', { at, gain: 0.5, rate: 1.5 + 0.25 * R(), to: ui, shape: [[0, 1], [0.08, 0.7], [0.17, 0.001]] });
        else if (k === 'back') play('page', { at, gain: 0.55, rate: 0.85, rev: true, to: ui });
        else if (k === 'start') play('leaf', { at, gain: 0.8, to: ui });
        else play('page', { at, gain: 0.8, rate: 1.05, to: ui });
      } else if (set === 'clicks') {
        if (k === 'move') play('click', { at, gain: 0.3, rate: 0.85 + 0.1 * R(), low: 3200, to: ui });
        else if (k === 'back') play('click', { at, gain: 0.4, rate: 0.6, low: 2600, to: ui });
        else if (k === 'start') { play('click', { at, gain: 0.4, to: ui }); play('bubbles', { at: at + 0.02, gain: 0.4, to: ui }); }
        else play('click', { at, gain: 0.55, rate: 1.15, low: 6000, to: ui });
      } else if (set === 'balafon') {
        if (k === 'move') play('click', { at, gain: 0.22, rate: 0.8, low: 2600, to: ui });
        else if (k === 'back') play('balafon', { at, gain: 0.45, rate: 0.75, to: ui, shape: [[0, 1], [0.3, 0.5], [0.6, 0.001]] });
        else if (k === 'start') play('balafon', { at, gain: 0.7, rate: 1.12, to: ui });
        else play('balafon', { at, gain: 0.6, to: ui });
      }
      return;
    }
    // A duel: what tells you a spell has landed. It is heard in the head, not at the place, the same at any distance
    // and wherever the eye is. `o.hard`, 0 to 1: a graze is light and bright, a heavy hit lower and fuller.
    if (what === 'hit') {
      const h = o.hard;
      duck(at, 0.3 - 0.08 * h, 0.45 + 0.3 * h);
      play('snap', { at, gain: 0.7 + 0.3 * h, rate: 1.15 - 0.25 * h, to: head });
      play('hit', { at, gain: 0.8 + 0.4 * h, rate: 1.3 - 0.45 * h, to: head });
      if (h > 0.45) play('thump', { at, gain: 0.7 * h, rate: 0.9, to: head });
      return;
    }
    // (cold beginning to wear them down: one soft bright note; and for as long as it does, `bite`: a shimmer of ice,
    // held and even, that comes in as it starts and goes as it stops)
    if (what === 'hitSoft') { play('hit', { at, gain: 0.3, rate: 1.6, shape: [[0, 1], [0.14, 1], [0.5, 0.001]], to: head }); return; }
    if (what === 'bite') {
      if (!bite) { if (!buffers.frostbite) return; bite = G(0); play('frostbite', { at, loop: true, high: 400, to: bite }); bite.connect(head); }
      to(bite.gain, o.on ? 1.6 : 0, o.on ? 0.08 : 0.3);
      return;
    }
    // (stopped by their ward; and `turned`: sent back by it, at you, or by yours at them)
    if (what === 'blocked') { duck(at, 0.4, 0.35); play('wardhit', { at, gain: 0.7, rate: 1.05, to: head, shape: [[0, 1], [0.5, 0.35], [1.1, 0.001]] }); play('thump', { at, gain: 0.35, rate: 0.8, to: head }); return; }
    if (what === 'turned') { duck(at, 0.4, 0.35); play('wardzap', { at, gain: 0.7, rate: 1.1, to: head }); play('wardhit', { at, gain: 0.45, rate: 1.4, to: head, shape: [[0, 1], [0.4, 0.3], [0.9, 0.001]] }); play('snap', { at, gain: 0.35, rate: 1.4, to: head }); return; }
    // (the hit that wins the round)
    if (what === 'slain') { duck(at, 0.3, 1.1); play('slain', { at, gain: 0.6, rate: 0.85, to: head }); play('hit', { at, gain: 0.5, rate: 0.7, to: head }); play('thump', { at, gain: 0.6, rate: 0.7, to: head }); return; }
    // (and what lands on you: heavy and dull, with none of the brightness of your own; `fallen`: the one that ends you)
    if (what === 'struck') { const h = o.hard; duck(at, 0.45, 0.35); play('struck', { at, gain: 0.45 + 0.25 * h, rate: 0.95 - 0.2 * h, to: head }); play('thump', { at, gain: 0.3 + 0.35 * h, rate: 0.75, to: head }); return; }
    if (what === 'fallen') { duck(at, 0.3, 1.1); play('struck', { at, gain: 0.7, rate: 0.6, to: head }); play('thump', { at, gain: 0.7, rate: 0.55, to: head }); return; }
    // Lightning (a duel): the snap of the arc, the surge of it, and a short crack of thunder under them for its
    // weight, together and at once. Another's is heard from where they stand, and quieter the further off.
    if (what === 'spark') {
      const { pan, near } = o.mine ? { pan: 0, near: 1 } : hear(o.p), level = o.mine ? 1 : 0.35 + 0.65 * near;
      play('crack', { at, gain: 0.6 * level, pan: pan * 0.6 });
      play('zap', { at, gain: 0.44 * level, rate: 1.1, pan: pan * 0.6, air: 0.2 });
      play('thunder', { at, gain: 0.2 * level, rate: 1.2, pan: pan * 0.4, shape: [[0, 1], [0.2, 0.55], [0.7, 0.001]] });
      return;
    }
    // A wall of stone (a duel), heard from where it is, quieter the further off. Up: a great blow of rock as it breaks
    // the ground, a low thud under that, stone grinding as the slabs come, and loose rock settling after. Struck: one
    // stone knocked, and masonry breaking with it if it was struck hard. Going back down: the grinding, and what falls
    // from it. Knocked down: rock struck three times over, a slide of it, and the dust.
    if (what === 'wall') {
      const { pan, near } = hear(o.p), level = 0.3 + 0.7 * near, pn = pan * 0.7;
      if (o.what === 'up') {
        play('rockup', { at, gain: 0.7 * level, pan: pn });
        play('slam', { at, gain: 0.3 * level, rate: 0.8, pan: pn });
        play('grind', { at, gain: 0.5 * level, rate: 1.25, pan: pn, from: 2, shape: [[0, 0.3], [0.12, 1], [0.4, 0.5], [0.75, 0.001]] })?.stop(at + 0.85);
        play('rubble', { at: at + 0.15, gain: 0.22 * level, rate: 1.1, pan: pn, shape: [[0, 1], [0.5, 0.6], [1.6, 0.001]] });
      } else if (o.what === 'hit') {
        const h = o.hard ?? 0.5;
        play('rockhit', { at, gain: (0.6 + 0.4 * h) * level, rate: 1.05 - 0.2 * h, pan: pn });
        if (h > 0.45) play('bricks', { at, gain: 0.28 * h * level, rate: 1.1, pan: pn, shape: [[0, 1], [0.4, 0.5], [1.2, 0.001]] });
      } else if (o.what === 'down') {
        play('grind', { at, gain: 0.85 * level, pan: pn, from: 5, shape: [[0, 0.2], [0.2, 1], [0.7, 0.6], [1.1, 0.001]] })?.stop(at + 1.2);
        play('dust', { at: at + 0.2, gain: 0.55 * level, pan: pn });
      } else {
        play('rockbreak', { at, gain: 0.7 * level, pan: pn });
        play('rubble', { at: at + 0.1, gain: 0.5 * level, pan: pn, shape: [[0, 1], [1.2, 0.7], [3, 0.001]] });
        play('dust', { at: at + 0.5, gain: 0.4 * level, pan: pn });
      }
      return;
    }
    // (and whoever it struck: it buzzes over them for as long as it crawls)
    if (what === 'shocked') {
      const { pan, near } = o.mine ? { pan: 0, near: 1 } : hear(o.p), level = o.mine ? 1 : 0.4 + 0.6 * near;
      play('shock', { at: at + 0.03, gain: 0.4 * level, rate: 1.1, pan: pan * 0.7, shape: [[0, 1], [0.25, 0.7], [0.5, 0.001]] });
      return;
    }
    if (what === 'fireBurst') hushed(5 + 6 * o.big, 6 + 6 * o.big); else if (what === 'windThrow') hushed(3, 5);
    if (what === 'fireThrow') {
      // thrown: a rush of flame leaving, and the kick of it
      const c = o.charge, band = F('bandpass', 1800, 0.9), e = G(0);
      env(band.frequency, at, [[0, 1800], [0.5, 260]], true); env(e.gain, at, [[0, 0.0001], [0.03, 0.5 + 0.5 * c], [0.65, 0.0001]], true);
      send(chain(noise('pink', at, at + 0.7), band, e), { air: 0.25 });
      play('swoosh', { at, gain: 0.6 + 0.5 * c, rate: 1.15 - 0.25 * c, air: 0.25, shape: [[0, 1], [0.8, 0.25], [1.7, 0.001]] });
      thud(at, 0.35 + 0.7 * c, 0.5, mix);
    } else if (what === 'fireBurst') {
      // landed: a blow, a ball of fire taking, and the ground told of it; bigger for a bolt held longer
      // (`o.level`: how much of its loudness it has: a duel's bursts are held back a little, there are so many)
      const { d, pan, near } = hear(o.p), big = o.big, level = (0.35 + 0.65 * near) * (0.55 + 0.45 * big) * (o.level ?? 1), tb = at + Math.min(d / 343, 0.12);
      const hit = G(level), lift = F('lowshelf', 120);
      lift.gain.value = 7;
      send(chain(hit, lift, P(pan * 0.6)), { air: 0.3, hills: 0.4 });
      env(pre.gain, tb, [[0, 0.5], [0.004, 0.5 + 0.3 * big], [0.4, 0.5 + 0.3 * big], [1.5, 0.5]]);
      const ce = G(0); env(ce.gain, tb, [[0, 0.9], [0.09, 0.0001]], true); chain(noise('white', tb, tb + 0.1), F('highpass', 800), ce, hit);
      play('boom', { at: tb, gain: 0.8, rate: 1.2 - 0.3 * big, to: hit, shape: [[0, 1], [0.8, 0.3], [2.2, 0.001]] });
      play('fireball', { at: tb, gain: 0.7, rate: 1.1 - 0.2 * big, to: hit, shape: [[0, 1], [1, 0.3], [3, 0.001]] });
      play('deep', { at: tb, gain: 0.7 * big, rate: 0.8, to: hit, shape: [[0, 1], [1, 0.3], [3, 0.001]] });
      play('slam', { at: tb, gain: 0.5 + 0.4 * big, rate: 0.65, to: hit });
      thud(tb, 0.8 + 0.5 * big, 0.9, hit);
      const le = G(0), low = F('lowpass', 2600, 0.6); env(low.frequency, tb, [[0, 2600], [1.2, 160]], true); env(le.gain, tb, [[0, buffers.boom ? 0.4 : 1.0], [1.6, 0.0001]], true); chain(noise('pink', tb, tb + 1.7), low, le, hit);
      for (let k = 0; k < 24; k++) { const s = ctx.createBufferSource(); s.buffer = grain; s.playbackRate.value = 0.35 + 0.8 * R(); chain(s, F('bandpass', 900 + 2200 * R(), 1.5), G((0.15 + 0.4 * R()) * level), P(pan + R() - 0.5), mix); s.start(tb + 0.1 + 1.6 * R() ** 1.5); }
      // (on water it is put out at once: steam)
      if (o.water) { const e = G(0); swell(e.gain, tb, 1.4, 0.5 * level, 0.5); send(chain(noise('white', tb, tb + 1.5), F('highpass', 2200), e, P(pan)), { air: 0.3 }); }
    } else if (what === 'windThrow') {
      // thrown: one great push of air going away from them, low first, with the grass and leaves it takes
      const c = o.charge, push = G(0.6 + 0.6 * c), lift = F('lowshelf', 120);
      lift.gain.value = 8;
      send(chain(push, lift), { air: 0.3, hills: 0.3 });
      env(pre.gain, at, [[0, 0.5], [0.004, 0.5 + 0.3 * c], [0.5, 0.5 + 0.3 * c], [1.6, 0.5]]);
      thud(at, 0.9 + 0.6 * c, 0.8, push);
      play('deep', { at, gain: 0.5 * c, rate: 1.0, low: 320, to: push, shape: [[0, 1], [0.8, 0.3], [2, 0.001]] });
      play('slam', { at, gain: 0.3 + 0.4 * c, rate: 0.55, low: 500, to: push });
      const band = F('bandpass', 700, 0.7), e = G(0); env(band.frequency, at, [[0, 700], [1.0, 180]], true); env(e.gain, at, [[0, 0.0001], [0.05, 1.0], [1.3, 0.0001]], true); chain(noise('pink', at, at + 1.4), band, e, push);
      const he = G(0); env(he.gain, at, [[0, 0.0001], [0.04, 0.3], [0.6, 0.0001]], true); chain(noise('white', at, at + 0.65), F('highpass', 2500), he, push);
      const g = play('gusts', { at, loop: true, gain: 1.6, rate: 1.3, to: push, shape: [[0, 0.2], [0.12, 1], [1.8, 0.001]] }); g?.stop(at + 1.9);
      play('leaves', { at: at + 0.12, gain: 0.5, rate: 0.9, air: 0.3 });
    } else if (what === 'treeShake') {
      const h = hear(o), level = 0.35 + 0.65 * h.near;
      play('leaves', { at, gain: 0.7 * level, rate: 0.75 + 0.3 * R(), pan: h.pan, air: 0.3 });
      const g = play('treetops', { at, loop: true, gain: 1.2 * level, rate: 1.2, pan: h.pan, air: 0.3, shape: [[0, 0.1], [0.2, 1], [1.8, 0.001]] }); g?.stop(at + 1.9);
    }
  }

  // ---- their own footsteps
  const STEPS = { grass: 'grassstep', stone: 'stonestep', dirt: 'dirtstep', snow: 'snowstep', ash: 'ashstep', water: 'dirtstep' };
  // (with no recordings: the five steps on grass that come with the game, shaped to stand for the rest)
  const SHAPED = { grass: {}, dirt: { low: 2600, rate: 0.9 }, stone: { rate: 1.25 }, snow: { low: 3500, rate: 0.72 }, ash: { rate: 1.1 }, water: { low: 2600, rate: 0.9 } };
  const lastTake = {};
  let foot = 1, dipWas = null, groundedWas = true;
  /** What is under their feet: water, ground a spell froze or burnt, something built, the path, or grass. */
  function underfoot(world, walker) {
    const f = walker.feet, S = world.state, g = world.ground(f.x, f.z);
    if (g < world.water - 0.02) return 'water';
    const i = Math.floor((f.x - S.x0) / S.cell), j = Math.floor((f.z - S.z0) / S.cell);
    if (i >= 0 && j >= 0 && i < S.N && j < S.N) { const k = (j * S.N + i) * 4; if (S.data[k + 1] > 110) return 'snow'; if (S.data[k] > 110) return 'ash'; }
    if (world.walk && world.walk(f.x, f.z) > g + 0.03) return 'stone';
    return world.pathAt(f.x, f.z) > 0.5 ? 'dirt' : 'grass';
  }
  /** One step. `hard`: 0 strolling to 1 at a run. Never the same recording twice running; each foot a little to its own side. */
  const stepsAt = [];
  function step(surface, hard, at = t()) {
    foot = -foot;
    // (for the measuring tools: when each was heard, and on what)
    if (stepsAt.length < 400) stepsAt.push([Math.round(at * 1000) / 1000, surface]);
    let take;
    do take = 1 + Math.floor(R() * 8); while (take === lastTake[surface]);
    lastTake[surface] = take;
    const o = { at, gain: (0.17 + 0.13 * hard) * (0.85 + 0.3 * R()), rate: 0.94 + 0.12 * R(), pan: 0.14 * foot, air: 0.08 };
    if (!play(STEPS[surface] + take, o)) play(`free${1 + Math.floor(R() * 5)}`, { ...o, ...SHAPED[surface], rate: o.rate * (SHAPED[surface].rate ?? 1) });
    if (surface === 'water') {
      const e = G(0);
      swell(e.gain, at, 0.32, 0.22 + 0.2 * hard, 0.45);
      send(chain(noise('white', at, at + 0.35), F('bandpass', 1400 + 900 * R(), 0.9), e, P(0.14 * foot)), { air: 0.1 });
      const s = play('rush', { at, loop: true, gain: 0.5, rate: 1.3, pan: 0.14 * foot, shape: [[0, 0.1], [0.05, 1], [0.35, 0.001]] });
      s?.stop(at + 0.4);
    }
  }
  function stepFeed(world, walker) {
    // (the eye is lowest three quarters of the way through each rise and fall: that is when a foot is down)
    const dip = Math.floor((walker.stride * BOB) / (2 * Math.PI) - 0.75), at = t();
    if (dipWas !== null && dip !== dipWas && walker.grounded && walker.speed > 0.8) step(underfoot(world, walker), Math.min(1, walker.speed / 6.6));
    dipWas = dip;
    if (walker.grounded && !groundedWas) {
      // down from a jump: both feet, a moment apart, and the weight of it
      const s = underfoot(world, walker);
      step(s, 1, at); step(s, 1, at + 0.035);
      if (s === 'stone') play(`landstep${1 + Math.floor(R() * 3)}`, { at, gain: 0.3, air: 0.1 });
      thud(at, 0.12 + 0.2 * walker.landed, 0.25, mix);
    } else if (!walker.grounded && groundedWas) {
      // up: cloth, and the air
      const e = G(0);
      swell(e.gain, at, 0.28, 0.07, 0.5);
      chain(noise('pink', at, at + 0.3), F('bandpass', 700, 0.8), e, mix);
    }
    groundedWas = walker.grounded;
  }

  // ---- the place, and how it answers
  let place = null, lookIn = 0, life = 1, quietFor = 0;
  const RING = [[0, 0], ...[5, 11, 18].flatMap((r) => Array.from({ length: 8 }, (_, i) => [Math.cos(i * 0.785) * r, Math.sin(i * 0.785) * r]))];
  /** Something has happened that birds fly from: they are not heard for so many seconds, and then come back slowly. */
  let backIn = 16;
  // (`back`: how long they take to return: a long while after anything great, a few seconds after a small thing)
  // ---- time, stopped and wound back. While it is stopped the world's own sound is dulled and set back, as through
  // thick glass; the spell's own is not. A deep stroke as it stops, with the world's sound drawn away downward; a
  // heavy clock, going slowly; wound back, the clock runs fast and breaths of noise grow and are cut off (sound
  // heard backward); let go, the world's sound is let in again on a rising breath.
  const timeBus = G(1); timeBus.connect(pre);
  let tockIn = 0, tockAlt = false, swellIn = 0;
  const tock = (at, alt, level) => {
    const body = F('bandpass', alt ? 420 : 540, 5), low = F('lowpass', 1500, 0.6), e = G(0);
    env(e.gain, at, [[0, 0.0001], [0.004, level], [0.09, level * 0.12], [0.3, 0.0001]], true);
    chain(noise('white', at, at + 0.35), body, low, e, timeBus);
    thud(at, level * 0.9, 0.3, timeBus);
  };
  const breath = (at, from, to, lasts, level, grows) => {
    const band = F('bandpass', from, 1.1), e = G(0);
    env(band.frequency, at, [[0, from], [lasts, to]], true);
    env(e.gain, at, grows ? [[0, 0.0001], [lasts * 0.93, level], [lasts, 0.0001]] : [[0, 0.0001], [0.02, level], [lasts, 0.0001]], true);
    chain(noise('white', at, at + lasts + 0.05), band, e, timeBus);
    if (!grows) return;
    const deep = F('lowpass', 140, 0.7), d = G(0);
    env(d.gain, at, [[0, 0.0001], [lasts * 0.95, level * 2.6], [lasts, 0.0001]], true);
    chain(noise('brown', at, at + lasts + 0.05), deep, d, shaper(2), timeBus);
  };
  function timeFeed(time, dt) {
    const at = t();
    for (const what of time.heard()) {
      if (what === 'stop') {
        breath(at, 3200, 140, 0.28, 0.5, false); thud(at + 0.05, 1.5, 1.7, timeBus); thud(at + 0.05, 1.1, 0.5, timeBus);
        ears.frequency.cancelScheduledValues(at); ears.frequency.setTargetAtTime(380, at, 0.05);
        hush.gain.cancelScheduledValues(at); hush.gain.setTargetAtTime(0.3, at, 0.05);
        tockIn = 1;
      } else if (what === 'back') swellIn = 0;
      else if (what === 'go') {
        breath(at, 160, 3600, 0.32, 0.45, true); thud(at + 0.31, 1, 0.8, timeBus);
        ears.frequency.cancelScheduledValues(at); ears.frequency.setTargetAtTime(20000, at + 0.22, 0.12);
        hush.gain.cancelScheduledValues(at); hush.gain.setTargetAtTime(1, at + 0.22, 0.1);
      }
    }
    if (time.phase === 'idle') return;
    hushed(4);
    const back = time.back;
    if ((tockIn -= dt) <= 0) { tock(at, tockAlt, back > 0 ? 0.3 : 0.42); tockAlt = !tockAlt; tockIn = back > 0 ? Math.max(0.085, 0.34 / back) : 1; }
    if (back > 0 && (swellIn -= dt) <= 0) { const lasts = Math.max(0.36, 0.95 / (0.6 + 0.4 * back)); breath(at, 240 + 300 * R(), 900 + 1400 * R(), lasts, 0.34, true); swellIn = lasts * 0.84; }
  }

  const hushed = (seconds, back = 16) => { if (seconds >= quietFor) backIn = quietFor > 0 ? Math.max(backIn, back) : back; quietFor = Math.max(quietFor, seconds); };
  function placeFeed(world, walker, dt) {
    if (!loaded) return;
    if (!place) {
      const v = voice({ to: beds });
      v.birds = v.loop('birds', { high: 1100 }); v.trees = v.loop('treetops', { high: 300 }); v.grass = v.loop('grassy', {}); v.lake = v.loop('lake', {});
      v.cold = v.loop('whistle', { rate: 1.2 }); v.mill = v.loop('creaks', { rate: 0.6 });
      to(v.bus.gain, 0.55, 1);
      place = v;
    }
    // (gone in under a second; back over the better part of a minute)
    quietFor = Math.max(0, quietFor - dt);
    const want = quietFor > 0 || blazeAmount > 0.08 ? 0 : 1;
    life += (want - life) * Math.min(1, dt / (want > life ? backIn : 0.5));
    lookIn -= dt;
    if (lookIn > 0) return;
    lookIn = 0.25;
    // what is round about: how much of the ground near is burnt, frozen, overgrown, under water; how near a tree in leaf; the mill
    const f = walker.feet, S = world.state;
    let burnt = 0, frozen = 0, lush = 0, wet = 0, near = 0;
    for (let n = 0; n < RING.length; n++) {
      const x = f.x + RING[n][0], z = f.z + RING[n][1];
      if (world.ground(x, z) < world.water) wet++;
      if (n > 16) continue;
      const i = Math.floor((x - S.x0) / S.cell), j = Math.floor((z - S.z0) / S.cell);
      if (i < 0 || j < 0 || i >= S.N || j >= S.N) continue;
      const k = (j * S.N + i) * 4;
      if (S.data[k] > 110) burnt++; if (S.data[k + 1] > 110) frozen++; if (S.data[k + 3] > 110) lush++;
    }
    burnt /= 17; frozen /= 17; lush /= 17; wet /= RING.length;
    for (let i = 1; i < world.trees.length; i++) { const tr = world.trees[i]; if (tr.down || tr.burnt > 0.8 || !tr.clumps?.length) continue; near = Math.max(near, 1 - (Math.hypot(tr.x - f.x, tr.z - f.z) - (tr.r ?? 2) - 1) / 12); }
    near = Math.max(0, Math.min(1, near));
    const mill = Math.max(0, 1 - Math.hypot(SITES.mill[0] - f.x, SITES.mill[1] - f.z) / 22), k = 1.2;
    to(place.birds.g.gain, 2.4 * life * (1 - 0.85 * frozen) * (1 - 0.8 * burnt) * (1 + 0.5 * lush), k);
    to(place.trees.g.gain, 0.8 * near * (0.2 + 0.8 * life), k);
    to(place.grass.g.gain, 0.8 * world.grassAt(f.x, f.z) * (1 - burnt) * (1 - frozen), k);
    to(place.lake.g.gain, 1.0 * Math.min(1, wet * 2.5) ** 0.7, k);
    to(place.cold.g.gain, 0.45 * frozen, k);
    to(place.mill.g.gain, 0.7 * mill, k);
  }

  // ---- what is watched, each frame
  let keyWas = null;
  let pitWas = 'idle', galeWas = 'idle', flashWas = 0;
  let was = 'idle', gustDue = false, brokeBefore = 0, debrisAt = 0, heard = null, volume = 1, quiet = false, master = 1, T = 0, rendering = null;
  // (what goes out: silenced, or as loud as it was made, times what the player has set in Settings)
  const level = () => { const at = t(); out.gain.setTargetAtTime(quiet ? 0 : 0.9 * volume * master, at, 0.03); headOut.gain.setTargetAtTime(quiet ? 0 : 0.6 * master, at, 0.03); ui.gain.setTargetAtTime(quiet ? 0 : master, at, 0.03); };
  return {
    ctx, ready,
    /** The sound card wakes at the first key or click: until then a page may make no sound. */
    wake() { if (!offline && ctx.state !== 'running') ctx.resume().catch(() => {}); },
    // No suspension: a suspended timeline bunches up on resume (a bang) and wrecks filter state.
    // To go quiet use dull()/level() - they only move gains, not the timeline.
    sleep() {},
    get volume() { return volume; }, set volume(v) { volume = v; level(); },
    get quiet() { return quiet; }, set quiet(v) { quiet = v; level(); },
    /** How loud all of it is, of how loud it was made (0 to 1): the player's own setting. */
    get master() { return master; }, set master(v) { master = Math.min(1, Math.max(0, Number(v) || 0)); level(); },
    /** The world's own sound turned well down (a pause, with a menu over it) and up again. */
    dull(v) { const at = t(); hushTarget = v ? 0.16 : 1; hush.gain.cancelScheduledValues(at); hush.gain.setTargetAtTime(hushTarget, at, 0.09); ensureHush(0.5); },
    // (a cue comes from the game's own update: no bad number in a sound may ever take the frame down with it)
    cue: (what, o) => { try { cue(what, o); } catch (e) { noteErr('cue.' + what, e?.message ?? e); } }, stepsAt,
    /** 0..1-ish: what is actually moving at the mix right now (not what a gain is set to). */
    mixLevel, levels, parts,
    /** For a test only: force hush to a value and see whether the watchdog pulls it back. */
    testHush(v) { const at = t(); hush.gain.cancelScheduledValues(at); hush.gain.setValueAtTime(v, at); ensureHush(0.5); return hush.gain.value; },
    /**
     * For a test only: feed the mix a sound that runs away into Infinity and NaN (a feedback loop louder than one).
     * With the worklet firewall in place nothing of it is heard and the master chain never goes bad.
     */
    testNan(on) {
      if (on) {
        if (this._nan) return 'already';
        const d = ctx.createDelay(0.2), fb = G(3), osc = O('sine', 180), tap = ctx.createAnalyser();
        tap.fftSize = 512;
        d.delayTime.value = 0.002; chain(osc, d); d.connect(fb); fb.connect(d); chain(d, G(0.8), mix); d.connect(tap); osc.start();
        this._nan = [osc, d, fb, tap]; return 'on';
      }
      if (!this._nan) return 'off';
      for (const n of this._nan) { try { n.stop?.(); } catch (e) { } try { n.disconnect(); } catch (e) { } }
      this._nan = null; return 'off';
    },
    /**
     * For a test only: the real-life failure - a feedback run-away pushes a filter's internal state to NaN, after
     * which that filter makes NaN for ever. The firewall hides it (the output stays clean, and that is the trap:
     * the whole mix is silent while every meter reads fine), so the mix tap must catch it and cut the filter.
     */
    testPoison(on) {
      if (on) {
        if (this._poison) return 'already';
        const d = ctx.createDelay(0.2), fb = G(3), osc = O('sine', 180), lp = F('lowpass', 900, 0.5);
        d.delayTime.value = 0.002; chain(osc, d); d.connect(fb); fb.connect(d); chain(d, lp, G(0.5), mix); osc.start();
        this._poison = [osc, d, fb, lp];
        noteErr('test.poison', 'a runaway loop is now feeding a latched filter into the mix');
        return 'on';
      }
      if (!this._poison) return 'off';
      for (const n of this._poison) { try { n.stop?.(); } catch (e) { } try { n.disconnect(); } catch (e) { } }
      this._poison = null; return 'off';
    },
    /** For a test only: how many bad samples the runaway loop is making, and how many reach the speakers (none). */
    nanProbe() {
      const tap = this._nan && this._nan[3];
      if (!tap) return { src: null, out: badAtOutput() };
      const b = new Float32Array(tap.fftSize); tap.getFloatTimeDomainData(b);
      let n = 0; for (let i = 0; i < b.length; i++) if (!Number.isFinite(b[i])) n++;
      return { src: n, out: badAtOutput(), peak: Math.max(...b.map((v) => (Number.isFinite(v) ? Math.abs(v) : 0))) };
    },
    /** For a test only: watch every filter (old and new), and say which of them put out numbers that are not numbers. */
    spy(on) {
      spying = Boolean(on); spies.clear(); spyHits = [];
      if (spying) {
        for (const b of made) spying_attach(b, b.type, +b.Q.value.toFixed(2));
        for (const [node, label] of [[mix, 'mix'], [hillsIn, 'hillsIn'], [far, 'far'], [roomIn, 'roomIn'], [hush, 'hush'], [out, 'out']]) spying_attach(node, label, 0);
      }
      return { spying, watched: spies.size };
    },
    spyRead() {
      const top = [...spies.values()].map((s) => ({ type: s.type, peak: s.top > 1e6 ? +s.top.toExponential(2) : +s.top.toFixed(2), at: s.at, from: s.from })).sort((a, b) => b.peak - a.peak).slice(0, 6);
      return { watched: spies.size, bad: spyHits.slice(), top };
    },
    /**
     * For a test only: break the master chain the way a bad number used to - push Infinity/NaN straight into `ears`,
     * past the firewall. That is what makes the browser say "BiquadFilterNode: state is bad". The watchdog must then
     * notice the output is not numbers, replace the chain, and sound must come back on its own.
     */
    testBreak(on) {
      if (on) {
        if (this._brk) return 'already';
        const d = ctx.createDelay(0.2), fb = G(3), osc = O('sine', 180);
        d.delayTime.value = 0.002; chain(osc, d); d.connect(fb); fb.connect(d); chain(d, G(0.8), ears); osc.start();
        this._brk = [osc, d, fb]; return 'on';
      }
      if (!this._brk) return 'off';
      for (const n of this._brk) { try { n.stop?.(); } catch (e) { } try { n.disconnect(); } catch (e) { } }
      this._brk = null; return 'off';
    },
    /** What the graph is doing now, for a report from a real browser: lab.sound.debug(). */
    debug() {
      return {
        state: ctx.state, now: +t().toFixed(2), rate: RATE,
        hush: +hush.gain.value.toFixed(4), hushTarget, pre: +pre.gain.value.toFixed(3), out: +out.gain.value.toFixed(3),
        ears: Math.round(ears.frequency.value), mix: +mix.gain.value.toFixed(3), bed: +beds.gain.value.toFixed(3),
        nan: badAtOutput(), nanPre: badAtMix(), rms: +mixLevel().toFixed(4), headRms: +headLevel().toFixed(4),
        worldStop: Boolean(worldStop), guard: guard ? 'worklet' : 'none', rebuilt: masterRebuilds,
        quiet, master, volume, errors: audioErr.slice(-8),
      };
    },
    /** Every filter still known, and any whose frequency or Q has gone somewhere a filter cannot be: lab.sound.audit(). */
    audit() {
      const bad = [];
      for (const b of made) {
        const f = b.frequency.value, q = b.Q.value;
        if (!Number.isFinite(f) || !Number.isFinite(q) || f <= 0 || f >= RATE * 0.5) bad.push({ type: b.type, f: Math.round(f), q: +q.toFixed(2) });
      }
      return { rate: RATE, made: made.length, badCount: bad.length, bad: bad.slice(0, 12), nan: badAtOutput(), guard: guard ? 'worklet' : 'none', rebuilt: masterRebuilds };
    },
    /** Whether a recording is there to be played. */
    has: (name) => Boolean(buffers[name]),
    update(dt, { blast, hole, twister, time, ruin, camera, fire, cast, theirs, world, walker, gather, zenith }) {
      if (time) timeFeed(time, dt);
      const m = camera.matrixWorld.elements;
      eye.x = camera.position.x; eye.y = camera.position.y; eye.z = camera.position.z; eye.rx = m[0]; eye.rz = m[2];
      if (world && walker) { stepFeed(world, walker); placeFeed(world, walker, dt); }
      // (the birds leave for anything violent, and for as long as it lasts)
      if (blast.phase === 'gather' || blast.phase === 'fall' || hole.phase !== 'idle' || twister.phase !== 'idle' || (gather && gather.phase !== 'idle')) hushed(10);
      if (gather) moonFeed(gather);
      if (zenith) sunFeed(zenith);
      if (cast?.pour === 'frost') hushed(3, 5);
      if (cast) {
        // a different spell taken up: a small swish, and no more
        if (keyWas && cast.key !== keyWas && cast.key !== 'bloom' && cast.key !== 'singularity' && cast.key !== 'chibaku' && cast.key !== 'haki' && cast.key !== 'gravity' && cast.key !== 'railgun') seal(['fire', 'frost', 'wind', 'growth', 'explosion', 'singularity', 'tornado', 'time'].indexOf(cast.key) % 6, t(), 0.3, true);
        keyWas = cast.key;
        if (cast.key === 'fire' && cast.holding) flameFeed(cast.charge); else if (flame) { flame.end(0.12); flame = null; }
        if (cast.key === 'wind' && cast.holding) drawnFeed(cast.charge); else if (drawn) { drawn.end(0.12); drawn = null; }
        if (cast.pour === 'frost') jetFeed(cast, dt); else if (jet) { jet.end(0.35); jet.there.end(0.8); jet = null; }
        if (theirs?.pour === 'frost') jetFeedTheirs(theirs, dt); else if (other.jet) { other.jet.end(0.35); other.jet.there.end(0.8); other.jet = null; }
        if (cast.pour === 'growth' && cast.target) bloomFeed(cast, dt); else if (bloom) { bloom.end(2.2); bloom = null; }
      }
      if (fire) blazeFeed(fire, dt);
      const tw = twister.phase;
      if (tw !== galeWas) {
        if (tw === 'gather') galeBegin(twister.base);
        else if (tw === 'slam') galeStrike(twister.base);
        else if (tw === 'idle' && gale) galeEnd(gale, 0.4);
        galeWas = tw;
      }
      if (tw !== 'idle' && gale) {
        galeFeed(twister.base, twister.power, tw === 'gather' ? twister.power / 0.3 : 1, twister.fire, twister.frost, twister.spout, ruin?.held ?? 0, tw === 'lift', dt);
        // (its lightning, when it flickers: a tick of static, and a mutter after)
        if (twister.flash > 0.55 && flashWas <= 0.55 && tw !== 'slam') { const h = hear(twister.base); mutter((tw === 'gather' ? 0.6 : 1) * (0.3 + 0.7 * h.near), h.pan + R() - 0.5); }
      }
      flashWas = twister.flash;
      const at = hole.phase;
      if (at !== pitWas) {
        if (at === 'open') pitOpen();
        else if (at === 'shut' && pit) pitClose();
        else if (at === 'burst') pitBurst();
        else if (at === 'idle' && pit) pitShut(pit);
        pitWas = at;
      }

      const phase = blast.phase;
      if (phase !== was) {
        if (phase === 'gather') begin();
        else if (phase === 'fade') cancel();
        else if (phase === 'fall') fall();
        else if (phase === 'boom') { hushed(14); heard = hear(blast.centre); impact(blast.centre); gustDue = true; brokeBefore = ruin?.broken ?? 0; debrisAt = t() + 0.42; }
        was = phase;
      }
      if (phase === 'gather' && gathering) charge(blast.charge);
      if (phase === 'boom') {
        if (gustDue && blast.shockR >= heard.d) { gustDue = false; gust(Math.min(1, blast.shockP * 1.2), heard.pan); }
        if (debrisAt && t() >= debrisAt) { const n = (ruin?.broken ?? 0) - brokeBefore; debrisAt = 0; if (n > 4) debris(Math.min(1, 0.25 + n / 200), heard.pan); }
      }
      if (spying) spyScan();
    },
    /** With no sound card: lets `dt` of it be worked out, and waits until it has been. */
    async advance(dt) { T += dt; const there = ctx.suspend(T); if (rendering) ctx.resume(); else rendering = ctx.startRendering(); await there; },
    /** With no sound card: works out the rest and gives all of it back as a WAV file, in base64. */
    async finish() {
      ctx.resume();
      const b = await rendering, n = b.length, data = new DataView(new ArrayBuffer(44 + n * 4)), L = b.getChannelData(0), Rr = b.getChannelData(1);
      const text = (at, s) => { for (let i = 0; i < s.length; i++) data.setUint8(at + i, s.charCodeAt(i)); };
      text(0, 'RIFF'); data.setUint32(4, 36 + n * 4, true); text(8, 'WAVEfmt '); data.setUint32(16, 16, true); data.setUint16(20, 1, true); data.setUint16(22, 2, true);
      data.setUint32(24, RATE, true); data.setUint32(28, RATE * 4, true); data.setUint16(32, 4, true); data.setUint16(34, 16, true); text(36, 'data'); data.setUint32(40, n * 4, true);
      let peak = 0;
      for (let i = 0; i < n; i++) { peak = Math.max(peak, Math.abs(L[i]), Math.abs(Rr[i])); data.setInt16(44 + i * 4, Math.max(-1, Math.min(1, L[i])) * 32767, true); data.setInt16(46 + i * 4, Math.max(-1, Math.min(1, Rr[i])) * 32767, true); }
      const bytes = new Uint8Array(data.buffer); let s = '';
      for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768));
      return { wav: btoa(s), peak };
    },
  };
}


