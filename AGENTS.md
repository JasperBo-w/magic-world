# AGENTS.md - Small Magic 交接副本入口

这个目录是 **Small Magic remix** 的独立交接副本。

- 当前工作目录：`D:\SmallMagic-Handoff-20261207`
- 当前构建：`C6wUkzwX`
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

## 运行

```powershell
cd D:\SmallMagic-Handoff-20261207
npm run build
node tools\serve.mjs dist 5551
```

构建前先停掉正在读取 `dist` 的本地服务，否则 Windows 上清空 `dist` 可能失败。

## 硬规矩

- 一次只做一个明确的小阶段，做完构建和验证，说明结果后等用户确认。
- 不重写、不随意重构、不删除现有功能或资源。
- 不重做已经验收的 C1、C2、C3-A、C3-B。
- C3-C 目前等待用户实机验收，不自行开始 C3-D。
- 不恢复已删除的卓特拉客或守护结界。
- 不改 `src/sound.js` 里的守门人 Worklet、`watchdog`、`send()` 防护。
- 不把自动探针通过或截图称作“用户实机验收”。
- 不创建 git commit 或 push，除非用户明确要求。

