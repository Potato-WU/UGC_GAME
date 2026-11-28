// 全部弹层。数字、原因、成本一律来自读模型或报价（quote），前端只排版、只发命令。
import { countySvg, project } from './countymap.js'
import { store } from '../store.js'
import { send, quote, config, resetDemo } from '../api/index.js'
import { setting, setSetting, resetSettings } from '../settings.js'
import { left, fmt } from '../time.js'
import { $, ico, nf, n1, esc, CN, layer, closeLayer, toast, fly, run, reward, medal, stars, btn, pts, reasonText, resName, bName, corners, por, fig, season } from './kit.js'

const cfg = () => config()
const B = k => cfg().buildings.find(b => b.key === k)
const tal = id => store.get('talent')?.roster.find(t => t.id === id)

// ===================== 建筑卡 / 建造面板 / 拆旧屋 =====================
const tierBadge = b => b.tier ? `<i class="tier t${b.tier}">${'一二三四五'[b.tier - 1]}阶</i>` : '<i class="tier t0">中枢</i>'
export async function openPlot(p) {
  if (p.state === 'ruin') return demolish(p)
  if (p.state === 'empty') return buildPanel(p)
  if (p.state === 'building' || p.state === 'demolishing') return working(p)
  return buildingCard(p)
}
async function demolish(p) {
  const q = (await quote('build.quote', { plotId: p.id })).data
  const box = layer(`<div class="grab"></div><header><img class="hdimg" alt="" src="assets/buildings/plot_ruin.webp"><h3>旧屋</h3><button class="close" data-close aria-label="关闭">×</button></header>
    <p class="bdesc">县城里的旧屋，拆掉腾出一块空地，还能得木石。</p>
    <div class="silk pad"><div class="req"><span>拆除</span><b>工期 5 分 · 政令点 1</b></div><div class="req"><span>得到</span><b>${ico('wood')}木石 +150</b></div></div>
    <div class="mainbtn in">${btn('拆掉', 'data-go', { main: true, cost: 1, dis: !q.can })}</div>${q.reason ? `<p class="reason2">${esc(reasonText(q.reason))}</p>` : ''}`)
  box.querySelector('[data-go]')?.addEventListener('click', async () => { if (await run(send('build.demolish', { plotId: p.id }), '开始拆屋')) closeLayer() })
}
function working(p) {
  const box = layer(`<div class="grab"></div><header><h3>${p.state === 'demolishing' ? '拆屋中' : '施工中 · ' + esc(bName(p.key))}</h3><button class="close" data-close aria-label="关闭">×</button></header>
    <div class="silk pad"><div class="req"><span>还要</span><b data-left>${fmt(left(p.dueAt))}</b></div></div>
    ${p.state === 'building' ? `<div class="mainbtn in">${btn('取消（返还 80%）', 'data-cancel')}</div>` : ''}`)
  const iv = setInterval(() => { const el = box.querySelector('[data-left]'); if (!el) return clearInterval(iv); el.textContent = fmt(left(p.dueAt)) }, 1000)
  box.querySelector('[data-cancel]')?.addEventListener('click', async () => { if (await run(send('build.cancel', { plotId: p.id }), '已取消，返还 80%')) closeLayer() })
}
async function buildPanel(p) {
  const S = store.get('stronghold'), wl = S.kind === 'chapel' ? cfg().chapelWhitelist : cfg().countyWhitelist
  const OUTER = ['farm', 'caiyuan'], CATS = ['中枢', '住人', '信仰', '农业', '民生', '生产', '仓储', '军事', '防御', '人才']
  const list = wl.filter(k => p.size === 1 ? OUTER.includes(k) : !OUTER.includes(k)).sort((a, b) => CATS.indexOf(B(a).cat) - CATS.indexOf(B(b).cat) || (B(a).tier || 0) - (B(b).tier || 0))
  const qs = await Promise.all(list.map(k => quote('build.quote', { plotId: p.id, key: k }).then(e => e.data)))
  const box = layer(`<div class="grab"></div><header><h3>建造</h3><span class="plq">令 ${n1(store.get('player').stats.policy)}</span><button class="close" data-close aria-label="关闭">×</button></header>
    <p class="bdesc">${p.locked ? `这块地（${esc(cfg().layouts?.[S.layout]?.zoneNames?.[p.zone] || '')}）${'①②③④⑤⑥⑦'[p.locked - 1]} 起才能用。` : ''}只列${S.kind === 'chapel' ? '积累期道堂' : '太平道起事'}能建的，按类别排；左上角是品阶。左右滑动。</p>
    <div class="cards2">${list.map((k, n) => { const q = qs[n], b = B(k); return `<button class="bcard2 ${q.can ? '' : 'off'}" data-k="${k}" ${q.can ? '' : 'aria-disabled="true"'}>
      ${tierBadge(b)}<img alt="" src="assets/buildings/b_${k}.webp" onerror="this.style.visibility='hidden'"><b class="kai">${esc(b.name)}</b><span class="bcat">${esc(b.cat || '')}</span><small>${esc(b.levels[0].effText)}</small>
      ${q.can ? `<span class="cost">${ico('coin')}${nf(q.cost.coin)} ${ico('grain')}${nf(q.cost.grain)} ${q.cost.wood ? ico('wood') + nf(q.cost.wood) : ''} · ${q.min} 分${q.topUp ? `<em>补齐需钱帛 ${nf(q.topUp)}</em>` : ''}</span>` : `<span class="no">${esc(reasonText(q.reason))}</span>`}</button>` }).join('')}</div>`)
  box.querySelectorAll('.bcard2:not(.off)').forEach(b => b.addEventListener('click', async () => { if (await run(send('build.create', { plotId: p.id, key: b.dataset.k }), '开工')) { closeLayer(); window.__guide?.('build') } }))
}
async function buildingCard(p) {
  const b = B(p.key), q = (await quote('build.quote', { plotId: p.id })).data
  const t = p.stewardId ? tal(p.stewardId) : null, hub = b.hub
  const V5 = ['tan', 'campus', 'gate', 'smith', 'granary', 'house', 'market', 'tower', 'hospital']
  const img = p.key === 'fu' ? `assets/buildings/b_fu_t${p.level <= 3 ? 1 : p.level <= 7 ? 2 : 3}.webp` : p.key === 'chapel' ? `assets/buildings/b_chapel${p.level >= 3 ? '_3' : ''}.webp` : `assets/buildings/b_${p.key}${p.level >= 5 && V5.includes(p.key) ? '_5' : ''}.webp`
  const TI = (cfg().buildingTiers || []).find(x => x.tier === b.tier), reg = [...(cfg().regulation || [])].reverse().find(([lv]) => p.level >= lv)?.[1]
  const low = t && TI && t.star < TI.star
  const lvNow = b.levels[p.level - 1], lvNext = b.levels[p.level]
  const box = layer(`<img class="bimg" alt="" src="${img}"><span class="banner2 bban">${esc(b.name)}</span><button class="close2 bclose" data-close aria-label="关闭"></button>
    <div class="bbody"><div class="blv"><span class="plq">${CN[p.level] || p.level}级${lvNext ? ' → ' + (CN[p.level + 1] || p.level + 1) + '级' : ''}</span>${lvNext?.milestone ? '<span class="mile">★ 里程碑 · 换外观</span>' : ''}${TI ? `<span class="tagx">${esc(TI.name)}${reg ? ' · ' + reg : ''}</span>` : ''}</div>
      ${b.links ? `<div class="links2"><b>牵连</b>${esc(b.links)}</div>` : ''}
      <div class="silk bcmp2"><div><b>当前</b><p>${esc(lvNow.effText)}</p></div>${lvNext ? `<div class="nx"><b>下级</b><p>${esc(lvNext.effText)}</p></div>` : '<div><b>已到第一幕最高等级</b></div>'}</div>
      ${q.cost ? `<div class="bcost">${['coin', 'grain', 'wood'].map(k => q.cost[k] ? `<span class="plq ${(store.get('player').res[k] || 0) < q.cost[k] ? 'bad' : ''}">${ico(k)}${nf(q.cost[k])}</span>` : '').join('')}<span class="hg">${ico('time')}${q.min} 分</span>${q.topUp ? `<em class="topup">木石不够，补齐需钱帛 ${nf(q.topUp)}</em>` : ''}</div>` : ''}
      ${hub || ['house', 'shelter', 'gate', 'tower', 'hidepit', 'chapel'].includes(p.key) ? '' : `<button class="bmgr" data-mgr>${medal(t, 48)}${t ? `<span><b class="kai">${esc(t.name)}</b> ${stars(t.star)}<br><small>管事 · ${low ? `<em class="bad">低于推荐 ${TI.star} 星，加成减半</em>` : '点击换人'}</small></span>` : `<span class="nomgr">缺管事<small>对口特长：${esc(b.steward || '—')}${TI?.star > 1 ? ` · 推荐 ${TI.star} 星以上` : ''}</small></span>`}</button>`}
      <div class="bbtn">${['fu', 'gate', 'tower'].includes(p.key) ? btn('守城预案', 'data-plan') : ''}${p.key === 'tan' || p.key === 'chapel' ? btn('专属动作', 'data-sect') : ''}${p.key === 'campus' ? btn('换装练兵', 'data-refit') : ''}${p.key === 'hidepit' ? btn('暗中编伍', 'data-sect') : ''}${!hub && p.key !== 'farm' ? btn('拆除', 'data-demo', { sm: true }) : ''}${q.maxed ? '' : btn('升级', 'data-up', { main: true, cost: 1, dis: !q.can })}</div>
      ${q.reason && !q.maxed ? `<p class="reason2">${esc(reasonText(q.reason))}</p>` : ''}</div>`, 'sheet sheet2 bld')
  box.querySelector('[data-up]')?.addEventListener('click', async () => { if (await run(send('build.upgrade', { plotId: p.id }), '开始升级')) closeLayer() })
  box.querySelector('[data-mgr]')?.addEventListener('click', () => pickTalent(`${b.name}的管事`, t2 => run(send('talent.assign', { talentId: t2.id, post: 'steward', ref: p.id }), `${t2.name} 任${b.name}管事`).then(() => { window.__guide?.('steward') })))
  box.querySelector('[data-sect]')?.addEventListener('click', () => openSect())
  box.querySelector('[data-plan]')?.addEventListener('click', () => openDefense())
  box.querySelector('[data-refit]')?.addEventListener('click', () => openRefit())
  box.querySelector('[data-demo]')?.addEventListener('click', async () => { if (await run(send('build.demolish', { plotId: p.id }), '已拆除，返还 50% 木石')) closeLayer() })
}
export function pickTalent(title, onPick, filter = t => t.post !== 'away') {
  const list = store.get('talent').roster.filter(filter)
  const box = layer(`<div class="grab"></div><header><h3>${esc(title)}</h3><button class="close" data-close aria-label="关闭">×</button></header>
    <div class="grid2 rec">${list.map(t => card(t)).join('') || '<p class="hint2 light">没有可用的人</p>'}</div>`)
  box.querySelectorAll('[data-t]').forEach(c => c.addEventListener('click', async () => { closeLayer(); await onPick(tal(c.dataset.t)) }))
}
export const POST_NAME = { steward: '管事', officer: '军官', advisor: '军师', away: '外派', idle: '空闲' }
export const card = (t, attr = 'data-t') => `<button class="card2 r${t.star}" ${attr}="${t.id}" aria-label="${esc(t.name)}，${t.star}星，${POST_NAME[t.post] || t.post}">
  <span class="face2" style="${por(t) ? `background-image:url(${por(t)})` : ''}">${por(t) ? '' : esc(t.name[0])}</span><span class="frame" style="background-image:url(assets/ui2/card_${Math.min(5, t.star)}.webp)"></span>
  <span class="nm">${esc(t.name)}</span>${stars(t.star)}<span class="post2">${POST_NAME[t.post] || ''}${t.yanyi ? '·演义' : ''}</span></button>`

