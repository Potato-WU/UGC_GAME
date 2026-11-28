// 小游戏版弹层（Pixi）。数字、原因、成本一律来自读模型或报价，前端只排版、只发命令。对照网页版 src/ui/overlays.js。
import { PIXI, sprite, text, rect } from '../px.js'
import { store } from '../../../src/store.js'
import { send, quote, config, resetDemo } from '../../../src/api/index.js'
import { left, fmt } from '../../../src/time.js'
import { share, isWx } from '../plat.js'
import { setting, setSetting, resetSettings } from '../settings.js'
import { C, nf, n1, btn, sheet, modal, closeLayer, closeAll, toast, run, tappable, view, paper, scroller, icon, reasonText, hstack, layerOpen } from './kit.js'
import { medal, stars, por, fig, talentCard, tabsBar, chip, flow, vsBar, chart, section, para, card, reward, POST_NAME } from './common.js'
import { pickTalent } from './plot.js'
import { resumeBattle } from './battle.js'
const cfg = () => config()
const resName = k => cfg()?.resNames?.[k] || cfg()?.statNames?.[k] || ({ morale: '军纪' })[k] || k
const ICON_K = { grain: 'grain', coin: 'coin', wood: 'wood', followers: 'followers', soldiers: 'soldiers', daoXin: 'daoXin', pressure: 'pressure', prestige: 'prestige', iron: 'iron', weapon: 'weapon' }

// ===================== 事件卡 / 城中异常 =====================
export function openEvent(e) {
  if (!e) return toast('没有待办')
  if (e.scene && globalThis.__enterScene?.(e)) return   // 有场面的事件到现场去演
  const { VW } = view(), W = VW - 32
  const opts = e.options.map((o, n) => {
    const c = new PIXI.Container(), w = W - 32
    const t = text(o.label + (n === e.advisorPick ? '  〔军师建议〕' : ''), { size: 14, color: C.ink, bold: true, wrap: w - 20 })
    const ic = text(o.icons.map(i => `${resName(i.k)}${i.up ? '↑' : '↓'}`).join(' '), { size: 11, color: C.dim, wrap: w - 20 })
    const h = t.height + ic.height + 18
    c.addChild(rect(w, h, n === e.advisorPick ? 0xf6e0b0 : 0xf3e6c4, { r: 6, line: [1.5, n === e.advisorPick ? C.red2 : 0x8a6a3a] })); t.x = 10; t.y = 7; ic.x = 10; ic.y = t.height + 10; c.addChild(t, ic); c.bw = w; c.bh = h
    return tappable(c, async () => { if (await run(send('event.decide', { instanceId: e.id, option: n }), `已决定：${o.label}`)) { closeLayer(); globalThis.__guide?.('event') } })
  })
  const adv = hstack([medal({ por: 'adviser' }, 34), para(`军师：${e.advisor || ''}`, W - 90, { size: 12, color: C.dim })], 8)
  const extra = [adv, ...(e.history ? [para('史料：' + e.history, W - 32, { size: 11, color: C.dim })] : []), ...opts, para(`超时（${fmt(left(e.expireAt))}后）按「${e.options[e.defaultOption]?.label || ''}」处理。部分后果几旬后才显现。`, W - 32, { size: 11, color: C.dim })]
  card({ kind: `${e.kind === 'major' ? '大事件' : '小事件'} · ${e.time}`, title: e.title, body: e.body, img: `assets/scenes/${e.kind === 'major' ? 'n' + (store.meta.node?.id || 1) : e.art || 'e1'}.webp`, extra, buttons: [btn('稍后', closeLayer, { h: 36 })] })
}
const ANOM = { scout: ['城外出现官军斥候', '城东土坡上有人来回张望，看衣甲是郡兵。'], unrest: ['有人摘下了黄巾', '城南巷口，一个年轻人把黄巾塞进怀里，正往城门走。旁人交头接耳。'], queue: ['粥棚前排起长队', '天刚亮，粥棚前已排到街口，有人在闹。'] }
export function openAnomaly(a) {
  if (a.event) { const e = store.get('events').pending.find(x => x.id === a.event); if (e) return openEvent(e) }
  const [title, body] = ANOM[a.kind] || ['城中所见', '']
  const rep = store.get('advisor')?.report
  const M = card({ kind: '城中所见', title, body, extra: [para(`军师的汇报：${rep?.situation || '—'}`, view().VW - 64, { size: 12, color: C.dim }), para('和军师说的对得上吗？对不上就质问他。', view().VW - 64, { size: 12 })],
    buttons: [btn('关闭', closeLayer, { h: 36 }), btn('质问军师', async () => { const env = await run(send('advisor.challenge', { line: '局势', ref: a.id })); if (env) { closeLayer(); card({ kind: '军师答', title: env.data.caught ? '军师改口了' : '军师坚持原说', body: env.data.reply, buttons: [btn('知道了', closeLayer, { main: true, h: 36 })] }); globalThis.__guide?.('challenge') } }, { main: true, h: 36 })] })
}

