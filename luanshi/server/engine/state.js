// 本地演示后端（不进仓库）：实现四个接口契约，状态全在内存。
// 契约：POST /api/command {type,reqId,payload} / GET /api/state / GET /api/config / POST /api/quote
// 演示时钟：1 旬 = 60 秒真实时间（正式服 5 小时）；长按头像 3 秒开演示时间轴。
import { CONFIG } from '../data/config.js'

const XUN_MS = 60_000
const NODE_NAMES = ['积累期', '甲子起事', '开仓聚众', '朝廷反扑', '长社之围', '颍川溃散', '广宗危局', '下曲阳与幕终']
const NODE_SPAN = [14, 3, 5, 5, 5, 5, 7, 4]           // 与 R-22-12 一致：14/14-17/17-22/…
const NODE_OFFSET = (() => { const o = []; let x = 0; for (const s of NODE_SPAN) { o.push(x); x += s } return o })()
const nodeOf = xun => { let k = 0; for (let i = 0; i < NODE_SPAN.length; i++) if (xun >= NODE_OFFSET[i]) k = i; return k }   // 0=积累期,1..7
const B = k => CONFIG.buildings.find(b => b.key === k)
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const now = () => Date.now()

let S = null           // 全局状态
let lastXunAt = 0      // 上次结算的真实时间
let idSeq = 1
const uid = p => `${p}${idSeq++}`

// ---------------- 建档 ----------------
function newPlayer({ name = '张渠帅', site = 'xiakou' } = {}) {
  const layout = CONFIG.layouts[`county_${site}`] || CONFIG.layouts.county_xiakou
  const plots = layout.plots.map(p => ({ ...p, stewardId: null }))
  const fields = plots.filter(p => p.zone === 'field')
  const wards = (layout.wards || []).map(w => ({ ...w }))
  return {
    name, origin: '太平道起事', site, phase: 'revolt', rank: '乡帅',
    res: { grain: 3000, coin: 800, wood: 300, iron: 100, weapon: 300, bow: 0, crossbow: 200, armor: 50, wine: 12, followers: 600, soldiers: 300 },
    stats: { prestige: 50, policy: 10, daoXin: 62, pressure: 12 },
    hidden: 0, prophecy: 3, waste: [], notices: [],
    actionsLeft: { fushui: 3, ritual: 1, hire: true, persuade: true, feast: true },
    defensePlan: 'closed', ending: null, guide: { step: 1, done: false },
    history: [], grainXun: 9,
    capsOverride: null,
    _plots: plots, _fields: fields, _wards: wards, _layout: layout.key,
  }
}

