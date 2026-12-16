# 二改说明（在原作者代码上改的）

原仓库：https://git.patch.gg/blendi/small-magic
改动只碰了两个文件，其余一行没动。

## 新法术：陨石 Meteor

| | |
|---|---|
| 按键 | `=`（法术栏第 12 格，排在 Zenith 后面） |
| 做法 | 按住蓄力，准星指着的地上会画出符圈；松手，一块烧着的石头从天上砸下来 |
| 落点 | 准星处，最近不低于 36 m 外（自己在天上飞，不从法杖出来） |
| 本体 | 不是一颗火球：二十面体按 3D 噪声推成的不规则石头（半径 1.9–3.4 m），自写光照，只有一部分裂缝在烧 |
| 落地前 | 最后 0.95 秒里，地面震 **五下**（镜头抖 + 落点起土 + 草波），一下比一下近 |
| 威力 | 蓄满等效于一颗大火球：砸出真坑（`world.dig`）、炸碎建筑（`ruin.blast`）、点着草地、震屏、留下火 |

## 改了什么

**`src/spells.js`**
1. `SPELLS` 数组末尾加一条（`key: 'meteor'`），法术栏、按键盘、名字显示都是自动的。
2. 新增 `throwMeteor(charge, hit)`：算落点、从 54 m 高处生成一颗带 `meteor: true` 标记的 bolt，速度 46+14×蓄力。
3. 蓄力分支里加了 `meteor` 的火苗 + 地面符印（`uSeal`），跟 Fire 一样走 `!spell.pour` 这条路。
4. 松手分支：`throwFire / throwMeteor / throwWind` 三选一。
5. 新增 `makeMeteor(rad)`：`IcosahedronGeometry` + 顶点噪声位移 + `cells3` 裂缝发光的 ShaderMaterial，
   跟着 bolt 飞、自转、把 `flash` 当成自己的灯照在地上；落地时碎裂成渣并销毁。
6. bolt 落地判定里加了陨石专属处理：`world.dig(x, z, 2.8+2.4*big, 1.2+1.0*big)` 挖坑，再甩一圈土块。
   （原版只有 Explosion/Singularity 会挖地，火球只烧不挖，所以陨石得自己加。）

**`src/hud.js`**
加了 `EMBLEMS.meteor`：一颗带缺角的石头 + 三条来路 + 一簇火。
原版前 9 个法术用画好的 `public/ui/N.webp`，第 10 个起回落到这里的线描图标，所以不用做图。

## 怎么跑

```bash
npm install
npm run build
npm run serve      # http://127.0.0.1:5550
```

## 注意

- 这个仓库里没有 `public/people/wizard.glb`（见 MISSING_ASSETS.md），所以**决斗模式进不去**，跑起来是沙盒；
  要决斗得自己放一个 Mixamo 的 glb 进去。
- 音频同样缺失，静音。
- 授权：原版是 Patch licence（可以在 Patch 上 remix 并署名，不能搬出 Patch）。自己本地玩没问题；
  要发出去得发到 patch.gg 上并署名原作者。

## 第二个新法术：符阵 Sigil

| | |
|---|---|
| 按键 | `[`（法术栏第 13 格） |
| 画符 | 按住左键，地上把符一圈一圈画出来（0.45 s 一重，共三重），每画好一重响一声"刻符"（借原版 `seal()`） |
| 发动 | 三重画满再松手；松早了就散（一声很轻的倒放 glint） |
| 释放 | 符圈六等分各立一根火柱（每根间隔 0.085 s，从低到高），最后中心那一下最重 |
| 地面 | 每根都 `world.dig` 挖一下、`ruin.blast` 崩石头、`fire.ignite` 点火 |

### 音效怎么做的（都在 `src/sound.js` 的 `cue()` 里）
- `sigilWrite` → 直接调原版的 `seal(i)`：一圈一次，越往后越大。
- `sigilStrike` → 新写的：一声白噪声过 highpass 的"裂"，加一条 130→40 Hz 的正弦下滑（`tanh` 削过），
  音高每根 +8.5%，左右声道交替摆；再叠一层 `rockbreak` 的石裂声。
