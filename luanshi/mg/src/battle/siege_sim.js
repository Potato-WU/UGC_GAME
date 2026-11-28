// 攻坞战斗模拟（战斗设计_攻入版图 第一、六、八节）。纯函数，不碰时钟、不用 Math.random：
// 输入 = 版图 L + 开局参数（进兵路线、警觉、带的兵、种子）+ 玩家指令表（第几步在哪放哪队兵、第几步用什么计）
// 输出 = 每一步的局面与事件。前端边打边演，后端拿同一份指令表复算，以后端为准（架构不变式 3）。
// 1 格约 14 米（一丈半左右）；每秒 10 步；兵每个小人代表 10 人，一队 = 5 个小人 = 50 人。

export const DT = 0.1, MAX_T = 150
// 兵种表（第一幕开放五种 + 将领；守方：部曲、家丁弓手、骑从、宾客剑士）。数值写在这里，正式版搬进配置
export const UT = {
  daozhong: { n: '道众', hp: 60, dmg: 6, sp: 1.15, rng: 1.1, pick: 'any', spr: 'unit_1' },
  daodun: { n: '刀盾', hp: 120, dmg: 7, sp: .9, rng: 1.1, pick: 'gate', shield: .5, spr: 'unit_2' },
  maoji: { n: '矛戟', hp: 90, dmg: 9, sp: 1, rng: 1.2, pick: 'troop', spr: 'unit_3' },
  gong: { n: '弓手', hp: 50, dmg: 6, sp: 1, rng: 4, pick: 'ranged', spr: 'unit_4' },
  ram: { n: '冲车', hp: 320, dmg: 70, sp: .5, rng: 1.1, pick: 'gateOnly', spr: null },
  hero: { n: '将', hp: 420, dmg: 22, sp: 1.25, rng: 1.2, pick: 'troop', hero: true, spr: 'unit_7' },
  // 守方
  buqu: { n: '部曲', hp: 110, dmg: 11, sp: 1, rng: 1.1, spr: 'unit_3' },
  jiading: { n: '家丁弓手', hp: 50, dmg: 7, sp: 0, rng: 4.5, spr: 'unit_4' },
  dunshou: { n: '门后刀盾', hp: 150, dmg: 7, sp: .9, rng: 1.1, shield: .5, spr: 'unit_2' },
  qi: { n: '骑从', hp: 90, dmg: 10, sp: 2.2, rng: 1.2, spr: 'unit_3' },
  binke: { n: '宾客剑士', hp: 180, dmg: 16, sp: 1.1, rng: 1.1, spr: 'unit_2' },
}
const BT = { wall: 420, gate: 1100, sgate: 500, corner: 750, tower: 600, hall: 2600, granary: 800, barracks: 700, house: 360, post: 200 }
const TOWER_DPS = 13
// 进兵路线：布兵区（格子范围）、警觉、说明
export const ROUTES = {
  road: { n: '大路（东）', zone: [41, 19, 55, 35], alert: true, text: '快，正对坞门，冲车能直接推；土丘哨一定看见你：墙上满员，门后屯兵，骑从会从后门绕到你背后。' },
  forest: { n: '林中小路（北）', zone: [12, 0, 41, 9], alert: false, text: '不容易被发现，墙上只有一半人；但隔着水壕过不去，只能射、拔望楼，或者绕到东门。' },
  changshe: { n: '长社城下', zone: [41, 17, 55, 33], alert: true, text: '你的人马在城东的草营里。官军守城，城里有皇甫嵩的大帐；史书上，官军是趁夜出城、顺风放火烧了草营。' },
  ford: { n: '涉水（西）', zone: [0, 3, 5, 15], alert: false, text: '过浅滩打后门、打马厩，出其不意；过水又慢又挨射，后门小，冲车推不过去。' },
}
export const PLANS = {
  feint: { n: '佯攻', d: '在一处插旗擂鼓，部曲往那边调十二秒。', tap: true },
  fire: { n: '火攻', d: '点一处，周围的建筑烧十秒。顺风大烧；粮仓烧了就夺不到。', tap: true },
  drum: { n: '擂鼓', d: '全军攻击加三成，十秒。' },
  charge: { n: '将领冲阵', d: '将领往前猛冲，撞散身边的守兵。' },
  spy: { n: '内应开门', d: '安插在坞里的人从里面打开坞门。' },
  move: { n: '移营避火', d: '把还没上阵的营盘挪到水边：之后放的兵不在草里，起火也烧不到。' },
  jinnang: { n: '拆锦囊', d: '军师临行前给的锦囊：写着他算到的真实情形。' },
}

