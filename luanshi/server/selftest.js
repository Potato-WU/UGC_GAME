// 零依赖回归：纯规则边界 + 全命令 HTTP 契约；自动服务使用空闲端口，结束即关。
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { COMMANDS } from './data/commands.js'
import { runRules } from './rules.test.js'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const results = [], covered = new Set()
let child, base = process.env.LS_BASE, seq = 0, last
async function test(name, fn) {
  try { await fn(); results.push({ name, pass: true }); console.log('PASS', name) }
  catch (err) { results.push({ name, pass: false, error: err.stack }); console.error('FAIL', name, err.stack) }
}
async function http(route, body, method = body === undefined ? 'GET' : 'POST') {
  const r = await fetch(base + route, { method, headers: { 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) })
  assert.equal(r.status, 200)
  return r.json()
}
async function command(type, payload = {}, allowed = []) {
  covered.add(type)
  const e = await http('/api/command', { type, payload, reqId: 'selftest-' + (++seq) })
  if (allowed.length) { assert.equal(e.ok, false, type); assert.ok(allowed.includes(e.reason?.code), `${type}: ${JSON.stringify(e.reason)}`) }
  else assert.equal(e.ok, true, `${type}: ${JSON.stringify(e.reason)}`)
  if (e.ok) {
    for (const k of ['player', 'stronghold', 'army', 'talent', 'events', 'advisor', 'world', 'battle', 'log', 'powers', 'council', 'lastBattle', 'siege']) assert.ok(k in e.patch, `${type} 缺 ${k}`)
    assert.ok(e.patch.player.stats.policy >= 0); last = e
  }
  return e
}
const jump = key => command('demo.jump', { key })
async function quote(type, payload) {
  covered.add(type); const e = await http('/api/quote', { type, payload })
  assert.equal(e.ok, true, `${type}: ${JSON.stringify(e.reason)}`); return e.data
}
async function startServer() {
  if (base) return
  child = spawn(process.execPath, [path.join(HERE, 'index.js')], { cwd: HERE, env: { ...process.env, LS_HOST: '127.0.0.1', LS_PORT: process.env.LS_PORT || '0' }, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })
  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('自测服务启动超时')), 10000)
    let output = ''
    child.stdout.on('data', b => { output += b; const m = output.match(/server (http:\/\/127\.0\.0\.1:\d+)/); if (m) { base = m[1]; clearTimeout(timeout); resolve() } })
    child.stderr.on('data', b => process.stderr.write(b))
    child.once('error', e => { clearTimeout(timeout); reject(e) })
    child.once('exit', code => { clearTimeout(timeout); reject(new Error('自测服务提前退出 ' + code)) })
  })
}

