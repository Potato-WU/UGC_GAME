// 据点地图核心（从网页版 src/ui/base.js 移植，去掉 DOM）：常量、坐标、地面分块绘制、景物与城市肌理、地块精灵。
// 小游戏里画布用 plat.offscreen()，没有 ctx.filter（模糊）和 DOMMatrix（贴图平铺），改成缩放取柔边、逐格平铺。
import { offscreen } from '../plat.js'
import { store } from '../../../src/store.js'
import { config } from '../../../src/api/index.js'
import { setting } from '../settings.js'
export const season = id => id === 0 || id >= 7 ? '冬' : id <= 3 ? '春' : id <= 5 ? '夏' : '秋'
let TEX = null
export const setGroundTex = T => { TEX = T }
export const TW = 104, TH = 52, PAD = 4, CH = 12, CM = 2, OVERVIEW = .3, ZMIN = .07, ZMAX = 1.2, STREET = .55
const iso = (i, j) => ({ x: (i - j) * TW / 2, y: (i + j) * TH / 2 })
const DZ = 1   // 格点高度已是世界像素
let HT = null   // 当前版图的格点高度 (n+1)×(n+1)
// 任意一点的地面高度：四个格点双线性插值
export const liftOf = (i, j) => { if (!HT) return 0; const N = HT.length - 1, x = Math.max(0, Math.min(N - .001, i)), y = Math.max(0, Math.min(N - .001, j)), x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0
  return (HT[y0][x0] * (1 - fx) + HT[y0][x0 + 1] * fx) * (1 - fy) + (HT[y0 + 1][x0] * (1 - fx) + HT[y0 + 1][x0 + 1] * fx) * fy }
export const plotLift = p => liftOf(p.i + p.size / 2, p.j + p.size / 2)
export const SIZE = { tree_green: 84, tree_tall: 58, tree_peach: 84, tree_peach_s: 60, bush: 40, rocks: 40, haystack: 50, jars: 32, crates: 44, scarecrow: 30, fence: 92, flag_yellow: 44, flag_white: 44, well: 60, wall: 176,
  wheat: 34, millet: 32, grass_tuft: 20, flowers: 22, stones: 26, firewood: 36, cart: 62, lotus: 44, reeds: 34, grove_leafy: 210, grove_pine: 190, grove_bamboo: 190, mountains: 460, cliff: 170, mound: 150,
  queue: 40, unrest: 20, kneel: 26, scout: 20, beacon: 60, sacks: 58, bridge: 150, house_thatch: 120, house_tile: 120,
  gatetower: 300, cornertower: 200, citybridge: 170, marketgate: 150, wardgate: 110, wardwall: 120, fab_thatch: 190, fab_tile: 190, fab_shop: 190, fab_stall: 190, fab_ruin: 190, fab_row: 190, fab_yard: 190, fab_tree: 170,
  ter_hill: 250, ter_ridge: 260, ter_forest: 260, ter_peak: 330, ter_beacon: 120, ter_ferry: 200, ter_pass: 260, ter_reeds: 150,
  pass_gate: 330, field_hut: 120, waterwheel: 120, terrace_bank: 120, burn_fire: 190, burn_house: 190, burn_row: 190, burn_stall: 190, smoke: 220, burn_tree: 150, burn_gate: 120, burn_ground: 190 }
export const SWAY = { tree_green: .028, tree_tall: .035, tree_peach: .03, tree_peach_s: .035, bush: .02, flag_yellow: .05, flag_white: .06, wheat: .05, millet: .055, reeds: .06, grass_tuft: .06, flowers: .04, grove_leafy: .012, grove_pine: .01, grove_bamboo: .02, fab_tree: .015 }
// 第五批零件没到时的替身
const FALLBACK = { gatetower: 'wall', cornertower: 'wall', citybridge: 'bridge', marketgate: 'fence', wardgate: 'fence', wardwall: 'fence', fab_thatch: 'house_thatch', fab_tile: 'house_tile', fab_shop: 'house_tile', fab_stall: 'crates', fab_ruin: 'stones', fab_row: 'house_tile', fab_yard: 'haystack', fab_tree: 'tree_green',
  ter_hill: 'mound', ter_ridge: 'cliff', ter_forest: 'grove_pine', ter_peak: 'mountains', ter_beacon: 'mound', ter_ferry: 'bridge', ter_pass: 'cliff', ter_reeds: 'reeds',
  pass_gate: 'gatetower', field_hut: 'house_thatch', waterwheel: 'well', terrace_bank: 'fence', burn_fire: 'fab_ruin', burn_house: 'fab_ruin', burn_row: 'fab_ruin', burn_stall: 'fab_ruin', smoke: 'fab_ruin', burn_tree: 'stones', burn_gate: 'fence', burn_ground: 'stones' }
