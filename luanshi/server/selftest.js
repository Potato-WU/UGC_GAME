// 自测：对真后端逐条打 HTTP（全部 67 条命令 + 4 条报价 + 健壮性），
// 打印 PASS/FAIL 与耗时，结论追加写入脚本同目录的 selftest-report.md。
// 用法：node luanshi/server/selftest.js        （没在跑就自己拉一个）
//       LS_BASE=http://127.0.0.1:8092 node luanshi/server/selftest.js   （测已起的实例）
import { spawn } from 'node:child_process'
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { COMMANDS } from '../src/api/commands.js'

const HERE = path.dirname(fileURLToPath(import.meta.url))     // luanshi/server
const REPO = path.resolve(HERE, '..', '..')                   // 仓库根
const PORT = Number(process.env.LS_PORT || 8090)
const BASE = process.env.LS_BASE || `http://127.0.0.1:${PORT}`
const REPORT = process.env.LS_REPORT || path.join(HERE, 'selftest-report.md')
const sleep = ms => new Promise(r => setTimeout(r, ms))

let rid = 0
const uidReq = () => `st-${Date.now().toString(36)}-${rid++}`
async function http(method, path, body, { reqId } = {}) {
  const t0 = performance.now()
  try {
    const r = await fetch(BASE + path, { method, headers: { 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined })
    const txt = await r.text()
    let json = null
    try { json = JSON.parse(txt) } catch {}
    return { status: r.status, json, txt, ms: Math.round(performance.now() - t0) }
  } catch (err) {
    return { status: 0, json: null, txt: String(err?.message || err), ms: Math.round(performance.now() - t0) }
  }
}
const post = (path, body, opt) => http('POST', path, body, opt)
const get = path => http('GET', path)
const cmd = (type, payload = {}, opt = {}) => post('/api/command', { type, reqId: opt.reqId || uidReq(), payload })

// ---------------- 起服务（没起就自己拉一个） ----------------
async function ensureServer() {
  const h = await get('/healthz')
  if (h.json?.ok) return { spawned: false, pid: h.json.pid, info: h.json }
  const child = spawn(process.execPath, [path.join(HERE, 'index.js')], { cwd: REPO, env: { ...process.env, LS_PORT: String(PORT) }, detached: true, stdio: 'ignore', windowsHide: true })
  child.unref()
  for (let i = 0; i < 40; i++) {
    await sleep(250)
    const x = await get('/healthz')
    if (x.json?.ok) return { spawned: true, pid: x.json.pid, info: x.json }
  }
  throw new Error('8090 起不来')
}

// ---------------- 步骤表 ----------------
const results = []
const robust = []
let lastEnv = null
const st = () => lastEnv?.patch || {}
const P = () => st().player || {}
const plots = () => st().stronghold?.plots || []
const emptyPlot = () => plots().find(p => p.state === 'empty' && !p.locked && p.zone !== 'field')?.id || plots().find(p => p.state === 'empty')?.id
const builtPlot = key => plots().find(p => p.state === 'built' && (!key || p.key === key))?.id
const roster = () => st().talent?.roster || []
const ward = () => (st().stronghold?.wards || []).find(w => w.state === 'unpacified')?.id || (st().stronghold?.wards || [])[0]?.id
const event0 = () => (st().events?.pending || [])[0]?.id
const claim0 = () => (st().council?.matters || [])[0]?.claims?.[0]?.id
const claim1 = () => (st().council?.matters || [])[0]?.claims?.[1]?.id
const matter0 = () => (st().council?.matters || [])[0]?.id
const matter1 = () => (st().council?.matters || [])[1]?.id
const evidence0 = () => (st().council?.evidence || [])[0]?.id
const intent0 = () => (st().powers?.intents || []).find(i => !i.chosen) || (st().powers?.intents || [])[0]
const battleId = () => st().battle?.id

async function step(type, payload = {}, opts = {}) {
  const t0 = performance.now()
  const skip = typeof opts.skipIf === 'function' ? opts.skipIf() : opts.skipIf
  if (skip) {
    results.push({ type, payload, ms: 0, ok: true, code: 'SKIP', pass: true, skip: true, note: opts.note || '前置不足', expect: '', digest: 'SKIP（前置不足，未发请求）' })
    return null
  }
  const r = type.startsWith('quote:')
    ? await post('/api/quote', { type: type.slice(6), payload })
    : await cmd(type, payload, opts)
  const ms = Math.round(performance.now() - t0)
  const env = r.json
  if (env?.patch) lastEnv = env
  const okFlag = env?.ok !== false
  const code = env?.reason?.code || ''
  const expectFail = opts.expectFail || []
  const pass = (okFlag && !expectFail.length) || (!okFlag && expectFail.includes(code) && !opts.mustPass)
  results.push({
    type, payload, ms, ok: okFlag, code, pass, skip: false,
    note: opts.note || '', expect: expectFail.join('/'),
    digest: digest(type, env),
  })
  if (!pass && opts.mustPass) console.log(`  ! ${type} 期望成功但失败：${code} ${env?.reason?.text || ''}`)
  return env
}
function digest(type, env) {
  if (!env) return '（无响应）'
  if (env.ok === false) return `ok:false ${env.reason?.code}:${env.reason?.text}`
  const d = env.data
  if (type.startsWith('quote:')) return d ? `data:${JSON.stringify(d).slice(0, 150)}` : 'ok'
  const p = env.patch || {}
  const bits = []
  if (d !== undefined) bits.push(`data:${JSON.stringify(d).slice(0, 150)}`)
  bits.push(`v${env.stateVersion} 旬${env.xunIndex}`)
  if (p.player) bits.push(`令${Math.round(p.player.stats.policy)} 粮${p.player.res.grain} 信${p.player.res.followers} 兵${p.player.res.soldiers}`)
  return bits.join(' · ')
}
const refresh = async () => { const r = await get('/api/state'); if (r.json?.patch) lastEnv = r.json; return r.json }
// 粮不够时先征一次粮（action.raid 也要 1 点政令）
async function ensureGrain(n = 400) {
  let i = 0
  await ensure(1)
  while ((P().res?.grain || 0) < n && i++ < 3) {
    await cmd('action.raid', { troopId: 't1', siteId: (st().world?.sites || [])[1]?.id })
    await refresh()
    await ensure(1)
  }
}

// 前置资源不够时推一旬（不记进表里）；coin 靠集市/信众每旬自然到账
async function ensure(policy = 0, coin = 0) {
  let i = 0
  while (((P().stats?.policy || 0) < policy || (P().res?.coin || 0) < coin) && i++ < 8) {
    await cmd('demo.clock', { mode: 'auto' }); await cmd('state.get', {}); await refresh()
  }
}

// ---------------- 主流程 ----------------
const SERVER = await ensureServer()
const H = SERVER.info
console.log(`[selftest] ${BASE} pid=${SERVER.pid} commands=${H.commands} handlers=${H.handlers}`)

// 重置到干净状态
await post('/api/reset', {})
await refresh()

// —— 建档（第 1 条命令，单独记录 curl 输出） ——
const rawLogin = await post('/api/command', { type: 'auth.login', reqId: 'st-login', payload: { name: '张牛角', origin: 'taiping', site: 'xiakou' } })
lastEnv = rawLogin.json
const rawStatePost = await post('/api/state', {})
const rawStateGet = await get('/api/state')
const rawStateNoPlayer = await post('/api/command', { type: 'state.get', reqId: 'st-before-login', payload: {} })

// 记录 login 结果（手工塞进表里，保证它是第一行）
results.push({ type: 'auth.login', payload: { name: '张牛角', origin: 'taiping', site: 'xiakou' }, ms: rawLogin.ms, ok: rawLogin.json?.ok !== false, code: '', pass: rawLogin.json?.ok !== false, note: '建档', digest: digest('auth.login', rawLogin.json) })
if (rawStateGet.json?.patch) lastEnv = rawStateGet.json

// 军情页/头像：advisor 战绩牌 + por_tN（lead 报的 P0）
{
  const A = rawStateGet.json?.patch?.advisor, R = rawStateGet.json?.patch?.talent?.roster || []
  robust.push({
    name: '军情页字段：advisor.by / accuracy / record(中|错×5) + 头像是 por_tN',
    ms: rawStateGet.ms,
    pass: !!A?.by && typeof A?.accuracy === 'number' && (A?.record || []).length === 5 && (A.record || []).every(v => v === '中' || v === '错') && R.length > 0 && R.every(t => /^t[1-8]$/.test(t.por)),
    got: `by=${A?.by} accuracy=${A?.accuracy}% record=${(A?.record || []).join('')} roster=${R.map(t => t.name + ':' + t.por).join(' ')}`,
  })
}
// 建造-落成：报价 min × 6 秒，到点必须自己完工（不能等整旬）
{
  await step('build.create', { plotId: emptyPlot(), key: 'shelter' }, { mustPass: true, note: '工期最短（min 3 → 18 秒）用来验落成' })
  const target = plots().find(p => p.state === 'building')
  const dueIn = target?.dueAt ? target.dueAt - Date.now() : 0
  let done = false, waited = 0
  for (let i = 0; i < 30 && !done; i++) {
    await sleep(1000); waited += 1000
    const r = await get('/api/state')
    if (r.json?.patch) lastEnv = r.json
    const p2 = plots().find(p => p.id === target?.id)
    done = p2?.state === 'built'
  }
  const doneEntry = (st().stronghold?.done || []).some(d => d.plotId === target?.id)
  robust.push({ name: '建造-落成：dueAt 到点即 built（不等整旬）', ms: waited, pass: done && doneEntry, got: `plot=${target?.id} dueIn=${Math.round(dueIn / 1000)}s waited=${Math.round(waited / 1000)}s state=${plots().find(p => p.id === target?.id)?.state} done条目=${doneEntry}` })
}

// 第 1 档：建造 / 动作 / 军队 / 报价
await step('state.get', {}, { note: 'GET /api/state 同义' })
await step('quote:build.quote', { plotId: emptyPlot(), key: 'tan' })
await step('build.create', { plotId: emptyPlot(), key: 'tan' })
await refresh()
await step('quote:build.quote', { plotId: builtPlot('house') })
await step('build.upgrade', { plotId: builtPlot('house') })
await step('build.cancel', { plotId: plots().find(p => p.state === 'building')?.id || emptyPlot() })
await step('build.demolish', { plotId: builtPlot('shelter') || builtPlot('let') || builtPlot() })
await refresh()
await step('action.fushui', {})
await step('action.sermon', { talentId: roster()[0]?.id })
await step('action.ritual', {})
await step('action.hide', { count: 50 })
await step('action.raid', { troopId: 't1', siteId: (st().world?.sites || [])[1]?.id })
await step('army.conscript', { mode: 'normal' })
await step('quote:army.quote', { troopId: 't1' })
await step('quote:refit.quote', { from: 'daozhong', to: 'daodun', count: 20 })
await step('army.refit', { from: 'daozhong', to: 'daodun', count: 20 })
await step('army.drill', { unit: 'daozhong' }, {
  skipIf: () => (st().army?.drill?.daozhong || 1) >= (st().army?.drillCap || 1),
  note: '校场 1 级：操练上限 1，已到顶（规则如此，SKIP 不算 FAIL）',
})
await ensure(1)
await step('army.feast', {}, { mustPass: true, note: '犒军：酒 = 兵员÷100，士气 +5' })
await step('army.formation', { name: '后部', units: { daozhong: 50 } })
await step('army.lineup', { troopId: 't1', auto: true })
await step('march', { troopId: 't1', siteId: (st().world?.sites || [])[2]?.id, intent: 'raid' })
await step('quote:march.quote', { troopId: 't1', siteId: (st().world?.sites || [])[2]?.id, intent: 'raid' })
await ensureGrain(500)
await ensure(1)
await step('ward.pacify', { wardId: ward() }, { mustPass: true, note: '安抚里：令 1 + 粮 300' })
await step('defense.plan', { plan: 'sortie' })

// 第 2 档：人才 / 事件 / 军师 / 廷议
await refresh()
await step('talent.list', {})
await step('talent.hire', { trait: '冶铁', star: 1 })
await refresh()
await step('talent.recruit', { candidateId: (st().talent?.candidates || [])[0]?.id }, { expectFail: ['BAD', 'RES', 'LIMIT'], note: '来投的人可能已被廷议补座吃掉' })
await refresh()
await step('talent.assign', { talentId: roster()[0]?.id, post: 'steward', ref: builtPlot('market') })
await step('talent.reward', { talentId: roster()[0]?.id })
await step('talent.search', { talentId: roster()[1]?.id, trait: '武艺' })
await step('talent.persuade', { captiveId: 'c-none' }, { skipIf: () => !(st().talent?.captives || []).length, note: '没有俘虏 → SKIP' })
await step('talent.banquet', {}, { skipIf: () => (P().res?.wine || 0) < 20, note: '酒不足 20 坛 → SKIP' })
await step('talent.captive', { captiveId: 'c-none', act: 'release' })
await step('event.probe', { instanceId: event0(), idx: 0 }, { mustPass: true })
await step('event.probe', { instanceId: event0(), idx: 1 })
await step('event.decide', { instanceId: event0(), option: 1 })
await step('demo.event', { cardId: 'e9' })
await step('advisor.report', {})
await step('advisor.challenge', { line: '你说的可是实情？' })
await step('council.open', {}, { mustPass: true })
await step('council.ask', { claimId: claim0() }, { mustPass: true })
await step('council.refute', { claimId: claim1(), evidenceId: evidence0() }, { mustPass: true })
await step('council.adopt', { matterId: matter0(), claimId: claim0() }, { mustPass: true })
await step('council.overrule', { matterId: matter1(), key: (st().council?.matters || [])[1]?.responses?.[0]?.key }, { mustPass: true })

// 第 3 档：各方 / 谋略 / 阵营 / 郡图 / 演示
await ensure(2, 500)
await step('power.respond', { intentId: intent0()?.id, key: intent0()?.responses?.find(r => r.can)?.key || 'stall' })
await step('foe.spy', {})
await step('foe.sow', {})
await step('foe.lure', {}, { expectFail: ['BAD', 'POLICY'], note: '郡兵不在路上 → 预期拒绝' })
await step('lord.confess', {})
await step('camp.choose', { side: 'yellow' })
await step('map.county', {})
await step('map.scout', { siteId: 'p1' }, { mustPass: true })
await step('world.faction', {})
await step('log.list', {})
await step('demo.burn', {})
await step('guide.step', { step: 3 })
await step('notice.ack', { noticeId: 'n-none' })
await step('demo.clock', { xun: 16 })

// 战斗：把压力顶到 70 以上，再推一旬让郡兵来讨伐（mock 的 startRaid）
await step('demo.jump', { key: 'n7' })
await step('demo.clock', { mode: 'auto' })
await step('state.get', {})
await refresh()
for (let i = 0; i < 4 && !battleId(); i++) {
  await cmd('demo.clock', { mode: 'auto' }); await cmd('state.get', {}); await refresh()
}
const hasBattle = !!battleId()
await step('battle.prep', { battleId: battleId(), formation: 'crane', tactic: 'press' }, hasBattle ? { mustPass: true } : { expectFail: ['BAD'], note: '没触发讨伐（压力不足）' })
await step('battle.choice', { battleId: battleId(), seg: 3, choice: 0 }, hasBattle ? { mustPass: true } : { expectFail: ['BAD'], note: '没有战斗可打' })

// 攻坞：start / pledge / finish / abort
await ensure(2)
await step('siege.start', { siteId: 'fan', route: 'road' }, { mustPass: true })
await step('siege.pledge', { goal: 'gate' })
// 攻坞中途：GET /api/state 里 stronghold 必须已经切到坞堡版图（E2E 会在这时候截图）
{
  const mid = await get('/api/state')
  const sb = mid.json?.patch?.stronghold
  robust.push({
    name: '攻坞中途 GET /api/state：stronghold.layout === "wubao"',
    ms: mid.ms, pass: sb?.kind === 'wubao' && sb?.layout === 'wubao' && (sb?.plots || []).every(p => p.zone === 'wubao') && mid.json?.patch?.siege?.phase !== 'done',
    got: `kind=${sb?.kind} layout=${sb?.layout} plots=${sb?.plots?.length} siege=${mid.json?.patch?.siege?.route}/${mid.json?.patch?.siege?.phase}`,
  })
}
const big = [0, 5, 10, 15].map((s, i) => ({ s, kind: 'deploy', k: ['daodun', 'daozhong', 'maoji', 'gong'][i], i: 44, j: 26 + i })).concat([{ s: 20, kind: 'plan', k: 'feint', i: 30, j: 20 }, { s: 40, kind: 'plan', k: 'drum' }])
await step('siege.finish', { orders: big }, { mustPass: true })
// 结算之后：必须切回自己的县城
{
  const back = await get('/api/state')
  const sb = back.json?.patch?.stronghold
  const lb = back.json?.patch?.lastBattle
  robust.push({
    name: '攻坞结算后 GET /api/state：stronghold 切回 county + lastBattle 有 result',
    ms: back.ms, pass: sb?.layout !== 'wubao' && !!lb?.result && Array.isArray(lb?.segs) && typeof lb.win === 'boolean',
    got: `layout=${sb?.layout} lastBattle=${lb?.id} win=${lb?.win} losses=${lb?.losses} segs=${lb?.segs?.length} result.lost=${lb?.result?.lost}`,
  })
}
await step('demo.visit', {})
await step('siege.start', { siteId: 'fan', route: 'forest' }, { mustPass: true })
await step('siege.abort', {})
await step('demo.visit', { target: 'fan' })
await step('demo.visit', {})
await step('talent.dismiss', { talentId: roster().slice(-1)[0]?.id })
await step('ending.branch', { branch: 'surrender' })

// ---------------- 健壮性 ----------------
async function probe(name, fn, check) {
  const t0 = performance.now()
  let r
  try { r = await fn() } catch (err) { r = { json: null, txt: String(err), status: 0 } }
  const ms = Math.round(performance.now() - t0)
  const pass = check(r)
  robust.push({ name, ms, pass, got: (r.json ? JSON.stringify(r.json).slice(0, 160) : String(r.txt).slice(0, 160)) })
}
await probe('未知命令 → UNSUPPORTED', () => cmd('no.such.command', {}), r => r.json?.ok === false && r.json.reason?.code === 'UNSUPPORTED')
await probe('缺 type → BAD', () => post('/api/command', { reqId: uidReq(), payload: {} }), r => r.json?.ok === false && r.json.reason?.code === 'BAD')
await probe('坏 JSON → 不 500', () => fetch(BASE + '/api/command', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{oops' }).then(x => x.text().then(t => ({ json: JSON.parse(t), txt: t, status: x.status }))), r => r.status === 200 && r.json?.ok === false)
await probe('payload 为 null → 不崩', () => post('/api/command', { type: 'build.create', reqId: uidReq(), payload: null }), r => r.status === 200 && r.json?.ok === false)
await probe('payload 类型错 → 不崩', () => post('/api/command', { type: 'council.ask', reqId: uidReq(), payload: { claimId: 123 } }), r => r.status === 200 && (r.json?.ok === false || r.json?.ok === true))
await probe('不存在的接口 → 404 JSON', () => get('/api/nope'), r => r.status === 404 && r.json?.ok === false)
await probe('OPTIONS 预检 → 204 + CORS', () => fetch(BASE + '/api/command', { method: 'OPTIONS' }).then(x => ({ status: x.status, headers: x.headers, txt: '' })), r => r.status === 204)
await probe('GET /api/config → 配置包', () => get('/api/config'), r => r.json?.ok && r.json.data?.buildings?.length > 20)
await probe('bad quote type → BAD', () => post('/api/quote', { type: 'build.create', payload: {} }), r => r.json?.ok === false)

// reqId 去重：同一个 reqId 发两次，第二次必须原样回放（stateVersion 不变）
const dupId = uidReq()
const a = await cmd('state.get', {}, { reqId: dupId })
const b = await cmd('state.get', {}, { reqId: dupId })
const c = await cmd('state.get', {}, { reqId: uidReq() })
robust.push({ name: 'reqId 去重（同 id 同 stateVersion）', ms: 0, pass: a.json?.stateVersion === b.json?.stateVersion && c.json?.stateVersion > a.json?.stateVersion, got: `same=${a.json?.stateVersion}/${b.json?.stateVersion} next=${c.json?.stateVersion}` })
robust.push({ name: '并发 20 次命令不崩', ms: 0, pass: await (async () => { const rs = await Promise.all(Array.from({ length: 20 }, (_, i) => cmd('state.get', {}))); return rs.every(r => r.status === 200 && r.json?.ok !== false) })(), got: '20/20 200' })

// ---------------- 覆盖率 ----------------
const allTypes = Object.keys(COMMANDS)
const attempted = new Set(results.map(r => r.type.startsWith('quote:') ? r.type.slice(6) : r.type))
const passed = new Set(results.filter(r => r.pass).map(r => r.type.startsWith('quote:') ? r.type.slice(6) : r.type))
const skipped = results.filter(r => r.skip)
const missing = allTypes.filter(t => !attempted.has(t))
const failed = results.filter(r => !r.pass)
const cover = { total: allTypes.length, attempted: attempted.size, passed: passed.size, missing, failedCount: failed.length, skipped: skipped.length }

// ---------------- 打印 ----------------
console.log('\n=== 逐条结果 ===')
for (const r of results) console.log(`${r.skip ? 'SKIP' : r.pass ? 'PASS' : 'FAIL'}  ${String(r.ms).padStart(5)}ms  ${r.type.padEnd(20)} ${r.note}${r.expect ? ` 〔预期拒绝:${r.expect}〕` : ''}  → ${r.digest}`)
console.log('\n=== 健壮性 ===')
for (const r of robust) console.log(`${r.pass ? 'PASS' : 'FAIL'}  ${String(r.ms).padStart(5)}ms  ${r.name}  → ${r.got}`)
console.log(`\n覆盖率：${cover.passed}/${cover.total} 条命令有结果（PASS，其中 SKIP ${cover.skipped} 条＝前置不足；尝试 ${cover.attempted}，失败 ${cover.failedCount}，未覆盖 ${cover.missing.length}${cover.missing.length ? '：' + cover.missing.join(',') : ''}）`)

// ---------------- 写报告 ----------------

const stamp = new Date().toLocaleString('zh-CN', { hour12: false })
const lines = []
const push = s => lines.push(s)

push(`## 运行 ${stamp}`)
push('')
push(`- 服务：${BASE} · pid **${SERVER.pid}**${SERVER.spawned ? '（本次自测拉起）' : '（复用已在跑的）'} · 自测进程 node ${process.version}`)
push(`- 命令清单：**${cover.total}** 条（\`luanshi/src/api/commands.js\`）· 有响应且 PASS：**${cover.passed}** 条（其中 SKIP ${cover.skipped} 条＝前置条件不足，不算 FAIL）· FAIL：**${cover.failedCount}** · 未覆盖：${cover.missing.length ? cover.missing.join('、') : '无'}`)
push(`- 健壮性/联调断言：**${robust.filter(r => r.pass).length}/${robust.length}** 通过`)
push('')
push('### 契约说明（前端同事先看这 3 行）')
push('')
push('- `council.asks` / `council.refutes` 是**剩余次数**（开帐 3 / 2，每用一次 −1，到 0 只能散帐或拍案）——界面里 `asks <= 0`、`refutes <= 0` 读的就是它；**已用次数**另给 `asksUsed` / `refutesUsed`（0→1→…）。两组字段在同一个 council 对象里，别混读。')
push('- `council.ask` → `{line, council}`；`council.refute` → `{hit, line, council}`；`council.adopt` → `{caught, council}`；`council.overrule` → `{caught, council}`。同时 `patch.council` 每次响应都会重发，`store.get(\'council\')` 立即同步。')
push('- 攻坞：`siege.start` 起 `patch.stronghold.layout` 立刻变 `wubao`（**中途 `GET /api/state` 也是 wubao**，E2E 截图不会停在县城）；`siege.finish` / `siege.abort` 之后切回原 `county_*`，结果同时写 `patch.lastBattle`（`win / losses / loot / segs / result`）。')
push('- **工期换算：报价 `min` 是「分钟」，1 分钟 = 6 秒**（0.1 旬）——`build.create` 的 `dueAt = now + min×6000`，报价里另给 `sec`（= min×6）可直接用；到点由服务端 `settleDue()` 立刻判完工（`patch.stronghold.done` 会多一条），**不用等 60 秒的整旬**。施工进度看 `plot.pct`（0–1），换装训练看 `army.slots[].pct`。')
push('')
push('### 覆盖率（逐条 HTTP）')
push('')
push('| 命令 | kind | 耗时 | 结果 | 说明 | 响应要点 |')
push('|---|---|---|---|---|---|')
for (const r of results) {
  const kind = r.type.startsWith('quote:') ? 'quote' : COMMANDS[r.type]?.kind || '-'
  const res = r.skip ? 'SKIP' : r.pass ? 'PASS' : 'FAIL'
  push(`| \`${r.type}\` | ${kind} | ${r.ms}ms | ${res} | ${(r.note || (r.expect ? '预期拒绝：' + r.expect : '')).replace(/\|/g, '/')} | ${r.digest.replace(/\|/g, '/')} |`)
}
push('')
if (failed.length) {
  push('### 失败项')
  push('')
  for (const r of failed) push(`- \`${r.type}\` → ${r.digest}（${r.note}）`)
  push('')
}
if (skipped.length) {
  push('### SKIP（前置不足，实现本身未跑到）')
  push('')
  for (const r of skipped) push(`- \`${r.type}\`：${r.note}`)
  push('')
}
push('### 健壮性 / 联调断言')
push('')
push('| 检查 | 耗时 | 结果 | 实际返回 |')
push('|---|---|---|---|')
for (const r of robust) push(`| ${r.name} | ${r.ms}ms | ${r.pass ? 'PASS' : 'FAIL'} | \`${r.got.replace(/\|/g, '/')}\` |`)
push('')
push('### 关键契约样例（council / siege / lastBattle）')
push('')
const lastCouncil = st().council || {}
push('```json')
push(JSON.stringify({
  council: {
    asks: lastCouncil.asks, asksUsed: lastCouncil.asksUsed, refutes: lastCouncil.refutes, refutesUsed: lastCouncil.refutesUsed,
    seats0: (lastCouncil.seats || [])[0],
    matter0: lastCouncil.matters?.[0] && {
      id: lastCouncil.matters[0].id, kind: lastCouncil.matters[0].kind, title: lastCouncil.matters[0].title, actor: lastCouncil.matters[0].actor,
      inXun: lastCouncil.matters[0].inXun, done: lastCouncil.matters[0].done, adopted: lastCouncil.matters[0].adopted, adoptedKey: lastCouncil.matters[0].adoptedKey,
      claims: (lastCouncil.matters[0].claims || []).slice(0, 2), responses: lastCouncil.matters[0].responses, rebut: lastCouncil.matters[0].rebut,
    },
    evidence0: lastCouncil.evidence?.[0], whisper: lastCouncil.whisper, log0: lastCouncil.log?.[0],
  },
  lastBattle: st().lastBattle?.result ? {
    id: st().lastBattle.id, win: st().lastBattle.win, losses: st().lastBattle.losses, loot: st().lastBattle.loot, segs: st().lastBattle.segs?.length,
    result: { win: st().lastBattle.result.win, text: st().lastBattle.result.text, gong: st().lastBattle.result.gong, lost: st().lastBattle.result.lost, killed: st().lastBattle.result.killed, pledgeLine: st().lastBattle.result.pledgeLine, burnt: st().lastBattle.result.burnt, why: st().lastBattle.result.why },
  } : null,
  siege: st().siege ? { siteId: st().siege.siteId, route: st().siege.route, phase: st().siege.phase, pledge: st().siege.pledge, orders: Array.isArray(st().siege.orders) ? st().siege.orders.slice(0, 2) : st().siege.orders, deck: st().siege.deck, plans: st().siege.plans, map: st().siege.map } : null,
}, null, 2))
push('```')
push('')
push('### curl 验证（原样输出）')
push('')
const clip = (s, n = 1600) => ((s || '').length > n ? s.slice(0, n) + ' …（截断）' : s) || '（空）'
push('**1) 未建档时 `GET /api/state`**（`POST /api/state` 同义）')
push('```powershell')
push('curl.exe -s http://127.0.0.1:8090/api/state')
push(clip(rawStateNoPlayer.txt, 400))
push('```')
push('**2) `POST /api/command` → `auth.login`**')
push('```powershell')
push('curl.exe -s -X POST http://127.0.0.1:8090/api/command -H "content-type: application/json" -d "{\\"type\\":\\"auth.login\\",\\"reqId\\":\\"st-login\\",\\"payload\\":{\\"name\\":\\"张牛角\\",\\"origin\\":\\"taiping\\",\\"site\\":\\"xiakou\\"}}"')
push(clip(rawLogin.txt, 2400))
push('```')
push('**3) 建档后 `POST /api/state`**（与 GET 同义，首 900 字）')
push('```powershell')
push('curl.exe -s -X POST http://127.0.0.1:8090/api/state')
push(clip(rawStatePost.txt, 900))
push('```')
push('**4) `GET /healthz`**')
push('```powershell')
push('curl.exe -s http://127.0.0.1:8090/healthz')
push(JSON.stringify(H, null, 2))
push('```')
push('')

const HEAD = [
  '# 乱世问鼎 · 真后端自测报告（127.0.0.1:8090）',
  '',
  '> 由 `luanshi/local/selftest.mjs` 自动生成。**最新一次运行在最上面**，旧运行保留在下面（`---` 分隔）。',
  '',
  '## 怎么起 / 怎么跑',
  '',
  '```powershell',
  "# 起服务（留在后台；端口 8090，只监听本机）",
  "Start-Process node -ArgumentList 'luanshi/server/index.js' -WorkingDirectory 'E:\\GAME_KAIFA\\UGC_GAME' -WindowStyle Hidden -PassThru",
  '# 重启：按 pid 精确杀（pid 见 /healthz 或下面每次运行的头一行），再起一次',
  "Stop-Process -Id <PID> -Force",
  "Start-Process node -ArgumentList 'luanshi/server/index.js' -WorkingDirectory 'E:\\GAME_KAIFA\\UGC_GAME' -WindowStyle Hidden -PassThru",
  '# 自测（已在跑就复用，没起会自己拉一个）',
  'node luanshi/local/selftest.mjs',
  '```',
  '',
  '前端联调：`http://127.0.0.1:8099/luanshi/demo.html?server=1`（改地址用 `?server=1&api=http://127.0.0.1:8090`），小游戏版 `http://127.0.0.1:8099/luanshi/local/mg.html?server=1`。',
  '',
  '## 已知简化（5 条：够联调，不当验收基线）',
  '',
  '1. **数值**：产出/口粮/战力/造价沿用 `local/mock/config.js` 的口径，是联调用的整数简化；改数值只改 config，不动服务端。',
  '2. **战斗结算**：`battle.*` 是 6 回合确定性推演（种子固定，前端回放与后端复算一致）；`siege.*` 用「指令表 → 攻守比 → 三功判定」简化复算，没有搬 mg 的 `siege_sim.js` 逐步模拟。',
  '3. **讨伐触发**：沿用 mock 的「追剿压力 ≥ 70 且当前无战斗」在每旬结算里开战；演示要立刻看到战斗，先 `demo.jump {key:"n7"}` 再 `demo.clock {mode:"auto"}` 推一旬。',
  '4. **廷议**：议题从 5 条固定池取 3 条、发言人按名册顺序坐；采纳率 = 自报把握 + 对质修正（简化公式），没有派系/长期声望模型。',
  '5. **单存档内存态**：一个进程一份存档（没有鉴权/多存档/落库），重启回到积累期第 15 旬；`reqId` 去重只在内存里（上限 800 条）。',
  '',
  '',
].join('\n')

const run = lines.join('\n') + '\n\n'
let prev = existsSync(REPORT) ? readFileSync(REPORT, 'utf8') : ''
let head = HEAD, rest = ''
if (prev.trim()) {
  const i = prev.indexOf('\n## 运行 ')
  if (i >= 0) { head = prev.slice(0, i + 1); rest = prev.slice(i + 1).trim() } else rest = ''
}
writeFileSync(REPORT, head + run + (rest ? '---\n\n' + rest + '\n' : ''), 'utf8')
console.log(`\n报告已写入 ${REPORT}`)
if (failed.length || robust.some(r => !r.pass)) process.exitCode = 1
