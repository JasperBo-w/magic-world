/* Independent of the game bundle so the cloth moves while the world loads.
   Coordinates are in the 1672 × 941 painting, with the collar and bag pinned. */
(() => {
  const canvas = document.getElementById('wind');
  if (!canvas) return;
  const title = document.getElementById('title');
  const ctx = canvas.getContext('2d');
  const { sin, cos } = Math;
  ctx.setTransform(2, 0, 0, 2, -1192 * 2, -220 * 2);
  ctx.lineJoin = ctx.lineCap = 'round';

  // A stationary paper grain across the drawn areas keeps the cel paint matte.
  const tile = document.createElement('canvas');
  tile.width = tile.height = 128;
  const ink = tile.getContext('2d');
  const grain = ink.createImageData(128, 128);
  let seed = 71;
  for (let i = 0; i < grain.data.length; i += 4) {
    seed = seed * 16807 % 2147483647;
    grain.data.fill(seed % 2 ? 255 : 0, i, i + 3);
    grain.data[i + 3] = seed % 2 ? seed % 11 : seed % 30;
  }
  ink.putImageData(grain, 0, 0);
  const paper = ctx.createPattern(tile, 'repeat');
  function paint(d, fill, stroke, weight = 1) {
    const path = typeof d === 'string' ? new Path2D(d) : d;
    if (fill) { ctx.fillStyle = fill; ctx.fill(path); }
    if (stroke) { ctx.lineWidth = weight; ctx.strokeStyle = stroke; ctx.stroke(path); }
  }
  const gust = t => .58 * sin(t * 1.25) + .29 * sin(t * 2.1 + 1.5) + .13 * sin(3.3 * t);

  // Heavy wool. Each fold lags behind the shoulder, with more lift near the free edge.
  function cloak(t) {
    const a = gust(t - .45), b = gust(t - 1), c = gust(t - 1.6);
    const tip = 468 - c * 46 + 9 * sin(3.6 * t);
    const ridge = 421 - b * 27, hem = 585 - b * 18;
    const back = 610 - a * 11, fold = 540 - c * 30;
    const end = 1557 + 14 * c - 6 * sin(t * 2);
    const line = '#1b2836';
    // Dark lining shows inside the curl at the right and under the low hem.
    paint(`M1370 448 Q1510 ${tip-62} ${end} ${tip}
      L${end-10} ${tip+9} L${end-6} ${tip+25} Q${end-42} ${tip+1} 1480 ${fold-37}Z
      M1210 533 Q1204 ${back-6} 1223 ${back-9} Q1224 ${back-23} 1216 ${back-30}
      L1309 ${back-12} Q1340 ${back+22} 1365 ${back+14} L1357 ${back-9} L1411 520Z`, '#202b37',line);
    // The fixed inner edge passes behind the painted satchel.
    paint(`M1295 341 C1325 350 1312 375 1363 ${395-a*10}
      Q1392 ${ridge-14} 1436 ${ridge+5} C1486 ${ridge-3} ${end-17} ${tip-44} ${end} ${tip}
      Q${end-24} ${tip-13} 1504 ${fold-60}
      C1481 ${fold-43} 1504 ${fold+10} 1461 ${fold+4}
      Q1434 ${fold-2} 1441 ${hem-13} L1446 ${hem-7}
      Q1430 ${hem+16} 1402 ${hem+3} Q1380 ${hem-6} 1373 ${back-2}
      Q1360 ${back+6} 1339 ${back-5} C1317 ${back-13} 1293 ${back+23} 1273 ${back-1}
      C1258 ${back-18} 1229 ${back-39} ${1201-a*6} ${back-29}
      Q1200 545 1209 479 L1214 395 L1236 411 L1291 484 L1299 517
      Q1301 525 1334 529 L1352 522 L1351 492 L1346 474 L1339 470
      L1316 416 L1271 350Z`, '#2a3a4d');
    paint(`M1297 343 Q1323 357 1348 ${404-a*13}
      Q1389 ${ridge+21} 1436 ${ridge+5}
      Q1381 ${ridge-6} 1361 ${394-a*10} Q1314 359 1297 343
      M1325 432 C1370 472 1416 ${fold-46} 1460 ${fold+4}
      Q1417 ${fold-10} 1441 ${hem-10} Q1380 555 1351 491 L1346 474Z
      M1212 423 Q1217 533 ${1201-a*6} ${back-29} Q1236 ${back-39} 1279 ${back+4} Q1223 511 1212 423
      M1300 521 Q1336 554 1360 ${back+1} Q1345 555 1350 523 Q1335 537 1300 521`, '#1f2f40');
    paint(`M1274 364 Q1355 ${ridge+25} 1436 ${ridge+5}
      C1494 ${ridge-3} ${end-17} ${tip-43} ${end} ${tip}
      Q${end-26} ${tip-14} 1504 ${fold-60}
      Q1471 ${fold-25} 1458 ${fold+4} Q1399 ${fold-32} 1361 458 Q1322 432 1274 364`, '#304257');
    paint(`M1296 342 C1325 350 1312 375 1363 ${395-a*10} Q1392 ${ridge-14} 1436 ${ridge+5}
      C1486 ${ridge-3} ${end-17} ${tip-44} ${end} ${tip}
      Q${end-24} ${tip-13} 1504 ${fold-60} C1481 ${fold-43} 1504 ${fold+10} 1461 ${fold+4}
      Q1434 ${fold-2} 1441 ${hem-13} L1446 ${hem-7}
      Q1430 ${hem+16} 1402 ${hem+3} Q1380 ${hem-6} 1373 ${back-2}
      Q1360 ${back+6} 1339 ${back-5} C1317 ${back-13} 1293 ${back+23} 1273 ${back-1}
      C1258 ${back-18} 1229 ${back-39} ${1201-a*6} ${back-29}
      Q1200 545 1209 479 M1274 364 Q1355 ${ridge+25} 1436 ${ridge+5}
      M1317 417 Q1361 461 1414 ${fold-31} M1358 ${back+1} Q1343 566 1300 521
      M1234 457 Q1247 532 1279 ${back+4}`, null,line,.95);
    paint(`M1441 ${ridge+6} Q${end-46} ${ridge-2} ${end-10} ${tip-16}`,null,'#ceafa54d',1.3);
  }

  // Integrate constant-length segments using the local tangent angle. A wave
  // travels from knot to fringe, shortening the horizontal reach as it curls.
  function scarf(t, far) {
    const top = [], bottom = [], seams = [];
    const n = far ? 61 : 71;
    let x = 1288, y = far ? 338 : 340;
    const dye = ctx.createLinearGradient(x,0,x+n*5,0);
    for (let i=0; i<=n; i++) {
      const u = i/n, wave = 9.8*u - t*3.2 + (far ? 1.55 : 0);
      const bend = .23 + .29*u;
      const angle = .07 - .26*gust(t-u*1.3) + bend*sin(wave) + .13*u*sin(wave*1.83+1.2) + (far ? .07 : -.09);
      const half = (far ? 9 : 13) * (1-.4*u) * (.80+.23*cos(wave+.9)) * (i===n ? .23 : Math.min(1,.32+i*.14));
      top.push([x,y-half]); bottom.push([x,y+half]);
      seams.push([x,y+half*(.18+.44*cos(wave))]);
      if (i%5===0 || i===n) {
        const v = Math.round((far ? 105 : 137)+16*cos(wave+.85)+9*u);
        dye.addColorStop(u,`rgb(${v},${Math.round(.5*v)},${Math.round(.48*v)})`);
      }
      x += 5*cos(angle); y += 5*sin(angle);
    }
    const path = new Path2D();
    path.moveTo(...top[0]);
    for (const point of top) path.lineTo(...point);
    path.lineTo(...seams[n-3]);
    for (let i=n-1; i>=0; i--) path.lineTo(...bottom[i]);
    paint(path,dye,'#492c32',1);
    const shade = new Path2D();
    shade.moveTo(...seams[0]);
    for (const point of seams) shade.lineTo(...point);
    for (let i=n; i>=0; i--) shade.lineTo(...bottom[i]);
    paint(shade,'#391f3035');
    const edge = new Path2D();
    edge.moveTo(...top[4]);
    for (let i=5; i<n-1; i++) edge.lineTo(...top[i]);
    paint(edge,null,'#e7ac8666',.85);
  }
  function draw(t) {
    ctx.clearRect(1192,220,480,435);
    cloak(t);
    scarf(t,true);
    scarf(t,false);
    paint('M1258 327Q1271 336 1297 327Q1316 326 1304 340Q1297 347 1272 344L1253 338Q1279 341 1287 336Z','#733d40','#502f34',.8);
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = paper;
    ctx.fillRect(1192,220,480,435);
    ctx.globalCompositeOperation = 'source-over';
  }

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let frame, last = 0, time = 1;
  function animate(now) {
    if (now-last >= 1000/40) {
      time += Math.min(now-last,80)/1000;
      last = now;
      draw(time);
    }
    frame = requestAnimationFrame(animate);
  }
  function sync() {
    cancelAnimationFrame(frame);
    if (!title.isConnected) {
      observer.disconnect();
      reduced.removeEventListener('change',sync);
      document.removeEventListener('visibilitychange',sync);
      return;
    }
    if (title.hidden || title.classList.contains('gone') || document.hidden) return;
    draw(time);
    if (!reduced.matches) frame = requestAnimationFrame(animate);
  }
  const observer = new MutationObserver(sync);
  observer.observe(title,{attributes:true,attributeFilter:['class','hidden']});
  const removal = new MutationObserver(() => {
    if (!title.isConnected) { removal.disconnect(); sync(); }
  });
  removal.observe(title.parentNode,{childList:true});
  reduced.addEventListener('change',sync);
  document.addEventListener('visibilitychange',sync);
  sync();
})();
