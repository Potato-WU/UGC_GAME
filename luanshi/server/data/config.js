// 本地演示配置包（不进仓库）：建筑 / 兵种 / 版图 / 郡图 / 起点。
// 规则来源：docs/乱世问鼎/第一幕策划案.md §22 附表、补充/据点版图设计.md、补充/郡图与出身选址.md
// 只为本机跑起来服务，数值取整简化，不当验收基线。

const lv = (base, mul, l) => Math.round(base * mul ** (l - 1))

function building(key, name, cat, tier, cost, opt = {}) {
  const { money = 100, grain = 50, min = 8, hub = false, steward = '', whitelist = 'county' } = cost
  const levels = []
  for (let l = 1; l <= 10; l++) {
    const c = hub ? (l === 1 ? null : { coin: Math.round(400 * 1.25 ** (l - 2)), grain: Math.round(300 * 1.1 ** (l - 2)), wood: Math.round(400 * 1.25 ** (l - 2) * 0.4 / 10) * 10, min: Math.round(30 * 1.25 ** (l - 2)) })
      : { coin: Math.round(money * 1.2 ** (l - 1) / 10) * 10, grain: Math.round(grain * 1.1 ** (l - 1) / 10) * 10, wood: Math.round(money * 1.2 ** (l - 1) * 0.4 / 10) * 10, min: Math.round(min * 1.25 ** (l - 1)) }
    levels.push({ level: l, cost: c, effText: opt.eff ? opt.eff(l) : '', milestone: opt.mile && opt.mile.includes(l) })
  }
  return { key, name, cat, tier, hub, steward, whitelist, ...opt, levels }
}

