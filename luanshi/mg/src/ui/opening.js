// 开场：卷轴旁白 → 出身牌（随机翻开，Demo 只开放太平道）→ 在郡图上选起事地点 → 起名 → 起事。
import { PIXI, sprite, text, rect } from '../px.js'
import { send, config } from '../../../src/api/index.js'
import { inputText } from '../plat.js'
import { C, btn, full, closeLayer, toast, run, tappable, view, paper, scroller } from './kit.js'
import { drawCountyMap, view as mapView, project } from './countymap.js'
import { coverImage, fitText } from './layout.js'

export function openOpening(onDone) {
  const { VW, VH } = view(), O = config()?.origins || []
  const L = full(); L.addChild(coverImage('assets/ui2/bg_hall.webp', VW, VH, { alpha: .35 }))
  const sc = scroller(VW, VH); L.addChild(sc); const content = sc.inner
  const lines = ['光和六年冬，天下大疫，盗贼并起。', '钜鹿张角自称「大贤良师」，以符水治病，十余年间徒众数十万。', '「苍天已死，黄天当立，岁在甲子，天下大吉。」']
  let y = 60
  for (const s of lines) { const t = text(s, { size: 15, color: 0xf3e3bd, wrap: VW - 48, lh: 24 }); t.x = 24; t.y = y; content.addChild(t); y += t.height + 8 }
  const h3 = text('出身牌', { size: 20, color: 0xe3ad2e, bold: true }); h3.x = 24; h3.y = y + 10; content.addChild(h3)
  const sub = text('开局随机发一张出身牌。比赛版只开放「太平道起事」，其余五张写明设计意图。', { size: 12, color: 0xd9c08a, wrap: VW - 48 }); sub.x = 24; sub.y = h3.y + h3.height + 8; content.addChild(sub)
  // 六张牌，3 × 2
  const cw = (VW - 48 - 16) / 3, ch = Math.round(cw * 1.5), gy = sub.y + sub.height + 12, footerH = 48
  O.forEach((o, n) => {
    const c = new PIXI.Container(); c.x = 24 + (n % 3) * (cw + 8); c.y = gy + Math.floor(n / 3) * (ch + 10)
    c.addChild(rect(cw, ch, o.playable ? 0x6a1a10 : 0x2a1a10, { r: 6, line: [o.playable ? 2 : 1, o.playable ? 0xe3ad2e : 0x6a5a40] }))
    const im = coverImage(`assets/ui2/origin_${o.art}.webp`, cw - 8, ch - footerH - 4, { alpha: o.playable ? 1 : .5, r: 3 }); im.x = 4; im.y = 4; c.addChild(im)
    const strip = rect(cw - 8, footerH - 4, 0x24150d); strip.x = 4; strip.y = ch - footerH; c.addChild(strip)
    const t = fitText(text(o.name, { size: 13, color: o.playable ? 0xfff1d0 : 0xd9c8a6, bold: true }), cw - 18); t.x = (cw - t.width) / 2; t.y = ch - footerH + 5; c.addChild(t)
    const tag = fitText(text(o.playable ? '本局翻到' : '本服未开放', { size: 10, color: o.playable ? 0xe3ad2e : 0xb5a482 }), cw - 18); tag.x = (cw - tag.width) / 2; tag.y = ch - 8 - tag.height; c.addChild(tag)
    c.addChild(new PIXI.Graphics().lineStyle(o.playable ? 2 : 1, o.playable ? 0xe3ad2e : 0x8a6a3a).drawRoundedRect(1, 1, cw - 2, ch - 2, 6))
    tappable(c, () => o.playable ? null : toast(o.text)); content.addChild(c)
  })
  const go = btn('下一步：选地方', () => { closeLayer(); openSitePick(onDone) }, { main: true, w: 220, h: 46, size: 17 }); go.x = (VW - go.bw) / 2; go.y = gy + 2 * ch + 10 + 20; content.addChild(go)
  // 评委速览：直接从 ② 开局，十分钟看完升帐、事件场面、攻坞、史书（全链路试玩：正常节奏评委看不到核心玩法）
  const judge = btn('评委速览（10 分钟）', async () => { if (await run(send('auth.login', { name: '评委', origin: 'taiping', site: 'xialu' })) && await run(send('demo.judge', {}))) { closeLayer(); onDone?.() } }, { w: 220, h: 40, size: 14 }); judge.x = (VW - judge.bw) / 2; judge.y = go.y + go.bh + 10; content.addChild(judge)
  const end = rect(1, 24, 0, { alpha: 0 }); end.y = judge.y + judge.bh; content.addChild(end)
}

