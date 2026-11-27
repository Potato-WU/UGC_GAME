// 据点画面（据点版图设计.md）：县城 112 × 112 格，1 格 ≈ 14 米。
// 地面按 12 × 12 格分块，只画屏幕里的块；全城档（缩放 < 0.5）改画一张低分辨率总图。
// 两层建筑：功能建筑（读模型里的地基，玩家建）+ 城市肌理（民宅、摊位，按读模型的数值用固定种子长出来，不进存档）。
// 只负责画和把点击交出去，不判断任何规则。
import { store } from '../store.js'
import { setting, reduced } from '../settings.js'
import { config } from '../api/index.js'
import { left, fmt } from '../time.js'
import { esc, bName, ico, season } from './kit.js'

const TW = 104, TH = 52, PAD = 4, CH = 12, CM = 2, OVERVIEW = .3, ZMIN = .07, ZMAX = 1.2, STREET = .55
const iso = (i, j) => ({ x: (i - j) * TW / 2, y: (i + j) * TH / 2 })
const DZ = 1   // 格点高度已是世界像素
let HT = null   // 当前版图的格点高度 (n+1)×(n+1)
// 任意一点的地面高度：四个格点双线性插值
const liftOf = (i, j) => { if (!HT) return 0; const N = HT.length - 1, x = Math.max(0, Math.min(N - .001, i)), y = Math.max(0, Math.min(N - .001, j)), x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0
  return (HT[y0][x0] * (1 - fx) + HT[y0][x0 + 1] * fx) * (1 - fy) + (HT[y0 + 1][x0] * (1 - fx) + HT[y0 + 1][x0 + 1] * fx) * fy }
const plotLift = p => liftOf(p.i + p.size / 2, p.j + p.size / 2)
const SIZE = { tree_green: 84, tree_tall: 58, tree_peach: 84, tree_peach_s: 60, bush: 40, rocks: 40, haystack: 50, jars: 32, crates: 44, scarecrow: 30, fence: 92, flag_yellow: 44, flag_white: 44, well: 60, wall: 176,
  wheat: 34, millet: 32, grass_tuft: 20, flowers: 22, stones: 26, firewood: 36, cart: 62, lotus: 44, reeds: 34, grove_leafy: 210, grove_pine: 190, grove_bamboo: 190, mountains: 460, cliff: 170, mound: 150,
  queue: 40, unrest: 20, kneel: 26, scout: 20, beacon: 60, sacks: 58, bridge: 150, house_thatch: 120, house_tile: 120,
  gatetower: 300, cornertower: 200, citybridge: 170, marketgate: 150, wardgate: 110, wardwall: 120, fab_thatch: 190, fab_tile: 190, fab_shop: 190, fab_stall: 190, fab_ruin: 190, fab_row: 190, fab_yard: 190, fab_tree: 170,
  ter_hill: 250, ter_ridge: 260, ter_forest: 260, ter_peak: 330, ter_beacon: 120, ter_ferry: 200, ter_pass: 260, ter_reeds: 150,
  pass_gate: 330, field_hut: 120, waterwheel: 120, terrace_bank: 120, burn_fire: 190, burn_house: 190, burn_row: 190, burn_stall: 190, smoke: 220, burn_tree: 150, burn_gate: 120, burn_ground: 190 }
const SWAY = { tree_green: .028, tree_tall: .035, tree_peach: .03, tree_peach_s: .035, bush: .02, flag_yellow: .05, flag_white: .06, wheat: .05, millet: .055, reeds: .06, grass_tuft: .06, flowers: .04, grove_leafy: .012, grove_pine: .01, grove_bamboo: .02, fab_tree: .015 }
// 第五批零件没到时的替身
const FALLBACK = { gatetower: 'wall', cornertower: 'wall', citybridge: 'bridge', marketgate: 'fence', wardgate: 'fence', wardwall: 'fence', fab_thatch: 'house_thatch', fab_tile: 'house_tile', fab_shop: 'house_tile', fab_stall: 'crates', fab_ruin: 'stones', fab_row: 'house_tile', fab_yard: 'haystack', fab_tree: 'tree_green',
  ter_hill: 'mound', ter_ridge: 'cliff', ter_forest: 'grove_pine', ter_peak: 'mountains', ter_beacon: 'mound', ter_ferry: 'bridge', ter_pass: 'cliff', ter_reeds: 'reeds',
  pass_gate: 'gatetower', field_hut: 'house_thatch', waterwheel: 'well', terrace_bank: 'fence', burn_fire: 'fab_ruin', burn_house: 'fab_ruin', burn_row: 'fab_ruin', burn_stall: 'fab_ruin', smoke: 'fab_ruin', burn_tree: 'stones', burn_gate: 'fence', burn_ground: 'stones' }
