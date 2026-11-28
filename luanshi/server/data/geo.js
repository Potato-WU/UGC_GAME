// 郡图：南阳郡北部—颍川郡（策划案补充/郡图与出身选址.md）。
// 坐标按经纬度投影到 0–100：x = (经度 − 111.9) / 2.3，y = (34.4 − 纬度) / 1.8。东西约 213 公里，南北约 200 公里。
// 县城位置取今地名的大致经纬度（待核：对照《中国历史地图集》第二册东汉豫州、荆州北部图）。
const P = (lon, lat) => [Math.round((lon - 111.9) / 2.3 * 1000) / 10, Math.round((34.4 - lat) / 1.8 * 1000) / 10]
const line = pts => pts.map(([a, b]) => P(a, b))

// 县城（真实的东汉县；玩家打下的那一座在选址里定，不在这张表）
export const TOWNS = [
  { id: 'wan', name: '宛', at: P(112.53, 33.00), seat: '南阳郡治', big: true },
  { id: 'xie', name: '叶', at: P(113.27, 33.52) },
  { id: 'kunyang', name: '昆阳', at: P(113.37, 33.64) },
  { id: 'luyang', name: '鲁阳', at: P(112.91, 33.74) },
  { id: 'duyang', name: '堵阳', at: P(113.02, 33.27) },
  { id: 'xiangcheng', name: '襄城', at: P(113.48, 33.85) },
  { id: 'jia', name: '郏', at: P(113.21, 33.97) },
  { id: 'yangdi', name: '阳翟', at: P(113.47, 34.15), seat: '颍川郡治', big: true },
  { id: 'yingyin', name: '颍阴', at: P(113.80, 34.04) },
  { id: 'xu', name: '许', at: P(113.93, 33.95) },
  { id: 'changshe', name: '长社', at: P(113.85, 34.24) },
]

// 山：多边形 + 名字；kind：high 高山深谷 / low 低山丘陵
export const MOUNTAINS = [
  { name: '伏牛山', kind: 'high', poly: line([[111.9, 34.15], [112.45, 34.05], [112.78, 33.86], [112.72, 33.62], [112.62, 33.50], [112.48, 33.40], [112.33, 33.22], [112.12, 33.10], [111.9, 33.05]]), label: P(112.2, 33.6) },
  { name: '外方山', kind: 'low', poly: line([[112.45, 34.4], [113.15, 34.4], [113.25, 34.28], [112.98, 34.18], [112.6, 34.2]]), label: P(112.85, 34.32) },
  { name: '方城山', kind: 'low', poly: line([[112.92, 33.50], [113.06, 33.55], [113.16, 33.48], [113.12, 33.40], [113.02, 33.37], [112.93, 33.42]]), label: P(113.04, 33.47) },
  { name: '桐柏山余脉', kind: 'low', poly: line([[113.18, 33.34], [113.50, 33.22], [113.62, 33.00], [113.48, 32.72], [113.22, 32.78], [113.12, 33.05]]), label: P(113.4, 33.0) },
  { name: '精山', kind: 'low', poly: line([[112.36, 33.36], [112.47, 33.38], [112.50, 33.30], [112.42, 33.26], [112.34, 33.29]]), label: P(112.42, 33.32), note: '孙夏败走西鄂精山（《后汉书·朱儁传》）；位置待核' },
]

// 河：折线
export const RIVERS = [
  { name: '淯水', pts: line([[112.30, 33.70], [112.42, 33.48], [112.52, 33.30], [112.57, 33.14], [112.56, 32.98], [112.62, 32.75], [112.66, 32.6]]) },
  { name: '湍水', pts: line([[111.95, 33.40], [112.12, 33.12], [112.18, 32.88], [112.10, 32.6]]) },
  { name: '滍水', pts: line([[112.55, 33.86], [112.91, 33.72], [113.15, 33.70], [113.37, 33.67], [113.55, 33.80], [113.85, 33.72], [114.2, 33.62]]) },
  { name: '澧水', pts: line([[113.00, 33.40], [113.20, 33.48], [113.45, 33.52], [113.75, 33.55]]) },
  { name: '颍水', pts: line([[113.10, 34.40], [113.30, 34.25], [113.47, 34.12], [113.72, 34.00], [113.98, 33.85], [114.2, 33.72]]) },
  { name: '潘水', pts: line([[113.00, 33.36], [112.86, 33.20], [112.80, 33.08], [112.84, 32.85], [112.9, 32.6]]), note: '名字待核' },
]

