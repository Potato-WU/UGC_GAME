// 与前端一键布兵相同的排兵顺序；只生成指令，胜负仍由 siege_sim 复算。
import * as SIM from './siege_sim.js'
export function autoOrders(layout, siege) {
  const g = SIM.setup(layout, siege)
  const target = g.ents.find(e => e.alive && e.type === 'gate') || g.ents.find(e => e.alive && e.type === 'sgate') || g.ents.find(e => e.alive && e.type === 'hall')
  const [tx, ty] = target ? SIM.centerOf(target) : [26, 22]
  const [a, b, c, d] = g.zone, cells = [], taken = [], orders = []
  for (let j = b; j <= d; j++) for (let i = a; i <= c; i++) {
    if (SIM.canDeploy(g, i + .5, j + .5)) cells.push([i + .5, j + .5, Math.hypot(i + .5 - tx, j + .5 - ty)])
  }
  cells.sort((p, q) => p[2] - q[2])
  const pick = far => {
    for (const p of far ? cells.slice(Math.floor(cells.length * .25)) : cells) {
      if (taken.every(q => Math.hypot(p[0] - q[0], p[1] - q[1]) >= 1.6)) { taken.push(p); return p }
    }
  }
  for (const [k, far] of [['ram', false], ['daodun', false], ['maoji', false], ['daozhong', false], ['hero', false], ['gong', true]]) {
    for (let n = 0; n < (g.deck.find(c => c.k === k)?.n || 0); n++) {
      const p = pick(far); if (!p) break
      orders.push({ s: 0, kind: 'deploy', k, i: p[0], j: p[1] })
    }
  }
  if (siege.route === 'changshe' && siege.camp === 'grass' && siege.plans.includes('move')) orders.push({ s: 0, kind: 'plan', k: 'move' })
  return orders
}
