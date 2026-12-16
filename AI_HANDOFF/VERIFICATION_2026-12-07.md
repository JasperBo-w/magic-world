# 2026-12-07 交接副本复核

## 构建

```text
npm run build
```

结果：

- 构建成功。
- 构建号：`C5KyJOD8`。
- 入口：`dist/assets/index-C5KyJOD8.js`。
- 输出体积：`13.1 MB`。
- 构建过程中出现原有 `ui/logo.webp` 和 `ui/loading.webp` 的运行时路径提示；构建成功，页面资源和截图正常。

## 本地服务

```text
http://127.0.0.1:5551/?sandbox
```

结果：

- HTTP 状态：`200`。
- 页面构建号：`C5KyJOD8`。
- 监听 PID：`31396`。

## 复跑探针

`_probe_spell_regression.mjs`：

- 19 个法术入口全部返回。
- 顺序与 `src/spells.js` 一致。
- `finalErrors=[]`。
- `pageErrors=[]`。
- 页面构建号为 `build C5KyJOD8`。

`_probe_map_expansion.mjs`：

- `edge=116`。
- 地图数据覆盖 `-128..128`。
- 必需到达点全部 `grounded=true`。
- 旧 84 米边界可穿越，新 116 米边界有效夹取。
- 新开放区域原子破坏测试通过。
- `pageErrors=[]`。

`_probe_c3c_metrics.mjs`：

- `ok:true`。
- 路线长度 `17.090833m`。
- 最大坡度 `0.135591`。
- 空地坡度 P95 `0.03979`、最大 `0.052093`。
- 树/灌木对象 `42`，`parts=272`，`colliders=48`。
- 物理瓦片恢复为 `[0,0,0]`。
- `errors=[]`。

本次复跑文件保存在 `AI_HANDOFF/evidence/VERIFY-20261207/`。

## 截图复核

已查看：

- `_verify_c3c_connector.png`
- `_verify_c3c_route.png`
- `_verify_c3c_clearing.png`
- `_verify_c3c_dig.png`

四张图均可读，右下角为 `build C5KyJOD8`。这仍然只是自动取证，不是用户实机验收。