// ===================== 招人 =====================
export function openRecruit(tab = '投奔') {
  const T = store.get('talent'), P = store.get('player'), { VW, VH } = view()
  const S = sheet('招人', { h: Math.round(VH * .74), right: text(`令 ${n1(P.stats.policy)}`, { size: 14, color: 0xfff1d0, bold: true }) })
  const tb = tabsBar(['投奔', '传闻', '寻访', '雇工', '俘虏'], tab, t => { closeLayer(); openRecruit(t) }, { w: VW - 24, dots: { 传闻: T.rumors.length } }); tb.x = 12; S.body.addChild(tb)
  const sc = scroller(VW - 24, S.bodyH - 44); sc.x = 12; sc.y = 40; S.body.addChild(sc)
  const add = (n, gap = 10) => { n.y = sc._y || 0; sc.inner.addChild(n); sc._y = n.y + (n.bh || n.height) + gap }
  const W = VW - 24
  if (tab === '投奔') {
    add(para(`每旬刷新 3 人，2 旬不招就离开。名册 ${T.roster.length} / ${P.caps.roster}。`, W, { size: 12, color: 0xd9c08a }))
    const cw = (W - 16) / 3
    add(flow(T.candidates.map(c => talentCard({ ...c, post: '' }, cw, () => talentSheet(c, true), `安家 ${nf(c.fee)}`)), W, 8))
    if (!T.candidates.length) add(para('这一旬没有人来投奔。', W, { color: 0xd9c08a }))
  }
  if (tab === '传闻') {
    if (!T.rumors.length) add(para('暂时没有名人的传闻。', W, { color: 0xd9c08a }))
    for (const r of T.rumors) { const c = cfg().talents.find(t => t.ref === r)
      add(section(W, `${c.name}  ${stars(c.star)}${c.yanyi ? ' · 演义' : ''}`, [para(c.fame, W - 120, { size: 12 }), btn('去请', async () => { const env = await run(send('talent.rumor', { ref: r })); if (env) { closeLayer(); reward({ title: c.name + ' 来投', img: fig(c), items: [c.traits[0][0] + ' ' + c.traits[0][1], stars(c.star)], seal: '得士' }) } }, { main: true, cost: 2, h: 34 })])) }
    add(para(`有名有姓的人按渠帅品级限额：现在最多 ${T.namedCap} 人。`, W, { size: 11, color: 0xd9c08a }))
  }
  if (tab === '寻访') { add(para('派一名人才外出 2 旬，指定一项特长，带回一名该特长的人；星级高一档的机会翻倍。令 2。', W, { size: 13, color: 0xf3e3bd }))
    add(flow(['武艺', '统兵', '游说', '理政', '布道', '冶铁', '营造', '医药', '侦察'].map(k => chip(k, () => pickTalent(`派谁去寻访「${k}」`, t => run(send('talent.search', { talentId: t.id, trait: k }), `${t.name} 出发寻访，2 旬后回来`)))), W)) }
  if (tab === '雇工') { add(para(`集市驿站 3 级后，每旬可雇 1 名工匠，俸禄 ×1.5。${P.actionsLeft.hire ? '本旬还能雇 1 人。' : '本旬不能再雇。'}`, W, { size: 13, color: 0xf3e3bd }))
    add(flow(['冶铁', '军械', '营造', '医药', '酿酒'].flatMap(k => [chip(`${k} · 1 星 100`, async () => { if (await run(send('talent.hire', { trait: k, star: 1 }), '雇到一名工匠')) { closeLayer(); openRecruit('雇工') } }, { dis: !P.actionsLeft.hire }), chip(`${k} · 2 星 250`, async () => { if (await run(send('talent.hire', { trait: k, star: 2 }), '雇到一名工匠')) { closeLayer(); openRecruit('雇工') } }, { dis: !P.actionsLeft.hire })]), W)) }
  if (tab === '俘虏') {
    if (!T.captives.length) add(para('没有俘虏。打赢后有机会俘获敌将。', W, { color: 0xd9c08a }))
    for (const c of T.captives) add(section(W, `${c.name}  ${stars(c.star)}`, [para(`${c.traits[0].key} ${c.traits[0].now} · 忠诚 ${c.loyalty}`, W - 20, { size: 12 }), hstack([
      btn('劝降', async () => { const env = await run(send('talent.persuade', { captiveId: c.id })); if (env) { toast(env.data.ok ? `劝降成功（成功率 ${env.data.odds}%）` : `没劝动（成功率 ${env.data.odds}%）`); closeLayer(); openRecruit('俘虏') } }, { main: true, cost: 1, dis: !P.actionsLeft.persuade, h: 34 }),
      btn('放走', async () => { if (await run(send('talent.captive', { captiveId: c.id, act: 'release' }))) { closeLayer(); openRecruit('俘虏') } }, { h: 34 }),
      btn('处斩', async () => { if (await run(send('talent.captive', { captiveId: c.id, act: 'execute' }))) { closeLayer(); openRecruit('俘虏') } }, { h: 34 })], 8)]))
    if (T.captives.length) add(para('每旬可劝 1 次；处斩威望 +10、道心 −5。', W, { size: 11, color: 0xd9c08a }))
  }
}
export function talentSheet(c, isCand) {
  const W = view().VW - 32
  card({ kind: isCand ? '投奔' : '人才', title: `${c.name}  ${stars(c.star)}`,
    body: `${c.traits.map(t => `${t.key} ${t.now}/${t.cap}`).join(' · ')}\n性格：${(c.character || []).join('、')} · 信仰 ${c.faith}\n五维 统${c.stats[0]} 武${c.stats[1]} 智${c.stats[2]} 政${c.stats[3]} 魅${c.stats[4]} · 俸禄每旬钱帛 ${c.salary}${isCand ? `\n安家费：${nf(c.fee)} 钱帛 · 政令点 1` : ''}`,
    extra: [medal(c, 56)],
    buttons: [btn('算了', closeLayer, { h: 38 }), ...(isCand ? [btn('收留', async () => { if (await run(send('talent.recruit', { candidateId: c.id }))) { closeAll(); globalThis.__guide?.('recruit'); reward({ title: c.name + ' 来投', items: [c.traits[0].key + ' ' + c.traits[0].now, stars(c.star)], seal: '得士' }) } }, { main: true, cost: 1, h: 38 })] : [])] })
}

// ===================== 换装 / 练兵 =====================
export async function openRefit(to = 'daodun', count0 = null) {
  const A = store.get('army'), P = store.get('player'), U = cfg().units, tr = A.troops[0], u = U.find(x => x.key === to), { VW, VH } = view()
  const from = u.from?.find(f => (tr.units[f] || 0) > 0) || u.from?.[0] || 'daozhong', have = tr.units[from] || 0
  let max = Math.min(have, A.slotCap)
  for (const [k, per100] of Object.entries(u.cost || {})) {
    if (!per100) continue
    const avail = (k in (A.stock || {})) ? (A.stock[k] || 0) : (P.res[k] || 0)
    max = Math.min(max, Math.floor(avail * 100 / per100))
  }
  let count = count0 ?? (max - max % 10)
  const S = sheet('换装 · 练兵', { h: Math.round(VH * .7), right: text(`令 ${n1(store.get('player').stats.policy)}`, { size: 14, color: 0xfff1d0, bold: true }) })
  const W = VW - 24, sc = scroller(W, S.bodyH - 64); sc.x = 12; S.body.addChild(sc)
  const add = (n, gap = 10) => { n.y = sc._y || 0; sc.inner.addChild(n); sc._y = n.y + (n.bh || n.height) + gap }
  add(flow(U.filter(x => x.from).map(x => chip(x.name, () => { closeLayer(); openRefit(x.key) }, { on: x.key === to })), W))
  const q = (await quote('refit.quote', { from, to, count })).data
  const step = d => () => { closeLayer(); openRefit(to, Math.max(0, Math.min(max, count + d))) }
  add(section(W, `从 ${U.find(x => x.key === from).name}（现有 ${nf(have)}）换成 ${u.name}`, [
    hstack([chip('−100', step(-100)), chip('−10', step(-10)), text(`${count} 人`, { size: 18, bold: true, color: C.ink }), chip('+10', step(10)), chip('+100', step(100)), chip('最多', step(1e9))], 8),
    para(`消耗 ${Object.entries(q.cost || {}).map(([k, v]) => `${resName(k)} ${nf(v)}`).join('、') || '—'} · 训练 ${q.xun || 0} 旬`, W - 20, { size: 13 }),
    q.can ? null : para(reasonText(q.reason), W - 20, { size: 12, color: C.bad })]))
  add(section(W, `训练槽 ${A.slots.length} / ${A.slotCount}（每槽 ${A.slotCap} 人）`, A.slots.map(s => para(`${U.find(x => x.key === s.unit).name} ${s.count} · 还要 ${fmt(left(s.dueAt))}`, W - 20, { size: 12 }))))
  const bar = new PIXI.Container(); bar.y = S.bodyH - 56; S.body.addChild(bar)
  const b1 = btn('退回道众', async () => { const k = Object.keys(tr.units).find(k => k !== 'daozhong' && tr.units[k] > 0); if (!k) return toast('没有可退回的兵'); if (await run(send('army.refit', { from: k, to: 'daozhong', count: tr.units[k] }), '退回道众，装备回收 80%')) { closeLayer(); openRefit(to) } }, { h: 42 })
  const b2 = btn('开始训练', async () => { if (await run(send('army.refit', { from, to, count }), '进入训练槽')) { closeLayer(); openRefit(to) } }, { main: true, cost: 1, dis: !q.can, h: 42 })
  b2.x = VW - 12 - b2.bw; b1.x = b2.x - 10 - b1.bw; bar.addChild(b1, b2)
}

