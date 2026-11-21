import { zoneNames, makeLandmarks, makeBlocks, makeTile, streetscape, makeTraffic } from '../catalog/yinwan.js'

export const role = "本地居民区 · 银湾人的家"
export const weather = "多云　27°"
export const zones = zoneNames
export const size = [24,24], camera = [9,10], base = 'tile_sea'
export const tile = makeTile((x,y)=>x>=16&&y>=16?'tile_grass':y===23?'tile_sea':'tile_land')
export const blocks = makeBlocks([
  "2/lm_university 2/edu_school 2 0/res_apartment 0 0/res_terrace",
  "2/edu_clinic 2/lm_hospital 2 0/res_apartment 0/res_terrace 0",
  "4 4/lm_council 0/lm_service 0 0/res_apartment 0/res_apartment",
  "1/com_arcade 1 1/lm_nightmarket 0/res_terrace 0 0/res_apartment",
  "1/com_arcade 1/com_arcade 1 0/res_apartment . .",
  "0/res_apartment 0 0/res_terrace 0/res_apartment . ."
])
export const decor = [...streetscape(blocks), ...[{x:18,y:18,key:'prop_hill',w:221},{x:21,y:20,key:'prop_hill',w:182},{x:17,y:20,key:'prop_tree',w:62},{x:20,y:18,key:'prop_bench',w:38}]]
export const {movingKeys,traffic} = makeTraffic({drones:18})
export const landmarks = makeLandmarks('chaoyu', [
  ["lm_council","公民议会",700,20,3,3,6],
  ["lm_nightmarket","潮屿夜市",740,25,3,3,6],
  ["lm_university","银湾大学",780,30,3,3,6],
  ["lm_hospital","潮屿医院",820,35,3,3,6],
  ["lm_service","AI 社区服务站",860,40,3,3,6]
])
export const labels = Object.keys(landmarks)
export const widths = {"lm_council":240,"lm_nightmarket":256,"lm_university":252,"lm_hospital":244,"lm_service":178}
export const glows = ["lm_service"]
export const initial = {cash:4700,cpu:1150,mood:71,pop:3000000}
export const task = {type:'edu_clinic',title:"新开一家社区诊所",upgrade:"扩建现有社区诊所",cash:320,cpu:60,rewardName:"基层医疗补助"}
export const archive = [
  ["定位","本地居民区 · 银湾人的家"],
  ["人口","300 万"],
  ["产业结构","社区商业 35%、教育医疗 30%、小微企业与创意 20%、公共服务 15%"],
  ["功能分区","中高层住宅区（居住区）、社区商业街与夜市（商业区）、公民议会（政务区）、学校与医院（教育医疗区）、山坡公园（公园）"],
  ["能源","屋顶光伏 + 社区储能站"],
  ["科技特色","AI 社区服务站（养老、教育、就医由 AI 助理协调）、门口快递无人机停机坪"],
  ["人民","本地中产，房价与教育是最大的焦虑；对金融商会既依赖又不满"],
  ["市长","林澜，公民议会选出的教师"],
  ["在大事件中","物价骚乱、抗议、疫情时的主要受影响地；民心风向标"],
  ["银湾","镜海南口的岛城邦，平均海拔仅 4 米，无本土实物资源。七人执政委员会推举首席执政。"],
  ["公民议会","只有咨询权，但可以组织请愿和游行。"],
  ["潮屿夜市","本地人最爱的夜市。"],
  ["银湾大学","本地最好的大学。"],
  ["潮屿医院","疫情时最先挤兑的医院。"],
  ["AI 社区服务站","AI 助理协调养老、教育与就医。"]
]
export const messages = ["夜市摊主将在放学高峰后开始送货。","公民议会今晚受理学区请愿，登记台设在一楼。","山坡公园已开放，社区储能站正在吸收午间光伏余电。"]
export const intel = [["值班记录","夜市摊主将在放学高峰后开始送货。"],["供能","公寓屋顶白天发电，社区电池在夜市开摊后放电。"],["气象","多云　27°"]]
export const ai = {name:'汇流',portrait:'ai_huiliu',greeting:"社区服务站已收到今天的陪诊和接学预约。",advice:["先在教育医疗区补一间社区诊所，分流潮屿医院的普通门诊。","公寓屋顶白天发电，社区电池在夜市开摊后放电。"]}
