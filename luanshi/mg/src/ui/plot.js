// 地块相关弹层：建造面板、建筑卡、施工中、拆旧屋、安抚 / 重修里坊、选人。数字一律来自读模型或报价。
import { PIXI, sprite, text, rect } from '../px.js'
import { store } from '../../../src/store.js'
import { send, quote, config } from '../../../src/api/index.js'
import { left, fmt } from '../../../src/time.js'
import { C, nf, n1, btn, sheet, closeLayer, toast, run, tappable, view, paper, scroller, icon, reasonText, hstack } from './kit.js'
import { openRecruit, openRefit, openSect, openDefense, openDrawer } from './overlays.js'
import { fitText } from './layout.js'
const cfg = () => config()
const B = k => cfg().buildings.find(b => b.key === k)
const tal = id => store.get('talent')?.roster.find(t => t.id === id)
const TIER = b => b.tier ? '一二三四五'[b.tier - 1] + '阶' : '中枢'
const imgOf = (k, lv = 1) => k === 'fu' ? 'assets/buildings/b_fu_L.webp' : k === 'chapel' ? `assets/buildings/b_chapel${lv >= 3 ? '_3' : ''}.webp` : `assets/buildings/b_${k}${lv >= 5 && ['shanzhai', 'tan', 'campus', 'gate', 'smith', 'granary', 'house', 'market', 'tower', 'hospital'].includes(k) ? '_5' : ''}.webp`
export const later = name => toast(`「${name}」在下一批迁移到小游戏版`)
// ---------- 建筑里能做的事（玩法呈现：动作长在建筑上，不在功能页里） ----------
// 校场：征兵、操练、换装、编队；武库：换装、军械；酒坊、客舍：招人、宴请、犒军；道坛、道堂、藏兵窖：符水、布道、编伍；
// 官仓、府库：库存与收支；城门、箭楼、渠帅府：守城预案。还没有酒坊、客舍时，招人在中枢（道堂 / 渠帅府）。
const CONSCRIPT = { stop: '停征', normal: '常征', urgent: '急征' }
function placeActions(p, w) {
  const P = store.get('player'), St = store.get('stronghold'), has = k => St.plots.some(x => x.key === k && x.state === 'built')
  const A = store.get('army'), items = []
  const act = (title, sub, fn, { dis = false } = {}) => { const c = new PIXI.Container(), bw = (w - 16) / 3
    const t1 = fitText(text(title, { size: 16, color: 0xfff1d0, bold: true }), bw - 20); t1.x = (bw - t1.width) / 2; t1.y = 10
    const t2 = text(sub, { size: 11, color: 0xd9c08a, wrap: bw - 20, align: 'center' }); t2.x = (bw - t2.width) / 2; t2.y = t1.y + t1.height + 6; const bh = Math.max(74, t2.y + t2.height + 10); c.addChild(paper(bw, bh, { r: 6, tone: 'lacquer', line: 0xc9a35a }), t1, t2); c.bw = bw; c.bh = bh; c.hitArea = new PIXI.Rectangle(0, 0, bw, bh)
    if (dis) c.alpha = .5; return tappable(c, () => { if (dis) return; closeLayer(); fn() }) }
  const recruitHere = ['jiufang', 'keshe'].includes(p.key) || (['chapel', 'fu'].includes(p.key) && !has('jiufang') && !has('keshe'))
  if (recruitHere) items.push(act(p.key === 'jiufang' ? '设宴招贤' : p.key === 'keshe' ? '延客' : '门下来投', '看谁来投奔', () => openRecruit('投奔')))
  if (p.key === 'jiufang') { items.push(act('宴请众人', '全员忠诚 +5 · 酒 20', async () => { await run(send('talent.banquet', {}), '设宴：全员忠诚 +5') }, { dis: (P.res.wine || 0) < 20 }))
    const need = Math.max(1, Math.ceil((P.res.soldiers || 0) / 100)); items.push(act('犒军', `军纪 +5 · 酒 ${need} 坛`, async () => { await run(send('army.feast', {}), '犒军：军纪 +5、道心 +2') }, { dis: (P.res.wine || 0) < need })) }
  if (['tan', 'chapel', 'hidepit'].includes(p.key)) items.push(act(p.key === 'hidepit' ? '暗中编伍' : '符水 · 布道', p.key === 'hidepit' ? '起事时转为道众' : '传道、聚信众', () => openSect()))
  if (p.key === 'campus' && P.phase !== 'accum') {
    items.push(act('换装练兵', '道众换刀盾弓矛', () => openRefit()))
    items.push(act('点将编营', '谁带哪一营', () => globalThis.__mg?.showPage?.('名册', '部队')))
  }
  if (p.key === 'wuku' || p.key === 'smith') items.push(act('换装练兵', `库里兵器 ${nf(A.stock.weapon)} 件`, () => openRefit()))
  if (['granary', 'market'].includes(p.key)) { const node = store.meta?.node?.id || 0, price = node >= 5 ? 450 : node >= 3 ? 350 : 300; items.push(act('买粮', `钱帛 ${price} → 粮 500 · 每旬一次`, async () => { await run(send('trade.grain', {}), `买进粮 500 石`) }, { dis: (P.res.coin || 0) < price })) }
  if (['granary', 'fuku'].includes(p.key)) items.push(act('库存收支', `粮够吃 ${P.grainXun ?? '—'} 旬`, () => openDrawer()))
  if (['fu', 'gate', 'tower'].includes(p.key) && P.phase !== 'accum') items.push(act('守城预案', '你不在时怎么守', () => openDefense()))
  const box = new PIXI.Container(); let y = 0
  if (items.length) { const row = hstack(items.slice(0, 3), 8); row.layout(w); box.addChild(row); y = row.bh + 8; if (items.length > 3) { const r2 = hstack(items.slice(3), 8); r2.layout(w); r2.y = y; box.addChild(r2); y += r2.bh + 8 } }
  // 校场里直接改征兵和操练
  if (p.key === 'campus' && P.phase !== 'accum') {
    const lab = text('征兵', { size: 13, color: 0xf3e3bd, bold: true }); lab.y = y; box.addChild(lab)
    const ch = hstack(Object.entries(CONSCRIPT).map(([k, v]) => btn(v + (A.conscript === k ? ' ✓' : ''), async () => { if (await run(send('army.conscript', { mode: k }), '征兵改为' + v)) { closeLayer(); openPlot(p) } }, { h: 32, size: 13, main: A.conscript === k })), 8); ch.x = 44; ch.y = y - 6; box.addChild(ch); y += 38
    const units = cfg().units.filter(u => Object.values(A.troops).some(t => (t.units[u.key] || 0) > 0))
    if (units.length) { const l2 = text(`操练（上限 ${A.drillCap} 级）`, { size: 13, color: 0xf3e3bd, bold: true }); l2.y = y; box.addChild(l2); y += 22
      const drs = units.slice(0, 6).map(u => btn(`${u.name} ${A.drill[u.key] || 1}级`, async () => { const e = await run(send('army.drill', { unit: u.key })); if (e) { toast(`${u.name}操练到 ${e.data.level} 级`); closeLayer(); openPlot(p) } }, { h: 32, size: 12, dis: (A.drill[u.key] || 1) >= A.drillCap }))
      for (let i = 0; i < drs.length; i += 3) { const dr = hstack(drs.slice(i, i + 3), 6); dr.y = y; box.addChild(dr); y += 38 } }   // 一排三个，不出界
  }
  return box.children.length ? box : null
}

