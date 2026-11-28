// 军帐 · 升帐（会议厅版，玩法呈现设计第十四节；原型 界面效果图/玩法原型/hall.html，用户认可）
// 从主位往下看大堂：谋士坐左、武将坐右，你的案几在最前面。案上四样东西：
// 竹简 = 议题 / 追问，令箭 = 采纳谁，卷宗 = 传证人对质，案面 = 拍案自己定。散会后有人留下说私话，最后是帐中记。
// 规则都在后端（council.open / ask / refute / adopt / overrule，advisor.challenge），这里只管演出和手势。
import { PIXI, sprite, text, rect } from '../px.js'
import { store } from '../../../src/store.js'
import { send } from '../../../src/api/index.js'
import { vibrate } from '../plat.js'
import { btn, closeLayer, toast, run, tappable } from './kit.js'
import { card, para } from './common.js'
import { fitText } from './layout.js'

const T = { xun: -1, opened: false, ended: false, sel: null, debated: new Set() }   // 本旬升帐进度（切页回来接着演）
let S = null
const sleep = ms => new Promise(r => setTimeout(r, ms))
const alive = s => s && s === S && !s.root.destroyed
const TONE = c => c >= 85 ? '十拿九稳' : c >= 70 ? '有七八成' : c >= 55 ? '五五开' : '没多大把握'
const WITNESS = t => t.includes('烽燧') ? '烽燧兵' : t.includes('斥候') ? '斥候' : t.includes('城中') ? '守门什长' : '证人'
function tween(o, to, ms = 400) {
  const from = {}; for (const k in to) from[k] = k === 'scale' ? o.scale.x : o[k]
  return new Promise(res => { const t0 = performance.now(); const f = () => { if (o.destroyed) { PIXI.Ticker.shared.remove(f); return res() } const k = Math.min(1, (performance.now() - t0) / ms), e = 1 - Math.pow(1 - k, 3)
    for (const p in to) { const v = from[p] + (to[p] - from[p]) * e; if (p === 'scale') o.scale.set(v); else o[p] = v } if (k >= 1) { PIXI.Ticker.shared.remove(f); res() } }; PIXI.Ticker.shared.add(f) })
}
function shake(o, amp = 6) { const x0 = o.x; let n = 0; const f = () => { if (o.destroyed) return PIXI.Ticker.shared.remove(f); o.x = x0 + (n % 2 ? -1 : 1) * amp * (1 - n / 8); if (++n > 8) { o.x = x0; PIXI.Ticker.shared.remove(f) } }; PIXI.Ticker.shared.add(f) }

// 座次：底图（1024 × 1536）上的脚底中点与宽度。左三席给谋士，右三席给武将
const SEAT_L = [{ x: 120, y: 1012, w: 330 }, { x: 212, y: 752, w: 232 }, { x: 278, y: 600, w: 162 }]
const SEAT_R = [{ x: 904, y: 1012, w: 330 }, { x: 812, y: 752, w: 232 }, { x: 746, y: 600, w: 162 }]
// 跪坐像：按人物头像编号找；没有专门画的人借相近的一张
const SEATED = { a1: 'shu', a2: 'dizi', a3: 'cheng', a4: 'jijiu', t1: 'zhou', a5: 'toumu' }
const seatImg = (t, wu) => `assets/ui2/seat_${SEATED[t.por] || (wu ? 'toumu' : 'dizi')}.webp`
const isWu = t => t.por ? /^t/.test(t.por) : t.stance === '激进'   // 文武分座看出身，不看这件事上激不激进