function buildSites(site) {
  const cm = CONFIG.countyMap
  const here = CONFIG.startSites.find(s => s.key === site) || CONFIG.startSites[0]
  const out = [{ id: 'home', kind: 'home', name: '本县', x: here.at[0], y: here.at[1], site }]
  cm.towns.filter(t => t.name !== '宛城').slice(0, 3).forEach((t, k) => out.push({ id: `p${k + 1}`, kind: 'village', name: '邻乡·' + t.name, x: t.at[0], y: t.at[1] }))
  out.push({ id: 'n1', kind: 'npc', name: '方城山寨', x: 46, y: 36 })
  out.push({ id: 'b1', kind: 'keep', name: '樊氏坞堡', x: 26, y: 44 })
  out.push({ id: 'c1', kind: 'city', name: '宛城', x: 18, y: 52 })
  out.push({ id: 'c3', kind: 'city', name: '长社', x: 76, y: 8 })
  return out
}
function initState(login) {
  const P = newPlayer(login)
  const roster = [
    mkTalent('bookman', 0), mkTalent('daodi', 1),
  ]
  S = {
    seasonId: 'local', countyId: 'nanyang-1', version: 0,
    configVer: CONFIG.version, demo: true,
    xunIndex: 15, lastXunAt: now(),
    player: P,
    stronghold: {
      kind: 'county', layout: P._layout, plots: P._plots, fields: P._fields, wards: P._wards,
      done: [], bubbles: [], anomalies: [],
    },
    army: {
      troops: [{ id: 't1', name: '前部', org: '黄巾·渠帅部', units: { daozhong: 200, daodun: 100 }, leadId: null, viceId: null, officers: [null, null, null], men: 300, cap: 1000, power: 0, scale: '一曲', quality: '寻常之师', grain: 180, morale: 55, veteran: 0, wins: 0, state: 'home' }],
      stock: { weapon: 300, bow: 0, crossbow: 200, armor: 50, iron: 100 },
      slots: [], slotCount: 1, drill: { daozhong: 1, daodun: 1 }, drillCap: 1, conscript: 'normal', troopCap: 2, wounded: [],
    },
    talent: { roster, candidates: [mkCandidate('tiejiang'), mkCandidate('laonong')], rumors: ['zhoucang'], captives: [], namedCap: 1 },
    events: { pending: [mkEvent('e1')] },
    advisor: { headline: '官军已到邻县，约八百人。', advisor: { name: '乡里书生', por: 'bookman' }, report: { situation: '官军已到邻县，约八百人。', advice: '先修城门，再囤粮。', predict: '下旬官军来攻，七成把握。', confidence: 0.7 }, score: { hit: 3, miss: 2 } },
    world: { sites: buildSites(P.site), marches: [], faction: { yellow: 120, gov: 90 } },
    battle: null, log: [], powers: {},
    guide: 0,
  }
  pushLog('起事：攻占县城，改县寺为渠帅府。')
  recompute()
}

function mkTalent(ref, starOverride) {
  const t = CONFIG.talents.find(x => x.ref === ref)
  return {
    id: uid('g'), ref: t.ref, name: t.name, star: starOverride ?? t.star, por: t.por,
    stats: t.stats, traits: t.traits.map(([key, now]) => ({ key, now, cap: 100 })), skills: [],
    character: t.character, faith: t.ref === 'daodi' ? 100 : 50, loyalty: 65,
    salary: t.star * 30, post: 'idle', lockUntilXun: 0, idleXun: 0, rewardedXun: -1,
    awayUntil: 0, awayJob: null, fame: t.fame, yanyi: t.yanyi, named: t.star >= 3,
    fee: t.star * 80,
  }
}
const mkCandidate = ref => { const t = mkTalent(ref); t.post = ''; t.fee = t.star * 80; return t }

function mkEvent(id) {
  return {
    id, kind: 'minor', title: '亭长来查「妖道」', time: '三月初', art: 'e1',
    body: '亭长带着两名亭卒进了乡里，挨家挨户问谁家供着黄神像、谁夜里聚众念经。',
    history: '灵帝光和年间屡有大疫，太平道靠符水治病聚起信众。',
    advisor: '亭长俸禄微薄，给他些好处，他未必想多事。',
    options: [
      { label: '塞钱打发', icons: [{ k: 'coin', up: false }, { k: 'pressure', up: false }] },
      { label: '连夜藏起经书神像', icons: [{ k: 'daoXin', up: false }, { k: 'pressure', up: false }] },
      { label: '把亭长扣下', icons: [{ k: 'pressure', up: true }, { k: 'prestige', up: true }] },
    ],
    advisorPick: 0, defaultOption: 1, expireAt: now() + 12 * 3600_000,
  }
}

// ---------------- 派生值 ----------------
function caps() {
  const P = S.player, plots = S.stronghold.plots
  const lv = k => Math.max(0, ...plots.filter(p => p.key === k && p.state === 'built').map(p => p.level))
  const fu = Math.max(1, lv('fu') || lv('chapel') || 1)
  const house = lv('house'), shelter = plots.filter(p => p.key === 'shelter').length
  const followers = 500 + fu * 500 + (house ? Math.round(500 * 1.2 ** (house - 1)) : 0) + shelter * 800
  const granary = lv('granary')
  const grain = 6000 + Math.round(4000 * 1.2 ** Math.max(0, granary - 1))
  const roster = 3 + fu
  const soldiers = Math.floor((P.res.followers + P.res.soldiers) / 2)
  const hidden = Math.round(200 * 1.2 ** Math.max(0, lv('hidepit') - 1))
  return { grain, followers, soldiers, roster, hidden, fu }
}