// 路：夏路（宛—方城隘—叶—颍川），三鸦路（宛—西鄂—雉—鲁阳关—鲁阳）
export const ROADS = [
  { name: '夏路', main: true, pts: line([[112.53, 33.00], [112.76, 33.12], [113.02, 33.27], [113.07, 33.42], [113.27, 33.52], [113.37, 33.64], [113.48, 33.85], [113.80, 34.04], [113.85, 34.24]]) },
  { name: '三鸦路', pts: line([[112.53, 33.00], [112.53, 33.19], [112.58, 33.42], [112.74, 33.57], [112.91, 33.74]]) },
  { name: '', pts: line([[113.37, 33.64], [113.21, 33.97], [113.47, 34.15], [113.80, 34.04]]) },
  { name: '', pts: line([[112.91, 33.74], [113.21, 33.97]]) },
  { name: '', pts: line([[113.80, 34.04], [113.93, 33.95]]) },
]
export const PASSES = [
  { name: '方城隘', at: P(113.07, 33.43), note: '南阳盆地通中原的正路，楚「方城以为城」即此' },
  { name: '鲁阳关', at: P(112.74, 33.57), note: '三鸦路翻伏牛山的关口（待核）' },
]

// 太平道起事可选的三处地方（据点选址）。玩家给县城自己取名，这里只定它在哪、周边什么样。
// layout 里的 river / hills / roads 决定据点地图城外的样子（layouts.js）。
export const START_SITES = [
  { key: 'xialu', name: '夏路口', at: P(112.76, 33.12), near: '史实中的博望县一带', layout: 'xialu',
    blurb: '宛城东北，夏路上的第一座县城。北上方城隘就是叶县、颍川。',
    pros: ['商队过路：集市钱帛 ×1.25', '去长社路近，出征少走半旬'], cons: ['官军南下第一站：追剿压力 ×1.2', '方城山的草寇劫商道，常来骚扰'],
    mods: { market: 1.25, pressure: 1.2 }, star: 2 },
  { key: 'yushui', name: '淯水畔', at: P(112.53, 33.19), near: '史实中的西鄂县一带', layout: 'yushui',
    blurb: '宛城正北四十余里，背靠伏牛余脉，城东就是淯水。北面是精山和三鸦路。',
    pros: ['淯水灌溉：田产 ×1.15', '离宛城近，流民多：投奔 ×1.2', '精山就在北边，弃城入山路近'], cons: ['张曼成就在宛城，宛城有事一定找你', '三鸦路下来的官军直扑城北'],
    mods: { grain: 1.15, refugee: 1.2 }, star: 2 },
  { key: 'shan', name: '伏牛山口', at: P(112.58, 33.42), near: '史实中的雉县一带', layout: 'shan',
    blurb: '三鸦路钻进伏牛山的山口，四面是山，只有南边一片河谷平地。',
    pros: ['山险：守城地利 ×1.2', '官军来得晚：追剿压力 ×0.8', '山里樵采：每旬木石 +60'], cons: ['田少：田产 ×0.8', '路难走：集市钱帛 ×0.8、投奔 ×0.7'],
    mods: { defense: 1.2, pressure: .8, wood: 60, grain: .8, market: .8, refugee: .7 }, star: 3 },
]

// 郡图上的据点（其他出身的机器人玩家和 NPC）。草寇都在山里，而且卡在两县之间的路上。
const SITE_TABLE = [
  { id: 'wu1', name: '樊氏坞堡', kind: 'wubao', near: 'home', dx: -5, dy: 6, garrison: 800, walls: 1.5, owner: '豪强 樊氏（虚构）', note: '南阳盆地平原上的豪强坞堡，陂塘良田' },
  { id: 'npc2', name: '方城山寨', kind: 'bandit', at: P(113.10, 33.46), garrison: 600, terrain: 1.3, owner: '草寇', note: '卡在夏路方城隘上，堵阳、叶县之间的必经之路，专劫商队' },
  { id: 'npc1', name: '精山寨', kind: 'bandit', at: P(112.42, 33.32), garrison: 200, terrain: 1.3, owner: '草寇', note: '西鄂北面的小山，三鸦路从山脚过' },
  { id: 'npc3', name: '鲁阳关寨', kind: 'bandit', at: P(112.70, 33.60), garrison: 900, terrain: 1.5, owner: '草寇', note: '伏牛山关口，三鸦路翻山处，高山深谷最难打' },
  { id: 'wan', name: '宛城', kind: 'city', town: 'wan', garrison: 5000, owner: '神上使 张曼成（黄巾）', friendly: true },
  { id: 'p4', name: '叶县', kind: 'player', town: 'xie', garrison: 1200, owner: '县令（官臣，机器人）' },
  { id: 'p5', name: '鲁阳', kind: 'player', town: 'luyang', garrison: 900, owner: '乡民 鲁阳父老（机器人）', friendly: true },
  { id: 'changshe', name: '长社', kind: 'city', town: 'changshe', garrison: 12000, owner: '皇甫嵩（官军）' },
  { id: 'p1', name: '颍阴', kind: 'player', town: 'yingyin', garrison: 1800, owner: '盟主 波才（黄巾）', friendly: true },
  { id: 'p2', name: '许县', kind: 'player', town: 'xu', garrison: 500, owner: '乡民 社老许（机器人）', friendly: true },
  { id: 'p3', name: '阳翟', kind: 'player', town: 'yangdi', garrison: 1500, owner: '县令 赵谦（官军）' },
]
// 每处起事地点的三个邻乡（相对县城的方位，单位：郡图格 ≈ 2 公里）
const VILLAGES = {
  xialu: [['东乡', 3.5, -2.5, 400], ['南乡', -1, 4, 300], ['西乡', -4, -1, 500]],
  yushui: [['北乡', -1.5, -4, 400], ['东乡', 3.5, 1, 300], ['南乡', 0, 4.5, 500]],
  shan: [['河口乡', 0, 4, 400], ['东山乡', 4, 0, 300], ['西谷乡', -4, 2, 500]],
}