export function openSitePick(onDone) {
  const { VW, VH } = view(), SS = config()?.startSites || [], cm = config()?.countyMap
  let cur = SS[0]?.key, name = '张牛角'
  const L = full()
  const h3 = text('在哪里起事', { size: 20, color: 0xe3ad2e, bold: true }); h3.x = 20; h3.y = 24; L.addChild(h3)
  const sub = text('南阳郡，神上使张曼成一部。地方一旦定下，城外的山河道路、邻居是谁、官军从哪边来，都跟着定了。', { size: 12, color: 0xd9c08a, wrap: VW - 40 }); sub.x = 20; sub.y = 56; L.addChild(sub)
  const size = Math.min(VW - 40, VH * .38), V = mapView(2.4, [36, 60])
  const mapBox = new PIXI.Container(); mapBox.x = (VW - size) / 2; mapBox.y = sub.y + sub.height + 10; L.addChild(mapBox)
  if (cm) mapBox.addChild(drawCountyMap(cm, V, size))
  mapBox.addChild(new PIXI.Graphics().lineStyle(2, 0x5b3a1e).drawRect(0, 0, size, size))
  const pins = SS.map(s => { const [x, y] = project(s.at, V, size); const p = new PIXI.Container(); p.x = x; p.y = y; const dot = new PIXI.Graphics(); p.addChild(dot); const t = text(s.name, { size: 12, color: C.ink, bold: true }); const tb = rect(t.width + 8, t.height + 2, 0xf0e0be, { r: 2, line: [1, 0x5b3a1e] }); tb.x = -tb.width / 2; tb.y = 10; t.x = -t.width / 2; t.y = 11; p.addChild(tb, t); p._dot = dot; tappable(p, () => pick(s.key)); mapBox.addChild(p); p._k = s.key; return p })
  // 介绍卡
  const cardY = mapBox.y + size + 10, cardH = VH - cardY - 84
  const card = new PIXI.Container(); card.x = 20; card.y = cardY; L.addChild(card)
  function pick(k) {
    cur = k; const s = SS.find(x => x.key === k)
    for (const p of pins) { const on = p._k === k; p._dot.clear().beginFill(on ? 0xb0281c : 0xe3ad2e).lineStyle(2, 0x5b1a0c).drawCircle(0, 0, on ? 9 : 7).endFill() }
    card.removeChildren(); card.addChild(paper(VW - 40, cardH, { r: 6 }))
    const sc = scroller(VW - 64, cardH - 16); sc.x = 12; sc.y = 8; card.addChild(sc)
    const t3 = text('★'.repeat(s.star) + '☆'.repeat(3 - s.star), { size: 13, color: C.red2 }), t1 = fitText(text(s.name, { size: 18, color: C.ink, bold: true }), sc.vw - t3.width - 12), t2 = text(s.near, { size: 11, color: C.dim, wrap: sc.vw })
    t2.y = Math.max(t1.height, t3.height) + 6; t3.x = sc.vw - t3.width; t3.y = (t1.height - t3.height) / 2; sc.inner.addChild(t1, t2, t3)
    let yy = t2.y + t2.height + 8; const para = (s2, color = C.ink) => { const t = text(s2, { size: 13, color, wrap: sc.vw, lh: 20 }); t.y = yy; sc.inner.addChild(t); yy += t.height + 6 }
    para(s.blurb); for (const p of s.pros) para('▲ ' + p, C.good); for (const p of s.cons) para('▼ ' + p, C.bad)
  }
  pick(cur)
  // 起名 + 起事
  const bar = new PIXI.Container(); bar.y = VH - 70; L.addChild(bar)
  const back = btn('返回', () => { closeLayer(); openOpening(onDone) }, { h: 44 }); back.x = 16; bar.addChild(back)
  const nameBox = new PIXI.Container(); nameBox.x = back.bw + 26; const nb = rect(130, 44, 0xf3e6c4, { r: 4, line: [1.5, 0x8a6a3a] }); const nl = text('名号', { size: 10, color: C.dim }); nl.x = 8; nl.y = 3; const nt = text(name, { size: 17, color: C.ink, bold: true }); nt.x = 8; nt.y = 16; nameBox.addChild(nb, nl, nt); bar.addChild(nameBox)
  tappable(nameBox, async () => { const v = await inputText({ value: name, maxLength: 6, title: '你的名号' }); if (v && v.trim()) { name = v.trim().slice(0, 6); nt.text = name } })
  const go = btn('起事', async () => { if (await run(send('auth.login', { name, origin: 'taiping', site: cur }))) { closeLayer(); onDone?.() } }, { main: true, h: 46, size: 18, w: 110 }); go.x = VW - 16 - go.bw; bar.addChild(go)
}
