// 平台层：微信小游戏与浏览器（自测用）两套实现，上层只调这里。
// 小游戏里没有 DOM：画布用 wx.createCanvas，图片用 wx.createImage，触摸用 wx.onTouch*，存储用 wx.setStorageSync。
const WX = typeof wx !== 'undefined' && typeof wx.createCanvas === 'function'
export const isWx = WX

// ---------- 屏幕与主画布 ----------
let mainCanvas = null
export function getMainCanvas() {
  if (mainCanvas) return mainCanvas
  if (WX) { mainCanvas = globalThis.__mainCanvas || (typeof canvas !== 'undefined' && canvas) || wx.createCanvas() }   // 小游戏第一次 createCanvas 就是上屏画布
  else { mainCanvas = document.getElementById('game') || document.body.appendChild(document.createElement('canvas')) }
  return mainCanvas
}
export function screen() {
  if (WX) { const s = wx.getSystemInfoSync(); return { w: s.windowWidth, h: s.windowHeight, dpr: s.pixelRatio, safeTop: s.safeArea ? s.safeArea.top : 0, safeBottom: s.safeArea ? s.windowHeight - s.safeArea.bottom : 0 } }
  const box = document.getElementById('game')?.parentElement
  const w = box ? box.clientWidth : innerWidth, h = box ? box.clientHeight : innerHeight
  return { w, h, dpr: Math.min(2, devicePixelRatio || 1), safeTop: 0, safeBottom: 0 }
}
export function offscreen(w, h) {
  const c = WX ? wx.createCanvas() : document.createElement('canvas')
  c.width = w; c.height = h; return c
}

