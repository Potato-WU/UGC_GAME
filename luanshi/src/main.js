// 入口：连后端 → 取状态 → 没建档就开场 → 挂据点画布、HUD、四页、通知队列。
import { init, getState, send, loadConfig, config } from './api/index.js'
import { store } from './store.js'
import { $, toast, layerOpen, reward, bName } from './ui/kit.js'
import { mount, focus, camera } from './ui/base.js'
import { renderHUD, tickHUD, openDrawer, explainGauge } from './ui/hud.js'
import { showPage, refreshPage, currentPage } from './ui/pages.js'
import { openPlot, openAnomaly, openEvent, openSect, openBattle, showNotice, openOpening, runGuide, openTimeline, openEnding, rankNotice, openLord, openWard } from './ui/overlays.js'

const seen = new Set()
let lastPhase = null, booted = false, pumpWait = null

async function boot() {
  await init()
  const env = await getState()
  if (env.ok === false && env.reason?.code === 'NO_PLAYER') { await loadConfig(); return openOpening(start) }
  if (env.ok === false) return toast(env.reason?.text || '连不上服务器')
  start()
}
function start() {
  if (booted) return afterChange()
  booted = true
  mount($('world'), $('marks'), { onPlot: p => openPlot(p), onAnomaly: a => openAnomaly(a), onWard: (w, def) => openWard(w, def) })
  store.on(afterChange)
  afterChange()
  setInterval(tickHUD, 1000)
  // 每 20 秒拉一次状态，让离线结算、到点的建筑和行军落地（后端按时间结算，前端只是去取）
  setInterval(() => { if (!document.hidden) getState() }, 20000)
  runGuide()
}
function afterChange() {
  const P = store.get('player'); if (!P) return
  renderHUD(); refreshPage()
  // 完工演出
  for (const d of store.get('stronghold')?.done || []) if (!seen.has('d' + d.plotId + ':' + d.level + ':' + store.meta.xunIndex) && seen.add('d' + d.plotId + ':' + d.level + ':' + store.meta.xunIndex) && !document.querySelector('.reward2')) reward({ title: `${bName(d.key)} ${d.level ? d.level + ' 级' : ''}落成`, img: `assets/buildings/b_${d.key === 'fu' ? 'fu_t1' : d.key}.webp`, items: d.effText ? [d.effText] : [], seal: '功成' })
  // 起事那一刻公布位阶
  if (lastPhase === 'accum' && P.phase !== 'accum') setTimeout(rankNotice, 600)
  lastPhase = P.phase
  pumpNotices()
}
// 通知按顺序一张一张弹，前一张关掉再弹下一张
function pumpNotices() {
  if (layerOpen() || document.querySelector('.reward2')) { if (!pumpWait) pumpWait = setTimeout(() => { pumpWait = null; pumpNotices() }, 800); return }
  const P = store.get('player'), n = (P.notices || []).find(x => !seen.has(x.id))
  if (n) { seen.add(n.id); return showNotice(n) }
  const B = store.get('battle')
  if (B && !seen.has('b' + B.id + ':' + B.seg)) { seen.add('b' + B.id + ':' + B.seg); return openBattle(B) }
  if (P.phase === 'ending' && !P.ending && !seen.has('ending')) { seen.add('ending'); return openEnding() }
}

// ---------- 常驻按钮 ----------
document.querySelectorAll('nav.tabs button').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('nav.tabs button').forEach(x => x.removeAttribute('aria-current'))
  b.setAttribute('aria-current', 'page')
  showPage(b.dataset.tab)
  if (b.dataset.tab === '天下') window.__guide?.('ok')
}))
$('bRes').addEventListener('click', e => openDrawer(e.currentTarget))
$('gDao').addEventListener('click', () => explainGauge('dao'))
$('gHunt').addEventListener('click', () => explainGauge('hunt'))
$('bAltar').addEventListener('click', () => openSect())
$('bTodo').addEventListener('click', () => openEvent(store.get('events')?.pending?.[0]))
$('bAdviser').addEventListener('click', () => { document.querySelector('nav.tabs button[data-tab="军情"]').click() })
$('bTime').addEventListener('click', () => store.meta.demo ? openTimeline() : null)
// 长按头像 3 秒：演示时间轴（只有后端开了演示模式才有）
let lp = null
const lord = $('bLord')
let lpFired = false
lord.addEventListener('pointerdown', () => { lpFired = false; lp = setTimeout(() => { lp = null; lpFired = true; openTimeline() }, 3000) })
lord.addEventListener('click', () => { if (lpFired) { lpFired = false; return } if (store.get('player')) openLord() })
for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) lord.addEventListener(ev, () => { clearTimeout(lp); lp = null })
document.addEventListener('visibilitychange', () => { if (!document.hidden && booted) getState() })
window.__ls = { store, send, openTimeline, focus, camera, layout: () => config()?.layouts?.[store.get('stronghold')?.layout] }   // 调试入口

// 390×844 竖屏画面按窗口缩放
function fit() { const holder = $('holder'), w = holder.clientWidth, h = Math.max(holder.clientHeight, 300), s = Math.min(w / 396, h / 850, 1.25); $('stage').style.transform = `scale(${s})`; holder.style.minHeight = Math.min(850 * s, 850 * 1.25) + 'px' }
addEventListener('resize', fit); fit()

boot()
