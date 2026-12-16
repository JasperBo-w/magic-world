import { chromium } from 'playwright-core';
import fs from 'node:fs';
import assert from 'node:assert/strict';

const mode = process.argv[2] || 'default';
const dir = `AI_HANDOFF/evidence/chibaku/${mode}/`;
fs.mkdirSync(dir, { recursive: true });

const browser = await chromium.launch({
  executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  args: ['--enable-unsafe-swiftshader'],
});

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  const frames = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && /shader|GL_INVALID|Error/i.test(m.text())) errors.push(m.text());
  });

  await page.goto('http://127.0.0.1:5551/?sandbox&capture&slow');
  await page.waitForFunction(() => window.lab?.ready, null, { timeout: 90000 });

  if (mode === 'night') await page.evaluate(() => lab.setNight(true, true));
  await page.evaluate((isThird) => {
    lab.third = isThird;
    lab.teleport(0, 28, 0, -10);
    lab.spells.select(lab.spells.keys().indexOf('chibaku'));
  }, mode === 'third');

  const stepBatch = async (name, steps, actionFn = null, snapShot = false) => {
    const state = await page.evaluate(
      ([steps, fnStr]) => {
        const { spells: s, post } = lab;
        const render = post.render;
        if (fnStr) new Function('s', 'lab', fnStr)(s, lab);
        try {
          post.render = () => {};
          if (steps > 1) lab.step(0.05, steps - 1);
        } finally {
          post.render = render;
        }
        lab.step(0.05);
        const st = {
          name: '',
          ...s.__chibaku,
          selected: s.selected,
          errors: [...lab.errors],
        };
        return st;
      },
      [steps, actionFn],
    );
    state.name = name;
    frames.push(state);
    console.log(name, state.phase, 'R=' + state.R, 'slabs=' + state.slabs, 'ink=' + state.ink, 'tengai=' + state.tengai);
    if (snapShot) {
      await page.screenshot({ path: `${dir}${name}.jpg`, quality: 92 });
    }
    return state;
  };

  // Flow 1: Gather -> Crush -> Hover -> Left-click Drop -> Impact -> After -> Reset
  const g0 = await stepBatch('gather', 28, 's.press();', true);
  const cr = await stepBatch('crush', 32, '', true);
  const hv = await stepBatch('hover', 12, 's.release();', true);
  const dr = await stepBatch('drop', 9, 's.press();', true);
  await stepBatch('drop_release_btn', 1, 's.release();');
  const imp = await stepBatch('impact', 8, '', true);
  const impBoom = await stepBatch('impact_boom', 8, '', true);
  const aft1 = await stepBatch('after', 48, '');

  // Flow 2: Gather -> Hover -> Right-click Tengai Shinsei (dual-star smash!)
  await stepBatch('reset1', 10, 'lab.reset();');
  await page.evaluate(() => {
    lab.teleport(0, 28, 0, -10);
    lab.spells.select(lab.spells.keys().indexOf('chibaku'));
  });
  await stepBatch('gather2', 52, 's.press();');
  await stepBatch('hover2', 6, 's.release();');
  const tSky = await stepBatch('tengai_sky', 10, 's.pressRight();', true);
  await stepBatch('tengai_release_rmb', 1, 's.releaseRight();');
  const tCol = await stepBatch('tengai_collide', 9, '', true);
  const tImp = await stepBatch('tengai_impact', 12, '', true);
  const tBoom = await stepBatch('tengai_boom', 10, '', true);
  const aft2 = await stepBatch('after2', 100, '');

  // Flow 3: Early cancel (< 0.45s), spell switch cancel, and reset cleanup
  const earlyPress = await stepBatch('early_press', 4, 's.press();');
  const earlyCancel = await stepBatch('early_release', 2, 's.release();');
  const switchGather = await stepBatch('switch_gather', 20, 's.press();');
  const switchCancel = await stepBatch('switch_select', 2, 's.release(); s.select(0);');
  const postReset = await stepBatch('final_reset', 2, 'lab.reset();');

  fs.writeFileSync(`${dir}report.json`, JSON.stringify({ mode, frames, errors }, null, 2));

  assert.equal(g0.phase, 'gather');
  assert(cr.R > 8, `expected R > 8 during crush, got ${cr.R}`);
  assert(cr.slabs > 40, `expected slabs > 40 during crush, got ${cr.slabs}`);
  assert.equal(hv.phase, 'hover');
  assert.equal(dr.phase, 'drop');
  assert(imp.phase === 'after' || imp.phase === 'idle', `expected impact phase after/idle, got ${imp.phase}`);
  assert.equal(aft1.phase, 'idle');
  assert.equal(tSky.phase, 'tengai');
  assert.equal(tCol.collided, true);
  assert(tImp.tengai === true && (tImp.phase === 'after' || tImp.phase === 'idle'));
  assert.equal(aft2.phase, 'idle');
  assert.equal(earlyPress.phase, 'gather');
  assert.equal(earlyCancel.phase, 'idle');
  assert.equal(switchGather.phase, 'gather');
  assert.equal(switchCancel.phase, 'idle');
  assert.equal(postReset.phase, 'idle');
  assert.equal(postReset.slabs, 0);
  assert(frames.every((f) => f.errors.length === 0), `runtime frame errors: ${JSON.stringify(frames.map((f) => f.errors))}`);
  assert.equal(errors.length, 0, `page/console errors: ${errors.join('; ')}`);
} finally {
  await browser.close();
}
