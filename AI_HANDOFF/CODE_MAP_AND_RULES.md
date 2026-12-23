# 代码地图与改动规则

## 最常用的源码

| 路径 | 作用 |
| --- | --- |
| `src/main.js` | 场景、时钟、加载、画质、`window.lab`、顶层模块装配 |
| `src/spells.js` | 24 法术表、按键、选择、蓄力/释放和每帧接线 |
| `src/meadow/world.js` | 地形高度、路径、草花密度、C1/C3 区域、挖掘接口、天空星河与昼夜平滑大气系统（`L` 键） |
| `src/structures.js` | 村庄、建筑、物理地面和外围地表覆盖 |
| `src/player.js` | 行走、边界夹取、脚底贴地与沙盒无限空中跳跃 |
| `src/ruin.js` | 建筑、树木、地形破坏和物理联动 |
| `src/sound.js` | 全部声音和音频自愈链路 |
| `src/staff.js`, `src/hand-rig.js`, `src/hands.js` | 法杖、手部骨架和第一/第三人称姿态 |
| `src/blue.js` | 苍的引力、吸收和释放状态机 |
| `src/red.js` | 赫的蓄力、排斥、飞行和返回状态机 |
| `src/purple.js` | 虚式茈的蓝红融合、穿透飞行和终点爆发 |
| `src/domain.js` | 双形态重做「领域展开」（`G` 键）：左键宿傩 3D 伏魔御厨子神龛/鸟居/斩击风暴/灶·开 + 右键五条悟无量空处星渊奇点/全场冻结/空间震碎 |
| `src/theworld.js` | 替身·世界、时停和出拳 |
| `src/atomic.js` | 《影之实力者》原版「I... AM... ATOMIC.」（`]` 键）：3D 暗影史莱姆黑刃、球形魔圈笼、三段低语真空静默、78m 蓝紫核光穹顶与 140m 贯天光柱 |
| `src/skyJudgment.js` | 符阵「万符天罚大阵」（`[` 键）：9 重 92 米交错巨阵、24 张凌空浮符、剑指凌空画符金光笔迹与 11 米天罚光柱 |
| `src/kirin.js` | 佐助「麒麟」雷云、体积闪电丝带、雷兽雕塑与连环雷爆破坏 |
| `src/shinra.js` | 佩恩「神罗天征 / 超·神罗天征」浮空、轮回眼涟漪、球形折光斥力穹顶与逐圈碾压破坏 |
| `src/babylon.js` | 吉尔伽美什「王之财宝」22 道金色空间涟漪门万剑弹幕与右键「乖离剑·Ea」暗红空间撕裂炮 |
| `src/jce.js` | 维吉尔「次元斩·绝」46 道立体空间斩网、24 块浮空碎镜与收刀「咔哒」延迟集体崩解 |
| `src/susanoo.js` | 佐助「完全体·须佐能乎 + 因陀罗之矢」13.5 米紫色查克拉天狗武神、自由行走/振翅翱翔、三段 15 米巨刃紫炎斩波与右键 38 米雷球爆破 |

## 地图改动的硬约束

- 新地形必须进入 `raw()` / `ground()` / `tHeight` 的既有链路。
- 不新增独立地形 Mesh、第二套物理地面或独立阴影相机。
- 不随意改 `MAP`、`DN`、`STATE`、`EDGE`。
- 不重写已验收的 C1、C2、C3-A、C3-B 高度和密度。
- 不把连接线当新的高度源；既有道路、PAD、车道、主路、水体和水岸应保持原值。
- 不突破实体树 `PW=512` 部件容量和 `64x1` 树状态贴图容量。
- 不把远景叶笔刷直接改成实体树。

## 法术和角色改动规则

- 长按技能要有完整的按下、蓄力、释放、取消、结束和重置路径。
- 第一和第三人称锚点可能不同，不能只调一个视角。
- 苍表示吸引、向内、空间凹陷；赫表示排斥、向外、爆炸。两者不能调成同一种手感。
- 对具体视觉问题先做最小修复或对比截图，不要用“代码就是这样”反驳用户。
- 不删除现有模块来“简化”状态机。

## 音频规则

- 不改 `src/sound.js` 的守门人 Worklet、`watchdog` 和 `send()` 防护。
- 自动测声音时不要加 `--autoplay-policy=no-user-gesture-required`。
- 自动音频探针通过后仍需用户实际播放确认。

## 调试入口

常用 URL：

| URL | 作用 |
| --- | --- |
| `?sandbox` | 直接进入沙盒 |
| `?capture` | 关闭实时时钟，用 `window.lab.step(dt, n)` 推帧 |
| `?quality=high` | 高画质 |
| `?quality=balanced` | 平衡画质 |
| `?quality=low` | 低画质 |
| `?colossus` | 打开未完成的巨人入口 |

常用浏览器 API：

```js
window.lab.ready
window.lab.spells.keys()
window.lab.spells.select(i)
window.lab.step(1 / 60, 60)
window.lab.teleport(x, z, fx, fz)
window.lab.errors
window.lab.quality
window.lab.night
window.lab.toggleNight()
window.lab.setNight(true, false)
```

## 改动顺序

1. 先读 `CURRENT_TASK.md` 和当前源码。
2. 只改用户当前要求对应的最小模块。
3. `npm run build`。
4. 运行对应探针并记录 JSON。
5. 需要视觉判断时生成截图并亲自查看。
6. 更新 `CURRENT_TASK.md` 与 `CODEX_HANDOFF.md`。
7. 及时 `git add`、`git commit` 并 `git push` 更新 git 仓库（`origin/main`）。
8. 向用户汇报真实结果，等待确认。

