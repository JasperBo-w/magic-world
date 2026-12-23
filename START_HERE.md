# Small Magic 交接副本

这里是 `D:\Codex++\游戏开发` 在 **2026-12-07** 的独立交接副本。原工程没有移动，也没有删除。

如果你的 AI 工具支持直接选择工作目录，选择：

```text
D:\SmallMagic-Handoff-20261207
```

根目录的 `AI_START_HERE.md` 和 `给AI先读.md` 是专门给其他 AI 的最短入口。

## 当前任务

打开 [当前行动](./CURRENT_TASK.md#当前行动) 查看最新进度与下一步。主线看[玩法总路线](./AI_HANDOFF/GAMEPLAY_ROADMAP.md)，人物资产和日常看[角色复用计划](./AI_HANDOFF/NPC_ROADMAP.md)。接续与回写规则见 [AGENTS.md](./AGENTS.md)。

## 历史快照（2026-12-17）

| 项目 | 当前值 |
| --- | --- |
| 工作目录 | `D:\SmallMagic-Handoff-20261207` |
| 当时构建 | `kIR3XqTe` |
| 构建入口 | `dist/assets/index-kIR3XqTe.js` |
| 本地预览 | `http://127.0.0.1:5551/?sandbox` |
| 当前法术数 | 29（含原版还原 `]` 原子、升级 `[` 符阵、双形态 `G` 领域展开及 `K` 麒麟、`X` 神罗天征、`Z` 王之财宝、`J` 次元斩·绝、`U` 须佐能乎） |
| 当前源码文件 | 88 |
| 默认画质 | `auto`，优先流畅并自动降档 |
| 当前地图 | 可探索半径 168 米，E 第 9 站为东岭风车坡 |
| 当时阶段 | 东岭风车坡及城塞至北谷的山路，待实机验收 |
| 前序阶段 | 苍、赫、虚式·茈重做，等待实机验收 |
| 前序阶段 | 「原子」（`]` 键）《影之实力者》原版 I AM ATOMIC 重做已完成并验证，与符阵升级（`[`）、双形态领域展开（`G`）、须佐能乎（`U`）、王之财宝 3D 直瞄（`Z`）、右键防返回、无限跳/连按冲刺、次元斩·绝（`J`）、星河夜空（`L`）、神罗天征（`X`）、麒麟（`K`）及 C3-C 一并等待用户实机验收 |

## 新 AI 的最短接手流程

1. 读 `CURRENT_TASK.md`，把它当作最新断点。
2. 读 `AI_HANDOFF/PROJECT_STATUS.md`，了解已完成、未完成和已知限制。
3. 读 `AI_HANDOFF/CODE_MAP_AND_RULES.md`，避免改错模块或重做旧功能。
4. 读 `AI_HANDOFF/BUILD_TEST_DEPLOY.md`，按其中命令构建和验证。
5. 打开源码和 `dist/index.html` 复核构建号，不要只信文档。

需要直接发给其他 AI 的接手话术在 `AI_HANDOFF/PROMPT_FOR_NEXT_AI.md`。

## 立即运行

```powershell
cd D:\SmallMagic-Handoff-20261207
node tools\serve.mjs dist 5551
```

浏览器打开：

```text
http://127.0.0.1:5551/?sandbox
```

重新构建：

```powershell
cd D:\SmallMagic-Handoff-20261207
npm run build
```

## 旧版地图与法术待验收项（不自动启动）

复查该版时打开 http://127.0.0.1:5551/?sandbox 按 E 到第 9 站检查风车坡、环线和观景山脊，V 切换视角。另待检查 C 苍、N 赫、B 虚式·茈的蓄力、发射和双视角。另待用户实机检查 C3-C 的西南林缘花甸：C1 步道接出是否自然、新步道路面和草肩过渡、观景空地边缘、缓冠起伏、阴影和实际帧率。用户确认前不自行开始 C3-D。

如果用户给出具体问题，只改问题对应的最小范围。C3-C 的预期生产改动集中在 `src/meadow/world.js`，不能顺手重写 C1、C2、C3-A 或 C3-B。

## 重要边界

- 自动探针、JSON 数据和截图只是取证，不等于用户实机验收。
- `jasperbo.top` 于 2026-12-17 发布了 `kIR3XqTe`，见 [发布记录](./AI_HANDOFF/BUILD_TEST_DEPLOY.md)。后续未经用户要求不要发布。
- Git 仓库为 JasperBo-w/magic-world，使用 main 分支。旧构建与历史验收状态见 CURRENT_TASK.md。
- 原始长文档已经保存在 `AI_HANDOFF/history/`，只作历史查证，不作为第一入口。

