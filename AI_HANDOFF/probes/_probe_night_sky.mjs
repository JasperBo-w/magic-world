import { chromium } from 'playwright-core';
import { createServer } from 'node:http';
import { createReadStream, existsSync, mkdirSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { writeFile } from 'node:fs/promises';

const root = resolve('dist');
const outDir = resolve('AI_HANDOFF/evidence/NIGHT');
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
const baseUrl = `http://127.0.0.1:${server.address().port}`;

const browser = await chromium.launch({
  executablePath: process.env.CHROME || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  headless: true,
  args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu'],
});

const pageErrors = [];

// Part A: Live sandbox page — verify real KeyL keyboard toggle + HUD #sky-tip
const livePage = await browser.newPage({ viewport: { width: 1280, height: 720 } });
livePage.on('pageerror', (e) => pageErrors.push('LIVE_PAGE ' + e.message));
livePage.on('console', (m) => {
  if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) pageErrors.push('LIVE ' + m.text());
});
await livePage.goto(`${baseUrl}/?sandbox&nosound&quality=high`, { waitUntil: 'load' });
await livePage.waitForFunction(() => window.lab?.ready && window.lab.spells, null, { timeout: 60000 });
// Start the game via mousedown (same as real user)
await livePage.mouse.click(640, 360);
await livePage.waitForTimeout(150);
const liveKeyLCheck = await livePage.evaluate(async () => {
  const before = { night: window.lab.night, tip: document.querySelector('#sky-tip .w')?.textContent, tipVisible: !document.getElementById('sky-tip')?.hidden };
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyL', bubbles: true }));
  await new Promise((r) => setTimeout(r, 450));
  const mid = { night: window.lab.night, tip: document.querySelector('#sky-tip .w')?.textContent };
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyL', bubbles: true }));
  await new Promise((r) => setTimeout(r, 350));
  const rev = { night: window.lab.night, tip: document.querySelector('#sky-tip .w')?.textContent };
  return { before, mid, rev };
});
await livePage.close();

// Part B: Deterministic capture page — exact Dusk / Night Meadow / Milky Way Sky / VFX screenshots & luminance checks
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => pageErrors.push('CAP_PAGE ' + e.message));
page.on('console', (m) => {
  if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) pageErrors.push('CAP ' + m.text());
});

await page.goto(`${baseUrl}/?sandbox&capture&quality=high`, { waitUntil: 'load' });
await page.waitForFunction(() => window.lab?.ready && window.lab.spells && window.lab.step, null, { timeout: 60000 });
await page.evaluate(() => {
  window.lab.begin?.();
  const dom = window.lab.renderer.domElement;
  Object.defineProperty(document, 'pointerLockElement', { get: () => dom, configurable: true });
  window.lab.third = false;
  window.lab.teleport(2, 24, -4, -18);
  window.lab.follow.pitch = 0.14;
  window.lab.step(1 / 60, 20);
});

// Sample luminance in the SAME frame right after lab.step() before compositor clears the drawing buffer
async function sampleLuma() {
  return page.evaluate(() => {
    window.lab.step(1 / 60, 1);
    const gl = window.lab.renderer.getContext();
    const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
    const px = new Uint8Array(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    let topSum = 0, topN = 0, botSum = 0, botN = 0, topBright = 0;
    for (let y = 0; y < h; y += 4) {
      for (let x = 0; x < w; x += 4) {
        const i = (y * w + x) * 4;
        const l = (0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2]) / 255;
        if (y >= h / 2) {
          topSum += l; topN++;
          if (l > 0.35) topBright++;
        } else {
          botSum += l; botN++;
        }
      }
    }
    return {
      skyMean: +(topSum / Math.max(1, topN)).toFixed(3),
      groundMean: +(botSum / Math.max(1, botN)).toFixed(3),
      skyBrightPct: +((topBright / Math.max(1, topN)) * 100).toFixed(2),
    };
  });
}

const dayInitial = await page.evaluate(() => ({
  night: window.lab.night,
  skyTip: document.querySelector('#sky-tip .w')?.textContent ?? null,
}));
const dayLuma = await sampleLuma();

// 1. Toggle to Night and step to mid-transition twilight dusk (~1.38s = 83 frames)
const duskState = await page.evaluate(() => {
  window.lab.toggleNight();
  let maxDelta = 0, prev = window.lab.night.value;
  let monotonic = true;
  for (let i = 0; i < 83; i++) {
    window.lab.step(1 / 60, 1);
    const cur = window.lab.night.value;
    if (cur < prev - 1e-6) monotonic = false;
    maxDelta = Math.max(maxDelta, Math.abs(cur - prev));
    prev = cur;
  }
  return {
    night: window.lab.night,
    maxDelta: +maxDelta.toFixed(4),
    monotonic,
    skyTip: document.querySelector('#sky-tip .w')?.textContent ?? null,
  };
});
await page.screenshot({ path: join(outDir, '_verify_night_dusk.png') });

