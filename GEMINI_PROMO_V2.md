# 给 Gemini｜Small Magic remix 第二版电影宣传片

交接日期 2026-12-16 · Windows PowerShell · 项目根目录 `D:\SmallMagic-Handoff-20261207`

## 先看这里

用户看过第一版，评价“还可以”，随后明确要求“那就按你说的做一版电影级的宣传片，最后用原子作为高潮。”因剩余额度有限，用户决定交给 Gemini 接力。请直接制作并交付能播放的第二版 MP4，保留第一版。

**交接断点**　第一版完成。第二版只核对过运行环境、技能源码、拍摄接口和时序。尚未创建 V2 脚本、试拍、录音、渲染或导出。下面的 52 秒分镜是建议方案，可以按实拍效果调整。不要把示例命令、预计帧号或旧探针当作 V2 的测试结果。

**先做一件事**　看完 `promo/Small-Magic.mp4`，随后单独试拍第三人称「原子」，确认施法者、剑尖、光穹边缘和余波都能看清，再拍前面的铺垫。先确定高潮的声音和落点，倒排音乐。避免整片渲完才发现技能取消或镜头被覆盖。

### 任务范围

- 45～60 秒横版，以 1920×1080 原生渲染、24 fps 为制作目标。包含角色特写、低机位跟拍、环绕、慢动作、魔法爆发卡点、原创配乐与片名。原子之后仅留余波和片尾。沿用游戏实际角色和场景。
- 只做宣传片。先读根目录 AGENTS.md 及它规定的交接文件，尤其 CURRENT_TASK.md 末尾。沿用现有 dist，不改 src、游戏音频防护、玩法和资源，不做 C3-D，不覆盖 V1，不提交或发布。交付后在 CURRENT_TASK.md 和 CODEX_HANDOFF.md 追加结果，用户审片与游戏实机验收分别记录。
- 交接时 dist/index.html 指向 `index-Cg9ZadQT.js`。早期文档的 C6wUkzwX 已过时。若接手时构建又变了，核对实际文件与本地服务，不回滚。交接时 5551 返回 HTTP 200。沿用现有服务，无须为视频重新构建游戏。

## 1　现场与素材

| 路径 | 实际内容 |
|---|---|
| promo/Small-Magic.mp4 | V1 主片，24 秒，1280×720，24 fps，54,227,947 字节 |
| promo/Small-Magic-share.mp4 | V1 分享版，13,288,888 字节 |
| promo/review.jpg、cover.jpg | 第一版抽帧总览及片尾封面 |
| promo/frames/0.jpg 至 575.jpg | 576 张第一版画面，数字文件名无补零，按数字排序。可做参考，正式 1080p 请重拍 |
| promo/shoot.mjs | Playwright 无头拍摄、固定时间步、镜头与技能、导出 WebGL 画布 |
| promo/score.mjs、score.f32 | 程序合成音乐及音效，48 kHz 双声道交错 float32，小端无文件头。第一版没有录游戏原声 |
| promo/edit.mjs | Canvas 叠字、暗角、转场、片尾与 FFmpeg 编码。使用相对当前工作目录的路径 |
| tools/no-pointer-lock.mjs | 无头测试防止抢占用户鼠标，保留 guard(chromium) |
| tools/atomic-check.mjs、winter-check.mjs、solar-review.mjs | 查看真实技能调用方式，探针会写自己的取证目录，优先读源码，不拿探针截图当成片 |

PowerShell 预检。交接时 Node v24.20.0，Edge 与项目内 FFmpeg 存在。以下操作无需全局安装 FFmpeg 或 Python。

~~~powershell
Set-Location 'D:\SmallMagic-Handoff-20261207'
Select-String -Path dist/index.html -Pattern 'assets/index-.*js'
curl.exe -fsS 'http://127.0.0.1:5551/?sandbox&capture' | Select-String 'assets/index-.*js'
Test-Path 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
Set-Location promo
node -e "for(const p of ['playwright-core','@napi-rs/canvas'])console.log(require.resolve(p))"
$ff = (Resolve-Path '.\node_modules\@ffmpeg-installer\win32-x64\ffmpeg.exe').Path
& $ff -version | Select-Object -First 1
Get-FileHash .\Small-Magic*.mp4
~~~

若 5551 无服务，在项目根目录执行以下命令，随后重新核对 HTTP 和构建号。若端口上已有其他项目，换空闲端口并同步修改拍摄 URL。

