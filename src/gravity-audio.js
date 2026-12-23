// Black Clover — Dante Zogratis Gravity Magic V2 WebAudio Synthesizer
// Completely rebuilt for visceral anime bass-boosted gravity impact:
//   - Instant chest-thumping anime bass-drop (150Hz -> 34Hz -> 23Hz with warm harmonic saturation)
//   - Shuddering FM reality-compression growl (44Hz carrier + 16-28Hz sub-FM) instead of plain sine drones
//   - Tactile concrete/timber load-bearing crunch cascades & seismic ground-smash cracks
//   - Crisp 45ms vacuum-pressure snap before Absolute Crush Slam & Singularity Implosion
//   - Dual soft-limited fg/wet buses -> punchy on both headphones & laptop speakers with zero clipping
export function gravityAudio(ctx, output, host = {}) {
  const rate = ctx.sampleRate || 48000;
  const maxHz = rate * 0.44;
  const safeHz = (v) => Math.max(20, Math.min(maxHz, Number.isFinite(v) ? v : 80));
  const safeLv = (v) => Math.max(0.0001, Number.isFinite(v) ? v : 0.0001);

  const G = (v = 1) => {
    const g = ctx.createGain();
    g.gain.value = Number.isFinite(v) ? v : 0;
    return g;
  };
  const F = (type, hz = 240, q = 0.7) => {
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = safeHz(hz);
    if (type !== 'lowshelf' && type !== 'highshelf') {
      f.Q.value = Math.max(0.25, Math.min(18, Number.isFinite(q) ? q : 0.7));
    }
    return f;
  };
  const O = (type, hz = 48) => {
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

  // Deterministic local noise fallback for offline verification
  const localNoises = {};
  const makeNoiseBuf = (kind) => {
    if (localNoises[kind]) return localNoises[kind];
    const n = Math.floor(rate * 2.5);
    const b = ctx.createBuffer(2, n, rate);
    let seed = kind === 'white' ? 4219 : kind === 'pink' ? 7901 : 2311;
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
  // Anime bass-boosted distortion factory (NEVER share a connected WaveShaper node across voices; exact 0 DC at x=0!)
  const bassBoostCurve = Float32Array.from({ length: 1025 }, (_, i) => {
    const x = ((i - 512) / 512) * 3.4;
    return Math.tanh(x + 0.16 * x * Math.abs(x)) / Math.tanh(3.4 + 0.16 * 3.4 * 3.4);
  });
  const makeBassBoost = () => {
    const w = ctx.createWaveShaper();
    w.curve = bassBoostCurve;
    return w;
  };

  const send = host.send ?? ((node) => { node.connect(output); return node; });
  const duck = host.duck ?? (() => {});
  const hear = host.hear ?? (() => ({ d: 18, pan: 0, near: 0.9 }));

  // Soft-limited foreground (`head`) + shared wet (`mix`) buses -> visceral punch with zero digital clipping
  const fg = G(0.46);
  const fgOut = G(0.52);
  chain(fg, shaper(1.55), fgOut, output);

  const wet = G(0.32);
  const wetOut = G(0.24);
  chain(wet, shaper(1.4), wetOut);
  send(wetOut, { air: 0.56, hills: 0.50 });

  let rngSeed = 314159;
  const rand = () => {
    rngSeed = (Math.imul(rngSeed, 1664525) + 1013904223) >>> 0;
    return rngSeed / 4294967296;
  };

  // ---- Signature Anime Bass-Boosted Gravity Drop ("BVVVV—BWOOOOM!!") ----
  function animeBassDrop(at, intensity = 1.0, dur = 1.25, startHz = 155, endHz = 24) {
    const bus = G(0.0001);
    const outN = chain(bus, makeBassBoost());
    outN.connect(fg);
    outN.connect(wet);

    const amp = 0.96 * intensity;
    env(bus.gain, at, [
      [0, 0.0001],
      [0.005, amp],
      [0.09, amp * 0.92],
      [dur * 0.48, amp * 0.46],
      [dur, 0.0001],
    ], true);

    // 1. Chest-punching sub pitch dive
    const sub = O('sine', safeHz(startHz));
    env(sub.frequency, at, [
      [0, safeHz(startHz)],
      [0.065, safeHz(Math.max(40, endHz * 1.9))],
      [dur * 0.45, safeHz(Math.max(26, endHz * 1.25))],
      [dur, safeHz(endHz)],
    ], true);
    chain(sub, G(0.95), bus);
    sub.start(at); sub.stop(at + dur + 0.05);

    // 2. Shuddering FM reality-warp bass growl (Black Clover / JoJo bass-boosted distortion!)
    const growl = O('sawtooth', safeHz(startHz * 0.58));
    const fm = O('sine', 24);
    const fmG = G(36 * intensity);
    env(growl.frequency, at, [[0, safeHz(startHz * 0.62)], [0.16, 46], [dur, 26]], true);
    env(fm.frequency, at, [[0, 32], [dur, 12]], true);
    env(fmG.gain, at, [[0, 48 * intensity], [dur * 0.6, 16 * intensity], [dur, 2]], true);
    const gLp = F('lowpass', 420, 1.8);
    env(gLp.frequency, at, [[0, 680], [0.22, 240], [dur, 82]], true);
    chain(fm, fmG, growl.frequency);
    chain(growl, gLp, G(0.62), bus);
    growl.start(at); growl.stop(at + dur + 0.05);
    fm.start(at); fm.stop(at + dur + 0.05);

    // 3. Crisp physical ground-crack attack transient (gives unmistakable "IMPACT!" bite)
    const snapBus = G(0.0001);
    snapBus.connect(fg);
    snapBus.connect(wet);
    env(snapBus.gain, at, [[0, 0.0001], [0.003, 0.72 * intensity], [0.032, 0.24 * intensity], [0.18, 0.0001]], true);
    const snapBp = F('bandpass', 1150, 1.3);
    env(snapBp.frequency, at, [[0, 1850], [0.06, 480], [0.18, 130]], true);
    chain(noise('pink', at, at + 0.22), snapBp, shaper(3.0), snapBus);
  }

  // ---- Tactile Stone & Timber Crush Cascade (Dry snappy roof/wall collapse under 100x weight) ----
  function rubbleCrunch(at, gain = 0.30, pan = 0, heavy = false) {
    const hits = heavy ? 3 : 2;
    for (let i = 0; i < hits; i++) {
      const t0 = at + i * (0.022 + 0.028 * rand());
      const dur = (heavy ? 0.085 : 0.055) + 0.035 * rand();
      const lv = gain * (1 - i * 0.22);
      const g = G(0.0001);
      env(g.gain, t0, [[0, 0.0001], [0.002, lv], [0.014, lv * 0.38], [dur, 0.0001]], true);
      const bp = F('bandpass', safeHz((heavy ? 540 : 880) + rand() * 680), 2.8);
      env(bp.frequency, t0, [[0, safeHz(1100 + rand() * 650)], [dur, safeHz(220)]], true);
      const pNode = P(Math.max(-0.9, Math.min(0.9, pan + (rand() - 0.5) * 0.35)));
      chain(noise('white', t0, t0 + dur + 0.02), bp, shaper(2.8), g, pNode);
      pNode.connect(fg);
      pNode.connect(wet);
    }
    if (heavy) {
      const thump = O('sine', 96);
      const tg = G(0.0001);
      env(thump.frequency, at, [[0, 102], [0.075, 38]], true);
      env(tg.gain, at, [[0, 0.0001], [0.004, gain * 0.42], [0.095, 0.0001]], true);
      const pNode = P(pan);
      chain(thump, tg, pNode);
      pNode.connect(fg);
      thump.start(at); thump.stop(at + 0.12);
    }
  }

  // ---- Reverse Air-Suction / Space-Warp Whoosh ----
  function warpSweep(at, gain = 0.34, dur = 0.38, fromHz = 360, toHz = 62, pan = 0) {
    const bus = G(0.0001);
    const pNode = P(pan);
    chain(bus, pNode);
    pNode.connect(fg);
    pNode.connect(wet);
    env(bus.gain, at, [[0, 0.0001], [dur * 0.20, gain], [dur * 0.70, gain * 0.48], [dur, 0.0001]], true);
    const f = F('bandpass', safeHz(fromHz), 2.1);
    env(f.frequency, at, [[0, safeHz(fromHz)], [dur, safeHz(toHz)]], true);
    chain(noise('pink', at, at + dur + 0.03), f, shaper(2.2), bus);
  }

  // ---- Continuous FM Reality-Compression Growl Bed (Zero plain sine hum!) ----
  let bed = null;

  function stopBed(at, fade = 0.10) {
    if (!bed) return;
    const v = bed;
    bed = null;
    try {
      v.bus.gain.cancelScheduledValues(at);
      v.bus.gain.setTargetAtTime(0.0001, at, Math.max(0.01, fade / 3.5));
      const end = at + Math.max(0.05, fade) * 2.5 + 0.06;
      for (const s of v.stuff) {
        try { s.stop(end); } catch {}
      }
    } catch {}
  }

  function startBed(at, mode = 'press') {
    stopBed(at, 0.025);
    const bus = G(0.0001);
    const stuff = [];
    chain(bus, G(mode === 'press' ? 0.28 : 0.26), fg);
    chain(bus, G(0.20), wet);
    env(bus.gain, at, [[0, 0.0001], [0.10, 1.0]], true);

    // Shuddering FM bass-compression growl (sounds like air & space physically trembling under hyper-gravity!)
    const car = O('sawtooth', mode === 'press' ? 46 : 54);
    const fm = O('sine', mode === 'press' ? 18 : 26);
    const fmG = G(mode === 'press' ? 24 : 38);
    chain(fm, fmG, car.frequency);
    const lp = F('lowpass', mode === 'press' ? 190 : 280, 2.2);
    chain(car, lp, makeBassBoost(), G(0.68), bus);
    car.start(at); fm.start(at);
    stuff.push(car, fm);

    // Sub-octave weight anchor
    const sub = O('sine', mode === 'press' ? 38 : 42);
    chain(sub, G(0.55), bus);
    sub.start(at);
    stuff.push(sub);

    // Pressurized downward wind-shear rumble
    const airF = F('bandpass', mode === 'press' ? 220 : 340, 1.7);
    const nSrc = noise('brown', at);
    chain(nSrc, airF, G(0.52), bus);
    stuff.push(nSrc);

    bed = { bus, stuff, car, fm, fmG, lp, sub, airF, mode };
  }

  function updateBed(at, charge = 0) {
    if (!bed) return;
    const c = Math.max(0, Math.min(1, Number.isFinite(charge) ? charge : 0));
    const tc = 0.045;
    if (bed.mode === 'press') {
      bed.car.frequency.setTargetAtTime(safeHz(48 - c * 16), at, tc);
      bed.sub.frequency.setTargetAtTime(safeHz(38 - c * 12), at, tc);
      bed.fm.frequency.setTargetAtTime(safeHz(16 + c * 14), at, tc);
      bed.fmG.gain.setTargetAtTime(22 + c * 32, at, tc);
      bed.lp.frequency.setTargetAtTime(safeHz(180 + c * 220), at, tc);
      bed.airF.frequency.setTargetAtTime(safeHz(240 - c * 110), at, tc);
    } else if (bed.mode === 'orb') {
      bed.car.frequency.setTargetAtTime(safeHz(52 + c * 22), at, tc);
      bed.fm.frequency.setTargetAtTime(safeHz(22 + c * 24), at, tc);
      bed.fmG.gain.setTargetAtTime(34 + c * 42, at, tc);
      bed.lp.frequency.setTargetAtTime(safeHz(260 + c * 360), at, tc);
      bed.airF.frequency.setTargetAtTime(safeHz(300 + c * 520), at, tc);
    }
  }

  // ---- Main Cue Dispatcher ----
  return function onCue(what, o = {}, at = ctx.currentTime) {
    if (what === 'gravityPressStart') {
      // Immediate crisp bass-drop impact right on click, then drops into taut FM pressure bed
      duck(at, 0.24, 0.42);
      animeBassDrop(at, 0.56, 0.34, 138, 32);
      rubbleCrunch(at + 0.02, 0.24, -0.35, false);
      startBed(at + 0.08, 'press');
      return;
    }
    if (what === 'gravityCharge') {
      updateBed(at, o?.charge ?? 0);
      return;
    }
    if (what === 'gravityCrack') {
      const pan = Number.isFinite(o?.pan) ? o.pan : (rand() * 1.2 - 0.6);
      const heavy = Boolean(o?.heavy);
      rubbleCrunch(at, heavy ? 0.24 : 0.18, pan, heavy);
      if (heavy) warpSweep(at, 0.14, 0.22, 260, 58, -pan * 0.5);
      return;
    }
    if (what === 'gravityTapSlam') {
      // Snappy short-tap instant vertical crush slam!
      stopBed(at, 0.015);
      duck(at, 0.08, 0.55);
      animeBassDrop(at, 0.96, 1.05, 165, 25);
      rubbleCrunch(at + 0.015, 0.42, -0.5, true);
      rubbleCrunch(at + 0.06, 0.36, 0.52, true);
      return;
    }
    if (what === 'gravitySlam') {
      // Sustained Presence of the Demon King -> 45ms crisp vacuum cut -> TITANIC anime bass-boosted crush slam!
      stopBed(at, 0.012);
      const charge = Math.max(0.3, Math.min(1, o?.charge ?? 0.85));
      const lead = 0.045;

      duck(at, 0.02, 0.95);
      fgOut.gain.cancelScheduledValues(at);
      fgOut.gain.setValueAtTime(0.52, at);
      fgOut.gain.linearRampToValueAtTime(0.03, at + 0.008);
      fgOut.gain.setValueAtTime(0.03, at + lead - 0.006);
      fgOut.gain.linearRampToValueAtTime(0.60, at + lead);
      wetOut.gain.cancelScheduledValues(at);
      wetOut.gain.setValueAtTime(0.24, at);
      wetOut.gain.linearRampToValueAtTime(0.02, at + 0.008);
      wetOut.gain.setValueAtTime(0.02, at + lead - 0.006);
      wetOut.gain.linearRampToValueAtTime(0.28, at + lead);

      const hitAt = at + lead;
      const dur = 1.55 + 0.65 * charge;
      animeBassDrop(hitAt, 1.15, dur, 175 + 25 * charge, 22);

      // Deep seismic fault-line rumble tail
      const rumBus = G(0.0001);
      rumBus.connect(fg);
      rumBus.connect(wet);
      env(rumBus.gain, hitAt + 0.01, [[0, 0.0001], [0.02, 0.64], [0.42, 0.28], [dur, 0.0001]], true);
      const rumLp = F('lowpass', 620, 0.85);
      env(rumLp.frequency, hitAt + 0.01, [[0, 980], [0.22, 240], [dur, 68]], true);
      chain(noise('brown', hitAt + 0.01, hitAt + dur + 0.05), rumLp, shaper(2.2), rumBus);

      // Stereo cascading masonry crush cracks
      const snaps = [
        [0.01, 0.42, -0.64, true],
        [0.045, 0.40, 0.66, true],
        [0.11, 0.34, -0.32, true],
        [0.21, 0.28, 0.46, false],
        [0.34, 0.24, -0.50, false],
      ];
      for (const [dt0, lv, pan, hv] of snaps) rubbleCrunch(hitAt + dt0, lv, pan, hv);
      return;
    }
    if (what === 'gravityOrbStart') {
      duck(at, 0.32, 0.45);
      warpSweep(at, 0.38, 0.24, 140, 560, 0);
      startBed(at + 0.03, 'orb');
      return;
    }
    if (what === 'gravityOrbLaunch') {
      stopBed(at, 0.02);
      duck(at, 0.14, 0.45);
      animeBassDrop(at, 0.82, 0.55, 130, 34);
      warpSweep(at, 0.52, 0.42, 540, 68, 0);
      startBed(at + 0.05, 'orb');
      return;
    }
    if (what === 'gravityOrbDevour') {
      const { pan, near } = hear(o ?? { x: 0, y: 2, z: 0 });
      const lv = 0.48 + 0.52 * (near ?? 0.8);
      rubbleCrunch(at, 0.32 * lv, (pan ?? 0) * 0.75, true);
      warpSweep(at, 0.26 * lv, 0.18, 320, 74, (pan ?? 0) * 0.6);
      return;
    }
    if (what === 'gravityOrbCollapse') {
      stopBed(at, 0.015);
      const { pan, near } = hear(o ?? { x: 0, y: 2, z: 0 });
      const lv = 0.60 + 0.40 * (near ?? 0.85);
      // Fast inward vacuum suck -> 40ms dead beat -> massive implosion bass-drop!
      warpSweep(at, 0.44 * lv, 0.11, 120, 820, (pan ?? 0) * 0.5);
      const hitAt = at + 0.14;
      animeBassDrop(hitAt, 1.05 * lv, 1.25, 160, 23);
      rubbleCrunch(hitAt + 0.015, 0.38 * lv, -0.5, true);
      rubbleCrunch(hitAt + 0.055, 0.34 * lv, 0.5, true);
      return;
    }
    if (what === 'gravityCancel' || what === 'gravityEnd') {
      stopBed(at, what === 'gravityCancel' ? 0.07 : 0.18);
    }
  };
}
