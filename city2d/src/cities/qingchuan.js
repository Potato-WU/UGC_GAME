import {landscape} from '../catalog/qingyuan.js'

export const role = "首都 · 大河之畔的中枢"
export const size = [24, 24], camera = [12,8], base = 'tile_grass'
export const weather = "春雨　18°"
export const zones = []
zones[4] = '中轴政务区'
zones[1] = '河南商业区'
zones[2] = '高铁枢纽与科技新区'
zones[0] = '西北居住区'
zones[5] = '西南居住区'

const sites = [
  [1.35,1.35,0,null],
  [5.35,1.35,0,"res_apartment"],
  [9.35,1.35,4,"edu_institute"],
  [13.35,1.35,4,null],
  [17.35,1.35,2,"edu_school"],
  [21.35,1.35,2,"edu_institute"],
  [1.35,5.35,0,null],
  [5.35,5.35,0,"edu_hospital"],
  [9.35,5.35,4,"edu_institute"],
  [17.35,5.35,2,"edu_school"],
  [1.35,9.35,0,null],
  [5.35,9.35,0,"res_apartment"],
  [9.35,9.35,4,"edu_institute"],
  [13.35,9.35,4,null],
  [1.35,13.35,5,"res_apartment"],
  [5.35,13.35,5,"res_house"],
  [9.35,13.35,1,"com_shop"],
  [17.35,13.35,2,null],
  [21.35,13.35,2,"edu_institute"],
  [9.35,17.35,1,"com_shop"],
  [13.35,17.35,1,null],
  [17.35,17.35,2,"edu_school"],
  [21.35,17.35,2,"edu_institute"],
  [1.35,21.35,5,null],
  [5.35,21.35,5,"res_house"],
  [9.35,21.35,1,"com_shop"],
  [13.35,21.35,1,"com_office"],
  [17.35,21.35,2,null],
  [21.35,21.35,2,"edu_institute"],
  [11.5,3.45,4,"lm_assembly"],
  [11.5,7.19,4,"lm_executive"],
  [11.5,11.5,4,"lm_bridge"],
  [19.55,8.7,2,"lm_rail"],
  [19.55,3.45,2,"lm_core"],
  [3.74,18.4,5,"lm_converter"]
]
export const blocks = sites.map(([x, y, zone, type], id) => ({id, x, y, zone, type, level:type ? 1 : 0}))
const terrain = {"water":[[-40,-4,40,4]],"ships":2}
const fields = []
export const {tile, decor, movingKeys, traffic} = landscape(terrain, fields, blocks)

const icons = [
  ["lm_assembly","全国代表会议大厅"],
  ["lm_executive","执行院"],
  ["lm_bridge","青川大桥"],
  ["lm_rail","青川高铁站"],
  ["lm_core","AI 治理中枢"],
  ["lm_converter","特高压换流站"]
]
export const landmarks = Object.fromEntries(icons.map(([key, name]) => {
  const path = 'assets/landmarks/qingchuan/' + key
  return [key, {name, cost:800, pop:40, mood:2, cpu:4, cash:8, zones:[], images:[path+'.webp', path+'_2.webp']}]
}))
export const labels = icons.map(([key]) => key)
export const widths = {"lm_bridge":370,"lm_core":220}
export const glows = ['lm_core']
export const initial = {cash:4800, cpu:1280, mood:76, pop:18000000}
export const task = {type:'res_apartment', title:'建造一座阶梯公寓', upgrade:'升级一座阶梯公寓', cash:300, cpu:50, rewardName:'安居补助'}
export const messages = [
  "晚高峰将至，高铁到站客流已接入两岸公交调度。",
  "代表会议大厅正在准备第一季度年度规划审议。",
  "西北片区登记的新市民家庭增加，社区需要更多公寓。"
]
export const ai = {name:'织网', portrait:'ai_zhiwang', greeting:'青川民生观测站已接通。', advice:['西北片区登记的新市民家庭增加，社区需要更多公寓。先建造阶梯公寓，完工后领取安居补助。','云峡水电远距离特高压输电 + 城市光伏幕墙。']}
export const intel = [
  ["观测","晚高峰将至，高铁到站客流已接入两岸公交调度。"],
  ["调度","代表会议大厅正在准备第一季度年度规划审议。"],
  ["社区","西北片区登记的新市民家庭增加，社区需要更多公寓。"]
]
export const archive = [
  ["定位","首都 · 大河之畔的中枢"],
  ["人口","基准人口 1800 万"],
  ["产业结构","政务 20% · 商业服务 30% · 科技与教育 20% · 制造 20% · 交通物流 10%"],
  ["城市分区","中轴政务区、河南商业区、高铁枢纽与科技新区、西北居住区、西南居住区"],
  ["供能","云峡水电远距离特高压输电 + 城市光伏幕墙"],
  ["城市科技","AI 交通大脑调度千万人口通勤；高速铁路枢纽；社区 AI 政务大厅"],
  ["居民生活","来自全国的新市民，年轻人多，充满向上的干劲；房价与就业压力大"],
  ["市长","谢方远，技术官僚出身"],
  ["重大事件","代表会议年会审议的场所；疫情和洪水时最需要守住的人口中心"],
  ["全国代表会议大厅","每年第一季度召开年会，审议年度规划。"],
  ["执行院","执行院院长与各部部长办公地。"],
  ["青川大桥","横跨大河的主桥。"],
  ["青川高铁站","全国高速铁路的枢纽。"],
  ["AI 治理中枢","首席治理 AI 的主机。"],
  ["特高压换流站","接收云峡水电的特高压输电。"]
]