const B = [
  building('fu', '渠帅府', '中枢', 0, { money: 400, grain: 300, min: 30, hub: true },
    { eff: l => `其他建筑上限 ${l} 级，信众容量 +${l * 500}，工匠队 ${l >= 10 ? 3 : l >= 5 ? 2 : 1} 支，名册 ${3 + l} 人`, mile: [5, 10] }),
  building('tan', '太平道坛', '信仰', 2, { money: 200, grain: 100, min: 10 },
    { steward: '教化', eff: l => `信众 +${Math.round(60 * 1.2 ** (l - 1) / 10) * 10}/旬${l === 5 ? '；可组建黄巾力士' : ''}`, mile: [5, 10] }),
  building('jingtang', '太平经堂', '信仰', 2, { money: 180, grain: 80, min: 8 },
    { steward: '教化', eff: l => `布道效果 +${Math.round(20 * 1.2 ** (l - 1))}%`, mile: [5] }),
  building('house', '民居', '住人', 1, { money: 100, grain: 50, min: 5 },
    { eff: l => `信众容量 +${Math.round(500 * 1.2 ** (l - 1) / 10) * 10}`, mile: [5] }),
  building('shelter', '流民棚', '住人', 1, { money: 40, grain: 0, min: 3 },
    { eff: () => '信众容量 +800，道心 −1/旬（不可升级）', maxLevel: 1 }),
  building('granary', '官仓', '仓储', 1, { money: 150, grain: 0, min: 8 },
    { steward: '理财', eff: l => `粮草上限 +${Math.round(4000 * 1.2 ** (l - 1) / 10) * 10}`, mile: [5] }),
  building('porridge', '粥棚', '民生', 1, { money: 120, grain: 100, min: 6 },
    { steward: '教化', eff: l => `耗粮 ${Math.round(150 * 1.2 ** (l - 1))}/旬，道心 +${(3 * 1.2 ** (l - 1)).toFixed(1)}，流民 +${Math.round(100 * 1.2 ** (l - 1))}` }),
  building('campus', '校场', '军事', 3, { money: 220, grain: 150, min: 10 },
    { steward: '练兵', eff: l => `征兵 ${Math.round(80 * 1.2 ** (l - 1))}/旬，训练槽 ${1 + Math.floor((l - 1) / 3)} × ${100 + 20 * l}，操练上限 ${Math.floor((l + 1) / 2)} 级`, mile: [5, 10] }),
  building('market', '集市驿站', '生产', 2, { money: 100, grain: 60, min: 8 },
    { steward: '商贾', eff: l => `钱帛 +${Math.round(150 * 1.2 ** (l - 1) / 10) * 10}/旬，侦察 +${10 + 2 * (l - 1)}%`, mile: [5, 10] }),
  building('gate', '城门', '防御', 3, { money: 300, grain: 200, min: 15 },
    { eff: l => `城防 +${Math.round(300 * 1.2 ** (l - 1) / 10) * 10}`, mile: [5] }),
  building('tower', '箭楼', '防御', 3, { money: 250, grain: 100, min: 12 },
    { eff: l => `城防 +${Math.round(150 * 1.2 ** (l - 1) / 10) * 10}，守城 +${10 + 2 * (l - 1)}%` }),
  building('smith', '铁匠铺', '生产', 3, { money: 300, grain: 100, min: 15 },
    { steward: '冶铁', eff: l => `兵器 ${Math.round(30 * 1.2 ** (l - 1) / 10) * 10}/旬${l >= 5 ? `；甲 ${Math.round(5 * 1.2 ** (l - 5))}/旬` : ''}`, mile: [5] }),
  building('craft', '匠作坊', '生产', 3, { money: 260, grain: 100, min: 12 },
    { steward: '军械', eff: l => `弓 ${Math.round(20 * 1.2 ** (l - 1) / 10) * 10}/旬${l >= 7 ? '；弩 3/旬' : ''}`, mile: [5] }),
  building('hospital', '伤兵营', '军事', 3, { money: 200, grain: 150, min: 10 },
    { steward: '医药', eff: l => `战后救回伤兵 ${30 + 4 * (l - 1)}%`, mile: [10] }),
  building('hidepit', '藏兵窖', '军事', 1, { money: 120, grain: 60, min: 8 },
    { whitelist: 'chapel', eff: l => `编伍上限 ${Math.round(200 * 1.2 ** (l - 1))} 人`, maxLevel: 3 }),
  building('chapel', '道堂', '中枢', 0, { money: 200, grain: 150, min: 20, hub: true },
    { whitelist: 'chapel', eff: l => `积累期中枢，其他建筑上限 ${l} 级`, maxLevel: 3 }),
  building('farm', '良田', '农业', 1, { money: 120, grain: 0, min: 5 },
    { whitelist: 'outer', steward: '农事', eff: () => '按农时收获（粟 2,400/块/季），平时菜园 +40/旬', maxLevel: 1 }),
  building('caiyuan', '菜园', '农业', 1, { money: 80, grain: 0, min: 4 },
    { whitelist: 'outer', steward: '农事', eff: () => '每旬 +40 粮，不占农时', maxLevel: 3 }),
  building('bitang', '陂塘', '农业', 2, { money: 200, grain: 100, min: 12 },
    { whitelist: 'outer', steward: '水利', eff: () => '相邻田可种稻；旱灾影响 −50%', maxLevel: 2 }),
  building('shanzhai', '山寨', '防御', 3, { money: 300, grain: 200, min: 15 },
    { steward: '营造', eff: l => `城破时被抢粮 −${10 + 4 * (l - 1)}%，被烧里信众伤亡 −${10 + 5 * (l - 1)}%`, mile: [5, 10] }),
  building('wuku', '武库', '军事', 3, { money: 260, grain: 120, min: 12 },
    { steward: '军械', eff: l => `兵器/弩产出 +${Math.round(15 * 1.2 ** (l - 1))}%` }),
  building('fuku', '府库', '仓储', 2, { money: 180, grain: 60, min: 10 },
    { steward: '理财', eff: l => `钱帛上限 +${Math.round(2000 * 1.2 ** (l - 1) / 10) * 10}` }),
  building('keshe', '客舍', '生产', 2, { money: 160, grain: 80, min: 10 },
    { steward: '商贾', eff: l => `人才投奔 +${10 * l}%，钱帛 +${Math.round(60 * 1.2 ** (l - 1))}/旬` }),
  building('fengsui', '烽燧', '防御', 2, { money: 120, grain: 60, min: 10 },
    { eff: () => '提前一旬发现官军动向', maxLevel: 2 }),
  building('jianghu', '匠户营', '生产', 3, { money: 240, grain: 120, min: 12 },
    { steward: '营造', eff: l => `建造工期 −${Math.round(5 * 1.2 ** (l - 1))}%` }),
  building('jiufang', '酒坊', '生产', 2, { money: 180, grain: 100, min: 10 },
    { steward: '酿酒', eff: l => `酒 ${Math.round(6 * 1.2 ** (l - 1))} 坛/旬（犒军、宴请）` }),
].map(b => {
  if (b.maxLevel) b.levels = b.levels.slice(0, b.maxLevel)
  return b
})

export const BUILDINGS = B

export const UNITS = [
  { key: 'daozhong', name: '道众', tier: 1, base: 30, grain: 50 },
  { key: 'daodun', name: '刀盾步卒', tier: 2, base: 60, grain: 60 },
  { key: 'maoji', name: '矛戟手', tier: 2, base: 55, grain: 60 },
  { key: 'gong', name: '弓手', tier: 2, base: 50, grain: 60 },
  { key: 'nu', name: '弩手', tier: 3, base: 75, grain: 60 },
  { key: 'jiashi', name: '甲士', tier: 4, base: 100, grain: 80 },
  { key: 'lishi', name: '黄巾力士', tier: 3, base: 70, grain: 70 },
]

