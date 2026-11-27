// 服务器时间：只用后端给的 serverNow 校准，倒计时一律用 dueAt − 服务器当前时间（不变式 3）
let offset = 0
export function sync(serverNow, receivedAt = Date.now()) { if (typeof serverNow === 'number') offset = serverNow - receivedAt }
export const now = () => Date.now() + offset
export const left = dueAt => Math.max(0, (dueAt || 0) - now())
export function fmt(ms) {
  const s = Math.ceil(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${m}:${String(x).padStart(2, '0')}`
}
