const buildings = {
  res_house: ['庭院民居', 288, 110, 2, 0, 2, [0, 5]],
  res_apartment: ['阶梯公寓', 360, 190, 1, 0, 4, [0, 5]],
  com_shop: ['街坊集市', 390, 24, 2, 0, 10, [1, 8]],
  com_office: ['光伏商务楼', 520, 35, 0, 2, 12, [1, 4, 8]],
  edu_school: ['职业技术学校', 430, 65, 2, 3, 4, [0, 2, 5]],
  edu_institute: ['工程研究所', 500, 40, 2, 6, 3, [2, 4]],
  edu_hospital: ['社区医疗中心', 480, 30, 4, 2, 2, [0, 4, 5]],
  ind_factory: ['农机装配厂', 550, 55, 0, 2, 11, [3, 8, 10, 11]],
  energy_station: ['配电站', 545, 10, 1, 5, 6, [3, 7, 8, 9, 10, 11]],
  farm_glass: ['育苗温室', 310, 30, 2, 1, 7, [6, 7, 12]],
  farm_solar: ['农光互补田', 420, 18, 1, 3, 8, [6, 7, 9, 12]]
}
export default Object.fromEntries(Object.entries(buildings).map(([key, values]) => {
  const [name, cost, pop, mood, cpu, cash, zones] = values
  const root = 'assets/qingyuan/' + key
  return [key, {name, cost, pop, mood, cpu, cash, zones, images: [root + '.webp', root + '_2.webp']}]
}))

// Source terrain uses an 80-unit square. Its north edge maps to row zero.
const grid = n => (n + 40) * 23 / 80
export function landscape(terrain, districts, blocks) {
  const world = n => n * 80 / 23 - 40
  const contains = ([l, t, r, b], x, y) => x >= l && x <= r && y >= t && y <= b
  const wet = (x, y) => terrain.water?.some(rect => contains(rect, world(x), world(y)))
  const field = (x, y) => districts.some(rect => contains(rect, world(x), world(y)))
  function tile(x, y) {
    if (wet(x, y)) return ['tile_water', false]
    const across = y % 4 === 3, along = x % 4 === 3
    if (across || along) return [across && along ? 'tile_cross' : 'tile_road', along && !across]
    return [field(x, y) ? 'tile_field' : 'tile_grass', false]
  }
  const decor = []
  const add = (x, y, key, w) => { if (!wet(x, y)) decor.push({x, y, key, w}) }
  for (const b of blocks) {
    if (wet(b.x, b.y)) continue
    add(b.x - 1.1, b.y + .9, 'prop_tree', 63)
    add(b.x + 1.15, b.y - .8, 'prop_lamp', 21)
    if (b.id % 2 === 0) add(b.x + 1.2, b.y + .7, 'prop_bench', 34)
    if (b.id % 4 === 0) add(b.x - .9, b.y - .8, 'prop_holo', 32)
  }
  for (const [x, y, radius] of terrain.hills || []) decor.push({x:grid(x), y:grid(y), key:'prop_hill', w:radius*27})
  // Each shuttle runs along one uninterrupted stretch of dry road.
  const routes = []
  for (let line = 3; line < 24; line += 4) {
    for (const vertical of [true, false]) {
      let start = 0
      for (let i = 0; i <= 24; i++) {
        if (i < 24 && !wet(vertical ? line : i, vertical ? i : line)) continue
        if (i - start >= 3) routes.push({line, vertical, start, length:i - start - 1})
        start = i + 1
      }
    }
  }
  const movingKeys = ['prop_person_1','prop_person_2','prop_person_3','prop_car']
  if (terrain.ships) movingKeys.push('prop_boat')
  if (terrain.drones) movingKeys.push('prop_drone','prop_tractor')
  function traffic(t) {
    const items = Array.from({length:34}, (_, i) => {
      const r = routes[(i * 7 + Math.floor(i / routes.length)) % routes.length]
      const vehicle = i % 4 === 0
      const key = vehicle ? (terrain.drones && i % 8 === 0 ? 'prop_tractor' : 'prop_car') : movingKeys[i % 3]
      const phase = (t * (vehicle ? .72 : .29) + i * 2.83) % (2 * r.length)
      const v = r.start + Math.abs(phase - r.length)
      return {x:r.vertical ? r.line : v, y:r.vertical ? v : r.line, key, w:vehicle ? 43 : 16}
    })
    if (terrain.ships) {
      const [l, top, r, b] = terrain.water[0].map(grid)
      for (let i = 0; i < terrain.ships; i++) {
        const p = (t * .012 + i / terrain.ships) % 1, lane = (i + 1) / (terrain.ships + 1)
        items.push({x:l+(r-l)*(r-l>b-top?p:lane),y:top+(b-top)*(r-l>b-top?lane:p),key:'prop_boat',w:72})
      }
    }
    for (let i = 0; i < (terrain.drones || 0); i++)
      items.push({x:2+(i%4)*5+Math.sin(t*.18+i)*1.5,y:2+Math.floor(i/4)*8+Math.cos(t*.18+i),key:'prop_drone',w:32})
    return items
  }
  return {tile, decor, movingKeys, traffic}
}
