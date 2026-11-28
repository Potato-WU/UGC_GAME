// 史书（玩法呈现设计第五、十三节）：一卷横向竹简。墨字是天下大势，七个节点一定发生、改不了；
// 朱笔是你在每个节点大事件里走出来的支流，和史书不同的地方圈出来、盖「支流」印。数据：player.chronicle（后端记）。
import { PIXI, sprite, text, rect } from '../px.js'
import { store } from '../../../src/store.js'
import { config } from '../../../src/api/index.js'
import { tappable, btn, closeLayer, scroller } from './kit.js'
import { card, para } from './common.js'
import { fitText } from './layout.js'

// 大势（墨字主干），按节点
const MAIN = { 1: '三十六方\n同日起事', 2: '开仓放粮\n流民四集', 3: '皇甫嵩\n朱儁出兵', 4: '长社火起\n黄巾大败', 5: '波才败走\n颍川溃散', 6: '张角病死\n广宗城破', 7: '张宝战死\n改元中平' }
let seen = 0   // 已经演过的支流条数（新的那条用朱笔「写」一遍）
const sleep = ms => new Promise(r => setTimeout(r, ms))

export function renderChronicle(host, w, h) {
  const viewport = scroller(w, h); host.addChild(viewport); const root = viewport.inner
  const P = store.get('player'), cur = store.meta.node?.id ?? 0, list = P?.chronicle || [], cfg = config()
  // 卷首
  const title = text('中平元年', { size: 26, color: 0xf1d79a, bold: true }); title.x = 16; title.y = 6; root.addChild(title)
  const sub = text('墨字是天下大势，改不了；朱笔是你走出来的支流。', { size: 12, color: 0xc9a86a, wrap: w - 32 }); sub.x = 16; sub.y = title.y + title.height + 8; root.addChild(sub)
  // 竹简
  const top = sub.y + sub.height + 12, CW = 96, X0 = 14, N = 7, full = X0 + N * CW + 20
  let SH = Math.max(300, Math.min(380, h - top - 70))
  const view = new PIXI.Container(); view.x = 10; view.y = top; root.addChild(view)
  const vm = rect(w - 20, SH, 0xffffff); view.addChild(vm)
  const roll = new PIXI.Container(); roll.mask = vm; view.addChild(roll)
  const bam = new PIXI.Graphics(); bam.beginFill(0xd8b878).drawRect(0, 0, full, SH).endFill()
  for (let x = 0; x < full; x += 18) { bam.beginFill(x % 36 ? 0xcfae6c : 0xddbe80).drawRect(x, 0, 17, SH).endFill(); bam.beginFill(0x7a5020, .35).drawRect(x + 17, 0, 1, SH).endFill() }
  bam.beginFill(0x6b4a22, .8).drawRect(0, 8, full, 4).drawRect(0, SH - 12, full, 4).endFill(); roll.addChild(bam)
  // 时间尺
  const ry = 124, ink = new PIXI.Graphics(); roll.addChild(ink)
  ink.lineStyle(2, 0x1c120a).moveTo(X0, ry).lineTo(X0 + Math.min(cur, N) * CW, ry)
  ink.lineStyle(2, 0x1c120a, .35); for (let x = X0 + Math.min(cur, N) * CW; x < full - 20; x += 10) ink.moveTo(x, ry).lineTo(x + 5, ry)
  const red = new PIXI.Graphics(); roll.addChild(red)
  const anim = []
  for (let n = 1; n <= N; n++) {
    const cx = X0 + (n - 1) * CW + CW / 2, passed = n <= cur, ch = list.find(c => c.node === n), node = cfg?.nodes?.find(x => x.id === n)
    const col = new PIXI.Container(); roll.addChild(col); col.alpha = passed ? 1 : .38
    // 场景小圆图
    const im = sprite(`assets/scenes/n${n}.webp`, { h: 72, ax: .5, ay: .5 }); im.x = cx; im.y = 52
    const mk = new PIXI.Graphics().beginFill(0xffffff).drawCircle(cx, 52, 33).endFill(); im.mask = mk
    col.addChild(new PIXI.Graphics().beginFill(0x6b4a22).drawCircle(cx, 52, 36).endFill(), mk, im)
    const tl = (node?.name || '').replace(/^[①-⑦]\s*/, ''), tt = fitText(text(tl, { size: 13, color: 0xfbe7b0, bold: true }), CW - 20), tb = rect(tt.width + 12, tt.height + 6, 0x8a5a26, { r: 3 })
    tb.x = cx - tb.width / 2; tb.y = 90; tt.x = cx - tt.width / 2; tt.y = tb.y + 3; col.addChild(tb, tt)
    col.addChild(new PIXI.Graphics().beginFill(0x1c120a).drawCircle(cx, ry, passed ? 6 : 4).endFill())
    const tlv = (store.get('player')?.timeline || []).find(t => t.node === n && t.delta)
    if (tlv) { const sg = new PIXI.Container(), g = rect(44, 20, 0xfff1e0, { r: 3, alpha: .85, line: [1.6, 0xb3261b] }), st = text(tlv.delta > 0 ? '晚一旬' : '早一旬', { size: 11, color: 0xb3261b, bold: true }); st.x = 22 - st.width / 2; st.y = 3; sg.addChild(g, st); sg.x = cx + 8; sg.y = 18; sg.rotation = -.12; col.addChild(sg) }   // 全郡合力挪动了这一节
    const mt = text(passed ? MAIN[n] : '未至', { size: 15, color: 0x1c120a, bold: true, align: 'center', lh: 19 }); mt.x = cx - mt.width / 2; mt.y = ry + 14; col.addChild(mt)
    if (ch) {
      const ht = text(`史书：${ch.hist}`, { size: 11, color: 0x4a3a28, wrap: CW - 12, align: 'center', lh: 14 }); ht.x = cx - ht.width / 2; ht.y = ry + 60; col.addChild(ht)
      const by = ht.y + ht.height + 24
      const draw = () => { red.lineStyle(2, 0xb3261b).moveTo(cx, ht.y + ht.height + 4).bezierCurveTo(cx - 14, by - 16, cx + 10, by - 12, cx, by - 4) }   // 朱线从史书那一笔下面分出去，不压字
      const yt = text(ch.branch ? ch.mine : '随史', { size: 15, color: ch.branch ? 0xb3261b : 0x7a6a50, bold: true, wrap: CW - 8, align: 'center', lh: 19 }); yt.x = cx - yt.width / 2; yt.y = by
      SH = Math.max(SH, by + yt.height + (ch.branch ? 60 : 20))
      const extra = () => { if (!ch.branch) return; red.lineStyle(2.4, 0xb3261b).drawEllipse(cx, by + yt.height / 2, CW / 2 - 4, yt.height / 2 + 12)
        const sl = new PIXI.Container(); sl.addChild(rect(22, 34, 0xffeedd, { alpha: .4, line: [1.6, 0xb3261b] })); const st = text('支\n流', { size: 12, color: 0xb3261b, bold: true, lh: 14 }); st.x = 5; st.y = 3; sl.addChild(st); sl.x = cx + 22; sl.y = by + yt.height + 6; sl.rotation = .08; col.addChild(sl); return sl }
      const k = list.indexOf(ch)
      if (k < seen) { draw(); col.addChild(yt); extra() }
      else anim.push(async () => { draw(); yt.alpha = 0; col.addChild(yt); for (let a = 0; a <= 1; a += .1) { yt.alpha = a; await sleep(40) } const sl = extra(); if (sl) { sl.scale.set(2); sl.alpha = 0; for (let a = 0; a <= 1; a += .2) { sl.scale.set(2 - a); sl.alpha = a; await sleep(30) } } })
    } else if (passed && n < cur) { const t2 = text('（未记）', { size: 11, color: 0x7a6a50 }); t2.x = cx - t2.width / 2; t2.y = ry + 112; col.addChild(t2) }
    if (passed) { const hit = rect(CW, SH, 0xffffff, { alpha: .001 }); hit.x = cx - CW / 2; hit._chronicleHit = true; col.addChild(hit); tappable(hit, () => detail(n, ch, cfg), { press: false }) }
  }
  // 各列文字排完后统一卷高，较长的史实 / 支流可纵向滚动查看。
  vm.height = SH; bam.height = SH
  for (const col of roll.children) for (const hit of col.children || []) if (hit._chronicleHit) hit.height = SH
  // 横向拖动
  let x0 = 0, drag = null; const maxX = Math.max(0, full - (w - 20))
  const set = v => { x0 = Math.max(-maxX, Math.min(0, v)); roll.x = x0 }
  view.eventMode = 'static'; view.hitArea = new PIXI.Rectangle(0, 0, w - 20, SH)
  view.on('pointerdown', e => { drag = { x: e.global.x, s: x0 } })
  view.on('globalpointermove', e => { if (drag) set(drag.s + (e.global.x - drag.x) / (view.worldTransform.a || 1)) })
  view.on('pointerup', () => { drag = null }); view.on('pointerupoutside', () => { drag = null })
  set(-Math.max(0, Math.min(maxX, (cur - 3) * CW)))   // 当前节点放到眼前
  const tip = text(list.length ? '左右拖动看全卷 · 点任一节看「史 · 你 · 果」' : '节点大事件定了以后，这里会添上一笔。', { size: 12, color: 0xd9c08a, wrap: w - 32 }); tip.x = 16; tip.y = top + SH + 10; root.addChild(tip)
  const branches = list.filter(c => c.branch).length
  if (list.length) { const sm = text(`至今 ${list.length} 处抉择，${branches} 处走出了支流`, { size: 13, color: 0xf1d79a, bold: true, wrap: w - 32 }); sm.x = 16; sm.y = tip.y + tip.height + 8; root.addChild(sm) }
  ;(async () => { for (const f of anim) { if (root.destroyed) return; await f() } seen = list.length })()
  return viewport
}
function detail(n, ch, cfg) {
  const I = cfg?.nodeIntro?.[n], node = cfg?.nodes?.find(x => x.id === n)
  const rows = [['史', I?.history || MAIN[n].replace('\n', '，'), 0x1c120a]]
  const tlv = (store.get('player')?.timeline || []).find(t => t.node === n)
  if (tlv) rows.push(['时', `${tlv.sense}${tlv.delta > 0 ? '晚来了一旬' : tlv.delta < 0 ? '早来了一旬' : '照史书的日子来'}。${tlv.why}。`, 0x6b4a22])
  if (ch) { rows.push(['事', `${ch.title}——史书上：${ch.hist}`, 0x3a2a1a]); rows.push(['你', ch.mine, 0xb3261b]); rows.push(['果', (ch.fruit?.length ? ch.fruit.join('\n') : ch.branch ? '支流改了，大势没有变。' : '你照着史书走了这一步。') + (ch.branch ? '\n大势没有变，这一节还是发生了；变的是你身边的人和事。' : ''), 0x6b4a22]) }
  card({ kind: '史书', title: node?.name || '', extra: rows.map(([k, v, c]) => para(`【${k}】${v}`, 300, { size: 13, color: c, lh: 20 })), buttons: [btn('合上', closeLayer, { main: true, h: 38 })] })
}
