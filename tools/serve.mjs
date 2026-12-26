// Serves dist/ (or the folder named first) on a port: `node tools/serve.mjs [folder] [port]`. No caching, so a
// rebuilt page is the page you get.
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = resolve(fileURLToPath(import.meta.url), '..', '..');
const root = resolve(here, process.argv[2] ?? 'dist');
const port = Number(process.argv[3] ?? 5405);
const host = process.argv[4] ?? process.env.HOST ?? '127.0.0.1';
const types = { '.webp': 'image/webp', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.wasm': 'application/wasm', '.glb': 'model/gltf-binary', '.mp4': 'video/mp4' };

const server = createServer((req, res) => {
  req.on('error', () => {});
  res.on('error', () => {});
  let file;
  try {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    file = normalize(join(root, path));
    if (!file.startsWith(root)) {
      res.writeHead(403).end();
      return;
    }
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  } catch {
    res.writeHead(404).end('not found');
    return;
  }
  if (!existsSync(file)) {
    res.writeHead(404).end('not found');
    return;
  }
  const type = types[extname(file).toLowerCase()] ?? 'application/octet-stream';
  const headers = { 'Content-Type': type, 'Cache-Control': 'no-store' };
  let slice;
  // A browser can request the end of a film while it is still buffering the
  // beginning. Serve a single byte range and close the previous stream on seek.
  if (type === 'video/mp4') {
    const size = statSync(file, { throwIfNoEntry: false })?.size;
    if (size == null) return res.writeHead(404).end();
    headers['Accept-Ranges'] = 'bytes';
    headers['Content-Length'] = size;
    const range = req.method === 'GET' && /^bytes=(\d*)-(\d*)$/i.exec(req.headers.range ?? '');
    if (range && (range[1] || range[2])) {
      const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
      const end = range[1] && range[2] ? Math.min(size - 1, Number(range[2])) : size - 1;
      if (start > end || start >= size) return res.writeHead(416, { 'Content-Range': 'bytes */' + size }).end();
      headers['Content-Range'] = `bytes ${start}-${end}/${size}`;
      headers['Content-Length'] = end - start + 1;
      slice = { start, end };
    }
  }
  res.writeHead(slice ? 206 : 200, headers);
  if (req.method === 'HEAD') return res.end();
  // (the folder may be rebuilt under our feet; a vanished file must not take the whole server down)
  const stream = createReadStream(file, slice);
  res.once('close', () => stream.destroy());
  stream.on('error', () => res.end());
  stream.pipe(res);
});

server.listen(port, host, () => {
  console.log(`painted-wanderer on http://127.0.0.1:${port}/`);
  if (host === '0.0.0.0' || host === '::') {
    const addresses = Object.values(networkInterfaces()).flat()
      .filter((entry) => entry?.family === 'IPv4' && !entry.internal)
      .map((entry) => entry.address);
    for (const address of [...new Set(addresses)]) console.log(`LAN: http://${address}:${port}/`);
  }
});