export function renderTent(host, w, H) {
  if (store.meta.xunIndex !== T.xun) { T.xun = store.meta.xunIndex; T.opened = false; T.ended = false; T.sel = null; T.debated = new Set() }
  const root = new PIXI.Container(); host.addChild(root)
  const k = Math.max(w / 1024, H / 1536), iw = 1024 * k, ih = 1536 * k, ox = (w - iw) / 2, oy = H - ih
  const P = (x, y) => [ox + x * k, oy + y * k]
  const s = S = { root, w, H, k, P, seats: {}, waiter: null, tool: null }
  root.addChild(rect(w, H, 0x120c08))
  const bg = sprite('assets/ui2/hall_lord_view.webp', { w: iw, ax: 0, ay: 0 }); bg.x = ox; bg.y = oy; root.addChild(bg)
  const m = rect(w, H, 0xffffff); root.addChild(m); root.mask = m
  s.dark = rect(w, H, 0x000000, { alpha: T.opened ? .05 : .6 }); root.addChild(s.dark)
  s.seatL = new PIXI.Container(); s.names = new PIXI.Container(); root.addChild(s.seatL, s.names)
  // 案上四样东西（底图上已经画着：卷宗是砚台那一处）
  s.hots = new PIXI.Container(); root.addChild(s.hots)
  const hot = (x, y, ww, hh, label) => { const c = new PIXI.Container(); const [px, py] = P(x, y); c.x = px; c.y = py; c._w = ww * k; c._h = hh * k
    c._g = new PIXI.Graphics(); c.addChild(c._g); const t = fitText(text(label, { size: 11, color: 0xffe6a8, bold: true, stroke: [0x1c0c06, 3] }), Math.min(w - 20, Math.max(c._w, 100))); t.x = Math.max(8 - px, Math.min(w - 8 - px - t.width, (c._w - t.width) / 2)); t.y = y > 1380 ? (c._h - t.height) / 2 : -t.height - 4; c.addChild(t); c._lb = t
    c.hitArea = new PIXI.Rectangle(0, 0, c._w, c._h); s.hots.addChild(c); c.visible = false; return c }
  s.hScroll = hot(370, 1298, 290, 84, '竹简 · 议题 / 追问')
  s.hArrow = hot(686, 1230, 92, 136, '令箭 · 采纳谁')
  s.hJuan = hot(228, 1318, 110, 64, '卷宗 · 传证人')
  s.hDesk = hot(170, 1395, 470, 90, '拍案 · 我自己定')
  s.hint = text('', { size: 13, color: 0xffe6a8, bold: true, stroke: [0x1c0c06, 3] }); s.hint.y = 8; root.addChild(s.hint)
  s.counts = text('', { size: 11, color: 0xf6e3b4, stroke: [0x1c0c06, 3] }); s.counts.x = 10; s.counts.y = 44; root.addChild(s.counts)
  s.endBtn = btn('散帐', () => endCouncil(s), { h: 30, w: 64, size: 13 }); s.endBtn.x = w - 74; s.endBtn.y = 4; s.endBtn.visible = false; root.addChild(s.endBtn)
  s.rec = recordPlate(w); root.addChild(s.rec)   // 战绩牌「近五报」：中 = 朱点，错 = 墨点
  s.bub = new PIXI.Container(); root.addChild(s.bub)
  s.catcher = rect(w, H, 0xffffff, { alpha: .001 }); s.catcher.eventMode = 'none'; root.addChild(s.catcher)
  s.catcher.on('pointertap', () => { const r = s.waiter; s.waiter = null; s.catcher.eventMode = 'none'; r?.() })
  s.over = new PIXI.Container(); root.addChild(s.over)
  if (!T.opened) drumScreen(s); else resume(s)
  return root
}
function recordPlate(w) {
  const A = store.get('advisor') || {}, rec = (A.record || []).slice(-5), info = A.recordInfo || [], c = new PIXI.Container()
  const pw = 112, ph = 40; c.addChild(rect(pw, ph, 0x2a1a10, { r: 6, alpha: .85, line: [1, 0x8a6a3a] }))
  const t = text('军师近五报', { size: 10, color: 0xd9c08a, bold: true }); t.x = 8; t.y = 3; c.addChild(t)
  const g = new PIXI.Graphics(); for (let i = 0; i < 5; i++) { const r = rec[i], x = 14 + i * 20, y = 28
    if (!r) g.lineStyle(1, 0x8a6a3a).drawCircle(x, y, 5).lineStyle(0)
    else g.beginFill(r === '中' ? 0xc8321e : 0x111111).lineStyle(1, 0xd9c08a, .6).drawCircle(x, y, 6).endFill().lineStyle(0) }
  c.addChild(g); c.x = w - pw - 8; c.y = 40
  const NL = String.fromCharCode(10)
  tappable(c, () => { const lines = info.length ? info.slice(-5).map(r => `第 ${r.xun + 1} 旬 · ${r.ok ? '【中】' : '【错】'}${r.by && r.by !== '无' ? r.by : '军师'}说：${r.said}${r.ok ? '' : `
　实情：${r.truth}`}`) : rec.map((r, i) => `第 ${i + 1} 报：${r === '中' ? '说中了' : '说错了'}`)
    card({ kind: '战绩牌', title: '军师近五报', body: (lines.length ? lines.join(NL) : '还没有汇报可查。') + NL + NL + '朱点 = 说中，墨点 = 说错。按事后核实的真相记，不是他自己说的。', vertical: true, buttons: [btn('知道了', closeLayer, { main: true, h: 38 })] }) })
  return c
}
function glow(c, on) { c._g.clear(); c.visible = c.visible || on; if (on) c._g.lineStyle(2, 0xffd27a, .95).beginFill(0xffd27a, .08).drawRoundedRect(0, 0, c._w, c._h, 6).endFill() }
function hotsOff(s) { for (const h of [s.hScroll, s.hArrow, s.hJuan, s.hDesk]) { glow(h, false); h.visible = false; h.removeAllListeners() } }
function hint(s, t) { s.hint.text = t; const w = s.w - s.endBtn.bw - 30; fitText(s.hint, w, { size: 13 }); s.hint.x = 10 + (w - s.hint.width) / 2; s.hint.y = (36 - s.hint.height) / 2 }
function waitTap(s) { return new Promise(r => { s.waiter = r; s.catcher.eventMode = 'static' }) }
function counts(s) { const K = store.get('council'); s.counts.text = K && K.matters.length ? `追问 ${K.asks} · 对质 ${K.refutes}` : '' }

