// 对接后端：对外只有四个入口（架构对照报告 §5.1-6）
//   POST /api/command  {type, reqId, payload} → 信封
//   GET  /api/state?since=<stateVersion>        → 信封（patch 为全量或增量）
//   GET  /api/config?ver=<configVer>            → 配置包
//   POST /api/quote    {type, payload}          → 信封（data 为报价）
const BASE = globalThis.__LS_API_BASE__ || ''
const WX = typeof wx !== 'undefined' && typeof wx.request === 'function'   // 微信小游戏没有 fetch，用 wx.request
let token = null
try { token = WX ? wx.getStorageSync('ls_token') || null : sessionStorage.getItem('ls_token') } catch {}
const wxReq = (method, url, body, header) => new Promise(ok => wx.request({ url, method, header, data: body, dataType: 'json',
  success: r => ok({ ok: r.statusCode >= 200 && r.statusCode < 300, env: typeof r.data === 'object' ? r.data : null }),
  fail: () => ok({ ok: false, env: { ok: false, reason: { code: 'NET', text: '网络不通，稍后再试' } } }) }))
async function req(method, path, body) {
  const header = { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }
  let env, httpOk
  if (WX) { const r = await wxReq(method, BASE + path, body, header); httpOk = r.ok; env = r.env || { ok: false, reason: { code: 'BAD_JSON', text: '服务器返回格式不对' } } }
  else {
    const r = await fetch(BASE + path, { method, headers: header, body: body ? JSON.stringify(body) : undefined }).catch(() => null)
    if (!r) return { ok: false, reason: { code: 'NET', text: '网络不通，稍后再试' } }
    httpOk = r.ok; env = await r.json().catch(() => ({ ok: false, reason: { code: 'BAD_JSON', text: '服务器返回格式不对' } }))
  }
  if (!httpOk && env.ok !== false) env.ok = false
  if (env.data?.token) { token = env.data.token; try { WX ? wx.setStorageSync('ls_token', token) : sessionStorage.setItem('ls_token', token) } catch {} }
  return env
}
export const command = cmd => req('POST', '/api/command', cmd)
export const state = since => req('GET', '/api/state' + (since ? '?since=' + since : ''))
export const config = ver => req('GET', '/api/config' + (ver ? '?ver=' + encodeURIComponent(ver) : ''))
export const quote = q => req('POST', '/api/quote', q)
export const reset = () => req('POST', '/api/reset')
