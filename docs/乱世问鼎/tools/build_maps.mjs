// 在维基共享资源《Provinces and Commanderies of the Han Empire, 219 CE》（Esiymbro，CC BY-SA 4.0）
// 底图上叠加《乱世问鼎》第一幕的专题标注，用 Edge 无头模式渲染成 PNG。
// 用法：node build_maps.mjs   （需要先把原图存为 ref/han_219_commanderies.svg）
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const base = path.join(here, 'ref', 'han_219_commanderies.svg')
const outDir = path.join(here, 'out')
const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
if (!fs.existsSync(base)) { console.error('缺少底图：' + base); process.exit(1) }
fs.mkdirSync(outDir, { recursive: true })

// 底图坐标（SVG viewBox 0 0 2500 1800）。approx=true 表示底图上没有标出，按今地推算。
const C = {
  luoyang: [1356, 672, '洛阳'], changan: [1128, 699, '长安'], wan: [1350, 776, '宛'],
  xu: [1442, 711, '许'], changshe: [1436, 698, '长社', true], yangdi: [1395, 696, '阳翟', true],
  xihua: [1468, 742, '西华', true], pingyu: [1468, 769, '平舆'], chen: [1491, 731, '陈'],
  qiao: [1543, 727, '谯'], suiyang: [1528, 705, '睢阳'], dang: [1575, 715, '砀'], mang: [1588, 722, '芒', true],
  xiang: [1597, 721, '相'], xiapi: [1674, 714, '下邳'], linzi: [1696, 547, '临淄'], fenggao: [1636, 589, '奉高'],
  puyang: [1474, 634, '濮阳'], cangting: [1545, 606, '仓亭', true], ye: [1457, 581, '邺'], handan: [1464, 564, '邯郸'],
  yingtao: [1490, 511, '瘿陶'], guangzong: [1508, 532, '广宗', true], xiaquyang: [1512, 482, '下曲阳', true],
  zhending: [1490, 479, '真定'], lunu: [1497, 455, '卢奴'], xindu: [1530, 505, '信都', true], ganling: [1545, 545, '甘陵', true],
  zhuo: [1560, 398, '涿'], ji: [1575, 368, '蓟'], pingyuan: [1581, 528, '平原'], jinyang: [1345, 492, '晋阳'],
  jingxing: [1458, 482, '井陉', true], yunwu: [778, 586, '允吾'], jiangzhou: [1000, 990, '江州', true], longbian: [940, 1493, '龙编'],
  chengdu: [840, 928, '成都'], nanzheng: [1000, 783, '南郑']
}
const P = k => C[k]

const COL = {
  yellow: '#d9a400', yellowFill: 'rgba(240,190,20,0.30)', red: '#b3261e', blue: '#1f5fa8', orange: '#e07b00',
  ink: '#1d1a16', paper: 'rgba(255,250,235,0.92)', gray: '#6b6459'
}

