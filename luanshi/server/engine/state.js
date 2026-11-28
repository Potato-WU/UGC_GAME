// 第一幕规则引擎：依据前端参考实现迁入，状态与读模型统一由此维护。
import { BUILD, CHAPEL_WHITELIST, COUNTY_WHITELIST, UNITS, SCALE, QUALITY, TALENTS, RANDOM_NAMES, TRAIT_POOL, CRAFT_TRAITS, FEE, SALARY, STAR_ODDS, NODES, MAJOR, CHANGSHE, NORMAL_SEGS, BATTLE_SEGS, DEFENSE_PLANS, ENDINGS, LAYOUTS, ZONES, SITES, START_SITES, worldSites, CONST, EVENTS, makeConfig } from '../data/config.js'

const XUN = 5 * 3600e3
const B = Object.fromEntries(BUILD.map(b => [b.key, b]))
const U = Object.fromEntries(UNITS.map(u => [u.key, u]))
const RES = ['grain', 'coin', 'wood', 'iron', 'weapon', 'bow', 'crossbow', 'armor', 'followers', 'soldiers', 'wine']
const POINTS = { 'build.create': 1, 'build.upgrade': 1, 'build.demolish': 1, 'action.fushui': 1, 'action.sermon': 2, 'action.ritual': 3, 'action.raid': 2, 'action.hide': 1, 'army.refit': 1, 'army.drill': 1, march: 2, 'talent.recruit': 1, 'talent.reward': 1, 'talent.search': 2, 'talent.persuade': 1, 'army.feast': 1, 'talent.banquet': 1, 'ward.pacify': 1, 'map.scout': 1, 'siege.start': 2 }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const r1 = v => Math.round(v * 10) / 10
let S = null            // 整个“服务器”状态（1 服 1 郡 1 玩家）
let seq = 1
const id = p => p + (seq++)

// ---------- 随机数：确定性 LCG，种子进状态 ----------
function rnd() { S.seed = (S.seed * 1664525 + 1013904223) >>> 0; return S.seed / 4294967296 }
const pick = arr => arr[Math.floor(rnd() * arr.length)]

// ---------- 时钟 ----------
const now = () => Date.now() + S.clockOffset + (Date.now() - S.realT0) * (S.speed - 1)
const xunOf = t => Math.floor((t - S.startsAt) / XUN)
// 大节点按日历开，但全郡合力和你的局部动作能让它早来或晚来一旬（R-24-01「大势不改，时间可移」）；最多累计挪两旬
const nodesNow = () => { const sh = (S && S.nodeShift) || {}; let acc = 0; return NODES.map(n => { acc += sh[n.id] || 0; return n.id ? { ...n, from: n.from + acc, shift: acc } : n }) }
const nodeOfXun = x => nodesNow().reverse().find(n => x >= n.from) || NODES[0]
const realMin = m => m * 60e3 // 工期按现实分钟；本地演示的加速由 speed 统一处理

// ---------- 建档 ----------
export function freshPlayer(name = '张牛角', site = 'xialu') {
  if (!START_SITES.some(s => s.key === site)) site = 'xialu'
  const t = Date.now()
  S = { seed: 20261126, startsAt: t, realT0: t, clockOffset: 0, speed: 1, version: 1, settledXun: 0, actions: {},
    player: { name, origin: 'taiping', site, phase: 'accum', res: { grain: 800, coin: 450, wood: 300, iron: 0, weapon: 0, bow: 0, crossbow: 0, armor: 0, followers: 200, soldiers: 0, wine: 0 },
      stats: { daoXin: 60, pressure: 5, prestige: 0, policy: 6 }, hidden: 0, xunUsed: { fushui: 0, hire: 0, persuade: 0, feast: 0, banquet: 0 }, ritualNode: -1, conscript: 'normal', flags: {}, mods: [], history: [], prophecy: 0,
      guide: { step: 1, done: false }, notices: [], ending: null, lastCampaignXun: -99, waste: [] },
    stronghold: null, army: { troops: [{ id: 't1', name: '本部', org: '小帅部', leadId: 'dizi', viceId: null, officers: [null], units: {}, veteran: 0, morale: 60, state: 'idle' }], stock: {}, slots: [], drill: {} },
    talents: [], candidates: [], captives: [], events: [], delayed: [], firedCards: [], log: [], advisor: { ref: 'shusheng', record: [], report: null, challengesLeft: 3 },
    world: { sites: worldSites(site).map(s => ({ ...s, scouted: 0 })), marches: [], faction: null }, battle: null, ending: null }
  S.stronghold = makeChapel()
  addTalent('shusheng', 'advisor'); addTalent('dizi', 'officer')
  rollCandidates(); makeReport()
  logIt('积累期', '你在乡里设了道堂，暗中传教。')
  return S
}
function makeChapel() {
  const L = LAYOUTS['chapel_' + S.player.site]
  return { kind: 'chapel', layout: 'chapel_' + S.player.site, plots: L.plots.map(p => ({ ...p, state: p.start ? 'built' : 'empty', key: p.start || null, level: p.start ? 1 : 0, dueAt: null, toLevel: null, stewardId: null })),
    fields: L.fields.map(f => ({ ...f, state: 'empty', key: null, level: 0 })), wards: [], craftsmen: 1 }
}
function makeCounty(fuLevel, keep) {
  const L = LAYOUTS['county_' + S.player.site]
  // 起事时归附的里：东安里、安定里；其余里未归附，里里的地基是破屋（据点版图设计.md 第五节）
  const wards = L.wards.map(w => ({ id: w.id, name: w.name, state: ['w1', 'w5'].includes(w.id) ? 'pacified' : 'unrest' }))
  const calm = id => wards.find(w => w.id === id)?.state === 'pacified'
  const plots = L.plots.map(p => {
    const base = { ...p, dueAt: null, toLevel: null, stewardId: null }
    if (p.start) { const key = p.start, lv = key === 'fu' ? fuLevel : keep[key] || 1; return { ...base, state: 'built', key, level: lv } }
    if (p.ward && !calm(p.ward)) return { ...base, state: 'ruin', key: null, level: 0 }
    return { ...base, state: 'empty', key: null, level: 0 }
  })
  for (const p of plots) p.locked = p.unlock > 1 ? p.unlock : 0
  const farms = keep.farms || 0
  return { kind: 'county', layout: 'county_' + S.player.site, plots, wards, fields: L.fields.map((f, k) => ({ ...f, state: k < farms ? 'built' : 'empty', key: k < farms ? 'farm' : null, level: k < farms ? 1 : 0 })), craftsmen: 1 }
}
function addTalent(ref, post = 'idle', extra = {}) {
  const T = TALENTS.find(t => t.ref === ref)
  const t = { id: ref, ref, name: T.name, star: T.star, stats: T.stats, traits: T.traits.map(([k, v, cap]) => ({ key: k, now: v, cap })), skills: T.skills, character: T.character, faith: T.faith, por: T.por, fame: T.fame, yanyi: !!T.yanyi,
    salary: SALARY[T.star], loyalty: extra.loyalty ?? (T.origin === 'start' ? 80 : 65), post, postRef: null, lockUntilXun: -1, awayUntil: null, idleXun: 0, rewardedXun: -1, named: !!T.yanyi || ['zhoucang', 'peiyuanshao'].includes(ref) }
  S.talents.push(t); return t
}
function genTalent(star, trait) {
  const name = pick(RANDOM_NAMES) + (rnd() < .5 ? '' : ''), tr = trait || pick(TRAIT_POOL), base = 20 + star * 12
  const stats = [0, 0, 0, 0, 0].map(() => Math.round(base + rnd() * 18))
  return { id: id('g'), ref: null, name, star, stats, traits: [{ key: tr, now: Math.round(base + 10 + rnd() * 10), cap: [0, 30, 50, 70, 85, 100][star] }], skills: [], character: [pick(['勤勉', '贪', '胆小', '豪爽', '寡言', '急躁'])], faith: Math.round(30 + rnd() * 50), por: null,
    salary: SALARY[star], loyalty: 65, post: 'idle', postRef: null, lockUntilXun: -1, awayUntil: null, idleXun: 0, rewardedXun: -1, fee: FEE[star], expireXun: null }
}
function rollCandidates() {
  const x = S.settledXun, pr = S.player.stats.prestige, odds = STAR_ODDS.find(([lim]) => pr < lim)[1]
  S.candidates = S.candidates.filter(c => c.expireXun > x)
  while (S.candidates.length < (lvOf('keshe') >= 5 ? 4 : 3)) { let r = rnd() * 100, star = 1; for (let k = 0; k < 4; k++) { if (r < odds[k]) { star = k + 1; break } r -= odds[k] } const c = genTalent(star); c.expireXun = x + 2; S.candidates.push(c) }
}
function logIt(tag, text) { S.log.unshift({ xun: S.settledXun, tag, text, at: now() }); S.log = S.log.slice(0, 80) }

// ---------- 派生数值（读模型里由后端算好下发） ----------
const hubLevel = () => (S.stronghold.plots.find(p => B[p.key]?.hub) || {}).level || 1
const lvOf = key => Math.max(0, ...S.stronghold.plots.filter(p => p.key === key && p.state !== 'ruin').map(p => p.level))
const countOf = key => S.stronghold.plots.filter(p => p.key === key).length + S.stronghold.fields.filter(f => f.key === key).length
const g = l => 1.2 ** (l - 1)
function caps() {
  const hub = hubLevel(), shelters = countOf('shelter')
  const houseLv = lvOf('house')
  const followers = 500 + hub * 500 + (houseLv ? Math.round(500 * g(houseLv) / 10) * 10 : 0) + shelters * 800
  const granary = lvOf('granary') ? Math.round(4000 * g(lvOf('granary')) / 10) * 10 : 0
  const P = S.player.res
  return { grain: 6000 + granary, followers, soldiers: Math.floor((P.followers + P.soldiers) / 2), roster: 3 + hub + (lvOf('keshe') >= 10 ? 2 : 0), craftsmen: (hub >= 10 ? 3 : hub >= 5 ? 2 : 1) + (lvOf('jianghu') >= 5 ? 1 : 0), troops: 1 + Math.floor(hub / 3), hidden: lvOf('hidepit') ? Math.round(200 * g(lvOf('hidepit'))) : 0, slotCap: 100 + 20 * lvOf('campus'), slots: lvOf('campus') ? 1 + Math.floor((lvOf('campus') - 1) / 3) : 0 }
}
// 起事地点的地理修正（郡图与出身选址.md R-23-50）
function mod(k, d = 1) { const m = START_SITES.find(s => s.key === S.player.site)?.mods || {}; return m[k] ?? d }
function zoneName(z) { const L = LAYOUTS[S.stronghold.layout]; return L?.zoneNames?.[z] || ZONES[z]?.name }
// 城破：郡兵冲进城，烧掉几个里（据点版图设计.md 第三节「城破时一部分里被烧成废墟」）
function burnWards(k) {
  const W = (S.stronghold.wards || []).filter(w => w.state === 'pacified' && w.id !== 'w1')
  const hit = W.sort((a, b) => (a.id > b.id ? 1 : -1)).slice(-k)
  for (const w of hit) { w.state = 'burnt'; w.fireUntil = S.settledXun + 2 }
  const sz = lvOf('shanzhai'), dead = Math.round(150 * (1 - (sz ? (10 + 5 * (sz - 1)) / 100 : 0)))
  if (hit.length) { addRes('followers', -dead * hit.length); logIt('城破', `郡兵冲进城里放火，${hit.map(w => w.name).join('、')}烧成了一片瓦砾，信众死散 ${dead * hit.length} 人${sz ? '（山寨收留了一部分）' : ''}。`) }
}
function curNode() { return nodeOfXun(S.settledXun) }
function fuCap() { const n = curNode(); return n.id === 0 ? 3 : n.fuCap }
function seasonOf() { const n = curNode().id; return n <= 1 ? 'spring' : n <= 3 ? 'summer' : n <= 6 ? 'autumn' : 'winter' }
function farmYield() { return { spring: 60, summer: 120, autumn: 240, winter: 0 }[seasonOf()] }
// 榜单（成品审核：大纲第三节）：郡内六个机器人玩家 + 你；战功按威望，势力按兵力
const BOTS = [['马元', 1.3], ['卜己', 1.1], ['韩忠', .9], ['孙仲', .8], ['赵慈', .7], ['何曼', .6]]
const BOT_TEMPER = ['狠', '稳', '贪', '稳', '狠', '贪']   // 狠：爱劫掠；稳：守着经营；贪：见利就结盟，也见利就翻脸
function bots() { return S.bots ||= BOTS.map(([name, k], i) => ({ name, k, temper: BOT_TEMPER[i], followers: 300 + i * 41, power: 400 + i * 13, rel: 0, alive: true, allied: false, prestige: i * 37 % 23 })) }
const liveBots = () => bots().filter(b => b.alive)
function ranks() { const P = S.player, x = S.settledXun, me = { name: P.name + '（你）', me: true }
  const gong = [...bots().map(b => ({ name: b.name + (b.alive ? (b.allied ? '（盟）' : '') : '（已灭）'), v: Math.round(b.prestige) })), { ...me, v: Math.round(P.stats.prestige) }].sort((a, b) => b.v - a.v)
  const pw = [...liveBots().map(b => ({ name: b.name + (b.allied ? '（盟）' : ''), v: Math.round(b.power) })), { ...me, v: troopPower(S.army.troops[0]).power }, ...Object.values(S.powers?.actors || {}).filter(a => a.power && a.kind !== 'inner' && a.kind !== 'refugee').map(a => ({ name: a.name, v: a.power * 600, npc: true }))].sort((a, b) => b.v - a.v)
  return { 战功: gong, 势力: pw } }
const QUOTA = [['大方', 7000, 1], ['小方', 3000, 2], ['渠帅', 1000, 3]]   // 郡里每级的名额（待完善清单 #15）：信众够了还得排得进名额
const botFollowers = () => liveBots().map(b => ({ name: b.name, f: Math.round(b.followers) }))
function rankInfo() { const f = S.player.res.followers, all = [...botFollowers(), { name: S.player.name, f, me: true }].sort((a, b) => b.f - a.f), taken = new Set(), out = []
  // 位阶本幕只升不降（全链路试玩：信众一掉就从渠帅掉回乡帅，很挫败）：坐过的位子先给你留着
  const keep = QUOTA.find(q => q[0] === S.player.rankMax)?.[1] ?? -1
  for (const [t, need, n] of QUOTA) { const pool = all.filter(x => !taken.has(x.name) && (x.f >= need || (x.me && need <= keep))).sort((p, q) => (q.me && need <= keep) - (p.me && need <= keep)); const got = pool.slice(0, n); got.forEach(x => taken.add(x.name)); out.push({ title: t, need, quota: n, holders: got.map(x => x.name + (x.me ? '（你）' : '')) }) }
  const mine = out.find(r => r.holders.some(h => h.endsWith('（你）')))
  if (mine && QUOTA.findIndex(q => q[0] === mine.title) < (QUOTA.findIndex(q => q[0] === S.player.rankMax) + 1 || 99)) S.player.rankMax = mine.title
  return { tiers: out, mine: mine?.title || '乡帅', blocked: !mine && f >= 1000 } }
function rank() { return rankInfo().mine }
function troopPower(tr) {
  // 三营（R-23-85）：只有分进营里的兵上阵；兵力 × 兵种 × 操练 × 适性，再乘老练度、军纪、阵型
  const L = S.talents.find(t => t.id === tr.leadId), C2 = campsOf(tr)
  let base = 0, men = 0, tierSum = 0
  for (const c of C2.camps) { if (!c.men) continue; base += c.men / 100 * UB(c.unit) * drillMul(c.unit) * c.aptK; men += c.men; tierSum += c.men * (U[c.unit]?.tier || 1) }
  const power = Math.round(2.2 * base * [1, 1.15, 1.3][Math.min(2, tr.veteran || 0)] * (.7 + tr.morale / 200) * (L ? 1 : .85))
  const avgTier = men ? tierSum / men : 1, all = Object.values(tr.units).reduce((s2, v) => s2 + (v || 0), 0)
  return { power, men, reserve: all - men, scale: SCALE.find(([lim]) => power < lim)[1], quality: QUALITY.find(([lim]) => avgTier < lim)[1], grain: Math.round(Object.entries(tr.units).reduce((s2, [k, n]) => s2 + n / 100 * (U[k]?.ration || 40), 0)), cap: C2.camps.reduce((s2, c) => s2 + campCap(c.gen && S.talents.find(t => t.id === c.gen)), 0) }
}
function cityDefense() { const gate = lvOf('gate') ? Math.round(300 * g(lvOf('gate')) / 10) * 10 : 0, tower = lvOf('tower') ? Math.round(150 * g(lvOf('tower')) / 10) * 10 : 0; return { defense: gate + tower, terrain: mod('defense') * (1 + .5 * (gate + tower) / (gate + tower + 1000)), towerBonus: lvOf('tower') ? .1 + .02 * (lvOf('tower') - 1) : 0 } }

// ---------- 入账（R-22-04 上限夹取 / R-22-07 超容量离去） ----------
function addRes(k, v, why) {
  const P = S.player, c = caps()
  if (RES.includes(k)) {
    let nv = P.res[k] + v
    if (v > 0 && k === 'grain' && nv > c.grain) { P.waste.push(`粮草超出上限，浪费 ${Math.floor(nv - c.grain)}`); nv = c.grain }
    if (v > 0 && k === 'followers' && nv > c.followers) { const out = Math.floor(nv - Math.max(c.followers, P.res.followers)); if (out > 0) P.waste.push(`无处安置，离去 ${out} 人`); nv = Math.max(c.followers, P.res.followers) }
    P.res[k] = Math.max(0, Math.floor(nv))
  } else if (k === 'soldiersPct') { P.res.soldiers = Math.floor(P.res.soldiers * (1 + v / 100)) }
  else if (k === 'morale') { for (const t of S.army.troops) t.morale = clamp(t.morale + v, 0, 100) }
  else if (k in P.stats) P.stats[k] = k === 'prestige' ? Math.max(0, P.stats[k] + v) : r1(clamp(P.stats[k] + v, 0, k === 'policy' ? 12 : 100))
}
function payOk(cost) { const P = S.player.res; for (const [k, v] of Object.entries(cost)) if (k !== 'min' && (P[k] ?? 0) < v) return false; return true }
function pay(cost) { for (const [k, v] of Object.entries(cost)) if (k !== 'min' && v) S.player.res[k] -= v }
function need(cmdType) { const n = POINTS[cmdType] || 0; return n }
const R = (code, text) => ({ code, text })

// ---------- 报价（只读） ----------
function buildQuote({ plotId, key }) {
  const P = S.player, p = findPlot(plotId)
  if (!p) return { can: false, reason: R('NO_PLOT', '地块不存在') }
  const wardOf = id => (S.stronghold.wards || []).find(w => w.id === id)
  if (p.state === 'ruin' && p.ward && wardOf(p.ward)?.state !== 'pacified') return { kind: 'demolish', can: false, reason: R('WARD', `${wardOf(p.ward)?.name || '这个里'}还没归附，先去安抚`) }
  if (p.state === 'ruin') { const locked = p.locked && curNode().id < p.locked; return { kind: 'demolish', cost: { min: 5 }, points: 1, gain: { wood: 150 }, can: !locked && P.stats.policy >= 1, reason: locked ? R('LOCKED', `旧屋区 ${'①②③'[p.locked - 1]} 起才能拆`) : P.stats.policy < 1 ? R('POLICY', '政令点不够') : null } }
  const isNew = p.state === 'empty'
  if (p.locked && curNode().id < p.locked) return { can: false, reason: R('LOCKED', `${zoneName(p.zone) || '这块地'} ${'①②③④⑤⑥⑦'[p.locked - 1]} 起开放`) }
  const k = isNew ? key : p.key, b = B[k]
  if (!b) return { can: false, reason: R('NO_KEY', '没有这种建筑') }
  if (isNew && p.zone && ZONES[p.zone] && !ZONES[p.zone].allow.includes(k) && !(S.stronghold.kind === 'chapel' && hubLevel() >= 2 && k === 'porridge' && p.zone === 'xiang')) return { can: false, reason: R('ZONE', `${zoneName(p.zone)}不能建${b.name}`) }
  const lv = isNew ? 1 : p.level + 1
  if (lv > b.maxLevel) return { can: false, maxed: true, reason: R('MAX', b.maxLevel === 1 ? '这座建筑不能升级' : '已到第一幕最高等级') }
  const c = b.levels[lv - 1].cost
  const cost = { coin: c.coin, grain: c.grain, wood: c.wood }, min = Math.round(c.min * (1 - (lvOf('jianghu') ? (2 + lvOf('jianghu')) / 100 : 0)))
  const busy = S.stronghold.plots.filter(x => x.dueAt).length + S.stronghold.fields.filter(x => x.dueAt).length
  const node = curNode().id, isHub = b.hub
  let reason = null
  const accum = S.stronghold.kind === 'chapel', wl = accum ? (hubLevel() >= 2 ? [...CHAPEL_WHITELIST, 'porridge'] : CHAPEL_WHITELIST) : COUNTY_WHITELIST   // 积累期后半段：道堂 2 级后能搭粥棚、建第二座民居（全链路试玩：后半段没事做）
  if (P.stats.policy < 1) reason = R('POLICY', '政令点不够（需 1 点）')
  else if (isNew && !wl.includes(k)) reason = R('NOT_HERE', accum ? '起事后才能建' : '积累期专用')
  else if (!accum && b.unlockNode > node) reason = R('NODE', `${'①②③④⑤⑥⑦'[b.unlockNode - 1]} 解锁`)
  else if (isHub && !accum && lv > fuCap()) reason = R('HUB_NODE', `本节点渠帅府最高 ${fuCap()} 级`)
  else if (!isHub && lv > hubLevel()) reason = R('HUB', `不能超过${accum ? '道堂' : '渠帅府'}等级（${hubLevel()} 级）`)
  else if (isNew && b.maxCount && countOf(k) >= b.maxCount) reason = R('COUNT', `最多 ${b.maxCount} 座`)
  else if (isNew && !b.maxCount && countOf(k) >= (accum && k === 'house' && hubLevel() >= 2 ? 2 : 1)) reason = R('COUNT', accum && k === 'house' ? (hubLevel() >= 2 ? '积累期最多 2 座民居' : '道堂 2 级后可建第二座民居') : '每种建筑只能有 1 座')
  const shortWood = Math.max(0, cost.wood - P.res.wood)
  const topUp = shortWood * 2
  if (!reason && (P.res.coin < cost.coin + topUp || P.res.grain < cost.grain)) reason = R('RES', P.res.coin < cost.coin + topUp ? `钱帛差 ${cost.coin + topUp - P.res.coin}` : `粮差 ${cost.grain - P.res.grain}`)
  if (!reason && busy >= caps().craftsmen) reason = R('CRAFT', `工匠队都在忙（共 ${caps().craftsmen} 支）`)
  return { kind: isNew ? 'create' : 'upgrade', key: k, level: lv, cost, min, points: 1, topUp, shortWood, effNow: isNew ? null : b.levels[p.level - 1].effText, effNext: b.levels[lv - 1].effText, milestone: b.levels[lv - 1].milestone, can: !reason, reason }
}
function armyQuote({ troopId, units, leadId, viceId, officers }) {
  const tr = S.army.troops.find(t => t.id === troopId); if (!tr) return { can: false, reason: R('NO', '没有这支部队') }
  const tmp = { ...tr, units: units || tr.units, leadId: leadId ?? tr.leadId, viceId: viceId ?? tr.viceId, officers: officers || tr.officers }
  return { ...troopPower(tmp), can: true }
}
function marchQuote({ troopId, siteId, intent }) {
  const tr = S.army.troops.find(t => t.id === troopId), s = S.world.sites.find(x => x.id === siteId), home = S.world.sites[0]
  if (!tr || !s) return { can: false, reason: R('NO', '目标或部队不存在') }
  const me = troopPower(tr), foe = foePower(s), dist = Math.max(1, Math.round(Math.hypot(s.x - home.x, s.y - home.y) / 25)), xun = dist * .5
  const ratio = me.power / Math.max(1, foe.mid), acc = advisorAcc()
  let reason = null
  if (S.player.stats.policy < 2) reason = R('POLICY', '政令点不够（需 2 点）')
  else if (tr.state !== 'idle') reason = R('BUSY', '这支部队不在城里')
  else if (!me.men) reason = R('EMPTY', '这支部队没有兵')
  return { me: me.power, foe: foe, ratio: r1(ratio), terrain: s.walls ? `坞堡（守方 ×${s.walls}）` : s.terrain ? `山地（守方 ×${s.terrain}）` : '平原', xun, grain: me.grain * Math.ceil(xun),
    advice: ratio > 1.3 ? '我众敌寡，可一战。' : ratio > .9 ? '胜负五五，不如先侦察。' : '敌强我弱，此去凶多吉少。', confidence: Math.round(acc / 10) + ' 成', can: !reason, reason }
}
function refitQuote({ from, to, count }) {
  const u = U[to], n = Math.max(0, Math.floor(count / 10) * 10), c = caps()
  if (to === 'daozhong') return { can: true, cost: {}, back: '装备回收 80%，老练度清零', xun: 0 }
  const cost = Object.fromEntries(Object.entries(u.cost).map(([k, v]) => [k, Math.ceil(v * n / 100)]))
  let reason = null
  if (S.player.stats.policy < 1) reason = R('POLICY', '政令点不够')
  else if (u.campus && lvOf('campus') < u.campus) reason = R('CAMPUS', `校场 ${u.campus} 级才能训练${u.name}`)
  else if (u.tan && lvOf('tan') < u.tan) reason = R('TAN', `太平道坛 ${u.tan} 级才能组建`)
  else if (u.wuku && lvOf('wuku') < u.wuku) reason = R('WUKU', `要先有武库才能训练${u.name}`)
  else if (u.daoXin && S.player.stats.daoXin < u.daoXin) reason = R('DAO', `道心需 ≥ ${u.daoXin}`)
  else if (!u.from.includes(from)) reason = R('FROM', `${u.name}只能由${u.from.map(f => U[f].name).join('、')}换装`)
  else if ((S.army.troops[0].units[from] || 0) < n) reason = R('MEN', `${U[from].name}不够 ${n} 人`)
  else if (!payOk(cost)) reason = R('RES', '装备或钱帛不够')
  else if (S.army.slots.length >= c.slots) reason = R('SLOT', c.slots ? '训练槽都占满了' : '先建校场')
  else if (n > c.slotCap) reason = R('SLOTCAP', `每槽最多 ${c.slotCap} 人`)
  return { cost, xun: u.trainXun, slotCap: c.slotCap, can: !reason && n > 0, reason }
}
function foePower(s) {
  const base = s.kind === 'village' ? s.garrison * .35 : s.kind === 'bandit' ? s.garrison * .45 : s.garrison * .6
  const mul = (s.walls || 1) * (s.terrain || 1), mid = Math.round(base * mul), acc = Math.min(.95, (s.scouted ? .9 : .4) + lvOf('market') * .02), w = Math.round(mid * (1 - acc))
  return { mid, min: mid - w, max: mid + w, accuracy: Math.round(acc * 100) }
}
const advisorAcc = () => { const a = S.talents.find(t => t.post === 'advisor'); const T = a && TALENTS.find(x => x.ref === a.ref); return Math.min(95, (T?.advisorAcc || (a ? clamp(a.stats[2] - 5, 50, 95) : 50)) + lvOf('fengsui')) }
const findPlot = pid => S.stronghold.plots.find(p => p.id === pid) || S.stronghold.fields.find(p => p.id === pid)

