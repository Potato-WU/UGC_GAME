# 乱世问鼎 · 第一幕前端

平台：**微信小游戏**（负责人 2026-11-27 拍板）。界面用 PixiJS 7 画在 Canvas 上；前端只走四个接口契约，不带任何规则和本地数据。

## 目录

| 目录 | 是什么 |
| --- | --- |
| `mg/` | **小游戏版源码**（正式）。`mg/src/`：plat 平台层（wx / 浏览器两套）、px（贴图、精灵、文字）、world（据点地图：高度场、分块地面、景物、肌理）、ui（顶栏底栏、四页、全部弹层、局势、开场选址、新手引导） |
| `src/` | 共用的契约层（`api/`：命令表、四个入口、读模型缓存 `store.js`、时间 `time.js`）+ 网页版界面（演示与设计稿，不再加新功能） |
| `styles/`、`index.html` | 网页版样式与入口（只走 http） |
| `assets/` | 美术资源（建筑、零件、地形、人物、界面、场景）。小游戏里放进分包 `res/` |
| `ref/`、`TASK_GEMINI.md`、`PROMPT_START.md` | 早期效果图与任务书（已被本目录的实现取代，留作对照） |

## 小游戏怎么跑

```bash
cd luanshi/mg
npm ci
node build.mjs --assets       # 打包到 luanshi/minigame/，并把 assets 复制进分包 res/
```

然后用微信开发者工具打开 `luanshi/minigame/`（appid 先用测试号）。后端地址设 `globalThis.__LS_API_BASE__`。

浏览器里自测：起一个静态服务器指向 `luanshi/`，打开 `mg/dev.html`。

本地演示（带模拟后端）用 `node build.mjs --mock`，需要 `luanshi/local/mock/`——它**不进仓库**（仓库代码只走契约）。

## 接口契约

`POST /api/command`、`GET /api/state`、`GET /api/config`、`POST /api/quote`。命令清单见 `src/api/commands.js`；读模型聚合见 `src/store.js`（含新加的 `powers` 局势）。配置包新增 `layouts`（每个起事地点两张版图：地形、格点高度 `heightV`、地基与区限、村子、关隘、远山）、`startSites`、`countyMap`，说明见 `docs/乱世问鼎/补充/`。

## 还没做 / 没验证

- 微信开发者工具与真机都没跑过（本机没有开发者工具）；只在浏览器里按小游戏的方式跑通了全流程自测（42 步）。
- 地形分块在运行时用 Canvas 2D 画，中低端机可能掉帧，计划改为构建期预烘焙。
- 离线时军师自动应对局势动向（《局势与多方博弈》第四节）还没做。
- 新规则（地理修正、山寨、城破、收服里坊、局势）还没进 `docs/乱世问鼎/tools/sim_act1.mjs`。
