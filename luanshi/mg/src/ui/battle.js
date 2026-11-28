// 战斗（R-23-84）：布阵 → 前三回合回放 → 临阵抉择 → 后三回合回放 → 战报。结算全在服务端，这里只把回合记录演出来。
import { PIXI, sprite, text, rect, tex } from '../px.js'
import { store } from '../../../src/store.js'
import { send } from '../../../src/api/index.js'
import { C, nf, btn, modal, closeLayer, toast, run, tappable, view, paper } from './kit.js'
import { medal, chip, flow, para, section, reward, card } from './common.js'
const UNIT_ICON = { daozhong: 1, daodun: 2, maoji: 3, gong: 4, nu: 5, jiashi: 6, lishi: 7, qi: 8, xiangyong: 1, buqu: 2, kou: 1 }
const UNIT_NAME = { daozhong: '道众', daodun: '刀盾', maoji: '矛戟', gong: '弓手', nu: '弩手', jiashi: '甲士', lishi: '力士', qi: '骑兵', xiangyong: '乡勇', buqu: '部曲', kou: '山寇' }
const POS = { front: '前军', mid: '中军', rear: '后军' }
const TER = { p: '平原', h: '丘陵', m: '山地', b: '渡口', r: '大路', g: '关隘', s: '据点', city: '城下' }
const KIND = { siege: '守城', normal: '征战', intercept: '截击' }

