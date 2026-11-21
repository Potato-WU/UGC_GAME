export const role = '港口 · 能源入口'
export const weather = '海风夹雪　−6°'
export const snowfall = true
export const panorama = 'assets/beigang/city_panorama.webp'
export const size = [24, 24]
export const camera = [10,16]
export const base = 'tile_snow'
export const zones = ["北岸船员社区","港口商业街","港务调度区","西岸造船工业区","集装箱与油气码头","东侧战略储备区"]
export const initial = { cash: 4800, cpu: 1280, mood: 78, pop: 5000000 }

// Rows run north to south. Each occupied cell records its district and building.
const layout = [
  [[0,"res_apartment_1"],[0,null],[0,"res_house"],[0,"res_apartment_1"],[0,null],[0,"res_house"]],
  [[0,"res_house"],[0,null],[1,"com_shop_1"],[1,null],[1,"com_shop_1"],[1,"com_office"]],
  [[3,"ind_factory"],[3,null],[1,null],[1,"com_shop_1"],[5,"energy_pylon"],[5,"lm_reserve"]],
  [[3,"ind_factory"],[3,"ind_factory"],[2,"edu_datacenter"],[1,"com_shop_1"],[5,"energy_pylon"],[5,"energy_pylon"]],
  [[3,null],[3,"lm_shipyard"],[4,"lm_lng"],[2,null],[4,"lm_crane"],[4,"energy_pylon"]],
  [null,null,null,[4,"lm_wind"],null,null]
]
export const blocks = []
layout.forEach((row, j) => row.forEach((cell, i) => {
  if (!cell) return
  const [zone, type] = cell
  blocks.push({ id: blocks.length, x: 4 * i + 1.35, y: 4 * j + 1.35, zone, type, level: type ? 1 : 0 })
}))

const water = (x, y) => y >= 19

export function tile(x, y) {
  if (water(x, y)) return ['tile_water', false]

  const vertical = x % 4 === 3, horizontal = y % 4 === 3
  if (vertical && horizontal) return ['tile_road_cross', false]
  if (vertical || horizontal) return ['tile_road', vertical]
  return [(x + y) % 7 === 0 ? 'tile_plaza' : base, false]
}

export const landmarks = {}
const landmarkNames = {
  "lm_lng": "能源码头（LNG",
  "lm_reserve": "战略储备罐群",
  "lm_crane": "无人岸桥",
  "lm_wind": "海上风电场",
  "lm_shipyard": "北锚造船厂"
}
for (const [key, name] of Object.entries(landmarkNames)) {
  const path = 'assets/landmarks/beimao/' + key
  landmarks[key] = { name, cost: 800, pop: 30, mood: 2, cpu: 4, cash: 8, zones: [],
    images: [path + '.webp', path + '_2.webp'] }
}
export const labels = Object.keys(landmarks)
export const glows = ["lm_lng","lm_crane"]
export const widths = {"lm_lng":260,"lm_reserve":260,"lm_crane":260,"lm_wind":260,"lm_shipyard":260}

export const decor = []
for (const block of blocks) {
  const { x, y, id, type } = block
  if (type === 'lm_wind') continue
  decor.push({ x: x - 1.1, y: y + 1, key: 'prop_pine', w: 60 },
    { x: x + 1.2, y: y - 1, key: 'prop_lamp', w: 20 })
  if (id % 2 === 0) decor.push({ x: x + 1.1, y: y + 1, key: 'prop_bench', w: 36 })
  if (id % 3 === 0) decor.push({ x: x - 1.1, y: y - 1, key: 'prop_holo', w: 30 })
}

export const movingKeys = ['prop_robot', 'prop_car', 'prop_person_1', 'prop_person_2', 'prop_person_3', 'prop_drone', 'prop_ship', 'prop_barge']
export function traffic(t) {
  const items = []
  for (let i = 0; i < 34; i++) {
    const key = i % 6 === 0 ? 'prop_robot' : i % 4 === 0 ? 'prop_car' : 'prop_person_' + (1 + i % 3)
    const speed = key === 'prop_car' ? 0.8 : 0.32
    const step = (t * speed + i * 5.61) % 18
    const line = 3 + 4 * (i % 4)
    const x = i % 2 ? line : step
    const y = i % 2 ? step : line

    items.push({ x, y, key, w: key === 'prop_car' ? 42 : key === 'prop_robot' ? 31 : 15 })
  }
  items.push({ x: (t * 0.52) % 24, y: 18 + Math.sin(t * 0.2), key: 'prop_drone', w: 38 })
  for (let i = 0; i < 5; i++) {
    const step = (t * (0.18 + i * 0.02) + i * 4.8) % 24
    items.push({ x: i % 2 ? 23 - step : step, y: 19.6 + i * 0.82, key: i % 2 ? 'prop_barge' : 'prop_ship', w: 75 })
  }
  return items
}

export const task = { type: 'res_apartment_1', title: '为轮班船员建造公寓', upgrade: '升级船员社区的一座公寓', rewardName: '船员安居补助', cash: 300, cpu: 50 }
export const archive = [
  ["定位","港口 · 能源入口"],
  ["人口","基准人口 500 万。"],
  ["产业结构","港口物流 40%、能源储运 25%、造船 15%、商业 20%。"],
  ["城市分区","北岸船员社区、港口商业街、港务调度区、西岸造船工业区、集装箱与油气码头、东侧战略储备区。"],
  ["供能","进口 LNG 在南岸接收，近海风电承担港区部分日常负荷。"],
  ["城市科技","岸桥将集装箱交给自动导引车，磁悬浮货运线从堆场直达钢谷。"],
  ["居民生活","船员家庭和码头工人聚居北岸。轮班减少后，老装卸工要求在工会协议里写明转岗名额。"],
  ["市长","戴荆，前港务局长。重视船期和吞吐量，在用工谈判中常与工会起冲突。"],
  ["大事件","能源危机和海峡堵塞首先反映在靠泊表上；储备罐的库存决定全国还能撑多久。"],
  ["能源码头（LNG","接收站） 全国进口能源在此卸船，液化天然气经低温管道送入球罐。"],
  ["战略储备罐群","海峡断航时，东侧罐群的储量可支撑全国约一个半季度。"],
  ["无人岸桥","岸桥和导引车按同一份舱单协作，港区全天候无人装卸。"],
  ["海上风电场","近海风机经海底电缆向港区供电。"],
  ["北锚造船厂","西岸船坞建造能源运输船和无人货船。"]
]
export const intel = [
  ["靠泊","五艘货船分航道进出港，靠岸船优先卸载能源。"],
  ["联运","钢谷班列正在等待岸桥交接舱单。"],
  ["用工","工会要求增设无人码头运维岗位。"]
]
export const messages = intel.map(([, report]) => report)
export const ai = { name: '枢衡', portrait: 'ai_shuheng', greeting: '五艘货船分航道进出港，靠岸船优先卸载能源。',
  advice: ['为轮班船员建造公寓，完工后领取船员安居补助。', '进口 LNG 在南岸接收，近海风电承担港区部分日常负荷。'] }
