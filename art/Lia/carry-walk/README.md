# 莉娅 · 抱书行走

[全身](http://127.0.0.1:5568/carry-walk/) · [侧面](http://127.0.0.1:5568/carry-walk/#side) · [抱书](http://127.0.0.1:5568/carry-walk/#hold) · [左手](http://127.0.0.1:5568/carry-walk/#left) · [右手](http://127.0.0.1:5568/carry-walk/#right) · [脚步](http://127.0.0.1:5568/carry-walk/#boots) · [离线预览](./index.html)

拖动旋转，滚轮缩放，拖动进度条暂停。倍速按钮可切换原速、半速和四分之一速。左右手按莉娅自身方向命名。暂停时切换视角可以对比同一帧。

[8.8 秒视频](./Lia-carry-walk.mp4)依次展示斜侧、侧面、抱书近景和正面，每个机位两个循环。另见[多角度](./angles.jpg)、[步态分解](./walk.jpg)、[靴底接触](./boots.jpg)和[双手与腰包](./grip.jpg)。

## 动作

[Blender 文件](./Lia-carry-walk.blend)沿用独立行走版的骨盆、双腿、靴子和裤腿收褶，以及静态抱书版的手指姿势。胸背吸收部分髋部转动，双腕随书移动，右肘绕开腰包。书本每周期的最高点和最低点相差约 2.95 厘米。

[GLB](./Lia-carry-walk.glb) 含单段 Lia_CarryWalk，60 帧每秒，1.1 秒走两步。动画为原地循环，根骨不向前移动。按原速使用时，外部位移应为每周期 1.23 米，约 1.118 米/秒。将 AnimationMixer 绑定到包含 Lia_Rig、Atlas 和 Twill 的共同父节点。此短循环没有独立眨眼，也未包含抱书起停或游戏接入。

## 复现与检查

在项目根目录运行。保留 carry、walk、idle、full 和 rig 目录，以及项目与 promo 依赖。视频使用本机 HairDeck 环境的 FFmpeg。

```powershell
& 'D:\steam\steamapps\common\Blender\blender.exe' -b --factory-startup -t 6 --python-exit-code 1 -P art/Lia/carry-walk/animate.py
& 'D:\steam\steamapps\common\Blender\blender.exe' -b --factory-startup -t 6 --python-exit-code 1 -P art/Lia/carry-walk/check.py
node art/Lia/carry-walk/preview.mjs --final
```

已有模型可从第二条开始。若 5568 未运行，执行 `node tools/serve.mjs art/Lia 5568 127.0.0.1`。

- [几何报告](./geometry.json)检查含首尾的 67 帧，首尾网格顶点一致。书与手及所测衣物、袖子与腰包及披肩、左右裤腿之间、两靴之间均未检出相交。手腕进入袖口，上臂袖根与衬衣相接。未穷举全部衣物自碰撞。
- [导出检查](./check.json)覆盖 265 个时间点，骨盆和腿脚关节位置与原行走版一致。十指和双掌采样点相对书本最大偏移约 0.0037 毫米。按每周期前进 1.23 米计算，平踏阶段靴底最大漂移约 0.13 毫米。
- 浏览器对比 23 组 Blender 姿态，检查播放、暂停、进度、倍速、视角链接、旋转缩放及 320、360、390 像素宽度的控件布局。视频为 900 × 1152，30 帧每秒，完整解码 264 帧。
