// 其余新增命令：征粮 / 安抚里 / 守城预案 / 行军 / 编队 / 事件场面 / 自首 / 郡府军师对抗 / 阵营 / 演示。
import { C, X, env, bad, pushLog, uid, clamp, spend, has, addRes, nodeOf, ROUTE_META, cmdBase } from './core.js'
import { toWubao, backHome, addChronicle } from './siege.js'

// ---------------- 事件场面（事件卡带 scene，scene.js 才演得出来） ----------------
const FIG_POOL = [
  { look: 'follower', tag: '病' }, { look: 'follower' }, { look: 'woman' }, { look: 'farmer', tag: '带头' },
  { look: 'follower', tag: '冒充' }, { look: 'priest', tag: '细作' }, { look: 'woman', tag: '冒领' }, { look: 'follower' },
]
const PROBE_FACTS = [
  { label: '病', text: '他手上的疮是画的：油彩蹭在袖口上。真病人不会这么整齐。' },
  { label: '带头', text: '这人每回都抢在最前面喊，可一到发粮就往后缩。' },
  { label: '冒充', text: '他说自己从叶县来，可脚上是南阳的草鞋。' },
  { label: '细作', text: '他腰里挂着县寺的竹牌，拿布裹了两层。' },
  { label: '众人', text: '人群里没人认识他，都是跟着喊的。' },
]

export function eventScene(ev) {
  const cached = X.scenes[ev.id]
  if (cached) return cached
  const n = 3 + (ev.id.length % 3)
  const figures = FIG_POOL.slice(0, Math.max(3, n)).map((f, i) => ({ look: f.look, tag: ev.id.charCodeAt(i % ev.id.length) % 3 === 0 ? f.tag : undefined }))
  const scene = {
    place: ['gate', 'manor', 'porridge', 'granary', 'tan'][ev.id.length % 5],
    figures, probes: 3, seen: {}, spots: null,
    cast: [
      { id: 'c1', por: 't2', name: '老祭酒', role: '道坛', say: '渠帅，这几位说是从叶县一路走过来的，三天没吃东西了。', asks: [['他们真是从叶县来的？', '看脚上：叶县来的人穿的是麻绳草鞋，他们脚上不是。'], ['要收下吗？', '收下能得人心，可仓里只剩九旬的粮。']] },
      { id: 'c2', por: 't1', name: '乡里书生', role: '文书', say: '按户造册的规矩不能破，不然以后谁都能混进来。', asks: [['造册要几天？', '两天。头一天问人，第二天对保。'], ['不造册会怎样？', '往后流民里混进细作，你连查都查不出。']] },
      { id: 'c3', por: 't3', name: '亭长', role: '县廷', say: '上头要的是名册。你收人可以，别把县里的户籍搅乱。', asks: [['上头知道了？', '郡里已经有信来问。'], ['你怎么说？', '我说乡里安生得很。']] },
    ],
    extra: [
      { label: '先把人扣下，一个个问', text: '要一张嘴对上三处口供，才准进城。', ok: true, why: '', option: 3 },
      { label: '只收有保人的', text: '本乡里正保一个，你就收一个。', ok: true, why: '', option: 4 },
      { label: '放他们去邻县', text: '不纳不留，免得县里问。', ok: true, why: '', option: 5 },
    ],
  }
  X.scenes[ev.id] = scene
  X.probes[ev.id] = { used: 0, max: 3, seen: {} }
  return scene
}

function clampOpt(ev, n) {
  const m = (ev.options || []).length
  return Math.max(0, Math.min(m - 1, n | 0))
}

// ---------------- 郡府军师（foe.spy / sow / lure） ----------------
export function ensureFoeAdv() {
  if (!X.powers.foeAdv) X.powers.foeAdv = { name: '郡府主簿 · 荀某', traitText: '性子里带三分刻薄，最信自己算出来的数；别人递的数他也看，但要看两遍。', known: false, fooled: 0, sowChance: 45, canLure: false }
  X.powers.foeAdv.canLure = (X.foes || []).some(f => f.seen && f.arriveAt > Date.now())
  return X.powers.foeAdv
}

