# 莉娅 · 送书员制服

[打开本机预览](http://127.0.0.1:5568/full/) 或双击 [index.html](./index.html) 离线查看。拖动旋转，指向细节滚轮缩放。先选「背面」再选「披肩」可看星书刺绣。点击「全身」恢复取景。

[三视原画](../concept.png) · [四视图](./views.jpg) · [细节](./details.jpg) · [8 秒转台](./Lia-full.mp4) · [Blender](./Lia-full.blend) · [GLB](./Lia-full.glb)

## 模型范围

沿用上次确认的头部，按原画比例设定每个图稿单位为 1.8 毫米，鞋底至发顶约 171.5 厘米。衣装构成躯干和四肢的轮廓，含手、长袜和系带靴。披肩的星书纹样是贴合曲面的立体细线。未制作衣下完整人体、独立书本道具、骨骼或动态布料。手掌与手指分件，近看可见接缝。模型未为游戏运行减面。GLB 带顶点色，网页的描边、光照和脚下阴影由 viewer.js 生成。

## 从项目根目录复现

以下命令会覆盖 full 目录里的生成物。手工修改 Blender 文件前请另存。保留上级目录中的 Lia.blend、Lia.glb 和 model.py。

```powershell
& 'D:\steam\steamapps\common\Blender\blender.exe' -b --factory-startup -t 6 --python-exit-code 1 -P art\Lia\full\outfit.py
node art/Lia/full/preview.mjs --final
node art/Lia/full/verify.mjs
```

预览复用项目和 promo 的 Node 依赖以及本机 HairDeck 环境中的 FFmpeg。省略 --final 可以快速查看四视图和细节，不重新生成视频。[check.json](./check.json) 记录浏览器检查，[geometry.json](./geometry.json) 记录原头模比对、身高、鞋底位置和打包校验。5568 未启动时可运行 `node tools/serve.mjs art/Lia 5568 127.0.0.1`。
