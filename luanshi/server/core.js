// 真 HTTP 后端的胶水层：状态机直接复用 local/mock/index.js（不重写已跑通的部分），
// 这里只放「额外状态 + 共用手脚」，信封补全在 api.mjs 的 decorate()。
import { CONFIG } from './data/config.js'
import mock from './engine/state.js'

export const C = CONFIG
export const BASE = { api: mock.api || mock }   // mock/index.js 的默认导出就是 api 对象
export const mockApi = BASE.api
export const NODE_NAMES = ['积累期', '甲子起事', '开仓聚众', '朝廷反扑', '长社之围', '颍川溃散', '广宗危局', '下曲阳与幕终']
export const NODE_SPAN = [14, 3, 5, 5, 5, 5, 7, 4]
export const NODE_OFFSET = (() => { const o = []; let x = 0; for (const s of NODE_SPAN) { o.push(x); x += s } return o })()
export const nodeOf = xun => { let k = 0; for (let i = 0; i < NODE_SPAN.length; i++) if (xun >= NODE_OFFSET[i]) k = i; return k }
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
export const now = () => Date.now()

let seq = 1
export const uid = p => `${p}${seq++}`

// ---------------- 额外状态（不进 mock 的那些聚合） ----------------
const fresh = () => ({
  xun: 15, node: 0, log: [], chronicle: [], timeline: [], flags: {}, campPick: 'yellow',
  ranks: { 战功: [], 势力: [] }, rankInfo: null, mole: { clues: [], done: null },
  advisor: { challengesLeft: 3, record: [], recordDetail: [], challenges: [] }, scenes: {}, probes: {}, evidence: [],
  intents: [], factions: [], foes: [], news: [],
  council: null, siege: null, lastBattle: null, battle: null,
  savedStronghold: null, endingOptions: null, boot: null, siegeSeed: 7,
  pledge: null, camp: null, powers: { fooled: 0 }, confess: false,
})
export const X = fresh()
export function resetX() { for (const k of Object.keys(X)) delete X[k]; Object.assign(X, fresh()) }

// ---------------- 基础调用 ----------------
export const bad = (code, text) => ({ ok: false, reason: { code, text } })
export const env = () => mockApi.state()                    // 内部先 tick（每旬 60 秒）
export const cmdBase = (type, payload) => mockApi.command({ type, payload })
export const quoteBase = (type, payload) => mockApi.quote({ type, payload })
export const configEnv = ver => mockApi.config(ver)

export function pushLog(text, tag) {
  X.log.push({ id: uid('x'), xun: X.xun || 0, text, tag: tag || '' })
  if (X.log.length > 200) X.log = X.log.slice(-120)
}
export function news(text) { X.news.push({ xun: X.xun || 0, text }); if (X.news.length > 60) X.news = X.news.slice(-40) }

// ---------------- 小工具 ----------------
export const P = e => e?.patch?.player || null
export const RES = new Set(['grain', 'coin', 'wood', 'iron', 'weapon', 'bow', 'crossbow', 'armor', 'wine'])

export function has(p, cost = {}) {
  if (!p) return false
  if (cost.policy && p.stats.policy < cost.policy) return false
  for (const [k, v] of Object.entries(cost)) {
    if (k === 'policy' || !v) continue
    if ((p.res[k] || 0) < v) return false
  }
  return true
}
export function spend(p, cost = {}) {
  if (!has(p, cost)) return false
  if (cost.policy) p.stats.policy -= cost.policy
  for (const [k, v] of Object.entries(cost)) if (k !== 'policy' && v) p.res[k] = (p.res[k] || 0) - v
  return true
}
export function addRes(p, obj = {}) {
  const cap = p.caps?.grain || 1e9
  for (const [k, v] of Object.entries(obj)) {
    if (!v) continue
    p.res[k] = k === 'grain' ? Math.min(cap, (p.res[k] || 0) + v) : (p.res[k] || 0) + v
  }
}
// 头像/立绘：前端 assets/ui/por_tN.webp、ui2/fig_tN.webp 只有 t1..t8，por 名要换成 tN
export const POR_T = { bookman: 't1', daoshi: 't2', officer: 't3', elder: 't4', zhoucang: 't5', bandit: 't6', smith: 't7', farmer: 't8' }
export const REF_STANCE = { bookman: '务实', daoshi: '道门', officer: '亲官', elder: '道门', zhoucang: '激进', bandit: '激进', smith: '务实', farmer: '务实' }
export function mapPor(o) {
  if (!o || !o.por) return o
  if (POR_T[o.por]) { o.porRef ||= o.por; o.por = POR_T[o.por] }
  return o
}

