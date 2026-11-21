import { zoneNames, makeLandmarks, makeBlocks, makeTile, streetscape, makeTraffic } from '../catalog/yinwan.js'

export const role = "港口与海堤 · 生存的第一道闸"
export const weather = "涨潮　24°"
export const zones = zoneNames
export const size = [24,24], camera = [10,14], base = 'tile_sea'
export const tile = makeTile((x,y)=>y>=19?'tile_sea':'tile_land')
export const blocks = makeBlocks([
  "0/res_apartment 0 0/res_terrace 8/ind_depot 8 8/lm_grain",
  "0/res_apartment 0/edu_school 0 8/energy_battery 8/ind_depot 8",
  "0 0/res_apartment 7/ind_depot 7 8/ind_depot 8/energy_battery",
  "7/energy_turbine 7 7/lm_crane 7/ind_depot 7 7/ind_depot",
  "7/lm_tidal 7/energy_turbine 7/lm_gate 7 7/ind_depot 7",
  ". . . . . ."
])
export const decor = [...streetscape(blocks), ...Array.from({length:11},(_,i)=>({x:i*2.1+.3,y:18.7,key:'prop_wall',w:144})).filter(p=>Math.abs(p.x-9.35)>2)]
export const {movingKeys,traffic} = makeTraffic({ships:4,shore:20.6,roadEnd:18})
export const landmarks = makeLandmarks('nanzha', [
  ["lm_gate","南闸挡潮闸",700,20,1,3,6],
  ["lm_tidal","潮汐电站",740,25,1,3,6],
  ["lm_grain","粮食储备库",780,30,1,3,6],
  ["lm_crane","集装箱岸桥",820,35,1,3,6]
])
export const labels = Object.keys(landmarks)
export const widths = {"lm_gate":272,"lm_tidal":240,"lm_grain":224,"lm_crane":227}
export const glows = ["lm_gate"]
export const initial = {cash:4500,cpu:970,mood:74,pop:1000000}
export const task = {type:'ind_depot',title:"增设一座转运货仓",upgrade:"扩建现有转运货仓",cash:320,cpu:60,rewardName:"保供周转金"}
export const archive = [
  ["定位","港口与海堤 · 生存的第一道闸"],
  ["人口","100 万"],
  ["产业结构","港口物流 40%、粮食能源进口储运 30%、海堤工程 15%、服务 15%"],
  ["功能分区","港池与集装箱码头（港口区）、粮仓与油罐（储备区）、港口工人社区（居住区）"],
  ["能源","潮汐发电站（与海堤一体）"],
  ["科技特色","AI 智能海堤系统，实时预测风暴潮并自动开关闸门；无人货船"],
  ["人民","港口工人与海堤工程师；银湾人常说“南闸不倒，银湾不沉”"],
  ["市长","庞涛，海堤管理局前总工程师"],
  ["在大事件中","风暴潮、海啸、海平面上升时的生死线；海峡堵塞时的物资入口"],
  ["银湾","镜海南口的岛城邦，平均海拔仅 4 米，无本土实物资源。七人执政委员会推举首席执政。"],
  ["南闸挡潮闸","银湾最重要的海堤与闸门，由 AI 自动开关。"],
  ["潮汐电站","与海堤一体的潮汐发电机组。"],
  ["粮食储备库","全岛的粮食储备，危机时的最后防线。"],
  ["集装箱岸桥","自动化集装箱码头。"]
]
export const messages = ["四艘无人货船分批进港，粮仓已预约卸货窗口。","潮差开始回落，机组将由发电切到待机。","工人社区广播已完成本周避潮点名。"]
export const intel = [["值班记录","四艘无人货船分批进港，粮仓已预约卸货窗口。"],["供能","机组安装在海堤闸孔，两侧水位差足够时才发电。"],["气象","涨潮　24°"]]
export const ai = {name:'汇流',portrait:'ai_huiliu',greeting:"挡潮闸正在等候最后一艘货船过线。",advice:["港区和储备区都可建设转运货仓。优先为下一批进口粮腾出周转空间。","机组安装在海堤闸孔，两侧水位差足够时才发电。"]}
