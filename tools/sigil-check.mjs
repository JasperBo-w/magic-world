import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';

guard(chromium);
const before = process.argv.includes('--before');
const out = 'AI_HANDOFF/evidence/sigil-remake/' + (before ? 'before/' : '');
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  channel: 'msedge', args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11'],
});
const report = { errors: [] };
try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 576 } });
  page.on('pageerror', e => report.errors.push(e.message));
  page.on('console', m => {
    if (m.type() === 'error' && !m.text().includes('Failed to load resource')) report.errors.push(m.text());
  });
  await page.goto('http://127.0.0.1:5551/?sandbox&capture&first');
  await page.waitForFunction(() => window.lab?.ready, null, { timeout: 60000 });
  report.build = await page.evaluate(() => {
    lab.begin();
    const dom = lab.renderer.domElement;
    Object.defineProperty(document, 'pointerLockElement', { get: () => dom, configurable: true });
    window.key = () => window.dispatchEvent(new KeyboardEvent('keydown', {code:'BracketLeft', bubbles:true}));
    window.mouse = down => dom.dispatchEvent(new MouseEvent(down ? 'mousedown' : 'mouseup', {button:0, bubbles:true}));
    lab.step(1/60, 35);
    key();
    lab.teleport(2, 4, -22, 19.9);
    lab.follow.pitch = 0.04;
    lab.step(1/60, 12);
    return document.querySelector('script[type=module][src*="index-"]')?.src;
  });
  async function sample(name, frames, press, shot = true) {
    const s = report[name] = await page.evaluate(({ frames, press }) => {
      if (press !== undefined) mouse(press);
      lab.step(1/60, frames);
      return {...lab.spells.__sigil, selected: lab.spells.keys()[lab.spells.selected], third: lab.third,
        camera:lab.camera.position.toArray(), fallen:lab.ruin?.fallen, errors:lab.errors};
    }, {frames, press});
    console.log(name, s.t, s.phase, s.drawCount, s.fallen, s.errors.length);
    if (shot) await page.screenshot({path:out+name+'.jpg',quality:94});
    report.errors.push(...s.errors);
    return s;
  }
  await sample('ready',1,undefined,false);
  await sample('draw',36,true);
  await sample('open',76);
  await sample('charge',56);
  await sample('armed',5,undefined,false);
  await sample('break',17);
  await sample('beam',25,false);
  await sample('impact',16);
  await sample('after',90);
  await sample('end',140,undefined,false);
  if (!before) {
    await page.evaluate(() => { lab.reset(); lab.third=true; lab.setNight(true,false); key(); lab.step(1/60,45); });
    await sample('tap',10,true,false);
    await sample('cancel',3,false,false);
    await sample('third',42,true);
    await sample('queued',6,false,false);
    await sample('night',126);
    await sample('nightImpact',57);
    await sample('idle',244,undefined,false);
  }
  writeFileSync(out+'result.json', JSON.stringify(report,null,2));
  const r = report;
  assert.deepEqual(r.errors,[]);
  assert.equal(r.draw.selected,'sigil');
  assert.ok(!r.draw.third && r.draw.canRelease && r.draw.viewK > .5);
  assert.ok(r.open.drawCount === 9 && r.open.talismanCount === 24 && r.open.layout.layers[0].size >= 90);
  assert.ok(r.break.armed && r.beam.locked && r.impact.struck && r.end.fallen > r.ready.fallen);
  assert.ok(!r.end.active && r.end.completed && r.end.viewK === 0);
  if (!before) {
    const {layers,orbits} = r.charge.layout;
    assert.ok(layers.every((l,i) => l.x === 0 && l.z === 0 &&
      (!i || (l.y-layers[i-1].y >= 6 && l.size < layers[i-1].size))));
    assert.ok(layers.filter(l=>l.tilt).length === 2 && orbits.filter(o=>o.tilt).length === 2);
    assert.equal(new Set(layers.map(l=>l.speed)).size, 9);
    assert.ok(r.armed.armed && r.charge.viewK===1 && r.armed.viewK===1);
    assert.ok(Math.hypot(...r.armed.camera.map((x,i)=>x-r.charge.camera[i])) < .01);
    assert.ok(!r.cancel.active && !r.cancel.struck && r.third.third && r.queued.releaseQueued);
    assert.ok(r.night.armed && r.nightImpact.struck && !r.idle.active && !r.idle.viewK);
  }
} finally { await browser.close(); }
