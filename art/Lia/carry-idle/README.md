# 莉娅 · 抱书待机

[全身预览](http://127.0.0.1:5568/carry-idle/) · [抱书](http://127.0.0.1:5568/carry-idle/#hold) · [左手](http://127.0.0.1:5568/carry-idle/#left) · [右手](http://127.0.0.1:5568/carry-idle/#right) · [神态](http://127.0.0.1:5568/carry-idle/#face) · [离线预览](./index.html)

拖动旋转，滚轮缩放。拖动进度条可暂停，点击倍速可切换原速、半速和四分之一速。左右手按莉娅自身方向命名。

[双机位视频](./Lia-carry-idle.mp4) 左侧为全身，右侧为斜侧近景。每轮 12 秒，约 2 至 5 秒转头侧望，约 7 至 10 秒低头、向上托书再放松。另见[动作分解](./poses.jpg)与[手部特写](./details.jpg)。

## 动作与资产

[Blender 源文件](./Lia-carry-idle.blend)从已认可的静态抱书版另存。胸腹转动带动书本，托书时叠加上提和回落。以书为参照计算双腕和肘部位置，沿用原十指姿势。脚踝沿用原待机的双腿解算。眼睛跟随头部，眨眼由 Blink 形态键驱动，没有单独的视线追踪。

[GLB](./Lia-carry-idle.glb) 包含单段 Lia_CarryIdle，30 帧每秒。播放时把混合器挂在包含 Atlas、Lia_Rig 和 Expression 的共同父节点上。书、骨骼和眨眼已同步烘焙。本版尚未制作抱书行走或接入游戏。

## 复现

在项目根目录执行，需要保留 carry、idle、rig、full 目录，以及项目和 promo 依赖。视频生成使用本机 HairDeck 环境中的 FFmpeg。省略 --final 可跳过视频。

```powershell
& 'D:\steam\steamapps\common\Blender\blender.exe' -b --factory-startup -t 6 --python-exit-code 1 -P art/Lia/carry-idle/animate.py
& 'D:\steam\steamapps\common\Blender\blender.exe' -b --factory-startup -t 6 --python-exit-code 1 -P art/Lia/carry-idle/check.py
node art/Lia/carry-idle/preview.mjs --final
```

若 5568 未运行，可执行 `node tools/serve.mjs art/Lia 5568 127.0.0.1`。

## 自动检查范围

- [Blender 几何报告](./geometry.json) 覆盖含首尾的 361 帧。首尾全部顶点一致。十指末节选定的接触点离书约 0.19 至 0.41 毫米。未检出书与手、袖子、衬衣、披肩、裤腿、皮具或金饰相交。袖子与腰包、披肩以及手部自相交计数均为零。手腕进入袖口，上臂袖根与衬衣相接。未穷举全部衣物自碰撞。
- [导出与预览报告](./check.json) 对 GLB 每秒采样 60 次，共 721 个时间点。十指和双掌的 12 个采样点相对书本最大偏移约 0.0014 毫米。靴底 39 个顶点最大漂移约 0.00081 毫米。另比对 37 组 Blender 和浏览器中的关节及书本位置。检查播放、暂停、进度、倍速、旋转、缩放、视角和窄屏控件。视频为 1280 × 1080，30 帧每秒，完整解码 360 帧。
