// 攻坞（战斗设计_攻入版图）：进兵路线 → 军令状 → 布兵/用计的指令表交回后端复算 → 结算写 lastBattle。
// 前端消费方：mg/src/ui/siege.js（sg.name/route/deck/plans/hero/seed/spy/camp/alert/windSaid，res.gong/lost/killed/loot/pledgeLine/burnt）。
import { C, X, env, bad, pushLog, uid, clamp, ROUTE_META, addRes } from './core.js'

const SITE = {
  fan: { id: 'fan', name: '樊氏坞堡', owner: '南阳樊氏', men: 300, power: 900 },
  changshe: { id: 'changshe', name: '长社', owner: '官军 · 皇甫嵩', men: 1200, power: 1800 },
}
const WIND = ['东南风', '西北风', '无风', '东风']

// ---------------- 版图切换：攻坞期间 stronghold 变成坞堡版图 ----------------
export function toWubao(e, siteId) {
  const st = e.patch.stronghold
  if (st.kind === 'wubao' && X.savedStronghold) return
  X.savedStronghold = JSON.parse(JSON.stringify({ kind: st.kind, layout: st.layout, plots: st.plots, fields: st.fields, wards: st.wards }))
  const L = C.layouts.wubao
  st.kind = 'wubao'; st.layout = 'wubao'
  st.plots = (L.plots || []).map(p => ({ ...p, stewardId: null }))
  st.fields = (L.fields || []).slice(); st.wards = (L.wards || []).slice()
  st.done = []; st.bubbles = []; st.anomalies = []
  st.siteId = siteId
}
export function backHome(e) {
  const st = e.patch?.stronghold
  if (!st || !X.savedStronghold) return
  Object.assign(st, X.savedStronghold)
  X.savedStronghold = null
}

function makeDeck(e) {
  const tr = e.patch.army.troops[0] || { units: {} }
  const deck = []
  for (const [k, v] of Object.entries(tr.units || {})) {
    if (!v) continue
    const n = Math.max(1, Math.round(v / 50))
    const name = C.units.find(u => u.key === k)?.name || k
    deck.push({ k, name, n })
  }
  if (!deck.length) deck.push({ k: 'daozhong', name: '道众', n: 4 })
  return deck
}
function heroOf(e) {
  const tr = e.patch.army.troops[0] || {}
  const t = (e.patch.talent.roster || []).find(x => x.id === tr.leadId) || (e.patch.talent.roster || []).find(x => x.por === 'zhoucang')
  return t ? { id: t.id, name: t.name, por: t.por } : null
}

export function startSiege(e, payload = {}) {
  const siteId = payload.siteId || 'fan'
  const route = ROUTE_META[payload.route] ? payload.route : 'road'
  const site = SITE[siteId] || SITE.fan
  const p = e.patch.player
  if (!p) return { fail: bad('NO_PLAYER', '还没建档') }
  if (X.siege && X.siege.phase !== 'done') return { fail: bad('BUSY', '已经有一场攻坞没打完') }
  if (!spendPol(p, 2)) return { fail: bad('POLICY', '政令点不够（攻坞要 2 点）') }
  toWubao(e, siteId)
  const R = ROUTE_META[route]
  const seed = (X.siegeSeed = (X.siegeSeed * 1103515245 + 12345) % 2147483647)
  const hero = heroOf(e)
  const wind = WIND[seed % WIND.length]
  const who = (e.patch.talent.roster || []).find(t => t.post === 'advisor')?.name || '乡里书生'
  X.siege = {
    siteId, name: site.name, owner: site.owner, route, phase: 'plan',
    seed, alert: R.alert, spy: !!p.flags?.spyIn, camp: siteId === 'changshe' ? 'grass' : route === 'road' ? 'far' : 'grass',
    hero, deck: makeDeck(e), plans: ['feint', 'fire', 'drum', ...(hero ? ['charge'] : []), ...(p.flags?.spyIn ? ['spy'] : []), 'jinnang'],
    windSaid: { who, wind }, pledge: null, orders: null, startedXun: X.xun, startedAt: Date.now(),
    map: {
      layout: 'wubao', key: 'wubao', n: C.layouts.wubao.n, siteId,
      gate: { i: 40, j: 27, dir: 'e' }, backGate: { i: 10, j: 27, dir: 'w' },
      zone: R.zone, spawn: { i: R.zone[0], j: R.zone[1] },
      walls: (C.layouts.wubao.walls || []).length, corners: (C.layouts.wubao.corners || []).length,
      defender: { men: site.men, power: site.power },
    },
  }
  X.siegeTtl = 0
  pushLog(`出兵：攻${site.name}，走${R.name}`, '攻坞')
  return { e, data: { siege: X.siege } }
}
function spendPol(p, n) { if (p.stats.policy < n) return false; p.stats.policy -= n; return true }

