# 《乱世问鼎》第一幕本地演示后端

零依赖、内存单玩家，Node.js 22+。仅供本地演示；重启清档。无需安装依赖，也不读取前端或 `local/mock/` 目录。

```powershell
$env:LS_PORT = '8093'
node luanshi/server/index.js
```

默认监听 `127.0.0.1:8090`，用 `LS_PORT` / `LS_HOST` 覆盖。已有 8090 服务时请使用 8093。

```powershell
node luanshi/server/selftest.js
node luanshi/server/smoke.js
```

`selftest.js` 默认在空闲端口拉起自己的服务，结束自动关闭，结果写入忽略提交的 `selftest-report.md`。设置 `LS_BASE` 可测试指定实例（会重置该实例）。`smoke.js` 专门在 8093 拉服务，用原生 curl 跑评委路线，最后只关闭自己启动的进程；8093 被占用时直接失败，不操作原进程。

## HTTP 契约

| 接口 | 用途 |
|---|---|
| `GET /healthz` | 健康、进程、请求与内部错误计数 |
| `GET /api/config` | 完整配置，包括未经裁剪的 8 套 `layouts` |
| `GET` / `POST /api/state` | 推进到当前时间后返回完整读模型 |
| `POST /api/command` | `{type, reqId, payload}`；同一 reqId 原样回放响应 |
| `POST /api/quote` | `{type, payload}`；返回报价，不执行动作 |
| `POST /api/reset` | 清空状态及 reqId 缓存 |

成功信封含 `ok/stateVersion/serverNow/nextXunAt/xunIndex/xunInNode/node/configVer/seasonId/countyId/demo/data/reason/patch`。`patch` 包含 13 个聚合：`player/stronghold/army/talent/events/advisor/world/battle/log/powers/council/lastBattle/siege`。没有对应内容时允许 `null`，形状遵循参考实现的 `readModel/councilView`。

`data/commands.js` 是前端唯一权威 `src/api/commands.js` 的当前逐字副本（69 条）。服务只接受这个清单中的命令；后续前端变更清单时须同步副本。自测在外部参考目录存在时检查命令与战斗纯函数副本的一致性。

## 联调报告处理

| 报告问题 | 处理 |
|---|---|
| #1 版图缺街道、房屋、城墙、名牌等 | `data/layouts_full.json` 原样加载、原样下发；不重建、不删减任何图层 |
| #2 起事点和版图键不同 | 统一 `xialu/yushui/shan`，道堂 `chapel_<site>`、县城 `county_<site>`；樊家坞 `wubao_fan`，长社 `wubao_changshe`；攻坞中的 state 同样切到对应版图 |
| #3 campPick 字符串误触阵营弹窗 | 读模型只下发布尔值；积累期 false、起事 true、选择后 false；速览直接 false |
| #4 登录跳过积累期 | 第 0 旬道堂开局；粮 800、钱帛 450、木 300、信众 200、兵 0；县城起事时重新生成 plots/fields/wards，继承道堂等级、坛、民居和已种的田 |
| #5 缺 demo.judge / trade.grain | 速览从②开始，600 兵、粮至少 3000、钱至少 1500、校场和军师、三条已知动向、场面事件、60 倍且无旧通知；市场/官仓每旬可买一次粮，300/350/450 钱换 500 粮 |
| #6 规则、战斗与结局不一致 | 将参考规则迁入唯一状态机，移除旧 core/council/misc/battle/siege 二次装饰与独立状态；具体见下表 |

## 规则对照表落实