~~~powershell
Start-Process -FilePath node -ArgumentList 'tools/serve.mjs','dist','5551' -WorkingDirectory 'D:\SmallMagic-Handoff-20261207' -WindowStyle Hidden
~~~

### V2 文件隔离

建议把脚本放在 **promo 这一层**，命名 `shoot-v2.mjs`、`score-v2.mjs`、`edit-v2.mjs`，这样现有导入与依赖查找方式不变。工作目录固定在 promo。将输出全部放进 `promo/v2/`，下设 shots、audio、review、exports。用 Node 的 fs.mkdirSync(path,{recursive:true}) 创建目录。

**不要原样运行旧脚本。** shoot 写 frames，score 写 score.f32，edit 以 -y 覆盖主片和封面。先逐个替换所有读写路径。新版编码先写临时 MP4，成功后再改名。旧主片与分享版 SHA256 如下，结束后复核。

~~~text
Small-Magic.mp4        AC6BAC1F8016FC8779F5F2E6B76A049AEAFEC43B75917CFCF325B963D046160E
Small-Magic-share.mp4  76A8A703218E5B54A79298C76FDE3CFCDFC8F6C053FC2880EEA44376F8EFD8EB
~~~

## 2　建议分镜｜从一朵花到整座山谷

52 秒 × 24 fps = 1248 帧，从 0 到 1247。时间段左闭右开。让同一座小镇反复出现，给观众一个直观的尺度。前半段建立角色和环境，后半段把注意力集中到施法者身上。少用技能名称轮播，留出画面呼吸的时间。

| 秒 | 帧号（含首尾） | 画面与剪辑 | 声音 |
|---|---|---|---|
| 0–4 | 0–95 | 清晨草地低空掠过，前景花草形成视差，升起后露出红顶小镇 | 风声和稀疏的三音动机，第一秒不急着上鼓 |
| 4–7 | 96–167 | 侧后方绕到角色肩侧，挑手、杖或面部轮廓最清晰的角度，避免穿模 | 加入衣料、脚步或铃音 |
| 7–10 | 168–239 | 沿小路低机位并行跟拍，最后切回背后，保持运动方向 | 脚步带入节拍 |
| 10–14 | 240–335 | 冰河时代。贴近施法动作，再升高看冰线越过花田，留半秒看白色远景 | 蓄力后加冰裂和低鼓 |
| 14–18 | 336–431 | 同地形接生长，冰雪退去，第一人称杖尖与花瓣从近到远 | 冰裂尾音变成清亮泛音 |
| 18–23 | 432–551 | 日轮断界。近景看蓄力，动作峰值轻微慢放，切侧面全景看光轨 | 加快节奏，动作峰值对重拍 |
| 23–29 | 552–695 | 入夜，先给银河，再仰拍符阵展开。光柱落下后切暗，亮度留余地 | 弦乐上行，符阵落点只给次强拍 |
| 29–32 | 696–767 | 回到安静夜景，角色在下三分之一，远处保留镇子或山脊 | 抽掉鼓点，保留空气感 |
| 32–35 | 768–839 | 低角度半环绕，向施法者靠近，切进技能自带镜头 | 低频脉冲逐渐靠近 |
| 35–40.25 | 840–965 | 原子收束、阵列、三次节拍。最后约 0.43 秒压暗停顿，保留剑尖 | 三个短音逐次收紧，最后抽空，别提前落鼓 |
| 40.25–42.25 | 966–1013 | 爆发后前 1 秒游戏时间做 2 倍时长慢放，镜头拉远，光穹越过地平线 | 第 966 帧附近落全片最强重音，低频冲击加空间尾响 |
| 42.25–47.4 | 1014–1137 | 恢复正常速度，留完整光穹、天柱和退潮，最后让角色重新可辨 | 余震逐渐散开，开头动机回来 |
| 47.4–52 | 1138–1247 | 暗场浮现 SMALL MAGIC，下面小字 REMIX。至少两秒稳定可读，最后淡出 | 留混响，不再安排爆点 |

以上以剪辑帧为准，1138/24 约为 47.42 秒。若实拍中技能启动有一两帧偏移，以监测到的首次 struck 和画面为准整体调整音画。第一版已有草地、冰封、复苏、夜空，第二版优先提升镜头运动和节奏层次。

## 3　拍摄接口与接续办法

参考 src/main.js 的 window.lab 以及 promo/shoot.mjs。用无头 Edge 打开 `http://127.0.0.1:5551/?sandbox&capture`，等 window.lab?.ready，超时可设 90 秒以上。在 capture 下手动推进时钟，设置 viewport 1920×1080、deviceScaleFactor 1，先检查 renderer.domElement.width 和 height 确认实际分辨率。先低分辨率试拍找角度，再按最终尺寸重拍。记录 pageerror、shader 错误、lab.errors 和镜头起止状态。