// ---------------- 各方动向（power.respond / world.intents） ----------------
const INTENT_POOL = [
  {
    id: 'in1', title: '郡府要你交出名册', actor: '郡府主簿', text: '郡里递了话：把道众名册交上去，就不追究。交上去等于把信众卖一遍。', inXun: 2, intel: 'clear',
    responses: [
      { key: 'refuse', label: '不交', effect: '道心 +5，追剿压力 +12', cost: { policy: 1 } },
      { key: 'bribe', label: '送钱打点', effect: '钱帛 −400，追剿压力 −15', cost: { policy: 1, coin: 400 } },
      { key: 'stall', label: '拖着', effect: '追剿压力 +5，本旬无事', cost: {} },
    ],
  },
  {
    id: 'in2', title: '樊家坞在招人守坞', actor: '樊家使者', text: '樊家出钱招乡勇，一天二十钱。你城里有不少人动了心。', inXun: 1, intel: 'clear',
    responses: [
      { key: 'ban', label: '禁止出城', effect: '信众 −，道心 +3', cost: { policy: 1 } },
      { key: 'match', label: '你出二十钱留人', effect: '钱帛 −300，信众 +', cost: { coin: 300 } },
      { key: 'let', label: '不管', effect: '信众 −60', cost: {} },
    ],
  },
  {
    id: 'in3', title: '有弟子传言：官军夜里要来', actor: '不知是谁', text: '只传话，说不清来多少人、从哪来。也可能是虚惊。', inXun: 3, intel: 'rumor',
    responses: [
      { key: 'scout', label: '派斥候', effect: '看清真假，卷宗 +1', cost: { policy: 1 } },
      { key: 'ignore', label: '不理', effect: '若是真的，追剿压力 +10', cost: {} },
    ],
  },
]
export function ensureIntents(e) {
  const p = e?.patch?.player
  if (!X.intents.length) X.intents = JSON.parse(JSON.stringify(INTENT_POOL))
  if (X.intentXun == null) X.intentXun = X.xun
  else if (X.xun > X.intentXun) {
    const d = X.xun - X.intentXun
    for (const it of X.intents) it.inXun = Math.max(0, (it.inXun || 0) - d)
    X.intentXun = X.xun
  }
  for (const it of X.intents) {
    for (const r of it.responses) {
      if (!p) { r.can = true; r.reason = ''; continue }
      const lack = []
      for (const [k, v] of Object.entries(r.cost || {})) {
        const ok = k === 'policy' ? (p.stats?.policy || 0) >= v : (p.res[k] || 0) >= v
        if (v && !ok) lack.push(k === 'policy' ? `令 ${v}` : `${C.resNames[k] || k} ${v}`)
      }
      r.can = !lack.length
      r.reason = lack.length ? `缺 ${lack.join('、')}` : ''
    }
  }
  return X.intents
}
export function ensureFactions() {
  if (!X.factions.length) X.factions = [
    { id: 'f-yellow', name: '太平道 · 南阳方', stance: '亲近', power: 1200, note: '张曼成一部' },
    { id: 'f-gov', name: '郡府', stance: '敌视', power: 2400, note: '南阳郡兵' },
    { id: 'f-fan', name: '樊氏坞堡', stance: '观望', power: 900, note: '豪强' },
    { id: 'f-shan', name: '方城山寨', stance: '观望', power: 600, note: '草寇' },
    { id: 'f-chang', name: '长社官军', stance: '敌视', power: 1800, note: '皇甫嵩' },
  ]
  return X.factions
}

