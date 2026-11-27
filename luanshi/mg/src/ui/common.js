// 各页、各弹层共用的小部件（Pixi）：头像章、人才卡、分页条、选项按钮、对比条、折线图、纸面小节、卡片弹窗、得奖演出。
import { PIXI, sprite, text, rect } from '../px.js'
import { C, nf, btn, tappable, paper, modal, closeLayer, view, scroller } from './kit.js'
export const por = t => t?.por ? `assets/ui/por_${t.por}.webp` : null
export const fig = t => t?.por ? `assets/ui2/fig_${t.por}.webp` : null
export const POST_NAME = { steward: '管事', officer: '军官', advisor: '军师', away: '外派', idle: '空闲' }
export const STAR_COL = [0x8a8a8a, 0x8a8a8a, 0x3a7a3a, 0x2a5aa0, 0x7a3aa0, 0xc0801e]

// 圆形头像章；没有头像写名字第一个字
export function medal(t, size = 48) {
  const c = new PIXI.Container(), r = size / 2
  c.addChild(new PIXI.Graphics().beginFill(0x3a2414).lineStyle(2, 0xc9a35a).drawCircle(r, r, r - 1).endFill())
  if (por(t)) { const m = new PIXI.Graphics().beginFill(0xffffff).drawCircle(r, r, r - 3).endFill(); const s = sprite(por(t), { w: size - 4, ax: .5, ay: .5 }); s.x = r; s.y = r; s.mask = m; c.addChild(m, s) }
  else { const tt = text(t ? t.name[0] : '+', { size: size * .45, color: 0xf3d18a, bold: true }); tt.x = r - tt.width / 2; tt.y = r - tt.height / 2; c.addChild(tt) }
  c.bw = size; c.bh = size; return c
}
export const stars = n => '★'.repeat(n || 0)
// 人才卡（名册格子）
export function talentCard(t, w, onTap, extra = '') {
  const h = Math.round(w * 1.32), c = new PIXI.Container()
  c.addChild(rect(w, h, 0x2a1a10, { r: 6, line: [2, STAR_COL[Math.min(5, t.star)] || 0x8a6a3a] }))
  const face = sprite(por(t) || 'assets/ui/por_a1.webp', { w: w - 8, ax: .5, ay: 0 }); face.x = w / 2; face.y = 4
  const m = rect(w - 8, h - 46, 0xffffff, { r: 4 }); m.x = 4; m.y = 4; face.mask = m; c.addChild(m, face)
  const shade = rect(w, 42, 0x1c120c, { alpha: .85 }); shade.y = h - 42; c.addChild(shade)
  const nm = text(t.name, { size: 13, color: 0xfff1d0, bold: true }); nm.x = (w - nm.width) / 2; nm.y = h - 41; c.addChild(nm)
  const st = text(stars(t.star), { size: 10, color: 0xe3ad2e }); st.x = (w - st.width) / 2; st.y = h - 24; c.addChild(st)
  const sub = text(extra || (POST_NAME[t.post] || '') + (t.yanyi ? '·演义' : ''), { size: 9, color: 0xd9c08a }); sub.x = w - sub.width - 4; sub.y = 6; if (sub.text) { const sb = rect(sub.width + 6, 15, 0x1c120c, { r: 3, alpha: .8 }); sb.x = sub.x - 3; sb.y = 5; c.addChild(sb, sub) }
  c.bw = w; c.bh = h
  return onTap ? tappable(c, onTap) : c
}
// 分页条：横排
export function tabsBar(list, cur, onPick, { w = 0, dots = {}, h = 32 } = {}) {
  const c = new PIXI.Container(), W = w || 370, bw = W / list.length
  list.forEach((name, n) => {
    const b = new PIXI.Container(), on = name === cur; b.x = n * bw
    b.addChild(rect(bw - 4, h, on ? 0x8a2a1a : 0x4a2e1a, { r: 5, line: [1, on ? 0xe3c27a : 0x7a5a30] }))
    const t = text(name, { size: 13, color: on ? 0xfff1d0 : 0xd9c08a, bold: true }); t.x = (bw - 4 - t.width) / 2; t.y = (h - t.height) / 2; b.addChild(t)
    if (dots[name]) { const d = new PIXI.Graphics().beginFill(0xd23a2a).drawCircle(bw - 12, 7, 4).endFill(); b.addChild(d) }
    tappable(b, () => onPick(name)); c.addChild(b)
  })
  c.bw = W; c.bh = h; return c
}
// 小按钮（选项、岗位）
export function chip(label, onTap, { on = false, dis = false, size = 12 } = {}) {
  const t = text(label, { size, color: on ? 0xfff1d0 : C.ink, bold: true }), w = t.width + 16, h = size + 16, c = new PIXI.Container()
  c.addChild(rect(w, h, on ? 0x8a2a1a : 0xf0e0be, { r: 4, line: [1, 0x8a6a3a] })); t.x = 8; t.y = (h - t.height) / 2; c.addChild(t)
  c.bw = w; c.bh = h; c._dis = dis; if (dis) c.alpha = .45
  return tappable(c, onTap)
}
// 一行排不下自动换行
export function flow(items, w, gap = 6) { const c = new PIXI.Container(); let x = 0, y = 0, lh = 0; for (const it of items) { const iw = it.bw || it.width, ih = it.bh || it.height; if (x && x + iw > w) { x = 0; y += lh + gap; lh = 0 } it.x = x; it.y = y; c.addChild(it); x += iw + gap; lh = Math.max(lh, ih) } c.bh = y + lh; return c }
// 对比条
export function vsBar(w, a, b, la, lb, h = 22) {
  const c = new PIXI.Container(), k = Math.max(.12, Math.min(.88, a / Math.max(1, a + b)))
  c.addChild(rect(w, h, 0x3a4a6a, { r: 4 })); c.addChild(rect(w * k, h, 0xb0281c, { r: 4 }))
  const t1 = text(la, { size: 12, color: 0xfff1d0, bold: true }), t2 = text(lb, { size: 12, color: 0xfff1d0, bold: true }); t1.x = 6; t1.y = (h - t1.height) / 2; t2.x = w - t2.width - 6; t2.y = t1.y; c.addChild(t1, t2)
  c.bw = w; c.bh = h; return c
}
// 折线图
export function chart(w, h, series) {
  const c = new PIXI.Container(); c.addChild(rect(w, h, 0xfaf0d8, { r: 4, line: [1, 0x8a6a3a] }))
  for (const { vals, max, min = 0, color } of series) { if (vals.length < 2) continue; const g = new PIXI.Graphics().lineStyle(2.2, color); vals.forEach((v, n) => { const x = 6 + n * (w - 12) / (vals.length - 1), y = h - 6 - Math.max(0, Math.min(1, (v - min) / ((max - min) || 1))) * (h - 12); n ? g.lineTo(x, y) : g.moveTo(x, y) }); c.addChild(g) }
  c.bw = w; c.bh = h; return c
}
// 纸面小节：标题 + 内容
export function section(w, title, nodes, { tone = 'silk', gap = 6 } = {}) {
  const c = new PIXI.Container(), inner = new PIXI.Container(); let y = 8
  if (title) { const t = text(title, { size: 14, color: tone === 'silk' ? C.ink : 0xf6e3b4, bold: true }); t.x = 10; t.y = y; inner.addChild(t); y += t.height + 4 }
  for (const n of nodes) { if (!n) continue; n.x = n.x || 10; n.y = y; inner.addChild(n); y += (n.bh || n.height) + gap }
  c.addChild(paper(w, y + 4, { r: 6, tone }), inner); c.bw = w; c.bh = y + 4; return c
}
export function para(s, w, { size = 13, color = C.ink, lh = 0, bold = false } = {}) { return text(s, { size, color, wrap: w, lh: lh || Math.round(size * 1.55), bold }) }
// 卡片弹窗（事件卡、通知、确认）：kind 小标题、title、正文、按钮列
export function card({ kind = '', title = '', body = '', img = null, extra = [], buttons = [], w = 0, onClose = null, vertical = false }) {
  const { VW, VH } = view(), W = w || VW - 32
  const parts = []; let y = 0
  const inner = new PIXI.Container()
  if (img) { const s = sprite(img, { w: W, ax: 0, ay: 0 }); const m = rect(W, Math.round(W * .45), 0xffffff, { r: 10 }); s.mask = m; inner.addChild(m, s); y = Math.round(W * .45) + 8 }
  const pad = 16
  if (kind) { const t = text(kind, { size: 11, color: C.red2, bold: true }); t.x = pad; t.y = y + 8; inner.addChild(t); y += 26 } else y += 10
  if (title) { const t = text(title, { size: 19, color: C.ink, bold: true, wrap: W - pad * 2 }); t.x = pad; t.y = y; inner.addChild(t); y += t.height + 8 }
  if (body) { const t = para(body, W - pad * 2); t.x = pad; t.y = y; inner.addChild(t); y += t.height + 10 }
  for (const n of extra) { n.x = n.x || pad; n.y = y; inner.addChild(n); y += (n.bh || n.height) + 8 }
  // 按钮
  if (buttons.length) {
    if (vertical) { for (const b of buttons) { b.x = pad; b.y = y; inner.addChild(b); y += b.bh + 8 } }
    else { let x = W - pad; const bs = [...buttons].reverse(); for (const b of bs) { x -= b.bw; b.x = x; b.y = y + 4; inner.addChild(b); x -= 10 } y += 54 }
  }
  y += 8
  const M = modal({ w: W, h: Math.min(VH - 60, y), onClose })
  if (y > VH - 60) { // 太长：做成可滚动
    const sc = scroller(W, VH - 60); sc.inner.addChild(inner); M.panel.addChild(sc)
  } else M.panel.addChild(inner)
  return M
}
// 得奖演出：放射光 + 主体 + 绸带标题 + 奖励条目 + 印章；点任意处关闭
export function reward({ title, img = null, items = [], seal = '功成', onClose = null }) {
  const { VW, VH } = view(), M = modal({ w: VW, h: VH, dim: .78, onClose }); M.panel.y = 0; M.panel.removeChildren()
  const rays = new PIXI.Graphics(); for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; rays.beginFill(0xffd27a, .12).moveTo(0, 0).lineTo(Math.cos(a) * 400, Math.sin(a) * 400).lineTo(Math.cos(a + .12) * 400, Math.sin(a + .12) * 400).endFill() }
  rays.x = VW / 2; rays.y = VH * .38; M.panel.addChild(rays)
  const spin = () => { if (rays.destroyed) return PIXI.Ticker.shared.remove(spin); rays.rotation += .004 }; PIXI.Ticker.shared.add(spin)
  if (img) { const s = sprite(img, { w: 220, ax: .5, ay: .5 }); s.x = VW / 2; s.y = VH * .36; M.panel.addChild(s) }
  const rib = sprite('assets/ui2/ribbon.webp', { w: 300, ax: .5, ay: .5 }); rib.x = VW / 2; rib.y = VH * .58; M.panel.addChild(rib)
  const tt = text(title, { size: 20, color: 0xfff1d0, bold: true, stroke: [0x5b1a0c, 3] }); tt.x = VW / 2 - tt.width / 2; tt.y = VH * .58 - tt.height / 2 - 2; M.panel.addChild(tt)
  let y = VH * .64
  for (const it of items) { const t = text(it, { size: 15, color: 0xf6e3b4, bold: true }); const b = rect(t.width + 24, 28, 0x3a2414, { r: 14, line: [1, 0xc9a35a] }); b.x = VW / 2 - b.width / 2; b.y = y; t.x = VW / 2 - t.width / 2; t.y = y + 4; M.panel.addChild(b, t); y += 34 }
  const sl = sprite('assets/ui2/seal.webp', { w: 72, ax: .5, ay: .5 }); sl.x = VW - 70; sl.y = VH * .3; M.panel.addChild(sl)
  const st = text(seal, { size: 18, color: 0xfff1d0, bold: true }); st.x = sl.x - st.width / 2; st.y = sl.y - st.height / 2; M.panel.addChild(st)
  const tip = text('点任意处继续', { size: 12, color: 0xd9c08a }); tip.x = VW / 2 - tip.width / 2; tip.y = VH - 60; M.panel.addChild(tip)
  const hit = rect(VW, VH, 0, { alpha: .001 }); M.panel.addChild(hit); tappable(hit, () => closeLayer(), { press: false })
  return M
}