- 预热约 25 帧后开始保存。每帧在同一次 page.evaluate 内先更新相机和输入，再 lab.step(dt)，立即读取 lab.renderer.domElement.toDataURL('image/jpeg',.96)。用 Buffer.from(data.split(',')[1],'base64') 写盘。画布不含 DOM 字幕、菜单和准星，所需字幕另排。
- lab.third=true 显示角色。自由镜头 lab.view([x,y,z],[tx,ty,tz]) 使用世界坐标，目标跟随 lab.walker.feet，镜头高度对照 lab.ground(x,z)，避免穿地。用正弦余弦围绕角色做平滑弧线，缓入缓出。近景先试距角色 1.8～3 米、高 1.2～1.6 米。低机位先试离地 0.35～0.6 米。实拍检查草叶遮挡和墙体。
- lab.view() 无参数恢复游戏镜头。lab.setNight(true,true) 立即切夜，白天用 false,true。运动用 p.keyboard.down('w') 和 up('w') 配合固定步进，结束务必松开。第一人称施法需取消自由镜头并设 lab.third=false，否则可能不显示手杖。
- 冰封与复苏共用同一场景。其他有破坏或锁定的技能建议另开 capture 页面，复用浏览器进程。每镜记录坐标、朝向、日夜、dt、技能触发帧和实际保存帧数。若中断，重拍缺失镜头或从镜头起点重放状态到断点，不直接跳过模拟。
- 常速 dt=1/24，半速 dt=1/48。要加速时可用多个小步进后存一帧。不要靠重复静帧做慢动作。拍摄时不要照搬 atomic-check.mjs 中暂时跳过 post.render 的加速方法，正式素材每帧都要出图。

在浏览器页面上下文中按 key 找技能，避免序号漂移。以下是接入示例，需写入自己的 V2 脚本。

~~~js
const s = lab.spells
function selectSpell(key) {
  const index = s.keys().indexOf(key)
  if (index < 0) throw new Error('找不到技能 ' + key)
  s.select(index)
}
~~~

| 技能 | key / 快捷键 | 触发参考 |
|---|---|---|
| 冰河时代 | frost / 2 | press 后立即 release，约 0.75 秒蓄力，扫过全图还需约 4.2 秒。4 秒镜头可取精华或按 V1 每帧步进 0.05 秒 |
| 生长 | growth / 4 | 沿用冻结场景 press 再 release，观察解冻前沿，参照 tools/winter-check.mjs |
| 日轮断界（前面对话称太阳剑） | solar / 逗号 | 参照 tools/solar-review.mjs，按住 90 个 1/60 秒步长即 1.5 秒后松开。在 24 fps 下为 36 帧，动作尾段多录余量 |
| 符阵 | sigil / [ | V1 在第 360 帧 press，第 410 帧 release，约 2.08 秒。注意俯仰和符阵上沿 |
| 原子 | atomic / ] | 第三人称先恢复默认镜头再 press，保持超过 1 秒再 release，持续步进到结束。短按可能取消 |

### 原子是交付重点

当前 src/spells.js 调用 atomic.begin(walker.feet, camera)，src/atomic.js 把 origin 和 impact 都复制为施法者位置并校正地面高度。选开阔地，保留远山与村镇做尺度参照。**施法前必须 lab.view() 解除自由镜头**，否则 src/main.js 的 !free 判断会阻止技能的自动拉远。先让正常镜头稳定几帧再触发。不要把准心当成爆心。

按 src/atomic.js 的 AT 常量，游戏内时间和建议成片位置如下。慢放只加在爆发后的第一秒。

| 游戏秒 | 事件 | 成片秒 |
|---|---|---|
| 0.95 / 1.85 | 聚集、压缩阶段边界 | 35.95 / 36.85 |
| 3.25 / 4.00 / 4.82 | 阵列与三个节拍 | 38.25 / 39.00 / 39.82 |
| 5.25 | BURST | 40.25 |
| 6.25 | 建议在此恢复常速 | 42.25 |
| 8.40 | AFTER | 44.40 |
| 11.40 | END | 47.40 |

