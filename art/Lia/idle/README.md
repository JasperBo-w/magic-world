# 莉娅 · 自然待机

[本机预览](http://127.0.0.1:5568/idle/) · [神态近景](http://127.0.0.1:5568/idle/#face) · [离线预览](./index.html) · [视频](./Lia-idle.mp4) · [带动作的 GLB](./Lia-idle.glb) · [Blender](./Lia-idle.blend)

预览自动循环。拖动人物旋转，滚轮缩放。点「神态」「呼吸」「左手」「右手」「脚步」看局部。拖动进度条会暂停，点播放继续。右下角的速度按钮在原速、半速和四分之一速之间切换。

## 动画

沿用绑定版的 52 根骨骼、9 个网格、79,945 个三角面。GLB 中的 Lia_Idle 是 12 秒原地循环，骨骼运动和 Blink 形态键在同一动画片段里。Blender 文件中，骨架动作名为 Lia_Idle，Expression 网格的形态键动作为 Lia_Blink。每秒 30 帧，1 至 361 帧覆盖两端，视频取前 360 帧以免接缝处停顿。

每轮有三次呼吸、一次侧望、一次低头和四次眨眼。骨盆左右移动，腿部按固定脚踝解算。双手跟随呼吸，手指依次松紧。眨眼复用了原模型的眼部曲面函数，仅改变待机副本。眼睛随头部改变方向，没有独立眼球追踪或完整表情系统。披肩跟随蒙皮，没有布料模拟。

## 从项目根目录复现

在原绑定版和原头模脚本仍保留的前提下按顺序运行。命令会覆盖本目录的生成物，手改文件前请另存。

```powershell
& 'D:\steam\steamapps\common\Blender\blender.exe' -b --factory-startup -t 6 --python-exit-code 1 -P art\Lia\idle\idle.py
& 'D:\steam\steamapps\common\Blender\blender.exe' -b --factory-startup -t 6 --python-exit-code 1 -P art\Lia\idle\check.py
node art/Lia/idle/preview.mjs --final
```

预览构建复用 full 和 rig 的着色器、镜头控制及项目和 promo 的依赖。视频使用本机 HairDeck 环境的 FFmpeg。省略 --final 可跳过视频。5568 未启动时运行 `node tools/serve.mjs art/Lia 5568 127.0.0.1`。

## 检查结果

- [Blender 几何检查](./geometry.json)覆盖 361 帧，检查首尾全部顶点、鞋底、双手自相交、手与制服和皮具、袖子与披肩。手腕嵌入袖口，接触面数量随姿势略变。未检查任意动作组合和全部服装自碰撞。
- [GLB 和浏览器检查](./check.json)覆盖含两端的 721 个时间点，记录鞋底位移、循环首尾关节偏差和接缝前后两步位移差，单位为米。另取 37 个时间点对照 Blender 中的七处关节。播放、暂停、速度、拖到结尾再播放、视角和窄屏按钮均有检查。
- [全身](./idle.jpg) · [眨眼](./blink.jpg) · [局部](./details.jpg) · [桌面](./viewer.jpg) · [窄屏](./mobile.jpg)