// ===================== 战斗演出 =====================
let battleTick = null
export function openBattle(b) {
  if (!b) return
  if (b.v === 2) return resumeBattle(b)
  const seg = b.segs[b.seg - 1]; if (!seg) return
  if (battleTick) PIXI.Ticker.shared.remove(battleTick)
  const { VW, VH } = view(), cs = b.kind === 'changshe', M = modal({ w: VW, h: VH, dim: .9 }); M.panel.y = 0; M.panel.removeChildren()
  M.panel.addChild(rect(VW, VH, 0x1c120c))
  if (cs) { const s = sprite(`assets/scenes/cs${seg.art}.webp`, { w: VW, ax: 0, ay: 0, alpha: .55 }); M.panel.addChild(s) } else { const s = sprite('assets/ui2/bg_drill.webp', { w: VW, ax: 0, ay: 0, alpha: .25 }); M.panel.addChild(s) }
  let y = 70
  const ph = text(`${cs ? '长社之围' : b.kind === 'siege' ? '守城' : '征战'} · 第 ${b.seg} / ${b.segs.length} 段`, { size: 14, color: 0xe3ad2e, bold: true }); ph.x = VW / 2 - ph.width / 2; ph.y = y; M.panel.addChild(ph); y += 30
  const big = text(seg.title, { size: 40, color: 0xfff1d0, bold: true, stroke: [0x5b1a0c, 4] }); big.x = VW / 2 - big.width / 2; big.y = y; M.panel.addChild(big); y += 70
  const vs = vsBar(VW - 40, b.me.power, b.foe.power, `${b.me.name} ${nf(b.me.power)}`, `${nf(b.foe.power)} ${b.foe.name}`, 26); vs.x = 20; vs.y = y; M.panel.addChild(vs); y += 40
  if (b.general && b.seg === 2) { const g = hstack([medal({ por: b.general.por }, 46), para(`${b.general.name}：「${b.general.line}」`, VW - 110, { size: 13, color: 0xf3e3bd })], 10); g.x = 20; g.y = y; M.panel.addChild(g); y += 56 }
  const sc = para(seg.text, VW - 40, { size: 15, color: 0xf3e3bd }); sc.x = 20; sc.y = y; M.panel.addChild(sc); y += sc.height + 20
  const cdBg = rect(VW - 40, 6, 0x3a2414, { r: 3 }), cd = rect(VW - 40, 6, 0xe3ad2e, { r: 3 }); cdBg.x = cd.x = 20; cdBg.y = cd.y = y; M.panel.addChild(cdBg, cd); y += 24
  let done = false
  const pick = async n => {
    if (done) return; done = true; PIXI.Ticker.shared.remove(battleTick)
    const env = await run(send('battle.choice', { battleId: b.id, seg: b.seg, choice: n }))
    if (!env) { done = false; return }
    closeLayer()
    if (env.data.result) return battleReport(env.data)
    openBattle(store.get('battle'))
  }
  seg.options.forEach((o, n) => { const bb = btn(o + (n === seg.advisorPick ? '  〔军师建议〕' : ''), () => pick(n), { main: n === seg.advisorPick, w: VW - 60, h: 46, size: 15 }); bb.x = 30; bb.y = y; M.panel.addChild(bb); y += 56 })
  let t0 = performance.now()
  battleTick = () => { if (cd.destroyed) return PIXI.Ticker.shared.remove(battleTick); const k = Math.max(0, 1 - (performance.now() - t0) / 10000); cd.width = (VW - 40) * k; if (k <= 0) pick(seg.advisorPick ?? 0) }
  PIXI.Ticker.shared.add(battleTick)
}
function battleReport({ result, kind }) {
  const items = [result.win ? '胜' : '败', `折损 ${nf(result.lost)} 人`, ...(result.saved ? [`救回 ${nf(result.saved)}`] : []), ...Object.entries(result.loot || {}).filter(([k, v]) => v && k !== 'captive').map(([k, v]) => `${resName(k)} +${nf(v)}`), ...(result.loot?.captive ? [`俘获 ${result.loot.captive}`] : [])]
  if (result.win) reward({ title: kind === 'changshe' ? result.text.split('：')[0] : kind === 'siege' ? '打退讨伐' : '大捷', img: kind === 'changshe' ? 'assets/scenes/cs6.webp' : 'assets/ui2/tok_army.webp', items, seal: '克敌' })
  else card({ kind: '战报', title: result.text, body: items.join(' · '), buttons: [btn('收兵', closeLayer, { main: true, h: 38 })] })
}

