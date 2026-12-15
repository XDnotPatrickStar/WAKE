# 破浪 · 构建与验证

[游戏主页](../README.md)　/　[版本记录](releases.md)

## 运行与构建

- 发行目录 `dist` 不需要 Node.js、Python、开发服务器或联网。Windows 版使用系统 WebView2 和 .NET Framework。保留目录内的 DLL 与许可文件。
- 源码使用 ES Modules。若重建依赖，在该目录运行 `npm ci`。执行 `npm run build` 更新单文件 HTML。页面包含渲染引擎、全部游戏模块、内联样式及程序化生成的场景、贴图和声音。
- 在 Windows PowerShell 运行 `./build.ps1` 还会编译 x64 EXE，并复制 WebView2 加载组件。缺少本地 SDK 时会从微软 NuGet 获取锁定版本。窗口图标已经随源码提供，若要重新生成可用 `node tools/icon.mjs`。
- Windows 版存档采用 WebView2 专用用户数据目录。验证模式使用单独的 `tests/NativeCheck`，与正式版记录隔离。

项目使用仓库锁文件中的 Three.js、esbuild 与 Playwright Core。测试在 Windows 上调用本机 Edge。执行构建命令前，请在项目根目录打开 PowerShell。

```powershell
npm ci
npm run build
./build.ps1
```

## 模块

| 文件 | 功能 |
| --- | --- |
| src/sim.js | 100 Hz 固定步进、船体局部阻力、推进、浮力、俯仰、横滚、滑移、碰撞、计时门和 AI 驾驶 |
| src/tracks.js、src/series.js | 赛道坐标、选图路线、八站积分排名及道具栏 |
| src/items.js、src/itemFx.js | 道具抽取、使用与 AI 决策、浪涌和漩涡作用范围、批量渲染 |
| src/storm.js、src/weather.js | 淘汰计时与结算、风暴强度、雨幕与闪电 |
| src/coral.js、src/harbour.js、src/caldera.js | 彩翼帆桥、港区货轮和起重机、火山地形和熔岩特效 |
| src/rainforest.js | 雨林、索桥、飞瀑与神庙遗迹 |
| src/peaks.js | 砂岩石林、天然拱桥、列车和热气球 |
| src/cloudcity.js、src/clouds.js | 云端水城、云海、水道边缘和天幕瀑布 |
| src/tactics.js | AI 路线、避让、防守与冲刺决策 |
| src/rivals.js、src/rivals.css | 宿敌赛程、奖励与界面 |
| src/gallery.js、src/galleryHall.js | 三维展厅、奖杯、头盔和当前座驾 |
| src/whitebay.js | 白湾竞技场建筑、观众和实时名次屏 |
| src/career.js、src/club.js、src/grandprix.css | 赛事规则、结算、存档与档案 |
| src/ceremony.js、src/ceremony.css | 赛前镜头、起跑灯、慢动作和领奖台 |
| src/shop.js、src/catalog.js、src/shop.css | 定价、试装和购买 |
| src/studio.js、src/garage.js、src/styleKit.js、src/tuning.js | 车库、模型预览、造型、方案与物理参数 |
| src/city.js、src/bloom.js | 夜间建筑灯光、摩天轮、滨水拱廊与多尺度泛光 |
| src/sea.js | 海面自适应网格、定向波、半浮点尾流纹理、实时镜面反射、基于深度的折射和焦散、云层环境贴图 |
| src/effects.js | GPU 水幕与喷溅、边缘速度线、镜头水滴、引擎及多普勒变化、水声和提示音 |
| src/radio.js、src/airplay.js | 六个电台、24 首分段编曲、实时 Web Audio 乐器、换台过渡和自动续播 |
| src/craft.js | 动态涂装、部件和号码布、骑手骨骼与四肢反向运动学 |
| src/islands.js、src/life.js、src/course.js | 岛礁、植被、度假村、码头、船只、鸟群、赛道设施 |
| src/main.js | 输入、游戏循环、姿态插值、追尾镜头、地图与 HUD、成绩、幽灵、画质调节 |
| src/Windows.cs | Windows 窗口、全屏和本机验证流程 |

## 水体与驾驶

七组带有二次波峰修正的定向波叠成海面。CPU 与 GPU 使用同一份参数。船头、船尾、左右舷和中心的采样决定浮力弹簧、俯仰力矩和横滚响应。高速时艇身滑上水面，越过浪峰后推进与横向抓力随接触减少，重新入水后产生阻尼、喷溅和音效。