// 2. Finish transition to full Starry Milky Way Night (~105 more frames = 3.1s total)
const nightState = await page.evaluate(() => {
  let maxDelta = 0, prev = window.lab.night.value;
  for (let i = 0; i < 105; i++) {
    window.lab.step(1 / 60, 1);
    const cur = window.lab.night.value;
    maxDelta = Math.max(maxDelta, Math.abs(cur - prev));
    prev = cur;
  }
  return {
    night: window.lab.night,
    maxDelta: +maxDelta.toFixed(4),
  };
});
const nightMeadowLuma = await sampleLuma();
await page.screenshot({ path: join(outDir, '_verify_night_meadow.png') });

// 3. Tilt camera upward using lab.view (clear of grass blades) to showcase the full Milky Way river, Great Rift, stars, and Moon
await page.evaluate(() => {
  window.lab.view([4, 3.4, 24], [-10, 21.5, -14]);
  window.lab.step(1 / 60, 10);
});
const nightSkyLuma = await sampleLuma();
await page.screenshot({ path: join(outDir, '_verify_night_sky.png') });
await page.evaluate(() => window.lab.view(null));

// 4. Test spell VFX & meadow reset in Night mode — must NOT snap back to daylight!
await page.evaluate(() => {
  window.lab.third = true;
  window.lab.teleport(-6, 15, -22, 19.9);
  window.lab.follow.pitch = 0.16;
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyK', bubbles: true }));
  window.lab.step(1 / 60, 10);
  window.lab.renderer.domElement.dispatchEvent(new MouseEvent('mousedown', { button: 0, bubbles: true }));
  window.lab.step(1 / 60, 56);
});
await page.screenshot({ path: join(outDir, '_verify_night_vfx.png') });

const resetInNight = await page.evaluate(() => {
  window.dispatchEvent(new MouseEvent('mouseup', { button: 0, bubbles: true }));
  window.lab.step(1 / 60, 12);
  window.lab.spells.reset();
  window.lab.step(1 / 60, 10);
  return {
    night: window.lab.night,
    sunCol: window.lab.air.uniforms.uSunCol.value.toArray().map((v) => +v.toFixed(3)),
  };
});

// 5. Toggle back and verify smooth return to Day
const returnDay = await page.evaluate(() => {
  window.lab.toggleNight();
  let monotonic = true, maxDelta = 0, prev = window.lab.night.value;
  for (let i = 0; i < 185; i++) {
    window.lab.step(1 / 60, 1);
    const cur = window.lab.night.value;
    if (cur > prev + 1e-6) monotonic = false;
    maxDelta = Math.max(maxDelta, Math.abs(cur - prev));
    prev = cur;
  }
  return {
    night: window.lab.night,
    monotonic,
    maxDelta: +maxDelta.toFixed(4),
    skyTip: document.querySelector('#sky-tip .w')?.textContent ?? null,
  };
});

const checks = {
  liveKeyLTogglesSmoothly: liveKeyLCheck.before.night.value === 0 && liveKeyLCheck.mid.night.active && liveKeyLCheck.mid.night.value > 0 && liveKeyLCheck.rev.night.target === 0 && liveKeyLCheck.before.tipVisible,
  startsDay: dayInitial.night.value === 0 && dayInitial.night.phase === 'day',
  duskMidpointSmooth: duskState.monotonic && duskState.night.value > 0.35 && duskState.night.value < 0.65 && duskState.maxDelta < 0.02,
  reachesFullNight: nightState.night.value === 1 && nightState.night.phase === 'night',
  nightGroundReadableNotTooDark: nightMeadowLuma.groundMean >= 0.14 && nightMeadowLuma.groundMean <= 0.48 && nightMeadowLuma.groundMean < dayLuma.groundMean,
  nightResetKeepsNight: resetInNight.night.value === 1 && resetInNight.sunCol[0] < 0.6,
  returnsToDaySmoothly: returnDay.monotonic && returnDay.night.value === 0 && returnDay.night.phase === 'day' && returnDay.maxDelta < 0.02,
  zeroErrors: pageErrors.length === 0,
};

const result = {
  checks,
  passed: Object.values(checks).filter(Boolean).length,
  total: Object.keys(checks).length,
  liveKeyLCheck,
  dayInitial,
  dayLuma,
  duskState,
  nightState,
  nightMeadowLuma,
  nightSkyLuma,
  resetInNight,
  returnDay,
  pageErrors,
};

await writeFile(join(outDir, '_night_sky_report.json'), JSON.stringify(result, null, 2));
console.log(JSON.stringify(result, null, 2));

await browser.close();
server.close();
process.exit(result.passed === result.total ? 0 : 1);
