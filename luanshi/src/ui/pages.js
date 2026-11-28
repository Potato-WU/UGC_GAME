// 人才 / 军队 / 天下 / 军情 四个导航页。只读 store、只发命令和报价；样式沿用第二版（pages.css / ui2.css）。
import { store } from '../store.js'
import { send, quote, config } from '../api/index.js'
import { left, fmt } from '../time.js'
import { $, ico, nf, n1, esc, layer, closeLayer, toast, fly, run, medal, stars, btn, corners, resName, bName, por, fig } from './kit.js'
import { countySvg, project } from './countymap.js'
import { card, POST_NAME, pickTalent, openRecruit, openEvent, openRefit, openSect, openDefense } from './overlays.js'

const U = 'assets/ui2/'
const host = () => $('page')
const cfg = () => config()
const st = { 人才: { tab: '全部', sel: null, pane: '才干' }, 军队: { tab: '编队', i: 0 }, 天下: { tab: '郡图', pin: null, zoom: 'near' }, 军情: { tab: '汇报', board: '战功榜' } }
let current = '据点'
export const currentPage = () => current
const tabs = (list, side, cur, dots = {}) => `<div class="tabs2 ${side}" role="tablist">${list.map(t => `<button role="tab" data-tab2="${t}" aria-selected="${t === cur}">${t}${dots[t] ? '<i class="rd"></i>' : ''}</button>`).join('')}</div>`
const shell = (bg, inner) => `<div class="scene" style="background-image:url(${U}${bg}.webp)"></div><div class="vig"></div><div class="body">${inner}</div>`

export function showPage(tab) {
  current = tab
  const h = host()
  if (tab === '据点') { h.hidden = true; h.innerHTML = ''; return }
  h.hidden = false; render(true)
}
export function refreshPage() { if (current !== '据点' && !host().hidden) render(false) }
function render(enter) {
  const h = host(); if (!store.get('player')) return
  h.className = 'page2'
  h.innerHTML = VIEWS[current](enter)
  h.querySelectorAll('[data-tab2]').forEach(b => b.addEventListener('click', () => {
    if (current === '人才' && st.人才.sel != null) { st.人才.pane = b.dataset.tab2; return render(false) }
    st[current].tab = b.dataset.tab2; if (current === '天下') st.天下.pin = null; render(true)
  }))
  BIND[current]()
}
const VIEWS = {}, BIND = {}

