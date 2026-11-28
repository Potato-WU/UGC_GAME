// 按当前平台实际生成的 PIXI.Text 尺寸排版，不用字数推算宽度。
import { PIXI, sprite, rect, ready, tex } from '../px.js'

// Pixi 7 提供的中文断行钩子：标点跟前字、前引号跟后字一起测量，避免孤零零落在行首 / 行尾。
const canBreak = PIXI.TextMetrics.canBreakChars
PIXI.TextMetrics.canBreakChars = function (ch, next, ...args) {
  if (/[（《「『【〔〈“‘]/u.test(ch) || /[，。！？、；：％…）》」』】〕〉”’]/u.test(next)) return false
  return canBreak.call(this, ch, next, ...args)
}

export function fitText(t, w, { size = t.style.fontSize, min = 10 } = {}) {
  w = Math.max(1, w)
  t.scale.set(1)
  t.style.wordWrap = false
  t.style.fontSize = size
  while (t.width > w && t.style.fontSize > min) t.style.fontSize = Math.max(min, t.style.fontSize - .5)
  // 极窄的固定栏保留单行；比例由实际宽度决定。
  if (t.width > w) t.scale.set(w / t.width)
  return t
}

export function wrapText(t, w) {
  t.scale.set(1)
  t.style.wordWrap = true
  t.style.breakWords = true
  t.style.wordWrapWidth = Math.max(1, w)
  // 触发文字更新，让后续读取 height 得到微信系统字体的真实行数。
  void t.width
  return t
}

export function constrain(node, w) {
  if (node.resize) node.resize(Math.min(node.bw, w))
  else if (node instanceof PIXI.Text) wrapText(node, Math.min(w, node.style.wordWrap ? node.style.wordWrapWidth : w))
  else if (node.layout) node.layout(w)
  return node
}

// 背景 / 插画均匀 cover，异步贴图到达后也重新适配；裁切区不随图片尺寸变化。
export function coverImage(src, w, h, { alpha = 1, r = 0 } = {}) {
  const box = new PIXI.Container(), im = sprite(src, { ax: .5, ay: .5, alpha })
  im.x = w / 2; im.y = h / 2
  const mask = rect(w, h, 0xffffff, { r }); box.addChild(im, mask); im.mask = mask
  const fit = t => { if (!t || im.destroyed) return; im.scale.set(Math.max(w / t.width, h / t.height)) }
  if (ready.has(src)) fit(ready.get(src)); else tex(src).then(fit)
  box.bw = w; box.bh = h
  return box
}