function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }

// ---------- 版图 → 战场 ----------
function inPoly(P, x, y) { let c = false; for (let k = 0, m = P.length - 1; k < P.length; m = k++) { const [xi, yi] = P[k], [xj, yj] = P[m]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c } return c }
const KIND = { tower: 'tower', granary: 'granary', fu: 'hall', campus: 'barracks', fengsui: 'post', bitang: null }
export function setup(L, { route = 'road', deck = [], seed = 1, hero = null, spy = false, camp = 'grass' } = {}) {
  const n = L.n, R = ROUTES[route] || ROUTES.road, P = L.walls.map(w => w.a), IN = (i, j) => inPoly(P, i + .5, j + .5)
  const G = { n, t: 0, step: 0, route, alert: R.alert, seed, ents: [], units: [], ev: [], id: 1, gong: { gate: false, cang: 0, zhu: false }, burnt: 0, used: {}, drum: 0, feint: null,
    dead: { me: {}, them: 0 }, deck: deck.map(c => ({ ...c })), hero, spy, over: false, rnd: rng(seed), zone: R.zone, seen: R.alert, P, shots: [], camp, fire: 0 }
  const r = G.rnd
  G.wind = ['东南风', '西北风', '无风'][Math.floor(r() * 3)]
  // 地形代价：水（河、湿壕、陂塘）过不去；浅滩、旱壕、水田慢；路快
  G.cost = Array.from({ length: n }, (_, j) => Array.from({ length: n }, (_, i) => { const c = L.terrain[j][i]; return c === 'w' ? 0 : c === 'c' || c === 'm' ? .45 : c === 'p' ? .6 : c === 'h' ? .8 : c === 'r' || c === 'l' ? 1.2 : 1 }))
  for (const b of L.bridges || []) { const i = Math.floor(b.i), j = Math.floor(b.j); for (let d = -1; d <= 1; d++) if (G.cost[j]?.[i + d] === 0) G.cost[j][i + d] = 1 }
  G.occ = Array.from({ length: n }, () => Array(n).fill(null))
  // 坞墙：墙内贴着墙线的一圈格子，每三格一段
  const ring = []
  for (let k = 0; k < P.length; k++) { const [a, b] = P[k], [c, d] = P[(k + 1) % P.length]
    if (a === c) { const s = Math.sign(d - b); for (let y = b; y !== d; y += s) { const j = s > 0 ? y : y - 1; ring.push(IN(a - 1, j) ? [a - 1, j] : [a, j]) } }
    else { const s = Math.sign(c - a); for (let x = a; x !== c; x += s) { const i = s > 0 ? x : x - 1; ring.push(IN(i, b - 1) ? [i, b - 1] : [i, b]) } } }
  const seen = new Set(), cells = ring.filter(([i, j]) => { const k = i + ',' + j; if (seen.has(k)) return false; seen.add(k); return true })
  // 门：离门点最近的墙格（大门三格、后门一格）；角楼：离折线凸角最近的墙格
  const gateCells = new Map(), corners = new Set()
  for (const g of L.gates || []) { const e = add(g.small ? 'sgate' : 'gate', [], g.small ? '后门' : '东门')
    const d = ([i, j]) => Math.hypot(i + .5 - g.i, j + .5 - g.j), near = cells.filter(c => d(c) <= (g.small ? 1 : 1.6))
    for (const c of near.length ? near : [cells.slice().sort((a, b) => d(a) - d(b))[0]]) { e.cells.push(c); gateCells.set(c[0] + ',' + c[1], e) } }
  for (const t of L.corners || []) { const d = ([i, j]) => Math.hypot(i + .5 - t.i, j + .5 - t.j), c = cells.slice().sort((a, b) => d(a) - d(b))[0]; if (c && d(c) < 1 && !gateCells.has(c[0] + ',' + c[1])) corners.add(c[0] + ',' + c[1]) }
  let seg = null, cnt = 0
  for (const [i, j] of cells) { const k = i + ',' + j; if (gateCells.has(k)) { seg = null; continue }
    if (corners.has(k)) { add('corner', [[i, j]], '角楼'); seg = null; continue }
    if (!seg || cnt >= 3) { seg = add('wall', [], ''); cnt = 0 } seg.cells.push([i, j]); cnt++ }
  // 建筑
  for (const p of L.plots) { const t = KIND[p.start] === undefined ? 'house' : KIND[p.start]; if (!t) continue
    const outside = !IN(p.i, p.j); if (outside && t !== 'post') continue
    const cs = []; for (let j = p.j; j < p.j + p.size; j++) for (let i = p.i; i < p.i + p.size; i++) cs.push([i, j])
    const e = add(t, cs, p.name); e.pid = p.id }
  if (route === 'changshe') for (const e of G.ents) { e.hp = e.max = Math.round(e.max * 1.3) }   // 郡城的墙和门比坞堡结实
  for (const e of G.ents) for (const [i, j] of e.cells) G.occ[j][i] = e
  // 守军陈兵（第八节第 4 小节；有警 / 无警）
  const A = G.alert, gate = G.ents.find(e => e.type === 'gate'), fu = G.ents.find(e => e.type === 'hall'), bq = G.ents.find(e => e.type === 'barracks'), ks = L.plots.find(p => p.start === 'keshe'), mj = L.plots.find(p => p.start === 'majiu')
  const onWall = cells.filter(([i, j]) => !gateCells.has(i + ',' + j) && (i >= 30 || j >= 25))   // 东墙、南墙走马道
  const CSx = route === 'changshe', nArch = CSx ? 14 : A ? 10 : 5   // 家丁弓手 100 人：有警全上墙，无警一半
  for (let k = 0; k < nArch; k++) { const [i, j] = onWall[Math.floor((k + .5) * onWall.length / nArch)]; unit('jiading', i + .5, j + .5, 'them', { wall: true }) }
  const gc = gate ? centerOf(gate) : [31, 24]
  for (let k = 0; k < 8; k++) unit('dunshou', A ? gc[0] - 1.4 - (k % 3) * .6 : bq.cells[0][0] + .6 + (k % 4) * .5, A ? gc[1] - 1 + Math.floor(k / 3) * .9 : bq.cells[0][1] + .6 + Math.floor(k / 4) * .6, 'them', { home: A ? [gc[0] - 1.8, gc[1]] : null })
  const fc = fu ? [fu.cells[0][0] + 3, fu.cells[0][1] + 6.6] : [26, 25]
  for (let k = 0; k < (CSx ? 18 : 12); k++) unit('buqu', fc[0] + (k % 4) * .6 - 1, fc[1] - .6 + Math.floor(k / 4) * .55, 'them', { reserve: true })
  if (ks) for (let k = 0; k < 3; k++) unit('binke', ks.i + .6 + k * .5, ks.j + 2.3, 'them', { guard: true })
  if (mj) G.cav = { at: [mj.i + 1.5, mj.j + 1.5], out: A && route === 'road' }
  for (const u of G.units) if (!u.home) u.home = [u.x, u.y]
  return G
  function add(type, cs, name) { const hp = BT[type] || 360; const e = { id: G.id++, type, cells: cs, hp, max: hp, name, alive: true, burn: 0, cd: 0 }; G.ents.push(e); return e }
  function unit(k, x, y, side, extra = {}) { const u = { id: G.id++, k, x, y, side, hp: UT[k].hp, max: UT[k].hp, tgt: null, path: null, rt: 0, ...extra }; G.units.push(u); return u }
}
export const centerOf = e => { let x = 0, y = 0; for (const [i, j] of e.cells) { x += i + .5; y += j + .5 } return [x / e.cells.length, y / e.cells.length] }
const distToEnt = (u, e) => { let m = 1e9; for (const [i, j] of e.cells) { const cx = Math.max(i, Math.min(u.x, i + 1)), cy = Math.max(j, Math.min(u.y, j + 1)); m = Math.min(m, Math.hypot(u.x - cx, u.y - cy)) } return m }
const addUnit = (G, k, x, y, side, extra = {}) => { const u = { id: G.id++, k, x, y, side, hp: UT[k].hp, max: UT[k].hp, tgt: null, path: null, rt: 0, home: [x, y], ...extra }; G.units.push(u); return u }
const say = (G, t, kind = '') => G.ev.push({ t: Math.round(G.t * 10) / 10, text: t, kind })