// ===================== 人才 =====================
const FILTER = { 全部: () => true, 在岗: t => ['steward', 'officer', 'advisor'].includes(t.post), 空闲: t => t.post === 'idle', 外派: t => t.post === 'away' }
const roster = () => store.get('talent').roster
const lacking = () => store.get('stronghold').plots.filter(p => p.state === 'built' && !p.stewardId && !['fu', 'house', 'shelter', 'gate', 'tower', 'hidepit', 'chapel', 'jingtang'].includes(p.key)).length
VIEWS.人才 = enter => {
  const s = st.人才, T = store.get('talent'), P = store.get('player')
  if (s.sel != null) { const t = roster().find(x => x.id === s.sel); if (t) return talentDetail(t, enter); s.sel = null }
  const list = roster().filter(FILTER[s.tab]), lack = lacking()
  return shell('bg_hall', `
    <div class="t-head ${enter ? 'enter-u' : ''}"><span class="tablet2 sm">人才 ${roster().length}/${P.caps.roster}</span>
      ${lack ? `<button class="strip" data-lack>${lack} 座建筑缺管事 ›</button>` : '<span></span>'}
      <span class="row3"><button class="b2 wood sm" data-banquet ${(P.res.wine || 0) < 20 ? 'disabled title="要 20 坛酒（酒坊产）"' : ''}>宴请</button><button class="b2 wood sm" data-recruit>招人${T.candidates.length || T.rumors.length ? '<i class="rd2"></i>' : ''}</button></span></div>
    ${tabs(['全部', '在岗', '空闲', '外派'], 'left t-tabs', s.tab)}
    <div class="lac t-panel ${enter ? 'unroll' : ''}">${corners}<div class="grid2">${list.map(t => card(t)).join('') || '<p class="empty2">这一类里没有人</p>'}</div>
      <p class="hint2 light">俸禄每旬合计钱帛 ${nf(roster().reduce((a, t) => a + (t.salary || 0), 0))} · 名人 ${roster().filter(t => t.named).length}/${T.namedCap}（按渠帅品级）</p></div>
    <div class="mainbtn"><button class="b2 glow" data-assign>安排管事</button></div>`)
}
function radar(v) {
  const L = ['统', '武', '智', '政', '魅'], cx = 80, cy = 76, R = 50
  const pt = (k, s) => { const a = -Math.PI / 2 + k * 2 * Math.PI / 5; return [cx + Math.cos(a) * R * s, cy + Math.sin(a) * R * s] }
  const ring = s => L.map((_, k) => pt(k, s).join(',')).join(' ')
  return `<svg class="radar2" viewBox="0 0 160 152" role="img" aria-label="${L.map((l, k) => l + v[k]).join(' ')}">
    ${[.33, .66, 1].map(s => `<polygon points="${ring(s)}" fill="none" stroke="#8a6a3a" stroke-width=".8" ${s < 1 ? 'stroke-dasharray="2 2"' : ''}/>`).join('')}
    ${L.map((_, k) => `<line x1="${cx}" y1="${cy}" x2="${pt(k, 1)[0]}" y2="${pt(k, 1)[1]}" stroke="#8a6a3a" stroke-width=".6"/>`).join('')}
    <polygon class="poly" points="${v.map((x, k) => pt(k, x / 100).join(',')).join(' ')}" fill="rgba(122,60,160,.35)" stroke="#6a2c8a" stroke-width="2"/>
    ${L.map((l, k) => { const [x, y] = pt(k, 1.26); return `<text x="${x}" y="${y + 5}" text-anchor="middle" font-size="14" font-weight="900" fill="#3b2416" font-family="Noto Serif SC,serif">${l}${v[k]}</text>` }).join('')}</svg>`
}
const postText = t => {
  if (t.post === 'steward') { const p = store.get('stronghold').plots.find(x => x.stewardId === t.id); return p ? bName(p.key) + '管事' : '管事' }
  if (t.post === 'away') return `外派（${t.awayJob?.kind === 'search' ? '寻访' : '布道'}，还要 ${fmt(left(t.awayUntil))}）`
  return POST_NAME[t.post] || t.post
}
function talentDetail(t, enter) {
  const s = st.人才, x = store.meta.xunIndex, locked = t.lockUntilXun > x
  let pane = ''
  if (s.pane === '才干') pane = `<div class="silk r-box">${radar(t.stats)}</div>
    ${t.traits.map(r => `<div class="ruler"><b class="kai">${esc(r.key)}</b><span class="bar"><i style="width:${r.now}%"></i><u style="left:${r.cap}%"></u></span><em>${r.now}</em></div>`).join('')}
    ${(t.skills || []).map(k => `<div class="silk pad sm2"><b class="kai">${esc(k.name)}</b> · ${esc(k.type)}<br><small>${esc(k.text)}</small>
      <div class="skrow"><span>触发</span>${k.trigger ? esc(k.trigger) : '<em class="tbd">策划未定 · 暂按 AI 择机</em>'}</div><div class="skrow"><span>代价</span>${k.cost ? esc(k.cost) : '<em class="tbd">策划未定 · 暂按每战一次</em>'}</div></div>`).join('')}
    <div class="tokens">${(t.character || []).map(c => `<span class="tok2" title="性格">${esc(c)}</span>`).join('')}<span class="tok2" title="信仰">信 ${t.faith}</span><span class="tok2" title="忠诚">忠 ${t.loyalty}</span></div>`
  if (s.pane === '岗位') pane = `<div class="silk pad">${['officer', 'advisor', 'idle'].map(p => `<button class="postbtn ${t.post === p ? 'on' : ''}" data-post="${p}" ${locked || t.post === 'away' ? 'disabled' : ''}>${POST_NAME[p]}</button>`).join('')}
      <p class="hint2">现任：${esc(postText(t))}</p>${locked ? '<p class="hint2 bad">刚换过岗，一旬内不能再换</p>' : ''}
      <p class="hint2">管事到据点里点建筑安排；外派在道坛「布道」或招人「寻访」。</p>
      <p class="hint2">忠诚 ${t.loyalty}${t.loyalty < 40 ? '（低于 40 可能出走）' : ''} · 每旬俸禄钱帛 ${t.salary}${t.idleXun >= 2 ? ` · 已闲 ${t.idleXun} 旬，忠诚在降` : ''}</p></div>`
  if (s.pane === '史料') pane = `<div class="silk pad quote2">${esc(t.fame || '史书无载。')}${t.yanyi ? '<p class="hint2">（演义人物）</p>' : ''}</div>`
  const figSrc = fig(t)
  return shell('bg_hall', `
    ${figSrc ? `<img class="fig ${enter ? 'enter-l' : ''}" alt="" src="${figSrc}" onerror="this.onerror=null;this.src='${por(t)}';this.classList.add('bust')">` : ''}
    <button class="back2" data-back aria-label="返回名册">‹</button>
    ${tabs(['才干', '岗位', '史料'], 'right d-tabs', s.pane)}
    <div class="lac d-panel ${enter ? 'enter-r' : ''}">${corners}
      <div class="d-name"><span class="kai">${esc(t.name)}</span>${stars(t.star, 'big')}</div>
      <div class="d-pane">${pane}</div></div>
    <div class="mainbtn two">${btn('赏赐', 'data-gift', { cost: 1, dis: t.rewardedXun === x })}${btn('任命', 'data-appoint', { main: true })}</div>
    <button class="gskip dism" data-dismiss>解雇</button>`)
}
BIND.人才 = () => {
  const s = st.人才, h = host()
  h.querySelectorAll('[data-t]').forEach(b => b.addEventListener('click', () => { s.sel = b.dataset.t; s.pane = '才干'; render(true) }))
  h.querySelector('[data-banquet]')?.addEventListener('click', async () => { if (await run(send('talent.banquet', {}), '设宴：全员忠诚 +5，本旬劝降 +10%')) render(false) })
  h.querySelector('[data-recruit]')?.addEventListener('click', () => openRecruit(store.get('talent').rumors.length ? '传闻' : '投奔'))
  const toBase = () => { document.querySelector('nav.tabs button[data-tab="据点"]').click(); toast('名牌带红点的建筑缺管事，点它安排') }
  h.querySelector('[data-lack]')?.addEventListener('click', toBase)
  h.querySelector('[data-assign]')?.addEventListener('click', toBase)
  if (s.sel == null) return
  const t = roster().find(x => x.id === s.sel)
  h.querySelector('[data-back]').addEventListener('click', () => { s.sel = null; render(true) })
  h.querySelectorAll('[data-post]').forEach(b => b.addEventListener('click', async () => {
    const post = b.dataset.post
    if (post === 'officer') { const tr = store.get('army').troops[st.军队.i] || store.get('army').troops[0]; if (await run(send('talent.assign', { talentId: t.id, post, ref: `${tr.id}:${tr.leadId ? (tr.viceId ? 0 : 'vice') : 'lead'}` }), `${t.name} 入${tr.name}`)) render(false); return }
    if (await run(send('talent.assign', { talentId: t.id, post }), `${t.name} 改任${POST_NAME[post]}`)) render(false)
  }))
  h.querySelector('[data-gift]').addEventListener('click', async e => { const env = await run(send('talent.reward', { talentId: t.id })); if (env) fly(e.currentTarget, `忠诚 ${env.data.loyalty}`) })
  h.querySelector('[data-appoint]').addEventListener('click', () => { s.pane = '岗位'; render(false) })
  h.querySelector('[data-dismiss]').addEventListener('click', () => {
    const box = layer(`<div class="card"><div class="kind">解雇</div><h3>让 ${esc(t.name)} 走？</h3><p class="text">${t.loyalty >= 70 ? '他对你很忠心，解雇会让其他人寒心（全员忠诚 −2）。' : '他走后名册空出一个位置。'}</p><div class="opts">${btn('留下', 'data-close')}${btn('让他走', 'data-go', { main: true })}</div></div>`, 'modal')
    box.querySelector('[data-go]').addEventListener('click', async () => { if (await run(send('talent.dismiss', { talentId: t.id }), `${t.name} 离开了`)) { closeLayer(); s.sel = null; render(true) } })
  })
}

