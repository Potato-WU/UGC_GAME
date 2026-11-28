// 本地模拟后端 · 演示快照（第十九节；数值取第二十二节「统一目标表」区间中值）。
// key：accum:0..2 / n1..n7 / n4:factual / n4:rewritten / ending:1..4
import { NODES, MAJOR, EVENTS, ENDINGS, ZONES } from '../data/config.js'
const XUN = 5 * 3600e3
const MID = { // 信众 / 兵员 / 压力 / 渠帅府 / 道心
  1: [900, 400, 10, 2, 62], 2: [2400, 900, 30, 4, 60], 3: [2200, 1400, 65, 5, 56], 4: [1750, 1250, 65, 6, 58], 5: [1400, 1250, 60, 7, 48], 6: [2750, 1750, 68, 8, 44], 7: [2250, 1800, 75, 9, 40] }
const LATER = [ // 节点 → 已建的建筑（空地或拆掉的旧屋上）
  [2, 'campus'], [2, 'porridge'], [2, 'shelter'], [3, 'gate'], [3, 'tower'], [3, 'smith'], [3, 'craft'], [4, 'hospital'],
  [2, 'keshe'], [2, 'jianghu'], [3, 'fengsui'], [3, 'fuku'], [4, 'jiufang'], [5, 'bitang'], [3, 'shanzhai']]