export async function openPlot(p) {
  if (store.get('stronghold')?.kind === 'wubao') return wubaoCard(p)   // 别人的坞堡：只看，不能建
  if (p.state === 'ruin') return demolish(p)
  if (p.state === 'empty') return buildPanel(p)
  if (p.state === 'building' || p.state === 'demolishing') return working(p)
  return buildingCard(p)
}
// 坞堡里的建筑在攻守中的作用（战斗设计_攻入版图 第八节第 3 条）
const WUBAO_ROLE = { tower: '五层望楼，坞里看得最远的地方。有它在，樊家能提前看见来敌、按你的主攻方向调兵；拔了它，守军只守眼前。', jingtang: '樊氏宗族祠堂。烧了它，樊家士气大跌；但你在全郡的名声也坏了，别的豪强会抱团。',
  fu: '樊家家主与族弟议事、起居之所。「擒主」目标，宾客剑士在这里护卫。', granary: '樊家的粮仓。「夺仓」目标；火攻会连粮一起烧掉。', majiu: '骑从三十骑。你主攻东门时，他们从后门出、过浅滩，绕到你背后。',
  keshe: '游侠、门客住处。宾客剑士人少而精，最后才出，专护坞主。', campus: '部曲营。部曲平时住这里，一开战就从这里出来堵口子。', smith: '庄内的铁作，打农具也打兵器。', jiufang: '庄内的酒坊，宴请宾客、犒赏部曲。', craft: '织室，徒附的妇人在这里纺织。',
  fengsui: '土丘上的瞭望哨。走大路来，这里的哨兵先看见你，坞里立刻戒备。', bitang: '陂塘的闸，灌溉坞南的稻田。', farm: '樊家的庄田，徒附在这里耕种。' }
