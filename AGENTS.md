# AGENTS.md - Small Magic 交接副本入口

这个目录是 **Small Magic remix** 的独立交接副本。

- 当前工作目录：`D:\SmallMagic-Handoff-20261207`
- 当前构建：以 `CURRENT_TASK.md` 和 `dist/index.html` 为准
- 技术栈：three.js `0.186.1` + Vite `8.3.5`
- 当前页面：`http://127.0.0.1:5551/?sandbox`

## 新 AI 第一次进入时

按顺序读：

1. `AI_START_HERE.md` 或 `给AI先读.md`
2. `START_HERE.md`
3. `CURRENT_TASK.md`
4. `CODEX_HANDOFF.md`
5. `AI_HANDOFF/PROJECT_STATUS.md`
6. `AI_HANDOFF/CODE_MAP_AND_RULES.md`

然后再核对 `src/`、`dist/index.html` 和探针结果。文档与源码冲突时，以 `CURRENT_TASK.md` 定义的任务范围和磁盘上的真实源码为准。

## 跨对话接续

- 新对话先定位 `CURRENT_TASK.md` 顶部的「当前行动」，按其中的阶段编号读取对应计划。NPC 路线见 [角色复用计划](./AI_HANDOFF/NPC_ROADMAP.md)。旧快照和历史记录只供查证。
- 用户说「继续」或「下一阶段」时，只推进当前行动指定的一步。若仍待确认，保留该状态，不能将这两个词记为验收。用户另有明确指示时按新指示执行。
- 每次完成、暂停或收到验收反馈，都要更新「当前行动」的进度、证据、下一步和边界，并在 `CODEX_HANDOFF.md` 末尾追加记录。计划有变化再改路线文档。不要把已完成的步骤留作下次默认任务。

## 运行

```powershell
cd D:\SmallMagic-Handoff-20261207
npm run build
node tools\serve.mjs dist 5551
```

构建前先停掉正在读取 `dist` 的本地服务，否则 Windows 上清空 `dist` 可能失败。

## 硬规矩

- 一次只做一个明确的小阶段，做完构建和验证，说明结果后等用户确认。
- 先做精，再扩大。先把当前内容的近景、远景、动作衔接和实际操作打磨好，检查走动中的表现与流畅度，确认后再扩大范围。
- 不重写、不随意重构、不删除现有功能或资源。
- 不重做已经验收的 C1、C2、C3-A、C3-B。
- C3-C 目前等待用户实机验收，不自行开始 C3-D。
- 不恢复已删除的卓特拉客或守护结界。
- 不改 `src/sound.js` 里的守门人 Worklet、`watchdog`、`send()` 防护。
- 不把自动探针通过或截图称作“用户实机验收”。
- 每次完成构建（`npm run build` 或 `plains-build` / `pass-build`）并通过验证后，及时将源码、必要资产与交接文档提交并推送到 git 仓库（`origin/main`）；构建产物目录与大体积临时媒体保持在 `.gitignore` 中。未经用户明确要求仍不发布线上（`jasperbo.top`）。

