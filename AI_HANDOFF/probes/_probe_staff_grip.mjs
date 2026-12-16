import { chromium } from 'playwright-core';
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';

const root = resolve('dist');
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.webp': 'image/webp',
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
await new Promise((resolveListen) => server.listen(0, '127.0.0.1', resolveListen));

const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  headless: true,
  args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const pageErrors = [];
page.on('pageerror', (error) => pageErrors.push(error.message));
page.on('console', (message) => {
  if (message.type() === 'error' && !/Failed to load resource/.test(message.text())) pageErrors.push(message.text());
});

await page.goto(`http://127.0.0.1:${server.address().port}/?sandbox&capture`, { waitUntil: 'load' });
await page.waitForFunction(() => window.lab?.ready && window.lab.me && window.lab.spells, null, { timeout: 60000 });
await page.evaluate(() => {
  window.lab.third = true;
  window.lab.begin?.();
  window.lab.step(1 / 60, 90);
});

const measure = () => page.evaluate(() => {
  const staff = window.lab.scene.getObjectByName('AvatarStaff');
  const palm = window.lab.me.handAnchor('right', 'palm', new window.lab.THREE.Vector3());
  const indexTip = window.lab.me.handAnchor('right', 'indexTip', new window.lab.THREE.Vector3());
  const thumbTip = window.lab.me.handAnchor('right', 'thumbTip', new window.lab.THREE.Vector3());
  const grip = new window.lab.THREE.Vector3(0, 0.68, 0).applyMatrix4(staff.matrixWorld);
  return {
    third: window.lab.third,
    handPose: window.lab.me.debug.handPose,
    handPoseL: window.lab.me.debug.handPoseL,
    handPoseR: window.lab.me.debug.handPoseR,
    staffVisible: staff.visible,
    gripGap: +grip.distanceTo(palm).toFixed(5),
    indexGap: +grip.distanceTo(indexTip).toFixed(5),
    thumbGap: +grip.distanceTo(thumbTip).toFixed(5),
    grip: grip.toArray().map((value) => +value.toFixed(3)),
    palm: palm.toArray().map((value) => +value.toFixed(3)),
    indexTip: indexTip.toArray().map((value) => +value.toFixed(3)),
    thumbTip: thumbTip.toArray().map((value) => +value.toFixed(3)),
  };
});

const idle = await measure();
await page.screenshot({ path: '_verify_staff_grip_back.png' });
await page.evaluate(() => {
  const target = window.lab.me.handAnchor('right', 'palm', new window.lab.THREE.Vector3());
  window.lab.view([target.x + 0.55, target.y + 0.12, target.z + 0.65], target.toArray());
  window.lab.step(1 / 60, 2);
});
await page.screenshot({ path: '_verify_staff_grip_close.png' });
await page.evaluate(() => {
  window.lab.view();
  window.lab.step(1 / 60, 2);
});

await page.evaluate(() => window.lab.setInput(() => ({
  move: { x: 0, y: 1 }, walk: false, sprint: false, strafe: false,
  jump: false, jumpHeld: false, dash: false, reset: false, resetHold: 0,
  look: { x: 0, y: 0 }, zoom: 0, device: 'keyboard', cast: null,
  spell: 0, pause: false, any: false, view: false, duel: null,
})));
await page.evaluate(() => window.lab.step(1 / 60, 55));
const walking = await measure();
await page.screenshot({ path: '_verify_staff_grip_walk.png' });
await page.evaluate(() => window.lab.setInput(null));

await page.evaluate(() => window.lab.spells.select(window.lab.spells.keys().indexOf('blue')));
await page.evaluate(() => window.lab.spells.press());
await page.evaluate(() => window.lab.step(1 / 60, 36));
const blue = await measure();
await page.screenshot({ path: '_verify_staff_grip_blue.png' });
await page.evaluate(() => window.lab.spells.release());
await page.evaluate(() => window.lab.step(1 / 60, 30));

console.log(JSON.stringify({
  build: await page.evaluate(() => document.getElementById('ver')?.textContent),
  idle,
  walking,
  blue,
  labErrors: await page.evaluate(() => window.lab.errors),
  pageErrors: [...new Set(pageErrors)],
}, null, 2));

await browser.close();
server.close();