export function resumeBattle(b) { if (b.stage === 'prep') return openBattle2(b); return replay(b, 0) }
export function openBattle2(b, manual = false) {
  // 郡兵来攻：先给一键「照预案守城」，想自己布阵再进三营布阵（全链路试玩：旧版布阵太绕）
  if (b.kind === 'siege' && !manual) {
    const { VW } = view(), men = (b.foe.camps || []).reduce((a, c) => a + (c.men || 0), 0), mine = (b.me.camps || []).reduce((a, c) => a + (c.men || 0), 0)
    const tacN = (store.get('army')?.tactics || []).find(t => t.key === b.advice.tactic)?.name || '军师的战术'
    return card({ kind: '郡兵来攻', title: `${b.foe.name}到了城下`, vertical: true, extra: [para(`敌约 ${nf(Math.round(men / 50) * 50)} 人，我守城 ${nf(mine)} 人。
守城预案里三营已经编好：${b.me.camps.map(c => `${POS[c.pos]}${UNIT_NAME[c.unit] || ''}`).join('、')}。
${b.advice.text}`, VW - 64, { size: 13, lh: 20 })],
      buttons: [btn(`照预案守城（${tacN}）`, async () => { const env = await run(send('battle.prep', { battleId: b.id, formation: b.me.formation || 'square', tactic: b.advice.tactic })); if (!env) return; closeLayer(); replay(env.data.battle || store.get('battle') || store.get('lastBattle'), 0) }, { main: true, h: 42, w: VW - 64 }),
        btn('我自己布阵', () => { closeLayer(); openBattle2(b, true) }, { h: 36, w: VW - 64 })] })
  }
  const { VW, VH } = view(), A = store.get('army')
  const M = modal({ w: VW, h: VH, dim: .92 }); M.panel.y = 0; M.panel.removeChildren()
  M.panel.addChild(rect(VW, VH, 0x1c120c)); M.panel.addChild(sprite('assets/ui2/bg_drill.webp', { w: VW, ax: 0, ay: 0, alpha: .22 }))
  let y = 30
  const head = text(`${KIND[b.kind] || '战斗'} · ${TER[b.terrain] || ''}${b.ambush ? ' · 设伏' : ''}`, { size: 20, color: 0xe3ad2e, bold: true }); head.x = 16; head.y = y; M.panel.addChild(head); y += 34
  // 双方编成（每营三行：兵种 / 人数 / 将领·适性，窄屏不互相压）
  const side = (title, camps, mine) => {
    const w = VW - 32, c = new PIXI.Container(); c.addChild(paper(w, 92, { r: 6, tone: mine ? 'silk' : 'lacquer', line: mine ? 0x8a6a3a : 0xc9a35a }))
    const t = text(title, { size: 13, color: mine ? C.ink : 0xf6e3b4, bold: true }); t.x = 10; t.y = 6; c.addChild(t)
    camps.forEach((cp, k) => { const x = 10 + k * (w - 20) / 3; const ic = sprite(`assets/ui/unit_${UNIT_ICON[cp.unit] || 1}.webp`, { w: 30, ax: 0, ay: 0 }); ic.x = x; ic.y = 28; c.addChild(ic)
      const tt = text(`${POS[cp.pos]} ${UNIT_NAME[cp.unit] || cp.unit}\n${mine || b.foeIntel === 'detail' ? nf(cp.men) : '约 ' + nf(Math.round(cp.men / 50) * 50)} 人${cp.genName || (mine && cp.apt) ? '\n' + [cp.genName, mine && cp.apt ? '适性' + cp.apt : ''].filter(Boolean).join(' · ') : ''}`, { size: 11, color: mine ? C.ink : 0xf3e3bd, lh: 16, wrap: (w - 20) / 3 - 36 }); tt.x = x + 34; tt.y = 28; c.addChild(tt) })
    c.bh = 92; return c
  }
  const foeBox = side(`敌 · ${b.foe.name}`, b.foe.camps, false); foeBox.x = 16; foeBox.y = y; M.panel.addChild(foeBox); y += 100
  const meBox = side(`我 · ${b.me.name}${b.me.bonds?.length ? ' · 缘分：' + b.me.bonds.map(x => x.name).join('、') : ''}`, b.me.camps, true); meBox.x = 16; meBox.y = y; M.panel.addChild(meBox); y += 104
  // 阵型、战术
  let form = b.me.formation || 'square', tac = b.advice.tactic
  const forms = A.formations || [], tacs = A.tactics || []
  const area = new PIXI.Container(); area.y = y; M.panel.addChild(area)
  const lead = A.troops.find(t => t.id === b.troopId)?.lineupView
  const draw = () => {
    area.removeChildren(); let yy = 0
    const ft = text('阵型', { size: 14, color: 0xf6e3b4, bold: true }); ft.x = 16; area.addChild(ft); yy += 22
    const fl = flow(forms.map(f => { const ok = lead?.formations?.find(x => x.key === f.key)?.ok ?? f.need === 0; return chip(`${f.name}${ok ? '' : '（统兵' + f.need + '）'}`, () => { form = f.key; draw() }, { on: form === f.key, dis: !ok, size: 13 }) }), VW - 32, 6); fl.x = 16; fl.y = yy; area.addChild(fl); yy += fl.bh + 4
    const fd = para(forms.find(f => f.key === form)?.text || '', VW - 32, { size: 11, color: 0xd9c08a }); fd.x = 16; fd.y = yy; area.addChild(fd); yy += fd.height + 10
    const tt = text('战术', { size: 14, color: 0xf6e3b4, bold: true }); tt.x = 16; tt.y = yy; area.addChild(tt); yy += 22
    const tl = flow(tacs.map(t => chip(t.name + (t.key === b.advice.tactic ? ' ★' : ''), () => { tac = t.key; draw() }, { on: tac === t.key, size: 13 })), VW - 32, 6); tl.x = 16; tl.y = yy; area.addChild(tl); yy += tl.bh + 4
    const td = para(`${tacs.find(t => t.key === tac)?.text || ''}\n${b.advice.text}（★ 为军师建议）`, VW - 32, { size: 11, color: 0xd9c08a }); td.x = 16; td.y = yy; area.addChild(td)
  }
  draw()
  const go = btn('出战', async () => {
    const env = await run(send('battle.prep', { battleId: b.id, formation: form, tactic: tac }))
    if (!env) return
    closeLayer(); replay(env.data.battle || store.get('battle') || store.get('lastBattle'), 0)
  }, { main: true, w: 200, h: 48, size: 18 }); go.x = (VW - go.bw) / 2; go.y = VH - 80; M.panel.addChild(go)
}

