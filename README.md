# WAKE / 破浪 · 1.3　夜幕都市

**[下载 Windows x64 版](https://github.com/XDnotPatrickStar/WAKE/releases/download/v1.3.0/WAKE-Windows-x64-v1.3.zip)** · [历史发行版](https://github.com/XDnotPatrickStar/WAKE/releases) · [驾驶指南](dist/驾驶指南.txt) · [SHA-256](SHA256SUMS.txt)

解压完整压缩包后双击 `WAKE.exe`。所有场景、音乐和物理模拟都在本机运行。也可以用 Edge 或 Chrome 直接打开解压后的 `WAKE.html`。

![夜幕都市实机画面](docs/night.jpg)

**夜幕都市** 全程为月夜。沿滨水灯带驶过摩天轮、观景塔和桥下拱廊。夜图的时段按钮锁定，切回其他赛道后会恢复先前设置的正午或日落。

![四条赛道、星级与驾驶路线](docs/circuits.jpg)

**第一次玩**　默认选中夜幕都市，按 Enter 开赛。已有记录会沿用上次选择的地图。可按 G 选图，或用命令行参数 `WAKE.exe --night` 直接进入夜幕都市主菜单。按 W 加速、A 和 D 转向，出弯后按住 Shift 冲刺。穿过粉色闪电，用 E 释放道具。可以按 Q 回望对手，再决定何时留下漩涡。

| 赛道 | 赛道难度 | 单圈 | 驾驶要点 |
| --- | --- | --- | --- |
| 珊瑚湾 | ★☆☆☆☆ | 1.81 km | 贴着浅滩过长弯，留意灯塔附近的码头 |
| 双环港 | ★★★☆☆ | 2.23 km | 八字航线在斜拉桥下交叉，沿小地图高亮航线选择出口 |
| 熔岩峡 | ★★★★★ | 2.39 km | 连续急弯穿越石拱，在瀑布附近的短浪上提前调整艇身 |
| 夜幕都市 | ★★★★☆ | 2.85 km | 出弯后留足冲刺能量，抓住滨河直道的超车机会 |

按 **G** 打开选图页，**← / →** 直接切图，**I** 切换 AI 难度，**X** 在单场和四站巡回杯间切换。道具竞速和纯 AI 竞速都能开杯赛。自选首站，其余三站随机排序。积分相同时先比夺冠次数，再比最后一站的名次。

![道具竞速实机画面](docs/rush.jpg)

道具和补给对所有选手开放。浪涌在蓄力后冲击附近选手，漩涡留在艇后，护盾能抵消攻击和解除减速，超频补满能量并增强推进。为保留追赶机会，后排选手抽到超频的概率更高。不同场次改变对手走线、冲刺意愿和抢道时机，玩家与对手共用物理、碰撞和过门判定。

![日落时分的珊瑚湾竞速实机画面](docs/gameplay.jpg)

本版提供正向与反向环岛、正午与金色日落、极速挑战、喷射冲刺和 3 个离线音乐电台。按 Shift 冲刺，B 换台或关台，N 换歌。在主菜单按 V 换向，前三张图可按 T 切换时段。经典动力继续使用原版正向记录，极速及反向使用独立的键保存计时、分段和幽灵。

## 发行版

| 版本 | 内容 | 获取 |
| --- | --- | --- |
| 1.3.0 | 夜幕都市、星级难度、四站巡回杯 | [发行包](https://github.com/XDnotPatrickStar/WAKE/releases/tag/v1.3.0) · [源码](https://github.com/XDnotPatrickStar/WAKE/tree/v1.3.0) |
| 1.2.0 | 道具竞速、三站巡回杯、双环港、熔岩峡和新版 AI | [发行包](https://github.com/XDnotPatrickStar/WAKE/releases/tag/v1.2.0) · [源码](https://github.com/XDnotPatrickStar/WAKE/tree/v1.2.0) |
| 1.1.0 | 喷射冲刺、8 门极速挑战、反向赛道、日落、3 个离线电台 | [发行包](https://github.com/XDnotPatrickStar/WAKE/releases/tag/v1.1.0) · [源码](https://github.com/XDnotPatrickStar/WAKE/tree/v1.1.0) |
| 1.0.0 | 经典动力、六艇竞速、计时赛和自由驾驶 | [发行包](https://github.com/XDnotPatrickStar/WAKE/releases/tag/v1.0.0) · [源码](https://github.com/XDnotPatrickStar/WAKE/tree/v1.0.0) |

每个标签均保存对应的源码和原始 `dist` 目录。1.0 的模块化游戏源码根据项目历史恢复，各版本的网页均已重新构建并与各自原始 ZIP 中的 `WAKE.html` 逐字节核对。安装游戏请选择 Release 下的 `WAKE-Windows-x64-*.zip`。

## 运行与构建

- 发行目录 `dist` 不需要 Node.js、Python、开发服务器或联网。Windows 版使用系统 WebView2 和 .NET Framework。保留目录内的 DLL 与许可文件。
- 源码使用 ES Modules。若重建依赖，在该目录运行 `npm ci`。执行 `npm run build` 更新单文件 HTML。页面包含渲染引擎、全部游戏模块、内联样式及程序化生成的场景、贴图和声音。
- 在 Windows PowerShell 运行 `./build.ps1` 还会编译 x64 EXE，并复制 WebView2 加载组件。缺少本地 SDK 时会从微软 NuGet 获取锁定版本。窗口图标已经随源码提供，若要重新生成可用 `node tools/icon.mjs`。
- Windows 版存档采用 WebView2 专用用户数据目录。验证模式使用单独的 `tests/NativeCheck`，与正式版记录隔离。

## 模块

| 文件 | 功能 |
| --- | --- |
| src/sim.js | 100 Hz 固定步进、船体局部阻力、推进、浮力、俯仰、横滚、滑移、碰撞、计时门和 AI 驾驶 |
| src/tracks.js、src/series.js | 赛道坐标、选图路线、四站积分排名及道具栏 |
| src/items.js、src/itemFx.js | 道具抽取、使用与 AI 决策、浪涌和漩涡作用范围、批量渲染 |
| src/city.js、src/bloom.js | 夜间建筑灯光、摩天轮、滨水拱廊与多尺度泛光 |
| src/sea.js | 海面自适应网格、定向波、半浮点尾流纹理、实时镜面反射、基于深度的折射和焦散、云层环境贴图 |
| src/effects.js | GPU 水幕与喷溅、边缘速度线、镜头水滴、引擎及多普勒变化、水声和提示音 |
| src/radio.js | 三个电台、六首分段编曲、实时 Web Audio 乐器、换台过渡和自动续播 |
| src/craft.js | 六种涂装、骑手骨骼与四肢反向运动学 |
| src/islands.js、src/life.js、src/course.js | 岛礁、植被、度假村、码头、船只、鸟群、赛道设施 |
| src/main.js | 输入、游戏循环、姿态插值、追尾镜头、地图与 HUD、成绩、幽灵、画质调节 |
| src/Windows.cs | Windows 窗口、全屏和本机验证流程 |

## 水体与驾驶

七组带有二次波峰修正的定向波叠成海面。CPU 与 GPU 使用同一份参数。船头、船尾、左右舷和中心的采样决定浮力弹簧、俯仰力矩和横滚响应。高速时艇身滑上水面，越过浪峰后推进与横向抓力随接触减少，重新入水后产生阻尼、喷溅和音效。

各艇记录带时间戳、速度及接水程度的轨迹。波脊向两侧传播，最长保留 7 秒。GPU 将近处轨迹叠加成高度与泡沫场。物理端在附近轨迹上计算同一波形并叠加到其他艇的采样点。图形采用实时高度场和粒子近似，折射取自程序化浅滩深度场，焦散来自动态扭曲的光纹。模型没有进行全体积流体求解，泡沫与独立水滴不单独参与碰撞。

## 验证

- `npm run pace` 在不同的随机种子、地图、方向及难度下进行 72 场六艇比赛。执行 `node tests/pace.mjs 3 classic` 测试经典动力。
- `npm run items` 验证道具拾取、预警、格挡、受击保护及四张图的正反向比赛。
- `npm run cup` 在 Edge 中跑完整的四站道具杯赛，检查赛道切换、道具、积分和结算。
- `node tests/records.mjs` 使用隔离浏览器和模拟存档，验证旧版记录和多条赛道的存档隔离。
- `node tests/lap.mjs battle hard jet map=2 sunset` 通过实时键盘事件跑日落熔岩峡挑战难度道具赛。将 map 改为 1 跑双环港。
- `npm run night` 检验五种模式、夜景锁定、四图星级、方向和时段恢复。可用 `node tests/lap.mjs battle hard jet map=3` 进行 1080p 实时按键驾驶测试。
- `npm test` 连续模拟六艇航行 180 秒。
- `node tests/handling.mjs` 对比前艇尾浪开启和关闭时的驾驶响应，再覆盖三档难度的完整比赛。
- `node tests/play.mjs verify full` 用本机 Edge 在 1920 × 1080 验证四种模式、两套动力、电台选择、暂停、幽灵、重试、结算和帧时间。流程中有加速模拟，帧时间采样段按实时速度运行。
- `node tests/lap.mjs jet sunset` 以冲刺跑日落竞速。用 `node tests/lap.mjs trap reverse jet` 测试反向测速门。
- `node tests/lap.mjs` 通过真实键盘事件进行实时两圈闭环驾驶。脚本读取艇位并控制按键，不调用游戏内 AI 驾驶或跳过物理步进。
- `dist/WAKE.exe --verify` 打开独立测试窗口，检查主菜单和六艇起跑后退出。性能数据和截图在 `tests` 下。

