// 廷议（R-23-71、R-23-80）：在县寺正堂议事。谋士按人设各执一词；主公追问、对质、采纳或拍案。
import { PIXI, sprite, text, rect } from '../px.js'
import { store } from '../../../src/store.js'
import { send } from '../../../src/api/index.js'
import { C, btn, modal, closeLayer, toast, run, tappable, view, paper, scroller } from './kit.js'
import { medal, fig, por, chip, flow, para, section, card } from './common.js'
const STANCE_COL = { 激进: 0xb0402a, 道门: 0xc0901e, 亲官: 0x4a6a9a, 务实: 0x4a7a3a }

export async function openCouncil(sel = 0) {
  const env = await run(send('council.open', {})); if (!env) return
  draw(store.get('council') || env.data.council, sel)
}
function draw(K, sel) {
  const { VW, VH } = view(), M = modal({ w: VW, h: VH, dim: .95 }); M.panel.y = 0; M.panel.removeChildren()
  const P = M.panel
  P.addChild(rect(VW, VH, 0x2a1810)); P.addChild(sprite('assets/ui2/bg_hall.webp', { w: VW, ax: 0, ay: 0, alpha: .55 }))
  // 匾额、主位
  const plaque = rect(170, 34, 0x3a1a10, { r: 4, line: [2, 0xc9a35a] }); plaque.x = VW / 2 - 85; plaque.y = 18; P.addChild(plaque)
  const pt = text('黄天当立', { size: 18, color: 0xe3ad2e, bold: true }); pt.x = VW / 2 - pt.width / 2; pt.y = 23; P.addChild(pt)
  const lord = medal({ por: 'lord', name: '主' }, 46); lord.x = VW / 2 - 23; lord.y = 58; P.addChild(lord)
  const x = btn('散议', closeLayer, { h: 32, w: 70, size: 13 }); x.x = VW - 82; x.y = 18; P.addChild(x)
  const cnt = text(`追问 ${K.asks}　对质 ${K.refutes}`, { size: 12, color: 0xf6e3b4, bold: true }); cnt.x = 12; cnt.y = 26; P.addChild(cnt)
  // 两侧座位：左文右武（按立场分）
  const seats = K.seats || [], left = seats.filter(s => ['道门', '亲官', '务实'].includes(s.stance)), right = seats.filter(s => s.stance === '激进')
  const matter = K.matters[sel]
  const standing = new Set(matter ? matter.claims.map(c => c.talentId) : [])
  const seat = (s, x0, y0, flip) => {
    const c = new PIXI.Container(); c.x = x0; c.y = y0 - (standing.has(s.id) ? 10 : 0)
    const f = sprite(fig(s) || por(s) || 'assets/ui/por_a1.webp', { h: 92, ax: .5, ay: 1, flip }); f.x = 34; f.y = 92; c.addChild(f)
    const nb = rect(68, 30, 0x1c120c, { r: 4, alpha: .8 }); nb.y = 92; c.addChild(nb)
    const nt = text(s.name.length > 5 ? s.name.slice(-4) : s.name, { size: 11, color: 0xfff1d0, bold: true }); nt.x = 34 - nt.width / 2; nt.y = 94; c.addChild(nt)
    const bar = rect(60 * (s.influence / 100), 4, STANCE_COL[s.stance] || 0x888888, { r: 2 }); bar.x = 4; bar.y = 112; c.addChild(rect(60, 4, 0x000000, { r: 2, alpha: .5 })).x = 4; c.children[c.children.length - 1].y = 112; c.addChild(bar)
    const st = text(s.stance, { size: 9, color: 0xfff1d0 }), sb = rect(st.width + 6, 13, STANCE_COL[s.stance] || 0x666666, { r: 2 }); sb.x = 2; sb.y = 0; st.x = 5; st.y = 0; c.addChild(sb, st)
    P.addChild(c)
  }
  left.forEach((s, k) => seat(s, 6 + (k % 2) * 70, 120 + Math.floor(k / 2) * 126, false))
  right.forEach((s, k) => seat(s, VW - 76 - (k % 2) * 70, 120 + Math.floor(k / 2) * 126, true))
  // 案上的竹简（议题）
  const tableY = 128, tw = Math.min(150, VW - 300), tx = VW / 2 - tw / 2
  P.addChild(rect(tw, 106, 0x5a3a1e, { r: 6, line: [2, 0x3a2414] })).x = tx; P.children[P.children.length - 1].y = tableY
  if (!K.matters.length) { const t = para('今天没有要议的事。', tw - 10, { size: 12, color: 0xfff1d0 }); t.x = tx + 6; t.y = tableY + 40; P.addChild(t) }
  K.matters.forEach((m, k) => {
    const w = (tw - 16) / Math.max(1, K.matters.length), c = new PIXI.Container(); c.x = tx + 8 + k * w; c.y = tableY + 8
    c.addChild(rect(w - 6, 90, k === sel ? 0xe8c98a : 0xc8a86a, { r: 3, line: [k === sel ? 2 : 1, k === sel ? 0xb0281c : 0x6a4a2a] }))
    const t = text(m.title.split('').join('\n').slice(0, 15), { size: 11, color: C.ink, bold: true, lh: 13, align: 'center' }); t.x = (w - 6) / 2 - t.width / 2; t.y = 4; c.addChild(t)
    if (m.done) { const sd = text('议定', { size: 12, color: 0xb0281c, bold: true }); const sbg = new PIXI.Graphics().lineStyle(2, 0xb0281c).drawRect(0, 0, sd.width + 6, sd.height + 2); sbg.x = 2; sbg.y = 66; sd.x = 5; sd.y = 67; c.addChild(sbg, sd) }
    tappable(c, () => { closeLayer(); draw(K, k) }); P.addChild(c)
  })
  // 议题与主张
  const sc = scroller(VW - 20, VH - 380 - 64); sc.x = 10; sc.y = 380; P.addChild(sc)
  const add = (n, gap = 8) => { n.y = sc._y || 0; sc.inner.addChild(n); sc._y = n.y + (n.bh || n.height) + gap }
  const W = VW - 20
  if (matter) {
    add(section(W, `${matter.title} · ${matter.actor}（${matter.inXun <= 0 ? '本旬到' : matter.inXun + ' 旬后到'}）`, [para(matter.text, W - 20, { size: 13 })], { tone: 'lacquer' }))
    for (const cl of matter.claims) {
      const adopted = matter.adopted === cl.id
      const head = `${cl.name}〔${cl.stance}〕主张：${cl.label}`   // 标题一行放不下把握和标记，挪到正文第一行
      const body = `自报把握 ${cl.confidence}%${cl.refuted ? '　〔被驳倒〕' : ''}${adopted ? '　〔已采纳〕' : ''}
「${cl.reason}」${cl.revealed && cl.basis?.source ? `\n依据：${cl.basis.source}${cl.basis.value ? `，约 ${cl.basis.value} 人` : ''}` : ''}`
      const acts = matter.done ? [] : [
        chip('追问', async () => { const e = await run(send('council.ask', { claimId: cl.id })); if (e) { closeLayer(); draw(store.get('council'), sel) } }, { dis: cl.revealed || K.asks <= 0 }),
        chip('对质', () => pickEvidence(K, ev => run(send('council.refute', { claimId: cl.id, evidenceId: ev.id })).then(e => { if (e) { closeAll2(); card({ kind: '对质', title: e.data.hit ? '驳倒了' : '没驳倒', body: e.data.line, buttons: [btn('知道了', () => { closeLayer(); draw(store.get('council'), sel) }, { main: true, h: 38 })] }) } })), { dis: K.refutes <= 0 }),
        chip('采纳 · 令牌', async () => { const e = await run(send('council.adopt', { matterId: matter.id, claimId: cl.id }), `采纳${cl.name}之议：${cl.label}`); if (e) { closeLayer(); draw(store.get('council'), sel) } }, { on: true }),
      ]
      const s = section(W, head, [para(body, W - 20, { size: 13, lh: 20 }), acts.length ? flow(acts, W - 20, 8) : null], { tone: 'silk' })
      if (cl.refuted) s.alpha = .6
      add(s)
    }
    for (const r of matter.rebut || []) add(para(`${r.by}起身：「${r.text}」`, W, { size: 12, color: 0xf3e3bd }))
    if (!matter.done) add(btn('拍案：我自己定', () => card({ kind: '拍案', title: '不听他们的，你定', body: '没人加威信，在座各人忠诚 −2；你威望 +3。', vertical: true, buttons: matter.responses.map(r => btn(`${r.label}：${r.effect}`, async () => { const e = await run(send('council.overrule', { matterId: matter.id, key: r.key }), `拍案：${r.label}`); if (e) { closeAll2(); draw(store.get('council'), sel) } }, { w: VW - 64, h: 42, size: 12 })) }), { h: 38 }))
  }
  for (const l of (K.log || []).slice(-4)) add(para(`${l.q}${l.a ? ' —— ' + l.a : ''}`, W, { size: 11, color: 0xd9c08a }))
  // 卷宗
  const ev = btn(`卷宗 ${K.evidence.length}`, () => pickEvidence(K, null), { h: 40 }); ev.x = 12; ev.y = VH - 54; P.addChild(ev)
}
const closeAll2 = () => { closeLayer(); closeLayer() }
function pickEvidence(K, onPick) {
  const { VW } = view()
  if (!K.evidence.length) return toast('卷宗里还没有证据：去郡图侦察、建烽燧，或者看看城里的异样')
  card({ kind: '卷宗', title: onPick ? '拿哪一件对质？' : '手上的证据', vertical: true,
    extra: K.evidence.map(e => para(`【${e.title}】${e.text}（可信 ${Math.round(e.reliable * 100)}%，第 ${e.xun} 旬）`, VW - 64, { size: 12 })),
    buttons: onPick ? K.evidence.map(e => btn(e.title + '：' + e.text.slice(0, 12) + '…', () => { onPick(e) }, { w: VW - 64, h: 40, size: 12 })) : [btn('收起', closeLayer, { h: 38 })] })
}
