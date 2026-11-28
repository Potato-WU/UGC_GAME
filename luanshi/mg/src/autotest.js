// 全链路试玩自测（只在 build.mjs --autotest 时编进包）：在微信开发者工具的模拟器里按画面文字找按钮、用 __tap 模拟真实触摸，
// 一路走「评委速览」和「正常开局 → 起事 → 升帐 → 攻坞 → 郡兵来攻 → 长社 → 幕终」两条线。
// 每一步的结果和截图 POST 到本机记录服务（out/wxauto/collector.mjs，只监听 127.0.0.1）。
import { send as apiSend } from '../../src/api/index.js'
import { store } from '../../src/store.js'
import { closeAll } from './ui/kit.js'
const LOG = typeof __LS_BUILD_AUTOTEST__ !== 'undefined' ? __LS_BUILD_AUTOTEST__ : ''
const sleep = ms => new Promise(r => setTimeout(r, ms))
const post = (p, data) => new Promise(ok => wx.request({ url: LOG + p, method: 'POST', data, header: { 'content-type': 'application/json' }, success: ok, fail: ok }))
let n = 0
function findText(str, nth = 0) { const hits = []; const walk = o => { if (!o.visible || o.worldAlpha === 0) return; if (typeof o.text === 'string' && o.text.includes(str)) { let p = o; while (p && !(p.eventMode === 'static' && p.listenerCount && (p.listenerCount('pointerup') || p.listenerCount('pointertap')))) p = p.parent; if (p) { const b = p.getBounds(); hits.push({ x: b.x + b.width / 2, y: b.y + b.height / 2 }) } } for (const c of o.children || []) walk(c) }; walk(globalThis.__app.stage); return hits[nth] || null }
// 开场页时还没有 __mg（进城后才挂），这里自带一套
const M = () => ({ app: globalThis.__app, find: findText, send: apiSend, store, closeAll, openPlot: p => globalThis.__mg?.openPlot(p), showPage: n => globalThis.__mg?.showPage(n) })
async function shot(name) {
  try { const c = M().app.view; const f = c.toTempFilePathSync({ fileType: 'png', destWidth: 390, destHeight: Math.round(390 * c.height / c.width) }); const b64 = wx.getFileSystemManager().readFileSync(f, 'base64'); await post('/shot', { name: String(++n).padStart(2, '0') + '_' + name, b64 }) } catch (e) { await post('/log', { step: name, ok: false, detail: 'shot ' + e.message }) }
}
const texts = () => { const out = []; const walk = o => { if (!o.visible || o.worldAlpha < .05) return; if (typeof o.text === 'string' && o.text.trim()) out.push(o.text.trim()); for (const c of o.children || []) walk(c) }; walk(M().app.stage); return out }
const has = s => texts().some(t => t.includes(s))
async function tap(str, wait = 900, nth = 0) { const p = M().find(str, nth); if (!p) return false; globalThis.__tap(p.x, p.y); await sleep(wait); return true }
async function tapAt(x, y, wait = 600) { globalThis.__tap(x, y); await sleep(wait) }
const send = async (t, p = {}) => { const r = await M().send(t, p); return r?.ok !== false ? 'ok' : 'FAIL ' + JSON.stringify(r?.reason) }
const fails = []
async function step(name, fn) {
  let ok = true, detail = ''
  try { detail = (await Promise.race([fn(), sleep(150000).then(() => { throw new Error('超时') })])) ?? '' } catch (e) { ok = false; detail = 'ERR ' + (e && e.message) }
  if (/FAIL|✗/.test(String(detail))) ok = false
  if (!ok) fails.push(name)
  const P = M().store.get('player') || {}
  await post('/log', { step: name, ok, detail: String(detail).slice(0, 600), st: { 旬: M().store.meta.xunIndex, 节点: M().store.meta.node?.name, 阶段: P.phase, 粮: P.res?.grain, 钱: P.res?.coin, 信众: P.res?.followers, 兵: P.res?.soldiers, 令: P.stats?.policy } })
  await shot(name)
}
const clear = async (k = 4) => { for (let i = 0; i < k; i++) { M().closeAll(); await sleep(200) } }
// 弹出来的卡一张张点掉（按常见按钮名）
async function drain(max = 12) { const B = ['继续', '知道了', '领命', '收兵', '好', '迎战', '照预案守城', '〔军师建议〕', '跳过', '收兵回城']; let k = 0; for (; k < max; k++) { let hit = false; if (has('点任意处继续')) { await tapAt(195, 400, 1500); hit = true; continue } for (const b of B) if (await tap(b, 700)) { hit = true; break } if (!hit) break } return k }

