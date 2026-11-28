// 小游戏界面组件（Pixi）：按钮、半屏面板、弹窗、滚动区、提示、图标。坐标单位是设计宽 390 的逻辑像素。
import { PIXI, sprite, text, rect, tex, ready, FONT } from '../px.js'
import { vibrate } from '../plat.js'
import { fitText, wrapText, constrain } from './layout.js'
export const C = { ink: 0x3b2416, paper: 0xf3e6c4, paper2: 0xe9d8b0, red: 0x8a2a1a, red2: 0xb0281c, gold: 0xe3ad2e, wood: 0x5b3a1e, dim: 0x7a5a30, good: 0x2f5a22, bad: 0x8a2a1a, white: 0xfbf4e3 }
export const nf = n => Math.floor(n ?? 0).toLocaleString('en-US')
export const n1 = n => (Math.round((n ?? 0) * 10) / 10).toString()
export const reasonText = r => r ? (typeof r === 'string' ? r : r.text) : ''
let ROOT = null, VW = 390, VH = 844, layers = null, toastBox = null
export const view = () => ({ VW, VH })
export function initKit(root, w, h) { ROOT = root; VW = w; VH = h; layers = new PIXI.Container(); toastBox = new PIXI.Container(); root.addChild(layers, toastBox) }

// ---------- 可点的东西 ----------
export function tappable(node, onTap, { press = true } = {}) {
  node.eventMode = 'static'; node.cursor = 'pointer'
  let down = null
  node.on('pointerdown', e => { down = { x: e.global.x, y: e.global.y }; if (press) node.alpha = .82 })
  const up = () => { node.alpha = node._dis ? .5 : 1 }
  node.on('pointerupoutside', () => { up(); down = null })
  node.on('pointerup', e => { up(); if (!down || node._dis) return; if (Math.abs(e.global.x - down.x) + Math.abs(e.global.y - down.y) > 10) return; down = null; e.stopPropagation(); vibrate(); onTap?.(e) })
  return node
}

// ---------- 按钮 ----------
export function btn(label, onTap, { main = false, w = 0, h = 40, size = 15, dis = false, cost = 0, color = null } = {}) {
  const c = new PIXI.Container(), t = text(label, { size, color: main ? 0xfff1d0 : 0xf6e3b4, bold: true, stroke: [0x2a1608, 2] })
  const W = Math.min(VW - 32, w || Math.max(68, t.width + 36 + (cost ? 26 : 0)))
  const src = main ? 'assets/ui2/btn_main.webp' : 'assets/ui2/btn_wood.webp'
  const bg = new PIXI.NineSlicePlane(ready.get(src) || PIXI.Texture.WHITE, 46, 20, 46, 20)
  if (!ready.get(src)) { bg.tint = main ? 0xa8321e : 0xd9b98a; tex(src).then(tt => { if (tt && !bg.destroyed) { bg.texture = tt; bg.tint = 0xffffff } }) }
  c.addChild(bg, t)
  let badge = null
  if (cost) { const k = badge = new PIXI.Container(), g = new PIXI.Graphics().beginFill(0x8a2a1a).lineStyle(1, 0xf3d18a).drawCircle(10, 10, 10).endFill(), tt = fitText(text('令' + cost, { size: 9, color: 0xfff1d0, bold: true }), 18, { min: 8 }); tt.x = 10 - tt.width / 2; tt.y = 10 - tt.height / 2; k.addChild(g, tt); c.addChild(k) }
  c.resize = width => {
    const widthIn = Math.max(1, width - 28 - (cost ? 26 : 0))
    t.style.align = 'center'; wrapText(t, widthIn)
    const H = Math.max(h, t.height + 12)
    bg.width = width; bg.height = H
    t.x = 14 + (widthIn - t.width) / 2; t.y = (H - t.height) / 2
    if (badge) { badge.x = width - 30; badge.y = (H - 20) / 2 }
    c.bw = width; c.bh = H
  }
  c.resize(W)
  c._dis = dis; if (dis) c.alpha = .5
  return tappable(c, onTap)
}

