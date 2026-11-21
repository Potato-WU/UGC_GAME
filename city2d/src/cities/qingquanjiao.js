import { zoneNames, makeLandmarks, makeBlocks, makeTile, streetscape, makeTraffic } from '../catalog/yinwan.js'

export const role = "海水淡化与算力岛"
export const weather = "晴间海雾　25°"
export const zones = zoneNames
export const size = [24,24], camera = [11,7], base = 'tile_sea'
export const tile = makeTile((x,y)=>x>=16&&y<8||x===23?'tile_sea':'tile_land')
export const blocks = makeBlocks([
  "5/edu_lab 5 5/lm_mainframe 5/edu_server . .",
  "5/edu_server 5/edu_lab 5 5/edu_server . 5/lm_float",
  "0/res_apartment 0 5/edu_server 3/lm_desal 3 3/energy_turbine",
  "0/res_terrace 0/res_apartment 5 3/energy_battery 3 3/energy_turbine",
  "0 0/res_apartment 5/edu_server 3/lm_solar 3/energy_battery 3",
  "0/res_apartment 0 5/edu_lab 5 3/energy_battery 3/energy_turbine"
])
const shoreProps = streetscape(blocks).filter(({x,y}) => tile(Math.round(x),Math.round(y))[0] !== 'tile_sea')
export const decor = [...shoreProps, {x:16,y:8,key:'prop_wall',w:145}, {x:18,y:8,key:'prop_wall',w:145}]
export const {movingKeys,traffic} = makeTraffic({roadEnd:15})
export const landmarks = makeLandmarks('qingquanjiao', [
  ["lm_float","漂浮数据中心",700,20,1,10,6],
  ["lm_mainframe","主数据中心",740,25,1,10,6],
  ["lm_desal","海水淡化厂",780,30,1,10,6],
  ["lm_solar","光伏场与储能",820,35,1,10,6]
])
export const labels = Object.keys(landmarks)
export const widths = {"lm_float":235,"lm_mainframe":265,"lm_desal":257,"lm_solar":261}
export const glows = ["lm_mainframe","lm_float"]
export const initial = {cash:5600,cpu:2120,mood:79,pop:800000}
export const task = {type:'edu_server',title:"接入一座模块机房",upgrade:"扩容一座模块机房",cash:320,cpu:60,rewardName:"算力并网补助"}
export const archive = [
  ["定位","海水淡化与算力岛"],
  ["人口","80 万"],
  ["产业结构","数据中心与算力 50%、海水淡化 25%、能源 15%、服务 10%"],
  ["功能分区","陆上数据中心群（科技区）、海水淡化厂（能源区）、光伏场与储能（能源区）、工程师居住区（居住区）"],
  ["能源","海上光伏 + 潮汐电 + 海水冷却；是银湾算力的来源"],
  ["科技特色","用海水冷却的漂浮数据中心舱、汇流型量化交易 AI 的主机房"],
  ["人民","工程师与运维人员为主，安静、安保严格"],
  ["市长","叶一舟，数据中心运营公司前高管"],
  ["在大事件中","太阳风暴、网络战、海啸时可能让银湾 AI 离线；干旱时是全岛淡水命脉"],
  ["银湾","镜海南口的岛城邦，平均海拔仅 4 米，无本土实物资源。七人执政委员会推举首席执政。"],
  ["漂浮数据中心","浮在海上、用海水冷却的数据中心舱。"],
  ["主数据中心","银湾最大的陆上机房。"],
  ["海水淡化厂","全岛淡水的主要来源。"],
  ["光伏场与储能","岛上光伏与电池储能。"]
]
export const messages = ["淡化厂正将夜班产水送入跨岛管线。","运维班已登上浮舱，正在巡查海水换热器。","光伏阵列进入发电峰值，储能支路已接通。"]
export const intel = [["值班记录","淡化厂正将夜班产水送入跨岛管线。"],["供能","海上光伏与潮汐电供机房用电，独立海水回路为服务器换热。"],["气象","晴间海雾　25°"]]
export const ai = {name:'汇流',portrait:'ai_huiliu',greeting:"冷却回水温度稳定。浮舱和陆上主机房已完成交班。",advice:["在科技区增设模块机房。首批机柜上线后即可领取并网补助。","海上光伏与潮汐电供机房用电，独立海水回路为服务器换热。"]}