// 回放：from = 从第几条回合记录开始放
function replay(b, from) {
  if (!b) return
  const { VW, VH } = view(), M = modal({ w: VW, h: VH, dim: .95 }); M.panel.y = 0; M.panel.removeChildren()
  M.panel.addChild(rect(VW, VH, 0x1c120c)); { const bg = new PIXI.Sprite(PIXI.Texture.EMPTY); bg.alpha = .2; M.panel.addChild(bg)   // 背景铺满整屏（横图按高度放大、居中裁）
    tex(b.terrain === 'city' ? 'assets/scenes/n3.webp' : 'assets/ui2/bg_drill.webp').then(t => { if (!t || bg.destroyed) return; bg.texture = t; const k = Math.max(VW / t.width, VH / t.height); bg.scale.set(k); bg.x = (VW - t.width * k) / 2; bg.y = (VH - t.height * k) / 2 }) }
  const title = text('', { size: 18, color: 0xe3ad2e, bold: true }); title.x = 16; title.y = 26; M.panel.addChild(title)
  // 方阵：敌在上（后、中、前），我在下（前、中、后）
  const blocks = {}
  const mk = (who, cp, k, y) => {
    const c = new PIXI.Container(); c.x = 16 + k * (VW - 32) / 3; c.y = y
    const w = (VW - 32) / 3 - 8
    c.addChild(rect(w, 92, who === 'me' ? 0x2a3a1a : 0x3a1a14, { r: 6, alpha: .85, line: [1, who === 'me' ? 0x7a9a4a : 0xc0502a] }))
    const grid = new PIXI.Container(); grid.x = 6; grid.y = 6; c.addChild(grid)
    const n = Math.max(1, Math.min(12, Math.round(cp.start / 60)))
    for (let q = 0; q < n; q++) { const s = sprite(`assets/ui/unit_${UNIT_ICON[cp.unit] || 1}.webp`, { w: 20, ax: 0, ay: 0 }); s.x = (q % 6) * (w - 12) / 6; s.y = Math.floor(q / 6) * 22; grid.addChild(s) }
    const t = text(`${POS[cp.pos]} ${UNIT_NAME[cp.unit] || ''}${cp.genName ? ' · ' + cp.genName : ''}`, { size: 10, color: 0xf6e3b4, bold: true }); t.x = 6; t.y = 52; c.addChild(t)
    const barBg = rect(w - 12, 6, 0x000000, { r: 3, alpha: .5 }), bar = rect(w - 12, 6, who === 'me' ? 0x7ac04a : 0xd0502a, { r: 3 }); barBg.x = bar.x = 6; barBg.y = bar.y = 70; c.addChild(barBg, bar)
    const mt = text('', { size: 11, color: 0xfff1d0, bold: true }); mt.x = 6; mt.y = 76; c.addChild(mt)
    M.panel.addChild(c); blocks[who + cp.pos] = { c, bar, mt, w: w - 12, start: cp.start, grid, n }
  }
  b.foe.camps.slice().reverse().forEach((cp, k) => mk('foe', cp, k, 70))       // 后、中、前
  b.me.camps.forEach((cp, k) => mk('me', cp, k, VH * .52))                       // 前、中、后
  const mid = text('⚔', { size: 36, color: 0xe3ad2e }); mid.x = VW / 2 - mid.width / 2; mid.y = VH * .38; M.panel.addChild(mid)
  const feed = new PIXI.Container(); feed.y = VH * .72; M.panel.addChild(feed)
  const banner = text('', { size: 16, color: 0xfff1d0, bold: true, stroke: [0x5b1a0c, 3] }); banner.y = VH * .44; M.panel.addChild(banner)
  const setMen = (who, pos, men) => { const B = blocks[who + pos]; if (!B) return; const k = Math.max(0, men / Math.max(1, B.start)); B.bar.width = Math.max(1, B.w * k); B.mt.text = nf(men); B.grid.children.forEach((s, q) => { s.alpha = q < Math.ceil(B.n * k) ? 1 : .15 }) }
  const prev = from > 0 ? b.rounds[from - 1] : null
  for (const [k, cp] of b.me.camps.entries()) setMen('me', cp.pos, prev ? prev.me[k] : cp.start)
  for (const [k, cp] of b.foe.camps.entries()) setMen('foe', cp.pos, prev ? prev.foe[k] : cp.start)
  // 播放队列
  const q = []
  for (let i = from; i < b.rounds.length; i++) { const rd = b.rounds[i]; q.push({ round: rd }); for (const e of rd.ev) q.push({ ev: e, rd }); q.push({ end: rd }) }
  let t0 = 0, idx = 0, skipping = false
  const lines = []
  const say = (s, col = 0xf3e3bd) => { lines.unshift(s); feed.removeChildren(); lines.slice(0, 5).forEach((l, n) => { const t = text(l, { size: 12, color: n ? 0xb8a888 : col, wrap: VW - 32 }); t.x = 16; t.y = n * 18; feed.addChild(t) }) }
  const step = () => {
    const it = q[idx++]; if (!it) return finish()
    if (it.round) { title.text = it.round.r === 3.5 ? '伏兵' : `第 ${Math.floor(it.round.r)} / 6 回合`; return }
    if (it.end) { it.end.me.forEach((m, k) => setMen('me', b.me.camps[k].pos, m)); it.end.foe.forEach((m, k) => setMen('foe', b.foe.camps[k].pos, m)); return }
    const e = it.ev, who = e.side, other = who === 'me' ? 'foe' : 'me'
    if (e.fire) { banner.text = e.notes[0]; banner.x = VW / 2 - banner.width / 2; say(e.notes[0], e.fire > 0 ? 0x9ad07a : 0xff9a7a); return }
    const src = blocks[who + e.pos], dst = blocks[other + e.tgt]
    if (src && !src.c.destroyed) { src.c.alpha = .6; setTimeout(() => { if (!src.c.destroyed) src.c.alpha = 1 }, 200) }
    if (dst && e.kills != null) { const f = text(`−${nf(e.kills)}`, { size: 16, color: who === 'me' ? 0xffd27a : 0xff7a5a, bold: true, stroke: [0x1c120c, 3] }); f.x = dst.c.x + dst.w / 2; f.y = dst.c.y + 20; M.panel.addChild(f); let life = 0; const fl = () => { if (f.destroyed) return PIXI.Ticker.shared.remove(fl); life++; f.y -= .6; f.alpha = 1 - life / 50; if (life > 50) { PIXI.Ticker.shared.remove(fl); f.destroy() } }; PIXI.Ticker.shared.add(fl) }
    const tag = e.counter > 0 ? '（克制 +20%）' : e.counter < 0 ? '（被克 −20%）' : ''
    if (e.notes?.length) { banner.text = `${who === 'me' ? '' : '敌 · '}${e.notes.join('、')}`; banner.x = VW / 2 - banner.width / 2 }
    if (e.kills != null) say(`${who === 'me' ? '我' : '敌'}${POS[e.pos]}${UNIT_NAME[e.unit] || ''} → ${who === 'me' ? '敌' : '我'}${POS[e.tgt]}，杀伤 ${nf(e.kills)}${tag}`, who === 'me' ? (e.counter > 0 ? 0x9ad07a : 0xf3e3bd) : (e.counter > 0 ? 0xff9a7a : 0xe8c8a8))
    else if (e.notes?.length) say(e.notes.join('、'))
  }
  const tick = () => { if (M.panel.destroyed) return PIXI.Ticker.shared.remove(tick); const now = performance.now(); if (skipping) { while (!done && idx <= q.length) step(); return }   /* 多走一步才会调到 finish（原来点「跳过」后卡在最后一回合） */ if (now - t0 > 420) { t0 = now; step() } }
  PIXI.Ticker.shared.add(tick)
  const skip = btn('跳过', () => { skipping = true }, { h: 36, w: 90 }); skip.x = VW - 106; skip.y = 22; M.panel.addChild(skip)
  let done = false
  const finish = () => {
    if (done) return; done = true; PIXI.Ticker.shared.remove(tick)
    const cur = store.get('battle')
    if (cur && cur.id === b.id && cur.stage === 'choice') return midChoice(cur)   // 抉择卡叠在战场上，不先关回放
    const res = b.result || store.get('lastBattle')?.result
    closeLayer(); if (res) report(b, res)
  }
}
function midChoice(b) {
  const c = b.pending, { VW } = view()
  let chosen = false, cardOpen = true
  // 选完：关掉抉择卡和下面的战场，再从第 3 回合接着放；卡片被点空白关掉时按军师建议
  const pick = async k => { if (chosen) return; chosen = true; PIXI.Ticker.shared.remove(cd); if (cardOpen) { cardOpen = false; closeLayer() } const env = await run(send('battle.choice', { battleId: b.id, seg: 3, choice: k })); closeLayer(); if (env) replay(env.data.battle, 3) }
  const t = text('', { size: 13, color: C.red2, bold: true })
  card({ kind: '临阵抉择', title: c.title, body: c.text, extra: [t], vertical: true, onClose: () => { cardOpen = false; if (!chosen) pick(c.advisorPick) },
    buttons: c.options.map(([, label], k) => btn(label + (k === c.advisorPick ? '  〔军师建议〕' : ''), () => pick(k), { main: k === c.advisorPick, w: VW - 64, h: 44 })) })
  let t0 = performance.now()
  const cd = () => { if (t.destroyed) return PIXI.Ticker.shared.remove(cd); const l = Math.max(0, 10 - (performance.now() - t0) / 1000); t.text = `${Math.ceil(l)} 秒内不选，按军师建议`; if (l <= 0) pick(c.advisorPick) }
  PIXI.Ticker.shared.add(cd)
}
function report(b, res) {
  const items = [res.win ? '胜' : res.draw ? '平' : '败', `折损 ${nf(res.lost)} 人`, ...(res.saved ? [`救回 ${nf(res.saved)}`] : []), ...Object.entries(res.loot || {}).filter(([k, v]) => v && k !== 'captive').map(([k, v]) => `${{ grain: '粮', coin: '钱帛', wood: '木石', iron: '铁' }[k] || k} +${nf(v)}`), ...(res.loot?.captive ? [`俘获 ${res.loot.captive}`] : [])]
  if (res.win) reward({ title: res.text, img: 'assets/ui2/tok_army.webp', items: [...items, res.why], seal: '克敌' })
  else card({ kind: '战报', title: res.text, body: `${items.join(' · ')}\n${res.why}`, buttons: [btn('收兵', closeLayer, { main: true, h: 38 })] })
}