export function pledgeSiege(e, payload = {}) {
  const goal = ['gate', 'cang', 'zhu'].includes(payload.goal) ? payload.goal : 'gate'
  if (!X.siege || X.siege.phase === 'done') return { fail: bad('BAD', '现在没有攻坞') }
  const hero = X.siege.hero || { id: null, name: '部将', por: 't3' }
  const label = { gate: '破门', cang: '夺仓', zhu: X.siege.siteId === 'changshe' ? '斩将' : '擒主' }[goal]
  X.siege.pledge = { goal, label, talentId: hero.id, name: hero.name, xun: X.xun }
  pushLog(`${hero.name}立下军令状：${label}`, '攻坞')
  return { e, data: { siege: X.siege, pledge: X.siege.pledge } }
}

// ---------------- 复算 ----------------
export function settleSiege(e, payload = {}) {
  const si = X.siege
  if (!si) return { fail: bad('BAD', '现在没有攻坞') }
  if (si.phase === 'done') return { fail: bad('BAD', '这一场已经结算过了') }
  const orders = Array.isArray(payload.orders) ? payload.orders : []
  si.orders = orders
  const deploys = orders.filter(o => o.kind === 'deploy')
  const planKinds = new Set(orders.filter(o => o.kind === 'plan').map(o => o.k))
  const retreat = orders.some(o => o.kind === 'retreat')
  const p = e.patch.player

  const ut = { daozhong: 30, daodun: 60, maoji: 55, gong: 50, hero: 120, ram: 200 }
  const men = deploys.reduce((a, o) => a + 50, 0) || 0
  let atk = deploys.reduce((a, o) => a + (ut[o.k] || 30), 0)
  const notes = []
  if (planKinds.has('drum')) { atk *= 1.3; notes.push('擂鼓：全军攻击 +三成') }
  if (planKinds.has('fire')) {
    if (si.windSaid.wind === '无风') notes.push('火攻：今天没风，火没起来')
    else { atk += 160; notes.push(`火攻：${si.windSaid.wind}，火顺着烧进去了`) }
  }
  if (planKinds.has('feint')) { atk += 120; notes.push('佯攻：守军往旗那边调了') }
  if (planKinds.has('spy')) { atk += 260; notes.push('内应：坞门从里面开了') }
  if (planKinds.has('charge') && si.hero) { atk += 200; notes.push(`${si.hero.name}冲阵`) }
  if (planKinds.has('jinnang')) { atk += 80; notes.push('锦囊：军师算准了一件事') }
  if (planKinds.has('move')) notes.push('移营避火：营盘挪到了水边')

  const alertMul = si.alert ? 1.25 : 0.8
  const def = (si.map.defender.power || 900) * alertMul * (si.siteId === 'changshe' ? 1.35 : 1)
  const ratio = atk / Math.max(1, def)
  const gate = planKinds.has('spy') || ratio >= 0.8
  const cang = planKinds.has('spy') ? 2 : ratio >= 1.1 ? 2 : ratio >= 0.95 && planKinds.has('feint') ? 1 : 0
  const zhu = (planKinds.has('charge') && ratio >= 1.25) || ratio >= 1.7
  const burnt = planKinds.has('fire') && si.windSaid.wind !== '无风' ? (cang ? 1 : 2) : 0
  const lossRate = clamp(0.42 - ratio * 0.16 + (retreat ? 0.06 : 0), 0.05, 0.55)
  const engaged = Math.max(men, si.deck.reduce((a, c) => a + c.n * 50, 0))
  const lost = Math.max(0, Math.round(engaged * lossRate))
  const killed = Math.round(def * 0.55 * clamp(ratio, 0.3, 2.2))
  const heroDown = !!si.hero && ratio < 0.7 && Math.random() < 0.5
  const loot = {}
  if (cang >= 1) { loot.grain = 600 * cang; loot.coin = 300 * cang; if (cang >= 2) loot.iron = 60 }
  if (zhu && si.siteId !== 'changshe') { loot.grain = (loot.grain || 0) + 400; loot.coin = (loot.coin || 0) + 400 }
  const gong = { gate, cang, zhu }
  const win = gate && (cang >= 1 || zhu) && !retreat

  // 落到玩家身上
  p.res.soldiers = Math.max(0, Math.floor((p.res.soldiers || 0) - lost * 0.5))
  addRes(p, loot)
  p.stats.prestige += win ? 12 : 3
  p.stats.pressure = clamp(p.stats.pressure + (si.siteId === 'changshe' ? 6 : -10), 0, 100)
  p.stats.daoXin = clamp(p.stats.daoXin + (win ? 6 : -4), 0, 100)
  if (zhu && si.siteId !== 'changshe') { p.flags.fanTaken = true }
  if (burnt) p.stats.prestige -= 1

  const pledgeLine = (() => {
    const pl = si.pledge
    if (!pl) return ''
    const done = pl.goal === 'gate' ? gate : pl.goal === 'cang' ? cang >= 2 : zhu
    return done
      ? `军令状：${pl.name}立的是「${pl.label}」——做到了。`
      : `军令状：${pl.name}立的是「${pl.label}」——没做到，回城要请罪。`
  })()
  const text = si.siteId === 'changshe'
    ? (zhu ? '长社城下斩将' : gate ? '杀进了长社城' : '长社城下受挫')
    : (zhu ? '樊家坞破了' : gate ? '打进了坞门' : '没能破坞')
  const why = [`攻守比 ${ratio.toFixed(2)}`, `折兵 ${lost}`, `杀伤守军 ${killed}`, ...notes].join('；')

  const segs = Array.from({ length: 6 }, (_, i) => ({
    seg: i, t: i * 25,
    text: [
      gate ? '前锋压到墙下' : '守军放箭，前锋被压在土坡后',
      notes.find(n => n.startsWith('内应')) || notes.find(n => n.startsWith('火攻')) || '云梯靠上墙',
      cang ? '夺下仓门' : '仓门没能靠近',
      zhu ? '冲进大宅' : '被门后刀盾挡住',
      retreat ? '鸣金收兵' : gate ? '坞门已破' : '退回土坡',
      win ? '坞里降了' : '收兵回城',
    ][i] || '', good: !!win && i >= 3,
  }))
  const result = { win, lost, killed, heroDown, loot, burnt, gong, pledgeLine, text, why, ratio: Number(ratio.toFixed(2)), segs }
  X.lastBattle = {
    id: uid('lb'), kind: 'siege', siteId: si.siteId, name: si.name,
    win, losses: lost, loot, segs, result, gong, at: Date.now(), xun: X.xun,
  }
  si.phase = 'done'; si.result = result; X.siegeTtl = 2
  backHome(e)
  pushLog(`攻坞结算：${text}（折兵 ${lost}，缴获 ${Object.keys(loot).length ? JSON.stringify(loot) : '无'}）`, '攻坞')
  // 幕终：擒了樊家家主，加一笔史书
  if (zhu && si.siteId !== 'changshe') addChronicle(4, { title: '樊家坞破了', hist: '史书：南阳豪强各自结坞自保，谁也不帮谁。', mine: '你攻破了樊氏坞堡，擒住坞主。', branch: true, fruit: ['樊家的粮进了你的仓', '郡里的豪强开始掂量你'] })
  return { e, data: { siege: si, result, lastBattle: X.lastBattle } }
}

export function abortSiege(e) {
  if (!X.siege) return { e, data: { siege: null } }
  X.siege = null; X.siegeTtl = 0
  backHome(e)
  pushLog('攻坞中止，收兵回城', '攻坞')
  return { e, data: { siege: null } }
}

// 史书条目（decorate 时也会补「随史」条目）
export function addChronicle(node, o) {
  const list = X.chronicle
  const k = list.findIndex(c => c.node === node)
  const item = { node, title: o.title || '', hist: o.hist || C.nodeIntro?.[node]?.history || '', mine: o.mine || '随史', branch: !!o.branch, fruit: o.fruit || [], xun: X.xun }
  if (k >= 0) list[k] = { ...list[k], ...item } ; else list.push(item)
  list.sort((a, b) => a.node - b.node)
}

export const siegeView = () => X.siege

export const handlers = {
  'siege.start'(payload = {}) { return startSiege(env(), payload) },
  'siege.pledge'(payload = {}) { return pledgeSiege(env(), payload) },
  'siege.finish'(payload = {}) { return settleSiege(env(), payload) },
  'siege.abort'(payload = {}) { return abortSiege(env()) },
}
