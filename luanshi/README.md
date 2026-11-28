# 乱世问鼎 · 第一幕前端（微信小游戏）

《乱世问鼎》第一幕「黄巾起义」客户端工程。基于 **PixiJS 7** 全 Canvas 渲染，面向**微信小游戏**平台，并支持在浏览器中直接联调演示。前端仅通过四组标准 HTTP 契约与服务端交互，不承载业务规则与本地持久化状态。

## 目录结构

| 目录 / 文件 | 说明 |
| --- | --- |
| `mg/` | **正式微信小游戏源码**：`plat.js`（微信 / 浏览器双端适配）、`px.js`（贴图/精灵/字体封装）、`world/`（等距高度场地图、分块缓存、建筑与城内异象）、`ui/`（顶栏底栏、五大页签、升帐与事件弹层、选址开场、新手引导） |
| `src/` | 公共契约通信层（`api/`：69 条命令清单、四接口封装、读模型缓存 `store.js`、时间工具 `time.js`）与早期网页版原型参照 |
| `assets/` | 游戏美术资源（建筑、地形、人物立绘、UI 切图、场景图）；打包小游戏时自动分包至 `minigame/res/` |

## 构建与运行

```bash
cd luanshi/mg
npm ci
node build.mjs --assets   # 打包生成 luanshi/minigame/ 并同步分包资源 res/
```

- **微信开发者工具**：导入 `luanshi/minigame/`（可使用测试号），将后端服务地址配置至 `globalThis.__LS_API_BASE__`。
- **浏览器联调与自测**：将 `luanshi/` 静态目录与 `luanshi/server/` 后端（`/api/*`）挂载于同一端口后，打开 `mg/dev.html` 即可完整游玩（已完成全链路浏览器 E2E 验收，0 控制台报错、50/50 接口请求 `200 OK`）。

## 接口契约

前端仅依赖后端暴露的四个标准接口（命令清单见 `src/api/commands.js`，演示重置见 `POST /api/reset`）：
- `POST /api/command`：发送玩家指令并返回最新状态信封
- `GET /api/state`：同步读模型聚合状态（含 `player / stronghold / army / talent / events / advisor / world / powers / council / siege` 等）
- `GET /api/config`：拉取地图版图（`layouts`）、起事地点（`startSites`）、郡图（`countyMap`）与建筑/事件配置
- `POST /api/quote`：建造/升级/拆除等操作的实时成本与可行性报价