// ---------- 图片 ----------
const imgCache = new Map()
export function loadImage(src) {
  if (imgCache.has(src)) return imgCache.get(src)
  const p = new Promise(ok => {
    const im = WX ? wx.createImage() : new Image()
    im.onload = () => ok(im); im.onerror = () => ok(null)
    im.src = resUrl(src)
  })
  imgCache.set(src, p); return p
}
// 资源路径：小游戏里资源在分包 res/ 下
const REMOTE_RES = typeof __LS_BUILD_RES__ !== 'undefined' ? __LS_BUILD_RES__ : ''   /* 真机联调：图片从电脑上的静态服务在线加载（分包不收 .webp） */
// 小游戏代码包不收 .webp：mg/tools/webp2wx.py 转成 png（有透明）/ jpg（不透明），这里按表换扩展名
const WXJPG = typeof __LS_BUILD_JPG__ !== 'undefined' ? new Set(__LS_BUILD_JPG__) : null
const wxName = s => WXJPG ? s.replace(/\.webp$/, WXJPG.has(s) ? '.jpg' : '.png') : s
export const resUrl = src => WX ? (REMOTE_RES || 'res/') + wxName(src.replace(/^\.?\//, '')) : (globalThis.__RES_BASE ?? '../') + src.replace(/^\.?\//, '')
let resReady = null
export function loadRes() {
  if (resReady) return resReady
  resReady = !WX || REMOTE_RES ? Promise.resolve() : new Promise((ok, no) => { const t = wx.loadSubpackage({ name: 'res', success: ok, fail: no }); t && t.onProgressUpdate && t.onProgressUpdate(r => progressCb && progressCb(r.progress / 100)) })
  return resReady
}
let progressCb = null
export const onResProgress = f => { progressCb = f }

// ---------- 存储 ----------
export const store = {
  get(k) { try { return WX ? wx.getStorageSync(k) || null : localStorage.getItem(k) } catch { return null } },
  set(k, v) { try { WX ? wx.setStorageSync(k, v) : localStorage.setItem(k, v) } catch {} },
  del(k) { try { WX ? wx.removeStorageSync(k) : localStorage.removeItem(k) } catch {} },
}

// ---------- 文字输入（小游戏用系统键盘） ----------
export function inputText({ value = '', maxLength = 6, title = '' } = {}) {
  return new Promise(ok => {
    if (WX) {
      let cur = value
      const onInput = r => { cur = r.value }, onConfirm = r => { cleanup(); ok(r.value) }, onComplete = r => { cleanup(); ok(r.value ?? cur) }
      const cleanup = () => { wx.offKeyboardInput(onInput); wx.offKeyboardConfirm(onConfirm); wx.offKeyboardComplete(onComplete) }
      wx.onKeyboardInput(onInput); wx.onKeyboardConfirm(onConfirm); wx.onKeyboardComplete(onComplete)
      wx.showKeyboard({ defaultValue: value, maxLength, multiple: false, confirmHold: false, confirmType: 'done' })
    } else {
      const v = window.__lsInput ?? window.prompt?.(title || '输入', value); ok(v == null ? value : String(v).slice(0, maxLength))
    }
  })
}

// ---------- 触摸：转成 Pixi 认的指针事件，派给主画布 ----------
// Pixi 7 在有 PointerEvent 时监听画布上的 pointerdown/move/up；小游戏没有，就自己造。
export function installTouch(canvasEl) {
  if (!WX) return
  class PE { constructor(type, t, s) { Object.assign(this, { type, pointerId: t.identifier, pointerType: 'touch', isPrimary: true, clientX: t.clientX, clientY: t.clientY, pageX: t.clientX, pageY: t.clientY, button: 0, buttons: type === 'pointerup' ? 0 : 1, width: 1, height: 1, pressure: .5, tiltX: 0, tiltY: 0, timeStamp: Date.now(), target: canvasEl }) } preventDefault() {} stopPropagation() {} }
  globalThis.PointerEvent = PE
  const L = {}
  canvasEl.addEventListener = (t, f) => { (L[t] ||= []).push(f) }
  canvasEl.removeEventListener = (t, f) => { L[t] = (L[t] || []).filter(x => x !== f) }
  canvasEl.getBoundingClientRect = () => ({ left: 0, top: 0, x: 0, y: 0, width: screen().w, height: screen().h, right: screen().w, bottom: screen().h })
  canvasEl.style = canvasEl.style || {}
  // 新版基础库自带 document / window（补丁换不掉），Pixi 把 pointermove / pointerup 挂在它们上面：
  // 把指针类监听截到我们自己的表里，否则按钮收不到「抬起」，点不动
  const G = globalThis.__globalListeners ||= {}
  for (const host of [globalThis.document, globalThis]) {
    if (!host || host.__lsTouchHooked) continue
    try {
      const add = host.addEventListener, rem = host.removeEventListener
      host.addEventListener = function (t, f, o) { if (/^pointer/.test(t)) { (G[t] ||= []).push(f); return } return add && add.call(this, t, f, o) }
      host.removeEventListener = function (t, f, o) { if (/^pointer/.test(t)) { G[t] = (G[t] || []).filter(x => x !== f); return } return rem && rem.call(this, t, f, o) }
      host.__lsTouchHooked = true
    } catch {}
  }
  const fire = (type, e) => { for (const t of e.changedTouches) { const ev = new PE(type, t); for (const f of L[type] || []) f(ev); for (const f of (globalThis.__globalListeners || {})[type] || []) f(ev) } }
  globalThis.__tap = (x, y) => { const e = { changedTouches: [{ identifier: 99, clientX: x, clientY: y }] }; fire('pointerdown', e); fire('pointerup', e) }   // 自测版（--autotest）走同一条触摸通路
  wx.onTouchStart(e => fire('pointerdown', e)); wx.onTouchMove(e => fire('pointermove', e)); wx.onTouchEnd(e => fire('pointerup', e)); wx.onTouchCancel(e => fire('pointercancel', e))
}

// ---------- 分享、提示 ----------
export function share({ title, imageUrl, query = '' }) {
  if (WX) { wx.shareAppMessage({ title, imageUrl, query }); return true }
  return false
}
export function enableShareMenu(get) { if (WX) { wx.showShareMenu({ withShareTicket: true, menus: ['shareAppMessage', 'shareTimeline'] }); wx.onShareAppMessage(() => get()) } }
export const vibrate = () => { try { WX && wx.vibrateShort({ type: 'light' }) } catch {} }
