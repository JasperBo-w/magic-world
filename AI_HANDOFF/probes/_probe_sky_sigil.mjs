import { chromium } from 'playwright-core';

const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  headless: true,
  args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu'],
});
const errors = [];

async function run(mode) {
  const first = mode === 'first';
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on('pageerror', (e) => errors.push(`${mode}: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(`${mode}: ${m.text()}`);
  });
  await page.goto(`http://127.0.0.1:5550/?sandbox&capture${first ? '&first' : ''}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.lab?.ready && window.lab.spells, null, { timeout: 60000 });
  await page.evaluate(() => {
    window.lab.begin?.();
    window.lab.step(1 / 60, 90);
    const i = window.lab.spells.keys().indexOf('sigil');
    window.lab.spells.select(i);
    const dom = window.lab.renderer.domElement;
    Object.defineProperty(document, 'pointerLockElement', { get: () => dom, configurable: true });
    dom.dispatchEvent(new MouseEvent('mousedown', { button: 0, bubbles: true }));
  });

  let t = 0;
  const viewSamples = [];
  const shot = async (to, name) => {
    const frames = Math.max(1, Math.round((to - t) * 60));
    await page.evaluate((n) => window.lab.step(1 / 60, n), frames);
    t = to;
    const v = await page.evaluate(() => ({
      sigil: window.lab.spells.__sigil,
      camera: window.lab.camera.position.toArray().map((n) => +n.toFixed(2)),
      errors: window.lab.errors.slice(-6),
    }));
    console.log(mode, name, JSON.stringify(v));
    if (to >= 4.5) viewSamples.push({ t: +to.toFixed(2), viewK: v.sigil.viewK });
    await page.screenshot({ path: `_verify_sky_sigil_${mode}_${name}.png` });
  };

  await shot(0.62, '1_first_layers');
  await shot(1.45, '2_layers_open');
  await shot(2.78, '3_auto_charge');
  const autoReleased = await page.evaluate(() => window.lab.spells.__sigil);
  console.log(mode, 'auto-release', JSON.stringify(autoReleased));
  await page.evaluate(() => window.dispatchEvent(new MouseEvent('mouseup', { button: 0, bubbles: true })));
  await shot(3.02, '3b_break');
  if (!first) {
    const switched = await page.evaluate(() => {
      window.lab.third = false;
      window.lab.step(1 / 60, 2);
      const a = window.lab.spells.__sigil;
      window.lab.third = true;
      window.lab.step(1 / 60, 2);
      return { duringSwitch: a, afterSwitch: window.lab.spells.__sigil };
    });
    console.log(mode, 'switch-view', JSON.stringify(switched));
  }
  await shot(3.3, '4_fall');
  await shot(3.5, '5_impact');
  await shot(3.92, '6_shock');
  await shot(4.5, '7_after_beam');
  await shot(5.35, '8_after');
  await shot(6.05, '9_camera_return');
  await shot(6.75, '10_camera_settle');
  await shot(7.3, '11_clean');
  const finish = await page.evaluate(() => ({
    sigil: window.lab.spells.__sigil,
    seal: window.lab.spells.__seal(),
    locked: window.lab.spells.atomicLocked,
    errors: window.lab.errors.slice(-8),
  }));
  console.log(mode, 'finish', JSON.stringify(finish));
  await page.evaluate(() => {
    const dom = window.lab.renderer.domElement;
    window.lab.spells.select(window.lab.spells.keys().indexOf('sigil'));
    dom.dispatchEvent(new MouseEvent('mousedown', { button: 0, bubbles: true }));
  });
  await page.evaluate(() => window.lab.step(1 / 60, 24));
  await page.evaluate(() => window.dispatchEvent(new MouseEvent('mouseup', { button: 0, bubbles: true })));
  await page.evaluate(() => window.lab.step(1 / 60, 80));
  const cancelled = await page.evaluate(() => ({
    sigil: window.lab.spells.__sigil,
    seal: window.lab.spells.__seal(),
    locked: window.lab.spells.atomicLocked,
    errors: window.lab.errors.slice(-6),
  }));
  console.log(mode, 'cancel', JSON.stringify(cancelled));
  await page.close();
  return { ...finish, cancelled, autoReleased, viewSamples };
}

const third = await run('third');
const first = await run('first');
const returnMonotonic = (views) => views.every((view, i) => i === 0 || view.viewK <= views[i - 1].viewK);
console.log('checks', JSON.stringify({
  thirdCompleted: third.sigil.completed,
  firstCompleted: first.sigil.completed,
  thirdCameraReturn: third.viewSamples.map((view) => view.viewK),
  firstCameraReturn: first.viewSamples.map((view) => view.viewK),
  thirdCameraReturnSmooth: returnMonotonic(third.viewSamples),
  firstCameraReturnSmooth: returnMonotonic(first.viewSamples),
  thirdUnlocked: !third.locked,
  firstUnlocked: !first.locked,
  autoReleasedWhileHeld: third.autoReleased.armed && first.autoReleased.armed,
  noSealResidue: third.seal.w < 0.01 && first.seal.w < 0.01,
  cancelClean: !third.cancelled.sigil.active && !first.cancelled.sigil.active && !third.cancelled.locked && !first.cancelled.locked,
  pageErrors: [...new Set(errors)],
}));
await browser.close();
