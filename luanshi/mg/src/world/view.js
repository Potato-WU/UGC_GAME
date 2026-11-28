// 据点地图（Pixi 场景）。地面按 12 × 12 格分块，每块用 Canvas 2D 画一次再转贴图；景物、建筑、行人是精灵，按前后排序；
// 名牌、气泡在屏幕空间一层。只负责画和把点击交出去，不判断任何规则。
import { PIXI, sprite, setSprite, fit, text, rect, texFrom, ready, frameTex, tex } from '../px.js'
import { store } from '../../../src/store.js'
import { left, fmt } from '../../../src/time.js'
import { setting, reduced, onSetting } from '../settings.js'
import { offscreen } from '../plat.js'
import { layerOpen } from '../ui/kit.js'
import * as C from './core.js'
const { TW, TH, PAD, CH, CM, OVERVIEW, ZMIN, ZMAX, STREET } = C
const ICON = { grain: 'grain', coin: 'money', followers: 'people', wood: 'wood', weapon: 'arms', soldiers: 'arms', time: 'time', build: 'build', up: 'up', wine: 'grain', iron: 'wood' }
const ZNAME0 = { camp: '营区', works: '工坊区', refugee: '城门外', ridge: '岗', pond: '陂塘', corner: '角楼', fort: '山寨' }
const bName = k => (globalThis.__cfg?.()?.buildings || []).find(b => b.key === k)?.name || k

