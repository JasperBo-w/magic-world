# 山口望向学院城 · 独立样景

地形、建筑、天球仪和部分植被由本目录的 three.js 代码生成。人物为工程已有 Nocturne，配 Vesper 法杖。项目许可见 LICENSE.txt。

下列模型与纹理来自 [Poly Haven](https://polyhaven.com/license)，采用 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)。样景使用本地文件，许可证副本位于 LICENSES/CC0-1.0.txt。

## 山口近景

- [Rock Moss Set 02](https://polyhaven.com/a/rock_moss_set_02) — Kless Gyzen。选取 rock08、09、12、11 四个网格，去掉陈列变换，共享 2K 颜色与 OpenGL 法线。
- [Fern 02](https://polyhaven.com/a/fern_02) — Rob Tuytel 扫描，Rico Cilliers 建模。四种株型共享 2K 颜色与透明遮罩、1K OpenGL 法线。
- [Cobblestone Floor 001](https://polyhaven.com/a/cobblestone_floor_001) — Rob Tuytel。2K 颜色与 OpenGL 法线。1K 组合贴图的绿通道为粗糙度、蓝通道为高度，用于石面起伏与车辙积水。

原始 glTF、BIN 和 JPG 经 tools/pass-pack.mjs 离线打包为 GLB 和 WebP。重打包需要 sharp，普通构建直接读取 maps 中的成品。

## 岩壁、砌体和天空

- [Rock Face 03](https://polyhaven.com/a/rock_face_03) — Dario Barresi、Greg Zaal，1K 颜色与 OpenGL 法线
- [Rock Wall 13](https://polyhaven.com/a/rock_wall_13) — 1K 颜色与 OpenGL 法线
- [Kloppenheim 06 Pure Sky](https://polyhaven.com/a/kloppenheim_06_puresky) — Greg Zaal、Jarod Guest，2K HDR 天空

- [Stone Floor](https://polyhaven.com/a/stone_floor) — Dimitrios Savva，1K 颜色与 OpenGL 法线。第六版在桥头门楼和桥身复用为条石砌体。山路沿用 Cobblestone Floor 001。