function armyPower() {
  const tr = S.army.troops[0], P = S.player
  const mul = 1 + 0.05 * ((S.army.drill.daodun || 1) - 1)
  const morale = 0.6 + 0.8 * P.stats.daoXin / 100
  const base = Object.entries(tr.units).reduce((a, [k, v]) => a + (CONFIG.units.find(u => u.key === k)?.base || 30) * v / 100, 0)
  const leader = (1 + 70 / 300) * (1 + 60 / 200)
  return Math.round(base * mul * clamp(1 * morale * leader * 1.04, 0.3, 3))
}

function recompute() {
  const P = S.player, c = caps()
  P.res.followers = Math.min(P.res.followers, c.followers)
  P.res.soldiers = Math.min(P.res.soldiers, c.soldiers)
  P.res.grain = Math.min(P.res.grain, c.grain)
  P.caps = c
  const tr = S.army.troops[0]
  tr.men = Object.values(tr.units).reduce((a, b) => a + b, 0)
  tr.cap = 1000
  tr.power = armyPower()
  tr.scale = tr.power < 300 ? '小股' : tr.power < 1000 ? '一曲' : tr.power < 3000 ? '一部' : '一军'
  tr.quality = '寻常之师'
  tr.grain = Math.round(tr.men * 0.6)
  P.grainXun = Math.max(0, Math.round(P.res.grain / Math.max(1, P.res.followers * 0.4 + P.res.soldiers * 0.6)))
}

// ---------------- 每旬结算（§22 八步的简化版） ----------------
function tick() {
  const passed = Math.floor((now() - S.lastXunAt) / XUN_MS)
  if (passed <= 0) return
  for (let k = 0; k < Math.min(passed, 48); k++) oneXun()
  S.lastXunAt += passed * XUN_MS
}

function oneXun() {
  const P = S.player, c = caps()
  const plots = S.stronghold.plots
  const lv = k => Math.max(0, ...plots.filter(p => p.key === k && p.state === 'built').map(p => p.level))
  const fields = plots.filter(p => p.zone === 'field' && p.key === 'farm').length
  const market = lv('market'), tan = lv('tan')
  // ① 产出（入账即夹上限）
  const gainGrain = 100 + fields * 40
  const gainCoin = (market ? Math.round(150 * 1.2 ** (market - 1)) : 0) + Math.round(P.res.followers / 1000 * 80)
  const gainFol = tan ? Math.round(60 * 1.2 ** (tan - 1)) : 0
  addRes('grain', gainGrain); addRes('coin', gainCoin)
  // ② 消耗
  const eat = Math.round(P.res.followers * 0.4 + P.res.soldiers * 0.6)
  P.res.grain -= eat
  // ③ 断粮
  if (P.res.grain < 0) { P.res.grain = 0; P.stats.daoXin -= 10; P.res.followers = Math.floor(P.res.followers * 0.95); P.res.soldiers = Math.floor(P.res.soldiers * 0.97); pushLog('断粮：道心 −10，信众与兵员流失。') }
  // ④ 人口（新来的不进城）
  if (gainFol) P.res.followers = Math.min(c.followers, P.res.followers + gainFol)
  // ⑤ 完成项
  for (const p of plots) if (p.dueAt && p.dueAt <= now()) { p.state = p.state === 'demolishing' ? 'empty' : 'built'; if (p.key) p.level = p.level || 1; S.stronghold.done.push({ plotId: p.id, key: p.key, level: p.level, effText: B(p.key)?.levels?.[p.level - 1]?.effText }); p.dueAt = null }
  for (const slot of S.army.slots) if (slot.dueAt <= now()) { S.army.troops[0].units[slot.unit] = (S.army.troops[0].units[slot.unit] || 0) + slot.count; S.army.troops[0].units.daozhong = Math.max(0, (S.army.troops[0].units.daozhong || 0) - slot.count); }
  S.army.slots = S.army.slots.filter(x => x.dueAt > now())
  // ⑥ 自然变化
  P.stats.daoXin = clamp(P.stats.daoXin + (P.stats.daoXin < 50 ? 2 : -2), 0, 100)
  if (P.stats.daoXin < 30) P.res.followers = Math.floor(P.res.followers * 0.97)
  const coef = [0.5, 0.5, 1, 1.5, 2, 2, 2.5, 2.5][nodeOf(S.xunIndex + 1)] || 1
  P.stats.pressure = clamp(P.stats.pressure + Math.round(P.res.followers / 1000 * coef), 0, 100)
  // ⑦ 讨伐
  if (P.stats.pressure >= 70 && !S.battle) { startRaid() }
  // ⑧ 政令点
  P.stats.policy = Math.min(12, P.stats.policy + 6)
  P.actionsLeft = { fushui: 3, ritual: 1, hire: true, persuade: true, feast: true }
  // 历史与事件
  P.history = [...(P.history || []), { daoXin: P.stats.daoXin, followers: P.res.followers }].slice(-10)
  if (S.xunIndex % 2 === 0 && S.events.pending.length < 3) S.events.pending.push(mkEvent(uid('e')))
  S.xunIndex++
  recompute()
}

