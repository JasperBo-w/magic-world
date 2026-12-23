// Ancient Standing-Stone Summoning Altar & Obsidian Knight-Titan WebAudio Synthesizer
// Pure procedural audio with independent zero-DC waveshapers and dual soft-limited fg/wet buses.
export function altarAudio(ctx, output, host = {}) {
  const rate = ctx.sampleRate || 48000;
  const maxHz = rate * 0.44;
  const safeHz = (v) => Math.max(20, Math.min(maxHz, Number.isFinite(v) ? v : 100));
  const safeLv = (v) => Math.max(0.0001, Number.isFinite(v) ? v : 0.0001);

  const G = (v = 1) => {
    const g = ctx.createGain();
    g.gain.value = Number.isFinite(v) ? v : 0;
    return g;
  };
  const F = (type, hz = 300, q = 0.7) => {
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = safeHz(hz);
    if (type !== 'lowshelf' && type !== 'highshelf') {
      f.Q.value = Math.max(0.25, Math.min(18, Number.isFinite(q) ? q : 0.7));
    }
    return f;
  };
  const O = (type, hz = 60) => {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = safeHz(hz);
    return o;
  };
  const P = (pan = 0) => {
    const p = ctx.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, Number.isFinite(pan) ? pan : 0));
    return p;
  };
  const chain = (...nodes) => {
    for (let i = 0; i < nodes.length - 1; i++) nodes[i].connect(nodes[i + 1]);
    return nodes[nodes.length - 1];
  };
  const env = (param, at, points, curve = false) => {
    param.cancelScheduledValues(at);
    param.setValueAtTime(curve ? safeLv(points[0][1]) : points[0][1], at + points[0][0]);
    for (let i = 1; i < points.length; i++) {
      const val = points[i][1];
      const prev = points[i - 1][1];
      if (curve && val > 0 && prev > 0) param.exponentialRampToValueAtTime(safeLv(val), at + points[i][0]);
      else param.linearRampToValueAtTime(val, at + points[i][0]);
    }
  };

  const localNoises = {};
  const makeNoiseBuf = (kind) => {
    if (localNoises[kind]) return localNoises[kind];
    const n = Math.floor(rate * 2.5);
    const b = ctx.createBuffer(2, n, rate);
    let seed = kind === 'white' ? 6113 : kind === 'pink' ? 9137 : 4451;
    const rnd = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 2147483648 - 1;
    };
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      let b0 = 0, b1 = 0, b2 = 0, last = 0;
      for (let i = 0; i < n; i++) {
        const w = rnd();
        if (kind === 'white') d[i] = w;
        else if (kind === 'pink') {
          b0 = 0.99765 * b0 + w * 0.099046;
          b1 = 0.963 * b1 + w * 0.2965164;
          b2 = 0.57 * b2 + w * 1.0526913;
          d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.24;
        } else {
          last = (last + 0.02 * w) / 1.02;
          d[i] = last * 3.2;
        }
      }
    }
    localNoises[kind] = b;
    return b;
  };
  const noise = host.noise ?? ((kind, at, until) => {
    const s = ctx.createBufferSource();
    s.buffer = makeNoiseBuf(kind);
    s.loop = true;
    s.start(at, Math.random() * 1.4);
    if (until) s.stop(until);
    return s;
  });
  const shaper = host.shaper ?? ((hard = 2) => {
    const w = ctx.createWaveShaper();
    w.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh(((i - 512) / 512) * hard));
    return w;
  });
  // Exact zero-DC asymmetric saturation curve (f(0) === 0)
  const driveCurve = Float32Array.from({ length: 1025 }, (_, i) => {
    const x = ((i - 512) / 512) * 2.8;
    return Math.tanh(x + 0.14 * x * Math.abs(x)) / Math.tanh(2.8 + 0.14 * 2.8 * 2.8);
  });
  const makeDrive = () => {
    const w = ctx.createWaveShaper();
    w.curve = driveCurve;
    return w;
  };

  const send = host.send ?? ((node) => { node.connect(output); return node; });
  const duck = host.duck ?? (() => {});
  const hear = host.hear ?? (() => ({ d: 18, pan: 0, near: 0.9 }));

  const fg = G(0.42);
  const fgOut = G(0.46);
  chain(fg, shaper(1.45), fgOut, output);

  const wet = G(0.30);
  const wetOut = G(0.24);
  chain(wet, shaper(1.4), wetOut);
  send(wetOut, { air: 0.62, hills: 0.56 });

  const MONOLITH_NOTES = [110, 130.81, 146.83, 164.81, 196.0, 220.0];

  function stoneCrunch(at, gain = 0.28, pan = 0, dur = 0.12) {
    const g = G(0.0001);
    env(g.gain, at, [[0, 0.0001], [0.004, gain], [0.028, gain * 0.4], [dur, 0.0001]], true);
    const bp = F('bandpass', 620, 2.2);
    env(bp.frequency, at, [[0, 920], [dur, 180]], true);
    const pNode = P(pan);
    chain(noise('pink', at, at + dur + 0.03), bp, shaper(2.6), g, pNode);
    pNode.connect(fg);
    pNode.connect(wet);
  }

  return function onCue(what, o = {}, at = ctx.currentTime) {
    const posInfo = o && Number.isFinite(o.x) ? hear(o) : { pan: 0, near: 0.95 };
    const pan = (posInfo.pan ?? 0) * 0.65;
    const near = Math.max(0.24, posInfo.near ?? 0.9);

    if (what === 'altarPillar') {
      const idx = Math.max(0, Math.min(5, o?.index ?? 0));
      const f = MONOLITH_NOTES[idx];
      const bus = G(0.0001);
      const pNode = P((idx % 2 ? 1 : -1) * 0.45);
      chain(bus, pNode);
      pNode.connect(fg);
      pNode.connect(wet);
      env(bus.gain, at, [[0, 0.0001], [0.015, 0.36 * near], [0.22, 0.20 * near], [0.95, 0.0001]], true);
      const o1 = O('triangle', f);
      const o2 = O('sine', f * 1.5);
      const o3 = O('sine', f * 2.01);
      const lp = F('lowpass', f * 5.2, 1.4);
      chain(o1, G(0.65), lp);
      chain(o2, G(0.35), lp);
      chain(o3, G(0.18), lp);
      chain(lp, bus);
      o1.start(at); o1.stop(at + 1.0);
      o2.start(at); o2.stop(at + 1.0);
      o3.start(at); o3.stop(at + 1.0);
      stoneCrunch(at, 0.18 * near, pan, 0.09);
      return;
    }

    if (what === 'altarSummon') {
      duck(at, 0.12, 1.1);
      const bus = G(0.0001);
      const outN = chain(bus, makeDrive());
      outN.connect(fg);
      outN.connect(wet);
      env(bus.gain, at, [[0, 0.0001], [0.03, 0.88 * near], [0.55, 0.62 * near], [2.2, 0.0001]], true);

      const sub = O('sine', 110);
      env(sub.frequency, at, [[0, 118], [0.28, 44], [1.6, 26]], true);
      chain(sub, G(0.85), bus);
      sub.start(at); sub.stop(at + 2.25);

      const horn1 = O('sawtooth', 65.4);
      const horn2 = O('sawtooth', 66.1);
      const hLp = F('lowpass', 320, 2.2);
      env(horn1.frequency, at, [[0, 62], [0.5, 73.4], [1.8, 55]], true);
      env(horn2.frequency, at, [[0, 62.7], [0.5, 74.1], [1.8, 55.6]], true);
      env(hLp.frequency, at, [[0, 180], [0.45, 580], [1.9, 140]], true);
      chain(horn1, G(0.42), hLp);
      chain(horn2, G(0.42), hLp);
      chain(hLp, bus);
      horn1.start(at); horn1.stop(at + 2.25);
      horn2.start(at); horn2.stop(at + 2.25);

      const rLp = F('lowpass', 480, 0.9);
      env(rLp.frequency, at, [[0, 720], [1.8, 120]], true);
      chain(noise('brown', at, at + 2.2), rLp, G(0.55), bus);
      stoneCrunch(at + 0.05, 0.34 * near, -0.5, 0.16);
      stoneCrunch(at + 0.24, 0.30 * near, 0.5, 0.16);
      return;
    }

    if (what === 'altarStep') {
      const sub = O('sine', 72);
      const g = G(0.0001);
      env(sub.frequency, at, [[0, 76], [0.16, 28]], true);
      env(g.gain, at, [[0, 0.0001], [0.008, 0.42 * near], [0.22, 0.0001]], true);
      const pNode = P(pan);
      chain(sub, makeDrive(), g, pNode);
      pNode.connect(fg);
      pNode.connect(wet);
      sub.start(at); sub.stop(at + 0.25);
      stoneCrunch(at, 0.16 * near, pan, 0.08);
      return;
    }

    if (what === 'altarHit') {
      const heavy = Boolean(o?.heavy);
      stoneCrunch(at, (heavy ? 0.38 : 0.26) * near, pan, heavy ? 0.16 : 0.10);
      const sub = O('sine', heavy ? 115 : 92);
      const g = G(0.0001);
      env(sub.frequency, at, [[0, heavy ? 120 : 95], [0.14, 34]], true);
      env(g.gain, at, [[0, 0.0001], [0.006, (heavy ? 0.56 : 0.36) * near], [0.18, 0.0001]], true);
      chain(sub, makeDrive(), g, P(pan), fg);
      sub.start(at); sub.stop(at + 0.22);
      return;
    }

    if (what === 'altarKneel') {
      const bus = G(0.0001);
      chain(bus, makeDrive(), P(pan), fg);
      bus.connect(wet);
      env(bus.gain, at, [[0, 0.0001], [0.02, 0.62 * near], [0.65, 0.0001]], true);
      const o1 = O('sawtooth', 58);
      const lp = F('lowpass', 240, 2.0);
      env(o1.frequency, at, [[0, 62], [0.55, 32]], true);
      chain(o1, lp, bus);
      o1.start(at); o1.stop(at + 0.7);
      stoneCrunch(at + 0.04, 0.34 * near, -0.35, 0.18);
      stoneCrunch(at + 0.14, 0.30 * near, 0.35, 0.18);
      return;
    }

    if (what === 'altarSlam') {
      // Colossal Greatsword Earth-Cleave / Meteor Leap Impact
      duck(at, 0.16, 0.6);
      const bus = G(0.0001);
      const outN = chain(bus, makeDrive(), P(pan));
      outN.connect(fg);
      outN.connect(wet);
      env(bus.gain, at, [[0, 0.0001], [0.006, 0.90 * near], [0.22, 0.48 * near], [1.25, 0.0001]], true);
      const sub = O('sine', 142);
      env(sub.frequency, at, [[0, 152], [0.10, 42], [1.15, 24]], true);
      chain(sub, G(0.95), bus);
      sub.start(at); sub.stop(at + 1.28);
      // Metallic obsidian greatsword shock clang
      const clang = O('triangle', 340);
      env(clang.frequency, at, [[0, 420], [0.24, 145]], true);
      const cg = G(0.0001);
      env(cg.gain, at, [[0, 0.0001], [0.005, 0.38], [0.28, 0.0001]], true);
      chain(clang, cg, bus);
      clang.start(at); clang.stop(at + 0.32);

      const lp = F('lowpass', 680, 0.9);
      env(lp.frequency, at, [[0, 960], [1.0, 110]], true);
      chain(noise('brown', at, at + 1.2), lp, G(0.58), bus);
      stoneCrunch(at, 0.44 * near, pan, 0.18);
      return;
    }

    if (what === 'altarSpike') {
      // Erupting basalt ground spike crack & rumble
      const bus = G(0.0001);
      const outN = chain(bus, makeDrive(), P(pan));
      outN.connect(fg);
      outN.connect(wet);
      env(bus.gain, at, [[0, 0.0001], [0.005, 0.54 * near], [0.24, 0.0001]], true);
      const sub = O('sine', 110);
      env(sub.frequency, at, [[0, 125], [0.18, 38]], true);
      chain(sub, G(0.8), bus);
      sub.start(at); sub.stop(at + 0.25);
      stoneCrunch(at, 0.32 * near, pan, 0.14);
      return;
    }

    if (what === 'altarLeap') {
      // Massive upward seismic takeoff roar + air whoosh
      const bus = G(0.0001);
      const outN = chain(bus, makeDrive(), P(pan));
      outN.connect(fg);
      outN.connect(wet);
      env(bus.gain, at, [[0, 0.0001], [0.02, 0.72 * near], [0.52, 0.0001]], true);
      const sub = O('sine', 52);
      env(sub.frequency, at, [[0, 46], [0.18, 128], [0.48, 68]], true);
      chain(sub, G(0.82), bus);
      sub.start(at); sub.stop(at + 0.55);
      const bp = F('bandpass', 220, 1.4);
      env(bp.frequency, at, [[0, 180], [0.35, 920], [0.52, 340]], true);
      chain(noise('pink', at, at + 0.55), bp, G(0.65), bus);
      stoneCrunch(at, 0.36 * near, pan, 0.14);
      return;
    }

    if (what === 'altarBeamCharge') {
      // Rising turbine arcane plasma charge whine before Chest Core Annihilation Beam
      const bus = G(0.0001);
      const outN = chain(bus, makeDrive(), P(pan));
      outN.connect(fg);
      outN.connect(wet);
      env(bus.gain, at, [[0, 0.0001], [0.12, 0.24 * near], [0.88, 0.62 * near], [0.96, 0.0001]], true);
      const o1 = O('sawtooth', 95);
      const o2 = O('triangle', 190);
      env(o1.frequency, at, [[0, 95], [0.90, 560]], true);
      env(o2.frequency, at, [[0, 190], [0.90, 1120]], true);
      const bp = F('bandpass', 340, 3.2);
      env(bp.frequency, at, [[0, 260], [0.90, 1800]], true);
      chain(o1, G(0.45), bp);
      chain(o2, G(0.35), bp);
      chain(bp, bus);
      o1.start(at); o1.stop(at + 0.98);
      o2.start(at); o2.stop(at + 0.98);
      return;
    }

    if (what === 'altarBeamFire') {
      // Sustained cataclysmic sweeping arcane laser beam roar (1.55s)
      duck(at, 0.14, 1.4);
      const bus = G(0.0001);
      const outN = chain(bus, makeDrive(), P(pan));
      outN.connect(fg);
      outN.connect(wet);
      env(bus.gain, at, [[0, 0.0001], [0.025, 0.84 * near], [1.28, 0.62 * near], [1.60, 0.0001]], true);

      const sub = O('sine', 82);
      env(sub.frequency, at, [[0, 130], [0.12, 54], [1.45, 42]], true);
      chain(sub, G(0.75), bus);
      sub.start(at); sub.stop(at + 1.62);

      const beam1 = O('sawtooth', 148);
      const beam2 = O('sawtooth', 151.5);
      const lp = F('lowpass', 1450, 2.4);
      env(lp.frequency, at, [[0, 2400], [0.35, 1300], [1.55, 380]], true);
      chain(beam1, G(0.32), lp);
      chain(beam2, G(0.32), lp);
      chain(lp, bus);
      beam1.start(at); beam1.stop(at + 1.62);
      beam2.start(at); beam2.stop(at + 1.62);

      const hp = F('bandpass', 1100, 1.1);
      chain(noise('pink', at, at + 1.62), hp, G(0.45), bus);
      return;
    }

    if (what === 'altarVolley') {
      // Launching glowing obsidian monolith spear meteor
      const bus = G(0.0001);
      const outN = chain(bus, makeDrive(), P(pan));
      outN.connect(fg);
      outN.connect(wet);
      env(bus.gain, at, [[0, 0.0001], [0.01, 0.56 * near], [0.34, 0.0001]], true);
      const o = O('sawtooth', 240);
      env(o.frequency, at, [[0, 320], [0.28, 72]], true);
      const bp = F('bandpass', 620, 1.8);
      env(bp.frequency, at, [[0, 1100], [0.32, 240]], true);
      chain(o, G(0.55), bp, bus);
      chain(noise('pink', at, at + 0.36), bp, G(0.48), bus);
      o.start(at); o.stop(at + 0.36);
      return;
    }

    if (what === 'altarDie') {
      duck(at, 0.08, 1.1);
      const bus = G(0.0001);
      const outN = chain(bus, makeDrive(), P(pan));
      outN.connect(fg);
      outN.connect(wet);
      env(bus.gain, at, [[0, 0.0001], [0.02, 0.92 * near], [0.55, 0.52 * near], [2.1, 0.0001]], true);
      const sub = O('sine', 120);
      env(sub.frequency, at, [[0, 128], [0.24, 38], [1.9, 21]], true);
      chain(sub, G(0.9), bus);
      sub.start(at); sub.stop(at + 2.15);
      const lp = F('lowpass', 950, 0.8);
      env(lp.frequency, at, [[0, 1200], [1.8, 95]], true);
      chain(noise('brown', at, at + 2.1), lp, G(0.62), bus);
      for (let i = 0; i < 6; i++) {
        stoneCrunch(at + i * 0.12, (0.38 - i * 0.04) * near, (i % 2 ? 0.55 : -0.55), 0.16);
      }
    }
  };
}