export const DEFENSE_PLANS = [
  { key: 'closed', name: '闭门坚守', text: '四门闭死，凭城防硬耗。城防 +20%，粮草消耗 +20%。' },
  { key: 'sortie', name: '出城迎击', text: '留一半守门，另一半出城野战。赢了多缴获，输了城防空虚。' },
  { key: 'inner', name: '弃外保内', text: '外里与田都不要了，兵收进县寺。里民伤亡少，粮产减半。' },
  { key: 'tribute', name: '屈膝纳贡', text: '送钱帛换一个旬的安生。追剿压力 −25，威望 −8。' },
]

export const ORIGINS = [
  { key: 'taiping', name: '太平道起事', art: 0, playable: true, text: '在乡里设道堂暗中传教，二月揭竿而起，攻占县城。' },
  { key: 'luocao', name: '落草为寇', art: 1, playable: false, text: '逃户、亡命徒入山结寨，靠劫掠山下村镇过日子。' },
  { key: 'liumin', name: '流民起义', art: 2, playable: false, text: '灾荒饥民聚众求食，边走边抢，没有固定据点。' },
  { key: 'xiangmin', name: '乡民起义', art: 3, playable: false, text: '一乡百姓抗租抗役，杀乡吏、占乡亭，只求保乡。' },
  { key: 'guanchen', name: '朝廷官臣', art: 4, playable: false, text: '奉诏任一县县令，守土讨贼，对上交差对下安民。' },
  { key: 'haoqiang', name: '豪强领主', art: 5, playable: false, text: '宗族豪强带部曲、宾客结坞自保，可趁乱兼并邻里。' },
]

export const START_SITES = [
  { key: 'xiakou', name: '夏路口', at: [30, 46], near: '宛城东北 · 夏路上第一座县城', star: 2,
    blurb: '夏路东西穿城，商队多、钱多，也是官军南下的第一站。',
    pros: ['集市钱帛 ×1.25', '去长社路近'], cons: ['追剿压力 ×1.2', '东门来敌'] },
  { key: 'yushui', name: '淯水畔', at: [34, 38], near: '宛城正北四十里 · 城东临淯水', star: 2,
    blurb: '背靠伏牛余脉，城东临淯水，田好、流民多。',
    pros: ['田产 ×1.15', '流民投奔 ×1.2'], cons: ['宛城有事一定找你', '官军从三鸦路直扑城北'] },
  { key: 'funiu', name: '伏牛山口', at: [26, 54], near: '三鸦路钻进伏牛山的山口', star: 3,
    blurb: '三面是山，只有城南一片河谷，难攻也难富。',
    pros: ['守城地利 ×1.2', '追剿压力 ×0.8', '每旬木石 +60'], cons: ['田产 ×0.8', '集市 ×0.8', '流民 ×0.7'] },
]