// ===================== 道坛 / 道堂专属页 =====================
export function openSect() {
  const P = store.get('player'), accum = P.phase === 'accum', H = P.history || [], al = P.actionsLeft
  const pts2 = (arr, max, min) => arr.map((v, n) => `${n * (300 / Math.max(1, arr.length - 1))},${80 - Math.max(0, Math.min(1, (v - min) / (max - min || 1))) * 70}`).join(' ')
  const fol = H.map(h => h.followers), dao = H.map(h => h.daoXin)
  const box = layer(`<div class="grab"></div><header><h3>${accum ? '道堂' : '太平道坛'}</h3><span class="plq">令 ${n1(P.stats.policy)}</span><button class="close" data-close aria-label="关闭">×</button></header>
    ${H.length > 1 ? `<div class="silk pad"><b class="kai">近十旬</b> <small style="color:#b8860b">— 道心</small> <small style="color:#a32b1f">— 信众</small>
      <svg class="chart" viewBox="0 0 300 84" preserveAspectRatio="none" role="img" aria-label="道心与信众走势"><polyline fill="none" stroke="#b8860b" stroke-width="2.5" points="${pts2(dao, 100, 0)}"/><polyline fill="none" stroke="#a32b1f" stroke-width="2.5" points="${pts2(fol, Math.max(...fol) * 1.1, 0)}"/></svg></div>` : `<div class="silk pad"><b class="kai">近十旬</b><p class="hint2" style="margin:6px 0 0">满两旬后这里画出道心与信众的走势。</p></div>`}
    <div class="silk pad"><b class="kai">谶语 · 已传 ${P.prophecy} / 16 字</b><div class="chen">${'苍天已死黄天当立岁在甲子天下大吉'.split('').map((c, n) => `<span class="${n < P.prophecy ? 'on' : ''}">${c}</span>`).join('')}</div></div>
    <div class="sectbtns">
      <button class="sbtn" data-a="fushui" ${al.fushui <= 0 ? 'disabled' : ''}><b class="kai">符水</b><small>粮 −200 · 令 1</small><em>本旬余 ${al.fushui} 次${al.fushui === 1 ? '（减半）' : ''}</em></button>
      <button class="sbtn" data-a="sermon"><b class="kai">布道</b><small>派一人外出 1 旬 · 令 2</small><em>带回信众</em></button>
      ${accum ? `<button class="sbtn" data-a="hide"><b class="kai">暗中编伍</b><small>每旬最多信众 5% · 令 1</small><em>已编 ${nf(P.hidden)} / ${nf(P.caps.hidden || 0)}</em></button>`
        : `<button class="sbtn" data-a="ritual" ${al.ritual <= 0 ? 'disabled' : ''}><b class="kai">祭天</b><small>钱帛 −500 · 令 3</small><em>${al.ritual ? '本节点可用 1 次，道心拉到 70' : '本节点已祭过'}</em></button>`}
    </div>`)
  box.querySelectorAll('[data-a]').forEach(b => b.addEventListener('click', async e => {
    const a = b.dataset.a
    if (a === 'sermon') return pickTalent('派谁去布道', t => run(send('action.sermon', { talentId: t.id }), `${t.name} 出发布道，一旬后回来`), t => t.post !== 'away')
    const env = await run(send({ fushui: 'action.fushui', ritual: 'action.ritual', hide: 'action.hide' }[a], {}))
    if (env) { fly(e.currentTarget, a === 'fushui' ? `信众 +${env.data.followers}` : a === 'ritual' ? `道心 ${Math.round(env.data.daoXin)}` : `编伍 ${env.data.hidden}`); openSect() }
  }))
}

