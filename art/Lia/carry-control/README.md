# 莉娅 · 抱书行走控制

[本机预览](http://127.0.0.1:5568/carry-control/) 或双击 index.html。按住 W 或「按住前进」，松开收步。点「连续走」可持续行走，再点「收步」结束。可切换全身、抱书和脚步，拖动旋转，滚轮缩放。

复用 carry-idle 和 carry-transition 的 GLB。将 Root 和 Atlas 的前进分量同步剥离，累计路程驱动地面刻度。起步从 0.81 秒开始，2.55 至 3.65 秒循环，每周期 1.23 米。在同一支撑相位跳至 4.75 秒收步，7.5 秒回到待机。短按也走完最短 1.64 米。收步期间持续按住可在站稳后重启。当前仅直线跟随预览，未接入游戏。

从项目根目录运行 node art/Lia/carry-control/build.mjs 重建独立页面。若 5568 未运行，执行 node tools/serve.mjs art/Lia 5568 127.0.0.1。运行 node art/Lia/carry-control/check.mjs 重建并用浏览器复测。check.json 中 peak 和 back 为每帧最大前进和后退距离，gap 为左手骨原点在书本坐标系中的最大相邻帧位移，单位均为米。未重新检查全部网格碰撞。