// ---------------- 版图生成（112 × 112，城 48 × 48 在 (30,24)） ----------------
// 地形码：g 草 / d 土 / r 路 / l 小路 / f 田 / p 水田 / t 梯田 / w 水 / c 水渠 / h 岗 / k 山
function makeLayout(site) {
  const n = 112, city = { i: 30, j: 24, w: 48, h: 48 }
  const terrain = Array.from({ length: n }, () => Array(n).fill('g'))
  const heightV = Array.from({ length: n + 1 }, () => Array(n + 1).fill(0))
  const set = (x, y, c) => { if (x >= 0 && y >= 0 && x < n && y < n) terrain[y][x] = c }
  const hill = (x0, y0, w, h, c) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) set(x, y, c) }
  const river = site === 'yushui' ? { side: 'e', x: 96, w: 8 } : site === 'funiu' ? { side: 's', y: 100, w: 6 } : { side: 's', y: 104, w: 5 }

  // 山（北、西）
  if (site !== 'xiakou') { hill(0, 0, 112, 10, 'k'); hill(0, 0, 12, 112, 'k') } else { hill(0, 0, 112, 7, 'h') }
  if (site === 'funiu') { hill(0, 88, 112, 12, 'k'); hill(88, 0, 24, 60, 'k') }
  // 河（东或南）
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    if (river.side === 'e' && x >= river.x && x < river.x + river.w) set(x, y, 'w')
    if (river.side === 's' && y >= river.y && y < river.y + river.w) set(x, y, 'w')
  }
  // 护城壕
  for (let x = city.i - 2; x < city.i + city.w + 2; x++) { set(x, city.j - 2, 'w'); set(x, city.j + city.h + 1, 'w') }
  for (let y = city.j - 2; y < city.j + city.h + 2; y++) { set(city.i - 2, y, 'w'); set(city.i + city.w + 1, y, 'w') }
  // 城内地面 + 十字大街
  for (let y = city.j; y < city.j + city.h; y++) for (let x = city.i; x < city.i + city.w; x++) set(x, y, 'g')
  for (let y = city.j + 20; y < city.j + 28; y++) for (let x = city.i + 20; x < city.i + 28; x++) set(x, y, 'd')
  const cx = city.i + 24, cy = city.j + 24
  for (let x = city.i; x < city.i + city.w; x++) { set(x, cy, 'r'); set(x, cy + 1, 'r') }
  for (let y = city.j; y < city.j + city.h; y++) { set(cx, y, 'r'); set(cx + 1, y, 'r') }
  // 四门出去的路
  for (let x = 0; x < city.i; x++) set(x, cy, 'l')
  for (let x = city.i + city.w; x < n; x++) set(x, cy, 'r')
  for (let y = 0; y < city.j; y++) set(cx, y, 'l')
  for (let y = city.j + city.h; y < n; y++) set(cx, y, 'r')
  // 城内巷
  for (let k = 1; k <= 3; k++) {
    const gx = city.i + k * 12, gy = city.j + k * 12
    for (let y = city.j; y < city.j + city.h; y++) if (Math.abs(y - cy) > 2) set(gx, y, 'l')
    for (let x = city.i; x < city.i + city.w; x++) if (Math.abs(x - cx) > 2) set(x, gy, 'l')
  }
  // 城外田与水田
  const fieldSides = site === 'xiakou' ? ['n', 'w'] : site === 'yushui' ? ['s', 'e'] : ['s']
  for (const side of fieldSides) {
    const ranges = side === 'n' ? [10, 22] : side === 's' ? [city.j + city.h + 12, city.j + city.h + 26] : side === 'w' ? [8, city.i - 8] : [city.i + city.w + 8, 92]
    for (let y = side === 'n' || side === 's' ? ranges[0] : 30; y < (side === 'n' || side === 's' ? ranges[1] : 92); y++)
      for (let x = side === 'w' || side === 'e' ? ranges[0] : 20; x < (side === 'w' || side === 'e' ? ranges[1] : 92); x++) {
        if (terrain[y][x] !== 'g') continue
        set(x, y, site === 'funiu' ? 't' : site === 'xiakou' ? 'f' : 'p')
      }
  }
  // 高度：山 100–170（约 ÷4 像素），岗 25，其余 0
  for (let y = 0; y <= n; y++) for (let x = 0; x <= n; x++) {
    const c = terrain[Math.min(n - 1, y)][Math.min(n - 1, x)]
    heightV[y][x] = c === 'k' ? 120 + ((x * 7 + y * 13) % 50) : c === 'h' ? 26 : 0
  }
  // 地基：城内 24 + 近郊 19 + 14 块田
  const plots = []
  const addPlot = (id, i, j, size, key, zone, extra = {}) => plots.push({ id, i, j, size, key, zone, state: key ? 'built' : 'empty', level: key ? 1 : 0, stewardId: null, locked: 0, ...extra })
  const P = (i, j, s, k, z, e) => addPlot(`p${i}x${j}`, i, j, s, k, z, e)
  // 县寺区（西北 20×20）
  P(city.i + 4, city.j + 4, 6, 'fu', 'county')
  P(city.i + 12, city.j + 3, 4, 'wuku', 'county', { locked: 3 })
  P(city.i + 12, city.j + 8, 4, 'fuku', 'county', { locked: 2 })
  P(city.i + 4, city.j + 12, 3, 'hospital', 'county', { locked: 4 })
  P(city.i + 12, city.j + 13, 2, 'keshe', 'county')
  // 仓区（东北北半）
  P(city.i + 30, city.j + 3, 4, 'granary', 'county')
  P(city.i + 38, city.j + 3, 3, 'porridge', 'county', { locked: 2 })
  P(city.i + 30, city.j + 9, 4, 'smith', 'county', { locked: 3 })
  // 坛与经堂（东北南半）
  P(city.i + 30, city.j + 15, 4, 'tan', 'county')
  P(city.i + 38, city.j + 15, 3, 'jingtang', 'county')
  // 市（西南）
  P(city.i + 3, city.j + 30, 3, 'market', 'county')
  P(city.i + 8, city.j + 30, 2, 'jiufang', 'county', { locked: 2 })
  // 里（八个）
  const wardNames = ['东安里', '宜春里', '平乐里', '长寿里', '安定里', '高里', '中里', '南里']
  const wards = wardNames.map((name, k) => {
    const wi = city.i + 26 + (k % 2) * 12, wj = city.j + 28 + Math.floor(k / 2) * 9
    P(wi, wj, 2, k < 2 ? 'house' : null, `ward${k + 1}`, { ward: `w${k + 1}`, locked: k < 2 ? 0 : 1 })
    return { id: `w${k + 1}`, name, i: wi - 2, j: wj - 2, w: 10, h: 8, state: k < 2 ? 'pacified' : 'unpacified' }
  })
  // 八里各补一座民居（让城里看起来有人住；后四座留空给人自己建）
  for (let k = 0; k < 8; k++) {
    const wi = city.i + 26 + (k % 2) * 12, wj = city.j + 28 + Math.floor(k / 2) * 9
    addPlot(`ward${k + 1}b`, wi + 3, wj + 4, 2, k < 4 ? 'house' : null, 'county', { ward: `w${k + 1}`, locked: 0 })
  }  // 城门 / 角楼（虚拟地基，不占画布）
  P(cx, city.j, 1, 'gate', 'county', { virtual: true })
  P(city.i, cy, 1, 'tower', 'county', { virtual: true })
  // 近郊：东郊营区
  P(city.i + city.w + 6, city.j + 18, 8, 'campus', 'county', { locked: 2 })
  P(city.i + city.w + 6, city.j + 30, 4, 'jianghu', 'county', { locked: 3 })
  // 西郊工坊区
  P(city.i - 16, city.j + 16, 4, 'craft', 'county', { locked: 3 })
  P(city.i - 16, city.j + 24, 4, 'bitang', 'county', { locked: 3 })
  // 南门外流民区
  P(cx - 8, city.j + city.h + 6, 2, 'shelter', 'county', { locked: 2 })
  P(cx + 4, city.j + city.h + 6, 3, 'shanzhai', 'county', { locked: 3 })
  // 北岗烽燧
  P(cx + 10, city.j - 8, 2, 'fengsui', 'county', { locked: 3 })
  // 城外田 14 块（size 1）
  for (let k = 0; k < 14; k++) {
    const i = 12 + (k % 7) * 3, j = city.j + city.h + 14 + Math.floor(k / 7) * 4
    P(i, j, 1, k < 10 ? 'farm' : 'caiyuan', 'field')
  }
  const fields = plots.filter(p => p.zone === 'field')
  const zoneNames = ['县寺区', '仓区', '坛与经堂', '市', '里', '东郊营区', '西郊工坊区', '南门外', '北岗', '田']

  return {
    key: `county_${site}`, site, n, city, plotSize: 1, terrain, heightV, wards, plots, fields,
    gates: [
      { i: cx, j: city.j, dir: 'n' }, { i: cx, j: city.j + city.h, dir: 's' },
      { i: city.i, j: cy, dir: 'w' }, { i: city.i + city.w, j: cy, dir: 'e' },
    ],
    corners: [{ i: city.i, j: city.j }, { i: city.i + city.w, j: city.j }, { i: city.i, j: city.j + city.h }, { i: city.i + city.w, j: city.j + city.h }],
    bridges: [{ i: cx, j: city.j - 2, dir: 'ns', big: true }, { i: cx, j: city.j + city.h + 1, dir: 'ns', big: true }, { i: city.i - 2, j: cy, dir: 'ew', big: true }, { i: city.i + city.w + 1, j: cy, dir: 'ew', big: true }],
    camera: { i: cx + 1, j: cy + 1 },
    zoneNames,
    farRange: site === 'funiu' ? [{ from: 290, span: 70, km: 5, kind: 'high' }, { from: 200, span: 40, km: 12, kind: 'low' }]
      : site === 'yushui' ? [{ from: 300, span: 50, km: 10, kind: 'high' }] : [],
    away: { name: site === 'xiakou' ? '长社' : '宛城' },
  }
}