export const OWN = new Set(['shanzhai', 'tan', 'jingtang', 'porridge', 'campus', 'shelter', 'market', 'gate', 'tower', 'smith', 'craft', 'hospital', 'hidepit', 'chapel', 'wuku', 'fuku', 'keshe', 'fengsui', 'jianghu', 'jiufang', 'bitang', 'majiu', 'caiyuan'])
export const V5 = new Set(['shanzhai', 'tan', 'campus', 'gate', 'smith', 'granary', 'house', 'market', 'tower', 'hospital'])   // 「初成」规制（5 级起）换外观
export const STEWARD = new Set(['tan', 'jingtang', 'granary', 'porridge', 'campus', 'market', 'smith', 'craft', 'hospital', 'fu', 'wuku', 'fuku', 'keshe', 'fengsui', 'jianghu', 'jiufang', 'bitang'])
export const BIG = new Set(['campus', 'tan', 'granary', 'wuku', 'smith', 'craft', 'jianghu'])   // 4 × 4 以上按新占地重新构图的（第六批）
export const VIRTUAL = new Set(['gate', 'corner'])   // 四门一体 / 四角一体的地基：不画地基，城门楼、角楼常驻

// ---------- 地面：分块 ----------
// 柔边：缩到 1/r 再放大回来（小游戏画布没有 filter）
function soften(src, r) {
  const f = Math.max(2, Math.round(r)), sw = Math.max(1, Math.ceil(src.width / f)), sh = Math.max(1, Math.ceil(src.height / f))
  const a = offscreen(sw, sh), ac = a.getContext('2d'); ac.imageSmoothingEnabled = true; ac.drawImage(src, 0, 0, sw, sh)
  const b = offscreen(src.width, src.height), bc = b.getContext('2d'); bc.imageSmoothingEnabled = true; bc.drawImage(a, 0, 0, src.width, src.height); return b
}
export const toWorld = (i, j) => iso(i + PAD, j + PAD)
export const center = (i, j) => { const p = toWorld(i, j); return { x: p.x, y: p.y + TH / 2 - liftOf(i, j) } }
export const toW = (i, j) => { const p = toWorld(i, j); return { x: p.x, y: p.y - liftOf(i, j) } }
export const toGrid = (x, y) => { const a = y / (TH / 2), b = x / (TW / 2); return { i: (a + b) / 2 - PAD, j: (a - b) / 2 - PAD } }
export const layoutOf = s => config()?.layouts?.[s?.layout]
export const setHeights = L => { HT = L?.heightV || null }
export const kitSrc = k => `assets/kit/${k}.webp`
export function cellOf(L) { const n = L.n; return (i, j) => (i < 0 || j < 0 || i >= n || j >= n) ? 'g' : L.terrain[j][i] }
// 把格子区域 [i0, i0+w) × [j0, j0+h) 画成一张等距图；Sz 为俯视中间图每格像素，D 为输出倍率
export function paintRegion(L, i0, j0, w, h, Sz, D, blur) {
  const cell = cellOf(L), W = w * Sz, H = h * Sz
  const mk = () => offscreen(W, H)
  // 贴图一格一张（原图 128 像素对应一格），小游戏没有 DOMMatrix，逐格平铺
  const fill = (c, k) => { const im = TEX?.[k]; if (!im) { c.fillStyle = { grass: '#8fa557', dirt: '#d2b27a', field: '#8a6a3a', water: '#5fa49c', hill: '#9aa868' }[k]; c.fillRect(0, 0, W, H); return } for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) c.drawImage(im, x * Sz, y * Sz, Sz + .5, Sz + .5) }
  const top = mk(), t = top.getContext('2d'); fill(t, 'grass')
  const code = { d: 'dirt', r: 'dirt', m: 'dirt', l: 'dirt', f: 'field', p: 'field', t: 'field', w: 'water', c: 'water', h: 'grass', k: 'grass' }
  for (const k of ['dirt', 'field', 'water']) {
    const m = mk(), mc = m.getContext('2d'); mc.fillStyle = '#fff'; let any = false
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (code[cell(i0 + x, j0 + y)] === k) { mc.fillRect(x * Sz, y * Sz, Sz, Sz); any = true }
    if (!any) continue
    // 贴图先铺满一张整画布，再一次性 source-in：逐格 drawImage 时每一下都会把这一格以外清空，只剩最后一格
    const tx = mk(); fill(tx.getContext('2d'), k)
    const s = mk(), sc = s.getContext('2d'); sc.drawImage(blur ? soften(m, (k === 'water' ? 9 : 7) * Sz / 64) : m, 0, 0); sc.globalCompositeOperation = 'source-in'; sc.drawImage(tx, 0, 0); t.drawImage(s, 0, 0)
  }
  const rd = mk(), rc = rd.getContext('2d'); rc.fillStyle = 'rgba(120,80,40,.24)'
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = cell(i0 + x, j0 + y); if (c === 'r') rc.fillRect(x * Sz + Sz * .1, y * Sz + Sz * .1, Sz * .8, Sz * .8); if (c === 'l') rc.fillRect(x * Sz + Sz * .3, y * Sz + Sz * .3, Sz * .4, Sz * .4); if (c === 'h' || c === 'k') { rc.fillStyle = c === 'k' ? 'rgba(70,64,40,.42)' : 'rgba(80,90,40,.2)'; rc.fillRect(x * Sz, y * Sz, Sz, Sz); rc.fillStyle = 'rgba(120,80,40,.24)' } }
  t.drawImage(blur ? soften(rd, 6 * Sz / 64) : rd, 0, 0)
  // 水田：田里汪着一层水，倒映天光；田埂是细细的一道土
  const pd = mk(), pc = pd.getContext('2d'); let anyP = false
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (cell(i0 + x, j0 + y) === 'p') { anyP = true; pc.fillStyle = 'rgba(120,175,170,.55)'; pc.fillRect(x * Sz + Sz * .08, y * Sz + Sz * .08, Sz * .84, Sz * .84); pc.fillStyle = 'rgba(210,235,225,.25)'; pc.fillRect(x * Sz + Sz * .2, y * Sz + Sz * .25, Sz * .35, Sz * .08) }
  if (anyP) t.drawImage(pd, 0, 0)
  // 梯田：相邻两格高度不同的地方画一道土坎（下沿暗、上沿亮）
  const HV0 = L.heightV
  if (HV0) { const lvl = (x, y) => HV0[Math.max(0, Math.min(L.n, y))][Math.max(0, Math.min(L.n, x))]
    t.lineCap = 'round'
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const gx = i0 + x, gy = j0 + y; if (cell(gx, gy) !== 't') continue
      const me = lvl(gx, gy)
      if (lvl(gx + 1, gy) !== me) { t.strokeStyle = 'rgba(92,64,34,.75)'; t.lineWidth = Sz * .14; t.beginPath(); t.moveTo((x + 1) * Sz, y * Sz); t.lineTo((x + 1) * Sz, (y + 1) * Sz); t.stroke() }
      if (lvl(gx, gy + 1) !== me) { t.strokeStyle = 'rgba(92,64,34,.75)'; t.lineWidth = Sz * .14; t.beginPath(); t.moveTo(x * Sz, (y + 1) * Sz); t.lineTo((x + 1) * Sz, (y + 1) * Sz); t.stroke(); t.strokeStyle = 'rgba(230,210,150,.35)'; t.lineWidth = Sz * .05; t.beginPath(); t.moveTo(x * Sz, (y + 1) * Sz - Sz * .12); t.lineTo((x + 1) * Sz, (y + 1) * Sz - Sz * .12); t.stroke() }
    } }
  // 山：岩石色，越陡越露石
  const rk = mk(), rkc = rk.getContext('2d'); let anyK = false
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (cell(i0 + x, j0 + y) === 'k') { anyK = true; rkc.fillStyle = (x * 7 + y * 13) % 5 ? 'rgba(120,108,84,.55)' : 'rgba(150,138,110,.6)'; rkc.fillRect(x * Sz, y * Sz, Sz, Sz) }
  if (anyK) t.drawImage(blur ? soften(rk, 10 * Sz / 64) : rk, 0, 0)
  // ---- 地形网格：每格两个三角形，贴上面的俯视贴图，再按坡向打光（光从西北上方来） ----
  const HV = L.heightV, N = L.n, hz = (x, y) => HV ? HV[Math.max(0, Math.min(N, y))][Math.max(0, Math.min(N, x))] : 0
  let lo = 0, hi = 0
  for (let y = j0; y <= j0 + h; y++) for (let x = i0; x <= i0 + w; x++) { const v = hz(x, y); if (v < lo) lo = v; if (v > hi) hi = v }
  const GW = (w + h) * TW / 2, GH = (w + h) * TH / 2, M = hi, B = -lo
  const g = offscreen(Math.ceil(GW * D), Math.ceil((GH + M + B) * D))
  const gc = g.getContext('2d')
  const SX = (x, y) => (((x - i0) - (y - j0)) * TW / 2 + h * TW / 2) * D, SY = (x, y) => (((x - i0) + (y - j0)) * TH / 2 + M - hz(x, y)) * D
  const flat = !HV || hi - lo < 1
  if (flat) {
    gc.setTransform(TW / (2 * Sz) * D, TH / (2 * Sz) * D, -TW / (2 * Sz) * D, TH / (2 * Sz) * D, h * TW / 2 * D, M * D); gc.drawImage(top, 0, 0)
  } else {
    // 光：西北偏上。法线按格点高度差算；水平一格约 58 世界像素
    const LX = -.55, LY = -.55, LZ = .63, CELL = 58, base = LZ
    const shade = (ax, ay, az, bx, by, bz, cx2, cy2, cz) => { const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx2 - ax, vy = cy2 - ay, vz = cz - az; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; if (nz < 0) { nx = -nx; ny = -ny; nz = -nz } const l = Math.hypot(nx, ny, nz) || 1; return (nx * LX + ny * LY + nz * LZ) / l }
    const tri = (pts, tex) => {
      // 三角形略放大半像素，盖住接缝
      const cx0 = (pts[0][0] + pts[1][0] + pts[2][0]) / 3, cy0 = (pts[0][1] + pts[1][1] + pts[2][1]) / 3
      gc.save(); gc.beginPath(); pts.forEach(([x, y], k) => { const dx = x - cx0, dy = y - cy0, l = Math.hypot(dx, dy) || 1, X = x + dx / l * .7, Y = y + dy / l * .7; k ? gc.lineTo(X, Y) : gc.moveTo(X, Y) }); gc.closePath(); gc.clip()
      if (tex) {
        // 贴图仿射：俯视贴图上的三点 → 屏幕三点
        const [[u0, v0], [u1, v1], [u2, v2]] = tex, [[x0, y0], [x1, y1], [x2, y2]] = pts
        const det = (u1 - u0) * (v2 - v0) - (u2 - u0) * (v1 - v0)
        const a = ((x1 - x0) * (v2 - v0) - (x2 - x0) * (v1 - v0)) / det, c = ((x2 - x0) * (u1 - u0) - (x1 - x0) * (u2 - u0)) / det
        const b = ((y1 - y0) * (v2 - v0) - (y2 - y0) * (v1 - v0)) / det, d = ((y2 - y0) * (u1 - u0) - (y1 - y0) * (u2 - u0)) / det
        gc.setTransform(a, b, c, d, x0 - a * u0 - c * v0, y0 - b * u0 - d * v0); gc.drawImage(top, 0, 0)
      }
      gc.restore()
    }
    // 总图（缩得很小）不逐个贴图，按贴图在三角形中心的颜色填色，快得多
    const sample = Sz < 20 ? top.getContext('2d').getImageData(0, 0, top.width, top.height) : null
    const colAt = (u, v) => { const x = Math.max(0, Math.min(top.width - 1, Math.round(u))), y = Math.max(0, Math.min(top.height - 1, Math.round(v))), k = (y * top.width + x) * 4, D2 = sample.data; return `rgb(${D2[k]},${D2[k + 1]},${D2[k + 2]})` }
    const fillTri = (pts, col) => { gc.beginPath(); pts.forEach(([x, y], k) => k ? gc.lineTo(x, y) : gc.moveTo(x, y)); gc.closePath(); gc.fillStyle = col; gc.fill() }
    // 先整张贴平面图垫底（平地格子直接就对了），再只给有起伏的格子重贴三角形
    gc.setTransform(TW / (2 * Sz) * D, TH / (2 * Sz) * D, -TW / (2 * Sz) * D, TH / (2 * Sz) * D, h * TW / 2 * D, M * D); gc.drawImage(top, 0, 0); gc.setTransform(1, 0, 0, 1, 0, 0)
    const cells = []
    for (let y = j0; y < j0 + h; y++) for (let x = i0; x < i0 + w; x++) cells.push([x, y])
    cells.sort((p, q) => p[0] + p[1] - q[0] - q[1])   // 从后往前画，前面的山盖住后面
    for (const [x, y] of cells) {
      const a = hz(x, y), b = hz(x + 1, y), c = hz(x + 1, y + 1), d = hz(x, y + 1)
      if (a === 0 && b === 0 && c === 0 && d === 0) continue
      const P = [[SX(x, y), SY(x, y)], [SX(x + 1, y), SY(x + 1, y)], [SX(x + 1, y + 1), SY(x + 1, y + 1)], [SX(x, y + 1), SY(x, y + 1)]]
      const U = [[(x - i0) * Sz, (y - j0) * Sz], [(x + 1 - i0) * Sz, (y - j0) * Sz], [(x + 1 - i0) * Sz, (y + 1 - j0) * Sz], [(x - i0) * Sz, (y + 1 - j0) * Sz]]
      const s1 = shade(x * CELL, y * CELL, a, (x + 1) * CELL, y * CELL, b, (x + 1) * CELL, (y + 1) * CELL, c), s2 = shade(x * CELL, y * CELL, a, (x + 1) * CELL, (y + 1) * CELL, c, x * CELL, (y + 1) * CELL, d)
      const T1 = [P[0], P[1], P[2]], T2 = [P[0], P[2], P[3]]
      if (sample) { fillTri(T1, colAt((U[0][0] + U[1][0] + U[2][0]) / 3, (U[0][1] + U[1][1] + U[2][1]) / 3)); fillTri(T2, colAt((U[0][0] + U[2][0] + U[3][0]) / 3, (U[0][1] + U[2][1] + U[3][1]) / 3)) }
      else { tri(T1, [U[0], U[1], U[2]]); tri(T2, [U[0], U[2], U[3]]) }
      for (const [T, sv] of [[T1, s1], [T2, s2]]) {
        const k = sv - base
        if (k < -.01) fillTri(T, `rgba(38,30,22,${Math.min(.62, -k * 1.15)})`)
        else if (k > .01) fillTri(T, `rgba(255,240,200,${Math.min(.3, k * .8)})`)
      }
      // 高处淡一层雾
      const top4 = Math.max(a, b, c, d); if (top4 > 160) { fillTri(T1, `rgba(236,232,214,${Math.min(.28, (top4 - 160) / 1400)})`); fillTri(T2, `rgba(236,232,214,${Math.min(.28, (top4 - 160) / 1400)})`) }
    }
  }
  const o = toWorld(i0, j0)
  return { canvas: g, x: o.x - h * TW / 2, y: o.y - M, w: GW, h: GH + M + B }
}
export function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }
const bucketKey = (i, j) => Math.floor(i / CH) + ',' + Math.floor(j / CH)
function putB(B, it) { const k = bucketKey(it.i, it.j); let a = B.get(k); if (!a) B.set(k, a = []); const c = toW(it.i, it.j), z = liftOf(it.i, it.j); a.push({ ...it, x: c.x, y: c.y, sy: c.y + z, ph: (it.i * 1.7 + it.j * 2.3) % 6.28 }) }
export function makeDecor(L) {
  const B = new Map(), r = rng((L.ground?.seed || 7) + (L.key === 'county' ? 0 : 4)), n = L.n, cell = cellOf(L)
  const busy = new Set(); for (const p of [...L.plots, ...L.fields]) for (let y = p.j - (p.size > 2 ? 0 : 0); y < p.j + p.size; y++) for (let x = p.i; x < p.i + p.size; x++) busy.add(x + ',' + y)
  for (const w of L.wards || []) for (let y = w.j; y < w.j + w.h; y++) for (let x = w.i; x < w.i + w.w; x++) busy.add(x + ',' + y)
  for (const h of L.hamlets || []) for (let y = h.j - 3; y <= h.j + 3; y++) for (let x = h.i - 3; x <= h.i + 3; x++) busy.add(x + ',' + y)
  if (L.market) for (let y = L.market.j; y < L.market.j + L.market.h; y++) for (let x = L.market.i; x < L.market.i + L.market.w; x++) busy.add(x + ',' + y)
  const add = (k, i, j, ex = {}) => putB(B, { kind: 'decor', k, i, j, ...ex })
  for (let j = -PAD; j < n + PAD; j++) for (let i = -PAD; i < n + PAD; i++) {
    const c = cell(i, j), inside = i >= 0 && j >= 0 && i < n && j < n
    if (busy.has(i + ',' + j)) continue
    if (c === 'f' || c === 't') { if (r() < (c === 't' ? .45 : .7)) add(j % 8 < 4 ? 'millet' : 'wheat', i + .5, j + .5); continue }
    if (c === 'l') continue
    if (c === 'w') { if (inside && r() < .06) add('lotus', i + .3 + r() * .4, j + .3 + r() * .4); continue }
    if (c === 'm' || c === 'r') continue
    if (c === 'd') { if (r() < .015) add(['jars', 'crates', 'firewood'][Math.floor(r() * 3)], i + .5, j + .5); continue }
    const nearW = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => cell(i + a, j + b) === 'w')
    if (nearW && c === 'g' && r() < .012) { add('ter_reeds', i + .5, j + .5, { flip: r() < .5, major: 1 }); continue }
    if (nearW && r() < .35) { add('reeds', i + .2 + r() * .6, j + .2 + r() * .6); continue }
    const x = r()
    if (c === 'k') { if ((i + j * 3) % 3 === 0 && x < .5) add(x < .05 ? 'ter_ridge' : x < .3 ? 'grove_pine' : 'ter_forest', i + .5, j + .5, { flip: r() < .5, major: x < .3 ? 0 : 1 }); continue }
    if (c === 'h' && x < .1) add(x < .035 ? 'ter_hill' : ['grove_pine', 'mound', 'rocks'][Math.floor(r() * 3)], i + .5, j + .5, { flip: r() < .5, major: x < .035 ? 1 : 0 })
    else if (inside && x < .035) add(['tree_green', 'tree_peach', 'tree_tall', 'bush'][Math.floor(r() * 4)], i + .5, j + .5)
    else if (x < .14) add('grass_tuft', i + r(), j + r()); else if (x < .18) add('flowers', i + r(), j + r()); else if (x < .2) add('stones', i + r(), j + r())
  }
  // 地图外缘的林带与远山
  const E = n + 1
  for (let q = -2; q <= E; q += 2.4) for (const [i, j] of [[q, -2.2], [-2.2, q], [q, E + .6], [E + .6, q]]) add(['grove_leafy', 'grove_pine', 'grove_bamboo', 'grove_leafy', 'mound'][Math.floor(r() * 5)], i + (r() - .5) * .6, j + (r() - .5) * .6, { flip: r() < .5 })
  // 远山：按郡图方位（L.farRange，见 layouts.js farRange）。从城中心朝那座山的方位打一条线，打到地图外缘的地方摆一排山；
  // 越近越高；地图前面（南、东两边）的只画低矮的一线，免得挡住城
  const C0 = L.city ? [L.city.i + L.city.w / 2, L.city.j + L.city.h / 2] : [n / 2, n / 2], lo0 = -PAD + .6, hi0 = n + PAD - .4
  const hitEdge = deg => { const dx = Math.sin(deg * Math.PI / 180), dy = -Math.cos(deg * Math.PI / 180); let t = 1e9; if (dx > 0) t = Math.min(t, (hi0 - C0[0]) / dx); if (dx < 0) t = Math.min(t, (lo0 - C0[0]) / dx); if (dy > 0) t = Math.min(t, (hi0 - C0[1]) / dy); if (dy < 0) t = Math.min(t, (lo0 - C0[1]) / dy); return [C0[0] + dx * t, C0[1] + dy * t] }
  if (L.farRange) for (const m of L.farRange) {
    const near = Math.max(0, Math.min(1, 1 - (m.km - 4) / 60)), base = (m.kind === 'high' ? 1.25 : .8) * (.45 + near)
    for (let a = 0; a <= m.span; a += 2.5) {
      const [i, j] = hitEdge(m.from + a), front = i > n || j > n, taper = Math.sin(Math.PI * (a + 1.25) / (m.span + 2.5))
      const sc = base * (.55 + .45 * taper) * (front ? .38 : 1) * (.85 + r() * .3)
      add('mountains', i, j, { far: 1, flip: r() < .5, sc, alpha: front ? .7 : 1 })
    }
  } else for (let q = -2; q <= E; q += 4.2) { if ((L.far || []).includes('n')) add('mountains', q, -PAD + .2, { far: 1, flip: r() < .5 }); if ((L.far || []).includes('w')) add('mountains', -PAD + .2, q + 1.5, { far: 1, flip: r() < .5 }) }
  // 城垣：四面墙、城门楼、角楼、护城壕上的桥
  if (L.city) {
    const C = L.city, mid = 1, gap = g => (L.gates || []).some(G => Math.abs(G.i - g.i) < 2.2 && Math.abs(G.j - g.j) < 2.2)
    for (let i = C.i + 2.6; i < C.i + C.w - 2; i += 3.4) for (const j of [C.j + mid, C.j + C.h - mid]) if (!gap({ i, j })) add('wall', i, j + .5, { flip: true, major: 1 })
    for (let j = C.j + 2.6; j < C.j + C.h - 2; j += 3.4) for (const i of [C.i + mid, C.i + C.w - mid]) if (!gap({ i, j })) add('wall', i + .5, j, { major: 1 })
    for (const G of L.gates || []) add('gatetower', G.i + .5, G.j + .5, { flip: G.dir === 'n' || G.dir === 's', major: 1 })
    for (const [n, K] of (L.corners || []).entries()) add('cornertower', K.i + .5, K.j + .5, { major: 1, flip: n === 2 })
  }
  // 坞墙：沿格线的折线（坞堡版图，layouts.js wubao）。横段、竖段各铺墙，门留口，凸角起角楼
  if (L.walls) {
    const gap = (i, j) => (L.gates || []).some(G => Math.abs(G.i - i) < (G.small ? 1.2 : 1.8) && Math.abs(G.j - j) < (G.small ? 1.2 : 1.8))
    for (const { a, b } of L.walls) {
      const horiz = a[1] === b[1], len = Math.abs(horiz ? b[0] - a[0] : b[1] - a[1]), s0 = horiz ? Math.min(a[0], b[0]) : Math.min(a[1], b[1])
      const cnt = Math.max(1, Math.round(len / 3.2)), st = len / cnt
      for (let k = 0; k < cnt; k++) { const t = s0 + st * (k + .5), i = horiz ? t : a[0], j = horiz ? a[1] : t; if (gap(i, j)) continue; add('wall', horiz ? i : i + .1, horiz ? j + .1 : j, { flip: horiz, major: 1, sc: st / 3.4 }) }
    }
    for (const G of L.gates || []) add(G.small ? 'wardgate' : 'gatetower', G.i + .5, G.j + .5, { flip: G.dir === 'n' || G.dir === 's', major: 1 })
    for (const K of L.corners || []) add('cornertower', K.i, K.j, { major: 1, sc: .8 })
  }
  for (const Bd of L.bridges || []) add(Bd.big ? 'bridge' : 'citybridge', Bd.i + .5, Bd.j + 1, { flip: Bd.dir === 'ew', major: 1 })
  // 市墙、市门；里墙、里门
  const ring = (R, wallK, gateK, gateAt) => {
    for (let i = R.i + .8; i < R.i + R.w - .3; i += 1.8) for (const j of [R.j - .2, R.j + R.h - .2]) if (!(gateAt && Math.abs(i - gateAt.i) < 1.2 && Math.abs(j - gateAt.j) < 1)) add(wallK, i, j + .5, { flip: true })
    for (let j = R.j + .8; j < R.j + R.h - .3; j += 1.8) for (const i of [R.i - .2, R.i + R.w - .2]) if (!(gateAt && Math.abs(i - gateAt.i) < 1 && Math.abs(j - gateAt.j) < 1.2)) add(wallK, i + .5, j)
    if (gateAt) add(gateK, gateAt.i + .5, gateAt.j + .5, { flip: gateAt.side === 'v' })
  }
  if (L.market) ring(L.market, 'wardwall', 'marketgate', { i: L.market.i + L.market.w / 2, j: L.market.j - .2 })
  for (const w of L.wards || []) if (!w.fabricOnly) ring(w, 'wardwall', 'wardgate', wardGate(w, L))
  for (const [k, i, j] of L.props || []) add(k, i, j)
  for (const q of L.passes || []) add('pass_gate', q.i + .5, q.j + .5, { flip: q.dir === 'ew', major: 1 })
  // 梯田边上偶尔一座看田的草棚，水渠口一架水车
  for (let j = 0; j < n; j += 1) for (let i = 0; i < n; i += 1) { const c = cell(i, j); if (c === 't' && (i * 31 + j * 17) % 97 === 0) add('field_hut', i + .5, j + .5); if (c === 'c' && cell(i, j - 1) !== 'c' && cell(i - 1, j) !== 'c' && (i + j) % 3 === 0) add('waterwheel', i + .5, j + .5) }
  return B
}
// 里门开在离十字大街最近的一边
export function wardGate(w, L) {
  const C = L.city; if (!C) return { i: w.i + w.w / 2, j: w.j - .2 }
  const cx = C.i + C.w / 2, cy = C.j + C.h / 2
  const dx = (w.i + w.w / 2) - cx, dy = (w.j + w.h / 2) - cy
  if (Math.abs(dx) < Math.abs(dy)) return { i: w.i + w.w / 2, j: dy > 0 ? w.j - .2 : w.j + w.h - .2 }
  return { i: dx > 0 ? w.i - .2 : w.i + w.w - .2, j: w.j + w.h / 2, side: 'v' }
}

