// The title's menu: the game's name, and under it one line of choices down the left of the view, so that the meadow
// has the rest. A small light marks the choice. It is told what its pages are and nothing else: each page is asked
// for afresh whenever it is drawn (`pages[name]()`), and gives back
//   title   a word for the page, written small under the name ('' on the first page)
//   text    what is written above its choices (HTML), if anything
//   lines   its choices: { do, text, value, off, on, rules }
//             do      what choosing it does (handed to `act`); 'back' is also what Esc does
//             value   what it is set to now, written beside it
//             off     it cannot be chosen (and is passed over)
//             on      it is the one in force (of a list to pick one from)
//             slide   it is a slider, and this is where its mark stands along it (0 to 1). It is not chosen: left
//                     and right (or A and D) hand it to `act` with `by` (-1 or 1), and the mouse, pressed or drawn
//                     along it, with `to` (0 to 1). `home`: where along it it stands as made (a notch is cut there)
//   after   what is written under them (HTML)
//   esc     what Esc does here, if not 'back' (the name of one of its choices' `do`)
// Moved by the arrows or W and S, chosen by Enter or Space, left by Esc; or by the mouse. `hear(what)` is told of
// every move, choice and going back, for whoever makes a sound of it.
export function createMenu({ root, name, under = '', pages, act, hear = () => {} }) {
  let page = null, at = 0, lines = [], esc = 'back', drawn = '', had = [], drag = -1;
  const kept = {};
  root.innerHTML = `<div class="col"><h1>${name}</h1><div class="under">${under}</div><div class="page"></div><div class="body"></div></div><div class="foot">方向键移动 &middot; Enter 确认 &middot; Esc 返回</div>`;
  const el = { page: root.querySelector('.page'), body: root.querySelector('.body'), foot: root.querySelector('.foot') };
  const can = (i) => lines[i] && !lines[i].off;
  const pc = (v) => `${(Math.min(1, Math.max(0, v)) * 100).toFixed(2)}%`;
  const icons = {
    resume:'M6 4L19 12L6 20Z',
    book:'M12 6Q8 3 2 5V19Q8 17 12 20Q16 17 22 19V5Q16 3 12 6V20',
    controls:'M2 5H22V19H2Z M6 9h1m3 0h1m3 0h1m3 0h.1M6 12h1m3 0h1m3 0h1m3 0h.1M8 15h8',
    settings:'M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0a2 2 0 1 1 4 0M17 17a2 2 0 1 1-4 0a2 2 0 1 1 4 0',
    leave:'M10 4H4V20H10M9 12H21M16 7L21 12L16 17',
  };
  const icon = (action) => page === 'pause' && icons[action]
    ? `<svg aria-hidden="true" class="menu-icon" viewBox="0 0 24 24"><path d="${icons[action]}"/></svg>` : '';
  const inner = (l) => `${icon(l.do)}${l.slide !== undefined ? `<span class="name">${l.text}</span><span class="bar">${l.home !== undefined ? `<b style="left:${pc(l.home)}"></b>` : ''}<i style="width:${pc(l.slide)}"></i></span>` : l.text}${l.value ? `<small>${l.value}</small>` : ''}`;
  const mark = () => { for (const b of el.body.querySelectorAll('button')) b.classList.toggle('at', Number(b.dataset.i) === at); };
  function draw() {
    if (!page || !pages[page]) return;
    root.dataset.page = page;
    const p = pages[page]();
    lines = (p.lines ?? []).filter(Boolean); esc = p.esc ?? 'back';
    // (where it was left; or, the first time, on the one in force, if the page is a list to pick one from)
    at = kept[page] ?? Math.max(0, lines.findIndex((l) => l.on));
    if (!can(at)) { const i = lines.findIndex((l) => !l.off); at = i < 0 ? 0 : i; }
    el.page.textContent = p.title ?? '';
    // (the same page with other values on it: its lines are changed where they stand, so that the one chosen does not
    // settle into its place again each time, and a slider can be drawn along while it is redrawn under the mouse)
    const sig = `${page}|${lines.map((l) => `${l.do ?? ''}:${l.rules ?? ''}:${l.slide !== undefined}`).join(',')}|${p.text ?? ''}|${p.after ?? ''}`, htmls = lines.map(inner);
    if (sig === drawn) el.body.querySelectorAll('button').forEach((b, i) => { const l = lines[i]; if (had[i] !== htmls[i]) b.innerHTML = htmls[i]; b.disabled = Boolean(l.off); b.classList.toggle('on', Boolean(l.on)); });
    else el.body.innerHTML = `${p.text ?? ''}<div class="list">${lines.map((l, i) => `<button data-i="${i}"${l.do ? ` data-do="${l.do}"` : ''}${l.rules ? ` data-rules="${l.rules}"` : ''}${l.off ? ' disabled' : ''} class="${l.on ? 'on' : ''}${l.slide !== undefined ? ' slider' : ''}">${htmls[i]}</button>`).join('')}</div>${p.after ?? ''}`;
    drawn = sig; had = htmls;
    mark();
    if (p.grid) el.body.querySelector(".at")?.scrollIntoView({block:"nearest"});
  }
  function go(to) { if (to === at || !can(to)) return; at = to; kept[page] = at; mark(); el.body.querySelector('.at')?.scrollIntoView({block:'nearest'}); hear('move'); }
  function step(by) { for (let k = 1; k <= lines.length; k++) { const i = (at + by * k + lines.length * k) % lines.length; if (can(i)) return go(i); } }
  function choose(i = at) {
    const l = lines[i];
    if (!l || l.off || l.slide !== undefined) return;
    kept[page] = i;
    hear(l.do === 'back' ? 'back' : 'choose', l);
    act(l, page);
  }
  // A slider moved a step by a key; and set by the mouse, to where along it the mouse is.
  let ticked = 0;
  const tick = () => { const now = performance.now(); if (now - ticked > 70) { ticked = now; hear('move'); } };
  function slide(by) { const l = lines[at]; if (!l || l.off || l.slide === undefined) return false; kept[page] = at; act({ ...l, by }, page); tick(); return true; }
  function slideTo(i, e) {
    const bar = el.body.querySelector(`button[data-i="${i}"] .bar`), l = lines[i];
    if (!bar || !l || l.off || l.slide === undefined) return;
    const r = bar.getBoundingClientRect();
    act({ ...l, to: Math.min(1, Math.max(0, (e.clientX - r.left) / Math.max(1, r.width))) }, page);
  }
  root.addEventListener('pointerdown', (e) => {
    const b = e.target.closest?.('button'), i = b ? Number(b.dataset.i) : -1;
    if (i < 0 || b.disabled || lines[i]?.slide === undefined || !e.target.closest('.bar')) return;
    drag = i; at = i; kept[page] = i; mark(); slideTo(i, e); e.preventDefault();
  });
  addEventListener('pointermove', (e) => { if (drag >= 0 && page !== null) slideTo(drag, e); });
  for (const what of ['pointerup', 'pointercancel', 'blur']) addEventListener(what, () => { if (drag >= 0) { drag = -1; tick(); } });
  const back = () => { const i = lines.findIndex((l) => l.do === esc && !l.off); if (i >= 0) choose(i); };
  root.addEventListener('mousemove', (e) => { const b = e.target.closest?.('button'); if (b && !b.disabled) go(Number(b.dataset.i)); });
  root.addEventListener('click', (e) => { const b = e.target.closest?.('button'); if (b && !b.disabled) choose(Number(b.dataset.i)); });
  let hiding = 0;
  return {
    get page() { return page; },
    get shown() { return page !== null; },
    /** Shows a page (its choice is where it was left). */
    show(to) { clearTimeout(hiding); drag = -1; const fresh = page === null; if (to === 'book') delete kept[to]; page = to; el.body.scrollTop = 0; root.hidden = false; if (fresh) { void root.offsetWidth; } root.classList.remove('gone'); draw(); },
    /** What is written at its foot: how it is moved and chosen in, by what is in hand. */
    foot(html) { el.foot.innerHTML = html; },
    /** Draws the page again: what it says has changed. */
    draw,
    hide() { if (page === null) return; page = null; root.classList.add('gone'); hiding = setTimeout(() => { root.hidden = true; }, 700); },
    /** A key: true if the menu took it. */
    key(e) {
      if (page === null) return false;
      const c = e.code;
      if (page === 'book' && ['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyS','KeyA','KeyD'].includes(c)) {
        const cols = getComputedStyle(el.body.querySelector('.list')).gridTemplateColumns.split(' ').length;
        const offset = ['ArrowUp','KeyW'].includes(c) ? -cols : ['ArrowDown','KeyS'].includes(c) ? cols : ['ArrowLeft','KeyA'].includes(c) ? -1 : 1;
        go(Math.max(0, Math.min(lines.length - 1, at + offset)));
        return true;
      }
      if (c === 'ArrowUp' || c === 'KeyW') step(-1);
      else if (c === 'ArrowDown' || c === 'KeyS') step(1);
      else if (c === 'Enter' || c === 'NumpadEnter' || c === 'Space') { if (!e.repeat) choose(); }
      else if (c === 'Escape' || c === 'Backspace') { if (!e.repeat) back(); }
      else if (c === 'ArrowLeft' || c === 'KeyA') return slide(-1);
      else if (c === 'ArrowRight' || c === 'KeyD') return slide(1);
      else return false;
      return true;
    },
  };
}
