export const role = '重工业 · 熄灯工厂之城'
export const weather = '阴有小雪　−10°'
export const snowfall = true
export const panorama = 'assets/beigang/city_panorama.webp'
export const size = [24, 24]
export const camera = [10,10]
export const base = 'tile_snow'
export const zones = ["工人居住区","铁路货场与仓储","机器人研发园","熄灯工厂群","西侧能源区"]
export const initial = { cash: 4800, cpu: 1280, mood: 78, pop: 7000000 }

// Rows run north to south. Each occupied cell records its district and building.
const layout = [
  [[4,"lm_peaker"],[4,"energy_pylon"],[2,"edu_institute"],[2,null],[2,"edu_datacenter"],[2,"lm_robotics"]],
  [[4,"lm_battery"],[4,"energy_pylon"],[2,null],[2,"edu_institute"],[1,"lm_freight"],[1,"com_office"]],
  [[4,"energy_pylon"],[3,"ind_factory"],[3,"lm_dark"],[3,"lm_arm"],[1,null],[1,"com_shop_1"]],
  [[3,null],[3,"ind_factory"],[3,"ind_factory"],[3,null],[1,"com_office"],[1,null]],
  [[0,"res_house"],[0,null],[0,"res_apartment_1"],[0,"res_house"],[0,null],[0,"res_apartment_1"]],
  [[0,"res_apartment_1"],[0,"res_house"],[0,null],[0,"res_house"],[0,"res_apartment_1"],[0,"res_house"]]
]
export const blocks = []
layout.forEach((row, j) => row.forEach((cell, i) => {
  if (!cell) return
  const [zone, type] = cell
  blocks.push({ id: blocks.length, x: 4 * i + 1.35, y: 4 * j + 1.35, zone, type, level: type ? 1 : 0 })
}))

export function tile(x, y) {
  const vertical = x % 4 === 3, horizontal = y % 4 === 3
  if (vertical && horizontal) return ['tile_road_cross', false]
  if (vertical || horizontal) return ['tile_road', vertical]
  return [(x + y) % 7 === 0 ? 'tile_plaza' : base, false]
}

export const landmarks = {}
const landmarkNames = {
  "lm_dark": "一号熄灯工厂",
  "lm_arm": "巨型机械臂雕塑",
  "lm_robotics": "机器人研发中心",
  "lm_freight": "钢谷货运站",
  "lm_peaker": "燃气调峰电厂",
  "lm_battery": "电池储能站"
}
for (const [key, name] of Object.entries(landmarkNames)) {
  const path = 'assets/landmarks/ganggu/' + key
  landmarks[key] = { name, cost: 800, pop: 30, mood: 2, cpu: 4, cash: 8, zones: [],
    images: [path + '.webp', path + '_2.webp'] }
}
export const labels = Object.keys(landmarks)
export const glows = ["lm_dark","lm_robotics","lm_freight","lm_peaker","lm_battery"]
export const widths = {"lm_dark":260,"lm_arm":175,"lm_robotics":260,"lm_freight":260,"lm_peaker":260,"lm_battery":260}

export const decor = []
for (const block of blocks) {
  const { x, y, id } = block

  decor.push({ x: x - 1.1, y: y + 1, key: 'prop_pine', w: 60 },
    { x: x + 1.2, y: y - 1, key: 'prop_lamp', w: 20 })
  if (id % 2 === 0) decor.push({ x: x + 1.1, y: y + 1, key: 'prop_bench', w: 36 })
  if (id % 3 === 0) decor.push({ x: x - 1.1, y: y - 1, key: 'prop_holo', w: 30 })
}

export const movingKeys = ['prop_robot', 'prop_car', 'prop_person_1', 'prop_person_2', 'prop_person_3', 'prop_drone']
export function traffic(t) {
  const items = []
  for (let i = 0; i < 34; i++) {
    const key = i % 6 === 0 ? 'prop_robot' : i % 4 === 0 ? 'prop_car' : 'prop_person_' + (1 + i % 3)
    const speed = key === 'prop_car' ? 0.8 : 0.32
    const step = (t * speed + i * 5.61) % 23
    const line = 3 + 4 * (i % 5)
    const x = i % 2 ? line : step
    const y = i % 2 ? step : line

    items.push({ x, y, key, w: key === 'prop_car' ? 42 : key === 'prop_robot' ? 31 : 15 })
  }
  items.push({ x: (t * 0.52) % 24, y: 19 + Math.sin(t * 0.2), key: 'prop_drone', w: 38 })

  return items
}

export const task = { type: 'edu_institute', title: '建设协作机器人研究院', upgrade: '升级研发园的一座研究院', rewardName: '运维培训经费', cash: 300, cpu: 50 }
export const archive = [
  ["定位","重工业 · 熄灯工厂之城"],
  ["人口","基准人口 700 万。"],
  ["产业结构","机械与汽车制造 50%、工业机器人 20%、物流 15%、服务 15%。"],
  ["城市分区","工人居住区、铁路货场与仓储、机器人研发园、熄灯工厂群、西侧能源区。"],
  ["供能","全国产线用电量以钢谷为首。电池阵列平滑负荷，燃气电厂补足尖峰。"],
  ["城市科技","整车产线由机械臂和 AI 调度，厂顶蓝色灯带显示实时负荷。"],
  ["居民生活","许多家庭三代都在车间。年轻人转入机器人运维，中年工人更关心下一轮改造后的饭碗。"],
  ["市长","贺启山，从工会走上市政岗位，要求新自动化产线同时提交转岗方案。"],
  ["大事件","停产潮会迅速传到零部件厂。失业潮、大罢工与新卢德运动都可能从这里扩散。"],
  ["一号熄灯工厂","整车装配线关闭室内照明，机械臂按 AI 排产表连续作业。"],
  ["巨型机械臂雕塑","老工人把退役产线的重型机械臂装上基座，留下第一代车间的印记。"],
  ["机器人研发中心","研发人员在示范车间测试下一代工业机器人与协作机器人。"],
  ["钢谷货运站","北锚磁悬浮货线和内陆铁路在此交接车厢与货单。"],
  ["燃气调峰电厂","高峰时增发电力，气源依靠北锚进口。"],
  ["电池储能站","成排电池柜在低谷充电，换班启线时向工厂送电。"]
]
export const intel = [
  ["排产","一号厂已切换夜班，蓝色负荷灯带保持常亮。"],
  ["供电","储能站在换班前预留了放电容量。"],
  ["劳资","工会正在核对转岗培训名单。"]
]
export const messages = intel.map(([, report]) => report)
export const ai = { name: '枢衡', portrait: 'ai_shuheng', greeting: '一号厂已切换夜班，蓝色负荷灯带保持常亮。',
  advice: ['建设协作机器人研究院，完工后领取运维培训经费。', '全国产线用电量以钢谷为首。电池阵列平滑负荷，燃气电厂补足尖峰。'] }
