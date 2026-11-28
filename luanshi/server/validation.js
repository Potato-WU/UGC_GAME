// 只校验请求形状及引用；资源、次数、阶段等规则仍在引擎中判断。
import { CONFIG } from './data/config.js'
import { SCENES } from './engine/scenes.js'
const object = v => v && typeof v === 'object' && !Array.isArray(v)
const integer = v => Number.isSafeInteger(v) && v >= 0
const snapshots = /^(accum:[0-2]|n[1-7]|n4:(factual|rewritten)|ending:[1-4])$/
export function validate(type, p, s) {
  if (!object(p)) return 'payload 必须是对象'
  for (const [k, v] of Object.entries(p)) {
    if (k.endsWith('Id') && v != null && typeof v !== 'string') return `${k} 必须是字符串`
  }
  for (const k of ['count', 'option', 'idx', 'step', 'seg', 'choice', 'xun', 'untilXun']) {
    if (p[k] != null && !integer(p[k])) return `${k} 必须是非负整数`
  }
  if (type === 'auth.login' && p.name != null && (typeof p.name !== 'string' || p.name.length > 40)) return '名字须为不超过 40 字的字符串'
  if (type === 'demo.jump' && !snapshots.test(p.key)) return '没有这个演示节点'
  if (p.site != null && !CONFIG.startSites.some(s => s.key === p.site)) return '没有这处起事点'
  if (type === 'demo.clock' && p.speed != null && (!Number.isFinite(p.speed) || p.speed <= 0 || p.speed > 3600)) return '时钟倍速须在 0–3600 之间'
  if (type === 'demo.clock' && ((p.xun ?? 0) > 48 || (p.untilXun ?? 0) > 48)) return '演示时钟最多推进到 48 旬'
  if (type === 'camp.choose' && !['yellow', 'gov'].includes(p.side)) return '没有这个阵营'
  if (type === 'army.conscript' && !['stop', 'normal', 'urgent'].includes(p.mode)) return '没有这种征兵方式'
  if (type === 'demo.visit' && p.target && !['fan', 'changshe'].includes(p.target)) return '没有这个版图'
  if (type === 'siege.finish' && p.orders != null && p.orders !== 'auto') {
    if (!Array.isArray(p.orders) || p.orders.length > 200) return '指令表须为不超过 200 条的数组'
    for (const o of p.orders) {
      if (!object(o) || !integer(o.s) || o.s > 1500 || !['deploy', 'plan', 'retreat'].includes(o.kind)) return '战斗指令格式不正确'
      if (o.kind === 'deploy' && (!s?.siege?.deck.some(c => c.k === o.k) || !Number.isFinite(o.i) || !Number.isFinite(o.j))) return '布兵指令不正确'
      if (o.kind === 'plan' && (!s?.siege?.plans.includes(o.k) || (['fire', 'feint'].includes(o.k) && (!Number.isFinite(o.i) || !Number.isFinite(o.j))))) return '用计指令不正确'
    }
  }
  if (!s) return null
  const plot = id => [...s.stronghold.plots, ...s.stronghold.fields].find(x => x.id === id)
  if (['build.create', 'build.upgrade', 'build.demolish', 'build.cancel'].includes(type)) {
    const pl = plot(p.plotId)
    if (!pl) return '地块不存在'
    if (type === 'build.create' && pl.state !== 'empty') return '只能在空地上新建'
    if (type === 'build.upgrade' && (pl.state !== 'built' || pl.dueAt)) return '这处建筑不能升级'
    if (type === 'build.demolish' && pl.dueAt) return '施工中不能拆除'
  }
  if (type === 'talent.reward' && !s.talents.some(t => t.id === p.talentId)) return '没有这个人'
  if (type === 'talent.captive' && (!s.captives.some(t => t.id === p.captiveId) || !['release', 'execute'].includes(p.act))) return '俘虏或处置方式不存在'
  if (type === 'talent.assign') {
    if (!['advisor', 'officer', 'steward', 'idle', 'away'].includes(p.post)) return '没有这个职位'
    if (p.post === 'steward' && !plot(p.ref)) return '地块不存在'
    if (p.post === 'officer' && p.ref && (typeof p.ref !== 'string' || !s.army.troops.some(t => t.id === p.ref.split(':')[0]))) return '部队不存在'
  }
  if (type === 'map.scout' && !s.world.sites.some(t => t.id === p.siteId) && !(s.world.foes || []).some(t => t.id === p.foeId)) return '据点或敌军不存在'
  if (type === 'event.decide') {
    const ev = s.events.find(e => e.id === p.instanceId)
    if (ev && (!integer(p.option) || p.option >= ev.card.options.length + (SCENES[ev.cardId]?.extra?.length || 0))) return '事件选项不存在'
  }
  if (type === 'army.refit' || type === 'refit.quote') {
    if (![p.from, p.to].every(k => CONFIG.units.some(u => u.key === k)) || !integer(p.count) || p.count <= 0) return '换装兵种或人数不正确'
  }
  if (type === 'army.drill' && !CONFIG.units.some(u => u.key === p.unit)) return '没有这个兵种'
  if (type === 'army.lineup' && !p.auto && (!object(p.lineup) || !['front', 'mid', 'rear'].every(k => object(p.lineup[k])))) return '三营编队不完整'
  return null
}