| 项目 | 实现与校验 |
|---|---|
| 时间与经济 | 正常一旬现实 5 小时，速览 60 倍即 5 分钟一旬；`demo.clock {xun}` 相对推进，`{speed}` 单独变速不跳旬；建筑 min 按 60 秒折算，虚拟时钟统一加速。供奉粮按每百信众积累期 45、起事后 35，政令每旬 +6、上限 12、扣前检查，拆建筑也扣 1 点 |
| 引导与积累期建筑 | 首建 20 秒完成，完成项不等跨旬；引导第 5 步缺事件则补亭长；道堂 2 级允许第二座民居、粥棚（同时放开乡区校验） |
| 军师战绩 | `record` 与 `recordInfo[{xun,ok,said,truth,by}]` 最多五份真实往期汇报；不再塞固定五个真假点。① 第一旬不误报、第二旬必错；质问认错不会洗掉原先的误报记录；收买及线索沿参考规则执行 |
| 升帐与县丞 | 没有可议动向时补骚乱/流民/人事；军师布道外出期间降为传闻且不入帐，归来恢复岗位；低忠县丞留席、私心建议、0.4 依据、书童证据必中、漏识破次旬追剿 +6；出兵决议保留 adoptedKey |
| 高追剿 | ≥90 时生成“郡府要剿你”，并优先纳入最多三件议题；纳贡、迁营、死守各有对应成本与后果；保留冷却避免重复刷出 |
| 事件场面 | 迁入八张场面及固定隐藏事实、3 次探查、idx 返回值、extra 解锁校验、病人与细作延后后果；同旬延后后果合并一张通知 |
| 支流、史书与时间线 | 不交粮后失张曼成援助、投宛城在⑥⑦折兵及道心、突围开黑山；chronicle.fruit 直接效果和后续兑现；③至⑦开前两旬计算时间线，累计最多移 ±2 旬 |
| 攻坞与长社 | `engine/siege_sim.js` 与当前前端纯函数逐字一致，以 orders、种子、版图复算；支持 orders:'auto'；军令状奖惩、伤兵、战利品、长社 50 秒火攻、营地与移营、三功斩将改写；结束/撤退还城 |
| 告密、对抗、机器人 | 第 3 旬埋告密线，五旬后兑现，线索/自首/场面处置；郡府军师侦知/反间/诱敌；六个机器人经营、劫掠、结盟、背盟及后期被剿 |
| 位阶与幕终 | 位阶记录 rankMax，当前幕只升不降；四分岔为受招安/北上投黑山/落草为寇/率部流窜，候选与选定卡均有 why。第⑦可直接选幕终路线，也可推进到第 48 旬自然幕终 |
| 未回应文案 | 结盟、献粮、宛城征调、流民等到期未选择，写“你没回应”，保留主动拒绝时的不同文案 |

`council.asks/refutes` 是剩余次数，按参考实现开帐为 2 次追问、1 次对质（烽燧另加一次）。议题回应带 `key/label/effect`；论据追问前隐藏，追问后揭开。`siege.finish` 结果在 `data.result`；攻坞不伪造三营战斗 `lastBattle`。当前速览大路一键布兵能达成破门、夺两仓，擒主由实际战斗决定。

## 文件组织与验证范围

- `api.js/validation.js/index.js`：HTTP 适配、请求校验、失败回滚、幂等缓存。
- `data/`：完整地图、地理、命令清单、事件、建筑数值和配置。
- `engine/state.js`：统一状态、规则与读模型；`snapshots.js/scenes.js/siege_sim.js/siege_orders.js` 分担快照、场面和战斗。
- `rules.test.js/selftest.js/smoke.js`：规则边界、69 条命令 HTTP 覆盖、指定 8093 curl 路线。

本次修改 `README.md/api.js/index.js/selftest.js/engine/state.js/data/config.js`；新增 `validation.js/rules.test.js/smoke.js`、`data/commands.js/events.json/gen_building_table.mjs/gen_building_table_ext.mjs/geo.js/layouts_full.json`、`engine/scenes.js/snapshots.js/siege_sim.js/siege_orders.js`；删除失效的 `core.js/council.js/misc.js/battle.js/siege.js`。

本次自测为 19/19 组通过、69/69 条命令有明确成功或规则拒绝断言；无 SKIP。自测覆盖低资源、零政令、未解锁事件新办法、未选阵营、高追剿、位阶下降压力、攻坞复算与还城等边界。curl 路线的全部命令 `ok:true`，`/healthz` 为 `errs=0`，8093 进程已关闭。

联调报告中的六项及规则表的后端部分均已落地。未进行微信开发者工具/真机视觉验收，原因是本任务只修改后端，且未运行前端；其余 41 张事件场面、新版图、邻居系统等收尾清单 C 段事项仍属后续内容。服务依旧是单玩家内存演示后端，不包含正式服持久化、多用户鉴权或跨服。
