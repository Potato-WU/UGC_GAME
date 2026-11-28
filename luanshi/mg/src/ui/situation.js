// 军情 · 局势：郡里七方的态度，以及正在逼近的动向（谁、干什么、几旬到、怎么应对）。数字和能否应对都来自读模型。
import { PIXI, text, rect } from '../px.js'
import { store } from '../../../src/store.js'
import { send } from '../../../src/api/index.js'
import { C, nf, btn, run, scroller, paper, view, toast } from './kit.js'
const ST_COL = { 死敌: 0x8a1a10, 敌视: 0xb04a2a, 观望: 0x8a7a5a, 亲近: 0x4a7a3a, 同盟: 0x2f5a22 }
const RES_N = { policy: '令', coin: '钱帛', grain: '粮', soldiers: '兵', wine: '酒' }
export function renderSituation(host, x, y, w, h, rerender) {
  const V = store.get('powers'), c = new PIXI.Container(); c.x = x; c.y = y; host.addChild(c)
  c.addChild(paper(w, h, { r: 8 }))
  const title = text('局势', { size: 20, color: C.ink, bold: true }); title.x = 14; title.y = 10; c.addChild(title)
  const sub = text(`政令 ${store.get('player')?.stats.policy ?? 0}/12 · 每旬 6 点，事情比点数多，得挑着应对`, { size: 11, color: C.dim }); sub.x = 70; sub.y = 17; c.addChild(sub)
  if (!V) { const t = text('起事以后，郡里各方才会对你有动作。', { size: 14, color: C.dim }); t.x = 14; t.y = 50; c.addChild(t); return c }
  // 七方态度
  const aw = (w - 28) / 4
  V.actors.forEach((a, n) => {
    const b = new PIXI.Container(); b.x = 14 + (n % 4) * aw; b.y = 44 + Math.floor(n / 4) * 44
    b.addChild(rect(aw - 6, 38, ST_COL[a.stance] || 0x8a7a5a, { r: 5, alpha: .9 }))
    const nm = a.name.replace('神上使', ''), t1 = text(nm.length > 5 ? nm.slice(0, 5) : nm, { size: 11, color: 0xfff1d0, bold: true }); t1.x = 5; t1.y = 2
    const t2 = text(`${a.stance}${a.trend > 0 ? ' ↑' : a.trend < 0 ? ' ↓' : ''}`, { size: 12, color: 0xfff1d0 }); t2.x = 5; t2.y = 18
    b.addChild(t1, t2); c.addChild(b)
  })
  const sc = scroller(w - 20, h - 150); sc.x = 10; sc.y = 138; c.addChild(sc)
  let yy = 0
  // 各方之间（待完善清单 #16）：不只是对你的态度，他们彼此也在斗
  if (V.news?.length || V.ties?.length) { const box = new PIXI.Container(), cw = w - 24
    const tl = text('各方之间', { size: 15, color: C.ink, bold: true }); tl.x = 10; tl.y = 6; box.addChild(tl)
    const ties = text([...(V.ties || []).map(t => `${t.a.replace('神上使', '')}—${t.b.replace('神上使', '')}：${t.stance}`), ...(V.bots || []).map(b => `${b.name}${b.alive ? (b.allied ? '（盟）' : `（${b.temper}）`) + '：' + b.stance : '：已灭'}`)].join('　'), { size: 11, color: C.dim, wrap: cw - 20, lh: 16 }); ties.x = 10; ties.y = 28; box.addChild(ties)
    const nw = text((V.news || []).slice(0, 3).map(n => `· 第 ${n.xun} 旬　${n.text}`).join('\n'), { size: 12, color: C.ink, wrap: cw - 20, lh: 18 }); nw.x = 10; nw.y = ties.y + ties.height + 6; box.addChild(nw)
    box.addChildAt(paper(cw, nw.y + nw.height + 10, { r: 6, tone: 'silk', line: 0x8a6a3a }), 0); sc.inner.addChild(box); yy = nw.y + nw.height + 22 }
  // 对方军师（军师对抗与告密 第二节）：你看不到他的底牌，先侦知，再反间或诱敌
  if (V.foeAdv) { const F = V.foeAdv, box = new PIXI.Container(), cw = w - 24
    const tl = text(`对方军师 · ${F.name}`, { size: 15, color: C.ink, bold: true }); tl.x = 10; tl.y = 6; box.addChild(tl)
    const d = text((F.known ? F.traitText : '性子：？（没摸清前，反间和诱敌都是赌）') + (F.fooled ? `\n他正信着你放的风（还管 ${F.fooled} 次讨伐）。` : ''), { size: 12, color: C.dim, wrap: cw - 20, lh: 17 }); d.x = 10; d.y = 30; box.addChild(d)
    const act = async (cmd, ok) => { const env = await run(send(cmd, {})); if (env) { toast(ok(env.data)); rerender() } }
    const bs = [btn(F.known ? '已摸清' : '侦知', () => act('foe.spy', r => `${F.name}——${r.text}`), { h: 32, size: 12, dis: F.known, w: 88 }),
      btn(`反间${F.sowChance != null ? ' ' + F.sowChance + '%' : ''}`, () => act('foe.sow', r => r.ok ? '反间成了：他信了你兵多粮足。' : '反间被识破了，追剿 +8。'), { h: 32, size: 12, w: 100 }),
      btn('诱敌', () => act('foe.lure', r => r.text), { h: 32, size: 12, dis: !F.canLure, w: 80 })]
    let bx = 10; for (const b of bs) { b.x = bx; b.y = d.y + d.height + 8; box.addChild(b); bx += b.bw + 8 }
    const cost = text('侦知：令 1、钱 100　反间：令 2、钱 300　诱敌：令 2，要郡兵正在路上', { size: 10, color: C.dim }); cost.x = 10; cost.y = d.y + d.height + 46; box.addChild(cost)
    box.addChildAt(paper(cw, cost.y + 22, { r: 6, tone: 'silk', line: 0x3a5a7a }), 0); box.y = yy; sc.inner.addChild(box); yy += cost.y + 34 }
  if (!V.intents.length) { const t = text('眼下各方都没有冲着你来的动向。趁这时候经营、练兵。', { size: 14, color: C.dim, wrap: w - 40 }); t.x = 6; t.y = yy; sc.inner.addChild(t); yy += 30 }
  for (const it of [...V.intents].sort((a, b) => a.inXun - b.inXun)) {
    const card = new PIXI.Container(), cw = w - 24, urgent = it.inXun <= 1
    const head = text(`${it.title}${it.actor ? ' · ' + it.actor : ''}`, { size: 16, color: urgent ? C.red2 : C.ink, bold: true }); head.x = 10; head.y = 8
    const due = text(it.inXun <= 0 ? '本旬到' : `${it.inXun} 旬后到`, { size: 12, color: urgent ? 0xffffff : C.ink, bold: true }); const dueBg = rect(due.width + 12, 20, urgent ? C.red2 : 0xe3c98a, { r: 10 }); dueBg.x = cw - dueBg.width - 8; dueBg.y = 8; due.x = dueBg.x + 6; due.y = 9
    const body = text(it.text, { size: 13, color: C.ink, wrap: cw - 20, lh: 19 }); body.x = 10; body.y = 34
    let iy = body.y + body.height + 8
    const inner = new PIXI.Container()
    if (it.intel === 'rumor') { const t = text('情报不足：看不清是谁、几时来。建烽燧或安排军师才能看清；也可能是虚惊。', { size: 12, color: C.dim, wrap: cw - 20 }); t.x = 10; t.y = iy; inner.addChild(t); iy += t.height + 8 }
    if (it.chosen) { const t = text(`已应对：${it.responses.find(r => r.key === it.chosen)?.label || it.chosen}`, { size: 13, color: C.good, bold: true }); t.x = 10; t.y = iy; inner.addChild(t); iy += 24 }
    for (const r of it.responses) {
      if (it.chosen && !r.can) continue
      const cost = Object.entries(r.cost || {}).filter(([, v]) => v).map(([k, v]) => `${RES_N[k] || k} ${nf(v)}`).join(' · ') || '不花'
      const line = text(`${r.label}：${r.effect}`, { size: 12, color: r.can ? C.ink : 0x9a8a6a, wrap: cw - 120, lh: 17 }); line.x = 10; line.y = iy + 4
      const cl = text(r.can ? cost : (r.reason || ''), { size: 11, color: r.can ? C.dim : C.bad, wrap: cw - 120 }); cl.x = 10; cl.y = line.y + line.height + 1
      const b = btn(r.label, async () => { if (await run(send('power.respond', { intentId: it.id, key: r.key }), `已应对：${r.label}`)) rerender() }, { h: 34, size: 13, dis: !r.can, main: r.can && urgent, w: 96 }); b.x = cw - b.bw - 8; b.y = iy
      inner.addChild(line, cl, b); iy = Math.max(cl.y + cl.height, b.y + b.bh) + 8
    }
    card.addChild(paper(cw, iy + 4, { r: 6, tone: 'silk', line: urgent ? C.red2 : 0x8a6a3a }), head, dueBg, due, body, inner)
    card.y = yy; yy += iy + 14; sc.inner.addChild(card)
  }
  const foot = text('不应对的，到期按最坏的情况落地；结果记在征战录。', { size: 11, color: C.dim }); foot.y = yy; sc.inner.addChild(foot)
  return c
}