export function makeSnapshot(key, E) {
  const [kind, arg] = key.split(':')
  E.freshPlayer('张牛角', E.site)
  const S = E.S, P = S.player
  if (kind === 'accum') {
    const x = [0, 5, 11][+arg || 0]
    S.settledXun = x
    if (x >= 5) { Object.assign(P.res, { followers: 420, grain: 1100, coin: 260 }); P.stats.pressure = 18; place(S, 'c1', 'tan', 1); place(S, 'c2', 'house', 1); S.stronghold.fields[0] = { ...S.stronghold.fields[0], state: 'built', key: 'farm', level: 1 } }
    if (x >= 11) { S.stronghold.plots[0].level = 2; place(S, 'c3', 'hidepit', 1); P.hidden = 180; Object.assign(P.res, { followers: 620, grain: 1400, coin: 380, wood: 260 }); P.stats.pressure = 32 }
    pushPhase(E, 'accum', 1)
    return finish(E, x)
  }
  if (kind === 'ending') {
    const k = +arg || 1, b = ENDINGS[k - 1]
    build(E, 7, 47)
    Object.assign(P.flags, { surrender: b.key === 'zhaoan', savedGuangzong: b.key === 'heishan', toMountain: b.key === 'luocao' })
    if (b.key === 'heishan') { P.res.followers = 7200; P.stats.daoXin = 55 }
    if (b.key === 'liucuan') P.res.soldiers = 600
    S.settledXun = 48; P.phase = 'ending'
    S.ending = { branch: b.key, name: b.name, text: b.text, card: { followers: P.res.followers, soldiers: P.res.soldiers, prestige: P.stats.prestige, changshe: P.flags.changshe || '照史实大败', choices: S.log.filter(l => l.tag === '抉择').map(l => l.text) } }
    return finish(E, 48)
  }
  const n = +kind.slice(1)
  const node = NODES[n]
  if (arg) { build(E, 4, 31); P.flags.changshe = arg === 'rewritten' ? 'rewrite' : 'defeat'; if (arg === 'rewritten') { P.stats.prestige += 40; P.stats.daoXin = 66 } else { P.res.soldiers = Math.floor(P.res.soldiers * .5); P.stats.daoXin -= 12; for (const t of S.army.troops) for (const u in t.units) t.units[u] = Math.floor(t.units[u] * .5) } E.logIt('长社', arg === 'rewritten' ? '改写历史：长社未破，波才保全！' : '照史实大败：火借风势，营寨尽毁。'); return finish(E, 31) }
  build(E, n, node.from + 1)
  return finish(E, node.from + 1)
}
function place(S, pid, key, level) { const p = S.stronghold.plots.find(x => x.id === pid); Object.assign(p, { state: 'built', key, level }) }
function build(E, n, x) {
  const S = E.S, P = S.player, [fol, sol, pre, fu, dao] = MID[n]
  S.stronghold.plots[0].level = Math.min(3, fu)
  E.revolt()
  S.settledXun = x
  const plots = S.stronghold.plots
  plots.find(p => p.key === 'fu').level = fu
  for (const p of plots) if (p.state === 'built' && p.key !== 'fu') p.level = Math.max(1, Math.min(fu - 1, 6))
  for (const p of plots) if (p.locked && p.locked <= n) p.locked = 0
  // 节点越往后归附的里越多
  for (const w of S.stronghold.wards.slice(0, 2 + n)) w.state = 'pacified'
  for (const p of plots) if (p.state === 'ruin' && S.stronghold.wards.find(w => w.id === p.ward)?.state === 'pacified') Object.assign(p, { state: 'empty' })
  for (const [need, key] of LATER) if (n >= need) { const p = plots.find(q => q.state === 'empty' && !q.locked && ZONES[q.zone]?.allow.includes(key)); if (p) Object.assign(p, { state: 'built', key, level: Math.max(1, Math.min(fu - 2, 5)) }) }
  S.stronghold.fields.forEach((f, k) => { if (k < Math.min(10, 3 + n)) Object.assign(f, { state: 'built', key: 'farm', level: 1 }) })
  Object.assign(P.res, { followers: fol, soldiers: sol, grain: 2500 + n * 300, coin: 600 + n * 150, wood: 400 + n * 60, iron: 60, weapon: 120, bow: 60, crossbow: 80, armor: 30 })
  Object.assign(P.stats, { pressure: pre, daoXin: dao, prestige: 40 + n * 35, policy: 9 })
  const tr = S.army.troops[0]
  tr.units = { daozhong: Math.round(sol * .45), daodun: Math.round(sol * .2), maoji: Math.round(sol * .15), gong: Math.round(sol * .15), nu: Math.round(sol * .05) }
  tr.veteran = n >= 6 ? 2 : n >= 3 ? 1 : 0; tr.wins = [0, 3, 8][tr.veteran]; tr.morale = 60
  if (n >= 3) { S.army.troops.push({ id: 't2', name: '前部', org: '小帅部', leadId: null, viceId: null, officers: [null], units: { daozhong: 120, daodun: 80 }, veteran: 1, morale: 55, state: 'idle' }); tr.units.daozhong -= 200; }
  S.army.drill = { daodun: Math.min(3, Math.ceil(n / 2)), maoji: Math.min(2, Math.ceil(n / 3)), gong: 1 }
  if (n >= 1 && !S.talents.some(t => t.ref === 'xiancheng')) E.addTalent('xiancheng', 'idle', { loyalty: 42 })
  if (n >= 2) E.addTalent('jijiu', 'steward')
  if (n >= 3) E.addTalent('zhoucang', 'officer', { loyalty: 72 })
  if (n >= 5) E.addTalent('peiyuanshao', 'idle', { loyalty: 55 })
  const tan = plots.find(p => p.key === 'tan'), jj = S.talents.find(t => t.ref === 'jijiu'); if (tan && jj) { tan.stewardId = jj.id; jj.postRef = tan.id }
  const zc = S.talents.find(t => t.ref === 'zhoucang'); if (zc) { tr.viceId = zc.id; zc.postRef = 't1:vice' }
  for (let k = 1; k <= n; k++) E.logIt(NODES[k].name, '节点开始。')
  E.logIt('抉择', '县令怎么处置：留用做幕僚')
  if (n >= 4) S.world.faction = { campaign: '长社之围', us: 12400, them: 9800, endsAtXun: 32, mine: n === 4 ? 0 : 861 }
  const M = MAJOR.find(m => m.node === n); if (M) E.pushEvent(M, 'major')
  pushPhase(E, n, 1)
  P.notices.push({ id: 'nn' + n, kind: 'node', title: NODES[n].name, xun: x, nodeId: n })
  P.history = Array.from({ length: 10 }, (_, k) => ({ xun: x - 9 + k, daoXin: Math.round(dao - 6 + k * .6), followers: Math.round(fol * (.7 + k * .03)) }))
}
function pushPhase(E, phase, count) { const pool = EVENTS.filter(e => e.phase === phase && e.options?.length > 1); for (const c of pool.slice(0, count)) E.pushEvent(c) }
function finish(E, x) {
  const S = E.S
  S.settledXun = x
  S.startsAt = Date.now() - x * XUN - XUN * .2; S.realT0 = Date.now(); S.clockOffset = 0
  E.makeReport(); E.makeReport()
  return S
}