// ===================== 跨节点仪式（后端评估 §4）：黑场 → 旁白一句句浮出 → 这一节新开放的东西逐个长出来 → 再弹节点卡 =====================
function nodeRite(n, I, then) {
  const { VW, VH } = view(), M = modal({ w: VW, h: VH, dim: 1 }); M.panel.removeChildren(); M.panel.x = 0; M.panel.y = 0
  const bg = rect(VW, VH, 0x000000); M.panel.addChild(bg)
  const NO = /^[①-⑦]/.test(n.title || '') ? '' : ('①②③④⑤⑥⑦'[n.nodeId - 1] || ''), head = text(`${NO} ${n.title || ''}`, { size: 22, color: 0xe3ad2e, bold: true }); head.x = (VW - head.width) / 2; head.y = VH * .2; head.alpha = 0; M.panel.addChild(head)
  const items = [head]; let y = VH * .2 + 56
  for (const l of I.lines) { const t = text(l, { size: 16, color: 0xf3e3bd, wrap: VW - 64, align: 'center', lh: 24 }); t.x = (VW - t.width) / 2; t.y = y; t.alpha = 0; y += t.height + 14; M.panel.addChild(t); items.push(t) }
  const nb = (cfg().buildings || []).filter(b => b.unlockNode === n.nodeId && !b.accumOnly).slice(0, 5), grow = []
  if (nb.length) { y += 18; const cap = text('这一节新开放', { size: 12, color: 0xa08a60 }); cap.x = (VW - cap.width) / 2; cap.y = y; cap.alpha = 0; M.panel.addChild(cap); items.push(cap); y += 26
    const cw = Math.min(76, (VW - 32) / nb.length); nb.forEach((b, k) => { const c = new PIXI.Container(); c.x = (VW - cw * nb.length) / 2 + cw * (k + .5); c.y = y + 34; const im = sprite(`assets/buildings/b_${b.key}.webp`, { w: cw - 8, ax: .5, ay: .5 }); const t = text(b.name, { size: 11, color: 0xf3e3bd }); t.x = -t.width / 2; t.y = 34; c.addChild(im, t); c.scale.set(0); M.panel.addChild(c); grow.push(c) }) }
  const tip = text('点任意处继续', { size: 11, color: 0x6a5a4a }); tip.x = (VW - tip.width) / 2; tip.y = VH - 60; M.panel.addChild(tip)
  let t0 = performance.now(), done = false
  const finish = () => { if (done) return; done = true; PIXI.Ticker.shared.remove(f); closeLayer(); then() }
  const f = () => { if (M.destroyed) return PIXI.Ticker.shared.remove(f); const s = (performance.now() - t0) / 1000
    items.forEach((o, k) => { o.alpha = Math.max(0, Math.min(1, (s - .4 - k * .9) / .6)) })
    const g0 = .4 + items.length * .9; grow.forEach((c, k) => { const u = Math.max(0, Math.min(1, (s - g0 - k * .35) / .35)); c.scale.set(u < 1 ? u * 1.15 : 1) })
    if (s > g0 + grow.length * .35 + 2.2) finish() }
  PIXI.Ticker.shared.add(f); bg.eventMode = 'static'; bg.on('pointertap', finish)
}

// ===================== 通知 =====================
export function showNotice(n, more = []) {
  const ack = () => Promise.all([n, ...more].map(x => send('notice.ack', { noticeId: x.id })))
  if (more.length) {
    const lines = [n, ...more].filter(x => x && (x.title || x.text)).map(x => {
      const t = (x.title || '').trim(), b = (x.text || '').trim()
      return `· ${t && b ? `${t}：${b}` : (t || b)}`
    })
    return card({ kind: '前因后果', title: `这一旬落地的 ${lines.length} 件事`, body: lines.join(String.fromCharCode(10)), vertical: true, onClose: ack, buttons: [btn('知道了', closeLayer, { main: true, h: 38 })] })
  }
  if (n.kind === 'node') {
    const I = cfg().nodeIntro[n.nodeId]; if (!I) return ack()
    return nodeRite(n, I, () => card({ img: `assets/scenes/${I.art}.webp`, kind: '节点开场', title: n.title, body: I.lines.join('\n'), extra: [para(I.history, view().VW - 64, { size: 11, color: C.dim })], buttons: [btn('继续', closeLayer, { main: true, h: 40 })], onClose: ack }))
  }
  if (n.kind === 'offline') {
    const d = n.delta || {}
    return card({ kind: '离线摘要', title: n.title, body: Object.entries(d).filter(([, v]) => v).map(([k, v]) => `${resName(k)} ${v > 0 ? '+' : ''}${nf(v)}`).join('\n') || '风平浪静', extra: [para('离线时产出只累积约 1.6 旬，口粮和俸禄照扣。超时的事件和到期的动向已按默认处理，详见军帐 → 战报。', view().VW - 64, { size: 11, color: C.dim })], buttons: [btn('知道了', closeLayer, { main: true, h: 38 })], onClose: ack })
  }
  if (n.kind === 'attacked') return card({ img: 'assets/scenes/n3.webp', kind: '军情 · 被攻击', title: n.title, body: n.text, onClose: ack, buttons: [btn('迎战', () => { closeLayer(); openBattle(store.get('battle')) }, { main: true, h: 40 })] })
  if (n.kind === 'ending') return ack().then(() => openEnding())
  card({ kind: { left: '人才', search: '寻访', delayed: '前因后果', campaign: '军令' }[n.kind] || '提示', title: n.title, body: n.text || '', onClose: ack, buttons: [btn('知道了', closeLayer, { main: true, h: 38 })] })
}
export function rankNotice() {
  const P = store.get('player')
  card({ kind: '位阶公布', title: `黄巾 · ${P.rank}`, body: `按积累期积分（编伍人数 + 信众 ÷ 10 + 威望），你得了「${P.rank}」的位阶。品级越高，能收的名人越多，越能参加大战。`, buttons: [btn('领命', closeLayer, { main: true, h: 38 })] })
}

