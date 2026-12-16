# AGENTS.md — 给 Codex 的入口

这个仓库是 **Small Magic remix**（three.js 3D 草地魔法游戏），当前工作目录是 `D:\Codex++\游戏开发`。

## 新对话先读这份

1. **先读 `CURRENT_TASK.md`**：这是当前任务的短断点，优先级最高。
2. **再读 `CODEX_HANDOFF.md`**：这是长期技术记录、构建方式、已知问题和历史改动。
3. 最后打开 `src/` 核对真实代码，不要只信文档。

同上一级的 `HANDOFF.md` 和 `HANDOFF-旧版-*.md` 只作历史参考。

当文档与磁盘上的源码、构建产物冲突时：

- 当前任务范围以 `CURRENT_TASK.md` 为准。
- 实际功能以源码和探针结果为准。
- 不擅自回退到旧构建；先向用户说明冲突。

每完成一个小阶段，必须立即更新 `CURRENT_TASK.md` 的构建号、断点、已完成项和下一步，不能只在聊天结束时更新。

## 跑起来

```powershell
cd D:\Codex++\游戏开发
# 先查停 5550 上的 serve（否则 vite 清 dist 会失败）
netstat -ano | Select-String -Pattern ':5550\s+.*LISTENING'
# 根据上面的 PID 停掉旧服务
Stop-Process -Id <PID> -Force
npm run build
node tools\serve.mjs dist 5550      # http://127.0.0.1:5550
```

- 构建号看页面右下角，或读取 `dist/index.html` 引用的 `index-*.js`；以 `CURRENT_TASK.md` 记录的最新值为准。
- 截图/探针用 `playwright-core` + Edge：`$env:CHROME="C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"`。
- **测声音时不要加** `--autoplay-policy=no-user-gesture-required`。

## 当前任务

先读 `CURRENT_TASK.md`。不要根据下面这份历史故障清单擅自重开旧任务。

卓特拉客和守护结界已经按用户要求从技能表中删除。不要根据旧文档恢复注册、按键或模块接线。

下面两个问题是旧断点，保留作历史参考；是否仍存在必须以当前源码和探针为准：

1. **领域展开 `G`** —— 按住 3 秒屏幕上什么都没有。
2. **巨人 `Z`** —— 按住没有符圈、没有巨人。

排查原则：先用 `window.lab` 打印状态，确认是「没接线」还是「没画」，再动手。

## 硬规矩

- 不许一上来重写或大规模重构；不许删原作者代码、已有功能、已有资源。
- 不许重复开发已完成的功能（见 `CODEX_HANDOFF.md` §7.1）。
- 每次只做一个明确的小阶段，做完跑测试、向用户汇报，**得到确认再进下一步**。
- 暂时不做性能优化。
- **不要动** `src/sound.js` 里的守门人 Worklet、`watchdog`、`send()` 防护 —— 它们修掉了「整局静音」。
- `src/gojo.js`、`purple.js`、`domain.js`、`earth.js`、`lattice.js` 等现有模块不要擅自删除；`barrier.js` 和 `zoltraak.js` 已在 2026-12-04 删除，不要恢复。
- 工作树已提交在 `ec0b17f`；不要 `git clean`、不要 `git checkout .`。
