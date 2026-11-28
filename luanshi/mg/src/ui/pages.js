// 小游戏版导航页：军帐（升帐）/ 郡图 / 名册（人物 + 部队）/ 史书；城池是地图本身。只读 store、只发命令和报价。
// 底栏按场所分（玩法呈现设计第九、十三节），旧的人才、军队、天下、军情四页的内容并进这几处。
import { PIXI, sprite, text, rect } from '../px.js'
import { store } from '../../../src/store.js'
import { send, quote, config } from '../../../src/api/index.js'
import { left, fmt } from '../../../src/time.js'
import { C, nf, n1, btn, closeLayer, toast, run, tappable, view, paper, scroller, icon, reasonText, hstack, sheet } from './kit.js'
import { medal, stars, por, fig, talentCard, tabsBar, chip, flow, vsBar, chart, section, para, card, POST_NAME } from './common.js'
import { pickTalent } from './plot.js'
import { openRecruit, openEvent, openRefit, openSect, openDefense } from './overlays.js'
import { renderSituation } from './situation.js'
import { drawCountyMap, view as mapView, project, drawHex, hexCenter } from './countymap.js'
import { renderTent } from './tent.js'
import { renderChronicle } from './chronicle.js'
import { coverImage, fitText } from './layout.js'
const cfg = () => config()
const resName = k => cfg()?.resNames?.[k] || k
const st = { 人才: { tab: '全部', sel: null, pane: '才干' }, 军队: { tab: '编队', i: 0 }, 天下: { tab: '郡图', pin: null, zoom: 'near' }, 军情: { tab: '事件' }, 名册: { tab: '人物' }, 军帐: { tab: '升帐' } }
let awaySeen = -1   // 郡图「你不在时」：本旬看过就收起
const roster = () => store.get('talent').roster
let box = null, frame = null, reRender = null, current = null
const VIEWS = {}
export function renderPage(host, name, area, onNav) {
  current = name; reRender = () => renderPage(host, name, area, onNav)
  host.removeChildren(); const { x, y, w, h } = area
  const bgName = { 名册: 'bg_hall', 军帐: 'bg_tent', 郡图: 'tex_plank', 史书: 'tex_lacquer' }[name] || 'tex_plank'
  const blk = host.addChild(rect(w, h + 60, 0x1c120c)); blk.y = y - 60; blk.eventMode = 'static'   // 吃掉点击，免得点穿到底下的城池
  const bg = coverImage(`assets/ui2/${bgName}.webp`, w, h, { alpha: name === '史书' ? .25 : .45 }); bg.x = x; bg.y = y; host.addChild(bg)
  box = new PIXI.Container(); box.x = x; box.y = y; host.addChild(box)
  frame = { w, h, onNav }
  VIEWS[name]?.()
}
// 子页：在 box 里往下挪一截，让原来的页面画在分页条下面
function sub(dy, fn) { const outer = box, inner = new PIXI.Container(); inner.y = dy; outer.addChild(inner); box = inner; const f0 = frame; frame = { ...frame, h: frame.h - dy }; try { fn() } finally { box = outer; frame = f0 } }
// 升帐是一场连着演的戏，后台定时刷新不能把它打断
export const setPageTab = (name, tab) => { const k = name === '郡图' ? '天下' : name; if (st[k] && tab) st[k].tab = tab }   // 郡图的分页状态沿用旧名「天下」
export const refreshPage = () => { if (current === '军帐' && st.军帐.tab === '升帐') return; reRender?.() }
const add = (n, x = 0, y = 0) => { n.x = x; n.y = y; box.addChild(n); return n }

// ===================== 名册：人物 + 部队（人是核心，部队是人带的） =====================
VIEWS.名册 = () => {
  const s = st.名册, { w } = frame
  add(tabsBar(['人物', '部队'], s.tab, t => { s.tab = t; reRender() }, { w: w - 24 }), 12, 4)
  sub(40, () => (s.tab === '人物' ? VIEWS.人才 : VIEWS.军队)())
}
// ===================== 军帐：升帐 + 事件、战报、入门 =====================
VIEWS.军帐 = () => {
  const s = st.军帐, ev = store.get('events').pending, { w, h } = frame
  add(tabsBar(['升帐', '事件', '战报', '入门'], s.tab, t => { s.tab = t; reRender() }, { w: w - 24, dots: { 事件: ev.length } }), 12, 4)
  if (s.tab === '升帐') { const c = add(new PIXI.Container(), 0, 40); renderTent(c, w, h - 40); return }
  st.军情.tab = s.tab; sub(0, () => VIEWS.军情())
}
// ===================== 史书 =====================
VIEWS.史书 = () => { const { w, h } = frame; renderChronicle(box, w, h) }

