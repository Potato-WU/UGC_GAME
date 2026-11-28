import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as API from './api.js'
import * as E from './engine/state.js'
import { CONFIG, EVENTS, MAJOR } from './data/config.js'
import { autoOrders } from './engine/siege_orders.js'
import * as SIM from './engine/siege_sim.js'
const cmd = (type, payload = {}) => {
  const e = API.command({ type, payload })
  assert.equal(e.ok, true, `${type}: ${JSON.stringify(e.reason)}`)
  return e
}
const login = site => cmd('auth.login', { name: '联调测试', site: site || 'xialu' })
const jump = key => cmd('demo.jump', { key })
const s = () => E.dump()
const tick = n => cmd('demo.clock', { xun: n })

export async function runRules(test) {
  await test('8 套完整版图原样下发，3 起事点、plots / fields / wards 正确初始化', () => {
    assert.deepEqual(API.config().data.layouts, JSON.parse(readFileSync(new URL('./data/layouts_full.json', import.meta.url))))
    assert.equal(Object.keys(CONFIG.layouts).length, 8)
    assert.deepEqual(CONFIG.startSites.map(x => x.key), ['xialu', 'yushui', 'shan'])
    for (const site of CONFIG.startSites.map(x => x.key)) {
      const l = login(site), p = l.patch.player, h = l.patch.stronghold, L = CONFIG.layouts['chapel_' + site]
      assert.equal(l.xunIndex, 0); assert.equal(p.phase, 'accum'); assert.equal(h.layout, 'chapel_' + site)
      assert.deepEqual([p.res.grain, p.res.coin, p.res.wood, p.res.followers, p.res.soldiers], [800, 450, 300, 200, 0])
      assert.equal(p.campPick, false); assert.equal(h.plots.length, L.plots.length); assert.equal(h.fields.length, L.fields.length)
      for (const pl of h.plots) assert.equal(pl.state, pl.start ? 'built' : 'empty')
      s().stronghold.plots[0].level = 2
      tick(14)
      const c = API.state().patch, CL = CONFIG.layouts['county_' + site]
      assert.equal(c.stronghold.layout, 'county_' + site); assert.equal(c.player.campPick, true)
      assert.equal(c.stronghold.plots.length, CL.plots.length); assert.equal(c.stronghold.fields.length, CL.fields.length)
      assert.deepEqual(c.stronghold.wards.filter(w => w.state === 'pacified').map(w => w.id), ['w1', 'w5'])
      assert.equal(c.stronghold.plots.find(p => p.key === 'fu').level, 2)
      assert.equal(cmd('camp.choose', { side: 'yellow' }).patch.player.campPick, false)
      assert.equal(API.command({ type: 'camp.choose', payload: { side: 'yellow' } }).ok, false)
    }
  })
  await test('评委速览：②、600 兵、粮钱校场军师、三件已知动向、一张场面、60 倍', () => {
    login('shan'); const e = cmd('demo.judge'), p = e.patch
    assert.equal(e.node.id, 2); assert.equal(p.player.name, '联调测试'); assert.equal(p.player.site, 'shan')
    assert.equal(p.player.res.soldiers, 600); assert.ok(p.player.res.grain >= 3000); assert.ok(p.player.res.coin >= 1500)
    assert.equal(Object.values(p.army.troops[0].units).reduce((a, b) => a + b, 0), 600)
    assert.ok(p.stronghold.plots.some(p => p.key === 'campus' && p.level >= 2))
    assert.ok(p.talent.roster.some(t => t.post === 'advisor')); assert.equal(e.demo.speed, 60)
    assert.equal(p.player.campPick, false); assert.equal(p.player.notices.length, 0)
    assert.equal(p.powers.intents.filter(i => i.intel === 'known').length, 3)
    assert.equal(cmd('council.open').patch.council.matters.length, 3)
    assert.ok(p.events.pending.some(e => e.scene))
  })
  await test('时钟一旬 5 小时、变速不跳旬；信众供奉粮、政令 +6 / 上限 12', () => {
    let e = login(); assert.equal(e.nextXunAt - e.serverNow, 5 * 3600e3)
    assert.equal(cmd('demo.clock', { speed: 60 }).xunIndex, 0)
    assert.equal(cmd('demo.clock', { speed: 1 }).xunIndex, 0)
    e = tick(1); assert.equal(e.xunIndex, 1); assert.equal(e.patch.player.res.grain, 810)
    assert.equal(e.patch.player.stats.policy, 12)
    tick(1); assert.equal(s().player.res.grain, 820)
    // 隔离起事后经济，只有 200 信众：供奉 70、口粮 80。
    jump('n1'); s().stronghold.plots = s().stronghold.plots.filter(p => p.key === 'fu')
    s().stronghold.fields = []; s().army.troops[0].units = {}; s().player.res.followers = 200
    s().player.res.grain = 1000; s().player.res.soldiers = 0; s().player.conscript = 'stop'
    s().events = []; s().powers.intents = []; s().player.stats.policy = 0
    tick(1); assert.equal(s().player.res.grain, 990); assert.equal(s().player.stats.policy, 6)
  })
  await test('所有扣点入口拒绝负政令；拆除也扣 1 点', () => {
    jump('n3'); s().player.stats.policy = 0
    for (const [type, payload] of [
      ['action.fushui', {}], ['action.sermon', { talentId: 'shusheng' }], ['action.ritual', {}],
      ['build.demolish', { plotId: s().stronghold.plots.find(p => p.key === 'market').id }],
      ['siege.start', { siteId: 'wu1' }], ['map.scout', { siteId: 'wu1' }],
    ]) { const e = API.command({ type, payload }); assert.equal(e.ok, false); assert.equal(e.reason.code, 'POLICY'); assert.equal(s().player.stats.policy, 0) }
    s().player.stats.policy = 1
    cmd('build.demolish', { plotId: s().stronghold.plots.find(p => p.key === 'market').id })
    assert.equal(s().player.stats.policy, 0)
  })
  await test('引导首建 20 秒即完成，不等跨旬；第 5 步补事件；道堂 2 级可搭粥棚', () => {
    const e = login(); const t = e.serverNow
    const b = cmd('build.create', { plotId: 'c1', key: 'house' })
    assert.ok(Math.abs(b.patch.stronghold.plots.find(p => p.id === 'c1').dueAt - t - 20000) < 100)
    s().clockOffset += 20001
    const done = API.state(); assert.equal(done.xunIndex, 0)
    assert.equal(done.patch.stronghold.plots.find(p => p.id === 'c1').state, 'built')
    assert.ok(done.patch.stronghold.done.some(p => p.plotId === 'c1'))
    s().events = []; cmd('guide.step', { step: 4 }); assert.ok(s().events.some(e => e.cardId === '积1'))
    s().stronghold.plots[0].level = 2; s().player.res.coin = 2000; s().player.res.grain = 2000
    assert.equal(API.quote({ type: 'build.quote', payload: { plotId: 'c2', key: 'house' } }).data.can, true)
    assert.equal(API.quote({ type: 'build.quote', payload: { plotId: 'c2', key: 'porridge' } }).data.can, true)
  })
  await test('买粮：建筑前置、三个价格、每旬限一次、钱不足不扣钱', () => {
    login(); assert.equal(API.command({ type: 'trade.grain' }).ok, false)
    for (const [key, price] of [['n2', 300], ['n3', 350], ['n5', 450]]) {
      jump(key); const coin = s().player.res.coin, grain = s().player.res.grain
      assert.deepEqual(cmd('trade.grain').data, { price, grain: 500 })
      assert.equal(s().player.res.coin, coin - price); assert.equal(s().player.res.grain, grain + 500)
      assert.equal(API.command({ type: 'trade.grain' }).reason.code, 'TIMES')
      s().player.xunUsed.trade = 0; s().player.res.coin = price - 1
      assert.equal(API.command({ type: 'trade.grain' }).reason.code, 'RES'); assert.equal(s().player.res.coin, price - 1)
      s().player.res.coin = 3000; tick(1); assert.equal(cmd('trade.grain').ok, true)
    }
  })
  await test('军师战绩按原汇报真相记录，第一旬不误报、第二旬必错，质问不洗掉误报', () => {
    login(); tick(14); assert.equal(s().advisor.report.originalLie, false)
    tick(1); assert.equal(s().advisor.report.originalLie, true)
    const said = s().advisor.report.situation, x = s().settledXun
    cmd('advisor.challenge', { line: '可是实情？' }); tick(1)
    const a = API.state().patch.advisor, item = a.recordInfo.find(i => i.xun === x)
    assert.equal(item.ok, false); assert.equal(item.said, said)
    assert.equal(a.record.at(-1), '错'); assert.equal(a.record.length, a.recordInfo.length)
    assert.ok(!('originalLie' in JSON.parse(JSON.stringify(a.report))))
    s().advisor.planted = true; tick(1); assert.equal(s().advisor.report.originalLie, true)
  })
  await test('升帐兜底、郡府要剿你、采纳出兵 adoptedKey、县丞私心及对质', () => {
    cmd('demo.judge'); s().powers.intents = []; s().council = null
    let c = cmd('council.open').patch.council
    assert.ok(c.matters.length >= 1); assert.ok(['unrest', 'flood', 'feud'].includes(c.matters[0].kind))
    s().player.stats.pressure = 90; c = cmd('council.open').patch.council
    assert.ok(c.matters.some(m => m.title === '郡府要剿你'))
    assert.deepEqual(c.matters.find(m => m.kind === 'purge').responses.map(r => r.key), ['tribute', 'move', 'hold'])
    cmd('demo.judge'); c = cmd('council.open').patch.council
    const m = c.matters.find(m => m.kind === 'report')
    cmd('council.overrule', { matterId: m.id, key: 'force' })
    assert.equal(API.state().patch.council.matters.find(x => x.id === m.id).adoptedKey, 'force')
    jump('n2'); s().talents.find(t => t.ref === 'xiancheng').loyalty = 30
    s().evidence = [{ id: 'xc-test', kind: 'xcLetter', ref: 'xc', xun: s().settledXun, title: '书童去郡府', text: '书童去郡府', reliable: .9 }]
    s().council = null; c = cmd('council.open').patch.council
    const cl = c.matters[0].claims.find(c => c.talentId === 'xiancheng')
    assert.equal(cl.selfish, true)
    const ask = cmd('council.ask', { claimId: cl.id }); assert.equal(ask.data.basis.reliable, .4)
    assert.equal(cmd('council.refute', { claimId: cl.id, evidenceId: 'xc-test' }).data.hit, true)
    assert.equal(s().talents.find(t => t.ref === 'xiancheng').loyalty, 20)
  })
  await test('军师布道外出：动向降传闻、无议题；回来恢复军师岗位', () => {
    cmd('demo.judge'); cmd('action.sermon', { talentId: 'shusheng' })
    assert.equal(cmd('council.open').patch.council.matters.length, 0)
    assert.ok(s().powers.intents.every(i => i.intel === 'rumor'))
    tick(1); assert.equal(s().talents.find(t => t.id === 'shusheng').post, 'advisor')
  })
  await test('事件场面：3 次探查、idx、隐藏真相不下发、extra 条件校验及延迟结算', () => {
    login(); cmd('demo.event', { cardId: 'M2' })
    let e = API.state().patch.events.pending.find(e => e.cardId === 'M2')
    assert.ok(e.scene.cast.length); assert.equal(e.scene.probes, 3); assert.equal(e.scene.facts, undefined)
    assert.equal(API.command({ type: 'event.decide', payload: { instanceId: e.id, option: e.scene.extra[0].option } }).reason.code, 'LOCK')
    for (let idx = 0; idx < 3; idx++) assert.equal(cmd('event.probe', { instanceId: e.id, idx }).data.idx, idx)
    e = API.state().patch.events.pending.find(x => x.id === e.id); assert.equal(e.scene.probes, 0)
    cmd('event.decide', { instanceId: e.id, option: 0 })
    assert.ok(!s().events.some(x => x.id === e.id)); assert.ok(s().delayed.length > 0)
    s().delayed.push({ xun: 1, text: '同旬另一后果', effects: [], done: false })
    tick(2); assert.ok(s().delayed.every(d => d.done))
    assert.ok(s().player.notices.filter(n => n.title === '前因后果' && n.xun === 1).length <= 1)
  })
  await test('未回应动向到期写“你没回应”，不冒充玩家婉拒', () => {
    cmd('demo.judge'); s().powers.intents = [{ id: 'offer-test', kind: 'offer', actor: 'gentry', args: {}, dueXun: s().settledXun + 1, intel: 'known', fake: false, chosen: null }]
    tick(1); assert.ok(s().player.notices.some(n => n.text?.includes('你没回应') && n.text.includes('粮没送来')))
  })
  await test('位阶只升不降，幕终四分岔及 why、⑦ 突围开黑山', () => {
    jump('n7'); s().player.res.followers = 7200
    assert.equal(API.state().patch.player.rank, '大方'); s().player.res.followers = 100
    assert.equal(API.state().patch.player.rank, '大方')
    const ev = s().events.find(e => e.cardId === MAJOR.find(m => m.node === 7).id)
    const idx = ev.card.options.findIndex(o => o.flag === 'breakout'); assert.ok(idx >= 0)
    cmd('event.decide', { instanceId: ev.id, option: idx }); s().player.phase = 'ending'
    const options = API.state().patch.player.endingOptions
    assert.deepEqual(options.map(o => o.name), ['受招安', '北上投黑山', '落草为寇', '率部流窜'])
    assert.ok(options.every(o => typeof o.ok === 'boolean' && o.why))
    assert.ok(options.find(o => o.key === 'heishan').ok)
    assert.match(cmd('ending.branch', { branch: 'heishan' }).patch.player.ending.why, /突围北上/)
  })
  await test('支流后果、史书果、时间线、告密与六个机器人', () => {
    jump('n3'); s().player.flags.noHelpFromZhang = true
    s().player.chronicle.push({ node: 3, fruit: [] }); s().nodeShiftDone = { 4: true }
    tick(4); assert.ok(s().player.flags.zhangCold); assert.ok(s().player.chronicle.find(c => c.node === 3).fruit.length)
    jump('n5'); s().player.flags.toWan = true; s().player.chronicle.push({ node: 5, fruit: [] })
    s().nodeShiftDone = { 6: true, 7: true }; tick(4); assert.ok(s().player.chronicle.find(c => c.node === 5).fruit.some(t => t.includes('折兵')))
    login(); tick(3); assert.ok(s().mole.set); assert.equal(s().mole.due, 8)
    s().mole.exists = true; s().mole.suspectIsMole = false; s().player.hidden = 100; s().events = []
    tick(5); assert.equal(API.state().patch.player.moleDone, 'reported'); assert.equal(s().player.hidden, 70)
    jump('n2'); assert.equal(API.state().patch.powers.bots.length, 6)
    s().powers.actors.zhang.power = 12; s().powers.actors.gov.power = 1; s().nodeShiftDone = {}; s().nodeShift = {}
    tick(2); assert.ok(s().timeline.some(t => t.node === 3 && t.delta === 1 && t.why && t.sense))
  })
  await test('樊家坞用真实纯函数复算、两功、军令状、还城；长社 50 秒火攻和移营', () => {
    login(); cmd('demo.judge'); let start = cmd('siege.start', { siteId: 'wu1', route: 'road' })
    assert.equal(start.patch.stronghold.layout, 'wubao_fan')
    const g = start.patch.siege, L = CONFIG.layouts.wubao_fan, orders = autoOrders(L, g)
    const expected = SIM.run(L, g, orders), pledge = cmd('siege.pledge', { goal: 'gate' })
    const who = s().talents.find(t => t.id === pledge.patch.siege.hero.id), loyalty = who.loyalty
    const res = cmd('siege.finish', { orders }).data.result
    assert.deepEqual(res.gong, expected.gong); assert.equal(res.gong.gate, true); assert.equal(res.gong.cang, 2)
    assert.equal(who.loyalty, Math.min(100, loyalty + 10)); assert.equal(API.state().patch.stronghold.layout, 'county_xialu')
    jump('n4'); start = cmd('siege.start', { siteId: 'changshe' }); assert.equal(start.patch.stronghold.layout, 'wubao_changshe')
    const g2 = start.patch.siege, L2 = CONFIG.layouts.wubao_changshe
    const grass = SIM.run(L2, g2, []), moved = SIM.run(L2, g2, [{ s: 0, kind: 'plan', k: 'move' }])
    assert.ok(grass.ev.some(e => e.t >= 50 && /火/.test(e.text)))
    assert.ok(moved.ev.some(e => /移营|水边/.test(e.text)))
    cmd('siege.abort'); assert.equal(API.state().patch.stronghold.layout, 'county_xialu')
  })
}