function wubaoCard(p) {
  const { VW } = view(), S = sheet(p.name || '庄田', { h: 300 })
  const im = sprite(imgOf(p.key, p.level), { w: 130, ax: 0, ay: 0 }); im.x = 14; S.body.addChild(im)
  const t = text(WUBAO_ROLE[p.key] || '樊家的产业。', { size: 14, color: 0xf3e3bd, wrap: VW - 170, lh: 22 }); t.x = 154; t.y = 4; S.body.addChild(t)
  const tip = text('这是别人的坞堡，只能看。打下来以后才归你。', { size: 12, color: 0xd9c08a }); tip.x = 14; tip.y = 160; S.body.addChild(tip)
}
function costRow(q, w, { dark = false } = {}) {
  const P = store.get('player'), items = []
  for (const k of ['coin', 'grain', 'wood']) if (q.cost?.[k]) { const c = new PIXI.Container(); const i = icon(k, 16); const t = text(nf(q.cost[k]), { size: 13, bold: true, color: (P.res[k] || 0) < q.cost[k] ? (dark ? 0xff9a8a : C.bad) : (dark ? 0xfff1d0 : C.ink) }); t.x = 19; c.addChild(i, t); items.push(c) }
  const tm = new PIXI.Container(); tm.addChild(icon('time', 16)); const tt = text(`${q.min} 分`, { size: 13, color: dark ? 0xd9c08a : C.dim }); tt.x = 19; tm.addChild(tt); items.push(tm)
  const row = hstack(items, 12); row.layout(w); return row
}
async function demolish(p) {
  const q = (await quote('build.quote', { plotId: p.id })).data
  const S = sheet('旧屋', { h: 300 }), { VW } = view()
  const im = sprite('assets/buildings/plot_ruin.webp', { w: 110, ax: 0, ay: 0 }); im.x = 16; S.body.addChild(im)
  const t = text('县城里的旧屋，拆掉腾出一块空地，还能得木石 150。工期 5 分，政令点 1。', { size: 14, color: 0xf3e3bd, wrap: VW - 150, lh: 22 }); t.x = 136; t.y = 4; S.body.addChild(t)
  if (q.reason) { const r = text(reasonText(q.reason), { size: 13, color: 0xffb38a, wrap: VW - 32 }); r.x = 16; r.y = 120; S.body.addChild(r) }
  const b = btn('拆掉', async () => { if (await run(send('build.demolish', { plotId: p.id }), '开始拆屋')) closeLayer() }, { main: true, cost: 1, dis: !q.can, w: 160 }); b.x = VW - 16 - b.bw; b.y = 170; S.body.addChild(b)
}
function working(p) {
  const S = sheet(p.state === 'demolishing' ? '拆屋中' : '施工中 · ' + B(p.key).name, { h: 240 }), { VW } = view()
  const t = text('', { size: 22, color: 0xfff1d0, bold: true }); t.x = 16; t.y = 10; S.body.addChild(t)
  const f = () => { if (t.destroyed) return PIXI.Ticker.shared.remove(f); t.text = '还要 ' + fmt(left(p.dueAt)) }; PIXI.Ticker.shared.add(f)
  if (p.state === 'building') { const b = btn('取消（返还 80%）', async () => { if (await run(send('build.cancel', { plotId: p.id }), '已取消，返还 80%')) closeLayer() }); b.x = VW - 16 - b.bw; b.y = 80; S.body.addChild(b) }
}
async function buildPanel(p) {
  const St = store.get('stronghold'), wl = St.kind === 'chapel' ? cfg().chapelWhitelist : cfg().countyWhitelist
  const OUTER = ['farm', 'caiyuan'], CATS = ['中枢', '住人', '信仰', '农业', '民生', '生产', '仓储', '军事', '防御', '人才']
  const list = wl.filter(k => p.size === 1 || p.zone === 'field' || p.zone === 'xfield' ? OUTER.includes(k) : !OUTER.includes(k)).sort((a, b) => CATS.indexOf(B(a).cat) - CATS.indexOf(B(b).cat) || (B(a).tier || 0) - (B(b).tier || 0))
  const qs = await Promise.all(list.map(k => quote('build.quote', { plotId: p.id, key: k }).then(e => e.data)))
  const { VW, VH } = view(), pol = text(`令 ${n1(store.get('player').stats.policy)}`, { size: 14, color: 0xfff1d0, bold: true })
  const S = sheet('建造', { h: Math.round(VH * .72), right: pol })
  const zn = cfg().layouts?.[St.layout]?.zoneNames?.[p.zone]
  const hint = text(`${zn ? zn + ' · ' : ''}只列这块地能建的；暂时建不了的写明原因。`, { size: 12, color: 0xd9c08a, wrap: VW - 32 }); hint.x = 16; S.body.addChild(hint)
  const sc = scroller(VW - 24, S.bodyH - 40); sc.x = 12; sc.y = 30; S.body.addChild(sc)
  // 能建的排前面
  // 这块地建不了的（分区不对、积累期 / 起事后专用）不占行，收进最后一行「其他区才能建」
  const elsewhere = q => q.reason && ['ZONE', 'NOT_HERE'].includes(q.reason.code)
  const order = list.map((k, n) => [k, qs[n]]).filter(([, q]) => !elsewhere(q)).sort((a, b) => (b[1].can ? 1 : 0) - (a[1].can ? 1 : 0)), other = list.filter((k, n) => elsewhere(qs[n]))
  let y = 0
  for (const [k, q] of order) {
    const b = B(k), row = new PIXI.Container(), w = VW - 24, tw = w - 108
    const nm = text(b.name, { size: 16, color: C.ink, bold: true, wrap: tw }); nm.x = 96; nm.y = 10
    const tg = text(`${TIER(b)} · ${b.cat || ''}`, { size: 11, color: C.dim, wrap: tw }); tg.x = 96; tg.y = nm.y + nm.height + 4
    const ef = text(b.levels[0].effText, { size: 12, color: C.ink, wrap: tw, lh: 18 }); ef.x = 96; ef.y = tg.y + tg.height + 6
    const tail = q.can ? costRow(q, tw) : text(reasonText(q.reason), { size: 12, color: C.bad, wrap: tw }); tail.x = 96; tail.y = ef.y + ef.height + 8
    const h = Math.max(96, tail.y + (tail.bh || tail.height) + 12)
    row.addChild(paper(w, h, { r: 6, line: q.can ? 0x8a6a3a : 0x6a5a4a })); if (!q.can) row.alpha = .62
    const im = sprite(`assets/buildings/b_${k}.webp`, { w: 80, ax: .5, ay: .5 }); im.x = 48; im.y = h / 2; row.addChild(im, nm, tg, ef, tail)
    row.y = y; y += h + 8; sc.inner.addChild(row)
    if (q.can) tappable(row, async () => { if (await run(send('build.create', { plotId: p.id, key: k }), '开工')) { closeLayer(); globalThis.__guide?.('build') } })
  }
  if (other.length) { const t = text(`其他区才能建：${other.map(k => B(k).name).join('、')}`, { size: 12, color: 0xd9c08a, wrap: VW - 40, lh: 18 }); t.x = 8; t.y = y + 2; sc.inner.addChild(t) }
}
async function buildingCard(p) {
  const b = B(p.key), q = (await quote('build.quote', { plotId: p.id })).data, t = p.stewardId ? tal(p.stewardId) : null
  const TI = (cfg().buildingTiers || []).find(x => x.tier === b.tier), reg = [...(cfg().regulation || [])].reverse().find(([lv]) => p.level >= lv)?.[1]
  const lvNow = b.levels[p.level - 1], lvNext = b.levels[p.level]
  const { VW, VH } = view(), S = sheet(`${b.name} · ${p.level} 级`, { h: Math.round(VH * .7) })
  const sc = scroller(VW - 24, S.bodyH - 70); sc.x = 12; S.body.addChild(sc)
  const add = (n, gap = 10) => { n.y = sc._y || 0; sc.inner.addChild(n); sc._y = n.y + n.height + gap }
  const head = new PIXI.Container(); const im = sprite(imgOf(p.key, p.level), { w: 150, ax: 0, ay: 0 }); head.addChild(im)
  const tags = text(`${TI ? TI.name : '中枢'}${reg ? ' · ' + reg : ''}${lvNext?.milestone ? '\n★ 下一级是里程碑' : ''}`, { size: 12, color: 0xf3e3bd, wrap: VW - 200 }); tags.x = 162; tags.y = 6; head.addChild(tags)
  if (b.links) { const l = text('牵连：' + b.links, { size: 12, color: 0xd9c08a, wrap: VW - 200, lh: 18 }); l.x = 162; l.y = tags.height + 14; head.addChild(l) }
  add(head)
  const cmp = new PIXI.Container(), cw = VW - 24, ct = text(`当前：${lvNow.effText}`, { size: 13, color: C.ink, wrap: cw - 20, lh: 20 }), nt = text(lvNext ? `下级：${lvNext.effText}` : '已到第一幕最高等级', { size: 13, color: C.good, wrap: cw - 20, lh: 20 })
  ct.x = nt.x = 10; ct.y = 8; nt.y = ct.height + 14; cmp.addChild(paper(cw, ct.height + nt.height + 24, { r: 6 }), ct, nt); add(cmp)
  if (q.cost) { const cr = costRow(q, cw, { dark: true }); add(cr) }
  const pa = placeActions(p, cw); if (pa) add(pa, 12)
  // 管事
  if (!b.hub && !['house', 'shelter', 'gate', 'tower', 'hidepit', 'chapel'].includes(p.key)) {
    const low = t && TI && t.star < TI.star
    const m = new PIXI.Container()
    const mt = text(t ? `管事：${t.name}  ${'★'.repeat(t.star)}${low ? `\n低于推荐 ${TI.star} 星，加成减半` : '\n点击换人'}` : `缺管事 · 对口特长：${b.steward || '—'}${TI?.star > 1 ? ` · 推荐 ${TI.star} 星以上` : ''}\n点击安排`, { size: 13, color: t ? 0xfff1d0 : 0xffb38a, wrap: cw - 24, lh: 20 }); mt.x = 12; mt.y = 10; const mh = Math.max(56, mt.height + 20); m.addChild(paper(cw, mh, { r: 6, tone: 'lacquer', line: 0xc9a35a }), mt); m.hitArea = new PIXI.Rectangle(0, 0, cw, mh)
    tappable(m, () => pickTalent(`${b.name}的管事`, t2 => run(send('talent.assign', { talentId: t2.id, post: 'steward', ref: p.id }), `${t2.name} 任${b.name}管事`).then(() => { closeLayer(); globalThis.__guide?.('steward') })))
    add(m)
  }
  if (q.reason && !q.maxed) add(text(reasonText(q.reason), { size: 13, color: 0xffb38a, wrap: cw }))
  // 底部按钮
  const bar = new PIXI.Container(); bar.y = S.bodyH - 58; S.body.addChild(bar)
  const bs = []
  if (!b.hub && p.key !== 'farm') bs.push(btn('拆除', async () => { if (await run(send('build.demolish', { plotId: p.id }), '已拆除，返还 50% 木石')) closeLayer() }, { h: 40 }))
  if (!q.maxed) bs.push(btn('升级', async () => { if (await run(send('build.upgrade', { plotId: p.id }), '开始升级')) closeLayer() }, { main: true, cost: 1, dis: !q.can, h: 40 }))
  let x = VW - 12; for (const bb of bs.reverse()) { x -= bb.bw; bb.x = x; x -= 8; bar.addChild(bb) }
}
export function pickTalent(title, onPick, filter = t => t.post !== 'away') {
  const list = (store.get('talent')?.roster || []).filter(filter), { VW, VH } = view()
  const S = sheet(title, { h: Math.round(VH * .6) }), sc = scroller(VW - 24, S.bodyH - 10); sc.x = 12; S.body.addChild(sc)
  if (!list.length) sc.inner.addChild(text('没有可用的人', { size: 14, color: 0xf3e3bd }))
  let y = 0
  list.forEach(t => {
    const r = new PIXI.Container(), w = VW - 24
    const face = sprite(t.por ? `assets/ui/por_${t.por}.webp` : 'assets/ui/por_a1.webp', { w: 48, ax: 0, ay: 0 }); face.x = 8; face.y = 8; r.addChild(face)
    const nm = text(`${t.name}  ${'★'.repeat(t.star)}`, { size: 15, color: C.ink, bold: true, wrap: w - 78 }); nm.x = 66; nm.y = 8
    const tr = text((t.traits || []).map(x => `${x.key} ${x.now}`).join(' · ') + ` · 忠 ${t.loyalty}`, { size: 12, color: C.dim, wrap: w - 78 }); tr.x = 66; tr.y = nm.y + nm.height + 6
    const h = Math.max(68, tr.y + tr.height + 10); r.addChildAt(paper(w, h, { r: 6 }), 0); r.addChild(nm, tr)
    r.y = y; y += h + 8; sc.inner.addChild(r); tappable(r, async () => { closeLayer(); await onPick(t) })
  })
}
export function openWard(w) {
  const P = store.get('player'), { VW } = view()
  if (w.state === 'burnt') {
    const S = sheet(`${w.name} · 被烧`, { h: 300 })
    const t = text('城破那天郡兵在这里放了火，房子烧成了瓦砾。清掉瓦砾、重新搭屋，里里的人才会回来。\n\n花费：木石 200 · 粮 200 · 政令点 1', { size: 14, color: 0xf3e3bd, wrap: VW - 32, lh: 22 }); t.x = 16; S.body.addChild(t)
    const b = btn('重修', async () => { if (await run(send('ward.pacify', { wardId: w.id }), `${w.name}重修了`)) closeLayer() }, { main: true, cost: 1, dis: P.stats.policy < 1 || P.res.wood < 200 || P.res.grain < 200, w: 160 }); b.x = VW - 16 - b.bw; b.y = 170; S.body.addChild(b)
    return
  }
  const S = sheet(`${w.name} · 未归附`, { h: 320 })
  const t = text('起事那天，这个里的人关了里门观望。开仓赈济、派人去说，里门才会打开；归附后里里的人入道，破屋可以拆、空地可以建。\n\n花费：粮 300 · 政令点 1\n得到：信众 +200，里里的地基可用', { size: 14, color: 0xf3e3bd, wrap: VW - 32, lh: 22 }); t.x = 16; S.body.addChild(t)
  const b = btn('开仓安抚', async () => { if (await run(send('ward.pacify', { wardId: w.id }), `${w.name}归附了`)) closeLayer() }, { main: true, cost: 1, dis: P.stats.policy < 1 || P.res.grain < 300, w: 170 }); b.x = VW - 16 - b.bw; b.y = 190; S.body.addChild(b)
}
