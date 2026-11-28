// 常驻层：顶部 HUD（头像、品级、威望、政令点、资源三项 + 抽屉、时间条、道心 / 追剿两个仪表）、浮动按钮、底部导航红点。
import { store } from '../store.js'
import { left, fmt } from '../time.js'
import { $, ico, nf, n1, esc, layer, resName } from './kit.js'

export function renderHUD() {
  const P = store.get('player'); if (!P) return
  const m = store.meta, c = P.caps
  $('lname').innerHTML = `${esc(P.name)}<small>${P.rank} · 威望 ${nf(P.stats.prestige)}</small><span class="prestige"><b style="width:${Math.min(100, P.stats.prestige / 3)}%"></b></span>`
  $('policy').textContent = `令 ${n1(P.stats.policy)}/12`
  $('policy').classList.toggle('low', P.stats.policy < 2)
  set('pGrain', P.res.grain, c.grain, P.grainXun < 3)
  set('pCoin', P.res.coin)
  set('pPeople', P.res.followers, c.followers)
  $('nodeName').textContent = m.node?.name || ''
  $('xunNo').textContent = `第 ${m.xunInNode || 1} 旬`
  $('gDaoV').textContent = n1(P.stats.daoXin); $('barDao').style.width = P.stats.daoXin + '%'
  $('gHuntV').textContent = n1(P.stats.pressure); $('barHunt').style.width = P.stats.pressure + '%'
  $('gHunt').classList.toggle('hot', P.stats.pressure >= 70)
  $('gHuntL').textContent = P.phase === 'accum' ? '风声' : '追剿'
  const ev = store.get('events')?.pending || []
  $('todoN').textContent = ev.length; $('todoN').hidden = !ev.length
  $('advSay').textContent = store.get('advisor')?.headline || ''
  $('sectBtnL').textContent = P.phase === 'accum' ? '道堂' : '道坛'
  dot('人才', (store.get('talent')?.candidates?.length || 0) > 0 && (store.get('talent')?.roster?.some(t => t.post === 'idle') || false))
  dot('军情', ev.length > 0)
  for (const w of P.waste || []) wasteToast(w)
}
function set(id, v, cap, warn) { const el = $(id); el.lastChild.textContent = nf(v); el.title = cap ? `上限 ${nf(cap)}` : ''; el.classList.toggle('low', !!warn); el.classList.toggle('full', !!cap && v >= cap) }
function dot(tab, on) { const b = document.querySelector(`nav.tabs button[data-tab="${tab}"]`); b.querySelector('.dot')?.remove(); if (on) b.insertAdjacentHTML('beforeend', '<span class="dot"></span>') }
const shownWaste = new Set()
function wasteToast(w) { const k = store.meta.xunIndex + w; if (shownWaste.has(k)) return; shownWaste.add(k); const el = document.createElement('div'); el.className = 'toast warn'; el.textContent = w; $('stage').appendChild(el); setTimeout(() => el.remove(), 3000) }
export function tickHUD() { const m = store.meta; if (m.nextXunAt) $('xunLeft').textContent = '本旬余 ' + fmt(left(m.nextXunAt)) }

export function openDrawer(btn) {
  const open = btn.getAttribute('aria-expanded') === 'true'
  $('stage').querySelector('.drawer')?.remove(); btn.setAttribute('aria-expanded', String(!open)); if (open) return
  const P = store.get('player'), c = P.caps, d = document.createElement('div'); d.className = 'drawer lacd'
  const row = (k, v, cap) => `<div>${ico(k)}<span>${resName(k)}</span><b>${nf(v)}${cap ? `<small>/${nf(cap)}</small>` : ''}</b></div>`
  d.innerHTML = `<h4>库存</h4><div class="grid">${row('wood', P.res.wood)}${row('iron', P.res.iron)}${row('weapon', P.res.weapon)}${row('bow', P.res.bow)}${row('crossbow', P.res.crossbow)}${row('armor', P.res.armor)}${row('wine', P.res.wine || 0)}</div>
    <h4>人口与上限</h4><div class="grid two">${row('followers', P.res.followers, c.followers)}${row('soldiers', P.res.soldiers, c.soldiers)}${row('grain', P.res.grain, c.grain)}<div>${ico('time')}<span>粮够吃</span><b>${P.grainXun} 旬</b></div></div>
    ${P.phase === 'accum' ? `<p class="hint2">暗中编伍 ${nf(P.hidden)} / ${nf(c.hidden || 0)} 人，起事时转为道众</p>` : ''}`
  $('stage').appendChild(d)
}
export function explainGauge(kind) {
  const P = store.get('player'), H = P.history || []
  const pts = (arr, max, min) => arr.map((v, n) => `${n * (300 / Math.max(1, arr.length - 1))},${80 - Math.max(0, Math.min(1, (v - min) / (max - min || 1))) * 70}`).join(' ')
  const dao = kind === 'dao', vals = H.map(h => dao ? h.daoXin : h.followers)
  const RULE = dao ? [['低于 30', '每旬信众流失 3%'], ['低于 40', '城里有人摘黄巾'], ['70 以上', '信众去道坛叩拜，可组建黄巾力士']] : [['25 起', '城外出现官军斥候'], ['50 起', '烽火台点火'], ['70', '下一旬郡兵讨伐（打退后重置到 40）']]
  layer(`<div class="grab"></div><header><h3>${dao ? '道心' : (P.phase === 'accum' ? '风声' : '追剿压力')} · ${n1(dao ? P.stats.daoXin : P.stats.pressure)}</h3><button class="close" data-close aria-label="关闭">×</button></header>
    ${dao && vals.length > 1 ? `<div class="silk pad"><svg class="chart" viewBox="0 0 300 84" preserveAspectRatio="none" role="img" aria-label="近十旬道心"><polyline fill="none" stroke="#a32b1f" stroke-width="2.5" points="${pts(vals, 100, 0)}"/></svg></div>` : ''}
    <div class="silk pad">${RULE.map(([a, b]) => `<div class="req"><b>${a}</b><span>${b}</span></div>`).join('')}</div>`)
}