// ---------- 局势与多方博弈（策划案补充/局势与多方博弈.md，R-23-60 ～ 63） ----------
const STANCE = r => r <= -60 ? '死敌' : r <= -20 ? '敌视' : r < 20 ? '观望' : r < 60 ? '亲近' : '同盟'
const FOE_TRAIT = { 多疑: '多疑：最信「有人通敌」，反间容易；放假消息诱他，他反而缩回去。', 贪功: '贪功：急着立功，假装空虚就能引他冒进；反间一般。', 持重: '持重：不轻信也不冒进，反间难，诱敌也不上当。' }
function botsTick(x, node, news) {
  const P = S.player, myF = P.res.followers
  for (const b of liveBots()) {
    b.followers += Math.round(b.k * 50 * (node >= 5 ? .5 : 1)); b.power += Math.round(b.k * 30); b.prestige += b.k * 3
    if (myF > b.followers * 1.2) b.rel -= 1; else if (myF < b.followers * .6) b.rel += 1   // 你压过他们，他们眼红；你弱时他们来亲近
    if (b.allied) b.rel = Math.min(100, b.rel + 1)
  }
  if (node < 1) return
  const L = liveBots(), pick = arr => arr[Math.floor(rnd() * arr.length)]
  // 劫掠：狠的人每三旬出去劫一回；跟你不对付的，劫到你头上
  if (x % 3 === 0) { const b = pick(L.filter(q => q.temper === '狠')); if (b) { if (b.rel <= -15 && !b.allied) spawn('botRaid', { name: b.name, bot: b.name, men: Math.round(b.power / 2 / 10) * 10 }); else { b.power += 60; b.prestige += 6; news(`${b.name}劫了邻乡的大户，抢到粮和人，声势更大了。`) } } }
  // 结盟：贪的、跟你还算亲近的，来找你结盟
  if (x % 4 === 2) { const b = pick(L.filter(q => !q.allied && q.rel >= -20 && q.temper !== '狠')); if (b) spawn('botAlly', { name: b.name, bot: b.name }) }
  // 他们彼此也斗
  if (x % 5 === 4 && L.length >= 2) { const [a1, a2] = [pick(L), pick(L)]; if (a1 !== a2) { const w = a1.power >= a2.power ? a1 : a2, l = w === a1 ? a2 : a1; l.power = Math.round(l.power * .8); w.prestige += 5; news(`${w.name}和${l.name}为争粮道打了一仗，${l.name}吃了亏。`) } }
  // 盟友背盟：贪的盟友在你兵弱时翻脸
  for (const b of L) if (b.allied && b.temper === '贪' && troopPower(S.army.troops[0]).power < b.power * .6 && rnd() < .2) { b.allied = false; b.rel = -30; news(`${b.name}看你兵弱，撕了盟约。`); notice('consequence', `${b.name}背盟`, `${b.name}看你兵弱，撕了盟约，还放话要来抢你的粮。`) }
}
// 官军清剿：⑤、⑦ 各灭一个最弱的（史书上各地渠帅陆续被剿）
function botsPurge(nodeId) {
  if (![5, 7].includes(nodeId)) return
  const L = liveBots().sort((a, b) => a.power - b.power); const b = L[0]; if (!b) return
  b.alive = false; logIt('各方', `官军剿灭了${b.name}的部众。${b.allied ? '你少了一个盟友。' : ''}`); notice('consequence', `${b.name}被官军剿灭`, `${b.name}的寨子被官军攻破，部众散了。${b.allied ? '他是你的盟友。' : '郡里的位阶名额空出一个。'}`)
}
function makeFoeAdv() { const ks = Object.keys(FOE_TRAIT); return { name: '郡府主簿杜衡', trait: ks[Math.floor(rnd() * 3)], iq: 55 + Math.floor(rnd() * 20), known: false, fooled: 0, alert: 0 } }
const myAdvIq = () => { const a = S.talents.find(t => t.post === 'advisor'); return a ? a.stats[2] : 40 }
function sowChance() { const F = S.foeAdv; return Math.max(15, Math.min(85, Math.round(50 + (myAdvIq() - F.iq) / 2 + (F.trait === '多疑' ? 20 : F.trait === '持重' ? -15 : 0) + (F.known ? 10 : 0) - F.alert * 5))) }
// ---------- 积累期 · 告密的弟子（军师对抗与告密 第一节） ----------
const MOLE_CLUES = ['有个弟子半夜出了乡，往县城那条路去了。', '亭长最近在打听道堂里有多少人、几时聚。', '县里有人拿着一张名单，上面有几个弟子的名字。', '有弟子袖里多了一串新钱，问他从哪来，他说是卖了柴。']
function moleTick() {
  const P = S.player, x = S.settledXun, M = S.mole ||= {}
  if (P.phase !== 'accum' || P.flags.confessed) return
  if (!M.set && x >= 3) { M.set = true; M.exists = rnd() < .6; M.suspectIsMole = M.exists && rnd() < .5; M.due = x + 5; const c = (EVENTS || []).find(e => e.id === '积5'); if (c && !S.firedCards.includes('积5')) pushEvent(c) }
  if (!M.set || !M.exists || M.caught) return
  if (M.watch && M.watch <= x) { M.watch = 0; if (M.suspectIsMole) { M.caught = true; notice('consequence', '盯梢的人回报', '他真是去县廷告密的，人已经拿下，名单也截了。') } else notice('consequence', '盯梢的人回报', '他只是去给娘抓药。可县里还是有人知道道堂的事——内奸另有其人。') }
  if (M.caught) return
  ;(S.evidence ||= []).push({ id: `ev${x}_mole`, ref: 'mole', xun: x, kind: 'mole', reliable: .9, title: '风声', text: MOLE_CLUES[x % MOLE_CLUES.length] })
  if (x >= M.due) { M.caught = true; M.reported = true; P.stats.pressure = Math.min(100, P.stats.pressure + 30); const lost = Math.round(P.hidden * .3); P.hidden -= lost
    logIt('告密', `弟子向县廷告发了你，风声 +30，编伍的人被抓走 ${lost}。`); notice('consequence', '弟子告密', `你的一个弟子把道堂的名单交给了县廷。风声 +30，编伍的人被抓走 ${lost}。史书上，唐周也是这样告发了张角。`)
    ;(P.chronicle ||= []).push({ node: 0, title: '弟子告密', hist: '唐周上书告密，马元义被车裂', mine: '没能拦住告密的弟子', branch: false, note: '《后汉书·皇甫嵩传》', xun: x, fruit: [`风声 +30，编伍折损 ${lost}。`] }) }
}
// 积 5 场面的处置落到告密线上
function moleDecide(ev, opt, nOpt) {
  const M = S.mole; if (!M?.exists || M.caught) return
  if (opt === 0) { if (M.suspectIsMole) M.caught = true }
  else if (opt === 1) M.watch = S.settledXun + 1
  else if (opt >= nOpt) M.caught = true
}
function initPowers() {
  const sites = S.world.sites, home = sites[0], near = k => sites.filter(s => s.kind === k).sort((a, b) => Math.hypot(a.x - home.x, a.y - home.y) - Math.hypot(b.x - home.x, b.y - home.y))[0]
  const bandit = near('bandit'), wubao = near('wubao'), county = sites.find(s => s.kind === 'player' && !s.friendly)
  S.powers = { seq: 0, intents: [], last: {}, actors: {
    gov: { name: '南阳郡府', kind: 'gov', rel: -10, power: 2 },
    zhang: { name: '神上使张曼成', kind: 'yellow', rel: 30, power: 3, site: 'wan' },
    gentry: { name: wubao?.name || '豪强', kind: 'gentry', rel: 0, power: 2, site: wubao?.id },
    bandit: { name: bandit?.name || '草寇', kind: 'bandit', rel: -10, power: Math.max(1, Math.round((bandit?.garrison || 400) / 300)), site: bandit?.id },
    county: { name: county?.name || '邻县', kind: 'county', rel: -20, power: 2, site: county?.id },
    refugee: { name: '流民', kind: 'refugee', rel: 0, power: 1 },
    inner: { name: '内部', kind: 'inner', rel: 40, power: 0 },
  } }
}
const relAdd = (k, v) => { const a = S.powers.actors[k]; if (a) a.rel = Math.max(-100, Math.min(100, a.rel + v)) }
const intelLevel = () => { const f = lvOf('fengsui'), adv = S.talents.some(t => t.post === 'advisor'); return f >= 5 || (f >= 1 && adv) ? 'detail' : f >= 1 || adv ? 'known' : 'rumor' }
const awayTroop = () => S.army.troops.some(t => t.state === 'away')
// 动向表：kind → 文案、到达、应对
const INTENT = {
  siege: { actor: 'gov', title: '郡兵讨伐', eta: 2, text: a => `郡兵约 ${a.men} 人，两旬内要来打城。`, rumor: '北边像是有兵马在调动。',
    resp: [['wall', '坚壁清野', { policy: 1 }, '守城地利 ×1.15；城外田这一旬不产'], ['help', '求援张曼成', { policy: 1 }, '援兵让郡兵战力 −25%；事后他来要粮', () => S.player.flags.noHelpFromZhang ? '你当初不交粮，张曼成不会救你' : S.powers.actors.zhang.rel >= 20 || '张曼成跟你关系不够（需亲近以上）'],
      ['bribe', '贿赂郡吏', { policy: 1, coin: 600 }, '推迟 2 旬，追剿 +5'], ['raid', '夜袭粮队', { policy: 2 }, '派本部夜袭：赢了取消这次讨伐，输了折兵', () => S.army.troops[0].state !== 'away' || '本部出征在外']] },
  bounty: { actor: 'gov', title: '官府悬赏', eta: 1, text: a => `郡府悬赏捉拿你的${a.tname}，他最近心思活络（忠 ${a.loyal}）。`, rumor: '城里有人私下传看一张告示。',
    resp: [['reward', '厚赏', { policy: 1, coin: 200 }, '忠诚 +15'], ['away', '外派避风头', { policy: 1 }, '离岗 2 旬'], ['jail', '先收押', { policy: 1 }, '忠诚清零，道心 −3']] },
  levy: { actor: 'zhang', title: '张曼成征调兵粮', eta: 1, text: a => `宛城来人：要粮 ${a.grain}、兵 ${a.men}。`, rumor: '宛城来了信使。',
    resp: [['full', '照数给', { grain: 'g', soldiers: 'm' }, '关系 +15，威望 +10'], ['half', '给一半', { grain: 'g2', soldiers: 'm2' }, '关系 −5'], ['refuse', '推托', { policy: 1 }, '关系 −20']] },
  botRaid: { actor: 'county', title: '渠帅来抢粮', eta: 1, text: a => `${a.name}带着约 ${a.men} 人要来劫你城外的田和粮。`, rumor: '城外有一队头裹黄巾的人在打转。',
    resp: [['pay', '送粮了事', { policy: 1, grain: 300 }, '他拿了粮就走，关系 +10'], ['wall', '收拢城外', { policy: 1 }, '城外田这一旬不产，人和粮保住'], ['counter', '出城反打', { policy: 2 }, '打赢夺他的粮、他元气大伤；打输折兵', () => S.army.troops[0].state !== 'away' || '本部出征在外']] },
  botAlly: { actor: 'county', title: '渠帅来结盟', eta: 2, text: a => `${a.name}派人来，想和你歃血为盟：你被讨伐时他出兵牵制，他被劫时你也得帮。`, rumor: '有别的渠帅的人来城里打听你。',
    resp: [['accept', '结盟', { policy: 1, grain: 200 }, '郡兵来攻时盟友牵制（每路战力 −8%）；贪的人可能背盟'], ['decline', '婉拒', {}, '关系 −10']] },
  offer: { actor: 'gentry', title: '豪强献粮求保', eta: 2, text: a => `${a.name}看你势大，愿献粮 600 求你别动他的田。`, rumor: '坞堡那边有人来探口风。',
    resp: [['accept', '收下', {}, '粮 +600，关系 +20，追剿 +5'], ['decline', '婉拒', {}, '关系 −5']] },
  report: { actor: 'gentry', title: '豪强筑坞告官', eta: 2, text: a => `${a.name}在募乡勇、修坞墙，打算向郡府告发你。`, rumor: '坞堡在连夜加高墙头。',
    resp: [['gift', '送礼', { policy: 1, coin: 400 }, '关系 +15，不告'], ['force', '出兵压服', { policy: 2 }, '打赢得粮、他恨你；打输折兵', () => S.army.troops[0].state !== 'away' || '本部出征在外']] },
  raid: { actor: 'bandit', title: '草寇要来劫掠', eta: 1, text: a => `${a.name}看你${awayTroop() ? '兵马出征、家里空了' : '城外的田熟了'}，要来抢。`, rumor: '山里的人最近常下来转悠。',
    resp: [['pay', '送山钱', { policy: 1, coin: 300 }, '关系 +10'], ['patrol', '派兵巡田', { policy: 1, soldiers: 150 }, '150 人守田一旬（不折损）'], ['attack', '出兵剿', { policy: 2 }, '打山寨（山地守方 ×1.3）', () => S.army.troops[0].state !== 'away' || '本部出征在外']] },
  flood: { actor: 'refugee', title: '流民潮', eta: 1, text: () => '约两千流民聚在城门外，求一口吃的。', rumor: '城门外的人越聚越多。',
    resp: [['all', '全收', { grain: 600 }, '信众 +1,000；三成概率起疫病'], ['young', '只收青壮', { policy: 1 }, '兵员 +300，道心 −3'], ['refuse', '拒之门外', {}, '道心 −5，山寨势头 +1']] },
  feud: { actor: 'inner', title: '小帅争权', eta: 1, text: a => `${a.tname}嫌位子低，私下拉拢部众（忠 ${a.loyal}）。`, rumor: '营里有人在背后议论。',
    resp: [['feast', '宴请', { policy: 1, wine: 20 }, '忠诚 +12'], ['troops', '分兵给他', { policy: 1 }, '忠诚 +20，本部军纪 −10'], ['dismiss', '罢免', { policy: 1 }, '他离开，道心 −2']] },
  purge: { actor: 'gov', title: '郡府要剿你', eta: 1, text: a => `追剿已到 ${a.p}。郡府下了决心，要调大军来剿你。`, rumor: '郡城里在大张旗鼓地点兵。',
    resp: [['tribute', '纳贡求缓', { policy: 1, coin: 400, grain: 600 }, '追剿 −25，郡府缓下来'], ['move', '迁营入山', { policy: 2 }, '追剿 −35；道心 −8，信众散一成'], ['hold', '死守', { policy: 1 }, '下旬郡兵来攻；全城死守，守城地利 ×1.2，道心 +5']] },
  unrest: { actor: 'inner', title: '信众骚乱', eta: 1, text: () => '口粮紧、人心散，里坊里聚起闹事的人。', rumor: '里坊里有人聚着说话。',
    resp: [['open', '开仓', { grain: 500 }, '道心 +8'], ['fushui', '施符水', { policy: 1, grain: 200 }, '道心 +5，信众 +100'], ['suppress', '弹压', { policy: 1 }, '道心 −5，追剿 −5，威望 −5']] },
}
function spawn(kind, args, eta) {
  const I = INTENT[kind], lvl = intelLevel()
  if (S.powers.intents.some(x => x.kind === kind && !x.done)) return
  if (S.powers.intents.filter(x => !x.done).length >= 4) return
  const fake = lvl === 'rumor' && kind !== 'levy' && rnd() < .3
  S.powers.intents.push({ id: 'i' + (++S.powers.seq), kind, actor: I.actor, args, dueXun: S.settledXun + (eta ?? I.eta), intel: lvl, fake, chosen: null })
}
function powersTick() {
  if (!S.powers) initPowers()
  const P = S.player, x = S.settledXun, node = curNode().id, A = S.powers.actors
  S.powers.last = Object.fromEntries(Object.entries(A).map(([k, a]) => [k, a.rel]))
  // ① 到期的动向落地
  for (const it of S.powers.intents.filter(i => !i.done && i.dueXun <= x)) resolveIntent(it)
  S.powers.intents = S.powers.intents.filter(i => !i.done || i.doneXun >= x - 1)
  if (node === 0) return
  // ② 各方出新动向
  const cool = node >= 3 ? 2 : 3
  if (P.stats.pressure >= 60 && x - P.lastCampaignXun > cool && !S.battle) { const F = S.foeAdv, fool = F?.fooled > 0 ? (F.fooled--, .75) : 1, power = Math.round(CONST.campaignPower[node] * (.85 + rnd() * .3) * (P.flags.siegeBoost || 1) * fool); P.lastCampaignXun = x; if (fool < 1) logIt('反间', '郡府主簿信了你放的风，这次讨伐派的兵少了。'); spawn('siege', { power, men: Math.round(power * 1.2) }); const it2 = S.powers.intents.find(i => i.kind === 'siege' && !i.done); if (it2 && !(S.world.foes || []).some(f => f.intentId === it2.id)) spawnFoeArmy(it2) }
  if (node >= 2 && rnd() < .2) { const t = S.talents.find(t => t.star >= 3 && t.loyalty < 60 && t.post !== 'away'); if (t) spawn('bounty', { tid: t.id, tname: t.name, loyal: t.loyalty }) }
  if (node <= 5 && x % 4 === 0) { const g = node === 2 || node === 6 ? 1600 : 800; spawn('levy', { grain: g, men: 200 }) }
  if (x % 5 === 2) { const strong = troopPower(S.army.troops[0]).power >= 800 && P.stats.daoXin >= 55 && node < 5; spawn(strong ? 'offer' : 'report', { name: A.gentry.name }) }
  if (awayTroop() || (x % 4 === 1)) spawn('raid', { name: A.bandit.name })
  if ([2, 5, 6].includes(node) && !S.powers.intents.some(i => i.kind === 'flood' && i.node === node)) { spawn('flood', {}); const f = S.powers.intents.find(i => i.kind === 'flood' && !i.node); if (f) f.node = node }
  { const t = S.talents.find(t => t.loyalty < 45 && t.post !== 'away'); if (t && rnd() < .5) spawn('feud', { tid: t.id, tname: t.name, loyal: t.loyalty }) }
  if ((P.stats.daoXin < 40 || P.res.grain <= 0) && rnd() < .6) spawn('unrest', {})
  // 追剿 ≥ 90：郡府要剿你（升帐多一件，纳贡求缓 / 迁营入山 / 死守）
  if (P.stats.pressure >= 90 && x - (P.flags.purgeXun ?? -99) >= 4 && !S.powers.intents.some(i => i.kind === 'purge' && !i.done)) { P.flags.purgeXun = x; S.powers.intents.push({ id: 'i' + (++S.powers.seq), kind: 'purge', actor: 'gov', args: { p: Math.round(P.stats.pressure) }, dueXun: x + 1, intel: 'known', fake: false, chosen: null }) }
  // 各方之间也在动（待完善清单 #16）：系统角色与系统角色的博弈，落到你身上
  const T = (S.powers.ties ||= { 'gov-gentry': 30, 'gentry-bandit': -40, 'zhang-gov': -80, 'county-gentry': 10, 'bandit-county': -30 }), news = t => { (S.powers.news ||= []).unshift({ xun: x, text: t }); S.powers.news = S.powers.news.slice(0, 8); logIt('各方', t) }
  const tie = (k, v) => { T[k] = Math.max(-100, Math.min(100, (T[k] || 0) + v)) }
  if (x % 3 === 0) { tie('gentry-bandit', -10); A.gentry.power = Math.max(1, A.gentry.power - (rnd() < .4 ? 1 : 0)); news(`${A.bandit.name}劫了${A.gentry.name}的庄田。${A.gentry.rel >= 20 ? `${A.gentry.name}派人来问你肯不肯出兵帮剿。` : '樊家吃了亏，正在招人。'}`); if (A.gentry.rel >= 20) relAdd('gentry', 5) }
  if (x % 4 === 1) { tie('gov-gentry', 10); if (P.flags.fanTaken) { P.stats.pressure = Math.min(100, P.stats.pressure + 5); news(`郡府替被你打破的${A.gentry.name}出头：发文追剿，追剿 +5。`) } else { A.gov.power = Math.min(4, A.gov.power + (T['gov-gentry'] >= 60 ? 1 : 0)); news(`${A.gentry.name}送部曲给南阳郡府守城${T['gov-gentry'] >= 60 ? '，郡兵壮大了' : ''}。豪强和官府走得越近，越不会帮你。`); relAdd('gentry', P.flags.campGov ? 3 : -3) } }
  if (x % 5 === 3 && node <= 5) { tie('zhang-gov', -5); news(`张曼成与郡兵在宛城外交手。${A.zhang.rel >= 30 ? '张曼成写信来，要你从背后牵制郡兵。' : '两边都顾不上你，正好经营。'}`) }
  if (node >= 4 && x % 4 === 3) { tie('county-gentry', 10); news(`${A.county.name}向${A.gentry.name}借了部曲守城。`) }
  botsTick(x, node, news)
  // 郡府军师出手（军师对抗与告密 第二节）：每三旬收买你身边的人，让你的军师下一份汇报报错
  const FA = S.foeAdv ||= makeFoeAdv()
  if (node >= 1 && x % 3 === 1 && !FA.fooled && rnd() < .55 + FA.alert * .1 - lvOf('fengsui') * .05) { S.advisor.planted = true; (S.evidence ||= []).push({ id: `ev${x}_plant`, ref: 'plant', xun: x, kind: 'plant', reliable: .9, title: '城中', text: `城门吏说：${FA.name}的家仆前日进过城，和军师的书童说过话。` }) }
  // 机器人玩家告密（待完善清单 #15）：郡里的其他渠帅也盯着位阶名额
  const informers = liveBots().filter(b => !b.allied && b.rel < 20)
  if (!P.flags.campGov && node >= 1 && x % 3 === 2 && informers.length && rnd() < .45) { const bb = informers[Math.floor(rnd() * informers.length)], b = bb.name; bb.rel -= 5; P.stats.pressure = Math.min(100, P.stats.pressure + 6); relAdd('gov', -5); news(`${b}向郡府告了你一状：说你城里藏兵、私造兵器。追剿 +6。他想抢你的位阶名额。`); (S.evidence ||= []).push({ id: `ev${x}_inf${S.evidence.length}`, ref: 'informant', xun: x, kind: 'informant', value: b, reliable: .9, title: '城中', text: `城门吏说：${b}的人前几天进过郡府。` }) }
  // 关系随局势慢慢走
  relAdd('gov', P.stats.pressure > 60 ? -3 : 1)
  relAdd('inner', Math.round((avgLoyal() - 60) / 10))
}
const avgLoyal = () => S.talents.length ? S.talents.reduce((s, t) => s + t.loyalty, 0) / S.talents.length : 60
function costOf(it, key) {
  const r = INTENT[it.kind].resp.find(x => x[0] === key); if (!r) return null
  const c = { ...r[2] }, a = it.args
  if (c.grain === 'g') c.grain = a.grain; if (c.grain === 'g2') c.grain = Math.round(a.grain / 2)
  if (c.soldiers === 'm') c.soldiers = a.men; if (c.soldiers === 'm2') c.soldiers = Math.round(a.men / 2)
  return c
}
function canPay(c) {
  const P = S.player
  if (c.policy && P.stats.policy < c.policy) return `政令点不够（需 ${c.policy}）`
  for (const k of ['coin', 'grain', 'soldiers', 'wine']) if (c[k] && (P.res[k] || 0) < c[k]) return `${{ coin: '钱帛', grain: '粮', soldiers: '兵员', wine: '酒' }[k]}不够 ${c[k]}`
  return null
}
function respond(intentId, key) {
  const it = S.powers?.intents.find(i => i.id === intentId && !i.done); if (!it) return [null, R('GONE', '这件事已经过去了')]
  if (it.chosen && !(it.kind === 'siege' && it.chosen === 'bribe')) return [null, R('DONE', '已经应对过了')]
  const r = INTENT[it.kind].resp.find(x => x[0] === key); if (!r) return [null, R('NO', '没有这种应对')]
  const cond = r[4] ? r[4]() : true; if (cond !== true) return [null, R('COND', cond)]
  const c = costOf(it, key), bad = canPay(c); if (bad) return [null, R('RES', bad)]
  if (c.policy) pt(c.policy); for (const k of ['coin', 'grain', 'soldiers', 'wine']) if (c[k]) S.player.res[k] -= c[k]
  it.chosen = key
  if (it.kind === 'siege' && key === 'bribe') { it.dueXun += 2; const f2 = (S.world.foes || []).find(f => f.intentId === it.id); if (f2) f2.arriveAt += 2 * XUN; addRes('pressure', 5); logIt('应对', '贿赂郡吏，讨伐推迟两旬。') }
  else logIt('应对', `${INTENT[it.kind].title}：${r[1]}`)
  return [{ intentId, key }]
}
function resolveIntent(it) {
  const P = S.player, A = S.powers.actors, a = it.args, k = it.chosen, T = INTENT[it.kind]
  it.done = true; it.doneXun = S.settledXun
  if (it.fake) { logIt('局势', `${T.rumor}——到头来是虚惊一场。`); return }
  const tl = a.tid ? S.talents.find(t => t.id === a.tid) : null, me = troopPower(S.army.troops[0]).power
  const say = (t) => { logIt('局势', t); notice('delayed', T.title, t) }
  switch (it.kind) {
    case 'siege':
      if (k === 'raid') { if (me > a.power * (.7 + rnd() * .6)) { addRes('prestige', 10); relAdd('gov', -10); return say('夜袭得手，烧了郡兵的粮车，这次讨伐散了。') } addRes('soldiers', -Math.round(P.res.soldiers * .1)); say('夜袭不成，折了一成兵。郡兵照旧杀来。') }
      P.flags.siegeTerrain = (k === 'wall' ? 1.15 : 1) * (P.flags.siegeTerrainNext || 1); P.flags.siegeTerrainNext = 1; P.flags.siegeHelp = k === 'help' ? .75 : 1
      if (k === 'wall') P.flags.fieldsRaidedXun = S.settledXun + 1
      if (k === 'help') { relAdd('zhang', -5); spawn('levy', { grain: 1200, men: 0 }, 2) }
      P.flags.siegeIntent = it.id; startSiege(); P.flags.siegeIntent = null; P.flags.siegeTerrain = 1; P.flags.siegeHelp = 1; P.flags.siegeBoost = 1
      return
    case 'bounty':
      if (!tl) return
      if (k === 'reward') { tl.loyalty = Math.min(100, tl.loyalty + 15); return say(`${tl.name}领了赏，安下心来。`) }
      if (k === 'away') { tl.post = 'away'; tl.awayUntil = now() + 2 * XUN; tl.awayJob = null; return say(`${tl.name}出去躲了两旬。`) }
      if (k === 'jail') { tl.loyalty = 0; addRes('daoXin', -3); return say(`${tl.name}被收押，众人噤声。`) }
      if (rnd() < .5) { S.talents = S.talents.filter(t => t !== tl); addRes('soldiers', -100); relAdd('inner', -10); return say(`${tl.name}拿了官府的赏，带着百来人投了郡府。`) }
      return say(`${tl.name}犹豫再三，没有走。`)
    case 'levy':
      if (k === 'full') { relAdd('zhang', 15); addRes('prestige', 10); return say('粮兵送到宛城，张曼成很满意。') }
      if (k === 'half') { relAdd('zhang', -5); return say('只送了一半，宛城来人脸色不好看。') }
      relAdd('zhang', k === 'refuse' ? -20 : -25)
      if (A.zhang.rel < -30) { addRes('prestige', -15); addRes('daoXin', -5); return say('张曼成派人来问罪：说你拥兵自重。道心 −5，威望 −15。') }
      return say(k ? '你推托了宛城的征调。' : '你没回应宛城的征调，张曼成记下了。')
    case 'botRaid': { const b = bots().find(q => q.name === a.bot); if (!b || !b.alive) return say(`${a.name}没来。`)
      if (k === 'pay') { b.rel += 10; return say(`${a.name}拿了粮走了。`) }
      if (k === 'wall') { P.flags.fieldsRaidedXun = S.settledXun + 1; b.rel -= 5; return say(`你把人和粮收进城，${a.name}在城外空转了一圈，只踩了田。`) }
      if (k === 'counter') { if (me > b.power * .5 * (.8 + rnd() * .4)) { addRes('grain', 400); b.power = Math.round(b.power * .6); b.rel -= 20; addRes('prestige', 8); return say(`你出城反打，${a.name}大败而走，夺粮 400。`) } addRes('soldiers', -Math.round(P.res.soldiers * .06)); b.rel -= 10; return say(`出城反打没讨到好，折了些兵。`) }
      addRes('grain', -500); addRes('followers', -150); b.rel -= 5; b.power += 80; return say(`${a.name}抢走粮 500，掳走百十口人。`) }
    case 'botAlly': { const b = bots().find(q => q.name === a.bot); if (!b || !b.alive) return say(`${a.name}没来。`)
      if (k === 'accept') { b.allied = true; b.rel += 25; return say(`你和${a.name}歃血为盟。`) }
      b.rel -= 10; return say(k ? `你婉拒了${a.name}。` : `你没回应，${a.name}的人等不到回话，走了。`) }
    case 'offer':
      if (k === 'accept') { addRes('grain', 600); relAdd('gentry', 20); addRes('pressure', 5); return say(`${A.gentry.name}送来粮 600。`) }
      relAdd('gentry', -5); return say(k ? `你没收${A.gentry.name}的粮。` : `你没回应，${A.gentry.name}等不到回话，粮没送来。`)
    case 'report':
      if (k === 'gift') { relAdd('gentry', 15); return say(`${A.gentry.name}收了礼，没去告官。`) }
      if (k === 'force' && it.sieged) return say(`你已经亲自带兵攻过${A.gentry.name}了。`)
      if (k === 'force') { const wb = S.world.sites.find(s => s.id === A.gentry.site); if (me > (wb?.garrison || 800) * .6 * (wb?.walls || 1.5) * (.8 + rnd() * .4)) { addRes('grain', 800); relAdd('gentry', -40); addRes('pressure', 5); return say(`压服了${A.gentry.name}，得粮 800；他记下了这笔仇。`) } addRes('soldiers', -Math.round(P.res.soldiers * .15)); relAdd('gentry', -20) }
      addRes('pressure', 12); P.flags.siegeBoost = 1.2; relAdd('gentry', -10); return say(`${A.gentry.name}向郡府告发了你：追剿 +12，下一次讨伐更凶。`)
    case 'raid':
      if (k === 'pay') { relAdd('bandit', 10); return say(`${A.bandit.name}收了山钱，没下山。`) }
      if (k === 'patrol') { addRes('soldiers', 150); return say('巡田的兵在田头守了一旬，草寇没敢来。') }
      if (k === 'attack') { const bs = S.world.sites.find(s => s.id === A.bandit.site); if (me > (bs?.garrison || 400) * .45 * (bs?.terrain || 1.3) * (.8 + rnd() * .4)) { addRes('grain', 400); A.bandit.power = Math.max(1, A.bandit.power - 1); relAdd('bandit', -30); return say(`剿了${A.bandit.name}一阵，夺粮 400。`) } addRes('soldiers', -Math.round(P.res.soldiers * .1)); }
      P.flags.fieldsRaidedXun = S.settledXun + 1; addRes('followers', -100); return say(`${A.bandit.name}下山劫了城外的田：这一旬田里没收成，信众 −100。`)
    case 'flood':
      if (k === 'all') { addRes('followers', 1000); if (rnd() < .3) { addRes('daoXin', -5); addRes('followers', -300); return say('收下的流民里起了疫病：信众 −300，道心 −5。') } return say('两千流民进了城，入道的有一千人。') }
      if (k === 'young') { addRes('soldiers', 300); addRes('daoXin', -3); return say('挑了三百青壮编进队伍，其余的赶走了。') }
      addRes('daoXin', -5); A.bandit.power += 1; return say(k ? '流民被挡在门外，一部分投了山里的草寇。' : '你没回应，流民在城门外等了几天，一部分投了山里的草寇。')
    case 'feud':
      if (!tl) return
      if (k === 'feast') { tl.loyalty = Math.min(100, tl.loyalty + 12); return say(`宴上${tl.name}喝得尽兴，暂且不提了。`) }
      if (k === 'troops') { tl.loyalty = Math.min(100, tl.loyalty + 20); S.army.troops[0].morale = Math.max(0, (S.army.troops[0].morale || 60) - 10); return say(`分了一队兵给${tl.name}，他安分了。`) }
      if (k === 'dismiss') { S.talents = S.talents.filter(t => t !== tl); addRes('daoXin', -2); return say(`${tl.name}被罢免，离开了。`) }
      if (rnd() < .3) { S.talents = S.talents.filter(t => t !== tl); addRes('soldiers', -150); A.bandit.power += 1; return say(`${tl.name}拉走一百五十人投了草寇。`) }
      return say(`${tl.name}发了几句牢骚，没闹起来。`)
    case 'purge':
      P.flags.purgeXun = S.settledXun
      if (k === 'tribute') { addRes('pressure', -25); relAdd('gov', 5); return say('钱粮送进郡府，太守收了，剿你的事缓下来了（追剿 −25）。') }
      if (k === 'move') { addRes('pressure', -35); addRes('daoXin', -8); addRes('followers', -Math.round(P.res.followers * .1)); return say('你带着人连夜迁营入山，郡兵扑了个空（追剿 −35）；信众散了一成，道心 −8。') }
      if (k === 'hold') { addRes('daoXin', 5); P.flags.siegeTerrainNext = 1.2; say('全城上下誓死守城，道心 +5。郡兵下旬就到。') }
      else { P.flags.siegeBoost = 1.2; say('你没回应，郡府调来的大军比原先更多。') }
      if (!S.powers.intents.some(i => i.kind === 'siege' && !i.done) && !S.battle) { const power = Math.round(CONST.campaignPower[curNode().id] * (P.flags.siegeBoost || 1)); P.lastCampaignXun = S.settledXun; S.powers.intents.push({ id: 'i' + (++S.powers.seq), kind: 'siege', actor: 'gov', args: { power, men: Math.round(power * 1.2) }, dueXun: S.settledXun + 1, intel: 'known', fake: false, chosen: null }) }
      return
    case 'unrest':
      if (k === 'open') { addRes('daoXin', 8); return say('开仓放粮，人心稍定。') }
      if (k === 'fushui') { addRes('daoXin', 5); addRes('followers', 100); return say('施符水，病的人好了些，道心回升。') }
      if (k === 'suppress') { addRes('daoXin', -5); addRes('pressure', -5); addRes('prestige', -5); return say('弹压下去了，人心更冷。') }
      addRes('followers', -Math.round(P.res.followers * .08)); burnWards(1); return say('骚乱烧了一个里，信众散了 8%。')
  }
}
function powersNode(n) {
  if (!S.powers) initPowers()
  const A = S.powers.actors
  if (n === 1) relAdd('gov', -30)
  if (n === 3) { A.gov.power += 1; relAdd('county', -10) }
  if (n === 5) { A.bandit.power += 1; relAdd('gentry', -20); relAdd('gov', -5) }
}
function powersView() {
  if (!S.powers) return null
  const A = S.powers.actors, last = S.powers.last || {}
  return {
    foeAdv: (F => F && { name: F.name, known: F.known, trait: F.known ? F.trait : null, traitText: F.known ? FOE_TRAIT[F.trait] : null, fooled: F.fooled, sowChance: F.known ? sowChance() : null, canLure: S.powers.intents.some(i => i.kind === 'siege' && !i.done) })(S.foeAdv ||= makeFoeAdv()),
    news: S.powers.news || [], bots: bots().map(b => ({ name: b.name, alive: b.alive, allied: b.allied, power: Math.round(b.power), temper: b.temper, stance: STANCE(b.rel) })), ties: Object.entries(S.powers.ties || {}).map(([k, v]) => { const [a, b] = k.split('-'); return { a: A[a]?.name, b: A[b]?.name, rel: v, stance: STANCE(v) } }),
    actors: Object.entries(A).map(([id, a]) => ({ id, name: a.name, kind: a.kind, rel: a.rel, stance: STANCE(a.rel), trend: Math.sign(a.rel - (last[id] ?? a.rel)), power: a.power })),
    intents: S.powers.intents.filter(i => !i.done).map(it => { const I = INTENT[it.kind], rumor = it.intel === 'rumor'
      return { id: it.id, kind: it.kind, actor: rumor ? null : (it.args.bot || A[I.actor].name), title: rumor ? '传闻' : I.title, text: rumor ? I.rumor : I.text({ ...it.args, name: it.args.name || A[I.actor].name }), dueXun: it.dueXun, inXun: it.dueXun - S.settledXun, intel: it.intel, scale: it.intel === 'detail' && it.args.men ? it.args.men : null, chosen: it.chosen,
        responses: rumor ? [] : I.resp.map(r => { const c = costOf(it, r[0]), cond = r[4] ? r[4]() : true; return { key: r[0], label: r[1], cost: c, effect: r[3], can: cond === true && !canPay(c) && (!it.chosen || (it.kind === 'siege' && it.chosen === 'bribe' && r[0] !== 'bribe')), reason: cond !== true ? cond : canPay(c) } }) } }),
  }
}

