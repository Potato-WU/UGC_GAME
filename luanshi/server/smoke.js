// 指定的 8093 联调路线，使用真正的 curl；只关闭本脚本拉起的进程。
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
const base = 'http://127.0.0.1:8093'
const child = spawn(process.execPath, [fileURLToPath(new URL('./index.js', import.meta.url))], {
  env: { ...process.env, LS_PORT: '8093', LS_HOST: '127.0.0.1' }, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'],
})
try {
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('8093 启动超时')), 10000)
    child.once('error', e => { clearTimeout(timer); reject(e) })
    child.once('exit', code => { clearTimeout(timer); reject(new Error('8093 进程退出 ' + code)) })
    child.stdout.on('data', b => { if (b.toString().includes('server http://')) { clearTimeout(timer); resolve() } })
    child.stderr.on('data', b => process.stderr.write(b))
  })
  const curl = (route, body) => {
    const args = ['--silent', '--show-error', '--fail-with-body']
    if (body) args.push('-H', 'content-type: application/json', '--data-binary', '@-')
    args.push(base + route)
    const r = spawnSync(process.platform === 'win32' ? 'curl.exe' : 'curl', args, { input: body ? JSON.stringify(body) : undefined, encoding: 'utf8', windowsHide: true })
    assert.equal(r.status, 0, r.stderr || r.error?.message)
    const e = JSON.parse(r.stdout); assert.equal(e.ok, true, JSON.stringify(e.reason)); return e
  }
  for (const [type, payload] of [
    ['auth.login', { name: '评委联调', site: 'xialu', origin: 'taiping' }], ['demo.judge', {}], ['council.open', {}],
    ['siege.start', { siteId: 'wu1', route: 'road' }], ['siege.finish', { orders: 'auto' }],
    ['demo.jump', { key: 'n7' }], ['ending.branch', { branch: 'liucuan' }],
  ]) {
    const e = curl('/api/command', { type, payload, reqId: 'smoke-' + type })
    console.log(`${type}: ok:true node=${e.node.id} layout=${e.patch.stronghold.layout}${e.data?.result ? ' gong=' + JSON.stringify(e.data.result.gong) : ''}`)
  }
  assert.equal(curl('/healthz').errs, 0)
} finally {
  if (child.exitCode === null) { const exited = new Promise(resolve => child.once('exit', resolve)); child.kill(); await exited }
  console.log('8093 自测进程已关闭。')
}