- `sigilBurst` → 直接调原版的 `impact(place)`：**跟 Explosion 释放时同一套低频**（86→30 Hz、52→24 Hz、
  锯齿咆哮、地鸣、余烬），所以最后那一下的爽感和第五个法术是同一个来源。

（符阵补充：三重符圈是**立在空中的圆盘**，一层比一层高、都正对镜头转，学的是 Explosion 那种"一圈一圈叠上去"的样子；
画满三重松手，符圈往下收进地里，同时六根火柱依次炸起来，中心最后一下。）

## 声音架构（01:20 重建）
`sound.js` 中途被几轮补丁切坏过（cue 函数开头被切掉，导致语法错误）。已 `git checkout` 恢复原版后重放。
现在的原子法术**照抄爆炸的声音架构**：
- `heard('atomicGatherStart')` → `atomicBegin()`：起一层长音（锯齿低鸣 + 上行音 + 嘶声 + 粉噪 + 高频闪）
- `heard('atomicGather', {charge})` → `atomicChargeSnd(c)`：**每帧**按蓄力度推 detune/滤波/增益/节拍，
  所以蓄力声跟着游戏走，不会和释放错位（帧率低也不会）
- 蓄满 2.0s 自动发动 → `heard('atomicFire')` → `atomicStop()` + `impact()`（爆炸全套）+ 两记远雷
- 提前松手 → `heard('atomicCancel')` → 蓄力声掐掉，什么都不出
- 冷却 2.5s（跟爆炸一致）

## 原子法术（I AM ATOMIC）最终形态
- 按住：光收进杖尖，**天用原版自己的 `world.eclipse()` 压成暗红黄昏**（地平线留火光和金色芒，和 Gather 落地同一套），
  三重白环往里收，蓄力音（长音 + 逐渐加快的鼓点）跟着蓄力度爬升
- 2.0 秒蓄满 → 自动收尾：符圈往下收，一颗白弹坠向落点（拖白尾），落点前 0.12 秒蓄力层全收干净只留一条下滑细音
- 落地：`dig(42, 9.5)` 连算 24 次（一次挖满，不分帧）+ `ruin.blast(30)` + 字幕 I AM ATOMIC + `atomicFire`
  （`impact()` 全套 + 两记远雷）+ 冷却 2.5 秒
- 提前松手：只散掉，什么都不出；松开按键才能再蓄
- 调试：`lab.spells.__atomic` 能读到 {on, t, cd, phase, done, down}

## 待办：与 pmar 修改版（芙莉莲+咒术回战法术 v1.2.2，闭源）合并
- 它的成品包已下载分析：本目录 `_pmar_bundle.js`（压缩版 1.8MB）与 `_pmar_pretty.js`（格式化还原 66252 行，可读）
- 内容：11 法术表（Earth/防御魔法/天空支配/领域展开/Zoltraak/Blue/Red/Time/Cleave/Hollow Purple/Colossus）
  + AI 训练决斗（rival mage，N 键召唤）
- 关键位置（_pmar_pretty.js 行号）：法术表 42141；其 createSpells（yC）42216 起数百行；
  各法术模块在 __commonJS 包装器内（zoltraak 内部码 ~57880、gojo ~59726、barrier ~61303、lattice ~63575、
  领域展开 Shrine ~65986）；声音 cue 在压缩版 1330660 一带；EMBLEMS 新增 47758
- 合并计划：先 Zoltraak（画符圈→排队连射），再 Hollow Purple，再领域展开；保留我们的原子/陨石/符阵
- 渠道备选：找 pmar 要源码（patch.gg/chat），或请他转公开

## 明天的计划（用户拍板）
1. 汉化：界面/法术名/按键说明全中文（文本在 src/main.js 的 keys 说明、hud.js 的法术名、index.html 的提示行）
2. 性能优化：大范围 dig 的单帧开销、粒子峰值（蓄力 500+/发）、音效节点数（atomicBegin ~30 个振荡器）
3. 咒术移植：pmar 模块原样搬（位置见上文），Zoltraak 先行
已完成（今晚）：原子法术全链路（含 eclipse 黄昏、白弹坠落演出、无耳鸣版 impact）、
  修了 TDZ/挖坑分帧/高频层不停/serve 崩溃四个 bug；pmar 侦察资料在 _pmar_pretty.js
