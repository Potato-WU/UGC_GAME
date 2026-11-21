import { zoneNames, makeLandmarks, makeBlocks, makeTile, streetscape, makeTraffic } from '../catalog/yinwan.js'

export const role = "低洼区 · 外籍劳工聚居"
export const weather = "阵雨初停　28°"
export const zones = zoneNames
export const size = [24,24], camera = [10,13], base = 'tile_sea'
export const tile = makeTile((x,y)=>y>=23?'tile_sea':y>12&&(x+2*y)%5<2?'tile_puddle':'tile_land')
export const blocks = makeBlocks([
  "6/ind_depot 6 6/ind_depot 0/lm_housing 0 0/res_apartment",
  "6 6/ind_depot 6/ind_depot 0/res_apartment 0 0/res_terrace",
  "10/lm_dorm 10/res_apartment 1/lm_bazaar 1/com_arcade 0/res_apartment 0",
  "10/res_apartment 10 1/com_arcade 1 0/res_apartment 0/res_terrace",
  "10 10/res_apartment 1 1/com_arcade 10/res_apartment 10",
  "10/res_apartment 10/edu_clinic 10/lm_floodwall 10/res_apartment 10 10/res_apartment"
])
export const decor = [...streetscape(blocks,true), ...Array.from({length:10},(_,i)=>({x:.5+i*2.3,y:22.5,key:'prop_wall',w:130}))]
export const {movingKeys,traffic} = makeTraffic({drones:6})
export const landmarks = makeLandmarks('chenshali', [
  ["lm_floodwall","临时防水墙",700,20,1,3,6],
  ["lm_dorm","劳工宿舍楼",740,25,1,3,6],
  ["lm_bazaar","沉沙里街市",780,30,1,3,6],
  ["lm_housing","保障房工地",820,35,1,3,6]
])
export const labels = Object.keys(landmarks)
export const widths = {"lm_floodwall":254,"lm_dorm":228,"lm_bazaar":245,"lm_housing":232}
export const glows = []
export const initial = {cash:3600,cpu:620,mood:59,pop:2000000}
export const task = {type:'res_apartment',title:"安置一栋职工公寓",upgrade:"改造一栋职工公寓",cash:320,cpu:60,rewardName:"周转安置金"}
export const archive = [
  ["定位","低洼区 · 外籍劳工聚居"],
  ["人口","200 万"],
  ["产业结构","服务业劳务 40%、建筑 25%、物流 20%、小商贩 15%"],
  ["功能分区","劳工宿舍区（劳工宿舍区）、沉沙里街市（商业区）、物流仓库（物流区）、社会保障房（翻新中）（居住区）"],
  ["能源","依赖主电网，常常是停电时最后恢复的地方"],
  ["科技特色","少有高科技——这里展示的是 AGI 时代被落下的人；只有少量社区信息屏和巡逻无人机"],
  ["人民","来自赤沙与青原的劳工，没有投票权；自动化与海平面上升都先打到他们"],
  ["市长","社区代表奥妮（没有正式职权，但在劳工中威望很高）"],
  ["在大事件中","风暴潮、AI 失业潮、疫情中受伤最重；外籍劳工冲突的发生地"],
  ["银湾","镜海南口的岛城邦，平均海拔仅 4 米，无本土实物资源。七人执政委员会推举首席执政。"],
  ["临时防水墙","用沙袋和钢板临时加高的防水墙。"],
  ["劳工宿舍楼","一间房住八个人的劳工宿舍。"],
  ["沉沙里街市","劳工们的生活中心。"],
  ["保障房工地","翻新中的社会保障房。"]
]
export const messages = ["临时防水墙夜班交接，请沿街住户留意水位刻线。","街市充电点开放，停电楼栋可在此登记。","保障房施工队将在午后入户复测渗水。"]
export const intel = [["值班记录","临时防水墙夜班交接，请沿街住户留意水位刻线。"],["供能","片区依赖主电网，停电后恢复较慢。优先保障诊所与排水泵。"],["气象","阵雨初停　28°"]]
export const ai = {name:'汇流',portrait:'ai_huiliu',greeting:"奥妮刚送来一份纸质名单，雨后需要周转房的住户都在上面。",advice:["在宿舍区空地新建公寓，给低洼楼栋的住户留出搬迁去处。","片区依赖主电网，停电后恢复较慢。优先保障诊所与排水泵。"]}
