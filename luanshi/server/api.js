// HTTP 契约适配。规则及 13 个聚合由唯一的状态机生成。
import { COMMANDS } from './data/commands.js'
import * as E from './engine/state.js'
import { validate } from './validation.js'

const bad = (code, text) => ({ ok: false, reason: { code, text } })
export const commandNames = () => Object.keys(COMMANDS)
export const handlerNames = () => E.handlerNames()
export function command(body = {}) {
  if (!body || typeof body.type !== 'string' || !body.type) return bad('BAD', '缺少 type')
  const { type } = body
  if (!COMMANDS[type]) return bad('UNSUPPORTED', `未知命令：${type}`)
  if (COMMANDS[type].kind === 'quote') return bad('BAD', '报价请用 /api/quote')
  const payload = body.payload ?? {}
  E.resolve()
  const err = validate(type, payload, E.dump())
  if (err) return bad('BAD', err)
  const before = structuredClone(E.dump())
  try {
    const out = E.handle({ type, payload })
    if (!out.ok) { E.load(before); return bad(out.reason.code, out.reason.text) }
    return out
  } catch (err) {
    E.load(before)
    // 非法请求不能留下半次扣款、半次换岗等状态。
    throw err
  }
}
export function state() { return E.state() }
export function quote(body = {}) {
  if (!body || !COMMANDS[body.type]) return bad('UNSUPPORTED', '未知报价')
  if (COMMANDS[body.type].kind !== 'quote') return bad('BAD', '这不是报价命令')
  if (!E.dump()) return bad('NO_PLAYER', '还没建档')
  const payload = body.payload ?? {}
  const err = validate(body.type, payload, E.dump())
  if (err) return bad('BAD', err)
  return E.quote({ type: body.type, payload })
}
export function config() { return E.config() }
export function reset() { E.load(null); return { ok: true } }
