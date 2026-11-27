// 打包小游戏：src/main.js → ../minigame/game.js；资源复制进分包 ../minigame/res/assets
import { build } from 'esbuild'
import { cpSync, mkdirSync, writeFileSync, existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const here = path.dirname(fileURLToPath(import.meta.url)), out = path.join(here, '..', 'minigame')
mkdirSync(path.join(out, 'res'), { recursive: true })
const MOCK = process.argv.includes('--mock')
// 仓库版（默认）：不带 local/ 下的模拟后端，src/api/index.js 里那条动态 import 换成空模块
const noMock = { name: 'no-mock', setup(b) { b.onResolve({ filter: /local\/mock\/index\.js$/ }, () => ({ path: 'no-mock', namespace: 'stub' })); b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: 'export {}', loader: 'js' })) } }
await build({ plugins: MOCK ? [] : [noMock], entryPoints: [path.join(here, 'src', 'main.js')], bundle: true, format: 'iife', target: ['es2018'], outfile: path.join(out, 'game.js'), minify: process.argv.includes('--min'), sourcemap: false, legalComments: 'none', define: { 'process.env.NODE_ENV': '"production"', __LS_BUILD_MOCK__: MOCK ? 'true' : 'false' }, logLevel: 'warning' })
writeFileSync(path.join(out, 'game.json'), JSON.stringify({ deviceOrientation: 'portrait', showStatusBar: false, networkTimeout: { request: 10000, downloadFile: 10000 }, subpackages: [{ name: 'res', root: 'res/' }] }, null, 2))
if (!existsSync(path.join(out, 'project.config.json'))) writeFileSync(path.join(out, 'project.config.json'), JSON.stringify({ description: '乱世问鼎第一幕（小游戏）', compileType: 'game', appid: 'touristappid', projectname: 'luanshi-act1', setting: { es6: true, enhance: true, minified: true, urlCheck: false }, libVersion: '3.3.4' }, null, 2))
writeFileSync(path.join(out, 'res', 'game.js'), '// 资源分包入口（空）\n')
if (process.argv.includes('--assets')) cpSync(path.join(here, '..', 'assets'), path.join(out, 'res', 'assets'), { recursive: true })
console.log('built', path.join(out, 'game.js'), MOCK ? '（本地演示：带模拟后端）' : '（仓库版：只走接口）')
