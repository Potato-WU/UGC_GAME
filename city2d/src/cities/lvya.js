import { sectors, streets, landscape, movement, monument } from '../catalog/chisha.js'

export const role = '绿洲农业城 · 沙漠里的粮仓'
export const weather = '晴燥　36°'
export const zones = sectors
export const size = [24,24], camera = [7.8,13.5], base = 'tile_sand'
export const tile = landscape(base, [[10,10,13,13]], new Set([12,13,18,24,25,26,30,31]))
const district = streets([
  [[0, 'res_house'], [0], [0, 'res_flat'], [0, 'edu_clinic'], [0], [14, 'lm_greenhouse']],
  [[0, 'edu_school'], [0, 'res_house'], [12, 'res_house'], [12], [14, 'lm_farm'], [14]],
  [[13, 'res_farm'], [13], null, null, [14, 'res_farm'], [14, 'edu_data']],
  [[13, 'res_farm'], [12, 'lm_water'], null, null, [14], [14, 'res_farm']],
  [[13], [13, 'res_farm'], [13, 'energy_grid'], [5, 'energy_storage'], [5], [5, 'energy_grid']],
  [[13, 'res_farm'], [13], [5, 'energy_grid'], [5, 'edu_data'], [5, 'energy_storage'], [5]]
])
export const blocks = district.blocks
export const decor = [...district.decor,
  {x:1, y:21, key:'prop_dune', w:140},
  {x:22, y:1, key:'prop_dune', w:136},
  {x:9, y:10, key:'prop_palm', w:62},
  {x:9, y:12, key:'prop_palm', w:62},
  {x:11, y:14, key:'prop_palm', w:62},
  {x:13, y:14, key:'prop_palm', w:62},
  {x:14, y:11, key:'prop_palm', w:62},
  {x:12, y:9, key:'prop_palm', w:62}]
export const {movingKeys, traffic} = movement(tile, false, 0)

export const landmarks = {
  lm_water: monument('lvya', 'lm_water', '大气取水塔'),
  lm_farm: monument('lvya', 'lm_farm', '沙漠垂直农场'),
  lm_greenhouse: monument('lvya', 'lm_greenhouse', '沙漠温室')
}
export const labels = Object.keys(landmarks)
export const widths = {com_office:166, res_flat:180, lm_water:175, lm_farm:175, lm_greenhouse:250}
export const glows = ['lm_water']
export const initial = {cash:4800, cpu:1280, mood:76, pop:1500000}
export const task = {type:'res_farm', title:'开设一座滴灌农庄', upgrade:'扩建现有滴灌农庄', cash:320, cpu:55, rewardName:'节水农补'}
export const archive = [
  ["定位","绿洲农业城 · 沙漠里的粮仓"],
  ["人口","150 万"],
  ["产业结构","绿洲农业 45%、温室与垂直农场 25%、食品加工 15%、服务 15%"],
  ["功能分区","绿洲水池与棕榈林（绿洲）、灌溉农田（农业区）、东侧温室群（温室区）、北侧居住区（居住区）、南侧光伏与水厂（能源区）"],
  ["能源","光伏 + 太阳能地下水泵"],
  ["科技特色","AI 滴灌系统、大气取水塔、沙漠温室垂直农场"],
  ["人民","世代农耕的家族，宗教保守派影响大；缺水是永久的话题"],
  ["市长","哈芙兹，绿洲大家族的女族长"],
  ["在大事件中","热浪、干旱、粮食危机时最先受冲击；缺水可能引发部族纷争"],
  ["赤沙","镜海西岸的资源出口国。国民议会推举首相，长老议会代表十二部族掌握土地与矿权。"],
  ["大气取水塔","从夜间空气中凝结水分，补充绿洲水源。"],
  ["沙漠垂直农场","封闭式多层种植塔，用水只有传统农业的一成。"],
  ["沙漠温室","AI 控温控湿的大型温室。"]
]
export const messages = ['昨夜集水已计入绿洲水账，田间滴头按户轮开。', '温室工人在日出前检查遮阳帘，避免幼苗中午失水。', '水池边的枣椰开始疏果，轮灌次序已贴上集市门廊。']
export const intel = [['值班记录','水池边的枣椰开始疏果，轮灌次序已贴上集市门廊。'], ['供能','白天用光伏驱动地下水泵，夜间取水塔的凝结水汇入绿洲池。'], ['气象',weather]]
export const ai = {name:'深算', portrait:'ai_shensuan', greeting:'昨夜集水已计入绿洲水账，田间滴头按户轮开。', advice:['农业区可建滴灌农庄，接上原有水管即可加入轮灌。', '白天用光伏驱动地下水泵，夜间取水塔的凝结水汇入绿洲池。']}
