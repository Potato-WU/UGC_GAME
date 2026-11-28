// 小游戏入口：平台补丁 → Pixi → 资源分包 → 连后端（Demo 是随包的本地模拟后端）→ 开场或进据点。
import './globals.js'
import * as PIXI from 'pixi.js'
import '@pixi/unsafe-eval'
import { getMainCanvas, screen, installTouch, loadRes, onResProgress, isWx, offscreen, enableShareMenu } from './plat.js'
import { init, getState, loadConfig, config, send } from '../../src/api/index.js'
import { store } from '../../src/store.js'
import { initKit, toast, layerOpen, closeAll } from './ui/kit.js'
import { createWorld } from './world/view.js'
import { createHud } from './ui/hud.js'
import { openOpening } from './ui/opening.js'
import { openPlot, openWard } from './ui/plot.js'
import { openEvent, openAnomaly, openSect, openBattle, showNotice, rankNotice, openEnding, openLord, openDrawer, explainGauge, openTimeline, runGuide, setupGuide, openCamp } from './ui/overlays.js'
import { renderPage, refreshPage, setPageTab } from './ui/pages.js'
import { reward } from './ui/common.js'
import { openSiege } from './ui/siege.js'
import { openScene } from './ui/scene.js'

// 小游戏的画布、图片不是 DOM 元素：给 Pixi 换一个适配器
if (isWx) {
  PIXI.settings.ADAPTER = {
    createCanvas: (w = 1, h = 1) => offscreen(w, h),
    getCanvasRenderingContext2D: () => globalThis.CanvasRenderingContext2D || Object,
    getWebGLRenderingContext: () => globalThis.WebGLRenderingContext || Object,
    getNavigator: () => ({ userAgent: 'wechatgame', gpu: null }),
    getBaseUrl: () => '',
    getFontFaceSet: () => null,
    fetch: () => Promise.reject(new Error('no fetch')),
    parseXML: () => { throw new Error('no xml') },
  }
}

const S = screen(), VW = 390, scale = S.w / VW, VH = Math.round(S.h / scale)
globalThis.__dpr = S.dpr
const canvas = getMainCanvas()
if (isWx) installTouch(canvas)
const app = new PIXI.Application({ view: canvas, width: S.w, height: S.h, resolution: S.dpr, autoDensity: !isWx, backgroundColor: 0x1c120c, antialias: true })
const stage = new PIXI.Container(); stage.scale.set(scale); app.stage.addChild(stage)
globalThis.__cfg = config

// 加载页
const loading = new PIXI.Container(); stage.addChild(loading)
const lt = new PIXI.Text('乱世问鼎 · 第一幕', { fontFamily: 'serif', fontSize: 24, fill: 0xe3ad2e, fontWeight: '900' }); lt.x = (VW - lt.width) / 2; lt.y = VH * .4; loading.addChild(lt)
const lp = new PIXI.Text('正在载入资源…', { fontFamily: 'serif', fontSize: 14, fill: 0xd9c08a }); lp.x = (VW - lp.width) / 2; lp.y = VH * .4 + 44; loading.addChild(lp)
onResProgress(p => { lp.text = `正在载入资源… ${Math.round(p * 100)}%`; lp.x = (VW - lp.width) / 2 })

