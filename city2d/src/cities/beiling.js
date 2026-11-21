export const role = '丘陵城 · 核电与界河边城'
export const weather = '岭上小雪　−15°'
export const snowfall = true
export const panorama = 'assets/beigang/city_panorama.webp'
export const size = [24, 24]
export const camera = [18,10]
export const base = 'tile_snow'
export const zones = ["中部小镇","口岸集市","核安全监控区","核电能源区","界河口岸与军营","南岭农牧区","青原河岸农牧区"]
export const initial = { cash: 4800, cpu: 1280, mood: 78, pop: 2000000 }

// Rows run north to south. Each occupied cell records its district and building.
const layout = [
  [null,null,null,null,null,null],
  [[3,"energy_pylon"],[3,"lm_nuclear"],[2,"edu_datacenter"],[2,null],[4,"lm_watch"],null],
  [[3,null],[3,"energy_pylon"],[0,"res_house"],[0,"res_apartment_1"],[4,"edu_datacenter"],[6,"res_house"]],
  [[0,null],[0,null],[0,"res_apartment_1"],[1,null],[4,"res_house"],null],
  [[0,null],[0,"res_house"],[0,null],[1,"com_shop_1"],[1,null],[6,"res_house"]],
  [[5,"res_house"],null,[5,"res_house"],null,[5,"res_house"],null]
]
export const blocks = []
layout.forEach((row, j) => row.forEach((cell, i) => {
  if (!cell) return
  const [zone, type] = cell
  blocks.push({ id: blocks.length, x: 4 * i + 1.35, y: 4 * j + 1.35, zone, type, level: type ? 1 : 0 })
}))
blocks.push({id: blocks.length, x: 19.5, y: 11, zone: 4, type: 'lm_border', level: 1})
const water = (x, y) => x === 19 || x === 20

export function tile(x, y) {
  if (water(x, y)) return ['tile_water', false]
  if (y < 4 || x > 20 || y > 19) return [base, false]
  const vertical = x % 4 === 3, horizontal = y % 4 === 3
  if (vertical && horizontal) return ['tile_road_cross', false]
  if (vertical || horizontal) return ['tile_road', vertical]
  return [(x + y) % 7 === 0 ? 'tile_plaza' : base, false]
}

export const landmarks = {}
const landmarkNames = {
  "lm_nuclear": "北岭核电站",
  "lm_border": "界河口岸大桥",
  "lm_watch": "边境监测塔"
}
for (const [key, name] of Object.entries(landmarkNames)) {
  const path = 'assets/landmarks/beiling/' + key
  landmarks[key] = { name, cost: 800, pop: 30, mood: 2, cpu: 4, cash: 8, zones: [],
    images: [path + '.webp', path + '_2.webp'] }
}
export const labels = Object.keys(landmarks)
export const glows = ["lm_nuclear","lm_watch"]
export const widths = {"lm_nuclear":260,"lm_border":340,"lm_watch":175}

export const decor = []
for (const block of blocks) {
  const { x, y, id, type } = block
  if (type === 'lm_border') continue
  decor.push({ x: x - 1.1, y: y + 1, key: 'prop_pine', w: 60 },
    { x: x + 1.2, y: y - 1, key: 'prop_lamp', w: 20 })
  if (id % 2 === 0) decor.push({ x: x + 1.1, y: y + 1, key: 'prop_bench', w: 36 })
  if (id % 3 === 0) decor.push({ x: x - 1.1, y: y - 1, key: 'prop_holo', w: 30 })
}
for (const [x, y, w] of [[3, 2, 390], [8, 1, 330], [14, 2, 290], [0, 7, 240]]) {
  decor.push({ x, y, w, key: 'prop_hill' })
}
for (const [x, y] of [[4, 21], [12, 21], [18, 22], [22, 5], [22, 14], [22, 22]]) {
  decor.push({ x, y, w: 190, key: 'prop_farm' })
}
export const movingKeys = ['prop_robot', 'prop_car', 'prop_person_1', 'prop_person_2', 'prop_person_3', 'prop_drone']
export function traffic(t) {
  const items = []
  for (let i = 0; i < 34; i++) {
    const key = i % 6 === 0 ? 'prop_robot' : i % 4 === 0 ? 'prop_car' : 'prop_person_' + (1 + i % 3)
    const speed = key === 'prop_car' ? 0.8 : 0.32
    const step = (t * speed + i * 5.61) % 15
    const line = 3 + 4 * (i % 4)
    const x = i % 2 ? line : step
    const y = i % 2 ? 4 + step : 4 + line

    items.push({ x, y, key, w: key === 'prop_car' ? 42 : key === 'prop_robot' ? 31 : 15 })
  }
  items.push({ x: (t * 0.52) % 24, y: 15 + Math.sin(t * 0.2), key: 'prop_drone', w: 38 })

  return items
}

export const task = { type: 'energy_pylon', title: '增建核电外送输电站', upgrade: '升级一座现有输电站', rewardName: '外送电网拨款', cash: 300, cpu: 50 }
export const archive = [
  ["定位","丘陵城 · 核电与界河边城"],
  ["人口","基准人口 200 万。"],
  ["产业结构","核电 35%、丘陵农牧 25%、旅游 15%、边境贸易 25%。"],
  ["城市分区","中部小镇、口岸集市、核安全监控区、核电能源区、界河口岸与军营、南岭农牧区、青原河岸农牧区。"],
  ["供能","大型核电站向全国供电，取水和冷却依赖界河。"],
  ["城市科技","AI 持续监控核安全；口岸值班室接收监测塔和巡逻无人机的观测记录。"],
  ["居民生活","居民习惯小镇生活，民风保守。牧户和边贸商长期与对岸往来，却也最担心青原的取水动向。"],
  ["市长","白峻，退役军官，把口岸秩序和核电安全列在每天交班记录的首页。"],
  ["大事件","核电事故、界河大旱和边境摩擦都可能同时影响供电与通关。"],
  ["北岭核电站","两座冷却塔俯瞰界河，电站供给北港约三成电力。"],
  ["界河口岸大桥","货车过桥进入青原。界河争水时，桥头最先感受到通关压力。"],
  ["边境监测塔","塔上雷达连续观测河岸，无人机从塔边起降巡逻。"]
]
export const intel = [
  ["河情","口岸水尺和冷却取水口已完成例行读数。"],
  ["巡逻","监测塔已接回本轮河岸巡逻无人机。"],
  ["农牧","南岭牧户正把冬季饲料运到山脚。"]
]
export const messages = intel.map(([, report]) => report)
export const ai = { name: '枢衡', portrait: 'ai_shuheng', greeting: '口岸水尺和冷却取水口已完成例行读数。',
  advice: ['增建核电外送输电站，完工后领取外送电网拨款。', '大型核电站向全国供电，取水和冷却依赖界河。'] }