// 板上钉钉的小效果表
const EFFECT = {
  'in1:refuse': p => { p.stats.daoXin = clamp(p.stats.daoXin + 5, 0, 100); p.stats.pressure = clamp(p.stats.pressure + 12, 0, 100) },
  'in1:bribe': p => { p.stats.pressure = clamp(p.stats.pressure - 15, 0, 100) },
  'in1:stall': p => { p.stats.pressure = clamp(p.stats.pressure + 5, 0, 100) },
  'in2:ban': p => { p.res.followers = Math.max(0, p.res.followers - 40); p.stats.daoXin = clamp(p.stats.daoXin + 3, 0, 100) },
  'in2:match': p => { p.res.followers = Math.min(p.caps.followers, p.res.followers + 80) },
  'in2:let': p => { p.res.followers = Math.max(0, p.res.followers - 60) },
  'in3:scout': p => { X.evidence.push({ id: uid('ev'), title: '斥候回报', text: '官军约八百人，两旬内到城下。', reliable: 0.8, xun: X.xun }) },
  'in3:ignore': p => { p.stats.pressure = clamp(p.stats.pressure + 10, 0, 100) },
}

export const handlers = {
  'action.raid'(payload = {}) {
    const e = env(); const p = e.patch.player
    if (!spend(p, { policy: 1 })) return { fail: bad('POLICY', '政令点不够') }
    const tr = e.patch.army.troops.find(t => t.id === payload.troId) || e.patch.army.troops[0]
    const site = (e.patch.world.sites || []).find(s => s.id === payload.siteId)
    const gain = 500 + Math.round(Math.random() * 300)
    addRes(p, { grain: gain })
    p.stats.pressure = clamp(p.stats.pressure + 6, 0, 100)
    if (tr) tr.state = 'idle'
    X.foes.push({ id: uid('foe'), men: 300, seen: false, route: [], arriveAt: Date.now() + 120000, departAt: Date.now(), note: `被掠的${site?.name || '邻乡'}求援` })
    pushLog(`征粮：${tr?.name || '前部'}从${site?.name || '邻乡'}运回粮 ${gain}`, '征粮')
    return { e, data: { grain: gain, siteId: site?.id || null } }
  },
  'ward.pacify'(payload = {}) {
    const e = env(); const p = e.patch.player
    const st = e.patch.stronghold
    const w = (st.wards || []).find(x => x.id === payload.wardId)
    if (!w) return { fail: bad('BAD', '没有这个里') }
    const burnt = w.state === 'burnt'
    if (!spend(p, burnt ? { policy: 1, wood: 200, grain: 200 } : { policy: 1, grain: 300 })) return { fail: bad('RES', burnt ? '重修要木石 200、粮 200、令 1' : '安抚要粮 300、令 1') }
    w.state = 'pacified'; w.fireUntil = 0
    p.stats.daoXin = clamp(p.stats.daoXin + 4, 0, 100)
    pushLog(`${w.name}${burnt ? '重修完毕' : '归附'}`, burnt ? '建造' : '归附')
    return { e, data: { ward: w } }
  },
  'defense.plan'(payload = {}) {
    const e = env(); const p = e.patch.player
    const d = (C.defensePlans || []).find(x => x.key === payload.plan)
    if (!d) return { fail: bad('BAD', '没有这个预案') }
    p.defensePlan = d.key
    if (d.key === 'tribute') { if (!spend(p, { coin: 300 })) return { fail: bad('RES', '纳贡要钱帛 300') }; p.stats.pressure = clamp(p.stats.pressure - 25, 0, 100); p.stats.prestige -= 8 }
    pushLog(`守城预案：${d.name}`, '政令')
    return { e, data: { plan: d.key } }
  },
  march(payload = {}) {
    const e = env(); const p = e.patch.player
    const tr = e.patch.army.troops.find(t => t.id === payload.troopId) || e.patch.army.troops[0]
    if (!tr || !tr.men) return { fail: bad('BAD', '没有可派的兵') }
    if (!spend(p, { policy: 2 })) return { fail: bad('POLICY', '出兵要 2 点政令') }
    const site = (e.patch.world.sites || []).find(s => s.id === payload.siteId)
    tr.state = 'march'
    e.patch.world.marches.push({ troopId: tr.id, siteId: site?.id || payload.siteId, intent: payload.intent || 'raid', departAt: Date.now(), arriveAt: Date.now() + 60000, sneak: !!payload.sneak })
    pushLog(`行军：${tr.name}开往${site?.name || payload.siteId}`, '行军')
    return { e, data: { march: e.patch.world.marches.slice(-1)[0] } }
  },
  'army.lineup'(payload = {}) {
    const e = env()
    const tr = e.patch.army.troops.find(t => t.id === payload.troopId) || e.patch.army.troops[0]
    if (!tr) return { fail: bad('BAD', '没有这支部队') }
    const auto = !!payload.auto || !payload.lineup
    const units = Object.keys(tr.units || {}).filter(k => tr.units[k] > 0)
    const lineup = auto
      ? { 前营: units[0] || 'daozhong', 中营: units[1] || units[0] || 'daozhong', 后营: units[2] || units[0] || 'daozhong', 锋: 'daodun' }
      : { 前营: payload.lineup.前营 || units[0], 中营: payload.lineup.中营 || units[0], 后营: payload.lineup.后营 || units[0], 锋: payload.lineup.锋 || 'daodun' }
    tr.lineup = lineup
    tr.lineupView = {
      formation: tr.lineupView?.formation || 'square', ok: true,
      formations: (C.formations || []).map(f => ({ key: f.key, ok: (tr.power || 0) >= f.need * 10 })),
      camps: Object.entries(lineup).slice(0, 3).map(([pos, unit]) => ({ pos: pos === '前营' ? 'front' : pos === '中营' ? 'mid' : 'rear', unit, men: Math.round(tr.men / 3) })),
    }
    pushLog(`编队：${tr.name} 三营编好了`, '军队')
    return { e, data: { lineup, lineupView: tr.lineupView } }
  },
  'event.probe'(payload = {}) {
    const e = env()
    const ev = (e.patch.events.pending || []).find(x => x.id === payload.instanceId)
    if (!ev) return { fail: bad('BAD', '这张卡不在了') }
    const sc = eventScene(ev)
    const st = X.probes[ev.id] || (X.probes[ev.id] = { used: 0, max: sc.probes, seen: {} })
    const idx = payload.idx | 0
    if (st.seen[idx]) return { e, data: st.seen[idx] }
    if (st.used >= st.max) return { fail: bad('LIMIT', '看不过来了，该拍板了') }
    const f = sc.figures[idx] || sc.figures[0]
    const fact = PROBE_FACTS[idx % PROBE_FACTS.length]
    const s = { label: f.tag || fact.label, text: fact.text, idx }
    st.seen[idx] = s; st.used += 1; sc.seen[idx] = s
    if (st.used >= 2) for (const x of sc.extra) { x.ok = true; x.why = '' }
    X.evidence.push({ id: uid('ev'), title: `场上所见：${s.label}`, text: s.text, reliable: 0.6 + Math.min(0.3, st.used * 0.1), xun: X.xun })
    return { e, data: s, scene: sc }
  },
  'advisor.challenge'(payload = {}) {
    const e = env(); const AD = e.patch.advisor
    if (!AD) return { fail: bad('BAD', '帐里还没有军师') }
    if ((X.advisor.challengesLeft || 0) <= 0) return { fail: bad('LIMIT', '本旬追问用完了') }
    X.advisor.challengesLeft = Math.max(0, (X.advisor.challengesLeft || 0) - 1)
    const n = 800 + (X.xun % 3) * 100
    const truth = `官军实数约 ${n} 人（不是三百）。`
    const hit = (X.xun % 2) === 0
    const q = payload.line || '这话从哪来的？'
    X.advisor.challenges = [...(X.advisor.challenges || []), { hit, q, a: truth }].slice(-3)
    X.advisor.record = [hit ? '中' : '错', ...(X.advisor.record || [])].slice(0, 5)
    X.advisor.recordDetail = [{ xun: X.xun, hit, claim: q, truth }, ...(X.advisor.recordDetail || [])].slice(0, 5)
    AD.challengesLeft = X.advisor.challengesLeft
    AD.challenges = X.advisor.challenges
    AD.record = X.advisor.record
    AD.accuracy = Math.round(100 * AD.record.filter(v => v === '中').length / Math.max(1, AD.record.length))
    return { e, data: { reply: truth, caught: hit, challengesLeft: X.advisor.challengesLeft, record: AD.record, accuracy: AD.accuracy } }
  },
  'event.decide'(payload = {}) {
    const e = env(); const p = e.patch.player
    const ev = (e.patch.events.pending || []).find(x => x.id === payload.instanceId)
    if (!ev) return { fail: bad('BAD', '这张卡不在了') }
    const n = clampOpt(ev, payload.option)
    const opt = ev.options[n] || { label: '照办' }
    if (n === 0) { p.res.coin = Math.max(0, p.res.coin - 150); p.stats.pressure = clamp(p.stats.pressure - 15, 0, 100) }
    if (n === 1) { p.stats.daoXin = clamp(p.stats.daoXin - 3, 0, 100); p.stats.pressure = clamp(p.stats.pressure - 5, 0, 100) }
    if (n === 2) { p.stats.pressure = clamp(p.stats.pressure + 25, 0, 100); p.stats.prestige += 10 }
    if ((payload.option | 0) >= (ev.options || []).length) { p.stats.prestige += 2; addRes(p, { grain: 100 }) }   // 场面里看出来的办法
    e.patch.events.pending = e.patch.events.pending.filter(x => x.id !== ev.id)
    p.notices = [...(p.notices || []), { id: uid('n'), title: `已决定：${opt.label}`, text: '部分后果几旬后才显现。' }]
    pushLog(`事件：${ev.title} → ${opt.label}`, '抉择')
    return { e, data: { option: n, label: opt.label } }
  },
  'lord.confess'() {
    const e = env(); const p = e.patch.player
    if (p.flags?.confessed) return { fail: bad('BAD', '已经自首过了') }
    p.flags.confessed = true
    p.stats.pressure = 0
    p.stats.daoXin = clamp(p.stats.daoXin - 25, 0, 100)
    p.res.followers = Math.floor(p.res.followers * 0.7)
    p.notices = [...(p.notices || []), { id: uid('n'), title: '你到县廷自首', text: '名册交了上去。风声清零，道心与信众散了。', kind: 'info' }]
    addChronicle(1, { title: '到县廷自首', hist: '史书：中平元年二月，三十六方同日起事。', mine: '你没有起事。你交出了名册。', branch: true, fruit: ['官府不再追你', '信众散了三成'] })
    pushLog('自首：交出名册，风声清零', '抉择')
    return { e, data: { confessed: true } }
  },
  'foe.spy'() {
    const e = env(); const p = e.patch.player; const F = ensureFoeAdv()
    if (!spend(p, { policy: 1, coin: 100 })) return { fail: bad('RES', '侦知要令 1、钱 100') }
    F.known = true
    X.evidence.push({ id: uid('ev'), title: '郡府主簿的底细', text: F.traitText, reliable: 0.9, xun: X.xun })
    pushLog('侦知：摸清了郡府军师的性子', '谋略')
    return { e, data: { text: F.traitText, known: true } }
  },
  'foe.sow'() {
    const e = env(); const p = e.patch.player; const F = ensureFoeAdv()
    if (!spend(p, { policy: 2, coin: 300 })) return { fail: bad('RES', '反间要令 2、钱 300') }
    const ok = (F.sowChance || 45) / 100 > Math.random()
    if (ok) { F.fooled = 2; pushLog('反间成了：他信了你兵多粮足', '反间') } else { F.sowChance = clamp((F.sowChance || 45) - 10, 20, 80); p.stats.pressure = clamp(p.stats.pressure + 8, 0, 100); pushLog('反间被识破，追剿 +8', '反间') }
    return { e, data: { ok, fooled: F.fooled, sowChance: F.sowChance } }
  },
  'foe.lure'() {
    const e = env(); const p = e.patch.player; const F = ensureFoeAdv()
    if (!F.canLure) return { fail: bad('BAD', '郡兵不在路上，诱不了') }
    if (!spend(p, { policy: 2 })) return { fail: bad('POLICY', '诱敌要 2 点政令') }
    p.stats.pressure = clamp(p.stats.pressure - 10, 0, 100)
    p.stats.prestige += 3
    X.foes.forEach(f => { f.seen = true; f.ambush = true })
    pushLog('诱敌：郡兵冒进入伏，设伏成了', '诱敌')
    return { e, data: { text: '郡兵被诱进三鸦路口，你的伏兵从两侧起身。', ok: true } }
  },
  'map.scout'(payload = {}) {
    const e = env(); const p = e.patch.player
    if (!spend(p, { coin: 50 })) return { fail: bad('RES', '斥候要钱帛 50') }
    const W = e.patch.world
    const site = (W.sites || []).find(s => s.id === payload.siteId) || (W.sites || [])[0] || {}
    const base = Number(site.power?.mid || site.power || 800)
    const jitter = 0.6 + Math.random() * 0.2
    const power = { min: Math.round(base * jitter), mid: base, max: Math.round(base * (1.3 + Math.random() * 0.2)), accuracy: 70 + Math.round(Math.random() * 20) }
    if (site.id) { site.power = power; site.scouted = true }
    X.evidence.push({ id: uid('ev'), title: `斥候回报：${site.name || '邻乡'}`, text: `约 ${power.mid} 人（${power.min}～${power.max}，准确度 ${power.accuracy}%）。`, reliable: power.accuracy / 100, xun: X.xun })
    pushLog(`侦察：${site.name || '邻乡'}约 ${power.mid} 人`, '侦察')
    return { e, data: { power, men: power.mid, siteId: site.id || null, accuracy: power.accuracy } }
  },
  'power.respond'(payload = {}) {
    const e = env(); const p = e.patch.player
    const it = ensureIntents(e).find(x => x.id === payload.intentId)
    if (!it) return { fail: bad('BAD', '没有这个动向') }
    const r = it.responses.find(x => x.key === payload.key)
    if (!r) return { fail: bad('BAD', '没有这个应对') }
    if (!spend(p, r.cost || {})) return { fail: bad('RES', `钱粮政令不够：${r.reason || ''}`) }
    it.chosen = r.key
    const eff = EFFECT[`${it.id}:${r.key}`]
    if (eff) eff(p)
    p.notices = [...(p.notices || []), { id: uid('n'), title: `已应对：${r.label}`, text: r.effect, kind: 'info' }]
    pushLog(`应对 ${it.title}：${r.label}`, '应对')
    return { e, data: { intentId: it.id, key: r.key, effect: r.effect } }
  },
  'camp.choose'(payload = {}) {
    const e = env(); const p = e.patch.player
    const side = payload.side === 'gov' ? 'gov' : 'yellow'
    if (!X.campPick && p.flags?.campChosen) return { fail: bad('BAD', '阵营已经选过了') }
    X.campPick = null
    p.flags.campChosen = true
    p.flags.campGov = side === 'gov'
    if (side === 'gov') {
      p.stats.pressure = 0; p.stats.daoXin = clamp(p.stats.daoXin - 30, 0, 100)
      p.rank = '县尉佐吏'; p.phase = 'revolt'
      addChronicle(1, { title: '向郡府告发', hist: C.nodeIntro?.[1]?.history || '', mine: '你把起事的消息卖给了郡府。', branch: true, fruit: ['换来赦免与佐吏名分', '黄巾视你为叛徒'] })
      pushLog('阵营：向郡府告发', '抉择')
    } else {
      p.stats.prestige += 10; p.stats.pressure = clamp(p.stats.pressure + 6, 0, 100)
      pushLog('阵营：随太平道起事', '抉择')
    }
    p.notices = [...(p.notices || []), { id: uid('n'), title: side === 'gov' ? '你告发了起事' : '黄天当立', text: side === 'gov' ? '赦免与名分到手，道心大损。' : '头裹黄巾，攻进县城。' }]
    return { e, data: { side } }
  },
  'army.feast'() {
    const e = env(); const p = e.patch.player
    const tr = e.patch.army.troops[0]
    if (!p.actionsLeft.feast) return { fail: bad('LIMIT', '本旬已经犒过军了') }
    const need = Math.max(1, Math.ceil((tr?.men || 0) / 100))
    if ((p.res.wine || 0) < need) return { fail: bad('RES', `酒不够（要 ${need} 坛）`) }
    if (!spend(p, { policy: 1 })) return { fail: bad('POLICY', '犒军要 1 点政令') }
    p.res.wine -= need; p.actionsLeft.feast = false
    if (tr) tr.morale = clamp((tr.morale || 50) + 5, 0, 100)
    p.stats.daoXin = clamp(p.stats.daoXin + 2, 0, 100)
    pushLog(`犒军：酒 ${need} 坛，士气 +5`, '军队')
    return { e, data: { wine: need, morale: tr?.morale } }
  },
  'demo.event'(payload = {}) {
    const e = env()
    const id = payload.cardId || `demo${(X.events || 0) + 1}`
    X.events = (X.events || 0) + 1
    const card = mkCard(id)
    e.patch.events.pending = [...(e.patch.events.pending || []), card]
    pushLog(`演示：发了一张事件卡「${card.title}」`, '演示')
    return { e, data: { event: card } }
  },
  'demo.visit'(payload = {}) {
    const e = env()
    if (payload.target) {
      toWubao(e, payload.target === 'changshe' ? 'changshe' : 'fan')
      pushLog(`演示：进了${payload.target}的版图`, '演示')
      return { e, data: { stronghold: e.patch.stronghold, target: payload.target } }
    }
    backHome(e)
    pushLog('演示：回到自己的县城', '演示')
    return { e, data: { stronghold: e.patch.stronghold, target: null } }
  },
  'demo.clock'(payload = {}) {
    const e = env()
    // {mode:'auto'} = 把时钟拨快一旬（下一次 state 时结算）；
    // {mode:'auto', untilXun} = 一直结算到那一旬（每旬都真跑一遍 8 步）；
    // {xun} = 直接跳到那一旬（不结算，时间轴拖动用）。
    if (payload.mode === 'auto') {
      const target = Number(payload.untilXun || 0)
      if (!target) return { e: cmdBase('demo.clock', { mode: 'auto' }), data: { xun: X.xun } }
      const delta = Math.min(30, Math.max(1, target - X.xun))
      let last = e
      for (let i = 0; i < delta; i++) { cmdBase('demo.clock', { mode: 'auto' }); last = cmdBase('state.get') }
      return { e: last, data: { xun: last.xunIndex, settled: delta } }
    }
    const env2 = cmdBase('demo.clock', payload.xun ? { xun: payload.xun } : { mode: 'auto' })
    return { e: env2, data: { xun: env2.xunIndex } }
  },
}

function mkCard(id) {
  return {
    id, kind: 'minor', title: '村口来了三十几个流民', time: '三月初', art: 'e2',
    body: '他们从北边来，说是官军烧了他们的村子。人群里有人一直低着头。',
    history: '中平元年春，南阳大疫之后又逢兵乱，流民成群南下。',
    advisor: '收下能得人心，可仓里只剩九旬的粮。先看看人群里有没有混进来的。',
    options: [
      { label: '开门收下，按户造册', text: '得信众，耗粮', icons: [{ k: 'followers', up: true }, { k: 'grain', up: false }] },
      { label: '送他们去邻县', text: '不得人，也不惹事', icons: [{ k: 'pressure', up: false }] },
      { label: '只收有保人的', text: '得一半人，风险小', icons: [{ k: 'followers', up: true }] },
    ],
    advisorPick: 2, defaultOption: 2, expireAt: Date.now() + 12 * 3600_000,
  }
}

export const view = { eventScene, ensureIntents, ensureFoeAdv, ensureFactions }