// ---------- 面板底：丝绢纸 + 边框 ----------
export function paper(w, h, { r = 6, tone = 'silk', line = 0x8a6a3a } = {}) {
  const c = new PIXI.Container()
  const src = tone === 'plank' ? 'assets/ui2/tex_plank.webp' : tone === 'lacquer' ? 'assets/ui2/tex_lacquer.webp' : 'assets/ui2/tex_silk.webp'
  const base = rect(w, h, tone === 'silk' ? C.paper : tone === 'plank' ? 0x6b4a2a : 0x3a1a10, { r })
  c.addChild(base)
  const ts = new PIXI.TilingSprite(ready.get(src) || PIXI.Texture.EMPTY, w, h)
  if (!ready.get(src)) tex(src).then(t => { if (t && !ts.destroyed) ts.texture = t })
  const mask = rect(w, h, 0xffffff, { r }); c.addChild(mask); ts.mask = mask; c.addChild(ts)
  const border = new PIXI.Graphics().lineStyle(1.5, line, 1).drawRoundedRect(.75, .75, w - 1.5, h - 1.5, r); c.addChild(border)
  return c
}

// ---------- 滚动区 ----------
export function scroller(w, h) {
  const box = new PIXI.Container(), inner = new PIXI.Container(), m = rect(w, h, 0xffffff); box.addChild(m, inner); inner.mask = m
  const hitbg = rect(w, h, 0xffffff, { alpha: .001 }); box.addChildAt(hitbg, 0); box.eventMode = 'static'
  let y = 0, v = 0, drag = null
  // inner 被 mask 后 bounds 可能只剩可视区；滚动范围必须读未裁切的子节点。
  const maxY = () => Math.max(0, inner.children.reduce((bottom, n) => Math.max(bottom, n.y + (n.bh || n.height)), 0) - h + 12)
  const set = ny => { y = Math.max(-maxY(), Math.min(0, ny)); inner.y = y }
  box.on('pointerdown', e => { drag = { y0: e.global.y, s: y, t: performance.now() }; v = 0 })
  box.on('globalpointermove', e => { if (!drag) return; const sc = box.worldTransform.d || 1, ny = drag.s + (e.global.y - drag.y0) / sc; v = (ny - y); set(ny) })
  const end = () => { drag = null }
  box.on('pointerup', end); box.on('pointerupoutside', end)
  const tick = () => { if (box.destroyed) return PIXI.Ticker.shared.remove(tick); if (!drag && Math.abs(v) > .3) { set(y + v); v *= .92 } }; PIXI.Ticker.shared.add(tick)
  box.inner = inner; box.reset = () => set(0); box.vw = w; box.vh = h
  return box
}

// ---------- 弹层栈 ----------
const stack = []
export function closeLayer() { const top = stack.pop(); if (top) { top.node.destroy({ children: true }); top.onClose?.() } }
export function closeAll() { while (stack.length) closeLayer() }
export const layerOpen = () => stack.length > 0
// 半屏面板：从底部升起；title、高度、内容由调用方往 body 里放
export function sheet(title, { h = Math.round(VH * .62), onClose = null, right = null } = {}) {
  const root = new PIXI.Container()
  const scrim = rect(VW, VH, 0x000000, { alpha: .45 }); tappable(scrim, closeLayer, { press: false }); root.addChild(scrim)
  const P = new PIXI.Container(); P.y = VH - h; root.addChild(P)
  const bg = paper(VW, h + 12, { r: 14, tone: 'plank', line: 0xc9a35a }); P.addChild(bg)
  P.eventMode = 'static'   // 吃掉点击，免得点穿
  const grab = rect(44, 4, 0xe8d3a5, { r: 2, alpha: .7 }); grab.x = VW / 2 - 22; grab.y = 7; P.addChild(grab)
  const t = fitText(text(title, { size: 19, color: 0xf6e3b4, bold: true }), VW - 76 - (right ? right.width + 10 : 0), { min: 13 }); t.x = 16; t.y = 16; P.addChild(t)
  const x = closeBtn(); x.x = VW - 44; x.y = 12; P.addChild(x)
  if (right) { right.x = VW - 54 - right.width; right.y = 18; P.addChild(right) }
  const body = new PIXI.Container(); body.y = 56; P.addChild(body)
  stack.push({ node: root, onClose }); layers.addChild(root)
  root.body = body; root.bodyH = h - 56; root.panel = P
  return root
}
export function modal({ w = VW - 40, h = 300, onClose = null, dim = .55 } = {}) {
  const root = new PIXI.Container()
  const scrim = rect(VW, VH, 0x000000, { alpha: dim }); scrim.eventMode = 'static'; root.addChild(scrim)
  const P = new PIXI.Container(); P.x = (VW - w) / 2; P.y = Math.max(0, (VH - h) / 2); root.addChild(P)
  P.addChild(paper(w, h, { r: 10 })); P.eventMode = 'static'
  stack.push({ node: root, onClose }); layers.addChild(root)
  root.panel = P; root.w = w; root.h = h
  return root
}
// 全屏层（开场、选址）
export function full(onClose) { const root = new PIXI.Container(); const bg = rect(VW, VH, 0x1c120c); bg.eventMode = 'static'; root.addChild(bg); stack.push({ node: root, onClose }); layers.addChild(root); return root }
export function closeBtn(onTap = closeLayer) {
  const c = new PIXI.Container(); const g = new PIXI.Graphics().beginFill(0x3a1a10, .6).lineStyle(1.5, 0xe3c27a).drawCircle(16, 16, 15).endFill(); c.addChild(g)
  const t = text('×', { size: 22, color: 0xf3d18a, bold: true }); t.x = 16 - t.width / 2; t.y = 16 - t.height / 2 - 1; c.addChild(t)
  return tappable(c, onTap)
}

