# UGC_GAME

## 文档

- [游戏策划案](docs/游戏策划案.txt)：《协议纪元》游戏设计文档（2026-11-17 版），含设计支柱、世界观、授权系统、四种 AI 理念、国家模型、经济规则、政策、事件、控制权、外交、排名与首版范围。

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
