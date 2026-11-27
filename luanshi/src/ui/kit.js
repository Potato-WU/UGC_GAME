// 界面公共组件：图标、弹层、提示、飘字、器物件片段。不含任何规则。
import { reduced } from '../settings.js'
import { config } from '../api/index.js'
export const $ = id => document.getElementById(id)
export const stage = () => $('stage')
export const A = 'assets/'
export const U2 = 'assets/ui2/'
export const nf = n => Math.floor(n ?? 0).toLocaleString('en-US')
export const n1 = n => (Math.round((n ?? 0) * 10) / 10).toString()
export const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
export const CN = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十']
// 资源与数值的图标（Codex 图标；缺图时用一个字）
const ICON_FILE = { grain: 'grain', coin: 'money', followers: 'people', wood: 'wood', weapon: 'arms', bow: 'arms', crossbow: 'arms', armor: 'arms', iron: 'wood', soldiers: 'arms', daoXin: 'dao', pressure: 'hunt', prestige: 'prestige', policy: 'todo', time: 'time', build: 'build', up: 'up', flag: 'flag' }
const ICON_CH = { wine: '酒', grain: '粮', coin: '钱', followers: '众', wood: '木', iron: '铁', weapon: '兵', bow: '弓', crossbow: '弩', armor: '甲', soldiers: '兵', daoXin: '道', pressure: '剿', prestige: '威', policy: '令', time: '时', build: '建', up: '升', flag: '旗' }
export const ico = k => ICON_FILE[k] ? `<img class="ico" alt="${ICON_CH[k] || ''}" src="assets/ui/icon_${ICON_FILE[k]}.webp" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'ico',textContent:'${ICON_CH[k] || ''}'}))">` : `<span class="ico">${ICON_CH[k] || ''}</span>`
export const resName = k => config()?.resNames?.[k] || config()?.statNames?.[k] || ({ morale: '军纪' })[k] || k
export const bName = k => config()?.buildings?.find(b => b.key === k)?.name || k
export const corners = '<i class="cn tl"></i><i class="cn tr"></i><i class="cn bl"></i><i class="cn br"></i>'
export const stars = (n, cls = '') => `<span class="st2 ${cls}">${'★'.repeat(n || 0)}</span>`
export const por = t => t?.por ? `assets/ui/por_${t.por}.webp` : null
export const fig = t => t?.por ? `assets/ui2/fig_${t.por}.webp` : null
export const medal = (t, size, txt) => `<span class="medal" style="width:${size}px;height:${size}px"><span class="pic" style="${por(t) ? `background-image:url(${por(t)})` : ''}">${txt ?? (t ? (por(t) ? '' : esc(t.name[0])) : '+')}</span></span>`
export const pts = n => n ? `<i class="pts" title="花 ${n} 政令点">令${n}</i>` : ''
export const btn = (label, attrs = '', { main = false, sm = false, cost = 0, dis = false } = {}) => `<button class="b2 ${main ? 'glow' : 'wood'} ${sm ? 'sm' : ''}" ${attrs} ${dis ? 'disabled' : ''}>${label}${pts(cost)}</button>`
export const reasonText = r => r ? (typeof r === 'string' ? r : r.text) : ''

// ---------- 弹层（同时只有一层；背景压暗模糊，点背景关闭） ----------
let closer = null
export function layer(html, cls = 'sheet sheet2', { onClose, noScrim } = {}) {
  const L = $('layer')
  L.innerHTML = `${noScrim ? '' : '<div class="scrim"></div>'}<div class="${cls}" role="dialog" aria-modal="true">${html}</div>`
  const box = L.lastChild
  const close = () => { if (L.contains(box)) L.innerHTML = ''; closer = null; onClose?.() }
  L.firstChild?.classList?.contains('scrim') && L.firstChild.addEventListener('click', close)
  box.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', close))
  closer = close
  return box
}
export const closeLayer = () => closer?.()
export const layerOpen = () => !!$('layer').firstChild
addEventListener('keydown', e => { if (e.key === 'Escape') closer?.() })