// ---------- 阵容与战斗（策划案补充/廷议与战斗_SLG化设计.md，R-23-84～90） ----------
// 一支部队 = 前军、中军、后军三营；每营一将一兵种，从部队的兵种池里分兵。战斗 6 回合，服务端按公式逐回合结算并记战报。
const CAMPS = ['front', 'mid', 'rear'], CAMP_NAME = { front: '前军', mid: '中军', rear: '后军' }
// 敌方专用兵种（骑兵、乡勇、部曲）与我方七种共用一张属性表
const XU = { qi: { name: '骑兵', base: 80 }, xiangyong: { name: '乡勇', base: 28 }, buqu: { name: '部曲', base: 58 }, kou: { name: '山寇', base: 50 } }
const UB = k => U[k]?.base ?? XU[k]?.base ?? 40
const UN = k => U[k]?.name ?? XU[k]?.name ?? k
// 克制环（R-23-86）：刀盾克弓弩，弓弩克矛戟，矛戟克骑兵，骑兵克弓弩与道众；乡勇、山寇、部曲按近似兵种算
const CLS = k => ({ daodun: 'shield', jiashi: 'armor', maoji: 'spear', gong: 'bow', nu: 'bow', qi: 'horse', daozhong: 'mob', xiangyong: 'mob', lishi: 'mob', buqu: 'shield', kou: 'mob' })[k] || 'mob'
const BEATS = { shield: ['bow'], bow: ['spear'], spear: ['horse'], horse: ['bow', 'mob'] }
const counterOf = (a, d) => { const A = CLS(a), D = CLS(d); if (D === 'armor') return BEATS[A]?.length ? .9 : 1; if (BEATS[A]?.includes(D)) return 1.2; if (BEATS[D]?.includes(A)) return .8; return 1 }
// 将领适性（R-23-87）：甲乙丙丁 = 1.2 / 1 / .85 / .7
const APT = [['甲', 1.2], ['乙', 1], ['丙', .85], ['丁', .7]]
const tv = (t, k) => (t.traits.find(x => x.key === k) || {}).now || 0
function aptOf(t, unit) {
  if (!t) return APT[3]
  const c = CLS(unit), [tong, wu, zhi] = t.stats
  const s = c === 'shield' || c === 'armor' ? Math.max(wu, tv(t, '武艺')) : c === 'spear' || c === 'horse' ? Math.max(tong, tv(t, '统兵')) : c === 'bow' ? Math.max(tv(t, '射艺'), (wu + zhi) / 2) : Math.max(tv(t, '布道'), t.faith * .7)
  return s >= 75 ? APT[0] : s >= 55 ? APT[1] : s >= 35 ? APT[2] : APT[3]
}
// 阵型（R-23-90）：按中军主将统兵解锁
const FORMATIONS = [
  { key: 'square', name: '方阵', need: 0, text: '无加成', atk: { front: 1, mid: 1, rear: 1 }, def: { front: 1, mid: 1, rear: 1 } },
  { key: 'arrow', name: '锋矢阵', need: 50, text: '前军攻 +20%，后军防 −10%', atk: { front: 1.2, mid: 1, rear: 1 }, def: { front: 1, mid: 1, rear: .9 } },
  { key: 'goose', name: '雁行阵', need: 55, text: '后军攻 +15%，前军防 −10%', atk: { front: 1, mid: 1, rear: 1.15 }, def: { front: .9, mid: 1, rear: 1 } },
  { key: 'scale', name: '鱼鳞阵', need: 60, text: '前军防 +20%，全军攻 −5%', atk: { front: .95, mid: .95, rear: .95 }, def: { front: 1.2, mid: 1, rear: 1 } },
  { key: 'wheel', name: '车悬阵', need: 70, text: '伤害在三营间平摊，持久战', atk: { front: 1, mid: 1, rear: 1 }, def: { front: 1.1, mid: 1.1, rear: 1.1 }, share: true },
]
const TACTICS = [
  { key: 'assault', name: '正面强攻', text: '全军攻 +10%，防 −5%' },
  { key: 'flank', name: '侧翼包抄', text: '平原、丘陵上前军攻 +20%；山地、关隘没用；前军不足 300 人做不成' },
  { key: 'lure', name: '诱敌深入', text: '敌方有骑兵或敌强我弱时：前两回合敌攻 −20%、我攻 +15%；否则白白退让' },
  { key: 'fire', name: '火攻', text: '丘陵、山地、草地上有风时，第 2 回合敌全军损 15%；风向不对反烧自己 5%' },
  { key: 'hold', name: '坚守待援', text: '全军防 +25%，攻 −15%；守城、守关时更好' },
]
// 战法（R-23-88）：现有技能按名字给效果，没写到的按类型给通用效果
const SKILL_FX = {
  扛刀随主: { kind: '被动', text: '中军伤亡 −30%', def: { mid: 1.3 } },
  熟知山路: { kind: '指挥', text: '山地、丘陵全军攻 +15%', terrain: ['h', 'm', 'g'], atk: 1.15 },
  虔信: { kind: '被动', text: '本营不会因伤亡溃散' , steady: true },
  主坛: { kind: '指挥', text: '道心 ≥ 60 时全军攻 +10%', dao: 60, atk: 1.1 },
  聚众太行: { kind: '指挥', text: '山地作战全军防 +10%', terrain: ['m', 'h'], def: 1.1 },
}
const skillOf = sk => SKILL_FX[sk.name] || ({ 战阵: { kind: '主动', text: '每回合 35% 概率本营攻 +30%', chance: .35, atk: 1.3 }, 谋略: { kind: '指挥', text: '第 1 回合全军攻 +20%', first: 1.2 }, 人心: { kind: '被动', text: '军纪不降', steady: true } })[sk.type] || null
// 缘分（R-23-89）
function bondsOf(gens) {
  const refs = gens.map(t => t?.ref), out = []
  if (refs.includes('zhoucang') && refs.includes('peiyuanshao')) out.push({ name: '山寇旧识', text: '山地、丘陵全军攻 +15%', terrain: ['m', 'h', 'g'], atk: 1.15 })
  if (gens.filter(Boolean).length === 3 && gens.every(t => t.faith >= 80)) out.push({ name: '道门同心', text: '三人皆信仰 80 以上：全军不溃、攻 +8%', atk: 1.08, steady: true })
  return out
}
// 部队阵容：默认把兵分进三营
function lineupOf(tr) {
  if (!tr.lineup) {
    const has = k => (tr.units[k] || 0) > 0
    const pickU = list => list.find(has) || list[list.length - 1]
    tr.lineup = { formation: 'square', front: { gen: tr.viceId || null, unit: pickU(['jiashi', 'daodun', 'maoji', 'lishi', 'daozhong']) }, mid: { gen: tr.leadId || null, unit: pickU(['maoji', 'daodun', 'lishi', 'daozhong']) }, rear: { gen: null, unit: pickU(['nu', 'gong', 'daozhong']) } }
  }
  tr.lineup.mid.gen = tr.leadId || null
  return tr.lineup
}
const campCap = t => t ? 300 + Math.round(t.stats[0] * 8) : 200
function campsOf(tr) {
  const L = lineupOf(tr), pool = { ...tr.units }, out = []
  for (const pos of CAMPS) {
    const c = L[pos], t = c.gen && S.talents.find(x => x.id === c.gen), men = Math.max(0, Math.min(campCap(t), pool[c.unit] || 0))
    pool[c.unit] = (pool[c.unit] || 0) - men
    out.push({ pos, gen: t ? t.id : null, genName: t?.name || null, unit: c.unit, men, apt: aptOf(t, c.unit)[0], aptK: aptOf(t, c.unit)[1], skills: (t?.skills || []).map(sk => ({ name: sk.name, ...skillOf(sk) })).filter(x => x.kind) })
  }
  const reserve = Object.entries(pool).filter(([, v]) => v > 0).reduce((s, [, v]) => s + v, 0)
  return { camps: out, reserve, formation: L.formation, bonds: bondsOf(out.map(c => c.gen && S.talents.find(x => x.id === c.gen))) }
}
const drillMul = k => 1 + .05 * ((S.army.drill[k] || 1) - 1)
// 敌军编成：按据点种类
function foeArmy(kind, name, men, opt = {}) {
  const node = curNode().id
  const comp = kind === 'gov' ? [['qi', .3, node >= 3 ? '秦颉' : '郡都尉'], ['daodun', .4, '郡司马'], ['nu', .3, '弩手队率']]
    : kind === 'village' ? [['xiangyong', .5, '乡啬夫'], ['xiangyong', .3, null], ['gong', .2, null]]
    : kind === 'wubao' ? [['buqu', .4, '部曲督'], ['maoji', .35, opt.owner || '坞主'], ['gong', .25, null]]
    : kind === 'bandit' ? [['kou', .45, '山寇头目'], ['kou', .3, null], ['gong', .25, null]]
    : [['daodun', .4, null], ['maoji', .35, null], ['gong', .25, null]]
  return { name, camps: CAMPS.map((pos, k) => ({ pos, unit: comp[k][0], men: Math.round(men * comp[k][1]), genName: comp[k][2], aptK: comp[k][2] ? 1 : .85, apt: comp[k][2] ? '乙' : '丙', skills: [] })) }
}
// 地形代码：郡图六角格（p 平原 h 丘陵 m 山地 w 河 b 渡口桥 r 道路 g 关隘 s 据点）；守城用 city
const TERRAIN_NAME = { p: '平原', h: '丘陵', m: '山地', w: '河', b: '渡口', r: '大路', g: '关隘', s: '据点', city: '城下' }
function terrainMul(side, unit, ter, ctx) {
  let m = 1
  if (CLS(unit) === 'horse') m *= ter === 'p' || ter === 'r' ? 1.2 : ter === 'm' || ter === 'g' ? .7 : 1
  if (CLS(unit) === 'bow' && (ter === 'h') && side === ctx.highSide) m *= 1.1
  return m
}
// 一场新战斗：先进入「布阵」阶段，等玩家选阵型、战术（离线超过一旬由军师代选）
function newBattle2(kind, foeName, foeMen, opt = {}) {
  const tr = opt.troop || S.army.troops.find(t => t.state === 'idle' || t.state === 'away') || S.army.troops[0], mine = campsOf(tr)
  const foe = foeArmy(opt.foeKind || 'gov', foeName, foeMen, opt)
  const ter = (t0 => t0 === 'w' ? 'p' : t0)(opt.terrain || (kind === 'siege' ? 'city' : 'p'))
  const canFlank = (mine.camps[0]?.men || 0) >= 300
  const wind = rnd() < .5, acc = advisorAcc()
  const truthTac = ter === 'city' || ter === 'g' ? 'hold' : (ter === 'h' || ter === 'm') && wind ? 'fire' : foe.camps.some(c => CLS(c.unit) === 'horse') ? 'lure' : sumMen(mine.camps) > foeMen * 1.2 && canFlank ? 'flank' : 'assault'
  const advTac = rnd() * 100 < acc ? truthTac : pick(TACTICS.map(t => t.key).filter(k => k !== truthTac && (k !== 'flank' || canFlank)))
  return { id: id('b'), kind, v: 2, stage: 'prep', at: now(), foeDef: opt.foeDef || 1, troopId: tr.id, terrain: ter, wind, defense: opt.defense || 1, site: opt.site || null, intent: opt.intent || null, ambush: !!opt.ambush,
    me: { name: tr.name, camps: mine.camps.map(c => ({ ...c, start: c.men })), formation: mine.formation, bonds: mine.bonds }, foe: { ...foe, camps: foe.camps.map(c => ({ ...c, start: c.men })) },
    advice: { tactic: advTac, formation: mine.formation, text: `军师：${TACTICS.find(t => t.key === advTac).name}。${ter === 'city' ? '据城而守，以逸待劳。' : wind ? '今日有风。' : '今日无风。'}` },
    rounds: [], choice: null, result: null, foeIntel: opt.scouted ? 'detail' : 'rough' }
}
const sumMen = camps => camps.reduce((s, c) => s + c.men, 0)
function battleRound(b, r) {
  const ctx = { highSide: b.kind === 'siege' ? 'me' : b.terrain === 'h' ? 'foe' : null }
  const F = FORMATIONS.find(f => f.key === b.me.formation) || FORMATIONS[0], tac = b.tactic, ch = b.choice
  const ev = [], P = S.player
  const alive = side => side.camps.filter(c => c.men > c.start * .25 || c.steady)
  const target = (side) => { const a = alive(side); return a.find(c => c.pos === 'front') || a.find(c => c.pos === 'mid') || a.find(c => c.pos === 'rear') }
  const hit = (who, atkSide, defSide) => {
    for (const c of alive(atkSide)) {
      const d = target(defSide); if (!d) return
      let atk = c.men / 100 * UB(c.unit) * c.aptK * counterOf(c.unit, d.unit) * terrainMul(who, c.unit, b.terrain, ctx) * (who === 'me' ? drillMul(c.unit) : 1)
      let def = 1, note = []
      if (who === 'me') {
        atk *= F.atk[c.pos]
        if (tac === 'assault') atk *= 1.1
        if (tac === 'flank' && c.pos === 'front' && ['p', 'h', 'r'].includes(b.terrain) && c.start >= 300) { atk *= 1.2; if (r === 1) note.push('包抄') }
        if (tac === 'lure' && r <= 2 && b.lureOk) atk *= 1.15
        if (tac === 'hold') atk *= .85
        if (ch === 'push' && r >= 4) atk *= 1.25
        for (const sk of c.skills) { if (sk.chance && rnd() < sk.chance) { atk *= sk.atk; note.push(sk.name) } else if (sk.first && r === 1) { atk *= sk.first; note.push(sk.name) } else if (sk.terrain?.includes(b.terrain) && sk.atk) atk *= sk.atk; else if (sk.dao && P.stats.daoXin >= sk.dao && sk.atk) atk *= sk.atk }
        for (const bd of b.me.bonds) if ((!bd.terrain || bd.terrain.includes(b.terrain)) && bd.atk) atk *= bd.atk
        if (b.ambush && r === 1) { atk *= 1.2; note.push('伏击') }
      } else {
        if (tac === 'lure' && r <= 2 && b.lureOk) atk *= .8
        if (b.kind === 'siege') atk /= b.defense
      }
      // 防守方加成
      if (who === 'me') def *= b.foeDef || 1
      if (who === 'foe') {
        def *= F.def[d.pos]
        if (tac === 'hold') def *= b.terrain === 'city' || b.terrain === 'g' ? 1.35 : 1.25
        if (tac === 'assault') def *= .95
        if (ch === 'push' && r >= 4) def *= .9
        if (ch === 'guard' && d.pos === 'rear') def *= 1.3
        for (const sk of d.skills || []) if (sk.def && typeof sk.def === 'object' && sk.def[d.pos]) def *= sk.def[d.pos]; else if (sk.terrain?.includes(b.terrain) && typeof sk.def === 'number') def *= sk.def
      }
      let kills = Math.round(atk * .2 / def * (.9 + rnd() * .2))
      const cm = counterOf(c.unit, d.unit)
      // 车悬阵：伤害三营平摊
      if (who === 'foe' && F.share) { const a = alive(b.me); for (const x of a) x.men = Math.max(0, x.men - Math.round(kills / a.length)) } else d.men = Math.max(0, d.men - kills)
      ev.push({ side: who, pos: c.pos, unit: c.unit, tgt: d.pos, kills, counter: cm > 1 ? 1 : cm < 1 ? -1 : 0, notes: note })
    }
  }
  // 火攻：第 2 回合
  if (r === 2 && tac === 'fire') {
    const good = b.wind && ['h', 'm', 'p'].includes(b.terrain)
    const side = good ? b.foe : b.me
    for (const c of side.camps) c.men = Math.round(c.men * (good ? .85 : .95))
    ev.push({ side: 'me', pos: 'mid', fire: good ? 1 : -1, notes: [good ? '火攻得手' : '风向不对，火烧自身'] })
  }
  hit('me', b.me, b.foe); hit('foe', b.foe, b.me)
  b.rounds.push({ r, ev, me: b.me.camps.map(c => c.men), foe: b.foe.camps.map(c => c.men) })
}
function battleOver(b) { const dead = side => side.camps.every(c => c.men <= c.start * .25 && !c.steady) || (side.camps.find(c => c.pos === 'mid')?.men || 0) <= 0; return dead(b.me) || dead(b.foe) }
// 第 3 回合后的临阵抉择
function midChoice(b) {
  const me = sumMen(b.me.camps), foe = sumMen(b.foe.camps), ratio = me / Math.max(1, foe), acc = advisorAcc()
  let c
  if (b.foe.camps[0].men < b.foe.camps[0].start * .5) c = { title: '敌阵松动', text: '敌军前军已经乱了，后面的人在往两边退。', options: [['push', '全军压上'], ['steady', '稳步推进']], right: ratio > 1 ? 0 : 1 }
  else if (['h', 'm', 'g'].includes(b.terrain) && rnd() < .5) c = { title: '侧翼有伏兵', text: '山坡后面扬起尘土，像是有一队人在绕我后军。', options: [['guard', '分兵回护后军'], ['ignore', '不理，专打正面']], right: rnd() < .6 ? 0 : 1, ambushReal: true }
  else c = { title: '两军相持', text: '杀到第三回合，双方都折了不少人，谁也没占到便宜。', options: [['drum', '擂鼓再战'], ['retreat', '鸣金收兵']], right: ratio >= .9 ? 0 : 1 }
  c.advisorPick = rnd() * 100 < acc ? c.right : 1 - c.right
  return c
}
function battlePrep(b, formation, tactic) {
  const tr = S.army.troops.find(t => t.id === b.troopId), lead = tr && S.talents.find(t => t.id === tr.leadId)
  const F = FORMATIONS.find(f => f.key === formation) || FORMATIONS[0]
  if (F.need > (lead ? lead.stats[0] : 0)) return R('FORM', `${F.name}要中军主将统兵 ${F.need}`)
  if (tactic === 'flank' && (b.me.camps[0].men < 300)) return R('TAC', '前军不足 300 人，包抄不成')
  b.me.formation = F.key; b.tactic = tactic; b.stage = 'fight'
  b.lureOk = b.foe.camps.some(c => CLS(c.unit) === 'horse') || sumMen(b.foe.camps) > sumMen(b.me.camps) * 1.2
  for (let r = 1; r <= 3 && !battleOver(b); r++) battleRound(b, r)
  if (battleOver(b)) return finishBattle(b)
  b.pending = midChoice(b); b.stage = 'choice'
  return null
}
function battleDecide(b, k) {
  const c = b.pending, opt = c.options[k] || c.options[0]
  b.choice = opt[0]; b.choiceRight = k === c.right; b.pending = null; b.stage = 'fight'
  if (opt[0] === 'retreat') { b.retreated = true; return finishBattle(b) }
  if (c.ambushReal && opt[0] === 'ignore' && !b.choiceRight) { const rr = b.me.camps[2]; rr.men = Math.round(rr.men * .8); b.rounds.push({ r: 3.5, ev: [{ side: 'foe', pos: 'rear', notes: ['伏兵杀出，后军折了两成'] }], me: b.me.camps.map(x => x.men), foe: b.foe.camps.map(x => x.men) }) }
  for (let r = 4; r <= 6 && !battleOver(b); r++) battleRound(b, r)
  return finishBattle(b)
}
function finishBattle(b) {
  const P = S.player, tr = S.army.troops.find(t => t.id === b.troopId) || S.army.troops[0]
  const me = sumMen(b.me.camps), foe = sumMen(b.foe.camps), me0 = b.me.camps.reduce((s, c) => s + c.start, 0), foe0 = b.foe.camps.reduce((s, c) => s + c.start, 0)
  const myRate = me / Math.max(1, me0), foeRate = foe / Math.max(1, foe0)
  const win = !b.retreated && myRate > foeRate + .05, draw = !win && (b.retreated || Math.abs(myRate - foeRate) <= .05)
  // 伤亡落到兵种池上
  let lost = 0
  for (const c of b.me.camps) { const l = c.start - c.men; lost += l; tr.units[c.unit] = Math.max(0, (tr.units[c.unit] || 0) - l) }
  const wounded = Math.floor(lost / 2), saved = Math.floor(wounded * (lvOf('hospital') ? .3 + .04 * (lvOf('hospital') - 1) : 0))
  if (saved) { (S.army.wounded ||= []).push({ count: saved, backXun: S.settledXun + 2, troopId: tr.id }) }
  P.res.soldiers = Math.max(0, P.res.soldiers - lost + 0)
  const loot = {}
  let text = win ? (b.kind === 'siege' ? '打退讨伐' : '得胜') : draw ? (b.retreated ? '鸣金收兵，两军各退' : '僵持：双方各退') : (b.kind === 'siege' ? '城破' : '失利')
  if (b.kind === 'siege') { if (win) { P.stats.pressure = 40; addRes('prestige', 15) } else if (!draw) { const sz = lvOf('shanzhai'), keep = sz >= 10 ? 1000 : 0, lossR = .2 * (1 - (sz ? (10 + 4 * (sz - 1)) / 100 : 0)); addRes('pressure', -15); addRes('grain', -Math.floor(Math.max(0, P.res.grain - keep) * lossR)); burnWards(sz >= 5 ? 1 : 2) } else addRes('pressure', -10) }
  else if (b.kind === 'intercept') { if (win) { addRes('prestige', 12); const it = S.powers?.intents.find(i => i.id === b.intentId); if (it) { it.done = true; it.doneXun = S.settledXun; it.cancelled = true } S.world.foes = (S.world.foes || []).filter(f => f.intentId !== b.intentId); text = '截击得手，讨伐的郡兵溃散' } else { const f = (S.world.foes || []).find(f => f.intentId === b.intentId); if (f) f.men = Math.round(f.men * .85) } }
  else if (win) {
    const s = b.site
    if (b.intent === 'raid') Object.assign(loot, { grain: 900, coin: 150, wood: 50 }), addRes('pressure', 3)
    else Object.assign(loot, { grain: 300, coin: 100, wood: s?.kind === 'wubao' ? 300 : 0, iron: s?.kind === 'wubao' ? 100 : 0 })
    for (const [k, v] of Object.entries(loot)) if (v) addRes(k, v)
    addRes('prestige', 8)
    if (s && rnd() < .3) { const c = genTalent(2 + (rnd() < .3 ? 1 : 0), pick(['武艺', '统兵'])); c.loyalty = 35; S.captives.push(c); loot.captive = c.name }
  } else if (!draw) addRes('prestige', -5)
  tr.wins = (tr.wins || 0) + (win ? 1 : 0); tr.veteran = tr.wins >= 8 ? 2 : tr.wins >= 3 ? 1 : 0; tr.state = 'idle'
  tr.morale = clamp(tr.morale + (win ? 5 : draw ? -3 : -10), 0, 100)
  // 一句话复盘：为什么赢、为什么输
  const why = []
  const ctr = b.rounds.flatMap(r => r.ev).filter(e => e.side === 'me' && e.counter)
  const pos = ctr.filter(e => e.counter > 0).length, neg = ctr.filter(e => e.counter < 0).length
  if (pos >= 2 && pos > neg) why.push('我军兵种克制敌军')
  else if (neg >= 2 && neg > pos) why.push('我军被敌方兵种克制')
  else if (pos >= 2 && neg >= 2) why.push('双方兵种互有克制')
  if (b.tactic === 'fire') why.push(b.wind && ['h', 'm', 'p'].includes(b.terrain) ? '火攻得手' : '火攻失算')
  if (b.choiceRight === false) why.push('临阵抉择失当')
  if (b.choiceRight === true) why.push('临阵抉择得当')
  b.result = { win, draw, text, lost: lost - saved, saved, loot, why: why.join('；') || (win ? '兵力占优' : '兵力不敌') }
  b.stage = 'done'
  logIt(b.kind === 'siege' ? '守城' : '征战', `${text}。折损 ${lost - saved} 人${saved ? `（伤兵营救回 ${saved}）` : ''}。${b.result.why}。`)
  S.lastBattle = b; S.battle = null
  return null
}
// 读模型里的阵容信息（军队页、编队页用）
function lineupView(tr) {
  const c = campsOf(tr), lead = S.talents.find(t => t.id === tr.leadId)
  return { ...c, formations: FORMATIONS.map(f => ({ key: f.key, name: f.name, text: f.text, need: f.need, ok: (lead ? lead.stats[0] : 0) >= f.need })),
    camps: c.camps.map(x => ({ ...x, unitName: UN(x.unit), cls: CLS(x.unit), cap: campCap(x.gen && S.talents.find(t => t.id === x.gen)) })) }
}
// 军师推荐阵容：按军师偏差（自信的人偏激进：前军放最能打的、选锋矢）
function suggestLineup(tr) {
  const pool = Object.entries(tr.units).filter(([, v]) => v > 0).map(([k]) => k)
  const gens = S.talents.filter(t => t.post !== 'away' && (t.id === tr.leadId || t.post === 'officer' || t.post === 'idle')).slice(0, 6)
  const left = { ...tr.units }
  const best = (pos, units, used) => { let bt = null, bu = null, bs = -1; for (const t of gens) { if (used.has(t.id) || (pos === 'mid' && t.id !== tr.leadId && tr.leadId)) continue; for (const u of units) if (pool.includes(u)) { const s = aptOf(t, u)[1] * UB(u) * Math.min(left[u] || 0, campCap(t)); if (s > bs) { bs = s; bt = t; bu = u } } } if (bu) left[bu] -= Math.min(left[bu], campCap(bt)); return [bt, bu] }
  const used = new Set([tr.leadId].filter(Boolean))
  const [f, fu] = best('front', ['jiashi', 'daodun', 'maoji', 'lishi', 'daozhong'], used); if (f) used.add(f.id)
  const [r, ru] = best('rear', ['nu', 'gong', 'daozhong'], used)
  const lead = S.talents.find(t => t.id === tr.leadId), adv = S.talents.find(t => t.post === 'advisor')
  const bold = adv?.character?.includes('自信')
  const fm = FORMATIONS.filter(x => (lead ? lead.stats[0] : 0) >= x.need)
  return { formation: bold ? (fm.find(x => x.key === 'arrow') || fm[0]).key : (fm.find(x => x.key === 'scale') || fm[0]).key, front: { gen: f?.id || null, unit: fu || 'daozhong' }, mid: { gen: tr.leadId || null, unit: (() => { const t = lead; let bu = 'daozhong', bs = -1; for (const u of ['maoji', 'daodun', 'jiashi', 'lishi', 'daozhong', 'gong', 'nu']) if (pool.includes(u)) { const sc = aptOf(t, u)[1] * UB(u) * Math.min(left[u] || 0, campCap(t)); if (sc > bs) { bs = sc; bu = u } } return bu })() }, rear: { gen: r?.id || null, unit: ru || 'daozhong' } }
}

