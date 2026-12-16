// Map expansion acceptance probe: reachable ring, old-edge crossing, new-edge clamp,
// physical ground coverage, shadow camera, and a skill impact in the opened area.
import { chromium } from 'playwright-core';
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { writeFile } from 'node:fs/promises';

const root = resolve('dist');
const types = { '.webp': 'image/webp', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.ogg': 'audio/ogg', '.wasm': 'application/wasm' };
const server = createServer((req, res) => {
  let file = normalize(join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname)));
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!file.startsWith(root) || !existsSync(file)) return void res.writeHead(404).end();
  res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
  createReadStream(file).pipe(res);
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));

const browser = await chromium.launch({
  executablePath: process.env.CHROME || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  headless: true,
  args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const pageErrors = [];
page.on('pageerror', (error) => pageErrors.push('PAGE ' + error.message));
page.on('console', (message) => {
  const text = message.text();
  if (message.type() === 'error' && !/Failed to load resource/i.test(text)) pageErrors.push('CONSOLE ' + text.slice(0, 500));
});

const evaluate = (fn, arg) => page.evaluate(fn, arg);
const step = (frames) => evaluate((n) => window.lab.step(1 / 60, n), frames);
const radial = (x, z, home) => Math.hypot(x - home[0], z - home[1]);

try {
  await page.goto(`http://127.0.0.1:${server.address().port}/?sandbox&capture`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.lab?.ready, null, { timeout: 60000 });
  await evaluate(() => {
    window.lab.begin?.();
    window.lab.step(1 / 60, 90);
  });

  const base = await evaluate(() => {
    const w = window.lab.world;
    const light = [];
    window.lab.scene.traverse((o) => { if (o.isDirectionalLight) light.push(o); });
    const shadow = light[0]?.shadow?.camera;
    const grounds = window.lab.ruin?.structure?.pieces?.filter((p) => p.mat === 'ground' && p.role === 'ground') ?? [];
    const bedrock = window.lab.ruin?.structure?.pieces?.filter((p) => p.role === 'bedrock') ?? [];
    const bounds = (list) => list.length ? {
      count: list.length,
      x0: Math.min(...list.map((p) => p.pos[0] - p.size[0] / 2)),
      x1: Math.max(...list.map((p) => p.pos[0] + p.size[0] / 2)),
      z0: Math.min(...list.map((p) => -p.pos[1] - p.size[1] / 2)),
      z1: Math.max(...list.map((p) => -p.pos[1] + p.size[1] / 2)),
    } : null;
    return {
      edge: w.edge,
      home: [...w.home],
      map: { x0: -128, z0: -128, size: 256 },
      shadow: shadow ? { left: shadow.left, right: shadow.right, top: shadow.top, bottom: shadow.bottom, far: shadow.far } : null,
      ground: bounds(grounds),
      bedrock: bounds(bedrock),
      build: document.querySelector('#ver')?.textContent ?? '',
      errors: [...window.lab.errors],
    };
  });

  const targets = [
    [0, -100], [100, -4], [-100, -4], [0, 100],
    [80, -80], [-78, 78], [116, -4], [0, -120],
  ];
  const reach = [];
  for (const [x, z] of targets) {
    await evaluate(([tx, tz]) => {
      window.lab.teleport(tx, tz, tx, tz + 1);
      window.lab.step(1 / 60, 30);
    }, [x, z]);
    const row = await evaluate(([tx, tz]) => {
      const f = window.lab.walker.feet;
      return {
        target: [tx, tz],
        at: [+f.x.toFixed(3), +f.y.toFixed(3), +f.z.toFixed(3)],
        ground: +window.lab.world.ground(f.x, f.z).toFixed(3),
        walk: +window.lab.world.walk(f.x, f.z, f.y).toFixed(3),
        radial: +Math.hypot(f.x, f.z + 4).toFixed(3),
        grounded: window.lab.walker.grounded,
        finite: [f.x, f.y, f.z, window.lab.world.ground(f.x, f.z)].every(Number.isFinite),
      };
    }, [x, z]);
    reach.push(row);
  }

  const crossing = await evaluate(() => {
    const lab = window.lab;
    lab.teleport(0, -70, 0, -120);
    lab.walker.yaw = Math.PI;
    lab.walker.pitch = 0;
    lab.setInput(() => ({
      move: { x: 0, y: 1 }, walk: true, sprint: true, strafe: false,
      jump: false, jumpHeld: false, dash: false, resetHold: 0,
      look: { x: 0, y: 0 }, zoom: 0, device: 'script', cast: null,
      spell: 0, pause: false, any: false, view: false, duel: null,
    }));
    lab.step(1 / 60, 240);
    lab.setInput(null);
    const f = lab.walker.feet;
    return { x: +f.x.toFixed(3), z: +f.z.toFixed(3), radial: +Math.hypot(f.x, f.z + 4).toFixed(3), grounded: lab.walker.grounded };
  });

  const clamp = await evaluate(() => {
    const lab = window.lab;
    lab.teleport(130, -4, 130, -4);
    const east = { x: +lab.walker.feet.x.toFixed(3), z: +lab.walker.feet.z.toFixed(3) };
    lab.teleport(0, -130, 0, -130);
    const north = { x: +lab.walker.feet.x.toFixed(3), z: +lab.walker.feet.z.toFixed(3) };
    return { east, north };
  });

  const zenith = await evaluate(() => {
    const z = window.lab.zenith;
    const before = z?.aim ? [z.aim.x, z.aim.z] : null;
    return { before, edge: window.lab.world.edge, mapCap: 124 };
  });

  const skillBefore = await evaluate(() => ({
    dug: +(window.lab.world.dugAt?.(100, -4) ?? 0).toFixed(3),
    fallen: window.lab.ruin?.fallen ?? null,
  }));
  await evaluate(() => {
    window.lab.teleport(100, -4, 100, -4);
    window.lab.step(1 / 60, 30);
    window.lab.atomicBoom(100, -4);
    window.lab.step(1 / 60, 90);
  });
  const skillImpact = await evaluate(() => ({
    atomic: window.lab.spells?.__atomic ?? null,
    fallen: window.lab.ruin?.fallen ?? null,
    dug: +(window.lab.world.dugAt?.(100, -4) ?? 0).toFixed(3),
    ground: +window.lab.world.ground(100, -4).toFixed(3),
  }));
  await step(480);
  const skill = await evaluate(() => ({
    atomic: window.lab.spells?.__atomic ?? null,
    dug: +(window.lab.world.dugAt?.(100, -4) ?? 0).toFixed(3),
    ground: +window.lab.world.ground(100, -4).toFixed(3),
    resting: window.lab.ruin?.resting?.length ?? null,
    fallen: window.lab.ruin?.fallen ?? null,
    errors: [...window.lab.errors],
  }));
  await evaluate(() => window.lab.teleport(0, -120, 0, -120));
  await step(20);
  await page.screenshot({ path: '_verify_map_expansion_skill.png' });

  const report = {
    base,
    reach,
    crossing,
    clamp,
    zenith,
    skillBefore,
    skillImpact,
    skill,
    pageErrors,
    oldBoundaryCrossed: crossing.z < -88 && crossing.radial > 84,
    newBoundaryClamped: Math.abs(clamp.east.x - 116) < 0.3 && Math.abs(clamp.north.z + 120) < 0.3,
    requiredReachable: reach.slice(0, 6).every((r) => Math.abs(r.at[0] - r.target[0]) < 0.3 && Math.abs(r.at[2] - r.target[1]) < 0.3 && r.finite),
    skillInOpenedArea: skillImpact.dug < skillBefore.dug && Number.isFinite(skill.ground) && (skillImpact.fallen > 0 || skill.fallen > 0),
    noNewErrors: pageErrors.length === 0 && skill.errors.length === 0,
  };
  console.log(JSON.stringify(report, null, 2));
  await writeFile('_c3c_map_regression.json', `${JSON.stringify(report, null, 2)}\n`, 'utf8');
  if (!report.oldBoundaryCrossed || !report.newBoundaryClamped || !report.requiredReachable || !report.skillInOpenedArea || !report.noNewErrors) process.exitCode = 1;
} finally {
  await browser.close();
  server.close();
}
