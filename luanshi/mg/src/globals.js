// 最先执行：小游戏里补最小的 window / document / localStorage / navigator，让 Pixi 和本地模拟后端能跑。浏览器里什么都不改。
const g = globalThis
const WX = typeof wx !== 'undefined' && typeof wx.createCanvas === 'function'
if (WX) {
  g.__isWx = true
  // 第一次 wx.createCanvas() 才是上屏画布：在所有模块之前先拿到手（新版基础库没有全局 canvas，被别处先建就黑屏）
  g.__mainCanvas = (typeof canvas !== 'undefined' && canvas) || (typeof GameGlobal !== 'undefined' && GameGlobal.canvas) || wx.createCanvas()
  // 新版基础库（开发者工具 lib 3.18 起）里 window.document 等是只读 getter，直接赋值会抛错黑屏：
  // force = 要用我们这份（defineProperty 覆盖，覆盖不了就沿用原来的）；否则只在缺的时候补
  const put = (k, v, force = false) => { try { if (force) Object.defineProperty(g, k, { value: v, writable: true, configurable: true }); else if (!g[k]) g[k] = v } catch { try { if (!g[k]) g[k] = v } catch {} } }
  put('window', g)
  if (!g.performance || !g.performance.now) put('performance', (wx.getPerformance && wx.getPerformance()) || { now: () => Date.now() }, true)
  put('localStorage', { getItem: k => { const v = wx.getStorageSync(k); return v === '' || v == null ? null : v }, setItem: (k, v) => wx.setStorageSync(k, String(v)), removeItem: k => wx.removeStorageSync(k) }, true)
  const L = g.__globalListeners = {}
  const on = (t, f) => { (L[t] ||= []).push(f) }, off = (t, f) => { L[t] = (L[t] || []).filter(x => x !== f) }
  put('document', { createElement: t => t === 'canvas' ? wx.createCanvas() : t === 'img' ? wx.createImage() : { style: {}, appendChild() {}, addEventListener() {} }, addEventListener: on, removeEventListener: off, body: { appendChild() {}, style: {} }, documentElement: { style: {} }, baseURI: '' }, true)
  put('addEventListener', on); put('removeEventListener', off)
  put('navigator', { userAgent: 'wechatgame', maxTouchPoints: 5, platform: '' })
  put('location', { href: '', search: '' })
  put('requestAnimationFrame', f => setTimeout(() => f(Date.now()), 16)); put('cancelAnimationFrame', id => clearTimeout(id))
}
// 本地演示包（build.mjs --mock）才带模拟后端；仓库版只走四个接口契约
// 打包开关（后端 E2E §5）：演示包默认走模拟后端；网址带 ?server=1 切到真后端（同源），?server=https://… 切到指定地址
const Q = (() => { try { return new URLSearchParams((g.location && g.location.search) || '').get('server') } catch { return null } })()
const MOCK = typeof __LS_BUILD_MOCK__ !== 'undefined' && __LS_BUILD_MOCK__ && !Q
if (typeof __LS_BUILD_API__ !== 'undefined' && __LS_BUILD_API__) g.__LS_API_BASE__ = __LS_BUILD_API__   /* 打包时写死的后端地址（真机联调） */
if (Q && /^https?:\/\//.test(Q)) g.__LS_API_BASE__ = Q.replace(/\/$/, '')
// 自测版：启动阶段的报错也送到本机记录服务（开发者工具黑屏时看得到原因）
if (WX && typeof __LS_BUILD_AUTOTEST__ !== 'undefined' && __LS_BUILD_AUTOTEST__) {
  const rep = (kind, m) => { try { wx.request({ url: __LS_BUILD_AUTOTEST__ + '/log', method: 'POST', header: { 'content-type': 'application/json' }, data: { step: 'wx.' + kind, ok: false, detail: String(m && (m.stack || m.message || m.reason || m)).slice(0, 1500) } }) } catch {} }
  wx.onError && wx.onError(e => rep('onError', e)); wx.onUnhandledRejection && wx.onUnhandledRejection(e => rep('unhandledRejection', e && e.reason))
  g.__rep = (k, m) => rep(k, m)
  let ticks = 0; const iv = setInterval(() => { rep('stage', g.__bootStage || '(还没进 boot)'); if (++ticks > 12 || g.__bootStage === 'state ok') clearInterval(iv) }, 5000)
  rep('boot', '已执行 globals.js；document 用补丁版=' + (g.document && g.document.baseURI === '') + '；localStorage 补丁=' + !!(g.localStorage && g.localStorage.getItem && String(g.localStorage.getItem).includes('getStorageSync')))
}
g.__LS_MOCK__ = MOCK
if (g.window) g.window.__LS_MOCK__ = MOCK
