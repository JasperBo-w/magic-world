// Magic World 触屏操作层（新增文件，放到 src/touch.js）
//
// 只做操作映射，不碰任何法术逻辑：
//   左下虚拟摇杆   -> state.move {x, y}（x 右，y 前，长度 0..1）
//   右半屏拖动     -> state.look {x, y}（本帧转视角的弧度，读后清零）
//   施法按钮按住   -> state.cast = true，松开 false（点按/长按都走这里）
//   上一个/下一个  -> state.spellStep 累加 -1/+1（读后清零）
//   跳跃按钮       -> state.jumpPressed（读后清零）+ state.jumpHeld
//   疾跑开关       -> state.sprint
// Input.read() 把这些合并进和手柄相同的通道（cast/spell/move/look），
// 所以 main.js 里 spells.press()/release()/select() 的现有逻辑直接生效。
//
// 关闭触屏层：URL 加 ?notouch，或 localStorage.setItem('mw-touch','off')，
// 或调用返回对象的 destroy()。桌面端默认不显示（无触摸屏时不挂载 UI）。

const CSS = `
#mw-touch { position: fixed; inset: 0; z-index: 40; pointer-events: none;
  font-family: system-ui, sans-serif; -webkit-user-select: none; user-select: none;
  touch-action: none; }
#mw-touch .zone-look { position: absolute; right: 0; top: 0; width: 55%; height: 100%;
  pointer-events: auto; touch-action: none; }
#mw-touch .stick { position: absolute; left: 22px; bottom: 26px; width: 128px; height: 128px;
  border-radius: 50%; border: 2px solid rgba(255,255,255,.35);
  background: rgba(20,16,40,.28); pointer-events: auto; touch-action: none; }
#mw-touch .nub { position: absolute; left: 50%; top: 50%; width: 54px; height: 54px;
  margin: -27px 0 0 -27px; border-radius: 50%;
  background: rgba(255,255,255,.45); border: 2px solid rgba(255,255,255,.6); }
#mw-touch button { position: absolute; pointer-events: auto; touch-action: none;
  border-radius: 50%; border: 2px solid rgba(255,255,255,.5);
  background: rgba(20,16,40,.38); color: #fff; font-size: 15px; line-height: 1.15;
  display: flex; align-items: center; justify-content: center; text-align: center;
  -webkit-tap-highlight-color: transparent; }
#mw-touch button.on { background: rgba(255,180,80,.55); }
#mw-touch .cast { right: 24px; bottom: 30px; width: 92px; height: 92px; font-size: 19px;
  background: rgba(160,60,20,.45); }
#mw-touch .jump { right: 130px; bottom: 24px; width: 64px; height: 64px; }
#mw-touch .sprint { right: 128px; bottom: 104px; width: 58px; height: 58px; font-size: 13px; }
#mw-touch .prev { right: 96px; bottom: 196px; width: 54px; height: 54px; font-size: 20px; }
#mw-touch .next { right: 30px; bottom: 196px; width: 54px; height: 54px; font-size: 20px; }
#mw-touch .off { right: 14px; top: 12px; width: 44px; height: 44px; font-size: 12px;
  border-radius: 12px; opacity: .75; }
`;

export function touchWanted() {
  const q = new URLSearchParams(location.search);
  if (q.has('notouch')) return false;
  if (q.has('touch')) return true;
  try { if (localStorage.getItem('mw-touch') === 'off') return false; } catch {}
  return matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
}

