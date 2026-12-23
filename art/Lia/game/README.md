# 莉娅 · 游戏减面版

[本机交互对比](http://127.0.0.1:5568/game/) · [离线对比](./index.html) · [脸和手](./compare.jpg) · [服装](./outfit.jpg) · [四视图](./views.jpg) · [GLB](./Lia-game.glb) · [Blender](./Lia-game.blend)

按 Q 或点右上角切换高精版和游戏版。拖动旋转，滚轮缩放。点「脸部」后选「朝左」或「朝右」可看侧脸。点「左手」或「右手」后可切换手背、掌心和两侧。对比页为离线使用内嵌两份模型，运行资产只需 Lia-game.glb。

| 项目 | 高精版 | 游戏版 |
| --- | ---: | ---: |
| 三角面 | 455,614 | 79,945 |
| GLB 字节 | 10,159,572 | 1,682,056 |
| 独立预览全身模型绘制次数 | 24 | 9 |

本阶段只有静态模型。沿用高精版的顶点法线，顶点色由 16 位转为 8 位。按连通部件单独减面，再按预览材质合批。保留披肩金边和发带的网格。双手使用同一侧减面后镜像的拓扑。Blender 中的 24 个顶点组用于按原部件选择，尚无骨骼权重。后续需检查关节变形和衣物穿插。原来的 24 个部件名称也记录在 GLB 的节点 extras.sourceParts 中。

## 复现

从项目根目录依次运行以下命令。仅覆盖 game 目录内的生成物，手工修改前请另存。脚本固定输入为本次精修后的高精版 GLB，依赖项目的 three.js、rolldown、playwright-core、promo 的画布模块和本机 Blender。

```powershell
node art/Lia/game/build.mjs
& 'D:\steam\steamapps\common\Blender\blender.exe' -b --factory-startup -t 6 --python-exit-code 1 -P art\Lia\game\verify.py
node art/Lia/game/preview.mjs
```

如 5568 未启动，运行 `node tools/serve.mjs art/Lia 5568 127.0.0.1`。预览打包时读取 ../full/viewer.js，复用其镜头和着色器，不改高精版文件。

## 验证范围

- [分部统计](./geometry.json) 中的 weightedError 是简化器的加权误差，包含颜色和法线影响。
- [几何检查](./verification.json) 的 p99mm 和 maxmm 是原模型顶点到对应减面部件最近表面的单向距离，单位为毫米。检查了网格有效性、连通部件数量、身高和鞋底。非相邻三角形相交检查只覆盖两只手和十枚指甲，不包括袖口。
- [浏览器检查](./check.json) 记录预览中全身模型本身的绘制次数，不含后处理。另检查同角度切换、旋转、线框、左右手八视角和窄屏按钮。未测游戏帧率。放大后发梢、袖扣和鞋带等处仍可见简化痕迹。