// ===================== 道坛 / 道堂 =====================
export function openSect() {
  const P = store.get('player'), accum = P.phase === 'accum', H = P.history || [], al = P.actionsLeft, { VW, VH } = view()
  const S = sheet(accum ? '道堂' : '太平道坛', { h: Math.round(VH * .72), right: text(`令 ${n1(P.stats.policy)}`, { size: 14, color: 0xfff1d0, bold: true }) })
  const W = VW - 24, sc = scroller(W, S.bodyH); sc.x = 12; S.body.addChild(sc)
  const add = (n, gap = 10) => { n.y = sc._y || 0; sc.inner.addChild(n); sc._y = n.y + (n.bh || n.height) + gap }
  const fol = H.map(h => h.followers), dao = H.map(h => h.daoXin)
  add(section(W, '近十旬 · 黄线道心，红线信众', [H.length > 1 ? chart(W - 20, 90, [{ vals: dao, max: 100, color: 0xb8860b }, { vals: fol, max: Math.max(...fol) * 1.1, color: 0xa32b1f }]) : para('满两旬后这里画出道心与信众的走势。', W - 20, { size: 12, color: C.dim })]))
  const chen = '苍天已死黄天当立岁在甲子天下大吉'.split('').map((c2, n) => { const b = new PIXI.Container(), on = n < P.prophecy; b.addChild(rect(32, 32, on ? 0xe3ad2e : 0xe9d8b0, { r: 3, line: [1, 0x8a6a3a] })); const t = text(c2, { size: 17, color: on ? C.red : 0xb8a888, bold: true }); t.x = 16 - t.width / 2; t.y = 4; b.addChild(t); b.bw = 32; b.bh = 32; return b })
  add(section(W, `谶语 · 已传 ${P.prophecy} / 16 字`, [flow(chen, W - 20, 4)]))
  const act = (name, sub, em, a, dis) => { const c = new PIXI.Container(), w = (W - 16) / 3; c.addChild(paper(w, 96, { r: 6, tone: 'lacquer', line: 0xc9a35a })); const t1 = text(name, { size: 18, color: 0xfff1d0, bold: true }); t1.x = w / 2 - t1.width / 2; t1.y = 8; const t2 = text(sub, { size: 10, color: 0xd9c08a, wrap: w - 10, align: 'center' }); t2.x = w / 2 - t2.width / 2; t2.y = 36; const t3 = text(em, { size: 10, color: 0xe3ad2e, wrap: w - 10, align: 'center' }); t3.x = w / 2 - t3.width / 2; t3.y = 66; c.addChild(t1, t2, t3); c.bw = w; c.bh = 96; c._dis = dis; if (dis) c.alpha = .5
    return tappable(c, async () => {
      if (a === 'sermon') return pickTalent('派谁去布道', t => { const go = () => run(send('action.sermon', { talentId: t.id }), `${t.name} 出发布道，一旬后回来`)
        if (t.post !== 'advisor') return go()   // 派走军师要先提醒：这一旬各方动向都只剩传闻，升帐也议不了事（试玩发现）
        card({ kind: '派军师出门？', title: `${t.name}是你的军师`, body: '他出门这一旬，各方的动向你只能听到传闻：看不清是谁、几时来，升帐时也没有可议的事。', vertical: true, buttons: [btn('换个人', closeLayer, { main: true, h: 38 }), btn('照派', () => { closeLayer(); go() }, { h: 36 })] }) }, t => t.post !== 'away')
      const env = await run(send({ fushui: 'action.fushui', ritual: 'action.ritual', hide: 'action.hide' }[a], {}))
      if (env) { toast(a === 'fushui' ? `信众 +${env.data.followers}` : a === 'ritual' ? `道心 ${Math.round(env.data.daoXin)}` : `编伍 ${env.data.hidden}`); closeLayer(); openSect() }
    }) }
  add(hstack([act('符水', '粮 −200 · 令 1', `本旬余 ${al.fushui} 次`, 'fushui', al.fushui <= 0), act('布道', '派一人外出 1 旬 · 令 2', '带回信众', 'sermon'),
    accum ? act('暗中编伍', '每旬最多信众 5% · 令 1', `已编 ${nf(P.hidden)} / ${nf(P.caps.hidden || 0)}`, 'hide') : act('祭天', '钱帛 −500 · 令 3', al.ritual ? '本节点可用 1 次' : '本节点已祭过', 'ritual', al.ritual <= 0)], 8))
}

// ===================== 守城预案 =====================
export function openDefense(after) {
  const P = store.get('player'), cur = P.defensePlan || 'closed', { VW, VH } = view()
  const S = sheet('守城预案', { h: Math.round(VH * .6) }), W = VW - 24, sc = scroller(W, S.bodyH); sc.x = 12; S.body.addChild(sc)
  let y = 0; const t = para('你不在线时官军来攻，军师按这个预案守。', W, { size: 13, color: 0xf3e3bd }); sc.inner.addChild(t); y = t.height + 10
  for (const d of cfg().defensePlans || []) { const s = section(W, d.name + (d.key === cur ? ' · 当前' : ''), [para(d.text, W - 20, { size: 12 })]); s.y = y; y += s.bh + 8; sc.inner.addChild(s); tappable(s, async () => { if (await run(send('defense.plan', { plan: d.key }), '预案改为' + d.name)) { closeLayer(); after?.() } }) }
}

// ===================== 资源抽屉 / 仪表说明 =====================
export function openDrawer() {
  const P = store.get('player'), c = P.caps, { VW, VH } = view()
  const S = sheet('库存与收支', { h: Math.round(VH * .66) }), W = VW - 24, sc = scroller(W, S.bodyH); sc.x = 12; S.body.addChild(sc)
  const add = (n, gap = 10) => { n.y = sc._y || 0; sc.inner.addChild(n); sc._y = n.y + (n.bh || n.height) + gap }
  const row = (k, v, cap) => para(`${resName(k)}  ${nf(v)}${cap ? ' / ' + nf(cap) : ''}`, (W - 30) / 2, { size: 14 })
  add(section(W, '库存', [flow(['wood', 'iron', 'weapon', 'bow', 'crossbow', 'armor', 'wine'].filter(k => k !== 'iron' || P.res.iron > 0 || store.get('stronghold').plots.some(p => p.key === 'smith')).map(k => row(k, P.res[k] || 0)), W - 20, 8)]))
  add(section(W, '人口与上限', [flow([row('followers', P.res.followers, c.followers), row('soldiers', P.res.soldiers, c.soldiers), row('grain', P.res.grain, c.grain), para(`粮够吃 ${P.grainXun ?? '—'} 旬`, W / 2, { size: 14 })], W - 20, 8)]))
  const inc = P.lastXun || null
  add(section(W, '上一旬收支', [para(inc ? Object.entries(inc).filter(([, v]) => v).map(([k, v]) => `${resName(k)} ${v > 0 ? '+' : ''}${nf(v)}`).join('  ') : '过完一旬后，这里列出每旬的进项与开销。', W - 20, { size: 13 })]))
  if (P.phase === 'accum') add(para(`暗中编伍 ${nf(P.hidden)} / ${nf(c.hidden || 0)} 人，起事时转为道众`, W, { size: 12, color: 0xd9c08a }))
}
export function explainGauge(kind) {
  if (kind === 'policy') { const P = store.get('player'), W = view().VW - 64; return card({ kind: '为什么是这个数', title: `政令 ${n1(P.stats.policy)} / 12`, extra: [para('每旬回 6 点，最多攒到 12 点。\n花在：建造、升级 1 点；传教 2 点；祭天 3 点；出兵、攻坞、反间、诱敌 2 点；侦察、侦知、应对动向 1 点。\n事情永远比点数多：挑着做，是这个游戏要你想的地方。', W, { size: 13, lh: 20 })], buttons: [btn('知道了', closeLayer, { main: true, h: 36 })] }) }
  const P = store.get('player'), H = P.history || [], dao = kind === 'dao', { VW, VH } = view()
  const RULE = dao ? [['低于 30', '每旬信众流失 3%'], ['低于 40', '城里有人摘黄巾'], ['70 以上', '信众去道坛叩拜，可组建黄巾力士']] : [['25 起', '城外出现官军斥候'], ['50 起', '烽火台点火'], ['60 起', '郡府会派兵讨伐（提前两旬露出来，见军情 → 局势）']]
  const S = sheet(`${dao ? '道心' : (P.phase === 'accum' ? '风声' : '追剿压力')} · ${n1(dao ? P.stats.daoXin : P.stats.pressure)}`, { h: Math.round(VH * .5) }), W = VW - 24
  const nodes = []
  if (H.length > 1) nodes.push(chart(W - 20, 90, [{ vals: H.map(h => dao ? h.daoXin : h.pressure ?? 0), max: 100, color: 0xa32b1f }]))
  for (const [a, b] of RULE) nodes.push(para(`${a}：${b}`, W - 20, { size: 13 }))
  const s = section(W, '', nodes); s.x = 12; S.body.addChild(s)
}

