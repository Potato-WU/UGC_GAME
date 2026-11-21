import { sectors, streets, landscape, movement, monument } from '../catalog/chisha.js'

export const role = '油田城 · 能源命脉'
export const weather = '浮尘　41°'
export const zones = sectors
export const size = [24,24], camera = [10,8.4], base = 'tile_sand'
export const tile = landscape(base, [], new Set([]))
const district = streets([
  [[6, 'ind_pump'], [6, 'lm_well'], [6], [6, 'ind_pump'], [7, 'lm_refinery'], [7]],
  [[6], [6, 'ind_pump'], [6, 'edu_school'], [6], [7, 'lm_capture'], [7, 'ind_works']],
  [[6, 'ind_pump'], [6], [6, 'lm_pipeline'], [7, 'ind_depot'], [7], [7, 'ind_works']],
  [[6, 'energy_storage'], [0, 'res_house'], [0, 'res_flat'], [0, 'edu_clinic'], [5, 'lm_heliostat'], [5]],
  [[0], [0, 'res_flat'], [0, 'com_shop'], [0, 'res_house'], [5, 'energy_storage'], [5, 'energy_grid']],
  [[0, 'res_house'], [0], [0, 'res_flat'], [0], [5, 'energy_grid'], [5, 'energy_storage']]
])
export const blocks = district.blocks
export const decor = [...district.decor,
  {x:2, y:21, key:'prop_dune', w:144},
  {x:22, y:21, key:'prop_dune', w:120},
  {x:1, y:15, key:'prop_dune', w:118}]
export const {movingKeys, traffic} = movement(tile, true, 0)

export const landmarks = {
  lm_well: monument('heiquan', 'lm_well', '黑泉一号井'),
  lm_refinery: monument('heiquan', 'lm_refinery', '黑泉炼油厂', true),
  lm_capture: monument('heiquan', 'lm_capture', '碳捕集塔'),
  lm_heliostat: monument('heiquan', 'lm_heliostat', '光热电站', true),
  lm_pipeline: monument('heiquan', 'lm_pipeline', '输油干线')
}
export const labels = Object.keys(landmarks)
export const widths = {com_office:166, res_flat:180, lm_well:250, lm_refinery:250, lm_capture:250, lm_heliostat:250, lm_pipeline:250}
export const glows = ['lm_heliostat']
export const initial = {cash:4800, cpu:1280, mood:76, pop:2000000}
export const task = {type:'energy_storage', title:'为光热站增设储能站', upgrade:'扩建现有储能站', cash:320, cpu:55, rewardName:'稳供补助'}
export const archive = [
  ["定位","油田城 · 能源命脉"],
  ["人口","200 万"],
  ["产业结构","石油天然气开采 60%、炼化 25%、服务 15%"],
  ["功能分区","北部油田（资源区）、西部油田（资源区）、东部炼油与碳捕集（工业区）、工人营地与小城（居住区）、光热电站（能源区）"],
  ["能源","伴生气发电 + 光热电站"],
  ["科技特色","AI 地质勘探与自动钻井、无人巡检无人机、碳捕集与封存塔"],
  ["人民","来自各部族的油田工人，收入高但离家远；营地里年轻男性多"],
  ["市长","穆萨，国家资源公司前工程总监"],
  ["在大事件中","能源危机时全世界的焦点；出口禁令从这里关上阀门"],
  ["赤沙","镜海西岸的资源出口国。国民议会推举首相，长老议会代表十二部族掌握土地与矿权。"],
  ["黑泉一号井","赤沙第一口油井，至今仍在出油。"],
  ["黑泉炼油厂","炼化原油，火炬昼夜燃烧。"],
  ["碳捕集塔","把炼化产生的二氧化碳捕集并注回地下。"],
  ["光热电站","定日镜阵把阳光聚到集热塔，夜间也能发电。"],
  ["输油干线","通往西帆港的输油管线与泵站。"]
]
export const messages = ['一号井交班完毕，东厂已开始记录本班封存量。', '营地食堂延后收餐，等待西部井场的末班车。', '无人机已沿输油干线完成巡检，泵站交回调度。']
export const intel = [['值班记录','无人机已沿输油干线完成巡检，泵站交回调度。'], ['供能','伴生气承担基荷，定日镜收拢前先把热量存入熔盐罐。'], ['气象',weather]]
export const ai = {name:'深算', portrait:'ai_shensuan', greeting:'一号井交班完毕，东厂已开始记录本班封存量。', advice:['在能源区增设储能站，给晚班的泵站留出调度余量。', '伴生气承担基荷，定日镜收拢前先把热量存入熔盐罐。']}
