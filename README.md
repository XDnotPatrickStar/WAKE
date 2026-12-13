# WAKE / 破浪 · 1.0

第三人称水上摩托竞速游戏。沿珊瑚湾的岛礁和码头穿过 24 道检查门，与五名 AI 选手争夺两圈比赛的冠军。也可以选择计时赛挑战自己的幽灵艇，或在自由驾驶里试试三种海况。

**[下载 Windows x64 版](https://github.com/XDnotPatrickStar/WAKE/releases/download/v1.0.0/WAKE-Windows-x64-v1.0.zip)** · [版本说明](https://github.com/XDnotPatrickStar/WAKE/releases/tag/v1.0.0) · [驾驶指南](dist/驾驶指南.txt)

![珊瑚湾六艇竞速实机画面](docs/gameplay.jpg)

解压完整的 ZIP，双击 `WAKE.exe`。保留同目录的 DLL 和网页。Windows 启动器使用系统自带或已安装的 WebView2 运行时。也可用 Edge 或 Chrome 打开 `dist/WAKE.html` 离线游玩。

按 W 加速，S 刹车或倒车，A 和 D 转向，空格侧滑，C 切换视角，R 复位，Esc 暂停。自由驾驶时按 1、2、3 切换海况。

## 源码和构建

本标签包含原始发行目录和恢复的 1.0 源码。重新构建的 `WAKE.html` 已与原始 Windows 压缩包中的游戏文件逐字节核对。发行包保留原始的 EXE、运行库和说明文件。

使用 Node.js 和 npm 执行 `npm ci`，再运行 `npm run build` 生成离线游戏网页。Windows x64 还可在 PowerShell 中运行 `./build.ps1` 编译启动器，首次构建需要下载指定版本的 Microsoft WebView2 SDK。运行 `npm test` 模拟六艇航行，`npm run handling` 检验尾浪对照和三档 AI 难度，`npm run verify` 在本机 Edge 中验证游戏流程。

| 文件 | 功能 |
| --- | --- |
| `src/sim.js` | 100 Hz 驾驶物理、波形、持久尾浪、AI 和碰撞 |
| `src/sea.js` | 海面高度场、动态反射、浅滩折射和焦散 |
| `src/craft.js`、`src/effects.js` | 骑手、艇身、喷溅、引擎及环境音效 |
| `src/course.js`、`src/islands.js`、`src/life.js` | 赛道、海岛、码头与动态景物 |
| `src/main.js`、`src/Windows.cs` | 游戏循环和 Windows 窗口 |

[查看 SHA-256 校验值](SHA256SUMS.txt)。第三方许可随 `dist` 一同保留。