function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;') }
function label(x, y, text, u, opt = {}) {
  const size = (opt.size || 1) * u
  const anchor = opt.anchor || 'start'
  const fill = opt.fill || COL.ink
  const weight = opt.bold ? 700 : 500
  return `<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}" fill="${fill}"
    stroke="rgba(255,250,235,0.95)" stroke-width="${size * 0.22}" paint-order="stroke" font-family="Microsoft YaHei, SimHei, sans-serif">${esc(text)}</text>`
}
function dot(k, color, u, r = 0.45) {
  const [x, y, , approx] = P(k)
  return `<circle cx="${x}" cy="${y}" r="${r * u}" fill="${color}" stroke="#fff" stroke-width="${u * 0.12}" ${approx ? `stroke-dasharray="${u * 0.2} ${u * 0.15}"` : ''}/>`
}
function cityLabel(k, text, u, dx = 0.7, dy = 0.35, opt = {}) {
  const [x, y, zh, approx] = P(k)
  return label(x + dx * u, y + dy * u, (text || zh) + (approx && !opt.noApprox ? '（约）' : ''), u, opt)
}
function zone(keys, u, fill, stroke, pad = 2.2) {
  return keys.map(k => { const [x, y] = P(k); return `<circle cx="${x}" cy="${y}" r="${pad * u}" fill="${fill}" stroke="${stroke}" stroke-width="${u * 0.08}" stroke-dasharray="${u * 0.3} ${u * 0.2}"/>` }).join('')
}
function arrowDefs(u) {
  return ['red', 'yellow', 'orange'].map(c => `<marker id="ah-${c}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="${COL[c]}"/></marker>`).join('')
}
function route(keys, color, u, dash = '') {
  const pts = keys.map(P)
  let d = `M${pts[0][0]} ${pts[0][1]}`
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]
    const mx = (x0 + x1) / 2 + (y1 - y0) * 0.12, my = (y0 + y1) / 2 - (x1 - x0) * 0.12
    d += ` Q${mx} ${my} ${x1} ${y1}`
  }
  return `<path d="${d}" fill="none" stroke="${COL[color]}" stroke-width="${u * 0.32}" stroke-linecap="round" ${dash ? `stroke-dasharray="${dash}"` : ''} marker-end="url(#ah-${color})" opacity="0.9"/>`
}
function badge(x, y, n, u, color) {
  return `<g><circle cx="${x}" cy="${y}" r="${u * 0.9}" fill="${color}" stroke="#fff" stroke-width="${u * 0.12}"/>${label(x, y + u * 0.38, n, u, { anchor: 'middle', fill: '#fff', size: 1.05, bold: true }).replace(/stroke="rgba\(255,250,235,0.95\)"/, 'stroke="none"')}</g>`
}
function panel(x, y, w, lines, u, title) {
  const lh = 1.45 * u
  const h = (lines.length + (title ? 1.3 : 0)) * lh + u
  let s = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${u * 0.5}" fill="${COL.paper}" stroke="${COL.gray}" stroke-width="${u * 0.08}"/>`
  let cy = y + u * 1.4
  if (title) { s += label(x + u * 0.7, cy, title, u, { bold: true, size: 1.1 }); cy += lh * 1.3 }
  for (const ln of lines) {
    if (ln.swatch) s += `<rect x="${x + u * 0.7}" y="${cy - u * 0.8}" width="${u * 1.2}" height="${u * 0.9}" rx="${u * 0.2}" fill="${ln.swatch}" stroke="${ln.stroke || 'none'}" stroke-width="${u * 0.1}"/>`
    s += label(x + u * (ln.swatch ? 2.3 : 0.7), cy, ln.text, u, { size: ln.size || 0.9 })
    cy += lh
  }
  return s
}
function credit(vb, u) {
  const [x, y, w, h] = vb
  return label(x + w - u * 0.6, y + h - u * 0.6, '底图：Esiymbro《Provinces and Commanderies of the Han Empire, 219 CE》，CC BY-SA 4.0；标注为《乱世问鼎》策划所加，城池位置带「约」者为推算', u, { anchor: 'end', size: 0.62, fill: COL.gray })
}
function title(vb, u, t, sub) {
  const [x, y] = vb
  return label(x + u * 0.8, y + u * 2.0, t, u, { bold: true, size: 1.8 }) + (sub ? label(x + u * 0.8, y + u * 3.5, sub, u, { size: 0.95, fill: COL.gray }) : '')
}

const maps = []

