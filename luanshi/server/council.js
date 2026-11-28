// 廷议：3 个议题 × 每个 2–3 条主张；追问（ask）/ 对质（refute）/ 采纳（adopt）/ 拍案（overrule）。
// 数据形状对齐 mg/src/ui/council.js 与 mg/src/ui/tent.js 的读取方式。
import { C, X, env, bad, pushLog, uid, clamp, REF_STANCE } from './core.js'

const STANCE_OF = { bookman: '务实', daoshi: '道门', officer: '亲官', elder: '道门', zhoucang: '激进', bandit: '激进', smith: '务实', farmer: '务实' }
const influenceOf = t => clamp(30 + (t.star || 1) * 12 + ((t.stats?.[2] || 50) / 5 | 0), 20, 100)

function seatOf(t) {
  return {
    id: t.id, talentId: t.id, name: t.name, por: t.por, stance: REF_STANCE[t.ref] || REF_STANCE[t.porRef] || REF_STANCE[t.por] || '务实',
    influence: influenceOf(t), star: t.star, post: t.post, loyalty: t.loyalty,
  }
}

export function defaultCouncil() {
  return { xun: 0, seats: [], matters: [], asks: 0, asksUsed: 0, refutes: 0, refutesUsed: 0, evidence: [], log: [], whisper: null, adoptedCount: 0 }
}