// ---------- 六角格郡图：寻路、行军、郡兵行军与截击（R-23-81～83） ----------
const HX = () => COUNTY_MAP.hex
const hexXY = i => { const H = HX(), q = i % H.cols, r = Math.floor(i / H.cols); return [H.R * 1.5 * q, H.R * Math.sqrt(3) * (r + (q % 2 ? .5 : 0))] }
function hexAt(x, y) { const H = HX(); let best = 0, bd = 1e9; const q0 = Math.round(x / (H.R * 1.5)); for (let q = q0 - 1; q <= q0 + 1; q++) { if (q < 0 || q >= H.cols) continue; const r0 = Math.round(y / (H.R * Math.sqrt(3)) - (q % 2 ? .5 : 0)); for (let r = r0 - 1; r <= r0 + 1; r++) { if (r < 0 || r >= H.rows) continue; const i = r * H.cols + q, [cx, cy] = hexXY(i), d = Math.hypot(cx - x, cy - y); if (d < bd) { bd = d; best = i } } } return best }
function hexNb(i) { const H = HX(), q = i % H.cols, r = Math.floor(i / H.cols), odd = q % 2, D = odd ? [[0, -1], [0, 1], [-1, 0], [-1, 1], [1, 0], [1, 1]] : [[0, -1], [0, 1], [-1, -1], [-1, 0], [1, -1], [1, 0]]; return D.map(([dq, dr]) => [q + dq, r + dr]).filter(([a, b]) => a >= 0 && b >= 0 && a < H.cols && b < H.rows).map(([a, b]) => b * H.cols + a) }
const TER = i => HX().t[i]
const STEP = { r: .5, b: 1, p: 1, s: 1, g: 1.5, h: 2, m: 4, w: Infinity }
// A* 寻路；sneak = 避开大路（大路变贵，走小路、山道，被看见的机会少）
function hexPath(from, to, { sneak = false } = {}) {
  const cost = i => i === to || i === from ? 1 : sneak && TER(i) === 'r' ? 2.5 : STEP[TER(i)]
  const open = new Map([[from, 0]]), came = new Map(), g = new Map([[from, 0]]), h = i => { const [a, b] = hexXY(i), [c, d] = hexXY(to); return Math.hypot(a - c, b - d) / (HX().R * 1.7) * .5 }
  while (open.size) {
    let cur = null, cf = 1e9; for (const [i, f] of open) if (f < cf) { cf = f; cur = i }
    if (cur === to) break
    open.delete(cur)
    for (const n of hexNb(cur)) { const c = cost(n); if (!isFinite(c)) continue; const ng = g.get(cur) + c; if (ng < (g.get(n) ?? 1e9)) { g.set(n, ng); came.set(n, cur); open.set(n, ng + h(n)) } }
  }
  if (!g.has(to)) return null
  const path = [to]; while (path[0] !== from) path.unshift(came.get(path[0]))
  return { path, cost: g.get(to) }
}
const XUN_PER_COST = .045
function routeInfo(p) {
  const names = []; let mtn = 0, road = 0
  for (const i of p.path) { const t = TER(i); if (t === 'g') { const [x, y] = hexXY(i), ps = COUNTY_MAP.passes.find(q => Math.hypot(q.at[0] - x, q.at[1] - y) < 3); if (ps && !names.includes(ps.name)) names.push(ps.name) } if (t === 'm' || t === 'h') mtn++; if (t === 'r') road++ }
  return { passes: names, mountain: mtn, road, hexes: p.path.length }
}
// 郡兵讨伐：从叶县沿大路走向本城（动向生成时就出发，到达时刻 = 动向到期）
function spawnFoeArmy(intent) {
  const W = S.world, home = W.sites[0], from = W.sites.find(s => s.id === 'p4') || W.sites.find(s => s.kind === 'player' && !s.friendly)
  const p = hexPath(hexAt(from.x, from.y), hexAt(home.x, home.y)) || { path: [hexAt(from.x, from.y), hexAt(home.x, home.y)] }
  const t0 = now(), t1 = t0 + (intent.dueXun - S.settledXun) * XUN
  ;(W.foes ||= []).push({ id: 'f' + intent.id, intentId: intent.id, name: '郡兵', men: intent.args.men, power: intent.args.power, route: p.path, departAt: t0, arriveAt: t1 })
}
const foeHexAt = (f, t) => { const k = Math.max(0, Math.min(1, (t - f.departAt) / Math.max(1, f.arriveAt - f.departAt))); return f.route[Math.min(f.route.length - 1, Math.floor(k * (f.route.length - 1)))] }
const foeEtaAt = (f, hex) => { const k = f.route.indexOf(hex); return k < 0 ? null : f.departAt + (f.arriveAt - f.departAt) * k / Math.max(1, f.route.length - 1) }
// 出兵报价（替换原来的直线距离）
function marchQuote2({ troopId, siteId, intent, sneak, foeId, hex }) {
  const tr = S.army.troops.find(t => t.id === troopId), home = S.world.sites[0]
  if (!tr) return { can: false, reason: R('NO', '部队不存在') }
  let target, ter, foe = null
  if (intent === 'intercept') {
    const f = (S.world.foes || []).find(x => x.id === foeId); if (!f) return { can: false, reason: R('NO', '那支兵马已经不在了') }
    // 选截击点：敌军尚未走到、我军能先到、地形对我有利（丘陵、山地、关隘优先）
    const myFrom = hexAt(home.x, home.y), tnow = now()
    let best = null
    for (const hx of f.route) { const eta = foeEtaAt(f, hx); if (eta <= tnow) continue; const p = hexPath(myFrom, hx); if (!p) continue; const arrive = tnow + p.cost * XUN_PER_COST * XUN; if (arrive > eta) continue; const t = TER(hx), score = (t === 'g' ? 3 : t === 'h' || t === 'm' ? 2 : t === 'b' ? 1.5 : 1) - p.cost * .02; if (!best || score > best.score) best = { hx, p, score, eta } }
    if (!best) return { can: false, reason: R('LATE', '来不及了：哪里都赶不到郡兵前头') }
    target = best.hx; ter = TER(best.hx); foe = { name: '郡兵', mid: f.men, men: f.men, power: f.power }
    const me = troopPower(tr), xun = Math.max(.3, best.p.cost * XUN_PER_COST)
    return { can: S.player.stats.policy >= 2 && tr.state === 'idle', reason: S.player.stats.policy < 2 ? R('POLICY', '政令点不够（需 2 点）') : tr.state !== 'idle' ? R('BUSY', '这支部队不在城里') : null, route: best.p.path, hex: target, terrain: TERRAIN_NAME[ter], terrainKey: ter, xun: Math.round(xun * 10) / 10, grain: Math.round(me.grain * Math.ceil(xun)), me: me.power, foe: { mid: f.power, min: Math.round(f.power * .8), max: Math.round(f.power * 1.2), accuracy: lvOf('fengsui') ? 80 : 50 }, ratio: Math.round(me.power / Math.max(1, f.power) * 10) / 10, advice: ter === 'g' || ter === 'h' || ter === 'm' ? '据险设伏，以逸待劳。' : '只能在平地迎头碰上，没有地利。', confidence: me.power > f.power ? '六成' : '三成', ...routeInfo(best.p) }
  }
  const s = S.world.sites.find(x => x.id === siteId); if (!s) return { can: false, reason: R('NO', '目标不存在') }
  const p = hexPath(hexAt(home.x, home.y), hexAt(s.x, s.y), { sneak }); if (!p) return { can: false, reason: R('PATH', '没有路能走到那里') }
  const me = troopPower(tr), fp = foePower(s), xun = Math.max(.3, Math.round(p.cost * XUN_PER_COST * 10) / 10), acc = advisorAcc()
  const ratio = me.power / Math.max(1, fp.mid)
  let reason = null
  if (S.player.stats.policy < 2) reason = R('POLICY', '政令点不够（需 2 点）')
  else if (tr.state !== 'idle') reason = R('BUSY', '这支部队不在城里')
  else if (!me.men) reason = R('MEN', '这支部队没有兵')
  else if (S.player.res.grain < me.grain * Math.ceil(xun)) reason = R('GRAIN', '粮不够这一趟')
  const info = routeInfo(p), terT = s.kind === 'bandit' ? 'm' : TER(p.path[p.path.length - 1])
  const lie = rnd() * 100 > acc
  return { can: !reason, reason, route: p.path, terrain: s.walls ? `坞堡（守方 ×${s.walls}）` : s.terrain ? `山地（守方 ×${s.terrain}）` : TERRAIN_NAME[terT] || '平原', terrainKey: terT, xun, grain: Math.round(me.grain * Math.ceil(xun)), me: me.power, foe: fp, ratio: Math.round(ratio * 10) / 10,
    advice: (lie ? ratio < 1 : ratio >= 1) ? '我众敌寡，可一战。' : '敌强我弱，不如另寻时机。', confidence: `${Math.round(Math.min(9, Math.max(2, ratio * 5)))} 成`, sneak: !!sneak, ...info, note: sneak ? '避开大路：慢一些，但沿途不容易被看见' : info.passes.length ? `要过${info.passes.join('、')}` : '' }
}