各艇记录带时间戳、速度及接水程度的轨迹。波脊向两侧传播，最长保留 7 秒。GPU 将近处轨迹叠加成高度与泡沫场。物理端在附近轨迹上计算同一波形并叠加到其他艇的采样点。图形采用实时高度场和粒子近似，折射取自程序化浅滩深度场，焦散来自动态扭曲的光纹。模型没有进行全体积流体求解，泡沫与独立水滴不单独参与碰撞。

## 验证

[1.7.0 驾驶与 AI 对照结果](validation-1.7.md)　/　[1.7.1 性能与音乐验证](validation-1.7.1.md)

- `node tests/classics.mjs` 验证三条经典赛道的正向晴天与反向雷雨六艇完赛。
- `npm run hall` 测量展厅进门延迟，验证换装、领奖和重新进入。
- `npm run radio` 在离线音频环境合成完整曲库并检查切歌。
- `node tools/bake-hall.mjs` 可重新生成展厅反射贴图。仓库已附带烘焙结果，正常构建可以跳过。

- `npm run sky` 在独立 Edge 存档中跑完全部对决并检查展品与车库。测试会通过临时成绩解锁最终对决和全收藏，不影响玩家存档。
- `npm run rivals` 验证最终对决条件、限定装备、首胜结算及旧档兼容性。
- `npm run tactics` 评估多艇走线、跟车队列、横向距离及超车。可追加 `-- --duel` 单独测试两艇对决。
- `node tests/wake-equivalence.mjs <1.6源码目录>` 比较相同输入下的玩家跟浪物理，`node tests/traffic.mjs <1.6源码目录>` 比较相同控制策略遇到新旧 AI 时的实际跟浪机会。

- `npm run career` 检查经济、等级、限定奖励、重复结算和存档故障。
- `npm run gp` 使用 Edge 临时档检查八项赛事、跨图分站、总决赛和页面尺寸，后半段通过临时提高声望来验证全部赛程。
- `npm run shop` 验证试装、购买、取消、重载与旧方案兼容。

- `node tests/storm.mjs` 验证菜单、八艇开赛、倒计时、暂停、淘汰和夺冠、夜景与天气切换。
- `node tests/wakepass.mjs` 用同一条尾浪对照直线跟浪的速度与能量变化，检查节能、交叉航线、岸线、贴尾保护、障碍与腾空。追加 `full` 覆盖八图、正反向、两种动力及三档 AI。

- `npm run garage` 验证外观、旋转缩放、方案编辑与跨图保存。用 `npm run tuning` 跑 216 种调校的直道、弯道和峡谷单圈回归。
- `node tests/tide.mjs` 在隔离存档中分别测试逆潮使用、预警与护盾抵消。
- `npm run pace` 在不同的随机种子、地图、方向及难度下进行 144 场六艇比赛。执行 `node tests/pace.mjs 3 classic` 测试经典动力。
- `npm run items` 验证道具拾取、预警、格挡、受击保护及八张图的正反向比赛。
- `npm run cup` 在 Edge 中跑完整的八站道具杯赛，检查赛道切换、道具、积分和结算。
- `node tests/records.mjs` 使用隔离浏览器和模拟存档，验证旧版记录和多条赛道的存档隔离。
- `node tests/lap.mjs battle hard jet map=4 sunset` 通过实时键盘事件跑日落尖峰峡谷挑战难度道具赛。将 map 改为 1 跑双环港。
- `npm run night` 检验六种模式、夜景锁定、八图星级、方向和时段恢复。可用 `node tests/lap.mjs battle hard jet map=3` 进行 1080p 实时按键驾驶测试。
- `npm test` 连续模拟六艇航行 180 秒。
- `node tests/handling.mjs` 对比前艇尾浪开启和关闭时的驾驶响应，再覆盖三档难度的完整比赛。
- `node tests/play.mjs verify full` 用本机 Edge 在 1920 × 1080 验证四种模式、两套动力、电台选择、暂停、幽灵、重试、结算和帧时间。流程中有加速模拟，帧时间采样段按实时速度运行。
- `node tests/lap.mjs jet sunset` 以冲刺跑日落竞速。用 `node tests/lap.mjs trap reverse jet` 测试反向测速门。
- `node tests/lap.mjs` 通过真实键盘事件进行实时两圈闭环驾驶。脚本读取艇位并控制按键，不调用游戏内 AI 驾驶或跳过物理步进。
- `dist/WAKE.exe --verify` 打开独立测试窗口，检查云端水城主菜单和八艇起跑后退出。性能数据和截图在 `tests` 下。