export function worldSites(siteKey) {
  const S = START_SITES.find(s => s.key === siteKey) || START_SITES[0]
  const [hx, hy] = S.at, town = id => TOWNS.find(t => t.id === id).at
  const out = [{ id: 'home', name: '本城', kind: 'home', x: hx, y: hy, note: S.near }]
  VILLAGES[S.key].forEach(([name, dx, dy, g], k) => out.push({ id: 'v' + (k + 1), name, kind: 'village', x: Math.round((hx + dx) * 10) / 10, y: Math.round((hy + dy) * 10) / 10, garrison: g, note: '邻乡，可征粮' }))
  for (const t of SITE_TABLE) {
    const at = t.at || (t.town ? town(t.town) : [hx + t.dx, hy + t.dy])
    const { at: _, town: __, near, dx, dy, ...rest } = t
    out.push({ ...rest, x: Math.round(at[0] * 10) / 10, y: Math.round(at[1] * 10) / 10 })
  }
  return out
}

export const COUNTY_MAP = { towns: TOWNS, mountains: MOUNTAINS, rivers: RIVERS, roads: ROADS, passes: PASSES,
  frame: { lon: [111.9, 114.2], lat: [32.6, 34.4], km: [213, 200] }, note: '南阳郡北部—颍川郡' }

// ---------- 六角格（R-23-81）：郡图按真实地理铺六角格，一格约 3 公里 ----------
// 竖排「奇数列下移」布局：第 q 列、第 r 行的格心 x = R × 1.5 × q，y = R × √3 × (r + (q 奇 ? .5 : 0))
// 地形：p 平原 h 丘陵 m 山地 w 河 b 桥渡 r 大路 g 关隘 s 据点
const inPoly = (x, y, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c } return c }
const segDist = (x, y, [ax, ay], [bx, by]) => { const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L)); return Math.hypot(x - ax - t * dx, y - ay - t * dy) }
const lineDist = (x, y, pts) => { let d = 1e9; for (let k = 1; k < pts.length; k++) d = Math.min(d, segDist(x, y, pts[k - 1], pts[k])); return d }
export function hexGrid(R = 1.5) {
  const cols = Math.ceil(100 / (R * 1.5)) + 1, rows = Math.ceil(100 / (R * Math.sqrt(3))) + 1
  const cell = []
  for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) {
    const x = R * 1.5 * q, y = R * Math.sqrt(3) * (r + (q % 2 ? .5 : 0))
    let t = 'p'
    for (const m of MOUNTAINS) if (inPoly(x, y, m.poly)) t = m.kind === 'high' ? 'm' : 'h'
    const onRoad = ROADS.some(rd => lineDist(x, y, rd.pts) < R * .55)
    const onRiver = RIVERS.some(rv => lineDist(x, y, rv.pts) < R * .6)
    if (onRiver) t = onRoad ? 'b' : 'w'
    else if (onRoad) t = 'r'
    if (PASSES.some(p => Math.hypot(p.at[0] - x, p.at[1] - y) < R * .9)) t = 'g'
    cell.push(t)
  }
  return { R, cols, rows, t: cell.join('') }
}
COUNTY_MAP.hex = hexGrid()