const chapelLayout = (site) => {
  const n = 48
  const terrain = Array.from({ length: n }, () => Array(n).fill('g'))
  const heightV = Array.from({ length: n + 1 }, () => Array(n + 1).fill(0))
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (y > 40) terrain[y][x] = 'w'
  for (let x = 0; x < n; x++) terrain[24][x] = 'l'
  for (let y = 0; y < 41; y++) terrain[y][16] = 'l'
  const plots = []
  const add = (i, j, s, key, zone, extra = {}) => plots.push({ id: `c${i}x${j}`, i, j, size: s, key, zone, state: key ? 'built' : 'empty', level: key ? 1 : 0, stewardId: null, locked: 0, ...extra })
  add(10, 8, 4, 'chapel', 'chapel')
  add(20, 10, 3, 'tan', 'chapel')
  add(26, 16, 2, null, 'chapel')
  add(10, 18, 2, 'house', 'chapel')
  add(18, 22, 2, 'hidepit', 'chapel')
  add(30, 8, 2, null, 'chapel')
  add(6, 30, 1, 'farm', 'field')
  add(12, 30, 1, 'farm', 'field')
  add(18, 32, 1, 'caiyuan', 'field')
  return { key: `chapel_${site}`, site, n, city: { i: 6, j: 6, w: 0, h: 0 }, camera: { i: 12, j: 10 }, terrain, heightV, wards: [], plots, fields: plots.filter(p => p.zone === 'field').map(p => p.id), gates: [], zoneNames: ['道堂', '田'], farRange: 0 }
}