// ---------- 座次 ----------
function seatsOf(K) {
  if (K?.seats?.length) return K.seats
  const R = store.get('talent')?.roster || [], a = R.find(t => t.post === 'advisor') || R[0]
  return a ? [a] : []
}
function layoutSeats(s, list) {
  s.seatL.removeChildren(); s.names.removeChildren(); s.seats = {}
  const L = list.filter(t => !isWu(t)).slice(0, 3), Rr = list.filter(t => isWu(t)).slice(0, 3)
  // 一边坐不下就挪到另一边
  while (L.length < 3 && Rr.length > 3) L.push(Rr.pop())
  const put = (t, pos, right) => {
    const c = new PIXI.Container(), [px, py] = s.P(pos.x, pos.y), ww = pos.w * s.k
    const im = sprite(seatImg(t, right), { w: ww, ax: .5, ay: 1, flip: right }); c.addChild(im)
    const nt = fitText(text(t.name, { size: 10, color: 0xfff1d0, bold: true }), 110), nb = rect(nt.width + 12, nt.height + 6, 0x1c120c, { r: 3, alpha: .85, line: [1, 0x8a6a3a] }); nb.x = -nb.width / 2; nb.y = 2; nt.x = -nt.width / 2; nt.y = 5; const tag = new PIXI.Container(); tag.addChild(nb, nt); tag.x = Math.max(nb.width / 2 + 4, Math.min(s.w - nb.width / 2 - 4, px)); tag.y = py; s.names.addChild(tag)   // 名牌单独一层，不被前排挡住
    c.x = px; c.y = py; c._t = t; c._pos = { x: px, y: py, h: ww * 1.16, right }
    s.seatL.addChildAt(c, 0); s.seats[t.id] = c
    tappable(c, () => onSeat(s, t), { press: false }); tappable(tag, () => onSeat(s, t), { press: false })
  }
  L.forEach((t, i) => put(t, SEAT_L[i], false)); Rr.forEach((t, i) => put(t, SEAT_R[i], true))
}
function focus(s, id) { for (const k in s.seats) { const c = s.seats[k]; c.children[0].tint = !id || k === id ? 0xffffff : 0x8a7a68; tween(c, { scale: k === id ? 1.05 : 1 }, 220) } }
const head = (s, id) => s.seats[id]?._pos