// ===================== 军队 =====================
const UNIT_ICON = { daozhong: 1, daodun: 2, maoji: 3, gong: 4, nu: 5, jiashi: 6, lishi: 7 }
const CONSCRIPT = { stop: '停征', normal: '常征', urgent: '急征' }
const VET = ['新兵', '老兵', '精锐']
const TIER = { 1: '一阶', 2: '二阶', 3: '三阶', 4: '四阶' }
// 操练等级圆点：实心 = 当前级，空心 = 校场给的上限内还能练的，灰 = 上限外（满 5 级）
const dots = (lv, cap) => `<span class="dots" title="操练 ${lv} 级 / 上限 ${cap}">${[1, 2, 3, 4, 5].map(k => `<i class="${k <= lv ? 'on' : k <= cap ? '' : 'off'}"></i>`).join('')}</span>`
function boardHtml(tr) {
  const blocks = cfg().units.filter(u => tr.units[u.key]).map((u, n) => { const k = Math.min(10, Math.max(1, Math.round(tr.units[u.key] / 40))); return `<div class="blk bk${n}" title="${u.name} ${tr.units[u.key]}">${Array.from({ length: k }, () => `<img alt="" src="assets/ui/unit_${UNIT_ICON[u.key]}.webp">`).join('')}</div>` }).join('')
  return `<div class="board"><div class="table"><div class="grid-lines"></div></div><div class="troops">${blocks || '<p class="empty2">这支部队还没有兵</p>'}</div><div class="cmdr"><i></i><img alt="" src="assets/ui/unit_2.webp"></div></div>`
}
VIEWS.军队 = enter => {
  const s = st.军队, A = store.get('army'), P = store.get('player')
  if (s.i >= A.troops.length) s.i = 0
  const tr = A.troops[s.i], L = tr.leadId && roster().find(t => t.id === tr.leadId), D = tr.viceId && roster().find(t => t.id === tr.viceId)
  const over = tr.men > tr.cap, accum = P.phase === 'accum'
  let bottom = ''
  if (s.tab === '编队') bottom = `<div class="units">${cfg().units.map(u => `<div class="utok"><span class="uimg"><img alt="" src="assets/ui/unit_${UNIT_ICON[u.key]}.webp"><i class="tier t${u.tier}" title="兵阶">${TIER[u.tier]}</i></span><span class="kai">${u.name}</span>${dots(A.drill[u.key] || 1, A.drillCap)}<span class="plq">${nf(tr.units[u.key] || 0)}</span></div>`).join('')}</div>
    <div class="pw"><span class="plq gold big">战力 ${nf(tr.power)}</span><span class="plq">${esc(tr.scale)} · ${esc(tr.quality)}</span><span class="plq">${ico('grain')}${nf(tr.grain)}/旬</span><span class="plq ${over ? 'bad' : ''}" title="带兵 / 上限">${nf(tr.men)}/${nf(tr.cap)}</span></div>
    <p class="hint2 light center">征兵：${CONSCRIPT[A.conscript] || '停征'} · 训练槽 ${A.slots.length}/${A.slotCount} · 操练上限 ${A.drillCap} 级</p>
    <p class="hint2 light center">老练：<b class="vet v${Math.min(2, tr.veteran || 0)}">${VET[Math.min(2, tr.veteran || 0)]}</b>（胜 ${tr.wins || 0} 仗${(tr.veteran || 0) < 2 ? `，再胜 ${(tr.veteran ? 8 : 3) - (tr.wins || 0)} 仗升${VET[(tr.veteran || 0) + 1]}` : ''}）${(A.wounded || []).filter(w => w.troopId === tr.id).map(w => ` · 伤兵 ${nf(w.count)} 人第 ${w.backXun} 旬归队`).join('')}</p>
    <div class="phr center">${btn(`犒军 · 酒 ${Math.max(1, Math.ceil(P.res.soldiers / 100))} 坛`, 'data-feast', { sm: true, cost: 1, dis: (P.res.wine || 0) < Math.max(1, Math.ceil(P.res.soldiers / 100)) })}${accum ? '' : btn(`守城预案：${(cfg().defensePlans || []).find(d => d.key === P.defensePlan)?.name || '闭门坚守'}`, 'data-plan', { sm: true })}</div>
    <div class="phr">${tr.officers.map((o, k) => { const t = o && roster().find(x => x.id === o); return `<button class="postbtn" data-off="${k}">军官 ${k + 1}：${t ? esc(t.name) : '<b class="bad">空 ×0.8</b>'}</button>` }).join('')}</div>
    ${A.troops.length > 1 ? `<div class="phr"><span class="hint2">调兵：</span>${A.troops.filter(x => x.id !== tr.id).map(x => `<button class="postbtn" data-xfer="${x.id}">道众 100 → ${esc(x.name)}</button>`).join('')}</div>` : ''}`
  if (s.tab === '练兵') bottom = `<div class="silk pad sm2"><b class="kai">征兵</b>（每旬从信众里补兵员）<div class="phr">${Object.entries(CONSCRIPT).map(([k, v]) => `<button class="postbtn ${A.conscript === k ? 'on' : ''}" data-cs="${k}">${v}</button>`).join('')}</div>
      <small>急征补得快，但道心下降、信众流失。</small></div>
    <div class="silk pad sm2"><b class="kai">操练</b>（上限 ${A.drillCap} 级，看校场）<div class="phr">${cfg().units.filter(u => (tr.units[u.key] || 0) > 0).map(u => `<button class="postbtn" data-drill="${u.key}" ${(A.drill[u.key] || 1) >= A.drillCap ? 'disabled' : ''}>${u.name} ${dots(A.drill[u.key] || 1, A.drillCap)} ↑</button>`).join('') || '<span class="hint2">没有兵可操练</span>'}</div></div>
    <div class="silk pad sm2">训练槽 ${A.slots.length}/${A.slotCount}${A.slots.map(x => `<div class="req"><span>${esc(cfg().units.find(u => u.key === x.unit).name)} ${x.count}</span><b>${fmt(left(x.dueAt))}</b></div>`).join('')}</div>`
  if (s.tab === '军械') bottom = `<div class="units">${['weapon', 'bow', 'crossbow', 'armor', 'iron'].map(k => `<div class="utok"><span class="uimg gear">${ico(k)}</span><span class="kai">${resName(k)}</span><span class="plq">${nf(A.stock[k])}</span></div>`).join('')}</div>
    <p class="hint2 light">兵器、弓由铁匠铺和军械坊产出；弩、甲要铁匠铺高等级。换装每 100 人耗 100 件。</p>`
  if (s.tab === '精锐') { const daoOk = P.stats.daoXin >= 70; bottom = `<div class="silk pad sm2"><b class="kai">黄巾力士</b> 太平道坛 5 级、道心 70 以上可从道众训练<div class="prog2"><i style="width:${daoOk ? 100 : P.stats.daoXin / .7}%"></i></div>道心 ${Math.round(P.stats.daoXin)} / 70</div>
    <div class="silk pad sm2"><b class="kai">甲士</b> 只能由老兵（刀盾、矛戟）换装，校场 7 级</div>` }
  return shell('bg_drill', `
    <div class="a-title ${enter ? 'enter-u' : ''}"><button class="arrow" data-prev aria-label="上一支">‹</button><span class="tablet2">${esc(tr.name)} · ${esc(tr.org)}</span><button class="arrow" data-next aria-label="下一支">›</button></div>
    <div class="medals ${enter ? 'enter-l' : ''}">
      <button class="mslot" data-pick="lead">${medal(L, 60)}<span class="mlab">主将 ${L ? esc(L.name) : '<b class="bad">空 ×0.85</b>'}</span></button>
      <button class="mslot" data-pick="vice">${medal(D, 60)}<span class="mlab">${D ? '副将 ' + esc(D.name) : '<b class="bad">副将空 ×0.9</b>'}</span></button>
      <span class="state2 s-${tr.state}">${tr.state === 'away' ? '出征' : '驻守'} · 军纪 ${tr.morale}</span></div>
    ${tabs(['编队', '练兵', '军械', '精锐'], 'right a-tabs', s.tab)}
    <div class="${enter ? 'enter-u' : ''}">${boardHtml(tr)}</div>
    <div class="lac a-panel ${enter ? 'enter-u' : ''}">${corners}${bottom}</div>
    <div class="mainbtn two">${btn(A.troops.length < A.troopCap ? `新建部队 ${A.troops.length}/${A.troopCap}` : `部队 ${A.troops.length}/${A.troopCap}`, 'data-new', { dis: A.troops.length >= A.troopCap })}${accum ? btn('暗中编伍', 'data-hide', { main: true }) : btn('换装练兵', 'data-refit', { main: true })}</div>`)
}
BIND.军队 = () => {
  const s = st.军队, h = host(), A = store.get('army'), tr = A.troops[s.i]
  h.querySelector('[data-prev]').addEventListener('click', () => { s.i = (s.i + A.troops.length - 1) % A.troops.length; render(true) })
  h.querySelector('[data-next]').addEventListener('click', () => { s.i = (s.i + 1) % A.troops.length; render(true) })
  h.querySelectorAll('[data-pick]').forEach(b => b.addEventListener('click', () => {
    const slot = b.dataset.pick
    pickTalent(slot === 'lead' ? '选主将' : '选副将', async t => {
      const q = (await quote('army.quote', { troopId: tr.id, [slot === 'lead' ? 'leadId' : 'viceId']: t.id })).data
      if (await run(send('talent.assign', { talentId: t.id, post: 'officer', ref: `${tr.id}:${slot}` }), `${t.name} 任${slot === 'lead' ? '主将' : '副将'}，战力 ${nf(q?.power)}`)) render(false)
    }, t => t.post !== 'away' && t.id !== tr.leadId && t.id !== tr.viceId)
  }))
  h.querySelectorAll('[data-off]').forEach(b => b.addEventListener('click', () => pickTalent('选军官', async t => { if (await run(send('talent.assign', { talentId: t.id, post: 'officer', ref: `${tr.id}:${b.dataset.off}` }))) render(false) })))
  h.querySelectorAll('[data-xfer]').forEach(b => b.addEventListener('click', async () => { if (await run(send('army.transfer', { fromId: tr.id, toId: b.dataset.xfer, unit: 'daozhong', count: 100 }), '已调兵')) render(false) }))
  h.querySelectorAll('[data-cs]').forEach(b => b.addEventListener('click', async () => { if (await run(send('army.conscript', { mode: b.dataset.cs }), '征兵改为' + CONSCRIPT[b.dataset.cs])) render(false) }))
  h.querySelectorAll('[data-drill]').forEach(b => b.addEventListener('click', async e => { const env = await run(send('army.drill', { unit: b.dataset.drill })); if (env) { fly(e.currentTarget, `操练 ${env.data.level} 级`); render(false) } }))
  h.querySelector('[data-new]')?.addEventListener('click', async () => { const env = await run(send('army.formation', { name: ['前部', '后部', '左营', '右营'][A.troops.length - 1] || '新军' }), '新建部队'); if (env) { s.i = store.get('army').troops.length - 1; render(true) } })
  h.querySelector('[data-refit]')?.addEventListener('click', () => openRefit())
  h.querySelector('[data-feast]')?.addEventListener('click', async e => { if (await run(send('army.feast', {}), '犒军：军纪 +5、道心 +2')) render(false) })
  h.querySelector('[data-plan]')?.addEventListener('click', () => openDefense(() => render(false)))
  h.querySelector('[data-hide]')?.addEventListener('click', () => openSect())
}

