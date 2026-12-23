# 莉娅 · 抱书起步与停步

[全身预览](http://127.0.0.1:5568/carry-transition/) · [看起步](http://127.0.0.1:5568/carry-transition/#start) · [看停步](http://127.0.0.1:5568/carry-transition/#stop) · [抱书](http://127.0.0.1:5568/carry-transition/#hold) · [脚步](http://127.0.0.1:5568/carry-transition/#boots) · [固定机位](http://127.0.0.1:5568/carry-transition/#fixed)

也可双击 [index.html](./index.html) 离线查看。拖动旋转，滚轮缩放，拖进度条暂停，速度按钮切换原速、半速和四分之一速。固定机位到终点后停住。跟随视角循环播放，可先切到抱书近景，再点「看停步」。

[三机位视频](./Lia-carry-transition.mp4)按全身跟随、抱书近景、侧面固定的顺序各播放一遍。另有[动作分解](./transition.jpg)、[双手与书](./grip.jpg)、[脚步](./boots.jpg)和[路线](./route.jpg)。

## 动作与使用

[Blender 源文件](./Lia-carry-transition.blend)和 [GLB](./Lia-carry-transition.glb) 包含一段 Lia_CarryStartWalkStop，7.5 秒，60 帧每秒，含首尾共 451 帧。

| 时间 | 动作 |
| --- | --- |
| 0 至 1.02 秒 | 站立呼吸，两手扶书 |
| 1.02 至 2.55 秒 | 向右移重，稍微托高书，迈左脚，右脚跟进 |
| 2.55 至 4.75 秒 | 匀速走两个周期 |
| 4.75 至 6.15 秒 | 减速，左脚落地，右脚收回，书随惯性向前 |
| 6.15 至 7.50 秒 | 双臂稳住书，重心回正，恢复待机 |

下半身和根骨沿用原起停轨迹。上身在抱书待机和抱书行走之间过渡，按书本位置逐帧解算手腕和手肘。Root 沿模型局部 +Z 前进 4.10 米，Atlas 另有对应位移轨道。将 AnimationMixer 绑定到整棵场景，避免叠加第二次前进位移。若只取中间的 2.55 至 3.65 秒，需要同时处理书与根骨每周期 1.23 米的偏移。当前为固定时序直线动作，尚未做游戏内任意时刻起停或转向。

## 复现和检查

在项目根目录运行。保留 transition、carry、carry-idle、carry-walk 的源资产和脚本，以及 idle、full、rig 和 promo 的依赖。仅重建预览时可直接运行第三条命令。视频使用本机 HairDeck 环境的 FFmpeg。

```powershell
& 'D:\steam\steamapps\common\Blender\blender.exe' -b --factory-startup -t 6 --python-exit-code 1 -P art/Lia/carry-transition/animate.py
& 'D:\steam\steamapps\common\Blender\blender.exe' -b --factory-startup -t 6 --python-exit-code 1 -P art/Lia/carry-transition/check.py
node art/Lia/carry-transition/preview.mjs --final
```

5568 未运行时执行 `node tools/serve.mjs art/Lia 5568 127.0.0.1`。

- [几何报告](./geometry.json)覆盖全部 451 帧。检查手与书、所测衣物与书、袖子与腰包和披肩、左右裤腿、两靴及手部自相交。保留手腕嵌入袖口和袖根接合，未穷举服装自碰撞。
- [导出报告](./check.json)覆盖 1,801 个时间点。十指与双掌采样点在书本坐标系内最大漂移约 0.0057 毫米，平踏时靴底最大漂移约 0.0534 毫米。逐帧比对匀速段的 133 组关节和书本位置，并以 151 组 Blender 坐标核对浏览器播放结果。
- 浏览器检查视角链接、暂停、拖动、缩放、跳转、倍速、固定机位重播和 320、360、390 像素宽度的控件布局。视频为 1280 × 800，30 帧每秒，共 675 帧，已完整解码。