// ---------- 气泡 ----------
async function say(s, who, str, { id = null, whisper = false, lord = false, keep = false } = {}) {
  if (!alive(s)) return
  if (!keep) s.bub.removeChildren()
  const maxW = Math.min(240, s.w - 40)
  const meas = text(str, { size: whisper ? 14 : 15, wrap: maxW - 22, lh: 21 }), bw = Math.min(maxW, meas.width + 22), bh = meas.height + 30; meas.destroy()
  const t = text('', { size: whisper ? 14 : 15, color: lord ? 0xfbe7b0 : 0x24140a, wrap: maxW - 22, lh: 21 })
  const c = new PIXI.Container()
  c.addChild(rect(bw, bh, lord ? 0x6a130d : whisper ? 0xd9cfb8 : 0xf0e2bf, { r: 9, line: [1.5, lord ? 0xd9b25a : 0x5a3a1a] }))
  const nt = fitText(text(who, { size: 10, color: 0xf6e3b4, bold: true }), bw - 26), nb = rect(nt.width + 10, nt.height + 4, lord ? 0x2a1208 : 0x7a1a12, { r: 2 }); nb.x = 8; nb.y = -nb.height / 2; nt.x = 13; nt.y = nb.y + 2; c.addChild(nb, nt)
  t.x = 11; t.y = 9; c.addChild(t)
  const h = id && head(s, id)
  if (lord || !h) { c.x = (s.w - bw) / 2; c.y = s.H * .62 }
  else { c.x = h.right ? Math.max(6, h.x - bw + 14) : Math.min(s.w - bw - 6, h.x - 14); c.y = Math.max(44, h.y - h.h - bh + 10) }
  c.alpha = 0; s.bub.addChild(c); tween(c, { alpha: 1 }, 150)
  let skip = false; s.waiter = () => { skip = true }; s.catcher.eventMode = 'static'
  for (const ch of str) { if (skip || !alive(s)) break; t.text += ch; await sleep('，。！？…'.includes(ch) ? 100 : 26) }
  t.text = str
  const more = text('▼', { size: 9, color: 0x8a6a3a }); more.x = bw - 14; more.y = bh - 14; c.addChild(more)
  await waitTap(s); if (!more.destroyed) more.visible = false
}
const clearBub = s => s.bub.removeChildren()