const OWN = new Set(['shanzhai', 'tan', 'jingtang', 'porridge', 'campus', 'shelter', 'market', 'gate', 'tower', 'smith', 'craft', 'hospital', 'hidepit', 'chapel', 'wuku', 'fuku', 'keshe', 'fengsui', 'jianghu', 'jiufang', 'bitang', 'majiu', 'caiyuan'])
const V5 = new Set(['shanzhai', 'tan', 'campus', 'gate', 'smith', 'granary', 'house', 'market', 'tower', 'hospital'])   // 「初成」规制（5 级起）换外观
const STEWARD = new Set(['tan', 'jingtang', 'granary', 'porridge', 'campus', 'market', 'smith', 'craft', 'hospital', 'fu', 'wuku', 'fuku', 'keshe', 'fengsui', 'jianghu', 'jiufang', 'bitang'])
const BIG = new Set(['campus', 'tan', 'granary', 'wuku', 'smith', 'craft', 'jianghu'])   // 4 × 4 以上按新占地重新构图的（第六批）
const VIRTUAL = new Set(['gate', 'corner'])   // 四门一体 / 四角一体的地基：不画地基，城门楼、角楼常驻

const imgs = {}, resolved = {}, missing = new Set()
const load = src => imgs[src] ??= new Promise(ok => { const im = new Image(); im.onload = () => { resolved[src] = im; ok(im) }; im.onerror = () => { missing.add(src); ok(null) }; im.src = src })
let cv, ctx, marks, world = null, worldKey = '', tex = null, overview = null, chunks = new Map(), decorB = new Map(), fabricB = new Map(), fabricSig = '', walkers = [], cam = { x: 0, y: 0 }, zoom = 1, clock = 0, hooks = {}, flags = null
export function mount(canvas, marksEl, h) {
  cv = canvas; ctx = cv.getContext('2d'); marks = marksEl; hooks = h
  fetchJSON('assets/buildings/b_fu_flags.json').then(j => flags = j || {})
  bindInput(); mapButton()
  requestAnimationFrame(frame)
}
const fetchJSON = url => new Promise(ok => { const x = new XMLHttpRequest(); x.open('GET', url); x.onload = () => { try { ok(JSON.parse(x.responseText)) } catch { ok(null) } }; x.onerror = () => ok(null); x.send() })
const layoutOf = s => config()?.layouts?.[s?.layout]
const toWorld = (i, j) => iso(i + PAD, j + PAD)
const center = (i, j) => { const p = toWorld(i, j); return { x: p.x, y: p.y + TH / 2 - liftOf(i, j) } }
const toW = (i, j) => { const p = toWorld(i, j); return { x: p.x, y: p.y - liftOf(i, j) } }
const toGrid = (x, y) => { const a = y / (TH / 2), b = x / (TW / 2); return { i: (a + b) / 2 - PAD, j: (a - b) / 2 - PAD } }
const kitSrc = k => { const s = `assets/kit/${k}.webp`; return missing.has(s) && FALLBACK[k] ? `assets/kit/${FALLBACK[k]}.webp` : s }

