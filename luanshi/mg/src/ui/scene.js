// 事件场面（策划案补充/事件场面_2026-11-28.md）：事件在事发地点演出来。
// 人群从城外走到城门口（或粥棚、官仓、大户门口、道堂）；底下是在场的人，点头像听说法、点问题追问；
// 点人群里的人「走近看」（每场面 3 次，后端揭开真相）；看出来的东西会解锁新办法；拍板后人群照决定动起来。
import { PIXI, sprite, text, rect, frameTex } from '../px.js'
import { store } from '../../../src/store.js'
import { send } from '../../../src/api/index.js'
import { vibrate } from '../plat.js'
import { btn, closeLayer, toast, run, tappable, paper, C } from './kit.js'
import { card, para, medal, chip } from './common.js'
import * as Cw from '../world/core.js'

const OUT = { n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] }
// 事发地点：返回 { at:[i,j] 人群停的地方, from 人群从哪来, into 收下时往哪走 }
function placeOf(kind, L, S) {
  const plot = keys => S.plots.find(p => keys.includes(p.key) && p.state === 'built')
  const front = p => [p.i + p.size / 2, p.j + p.size + 1.2]
  const gate = (L.gates || []).find(g => g.dir === 's') || (L.gates || [])[0]
  if (kind === 'gate' && gate) { const o = OUT[gate.dir] || [0, 1]; return { at: [gate.i + o[0] * 4.6, gate.j + o[1] * 4.6], from: [gate.i + o[0] * 8, gate.j + o[1] * 8], into: [gate.i - o[0] * 4, gate.j - o[1] * 4] } }
  if (kind === 'manor') { const w = (L.wards || []).find(x => !x.fabricOnly) || (L.wards || [])[0]; if (w) { const g = Cw.wardGate(w, L), c = [g.i + .5, g.j + 2.2]; return { at: c, from: [c[0] + 4, c[1] + 6], into: [w.i + w.w / 2, w.j + w.h / 2] } } }
  const p = kind === 'porridge' ? plot(['porridge', 'shelter', 'granary']) : kind === 'granary' ? plot(['granary', 'fuku']) : kind === 'tan' ? plot(['tan', 'chapel', 'jingtang']) : null
  const c = p ? front(p) : [L.camera.i, L.camera.j]
  return { at: c, from: [c[0] + 4, c[1] + 6], into: p ? [p.i + p.size / 2, p.j + p.size / 2] : c }   // 人群从附近的街上走过来
}

