import { chromium } from 'playwright-core';
import { createServer } from 'node:http';
import { createReadStream, existsSync, mkdirSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { writeFile } from 'node:fs/promises';

const root = resolve('dist');
const outDir = resolve('AI_HANDOFF/evidence/DOMAIN_REMAKE');
mkdirSync(outDir, { recursive: true });

const types = {
  '.webp': 'image/webp',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.ogg': 'audio/ogg',
  '.wasm': 'application/wasm',
  '.glb': 'model/gltf-binary',
};

const server = createServer((req, res) => {
  let file = normalize(join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname)));
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!file.startsWith(root) || !existsSync(file)) return void res.writeHead(404).end();
  res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
  createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));

const browser = await chromium.launch({
  executablePath: process.env.CHROME || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  headless: true,
  args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu'],
});

const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const pageErrors = [];
page.on('pageerror', (e) => pageErrors.push('PAGE ' + e.message));
page.on('console', (m) => {
  if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) pageErrors.push(m.text());
});

await page.goto(`http://127.0.0.1:${server.address().port}/?sandbox&capture&quality=high`, { waitUntil: 'load' });
await page.waitForFunction(() => window.lab?.ready && window.lab.spells && window.lab.step, null, { timeout: 60000 });
await page.evaluate(() => {
  window.lab.begin?.();
  const dom = window.lab.renderer.domElement;
  Object.defineProperty(document, 'pointerLockElement', { get: () => dom, configurable: true });
  window.lab.step(1 / 60, 20);
});

// 1. Select KeyG (领域展开) and position near village watchtower
await page.evaluate(() => {
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyG', bubbles: true }));
  window.lab.teleport(-4, 6, -22, 19.9);
  window.lab.follow.pitch = -0.14;
  window.lab.step(1 / 60, 12);
});
const selectState = await page.evaluate(() => ({
  key: window.lab.spells.keys()[window.lab.spells.selected],
  domain: window.lab.spells.__domain,
}));

// 2. Test Left-Click Hold (0.45s then release -> snappy instant Malevolent Shrine!)
const beforeShrine = await page.evaluate(() => window.lab.ruin?.fallen ?? 0);
const shrineCharge = await page.evaluate(() => {
  const dom = window.lab.renderer.domElement;
  dom.dispatchEvent(new MouseEvent('mousedown', { button: 0, bubbles: true }));
  window.lab.step(1 / 60, 32); // ~0.53s hold
  const mid = window.lab.spells.__domain;
  window.dispatchEvent(new MouseEvent('mouseup', { button: 0, bubbles: true }));
  window.lab.step(1 / 60, 72); // rise + enter live
  return { mid, live: window.lab.spells.__domain };
});

// Capture Malevolent Shrine live (3D 14m Shrine + Torii + Blood Pool + Dismantle/Cleave Storm!)
await page.evaluate(() => {
  window.lab.step(1 / 60, 90);
});
const shrineMidState = await page.evaluate(() => ({
  domain: window.lab.spells.__domain,
  fallen: window.lab.ruin?.fallen ?? 0,
}));
await page.screenshot({ path: join(outDir, '_verify_domain_shrine_live.png') });

// Advance to Shrine Fuga (灶·开) climax (~7.4s into live)
await page.evaluate(() => {
  window.lab.step(1 / 60, 360);
});
const shrineFugaState = await page.evaluate(() => ({
  domain: window.lab.spells.__domain,
  fallen: window.lab.ruin?.fallen ?? 0,
}));
await page.screenshot({ path: join(outDir, '_verify_domain_shrine_fuga.png') });

// Finish Shrine collapse cleanly
await page.evaluate(() => {
  window.lab.step(1 / 60, 180);
});
const shrineEndState = await page.evaluate(() => window.lab.spells.__domain);

// 3. Reset ruin & test Right-Click Hold (1.0s auto-expand -> Unlimited Void!)
await page.evaluate(() => {
  window.lab.ruin?.reset?.();
  window.lab.teleport(-4, 6, -22, 19.9);
  window.lab.follow.pitch = -0.24;
  window.lab.step(1 / 60, 80); // clear cooldown
});
const beforeVoid = await page.evaluate(() => window.lab.ruin?.fallen ?? 0);
const voidCharge = await page.evaluate(() => {
  const dom = window.lab.renderer.domElement;
  dom.dispatchEvent(new MouseEvent('mousedown', { button: 2, bubbles: true }));
  window.lab.step(1 / 60, 68); // >1.0s auto-expands Unlimited Void!
  window.dispatchEvent(new MouseEvent('mouseup', { button: 2, bubbles: true }));
  window.lab.step(1 / 60, 75); // rise + enter live
  return {
    domain: window.lab.spells.__domain,
    worldPace: window.lab.spells.worldPace,
  };
});
await page.screenshot({ path: join(outDir, '_verify_domain_void_live.png') });

// Advance to Unlimited Void spatial collapse shatter (~8.4s into live)
await page.evaluate(() => {
  window.lab.step(1 / 60, 490);
});
const voidShatterState = await page.evaluate(() => ({
  domain: window.lab.spells.__domain,
  fallen: window.lab.ruin?.fallen ?? 0,
  worldPace: window.lab.spells.worldPace,
}));
await page.screenshot({ path: join(outDir, '_verify_domain_void_shatter.png') });

// Finish Void collapse and verify full recovery
await page.evaluate(() => {
  window.lab.step(1 / 60, 120);
});
const voidEndState = await page.evaluate(() => ({
  domain: window.lab.spells.__domain,
  fallen: window.lab.ruin?.fallen ?? 0,
  worldPace: window.lab.spells.worldPace,
}));

const checks = {
  selectsDomain: selectState.key === 'domain',
  shrineSnappyExpand: shrineCharge.mid.phase === 'choose' && shrineCharge.mid.kind === 'shrine' && shrineCharge.live.phase === 'live' && shrineCharge.live.shrineVisible,
  shrineSlashesAndDestroys: shrineMidState.domain.slashes > 500 && shrineMidState.fallen - beforeShrine > 0,
  shrineFugaClimaxFires: shrineFugaState.domain.fugaFired === true && shrineEndState.phase === 'idle',
  voidAutoExpandsAndFreezes: voidCharge.domain.phase === 'live' && voidCharge.domain.kind === 'void' && voidCharge.domain.voidVisible && voidCharge.worldPace <= 0.05,
  voidShattersAndRestores: voidShatterState.domain.voidShatterFired === true && voidEndState.fallen - beforeVoid > 0 && voidEndState.domain.phase === 'idle' && voidEndState.worldPace >= 0.99,
  zeroErrors: pageErrors.length === 0,
};

const result = {
  checks,
  passed: Object.values(checks).filter(Boolean).length,
  total: Object.keys(checks).length,
  selectState,
  shrineCharge,
  shrineMidState,
  shrineFallenDelta: shrineMidState.fallen - beforeShrine,
  shrineFugaState,
  shrineEndState,
  voidCharge,
  voidShatterState,
  voidFallenDelta: voidEndState.fallen - beforeVoid,
  voidEndState,
  pageErrors,
};

await writeFile(join(outDir, '_domain_remake_report.json'), JSON.stringify(result, null, 2));
console.log(JSON.stringify(result, null, 2));

await browser.close();
server.close();
process.exit(result.passed === result.total ? 0 : 1);
