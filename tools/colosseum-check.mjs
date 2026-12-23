// Comprehensive probe & screenshot verification for the Grand Classical Roman Colosseum Region
import { chromium } from 'playwright-core';
import { createServer } from 'http';
import { readFileSync, existsSync, statSync, mkdirSync } from 'fs';
import { join, extname } from 'path';

const DIST = join(process.cwd(), 'dist');
const PORT = 15551;
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.glb': 'model/gltf-binary',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm',
};

const srv = createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  let fp = join(DIST, urlPath === '/' ? 'index.html' : urlPath);
  if (!existsSync(fp) || statSync(fp).isDirectory()) fp = join(DIST, 'index.html');
  const ext = extname(fp).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  res.end(readFileSync(fp));
});

await new Promise((r) => srv.listen(PORT, '127.0.0.1', r));
const browser = await chromium.launch({
  executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
});

const outDir = join(process.cwd(), 'AI_HANDOFF/evidence/colosseum');
mkdirSync(outDir, { recursive: true });
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));

  await page.goto(`http://127.0.0.1:${PORT}/?sandbox&capture&nosound&third`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForFunction(() => window.lab?.ready === true, null, { timeout: 60000 });

  const stats = await page.evaluate(() => {
    window.lab.begin?.();
    return {
      colosseum: window.lab.colosseum?.stats ?? null,
      info: window.lab.colosseum?.info ?? null,
      stops: window.lab.townStops?.().slice(0, 5) ?? [],
    };
  });
  console.log('COLOSSEUM_STATS:', JSON.stringify(stats));

  // 1. Exterior Hero Shot: Unobstructed view along the Imperial Boulevard past the Triumphal Arch & Meta Sudans toward the 211m Roman Colosseum!
  await page.evaluate(() => {
    window.lab.view([-16, 18, -162], [4, 22, -340]);
    window.lab.step(1 / 60, 4);
  });
  await page.screenshot({ path: `${outDir}/colosseum_exterior.jpg`, type: 'jpeg', quality: 90 });

  // 2. Interior Sand Arena Shot (standing inside the 93m x 55m golden sand battle floor facing the Pulvinar Golden Eagle & 5-tier Marble Cavea!)
  await page.evaluate(() => {
    window.lab.view(null);
    window.lab.tourTown(2); // Stop #2: 古罗马大斗兽场 · 竞技沙场
    window.lab.walker.yaw = Math.PI * 0.28; // look across sand floor toward Emperor's Pulvinar Box & Velarium!
    window.lab.walker.pitch = -0.14;
    window.lab.step(1 / 60, 4);
  });
  const interiorPos = await page.evaluate(() => ({
    x: +window.lab.walker.feet.x.toFixed(2),
    y: +window.lab.walker.feet.y.toFixed(2),
    z: +window.lab.walker.feet.z.toFixed(2),
    nearAltar: window.lab.altar?.nearAltar,
  }));
  console.log('INTERIOR_POS:', JSON.stringify(interiorPos));
  await page.screenshot({ path: `${outDir}/colosseum_interior.jpg`, type: 'jpeg', quality: 90 });

  // 3. Dramatic Aerial Overview from 108m altitude showing the 211m Colosseum, Velarium Sails, Triumphal Arch, Aqueduct & Sculpted Italian Hills!
  await page.evaluate(() => {
    window.lab.view([-125, 108, -172], [10, 12, -340]);
    window.lab.step(1 / 60, 4);
  });
  await page.screenshot({ path: `${outDir}/colosseum_aerial.jpg`, type: 'jpeg', quality: 90 });

  // 4. Scale Proof: Cast Dante's Gravity Magic ("魔王的御前") right inside the 93m x 55m sand arena!
  await page.evaluate(() => {
    window.lab.view(null);
    window.lab.teleport(-28, -340, 0, -340);
    window.lab.walker.pitch = -0.06;
    const keys = window.lab.spells.keys();
    window.lab.spells.select(keys.indexOf('gravity'));
    window.lab.spells.press();
    window.lab.step(1 / 60, 75);
  });
  await page.screenshot({ path: `${outDir}/colosseum_gravity_scale.jpg`, type: 'jpeg', quality: 90 });
  await page.evaluate(() => {
    window.lab.spells.release();
    window.lab.step(1 / 60, 40);
  });

  // 5. Boss Battle Proof: Summon the 9.6m Ancient Obsidian Knight-Titan inside the Roman Colosseum!
  await page.evaluate(() => {
    window.lab.teleport(-26, -340, 0, -340);
    window.lab.walker.pitch = -0.10;
    window.lab.altar.summon(0, -340);
    window.lab.step(1 / 60, 175);
  });
  const bossState = await page.evaluate(() => window.lab.altar?.debug ?? null);
  console.log('BOSS_IN_COLOSSEUM:', JSON.stringify(bossState));
  await page.screenshot({ path: `${outDir}/colosseum_titan_battle.jpg`, type: 'jpeg', quality: 90 });

  // 6. Test walking seamlessly + Cavea seating walkY + Sculpted Hill height + Starry Night
  const checks = await page.evaluate(() => {
    const w = window.lab.world;
    const f = new window.lab.THREE.Vector3(0, 2, -250);
    w.clampPos(f);
    const avenueOk = Math.abs(f.z - (-250)) < 0.01;
    const arenaY = w.walk(0, -340, 2.0);
    const caveaY = w.walk(32, -298, 22.0);
    const hillY = w.ground(165, -380);
    const rayHit = window.lab.colosseum.ray(new window.lab.THREE.Vector3(0, 14, -200), new window.lab.THREE.Vector3(0, 0, -1), 200);
    window.lab.setNight(true, true);
    window.lab.view([-24, 18, -214], [4, 24, -340]);
    window.lab.step(1 / 60, 4);
    return { avenueOk, arenaY: +arenaY.toFixed(2), caveaY: +caveaY.toFixed(2), hillY: +hillY.toFixed(2), rayHit: rayHit !== null ? +rayHit.toFixed(2) : null, labErrors: window.lab.errors };
  });
  console.log('WALK_AND_RAY_CHECKS:', JSON.stringify(checks));
  await page.screenshot({ path: `${outDir}/colosseum_night.jpg`, type: 'jpeg', quality: 88 });

  console.log('TOTAL_ERRORS:', errors.length);
  if (errors.length) console.log(errors.join('\n'));
} finally {
  await browser.close();
  srv.close();
}
