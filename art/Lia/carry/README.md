# 莉娅 · 送书员与魔法书

[全身](http://127.0.0.1:5568/carry/) · [抱书](http://127.0.0.1:5568/carry/#hold) · [左手](http://127.0.0.1:5568/carry/#left) · [右手](http://127.0.0.1:5568/carry/#right) · [单独看书](http://127.0.0.1:5568/carry/#book)

也可双击打开 [离线预览](./index.html)。拖动旋转，滚轮缩放。左右手按莉娅自身方向命名。选魔法书后会隐藏人物。这个阶段只调整静态姿势，视频用旋转镜头展示全身、双手和书，没有播放人物动作。

## 资产

- [Blender 源文件](./Lia-carry.blend) 保留 52 根骨骼及可编辑的手指姿势。Atlas 为独立道具组。书的位置为当前姿势设定，尚未建立随动作变化的约束。
- [抱书 GLB](./Lia-carry.glb) 包含 9 个人物网格和 3 个道具网格，共 102,853 个三角面，无动画片段。[单独的书](./Atlas.glb) 以书身为原点，封面朝 +Z，含深青色装帧、分层书页、皮带与书脊提带、金色星轨和翻书徽记、红书签。书身高约 28.2 厘米，不计书签。
- [四视图](./views.jpg) · [抱书近景](./hold.jpg) · [左右手](./hands.jpg) · [魔法书三视图](./atlas.jpg) · [12 秒转台](./Lia-carry.mp4)

## 复现

在项目根目录依次运行。需要 ../idle/Lia-idle.blend、../model.py，以及已有的 full、rig 预览代码和项目、promo 依赖。视频使用本机 HairDeck 环境的 FFmpeg。省略 --final 可跳过视频。

```powershell
& 'D:\steam\steamapps\common\Blender\blender.exe' -b --factory-startup -t 6 --python-exit-code 1 -P art\Lia\carry\carry.py
node art/Lia/carry/preview.mjs --final
```

若 5568 未运行，可从根目录执行 `node tools/serve.mjs art/Lia 5568 127.0.0.1`。

## 检查范围

- carry.py 调用 book.py 建模，根据双腕目标和肘部方向求解两臂。fit.py 对八根手指分别搜索弯曲角度，单独设置两拇指的对掌方向。check.py 输出 [几何报告](./geometry.json)。十指末节取各自权重占优区域中离书面最近的顶点，间距约 0.19 至 0.41 毫米。左右掌最近距离约 0.87 和 1.13 毫米。
- 静态姿势下，手与书、书与所测衣物和皮具、双手自身均未检出相交。手腕嵌入袖口，接触都在腕部区域。检查范围仅限报告中的部件组合。
- [GLB 和浏览器检查](./check.json) 对照全部骨骼和十处指尖采样，核对独立书与合并版书的顶点、法线、颜色和索引。另测旋转、缩放、视角和窄屏控件。视频 896 × 1120、30 fps，共 360 帧。
