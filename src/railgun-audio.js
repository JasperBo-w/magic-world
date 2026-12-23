// 32nd Spell: Railgun V2 (超电磁炮) Pure Procedural WebAudio Synthesizer
// Crystalline arcade coin-flip "CHING—!", rising Tesla-coil electromagnetic capacitor whine + static arcs,
// 38ms vacuum cut -> colossal Mach-3 supersonic railgun discharge + singing Doppler rail-ring + valley thunder tail!
export function railgunAudio(ctx, output, host = {}) {
  const rate = ctx.sampleRate || 48000;
  const maxHz = rate * 0.44;
  const safeHz = (v) => Math.max(20, Math.min(maxHz, Number.isFinite(v) ? v : 120));
  const safeLv = (v) => Math.max(0.0001, Number.isFinite(v) ? v : 0.0001);

  const G = (v = 1) => {
    const g = ctx.createGain();
    g.gain.value = Number.isFinite(v) ? v : 0;
    return g;
  };
  const F = (type, hz = 400, q = 0.7) => {
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = safeHz(hz);
    if (type !== 'lowshelf' && type !== 'highshelf') {
      f.Q.value = Math.max(0.25, Math.min(18, Number.isFinite(q) ? q : 0.7));
    }
    return f;
  };
  const O = (type, hz = 100) => {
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
    let seed = kind === 'white' ? 8117 : kind === 'pink' ? 3571 : 5119;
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
  // Exact zero-DC asymmetric saturation (f(0) === 0)
  const driveCurve = Float32Array.from({ length: 1025 }, (_, i) => {
    const x = ((i - 512) / 512) * 3.1;
    return Math.tanh(x + 0.16 * x * Math.abs(x)) / Math.tanh(3.1 + 0.16 * 9.61);
  });
  const makeDrive = () => {
    const w = ctx.createWaveShaper();
    w.curve = driveCurve;
    return w;
  };

  const send = host.send ?? ((node) => { node.connect(output); return node; });
  const duck = host.duck ?? (() => {});

  const fg = G(0.45);
  const fgOut = G(0.46);
  chain(fg, shaper(1.5), fgOut, output);

  const wet = G(0.32);
  const wetOut = G(0.24);
  chain(wet, shaper(1.4), wetOut);
  send(wetOut, { air: 0.68, hills: 0.60 });

  let activeCharge = null;
  function stopCharge(at, fade = 0.02) {
    if (!activeCharge) return;
    const ch = activeCharge;
    activeCharge = null;
    try {
      ch.bus.gain.cancelScheduledValues(at);
      ch.bus.gain.setTargetAtTime(0.0001, at, Math.max(0.006, fade * 0.35));
      for (const n of ch.stops) {
        try { n.stop(at + fade + 0.04); } catch {}
      }
    } catch {}
  }

  return function onCue(what, o = {}, at = ctx.currentTime) {
    if (what === 'railgunCoin') {
      // Iconic crystalline anime coin-flick "CHING—!" with tiny thumb-catch tick at +0.26s
      const bus = G(0.0001);
      chain(bus, P(0.18), fg);
      bus.connect(wet);
      env(bus.gain, at, [[0, 0.0001], [0.002, 0.58], [0.10, 0.28], [0.68, 0.0001]], true);
      const partials = [
        [2960, 0.60, 0.64],
        [4540, 0.48, 0.50],
        [6480, 0.34, 0.32],
        [8420, 0.22, 0.22],
      ];
      for (const [hz, lv, dur] of partials) {
        const osc = O('sine', hz);
        const og = G(0.0001);
        env(og.gain, at, [[0, 0.0001], [0.002, lv], [dur, 0.0001]], true);
        chain(osc, og, bus);
        osc.start(at);
        osc.stop(at + dur + 0.03);
      }
      const cg = G(0.0001);
      env(cg.gain, at, [[0, 0.0001], [0.001, 0.52], [0.016, 0.0001]], true);
      chain(noise('white', at, at + 0.022), F('bandpass', 5800, 3.2), cg, bus);
      return;
    }

    if (what === 'railgunCharge') {
      stopCharge(at, 0.015);
      // Rising Tesla electromagnetic rail capacitor whine + crackling 120Hz plasma hum + static snaps
      const bus = G(0.0001);
      const outN = chain(bus, makeDrive(), P(0.12));
      outN.connect(fg);
      outN.connect(wet);
      env(bus.gain, at, [[0, 0.0001], [0.05, 0.22], [1.10, 0.52], [1.30, 0.0001]], true);

      const whine = O('sawtooth', 180);
      const harm = O('triangle', 360);
      const hum = O('sawtooth', 118);
      env(whine.frequency, at, [[0, 185], [1.14, 1520]], true);
      env(harm.frequency, at, [[0, 370], [1.14, 3040]], true);
      const bp = F('bandpass', 460, 3.0);
      env(bp.frequency, at, [[0, 420], [1.14, 3400]], true);
      const lp = F('lowpass', 340, 1.5);
      chain(whine, G(0.40), bp, bus);
      chain(harm, G(0.30), bp, bus);
      chain(hum, G(0.34), lp, bus);

      const spark = noise('white', at, at + 1.32);
      const hp = F('bandpass', 3800, 1.8);
      chain(spark, hp, G(0.28), bus);

      whine.start(at); whine.stop(at + 1.32);
      harm.start(at); harm.stop(at + 1.32);
      hum.start(at); hum.stop(at + 1.32);
      activeCharge = { bus, stops: [whine, harm, hum, spark] };
      return;
    }

    if (what === 'railgunCancel') {
      stopCharge(at, 0.04);
      return;
    }

    if (what === 'railgunFire') {
      const full = Boolean(o?.full);
      stopCharge(at, 0.012);
      // 38ms crisp vacuum cut on full shot -> MONSTROUS Sakuga Mach-3 Railgun Discharge!
      const hitAt = at + (full ? 0.038 : 0.006);
      duck(at, full ? 0.04 : 0.14, full ? 1.1 : 0.58);

      const bus = G(0.0001);
      const outN = chain(bus, makeDrive());
      outN.connect(fg);
      outN.connect(wet);
      env(bus.gain, hitAt, [
        [0, 0.0001],
        [0.003, full ? 0.98 : 0.82],
        [0.14, full ? 0.66 : 0.44],
        [full ? 1.55 : 0.88, 0.0001],
      ], true);

      // 1. Razor-sharp supersonic electromagnetic whip-crack transient
      const crackG = G(0.0001);
      env(crackG.gain, hitAt, [[0, 0.0001], [0.002, 1.0], [0.06, 0.28], [0.24, 0.0001]], true);
      const crackBp = F('bandpass', 4200, 1.0);
      env(crackBp.frequency, hitAt, [[0, 5600], [0.20, 480]], true);
      chain(noise('white', hitAt, hitAt + 0.26), crackBp, crackG, bus);

      // 2. Massive railgun sub-bass cannon punch (240Hz -> 22Hz)
      const sub = O('sine', 240);
      env(sub.frequency, hitAt, [[0, full ? 250 : 195], [0.045, 58], [full ? 1.05 : 0.58, 22]], true);
      chain(sub, G(0.98), bus);
      sub.start(hitAt); sub.stop(hitAt + (full ? 1.12 : 0.64));

      // 3. Signature anime metallic electromagnetic rail-ring + supersonic Doppler drop
      const rail1 = O('sawtooth', 1480);
      const rail2 = O('sawtooth', 1515);
      env(rail1.frequency, hitAt, [[0, full ? 1820 : 1220], [0.16, 360], [full ? 1.22 : 0.68, 88]], true);
      env(rail2.frequency, hitAt, [[0, full ? 1865 : 1250], [0.16, 370], [full ? 1.22 : 0.68, 91]], true);
      const rLp = F('lowpass', 3800, 2.4);
      env(rLp.frequency, hitAt, [[0, 5200], [0.26, 1300], [full ? 1.32 : 0.74, 210]], true);
      chain(rail1, G(0.36), rLp);
      chain(rail2, G(0.36), rLp);
      chain(rLp, bus);
      rail1.start(hitAt); rail1.stop(hitAt + (full ? 1.38 : 0.80));
      rail2.start(hitAt); rail2.stop(hitAt + (full ? 1.38 : 0.80));

      // 4. Rolling valley sonic-boom air tear & debris rumble tail
      const boomLp = F('lowpass', 980, 0.85);
      env(boomLp.frequency, hitAt, [[0, 1550], [full ? 1.45 : 0.78, 105]], true);
      chain(noise('pink', hitAt, hitAt + (full ? 1.58 : 0.90)), boomLp, G(0.66), bus);
      return;
    }

    if (what === 'railgunLance') {
      // Snappy right-click electromagnetic lance thunder-bolt
      const bus = G(0.0001);
      const outN = chain(bus, makeDrive(), P(0.15));
      outN.connect(fg);
      outN.connect(wet);
      env(bus.gain, at, [[0, 0.0001], [0.003, 0.78], [0.09, 0.34], [0.44, 0.0001]], true);

      const z = O('sawtooth', 1750);
      env(z.frequency, at, [[0, 1980], [0.08, 440], [0.38, 125]], true);
      const bp = F('bandpass', 2600, 1.5);
      env(bp.frequency, at, [[0, 3900], [0.34, 460]], true);
      chain(z, G(0.48), bp, bus);
      z.start(at); z.stop(at + 0.44);

      const kick = O('sine', 175);
      env(kick.frequency, at, [[0, 185], [0.09, 36]], true);
      chain(kick, G(0.78), bus);
      kick.start(at); kick.stop(at + 0.36);

      chain(noise('white', at, at + 0.16), F('highpass', 1900), G(0.48), bus);
    }
  };
}