export function createWorld(app, { VW, VH, hooks }) {
  const root = new PIXI.Container()              // 整个据点层（含屏幕空间的名牌）
  const sky = new PIXI.Sprite(skyTex(VW, VH)); sky.width = VW; sky.height = VH; root.addChild(sky)
  const scene = new PIXI.Container(); root.addChild(scene)      // 世界坐标：缩放 + 平移
  const ground = new PIXI.Container(), objs = new PIXI.Container(); objs.sortableChildren = true
  scene.addChild(ground, objs)
  const overlay = new PIXI.Container(); root.addChild(overlay)  // 季节、暗角
  const vign = new PIXI.Sprite(vignTex(VW, VH)); vign.width = VW; vign.height = VH; overlay.addChild(vign)
  const tint = rect(VW, VH, 0xffffff, { alpha: 0 }); overlay.addChild(tint)
  const marks = new PIXI.Container(); root.addChild(marks)
  const snow = new PIXI.Graphics(); root.addChild(snow); const flakes = Array.from({ length: 70 }, (_, k) => ({ x: (k * 97) % VW, y: (k * 53) % VH, v: 18 + (k % 5) * 7, r: 1 + (k % 3) * .6 }))   // 冬天下雪（成品审核：画面随季节变）
  // 右上角小地图：整张版图的缩略，框出当前镜头；点哪里跳到哪里
  const mini = new PIXI.Container(); mini.x = VW - 104; mini.y = 172; root.addChild(mini); let miniS = null; const miniF = new PIXI.Graphics(), MW = 96
  mini.eventMode = 'static'; mini.on('pointertap', e => { if (!overview || !miniS) return; const p = mini.toLocal(e.global), wx = overview.x + p.x / MW * overview.w, wy = overview.y + p.y / miniS.height * overview.h; e.stopPropagation(); anim = null; cam.x = wx - VW / 2 / zoom; cam.y = wy - VH / 2 / zoom; clampCam() })
  // 输入层：整屏透明，接拖动、缩放、点击
  const hit = new PIXI.Graphics(); hit.beginFill(0, .001).drawRect(0, 0, VW, VH).endFill(); hit.eventMode = 'static'; root.addChildAt(hit, 2)

  let L = null, key = '', world = null, overview = null, ovSprite = null, chunks = new Map(), decorB = new Map(), decorS = new Map(), fabric = [], fabricSig = '', plotSig = '', plotS = [], walkers = [], walkS = [], anomS = []
  let cam = { x: 0, y: 0 }, zoom = STREET, clock = 0, anim = null, lastMarks = ''
  const markItems = [], labelItems = []
  let hide = null, nodeSig = '', nodeS = []   // 攻坞时：被毁的墙段、建筑不画（由战斗层给一个判断函数）

  // ---------- 镜头 ----------
  const clampCam = () => { if (!world) return; const vw = VW / zoom, vh = VH / zoom; cam.x = Math.max(world.x0 - vw * .3, Math.min(world.x1 - vw * .7, cam.x)); cam.y = Math.max(world.y0 - vh * .3, Math.min(world.y1 - vh * .7, cam.y)) }
  const setZoom = (z, sx, sy) => { const nz = Math.max(ZMIN, Math.min(ZMAX, z)), wx = cam.x + sx / zoom, wy = cam.y + sy / zoom; zoom = nz; cam.x = wx - sx / zoom; cam.y = wy - sy / zoom; clampCam() }
  const focus = (i, j, z) => { if (z) zoom = z; const c = C.center(i, j); cam.x = c.x - VW / 2 / zoom; cam.y = c.y - VH / 2 / zoom; clampCam() }
  const zoomTo = (z, i, j) => { const c = C.center(i, j); anim = { z0: zoom, z1: z, x0: cam.x + VW / 2 / zoom, y0: cam.y + VH / 2 / zoom, x1: c.x, y1: c.y, t0: performance.now() } }
  const cityView = (anim2) => { const Cc = L.city || L.frame || { i: 0, j: 0, w: L.n, h: L.n }, z = Math.max(ZMIN, (VW - 20) / ((Cc.w + Cc.h) * TW / 2 + 6 * TW)); anim2 ? zoomTo(z, Cc.i + Cc.w / 2, Cc.j + Cc.h / 2 + 4) : focus(Cc.i + Cc.w / 2, Cc.j + Cc.h / 2 + 4, z) }

  // ---------- 输入 ----------
  const pts = new Map(); let drag = null, pinch = null
  hit.on('pointerdown', e => { anim = null; pts.set(e.pointerId, { x: e.global.x / root.scale.x, y: e.global.y / root.scale.y }); if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, z: zoom }; drag = null } else { const p = pts.get(e.pointerId); drag = { x: p.x, y: p.y, cx: cam.x, cy: cam.y, moved: 0 } } })
  hit.on('globalpointermove', e => { if (!pts.has(e.pointerId)) return; const p = { x: e.global.x / root.scale.x, y: e.global.y / root.scale.y }; pts.set(e.pointerId, p); if (pinch && pts.size === 2) { const [a, b] = [...pts.values()]; return setZoom(pinch.z * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d, (a.x + b.x) / 2, (a.y + b.y) / 2) } if (!drag) return; const dx = p.x - drag.x, dy = p.y - drag.y; drag.moved = Math.max(drag.moved, Math.abs(dx) + Math.abs(dy)); cam.x = drag.cx - dx / zoom; cam.y = drag.cy - dy / zoom; clampCam() })
  const end = e => { const p = pts.get(e.pointerId); pts.delete(e.pointerId); if (pts.size < 2) pinch = null; if (drag && p && drag.moved < 8 && e.type !== 'pointerupoutside') tap(p); if (!pts.size) drag = null }
  hit.on('pointerup', end); hit.on('pointerupoutside', end)
  if (typeof window !== 'undefined' && window.addEventListener && !globalThis.__isWx) window.addEventListener('wheel', e => { if (layerOpen()) return; anim = null; const r = app.view.getBoundingClientRect(), s = root.scale.x; setZoom(zoom * (e.deltaY < 0 ? 1.12 : .89), (e.clientX - r.left) / s, (e.clientY - r.top) / s) }, { passive: true })
  function tap(p) {
    const s = store.get('stronghold'); if (!s || !L) return
    const wx = cam.x + p.x / zoom, wy = cam.y + p.y / zoom
    if (hooks.onGround) { const g0 = C.toGrid(wx, wy), g = C.toGrid(wx, wy + C.liftOf(g0.i, g0.j)); if (hooks.onGround(g.i, g.j)) return }
    if (zoom < OVERVIEW) { const g = C.toGrid(wx, wy); return zoomTo(STREET, g.i, g.j) }
    const all = [...s.plots, ...s.fields].map(pl => { const b = C.toWorld(pl.i + pl.size, pl.j + pl.size); b.y -= C.plotLift(pl); return { pl, bx: b.x, by: b.y } })
    const hits = all.filter(({ pl, bx, by }) => { const h = pl.state === 'built' ? 40 + pl.size * 50 : 60; return Math.abs(wx - bx) < TW * pl.size * .48 && wy < by && wy > by - TH * pl.size - (h - 60) })
    if (hits.length) { hits.sort((a, b) => b.by - a.by); hooks.onPlot?.(hits[0].pl) }
  }

  // ---------- 载入版图 ----------
  async function load(Lx) {
    world = null   // 换版图要等贴图：这段时间每帧的绘制先停，免得用旧版图的景物表建出精灵、留在新图上
    L = Lx; key = L.key + (L.site || ''); C.setHeights(L)
    nodeSig = ''; nodeS = []; ground.removeChildren(); objs.removeChildren(); chunks = new Map(); decorS = new Map(); fabric = []; fabricSig = ''; plotSig = ''; plotS = []; walkS = []; anomS = []; lastMarks = ''
    const T = {}; for (const k of ['grass', 'dirt', 'field', 'water']) { const t = await tex(`assets/kit/tex_${k}.webp`); T[k] = t?.baseTexture?.resource?.source || null }
    C.setGroundTex(T)
    const N = L.n + PAD * 2, a = C.toWorld(-PAD, L.n + PAD), b = C.toWorld(L.n + PAD, -PAD), c = C.toWorld(L.n + PAD, L.n + PAD), d = C.toWorld(-PAD, -PAD)
    overview = C.paintRegion(L, -PAD, -PAD, N, N, 6, .3, false)
    mini.removeChildren(); miniS = new PIXI.Sprite(texFrom(overview.canvas)); miniS.width = MW; miniS.height = MW * overview.h / overview.w; mini.addChild(rect(MW + 6, miniS.height + 6, 0x2a1a10, { r: 6, alpha: .8, line: [1, 0xb8904a] })).position.set(-3, -3); mini.addChild(miniS, miniF)
    ovSprite = new PIXI.Sprite(texFrom(overview.canvas)); Object.assign(ovSprite, { x: overview.x, y: overview.y, width: overview.w, height: overview.h }); ground.addChild(ovSprite)
    world = { x0: a.x, x1: b.x, y0: d.y - 300, y1: c.y }
    decorB = C.makeDecor(L); walkers = C.makeWalkers(L)
    for (const arr of decorS.values()) arr.forEach(x => x.destroy()); decorS = new Map()
    setting('startView') === 'city' ? cityView() : focus(L.camera.i, L.camera.j, STREET)
  }

  // ---------- 精灵 ----------
  const SKEY = it => it.kind === 'decor' || it.kind === 'fab' ? C.kitSrc(it.k) : it.src
  function mkItem(it) {   // 坞堡里的门楼和旗换成豪强的青黑旗
    const s = sprite(L?.key === 'wubao' && (it.k === 'gatetower' || it.k === 'flag_yellow') ? `assets/kit/${it.k}_g.webp` : C.kitSrc(it.k), { w: (C.SIZE[it.k] || 60) * (it.sc || 1), flip: it.flip, alpha: it.alpha ?? (it.far ? .85 : 1) })
    s.x = it.x; s.y = it.y; s.zIndex = it.sy ?? it.y; s._it = it; return s
  }
  function plotSprites(p) {
    const out = [], zl = C.plotLift(p)
    const bottom = C.toWorld(p.i + p.size, p.j + p.size), mid = C.toWorld(p.i + p.size / 2, p.j + p.size / 2); bottom.y -= zl; mid.y -= zl
    const z = bottom.y + zl - TH * p.size * .35
    const add = (src, x, y, w, o = {}) => { const s = sprite(src, { w, ...o }); s.x = x; s.y = y; s.zIndex = z + (o.dz || 0); out.push(s) }
    if (C.VIRTUAL.has(p.zone)) { if (p.dueAt) add('assets/buildings/plot_scaffold.webp', bottom.x, bottom.y, TW * 1.4); return out }
    const sp = C.spriteOf(p); if (!sp) return out
    if (sp.hub) { add(sp.src, bottom.x, bottom.y + sp.w * (512 - 455) / 512, sp.w); return out }
    if (sp.under) { add('assets/buildings/plot_empty.webp', bottom.x, bottom.y + 3, p.size * TW * .98); add(sp.src, mid.x, mid.y + TH * .45, sp.w, { dz: .1 }) }
    else add(sp.src, bottom.x, bottom.y + (p.state === 'built' ? 4 : 3), sp.w, { alpha: p.locked ? .5 : 1 })
    if (p.state === 'built' && p.dueAt) add('assets/buildings/plot_scaffold.webp', bottom.x + TW * .45 * p.size / 2, bottom.y - TH * .2, TW * .9, { dz: .2 })
    return out
  }

  // ---------- 名牌、气泡（屏幕空间） ----------
  function pill(str, { bg = 0x3b2416, fg = 0xf6e6c0, size = 11, alpha = .88, icon = null, border = null } = {}) {
    const c = new PIXI.Container(), t = text(str, { size, color: fg, bold: true })
    const iw = icon ? size + 4 : 0, w = t.width + 12 + iw, h = size + 9
    const g = rect(w, h, bg, { r: h / 2, alpha, line: border ? [1, border] : null }); c.addChild(g)
    if (icon) { const ic = sprite(`assets/ui/icon_${icon}.webp`, { h: size + 3, ax: 0, ay: .5 }); ic.x = 5; ic.y = h / 2; c.addChild(ic) }
    t.x = 6 + iw; t.y = (h - t.height) / 2; c.addChild(t); c.pivot.set(w / 2, h); return c
  }
  function buildMarks(s) {
    const sig = JSON.stringify([s.plots.map(p => [p.state, p.key, p.level, p.dueAt, p.locked, p.stewardId]), s.fields.map(p => p.state), s.wards, s.anomalies, s.bubbles, setting('labels'), setting('roadLabels')])
    if (sig === lastMarks) return
    lastMarks = sig; marks.removeChildren(); markItems.length = 0; labelItems.length = 0
    const add = (wx, wy, node, onTap, ref, label) => { marks.addChild(node); if (onTap) { node.eventMode = 'static'; node.cursor = 'pointer'; node.on('pointertap', e => { e.stopPropagation(); onTap() }) } (label ? labelItems : markItems).push({ node, wx, wy, ref }) }
    for (const p of [...s.plots, ...s.fields]) {
      const mid = C.toWorld(p.i + p.size / 2, p.j + p.size / 2); mid.y -= C.plotLift(p); const cx = mid.x, cy = mid.y + TH * p.size / 2 * .5, tall = p.key === 'fu' ? 60 + p.size * 30 : p.size === 1 ? 30 : 40 + p.size * 28
      if (p.dueAt) { add(cx, cy - tall - 8, pill('…', { icon: 'time' }), () => hooks.onPlot?.(p), { dueAt: p.dueAt }); continue }
      if (p.state === 'empty' && p.locked) { add(cx, cy - 6, pill(`${L.zoneNames?.[p.zone] || ZNAME0[p.zone] || '空地'} · ${'①②③④⑤⑥⑦'[p.locked - 1]}开放`, { bg: 0x5b4a3a, alpha: .7 }), () => hooks.onPlot?.(p)); continue }
      if (p.state === 'empty') { add(cx, cy + 4, pill(p.zone === 'field' || p.zone === 'xfield' ? '' : C.VIRTUAL.has(p.zone) ? (p.zone === 'gate' ? '修城门' : '修角楼') : '建造', { bg: 0xf3e6c4, fg: 0x5b2a12, icon: 'build', border: 0x8a6a3a }), () => hooks.onPlot?.(p)); continue }
      if (p.state === 'ruin') { const w = (s.wards || []).find(x => x.id === p.ward); if (w && w.state !== 'pacified') continue; add(cx, cy - 20, pill('破屋 · 可拆'), () => hooks.onPlot?.(p)); continue }
      if (p.state !== 'built' || p.key === 'farm' || p.key === 'caiyuan') continue
      const need = C.STEWARD.has(p.key) && !p.stewardId
      // 别人的版图（坞堡）用它自己的建筑名，不显示缺管事
      const n = pill(p.name ? p.name : `${bName(p.key)} ${p.level} 级`, { size: 10 }); if (need && !p.name) { const dot = new PIXI.Graphics().beginFill(0xd23a2a).drawCircle(0, 0, 4).endFill(); dot.x = n.width - 2; dot.y = 2; n.addChild(dot) }
      add(cx, cy - tall + 18, n, p.name ? null : () => hooks.onPlot?.(p))   // 名牌也能点（全链路试玩：点名牌没反应）
    }
    for (const w of L.wards || []) {
      if (w.fabricOnly) continue
      const st = (s.wards || []).find(x => x.id === w.id); if (!st) continue
      const g = C.wardGate(w, L), c = C.toW(g.i + .5, g.j + .5)
      add(c.x, c.y - 30, pill(`${w.name}${st.state === 'pacified' ? '' : st.state === 'burnt' ? ' · 被烧 · 可重修' : ' · 未归附'}`, { bg: st.state === 'pacified' ? 0x5b4a3a : 0x8a2a1a, alpha: st.state === 'pacified' ? .55 : .9, size: 10 }), st.state === 'pacified' ? null : () => hooks.onWard?.(st, w))
    }
    for (const b of s.bubbles || []) { const p = s.plots.find(x => x.id === b.plotId); if (!p || p.dueAt) continue; const mid = C.toWorld(p.i + p.size / 2, p.j + p.size / 2); mid.y -= C.plotLift(p); add(mid.x + 24, mid.y - 40 - p.size * 18, pill(`${b.text}/旬`, { bg: 0xfaf0d8, fg: 0x4a3020, alpha: .8, icon: ICON[b.kind], size: 10 })) }
    for (const a of s.anomalies || []) if (a.event) { const at = anomalyPos(a); add(at.x, at.y - 46, pill('！', { bg: 0xc0301e, size: 14 }), () => hooks.onAnomaly?.(a)) }
    for (const l of [...(L.labels || [])].sort((a, b) => (a.road ? 1 : a.far ? 2 : 0) - (b.road ? 1 : b.far ? 2 : 0))) { if (l.road ? !setting('roadLabels') : !setting('labels')) continue; const c = C.toW(l.i, l.j); add(c.x, c.y, pill(l.name, { bg: l.road ? 0x5b3a1e : l.far ? 0x465046 : 0xf3e6c4, fg: l.road || l.far ? 0xf3e3bd : 0x3b2416, size: l.road || l.far ? 10 : 13, alpha: .9, border: l.road || l.far ? null : 0x8a6a3a }), () => zoomTo(STREET, l.i, l.j), null, true) }
  }
  const anomalyPos = a => { const P = (L.anchors || {})[a.kind] || [L.n / 2, L.n / 2]; return C.center(P[0], P[1]) }
  function placeMarks() {
    const far = zoom < OVERVIEW
    for (const m of markItems) { m.node.visible = !far; if (!far) placeOne(m) }
    // 名牌避让：全城档时按顺序摆，和已摆的重叠就藏起来
    const placed = []
    for (const m of labelItems) {
      if (!far) { m.node.visible = false; continue }
      placeOne(m); const b = { x: m.node.x - m.node.width / 2, y: m.node.y - m.node.height, w: m.node.width, h: m.node.height }
      const clash = placed.some(q => b.x < q.x + q.w + 8 && b.x + b.w + 8 > q.x && b.y < q.y + q.h + 4 && b.y + b.h + 4 > q.y)
      m.node.visible = !clash; if (!clash) placed.push(b)
    }
  }
  function placeOne(m) {
    m.node.x = (m.wx - cam.x) * zoom; m.node.y = (m.wy - cam.y) * zoom
    if (m.ref?.dueAt) { const l = left(m.ref.dueAt), str = l > 0 ? fmt(l) : '完工', t = m.node.children.find(c => c instanceof PIXI.Text); if (t && t.text !== str) { t.text = str } }
  }

  // ---------- 每帧 ----------
  let builtThis = false
  function ensureChunk(ci, cj) {
    const k = ci + ',' + cj; if (chunks.has(k)) { const c = chunks.get(k); chunks.delete(k); chunks.set(k, c); return c }
    if (builtThis) return null
    builtThis = true
    const r = C.paintRegion(L, ci * CH - CM, cj * CH - CM, CH + CM * 2, CH + CM * 2, setting('quality') === 'saver' ? 40 : 64, 1, true)
    const s = new PIXI.Sprite(texFrom(r.canvas)); Object.assign(s, { x: r.x, y: r.y, width: r.w, height: r.h }); s._ord = ci + cj; ground.addChild(s); ground.children.sort((a, b) => (a._ord ?? -1e9) - (b._ord ?? -1e9))
    chunks.set(k, s)
    while (chunks.size > 48) { const [k0, s0] = chunks.entries().next().value; chunks.delete(k0); s0.destroy({ texture: true, baseTexture: true }) }
    return s
  }
  function tick(dt) {
    builtThis = false; clock += dt
    const s = store.get('stronghold'), Lx = C.layoutOf(s)
    if (Lx && key !== Lx.key + (Lx.site || '')) { key = Lx.key + (Lx.site || ''); load(Lx) }
    if (!world || !s || !L) return
    if (anim) { const t = Math.min(1, (performance.now() - anim.t0) / 450), e = 1 - (1 - t) ** 3; zoom = anim.z0 + (anim.z1 - anim.z0) * e; const x = anim.x0 + (anim.x1 - anim.x0) * e, y = anim.y0 + (anim.y1 - anim.y0) * e; cam.x = x - VW / 2 / zoom; cam.y = y - VH / 2 / zoom; clampCam(); if (t >= 1) anim = null }
    scene.scale.set(zoom); scene.position.set(-cam.x * zoom, -cam.y * zoom)
    const far = zoom < OVERVIEW, vx0 = cam.x, vy0 = cam.y, vx1 = cam.x + VW / zoom, vy1 = cam.y + VH / zoom
    // 地面块
    for (const c of chunks.values()) c.visible = !far
    if (!far) {
      const g = [C.toGrid(vx0, vy0), C.toGrid(vx1, vy0), C.toGrid(vx0, vy1), C.toGrid(vx1, vy1)]
      const ci0 = Math.floor((Math.min(...g.map(q => q.i)) - 1) / CH), ci1 = Math.floor((Math.max(...g.map(q => q.i)) + 1) / CH), cj0 = Math.floor((Math.min(...g.map(q => q.j)) - 1) / CH), cj1 = Math.floor((Math.max(...g.map(q => q.j)) + 1) / CH)
      const want = []; for (let cj = cj0; cj <= cj1 + 1; cj++) for (let ci = ci0; ci <= ci1 + 1; ci++) if (!(ci * CH > L.n + PAD || cj * CH > L.n + PAD || (ci + 1) * CH < -PAD || (cj + 1) * CH < -PAD)) want.push([ci, cj])
      want.sort((a, b) => Math.hypot(a[0] - (ci0 + ci1) / 2, a[1] - (cj0 + cj1) / 2) - Math.hypot(b[0] - (ci0 + ci1) / 2, b[1] - (cj0 + cj1) / 2))   // 先画屏幕中间的
      for (const [ci, cj] of want) ensureChunk(ci, cj)
    }
    // 景物：按桶建精灵，屏幕外的藏起来
    const m = 300, inView = it => it.x > vx0 - m && it.x < vx1 + m && it.y > vy0 - 60 && it.y < vy1 + 500
    const gv = [C.toGrid(vx0 - m, vy0 - 60), C.toGrid(vx1 + m, vy0 - 60), C.toGrid(vx0 - m, vy1 + 500), C.toGrid(vx1 + m, vy1 + 500)]
    const bi0 = Math.floor(Math.min(...gv.map(q => q.i)) / CH), bi1 = Math.floor(Math.max(...gv.map(q => q.i)) / CH), bj0 = Math.floor(Math.min(...gv.map(q => q.j)) / CH), bj1 = Math.floor(Math.max(...gv.map(q => q.j)) / CH)
    const live = new Set()
    for (let bj = bj0; bj <= bj1; bj++) for (let bi = bi0; bi <= bi1; bi++) {
      const k = bi + ',' + bj; live.add(k)
      if (!decorS.has(k)) { const arr = (decorB.get(k) || []).map(mkItem); arr.forEach(x => objs.addChild(x)); decorS.set(k, arr) }
    }
    for (const [k, arr] of decorS) { const on = live.has(k); for (const sp of arr) { sp.visible = on && (!far || sp._it.major || sp._it.far) && inView(sp._it) && !(hide && hide(sp)) } }
    // 城市肌理
    const fs = C.fabricSignature(s); if (fs !== fabricSig) { fabricSig = fs; fabric.forEach(x => x.destroy()); fabric = []; for (const arr of C.makeFabric(L, s).values()) for (const it of arr) { const sp = mkItem(it); objs.addChild(sp); fabric.push(sp) } }
    for (const sp of fabric) sp.visible = inView(sp._it)
    // 地块
    const ps = JSON.stringify([...s.plots, ...s.fields].map(p => [p.id, p.state, p.key, p.level, !!p.dueAt, p.locked]))
    if (ps !== plotSig) { plotSig = ps; plotS.forEach(x => x.destroy()); plotS = []; for (const p of [...s.plots, ...s.fields]) for (const sp of plotSprites(p)) { sp._pid = p.id; objs.addChild(sp); plotS.push(sp) } }
    if (hide) for (const sp of plotS) sp.visible = !hide(sp)
    // 摇动（树、旗、庄稼）
    const sway = !reduced() && !far
    for (const arr of [fabric, ...[...live].map(k => decorS.get(k) || [])]) for (const sp of arr) { const it = sp._it, sw = C.SWAY[it.k]; if (sw && sp.visible) sp.skew.x = sway ? -(Math.sin(clock * 1.6 + it.ph) * sw + Math.sin(clock * 3.1 + it.ph) * sw * .35) : 0 }
    // 行人
    walkS.forEach(x => x.destroy()); walkS = []
    if (!far && setting('walkers')) for (const w of walkers) {
      if (!reduced()) { if (w.wait > 0) w.wait -= dt; else { const len = Math.hypot(w.to[0] - w.from[0], w.to[1] - w.from[1]); w.p += w.dir * w.speed / TW * 1.6 * dt / Math.max(len, .1); if (w.p >= 1 || w.p <= 0) { w.p = Math.max(0, Math.min(1, w.p)); w.dir *= -1; w.wait = .8 } } }
      const i = w.from[0] + (w.to[0] - w.from[0]) * w.p, j = w.from[1] + (w.to[1] - w.from[1]) * w.p, c = C.center(i, j); if (!inView(c)) continue
      const di = (w.to[0] - w.from[0]) * w.dir, dj = (w.to[1] - w.from[1]) * w.dir, sx = di - dj, sy2 = di + dj
      const src = `assets/people/${w.who}_${sy2 > 0 ? (sx < 0 ? 'walk' : 'walkR') : (sx < 0 ? 'back' : 'backR')}_strip.webp`, fr = (w.wait > 0 || reduced()) ? 1 : Math.floor(clock / .17) % 4
      const t = frameTex(src, fr * 128, 0, 128, 128); if (!t) continue
      const sp = new PIXI.Sprite(t); sp.anchor.set(.5, 41 / 42); sp.width = sp.height = 42; sp.x = c.x; sp.y = c.y; sp.zIndex = c.y + C.liftOf(i, j); objs.addChild(sp); walkS.push(sp)
    }
    // 异常小人
    anomS.forEach(x => x.destroy()); anomS = []
    if (!far) for (const a of s.anomalies || []) { const c = anomalyPos(a); const sp = sprite(a.kind === 'guard' ? 'assets/people/follower_guard.webp' : `assets/kit/${a.kind}.webp`, { w: a.kind === 'guard' ? 40 : (C.SIZE[a.kind] || 30) }); sp.x = c.x; sp.y = c.y; sp.zIndex = c.y; objs.addChild(sp); anomS.push(sp) }
    // 城池随节点变（待完善清单 #17）：起事后城门插黄旗，⑤ 换白幡，②–④ 城外搭流民棚，⑦ 城外起烟
    const nsig = L.key + ':' + (store.meta.node?.id || 0)
    if (nsig !== nodeSig) { nodeSig = nsig; nodeS.forEach(x => x.destroy()); nodeS = []
      const nid = store.meta.node?.id || 0, put = (src, i, j, w, a = 1) => { const c = C.toW(i, j), sp = sprite(src, { w, alpha: a }); sp.x = c.x; sp.y = c.y; sp.zIndex = c.y; objs.addChild(sp); nodeS.push(sp) }
      if (L.key === 'county' && nid >= 1) for (const G of L.gates || []) {
        const o = { n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] }[G.dir] || [0, 1], side = [o[1], o[0]]
        for (const k of [-1.3, 1.3]) put(`assets/kit/${nid === 5 || nid === 6 ? 'flag_white' : 'flag_yellow'}.webp`, G.i + o[0] * 1.2 + side[0] * k, G.j + o[1] * 1.2 + side[1] * k, 44)
        if (nid >= 2 && nid <= 4 && (G.dir === 's' || G.dir === 'e')) { put('assets/kit/b_shelter.webp', G.i + o[0] * 3.5 + side[0] * 2, G.j + o[1] * 3.5 + side[1] * 2, 110); put('assets/kit/b_shelter.webp', G.i + o[0] * 4.2 - side[0] * 2.2, G.j + o[1] * 4.2 - side[1] * 2.2, 100); put('assets/kit/queue.webp', G.i + o[0] * 3, G.j + o[1] * 3, 70) }
        if (nid >= 7) put('assets/kit/smoke.webp', G.i + o[0] * 5, G.j + o[1] * 5, 120, .8)
      } }
    // 覆盖层：季节、白幡（⑤）
    const nodeId = store.meta.node?.id || 0, se = C.season(nodeId)
    tint.tint = nodeId === 5 ? 0x46556e : se === '冬' ? 0xd6e2f0 : se === '秋' ? 0xd68c28 : 0xffffff; tint.alpha = nodeId === 5 ? .18 : se === '冬' ? .16 : se === '秋' ? .09 : 0
    buildMarks(s); placeMarks()
    // 雪
    snow.clear(); if (se === '冬' && !reduced()) { snow.beginFill(0xffffff, .85); for (const f of flakes) { f.y += f.v * dt; f.x += Math.sin(clock * 1.3 + f.v) * 6 * dt; if (f.y > VH) { f.y = -4; f.x = (f.x * 7 + 13) % VW } snow.drawCircle(f.x, f.y, f.r) } snow.endFill() }
    // 小地图上的镜头框
    mini.visible = !!miniS && !far && !globalThis.__sceneOn && !store.get('siege') && setting('minimap') !== false
    if (mini.visible) { const k = MW / overview.w; miniF.clear().lineStyle(1.5, 0xffd27a).drawRect((cam.x - overview.x) * k, (cam.y - overview.y) * k, VW / zoom * k, VH / zoom * k) }
  }
  onSetting(k => { lastMarks = ''; if (k === 'quality') { for (const c of chunks.values()) c.destroy({ texture: true, baseTexture: true }); chunks = new Map() } })
  return { root, tick, focus, zoomTo, cityView: () => L && cityView(true), isFar: () => zoom < OVERVIEW, camera: () => ({ zoom, ...cam }), layout: () => L, ready: () => !!world,
    objs, hooks, setHide: f => { hide = f; lastMarks = '' }, marksLayer: marks, setMiniY: y => { mini.y = y } }
}

function skyTex(w, h) { const c = offscreen(4, 256), g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#d9dcc4'); gr.addColorStop(.5, '#a9b57a'); gr.addColorStop(1, '#8a9c58'); g.fillStyle = gr; g.fillRect(0, 0, 4, 256); const t = texFrom(c); const s = new PIXI.Texture(t.baseTexture); return s }
function vignTex(w, h) { const c = offscreen(256, 256), g = c.getContext('2d'), gr = g.createRadialGradient(128, 128, 80, 128, 128, 190); gr.addColorStop(0, 'rgba(255,220,150,0)'); gr.addColorStop(1, 'rgba(60,40,20,.3)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); return texFrom(c) }
