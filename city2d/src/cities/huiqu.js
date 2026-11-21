export const role = '运河城 · 化工与新材料'
export const weather = '河面薄雾　−3°'
export const snowfall = true
export const panorama = 'assets/beigang/city_panorama.webp'
export const size = [24, 24]
export const camera = [10,12]
export const base = 'tile_snow'
export const zones = ["运河北老城","老城商业街","新材料研发区","运河南化工园","西端绿氢能源区"]
export const initial = { cash: 4800, cpu: 1280, mood: 78, pop: 4000000 }

// Rows run north to south. Each occupied cell records its district and building.
const layout = [
  [[0,"res_house"],[0,"res_apartment_1"],[0,null],[0,"res_house"],[0,null],[0,"res_house"]],
  [[0,"res_apartment_1"],[0,"res_house"],[0,null],[1,"com_shop_1"],[1,null],[1,"com_office"]],
  [[1,"com_shop_1"],[1,null],[1,"com_shop_1"],[1,"com_shop_1"],[1,"com_shop_1"],[1,"com_office"]],
  [[4,"lm_hydrogen"],[4,"energy_pylon"],[3,"ind_factory"],[3,"lm_tanks"],[2,"lm_lab"],[2,"edu_institute"]],
  [[4,"energy_pylon"],[4,"energy_pylon"],[3,null],[3,"ind_factory"],[2,null],[2,"edu_datacenter"]],
  [[3,"ind_factory"],[3,null],[3,"ind_factory"],[3,"energy_pylon"],[2,"edu_institute"],[2,null]]
]
export const blocks = []
layout.forEach((row, j) => row.forEach((cell, i) => {
  if (!cell) return
  const [zone, type] = cell
  blocks.push({ id: blocks.length, x: 4 * i + 1.35, y: 4 * j + 1.35, zone, type, level: type ? 1 : 0 })
}))
blocks.push({id: blocks.length, x: 11, y: 11.5, zone: 1, type: 'lm_bridge', level: 1})
const water = (x, y) => y === 11 || y === 12

export function tile(x, y) {
  if (water(x, y)) return ['tile_water', false]

  const vertical = x % 4 === 3, horizontal = y % 4 === 3
  if (vertical && horizontal) return ['tile_road_cross', false]
  if (vertical || horizontal) return ['tile_road', vertical]
  return [(x + y) % 7 === 0 ? 'tile_plaza' : base, false]
}

export const landmarks = {}
const landmarkNames = {
  "lm_bridge": "运河大桥",
  "lm_tanks": "化工储罐群",
  "lm_hydrogen": "绿氢工厂",
  "lm_lab": "AI分子实验室"
}
for (const [key, name] of Object.entries(landmarkNames)) {
  const path = 'assets/landmarks/huiqu/' + key
  landmarks[key] = { name, cost: 800, pop: 30, mood: 2, cpu: 4, cash: 8, zones: [],
    images: [path + '.webp', path + '_2.webp'] }
}
export const labels = Object.keys(landmarks)
export const glows = ["lm_tanks","lm_hydrogen","lm_lab"]
export const widths = {"lm_bridge":340,"lm_tanks":260,"lm_hydrogen":260,"lm_lab":260}

export const decor = []
for (const block of blocks) {
  const { x, y, id, type } = block
  if (type === 'lm_bridge') continue
  decor.push({ x: x - 1.1, y: y + 1, key: 'prop_pine', w: 60 },
    { x: x + 1.2, y: y - 1, key: 'prop_lamp', w: 20 })
  if (id % 2 === 0) decor.push({ x: x + 1.1, y: y + 1, key: 'prop_bench', w: 36 })
  if (id % 3 === 0) decor.push({ x: x - 1.1, y: y - 1, key: 'prop_holo', w: 30 })
}

export const movingKeys = ['prop_robot', 'prop_car', 'prop_person_1', 'prop_person_2', 'prop_person_3', 'prop_drone', 'prop_barge']
export function traffic(t) {
  const items = []
  for (let i = 0; i < 34; i++) {
    const key = i % 6 === 0 ? 'prop_robot' : i % 4 === 0 ? 'prop_car' : 'prop_person_' + (1 + i % 3)
    const speed = key === 'prop_car' ? 0.8 : 0.32
    const step = (t * speed + i * 5.61) % 23
    const line = 3 + 4 * (i % 5)
    const x = i % 2 ? line : step
    const y = i % 2 ? step : line
    if (water(x, Math.floor(y)) && x !== 11) continue
    items.push({ x, y, key, w: key === 'prop_car' ? 42 : key === 'prop_robot' ? 31 : 15 })
  }
  items.push({ x: (t * 0.52) % 24, y: 7 + Math.sin(t * 0.2), key: 'prop_drone', w: 38 })
  for (let i = 0; i < 3; i++) {
    const step = (t * (0.18 + i * 0.02) + i * 8) % 24
    items.push({ x: i % 2 ? 23 - step : step, y: 11.1 + i * 0.43, key: 'prop_barge', w: 62 })
  }
  return items
}

export const task = { type: 'com_shop_1', title: '在老城商业街建造临街商铺', upgrade: '升级一家老城商铺', rewardName: '沿河街区补助', cash: 300, cpu: 50 }
export const archive = [
  ["定位","运河城 · 化工与新材料"],
  ["人口","基准人口 400 万。"],
  ["产业结构","化工与新材料 45%、内河航运 20%、食品加工 15%、服务 20%。"],
  ["城市分区","运河北老城、老城商业街、新材料研发区、运河南化工园、西端绿氢能源区。"],
  ["供能","西端工厂以电解水制绿氢。氢燃料电站兼顾园区用电，危机期间绿氢可替代部分进口天然气。"],
  ["城市科技","无人驳船沿运河交接原料。分子实验室把设计方案直接发送给自动化合成线。"],
  ["居民生活","老城住户世代临水，格外关注排放和饮水。北港最活跃的绿色运动在桥头定期公布水样。"],
  ["市长","程绒，化学家，出身绿色运动，任内推动园区公开排放记录。"],
  ["大事件","工业事故可能沿水道影响两岸。能源紧张时，分配给制氢与居民用电的份额需要协调。"],
  ["运河大桥","驳船从桥下经过，桥面连接北岸老城和南岸化工园。"],
  ["化工储罐群","原料罐与成品罐集中于南岸，是全城事故风险最高的区域。"],
  ["绿氢工厂","电解水生产的氢气分流至化工原料管线与氢燃料电站。"],
  ["AI分子实验室","AI 提出材料分子结构，自动化合成线昼夜验证样品。"]
]
export const intel = [
  ["航道","三艘无人驳船分向通行，桥下保持净空。"],
  ["水质","老城采样点已登记本班水样。"],
  ["绿氢","西端电解槽正在向南岸供氢。"]
]
export const messages = intel.map(([, report]) => report)
export const ai = { name: '枢衡', portrait: 'ai_shuheng', greeting: '三艘无人驳船分向通行，桥下保持净空。',
  advice: ['在老城商业街建造临街商铺，完工后领取沿河街区补助。', '西端工厂以电解水制绿氢。氢燃料电站兼顾园区用电，危机期间绿氢可替代部分进口天然气。'] }