export function openScene({ world, VW, VH, host, ev, onDone }) {
  const sc = ev.scene, L = world.layout(), S = store.get('stronghold'); if (!sc || !L || !S) return null
  globalThis.__sceneOn = true
  const root = new PIXI.Container(); host.addChild(root)
  const P = placeOf(sc.place, L, S), figs = [], rnd = (k => () => (k = (k * 16807) % 2147483647) / 2147483647)(ev.id.split('').reduce((a, c) => a + c.charCodeAt(0), 7))
  let seen = { ...sc.seen }, probes = sc.probes, ended = false, who = null
  world.focus(P.at[0], P.at[1] - 1, .78)

  // ---------- 人群 ----------
  const N = sc.figures.length, list = N === 1 ? [...sc.figures, { look: 'follower', escort: 1 }, { look: 'follower', escort: 2 }] : sc.figures   // 单个人的场面配两个押着他的兵
  list.forEach((f, idx) => {
    const a = f.escort ? (f.escort === 1 ? 0 : Math.PI) : (idx / N) * Math.PI * 2 + rnd(), rr = f.escort ? .7 : N === 1 ? 0 : .7 + rnd() * (N > 6 ? 1.7 : 1)
    let k2 = rr; const wet = (i, j) => (L.terrain[Math.floor(j)] || '')[Math.floor(i)] === 'w'; while (k2 > .2 && wet(P.at[0] + Math.cos(a) * k2, P.at[1] + Math.sin(a) * k2 * .8)) k2 -= .3   // 别站进水里
    const to = [P.at[0] + Math.cos(a) * k2, P.at[1] + Math.sin(a) * k2 * .8], from = [P.from[0] + (rnd() - .5) * 3, P.from[1] + (rnd() - .5) * 3]
    const c = new PIXI.Container(); c.zIndex = 0; world.objs.addChild(c)
    const sp = new PIXI.Sprite(PIXI.Texture.EMPTY); sp.anchor.set(.5, 41 / 42); sp.scale.set(60 / 128); c.addChild(sp)   // 帧是 128 像素见方
    const tag = new PIXI.Container(); tag.y = -66; c.addChild(tag)
    figs.push({ idx, escort: !!f.escort, look: f.look, x: from[0], y: from[1], to, c, sp, tag, delay: idx * .12 + rnd() * .3, wait: 0 })
  })
  const label = (F, s, grey) => { F.tag.removeChildren(); const t = text(s.label, { size: 12, color: 0xfff1d0, bold: true }), bad = /病|细作|冒充|郡府|带头|冒领|眼线|县尉|内奸/.test(s.label), g = rect(t.width + 12, 20, grey ? 0x5b4a3a : bad ? 0xa32b1f : 0x3a5a2a, { r: 10, alpha: .92 }); g.x = -g.width / 2; t.x = -t.width / 2; t.y = 2; F.tag.addChild(g, t) }
  sc.figures.forEach((f, k) => { if (f.tag && !seen[k] && figs[k]) label(figs[k], { label: f.tag }, true) })
  for (const [k, s] of Object.entries(seen)) if (figs[k] && !sc.spots) label(figs[k], s)

  // ---------- 屏幕层 ----------
  const top = new PIXI.Container(); root.addChild(top)
  top.addChild(rect(VW, 78, 0x1c120c, { alpha: .84 }))
  const tt = text(`${ev.kind === 'major' ? '大事件' : '事件'} · ${ev.title}`, { size: 15, color: 0xf6e3b4, bold: true }); tt.x = 10; tt.y = 6; top.addChild(tt)
  const tm = text((ev.time || '').split(',').pop(), { size: 11, color: 0xbfa77a }); tm.x = Math.min(VW - tm.width - 10, tt.x + tt.width + 8); tm.y = 10; top.addChild(tm)
  const bd = text(ev.body, { size: 12, color: 0xd9c08a, wrap: VW - 20, lh: 17 }); bd.x = 10; bd.y = 28; top.addChild(bd)
  const pr = text('', { size: 12, color: 0xffd27a, bold: true, stroke: [0x1c0c06, 3] }); pr.x = 10; pr.y = 84; root.addChild(pr)
  const setPr = () => { pr.text = sc.spots ? `还能查 ${probes} 处` : `还能走近看 ${probes} 个人 · 点人群里的人` }; setPr()

  const panelH = 214, panel = new PIXI.Container(); panel.y = VH - panelH; root.addChild(panel)
  panel.addChild(rect(VW, panelH, 0x1c120c, { alpha: .9 }))
  const bub = new PIXI.Container(); root.addChild(bub)
  const castRow = new PIXI.Container(); castRow.x = 10; castRow.y = 8; panel.addChild(castRow)
  const asks = new PIXI.Container(); asks.x = 10; asks.y = 82; panel.addChild(asks)
  const say = (c, str) => {
    bub.removeChildren(); const w = VW - 24, t = text(str, { size: 14, color: 0x24140a, wrap: w - 22, lh: 20 }), h = t.height + 20
    const g = rect(w, h, 0xf0e2bf, { r: 9, line: [1.5, 0x5a3a1a] }); bub.addChild(g); t.x = 11; t.y = 12; bub.addChild(t)
    const nt = text(c ? `${c.role} · ${c.name}` : '主公', { size: 10, color: 0xf6e3b4, bold: true }), nb = rect(nt.width + 10, 15, c ? 0x7a1a12 : 0x2a1208, { r: 2 }); nb.x = 8; nb.y = -8; nt.x = 13; nt.y = -7.5; bub.addChild(nb, nt)
    bub.x = 12; bub.y = VH - panelH - h - 10
  }
  const drawCast = () => {
    castRow.removeChildren(); const cw = (VW - 20) / sc.cast.length
    sc.cast.forEach((c, k) => { const b = new PIXI.Container(); b.x = k * cw
      const m = medal({ por: c.por, name: c.name }, 50); m.x = (cw - 50) / 2; b.addChild(m)
      if (who === c.id) b.addChildAt(new PIXI.Graphics().lineStyle(2, 0xffd27a).drawRoundedRect(4, -3, cw - 8, 74, 8), 0)
      const n = text(c.role, { size: 11, color: who === c.id ? 0xffd27a : 0xf6e3b4, bold: true }); n.x = (cw - n.width) / 2; n.y = 52; b.addChild(n)
      tappable(b, () => { who = c.id; drawCast(); say(c, c.say); drawAsks(c) }, { press: false }); castRow.addChild(b) })
  }
  const drawAsks = c => {
    asks.removeChildren(); let x = 0, y = 0
    const put = n => { if (x + n.width > VW - 20) { x = 0; y += 34 } n.x = x; n.y = y; asks.addChild(n); x += n.width + 6 }
    if (sc.spots) sc.spots.forEach((s, k) => put(chip(seen[k] ? `${s}：${seen[k].label}` : `🔍 ${s}`, () => doProbe(k), { on: !!seen[k], size: 12 })))
    if (c) for (const [q, a] of c.asks || []) put(chip(q, () => { say(null, q); setTimeout(() => !ended && say(c, a), 700) }, { size: 12 }))
  }
  drawCast(); drawAsks(null)
  const bDec = btn('定夺', () => decideSheet(), { main: true, h: 38, w: 110 }); bDec.x = VW - 120; bDec.y = panelH - 48; panel.addChild(bDec)
  const bLater = btn('稍后', () => finish(null), { h: 34, w: 70 }); bLater.x = 10; bLater.y = panelH - 46; panel.addChild(bLater)
  say(sc.cast[0], sc.cast[0].say); who = sc.cast[0].id; drawCast(); drawAsks(sc.cast[0])

  // ---------- 走近看 ----------
  async function doProbe(idx) {
    if (ended) return
    if (seen[idx]) return say(null, seen[idx].text)
    if (probes <= 0) return toast('看不过来了，该拍板了')
    const env = await run(send('event.probe', { instanceId: ev.id, idx })); if (!env || root.destroyed) return
    const s = env.data; seen[idx] = s; probes--; setPr(); vibrate?.()
    if (!sc.spots && figs[idx]) label(figs[idx], s)
    say({ role: '你走近一看', name: s.label }, s.text); drawAsks(sc.cast.find(c => c.id === who))
  }
  world.hooks.onGround = (i, j) => {
    if (ended || sc.spots) return true
    let best = null, d0 = 1.1; for (const F of figs.filter(x => !x.escort)) { const d = Math.hypot(F.x - i, F.y - j + .35); if (d < d0) { d0 = d; best = F } }
    if (best) doProbe(best.idx); return true
  }

  // ---------- 拍板 ----------
  function decideSheet() {
    const E = store.get('events')?.pending?.find(x => x.id === ev.id) || ev, ex = E.scene?.extra || []
    const W = VW - 64, opt = (label, sub, on, dis, why, n) => { const c = new PIXI.Container(), t = text(label, { size: 14, color: C.ink, bold: true, wrap: W - 20 }), s2 = text(dis ? `🔒 ${why}` : sub, { size: 11, color: dis ? 0x9a8a6a : C.dim, wrap: W - 20 }), h = t.height + s2.height + 18
      c.addChild(rect(W, h, on ? 0xf6e0b0 : 0xf3e6c4, { r: 6, line: [1.5, on ? C.red2 : 0x8a6a3a] })); t.x = 10; t.y = 7; s2.x = 10; s2.y = t.height + 10; c.addChild(t, s2); c.bw = W; c.bh = h; if (dis) c.alpha = .55
      return tappable(c, () => { if (dis) return toast(why); closeLayer(); choose(n, label) }) }
    const list = [...E.options.map((o, n) => opt(o.label + (n === E.advisorPick ? '  〔军师建议〕' : ''), o.text || o.icons?.map(i => i.k).join(' ') || '', n === E.advisorPick, false, '', n)),
      ...ex.map(x => opt('★ ' + x.label, x.text, false, !x.ok, x.why === '还没看出来' ? '要先看出来（走近看 / 查一查）才有这个办法' : x.why, x.option))]
    card({ kind: '定夺', title: ev.title, extra: [para(`你看过 ${Object.keys(seen).length} 处。带★的办法要先看出来才能用；有些后果几旬后才显现。`, W, { size: 12, color: C.dim }), ...list], vertical: true, buttons: [btn('再看看', closeLayer, { h: 36 })] })
  }
  async function choose(n, label) {
    const env = await run(send('event.decide', { instanceId: ev.id, option: n }), `已决定：${label.replace('  〔军师建议〕', '').replace('★ ', '')}`); if (!env || root.destroyed) return
    globalThis.__guide?.('event'); ended = true; world.hooks.onGround = null
    const away = /送走|不纳|赶|弹压|放回|不动|推辞|闭门/.test(label), inn = /收|发|放粥|入道|按户|造册/.test(label)
    for (const F of figs) { F.to = away ? [P.from[0] + (rnd() - .5) * 4, P.from[1] + (rnd() - .5) * 4] : inn ? [P.into[0] + (rnd() - .5) * 2, P.into[1] + (rnd() - .5) * 2] : F.to; F.delay = rnd() * .8; F.wait = 0 }
    say(null, away ? '……就这么定了。' : inn ? '开门，让他们进来。' : '就这么办。'); setTimeout(() => finish(true), 3200)
  }
  function finish(done) { cleanup(); onDone?.(done) }

  // ---------- 每帧：人走路 ----------
  let clock = 0
  const loop = () => {
    if (root.destroyed) return PIXI.Ticker.shared.remove(loop)
    const dt = Math.min(.12, PIXI.Ticker.shared.deltaMS / 1000); clock += dt
    for (const F of figs) {
      if (F.delay > 0) { F.delay -= dt; F.c.visible = F.delay < 1 }
      const dx = F.to[0] - F.x, dy = F.to[1] - F.y, d = Math.hypot(dx, dy), moving = F.delay <= 0 && d > .05
      if (moving) { const v = Math.min(d, 2 * dt); F.x += dx / d * v; F.y += dy / d * v; F.di = dx; F.dj = dy }
      const sx = (F.di || 0) - (F.dj || 0), sy = (F.di || 0) + (F.dj || 0)
      const src = `assets/people/${F.look}_${sy >= 0 ? (sx < 0 ? 'walk' : 'walkR') : (sx < 0 ? 'back' : 'backR')}_strip.webp`, fr = moving ? Math.floor(clock / .15 + F.idx) % 4 : 1
      const t = frameTex(src, fr * 128, 0, 128, 128); if (t) F.sp.texture = t
      const p = Cw.toW(F.x, F.y); F.c.x = p.x; F.c.y = p.y; F.c.zIndex = p.y + (F.tag.children.length ? 300 : 0)   // 看过的人提到前面，标签不被棚子挡住
      if (F.c.parent !== world.objs && world.ready()) world.objs.addChild(F.c)   // 换版图时地图层会清空，人要挂回去
    }
  }
  PIXI.Ticker.shared.add(loop)
  function cleanup() { PIXI.Ticker.shared.remove(loop); world.hooks.onGround = null; globalThis.__sceneOn = false; for (const F of figs) F.c.destroy({ children: true }); root.destroy({ children: true }) }
  globalThis.__scene = { probe: doProbe, figs: () => figs.map(F => ({ idx: F.idx, x: F.x, y: F.y })), decide: (n, l = '') => choose(n, l), sheet: decideSheet }
  return { root, close: () => finish(null) }
}