// ===================== 人才 =====================
const FILTER = { 全部: () => true, 在岗: t => ['steward', 'officer', 'advisor'].includes(t.post), 空闲: t => t.post === 'idle', 外派: t => t.post === 'away' }
const lacking = () => store.get('stronghold').plots.filter(p => p.state === 'built' && !p.stewardId && !['fu', 'house', 'shelter', 'gate', 'tower', 'hidepit', 'chapel', 'jingtang', 'farm', 'caiyuan'].includes(p.key)).length
VIEWS.人才 = () => {
  const s = st.人才, T = store.get('talent'), P = store.get('player'), { w, h } = frame
  if (s.sel != null) { const t = roster().find(x => x.id === s.sel); if (t) return talentDetail(t); s.sel = null }
  const list = roster().filter(FILTER[s.tab]), lack = lacking()
  const title = add(text(`人才 ${roster().length}/${P.caps.roster}`, { size: 18, color: 0xf6e3b4, bold: true }), 12, 6)
  const hasK = k => store.get('stronghold').plots.some(x => x.key === k && x.state === 'built'), where = hasK('jiufang') ? '酒坊' : hasK('keshe') ? '客舍' : P.phase === 'accum' ? '道堂' : '渠帅府'
  const hintR = text(`招人：去城里的${where}${T.candidates.length || T.rumors.length ? ' · 有人来投 ●' : ''}`, { size: 12, color: T.candidates.length ? 0xffd27a : 0xd9c08a, bold: true, wrap: w - 24 }); add(hintR, 12, title.y + title.height + 6)
  let y = hintR.y + hintR.height + 12
  if (lack) { const strip = new PIXI.Container(); const t = text(`${lack} 座建筑缺管事 › 去据点点红点的建筑`, { size: 13, color: 0xfff1d0, bold: true, wrap: w - 48 }); t.x = 12; t.y = 8; const sh = t.height + 16; strip.addChild(rect(w - 24, sh, 0x8a2a1a, { r: 4 }), t); tappable(strip, () => { frame.onNav('城池'); toast('名牌带红点的建筑缺管事，点它安排') }); add(strip, 12, y); y += sh + 8 }
  add(tabsBar(['全部', '在岗', '空闲', '外派'], s.tab, t => { s.tab = t; reRender() }, { w: w - 24 }), 12, y); y += 42
  const sc = add(scroller(w - 24, h - y - 40), 12, y), cw = (w - 24 - 16) / 3
  sc.inner.addChild(flow(list.map(t => talentCard(t, cw, () => { s.sel = t.id; s.pane = '才干'; reRender() })), w - 24, 8))
  if (!list.length) sc.inner.addChild(para('这一类里没有人', w - 24, { color: 0xd9c08a }))
  add(para(`俸禄每旬合计钱帛 ${nf(roster().reduce((a, t) => a + (t.salary || 0), 0))} · 名人 ${roster().filter(t => t.named).length}/${T.namedCap}（按渠帅品级）`, w - 24, { size: 11, color: 0xd9c08a }), 12, h - 32)
}
function radar(v, size = 150) {
  const c = new PIXI.Container(), g = new PIXI.Graphics(), cx = size / 2, cy = size / 2 + 4, R = size * .32, L = ['统', '武', '智', '政', '魅']
  const pt = (k, s) => { const a = -Math.PI / 2 + k * 2 * Math.PI / 5; return [cx + Math.cos(a) * R * s, cy + Math.sin(a) * R * s] }
  for (const s of [.33, .66, 1]) { g.lineStyle(1, 0x8a6a3a, .7); L.forEach((_, k) => { const [x, y] = pt(k, s); k ? g.lineTo(x, y) : g.moveTo(x, y) }); g.closePath() }
  g.lineStyle(2, 0x6a2c8a).beginFill(0x7a3ca0, .35); v.forEach((x, k) => { const [px, py] = pt(k, x / 100); k ? g.lineTo(px, py) : g.moveTo(px, py) }); g.closePath(); g.endFill(); c.addChild(g)
  L.forEach((l, k) => { const [x, y] = pt(k, 1.32), t = text(l + v[k], { size: 12, color: C.ink, bold: true }); t.x = x - t.width / 2; t.y = y - 8; c.addChild(t) })
  c.bw = size; c.bh = size + 8; return c
}
const postText = t => { if (t.post === 'steward') { const p = store.get('stronghold').plots.find(x => x.stewardId === t.id); return p ? (cfg().buildings.find(b => b.key === p.key)?.name || '') + '管事' : '管事' } if (t.post === 'away') return `外派（${t.awayJob?.kind === 'search' ? '寻访' : '布道'}，还要 ${fmt(left(t.awayUntil))}）`; return POST_NAME[t.post] || t.post }
function talentDetail(t) {
  const s = st.人才, x = store.meta.xunIndex, locked = t.lockUntilXun > x, { w, h } = frame
  const f = fig(t); if (f) { const im = sprite(f, { h: h * .55, ax: 0, ay: 0, alpha: .9 }); add(im, -20, 40) }
  add(btn('‹ 名册', () => { s.sel = null; reRender() }, { h: 34 }), 12, 4)
  add(text(`${t.name}  ${stars(t.star)}`, { size: 20, color: 0xf6e3b4, bold: true, stroke: [0x1c120c, 3] }), w - 220, 8)
  add(tabsBar(['才干', '岗位', '史料'], s.pane, p => { s.pane = p; reRender() }, { w: 200 }), w - 212, 40)
  const pw = w - 24, panel = add(scroller(pw, h - 140), 12, 84), A = (n, gap = 8) => { n.y = panel._y || 0; panel.inner.addChild(n); panel._y = n.y + (n.bh || n.height) + gap }
  if (s.pane === '才干') {
    A(section(pw, '五维', [radar(t.stats)]))
    A(section(pw, '特长', t.traits.map(r => para(`${r.key}  ${r.now}（上限 ${r.cap}）`, pw - 20, { size: 13 }))))
    for (const k of t.skills || []) A(section(pw, `${k.name} · ${k.type}`, [para(k.text, pw - 20, { size: 12 }), (k.trigger || k.cost) ? para(`触发：${k.trigger || '—'}\n代价：${k.cost || '无'}`, pw - 20, { size: 11, color: C.dim }) : null].filter(Boolean)))
    A(para(`性格：${(t.character || []).join('、')} · 信 ${t.faith} · 忠 ${t.loyalty}`, pw, { size: 13, color: 0xf3e3bd }))
  }
  if (s.pane === '岗位') A(section(pw, `现任：${postText(t)}`, [hstack(['officer', 'advisor', 'idle'].map(p => chip(POST_NAME[p], async () => {
      if (p === 'officer') { const tr = store.get('army').troops[st.军队.i] || store.get('army').troops[0]; if (await run(send('talent.assign', { talentId: t.id, post: p, ref: `${tr.id}:${tr.leadId ? (tr.viceId ? 0 : 'vice') : 'lead'}` }), `${t.name} 入${tr.name}`)) reRender(); return }
      if (await run(send('talent.assign', { talentId: t.id, post: p }), `${t.name} 改任${POST_NAME[p]}`)) reRender() }, { on: t.post === p, dis: locked || t.post === 'away', size: 14 })), 8),
    locked ? para('刚换过岗，一旬内不能再换', pw - 20, { size: 12, color: C.bad }) : null,
    para('管事到据点里点建筑安排；外派在道坛「布道」或招人「寻访」。', pw - 20, { size: 12, color: C.dim }),
    para(`忠诚 ${t.loyalty}${t.loyalty < 40 ? '（低于 40 可能出走）' : ''} · 每旬俸禄钱帛 ${t.salary}${t.idleXun >= 2 ? ` · 已闲 ${t.idleXun} 旬，忠诚在降` : ''}`, pw - 20, { size: 12 })]))
  if (s.pane === '史料') A(section(pw, '史料', [para(t.fame || '史书无载。', pw - 20, { size: 13 }), t.yanyi ? para('（演义人物）', pw - 20, { size: 11, color: C.dim }) : null]))
  const bar = new PIXI.Container()
  const bGift = btn('赏赐', async () => { const env = await run(send('talent.reward', { talentId: t.id })); if (env) { toast(`忠诚 ${env.data.loyalty}`); reRender() } }, { cost: 1, dis: t.rewardedXun === x, h: 40 })
  const bDis = btn('解雇', () => card({ kind: '解雇', title: `让 ${t.name} 走？`, body: t.loyalty >= 70 ? '他对你很忠心，解雇会让其他人寒心（全员忠诚 −2）。' : '他走后名册空出一个位置。', buttons: [btn('留下', closeLayer, { h: 38 }), btn('让他走', async () => { if (await run(send('talent.dismiss', { talentId: t.id }), `${t.name} 离开了`)) { closeLayer(); s.sel = null; reRender() } }, { main: true, h: 38 })] }), { h: 40 })
  const bApp = btn('任命', () => { s.pane = '岗位'; reRender() }, { main: true, h: 40 })
  bApp.x = w - 24 - bApp.bw; bGift.x = bApp.x - 10 - bGift.bw; bDis.x = 0; bar.addChild(bDis, bGift, bApp); add(bar, 12, h - 50)
}