// ===================== 事件卡 / 异常小人 =====================
const ICON_K = { grain: 'grain', coin: 'coin', wood: 'wood', followers: 'followers', soldiers: 'soldiers', daoXin: 'daoXin', pressure: 'pressure', prestige: 'prestige', iron: 'iron', weapon: 'weapon' }
export function openEvent(e) {
  if (!e) return toast('没有待办')
  const box = layer(`<div class="card ev2"><img class="evart" alt="" src="assets/scenes/${e.kind === 'major' ? 'n' + (store.meta.node?.id || 1) : e.art || 'e1'}.webp" onerror="this.remove()">
    <div class="kind">${e.kind === 'major' ? '大事件' : '小事件'} · ${esc(e.time)}<span class="cd2" data-cd></span></div><h3>${esc(e.title)}</h3><p class="text">${esc(e.body)}</p>
    ${e.history ? `<details class="hist"><summary>史料</summary>${esc(e.history)}</details>` : ''}
    <div class="advline">${medal({ por: 'adviser' }, 34)}<span>军师：${esc(e.advisor)}</span></div>
    <div class="opts">${e.options.map((o, n) => `<button class="btn opt2" data-n="${n}"><span>${esc(o.label)}${n === e.advisorPick ? '<i class="pick">军师建议</i>' : ''}</span><small>${o.icons.map(i => `<b class="ic ${i.up ? 'up' : 'dn'}">${ico(ICON_K[i.k] || 'flag')}${i.up ? '↑' : '↓'}</b>`).join('')}</small></button>`).join('')}</div>
    <div class="note">超时按「${esc(e.options[e.defaultOption]?.label || '')}」处理。部分后果几旬后才显现。</div></div>`, 'modal')
  const cd = () => { const el = box.querySelector('[data-cd]'); if (!el) return clearInterval(iv); el.textContent = ' · 剩 ' + fmt(left(e.expireAt)) }
  const iv = setInterval(cd, 1000); cd()
  box.querySelectorAll('[data-n]').forEach(b => b.addEventListener('click', async () => { if (await run(send('event.decide', { instanceId: e.id, option: +b.dataset.n }), `已决定：${e.options[+b.dataset.n].label}`)) { closeLayer(); window.__guide?.('event') } }))
}
const ANOM = { scout: ['城外出现官军斥候', '城东土坡上有人来回张望，看衣甲是郡兵。'], unrest: ['有人摘下了黄巾', '城南巷口，一个年轻人把黄巾塞进怀里，正往城门走。旁人交头接耳。'], queue: ['粥棚前排起长队', '天刚亮，粥棚前已排到街口，有人在闹。'] }
export function openAnomaly(a) {
  const [title, text] = ANOM[a.kind] || ['异常', '']
  const rep = store.get('advisor')?.report
  const box = layer(`<div class="card ev2"><div class="kind">城中所见</div><h3>${title}</h3><p class="text">${text}</p>
    <div class="advline">${medal({ por: 'adviser' }, 34)}<span>军师的汇报：${esc(rep?.situation || '')}</span></div>
    <p class="hint2">和军师说的对得上吗？对不上就质问他。</p><button class="btn ask">质问军师</button></div>`, 'modal')
  box.querySelector('.ask').addEventListener('click', async e => { const env = await run(send('advisor.challenge', { line: '局势', ref: a.id })); if (env) { e.currentTarget.outerHTML = `<div class="reply">${medal({ por: 'adviser' }, 36)}<span>${esc(env.data.reply)}</span></div>`; window.__guide?.('challenge') } })
}

