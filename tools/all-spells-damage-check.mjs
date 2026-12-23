import { chromium } from 'playwright-core';

const browser = await chromium.launch({
  executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
});

const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto('http://127.0.0.1:5551/?sandbox&capture&nosound&slow', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForFunction(() => window.lab?.ready === true, null, { timeout: 60000 });
  await page.evaluate(() => window.lab.begin?.());

  // Test EVERY offensive spell against the active Obsidian Titan Boss in the Roman Colosseum!
  // Each test resets & summons Boss at [0, -340], places player facing Boss cleanly, casts the spell,
  // advances simulation, and records exact HP delta!
  const testSpecs = [
    { key: 'fire', dist: 16, hold: 0.45, after: 1.4 },
    { key: 'frost', dist: 16, hold: 0.2, after: 2.2 },
    { key: 'wind', dist: 14, hold: 0.4, after: 1.4 },
    { key: 'explosion', dist: 20, hold: 3.4, after: 1.2 },
    { key: 'singularity', dist: 36, hold: 0.15, after: 3.5 },
    { key: 'tornado', dist: 22, hold: 1.8, after: 2.2 },
    { key: 'cleave', dist: 15, custom: 'cleave' },
    { key: 'cleave', label: 'cleave_rmb', dist: 15, rmb: true, hold: 0.15, after: 1.0 },
    { key: 'gather', dist: 24, custom: 'gather' },
    { key: 'zenith', dist: 20, pitch: 0.02, hold: 2.2, after: 4.5 },
    { key: 'meteor', dist: 20, hold: 0.6, after: 2.4 },
    { key: 'sigil', dist: 20, hold: 2.6, after: 4.5 },
    { key: 'atomic', dist: 14, hold: 1.0, after: 5.5 },
    { key: 'purple', dist: 22, hold: 1.6, after: 2.2 },
    { key: 'blue', dist: 18, hold: 0.7, after: 2.2 },
    { key: 'red', dist: 18, hold: 0.9, after: 2.0 },
    { key: 'domain', label: 'domain_shrine', dist: 14, hold: 1.15, after: 3.0 },
    { key: 'domain', label: 'domain_void', dist: 14, rmb: true, hold: 1.15, after: 3.0 },
    { key: 'theworld', dist: 7, custom: 'theworld' },
    { key: 'kirin', dist: 24, hold: 2.1, after: 3.2 },
    { key: 'shinra', dist: 14, hold: 0.25, after: 1.4 },
    { key: 'babylon', dist: 18, hold: 1.1, after: 1.8 },
    { key: 'jce', dist: 18, hold: 0.2, after: 1.5 },
    { key: 'susanoo', dist: 18, custom: 'susanoo' },
    { key: 'quake', label: 'quake_left', dist: 14, hold: 0.55, after: 1.8 },
    { key: 'quake', label: 'quake_right', dist: 14, rmb: true, hold: 0.55, after: 1.8 },
    { key: 'bloom', dist: 18, hold: 0.7, after: 2.4 },
    { key: 'chibaku', dist: 20, custom: 'chibaku' },
    { key: 'senbon', dist: 18, hold: 1.6, after: 2.8 },
    { key: 'solar', dist: 18, hold: 0.8, after: 2.4 },
    { key: 'haki', dist: 14, custom: 'haki' },
    { key: 'gravity', dist: 18, hold: 0.9, after: 1.6 },
    { key: 'railgun', dist: 22, hold: 0.8, after: 1.2 },
  ];

  const results = [];
  for (const spec of testSpecs) {
    const res = await page.evaluate((s) => {
      window.lab.reset();
      window.lab.step(1 / 30, 5);
      window.lab.altar.summon(0, -340);
      // Advance through summoning ritual until Boss is active!
      for (let k = 0; k < 120; k++) {
        window.lab.step(1 / 20, 1);
        if (window.lab.altar.debug.phase === 'active') break;
      }
      const b0 = window.lab.altar.debug;
      // Place player facing straight at Boss chest
      window.lab.walker.place(b0.x - s.dist, b0.z, Math.PI * 0.5);
      window.lab.walker.pitch = s.pitch ?? 0.04;
      window.lab.step(1 / 30, 3);

      const keys = window.lab.spells.keys();
      const idx = keys.indexOf(s.key);
      if (idx < 0) return { name: s.label || s.key, err: 'missing_key' };
      window.lab.spells.select(idx);
      window.lab.step(1 / 30, 2);
      const hpBefore = window.lab.altar.debug.hp;

      if (s.custom === 'cleave') {
        // 1st click opens brush ('aim'), 2nd press + steer draws stroke ('draw'), release + wait fires ('strike')!
        window.lab.spells.press();
        window.lab.step(1 / 30, 3);
        window.lab.spells.release();
        window.lab.step(1 / 30, 3);
        window.lab.spells.press();
        window.lab.step(1 / 30, 2);
        window.lab.spells.cleave?.steer?.(260, 40);
        window.lab.step(1 / 30, 4);
        window.lab.spells.cleave?.steer?.(260, -20);
        window.lab.step(1 / 30, 3);
        window.lab.spells.release();
        window.lab.step(1 / 20, 40);
      } else if (s.custom === 'gather') {
        // Hold > 2.6s so Gather rises into 'gather' phase, then release so the moon slams down!
        window.lab.walker.place(b0.x + 28, b0.z + 36, Math.atan2(-28, -36));
        window.lab.spells.press();
        window.lab.step(1 / 20, 72);
        window.lab.spells.release();
        window.lab.step(1 / 20, 120);
      } else if (s.custom === 'chibaku') {
        // 1st hold gathers Chibaku core into 'hover', 2nd click drops it onto the Boss!
        window.lab.spells.press();
        window.lab.step(1 / 20, 46);
        window.lab.spells.release();
        window.lab.step(1 / 20, 14);
        window.lab.spells.press();
        window.lab.step(1 / 20, 4);
        window.lab.spells.release();
        window.lab.step(1 / 20, 45);
      } else if (s.custom === 'theworld') {
        // Left click activate time-stop, then right click punch barrage!
        window.lab.spells.press();
        window.lab.step(1 / 30, 3);
        window.lab.spells.release();
        window.lab.step(1 / 30, 4);
        window.lab.spells.pressRight();
        window.lab.step(1 / 30, 35);
        window.lab.spells.releaseRight();
        window.lab.step(1 / 30, 15);
      } else if (s.custom === 'susanoo') {
        // Awaken Susanoo, then slash!
        window.lab.spells.press();
        window.lab.step(1 / 30, 3);
        window.lab.spells.release();
        window.lab.step(1 / 20, 45);
        const b1 = window.lab.altar.debug;
        window.lab.walker.place(b1.x - s.dist, b1.z, Math.PI * 0.5);
        window.lab.spells.press();
        window.lab.step(1 / 30, 4);
        window.lab.spells.release();
        window.lab.step(1 / 20, 35);
      } else if (s.custom === 'haki') {
        // Toggle walk, let rhythmic pulse hit, then toggle finale!
        window.lab.spells.press();
        window.lab.step(1 / 30, 3);
        window.lab.spells.release();
        window.lab.step(1 / 20, 28);
        window.lab.spells.press();
        window.lab.step(1 / 30, 3);
        window.lab.spells.release();
        window.lab.step(1 / 20, 20);
      } else {
        if (s.rmb) window.lab.spells.pressRight();
        else window.lab.spells.press();
        const holdSteps = Math.max(2, Math.round(s.hold * 30));
        window.lab.step(1 / 30, holdSteps);
        if (s.rmb) window.lab.spells.releaseRight();
        else window.lab.spells.release();
        const afterSteps = Math.max(5, Math.round(s.after * 25));
        window.lab.step(1 / 25, afterSteps);
      }

      const hpAfter = window.lab.altar.debug.hp;
      return {
        name: s.label || s.key,
        hpBefore,
        hpAfter,
        dealt: hpBefore - hpAfter,
        ok: hpAfter < hpBefore,
      };
    }, spec);
    results.push(res);
  }

  const passed = results.filter((r) => r.ok).length;
  const failed = results.filter((r) => !r.ok);
  console.log(`ALL_SPELLS_DAMAGE: ${passed}/${results.length} PASSED`);
  for (const r of results) {
    console.log(`  ${r.ok ? 'PASS' : 'FAIL'} ${r.name.padEnd(16)} dealt=${String(r.dealt).padStart(4)} (${r.hpBefore} -> ${r.hpAfter})`);
  }
  console.log('ERRORS:', errors.length, errors);
  if (failed.length > 0) process.exitCode = 1;
} finally {
  await browser.close();
}