// ---------- 擂鼓入座 ----------
function drumScreen(s) {
  const c = new PIXI.Container(); c.x = s.w / 2; c.y = s.H * .4; s.over.addChild(c)
  const g = new PIXI.Graphics(); g.beginFill(0x4a0d08).lineStyle(3, 0xb8862f).drawCircle(0, 0, 56).endFill(); g.beginFill(0xe7cf9a).drawCircle(0, 0, 38).endFill(); c.addChild(g)
  const t = text('升帐', { size: 24, color: 0x6a130d, bold: true }); t.x = -t.width / 2; t.y = -t.height / 2; c.addChild(t)
  const sub = text(`第 ${store.meta.xunInNode ?? ''} 旬 · 击鼓聚将`, { size: 13, color: 0xf1d79a, bold: true }); sub.x = -sub.width / 2; sub.y = 68; c.addChild(sub)
  let a = 0; const pulse = () => { if (c.destroyed) return PIXI.Ticker.shared.remove(pulse); a += .05; c.scale.set(1 + Math.sin(a) * .03) }; PIXI.Ticker.shared.add(pulse)
  tappable(c, async () => {
    c.eventMode = 'none'
    for (let i = 0; i < 3; i++) { vibrate?.(); c.scale.set(.9); await sleep(120); c.scale.set(1); await sleep(240) }
    const env = await run(send('council.open', {})); if (!env || !alive(s)) { c.eventMode = 'static'; return }
    T.opened = true; c.destroy({ children: true })
    tween(s.dark, { alpha: .05 }, 800)
    const K = store.get('council') || env.data.council
    layoutSeats(s, seatsOf(K))
    s.names.alpha = 0; for (const x of Object.values(s.seats)) { x.alpha = 0; tween(x, { alpha: 1 }, 500); await sleep(160) } tween(s.names, { alpha: 1 }, 300)
    begin(s)
  })
}
function resume(s) { const K = store.get('council'); if (!T.ended) layoutSeats(s, seatsOf(K)); begin(s) }
async function begin(s) {
  const K = store.get('council'); counts(s)
  if (T.ended) return afterScreen(s)
  s.endBtn.visible = true
  if (!K || !K.matters.length) return soloReport(s)
  const open = K.matters.filter(m => !m.done)
  if (!open.length) return endCouncil(s)
  if (T.sel && open.some(m => m.id === T.sel)) return debate(s, open.find(m => m.id === T.sel))
  pickTopic(s, open)
}
// ---------- 没有议题：当值军师一人汇报（积累期、各方没动静） ----------
async function soloReport(s) {
  const A = store.get('advisor'), r = A?.report, t = seatsOf(null)[0]; if (!t) { hint(s, '帐里还没有谋士'); return }
  if (!s.seats[t.id]) layoutSeats(s, [t])
  focus(s, t.id)
  if (!r) return say(s, t.name, '主公，眼下没什么要报的。', { id: t.id })
  await say(s, t.name, r.situation, { id: t.id }); await say(s, t.name, r.suggestion, { id: t.id })
  await say(s, t.name, `${r.prediction}——${r.label ? '把握' + r.label : ''}`, { id: t.id })
  if (!alive(s)) return
  clearBub(s); focus(s, null)
  if (A.challengesLeft > 0) { hint(s, '信不过他，拿起竹简再点他：这话从哪来的？'); s.hScroll.visible = true; glow(s.hScroll, true); tappable(s.hScroll, () => { s.tool = 'soloAsk'; hint(s, '点军师') }) }
  else hint(s, '本旬追问用完了')
}
// ---------- 议题：点竹简，抽一件来议 ----------
function pickTopic(s, open) {
  clearBub(s); focus(s, null); hotsOff(s)
  s.hScroll.visible = true; glow(s.hScroll, true); hint(s, '点案上的竹简：今天议什么')
  tappable(s.hScroll, () => {
    hotsOff(s); hint(s, '挑一件')
    const box = new PIXI.Container(); s.over.addChild(box)
    const cw = Math.min(300, s.w - 40); let y = s.H * .3
    const head = text('今日要议', { size: 16, color: 0xf6e3b4, bold: true }); head.x = (s.w - head.width) / 2; head.y = y - 28; box.addChild(head)
    for (const m of open) {
      const c = new PIXI.Container()
      const t1 = text(m.title, { size: 15, color: 0x3a1d0c, bold: true, wrap: cw - 24 }); t1.x = 12; t1.y = 8; const t2 = text(`${m.actor} · ${m.inXun <= 0 ? '这一旬就到' : m.inXun + ' 旬后到'}`, { size: 11, color: 0x6a4a2a, wrap: cw - 24 }); t2.x = 12; t2.y = t1.y + t1.height + 4; const bh = t2.y + t2.height + 8; c.addChild(rect(cw, bh, 0xe6cf98, { r: 4, line: [1.5, 0x6b4a22] }), t1, t2)
      c.x = (s.w - cw) / 2; c.y = y; y += bh + 8; box.addChild(c)
      tappable(c, async () => { T.sel = m.id; box.destroy({ children: true }); await say(s, '主公', `${m.title}。${m.actor}${m.inXun <= 0 ? '这一旬就到' : `，${m.inXun} 旬后到`}。诸位怎么看？`, { lord: true }); debate(s, m) })
    }
  })
}
// ---------- 各抒己见，互相驳 ----------
async function debate(s, m) {
  hotsOff(s)
  if (!T.debated.has(m.id)) {
    for (const cl of m.claims) { if (!alive(s)) return; focus(s, cl.talentId); await say(s, cl.name, `${cl.reason}依我看——${cl.label}！${TONE(cl.confidence)}。`, { id: cl.talentId }) }
    for (const r of m.rebut || []) { const c = m.claims.find(q => q.name === r.by); if (c && s.seats[c.talentId]) { shake(s.seats[c.talentId], 4); vibrate?.() } focus(s, c?.talentId); await say(s, r.by, r.text, { id: c?.talentId }) }
    T.debated.add(m.id)
  }
  if (alive(s)) decide(s, m)
}
function decide(s, m) {
  clearBub(s); focus(s, null); counts(s); hotsOff(s)
  const K = store.get('council')
  for (const h of [s.hScroll, s.hArrow, s.hJuan, s.hDesk]) { h.visible = true; glow(h, true) }
  s.hScroll.alpha = K.asks > 0 ? 1 : .4; s.hJuan.alpha = K.refutes > 0 && K.evidence.length ? 1 : .4
  hint(s, '拿起一样东西，再点人')
  const pick = (h, tool, msg) => tappable(h, () => { for (const x of [s.hScroll, s.hArrow, s.hJuan, s.hDesk]) glow(x, x === h); s.tool = { kind: tool, m }; hint(s, msg) })
  pick(s.hArrow, 'adopt', '令箭在手：点你要采纳的人')
  pick(s.hScroll, 'ask', K.asks > 0 ? '点一个人：这话从哪来的？' : '追问用完了')
  tappable(s.hJuan, () => { const K2 = store.get('council'); if (!K2.evidence.length) return toast('卷宗里还没有证据：派斥候、建烽燧，或者留意城里的异样'); if (K2.refutes <= 0) return toast('本次对质用完了'); pickWitness(s, m) })
  tappable(s.hDesk, () => slam(s, m))
  s.tool = null
}
async function onSeat(s, t) {
  const tool = s.tool; if (s.waiter) return
  if (!tool) return toast('先拿起案上的竹简、令箭或卷宗，再点人')
  if (tool === 'soloAsk') return soloAsk(s, t)
  const m = tool.m, cl = m.claims.find(c => c.talentId === t.id)
  if (!cl) return toast(`${t.name}对这件事没开口`)
  s.tool = null; hotsOff(s)
  if (tool.kind === 'adopt') {
    const env = await run(send('council.adopt', { matterId: m.id, claimId: cl.id })); if (!alive(s)) return
    if (!env) return decide(s, m)
    focus(s, t.id); await say(s, t.name, isWu(t) ? '末将领命！' : '属下这就去办。', { id: t.id })
    const o = m.claims.find(c => c.talentId !== t.id && c.key !== cl.key)
    if (o) { focus(s, o.talentId); await say(s, o.name, '……主公既已定了，属下无话。', { id: o.talentId }) }
    T.sel = null; return next(s)
  }
  if (tool.kind === 'ask') {
    if (store.get('council').asks <= 0) { toast('追问用完了'); return decide(s, m) }
    focus(s, t.id); await say(s, '主公', `${t.name}，这话从哪听来的？`, { lord: true })
    const env = await run(send('council.ask', { claimId: cl.id })); if (!env || !alive(s)) return
    await say(s, t.name, (env.data.line || '').replace(/[「」]/g, ''), { id: t.id })
    return decide(s, store.get('council').matters.find(x => x.id === m.id))
  }
  if (tool.kind === 'refute') {
    const env = await run(send('council.refute', { claimId: cl.id, evidenceId: tool.ev.id })); if (!env || !alive(s)) return
    if (env.data.hit) { shake(s.seats[t.id], 7); vibrate?.() }
    focus(s, t.id); await say(s, t.name, env.data.line, { id: t.id })
    return decide(s, store.get('council').matters.find(x => x.id === m.id))
  }
}
async function soloAsk(s, t) {
  s.tool = null; hotsOff(s)
  await say(s, '主公', '你说的可是实情？', { lord: true })
  const env = await run(send('advisor.challenge', { line: '你说的可是实情？' })); if (!env || !alive(s)) return
  if (env.data.caught) shake(s.seats[t.id], 6)
  await say(s, t.name, env.data.reply, { id: t.id }); globalThis.__guide?.('challenge')
  clearBub(s); hint(s, '散帐，或者下一旬再议')
}
function pickWitness(s, m) {
  const K = store.get('council')
  card({ kind: '传证人', title: '传谁进帐？', vertical: true,
    buttons: K.evidence.map(e => btn(`${WITNESS(e.title)}：${e.text}`, async () => {
      closeLayer(); if (!alive(s)) return; hotsOff(s)
      await say(s, WITNESS(e.title), `禀主公：${e.text}`)
      s.tool = { kind: 'refute', m, ev: e }; hint(s, '点你要对质的人')
    }, { w: s.w - 64, h: 40, size: 12 })) })
}
function slam(s, m) {
  card({ kind: '拍案', title: '不听他们的，你定', body: '在座各人心里会不舒服（忠诚 −2），你的威望会涨。', vertical: true,
    buttons: m.responses.map(r => btn(`${r.label}：${r.effect}`, async () => {
      closeLayer(); if (!alive(s)) return
      const env = await run(send('council.overrule', { matterId: m.id, key: r.key })); if (!env || !alive(s)) return
      vibrate?.(); hotsOff(s); const fl = rect(s.w, s.H, 0xffffff, { alpha: .6 }); s.root.addChild(fl); tween(fl, { alpha: 0 }, 300).then(() => fl.destroy())
      shake(s.root, 8); for (const c of Object.values(s.seats)) shake(c, 3)
      await say(s, '主公', `此事我定了：${r.label}。再有异议者，与此案同！`, { lord: true })
      T.sel = null; next(s)
    }, { w: s.w - 64, h: 42, size: 12 })) })
}
function next(s) { const K = store.get('council'), open = K.matters.filter(x => !x.done); counts(s); if (open.length) return pickTopic(s, open); endCouncil(s) }
// ---------- 散会：有人留下，挪到跟前说私话 ----------
async function endCouncil(s) {
  if (!alive(s) || s.ending) return; s.ending = true
  const K = store.get('council'); T.ended = true; s.endBtn.visible = false; s.tool = null
  clearBub(s); hotsOff(s); hint(s, '散帐')
  s.names.removeChildren(); for (const c of Object.values(s.seats)) { tween(c, { alpha: 0 }, 400); await sleep(150) }
  await tween(s.dark, { alpha: .35 }, 600)
  const W = K?.whisper
  if (W && alive(s)) {
    const t = { id: W.talentId, name: W.name, por: W.por }, right = isWu(t), pos = right ? SEAT_R[0] : SEAT_L[0]
    s.seatL.removeChildren(); s.seats = {}
    const c = new PIXI.Container(), [px, py] = s.P(pos.x, pos.y), ww = pos.w * s.k
    c.addChild(sprite(seatImg(t, right), { w: ww, ax: .5, ay: 1, flip: right })); c.x = px; c.y = py; c._pos = { x: px, y: py, h: ww * 1.16, right }; c.alpha = 0; s.seatL.addChild(c); s.seats[t.id] = c
    await tween(c, { alpha: 1 }, 500); hint(s, '有人没走')
    await say(s, W.name, '主公……有句话，堂上不便说。', { id: t.id, whisper: true })
    await say(s, W.name, W.text, { id: t.id, whisper: true })
    await say(s, '主公', '……知道了。', { lord: true })
    if (alive(s)) await tween(c, { alpha: 0 }, 400)
  }
  s.ending = false; if (alive(s)) afterScreen(s, true)
}
function afterScreen(s, show = false) {
  clearBub(s); s.seatL.removeChildren(); s.names.removeChildren(); s.dark.alpha = .35; hotsOff(s); hint(s, '本旬已散帐 · 下一旬再升帐')
  const b = btn('帐中记', () => logCard(), { main: true, h: 40 }); b.x = s.w / 2 - b.bw / 2; b.y = s.H * .4; s.over.addChild(b)
  if (show) logCard()
}
function logCard() {
  const K = store.get('council'), lines = (K?.log || []).filter(l => l.q).map(l => `${l.q}${l.a ? '——' + l.a : ''}`)
  if (K?.whisper) lines.push(`散帐后，${K.whisper.name}留下：${K.whisper.text}`)
  // 帐里议定了出兵压服豪强：直接从帐中记出兵攻坞（会议厅与攻坞连起来）
  const goFan = (K?.matters || []).some(m => ['offer', 'report'].includes(m.kind) && m.adoptedKey === 'force'), fan = (store.get('world')?.sites || []).find(s => s.kind === 'wubao')
  const bs = [btn('合上', closeLayer, { main: !goFan, h: 38 })]
  if (goFan && fan) bs.unshift(btn(`依议出兵：攻${fan.name}`, () => { closeLayer(); globalThis.__pickRoute?.(fan) }, { main: true, h: 38 }))
  card({ kind: '帐中记', title: `第 ${store.meta.xunInNode ?? ''} 旬升帐`, extra: [para(lines.length ? lines.map(x => '·' + x).join('\n') : '这一旬帐里没议什么事。', 300, { size: 13, lh: 20 })], buttons: bs, vertical: goFan })
}