// ===================== 招募：投奔、传闻、寻访、雇工、俘虏 =====================
export function openRecruit(tab = '投奔') {
  const T = store.get('talent'), P = store.get('player'), roster = T.roster.length, cap = P.caps.roster
  const TABS = ['投奔', '传闻', '寻访', '雇工', '俘虏']
  let body = ''
  if (tab === '投奔') body = `<p class="bdesc">每旬刷新 3 人，2 旬不招就离开。名册 ${roster} / ${cap}。</p><div class="grid2 rec">${T.candidates.map(c => card({ ...c, post: '' }, 'data-c').replace('</button>', `<span class="fee">安家费 ${nf(c.fee)}</span></button>`)).join('')}</div>`
  if (tab === '传闻') body = T.rumors.length ? T.rumors.map(r => { const c = cfg().talents.find(t => t.ref === r); return `<div class="rumor">${medal(c, 52)}<div><b class="kai">${esc(c.name)}</b> ${stars(c.star)}${c.yanyi ? '<span class="tagy">演义</span>' : ''}<p class="hint2 light">${esc(c.fame)}</p></div>${btn('去请', `data-rumor="${r}"`, { sm: true, main: true, cost: 2 })}</div>` }).join('') + `<p class="hint2 light">有名有姓的人按渠帅品级限额：现在最多 ${T.namedCap} 人。</p>` : '<p class="hint2 light">暂时没有名人的传闻。</p>'
  if (tab === '寻访') body = `<p class="bdesc">派一名人才外出 2 旬，指定一项特长，带回一名该特长的人；星级高一档的机会翻倍。令 2。</p>
    <div class="phr">${['武艺', '统兵', '游说', '理政', '布道', '冶铁', '营造', '医药', '侦察'].map(k => `<button class="postbtn" data-trait="${k}">${k}</button>`).join('')}</div>`
  if (tab === '雇工') body = `<p class="bdesc">集市驿站 3 级后，每旬可雇 1 名工匠，俸禄 ×1.5。${P.actionsLeft.hire ? '本旬还能雇 1 人。' : '本旬不能再雇。'}</p>
    <div class="phr">${['冶铁', '军械', '营造', '医药', '酿酒'].map(k => `<button class="postbtn" data-hire="${k}" ${P.actionsLeft.hire ? '' : 'disabled'}>${k} · 1 星 100</button><button class="postbtn" data-hire2="${k}" ${P.actionsLeft.hire ? '' : 'disabled'}>${k} · 2 星 250</button>`).join('')}</div>`
  if (tab === '俘虏') body = T.captives.length ? T.captives.map(c => `<div class="rumor">${medal(c, 52)}<div><b class="kai">${esc(c.name)}</b> ${stars(c.star)}<p class="hint2 light">${esc(c.traits[0].key)} ${c.traits[0].now} · 忠诚 ${c.loyalty}</p></div>
      <div class="col">${btn('劝降', `data-pers="${c.id}"`, { sm: true, main: true, cost: 1, dis: !P.actionsLeft.persuade })}${btn('放走', `data-rel="${c.id}"`, { sm: true })}${btn('处斩', `data-exe="${c.id}"`, { sm: true })}</div></div>`).join('') + '<p class="hint2 light">每旬可劝 1 次；处斩威望 +10、道心 −5。</p>' : '<p class="hint2 light">没有俘虏。打赢后有机会俘获敌将。</p>'
  const box = layer(`<div class="grab"></div><header><h3>招人</h3><span class="plq">令 ${n1(P.stats.policy)}</span><button class="close" data-close aria-label="关闭">×</button></header>
    <div class="subtabs2">${TABS.map(t => `<button data-tab="${t}" aria-selected="${t === tab}">${t}${t === '传闻' && T.rumors.length ? '<i class="rd"></i>' : ''}</button>`).join('')}</div>${body}`)
  box.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => openRecruit(b.dataset.tab)))
  box.querySelectorAll('[data-c]').forEach(b => b.addEventListener('click', () => { const c = T.candidates.find(x => x.id === b.dataset.c); talentSheet(c, true) }))
  box.querySelectorAll('[data-rumor]').forEach(b => b.addEventListener('click', async () => { const env = await run(send('talent.rumor', { ref: b.dataset.rumor })); if (env) { const c = cfg().talents.find(t => t.ref === b.dataset.rumor); closeLayer(); reward({ title: c.name + ' 来投', img: fig(c), fallback: por(c), items: [c.traits[0][0] + ' ' + c.traits[0][1], '★'.repeat(c.star), c.yanyi ? '演义人物' : '史实人物'], seal: '得士' }) } }))
  box.querySelectorAll('[data-trait]').forEach(b => b.addEventListener('click', () => pickTalent(`派谁去寻访「${b.dataset.trait}」`, t => run(send('talent.search', { talentId: t.id, trait: b.dataset.trait }), `${t.name} 出发寻访，2 旬后回来`))))
  box.querySelectorAll('[data-hire],[data-hire2]').forEach(b => b.addEventListener('click', async () => { if (await run(send('talent.hire', { trait: b.dataset.hire || b.dataset.hire2, star: b.dataset.hire2 ? 2 : 1 }), '雇到一名工匠')) openRecruit('雇工') }))
  box.querySelectorAll('[data-pers]').forEach(b => b.addEventListener('click', async () => { const env = await run(send('talent.persuade', { captiveId: b.dataset.pers })); if (env) { toast(env.data.ok ? `劝降成功（成功率 ${env.data.odds}%）` : `没劝动（成功率 ${env.data.odds}%）`); openRecruit('俘虏') } }))
  box.querySelectorAll('[data-rel],[data-exe]').forEach(b => b.addEventListener('click', async () => { if (await run(send('talent.captive', { captiveId: b.dataset.rel || b.dataset.exe, act: b.dataset.rel ? 'release' : 'execute' }))) openRecruit('俘虏') }))
}
export function talentSheet(c, isCand) {
  const box = layer(`<div class="grab"></div><header>${medal(c, 48)}<h3>${esc(c.name)} ${stars(c.star)}</h3><button class="close" data-close aria-label="关闭">×</button></header>
    <div class="silk pad"><p>${c.traits.map(t => `${t.key} ${t.now}/${t.cap}`).join(' · ')} · 性格：${esc(c.character.join('、'))} · 信仰 ${c.faith}</p><p>五维 统${c.stats[0]} 武${c.stats[1]} 智${c.stats[2]} 政${c.stats[3]} 魅${c.stats[4]} · 俸禄每旬钱帛 ${c.salary}</p>${isCand ? `<p><b>安家费：</b>${nf(c.fee)} 钱帛 · 政令点 1</p>` : ''}</div>
    ${isCand ? `<div class="mainbtn in">${btn('收留', 'data-take', { main: true, cost: 1 })}</div>` : ''}`)
  box.querySelector('[data-take]')?.addEventListener('click', async () => { if (await run(send('talent.recruit', { candidateId: c.id }))) { closeLayer(); window.__guide?.('recruit'); reward({ title: c.name + ' 来投', img: null, items: [c.traits[0].key + ' ' + c.traits[0].now, '★'.repeat(c.star)], seal: '得士' }) } })
}

// ===================== 换装 / 训练 / 操练 =====================
export async function openRefit(to = 'daodun') {
  const A = store.get('army'), U = cfg().units, tr = A.troops[0], u = U.find(x => x.key === to)
  const from = u.from?.find(f => (tr.units[f] || 0) > 0) || u.from?.[0] || 'daozhong'
  const have = tr.units[from] || 0
  let count = Math.min(have, A.slotCap) - Math.min(have, A.slotCap) % 10
  const box = layer(`<div class="grab"></div><header><h3>换装 · 练兵</h3><span class="plq">令 ${n1(store.get('player').stats.policy)}</span><button class="close" data-close aria-label="关闭">×</button></header>
    <div class="phr">${U.filter(x => x.from).map(x => `<button class="postbtn ${x.key === to ? 'on' : ''}" data-to="${x.key}">${x.name}</button>`).join('')}</div>
    <div class="silk pad"><div class="req"><span>从</span><b>${esc(U.find(x => x.key === from).name)}（现有 ${nf(have)}）</b></div>
      <div class="slide2"><input type="range" min="0" max="${Math.min(have, A.slotCap)}" step="10" value="${count}" aria-label="人数"><span class="plq" data-v>${count}</span></div>
      <div data-q class="hint2">…</div></div>
    <div class="silk pad sm2">训练槽 ${A.slots.length} / ${A.slotCount}（每槽 ${A.slotCap} 人）${A.slots.map(s => `<div class="req"><span>${esc(U.find(x => x.key === s.unit).name)} ${s.count}</span><b>${fmt(left(s.dueAt))}</b></div>`).join('')}</div>
    <div class="mainbtn in two">${btn('退回道众', 'data-back')}${btn('开始训练', 'data-go', { main: true, cost: 1 })}</div><p class="reason2" data-r></p>`)
  const r = box.querySelector('input'), upd = async () => {
    count = +r.value; box.querySelector('[data-v]').textContent = count
    const q = (await quote('refit.quote', { from, to, count })).data
    box.querySelector('[data-q]').innerHTML = `消耗 ${Object.entries(q.cost || {}).map(([k, v]) => `${resName(k)} ${nf(v)}`).join('、') || '—'} · 训练 ${q.xun || 0} 旬`
    box.querySelector('[data-r]').textContent = q.can ? '' : reasonText(q.reason); box.querySelector('[data-go]').disabled = !q.can
  }
  r.addEventListener('input', upd); upd()
  box.querySelectorAll('[data-to]').forEach(b => b.addEventListener('click', () => openRefit(b.dataset.to)))
  box.querySelector('[data-go]').addEventListener('click', async () => { if (await run(send('army.refit', { from, to, count }), '进入训练槽')) openRefit(to) })
  box.querySelector('[data-back]').addEventListener('click', async () => { const k = Object.keys(tr.units).find(k => k !== 'daozhong' && tr.units[k] > 0); if (!k) return toast('没有可退回的兵'); if (await run(send('army.refit', { from: k, to: 'daozhong', count: tr.units[k] }), '退回道众，装备回收 80%')) openRefit(to) })
}