function addRes(k, v) {
  const P = S.player, c = caps()
  const before = P.res[k] || 0
  P.res[k] = k === 'grain' ? Math.min(c.grain, before + v) : before + v
  const cap = k === 'grain' ? c.grain : null
  if (cap && before + v > cap) P.waste = [...(P.waste || []), `浪费 ${Math.round(before + v - cap)} 粮（超上限）`].slice(-3)
}

function startRaid() {
  const node = nodeOf(S.xunIndex)
  const enemyPower = [0, 400, 600, 900, 1000, 1000, 1300, 1500][node] || 400
  const e = { id: uid('b'), seg: 0, kind: 'raid', enemy: { power: enemyPower, men: enemyPower * 2 }, mine: S.army.troops[0].power, segments: [], result: null }
  S.battle = e
  pushLog(`第 ${S.xunIndex} 旬：郡兵讨伐（战力 ${enemyPower}），进入战斗。`)
}

// ---------------- 信封 ----------------
function envelope(extra = {}) {
  const P = S.player, node = nodeOf(S.xunIndex)
  const patch = {
    player: P, stronghold: S.stronghold, army: S.army, talent: S.talent,
    events: S.events, advisor: S.advisor, world: S.world, battle: S.battle, log: S.log.slice(-30), powers: S.powers,
  }
  S.version++
  return {
    ok: true, seasonId: S.seasonId, countyId: S.countyId,
    stateVersion: S.version, xunIndex: S.xunIndex,
    serverNow: now(), nextXunAt: S.lastXunAt + XUN_MS,
    node: { id: node, name: NODE_NAMES[node] }, xunInNode: S.xunIndex - NODE_OFFSET[node] + 1,
    configVer: S.configVer, demo: true, patch, ...extra,
  }
}
const err = (code, text) => ({ ok: false, reason: { code, text } })
function pushLog(text) { S.log.push({ id: uid('l'), xun: S.xunIndex, text }) }

