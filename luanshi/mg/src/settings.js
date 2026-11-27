// 游戏设置（存在本机）。与网页版 src/settings.js 同一组键，去掉了 DOM。
import { store as disk } from './plat.js'
const KEY = 'ls_settings_v1'
export const DEFAULTS = { motion: 'on', quality: 'high', walkers: true, labels: true, roadLabels: true, startView: 'street', textSize: 'std', sound: true }
let cur = { ...DEFAULTS }
try { Object.assign(cur, JSON.parse(disk.get(KEY) || '{}')) } catch {}
const subs = new Set()
export const setting = k => cur[k]
export const reduced = () => cur.motion === 'off'
export const onSetting = f => { subs.add(f); return () => subs.delete(f) }
export function setSetting(k, v) { cur[k] = v; disk.set(KEY, JSON.stringify(cur)); for (const f of subs) f(k, v) }
export function resetSettings() { cur = { ...DEFAULTS }; disk.del(KEY); for (const f of subs) f(null) }
