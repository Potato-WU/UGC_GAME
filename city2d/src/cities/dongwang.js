import {landscape} from '../catalog/qingyuan.js'

export const role = "沿海制造港城 · 世界工厂"
export const size = [24, 24], camera = [17,11], base = 'tile_grass'
export const weather = "海风　24°"
export const zones = []
zones[8] = '东望深水港'
zones[3] = '工厂园区'
zones[0] = '工人宿舍城'
zones[2] = '电子产业园'
zones[1] = '西侧商业区'

const sites = [
  [1.35,1.35,1,"com_shop"],
  [5.35,1.35,1,null],
  [13.35,1.35,2,null],
  [17.35,1.35,8,"ind_factory"],
  [1.35,5.35,1,null],
  [5.35,5.35,1,"com_office"],
  [13.35,5.35,2,"edu_school"],
  [17.35,5.35,8,"ind_factory"],
  [1.35,9.35,1,null],
  [5.35,9.35,1,"com_office"],
  [9.35,9.35,3,"ind_factory"],
  [13.35,9.35,3,null],
  [1.35,13.35,1,"com_shop"],
  [5.35,13.35,1,null],
  [13.35,13.35,3,"energy_station"],
  [1.35,17.35,1,"com_shop"],
  [5.35,17.35,1,null],
  [9.35,17.35,3,"ind_factory"],
  [13.35,17.35,3,null],
  [17.35,17.35,8,"ind_factory"],
  [1.35,21.35,0,"edu_school"],
  [13.35,21.35,0,null],
  [17.35,21.35,8,"ind_factory"],
  [18.65,11.5,8,"lm_port"],
  [10.06,12.36,3,"lm_factory"],
  [10.06,3.74,2,"lm_automation"],
  [20.99,5.17,8,"lm_wind"],
  [7.47,20.13,0,"lm_dorm"]
]
export const blocks = sites.map(([x, y, zone, type], id) => ({id, x, y, zone, type, level:type ? 1 : 0}))
const terrain = {"water":[[26,-40,40,40]],"ships":5}
const fields = []
export const {tile, decor, movingKeys, traffic} = landscape(terrain, fields, blocks)

const icons = [
  ["lm_port","东望深水港"],
  ["lm_factory","人机混合工厂"],
  ["lm_automation","在建熄灯工厂"],
  ["lm_wind","海上风电"],
  ["lm_dorm","工人宿舍城"]
]
export const landmarks = Object.fromEntries(icons.map(([key, name]) => {
  const path = 'assets/landmarks/dongwang/' + key
  return [key, {name, cost:800, pop:40, mood:2, cpu:4, cash:8, zones:[], images:[path+'.webp', path+'_2.webp']}]
}))
export const labels = icons.map(([key]) => key)
export const widths = {"lm_port":290}
export const glows = ['lm_port']
export const initial = {cash:4800, cpu:1280, mood:71, pop:14000000}
export const task = {type:'edu_school', title:'建造一座职业技术学校', upgrade:'升级一座职业技术学校', cash:300, cpu:50, rewardName:'转岗培训补助'}
export const messages = [
  "早班工人已进厂，协作机械臂转入日间班次。",
  "深水港更新了靠泊次序，电子件货柜优先装船。",
  "宿舍区开放夜校报名，转岗培训仍有空位。"
]
export const ai = {name:'织网', portrait:'ai_zhiwang', greeting:'东望民生观测站已接通。', advice:['宿舍区开放夜校报名，转岗培训仍有空位。先建造职业技术学校，完工后领取转岗培训补助。','海上风电 + 燃煤改燃气电厂（转型中）。']}
export const intel = [
  ["观测","早班工人已进厂，协作机械臂转入日间班次。"],
  ["调度","深水港更新了靠泊次序，电子件货柜优先装船。"],
  ["社区","宿舍区开放夜校报名，转岗培训仍有空位。"]
]
export const archive = [
  ["定位","沿海制造港城 · 世界工厂"],
  ["人口","基准人口 1400 万"],
  ["产业结构","电子与消费品制造 45% · 港口贸易 25% · 纺织 10% · 服务 20%"],
  ["城市分区","东望深水港、工厂园区、工人宿舍城、电子产业园、西侧商业区"],
  ["供能","海上风电 + 燃煤改燃气电厂（转型中）"],
  ["城市科技","人机混合产线——工人与协作机器人并肩；自动化码头；正在建设第一座熄灯工厂"],
  ["居民生活","数百万从农村来的工人，寄钱回家；最害怕自动化取代"],
  ["市长","郑维，招商引资起家的强势市长"],
  ["重大事件","AI 失业潮、贸易战、海啸的重灾区；北港制造业的直接对手"],
  ["东望深水港","面向外洋的深水集装箱港。"],
  ["人机混合工厂","工人与协作机器人在同一条产线上工作。"],
  ["在建熄灯工厂","青原第一座全自动工厂，工人们忧心忡忡。"],
  ["海上风电","外海风机群。"],
  ["工人宿舍城","数十万工人居住的宿舍楼群。"]
]