// 议题池：按节点/旬挑，保证每次升帐都有 3 件可议的事
const POOL = [
  {
    kind: 'report', title: '邻县官军的实数', actor: '斥候回报', inXun: 1,
    text: '斥候说邻县来了官军，一路人报三百、一路人报八百，差得太远。军师的说法也不一样。',
    claims: [
      { key: 'a', stance: '务实', label: '按八百人备战', confidence: 78, reason: '三路斥候里有两路报了八百，且驿道上粮车数对得上八百人的量。', basis: { source: '驿道粮车', value: 800 } },
      { key: 'b', stance: '激进', label: '主动出城迎击', confidence: 55, reason: '官军远来疲敝，趁他没扎稳先打一顿，比等他围城强。', basis: { source: '驿道民夫口供', value: 500 } },
      { key: 'c', stance: '道门', label: '先做符水稳人心', confidence: 40, reason: '人心一乱，城防做得再好也没人守。', basis: { source: '里中传言', value: 0 } },
    ],
    rebut: [{ by: '', text: '你拿什么担保是八百？上回你说三百，结果来了九百。' }],
    responses: [
      { key: 'force', label: '照八百备战', effect: '城防 +，追剿压力 +5' },
      { key: 'wait', label: '先看清再说', effect: '政令 −1，卷宗 +1 条证据' },
    ],
  },
  {
    kind: 'offer', title: '樊家坞遣人来谈', actor: '樊家使者', inXun: 0,
    text: '樊家的使者带了两车粮进城，说坞主愿借粮三千石，条件是往后不许你的兵过坞前的大路。',
    claims: [
      { key: 'a', stance: '亲官', label: '收下粮，答应借路', confidence: 62, reason: '粮是眼下最缺的，一条路换三千石，划得来。', basis: { source: '使者随行账目', value: 3000 } },
      { key: 'b', stance: '激进', label: '扣下使者，直接攻坞', confidence: 48, reason: '坞里钱粮比三千石多十倍，坞墙也就三丈高。', basis: { source: '坞中逃奴', value: 1200 } },
      { key: 'c', stance: '务实', label: '压价：要粮不要路', confidence: 66, reason: '他要的是安稳，你要的是粮，路的事可以含糊过去。', basis: { source: '市上粮价', value: 2400 } },
    ],
    rebut: [{ by: '', text: '含糊过去？樊家的账房比你想的精，白纸黑字写得清清楚楚。' }],
    responses: [
      { key: 'force', label: '收粮', effect: '粮 +3000，追剿压力 +8' },
      { key: 'refuse', label: '退回去', effect: '威望 +5，樊家记恨' },
    ],
  },
  {
    kind: 'march', title: '郡兵几时到城下', actor: '烽燧', inXun: 2,
    text: '北岗烽燧举了火，郡兵已过三鸦路，按脚程两旬之内到城下。',
    claims: [
      { key: 'a', stance: '务实', label: '闭门坚守，先囤粮', confidence: 72, reason: '城里粮还够九旬，守住就行，野战你没胜过。', basis: { source: '官仓清册', value: 9 } },
      { key: 'b', stance: '激进', label: '半路设伏', confidence: 58, reason: '三鸦路口窄，一千人进去只能排成一条线。', basis: { source: '猎户口述', value: 1 } },
      { key: 'c', stance: '亲官', label: '先送钱帛买他一旬', confidence: 35, reason: '郡里要的是不出事，钱到位他未必真想打。', basis: { source: '县吏私信', value: 0 } },
    ],
    rebut: [{ by: '', text: '买？上回送的钱进了谁的袖子，你我都清楚。' }],
    responses: [
      { key: 'force', label: '闭门坚守', effect: '守城预案 → 闭门坚守' },
      { key: 'strike', label: '出城迎击', effect: '守城预案 → 出城迎击，折损风险 +' },
    ],
  },
  {
    kind: 'matter', title: '仓里的粮还能吃几旬', actor: '仓曹', inXun: 0,
    text: '仓曹报：按现在的吃法，粮只剩九旬；再收流民，只够六旬。',
    claims: [
      { key: 'a', stance: '务实', label: '减流民口粮', confidence: 60, reason: '先保住城里的人，外面的人少一口不至于死。', basis: { source: '仓曹清册', value: 6 } },
      { key: 'b', stance: '道门', label: '开仓放粮，人比粮要紧', confidence: 70, reason: '太平道靠的就是这个名声；名声散了，粮再多也没人替你守城。', basis: { source: '道坛名册', value: 0 } },
      { key: 'c', stance: '激进', label: '去邻乡征粮', confidence: 64, reason: '邻乡三个里有余粮，派一部队去，两旬就回。', basis: { source: '邻乡田册', value: 3 } },
    ],
    rebut: [{ by: '', text: '征粮？上一次征粮，回来的兵比去的少了三成。' }],
    responses: [
      { key: 'force', label: '开仓', effect: '信众 +，粮 −，道心 +' },
      { key: 'save', label: '省着吃', effect: '道心 −5，粮耗 −' },
    ],
  },
  {
    kind: 'offer', title: '长社要不要出兵', actor: '神上使张曼成', inXun: 3,
    text: '张曼成遣人来：长社被围，要你出两千人赴援，战后分你颍川三县。',
    claims: [
      { key: 'a', stance: '道门', label: '出兵赴援', confidence: 68, reason: '同为黄巾，见死不救，往后谁还认你这个渠帅。', basis: { source: '神上使令', value: 2000 } },
      { key: 'b', stance: '务实', label: '只送粮，不送兵', confidence: 74, reason: '长社那仗史书上是大败，兵送去就回不来了。', basis: { source: '军中老卒', value: 0 } },
      { key: 'c', stance: '激进', label: '趁虚取邻县', confidence: 52, reason: '官军都去长社了，邻县是空的。', basis: { source: '斥候回报', value: 300 } },
    ],
    rebut: [{ by: '', text: '不去，往后郡里传的是「某某渠帅缩在城里」。' }],
    responses: [
      { key: 'force', label: '出兵', effect: '兵 −2000，威望 +12' },
      { key: 'refuse', label: '只送粮', effect: '粮 −1500，道心 −3' },
    ],
  },
]

