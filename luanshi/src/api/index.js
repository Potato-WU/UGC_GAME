// 前端唯一的通信入口。默认走 http.js；本地演示（window.__LS_MOCK__）才加载 local/ 下的模拟后端，仓库里没有那部分。
import * as http from './http.js'
import { COMMANDS, isQuote } from './commands.js'
import { store } from '../store.js'
let impl = http
export async function init() {
  if (globalThis.__LS_MOCK__) impl = await import(/* 本地演示专用，不进仓库 */ '../../local/mock/index.js')
}
const uuid = () => (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2))
const inflight = new Map()          // 同一操作重复点击不重复发
let cfg = null
export const config = () => cfg
// 演示环境：清掉本地存档（正式服没有这个入口）
export const resetDemo = () => impl.reset?.()
export async function loadConfig() { const env = await impl.config(); if (env.ok !== false) cfg = env.data; return cfg }
async function ensureConfig(ver) {
  if (cfg && cfg.version === ver) return
  const env = await impl.config(ver)
  if (env.ok !== false) cfg = env.data
}
async function finish(env, t0) {
  if (env.configVer) await ensureConfig(env.configVer)
  store.apply(env, t0)
  return env
}
export async function send(type, payload = {}) {
  if (!COMMANDS[type]) throw new Error('未知命令：' + type)
  if (isQuote(type)) return quote(type, payload)
  const k = type + ':' + JSON.stringify(payload)
  if (inflight.has(k)) return inflight.get(k)
  const t0 = Date.now()
  const p = impl.command({ type, reqId: uuid(), payload }).then(env => finish(env, t0)).finally(() => inflight.delete(k))
  inflight.set(k, p)
  return p
}
export async function getState() { const t0 = Date.now(); return finish(await impl.state(store.version()), t0) }
export async function quote(type, payload = {}) { const env = await impl.quote({ type, payload }); return env }
