// 郡图底图：按配置里的 countyMap（经纬度投影到 0–100）画山、河、路、县城。只画，不判断规则。
import { esc } from './kit.js'

const inPoly = (x, y, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c } return c }
const path = pts => 'M' + pts.map(p => p.join(' ')).join(' L')
const smooth = pts => { if (pts.length < 3) return path(pts); let d = `M${pts[0][0]} ${pts[0][1]}`; for (let k = 1; k < pts.length - 1; k++) { const [x, y] = pts[k], [nx, ny] = pts[k + 1]; d += ` Q${x} ${y} ${(x + nx) / 2} ${(y + ny) / 2}` } const L = pts[pts.length - 1]; return d + ` L${L[0]} ${L[1]}` }

// z：缩放；c：中心（0–100）。返回 SVG 字符串，viewBox 按缩放裁出来
export function countySvg(cm, { z = 1, c = [50, 50], dim = false } = {}) {
  const w = 100 / z, x0 = Math.max(0, Math.min(100 - w, c[0] - w / 2)), y0 = Math.max(0, Math.min(100 - w, c[1] - w / 2))
  const k = 1 / Math.sqrt(z), fs = n => (n * k).toFixed(2)
  const hatch = m => { let d = ''; const step = m.kind === 'high' ? 2.6 : 3.4; for (let y = 1; y < 100; y += step) for (let x = 1 + (Math.round(y / step) % 2) * step / 2; x < 100; x += step) if (inPoly(x, y, m.poly)) d += `M${(x - 1).toFixed(1)} ${(y + .5).toFixed(1)} l1 -1.4 l1 1.4 `; return d }
  const mts = cm.mountains.map(m => `<path d="${path(m.poly)}Z" fill="${m.kind === 'high' ? 'rgba(120,98,60,.28)' : 'rgba(140,128,70,.2)'}" stroke="none"/><path d="${hatch(m)}" fill="none" stroke="#6b5230" stroke-width="${fs(.32)}" stroke-linecap="round" stroke-linejoin="round" opacity=".75"/>`).join('')
  const rivers = cm.rivers.map(r => `<path d="${smooth(r.pts)}" fill="none" stroke="#5f8fa0" stroke-width="${fs(.9)}" stroke-linecap="round" opacity=".85"/>`).join('')
  const roads = cm.roads.map(r => `<path d="${path(r.pts)}" fill="none" stroke="${r.main ? '#8a3a1e' : '#8a6a3a'}" stroke-width="${fs(r.main ? .55 : .35)}" stroke-dasharray="${fs(1.4)} ${fs(.8)}" opacity=".85"/>`).join('')
  const lab = (t, x, y, size, color, extra = '') => `<text x="${x}" y="${y}" text-anchor="middle" font-size="${fs(size)}" font-family="Noto Serif SC,serif" font-weight="900" fill="${color}" ${extra}>${esc(t)}</text>`
  const towns = cm.towns.map(t => `<rect x="${t.at[0] - (t.big ? 1.1 : .75) * k}" y="${t.at[1] - (t.big ? 1.1 : .75) * k}" width="${(t.big ? 2.2 : 1.5) * k}" height="${(t.big ? 2.2 : 1.5) * k}" fill="#efe2c2" stroke="#4a2c14" stroke-width="${fs(.3)}"/>${lab(t.name, t.at[0], t.at[1] + 3 * k, t.big ? 2.4 : 1.9, '#3b2416')}`).join('')
  const passes = cm.passes.map(p => `<path d="M${p.at[0] - 1.2 * k} ${p.at[1] - .6 * k} l${1.2 * k} ${1.2 * k} l${1.2 * k} ${-1.2 * k}" fill="none" stroke="#a32b1f" stroke-width="${fs(.45)}"/>${lab(p.name, p.at[0], p.at[1] - 1.4 * k, 1.7, '#a32b1f')}`).join('')
  const mlabels = cm.mountains.map(m => lab(m.name, m.label[0], m.label[1], m.kind === 'high' ? 2.8 : 2, '#5b3a1e', 'opacity=".8" letter-spacing=".3"')).join('')
  const rlabels = cm.rivers.map(r => { const p = r.pts[Math.floor(r.pts.length / 2)]; return lab(r.name, p[0] + 1.5 * k, p[1], 1.7, '#3f6f80', 'font-style="italic"') }).join('')
  return `<svg class="cmap ${dim ? 'dim' : ''}" viewBox="${x0} ${y0} ${w} ${w}" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${esc(cm.note)}郡图">
    <rect x="0" y="0" width="100" height="100" fill="#e9dcbc"/>${mts}${rivers}${roads}${mlabels}${rlabels}${towns}${passes}</svg>`
}
// 0–100 的坐标换成容器里的百分比（和 countySvg 同样的裁剪）
export function project(pt, { z = 1, c = [50, 50] } = {}) {
  const w = 100 / z, x0 = Math.max(0, Math.min(100 - w, c[0] - w / 2)), y0 = Math.max(0, Math.min(100 - w, c[1] - w / 2))
  return [(pt[0] - x0) / w * 100, (pt[1] - y0) / w * 100]
}