// ===================== 天下 =====================
const TOK = s => s.kind === 'home' ? 'tok_home' : s.friendly ? 'tok_yellow' : ['village'].includes(s.kind) ? 'tok_yellow' : ['city', 'wubao', 'player'].includes(s.kind) ? 'tok_red' : 'tok_grey'
const SEAL = { home: '我', village: '乡', wubao: '豪', bandit: '寇', city: '城', player: '县' }
const ACTS = s => s.kind === 'home' ? [] : s.kind === 'village' ? [['侦察', 'scout'], ['征粮', 'raid']] : s.friendly ? [['侦察', 'scout']] : s.id === 'changshe' ? [['侦察', 'scout'], ['赴援长社', 'campaign']] : [['侦察', 'scout'], ['出兵', 'attack']]
VIEWS.天下 = enter => {
  const s = st.天下, W = store.get('world'), home = W.sites[0], P = store.get('player')
  const site = id => W.sites.find(x => x.id === id)
  let inner = ''
  if (s.tab === '郡图') {
    const cm = config()?.countyMap, V = mapView(), pr = x => project([x.x, x.y], V)
    const vis = W.sites.filter(x => { const [a, b] = pr(x); return a > -2 && a < 102 && b > -2 && b < 102 })
    inner = `<div class="mapimg cmapwrap"><div class="cmapbox">${cm ? countySvg(cm, V) : ''}
      <svg class="terr" viewBox="0 0 100 100" preserveAspectRatio="none">${W.marches.map(m => { const t = site(m.siteId), [a, b] = pr(home), [c, d] = pr(t); return `<line x1="${a}" y1="${b}" x2="${c}" y2="${d}" stroke="#b0281c" stroke-width="2" stroke-dasharray="5 4" vector-effect="non-scaling-stroke"/>` }).join('')}</svg>
      ${vis.map(x => { const [a, b] = pr(x); return `<button class="pin2 ${x.kind === 'home' ? 'me' : ''} ${s.pin === x.id ? 'on' : ''} ${V.z < 2 && x.kind === 'village' ? 'tiny' : ''}" data-pin="${x.id}" style="left:${a}%;top:${b}%"><img alt="" src="${U}${TOK(x)}.webp"><span>${esc(x.name)}</span></button>` }).join('')}
      ${W.marches.map(m => `<img class="army2" data-m="${m.id}" alt="" src="${U}tok_army.webp">`).join('')}</div>
      <button class="mapbtn2" data-zoom>${s.zoom === 'all' ? '看近郊' : '看全郡'}</button>
      <p class="maptip">${s.zoom === 'all' ? '南阳郡北部—颍川郡 · 东西约二百一十公里' : '近郊 · 东西约六十公里'} · 草寇都在山里、卡在县与县之间的路上</p></div>`
  }
  if (s.tab === '阵营') {
    const F = W.faction
    inner = `<div class="mapimg silkmap pad2"><h4 class="kai">黄巾 · ${esc(P.rank)}</h4><p class="hint2">位阶按信众：1000 渠帅、3000 小方、7000 大方。品级越高，名人越多、越能参加大战。</p>
      ${F ? `<h4 class="kai" style="margin-top:10px">${esc(F.campaign)}</h4><div class="vs"><span style="width:${F.us / (F.us + F.them) * 100}%">黄巾 ${nf(F.us)}</span><span>官军 ${nf(F.them)}</span></div>
        <p class="hint2">你已出兵战力 ${nf(F.mine)} · 第 ${F.endsAtXun} 旬结算</p><div class="mainbtn in">${btn('出兵长社', 'data-campaign', { main: true, cost: 2 })}</div>`
        : '<p class="hint2">④ 长社之围开始后，这里显示全服黄巾与官军的兵力对比。</p>'}</div>`
  }
  if (s.tab === '天下') {
    const ZH = [['幽', 62, 10, 1], ['并', 40, 24, 0], ['冀', 60, 24, 1], ['青', 80, 28, 1], ['凉', 14, 34, 0], ['司隶', 40, 40, 0], ['兖', 62, 40, 1], ['徐', 82, 46, 1], ['豫', 62, 55, 1], ['益', 18, 62, 0], ['荆', 42, 70, 1], ['扬', 72, 72, 1], ['交', 42, 90, 0]]
    inner = `<div class="mapimg silkmap"><svg viewBox="0 0 100 100" style="width:100%;height:82%">${ZH.map(([n, x, y, on]) => `<g><rect x="${x - 9}" y="${y - 6}" width="18" height="12" rx="1.5" fill="${on ? '#e3ad2e' : '#cdbb92'}" stroke="#5b3a1e" stroke-width=".6"/><text x="${x}" y="${y + 2.4}" text-anchor="middle" font-size="6" font-weight="900" font-family="Noto Serif SC,serif" fill="#3b2416">${n}</text></g>`).join('')}<circle cx="50" cy="62" r="1.8" fill="#a32b1f"/></svg>
      <p class="maptip">黄色为黄巾起事八州 · 你在南阳—颍川之间 · 只看不操作</p></div>`
  }
  const p = s.pin && site(s.pin)
  const est = x => x.power ? `约 ${nf(x.power.mid)}（${nf(x.power.min)}～${nf(x.power.max)}，准确度 ${x.power.accuracy}%）` : ''
  return `<div class="scene plank tablebg"></div><div class="vig"></div><div class="body">
    ${tabs(['郡图', '阵营', '天下'], 'left w-tabs', s.tab)}
    <div class="scroll2 ${enter ? 'unroll' : ''}"><i class="rod top"></i><div class="paper">${inner}</div><i class="rod bot"></i></div>
    ${s.tab === '郡图' ? '<span class="banner2 w-ban">南阳 · 颍川</span>' : ''}
    ${p ? `<div class="bamboo intel2 enter-u"><button class="close2" data-x aria-label="关闭"></button>
      <div class="i-head"><span class="kai big">${esc(p.name)}</span><span class="seal2 s">${SEAL[p.kind] || ''}</span></div>
      <p class="i-info">${esc(p.owner || p.note || '')}${p.kind === 'home' ? '你的据点' : ' · 战力 ' + est(p)}</p>
      <div class="i-acts">${ACTS(p).map(([l, a]) => btn(l, `data-act="${a}"`, { sm: true, main: a !== 'scout', cost: a === 'scout' ? 1 : 2 })).join('') || '<span class="hint2">这是你的据点</span>'}</div></div>` : ''}
    </div>`
}
function sortie(site, intent) {
  const A = store.get('army'), ready = A.troops.filter(t => t.state === 'idle' && t.men)
  const box = layer(`<div class="grab"></div><header><h3>${esc(site.name)}</h3><button class="close" data-close aria-label="关闭">×</button></header>
    <p class="bdesc">选一支驻守中的部队</p><div class="trlist">${ready.map(t => `<button class="trrow" data-tr="${t.id}"><span class="kai big">${esc(t.name)}</span><span>${nf(t.men)} 人 · ${esc(t.scale)} · ${esc(t.quality)}</span><span class="plq gold">战力 ${nf(t.power)}</span></button>`).join('') || '<p class="hint2 light">没有可出征的部队</p>'}</div>`)
  box.querySelectorAll('[data-tr]').forEach(b => b.addEventListener('click', async () => {
    const q = (await quote('march.quote', { troopId: b.dataset.tr, siteId: site.id, intent })).data
    const c = layer(`<div class="grab"></div><header><h3>${esc(site.name)}</h3><button class="close" data-close aria-label="关闭">×</button></header>
      <div class="vs big"><span style="width:${Math.min(85, Math.max(15, q.ratio / (1 + q.ratio) * 100))}%">我 ${nf(q.me)}</span><span>敌 约 ${nf(q.foe.mid)}</span></div>
      <div class="silk pad"><div class="req"><span>敌估计</span><b>${nf(q.foe.min)}～${nf(q.foe.max)}（准确度 ${q.foe.accuracy}%）</b></div><div class="req"><span>地形</span><b>${esc(q.terrain)}</b></div><div class="req"><span>路程</span><b>${q.xun} 旬</b></div><div class="req"><span>粮耗</span><b>${nf(q.grain)}</b></div></div>
      <div class="say2">${medal({ por: 'adviser' }, 48)}<p>军师：${esc(q.advice)}<b>（把握 ${esc(q.confidence)}）</b></p></div>
      <div class="mainbtn in two">${btn('换部队', 'data-back')}${btn('出发', 'data-go', { main: true, cost: 2, dis: !q.can })}</div>${q.reason ? `<p class="reason2">${esc(q.reason.text)}</p>` : ''}`)
    c.querySelector('[data-back]').addEventListener('click', () => sortie(site, intent))
    c.querySelector('[data-go]').addEventListener('click', async () => { if (await run(send('march', { troopId: b.dataset.tr, siteId: site.id, intent }), '出发')) { closeLayer(); st.天下.pin = null; st.天下.tab = '郡图'; if (current === '天下') render(false) } })
  }))
}
// 郡图镜头：近郊（放大 3.2 倍，以本城为中心）或全郡
function mapView() { const W = store.get('world'), h = W?.sites?.[0]; return st.天下.zoom === 'all' ? { z: 1, c: [50, 50] } : { z: 3.2, c: [h?.x ?? 50, (h?.y ?? 50) - 4] } }
BIND.天下 = () => {
  const s = st.天下, h = host(), W = store.get('world')
  h.querySelector('[data-zoom]')?.addEventListener('click', () => { s.zoom = s.zoom === 'all' ? 'near' : 'all'; render(false) })
  h.querySelectorAll('[data-pin]').forEach(b => b.addEventListener('click', () => { s.pin = b.dataset.pin; render(false) }))
  h.querySelector('[data-x]')?.addEventListener('click', () => { s.pin = null; render(false) })
  h.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', async () => {
    const site = W.sites.find(x => x.id === s.pin), a = b.dataset.act
    if (a === 'scout') { const env = await run(send('map.scout', { siteId: site.id })); if (env) { toast(`斥候回报：约 ${nf(env.data.power.mid)}，准确度 ${env.data.power.accuracy}%`); render(false) } return }
    sortie(site, a)
  }))
  h.querySelector('[data-campaign]')?.addEventListener('click', () => sortie(W.sites.find(x => x.id === 'changshe'), 'campaign'))
}
// 行军动画：按 departAt / arriveAt 插值
function tickMarch() {
  if (current === '天下' && st.天下.tab === '郡图') {
    const W = store.get('world'), home = W?.sites[0]
    for (const m of W?.marches || []) {
      const el = host().querySelector(`[data-m="${m.id}"]`), to = W.sites.find(x => x.id === m.siteId); if (!el || !to) continue
      const t = Math.max(0, Math.min(1, 1 - left(m.arriveAt) / Math.max(1, m.arriveAt - m.departAt)))
      const [a, b] = project([home.x + (to.x - home.x) * t, home.y + (to.y - home.y) * t], mapView()); el.style.left = a + '%'; el.style.top = b + '%'
    }
  }
  requestAnimationFrame(tickMarch)
}
requestAnimationFrame(tickMarch)