// ---------- 廷议（R-23-71、R-23-80）：谋士按人设出主张，玩家追问、对质、采纳、拍案 ----------
// 人设从性格推：立场（激进 / 道门 / 亲官 / 务实）、报把握的偏差、私心（替谁说话）
function persona(t) {
  const ch = t.character || []
  if (t.ref === 'xiancheng' && t.loyalty < 40) return { stance: '亲官', bias: 1, enemyBias: .6, conf: 5, selfish: 'gov' }   // 县丞的私心（策划案第十五节）：忠诚低于 40 时替郡府说话
  if (ch.includes('两面')) return { stance: '亲官', bias: 1, enemyBias: .6, conf: 0, selfish: 'gov' }
  if (ch.includes('狂信')) return { stance: '道门', bias: 1, enemyBias: .7, conf: 10, selfish: null }
  if (ch.includes('虔诚')) return { stance: '道门', bias: 1, enemyBias: .85, conf: 0, selfish: null }
  if (ch.includes('自信')) return { stance: '激进', bias: 1, enemyBias: .8, conf: 15, selfish: null }
  if (ch.some(c => ['豪勇', '只服强者', '贪'].includes(c))) return { stance: '激进', bias: 1, enemyBias: .9, conf: 8, selfish: null }
  return { stance: '务实', bias: 1, enemyBias: 1, conf: 0, selfish: null }
}
const PREFER = {
  激进: ['raid', 'attack', 'force', 'suppress', 'young', 'troops', 'refuse', 'decline', 'jail'],
  道门: ['wall', 'fushui', 'open', 'all', 'feast', 'reward', 'full', 'accept'],
  亲官: ['bribe', 'pay', 'gift', 'half', 'reward', 'accept', 'dismiss'],
  务实: ['help', 'patrol', 'full', 'accept', 'open', 'feast', 'young', 'away', 'wall'],
}
const REASON = {
  raid: a => `郡兵沿${a.road || '大路'}南下，粮车拖在后面，夜里必定松懈`, wall: () => '城高池深，郡兵远来，耗他一旬自然退了', help: () => '张神上使就在宛城，求他发一支兵，郡兵不敢久留', bribe: () => '郡吏贪财，送些钱帛，拖他两旬，等我们兵强了再说',
  pay: () => '山里的人要的不过是钱，花小钱买个太平', patrol: () => '派兵守着田，草寇看见有人就不敢来', attack: () => '一劳永逸，趁他们还没坐大剿了',
  full: () => '神上使是我们的上司，给足了才有好处', half: () => '给一半，表个态，自己的兵粮也要留着', refuse: () => '我们自己都不够吃，凭什么给他',
  accept: () => '送上门的粮，不收白不收', decline: () => '收了他的粮，就欠他的情，往后不好办', gift: () => '花点钱帛堵住他的嘴，免得他去告官', force: () => '一个坞堡也敢告我们？打下来，粮全是我们的',
  all: () => '都是穷苦人，收进来就是信众', young: () => '只要青壮编进队伍，老弱养不起', reward: () => '多赏些钱，人心就稳了', away: () => '让他出去躲一阵，风头过了再回来', jail: () => '先下手为强，关起来再说',
  feast: () => '请他喝顿酒，说开了就好', troops: () => '分他一队兵，有了实权他就安分了', dismiss: () => '这种人留着是祸害，趁早打发', open: () => '开仓放粮，人心自然就稳了', fushui: () => '施符水，信众见了神迹就不闹了', suppress: () => '抓几个带头的，杀鸡儆猴', refuse2: () => '',
}
const SOURCE = [['亲眼所见', .95], ['手下探子回报', .8], ['听来往的商贩说', .55], ['我估摸的', .35]]
// 散帐私语：堂上不便说的话，散帐后由一人留下来说（玩法呈现设计第十四节）
function makeWhisper(seats, matters) {
  const P = S.player, cl = matters.flatMap(m => m.claims), pick = t => t && { talentId: t.id, name: t.name, por: t.por }
  const sel = cl.find(c => c.selfish)
  if (sel) { const by = seats.find(t => t.id !== sel.talentId && persona(t).stance !== '亲官') || seats.find(t => t.id !== sel.talentId); if (by) return { ...pick(by), about: sel.talentId, text: `主公……${sel.name}这几日，跟郡里来的人走得勤。他堂上报的兵数，主公最好再核一核。` } }
  const guess = cl.find(c => c.basis.reliable < .6)
  if (guess) { const by = seats.find(t => t.id !== guess.talentId); if (by) return { ...pick(by), about: guess.talentId, text: `${guess.name}说的那些，是他自己估摸的，没派人去看过。主公心里有个数。` } }
  if (P.stats.daoXin < 50) { const by = seats.find(t => persona(t).stance === '道门') || seats[0]; if (by) return { ...pick(by), text: '城南巷口有人偷偷摘了黄巾。堂上人多，我没敢说。' } }
  const by = seats[seats.length - 1]; return by ? { ...pick(by), text: '今日众人说话，都在看主公的脸色。主公自己要拿得稳。' } : null
}
function makeCouncil() {
  const P = S.player, x = S.settledXun
  if (!S.powers || curNode().id === 0) { S.council = { xun: x, matters: [], evidence: S.evidence || [], asks: 2, refutes: 1 }; return }
  const seats = S.talents.filter(t => t.post !== 'away' && (t.post === 'advisor' || t.ref === 'xiancheng' || (t.star >= 3 && t.loyalty >= 50)) ).slice(0, 4)   // 县丞是幕僚，忠诚再低也在帐下
  if (seats.length < 2) for (const t of S.talents) if (seats.length < 3 && t.post !== 'away' && !seats.includes(t)) seats.push(t)
  // 高压议题始终可见，优先入帐，避免被三条普通动向挤掉。
  if (P.stats.pressure >= 90 && x - (P.flags.purgeXun ?? -99) >= 4 && !S.powers.intents.some(i => i.kind === 'purge' && !i.done)) {
    P.flags.purgeXun = x
    S.powers.intents.push({ id: 'i' + (++S.powers.seq), kind: 'purge', actor: 'gov', args: { p: Math.round(P.stats.pressure) }, dueXun: x + 1, intel: 'known', fake: false, chosen: null })
  }
  const advisorAway = S.talents.some(t => t.post === 'away' && t.awayJob?.wasAdvisor)
  if (advisorAway) { S.council = { xun: x, matters: [], asks: 2, refutes: 1, log: [] }; return }
  if (!S.powers.intents.some(i => !i.done && !i.chosen && i.intel !== 'rumor')) {
    const low = S.talents.filter(t => t.post !== 'away').sort((a, b) => a.loyalty - b.loyalty)[0]
    const kind = P.res.grain < 1000 || P.stats.daoXin < 45 ? 'unrest' : low?.loyalty < 50 ? 'feud' : 'flood'
    S.powers.intents.push({ id: 'i' + (++S.powers.seq), kind, actor: INTENT[kind].actor, args: kind === 'feud' ? { tid: low.id, tname: low.name, loyal: low.loyalty } : {}, dueXun: x + 1, intel: 'known', fake: false, chosen: null })
  }
  const its = S.powers.intents.filter(i => !i.done && !i.chosen && i.intel !== 'rumor').sort((a, b) => (b.kind === 'purge') - (a.kind === 'purge') || a.dueXun - b.dueXun).slice(0, 3)
  const matters = its.map((it, n) => {
    const I = INTENT[it.kind], A = S.powers.actors, keys = I.resp.map(r => r[0])
    const claims = []
    for (const t of seats) {
      const p = persona(t)
      let key = (p.selfish === 'gov' ? (I.actor === 'gov' ? ['bribe', 'gift', 'reward'] : ['gift', 'pay', 'decline', 'refuse', 'dismiss', 'half', 'wall', 'accept']) : PREFER[p.stance]).find(k => keys.includes(k)) || keys[(t.id.length + n) % keys.length]
      if (!p.selfish && claims.some(c => c.key === key) && rnd() < .5) key = keys.find(k => !claims.some(c => c.key === k)) || key
      const r = I.resp.find(q => q[0] === key), truth = it.args.men || null
      const src = p.selfish ? ['县里旧吏的门路', .4] : SOURCE[p.conf >= 10 ? 3 : p.stance === '务实' ? 1 : 2]
      const claimedMen = truth ? Math.round(truth * (I.actor === 'gov' || it.kind === 'raid' ? p.enemyBias : 1) * (.92 + rnd() * .16) / 10) * 10 : null
      const base = { raid: 55, wall: 70, help: 60, bribe: 75, pay: 80, patrol: 70, attack: 50, full: 90, half: 70, refuse: 60, accept: 85, decline: 70, gift: 75, force: 50, all: 65, young: 75, reward: 80, away: 75, jail: 70, feast: 70, troops: 75, dismiss: 80, open: 80, fushui: 65, suppress: 60 }[key] || 60
      claims.push({ id: `c${x}_${n}_${t.id}`, talentId: t.id, name: t.name, por: t.por, stance: p.stance, key, label: r ? r[1] : key,
        text: `${r ? r[1] : key}。`, reason: (REASON[key] || (() => '依我看，这样最稳妥'))({ road: it.kind === 'siege' ? '夏路' : '' }) + (claimedMen ? `。来的不过 ${claimedMen} 人上下` : '') + '。',
        confidence: Math.min(95, Math.round(base * (p.stance === '激进' && ['raid', 'attack', 'force'].includes(key) ? 1.1 : 1) + p.conf)),
        basis: claimedMen ? { kind: 'enemyMen', value: claimedMen, source: src[0], reliable: src[1] } : { kind: 'view', source: src[0], reliable: src[1] }, revealed: false, selfish: !!p.selfish, truthMen: truth })
    }
    // 谋士互驳：立场不同的两人各说一句
    const rebut = claims.length >= 2 && claims[0].key !== claims[1].key ? [{ by: claims[1].name, to: claims[0].name, text: `${claims[0].name}此言差矣，${(REASON[claims[1].key] || (() => ''))({})}。` }] : []
    return { id: `m${x}_${n}`, intentId: it.id, kind: it.kind, actor: it.args.bot || A[I.actor].name, title: I.title, text: I.text({ ...it.args, name: it.args.name || A[I.actor].name }), inXun: it.dueXun - x, claims, rebut, done: false }
  })
  S.council = { xun: x, matters, asks: 2, refutes: 1 + (lvOf('fengsui') ? 1 : 0), log: [], whisper: makeWhisper(seats, matters) }
}
// 卷宗：每旬整理证据（斥候、烽燧、郡兵行军、城中所见）
function gatherEvidence() {
  const x = S.settledXun, out = (S.evidence || []).filter(e => x - e.xun <= 2)
  for (const f of S.world.foes || []) {
    const fs = lvOf('fengsui'), seen = fs > 0 || (S.world.scoutedFoes || []).includes(f.id)
    if (seen && !out.some(e => e.ref === f.id && e.xun === x)) { const acc = fs >= 5 ? .95 : fs ? .85 : .75, err = (1 - acc) * (rnd() * 2 - 1); out.push({ id: `ev${x}_${f.id}`, ref: f.id, xun: x, kind: 'enemyMen', value: Math.round(f.men * (1 + err) / 10) * 10, reliable: acc, title: fs ? '烽燧回报' : '斥候回报', text: `${fs ? '北岗烽燧' : '斥候'}望见郡兵约 ${Math.round(f.men * (1 + err) / 10) * 10} 人，正沿大路过来。` }) }
  }
  for (const a of S.stronghold?.anomalies || []) if (!out.some(e => e.ref === a.id)) out.push({ id: `ev${x}_${a.id}`, ref: a.id, xun: x, kind: 'sight', reliable: .95, title: '城中所见', text: { scout: '城外土坡上有官军斥候来回张望。', unrest: '城南巷口有人摘下了黄巾。', queue: '粥棚前排起了长队，有人在闹。' }[a.kind] || '城里有异样。' })
  const xc = S.talents.find(t => t.ref === 'xiancheng' && t.loyalty < 40 && !t.exposed)
  if (xc && x % 2 === 0 && !out.some(e => e.kind === 'xcLetter')) out.push({ id: `ev${x}_xc`, ref: 'xc', xun: x, kind: 'xcLetter', reliable: .9, title: '城门吏', text: `${xc.name}的书童这两天往郡府方向去过两回。` })
  const latest = new Map(); for (const e of out) { const k = e.ref + e.title; if (!latest.has(k) || latest.get(k).xun <= e.xun) latest.set(k, e) }
  S.evidence = [...latest.values()]
}
const influ = (t, d) => { t.influence = clamp((t.influence ?? 50) + d, 0, 100) }
function councilAct(type, p) {
  const C = S.council; if (!C) return [null, R('NO', '今天没有升堂')]
  const M = C.matters.find(m => m.id === p.matterId) || C.matters.find(m => m.claims.some(c => c.id === p.claimId))
  if (!M) return [null, R('NO', '没有这件议题')]
  if (M.done && type !== 'ask') return [null, R('DONE', '这件事已经议定了')]
  const cl = M.claims.find(c => c.id === p.claimId), tal = cl && S.talents.find(t => t.id === cl.talentId)
  if (type === 'ask') {
    if (!cl) return [null, R('NO', '没有这条主张')]; if (cl.revealed) return [{ basis: cl.basis }]
    if (C.asks <= 0) return [null, R('TIMES', '本次廷议追问用完了')]
    C.asks--; cl.revealed = true
    const line = cl.basis.kind === 'enemyMen' ? `「${cl.basis.source}，约 ${cl.basis.value} 人。」` : `「这是${cl.basis.source}。」`
    C.log.push({ q: `问${cl.name}：何以见得？`, a: line }); return [{ basis: cl.basis, line }]
  }
  if (type === 'refute') {
    const ev = (S.evidence || []).find(e => e.id === p.evidenceId); if (!cl || !ev) return [null, R('NO', '证据或主张不存在')]
    if (C.refutes <= 0) return [null, R('TIMES', '本次廷议对质用完了')]
    C.refutes--
    let hit = false, line
    if (ev.kind === 'enemyMen' && cl.basis.kind === 'enemyMen') hit = Math.abs(cl.basis.value - ev.value) / Math.max(1, ev.value) > .2
    else if (ev.kind === 'sight') hit = cl.basis.reliable < .6
    else if (ev.kind === 'xcLetter') hit = !!cl.selfish
    if (hit) {
      influ(tal, -25)
      if (cl.selfish) { tal.loyalty = Math.min(tal.loyalty, 20); tal.exposed = true; line = ev.kind === 'xcLetter' ? `${cl.name}脸色一变：「书童……书童是去县里取旧账的。」——他在替郡府说话。` : `${cl.name}脸色一变，支支吾吾。——他报的兵数比${ev.title}少了一大截，像是替郡府遮掩。`; logIt('廷议', `当廷对质，${cl.name}瞒报郡兵兵数，疑与郡府有往来。`); relAdd('inner', -5) }
      else line = `${cl.name}：「是我失察了。」`
      cl.refuted = true
    } else { influ(tal, 10); addRes('prestige', -3); line = `${cl.name}：「${ev.title}说的和我一样，主公何必疑我？」众人侧目。` }
    C.log.push({ q: `拿出「${ev.witness || ev.title}」证言对质${cl.name}`, a: line }); return [{ hit, line }]
  }
  if (type === 'adopt') {
    if (!cl) return [null, R('NO', '没有这条主张')]
    const [ok, err] = respond(M.intentId, cl.key); if (!ok) return [null, err]
    influ(tal, 8); tal.loyalty = Math.min(100, tal.loyalty + 3)
    for (const o of M.claims) if (o !== cl && o.key !== cl.key) { const t2 = S.talents.find(t => t.id === o.talentId); if (t2) influ(t2, -3) }
    if (cl.selfish && !cl.refuted) S.delayed.push({ xun: S.settledXun + 1, text: `你采纳了${cl.name}的主意；事后才知道，他把你的打算透给了郡府`, effects: [{ k: 'pressure', v: 6 }], done: false })
    M.done = true; M.adopted = cl.id; M.adoptedKey = cl.key; C.log.push({ q: `采纳${cl.name}之议：${cl.label}`, a: '' }); return [{ adopted: cl.id }]
  }
  if (type === 'overrule') {
    const [ok, err] = respond(M.intentId, p.key); if (!ok) return [null, err]
    for (const o of M.claims) { const t2 = S.talents.find(t => t.id === o.talentId); if (t2) t2.loyalty = Math.max(0, t2.loyalty - 2) }
    addRes('prestige', 3); M.done = true; M.overruled = p.key; M.adoptedKey = p.key; C.log.push({ q: '主公拍案自决', a: '' }); return [{ overruled: p.key }]
  }
}
function councilView() {
  const C = S.council; if (!C) return null
  return { xun: C.xun, asks: C.asks, refutes: C.refutes, log: C.log || [], whisper: C.whisper || null, evidence: (S.evidence || []).map(({ id, title, text, reliable, xun }) => ({ id, title, text, reliable, xun })),
    seats: [...new Set(C.matters.flatMap(m => m.claims.map(c => c.talentId)))].map(id => { const t = S.talents.find(x => x.id === id); return t && { id, name: t.name, por: t.por, influence: t.influence ?? 50, stance: persona(t).stance, record: t.councilRecord || null } }).filter(Boolean),
    matters: C.matters.map(m => ({ ...m, claims: m.claims.map(({ truthMen, ...c }) => ({ ...c, basis: c.revealed ? c.basis : { kind: c.basis.kind, source: null } })), responses: INTENT[m.kind].resp.map(r => ({ key: r[0], label: r[1], effect: r[3] })) })) }
}

// ---------- 结算：每旬八步 ----------
function tick() {
  const x = ++S.settledXun, P = S.player, R0 = { ...P.res }, node = curNode()
  for (const w of S.stronghold.wards || []) if (w.fireUntil && w.fireUntil < x) delete w.fireUntil
  P.waste = []
  // ① 产出
  const tan = lvOf('tan'), market = lvOf('market'), smith = lvOf('smith'), craft = lvOf('craft')
  const farms = S.stronghold.fields.filter(f => f.key === 'farm' && f.state === 'built').length + S.stronghold.plots.filter(p => p.key === 'farm').length
  const gardens = S.stronghold.fields.filter(f => f.key === 'caiyuan' && f.state === 'built').length, bt = lvOf('bitang')
  addRes('grain', P.flags.fieldsRaidedXun === x ? 0 : Math.round(farms * farmYield() * mod('grain') * (1 + (bt ? Math.round(5 * g(bt)) / 100 : 0))) + gardens * (seasonOf() === 'winter' ? 20 : 40) + (bt >= 10 ? 100 : 0))
  if (tan) addRes('followers', Math.round(60 * g(tan) / 10) * 10)
  if (market) addRes('coin', Math.round(150 * g(market) * mod('market') / 10) * 10)
  if (mod('wood', 0)) addRes('wood', mod('wood', 0))
  const fk = lvOf('fuku')
  addRes('coin', Math.floor(P.res.followers / 1000 * 80 * (1 + (fk ? Math.round(50 * g(fk) / 10) / 100 : 0))))
  if (smith) { const w = Math.min(P.res.iron, Math.round(30 * g(smith) / 10) * 10); P.res.iron -= w; addRes('weapon', w) }
  const jf = lvOf('jiufang'); if (jf) { const w = Math.min(Math.floor(P.res.grain / 5), Math.round(20 * g(jf) / 10) * 10); P.res.grain -= w * 5; addRes('wine', w) }
  if (craft) { const b = Math.min(P.res.wood, Math.round(20 * g(craft) / 10) * 10); P.res.wood -= b; addRes('bow', b) }
  for (const m of P.mods) if (m.until >= x && m.k) addRes(m.k, m.v)
  // 积累期是冬天，田里不产粮：信众各家凑粮供奉道堂（每百人 45 石，比口粮多一点）。没有这一项，积累期必然断粮、道心掉到个位数（全链路试玩发现）
  addRes('grain', Math.round(P.res.followers / 100 * (P.phase === 'accum' ? 45 : 35)))   // 起事后也有供奉，但不够吃：缺的要靠良田、开仓（试玩：起事后四旬就吃空）
  // ② 消耗
  const soldierRation = S.army.troops.reduce((s, t) => s + troopPower(t).grain, 0)
  const porridge = lvOf('porridge')
  let use = Math.ceil(P.res.followers / 100 * CONST.rationFollower) + soldierRation + (porridge ? Math.round(150 * g(porridge) / 10) * 10 : 0)
  const pay2 = Math.round(S.talents.reduce((s, t) => s + t.salary, 0) * (1 - (fk ? (3 + fk) / 100 : 0)))
  P.res.grain -= use; P.res.coin = Math.max(0, P.res.coin - pay2)
  // ③ 断粮
  if (P.res.grain < 0) { P.res.grain = 0; addRes('daoXin', -10); P.res.followers = Math.floor(P.res.followers * .95); P.res.soldiers = Math.floor(P.res.soldiers * .97); logIt('断粮', '粮草断了，道心 −10，信众流散 5%') }
  // ④ 人口：流民、征兵
  if (node.id >= 2 && node.id <= 6) addRes('followers', Math.round((CONST.refugeeBase + (porridge ? Math.round(100 * g(porridge) / 10) * 10 : 0)) * mod('refugee')))
  const campus = lvOf('campus')
  if (campus && P.conscript !== 'stop') {
    const c = caps(), want = Math.round(80 * g(campus) / 10) * 10 * (P.conscript === 'urgent' ? 1.5 : 1)
    const room = Math.max(0, c.soldiers - P.res.soldiers), n = Math.floor(Math.min(want, room, P.res.followers - 100))
    if (n > 0) { P.res.followers -= n; P.res.soldiers += n; S.army.troops[0].units.daozhong = (S.army.troops[0].units.daozhong || 0) + n }
    if (P.conscript === 'urgent') addRes('daoXin', -1)
  }
  // ⑤ 完成项（实时完成的已在 sweep 处理）；伤兵 2 旬后归队（第二十二节「伤兵」）
  for (const w of (S.army.wounded || []).filter(w => w.backXun <= x)) { const t2 = S.army.troops.find(t => t.id === w.troopId) || S.army.troops[0]; t2.units.daozhong = (t2.units.daozhong || 0) + w.count; P.res.soldiers += w.count; logIt('伤兵', `${w.count} 名伤兵养好伤归队。`) }
  S.army.wounded = (S.army.wounded || []).filter(w => w.backXun > x)
  // ⑥ 自然变化
  const d = P.stats.daoXin; P.stats.daoXin = r1(d + (d > 50 ? -Math.min(2, d - 50) : Math.min(2, 50 - d)) * (S.talents.some(t => t.ref === 'dizi') ? .7 : 1))
  if (porridge) addRes('daoXin', r1(3 * g(porridge)))
  addRes('daoXin', -countOf('shelter'))
  if (P.stats.daoXin < 30) { P.res.followers = Math.floor(P.res.followers * .97) }
  addRes('pressure', r1(mod('pressure') * P.res.followers / 1000 * CONST.pressureCoef[node.id] + P.hidden / 100 * (node.id === 0 ? 1 : 0)))
  for (const t of S.talents) {
    if (t.awayUntil) continue
    const dl = 1 + (t.post !== 'idle' ? 1 : 0) - (t.post === 'idle' && ++t.idleXun > 3 ? 2 : 0) - (P.res.coin < 1 ? 5 : 0) - (t.faith < 50 && P.stats.daoXin < 30 ? 3 : 0)
    t.loyalty = r1(clamp(t.loyalty + dl, 0, 100))
    if (t.loyalty < 15 || (t.loyalty < 30 && rnd() < .2)) { S.talents = S.talents.filter(x => x !== t); logIt('出走', `${t.name}忠诚太低，不辞而别。`); notice('left', `${t.name} 出走`, `${t.name}忠诚只剩 ${t.loyalty}，带着家小走了。`) }
  }
  // ⑦ 讨伐、事件
  moleTick()   // 积累期 · 告密的弟子（军师对抗与告密 第一节）
  powersTick()   // 讨伐改由「郡兵讨伐」动向提前两旬露出来（R-23-60）
  gatherEvidence(); makeCouncil()
  drawEvents()
  const consequences = []
  for (const dd of S.delayed.filter(d => d.xun <= x && !d.done)) { dd.done = true; for (const e of dd.effects) addRes(e.k, e.v); logIt('后果', dd.text); consequences.push(dd.text); if (dd.node) addFruit(dd.node, dd.text) }
  if (consequences.length) notice('delayed', '前因后果', consequences.join('\n'))
  // ⑧ 政令点与每旬计数
  P.stats.policy = Math.min(CONST.policyCap, P.stats.policy + CONST.policyPerXun)
  P.xunUsed = { fushui: 0, hire: 0, persuade: 0, feast: 0, banquet: 0 }
  S.advisor.challengesLeft = 3
  rollCandidates()
  P.history.push({ xun: x, daoXin: P.stats.daoXin, followers: P.res.followers }); P.history = P.history.slice(-10)
  makeReport()
  timelineTick(x)
  // 节点切换
  const nn = nodeOfXun(x)
  if (nn.id !== nodeOfXun(x - 1).id) enterNode(nn)
  if (x >= 48 && P.phase !== 'ending') { P.phase = 'ending'; notice('ending', '中平元年征战录', '十二月改元中平。你的第一幕走到了尽头。') }
  return { from: R0, to: { ...P.res } }
}
const addFruit = (node, t) => { const c = (S.player.chronicle || []).find(x => x.node === node); if (c) (c.fruit ||= []).push(t) }
// 下一个大节点开之前两旬，看全郡合力：黄巾势大、官府被你牵制，官军就晚来；反之早来
const NODE_SENSE = { 3: '朝廷反扑', 4: '官军援长社', 5: '颍川溃散', 6: '广宗被围', 7: '下曲阳失守' }
function timelineTick(x) {
  const P = S.player, A = S.powers?.actors; if (!A) return
  const T = (S.nodeShift ||= {}), done = (S.nodeShiftDone ||= {}), total = Object.values(T).reduce((a, b) => a + b, 0)
  for (const n of nodesNow()) { if (!NODE_SENSE[n.id] || done[n.id] || x !== n.from - 2) continue
    done[n.id] = true
    const bots = (S.bots || []).filter(b => b.alive).length, me = Math.min(3, troopPower(S.army.troops[0]).power / 600)
    const yellow = A.zhang.power * 2 + bots * .5 + me + (P.flags.noHelpFromZhang ? -1 : 0) + (P.flags.toWan ? 1 : 0)
    const gov = A.gov.power * 2 + (S.foeAdv?.fooled ? -2 : 0) + (P.flags.fanTaken ? -1 : 0) + (P.flags.campGov ? 2 : 0) + ((S.powers.ties || {})['gov-gentry'] >= 60 ? 1 : 0)
    const diff = Math.round((yellow - gov) * 10) / 10, d = diff >= 3 && total < 2 ? 1 : diff <= -1.5 && total > -2 ? -1 : 0
    const why = `全郡黄巾合力 ${Math.round(yellow * 10) / 10}（张曼成、郡里的渠帅、你的兵）对官府 ${Math.round(gov * 10) / 10}（郡兵、豪强、你的反间）`
    ;(S.timeline ||= []).push({ node: n.id, delta: d, xun: x, why, sense: NODE_SENSE[n.id] })
    if (!d) { logIt('天下大势', `${NODE_SENSE[n.id]}照史书的日子来。${why}。`); continue }
    T[n.id] = d
    logIt('天下大势', `${NODE_SENSE[n.id]}${d > 0 ? '晚来' : '早来'}一旬。${why}。`)
    notice('timeline', `天下大势：${NODE_SENSE[n.id]}${d > 0 ? '晚来一旬' : '早来一旬'}`, `${why}。大势不改——这一节还是会来，只是${d > 0 ? '你多了一旬喘息' : '你少了一旬准备'}。`)
  }
}
function enterNode(n) {
  botsPurge(n.id)
  const P = S.player
  if (n.id === 1) revolt()
  powersNode(n.id)
  for (const p of S.stronghold.plots) if (p.locked && p.locked <= n.id) p.locked = 0
  const M = MAJOR.find(m => m.node === n.id); if (M) pushEvent(M, 'major')
  notice('node', n.name, null, { nodeId: n.id })
  logIt(n.name, '节点开始。')
  if (n.id === 3 && S.player.res.soldiers >= 1500 && !S.talents.some(t => t.ref === 'zhoucang')) S.rumors = [...(S.rumors || []), 'zhoucang']
  if (n.id === 5 && (P.stats.prestige >= 250 || P.flags.toMountain)) S.rumors = [...(S.rumors || []), 'peiyuanshao']
  // 抉择兑现：选了就有后果（评委体验路线第二节）
  if (n.id >= 4 && P.flags.noHelpFromZhang && !P.flags.zhangCold) { P.flags.zhangCold = true; relAdd('zhang', -30); addFruit(3, '张曼成记下了：郡兵来攻时，你求援他不会来。'); notice('consequence', '张曼成的回信', '你当初不交粮的事，宛城那边记着。往后郡兵来攻，别指望神上使派兵。') }
  if (n.id === 6 && P.flags.toWan) { const lost = Math.round(P.res.soldiers * .15); addRes('soldiers', -lost); addRes('prestige', 15); addFruit(5, `你带兵进了宛城，随赵弘守城，折兵 ${lost}，威望 +15。`); notice('consequence', '宛城守城战', `你听了赵弘的号召进了宛城。朱儁围城，你守西门，折兵 ${lost}。`) }
  if (n.id === 7 && P.flags.toWan) { const lost = Math.round(P.res.soldiers * .25); addRes('soldiers', -lost); addRes('daoXin', -10); addFruit(5, `宛城还是破了（大势不改），你从城里杀出来，又折兵 ${lost}。`); notice('consequence', '宛城破了', `大势没有变：宛城终究被破。你带残部杀出城，又折兵 ${lost}，道心 −10。`) }
  if (n.id === 4) S.world.faction = { campaign: '长社之围', us: 12400, them: 9800, endsAtXun: 32, mine: 0 }
}
function revolt() {
  const P = S.player, chapel = S.stronghold.plots.find(p => p.key === 'chapel')
  const keep = { tan: lvOf('tan'), house: lvOf('house'), farms: S.stronghold.fields.filter(f => f.key === 'farm').length }
  S.stronghold = makeCounty(chapel?.level || 1, keep)
  P.phase = 'revolt'
  const hid = P.hidden; P.hidden = 0
  S.army.troops[0].units.daozhong = (S.army.troops[0].units.daozhong || 0) + hid; P.res.soldiers += hid
  for (const [k, v] of Object.entries({ crossbow: 200, weapon: 300, armor: 50, iron: 100, grain: 1500, coin: 500 })) addRes(k, v)
  P.campPick = true   // 阵营选择（成品审核：二月起义必选）
  logIt('起事', `甲子起事！你率众攻进县城。编伍的 ${hid} 人转为道众，得武库兵器 300、弩 200、甲 50、铁 100。`)
  makeReport()   // 起事后粮、兵都变了，军师的话也要跟着变（试玩发现还写着「粮只够 0 旬」）
}
function startSiege() {
  const allies = liveBots().filter(b => b.allied).length; if (allies) logIt('盟友', `${allies} 路盟友出兵牵制郡兵。`)
  const P = S.player, node = curNode().id, amb = (P.flags.siegeAmbush || 1) * (1 - .08 * allies), power = Math.round(CONST.campaignPower[node] * (.85 + rnd() * .3) * (P.flags.siegeHelp || 1) * (P.flags.siegeBoost || 1) * amb), cd0 = cityDefense(), cd = { ...cd0, terrain: cd0.terrain * (P.flags.siegeTerrain || 1) }
  P.lastCampaignXun = S.settledXun; if (amb < 1) { P.flags.siegeAmbush = 1; logIt('诱敌', '郡兵贪功冒进，一头扎进了你的埋伏。') }
  const plan = P.defensePlan || 'closed'
  if (plan === 'tribute') { const g2 = Math.floor(P.res.grain * .1); P.res.grain -= g2; addRes('prestige', -10); P.stats.pressure = 40; logIt('纳贡', `郡兵来攻，你按预案纳贡粮 ${g2}，官军退去。`); S.world.foes = (S.world.foes || []).filter(f => f.intentId !== P.flags.siegeIntent); return notice('attacked', '官军来攻 · 屈膝纳贡', `郡兵约 ${Math.round(power * 1.2)} 人到了城下。你按预案交出存粮 ${g2}，官军收了粮退去，威望 −10。`) }
  const pm = plan === 'closed' ? 1.2 : plan === 'inner' ? 1.1 : 1 / (cd.terrain * (1 + cd.towerBonus))
  if (plan === 'closed') P.flags.fieldsRaidedXun = S.settledXun + 1
  const foeF = (S.world.foes || []).find(f => f.intentId === P.flags.siegeIntent), menF = foeF ? foeF.men : Math.round(power * 1.2)
  S.world.foes = (S.world.foes || []).filter(f => f !== foeF)
  S.battle = newBattle2('siege', '郡兵讨伐', menF, { foeKind: 'gov', terrain: 'city', defense: cd.terrain * (1 + cd.towerBonus) * pm, troop: S.army.troops.find(t => t.state === 'idle') || S.army.troops[0] })
  notice('attacked', '官军来攻', `郡兵约 ${menF} 人杀到城下。布阵迎战吧。`, { battleId: S.battle.id })
}
function newBattle(kind, foe, opt = {}) {
  const tr = S.army.troops.find(t => t.state === 'idle' || t.state === 'away') || S.army.troops[0], me = troopPower(tr)
  const type = kind === 'siege' ? 'siege' : opt.intent === 'raid' ? 'raid' : opt.site?.kind === 'bandit' ? 'bandit' : 'wubao'
  const ctx = { tr, me, foe, type }
  const segs = kind === 'changshe' ? CHANGSHE.map(c => ({ ...c })) : BATTLE_SEGS[type].map(s => ({ title: s.title, text: s.text, options: s.options, right: segRight(s.rule, ctx) }))
  const acc = advisorAcc()
  for (const s of segs) if (s.right != null) s.advisorPick = rnd() * 100 < acc ? s.right : 1 - s.right
  const L = S.talents.find(t => t.id === tr.leadId)
  return { id: id('b'), kind, troopId: tr.id, seg: 1, segs, choices: [], me: { power: me.power, men: me.men, name: tr.name }, foe, terrain: opt.terrain || 1, site: opt.site || null, intent: opt.intent || null,
    general: L ? { name: L.name, por: L.por, line: pick(['弟兄们，跟我上！', '黄天当立，就在今日！', '稳住，别乱！']) } : null, result: null }
}
// 补充篇 25.2：本段正解按敌情判定（不一定是军师建议的那个）
function segRight(rule, { tr, me, foe }) {
  const people = [tr.leadId, tr.viceId, ...(tr.officers || [])].map(id => S.talents.find(t => t.id === id)).filter(Boolean)
  const trait = k => Math.max(0, ...S.talents.map(t => (t.traits.find(x => x.key === k) || {}).now || 0))
  switch (rule) {
    case 'a': return 0
    case 'b': return 1
    case 'men300': return me.men >= 300 ? 0 : 1
    case 'bow200': return (tr.units.gong || 0) >= 200 ? 0 : 1
    case 'engine': return (S.player.res.ladder || 0) > 0 ? 0 : 1
    case 'talk50': return lvOf('keshe') || trait('游说') >= 50 ? 0 : 1
    case 'path40': return people.some(t => t.traits.some(x => (x.key === '识途' || x.key === '山路') && x.now >= 40)) ? 0 : 1
    case 'war70': return people.some(t => t.stats[1] >= 70) ? 0 : 1
    case 'plan': return (S.player.defensePlan || 'closed') === 'sortie' ? 1 : 0
    case 'gate5': return lvOf('gate') >= 5 ? 0 : 1
    case 'over12': return me.power > foe.power * 1.2 ? 0 : 1
  }
  return rnd() < .5 ? 0 : 1
}
function resolveBattle(b) {
  const P = S.player, tr = S.army.troops.find(t => t.id === b.troopId) || S.army.troops[0]
  let win, lossPct, text
  if (b.kind === 'changshe') {
    const [take, camp, watch, fire, cav] = b.choices, campFlag = P.flags.camp || 'grass'
    const goodCamp = campFlag !== 'grass' || camp === 1, guarded = watch === 0
    const odds = Math.min(.6, .2 + b.me.power / 30000 * .5 + (S.talents.some(t => t.ref === 'zhoucang' && t.post === 'officer') ? .1 : 0))
    let tier
    if (goodCamp && guarded && fire === 2 && rnd() < odds) tier = 'rewrite'
    else if (goodCamp && guarded && fire !== 2) tier = 'retreat'
    else tier = 'defeat'
    lossPct = tier === 'rewrite' ? .1 : tier === 'retreat' ? (fire === 0 ? .3 : .2) : (fire === 2 ? .7 : .6)
    win = tier !== 'defeat'
    if (tier === 'defeat') addRes('daoXin', -12)
    if (cav === 0) addRes('prestige', 20)
    P.flags.changshe = tier
    text = { rewrite: '改写历史：长社未破，波才保全！', retreat: '全身而退：照史实撤走，威望不降。', defeat: '照史实大败：火借风势，营寨尽毁。' }[tier]
  } else {
    let ratio = b.me.power / Math.max(1, b.foe.power) * (b.kind === 'siege' ? b.terrain : 1 / (b.site?.walls || 1) / (b.site?.terrain || 1))
    b.choices.forEach((c, k) => { ratio *= c === b.segs[k].right ? 1.15 : .85 })
    win = ratio >= 1.1; b.draw = !win && ratio >= .9
    lossPct = win ? Math.min(.35, b.foe.men * .25 / Math.max(1, ratio) / Math.max(1, b.me.men)) : b.draw ? .15 : .35
    text = win ? '得胜' : b.draw ? '僵持：双方各折损一成半，退兵' : '失利'
    if (b.kind === 'siege' && b.draw) text = '僵持：官军暂退'
  }
  const lost = Math.floor(b.me.men * lossPct), wounded = Math.floor(lost / 2), saved = Math.floor(wounded * (lvOf('hospital') ? .3 + .04 * (lvOf('hospital') - 1) : 0))
  shrink(tr, lost); P.res.soldiers = Math.max(0, P.res.soldiers - lost)
  if (saved) (S.army.wounded ||= []).push({ count: saved, backXun: S.settledXun + 2, troopId: tr.id })
  const loot = {}
  if (b.kind === 'siege') { if (win) { P.stats.pressure = 40; addRes('prestige', 15) } else { const sz = lvOf('shanzhai'), keep = sz >= 10 ? 1000 : 0, lossR = .2 * (1 - (sz ? (10 + 4 * (sz - 1)) / 100 : 0)); addRes('pressure', -15); addRes('grain', -Math.floor(Math.max(0, P.res.grain - keep) * lossR)); burnWards(sz >= 5 ? 1 : 2) } }
  else if (b.kind === 'normal' && win) {
    const s = b.site
    if (b.intent === 'raid') Object.assign(loot, { grain: 900, coin: 150, wood: 50 }), addRes('pressure', 3)
    else Object.assign(loot, { grain: 300, coin: 100, wood: s?.kind === 'wubao' ? 300 : 0, iron: s?.kind === 'wubao' ? 100 : 0 })
    for (const [k, v] of Object.entries(loot)) addRes(k, v)
    addRes('prestige', 8)
    if (s && rnd() < .3) { const c = genTalent(2 + (rnd() < .3 ? 1 : 0), pick(['武艺', '统兵'])); c.loyalty = 35; S.captives.push(c); loot.captive = c.name }
  } else if (b.kind === 'normal') addRes('prestige', -5)
  tr.wins = (tr.wins || 0) + (win ? 1 : 0); if (!win && !b.draw && lossPct > .5) tr.wins = tr.wins >= 8 ? 3 : 0
  tr.veteran = tr.wins >= 8 ? 2 : tr.wins >= 3 ? 1 : 0; tr.state = 'idle'
  b.result = { win, text, lost: lost - saved, saved, loot }
  logIt(b.kind === 'siege' ? '守城' : b.kind === 'changshe' ? '长社' : '征战', `${text}。折损 ${lost - saved} 人${saved ? `（伤兵营救回 ${saved}）` : ''}。`)
  if (b.kind !== 'changshe' && win && S.talents.every(t => t.ref !== 'zhoucang') && P.res.soldiers >= 1500 && curNode().id >= 3) S.rumors = [...new Set([...(S.rumors || []), 'zhoucang'])]
}
function shrink(tr, n) { let left = n; for (const k of ['daozhong', 'daodun', 'maoji', 'gong', 'nu', 'lishi', 'jiashi']) { const c = Math.min(left, tr.units[k] || 0); tr.units[k] = (tr.units[k] || 0) - c; left -= c; if (!left) break } }

