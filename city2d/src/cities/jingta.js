import { zoneNames, makeLandmarks, makeBlocks, makeTile, streetscape, makeTraffic } from '../catalog/yinwan.js'

export const role = "金融区 · 世界资本的心脏"
export const weather = "海风　26°"
export const zones = zoneNames
export const size = [24,24], camera = [10.4,9.8], base = 'tile_sea'
export const tile = makeTile((x,y)=>x>=20&&y<8||x===23||y===23?'tile_sea':'tile_land')
export const blocks = makeBlocks([
  "4/lm_committee 4/lm_core 4 9/edu_server 11/com_arcade .",
  "4/edu_clinic 4 9/com_office 9/lm_skywalk 11 .",
  "1/com_arcade 9/com_office 9/lm_exchange 9/lm_ticker 9/com_office 11/com_arcade",
  "1 1/com_arcade 9 9/com_office 0/res_terrace 0",
  "1/com_arcade 1 0/res_apartment 0/res_terrace 0 0/res_apartment",
  "1 0/res_terrace 0/res_apartment 0 0/res_terrace 0/res_apartment"
])
export const decor = [...streetscape(blocks), ...[{x:21,y:2,key:'prop_yacht',w:88},{x:22,y:6,key:'prop_yacht',w:74}]]
export const {movingKeys,traffic} = makeTraffic({drones:30,roadEnd:19})
export const landmarks = makeLandmarks('jingta', [
  ["lm_exchange","镜海交易所",700,20,1,3,17],
  ["lm_ticker","全息行情塔",740,25,1,3,17],
  ["lm_committee","执政委员会大厦",780,30,1,3,17],
  ["lm_core","AI 治理中枢",820,35,1,3,17],
  ["lm_skywalk","空中连廊",860,40,1,3,17]
])
export const labels = Object.keys(landmarks)
export const widths = {"com_office":135,"lm_exchange":263,"lm_ticker":168,"lm_committee":245,"lm_core":205,"lm_skywalk":255}
export const glows = ["lm_ticker","lm_core"]
export const initial = {cash:5880,cpu:1820,mood:76,pop:1200000}
export const task = {type:'com_office',title:"增设一栋金融写字楼",upgrade:"扩建现有金融写字楼",cash:320,cpu:60,rewardName:"交易席位补助"}
export const archive = [
  ["定位","金融区 · 世界资本的心脏"],
  ["人口","120 万"],
  ["产业结构","金融 60%、专业服务 25%、高端商业 15%"],
  ["功能分区","中央摩天楼群（金融区）、北侧政务区（政务区）、西侧滨水商业（商业区）、南侧私人公寓（居住区）、东侧游艇码头（游艇码头）"],
  ["能源","从清泉角与潮汐电站输电；摩天楼外墙是光伏玻璃"],
  ["科技特色","全息行情塔、空中连廊、无人机快递航道、整座城市的数字孪生系统"],
  ["人民","金融精英与外国高管，节奏极快；本地人多在这里上班却住不起"],
  ["市长","由执政委员会直接管理，金融商会主席韦宁为实际发言人"],
  ["在大事件中","金融海啸与算法闪崩的震中；量子破译日最大的受害者"],
  ["银湾","镜海南口的岛城邦，平均海拔仅 4 米，无本土实物资源。七人执政委员会推举首席执政。"],
  ["镜海交易所","世界最大的交易所，八成成交由算法完成。"],
  ["全息行情塔","塔身滚动全球实时价格。"],
  ["执政委员会大厦","七人执政委员会所在地。"],
  ["AI 治理中枢","首席治理 AI 的主机。"],
  ["空中连廊","连接摩天楼的空中步道。"]
]
export const messages = ["收盘前的末班游艇将在东码头停靠。","算法成交占八成。交易所已为异常报价预留熔断窗口。","南侧公寓入住率上升，跨岛通勤仍是柜员的主要选择。"]
export const intel = [["值班记录","收盘前的末班游艇将在东码头停靠。"],["供能","西立面光伏已并网，晚高峰切换到清泉角与潮汐电站来电。"],["气象","海风　26°"]]
export const ai = {name:'汇流',portrait:'ai_huiliu',greeting:"开市钟已响。交易所与数字孪生的时间戳已同步。",advice:["交易所周边有金融区空地，可增设写字楼承接专业服务机构。","西立面光伏已并网，晚高峰切换到清泉角与潮汐电站来电。"]}
