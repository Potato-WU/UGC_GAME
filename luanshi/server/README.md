# 乱世问鼎 · 本地演示后端

前端（`luanshi/` 网页版、`luanshi/mg/` 小游戏版）只做前端：它只说四个接口，
规则、状态、时间、随机数都在后端。这个目录就是那份后端的**本地演示实现**——
零依赖、纯内存、一条命令起来，用来联调、跑 E2E、给评委看效果。

> 目录：`luanshi/server/`；入口：`index.js`；数据：`data/config.js`；状态机：`engine/state.js`。

## 快速开始

```bash
node luanshi/server/index.js          # http://127.0.0.1:8090
LS_PORT=8092 node luanshi/server/index.js   # 换端口（Windows PowerShell: $env:LS_PORT=8092）
npm test                              # = node selftest.js，67 条命令逐条打 HTTP
```

零依赖：只要 Node 18+（用到内置 `fetch` 的是 selftest，服务本身连 `fetch` 都不用）。

## 前端怎么连

| 前端 | 地址 | 说明 |
|---|---|---|
| 小游戏版（正式界面） | `luanshi/local/mg.html?server=1` | 新版五场所：城池 / 军帐 / 郡图 / 名册 / 史书 |
| 小游戏版（纯前端） | `luanshi/local/mg.html?auto=1` | 走浏览器内 mock，不需要本服务 |
| 网页版 | `luanshi/demo.html?server=1&auto=1` | 旧底栏，只作对照 |
| 自定地址 | 任意页面 `?server=1&api=http://127.0.0.1:8092` | 前端读 `globalThis.__LS_API_BASE__` |

跨端口已开 CORS（`*`），静态页随便用哪个端口起（仓库里 `luanshi/local/serve.mjs` 是本地静态服务器，未入库）。

