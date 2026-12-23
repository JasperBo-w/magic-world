import { chromium } from 'playwright-core';
import fs from 'node:fs';
import assert from 'node:assert/strict';

const port = process.argv[2] || 5551;
const dir = 'AI_HANDOFF/evidence/aerial/';
fs.mkdirSync(dir, { recursive: true });

const browser = await chromium.launch({
  executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  args: ['--enable-unsafe-swiftshader'],
});

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto(`http://127.0.0.1:${port}/?sandbox&capture&slow`);
  await page.waitForFunction(() => window.lab?.ready, null, { timeout: 90000 });

  const flyUp = async () => {
    await page.evaluate(() => {
      lab.reset();
      lab.third = true;
      lab.walker.place(0, 12, 0);
      lab.walker.flying = true;
      lab.walker.feet.y = lab.world.ground(0, 12) + 22;
      lab.walker.vel.set(0, 0, 0);
      lab.walker.pitch = 0.04;
      lab.step(0.05, 4);
    });
  };

  const snapCast = async (name, key, steps, afterFn = '') => {
    await flyUp();
    const res = await page.evaluate(([k, n, after]) => {
      const s = lab.spells;
      s.select(s.keys().indexOf(k));
      s.press();
      const render = lab.post.render;
      try {
        lab.post.render = () => {};
        if (n > 1) lab.step(0.05, n - 1);
      } finally {
        lab.post.render = render;
      }
      if (after) new Function('s', 'lab', after)(s, lab);
      lab.step(0.05);
      return {
        playerY: +lab.walker.feet.y.toFixed(2),
        groundY: +lab.world.ground(lab.walker.feet.x, lab.walker.feet.z).toFixed(2),
        shinra: s.__shinra,
        gravity: s.__gravity,
        senbon: s.__senbon,
        errors: [...lab.errors],
      };
    }, [key, steps, afterFn]);
    console.log(name, 'playerY=' + res.playerY, 'groundY=' + res.groundY, 'errs=' + res.errors.length);
    await page.screenshot({ path: `${dir}${name}.jpg`, quality: 92 });
    assert(res.playerY > res.groundY + 15, `expected player flying >15m above ground`);
    assert.equal(res.errors.length, 0);
    return res;
  };

  await snapCast('aerial_haki', 'haki', 6);
  await snapCast('aerial_shinra', 'shinra', 6, 's.release(); lab.step(0.05, 3);');
  await snapCast('aerial_senbon', 'senbon', 24);
  await snapCast('aerial_gravity', 'gravity', 10);

  assert.equal(errors.length, 0, `page errors: ${errors.join('; ')}`);
  fs.writeFileSync(`${dir}report.json`, JSON.stringify({ ok: true, errors }, null, 2));
} finally {
  await browser.close();
}
