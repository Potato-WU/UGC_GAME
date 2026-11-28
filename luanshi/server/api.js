// 命令分发 + 信封补全（patch 必含 13 个聚合：player/stronghold/army/talent/events/advisor/world/battle/log/powers/council/lastBattle/siege）。
import { COMMANDS } from '../src/api/commands.js'
import {
  C, X, BASE, bad, uid, clamp, resetX, nodeOf, mapPor, REF_STANCE, settleDue,
  ensureRanks, pushLog,
} from './core.js'
import * as councilMod from './council.js'
import * as siegeMod from './siege.js'
import * as battleMod from './battle.js'
import * as misc from './misc.js'

const HANDLERS = { ...councilMod.handlers, ...siegeMod.handlers, ...battleMod.handlers, ...misc.handlers }
const AGGS = ['player', 'stronghold', 'army', 'talent', 'events', 'advisor', 'world', 'battle', 'log', 'powers', 'council', 'lastBattle', 'siege']
export const commandNames = () => Object.keys(COMMANDS)
export const handlerNames = () => Object.keys(HANDLERS)

// ---------------- 信封补全 ----------------
const EMPTY_LB = () => ({ id: null, kind: null, win: false, losses: 0, loot: {}, segs: [], result: null })

export function decorate(e) {
  if (!e || typeof e !== 'object') return e
  if (e.ok === false) return e
  const patch = (e.patch = e.patch || {})
  const prevXun = X.xun
  X.xun = e.xunIndex
  X.node = e.node?.id ?? nodeOf(e.xunIndex)
  if (prevXun !== X.xun || X.advisor.xun == null) { X.advisor.xun = X.xun; X.advisor.challengesLeft = 3 }   // 每旬重置追问次数
  const P = patch.player
  if (P) {
    P.flags = X.flags
    P.phase = X.node === 0 ? 'accum' : (P.phase === 'ending' ? 'ending' : 'revolt')
    P.res.wine ||= 0; P.res.iron ||= 0; P.res.bow ||= 0; P.res.crossbow ||= 0; P.res.armor ||= 0
    P.actionsLeft = P.actionsLeft || { fushui: 3, ritual: 1, hire: true, persuade: true, feast: true }
    P.defensePlan ||= 'closed'
    P.campPick = X.campPick
    P.chronicle = X.chronicle
    P.timeline = X.timeline
    P.mole = { clues: X.mole.clues || [] }
    P.moleDone = X.mole.done || null
    ensureRanks(P)
    P.ranks = X.ranks; P.rankInfo = X.rankInfo
    P.endingOptions = X.endingOptions || (X.endingOptions = [
      { key: 'surrender', name: '受招安', text: '交出一半兵与军械，转为降将，官军不再追你。', ok: true },
      { key: 'hold', name: '守着这座城', text: '把县城经营成坞堡，种田练兵，等第二幕。', ok: true },
      { key: 'flee', name: '散众入山', text: '化整为零进伏牛山，史书上这一节就没了你的名字。', ok: (P.stats?.daoXin || 0) < 40 },
    ])
    e.patch.player.ending = normalizeEnding(P.ending)
    syncChronicle()
    P.notices = P.notices || []
  }
  // 人：立场/影响力给廷议座位用；por 换成 t1..t8（前端头像/立绘只有这套图）
  const T = patch.talent
  if (T) {
    if (P) ensureSeats(T)
    for (const t of T.roster || []) {
      mapPor(t)
      t.stance ||= REF_STANCE[t.ref] || REF_STANCE[t.porRef] || REF_STANCE[t.por] || '务实'
      t.influence ||= clamp(30 + (t.star || 1) * 12 + (((t.stats || [])[2] || 50) / 5 | 0), 20, 100)
      t.awayJob = t.awayJob || null
      t.named ??= (t.star || 0) >= 3
    }
    for (const c of [...(T.candidates || []), ...(T.captives || [])]) mapPor(c)
    T.captives = T.captives || []
    T.namedCap ||= 1
  }
  // 军：阵型/战术/编队
  const A = patch.army
  if (A) {
    A.formations = C.formations; A.tactics = C.tactics
    A.stock = A.stock || { weapon: 0, bow: 0, crossbow: 0, armor: 0, iron: 0 }
    for (const t of A.troops || []) {
      if (t.state === 'home') t.state = 'idle'
      t.lineup ||= { 前营: Object.keys(t.units || {})[0] || 'daozhong', 中营: Object.keys(t.units || {})[1] || 'daozhong', 后营: 'daozhong', 锋: 'daodun' }
      t.lineupView ||= { formation: 'square', ok: true, camps: [] }
    }
    A.wounded = A.wounded || []
  }
  // 事件：每张卡补 scene / options.text（scene.js 靠它演场面）
  const EV = patch.events
  if (EV) {
    EV.pending = (EV.pending || []).map(ev => {
      ev.scene = ev.scene || misc.eventScene(ev)
      ev.options = (ev.options || []).map(o => ({ text: '', ...o }))
      ev.advisor ||= '收下能得人心，可仓里只剩九旬的粮。'
      ev.history ||= '中平元年春，南阳大疫之后又逢兵乱。'
      return ev
    })
  }
  // 军师：challengesLeft + report 兼容字段 + 战绩牌（by / accuracy / record 近五报）
  const AD = patch.advisor
  if (AD) {
    mapPor(AD.advisor)
    AD.challengesLeft ??= X.advisor.challengesLeft
    AD.by = AD.advisor?.name || '军师'
    AD.record = (X.advisor.record.length ? X.advisor.record : ['中', '中', '错', '中', '错']).slice(0, 5)
    AD.recordDetail = (X.advisor.recordDetail || []).slice(0, 5)
    AD.accuracy = Math.round(100 * (AD.record.filter(v => v === '中').length) / Math.max(1, AD.record.length))
    AD.challenges = (X.advisor.challenges || []).slice(-3)
    if (AD.report) {
      AD.report.situation ||= AD.headline || ''
      AD.report.suggestion ||= AD.report.advice || '先修城门，再囤粮。'
      AD.report.prediction ||= AD.report.predict || ''
      AD.report.label ||= AD.report.confidence != null ? `${Math.round(AD.report.confidence * 100)}%` : ''
    }
  }
  // 世界：郡图/各方/阵营/动向
  const W = patch.world
  if (W) patch.world = decorateWorld(W, P)
  // 各方（situation.js）
  patch.powers = decoratePowers(patch.powers, P)
  // 坞堡/县寺
  if (patch.stronghold) {
    patch.stronghold.bubbles ||= []; patch.stronghold.anomalies ||= []
    patch.stronghold.wards ||= []
  }
  // 到期即完工（不等整旬）：地块 / 训练槽，并给 pct
  try { settleDue(e) } catch {}
  // 战斗
  patch.battle = battleMod.patchBattle(e)
  // 廷议：每旬自动有一份可议的议题
  try { councilMod.ensureCouncil(e) } catch {}
  patch.council = councilMod.councilView()
  // 攻坞 + 上一场战斗
  if (X.siege && X.siege.phase === 'done') { X.siegeTtl = (X.siegeTtl || 0) - 1; if (X.siegeTtl < 0) X.siege = null }
  patch.siege = X.siege || null
  patch.lastBattle = X.lastBattle || EMPTY_LB()
  // 日志合并（我们的日志要进前端）
  patch.log = [...(patch.log || []), ...X.log].slice(-30)
  for (const k of AGGS) if (!(k in patch)) patch[k] = k === 'battle' || k === 'siege' ? null : {}
  return e
}