// ===================== 军队 =====================
const UNIT_ICON = { daozhong: 1, daodun: 2, maoji: 3, gong: 4, nu: 5, jiashi: 6, lishi: 7 }
const CONSCRIPT = { stop: '停征', normal: '常征', urgent: '急征' }, VET = ['新兵', '老兵', '精锐'], TIER = { 1: '一阶', 2: '二阶', 3: '三阶', 4: '四阶' }
const dots = (lv, cap) => [1, 2, 3, 4, 5].map(k => k <= lv ? '●' : k <= cap ? '○' : '·').join('')
VIEWS.军队 = () => {
  const s = st.军队, A = store.get('army'), P = store.get('player'), { w, h } = frame
  if (s.i >= A.troops.length) s.i = 0
  const tr = A.troops[s.i], L = tr.leadId && roster().find(t => t.id === tr.leadId), D = tr.viceId && roster().find(t => t.id === tr.viceId), accum = P.phase === 'accum'
  // 标题：部队切换
  add(btn('‹', () => { s.i = (s.i + A.troops.length - 1) % A.troops.length; reRender() }, { h: 34, w: 44 }), 12, 4)
  const tt = add(fitText(text(`${tr.name} · ${tr.org}`, { size: 18, color: 0xf6e3b4, bold: true }), w - 136), 0, 10); tt.x = w / 2 - tt.width / 2
  add(btn('›', () => { s.i = (s.i + 1) % A.troops.length; reRender() }, { h: 34, w: 44 }), w - 56, 4)
  // 顶部汇总：兵种色条、平均军纪、每旬粮耗（大纲第十三节）
  const all = A.troops.reduce((m, t) => { for (const [k, v] of Object.entries(t.units)) m[k] = (m[k] || 0) + v; return m }, {}), tot = Object.values(all).reduce((a, b) => a + b, 0) || 1
  const COL = [0xb0a080, 0xb0281c, 0x3a6a9a, 0x3a8a3a, 0x7a3a9a, 0x5a5a5a, 0xe3ad2e]
  const sumBar = new PIXI.Container(); let sx = 0; cfg().units.forEach((u, n) => { const v = all[u.key] || 0; if (!v) return; const bw = (w - 24) * v / tot; sumBar.addChild(rect(bw, 10, COL[n % COL.length])).x = sx; sx += bw })
  add(sumBar, 12, 44)
  add(fitText(text(`全军 ${nf(tot === 1 ? 0 : tot)} 人 · 平均军纪 ${Math.round(A.troops.reduce((a, t) => a + (t.morale || 0), 0) / A.troops.length)} · 每旬粮耗 ${nf(A.troops.reduce((a, t) => a + (t.grain || 0), 0))}`, { size: 11, color: 0xd9c08a }), w - 24), 12, 58)
  // 主将副将
  const slot = (t, label, which) => { const c = hstack([medal(t, 50), para(`${label}\n${t ? t.name : '空 ×' + (which === 'lead' ? '0.85' : '0.9')}`, 90, { size: 12, color: t ? 0xf3e3bd : 0xffb38a, bold: true })], 6); c.hitArea = new PIXI.Rectangle(0, 0, 148, 54); return tappable(c, () => pickTalent(which === 'lead' ? '选主将' : '选副将', async t2 => { const q = (await quote('army.quote', { troopId: tr.id, [which === 'lead' ? 'leadId' : 'viceId']: t2.id })).data; if (await run(send('talent.assign', { talentId: t2.id, post: 'officer', ref: `${tr.id}:${which}` }), `${t2.name} 任${label}，战力 ${nf(q?.power)}`)) reRender() }, t2 => t2.post !== 'away' && t2.id !== tr.leadId && t2.id !== tr.viceId)) }
  add(slot(L, '主将', 'lead'), 12, 78); add(slot(D, '副将', 'vice'), 166, 78)
  add(para(`${tr.state === 'away' ? '出征' : '驻守'}\n军纪 ${tr.morale}`, 70, { size: 12, color: 0xf3e3bd, bold: true }), w - 80, 82)
  s.tab = '编队'
  const pw = w - 24, sc = add(scroller(pw, h - 226), 12, 136), A2 = (n, gap = 8) => { n.y = sc._y || 0; sc.inner.addChild(n); sc._y = n.y + (n.bh || n.height) + gap }
  if (s.tab === '编队') {
    // 兵牌（R-24-05）：一队 50 人，攻坞时按队放兵；这里看每个兵种有几队、各管什么
    const SPR = { daozhong: 1, lishi: 1, daodun: 2, jiashi: 2, maoji: 3, qi: 3, gong: 4, nu: 4 }, CAP = { daozhong: 4, daodun: 3, maoji: 2, gong: 3 }
    const ROLE = { daozhong: '人多不怕死，见什么打什么；吸引箭楼', daodun: '举盾破门、拔楼；挨箭减半', maoji: '专打出来迎战的部曲、拦骑兵', gong: '站远处射人射楼；怕近身', nu: '射得远（后续幕开放）', jiashi: '重甲（后续幕开放）', lishi: '太平道精锐（后续幕开放）' }
    const pool = Object.entries(tr.units).filter(([, v]) => v > 0)
    if (!pool.length) A2(para('这支部队还没有兵。去校场征兵。', pw, { color: 0xd9c08a }))
    for (const [k, v] of pool) {
      const c = new PIXI.Container()
      const nm = text(`${cfg().units.find(u => u.key === k)?.name || k}  ${nf(v)} 人`, { size: 15, color: C.ink, bold: true, wrap: pw - 100 }); nm.x = 84; nm.y = 10
      const flagY = nm.y + nm.height + 6
      const sq = Math.floor(v / 50), out = CAP[k] ? Math.min(CAP[k], sq) : 0
      const t2 = para(`${sq} 队${CAP[k] ? `，攻坞能出 ${out} 队（红旗）` : '（第一幕攻坞不出）'} · ${ROLE[k] || ''}`, pw - 100, { size: 11, color: C.dim }); t2.x = 84; t2.y = flagY + 28
      const bh = Math.max(100, t2.y + t2.height + 12); c.addChild(paper(pw, bh, { r: 8 }))
      const im = sprite(`assets/units/unit_${SPR[k] || 1}.webp`, { h: 80, ax: .5, ay: 1 }); im.x = 40; im.y = bh - 6; c.addChild(im)
      c.addChild(nm)
      for (let n = 0; n < Math.min(sq, 12); n++) { const f = new PIXI.Graphics(); f.beginFill(n < out ? 0xb3261b : 0x9a8a70).drawRect(0, 0, 12, 16).endFill().beginFill(0x3a2414).drawRect(-2, 0, 2, 22).endFill(); f.x = 86 + n * 18; f.y = flagY; c.addChild(f) }
      c.addChild(t2)
      c.bh = bh; A2(c)
    }
    const LV = tr.lineupView
    A2(section(pw, `战力 ${nf(tr.power)} · ${tr.scale} · ${tr.quality}`, [para(`粮 ${nf(tr.grain)}/旬 · 老练：${VET[Math.min(2, tr.veteran || 0)]}（胜 ${tr.wins || 0} 仗） · 军纪 ${tr.morale}
克制：刀盾克墙上弓手，弓手、矛戟克部曲，矛戟克骑兵（×1.3）${LV ? `
守城三营：${LV.camps.map(cp => `${cp.unitName}${cp.genName ? '·' + cp.genName : ''}`).join(' / ')}` : ''}`, pw - 20, { size: 12 })]))
    A2(flow([btn('守城三营按军师的意思编', async () => { const e = await run(send('army.lineup', { troopId: tr.id, auto: true }), '按军师的意思编好了'); if (e) reRender() }, { h: 36 })], pw, 8))
    if (A.troops.length > 1) A2(flow(A.troops.filter(x => x.id !== tr.id).map(x => chip(`道众 100 → ${x.name}`, async () => { if (await run(send('army.transfer', { fromId: tr.id, toId: x.id, unit: 'daozhong', count: 100 }), '已调兵')) reRender() })), pw))
  }
  if (s.tab === '练兵') {
    A2(section(pw, '征兵（每旬从信众里补兵员）', [hstack(Object.entries(CONSCRIPT).map(([k, v]) => chip(v, async () => { if (await run(send('army.conscript', { mode: k }), '征兵改为' + v)) reRender() }, { on: A.conscript === k, size: 14 })), 8), para('急征补得快，但道心下降、信众流失。', pw - 20, { size: 11, color: C.dim })]))
    A2(section(pw, `操练（上限 ${A.drillCap} 级，看校场）`, [flow(cfg().units.filter(u => (tr.units[u.key] || 0) > 0).map(u => chip(`${u.name} ${dots(A.drill[u.key] || 1, A.drillCap)} ↑`, async () => { const env = await run(send('army.drill', { unit: u.key })); if (env) { toast(`操练 ${env.data.level} 级`); reRender() } }, { dis: (A.drill[u.key] || 1) >= A.drillCap })), pw - 20)]))
    A2(section(pw, `训练槽 ${A.slots.length}/${A.slotCount}`, A.slots.map(x => para(`${cfg().units.find(u => u.key === x.unit).name} ${x.count} · 还要 ${fmt(left(x.dueAt))}`, pw - 20, { size: 12 }))))
  }
  if (s.tab === '军械') { A2(flow(['weapon', 'bow', 'crossbow', 'armor', 'iron'].map(k => para(`${resName(k)}  ${nf(A.stock[k])}`, (pw - 20) / 2, { size: 15, color: 0xf3e3bd, bold: true })), pw, 8)); A2(para('兵器、弓由铁匠铺和军械坊产出；弩、甲要铁匠铺高等级。换装每 100 人耗 100 件。', pw, { size: 12, color: 0xd9c08a })) }
  if (s.tab === '精锐') { A2(section(pw, '黄巾力士', [para(`太平道坛 5 级、道心 70 以上可从道众训练。道心 ${Math.round(P.stats.daoXin)} / 70`, pw - 20, { size: 12 })])); A2(section(pw, '甲士', [para('只能由老兵（刀盾、矛戟）换装；要武库与校场 7 级。', pw - 20, { size: 12 })])) }
  const bNew = btn(A.troops.length < A.troopCap ? `新建部队 ${A.troops.length}/${A.troopCap}` : `部队 ${A.troops.length}/${A.troopCap}`, async () => { const env = await run(send('army.formation', { name: ['前部', '后部', '左营', '右营'][A.troops.length - 1] || '新军' }), '新建部队'); if (env) { s.i = store.get('army').troops.length - 1; reRender() } }, { h: 40, dis: A.troops.length >= A.troopCap })
  add(bNew, 12, h - 82)
  const go = text(accum ? '暗中编伍：去城里的藏兵窖、道坛' : '征兵、操练、换装：去城里的校场、武库', { size: 12, color: 0xd9c08a, bold: true, wrap: w - 24 }); add(go, 12, h - 34)
}

