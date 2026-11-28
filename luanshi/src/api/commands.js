// 命令清单：与后端 POST /api/command 的 type 一一对应（架构对照报告 §5.1-7、前端契约审计 B.4）。
// 前端只发 {type, reqId, payload}；规则、数值、校验全部在后端。
// kind: read = 只读命令；write = 改状态；quote = 只读报价（走 POST /api/quote）；demo = 仅演示环境
export const COMMANDS = {
  // 账号与状态
  'auth.login':        { kind: 'write', payload: '{ name, origin, site }' },
  'state.get':         { kind: 'read',  payload: '{}' },
  // 建造（键用建筑短键，见 config.buildings[].key）
  'build.create':      { kind: 'write', payload: '{ plotId, key }' },
  'build.upgrade':     { kind: 'write', payload: '{ plotId }' },
  'build.cancel':      { kind: 'write', payload: '{ plotId }' },            // 返还 80%，不退政令点
  'build.demolish':    { kind: 'write', payload: '{ plotId }' },            // 拆旧屋 +150 木石；拆建筑返 50% 木石
  // 太平道动作
  'action.fushui':     { kind: 'write', payload: '{}' },                    // 符水：每旬 3 次，第 3 次减半，1 点
  'action.sermon':     { kind: 'write', payload: '{ talentId }' },          // 布道：派人外出 1 旬，2 点
  'action.ritual':     { kind: 'write', payload: '{}' },                    // 祭天：每节点 1 次，3 点
  'action.raid':       { kind: 'write', payload: '{ troopId, siteId }' },   // 征粮：派兵到邻乡
  'action.hide':       { kind: 'write', payload: '{ count }' },             // 暗中编伍（积累期藏兵窖），1 点
  // 军队
  'army.conscript':    { kind: 'write', payload: '{ mode: "stop"|"normal"|"urgent" }' },
  'army.refit':        { kind: 'write', payload: '{ from, to, count }' },   // 换装进训练槽；to = "daozhong" 为退回
  'army.drill':        { kind: 'write', payload: '{ unit }' },
  'trade.grain':       { kind: 'write', payload: '{}' },                    // 集市 / 官仓花钱买粮：每旬 1 次，粮 +500（钱帛 300 / 350 / 450 按节点）
  'army.feast':        { kind: 'write', payload: '{}' },                    // 犒军：耗酒 = 兵员 ÷ 100 坛，1 点，每旬 1 次（补充篇 23.5）
  'ward.pacify':       { kind: 'write', payload: '{ wardId }' },               // 安抚未归附的里：1 点 + 粮 300（据点版图设计.md）
  'defense.plan':      { kind: 'write', payload: '{ plan: "closed"|"sortie"|"inner"|"tribute" }' }, // 守城预案（第十七节），不花政令点
  'army.formation':    { kind: 'write', payload: '{ troopId, units, leadId, viceId, officers }' },
  'march':             { kind: 'write', payload: '{ troopId, siteId?, foeId?, sneak?, intent: "raid"|"attack"|"campaign"|"intercept" }' },
  // 人才
  'talent.list':       { kind: 'read',  payload: '{}' },
  'talent.recruit':    { kind: 'write', payload: '{ candidateId }' },
  'talent.assign':     { kind: 'write', payload: '{ talentId, post, ref }' }, // post: steward|officer|advisor|away|idle
  'talent.reward':     { kind: 'write', payload: '{ talentId }' },
  'talent.dismiss':    { kind: 'write', payload: '{ talentId }' },
  'talent.search':     { kind: 'write', payload: '{ talentId, trait }' },   // 寻访：外出 2 旬，2 点
  'talent.hire':       { kind: 'write', payload: '{ trait, star }' },       // 雇工：集市驿站 3 级后，每旬 1 人
  'talent.persuade':   { kind: 'write', payload: '{ captiveId }' },         // 劝降：1 点，每旬 1 次
  'talent.banquet':    { kind: 'write', payload: '{}' },                    // 宴请：酒 20 坛，1 点，全员忠诚 +5，本旬劝降 +10%
  'talent.captive':    { kind: 'write', payload: '{ captiveId, act: "release"|"execute" }' },
  // 事件与军师
  'event.decide':      { kind: 'write', payload: '{ instanceId, option }' },
  'advisor.report':    { kind: 'read',  payload: '{ xun? }' },
  'advisor.challenge': { kind: 'write', payload: '{ line, ref? }' },         // 质问军师；ref 可为异常小人 id
  // 战斗与郡图
  'battle.choice':     { kind: 'write', payload: '{ battleId, seg, choice }' },
  'map.county':        { kind: 'read',  payload: '{}' },
  'map.scout':         { kind: 'write', payload: '{ siteId }' },
  'world.faction':     { kind: 'read',  payload: '{}' },
  'log.list':          { kind: 'read',  payload: '{ before? }' },
  // 引导、提示、幕终
  'guide.step':        { kind: 'write', payload: '{ step }' },
  'notice.ack':        { kind: 'write', payload: '{ noticeId }' },          // 离线摘要、被攻击通知、节点开场看过
  'ending.branch':     { kind: 'write', payload: '{ branch }' },
  // 报价（只读，走 /api/quote）
  'build.quote':       { kind: 'quote', payload: '{ plotId, key? }' },      // 成本 / 工期 / 灰显原因 / 补齐需钱帛
  'army.quote':        { kind: 'quote', payload: '{ troopId, units?, leadId?, viceId?, officers? }' },
  'march.quote':       { kind: 'quote', payload: '{ troopId, siteId, intent }' },
  'refit.quote':       { kind: 'quote', payload: '{ from, to, count }' },
  // 演示（仅演示环境，后端门控）
  'demo.jump':         { kind: 'demo',  payload: '{ key }' },               // accum:0..2 / n1..n7 / n4:factual|rewritten / ending:1..4
  'battle.prep':       { kind: 'write', payload: '{ battleId, formation, tactic }' },   // 布阵（廷议与战斗_SLG化设计.md）
  'army.lineup':       { kind: 'write', payload: '{ troopId, lineup | auto }' },       // 三营编队
  'council.open':      { kind: 'write', payload: '{}' },                             // 廷议
  'council.ask':       { kind: 'write', payload: '{ claimId }' },
  'council.refute':    { kind: 'write', payload: '{ claimId, evidenceId }' },
  'council.adopt':     { kind: 'write', payload: '{ matterId, claimId }' },
  'council.overrule':  { kind: 'write', payload: '{ matterId, key }' },
  'power.respond':     { kind: 'write', payload: '{ intentId, key }' },   // 应对一个动向（局势与多方博弈.md）
  'demo.burn':         { kind: 'demo',  payload: '{}' },                    // 演示城破：烧掉两个里
  'event.probe':       { kind: 'write', payload: '{ instanceId, idx }' },    // 事件场面：走近看人群里的一个人（或一处），每场面 3 次
  'lord.confess':      { kind: 'write', payload: '{}' },                    // 积累期自首（军师对抗与告密）
  'foe.spy':           { kind: 'write', payload: '{}' },                    // 侦知郡府军师的性子
  'foe.sow':           { kind: 'write', payload: '{}' },                    // 反间
  'foe.lure':          { kind: 'write', payload: '{}' },                    // 诱敌（郡兵正在路上时）
  'camp.choose':       { kind: 'write', payload: '{ side }' },              // 起事时选阵营：yellow 随太平道 / gov 向郡府告发
  'siege.start':       { kind: 'write', payload: '{ siteId, route }' },        // 攻坞：选进兵路线，进对方版图（战斗设计_攻入版图）
  'siege.finish':      { kind: 'write', payload: '{ orders }' },               // 交回布兵与用计的指令表，后端复算结算
  'siege.pledge':      { kind: 'write', payload: '{ goal }' },              // 开打前让将领立军令状：gate / cang / zhu
  'siege.abort':       { kind: 'write', payload: '{}' },
  'demo.event':        { kind: 'demo',  payload: '{ cardId }' },             // 演示：直接发一张事件卡
  'demo.judge':        { kind: 'demo',  payload: '{}' },                    // 评委速览：从 ② 开局、资源备好、时钟 60 倍
  'demo.visit':        { kind: 'demo',  payload: '{ target? }' },               // 演示：城池画面切到别人的版图（坞堡），不带 target 切回
  'demo.clock':        { kind: 'demo',  payload: '{ xun } | { mode: "auto", untilXun }' },
}
export const isQuote = t => COMMANDS[t]?.kind === 'quote'
