import {landscape} from '../catalog/qingyuan.js'

export const role = "山城 · 地震带上的边城"
export const size = [24, 24], camera = [17,4], base = 'tile_grass'
export const weather = "山风　13°"
export const zones = []
zones[0] = '阶梯城区'
zones[1] = '山脚商业区'
zones[10] = '军工厂与军营'
zones[11] = '北侧矿场'
zones[6] = '山地农田'

const sites = [
  [1.35,1.35,10,"ind_factory"],
  [5.35,1.35,10,null],
  [9.35,1.35,0,null],
  [1.35,5.35,10,"ind_factory"],
  [5.35,5.35,10,"energy_station"],
  [9.35,5.35,0,"edu_hospital"],
  [13.35,5.35,0,null],
  [21.35,5.35,0,"edu_hospital"],
  [5.35,9.35,10,"energy_station"],
  [9.35,9.35,0,null],
  [13.35,9.35,0,"edu_hospital"],
  [17.35,9.35,0,"res_house"],
  [21.35,9.35,0,"res_apartment"],
  [1.35,13.35,10,null],
  [5.35,13.35,10,"energy_station"],
  [17.35,13.35,1,"com_shop"],
  [21.35,13.35,11,null],
  [5.35,17.35,10,"energy_station"],
  [9.35,17.35,1,"com_shop"],
  [13.35,17.35,1,null],
  [17.35,17.35,1,"com_shop"],
  [21.35,17.35,11,"ind_factory"],
  [1.35,21.35,10,null],
  [5.35,21.35,10,"energy_station"],
  [9.35,21.35,6,"farm_glass"],
  [13.35,21.35,6,"farm_solar"],
  [17.35,21.35,6,null],
  [21.35,21.35,11,"ind_factory"],
  [17.25,2.88,0,"lm_warning"],
  [11.5,14.95,1,"lm_gate"],
  [2.88,8.05,10,"lm_works"],
  [2.88,18.98,10,"lm_ridge"]
]
export const blocks = sites.map(([x, y, zone, type], id) => ({id, x, y, zone, type, level:type ? 1 : 0}))
const terrain = {"hills":[[10,-36,10,9],[32,-30,7,7]]}
const fields = [[-20,22,20,38]]
export const {tile, decor, movingKeys, traffic} = landscape(terrain, fields, blocks)

const icons = [
  ["lm_warning","地震预警塔"],
  ["lm_gate","山门古城门"],
  ["lm_works","岩阙军工厂"],
  ["lm_ridge","山地风电"]
]
export const landmarks = Object.fromEntries(icons.map(([key, name]) => {
  const path = 'assets/landmarks/yanque/' + key
  return [key, {name, cost:800, pop:40, mood:2, cpu:4, cash:8, zones:[], images:[path+'.webp', path+'_2.webp']}]
}))
export const labels = icons.map(([key]) => key)
export const widths = {"lm_warning":190}
export const glows = ['lm_warning']
export const initial = {cash:4800, cpu:1280, mood:74, pop:5000000}
export const task = {type:'edu_hospital', title:'建造一座社区医疗中心', upgrade:'升级一座社区医疗中心', cash:300, cpu:50, rewardName:'山城民生补助'}
export const messages = [
  "阶梯城区今日检查燃气切断阀，预警塔将播放测试音。",
  "山门早市开市，山地农户沿坡道运送鲜菜。",
  "山脊风速稳定，小水电机组承担夜间调峰。"
]
export const ai = {name:'织网', portrait:'ai_zhiwang', greeting:'岩阙民生观测站已接通。', advice:['山脊风速稳定，小水电机组承担夜间调峰。先建造社区医疗中心，完工后领取山城民生补助。','山地风电 + 小水电。']}
export const intel = [
  ["观测","阶梯城区今日检查燃气切断阀，预警塔将播放测试音。"],
  ["调度","山门早市开市，山地农户沿坡道运送鲜菜。"],
  ["社区","山脊风速稳定，小水电机组承担夜间调峰。"]
]
export const archive = [
  ["定位","山城 · 地震带上的边城"],
  ["人口","基准人口 500 万"],
  ["产业结构","矿业与建材 30% · 军工 20% · 山地农业 20% · 服务 30%"],
  ["城市分区","阶梯城区、山脚商业区、军工厂与军营、北侧矿场、山地农田"],
  ["供能","山地风电 + 小水电"],
  ["城市科技","AI 地震预警网（提前数十秒自动广播、停车、切断燃气）、抗震加固建筑、边境无人机基地"],
  ["居民生活","山里人刚硬、重乡土，对赤沙的灰岭争议态度强硬"],
  ["市长","郎峥，国防系统转任的地方官员"],
  ["重大事件","大地震的重灾区；灰岭冲突时的前线"],
  ["地震预警塔","AI 地震预警网的中枢，提前数十秒发出警报。"],
  ["山门古城门","岩阙的古城门，城市的象征。"],
  ["岩阙军工厂","面向灰岭方向的军工基地。"],
  ["山地风电","山脊上的风机。"]
]