// ===================== 天下 =====================
const TOK = s => s.kind === 'home' ? 'tok_home' : s.friendly || s.kind === 'village' ? 'tok_yellow' : ['city', 'wubao', 'player'].includes(s.kind) ? 'tok_red' : 'tok_grey'
const ACTS = s => s.kind === 'wubao' ? [['侦察', 'scout'], ...(s.scouted ? [['进坞看看', 'visit']] : []), ['出兵', 'attack']] : s.kind === 'home' ? [] : s.kind === 'village' ? [['侦察', 'scout'], ['征粮', 'raid']] : s.friendly ? [['侦察', 'scout']] : s.id === 'changshe' ? [['侦察', 'scout'], ['赴援长社', 'campaign']] : [['侦察', 'scout'], ['出兵', 'attack']]
VIEWS.郡图 = () => VIEWS.天下()
VIEWS.天下 = () => {
  const s = st.天下, W = store.get('world'), P = store.get('player'), { w, h } = frame, home = W.sites[0]
  if (store.get('stronghold')?.kind === 'wubao') { const bk = btn('回到我的县城', async () => { if (await run(send('demo.visit', {}))) { frame.onNav('城池') } }, { main: true, h: 32, size: 12 }); add(bk, w - 12 - bk.bw, 52) }
  add(tabsBar(['郡图', '各方', '阵营', '榜单', '天下'], s.tab, t => { s.tab = t; s.pin = null; reRender() }, { w: w - 24, dots: { 各方: (store.get('powers')?.intents || []).some(i => i.inXun <= 1 && !i.chosen) } }), 12, 4)
  const top = 44
  if (s.tab === '各方') return renderSituation(box, 0, top, w - 24 + 12, h - top - 4, reRender).x = 6
  if (s.tab === '郡图') {
    const size = Math.min(w - 24, h - top - 160), V = s.zoom === 'all' ? mapView(1, [50, 50]) : mapView(3.2, [home.x, home.y - 4])
    const mapBox = add(new PIXI.Container(), (w - size) / 2, top)
    const mapMask = rect(size, size, 0xffffff); mapBox.addChild(mapMask); mapBox.mask = mapMask
    const cm = cfg().countyMap; if (cm) mapBox.addChild(drawCountyMap(cm, V, size))
    const fsLv = Math.max(0, ...store.get('stronghold').plots.filter(p => p.key === 'fengsui').map(p => p.level))
    if (cm?.hex) { const hm = new PIXI.Graphics().beginFill(0xffffff).drawRect(0, 0, size, size).endFill(); const hg = drawHex(cm.hex, V, size, { c: [home.x, home.y], r: 9 + fsLv * 1.5 }); hg.mask = hm; mapBox.addChild(hm, hg) }
    mapBox.addChild(new PIXI.Graphics().lineStyle(2, 0x5b3a1e).drawRect(0, 0, size, size))
    const pr = x => project([x.x, x.y], V, size)
    const hp = i => project(hexCenter(cm.hex, i), V, size)
    // 郡兵讨伐：路线、当前位置、几时到；点它侦察或截击
    for (const f of W.foes || []) {
      if (!f.seen) continue
      const g = new PIXI.Graphics().lineStyle(2.5, 0xb0281c, .85); f.route.forEach((i, n) => { const [a1, b1] = hp(i); n ? g.lineTo(a1, b1) : g.moveTo(a1, b1) }); mapBox.addChild(g)
      const k = Math.max(0, Math.min(1, 1 - left(f.arriveAt) / Math.max(1, f.arriveAt - f.departAt))), at = f.route[Math.min(f.route.length - 1, Math.floor(k * (f.route.length - 1)))], [fx, fy] = hp(at)
      const tk = new PIXI.Container(); tk.x = fx; tk.y = fy; tk.addChild(new PIXI.Graphics().beginFill(0xb0281c).lineStyle(2, 0xfff1d0).drawCircle(0, 0, 9).endFill())
      const tt = text(`郡兵 ${nf(f.men)} · ${fmt(left(f.arriveAt))}后到`, { size: 10, color: 0xfff1d0, bold: true }); const tb = rect(tt.width + 8, 16, 0x6a1a10, { r: 3 }); tb.x = 10; tb.y = -8; tt.x = 14; tt.y = -7; tk.addChild(tb, tt)
      tappable(tk, () => card({ kind: '郡兵讨伐', title: `郡兵约 ${nf(f.men)} 人`, body: `沿大路向本城来，${fmt(left(f.arriveAt))}后到城下。可以派斥候看清楚（证据进卷宗，廷议时能拿来对质），或者半路截击：挑一处对我有利的地形设伏。`,
        buttons: [btn('侦察', async () => { const e = await run(send('map.scout', { foeId: f.id }), '斥候出发了'); if (e) { closeLayer(); toast(`斥候回报：约 ${nf(e.data.men)} 人`) } }, { cost: 1, h: 38 }), btn('截击', () => { closeLayer(); sortie(null, 'intercept', f) }, { main: true, cost: 2, h: 38 })] }))
      mapBox.addChild(tk)
    }
    for (const m of W.marches) if (m.route) { const g = new PIXI.Graphics().lineStyle(2, 0x2a6a2a, .9); m.route.forEach((i, n) => { const [a1, b1] = hp(i); n ? g.lineTo(a1, b1) : g.moveTo(a1, b1) }); mapBox.addChild(g) }
    for (const m of W.marches) { const t = W.sites.find(x => x.id === m.siteId); if (!t || m.route) continue; const [a, b] = pr(home), [c, d] = pr(t), k = Math.max(0, Math.min(1, 1 - left(m.arriveAt) / Math.max(1, m.arriveAt - m.departAt))); const g = new PIXI.Graphics().lineStyle(2, 0xb0281c, .9).moveTo(a, b).lineTo(c, d); mapBox.addChild(g); const tk = sprite('assets/ui2/tok_army.webp', { w: 34 }); tk.x = a + (c - a) * k; tk.y = b + (d - b) * k; mapBox.addChild(tk) }
    for (const x of W.sites) { const [a, b] = pr(x); if (a < -10 || b < -10 || a > size + 10 || b > size + 10) continue
      const pin = new PIXI.Container(); pin.x = a; pin.y = b; const sz = x.kind === 'home' ? 46 : V.z < 2 && x.kind === 'village' ? 22 : 30; const im = sprite(`assets/ui2/${TOK(x)}.webp`, { w: sz }); pin.addChild(im)
      const t = text(x.name, { size: 10, color: C.ink, bold: true }), tb = rect(t.width + 6, t.height + 1, 0xf0e0be, { r: 2, line: [1, s.pin === x.id ? C.red2 : 0x5b3a1e] }); tb.x = -tb.width / 2; tb.y = 2; t.x = -t.width / 2; t.y = 2.5; pin.addChild(tb, t)
      tappable(pin, () => { s.pin = x.id; reRender() }); mapBox.addChild(pin) }
    const zb = btn(s.zoom === 'all' ? '看近郊' : '看全郡', () => { s.zoom = s.zoom === 'all' ? 'near' : 'all'; reRender() }, { h: 30, size: 12 }); add(zb, (w - size) / 2 + 8, top + 8)
    add(para(`${s.zoom === 'all' ? '南阳郡北部—颍川郡 · 东西约二百一十公里' : '近郊 · 东西约六十公里'} · 草寇都在山里、卡在县与县之间的路上`, w - 24, { size: 11, color: 0xd9c08a }), 12, top + size + 6)
    if (W.faction && !P.flags?.changshe) { const bc = btn('④ 长社之围：赴援长社', goChangshe, { main: true, h: 34, cost: 2 }); add(bc, (w - bc.bw) / 2, top + size - 44) }   // 长社在郡图画面外，新玩家找不到（全链路试玩）
    if (!s.pin) awayStrip(w, top + size + 26)   // 放在地图下面，不压图
    const p = s.pin && W.sites.find(x => x.id === s.pin)
    if (p) {
      const est = x => x.power ? `约 ${nf(x.power.mid)}（${nf(x.power.min)}～${nf(x.power.max)}，准确度 ${x.power.accuracy}%）` : ''
      const info = section(w - 24, p.name, [para(`${p.owner || p.note || ''}${p.kind === 'home' ? ' · 你的据点' : ' · 战力 ' + est(p)}`, w - 44, { size: 12 }), hstack(ACTS(p).map(([l, a]) => btn(l, async () => {
        if (a === 'visit') { if (await run(send('demo.visit', { target: 'fan' }))) { st.天下.pin = null; frame.onNav('城池'); toast('樊家坞 · 点郡图回到自己的城') } return }   // 演示：看坞堡版图（战斗设计第八节）
        if (a === 'scout') { const env = await run(send('map.scout', { siteId: p.id })); if (env) { toast(`斥候回报：约 ${nf(env.data.power.mid)}，准确度 ${env.data.power.accuracy}%`); reRender() } return }
        if (a === 'attack' && p.kind === 'wubao') return pickRoute(p)
        if (a === 'campaign') return goChangshe()   // 长社之围：在长社城下真打
        sortie(p, a) }, { h: 34, main: a !== 'scout' && a !== 'visit', cost: a === 'scout' ? 1 : a === 'visit' ? 0 : 2 })), 8)])
      add(info, 12, h - info.bh - 6)
    }
  }
  if (s.tab === '阵营') {
    const F = W.faction
    const RI = P.rankInfo, nodes = [para(`${P.flags?.campGov ? '官府 · 县尉佐吏' : '黄巾 · ' + P.rank}\n位阶按信众：1000 渠帅、3000 小方、7000 大方。但郡里每级有名额，信众够了还得排得进去。`, w - 44, { size: 13 }), ...(RI ? RI.tiers.map(t => para(`${t.title}（${t.quota} 个名额，信众 ${nf(t.need)}）：${t.holders.join('、') || '空缺'}`, w - 44, { size: 12, color: t.holders.some(h => h.endsWith('（你）')) ? 0xa32b1f : C.ink })) : []), ...(RI?.blocked ? [para('你的信众够渠帅了，但名额被别人占着：要么多拉信众挤上去，要么等他们出事。', w - 44, { size: 12, color: C.red2 })] : [])]
    if (F) nodes.push(para(F.campaign, w - 44, { size: 15, bold: true }), vsBar(w - 44, F.us, F.them, `黄巾 ${nf(F.us)}`, `官军 ${nf(F.them)}`), para(`你已出兵战力 ${nf(F.mine)} · 第 ${F.endsAtXun} 旬结算`, w - 44, { size: 12 }), btn('赴援长社', goChangshe, { main: true, cost: 2, h: 38, dis: !!P.flags?.changshe }))
    else nodes.push(para('④ 长社之围开始后，这里显示全服黄巾与官军的兵力对比。', w - 44, { size: 12, color: C.dim }))
    if (P.phase === 'accum') { const MO = P.mole, cl = MO?.clues || []
      nodes.unshift(para(`风声 ${Math.round(P.stats.pressure)}。${cl.length ? '最近的风声：\n' + cl.slice(-3).map(c => '· ' + c).join('\n') : P.moleDone === 'caught' ? '告密的线已经断了。' : P.moleDone === 'reported' ? '已经有弟子告发过你了。' : '暂时没听到什么。'}`, w - 44, { size: 12, color: cl.length ? C.red2 : C.ink }),
        btn(P.flags?.confessed ? '已经自首' : '到县廷自首', () => card({ kind: '自首', title: '到县廷自首？', body: '交出名册，官府不再追究：风声清零，告密的威胁也没了。\n代价：道心 −25，信众散去三成；史书上这一节朱笔改写。', vertical: true, buttons: [btn('自首', async () => { if (await run(send('lord.confess', {}), '你自首了')) { closeLayer(); reRender() } }, { main: true, h: 38 }), btn('再想想', closeLayer, { h: 36 })] }), { h: 34, dis: !!P.flags?.confessed })) }
    add(section(w - 24, '阵营', nodes), 12, top)
  }
  if (s.tab === '榜单') {   // 郡内六个机器人玩家与各方（成品审核：战功决定第二幕起点）
    const RK = P.ranks || {}, col = (title, list, x, cw) => { const rows = (list || []).slice(0, 10).map((r, i) => para(`${i + 1}. ${r.name}　${nf(r.v)}${r.npc ? '（势力）' : ''}`, cw - 20, { size: 12, color: r.me ? 0xa32b1f : C.ink, bold: !!r.me })); add(section(cw, title, rows), x, top) }
    const cw = (w - 32) / 2; col('战功榜（威望）', RK.战功, 12, cw); col('郡内势力榜（兵力）', RK.势力, 20 + cw, cw)
  }
  if (s.tab === '天下') {
    const ZH = [['幽', 62, 10, 1], ['并', 40, 24, 0], ['冀', 60, 24, 1], ['青', 80, 28, 1], ['凉', 14, 34, 0], ['司隶', 40, 40, 0], ['兖', 62, 40, 1], ['徐', 82, 46, 1], ['豫', 62, 55, 1], ['益', 18, 62, 0], ['荆', 42, 70, 1], ['扬', 72, 72, 1], ['交', 42, 90, 0]]
    const size = Math.min(w - 24, h - top - 40), m = add(new PIXI.Container(), (w - size) / 2, top); m.addChild(paper(size, size, { r: 6 }))
    for (const [n, x, y, on] of ZH) { const b = rect(size * .18, size * .12, on ? 0xe3ad2e : 0xcdbb92, { r: 3, line: [1, 0x5b3a1e] }); b.x = x / 100 * size - size * .09; b.y = y / 100 * size - size * .06; const t = text(n, { size: 13, color: C.ink, bold: true }); t.x = b.x + size * .09 - t.width / 2; t.y = b.y + size * .06 - t.height / 2; m.addChild(b, t) }
    const dot = new PIXI.Graphics().beginFill(0xa32b1f).drawCircle(size * .5, size * .62, 5).endFill(); m.addChild(dot)
    add(para('黄色为黄巾起事八州 · 你在南阳—颍川之间 · 只看不操作', w - 24, { size: 11, color: 0xd9c08a }), 12, top + size + 6)
  }
}
// 郡图上线第一眼：你不在的这几个时辰郡里出了什么事（玩法呈现设计 · 支柱一「活的天下」）
const HOME_TAGS = ['建造', '完工', '升级', '抉择', '招人', '积累期', '廷议', '升帐']
function awayStrip(w, y) {
  const x = store.meta.xunIndex; if (awaySeen === x) return
  const lines = (store.get('log') || []).filter(l => l.xun >= x - 2 && !HOME_TAGS.includes(l.tag) && !/^节点开始/.test(l.text) && !/^[①-⑦]/.test(l.tag)).slice(0, 3); if (!lines.length) return
  const c = new PIXI.Container(), cw = w - 24, rows = lines.map(l => para(`· ${l.tag}：${l.text}`, cw - 70, { size: 12, lh: 18 }))
  const hgt = Math.max(76, rows.reduce((a, r) => a + r.height, 0) + 16)
  c.addChild(paper(cw, hgt, { r: 6, line: 0x6b4a22 }))
  const lab = text('你\n不\n在\n时', { size: 13, color: C.red2, bold: true, lh: 15 }); lab.x = 10; lab.y = 6; c.addChild(lab)
  let yy = 8; for (const r of rows) { r.x = 34; r.y = yy; c.addChild(r); yy += r.height }
  const k = text('收起', { size: 12, color: C.dim, bold: true }); k.x = cw - k.width - 10; k.y = hgt - 20; c.addChild(k); tappable(k, () => { awaySeen = x; reRender() })
  add(c, 12, y)
}
// 攻坞：先选从哪条路过去（战斗设计第八节第 5 小节）。路线决定布兵区和坞里有没有警觉
const ROUTE_TXT = [['road', '大路（东）', '快，正对坞门，冲车能推；一定被土丘哨看见：墙上满员，骑从会绕到背后'], ['forest', '林中小路（北）', '不易被发现，墙上只有一半人；隔着水壕过不去，要绕到东门'], ['ford', '涉水（西）', '过浅滩打后门、马厩，出其不意；过水又慢又挨射，冲车推不过去']]
globalThis.__pickRoute = site => pickRoute(site)
// 兵太少时军师劝阻（全链路试玩：带一两队兵去攻坞只会白送）；仍可执意出兵
function fewMen(go, name) {
  const A = store.get('army'), tr = A?.troops?.find(t => t.state === 'idle') || A?.troops?.[0], men = tr ? Object.values(tr.units || {}).reduce((a, b) => a + (+b || 0), 0) : 0
  if (men >= 300) return go()
  const who = (store.get('talent')?.roster || []).find(t => t.post === 'advisor')?.name || '军师'
  card({ kind: '军师劝阻', title: `${who}拦住了你`, body: `本部能上阵的只有 ${men} 人${men < 50 ? '，凑不满一队' : `，不到 ${Math.ceil(300 / 50)} 队`}。${name}墙高人多，这点人去了只是白送。
先在校场练兵、征兵，凑够三百人再去不迟。`, vertical: true,
    buttons: [btn('听军师的，先练兵', closeLayer, { main: true, h: 38 }), btn('执意出兵', () => { closeLayer(); go() }, { h: 36 })] })
}
async function goChangshe() { fewMen(async () => { const env = await run(send('siege.start', { siteId: 'changshe', route: 'changshe' })); if (env) { st.天下.pin = null; globalThis.__enterSiege?.() } }, '长社城') }   // 会议厅帐中记直接出兵用
function pickRoute(site) { fewMen(() => pickRoute0(site), site.name) }
function pickRoute0(site) {
  card({ kind: '出兵', title: `攻${site.name}：走哪条路？`, body: ROUTE_TXT.map(([, n, t]) => `${n}：${t}。`).join('\n') + '\n路线定了就改不了。政令 −2。', vertical: true,
    buttons: [...ROUTE_TXT.map(([k, n]) => btn(`走${n}`, async () => { closeLayer(); const env = await run(send('siege.start', { siteId: site.id, route: k })); if (env) { st.天下.pin = null; globalThis.__enterSiege?.() } }, { w: view().VW - 64, h: 40, size: 13, main: k === 'road' })), btn('再想想', closeLayer, { h: 36 })] })
}
function sortie(site, intent, foe = null, sneak = false) {
  const A = store.get('army'), ready = A.troops.filter(t => t.state === 'idle' && t.men), { VW, VH } = view()
  const S = sheet(site ? site.name : '截击郡兵', { h: Math.round(VH * .5) }), sc = scroller(VW - 24, S.bodyH); sc.x = 12; S.body.addChild(sc)
  let y = 0
  if (!ready.length) sc.inner.addChild(para('没有可出征的部队', VW - 24, { color: 0xd9c08a }))
  for (const t of ready) { const r = section(VW - 24, `${t.name}  战力 ${nf(t.power)}`, [para(`${nf(t.men)} 人 · ${t.scale} · ${t.quality}`, VW - 44, { size: 12 })]); r.y = y; y += r.bh + 8; sc.inner.addChild(r)
    tappable(r, async () => {
      const show = async sk => {
        const q = (await quote('march.quote', { troopId: t.id, siteId: site?.id, intent, foeId: foe?.id, sneak: sk })).data
        closeLayer()
        const lines = [q.foe ? `敌估计 ${nf(q.foe.min)}～${nf(q.foe.max)}（准确度 ${q.foe.accuracy}%）` : '', `${intent === 'intercept' ? '设伏地点' : '战场'}地形：${q.terrain} · 路程 ${q.xun} 旬 · 粮耗 ${nf(q.grain)}`,
          `路线：${q.hexes || '—'} 格${q.road ? `，大路 ${q.road} 格` : ''}${q.mountain ? `，山地丘陵 ${q.mountain} 格` : ''}${q.passes?.length ? `，过${q.passes.join('、')}` : ''}`, q.note || '', `军师：${q.advice}（把握 ${q.confidence}）`, q.reason ? q.reason.text : ''].filter(Boolean)
        card({ kind: intent === 'intercept' ? '截击预估' : '出兵预估', title: site ? site.name : '截击郡兵', extra: [vsBar(VW - 64, q.me || 1, q.foe?.mid || 1, `我 ${nf(q.me)}`, `敌 约 ${nf(q.foe?.mid)}`), para(lines.join('\n'), VW - 64, { size: 13 })],
          buttons: [btn('换部队', () => { closeLayer(); sortie(site, intent, foe) }, { h: 38 }), ...(intent !== 'intercept' ? [btn(sk ? '走大路' : '避开大路', () => show(!sk), { h: 38 })] : []), btn('出发', async () => { if (await run(send('march', { troopId: t.id, siteId: site?.id, intent, foeId: foe?.id, sneak: sk }), '出发')) { closeLayer(); st.天下.pin = null; refreshPage() } }, { main: true, cost: 2, dis: !q.can, h: 38 })] })
      }
      show(sneak)
    }) }
}