// ---------- 地面：分块 ----------
function cellOf(L) { const n = L.n; return (i, j) => (i < 0 || j < 0 || i >= n || j >= n) ? 'g' : L.terrain[j][i] }
// 把格子区域 [i0, i0+w) × [j0, j0+h) 画成一张等距图；Sz 为俯视中间图每格像素，D 为输出倍率
function paintRegion(L, i0, j0, w, h, Sz, D, blur) {
  const cell = cellOf(L), W = w * Sz, H = h * Sz
  const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c }
  const fill = (c, k) => { if (!tex[k]) { c.fillStyle = { grass: '#8fa557', dirt: '#d2b27a', field: '#8a6a3a', water: '#5fa49c', hill: '#9aa868' }[k]; c.fillRect(0, 0, W, H); return } const p = c.createPattern(tex[k], 'repeat'); p.setTransform(new DOMMatrix().translate(-i0 * Sz, -j0 * Sz).scale(Sz / 128)); c.fillStyle = p; c.fillRect(0, 0, W, H) }
  const top = mk(), t = top.getContext('2d'); fill(t, 'grass')
  const code = { d: 'dirt', r: 'dirt', m: 'dirt', l: 'dirt', f: 'field', p: 'field', t: 'field', w: 'water', c: 'water', h: 'grass', k: 'grass' }
  for (const k of ['dirt', 'field', 'water']) {
    const m = mk(), mc = m.getContext('2d'); mc.fillStyle = '#fff'; let any = false
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (code[cell(i0 + x, j0 + y)] === k) { mc.fillRect(x * Sz, y * Sz, Sz, Sz); any = true }
    if (!any) continue
    const s = mk(), sc = s.getContext('2d'); if (blur) sc.filter = `blur(${(k === 'water' ? 9 : 7) * Sz / 64}px)`; sc.drawImage(m, 0, 0); sc.filter = 'none'; sc.globalCompositeOperation = 'source-in'; fill(sc, k); t.drawImage(s, 0, 0)
  }
  const rd = mk(), rc = rd.getContext('2d'); rc.fillStyle = 'rgba(120,80,40,.24)'
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = cell(i0 + x, j0 + y); if (c === 'r') rc.fillRect(x * Sz + Sz * .1, y * Sz + Sz * .1, Sz * .8, Sz * .8); if (c === 'l') rc.fillRect(x * Sz + Sz * .3, y * Sz + Sz * .3, Sz * .4, Sz * .4); if (c === 'h' || c === 'k') { rc.fillStyle = c === 'k' ? 'rgba(70,64,40,.42)' : 'rgba(80,90,40,.2)'; rc.fillRect(x * Sz, y * Sz, Sz, Sz); rc.fillStyle = 'rgba(120,80,40,.24)' } }
  if (blur) t.filter = `blur(${6 * Sz / 64}px)`; t.drawImage(rd, 0, 0); t.filter = 'none'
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
  if (anyK) { if (blur) t.filter = `blur(${10 * Sz / 64}px)`; t.drawImage(rk, 0, 0); t.filter = 'none' }
  // ---- 地形网格：每格两个三角形，贴上面的俯视贴图，再按坡向打光（光从西北上方来） ----
  const HV = L.heightV, N = L.n, hz = (x, y) => HV ? HV[Math.max(0, Math.min(N, y))][Math.max(0, Math.min(N, x))] : 0
  let lo = 0, hi = 0
  for (let y = j0; y <= j0 + h; y++) for (let x = i0; x <= i0 + w; x++) { const v = hz(x, y); if (v < lo) lo = v; if (v > hi) hi = v }
  const GW = (w + h) * TW / 2, GH = (w + h) * TH / 2, M = hi, B = -lo
  const g = document.createElement('canvas'); g.width = Math.ceil(GW * D); g.height = Math.ceil((GH + M + B) * D)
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
async function loadTex() { const T = {}; for (const k of ['grass', 'dirt', 'field', 'water']) T[k] = await load(`assets/kit/tex_${k}.webp`); return T }
function chunkAt(L, ci, cj) {
  const k = ci + ',' + cj; let c = chunks.get(k)
  if (c) { chunks.delete(k); chunks.set(k, c); return c }   // 近用的挪到最后（LRU）
  return null
}
let building = false, builtThisFrame = false   // 每帧最多新画一块地面，其余先用总图垫着
function ensureChunk(L, ci, cj) {
  const k = ci + ',' + cj
  if (chunks.has(k) || building) return
  building = true; builtThisFrame = true
  const i0 = ci * CH - CM, j0 = cj * CH - CM
  chunks.set(k, paintRegion(L, i0, j0, CH + CM * 2, CH + CM * 2, setting('quality') === 'saver' ? 40 : 64, 1, true))
  while (chunks.size > 64) chunks.delete(chunks.keys().next().value)
}