try {
  await runRules(test)
  await startServer()
  console.log('HTTP', base)
  await http('/api/reset', {})
  await test('HTTP 配置与权威命令清单、纯函数副本无漂移', async () => {
    const conf = await http('/api/config')
    assert.deepEqual(conf.data.layouts, JSON.parse(readFileSync(path.join(HERE, 'data/layouts_full.json'))))
    const front = path.resolve(HERE, '../../../../luanshi')
    // 外部参考只作可选一致性检查；交付的服务和测试都不依赖外部目录。
    for (const [external, local] of [['src/api/commands.js', 'data/commands.js'], ['mg/src/battle/siege_sim.js', 'engine/siege_sim.js']]) {
      if (existsSync(path.join(front, external))) assert.equal(readFileSync(path.join(front, external), 'utf8'), readFileSync(path.join(HERE, local), 'utf8'))
    }
    const health = await http('/healthz'); assert.equal(health.commands, Object.keys(COMMANDS).length)
  })
  await test('HTTP 登录积累期、建造取消升级、引导与自首', async () => {
    assert.equal((await http('/api/state')).reason.code, 'NO_PLAYER')
    let e = await command('auth.login', { name: '评委联调', site: 'xialu', origin: 'taiping' })
    assert.equal(e.xunIndex, 0); assert.equal(e.patch.stronghold.layout, 'chapel_xialu')
    await command('state.get'); await quote('build.quote', { plotId: 'c1', key: 'house' })
    await command('build.create', { plotId: 'c1', key: 'house' }); await command('build.cancel', { plotId: 'c1' })
    await command('build.upgrade', { plotId: 'c0' }); await command('build.cancel', { plotId: 'c0' })
    await command('guide.step', { step: 4 }); const ev = last.patch.events.pending[0]
    await command('event.probe', { instanceId: ev.id, idx: 0 }); await command('event.decide', { instanceId: ev.id, option: 1 })
    await command('action.hide', { count: 10 }, ['PIT'])
    await command('lord.confess'); await command('notice.ack', { noticeId: 'not-found' })
    await jump('n1'); assert.equal(last.patch.player.campPick, true)
    await command('camp.choose', { side: 'yellow' }); assert.equal(last.patch.player.campPick, false)
  })
  await test('HTTP 评委路线：升帐、追问、对质、采纳、攻坞军令状与还城、幕终', async () => {
    await command('demo.judge'); await command('council.open')
    let c = last.patch.council, m = c.matters[0]
    await command('council.ask', { claimId: m.claims[0].id })
    if (c.evidence.length) await command('council.refute', { claimId: m.claims[1].id, evidenceId: c.evidence[0].id })
    else await command('council.refute', { claimId: m.claims[0].id, evidenceId: 'none' }, ['NO'])
    const gift = m.claims.find(c => c.key === 'gift') || m.claims[0]
    await command('council.adopt', { matterId: m.id, claimId: gift.id })
    const m2 = last.patch.council.matters.find(m => !m.done)
    await command('council.overrule', { matterId: m2.id, key: m2.kind === 'raid' ? 'pay' : m2.responses[0].key })
    await command('siege.start', { siteId: 'wu1', route: 'road' }); assert.equal(last.patch.stronghold.layout, 'wubao_fan')
    await command('siege.pledge', { goal: 'gate' }); await command('siege.finish', { orders: 'auto' })
    assert.equal(last.data.result.gong.gate, true); assert.equal(last.data.result.gong.cang, 2)
    assert.equal((await http('/api/state')).patch.stronghold.layout, 'county_xialu')
    await jump('n7'); await command('ending.branch', { branch: 'liucuan' })
    assert.equal(last.patch.player.ending.name, '率部流窜'); assert.ok(last.patch.player.ending.why)
  })
  await test('HTTP 经济、军队、人才、各方、地图与演示命令', async () => {
    await jump('n3')
    await command('trade.grain'); await command('trade.grain', {}, ['TIMES'])
    await command('army.conscript', { mode: 'stop' }); await command('army.lineup', { troopId: 't1', auto: true })
    await quote('army.quote', { troopId: 't1' }); await quote('refit.quote', { from: 'daozhong', to: 'daodun', count: 10 })
    await command('army.refit', { from: 'daozhong', to: 'daodun', count: 10 })
    await command('army.drill', { unit: 'gong' }); await command('army.feast', {}, ['RES'])
    await command('army.formation', { troopId: 't1', name: '本部' })
    await jump('n3'); const ward = last.patch.stronghold.wards.find(w => w.state === 'unrest')
    await command('ward.pacify', { wardId: ward.id }); await command('defense.plan', { plan: 'closed' })
    await command('map.county'); await command('map.scout', { siteId: 'wu1' }); await command('world.faction'); await command('log.list')
    await command('talent.list'); const talent = last.patch.talent.roster.find(t => t.ref === 'dizi')
    await command('talent.assign', { talentId: talent.id, post: 'idle' }); await command('talent.reward', { talentId: talent.id })
    await command('talent.search', { talentId: talent.id, trait: '农事' })
    await command('talent.hire', { trait: '冶铁', star: 1 })
    await command('talent.recruit', { candidateId: last.patch.talent.candidates[0].id })
    await command('talent.dismiss', { talentId: last.patch.talent.roster.at(-1).id })
    await command('talent.persuade', { captiveId: 'none' }, ['NO']); await command('talent.captive', { captiveId: 'none', act: 'release' }, ['BAD'])
    await command('talent.banquet', {}, ['RES']); await command('advisor.report'); await command('advisor.challenge', { line: '真有此事？' })
    await jump('n3'); await command('foe.spy'); await command('foe.sow'); await command('foe.lure', {}, last.patch.powers.foeAdv.canLure ? [] : ['NO'])
    await command('demo.burn'); await command('demo.visit', { target: 'fan' }); await command('demo.visit')
    await command('demo.event', { cardId: 'G1' })
    await jump('n3'); await command('action.fushui'); await command('action.ritual'); await command('action.sermon', { talentId: 'shusheng' })
    await command('demo.judge')
    const it = last.patch.powers.intents.find(i => !i.chosen)
    await command('power.respond', { intentId: it.id, key: it.responses.find(r => r.can)?.key || it.responses[0].key })
    await jump('n3'); await quote('march.quote', { troopId: 't1', siteId: 'v1', intent: 'raid' })
    await command('action.raid', { troopId: 't1', siteId: 'v1' })
    await jump('n3'); await command('march', { troopId: 't1', siteId: 'v1', intent: 'raid' })
    await command('demo.clock', { xun: 1 })
    if (last.patch.battle?.stage === 'prep') {
      await command('battle.prep', { battleId: last.patch.battle.id, formation: 'square', tactic: 'steady' })
      if (last.patch.battle?.stage === 'choice') await command('battle.choice', { battleId: last.patch.battle.id, choice: 0 })
    }
    // 无待决战斗时仍验证两个入口会拒绝过期战斗。
    if (!covered.has('battle.prep')) await command('battle.prep', { battleId: 'gone', formation: 'square', tactic: 'steady' }, ['NO'])
    if (!covered.has('battle.choice')) await command('battle.choice', { battleId: 'gone', choice: 0 }, ['NO'])
    await jump('n4'); await command('siege.start', { siteId: 'changshe' }); assert.equal(last.patch.stronghold.layout, 'wubao_changshe')
    await command('siege.abort'); assert.equal(last.patch.stronghold.layout, 'county_xialu')
    await command('build.demolish', { plotId: last.patch.stronghold.plots.find(p => p.key === 'house').id })
  })
  await test('HTTP 错误处理、reqId 幂等、并发、CORS、无内部异常', async () => {
    assert.equal((await http('/api/command', { type: 'unknown' })).reason.code, 'UNSUPPORTED')
    assert.equal((await http('/api/command', {})).reason.code, 'BAD')
    assert.equal((await http('/api/quote', { type: 'build.create' })).reason.code, 'BAD')
    const raw = await fetch(base + '/api/command', { method: 'POST', body: '{broken' }); assert.equal((await raw.json()).reason.code, 'BAD_JSON')
    for (const [type, payload] of [['build.create', null], ['council.ask', { claimId: 123 }], ['demo.clock', { speed: -1 }], ['siege.finish', { orders: 'bad' }], ['event.decide', { option: -1 }]]) assert.equal((await http('/api/command', { type, payload })).ok, false)
    const body = { type: 'state.get', payload: {}, reqId: 'idempotent' }
    const one = await http('/api/command', body), two = await http('/api/command', body)
    assert.deepEqual(one, two)
    const concurrent = await Promise.all(Array.from({ length: 20 }, () => command('state.get'))); assert.ok(concurrent.every(e => e.ok))
    assert.equal((await fetch(base + '/api/nope')).status, 404)
    assert.equal((await fetch(base + '/api/command', { method: 'OPTIONS' })).status, 204)
    assert.equal((await http('/healthz')).errs, 0)
    assert.deepEqual(Object.keys(COMMANDS).filter(k => !covered.has(k)), [])
  })
} catch (err) { results.push({ name: '启动或测试框架', pass: false, error: err.stack }); console.error(err) }
finally {
  if (child && child.exitCode === null) { const exited = new Promise(resolve => child.once('exit', resolve)); child.kill(); await exited }
}
const failed = results.filter(r => !r.pass)
const report = `# 后端回归 ${new Date().toISOString()}\n\n${results.length - failed.length}/${results.length} 组通过；HTTP 命令覆盖 ${covered.size}/${Object.keys(COMMANDS).length}。\n\n` + results.map(r => `- ${r.pass ? 'PASS' : 'FAIL'} ${r.name}${r.error ? '\n\n```\n' + r.error + '\n```\n' : ''}`).join('\n')
writeFileSync(path.join(HERE, 'selftest-report.md'), report)
console.log(`\n${results.length - failed.length}/${results.length} 组通过；HTTP ${covered.size}/${Object.keys(COMMANDS).length} 条；自测服务已关闭。`)
process.exitCode = failed.length ? 1 : 0
