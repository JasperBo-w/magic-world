# 证据索引

## C3-C

目录：`AI_HANDOFF/evidence/C3C/`

| 文件 | 用途 |
| --- | --- |
| `_c3c_design.json` | 路线、坡度、避让和设计参数 |
| `_c3c_survey.json` | 施工前调查数据 |
| `_c3c_impl_verify.json` | 32/32 实现与保护检查 |
| `_c3c_metrics.json` | 高度、坡度、密度和地形指标 |
| `_c3c_perf_baseline.json` | 施工前性能 |
| `_c3c_perf_after.json` | 施工后性能 |
| `_c3c_spell_regression.json` | 19 法术入口回归 |
| `_c3c_map_regression.json` | 地图与边界回归 |
| `_c3c_c2_terrain_regression.json` | C2 地形交互回归 |
| `_verify_c3c_connector.png` | C1 到 C3-C 的连接线 |
| `_verify_c3c_route.png` | 新步道 |
| `_verify_c3c_clearing.png` | 观景空地 |
| `_verify_c3c_dig.png` | 挖掘与复原画面 |

四张 PNG 右下角应为 `build C5KyJOD8`。这些都是自动取证，不是用户实机验收。

## 探针副本

目录：`AI_HANDOFF/probes/`

包含 C3-C、法术、地图、C2、苍、赫、茈、原子、符阵、替身·世界、手部和法杖的关键探针。探针复制后仍应在项目根目录作为工作目录运行，因为多数脚本会从 `process.cwd()/dist` 启动静态服务并读取 `node_modules/`。

## 2026-12-07 交接副本复跑

目录：`AI_HANDOFF/evidence/VERIFY-20261207/`

| 文件 | 结果 |
| --- | --- |
| `_c3c_spell_regression.json` | 19 个法术全部加载和选择，错误为空 |
| `_c3c_map_regression.json` | 116 米边界、外层地表和原子破坏通过 |
| `_c3c_metrics.json` | C3-C 指标复跑 `ok:true` |
| `_verify_map_expansion_skill.png` | 新开放区域原子破坏截图 |

完整说明见 `AI_HANDOFF/VERIFICATION_2026-12-07.md`。

## 原始历史

目录：`AI_HANDOFF/history/`

| 文件 | 说明 |
| --- | --- |
| `AGENTS.original.md` | 迁移前项目规则 |
| `CURRENT_TASK.original.md` | 迁移前约 70 KB 的完整断点 |
| `CODEX_HANDOFF.original.md` | 迁移前约 166 KB 的长期历史 |
| `HANDOFF-旧版-2026-12-01.md` | 更早的旧版记录 |

查具体历史数值时再看这里，不要先被旧路径和旧构建号带偏。

