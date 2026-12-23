import { chromium } from 'playwright-core';
import { mkdirSync } from 'fs';
import { join } from 'path';

const outDir = join(process.cwd(), 'AI_HANDOFF/evidence/audit');
mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({
  executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
});

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.goto('http://127.0.0.1:5551/?sandbox&capture&nosound&slow', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForFunction(() => window.lab?.ready === true, null, { timeout: 60000 });
  await page.evaluate(() => window.lab.begin?.());

  const shots = [
    ['01_village_seam', [0, 5.5, -155], [0, 4, -235]],
    ['02_seam_side', [-135, 32, -165], [-195, 6, -225]],
    ['03_via_triumphalis', [10, 5.5, -172], [-8, 8, -225]],
    ['04_north_gate_entry', [0, 4.5, -242], [0, 5, -335]],
    ['05_facade_closeup', [0, 12, -230], [18, 24, -262]],
    ['06_cavea_standing', [26, 20, -296], [0, 8, -340]],
    ['07_hills_aqueduct', [-72, 28, -245], [-152, 26, -355]],
    ['08_meta_sudans', [34, 7, -228], [52, 6, -248]],
  ];

  for (const [name, eye, tgt] of shots) {
    await page.evaluate(([e, t]) => {
      window.lab.view(e, t);
      window.lab.step(1 / 60, 3);
    }, [eye, tgt]);
    await page.screenshot({ path: `${outDir}/${name}.jpg`, type: 'jpeg', quality: 88 });
  }
  console.log('AUDIT_DONE');
} finally {
  await browser.close();
}
