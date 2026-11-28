// 攻坞（战斗设计_攻入版图）：在对方的版图上布兵、用计，兵自己去打；打完把指令表交给后端复算结算。
// 画面就是城池那套地图引擎：双方的兵是地图里的小人，被毁的墙段、建筑从地图上拿掉，换成废墟。
import { PIXI, sprite, text, rect } from '../px.js'
import { store } from '../../../src/store.js'
import { send } from '../../../src/api/index.js'
import { vibrate } from '../plat.js'
import { btn, closeLayer, toast, run, tappable } from './kit.js'
import { card, para } from './common.js'
import { fitText } from './layout.js'
import * as C from '../world/core.js'
import * as B from '../battle/siege_sim.js'

const WALLK = new Set(['wall', 'gatetower', 'wardgate', 'cornertower'])
let GONG = [['gate', '破门'], ['cang', '夺仓'], ['zhu', '擒主']]

export function openSiege({ world, VW, VH, host, onDone }) {
  const sg = store.get('siege'); if (!sg) return null
  GONG = sg.siteId === 'changshe' ? [['gate', '破门'], ['cang', '夺仓'], ['zhu', '斩将']] : [['gate', '破门'], ['cang', '夺仓'], ['zhu', '擒主']]
  const CS = sg.siteId === 'changshe'
  const root = new PIXI.Container(); host.addChild(root)
  let G = null, orders = [], running = false, speed = 1, acc = 0, sel = null, plan = null, ended = false
  const sprites = new Map(), ruins = new Map(), fires = new Map(), shots = [], campFire = []
  let zoneG = null, fx = null, flag = null

  // ---------- 上方：标题、时间、三功、风 ----------
  const top = new PIXI.Container(); root.addChild(top)
  top.addChild(rect(VW, 64, 0x1c120c, { alpha: .82 }))
  const title = fitText(text(`攻${sg.name} · ${B.ROUTES[sg.route].n}`, { size: 14, color: 0xf6e3b4, bold: true }), VW - 100); title.x = 10; title.y = 8; top.addChild(title)
  const timer = text('', { size: 14, color: 0xffd27a, bold: true }); timer.y = 8; top.addChild(timer)
  const gongs = GONG.map(([k, n], i) => { const c = new PIXI.Container(); const g = rect(46, 20, 0x3a2414, { r: 10, line: [1, 0x8a6a3a] }), t = text(n, { size: 11, color: 0xbfa77a, bold: true }); t.x = 23 - t.width / 2; t.y = 3; c.addChild(g, t); c.x = 10 + i * 52; c.y = 36; c._g = g; c._t = t; top.addChild(c); return c })
  const wind = fitText(text(`${sg.windSaid.who}说：${sg.windSaid.wind}`, { size: 11, color: 0xd9c08a }), VW - 286); wind.x = 170; wind.y = 40; top.addChild(wind)
  const spd = btn('×1', () => { speed = speed === 1 ? 2 : 1; spd.children.find(c => c instanceof PIXI.Text).text = '×' + speed }, { h: 26, w: 44, size: 12 }); spd.x = VW - 108; spd.y = 34; top.addChild(spd)
  const gold = btn('鸣金', () => { if (!running) return finish('retreat'); orders.push({ s: G.step, kind: 'retreat' }) }, { h: 26, w: 52, size: 12 }); gold.x = VW - 60; gold.y = 34; top.addChild(gold)
  const logBox = new PIXI.Container(); logBox.x = 8; logBox.y = 88; root.addChild(logBox)
  const hint = text('', { size: 13, color: 0xffe6a8, bold: true, stroke: [0x1c0c06, 3], wrap: VW - 40, align: 'center' }); hint.y = VH - 196; root.addChild(hint)
  const setHint = s => { hint.text = s; hint.x = (VW - hint.width) / 2 }

  // ---------- 下方：兵牌、计谋 ----------
  const bar = new PIXI.Container(); bar.y = VH - 168; root.addChild(bar)
  bar.addChild(rect(VW, 168, 0x1c120c, { alpha: .88 }))
  const cards = new PIXI.Container(); cards.x = 8; cards.y = 8; bar.addChild(cards)
  const plans = new PIXI.Container(); plans.x = 8; plans.y = 118; bar.addChild(plans)
  const ICON = { daozhong: 'unit_1', daodun: 'unit_2', maoji: 'unit_3', gong: 'unit_4', hero: 'unit_7' }
  function drawCards() {
    cards.removeChildren(); const list = (G?.deck || sg.deck), cw = Math.min(70, (VW - 16) / list.length - 4)
    list.forEach((c, i) => { const n = c.n, b = new PIXI.Container(); b.x = i * (cw + 4)
      b.addChild(rect(cw, 100, sel === c.k ? 0x6a130d : 0x3a2414, { r: 6, line: [sel === c.k ? 2 : 1, sel === c.k ? 0xffd27a : 0x8a6a3a] }))
      if (ICON[c.k]) { const im = sprite(`assets/units/${ICON[c.k]}.webp`, { h: 56, ax: .5, ay: 1 }); im.x = cw / 2; im.y = 62; b.addChild(im) } else { const g = ram(); g.x = cw / 2; g.y = 52; b.addChild(g) }
      const t = fitText(text(c.name, { size: 11, color: 0xf6e3b4, bold: true }), cw - 12); t.x = (cw - t.width) / 2; t.y = 64; b.addChild(t)
      const m = fitText(text(c.k === 'hero' || c.k === 'ram' ? (n ? '可出' : '已出') : `${n} 队`, { size: 10, color: n ? 0xffd27a : 0x7a6a5a }), cw - 12); m.x = (cw - m.width) / 2; m.y = 82; b.addChild(m)
      b.alpha = n ? 1 : .45; tappable(b, () => { if (!n || ended) return; sel = sel === c.k ? null : c.k; plan = null; drawCards(); drawPlans(); setHint(sel ? '点红框里的地面放兵（一次一队 50 人）' : '') }, { press: false }); cards.addChild(b) })
  }
  function drawPlans() {
    plans.removeChildren(); let x = 0
    for (const k of sg.plans) { const P = B.PLANS[k], used = G?.used[k], name = k === 'charge' && sg.hero ? `${sg.hero.name}冲阵` : P.n
      const b = btn(name, () => {
        if (used || ended) return
        if (!running) return toast('先放兵，开打以后才能用计')
        if (P.tap) { plan = plan === k ? null : k; sel = null; drawCards(); drawPlans(); return setHint(plan ? (k === 'fire' ? '点要放火的地方（周围的建筑都会烧）' : '点插旗的地方：部曲会往那边调') : '') }
        orders.push({ s: G.step, kind: 'plan', k }); vibrate?.() }, { h: 34, size: 12, main: plan === k, dis: used })
      if (used) b.alpha = .4
      b.x = x; plans.addChild(b); x += b.bw + 6 }
    plans.scale.set(Math.min(1, (VW - 16) / Math.max(1, x - 6)))   // 计多了就缩一点，不出屏
  }
  drawCards(); drawPlans()

  // ---------- 一键布兵（军师推荐阵）：不会布兵也能打出结果 ----------
  function autoDeploy() {
    if (!G || running || ended) return
    const tg = G.ents.find(e => e.alive && e.type === 'gate') || G.ents.find(e => e.alive && e.type === 'sgate') || G.ents.find(e => e.alive && e.type === 'hall'), [tx, ty] = tg ? B.centerOf(tg) : [26, 22]
    const [a, b, c, d] = G.zone, cells = []
    for (let j = b; j <= d; j++) for (let i = a; i <= c; i++) if (B.canDeploy(G, i + .5, j + .5)) cells.push([i + .5, j + .5, Math.hypot(i + .5 - tx, j + .5 - ty)])
    cells.sort((p, q) => p[2] - q[2])
    const taken = [], pick = () => { for (const p of cells) if (taken.every(q => Math.hypot(p[0] - q[0], p[1] - q[1]) >= 1.6)) { taken.push(p); return p } return null }
    const ORDER = [['ram', 0], ['daodun', 0], ['maoji', 0], ['daozhong', 0], ['hero', 0], ['gong', 1]]
    let n = 0
    for (const [k, far] of ORDER) { const cd = G.deck.find(x => x.k === k); if (!cd) continue
      for (let m = 0; m < cd.n; m++) { const p = far ? pickMid() : pick(false); if (!p) break; orders.push({ s: G.step, kind: 'deploy', k, i: Math.round(p[0] * 100) / 100, j: Math.round(p[1] * 100) / 100 }); n++ } }
    function pickMid() { const L = cells.slice(Math.floor(cells.length * .25)); for (const p of L) if (taken.every(q => Math.hypot(p[0] - q[0], p[1] - q[1]) >= 1.6)) { taken.push(p); return p } return null }
    if (!n) return toast('布兵区里没有空地')
    if (CS && G.camp === 'grass' && sg.plans.includes('move')) orders.push({ s: G.step, kind: 'plan', k: 'move' })
    running = true; sel = null; autoB.visible = false; vibrate?.()
    const hasRam = G.deck.some(x => x.k === 'ram' && x.n > 0)
    setHint(CS && G.camp === 'grass' ? '军师布好了阵，先把营挪到了水边。打起来以后再看时机用计。' : hasRam ? '军师布好了阵：冲车、刀盾在前，弓手在后。打起来以后看时机用计。' : '军师布好了阵：刀盾、矛戟在前，弓手在后。打起来以后看时机用计。')
  }
  const autoB = btn('军师布兵（一键）', autoDeploy, { h: 36, size: 13, main: true }); autoB.x = VW - autoB.bw - 10; autoB.y = VH - 168 - 46; root.addChild(autoB)

  // ---------- 开打前：军情 ----------
  const R0 = B.ROUTES[sg.route]
  card({ kind: '临阵', title: `攻${sg.name}`, vertical: true, extra: [para([
    CS ? R0.text : `你从${R0.n}来。${R0.text}`,
    CS ? `你的营是「${sg.camp === 'water' ? '靠水扎营' : sg.camp === 'far' ? '离大营远扎' : '依草结营'}」。${sg.camp === 'grass' ? '草营最怕火：开打一阵后官军可能出城放火，可以先「移营避火」。' : ''}` : sg.alert ? '坞里已经知道你来了：墙上满员，吊桥拉起。' : '坞里还没察觉，墙上只有一半人。',
    `${sg.windSaid.wind === '无风' ? `${sg.windSaid.who}说今日无风` : `${sg.windSaid.who}说今日刮${sg.windSaid.wind}`}（火攻要顺风；他说的不一定准）。`,
    CS ? '三功：破城门、夺下两座官仓、斩官军大将（县寺里的皇甫嵩帐）。三功都成，史书在这里拐个弯。' : '三功：破东门、夺下两座仓、擒住坞主。打到一半可以鸣金，保住兵。'].join('\n'), VW - 64, { size: 13, lh: 20 })],
    buttons: [...(sg.hero ? [['gate', '破门'], ['zhu', CS ? '斩将' : '擒主']].map(([g, n]) => btn(`让${sg.hero.name}立军令状：${n}`, async () => { if (await run(send('siege.pledge', { goal: g }), `${sg.hero.name}立下军令状：${n}`)) { closeLayer(); pledge.text = `军令状：${sg.hero.name} · ${n}` } }, { h: 36, size: 12, w: VW - 64 })) : []), btn('不立，开始布兵', closeLayer, { main: true, h: 40 })] })
  const pledge = text('', { size: 12, color: 0xff9a7a, bold: true, stroke: [0x1c0c06, 3] }); pledge.x = 10; pledge.y = 68; root.addChild(pledge)

  // ---------- 地图里的东西 ----------
  function ram() { const g = new PIXI.Graphics(); g.beginFill(0x5a3a1e).drawRect(-16, -16, 32, 12).endFill().beginFill(0x8a6a3a).drawRect(-20, -22, 40, 6).endFill().beginFill(0x2a1a0f).drawCircle(-10, -3, 4).drawCircle(10, -3, 4).endFill(); return g }
  function unitSprite(u) {
    const c = new PIXI.Container(), T = B.UT[u.k], me = u.side === 'me'
    const sh = new PIXI.Graphics(); sh.beginFill(me ? 0xf0be28 : 0x5082d2, .55).drawEllipse(0, 0, u.k === 'hero' ? 24 : 16, u.k === 'hero' ? 12 : 8).endFill(); c.addChild(sh)
    if (u.k === 'ram') c.addChild(ram())
    else { const h = u.k === 'hero' ? 104 : u.k === 'qi' ? 86 : 76, im = sprite(`assets/units/${T.spr}.webp`, { h, ax: .5, ay: 1, flip: !me }); im.y = 2; if (!me) im.tint = u.k === 'qi' ? 0xc8d4ff : 0xd8e0f0; c.addChild(im); c._im = im
      if (!me) { const f = new PIXI.Graphics(); f.beginFill(0x2f4f78).drawRect(0, 0, 11, 8).endFill(); f.x = 6; f.y = -h - 2; c.addChild(f) } }
    const hp = new PIXI.Graphics(); hp.y = u.k === 'hero' ? -112 : -84; c.addChild(hp); c._hp = hp
    if (u.k === 'hero') { const t = text(u.name || '将', { size: 11, color: 0xfff1d0, bold: true, stroke: [0x2a1608, 3] }); t.x = -t.width / 2; t.y = -130; c.addChild(t) }
    world.objs.addChild(c); return c
  }
  function syncWorld() {
    // 单位
    const live = new Set()
    for (const u of G.units) { live.add(u.id); let c = sprites.get(u.id); if (!c) { c = unitSprite(u); sprites.set(u.id, c) }
      const p = C.toW(u.x, u.y); c.x = p.x; c.y = p.y - (u.wall ? 34 : 0); c.zIndex = p.y + (u.wall ? 30 : 2); c.alpha = u.hp > 0 ? 1 : .35
      if (c._im) { const f = (u.face || (u.side === 'me' ? -1 : 1)) < 0; c._im.scale.x = Math.abs(c._im.scale.x) * (f ? -1 : 1); c._im.rotation = u.atk ? Math.sin(G.t * 18 + u.id) * .06 : 0 }
      c._hp.clear(); if (u.hp > 0 && u.hp < u.max) { c._hp.beginFill(0, .55).drawRect(-12, 0, 24, 4).endFill().beginFill(u.side === 'me' ? 0xe8c050 : 0x6f9ad0).drawRect(-12, 0, 24 * u.hp / u.max, 4).endFill() } }
    for (const [id, c] of sprites) if (!live.has(id)) { c.destroy({ children: true }); sprites.delete(id) }
    // 被毁的、着火的
    for (const e of G.ents) {
      const [cx, cy] = B.centerOf(e), p = C.toW(cx, cy)
      if (!e.alive && !ruins.has(e.id)) { const big = e.cells.length > 4, s = sprite(`assets/kit/${e.by === 'fire' ? 'burn_ground' : 'fab_ruin'}.webp`, { w: big ? 150 : 70 }); s.x = p.x; s.y = p.y + 10; s.zIndex = p.y - 20; world.objs.addChild(s); ruins.set(e.id, s); dust(p) }
      const burning = e.alive && e.burn > 0
      if (burning && !fires.has(e.id)) { const s = sprite('assets/kit/burn_fire.webp', { w: e.cells.length > 4 ? 120 : 60 }); s.x = p.x; s.y = p.y; s.zIndex = p.y + 40; world.objs.addChild(s); fires.set(e.id, s) }
      if (!burning && fires.has(e.id)) { fires.get(e.id).destroy(); fires.delete(e.id) }
      const f = fires.get(e.id); if (f) f.scale.y = Math.abs(f.scale.y) * (1 + Math.sin(G.t * 9 + e.id) * .002)
    }
    // 箭
    for (const s of G.shots) shots.push({ a: C.toW(s[0], s[1]), b: C.toW(s[3], s[4]), h: s[2] * 40, t: 0 })
    fx.clear(); fx.lineStyle(2, 0x2a1a0a, .9)
    for (const a of shots) { const k = a.t, x = a.a.x + (a.b.x - a.a.x) * k, y = a.a.y - a.h + (a.b.y - a.a.y + a.h) * k - Math.sin(k * Math.PI) * 30, dx = (a.b.x - a.a.x) * .05, dy = (a.b.y - a.a.y) * .05; fx.moveTo(x, y); fx.lineTo(x - dx, y - dy - 2) }
    // 草营起火
    if (G.fire > 0 && !campFire.length) { const [a, b, c, d] = G.zone; for (let j = b; j <= d; j += 3) for (let i = a; i <= c; i += 3) { const p = C.toW(i + .5, j + .5), s = sprite('assets/kit/burn_fire.webp', { w: 90 }); s.x = p.x; s.y = p.y; s.zIndex = p.y + 20; world.objs.addChild(s); campFire.push(s) } }
    if (G.fire <= 0 && campFire.length) { for (const s of campFire) s.destroy(); campFire.length = 0 }
    // 佯攻的旗
    if (G.feint && !flag) { const p = C.toW(...G.feint.at); flag = new PIXI.Graphics(); flag.beginFill(0x3a2414).drawRect(-1.5, -70, 3, 70).endFill().beginFill(0xc03020).moveTo(2, -70).lineTo(40, -60).lineTo(2, -48).endFill(); flag.x = p.x; flag.y = p.y; flag.zIndex = p.y; world.objs.addChild(flag) }
    if (!G.feint && flag) { flag.destroy(); flag = null }
  }
  const dusts = []
  function dust(p) { const s = sprite('assets/kit/smoke.webp', { w: 90, alpha: .8 }); s.x = p.x; s.y = p.y; s.zIndex = p.y + 50; world.objs.addChild(s); dusts.push({ s, t: 0 }); vibrate?.() }
  function drawZone() {
    zoneG?.destroy(); zoneG = new PIXI.Graphics(); zoneG.zIndex = -1e9
    const [a, b, c, d] = G.zone, P = [[a, b], [c + 1, b], [c + 1, d + 1], [a, d + 1]].map(([i, j]) => C.toW(i, j))
    zoneG.beginFill(0x78c8ff, .08).lineStyle(4, 0xdc3c28, .85); zoneG.moveTo(P[0].x, P[0].y); for (const q of P.slice(1)) zoneG.lineTo(q.x, q.y); zoneG.closePath(); zoneG.endFill()
    world.objs.addChild(zoneG)
  }

  // ---------- 输入：放兵、用计 ----------
  world.hooks.onGround = (i, j) => {
    if (!G || ended) return true
    if (plan) { orders.push({ s: G.step, kind: 'plan', k: plan, i: Math.round(i * 100) / 100, j: Math.round(j * 100) / 100 }); plan = null; setHint(''); vibrate?.(); return true }
    if (!sel) { setHint('先在下面选一队兵'); return true }
    if (!B.canDeploy(G, i, j)) { toast('只能放在红框里的空地上'); return true }
    orders.push({ s: G.step, kind: 'deploy', k: sel, i: Math.round(i * 100) / 100, j: Math.round(j * 100) / 100 }); vibrate?.()
    if (!running) { running = true; setHint(''); autoB.visible = false }
    return true
  }

  // ---------- 每帧 ----------
  let lastEv = 0
  const loop = () => {
    if (root.destroyed) return PIXI.Ticker.shared.remove(loop)
    const L = world.layout()
    if (!G) { if (!L || L.key !== 'wubao' || !world.ready()) return
      G = B.setup(L, { route: sg.route, deck: sg.deck, seed: sg.seed, hero: sg.hero, spy: sg.spy, camp: sg.camp })
      fx = new PIXI.Graphics(); fx.zIndex = 1e9; world.objs.addChild(fx)
      drawZone(); const [a, b, c, d] = G.zone; world.focus(sg.route === 'road' || sg.route === 'changshe' ? 39 : sg.route === 'forest' ? 27 : 12, sg.route === 'road' || sg.route === 'changshe' ? 25 : sg.route === 'forest' ? 11 : 15, .32)
      world.setHide(sp => { const it = sp._it; if (sp._pid) { const e = G.ents.find(x => x.pid === sp._pid); return !!e && !e.alive }
        if (!it || !WALLK.has(it.k)) return false
        return G.ents.some(e => !e.alive && (e.type === 'wall' || e.type === 'corner' || e.type === 'gate' || e.type === 'sgate') && e.cells.some(([i, j]) => Math.abs(i + .5 - it.i) < 1.1 && Math.abs(j + .5 - it.j) < 1.1)) })
      drawCards(); drawPlans() }
    const dt = Math.min(.5, PIXI.Ticker.shared.deltaMS / 1000)   // 按真实经过时间推进（低帧率也不变慢），一帧最多补半秒
    if (running && !ended) { acc += dt * speed; const want = Math.min(B.MAX_T * 10 + 1, G.step + Math.floor(acc * 10)); acc -= (want - G.step) / 10; B.tick(G, orders, want) }
    else G.shots = []
    for (const a of shots) a.t += dt * 3 * speed; for (let k = shots.length - 1; k >= 0; k--) if (shots[k].t >= 1) shots.splice(k, 1)
    for (const d of dusts) { d.t += dt; d.s.alpha = Math.max(0, .8 - d.t * .6); d.s.y -= dt * 12 } for (let k = dusts.length - 1; k >= 0; k--) if (dusts[k].t > 1.4) { dusts[k].s.destroy(); dusts.splice(k, 1) }
    syncWorld()
    timer.text = `⏱ ${Math.max(0, Math.ceil(B.MAX_T - G.t))}`; timer.x = VW - timer.width - 12
    GONG.forEach(([k], i) => { const on = k === 'cang' ? G.gong.cang >= 2 : G.gong[k], half = k === 'cang' && G.gong.cang === 1; const c = gongs[i]; c._g.tint = on ? 0xffd27a : half ? 0xd9a050 : 0xffffff; c._t.style.fill = on ? 0x4a1a0a : 0xbfa77a })
    if (G.ev.length !== lastEv) { lastEv = G.ev.length; logBox.removeChildren(); let ly = 0; G.ev.slice(-3).forEach(e => { const t = text(e.text, { size: 12, color: e.kind === 'good' ? 0xffe08a : e.kind === 'warn' ? 0xff9a7a : 0xf6e3b4, bold: true, stroke: [0x1c0c06, 3], wrap: VW - 24, lh: 17 }); t.y = ly; ly += t.height + 2; logBox.addChild(t) }); drawCards(); drawPlans() }
    if (G.over && !ended) finish(G.over)
  }
  PIXI.Ticker.shared.add(loop)

  // ---------- 收兵：交给后端复算 ----------
  async function finish(why) {
    ended = true; setHint(why === 'all' ? '三功俱全！' : why === 'time' ? '天色晚了，收兵。' : why === 'wiped' ? '兵打光了。' : '鸣金收兵。')
    await new Promise(r => setTimeout(r, 1200))
    globalThis.__holdNotices = true   // 战报出来之前先压住其他通知，免得叠在一起（全链路试玩发现）
    const env = await run(send('siege.finish', { orders }))
    const res = env?.data?.result
    cleanup(); onDone?.(); const done = () => {}   // 先把攻坞状态收回来，战报卡只是展示：卡被别的弹窗挤掉、或被关掉，都不会把导航锁死（全链路试玩发现）
    if (!res) { globalThis.__holdNotices = false; return done() }
    const mine = B.result(G), agree = JSON.stringify(mine.gong) === JSON.stringify(res.gong)
    const L2 = [`三功：${GONG.map(([k, n]) => (k === 'cang' ? res.gong.cang >= 2 : res.gong[k]) ? `【${n}】` : `〔${n}未成〕`).join(' ')}`,
      `折兵 ${res.lost} 人（一半是伤兵，两旬后归队）；杀伤樊家 ${res.killed} 人。${res.heroDown ? `${sg.hero?.name || '将领'}负伤。` : ''}`,
      res.loot.grain || res.loot.coin ? `缴获：${[res.loot.grain && `粮 ${res.loot.grain}`, res.loot.coin && `钱 ${res.loot.coin}`, res.loot.iron && `铁 ${res.loot.iron}`].filter(Boolean).join('、')}。` : '什么也没缴到。',
      res.pledgeLine || '',
      res.burnt ? `烧了 ${res.burnt} 座仓，粮没了；郡里会说你残暴。` : '',
      CS ? (res.gong.zhu ? '斩了官军大将，长社城里乱了。' : '官军大将还在。') : res.gong.zhu ? '樊家家主被擒。樊家从此恨你入骨，郡里的豪强也会掂量你。' : '樊家这次记下你了。',
      agree ? '' : '（后端复算与画面略有出入，以后端为准）'].filter(Boolean)
    card({ kind: '战报', title: CS ? (res.gong.zhu ? '长社城下斩将' : res.gong.gate ? '杀进了长社城' : '长社城下受挫') : res.gong.zhu ? '樊家坞破了' : res.gong.gate ? '打进了坞门' : '没能破坞', vertical: true, extra: [para(L2.join('\n'), VW - 64, { size: 13, lh: 20 })], onClose: () => { globalThis.__holdNotices = false }, buttons: [btn('收兵回城', () => { closeLayer(); done() }, { main: true, h: 40 })] })
  }
  function cleanup() {
    PIXI.Ticker.shared.remove(loop); world.hooks.onGround = null; world.setHide(null)
    for (const c of sprites.values()) c.destroy({ children: true }); for (const s of [...ruins.values(), ...fires.values()]) s.destroy(); for (const d of dusts) d.s.destroy()
    zoneG?.destroy(); fx?.destroy(); flag?.destroy(); for (const s of campFire) s.destroy(); root.destroy({ children: true })
  }
  globalThis.__siege = { G: () => G, orders, deploy: (k, i, j) => { sel = k; return world.hooks.onGround(i, j) }, plan: (k, i, j) => { if (B.PLANS[k].tap) { plan = k; return world.hooks.onGround(i, j) } orders.push({ s: G.step, kind: 'plan', k }) }, speed: v => { speed = v }, auto: autoDeploy }
  return { root, abort: async () => { await send('siege.abort', {}); cleanup() } }
}
