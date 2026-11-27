// 小游戏版四个导航页（人才 / 军队 / 天下 / 军情）。只读 store、只发命令和报价。对照网页版 src/ui/pages.js。
import { PIXI, sprite, text, rect } from '../px.js'
import { store } from '../../../src/store.js'
import { send, quote, config } from '../../../src/api/index.js'
import { left, fmt } from '../../../src/time.js'
import { C, nf, n1, btn, closeLayer, toast, run, tappable, view, paper, scroller, icon, reasonText, hstack, sheet } from './kit.js'
import { medal, stars, por, fig, talentCard, tabsBar, chip, flow, vsBar, chart, section, para, card, POST_NAME } from './common.js'
import { pickTalent } from './plot.js'
import { openRecruit, openEvent, openRefit, openSect, openDefense } from './overlays.js'
import { renderSituation } from './situation.js'
import { drawCountyMap, view as mapView, project } from './countymap.js'
const cfg = () => config()
const resName = k => cfg()?.resNames?.[k] || k
const st = { 人才: { tab: '全部', sel: null, pane: '才干' }, 军队: { tab: '编队', i: 0 }, 天下: { tab: '郡图', pin: null, zoom: 'near' }, 军情: { tab: '局势' } }
const roster = () => store.get('talent').roster
let box = null, frame = null, reRender = null, current = null
export function renderPage(host, name, area, onNav) {
  current = name; reRender = () => renderPage(host, name, area, onNav)
  host.removeChildren(); const { x, y, w, h } = area
  const bgName = { 人才: 'bg_hall', 军队: 'bg_drill', 天下: 'tex_plank', 军情: 'bg_tent' }[name]
  host.addChild(rect(w, h + 60, 0x1c120c)).y = y - 60
  const bg = sprite(`assets/ui2/${bgName}.webp`, { w, ax: 0, ay: 0, alpha: .45 }); bg.y = y; host.addChild(bg)
  box = new PIXI.Container(); box.x = x; box.y = y; host.addChild(box)
  frame = { w, h, onNav }
  VIEWS[name]?.()
}
export const refreshPage = () => reRender?.()
const add = (n, x = 0, y = 0) => { n.x = x; n.y = y; box.addChild(n); return n }

