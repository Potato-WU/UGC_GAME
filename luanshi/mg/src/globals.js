// 最先执行：小游戏里补最小的 window / document / localStorage / navigator，让 Pixi 和本地模拟后端能跑。浏览器里什么都不改。
const g = globalThis
const WX = typeof wx !== 'undefined' && typeof wx.createCanvas === 'function'
if (WX) {
  g.__isWx = true
  if (!g.window) g.window = g
  if (!g.performance || !g.performance.now) g.performance = (wx.getPerformance && wx.getPerformance()) || { now: () => Date.now() }
  g.localStorage = { getItem: k => { const v = wx.getStorageSync(k); return v === '' || v == null ? null : v }, setItem: (k, v) => wx.setStorageSync(k, String(v)), removeItem: k => wx.removeStorageSync(k) }
  const L = g.__globalListeners = {}
  const on = (t, f) => { (L[t] ||= []).push(f) }, off = (t, f) => { L[t] = (L[t] || []).filter(x => x !== f) }
  g.document = g.document || { createElement: t => t === 'canvas' ? wx.createCanvas() : t === 'img' ? wx.createImage() : { style: {}, appendChild() {}, addEventListener() {} }, addEventListener: on, removeEventListener: off, body: { appendChild() {}, style: {} }, documentElement: { style: {} }, baseURI: '' }
  g.addEventListener = g.addEventListener || on
  g.removeEventListener = g.removeEventListener || off
  g.navigator = g.navigator || { userAgent: 'wechatgame', maxTouchPoints: 5, platform: '' }
  g.location = g.location || { href: '', search: '' }
  if (!g.requestAnimationFrame) g.requestAnimationFrame = f => setTimeout(() => f(Date.now()), 16)
  if (!g.cancelAnimationFrame) g.cancelAnimationFrame = id => clearTimeout(id)
}
// 本地演示包（build.mjs --mock）才带模拟后端；仓库版只走四个接口契约
const MOCK = typeof __LS_BUILD_MOCK__ !== 'undefined' && __LS_BUILD_MOCK__
g.__LS_MOCK__ = MOCK
if (g.window) g.window.__LS_MOCK__ = MOCK