let world = null, hud = null, pageHost = null, cur = '城池', booted = false, lastPhase = null
const seen = new Set(), guideBox = new PIXI.Container()
async function boot() {
  try { await loadRes() } catch (e) { lp.text = '资源分包下载失败，请检查网络后重进'; return }
  await init()
  const env = await getState()
  loading.destroy({ children: true })
  initKit(stage, VW, VH)   // 弹层、提示在最上层
  if (env.ok === false && env.reason?.code === 'NO_PLAYER') { await loadConfig(); return openOpening(start) }
  if (env.ok === false) return toast(env.reason?.text || '连不上服务器')
  if (!config()) await loadConfig()
  start()
}
function start() {
  if (booted) return
  booted = true
  world = createWorld(app, { VW, VH, hooks: { onPlot: p => openPlot(p), onWard: w => openWard(w), onAnomaly: a => openAnomaly(a) } })
  hud = createHud(VW, VH, { top: S.safeTop / scale, bottom: S.safeBottom / scale }, {
    onTab: name => showPage(name),
    onMap: () => world.isFar() ? world.focus(world.layout().camera.i, world.layout().camera.j, .55) : world.cityView(),
    onLord: () => openLord(), onRes: () => openDrawer(), onTime: () => store.meta.demo ? openTimeline() : showPage('史书'),   // 正式模式：时间条点开就是史书里的天下大势
    onGauge: k => explainGauge(k), onCamp: () => showPage('郡图', '阵营'), onSect: () => openSect(), onAdviser: () => showPage('军帐'),
    onTodo: () => openEvent(store.get('events')?.pending?.[0]), onCouncil: () => showPage('军帐'),
    onLeave: async () => { await send('demo.visit', {}); showPage('城池') },
  })
  globalThis.__navH = hud.navH
  world.setMiniY(hud.topH + 46)   // 小地图放在道坛下面
  pageHost = new PIXI.Container()
  stage.addChildAt(world.root, 0); stage.addChildAt(pageHost, 1); stage.addChildAt(hud.root, 2); stage.addChildAt(guideBox, 3)
  setupGuide(guideBox, n => hud.rectOf(n))
  globalThis.__mg = { app, stage, world, hud, store, showPage, send, find, closeAll, openPlot, enterSiege }   // 调试入口
  globalThis.__enterSiege = enterSiege; globalThis.__enterScene = enterScene
  if (store.get('siege')) enterSiege()
  let acc = 0
  app.ticker.add(() => {
    const dt = Math.min(.05, app.ticker.deltaMS / 1000)
    if (cur === '城池') world.tick(dt)
    acc += dt; if (acc > .25) { acc = 0; hud.update(); hud.setMapLabel(world.isFar() ? '街景' : '全城') }
  })
  store.on(afterChange); afterChange()
  setInterval(() => getState(), 20000)   // 后端按时间结算，前端定时去取
  enableShareMenu(() => ({ title: '乱世问鼎：岁在甲子，你在哪里起事？' }))
  runGuide()
}
function afterChange() {
  const P = store.get('player'); if (!P) return
  if (cur !== '城池' && !layerOpen()) refreshPage()
  // 完工演出
  for (const d of store.get('stronghold')?.done || []) { const k = 'd' + d.plotId + ':' + d.level + ':' + store.meta.xunIndex; if (!seen.has(k)) { seen.add(k); if (!layerOpen()) reward({ title: `${(config().buildings.find(b => b.key === d.key) || {}).name || d.key} ${d.level ? d.level + ' 级' : ''}落成`, img: `assets/buildings/b_${d.key === 'fu' ? 'fu_L' : d.key}.webp`, items: d.effText ? [d.effText] : [], seal: '功成' }) } }
  if (lastPhase === 'accum' && P.phase !== 'accum') setTimeout(rankNotice, 600)
  lastPhase = P.phase
  pumpNotices()
}
// 通知按顺序一张一张弹，前一张关掉再弹下一张
let pumpWait = null
function pumpNotices() {
  if (layerOpen()) { if (!pumpWait) pumpWait = setTimeout(() => { pumpWait = null; pumpNotices() }, 800); return }
  const P = store.get('player'), n = (P.notices || []).find(x => !seen.has(x.id))
  if (n) { seen.add(n.id); return showNotice(n) }
  if (P.campPick && !seen.has('camp')) { seen.add('camp'); return openCamp() }
  const B = store.get('battle')
  if (B && !seen.has('b' + B.id + ':' + (B.v === 2 ? 'v2' : B.seg))) { seen.add('b' + B.id + ':' + (B.v === 2 ? 'v2' : B.seg)); return openBattle(B) }
  if (P.phase === 'ending' && !P.ending && !seen.has('ending')) { seen.add('ending'); return openEnding() }
}
// 调试：按文字找画面上可点的东西，返回屏幕中心坐标（自测脚本用它模拟真实点击）
function find(str, nth = 0) {
  const hits = []
  const walk = (o, vis) => { if (!o.visible || o.worldAlpha === 0) return; if (o instanceof PIXI.Text && o.text.includes(str)) { let p = o; while (p && !(p.eventMode === 'static' && p.listenerCount && (p.listenerCount('pointerup') || p.listenerCount('pointertap')))) p = p.parent; if (p) { const b = p.getBounds(); hits.push({ x: b.x + b.width / 2, y: b.y + b.height / 2 }) } } for (const c of o.children || []) walk(c) }
  walk(app.stage)
  return hits[nth] || null
}
// 攻坞：藏起底栏和顶栏，整屏是对方的版图
let siege = null
function enterSiege() {
  if (siege) return
  closeAll(); showPage('城池'); hud.root.visible = false; guideBox.visible = false
  siege = openSiege({ world, VW, VH, host: pageHost, onDone: () => { siege = null; hud.root.visible = true; showPage('城池'); world.cityView() } })
}
// 事件场面：事件在事发地点演出来（策划案补充/事件场面）
let scene = null
function enterScene(ev) {
  if (scene || siege) return false
  closeAll(); showPage('城池'); guideBox.visible = false
  scene = openScene({ world, VW, VH, host: pageHost, ev, onDone: () => { scene = null; showPage('城池') } })
  if (!scene) return false
  hud.root.visible = false; return true
}
function showPage(name, tab) {
  if ((siege || scene) && name !== '城池') return
  cur = name; hud.setTab(name); setPageTab(name, tab)
  guideBox.visible = name === '城池'   // 新手引导只在城池里出，不压其他页
  pageHost.removeChildren()
  if (name === '城池') return
  const y = hud.topH - 30, h = VH - y - hud.navH
  renderPage(pageHost, name, { x: 0, y, w: VW, h }, showPage)
  if (name === '郡图') globalThis.__guide?.('ok')
}
boot()