// ---------- 景物（静态，按块分桶，种子固定） ----------
function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }
const bucketKey = (i, j) => Math.floor(i / CH) + ',' + Math.floor(j / CH)
function putB(B, it) { const k = bucketKey(it.i, it.j); let a = B.get(k); if (!a) B.set(k, a = []); const c = toW(it.i, it.j), z = liftOf(it.i, it.j); a.push({ ...it, x: c.x, y: c.y, sy: c.y + z, ph: (it.i * 1.7 + it.j * 2.3) % 6.28 }) }
function makeDecor(L) {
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
function wardGate(w, L) {
  const C = L.city; if (!C) return { i: w.i + w.w / 2, j: w.j - .2 }
  const cx = C.i + C.w / 2, cy = C.j + C.h / 2
  const dx = (w.i + w.w / 2) - cx, dy = (w.j + w.h / 2) - cy
  if (Math.abs(dx) < Math.abs(dy)) return { i: w.i + w.w / 2, j: dy > 0 ? w.j - .2 : w.j + w.h - .2 }
  return { i: dx > 0 ? w.i - .2 : w.i + w.w - .2, j: w.j + w.h / 2, side: 'v' }
}

// ---------- 城市肌理：按数值长出来 ----------
function fabricSignature(s) {
  const P = store.get('player'), c = P?.caps || {}, lv = k => Math.max(0, ...s.plots.filter(p => p.key === k && p.state === 'built').map(p => p.level))
  const fill = Math.round(Math.min(1, (P?.res?.followers || 0) / Math.max(1, c.followers || 1)) * 10)
  return [s.layout, fill, lv('house') >= 5, Math.min(10, lv('market')), (P?.stats?.daoXin || 60) < 45, store.meta.node?.id || 0, (s.wards || []).map(w => w.state + (w.fireUntil ? 'F' : '')).join(''), s.plots.map(p => p.state[0]).join('')].join('|')
}
function makeFabric(L, s) {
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

// ---------- 走动的人 ----------
function makeWalkers(L) {
  const who = ['follower', 'woman', 'priest', 'farmer', 'follower', 'woman']
  return (L.walkers || []).map(([from, to], n) => ({ who: who[n % who.length], from, to, speed: 10 + (n * 3) % 7, p: (n * .37) % 1, dir: 1, wait: 0 }))
}

// ---------- 地块精灵 ----------
function farmSprite() { const se = season(store.meta.node?.id || 0); return se === '冬' ? 'b_farm_harvest' : se === '秋' ? 'b_farm_autumn' : 'b_farm' }
function spriteOf(p) {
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
function drawImg(src, x, y, w, { sway = 0, ph = 0, flip = false, alpha = 1 } = {}, label) {
  const im = resolved[src]
  if (!im) { if (label != null) placeholder(x, y, Math.min(w, 150), label); load(src); return }
  const h = w * im.height / im.width
  ctx.save(); ctx.globalAlpha = alpha; ctx.translate(x, y)
  if (sway && !reduced() && zoom >= OVERVIEW) { const a = Math.sin(clock * 1.6 + ph) * sway + Math.sin(clock * 3.1 + ph) * sway * .35; ctx.transform(1, 0, Math.tan(a), 1, 0, 0) }
  if (flip) ctx.scale(-1, 1)
  ctx.drawImage(im, -w / 2, -h, w, h); ctx.restore()
}
function placeholder(x, y, w, label) {
  ctx.save(); ctx.fillStyle = 'rgba(243,232,207,.75)'; ctx.strokeStyle = '#9b2a1f'; ctx.setLineDash([4, 3]); ctx.lineWidth = 1.5
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w / 2, y - w / 4); ctx.lineTo(x, y - w / 2); ctx.lineTo(x - w / 2, y - w / 4); ctx.closePath(); ctx.fill(); ctx.stroke()
  if (label) { ctx.setLineDash([]); ctx.fillStyle = '#3b2416'; ctx.font = '700 11px "Noto Serif SC",serif'; ctx.textAlign = 'center'; ctx.fillText(label, x, y - w / 4 + 4) }
  ctx.restore()
}
function drawPlot(p) {
  const zl = plotLift(p)
  if (VIRTUAL.has(p.zone)) { if (p.dueAt) { const b = toWorld(p.i + p.size, p.j + p.size); b.y -= zl; drawImg('assets/buildings/plot_scaffold.webp', b.x, b.y, TW * 1.4) } return }
  const bottom = toWorld(p.i + p.size, p.j + p.size), mid = toWorld(p.i + p.size / 2, p.j + p.size / 2); bottom.y -= zl; mid.y -= zl
  const sp = spriteOf(p); if (!sp) return
  if (sp.hub) {
    const w = sp.w, x0 = bottom.x - w / 2, y0 = bottom.y - 455 / 512 * w, s = w / 512, im = resolved[sp.src]
    if (!im) { load(sp.src); placeholder(bottom.x, bottom.y, p.size * TW, '渠帅府'); return }
    ctx.drawImage(im, x0, y0, w, w)
    const fl = resolved[`assets/buildings/b_fu_t${sp.hub}_flag.webp`]; if (!fl) load(`assets/buildings/b_fu_t${sp.hub}_flag.webp`)
    if (fl && !reduced() && zoom >= OVERVIEW && !store.get('player')?.flags?.whiteFlags) for (const [a, b, c2, d] of (flags?.[sp.hub] || [])) { const fw = c2 - a; for (let x = a; x < c2; x += 2) { const k = (c2 - x) / fw, dy = Math.sin(clock * 4.2 - k * 5 + a) * 2.6 * k; ctx.drawImage(fl, x, b - 2, 2, d - b + 4, x0 + x * s, y0 + (b - 2 + dy) * s, 2 * s + .3, (d - b + 4) * s) } }
    if (p.dueAt) drawImg('assets/buildings/plot_scaffold.webp', bottom.x + TW * .7, bottom.y - TH * .4, TW * 1.3)
    return
  }
  if (sp.under) { drawImg('assets/buildings/plot_empty.webp', bottom.x, bottom.y + 3, p.size * TW * .98); drawImg(sp.src, mid.x, mid.y + TH * .45, sp.w, {}, bName(p.key)) }
  else drawImg(sp.src, bottom.x, bottom.y + (p.state === 'built' ? 4 : 3), sp.w, { alpha: p.locked ? .5 : 1 }, p.state === 'built' ? bName(p.key) : '')
  if (p.state === 'built' && p.dueAt) drawImg('assets/buildings/plot_scaffold.webp', bottom.x + TW * .45 * p.size / 2, bottom.y - TH * .2, TW * .9)
}

// ---------- 地图标记（网页元素） ----------
let markEls = [], labelEls = [], lastSig = ''
const ZNAME0 = { camp: '营区', works: '工坊区', refugee: '城门外', ridge: '岗', pond: '陂塘', corner: '角楼' }
function buildMarks(s, L) {
  const sig = JSON.stringify([s.plots, s.fields, s.wards, s.anomalies, s.bubbles, store.get('player')?.stats?.policy])
  if (sig === lastSig && markEls.length) return
  lastSig = sig; marks.innerHTML = ''; markEls = []; labelEls = []
  const add = (wx, wy, html, onClick, ref, label) => {
    const el = document.createElement(onClick ? 'button' : 'div'); el.className = 'mark' + (label ? ' lbl' : ''); el.innerHTML = html
    if (onClick) { el.type = 'button'; el.addEventListener('click', e => { e.stopPropagation(); onClick(e) }); el.addEventListener('pointerdown', e => e.stopPropagation()) }
    marks.appendChild(el); const m = { el, wx, wy, ref }; (label ? labelEls : markEls).push(m); return m
  }
  for (const p of [...s.plots, ...s.fields]) {
    const mid = toWorld(p.i + p.size / 2, p.j + p.size / 2); mid.y -= plotLift(p); const cx = mid.x, cy = mid.y + TH * p.size / 2 * .5, tall = p.key === 'fu' ? 60 + p.size * 30 : p.size === 1 ? 30 : 40 + p.size * 28
    if (p.dueAt) { add(cx, cy - tall - 8, '', () => hooks.onPlot?.(p), { dueAt: p.dueAt }); continue }
    if (p.state === 'empty' && p.locked) { add(cx, cy - 6, `<span class="tagname dim">${esc(L.zoneNames?.[p.zone] || ZNAME0[p.zone] || '空地')} · ${'①②③④⑤⑥⑦'[p.locked - 1]}开放</span>`, () => hooks.onPlot?.(p)); continue }
    if (p.state === 'empty') { add(cx, cy + 4, `<span class="bub build">${ico('build')}${p.zone === 'field' || p.zone === 'xfield' ? '' : VIRTUAL.has(p.zone) ? (p.zone === 'gate' ? '修城门' : '修角楼') : '建造'}</span>`, () => hooks.onPlot?.(p)); continue }
    if (p.state === 'ruin') { const w = (s.wards || []).find(x => x.id === p.ward); if (w && w.state !== 'pacified') continue; add(cx, cy - 20, '<span class="tagname">破屋 · 可拆</span>', () => hooks.onPlot?.(p)); continue }
    if (p.state !== 'built' || p.key === 'farm' || p.key === 'caiyuan') continue
    const need = STEWARD.has(p.key) && !p.stewardId
    add(cx, cy - tall + 18, `<span class="tagname">${esc(bName(p.key))}<i>${p.level} 级</i>${need ? '<span class="reddot" title="缺管事"></span>' : ''}</span>`, VIRTUAL.has(p.zone) ? () => hooks.onPlot?.(p) : null)
  }
  // 里：未归附的里在里门处挂牌，点开安抚
  for (const w of L.wards || []) {
    if (w.fabricOnly) continue
    const st = (s.wards || []).find(x => x.id === w.id); if (!st) continue
    const g = wardGate(w, L), c = toW(g.i + .5, g.j + .5)
    add(c.x, c.y - 30, `<span class="tagname ${st.state === 'pacified' ? 'dim' : 'warn2'}">${esc(w.name)}${st.state === 'pacified' ? '' : st.state === 'burnt' ? ' · 被烧 · 可重修' : ' · 未归附'}</span>`, st.state === 'pacified' ? null : () => hooks.onWard?.(st, w))
  }
  for (const b of s.bubbles || []) { const p = s.plots.find(x => x.id === b.plotId); if (!p || p.dueAt) continue; const mid = toWorld(p.i + p.size / 2, p.j + p.size / 2); mid.y -= plotLift(p); add(mid.x + 24, mid.y - 40 - p.size * 18, `<span class="bub ghost">${ico(b.kind)}${esc(b.text)}/旬</span>`) }
  for (const a of s.anomalies || []) if (a.event) { const at = anomalyPos(a, L); add(at.x, at.y - 46, '<span class="bub alert">！</span>', () => hooks.onAnomaly?.(a)) }
  // 全城档的区名牌：点一下进入街景
  for (const l of L.labels || []) { if (l.road ? !setting('roadLabels') : !setting('labels')) continue; const c = toW(l.i, l.j); add(c.x, c.y, `<span class="zlabel${l.road ? ' road' : l.far ? ' mtn' : ''}">${esc(l.name)}</span>`, () => zoomTo(STREET, l.i, l.j), null, true) }
  placeMarks()
}
function anomalyPos(a, L) { const P = (L.anchors || {})[a.kind] || [L.n / 2, L.n / 2]; return center(P[0], P[1]) }
function cityView(L, anim) { const C = L.city || { i: 0, j: 0, w: L.n, h: L.n }, z = Math.max(ZMIN, 370 / ((C.w + C.h) * TW / 2 + 6 * TW)); if (anim) zoomTo(z, C.i + C.w / 2, C.j + C.h / 2 + 4); else focus(C.i + C.w / 2, C.j + C.h / 2 + 4, z) }
// 设置变了：名牌重排；画质变了重画地面
addEventListener('ls-settings', e => { lastSig = ''; if (e.detail?.k === 'quality') chunks = new Map() })
function placeMarks() {
  const far = zoom < OVERVIEW
  marks.classList.toggle('far', far)
  for (const m of far ? labelEls : markEls) {
    m.el.style.transform = `translate(${((m.wx - cam.x) * zoom).toFixed(1)}px, ${((m.wy - cam.y) * zoom).toFixed(1)}px) translate(-50%, -100%)`
    if (m.ref?.dueAt) { const l = left(m.ref.dueAt), html = l > 0 ? `<span class="bub tm">${ico('time')}${fmt(l)}</span>` : '<span class="bub done">完工</span>'; if (m.el.innerHTML !== html) m.el.innerHTML = html }
  }
}

// ---------- 镜头与输入 ----------
function clampCam() { if (!world) return; const vw = 390 / zoom, vh = 844 / zoom; cam.x = Math.max(world.x0 - vw * .3, Math.min(world.x1 - vw * .7, cam.x)); cam.y = Math.max(world.y0 - vh * .3, Math.min(world.y1 - vh * .7, cam.y)) }
function setZoom(z, sx, sy) { const nz = Math.max(ZMIN, Math.min(ZMAX, z)), wx = cam.x + sx / zoom, wy = cam.y + sy / zoom; zoom = nz; cam.x = wx - sx / zoom; cam.y = wy - sy / zoom; clampCam(); syncMapBtn() }
let anim = null
function zoomTo(z, i, j) { const c = center(i, j); anim = { z0: zoom, z1: z, x0: cam.x + 195 / zoom, y0: cam.y + 422 / zoom, x1: c.x, y1: c.y, start: performance.now() } }
function bindInput() {
  const pts = new Map(); let drag = null, pinch = null
  const st = () => document.getElementById('stage'), sc = () => st().getBoundingClientRect().width / 390
  const local = e => { const r = st().getBoundingClientRect(), s = sc(); return { x: (e.clientX - r.left) / s, y: (e.clientY - r.top) / s } }
  cv.addEventListener('pointerdown', e => { anim = null; cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, local(e)); if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, z: zoom }; drag = null } else { const p = local(e); drag = { x: p.x, y: p.y, cx: cam.x, cy: cam.y, moved: 0 } } })
  cv.addEventListener('pointermove', e => { if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, local(e)); if (pinch && pts.size === 2) { const [a, b] = [...pts.values()]; return setZoom(pinch.z * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d, (a.x + b.x) / 2, (a.y + b.y) / 2) } if (!drag) return; const p = local(e), dx = p.x - drag.x, dy = p.y - drag.y; drag.moved = Math.max(drag.moved, Math.abs(dx) + Math.abs(dy)); cam.x = drag.cx - dx / zoom; cam.y = drag.cy - dy / zoom; clampCam() })
  const end = e => { pts.delete(e.pointerId); if (pts.size < 2) pinch = null; if (drag && drag.moved < 6 && e.type === 'pointerup') tap(local(e)); if (!pts.size) drag = null }
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end)
  cv.addEventListener('wheel', e => { e.preventDefault(); anim = null; const p = local(e); setZoom(zoom * (e.deltaY < 0 ? 1.12 : .89), p.x, p.y) }, { passive: false })
}
// 「全城 / 街景」切换按钮
let mapBtn = null
function mapButton() {
  mapBtn = document.createElement('button'); mapBtn.className = 'float mapbtn'; mapBtn.type = 'button'
  mapBtn.addEventListener('click', () => { const L = layoutOf(store.get('stronghold')); if (!L) return; if (zoom < OVERVIEW) zoomTo(STREET, L.camera.i, L.camera.j); else cityView(L, true) })
  document.getElementById('stage').appendChild(mapBtn); syncMapBtn()
}
function syncMapBtn() { if (mapBtn) mapBtn.textContent = zoom < OVERVIEW ? '街景' : '全城' }
function tap(p) {
  const s = store.get('stronghold'); if (!s) return
  const wx = cam.x + p.x / zoom, wy = cam.y + p.y / zoom
  if (zoom < OVERVIEW) { const g = toGrid(wx, wy); return zoomTo(STREET, g.i, g.j) }
  const all = [...s.plots, ...s.fields].map(pl => { const b = toWorld(pl.i + pl.size, pl.j + pl.size); b.y -= plotLift(pl); return { pl, bx: b.x, by: b.y } })
  const hits = all.filter(({ pl, bx, by }) => { const h = pl.state === 'built' ? 40 + pl.size * 50 : 60; return Math.abs(wx - bx) < TW * pl.size * .48 && wy < by && wy > by - TH * pl.size - (h - 60) })
  if (hits.length) { hits.sort((a, b) => b.by - a.by); hooks.onPlot?.(hits[0].pl) }
}
export function focus(i, j, z) { if (z) zoom = z; const c = center(i, j); cam.x = c.x - 195 / zoom; cam.y = c.y - 422 / zoom; clampCam(); syncMapBtn() }
export const camera = () => ({ zoom, ...cam })

