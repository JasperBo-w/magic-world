# 构建、验证与发布

## 环境

- Windows PowerShell
- Node 20+
- Edge：`C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`
- 依赖已包含在 `node_modules/`

## 本地运行

```powershell
cd D:\SmallMagic-Handoff-20261207
node tools\serve.mjs dist 5551
```

打开 `http://127.0.0.1:5551/?sandbox`。

## 重新构建

```powershell
cd D:\SmallMagic-Handoff-20261207
npm run build
```

构建后核对：

```powershell
$idx = Get-Content -Raw dist\index.html
[regex]::Match($idx, 'index-([A-Za-z0-9_-]+)\.js').Groups[1].Value
Invoke-WebRequest -UseBasicParsing http://127.0.0.1:5551/ | Select-Object StatusCode
```

把新构建号写进 `CURRENT_TASK.md`。不要只根据终端里的“构建成功”判断页面是否可运行。

## 常用探针

在项目根目录运行，确保 `CHROME` 指向 Edge：

```powershell
$env:CHROME = 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
node AI_HANDOFF\probes\_probe_spell_regression.mjs
node AI_HANDOFF\probes\_probe_map_expansion.mjs
```

C3-C 指标和性能：

```powershell
$env:C3C_URL = 'http://127.0.0.1:5551/?sandbox&capture&quality=high'
node AI_HANDOFF\probes\_probe_c3c_metrics.mjs
node AI_HANDOFF\probes\_probe_c3c_perf.mjs
```

`_probe_c3c_impl.mjs` 默认需要施工前基线 `dist` 路径。基线没有复制进交接目录；运行它时通过 `C3C_BASELINE_DIST` 指向可用基线，或者只检查当前实现和已有 JSON 证据。

## 视觉取证

- 探针截图只作自动证据。
- 必须亲自打开 PNG 检查画面非空、构图和构建号。
- 不能把自动截图写成用户实机验收。
- 对 UI 文案要检查中文是否溢出。

## 当前证据

`AI_HANDOFF/evidence/C3C/`：

- `_c3c_impl_verify.json`
- `_c3c_metrics.json`
- `_c3c_perf_baseline.json`
- `_c3c_perf_after.json`
- `_c3c_spell_regression.json`
- `_c3c_map_regression.json`
- `_c3c_c2_terrain_regression.json`
- 四张 `_verify_c3c_*.png`

## 发布到 jasperbo.top

当前域名绑定现有 Cloudflare Worker `music-player-download`。只在用户明确要求发布时执行，并保留现有变量和自定义域绑定：

```powershell
npx --yes wrangler@latest deploy 'D:\SmallMagic-Handoff-20261207\dist' `
  --name music-player-download `
  --assets 'D:\SmallMagic-Handoff-20261207\dist' `
  --compatibility-date 2026-11-29 `
  --message 'Small Magic C5KyJOD8 handoff build' `
  --keep-vars
```

发布后必须检查：

- `https://jasperbo.top/` 返回 200。
- 页面右下角构建号。
- `https://jasperbo.top/?sandbox` 能进入游戏。
- 浏览器控制台没有新错误。
- 不把 Wrangler 凭据内容写进文档、聊天或提交。

如果 Cloudflare 认证要求人工操作，先把命令和所需一步告诉用户，再等待用户完成。

### 最近一次发布记录

- 2026-12-07：发布构建 `p3qcUAeP`（`--keep-vars`，变量与自定义域绑定保留）。
- Worker `music-player-download` 版本 ID：`deef087a-cbc5-4990-b5c9-eee65ea8bdf8`。
- 上传 2 个新资源（`index.html`、`assets/index-p3qcUAeP.js`），其余 44 个复用。
- 核验：`https://jasperbo.top/` 返回 200，首页脚本为 `index-p3qcUAeP.js`；`?sandbox` 能进入游戏、右下角 `build p3qcUAeP`、画面正常。
- 控制台 14 个 404（`/people/wizard.glb` 与 `/ui/12.webp`–`24.webp`），本地 `dist` 同样缺失，属既有可选资源回退，非本次发布引入。