// 完工结算：mock 只在跨旬时判 dueAt，落在旬中间就会「到期了还不动工」。
// 每次 state / 命令响应都先跑一遍（幂等：处理完就把 dueAt 清掉），并顺手给施工/训练进度 pct。
export const BUILD_SEC_PER_MIN = 6      // 报价里的 min × 6 秒 = 真实到期时间（1 分 = 6 秒）
export function settleDue(e) {
  const st = e?.patch?.stronghold
  const A = e?.patch?.army
  const t = now()
  if (st) {
    if (!Array.isArray(st.done)) st.done = []
    for (const p of st.plots || []) {
      if (!p.dueAt) { if (p.pct != null && p.pct >= 1) p.pct = null; continue }
      if (!p.startAt) p.startAt = Math.min(t, p.dueAt)
      if (p.dueAt > t) { p.pct = clamp(1 - (p.dueAt - t) / Math.max(1, p.dueAt - p.startAt), 0, 0.99); continue }
      const demolishing = p.state === 'demolishing'
      p.state = demolishing ? 'empty' : 'built'
      if (demolishing) { p.key = null; p.level = 0 }
      else if (p.key) p.level = p.level || 1
      st.done.push({ plotId: p.id, key: p.key, level: p.level, effText: C.buildings?.find(b => b.key === p.key)?.levels?.[Math.max(0, (p.level || 1) - 1)]?.effText || '' })
      pushLog(demolishing ? `拆除完成：${p.id}` : `完工：${p.key} ${p.level || 1} 级（${p.id}）`, '完工')
      p.dueAt = null; p.startAt = null; p.pct = 1
    }
  }
  if (A) {
    const tr = (A.troops || [])[0]
    const keep = []
    for (const slot of A.slots || []) {
      if (!slot.dueAt || slot.dueAt > t) {
        if (slot.dueAt && !slot.startAt) slot.startAt = t
        if (slot.dueAt) slot.pct = clamp(1 - (slot.dueAt - t) / Math.max(1, slot.dueAt - slot.startAt), 0, 0.99)
        keep.push(slot); continue
      }
      if (tr) {
        tr.units[slot.unit] = (tr.units?.[slot.unit] || 0) + slot.count
        tr.units.daozhong = Math.max(0, (tr.units?.daozhong || 0) - slot.count)
      }
      pushLog(`换装完成：${slot.count} 人 → ${slot.unit}`, '军队')
    }
    A.slots = keep
  }
}

export const ROUTES = ['road', 'forest', 'ford', 'changshe']
export const ROUTE_META = {
  road: { key: 'road', name: '大路（东）', text: '快，正对坞门，冲车能推；土丘哨一定看见你：墙上满员，门后屯兵，骑从会绕到你背后。', alert: true, zone: [41, 19, 55, 35] },
  forest: { key: 'forest', name: '林中小路（北）', text: '不容易被发现，墙上只有一半人；但隔着水壕过不去，只能射、拔望楼，或者绕到东门。', alert: false, zone: [12, 0, 41, 9] },
  ford: { key: 'ford', name: '涉水（西）', text: '过浅滩打后门、打马厩，出其不意；过水又慢又挨射，后门小，冲车推不过去。', alert: false, zone: [0, 3, 5, 15] },
  changshe: { key: 'changshe', name: '长社城下', text: '你的人马在城东的草营里。官军守城，城里有皇甫嵩的大帐。', alert: true, zone: [41, 17, 55, 33] },
}

// 战功榜/势力榜（pages.js 榜单页）
export function ensureRanks(p) {
  if (!X.ranks.战功.length) {
    const names = ['张曼成', '波才', '张牛角', '卜己', '赵弘', '韩忠', '孙夏']
    X.ranks.战功 = names.map((n, i) => ({ name: n, v: 900 - i * 90 + (i % 3) * 20, npc: true }))
    X.ranks.战功.push({ name: p?.name || '你', v: p?.stats?.prestige || 50, me: true })
    X.ranks.战功.sort((a, b) => b.v - a.v)
    X.ranks.势力 = names.map((n, i) => ({ name: n, v: 4200 - i * 430, npc: true }))
    X.ranks.势力.push({ name: p?.name || '你', v: Math.round((p?.res?.soldiers || 0) * 2.4), me: true })
    X.ranks.势力.sort((a, b) => b.v - a.v)
  }
  X.ranks.战功 = X.ranks.战功.map(r => r.me ? { ...r, v: p?.stats?.prestige || r.v } : r).sort((a, b) => b.v - a.v)
  if (!X.rankInfo) {
    X.rankInfo = {
      tiers: [
        { title: '渠帅', quota: 4, need: 1000, holders: ['张曼成', '波才', '你（候补）'] },
        { title: '小方', quota: 2, need: 3000, holders: ['波才'] },
        { title: '大方', quota: 1, need: 7000, holders: [] },
      ],
      blocked: (p?.res?.followers || 0) >= 1000 && false,
    }
  }
}