// ---------- 事件 ----------
function pushEvent(card, kind = 'small') {
  const t = now(), x = S.settledXun
  S.events.push({ id: id('e'), cardId: card.id, kind, title: card.title, time: `${curNode().month || ''}${['上', '中', '下'][x % 3]}旬`, body: card.body, history: card.history || null, advisor: card.advisor, art: pick(['e1', 'e2', 'e3', 'e4', 'e5', 'e6']),
    advisorPick: card.history_option ?? card.advisorPick ?? (card.defaultOption >= 0 ? card.defaultOption : 0), options: card.options.map(o => ({ label: o.label, text: o.text, icons: o.effects.map(e => ({ k: e.k, up: e.v > 0 })) })),
    defaultOption: card.history_option ?? Math.max(0, card.defaultOption ?? 0), expireAt: kind === 'major' ? t + 12 * 3600e3 : t + 3 * XUN, card,
    scene: SCENES[card.id] ? makeScene(card.id, rnd, sceneCtx()) : null })   // 事件场面：到现场问人、看人再拍板
  S.firedCards.push(card.id)
}
function drawEvents() {
  const P = S.player, x = S.settledXun, node = curNode().id
  const smalls = S.events.filter(e => e.kind === 'small').length
  if (node === 0 && P.stats.pressure >= 40 && !S.firedCards.includes('积1')) return pushEvent(EVENTS.find(e => e.id === '积1'))
  if (smalls >= 3) return
  if (node === 0 && x % 2) return
  const pool = EVENTS.filter(e => (e.phase === (node === 0 ? 'accum' : node) || e.nodes?.includes(node)) && !S.firedCards.includes(e.id) && e.options?.length > 1)
  if (pool.length) pushEvent(pool[Math.floor(rnd() * pool.length)])
}
const sceneCtx = () => { const a = S.talents.find(t => t.post === 'advisor'), P = S.player; return { adv: a && { name: a.name, por: a.por || TALENTS.find(x => x.ref === a.ref)?.por }, grainXun: Math.floor(P.res.grain / Math.max(1, Math.ceil(P.res.followers / 100 * 40) + 1)), lie: rnd() * 100 > advisorAcc(), mole: S.mole } }
function decide(ev, opt) {
  const nOpt = ev.card.options.length, sc = ev.scene ? resolveScene(ev.scene, opt, nOpt) : null
  const o = opt < nOpt ? ev.card.options[opt] : { label: sc.label, text: (sceneView(ev.scene, nOpt).extra.find(x => x.option === opt) || {}).text || '', effects: sc.effects.map(([k, v]) => ({ k, v })), flag: sc.flag }, P = S.player
  if (ev.cardId === '积5') moleDecide(ev, opt, nOpt)
  if (sc) for (const [x, t, eff] of sc.later) { if (!x) { for (const [k, v] of eff) addRes(k, v); logIt('后果', t) } else S.delayed.push({ xun: S.settledXun + x, text: `因你在${ev.time}${o.label}：${t}`, effects: eff.map(([k, v]) => ({ k, v })), done: false }) }
  for (const e of o.effects) if (!(ev.cardId === '积5' && opt === 2)) addRes(e.k, e.v)   // 「不管」的后果改由告密线到期兑现，不在这里先扣
  if (o.delayed?.afterXun) S.delayed.push({ xun: S.settledXun + o.delayed.afterXun, text: `因你在${ev.time}${o.label}：${o.delayed.text}`, effects: o.delayed.effects, node: ev.card.node, done: false })
  if (o.grant && !S.talents.some(t => t.ref === o.grant)) addTalent(o.grant, 'idle', { loyalty: 35 })
  if (o.flag) { const [k, v] = o.flag.split(':'); P.flags[k] = v ?? true }
  if (ev.kind === 'major') { const h = ev.card.history_option ?? 0; (P.chronicle ||= []).push({ node: ev.card.node, title: ev.title, hist: ev.card.options[h]?.label || '', mine: o.label, branch: opt !== h, note: ev.card.history || '', xun: S.settledXun, fruit: [`${opt !== h ? '支流改了' : '照史书走'}：${o.text}`] }) }   // 史书：墨字是史实选项，朱笔是你的
  S.events = S.events.filter(e => e !== ev)
  logIt('抉择', `${ev.title}：${o.label}`)
  if (ev.card.campaign === 'changshe') notice('campaign', '长社之围', '波才在长社城下等你。去「郡图」点「赴援长社」，在长社城下真打一仗。')
}

// ---------- 军师 ----------
function makeReport() {
  const P = S.player, acc = advisorAcc(), a = S.talents.find(t => t.post === 'advisor'), node = curNode()
  const grainXun = Math.floor(P.res.grain / Math.max(1, Math.ceil(P.res.followers / 100 * 40) + 1))
  // 第一次误判固定在 ① 第二旬（评委体验路线 ★C）：评委第一次升帐就有机会抓到；之后按军师准确度
  const firstLie = node.id === 1 && S.settledXun - node.from + 1 === 2
  const planted = !!S.advisor.planted; S.advisor.planted = false   // 郡府军师收买了你身边的人
  const firstXun = node.id === 1 && S.settledXun === node.from
  const lie = !firstXun && (planted || firstLie || rnd() * 100 > acc); if (firstLie) S.advisor.firstLieDone = true
  const officers = Math.round((CONST.campaignPower[node.id] || 400) * 2 * (lie ? .5 : 1))
  const pred = P.stats.pressure >= 55 ? '下旬郡兵来攻' : node.id >= 3 ? '三旬内官军出城清剿' : '十日内无官军来攻'
  const prev = S.advisor.report
  if (prev && prev.xun !== S.settledXun) { S.advisor.record.push((prev.originalLie ?? prev.lie) ? '错' : '中'); S.advisor.record = S.advisor.record.slice(-5); S.advisor.recordInfo = [...(S.advisor.recordInfo || []), { xun: prev.xun, ok: !(prev.originalLie ?? prev.lie), said: prev.situation, truth: prev.truth, by: prev.by }].slice(-5) }   // 战绩牌按真相记（R-22-21）：上一份汇报说没说假话
  S.advisor.report = { xun: S.settledXun, situation: `信众 ${P.res.followers.toLocaleString('en-US')}，道心 ${Math.round(P.stats.daoXin)}；${lie ? '邻县官军不足为虑' : `邻县官军约 ${officers} 人`}。`, suggestion: grainXun < 4 ? '粮只够几旬了，先征粮或开仓。' : P.stats.daoXin < 45 ? '道心在降，施粥或行符水。' : node.id >= 4 && P.ritualNode !== node.id ? '大战在即，宜祭天鼓舞人心。' : '工匠队空着，排上建造。',
    prediction: pred, confidence: lie ? Math.min(95, acc + 15) : acc, lie, originalLie: lie, truth: `邻县官军实约 ${Math.round((CONST.campaignPower[node.id] || 400) * 2)} 人`, by: a?.name || '无' }
  const noArmy = P.phase === 'accum' ? (P.hidden || 0) < 50 && S.settledXun >= 4 : P.res.soldiers < 50 && !lvOf('campus')   // 手里没兵要早点说（试玩：照引导玩到 ② 一个兵都没有）
  if (noArmy) { S.advisor.headline = P.phase === 'accum' ? `暗中编伍才 ${P.hidden || 0} 人，起事那天手里没兵。去道坛「暗中编伍」。` : '城里还没有校场，招不了兵。郡兵来了拿什么守？'; return }
  S.advisor.headline = grainXun < 4 ? `粮只够 ${grainXun} 旬了。` : P.stats.pressure >= 50 ? '官军在附近活动，追剿在涨。' : S.talents.some(t => t.post === 'idle') ? '有人闲着，可以安排岗位。' : '一切如常，可再排建造。'
}
function anomalies() {
  const P = S.player, out = []
  if (P.stats.pressure >= 25 && S.stronghold.kind === 'county') out.push({ id: 'scout', kind: 'scout', event: true })
  if (P.stats.pressure >= 50) out.push({ id: 'beacon', kind: 'beacon' })
  if (P.stats.pressure >= 70 && S.stronghold.kind === 'county') out.push({ id: 'guard', kind: 'guard' })
  if (P.stats.daoXin < 45 || S.advisor.report?.lie) out.push({ id: 'unrest', kind: 'unrest', event: true })
  if (lvOf('porridge') && P.res.grain < 1500) out.push({ id: 'queue', kind: 'queue', event: true })
  if (P.stats.daoXin >= 70) out.push({ id: 'kneel', kind: 'kneel' })
  if (P.res.grain > caps().grain * .6) out.push({ id: 'sacks', kind: 'sacks' })
  return out
}

// ---------- 实时完成项（sweeper） ----------
function sweep() {
  const t = now(), P = S.player
  for (const p of [...S.stronghold.plots, ...S.stronghold.fields]) if (p.dueAt && p.dueAt <= t) {
    if (p.state === 'demolishing') { p.state = 'empty'; addRes('wood', 150); logIt('拆屋', '拆了一处旧屋，得木石 150。') }
    else { p.state = 'built'; p.level = p.toLevel; logIt('完工', `${B[p.key].name}${p.level > 1 ? '升到 ' + p.level + ' 级' : '建成'}。`); P.done = [...(P.done || []), { plotId: p.id, key: p.key, level: p.level }]
      if (p.key === 'tan' && p.level >= 2 && !S.talents.some(x => x.ref === 'jijiu')) S.rumors = [...new Set([...(S.rumors || []), 'jijiu'])] }
    p.dueAt = null; p.toLevel = null
  }
  for (const s of S.army.slots.slice()) if (s.dueAt <= t) { const tr = S.army.troops[0]; tr.units[s.unit] = (tr.units[s.unit] || 0) + s.count; S.army.slots = S.army.slots.filter(x => x !== s); logIt('练兵', `${s.count} 人换装为${U[s.unit].name}。`) }
  for (const tl of S.talents) if (tl.awayUntil && tl.awayUntil <= t) {
    const job = tl.awayJob; tl.awayUntil = null; tl.post = 'idle'; tl.awayJob = null
    if (job?.wasAdvisor) { tl.post = 'advisor'; for (const it of S.powers?.intents || []) it.intel = intelLevel(); S.council = null }
    if (job?.kind === 'sermon') { const n = Math.round(150 * (1 + lvOf('jingtang') * .2)); addRes('followers', n); addRes('pressure', lvOf('jingtang') >= 10 ? 0 : 2); logIt('布道', `${tl.name}布道归来，带回信众 ${n}。`) }
    if (job?.kind === 'search') { const odds = STAR_ODDS.find(([lim]) => S.player.stats.prestige < lim)[1]; let star = 1 + (rnd() * 100 < odds[1] * 2 ? 1 : 0) + (rnd() * 100 < odds[2] * 2 ? 1 : 0); const c = genTalent(Math.min(4, star), job.trait); c.loyalty = 70; c.expireXun = S.settledXun + 2; c.fromSearch = true; S.candidates.unshift(c); logIt('寻访', `${tl.name}寻访归来，带回一名${job.trait}之士：${c.name}（${star} 星）。`); notice('search', '寻访归来', `${tl.name}带回了 ${c.name}（${'★'.repeat(star)}，${job.trait}），在投奔名单里。`) }
  }
  if (S.battle?.v === 2 && t - S.battle.at > XUN) { const b = S.battle; if (b.stage === 'prep') battlePrep(b, b.advice.formation, b.advice.tactic); if (S.battle === b && b.stage === 'choice') battleDecide(b, b.pending.advisorPick); logIt('代战', '你不在，军师按自己的主意布阵、临阵。') }
  for (const m of S.world.marches.slice()) if (m.arriveAt <= t && !S.battle) {
    S.world.marches = S.world.marches.filter(x => x !== m)
    const s = S.world.sites.find(x => x.id === m.siteId), tr = S.army.troops.find(x => x.id === m.troopId)
    if (m.intent === 'campaign') { S.battle = newBattle('changshe', { name: '皇甫嵩部', power: 30000, men: 40000 }, { site: s, intent: 'campaign' }); S.world.faction && (S.world.faction.mine += troopPower(tr).power); S.battle.troopId = tr.id; S.battle.me = { power: troopPower(tr).power, men: troopPower(tr).men, name: tr.name } }
    else if (m.intent === 'intercept') {
      const f = (S.world.foes || []).find(x => x.id === m.foeId), eta = f && foeEtaAt(f, m.hex)
      if (!f || eta == null || eta < m.arriveAt) { tr.state = 'idle'; logIt('截击', '赶到时郡兵已经过去了，扑了个空。'); notice('delayed', '截击扑空', '赶到时郡兵已经过去了。'); continue }
      S.battle = newBattle2('intercept', '郡兵', f.men, { foeKind: 'gov', terrain: TER(m.hex), ambush: ['g', 'h', 'm'].includes(TER(m.hex)), troop: tr }); S.battle.intentId = f.intentId
    }
    else { const share = { village: .6, wubao: .7, bandit: .5, player: .8, city: .8 }[s.kind] || .7; S.battle = newBattle2('normal', s.name, Math.max(80, Math.round((s.garrison || 400) * share)), { foeKind: s.kind === 'village' ? 'village' : s.kind === 'wubao' ? 'wubao' : s.kind === 'bandit' ? 'bandit' : 'gov', site: s, intent: m.intent, terrain: s.kind === 'bandit' ? 'm' : TER(hexAt(s.x, s.y)), troop: tr, scouted: s.scouted, owner: s.owner, foeDef: (s.walls || 1) * (s.terrain || 1) }) }
  }
  for (const e of S.events.slice()) if (e.expireAt <= t) { decide(e, e.defaultOption); logIt('代选', `「${e.title}」超时，按默认选项处理。`) }
}
function notice(kind, title, text, extra = {}) { S.player.notices.push({ id: id('n'), kind, title, text, xun: S.settledXun, ...extra }) }

// ---------- 同步：先补完成项，再补结算 ----------
export function resolve() {
  if (!S) return
  sweep()
  const target = Math.min(48, xunOf(now()))
  let summary = null
  const gap = target - S.settledXun
  while (S.settledXun < target) { const r = tick(); summary = summary || { from: r.from }; summary.to = r.to; sweep() }
  if (gap >= 2 && summary) notice('offline', `离开期间（${gap} 旬）`, null, { delta: Object.fromEntries(RES.map(k => [k, (summary.to[k] || 0) - (summary.from[k] || 0)])) })
}

