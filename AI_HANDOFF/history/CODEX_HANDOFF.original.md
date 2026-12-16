# CODEX_HANDOFF.md — Small Magic remix 项目交接（交给 OpenAI Codex）

> 生成时间：**2026-12-02 02:05 (GMT+8)**
> 生成者：DeepSeek Harness 会话（接手 WorkBuddy 阶段之后的开发）
> 依据：**当前磁盘上的真实源码 + 本阶段实际跑过的探针结果**。不是旧文档的转抄。
> 同级目录的 `HANDOFF.md`（WorkBuddy 阶段生成于 2026-12-01 22:18）**只作历史参考**，其中约一半内容已被本阶段的工作推翻或修完，差异见 §11。

---

## 0. 一句话

`D:\WorkBuddy\2026-11-30-20-10-42\remix` 是一个基于 three.js 的 3D 草地魔法游戏（Small Magic 的 remix），当前有 **21 个法术**，其中 8 个是从 pmar 修改版逐个移植进来的（卓特拉客、守护结界、巨人、虚式茈、苍、赫、领域展开、格网斩），本阶段又把 **苍 / 赫 / 虚式茈** 用新代码重做了一遍，并修掉了「原子爆炸后整局静音」这个长期问题。

---

> **2026-12-04 当前断点：** 当前构建为 `C5KyJOD8`，C1/C2/C3-A/C3-B 均按用户给出的正式进度视为已验收；C3-C“西南林缘花甸”已完成生产施工与自动化验证，现等待用户实机验收。最终构建、差异、保护回归、性能数据和证据见 §16.33；不得自行开始 C3-D。

## 1. 项目路径与目录

### 1.1 绝对路径