export async function runAutotest() {
  for (let i = 0; i < 60 && !globalThis.__app; i++) await sleep(500)
  await post('/log', { step: 'start', ok: true, detail: 'autotest 启动 ' + new Date().toISOString() })
  for (let i = 0; i < 80 && !has('评委速览'); i++) await sleep(500)   // 等开场页
  await sleep(1500)

  // ===== 一、评委速览 =====
  await step('A1_开场页', async () => has('评委速览') ? '看到出身牌和评委速览' : '✗ 没有开场页')
  await step('A2_评委速览', async () => { await tap('评委速览', 5000); return has('第 1 /') ? '进城，引导第 1 步' : '✗ 没进评委速览 ' + texts().slice(0, 6).join('|') })
  await step('A3_升帐', async () => {
    await tap('好', 1000); await tap('军帐', 1500); await tap('击鼓聚将', 5000)
    const K = M().store.get('council'), ms = K?.matters || []
    if (!ms.length) return '✗ 没有议题'
    const m = ms[0]; await tap('竹简 ·', 900); await tap(m.title.slice(0, 4), 1300)
    for (let i = 0; i < 16 && !has('令箭 ·'); i++) await tapAt(195, 200, 700)
    const c0 = m.claims[0]; await tap('竹简 ·', 800); await tap(c0.name, 1800); for (let i = 0; i < 4 && !has('令箭 ·'); i++) await tapAt(195, 200, 900)
    const K2 = M().store.get('council'); await tap('令箭 ·', 700); await tap(c0.name, 1800); for (let i = 0; i < 3; i++) await tapAt(195, 200, 700)
    const done = M().store.get('council').matters.find(x => x.id === m.id)?.done
    return `议题 ${ms.map(x => x.title).join(' / ')}；追问剩 ${K2.asks}；采纳 ${done ? '成' : '✗ 未成'}`
  })
  await step('A4_事件场面', async () => {
    await clear(); await tap('城池', 1000); if (has('第 2 /')) await tap('好', 800)
    const ev = M().store.get('events').pending; if (!ev.length) return '✗ 没有待办事件'
    await tapAt(355, 720, 5000)
    if (!globalThis.__sceneOn) { await clear(); return '有 ' + ev.length + ' 张事件，没进场面（卡片式）' }
    for (const i of [0, 4, 8]) { try { await globalThis.__scene.probe(i) } catch {} await sleep(700) }
    await tap('定夺', 1200); const ok = await tap('〔军师建议〕', 3500) || await tap('★', 3500); await clear(); return '场面走近看 3 次，定夺' + (ok ? '' : '（没找到建议选项）')
  })
  await step('A5_攻樊家坞', async () => {
    await clear(); if (has('第 4 /') || has('第 3 /')) await tap('好', 800)
    await tap('郡图', 1500); if (!(await tap('樊氏坞堡', 1200))) return '✗ 郡图上找不到樊氏坞堡'
    await tap('出兵', 1500); await tap('走大路', 3500)
    if (!M().store.get('siege')) return '✗ 没进攻坞 ' + texts().slice(-4).join('|')
    await sleep(2000); await tap('不立，开始布兵', 1200); const auto = await tap('军师布兵', 1500); globalThis.__siege?.speed?.(8)
    for (let i = 0; i < 100 && !has('收兵回城'); i++) await sleep(1500)
    const res = texts().filter(t => /三功|折兵/.test(t)).join(' '); await shot('A5_战报'); await tap('收兵回城', 2500)
    return (auto ? '一键布兵；' : '✗ 没有一键布兵；') + (res || '✗ 没出战报')
  })
  await step('A6_史书', async () => { await clear(); await tap('史书', 2500); await tap('好', 800); return '史书 ' + (M().store.get('player').chronicle || []).length + ' 节' })

  // ===== 二、正常开局一路到幕终 =====
  await step('B1_重新开局', async () => { const r = await send('auth.login', { name: '自测', origin: 'taiping', site: 'xialu' }); await sleep(2500); await clear(); const P = M().store.get('player'); return r + '；阶段 ' + P.phase + '；版图 ' + M().store.get('stronghold').layout })
  await step('B2_积累期建造', async () => { await send('guide.step', { step: 10 }); const S = M().store.get('stronghold'); const e = S.plots.find(p => p.state === 'empty' && !p.locked); if (!e) return '✗ 没有空地'; M().openPlot(e); await sleep(1500); const rows = texts().filter(t => /太平道坛|民居|良田/.test(t)); const ok = await tap('太平道坛', 1500); await clear(); return '建造面板：' + rows.slice(0, 3).join('/') + (ok ? '；开工' : '；✗ 没点到') })
  await step('B3_买粮命令', async () => { const r = await send('trade.grain'); return r === 'ok' ? '买到粮' : /要先有集市或官仓/.test(r) ? '积累期没有集市、官仓，按规则拒绝（符合预期）' : r })
  await step('B4_起事', async () => { await send('demo.jump', { key: 'n1' }); await sleep(3000); await drain(); const camp = has('站哪边'); if (camp) await tap('随太平道起事', 2000); await drain(); return (camp ? '弹出阵营选择并选了黄巾；' : '没弹阵营选择；') + '阶段 ' + M().store.get('player').phase + '；版图 ' + M().store.get('stronghold').layout })
  await step('B5_开仓聚众升帐', async () => { await send('demo.jump', { key: 'n2' }); await sleep(2500); await drain(); await tap('军帐', 1500); await tap('击鼓聚将', 5000); const ms = M().store.get('council')?.matters || []; await clear(); return '议题 ' + (ms.map(m => m.title).join(' / ') || '✗ 无') })
  await step('B6_郡兵来攻', async () => { await send('demo.jump', { key: 'n3' }); await sleep(2000); await send('demo.clock', { mode: 'auto', untilXun: (M().store.meta.xunIndex || 0) + 4 }); await sleep(2500); const seen = has('照预案守城') || has('郡兵'); const k = await drain(20); return (seen ? '出现郡兵来攻；' : '这几旬没有郡兵来攻；') + '点掉 ' + k + ' 张卡' })
  await step('B7_长社', async () => { await send('demo.jump', { key: 'n4' }); await sleep(2500); await drain(); const r = await send('siege.start', { siteId: 'changshe', route: 'changshe' }); if (r !== 'ok') return '✗ siege.start ' + r; globalThis.__enterSiege?.(); await sleep(3500); await tap('不立，开始布兵', 1200); await tap('军师布兵', 1500); globalThis.__siege?.speed?.(8); for (let i = 0; i < 100 && !has('收兵回城'); i++) await sleep(1500); const res = texts().filter(t => /三功|折兵/.test(t)).join(' '); await tap('收兵回城', 2500); return res || '✗ 没出战报' })
  await step('B8_幕终', async () => { await send('demo.jump', { key: 'n7' }); await sleep(2500); await drain(); await send('demo.clock', { mode: 'auto', untilXun: 48 }); await sleep(3000); await drain(20); const opts = (M().store.get('player').endingOptions || []).map(o => o.name + (o.ok ? '' : '×')); const ok = await tap('率部流窜', 2500) || await tap('落草为寇', 2500); await sleep(1500); return '幕终选项 ' + opts.join(' / ') + (ok ? '；已选' : '；✗ 没点到') + '；结局 ' + (M().store.get('player').ending?.name || '无') })

  await post('/log', { step: 'end', ok: !fails.length, detail: fails.length ? '失败：' + fails.join('、') : '全部通过' })
}