// ===================== 军情 =====================
VIEWS.军情 = enter => {
  const s = st.军情, Adv = store.get('advisor'), ev = store.get('events').pending, log = store.get('log')
  let scroll = ''
  if (s.tab === '汇报') { const r = Adv.report; scroll = r ? `<div class="rrow"><b class="kai">局势</b><span>${esc(r.situation)}</span></div><div class="rrow"><b class="kai">建议</b><span>${esc(r.suggestion)}</span></div><div class="rrow"><b class="kai">预测</b><span>${esc(r.prediction)}</span><span class="seal2 s">把握<br>${esc(r.label)}</span></div>
      <p class="hint2">汇报人：${esc(Adv.by || '无')} · 准确度约 ${Adv.accuracy}% · 本旬还能质问 ${Adv.challengesLeft} 次</p>
      ${(Adv.challenges || []).map(c => `<div class="rrow small"><b>${c.hit ? '认' : '辩'}</b><span>问：${esc(c.q)}<br>答：${esc(c.a)}</span></div>`).join('')}` : '<p class="hint2">还没有军师。去人才页任命一位军师。</p>' }
  if (s.tab === '事件') scroll = ev.length ? ev.map(e => `<button class="rrow btnrow" data-ev="${e.id}"><b class="kai u-${e.kind === 'major' ? '急' : '中'}">${e.kind === 'major' ? '大' : '小'}</b><span>${esc(e.title)}<small> · 剩 ${fmt(left(e.expireAt))}</small></span><i>›</i></button>`).join('') : '<p class="hint2">没有待办。据点里头顶带「！」的小人也能点开。</p>'
  if (s.tab === '战报') scroll = log.length ? log.map(l => `<div class="rrow small"><b>第${l.xun}旬</b><span><em class="tag2">${esc(l.tag)}</em> ${esc(l.text)}</span></div>`).join('') : '<p class="hint2">还没有记录。</p>'
  if (s.tab === '史料') {
    const N = cfg().nodes, nid = store.meta.node?.id ?? 0
    scroll = N.filter(n => n.id <= nid).map(n => { const I = cfg().nodeIntro[n.id]; return `<div class="lday kai">${esc(n.name)}</div>${I ? `<div class="rrow small"><span>${esc(I.history)}</span></div>` : ''}` }).join('') || '<p class="hint2">起事后逐节点解锁史料。</p>'
  }
  if (s.tab === '入门') scroll = `<div class="rrow"><b class="kai">政令</b><span>上限 12，每旬恢复 6；建造、出兵、符水、招人都要花。</span></div><div class="rrow"><b class="kai">资源</b><span>每旬自动到账，建筑头上的气泡只是显示。离线最多累积约 1.6 旬。</span></div>
      <div class="rrow"><b class="kai">道心</b><span>低于 40 有人摘黄巾；70 以上可练黄巾力士。</span></div><div class="rrow"><b class="kai">追剿</b><span>25 有斥候，50 点烽火，70 郡兵讨伐。</span></div>
      <div class="rrow"><b class="kai">军师</b><span>汇报来自探子和传言，会说错。看城里「！」小人、去郡图侦察可以核对，不对就质问。</span></div>`
  const titles = { 汇报: '军师汇报', 事件: '待办事件', 战报: '征战录', 史料: '史料', 入门: '入门' }
  return shell('bg_tent', `
    <img class="fig adv ${enter ? 'enter-l' : ''}" alt="" src="${U}fig_adviser.webp" onerror="this.onerror=null;this.src='assets/ui/por_adviser.webp';this.classList.add('bust')">
    <span class="banner2 i-ban ${enter ? 'enter-u' : ''}">${titles[s.tab]}</span>
    <div class="record ${enter ? 'enter-r' : ''}"><span class="kai">近五报</span><div>${(Adv.record || []).map(v => `<i class="v-${v}">${v}</i>`).join('') || '<i>—</i>'}</div></div>
    ${tabs(['汇报', '事件', '战报', '史料', '入门'], 'right i-tabs', s.tab, { 事件: ev.length })}
    <div class="bamboo i-scroll ${enter ? 'unroll' : ''}"><i class="rod2 l"></i><div class="in">${scroll}</div><i class="rod2 r"></i></div>
    ${s.tab === '汇报' && Adv.report ? `<div class="mainbtn">${btn('质问军师', 'data-ask', { main: true, dis: Adv.challengesLeft <= 0 })}</div>` : ''}`)
}
BIND.军情 = () => {
  const h = host()
  h.querySelector('[data-ask]')?.addEventListener('click', () => {
    const box = layer(`<div class="grab"></div><header><h3>质问哪一句</h3><button class="close" data-close aria-label="关闭">×</button></header>
      <div class="phr">${['局势', '建议', '预测'].map(k => `<button class="postbtn" data-line="${k}">${k}</button>`).join('')}</div>`)
    box.querySelectorAll('[data-line]').forEach(b => b.addEventListener('click', async () => { const env = await run(send('advisor.challenge', { line: `你说的${b.dataset.line}可是实情？` })); closeLayer(); if (env) { toast(env.data.caught ? '军师改口了' : '军师坚持原说'); window.__guide?.('challenge'); render(false) } }))
  })
  h.querySelectorAll('[data-ev]').forEach(b => b.addEventListener('click', () => openEvent(store.get('events').pending.find(e => e.id === b.dataset.ev))))
}
