// Pixi 小工具：贴图（兼容小游戏的 wx Image / wx Canvas）、精灵、文字。
import * as PIXI from 'pixi.js'
import { loadImage } from './plat.js'
export { PIXI }
export const FONT = '"Noto Serif SC","Songti SC","STSong","SimSun",serif'

// 小游戏的 Image/Canvas 不是 HTMLImageElement/HTMLCanvasElement，Pixi 的自动识别会失败，所以手动包资源
export function texFrom(src) {
  const isCanvas = typeof src.getContext === 'function'
  const res = isCanvas ? new PIXI.CanvasResource(src) : new PIXI.ImageResource(src, { autoLoad: false })
  return new PIXI.Texture(new PIXI.BaseTexture(res, { scaleMode: PIXI.SCALE_MODES.LINEAR }))
}
const cache = new Map(), missing = new Set()
export function tex(src) {
  if (cache.has(src)) return cache.get(src)
  const p = loadImage(src).then(im => { if (!im) { missing.add(src); return null } const t = texFrom(im); ready.set(src, t); return t })
  cache.set(src, p); return p
}
export const ready = new Map()       // 已加载好的贴图（同步取）
export const isMissing = src => missing.has(src)
const frames = new Map()
export function frameTex(src, fx, fy, fw, fh) {
  const t = ready.get(src); if (!t) { tex(src); return null }
  const k = `${src}|${fx},${fy},${fw},${fh}`
  if (!frames.has(k)) frames.set(k, new PIXI.Texture(t.baseTexture, new PIXI.Rectangle(fx, fy, fw, fh)))
  return frames.get(k)
}

// 精灵：宽度 w（高度按图比例），锚点默认底部中点；图没到之前是空的，到了自动换上
export function sprite(src, { w = null, h = null, ax = .5, ay = 1, flip = false, alpha = 1 } = {}) {
  const s = new PIXI.Sprite(PIXI.Texture.EMPTY)
  s.anchor.set(ax, ay); s.alpha = alpha; s._want = { w, h, flip }
  setSprite(s, src)
  return s
}
export function setSprite(s, src, want) {
  if (want) s._want = want
  s._src = src
  const apply = t => { if (!t || s.destroyed || s._src !== src) return; s.texture = t; fit(s) }
  const t = ready.get(src); if (t) apply(t); else tex(src).then(apply)
}
export function fit(s) {
  const t = s.texture; if (!t || t === PIXI.Texture.EMPTY) return
  const { w, h, flip } = s._want || {}
  let sc = w ? w / t.width : h ? h / t.height : 1
  s.scale.set(flip ? -sc : sc, sc)
}

// 文字
export function text(str, { size = 14, color = 0x3b2416, bold = false, wrap = 0, align = 'left', stroke = null, lh = 0, family = FONT } = {}) {
  const st = { fontFamily: family, fontSize: size, fill: color, fontWeight: bold ? '900' : '500', align, lineHeight: lh || Math.round(size * 1.45) }
  if (wrap) Object.assign(st, { wordWrap: true, breakWords: true, wordWrapWidth: wrap })
  if (stroke) Object.assign(st, { stroke: stroke[0], strokeThickness: stroke[1] })
  const t = new PIXI.Text(String(str ?? ''), st)
  t.resolution = Math.min(3, globalThis.__dpr || 2)
  return t
}
export function rect(w, h, color, { r = 0, alpha = 1, line = null } = {}) {
  const g = new PIXI.Graphics()
  if (line) g.lineStyle(line[0], line[1], line[2] ?? 1)
  g.beginFill(color, alpha); r ? g.drawRoundedRect(0, 0, w, h, r) : g.drawRect(0, 0, w, h); g.endFill()
  return g
}
