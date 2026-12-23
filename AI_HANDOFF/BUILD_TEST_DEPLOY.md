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

## 构建后同步 Git 仓库

每次完成构建并通过验证后，及时将本轮源码、必要资产和交接文档提交并推送到 `origin/main`（构建产物目录 `dist/`、`dist-pass/`、`dist-plains/` 与大体积临时媒体由 `.gitignore` 忽略，避免污染仓库）。线上 `jasperbo.top` 发布仍需用户明确要求。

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
  --message "Small Magic $([regex]::Match((Get-Content -Raw dist\index.html), 'index-([A-Za-z0-9_-]+)\.js').Groups[1].Value) handoff build" `
  --keep-vars
```

发布后必须检查：

- `https://jasperbo.top/` 返回 200。
- 桌面端进入游戏后按 P，核对暂停菜单右下角构建号。
- `https://jasperbo.top/?sandbox` 能进入游戏。
- 浏览器控制台没有新错误。
- 不把 Wrangler 凭据内容写进文档、聊天或提交。

如果 Cloudflare 认证要求人工操作，先把命令和所需一步告诉用户，再等待用户完成。

### 最近一次发布记录

- 2026-12-17 按用户确认发布东岭风车坡。GitHub main 游戏提交 a29e059，构建 kIR3XqTe，Worker music-player-download 版本 b8319024-1fff-45fb-a012-4e56aaf6b8cc。仅上传 dist，使用 --keep-vars，未改 DNS。上一版 DFBPxkxC 为 fdf8663f-8edc-497f-b373-0eb3a8ab7651，差别为第 9 站的取景。扩建前线上 BTm7HtAg 版本为 b6444a70-50af-4022-ad9c-fa0228ebd68d。
- [文件校验](./evidence/east-ridge/assets.json) 覆盖 57 个文件以及首页和沙盒两个入口。59 个请求均为 HTTP 200，HTML 仅去除 Cloudflare Insights 注入后比对，全部与本地一致。[线上检查](./evidence/east-ridge/live.json) 从两个入口点击进入草甸、按 E 到 9/9 东岭风车坡、按 P 确认版本。29 项法术入口，风车 260 件，只有此前已知的 people/wizard.glb 404，未发现新页面异常。自动取证不代表用户实机验收。

### 2026-12-17 清晨发布记录

- 2026-12-17 03:36（上海时间）按用户要求将 `BTm7HtAg` 发布到原域名 [jasperbo.top](https://jasperbo.top/)。使用 `--keep-vars`，未更改域名或 DNS，只同步游戏 `dist/`。上传 18 个新增或变更文件，复用 39 个。
- Worker `music-player-download` 版本 `b6444a70-50af-4022-ad9c-fa0228ebd68d`，已复查流量为 100%。前一版为 `p3qcUAeP`，回退版本 ID 为 `deef087a-cbc5-4990-b5c9-eee65ea8bdf8`。
- 发布前以 Vite 内存构建复核源文件，并按 `build.mjs` 核对资源、许可和音频清单，57 个文件均与原 `dist/` 一致。线上 57 个请求均返回 200。[资源散列](./evidence/publish-BTm7HtAg/assets.json) 中 56 个文件的 SHA-256 直接匹配。首页多了 Cloudflare Insights 脚本，核验时只剔除这一处后，[两个入口](./evidence/publish-BTm7HtAg/entry.json) 均与本地 HTML 一致。
- [浏览器验证](./evidence/publish-BTm7HtAg/browser.json) 覆盖首页和 `?sandbox`，均能点击进入草甸并按 3 切到风，法术列表 29 项。已复核[封面](./evidence/publish-BTm7HtAg/sandbox-cover.png)、[场景](./evidence/publish-BTm7HtAg/sandbox-game.png)和[暂停菜单版本号](./evidence/publish-BTm7HtAg/sandbox-version.png)。`people/wizard.glb` 仍为既有 404，普通入口自动切到沙盒。无新增页面和游戏异常，未逐个测试所有法术。

### 上一次发布记录

- 2026-12-07：发布构建 `p3qcUAeP`（`--keep-vars`，变量与自定义域绑定保留）。
- Worker `music-player-download` 版本 ID：`deef087a-cbc5-4990-b5c9-eee65ea8bdf8`。
- 上传 2 个新资源（`index.html`、`assets/index-p3qcUAeP.js`），其余 44 个复用。
- 核验：`https://jasperbo.top/` 返回 200，首页脚本为 `index-p3qcUAeP.js`；`?sandbox` 能进入游戏、右下角 `build p3qcUAeP`、画面正常。
- 控制台 14 个 404（`/people/wizard.glb` 与 `/ui/12.webp`–`24.webp`），本地 `dist` 同样缺失，属既有可选资源回退，非本次发布引入。