// ---------------- 命令 ----------------
function cmd(type, payload = {}) {
  const P = S?.player
  switch (type) {
    case 'state.get': return envelope()
    case 'auth.login': initState(payload); return envelope()
    case 'build.create': {
      const plot = S.stronghold.plots.find(p => p.id === payload.plotId); const b = B(payload.key)
      if (!plot || !b) return err('BAD', '没有这块地或建筑')
      if (plot.state !== 'empty') return err('BAD', '这块地不是空的')
      if (P.stats.policy < 1) return err('POLICY', '政令点不够')
      const q = buildQuote(plot.id, payload.key)
      if (!q.can) return err('BAD', q.reason)
      P.stats.policy -= 1
      Object.assign(plot, { key: payload.key, state: 'building', level: 1, dueAt: now() + q.min * 6000 })
      pushLog(`开工：${b.name}（${q.min} 分）`)
      return envelope()
    }
    case 'build.upgrade': {
      const plot = S.stronghold.plots.find(p => p.id === payload.plotId)
      const q = buildQuote(plot.id)
      if (!q.can) return err('BAD', q.reason || '不能升级')
      P.stats.policy -= 1; P.res.coin -= q.cost.coin; P.res.grain -= q.cost.grain
      plot.level += 1; plot.state = 'building'; plot.dueAt = now() + q.min * 6000
      pushLog(`升级：${B(plot.key).name} → ${plot.level} 级`)
      return envelope()
    }
    case 'build.cancel': {
      const plot = S.stronghold.plots.find(p => p.id === payload.plotId)
      if (plot?.state === 'building') { plot.state = 'empty'; plot.key = null; plot.level = 0; plot.dueAt = null }
      return envelope()
    }
    case 'build.demolish': {
      const plot = S.stronghold.plots.find(p => p.id === payload.plotId)
      if (plot) { plot.state = 'empty'; plot.key = null; plot.level = 0; P.res.wood += 150 }
      return envelope()
    }
    case 'action.fushui': {
      if (P.actionsLeft.fushui <= 0) return err('LIMIT', '本旬符水用完了')
      if (P.res.grain < 200) return err('RES', '粮不够')
      const half = P.actionsLeft.fushui === 1
      P.res.grain -= 200; P.actionsLeft.fushui--
      P.res.followers = Math.min(P.caps.followers, P.res.followers + (half ? 40 : 80))
      P.stats.daoXin = clamp(P.stats.daoXin + (half ? 2 : 4), 0, 100)
      return envelope({ data: { followers: half ? 40 : 80 } })
    }
    case 'action.ritual': {
      if (P.actionsLeft.ritual <= 0) return err('LIMIT', '本节点已祭过')
      if (P.res.coin < 500) return err('RES', '钱帛不够')
      P.res.coin -= 500; P.actionsLeft.ritual = 0; P.stats.daoXin = Math.max(70, P.stats.daoXin)
      return envelope({ data: { daoXin: P.stats.daoXin } })
    }
    case 'action.sermon': {
      if (P.stats.policy < 2) return err('POLICY', '政令点不够')
      const t = S.talent.roster.find(x => x.id === payload.talentId); if (!t) return err('BAD', '没有这个人')
      P.stats.policy -= 2; t.post = 'away'; t.awayJob = { kind: 'sermon' }; t.awayUntil = now() + XUN_MS
      P.res.followers = Math.min(P.caps.followers, P.res.followers + 150)
      pushLog(`${t.name} 外出布道`)
      return envelope()
    }
    case 'action.hide': {
      if (P.stats.policy < 1) return err('POLICY', '政令点不够')
      const add = Math.min(P.caps.hidden - P.hidden, Math.floor(P.res.followers * 0.05))
      P.stats.policy -= 1; P.hidden += add; P.stats.pressure = clamp(P.stats.pressure + Math.round(add / 100), 0, 100)
      return envelope({ data: { hidden: P.hidden } })
    }
    case 'army.conscript': S.army.conscript = payload.mode; return envelope()
    case 'army.drill': {
      const u = payload.unit; const cap = S.army.drillCap
      if ((S.army.drill[u] || 1) >= cap) return err('LIMIT', '已到操练上限')
      if (P.res.coin < 300) return err('RES', '钱帛不够')
      P.res.coin -= 300; S.army.drill[u] = (S.army.drill[u] || 1) + 1
      return envelope({ data: { level: S.army.drill[u] } })
    }
    case 'army.refit': {
      const { from = 'daozhong', to, count = 100 } = payload
      const tr = S.army.troops[0]
      if ((tr.units[from] || 0) < count) return err('BAD', '人不够')
      if (to === 'daozhong') { tr.units[from] -= count; tr.units.daozhong = (tr.units.daozhong || 0) + count; return envelope() }
      const need = count
      if ((S.army.stock.weapon || 0) < need) return err('RES', '兵器不够')
      S.army.stock.weapon -= need
      tr.units[from] -= count; tr.units[to] = (tr.units[to] || 0) + count
      S.army.slots.push({ unit: to, count, dueAt: now() + XUN_MS })
      pushLog(`换装 ${count} 人 → ${CONFIG.units.find(u => u.key === to)?.name}`)
      return envelope()
    }
    case 'army.feast': {
      if (P.res.wine < 1) return err('RES', '没有酒')
      P.res.wine -= 1; P.army.troops[0].morale = clamp(P.army.troops[0].morale + 5, 0, 100); P.stats.daoXin = clamp(P.stats.daoXin + 2, 0, 100)
      return envelope()
    }
    case 'army.formation': {
      if (S.army.troops.length >= S.army.troopCap) return err('LIMIT', '部队数到顶')
      S.army.troops.push({ id: uid('t'), name: payload.name || '新军', org: '黄巾·渠帅部', units: {}, leadId: null, viceId: null, officers: [null, null, null], men: 0, cap: 1000, power: 0, scale: '小股', quality: '乌合之众', grain: 0, morale: 50, veteran: 0, wins: 0, state: 'home' })
      return envelope()
    }
    case 'army.transfer': { const { fromId, toId, unit = 'daozhong', count = 100 } = payload; const a = S.army.troops.find(t => t.id === fromId), b = S.army.troops.find(t => t.id === toId); if (!a || !b) return err('BAD', '没有这支部队'); a.units[unit] = Math.max(0, (a.units[unit] || 0) - count); b.units[unit] = (b.units[unit] || 0) + count; return envelope() }
    case 'talent.list': return envelope()
    case 'talent.recruit': {
      const c = S.talent.candidates.find(x => x.id === payload.candidateId); if (!c) return err('BAD', '名单里没有他')
      if (S.talent.roster.length >= P.caps.roster) return err('LIMIT', '名册满了')
      if (P.res.coin < (c.fee || 0) || P.stats.policy < 1) return err('RES', '钱或政令点不够')
      P.res.coin -= c.fee; P.stats.policy -= 1; c.post = 'idle'; c.fee = 0
      S.talent.roster.push(c); S.talent.candidates = S.talent.candidates.filter(x => x.id !== c.id)
      pushLog(`招到 ${c.name}`)
      return envelope()
    }
    case 'talent.assign': {
      const t = S.talent.roster.find(x => x.id === payload.talentId); if (!t) return err('BAD', '没有这个人')
      if (t.lockUntilXun > S.xunIndex) return err('LOCK', '刚换过岗，一旬内不能再换')
      if (t.post === 'steward') { const p = S.stronghold.plots.find(p => p.stewardId === t.id); if (p) p.stewardId = null }
      if (payload.post === 'steward') { const p = S.stronghold.plots.find(p => p.id === payload.ref); if (p) p.stewardId = t.id }
      t.post = payload.post; t.lockUntilXun = S.xunIndex + 1
      return envelope()
    }
    case 'talent.reward': {
      const t = S.talent.roster.find(x => x.id === payload.talentId); if (!t) return err('BAD', '没有这个人')
      if (P.res.coin < 50 * t.star) return err('RES', '钱帛不够')
      P.res.coin -= 50 * t.star; t.loyalty = clamp(t.loyalty + 10, 0, 100); t.rewardedXun = S.xunIndex
      return envelope({ data: { loyalty: t.loyalty } })
    }
    case 'talent.dismiss': {
      const t = S.talent.roster.find(x => x.id === payload.talentId); if (!t) return err('BAD', '没有这个人')
      S.talent.roster = S.talent.roster.filter(x => x.id !== t.id)
      return envelope()
    }
    case 'talent.search': return envelope()
    case 'talent.hire': { const t = mkTalent('tiejiang'); t.post = 'idle'; t.loyalty = 50; S.talent.roster.push(t); P.stats.policy -= 1; return envelope() }
    case 'talent.banquet': { if (P.res.wine < 20) return err('RES', '酒不够（要 20 坛）'); P.res.wine -= 20; S.talent.roster.forEach(t => t.loyalty = clamp(t.loyalty + 5, 0, 100)); P.actionsLeft.persuade = true; return envelope() }
    case 'talent.persuade': return err('NONE', '没有俘虏')
    case 'talent.captive': return envelope()
    case 'talent.rumor': { const ref = payload.ref; const t = mkTalent(ref); t.post = 'idle'; S.talent.roster.push(t); S.talent.rumors = S.talent.rumors.filter(x => x !== ref); P.stats.policy -= 2; return envelope() }
    case 'event.decide': {
      const e = S.events.pending.find(x => x.id === payload.instanceId); if (!e) return err('BAD', '这张卡不在了')
      const opt = e.options[payload.option]
      if (payload.option === 0) { P.res.coin -= 150; P.stats.pressure = clamp(P.stats.pressure - 15, 0, 100) }
      if (payload.option === 1) { P.stats.daoXin = clamp(P.stats.daoXin - 3, 0, 100); P.stats.pressure = clamp(P.stats.pressure - 5, 0, 100) }
      if (payload.option === 2) { P.stats.pressure = clamp(P.stats.pressure + 25, 0, 100); P.stats.prestige += 10 }
      S.events.pending = S.events.pending.filter(x => x.id !== e.id)
      P.notices = [...(P.notices || []), { id: uid('n'), title: `已决定：${opt.label}`, text: '部分后果几旬后才显现。' }]
      pushLog(`事件：${e.title} → ${opt.label}`)
      return envelope()
    }
    case 'advisor.report': return envelope()
    case 'advisor.challenge': {
      const truth = `官军实数约 ${800 + (S.xunIndex % 3) * 100} 人（不是三百）。`
      return envelope({ data: { reply: truth } })
    }
    case 'battle.choice': {
      const b = S.battle; if (!b) return err('BAD', '没有战斗')
      b.seg++
      const ratio = (b.mine * (1 + 0.15 * (payload.choice === 0 ? 1 : -1))) / Math.max(1, b.enemy.power)
      if (b.seg >= 3) {
        const win = ratio >= 1.1 || (ratio > 0.9 && Math.random() < 0.5)
        if (win) { P.res.soldiers = Math.floor(P.res.soldiers * 0.8); P.stats.pressure = 40; P.stats.daoXin = clamp(P.stats.daoXin + 8, 0, 100) }
        else { P.res.soldiers = Math.floor(P.res.soldiers * 0.65); P.stats.pressure = clamp(P.stats.pressure - 15, 0, 100); P.stats.daoXin = clamp(P.stats.daoXin - 12, 0, 100) }
        P.notices = [...(P.notices || []), { id: uid('n'), title: win ? '打退了郡兵' : '讨伐失利', text: `战力比 ${ratio.toFixed(2)}` }]
        pushLog(`${win ? '胜' : '败'}：讨伐战力比 ${ratio.toFixed(2)}`)
        S.battle = null
      } else { b.segments.push({ seg: b.seg, choice: payload.choice, ratio }) }
      return envelope()
    }
    case 'map.county': return envelope()
    case 'map.scout': { P.res.coin = Math.max(0, P.res.coin - 50); return envelope({ data: { power: [800, 1200] } }) }
    case 'world.faction': return envelope()
    case 'log.list': return envelope()
    case 'guide.step': S.guide = payload.step; return envelope()
    case 'notice.ack': { P.notices = (P.notices || []).filter(n => n.id !== payload.noticeId); return envelope() }
    case 'ending.branch': { P.phase = 'ending'; P.ending = { branch: payload.branch, title: '受招安', text: '交出一半兵与军械，转为降将。' }; return envelope() }
    case 'demo.jump': {
      const key = payload.key || 'n1'
      const node = key.startsWith('n') ? +key.slice(1) : key.startsWith('accum') ? 0 : nodeOf(S.xunIndex)
      S.xunIndex = NODE_OFFSET[node] + 1
      P.stats = { prestige: 50 + node * 10, policy: 12, daoXin: clamp(70 - node * 6, 20, 90), pressure: clamp(10 + node * 12, 0, 100) }
      S.events.pending = [mkEvent(uid('e'))]
      pushLog(`演示：跳到 ${NODE_NAMES[node]}`)
      return envelope()
    }
    case 'demo.clock': { if (payload.mode === 'auto') { S.lastXunAt -= XUN_MS } else if (payload.xun) { S.xunIndex = payload.xun; S.lastXunAt = now() } return envelope() }
    case 'demo.burn': { S.stronghold.wards = S.stronghold.wards.map((w, k) => k < 2 ? { ...w, state: 'burnt', fireUntil: now() + 2 * XUN_MS } : w); return envelope() }
    case 'power.respond': return envelope()
    default: return err('BAD', `未知命令：${type}`)
  }
}

