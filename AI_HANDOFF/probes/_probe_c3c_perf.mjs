// C3-C world-initialisation timing. Run the same probe before and after the build.
import { chromium } from 'playwright-core';
import { writeFile } from 'node:fs/promises';

const chrome = process.env.CHROME || String.raw`C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`;
const url = process.env.C3C_PERF_URL || 'http://127.0.0.1:5550/?sandbox&capture&quality=high';
const out = process.env.C3C_PERF_OUT || '_c3c_perf.json';
const runs = Number(process.env.C3C_PERF_RUNS || 3);

const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor((sorted.length - 1) / 2)];
};

const browser = await chromium.launch({
  executablePath: chrome,
  headless: true,
  args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu'],
});

const samples = [];
const errors = [];

try {
  for (let run = 1; run <= runs; run++) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    page.on('pageerror', (error) => errors.push(`RUN ${run} PAGE ${error.message}`));
    page.on('console', (message) => {
      const text = message.text();
      if (message.type() === 'error' && !/Failed to load resource/i.test(text)) {
        errors.push(`RUN ${run} CONSOLE ${text.slice(0, 500)}`);
      }
    });
    const started = Date.now();
    await page.goto(url, { waitUntil: 'load' });
    await page.waitForFunction(() => window.lab?.ready, null, { timeout: 60000 });
    const wallMs = Date.now() - started;
    const result = await page.evaluate(() => ({
      build: document.querySelector('#ver')?.textContent ?? '',
      timings: { ...window.lab.timings },
      tiles: [...window.lab.ruin.tiles],
      labErrors: [...window.lab.errors],
    }));
    samples.push({ run, wallMs, ...result });
    await page.close();
  }

  const worlds = samples.map((sample) => sample.timings.world);
  const walls = samples.map((sample) => sample.wallMs);
  const report = {
    ok: errors.length === 0 && samples.every((sample) => sample.labErrors.length === 0),
    url,
    runs,
    build: samples[0]?.build ?? '',
    summary: {
      worldMs: worlds,
      worldMedianMs: median(worlds),
      wallMs: walls,
      wallMedianMs: median(walls),
    },
    samples,
    errors,
  };
  await writeFile(out, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
  console.log(JSON.stringify({ ok: report.ok, build: report.build, summary: report.summary, errors }, null, 2));
  if (!report.ok) process.exitCode = 1;
} finally {
  await browser.close();
}