function build(talentList) {
  const seats = talentList.slice(0, 3).map(seatOf)
  if (!seats.length) return { ...defaultCouncil(), xun: X.xun, seats: [] }
  const pick = POOL.slice(0, 3).map((p, i) => {
    const claims = p.claims.slice(0, seats.length >= 3 ? 3 : 2).map((c, k) => {
      const s = seats[k % seats.length]
      return {
        id: `cl${i + 1}-${c.key}`, key: c.key, talentId: s.id, name: s.name, stance: c.stance || s.stance,
        label: c.label, confidence: c.confidence, reason: c.reason, refuted: false, revealed: false,
        basis: { source: '', value: 0 }, _basis: c.basis,
      }
    })
    return {
      id: `m${i + 1}`, kind: p.kind, title: p.title, actor: p.actor, text: p.text, inXun: p.inXun,
      done: false, adopted: null, adoptedKey: null, adoptRate: 0, claims,
      rebut: p.rebut.map(r => ({ by: r.by || claims[0]?.name || '在座的人', text: r.text })),
      responses: p.responses.map(r => ({ ...r })),
    }
  })
  return {
    xun: X.xun, seats, matters: pick, asks: 3, asksUsed: 0, refutes: 2, refutesUsed: 0,
    evidence: X.evidence.slice(-6), log: [], adoptedCount: 0,
    whisper: seats[1] ? { talentId: seats[1].id, name: seats[1].name, por: seats[1].por, text: '主公，方才那话我没敢在堂上说：仓里的数，仓曹报少了。' } : null,
  }
}

export function ensureCouncil(e, force = false) {
  const roster = e?.patch?.talent?.roster || []
  if (force || !X.council || X.council.xun !== X.xun) X.council = build(roster)
  X.council.evidence = X.evidence.slice(-6)
  return X.council
}
export const councilView = () => X.council || defaultCouncil()

const allClaims = () => (X.council?.matters || []).flatMap(m => m.claims.map(c => ({ m, c })))
function findClaim(id) { return allClaims().find(x => x.c.id === id) || null }

