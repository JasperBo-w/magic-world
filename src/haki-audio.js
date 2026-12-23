// Authentic One Piece-inspired Conqueror's Haki (霸王色霸气) procedural WebAudio synthesis (V3).
// Rebuilt specifically for the iconic Shanks / Fishman Island / Wano sound:
//   - ZERO musical chimes or sci-fi laser beeps
//   - Suffocating low-frequency atmospheric dread bed during Dominance Slow-Walk
//   - Rhythmic ~1.10s pressure pulse beats: reverse air-suction -> deep chest-crushing sub-drop
//     -> hollow "WUM-WUM-WUM" spatial air-ripple -> eerie ear-pressure vibration -> dry deck-cracking & plasma snaps
//   - Cataclysmic Finale Release on second click: 75ms dead vacuum cut -> monumental sub-bass shockwave,
//     multi-pulse pressure ripples, ferocious dry lightning whip cracks, and valley-echo sky-splitting thunder.
export function hakiAudio(ctx, output, host = {}) {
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
  const O = (type, hz = 55) => {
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

  // Deterministic local noise fallback for standalone offline verification
  const localNoises = {};
  const makeNoiseBuf = (kind) => {
    if (localNoises[kind]) return localNoises[kind];
    const n = Math.floor(rate * 2.5);
    const b = ctx.createBuffer(2, n, rate);
    let seed = kind === 'white' ? 5171 : kind === 'pink' ? 8423 : 3319;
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
  // Warm waveshaper factory (exact 0 DC at x=0, fresh node per voice so nodes are never double-wired)
  const warmDriveCurve = Float32Array.from({ length: 1025 }, (_, i) => {
    const x = ((i - 512) / 512) * 2.4;
    return Math.tanh(x + 0.15 * x * Math.abs(x)) / Math.tanh(2.4 + 0.15 * 2.4 * 2.4);
  });
  const makeWarmDrive = () => {
    const w = ctx.createWaveShaper();
    w.curve = warmDriveCurve;
    return w;
  };

  const send = host.send ?? ((node) => { node.connect(output); return node; });
  const duck = host.duck ?? (() => {});
  const hear = host.hear ?? (() => ({ d: 18, pan: 0, near: 0.9 }));

  // Soft-limited foreground bus routed to `head` + soft-limited wet bus routed to `mix` (air/hills)
  // Guarantees huge chest-punching headroom with zero digital clipping at ctx.destination
  const fg = G(0.44);
  const fgOut = G(0.52);
  chain(fg, shaper(1.5), fgOut, output);

  const wet = G(0.34);
  const wetOut = G(0.24);
  chain(wet, shaper(1.4), wetOut);
  send(wetOut, { air: 0.56, hills: 0.52 });

  let rngSeed = 773159;
  const rand = () => {
    rngSeed = (Math.imul(rngSeed, 1664525) + 1013904223) >>> 0;
    return rngSeed / 4294967296;
  };

  // ---- Dry, Snappy Black-Red Lightning Whip Crack ("KRAK-BZZT!" — genuine electrical discharge, not sustained hiss) ----
  function lightningCrack(at, gain = 0.36, pan = 0, dur = 0.085, scale = 1.0) {
    const bus = G(0.0001);
    const pNode = P(pan);
    chain(bus, pNode);
    pNode.connect(fg);
    pNode.connect(wet);

    // Double-transient micro-burst envelope (snap + secondary arc crackle)
    env(bus.gain, at, [
      [0, 0.0001],
      [0.002, gain],
      [0.016, gain * 0.22],
      [0.028, gain * 0.72],
      [dur * 0.65, gain * 0.18],
      [dur, 0.0001],
    ], true);

    // 1. Razor-dry high-voltage snap transient
    const bp = F('bandpass', safeHz(3200 * scale), 1.6);
    env(bp.frequency, at, [[0, safeHz(5400 * scale)], [dur, safeHz(1200 * scale)]], true);
    chain(noise('white', at, at + dur + 0.03), bp, shaper(4.2), G(0.95), bus);

    // 2. Dark low-mid electrical tear (gives black-red Haki lightning weight instead of thin static)
    const tear = O('sawtooth', safeHz(240 * scale));
    const fm = O('square', safeHz(68 + rand() * 55));
    const fmG = G(140 * scale);
    chain(fm, fmG, tear.frequency);
    env(tear.frequency, at, [[0, safeHz(360 * scale)], [dur, safeHz(72 * scale)]], true);
    const tearLp = F('lowpass', safeHz(980 * scale), 1.4);
    chain(tear, tearLp, shaper(3.0), G(0.55), bus);
    tear.start(at); tear.stop(at + dur + 0.03);
    fm.start(at); fm.stop(at + dur + 0.03);
  }

  // ---- Dry Wood / Stone Stress Crack (Shanks walking on Whitebeard's ship deck!) ----
  function deckCreakCrack(at, gain = 0.24, pan = 0) {
    const dur = 0.07 + 0.06 * rand();
    const g = G(0.0001);
    env(g.gain, at, [[0, 0.0001], [0.002, gain], [0.018, gain * 0.35], [dur, 0.0001]], true);
    const bp = F('bandpass', safeHz(620 + rand() * 480), 4.5);
    env(bp.frequency, at, [[0, safeHz(880 + rand() * 420)], [dur, safeHz(240)]], true);
    const pNode = P(pan);
    chain(noise('pink', at, at + dur + 0.02), bp, shaper(2.8), g, pNode);
    pNode.connect(fg);
    pNode.connect(wet);
  }

  // ---- Iconic One Piece Heavy Air-Crush Pressure Wave ("BWOOOOOM... WUM-WUM-WUM") ----
  function pressureWave(at, intensity = 1.0, dur = 1.15, pulses = 3, withInhale = true) {
    // 1. Optional short reverse air-suction right before the pressure slam
    const lead = withInhale ? 0.045 : 0;
    if (withInhale) {
      const inhG = G(0.0001);
      const inhF = F('bandpass', 140, 2.6);
      env(inhF.frequency, at, [[0, 120], [lead * 0.85, 760]], true);
      env(inhG.gain, at, [[0, 0.0001], [lead * 0.72, 0.24 * intensity], [lead, 0.0001]], true);
      chain(noise('pink', at, at + lead + 0.01), inhF, inhG, fg);
    }

    const hitAt = at + lead;

    // 2. MONO Chest-Crushing Sub-Bass Drop + Warm Harmonic Weight (32Hz..92Hz)
    const subBus = G(0.0001);
    const subOut = chain(subBus, makeWarmDrive());
    subOut.connect(fg);
    subOut.connect(wet);

    const amp = 0.92 * intensity;
    env(subBus.gain, hitAt, [
      [0, 0.0001],
      [0.012, amp],
      [0.14, amp * 0.88],
      [dur * 0.58, amp * 0.42],
      [dur, 0.0001],
    ], true);

    const sub = O('sine', 90);
    env(sub.frequency, hitAt, [[0, 90 + 18 * intensity], [0.14, 48], [dur * 0.55, 34], [dur, 27]], true);
    chain(sub, G(0.95), subBus);
    sub.start(hitAt); sub.stop(hitAt + dur + 0.06);

    // 3. Signature Fishman Island / Marineford Hollow "WUM-WUM-WUM" Air-Ripple Modulator
    const wubOsc = O('triangle', 68);
    const wubSaw = O('sawtooth', 46);
    const wubLp = F('lowpass', 220, 2.8);
    const wubG = G(0.58);
    const lfo = O('sine', Math.max(3.4, pulses * 2.1));
    const lfoDepth = G(0.42);
    env(lfo.frequency, hitAt, [[0, 7.2 + pulses * 0.45], [dur * 0.55, 4.2], [dur, 2.4]], true);
    env(wubOsc.frequency, hitAt, [[0, 76], [0.32, 50], [dur, 33]], true);
    env(wubSaw.frequency, hitAt, [[0, 52], [0.32, 37], [dur, 26]], true);
    env(wubLp.frequency, hitAt, [[0, 380], [0.24, 195], [dur, 88]], true);
    chain(lfo, lfoDepth, wubG.gain);
    chain(wubOsc, G(0.75), wubLp);
    chain(wubSaw, G(0.45), wubLp);
    chain(wubLp, wubG, subBus);
    wubOsc.start(hitAt); wubOsc.stop(hitAt + dur + 0.06);
    wubSaw.start(hitAt); wubSaw.stop(hitAt + dur + 0.06);
    lfo.start(hitAt); lfo.stop(hitAt + dur + 0.06);

    // 4. Hollow Pressurized Air-Whoosh Slam (physical wind/air compression wave hitting ears)
    const airF = F('bandpass', 280, 1.9);
    env(airF.frequency, hitAt, [[0, 520], [0.16, 220], [dur * 0.85, 85]], true);
    const airG = G(0.0001);
    env(airG.gain, hitAt, [[0, 0.0001], [0.015, 0.62 * intensity], [dur * 0.72, 0.14 * intensity], [dur, 0.0001]], true);
    const airNode = chain(noise('brown', hitAt, hitAt + dur + 0.05), airF, shaper(2.0), airG);
    airNode.connect(fg);
    airNode.connect(wet);

    // 5. Eerie Disorienting Ear-Pressure Vibration (beating dark low-mid resonance — NO bright bell chords!)
    const eerieBus = G(0.0001);
    eerieBus.connect(fg);
    eerieBus.connect(wet);
    env(eerieBus.gain, hitAt, [
      [0, 0.0001],
      [0.025, 0.14 * intensity],
      [dur * 0.45, 0.09 * intensity],
      [dur, 0.0001],
    ], true);
    const e1 = O('sine', 295);
    const e2 = O('sine', 301.5); // 6.5Hz unsettling binaural air-pressure beat
    const e3 = O('triangle', 610);
    const eLp = F('bandpass', 480, 2.4);
    env(e1.frequency, hitAt, [[0, 320], [dur, 240]], true);
    env(e2.frequency, hitAt, [[0, 326.5], [dur, 245]], true);
    env(e3.frequency, hitAt, [[0, 680], [dur, 420]], true);
    chain(e1, G(0.55), P(-0.32), eLp);
    chain(e2, G(0.55), P(0.32), eLp);
    chain(e3, G(0.22), eLp);
    chain(eLp, eerieBus);
    e1.start(hitAt); e1.stop(hitAt + dur + 0.05);
    e2.start(hitAt); e2.stop(hitAt + dur + 0.05);
    e3.start(hitAt); e3.stop(hitAt + dur + 0.05);
  }

  // ---- Continuous Suffocating Dread Bed (Active while Slow-Walking with Conqueror's Haki) ----
  let bed = null;

  function stopBed(at, fade = 0.14) {
    if (!bed) return;
    const v = bed;
    bed = null;
    try {
      v.bus.gain.cancelScheduledValues(at);
      v.bus.gain.setTargetAtTime(0.0001, at, Math.max(0.012, fade / 3.5));
      const end = at + Math.max(0.06, fade) * 2.5 + 0.06;
      for (const s of v.stuff) {
        try { s.stop(end); } catch {}
      }
    } catch {}
  }

  function startBed(at, mode = 'walk') {
    stopBed(at, 0.04);
    const bus = G(0.0001);
    const stuff = [];
    // Bed goes softly to fg + shared wet reverb so the atmosphere feels oppressively heavy
    const bedOut = G(mode === 'walk' ? 0.24 : 0.30);
    chain(bus, bedOut, fg);
    chain(bus, G(0.20), wet);
    env(bus.gain, at, [[0, 0.0001], [0.22, 1.0]], true);

    // Deep dark sub-pressure throb synchronized near the walking pulse tempo
    const subLp = F('lowpass', 120, 1.2);
    const throbG = G(0.68);
    const lfo = O('sine', mode === 'walk' ? 0.91 : 4.2); // 0.91Hz = ~1.10s rhythmic pulse!
    const lfoG = G(0.26);
    chain(lfo, lfoG, throbG.gain);
    lfo.start(at);
    stuff.push(lfo);

    const o1 = O('sine', mode === 'walk' ? 36 : 44);
    const o2 = O('triangle', mode === 'walk' ? 54 : 66);
    chain(o1, G(0.65), subLp);
    chain(o2, G(0.38), subLp);
    chain(subLp, shaper(1.7), throbG, bus);
    o1.start(at); o2.start(at);
    stuff.push(o1, o2);

    // Suffocating low wind-tunnel vacuum air hum
    const airLp = F('lowpass', mode === 'walk' ? 185 : 320, 1.5);
    const nSrc = noise('brown', at);
    chain(nSrc, airLp, G(0.45), bus);
    stuff.push(nSrc);

    bed = { bus, stuff, lfo, subLp, airLp, mode };
  }

  function updateBed(at, charge = 0) {
    if (!bed) return;
    const c = Math.max(0, Math.min(1, Number.isFinite(charge) ? charge : 0));
    const tc = 0.05;
    if (bed.mode === 'clash') {
      bed.lfo.frequency.setTargetAtTime(safeHz(4.2 + c * 4.5), at, tc);
      bed.subLp.frequency.setTargetAtTime(safeHz(130 + c * 210), at, tc);
      bed.airLp.frequency.setTargetAtTime(safeHz(280 + c * 750), at, tc);
    }
  }

  // ---- Main Cue Dispatcher ----
  return function onCue(what, o = {}, at = ctx.currentTime) {
    if (what === 'hakiWalkStart') {
      // First click: immediately drop ambient slightly, start suffocating dread bed, and fire opening Conqueror's beat!
      duck(at, 0.24, 0.55);
      startBed(at, 'walk');
      pressureWave(at, 0.88, 1.05, 3, true);
      lightningCrack(at + 0.048, 0.36, -0.52, 0.09, 1.05);
      lightningCrack(at + 0.095, 0.30, 0.54, 0.085, 0.88);
      deckCreakCrack(at + 0.14, 0.24, -0.35);
      return;
    }
    if (what === 'hakiBeat') {
      // Rhythmic Conqueror's Haki pulse every ~1.10s during Dominance Slow-Walk!
      const beatIdx = o?.beat ?? 1;
      const panSide = beatIdx % 2 === 0 ? 1 : -1;
      duck(at, 0.22, 0.42);
      pressureWave(at, 0.82, 0.96, 3, true);
      // Staggered dry deck-crack + fierce black-red lightning whips around the walking Conqueror
      lightningCrack(at + 0.046, 0.34, panSide * 0.56, 0.085, 0.95 + 0.22 * rand());
      lightningCrack(at + 0.115, 0.26, -panSide * 0.48, 0.075, 0.85 + 0.25 * rand());
      deckCreakCrack(at + 0.08, 0.22, -panSide * 0.40);
      if (rand() < 0.65) deckCreakCrack(at + 0.21, 0.18, panSide * 0.32);
      return;
    }
    if (what === 'hakiFinale') {
      // Second click: DEAD VACUUM SILENCE -> CATACLYSMIC CONQUEROR'S FINALE RELEASE!
      stopBed(at, 0.015);
      const lead = 0.072;
      // Crush all background noise AND dip foreground/wet tails for genuine anime vacuum cut!
      duck(at, 0.02, 0.95);
      fgOut.gain.cancelScheduledValues(at);
      fgOut.gain.setValueAtTime(0.52, at);
      fgOut.gain.linearRampToValueAtTime(0.04, at + 0.012);
      fgOut.gain.setValueAtTime(0.04, at + lead - 0.008);
      fgOut.gain.linearRampToValueAtTime(0.54, at + lead);
      wetOut.gain.cancelScheduledValues(at);
      wetOut.gain.setValueAtTime(0.24, at);
      wetOut.gain.linearRampToValueAtTime(0.03, at + 0.012);
      wetOut.gain.setValueAtTime(0.03, at + lead - 0.008);
      wetOut.gain.linearRampToValueAtTime(0.26, at + lead);

      // Subtle brief air-suction whisper into dead silence
      const inhG = G(0.0001);
      const inhF = F('bandpass', 200, 2.8);
      env(inhF.frequency, at, [[0, 160], [0.032, 1450]], true);
      env(inhG.gain, at, [[0, 0.0001], [0.018, 0.14], [0.036, 0.0001]], true);
      chain(noise('pink', at, at + 0.042), inhF, inhG, output);

      const hitAt = at + lead;
      // 1. Monumental chest-crushing sub-bass drop + 5-pulse rippling Conqueror's wave
      pressureWave(hitAt, 1.18, 2.65, 5, false);

      // 2. Sky-splitting deep thunderous pressure roar rolling into the valley hills
      const skyBus = G(0.0001);
      skyBus.connect(fg);
      skyBus.connect(wet);
      env(skyBus.gain, hitAt + 0.015, [[0, 0.0001], [0.04, 0.68], [0.75, 0.34], [2.45, 0.0001]], true);
      const skyLp = F('lowpass', 1100, 0.75);
      env(skyLp.frequency, hitAt + 0.015, [[0, 1650], [0.45, 420], [2.45, 110]], true);
      chain(noise('brown', hitAt + 0.015, hitAt + 2.6), skyLp, shaper(2.2), skyBus);

      // 3. Ferocious stereo barrage of jagged Wano black-red lightning whip cracks
      const cracks = [
        [0.0, 0.48, -0.72, 0.11, 1.05],
        [0.032, 0.46, 0.74, 0.10, 0.88],
        [0.085, 0.42, -0.28, 0.095, 1.18],
        [0.16, 0.36, 0.52, 0.09, 0.92],
        [0.27, 0.30, -0.62, 0.085, 1.12],
        [0.42, 0.24, 0.36, 0.08, 0.86],
      ];
      for (const [dt0, lv, pan, d, sc] of cracks) lightningCrack(hitAt + dt0, lv, pan, d, sc);
      return;
    }
    if (what === 'hakiWave') {
      const idx = Math.max(0, Math.min(5, o?.index ?? 0));
      const pan = idx % 2 ? 0.52 : -0.52;
      const lv = Math.max(0.18, 0.38 - idx * 0.05);
      lightningCrack(at, lv, pan, 0.085, 0.92 + idx * 0.06);
      const sub = O('sine', 54);
      const g = G(0.0001);
      env(sub.frequency, at, [[0, 62], [0.36, 28]], true);
      env(g.gain, at, [[0, 0.0001], [0.01, lv * 0.65], [0.42, 0.0001]], true);
      chain(sub, g, P(pan * 0.45), wet);
      sub.start(at); sub.stop(at + 0.46);
      return;
    }
    if (what === 'hakiSpark') {
      const c = Math.max(0, Math.min(1, o?.charge ?? 0.5));
      const pan = Number.isFinite(o?.pan) ? o.pan : (rand() * 1.4 - 0.7);
      lightningCrack(at, 0.16 + 0.18 * c, pan, 0.065 + 0.03 * rand(), 0.88 + 0.35 * rand());
      return;
    }
    if (what === 'hakiClashCharge') {
      startBed(at, 'clash');
      lightningCrack(at + 0.015, 0.24, -0.35, 0.07, 1.1);
      return;
    }
    if (what === 'hakiCharge') {
      updateBed(at, o?.charge ?? 0);
      return;
    }
    if (what === 'hakiClashFire') {
      stopBed(at, 0.02);
      const charge = Math.max(0.25, Math.min(1, o?.charge ?? 0.7));
      duck(at, 0.06, 0.65);
      pressureWave(at, 0.96 + 0.18 * charge, 1.55, 3, true);
      const hitAt = at + 0.045;
      const whooshF = F('bandpass', 1200, 1.6);
      const whooshG = G(0.0001);
      env(whooshF.frequency, hitAt, [[0, 1800], [0.16, 520], [0.62, 140]], true);
      env(whooshG.gain, hitAt, [[0, 0.0001], [0.012, 0.54], [0.65, 0.0001]], true);
      const wn = chain(noise('pink', hitAt, hitAt + 0.72), whooshF, shaper(2.4), whooshG);
      wn.connect(fg);
      wn.connect(wet);
      lightningCrack(hitAt, 0.46, -0.45, 0.10, 1.08);
      lightningCrack(hitAt + 0.045, 0.42, 0.48, 0.095, 0.86);
      return;
    }
    if (what === 'hakiClashBoom') {
      const { pan, near } = hear(o ?? { x: 0, y: 2, z: 0 });
      const lv = 0.58 + 0.42 * (near ?? 0.8);
      pressureWave(at, 0.86 * lv, 1.35, 2, false);
      lightningCrack(at, 0.40 * lv, (pan ?? 0) * 0.55, 0.10, 0.92);
      return;
    }
    if (what === 'hakiCancel' || what === 'hakiEnd') {
      stopBed(at, what === 'hakiCancel' ? 0.08 : 0.24);
    }
  };
}