// ---------- 城市肌理：按数值长出来 ----------
export function fabricSignature(s) {
  const P = store.get('player'), c = P?.caps || {}, lv = k => Math.max(0, ...s.plots.filter(p => p.key === k && p.state === 'built').map(p => p.level))
  const fill = Math.round(Math.min(1, (P?.res?.followers || 0) / Math.max(1, c.followers || 1)) * 10)
  return [s.layout, fill, lv('house') >= 5, Math.min(10, lv('market')), (P?.stats?.daoXin || 60) < 45, store.meta.node?.id || 0, (s.wards || []).map(w => w.state + (w.fireUntil ? 'F' : '')).join(''), s.plots.map(p => p.state[0]).join('')].join('|')
}
export function makeFabric(L, s) {
  const B = new Map(), P = store.get('player'), c = P?.caps || {}
  const lv = k => Math.max(0, ...s.plots.filter(p => p.key === k && p.state === 'built').map(p => p.level))
  const busy = new Set(); for (const p of s.plots) for (let y = p.j - 1; y < p.j + p.size + 1; y++) for (let x = p.i - 1; x < p.i + p.size + 1; x++) busy.add(x + ',' + y)
  const fillRatio = Math.min(1, (P?.res?.followers || 0) / Math.max(1, c.followers || 1)), tiled = lv('house') >= 5, sad = (P?.stats?.daoXin || 60) < 45
  const free = (i, j) => !busy.has(i + ',' + j) && !busy.has(i + 1 + ',' + j) && !busy.has(i + ',' + (j + 1)) && !busy.has(i + 1 + ',' + (j + 1))
  const state = id => (s.wards || []).find(w => w.id === id)?.state
  for (const w of L.wards || []) {
    const burnt = state(w.id) === 'burnt', fire = burnt && (s.wards || []).find(x => x.id === w.id)?.fireUntil
    const calm = w.fabricOnly || state(w.id) === 'pacified', r = rng([...w.id].reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7))
    for (let j = w.j; j + 1 < w.j + w.h; j += 2) for (let i = w.i; i + 1 < w.i + w.w; i += 2) {
      if (!free(i, j)) continue
      const x = r(), y = r()
      let k
      if (burnt) k = x < .3 ? 'burn_house' : x < .5 ? 'burn_row' : x < .7 ? 'burn_ground' : x < .8 ? (fire ? 'burn_fire' : 'burn_house') : x < .88 ? 'burn_tree' : null
      else if (!calm) k = x < .3 ? 'fab_ruin' : x < .75 ? 'fab_thatch' : null           // 未归附：破屋多，人少
      else if (x < .25 + .7 * fillRatio) k = sad && y < .15 ? 'fab_ruin' : (tiled ? y < .7 : y < .25) ? (y < .12 ? 'fab_row' : 'fab_tile') : y > .92 ? 'fab_yard' : 'fab_thatch'
      else k = y < .3 ? 'fab_tree' : null
      if (k) putB(B, { kind: 'fab', k, i: i + 1, j: j + 1.6, flip: r() < .5 })
      if (fire && y < .22) putB(B, { kind: 'fab', k: 'smoke', i: i + 1.2, j: j + 1.2 })
    }
    if (burnt) { const g = wardGate(w, L); putB(B, { kind: 'fab', k: 'burn_gate', i: g.i + .5, j: g.j + .6 }) }
  }
  // 山上的村子：台地上三五户，房前屋后几棵树
  for (const [n0, h] of (L.hamlets || []).entries()) {
    const r = rng(500 + n0 * 17), spots = [[0, 0], [-1.6, .4], [1.4, -.6], [.3, 1.7], [-.6, -1.7], [1.8, 1.3], [-1.9, -1.2]]
    for (const [k, [dx, dy]] of spots.entries()) { const x = r(); const kind = k === 6 || (k > 3 && x < .4) ? 'fab_tree' : k === 3 ? 'fab_yard' : x < .35 ? 'fab_tile' : 'fab_thatch'; if (k > 4 + r() * 2) break; putB(B, { kind: 'fab', k: kind, i: h.i + dx + .5, j: h.j + dy + .5, flip: r() < .5 }) }
  }
  if (L.market) {
    const M = L.market, r = rng(99), fill = .3 + .07 * lv('market')
    for (let j = M.j; j + 1 < M.j + M.h; j += 2) for (let i = M.i; i + 1 < M.i + M.w; i += 2) if (free(i, j) && r() < fill) putB(B, { kind: 'fab', k: r() < .55 ? 'fab_stall' : 'fab_shop', i: i + 1, j: j + 1.6, flip: r() < .5 })
  }
  return B
}

