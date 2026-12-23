// What is drawn over the picture while they play: the spells, as a row of medallions at the top left.
// All spells share the same vector emblem and charge rim in the HUD and book.
// Passing a painted art directory opts into the original illustrations where available.
const NS = 'http://www.w3.org/2000/svg';
const P = (r, a) => `${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`;
const TAU = Math.PI * 2;

// The emblems, in a square of 24 with its middle at 0, 0. Each is a list of paths; `fill` ones are filled in.
const EMBLEMS = {
  // a flame, and the heart of it
  fire: [
    { d: 'M0.4 -9.6 C4.6 -5.8 7.4 -2.6 7.4 2 A7.4 7.4 0 0 1 -7.4 2 C-7.4 -0.6 -6 -2.6 -4.4 -4.4 C-3.6 -2.6 -2.6 -1.6 -1.6 -1.2 C-0.2 -3.6 0.8 -6.4 0.4 -9.6 Z' },
    { d: 'M0.3 9.2 C-2.4 9.2 -3.6 7 -2.8 4.8 C-2.2 3.2 -0.6 2.4 0 0.4 C1.8 2.2 3.4 4 3.2 6.2 C3 8 1.8 9.2 0.3 9.2 Z', fill: true },
  ],
  // a snow crystal: six arms, each forked
  frost: [{ d: Array.from({ length: 6 }, (_, k) => { const a = (k / 6) * TAU - Math.PI / 2; return `M0 0L${P(9.6, a)}M${P(5.6, a)}L${P(8.4, a - 0.36)}M${P(5.6, a)}L${P(8.4, a + 0.36)}M${P(2.8, a)}L${P(4.6, a - 0.5)}M${P(2.8, a)}L${P(4.6, a + 0.5)}`; }).join('') }],
  // three lines of moving air, two of them curling over
  wind: [{ d: 'M-9.4 -3.4 H2.6 A3.1 3.1 0 1 0 -0.5 -6.5 M-9.4 1 H6.2 A3.3 3.3 0 1 1 2.9 4.3 M-9.4 5.4 H-1.6' }],
  // a shoot with two leaves
  growth: [
    { d: 'M0 9.6 C0 5 0 2 0.4 -1.4' },
    { d: 'M0.2 3.4 C-5.4 3.6 -8.6 0.4 -8.8 -4.6 C-3.8 -4.8 -0.2 -1.6 0.2 3.4 Z' },
    { d: 'M0.4 -1.2 C0.4 -6.2 3.6 -9.4 8.8 -9.6 C8.8 -4.4 5.6 -1.2 0.4 -1.2 Z' },
  ],
  // a burst: eight rays, long and short by turns, round a bright middle
  explosion: [
    { d: Array.from({ length: 8 }, (_, k) => { const a = (k / 8) * TAU - Math.PI / 2; return `M${P(4.4, a)}L${P(k % 2 ? 7.4 : 10, a)}`; }).join('') },
    { d: 'M0 -2.4 A2.4 2.4 0 1 1 0 2.4 A2.4 2.4 0 1 1 0 -2.4 Z', fill: true },
  ],
  // a dark ball with a ring of light round it, tipped
  singularity: [
    { d: 'M-9.8 2.2 C-8.6 -1.6 -3.2 -4.6 2.6 -5.2 C7.4 -5.6 10.2 -4 9.8 -2.2', thin: true },
    { d: 'M0 -4.6 A4.6 4.6 0 1 1 0 4.6 A4.6 4.6 0 1 1 0 -4.6 Z', dark: true },
    { d: 'M9.8 -2.2 C8.6 1.6 3.2 4.6 -2.6 5.2 C-7.4 5.6 -10.2 4 -9.8 2.2' },
  ],
  // an hourglass, with the sand that has run
  time: [
    { d: 'M-6.4 -9 H6.4 M-6.4 9 H6.4 M-5 -9 C-5 -3.4 -1.2 -1.6 0 0 C1.2 -1.6 5 -3.4 5 -9 M-5 9 C-5 3.4 -1.2 1.6 0 0 C1.2 1.6 5 3.4 5 9' },
    { d: 'M-3.4 8 Q0 2.6 3.4 8 Z', fill: true },
  ],
  // a cut across the disc: one thin line, tapering to points, and the disc moved a little along it
  cleave: [{ d: 'M-10.4 7.4 L10.4 -7.4', thin: true }, { d: 'M-8.6 5.2 Q0 0.6 8.6 -5.8 Q0 -0.6 -8.6 5.2 Z', fill: true }],
  // a ball in the sky, and what is going up to it
  zenith: [
    { d: 'M0-5.2A5.2 5.2 0 1 1 0 5.2A5.2 5.2 0 1 1 0-5.2Z', fill: true },
    { d: 'M0-11.5L1.6-7.2L-1.6-7.2ZM0 11.5L1.6 7.2L-1.6 7.2ZM11.5 0L7.2 1.6L7.2-1.6ZM-11.5 0L-7.2 1.6L-7.2-1.6ZM8.1-8.1L6.2-4L4-6.2ZM-8.1 8.1L-6.2 4L-4 6.2ZM8.1 8.1L4 6.2L6.2 4ZM-8.1-8.1L-4-6.2L-6.2-4Z', fill: true },
  ],
  // 二改：一颗从天上掉下来的石头，拖着火
  meteor: [
    { d: 'M-9.8 -9.4 L-5.4 -4.6 M-10.8 -3.6 L-6.6 -1.4 M-4.4 -10.8 L-2.2 -6.8', thin: true },
    { d: 'M-1.2 -11.6 C1.6 -8.8 3.2 -6.6 3.6 -4.2 L-1.6 -2.0 C-2.6 -4.6 -2.4 -8.0 -1.2 -11.6 Z', fill: true },
    { d: 'M2.0 0.4 L7.0 1.0 L9.4 5.2 L6.2 9.4 L0.8 9.8 L-3.2 6.6 L-3.4 2.8 Z' },
  ],
  // 二改：三重套着的符圈
  sigil: [
    { d: 'M0 -9.6 A9.6 9.6 0 1 1 0 9.6 A9.6 9.6 0 1 1 0 -9.6 Z' },
    { d: 'M0 -6.4 A6.4 6.4 0 1 1 0 6.4 A6.4 6.4 0 1 1 0 -6.4 Z', thin: true },
    { d: 'M0 -3.2 L2.8 1.6 L-2.8 1.6 Z', fill: true },
    { d: 'M0 -11.8 L0 -9.8 M0 11.8 L0 9.8 M-11.8 0 L-9.8 0 M11.8 0 L9.8 0', thin: true },
  ],
  atomic: [
    { d: 'M0 -5.4 A5.4 5.4 0 1 1 0 5.4 A5.4 5.4 0 1 1 0 -5.4 Z', fill: true },
    { d: 'M0 -11.2 A11.2 11.2 0 1 1 0 11.2 A11.2 11.2 0 1 1 0 -11.2 Z', thin: true },
    { d: 'M-9.8 -5.6 L-4.6 -2.6 M9.8 -5.6 L4.6 -2.6 M-9.8 5.6 L-4.6 2.6 M9.8 5.6 L4.6 2.6', thin: true },
  ],
  // 二改：虚式茈 —— 一道把光吞掉的斜缝
  purple: [
    { d: 'M0 -10 A10 10 0 1 1 0 10 A10 10 0 1 1 0 -10 Z', thin: true },
    { d: 'M-7.8 -7.8 L7.8 7.8 M-7.8 7.8 L7.8 -7.8', thin: true },
    { d: 'M-4 -1 L0 -5 L4 -1 L0 3 Z', fill: true },
  ],
  // 二改：苍 —— 收拢的四角
  blue: [
    { d: 'M0 -8.6 A8.6 8.6 0 1 1 0 8.6 A8.6 8.6 0 1 1 0 -8.6 Z' },
    { d: 'M-11 -11 L-5.4 -11 M-11 -11 L-11 -5.4 M11 -11 L5.4 -11 M11 -11 L11 -5.4 M-11 11 L-5.4 11 M-11 11 L-11 5.4 M11 11 L5.4 11 M11 11 L11 5.4', thin: true },
  ],
  // 二改：赫 —— 迸开的四角
  red: [
    { d: 'M0 -7.4 A7.4 7.4 0 1 1 0 7.4 A7.4 7.4 0 1 1 0 -7.4 Z', fill: true },
    { d: 'M-5 -5 L-10.6 -10.6 M-10.6 -5 L-10.6 -10.6 L-5 -10.6 M5 -5 L10.6 -10.6 M10.6 -5 L10.6 -10.6 L5 -10.6 M-5 5 L-10.6 10.6 M-10.6 5 L-10.6 10.6 L-5 10.6 M5 5 L10.6 10.6 M10.6 5 L10.6 10.6 L5 10.6', thin: true },
  ],
  // 领域展开：一个画满斩痕的圆
  domain: [
    { d: 'M0 -12 A12 12 0 1 1 0 12 A12 12 0 1 1 0 -12 Z', thin: true },
    { d: 'M0 -9 L0 9 M-9 0 L9 0 M-6.4 -6.4 L6.4 6.4 M-6.4 6.4 L6.4 -6.4', thin: true },
    { d: 'M0 -4 L2.6 1.6 L-2.6 1.6 Z', fill: true },
  ],
  // 替身·世界：钟面、指针和两只成对的拳
  theworld: [
    { d: 'M0 -10.8 A10.8 10.8 0 1 1 0 10.8 A10.8 10.8 0 1 1 0 -10.8 Z', thin: true },
    { d: 'M0 -8.2 L0 0 L5.4 2.6 M-7.4 -6.6 L-7.4 -3.8 M7.4 -6.6 L7.4 -3.8', thin: true },
    { d: 'M-8.8 6.3 L-5.1 5.1 L-4.4 8.3 L-7.7 9.1 Z M8.8 6.3 L5.1 5.1 L4.4 8.3 L7.7 9.1 Z', fill: true },
  ],
  // 雷遁·麒麟：贯天雷矢与双角龙冠
  kirin: [
    { d: 'M-8.8 -6.4 L-4.2 -10.8 L-2.6 -5.2 M8.8 -6.4 L4.2 -10.8 L2.6 -5.2', thin: true },
    { d: 'M1.8 -10.6 L-5.6 0.4 L-0.4 0.4 L-3.2 10.8 L6.2 -1.2 L0.8 -1.2 Z', fill: true },
    { d: 'M-9.8 3.2 L-5.8 5.2 M9.8 3.2 L5.8 5.2', thin: true },
  ],
  // 神罗天征：轮回眼同心涟漪与全向斥力冲击
  shinra: [
    { d: 'M0 -10.6 A10.6 10.6 0 1 1 0 10.6 A10.6 10.6 0 1 1 0 -10.6 Z', thin: true },
    { d: 'M0 -6.8 A6.8 6.8 0 1 1 0 6.8 A6.8 6.8 0 1 1 0 -6.8 Z' },
    { d: 'M0 -3.0 A3.0 3.0 0 1 1 0 3.0 A3.0 3.0 0 1 1 0 -3.0 Z', fill: true },
    { d: 'M0 -12.2 L0 -10.8 M0 12.2 L0 10.8 M-12.2 0 L-10.8 0 M12.2 0 L10.8 0', thin: true },
  ],
  // 王之财宝：金色空间涟漪与蓄势圣剑
  babylon: [
    { d: 'M0 -10.4 A10.4 10.4 0 1 1 0 10.4 A10.4 10.4 0 1 1 0 -10.4 Z', thin: true },
    { d: 'M0 -9.8 L1.8 -3.6 L0 5.4 L-1.8 -3.6 Z', fill: true },
    { d: 'M-5.2 4.6 L5.2 4.6 M0 5.4 L0 9.6', },
    { d: 'M-8.8 -5.4 L-5.2 -2.2 M8.8 -5.4 L5.2 -2.2', thin: true },
  ],
  // 次元斩·绝：满屏银蓝碎镜交叉空间斩痕
  jce: [
    { d: 'M-10.4 -6.8 L10.4 6.8 M-10.4 6.8 L10.4 -6.8 M-4.2 -10.4 L4.2 10.4 M4.2 -10.4 L-4.2 10.4', thin: true },
    { d: 'M-9.2 3.2 L9.2 -3.2 L4.8 -0.8 L-4.8 0.8 Z', fill: true },
    { d: 'M0 -7.2 A7.2 7.2 0 1 1 0 7.2 A7.2 7.2 0 1 1 0 -7.2 Z', thin: true },
  ],
  // 须佐能乎：天狗武士角盔与眉心晶菱
  bloom: [{d:'M0 8 Q-10 7 -10 -4 Q-4 -3 0 8 Q4 -3 10 -4 Q10 7 0 8 M-4 0 L0 -11 L4 0 M0 -5 V8'}],
  quake: [
    {d:'M-10 1 H-6 L-3 -6 L1 7 L4 -2 L6 1 H10'},
    {d:'M0 -10 L-1 -5 L2 -6 L1 -2 M-1 3 L-4 5 L-3 9',thin:true},
  ],
  susanoo: [
    { d: 'M-9.6 -9.4 L-3.8 -3.2 L-8.6 5.6 M9.6 -9.4 L3.8 -3.2 L8.6 5.6', },
    { d: 'M0 -8.2 L2.8 -3.8 L0 0.6 L-2.8 -3.8 Z', fill: true },
    { d: 'M-5.2 1.2 L-1.8 2.4 M5.2 1.2 L1.8 2.4 M-4.2 7.2 Q0 10.4 4.2 7.2', thin: true },
  ],
  // 地爆天星：轮回核心、碎裂岩星与外环引流
  chibaku: [
    { d: 'M0 -5.6 A5.6 5.6 0 1 1 0 5.6 A5.6 5.6 0 1 1 0 -5.6 Z', dark: true },
    { d: 'M0 -2.2 A2.2 2.2 0 1 1 0 2.2 A2.2 2.2 0 1 1 0 -2.2 Z', fill: true },
    { d: 'M-10.2 3.2 C-7.4 6.8 7.4 -0.4 10.2 -3.2 M-9.6 -4.6 C-5.8 -7.8 5.8 -1.2 9.6 4.6', thin: true },
    { d: 'M-4.6 -5.2 L-1.2 -1.6 L-4.8 2.2 M3.8 -4.4 L1.4 -0.8 L4.4 3.4', thin: true },
  ],
  gather: [
    { d: 'M0 -9.4 A5.4 5.4 0 1 1 0 1.4 A5.4 5.4 0 1 1 0 -9.4 Z', dark: true },
    { d: 'M-6.4 9.4 L-4.6 6.8 M-1.2 9.6 L-0.6 5.2 M4.2 9.4 L3.2 6.4 M7.8 8.6 L6 5.6', thin: true },
    { d: 'M-3.2 4.2 h1.8 v1.6 h-1.8 Z M1.6 3 h1.5 v1.4 h-1.5 Z', fill: true },
  ],
  // 千本樱景严：五瓣樱花与一柄垂直落下的刀
  solar: [{d:'M6 0 A6 6 0 1 1 -6 0 A6 6 0 1 1 6 0 M-11 0 L-5 -7 L0 -11 L7 -5 L11 0 L5 7 L0 11 L-7 5 Z'}],
  senbon: [
    { d: 'M0 -2 Q-3.4 -8.4 0 -10.2 Q3.4 -8.4 0 -2 M1.9 -0.6 Q7.8 -4.6 9.6 -1.4 Q7.6 2.2 1.9 -0.6 M1.2 1.6 Q5.6 7.2 3.2 9.6 Q-0.4 7.4 1.2 1.6 M-1.2 1.6 Q0.4 7.4 -3.2 9.6 Q-5.6 7.2 -1.2 1.6 M-1.9 -0.6 Q-7.6 2.2 -9.6 -1.4 Q-7.8 -4.6 -1.9 -0.6 Z', fill: true },
    { d: 'M0 -12 L0 12 M-2.2 -8.6 L2.2 -8.6', thin: true },
  ],
  // 霸王色霸气：暗黑核心瞳环与放射黑红闪电裂纹
  haki: [
    { d: 'M0 -10.8 A10.8 10.8 0 1 1 0 10.8 A10.8 10.8 0 1 1 0 -10.8 Z', thin: true },
    { d: 'M0 -5.2 A5.2 5.2 0 1 1 0 5.2 A5.2 5.2 0 1 1 0 -5.2 Z', dark: true },
    { d: 'M0 -2.0 A2.0 2.0 0 1 1 0 2.0 A2.0 2.0 0 1 1 0 -2.0 Z', fill: true },
    { d: 'M-11.2 -4.8 L-6.6 -2.2 L-8.0 0.8 L-4.8 2.4 M11.2 -4.8 L6.6 -2.2 L8.0 0.8 L4.8 2.4 M-3.6 -11.4 L-1.0 -6.4 L1.6 -8.0 L3.4 -11.4 M-3.4 11.4 L-1.2 6.6 L1.4 8.0 L3.6 11.4' },
  ],
  // 重力魔法（魔王的御前）：漆黑重力核心、六芒暗环与三道向下压箭
  gravity: [
    { d: 'M0 -10.6 A10.6 10.6 0 1 1 0 10.6 A10.6 10.6 0 1 1 0 -10.6 Z', thin: true },
    { d: 'M0 -3.6 A3.6 3.6 0 1 1 0 3.6 A3.6 3.6 0 1 1 0 -3.6 Z', dark: true },
    { d: 'M0 -10.4 L0 -5.2 M-2.2 -7.0 L0 -4.8 L2.2 -7.0 M-7.2 -8.2 L-4.2 -3.8 M7.2 -8.2 L4.2 -3.8' },
    { d: 'M-8.4 6.2 Q0 10.2 8.4 6.2 M-6.0 8.6 Q0 11.4 6.0 8.6', thin: true },
  ],
  // 超电磁炮（Railgun）：双电磁轨道、硬币核心与贯穿极速光矢
  railgun: [
    { d: 'M-11.2 -4.8 L6.2 -4.8 M-11.2 4.8 L6.2 4.8', thin: true },
    { d: 'M-6.4 -2.8 A2.8 2.8 0 1 1 -6.4 2.8 A2.8 2.8 0 1 1 -6.4 -2.8 Z', fill: true },
    { d: 'M-3.0 0 L11.4 0 M6.4 -3.8 L11.6 0 L6.4 3.8' },
    { d: 'M-1.5 -8.2 L0.8 -4.8 M3.5 8.2 L5.8 4.8', thin: true },
  ],
  // a funnel: bands of it, narrowing and leaning as they go down
  tornado: [{ d: 'M-9 -8 Q0 -5.4 9 -8 M-7 -4.2 Q0.4 -1.8 7.4 -4.4 M-4.6 -0.4 Q0.8 1.6 5.6 -0.6 M-2.4 3.4 Q1 5 4 3.2 M-0.4 7 Q1.2 8.2 2.6 7' }],
};

