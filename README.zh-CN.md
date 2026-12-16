<div align="center">

# 魔法世界 · Small Magic

[English](README.md) | **简体中文**

[![项目发布页](https://img.shields.io/badge/项目发布页-GitHub_Pages-d9a95b?style=for-the-badge)](https://jasperbo-w.github.io/magic-world/)
[![在线试玩](https://img.shields.io/badge/在线试玩-jasperbo.top-6c5ce7?style=for-the-badge)](https://jasperbo.top/?sandbox)

基于 **Patch（`blendi`）** 原作开源项目 [**Small Magic**](https://patch.gg/games/blendi/small-magic) 进行二次开发与扩建的 3D 魔法草地沙盒世界：在原作 11 种基础法术与程序化草甸框架之上，扩展至 29 种高燃法术、地图扩建、Blender 原创角色与武器模型、动态结印手势，以及一键平滑切换的白昼与星河夜空。

![魔法世界 — 星河夜空与次元斩·绝](docs/cover.jpg)

| 日轮断界 · 黑日拔刀 | 原子 · 蓝紫核光穹顶 | 开放花甸与星盘权杖 |
| :---: | :---: | :---: |
| ![日轮断界](docs/shot-solar.jpg) | ![原子](docs/shot-atomic.jpg) | ![花甸与权杖](docs/shot-meadow.jpg) |

</div>

---

## 核心特色

- **29 种可施放法术**：涵盖火焰、冰河时代、风、全图生长修复、爆炸、奇点、龙卷风、时间暂停/倒流、斩击、聚日、天顶、陨石、符阵、原子、虚式茈 / 苍 / 赫、双形态领域展开（左键伏魔御厨子 / 右键无量空处）、替身·世界、麒麟、神罗天征、王之财宝（万剑 / 乖离剑·Ea）、次元斩·绝、完全体·须佐能乎（巨刃斩 / 因陀罗之矢）、空震、绯晶花葬、地爆天星、千本樱景严、日轮断界。
- **实时物理破坏与一键复原**：通过 `src/physics/` 与 `vendor/three-avbd` 联动，建筑、树木与草地可实时崩塌、灼烧、冻结、炸坑与切割；按 `R` 或施放「生长（`4`）」即可恢复全图。
- **第一 / 第三人称与原创 Blender 资产**：内置原创角色与武器模型（`dio.glb`、`nocturne.glb`、`aster.glb`、`solar.glb`、`vesper.glb`）及 `art/` 目录下的 `.blend` 源文件，搭配动态手指手印与步态系统。
- **星河夜空平滑切换**：按 `L` 键可在白昼草甸、暖霞黄昏与月光星河夜空之间平滑过渡。
- **开箱即玩**：程序化天空、草地、物理破坏与 Web Audio 合成音效全部内置，拉取后本地构建即可运行。

---

## 在线入口

- **中英双语项目发布页（GitHub Pages）**：https://jasperbo-w.github.io/magic-world/
- **线上沙盒体验地址**：https://jasperbo.top/?sandbox *（通过 Cloudflare Workers 独立部署，线上版本可能略滞后于仓库最新本地构建）*

---

## 基础操作

| 操作 | 键位 / 鼠标 |
| --- | --- |
| 移动 | `W` `A` `S` `D` 或方向键 |
| 视角 / 瞄准 | 鼠标（点击画面锁定指针） |
| 施法 / 蓄力 | 鼠标左键（部分法术支持鼠标右键双形态） |
| 切换法术 | 下方对应快捷键，或鼠标滚轮 |
| 跳跃 / 空中无限跳 | `Space` |
| 冲刺 / 疾跑 | `Shift` |
| 切换第一 / 第三人称 | `V` |
| 切换白昼 / 星河夜空 | `L` |
| 重置草地与建筑 | `R` |
| 静音开关 | `M` |
| 暂停菜单 | `P` |

---

## 29 种法术一览

| 键位 | 法术名称 | 键位 | 法术名称 | 键位 | 法术名称 |
| :---: | --- | :---: | --- | :---: | --- |
| `1` | 火焰 | `]` | 原子 | `Q` | 空震 |
| `2` | 冰河时代 | `B` | 虚式茈 | `I` | 绯晶花葬 |
| `3` | 风 | `C` | 苍 | `O` | 地爆天星（右键天碍震星） |
| `4` | 生长（全图修复） | `N` | 赫 | `;` | 千本樱景严 |
| `5` | 爆炸 | `G` | 领域展开（左伏魔 / 右无量空处） | `,` | 日轮断界 |
| `6` | 奇点 | `T` | 替身·世界（左时停 / 右连拳） | | |
| `7` | 龙卷风 | `K` | 麒麟 | | |
| `8` | 时间（暂停与倒流） | `X` | 神罗天征 | | |
| `9` | 斩击（三道画线斩） | `Z` | 王之财宝（左万剑 / 右 Ea） | | |
| `0` | 聚日 | `J` | 次元斩·绝 | | |
| `-` | 天顶 | `U` | 须佐能乎（左巨刃 / 右因陀罗之矢） | | |
| `=` | 陨石 | | | | |
| `[` | 符阵 | | | | |

---

## 本地运行

需要 **Node.js 20+** 环境：

```bash
npm install
npm run build
npm run serve
```

启动后在浏览器访问 `http://127.0.0.1:5550/?sandbox`（追加 `&third` 可直接以第三人称视角进入）。

---

## 原作声明与开源致谢

本项目基于 **Patch（`blendi`）** 的原作项目 [**Small Magic**](https://patch.gg/games/blendi/small-magic) 进行二次创作与功能扩建。原作的草甸渲染框架、基础 11 种法术、物理破坏架构与核心设计均归原作者所有。

- **原作项目**：[Small Magic](https://patch.gg/games/blendi/small-magic) — **Patch（`blendi`）**（原发布于 [patch.gg](https://patch.gg)）
- **3D 引擎**：[Three.js](https://threejs.org/)（`0.186.1`，MIT）
- **物理破坏**：[three-avbd](https://github.com/sbobyn/three-avbd) — **Steven Bobyn**（MIT，含 Chris Giles 与 Erin Catto 的衍生部分）及 Patch 破坏模块（`src/physics/`，MIT）
- **背景音乐（CC BY 4.0）**：Kevin MacLeod（*Achaidh Cheide*、*Enchanted Valley*、*Evening Fall (Harp)*、*Agnus Dei X*）与 Scott Buckley（*Fate and Fortune*）
- **草地脚步音效（CC0 1.0）**：Kenney's Impact Sounds

## 资源与协议说明

- 原版 Mixamo 法师模型（`public/people/wizard.glb`）与 Sonniss GDC 外部音频（`public/audio/*.ogg`）因第三方协议限制未包含在本仓库中，详见 [MISSING_ASSETS.md](MISSING_ASSETS.md)。
- 仓库已内置原创角色/武器模型与程序化合成音效，克隆后即可直接运行完整沙盒。
- 原作代码沿用上游原始许可协议，完整条款与鸣谢说明请查看 [LICENSE](LICENSE)、[LICENCE-NOTES.md](LICENCE-NOTES.md) 与 [public/CREDITS.md](public/CREDITS.md)。
