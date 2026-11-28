// 真 HTTP 后端（前后端联调用）：127.0.0.1:8090，零依赖。
//   GET  /healthz
//   GET  /api/config?ver=          → {ok:true,data:CONFIG,version}
//   GET|POST /api/state?since=     → 信封（先 tick）
//   POST /api/command {type,reqId,payload} → 信封（同一 reqId 返回同一结果）
//   POST /api/quote   {type,payload}       → {ok:true,data}
// 状态机与数据均在 server/ 内；零依赖，不读取前端或 local/mock。
import http from 'node:http'
import { command, state, quote, config, reset, commandNames, handlerNames } from './api.js'
import { CONFIG } from './data/config.js'

const PORT = Number(process.env.LS_PORT || 8090)
const HOST = process.env.LS_HOST || '127.0.0.1'
const MAX_BODY = 4 * 1024 * 1024
if (process.env.LS_AUTO === '1') globalThis.__LS_AUTO__ = true

// reqId → 响应（同一 reqId 直接回放，保证幂等）
const reqCache = new Map()
const REQ_MAX = 800
const seen = (id, make) => {
  if (!id) return make()
  if (reqCache.has(id)) return reqCache.get(id)
  const out = make()
  reqCache.set(id, out)
  if (reqCache.size > REQ_MAX) reqCache.delete(reqCache.keys().next().value)
  return out
}

// 去掉内部下划线字段（_plots/_basis/_snap…），避免把 mock 的私有引用整个吐出去
const replacer = (k, v) => (k && k[0] === '_' && typeof v === 'object' && v !== null) ? undefined : (k && k[0] === '_' ? undefined : v)

function send(res, code, obj) {
  let body
  try { body = JSON.stringify(obj, replacer) } catch (err) { body = JSON.stringify({ ok: false, reason: { code: 'SERIALIZE', text: String(err?.message || err) } }) }
  res.writeHead(code, {
    'content-type': 'application/json; charset=utf-8',
    'access-control-allow-origin': '*',
    'access-control-allow-methods': 'GET,POST,OPTIONS',
    'access-control-allow-headers': '*',
    'access-control-max-age': '600',
    'cache-control': 'no-store',
  })
  res.end(body)
}

function readBody(req) {
  return new Promise(ok => {
    let n = 0, chunks = []
    req.on('data', c => { n += c.length; if (n > MAX_BODY) { ok(null); req.destroy(); return } chunks.push(c) })
    req.on('end', () => {
      if (!chunks.length) return ok({})
      const raw = Buffer.concat(chunks).toString('utf8')
      try { ok(JSON.parse(raw)) } catch { ok(null) }
    })
    req.on('error', () => ok(null))
  })
}

const stats = { started: Date.now(), req: 0, cmds: 0, errs: 0, lastErr: null }

const server = http.createServer(async (req, res) => {
  stats.req++
  const url = new URL(req.url || '/', `http://${HOST}:${PORT}`)
  const path = url.pathname.replace(/\/+$/, '') || '/'
  if (req.method === 'OPTIONS') { res.writeHead(204, { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET,POST,OPTIONS', 'access-control-allow-headers': '*', 'access-control-max-age': '600' }); return res.end() }
  try {
    if (path === '/healthz') {
      let v = 0, xun = 0
      try { const e = state(); v = e?.stateVersion || 0; xun = e?.xunIndex || 0 } catch {}
      return send(res, 200, { ok: true, pid: process.pid, uptime: Math.round((Date.now() - stats.started) / 1000), stateVersion: v, xunIndex: xun, commands: commandNames().length, handlers: handlerNames().length, req: stats.req, cmds: stats.cmds, errs: stats.errs, lastErr: stats.lastErr, configVer: CONFIG.version })
    }
    if (path === '/api/config') {
      const ver = url.searchParams.get('ver') || undefined
      return send(res, 200, config(ver))
    }
    if (path === '/api/state') {
      const since = Number(url.searchParams.get('since') || 0) || undefined
      let body = {}
      if (req.method === 'POST') body = await readBody(req) || {}
      return send(res, 200, seen(body.reqId, () => state(since ?? body.since)))
    }
    if (path === '/api/command' && req.method === 'POST') {
      const body = await readBody(req)
      if (!body) return send(res, 200, { ok: false, reason: { code: 'BAD_JSON', text: '请求体不是合法 JSON' } })
      stats.cmds++
      const out = seen(body.reqId, () => {
        try { return command(body) } catch (err) { stats.errs++; stats.lastErr = String(err?.stack || err).slice(0, 400); return { ok: false, reason: { code: 'INTERNAL', text: `${body?.type || '?'} 内部错误：${err?.message || err}` } } }
      })
      return send(res, 200, out)
    }
    if (path === '/api/quote' && req.method === 'POST') {
      const body = await readBody(req)
      if (!body) return send(res, 200, { ok: false, reason: { code: 'BAD_JSON', text: '请求体不是合法 JSON' } })
      try { return send(res, 200, quote(body)) } catch (err) { stats.errs++; return send(res, 200, { ok: false, reason: { code: 'INTERNAL', text: String(err?.message || err) } }) }
    }
    if (path === '/api/reset' && req.method === 'POST') { reset(); reqCache.clear(); return send(res, 200, { ok: true, data: { reset: true } }) }
    if (path === '/') return send(res, 200, { ok: true, data: { name: '乱世问鼎 · 本地真后端', endpoints: ['/healthz', '/api/config', '/api/state', '/api/command', '/api/quote'] } })
    return send(res, 404, { ok: false, reason: { code: 'NOT_FOUND', text: `没有这个接口：${req.method} ${path}` } })
  } catch (err) {
    stats.errs++; stats.lastErr = String(err?.stack || err).slice(0, 400)
    return send(res, 200, { ok: false, reason: { code: 'INTERNAL', text: String(err?.message || err) } })
  }
})

server.on('clientError', (err, socket) => { try { socket.end('HTTP/1.1 400 Bad Request\r\n\r\n') } catch {} })

server.listen(PORT, HOST, () => {
  console.log(`[luanshi] server http://${HOST}:${server.address().port}  pid=${process.pid}  commands=${commandNames().length}  handlers=${handlerNames().length}`)
  console.log(`[luanshi] config=${CONFIG.version}`)
})

process.on('uncaughtException', err => { stats.errs++; stats.lastErr = String(err?.stack || err).slice(0, 400); console.error('[luanshi] uncaught', err?.message || err) })
process.on('unhandledRejection', err => { stats.errs++; stats.lastErr = String(err?.stack || err).slice(0, 400); console.error('[luanshi] unhandled', err?.message || err) })