// ---------- 提示 ----------
export function toast(msg) {
  toastBox.removeChildren()
  const t = text(msg, { size: 14, color: 0xfff1d0, wrap: VW - 80, align: 'center' }), w = Math.min(VW - 40, t.width + 32), h = t.height + 18
  const c = new PIXI.Container(), g = rect(w, h, 0x1c120c, { r: h / 2, alpha: .88 }); c.addChild(g); t.x = (w - t.width) / 2; t.y = 9; c.addChild(t)
  c.x = (VW - w) / 2; c.y = VH * .42; toastBox.addChild(c)
  let life = 2.2; const f = (dt) => { life -= dt / 60; if (life < .3) c.alpha = Math.max(0, life / .3); if (life <= 0) { PIXI.Ticker.shared.remove(f); c.destroy({ children: true }) } }; PIXI.Ticker.shared.add(f)
}
export async function run(p, okText) {
  const env = await p
  if (!env || env.ok === false) { toast(reasonText(env?.reason) || '没成功'); return null }
  if (okText) toast(okText)
  return env
}

// ---------- 图标与小件 ----------
const ICON_FILE = { grain: 'grain', coin: 'money', followers: 'people', wood: 'wood', weapon: 'arms', bow: 'arms', crossbow: 'arms', armor: 'arms', iron: 'wood', soldiers: 'arms', daoXin: 'dao', pressure: 'hunt', prestige: 'prestige', policy: 'todo', time: 'time', build: 'build', up: 'up', flag: 'flag', wine: 'grain' }
export function icon(k, size = 16) { return sprite(`assets/ui/icon_${ICON_FILE[k] || 'todo'}.webp`, { h: size, ax: 0, ay: 0 }) }
// 一行：左文字、右数值
export function row(w, label, value, { size = 14, color = C.ink, vcolor = C.ink, ico = null } = {}) {
  const c = new PIXI.Container(); let x = 0
  if (ico) { const i = icon(ico, size + 2); c.addChild(i); x = size + 6 }
  const b = text(value, { size, color: vcolor, bold: true }); wrapText(b, Math.max(1, w - x)); b.x = w - b.width
  const a = text(label, { size, color }); wrapText(a, Math.max(1, w - x)); a.x = x
  b.y = a.width + b.width + x + 10 <= w ? 0 : a.height + 4
  c.addChild(a, b)
  const ln = rect(w, 1, 0x8a6a3a, { alpha: .25 }); ln.y = Math.max(a.height, b.y + b.height) + 4; c.addChild(ln)
  return c
}
// 竖排堆叠
export function vstack(items, gap = 8) { const c = new PIXI.Container(); let y = 0; for (const it of items) { if (!it) continue; it.y = y; c.addChild(it); y += (it.bh || it.height) + gap } return c }
export function hstack(items, gap = 8) {
  const c = new PIXI.Container(), list = items.filter(Boolean)
  c.layout = (w = VW - 24) => {
    let x = 0, y = 0, rh = 0, used = 0
    for (const it of list) {
      constrain(it, w)
      const iw = it.bw || it.width, ih = it.bh || it.height
      if (x && x + iw > w) { x = 0; y += rh + gap; rh = 0 }
      it.x = x; it.y = y; x += iw + gap; used = Math.max(used, x - gap); rh = Math.max(rh, ih)
    }
    c.bw = used; c.bh = y + rh
    return c
  }
  for (const it of list) c.addChild(it)
  return c.layout()
}
export { text, sprite, rect, FONT }