// ---------- 寻路：A*，二叉堆；墙和门对攻方是「可以拆过去」的高代价格，守方能走门 ----------
function astar(G, sx, sy, ok, hx, hy, side, cap = 2600) {
  const n = G.n, K = (x, y) => y * n + x, best = new Map(), came = new Map(), H = []
  const push = (f, k) => { H.push([f, k]); let i = H.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (H[p][0] <= H[i][0]) break; [H[p], H[i]] = [H[i], H[p]]; i = p } }
  const pop = () => { const top = H[0], last = H.pop(); if (H.length) { H[0] = last; let i = 0; for (;;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < H.length && H[l][0] < H[m][0]) m = l; if (r < H.length && H[r][0] < H[m][0]) m = r; if (m === i) break; [H[m], H[i]] = [H[i], H[m]]; i = m } } return top }
  const s = K(sx, sy); best.set(s, 0); push(0, s); let it = 0, bestK = s, bestH = 1e9
  while (H.length && it++ < cap) {
    const [, k] = pop(), x = k % n, y = (k - x) / n, g = best.get(k)
    if (ok(x, y)) return trace(k)
    const hh = Math.hypot(x - hx, y - hy); if (hh < bestH) { bestH = hh; bestK = k }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= n || ny >= n) continue
      const tc = G.cost[ny][nx]; if (!tc) continue
      let c = (dx && dy ? 1.42 : 1) / tc
      const e = G.occ[ny][nx]
      if (e && e.alive) {
        if (e.type === 'wall' || e.type === 'corner') { if (side === 'them') continue; c += 10 + e.hp / 50 }
        else if (e.type === 'gate' || e.type === 'sgate') { if (side !== 'them') c += 6 + e.hp / 70 }
        else if (!ok(nx, ny)) continue
      }
      if (dx && dy) { const a1 = G.occ[y][nx], a2 = G.occ[ny][x]; if ((a1 && a1.alive && a1.type !== 'gate') || (a2 && a2.alive && a2.type !== 'gate') || !G.cost[y][nx] || !G.cost[ny][x]) continue }
      const nk = K(nx, ny), ng = g + c
      if (ng < (best.get(nk) ?? 1e9)) { best.set(nk, ng); came.set(nk, k); push(ng + Math.hypot(nx - hx, ny - hy), nk) }
    }
  }
  return trace(bestK)
  function trace(k) { const out = []; while (came.has(k)) { const x = k % n; out.unshift([x, (k - x) / n]); k = came.get(k) } return out }
}
const nearEnt = (e, r) => (x, y) => { for (const [i, j] of e.cells) { const cx = Math.max(i, Math.min(x + .5, i + 1)), cy = Math.max(j, Math.min(y + .5, j + 1)); if (Math.hypot(x + .5 - cx, y + .5 - cy) <= r) return true } return false }