function normalizeEnding(end) {
  if (!end) return null
  if (end.name && end.card) return end
  return {
    name: end.title || '受招安',
    text: end.text || '',
    card: {
      followers: end.followers || 0, soldiers: end.soldiers || 0, prestige: end.prestige || 0,
      changshe: end.changshe || 'retreat',
      choices: end.choices || (X.chronicle || []).map(c => `${c.title}：${c.mine}`).slice(0, 6),
    },
    branch: end.branch,
  }
}

// 廷议要坐满三个人：名册不够时，从「来投的人」里补（也是玩法里自然的一步）
function ensureSeats(T) {
  let guard = 0
  while ((T.roster || []).length < 3 && (T.candidates || []).length && guard++ < 3) {
    const c = T.candidates.shift()
    c.post = 'idle'; c.loyalty = c.loyalty || 55; c.fee = 0
    T.roster.push(c)
    pushLog(`有人来投：${c.name}`, '招人')
  }
}

function syncChronicle() {  const cur = X.node || 0
  for (let n = 1; n < Math.min(cur + 1, 8); n++) {
    if (X.chronicle.some(c => c.node === n)) continue
    siegeMod.addChronicle(n, { title: '', hist: C.nodeIntro?.[n]?.history || '', mine: '随史', branch: false, fruit: [] })
  }
}

function decorateWorld(W, P) {
  W.marches = W.marches || []
  if (!W.sites || !W.sites.length) W.sites = []
  if (!W.sites.some(s => s.id === 'fan')) W.sites.push({ id: 'fan', kind: 'wubao', name: '樊氏坞堡', x: 26, y: 44, owner: '南阳樊氏', scouted: false, power: { min: 700, mid: 900, max: 1200, accuracy: 60 } })
  if (!W.sites.some(s => s.id === 'changshe')) W.sites.push({ id: 'changshe', kind: 'city', name: '长社', x: 76, y: 8, owner: '官军 · 皇甫嵩', power: { min: 1400, mid: 1800, max: 2400, accuracy: 50 } })
  W.sites = W.sites.map(s => ({ owner: '', note: '', ...s }))
  const F = (W.faction = W.faction || {})
  W.faction = {
    yellow: F.yellow ?? 120, gov: F.gov ?? 90,
    us: F.yellow ?? 120, them: F.gov ?? 90,
    mine: 0,
    campaign: '长社之围：黄巾十余万围城，官军闭门不出。',
    endsAtXun: (X.node >= 4 ? 27 : 22),
  }
  W.intents = misc.ensureIntents({ patch: { player: P } })
  W.factions = misc.ensureFactions()
  W.foes = X.foes
  W.news = X.news
  return W
}