export function makeWalkers(L) {
  const who = ['follower', 'woman', 'priest', 'farmer', 'follower', 'woman']
  return (L.walkers || []).map(([from, to], n) => ({ who: who[n % who.length], from, to, speed: 10 + (n * 3) % 7, p: (n * .37) % 1, dir: 1, wait: 0 }))
}
function farmSprite() { const se = season(store.meta.node?.id || 0); return se === '冬' ? 'b_farm_harvest' : se === '秋' ? 'b_farm_autumn' : 'b_farm' }
// 豪强的坞堡：有旗的建筑换成青黑旗（不是黄巾的黄旗）
const GENTRY = new Set(['b_fu_L', 'b_tower_5', 'b_jingtang', 'b_granary_5', 'b_campus', 'b_jiufang'])
export function spriteOf(p) { const r = spriteOf0(p); if (r && p.zone === 'wubao') { const k = r.src.replace('assets/buildings/', '').replace('.webp', ''); if (GENTRY.has(k)) r.src = `assets/buildings/${k}_g.webp` } return r }
function spriteOf0(p) {
  const w = p.size * TW
  if (p.state === 'ruin') return { src: 'assets/buildings/plot_ruin.webp', w: w * .98 }
  if (p.state === 'empty') return p.zone === 'field' || p.zone === 'xfield' ? null : { src: 'assets/buildings/plot_empty.webp', w: w * .98 }
  if (p.state === 'building' || p.state === 'demolishing') return { src: 'assets/buildings/plot_scaffold.webp', w: w * .98 }
  if (p.key === 'fu' && p.size >= 6) return { src: 'assets/buildings/b_fu_L.webp', w: w * 1.04 }
  if (p.key === 'fu') { const t = p.level <= 3 ? 1 : p.level <= 7 ? 2 : 3; return { src: `assets/buildings/b_fu_t${t}.webp`, hub: t, w: w / 421 * 512 } }
  if (p.size >= 4 && BIG.has(p.key)) return { src: `assets/buildings/b_${p.key}_L.webp`, w: w * 1.03 }
  if (p.key === 'chapel') return { src: `assets/buildings/b_chapel${p.level >= 3 ? '_3' : ''}.webp`, w: w * 1.02 }
  if (p.key === 'farm') return { src: `assets/buildings/${farmSprite()}.webp`, w: w * 1.02 }
  if (p.level >= 5 && V5.has(p.key)) return { src: `assets/buildings/b_${p.key}_5.webp`, w: w * 1.06 }
  if (OWN.has(p.key)) return { src: `assets/buildings/b_${p.key}.webp`, w: w * 1.02 }
  return { src: `assets/buildings/b_${p.key}.webp`, w: Math.min(w * .75, p.key === 'house' ? 150 : 130), under: true }
}