// ===================== 战斗演出（普通战 / 讨伐守城 / 长社五段） =====================
let battleTimer = null
export function openBattle(b) {
  if (!b) return
  clearInterval(battleTimer)
  const seg = b.segs[b.seg - 1]; if (!seg) return
  const cs = b.kind === 'changshe'
  let leftS = 10
  const total = b.me.power + b.foe.power
  const box = layer(`${cs ? `<img class="csart" alt="" src="assets/scenes/cs${seg.art}.webp">` : ''}<div class="phase2 kai">${cs ? '长社之围' : b.kind === 'siege' ? '守城' : '征战'} · 第 ${b.seg} / ${b.segs.length} 段</div>
    <div class="bigword kai">${esc(seg.title)}</div>
    <div class="forces"><span>${esc(b.me.name)} ${nf(b.me.men)}</span><div class="vs"><span style="width:${b.me.power / total * 100}%">战力 ${nf(b.me.power)}</span><span>${nf(b.foe.power)}</span></div><span>${esc(b.foe.name)} ${nf(b.foe.men)}</span></div>
    ${b.general && b.seg === 2 ? `<div class="gline">${medal({ por: b.general.por }, 46)}<span>${esc(b.general.name)}：「${esc(b.general.line)}」</span></div>` : ''}
    <p class="scene2">${esc(seg.text)}</p><div class="cd"><i style="width:100%"></i></div>
    <div class="bopts">${seg.options.map((o, n) => `<button class="b2 ${n === seg.advisorPick ? 'glow' : 'wood'}" data-o="${n}">${esc(o)}</button>${n === seg.advisorPick ? '<small class="sug">↑ 军师建议</small>' : ''}`).join('')}</div>`, 'battle2', { noScrim: true })
  box.classList.remove('shake'); void box.offsetWidth; box.classList.add('shake')
  const pick = async n => {
    clearInterval(battleTimer)
    const env = await run(send('battle.choice', { battleId: b.id, seg: b.seg, choice: n }))
    if (!env) return
    if (env.data.result) { closeLayer(); return battleReport(env.data) }
    openBattle(store.get('battle'))
  }
  box.querySelectorAll('[data-o]').forEach(x => x.addEventListener('click', () => pick(+x.dataset.o)))
  const bar = box.querySelector('.cd i')
  battleTimer = setInterval(() => { leftS--; bar.style.width = leftS * 10 + '%'; if (leftS <= 0) pick(seg.advisorPick ?? 0) }, 1000)
}
function battleReport({ result, kind }) {
  const items = [result.win ? '胜' : '败', `折损 ${nf(result.lost)} 人`, ...(result.saved ? [`救回 ${nf(result.saved)}`] : []), ...Object.entries(result.loot || {}).filter(([k, v]) => v && k !== 'captive').map(([k, v]) => `${resName(k)} +${nf(v)}`), ...(result.loot?.captive ? [`俘获 ${result.loot.captive}`] : [])]
  if (result.win) reward({ title: kind === 'changshe' ? result.text.split('：')[0] : kind === 'siege' ? '打退讨伐' : '大捷', img: kind === 'changshe' ? 'assets/scenes/cs6.webp' : 'assets/ui2/tok_army.webp', items, seal: '克敌' })
  else layer(`<div class="card"><div class="kind">战报</div><h3>${esc(result.text)}</h3><div class="ritems">${items.map(t => `<span class="plq">${esc(t)}</span>`).join('')}</div><div class="mainbtn in">${btn('收兵', 'data-close')}</div></div>`, 'modal')
}

// ===================== 通知：节点开场、离线摘要、被攻击、出走、寻访、前因后果 =====================
export async function showNotice(n) {
  const ack = () => send('notice.ack', { noticeId: n.id })
  if (n.kind === 'node') {
    const I = cfg().nodeIntro[n.nodeId]
    if (!I) return ack()
    const box = layer(`<img class="nodeart" alt="" src="assets/scenes/${I.art}.webp"><div class="nodebody"><div class="ribbon2 nodettl">${esc(n.title)}</div>${I.lines.map((l, k) => `<p style="animation-delay:${.4 + k * .5}s">${esc(l)}</p>`).join('')}<small class="hint2 light">${esc(I.history)}</small>
      <div class="mainbtn in">${btn('继续', 'data-ok', { main: true })}</div></div>`, 'nodeintro', { onClose: ack })
    box.querySelector('[data-ok]').addEventListener('click', () => closeLayer())
    return
  }
  if (n.kind === 'offline') {
    const d = n.delta || {}
    const box = layer(`<div class="grab"></div><header><h3>${esc(n.title)}</h3></header><div class="silk pad">${Object.entries(d).filter(([, v]) => v).map(([k, v]) => `<div class="req"><span>${ico(k)}${resName(k)}</span><b class="${v < 0 ? 'bad' : ''}">${v > 0 ? '+' : ''}${nf(v)}</b></div>`).join('') || '风平浪静'}</div>
      <p class="hint2 light">离线时产出只累积约 1.6 旬，口粮和俸禄照扣（R-22-02）。超时的事件已按默认选项处理，详见军情 → 战报。</p><div class="mainbtn in">${btn('知道了', 'data-close', { main: true })}</div>`, 'sheet sheet2', { onClose: ack })
    return
  }
  if (n.kind === 'attacked') {
    const box = layer(`<div class="card"><img class="evart" alt="" src="assets/scenes/n3.webp"><div class="kind">军情 · 被攻击</div><h3>${esc(n.title)}</h3><p class="text">${esc(n.text)}</p>
      <div class="opts">${btn('迎战', 'data-fight', { main: true })}${btn('向同盟求援', 'data-help')}</div></div>`, 'modal', { onClose: ack })
    box.querySelector('[data-fight]').addEventListener('click', () => { closeLayer(); openBattle(store.get('battle')) })
    box.querySelector('[data-help]').addEventListener('click', () => { toast('已向颍川太平盟求援（同盟 Demo 不做，只发消息）'); closeLayer(); openBattle(store.get('battle')) })
    return
  }
  if (n.kind === 'ending') return ack().then(() => openEnding())
  layer(`<div class="card"><div class="kind">${esc({ left: '人才', search: '寻访', delayed: '前因后果', campaign: '军令' }[n.kind] || '提示')}</div><h3>${esc(n.title)}</h3><p class="text">${esc(n.text || '')}</p><div class="mainbtn in">${btn('知道了', 'data-close', { main: true })}</div></div>`, 'modal', { onClose: ack })
}

