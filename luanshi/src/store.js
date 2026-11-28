// 读模型缓存：只存后端下发的东西，按 seasonId:countyId 分层（不变式 1），按 patch 的聚合整块覆盖。
// 界面不直接改这里，一律经 api.send()。
import { sync } from './time.js'
const AGG = ['player', 'stronghold', 'army', 'talent', 'events', 'advisor', 'world', 'battle', 'log', 'powers', 'council', 'lastBattle', 'siege']
const spaces = {}           // `${seasonId}:${countyId}` → { meta, ...聚合 }
let key = null
const subs = new Set()
export const store = {
  get cur() { return key ? spaces[key] : null },
  get meta() { return this.cur?.meta || {} },
  get(agg) { return this.cur?.[agg] },
  version() { return this.meta.stateVersion || 0 },
  apply(env, receivedAt) {
    if (!env || env.ok === false) return
    sync(env.serverNow, receivedAt)
    const k = `${env.seasonId}:${env.countyId}`
    if (!spaces[k]) spaces[k] = { meta: {} }
    key = k
    const s = spaces[k]
    s.meta = { stateVersion: env.stateVersion, xunIndex: env.xunIndex, serverNow: env.serverNow, nextXunAt: env.nextXunAt, node: env.node, xunInNode: env.xunInNode, configVer: env.configVer, seasonId: env.seasonId, countyId: env.countyId, demo: env.demo }
    for (const a of AGG) if (env.patch && a in env.patch) s[a] = env.patch[a]
    for (const f of subs) f(env)
  },
  reset() { for (const k in spaces) delete spaces[k]; key = null },
  on(f) { subs.add(f); return () => subs.delete(f) },
}
