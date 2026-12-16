import { chromium } from 'playwright-core';
import { createServer } from 'node:http';
import { createReadStream, existsSync, mkdirSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { writeFile } from 'node:fs/promises';

const root = resolve('dist');
const outDir = resolve('AI_HANDOFF/evidence/NAV_GUARD');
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
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/prev') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return void res.end('<!doctype html><title>PREV_PAGE</title><h1>Previous Page</h1>');
  }
  let file = normalize(join(root, decodeURIComponent(url.pathname)));
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!file.startsWith(root) || !existsSync(file)) return void res.writeHead(404).end();
  res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
  createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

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

// Start from a previous page in browser history so Back WOULD leave the game if unguarded!
await page.goto(`${base}/prev`, { waitUntil: 'load' });
await page.goto(`${base}/?sandbox&nosound&quality=high`, { waitUntil: 'load' });
await page.waitForFunction(() => window.lab?.ready && window.lab.spells, null, { timeout: 60000 });
// Click to begin playing (arms the history sandwich guard)
await page.mouse.click(640, 360);
await page.waitForTimeout(250);

const armedState = await page.evaluate(() => ({
  url: location.href,
  guard: window.lab.backGuard?.(),
  pausedHidden: document.getElementById('pause')?.hidden ?? true,
}));

// Simulate right-click drag left & right + contextmenu + side mouse buttons (button 3 & 4)
const mouseBlock = await page.evaluate(() => {
  const dom = window.lab.renderer.domElement;
  const ctx = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2 });
  dom.dispatchEvent(ctx);
  const b3 = new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 3 });
  window.dispatchEvent(b3);
  const b4 = new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 4 });
  window.dispatchEvent(b4);
  const pm = new MouseEvent('mousemove', { bubbles: true, cancelable: true, buttons: 2, movementX: -40, movementY: 0 });
  window.dispatchEvent(pm);
  return {
    contextMenuBlocked: ctx.defaultPrevented,
    sideBackBlocked: b3.defaultPrevented,
    sideForwardBlocked: b4.defaultPrevented,
    rightDragMoveBlocked: pm.defaultPrevented,
  };
});

// Trigger 5 real Back traversals and 5 real Forward traversals while in-game!
const steps = [];
for (let i = 0; i < 5; i++) {
  await page.evaluate(() => history.back());
  await page.waitForTimeout(150);
  steps.push({ op: `back${i + 1}`, ...(await page.evaluate(() => ({ path: location.pathname, search: location.search, guard: window.lab.backGuard?.() }))) });
}
for (let i = 0; i < 5; i++) {
  await page.evaluate(() => history.forward());
  await page.waitForTimeout(150);
  steps.push({ op: `fwd${i + 1}`, ...(await page.evaluate(() => ({ path: location.pathname, search: location.search, guard: window.lab.backGuard?.() }))) });
}

const afterNav = await page.evaluate(() => ({
  url: location.href,
  stayedInGame: location.search.includes('sandbox'),
  guard: window.lab.backGuard?.(),
  pausedHidden: document.getElementById('pause')?.hidden ?? true,
}));

const checks = {
  armedOnActiveSlot: armedState.guard?.armed === true && armedState.guard?.slot === 'active',
  mouseGesturesAndSideButtonsBlocked: mouseBlock.contextMenuBlocked && mouseBlock.sideBackBlocked && mouseBlock.sideForwardBlocked && mouseBlock.rightDragMoveBlocked,
  backAndForwardSwallowedInGame: afterNav.stayedInGame && steps.every((s) => s.path === '/' && s.search.includes('sandbox')) && afterNav.guard?.blocked >= 5 && afterNav.guard?.slot === 'active',
  neverPausedGame: afterNav.pausedHidden === true,
  zeroErrors: pageErrors.length === 0,
};

const result = {
  checks,
  passed: Object.values(checks).filter(Boolean).length,
  total: Object.keys(checks).length,
  armedState,
  mouseBlock,
  steps,
  afterNav,
  pageErrors,
};

await writeFile(join(outDir, '_nav_guard_report.json'), JSON.stringify(result, null, 2));
console.log(JSON.stringify(result, null, 2));

await browser.close();
server.close();
process.exit(result.passed === result.total ? 0 : 1);
