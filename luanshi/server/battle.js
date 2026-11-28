// 战斗（R-23-84）：prep 布阵 → 前 3 回合回放 → 临阵抉择 → 后 3 回合 → 战报。
// 前端消费方：mg/src/ui/battle.js（b.kind/terrain/foe.camps/me.camps/advice/rounds/pending/result，res.win/draw/lost/loot/text/why）。
import { C, X, env, bad, pushLog, uid, clamp, addRes } from './core.js'
import { cmdBase } from './core.js'

const UNIT_NAME = { daozhong: '道众', daodun: '刀盾', maoji: '矛戟', gong: '弓手', nu: '弩手', jiashi: '甲士', lishi: '力士', qi: '骑兵', xiangyong: '乡勇', buqu: '部曲', kou: '山寇' }
const POS = ['front', 'mid', 'rear']

function rnd(seed) { let a = seed >>> 0; return () => { a = (a * 1103515245 + 12345) & 0x7fffffff; return a / 0x7fffffff } }

function campsOf(units, men) {
  const keys = Object.keys(units || {}).filter(k => units[k] > 0).slice(0, 3)
  if (!keys.length) return [{ unit: 'daozhong', pos: 'front', men, start: men }]
  const total = keys.reduce((a, k) => a + units[k], 0) || 1
  return keys.map((k, i) => {
    const m = Math.max(20, Math.round(men * units[k] / total))
    return { unit: k, pos: POS[i] || 'rear', men: m, start: m, apt: 60 + i * 5 }
  })
}

// 郡兵讨伐（mock 的 startRaid 触发）→ 前端可回放的战斗
export function fromRaid(raw, e) {
  const p = e.patch.player, tr = e.patch.army.troops[0] || { units: {} }
  const enemy = Math.max(200, raw?.enemy?.power || 400)
  const mine = Math.max(100, raw?.mine || 300)
  const foeMen = Math.round(enemy * 2)
  return {
    id: raw?.id || uid('b'), v: 2, seg: 0, raid: true, kind: 'normal', terrain: 'p', ambush: false,
    troopId: tr.id || 't1',
    foe: { name: '郡兵', foeIntel: 'rough', camps: [{ unit: 'buqu', pos: 'front', men: Math.round(foeMen * 0.6), start: Math.round(foeMen * 0.6) }, { unit: 'gong', pos: 'mid', men: Math.round(foeMen * 0.4), start: Math.round(foeMen * 0.4) }] },
    me: { name: tr.name || '前部', formation: 'square', bonds: [], camps: campsOf(tr.units, mine) },
    advice: { tactic: 'hold', text: '军师：他远来，先守后动，等他冲两回再压上。' },
    stage: 'prep', rounds: [], pending: null, result: null, enemyPower: enemy, createdAt: Date.now(),
  }
}

function roundOf(b, r, seed, mod = {}) {
  const R = rnd(seed * 1000 + Math.round(r * 10))
  const prevMe = b._snap?.me || b.me.camps.map(c => c.start)
  const prevFoe = b._snap?.foe || b.foe.camps.map(c => c.start)
  const ev = []
  const me = prevMe.slice(), foe = prevFoe.slice()
  const formBonus = (b.me.formation === 'crane' ? 1.1 : b.me.formation === 'fish' ? 1.15 : b.me.formation === 'long' ? 1.05 : 1) * (mod.atk || 1)
  const tacBonus = { hold: 0.9, press: 1.2, flank: 1.1, fire: 1.25 }[b.advice.tactic] || 1
  const k = (1 + R() * 0.4) * formBonus * tacBonus * (mod.k != null ? mod.k : 1)
  for (let round = 0; round < 3; round++) {
    const who = (round + Math.round(r)) % 2 === 0 ? 'me' : 'foe'
    const from = who === 'me' ? me : foe, to = who === 'me' ? foe : me
    const i = Math.floor(R() * from.length), j = Math.floor(R() * to.length)
    const unit = (who === 'me' ? b.me.camps[i]?.unit : b.foe.camps[i]?.unit) || 'daozhong'
    const kills = Math.max(10, Math.round((from[i] / 12) * (who === 'me' ? k : 1 / k) * 10) / 10 * 10)
    to[j] = Math.max(0, to[j] - kills)
    ev.push({ side: who, pos: POS[i] || 'front', tgt: POS[j] || 'front', unit, kills, counter: who === 'me' ? (k > 1 ? 1 : 0) : (k < 1 ? 1 : 0), notes: [] })
  }
  if (mod.fire) ev.push({ side: 'me', pos: 'mid', tgt: 'front', unit: 'gong', kills: null, counter: 0, fire: 1, notes: ['顺风纵火，敌阵乱了'] })
  return { r, me: me.slice(), foe: foe.slice(), ev, end: { me: me.slice(), foe: foe.slice() } }
}