// ===================== 人才 =====================
const FILTER = { 全部: () => true, 在岗: t => ['steward', 'officer', 'advisor'].includes(t.post), 空闲: t => t.post === 'idle', 外派: t => t.post === 'away' }
const lacking = () => store.get('stronghold').plots.filter(p => p.state === 'built' && !p.stewardId && !['fu', 'house', 'shelter', 'gate', 'tower', 'hidepit', 'chapel', 'jingtang', 'farm', 'caiyuan'].includes(p.key)).length
const VIEWS = {}
VIEWS.人才 = () => {
  const s = st.人才, T = store.get('talent'), P = store.get('player'), { w, h } = frame
  if (s.sel != null) { const t = roster().find(x => x.id === s.sel); if (t) return talentDetail(t); s.sel = null }
  const list = roster().filter(FILTER[s.tab]), lack = lacking()
  add(text(`人才 ${roster().length}/${P.caps.roster}`, { size: 18, color: 0xf6e3b4, bold: true }), 12, 6)
  const b1 = btn('宴请', async () => { if (await run(send('talent.banquet', {}), '设宴：全员忠诚 +5，本旬劝降 +10%')) reRender() }, { h: 34, dis: (P.res.wine || 0) < 20 }), b2 = btn('招人' + (T.candidates.length || T.rumors.length ? ' ●' : ''), () => openRecruit(T.rumors.length ? '传闻' : '投奔'), { main: true, h: 34 })
  add(b2, w - 12 - b2.bw, 2); add(b1, w - 22 - b2.bw - b1.bw, 2)
  let y = 44
  if (lack) { const strip = new PIXI.Container(); strip.addChild(rect(w - 24, 30, 0x8a2a1a, { r: 4 })); const t = text(`${lack} 座建筑缺管事 › 去据点点红点的建筑`, { size: 13, color: 0xfff1d0, bold: true }); t.x = 10; t.y = 6; strip.addChild(t); tappable(strip, () => { frame.onNav('据点'); toast('名牌带红点的建筑缺管事，点它安排') }); add(strip, 12, y); y += 38 }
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
    for (const k of t.skills || []) A(section(pw, `${k.name} · ${k.type}`, [para(k.text, pw - 20, { size: 12 }), para(`触发：${k.trigger || '策划未定 · 暂按 AI 择机'}\n代价：${k.cost || '策划未定 · 暂按每战一次'}`, pw - 20, { size: 11, color: C.dim })]))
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
  const tt = add(text(`${tr.name} · ${tr.org}`, { size: 18, color: 0xf6e3b4, bold: true }), 0, 10); tt.x = w / 2 - tt.width / 2
  add(btn('›', () => { s.i = (s.i + 1) % A.troops.length; reRender() }, { h: 34, w: 44 }), w - 56, 4)
  // 顶部汇总：兵种色条、平均军纪、每旬粮耗（大纲第十三节）
  const all = A.troops.reduce((m, t) => { for (const [k, v] of Object.entries(t.units)) m[k] = (m[k] || 0) + v; return m }, {}), tot = Object.values(all).reduce((a, b) => a + b, 0) || 1
  const COL = [0xb0a080, 0xb0281c, 0x3a6a9a, 0x3a8a3a, 0x7a3a9a, 0x5a5a5a, 0xe3ad2e]
  const sumBar = new PIXI.Container(); let sx = 0; cfg().units.forEach((u, n) => { const v = all[u.key] || 0; if (!v) return; const bw = (w - 24) * v / tot; sumBar.addChild(rect(bw, 10, COL[n % COL.length])).x = sx; sx += bw })
  add(sumBar, 12, 44)
  add(text(`全军 ${nf(tot === 1 ? 0 : tot)} 人 · 平均军纪 ${Math.round(A.troops.reduce((a, t) => a + (t.morale || 0), 0) / A.troops.length)} · 每旬粮耗 ${nf(A.troops.reduce((a, t) => a + (t.grain || 0), 0))}`, { size: 11, color: 0xd9c08a }), 12, 58)
  // 主将副将
  const slot = (t, label, which) => { const c = hstack([medal(t, 50), para(`${label}\n${t ? t.name : '空 ×' + (which === 'lead' ? '0.85' : '0.9')}`, 90, { size: 12, color: t ? 0xf3e3bd : 0xffb38a, bold: true })], 6); return tappable(c, () => pickTalent(which === 'lead' ? '选主将' : '选副将', async t2 => { const q = (await quote('army.quote', { troopId: tr.id, [which === 'lead' ? 'leadId' : 'viceId']: t2.id })).data; if (await run(send('talent.assign', { talentId: t2.id, post: 'officer', ref: `${tr.id}:${which}` }), `${t2.name} 任${label}，战力 ${nf(q?.power)}`)) reRender() }, t2 => t2.post !== 'away' && t2.id !== tr.leadId && t2.id !== tr.viceId)) }
  add(slot(L, '主将', 'lead'), 12, 78); add(slot(D, '副将', 'vice'), 166, 78)
  add(para(`${tr.state === 'away' ? '出征' : '驻守'}\n军纪 ${tr.morale}`, 70, { size: 12, color: 0xf3e3bd, bold: true }), w - 80, 82)
  add(tabsBar(['编队', '练兵', '军械', '精锐'], s.tab, t => { s.tab = t; reRender() }, { w: w - 24 }), 12, 136)
  const pw = w - 24, sc = add(scroller(pw, h - 230), 12, 176), A2 = (n, gap = 8) => { n.y = sc._y || 0; sc.inner.addChild(n); sc._y = n.y + (n.bh || n.height) + gap }
  if (s.tab === '编队') {
    const tok = u => { const c = new PIXI.Container(), cw = (pw - 18) / 4; c.addChild(paper(cw, 104, { r: 6 })); const im = sprite(`assets/ui/unit_${UNIT_ICON[u.key]}.webp`, { w: 44, ax: .5, ay: 0 }); im.x = cw / 2; im.y = 4; c.addChild(im); const t1 = text(`${u.name} · ${TIER[u.tier]}`, { size: 11, color: C.ink, bold: true }); t1.x = cw / 2 - t1.width / 2; t1.y = 50; const t2 = text(dots(A.drill[u.key] || 1, A.drillCap), { size: 10, color: C.red }); t2.x = cw / 2 - t2.width / 2; t2.y = 66; const t3 = text(nf(tr.units[u.key] || 0), { size: 14, color: C.ink, bold: true }); t3.x = cw / 2 - t3.width / 2; t3.y = 82; c.addChild(t1, t2, t3); c.bw = cw; c.bh = 104; return c }
    A2(flow(cfg().units.map(tok), pw, 6))
    A2(section(pw, `战力 ${nf(tr.power)} · ${tr.scale} · ${tr.quality}`, [para(`粮 ${nf(tr.grain)}/旬 · 带兵 ${nf(tr.men)}/${nf(tr.cap)}${tr.men > tr.cap ? '（超编）' : ''}\n征兵：${CONSCRIPT[A.conscript] || '停征'} · 训练槽 ${A.slots.length}/${A.slotCount} · 操练上限 ${A.drillCap} 级\n老练：${VET[Math.min(2, tr.veteran || 0)]}（胜 ${tr.wins || 0} 仗${(tr.veteran || 0) < 2 ? `，再胜 ${(tr.veteran ? 8 : 3) - (tr.wins || 0)} 仗升${VET[(tr.veteran || 0) + 1]}` : ''}）${(A.wounded || []).filter(x => x.troopId === tr.id).map(x => ` · 伤兵 ${nf(x.count)} 人第 ${x.backXun} 旬归队`).join('')}`, pw - 20, { size: 12 })]))
    A2(flow([btn(`犒军 · 酒 ${Math.max(1, Math.ceil(P.res.soldiers / 100))} 坛`, async () => { if (await run(send('army.feast', {}), '犒军：军纪 +5、道心 +2')) reRender() }, { h: 36, cost: 1, dis: (P.res.wine || 0) < Math.max(1, Math.ceil(P.res.soldiers / 100)) }),
      ...(accum ? [] : [btn(`守城预案：${(cfg().defensePlans || []).find(d => d.key === P.defensePlan)?.name || '闭门坚守'}`, () => openDefense(reRender), { h: 36 })])], pw, 8))
    A2(flow(tr.officers.map((o, k) => { const t = o && roster().find(x => x.id === o); return chip(`军官 ${k + 1}：${t ? t.name : '空 ×0.8'}`, () => pickTalent('选军官', async t2 => { if (await run(send('talent.assign', { talentId: t2.id, post: 'officer', ref: `${tr.id}:${k}` }))) reRender() })) }), pw))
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
  const bMain = accum ? btn('暗中编伍', () => openSect(), { main: true, h: 40 }) : btn('换装练兵', () => openRefit(), { main: true, h: 40 })
  add(bNew, 12, h - 48); add(bMain, w - 12 - bMain.bw, h - 48)
}

// ===================== 天下 =====================
const TOK = s => s.kind === 'home' ? 'tok_home' : s.friendly || s.kind === 'village' ? 'tok_yellow' : ['city', 'wubao', 'player'].includes(s.kind) ? 'tok_red' : 'tok_grey'
const ACTS = s => s.kind === 'home' ? [] : s.kind === 'village' ? [['侦察', 'scout'], ['征粮', 'raid']] : s.friendly ? [['侦察', 'scout']] : s.id === 'changshe' ? [['侦察', 'scout'], ['赴援长社', 'campaign']] : [['侦察', 'scout'], ['出兵', 'attack']]
VIEWS.天下 = () => {
  const s = st.天下, W = store.get('world'), P = store.get('player'), { w, h } = frame, home = W.sites[0]
  add(tabsBar(['郡图', '阵营', '天下'], s.tab, t => { s.tab = t; s.pin = null; reRender() }, { w: w - 24 }), 12, 4)
  const top = 44
  if (s.tab === '郡图') {
    const size = Math.min(w - 24, h - top - 160), V = s.zoom === 'all' ? mapView(1, [50, 50]) : mapView(3.2, [home.x, home.y - 4])
    const mapBox = add(new PIXI.Container(), (w - size) / 2, top)
    const cm = cfg().countyMap; if (cm) mapBox.addChild(drawCountyMap(cm, V, size)); mapBox.addChild(new PIXI.Graphics().lineStyle(2, 0x5b3a1e).drawRect(0, 0, size, size))
    const pr = x => project([x.x, x.y], V, size)
    for (const m of W.marches) { const t = W.sites.find(x => x.id === m.siteId); if (!t) continue; const [a, b] = pr(home), [c, d] = pr(t), k = Math.max(0, Math.min(1, 1 - left(m.arriveAt) / Math.max(1, m.arriveAt - m.departAt))); const g = new PIXI.Graphics().lineStyle(2, 0xb0281c, .9).moveTo(a, b).lineTo(c, d); mapBox.addChild(g); const tk = sprite('assets/ui2/tok_army.webp', { w: 34 }); tk.x = a + (c - a) * k; tk.y = b + (d - b) * k; mapBox.addChild(tk) }
    for (const x of W.sites) { const [a, b] = pr(x); if (a < -10 || b < -10 || a > size + 10 || b > size + 10) continue
      const pin = new PIXI.Container(); pin.x = a; pin.y = b; const sz = x.kind === 'home' ? 46 : V.z < 2 && x.kind === 'village' ? 22 : 30; const im = sprite(`assets/ui2/${TOK(x)}.webp`, { w: sz }); pin.addChild(im)
      const t = text(x.name, { size: 10, color: C.ink, bold: true }), tb = rect(t.width + 6, t.height + 1, 0xf0e0be, { r: 2, line: [1, s.pin === x.id ? C.red2 : 0x5b3a1e] }); tb.x = -tb.width / 2; tb.y = 2; t.x = -t.width / 2; t.y = 2.5; pin.addChild(tb, t)
      tappable(pin, () => { s.pin = x.id; reRender() }); mapBox.addChild(pin) }
    const zb = btn(s.zoom === 'all' ? '看近郊' : '看全郡', () => { s.zoom = s.zoom === 'all' ? 'near' : 'all'; reRender() }, { h: 30, size: 12 }); add(zb, (w - size) / 2 + 6, top + size - 36)
    add(para(`${s.zoom === 'all' ? '南阳郡北部—颍川郡 · 东西约二百一十公里' : '近郊 · 东西约六十公里'} · 草寇都在山里、卡在县与县之间的路上`, w - 24, { size: 11, color: 0xd9c08a }), 12, top + size + 6)
    const p = s.pin && W.sites.find(x => x.id === s.pin)
    if (p) {
      const est = x => x.power ? `约 ${nf(x.power.mid)}（${nf(x.power.min)}～${nf(x.power.max)}，准确度 ${x.power.accuracy}%）` : ''
      const info = section(w - 24, p.name, [para(`${p.owner || p.note || ''}${p.kind === 'home' ? ' · 你的据点' : ' · 战力 ' + est(p)}`, w - 44, { size: 12 }), hstack(ACTS(p).map(([l, a]) => btn(l, async () => {
        if (a === 'scout') { const env = await run(send('map.scout', { siteId: p.id })); if (env) { toast(`斥候回报：约 ${nf(env.data.power.mid)}，准确度 ${env.data.power.accuracy}%`); reRender() } return }
        sortie(p, a) }, { h: 34, main: a !== 'scout', cost: a === 'scout' ? 1 : 2 })), 8)])
      add(info, 12, h - info.bh - 6)
    }
  }
  if (s.tab === '阵营') {
    const F = W.faction
    const nodes = [para(`黄巾 · ${P.rank}\n位阶按信众：1000 渠帅、3000 小方、7000 大方。品级越高，名人越多、越能参加大战。`, w - 44, { size: 13 })]
    if (F) nodes.push(para(F.campaign, w - 44, { size: 15, bold: true }), vsBar(w - 44, F.us, F.them, `黄巾 ${nf(F.us)}`, `官军 ${nf(F.them)}`), para(`你已出兵战力 ${nf(F.mine)} · 第 ${F.endsAtXun} 旬结算`, w - 44, { size: 12 }), btn('出兵长社', () => sortie(W.sites.find(x => x.id === 'changshe'), 'campaign'), { main: true, cost: 2, h: 38 }))
    else nodes.push(para('④ 长社之围开始后，这里显示全服黄巾与官军的兵力对比。', w - 44, { size: 12, color: C.dim }))
    add(section(w - 24, '阵营', nodes), 12, top)
  }
  if (s.tab === '天下') {
    const ZH = [['幽', 62, 10, 1], ['并', 40, 24, 0], ['冀', 60, 24, 1], ['青', 80, 28, 1], ['凉', 14, 34, 0], ['司隶', 40, 40, 0], ['兖', 62, 40, 1], ['徐', 82, 46, 1], ['豫', 62, 55, 1], ['益', 18, 62, 0], ['荆', 42, 70, 1], ['扬', 72, 72, 1], ['交', 42, 90, 0]]
    const size = Math.min(w - 24, h - top - 40), m = add(new PIXI.Container(), (w - size) / 2, top); m.addChild(paper(size, size, { r: 6 }))
    for (const [n, x, y, on] of ZH) { const b = rect(size * .18, size * .12, on ? 0xe3ad2e : 0xcdbb92, { r: 3, line: [1, 0x5b3a1e] }); b.x = x / 100 * size - size * .09; b.y = y / 100 * size - size * .06; const t = text(n, { size: 13, color: C.ink, bold: true }); t.x = b.x + size * .09 - t.width / 2; t.y = b.y + size * .06 - t.height / 2; m.addChild(b, t) }
    const dot = new PIXI.Graphics().beginFill(0xa32b1f).drawCircle(size * .5, size * .62, 5).endFill(); m.addChild(dot)
    add(para('黄色为黄巾起事八州 · 你在南阳—颍川之间 · 只看不操作', w - 24, { size: 11, color: 0xd9c08a }), 12, top + size + 6)
  }
}
function sortie(site, intent) {
  const A = store.get('army'), ready = A.troops.filter(t => t.state === 'idle' && t.men), { VW, VH } = view()
  const S = sheet(site.name, { h: Math.round(VH * .5) }), sc = scroller(VW - 24, S.bodyH); sc.x = 12; S.body.addChild(sc)
  let y = 0
  if (!ready.length) sc.inner.addChild(para('没有可出征的部队', VW - 24, { color: 0xd9c08a }))
  for (const t of ready) { const r = section(VW - 24, `${t.name}  战力 ${nf(t.power)}`, [para(`${nf(t.men)} 人 · ${t.scale} · ${t.quality}`, VW - 44, { size: 12 })]); r.y = y; y += r.bh + 8; sc.inner.addChild(r)
    tappable(r, async () => {
      const q = (await quote('march.quote', { troopId: t.id, siteId: site.id, intent })).data
      closeLayer()
      card({ kind: '出兵预估', title: site.name, extra: [vsBar(VW - 64, q.me, q.foe.mid, `我 ${nf(q.me)}`, `敌 约 ${nf(q.foe.mid)}`), para(`敌估计 ${nf(q.foe.min)}～${nf(q.foe.max)}（准确度 ${q.foe.accuracy}%）\n地形 ${q.terrain} · 路程 ${q.xun} 旬 · 粮耗 ${nf(q.grain)}\n军师：${q.advice}（把握 ${q.confidence}）${q.reason ? '\n' + q.reason.text : ''}`, VW - 64, { size: 13 })],
        buttons: [btn('换部队', () => { closeLayer(); sortie(site, intent) }, { h: 38 }), btn('出发', async () => { if (await run(send('march', { troopId: t.id, siteId: site.id, intent }), '出发')) { closeLayer(); st.天下.pin = null; refreshPage() } }, { main: true, cost: 2, dis: !q.can, h: 38 })] })
    }) }
}

// ===================== 军情 =====================
VIEWS.军情 = () => {
  const s = st.军情, Adv = store.get('advisor'), ev = store.get('events').pending, log = store.get('log') || [], { w, h } = frame
  add(tabsBar(['汇报', '局势', '事件', '战报', '史料', '入门'], s.tab, t => { s.tab = t; reRender() }, { w: w - 24, dots: { 事件: ev.length, 局势: (store.get('powers')?.intents || []).some(i => i.inXun <= 1 && !i.chosen) } }), 12, 4)
  const top = 44
  if (s.tab === '局势') return renderSituation(box, 0, top, w - 24 + 12, h - top - 4, reRender).x = 6
  const pw = w - 24, sc = add(scroller(pw, h - top - (s.tab === '汇报' ? 60 : 10)), 12, top), A = (n, gap = 8) => { n.y = sc._y || 0; sc.inner.addChild(n); sc._y = n.y + (n.bh || n.height) + gap }
  if (s.tab === '汇报') {
    const r = Adv.report
    A(para(`近五报：${(Adv.record || []).join(' ') || '—'}`, pw, { size: 12, color: 0xd9c08a }))
    if (r) { A(section(pw, '局势', [para(r.situation, pw - 20, { size: 13 })])); A(section(pw, '建议', [para(r.suggestion, pw - 20, { size: 13 })])); A(section(pw, `预测 · 把握 ${r.label}`, [para(r.prediction, pw - 20, { size: 13 })]))
      A(para(`汇报人：${Adv.by || '无'} · 准确度约 ${Adv.accuracy}% · 本旬还能质问 ${Adv.challengesLeft} 次`, pw, { size: 11, color: 0xd9c08a }))
      for (const c of Adv.challenges || []) A(section(pw, c.hit ? '认' : '辩', [para(`问：${c.q}\n答：${c.a}`, pw - 20, { size: 12 })]))
      const ask = btn('质问军师', () => { const { VW } = view(); card({ kind: '质问', title: '质问哪一句', vertical: true, buttons: ['局势', '建议', '预测'].map(k => btn(k, async () => { const env = await run(send('advisor.challenge', { line: `你说的${k}可是实情？` })); closeLayer(); if (env) { toast(env.data.caught ? '军师改口了' : '军师坚持原说'); globalThis.__guide?.('challenge'); reRender() } }, { w: VW - 64, h: 40 })) }) }, { main: true, h: 42, dis: Adv.challengesLeft <= 0 })
      add(ask, w / 2 - ask.bw / 2, h - 54)
    } else A(para('还没有军师。去人才页任命一位军师。', pw, { color: 0xd9c08a }))
  }
  if (s.tab === '事件') { if (!ev.length) A(para('没有待办。据点里头顶带「！」的小人也能点开。', pw, { color: 0xd9c08a }))
    for (const e of ev) { const r = section(pw, `${e.kind === 'major' ? '〔大〕' : '〔小〕'} ${e.title}`, [para(`剩 ${fmt(left(e.expireAt))} · 点开处理`, pw - 20, { size: 12, color: C.dim })]); A(r); tappable(r, () => openEvent(e)) } }
  if (s.tab === '战报') { if (!log.length) A(para('还没有记录。', pw, { color: 0xd9c08a })); for (const l of log.slice(0, 60)) A(section(pw, `第${l.xun}旬 · ${l.tag}`, [para(l.text, pw - 20, { size: 12 })]), 6) }
  if (s.tab === '史料') { const N = cfg().nodes, nid = store.meta.node?.id ?? 0, list = N.filter(n => n.id <= nid); if (!list.length) A(para('起事后逐节点解锁史料。', pw, { color: 0xd9c08a })); for (const n of list) { const I = cfg().nodeIntro[n.id]; A(section(pw, n.name, [para(I?.history || '', pw - 20, { size: 12 })])) } }
  if (s.tab === '入门') for (const [a, b] of [['政令', '上限 12，每旬恢复 6；建造、出兵、符水、招人、应对局势都要花。'], ['资源', '每旬自动到账，建筑头上的气泡只是显示。离线最多累积约 1.6 旬。'], ['局势', '郡里七方每旬都在动；军情 → 局势里看谁要来、几旬到，挑着应对。不管的按最坏情况落地。'], ['道心', '低于 40 有人摘黄巾、可能骚乱；70 以上可练黄巾力士。'], ['追剿', '25 有斥候，50 点烽火，60 起郡府会派兵讨伐（提前两旬露出来）。'], ['军师', '汇报来自探子和传言，会说错。看城里「！」小人、去郡图侦察可以核对，不对就质问。']]) A(section(pw, a, [para(b, pw - 20, { size: 13 })]))
}