// ===================== 主公档案 · 设置 =====================
export function openLord(tab = '档案') {
  const P = store.get('player'), m = store.meta, O = cfg().origins?.find(o => o.key === P.origin), site = cfg().startSites?.find(s => s.key === P.site), f = P.res.followers, { VW, VH } = view()
  const S = sheet('主公', { h: Math.round(VH * .78) }), W = VW - 24
  const tb = tabsBar(['档案', '设置'], tab, t => { closeLayer(); openLord(t) }, { w: W }); tb.x = 12; S.body.addChild(tb)
  const sc = scroller(W, S.bodyH - 44); sc.x = 12; sc.y = 40; S.body.addChild(sc)
  const add = (n, gap = 10) => { n.y = sc._y || 0; sc.inner.addChild(n); sc._y = n.y + (n.bh || n.height) + gap }
  if (tab === '档案') {
    const RK = [['乡帅', 0], ['渠帅', 1000], ['小方', 3000], ['大方', 7000]], ri = Math.max(0, RK.findIndex(r => r[0] === P.rank)), nx = RK[ri + 1]
    add(hstack([medal({ por: 'lord' }, 64), para(`${P.name}\n${O?.name || ''}${site ? ` · 起事于${site.name}（${site.near}）` : ''}\n${m.node?.name || ''}`, W - 80, { size: 13, color: 0xf3e3bd })], 12))
    add(section(W, `品级 ${RK.map(r => r[0]).join(' › ')}`, [para(`现在：${P.rank}。${nx ? `信众 ${nf(f)} / ${nf(nx[1])}，到了升「${nx[0]}」` : '已是最高品级'}。品级越高，名人越多、越能参加大战。`, W - 20, { size: 13 })]))
    add(section(W, '数值', [flow([['威望', nf(P.stats.prestige)], ['信众', nf(f)], ['兵员', nf(P.res.soldiers)], ['道心', n1(P.stats.daoXin)], ['追剿', n1(P.stats.pressure)], ['粮可支', `${P.grainXun ?? '—'} 旬`]].map(([a, b]) => para(`${a}  ${b}`, (W - 40) / 2, { size: 14 })), W - 20, 6)]))
    add(section(W, '本幕关键抉择', [para((store.get('log') || []).filter(l => l.tag === '抉择' || l.tag === '应对').slice(0, 8).map(l => `第${l.xun}旬 · ${l.text}`).join('\n') || '还没有。', W - 20, { size: 12 })]))
    const LG = store.get('log') || [], sieges = LG.filter(l => l.tag === '攻坞'), rk = (P.ranks?.战功 || []).findIndex(r => r.me) + 1
    add(section(W, '战功', [para(`威望 ${nf(P.stats.prestige)}，郡里战功榜第 ${rk || '—'} 名。\n${sieges.length ? sieges.slice(0, 4).map(l => `第${l.xun}旬 · ${l.text}`).join('\n') : '还没有亲自攻过坞堡。'}`, W - 20, { size: 12 })]))
    const TITLE = [[P.flags?.fanTaken, '破坞者', '擒住樊家家主'], [P.moleDone === 'caught', '识奸', '揪出告密的弟子'], [(store.get('powers')?.foeAdv?.fooled || 0) > 0 || LG.some(l => l.tag === '反间' && l.text.includes('信了')), '反间计成', '让郡府主簿信了你的风'], [LG.some(l => l.tag === '诱敌' && l.text.includes('埋伏')), '设伏', '诱郡兵冒进入伏'], [(P.chronicle || []).filter(c => c.branch).length >= 3, '改支流', '三处以上走出了支流'], [P.flags?.confessed, '自首', '起事前向县廷自首']].filter(t => t[0])
    add(section(W, '称号', [para(TITLE.length ? TITLE.map(t => `【${t[1]}】${t[2]}`).join('\n') : '还没有。攻破坞堡、揪出内奸、反间得手……都会留下称号。', W - 20, { size: 12 })]))
    if (m.demo) add(btn('演示：节点时间轴', () => { closeLayer(); openTimeline() }, { h: 38 }))
  } else {
    const opt = (k, label, list, note = '') => section(W, label, [note ? para(note, W - 20, { size: 11, color: C.dim }) : null, hstack(list.map(([v, t]) => chip(t, () => { setSetting(k, v); closeLayer(); openLord('设置') }, { on: setting(k) === v, size: 13 })), 6)])
    add(opt('quality', '画质', [['high', '高清'], ['saver', '省电']], '省电：地面画得粗一些，手机不容易发烫'))
    add(opt('motion', '动态效果', [['on', '全开'], ['off', '减少']], '减少：旗子、树、行人都不动'))
    add(opt('startView', '进入据点时', [['street', '街景'], ['city', '全城']]))
    add(opt('walkers', '街上的行人', [[true, '显示'], [false, '隐藏']]))
    add(opt('labels', '全城档区名牌', [[true, '显示'], [false, '隐藏']]))
    add(opt('roadLabels', '路名牌', [[true, '显示'], [false, '隐藏']]))
    add(section(W, '声音', [para('Demo 还没有声音，正式版在这里调音量。', W - 20, { size: 12, color: C.dim })]))
    add(hstack([btn('恢复默认设置', () => { resetSettings(); closeLayer(); openLord('设置'); toast('已恢复默认设置') }, { h: 38 }),
      ...(m.demo ? [btn('重新开局', () => card({ kind: '重新开局', title: '确定重新开局？', body: '现在的进度会全部清掉，不能恢复。', buttons: [btn('算了', closeLayer, { h: 38 }), btn('清掉重来', async () => { await resetDemo(); isWx && globalThis.wx?.restartMiniProgram ? wx.restartMiniProgram({ path: '' }) : globalThis.location?.reload() }, { main: true, h: 38 })] }), { h: 38 })] : [])], 10))
    add(para(`版本 ${cfg().version || ''} · 设置只存在这台设备上`, W, { size: 11, color: 0xd9c08a }))
  }
}

