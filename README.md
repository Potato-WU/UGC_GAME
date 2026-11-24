# UGC_GAME

## 文档

- [《协议纪元》完整策划方案](docs/协议纪元完整策划方案.md)（2026-11-20 版）：世界观与时间线、四国与二十座城邦设定、四个 AI、玩法、微信小游戏界面、主线、分支与十二个结局、大事件与小事件库、一周 MVP 范围。
- [《乱世问鼎》第一幕「黄巾起义」策划案](docs/乱世问鼎/第一幕策划案.md)（2026-11-23 初稿）：六种出身、长经营节奏与七个历史节点、多人赛季、人才与兵种、据点与经营数值、前端页面与新手引导、演示用节点时间轴。附录：[汉末世界地图](docs/乱世问鼎/汉末世界地图.md)、[汉末人物志](docs/乱世问鼎/汉末人物志.md)。地图基于 Esiymbro 的 CC BY-SA 4.0 原图绘制。

## 协议纪元 · 镜海城邦（city2d）

四国二十座城邦的竖屏城市经营小游戏，纯静态网页，无需构建。

- 在线试玩：开启 GitHub Pages 后访问 `https://potato-wu.github.io/UGC_GAME/`（会自动跳到游戏）。
- 直达某座城：在地址后加 `city2d/index.html#city/<城邦id>`，例如 `#city/qingchuan`。城邦 id 见 [city2d/src/registry.js](city2d/src/registry.js)。
- 玩法、项目结构与素材说明见 [city2d/README.md](city2d/README.md)。

### 本地运行

游戏使用 ES 模块和 Web Worker，不能直接双击 `index.html` 打开，需要用任意静态服务器在仓库根目录启动，例如：

```powershell
npx http-server -p 8080
```

然后访问 http://localhost:8080/city2d/index.html 。不要使用 5180 端口：该端口在本机开发时会改用 `.webp.png` 预览副本，仓库中不包含这些副本。

### 仓库内容说明

仓库只包含运行所需的代码与标准 WebP 贴图。PNG 原画（assets_src）、预览副本、测试缓存和制作日志未上传。
