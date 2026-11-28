// 打包小游戏：src/main.js → ../minigame/game.js；资源复制进分包 ../minigame/res/assets
import { build } from 'esbuild'
import { cpSync, mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const here = path.dirname(fileURLToPath(import.meta.url)), out = path.join(here, '..', (process.argv.find(a => a.startsWith('--out=')) || '--out=minigame').slice(6))
mkdirSync(path.join(out, 'res'), { recursive: true })
const MOCK = process.argv.includes('--mock')
const arg = k => (process.argv.find(a => a.startsWith('--' + k + '=')) || '').slice(k.length + 3)
const API = arg('api')               // --api=http://192.168.x.x:8090：真机联调用，小游戏里没有网址参数，只能打包时写进去
const OUTDIR = arg('out')            // --out=../minigame_server：另出一份，不覆盖演示包
// 仓库版（默认）：不带 local/ 下的模拟后端，src/api/index.js 里那条动态 import 换成空模块
const noMock = { name: 'no-mock', setup(b) { b.onResolve({ filter: /local\/mock\/index\.js$/ }, () => ({ path: 'no-mock', namespace: 'stub' })); b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: 'export {}', loader: 'js' })) } }
await build({ plugins: MOCK ? [] : [noMock], entryPoints: [path.join(here, 'src', 'main.js')], bundle: true, format: 'iife', target: ['es2018'], outfile: path.join(out, 'game.js'), minify: process.argv.includes('--min'), sourcemap: false, legalComments: 'none', define: { 'process.env.NODE_ENV': '"production"', __LS_BUILD_MOCK__: MOCK ? 'true' : 'false', __LS_BUILD_API__: JSON.stringify(API), __LS_BUILD_RES__: JSON.stringify(arg('res')), __LS_BUILD_AUTOTEST__: JSON.stringify(arg('autotest')), ...(existsSync(path.join(out, 'res_jpg.json')) ? { __LS_BUILD_JPG__: readFileSync(path.join(out, 'res_jpg.json'), 'utf8') } : {}) }, logLevel: 'warning' })
writeFileSync(path.join(out, 'game.json'), JSON.stringify({ deviceOrientation: 'portrait', showStatusBar: false, networkTimeout: { request: 10000, downloadFile: 10000 }, subpackages: [{ name: 'res', root: 'res/' }] }, null, 2))
if (!existsSync(path.join(out, 'project.config.json'))) writeFileSync(path.join(out, 'project.config.json'), JSON.stringify({ description: '乱世问鼎第一幕（小游戏）', compileType: 'game', appid: 'touristappid', projectname: 'luanshi-act1', setting: { es6: true, enhance: true, minified: true, urlCheck: false }, libVersion: '3.3.4' }, null, 2))
writeFileSync(path.join(out, 'res', 'game.js'), '// 资源分包入口（空）\n')
if (process.argv.includes('--assets')) cpSync(path.join(here, '..', 'assets'), path.join(out, 'res', 'assets'), { recursive: true })
console.log('built', path.join(out, 'game.js'), MOCK ? '（本地演示：带模拟后端）' : '（仓库版：只走接口）')
