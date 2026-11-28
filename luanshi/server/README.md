# 《乱世问鼎》第一幕本地演示后端

零依赖、单玩家内存演示服务端（Node.js 22+），作为《乱世问鼎》第一幕的唯一规则裁决源，不依赖外部数据库或第三方大模型 API，重启即清档。

## 快速启动与自动化测试

```powershell
# 启动后端服务（默认监听 http://127.0.0.1:8090，可用 LS_PORT / LS_HOST 覆盖）
node luanshi/server/index.js

# 运行自动化校验（19 组规则边界 + 69/69 命令全覆盖 + 评委路线冒烟测试）
node luanshi/server/rules.test.js
node luanshi/server/selftest.js
node luanshi/server/smoke.js
```

## HTTP 四契约接口

| 接口 | 用途 |
| --- | --- |
| `GET /healthz` | 服务健康状态、运行时间、状态版本号与错误计数 |
| `GET /api/config` | 返回完整游戏配置包（含 8 套完整 `layouts` 版图、郡图与起事地点） |
| `GET` / `POST /api/state` | 推进虚拟时钟后返回完整读模型（13 个业务聚合） |
| `POST /api/command` | 执行 `{type, reqId, payload}`（同一 `reqId` 幂等回放） |
| `POST /api/quote` | 返回 `{type, payload}` 实时报价与校验原因，不修改状态 |
| `POST /api/reset` | 清空内存存档与幂等缓存（供演示/评委一键重开） |

## 模块组织

- `index.js` / `api.js` / `validation.js`：HTTP 路由适配、入参校验、失败回滚与幂等缓存。
- `data/`：权威命令表（`commands.js`，69 条命令）、配置包（`config.js`）、完整版图（`layouts_full.json`）、地理与事件数据（`geo.js`、`events.json`）。
- `engine/state.js`：统一状态机（时间与经济、军师汇报与误报战绩、升帐追问与县丞私心、告密线、30 方机器人自主博弈、史书支流、位阶与四分岔幕终）。
- `engine/snapshots.js` / `scenes.js` / `siege_sim.js` / `siege_orders.js`：演示节点快照（含 `demo.judge` 评委速览）、8 张可探查事件场面与确定性攻坞/长社之战复算引擎。
- `rules.test.js` / `selftest.js` / `smoke.js`：规则边界单测、69 条命令全覆盖自测与原生 curl 冒烟脚本（全部 19/19 组通过，`/healthz` `errs=0`）。