// ===================== 开场：卷轴旁白 → 六张出身牌 → 选址 → 起名 =====================
export function openOpening(onDone) {
  const O = cfg()?.origins || []
  const box = layer(`<div class="open2"><div class="scroll3"><p>光和六年冬，天下大疫，盗贼并起。</p><p>钜鹿张角自称「大贤良师」，以符水治病，十余年间徒众数十万。</p><p>「苍天已死，黄天当立，岁在甲子，天下大吉。」</p></div>
    <h3 class="kai">选你的出身</h3><div class="origins">${O.map((o, n) => `<button class="ocard ${o.playable ? '' : 'off'}" data-o="${o.key}" ${o.playable ? '' : 'aria-disabled="true"'}><img alt="" src="assets/ui2/origin_${o.art}.webp"><b class="kai">${esc(o.name)}</b><small>${esc(o.text)}</small></button>`).join('')}</div>
    <div class="namerow">${btn('下一步：选地方', 'data-next', { main: true })}</div></div>`, 'opening', { noScrim: true })
  let origin = 'taiping'
  box.querySelectorAll('[data-o]').forEach(b => b.addEventListener('click', () => { const o = O.find(x => x.key === b.dataset.o); if (!o.playable) return toast('Demo 只开放太平道起事；' + o.text); origin = o.key; box.querySelectorAll('[data-o]').forEach(x => x.classList.toggle('on', x === b)) }))
  box.querySelector('[data-o="taiping"]')?.classList.add('on')
  box.querySelector('[data-next]').addEventListener('click', () => { closeLayer(); openSitePick(origin, onDone) })
}
// 选址：在郡图上挑起事的地方。地方决定县城周边的山、河、路，也决定邻居是谁（郡图与出身选址.md）
function openSitePick(origin, onDone) {
  const SS = cfg()?.startSites || [], cm = cfg()?.countyMap, V = { z: 2.4, c: [36, 60] }
  let cur = SS[0]?.key
  const star = n => '★'.repeat(n) + '☆'.repeat(3 - n)
  const box = layer(`<div class="open2 sitepick"><h3 class="kai">在哪里起事</h3><p class="hint2 light">南阳郡，神上使张曼成一部。地方一旦定下，城外的山河道路、邻居是谁、官军从哪边来，都跟着定了。</p>
    <div class="spmap"><div class="cmapbox">${cm ? countySvg(cm, V) : ''}${SS.map(s => { const [a, b] = project(s.at, V); return `<button class="sppin" data-s="${s.key}" style="left:${a}%;top:${b}%"><i></i><span class="kai">${esc(s.name)}</span></button>` }).join('')}</div></div>
    <div class="spcards">${SS.map(s => `<button class="spcard" data-s="${s.key}"><div class="sphead"><b class="kai">${esc(s.name)}</b><small>${esc(s.near)}</small><em title="难度">${star(s.star)}</em></div><p>${esc(s.blurb)}</p>
      <ul>${s.pros.map(t => `<li class="up">${esc(t)}</li>`).join('')}${s.cons.map(t => `<li class="down">${esc(t)}</li>`).join('')}</ul></button>`).join('')}</div>
    <div class="namerow">${btn("返回", "data-back", { sm: true })}<label class="kai">你的名号<input id="lordName" value="张牛角" maxlength="6"></label>${btn('起事', 'data-go', { main: true })}</div></div>`, 'opening', { noScrim: true })
  const pick = k => { cur = k; box.querySelectorAll('[data-s]').forEach(x => x.classList.toggle('on', x.dataset.s === k)) }
  box.querySelectorAll('[data-s]').forEach(b => b.addEventListener('click', () => { pick(b.dataset.s); if (b.classList.contains('sppin')) box.querySelector(`.spcard[data-s="${b.dataset.s}"]`)?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }) }))
  pick(cur)
  box.querySelector('[data-back]').addEventListener('click', () => { closeLayer(); openOpening(onDone) })
  box.querySelector('[data-go]').addEventListener('click', async () => { const name = box.querySelector('#lordName').value.trim() || '张牛角'; if (await run(send('auth.login', { name, origin, site: cur }))) { closeLayer(); onDone?.() } })
}

// ===================== 新手引导十步 =====================
const GUIDE = [
  null,
  { text: '光和六年冬。你在乡里设了道堂，暗中传教。', target: null, wait: 'ok' },
  { text: '粮、钱帛、信众在顶上。资源每旬自动到账，建筑头上的气泡只是告诉你产了多少。', target: '#bRes', wait: 'ok' },
  { text: '点一块空地，建第一座太平道坛。', target: '#world', wait: 'build' },
  { text: '去「人才」页点「投奔名单」招一个人，再到建筑卡里让他当管事。', target: 'nav.tabs button[data-tab="人才"]', wait: 'steward' },
  { text: '右下角的卷轴是待办事件，处理一张。', target: '#bTodo', wait: 'event' },
  { text: '看看郡图：邻乡、坞堡、草寇都在上面。', target: 'nav.tabs button[data-tab="天下"]', wait: 'ok' },
  { text: '起事后可以派兵征粮。打仗分三段，每段 10 秒，不选就按军师的建议。', target: null, wait: 'ok' },
  { text: '军师的汇报不一定是真的。城里有头顶「！」的小人，点开对照，不对就质问他。', target: '#bAdviser', wait: 'ok' },
  { text: '起事后在校场把道众换装成刀盾、矛戟、弓手。', target: 'nav.tabs button[data-tab="军队"]', wait: 'ok' },
  { text: '每次上线：看汇报、处理事件、排满工匠队、练兵、招人。大战前记得祭天。', target: null, wait: 'ok' },
]
export function runGuide() {
  const P = store.get('player'); if (!P || P.guide.done) return
  const step = P.guide.step, G = GUIDE[step]; if (!G) return
  $('guide')?.remove()
  const el = document.createElement('div'); el.id = 'guide'; el.className = 'guide2'
  const t = G.target && document.querySelector(G.target)
  el.innerHTML = `<div class="gbubble">${medal({ por: 'adviser' }, 40)}<p><b class="kai">第 ${step} / 10 步</b> ${esc(G.text)}</p>${G.wait === 'ok' ? btn('好', 'data-ok', { sm: true, main: true }) : ''}<button class="gskip" data-skip>跳过引导</button></div>`
  $('stage').appendChild(el)
  if (t && t.id !== 'world') { const r = t.getBoundingClientRect(), s = $('stage').getBoundingClientRect(), k = s.width / 390; const hl = document.createElement('div'); hl.className = 'ghl'; Object.assign(hl.style, { left: (r.left - s.left) / k - 4 + 'px', top: (r.top - s.top) / k - 4 + 'px', width: r.width / k + 8 + 'px', height: r.height / k + 8 + 'px' }); el.appendChild(hl) }
  const next = async () => { el.remove(); await send('guide.step', { step }); runGuide() }
  el.querySelector('[data-ok]')?.addEventListener('click', next)
  el.querySelector('[data-skip]').addEventListener('click', async () => { el.remove(); await send('guide.step', { step: 10 }) })
  window.__guide = what => { if (what === G.wait) next() }
}

