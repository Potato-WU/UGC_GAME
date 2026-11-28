// 常驻层：顶栏（头像、资源、政令、时间条、两个仪表）、悬浮按钮（道坛、军师、待办、全城、升帐）、底栏五个场所。
import { PIXI, sprite, text, rect } from '../px.js'
import { store } from '../../../src/store.js'
import { left, fmt } from '../../../src/time.js'
import { C, nf, n1, tappable, icon } from './kit.js'
import { fitText } from './layout.js'

export function createHud(VW, VH, safe, H) {
  const root = new PIXI.Container(), top = safe.top + 6
  // 顶部底色
  const shade = new PIXI.Graphics(); shade.beginFill(0x1c120c, .55).drawRect(0, 0, VW, top + 80).endFill(); root.addChild(shade)
  // 头像
  const face = new PIXI.Container(); face.x = 8; face.y = top
  const ring = sprite('assets/ui2/ring.webp', { w: 66, ax: 0, ay: 0 }); const por = sprite('assets/ui/por_lord.webp', { w: 50, ax: .5, ay: .5 }); por.x = 33; por.y = 33
  const pm = new PIXI.Graphics().beginFill(0xffffff).drawCircle(33, 33, 25).endFill(); por.mask = pm; face.addChild(pm, por, ring)
  tappable(face, () => H.onLord?.()); root.addChild(face)
  // 阵营徽记（成品审核：时间条旁的阵营与位阶，点开直达郡图 · 阵营）
  const camp = new PIXI.Container(); camp.x = 50; camp.y = top - 2; const campG = new PIXI.Graphics(), campT = text('', { size: 11, color: 0xfff1d0, bold: true }); camp.addChild(campG, campT); tappable(camp, () => H.onCamp?.()); root.addChild(camp)
  const nameBox = new PIXI.Container(); nameBox.x = 76; nameBox.y = top + 2; root.addChild(nameBox)
  const nameT = text('', { size: 14, color: 0xf6e3b4, bold: true }), rankT = text('', { size: 11, color: 0xd9c08a }); rankT.y = 21; nameBox.addChild(nameT, rankT)   // 名字区只有 66 宽：名字截四字，位阶不带威望
  // 资源三项
  const resBox = new PIXI.Container(); resBox.y = top + 2; root.addChild(resBox)
  const RES = [['grain', 'grain'], ['coin', 'coin'], ['followers', 'followers']].map(([k, ic], n) => {
    const c = new PIXI.Container(), w = 78; c.x = VW - 8 - (3 - n) * (w + 4)
    c.addChild(rect(w, 26, 0x2a1a10, { r: 6, alpha: .85, line: [1, 0xb8904a] })); const i = icon(ic, 18); i.x = 4; i.y = 4; c.addChild(i)
    const t = text('0', { size: 13, color: 0xfff1d0, bold: true }); t.x = 26; t.y = 5; c.addChild(t); resBox.addChild(c); c._t = t; c._k = k
    tappable(c, () => H.onRes?.()); return c
  })
  // 第二行：政令、时间、道心、追剿
  const row2 = new PIXI.Container(); row2.y = top + 46; root.addChild(row2)
  const pol = new PIXI.Container(); pol.x = 8; tappable(pol, () => H.onGauge?.('policy')); pol.addChild(rect(58, 24, 0x8a2a1a, { r: 12, line: [1, 0xe3c27a] })); const polT = text('', { size: 12, color: 0xfff1d0, bold: true }); polT.x = 8; polT.y = 4; pol.addChild(polT); row2.addChild(pol)
  const time = new PIXI.Container(); time.x = 72; const tw = VW - 72 - 12 - 2 * 74; time.addChild(rect(tw, 32, 0x6a1a10, { r: 4, line: [1, 0xc9a35a] })); const nodeT = text('', { size: 11, color: 0xfff1d0, bold: true }), timeT = text('', { size: 10, color: 0xf6e3b4, lh: 12 }); time.addChild(nodeT, timeT); row2.addChild(time)
  tappable(time, () => H.onTime?.())
  pol.y = 4
  const gauge = (x, label, col, onTap) => { const g = new PIXI.Container(); g.x = x; g.addChild(rect(70, 32, 0x2a1a10, { r: 4, alpha: .85, line: [1, 0x8a6a3a] })); const t = text('', { size: 11, color: 0xfff1d0, bold: true }); t.x = 6; t.y = 4; g.addChild(t); const bar = rect(58, 4, col, { r: 2 }); bar.x = 6; bar.y = 24; g.addChild(rect(58, 4, 0x000000, { r: 2, alpha: .4 })).x = 6; g.children[g.children.length - 1].y = 24; g.addChild(bar); g._t = t; g._bar = bar; g._label = label; tappable(g, onTap); row2.addChild(g); return g }
  const gDao = gauge(VW - 8 - 148, '道心', 0xe8b730, () => H.onGauge?.('dao')), gHunt = gauge(VW - 8 - 74, '追剿', 0xd2543a, () => H.onGauge?.('hunt'))
  // 悬浮：道坛、全城、军师、待办
  const altar = new PIXI.Container(); altar.x = VW - 60; altar.y = top + 82; const ai = sprite('assets/ui/icon_dao.webp', { w: 48, ax: 0, ay: 0 }); altar.addChild(ai); const al = text('道坛', { size: 11, color: 0xfff1d0, bold: true }); const alb = rect(44, 18, 0x8a2a1a, { r: 3 }); alb.x = 2; alb.y = 50; al.x = 24 - al.width / 2; al.y = 51; altar.addChild(alb, al); tappable(altar, () => H.onSect?.()); root.addChild(altar)
  const mapB = new PIXI.Container(); mapB.x = 10; mapB.y = top + 86; mapB.addChild(rect(60, 30, 0x3a2414, { r: 15, alpha: .9, line: [1.5, 0xc9a35a] })); const mapT = text('全城', { size: 14, color: 0xf6e3b4, bold: true }); mapT.x = 30 - mapT.width / 2; mapT.y = 6; mapB.addChild(mapT); tappable(mapB, () => H.onMap?.()); root.addChild(mapB)
  const hall = new PIXI.Container(); hall.x = 10; hall.y = top + 124; hall.addChild(rect(60, 30, 0x6a1a10, { r: 15, alpha: .92, line: [1.5, 0xe3c27a] })); const hallT = text('升帐', { size: 14, color: 0xfff1d0, bold: true }); hallT.x = 30 - hallT.width / 2; hallT.y = 6; hall.addChild(hallT); tappable(hall, () => H.onCouncil?.()); root.addChild(hall)
  const navH = 72 + safe.bottom
  // 在别人的版图里（演示：进坞看看）：顶上一条提示 + 回城按钮
  const visit = new PIXI.Container(); visit.x = 8; visit.y = top + 80; visit.visible = false; root.addChild(visit)
  { const bg = rect(VW - 16, 40, 0x3a1a10, { r: 6, alpha: .92, line: [1.5, 0xe3c27a] }); const t = text('樊家坞 · 豪强樊氏的坞堡', { size: 14, color: 0xf6e3b4, bold: true }); t.x = 12; t.y = 10
    const back = new PIXI.Container(); back.addChild(rect(112, 28, 0x8a2a1a, { r: 14, line: [1, 0xe3c27a] })); const bt2 = text('回到我的县城', { size: 13, color: 0xfff1d0, bold: true }); bt2.x = 56 - bt2.width / 2; bt2.y = 5; back.addChild(bt2); back.x = VW - 16 - 120; back.y = 6
    tappable(back, () => H.onLeave?.()); visit.addChild(bg, t, back) }
  const adv = new PIXI.Container(); adv.x = 8; adv.y = VH - navH - 70; const ar = new PIXI.Graphics().beginFill(0x3a2414).lineStyle(2, 0xc9a35a).drawCircle(30, 30, 29).endFill(); const ap = sprite('assets/ui/por_adviser.webp', { w: 54, ax: .5, ay: .5 }); ap.x = 30; ap.y = 30; const am = new PIXI.Graphics().beginFill(0xffffff).drawCircle(30, 30, 27).endFill(); ap.mask = am; adv.addChild(ar, am, ap)
  const say = new PIXI.Container(); say.x = 66; say.y = 12; adv.addChild(say); tappable(adv, () => H.onAdviser?.()); root.addChild(adv)
  const todo = new PIXI.Container(); todo.x = VW - 70; todo.y = VH - navH - 80; todo.addChild(sprite('assets/ui/icon_todo.webp', { w: 62, ax: 0, ay: 0 })); const badge = new PIXI.Container(); badge.x = 46; const bg = new PIXI.Graphics().beginFill(0xc0301e).lineStyle(1.5, 0xfff1d0).drawCircle(10, 10, 10).endFill(); const bt = text('0', { size: 12, color: 0xffffff, bold: true }); badge.addChild(bg, bt); todo.addChild(badge); tappable(todo, () => H.onTodo?.()); root.addChild(todo)
  // 底栏
  const nav = new PIXI.Container(); nav.y = VH - navH; root.addChild(nav)
  nav.addChild(rect(VW, navH, 0x2a1810)); const navLine = rect(VW, 3, 0x8a2a1a); nav.addChild(navLine)
  // 底栏按场所分（玩法呈现设计第九、十三节）：城池 / 军帐 / 郡图 / 名册 / 史书
  const TABS = [['城池', 'nav_base'], ['军帐', 'nav_tent'], ['郡图', 'nav_world'], ['名册', 'nav_talent'], ['史书', 'nav_chronicle']]
  const bw = (VW - 12) / 5, tabs = TABS.map(([name, img], n) => {
    const c = new PIXI.Container(); c.x = 6 + n * bw; c.y = 6
    const bgOn = rect(bw - 4, 62, 0x8a2a1a, { r: 6, line: [1.5, 0xe3c27a] }), bgOff = rect(bw - 4, 62, 0x4a2e1a, { r: 6, line: [1, 0x7a5a30] })
    const im = sprite(`assets/ui2/${img}.webp`, { h: 38, ax: .5, ay: 0 }); im.x = (bw - 4) / 2; im.y = 2
    const t = text(name, { size: 13, color: 0xf6e3b4, bold: true }); t.x = (bw - 4 - t.width) / 2; t.y = 40
    const dot = new PIXI.Graphics().beginFill(0xd23a2a).lineStyle(1, 0xfff1d0).drawCircle(0, 0, 5).endFill(); dot.x = bw - 14; dot.y = 8; dot.visible = false
    c.addChild(bgOff, bgOn, im, t, dot); c._on = bgOn; c._dot = dot; tappable(c, () => H.onTab?.(name)); nav.addChild(c); return c
  })
  let cur = '城池', sayText = ''
  function setTab(name) { cur = name; tabs.forEach((c, n) => { c._on.visible = TABS[n][0] === name }); for (const f of [altar, mapB, adv, todo, hall]) f.visible = name === '城池' }
  setTab('城池')
  function update() {
    const P = store.get('player'), m = store.meta; if (!P || store.get('siege') || globalThis.__sceneOn) { root.visible = false; return } root.visible = true   // 攻坞时整屏让给战场
    nameT.text = P.name; rankT.text = P.phase === 'accum' ? '乡帅' : P.rank
    fitText(nameT, RES[0].x - nameBox.x - 8, { size: 14 }); fitText(rankT, RES[0].x - nameBox.x - 8, { size: 11 })
    for (const c of RES) { c._t.text = nf(P.res[c._k]); fitText(c._t, 78 - 26 - 6, { size: 13 }); c._t.y = (26 - c._t.height) / 2 }
    const blink = Math.floor(Date.now() / 400) % 2   // 粮只够两旬以内：粮那一格变红闪
    RES[0].children[0].tint = (P.grainXun ?? 9) <= 2 ? (blink ? 0xff6a50 : 0xffffff) : 0xffffff; RES[0]._t.style.fill = (P.grainXun ?? 9) <= 2 ? 0xffb0a0 : 0xfff1d0
    const cg = P.flags?.campGov || P.flags?.confessed, cl = P.phase === 'accum' ? (P.flags?.confessed ? '官' : '隐') : cg ? '官' : '黄'
    if (campT.text !== cl) { campT.text = cl; campG.clear().beginFill(cl === '黄' ? 0xc9961a : cl === '官' ? 0x2f4f78 : 0x5b4a3a).lineStyle(1.5, 0xfff1d0).drawCircle(10, 10, 10).endFill(); campT.x = 10 - campT.width / 2; campT.y = 10 - campT.height / 2 }
    polT.text = `令 ${n1(P.stats.policy)}/12`
    fitText(polT, 46, { size: 12 }); polT.x = (58 - polT.width) / 2; polT.y = (24 - polT.height) / 2
    const l = left(m.nextXunAt)
    nodeT.text = m.node?.name || ''; timeT.text = `第 ${m.xunInNode ?? '—'} 旬${l > 0 ? ' · 余 ' + fmt(l) : ''}`
    fitText(nodeT, tw - 12, { size: 11 }); fitText(timeT, tw - 12, { size: 10 })
    nodeT.x = (tw - nodeT.width) / 2; nodeT.y = 2
    timeT.x = (tw - timeT.width) / 2; timeT.y = 30 - timeT.height
    gDao._t.text = `道心 ${Math.round(P.stats.daoXin)}`; gDao._bar.width = 58 * Math.min(1, P.stats.daoXin / 100)
    gHunt._t.text = `${P.phase === 'accum' ? '风声' : '追剿'} ${Math.round(P.stats.pressure)}`; gHunt._bar.width = 58 * Math.min(1, P.stats.pressure / 100)
    fitText(gDao._t, 58, { size: 11 }); fitText(gHunt._t, 58, { size: 11 })
    gHunt._bar.tint = P.stats.pressure >= 70 ? (Math.floor(Date.now() / 400) % 2 ? 0xffffff : 0xff8a6a) : 0xffffff   // 追剿到 70 闪
    const n = (store.get('events')?.pending || []).length; badge.visible = n > 0; bt.text = String(n); bt.x = 10 - bt.width / 2; bt.y = 10 - bt.height / 2
    const s = store.get('advisor')?.headline || ''
    if (s !== sayText) { sayText = s; say.removeChildren(); if (s) { const t = text(s, { size: 12, color: C.ink, wrap: Math.min(200, VW - 170) }); const b = rect(t.width + 20, t.height + 14, 0xf6ead0, { r: 8, line: [1, 0x8a6a3a] }); t.x = 10; t.y = 7; say.y = Math.min(12, 60 - b.height); say.addChild(b, t) } }
    tabs[1]._dot.visible = n > 0
    const away = store.get('stronghold')?.kind === 'wubao'   // 在别人的版图里：收起只对自己城有用的东西
    altar.visible = cur === '城池' && !away; mapB.visible = cur === '城池'; hall.visible = cur === '城池' && P.phase !== 'accum' && !away; adv.visible = cur === '城池' && !away; todo.visible = cur === '城池' && !away; visit.visible = cur === '城池' && away; if (away) mapB.y = top + 128; else mapB.y = top + 86
  }
  // 引导高亮用：按名字取屏幕上的位置
  const rectOf = name => { const b = name === 'res' ? resBox : name === 'altar' ? altar : name === 'todo' ? todo : name === 'adviser' ? adv : tabs[TABS.findIndex(t => t[0] === name)]; if (!b) return null; const g = b.getBounds(), k = root.parent?.scale?.x || 1; return { x: g.x / k, y: g.y / k, w: g.width / k, h: g.height / k } }
  return { root, update, setTab, rectOf, setMapLabel: s => { if (mapT.text !== s) { mapT.text = s; mapT.x = 30 - mapT.width / 2 } }, navH, topH: top + 112 }
}