const el = (tag, at, to) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); to?.appendChild(e); return e; };

/** Fills `box` with the spells. Gives back `select(i)` and `charge(v)` (how far the spell in hand is gathered, 0 to 1). */
export function spellBar(box, spells, art = null) {
  if (!box) return { select() {}, charge() {} };
  box.innerHTML = '';
  const row = document.createElement('div'); row.className = 'row'; box.appendChild(row);
  const name = document.createElement('div'); name.className = 'name'; box.appendChild(name);
  const action = document.createElement('span'); action.className = 'action'; box.appendChild(action);
  const tips = { railgun: '左键 短按瞬射 · 长按硬币蓄力贯穿超电磁炮  /  右键 瞬发电磁穿甲枪', gravity: '左键 短按瞬压 · 长按魔王的御前  /  右键 瞬发或蓄力重力奇点', haki: '左键 开启持续节奏威压漫步 · 再按 终结裂天  /  右键 霸缠隔空轰击', solar: '按住左键凝聚黑日 · 松手沿地面碾碎前方', chibaku: '左键按住聚星悬停 · 再按左键砸落  /  右键 天碍震星', bloom: '按住瞄准晶路，松开绽放', domain: '左键 伏魔御厨子  /  右键 无量空处', babylon: '左键 万剑  /  右键 Ea', susanoo: '左键觉醒，再按连斩 · 按住右键蓄力，松开射箭', cleave: '拖动最多画三道，停笔约 1 秒释放 · 右键取消', gather: '面向太阳蓄力', quake: '左键空震 · 右键大地震撼', senbon: '按住卍解·樱花护身  /  松手洪流冲向准星' };
  const items = spells.map((s, i) => {
    const it = document.createElement('div');
    it.className = 'spell'; it.style.setProperty('--c', s.colour);
    const svg = el('svg', { viewBox: '-20 -20 40 40' }, null);
    el('circle', { r: 18.6, class: 'disc' }, svg);
    el('circle', { r: 18.6, class: 'rim' }, svg);
    el('circle', { r: 15.8, class: 'rim in' }, svg);
    // (a mark on the rim for each side of the spell's own circle, as it is drawn in the meadow)
    for (let k = 0; k < s.sides; k++) { const a = (k / s.sides) * TAU - Math.PI / 2; el('path', { d: `M${P(15.8, a)}L${P(18.6, a)}`, class: 'tick' }, svg); }
    el('circle', { r: 18.6, class: 'gathered', pathLength: 1, transform: 'rotate(-90)' }, svg);
    const g = el('g', { class: 'emblem', transform: 'scale(1.02)' }, svg);
    for (const p of EMBLEMS[s.key] ?? []) el('path', { d: p.d, class: p.fill ? 'full' : p.dark ? 'dark' : p.thin ? 'thin' : '' }, g);
    it.appendChild(svg);
    // The painted medallion, over what is drawn here. If its picture is not there, the drawn one stands in for it.
    // Only the first eleven spells have painted assets. The rest use their vector emblems.
    if (art && i < 11) {
      const img = document.createElement('img');
      img.alt = ''; img.draggable = false; img.decoding = 'async';
      img.addEventListener('load', () => it.classList.add('painted'));
      img.addEventListener('error', () => img.remove());
      img.src = `${art}${i + 1}.webp`;
      it.appendChild(img);
    }
    // 键帽要和 spells.js 的 keydown 表一一对应（不是简单的序号）
    const keyCaps = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '=', '[', ']', 'B', 'C', 'N', 'G', 'T', 'K', 'X', 'Z', 'J', 'U', 'Q', 'I', 'O', ';', ',', '.', '/', '\\'];
    const key = document.createElement('i'); key.textContent = keyCaps[i] ?? String(i + 1); it.appendChild(key);
    row.appendChild(it);
    return it;
  });
  let now = -1, told = 0;
  return {
    entry(i) {
      const icon = items[i].cloneNode(true);
      icon.className = 'spell' + (items[i].classList.contains('painted') ? ' painted' : '');
      icon.hidden = false;
      icon.style.removeProperty('order');
      icon.style.removeProperty('--g');
      return icon.outerHTML + '<span>' + spells[i].name + '</span>';
    },
    select(i) {
      if (i === now) return;
      if (items[now]) { items[now].classList.remove('on'); items[now].style.removeProperty('--g'); }
      now = i; told = 0;
      items[i]?.classList.add('on');
      items.forEach((it, n) => {
        const delta = (n - i + items.length + 2) % items.length - 2;
        it.hidden = Math.abs(delta) > 2;
        it.style.order = delta;
      });
      box.style.setProperty('--accent', spells[i]?.colour ?? '#fff');
      action.textContent = tips[spells[i]?.key] ?? '';
      name.textContent = spells[i]?.name ?? ''; name.style.setProperty('--c', spells[i]?.colour ?? '#fff');
      // (the name is written afresh each time, so that it is seen to change)
      name.classList.remove('in'); void name.offsetWidth; name.classList.add('in');
    },
    charge(v) {
      v = Math.max(0, Math.min(1, v));
      if (Math.abs(v - told) < 0.01 && !(v === 0 && told !== 0)) return;
      told = v; items[now]?.style.setProperty('--g', v.toFixed(2));
    },
  };
}