// ===================== 演示：节点时间轴 =====================
export function openTimeline() {
  if (!store.meta.demo) return toast('演示模式没开')
  const x = store.meta.xunIndex, keys = [['accum:0', '积 0'], ['accum:1', '积 5'], ['accum:2', '积 11'], ['n1', '①'], ['n2', '②'], ['n3', '③'], ['n4', '④'], ['n4:factual', '④史实'], ['n4:rewritten', '④改写'], ['n5', '⑤'], ['n6', '⑥'], ['n7', '⑦'], ['ending:1', '招安'], ['ending:2', '黑山'], ['ending:3', '落草'], ['ending:4', '流窜']]
  const box = layer(`<div class="grab"></div><header><h3>演示 · 节点时间轴</h3><span class="plq">第 ${x} 旬</span><button class="close" data-close aria-label="关闭">×</button></header>
    <div class="tl">${keys.map(([k, l]) => `<button class="tlpt ${k.startsWith('ending') ? 'end' : ''}" data-k="${k}">${l}</button>`).join('')}</div>
    ${xunRuler(x)}
    <div class="row3">${btn('推进一旬', 'data-step', { main: true })}${btn('推进三旬', 'data-auto')}${btn(autoT ? '停止自动' : '自动推进', 'data-run')}${btn('重新开局', 'data-reset', { sm: true })}</div>
    <p class="hint2 light">快照取第二十二节统一目标表中值；④ 之后可切「史实 / 改写」对比。长按左上头像 3 秒打开这里。</p>`)
  box.querySelectorAll('[data-k]').forEach(b => b.addEventListener('click', async () => { if (await run(send('demo.jump', { key: b.dataset.k }), '已跳到 ' + b.textContent)) closeLayer() }))
  box.querySelector('[data-step]').addEventListener('click', () => run(send('demo.clock', { xun: 1 }), '推进一旬'))
  box.querySelector('[data-auto]').addEventListener('click', () => run(send('demo.clock', { mode: 'auto', untilXun: store.meta.xunIndex + 3 }), '推进三旬'))
  box.querySelector('[data-reset]').addEventListener('click', () => { stopAuto(); closeLayer(); openOpening() })
  // 刻度：点后面的旬就推进到那一旬（只能往后走；往前用上面的节点快照）
  box.querySelectorAll('[data-x]').forEach(b => b.addEventListener('click', async () => { const to = +b.dataset.x, n = to - store.meta.xunIndex; if (n <= 0) return toast('只能往后推；往前请点上面的节点'); if (await run(send('demo.clock', { mode: 'auto', untilXun: to }), `推进到第 ${to} 旬`)) openTimeline() }))
  box.querySelector('[data-run]').addEventListener('click', () => { if (autoT) stopAuto(); else autoT = setInterval(async () => { if (store.get('player')?.phase === 'ending' || document.querySelector('.battle2')) return stopAuto(); await send('demo.clock', { xun: 1 }); if (document.querySelector('.tlbar')) openTimeline() }, 4000); openTimeline() })
}
let autoT = null
const stopAuto = () => { clearInterval(autoT); autoT = null; if (document.querySelector('.tlbar')) openTimeline() }
// 48 旬逐旬刻度，按节点分段着色，当前旬高亮
function xunRuler(x) {
  const N = config().nodes, total = N[N.length - 1].to
  return `<div class="tlbar" role="group" aria-label="逐旬刻度">${Array.from({ length: total }, (_, k) => { const n = N.find(m => k >= m.from && k < m.to); return `<button class="tk n${n.id} ${k === x ? 'now' : k < x ? 'past' : ''} ${k === n.from ? 'head' : ''}" data-x="${k}" title="第 ${k} 旬 · ${esc(n.name)}"></button>` }).join('')}</div>
    <div class="tllab">${N.map(n => `<span style="flex:${n.to - n.from}">${n.id ? '①②③④⑤⑥⑦'[n.id - 1] : '积'}</span>`).join('')}</div>`
}

// ===================== 幕终：分岔 + 结算卡 =====================
export function openEnding() {
  const P = store.get('player')
  if (P.ending) {
    const e = P.ending, c = e.card
    return layer(`<img class="nodeart" alt="" src="assets/scenes/end.webp"><div class="nodebody endcard"><div class="ribbon2 nodettl">中平元年征战录</div>
      <h3 class="kai">${esc(e.name)}</h3><p>${esc(e.text)}</p>
      <div class="ritems static"><span class="plq">信众 ${nf(c.followers)}</span><span class="plq">兵员 ${nf(c.soldiers)}</span><span class="plq">威望 ${nf(c.prestige)}</span><span class="plq">长社：${esc({ rewrite: '改写历史', retreat: '全身而退', defeat: '照史实大败' }[c.changshe] || c.changshe)}</span></div>
      <div class="silk pad sm2"><b class="kai">关键抉择</b>${(c.choices || []).map(t => `<div>· ${esc(t)}</div>`).join('') || '—'}</div>
      <p class="hint2 light">史实：十二月改元中平，黄巾主力皆败。第二幕「黑山与白波」敬请期待。</p><div class="mainbtn in">${btn('分享征战录', 'data-share', { main: true })}</div></div>`, 'nodeintro').querySelector('[data-share]').addEventListener('click', () => toast('分享在正式版接入小游戏分享'))
  }
  const opts = P.endingOptions || []
  const box = layer(`<img class="nodeart" alt="" src="assets/scenes/end.webp"><div class="nodebody"><div class="ribbon2 nodettl">幕终 · 何去何从</div>
    ${opts.map(o => `<button class="endopt ${o.ok ? '' : 'off'}" data-b="${o.key}" ${o.ok ? '' : 'aria-disabled="true"'}><b class="kai">${esc(o.name)}</b><small>${esc(o.text)}${o.ok ? '' : '（条件未满足）'}</small></button>`).join('')}</div>`, 'nodeintro')
  box.querySelectorAll('.endopt:not(.off)').forEach(b => b.addEventListener('click', async () => { if (await run(send('ending.branch', { branch: b.dataset.b }))) openEnding() }))
}
// 位阶公布（① 起事那一刻）
export function rankNotice() {
  const P = store.get('player')
  layer(`<div class="card"><div class="kind">位阶公布</div><h3>黄巾 · ${esc(P.rank)}</h3><p class="text">按积累期积分（编伍人数 + 信众 ÷ 10 + 威望），你得了「${esc(P.rank)}」的位阶。品级越高，能收的名人越多，越能参加大战。</p><div class="mainbtn in">${btn('领命', 'data-close', { main: true })}</div></div>`, 'modal')
}