// ---------------- 报价 ----------------
function buildQuote(plotId, key) {
  const P = S.player, plot = S.stronghold.plots.find(p => p.id === plotId)
  if (!plot) return { can: false, reason: '没有这块地' }
  const k = key || plot.key
  const b = B(k); if (!b) return { can: false, reason: '这里不能建' }
  const lv = key ? 1 : (plot.level || 1) + 1
  const l = b.levels[lv - 1]; if (!l) return { can: false, reason: '已到最高级', maxed: true }
  const c = l.cost || { coin: 0, grain: 0, wood: 0, min: 5 }
  const topUp = Math.max(0, c.wood - P.res.wood) * 2
  let reason = null
  if (P.stats.policy < 1) reason = '政令点不够'
  else if (P.res.coin < c.coin) reason = `钱帛不够（差 ${c.coin - P.res.coin}）`
  else if (P.res.grain < c.grain) reason = '粮草不够'
  else if (P.res.coin < c.coin + topUp) reason = '木石与钱帛都不够'
  else if (plot.locked > (nodeOf(S.xunIndex))) reason = `${'①②③④⑤⑥⑦'[plot.locked - 1]} 起才能用`
  return { can: !reason, reason, cost: { coin: c.coin, grain: c.grain, wood: c.wood }, min: c.min, topUp, maxed: lv >= b.levels.length }
}