// ---------- 读模型 ----------
function readModel() {
  const P = S.player, c = caps(), x = S.settledXun, node = curNode()
  const stronghold = { ...S.stronghold, hubLevel: hubLevel(), fuCap: fuCap(), defense: cityDefense(), craftsmen: { total: c.craftsmen, busy: [...S.stronghold.plots, ...S.stronghold.fields].filter(p => p.dueAt).length },
    bubbles: S.stronghold.plots.filter(p => p.state === 'built' && ['tan', 'market', 'granary', 'house'].includes(p.key)).map(p => ({ plotId: p.id, kind: { tan: 'followers', market: 'coin', granary: 'grain', house: 'followers' }[p.key], text: p.key === 'tan' ? `+${Math.round(60 * g(p.level) / 10) * 10}` : p.key === 'market' ? `+${Math.round(150 * g(p.level) / 10) * 10}` : '' })).filter(b => b.text),
    done: P.done || [], anomalies: anomalies() }
  P.done = []
  const army = { formations: FORMATIONS.map(({ atk, def, ...f }) => f), tactics: TACTICS, troops: S.army.troops.map(t => ({ ...t, ...troopPower(t), lineupView: lineupView(t) })), stock: Object.fromEntries(['weapon', 'bow', 'crossbow', 'armor', 'iron'].map(k => [k, P.res[k]])), slots: S.army.slots, slotCap: c.slotCap, slotCount: c.slots, drill: S.army.drill, drillCap: Math.floor((lvOf('campus') + 1) / 2), conscript: P.conscript, troopCap: c.troops, wounded: S.army.wounded || [] }
  return {
    player: { name: P.name, origin: P.origin, site: P.site || 'xialu', phase: P.phase, rank: rank(), res: P.res, stats: P.stats, caps: c, hidden: P.hidden, flags: P.flags, history: P.history, chronicle: P.chronicle || [], timeline: S.timeline || [], campPick: !!P.campPick, mole: S.mole?.set && !S.mole.caught && !P.flags.confessed && P.phase === 'accum' ? { clues: (S.evidence || []).filter(e => e.kind === 'mole').map(e => e.text) } : null, moleDone: S.mole?.reported ? 'reported' : S.mole?.caught ? 'caught' : null, ranks: ranks(), rankInfo: rankInfo(), prophecy: Math.min(16, Math.floor(x / 3)), conscript: P.conscript, defensePlan: P.defensePlan || 'closed', guide: P.guide, notices: P.notices, waste: P.waste,
      actionsLeft: { fushui: 3 - P.xunUsed.fushui + (lvOf('tan') >= 10 ? 1 : 0), ritual: P.ritualNode === node.id ? 0 : 1, hire: lvOf('market') >= 3 ? 1 - P.xunUsed.hire : 0, persuade: 1 - P.xunUsed.persuade }, ending: S.ending, endingOptions: P.phase === 'ending' ? endingOptions() : null, demoSpeed: S.speed || 1, grainXun: Math.floor(P.res.grain / Math.max(1, Math.ceil(P.res.followers / 100 * 40) + army.troops.reduce((s, t) => s + t.grain, 0))) },
    stronghold, army,
    talent: { roster: S.talents, candidates: S.candidates, captives: S.captives, rumors: S.rumors || [], namedCap: { 乡帅: 1, 渠帅: 2, 小方: 3, 大方: 4 }[rank()] },
    events: { pending: S.events.map(({ card, scene, ...e }) => ({ ...e, scene: scene ? sceneView(scene, card.options.length) : null })), smallCount: S.events.filter(e => e.kind === 'small').length },
    advisor: { headline: S.advisor.headline, report: S.advisor.report && { ...S.advisor.report, lie: undefined, originalLie: undefined, truth: undefined, label: Math.round(S.advisor.report.confidence / 10) + ' 成' }, record: S.advisor.record, recordInfo: S.advisor.recordInfo || [], challengesLeft: S.advisor.challengesLeft, challenges: S.advisor.challenges || [], by: S.advisor.report?.by, accuracy: advisorAcc() },
    powers: powersView(),
    world: { sites: S.world.sites.map(s => ({ ...s, power: s.kind === 'home' ? null : foePower(s) })), marches: S.world.marches, faction: S.world.faction, foes: (S.world.foes || []).map(f => ({ ...f, seen: lvOf('fengsui') > 0 || (S.world.scoutedFoes || []).includes(f.id) || f.route.indexOf(hexAt(S.world.sites[0].x, S.world.sites[0].y)) - f.route.indexOf(foeHexAt(f, now())) <= 8 })) },
    council: councilView(), siege: S.siege || null,
    battle: S.battle && (S.battle.v === 2 ? { ...S.battle, pending: S.battle.pending && (({ right, ambushReal, ...q }) => q)(S.battle.pending), wind: undefined } : { ...S.battle, segs: S.battle.segs.map(({ right, ...s }) => s) }),
    lastBattle: S.lastBattle?.v === 2 ? S.lastBattle : null,
    log: S.log.slice(0, 40),
  }
}
function endingOptions() {
  const P = S.player, f = P.flags
  const ok = { zhaoan: !!f.surrender || (P.stats.pressure >= 80 && P.stats.prestige >= 300), heishan: !!f.breakout || (P.res.followers >= 7000 && P.stats.daoXin >= 50 && !!f.savedGuangzong), luocao: !!f.toMountain || P.res.soldiers >= 1000, liucuan: true }
  // 开路原因（后端评估 ★H）：写明是哪一步抉择让这条路开了 / 没开
  const fl = P.res.followers, why = {
    zhaoan: f.surrender ? '因你 ⑦ 开城投降，郡府许你招安' : ok.zhaoan ? `追剿 ${Math.round(P.stats.pressure)}、威望 ${Math.round(P.stats.prestige)}：郡府宁愿招你也不想再打` : `要 ⑦ 开城投降，或追剿 ≥ 80 且威望 ≥ 300（现在 ${Math.round(P.stats.pressure)} / ${Math.round(P.stats.prestige)}）`,
    heishan: f.breakout ? '因你 ⑦ 突围北上，太行山的余部肯收你' : ok.heishan ? '因你 ⑥ 北援广宗，张燕认你' : `要 ⑦ 突围北上，或 ⑥ 北援广宗且信众 ≥ 7000、道心 ≥ 50${f.savedGuangzong ? `（现在信众 ${fl}、道心 ${Math.round(P.stats.daoXin)}）` : '（你 ⑥ 没北援）'}`,
    luocao: f.toMountain ? '因你 ⑤ 弃城入山，山里早有落脚处' : ok.luocao ? `你手里还有 ${P.res.soldiers} 兵，山里的寨子容得下` : `要 ⑤ 弃城入山，或兵员 ≥ 1000（现在 ${P.res.soldiers}）`,
    liucuan: '这条路谁都能走' }
  return ENDINGS.map(e => ({ ...e, ok: ok[e.key], why: why[e.key] }))
}
function envelope(data = null, ok = true, reason = null) {
  const x = S.settledXun, node = curNode()
  return { ok, stateVersion: ++S.version, xunIndex: x, serverNow: now(), nextXunAt: S.startsAt + (x + 1) * XUN, node: { id: node.id, name: node.name, month: node.month }, xunInNode: x - node.from + 1, configVer: makeConfig().version, seasonId: 1, countyId: 1, demo: { speed: S.speed }, data, reason, patch: readModel() }
}

