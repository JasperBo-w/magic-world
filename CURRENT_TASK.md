# CURRENT_TASK.md - 当前交接断点

## 恢复指令

```text
读取 D:\SmallMagic-Handoff-20261207\AGENTS.md、START_HERE.md 和 CURRENT_TASK.md。
以 CURRENT_TASK.md 为最新断点，核对源码、dist/index.html、构建号 kIR3XqTe 和本地探针。
不要重做已完成功能，不要自行开始 C3-D。先向用户确认当前要验收或修改的具体小阶段。
```

## 更新时间

- 2026-12-17（Asia/Shanghai）

## 最新断点

2026-12-17 东岭风车坡，构建 `kIR3XqTe`，GitHub main 游戏提交 `a29e059`。[线上沙盒](https://jasperbo.top/?sandbox) 与本地同版，首页及沙盒均已验证。[本地沙盒](http://127.0.0.1:5551/?sandbox) 按 E 到第 9 站。沿花坡上山可到风车，向东绕上观景山脊，沿两排街屋之间的山路能走到北谷和城塞。新增 10 栋房屋和一座风车，可探索半径仍为 168 米。第 9 站独立设置初始仰角，其余 8 站保持原值。

[东岭专项](./AI_HANDOFF/evidence/east-ridge/report.json) 6 条路线、地基、爆破、挖坑和重置通过。[山顶回望](./AI_HANDOFF/evidence/east-ridge/crest.jpg) · [第一人称](./AI_HANDOFF/evidence/east-ridge/first-ridge.jpg) · [第三人称](./AI_HANDOFF/evidence/east-ridge/third-ridge.jpg)。北谷、城镇与主街在本轮取景调整前通过。待用户实机确认坡道手感、取景和大范围破坏帧率。未改技能或音频逻辑，不开 C3-D。

### 上一阶段北谷山门

2026-12-17 本地构建 `9P3cZ_-A`，[5551 沙盒](http://127.0.0.1:5551/?sandbox) HTTP 200。按 E 到第 8 站「北谷山门」。钟楼广场与北谷远村之间新增上下街、18 栋沿街房屋和一座可穿行的双塔门楼。过门洞直行上山，从上街两端均可绕回下街。新地形包括两级台地、北侧山顶和东侧山脊，可探索半径保持 168 米。

构建、[北谷专项](./AI_HANDOFF/evidence/north-valley/report.json)、城镇及主街回归通过。6 条路线可走通，新地基四角采样齐平，门楼和住宅受重爆破坏，挖坑与建筑重置通过。[街区鸟瞰](./AI_HANDOFF/evidence/north-valley/overview.jpg) · [山门](./AI_HANDOFF/evidence/north-valley/gate.jpg) · [夜景](./AI_HANDOFF/evidence/north-valley/dusk.jpg)。待用户实机确认坡道、街区观感和连锁破坏时的帧率。未发布，未改技能和音频，不开 C3-D。

### 上一阶段风火破坏范围

2026-12-17 本地构建 `D_JfjtvE`，[5551 沙盒](http://127.0.0.1:5551/?sandbox) HTTP 200。修复风、火轻擦房屋导致整栋及邻房垮塌。风沿实际展开的风浪推动低处散件，蓄力核心可吹落迎风窗件。火球连续检测薄墙，擦过墙面和落在旁边不会拆房，蓄力直击可局部拆门、墙板和屋瓦。共享爆破和碎片触发建筑物理时收紧了距离和冲击判定。重型爆破仍能拆房，重物撞击仍可波及邻房。

`npm run build`、[9 组街区测试](./AI_HANDOFF/evidence/element-damage/report.json)、[风双视角回归](./AI_HANDOFF/evidence/element-damage/wind-regression/AI_HANDOFF/evidence/wind/result.json) 通过。沿街短风[旧版](./AI_HANDOFF/evidence/element-damage/before/windGraze.jpg)与[修复版](./AI_HANDOFF/evidence/element-damage/windGraze.jpg)对照。待用户实机确认 3 键风和 1 键火焰的破坏手感。未发布，未改地图、音频及既有验收状态，不开 C3-D。

### 上一阶段须佐能乎

2026-12-17 本地构建 `C2j413RO`。按用户补充的《火影忍者》原作招式顺序重做现有 U 须佐能乎。左键从肋骨、半身骨架、覆甲到完全体展翼约 1.68 秒，施术者随形态上升至额前。再按或按住左键三连斩。右键汇聚九股能量，拉弓约 1.05 秒蓄满，松开射出因陀罗之矢。沿用沙盒移动和飞行。肋骨是觉醒演出，没有增加独立防御数值或对战系统。三维造型为项目内原创改造。

[本地试玩](http://127.0.0.1:5551/?sandbox&third) HTTP 200。[8 秒原声实测](./AI_HANDOFF/evidence/susanoo-remake/Susanoo.mp4) · [飞行正面](./AI_HANDOFF/evidence/susanoo-remake/flyingFront.jpg) · [检查结果](./AI_HANDOFF/evidence/susanoo-remake/result.json)。构建、专项 13 项、三种入口 V 切换、视频解码和音画事件检查通过。靠近树冠起手可能短暂遮挡，已有可选 wizard.glb 缺失。未外放试听，实机观感、操作和性能待用户确认。仅本地预览，未发布，线上上次发布仍为 BTm7HtAg。不开 C3-D。

### 上一阶段网站同步

2026-12-17 已按用户要求把《魔法世界》游戏构建 `BTm7HtAg` 同步到 [jasperbo.top](https://jasperbo.top/)。只发布 `dist/`，未改游戏或上传宣传片。线上首页、[自由沙盒](https://jasperbo.top/?sandbox) 和本地 5551 均返回 HTTP 200。浏览器自动检查两个公网入口均能进入草甸，法术列表 29 项，按 3 能切到风。普通入口仍因缺失 `people/wizard.glb` 自动转入沙盒。详见 [发布记录](./AI_HANDOFF/BUILD_TEST_DEPLOY.md) 和 [核验结果](./AI_HANDOFF/evidence/publish-BTm7HtAg/)。用户实机验收和宣传片审片状态不变，不开 C3-D。

### 上一阶段宣传片《崩界》

2026-12-17 《魔法世界》宣传片 V4《崩界》已导出，待用户审片。针对上一版技能少、破坏力呈现不足的反馈，改为 60 秒 13 招。大地震撼开场，奇点、地爆天星和原子收尾。10 招新拍，另 3 招由同构建 V3 选取原始帧重新剪辑。见 [成片目录](./promo/v4/exports/)、[分镜与重制说明](./promo/v4/README.md) 和 [检查报告](./promo/v4/review/QC.json)。宽银幕和分享版各 1440 帧，解码、抽帧、声画事件及响度检查通过，未外放试听。沿用 5551 的 BTm7HtAg，HTTP 200。V3 两版视频的 SHA-256 未变，未改游戏、未发布，不开 C3-D。

### 上一版宣传片《风起星河》

2026-12-17 《魔法世界》宣传片《风起星河》独立交付，待用户审片。使用当前 BTm7HtAg 重新拍摄，成片在 [promo/v3/exports](./promo/v3/exports/)。World-of-Magic.mp4 为 2560×1072 宽银幕母版，World-of-Magic-Share.mp4 为带上下留黑的 1920×1080 分享版，另有横版封面。38 秒、24 帧/秒、原创配乐及游戏原声。两版均通过完整解码和抽帧复核，见 [QC.json](./promo/v3/review/QC.json)。未外放试听。未改游戏源码、dist、旧片或验收状态，5551 返回 HTTP 200，未发布，不开 C3-D。

### 上一阶段风技能

2026-12-17 构建 BTm7HtAg（dist/assets/index-BTm7HtAg.js）。仅重做 3 风。src/wind.js 聚风与弧形风面共用一次绘制，沿地形和水面取样，两翼回卷。src/elements.js、spells.js、staff.js、avatar.js 接入双视角挥杖、扬尘、卷叶和水雾，修复同帧按下松开漏发。保留 1.35 秒蓄满、松手发射、推进速度、冷却、摇树、推物、助燃和原音效。npm run build、node tools/wind-check.mjs、node tools/elements-check.mjs 及 5551 沙盒 HTTP 200 通过。AI_HANDOFF/evidence/wind/ 有双视角白天、第三人称夜间截图与 result.json，before/ 为 B96-A6ic 对照（旧版三连发计数取样偏晚，已改探针）。检查短按、蓄满、换技能、三道并行和复位，页面与 lab 无异常。基础技能探针仍有已知 people/wizard.glb 404。未发布，待用户实机确认，不开 C3-D。

### 上一阶段符阵

2026-12-17 构建 B96-A6ic（dist/assets/index-B96-A6ic.js）。仅重做现有 [ 符阵的画面与镜头，待用户实机验收。src/skyJudgment.js 九层高度 12 至 60 米，间隔 6 米，最大直径 92 米，两层轻倾斜，星核 69 米。中段留空，金色主印与两翼 24 张朱砂、深青符箓收拢，青金光柱同步落下。缩短震动，取消蓄满切镜跳变。保留四层松手、满蓄自动释放、伤害、冷却和音效。npm run build、node tools/sigil-check.mjs 与 5551 沙盒 HTTP 200 通过。1024×576 第一人称白天与第三人称夜间起手、短按取消、排队释放、蓄满、命中破坏和复位已检查，页面与 lab 无报错。AI_HANDOFF/evidence/sigil-remake/ 保存截图与 result.json，before/ 是 CkNcqD2- 同场景基线。未发布，不开 C3-D。

2026-12-17 构建 CkNcqD2-（dist/assets/index-CkNcqD2-.js）。仅调整《魔法世界》入场封面。index.html、src/interface.css 和 public/ui/dusk-still.webp 使用手绘暮色山谷、米白标题和简化按钮，保留原月夜资源。public/ui/dusk-wind.js 独立绘制领口固定、向右飘的双尾红围巾和延迟起伏的披风、褶皱。进入后停绘，支持减少动态效果。npm run build、node tools/cover-check.mjs --record 通过，7 种尺寸、载入、设置返回、进入、布料位移与停绘已查。5551 沙盒、底图、脚本均 HTTP 200。AI_HANDOFF/evidence/cover-dusk/ 有截图、result.json、8 秒录屏 wind.mp4 和美术提示词。窄竖屏偶尔裁到围巾末端。未改玩法和音频，未发布，观感待用户实机确认，不开 C3-D。

2026-12-17 构建 DwZvQ8fW。只调整 Q 空震音效。音效素材/白胡子技能.mp3 和 白胡子技能1.mp3 原样复制到 public/sfx/quake-air.mp3 与 quake-ground.mp3，原文件和两段霸气未动。src/sound.js 起手用长录音 0.48 至 1.33 秒，左键释放从短录音 0.094 秒播放，右键落拳从长录音 1.34 秒播放，保留低频，未加载时回退合成声。src/quake.js 取消淡出，tools/serve.mjs 支持 MP3。未修改 Worklet、watchdog、send()。构建和 node tools/quake-slam-check.mjs 通过，实际按键流程的采样起点、时长与两段导出音频峰值已检查。AI_HANDOFF/evidence/quake-slam/quakeBreak.wav、quakeSlam.wav 和 result.json 已更新。5551 页面和两个音频 HTTP 200。未对外发布，用户实机听感待确认，不开 C3-D。

2026-12-17 构建 C9QEKkxb。Q 空震保留左键翻动地形，增强左右裂响。右键大地震撼，右拳蓄力、下砸、冲击波与径向地裂，满蓄半径 45 米。两招使用原创合成音效，未使用原版录音。src/quake.js、quake-slam.js、slam-seams.js、meadow/world.js、spells.js、hands.js、avatar.js、main.js、hud.js、sound.js。npm run build、node tools/quake-slam-check.mjs、5551 HTTP 200 通过。含第一和第三人称、短按、蓄力、切换取消、自动释放不连发、左键回归和音频导出。地形采样 2986 点抬高、2142 点下沉，无新增淹水，lab.reset() 后恢复。AI_HANDOFF/evidence/quake-slam/ 含两段 WAV、截图和 result.json。实际手感和听感待用户确认。未发布，不开 C3-D。

2026-12-17 构建 B84yyIG0。统一《魔法世界》自由沙盒游戏内界面。常驻法术栏和右侧快捷操作、暂停菜单、操作说明、游戏设置、法术书统一深蓝暖金、键帽和标题。29 个法术共用矢量徽章，保留彩绘资源，金色标记已装备、浅蓝边框标记当前焦点。没有改变技能、输入绑定和设置存储。npm run build、node tools/ui-check.mjs、5551 HTTP 200 通过。覆盖 1280×720、640×480、390×844 法术书，检查所有键帽和图标、鼠标键盘选择、飞行提示、设置重载，页面无异常。证据在 AI_HANDOFF/evidence/ui-unified/。普通入口缺少对战角色，仍回退沙盒。未测真实对战和手柄，待用户实机验收。未发布，不开 C3-D。

2026-12-16 构建 DSOnZ-jc。游戏显示名改为《魔法世界》，保留原作署名。封面保留月夜插画，新增月光、杖尖脉动、星流、流星和徽记动画。进入时暂停，支持系统减少动态效果。npm run build、tools/cover-check.mjs 和 5551 HTTP 200 通过。五种尺寸截图、星流位移、减少动态效果、设置返回和入场后动画停止已检查。证据在 AI_HANDOFF/evidence/cover-motion/。用户实机体验待确认，未发布，不开 C3-D。

2026-12-16 构建 BzbwHJdk。仅重做进入游戏前的封面。index.html、src/interface.css 和 public/ui/moonrise.webp 使用原创月夜草甸插画、星芒徽记、金色标题及横竖屏布局。保留原图和进入逻辑。npm run build、tools/cover-check.mjs 和 5551 HTTP 200 通过。加载前后标题位置一致，检查 1440×810、1024×768、844×390、390×844、320×568，设置、Esc 返回和点击进入通过。截图在 AI_HANDOFF/evidence/cover/。Vite 提示封面与 Logo 路径运行时解析，预览已显示。待用户实机确认，未发布，不开 C3-D。

2026-12-16 构建 Cg9ZadQT。src/avatar.js 第三人称步态按方向解算双腿，调整脚踝、屈膝、重心、肩肘和跑步前倾。未调整移动速度或第一人称。npm run build、tools/gait-check.mjs（前后左右、跑步、停步）、tools/solar-carry.mjs、5551 HTTP 200 通过。横移脚踝最小间距约 20 cm。AI_HANDOFF/evidence/gait/。未做地形锁脚，转向与坡地脚滑待试玩。旧 UI 资源构建警告仍在。未发布，不开 C3-D。

### 上轮冰河时代

2026-12-16 构建 DeKKAXis。沙盒 2 冰河时代单击蓄力 0.75 秒，4.2 秒扫过全图。蓄力换技能取消，释放后继续，4 生长截停、停雪及逐带解冻。src/winter.js、spells.js、avatar.js、fire.js、paint.js、ruin.js。npm run build、tools/winter-check.mjs、tools/elements-check.mjs、5551 HTTP 200 通过。冻结 65536 格、42 棵树，32 格火清零，生长后冻结清零。AI_HANDOFF/evidence/winter/。技能 reset 仅停演出，已冻结地表由生长恢复。第三人称屈膝前倾，手未贴地。旧 UI、wizard.glb 404，实机帧率和组合待用户确认，未发布，不开 C3-D。

### 上轮基础技能

2026-12-16 构建 xblJqGAX。按基础技能暂定范围更新 1 火焰蓄力、焰尾与命中，2 霜冻落点冰晶，3 风蓄力与推进气浪，5 爆炸收束和放射。切换取消按住状态，保留 4 生长全图修复。src/elements.js、src/spells.js。npm run build、node tools/elements-check.mjs 和 5551 HTTP 200 通过，双视角、切换、重置、火球飞行与命中、引爆有自动检查。截图和结果见 AI_HANDOFF/evidence/elements/。火焰粒子和爆炸强光会遮住部分新增细节。旧 UI 和 wizard.glb 404，未测实机帧率，待用户试玩，未发布，不开 C3-D。

### 上轮生长全图修复

2026-12-16 构建 DB4Y2uwj。4 生长按用户要求改全图修复。单击以脚下为中心，4.5 秒扫过 384×384 米地表，逐带灭火、解冻、返青和修复树木，末尾统一填坑、恢复建筑与倒树。切换中止，已修复地表保留，奇点活动期间不可启动。缩小近身花。src/growth.js、src/fire.js、src/spells.js。npm run build、node tools/growth-check.mjs、5551 HTTP 200 通过。第三人称测试断裂连接 875→0，着火格 52→0，四角与全图焦冻清零，倒树复位，切换和重置通过。AI_HANDOFF/evidence/growth/wave.jpg、restored.jpg，旧 4first/4third 为前版。旧 UI 和 wizard.glb 404，未测实机帧率与全部技能组合，待用户确认，未发布，不开 C3-D。

### 上轮断点

2026-12-16 构建 B5HNK0sV。仅重做 4 生长，src/growth.js、src/spells.js。按住指向地面，主花与外围花分层开放，靠近镜头缩小，松手收束。半径上限 11 米，加快解冻、焦地和植被恢复。npm run build、node tools/growth-check.mjs 通过，第一/第三人称 39/40 朵，霜冻隔离、松手、切换、重置已测。截图 AI_HANDOFF/evidence/growth/。旧 wizard.glb 与 UI 404，未测实机帧率，待用户试玩，未发布，不开 C3-D。

### 上轮断点

2026-12-16 构建 C7L-cti9。仅改 src/page.js 的奇点天空着色，斜向银河、蓝紫和玫红星云、尘埃暗带、三层冷暖星点与亮星微闪，保留黑洞暗区。单击、运镜、全图吞噬、音效不变。独立 Vite 构建同步 dist，node tools/singularity-check.mjs 通过，AI_HANDOFF/evidence/singularity/third.png 是新版，sky-mZYmQEah.png 为前版。旧 404 同前，未测实机帧率，待用户确认，未发布，不开 C3-D。

### 上轮断点

2026-12-16 构建 mZYmQEah。6 奇点远景和全图吞噬。src/hole.js 天空投影半径系数 .342 调为 .155，src/page.js 留出星空和地平线。src/ruin.js 独立分批吸入可破坏物，保留其他技能 orbit，吞入后不反弹，src/spells.js 重置清理。单击自动演出和音效保留。独立 Vite 构建同步 dist，node tools/singularity-check.mjs 通过。本轮全图 29540 块与 29 棵物理树，峰值同时 7156，重置后地下与持有数归零。地形、远景装饰林和固定物保留。截图和录音 AI_HANDOFF/evidence/singularity/。未测实机帧率及所有技能组合，旧资源 404 同前，待用户实机确认，未发布，不开 C3-D。

### 上轮断点

2026-12-16 构建 CCNmE0p1。奇点第三版，6 键选中后左键单击，立即松开仍会运行，约 11 秒自动坍缩。主动切换技能会提前收束。开场直接显现大黑洞，天空替换为深黑太空和稀疏远星，保留第二版音效与运镜。src/spells.js、hole.js、page.js。Vite 独立构建同步 dist，node tools/singularity-check.mjs 测试同帧按下松开、中途重复点击、双视角、自动坍缩和恢复空闲，录音峰值 0.676。AI_HANDOFF/evidence/singularity/ 已更新。远景使用深度阈值，未逐地图检查，旧资源缺失同前，待用户实机体验，未发布，不开 C3-D。

### 上轮断点

2026-12-16 构建 Czf4m5oF。奇点第二版。src/sound.js 移除奇点旧音色和采样调用，新增玻璃泛音、管风琴和弦、静默与共鸣，守门防护未动。src/hole.js、page.js、main.js、spells.js 和 index.html 完成固定天空方向投影、约 8 秒抬头拉远和视角交还，局部吸力锚点保留。独立 Vite 构建后同步 dist，5551 HTTP 200。node tools/singularity-check.mjs 双视角、镜头交还、释放、离线录音通过，峰值 0.684，静默段 RMS 0。AI_HANDOFF/evidence/singularity/ 已更新。原有缺失资源同前。未逐地图点位检查遮挡，实机听感和演出待确认，未发布，不开 C3-D。

### 上轮断点

2026-12-16 构建 dViRfTDg。6 键奇点 A+C 重做，9.5 米事件视界半径、金白吸积盘、屏幕空间透镜、全图压暗、局部卷吸，近距落点下限 34 米。松开或满 11 秒坍缩，0.78 秒收缩和 0.16 秒低声停顿。重做合成立体声与冲击尾音。src/hole.js、page.js、main.js、spells.js、sound.js，未改音频守门防护。Vite 独立目录 .singularity-preview 构建后同步 assets 与入口到 dist，5551 HTTP 200。node tools/singularity-check.mjs 双视角、手动释放、离线音频通过，AI_HANDOFF/evidence/singularity/ 含截图和 cast.wav。另测模块长按上限、短按及吸力清理。原有 people/wizard.glb 和 ui/12 至 25.webp 请求 404。待用户实机确认画面、听感和密集建筑帧率。未发布，沿用前序验收状态，不开 C3-D。

### 上轮断点

2026-12-16 构建 CR3-yhqb。按用户三视图用 Blender 5.3.1 重做法杖。art/Vesper/Vesper.blend 可编辑，model.py 重跑会覆盖源文件，public/staff/vesper.glb 为 11 分件模型。src/vesper.js 共享加载，src/staff.js 与 avatar.js 接入，旧模型仅回退。npm run build、node tools/vesper-check.mjs、5551 HTTP 200 通过。双视角水晶旋转与施法起点对齐，第三人称握点 0.68 m。AI_HANDOFF/evidence/Vesper/ 含 Blender 三视图、特写和两视角截图。未逐技能回归，待用户实机确认，未发布。沿用上轮验收状态，不开 C3-D。

### 上轮断点

2026-12-16 构建 BCuODyNe。用户已验收 J 次元斩·绝演出和房子，DIO 面部暂停。C3-C 西南林缘花甸是独立的步道、观景空地与草花区域，验收待确认，不开始 C3-D。修复 src/main.js 中 first/third 链接参数反复覆盖视角的问题。旧版 &third 按 V 可复现设置与镜头不一致。新版 npm run build、node tools/check-view-toggle.mjs 三种入口按 V 往返、角色显隐及设置同步、5551 HTTP 200 通过。视角待用户实机确认，未发布。

### 过往记录

2026-12-16 DIO 面部第三版。构建 DvG2CTLE，模型 SHA256 前 12 位 D8E2185F216A。根据用户要求强化 JOJO 画风的眼窝、下眼线、颧骨排线、唇色与弧形刘海。Blender 导出、npm run build、node tools/dio.mjs 及 HTTP 200 通过。AI_HANDOFF/evidence/dio/face-v2.png 为前版，face.png 和 portrait.png 为新版。待用户确认面貌。


2026-12-16 构建 DvG2CTLE。按用户提供的三视图用 Blender 重建 DIO，默认第三人称角色。模型 SHA256 前 12 位 CC85F96B4A83，独立 GLB 改动不改变 JS 构建号。art/DIO/model.py 与 DIO.blend，public/people/dio.glb，src/avatar.js。重做面部、金发、头饰、短夹克、裤装、靴子，保留动态手与原有 14 个挂点。沿用上轮星盘权杖和步态、跳跃缓冲，?sandbox&third&aster 或 &nocturne 可看旧角色。npm run build、node tools/dio.mjs、5551 HTTP 200 通过，截图与动作数据见 AI_HANDOFF/evidence/dio/。三视图探针临时设空手，正常游戏仍持杖。脸部相似度、动态穿插及持剑动作待用户实机确认。未发布，未开始 C3-D。


2026-12-16 构建 BaXq364S。仅 J 次元斩·绝替换为日轮断界的剑与鞘，复用双视角握持和拔刀动画，短按快斩、长按合鞘对齐 0.46 秒点击事件，银蓝拖尾，崩解时拉远。src/jce.js、spells.js、hands.js、solar-blade.js。npm run build、node tools/jce-blade.mjs 通过。AI_HANDOFF/evidence/jce-blade/ 有截图与报告。双视角合计 854 帧握点检查，含手动松开、蓄满自动释放，另测蓄力切换。未验证全部网格穿插或实机听感，背视角部分剑身被遮挡。5551 HTTP 200，未发布，待用户实机确认。

2026-12-16 构建 DpwK07wc。日轮断界持剑行走和握持修正。src/avatar.js 收剑时解除拔刀侧身，清除腿部残留旋转。src/hand-rig.js 和 hands.js 按柄鞘分别闭指，取消持剑手指随机扰动。src/solar-blade.js 第一人称将剑鞘末端下压约 10°，剑和鞘横向宽度调为原来的 85%，左手跟随剑鞘旋转。npm run build、双视角 solar-probe、solar-review 和新增 tools/solar-carry.mjs 通过。AI_HANDOFF/evidence/solar/carry.json 记录 W 前进 7 次采样躯干偏航绝对值最大 3.56°，第一人称 342 帧十指表面顶点未进入柄鞘近似椭圆截面，不覆盖所有网格碰撞。walk0/2/4/6.jpg 为行走截图，review.html 为无声拔刀回放。5551 HTTP 200，未发布，待用户实机确认。

## 前序实体鞘阶段

2026-12-16 构建 8ltBv3yh。日轮断界改为独立实体鞘，双手分持，拔出后举刀、挥斩、回鞘。art/Solar/motion.py 调用 draw.py 烘焙 Motion.blend 第 151–211 帧和 src/solar-draw.json。第一人称完整四元数插值替代接近平行时会翻转的投影。短按记录松开时蓄力，约 0.93 秒完成拔刀再斩。npm run build、tools/solar-probe.mjs 默认与 --first、tools/solar-review.mjs 通过，5551 HTTP 200。AI_HANDOFF/evidence/solar/review.html 为无声双视角回放，rotation60.json 每秒 60 帧采样两视角各 342 帧，右手最大帧间转角 16.93° 和 19.08°。背视角仍有部分刀身被身体遮住。未发布，待用户实机确认。

## 前序动作阶段

2026-12-16 构建 ocnSfdAb。用户反馈日轮断界手腕反折、姿势僵硬。art/Solar/motion.py 生成 Motion.blend 和 src/solar-motion.json，150 帧第三人称关节动画，修正旋转插值符号，肩肘带动剑、屈膝转身和回收。第一人称独立镜头手势，两个视角使用 solarGrip。npm run build、node tools/solar-probe.mjs 和 --first 均通过。AI_HANDOFF/evidence/solar 内 curves.json、result.json、fp-result.json 及截图。游戏采样腕部相对前臂最大偏角第三人称 12.61 度、第一人称 16.62 度，位置检测仅覆盖掌心锚点。5551 HTTP 200。保留化光鞘，待用户实机评价，未发布。

## 日轮剑模阶段

2026-12-16 构建 BPdsubbE。日轮断界专属持剑，Blender 5.3 源文件 art/Solar/Solar.blend，生成脚本 art/Solar/model.py，public/people/solar.glb。src/solar-blade.js 共用出鞘、挥斩、收势和刀光。剑鞘沿刃化光，未做腰间实体抽刀。其他法术保留原有持物。npm run build、node tools/solar-probe.mjs 和 --first 两种视角均通过，5551 HTTP 200。截图及音频峰值见 AI_HANDOFF/evidence/solar。原有 15 个资源 404 仍在。待用户实机确认动作、握柄和音效。未发布。

## 上一阶段

2026-12-16 构建 CzrNqJ5u。新增日轮断界（逗号键，按住左键 1.4 秒蓄满，松开沿朝向贴地推进）。src/solar.js 与 solar-audio.js，接入 spells、hud、main 和 sound 的 cue 分支。满蓄力 12 次沿线冲击和 26 米半径终爆。npm run build、node tools/solar-probe.mjs、5551 HTTP 200 通过。此次测试收尾后破坏计数 47，验证短按、切招取消、重置、音效事件和离线双声道峰值，证据 AI_HANDOFF/evidence/solar。仍有 15 个资源 404。实机听感、视角和密集街区性能待用户确认。未发布，未进入 C3-D。

## 当前目标

2026-12-15 用户确认定位为「开放世界超能力破坏沙盒」。核心体验是自由移动选位、释放能力、观察城镇和地形的连锁变化、回溯或重置后换一种打法。暂停单纯追加装饰，保留现有街区和功能。挑战、NPC 和新增战斗模式仅作候选。

### 历史断点

2026-12-16 DIO 面部第三版。构建 DvG2CTLE，模型 SHA256 前 12 位 D8E2185F216A。根据用户要求强化 JOJO 画风的眼窝、下眼线、颧骨排线、唇色与弧形刘海。Blender 导出、npm run build、node tools/dio.mjs 及 HTTP 200 通过。AI_HANDOFF/evidence/dio/face-v2.png 为前版，face.png 和 portrait.png 为新版。待用户确认面貌。


2026-12-16 构建 DvG2CTLE。按用户提供的三视图用 Blender 重建 DIO，默认第三人称角色。模型 SHA256 前 12 位 CC85F96B4A83，独立 GLB 改动不改变 JS 构建号。art/DIO/model.py 与 DIO.blend，public/people/dio.glb，src/avatar.js。重做面部、金发、头饰、短夹克、裤装、靴子，保留动态手与原有 14 个挂点。沿用上轮星盘权杖和步态、跳跃缓冲，?sandbox&third&aster 或 &nocturne 可看旧角色。npm run build、node tools/dio.mjs、5551 HTTP 200 通过，截图与动作数据见 AI_HANDOFF/evidence/dio/。三视图探针临时设空手，正常游戏仍持杖。脸部相似度、动态穿插及持剑动作待用户实机确认。未发布，未开始 C3-D。


2026-12-16 构建 DpwK07wc。日轮断界持剑行走和握持修正。src/avatar.js 收剑时解除拔刀侧身，清除腿部残留旋转。src/hand-rig.js 和 hands.js 按柄鞘分别闭指，取消持剑手指随机扰动。src/solar-blade.js 第一人称将剑鞘末端下压约 10°，剑和鞘横向宽度调为原来的 85%，左手跟随剑鞘旋转。npm run build、双视角 solar-probe、solar-review 和新增 tools/solar-carry.mjs 通过。AI_HANDOFF/evidence/solar/carry.json 记录 W 前进 7 次采样躯干偏航绝对值最大 3.56°，第一人称 342 帧十指表面顶点未进入柄鞘近似椭圆截面，不覆盖所有网格碰撞。walk0/2/4/6.jpg 为行走截图，review.html 为无声拔刀回放。5551 HTTP 200，未发布，待用户实机确认。

## 前序实体鞘阶段

2026-12-15 构建 B_NH7ly2。千本樱景严（分号键选择，按住左键、松手释放）已接入，待用户实机验收。补齐键帽、视角和冷却，重置每次施法计时，标题跟随游戏时间。npm run build 和 node tools/senbon-probe.mjs 通过，覆盖升刃、5200 花瓣、洪流、漩涡、散场、切换取消和七段声音事件。截图见 AI_HANDOFF/evidence/senbon。旧 wizard.glb 及旧图标共 15 个 404，未处理。待确认实机音效、远处漩涡辨识度及建筑遮挡。未发布。

### 上一项小改动（2026-12-15，构建 9_-o4qHz，待用户实机验收）

斩击（`9` / cleave）改为三连划：时间暂停后可连续划最多 3 道，第 3 道松手立即依次斩出；划 1～2 道后停手约 1.1 秒自动释放；右键取消会丢弃所有待释放的线。已划好的线以光痕留在屏幕上。
- 改动文件：`src/cleave.js`（队列 `queue`、`STROKES=3`、`WAIT=1.1`、`NEXT=0.16`，两条待释放光痕 `ghosts`）、`src/spells.js`（踢击/冷却触发条件改为 `was !== 'strike'`，兼容自动释放）、`src/hud.js`（提示文字）。
- 逻辑探针：`node AI_HANDOFF/probes/_probe_cleave_triple.mjs` 11/11 通过（仅逻辑，非浏览器、非用户实机验收）。

### 当前可玩版本

2026-12-15 edzwxMPw。破坏后实时帧率、GPU 耗时与碎片休眠丝滑度优化（保持破坏物理与视觉效果不变）：
- 根因与修复：
  - `vendor/three-avbd/src/avbd3d/gpu/solver.ts`（`uploadStatics` 与 `step`）：移除细网格阈值重复乘以 `LARGE_FACTOR` 并将细网格目标上界设为 `min(maxSmall * 0.45, largestSmall(moving))`，使 2,051 块 8m 地面砖不再把移动碎片的宽相网格撑大到 `15.364m`（细网格 `fineCellSize` 正常启用为 `5.02–6.616m`）；同时放宽 `useSparseColors` 尾部稀疏着色融合条件（`active <= 128 || tail <= 768`）。
  - `vendor/three-avbd/src/avbd3d/gpu/wgsl-collision.ts`（`findFixedLarge`）：对 `levelOf(i) == 0` 静态刚体延迟到实际命中 `level 1` 动态刚体或大刚体时才调用 `probeOf(i)`，避免遍历数万静止建筑块。
  - `vendor/three-avbd/src/avbd3d/gpu/wgsl-solve.ts`（`warmStartJoints`、`dualJoint`）：对两端均为静态（`size.w <= 0.0`）的未激活/休眠关节提前返回，跳过全城约 6.5 万+ 静止关节的每步重复计算。
  - `src/ruin.js`：启用 `solver.fuseSparseColors = true`；在 `draw()` 中为已同步静止刚体加入 `syncedWrite` 快速跳过分支、添加 6-DOF 亚毫米速度死区、将整段 `[lo, hi]` 改用最多 32 段合并脏区间（`dirtyRuns`）增量上传 `instanceMatrix`；按实际物理回读间隔自适应 `bed()` 休眠判定并新增每 `0.25s` 整组静止公司回睡（`s.keep(welds)` 后 `setFixed(true)`）；将 `stepPhysics()` 调整为 `SHARE = 0.72` 与 `maxInFlight = frameMs > 22 ? 1 : 2` 以平滑帧步调；未改 `src/sound.js`、`src/meadow/world.js` 与 `src/physics/structure.ts`。
- 已通过构建与探针（均为自动探针与截图验证，非用户实机验收，未发布，未启动 C3-D）：
  - `npm run build`（`dist/assets/index-edzwxMPw.js`）
  - 实时性能对比（`1280×720` `?sandbox&third&slow` 实机帧采样）：中爆（0–9s）从 `96.5–99.2 FPS`（P95 帧间隔 `15.8–18.9ms`）升至 **`148.8–153.9 FPS`**（P95 **`12.8–13.3ms`**）；大爆（0–12s）从 `100.5–102.9 FPS`（P95 `21.0–22.5ms`）升至 **`138.7–144.2 FPS`**（P95 **`13.6–14.0ms`**）；单帧矩阵上传从 `17,814–19,465` 降至 **`3,562–10,123`**；GPU `collision` 从 `10.4ms` 降至 **`5.65–6.82ms`**，`solve`（C2）从 `11.08ms` 降至 **`5.72ms`**。
  - `node tools\debris-smooth-check.mjs`：小爆 `stepsPerSec: 50.5`、`activeMoveRatio: 1`、`medianAdjStepDelta: 0.229`、`card.step: 10.38ms`、`card.frame: 9.05ms`；大爆 `stepsPerSec: 40.2`、`card.step: 13.6ms`、`card.frame: 10.01ms`、`broken: 15289`；重置误差 `0`、0 报错；已人工复核 `AI_HANDOFF/evidence/debris-smooth/collapse-{1,2,3}.jpg`。
  - `node tools\ruin-perf.mjs post-dest-opt`：`tick` P50/P95/max `6.0 / 16.7 / 25.5 ms -> 4.6 / 9.0 / 18.8 ms`，`frame` P50/P95 `12.2 / 23.4 ms -> 6.1 / 15.6 ms`，`gpu` P50/P95/max `13.96 / 18.38 / 18.97 ms -> 10.64 / 11.25 / 11.25 ms`，0 报错（`AI_HANDOFF/evidence/ruin-perf/post-dest-opt.json`）。
  - `node tools\atomic-perf.mjs post-dest-opt --warm`：`links: []`、`>100ms` 帧 `0 / 0 / 0`，`start / burst / post` `frame` P95 `9.8 / 22.7 / 19.5 ms -> 9.1 / 17.8 / 16.6 ms`，`burst` `gpu` P50/P95 `21.04 / 22.56 ms -> 10.4 / 12.2 ms`，`post` `gpu` P50 `23.32 ms -> 13.7 ms`，`rest: 934`（前 `445`），`broken: 42819`，0 报错（`AI_HANDOFF/evidence/ruin-perf/atomic-post-dest-opt.json`）。
  - `node tools\atomic-links.mjs`（`[]`）、`node tools\high-street-check.mjs`（`brokenInit: 0`，`brokenAfter: 1156`，`errors: []`）、`node AI_HANDOFF\probes\_probe_stand_fall.mjs --logs`（`moved: 52, spun: 52, particles: 393`，`0 []`）。

### 上轮版本（DMKCFZcI）

2026-12-15 DMKCFZcI。修复碎片掉落与坍塌实时下落速度过慢：定位并修复 `src/ruin.js` 中 `stepPhysics()` 在高刷/重负载下的丢 `dt` 与配额空耗 Bug，恢复实时物理步进速度并保留丝滑插值与 P0 帧率稳定性。
- 根因与修复（`src/ruin.js`）：原实现在跳过帧时直接 `return` 丢弃 `dt`、高刷帧（6–12ms < `DT=16.67ms`）下 `world.update(dt)` 跑 0 步却白白扣除 `credit`，且 `SHARE = 0.5`、`heavy` 阈值 `12ms` 与 Chromium `onSubmittedWorkDone()` 单在途阻塞共同把大爆炸压到约 `9.8 steps/sec`（`~0.16x` 实时速度）。现引入累积 `stepDebt` 跨帧保留未消费的 `dt`、仅在实际执行 `n >= 1` 步后才扣除 `credit`、保留 `stepDebt`/`credit` 小数结余（`maxSub + 0.99`）、将 `SHARE` 提至 `0.85`、单步 `T > 8ms || surge > 0` 时限制 `maxSub = 1` 并按帧耗时动态允许双缓冲在途（`frameMs > 30 ? 1 : 4`），并在进入睡眠和 `reset()` 时清空旧 GPU 计时与步进债；未改 `src/physics/structure.ts`、`src/meadow/world.js` 与 `src/sound.js`。
- 探针扩展（`tools/debris-smooth-check.mjs`）：新增小爆炸（`radius = 12`）与大爆炸（`radius = 28`）实时 `stepsPerSec` 与 `simSpeedRatio` 采样及断言（`>= 42` 与 `>= 38`）。
- 已通过构建与探针（均为自动探针验证，非用户实机验收，未发布，未启动 C3-D）：
  - `npm run build`（`dist/assets/index-DMKCFZcI.js`）
  - `node tools\debris-smooth-check.mjs`：小爆炸 `stepsPerSec` 从 `BUCRr-kg` 90 帧后的 `~10.7–29.5` 升至 **`55.7`**（`0.928x` 实时，71 步/1.27s，`activeMoveRatio: 0.9997`，`medianAdjStepDelta: 0.185`，`card.step: 15.01ms`，`card.frame: 14.62ms`）；大爆炸（`broken: 18756`）`stepsPerSec` 从 **`9.8` 升至 `38.0`**（`0.633x` 实时，68 步/1.79s，`card.step: 23.51ms`，`card.frame: 14.5ms`）；重置误差 `0`，0 报错；已人工复核 `AI_HANDOFF/evidence/debris-smooth/collapse-{1,2,3}.jpg`。
  - `node tools\ruin-perf.mjs debris-speed`：`blast` P50/P95/max `2.0 / 6.5 / 6.5 ms`，`frame` `12.1 / 23.4 / 35.8 ms`，`gpu` `13.96 / 18.38 / 18.97 ms`，0 报错（`AI_HANDOFF/evidence/ruin-perf/debris-speed.json`）。
  - `node tools\atomic-perf.mjs debris-speed --warm`：`links: []`（0 运行时重编），`start` / `burst` / `post` 超过 100ms 帧数均为 **`0 / 0 / 0`**，`frame` P95 `9.8 / 22.7 / 19.5 ms`，`post: 150`，0 报错（`AI_HANDOFF/evidence/ruin-perf/atomic-debris-speed.json`）。
  - `node tools\atomic-links.mjs`（`[]`）、`node tools\high-street-check.mjs`（`brokenInit: 0`，`brokenAfter: 1156`，`errors: []`）、`node AI_HANDOFF\probes\_probe_stand_fall.mjs --logs`（`moved: 52, spun: 52, particles: 393`, `0 []`）。

### 上轮版本（BUCRr-kg）

2026-12-15 BUCRr-kg。碎片掉落与倒塌动画丝滑度优化：消除 WebGPU 异步回读缓冲频繁重建/GC 拷贝，并在渲染层加入 6-DOF 速度外推与指数接缝平滑，保持权威物理状态（时间回溯、时停、射线、睡眠、碰撞）不变。
- 零分配 GPU 回读缓存：`vendor/three-avbd/src/avbd3d/gpu/solver.ts` 为刚体与关节新增可复用暂存缓冲槽（`bodyStaging` / `jointStaging`，并发占用时自动回退临时缓冲）与 `readBodiesInto()`，消除每帧整组 `ArrayBuffer.slice(0)` 分配和 Staging Buffer 反复创建销毁。
- 回读版本追踪与关节降频：`vendor/three-avbd/src/lib/world.ts` 新增 `Body.poseVelInto()`、`World.poseVelInto()`、`World.jointReadEvery`、`World.readVersion` / `readStep`，并以 `for..of` 遍历替代每帧 `[...this.joints].some(...)` 数组分配。
- 6-DOF 渲染平滑与速率自适应：`src/ruin.js` 设 `world.jointReadEvery = 2`，将 `pos`/`rot` 保留为权威物理位姿，新增 `visP`/`visQ`/`velB`/`angB` 视觉缓冲：按 `readVersion`/`readStep` 估算实际物理步进速率 `simRate` 并在异步回读间隙（`readAge <= 0.068s`）以线速度+角速度外推和指数阻尼（`1 - exp(-dt * 28)`）接缝平滑（含最短期四元数对齐），同步驱动街灯、斩击半块与倒木树段；修正 `punch` 初始化顺序；未改 `src/meadow/world.js` 与 `src/sound.js`。
- 已通过构建与探针：`npm run build`（`dist/assets/index-BUCRr-kg.js`）、`node tools\debris-smooth-check.mjs`（实时非捕获模式下 282 块下落碎片 `activeMoveRatio: 0.9988`、`medianAdjStepDelta: 0.255`、重置最大误差 `0`、0 报错）、`node tools\flight-check.mjs`（全通过，0 报错）、`node tools\atomic-links.mjs`（`[]`）、`node tools\high-street-check.mjs`（`brokenInit: 0`，`brokenAfter: 1156`，0 报错）、`node tools\ruin-perf.mjs debris-smooth`（`blast` 中位/P95 `2.1 / 6.8ms`，`frame` 中位/P95 `8.3 / 23.9ms`，0 报错）、`node AI_HANDOFF\probes\_probe_stand_fall.mjs --logs`（`moved: 52, spun: 52, particles: 393`, 0 报错）。已人工复核 `AI_HANDOFF/evidence/debris-smooth/collapse-{1,2,3}.jpg`。仅自动探针与截图复核，待用户实机验收，未发布，未启动 C3-D。

### 上轮版本

2026-12-15 CKrezPxW。沙盒「主动自由飞行与悬停」：保留 `Space` 无限空中连跳、`Shift` 连按空中冲刺与技能 `aloft` 高度接管。
- 输入与飞行物理：`src/input.js` 新增 `descend`（`Alt` / `Ctrl`）与 `flightToggle`（`KeyF` 边沿触发，不破坏 `KeyF` 取消斩击 `strafe`）；`src/player.js` 新增 `flying`、`setFlight()` / `toggleFlight()`、`FLY_SPEED = 11.5` / `FLY_FAST = 22.0` / `FLY_UP = 8.5` / `FLY_UP_FAST = 13.5` / `FLY_DOWN = 9.5` / `FLY_DOWN_FAST = 14.5` / `FLY_CEIL = 120`；贴地按 `F` 平滑升空悬停，空中零输入死停悬停（`drift < 0.002m`），`Space` 升、`Alt` 降、贴地持续按 `Alt` 自动落地，飞越树木与巨石时不触发地面二维圆柱推挤，`look()` 飞行时关闭步行抬头晃动，`place()` 自动落回地面，`aloft != null` 优先接管并退回飞行态。
- 第三人称飞行姿态：`src/avatar.js` 平滑混合悬停呼吸微浮、前倾俯仰、收腿后摆与双尾衣摆飘动，保留法杖握持与全部技能手势。
- HUD、特效与主循环：`index.html` 与 `src/interface.css` 新增右上角 `#fly-tip`（`F 自由飞行` / `飞行中 · Space升 Alt降`）与底部 `#hint` 提示；`src/main.js` 接入起飞风环/零新编译着色器气流微粒、高速飞行 FOV 微张、`gustOn` 空中下潜冲刺兼容、`pages.controls` 说明与 `window.lab.flying` / `setFlight()` / `toggleFlight()`；未改 `src/meadow/world.js`、`src/sound.js` 与 `src/ruin.js`。
- 已通过构建与探针：`npm run build`（`dist/assets/index-CKrezPxW.js`）、`node tools\flight-check.mjs`（起飞 `2.2 -> 3.4m`、爬升 `13.99m`、悬停漂移 `0.0012m`、巡航/加速 `11.48 / 22.81`、飞行中 `Shift` 冲刺 `8.22m`、空中施法+重置、传送落地、神罗天征 `aloft` 接管、`Alt` 贴地自动着陆、`F` 开关与坠落半空接停全通过，0 报错）、`node AI_HANDOFF\probes\_probe_mobility.mjs`（`4/4` 通过）、`node tools\atomic-links.mjs`（`[]`，0 运行时着色器重编）、`node tools\ui-check.mjs 5551`（`book: 27`，`errors: []`）。已人工复核 `AI_HANDOFF/evidence/flight/{hover-third,cruise-third,aerial-town,hover-first}.jpg` 与 `AI_HANDOFF/evidence/ui/{play,controls}.jpg`。仅自动探针与截图复核，待用户实机验收，未发布，未启动 C3-D。

### CKrezPxW 前

2026-12-15 Dks-IYJl。P0 原子性能第二轮：消除运行时着色器重编、台词阶段渲染尖峰并优化爆破首轮物理写入。
- 着色器零重编：`src/avatar.js` 将 `staffLight` 挂回根 `scene` 并新增 `syncLight()` 仅按可见性开关 `intensity`；`src/main.js` 预热时临时显形主角与法杖以统一编译材质变体，`src/atomic.js` 扩充 `warm()` 并设 `halo.frustumCulled = false`，原子全程 `gl.linkProgram` 从 `4` 降至 `0`。
- 台词渲染消峰：`index.html` 删除重排关键帧与 `#atomic::before` 渐变伪元素、收窄 `text-shadow` 模糊半径并加 `will-change` / `contain: layout style`；`src/atomic.js` 移除 `setSubtitle()` 内 `void lineEl.offsetWidth` 强制回流并改用 WAAPI。
- 爆破首轮物理批量写入：`src/physics/structure.ts` 为 `cut` / `release` 增加可选 `wake`；`src/ruin.js` 在 `blast()` 内以 `world.batchCuts()` 延迟并去重未切断邻件唤醒，避免先上传 5143 条随即销毁的关节，`relayWork()` 同样并入 `batchCuts`；`vendor/three-avbd/src/lib/world.ts` 增加 `readInto()`、原地修改 `Body.state` 并复用重写索引缓冲；`vendor/three-avbd/src/avbd3d/gpu/solver.ts` 分离 `radiiDirty` 与 `dynamicDirty`、复用 `BodyInfo` 与上传缓冲区、掩码去重 `releaseJoints()`。
- 同条件（`--warm --twice`）与改前基线 `atomic-phase-before.json` 对比（详见 `AI_HANDOFF/evidence/ruin-perf/atomic-p0-r2{,-second}.json`）：
  - `start`（157 帧）：`>100ms` 帧 `1 -> 0 / 0`，`frame` P95/max `14.0 / 148.4ms -> 7.7 / 13.3ms`（二轮 `7.1 / 43.7ms`），`render` max `60.9ms -> 2.6 / 1.9ms`，`links` `4 -> 0 / 0`。
  - `burst`（185 帧）：`frame` P95/max `26.5 / 79.5ms -> 14.8 / 41.0ms`（二轮 `13.4 / 23.8ms`），`tick` P95/max `20.4 / 60.6ms -> 10.5 / 30.9ms`（二轮 `7.8 / 22.0ms`），`update` max `44.8ms -> 16.2 / 12.7ms`，`blast` max `25.6ms -> 15.0 / 10.3ms`。
  - `post`（150 帧）：`frame` P95/max `20.8 / 29.6ms -> 12.2 / 13.9ms`（二轮 `12.6 / 13.5ms`），`update` max `10.0ms -> 3.7 / 3.4ms`。
- 已通过构建与探针：`npm run build`、`node tools\atomic-links.mjs`（`[]`）、`node tools\atomic-perf.mjs p0-r2 --warm --twice`、`node tools\atomic-check.mjs`（默认与 `third`）、`node tools\ruin-perf.mjs p0-r2`（`blast` 中位/max `2.6 / 9.3ms`，`frame` P50/P95/max `7.5 / 20.4 / 36.3ms`）、`node tools\high-street-check.mjs`（`brokenInit: 0`，`brokenAfter: 1156`，0 报错），并已人工复核 `AI_HANDOFF/evidence/atomic-v2/new/` 与 `AI_HANDOFF/evidence/ruin-perf/atomic-p0-r2.jpg` 截图。仅自动探针与截图复核，待用户实机验收，未发布，未启动 C3-D。

### P0 原子性能第一轮（BTtWsd7T）

2026-12-15 BTtWsd7T。P0 原子性能第一轮。src/atomic.js 蓄力期预计算坑形，src/ruin.js 为碎片唤醒和地面碰撞建立空间索引，vendor/three-avbd/src/avbd3d/gpu/solver.ts 原地压缩碰撞排除表并复用缓冲区。构建、连续拆楼、街区回归和 tools/atomic-perf.mjs 通过。AI_HANDOFF/evidence/ruin-perf/atomic-{before,repeat,warm}.json。东区同条件结束后5秒物理更新P95 10.8降至6.6ms，整帧P95 20.0至20.8ms。正常入口 --warm 台词阶段175.5ms峰值，爆破76.5ms，结束后60.9ms。尚需排查台词渲染尖峰及爆破首轮物理写入，待实机验证。未发布。

### 原子性能第一轮前

2026-12-15 OpmaStZK。集市酒馆间街道细节，六盏实体灯及夜间地面暖光、两处条纹棚摊、木箱和停放的四轮货车，无马匹或驾驶。三块地基统一高度。src/structures.js、src/ruin.js、src/air.js、src/meadow/world.js、tools/high-street-check.mjs。构建与街区测试通过，初始破坏0，集市爆破命中131件、断开90处连接，照片 AI_HANDOFF/evidence/market-lane/。待实机确认，未发布，未启动 C3-D。

### 集市街更新前

2026-12-15 CKVryacS。南区新增独立庭院大宅(-28,-68)，保留原庄园，青灰屋顶、双厢房、石柱露台、花圃与两条支路。src/structures.js、src/ruin.js、tools/high-street-check.mjs。构建及街区探针通过，开局破坏0，庭院定点爆破命中116件、断开136处连接。截图 AI_HANDOFF/evidence/south-estate/。待用户实机确认，未发布，未启动 C3-D。

### 南区庭院更新前

2026-12-15 BoyitFBZ。东区粮仓后钟楼(51,88)和三间联排商铺(67,88)，共用六跨石拱廊。四面钟盘固定装饰，无走时和报时。src/structures.js、src/ruin.js、tools/high-street-check.mjs。npm run build 和街区探针通过，开局破坏0，钟楼和商铺冲击分别断开304和94处连接。取证 AI_HANDOFF/evidence/clock-arcade/。待实机检查通行、外观及性能，未发布，未加路灯摊位，未启动 C3-D。

### 钟楼街区更新前

2026-12-15 C5HF4mqm。住宅外形第一轮。src/structures.js 与 src/ruin.js，69栋住宅5种瓦色，其中30栋临街山墙木框、21栋木阳台，可重叠。未改路网、未加路灯摊位。npm run build 和 node tools/high-street-check.mjs 通过，开局破坏0，市政厅爆破1156，重置后南区爆破129。AI_HANDOFF/evidence/town-facades/。待实机外观与性能确认，未发布，C3-D未启动。

### 住宅外形更新前

2026-12-15 CefhTiFE。大范围破坏分帧处理地面碰撞、限制重载时物理排队、复用槽位直接清理旧写入。src/meadow/world.js、src/ruin.js、vendor/three-avbd/src/lib/world.ts。npm run build、tools/wide-perf.mjs、hill-perf.mjs、high-street-check.mjs 通过。AI_HANDOFF/evidence/ruin-perf/wide-{before,after,repeat}.json，东区超神罗天征31次爆破，爆破起超过100ms帧数18降至0和1。高负载下碎片物理会变慢，地形碰撞延迟，技能结束后仍有约77ms峰值，爆破前另有长帧，待实机验证，未发布。

### 大范围破坏优化前

2026-12-15 CNlDIDd1。高土坡连续攻击卡顿。vendor/three-avbd/src/lib/world.ts 用 WeakSet 标记有过关节的刚体，移除未连接地砖时跳过全城关节遍历。src/meadow/world.js 和 src/ruin.js 分离静态高度与实时变形，复用半米采样。npm run build、node tools/hill-perf.mjs after 和 node tools/high-street-check.mjs 通过。AI_HANDOFF/evidence/ruin-perf/hill-{before,after}.json，满蓄赫地形与物理调用，坡顶第二击碰撞重建241.7降至7.3ms，9击格数与地砖数一致。首击总处理仍56.6ms，待用户实机完整施法，未发布。

### 土坡优化前

2026-12-15 C0ATINx_。连续拆楼卡顿优化。src/ruin.js 加载时 flush 初始固定姿态、仅范围内读速度，src/physics/structure.ts 合并相邻焊接槽写入，vendor/three-avbd/src/lib/world.ts 增加同步 batchCuts 和公开 flush。npm run build、node tools/ruin-perf.mjs final、node tools/high-street-check.mjs 通过。AI_HANDOFF/evidence/ruin-perf/ 记录 before 和 final，10次直接爆破，爆破中位21.7到2.6ms，帧间隔P95 39.1到18.1ms，中位7.1到11.5ms。未覆盖完整技能，待实机连续施法测试。未发布。

### 连续破坏优化前

2026-12-15 BWoOrhHa。南岸庄园区新增15栋可破坏住宅，四轮累计新增69栋，支街连通西桥与庄园，移开3棵挡路或与建筑重叠的树。npm run build、node tools/high-street-check.mjs 通过，南区4段干地，重置后南区爆破0到129，7处传送点正常。取证 AI_HANDOFF/evidence/south-quarter/。待实机体验与帧率确认，未发布，暂不加装饰，未启动 C3-D。

### 南区扩建前

2026-12-15 vrbVe9Hl。西区新增15栋住宅，主街西延50米，支路接回酒馆与西桥，三轮累计新增54栋。npm run build、node tools/high-street-check.mjs 通过，西区4条采样线干地，初始破坏0，市政厅爆破1156。截图和报告 AI_HANDOFF/evidence/west-quarter/。待实机检查街区与帧率，未发布，暂不加装饰，未启动 C3-D。

### 西区扩建前

2026-12-15 B3O6SvQ_。东桥片区增加16栋可破坏住宅，连通城塞、市政厅与瞭望塔。保留旧主街山丘。npm run build 和 node tools/high-street-check.mjs 通过，4条采样线干地，初始破坏0，市政厅爆破1156。取证 AI_HANDOFF/evidence/bridge-quarter/。待实机检查密度和帧率，先扩城再做装饰，未发布，C3-D 未启动。

### 东桥扩建前

2026-12-15 BlVk4HB5。先扩城，再做路灯、摊位等。src/structures.js 增加双排主街住宅 23 栋和连接酒馆、集市、修道院、东区及东桥的道路。npm run build 和 node tools/high-street-check.mjs 通过，主街 127 个采样点干地，初始破坏 0，市政厅爆破后 1156，7 个传送点正常。AI_HANDOFF/evidence/high-street/。待实机检查坡度、街区密度和帧率，未发布，C3-D 未启动。

### 上一轮

2026-12-15 CGCfSc6f。仅新增沙盒右上角实时拆迁计数 HUD（`#ruin-tip`：`已摧毁 0 处结构`）。`index.html`、`src/interface.css` 与 `src/main.js` 接入 `syncRuinTip()`，每帧仅在 `ruin?.broken` 变化时刷新数字并在破坏增长时微亮闪烁，`resetMeadow()` 重置归零（仅沙盒且 `ruin` 可用时显示，未改核心物理或音频防护）。`npm run build` 构建 `dist/assets/index-CGCfSc6f.js`，`node tools\town-check.mjs` 探针通过（`brokenInit: 0`、`ruinHudBefore: "0"` -> `brokenAfter: 1156` / `ruinHudAfter: "1,156"`、7 个 `tourTown` 点位与外围 3 聚落干地无报错）。待用户实机游玩验收，未发布。

2026-12-15 BZz0zivn。在扩建城镇基础上新增 2 座全结构可破坏跨河石木桥（`bridgeW`、西岸连接道路与 `bridgeE`）及沙盒街区快速传送（`E` 键循环 7 个街区/石桥点位，右上角 `#town-tip` 联动提示）。`src/structures.js` 新增 `riverBridge`（河床中墩、两岸石台、纵梁、桥面木板、护栏、桥头旗杆及可行走 `floors`）；`index.html`、`src/interface.css` 与 `src/main.js` 接入 `#town-tip`、`TOWN_STOPS`、`tourTown()` 与 `KeyE` 快捷键，并暴露 `lab.tourTown` / `lab.townStops`。`npm run build` 构建 `dist/assets/index-BZz0zivn.js`，`node tools\town-check.mjs` 探针通过（`edge: 168`、`brokenInit: 0`、`brokenAfter: 1156`、外围 3 聚落及 7 个 `tourTown` 传送点全干地、0 报错），截图 `AI_HANDOFF/evidence/town/bridge_west.jpg` 已复核。待用户本地实机游玩验收与帧率确认，未发布。

2026-12-15 CqKPjLkg。扩建沙盒可游玩地图与城镇规模（`src/air.js` `MAP` 扩至 `384×384m`；`src/meadow/world.js` `EDGE` 扩至 `168m`、`TRAIL_EDGE = 116` 保留 C1–C3-C 地形与半径、`STREAM` / 水域环 / 远景森林与阴影同步外扩；`src/gather.js` 与 `src/chibaku.js` 边界夹紧外扩）。`src/structures.js` 保留原 4 座建筑并新增 12 座可破坏建筑（共 16 座建筑、4 个连通街区：酒馆、集市、铁匠铺、市政厅、粮仓、东区民居、东哨塔、南区民居、领主庄园、东翼城塞堡垒、西翼哨所、北翼村落），补齐道路广场与 `GROUND_EDGE=178` 物理地面网格。`npm run build` 构建 `dist/assets/index-CqKPjLkg.js`，`node tools\town-check.mjs` 探针通过（`edge: 168`、`brokenInit: 0`、`brokenAfter: 1156`、外围聚落干地可达、0 报错），截图位于 `AI_HANDOFF/evidence/town/`。待用户本地实机游玩验收与帧率确认，未发布。

2026-12-14 DEN5ZzHm。仅重做第 27 项「地爆天星 / 天碍震星」（`O` 键）音效。`src/chibaku-audio.js` 改用 `src/sound.js` 同源 `send`/`duck`/`thud`/`shaper`/`noise`/`hear`/`mix`/`play` 空间混响与山谷回声链路（未动守门人 Worklet/`watchdog`/`send()`），移除所有高频电子提示音：新增连续重力撕地与轨道悬停循环（`chibakuCharge`/`chibakuHover`）、合掌拍击+逆向抽气起手（`chibakuStart`）、碎岩砸入星体声（`chibakuSlab`）、压实震爆（`chibakuCrush`）、单星俯冲与天碍震星降临低通铜管咆哮（`chibakuDrop`/`chibakuTengai`）、`50–65ms` 漫画顿帧真空静音+双星对撞+灭世三路亚低音与山谷滚雷余震（`chibakuCollide`/`chibakuImpact`）及取消收尾（`chibakuCancel`）。`src/chibaku.js` 接入连续蓄力、碎岩入星与中途取消事件；`src/sound.js` 仅向 `chibakuAudio` 传递宿主混音接口。`node tools/chibaku-audio.mjs` 通过：10 类 `chibaku*` 事件齐全，离线峰值 `0.943`（`gatherRms=0.2279`、`hoverRms=0.2692`、`vacuumPreImpactRms=0.0086`、`impactBurstRms=0.503`），`sound.audit()` 坏滤波器 `0`、`nan=0`，0 报错，试听文件 `AI_HANDOFF/evidence/chibaku/chibaku.wav`；`node tools/chibaku-check.mjs default` 与 `node tools/ui-check.mjs`（27 格法术书）均通过。未实测实机外放听感与实时帧率，等待用户确认，未发布。

2026-12-14 Ctwm1Vyi。新增沙盒第 27 项「地爆天星 / 天碍震星」（`O` 键，key: `chibaku`）。左键按住合掌生黑核升空，28 道黑紫引力牵引丝 + 3 重倾斜引力环将周围物理建筑石块、树木与带草皮岩块撕裂吸上天压实成悬浮巨星（260 块碎岩 + 72 块星环碎片 + 紫电裂隙），松手悬停可自由瞄准地面落点；再点左键指哪砸哪触发再入烈焰与 2 帧黑白漫画冲击帧；悬停或下落途中点右键触发「天碍震星」，天顶裂隙降下第二颗熔岩巨星在半空撞碎初星并双星连砸碾平地形。新增 `src/chibaku.js`、`src/chibaku-audio.js`，接入 `src/spells.js`、`src/main.js`、`src/sound.js`（未动 Worklet/`watchdog`/`send()`）、`src/hud.js`、`src/hands.js`、`src/avatar.js`、`src/staff.js` 与 `tools/ui-check.mjs`（27 格法术书）。`node tools/chibaku-check.mjs`（`default`、`third`、`night` 均通过，覆盖聚星、压实、悬停、砸落、双星天碍震星碰撞与坠落、早放取消、切法术取消、重置归零与 0 报错）、`node tools/chibaku-audio.mjs`（7 类事件齐全，离线峰值 `0.5259`，0 报错，输出 `AI_HANDOFF/evidence/chibaku/chibaku.wav`）和 `node tools/ui-check.mjs`（27 格法术书与界面回归通过）均已通过，截图 `AI_HANDOFF/evidence/chibaku/{default,third,night}/` 已人工复核。捕获跳过中间帧渲染，未实测实时帧率与听感，等待用户实机验收，未发布。

2026-12-14 CH-sbX6R。仅重做绯晶花葬音效。src/bloom-audio.js 独立合成，bloom.js 去除 sigilWrite，sound.js 跳过切入通用提示，未改守门人。tools/bloom-audio.mjs 五次晶裂、释放、四次推进、合苞和绽放顺序通过，无旧符阵事件，离线峰值 0.515。tools/bloom-check.mjs 通过。AI_HANDOFF/evidence/bloom/new/bloom.wav。未发布，听感待确认。

2026-12-14 BnYEONKb。沙盒第 26 项绯晶花葬 I。左键按住预览，1.35 秒满蓄，松开向前延伸至 30.4 米。晶路逐段冲击，合苞 0.42 秒后四层绽放、碎晶雨。src/bloom.js、spells、hud、main 和 sound 的独立 cue，未动音频防护。Vite 独立构建后同步 dist，5551 可玩。tools/bloom-check.mjs night 和 third 最终构建通过，短按、满蓄、取消、重置和收尾无错误。tools/bloom-audio.mjs 离线峰值 0.4903。最后调整音频之前已通过日间第一人称和 tools/ui-check.mjs 26 格法术书。AI_HANDOFF/evidence/bloom/。捕获跳过中间帧渲染，未实测实时帧率和听感，等待用户确认，未发布。

2026-12-14 4gsImO0P。仅重做 ] 原子演出。src/atomic.js、src/page.js、src/interface.css。六束聚光、落剑近景、远景紫白爆心、退光俯瞰，保留原音频和破坏。node tools/atomic-check.mjs 和追加参数 third 两次通过，检查提前取消、低语、光穹和解除锁定，AI_HANDOFF/evidence/atomic-v2/ 含新旧截图与报告。捕获模式跳过中间帧渲染，未验证实时帧率与听感。落剑近景仍可见角色原法杖。5551 本地，未发布，待实机验收。

2026-12-14 CDyGURRM。沙盒 UI 改版。标题、暂停、设置、操作说明、常驻五格法术栏和 Tab 法术书。P 暂停，支持画质、法术栏、准星、提示、镜头震动，保存在 small-magic.settings。src/interface.css、index.html、src/main.js、src/menu.js、src/hud.js、src/duel-hud.js。独立目录 Vite 构建后同步到 dist。node tools/ui-check.mjs 在 5551 通过，1280×720 与 640×480，法术书 25 个图标、鼠标和键盘选择、设置刷新保留、缺失对战资源时回退沙盒。证据 AI_HANDOFF/evidence/ui/。未验证真实对战、手柄和用户实机体验。未发布，等待确认。

2026-12-14 D1B-mt2r。Q 空震全景倾斜和地形破坏。src/quake.js 从脚下向四周扩散，满蓄地形半径 64m、物件冲击 80m。src/meadow/world.js 的 buckle 写入地形高度、裸土和回滚记录，保护脚下和岸边。air、fx、main、page、spells 与地形统一表现全景翻动，保留上一版无语音音效。AI_HANDOFF/evidence/quake-wide/ 含截图和测试记录。14641 点首发回落后 9328 点高差至少 5cm，三次后 10719 点，两次采样无新增淹水点，lab.reset() 调用游戏重置函数后无残留超过阈值，未验证实体 R 键。24 项非原子技能回归无报错，5551 本地可用，未发布，待实机验收。

2026-12-14 1HyCGYW0。Q 空震改为横向双翼同时撕开，满蓄两边各 52 米，朝向在释放时锁定。src/quake.js、meadow/world.js 的 gash 可选断层、page.js 横向剪切、hands/avatar 双手外拉。sound.js 新增无语音双声道破裂与低频冲击。AI_HANDOFF/evidence/quake/ 内 result.json、aerial.png、crest.png、sound.wav。左右 19 和 39 米地面采样均有抬升和下陷。24 项非原子回归无报错，未发布，实机听感待确认。

2026-12-14 CQ2n5LTc。新增单人第 25 项空震 Q。左键短按 4 段，按住 1.6 秒满蓄松开 10 段，2.1 秒自动释放一次。蓄力时切技能取消。src/quake.js 生成空气裂纹与前方地裂，page.js 画面剪切，main.js 镜头及掌心定位，spells/hud/staff/hands/avatar/sound 接入。_probe_quake.mjs 两种视角、手动释放、取消、自动释放不连发、地形破坏、音频检查通过，24 个非原子法术回归无报错。AI_HANDOFF/evidence/quake/。未发布，待实机确认。

2026-12-14 b9y6r8sV。修复替身时停时旧碎片累计休眠时间，解除后悬空。src/ruin.js 只累计参与本轮模拟的休眠计时，解除固定时清零，入睡前检查线速度和角速度。_probe_stand_fall.mjs --logs 连续两轮 52 个刚体、393 个粒子恢复运动，末轮判定悬空 51 个，原地未动 0。23 项常规法术无错。记录 AI_HANDOFF/evidence/world14/build b9y6r8sV-logs-fall-summary.json 和 regression-fall.json。实机待确认，未发布。

2026-12-14 Dhcdc2J_。修复替身时停期间再次出拳带动旧碎片。main.js 分开全局和本轮命中时间，theworld.js 管理命中周期，ruin.js 暂停非本轮刚体与树，保留速度，fx.js 冻结旧粒子。土块池用尽时不回收已冻结的碎块。AI_HANDOFF/probes/_probe_stand_local.mjs 和 --logs 验证倒树和木段、打空、另一棵树、附近六轮及恢复。AI_HANDOFF/evidence/world14 下 build Dhcdc2J_ 开头的 JSON 与截图、result-local.json、regression-local.json。23 项常规回归无报错，待实机确认。

2026-12-14 DAjdjWhH。删除替身攻击合成人声，只保留拳风、打击和终拳低频。src/stand-impact.js 黑金冲击线和碎片替换旧命中圆环、贴图及通用粒子。专项五次命中、收拳零残留、时停恢复和两段离线音频均无报错。取证 AI_HANDOFF/evidence/world14/DAjdjWhH，待实机确认，未发布。

2026-12-14 替身攻击音效前版 DEnWRAC5。替换起手与连拳旧声源，原创合成短喊、拳风、闷击和终拳。AI_HANDOFF/evidence/world14/attack.wav 为独立攻击试听，stand.wav 为整段，离线无报错，专项五拳及恢复正常。未还原动画配音，听感待用户确认。

2026-12-14 替身·世界，前版 BaD2aSRO，未发布，待实机确认。按 T 选中，左键召唤和解除，右键五连拳。src/stand-rig.js 原创金甲替身、流光与时停波纹，src/theworld.js 现身、架势、出拳与收尾，src/sound.js 仅替身音效。没有原案素材，未复刻角色或配音。AI_HANDOFF/evidence/world14 含截图、专项及回归 JSON、离线音效。时停 0、恢复 1、五次命中事件、第三人称已检查，23 项常规法术无报错，离线音频峰值 0.596，无音频错误。C3-C 仍待确认。

2026-12-14 手部更新，构建 C6wUkzwX。src/hand-rig.js 实现连续指面、拇指对掌和关节限位，src/hands.js 调整第一人称，src/avatar.js 调整手臂和握杖。游戏使用动态手部，art/Nocturne/Nocturne_Hands.blend 是可编辑手型副本，每次单独启用一个形态键。保留原始 Nocturne.blend。

Blender 5.3 制作的原创角色 Nocturne 已接入沙盒。源文件 art/Nocturne/Nocturne.blend，游戏资源 public/people/nocturne.glb，改动 src/avatar.js 和 src/main.js。待实机验收。

## 前序技能

苍（C）、赫（N）、虚式·茈（B）已在原技能上重做，等待实机确认。仍为 24 个法术。苍使用局部向内折射与碎石卷吸，赫在碰撞点扩散压力波，茈由双核合流并沿准星贯穿，保留地形开沟。

## 上一阶段记录

已按用户要求将 **「原子」（`]` 键）重做为《想要成为影之实力者》原版「I... AM... ATOMIC.」演出**，构建为 **`p3qcUAeP`**：
- **`src/atomic.js` 动画原版全段重构**：
  1. **暗影史莱姆黑刃魔剑（`0.0s–1.85s`）**：3D 漆黑蓝紫电弧太刀显现于角色身前，2000 颗蓝紫魔力微粒与电弧丝向剑尖疯涌凝聚；
  2. **12 环立体球形魔圈笼 + 86 米地面法阵（`1.85s–3.25s`）**：标志性蓝紫球形同心魔法环笼展开笼罩全域，天幕压暗至暗夜深蓝，黑刃高举蓄势；
  3. **终焉低语三段演出（`3.25s–5.25s`）**：电影上下黑边切入，逐拍呈现 **`I . . .`**（外扩蓝青声纳光环）→ **`I   A M . . .`**（紫色魔圈全域向剑尖极速收束压缩）→ 魔剑直插大地震心 + **`A T O M I C .`**（`0.38s` 绝对真空静默、世界流速降至 `0.04`、横贯全屏蓝紫变形耀斑）；
  4. **78 米蓝紫核光穹顶 + 140 米贯天光柱爆发（`5.25s–8.4s`）**：采用防白曝 `NormalBlending` 半透明深蓝电紫核光穹顶吞没整片村庄与山谷 + 140 米贯天光柱 + 3 道破云上升光环 + 巨型弹坑与 `973` 块建筑毁灭；
  5. **蓝紫余烬余波（`8.4s–11.4s`）**：穹顶与黑边丝滑退场，留下一片幽蓝余烬与巨坑。
- **`src/sound.js`**：新增 `atomicWhisperSnd`（`I AM...` 心跳低频 + 收束抽空 + 晶铃；`ATOMIC.` `0.36s` 真空绝对静音 + 极细晶针）与 `atomicBrassDropSnd`（影之实力者标志性金属失真铜管低音核爆轰鸣；未触碰 Worklet、`watchdog`、`send()`）。

目前 **「原子《影之实力者》原版重做」（`]`）**、**「符阵巨阵与凌空画符升级」（`[`）**、**「双形态领域展开重做」（`G`）**、**「完全体·须佐能乎」（`U`）**、**「王之财宝 3D 准星直瞄」（`Z`）**、**「右键防返回/前进加固」**、**「无限跳 + Shift 连按冲刺」**、**「星河夜空切换」（`L`）**、**「神罗天征」（`X`）**、**「麒麟」（`K`）** 与 **C3-C 西南林缘花甸** 均等待用户实机验收。不自行开始 C3-D。

## 当前断点

手型 8 段切换采样、握杖、第三人称、苍赫茈和 23 项非原子回归无运行错误，站立及行走握点间距均为 0。截图和报告见 AI_HANDOFF/evidence/HANDS/final/、AI_HANDOFF/evidence/LIMITLESS/hands/。待用户实机确认，未发布。

上轮 CvqXqGwa。_probe_nocturne.mjs 检查 14 个分件、视角切换与赫蓄力。握杖探针站立及行走握点偏移 0.018m，苍施法隐藏法杖。23 项非原子法术回归无错。取证 AI_HANDOFF/evidence/NOCTURNE/。尚未发布。

前序技能构建 BJyvWt80。苍 13/13、赫 15/15、虚式·茈 17/17，三个专项探针 page-errors 均为空。另有 8 个画面采样、23 个常规法术回归、原子专项 6/6 和地图扩边回归。证据在 AI_HANDOFF/evidence/LIMITLESS/，最终采样图在 after/。无头测试静音，音效听感和操作手感待实机确认。未发布。

- 工作目录：`D:\SmallMagic-Handoff-20261207`
- 当前构建：`D1B-mt2r`
- 构建入口：`dist/assets/index-D1B-mt2r.js`
- 本地预览：`http://127.0.0.1:5551/?sandbox`
- 源码状态：64 个文件；24 个正常法术入口 + `L` 星河夜空 + 无限跳/连按冲刺 + 右键防返回/前进加固
- 前序技能涉及 src 下的 blue、red、purple、limitless、spells、main、page、sound 模块和 babylon 初始化时的重复几何转换。新增 _probe_limitless.mjs。
- 上轮改动文件：`src/atomic.js`、`src/sound.js`、`AI_HANDOFF/probes/_probe_atomic_anime.mjs`
- 原子原版重做专项探针（`AI_HANDOFF/probes/_probe_atomic_anime.mjs`）：**6/6 检查全通过**（暗影黑刃与球形魔圈正常、`I... → I AM... → ATOMIC.` 三段低语 + 黑边真空冻结、`78m` 蓝紫核光穹顶爆发 + `973` 块建筑破坏、完整归零清黑边、0 报错）
- 上轮回归探针：`_probe_spell_regression.mjs` 覆盖 23 项，原子另测（0 报错）；`_probe_map_expansion.mjs` **全项通过**（0 报错）；4 张取证截图人工复核通过（`AI_HANDOFF/evidence/ATOMIC_ANIME/`）
- 当前限制：上述改动与前序新增功能均尚未取得用户实机验收结论

## 已完成

- 「原子」（`]` 键）《影之实力者》原版 I... AM... ATOMIC. 重做、三段低语真空与金属低音核爆音效及全套验证。
- 符阵（`[`）、双形态领域展开（`G`）、完全体·须佐能乎（`U`）、王之财宝 3D 中心圆点直瞄、右键防返回/前进加固、沙盒无限跳 + Shift 连按冲刺、次元斩·绝（`J`）、星河夜空（`L`）、神罗天征（`X`）、麒麟（`K`）与 C3-C 西南林缘花甸原样保留。

## 下一步

先确认 V 切换视角，之后检查走跑跳、持杖和施法动作穿插。面部暂停。未经确认不开始 C3-D。

## 不要做

- 不重做 C1、C2、C3-A、C3-B。
- 不自行开始 C3-D。
- 不恢复卓特拉客或守护结界。
- 不改 `src/sound.js` 的守门人 Worklet、`watchdog`、`send()` 防护。
- 不删除苍、赫、茈、领域展开、替身·世界、原子、符阵等现有系统。
- 不把自动截图或探针通过写成用户实机验收。
- 不在没有用户明确要求时部署 `jasperbo.top`。
- 不创建 git commit 或 push，除非用户明确要求。

















## 2026-12-16 独立宣传片（待用户审片）

沿用 5551 的 Cg9ZadQT，未改源码和 dist，未发布。promo/Small-Magic.mp4 与 Small-Magic-share.mp4，24 秒 720p24。小镇、冰封、生长、夜间符阵。promo 内顺序执行 node shoot.mjs、node score.mjs、node edit.mjs 可重制主片。576 帧 lab.errors 为空，成片解码、抽帧与音量检查通过。原游戏验收状态不变，不开 C3-D。

## 2026-12-16 第二版宣传片交接给 Gemini

接手请读根目录 [GEMINI_PROMO_V2.md](./GEMINI_PROMO_V2.md)。第一版保留，第二版目标为 45～60 秒，最后用「原子」作高潮。目前仅完成文档及环境、源码核对，尚未试拍、制作或导出 V2。建议先单独试拍原子。游戏构建 Cg9ZadQT 与验收状态不变。

## 2026-12-16 第二版电影级宣传片交付（待用户审片）

沿用现有构建 `Cg9ZadQT`（`dist/assets/index-Cg9ZadQT.js`），未改 `src/`、`dist/`、游戏音频防护及 V1 文件（V1 `Small-Magic.mp4` / `Small-Magic-share.mp4` SHA-256 核对完全不变），未发布，不开 C3-D。
- 交付文件：`promo/v2/exports/Small-Magic-V2.mp4`（1920×1080、24 fps、1248 帧、52.02 秒、194,791,331 字节、SHA-256 `63BED04DC9DF57265B066D728420F41E687CDC5D559C34B5536DBCD68FACA283`）与 `promo/v2/exports/Small-Magic-V2-share.mp4`（1080p 分享版、48,633,742 字节、SHA-256 `B0CBB3C33CF261F6665B47DECB9EBF39A7006D96C748A7A8CFAE38DA358F8767`）。
- 视觉与分镜：11 镜 52 秒（清晨草地掠过揭示小镇 → 角色肩侧与法杖环绕特写 → 低机位小路跟拍 → 冰河时代升镜 → 第一人称生长复苏 → 日轮断界拔刀慢放与全景爆破 → 星河夜空与「次元斩·绝」46 道银蓝斩网/收刀「咔哒」延迟崩解 → 静谧夜景留白 → 低角半环绕接镜 → 第三人称「原子」高潮与爆发首秒 2 倍慢放 → 星河余波与 `SMALL MAGIC / REMIX` 片尾）。全部 4 页拍摄 0 报错；「次元斩·绝」于第 648 帧（27.00s）精确收刀「咔哒」、第 651 帧延迟崩解；「原子」于第 966 帧（40.25s）精确触发 `struck=true`、第 967–1014 帧 2 倍慢放、第 1137 帧后干净解锁。
- 声音与复核：使用游戏内置 CC-BY 4.0 实录管弦与竖琴曲目（`evening-fall.ogg`、`fate-and-fortune.ogg`、`agnus-dei-x.ogg`）搭配离线采集的全部真实游戏原声（`frost-growth-game.wav`、`solar-game.wav`、`jce-game.wav`、`atomic-game.wav` 及 `public/sfx/step1..5.ogg`）与动态侧链避让混音（`score-v2.f32`，19,968,000 字节；「次元斩·绝」收刀瞬间留短促管弦呼吸突出「咔哒」声）。双版本 FFmpeg `-xerror` 解码与 `volumedetect`（均值 `-18.1 dB`、峰值 `-1.8 dB`）通过，并人工复核 `overview.jpg`、`jce.jpg`、`atomic.jpg`、`cover-v2.jpg`。无头环境无法外放试听，音频仅做数值检查。
- 复现命令：在 `promo/` 目录顺序执行 `node shoot-v2.mjs`、`node score-v2.mjs`、`node edit-v2.mjs`。
- 验收区分：本轮 V2 宣传片**待用户实机播放审片与听感确认**；原游戏 `Cg9ZadQT` 实机验收状态保持不变。