export const LAYOUTS = {
  county_xiakou: makeLayout('xiakou'),
  county_yushui: makeLayout('yushui'),
  county_funiu: makeLayout('funiu'),
  chapel_xiakou: chapelLayout('xiakou'),
  chapel_yushui: chapelLayout('yushui'),
  chapel_funiu: chapelLayout('funiu'),
}

// ---------------- 郡图（0–100 地理投影，南阳北部—颍川） ----------------
export const COUNTY_MAP = {
  note: '中平元年 · 南阳北部—颍川',
  mountains: [
    { name: '伏牛山', kind: 'high', label: [16, 22], poly: [[0, 0], [40, 0], [34, 20], [20, 34], [0, 30]] },
    { name: '伏牛余脉', kind: 'low', label: [10, 52], poly: [[0, 40], [18, 38], [22, 62], [10, 78], [0, 66]] },
    { name: '桐柏山', kind: 'low', label: [60, 78], poly: [[44, 64], [70, 58], [76, 80], [52, 92]] },
  ],
  rivers: [
    { name: '淯水', pts: [[88, 4], [86, 22], [90, 40], [82, 58], [86, 76], [78, 96]] },
    { name: '滍水', pts: [[44, 2], [48, 20], [42, 38], [46, 56], [40, 74], [44, 96]] },
    { name: '颍水', pts: [[72, 6], [68, 24], [76, 38], [70, 54], [74, 70], [68, 92]] },
  ],
  roads: [
    { main: true, pts: [[18, 52], [30, 46], [40, 40], [50, 34], [58, 26], [66, 16], [76, 8]] },
    { main: false, pts: [[18, 52], [14, 60], [10, 68], [8, 76]] },
  ],
  towns: [
    { at: [18, 52], name: '宛城', big: true }, { at: [50, 34], name: '堵阳' }, { at: [58, 26], name: '叶县' },
    { at: [66, 16], name: '昆阳' }, { at: [76, 8], name: '长社', big: true }, { at: [12, 62], name: '西鄂' },
    { at: [10, 72], name: '雉县' }, { at: [34, 62], name: '新野' },
  ],
  passes: [{ at: [48, 38], name: '方城隘' }, { at: [9, 70], name: '鲁阳关' }],
}

export const TALENT_TEMPLATES = [
  { ref: 'bookman', name: '乡里书生', star: 2, por: 't1', stats: [40, 25, 62, 55, 58], traits: [['教化', 62], ['理政', 40]], fame: '落第的读书人，识几个字，会看天时。', character: ['谨慎'] },
  { ref: 'daodi', name: '太平道弟子', star: 2, por: 't2', stats: [55, 62, 40, 30, 66], traits: [['布道', 58], ['武艺', 45]], fame: '随张角读《太平经》的信徒。', character: ['虚诚'] },
  { ref: 'xiancheng', name: '被俘的县丞', star: 4, por: 't3', stats: [50, 30, 84, 86, 52], traits: [['理政', 82], ['商贾', 60]], fame: '南阳郡小县的县丞，熟悉户籍与钱谷。', character: ['贪财'] },
  { ref: 'laojijiu', name: '老祭酒', star: 3, por: 't4', stats: [46, 20, 66, 52, 74], traits: [['教化', 78], ['医药', 55]], fame: '太平道的老祭酒，会符水治病。', character: ['虚诚'] },
  { ref: 'zhoucang', name: '周仓', star: 3, por: 't5', stats: [58, 86, 30, 20, 60], traits: [['武艺', 82], ['统兵', 50]], fame: '演义人物：关羽的扛刀将，力大。', character: ['重义'], yanyi: true },
  { ref: 'peiyuanshao', name: '裴元绍', star: 2, por: 't6', stats: [50, 70, 20, 10, 40], traits: [['武艺', 66], ['侦察', 50]], fame: '演义人物：卧牛山的小头目。', character: ['贪婪'], yanyi: true },
  { ref: 'tiejiang', name: '铁匠', star: 2, por: 't7', stats: [50, 55, 36, 24, 40], traits: [['冶铁', 70], ['营造', 40]], fame: '南阳的铁匠，会打刀。', character: ['好酒'] },
  { ref: 'laonong', name: '老农', star: 1, por: 't8', stats: [40, 35, 30, 25, 45], traits: [['农事', 62], ['水利', 40]], fame: '种了一辈子地。', character: ['怀乡'] },
]

