# 莉娅 · 起步与停步

[跟随预览](http://127.0.0.1:5568/transition/) · [固定机位](http://127.0.0.1:5568/transition/#fixed) · [看起步](http://127.0.0.1:5568/transition/#start) · [看停步](http://127.0.0.1:5568/transition/#stop) · [双机位视频](./Lia-transition.mp4)

双击 [index.html](./index.html) 可离线播放。跟随机位循环播放，固定机位到终点后停住，点重播返回起点。切到脚步或全身会恢复跟随。可以拖动旋转、滚轮缩放、拖动进度暂停，点击速度按钮可选半速和四分之一速。右下角显示当前阶段及已走距离。

## 动作

[Blender](./Lia-transition.blend) · [GLB](./Lia-transition.glb) · [六个时刻](./transition.jpg) · [落脚细节](./boots.jpg) · [固定机位对照](./route.jpg)

Lia_StartWalkStop 共 7.5 秒，每秒 60 帧，含首尾为第 1 至 451 帧。52 根骨骼、9 个网格、79,945 个三角面。使用待机和行走的现有动作，在过渡段单独控制关节、重心与落脚位置。裤腿收褶随步幅变化，腰包沿用行走版的位置，眨眼独立于步态混合。

| 时间 | 动作 |
| --- | --- |
| 0 至 1.02 秒 | 待机，保留呼吸与姿态变化 |
| 1.02 至 2.55 秒 | 重心移向右侧，左脚先迈出，右脚跟进 |
| 2.55 至 4.75 秒 | 复用两个经确认的行走周期 |
| 4.75 至 6.15 秒 | 减速，左脚跟着地，右脚收回，停止前进 |
| 6.15 至 7.50 秒 | 手臂回摆，重心稳定后回到待机 |

Root 沿模型局部 +Z 前进 4.10 米。整个片段适合单次播放。若要重复中间一轮，可取 2.55 至 3.65 秒并逐轮累计 1.23 米位移。Lia_Rig 的 extras 保存时间和距离。接入时避免同时叠加根骨与角色控制器的位移。当前为固定时序的直线动作，未实现游戏中随时改变方向或打断步态。

## 从项目根目录复现

保留 idle 和 walk 的 Blend 文件、walk.py、原行走 GLB 以及 full 和 rig 预览依赖。下列命令更新本目录生成物。

```powershell
& 'D:\steam\steamapps\common\Blender\blender.exe' -b --factory-startup -t 6 --python-exit-code 1 -P art\Lia\transition\transition.py
& 'D:\steam\steamapps\common\Blender\blender.exe' -b --factory-startup -t 6 --python-exit-code 1 -P art\Lia\transition\check.py
node art/Lia/transition/preview.mjs --final
```

省略 --final 跳过视频。视频使用本机 HairDeck 环境中的 FFmpeg。5568 未启动时运行 `node tools/serve.mjs art/Lia 5568 127.0.0.1`。

## 检查

- [Blender 几何](./geometry.json) 检查 451 帧。扣除根骨位移后比较首尾全部顶点。衣物检查包括高度 0.94 米以下两侧裤腿、双靴、手部自相交、手与制服和皮具、袖子与披肩和腰包。手腕嵌在袖口内。未覆盖所有服装自碰撞。
- [three.js 与浏览器](./check.json) 检查 1,801 个时间点，记录世界空间内支撑脚离地误差和踩平期间的漂移。匀速段扣除根骨位移后与行走版逐帧比较十处关节。另用 76 个时间点对照 Blender，检查相机切换、跳转、暂停、慢放、终点重播和窄屏按钮。视频前后各 7.5 秒分别为跟随和固定机位。
