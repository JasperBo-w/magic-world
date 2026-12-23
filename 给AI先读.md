# 给接手 AI：先读这里

你已经被直接放入项目目录：

```text
D:\SmallMagic-Handoff-20261207
```

不要先扫描几百个历史文件，按下面顺序读：

1. `START_HERE.md`
2. `CURRENT_TASK.md`
3. `CODEX_HANDOFF.md`
4. `AI_HANDOFF\PROJECT_STATUS.md`
5. `AI_HANDOFF\CODE_MAP_AND_RULES.md`
6. `AI_HANDOFF\BUILD_TEST_DEPLOY.md`

先按 [当前行动](./CURRENT_TASK.md#当前行动) 定位本阶段。涉及 NPC 时读[角色复用计划](./AI_HANDOFF/NPC_ROADMAP.md)。按 AGENTS.md 维护断点。

## 历史快照（仅供查证）

- 游戏：Small Magic remix
- 技术栈：three.js `0.186.1` + Vite `8.3.5`
- 当时构建：`C6wUkzwX`
- 当前预览：`http://127.0.0.1:5551/?sandbox`
- 正常法术入口：24 个（含原版还原《影之实力者》`]` 原子、升级 `[` 符阵、双形态 `G` 领域展开及 `K` 麒麟、`X` 神罗天征、`Z` 王之财宝、`J` 次元斩·绝、`U` 须佐能乎）
- 当时阶段：Nocturne 手部和动作已更新，待实机验收。
- 前序阶段：苍、赫、虚式·茈重做，待实机验收。
- 前序阶段：完成「原子」（`]` 键）《想要成为影之实力者》原版 **I... AM... ATOMIC.** 动画级还原重做（3D 暗影史莱姆黑刃魔剑蓄力高举并直插震心、12 环立体蓝紫球形魔圈笼、三段逐词低语「I...」外扩声纳 →「I AM...」全域收束 →「ATOMIC.」0.38s 绝对真空静默与横屏蓝紫耀斑、标志性金属铜管低音轰鸣、78 米半透明蓝紫核光穹顶吞没山谷 + 140 米贯天光柱 + 3 道破云光环与 973 块建筑毁灭），与符阵、双形态领域展开、须佐能乎、王之财宝 3D 直瞄、右键防返回、无限跳/连按冲刺、次元斩·绝、星河夜空、神罗天征、麒麟及 C3-C 一并等待用户实机验收
- C3-D：未开始，用户明确批准前不要做

## 第一次回复前必须做

1. 对照 `CURRENT_TASK.md` 核对 `dist/index.html` 的真实入口。
2. 核对 `src/` 和 `CURRENT_TASK.md` 一致。
3. 确认本地预览 `http://127.0.0.1:5551/?sandbox` 返回 HTTP 200。
4. 复述已完成、未完成和不要重做的内容。
5. 用户已明确要求继续时，只做「当前行动」指定的阶段，完成后等确认。

## 绝对不要

- 不要重做已验收的 C1、C2、C3-A、C3-B。
- 不要自行开始 C3-D。
- 不要恢复卓特拉客或守护结界。
- 不要改 `src\sound.js` 的守门人 Worklet、`watchdog`、`send()` 防护。
- 不要把自动探针或截图写成用户实机验收。
- 每次完成构建并验证后，及时 commit 并 push 到 git 仓库（`origin/main`）；未经用户明确要求不发布线上（`jasperbo.top`）。