// ---------------- 节点（史书页 chronicle.js 用 cfg.nodes / cfg.nodeIntro） ----------------
export const NODES = [
  { id: 1, name: '① 甲子起事', span: 14, from: 0, to: 14 },
  { id: 2, name: '② 开仓聚众', span: 3, from: 14, to: 17 },
  { id: 3, name: '③ 朝廷反扑', span: 5, from: 17, to: 22 },
  { id: 4, name: '④ 长社之围', span: 5, from: 22, to: 27 },
  { id: 5, name: '⑤ 颍川溃散', span: 5, from: 27, to: 32 },
  { id: 6, name: '⑥ 广宗危局', span: 7, from: 32, to: 39 },
  { id: 7, name: '⑦ 下曲阳与幕终', span: 4, from: 39, to: 43 },
]

export const NODE_INTRO = {
  1: { history: '中平元年二月，三十六方同日起事，皆著黄巾，所在燔官府、劫聚落。', who: '张角', where: '南阳 · 颍川之间', fact: '起事比原定的三月五日提前，因弟子唐周告密。' },
  2: { history: '义军开官仓、散钱谷，流民争附，旬日之间众至数万。', who: '张曼成', where: '南阳郡', fact: '开仓是黄巾扩张最快的一步，也是官军最怕的一步。' },
  3: { history: '朝廷解党锢、发天下精兵，皇甫嵩、朱儁各领一军，分讨颍川、南阳。', who: '皇甫嵩 · 朱儁', where: '颍川', fact: '官军初战失利，皇甫嵩退保长社。' },
  4: { history: '长社之围：黄巾波才部围城，依草结营；官军乘风纵火，黄巾大败。', who: '波才 · 皇甫嵩', where: '长社', fact: '史书写的是「因风纵火，喊声动地」。' },
  5: { history: '颍川黄巾溃散，波才走宛，余众散入山谷。', who: '波才', where: '颍川—南阳', fact: '这一败之后，黄巾再没有成建制的野战军。' },
  6: { history: '张角病死军中，广宗城破，黄巾失其大贤良师。', who: '张角 · 张梁', where: '广宗', fact: '史书说张角死于军中，城破后剖棺戮尸。' },
  7: { history: '下曲阳一战，张宝战死，黄巾主力尽灭；十二月改元中平。', who: '张宝 · 皇甫嵩', where: '下曲阳', fact: '第一幕到此结束，第二幕是黑山与白波。' },
}

// 阵型 / 战术（battle.js 用 army.formations / army.tactics）
export const FORMATIONS = [
  { key: 'square', name: '方圆', need: 0, text: '四面向内，最稳当；挡得住冲阵，追不上溃兵。' },
  { key: 'crane', name: '雁行', need: 40, text: '两翼张开，利于包抄与追击；中军薄，怕被凿穿。' },
  { key: 'fish', name: '鱼鳞', need: 60, text: '层层叠进，专破密集步阵；转向慢。' },
  { key: 'long', name: '长蛇', need: 75, text: '沿路展开，行军快；一旦被截成两段就乱。' },
]
export const TACTICS = [
  { key: 'hold', name: '固守', text: '先稳住阵脚，杀伤少、折损也少。' },
  { key: 'press', name: '压上', text: '全线推进，杀伤高、折损也高。' },
  { key: 'flank', name: '侧击', text: '分兵绕侧，看统兵；成了打崩对面一营。' },
  { key: 'fire', name: '火攻', text: '顺风放火，天时不对就是白费。' },
]