// ---------- 命令 ----------
const H = {
  'auth.login': ({ name, origin, site }) => { if (origin && origin !== 'taiping') return [null, R('ORIGIN', '这个出身还没开放')]; if (site && !START_SITES.some(s => s.key === site)) return [null, R('SITE', '没有这处地方')]; freshPlayer(name || '张牛角', site); return [{ token: 'local' }] },
  'state.get': () => [null], 'talent.list': () => [null], 'map.county': () => [null], 'world.faction': () => [S.world.faction], 'log.list': () => [S.log], 'advisor.report': () => [readModel().advisor.report],
  'build.create': p => { const q = buildQuote(p); if (!q.can) return [null, q.reason]; const pl = findPlot(p.plotId); payBuild(q); const first = !S.player.guide?.done && S.player.guide?.step <= 3; Object.assign(pl, { state: 'building', key: q.key, level: 0, toLevel: 1, dueAt: now() + (first ? 20e3 : realMin(q.min)) }); return [q] },   // 新手引导里的第一座建筑 20 秒建好，不让新玩家干等
  'build.upgrade': p => { const q = buildQuote(p); if (!q.can) return [null, q.reason]; const pl = findPlot(p.plotId); payBuild(q); Object.assign(pl, { toLevel: q.level, dueAt: now() + realMin(q.min) }); return [q] },
  'build.cancel': ({ plotId }) => { const pl = findPlot(plotId); if (!pl?.dueAt) return [null, R('NO', '没有在施工')]; const c = B[pl.key].levels[pl.toLevel - 1].cost; for (const k of ['coin', 'grain', 'wood']) addRes(k, Math.floor(c[k] * .8)); if (pl.state === 'building') Object.assign(pl, { state: 'empty', key: null }); Object.assign(pl, { dueAt: null, toLevel: null }); return [{ refund: .8 }] },
  'build.demolish': ({ plotId }) => { const pl = findPlot(plotId); if (!pl) return [null, R('NO_PLOT', '地块不存在')]; if (pl.state === 'ruin') { const q = buildQuote({ plotId }); if (!q.can) return [null, q.reason]; S.player.stats.policy -= 1; Object.assign(pl, { state: 'demolishing', dueAt: now() + realMin(5) }); return [q] } if (!pl.key || B[pl.key].hub) return [null, R('NO', '不能拆')]; pt(1); addRes('wood', Math.floor((B[pl.key].levels[pl.level - 1].cost?.wood || 0) * .5)); Object.assign(pl, { state: 'empty', key: null, level: 0, stewardId: null }); return [{}] },
  'action.fushui': () => { const P = S.player, left = 3 - P.xunUsed.fushui + (lvOf('tan') >= 10 ? 1 : 0); if (!lvOf('tan') && S.stronghold.kind === 'county') return [null, R('TAN', '先有太平道坛')]; if (left <= 0) return [null, R('TIMES', '本旬符水次数用完了')]; if (P.res.grain < 200) return [null, R('RES', '粮不够 200')]; pt(1); P.res.grain -= 200; P.xunUsed.fushui++; const half = P.xunUsed.fushui === 3 ? .5 : 1; addRes('followers', Math.round(100 * half)); addRes('daoXin', 2 * half); return [{ followers: Math.round(100 * half), daoXin: 2 * half }] },
  'action.sermon': ({ talentId }) => { const t = S.talents.find(x => x.id === talentId); if (!t || t.awayUntil) return [null, R('BUSY', '这个人不在')]; pt(2); Object.assign(t, { post: 'away', awayUntil: now() + XUN, awayJob: { kind: 'sermon', wasAdvisor: t.post === 'advisor' } }); if (t.awayJob.wasAdvisor) { for (const it of S.powers?.intents || []) it.intel = 'rumor'; S.council = null } return [{ awayUntil: t.awayUntil }] },
  'action.ritual': () => { const P = S.player, node = curNode().id; if (node === 0) return [null, R('NODE', '起事后才能祭天')]; if (P.ritualNode === node) return [null, R('TIMES', '本节点已经祭过天')]; if (P.res.coin < 500) return [null, R('RES', '钱帛不够 500')]; pt(3); P.res.coin -= 500; P.ritualNode = node; const bonus = S.talents.some(t => t.ref === 'jijiu' && t.post !== 'away') ? 5 : 0; P.stats.daoXin = Math.max(P.stats.daoXin, 70 + bonus); return [{ daoXin: P.stats.daoXin }] },
  'action.hide': ({ count }) => { const P = S.player, c = caps(), max = Math.min(Math.floor(P.res.followers * .05), c.hidden - P.hidden); if (S.stronghold.kind !== 'chapel') return [null, R('PHASE', '只有积累期能暗中编伍')]; if (!c.hidden) return [null, R('PIT', '先建藏兵窖')]; const n = Math.max(0, Math.min(count || max, max)); if (!n) return [null, R('CAP', '本旬编伍到上限了')]; pt(1); P.hidden += n; return [{ hidden: P.hidden }] },
  'action.raid': ({ troopId, siteId }) => H.march({ troopId, siteId, intent: 'raid' }),
  'army.conscript': ({ mode }) => { S.player.conscript = mode; return [{ mode }] },
  'army.refit': ({ from, to, count }) => { const tr = S.army.troops[0]; if (to === 'daozhong') { const n = Math.min(count, tr.units[from] || 0); tr.units[from] -= n; tr.units.daozhong = (tr.units.daozhong || 0) + n; for (const [k, v] of Object.entries(U[from].cost || {})) if (k !== 'coin' && k !== 'grain') addRes(k, Math.floor(v * n / 100 * .8)); return [{ back: n }] } const q = refitQuote({ from, to, count }); if (!q.can) return [null, q.reason]; const n = Math.floor(count / 10) * 10; pt(1); pay(q.cost); tr.units[from] -= n; S.army.slots.push({ id: id('s'), unit: to, count: n, dueAt: now() + q.xun * XUN }); return [q] },
  'army.drill': ({ unit }) => { const cur = S.army.drill[unit] || 1, cap = Math.floor((lvOf('campus') + 1) / 2); if (cur >= cap) return [null, R('CAP', `操练上限 ${cap} 级（看校场等级）`)]; const cost = 100 * cur; if (S.player.res.coin < cost) return [null, R('RES', `钱帛不够 ${cost}`)]; pt(1); S.player.res.coin -= cost; S.army.drill[unit] = cur + 1; return [{ level: cur + 1 }] },
  'army.formation': ({ troopId, leadId, viceId, officers, name }) => { let tr = S.army.troops.find(t => t.id === troopId); if (!tr) { if (S.army.troops.length >= caps().troops) return [null, R('CAP', `部队数上限 ${caps().troops} 支`)]; tr = { id: id('t'), name: name || '新军', org: '小帅部', leadId: null, viceId: null, officers: [null], units: {}, veteran: 0, morale: 55, state: 'idle' }; S.army.troops.push(tr) } if (leadId !== undefined) tr.leadId = leadId; if (viceId !== undefined) tr.viceId = viceId; if (officers) tr.officers = officers; return [{ troopId: tr.id }] },
  'army.transfer': ({ fromId, toId, unit, count }) => { const a = S.army.troops.find(t => t.id === fromId), b = S.army.troops.find(t => t.id === toId); const n = Math.min(count, a.units[unit] || 0); a.units[unit] -= n; b.units[unit] = (b.units[unit] || 0) + n; return [{}] },
  march: ({ troopId, siteId, intent, sneak, foeId }) => { const q = marchQuote2({ troopId, siteId, intent, sneak, foeId }); if (!q.can) return [null, q.reason]; pt(2); const tr = S.army.troops.find(t => t.id === troopId); tr.state = 'away'; addRes('grain', -q.grain); S.world.marches.push({ id: id('m'), troopId, siteId: siteId || null, foeId: foeId || null, hex: q.hex ?? q.route[q.route.length - 1], intent, route: q.route, departAt: now(), arriveAt: now() + q.xun * XUN }); return [q] },
  'talent.recruit': ({ candidateId }) => { const c = S.candidates.find(x => x.id === candidateId); if (!c) return [null, R('GONE', '这个人已经走了')]; if (S.talents.length >= caps().roster) return [null, R('ROSTER', `名册已满（${caps().roster} 人）`)]; if (S.player.res.coin < c.fee) return [null, R('RES', `安家费差 ${c.fee - S.player.res.coin}`)]; pt(1); S.player.res.coin -= c.fee; S.candidates = S.candidates.filter(x => x !== c); S.talents.push({ ...c, loyalty: c.fromSearch ? 70 : 65 }); logIt('招募', `${c.name}来投。`); return [{ name: c.name }] },
  'talent.rumor': ({ ref }) => { if (!(S.rumors || []).includes(ref)) return [null, R('NO', '没有这个传闻')]; if (S.talents.filter(t => t.named).length >= { 乡帅: 1, 渠帅: 2, 小方: 3, 大方: 4 }[rank()]) return [null, R('NAMED', '渠帅品级不够，收不了更多有名有姓的人')]; pt(2); S.rumors = S.rumors.filter(r => r !== ref); addTalent(ref, 'idle', { loyalty: 70 }); return [{ ref }] },
  'talent.assign': ({ talentId, post, ref }) => { const t = S.talents.find(x => x.id === talentId); if (!t) return [null, R('NO', '没有这个人')]; if (t.lockUntilXun > S.settledXun) return [null, R('LOCK', '刚换过岗，一旬内不能再换')]; if (t.awayUntil) return [null, R('AWAY', '人在外面')]; for (const p of S.stronghold.plots) if (p.stewardId === talentId) p.stewardId = null; for (const tr of S.army.troops) { if (tr.leadId === talentId) tr.leadId = null; if (tr.viceId === talentId) tr.viceId = null; tr.officers = tr.officers.map(o => o === talentId ? null : o); if (tr.lineup) for (const pos of ['front', 'rear']) if (tr.lineup[pos].gen === talentId) tr.lineup[pos].gen = null }
    if (post === 'steward') { const p = findPlot(ref); if (p.stewardId) { const old = S.talents.find(x => x.id === p.stewardId); if (old) old.post = 'idle' } p.stewardId = talentId }
    if (post === 'advisor') for (const o of S.talents) if (o.post === 'advisor') o.post = 'idle'
    if (post === 'officer' && ref) { const [tid, slot] = ref.split(':'), tr = S.army.troops.find(x => x.id === tid); lineupOf(tr); if (slot === 'lead' || slot === 'mid') tr.leadId = talentId; else if (slot === 'vice' || slot === 'front') { tr.viceId = talentId; tr.lineup.front.gen = talentId } else if (slot === 'rear') tr.lineup.rear.gen = talentId; else tr.officers[+slot] = talentId; lineupOf(tr) }
    t.post = post; t.postRef = ref || null; t.idleXun = 0; t.lockUntilXun = S.settledXun + 1; if (post === 'advisor') makeReport(); return [{}] },
  'talent.reward': ({ talentId }) => { const t = S.talents.find(x => x.id === talentId), cost = 50 * t.star; if (t.rewardedXun === S.settledXun) return [null, R('TIMES', '这一旬已经赏过了')]; if (S.player.res.coin < cost) return [null, R('RES', `钱帛不够 ${cost}`)]; pt(1); S.player.res.coin -= cost; t.loyalty = Math.min(100, t.loyalty + 10); t.rewardedXun = S.settledXun; return [{ loyalty: t.loyalty }] },
  'talent.dismiss': ({ talentId }) => { const t = S.talents.find(x => x.id === talentId); if (!t) return [null, R('NO', '没有这个人')]; S.talents = S.talents.filter(x => x !== t); if (t.loyalty >= 70) for (const o of S.talents) o.loyalty -= 2; logIt('解雇', `${t.name}离开了。`); return [{}] },
  'talent.search': ({ talentId, trait }) => { const t = S.talents.find(x => x.id === talentId); if (!t || t.awayUntil) return [null, R('BUSY', '这个人不在')]; pt(2); Object.assign(t, { post: 'away', awayUntil: now() + 2 * XUN, awayJob: { kind: 'search', trait } }); return [{ awayUntil: t.awayUntil }] },
  'talent.hire': ({ trait, star }) => { if (lvOf('market') < 3) return [null, R('MARKET', '集市驿站 3 级后才能雇工')]; if (S.player.xunUsed.hire) return [null, R('TIMES', '本旬已经雇过了')]; if (!CRAFT_TRAITS.includes(trait)) return [null, R('TRAIT', '雇工只有工匠类')]; const fee = star === 2 ? 250 : 100; if (S.player.res.coin < fee) return [null, R('RES', `钱帛不够 ${fee}`)]; if (S.talents.length >= caps().roster) return [null, R('ROSTER', '名册已满')]; S.player.res.coin -= fee; S.player.xunUsed.hire = 1; const c = genTalent(star === 2 ? 2 : 1, trait); c.salary = Math.round(c.salary * 1.5); c.loyalty = 50; S.talents.push(c); logIt('雇工', `雇来${trait}工匠${c.name}。`); return [{ name: c.name }] },
  'talent.persuade': ({ captiveId }) => { const c = S.captives.find(x => x.id === captiveId); if (!c) return [null, R('NO', '没有这个俘虏')]; if (S.player.xunUsed.persuade) return [null, R('TIMES', '本旬已经劝过了')]; pt(1); S.player.xunUsed.persuade = 1; const lord = 55, talk = Math.max(0, ...S.talents.map(t => (t.traits.find(x => x.key === '游说') || {}).now || 0)); const odds = clamp(30 + (lord - 50) / 2 + talk / 4 - c.loyalty / 3 + lvOf('keshe') + (S.player.xunUsed.banquet ? 10 : 0), 5, 90); const ok = rnd() * 100 < odds; if (ok) { S.captives = S.captives.filter(x => x !== c); S.talents.push({ ...c, loyalty: 35 }); logIt('劝降', `${c.name}降了。`) } return [{ ok, odds: Math.round(odds) }] },
  'talent.captive': ({ captiveId, act }) => { const c = S.captives.find(x => x.id === captiveId); S.captives = S.captives.filter(x => x !== c); if (act === 'execute') { addRes('prestige', 10); addRes('daoXin', -5) } logIt(act === 'execute' ? '处斩' : '放走', c.name); return [{}] },
  'event.probe': ({ instanceId, idx }) => { const e = S.events.find(x => x.id === instanceId); if (!e?.scene) return [null, R('GONE', '这件事已经过去了')]; const r = sceneProbe(e.scene, idx); if (r.err) return [null, R('PROBE', r.err)]; return [{ idx, ...r }] },
  'event.decide': ({ instanceId, option }) => { const e = S.events.find(x => x.id === instanceId); if (!e) return [null, R('GONE', '这件事已经过去了')]; if (option >= e.card.options.length) { if (!e.scene) return [null, R('NO', '没有这个选项')]; const r = resolveScene(e.scene, option, e.card.options.length); if (r.err) return [null, R('LOCK', r.err)] } decide(e, option); return [{}] },
  'advisor.challenge': ({ line, ref }) => { if (S.advisor.challengesLeft <= 0) return [null, R('TIMES', '本旬质问次数用完了')]; S.advisor.challengesLeft--; const r = S.advisor.report, caught = r.lie || ref === 'unrest' && S.player.stats.daoXin < 45; const reply = caught ? `是我说得太满了。${r.lie ? r.truth : `城里确有人心浮动，道心只有 ${Math.round(S.player.stats.daoXin)}`}。` : '我所报的都有探子回报，不敢有虚。'; if (caught) r.lie = false; S.advisor.challenges = [{ xun: S.settledXun, q: line || '你说的可是实情？', a: reply, hit: caught }, ...(S.advisor.challenges || [])].slice(0, 6); return [{ reply, caught }] },
  'battle.prep': ({ battleId, formation, tactic }) => { const b = S.battle; if (!b || b.id !== battleId || b.v !== 2) return [null, R('NO', '战斗已结束')]; if (b.stage !== 'prep') return [null, R('STAGE', '已经布过阵了')]; const err = battlePrep(b, formation, tactic); if (err) return [null, err]; return [{ stage: b.stage, battle: b }] },
  'army.lineup': ({ troopId, lineup, auto }) => { const tr = S.army.troops.find(t => t.id === troopId); if (!tr) return [null, R('NO', '没有这支部队')]; const L = auto ? suggestLineup(tr) : lineup; const used = new Set(); for (const pos of CAMPS) { const c = L[pos]; if (!c) return [null, R('BAD', '阵容不全')]; if (c.gen) { const t = S.talents.find(x => x.id === c.gen); if (!t || t.post === 'away') return [null, R('GEN', '有人不在')]; if (used.has(c.gen)) return [null, R('GEN', '一人不能带两营')]; for (const o of S.army.troops) if (o !== tr && [o.leadId, o.lineup?.front?.gen, o.lineup?.rear?.gen].includes(c.gen)) return [null, R('GEN', `${t.name}在别的部队里`)]; used.add(c.gen) } }
    if (L.formation) { const F = FORMATIONS.find(f => f.key === L.formation), lead = S.talents.find(t => t.id === (L.mid.gen || tr.leadId)); if (!F || F.need > (lead ? lead.stats[0] : 0)) return [null, R('FORM', `${F?.name || '这个阵型'}要中军主将统兵 ${F?.need}`)] }
    tr.lineup = { formation: L.formation || 'square', front: { ...L.front }, mid: { ...L.mid }, rear: { ...L.rear } }; tr.leadId = L.mid.gen || null; tr.viceId = L.front.gen || null
    for (const pos of CAMPS) { const g2 = tr.lineup[pos].gen; if (g2) { const t = S.talents.find(x => x.id === g2); for (const p2 of S.stronghold.plots) if (p2.stewardId === g2) p2.stewardId = null; t.post = 'officer'; t.postRef = tr.id } }
    return [{ lineup: tr.lineup, power: troopPower(tr).power }] },
  'council.open': () => { if (!S.council || S.council.xun !== S.settledXun || !S.council.matters.some(m => !m.done) || (S.player.stats.pressure >= 90 && !S.council.matters.some(m => m.kind === 'purge'))) { gatherEvidence(); makeCouncil() } return [{ council: councilView() }] },
  'council.ask': p => councilAct('ask', p), 'council.refute': p => councilAct('refute', p), 'council.adopt': p => councilAct('adopt', p), 'council.overrule': p => councilAct('overrule', p),
  'battle.choice': ({ battleId, seg, choice }) => { const b = S.battle; if (!b || b.id !== battleId) return [null, R('NO', '战斗已结束')]; if (b.v === 2) { if (b.stage !== 'choice') return [null, R('STAGE', '现在不用抉择')]; battleDecide(b, choice); return [{ result: b.result, kind: b.kind, battle: b }] } b.choices[seg - 1] = choice; b.seg = seg + 1; if (b.seg > b.segs.length) { resolveBattle(b); S.lastBattle = b; S.battle = null; return [{ result: b.result, kind: b.kind }] } return [{ seg: b.seg }] },
  // 钱的用途（全链路试玩：钱帛攒着没处花）：集市或官仓花钱买粮，每旬一次；越到后面粮越贵
  'trade.grain': () => { const P = S.player, node = curNode().id; if (!lvOf('market') && !lvOf('granary')) return [null, R('NO', '要先有集市或官仓')]; if (P.xunUsed.trade) return [null, R('TIMES', '这一旬已经买过粮了')]
    const price = node >= 5 ? 450 : node >= 3 ? 350 : 300; if (P.res.coin < price) return [null, R('RES', `钱帛不够 ${price}`)]
    P.xunUsed.trade = 1; P.res.coin -= price; addRes('grain', 500); logIt('买粮', `花钱帛 ${price}，从商贩手里买粮 500 石。`); return [{ price, grain: 500 }] },
  'army.feast': () => { const P = S.player, need = Math.max(1, Math.ceil(P.res.soldiers / 100)); if (P.xunUsed.feast) return [null, R('TIMES', '本旬已经犒过军了')]; if ((P.res.wine || 0) < need) return [null, R('RES', `酒不够：要 ${need} 坛`)]; pt(1); P.xunUsed.feast = 1; P.res.wine -= need; for (const t of S.army.troops) t.morale = clamp(t.morale + 5, 0, 100); addRes('daoXin', 2); logIt('犒军', `开了 ${need} 坛酒犒军，军纪 +5、道心 +2。`); return [{ wine: need }] },
  'talent.banquet': () => { const P = S.player; if (P.xunUsed.banquet) return [null, R('TIMES', '本旬已经宴请过了')]; if ((P.res.wine || 0) < 20) return [null, R('RES', '酒不够：要 20 坛')]; pt(1); P.xunUsed.banquet = 1; P.res.wine -= 20; for (const t of S.talents) t.loyalty = r1(clamp(t.loyalty + 5, 0, 100)); logIt('宴请', '设宴款待众人，全员忠诚 +5，本旬劝降更容易。'); return [{ ok: true }] },
  'ward.pacify': ({ wardId }) => { const w = (S.stronghold.wards || []).find(x => x.id === wardId); if (!w) return [null, R('NO', '没有这个里')]; if (w.state === 'burnt') { if (S.player.stats.policy < 1) return [null, R('POLICY', '政令点不够（需 1 点）')]; if (S.player.res.wood < 200 || S.player.res.grain < 200) return [null, R('RES', '重修要木石 200、粮 200')]; pt(1); S.player.res.wood -= 200; S.player.res.grain -= 200; w.state = 'pacified'; delete w.fireUntil; logIt('重修', `${w.name}清了瓦砾，重新搭起屋子。`); return [{ wardId, rebuilt: true }] } if (w.state === 'pacified') return [null, R('DONE', '这个里已经归附')]; if (S.player.stats.policy < 1) return [null, R('POLICY', '政令点不够（需 1 点）')]; if (S.player.res.grain < 300) return [null, R('RES', '粮不够 300')]; pt(1); S.player.res.grain -= 300; w.state = 'pacified'; addRes('followers', 200); logIt('安抚', `开仓赈济，${w.name}打开了里门，二百人入了道。`); return [{ wardId, followers: 200 }] },
  'defense.plan': ({ plan }) => { if (!DEFENSE_PLANS.some(d => d.key === plan)) return [null, R('NO', '没有这个预案')]; S.player.defensePlan = plan; return [{ plan }] },
  'map.scout': ({ siteId, foeId }) => { if (foeId) { const f = (S.world.foes || []).find(x => x.id === foeId); if (!f) return [null, R('NO', '那支兵马不在了')]; if (S.player.res.coin < 50) return [null, R('RES', '钱帛不够 50')]; pt(1); S.player.res.coin -= 50; (S.world.scoutedFoes ||= []).push(f.id); const v = Math.round(f.men * (.9 + rnd() * .2) / 10) * 10; (S.evidence ||= []).push({ id: `ev${S.settledXun}_s${f.id}_${S.evidence.length}`, ref: f.id, xun: S.settledXun, kind: 'enemyMen', value: v, reliable: .85, title: '斥候回报', text: `斥候贴近看了：郡兵约 ${v} 人，骑兵在前，弩手在后。` }); return [{ power: { mid: f.power, min: Math.round(f.power * .9), max: Math.round(f.power * 1.1), accuracy: 85 }, men: v }] } const s = S.world.sites.find(x => x.id === siteId); if (S.player.res.coin < 50) return [null, R('RES', '钱帛不够 50')]; pt(1); S.player.res.coin -= 50; s.scouted = 1; return [{ power: foePower(s) }] },
  'guide.step': ({ step }) => { const P = S.player, rw = { 2: { grain: 200 }, 3: { wood: 100 }, 9: { weapon: 50 } }[step]; if (rw) for (const [k, v] of Object.entries(rw)) addRes(k, v); P.guide = { ...P.guide, step: step + 1, done: step >= (P.guide?.judge ? 5 : 10) }
    if (step + 1 === 5 && !S.events.length) { const c = (EVENTS || []).find(e => e.id === '积1' && !S.firedCards.includes(e.id)) || (EVENTS || []).find(e => e.phase === 'accum' && !S.firedCards.includes(e.id)); if (c) pushEvent(c) }   // 引导第 5 步要处理事件：手上一张都没有时当场发一张
    return [{ step: step + 1 }] },
  'notice.ack': ({ noticeId }) => { S.player.notices = S.player.notices.filter(n => n.id !== noticeId); return [{}] },
  'ending.branch': ({ branch }) => { if (curNode().id < 7) return [null, R('PHASE', '还没到幕终')]; const o = endingOptions().find(e => e.key === branch); if (!o?.ok) return [null, R('COND', '不满足这条路线的条件')]; S.player.phase = 'ending'; S.ending = { branch, name: o.name, text: o.text, why: o.why, card: { followers: S.player.res.followers, soldiers: S.player.res.soldiers, prestige: S.player.stats.prestige, changshe: S.player.flags.changshe || '未参战', choices: S.log.filter(l => l.tag === '抉择').map(l => l.text).slice(0, 8) } }; return [S.ending] },
  'power.respond': ({ intentId, key }) => respond(intentId, key),
  'demo.burn': () => { burnWards(2); return [{}] },
  // 演示：把城池画面切到别人的版图（坞堡）看；不带 target 就切回自己的城。战斗原型用
  'demo.visit': ({ target }) => { if (target) { if (!S._home) S._home = S.stronghold; const L = LAYOUTS['wubao_' + target]; if (!L) return [null, R('NO', '没有这个版图')]
    S.stronghold = { kind: 'wubao', layout: 'wubao_' + target, plots: L.plots.map(p => ({ ...p, state: 'built', key: p.start, level: p.lv, dueAt: null, toLevel: null, stewardId: null })), fields: L.fields.map(f => ({ ...f, state: 'built', key: 'farm', level: 1 })), wards: [], craftsmen: 1 } }
    else if (S._home) { S.stronghold = S._home; S._home = null } return [{}] },
  // 攻坞（战斗设计_攻入版图）：出兵选进兵路线 → 进对方版图布兵、用计 → 打完把指令表交回来，后端用同一个模拟函数复算
  'camp.choose': ({ side }) => { const P = S.player; if (!P.campPick) return [null, R('NO', '已经选过了')]
    P.campPick = false
    if (side === 'gov') { P.flags.campGov = true; addRes('daoXin', -30); P.stats.pressure = 0; relAdd('zhang', -60); relAdd('gov', 40); logIt('阵营', '你在起事前夜向郡府告发，换来赦免和一个县尉佐吏的名分。黄巾从此视你为叛徒。'); (P.chronicle ||= []).push({ node: 1, title: '甲子起事：站哪边', hist: '随太平道起事', mine: '向郡府告发', branch: true, note: '史书上，南阳黄巾二月起事。', xun: S.settledXun, fruit: ['支流改了：追剿清零，道心 −30，张曼成恨你入骨；位阶改按官府名分算。'] }) }
    else { addRes('prestige', 10); relAdd('zhang', 10); logIt('阵营', '你随太平道起事，头裹黄巾。') }
    return [{ side }] },
  'lord.confess': () => { const P = S.player; if (P.phase !== 'accum') return [null, R('NO', '起事以后就没法自首了')]; if (P.flags.confessed) return [null, R('NO', '已经自首过了')]
    P.flags.confessed = true; P.stats.pressure = 0; addRes('daoXin', -25); P.res.followers = Math.round(P.res.followers * .7); logIt('自首', '你到县廷自首，交出了名册。官府不再追究，可信众散了三成，道心 −25。')
    ;(P.chronicle ||= []).push({ node: 0, title: '起事之前', hist: '随张角密谋起事', mine: '向县廷自首', branch: true, note: '史书上，唐周告密后起事提前。', xun: S.settledXun, fruit: ['支流改了：风声清零，信众散去三成，道心 −25。'] }); return [{}] },
  'foe.spy': () => { const F = S.foeAdv ||= makeFoeAdv(), P = S.player; if (F.known) return [null, R('NO', '已经摸清了')]; if (P.stats.policy < 1) return [null, R('POLICY', '政令点不够（需 1 点）')]; if (P.res.coin < 100) return [null, R('RES', '钱帛不够 100')]
    pt(1); P.res.coin -= 100; F.known = true; logIt('侦知', `摸清了${F.name}的性子：${FOE_TRAIT[F.trait]}`); return [{ trait: F.trait, text: FOE_TRAIT[F.trait] }] },
  'foe.sow': () => { const F = S.foeAdv ||= makeFoeAdv(), P = S.player; if (P.stats.policy < 2) return [null, R('POLICY', '政令点不够（需 2 点）')]; if (P.res.coin < 300) return [null, R('RES', '钱帛不够 300')]
    pt(2); P.res.coin -= 300; const ok = rnd() * 100 < sowChance()
    if (ok) { F.fooled = 2; for (const it of S.powers.intents.filter(i => i.kind === 'siege' && !i.done)) it.dueXun += 1; logIt('反间', `${F.name}信了你放的风：以为你兵多粮足。之后两次讨伐兵少、晚到一旬。`) }
    else { F.alert++; P.stats.pressure = Math.min(100, P.stats.pressure + 8); logIt('反间', `反间被${F.name}识破了，追剿 +8，他更警觉了。`) }
    return [{ ok }] },
  'foe.lure': () => { const F = S.foeAdv ||= makeFoeAdv(), P = S.player, it = S.powers.intents.find(i => i.kind === 'siege' && !i.done); if (!it) return [null, R('NO', '郡兵没在路上，诱谁？')]; if (P.stats.policy < 2) return [null, R('POLICY', '政令点不够（需 2 点）')]
    pt(2); let r
    if (F.trait === '贪功') { it.dueXun = Math.min(it.dueXun, S.settledXun + 1); P.flags.siegeAmbush = .6; r = '他上当了：郡兵下一旬就到，但会一头扎进埋伏（战力 ×0.6）。' }
    else if (F.trait === '多疑') { it.dueXun += 2; P.stats.pressure = Math.min(100, P.stats.pressure + 5); r = '他起了疑心，郡兵缩回去了，推迟两旬；可他也更盯着你了（追剿 +5）。' }
    else { P.stats.pressure = Math.min(100, P.stats.pressure + 3); r = '他不为所动，照原计划行军（追剿 +3）。' }
    logIt('诱敌', r); return [{ text: r }] },
  'siege.start': ({ siteId, route = 'road' }) => {
    if (S.siege) return [null, R('BUSY', '已经在攻坞')]; if (S.battle) return [null, R('BUSY', '先结束当前战斗')]
    const site = S.world.sites.find(x => x.id === siteId), cs = siteId === 'changshe'; if (!site || (site.kind !== 'wubao' && !cs)) return [null, R('NO', '这里还没有可以攻打的版图')]
    if (cs) { if (!S.world.faction) return [null, R('NO', '长社之围还没开始')]; if (S.player.flags.changshe) return [null, R('DONE', '长社这一仗已经打过了')]; route = 'changshe' }
    const LK = cs ? 'wubao_changshe' : 'wubao_fan'
    if (!SIM.ROUTES[route]) return [null, R('NO', '没有这条路')]
    const tr = S.army.troops.find(t => t.state === 'idle') || S.army.troops[0]; if (tr.state === 'away') return [null, R('AWAY', '本部出征在外')]
    const deck = [['daozhong', 4], ['daodun', 3], ['maoji', 2], ['gong', 3]].map(([k, cap]) => ({ k, name: SIM.UT[k].n, n: Math.min(cap, Math.floor((tr.units[k] || 0) / 50)) })).filter(c => c.n > 0)
    const lead = S.talents.find(t => t.id === tr.leadId), wu = S.talents.find(t => /^t/.test(t.por || TALENTS.find(x => x.ref === t.ref)?.por || '')) || lead
    if (wu) deck.push({ k: 'hero', name: wu.name, n: 1 })
    if ((S._home || S.stronghold)?.plots?.some(p => p.key === 'craft' && p.state === 'built')) deck.push({ k: 'ram', name: '冲车', n: 1 })
    if (!deck.some(c => c.k !== 'hero')) return [null, R('MEN', '兵不够一队（50 人）')]
    pt(2); const seed = 1000 + S.settledXun * 31 + S.world.sites.indexOf(site)
    const L = LAYOUTS[LK], camp = cs ? (S.player.flags.camp || 'grass') : 'grass', G0 = SIM.setup(L, { route, deck, seed, hero: wu && { name: wu.name }, camp })
    const adv = S.talents.find(t => t.post === 'advisor') || S.talents[0], right = rnd() < .6, others = ['东南风', '西北风', '无风'].filter(w => w !== G0.wind)
    if (!S._home) S._home = S.stronghold
    S.stronghold = { kind: 'wubao', layout: LK, plots: L.plots.map(p => ({ ...p, state: 'built', key: p.start, level: p.lv, dueAt: null, toLevel: null, stewardId: null })), fields: L.fields.map(f => ({ ...f, state: 'built', key: 'farm', level: 1 })), wards: [], craftsmen: 1 }
    S.siege = { id: id('sg'), siteId, name: cs ? '长社城' : site.name, layout: LK, camp, route, seed, deck, hero: wu && { name: wu.name, id: wu.id }, spy: !!S.player.flags.spyFan, troopId: tr.id,
      windSaid: { who: adv?.name || '军师', wind: right ? G0.wind : others[Math.floor(rnd() * 2)] }, alert: G0.alert, plans: [...(cs ? ['move'] : []), 'feint', 'fire', 'drum', ...(wu ? ['charge'] : []), ...(S.player.flags.spyFan ? ['spy'] : []), ...(adv ? ['jinnang'] : [])], pledge: null }
    return [{ siege: S.siege }] },
  'siege.finish': ({ orders = [] }) => {
    const g = S.siege; if (!g) return [null, R('NO', '没有在打的仗')]
    const L = LAYOUTS[g.layout || 'wubao_fan']
    if (orders === 'auto') orders = autoOrders(L, g)
    const res = SIM.run(L, { route: g.route, deck: g.deck, seed: g.seed, hero: g.hero, spy: g.spy, camp: g.camp }, orders.slice(0, 200))
    const P = S.player, tr = S.army.troops.find(t => t.id === g.troopId) || S.army.troops[0], site = S.world.sites.find(x => x.id === g.siteId)
    // 折损：按兵种从部队里扣；一半是伤兵，两旬后归队
    let lost = 0; for (const [k, v] of Object.entries(res.lost)) { if (k === 'hero' || k === 'ram') continue; const n = Math.min(tr.units[k] || 0, v); tr.units[k] = (tr.units[k] || 0) - n; lost += n }
    P.res.soldiers = Math.max(0, P.res.soldiers - lost); const back = Math.floor(lost / 2); if (back) (S.army.wounded ||= []).push({ count: back, backXun: S.settledXun + 2, troopId: tr.id })
    const loot = { grain: res.gong.cang * 700, coin: res.gong.zhu ? 400 : 0, iron: res.gong.zhu ? 120 : 0 }
    for (const [k, v] of Object.entries(loot)) if (v) addRes(k, v)
    const gong = ['破门', '夺仓', '擒主'].filter((_, i) => [res.gong.gate, res.gong.cang >= 2, res.gong.zhu][i]).length
    if (gong) addRes('prestige', gong * 6)
    if (g.siteId === 'changshe') {   // 长社：三功决定这一节的三档结果（史书大势不改：长社还是会解围，变的是你和你的兵）
      const tier = res.gong.zhu && gong === 3 ? 'rewrite' : gong >= 2 ? 'retreat' : 'defeat'; P.flags.changshe = tier
      if (S.world.faction) S.world.faction.mine += res.killed * 4
      if (tier === 'defeat') addRes('daoXin', -12)
      addFruit(4, tier === 'rewrite' ? '你在长社城下斩了官军大将，波才这一路没有溃——支流改了，可颍川的大势还是会来。' : tier === 'retreat' ? '你在长社城下打了个平手，赶在火起之前保全了本部。' : '长社城下大败，本部折损惨重（和史书一样）。')
      logIt('长社', tier === 'rewrite' ? '长社城下斩将夺仓，史书在这里拐了个弯。' : tier === 'retreat' ? '长社城下全身而退。' : '长社城下大败。')
    } else relAdd('gentry', -25 - gong * 10)
    if (g.siteId !== 'changshe' && res.gong.zhu && site) { site.garrison = Math.round((site.garrison || 800) * .4); site.owner = '樊氏（家主被擒）'; P.flags.fanTaken = true }
    if (res.burnt) addRes('prestige', -3)
    // 军令状（待完善清单 #14）：立了就要兑现
    let pledgeLine = ''
    if (g.pledge) { const ok = g.pledge.goal === 'cang' ? res.gong.cang >= 2 : res.gong[g.pledge.goal], t = S.talents.find(x => x.id === g.pledge.id), gn = { gate: '破门', cang: '夺仓', zhu: '擒主' }[g.pledge.goal]
      if (ok) { if (t) t.loyalty = Math.min(100, t.loyalty + 10); addRes('prestige', 8); pledgeLine = `${g.pledge.who}立军令状「${gn}」，做到了：忠诚 +10，威望 +8。` }
      else { if (t) t.loyalty = Math.max(0, t.loyalty - 15); S.army.troops.forEach(x => x.morale = Math.max(0, (x.morale || 60) - 5)); pledgeLine = `${g.pledge.who}立军令状「${gn}」，没做到：按军法当斩，你饶了他。忠诚 −15，全军军纪 −5。` }
      logIt('军令状', pledgeLine) }
    const CSg = g.siteId === 'changshe', line = `攻${g.name}（${SIM.ROUTES[g.route].n}）：${res.gong.gate ? '破门' : '门没破'}，${res.gong.cang ? `夺仓 ${res.gong.cang} 座` : '没夺到仓'}${res.burnt ? `，烧了 ${res.burnt} 座` : ''}，${res.gong.zhu ? (CSg ? '斩了官军大将' : '擒住樊家家主') : (CSg ? '官军大将还在' : '家主没擒到')}。折兵 ${lost}，杀伤 ${res.killed}。`
    logIt(CSg ? '长社' : '攻坞', line)
    for (const it of S.powers?.intents || []) if (it.chosen === 'force' && !it.done) it.sieged = true
    S.siege = null; if (S._home) { S.stronghold = S._home; S._home = null }
    return [{ result: { ...res, lost, loot, gongN: gong, line, pledgeLine } }] },
  'siege.pledge': ({ goal }) => { const g = S.siege; if (!g || !g.hero) return [null, R('NO', '没有将领可以立军令状')]; if (!['gate', 'cang', 'zhu'].includes(goal)) return [null, R('NO', '没有这个目标')]
    g.pledge = { goal, who: g.hero.name, id: g.hero.id }; return [{ pledge: g.pledge }] },
  'siege.abort': () => { if (!S.siege) return [{}]; S.siege = null; if (S._home) { S.stronghold = S._home; S._home = null } return [{}] },
  'demo.event': ({ cardId }) => { const c = (EVENTS || []).find(e => e.id === cardId) || MAJOR.find(m => m.id === cardId); if (!c) return [null, R('NO', '没有这张卡')]; pushEvent(c, MAJOR.includes(c) ? 'major' : 'small'); return [{ id: S.events[S.events.length - 1].id }] },   // 演示：直接发一张事件卡
  // 评委全功能体验：从 ② 开局，充裕资源与兵力、军师、校场都备好，各方有动向可议，默认 10 倍舒适节奏（可在时间轴自由调 1x/10x/60x）
  'demo.judge': () => { const name = S.player.name; S = makeSnapshot('n2', S.player.site); const P = S.player; P.name = name
    P.guide = { step: 1, done: false, judge: true }; P.campPick = false; P.notices = []   // 直接进玩法，不弹之前攒下的节点开场与通知
    for (const [k, v] of Object.entries({ grain: 8000, coin: 5000, wood: 3000, wine: 80, soldiers: 800 })) P.res[k] = Math.max(P.res[k] || 0, v)
    P.stats.policy = 12
    const tr = S.army.troops[0]; tr.units = { daozhong: 350, daodun: 200, maoji: 150, gong: 100 }; P.res.soldiers = 800
    if (!S.talents.some(t => t.post === 'advisor')) { const t = S.talents.find(x => x.ref === 'shusheng') || S.talents[0]; if (t) t.post = 'advisor' }
    const camp = S.stronghold.plots.find(p => p.zone === 'camp' && p.state === 'empty'); if (camp && !lvOf('campus')) Object.assign(camp, { state: 'built', key: 'campus', level: 2, locked: 0 })
    if (!S.powers) initPowers()
    S.powers.intents = S.powers.intents.filter(i => i.done); spawn('report', { name: S.powers.actors.gentry.name }); spawn('raid', { name: S.powers.actors.bandit.name }); spawn('levy', { grain: 800, men: 200 })
    for (const it of S.powers.intents) it.intel = 'known'
    const c = (EVENTS || []).find(e => e.id === 'G1'); if (c && !S.events.some(e => e.cardId === 'G1')) pushEvent(c)
    gatherEvidence(); makeCouncil(); makeReport()
    const virtual = now(), real = Date.now(); S.realT0 = real; S.clockOffset = virtual - real; S.speed = 10
    logIt('评委全功能体验', '从 ② 开仓聚众开局，资源与政令已备足，可在顶栏时间轴自由调速与跳节点。'); return [{}] },
  'demo.clock': ({ xun, mode, untilXun, speed }) => {
    if (speed != null) { const virtual = now(), real = Date.now(); S.realT0 = real; S.clockOffset = virtual - real; S.speed = speed }
    const steps = mode === 'auto' ? Math.max(0, (untilXun ?? S.settledXun + 3) - S.settledXun) : (xun ?? (speed != null ? 0 : 1))
    S.clockOffset += steps * XUN; resolve(); return [{ xun: S.settledXun }]
  },
}
function payBuild(q) { pt(1); const P = S.player.res; const wood = Math.min(P.wood, q.cost.wood); P.wood -= wood; P.coin -= q.cost.coin + (q.cost.wood - wood) * 2; P.grain -= q.cost.grain }
function pt(n) { if (S.player.stats.policy < n) throw new Error('政令点不足，拒绝扣点'); S.player.stats.policy = r1(S.player.stats.policy - n) }
const QUOTES = { 'build.quote': buildQuote, 'army.quote': armyQuote, 'march.quote': marchQuote2, 'refit.quote': refitQuote }

export function handle({ type, payload }) {
  if (!S && type !== 'auth.login' && type !== 'demo.jump') return { ok: false, reason: R('NO_PLAYER', '还没建档') }
  if (S) resolve()
  if (type === 'demo.jump') {
    const prevName = S?.player?.name, prevSpeed = S?.speed
    S = makeSnapshot(payload.key, payload.site || S?.player?.site)
    if (prevName) S.player.name = prevName
    if (prevSpeed && prevSpeed > 1) { const virtual = now(), real = Date.now(); S.realT0 = real; S.clockOffset = virtual - real; S.speed = prevSpeed }
    return envelope({ key: payload.key })
  }
  const need = POINTS[type]
  if (need && S.player.stats.policy < need) return envelope(null, false, R('POLICY', `政令点不够（需 ${need} 点）`))
  const h = H[type]; if (!h) return envelope(null, false, R('UNSUPPORTED', '未知命令：' + type))
  const [data, reason] = h(payload || {})
  return envelope(data, !reason, reason || null)
}
export const quote = ({ type, payload }) => { if (S) resolve(); const q = QUOTES[type]; return q ? envelope(q(payload || {}), true) : envelope(null, false, R('UNSUPPORTED', type)) }
export const state = () => S ? (resolve(), envelope()) : { ok: false, reason: R('NO_PLAYER', '还没建档') }
export const config = () => ({ ok: true, data: makeConfig() })
export const dump = () => S
export const load = s => { S = s }

// ---------- 演示快照（数值取第二十二节「统一目标表」中值） ----------
import { makeSnapshot as _ms } from './snapshots.js'
import * as SIM from './siege_sim.js'
import { SCENES, makeScene, probe as sceneProbe, sceneView, resolveScene } from './scenes.js'
import { COUNTY_MAP } from '../data/geo.js'
import { autoOrders } from './siege_orders.js'
function makeSnapshot(key, site) { const out = _ms(key, { site, freshPlayer, revolt: () => revolt(), enterNode, addTalent, pushEvent, logIt, get S() { return S }, set S(v) { S = v }, makeReport, tickTo }); S = out; if (!S.powers && curNode().id > 0) { initPowers(); for (let n = 1; n <= curNode().id; n++) powersNode(n); powersTick() } fillChronicle(key); gatherEvidence(); makeCouncil(); if (key !== 'n1') S.player.campPick = false; return S }
// 演示快照不经过抉择：已过的节点按史实补进史书；n4:rewritten 长社走改写，n2 演示一次「只收青壮」的支流
function fillChronicle(key) { const P = S.player, cur = curNode().id; P.chronicle = P.chronicle || []
  for (const M of MAJOR) { if (M.node >= cur || P.chronicle.some(c => c.node === M.node)) continue
    const h = M.history_option ?? 0, alt = (key === 'n4:rewritten' && M.node === 4) || M.node === 2 ? M.options.findIndex((o, i) => i !== h) : h
    P.chronicle.push({ node: M.node, title: M.title, hist: M.options[h]?.label || '', mine: M.options[alt]?.label || '', branch: alt !== h, note: M.history || '', xun: 0, fruit: [`${alt !== h ? '支流改了' : '照史书走'}：${M.options[alt]?.text || ''}`] }) } }
function tickTo(x) { while (S.settledXun < x) tick(); S.startsAt = Date.now() - S.settledXun * XUN - XUN * .3; S.clockOffset = 0; S.realT0 = Date.now() }

export const handlerNames = () => [...Object.keys(H), ...Object.keys(QUOTES), 'demo.jump']