function quoteOf(type, payload = {}) {
  switch (type) {
    case 'build.quote': return { ok: true, data: buildQuote(payload.plotId, payload.key) }
    case 'army.quote': return { ok: true, data: { power: armyPower() + 120 } }
    case 'march.quote': return { ok: true, data: { march: '1 旬', odds: 0.62 } }
    case 'refit.quote': return { ok: true, data: { weapon: payload.count || 100, coin: 50 } }
    default: return { ok: false, reason: { code: 'BAD', text: '没有这种报价' } }
  }
}

// ---------------- 对外 ----------------
function ensure() { if (!S) return false; tick(); return true }

export const api = {
  config: (ver) => ({ ok: true, data: CONFIG, version: CONFIG.version }),
  state: (since) => { if (!S && globalThis.__LS_AUTO__) initState({ name: '张牛角', site: 'xiakou' }); if (!ensure()) return err('NO_PLAYER', '还没建档'); return envelope() },
  command: ({ type, payload }) => {
    if (type === 'auth.login') { const env = cmd(type, payload); return env }
    if (!ensure()) return err('NO_PLAYER', '还没建档')
    return cmd(type, payload)
  },
  quote: ({ type, payload }) => quoteOf(type, payload),
  reset: () => { S = null },
}

export default api

// 与 src/api/http.js 同名导出，供 src/api/index.js 的 mock 分支直接调用
export const config = async ver => api.config(ver)
export const state = async since => api.state(since)
export const command = async c => api.command(c)
export const quote = async q => quoteOf(q?.type, q?.payload)
export const reset = async () => api.reset()