export function toast(t) { stage().querySelector('.toast')?.remove(); const el = document.createElement('div'); el.className = 'toast'; el.textContent = t; stage().appendChild(el); setTimeout(() => el.remove(), 2200) }
const scale = () => stage().getBoundingClientRect().width / 390
export function fly(from, text, target) {
  const st = stage().getBoundingClientRect(), s = scale(), r = from.getBoundingClientRect ? from.getBoundingClientRect() : from
  const el = document.createElement('div'); el.className = 'fly'; el.textContent = text
  const x0 = (r.left + (r.width || 0) / 2 - st.left) / s - 30, y0 = (r.top - st.top) / s - 10
  el.style.left = x0 + 'px'; el.style.top = y0 + 'px'; stage().appendChild(el)
  requestAnimationFrame(() => requestAnimationFrame(() => {
    if (target) { const t = target.getBoundingClientRect(); el.style.transform = `translate(${(t.left - st.left) / s - x0}px, ${(t.top - st.top) / s - y0}px) scale(.7)` } else el.style.transform = 'translateY(-50px)'
    el.style.opacity = '0'
  }))
  setTimeout(() => el.remove(), 1100)
}
// 命令结果的统一处理：失败显示后端给的原因
export async function run(p, okText) {
  const env = await p
  if (env.ok === false) { toast(reasonText(env.reason) || '没成功'); return null }
  if (okText) toast(okText)
  return env
}
// 全屏演出：暗场 → 放射光 → 主体落下 → 绸带标题 → 奖励铜牌 → 盖章
export function reward({ title, img, fallback, items = [], seal = '功成' }) {
  const el = document.createElement('div'); el.className = 'reward2'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', title)
  el.innerHTML = `<div class="rays"></div><canvas class="sparks" width="390" height="844"></canvas>
    ${img ? `<img class="rimg" alt="" src="${img}" ${fallback ? `onerror="this.onerror=null;this.src='${fallback}'"` : ''}>` : ''}
    <div class="ribbon2 rtitle">${esc(title)}</div>
    <div class="ritems">${items.map((t, n) => `<span class="plq" style="animation-delay:${.9 + n * .25}s">${esc(t)}</span>`).join('')}</div>
    <span class="seal2 rseal">${esc(seal)}</span><p class="rtip">点击任意处继续</p>`
  stage().appendChild(el)
  const reduce = reduced()
  const cv = el.querySelector('canvas'), cx = cv.getContext('2d'), P = []
  if (!reduce) for (let k = 0; k < 90; k++) { const a = Math.random() * 6.28, v = 1 + Math.random() * 4; P.push({ x: 195, y: 360, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 2, l: 60 + Math.random() * 80, s: 1 + Math.random() * 2.5 }) }
  let alive = true
  const tick = () => { if (!alive) return; cx.clearRect(0, 0, 390, 844); for (const q of P) { if (q.l-- <= 0) continue; q.x += q.vx; q.y += q.vy; q.vy += .05; q.vx *= .99; cx.globalAlpha = Math.min(1, q.l / 40); cx.fillStyle = q.s > 2.5 ? '#fff3c4' : '#f2c94c'; cx.beginPath(); cx.arc(q.x, q.y, q.s, 0, 7); cx.fill() } requestAnimationFrame(tick) }
  tick()
  return new Promise(res => { setTimeout(() => el.addEventListener('click', () => { alive = false; el.classList.add('out'); setTimeout(() => { el.remove(); res() }, 300) }), 600) })
}

// 季节按节点月份：积累期十月～正月、⑦ 十一～十二月为冬；①～③ 春；④⑤ 夏；⑥ 秋（只是画面）
export const season = id => id === 0 || id >= 7 ? '冬' : id <= 3 ? '春' : id <= 5 ? '夏' : '秋'
