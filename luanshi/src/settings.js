// 游戏设置：只存在这台设备的浏览器里（换设备不跟着走）。不影响任何规则，只影响怎么显示。
const KEY = 'ls_settings_v1'
export const DEFAULTS = {
  motion: 'auto',      // auto 跟系统 / on 全开 / off 减少动态（旗子、树、行人、特效不动）
  quality: 'high',     // high 高清 / saver 省电（地面分辨率降低、帧率减半）
  walkers: true,       // 街上的行人
  labels: true,        // 全城档的区名牌
  roadLabels: true,    // 地图边上的路名牌
  startView: 'street', // 进入据点时：street 街景 / city 全城
  textSize: 'std',     // std 标准 / lg 大字
}
let cur = { ...DEFAULTS }
try { Object.assign(cur, JSON.parse(localStorage.getItem(KEY) || '{}')) } catch {}
const sysReduce = matchMedia('(prefers-reduced-motion: reduce)')
export const setting = k => cur[k]
export const reduced = () => cur.motion === 'off' || (cur.motion === 'auto' && sysReduce.matches)
export function setSetting(k, v) {
  cur[k] = v
  try { localStorage.setItem(KEY, JSON.stringify(cur)) } catch {}
  apply(); dispatchEvent(new CustomEvent('ls-settings', { detail: { k, v } }))
}
export function resetSettings() { cur = { ...DEFAULTS }; try { localStorage.removeItem(KEY) } catch {}; apply(); dispatchEvent(new CustomEvent('ls-settings', { detail: {} })) }
function apply() { const r = document.documentElement; r.dataset.fs = cur.textSize; r.dataset.motion = reduced() ? 'off' : 'on' }
apply()