export const handlers = {
  'battle.prep'(payload = {}) {
    const e = env()
    const b = X.battle
    if (!b) return { fail: bad('BAD', '现在没有战斗') }
    if (payload.battleId && b.id !== payload.battleId) return { fail: bad('BAD', '没有这场战斗') }
    const A = e.patch.army
    const forms = C.formations || []
    const tacs = C.tactics || []
    if (forms.some(f => f.key === payload.formation)) b.me.formation = payload.formation
    if (tacs.some(t => t.key === payload.tactic)) b.advice.tactic = payload.tactic
    const tr = A.troops.find(t => t.id === b.troopId) || A.troops[0]
    if (tr) { tr.lineup = tr.lineup || { formation: b.me.formation }; tr.lineupView = { formation: b.me.formation, ok: true, camps: b.me.camps } }
    const seed = (b.seed = (b.seed || 7) + 1)
    b.rounds = [roundOf(b, 1, seed), roundOf(b, 2, seed), roundOf(b, 3, seed)]
    b._snap = { me: b.rounds[2].me, foe: b.rounds[2].foe }
    b.stage = 'choice'
    b.pending = {
      title: '打到第三合，要不要变阵？',
      text: '两军纠缠在一起。军师说：这时候押上去能打崩他；收一收能少死人。',
      options: [['press', '全军压上'], ['hold', '稳住阵脚'], ['flank', '分兵侧击']],
      advisorPick: 0,
    }
    pushLog(`布阵：${b.me.formation} · 战术 ${b.advice.tactic}`, '战斗')
    return { e, data: { battle: b } }
  },
  'battle.choice'(payload = {}) {
    const e = env()
    const b = X.battle
    if (!b) return { fail: bad('BAD', '现在没有战斗') }
    if (payload.battleId && b.id !== payload.battleId) return { fail: bad('BAD', '没有这场战斗') }
    const choice = typeof payload.choice === 'number' ? payload.choice : 0
    const key = b.pending?.options?.[choice]?.[0] || 'press'
    const seed = (b.seed = (b.seed || 7) + 1)
    const fireUse = b.advice.tactic === 'fire'
    const next = [roundOf(b, 4, seed, { k: key === 'press' ? 1.25 : key === 'flank' ? 1.15 : 0.95, fire: fireUse }),
      roundOf(b, 5, seed + 1, { k: key === 'flank' ? 1.2 : 1 }), roundOf(b, 6, seed + 2, {})]
    b.rounds = [...b.rounds, ...next]
    const meLeft = next[2].me.reduce((a, x) => a + x, 0), foeLeft = next[2].foe.reduce((a, x) => a + x, 0)
    const meStart = b.me.camps.reduce((a, c) => a + c.start, 0), foeStart = b.foe.camps.reduce((a, c) => a + c.start, 0)
    const win = meLeft / Math.max(1, meStart) > foeLeft / Math.max(1, foeStart)
    const draw = Math.abs(meLeft - foeLeft) <= 20
    const lost = Math.max(20, Math.round(meStart - meLeft))
    const saved = Math.round(lost * 0.3)
    const p = e.patch.player
    p.res.soldiers = Math.max(0, Math.floor((p.res.soldiers || 0) - Math.round(lost * 0.5)))
    p.stats.prestige += win ? 8 : 2
    p.stats.daoXin = clamp(p.stats.daoXin + (win ? 5 : -6), 0, 100)
    p.stats.pressure = clamp(p.stats.pressure + (win ? -20 : 5), 0, 100)
    const loot = win ? { grain: 300 + Math.round(foeStart / 3), coin: 200, captive: 0 } : {}
    if (win && b.raid) p.flags?.beatenRaid !== true && (X.flags.beatenRaid = true)
    const result = {
      win: win && !draw, draw, lost, saved, loot,
      text: draw ? '两军打了个平手' : win ? '打退了郡兵' : '讨伐失利',
      why: `我剩 ${meLeft} 人，敌剩 ${foeLeft} 人；${C.tactics?.find(t => t.key === b.advice.tactic)?.name || ''}${key === 'press' ? '、压上' : key === 'flank' ? '、侧击' : '、稳住'}`,
      segs: b.rounds.map(x => ({ r: x.r, me: x.me.reduce((a, y) => a + y, 0), foe: x.foe.reduce((a, y) => a + y, 0) })),
    }
    b.stage = 'done'; b.result = result; b.pending = null
    X.lastBattle = { id: uid('lb'), kind: b.kind, win: result.win, losses: lost, loot, segs: result.segs, result, battleId: b.id, at: Date.now(), xun: X.xun }
    pushLog(`战斗结算：${result.text}（折损 ${lost}）`, '战斗')
    // 清掉 mock 里的讨伐战斗，免得它一直挂着
    if (b.raid) { try { for (let i = 0; i < 3; i++) cmdBase('battle.choice', { battleId: b.id, seg: 3, choice: 0 }) } catch {} }
    X.battle = null
    return { e, data: { battle: b, result, lastBattle: X.lastBattle } }
  },
}

// decorate 用：把 mock 的讨伐战斗翻译成前端能回放的形状
export function patchBattle(e) {
  const raw = e.patch?.battle
  if (raw && raw.kind === 'raid') {
    if (!X.battle || X.battle.id !== raw.id) X.battle = fromRaid(raw, e)
  }
  return X.battle
}