// ① 中平元年天下势力总图
{
  const vb = [700, 320, 1100, 1250], u = 13
  let s = ''
  s += zone(['yingtao', 'guangzong', 'xiaquyang'], u, COL.yellowFill, COL.yellow, 2.6)
  s += zone(['changshe', 'yangdi', 'xihua'], u, COL.yellowFill, COL.yellow, 2.4)
  s += zone(['wan'], u, COL.yellowFill, COL.yellow, 2.6)
  s += zone(['puyang'], u, COL.yellowFill, COL.yellow, 2.0)
  s += zone(['ji'], u, COL.yellowFill, COL.yellow, 1.8)
  for (const k of ['guangzong', 'wan', 'changshe', 'xihua', 'puyang', 'ji']) s += dot(k, COL.yellow, u)
  s += route(['luoyang', 'guangzong'], 'red', u, `${u * 0.6} ${u * 0.4}`)
  s += route(['luoyang', 'changshe'], 'red', u)
  s += route(['luoyang', 'wan'], 'red', u, `${u * 0.2} ${u * 0.3}`)
  s += `<rect x="${P('luoyang')[0] - u * 0.6}" y="${P('luoyang')[1] - u * 0.6}" width="${u * 1.2}" height="${u * 1.2}" fill="${COL.red}" stroke="#fff" stroke-width="${u * 0.12}"/>`
  s += dot('chen', COL.blue, u)
  for (const k of ['jiangzhou', 'yunwu', 'longbian']) s += dot(k, COL.orange, u, 0.6)
  s += cityLabel('luoyang', '洛阳 · 朝廷，何进屯都亭', u, -0.8, -1.0, { anchor: 'end', bold: true, fill: COL.red })
  s += cityLabel('guangzong', '张角本部（广宗、下曲阳）', u, 1.2, 0.4, { bold: true, noApprox: true })
  s += cityLabel('changshe', '颍川 · 波才', u, 1.2, -1.4, { bold: true })
  s += cityLabel('xihua', '汝南 · 彭脱', u, 1.0, 1.6, { bold: true })
  s += cityLabel('wan', '南阳 · 张曼成', u, -1.2, 2.0, { anchor: 'end', bold: true })
  s += cityLabel('puyang', '东郡 · 卜己', u, 1.0, 1.4, { bold: true })
  s += cityLabel('ji', '广阳黄巾杀刺史郭勋', u, 1.0, -0.5, { bold: true })
  s += cityLabel('chen', '陈国 · 陈王刘宠强弩自保', u, 1.0, 0.4, { fill: COL.blue, bold: true })
  s += cityLabel('jiangzhou', '巴郡 · 七月张修起事', u, 1.0, 0.4, { fill: COL.orange, bold: true, noApprox: true })
  s += cityLabel('yunwu', '金城 · 年末北宫伯玉与先零羌反', u, 1.0, 0.4, { fill: COL.orange, bold: true })
  s += cityLabel('longbian', '交趾 · 六月屯兵执刺史', u, 1.0, 0.4, { fill: COL.orange, bold: true })
  s += cityLabel('changan', '长安', u)
  s += title(vb, u, '中平元年（184）天下势力', '黄巾七处主战场、官军三路、自保王国与同年其他叛乱')
  s += panel(vb[0] + vb[2] - u * 30, vb[1] + vb[3] - u * 14.5, u * 29, [
    { swatch: COL.yellowFill, stroke: COL.yellow, text: '黄巾起事的地区' },
    { swatch: COL.red, text: '官军：实线皇甫嵩、朱儁；虚线卢植北路；点线朱儁南下宛城' },
    { swatch: COL.blue, text: '自保的王国' },
    { swatch: COL.orange, text: '同年其他叛乱' },
    { text: '虚边圆点 =「约」，原图未标出，按今地推算', size: 0.8 }
  ], u, '图例')
  s += credit(vb, u)
  maps.push({ file: 'map_10_tianxia_184.png', vb, w: 2200, overlay: s, u })
}