// ---------- 选目标 ----------
function pickTarget(G, u) {
  const T = UT[u.k], foes = G.units.filter(v => v.side !== u.side && v.hp > 0)
  const nearest = (arr, f) => { let b = null, d = 1e9; for (const o of arr) { const x = f(o); if (x < d) { d = x; b = o } } return [b, d] }
  const dU = v => Math.hypot(v.x - u.x, v.y - u.y)
  if (u.side === 'them') {
    if (u.wall) { const [v, d] = nearest(foes.filter(v => !v.inside), dU); return v && d <= T.rng ? { unit: v } : null }
    const [v, d] = nearest(foes, dU)
    const sight = u.guard ? 3 : u.k === 'qi' ? 9 : u.reserve ? (G.breach ? 30 : 5) : 4.5
    if (v && d < sight) return { unit: v }
    if (G.feint && !u.guard) return { pos: G.feint.inside }
    if (u.reserve && G.breach) return { pos: G.breach }
    return { pos: u.home }
  }
  const live = G.ents.filter(e => e.alive && e.type !== 'wall' && e.type !== 'post')
  const gates = live.filter(e => e.type === 'gate' || (e.type === 'sgate' && u.k !== 'ram'))
  if (T.pick === 'gateOnly') { const g = live.find(e => e.type === 'gate'); return g ? { ent: g } : null }
  if (T.pick === 'gate') { const [g] = nearest(gates, e => distToEnt(u, e)); if (g) return { ent: g }; const [tw] = nearest(live.filter(e => e.type === 'corner' || e.type === 'tower'), e => distToEnt(u, e)); if (tw) return { ent: tw } }
  if (T.pick === 'troop' || T.pick === 'ranged') { const [v, d] = nearest(foes, dU); if (v && d < 7) return { unit: v } }
  if (T.pick === 'ranged') { const [tw, d] = nearest(live.filter(e => e.type === 'corner' || e.type === 'tower'), e => distToEnt(u, e)); if (tw && d < 7) return { ent: tw } }
  const [v, dv] = nearest(foes, dU), [e, de] = nearest(live, b => distToEnt(u, b))
  if (v && dv < de) return { unit: v }
  return e ? { ent: e } : v ? { unit: v } : null
}