建议在第 840 帧保存 t=0 附近的起始画面，后续按目标时间差推进。第 966 帧对应 5.25 秒，第 1014 帧对应 6.25 秒。若使用先 step 后保存的逻辑，注意首帧偏差。逐帧记录 lab.spells.__atomic 的 t、phase、lineBeat、struck、domeVisible、locked。参照 tools/atomic-check.mjs 检查 3.4、4.6、5.15、5.65、6.9、8.7、9.55、11.55 秒附近。额外录到 11.55 秒后确认退出锁定，剪辑时舍弃多余帧。

## 4　声音、合成与导出

1. V1 仅用 score.mjs 合成声音。V2 建议分音乐、环境、法术冲击三层，保留可单独调音的文件。先定 40.25 秒冲击，再回填铺垫。停顿时音乐和低频一起收掉，爆发后保留余响。若用游戏原声，检查拍摄结果后再决定是否补音，避免同一重击叠两遍。
2. 可选原声路径。默认 capture 不启用声音。单独试用 `?sandbox&capture&sound=16` 录原子片段，确认 lab.sound 存在。每步用 await lab.stepSound(dt) 替代 lab.step，不能两者都调。推进总时长含预热须小于 16 秒。最后 await lab.sound.finish() 返回 {wav,peak}，Node 用 Buffer.from(wav,'base64') 写 WAV。参见 src/main.js 与 src/sound.js。此离线录音路径本次未试。声音按模拟时间生成，慢放段须单独对齐，或把冲击与尾响按剪辑时间重排。失败就用原创合成补齐，不改游戏声音模块。
3. 改写 score-v2 时，V1 中 N=R*24、和弦循环、事件秒数、淡出都要更新。52 秒双声道 48 kHz float32 应为 19,968,000 字节。按最终片长统一计算，使用耳机或音箱检查爆音与音量突变。
4. 改写 edit-v2 时统一定义 W=1920、H=1080、FPS=24、COUNT=1248。同步改 createCanvas、drawImage、FFmpeg 输入尺寸、帧循环、渐变、标题位置、字幕、安全边距、遮幅、封面时刻和淡出。可在绘制 1080p 原图后只对字幕装饰层使用 g.scale(1.5,1.5) 复用旧坐标。检查中文字体能显示。遮幅不要盖住手、剑尖和光穹边界。
5. 复用旧脚本的 RGBA 管道、stdin 背压等待和退出码处理。主片建议 libx264、CRF 16～18、yuv420p、AAC 192k、+faststart。单独导出分享版，保留 1080p。建议文件名见下。每镜单独缓存，逐帧读写，避免一次载入全部原图。

## 5　交付前检查

以下命令在 promo 目录运行，假定已创建建议目录、主片与 FFmpeg 变量。校验失败要定位并重导，不能只报脚本正常退出。

~~~powershell
$ff = (Resolve-Path '.\node_modules\@ffmpeg-installer\win32-x64\ffmpeg.exe').Path
$main = '.\v2\exports\Small-Magic-V2.mp4'
$share = '.\v2\exports\Small-Magic-V2-share.mp4'
& $ff -hide_banner -i $main -c:v libx264 -preset fast -crf 23 -maxrate 8M -bufsize 16M -pix_fmt yuv420p -c:a copy -movflags +faststart $share
if ($LASTEXITCODE -ne 0) { throw '分享版导出失败' }
foreach ($file in @($main,$share)) {
  & $ff -hide_banner -xerror -i $file -map 0:v:0 -map 0:a:0 -af volumedetect -f null NUL
  if ($LASTEXITCODE -ne 0) { throw "解码失败 $file" }
}
& $ff -i $main -vf 'fps=1/2,scale=384:216,tile=5x6' -frames:v 1 '.\v2\review\overview.jpg'
& $ff -ss 39 -i $main -vf 'fps=4,scale=384:216,tile=4x5' -frames:v 1 '.\v2\review\atomic.jpg'
Get-Item $main,$share | Select-Object FullName,Length
Get-FileHash .\Small-Magic*.mp4
~~~

- 看总览和高潮逐帧图，完整播放一次。核实片长、帧数、音视频轨道、字幕、动作连续性、无穿模、无浏览器 UI、无意外黑帧或长时间纯白。检查最强一击是否确实落在原子，尾音是否自然结束。若环境不能试听，明确写出仅做了数值检查。
- 保留主片、分享版、封面、总览、高潮抽帧、重制脚本与实际运行命令。给用户中文简报和可点击的本地文件链接。说明哪些环节已验证、哪些仍待审片，不把自动检查称为用户验收。
- 若额度或进程中断，在 v2 下记录已完成镜头、最后有效帧、缺失镜头、现有文件及下一条可执行命令。避免让下次接手者从头渲染。