// ---------------- 坞堡版图（攻坞 / demo.visit 用，siege_sim.setup 只认 L.key==='wubao'） ----------------
function makeWubao() {
  const n = 56
  const terrain = Array.from({ length: n }, () => Array(n).fill('g'))
  const heightV = Array.from({ length: n + 1 }, () => Array(n + 1).fill(0))
  const set = (x, y, c) => { if (x >= 0 && y >= 0 && x < n && y < n) terrain[y][x] = c }
  // 北、南靠山
  for (let x = 0; x < n; x++) { set(x, 0, 'h'); set(x, 1, 'h'); set(x, n - 1, 'h'); set(x, n - 2, 'h') }
  // 水壕：墙外一圈（x=5 / x=45 / y=5 / y=45），只在东门与西浅滩留口
  for (let k = 5; k <= 45; k++) { set(45, k, 'w'); set(5, k, 'w'); set(k, 5, 'w'); set(k, 45, 'w') }
  set(45, 27, 'g'); set(45, 28, 'g')                       // 东门桥口
  set(5, 9, 'g')                                            // 西浅滩（涉水路线）
  // 坞内地面与街
  for (let y = 11; y <= 39; y++) for (let x = 11; x <= 39; x++) set(x, y, 'd')
  for (let x = 11; x <= 39; x++) { set(x, 26, 'l'); set(x, 27, 'l') }
  for (let y = 11; y <= 39; y++) { set(26, y, 'l'); set(27, y, 'l') }
  // 门外大路（东）、小路（西）、北面山道
  for (let x = 41; x < n; x++) { set(x, 27, 'r'); set(x, 28, 'l') }
  for (let x = 0; x < 11; x++) set(x, 27, 'l')
  for (let y = 0; y < 5; y++) set(27, y, 'l')
  for (let y = 41; y < n; y++) set(27, y, 'l')

  const plots = []
  const add = (id, i, j, size, start, name, extra = {}) => plots.push({
    id, i, j, size, start, key: start, name, zone: 'wubao', state: 'built', level: 1,
    stewardId: null, locked: 0, ...extra,
  })
  add('wf1', 20, 13, 6, 'fu', '坞主大宅')          // 擒主目标（hall）
  add('wg1', 30, 12, 4, 'granary', '东仓')
  add('wg2', 30, 30, 4, 'granary', '南仓')
  add('wc1', 13, 30, 4, 'campus', '部曲营')
  add('wk1', 23, 23, 2, 'keshe', '宾客舍')
  add('wm1', 12, 12, 3, 'majiu', '马厩')
  add('wt1', 26, 34, 1, 'tower', '望楼')
  add('wh1', 34, 22, 2, 'house', '家丁院')
  add('ws1', 44, 20, 1, 'fengsui', '土丘哨')        // 墙外望哨（post，可被拔）
  add('wb1', 1, 30, 2, 'bitang', '陂塘', { zone: 'wubao' })

  const walls = [
    { a: [10, 10], b: [40, 10] }, { a: [40, 10], b: [40, 40] },
    { a: [40, 40], b: [10, 40] }, { a: [10, 40], b: [10, 10] },
  ]
  return {
    key: 'wubao', site: 'fan', n, city: { i: 10, j: 10, w: 30, h: 30 }, camera: { i: 25, j: 25 },
    plotSize: 1, terrain, heightV, walls,
    gates: [{ i: 40, j: 27, dir: 'e' }, { i: 10, j: 27, dir: 'w', small: true }],
    corners: [{ i: 10, j: 10 }, { i: 40, j: 10 }, { i: 10, j: 40 }, { i: 40, j: 40 }],
    bridges: [{ i: 45, j: 27, dir: 'ew', big: true }, { i: 5, j: 9, dir: 'ew', big: false }],
    plots, fields: [], wards: [], hamlets: [], market: null,
    labels: [{ i: 41, j: 29, name: '大路', road: true }, { i: 26, j: 4, name: '山道', road: true }, { i: 20, j: 19, name: '坞主大宅' }, { i: 44, j: 20, name: '土丘哨', far: true }],
    zoneNames: ['坞堡'], farRange: [{ from: 300, span: 60, km: 3, kind: 'low' }],
    away: { name: '樊氏坞堡' },
  }
}
export const WUBAO_LAYOUT = makeWubao()

export const CONFIG = {
  version: 'local-2026-11-28.1',
  buildings: BUILDINGS,
  units: UNITS,
  origins: ORIGINS,
  defensePlans: DEFENSE_PLANS,
  startSites: START_SITES,
  layouts: { ...LAYOUTS, wubao: WUBAO_LAYOUT },
  nodes: NODES,
  nodeIntro: NODE_INTRO,
  formations: FORMATIONS,
  tactics: TACTICS,
  countyMap: COUNTY_MAP,
  talents: TALENT_TEMPLATES,
  countyWhitelist: ['fu', 'tan', 'jingtang', 'house', 'shelter', 'granary', 'porridge', 'campus', 'market', 'gate', 'tower', 'smith', 'craft', 'hospital', 'shanzhai', 'wuku', 'fuku', 'keshe', 'fengsui', 'jianghu', 'jiufang', 'bitang', 'farm', 'caiyuan'],
  chapelWhitelist: ['chapel', 'tan', 'house', 'hidepit', 'farm', 'caiyuan'],
  buildingTiers: [{ tier: 0, name: '中枢', star: 0 }, { tier: 1, name: '一阶', star: 1 }, { tier: 2, name: '二阶', star: 2 }, { tier: 3, name: '三阶', star: 3 }, { tier: 4, name: '四阶', star: 4 }, { tier: 5, name: '五阶', star: 5 }],
  regulation: [[5, '初成'], [8, '规整'], [10, '宏丽']],
  resNames: { grain: '粮草', coin: '钱帛', wood: '木石', iron: '铁', weapon: '兵器', bow: '弓', crossbow: '弩', armor: '甲', followers: '信众', soldiers: '兵员', wine: '酒' },
  statNames: { daoXin: '道心', pressure: '追剿压力', prestige: '威望', policy: '政令点' },
  // 每个地点在郡图上的地形修正（R-23-50）
  siteMods: { xiakou: { market: 1.25, pressure: 1.2 }, yushui: { field: 1.15, refugee: 1.2 }, funiu: { defense: 1.2, pressure: 0.8, field: 0.8, market: 0.8 } },
}
