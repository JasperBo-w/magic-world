import { chromium } from 'playwright-core';
import fs from 'node:fs';
import assert from 'node:assert/strict';

const mode = process.argv[2] || 'default';
const port = process.argv[3] || 5551;
const dir = `AI_HANDOFF/evidence/gravity/${mode}/`;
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

  await page.goto(`http://127.0.0.1:${port}/?sandbox&capture&slow`);
  await page.waitForFunction(() => window.lab?.ready, null, { timeout: 90000 });

  if (mode === 'night') await page.evaluate(() => lab.setNight(true, true));
  await page.evaluate((isThird) => {
    lab.third = isThird;
    // Stand facing the market/tavern buildings for Presence of the Demon King & Singularity verification
    lab.teleport(-18, 36, -22, 48);
    lab.spells.select(lab.spells.keys().indexOf('gravity'));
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
        return {
          name: '',
          ...s.__gravity,
          selected: s.selected,
          broken: lab.ruin?.broken ?? 0,
          errors: [...lab.errors],
        };
      },
      [steps, actionFn],
    );
    state.name = name;
    frames.push(state);
    console.log(name, state.phase, 'charge=' + state.charge, 'disc=' + state.discVisible, 'orb=' + state.orbVisible, 'broken=' + state.broken);
    if (snapShot) {
      await page.screenshot({ path: `${dir}${name}.jpg`, quality: 92 });
    }
    return state;
  };

  // Flow 1: Left-click Hold Presence of the Demon King (魔王的御前) -> Release Absolute Crush Slam
  const p1 = await stepBatch('press_hold', 22, 's.press();', true);
  const slam = await stepBatch('crush_slam', 6, 's.release();', true);
  const slamAfter = await stepBatch('after_slam', 36, '', true);

  // Flow 2: Reset -> Right-click Gravity Singularity (重力奇点)
  await stepBatch('reset1', 6, 'lab.reset();');
  await page.evaluate((isThird) => {
    lab.third = isThird;
    lab.teleport(-18, 36, -22, 48);
    lab.spells.select(lab.spells.keys().indexOf('gravity'));
  }, mode === 'third');
  const oCh = await stepBatch('orb_charge', 14, 's.pressRight();', true);
  const oFly = await stepBatch('orb_flight', 20, 's.releaseRight();', true);
  const oCol = await stepBatch('orb_collapse', 28, '', true);
  const oEnd = await stepBatch('after_orb', 24, '');

  // Flow 3: Switch spell cancel & reset cleanup
  await stepBatch('switch_press', 10, 's.press();');
  const swCancel = await stepBatch('switch_cancel', 2, 's.release(); s.select(0);');
  const finalReset = await stepBatch('final_reset', 2, 'lab.reset();');

  fs.writeFileSync(`${dir}report.json`, JSON.stringify({ mode, frames, errors }, null, 2));

  assert.equal(p1.phase, 'press');
  assert.equal(p1.discVisible, true);
  assert(p1.broken > 100, `expected sustained vertical crush damage > 100, got ${p1.broken}`);
  assert.equal(slam.phase, 'slam');
  assert(slamAfter.broken > p1.broken, `expected slam to crush even more structures`);
  assert.equal(slamAfter.phase, 'idle');
  assert.equal(oCh.phase, 'orbCharge');
  assert.equal(oCh.orbVisible, true);
  assert.equal(oFly.phase, 'orbFlight');
  assert(oEnd.phase === 'idle');
  assert.equal(swCancel.phase, 'idle');
  assert.equal(finalReset.phase, 'idle');
  assert.equal(finalReset.discVisible, false);
  assert.equal(finalReset.orbVisible, false);
  assert(frames.every((f) => f.errors.length === 0), `runtime frame errors: ${JSON.stringify(frames.map((f) => f.errors))}`);
  assert.equal(errors.length, 0, `page/console errors: ${errors.join('; ')}`);
} finally {
  await browser.close();
}
