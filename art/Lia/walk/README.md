# 莉娅 · 行走循环

[互动预览](http://127.0.0.1:5568/walk/) · [侧面](http://127.0.0.1:5568/walk/#side) · [脚步](http://127.0.0.1:5568/walk/#boots) · [四角度视频](./Lia-walk.mp4) · [六个时刻](./walk.jpg) · [四视图](./angles.jpg) · [落脚细节](./boots.jpg)

也可以直接打开离线版 [index.html](./index.html)。拖动旋转，滚轮缩放。拖动进度条会暂停。点右下角速度可切换原速、半速和四分之一速。侧面地面短线每格 20.5 厘米，按走速后退，方便对照脚底是否滑动。

## 动画与位移

[Blender 源文件](./Lia-walk.blend) 和 [GLB](./Lia-walk.glb) 由自然待机副本制作。保留 52 根骨骼、9 个网格和 79,945 个三角面。Lia_Walk 是原地动画，每秒 60 帧，1 至 67 帧含首尾。一个周期 1.1 秒，左脚跟着地起步，0.55 秒时右脚跟着地。

模型面向局部 +Z。每周期两步共前进 1.23 米，原速约 1.118 米/秒。根骨不向前移动。将来接入时按实际行走距离累计相位，每走 1.23 米循环一次。Lia_Rig 的 glTF extras 带有 strideMeters 和 stanceFraction。预览中的地面刻度仅用于观察。

双腿使用两段骨骼解算，支撑点沿实际鞋底从鞋跟移至前掌。脚趾随蹬地弯曲。Twill 上的 StrideEase 形态键控制裤腿内侧收拢。Saddle 和 gold 的 ForwardCarry 形态键将腰包与钥匙沿腰带向前转 20 度，给右袖让位。行走版保留 Blink 形态键，未把眨眼绑定到每一步。没有动态布料模拟、起停或待机过渡。

## 从项目根目录复现

保留 ../idle/Lia-idle.blend 和已有预览依赖，依次运行以下命令。生成物会在本目录更新。

```powershell
& 'D:\steam\steamapps\common\Blender\blender.exe' -b --factory-startup -t 6 --python-exit-code 1 -P art\Lia\walk\walk.py
& 'D:\steam\steamapps\common\Blender\blender.exe' -b --factory-startup -t 6 --python-exit-code 1 -P art\Lia\walk\check.py
node art/Lia/walk/preview.mjs --final
```

预览复用 full 和 rig 的渲染代码及项目和 promo 的依赖。视频使用本机 HairDeck 环境的 FFmpeg，省略 --final 跳过视频。5568 未启动时运行 `node tools/serve.mjs art/Lia 5568 127.0.0.1`。

## 自动检查

- [Blender](./geometry.json) 比较全部顶点首尾位置，并逐帧检查靴底、左右靴、裤腿、手、袖子与披肩、袖子与腰包。裤腿交叉检查限定在原姿高度 0.94 米以下的左右独立区域。手腕嵌入袖口。未穷举全部衣物自碰撞。
- [three.js](./check.json) 含两端共 265 个采样。加回前进位移后，脚掌踩平区间的最大漂移约 0.130 毫米，滚动接触点相邻采样的最大纵向偏移约 0.033 毫米，支撑脚离地面最大绝对误差约 0.145 毫米。另在浏览器核对 23 组十处关节、播放、暂停、进度、变速、视角和窄屏按钮。视频 30 fps，共 264 帧。
