# 莉娅 · 魔法学院送书员

双击 [Lia.html](./Lia.html) 即可离线查看，或运行 `node tools/serve.mjs art/Lia 5568 127.0.0.1` 后访问 [本机预览](http://127.0.0.1:5568/Lia.html)。鼠标拖动旋转，滚轮缩放。底部可切正面、斜侧、朝左、朝右与背面，也可自动旋转和看线框。切换角度会复位缩放。

侧脸修订版可直接看 [朝左](http://127.0.0.1:5568/Lia.html#left) 和 [朝右](http://127.0.0.1:5568/Lia.html#right)。[原画与两版对比](./profile-compare.jpg) · [六角度近景](./profile-check.jpg) · [第一版备份](./v1/Lia.html)。重做对比图时保留 v1/profile.jpg。

[原画](./concept.png) · [四视图](./views.jpg) · [8 秒转台](./Lia.mp4) · [模型](./Lia.glb) · [可编辑文件](./Lia.blend)

## 来源与范围

- 原画来自本项目上轮原创角色设计。front.png 和 portrait.png 是给本机 HairDeck 的单人输入。两张图各推理两版，分别得到 130、148 和 145、149 条发片。[候选对比](./candidates.jpg) 从上往下为近景 0、1 和正面 0、1。灰头仅为 HairDeck 预览代理。
- 成品由 model.py 创建独立的脸、耳朵、眼部、微笑和颈部。hair.py 读取 study/front/cards_seed0.json 中的 71 条发片轨迹重建后发，并另建发际线、刘海、散发、发髻、星饰、丝带和耳坠。没有使用示例 VRM 网格、贴图、身体或绑定。study 下的自动链数据未绑定到成品。
- 这版是静态造型样板。GLB 使用顶点色，预览的色阶、描边和高光由 viewer.js 计算。普通 GLB 查看器或 Blender 默认灯光的效果会不同。眼睛和嘴是贴合面部的分层曲面，无法直接做眨眼或说话。发束有相互交叠，近看可见连接处。未按批量 NPC 的面数预算优化。
- 重新生成会覆盖当前脚本产物。如果在 Blender 中手工精修请另存一份。

## 从项目根目录复现

本机已有 Blender 5.3.1、项目与 promo 的 Node 依赖、HairDeck 环境中的 FFmpeg。已有推理数据可直接建模，无需加载 GPU 模型。

```powershell
& 'D:\steam\steamapps\common\Blender\blender.exe' -b --factory-startup -t 6 --python-exit-code 1 -P art\Lia\model.py
node art/Lia/preview.mjs --final
```

第二步将 three.js、GLTFLoader 和实际 GLB 打包进单个 HTML，使用无头 WebGL 渲染四视图和 240 帧转台，检查交互与小屏按钮边界。输出 [check.json](./check.json)。仅重新检查发型候选时用 `node art/Lia/study.mjs`。游戏 dist 与本目录独立。
