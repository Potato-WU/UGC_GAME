import {landscape} from '../catalog/qingyuan.js'

export const role = "粮仓平原 · 青原的饭碗"
export const size = [24, 24], camera = [12,13], base = 'tile_grass'
export const weather = "晴　26°"
export const zones = []
zones[6] = '西北农田'
zones[7] = '东北农光互补田'
zones[12] = '西南农田'
zones[8] = '国家粮食储备库'
zones[2] = '垂直农场与农科院'
zones[0] = '县城'

const sites = [
  [1.35,1.35,6,null],
  [5.35,1.35,6,"farm_solar"],
  [9.35,1.35,6,"farm_glass"],
  [13.35,1.35,7,null],
  [17.35,1.35,7,"farm_solar"],
  [21.35,1.35,7,"farm_glass"],
  [1.35,5.35,6,"farm_glass"],
  [5.35,5.35,6,null],
  [9.35,5.35,6,"farm_glass"],
  [13.35,5.35,7,"farm_glass"],
  [17.35,5.35,7,"farm_solar"],
  [21.35,5.35,7,null],
  [1.35,9.35,6,"farm_glass"],
  [5.35,9.35,6,"farm_solar"],
  [9.35,9.35,6,"farm_glass"],
  [13.35,9.35,8,null],
  [17.35,9.35,7,"farm_solar"],
  [21.35,9.35,7,"farm_glass"],
  [1.35,13.35,12,"farm_glass"],
  [5.35,13.35,12,null],
  [9.35,13.35,8,"ind_factory"],
  [17.35,13.35,2,"edu_school"],
  [21.35,13.35,2,"edu_institute"],
  [1.35,17.35,12,null],
  [5.35,17.35,12,"farm_solar"],
  [9.35,17.35,12,"farm_glass"],
  [13.35,17.35,2,null],
  [1.35,21.35,12,"farm_glass"],
  [5.35,21.35,12,"farm_solar"],
  [9.35,21.35,12,"farm_glass"],
  [13.35,21.35,0,null],
  [17.35,21.35,0,"edu_school"],
  [21.35,21.35,0,"edu_hospital"],
  [11.5,11.5,8,"lm_grain"],
  [16.1,15.81,2,"lm_vertical"],
  [20.13,15.81,2,"lm_academy"]
]
export const blocks = sites.map(([x, y, zone, type], id) => ({id, x, y, zone, type, level:type ? 1 : 0}))
const terrain = {"drones":12}
const fields = [[-38,-38,-8,-8],[8,-38,38,-8],[-38,8,-8,38]]
export const {tile, decor, movingKeys, traffic} = landscape(terrain, fields, blocks)

const icons = [
  ["lm_grain","国家粮食储备库"],
  ["lm_vertical","垂直农场塔"],
  ["lm_academy","农科院"]
]
export const landmarks = Object.fromEntries(icons.map(([key, name]) => {
  const path = 'assets/landmarks/pinghe/' + key
  return [key, {name, cost:800, pop:40, mood:2, cpu:4, cash:8, zones:[], images:[path+'.webp', path+'_2.webp']}]
}))
export const labels = icons.map(([key]) => key)
export const widths = {"lm_vertical":210}
export const glows = ['lm_vertical']
export const initial = {cash:4800, cpu:1280, mood:82, pop:6000000}
export const task = {type:'farm_solar', title:'建造一座农光互补田', upgrade:'升级一座农光互补田', cash:300, cpu:50, rewardName:'春耕补助'}
export const messages = [
  "西北田块进入返青期，无人农机沿田埂分组作业。",
  "国家粮库开始轮换旧粮，新粮入仓前须复核含水率。",
  "农科院正在比对东西田块的灌水记录。"
]
export const ai = {name:'织网', portrait:'ai_zhiwang', greeting:'平禾民生观测站已接通。', advice:['农科院正在比对东西田块的灌水记录。先建造农光互补田，完工后领取春耕补助。','农光互补（农田上方架设光伏板）+ 生物质发电。']}
export const intel = [
  ["观测","西北田块进入返青期，无人农机沿田埂分组作业。"],
  ["调度","国家粮库开始轮换旧粮，新粮入仓前须复核含水率。"],
  ["社区","农科院正在比对东西田块的灌水记录。"]
]
export const archive = [
  ["定位","粮仓平原 · 青原的饭碗"],
  ["人口","基准人口 600 万"],
  ["产业结构","粮食与农业 55% · 农产品加工 20% · 农业科技 10% · 服务 15%"],
  ["城市分区","西北农田、东北农光互补田、西南农田、国家粮食储备库、垂直农场与农科院、县城"],
  ["供能","农光互补（农田上方架设光伏板）+ 生物质发电"],
  ["城市科技","无人农机编队、植保无人机、AI 气象与作物模型、垂直农场塔"],
  ["居民生活","农民与农业技术员；无人农机让年轻人流向城市，村里老人多"],
  ["市长","田秀英，农村代表出身"],
  ["重大事件","粮食危机时是世界的筹码；洪水、干旱、无夏之年时最先受冲击"],
  ["国家粮食储备库","青原粮食储备局的核心粮库。"],
  ["垂直农场塔","多层种植塔，全年稳定产出蔬菜。"],
  ["农科院","培育抗旱抗涝作物，训练 AI 作物模型。"]
]