## 接口

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/healthz` | 自检：`pid / uptime / stateVersion / xunIndex / commands / handlers / req / cmds / errs` |
| GET | `/api/config?ver=` | 配置包：建筑 26 种 ×1–10 级、兵种 7、出身 6、起事点 3、郡图、版图 7 套、节点 7、阵型/战术 |
| GET（或 POST） | `/api/state?since=` | 读模型信封 |
| POST | `/api/command` | `{ type, reqId, payload }` → 信封；**同一 `reqId` 幂等** |
| POST | `/api/quote` | `{ type, payload }` → `{ ok, data }`（build/army/march/refit） |
| POST | `/api/reset` | 清档（联调/自测用） |

信封字段（前端 `src/store.js` 按这个吃）：

```json
{
  "ok": true, "seasonId": "local", "countyId": "nanyang-1",
  "stateVersion": 12, "xunIndex": 15, "serverNow": 0, "nextXunAt": 0,
  "node": { "id": 1, "name": "甲子起事" }, "xunInNode": 2,
  "configVer": "local-2026-11-28.1", "demo": true,
  "patch": { "player": {}, "stronghold": {}, "army": {}, "talent": {}, "events": {},
             "advisor": {}, "world": {}, "battle": null, "log": [], "powers": {},
             "council": {}, "lastBattle": null, "siege": null }
}
```

`patch` 永远含这 **13 个聚合**（前 10 个是老前端就在用的，后 3 个是这一版新增：廷议、上一场战斗、攻坞）。

## 命令面（67 条）

以 `luanshi/src/api/commands.js` 为唯一清单（kind = read/write/quote/demo）。
除基础经营外，这一版新增：

- **廷议**：`council.open / ask / refute / adopt / overrule`（3 议题 × 3 主张 × 3 座次；追问花次数、对质要证据、采纳定死议题；`asks/refutes` 是**剩余次数**，另给 `asksUsed/refutesUsed`）
- **场面**：`event.probe`（每个场面 3 次，逐个人/处揭开真相）+ `event.decide`（揭示后才解锁的新选项）
- **攻坞**：`siege.start / pledge / finish / abort`（进兵路线 → 立军令状 → 交指令表复算 → 写 `lastBattle`，中途 `stronghold.layout='wubao'`，结算切回 `county_*`）
- **军师对抗**：`advisor.report / challenge`、`lord.confess`、`foe.spy / sow / lure`
- **阵营与展示**：`camp.choose`、`demo.jump / clock / event / visit`、`army.lineup`、`battle.prep`

未知命令返回 `{ ok: false, reason: { code: "UNSUPPORTED" } }`；单命令异常被捕获成 `ok:false`，进程不退出。

## 时间与数值约定

- **1 旬 = 60 秒**（正式服 5 小时）。`state` 每次请求先推进整数旬并结算。
- 报价里的工期 `min` 与真实秒数是 `1 分 = 6 秒`；`build.quote` 同时返回 `sec` / `secPerMin`，前端直接用 `sec`。
- `settleDue()` 在**每次 state/命令响应**都跑：地块 `dueAt<=now → built`（`demolishing → empty`），训练槽同理，并给 `plot.pct` / `army.slots[].pct`（0–1）。
- 每旬八步：产出 → 口粮 → 断粮 → 人口 → 完成项 → 道心/追剿 → 讨伐 → 政令点。

## 自测

```bash
node luanshi/server/selftest.js                 # 没起就自己拉一个（8090）
LS_BASE=http://127.0.0.1:8092 node luanshi/server/selftest.js
```

逐条打 **67 条命令** + 4 条报价 + 13 项健壮性断言（`reqId` 去重、未知命令、异常输入、`/api/reset` 后 `NO_PLAYER` 等），
结果追加写到 `selftest-report.md`（脚本同目录，`LS_REPORT` 可改）。当前结果：**67/67 PASS，FAIL 0，SKIP 3（前置资源不足），健壮性 13/13**。

## 目录

```
luanshi/server/
  index.js        HTTP 服务（/healthz、/api/*、CORS、reqId 幂等、stdout 日志）
  api.js          命令分发 + 信封补全（保证 13 个聚合齐全）+ 军师战绩牌/榜单/场面装饰
  core.js         状态机外壳：CONFIG、时钟、settleDue、资源与日志、base 命令
  council.js      廷议（议题/主张/座位/追问/对质/采纳/拍案）
  siege.js        攻坞（路线、军令状、结算、版图切换、史书落笔）
  battle.js       临阵（三段抉择、布阵与战术）
  misc.js         其余命令（人才、军队、地图、世界、事件、演示、结局…）
  data/config.js  配置包（建筑/兵种/版图/郡图/节点/阵型，可换真配置表）
  engine/state.js 内存状态机（本地演示用；正式版换数据库 + 真引擎，规则不变）
  selftest.js     67 条命令自测
```

## 已知简化（本地演示的边界）

| 项 | 本地实现 | 正式版 |
|---|---|---|
| 存档 | 进程内存，单档；`/api/reset` 清空 | 数据库 + 账号会话隔离（`token → player`） |
| 时钟 | 60 秒/旬，进程内推进 | 5 小时/旬，整旬边界结算 + 离线补算 |
| 数值 | 规则可跑通，数值是简化版 | 以统一目标表与对拍为准 |
| 廷议 | 议题/主张由规则生成，权重简化 | DSL 配置的事件库 + 各方真实动机 |
| 场面 | 只做了少量场面的台词/事实/新选项 | 全部事件场面 |
| 攻坞 | 路线 × 军令状 × 指令表复算（简化战斗模型） | 完整战斗模型 + 战报 |
| 多人 | 无 | 玩家/机器人玩家、同盟、交易 |

## 与四条架构不变式的关系

1. **层按 (server, county) 分**：信封里 `seasonId/countyId` 已带，状态机内部按季/县分档。
2. **所有变更走命令**：没有"直接改字段"的读接口；`reqId` 幂等保证重试安全。
3. **引擎是纯函数**：时间与随机数由外层注入（`core.js` 的时钟 + 种子），`engine/state.js` 不做 I/O，方便换真库。
4. **`configVer` 随信封下发**：配置升级后前端能识别并重拉 `/api/config`。