// ===================== 演示：节点时间轴 =====================
let autoT = null
export function openTimeline() {
  if (!store.meta.demo) return toast('演示模式没开')
  const x = store.meta.xunIndex, { VW, VH } = view(), W = VW - 24
  const S = sheet('演示 · 节点时间轴', { h: Math.round(VH * .62), right: text(`第 ${x + 1} 旬`, { size: 14, color: 0xfff1d0, bold: true }) })
  const keys = [['accum:0', '积 0'], ['accum:1', '积 5'], ['accum:2', '积 11'], ['n1', '①'], ['n2', '②'], ['n3', '③'], ['n4', '④'], ['n4:factual', '④史实'], ['n4:rewritten', '④改写'], ['n5', '⑤'], ['n6', '⑥'], ['n7', '⑦'], ['ending:1', '招安'], ['ending:2', '黑山'], ['ending:3', '落草'], ['ending:4', '流窜']]
  const fl = flow(keys.map(([k, l]) => chip(l, async () => { if (await run(send('demo.jump', { key: k }), '已跳到 ' + l)) closeLayer() }, { size: 13 })), W, 6); fl.x = 12; S.body.addChild(fl)
  // 逐旬刻度
  const N = cfg().nodes, total = N[N.length - 1].to, tw = W / total, ruler = new PIXI.Container(); ruler.x = 12; ruler.y = fl.bh + 16
  for (let k = 0; k < total; k++) { const n = N.find(m2 => k >= m2.from && k < m2.to), col = [0x8a7a5a, 0xb0281c, 0xc05a1e, 0x8a6a1a, 0x5a7a2a, 0x3a5a7a, 0x5a3a7a, 0x3a3a3a][n.id] || 0x888888; const b = rect(tw - 1, 22, k === x ? 0xffffff : col, { alpha: k < x ? .5 : 1 }); b.x = k * tw; ruler.addChild(b); tappable(b, async () => { if (k <= store.meta.xunIndex) return toast('只能往后推；往前请点上面的节点'); if (await run(send('demo.clock', { mode: 'auto', untilXun: k }), `推进到第 ${k + 1} 旬`)) { closeLayer(); openTimeline() } }, { press: false }) }
  S.body.addChild(ruler)
  const row = hstack([btn('推进一旬', async () => { if (await run(send('demo.clock', { xun: 1 }), '推进一旬')) { closeLayer(); openTimeline() } }, { main: true, h: 38 }), btn('推进三旬', async () => { if (await run(send('demo.clock', { mode: 'auto', untilXun: store.meta.xunIndex + 3 }), '推进三旬')) { closeLayer(); openTimeline() } }, { h: 38 }),
    btn(autoT ? '停止自动' : '自动推进', () => { if (autoT) { clearInterval(autoT); autoT = null } else autoT = setInterval(async () => { if (store.get('player')?.phase === 'ending' || store.get('battle')) { clearInterval(autoT); autoT = null; return } await send('demo.clock', { xun: 1 }) }, 4000); closeLayer(); openTimeline() }, { h: 38 })], 8)
  row.x = 12; row.y = ruler.y + 40; S.body.addChild(row)
  const curSp = store.get('player')?.demoSpeed || 10
  const spRow = hstack([text('时间流速：', { size: 13, color: 0xf3e3bd, bold: true }), ...[[1, '1× 正常'], [10, '10× 舒适'], [60, '60× 速览']].map(([sp, lb]) => chip(lb, async () => { if (await run(send('demo.clock', { speed: sp }), '已切至 ' + lb)) { closeLayer(); openTimeline() } }, { size: 12, on: curSp === sp }))], 8)
  spRow.x = 12; spRow.y = row.y + 48; S.body.addChild(spRow)
  const tip = para('快照取统一目标表中值；④ 之后可切「史实 / 改写」对比，上方可随时调速不催节奏。', W, { size: 11, color: 0xd9c08a }); tip.x = 12; tip.y = spRow.y + 40; S.body.addChild(tip)
}

// ===================== 幕终：分岔 + 结算卡 =====================
export function openEnding() {
  const P = store.get('player'), W = view().VW - 64
  if (P.ending) {
    const e = P.ending, c = e.card
    return card({ img: 'assets/scenes/end.webp', kind: '中平元年征战录', title: e.name, body: e.text + (e.why ? String.fromCharCode(10) + `（${e.why}）` : ''),
      extra: [para(`信众 ${nf(c.followers)} · 兵员 ${nf(c.soldiers)} · 威望 ${nf(c.prestige)}\n长社：${{ rewrite: '改写历史', retreat: '全身而退', defeat: '照史实大败' }[c.changshe] || c.changshe}`, W, { size: 13, bold: true }),
        section(W, '关键抉择', [para((c.choices || []).map(t => '· ' + t).join('\n') || '—', W - 20, { size: 12 })]),
        para('史实：十二月改元中平，黄巾主力皆败。第二幕「黑山与白波」敬请期待。', W, { size: 11, color: C.dim })],
      buttons: [btn('关闭', closeLayer, { h: 38 }), btn('分享征战录', () => { if (!share({ title: `中平元年征战录：我${e.name}，信众 ${nf(c.followers)}，威望 ${nf(c.prestige)}` })) toast('分享要在微信里打开小游戏才能用') }, { main: true, h: 38 })] })
  }
  const opts = P.endingOptions || []
  card({ img: 'assets/scenes/end.webp', kind: '幕终', title: '何去何从', vertical: true,
    buttons: opts.map(o => btn(`${o.name}${o.ok ? '' : '（条件未满足）'}`, async () => { if (await run(send('ending.branch', { branch: o.key }))) { closeLayer(); openEnding() } }, { main: o.ok, dis: !o.ok, w: W, h: 42 })),
    extra: opts.map(o => para(`${o.name}：${o.text}${o.why ? `
　${o.ok ? '开路：' : '未开：'}${o.why}` : ''}`, W, { size: 12, color: o.ok ? C.ink : C.dim })) })
}

// ===================== 阵营选择（二月起义，必选；成品审核） =====================
export function openCamp() {
  const P = store.get('player'), W = view().VW - 64
  const opt = (title, lines, col, side) => { const c = new PIXI.Container(), b = para(lines, W - 24, { size: 12, lh: 18 }); c.addChild(paper(W, b.height + 46, { r: 8, line: col })); const t = text(title, { size: 16, color: col, bold: true }); t.x = 12; t.y = 8; c.addChild(t); b.x = 12; b.y = 34; c.addChild(b)
    tappable(c, async () => { if (await run(send('camp.choose', { side }), side === 'gov' ? '你告发了起事' : '黄天当立！')) closeLayer() }); return c }
  card({ kind: '甲子年二月', title: '起事前夜：站哪边？', body: '消息走漏，起事提前了。这一步选了就改不了。', vertical: true, extra: [
    opt('随太平道起事（史实）', `头裹黄巾，攻进县城。预估位阶：${P.rank || '渠帅'}。
代价：追剿压力一路上涨，官军会来讨伐。威望 +10。`, 0xa32b1f, 'yellow'),
    opt('向郡府告发', '换来赦免和县尉佐吏的名分，追剿清零。\n代价：道心−30，张曼成和黄巾从此视你为叛徒；史书上这一节朱笔改写。', 0x3a5a7a, 'gov')], buttons: [] })
}
// ===================== 新手引导十步 =====================
const GUIDE = [null,
  { text: '光和六年冬。你在乡里设了道堂，暗中传教。', wait: 'ok' },
  { text: '粮、钱帛、信众在顶上。资源每旬自动到账；点资源栏看库存与收支。', wait: 'ok', target: 'res' },
  { text: '点一块空地，建第一座太平道坛。', wait: 'build' },
  { text: '点城里的道堂（点房子），在「门下来投」里收留一个人。等太平道坛建好，再点坛，让他当管事。', wait: 'recruit' },
  { text: '右下角的卷轴是待办事件，处理一张。', wait: 'event', target: 'todo' },
  { text: '起事要有兵：右上角道坛里「暗中编伍」，每旬把一部分信众悄悄编成队伍；建藏兵窖能编得更多。起事那天他们就是你的道众。', wait: 'ok', target: 'altar' },
  { text: '看看郡图：邻乡、坞堡、草寇都在上面，按真实地理摆。起事后先建校场征兵。', wait: 'ok', target: '郡图' },
  { text: '起事后郡里各方都会动：郡图 → 各方里看谁要来、几旬到；怎么应对，到军帐升帐和众人议。', wait: 'ok', target: '军帐' },
  { text: '真打一仗：起事后到郡图点「樊氏坞堡」→ 出兵，选进兵路线，进它的版图布兵、用计、抢三功。征兵、换装在城里的校场和武库。', wait: 'ok', target: '郡图' },
  { text: () => store.get('player')?.phase === 'accum' ? '今日目标（积累期）：① 排满工匠队，把道坛、民居升起来；② 道坛里「暗中编伍」，攒够起事的兵；③ 处理手上的事件，留意告密的风声。起事后再去升帐、攻坞。' : '今日目标：① 升一次帐，挑一个人的话追问到底；② 排满工匠队；③ 攻一次樊家坞，至少破门。做完明天再来，天下大势在史书里看。', wait: 'ok', target: '史书' }]   // 按阶段给（修理顺序 13）