// ===================== 主公档案（点头像） =====================
export function openLord(tab = '档案') {
  const P = store.get('player'), m = store.meta, O = config().origins?.find(o => o.key === P.origin), f = P.res.followers
  const site = config().startSites?.find(s => s.key === P.site)
  const RK = [['乡帅', 0], ['渠帅', 1000], ['小方', 3000], ['大方', 7000]], ri = RK.findIndex(r => r[0] === P.rank), nx = RK[ri + 1]
  const log = (store.get('log') || []).slice(0, 5), H = P.history || []
  const lordPane = () => `<div class="lordtop">${medal({ por: 'lord' }, 64)}<div><b class="kai big">${esc(P.name)}</b><p class="hint2">${esc(O?.name || '')}${site ? ` · 起事于${esc(site.name)}（${esc(site.near)}）` : ''} · ${esc(m.node?.name || '')} · ${esc([].concat(m.node?.month || '').join('～'))}（${season(m.node?.id || 0)}）</p></div></div>
    <div class="silk pad"><div class="ranks">${RK.map(([n], k) => `<span class="${k <= ri ? 'on' : ''}">${n}</span>`).join('<i>›</i>')}</div>
      <div class="prog2"><i style="width:${nx ? Math.min(100, (f - RK[ri][1]) / (nx[1] - RK[ri][1]) * 100) : 100}%"></i></div>
      <small>${nx ? `信众 ${nf(f)} / ${nf(nx[1])}，到了升「${nx[0]}」` : '已是最高品级'} · 品级越高，名人越多、越能参加大战</small></div>
    <div class="silk pad grid2c">
      <div class="req"><span>威望</span><b>${nf(P.stats.prestige)}</b></div><div class="req"><span>信众</span><b>${nf(f)}</b></div>
      <div class="req"><span>兵员</span><b>${nf(P.res.soldiers)}</b></div><div class="req"><span>道心</span><b>${n1(P.stats.daoXin)}</b></div>
      <div class="req"><span>追剿</span><b>${n1(P.stats.pressure)}</b></div><div class="req"><span>粮可支</span><b>${P.grainXun ?? '—'} 旬</b></div></div>
    <div class="silk pad"><b class="kai">近事</b>${log.map(l => `<div class="req"><span>第${l.xun}旬 ${esc(l.tag)}</span><b class="sm2">${esc(l.text)}</b></div>`).join('') || '<p class="hint2">还没有记录。</p>'}</div>
    <p class="hint2 light">${H.length ? `已记录 ${H.length} 旬走势，道坛里看曲线。` : ''}${m.demo ? '长按头像 3 秒打开演示时间轴。' : ''}</p>`
  const opt = (k, label, list, note = '') => `<div class="setrow"><div><b>${label}</b>${note ? `<small>${note}</small>` : ''}</div><div class="seg" role="radiogroup" aria-label="${label}">${list.map(([v, t]) => `<button role="radio" aria-checked="${setting(k) === v}" data-set="${k}" data-v='${JSON.stringify(v)}'>${t}</button>`).join('')}</div></div>`
  const setPane = () => `<div class="silk pad setgrp"><b class="kai">画面</b>
      ${opt('quality', '画质', [['high', '高清'], ['saver', '省电']], '省电：地面画得粗一些，帧率减半，手机不容易发烫')}
      ${opt('motion', '动态效果', [['auto', '跟随系统'], ['on', '全开'], ['off', '减少']], '减少：旗子、树、行人、特效都不动')}
      ${opt('textSize', '字号', [['std', '标准'], ['lg', '大字']])}</div>
    <div class="silk pad setgrp"><b class="kai">据点地图</b>
      ${opt('startView', '进入据点时', [['street', '街景'], ['city', '全城']])}
      ${opt('walkers', '街上的行人', [[true, '显示'], [false, '隐藏']])}
      ${opt('labels', '全城档区名牌', [[true, '显示'], [false, '隐藏']])}
      ${opt('roadLabels', '路名牌', [[true, '显示'], [false, '隐藏']], '地图边上写着路通往哪里的牌子')}</div>
    <div class="silk pad setgrp"><b class="kai">声音</b><div class="setrow"><div><b>音乐 · 音效</b><small>Demo 还没有声音，正式版在这里调音量</small></div><div class="seg"><button disabled>暂无</button></div></div></div>
    <div class="silk pad setgrp"><b class="kai">其他</b>
      <div class="setrow"><div><b>恢复默认设置</b></div><div class="seg"><button data-defaults>恢复</button></div></div>
      <div class="setrow"><div><b>小游戏版预览</b><small>正式平台是微信小游戏，界面在逐页迁移；新的「局势」玩法先在这里</small></div><div class="seg"><button data-mg>打开</button></div></div>
      ${m.demo ? `<div class="setrow"><div><b>重新开局</b><small>清掉这台设备上的演示存档，从开场重新选出身、选地方</small></div><div class="seg"><button data-restart class="danger">重新开局</button></div></div>
      <div class="confirm2" hidden><p>确定重新开局？现在的进度会全部清掉，不能恢复。</p><div class="seg"><button data-restart-no>算了</button><button data-restart-yes class="danger">清掉重来</button></div></div>` : ''}
      <p class="hint2">版本 ${esc(config().version || '')} · 设置只存在这台设备上</p></div>`
  const box = layer(`<div class="grab"></div><header><h3>主公</h3><button class="close" data-close aria-label="关闭">×</button></header>
    <div class="seg lordtabs" role="tablist">${['档案', '设置'].map(t => `<button role="tab" data-ltab="${t}" aria-selected="${t === tab}">${t}</button>`).join('')}</div><div class="lordbody"></div>`)
  const body = box.querySelector('.lordbody')
  const draw = t => {
    tab = t; box.querySelectorAll('[data-ltab]').forEach(b => b.setAttribute('aria-selected', b.dataset.ltab === t))
    body.innerHTML = t === '设置' ? setPane() : lordPane()
    body.querySelectorAll('[data-set]').forEach(b => b.addEventListener('click', () => { setSetting(b.dataset.set, JSON.parse(b.dataset.v)); draw('设置') }))
    body.querySelector('[data-defaults]')?.addEventListener('click', () => { resetSettings(); draw('设置'); toast('已恢复默认设置') })
    body.querySelector('[data-mg]')?.addEventListener('click', () => { location.href = 'mg.html' })
    const cf = body.querySelector('.confirm2')
    body.querySelector('[data-restart]')?.addEventListener('click', () => { cf.hidden = false })
    body.querySelector('[data-restart-no]')?.addEventListener('click', () => { cf.hidden = true })
    body.querySelector('[data-restart-yes]')?.addEventListener('click', () => { resetDemo(); location.reload() })
  }
  box.querySelectorAll('[data-ltab]').forEach(b => b.addEventListener('click', () => draw(b.dataset.ltab)))
  draw(tab)
  return box
}

// ===================== 守城预案（第十七节；不花政令点） =====================
export function openDefense(after) {
  const P = store.get('player'), cur = P.defensePlan || 'closed'
  const box = layer(`<div class="grab"></div><header><h3>守城预案</h3><button class="close" data-close aria-label="关闭">×</button></header>
    <p class="bdesc">你不在线时官军来攻，军师按这个预案守。军师说错只影响临阵细节，不改大方向。</p>
    <div class="col">${(cfg().defensePlans || []).map(d => `<button class="endopt ${d.key === cur ? 'on' : ''}" data-plan="${d.key}"><b class="kai">${esc(d.name)}${d.key === cur ? ' · 当前' : ''}</b><small>${esc(d.text)}</small></button>`).join('')}</div>`)
  box.querySelectorAll('[data-plan]').forEach(b => b.addEventListener('click', async () => { if (await run(send('defense.plan', { plan: b.dataset.plan }), '预案改为' + b.querySelector('b').textContent.replace(' · 当前', ''))) { closeLayer(); after?.() } }))
}

// ===================== 未归附的里（据点版图设计.md 第五节） =====================
export function openWard(w, def) {
  const P = store.get('player')
  if (w.state === 'burnt') {
    const b = layer(`<div class="grab"></div><header><h3>${esc(w.name)} · 被烧</h3><button class="close" data-close aria-label="关闭">×</button></header>
      <p class="bdesc">城破那天郡兵在这里放了火，房子烧成了瓦砾。清掉瓦砾、重新搭屋，里里的人才会回来。</p>
      <div class="silk pad"><div class="req"><span>花费</span><b>${ico('wood')}木石 200 · ${ico('grain')}粮 200 · 政令点 1</b></div></div>
      <div class="mainbtn in">${btn('重修', 'data-go', { main: true, cost: 1, dis: P.stats.policy < 1 || P.res.wood < 200 || P.res.grain < 200 })}</div>`)
    b.querySelector('[data-go]').addEventListener('click', async () => { if (await run(send('ward.pacify', { wardId: w.id }), `${w.name}重修了`)) closeLayer() })
    return
  }
  const box = layer(`<div class="grab"></div><header><h3>${esc(w.name)} · 未归附</h3><button class="close" data-close aria-label="关闭">×</button></header>
    <p class="bdesc">起事那天，这个里的人关了里门观望。开仓赈济、派人去说，里门才会打开；归附后里里的人入道，破屋可以拆、空地可以建。</p>
    <div class="silk pad"><div class="req"><span>花费</span><b>${ico('grain')}粮 300 · 政令点 1</b></div><div class="req"><span>得到</span><b>${ico('followers')}信众 +200，里里的地基可用</b></div></div>
    <div class="mainbtn in">${btn('开仓安抚', 'data-go', { main: true, cost: 1, dis: P.stats.policy < 1 || P.res.grain < 300 })}</div>`)
  box.querySelector('[data-go]').addEventListener('click', async () => { if (await run(send('ward.pacify', { wardId: w.id }), `${w.name}归附了`)) closeLayer() })
}
