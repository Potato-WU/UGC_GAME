import { sectors, streets, landscape, movement, monument } from '../catalog/chisha.js'

export const role = '稀土矿城 · 争议地区'
export const weather = '山口强风　18°'
export const zones = sectors
export const size = [24,24], camera = [10,3.6], base = 'tile_rock'
export const tile = landscape(base, [], new Set([]))
const district = streets([
  [[5, 'lm_wind'], [5, 'energy_grid'], [10, 'lm_pit'], [10], [11, 'lm_post'], [11, 'lm_radar']],
  [[5], [10], [10, 'ind_works'], [10, 'edu_lab'], [11], [11, 'edu_clinic']],
  [[10, 'ind_works'], [10], [7, 'lm_refining'], [7, 'ind_works'], [9, 'ind_depot'], [9]],
  [[10, 'edu_school'], [7], [7, 'edu_lab'], [9, 'ind_depot'], [9, 'ind_works'], [9]],
  [[0, 'res_house'], [0, 'res_flat'], [0], [0, 'com_shop'], [9, 'energy_grid'], [9, 'ind_depot']],
  [[0], [0, 'edu_clinic'], [0, 'res_flat'], [0], [0, 'res_house'], [5, 'energy_storage']]
])
export const blocks = district.blocks
export const decor = [...district.decor,
  {x:2, y:21, key:'prop_hill', w:182},
  {x:9, y:22, key:'prop_hill', w:150},
  {x:1, y:15, key:'prop_hill', w:156},
  {x:22, y:22, key:'prop_hill', w:137}]
export const {movingKeys, traffic} = movement(tile, true, 0)

export const landmarks = {
  lm_pit: monument('huiling', 'lm_pit', '灰岭露天矿坑'),
  lm_refining: monument('huiling', 'lm_refining', '稀土精炼厂', true),
  lm_post: monument('huiling', 'lm_post', '边境哨所'),
  lm_radar: monument('huiling', 'lm_radar', '军用监测雷达'),
  lm_wind: monument('huiling', 'lm_wind', '山口风电场', true)
}
export const labels = Object.keys(landmarks)
export const widths = {com_office:166, res_flat:180, lm_pit:250, lm_refining:250, lm_post:250, lm_radar:175, lm_wind:250}
export const glows = ['lm_radar']
export const initial = {cash:4800, cpu:1280, mood:76, pop:800000}
export const task = {type:'ind_works', title:'为矿区增设自动分选厂', upgrade:'扩建自动分选厂', cash:320, cpu:55, rewardName:'矿业技改金'}
export const archive = [
  ["定位","稀土矿城 · 争议地区"],
  ["人口","80 万"],
  ["产业结构","稀土开采 55%、稀土精炼 30%、军事与后勤 15%"],
  ["功能分区","露天矿坑（矿区）、稀土精炼厂（工业区）、矿工镇（居住区）、边境哨所与军营（军事区）、山口风电场（能源区）、矿石转运站（物流区）"],
  ["能源","山口风电场 + 柴油备用发电"],
  ["科技特色","无人驾驶重型矿车、AI 矿石分选、军用边境监测雷达"],
  ["人民","矿工与士兵，生活艰苦，小镇上只有一条主街"],
  ["市长","军方委派的军管专员哈约"],
  ["在大事件中","灰岭冲突的主战场；稀土与芯片断供时全世界的关注点"],
  ["赤沙","镜海西岸的资源出口国。国民议会推举首相，长老议会代表十二部族掌握土地与矿权。"],
  ["灰岭露天矿坑","世界最大的稀土矿之一，主权存在争议。"],
  ["稀土精炼厂","把矿石精炼成芯片与电机所需的稀土氧化物。"],
  ["边境哨所","面对青原岩阙的前沿哨所。"],
  ["军用监测雷达","监测边境另一侧的军事活动。"],
  ["山口风电场","山口常年大风，为矿区供电。"]
]
export const messages = ['转运站已点收首批矿石，分选线等候新班次。', '主街诊所开始给下夜班的矿工做粉尘随访。', '无人矿车正在露天坑与转运站之间交接矿样。']
export const intel = [['值班记录','无人矿车正在露天坑与转运站之间交接矿样。'], ['供能','山口风场优先供精炼炉，低风时段由备用柴油机接续。'], ['气象',weather]]
export const ai = {name:'深算', portrait:'ai_shensuan', greeting:'转运站已点收首批矿石，分选线等候新班次。', advice:['矿区和转运站都可建分选厂，让矿石在装车前完成分级。', '山口风场优先供精炼炉，低风时段由备用柴油机接续。']}