// ② 中原各城池归属（起义爆发后，二至三月）
{
  const vb = [1290, 340, 450, 470], u = 6
  const groups = [
    { color: COL.yellow, keys: ['wan', 'guangzong', 'xiaquyang', 'yingtao'], tag: '黄巾占据' },
    { color: '#e8c35a', keys: ['xindu', 'ganling', 'ji', 'changshe', 'yangdi', 'xihua', 'puyang'], tag: '黄巾响应 / 围攻' },
    { color: COL.blue, keys: ['chen'], tag: '王国自保' },
    { color: COL.red, keys: ['luoyang', 'xu', 'ye', 'handan', 'zhending', 'lunu', 'zhuo', 'pingyuan', 'linzi', 'fenggao', 'suiyang', 'qiao', 'dang', 'mang', 'xiang', 'xiapi', 'pingyu', 'jinyang'], tag: '官府据守' }
  ]
  const owner = {
    wan: '宛 · 张曼成（攻杀太守，待核）', guangzong: '广宗 · 张角', xiaquyang: '下曲阳 · 张宝', yingtao: '瘿陶 · 巨鹿郡治，黄巾腹地',
    xindu: '信都 · 安平人执王应黄巾', ganling: '甘陵 · 甘陵人执王应黄巾', ji: '蓟 · 黄巾杀刺史、太守', changshe: '长社 · 波才围皇甫嵩',
    yangdi: '阳翟 · 颍川郡治，波才活动', xihua: '西华 · 彭脱', puyang: '濮阳 · 东郡，卜己活动', chen: '陈 · 陈王刘宠',
    luoyang: '洛阳 · 朝廷', xu: '许', ye: '邺 · 魏郡', handan: '邯郸 · 赵国', zhending: '真定', lunu: '卢奴 · 中山国', zhuo: '涿 · 刘备募乡勇',
    pingyuan: '平原', linzi: '临淄 · 青州刺史', fenggao: '奉高 · 泰山郡', suiyang: '睢阳 · 梁国', qiao: '谯 · 豫州刺史', dang: '砀', mang: '芒',
    xiang: '相 · 沛国', xiapi: '下邳 · 孙坚任丞', pingyu: '平舆 · 汝南郡治', jinyang: '晋阳 · 并州'
  }
  const left = new Set(['luoyang', 'yangdi', 'ye', 'handan', 'jinyang', 'xu', 'qiao', 'pingyu'])
  const dy = { yangdi: 1.6, changshe: -1.2, xu: 1.4, chen: -1.0, qiao: -1.2, xiang: 1.6, xihua: 1.4 }
  let s = ''
  for (const g of groups) for (const k of g.keys) s += dot(k, g.color, u, 0.6)
  for (const k of Object.keys(owner)) s += cityLabel(k, owner[k], u, left.has(k) ? -0.9 : 0.9, dy[k] ?? 0.35, { anchor: left.has(k) ? 'end' : 'start', size: 1.05, bold: true })
  s += title(vb, u, '中原各城池归属 · 中平元年二至三月', '起义爆发后的第一个月，各郡治与要城归谁')
  s += panel(vb[0] + vb[2] - u * 22, vb[1] + vb[3] - u * 12, u * 21, [
    ...groups.map(g => ({ swatch: g.color, text: g.tag })),
    { text: '只标郡治与第一幕要城；虚边圆点为推算位置', size: 0.8 }
  ], u, '图例')
  s += credit(vb, u)
  maps.push({ file: 'map_11_cities_184.png', vb, w: 1800, overlay: s, u })
}

// ③ 黄巾起义走势（七个节点）
{
  const vb = [1290, 340, 450, 470], u = 6
  let s = ''
  for (const k of ['guangzong', 'xiaquyang', 'changshe', 'xihua', 'wan', 'puyang', 'ji']) s += zone([k], u, COL.yellowFill, COL.yellow, 2.4)
  s += route(['luoyang', 'changshe'], 'red', u)
  s += route(['changshe', 'xihua'], 'red', u)
  s += route(['xihua', 'cangting'], 'red', u)
  s += route(['cangting', 'guangzong'], 'red', u)
  s += route(['guangzong', 'xiaquyang'], 'red', u)
  s += route(['changshe', 'wan'], 'red', u, `${u * 0.6} ${u * 0.4}`)
  s += route(['luoyang', 'guangzong'], 'red', u, `${u * 0.2} ${u * 0.35}`)
  for (const k of ['guangzong', 'xiaquyang', 'changshe', 'xihua', 'wan', 'cangting', 'ji', 'luoyang', 'puyang', 'yingtao']) s += dot(k, k === 'luoyang' ? COL.red : COL.yellow, u, 0.55)
  s += cityLabel('puyang', '东郡 · 卜己', u, -0.9, 1.6, { anchor: 'end', size: 0.9 })
  s += cityLabel('ji', '广阳黄巾', u, 0.9, 1.4, { size: 0.9 })
  const nodes = [
    ['yingtao', '①', '二月 · 张角于巨鹿起事，各地同日响应'], ['luoyang', '②③', '三月 · 何进屯都亭，三路出兵'],
    ['changshe', '④', '五月 · 长社火攻，波才大败'], ['xihua', '⑤', '六月前后 · 西华破彭脱；宛城张曼成被斩'],
    ['cangting', '⑥', '八月 · 仓亭擒卜己；十月广宗破，张梁战死'], ['xiaquyang', '⑦', '十一月 · 下曲阳斩张宝；宛城破'],
    ['wan', '', '朱儁南下围宛']
  ]
  for (const [k, n, t] of nodes) {
    const [x, y] = P(k)
    if (n) s += badge(x + u * 1.6, y - u * 1.6, n, u, COL.red)
    s += label(x + u * 2.8, y - u * 1.2, t, u, { size: 0.95, bold: !!n })
  }
  s += cityLabel('guangzong', '广宗', u, 0.9, 1.4, { size: 0.9 })
  s += title(vb, u, '黄巾起义走势 · 中平元年', '红实线：皇甫嵩主力（朱儁同行至西华）；红虚线：朱儁南下宛城；红点线：卢植、董卓北路')
  s += credit(vb, u)
  maps.push({ file: 'map_12_huangjin_trend.png', vb, w: 1800, overlay: s, u })
}

