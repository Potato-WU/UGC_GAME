import {landscape} from '../catalog/qingyuan.js'

export const role = "大坝城 · 界河上游的水闸"
export const size = [24, 24], camera = [11,9], base = 'tile_grass'
export const weather = "谷雾　16°"
export const zones = []
zones[0] = '坝下小城'
zones[6] = '下游河谷农田'
zones[12] = '东岸农田'
zones[9] = '水电站厂房'

const sites = [
  [1.35,13.35,6,null],
  [5.35,13.35,6,"farm_glass"],
  [9.35,13.35,6,null],
  [13.35,13.35,0,"res_apartment"],
  [21.35,13.35,0,null],
  [5.35,17.35,6,"farm_solar"],
  [9.35,17.35,6,null],
  [13.35,17.35,0,"edu_hospital"],
  [17.35,17.35,0,null],
  [21.35,17.35,0,null],
  [1.35,21.35,6,"farm_glass"],
  [5.35,21.35,6,null],
  [9.35,21.35,6,"farm_glass"],
  [13.35,21.35,12,null],
  [17.35,21.35,12,"farm_glass"],
  [21.35,21.35,12,null],
  [11.5,8.05,9,"lm_dam"],
  [6.9,10.64,9,"lm_turbine"],
  [20.13,10.35,0,"lm_pumped"],
  [17.25,11.5,0,"lm_pylon"]
]
export const blocks = sites.map(([x, y, zone, type], id) => ({id, x, y, zone, type, level:type ? 1 : 0}))
const terrain = {"water":[[-40,-40,40,-15],[-4,-9,4,40]],"hills":[[-34,-6,7,9],[34,-6,7,9],[-36,18,5,6]]}
const fields = [[-30,6,-8,38],[8,28,38,38]]
export const {tile, decor, movingKeys, traffic} = landscape(terrain, fields, blocks)

const icons = [
  ["lm_dam","云峡大坝"],
  ["lm_turbine","水电站厂房"],
  ["lm_pumped","抽水蓄能站"],
  ["lm_pylon","特高压铁塔"]
]
export const landmarks = Object.fromEntries(icons.map(([key, name]) => {
  const path = 'assets/landmarks/yunxia/' + key
  return [key, {name, cost:800, pop:40, mood:2, cpu:4, cash:8, zones:[], images:[path+'.webp', path+'_2.webp']}]
}))
export const labels = icons.map(([key]) => key)
export const widths = {"lm_dam":350,"lm_pylon":178}
export const glows = ['lm_turbine']
export const initial = {cash:4800, cpu:1280, mood:79, pop:3000000}
export const task = {type:'farm_glass', title:'建造一座育苗温室', upgrade:'升级一座育苗温室', cash:300, cpu:50, rewardName:'河谷育苗补助'}
export const messages = [
  "上游雨量站已回传数据，坝下居民可查询今日放水时段。",
  "夜间抽蓄机组补水，傍晚向两座沿河城市送电。",
  "下游春播在即，河谷农田需要一批新苗。"
]
export const ai = {name:'织网', portrait:'ai_zhiwang', greeting:'云峡民生观测站已接通。', advice:['下游春播在即，河谷农田需要一批新苗。先建造育苗温室，完工后领取河谷育苗补助。','全国最大的水电站 + 抽水蓄能，电力经特高压送往青川与东望。']}
export const intel = [
  ["观测","上游雨量站已回传数据，坝下居民可查询今日放水时段。"],
  ["调度","夜间抽蓄机组补水，傍晚向两座沿河城市送电。"],
  ["社区","下游春播在即，河谷农田需要一批新苗。"]
]
export const archive = [
  ["定位","大坝城 · 界河上游的水闸"],
  ["人口","基准人口 300 万"],
  ["产业结构","水电 40% · 水利工程 20% · 旅游 15% · 农业 25%"],
  ["城市分区","坝下小城、下游河谷农田、东岸农田、水电站厂房"],
  ["供能","全国最大的水电站 + 抽水蓄能，电力经特高压送往青川与东望"],
  ["城市科技","AI 水情预报与自动泄洪系统；大坝结构健康监测传感器网"],
  ["居民生活","移民后代与水电工程师；大坝是全城的骄傲也是忧患"],
  ["市长","乔云山，水利工程师"],
  ["重大事件","界河大旱时是否截流、世纪洪水时向哪里泄洪，都在这里做决定"],
  ["云峡大坝","横跨峡谷的巨型水坝，控制界河上游水量。"],
  ["水电站厂房","全国最大的水电机组。"],
  ["抽水蓄能站","山顶水库，用电低谷时抽水、高峰时放水发电。"],
  ["特高压铁塔","把电力送往青川与东望。"]
]