| 用途 | 路径 |
|---|---|
| **游戏项目根** | `D:\WorkBuddy\2026-11-30-20-10-42\remix` |
| 旧交接文档（历史） | `D:\WorkBuddy\2026-11-30-20-10-42\HANDOFF.md` |
| pmar 源码与提取脚本 | `D:\WorkBuddy\2026-11-30-20-10-42\`（`_pmar_pretty.js` 66252 行、`_pmar_bundle.js`、`_wiring.js`、`_threemap.json`、`_modmap.js`、`_port_*.js` 等） |
| 原版游戏单文件 | `D:\WorkBuddy\2026-11-30-20-10-42\small-magic-meadow-3d.html`（786 KB） |

> 注意：项目**不在** `D:\dsh\dsh-purge`（那是 DSH 自己的仓库），也不在 `remix` 之外的任何目录。全盘只有这一个 remix 项目根。

### 1.2 目录结构（实测）

```
remix/
├── index.html                 # 页面骨架、标题屏、#hint 玩法条、#ver 构建号
├── package.json               # scripts: build / serve
├── package-lock.json
├── build.mjs                  # 先跑 vite build，再拷 LICENSE/音频清单到 dist
├── vite.config.mjs            # base './'，publicDir 'public'，three-avbd 别名
├── play.bat                   # 起浏览器 + node tools/serve.mjs dist 5550
├── patch.json                 # patch.gg 的工程描述（blendi/small-magic v2.4.2）
├── LICENSE / LICENCE-NOTES.md / MISSING_ASSETS.md / README.md / REMIX.md
├── .gitignore                 # node_modules, dist, shots, public/audio/*.ogg, public/people/, mixamo/, sonniss/
├── src/                       # 全部游戏源码（约 47 个文件）
│   ├── main.js                # 入口：建场景/模块、tick、safe()、window.lab
│   ├── spells.js              # 法术系统核心：SPELLS 表、按键、每帧分支、接线
│   ├── sound.js               # 音频系统（本阶段改动最大）
│   ├── blast.js               # 陨石爆炸演出（begin/gather/update/impact/boom）
│   ├── ruin.js                # 废墟物理（blast/heave/lattice/erase/dig 协作）
│   ├── domain.js  gojo.js  purple.js  zoltraak.js  barrier.js  earth.js  lattice.js  # 从 pmar 移植的 8 个模块
│   ├── cleave.js  colossus.js  gather.js  zenith.js  time.js  twister.js  hole.js    # 原版法术
│   ├── hud.js  menu.js  input.js  player.js  staff.js  fx.js  fire.js  flames.js …
│   ├── meadow/world.js        # 地形/挖掘/标记
│   └── physics/               # builder.ts, materials.ts, structure.ts, three-webgpu-shim.js
├── public/                    # 运行资源（见 §10）
│   ├── ui/                    # 1..11.webp + dash/life-bar/logo/loading/…（共 20 个）
│   ├── sfx/ (5 个)  music/ (5 个)
│   └── CREDITS.md  LICENSES/
├── vendor/three-avbd/         # 破坏物理引擎（MIT），从源码 import
├── tools/                     # 原版工具链（serve/cast/screens/hud-check/sound-*/wizard-* …）
├── docs/rune-circles.jpg
├── dist/                      # 构建产物（13.0 MB，当前 index-C3pQJonz.js）
├── _old_builds/               # 38 个历史 dist 快照（dist, dist14…）
├── shots/                     # 原版截图目录（空）
├── _probe_*.mjs  _smoke_all.mjs  _repro_*.mjs   # 本阶段写的探针（根目录，约 45 个）
└── _*.png                     # 本阶段取证截图（_jjk_*, _shot_*, _late_*, _real_*, _seq_*, _chk_*）
```

### 1.3 完整性结论

- **源码：完整**。`src/` 全在，`index.html`/`package.json`/`vite.config.mjs`/`build.mjs` 全在，`vendor/three-avbd` 全在。
- **依赖：可重装**。`package.json` + `package-lock.json` 齐全，`node_modules` 不需要拷贝。
- **资源：缺 3 类**（都不影响启动与沙盒游玩）：见 §10。
- **git**：只有 1 个提交 `b98f5dd Version 2.4.2`，**之后的全部工作都没提交过**：
  - 已跟踪但被修改（9 个）：`index.html`、`src/blast.js`、`src/hud.js`、`src/main.js`、`src/meadow/world.js`、`src/ruin.js`、`src/sound.js`、`src/spells.js`、`tools/serve.mjs`。
  - **完全未跟踪（`??`，一旦 `git clean` 就没了）**：8 个移植模块 `src/barrier.js`、`src/colossus.js`、`src/domain.js`、`src/earth.js`、`src/glsl_world.js`、`src/gojo.js`、`src/lattice.js`、`src/purple.js`、`src/zoltraak.js`（以及根目录约 45 个 `_probe_*.mjs` 与所有取证 `_*.png`、`REMIX.md`）。
  - **接手第一件事：先 `git add -A && git commit -m "snapshot before handover"`，把工作树固化下来，别做任何 `git clean` / `git checkout .`。**

---

## 2. 技术栈

| 项 | 值 |
|---|---|
| 语言/模块 | ES Module（`"type": "module"`），浏览器端 JS + 少量 TypeScript（仅 `src/physics/*.ts`，由 Vite 处理） |
| 3D | three.js **0.186.1** |
| 物理/破坏 | `vendor/three-avbd`（MIT），通过 Vite alias 直接 import 源码；`three/webgpu` 被 `src/physics/three-webgpu-shim.js` 顶替 |
| 构建 | Vite **8.3.5**（`node build.mjs` → `vite build --config vite.config.mjs`） |
| 测试/截图 | `playwright-core ^1.64.1` + 本机 Edge（Chromium） |
| Node | v24.20.0 / npm 11.19.0（实测） |
| 资源格式 | webp / ogg / glb |

---

## 3. 运行、构建、测试

### 3.1 构建与运行（照抄）

```powershell
cd D:\WorkBuddy\2026-11-30-20-10-42\remix

# 1) 先把正在跑的 5550 服务停掉（见 3.2，否则构建会失败）
Get-CimInstance Win32_Process -Filter "Name='node.exe'" |
  ? { $_.CommandLine -like "*serve.mjs*" } | % { Stop-Process -Id $_.ProcessId -Force }

# 2) 构建
npm run build

# 3) 起本地服务
node tools\serve.mjs dist 5550      # → http://127.0.0.1:5550
```

也可以双击 `play.bat`（起浏览器 + 服务）。

### 3.2 必须知道的三个环境事实

1. **构建前必须停掉 serve**：Vite 清空 `dist` 时，本机的 safe-delete 钩子会失败并抛 `Some operations were aborted`。
2. **`CHROME` 环境变量在本机为空**，Playwright 脚本必须显式给可执行文件：
   `$env:CHROME = "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"`
3. **测声音时绝不能加** `--autoplay-policy=no-user-gesture-required`。它会屏蔽浏览器的真实音频限制，前面几轮「爆音后静音」修不出来就是栽在这里。

### 3.3 URL 参数

| 参数 | 作用 |
|---|---|
| `?sandbox` | 跳过标题与决斗，直接进沙盒（本阶段所有探针都用它） |
| `?capture` | 关掉时钟，改由 `window.lab.step(dt, n)` 手动推帧（烘帧截图用） |
| `?colossus` | 打开 `colossus`（巨人·原版）法术条目；**不加时该条被 filter 掉，后面所有下标前移一位** |

### 3.4 页面内的调试面（`window.lab`）

`main.js:418` 暴露了：`spells, blast, ruin, world, walker, camera, air, fx, fire, sound, errors, counts, step(dt,n), teleport(x,z,fx,fz), view(eye,target), atomicBoom(x,z), reset, ready`。

本阶段新增（都在用）：

| API | 说明 |
|---|---|
| `lab.spells.keys()` | 返回当前 SPELLS 的 key 数组（**下标唯一可靠来源**） |
| `lab.spells.select(i)` | 按下标选法术 |
| `lab.spells.__seal()` | 返回烙印环状态 `{z,w,x,y,col,brand,phase}` |
| `lab.audio()` / `lab.sound.debug()` | `{state, now, hush, hushTarget, pre, out, ears, mix, bed, quiet, master, volume, rate, nan, nanPre, guard, rebuilt, errors}` |
| `lab.sound.levels()` | 每条总线的 RMS（mix/hush/pre/out/beds/hillsIn/roomIn/ringing/room） |
| `lab.sound.mixLevel()` | 混音总线 RMS（单值，巡检用） |
| `lab.sound.audit()` / `spy(on)` / `spyRead()` | 扫滤波器参数是否越界 / 挂监听 / 读坏节点榜 |
| `lab.sound.testHush(v)` / `testNan(on)` / `testBreak(on)` / `testPoison(on)` | 人为制造故障，验证自愈 |
| `lab.errors` / `#ver` | 每帧异常（去重，最多 20 条）/ 右下角 `build XXXXXXXX`（出错时变 `ERR …`） |

---

## 4. 代码地图（改之前先看这几处）

| 文件 | 关键内容 | 行锚（可能随后续编辑漂移，按符号搜） |
|---|---|---|
| `src/spells.js` | `SPELLS` 表（21 条）、按键映射、每帧分支、`select/reset/update`、`jjk*` 重做组 | 表 `:32-60`；按键 `:110`；`update` 分支 `:446-730`；`lab` 接口 `:397` |
| `src/main.js` | 建模块、`tick`、`safe()` 兜底、`lab`、`renderer.setAnimationLoop` | `safe` `:289`；`tick` `:302`；`lab` `:418` |
| `src/sound.js` | 全部音频：主链、守门人 Worklet、巡检、总线电平、事件音 | `guardParam :45`；`huntHot :210`；`mixLevel :252`；`levels :266`；`rebuildMaster :288`；`Sane` 源码 `:322`；`ensureHush :369`；`watchdog :376`；`send :452`；`atomicFlood :1555` |
| `src/blast.js` | 陨石爆炸：`begin/gather/update/impact/boom`、`weight` | `weight :154`；`impact :164`；`boom :225` |
| `src/ruin.js` | `blast(p,r,power)`、`heave(x,z,r,{sods,clods,power,up})`、`lattice()`、`erase()` | 搜 `export function blast` / `heave` |
| `src/domain.js` | 领域展开状态机（idle→choose→rise→live→fall） | 搜 `phase` |
| `src/hud.js` | 法术徽章：先试 `ui/{i+1}.webp`，失败回落 SVG 符号 | `:117 spellBar`、`:140 img.src` |

---

## 5. 法术总表（当前真实接线）

`SPELLS` 顺序即下标；**按键映射**（`src/spells.js:110`）按下标依次取：
`Digit1..Digit0, Minus, Equal, BracketLeft, BracketRight, Semicolon, Quote, KeyZ, KeyB, KeyC, KeyN, KeyG`。

| # | key | 名称 | 按键 | 实现 | 状态（依据） |
|---|---|---|---|---|---|
| 0 | fire | 火焰 | `1` | 原版 | ✅ |
| 1 | frost | 霜冻 | `2` | 原版 | ✅ |
| 2 | wind | 风 | `3` | 原版 | ✅ |
| 3 | growth | 生长 | `4` | 原版 | ✅ |
| 4 | explosion | 爆炸 | `5` | 原版（`blast`） | ✅ |
| 5 | singularity | 奇点 | `6` | 原版 | ✅ |
| 6 | tornado | 龙卷风 | `7` | 原版 | ✅ |
| 7 | time | 时间 | `8` | 原版 | ✅ |
| 8 | cleave | 斩击 | `9` | 原版；右键 = 格网斩（`lattice.js`） | ✅ 旧文档验证过 broken/fallen |
| 9 | gather | 聚日 | `0` | 原版（sandbox 专属） | ✅ |
| 10 | zenith | 天顶 | `-` | 原版（sandbox 专属） | ✅ |
| 11 | meteor | 陨石 | `=` | 原版 `blast` + 本阶段补的落点效果 | ✅ 本阶段实测 6/6 命中爆炸 |
| 12 | sigil | 符阵 | `[` | 工作树里新增（提交版 `spells.js` 里完全没有 `sigil`），三重符环 | ⚠️ 代码在、未单独截图验收 |
| 13 | atomic | 原子 | `]` | 本阶段重写落地块 | ✅ 声音+画面均实测 |
| 14 | zoltraak | 卓特拉客 | `;` | `src/zoltraak.js`（pmar `Tk`） | ✅ **本阶段实测：松手出紫色光束**（`_chk_zol2.png`） |
| 15 | barrier | 守护结界 | `'` | `src/barrier.js`（pmar `fk`） | ⚠️ 蓄力只见一个小的青蓝气泡，看不到六边形盾（`_late_barrier.png`）→ 待重做/确认 |
| 16 | earth | 巨人 | `Z` | `src/earth.js`（pmar `zD`） | ⚠️ 按住 2.5 秒屏上无符圈无巨人（`_late_earth.png`）→ 待重做/确认 |
| 17 | purple | 虚式茈 | `B` | **本阶段重做**（`jjkPurpleFire`） | ✅ 聚紫色球，松手一条紫色光枪贯穿草地（`_jjk_purple1/2.png`） |
| 18 | blue | 苍 | `C` | **本阶段重做**（`jjkBlueBurst`） | ✅ 蓝白吸引奇点 + 塌缩 + 坑 + 方块（`_jjk_blue2/3.png`） |
| 19 | red | 赫 | `N` | **本阶段重做**（`jjkRedBurst`） | ✅ 赤核 0.42s → 42 米外爆、火、砖块（`_jjk_red2.png`） |
| 20 | domain | 领域展开 | `G` | `src/domain.js`（pmar `zO`） | ❌ **本阶段实测：按住 3 秒屏幕上什么都没有**（`_chk_domain1.png`，`lab.errors` 空） |

> `colossus`（巨人·原版）在表里位于 11 位，但默认被 `.filter()` 过滤；带 `?colossus` 时所有下标后移一位。

### 5.1 鼠标语义

- 左键：施法（多数法术按住蓄力，松手放）。
- 右键：`zoltraak` = Great Zoltraak；`barrier` = 脚下球形护罩；`cleave` = 格网斩。
- **没有指针锁就放不出法术**：`mousedown` 只在 `document.pointerLockElement === canvas` 时生效（`src/spells.js:106` 附近）。自动化里需要 `Object.defineProperty(document,'pointerLockElement',{get:()=>canvas})`。

---

## 6. 本阶段（DeepSeek Harness）新增与修改

未提交的 diff：`index.html +29/-`、`src/blast.js +23`、`src/hud.js +59`、`src/main.js +80`、`src/meadow/world.js +12`、`src/ruin.js +71`、`src/sound.js +681`、`src/spells.js +749`、`tools/serve.mjs +17/-6`。

### 6.1 音频：从「爆音后全静音」到「有自愈的守门人」

**根因（本阶段查到，旧文档没找到）**

`src/sound.js:1555` 的 `atomicFlood` 里原本写着：

```js
send(chain(noise('white', …), band, e, P(0), mix), { air: 0.3, hills: 0.4 });
```

`chain()` 返回**最后一个节点**，也就是 `mix` 本身 → `send()` 把**整条混音总线**接进 `roomIn`（0.3）与 `hillsIn`（0.4）。而 `roomIn → room(3.2s IR) → 0.8 → mix`、`hillsIn → far(0.71s) → farLow(1250Hz) → 0.34 → far` 都是回路 → 环路增益 > 1，混音**指数增长**（实测约 e^(78/s)，0.7 秒一步涨 10⁴，峰值到 1e36），然后 1250 Hz 低通锁死 → Chrome 报 `BiquadFilterNode: state is bad` → NaN 蔓延 → 整条链静音。每触发一次该事件就再并一对环，越放越糟。

**修法（全部已落地）**

1. 去掉链尾的 `mix`：`send(chain(noise(...), band, e, P(0)), { air: 0.3, hills: 0.4 })`。
2. `src/sound.js:452` `send()` 加结构性防护：`node` 或 `to` 是主链节点（`mix/pre/hush/out/roomIn/hillsIn/ringing`）时直接丢弃并记 `send.loop`。
3. **守门人 Worklet**（`src/sound.js:322`，内联 `class Sane extends AudioWorkletProcessor`）：只把 **NaN / ±Infinity** 抹成 0，**不许**再钳位有限值（早期用 `|v|>8 → 0` 会把爆炸当坏数清零，等于「放完就静音」，已废弃）。
4. **两处总线防火墙**：`roomIn` 与 `hillsIn` 入口各串一个同样的 Worklet（`airGuard` / `hillGuard`），堵住以后新加的反馈。
5. **巡检** `watchdog()`（`src/sound.js:376`，开局就 `setInterval(400ms)` 常驻）：
   - `badAtOutput()` 有坏数 → `rebuildMaster()` 重建 `ears/pre/press/soft` 并重接；
   - `badAtMix()` 有坏数 → `huntBad()/huntStep()` 给最近 40 个滤波器挂 AnalyserNode，谁吐 NaN 就 `disconnect()` 掉；
   - `mixLevel() > 120` → `huntHot()` 高增益猎杀；
   - 最后 `hushRescue('watch')`。
6. **`hush` 兜底**：`ensureHush()` + 400ms 巡检；`hush.gain < 0.05 && hushTarget > 0.5` 就恢复。`impact()/pitBurst()` 里「爆炸瞬间把世界静音」的包络已删除。
7. **`impact()` 的变量遮蔽 bug**：形参 `{ ring: withRing = true, ears = true }` 遮住了主链低通 `ears`，`env(ears.frequency, …)` 等于 `true.frequency` → 抛 TypeError → **整个爆炸声音调度在第一行后中断**（这也是旧版「爆音后没声」的真凶之一）。已改成 `openEars`，函数体里 `ears` 永远指向节点。
8. **`env()` 防御**：`at`/`points` 非有限就丢弃该段包络并记 `env.*`，不再抛错打断整帧。
9. `main.js` 用 `safe(what, fn)` 包住 `ruin.update / spells.update / sound.update / post.render / tick`，异常只记 `lab.errors` 与 `#ver`，帧继续跑。

**实测（本阶段）**

- `_probe_audio2.mjs`：`state is bad` 0 次、`nan/nanPre` 0/0、`guard:"worklet"`、爆炸时 `pre 0.95`、`ears 20000→15468→4354→20000`、RMS 0.58~0.94。
- `_probe_heal.mjs`：人为毒化 → `hunt.cut` 切掉坏滤波器 → 声音自动回来。
- 用户 m01117 原话：**「声音是对的。」**

### 6.2 原子 / 陨石 的爆炸演出

- `src/blast.js` 新增 `boom(p, power = 1)`（`:225`）：直接跳到 `impact()`，并把 `weight`（`:154`）带给 `white/ink/blaze/shake/light`，让「小陨石」不会把天染成橘色。
- 原子落地块（`src/spells.js` 的 `atomic` 消费块）：`flash 0.5 / r 44`、`shock 64`、`blast.boom()`、`ruin.blast(23,6)`、`ruin.heave(23*0.9, {sods:70, clods:170, power:1.9, up:1.5})`、坑 `world.dig(x,z,23,7.5)`。
  - 坑从 42 米缩到 23 米的原因：42 米时镜头会站在坑里，前景只剩一片平涂土色。
- 陨石落地块：按 `wet`（落水/落陆）分流；落陆时 `world.dig(cr,1.8+1.3b)` + `blast.boom(p, 0.55+0.3b)` + `ruin.blast/heave` + 点火 + 焦土；落水时打出 90 颗水柱/蒸汽，**不再什么都没发生**。
- 已知观感问题：爆炸后整屏偏橘（`blaze`），用户未直接抱怨，**待定**。

### 6.3 苍 / 赫 / 虚式茈 重做（不再走 pmar 模块）

旧版这两个 JJK 技能在这里是死的，原因分别是：

- **赫**：`redEdge` 这个布尔**全文只读不写**（声明在 `src/spells.js:79` 附近），`if (down && redEdge)` 永远为假 → 一次都不会触发。
- **苍 / 茈**：委托给 `src/gojo.js` / `src/purple.js`，那是为 pmar 的竞技场写的模块，在这个世界里**什么都不画**（法杖亮一下而已，用户看到的「没效果」）。

现在改成 `src/spells.js` 内的自绘组（**不删旧模块，只是不再接线**）：

| 法术 | 实现 | 视觉 |
|---|---|---|
| 苍 `C` | `jjkBlueG` + `jjkShow()` + `jjkBlueBurst(c,p)` `:216` | 按住：蓝白核心 + 3 圈快转的环 + 尘土往里吸 + 草地打蓝光；松手：24~38 米白蓝闪光、冲击环、`world.dig(6~11,3)` 碗坑、`ruin.blast` 撞开、`ruin.heave` 掀土、170 颗朝内火花 + 46 颗蓝白光球。**不点火** |
| 赫 `N` | `jjkRedG` + `jjkRedBurst(c,p)` `:236` | 按下 0.42 s 引信（赤核+环），炸开：42 米赤红闪光、46 米冲击环、15 米撞开、17 米掀土、260 颗外抛火星、点火 7 米 |
| 虚式茈 `B` | `jjkPurpleG` + `jjkPurpleFire(c,p)` `:267` | 按住聚紫球（1.0 s 满）；松手沿视线 26~62 米，110 颗紫色光球铺路，每 1/6 段挖坑 + `ruin.blast` + `ruin.heave` |

配套修的小问题：`lab.spells.keys()`（下标唯一真相）、`jjkHide()` 在切法术/重置时隐藏三组、`sealR` 重设（见 6.4）。

### 6.4 烙印环残留（用户报的「留一个大圆环，换技能还变色」）

`blast.brand` 结束时 `U.uSeal.value.z` 被写成 12 米却从不复位，而 `uSealCol` 每帧按当前法术重写颜色 → 环留在原地、换技能换色。
修法：所有 13 处 `U.uSeal.value.z = …` 之后同步 `sealR = U.uSeal.value.z;`，帧末 `if (!branded) U.uSeal.value.z = sealR || 6;`。

### 6.5 服务与工具

- `tools/serve.mjs`：请求 URL 解码失败/文件消失不再让整个服务崩（`req.on('error')`、`stream.on('error')`、目录回落 index.html、`Cache-Control: no-store`）。
- `src/hud.js`：法术条每个槽先试 `ui/{n}.webp`，取不到就用代码画的 SVG 符号（新法术因此不会没有图标，只是控制台 404）。
- `index.html`：`#hint` 补了中文玩法条；`#ver` 显示 `build <hash>`，出错时显示 `ERR …`。

---

## 7. 当前状态：完成 / 未完成 / 待验证

### 7.1 已完成且有实测证据

- 音频：整局静音的根因修复 + 自愈体系（§6.1）。
- 原子：坑 + 火球 + 烟柱 + 掀土 + 碎片。
- 陨石：落地必炸（陆地/水面都有效果）。
- 苍 / 赫 / 虚式茈：重做并逐帧截图验证。
- 烙印环不再残留、不再随技能变色。
- 每帧异常不再让整局停摆（`safe()` + `lab.errors`）。
- `lab` 调试面（音频、总线电平、法术表下标、烙痕状态）。

### 7.2 未完成 / 需要重做

1. **领域展开（`G`）**：按住 3 秒无任何画面（实测），状态机疑似没有推进。**这是当前最该先修的**。
2. **守护结界（`'`）**：只有一个小青蓝气泡，六边形盾看不见。
3. **巨人（`Z`）**：按住 2.5 秒没有符圈、没有巨人。
4. **后期技能「大部分没效果」**：用户 m01366 反馈；自动化在同一构建上复现不出（真机 60fps、`lab.errors` 空、fps 61、按序施法全部有状态推进）。**需要用户在新构建上再确认一次**，并让他说明是哪几个技能、按住多久。

### 7.3 待验证（不要当成已完成）

- `sigil`（符阵，`[`）本阶段写的三重符环：代码在，未单独截图验收。
- `barrier` 右键球形护罩、`zoltraak` 右键 Great：旧文档说验证过，本阶段只验了左键。
- 格网斩（斩击右键）的视觉效果：旧文档有计数证据，没有本阶段截图。
- HUD 徽章与按键是否一致、`#hint` 文案是否覆盖新技能：未逐条核对。

---

## 8. 已知问题清单（按优先级）

| # | 问题 | 证据 | 建议 |
|---|---|---|---|
| 1 | 领域展开按住无画面 | `_chk_domain1.png`（build `C3pQJonz`），`lab.errors` 空 | 先打印 `domainM.phase` 看是否进 `choose`，再决定修状态机还是重做视觉 |
| 2 | 守护结界只有小气泡 | `_late_barrier.png` | 同上：`bar.phase/charge` |
| 3 | 巨人无画面 | `_late_earth.png` | `earthZ.drawing/charge` |
| 4 | 用户「后面技能大部分没效果」 | m01366 文字反馈 | 让用户在新构建复测，记录「选中→按住多久→期望」，别猜 |
| 5 | 爆炸后整屏偏橘 | `_shot_a3/a4.png` | `blast` 的 `blaze/ink` 乘 `weight` 再调 |
| 6 | `ui/12..21.webp` 缺失 → 控制台 404 | 浏览器控制台 | 无实际影响（有 SVG 回落）；要补需原版素材 |
| 7 | `public/people/wizard.glb` 缺失 → 无决斗/菜单 | `MISSING_ASSETS.md` | 需要 Mixamo 手动下载（许可证不允许随仓库分发） |
| 8 | 68 段录音缺失（`dist/audio/manifest.json` 为 `[]`） | 同上 | `node tools/sounds.mjs fetch`（约 900 MB 下载，留 10 MB） |
| 9 | 偶发 `BiquadFilterNode: state is bad` | 已从「必现」压到「未复现」 | 若再现，看 `lab.sound.spyRead()` 的 `top` 榜 |

---

## 9. 测试脚本与最近结果

### 9.1 探针脚本（都在项目根，`node xxx.mjs`，需先给 `$env:CHROME`）

| 脚本 | 干什么 | 最近结果 |
|---|---|---|
| `_probe_jjk.mjs` | 按 key 选苍/赫/茈 → 按住 → 截图 → 松手 → 截图 | `blue=18 red=19 purple=17`，`errors 0`，三套效果都有画面 |
| `_probe_check2.mjs` | 领域按住 3s + 卓特拉客蓄力松手 | 领域无画面；卓特拉客松手出光束；`pageerrors 0` |
| `_probe_atomic.mjs` | `?sandbox&capture` + `lab.atomicBoom(0,36)` 烘 5 帧 | 火球/蘑菇云/坑都有（`_shot_a1..a5.png`） |
| `_probe_meteor.mjs` | 选陨石按住 150 帧松手，等 `blast.phase==='boom'` 连拍 | 命中并爆炸（`_shot_m1..m3.png`） |
| `_probe_spots.mjs` | 草地/岸边/远处 × 陨石/原子 六连测 | 6/6 `blast=boom`，零报错 |
| `_probe_audio2.mjs` | 真实音频策略 + 原子 + 监听滤波器 | `state is bad` 0 次，`nan 0`，RMS 有值 |
| `_probe_heal.mjs` | 投毒 → hunt 自愈 → 再放原子 | 声音恢复，`hunt.cut` 有记录 |
| `_probe_poison.mjs` / `_probe_state.mjs` / `_probe_levels.mjs` / `_probe_rms.mjs` | 音频诊断（混音口坏数、逐总线 RMS） | 均已通过 |
| `_probe_late.mjs` | 依次放后期五法术并截图 | `modules ok`、`errors 0`（但画面见 §8） |
| `_probe_real.mjs` | 真机循环（非 capture）+ fps + 按序施法 | `fps idle 137.5 / after atomic 61.5`，`lab.errors []` |
| `_smoke_all.mjs` / `_repro_exact.mjs` / `_repro_reverse.mjs` | 全法术冒烟与压力 | 全绿、零报错 |

### 9.2 原版工具链（`tools/`）

`serve.mjs`（静态服务）、`cast.mjs`（施法+截图，`--spell N` 是下标）、`screens.mjs`、`hud-check.mjs`、`sound-live.mjs`、`sounds.mjs`（录音抓取）、`wizard-*.mjs`（Mixamo 导出的巫师）、`duel-net-check.mjs` 等。

---

## 10. 资源完整性

| 类别 | 现状 |
|---|---|
| 源码 | ✅ 完整（`src/`、`vendor/three-avbd/`、`index.html`、配置与构建脚本） |
| 依赖描述 | ✅ `package.json` + `package-lock.json`（`node_modules` 可重装，不用拷贝） |
| 贴图/UI | ⚠️ `public/ui/` 20 个（1..11.webp + dash/life-bar/logo/loading/…）；**`12..21.webp` 不存在**（新法术徽章回落到 SVG） |
| 音效素材 | ⚠️ `public/sfx/` 5 个、`public/music/` 5 个；**68 段 ogg 录音不在仓库**（`MISSING_ASSETS.md`），`dist/audio/manifest.json` = `[]` |
| 角色 | ❌ `public/people/wizard.glb` 不存在 → 没有决斗与菜单，只能进沙盒（页面底部会说明） |
| 构建产物 | ✅ `dist/` 13.0 MB，当前入口 `index-C3pQJonz.js`（1,727,149 B） |

**这些缺失都不是本阶段造成的**，是原版许可证不允许随仓库分发的素材。补法写在 `MISSING_ASSETS.md`，不要伪造。

---

## 11. 与旧 `HANDOFF.md` 的差异（重要）

| 旧文档的说法 | 现在的真实情况 |
|---|---|
| 当前 bundle `index-BkaMmyIp.js` | 现在是 `index-C3pQJonz.js`（已重建多次） |
| 「原子爆音后全静音」原因未定，建议删 hush 段止血 | **已定位**：`send(chain(…, mix), {air,hills})` 把混音总线接进混响/回声形成正反馈；已从结构上修掉，hush 段也确实删了 |
| 「`BiquadFilterNode: state is bad` 可能来自 exponentialRamp 目标 ≤0」 | 真正来源是 1250 Hz 低通被指数增长的信号锁死；参数级 NaN 在 Chrome 里根本写不进去（会抛 TypeError） |
| 苍/赫 只是「⚠️ 见未解决问题」 | 已查明 `redEdge` 永不置真 + 模块不适用，**三个 JJK 技能已重做** |
| 虚式茈「⚠️ 见未解决问题」 | 已重做（紫枪贯穿） |
| 领域展开 ✅ 验证过 | 现在**按住无画面**，待修 |
| 守护结界 ✅ 画盾 | 现在只有小气泡，待确认/重做 |
| 巨人 ✅ | 现在按住无画面，待确认/重做 |
| `_probe_hush.mjs` 等旧脚本是「全部通过」的证据 | 仍然可用，但用户实测才是准绳；本阶段新增了 §9.1 那一批 |
| 未提及 `safe()` / `lab.errors` | 现在每帧异常都被兜住并记录 |
| 未提及 `seal` 残留 | 已修（§6.4） |
| 未提及陨石落地「只砸小坑」 | 已修（§6.2） |

仍然有效的旧经验：§3.2 的三条环境事实、`cast.mjs --spell N` 是下标、colossus 被 filter 导致下标前移、模块必须核对「创建→施放→update→cancel」、`domain.hold(e,t,n)` 的 n 是 dt、格网斩是斩击的右键变体、构建前停服务、测声音别加 autoplay flag。

---

## 12. 不要删 / 不要大改的地方

1. `src/sound.js` 里的 **守门人 Worklet、`airGuard`/`hillGuard`、`watchdog`、`send()` 防护、`env()` 有限性检查、`impact()` 的 `openEars`**——它们是「不再整局静音」的唯一保障，删任意一条都可能复发。
2. `src/blast.js` 的 `weight` 与 `boom()`；`src/spells.js` 的 `jjkBlueG/jjkRedG/jjkPurpleG` 与三个 `jjk*Burst/Fire`。
3. `src/spells.js` 的 `sealR` + 帧末 `if (!branded) U.uSeal.value.z = sealR || 6;`。
4. `src/main.js` 的 `safe()` 包裹与 `lab` 暴露（`lab.audio/errors/spells.keys/__seal/atomicBoom`）。
5. `tools/serve.mjs` 的错误容错（文件被重建时不能让服务挂）。
6. **不要删除 `src/gojo.js` / `src/purple.js` / `src/domain.js` 等移植模块**——它们只是暂时不接线，后面可能要用。
7. 不要改 `vite.config.mjs` 的 `base: './'` 与 `publicDir`，也不要把 `vendor/three-avbd` 换成 npm 包。

---

## 13. 用户习惯（必须遵守）

- 中文交流，口语化，喜欢**表格**对比。
- **一步一步来**：做完一个阶段先验证、再继续；不要一次改十几个文件。
- **暂时不需要性能优化**（用户明确说过）。
- 极度反感反复轮询、卡在同一个脚本上；脚本先在本地跑通，再谈别的。
- 需求会在中途迭代；视觉偏好「大、有冲击力」，喜欢咒术回战那套演出（苍/赫/茈）。
- 对「自动化通过」不买账——**每次改完要请他实际玩一遍**，并且不要把「自动化通过」说成「用户验证通过」。

---

## 14. 给 Codex 的接手指令（用户要求，逐条执行）

Codex 接手后必须：

1. 首先阅读本文件 `CODEX_HANDOFF.md`。
2. 打开 `src/` 实际核对代码，不要只信文档。
3. 先向用户汇报**你自己对项目的理解**（技术栈、结构、当前状态）。
4. 汇报：已完成的、没解决的、下一步计划。
5. **不允许**一上来重写项目或大规模重构。
6. **不允许**随意删除原作者代码、已有功能或资源。
7. **不允许**重复开发已经完成的功能（先看 §7.1）。
8. 优先处理当前最重要的未解决问题（§8 第 1~4 条）。
9. 每次只做一个明确的小阶段，完成后跑测试并向用户汇报。
10. **得到用户确认后**，再进入下一阶段。

---

## 15. 建议的下一步（Codex 从这里开始）

1. **领域展开（`G`）**：先读 `src/domain.js` 的 `hold()`，在页面里打印 `domainM.phase` 与 `charge`，确认按住时是否从 `idle` 走到 `choose`；如果状态机正常而只是没画东西，就照 §6.3 的方式自绘（黑红鸟居穹顶 + 天压黑 + 领域内的斩击），不要再依赖 pmar 的模块网格。
2. **守护结界 / 巨人**：同样先看 `bar.phase` / `earthZ.drawing` 是否推进，再决定「修接线」还是「重做视觉」。
3. **请用户复测**：在新构建上依次放 苍 → 赫 → 茈 → 原子 → 卓特拉客 → 领域，记录哪几个「没效果」，并把 `#ver` 的构建号报给你。
4. 最后再回头做旧文档第 4 步：`purpleM/gojoM/earthZ` 的 update 视觉、格网斩截图、HUD 徽章与按键一致性、`#hint` 文案补全。

**给 Codex 的一条硬提醒**：本项目的每一个「看起来没效果」都可能是三种完全不同的原因——没接线、接了但不画、或者画了但被别的东西挡住。先用 `lab` 打印状态，再改代码，别凭截图猜。

---

## 16. 当前执行断点（2026-12-02 追加）

> 这一节是后续新对话的优先接续点。上面的旧路径 `D:\WorkBuddy\2026-11-30-20-10-42\remix` 只作历史参考；**当前实际工作目录是 `D:\Codex++\游戏开发`**。

### 16.1 当前构建

- 构建号：`DqowV1EK`
- 入口：`dist/assets/index-DqowV1EK.js`
- 本地地址：`http://127.0.0.1:5550`
- `node --check`：`src/atomic.js`、`src/spells.js`、`src/sound.js`、`src/main.js` 均通过。

### 16.2 本轮完成：I AM ATOMIC 第二轮演出强化

- `src/atomic.js` 保留并强化六阶段：聚集、压缩、术式展开、终焉宣告、爆发、余波。
- 演出中心始终使用角色的世界坐标；不读取准星落点。蓄力开始立即锁定移动，结束时解锁。
- 新增第二层延迟空气压力壳、三层递进地面冲击环和 96 条放射状地面裂纹。
- 削减原先过强的胶囊形青蓝气泡，避免把角色包成普通透明护盾。
- 深蓝电影调色改为正常混合的暗角，不再用屏幕混合把全场洗成粉紫色。
- `src/spells.js` 不再用共享的暖色 `#dim` 覆盖原子技能天空，环境压暗改为冷蓝。
- 台词阶段隐藏法术栏、提示和准星；技能结束后恢复。
- 运行中切换第一/第三人称会立即同步镜头模式，特效仍绑定同一个角色世界坐标。
- 音频继续使用分阶段链路；爆发后 `hush`、`ears`、总线电平和后续技能均能恢复。

### 16.3 本轮验证

| 探针 | 结果 |
|---|---|
| `_probe_iamatomic_views.mjs` | 第一/第三人称完整跑通；运行中切换视角通过；页面错误 `0` |
| `_probe_iamatomic_audio.mjs` | `completed=true`、`unlocked=true`、`hushRestored=true`、`earsRestored=true`、`nanClean=true`、`audioAlive=true` |
| `_probe_atomic_residue.mjs` | 完整释放后法印 `w=0`；快速点击取消后无残留 |
| `_probe_iamatomic_perf.mjs` | 单独运行平均 `80.7 FPS`，`p95 18.2 ms`，最大单帧 `109.2 ms`，`errors=[]` |

验收截图：

- 第一人称术式展开：`_verify_atomic_v2_first_3_array.png`
- 第三人称终焉宣告：`_verify_atomic_v2_third_4_line.png`
- 第三人称爆发：`_verify_atomic_v2_third_5_burst.png`
- 第三人称余波：`_verify_atomic_v2_third_6_after.png`

### 16.4 下一步接手规则

1. 先让用户实际刷新 `http://127.0.0.1:5550` 试玩并给出具体观感；自动化通过不等于用户验收。
2. 若继续原子，只根据用户指出的具体阶段调镜头、亮度或冲击波寿命，不重写已完成模块。
3. 再回后期法术时，优先重新核对 `G` 领域展开、`'` 守护结界和巨人的当前真实状态；旧文档结论可能已落后。
4. 每次完成一个阶段，都必须把新构建号、改动、验证结果继续追加到本节，避免长对话断开后丢失断点。

### 16.5 修复 I AM ATOMIC 释放期间镜头高速自旋

**真正原因**

`src/atomic.js` 每帧用 `camera.getWorldDirection()` 读取摄像机当前前方向，但这个方向上一帧已经被技能镜头改写。随后又用这个方向配合侧向偏移计算新的 `eye/target`，导致每一帧都把上一帧的侧向构图继续叠加，形成正反馈。人物控制器没有旋转；故障是摄像机航向持续累积。

**修复**

- 只在 `begin()` 时记录一次摄像机基准 `Quaternion`、水平前向和侧向。
- 技能播放期间固定使用这份基准方向构图，不再回读已被技能镜头改写的当前方向。
- 第一/第三人称切换仍可运行，但只改变构图距离与高度，不改变基准航向。
- `finish()` 显式将技能镜头权重 `view.k`、后处理状态清零。
- 没有修改技能特效、爆炸演出、人物控制器或普通鼠标视角控制。

**验证**

| 项目 | 修复前 | 修复后 |
|---|---|---|
| 第一人称累计航向变化 | `3240°` | `0°` |
| 第三人称累计航向变化 | `720°` | `0°` |
| 第一/第三人称人物 `walker.yaw` | 全程稳定 | 全程稳定 |
| 第一人称最大采样变化 | `44.6°/0.1s` | `3.4°/0.1s` |
| 第三人称最大采样变化 | `178.2°/0.1s` | `8.3°/0.1s` |

- `_probe_atomic_spin.mjs`：两种视角完成整段技能，最终镜头与人物朝向恢复原值，错误 `0`。
- `_probe_iamatomic_audio.mjs`：`completed=true`、`unlocked=true`、`hushRestored=true`、`earsRestored=true`、`nanClean=true`、`audioAlive=true`。
- `_probe_spell_regression.mjs`：21 个法术全部可选中并释放，`finalErrors=[]`、`pageErrors=[]`。

### 16.6 手部第一阶段精修（2026-12-02）

当前构建：`CeGLlnSC`

**改动**

- 加长四指并收窄第一人称手掌，修正手掌过宽、手指过短的比例。
- 在指根增加连续关节与掌背结构，减少手指像独立圆柱插在手掌上的感觉。
- 修正拇指根部连接和外张角，避免拇指与手掌分离。
- 握拳姿势改为手背朝镜头，能直接看到卷曲的指节。
- 第三人称共享手部比例从 `1.08` 调到 `1.38`，并提高握拳、指天和施术姿势的抬臂幅度。
- 保留第一/第三人称共享骨骼、苍/赫预备手势和程序化手指动作。

**验证**

| 探针 | 结果 |
|---|---|
| `_probe_hand_stage.mjs` | 待机、张开、握拳、指天、苍、赫均跑通；第一/第三人称姿势数据正常；页面错误 `0` |
| `_probe_spell_regression.mjs` | 21 个法术全部可选中并释放；`finalErrors=[]`、`pageErrors=[]` |
| `_probe_thirdperson.mjs` | 第三人称切换、移动、停步、替身动作正常；`labErrors=[]`、`pageErrors=[]` |

验收截图：

- 第一人称张开：`_verify_hand_first_open.png`
- 第一人称握拳：`_verify_hand_first_fist.png`
- 第一人称赫姿势：`_verify_hand_first_red.png`
- 第三人称张开：`_verify_hand_third_open.png`
- 第三人称握拳：`_verify_hand_third_fist.png`
- 第三人称赫姿势：`_verify_hand_third_red.png`

### 16.7 符阵重做为天空审判（2026-12-02）

当前构建：`BYDlvET5`

**改动**

- `src/spells.js` 的 `sigil` 分支改用 `src/skyJudgment.js`；`[` 键、落点锁定、蓄力释放门槛、冷却和原伤害/地形处理规模保留。
- 删除符阵路径里的地面预热符圈、七处火柱、点火和焦土表现。
- 新模块包含 7 层天空法阵，层间高度、尺寸、边数、倾角、转向和转速不同；逐层写绘，带层间能量线、汇聚粒子、压缩核心和空间扭曲。
- 垂直能量柱由三层体积柱、核心、流动能量环和符文粒子组成；落地后生成多层冲击环、裂纹、飞散粒子和短暂地面法阵。
- `src/sound.js` 新增符阵专用阶段事件，复用原有守门人、总线、回响和合成音频设施；持续能量柱声在结束或取消时淡出停止。

**验证**

| 探针 | 结果 |
|---|---|
| `_probe_sky_sigil.mjs` | 第一/第三人称完整流程、运行中切视角、提前取消均通过；镜头和法印清理通过；页面错误 `0` |
| `_probe_sky_sigil_audio.mjs` | 音频解锁、阶段电平、冲击峰值、`hush/ears` 恢复、无 NaN、结束后后续法术有声均通过 |
| `_probe_sky_sigil_perf.mjs` | 平均 `81.0 FPS`，`p95 18.3ms`，最大单帧 `48.6ms`，技能结束后无锁和无残留 |
| `_probe_spell_regression.mjs` | 21 个法术仍可选中；`finalErrors=[]`、`pageErrors=[]` |

验收截图：`_verify_sky_sigil_first_*.png`、`_verify_sky_sigil_third_*.png`。

### 16.8 天空审判音效层次精修（2026-12-02）

当前构建：`Ds76mutd`

**改动**

- `sigilSkyLayer` 的七层音从短玻璃钟改成更长的左右移动钟声，增加泛音尾巴和不同层之间的音高/位置变化。
- `sigilSkyCharge` 新增逐渐加速的低频心跳、三角波上升音和带通压力噪声，蓄满时更有“东西正在压下来”的推进感。
- `sigilSkyPreRelease` 把长吸气收成短吸气，追加三枚高音锁点和一次低频落锁，给能量柱开始前留出明确停顿。
- `sigilSkyImpact` 追加实体撞地、左右交替的延迟共振和 18 个碎石颗粒；冲击后仍有长尾，但不会和能量柱共用重复干声。
- `sigilBeamStart`、`sigilAfterSnd` 去掉 `bus -> pan -> mix` 与 `send(bus)` 同时存在的重复干声路径；保留空间声和混响发送。
- 没有改动守门人 Worklet、`airGuard/hillGuard`、`watchdog`、`send()` 防护、视觉时间线、按键、冷却或落点逻辑。

**验证**

| 探针 | 结果 |
|---|---|
| `_probe_sky_sigil_audio.mjs` | 完成、解锁、音频恢复、无 NaN、后续法术有声；页面上报的只有已知缺失资源 404 |
| `_probe_sky_sigil_early_release.mjs` | 提前松手排队、蓄满开阵、冲击、完成、解锁和音频存活全部通过 |
| `_probe_sky_sigil_audio_levels.mjs` | 阶段峰值 `draw 0.2058 / charge 0.0724 / break 0.0843 / fall 0.1223 / impact 0.4865 / after 0.0990`；`impact` 峰值在 `t=3.46s`；`guard=worklet`、`nan/nanPre=0/0`、`labErrors=[]`、`pageErrors=[]` |
| `_probe_spell_regression.mjs` | 21 个法术可选中；`finalErrors=[]`、`pageErrors=[]`、`build Ds76mutd` |

`http://127.0.0.1:5550/` 已重新启动并返回 HTTP 200。自动探针只证明音频链和阶段时序，最终音色仍以用户耳机实听为准。

### 16.9 天空审判音效第二轮硬改（2026-12-02）

当前构建：`DK_BcLCl`

用户实听反馈 `Ds76mutd` 仍然“太软”。问题不在有没有声，而在能量分布：玻璃钟和透明泛音占主导，低频只有单点心跳，释放瞬间又被 `duck(..., 0.2, ...)` 压住。

**改动**

- 降低每层玻璃钟的透明泛音占比，追加低频三角木槌和宽带瞬时撞地，让七层落下有实体重量。
- 蓄力新增 `36.71 / 55 / 73.42 Hz` 锯齿低频组，经低通和 `shaper(1.8)` 失真；随蓄力抬高滤波和增益。
- 预释放落锁改为 `98 -> 38 Hz` 主冲击加 `49 -> 28 Hz` 方波下潜，并叠加一拍重击。
- 冲击总线峰值从 `1.25` 提到 `1.85`；超低音改成 `72 -> 24 Hz` 硬饱和；增加宽频撞地、金属噪声撕裂、低频锯齿爆团和 30 个碎石颗粒。
- `sigilSkyImpact` 的 duck 从 `0.2` 调到 `0.62`，不再让冲击起点几乎被全局 hush 吃掉。
- 没有修改触发时间、镜头、法阵、冷却、按键、`send()` 防护、Worklet 或 watchdog。

**验证**

| 探针 | 结果 |
|---|---|
| `_probe_sky_sigil_audio_levels.mjs` | `draw 0.2584 / charge 0.1189 / break 0.7856 / fall 0.1009 / impact 1.5494 / after 0.1559`；峰值 `1.5494` 在 `t=3.50s`；完成、音频运行、无 NaN、`guard=worklet` |
| `_probe_sky_sigil_audio.mjs` | 标准释放完成；`hush/ears` 恢复；后续法术有声；页面仅已知缺失资源 404 |
| `_probe_sky_sigil_early_release.mjs` | 提前松手排队、蓄满开阵、冲击、完成、解锁、音频存活全部通过 |
| `_probe_spell_regression.mjs` | 21 个法术可选中；`finalErrors=[]`、`pageErrors=[]`、`build DK_BcLCl` |

`http://127.0.0.1:5550/` 返回 HTTP 200。自动电平只能证明冲击显著增强，是否达到用户要求的“硬”仍需耳机实听。

### 16.10 天空审判音效恢复原版（2026-12-02）

当前构建：`CSpdNg8s`

用户明确要求恢复原来的音效。已把 `src/sound.js` 内 `sigilSkyLayer / sigilSkyBegin / sigilSkyCharge / sigilSkyExpand / sigilSkyPreRelease / sigilSkyImpact / sigilBeamStart / sigilAfterSnd` 完整恢复到两轮修改之前，并删除修改期新增的 `sigilBeat`、失真低频组、额外落锁、撞地层、金属撕裂、延迟共振、碎石颗粒与能量柱漂移声。

重建后产物哈希回到 `CSpdNg8s`，与修改前目标构建完全一致。没有改动法阵视觉、`[` 触发、落点锁定、冷却、守门人 Worklet、`watchdog` 或 `send()` 防护。

**验证**

| 探针 | 结果 |
|---|---|
| `_probe_sky_sigil_audio.mjs` | 标准释放完成、解锁、`hush/ears` 恢复、无 NaN、后续法术有声；页面仅已知缺失资源 404 |
| `_probe_sky_sigil_early_release.mjs` | 提前松手、延迟开阵、冲击、完成、解锁和音频存活全部通过 |
| `_probe_spell_regression.mjs` | 21 个法术可选中；`finalErrors=[]`、`pageErrors=[]`、`build CSpdNg8s` |

`http://127.0.0.1:5550/` 返回 HTTP 200，服务保持运行。

### 16.11 天空法阵接回早期原符阵音效（2026-12-02）

当前构建：`C89UCtRs`

用户指出 `CSpdNg8s` 的独立天空钟声仍不是“原来的音效”。继续核对 `REMIX.md` 后确认，早期符阵音效一直保留在 `sound.js`：

- `sigilWrite` 直接调用原版 `seal(i)`。
- `sigilStrike` 产生 highpass 白噪裂声、`130 → 40 Hz` 失真下滑和 `rockbreak`。
- `sigilBurst` 直接调用原版 `impact(place)`，与 Explosion 释放同一套低频和余浪。

本轮只改声音触发，不改天空法阵视觉：

- 三层写绘分别触发 `sigilWrite` 的 ring `0 / 1 / 2`。
- `break` 阶段按原 `0.085s` 间隔触发六次 `sigilStrike`。
- `impact` 阶段触发一次 `sigilBurst`。
- `sigilSkyStart / sigilLayer / sigilExpand / sigilCharge / sigilPreRelease / sigilBeamStart / sigilImpact / sigilAfter / sigilEnd / sigilCancel` 保留在音频系统内，但天空法阵不再触发。
- `sigilStrike` 增加可选 `delay`，用于恢复原来的六连击时序。

**验证**

| 探针 | 结果 |
|---|---|
| `_probe_sigil_original_audio.mjs` | 实际 cue：`3 × sigilWrite / 6 × sigilStrike / 1 × sigilBurst`；天空音轨 cue 全部缺席；完成、音频运行、无 NaN |
| `_probe_sky_sigil_audio.mjs` | 标准释放完成、解锁、音频恢复；冲击后后续法术有声；页面仅已知缺失资源 404 |
| `_probe_sky_sigil_early_release.mjs` | 提前松手、延迟开阵、冲击、完成、解锁和音频存活全部通过 |
| `_probe_spell_regression.mjs` | 21 个法术可选中；`finalErrors=[]`、`pageErrors=[]`、`build C89UCtRs` |

`http://127.0.0.1:5550/` 返回 HTTP 200。

### 16.12 恢复旧线程 BYDlvET5 的符阵音效路径（2026-12-02）

当前构建：`hxtY8eMo`

用户用截图指定旧线程「重做天空大型魔法阵攻击技能」。该线程最终构建为 `BYDlvET5`，不是后来独立玻璃钟版的 `CSpdNg8s`。从旧会话 rollout 中取回了当时的精确 `sound.js` 接线：

- `sigilSkyStart → atomicBegin() + seal(0) + worldTone`
- `sigilLayer → seal(i) + worldTone`
- `sigilExpand → atomicArraySnd()`
- `sigilCharge → atomicChargeSnd()`
- `sigilPreRelease → atomicLineSnd()`
- `sigilBeamStart → sigilBeamStart()`
- `sigilImpact → atomicFire() + gust() + tail`
- `sigilAfter → atomicAfterSnd()`
- `sigilEnd / sigilCancel → sigilBeamStop() + atomicStop()`

`src/skyJudgment.js` 已恢复对应的阶段 cue 触发。后续视觉精修继续保留，只把声音换回旧线程版本。旧地面符阵的 `sigilWrite / sigilStrike / sigilBurst` 不参与天空法阵。

**验证**

| 探针 | 结果 |
|---|---|
| `_probe_sigil_byd_audio.mjs` | `sigilSkyStart=1 / sigilLayer=7 / sigilExpand=1 / sigilCharge=43 / sigilPreRelease=1 / sigilBeamStart=1 / sigilImpact=1 / sigilAfter=1 / sigilEnd=1`；地面符阵 cue 全缺席；完成、音频运行、无 NaN |
| `_probe_sky_sigil_audio.mjs` | 标准释放完成、解锁、音频恢复、后续法术有声；页面仅已知缺失资源 404 |
| `_probe_sky_sigil_early_release.mjs` | 提前松手、延迟开阵、冲击、完成、解锁和音频存活全部通过；冲击 RMS 峰值约 `1.4103` |
| `_probe_spell_regression.mjs` | 21 个法术可选中；`finalErrors=[]`、`pageErrors=[]`、`build hxtY8eMo` |

`http://127.0.0.1:5550/` 返回 HTTP 200。

### 16.13 符阵视觉布局与层次结构精修（2026-12-02）

当前构建：`CHXxc3tY`

本轮只优化 `[` 键「符阵」的视觉结构，没有改技能名称、触发方式、蓄力/释放心流、攻击判定、冷却、伤害地形处理或音效接线。

**布局**

- `src/skyJudgment.js` 新增集中配置 `SIGIL_LAYOUT`，七层的位置、尺寸、边数、倾角、初始朝向、转速和亮度都从这里读取。
- 七层改为严格同轴、下大上小：高度 `15.0 / 22.0 / 29.0 / 36.0 / 42.5 / 48.5 / 55.0`，尺寸 `42.0 / 35.5 / 30.0 / 25.0 / 20.5 / 16.5 / 11.2`，最小层距 `6.0`。
- 底层主体保持完全水平，亮度系数 `1.10`，是全场唯一最大圆盘；中间和顶部层使用蓝、紫、金的分层色彩，亮度逐级降低，顶部核心层重新提亮。
- 层盘只在第 4/6 层保留规律轻倾角 `0.035 / 0.055 rad`，其余层水平，避免圆盘被透视压成大量长椭圆。
- 核心轨道由 5 条随机倾斜环改为 1 条水平环加 2 组倾斜轨道，倾角固定为 `0.50 / 0.68 rad`，速度方向不同，作为顶部核心装饰。
- 原有 6 条穿过中心的长能量线改为 3 根外缘能量肋骨，只连接相邻层的外圈；粒子从每层外缘生成，不再占据符文中心。
- shader 降低内部扫描线、白色碎线和内圈弧的强度，外圈和主体线稿保持清晰；没有用整体低透明度掩盖重叠。

**验证**

| 探针 | 结果 |
|---|---|
| `_probe_sigil_layout.mjs` | 7 层同轴、尺寸/高度严格递减、最小层距 `6.0`、层倾角 2 个且最大 `0.055`、核心倾斜轨道 2 组且最大 `0.68`、七层转速不同、底层最亮；`errors=[]` |
| `_probe_sky_sigil.mjs` | 第一/第三人称完整释放、运行中切视角、提前取消、镜头单调回位、法印清理、解锁和页面错误为零 |
| `_probe_sigil_byd_audio.mjs` | `sigilSkyStart=1 / sigilLayer=7 / sigilExpand=1 / sigilCharge=45 / sigilPreRelease=1 / sigilBeamStart=1 / sigilImpact=1 / sigilAfter=1 / sigilEnd=1`；旧地面 cue 全缺席；音频运行、无 NaN |
| `_probe_sky_sigil_early_release.mjs` | 提前松手排队、蓄满开阵、冲击、完成、解锁和音频存活通过 |
| `_probe_sky_sigil_perf.mjs` | 约 `69.7 FPS`、`p95 18.3 ms`、结束后无锁定无残留、无页面错误 |
| `_probe_spell_regression.mjs` | 21 个法术入口可用；`finalErrors=[]`、`pageErrors=[]` |

验收截图：`_verify_sigil_layout_open.png`、`_verify_sky_sigil_first_*.png`、`_verify_sky_sigil_third_*.png`。

`http://127.0.0.1:5550/` 返回 HTTP 200，服务保持运行。自动探针只证明布局约束、流程和资源状态，最终观感仍需用户按 `[` 实机确认。

### 16.14 苍（Blue）重做为长按引力术式（2026-12-02）

当前构建：`UiF_3BlY`

旧苍只是把蓝色球体放到准星命中点并立即做一次 `jjkBlueBurst()`，没有掌心蓄力、飞行、命中吸附或可取消状态。本轮只重做苍及其必要依赖，赫、茈、符阵和其他法术保持原路径。

**状态与流程**

- 新模块 `src/blue.js` 使用 `idle → charge → flight → impact → end/cancel → idle`。
- 按住左键进入 `charge`；核心位于双掌之间，黑色空间凹陷、蓝白 rim、能量纹理、球壳、掌心丝和向心粒子随蓄力增强。
- 松开左键进入 `flight`，锁定松手瞬间的准星目标，以 `34 + 23 × charge` 为基准速度飞行；飞行期间继续向心吸入，并保持镜头凹透镜。
- 到达目标进入 `impact`，约 `1.32s` 内维持引力核心、粒子吸入、空间扭变、树木抖动和 `ruin.orbit()` 目标吸附；结束时用 `ruin.fling()` 收束。
- 切换法术、暂停、重置等路径进入 `cancel`；结束、取消和重置都会清空 `fx.attract`、镜头 lens、吸附所有权和诊断值。
- 冷却在真正释放时设为 `3.1s`，按住期间不会重复触发。

**第一/第三人称与视觉**

- `src/main.js` 增加真实掌心 `handAt()`：第一人称读取 `staff.hands.palm()` 并转换到世界坐标；第三人称读取 `me.handAnchor(side, 'palm')`。
- `src/avatar.js` 只调整苍专用双臂姿势：双臂抬高、左右张开、肘部前推，使第三人称核心从头顶轮廓上方露出。
- `src/main.js` 的镜头凹透镜优先级为苍 → Gather → Singularity；苍结束后恢复原有路径。
- 苍的吸入和命中流移除大型青色 bokeh，改为细小的 `kind 1/3/5` 定向粒子；命中全屏拉力相比第一版降低约一成。
- `src/spells.js` 保留 `C` 键入口、伤害/地形规模和旧冷却接口，但苍分支不再调用 `jjkBlueBurst()`。

**音效**

- `src/sound.js` 新增苍独立分阶段音轨：
  - `blueChargeStart`：低频空间启动、吸力锯齿、带通空气和细高频。
  - `blueCharge`：音高、滤频、增益和吸力噪声随 charge 平滑增长。
  - `blueRelease / blueFlight`：释放冲击、低频下压与飞行空气层。
  - `blueImpact / blueStartGrip`：空间压缩冲击、持续低频摩擦和压力音。
  - `blueEnd / blueCancel`：持续节点淡出；取消使用更短、更冷的收尾。
- 修复了 `blueChargeStart` 和 `blueImpact` 对 `noise()` 缓冲源重复调用 `start()` 的真实错误。现在只启动振荡器，噪声源仍保留在 `sources` 列表中用于统一 stop。
- Worklet、`watchdog`、受保护的 `send()` 防护未修改。

**验证**

| 探针 | 结果 |
|---|---|
| `_probe_blue_gravity.mjs` | 第一/第三人称蓄力、飞行、命中、结束、运行中切视角、切换法术取消、重置取消和轻点释放全部通过；cue 为 `6 × start / 4 × release / 4 × impact / 2 × cancel / 4 × end`；`pageErrors=[]` |
| `_probe_blue_audio.mjs` | 蓄力只启动一次；蓄力声音增长；释放、命中、结束、取消各一次；结束与取消后无残留；取消后再次施法有声；`nan=0`、`nanPre=0`、`guard=worklet`、`audit.badCount=0`、`pageErrors=[]` |
| `_probe_spell_regression.mjs` | 21 个法术全部可选中；`finalErrors=[]`、`pageErrors=[]`、`build UiF_3BlY` |

音频峰值：`chargePeak≈0.0939 / releasePeak≈0.1868 / impactPeak≈0.4777 / nextPeak≈0.0163`。

验收截图：`_verify_blue_first_charge.png`、`_verify_blue_first_flight.png`、`_verify_blue_first_impact.png`、`_verify_blue_first_end.png`、`_verify_blue_third_charge.png`、`_verify_blue_third_impact.png`。

`http://127.0.0.1:5550/?sandbox` 返回 HTTP 200，服务 PID `25612`。自动探针和截图只证明状态、资源、音频图与画面非空，最终观感仍需用户实机验收。

### 16.15 赫（Red）重做为长按排斥爆发（2026-12-02）

当前构建：`D7IhDCGL`

旧赫只把目标点交给一次性红球/爆发表现，没有竖指蓄力、释放方向锁定、飞行、命中排斥和自然收臂。本轮只重做赫及其必要依赖，苍、茈、符阵和其他法术保持既有流程。

**修改文件**

- `src/red.js`：新增赫的完整状态机、手部锚点采样、蓄力核心、飞行轨迹、命中冲击波、环境反馈和清理。
- `src/spells.js`：接入 `createRed()`，保留 `N` 键、伤害/目标处理与现有命中入口；赫分支不再走旧的即时红球路径。
- `src/main.js`：接入赫专属手部锚点 `handAt()`、镜头压力层和诊断状态。
- `src/hands.js`、`src/hand-rig.js`：新增 `red / redReturn / redIdle` 手型；第一人称赫用镜像右手食中双指姿势，第三人称使用完整施法臂。
- `src/staff.js`、`src/avatar.js`：接入第一/第三人称赫手势与收臂，不替换手部模型。
- `src/sound.js`：新增赫独立分阶段音轨与持续节点清理。
- `src/page.js`：新增只供赫使用的向外 `pressure()` 后处理；它和苍的 `hole()` 会互斥清理。
- `index.html`：`N` 提示改为“左键按住蓄力，松开发射”。

**状态与动作**

- 状态流为 `idle → charge → flight → impact → end/cancel → idle`。
- 选择 `N` 后按住左键蓄力；蓄满约 `1.32s`，松手立即沿准星发射；释放后冷却 `1.85s`。
- 第一人称从 `first-red-charge` 的 `RedChargeFirstAnchor` 采样，位于双指左侧、指尖同高；第三人称从 `third-red-charge` 的 `RedChargeThirdAnchor` 采样，位于手上方；运行中切视角会重新读取对应锚点。
- 施法手抬起，食、中双指竖直伸出并轻微张成 V 形，无名指和小指扣下，拇指内收；第一人称使用镜像右手并隐藏左掌，避免掌心和蓄力核心视觉冲突。
- 发射后先进入 `redReturn` 再回 `redIdle / idle`，手臂不会一直停在蓄力姿势。
- 切换法术、重置、暂停和失去有效施法输入会走 `cancel`；结束、取消、清理都会释放压力后处理、音频节点与特效所有权。

**视觉与命中**

- 指尖核心由暗红、红色和白色高亮交织，蓄力时持续压缩、增亮、旋转，并带压力环、向外脉冲、空间折射、空气震荡和少量碎片。
- 释放有临界压缩、红白爆发锥、枪焰式核心和高速尾迹；不再表现为苍的黑色空间凹陷或普通红色光球。
- 命中产生向外扩张的红白冲击波、第二层压力环、地表焦痕、尘土、碎石、树木抖动和镜头压力，明确和苍的向心吸附相反。
- 命中调用现有 `world.dig`、`ruin.blast`、`ruin.heave`；死亡、消失、越界、空目标和 `ruin` 不可用均有保护。
- 敌人推离使用现有 `ruin`/目标冲击接口，伤害与状态继续由 `src/spells.js` 的原有入口处理。

**音效**

- `redChargeStart`：低频启动和空气压缩。
- `redCharge`：随 charge 增长的持续蓄力层；只启动一次。
- `redCharged`：满蓄提示。
- `redRelease / redFlight`：释放冲击、下压和飞行破空。
- `redImpact`：厚冲击、排斥爆裂和余波。
- `redEnd / redCancel`：自然消散与短促取消；持续节点淡出，不残留循环。
- Worklet、`watchdog` 和受保护的 `send()` 防护未修改。

**验证**

| 探针 | 结果 |
|---|---|
| `_probe_red_reversal.mjs` | `D7IhDCGL` 第一/第三人称蓄力、飞行、命中、结束、运行中切视角、切换法术取消、重置取消、冷却和清理全部通过；`direction-dot=0.9996`、`pageErrors=[]` |
| `_probe_red_hand_pose.mjs` | `D7IhDCGL` 第一/第三人称右手镜像、`Wrist.y=0.72`、食中双指张开、其余双指内扣均通过；第一人称锚点在指尖侧方，第三人称锚点在手上方；`pageErrors=[]` |
| 赫流程 cue | `redChargeStart=6 / redCharged=2 / redRelease=4 / redImpact=4 / redCancel=1 / redEnd=4` |
| `_probe_red_audio.mjs` | 启动、满蓄、释放、飞行、命中、结束、取消各一次；蓄力递增；结束后无残留；`audit.badCount=0`、`nan=0`、`guard=worklet`、`pageErrors=[]` |
| `_probe_blue_gravity.mjs` | 共享后处理改动后苍的引力流程仍通过 |
| `_probe_spell_regression.mjs` | 21 个法术全部可选中；`finalErrors=[]`、`pageErrors=[]`、`build BkL822m6` |

赫音频实测峰值：`chargePeak=0.1375 / releasePeak=0.317 / impactPeak=0.2754 / nextPeak=0.0791`。

验收截图：`_verify_red_twofinger_first.png`、`_verify_red_twofinger_third.png`，以及原有 `_verify_red_first_charge.png`、`_verify_red_first_flight.png`、`_verify_red_first_impact.png`、`_verify_red_first_end.png`、`_verify_red_third_charge.png`、`_verify_red_third_impact.png`。

`http://127.0.0.1:5550/?sandbox` 返回 HTTP 200，服务 PID `2816`。

**剩余限制**

- 当前是程序化手部骨骼，没有手部 IK；双指 V 形、镜像右手与收臂可读，但不是动作捕捉级表演。
- 飞行是锁定准星目标的插值轨迹，没有碰撞体反弹、穿透多目标或真实粒子物理。
- 项目没有通用刚体敌人系统；击退依赖现有目标和 `ruin/world` 接口，未来新增目标需要继续复用同一冲击入口。
- 自动探针和截图证明状态、资源、音频图、方向与画面非空，不能替代用户按 `N` 实机验收最终手感。

### 16.16 网页端分享与公网临时链接（2026-12-02）

当前构建：`D7IhDCGL`（游戏源码未改）

用户确认目标是“网页端”，用于分享给别人试玩。本轮只补部署和分享能力，不改赫、苍、茈、符阵或其他游戏逻辑。

**改动**

- `tools/serve.mjs` 增加监听地址参数：`node tools/serve.mjs dist <port> <host>`，也支持 `HOST` 环境变量。
- 当监听 `0.0.0.0` 时，服务会打印当前机器的所有 IPv4 局域网地址。
- `package.json` 新增 `npm run share`，固定运行在 `0.0.0.0:5560`，避免占用用户的本地预览 `5550`。
- 构建产物仍是 Vite 的 `base: './'`，可直接部署到任意静态站点根目录。
- 生成静态网页包 `small-magic-web-D7IhDCGL.zip`，包含 `index.html`、`assets/`、`ui/`、`music/`、`sfx/` 和许可证文件。

**当前地址**

| 用途 | 地址 |
|---|---|
| 本机 | `http://127.0.0.1:5550/?sandbox` |
| 局域网 | `http://192.168.2.53:5560/?sandbox` |
| 临时公网 | `https://sim-experienced-greensboro-wish.trycloudflare.com/?sandbox` |
| 静态网页包 | `small-magic-web-D7IhDCGL.zip` |

**验证**

| 项目 | 结果 |
|---|---|
| 本地服务 | `127.0.0.1:5550` HTTP 200，PID `30760` |
| 局域网监听 | `0.0.0.0:5560`，PID `5504` |
| 局域网请求 | `http://192.168.2.53:5560/?sandbox` HTTP 200 |
| 公网主页 | 浏览器 User-Agent 请求 HTTP 200，19,156 字节 |
| 公网主脚本 | `assets/index-D7IhDCGL.js` HTTP 200，1,853,240 字节 |
| 无头 Edge | `ready=true`、`spells=21`、`build D7IhDCGL`、`canvas=true`、`errors=[]`、`pageErrors=[]` |
| 截图 | `_verify_web_share.png` |
| 压缩包 | 12,114,189 字节，SHA-256 `0C8E52B05950282B04B12BF3E8A9E57F41C0C10A0E11C4943E92CAD450B6DF13` |

**运行事实**

- Cloudflare Tunnel PID `35056`，服务端口指向 `http://127.0.0.1:5550`。
- `trycloudflare.com` 域名在创建后曾短暂 DNS 不存在，约数分钟后生效；以后重建隧道需要先等公共 DNS 生效再发送。
- `localtunnel` 会拦截正常浏览器 User-Agent，已停止试用，不作为交付链接。
- 临时公网链接依赖本机不休眠且 `5550` 与隧道进程持续运行。
- 游戏主要使用键盘、鼠标和指针锁，本轮只保证桌面 Chrome/Edge 网页表现，不含手机触控适配。

### 16.17 使用 `jasperbo.top` 发布永久网页版（2026-12-02）

当前构建：`D7IhDCGL`（游戏源码未改）

用户确认 `D:\dsh\音乐播放器` 对应的是 Cloudflare 上已有站点，并要求使用自己的域名 `jasperbo.top`。实际检查发现：

- `jasperbo.top` 原本绑定在现有 Worker `music-player-download` 上，返回旧“音乐播放器 · 下载”页面。
- 同一 Cloudflare 账号下原先没有 Pages 项目；播放器仓库中的 Pages 部署文档只是预留方案。
- 旧 Worker 从 2026-09-14 起有 10 个可回滚版本，最后旧版本为 `7cf1d835-59d3-4ce5-a113-0e4cc17888a7`。

**发布方式**

没有改 `jasperbo.top` 的 DNS 或自定义域名绑定，而是把游戏 `dist` 作为静态资源直接发布到现有 Worker：

```powershell
npx --yes wrangler@latest deploy "D:\Codex++\游戏开发\dist" `
  --name music-player-download `
  --assets "D:\Codex++\游戏开发\dist" `
  --compatibility-date 2026-11-29 `
  --message "Small Magic web D7IhDCGL" `
  --keep-vars
```

部署上传了 46 个静态资源，当前 Worker 版本为 `5f311793-27ff-48b9-82d2-8b9c703eeecb`。Cloudflare OAuth 凭据存储在 `C:\Users\JasperBo\AppData\Roaming\xdg.config\.wrangler\config\default.toml`，不要把该文件内容贴到聊天或提交仓库。

Wrangler 4.170.0 首次创建 Pages 项目时会错误委托到 Worker 创建流程；若未来确实需要重建 Pages 项目，项目创建命令需要 `--force` 走原始 Pages 流程。本次页面实际使用现有 Worker 发布，不需要 `--force`。

**线上验证**

| 项目 | 结果 |
|---|---|
| 永久首页 | `https://jasperbo.top/` HTTP 200 |
| 页面标题 | `Small Magic` |
| 构建入口 | `assets/index-D7IhDCGL.js`，HTTP 200，1,853,240 字节 |
| 无头 Edge | `ready=true`、`spells=21`、`build D7IhDCGL`、Canvas `1440×900` |
| 运行错误 | `pageErrors=[]`、`labErrors=[]`、意外 404 为空 |
| 部署版本 | `5f311793-27ff-48b9-82d2-8b9c703eeecb` |
| 截图 | `_verify_permanent_share.png` |

验证脚本为 `_probe_permanent_share.mjs`。它只允许两组已知可选素材缺省：

- `/people/wizard.glb`：缺失时使用现有程序化角色。
- `/ui/12.webp` 至 `/ui/21.webp`：缺失时使用已有的 SVG 法术徽章回退。

除这些路径外，任何资源 404、页面异常或构建号不符都会让探针失败。

**运行状态**

- `https://jasperbo.top/?sandbox` 现在不依赖本机、隧道或 Node 服务，电脑关机后仍可访问。
- 本地预览 `http://127.0.0.1:5550/?sandbox` 继续运行，PID `30760`。
- 临时 Quick Tunnel PID `35056` 和局域网分享 PID `5504` 已停止，`5560` 不再监听。
- 旧播放器站点保留在 Worker 部署历史中，需要恢复时在 Cloudflare 面板选择 `7cf1d835-59d3-4ce5-a113-0e4cc17888a7` 回滚。

### 16.18 网页端默认流畅画质与自适应降档（2026-12-02）

当前构建：`CsmtzCbF`

用户反馈 `https://jasperbo.top/` 在浏览器中转动视角和移动都卡，虽然浏览器硬件加速已经开启。排查结果不是 Cloudflare、带宽或本机服务的问题：相同场景在本地和公网都运行在 NVIDIA RTX 5060 Laptop 上，网络加载完成后帧率几乎一致。

**根因**

- 场景有 650 个 Mesh，其中 191 个阴影投射物。
- 旧配置每帧执行阴影通道，并使用 `4096 × 4096` DirectionalLight 阴影贴图。
- 旧构建 `D7IhDCGL` 在 `1440 × 900`、设备像素比 1.5 下，线上移动采样约 `95.4 FPS`、`p95 12.3 ms`。
- 同一镜头关闭阴影后约 `165 FPS`，说明主要瓶颈是阴影和全屏后处理的 GPU 工作量，不是网络。
- 单纯降低像素比收益很小；必须优先移除每帧阴影通道，再用分辨率降档处理更低配置的设备。

**实现**

- `src/main.js` 新增 `?quality=auto|high|balanced|low`。
- 默认 `auto` 第一档为 `smooth`：渲染比例 `1`，关闭阴影。
- `auto` 在平均帧耗时持续超过 `20 ms` 时依次降到 `fast`（比例 `0.8`）和 `minimum`（比例 `0.65`），两者都关闭阴影。
- `?quality=high`：比例 `1.5`，保留阴影。
- `?quality=balanced`：比例 `1`，保留阴影。
- `?quality=low`：比例 `0.8`，关闭阴影。
- `window.lab.quality` 暴露当前模式、档位、比例、帧耗时和最近 8 次转换；`window.lab.setQualityLevel()` 可供探针切换。
- `document.body.dataset.quality` 记录当前档位。
- Patch 的 `qualitychange` 事件改为在当前 auto 档位内切换，不再把玩家重置到 DPR 1.5 阴影配置。
- `src/meadow/world.js` 的灯影贴图从 `4096²` 降到 `2048²`；主动高画质仍保留阴影。
- 修复 `armBackGuard` 的块级作用域，`window.lab.begin()` 恢复可用。

**本地验证**

| 项目 | 结果 |
|---|---|
| 默认 auto | `smooth`、比例 `1`、阴影关闭 |
| high | 比例 `1.5`、阴影开启 |
| low | 比例 `0.8`、阴影关闭 |
| 人工持续卡顿 | `smooth → fast → minimum`，均关闭阴影 |
| 默认移动 | 约 `165 FPS`、`p95 6.2 ms` |
| fast | 约 `165 FPS`、`p95 6.2 ms` |
| minimum | 约 `165 FPS`、`p95 6.2 ms` |
| 阴影贴图 | `2048²` |
| 法术与错误 | 21 个法术、`pageErrors=[]`、`labErrors=[]` |

**线上发布**

```powershell
npx --yes wrangler@latest deploy "D:\Codex++\游戏开发\dist" `
  --name music-player-download `
  --assets "D:\Codex++\游戏开发\dist" `
  --compatibility-date 2026-11-29 `
  --message "Small Magic CsmtzCbF smooth-by-default performance" `
  --keep-vars
```

- 当前 Worker 版本：`72494cf6-3e65-4992-8285-86e7eb3550b8`。
- 本次上传 2 个新静态资源，`dist` 共 52 个文件。
- 域名和 DNS 未改。

**线上验收**

| 项目 | 结果 |
|---|---|
| 首页 | HTTP 200 |
| 构建 | `CsmtzCbF` |
| 主脚本 | `assets/index-CsmtzCbF.js`，HTTP 200，1,854,407 字节 |
| 运行时 | `ready=true`、21 个法术、Canvas `1440×900` |
| 默认画质 | `auto / smooth`、比例 `1`、阴影关闭 |
| 线上移动 | 约 `165 FPS`、`p95 6.2 ms` |
| 线上空闲 | 约 `165 FPS`、`p95 6.2 ms` |
| 错误 | `pageErrors=[]`、`labErrors=[]`、意外 404 为空 |

线上和本地帧率一致，进一步证明卡顿来自 GPU 渲染负载，而不是 `jasperbo.top` 的 Cloudflare 网络路径。

验收脚本：

- `_probe_adaptive_quality.mjs`：验证默认档、高画质、低画质和人工卡顿降档。
- `_probe_browser_performance.mjs`：读取 GPU、阴影数量、阴影贴图、画质状态、空闲/移动帧率和各档位性能。
- `_probe_permanent_share.mjs`：从本地 `dist/index.html` 读取构建号，验证线上同构建、默认 `smooth`、21 个法术、Canvas 和资源状态。

**运行状态**

- 本地预览：`http://127.0.0.1:5550/?sandbox`，PID `25936`。
- 默认分享：`https://jasperbo.top/?sandbox`。
- 高画质阴影对比：`https://jasperbo.top/?quality=high`。
- 高画质使用 `2048²` 阴影，仍可能让低配设备出现较低帧率，不作为默认链接。

### 16.19 彻底删除卓特拉客与守护结界（2026-12-04）

当前构建：`DYO57gqa`

用户要求只删除卓特拉客和守护结界，保留苍、赫、茈、符阵、I AM ATOMIC、领域展开及其他技能。本阶段没有部署 `jasperbo.top`，本地改动只存在于当前 `dist` 和预览。

**删除范围**

- 删除实现模块 `src/barrier.js`、`src/zoltraak.js`。
- 删除专属探针 `_probe_bar.mjs`、`_probe_barrier_fix.mjs`、`_probe_barrier_top.mjs`、`_probe_zol.mjs`。
- 删除 15 张两个技能的取证截图；连同代码与探针共删除 21 个文件。
- `src/spells.js` 删除两个技能的注册、法术表条目、按键、蓄力/释放状态、右键分支、取消、重置和诊断引用。
- `src/main.js` 删除两个模块的导入、实例创建和 `createSpells` 注入。
- `src/hud.js` 删除两个 SVG 徽章和对应键帽；当前键帽为 `1-0, -, =, [, ], B, C, N, G, T`。
- `src/sound.js` 删除 `barrier`、`zoltraak` 专属 cue 分支，保留共享音效、资源、Worklet、`watchdog` 和 `send()` 防护。
- `index.html` 删除两个技能的名称、描述和提示；当前只保留 19 个法术。
- `src/ruin.js`、`src/colossus.js` 中沿用的旧技能命名已清理；未引用的旧实验模块不再包含 `zoltraak` 回调标签。
- 领域展开仍由 `src/domain.js` 提供；内部形态键由 `barrier` 改名为 `shrine`，蓄力中按 `'` 仍可切换神社形态。
- `_probe_spell_regression.mjs`、`_probe_permanent_share.mjs` 等混合探针已改为 19 个法术断言。

**共享资源**

- 保留 `glint`、`rockhit`、`wardzap` 等共享音效函数与音频资源。
- 保留共享粒子系统、地形/破坏接口、镜头反馈、手部/法杖和其他技能复用的资源。
- 保留 `src/gojo.js`、`src/purple.js`、`src/domain.js`、`src/earth.js`、`src/lattice.js`、`src/colossus.js` 和巨人功能的现有文件；没有删除其他技能。

**回归验证**

| 探针 | 结果 |
|---|---|
| `npm run build` | 通过，构建 `DYO57gqa` |
| `_probe_spell_regression.mjs` | `count=19`，全部法术可选中，`finalErrors=[]`、`pageErrors=[]` |
| `_probe_blue_gravity.mjs` | 苍的引力流程全部通过，双视角切换正常 |
| `_probe_red_reversal.mjs` | 赫流程全部通过，`direction-dot=0.9996` |
| `_probe_sky_sigil.mjs` | 符阵双视角、镜头回位、自动释放和清理全部通过 |
| `_probe_iamatomic.mjs` | `active=false / completed=true`，随后仍可施放苍 |
| `_probe_domain_hold.mjs` | `classic` 自动展开与 `shrine` 形态均通过 |
| `_probe_spells_audio.mjs` | 五个重点法术无 NaN、无音频重建、无静音 |
| 本地预览 | `http://127.0.0.1:5550/?sandbox` HTTP 200，PID `15012` |

I AM ATOMIC 探针捕获的页面错误仍是项目已知的可选素材 404：`people/wizard.glb` 和部分 `ui/*.webp`，页面会回退到程序化角色和 SVG 徽章，不是本次删除造成的运行异常。

### 16.20 全面强化苍/赫与圆球物理联动（2026-12-04）

当前构建：`Cj5jlwHb`

用户要求保留赫的现有触发方式、状态机和手部动作，在现有实现上增强实际伤害、冲击、物理交互、建筑破坏与技能联动。本阶段没有重做赫，没有恢复已删技能，也没有部署 `jasperbo.top`。

**苍的吸收与释放**

- `src/ruin.js` 新增 `releasing[]` 释放队列。物体出球时先从轨道质量结算容量，不再等完全落地后才释放名额。
- 新增 `queueOut()` 和 `releaseOrbit()`。支持按数量部分释放、完整释放，并把剩余质量、树木数量和释放结果返回给苍。
- 释放时恢复真实物理状态、终止轨道插值并设置离球保护，避免刚飞出的物体立刻被吸回形成重复引用。
- 轨道为空时清空 tree-hole 占位；已释放、销毁或失效的物体不再占容量。
- 性能边界没有简单取消：整体仍受 1,000 件质量上限约束，吸收/释放继续分批处理。

**苍的圆球碰撞与物理反馈**

- `src/blue.js` 给悬浮球体增加 9.2 秒暴露受击窗口、球体射线检测 `ray()` 和实际命中入口 `strike()`。
- 修复射线方向错误：改用 `impactAt - origin` 计算检测射线；此前准星会打不中裸露圆球。
- 圆球现在具有稳定性、累计命中数、位移、形变和碎片剥离状态；攻击越强，剥离质量、位移、震动和飞散越明显。
- 原子级命中可释放全部吸收质量并结束暴露；部分攻击按强度剥离有上限的物理碎块，避免单次攻击无界生成。
- 球体被击飞/打散时接入 `world.dig`、物理爆炸、掀飞和 debris，视觉尺寸与实际剩余质量同步变化。
- 苍的吸附范围和吸力提高，大型物体、建筑碎块与树木更容易进入质量结算和轨道运动。

**赫的现有技能升级**

- 保留 `red` 蓄力/飞行/返回状态和既有手部姿势；专项回归中 `direction-dot=0.9996`。
- 满蓄力实际伤害提升到 `200`，实际冲击半径提升到 `30m`。
- 命中后执行 `world.dig`、`ruin.blast`、`ruin.heave`、树木破坏、碎片和尘浪；伤害、冲击和视觉爆炸使用同一命中位置。
- 增加两次延迟物理余震，建筑、碎块和树木会继续被推移或破坏；`lastImpact.chain` 随余震更新。
- 赫的爆炸回调可直接对苍圆球造成区域命中，也可对沙盒 NPC 结算范围伤害。

**NPC 与其他攻击接线**

- `src/wizard.js` 增加沙盒 NPC HP、受击反应、击退、死亡和 4.5 秒重生。
- `src/main.js` 把 NPC 实例传入技能系统；`src/spells.js` 增加 NPC 区域伤害接口。
- 火焰、陨石、茈、爆炸、I AM ATOMIC、符阵和赫均接入圆球命中；准星优先选择暴露中的圆球。
- 苍进入圆球受击窗口后切换到其他技能，不会取消圆球后续的破坏和飞散。
- 调试/探针接口：`window.lab.__orb`、`window.lab.__combat`、`orbRay()`、`orbStrike()`。

**文件**

- `src/ruin.js`
- `src/blue.js`
- `src/red.js`
- `src/wizard.js`
- `src/spells.js`
- `src/main.js`
- `_probe_blue_red_combo.mjs`（新增）
- `_probe_blue_gravity.mjs`（延长受击窗口后的等待时间）

**组合验证**

`_probe_blue_red_combo.mjs` 全部检查为真，无页面或帧错误：

| 项目 | 结果 |
|---|---|
| 第一轮苍吸收 | 1,000 个物理碎块 |
| 释放后第二轮独立吸收 | 276 个新碎块 |
| 火焰真实命中 | 稳定性 `225 → 222.648`，剥离 40 个碎块 |
| 陨石/茈/符阵/爆炸 | 均按命中强度剥离有上限的部分质量 |
| I AM ATOMIC | 释放全部 1,000 个碎块并结束暴露 |
| 满蓄力赫命中圆球 | 冲击强度约 `495`，打散剩余 271 个碎块 |
| 赫普通建筑命中 | `ruin.broken 4429 → 4606`，`ruin.fallen 2107 → 2112` |
| 赫余震 | 物理对象继续位移/破坏，`lastImpact.chain` 更新 |

**回归与性能**

| 探针 | 结果 |
|---|---|
| `npm run build` | 通过，构建 `Cj5jlwHb` |
| `_probe_spell_regression.mjs` | 19 个法术全部加载/选中，`finalErrors=[]`、`pageErrors=[]` |
| `_probe_red_reversal.mjs` | 原有赫手势和状态保留，全部通过，`direction-dot=0.9996` |
| `_probe_blue_gravity.mjs` | 引力、双视角、吸收/清理全部通过；待机约在 580–583 帧 |
| `_probe_spells_audio.mjs` | 茈/苍/赫/领域/原子均无 NaN、无音频重建、无静音 |
| `_probe_browser_performance.mjs` | 1440×900 默认 `smooth`，空闲/移动约 165 FPS，`p95 6.2 ms` |
| 性能场景 | 642 个 Mesh、772 个物理碎块，页面错误为空 |
| 本地预览 | `http://127.0.0.1:5550/?sandbox` HTTP 200 |

取证截图：

- `_verify_combo_blue_charge.png`
- `_verify_combo_orb.png`
- `_verify_combo_red_impact.png`
- `_verify_combo_aftermath.png`
- `_verify_combo_red_building.png`

**限制**

- 自动化探针不等于用户实机验收；手感、镜头、音量、实际可读性和长时间游玩仍需用户检查。
- `public/people/wizard.glb` 在当前沙盒缺失，NPC 伤害/击退/死亡代码已编译和接线，但无法在此环境完成真实模型命中验证。
- 当前沙盒没有独立车辆系统，破坏测试覆盖建筑、场景碎块和树木。
- 地形破坏复用现有 `world.dig`，不是任意网格地形变形；建筑使用现有 ruin 碎块和倒塌系统，不包含逐顶点建筑崩塌。
- 构建仍会出现项目已知的可选素材/UI 资源 404；页面已有程序化角色和 SVG 徽章回退。
- `jasperbo.top` 尚未发布 `Cj5jlwHb`。

### 16.21 修复苍结束后的物体状态恢复与赫二次破坏（2026-12-04）

当前构建：`ut4xXCXI`

本阶段只修复“苍自然结束后，原被吸物体能否恢复到可再次参与物理交互、并继续被赫破坏”的链路，没有重做苍或赫，没有修改赫原有触发方式、状态机或手部动作，也没有恢复已删除技能。`jasperbo.top` 尚未发布本构建。

**根因与修复**

- `src/blue.js` 的 `beginEnd()` 原先先调用 `clearAttract()`，而 `clearAttract()` 会把 `impactOrbiting` 置为 `false`。后面的 `if (impactOrbiting && ruin?.fling)` 因此永远不成立，自然结束不会走完整释放路径，物体可能继续占用圆球容量或停在隐藏物理停车区。
- `beginEnd()` 现在先保存 `const hadOrbit = impactOrbiting`，再清理吸附和镜头状态，并用保存值调用 `ruin.releaseOrbit()`、`ruin.fling()`。自然结束会释放剩余物体、清空容量并产生离球冲击。
- `src/ruin.js` 中，释放后的物体落地后仍可能主动进入 `fixed + resting` 休眠状态以节省 GPU 物理开销。赫爆炸原来主要调用 `applyImpulse()`；对刚解除固定的休眠体，解除固定会清零速度，造成“有命中记录但物体不动”的假修复。
- `ruin.blast()` 现在在爆炸范围内先识别 `body.fixed`、`abed[k]` 或低速休眠体，解除休眠/固定后直接写入爆炸线速度和角速度；普通活动物体仍走冲量路径。这样不会取消休眠机制，只保证攻击能真实唤醒并推动它们。

**专项探针**

- 新增 `_probe_blue_release_red.mjs`：苍吸收 1,000 个建筑碎块，等待自然结束，抽样 120 个原被吸物体，定位其落地中心，再用满蓄力赫攻击。
- 探针在同步 `lab.step()` 提交 GPU 步进后，等待读回并调用 `ruin.world.read()`，验证真实 GPU 位置，而不是只读取尚未落地的 CPU 状态。
- 结果：苍结束时 `held: 1000 → 0`、`parked: 0`、抽样物体 `welded: 0`；赫命中 `reached: 1174`、`seeded: 1148`；120 个抽样物体全部产生实际位移，`moved: 120`、`movedOne: 120`，最大位移约 `85.5m`，最大速度约 `156.0`。

**回归**

| 探针 | 结果 |
|---|---|
| `npm run build` | 通过，构建 `ut4xXCXI` |
| `_probe_blue_release_red.mjs` | 全部检查通过，苍结束释放和赫唤醒/击飞均通过 |
| `_probe_blue_red_combo.mjs` | 圆球碰撞、火焰/陨石/茈/符阵/爆炸/原子命中、赫打散和建筑破坏全部通过 |
| `_probe_blue_gravity.mjs` | 苍蓄力、飞行、引力、双视角、受击窗口、自然结束和清理全部通过 |
| `_probe_red_reversal.mjs` | 赫原有手势、触发、飞行、命中、冷却和清理全部通过，`direction-dot=0.9996` |
| `_probe_spell_regression.mjs` | 19 个法术全部加载和选中，`finalErrors=[]`、`pageErrors=[]` |
| 本地预览 | `http://127.0.0.1:5550/?sandbox` HTTP 200，PID `16452` |

**限制**

- 自动化探针已确认物理位置、速度和破坏状态，但仍不能代替用户实机手感、镜头、音量和长时间性能验收。
- 苍结束后物体进入休眠是性能设计，不是状态损坏；赫及其他物理攻击必须通过 `blast()`/`rouse()` 唤醒。后续新增攻击入口如果直接改视觉而不调用物理命中接口，仍可能表现为“打不动”。
- 当前地图仍没有独立车辆系统；NPC 真实模型受缺失 `people/wizard.glb` 限制；地形使用现有 `world.dig` 和 ruin 碎块系统，不包含任意网格变形或逐顶点建筑崩塌。

### 16.22 虚式茈完整技能与沿路径破坏链（2026-12-04）

当前构建：`BcyewCpH`

用户要求继续截图线程「实现虚式茈技能与破坏链」，把原有普通紫色光球升级为双掌蓝红蓄力、压缩融合、沿准星飞行、路径真实擦除和终点爆发的完整技能。本阶段没有重做苍/赫，没有恢复卓特拉客或守护结界，也没有部署 `jasperbo.top`。

**茈状态机**

- `src/purple.js` 由旧的简化特效重写为 `idle → charge → flight → impact → idle`。
- 蓄力时分别读取左右手掌锚点；第一人称使用 `first-palm-pair`，第三人称使用 `third-palm-pair`，手部姿势沿用现有 `purple` 手势。
- 蓝红两种能量先分离蓄力，约 `charge=0.343` 时仍保持两个独立球体且不启用黑洞后处理；约 53% 后开始融合，满蓄力为 1.65 秒。
- 融合后有独立紫色核心、内外壳、旋转环、收束粒子、光照和 `purpleLens` 后处理。第三人称核心额外抬高到角色头顶上方，避免黑球遮住头部。
- 松开后按相机准星方向飞行，目标来自实际瞄准命中点；最远 82 米，贴地目标在真实命中位置爆发，修复了从角色脚边误爆的问题。

**路径破坏与命中**

- 飞行按固定步长执行真实作业，不绘制假轨迹：`ruin.erase(point, radius)` 擦除沿途物体并记录建筑命中，`world.dig()` 开启连续地槽，路径事件同步到音频。
- 终点调用 `ruin.erase()`、`ruin.blast()`、`ruin.heave()`、树木破坏、地形挖掘、碎片、尘浪、冲击波和镜头震动。
- 满蓄力终点爆发半径为 13.6 米；路径和终点都接入 `areaHit()`、`strikeOrb()`，可以结算苍的暴露圆球、NPC 和现有物理对象。
- `src/spells.js` 接入蓄力、释放、持续伤害、镜头回弹、后处理、2.5 秒冷却、切换取消、重置和 `window.lab.spells.__purple` 诊断。
- `src/main.js` 传入相机、双手锚点和第三人称状态，并接入茈专用后处理镜头。
- `src/sound.js` 新增蓄力开始、蓄力进度、融合、释放、飞行、路径、爆发、自然结束和取消 cue；守门人 Worklet、`watchdog`、`send()` 防护保持不变。

**兼容层修复**

- `src/gojo.js` 旧移植逻辑曾把 `createPurple()` 当作局部 bloom/flash 辅助实例。茈重写后该实例需要完整相机接口，旧代码传入数字相机会触发 `.quaternion` 异常。
- 现在 `gojo.js` 使用局部兼容 helper 维持原来的 `bloom()`、`white`、`shake`、`fov`、`update()` 和 `clear()` 契约，不再创建第二个可玩的茈实例。
- 这项修复只隔离旧特效依赖，没有降低可玩茈的视觉、飞行或物理破坏效果。

**专项验证**

`_probe_purple.mjs` 全部通过，`page-errors=[]`：

| 项目 | 结果 |
|---|---|
| 满蓄力 | `charge=1`、`merge=1`，双视角手部 `purple` |
| 蓝红分离 | 约 `charge=0.343` 时 `merge=0`，黑洞后处理关闭 |
| 准星方向 | 飞行方向与相机方向点积 `1` |
| 第一人称飞行 | 33.377 米，擦除 489 件、建筑命中 23、地面切槽 8 |
| 第三人称飞行 | 28.28 米，擦除 917 件、建筑命中 14、地面切槽 7 |
| 终点爆发 | 半径 13.6 米，第一/第三人称均在 82 帧内清理完成 |
| 取消/冷却/重置 | 全部通过 |
| 音频 cue | 蓄力 6、融合 3、释放 4、飞行 4、路径 50、爆发 4、结束 4、取消 1 |

**回归**

| 探针 | 结果 |
|---|---|
| `npm run build` | 通过，构建 `BcyewCpH` |
| `_probe_purple.mjs` | 16 项全部通过，无页面错误 |
| `_probe_blue_red_combo.mjs` | 全部通过，圆球碰撞、茈命中、赫打散和建筑破坏正常 |
| `_probe_spells_audio.mjs` | 茈/苍/赫/领域/原子无 NaN、无音频重建、无静音 |
| `_probe_blue_gravity.mjs` | 苍双视角、吸收、受击窗口和清理全部通过 |
| `_probe_red_reversal.mjs` | 赫原有手势和状态全部保留，`direction-dot=0.9996` |
| `_probe_spell_regression.mjs` | 19 个法术全部加载和选中，`finalErrors=[]`、`pageErrors=[]` |

最新取证截图：

- `_verify_purple_first_split.png`
- `_verify_purple_first_charge.png`
- `_verify_purple_first_flight.png`
- `_verify_purple_first_impact.png`
- `_verify_purple_first_end.png`
- `_verify_purple_third_split.png`
- `_verify_purple_third_charge.png`
- `_verify_purple_third_impact.png`

**限制**

- 自动探针和截图不等于用户实机验收；蓄力节奏、镜头可读性、音量、连续施放手感和长时间性能仍需实际检查。
- 建筑破坏继续使用现有 `ruin` 碎块和倒塌系统，地形破坏继续使用 `world.dig`，不包含逐顶点建筑崩塌或任意地形网格变形。
- 当前地图没有独立车辆系统；NPC 真实模型受缺失 `people/wizard.glb` 限制。
- `jasperbo.top` 尚未发布 `BcyewCpH`。

### 16.23 虚式茈第二阶段精修与持续穿透（2026-12-04）

当前构建：`BENX7MuO`

依据 `提示词.txt` 完成第二阶段精修。本阶段保留苍、赫和现有圆球/物理系统，没有恢复卓特拉客或守护结界，没有改动 `src/sound.js` 的守门人 Worklet、`watchdog` 和 `send()` 防护，也没有部署 `jasperbo.top`。

**根因**

- `src/spells.js` 原先把准星最先命中的建筑点直接提交为茈的飞行终点。即使 `purple.js` 的路径本身支持持续处理，法术层也会在第一栋建筑处把攻击切换为终点爆发。
- 现在茈始终向准星方向提交 82 米占位目标，由 `purple.js` 自行计算真正的地形交点。普通建筑、车辆占位目标和其他可破坏物体不会成为提前结束条件；只有实际射程结束或真正钻入地形才进入 `impact`。

**融合与核心**

- `src/purple.js` 增加蓝红螺旋流束、接触环、交织盘、融合爆发和 6 层旋转能量环。蓝红持续向掌间汇聚，按时间自然交织，不再突然删除双色后生成紫球。
- 紫色核心增加内外层、不规则壳、流动纹路、能量拖尾、路径光粒子和动态光照，同时压低掌间黑洞、镜头透镜、核心过曝和近距粒子强度，保留体积感但不把画面糊成一团紫色。
- 飞行增加 `launch → formed` 成形过程。前约 5 米关闭后处理透镜，拖尾在成形超过约 62% 后才显示，长轴椭圆靠近相机时按距离收束，修复第一人称发射初期的硬边楔形。

**持续推进与路径湮灭**

- 飞行按固定步长执行真实破坏：`ruin.touches()` 检测建筑、间隔调用 `ruin.blast()` 制造分层碎块、核心半径调用 `ruin.erase()` 湮灭物体、树木命中触发焦黑/摇晃/`world.treeChanged()`、`world.gash()` 开启地面沟槽。
- 空间分区命中记录按 7 米网格去重，避免同一物体每帧重复伤害；路径和终点继续调用 `strikeOrb()` 与 `areaHit()`，保留苍的暴露圆球和现有 NPC 伤害链路。
- 终点爆发继续调用 `ruin.erase()`、`ruin.blast()`、`ruin.heave()`、树木破坏、地形挖掘、碎片、尘浪、冲击波和镜头震动。

**专项验证**

`_probe_purple.mjs` 的 17 项检查全部通过，`page-errors=[]`：

| 项目 | 结果 |
|---|---|
| 第一人称发射成形 | 约 `4.448m` 时 `formation=0.582`、`trailVisible=false`、`lens=false` |
| 第一人称穿透链 | 首栋命中后仍为 `flight`，约 `5.96m` 到 `55.96m` 连续命中多段建筑，最终达到 `82m` |
| 第一人称路径破坏 | 擦除 462 件、建筑命中 50、地面切槽 22 |
| 第三人称穿透链 | 约 `5.96m` 到 `77.56m` 连续命中多段建筑，最终达到 `82m` |
| 第三人称路径破坏 | 擦除 725 件、建筑命中 62、地面切槽 21 |
| 终点爆发 | 半径 13.6 米，第一/第三人称均在 82 帧内清理完成 |
| 取消/冷却/重置 | 切换取消、冷却阻止重复施放、`lab.spells.reset()` 全部通过 |
| cue 统计 | 蓄力开始 6、蓄力 56、融合 3、释放 4、飞行 4、路径 146、爆发 4、结束 4、取消 1 |

**回归**

| 探针 | 结果 |
|---|---|
| `npm run build` | 通过，构建 `BENX7MuO` |
| `_probe_purple.mjs` | 17 项全部通过，无页面错误 |
| `_probe_blue_red_combo.mjs` | 圆球碰撞、苍吸收/释放、赫打散和建筑破坏全部通过 |
| `_probe_spells_audio.mjs` | 茈/苍/赫/领域/原子无 NaN、无音频重建、无静音 |
| `_probe_blue_gravity.mjs` | 苍双视角、吸收、受击窗口、自然结束和清理全部通过 |
| `_probe_red_reversal.mjs` | 赫原有手势、触发、飞行、返回、命中、冷却和清理全部通过，`direction-dot=0.9996` |
| `_probe_spell_regression.mjs` | 19 个法术全部加载和选中，`finalErrors=[]`、`pageErrors=[]` |

最新取证截图：

- `_verify_purple_first_split.png`
- `_verify_purple_first_charge.png`
- `_verify_purple_first_flight.png`
- `_verify_purple_first_penetration.png`
- `_verify_purple_first_impact.png`
- `_verify_purple_first_end.png`
- `_verify_purple_third_split.png`
- `_verify_purple_third_charge.png`
- `_verify_purple_third_impact.png`

**限制**

- 自动探针和截图不等于用户实机验收；蓄力节奏、镜头、遮挡、音量、连续穿透的视觉连续性、破坏手感和长时间性能仍需实际检查。
- 当前地图没有独立车辆系统；车辆验收需以现有可破坏物体、建筑碎块和树木代替，或在现有车辆系统接入后重新测试。
- NPC 伤害链路已编译并接线，但当前环境缺少 `public/people/wizard.glb`，真实 NPC 模型受击验收仍待补齐资产。
- 建筑破坏继续使用现有 `ruin` 碎块和倒塌系统，地形破坏继续使用 `world.gash`/`world.dig`，不包含逐顶点建筑崩塌或任意地形网格变形。
- `jasperbo.top` 尚未发布 `BENX7MuO`。

### 16.24 地图扩建第一阶段：开放至 116 米（2026-12-04）

当前构建：`Dkt86KLZ`

本轮按用户要求只实施地图扩建第一阶段，没有进入第二阶段，没有新增外围树林、岩石、山径或环境资源。全局 `MAP` 仍为 `{ x0: -128, z0: -128, size: 256 }`，没有把可玩边界扩大到精细地形之外。

**修改前保护**

- 确认当前目录 `D:\Codex++\游戏开发` 不是 Git 仓库，不能依赖 Git 回滚。
- 在项目外建立完整可恢复备份：`D:\Codex++\backups\small-magic-map-stage1-20261204-062913`。
- 备份包含 `src`、`public`、`vendor`、`tools`、`docs`、`dist`、配置、许可证和交接文档，不含 `node_modules`；共 295 个文件、约 28.93 MB。
- 对 `src/meadow/world.js`、`src/structures.js`、`src/player.js`、`src/zenith.js`、`src/air.js`、`src/main.js`、`index.html`、`package.json`、构建文件、`CURRENT_TASK.md`、`CODEX_HANDOFF.md` 和 `dist/index.html` 做了源/备份 SHA-256 比对，全部一致。
- 修改前构建：`BENX7MuO`；修改前入口：`dist/assets/index-BENX7MuO.js`；修改前本地服务 PID 19352 监听 `127.0.0.1:5550`，HTTP 200。

**源码改动**

| 文件 | 具体改动 |
|---|---|
| `src/meadow/world.js` | `HOME` 保持 `[0,-4]`；`EDGE` 从 `84` 改为 `116`；静态阴影相机从 `±84` 改为 `±120`，far 从 `340` 改为 `360`；树冠采样半径从 `80` 改为 `120` |
| `src/structures.js` | 外层物理兜底地面半径从约 `94` 改为 `124`，地格实际覆盖到约 `±128m`；bedrock 从 `±110` 扩到 `±128m` |
| `src/zenith.js` | 保留 `world.edge` 驱动的目标边界；把 `world.edge + 14` 的最远落点限制到精细地图内约 `124m`，避免 116 米边界下天顶目标越过 128 米数据边界 |
| `_probe_map_expansion.mjs` | 新增第一阶段边界、物理地面、天顶上限和新区域技能探针 |

`src/player.js`、`src/air.js`、`src/sound.js`、角色/技能/战斗系统、独立第一人称手臂以及已删除技能均未修改。玩家控制器继续通过 `world.home` 和 `world.edge` 使用原有统一夹取逻辑。

**构建与运行**

- `npm run build`：通过。
- 新入口：`dist/assets/index-Dkt86KLZ.js`。
- `http://127.0.0.1:5550/`：HTTP 200，页面加载 `build Dkt86KLZ`。
- 构建过程只有既有的 `ui/logo.webp`、`ui/loading.webp` 运行时解析提示，没有新增构建错误。

**自动探针证据**

`_probe_map_expansion.mjs` 全部通过，`pageErrors=[]`、`lab.errors=[]`：

| 项目 | 结果 |
|---|---|
| 请求位置 `(0,-100)` | 实际 `(0,2.706,-100)`，radial `96`，`ground=walk=2.706` |
| 请求位置 `(100,-4)` | 实际 `(100,2.421,-4)`，radial `100` |
| 请求位置 `(-100,-4)` | 实际 `(-100,2.578,-4)`，radial `100` |
| 请求位置 `(0,100)` | 实际 `(0,1.571,100)`，radial `104` |
| 斜向 `(80,-80)` | 实际 `(80,2.995,-80)`，radial `110.345` |
| 斜向 `(-78,78)` | 实际 `(-78,3.239,78)`，radial `113.172` |
| 连续穿越旧边界 | 从 `(0,-70)` 行走 240 帧到 `(0,-95.853)`，radial `91.853`，仍 `grounded=true` |
| 新边界夹回 | `(130,-4)` → `(116,-4)`；`(0,-130)` → `(0,-120)` |
| 物理外层地面 | 974 个地面块覆盖 `x=-128..128 / z=-128..120`；bedrock 覆盖 `x/z=-128..128` |
| 静态阴影相机 | `left/right/top/bottom = ±120`，`far=360` |
| 新区域技能 | `(100,-4)` 原子挖掘 `dug=-2.863m`，`fallen=222`，新区域地形与物理碎块链路正常 |

`_probe_spell_regression.mjs`：19 个法术全部加载和选中，`finalErrors=[]`、`pageErrors=[]`，构建号 `Dkt86KLZ`。

自动取证截图：`_verify_map_expansion_skill.png`。截图可看到新外围草地、树木/远景层和右下角 `build Dkt86KLZ`。

**尚未完成的实机项**

- 用户实际沿四向和斜向走到 `116m` 边界，确认原 84 米边界没有残留空气墙。
- 用户实际观察边缘地形是否有穿地、悬空、明显接缝或镜头异常。
- 用户实际检查新区域阴影接缝、树冠遮光和阴影精度；当前静态相机制覆盖到 120 米，但没有实机视觉验收。
- 用户实际释放至少一个现有技能，检查效果、碎块落地、环境交互和镜头表现。自动探针的 `fall=222` 不能替代这一步。
- 84～116 米仍没有第二阶段的互动树林、岩石、山径、林间空地和可破坏物；这是下一阶段，不是本轮验收缺陷。

**第二阶段断点**

用户在第一阶段实机确认后，才进入第二阶段：只在 84～116 米之间补可碰撞树群、岩石、林间空地、山径和可破坏物。不要把 100～340 米的纯装饰远景树直接改成物理树，也不要提前扩大到 128 米外。

### 16.25 第二阶段 A：外围实体树试点（2026-12-04）

当前构建：`D83_YwcR`

本轮只完成第二阶段 A，没有开始 B/C/D/E。没有修改 `MAP`、`DN`、`STATE`、`EDGE`，没有扩大 128 米外地形，没有转换远景树，没有修改技能、伤害、角色、战斗系统或独立第一人称手臂。

**修改前保护**

- 当前目录确认不是 Git 仓库；在项目外建立完整基线备份：`D:\Codex++\backups\small-magic-entity-trees-stage2a-20261204-070509`。
- 备份包含工作区全部现有文件，包括 `node_modules`、`dist`、截图、探针和配置；源目录与备份均为 2307 个文件、407,557,492 字节。
- 对 14 个关键文件做了源/备份 SHA-256 双端比对，全部一致：`src/meadow/world.js`、`src/structures.js`、`src/ruin.js`、`src/main.js`、`src/player.js`、`src/spells.js`、`src/sound.js`、`package.json`、`vite.config.mjs`、`build.mjs`、`index.html`、`dist/index.html`、`CURRENT_TASK.md`、`CODEX_HANDOFF.md`。
- 修改前构建 `Dkt86KLZ`，入口 `dist/assets/index-Dkt86KLZ.js`。

**源码改动**

树木布点只改 `src/meadow/world.js`，复用既有 `tree()` 和 `pine()` 函数；没有修改生成函数和全局容量。另加沙盒验收导航：`src/main.js` 的 `tourTree()` 和 `index.html` 的 `#tree-tip`，玩家按 `Y` 从 ID35 到 ID42 逐棵传送：

| ID | 函数 | 坐标 `(x,z)` | 径向距离 | `ground(x,z)` | parts | clumps | collider r |
|---:|---|---|---:|---:|---:|---:|---:|
| 35 | `tree()` | `(-84,-36)` | 89.889 m | 3.287 m | 12 | 22 | 0.6968 m |
| 36 | `pine()` | `(-101,-51)` | 111.400 m | 4.662 m | 5 | 4 | 0.6788 m |
| 37 | `tree()` | `(-72,-58)` | 90.000 m | 2.486 m | 12 | 22 | 0.6696 m |
| 38 | `tree()` | `(-79,30)` | 86.006 m | 1.934 m | 12 | 22 | 0.6492 m |
| 39 | `tree()` | `(-62,58)` | 87.681 m | 1.539 m | 12 | 22 | 0.7172 m |
| 40 | `tree()` | `(43,92)` | 105.190 m | 2.567 m | 12 | 22 | 0.6798 m |
| 41 | `pine()` | `(72,61)` | 97.000 m | 2.491 m | 5 | 4 | 0.6564 m |
| 42 | `tree()` | `(99,-28)` | 101.868 m | 1.851 m | 12 | 22 | 0.7036 m |

新增 6 棵阔叶树和 2 棵松树，共 8 棵、82 个 parts。树根都在 84～116 米内且高于水面；新增树与所有旧碰撞体的最小边界余量约 21.296 米，树与树之间没有碰撞体重叠。

`src/structures.js` 和 `src/ruin.js` 没有改代码。加载后现有系统自动把新树接入：

- `world.trees` 从 35 增至 43；实体树从 21 增至 29；13 个旧灌木仍在。
- `world.parts` 从 190 增至 272，`PW=512`，剩余 240 个部件槽。
- `tTrees` 为 `64x1`，使用 ID 1..42，剩余 21 个非零 ID 槽；没有扩容量或静默截断。
- `world.colliders` 从 40 增至 48，每棵新树恰好 1 个树干碰撞体。
- `structures.js plan()` 自动为所有 trunk part 建立 `role:'tree'`、`fixed:true` 物理块。
- `ruin.js` 自动把新树加入 grove、`trees0`、`memory.trees`、时间倒流记录和现有破坏入口。

**构建与运行**

- `npm run build`：通过，108 modules transformed。
- 新入口：`dist/assets/index-D83_YwcR.js`。
- `http://127.0.0.1:5550/?sandbox`：HTTP 200，页面加载 `build D83_YwcR`。
- 5550 服务监听 PID `35268`。
- 构建只保留既有 `ui/logo.webp`、`ui/loading.webp` 运行时解析提示，没有新增构建错误。
- 新树使 painted dabs 从 512,654 增至 589,031，painted pieces 从 772 增至 940；这是复用现有生成器的树体开销，没有改全局资源上限。

**自动探针证据**

`_probe_entity_trees.mjs` 17 项检查全部通过，构建号 `D83_YwcR`，`pageErrors=[]`、`lab.errors=[]`：

| 测试 | 结果 |
|---|---|
| 数量和 ID | 8 棵，ID 严格为 `35..42` |
| 种类 | 6 棵 `tree`，2 棵 `pine` |
| 树干碰撞 | 玩家从 8 米外正面走向 ID35，最终距树心 `1.017m`，等于 `0.6968 + 0.32`，没有穿树干 |
| 风技能推倒 | `ruin.gust()` 后 ID35 进入 `fall`，`tree.down=true` |
| 倒后通行 | 从原方向继续走，穿过树心到另一侧 `11.253m`，倒下树不再挡路 |
| logs | ID37 的 4 段树干物理块从 `fixed:true` 变 `false`，状态进入 `logs`，`ruin.fallen` 从 0 变 4，树冠清空、`gone=true` |
| 冻结 | ID38 设置 `frost=0.72` 并经 `world.treeChanged()` 写入，纹理像素 `[0,183,0,0]` |
| 燃烧 | ID39 经 `fire.kindle()` 后 `burning=1`、`burnt=0.1364`，纹理像素 `[34,0,255,0]` |
| `R` 对应重置 | 8 棵全部恢复 `stand`，树干重新 `fixed:true`，树冠数量恢复，`burnt/frost/burning/warm=0` |
| 旧资源 | ID1..21 的坐标、种类、高度、parts 与基线一致；旧灌木仍为 13；旧碰撞体未丢失 |
| 时间倒流 | ID35 从 `fall/down=true` 回卷为 `stand/down=false`；回卷最深处 `left=0`，释放后 `phase=idle` |
| 控制台 | 页面错误和 `lab.errors` 均为空 |
| 性能 sanity | 单进程 capture 模式 240 个模拟帧 `1975ms`，平均 `8.229ms/帧`；只作自动化 sanity，不是实机 GPU 帧率 |

`_probe_map_expansion.mjs` 全部通过，构建号 `D83_YwcR`：116 米边界、旧边界穿越、四向/斜向可达、物理地面、阴影相机均正常；`(100,-4)` 原子挖掘 `dug=-2.863m`、`fallen=226`。

`_probe_spell_regression.mjs` 使用 Edge 重跑通过：19 个法术入口、选择顺序和 `build D83_YwcR` 正常，`finalErrors=[]`、`pageErrors=[]`；脚本历史行为仍跳过 atomic 的直接选择项，atomic 的实际新区域执行由 `_probe_map_expansion.mjs` 覆盖。

`_probe_tree_tour.mjs` 使用正常 `?sandbox` 页面验证真实键盘路径：空格开始后连续按 8 次 `Y`，依次访问 ID35..42，落点距目标均为 5 米，面向树干的点积约 1，提示文本依次为 `试点树 1/8 · ID35` 至 `试点树 8/8 · ID42`，页面错误为空。

自动截图：`_verify_entity_trees.png` 和 `_verify_tree_tour.png`。画面可见外围实体树、草地/花、远景树层、`Y` 导航提示和右下角 `build D83_YwcR`。

**A 阶段自动验收项（历史记录；整体实机结论见 §16.26）**

- 8 棵树在 84～116 米内的疏密、大小、颜色和 Low Poly 风格是否自然，是否与远景装饰树重叠或遮住重要视线。
- 玩家实际撞树的手感，风技能推倒节奏，倒下后通行，树干 logs 的翻滚、碰撞和停留。
- 燃烧、冻结在树冠和树干上的实际观感，`R` 重置和时间倒流是否容易察觉、有没有残留状态。
- 新区域树冠遮光、2048 阴影精度、边缘接缝和实际帧率。
- 自动探针和截图不等于实机通过。2026-12-04 用户已反馈外围 8 棵实体树整体体验正常，记为 A 整体实机通过；本节以下内容仅保留自动验收覆盖范围，不表示用户逐项完成了全部测试。

### 16.26 B 阶段收尾与 C 阶段只读调查（2026-12-04）

本阶段以 `CURRENT_TASK.md` 为最新断点，核对 `src/`、`dist/index.html`、5550 运行实例和现有探针记录。C 尚未实施；本轮只更新交接文档，没有修改 `src/` 生产源码、`MAP`、`DN`、`STATE`、`EDGE`、技能、角色、实体树、草地实例数量或物理地面；没有重新构建 `dist`。

**B 阶段收尾**

- 用户实机反馈：84～116 米外围新增 8 棵实体树整体体验正常。
- 用户提供的 A 阶段实机验收基线为 `B6RIymEy`。当前磁盘可核对构建是 `D83_YwcR`，入口为 `dist/assets/index-D83_YwcR.js`；工作区、`D:\Codex++` 搜索和 `dist/index.html` 均未检出 `B6RIymEy` 产物。两者必须并列记录，不能把 `D83_YwcR` 的自动测试结果伪称为 `B6RIymEy` 的实机结果。
- 实机结论只覆盖“外围 8 棵实体树整体体验正常”。用户没有逐棵报告燃烧、冻结、logs、时间倒流、`R` 重置、远景重叠和阴影边缘等单项结果；不要把这些自动测试写成用户逐项实机验收。
- 保留 A 阶段数据：ID35 `tree(-84,-36)`、ID36 `pine(-101,-51)`、ID37 `tree(-72,-58)`、ID38 `tree(-79,30)`、ID39 `tree(-62,58)`、ID40 `tree(43,92)`、ID41 `pine(72,61)`、ID42 `tree(99,-28)`。6 棵阔叶树、2 棵松树，共 82 个 parts。
- 保留容量数据：`world.trees` 43 项，实体树 29 棵，旧灌木 13 个；`world.parts=272 / PW=512`，剩余 240 个部件槽；树状态贴图 `64x1` 使用 ID1..42，剩余 21 个非零槽；`world.colliders=48`。
- 保留自动证据：`_probe_entity_trees.mjs` 17 项通过，`_probe_tree_tour.mjs` 的 ID35..42 导航通过，`_probe_map_expansion.mjs` 通过；页面错误为空。自动截图 `_verify_entity_trees.png` 和 `_verify_tree_tour.png` 仍作为自动取证，不是用户实机截图。
- 本轮复核 5550 仍为 HTTP 200，监听 PID `35268`；页面仍引用 `index-D83_YwcR.js`。

**C 阶段只读结论：实际覆盖范围**

- `src/air.js` 的 `MAP={x0:-128,z0:-128,size:256}` 仍是精细地图唯一数据域。
- `src/meadow/world.js` 的 `DN=512`、`DCELL=MAP.size/DN=0.5` 形成高度、`dugMap`、`bareMap` 和 `kindMap` 的格点；格心约覆盖 `[-127.75,127.75]`，贴图域约 `[-128,128]`。
- 玩家活动边界由 `HOME=[0,-4]` 和 `world.edge=116` 控制，是可探索半径约 116 米的圆，不是方形。x 约 `-116..116`，z 约 `-120..112`。
- 近景地形是 `PlaneGeometry(MAP.size-DCELL, MAP.size-DCELL, DN-1, DN-1)`，约 255.5 米见方；顶点 shader 读取 `tHeight`，所以高度、挖掘和地表细节共用同一张数据图。
- 远景地形是 1800×1800、300×300 段的平面，约 `±900m`，仅用于远景和粗接缝，不拥有精细挖掘、地表状态或物理数据。
- 物理兜底地面在 `src/structures.js`：`GROUND_EDGE=124`、8 米地格，约覆盖 `x/z=-128..128` 的外围；bedrock 约覆盖 `±128m`。这比玩家可到达的 116 米圆更宽，是接缝和掉出保护，不是新的玩法边界。
- `STATE=256`、每格约 1 米，通道为 burnt / frozen / burning / overgrown；它是“地表发生什么”，不是地形高度。

**高度生成与采样机制**

1. `raw(x,z)` 先生成基础地貌：低频噪声滚动、中央石圈抬升、北侧 `HILL=(4,72,27,9)`、半径大于约 94 米后的外周抬升、河流/池塘 `wet()` 河床，以及踏石局部高度。
2. `ground(x,z)` 调用 `raw()`，再叠加 `PADS` 的建筑平整和 `dugAt()` 的挖掘偏移；`PADS` 的组高度在首次调用时计算。
3. `createWorld()` 初始化循环逐格调用 `ground()`，写入 `madeAt[]` 和 `heightData`；`heightData` 的 RGBA 分别承载最终高度、挖掘偏移、裸地程度和可移动地块编号。
4. `show(c)` 在挖掘/复原时重写对应半浮点高度；`tHeight` 的 `.r` 是最终高度，`.g` 是相对于基础地形的 dug 偏移，`.b` 是 bare，`.a` 是 ride 编号。
5. 近景地面顶点从 `tHeight` 实时采样；草和花每帧从同一张高度图定位。新增地形如果只改本地 Mesh，不会自动获得这些行为。

**数据流**

- `kindMap`：R 为路径，G 为水岸，B 为花密度，A 为草密度。初始化时同时由 `nearWay()`、`nearLane()`、`YARDS()`、`GARDENS()`、`wet()`、路径相交和水岸条件生成。
- `dugMap`：挖掘/沟槽造成的相对高度偏移；负值是坑，正值是抛土/堆土；`dig()`、`gash()` 和 `bare()` 记录被改写的格子和原值。
- `bareMap`：地表裸地程度，影响近景 shader 的土层显示、草密度和物理碎块的 turf 判断。
- `dig` / `gash` / `unbare`：写入 `dugMap`、`bareMap`、`kindMap.bares`，再更新 `tHeight` 和 `tKind`；`unbare()` 按后进先出恢复，`R` 通过 `world.unbare(0)` 复原全部记录。
- `relay`：不是地形数据本身，而是 `src/ruin.js` 在 `meadow.onDig` 后重建物理地面。基础未挖区域仍使用 `structures.js` 的地格；挖过的区域用现有 tile 覆盖地形，瓦片上限 `TILES=2304`。

**草地、花、地表纹理与高度同步**

- `src/grass.js` 的草和花都采样 `tHeight.r`、`tKind`、`tState`；草叶/花没有独立物理碰撞，也没有独立永久实例。
- 当前草是两圈铺装：`createGrass` 约 `300000 + 420000` 个实例；花约 `110000` 个。它们通过 `kindMap.a/b` 和水岸/路径条件决定是否保留。
- 近景地表 shader 读取 `tHeight` 的高度、dug、bare 和 `tKind` 的路径/水岸/花色/草色；所以路径、空地和土层不能只改一个贴图通道。
- 新增路径必须同时降低 `kindMap.r` 对应的草密度并避免水岸；新增空地必须主要通过 `kindMap.a/b` 改变草花密度，不能先盲目提高实例上限。

**物理地面、静态阴影与接缝**

- `src/structures.js plan()` 在加载时用 `gnd()` 采样高度，生成建筑 PAD、树根、8 米外围地格和 bedrock；基础地形在 `raw/ground` 阶段改变后，这条链路会自动取到新高度。
- 挖掘后的物理变化由 `src/ruin.js relay()`、`relayLand()`、`groundTile()` 和队列更新；大面积多洞会消耗 tile 上限，不能把“视觉上改平”当作物理已经改平。
- 近景地面 `receiveShadow=true`；建筑/碎块 `InstancedMesh` 设置 `castShadow/receiveShadow`。`world.js` 只有一盏投影方向光，阴影相机约 `±120m`、`far=360`、`2048²`。
- 新增地形应复用近景 `tHeight` 和现有单方向光，不要另建阴影相机或只在远景平面做高差。所有局地特征应在约 110 米前平滑归零，确保 116 米径向夹取和 128 米精细数据边缘不出现台阶、穿地或可见接缝。

**现有河流、水面、建筑 PAD、山路和可探索空地**

- `STREAM` 从西侧 `(-140,22)` 经中央到东侧 `(140,-24)`；`POND` 中心 `(19,5)`、半径约 7.5；水面固定 `WATER=-0.14`，水和河床由 `wet()` 与高度共同决定。
- 中央石圈 `CIRCLE=(5,-31)`；既有 `WAY` 从 `(0,36)` 经中央到 `(5,-30)`；既有 `LANES` 主要连接建筑门口。
- 建筑 PAD：keep `(-22,19.9)`、cottage `(-10,30.3)`、mill `(22.5,20.9)`、abbey `(27,42)`；外围目前没有正式的山径、空地 PAD 或新的地形目标。
- 北侧 `HILL=(4,72,27,9)` 是既有地形，不建议重做。中央河、池塘、石圈和建筑 PAD 是 C 阶段应避让的既有布局。

**只读采样：外围地形现状**

| 径向带 | 平均高度 | 高度范围 | 平均坡度 |
|---|---:|---:|---:|
| 84～92m | 2.64m | 0.64..10.37m | 0.095 |
| 92～100m | 2.47m | 0.74..6.67m | 0.090 |
| 100～108m | 2.46m | 0.83..4.23m | 0.074 |
| 108～116m | 2.78m | 0.75..4.95m | 0.078 |

外围大面积是连续完整草地，`grassAt` 多数为 1、`pathAt` 多数为 0。主要问题不是没有地面，而是缺少有目的的路线、空地层次、林缘进入点和可读的行走目标。

**最值得改造的区域**

| 优先级 | 区域与坐标 | 建议范围 | 目前缺少什么 |
|---:|---|---|---|
| 1 | 东北侧开阔草甸，中心约 `(58,-98)` | 约 `x=42..76,z=-112..-84` | 一条从中央草甸自然延伸的缓坡山路、林缘进入点和不规则可探索空地；现有树/碰撞体距离大多超过 50m，适合先做地形与路径，不先堆树 |
| 2 | 东侧高草观景脊，中心约 `(96,33)` | 约 `x=76..108,z=18..46` | 从 `(57,12)` 经 `(70,18)`、`(84,24)`、`(96,29)` 的短山路、坡肩、小型观景空地；不要直接铺大面积平地 |
| 3 | 西侧树群外围空地，中心约 `(-92,-12)` | 约 `x=-108..-78,z=-28..12` | 与中央区域的安全连接、树群外缘休息空地、局部平整和林缘层次；实现前必须复核溪流/`wet()` 距离，不能铺进水面 |

典型只读采样点：`(0,-110)` 高度约 2.814、坡度约 0.071；`(68,-96)` 高度约 3.72、距最近碰撞体约 64m；`(-90,-70)` 高度约 3.754；`(-95,10)` 高度约 0.572；`(110,30)` 高度约 2.66；`(95,45)` 高度约 2.394；`(85,85)` 高度约 3.712；`(110,-20)` 坡度约 0.665。东侧 `(110,-20)` 的折转适合作为坡脚接路/扶平位置，不适合直接铺一块平台。

**需要修改的源码文件与函数（仅方案，未实施）**

| 文件/函数 | 作用 |
|---|---|
| `src/meadow/world.js` `raw()` / `ground()` | 增加低频、小幅、宽过渡的 `TRAILS`、`CLEARINGS` 和局地 relief；保持 Low Poly 与现有地图布局 |
| `src/meadow/world.js` 初始化 map 循环 | 把新路径写入 `kindMap.r`，空地降低 `kindMap.a` 并清理花密度；确保高度与地表同源 |
| `src/meadow/world.js` `dig()` / `gash()` / `bare()` / `unbare()` | 复用现有破坏、裸地和复原记录；不重写状态机 |
| `src/meadow/world.js` `PlaneGeometry` / `landMat` | 继续从 `tHeight`/`tKind` 采样，不增加不可挖的独立地形 |
| `src/structures.js` `plan()` / `GROUND_EDGE` | 让建筑 PAD、树根和外围物理地面自动读取新基础高度；不盲目增加地格 |
| `src/ruin.js` `relay()` / `groundTile()` | 继续重建挖掘后的物理地面；必须监控 `TILES=2304` |
| `src/grass.js` `createGrass()` / `createFlowers()` | 继续由现有地图驱动草花位置和密度；第一版不扩实例数量 |
| `src/player.js` `Walker.update()` | 保留 `world.home/world.edge` 的径向夹取和掉出保护 |

**同步要求**

1. 高度先进入 `raw()`/`ground()`，再写入 `madeAt` 和 `heightData`；不能只改地面顶点。
2. 路径/空地同步写 `kindMap.r/a/b/g`，由 `createGrass`、`createFlowers` 和地表 shader 共享。
3. 新区域必须落在 `DN=512` 精细数据域内；破坏写 `dugMap/bareMap/kindMap.bares`，复原必须能恢复原始路径、草密度和高度。
4. 基础高度改变后由 `structures.js plan()` 的 `gnd()` 自动进入物理；挖掘后只走现有 `ruin.relay`。
5. 阴影继续复用近景地面和单方向光，不另建阴影相机；特征在约 110 米前归零，避免 116～128 米接缝。
6. 河流、池塘、水面、建筑 PAD、中央石圈和既有主路径不得被新路径覆盖；路径生成必须乘水岸条件。

**性能与容量风险**

- 草约 720,000 个实例、花约 110,000 个；新增全局实例数量风险高，优先通过 `kindMap` 改密度和路径。
- `world.parts=272 / PW=512`，树状态 ID 1..42/64；新增实体树、岩石碰撞和 parts 必须单独核算，C 第一版不建议新增树或大量岩石。
- `ruin` 物理地面瓦片 `TILES=2304`；大面积多洞、连续施法和多次时间倒流可能触发物理地面粗化或 relay 排队。
- 新局地高度函数只在生成阶段运行，不能放进每帧 `update()`；低频宽带过渡比增加更多噪声层更稳。
- 不能把 100～340 米的远景装饰树整体实体化，也不能把远景平面当成可挖地形。

**推荐最小实施顺序**

1. 只添加描述性 `TRAILS`/`CLEARINGS` 和轻微 relief 数据，不改全局常量。
2. 先实施东北侧 `(58,-98)` 的缓坡、路径和不规则空地，不新增树木或大块岩石。
3. 验证 `kindMap`、`tHeight`、`dig/gash/unbare/relay` 和物理地面。
4. 用户实机确认东北侧后，再评估东侧 `(96,33)`；西侧 `(-92,-12)` 最后做，并先复核水体。

**自动化测试与实机验收标准**

自动化必须检查：`MAP/DN/STATE/EDGE` 未变；候选区高度有限且连续；路径不进入水岸/PAD；`grassAt/pathAt` 与预期一致；`dig()` 产生单元格且 `unbare(0)` 完整恢复；`gash()` 形成沟槽；`world.walk()/ground()` 结果有限；`ruin.tiles` 不超过上限；阴影相机仍约 `±120/far360`；页面错误为空。

实机必须由用户实际在浏览器中完成：沿新山路行走，确认坡度不是台阶或突兀隆起；空地可以进入且草花不遮挡；技能挖掘后看到真实坑洞、裸地和坡度物理；`R` 重置与时间倒流能复原；河岸、池塘和建筑 PAD 不被破坏；走到 116 米边界仍被统一夹取且没有空气墙、穿地或接缝跳变；观察阴影和帧率。

**本轮边界**

- 只读调查和文档更新，没有实施 C，没有修改生产源码，没有重新构建。
- 下一步等待用户确认 C 方案；确认后先做东北侧最小地形试验，再逐步验收。

### 16.27 C1 东北草甸最小改造（2026-12-04，构建 `DobiSAzY`）

本节覆盖 §16.26 中“C 尚未实施”的历史状态。C1 只改造东北侧草甸的一小块区域；C2、东侧观景脊和西侧树群空地没有开始。

**核对结论**

- `world.trees.length=43` 不等于 ID 占用 43。数组第 0 项是 `null`，实际对象 42 个，ID 严格为 `1..42`。
- 42 个对象包含实体树 29 棵和旧灌木 13 个。实体树是 ID `1..21` 的旧树与 ID `35..42` 的 A 阶段 8 棵树；旧灌木占用 ID `22..34`。
- 树状态纹理为 `64x1`。slot 0 为空，可分配 ID 是 `1..63`；当前占用为 `42/63` 可分配 ID，也可描述为 `42/64` texel 槽中含 42 个非空槽。
- 旧说法 `43/64` 把 `world.trees` 的含空数组长度当成了贴图槽占用，多算了 slot 0；实际只剩 21 个可分配 ID。
- 当前 `world.parts=272 / PW=512`，`world.colliders=48`。C1 没有新增实体树、parts 或碰撞体。

**圆形可达范围修正**

玩家边界是 `HOME=[0,-4]` 与半径 `EDGE=116m`，不能按矩形四角判断。旧候选矩形 `x=42..76,z=-112..-84` 的北段大量在圆外：

| z | 矩形 x 范围 | 116m 圆允许的最大 x | 结论 |
|---:|---:|---:|---|
| -112 | 42..76 | 42.33 | 只有西侧极窄条可达，东段不可达 |
| -104 | 42..76 | 58.79 | `x>58.79` 不可达 |
| -96 | 42..76 | 70.65 | `x>70.65` 不可达 |
| -92 | 42..76 | 75.58 | 只有最东侧少量不可达 |
| -88 | 42..76 | 80.00 | 矩形全宽可达 |
| -84 | 42..76 | 84.00 | 矩形全宽可达 |

C1 没有继续使用整块矩形，而是采用圆内的路径和空地：

- 路径：`(28,-50) → (34,-59) → (40,-66) → (46,-73) → (52,-79) → (57,-84)`。
- 空地：中心 `(56,-83)`，半径参数约 `13.1×9.8m`，旋转约 `-0.44rad`，再用低频噪声扰动边缘。
- 路径起点径向距离约 `53.85m`，路径终点约 `98.23m`，空地中心约 `96.83m`；空地远侧采样最大约 `104.98m`。
- 全部 C1 改造点处于 116m 玩家边界和 128m 精细数据域内，没有把不可达区域当作首批范围。

**实施内容**

- 只修改生产源码 `src/meadow/world.js`。
- `C1_TRAIL` 复用 `along()` 的折线距离；`C1_CLEARING` 描述空地中心、椭圆半径和旋转。
- `c1Clearing()` 用低频噪声扰动空地边缘，避免规则椭圆。
- `c1Ground()` 叠加沿路径上升的宽缓坡和空地内两组低频滚动起伏，不使用高频噪声。
- `c1Ground()` 的高度贡献通过 `sstep(116,108,r)` 在 116m 前平滑归零，避免玩家边界和 128m 数据边缘出现台阶。
- 新高度插入 `raw()`，再流向既有 `ground()`；初始化循环继续写入 `madeAt[]`、`heightData` 和 `tHeight`，没有另建地形 Mesh。
- `kindMap` 初始化继续使用同一数据循环：路径写入 R 通道并降低草密度；空地主要降低 A/B 通道，不铺裸地；水面条件继续抑制路径。
- `dig/gash/bare/unbare`、`dugMap/bareMap`、近景 Shader、物理 `gnd()`/`relay` 和阴影链路均复用原实现，没有重写。
- 未修改 `MAP`、`DN`、`STATE`、`EDGE`、实体树、草地实例上限、技能、伤害、角色、战斗或其他两个候选区域。

**备份与哈希**

- C1 修改前完整备份：`D:\Codex++\backups\small-magic-c1-pre-20261204-074355`。
- 源目录和备份在建立时均为 2311 个文件、411,953,947 字节。
- 建立后核对 18 个关键文件，源/备份 SHA-256 全部一致。
- 当前有 14 个未改动关键文件仍与备份一致；`src/meadow/world.js`、`dist/index.html`、`_probe_entity_trees.mjs` 和新增 `_probe_c1_meadow.mjs` 为后续有意变化。
- 当前范围审计只发现生产源码 `src/meadow/world.js` 与重建后的 `dist/index.html` 变化，`src/` 其他模块、配置和入口均未变。
- `src/meadow/world.js` SHA-256：修改前 `A8C6190D69A1432FB96D893547F0EA91C4748712916502015FB0A3E56E74DC8F`，当前 `1C82BCFF03C6714DDE981C2962E25B22EE554E9D0C7178AEECFE2C1A5ED85A9A`。
- `dist/index.html` SHA-256：修改前 `467BE2BE2B0699C2E898726A3C45B2BCCBA5C158F2757FF92267AFDBCF1880D7`，当前 `686102D94AD77B961F6568C6B3939B8DB4AEFA99C6A129321707F6BEB3EF6E03`。

**自动验证**

- `npm run build` 通过，新入口 `dist/assets/index-DobiSAzY.js`；`http://127.0.0.1:5550/?sandbox` 返回 HTTP 200，页面显示 `build DobiSAzY`。
- `_probe_c1_meadow.mjs` 22 项检查全部为 `true`，包括地图常量不变、树/技能/草实例/控制不变、路径和高度连续、行走贴地、挖掘、裸地、物理地面、复原、`gash` 和阴影。
- 网格最大相邻高差约 `0.15097m`，最大坡度约 `0.302`；路径沿线最大坡度约 `0.08417`。
- 路径起点 `(28,-50)` 相对旧基线高度保持 `2.963m`；中心 `(56,-83)` 约 `4.666m`，路径值约 `0.918`、草密度约 `0.059`、花密度为 0。
- 空地边缘 `(50,-89)` 高度约 `3.805m`、路径 0、草密度约 `0.741`；外围 `(69,-95)` 相对旧基线高度差为 0，说明改造已收束。
- 连续走向空地 12 个采样点全部 `grounded=true`，脚底与 `world.ground()` 误差均为 0。
- 中心挖掘使高度约 `4.680→3.773m`，`dug≈-0.906`、`bare=1`、地面约 `3.819m`，物理瓦片从 0 增至 94；脚底与物理地面均为 `3.819m`。
- `unbare(0)` 后高度、`dug=0`、`bare=0`、草地密度和物理瓦片 `[0,0,0]` 完整恢复；`gash()` 也通过改变与恢复检查。
- `_probe_entity_trees.mjs` 17 项检查全部通过；实体树仍为 29 棵、旧灌木 13 个、`parts=272`、`colliders=48`。
- `_probe_map_expansion.mjs` 通过：`EDGE=116`、旧 84m 边界穿越、四向/斜向可达、物理地面、阴影相机和原子技能落地正常。
- `_probe_spell_regression.mjs` 使用 Edge 通过：19 个法术入口和选择顺序正常，`finalErrors=[]`、`pageErrors=[]`。
- 页面错误与 `lab.errors` 均为空。

**视觉取证**

- `_verify_c1_path.png`：缓坡小径从原草甸自然进入东北空地，Low Poly 草花、远树、角色手/法杖和阴影正常。
- `_verify_c1_meadow.png`：空地边缘不规则，路径继续进入草地，没有新增实体树或独立地形接缝。
- `_verify_c1_dig.png`：中心挖掘后可见真实坑洞、土层裸地、坑壁阴影和周围草密度恢复关系。
- 这些截图和自动测试只证明实现链路通过，不等于用户实机验收。

**当前状态**

C1 自动验证完成，等待用户实机行走、挖掘、复原、阴影和整体观感验收。用户确认前不自动开始 C2 或其他新区域扩建。

### 16.28 C2 地形交互完整性验证（2026-12-04，构建 `DobiSAzY`）

本节覆盖 §16.27 的“等待 C2”状态。C2 是只读兼容性验证，不修改生产源码、地形设计、树木、技能、角色或物理参数。用户实机验收尚未完成。

**测试对象与命令**

- 页面：`http://127.0.0.1:5550/?sandbox`，HTTP 200，入口 `dist/assets/index-DobiSAzY.js`。
- 默认 C2 探针：`node _probe_c2_terrain_integrity.mjs`，内部目标 URL `http://127.0.0.1:5550/?sandbox&capture`。
- 阴影开启补充：`$env:C2_URL='http://127.0.0.1:5550/?sandbox&capture&quality=high'; node _probe_c2_terrain_integrity.mjs`。
- 基线 dist：`D:\Codex++\backups\small-magic-c1-pre-20261204-074355\dist`，构建 `D83_YwcR`。
- 浏览器：Edge headless；页面错误、控制台错误和 `lab.errors` 均为空。

**20 项自动检查**

默认和 `quality=high` 均返回 `ok:true`，以下 20 项全部为 `true`：

`liveBuild`、`baselineBuild`、`mapConstants`、`grassInstances`、`treesUnchanged`、`spellsUnchanged`、`unaffectedTerrain`、`terrainContinuous`、`c1PathDensity`、`c1ClearingDensity`、`walkingFollowsGround`、`fiveDigCases`、`digCases`、`resetRecovery`、`timeRecovery`、`tileLimit`、`boundaryClamp`、`shadows`、`finitePerformance`、`noRuntimeErrors`。

**地形连续性与原区域**

- 90 个非 C1 区域采样点与 C1 前备份构建比较，`maxOutsideDiff=0`。
- 地形最大相邻高差 `0.15096595505512278m`，最大坡度 `0.30193191011024556`。
- 路径最大坡度 `0.08416817091026303`，边界最大采样步差 `0.09728703042553999m`。
- 10 个路径/空地静态行走采样点全部 `grounded=true`，脚底与 `world.ground()` 误差为 0。
- 原中央 `(0,-20)` 完成 284 格挖掘和完整复原，证明 C1 未截断旧区域链路。

**五组挖掘**

| 用例 | 位置 | 半径/深度 | 改变格数 | 挖掘后瓦片 |
|---|---|---:|---:|---|
| trail-shallow | `(40,-66)` | `1.6 / 0.55` | 188 | `[40,16,4]` |
| trail-mid | `(48,-73)` | `2.2 / 0.85` | 348 | `[61,16,4]` |
| clearing-center | `(56,-83)` | `3.0 / 1.1` | 648 | `[94,16,4]` |
| clearing-east | `(63,-79)` | `2.4 / 0.75` | 424 | `[61,16,4]` |
| original-central | `(0,-20)` | `2.0 / 0.8` | 284 | `[44,8,2]` |

- 5 组均满足高度下降、负 `dug`、`bare=1`、`dugMap/bareMap/kindMap/tHeight` 一致、路径保持、草花下降、物理瓦片生成、脚底贴地、局部高度连续。
- 中心 `(56,-83)`：`textureHeight 4.6796875→3.7734375m`，`groundCell 4.6808552→3.7750513m`，`dug≈-0.9058039`；角色脚底与物理地面均为 `3.7750513m`。
- 每组 `unbare(0)` 后高度、`dug=0`、`bare=0`、路径/草/花、`bared=0` 和瓦片 `[0,0,0]` 均恢复。

**R、时间倒流与物理瓦片**

- `R` 对应 `lab.reset()`：C1 空地 `(56,-83)` 与原中央 `(0,-20)` 同时损坏后均恢复，瓦片清零。
- 时间倒流：C1 空地一处 448 格伤洞回卷到原高度，`maxBack≈0.6496342`；最终 `phase=idle`、`dug=0`、`bare=0`、草花复原、瓦片 `[0,0,0]`。
- 12 个重叠 C1 挖掘压力点的瓦片序列为 `50/97/166/238/293/342/402/442/463/517/550/556`。
- 峰值 `556/2304`，未越过 `src/ruin.js:58` 的 `TILES=2304`；复原后瓦片 `[0,0,0]`。
- 这不等于已经证明 2304 极限附近无 relay 排队或长时间卡顿；只证明当前 12 点压力场景和源码保护边界正常。

**阴影与性能**

- `src/meadow/world.js:410` 使用 `DN-1` 近景网格；`:481` 设置 `near.receiveShadow=true`。
- `src/meadow/world.js:881`、`:885`、`:886` 配置单方向光、`2048²`、阴影相机 `±120m`、`far=360`、near 20。
- `quality=high` 探针观察到 195 个接收阴影 Mesh、190 个投射者；262144 顶点地形网格在接收集合中。
- 默认 `auto` 质量档在 `src/main.js:57` 明确 `shadows:false`；因此性能探针的 auto 数据不能作为阴影帧率证据。
- `_probe_browser_performance.mjs` headless/1440×900/DPR 1.5：本地和线上均 HTTP 200，auto idle/moving 平均约 `6.06ms/帧`，这是浏览器 rAF/vsync 捕获节奏，不是真实 GPU 帧率。
- C2 `quality=high` 捕获 120 帧约 `1121.3ms`，约 `9.34ms/帧`；C2 默认 auto 捕获 120 帧约 `667.9ms`，约 `5.57ms/帧`。两者都只作渲染 sanity。
- 自动截图 `_verify_c2_path.png` 和 `_verify_c2_dig.png` 右下角均为 `build DobiSAzY`。前者可见连续缓坡小径；后者可见坑口和裸土层。截图不足以确认坑缘自然度、阴影断层、接缝和实际帧率。

**原有系统回归**

- `_probe_entity_trees.mjs`：17 项通过；实体树 29 棵、旧灌木 13 个、`world.parts=272`、`world.colliders=48`；新增 ID35..42 的碰撞、推倒、logs、冻结、燃烧、`R` 重置和时间回卷正常。
- `_probe_spell_regression.mjs`：19 个入口全部存在并可选中，顺序为 `fire, frost, wind, growth, explosion, singularity, tornado, time, cleave, gather, zenith, meteor, sigil, atomic, purple, blue, red, domain, theworld`；`finalErrors=[]`、`pageErrors=[]`。
- `_probe_map_expansion.mjs`：`EDGE=116`、边界夹取、旧边界穿越、974 个地面块和原子挖掘通过；原子样本 `dug=-2.863m`、226 个碎块。
- `_probe_c1_meadow.mjs` 重跑 22/22 通过，仅作为 C1 回归基线，不冒充 C2 新证据。

**问题与限制**

- 未发现可由自动探针确认的生产源码缺陷，因此本轮没有修改源码。
- 无法自动确认：实际斜坡观感、坑缘是否自然、挖坑后阴影是否断层、地形边缘是否有肉眼可见接缝、长时间挖掘的真实手感、真实 GPU 帧率。
- 当前 C2 状态为“自动化验证完成”，不是“用户实机验收通过”。下一步等待用户实机检查；未确认前不开始东侧观景脊、西侧树群空地或新区域扩建。

### 16.29 C3A 东侧观景脊最小实施（2026-12-04，构建 `D45kkSfq`）

本节覆盖 §16.26 与 §16.28 中“东侧观景脊未实施”的历史状态。C3A 已完成生产源码实施、构建、`25/25` 自动验证，并已由用户实机验收正常；`D45kkSfq` 是正式验收基线。

**范围与备份**

- 修改前完整备份：`D:\Codex++\backups\small-magic-c3a-pre-20261204-083307`。
- 生产源码只改 `src/meadow/world.js`。相对备份为 `38` 行新增、`4` 行替换；逐文件 SHA-256 对比 `src/` 只检出该文件变化。
- 未修改 `MAP/DN/STATE/EDGE`、实体树、技能、角色、音频、伤害、物理框架、构建配置或已删除技能。
- `src/meadow/world.js`：修改前 `1C82BCFF03C6714DDE981C2962E25B22EE554E9D0C7178AEECFE2C1A5ED85A9A`，当前 `FF7143972351E00BC45863851ADE84961F75914C4CBFFDFF0862AE45DF049FFF`。
- `dist/index.html` 当前 SHA-256：`06F9322965BD9A5F56D317FBAE19A39ABCFFB900DC408DD9A78C07D87C855D6C`。

**实施内容**

- 新增 `C3_TRAIL=[[57,12],[70,18],[84,24],[96,29]]`。
- 新增 `C3_CLEARING=[94,31,7,4.8,-Math.PI/6]`，继续使用椭圆、旋转和低频边缘噪声形成不规则空地。
- 新增 `C3_CONNECTOR=[[22.5,23.6],[30,22],[38,20],[46,17],[53,14],[57,12]]`，只负责从风车东侧车道接出密度连接，不重做现有 PAD/车道高度。
- `c3Clearing()` 提供空地密度包络；`c3Ground()` 使用路线距离、宽坡肩、约 `0.46～0.55m` 的低频脊冠和空地内低幅起伏，所有高度贡献由 `sstep(116,108,r)` 在 116m 边界前平滑归零。
- `raw()` 调用 `c3Ground()`，高度继续自动进入 `ground()`、`madeAt/heightData`、`tHeight`、`structures.js plan()` 与 `ruin.relay()`。
- `kindMap` 初始化增加 `ridge`、`link`、`c3Clear`：主路线写入强路径并降低草花，连接线写入较弱路径，空地降低草花密度但不铺永久裸地。
- 未新增草或花实例：草仍为 `300000+420000`，花种子仍为 `110000×2`；未新增树、灌木、岩石、碰撞体、独立地形 Mesh 或阴影相机。

**自动验证**

- 页面：`http://127.0.0.1:5550/?sandbox`，HTTP 200；当前入口 `dist/assets/index-D45kkSfq.js`，右下角 `build D45kkSfq`，基线 `DobiSAzY`。
- 探针：`$env:CHROME='C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'; node _probe_c3a_impl.mjs`。
- 结果：`ok:true`，25/25 检查为 `true`，`errors=[]`、`lab.errors=[]`。
- 路线：87 个约 0.5m 采样点，峰值相对旧地形抬升 `0.6419257431m`，起点抬升 `0`，终点抬升 `0.1810115126m`，最大路线坡度 `0.1355709889`。
- 地形：候选扫描高度有限，最大相邻高差 `0.1103924718m`，最大坡度 `0.2207849437`；空地扫描最大相邻高差同样为 `0.1103924718m`。
- 空地：中心 `(94,31)` 当前约 `2.2678062382m`，旧基线 `2.0655772640m`，抬升约 `0.2022289742m`；空地包络最大新增高度 `0.6441014328m`。
- 连接线：77 个采样点相对旧基线高度差为 `0`，`pathAt` 约 `0.3372549020..1`，草密度最大下降 `0.9215686275`；连接段没有被重塑高度。
- 地图/物理：所有路线、空地、连接线、C1 回归落点均 `grounded=true`，脚底误差 `0`；`maxMapHeightError=0.0038560573m`。
- 挖掘：`(94,31)` 改变 `560` 格，高度 `2.2421875→1.5693359375m`，`dug≈-0.6723632813`、`bare=1`，物理瓦片 `[85,16,4]`；角色脚底与物理地面均为 `1.5702396680m`。
- 复原：`world.unbare(0)` 后高度、`dug=0`、`bare=0`、路径、草、花、`bared=0` 和物理瓦片 `[0,0,0]` 全部恢复。
- 回归：数字 LAB 地图常量、草实例、42 个树/灌木对象、`parts=272`、`colliders=48`、19 法术顺序和 C1 采样均未变化；C1 与保护点的 `maxProtectedHeight/maxProtectedPathDrop/maxC1*` 均为 `0`。
- 阴影：方向光保持 `2048²`、`±120m`、`near=20`、`far=360`；近景 262144 顶点地形仍在接收集合。
- 性能：自动捕获 120 帧，`quality=high` 约 `465.1ms`，默认 `smooth` 约 `381.6ms`；这里只证明有限值，不是实际 GPU/用户帧率。

**视觉取证**

- `_verify_c3a_connector.png`：风车东侧连接线可见，不破坏风车、车道、溪流或近景树。
- `_verify_c3a_path.png`：主路线连续进入东侧坡肩，路线草花被压低，地势没有明显台阶。
- `_verify_c3a_clearing.png`：`(94,31)` 空地进入低缓坡肩，外围仍有草花与远景树。
- `_verify_c3a_dig.png`：空地内可见真实挖坑、裸土和坑缘；近景有实体树遮挡，因此截图只能作为自动取证。
- `_c3a_verify.json` 保存完整数值记录。截图与探针都不等于用户实机验收。

**当前状态**

- C3A 自动验证通过，用户实机验收正常，正式完成；构建 `D45kkSfq` 正在 `http://127.0.0.1:5550/?sandbox` 提供。
- C3-B 已在该基线上完成只读调查，结论见 §16.30；施工实施与最终自动验证见 §16.31。

### 16.30 C3B 西北村道接路林缘高地只读调查（2026-12-04，构建 `D45kkSfq`）

本轮只做只读调查和测试取证。未修改生产源码、未构建、未覆盖 `dist`、未改变 C1/C2/C3-A 的路线、空地、高度、密度、树木、物理或阴影。

**基线核对**

- 磁盘构建：`D45kkSfq`；入口 `dist/assets/index-D45kkSfq.js`；`http://127.0.0.1:5550/?sandbox` 返回 HTTP 200。
- `src/meadow/world.js` SHA-256：`FF7143972351E00BC45863851ADE84961F75914C4CBFFDFF0862AE45DF049FFF`。
- `dist/index.html` SHA-256：`06F9322965BD9A5F56D317FBAE19A39ABCFFB900DC408DD9A78C07D87C855D6C`。
- `dist/assets/index-D45kkSfq.js` SHA-256：`39E7280C3A759D188AE10A7754804EEA82BE281EA67D9AD4C6445F9E95F181AE`。
- 当前工作区仍不是 Git 仓库，因此范围审计以关键文件哈希、探针和文件时间为准。

**区域选择**

推荐下一阶段为西北村道接路林缘高地，而不是西南林群或正西草甸：

- 西南精修路线本身坡度可接受，但无论从石圈直连还是绕接，连接段会遇到约 `12～17°` 的既有环坡和碰撞体；靠弱路径宽度不能把它变成合理入口。
- 正西草甸路线的最近岩石/碰撞净距仅约 `0.725m`，容错不足。
- 早期西北直连 `(-25,24)` 方案会贴近实体树约 `0.31m` 并进入建筑 PAD。
- 当前推荐从既有西侧村道自然接出，连接段不承担新地形高度，主路线沿低缓坡肩进入林缘，能形成真正的步行探索目标。

**推荐坐标**

- 村道密度连接线：`(-18,31.4) → (-22,32.0) → (-26,32.5)`。
- 主步道：`(-26,32.5) → (-38,33.5) → (-50,34.5) → (-62,35.5) → (-72,36.2) → (-80,36.8)`。
- 观景空地：中心 `(-83,40)`，工作椭圆 `rx=6.5m`、`rz=4.4m`、旋转约 `-45°`。
- 建议空地可行走核心约 `4.4×3.0m`；外圈用 `noise()` 扰动椭圆边缘，不切出固定平台或硬边草圈。
- 路线末端距空地中心约 `4.39m`，已进入长轴方向的空地边缘，避免在中心继续铺一条穿过空地的硬路。

**当前高度与坡度**

- 主路线长度 `54.172m`，60 个约 1m 采样点；连接线长度 `8.076m`，11 个采样点。
- 主路线当前高度 `0.945071..2.152222m`，净升 `0.609503m`；前段先从约 `1.543m` 缓降到 `0.945m`，中后段再低频爬升。
- 主路线平均坡度 `0.043433`，最大局部地面坡度 `0.105965`（`6.049°`），沿路相邻采样最大坡度 `0.080697`（`4.614°`）。
- 路线 2.5m 邻域最大局部凸起 `0.026005m`、最大凹地 `0.058434m`，没有隐藏台阶或突变坑。
- 空地采样平均高度 `2.123207m`，高度范围 `0.066393m`；平均坡度 `0.011828`（`0.678°`），P95 `0.023049`，最大 `0.026875`；局部平面残差 RMS `0.011622m`、最大 `0.036181m`。
- 建议施工时只增加约 `0.35～0.50m` 的低频缓脊冠和宽坡肩；两端各用约 `5～8m` 淡出，不抬成高墙，不把空地做成定高平台。

**避让距离**

- 路线最近实体树为 ID38 `(-79,30)`，树干表面净距 `6.063m`；空地包络到该树表面净距 `4.316m`。
- 路线距溪流最近 `23.137m`、距主路径 `25.523m`、距最近建筑 PAD 边缘 `5.2m`、距既有 LANES `6.294m`。
- 空地距溪流 `20.648m`、距池塘表面 `94.507m`、距主路径 `77.290m`、距最近建筑 PAD `50.250m`。
- 路线最大径向 `89.803m`、边界余量 `26.197m`；空地包络最大径向 `100.173m`、边界余量 `15.827m`。
- 主路线到 C1 路径最近约 `98.601m`、到 C3-A 路径最近约 `85.494m`；空地到两者均超过 `136m`，没有覆盖或改写已验收区域。

**密度与交互方案**

- 当前主路线 `pathAt=0`、`grassAt=1`、花密度平均 `0.123`、最高 `0.639`；空地 `grassAt=1`、花密度平均 `0.0687`，可直接复用现有 `kindMap.r/g/b/a` 通道。
- 主路线建议使用约 `1.6～2.1m` 的半宽路径核和噪声边缘，路径中心强、边缘自然衰减；空地只适度降低草花，不降至全零，保留局部花漂移和自然起伏。
- `(-18,31.4)` 位于既有 cottage PAD/车道接出区域，连接线不能写高度；密度也只允许把既有低值之外的部分补成弱磨损，不能覆盖 PAD、车道、YARD 或主路径原值。
- 新增地形只应进入 `raw()` 的第五个低幅地形层，随后自动进入 `ground()`、`madeAt/heightData`、`tHeight`、`structures.js plan()` 与既有 `ruin.relay()`。
- 不新增独立 Mesh、碰撞体或第二套阴影/物理；继续使用单方向光、`2048²` 阴影、`±120m` 阴影相机和 `262144` 顶点近景地形。
- `dig()/gash()/unbare()` 继续复用 `dugMap/bareMap`、`madeAt` 与现有物理 relay；只新增基础地形，不改挖掘恢复状态机。

**风险**

- 连接线起点在 cottage PAD 边缘，最容易误改既有高度或密度；施工时必须先保留原 `kindMap` 值，再只在非 PAD/车道区域叠加弱连接。
- ID38 树冠和空地边缘距离不大，坡肩噪声向外扩张时不能吞入树干或改变既有 collider。
- 空地北侧溪流净距约 `20.65m`，低频坡肩不得向 `STREAM`、池塘或溪岸扩散。
- 路线中段 `s≈23m` 是当前低点，后续任何脊冠都必须跨过该低点连续过渡，不能在最低处形成“台阶式”抬升。
- 只读扫描的 `36×28m` 大范围仍有最大约 `13.03°` 的既有坡面；施工目标只平滑空地内圈和路线两侧，不改写整块既有坡面。

**施工文件与自动验收标准**

- 生产文件范围原则上只有 `src/meadow/world.js`；不得修改 `MAP/DN/STATE/EDGE`、`structures.js`、`air.js`、`grass.js`、`player.js`、`ruin.js`、技能、角色、战斗或实体树系统。
- 施工前建立完整备份并记录 `src/meadow/world.js`、`dist/index.html`、入口 JS、`package.json` 与关键保护文件的 SHA-256。
- 路线 0.5m/1m 采样全部有限且连续；建议验收阈值：沿路相邻坡度不超过 `0.14`（约 `8.0°`），2.5m 邻域局部高差不超过 `0.07m`，无单点高差尖峰。
- 空地核心采样平均坡度不超过 `0.04`、P95 不超过 `0.055`、最大不超过 `0.08`；边缘草花必须连续衰减，不能出现二值切边。
- 连接线、PAD、LANES、主路径、溪流、池塘和 C3-A 保护采样相对当前基线高度差必须为 `0`；连接线之外的既有路网密度值也必须为 `0` 差异。
- C1/C2/C3-A 路线、空地和保护点采样高度回归必须为 `0`；`tHeight`、`world.ground()`、`world.walk()` 和物理脚底误差必须为 `0`。
- 路线至少 3 点、空地中心至少 1 点执行挖掘/复原：`dugMap/bareMap/kindMap/tHeight`、草花、裸地和物理瓦片必须完整恢复，瓦片回到 `[0,0,0]`。
- 实体树回归保持 `42` 个树/灌木对象、`parts=272`、`colliders=48`；草实例仍为 `300000+420000`，花种子仍为 `110000×2`，19 法术顺序不变且入口可选中。
- 页面、控制台和 `lab.errors` 必须为空；记录初始化耗时、物理瓦片数量和 `quality=high` 的性能 sanity，但不得把 headless 数字写成实机帧率。

**本轮证据**

- 探针：`_probe_c3b_survey.mjs`。
- 数值：`_c3b_northwest_survey.json`。
- 截图：`_verify_c3b_northwest_connector.png`、`_verify_c3b_northwest_route.png`、`_verify_c3b_northwest_clearing.png`、`_verify_c3b_northwest_survey.png`。
- 运行时初始化墙钟约 `10.689s`；阶段 `start=464ms`、`world=1459ms`、`ruin=2072ms`、`staff=40ms`、`shaders=7ms`、`warm=[5271,1256,5]`、首个可用帧累计 `6533ms`。
- `quality=high` 的 120 个 `lab.step` 捕获约 `196ms`；物理瓦片 `[0,0,0]/2304`。这只是 headless sanity，不是实机 GPU 性能。
- 当前状态（历史）：C3-B 只读调查完成；后续施工、构建 `Bn6g_D08` 和自动验证见 §16.31。

### 16.31 C3B 西北村道接路林缘高地实施与自动验证（2026-12-04，构建 `Bn6g_D08`）

本节覆盖 §16.30 的“只读调查，等待审核”状态。C3-B 已按用户批准范围进入生产源码，完成构建、自动探针和截图取证；当前只等待用户实机验收，不开始 C3-C。

**基线与备份**

- 施工前核对：构建 `D45kkSfq`、入口 `dist/assets/index-D45kkSfq.js`；`src/meadow/world.js` `FF7143972351E00BC45863851ADE84961F75914C4CBFFDFF0862AE45DF049FFF`，`dist/index.html` `06F9322965BD9A5F56D317FBAE19A39ABCFFB900DC408DD9A78C07D87C855D6C`，入口 JS `39E7280C3A759D188AE10A7754804EEA82BE281EA67D9AD4C6445F9E95F181AE`。
- 完整施工前备份：`D:\Codex++\backups\small-magic-c3b-pre-20261204-090659`。
- 备份规模：`2354` 个文件、`471,705,498` 字节；逐文件清单 `_BACKUP_SHA256.csv` 共 `2354` 条数据行（文件本身 `2355` 行含表头），清单 SHA-256 `6F1EF4667195F2CD94057D374BC1C47175C28174F92965EDFC376005F60683D5`。
- 备份摘要：`_BACKUP_SUMMARY.json` 记录的 `robocopyExitCode=1` 是 robocopy 的“有文件复制”返回码，不是失败；源/备份关键文件哈希已核对。

**生产改动**

- 只修改 `src/meadow/world.js`；相对备份为 `54` 行新增、`3` 行替换。对 `src/` 逐文件 SHA-256 对比，当前只检出 `src\meadow\world.js` 变化，没有新增、删除或改写其他生产源码。
- 新增常量 `C3B_TRAIL`、`C3B_CLEARING`、`C3B_CONNECTOR`、`C3B_TREE_GUARD`。
- 新增 `c3bClearing()`、`c3bTreeOpen()`、`c3bGround()`、`c3bPadOpen()`、`c3bLinkOpen()`；`raw()` 只增加 `h += c3bGround(...)`，因此高度继续进入 `ground()`、`madeAt/heightData`、`tHeight`、`structures.js plan()` 和既有 `ruin.relay()`。
- `kindMap` 复用现有 `kindMap.r/a/b`：主步道写入路径与低草花，连接线只在 PAD、LANES、YARD、主路径之外叠加弱路径，空地降低草花密度但保留自然过渡；没有增加草花实例。
- 连接线不承担新地形高度：`connector.maxHeightDiff=0`，并保留既有村道/PAD/车道/主路径原始高度与密度；ID38 `(-79,30)` 使用 `5..10.5m` 平滑树保护窗口，没有改树、碰撞体或树状态。
- 空地边缘使用 `outer=1.30` 的低频噪声淡出；这是为了让 `(-82,37)→(-82,38)` 的新增地形台阶从 `0.140587m` 降到 `≤0.14m`，没有改变空地中心、椭圆尺寸或路线坐标。
- 没有修改 `MAP/DN/STATE/EDGE`、角色、技能、战斗、音频、物理框架、阴影相机、树/岩石/碰撞体、构建配置或已删除技能。

**最终构建与哈希**

- `npm run build` 通过，构建 `Bn6g_D08`；入口 `dist/assets/index-Bn6g_D08.js`；预览 `http://127.0.0.1:5550/?sandbox` 返回 HTTP 200。
- `src/meadow/world.js` SHA-256：`D0A5C93DFFD4C4FE10C50C1AAB07D83EDB436E776AA3ADA168CE885DA4B56465`。
- `dist/index.html` SHA-256：`BAEB64903653FD93DF5142EA9C846F98B5CF7D9C8540E8DC262308F118152956`。
- `dist/assets/index-Bn6g_D08.js` SHA-256：`1B1A9C14B1B58F85324DFF839221A8AB56F7F55A94C95EC6E5457C49B1E18716`。

**地形结果**

- 主步道：`(-26,32.5) → (-38,33.5) → (-50,34.5) → (-62,35.5) → (-72,36.2) → (-80,36.8)`。
- 连接线：`(-18,31.4) → (-22,32.0) → (-26,32.5)`。
- 观景空地：中心 `(-83,40)`、椭圆 `6.5×4.4m`、旋转 `-45°`、可行走核心约 `4.4×3.0m`。
- 主路线 114 个约 `0.5m` 采样点：峰值新增抬升 `0.4646003884m`，起点 `0`、终点 `0.0218817415m`，沿路最大坡度 `0.0952760588`，低于 `0.14`。
- 新增地形相邻最大台阶 `0.1279758897m`，位置 `(-84,36)→(-84,37)`；低于验收线 `0.14m`。地形扫描 `finite=true`，最大既有地形坡度 `0.171555`；该数值包含旧地貌，不等于新增缓脊坡度。
- 空地中心当前高度约 `2.4572087642m`，旧基线 `2.1167239464m`，抬升约 `0.3404848178m`；空地包络最大新增抬升 `0.3767915779m`。核心高度范围 `0.0325814199m`。
- 空地核心 176 点坡度：平均 `0.0140424936`、P95 `0.0244841686`、最大 `0.0287635680`；P95 满足 `≤0.055`，没有固定平台或突兀台阶。
- 连接线路径最高 `0.9294117647`，草密度最大下降 `0.9333333333`；连接线高度差为 `0`。空心底路径 `<0.15`、草约 `0.839`，没有道路硬穿中心。

**保护区域与交互**

- 保护采样包括 PAD、LANES、YARD、现有主路径、溪流/水岸、C1、C3-A；高度差、路径值差、草值差、花值差全部为 `0`。
- ID38 树中心及周围安全采样高度差为 `0`；树对象、树干 parts、树冠和既有碰撞范围未改变。
- C1、C3-A 的专门采样高度差为 `0`；中央区域和外围未受影响采样高度差为 `0`。
- `tHeight` 与 `ground()` 最大高度量化误差 `0.0069364353m`，低于探针 `0.02m` 容差。
- 16 个路线/空地/连接线/C1/C3-A 行走采样点全部 `grounded=true`，脚底贴地误差为 `0`。
- 三处挖掘：`(-38,33.5)`、`(-62,35.5)`、`(-83,40)` 各改变 `560` 格；高度下降分别约 `0.833/0.690/0.754m`，`bare=1`，草花被裸地覆盖；物理瓦片计数分别 `82/68/79`，本轮 C3-B 峰值为 `82/2304`。
- 三处 `unbare(0)` 后高度、`dug=0`、`bare=0`、路径、草、花和物理瓦片全部恢复；瓦片最终回到 `[0,0,0]`。三处挖掘后脚底贴地误差均为 `0`。

**系统回归与性能**

- `_probe_c3b_impl.mjs`：`ok:true`，`28/28` checks 通过；`errors=[]`、`lab.errors=[]`；当前构建 `build Bn6g_D08`，基线构建 `build D45kkSfq`。
- `_probe_spell_regression.mjs`：19 个入口顺序正常，法术选择无错误，`finalErrors=[]`、`pageErrors=[]`。该探针按既有逻辑跳过 atomic 的鼠标选择，原子在 `_probe_map_expansion.mjs` 中单独触发并通过，`dug=-2.863m`、碎块 `226`。
- `_probe_map_expansion.mjs`：地图边界、物理地面、旧边界穿越、新边界夹取、原子落地与无页面错误全部通过。
- 实体树/灌木对象 `42`、`world.parts=272`、`colliders=48`；草实例 `[300000,420000]`，花种子 `[110000,110000]`；19 个法术列表与顺序未变。
- 单方向光仍为 `2048²`、阴影相机 `±120m`、`near=20`、`far=360`；近景 `262144` 顶点地形接收阴影，旧阴影链路未重写。
- headless 初始化墙钟约 `10.173s`，`world=1717ms`、`ruin=1939ms`、`staff=38ms`、`shaders=7ms`、首个可用帧累计 `6303ms`；高画质 120 个 `lab.step` 捕获约 `1077.9ms`，默认 smooth 约 `352.3ms`。这只是 headless sanity，不是真实 GPU 帧率。

**取证文件**

- 探针：`_probe_c3b_impl.mjs`。
- 数值：`_c3b_verify.json`、`_c3b_spell_regression.json`、`_c3b_map_regression.json`。
- 截图：`_verify_c3b_connector.png`、`_verify_c3b_route.png`、`_verify_c3b_clearing.png`、`_verify_c3b_dig.png`。右下角均显示 `build Bn6g_D08`；截图只作自动取证，不是用户实机验收。

**当前状态与剩余风险**

- C3-B 自动验证完成，预览服务保持运行，等待用户实机检查。未开始 C3-C。
- 需要实机观察的点：村道/PAD 接出是否自然、空地外缘低频噪声是否足够过渡、缓脊肩部是否有台阶感、ID38 树旁和溪流方向是否有遮挡/阴影断层、挖掘后的坑缘和草花过渡。
- 构建使用 `quality=high` headless 路径；默认 `auto` 关闭阴影的实机性能、2048 阴影边缘精度和长时间行走观感仍不能由 headless 探针替代。

### 16.32 C3C 西南林缘花甸只读调查（2026-12-04，构建 `Bn6g_D08`）

本轮只做只读调查、运行时采样和取证。没有修改生产源码、`src/meadow/world.js`、`dist`、地图常量、角色、技能、音频、物理或阴影配置，也没有执行生产构建。

**基线与实际代码核对**

- 可运行构建：`Bn6g_D08`；入口 `dist/assets/index-Bn6g_D08.js`；`http://127.0.0.1:5550/?sandbox` HTTP 200；5550 监听 PID `10944`。
- `src/meadow/world.js` SHA-256：`D0A5C93DFFD4C4FE10C50C1AAB07D83EDB436E776AA3ADA168CE885DA4B56465`。
- `dist/index.html` SHA-256：`BAEB64903653FD93DF5142EA9C846F98B5CF7D9C8540E8DC262308F118152956`。
- `dist/assets/index-Bn6g_D08.js` SHA-256：`1B1A9C14B1B58F85324DFF839221A8AB56F7F55A94C95EC6E5457C49B1E18716`。
- 相对 `D:\Codex++\backups\small-magic-c3b-pre-20261204-090659` 逐文件比较 `src/`，仍只检出 C3-B 已记录的 `src/meadow/world.js` 变化；没有新增、删除或改写其他生产源码。
- `src/meadow/world.js` 当前实码确认：C1 路线 `C1_TRAIL`、C1 空地 `C1_CLEARING`、`c1Ground()` 存在；C3-A 路线/连接线/空地 `C3_TRAIL/C3_CONNECTOR/C3_CLEARING`、`c3Ground()` 存在；C3-B 路线/连接线/空地与树保护 `C3B_*`、`c3bGround()/c3bLinkOpen()` 存在。C2 没有独立地图几何，它是覆盖全图的挖掘、复原、物理和地形完整性回归层。
- 当前运行时仍是实体树/灌木对象 `42`、`parts=272`、`colliders=48`；草实例 `[300000,420000]`，花种子 `[110000,110000]`；空闲物理瓦片 `[0,0,0]`。地图 `EDGE=116`、高度/地表纹理 `512×512`、状态 `256×1m`。

**候选比较**

`_probe_c3c_survey.mjs` 实际采样 13 条候选路线，按坡度、树木/水体/PAD/边界净距、空地平整度与候选连续性综合排序。关键结果：

| 候选 | 路线长 | 平均坡度 | P95 坡度 | 最大坡度 | 树净距 | 溪流距离 | 边界余量 |
|---|---:|---:|---:|---:|---:|---:|---:|
| C1 主步道西南弧线 | 20.577m | 0.0292 | 0.0513 | 0.0922 | 19.410m | 68.657m | 35.589m |
| C1 空地西缘缓降 | 27.568m | 0.0404 | 0.0704 | 0.1159 | 18.310m | 75.710m | 26.446m |
| C3-B 北向高草坡 | 37.434m | 0.0697 | 0.1114 | 0.1457 | 4.371m | 23.137m | 20.869m |
| C3-A 东北松林坡 | 42.499m | 0.0522 | 0.0751 | 0.0926 | 6.624m | 43.342m | 7.216m |
| C1 东南外缘坡肩 | 36.890m | 0.1093 | 0.2439 | 0.2850 | 38.514m | 50.794m | 9.473m |

推荐 C1 主步道西南侧，而不是 C3-B 正北或 C3-A 东侧外扩：

- C1 方案路线坡度最低，连接点是已验收 C1 主步道 `(40,-66)`，不需要重写 C1 高度。
- 路线周围 23m 内没有实体树或树干碰撞体，空地的最近树表面净距也有约 19.7m；取景不再像 C3-B 正北高草坡那样被近景树冠占满。
- 空地边界余量约 31m，远离 116m 活动边界；C3-A 东侧候选只有约 7m 余量，不适合继续压边。
- C3-B 北向高草坡的森林感更强，但路线最近树面仅 4.37m、空地边界余量 12.0m，最大既有坡度 0.1457，风险高于本阶段需要的安全扩建。

**推荐设计与实测**

- 区域名称：`西南林缘花甸`。
- 连接线：`(40,-66) → (38,-69) → (35,-72)`，起点落在 C1 已验收主步道；只做弱磨损密度接驳，高度贡献严格为 `0`。
- 新步道：`(35,-72) → (32,-76) → (29,-79)`。
- 观景空地：中心 `(24,-80)`，工作椭圆 `rx=6.5m/rz=4.4m`，转角 `+55°`。转角选 `+55°` 使步道终点天然落在椭圆边缘，实测边界比 `q=0.9811`，避免路面硬穿中心。
- 建议可行走核心约 `4.4×3.0m`，椭圆外缘继续使用两组低频噪声扰动，不切定高平台或硬边草圈。
- 路线总长 `17.091m`：连接线 `7.848m`、新步道 `9.243m`；37 个约 `0.5m` 采样点。
- 全路线高度 `3.523517..4.124019m`，净降 `0.427773m`；平均地面坡度 `0.076092`、P95 `0.125703`、最大 `0.135591`，沿路相邻最大坡度 `0.107825`。
- 新步道本身高度 `3.523517..3.818529m`，净降 `0.295012m`；平均坡度 `0.051332`、P95 `0.078143`、最大 `0.092923`。
- 路线局部凸起最大 `0.062718m`、凹地最大 `0.040683m`；没有发现突变坑、隐藏台阶或必须削平的坡坎。连接线最大值来自既有 C1 步道边缘，不是本轮新地形。
- 空地核心 81 点：平均高度 `3.484922m`、高度范围 `0.116835m`；平均坡度 `0.012054`、P95 `0.026316`、最大 `0.034444`；平面残差 RMS `0.018164m`、最大 `0.051480m`。
- 空地局部凸起 `0.013849m`、凹地 `0.015984m`；核心没有二值平台切边。
- 周围 `36×28m` 环境扫描仍可能包含既有坡度 `0.1541`、局部凸起 `0.1273m` 和凹地 `0.0759m`；施工只处理路线肩部与空地核心，不改写整片既有坡面。

**避让与保护**

- 路线最大径向约 `80.411m`，最小边界余量 `35.589m`；空地最大径向 `84.996m`，最小边界余量 `31.004m`。
- 路线最近实体树为松树 ID18 `(18,-55)`，树干表面净距 `23.352m`；空地最近树面净距 `19.710m`。没有新增树、碰撞体或树干物理块。
- 路线距溪流最近 `61.351m`、距主路径 `50.210m`、距最近建筑 PAD `83.860m`、距现有 LANES 约 `96.414m`。空地距溪流 `73.564m`、距主路径 `48.401m`、距最近 PAD `90.926m`。
- 路线到 C1 主步道起点距离为 `0`，这是唯一有意接驳；新步道与 C1 主路径其余部分、C1 空地边缘的最小距离分别约 `7.701m` 和 `15.076m`。空地核心到 C1 保护几何约 `14.915m`。
- 路线到 C3-A 最近 `79.831m`、到 C3-B 最近 `118.567m`；空地到 C3-A/C3-B 分别约 `91.485m/118.094m`，没有覆盖已验收区域。
- 路线和空地采样均不进入 PAD、LANES、YARD、GARDEN、溪流、池塘或水岸；没有需要保护的既有地形被施工高度吞入。
- C2 没有独立几何，空间避让不适用；施工后仍需执行 C2 相同的高度量化、挖掘、复原、时间倒流和物理脚底回归。

**系统接入方案**

- 只新增 `C3C_CONNECTOR/C3C_TRAIL/C3C_CLEARING` 与对应低频地面函数，并把高度贡献接到 `raw()`。
- `raw()` → `ground()` → `madeAt/heightData` → `tHeight` 继续是唯一基础地形链；不新建地形 Mesh、纹理或第二套高度图。
- `structures.js plan()` 继续采样 `ground()` 建立兜底物理地面；`ruin.relay()` 继续在 `dig/gash/unbare` 后重铺被改动的物理瓦片。
- `dig/gash` 继续写 `dugMap/bareMap/kindMap.bares`，`show()` 同步半浮点 `tHeight`；`unbare()` 逆序恢复高度、裸地、草花和物理 relay。
- `world.walk()` 继续返回当前地面高度；现有角色脚底误差验收线为 `0`，不能另做 C3-C 专用移动高度。
- 连接线的 `pathAt/grassAt/flowerAt` 必须先保留 C1 原值，只在开放草甸区域叠加弱路径，不能重新铺 C1 路面。

**高度、密度与草花过渡**

- 连接线高度贡献严格 `0`。新步道建议最大低频抬升 `0.16～0.22m`，两侧回草肩 `3～6m`，首尾各 `6～8m` 淡出。
- 空地建议 `0.18～0.24m` 低频缓冠，再叠 `±0.04m` 的非周期起伏；工作椭圆外缘用 `1.28～1.45` 归一化淡出，并在椭圆外约 `6～8m` 归零。
- 不使用固定高度平面、锥形土台、硬质路缘或独立草圈；所有新增高度在距 `HOME` 约 116m 前平滑归零。
- 新步道当前 `pathAt=0`、`grassAt=1`、花密度约 `0.0667`。建议路面核心半宽约 `1.5～1.9m`，路径值约 `0.82～0.93`，草降到约 `0.06～0.12`，花接近 `0`，肩部在约 `3.5～6m` 内自然回升。
- 空地核心当前 `pathAt=0`、`grassAt=1`、花密度平均 `0.2471`、裸地 `0`。建议花密度降低约 `55%～65%`、草密度只降低约 `12%～18%`，不完全铺裸地。
- 草实例仍保持 `300000+420000`，花种子仍保持 `110000×2`；不新增 draw call、草花纹理会话或独立阴影相机。

**性能与风险**

- 当前 headless 初始化墙钟约 `10.178s`：`start=381ms`、`world=1661ms`、`ruin=1896ms`、`staff=37ms`、`shaders=7ms`、首个可用帧累计 `6068ms`。这不是实机 GPU 帧率。
- 新地形只在现有 `raw()` 内增加一条固定折线距离、一个椭圆和少量噪声采样；地形网格仍为 `262144` 顶点、单方向光仍为 `2048²/±120m/near=20/far=360`。
- 预计主要新增开销是 512² 高度贴图初始化的少量数学计算，不新增树、岩石、碰撞体、草花实例或物理瓦片。施工后应比较三次 headless `world` 阶段，建议中位数不超过基线 `+15%` 或 `+250ms`。
- 最高风险是连接线前端落在 C1 已验收路径：必须在写出前保存原 `pathAt/grassAt/flowerAt` 与保护采样，只叠加开放区域的弱连接。
- 第二风险是 `+55°` 空地边缘与道路端点的衔接是否自然；自动检查之外仍需截图和用户实机走查。

**建议修改范围**

- 生产源码原则上只修改 `src/meadow/world.js`。
- 不修改 `MAP/DN/STATE/EDGE`、`src/air.js`、`src/grass.js`、`src/player.js`、`src/structures.js`、`src/ruin.js`、技能、角色、音频、构建配置或实体树系统。
- 施工前先建立完整备份并记录关键文件 SHA-256；施工后新增独立探针和 JSON/截图，不改用旧 C1/C2/C3-A/C3-B 探针冒充 C3-C 新验证。

**自动验收标准**

- 页面构建号、HTTP 200、控制台和 `lab.errors` 为空。
- 路线 0.5m 采样有限、连续；沿路相邻坡度 `≤0.14`，局部高差无单点尖峰；新步道 P95 建议 `≤0.10`。
- 空地核心 P95 坡度 `≤0.055`、最大坡度 `≤0.08`；边缘密度必须连续衰减。
- C1/C2/C3-A/C3-B、PAD、LANES、YARD、GARDEN、主路径、溪流、池塘和水岸保护采样的高度/路径/草/花差必须为 `0`；连接线高度贡献为 `0`。
- `tHeight` 与 `ground()` 量化误差应低于现有 `0.02m` 容差；至少 16 个行走采样点 `grounded=true` 且脚底误差 `0`。
- 在新步道至少 2 点、空地中心至少 1 点执行挖掘/复原：`dugMap/bareMap/kindMap/tHeight`、草花、裸地和物理瓦片必须完整恢复，瓦片回到 `[0,0,0]`；时间倒流继续复用现有门禁测试。
- 实体树/灌木保持 `42`、`parts=272`、`colliders=48`；草花实例数不变；19 个法术入口顺序与选择不回归。
- 单方向光阴影配置、近景地形 `receiveShadow`、物理兜底地面和地图边界不变。
- 自动探针通过和截图只作证据；最终仍需用户实机检查路面接出、空地边缘、阴影和实际帧率。

**本轮证据**

- 候选探针：`_probe_c3c_survey.mjs`；候选数据：`_c3c_survey.json`；候选证据哈希：`BE62D47710AE1FD750A55318E647516156EC5AC8AC60BAADDC2E60DE061EDA08`、`A42C40E13DEC88C00DF2303EA0EC513F484EB3A1C259783DD7AB71996CEB9D51`。
- 最终设计探针：`_probe_c3c_design.mjs`；设计数据：`_c3c_design.json`；设计证据哈希：`3BDB709787D6A984832428014815B78F9AE3F8586C2D3BC464ED9D25B4ADE223`、`01E73E61A062834AEEED746FDFB175233853C6A3F82AA7B07EC1DB64D99BEFEB`。
- 截图：`_verify_c3c_survey_route.png`、`_verify_c3c_survey_approach.png`、`_verify_c3c_survey_clearing.png`；右下角均为 `build Bn6g_D08`。
- 截图哈希：`06048D4BCCBDBBFD5E45D69520AD99FD9FDB19BF25B8967B7D1886E6845552CD`、`34734DCB8BD776D88E5AA186E89F6A5D091E5BBF41B68B5DCA5F11A3CCBEE697`、`108817C69D57B9832838A8EA367EA00D3932E49502D80CA1089FC3A101C1BC07`。
- 源码/构建未变证据：`src/meadow/world.js`、`dist/index.html`、`dist/assets/index-Bn6g_D08.js` 的文件时间仍停在 C3-B 构建阶段，SHA-256 与 §16.31 完全一致；本轮只新增根目录 `_c3c_*` 探针/数据和 `_verify_c3c_*` 截图，并更新两份交接文档。

**当前状态**

- 历史状态（已被 §16.33 覆盖）：C3-C 当时只完成只读调查，尚未开始施工。
- 当时 5550 预览保持运行，构建为 `Bn6g_D08`。
- 当时下一步是等待审核批准；后续施工与自动验证结果见 §16.33。

### 16.33 C3C 西南林缘花甸施工与自动验证（2026-12-04，构建 `C5KyJOD8`）

本节覆盖 §16.32 的“只读调查，等待审核”状态。C3-C 已按用户批准范围完成生产源码、构建、自动探针和截图取证；当前只等待用户实机验收，不开始 C3-D。

**基线与备份**

- 施工前核对：构建 `Bn6g_D08`、入口 `dist/assets/index-Bn6g_D08.js`；`src/meadow/world.js` `D0A5C93DFFD4C4FE10C50C1AAB07D83EDB436E776AA3ADA168CE885DA4B56465`，`dist/index.html` `BAEB64903653FD93DF5142EA9C846F98B5CF7D9C8540E8DC262308F118152956`，入口 JS `1B1A9C14B1B58F85324DFF839221A8AB56F7F55A94C95EC6E5457C49B1E18716`，均与 C3-B 最终记录一致。
- 完整施工前备份：`D:\Codex++\backups\small-magic-c3c-pre-20261204-111751`。
- 备份规模：`2370` 个文件、`486,522,906` 字节；逐文件清单 `_BACKUP_SHA256.csv`，清单 SHA-256 `F87F2BFE6FFF7E61A7D81FE543CBA32D67A603414EC90458B88FC504799E75D5`。
- 备份摘要：`_BACKUP_SUMMARY.json` 的 `robocopyExitCode=1` 表示有文件被复制，不是失败；关键源文件备份哈希已核对。

**生产改动**

- 生产源码只修改 `src/meadow/world.js`；相对施工前备份为 `54` 行新增、`3` 行替换。对 `src/` 共 58 个文件逐文件 SHA-256 比较，只检出 `meadow/world.js` 变化，没有新增、删除或改写其他生产源码。
- 新增常量 `C3C_TRAIL`、`C3C_CLEARING`、`C3C_CONNECTOR` 和距离函数 `nearC3CTrail/nearC3CConnector`。
- 新增 `c3cClearing()`、`c3cGround()`、`c3cLinkOpen()`；`raw()` 只增加 `h += c3cGround(...)`，高度继续自动进入 `ground()`、`madeAt/heightData`、`tHeight`、`structures.js plan()` 和既有 `ruin.relay()`。
- `kindMap` 复用现有 `kindMap.r/a/b`：连接线只做弱磨损且高度为 `0`，新步道写入路径与低草花，空地降低花密度并轻度降低草密度，不新增草花实例。
- 为避免全图性能负担，`c3cGround()` 和 C3-C 密度计算限制在 `x=4..50, z=-96..-58`；区外继续走原有逻辑。
- 没有修改 `MAP/DN/STATE/EDGE`、角色、技能、战斗、音频、物理框架、阴影相机、树/岩石/碰撞体、构建配置或已删除技能。

**最终构建与哈希**

- `npm run build` 通过，构建 `C5KyJOD8`；入口 `dist/assets/index-C5KyJOD8.js`；预览 `http://127.0.0.1:5550/?sandbox` 返回 HTTP 200。
- `src/meadow/world.js` SHA-256：`8FC2CBDD2C31ACBDA36352238F6769EB1988A3BCBD630430893B2C853E7374DC`。
- `dist/index.html` SHA-256：`C2BFDFEBF8C82FC6652D943658F532B815EAAB2593E99CF09A4CB0BF74B74A57`。
- `dist/assets/index-C5KyJOD8.js` SHA-256：`3062B18A9EAB3E86D4D3A0E80BBCD8125D9CF0CC88764A3359CE819BFFA99B4D`。

**地形结果**

- 连接线：`(40,-66) → (38,-69) → (35,-72)`，直接接 C1 已验收主步道；高度贡献严格 `0`。
- 新步道：`(35,-72) → (32,-76) → (29,-79)`。
- 观景空地：中心 `(24,-80)`、椭圆 `6.5×4.4m`、旋转 `+55°`、核心约 `4.4×3.0m`。
- 路线总长 `17.090833m`，连接线 `7.848192m`、新步道 `9.242641m`；37 个约 `0.5m` 采样点，高度 `3.658962..4.124019m`，时间地面净变化 `-0.292328m`，平均坡度 `0.079957`、P95 `0.125703`、最大 `0.135591`，沿路相邻最大 `0.107825`，满足 `≤0.14`。
- 新步道最大新增抬升 `0.1628722063m`，起点新增 `0`、终点新增 `0.1354452524m`；新增地形最大相邻台阶 `0.0778488065m`，低于 `0.14m`。
- 空地核心 176 点新增抬升 `0.1676795603..0.2124210553m`，核心高度范围 `0.0410090150m`；核心坡度 P95 `0.0337501637`、最大 `0.0402396689`，满足 P95 `≤0.055`、最大 `≤0.08`。
- 整体花甸坡度 P95 `0.039790`、最大 `0.052093`；步道端点椭圆边界值 `0.981097`，没有路面硬穿空地中心。
- 连接线内部最大草密度下降 `0.2431372549`；共享端点路径值 `0.8980392157`、草密度下降 `0.9019607843`。空地核心花密度平均下降 `59.82%`、草密度平均下降 `15.42%`，裸地保持 `0`。

**保护区域与交互**

- PAD、LANES、YARD、GARDEN、WAY、溪流、池塘、水岸、C1、C3-A、C3-B 的高度差、路径差、草差、花差全部为 `0`。
- ID38 树附近高度差为 `0`；非工作区中心与外围采样高度差为 `0`；树对象、树干 parts、树冠和既有碰撞范围未改变。
- `tHeight` 与 `ground()` 最大高度量化误差 `0.0069364353m`，低于 `0.02m` 容差；23 个行走采样全部 `grounded=true`，脚底误差为 `0`。
- 挖掘点 `(33.5,-74)`、`(29,-79)`、`(24,-80)` 各改变 `560` 格，物理瓦片分别为 `91/67/76`；三处及 `R` 恢复后，高度、`dugMap`、`bareMap`、`kindMap`、`tHeight`、草花和物理瓦片全部恢复，最终回到 `[0,0,0]`。
- 时间倒流完整恢复并最终 `phase=idle`；C2 兼容压力探针峰值 `556/2304`，复原后清零。

**系统回归与性能**

- 实体树/灌木对象 `42`、`world.parts=272`、`colliders=48`；草实例 `[300000,420000]`，花种子 `[110000,110000]`。
- 19 个法术入口顺序和选择回归通过；原子在地图回归中触发并通过，`dug=-2.863m`、`fallen=226`。
- 单方向光仍为 `2048²`、阴影相机 `±120m`、`near=20`、`far=360`；近景 `262144` 顶点地形继续 `receiveShadow=true`。
- 性能基线 world 三次 `2001/1831/1768ms`，中位数 `1831ms`；最终三次 `1683/1661/1670ms`，中位数 `1670ms`；更严格上限 `2081ms`，通过。
- 高画质 `120` 个 `lab.step` 捕获约 `1244ms`，默认 smooth 约 `414ms`。这些只是 headless 捕获数据，不是 GPU 玩家帧率。

**自动验证与证据**

- `_probe_c3c_impl.mjs`：`ok:true`，32/32 检查通过，`errors=[]`、`lab.errors=[]`。
- `_probe_c3c_metrics.mjs`：`ok:true`；`_probe_c3c_perf.mjs`：baseline/current 均 `ok:true`。
- `_probe_spell_regression.mjs`：19 个入口可加载/选中，`pageErrors=[]`、`finalErrors=[]`。
- `_probe_map_expansion.mjs`：边界、物理覆盖、原子回归全部通过，`pageErrors=[]`。
- `_probe_c2_terrain_integrity.mjs`：20/20 检查通过，`maxOutsideDiff=0`。
- 数值证据：`_c3c_impl_verify.json`、`_c3c_metrics.json`、`_c3c_perf_baseline.json`、`_c3c_perf_after.json`、`_c3c_spell_regression.json`、`_c3c_map_regression.json`、`_c3c_c2_terrain_regression.json`。
- 截图证据：`_verify_c3c_connector.png`、`_verify_c3c_route.png`、`_verify_c3c_clearing.png`、`_verify_c3c_dig.png`；右下角均为 `build C5KyJOD8`，仅作自动取证，不是用户实机验收。

**当前状态与剩余风险**

- C3-C 自动验证完成，5550 预览保持 HTTP 200，等待用户实机检查；未开始 C3-D。
- 需要实机观察：C1 步道接出是否自然、连接线弱磨损是否够轻、新步道路面/草肩过渡、空地椭圆外缘、缓冠起伏、阴影断层和实际帧率。
- 默认 `auto` 质量档关闭阴影；高画质下 2048 阴影边缘精度和长时间行走观感仍不能由 headless 探针替代。