// ---------- 指令 ----------
export function canDeploy(G, i, j) { const [a, b, c, d] = G.zone; return i >= a && i <= c && j >= b && j <= d && G.cost[Math.floor(j)]?.[Math.floor(i)] > 0 && !G.occ[Math.floor(j)][Math.floor(i)] }
export function apply(G, o) {
  if (o.kind === 'deploy') { const c = G.deck.find(x => x.k === o.k && x.n > 0); if (!c || !canDeploy(G, o.i, o.j)) return false; c.n--
    if (o.k === 'hero') addUnit(G, 'hero', o.i, o.j, 'me', { name: G.hero?.name || '将' })
    else if (o.k === 'ram') addUnit(G, 'ram', o.i, o.j, 'me')
    else for (let k = 0; k < 5; k++) addUnit(G, o.k, o.i + (k % 3) * .4 - .4, o.j + Math.floor(k / 3) * .45 - .2, 'me')
    if (!G.seen) { G.seen = true; say(G, '土丘上的哨兵举烽了——坞里知道你来了。', 'warn') }
    return true }
  if (o.kind === 'plan') { if (G.used[o.k]) return false; G.used[o.k] = true
    if (o.k === 'fire') { const strong = G.wind === '东南风'; G.fireStrong = strong; let m = 0; for (const e of G.ents) if (e.alive && e.type !== 'wall' && e.type !== 'corner') { const [cx, cy] = centerOf(e); if (Math.hypot(cx - o.i, cy - o.j) < 3.2) { e.burn = 10; m++ } } say(G, m ? (strong ? '火起了，东南风正盛，火借风势！' : '火起了，可风不对，烧得不旺。') : '火把扔在空地上，什么也没烧着。', 'plan') }
    if (o.k === 'feint') { const fu = G.ents.find(e => e.type === 'hall'), [fx, fy] = fu ? centerOf(fu) : [26, 22]; const dx = o.i - fx, dy = o.j - fy, d = Math.hypot(dx, dy) || 1; G.feint = { at: [o.i, o.j], inside: [fx + dx / d * 5, fy + dy / d * 5], left: 12 }; for (const u of G.units) if (u.side === 'them') u.rt = 0; say(G, '佯攻的旗插起来了，鼓声大作，部曲往那边调。', 'plan') }
    if (o.k === 'move') { G.camp = 'water'; say(G, '营盘挪到了水边，没上阵的兵撤出了草地。', 'plan') }
    if (o.k === 'jinnang' && G.route === 'changshe') say(G, `锦囊上写：「三更后官军必出城，顺${G.wind === '无风' ? '' : G.wind}放火烧草营。速移营近水。」`, 'plan')
    else if (o.k === 'jinnang') say(G, `锦囊上写：「今日实为${G.wind}。${G.cav?.out ? '樊家骑从必出后门绕背，留矛戟在后。' : '坞中骑从不会出来。'}${G.alert ? '坞已有备，宜佯攻分其兵。' : '坞中无备，宜速攻。'}」`, 'plan')
    if (o.k === 'drum') { G.drum = 10; say(G, '擂鼓！全军一拥而上。', 'plan') }
    if (o.k === 'spy') { const g = G.ents.find(e => e.type === 'gate' && e.alive); if (g && G.spy) { kill(G, g, 'me'); say(G, '坞门从里面打开了——内应得手。', 'good') } else say(G, '约好的内应没有动静。', 'warn') }
    if (o.k === 'charge') { const z = G.units.find(u => u.k === 'hero' && u.hp > 0); if (z) { const fs = G.units.filter(v => v.side === 'them' && v.hp > 0 && Math.hypot(v.x - z.x, v.y - z.y) < 3.5); for (const v of fs) v.hp -= 50; say(G, `${z.name}冲阵，撞倒了 ${fs.length} 队守兵。`, 'plan') } }
    return true }
  if (o.kind === 'retreat') { G.over = 'retreat'; say(G, '鸣金收兵。', ''); return true }
  return false
}
function kill(G, e, by) {
  e.alive = false; e.hp = 0; e.by = by
  for (const [i, j] of e.cells) if (G.occ[j][i] === e) G.occ[j][i] = null
  if (e.type === 'gate' || e.type === 'sgate') { if (e.type === 'gate') G.gong.gate = true; G.breach = centerOf(e); say(G, e.type === 'gate' ? (G.route === 'changshe' ? '城门破了！' : '坞门破了！') : '后门被撞开了！', 'good') }
  else if (e.type === 'wall' || e.type === 'corner') { G.breach = centerOf(e); say(G, e.type === 'corner' ? '一座角楼塌了。' : '坞墙被拆开一个口子！', 'good') }
  else if (e.type === 'granary') { if (by === 'fire') { G.burnt++; say(G, `${e.name}烧光了——粮没了。`, 'warn') } else { G.gong.cang++; say(G, `夺下一座${e.name}！`, 'good') } }
  else if (e.type === 'hall') { G.gong.zhu = true; say(G, G.route === 'changshe' ? '冲进县寺，斩了官军大将！' : '冲进坞主宅，樊家家主被擒！', 'good') }
  else if (e.type === 'tower') { G.towerDown = true; say(G, '望楼倒了，坞里没人居高调兵了。', 'good') }
  else say(G, `${e.name || '一处屋舍'}被毁。`, '')
}

