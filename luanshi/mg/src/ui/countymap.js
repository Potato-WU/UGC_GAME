// 郡图（Pixi 绘制）：配置里的 countyMap（0–100 投影坐标）画山、河、路、县城、关隘。只画。
import { PIXI, text } from '../px.js'
const inPoly = (x, y, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c } return c }
export function view(z, c) { const w = 100 / z, x0 = Math.max(0, Math.min(100 - w, c[0] - w / 2)), y0 = Math.max(0, Math.min(100 - w, c[1] - w / 2)); return { z, x0, y0, w } }
export const project = (pt, V, size) => [(pt[0] - V.x0) / V.w * size, (pt[1] - V.y0) / V.w * size]
export function drawCountyMap(cm, V, size) {
  const root = new PIXI.Container(), P = p => project(p, V, size), k = size / 100 * V.z / 3.4   // 线宽、字号随缩放
  const g = new PIXI.Graphics(); g.beginFill(0xe9dcbc).drawRect(0, 0, size, size).endFill(); root.addChild(g)
  const m = new PIXI.Graphics().beginFill(0xffffff).drawRect(0, 0, size, size).endFill(); root.addChild(m); root.mask = m
  for (const mt of cm.mountains) {
    const pts = mt.poly.map(P).flat(); g.beginFill(mt.kind === 'high' ? 0x786240 : 0x8c8046, mt.kind === 'high' ? .28 : .2).drawPolygon(pts).endFill()
    const step = mt.kind === 'high' ? 2.6 : 3.4
    g.lineStyle(Math.max(.8, 1.1 * k), 0x6b5230, .75)
    for (let y = 1; y < 100; y += step) for (let x = 1 + (Math.round(y / step) % 2) * step / 2; x < 100; x += step) {
      if (x < V.x0 - 3 || x > V.x0 + V.w + 3 || y < V.y0 - 3 || y > V.y0 + V.w + 3 || !inPoly(x, y, mt.poly)) continue
      const [a, b] = P([x - 1, y + .5]), [c2, d] = P([x, y - .9]), [e, f] = P([x + 1, y + .5]); g.moveTo(a, b).lineTo(c2, d).lineTo(e, f)
    }
    g.lineStyle(0)
  }
  for (const r of cm.rivers) { g.lineStyle(Math.max(1.5, 2.4 * k), 0x5f8fa0, .85); r.pts.map(P).forEach(([x, y], n) => n ? g.lineTo(x, y) : g.moveTo(x, y)) }
  for (const r of cm.roads) {
    g.lineStyle(Math.max(1, (r.main ? 1.8 : 1.1) * k), r.main ? 0x8a3a1e : 0x8a6a3a, .85)
    const pts = r.pts.map(P)
    for (let n = 1; n < pts.length; n++) { const [x0, y0] = pts[n - 1], [x1, y1] = pts[n], L = Math.hypot(x1 - x0, y1 - y0), dash = 5, gap = 3; for (let t = 0; t < L; t += dash + gap) { const a = t / L, b = Math.min(1, (t + dash) / L); g.moveTo(x0 + (x1 - x0) * a, y0 + (y1 - y0) * a).lineTo(x0 + (x1 - x0) * b, y0 + (y1 - y0) * b) } }
  }
  g.lineStyle(0)
  const lab = (s, x, y, size2, color) => { const t = text(s, { size: size2, color, bold: true }); t.x = x - t.width / 2; t.y = y; root.addChild(t) }
  for (const mt of cm.mountains) { const [x, y] = P(mt.label); lab(mt.name, x, y - 8, mt.kind === 'high' ? 13 : 11, 0x5b3a1e) }
  for (const r of cm.rivers) { const [x, y] = P(r.pts[Math.floor(r.pts.length / 2)]); lab(r.name, x + 12, y - 6, 10, 0x3f6f80) }
  for (const t of cm.towns) { const [x, y] = P(t.at), s = t.big ? 9 : 7; g.beginFill(0xefe2c2).lineStyle(1.2, 0x4a2c14).drawRect(x - s / 2, y - s / 2, s, s).endFill().lineStyle(0); lab(t.name, x, y + 5, t.big ? 12 : 10, 0x3b2416) }
  for (const p of cm.passes) { const [x, y] = P(p.at); g.lineStyle(1.8, 0xa32b1f).moveTo(x - 5, y - 2).lineTo(x, y + 3).lineTo(x + 5, y - 2).lineStyle(0); lab(p.name, x, y - 16, 10, 0xa32b1f) }
  return root
}