// ---------------- 命令 ----------------
export const handlers = {
  'council.open'(payload = {}) {
    const e = env()
    const K = ensureCouncil(e)
    if (payload.refresh) { X.council = null; ensureCouncil(e, true) }
    return { e, data: { council: X.council } }
  },
  'council.ask'(payload = {}) {
    const e = env(); const K = ensureCouncil(e)
    const hit = findClaim(payload.claimId)
    if (!hit) return { fail: bad('BAD', '没有这条主张') }
    if (K.asks <= 0) return { fail: bad('LIMIT', '本旬追问用完了') }
    const { c, m } = hit
    if (c.revealed) return { e, data: { line: c._asked || '这话我已经说过一遍了。', council: K } }
    c.revealed = true
    if (c._basis) c.basis = { source: c._basis.source || '口供', value: c._basis.value || 0 }
    K.asks -= 1; K.asksUsed += 1
    const line = c.basis.value
      ? `是${c.basis.source}的账：实数约 ${c.basis.value}${m.kind === 'report' ? ' 人' : ''}，不是空口说的。`
      : `这事是我在${c.basis.source || '城里'}听来的，没凭据，主公要我再去看一趟也行。`
    c._asked = line
    K.log.push({ q: `你说「${c.label}」，这话从哪来的？`, a: line })
    return { e, data: { line, claimId: c.id, revealed: true, asks: K.asks, asksUsed: K.asksUsed, council: K } }
  },
  'council.refute'(payload = {}) {
    const e = env(); const K = ensureCouncil(e)
    const hit = findClaim(payload.claimId)
    if (!hit) return { fail: bad('BAD', '没有这条主张') }
    if (K.refutes <= 0) return { fail: bad('LIMIT', '本旬对质用完了') }
    const ev = (X.evidence || []).find(x => x.id === payload.evidenceId) || K.evidence[0]
    if (!ev) return { fail: bad('BAD', '卷宗里没有这件证据') }
    const { c, m } = hit
    K.refutes -= 1; K.refutesUsed += 1
    const power = (ev.reliable || 0) * 100
    const ok = power + 6 >= c.confidence && !c.refuted
    if (ok) {
      c.refuted = true
      c.confidence = clamp(Math.round(c.confidence * 0.55), 0, 100)
      m.adoptRate = clamp((m.adoptRate || 0) + 15, 0, 100)          // 驳倒一个人，往后采纳更稳
      K.log.push({ q: `以「${ev.title}」对质${c.name}`, a: `驳倒了：${ev.text}` })
    } else {
      c.confidence = clamp(c.confidence + 4, 0, 100)
      m.adoptRate = clamp((m.adoptRate || 0) - 5, 0, 100)
      K.log.push({ q: `以「${ev.title}」对质${c.name}`, a: '没驳倒，他反倒更硬气了。' })
    }
    const line = ok
      ? `（${ev.title}）……这、这是哪来的？主公，我认了：${ev.text}`
      : `${ev.title}？这算什么凭据。主公，我方才说的，一个字都不改。`
    return { e, data: { hit: ok, line, claimId: c.id, evidenceId: ev.id, refuted: c.refuted, refutes: K.refutes, refutesUsed: K.refutesUsed, council: K } }
  },
  'council.adopt'(payload = {}) {
    const e = env(); const K = ensureCouncil(e)
    const m = (K.matters || []).find(x => x.id === payload.matterId)
    if (!m) return { fail: bad('BAD', '没有这件议题') }
    if (m.done) return { fail: bad('BAD', '这件已经议定了') }
    const c = m.claims.find(x => x.id === payload.claimId) || m.claims.find(x => x.key === payload.claimId)
    if (!c) return { fail: bad('BAD', '这件议题下没有这条主张') }
    m.done = true; m.adopted = c.id; m.adoptedKey = c.key
    m.adoptRate = clamp(Math.round(c.confidence + (c.refuted ? -35 : 0) + (m.adoptRate || 0) / 3), 0, 100)
    const p = e.patch.player
    if (c.stance === '激进') p.stats.pressure = clamp(p.stats.pressure + 4, 0, 100)
    p.stats.prestige += 2
    const t = (e.patch.talent.roster || []).find(x => x.id === c.talentId)
    if (t) t.loyalty = clamp((t.loyalty || 60) + 5, 0, 100)
    K.adoptedCount = (K.adoptedCount || 0) + 1
    applyMatter(e, m, c.key)
    K.log.push({ q: `采纳${c.name}之议：${c.label}`, a: `按 ${m.adoptRate}% 的把握办。` })
    pushLog(`廷议：采纳${c.name}之议「${c.label}」（把握 ${m.adoptRate}%）`, '廷议')
    return { e, data: { caught: false, matter: m, claim: c, adoptRate: m.adoptRate, council: K } }
  },
  'council.overrule'(payload = {}) {
    const e = env(); const K = ensureCouncil(e)
    const m = (K.matters || []).find(x => x.id === payload.matterId)
    if (!m) return { fail: bad('BAD', '没有这件议题') }
    const r = m.responses.find(x => x.key === payload.key)
    if (!r) return { fail: bad('BAD', '没有这个拍案选项') }
    m.done = true; m.adopted = null; m.adoptedKey = r.key
    const p = e.patch.player
    p.stats.prestige += 3
    for (const t of (e.patch.talent.roster || [])) t.loyalty = clamp((t.loyalty || 60) - 2, 0, 100)
    applyMatter(e, m, r.key)
    K.log.push({ q: `拍案：${r.label}`, a: '没人再加威信，在座各人忠诚 −2。' })
    pushLog(`廷议：主公拍案「${r.label}」`, '廷议')
    return { e, data: { caught: false, matter: m, key: r.key, council: K } }
  },
}

// 采纳/拍案之后的小效果（不做成完整政令系统，只让数字有反馈）
function applyMatter(e, m, key) {
  const p = e.patch.player
  if (m.kind === 'matter' && key === 'force') { p.res.grain = Math.max(0, p.res.grain - 600); p.res.followers += 120; p.stats.daoXin = clamp(p.stats.daoXin + 4, 0, 100) }
  if (m.kind === 'matter' && key === 'save') p.stats.daoXin = clamp(p.stats.daoXin - 5, 0, 100)
  if (m.kind === 'offer' && (key === 'force' || key === 'a') && m.title.includes('樊')) { addGrain(p, 3000); p.stats.pressure = clamp(p.stats.pressure + 8, 0, 100) }
  if (m.kind === 'offer' && key === 'refuse') p.stats.prestige += 5
  if (m.kind === 'march' && key === 'force') p.defensePlan = 'closed'
  if (m.kind === 'march' && key === 'strike') p.defensePlan = 'sortie'
  if (m.kind === 'report' && key === 'wait') p.stats.policy -= 1
}
function addGrain(p, v) { const cap = p.caps?.grain || 1e9; p.res.grain = Math.min(cap, (p.res.grain || 0) + v) }