// ---------- 一步 ----------
export function step(G) {
  if (G.over) return
  const dt = DT, r = G.rnd
  G.step++; G.t = Math.round(G.step) / 10
  if (G.drum > 0) G.drum -= dt
  if (G.feint && (G.feint.left -= dt) <= 0) { G.feint = null; say(G, '佯攻的旗倒了，部曲回防。') }
  // 骑从：有警时，开打二十秒后从后门出，绕到你背后
  if (G.cav && G.cav.out && !G.cav.done && G.t >= 20 && G.units.some(u => u.side === 'me')) { G.cav.done = true; const back = G.ents.find(e => e.type === 'sgate'); const at = back ? [centerOf(back)[0] - 1, centerOf(back)[1] - .5] : G.cav.at
    for (let k = 0; k < 3; k++) addUnit(G, 'qi', at[0], at[1] + k * .5, 'them'); say(G, '樊家骑从从后门出去了——当心背后！', 'warn') }
  if (G.route === 'changshe' && !G.fireDone && G.t >= 50) { G.fireDone = true
    if (G.camp === 'water') say(G, '官军出城放火，可你的营靠着水，火烧不过来！', 'good')
    else { G.fire = 12; say(G, G.camp === 'far' ? '官军出城放火——你的营扎得远，只燎着了边上。' : '官军出城，顺风放火！草营烧起来了！', 'warn') } }
  if (G.fire > 0) { G.fire -= dt; const [a, b, c, d] = G.zone; for (const u of G.units) if (u.side === 'me' && u.hp > 0 && u.x >= a && u.x <= c + 1 && u.y >= b && u.y <= d + 1) u.hp -= (G.camp === 'far' ? 15 : 30) * dt }
  // 箭楼、角楼、门楼放箭
  for (const e of G.ents) { if (!e.alive || !(e.type === 'corner' || e.type === 'tower' || e.type === 'gate')) continue
    e.cd -= dt; if (e.cd > 0) continue
    const [cx, cy] = centerOf(e); let tg = null, d0 = e.type === 'tower' ? 6 : 5
    for (const u of G.units) if (u.side === 'me' && u.hp > 0) { const d = Math.hypot(u.x - cx, u.y - cy); if (d <= d0) { d0 = d; tg = u } }
    if (tg) { e.cd = 1; tg.hp -= TOWER_DPS * (UT[tg.k].shield || 1); G.shots.push([cx, cy, 1.8, tg.x, tg.y]) } }
  // 火
  for (const e of G.ents) if (e.alive && e.burn > 0) { e.burn -= dt; e.hp -= (G.fireStrong ? 32 : 12) * dt; if (e.hp <= 0) kill(G, e, 'fire') }
  // 兵
  for (const u of G.units) {
    if (u.hp <= 0) continue
    const T = UT[u.k]; u.rt -= dt
    if (u.side === 'me') u.inside = inPoly(G.P, u.x, u.y)
    if (!u.tgt || u.rt <= 0 || (u.tgt.ent && !u.tgt.ent.alive) || (u.tgt.unit && u.tgt.unit.hp <= 0)) { u.tgt = pickTarget(G, u); u.rt = 1.2 + (u.id % 5) * .1; u.path = null }
    if (!u.tgt) continue
    let tx, ty, inRange
    if (u.tgt.ent) { inRange = distToEnt(u, u.tgt.ent) <= T.rng; [tx, ty] = centerOf(u.tgt.ent) }
    else if (u.tgt.unit) { const v = u.tgt.unit; inRange = Math.hypot(v.x - u.x, v.y - u.y) <= T.rng; tx = v.x; ty = v.y }
    else { [tx, ty] = u.tgt.pos; inRange = Math.hypot(tx - u.x, ty - u.y) < .3 }
    u.face = tx < u.x ? -1 : 1
    if (inRange) { if (u.tgt.pos) continue
      u.atk = (u.atk || 0) + dt
      const dm = T.dmg * (G.drum > 0 && u.side === 'me' ? 1.3 : 1)
      if (u.tgt.ent) { const e = u.tgt.ent; if (u.k !== 'ram' || e.type === 'gate' || e.type === 'sgate') { e.hp -= dm * dt * (u.k === 'gong' ? .4 : 1); if (e.hp <= 0) kill(G, e, u.side) } }
      else { const v = u.tgt.unit, k = (u.k === 'maoji' && (v.k === 'buqu' || v.k === 'qi')) || (u.k === 'gong' && v.k === 'buqu') || (u.k === 'daodun' && v.k === 'jiading') ? 1.3 : 1
        v.hp -= dm * k * dt * (T.rng > 2 && UT[v.k].shield ? UT[v.k].shield : 1); if (T.rng > 2 && r() < dt * 1.4) G.shots.push([u.x, u.y, u.wall ? 1.4 : .5, v.x, v.y]) }
      continue }
    if (!T.sp) continue
    if (!u.path) { const ok = u.tgt.ent ? nearEnt(u.tgt.ent, T.rng) : (x, y) => Math.hypot(x + .5 - tx, y + .5 - ty) <= Math.max(.8, T.rng); u.path = astar(G, Math.floor(u.x), Math.floor(u.y), ok, tx, ty, u.side) }
    const nx = u.path[0], tc = G.cost[Math.floor(u.y)]?.[Math.floor(u.x)] || .5
    const v = T.sp * dt * Math.min(1.2, tc)
    if (!nx) { const d = Math.hypot(tx - u.x, ty - u.y); if (d > .05) { u.x += (tx - u.x) / d * v; u.y += (ty - u.y) / d * v } continue }
    const blk = G.occ[nx[1]]?.[nx[0]]
    if (blk && blk.alive && blk !== u.tgt.ent && u.side === 'me' && (blk.type === 'wall' || blk.type === 'corner' || blk.type === 'gate' || blk.type === 'sgate')) {
      if (u.k === 'ram' && blk.type !== 'gate') { u.path = null; u.rt = 0; continue }
      blk.hp -= T.dmg * dt * (G.drum > 0 ? 1.3 : 1); u.atk = (u.atk || 0) + dt; if (blk.hp <= 0) kill(G, blk, 'me'); continue }
    const cx = nx[0] + .5, cy = nx[1] + .5, d = Math.hypot(cx - u.x, cy - u.y)
    if (d <= v) { u.x = cx; u.y = cy; u.path.shift() } else { u.x += (cx - u.x) / d * v; u.y += (cy - u.y) / d * v }
  }
  for (const u of G.units) if (u.hp <= 0 && !u.gone) { u.gone = true; u.goneAt = G.t; if (u.side === 'me') G.dead.me[u.k] = (G.dead.me[u.k] || 0) + 1; else G.dead.them++ }
  G.units = G.units.filter(u => !u.gone || G.t - u.goneAt < 1)
  // 士气：望楼倒 + 坞主被擒，守军崩
  if (G.gong.zhu && !G.rout) { G.rout = true; for (const u of G.units) if (u.side === 'them' && !u.gone) u.hp = Math.min(u.hp, 1); say(G, G.route === 'changshe' ? '主将一死，守城的官军乱了。' : '家主被擒，部曲扔了兵器。', 'good') }
  const alive = G.units.some(u => u.side === 'me' && u.hp > 0), left = G.deck.some(c => c.n > 0)
  if (G.t >= MAX_T) G.over = 'time'
  else if (!alive && !left && G.t > 3) G.over = 'wiped'
  else if (G.gong.gate && G.gong.cang >= 2 && G.gong.zhu) G.over = 'all'
}
export function tick(G, orders, upto) { G.shots = []; while (G.step < upto && !G.over) { for (const o of orders) if (o.s === G.step) apply(G, o); step(G) } }
// 后端复算：按指令表一口气打完
export function run(L, init, orders) {
  const G = setup(L, init); G.shots = []
  while (!G.over && G.step < MAX_T * 10 + 1) { for (const o of orders) if (o.s === G.step) apply(G, o); step(G); G.shots = [] }
  return result(G)
}
export function result(G) {
  const lost = {}; for (const [k, v] of Object.entries(G.dead.me)) lost[k] = v * (k === 'hero' || k === 'ram' ? 1 : 10)
  return { gong: { ...G.gong }, burnt: G.burnt, lostMen: Object.entries(lost).filter(([k]) => k !== 'hero' && k !== 'ram').reduce((s, [, v]) => s + v, 0), lost, killed: G.dead.them * 10, heroDown: !!G.dead.me.hero, t: G.t, over: G.over, ev: G.ev.slice(-30), towerDown: !!G.towerDown }
}