// ---------- 每帧 ----------
let t0 = performance.now()
const SKY = () => { const g = ctx.createLinearGradient(0, 0, 0, 844); g.addColorStop(0, '#d9dcc4'); g.addColorStop(.5, '#a9b57a'); g.addColorStop(1, '#8a9c58'); return g }
let sky, vign
let skip = false
function frame(nowT) {
  building = false; builtThisFrame = false
  if (setting('quality') === 'saver' && (skip = !skip)) { requestAnimationFrame(frame); return }
  const dt = Math.min(.05, (nowT - t0) / 1000); t0 = nowT; clock += dt
  const s = store.get('stronghold'), L = layoutOf(s)
  ctx.setTransform(2, 0, 0, 2, 0, 0); ctx.fillStyle = sky ??= SKY(); ctx.fillRect(0, 0, 390, 844)
  if (L && worldKey !== L.key + (L.site || '')) {
    worldKey = L.key + (L.site || ''); HT = L.heightV || null; world = null; chunks = new Map(); overview = null; decorB = makeDecor(L); fabricSig = ''; walkers = makeWalkers(L); lastSig = ''
    const N = L.n + PAD * 2, a = toWorld(-PAD, L.n + PAD), b = toWorld(L.n + PAD, -PAD), c = toWorld(L.n + PAD, L.n + PAD), d = toWorld(-PAD, -PAD)
    ;(tex ? Promise.resolve(tex) : loadTex()).then(T => { tex = T; overview = paintRegion(L, -PAD, -PAD, N, N, 6, .3, false); world = { x0: a.x, x1: b.x, y0: d.y - 300, y1: c.y }; setting('startView') === 'city' ? cityView(L) : focus(L.camera.i, L.camera.j, STREET) })
  }
  if (!world || !s || document.getElementById('page')?.hidden === false) { requestAnimationFrame(frame); return }
  if (anim) { anim.t = Math.min(1, (nowT - anim.start) / 450); const e = 1 - (1 - anim.t) ** 3; zoom = anim.z0 + (anim.z1 - anim.z0) * e; const x = anim.x0 + (anim.x1 - anim.x0) * e, y = anim.y0 + (anim.y1 - anim.y0) * e; cam.x = x - 195 / zoom; cam.y = y - 422 / zoom; clampCam(); syncMapBtn(); if (anim.t >= 1) anim = null }
  const sig = fabricSignature(s); if (sig !== fabricSig) { fabricSig = sig; fabricB = makeFabric(L, s) }
  buildMarks(s, L)
  ctx.setTransform(2 * zoom, 0, 0, 2 * zoom, -cam.x * 2 * zoom, -cam.y * 2 * zoom)
  const far = zoom < OVERVIEW, vx0 = cam.x, vy0 = cam.y, vx1 = cam.x + 390 / zoom, vy1 = cam.y + 844 / zoom
  // 地面
  if (far) ctx.drawImage(overview.canvas, overview.x, overview.y, overview.w, overview.h)
  else {
    const g = [toGrid(vx0, vy0), toGrid(vx1, vy0), toGrid(vx0, vy1), toGrid(vx1, vy1)]
    const ci0 = Math.floor((Math.min(...g.map(q => q.i)) - 1) / CH), ci1 = Math.floor((Math.max(...g.map(q => q.i)) + 1) / CH), cj0 = Math.floor((Math.min(...g.map(q => q.j)) - 1) / CH), cj1 = Math.floor((Math.max(...g.map(q => q.j)) + 1) / CH)
    ctx.drawImage(overview.canvas, overview.x, overview.y, overview.w, overview.h)   // 块还没画好时先垫一层总图
    const order = []; for (let cj = cj0; cj <= cj1 + 1; cj++) for (let ci = ci0; ci <= ci1 + 1; ci++) order.push([ci, cj])
    order.sort((a, b) => a[0] + a[1] - b[0] - b[1])   // 高的块会往上盖住后面的块，按前后顺序画
    for (const [ci, cj] of order) {
      if (ci * CH > L.n + PAD || cj * CH > L.n + PAD || (ci + 1) * CH < -PAD || (cj + 1) * CH < -PAD) continue
      const c = chunkAt(L, ci, cj); if (c) ctx.drawImage(c.canvas, c.x, c.y, c.w, c.h); else ensureChunk(L, ci, cj)
    }
  }
  // 物件：只取屏幕附近的桶
  const P = store.get('player'), white = (store.meta.node?.id || 0) === 5, nodeId = store.meta.node?.id || 0
  const items = [], m = 300
  const inView = it => it.x > vx0 - m && it.x < vx1 + m && it.y > vy0 - 60 && it.y < vy1 + 500
  const gv = [toGrid(vx0 - m, vy0 - 60), toGrid(vx1 + m, vy0 - 60), toGrid(vx0 - m, vy1 + 500), toGrid(vx1 + m, vy1 + 500)]
  const bi0 = Math.floor(Math.min(...gv.map(q => q.i)) / CH), bi1 = Math.floor(Math.max(...gv.map(q => q.i)) / CH), bj0 = Math.floor(Math.min(...gv.map(q => q.j)) / CH), bj1 = Math.floor(Math.max(...gv.map(q => q.j)) / CH)
  for (let bj = bj0; bj <= bj1; bj++) for (let bi = bi0; bi <= bi1; bi++) {
    for (const it of decorB.get(bi + ',' + bj) || []) if ((!far || it.major || it.far) && inView(it)) items.push(it)
    for (const it of fabricB.get(bi + ',' + bj) || []) if (inView(it)) items.push(it)
  }
  if (!far) for (const [nd, i, j] of L.nodeFlags || []) if (nodeId >= nd) { const c = toW(i, j); items.push({ kind: 'decor', k: 'flag_yellow', state: 'flag', x: c.x, y: c.y, ph: i }) }
  for (const p of [...s.plots, ...s.fields]) { const b = toWorld(p.i + p.size, p.j + p.size); b.y -= plotLift(p); if (b.x > vx0 - p.size * TW && b.x < vx1 + p.size * TW && b.y > vy0 - 40 && b.y < vy1 + p.size * 200) items.push({ kind: 'plot', p, y: b.y - TH * p.size * .35, sy: b.y + plotLift(p) - TH * p.size * .35 }) }
  if (!far) {
    for (const a of s.anomalies || []) { const c = anomalyPos(a, L); items.push({ kind: 'anom', a, x: c.x, y: c.y }) }
    for (const w of setting('walkers') ? walkers : []) {
      if (!reduced()) { if (w.wait > 0) w.wait -= dt; else { const len = Math.hypot(w.to[0] - w.from[0], w.to[1] - w.from[1]); w.p += w.dir * w.speed / TW * 1.6 * dt / Math.max(len, .1); if (w.p >= 1 || w.p <= 0) { w.p = Math.max(0, Math.min(1, w.p)); w.dir *= -1; w.wait = .8 } } }
      const i = w.from[0] + (w.to[0] - w.from[0]) * w.p, j = w.from[1] + (w.to[1] - w.from[1]) * w.p, c = center(i, j); if (!inView(c)) continue
      const di = (w.to[0] - w.from[0]) * w.dir, dj = (w.to[1] - w.from[1]) * w.dir, sx = di - dj, sy = di + dj
      items.push({ kind: 'walker', x: c.x, y: c.y, sy: c.y + liftOf(i, j), src: `assets/people/${w.who}_${sy > 0 ? (sx < 0 ? 'walk' : 'walkR') : (sx < 0 ? 'back' : 'backR')}_strip.webp`, frame: (w.wait > 0 || reduced()) ? 1 : Math.floor(clock / .17) % 4 })
    }
  }
  items.sort((a, b) => (a.sy ?? a.y) - (b.sy ?? b.y))
  for (const it of items) {
    if (it.kind === 'decor' || it.kind === 'fab') { const k = white && it.state === 'flag' && it.k === 'flag_yellow' ? 'flag_white' : it.k; drawImg(kitSrc(k), it.x, it.y, (SIZE[k] || 60) * (it.sc || 1), { sway: SWAY[k], ph: it.ph, flip: it.flip, alpha: it.alpha ?? (it.far ? .85 : 1) }) }
    else if (it.kind === 'plot') drawPlot(it.p)
    else if (it.kind === 'anom' && it.a.kind === 'guard') { for (const dx of [-22, 22]) drawImg('assets/people/follower_guard.webp', it.x + dx, it.y + Math.abs(dx) * .3, 40) }
    else if (it.kind === 'anom') { drawImg(`assets/kit/${it.a.kind}.webp`, it.x, it.y, SIZE[it.a.kind] || 30); if (it.a.kind === 'beacon' && !reduced()) { ctx.save(); ctx.globalAlpha = .35 + .2 * Math.sin(clock * 9); ctx.fillStyle = '#ffb347'; ctx.beginPath(); ctx.arc(it.x, it.y - 57, 10, 0, 7); ctx.fill(); ctx.restore() } }
    else { ctx.fillStyle = 'rgba(59,36,22,.22)'; ctx.beginPath(); ctx.ellipse(it.x, it.y - 1, 9, 3.2, 0, 0, 7); ctx.fill(); const im = resolved[it.src]; if (im) ctx.drawImage(im, it.frame * 128, 0, 128, 128, it.x - 21, it.y - 41, 42, 42); else load(it.src) }
  }
  ctx.setTransform(2, 0, 0, 2, 0, 0)
  vign ??= (() => { const g = ctx.createRadialGradient(195, 422, 260, 195, 422, 620); g.addColorStop(0, 'rgba(255,220,150,0)'); g.addColorStop(1, 'rgba(60,40,20,.28)'); return g })()
  ctx.fillStyle = vign; ctx.fillRect(0, 0, 390, 844)
  if (white) { ctx.fillStyle = 'rgba(70,85,110,.18)'; ctx.fillRect(0, 0, 390, 844) }
  const se = season(nodeId)
  if (se === '冬') { ctx.fillStyle = 'rgba(214,226,240,.16)'; ctx.fillRect(0, 0, 390, 844) } else if (se === '秋') { ctx.fillStyle = 'rgba(214,140,40,.09)'; ctx.fillRect(0, 0, 390, 844) }
  placeMarks()
  requestAnimationFrame(frame)
}
