// 郡图（Pixi 绘制）：配置里的 countyMap（0–100 投影坐标）画山、河、路、县城、关隘。只画。
import { PIXI, text, tex, ready } from '../px.js'
export function view(z, c) { const w = 100 / z, x0 = Math.max(0, Math.min(100 - w, c[0] - w / 2)), y0 = Math.max(0, Math.min(100 - w, c[1] - w / 2)); return { z, x0, y0, w } }
export const project = (pt, V, size) => [(pt[0] - V.x0) / V.w * size, (pt[1] - V.y0) / V.w * size]
// 底图是构建期渲染的地势图（tools/gen_relief.py：山体阴影、林木、农田、河、路），这里只叠县城、关隘和地名
export const RELIEF = 'assets/ui/map_county_relief.webp'
export function drawCountyMap(cm, V, size) {
  const root = new PIXI.Container(), P = p => project(p, V, size)
  const g = new PIXI.Graphics(); g.beginFill(0xc9c08a).drawRect(0, 0, size, size).endFill(); root.addChild(g)
  const m = new PIXI.Graphics().beginFill(0xffffff).drawRect(0, 0, size, size).endFill(); root.addChild(m); root.mask = m
  const bg = new PIXI.Sprite(PIXI.Texture.EMPTY), full = size * 100 / V.w
  const put = t => { if (!t || bg.destroyed) return; bg.texture = t; bg.width = bg.height = full; bg.x = -V.x0 / V.w * size; bg.y = -V.y0 / V.w * size }
  root.addChild(bg); const t0 = ready.get(RELIEF); if (t0) put(t0); else tex(RELIEF).then(put)
  const ov = new PIXI.Graphics(); root.addChild(ov)
  const lab = (s, x, y, sz, color, stroke = 0xf3ead2) => { const t = text(s, { size: sz, color, bold: true, stroke: [stroke, 3] }); t.x = x - t.width / 2; t.y = y; root.addChild(t); return t }
  for (const mt of cm.mountains) { const [x, y] = P(mt.label); const t = lab(mt.name, x, y - 8, mt.kind === 'high' ? 14 : 11, 0x3a2a14, 0xe8dcbc); t.alpha = .9; t.style.letterSpacing = mt.kind === 'high' ? 4 : 2 }
  for (const r of cm.rivers) { const [x, y] = P(r.pts[Math.floor(r.pts.length / 2)]); const t = lab(r.name, x + 12, y - 6, 10, 0x1f4f5e, 0xdfe8e0); t.alpha = .9 }
  for (const t of cm.towns) {     // 县城：带阴影的小城郭
    const [x, y] = P(t.at), s = t.big ? 11 : 8
    ov.beginFill(0x000000, .28).drawRect(x - s / 2 + 2, y - s / 2 + 2, s, s).endFill()
    ov.beginFill(0xd8c8a0).lineStyle(1.4, 0x3b2416).drawRect(x - s / 2, y - s / 2, s, s).endFill()
    ov.lineStyle(1, 0x3b2416, .8).drawRect(x - s / 4, y - s / 4, s / 2, s / 2).lineStyle(0)
    lab(t.name, x, y + s / 2 + 2, t.big ? 13 : 11, 0x2a180c)
  }
  for (const p of cm.passes) { const [x, y] = P(p.at); ov.lineStyle(2.2, 0xa32b1f).moveTo(x - 6, y - 2).lineTo(x, y + 4).lineTo(x + 6, y - 2).lineStyle(0); lab(p.name, x, y - 17, 10, 0x8a1f14) }
  return root
}
// 六角格（R-23-81）：按地形上色；fog = { c: [x, y], r } 之外压暗（战争迷雾）
const HEX_COL = { g: [0xb0281c, .18] }   // 地形已画在底图上，格子只标关隘
export function drawHex(hex, V, size, fog) {
  const g = new PIXI.Graphics(), k = size / V.w, R = hex.R * k
  for (let r = 0; r < hex.rows; r++) for (let q = 0; q < hex.cols; q++) {
    const x = hex.R * 1.5 * q, y = hex.R * Math.sqrt(3) * (r + (q % 2 ? .5 : 0))
    if (x < V.x0 - 3 || y < V.y0 - 3 || x > V.x0 + V.w + 3 || y > V.y0 + V.w + 3) continue
    const t = hex.t[r * hex.cols + q], col = HEX_COL[t], cx = (x - V.x0) * k, cy = (y - V.y0) * k
    const pts = []; for (let a = 0; a < 6; a++) { const ang = Math.PI / 3 * a; pts.push(cx + R * .98 * Math.cos(ang), cy + R * .98 * Math.sin(ang)) }
    const dark = fog && Math.hypot(x - fog.c[0], y - fog.c[1]) > fog.r
    if (col) g.beginFill(col[0], col[1]).drawPolygon(pts).endFill()
    if (dark) g.beginFill(0x1e2018, .38).drawPolygon(pts).endFill()
    g.lineStyle(.6, 0xf3ead2, dark ? .06 : .16).drawPolygon(pts).lineStyle(0)
  }
  return g
}
export const hexCenter = (hex, i) => { const q = i % hex.cols, r = Math.floor(i / hex.cols); return [hex.R * 1.5 * q, hex.R * Math.sqrt(3) * (r + (q % 2 ? .5 : 0))] }
