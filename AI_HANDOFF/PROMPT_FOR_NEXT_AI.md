# 给下一个 AI 的接手提示词

复制下面第一段给其他 AI 即可。

```text
工作目录：D:\SmallMagic-Handoff-20261207

请先按顺序读取：
1. 给AI先读.md
2. AGENTS.md
3. START_HERE.md
4. CURRENT_TASK.md
5. CODEX_HANDOFF.md
6. AI_HANDOFF\PROJECT_STATUS.md
7. AI_HANDOFF\CODE_MAP_AND_RULES.md

先看 CURRENT_TASK.md 顶部「当前行动」。涉及角色复用时，读取 AI_HANDOFF\NPC_ROADMAP.md 中对应阶段。核对真实资产、源码、dist/index.html 和相关检查记录。旧快照仅供查证。
用户要求继续时，只推进当前一步，保留已确认版本。验证结果和用户验收分别记录。完成构建并验证后更新「当前行动」、追加 CODEX_HANDOFF.md，并及时提交推送 git 仓库（origin/main），交代下一步与边界。未经明确要求不发布线上。
```

## 旧版地图接手提示（历史备查，不复制执行）

```text
这是一个 three.js 0.186.1 + Vite 8.3.5 的 Small Magic 草地魔法游戏。当时构建是 C5KyJOD8，当前正常法术入口 19 个。副本已经包含 node_modules、public、vendor 和 dist，可以直接运行。

旧版开发断点：
- 地图已经扩大到 116 米。
- C1、C2、C3-A、C3-B 已经由用户实机验收通过。
- C3-C 西南林缘花甸已经完成实现和自动验证，但还没有新的用户实机验收。
- 不要自行开始 C3-D。
- 不要恢复卓特拉客或守护结界。
- 不要改 src\sound.js 的守门人 Worklet、watchdog、send() 防护。
- 自动探针和截图不能写成用户实机验收。

请先只做核对，不要改代码：
1. 读取 dist\index.html，确认入口是 index-C5KyJOD8.js。
2. 检查 src\meadow\world.js 与 CURRENT_TASK.md 是否一致。
3. 检查 5551 预览是否能启动并返回 HTTP 200。
4. 阅读 C3-C 证据，复述当前已完成项、未完成项和风险。
5. 向我报告你准备从哪个最小阶段继续，等待我确认后再改。

运行命令：
cd D:\SmallMagic-Handoff-20261207
node tools\serve.mjs dist 5551
浏览器：http://127.0.0.1:5551/?sandbox
```

如果对方是 Codex，它还会自动读取根目录的 `AGENTS.md`。如果对方不读 `AGENTS.md`，上面的提示词已经包含最关键约束。