// 评委全功能体验（8 步从容走完所有核心玩法，不赶时间）
const GUIDE_JUDGE = [null,
  { text: '评委体验模式：已为你备足 800 兵、8000 粮、5000 钱、3000 木石与满政令（默认 10× 舒适流速，点顶栏时间牌可随时调速或跳转任意历史节点）。', wait: 'ok' },
  { text: '【一 · 城即处境】在城池中点空地建造（如酒坊、武库、民居）或升级现有建筑；城内出现的异常小人（斥候、摘黄巾等）均可点击收进卷宗当证据。', wait: 'ok', target: '城池' },
  { text: '【二 · 招贤与官职】点「名册」或城中渠帅府/酒坊，体验「门下来投 / 设宴招贤」，查看人才五维、特长与忠诚，并委任管事或军师。', wait: 'ok', target: '名册' },
  { text: '【三 · 征兵与换装】点城中的「校场」或「武库」，可切换征兵节奏、操练兵种、给道众换装刀盾弓矛并编排部队。', wait: 'ok', target: '城池' },
  { text: '【四 · 核心亮点：升帐博弈】点「军帐」升帐：军师与县丞各有立场与私心。拿起竹简追问、持卷宗传证人对质、递令箭采纳决议。', wait: 'ok', target: '军帐' },
  { text: '【五 · 事件现场探查】点右下角卷轴进入事件现场：与在场众人对话并走近探查线索，查出的真相会解锁带 ★ 的隐藏处置办法。', wait: 'event', target: 'todo' },
  { text: '【六 · 多方局势与攻坞】点「郡图」可切换全郡视角、看「各方」30 股势力自主博弈；点「樊氏坞堡」出兵选路、布兵用计、抢破门/夺仓/擒主三功。', wait: 'ok', target: '郡图' },
  { text: '【七 · 史书与四分岔结局】点「史书」看不可逆转的墨字大势与你的朱笔支流；点顶栏时间牌可一键跳 ①–⑦ 节点与四种幕终结局（也可点「收起」自由探索）。', wait: 'ok', target: '史书' }]
let guideBox = null, rectOf = () => null
let guideFold = false   // 引导卡可以收成左下角一个头像，免得挡建筑（待完善清单 #18）
export function setupGuide(container, rects) { guideBox = container; rectOf = rects }
export function runGuide() {
  const P = store.get('player'); if (!P || P.guide.done || !guideBox) return
  const GD = P.guide.judge ? GUIDE_JUDGE : GUIDE, step = P.guide.step, G = GD[step]; guideBox.removeChildren(); if (!G) return
  const { VW, VH } = view(), w = VW - 24
  const c = new PIXI.Container(); c.x = 12
  if (guideFold) { const m = medal({ por: 'adviser' }, 46), dot = new PIXI.Graphics().beginFill(0xd23a2a).lineStyle(1.5, 0xfff1d0).drawCircle(0, 0, 6).endFill(); dot.x = 42; dot.y = 4; m.addChild(dot); m.x = VW - 58; m.y = VH - (globalThis.__navH || 90) - 200; guideBox.addChild(m); tappable(m, () => { guideFold = false; runGuide() }); globalThis.__guide = what => { if (what === G.wait) { guideFold = false; guideBox.removeChildren(); send('guide.step', { step }).then(runGuide) } }; return }
  const t = para(`第 ${step} / ${GD.length - 1} 步  ${typeof G.text === 'function' ? G.text() : G.text}`, w - 76, { size: 13 })
  const b = G.wait === 'ok' ? btn('好', next, { main: true, h: 32, w: 70 }) : null
  const footerH = Math.max(28, b?.bh || 0), footerY = Math.max(54, 10 + t.height) + 10, h = footerY + footerH + 10
  c.addChild(paper(w, h, { r: 8, line: 0xc0301e })); const md = medal({ por: 'adviser' }, 44); md.x = 8; md.y = 10; t.x = 60; t.y = 10; c.addChild(md, t)
  async function next() { guideBox.removeChildren(); await send('guide.step', { step }); runGuide() }
  const fold = text('收起', { size: 12, color: C.dim }); fold.x = 60; fold.y = footerY + (footerH - fold.height) / 2; c.addChild(fold); tappable(fold, () => { guideFold = true; runGuide() })
  const sk = text('跳过引导', { size: 12, color: C.dim }); sk.x = w - sk.width - 12; sk.y = footerY + (footerH - sk.height) / 2; c.addChild(sk); tappable(sk, async () => { guideBox.removeChildren(); await send('guide.step', { step: 10 }) })
  if (b) { b.x = (fold.x + fold.width + sk.x - b.bw) / 2; b.y = footerY; c.addChild(b) }
  c.y = VH - (globalThis.__navH || 90) - h - 8; guideBox.addChild(c)
  const r = G.target && rectOf(G.target)
  if (r) { const hl = new PIXI.Graphics().lineStyle(3, 0xffd27a).drawRoundedRect(r.x - 4, r.y - 4, r.w + 8, r.h + 8, 8); guideBox.addChild(hl); const blink = () => { if (hl.destroyed) return PIXI.Ticker.shared.remove(blink); hl.alpha = .5 + .5 * Math.sin(performance.now() / 200) }; PIXI.Ticker.shared.add(blink) }
  globalThis.__guide = what => { if (what === G.wait) next() }
}