export function createTouchControls({ onFirstTouch = null } = {}) {
  const state = {
    active: false,            // 是否正在用触屏（有手指按下过）
    move: { x: 0, y: 0 },
    look: { x: 0, y: 0 },     // 本帧累计弧度，Input.read 后清零
    cast: false,
    spellStep: 0,             // 待处理的切法术步数，读后清零
    jumpPressed: false,
    jumpHeld: false,
    sprint: false,
  };
  if (!touchWanted()) return { state, destroy() {} };

  const root = document.createElement('div');
  root.id = 'mw-touch';
  root.innerHTML = `
    <style>${CSS}</style>
    <div class="zone-look"></div>
    <div class="stick"><div class="nub"></div></div>
    <button class="cast" type="button">施法</button>
    <button class="jump" type="button">跳</button>
    <button class="sprint" type="button">疾跑</button>
    <button class="prev" type="button" aria-label="上一个法术">◀</button>
    <button class="next" type="button" aria-label="下一个法术">▶</button>
    <button class="off" type="button">关触屏</button>`;
  document.body.appendChild(root);
  const $ = (s) => root.querySelector(s);
  const stick = $('.stick'), nub = $('.nub');

  let firstTouchDone = false;
  const wake = () => {
    state.active = true;
    if (!firstTouchDone) { firstTouchDone = true; onFirstTouch?.(); }
  };

  // --- 虚拟摇杆 ---
  let stickId = null;
  const stickMove = (e) => {
    const r = stick.getBoundingClientRect();
    let dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
    let dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
    const len = Math.hypot(dx, dy);
    if (len > 1) { dx /= len; dy /= len; }
    if (len < 0.12) { dx = 0; dy = 0; } // 死区
    state.move.x = dx;
    state.move.y = -dy; // 向上推 = 前进
    nub.style.transform = `translate(${dx * 36}px, ${dy * 36}px)`;
  };
  stick.addEventListener('pointerdown', (e) => {
    e.preventDefault(); wake();
    stickId = e.pointerId;
    stick.setPointerCapture(e.pointerId);
    stickMove(e);
  });
  stick.addEventListener('pointermove', (e) => { if (e.pointerId === stickId) stickMove(e); });
  const stickEnd = (e) => {
    if (e.pointerId !== stickId) return;
    stickId = null;
    state.move.x = 0; state.move.y = 0;
    nub.style.transform = '';
  };
  stick.addEventListener('pointerup', stickEnd);
  stick.addEventListener('pointercancel', stickEnd);

  // --- 右半屏拖动瞄准 ---
  const look = $('.zone-look');
  let lookId = null, lastX = 0, lastY = 0;
  look.addEventListener('pointerdown', (e) => {
    wake();
    lookId = e.pointerId; lastX = e.clientX; lastY = e.clientY;
    look.setPointerCapture(e.pointerId);
  });
  look.addEventListener('pointermove', (e) => {
    if (e.pointerId !== lookId) return;
    const SENS = 0.0042; // 弧度/像素，约等于鼠标 sensitivity 的两倍手感
    state.look.x += (e.clientX - lastX) * SENS;
    state.look.y += (e.clientY - lastY) * SENS;
    lastX = e.clientX; lastY = e.clientY;
  });
  const lookEnd = (e) => { if (e.pointerId === lookId) lookId = null; };
  look.addEventListener('pointerup', lookEnd);
  look.addEventListener('pointercancel', lookEnd);

  // --- 按钮 ---
  const hold = (el, down, up) => {
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault(); wake();
      el.setPointerCapture(e.pointerId);
      el.classList.add('on'); down();
    });
    const end = () => { el.classList.remove('on'); up?.(); };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  };
  hold($('.cast'), () => { state.cast = true; }, () => { state.cast = false; });
  hold($('.jump'),
    () => { state.jumpPressed = true; state.jumpHeld = true; },
    () => { state.jumpHeld = false; });
  hold($('.prev'), () => { state.spellStep -= 1; });
  hold($('.next'), () => { state.spellStep += 1; });
  const sprintBtn = $('.sprint');
  sprintBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault(); wake();
    state.sprint = !state.sprint;
    sprintBtn.classList.toggle('on', state.sprint);
  });
  $('.off').addEventListener('pointerdown', (e) => {
    e.preventDefault();
    try { localStorage.setItem('mw-touch', 'off'); } catch {}
    destroy();
  });

  function destroy() {
    state.active = false;
    state.move.x = state.move.y = 0;
    state.cast = false; state.jumpHeld = false; state.sprint = false;
    root.remove();
  }
  return { state, destroy };
}
