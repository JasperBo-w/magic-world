// Verifies ZERO double-skin terrain when digging craters in BOTH the South Village (z=-150) AND the Colosseum Sand Arena (z=-340)!
import { chromium } from 'playwright-core';
import { mkdirSync } from 'fs';
import { join } from 'path';

const port = process.argv[2] || 5551;
const outDir = join(process.cwd(), 'AI_HANDOFF/evidence/colosseum');
mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({
  executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
});

const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));

  await page.goto(`http://127.0.0.1:${port}/?sandbox&capture&nosound&slow`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForFunction(() => window.lab?.ready === true, null, { timeout: 60000 });

  // Test 1: Blast a deep crater in South Village (x=0, z=-150) right where the old valleyMesh overlapped [-192..-80]!
  const villageRes = await page.evaluate(() => {
    window.lab.begin?.();
    const before = window.lab.world.ground(0, -150);
    window.lab.world.dig(0, -150, 14, 3.6);
    const after = window.lab.world.ground(0, -150);
    window.lab.view([0, before + 16, -134], [0, after, -150]);
    window.lab.step(1 / 60, 4);
    return { before: +before.toFixed(2), after: +after.toFixed(2) };
  });
  console.log('SOUTH_VILLAGE_CRATER:', JSON.stringify(villageRes));
  await page.screenshot({ path: `${outDir}/crater_south_village.jpg`, type: 'jpeg', quality: 90 });

  // Test 2: Blast a deep crater right inside the 93m x 55m Roman Colosseum Sand Arena (x=0, z=-340)!
  const arenaRes = await page.evaluate(() => {
    const before = window.lab.world.walk(0, -340, 2.0);
    window.lab.world.dig(0, -340, 15, 3.8);
    const after = window.lab.world.walk(0, -340, 2.0);
    window.lab.view([-24, 14, -330], [0, after, -340]);
    window.lab.step(1 / 60, 4);
    return { before: +before.toFixed(2), after: +after.toFixed(2) };
  });
  console.log('COLOSSEUM_ARENA_CRATER:', JSON.stringify(arenaRes));
  await page.screenshot({ path: `${outDir}/crater_colosseum_arena.jpg`, type: 'jpeg', quality: 90 });

  // Test 3: Reset restores both cleanly!
  const resetRes = await page.evaluate(() => {
    window.lab.reset();
    window.lab.step(1 / 60, 2);
    return {
      villageY: +window.lab.world.ground(0, -150).toFixed(2),
      arenaY: +window.lab.world.walk(0, -340, 2.0).toFixed(2),
      labErrors: window.lab.errors,
    };
  });
  console.log('RESET_RESTORE:', JSON.stringify(resetRes));
  console.log('TOTAL_ERRORS:', errors.length);
  if (errors.length) console.log(errors.join('\n'));
} finally {
  await browser.close();
}