// ④ 玩家落点（六种出身的开局位置）
{
  const vb = [1255, 340, 485, 505], u = 6
  const O = {
    taiping: ['#d9a400', '太平道'], luocao: ['#6b4226', '落草'], liumin: ['#7b7b7b', '流民'],
    xiangmin: ['#3f8f3a', '乡民'], guanchen: ['#b3261e', '官臣'], haoqiang: ['#5b3c8c', '豪强']
  }
  const spots = [
    ['taiping', 1338, 800, '南阳 · 乡里道堂'], ['xiangmin', 1300, 770, '南阳盆地'], ['haoqiang', 1372, 792, '南阳'], ['guanchen', 1372, 758, '南阳某县'],
    ['guanchen', 1415, 708, '颍川某县'], ['haoqiang', 1480, 772, '汝南'], ['liumin', 1460, 785, '汝南起点'],
    ['luocao', 1445, 490, '太行山（井陉以西）'], ['luocao', 1622, 582, '泰山'], ['luocao', 1585, 735, '芒砀山'],
    ['liumin', 1500, 522, '冀州巨鹿起点'], ['liumin', 1590, 520, '青州平原起点'], ['xiangmin', 1505, 462, '冀州常山、中山'],
    ['haoqiang', 1488, 448, '冀州中山'], ['guanchen', 1560, 410, '涿郡某县']
  ]
  let s = ''
  for (const [o, x, y, t] of spots) {
    const [c] = O[o]
    s += `<path d="M${x} ${y - u * 1.2} L${x + u * 0.8} ${y} L${x} ${y + u * 1.2} L${x - u * 0.8} ${y} Z" fill="${c}" stroke="#fff" stroke-width="${u * 0.15}"/>`
    s += label(x + u * 1.1, y + u * 0.35, `${O[o][1]} · ${t}`, u, { size: 0.9, bold: true, fill: c })
  }
  for (const k of ['luoyang', 'wan', 'changshe', 'guangzong', 'ye', 'zhuo', 'linzi', 'xiapi', 'chen']) { s += dot(k, COL.gray, u, 0.35); s += cityLabel(k, null, u, 0.6, -0.6, { size: 0.75, fill: COL.gray }) }
  s += title(vb, u, '玩家落点 · 六种出身的开局位置', '同一郡里会同时投放多种出身，彼此互为邻县、邻山、邻乡')
  s += panel(vb[0] + vb[2] - u * 16, vb[1] + vb[3] - u * 13.5, u * 15, Object.values(O).map(([c, n]) => ({ swatch: c, text: n })), u, '出身')
  s += credit(vb, u)
  maps.push({ file: 'map_13_player_starts.png', vb, w: 1800, overlay: s, u })
}

for (const m of maps) {
  const [x, y, w, h] = m.vb
  const W = m.w, H = Math.round(W * h / w)
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;padding:0;background:#fff}svg{display:block}</style></head><body>
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="${x} ${y} ${w} ${h}">
<defs>${arrowDefs(m.u)}</defs>
<image href="${pathToFileURL(base).href}" x="0" y="0" width="2500" height="1800"/>
<rect x="0" y="0" width="2500" height="1800" fill="rgba(255,251,240,0.42)"/>
${m.overlay}
</svg></body></html>`
  const htmlPath = path.join(outDir, m.file.replace('.png', '.html'))
  fs.writeFileSync(htmlPath, html)
  const outPath = path.join(outDir, m.file)
  execFileSync(edge, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files',
    `--window-size=${W},${H}`, `--screenshot=${outPath}`, '--virtual-time-budget=8000', pathToFileURL(htmlPath).href], { stdio: 'ignore' })
  console.log('ok', m.file, `${W}x${H}`)
}