// ===================== 军情 =====================
VIEWS.军情 = () => {
  const s = st.军情, Adv = store.get('advisor'), ev = store.get('events').pending, log = store.get('log') || [], { w, h } = frame
  const top = 44
  const pw = w - 24, sc = add(scroller(pw, h - top - 10), 12, top), A = (n, gap = 8) => { n.y = sc._y || 0; sc.inner.addChild(n); sc._y = n.y + (n.bh || n.height) + gap }
  if (s.tab === '事件') { if (!ev.length) A(para('没有待办。据点里头顶带「！」的小人也能点开。', pw, { color: 0xd9c08a }))
    for (const e of ev) { const r = section(pw, `${e.kind === 'major' ? '〔大〕' : '〔小〕'} ${e.title}`, [para(`剩 ${fmt(left(e.expireAt))} · 点开处理`, pw - 20, { size: 12, color: C.dim })]); A(r); tappable(r, () => openEvent(e)) } }
  if (s.tab === '战报') { if (!log.length) A(para('还没有记录。', pw, { color: 0xd9c08a })); for (const l of log.slice(0, 60)) A(section(pw, `第${l.xun}旬 · ${l.tag}`, [para(l.text, pw - 20, { size: 12 })]), 6) }
  if (s.tab === '入门') for (const [a, b] of [['政令', '上限 12，每旬恢复 6；建造、出兵、符水、招人、应对局势都要花。'], ['资源', '每旬自动到账，建筑头上的气泡只是显示。离线最多累积约 1.6 旬。'], ['各方', '郡里七方每旬都在动；郡图 → 各方里看谁要来、几旬到。怎么应对，升帐和众人议，或者自己拍案。不管的按最坏情况落地。'], ['道心', '低于 40 有人摘黄巾、可能骚乱；70 以上可练黄巾力士。'], ['追剿', '25 有斥候，50 点烽火，60 起郡府会派兵讨伐（提前两旬露出来）。'], ['军师', '汇报来自探子和传言，会说错。看城里「！」小人、去郡图侦察可以核对，不对就质问。']]) A(section(pw, a, [para(b, pw - 20, { size: 13 })]))
}
