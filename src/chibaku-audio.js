// Cinema-grade procedural synthesis for 地爆天星 / 天碍震星 (Naruto-style heavy gravity, earth-tearing & cataclysmic dual-star impact).
export function chibakuAudio(ctx, output, host = {}) {
  const rate = ctx.sampleRate || 48000;
  const maxHz = rate * 0.44;
  const safeHz = (v) => Math.max(20, Math.min(maxHz, Number.isFinite(v) ? v : 110));
  const safeLv = (v) => Math.max(0.0001, Number.isFinite(v) ? v : 0.0001);

  const G = (v = 1) => {
    const g = ctx.createGain();
    g.gain.value = Number.isFinite(v) ? v : 0;
    return g;
  };
  const F = (type, hz = 350, q = 0.7) => {
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = safeHz(hz);
    if (type !== 'lowshelf' && type !== 'highshelf') f.Q.value = Math.max(0.25, Math.min(18, Number.isFinite(q) ? q : 0.7));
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

  // Local fallbacks when run standalone outside sound.js host
  const localNoises = {};
  const makeNoiseBuf = (kind) => {
    if (localNoises[kind]) return localNoises[kind];
    const n = Math.floor(rate * 2.5);
    const b = ctx.createBuffer(2, n, rate);
    let seed = kind === 'white' ? 1357 : kind === 'pink' ? 2468 : 7919;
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
    s.start(at, Math.random() * 1.5);
    if (until) s.stop(until);
    return s;
  });
  const shaper = host.shaper ?? ((hard = 2) => {
    const w = ctx.createWaveShaper();
    w.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh(((i - 512) / 512) * hard));
    return w;
  });
  const send = host.send ?? ((node) => { node.connect(output); return node; });
  const duck = host.duck ?? (() => {});
  const hear = host.hear ?? (() => ({ d: 28, pan: 0, near: 0.78 }));
  const play = host.play ?? (() => null);
  const thud = host.thud ?? ((at, level, lasts, to) => {
    const lp = F('lowpass', 260, 0.8), e = G(0);
    env(lp.frequency, at, [[0, 260], [lasts * 0.6, 55]], true);
    env(e.gain, at, [[0, 0.0001], [0.006, level], [lasts, 0.0001]], true);
    chain(noise('brown', at, at + lasts + 0.05), lp, e, shaper(3), to);
  });

  // ---- Continuous Gravity & Earth-Tearing Loop ----
  let loop = null;

  function stopLoop(at, fade = 0.16) {
    if (!loop) return;
    const v = loop;
    loop = null;
    try {
      v.bus.gain.cancelScheduledValues(at);
      v.bus.gain.setTargetAtTime(0.0001, at, Math.max(0.015, fade / 3.5));
      const end = at + Math.max(0.08, fade) * 2.5 + 0.08;
      for (const s of v.stuff) { try { s.stop(end); } catch {} }
    } catch {}
  }

  function startLoop(at, o) {
    stopLoop(at, 0.05);
    const { pan, near } = hear(o ?? { x: 0, y: 12, z: 0 });
    const bus = G(0.0001);
    const outPan = P((pan || 0) * 0.35);
    const stuff = [];
    send(chain(bus, outPan), { air: 0.48, hills: 0.38 });
    env(bus.gain, at, [[0, 0.0001], [0.22, 0.68 * (0.65 + 0.35 * near)]], true);

    // Layer A: 3 detuned ultra-low sub-harmonics -> lowpass -> shaper -> LFO gravity throb
    const subLp = F('lowpass', 165, 1.1);
    const subThrobG = G(0.55);
    const lfo = O('sine', 2.0);
    const lfoDepth = G(0.16);
    chain(lfo, lfoDepth, subThrobG.gain);
    lfo.start(at);
    stuff.push(lfo);

    const subs = [];
    for (const [hz, pSide, amp] of [[36.71, -0.4, 0.55], [55.0, 0.4, 0.44], [73.42, 0, 0.32]]) {
      const osc = O('sawtooth', hz);
      chain(osc, G(amp), P(pSide), subLp);
      osc.start(at);
      stuff.push(osc);
      subs.push({ osc, hz });
    }
    chain(subLp, shaper(1.8), subThrobG, bus);

    // Layer B: Ripping rock / earth / boulder grind (brown + pink through low-mid resonant filters)
    const grindLo = F('bandpass', 135, 0.9);
    const grindHi = F('bandpass', 360, 1.05);
    const grindG = G(0.28);
    const bSrc = noise('brown', at);
    const pSrc = noise('pink', at);
    chain(bSrc, grindLo, G(0.85), grindG);
    chain(pSrc, grindHi, G(0.55), grindG);
    chain(grindG, shaper(1.4), bus);
    stuff.push(bSrc, pSrc);

    // Layer C: Upward-suction gravitational vortex wind
    const windSrc = noise('pink', at);
    const windF = F('bandpass', 260, 0.95);
    const windG = G(0.18);
    chain(windSrc, windF, windG, bus);
    stuff.push(windSrc);

    loop = { bus, subLp, subThrobG, lfo, subs, grindLo, grindHi, grindG, windF, windG, stuff };
  }

  function updateLoop(at, o) {
    if (!loop) return;
    const c = Math.max(0, Math.min(1, Number(o?.charge) || 0));
    const k = 0.08;
    loop.subLp.frequency.setTargetAtTime(safeHz(150 + 210 * c), at, k);
    loop.lfo.frequency.setTargetAtTime(1.8 + 3.4 * c, at, k);
    loop.subThrobG.gain.setTargetAtTime(0.45 + 0.42 * c, at, k);
    loop.grindLo.frequency.setTargetAtTime(safeHz(120 + 300 * c), at, k);
    loop.grindHi.frequency.setTargetAtTime(safeHz(320 + 630 * c), at, k);
    loop.grindG.gain.setTargetAtTime(0.22 + 0.58 * c, at, k);
    loop.windF.frequency.setTargetAtTime(safeHz(240 + 860 * c), at, k);
    loop.windG.gain.setTargetAtTime(0.16 + 0.38 * c, at, k);
    for (const s of loop.subs) s.osc.frequency.setTargetAtTime(safeHz(s.hz * (1 + 0.06 * c)), at, k);
  }

  function hoverLoop(at, o) {
    if (!loop) startLoop(at, o);
    if (!loop) return;
    const k = 0.14;
    // Attenuate tearing grit cleanly, deepen ominous planetary orbital hum
    loop.grindG.gain.setTargetAtTime(0.05, at, k);
    loop.windG.gain.setTargetAtTime(0.11, at, k);
    loop.windF.frequency.setTargetAtTime(190, at, k);
    loop.subLp.frequency.setTargetAtTime(125, at, k);
    loop.lfo.frequency.setTargetAtTime(1.35, at, k);
    loop.subThrobG.gain.setTargetAtTime(0.42, at, k);
    for (const s of loop.subs) s.osc.frequency.setTargetAtTime(safeHz(s.hz * 0.92), at, k);
  }

  // Shared rock fracture helper
  function rockCrack(at, loHz, hiHz, dur, level, pan, q = 1.15) {
    const bp = F('bandpass', safeHz(loHz), q);
    const e = G(0.0001);
    env(bp.frequency, at, [[0, safeHz(loHz)], [dur, safeHz(hiHz)]], true);
    env(e.gain, at, [[0, 0.0001], [0.004, safeLv(level)], [dur * 0.38, safeLv(level * 0.36)], [dur, 0.0001]], true);
    send(chain(noise('pink', at, at + dur + 0.03), bp, e, shaper(1.6), P(pan)), { air: 0.45, hills: 0.42 });
  }

  return (event, o = {}, at) => {
    switch (event) {
      case 'chibakuStart': {
        const { pan, near } = hear(o);
        const lv = 0.65 + 0.35 * near;
        // Crisp double-palm clap transient (0ms & 12ms)
        for (const [dt0, hz] of [[0, 1100], [0.012, 1900]]) {
          const ce = G(0.0001);
          env(ce.gain, at + dt0, [[0, 0.0001], [0.002, 0.48 * lv], [0.045, 0.0001]], true);
          send(chain(noise('white', at + dt0, at + dt0 + 0.06), F('bandpass', hz, 1.8), ce, P(pan * 0.2)), { air: 0.35 });
        }
        // 0.36s reverse-air vacuum draw into heavy gravity ignition drop
        const inhF = F('bandpass', 140, 2.0);
        const inhE = G(0.0001);
        env(inhF.frequency, at + 0.01, [[0, 140], [0.34, 1750]], true);
        env(inhE.gain, at + 0.01, [[0, 0.0001], [0.22, 0.38 * lv], [0.36, 0.0001]], true);
        send(chain(noise('pink', at + 0.01, at + 0.39), inhF, inhE, P(pan * 0.2)), { air: 0.42 });

        const sub = O('sine', 125);
        const subE = G(0.0001);
        env(sub.frequency, at + 0.04, [[0, 125], [0.22, 36]], true);
        env(subE.gain, at + 0.04, [[0, 0.0001], [0.012, 0.68 * lv], [0.65, 0.0001]], true);
        const subBus = G(1);
        send(chain(sub, shaper(2.2), subE, P(pan * 0.25), subBus), { air: 0.45, hills: 0.35 });
        sub.start(at + 0.04); sub.stop(at + 0.72);
        thud(at + 0.04, 1.15 * lv, 0.58, subBus);

        startLoop(at + 0.08, o);
        break;
      }

      case 'chibakuCharge': {
        updateLoop(at, o);
        break;
      }

      case 'chibakuSlab': {
        const pan = Math.max(-0.85, Math.min(0.85, Number(o?.pan) || 0));
        const sz = Math.max(0.8, Math.min(4.5, Number(o?.size) || 2));
        const lv = 0.14 + sz * 0.04;
        const bp = F('bandpass', safeHz(460 + (3 - sz) * 110), 1.25);
        const e = G(0.0001);
        env(e.gain, at, [[0, 0.0001], [0.005, lv], [0.16, 0.0001]], true);
        send(chain(noise('brown', at, at + 0.2), bp, e, P(pan)), { air: 0.35 });

        const th = O('sine', 115);
        const thE = G(0.0001);
        env(th.frequency, at, [[0, 115], [0.11, 42]], true);
        env(thE.gain, at, [[0, 0.0001], [0.004, lv * 0.9], [0.14, 0.0001]], true);
        send(chain(th, thE, P(pan)), { air: 0.32 });
        th.start(at); th.stop(at + 0.16);
        play('rockbreak', { at, gain: lv * 1.4, rate: 0.85 + Math.random() * 0.25, pan, air: 0.35 });
        break;
      }

      case 'chibakuCrush': {
        const st = o?.stage ?? 1;
        const { pan, near } = hear(o);
        const lv = 0.65 + 0.35 * near;

        // 0.16s reverse-suction inhale cutting sharply into compression slam
        const inhF = F('bandpass', 180, 2.2);
        const inhE = G(0.0001);
        env(inhF.frequency, at, [[0, 180], [0.15, 2200]], true);
        env(inhE.gain, at, [[0, 0.0001], [0.12, 0.45 * lv], [0.16, 0.0001]], true);
        send(chain(noise('pink', at, at + 0.18), inhF, inhE, P(pan * 0.25)), { air: 0.38 });

        const tc = at + 0.16;
        const bus = G(lv);
        const shelf = F('lowshelf', 115);
        shelf.gain.value = 9;
        send(chain(bus, shelf, P(pan * 0.3)), { air: 0.5, hills: 0.65 });

        const sub = O('sine', 140 + st * 12);
        const subE = G(0.0001);
        env(sub.frequency, tc, [[0, 140 + st * 12], [0.18, 30]], true);
        env(subE.gain, tc, [[0, 0.0001], [0.006, 0.95], [0.85, 0.0001]], true);
        chain(sub, shaper(2.5), subE, bus);
        sub.start(tc); sub.stop(tc + 0.9);
        thud(tc, 1.35, 0.92, bus);

        // 5 staggered wide-panned crisp rock fracture cracks
        for (let i = 0; i < 5; i++) {
          const dPan = (i % 2 ? 1 : -1) * (0.25 + i * 0.14);
          rockCrack(tc + i * 0.032, 1900 - i * 240, 320, 0.19 + i * 0.03, 0.42 - i * 0.04, dPan, 1.1);
        }
        play('rockbreak', { at: tc, gain: 0.72 * lv, rate: 0.75, air: 0.45, hills: 0.5 });
        break;
      }

      case 'chibakuHover': {
        hoverLoop(at, o);
        // Subtle warm low planetary lock resonance (55Hz + 110Hz filtered, zero piercing beeps)
        const lp = F('lowpass', 240, 0.9);
        const bus = G(0.0001);
        env(bus.gain, at, [[0, 0.0001], [0.06, 0.24], [0.9, 0.0001]], true);
        send(chain(lp, bus, P(0)), { air: 0.48, hills: 0.36 });
        for (const [hz, pSide, amp] of [[55, -0.35, 0.65], [110, 0.35, 0.38]]) {
          const osc = O('triangle', hz);
          chain(osc, G(amp), P(pSide), lp);
          osc.start(at); osc.stop(at + 0.95);
        }
        break;
      }

      case 'chibakuDrop': {
        stopLoop(at, 0.08);
        const { pan, near } = hear(o);
        const lv = 0.68 + 0.32 * near;

        // Stereo atmospheric plasma rush (180 -> 2500Hz over 0.8s)
        for (const [kind, side, amp] of [['brown', -0.42, 0.72], ['pink', 0.42, 0.68]]) {
          const f = F('bandpass', 180, 0.95);
          const e = G(0.0001);
          env(f.frequency, at, [[0, 180], [0.76, 2500]], true);
          env(e.gain, at, [[0, 0.0001], [0.18, amp * lv], [0.8, 0.0001]], true);
          send(chain(noise(kind, at, at + 0.85), f, e, P(side + pan * 0.2)), { air: 0.5, hills: 0.45 });
        }
        // Lowpass-filtered detuned bass descent
        const lp = F('lowpass', 320, 1.1);
        const bE = G(0.0001);
        env(lp.frequency, at, [[0, 380], [0.75, 110]], true);
        env(bE.gain, at, [[0, 0.0001], [0.06, 0.52 * lv], [0.8, 0.0001]], true);
        send(chain(lp, shaper(2.1), bE, P(pan * 0.25)), { air: 0.45, hills: 0.4 });
        for (const [f0, f1] of [[96, 34], [99, 35.5]]) {
          const osc = O('sawtooth', f0);
          env(osc.frequency, at, [[0, f0], [0.76, f1]], true);
          chain(osc, G(0.5), lp);
          osc.start(at); osc.stop(at + 0.84);
        }
        break;
      }

      case 'chibakuTengai': {
        stopLoop(at, 0.06);
        const { pan, near } = hear(o);
        const lv = 0.72 + 0.28 * near;

        // 1. High-altitude sky-rift thunder tear (white highpass crack + pink crackle)
        const riftE = G(0.0001);
        env(riftE.gain, at, [[0, 0.0001], [0.005, 0.65 * lv], [0.24, 0.0001]], true);
        send(chain(noise('white', at, at + 0.28), F('highpass', 1800), riftE, P(pan * 0.2)), { air: 0.58, hills: 0.62 });
        rockCrack(at + 0.02, 1600, 380, 0.32, 0.45 * lv, -0.35, 0.9);
        rockCrack(at + 0.05, 1200, 290, 0.36, 0.42 * lv, 0.35, 0.9);

        // 2. Apocalyptic lowpass-filtered detuned brass-sub swell (36.7 / 37.1 / 55 / 73.4Hz)
        const brassLp = F('lowpass', 260, 1.25);
        const brassBus = G(0.0001);
        env(brassLp.frequency, at, [[0, 260], [0.42, 860], [0.95, 200]], true);
        env(brassBus.gain, at, [[0, 0.0001], [0.08, 0.62 * lv], [0.92, 0.0001]], true);
        send(chain(brassLp, shaper(2.1), brassBus, P(pan * 0.2)), { air: 0.65, hills: 0.72 });
        for (const [hz, amp, side] of [[36.71, 0.46, -0.3], [37.1, 0.46, 0.3], [55.0, 0.34, 0], [73.42, 0.26, 0]]) {
          const osc = O('sawtooth', hz);
          chain(osc, G(amp), P(side), brassLp);
          osc.start(at); osc.stop(at + 1.0);
        }

        // 3. Escalating fire-roar crescendo straight into mid-air collision
        const roarF = F('bandpass', 220, 0.85);
        const roarE = G(0.0001);
        env(roarF.frequency, at + 0.05, [[0, 220], [0.85, 1950]], true);
        env(roarE.gain, at + 0.05, [[0, 0.0001], [0.78, 0.72 * lv], [0.9, 0.0001]], true);
        send(chain(noise('pink', at + 0.05, at + 0.98), roarF, roarE, P(pan * 0.2)), { air: 0.55, hills: 0.65 });
        play('thunder', { at, gain: 0.78 * lv, rate: 0.72, air: 0.6, hills: 0.7 });
        break;
      }

      case 'chibakuCollide': {
        stopLoop(at, 0.03);
        const { pan, near } = hear(o);
        const lv = 0.58 + 0.24 * near;
        // 50ms breathless vacuum cut
        duck(at, 0.02, 0.085);
        const tb = at + 0.05;

        const bus = G(lv);
        const shelf = F('lowshelf', 115);
        shelf.gain.value = 10;
        send(chain(bus, shelf, P(pan * 0.3)), { air: 0.55, hills: 0.8 });

        // Stereo detuned saturated collision subs
        for (const [f0, f1, side] of [[125, 24, -0.62], [132, 26, 0.62]]) {
          const osc = O('sawtooth', f0);
          const lp = F('lowpass', 360, 1.1);
          const e = G(0.0001);
          env(osc.frequency, tb, [[0, f0], [0.16, f1 * 1.4], [0.78, f1]], true);
          env(lp.frequency, tb, [[0, 580], [0.65, 110]], true);
          env(e.gain, tb, [[0, 0.0001], [0.008, 0.92], [0.85, 0.0001]], true);
          chain(osc, lp, shaper(2.8), e, P(side), bus);
          osc.start(tb); osc.stop(tb + 0.92);
        }
        thud(tb, 1.7 * lv, 1.1, bus);

        // Crisp shock-crack + 8 staggered stereo boulder/plate fractures
        const snapE = G(0.0001);
        env(snapE.gain, tb, [[0, 0.0001], [0.003, 0.95], [0.11, 0.0001]], true);
        chain(noise('white', tb, tb + 0.14), F('highpass', 1150), snapE, bus);
        for (let i = 0; i < 8; i++) {
          const dPan = (i % 2 ? 1 : -1) * (0.2 + (i % 4) * 0.2);
          rockCrack(tb + i * 0.052, 2100 - i * 180, 260, 0.22 + i * 0.025, 0.44 - i * 0.03, dPan, 1.05);
        }
        play('slam', { at: tb, gain: 0.85 * lv, rate: 0.58, to: bus });
        play('rockbreak', { at: tb + 0.03, gain: 0.78 * lv, rate: 0.7, to: bus });
        break;
      }

      case 'chibakuImpact': {
        stopLoop(at, 0.03);
        const tengai = Boolean(o?.tengai);
        const { pan, near } = hear(o);
        const lv = (tengai ? 0.74 : 0.62) * (0.72 + 0.28 * near);

        // 65ms breathless vacuum cut aligned to the manga impact frame
        duck(at, 0.015, 0.095);
        const tb = at + 0.065;

        const bus = G(lv);
        const shelf = F('lowshelf', 115);
        shelf.gain.value = 11;
        send(chain(bus, shelf, P(pan * 0.3)), { air: 0.55, hills: 0.85 });

        // 1. Triple detuned saturated sub-drop (88->21, 92->23, 132->32Hz)
        const subs = [
          [88, 21, -0.66, tengai ? 2.6 : 1.9, 1.05],
          [92, 23, 0.66, tengai ? 2.6 : 1.9, 1.05],
          [132, 32, 0, tengai ? 2.1 : 1.5, 0.72],
        ];
        for (const [f0, f1, side, dur, amp] of subs) {
          const osc = O('sawtooth', f0);
          const lp = F('lowpass', 380, 1.2);
          const e = G(0.0001);
          env(osc.frequency, tb, [[0, f0], [0.22, f1 * 1.4], [dur, f1]], true);
          env(lp.frequency, tb, [[0, 620], [0.45, 210], [dur, 82]], true);
          env(e.gain, tb, [[0, 0.0001], [0.012, amp], [0.42, amp * 0.72], [dur, 0.0001]], true);
          chain(osc, lp, shaper(2.7), e, P(side), bus);
          osc.start(tb); osc.stop(tb + dur + 0.08);
        }
        // Subtle head punch (headroom-safe alongside mix -> out 0.9)
        const punch = O('sine', 92);
        const punchE = G(0.0001);
        env(punch.frequency, tb, [[0, 92], [0.22, 24]], true);
        env(punchE.gain, tb, [[0, 0.0001], [0.008, (host.send ? 0.11 : 0.45) * lv], [0.95, 0.0001]], true);
        chain(punch, shaper(1.5), punchE, output);
        punch.start(tb); punch.stop(tb + 1.0);

        thud(tb, tengai ? 1.85 : 1.55, tengai ? 1.75 : 1.35, bus);

        // 2. Crisp initial air-snap shockfront
        const snapE = G(0.0001);
        env(snapE.gain, tb, [[0, 0.0001], [0.003, 1.15], [0.14, 0.0001]], true);
        chain(noise('white', tb, tb + 0.18), F('highpass', 1300), snapE, bus);

        // 3. Massive sweeping shockwall & earth-shatter roar (2400 -> 85Hz over 3.2s)
        const blastF = F('bandpass', 2400, 0.65);
        const blastE = G(0.0001);
        env(blastF.frequency, tb, [[0, 2400], [0.55, 520], [3.1, 85]], true);
        env(blastE.gain, tb, [[0, 0.0001], [0.012, 1.15], [0.85, 0.62], [3.2, 0.0001]], true);
        chain(noise('pink', tb, tb + 3.35), blastF, blastE, bus);

        const bodyF = F('lowpass', 950, 0.7);
        const bodyE = G(0.0001);
        env(bodyF.frequency, tb, [[0, 950], [2.4, 95]], true);
        env(bodyE.gain, tb, [[0, 0.0001], [0.02, 0.92], [2.9, 0.0001]], true);
        chain(noise('brown', tb, tb + 3.05), bodyF, bodyE, bus);

        // 4. Staggered L/R stone fractures & rockslide tail (10~14 fragments)
        const fragCount = tengai ? 14 : 10;
        for (let i = 0; i < fragCount; i++) {
          const delay = 0.08 + i * 0.115;
          const panSide = (i % 2 ? 1 : -1) * (0.28 + (i % 4) * 0.18);
          rockCrack(tb + delay, 1650 - i * 85, 190, 0.24 + (i % 3) * 0.08, 0.32 / (1 + i * 0.12), panSide, 1.15);
        }

        // 5. Rolling mountain-valley brown-noise thunder echoes (0.5s, 1.2s, 2.1s, 3.2s)
        const echoes = [
          [0.5, 0.56, 360, -0.55, 1.85],
          [1.2, 0.44, 240, 0.52, 2.3],
          [2.1, 0.32, 170, -0.4, 2.7],
          [3.2, 0.22, 130, 0.32, 3.0],
        ];
        for (const [dt0, gain, cut, ePan, dur] of echoes) {
          const ee = G(0.0001);
          env(ee.gain, tb + dt0, [[0, 0.0001], [0.16, gain * lv], [dur, 0.0001]], true);
          send(chain(noise('brown', tb + dt0, tb + dt0 + dur + 0.08), F('lowpass', cut), ee, P(ePan)), { air: 0.45, hills: 0.72 });
        }

        play('boom', { at: tb, gain: 0.95, rate: tengai ? 0.45 : 0.56, to: bus });
        play('slam', { at: tb + 0.02, gain: 0.92, rate: 0.4, to: bus });
        play('quake', { at: tb + 0.04, gain: 1.0, rate: 0.46, low: 220, to: bus });
        play('rockbreak', { at: tb + 0.07, gain: 0.82, rate: 0.68, to: bus });
        break;
      }

      case 'chibakuCancel': {
        stopLoop(at, 0.16);
        const f = F('lowpass', 720, 0.8);
        const e = G(0.0001);
        env(f.frequency, at, [[0, 720], [0.24, 140]], true);
        env(e.gain, at, [[0, 0.0001], [0.02, 0.16], [0.26, 0.0001]], true);
        send(chain(noise('pink', at, at + 0.3), f, e, P(0)), { air: 0.28 });
        break;
      }
    }
  };
}