function decoratePowers(pw, P) {
  const p = (pw = pw || {})
  p.actors = p.actors || [
    { name: '神上使张曼成', stance: '亲近', trend: 1 },
    { name: '波才', stance: '观望', trend: 0 },
    { name: '郡府', stance: '敌视', trend: -1 },
    { name: '樊氏坞堡', stance: '观望', trend: 0 },
    { name: '方城山寨', stance: '观望', trend: 1 },
    { name: '官军皇甫嵩', stance: '死敌', trend: -1 },
  ]
  p.ties = p.ties || [{ a: '郡府', b: '樊氏坞堡', stance: '暗通' }, { a: '方城山寨', b: '神上使张曼成', stance: '同气' }]
  p.bots = p.bots || [{ name: '张牛角', alive: true, allied: false, temper: '强硬', stance: '各守其城' }, { name: '卜己', alive: true, allied: true, temper: '谨慎', stance: '同盟' }, { name: '韩忠', alive: false, allied: false, temper: '好利', stance: '已灭' }]
  p.news = p.news || X.news
  p.foeAdv = misc.ensureFoeAdv()
  p.intents = misc.ensureIntents({ patch: { player: P } })
  p.factions = misc.ensureFactions()
  return p
}

// ---------------- 分发 ----------------
function seedFirst() {
  X.campPick = 'yellow'
  X.evidence = [
    { id: uid('ev'), title: '驿道粮车', text: '驿道上一天过了十四辆粮车，够八百人吃十天。', reliable: 0.72, xun: 15 },
    { id: uid('ev'), title: '烽燧举火', text: '北岗烽燧举了两堆火，是「千人以內」。', reliable: 0.6, xun: 15 },
  ]
  X.advisor.challengesLeft = 3
  // 战绩牌「近五报」：新的在前；中=说准了，错=说岔了
  X.advisor.record = ['中', '中', '错', '中', '错']
  X.advisor.recordDetail = [
    { xun: 15, hit: false, claim: '亭长不知情', truth: '亭长收了好处' },
    { xun: 14, hit: true, claim: '仓里够九旬', truth: '九旬' },
    { xun: 13, hit: false, claim: '樊家不问城外事', truth: '樊家已与郡府暗通' },
    { xun: 12, hit: true, claim: '下旬官军来攻', truth: '下旬来攻' },
    { xun: 11, hit: true, claim: '官军约三百人', truth: 800 },
  ]
  X.advisor.challenges = []
}

export function command(body = {}) {
  const type = body?.type
  const payload = body?.payload || {}
  if (!type) return bad('BAD', '缺少 type')
  if (!COMMANDS[type]) return bad('UNSUPPORTED', `未知命令：${type}`)
  if (type === 'auth.login') {
    resetX(); seedFirst()
    try { return decorate(BASE.api.command({ type, payload })) } catch (err) { return fail('auth.login', err) }
  }
  // 还没建档：除了 auth.login 一律 NO_PLAYER
  const probe = safeState()
  if (probe && probe.ok === false) return probe
  const fn = HANDLERS[type]
  if (!fn) {
    try { return decorate(BASE.api.command({ type, payload })) } catch (err) { return fail(type, err) }
  }
  try {
    const r = fn(payload)
    if (!r) return bad('BAD', `${type} 没有返回`)
    if (r.fail) return r.fail
    const e = r.e || safeState() || bad('BAD', '没有状态')
    if (e.ok !== false && r.data !== undefined) e.data = { ...(e.data || {}), ...r.data }
    return decorate(e)
  } catch (err) { return fail(type, err) }
}

function fail(type, err) {
  return { ok: false, reason: { code: 'INTERNAL', text: `${type} 内部错误：${err?.message || err}` } }
}
function safeState() { try { return BASE.api.state() } catch (err) { return bad('INTERNAL', String(err?.message || err)) } }

export function state(since) {
  const e = safeState()
  if (e?.ok === false) return e
  return decorate(e)
}
export function quote(body = {}) {
  const type = body?.type
  if (!type) return bad('BAD', '缺少 type')
  if (!COMMANDS[type]) return bad('UNSUPPORTED', `未知报价：${type}`)
  if (COMMANDS[type].kind !== 'quote') return bad('BAD', `${type} 不是报价命令`)
  try {
    const r = BASE.api.quote({ type, payload: body.payload || {} })
    // 报价里的 min 是「分钟」，实际工期 = min × 6 秒（0.1 旬），前端别按 60 秒算
    if (r?.ok !== false && r?.data && r.data.min != null) { r.data.sec = Math.round(r.data.min * 6); r.data.secPerMin = 6 }
    return r
  } catch (err) { return fail(type, err) }
}
export const config = ver => BASE.api.config(ver)
export function reset() { resetX(); return BASE.api.reset?.() }
