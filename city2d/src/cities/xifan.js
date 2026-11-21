import { sectors, streets, landscape, movement, monument } from '../catalog/chisha.js'

export const role = '港口 · 能源出口码头'
export const weather = '海风　32°'
export const zones = sectors
export const size = [32,24], camera = [17.5,4.6], base = 'tile_sand'
export const tile = landscape(base, [[19,0,31,23]], new Set([]))
const district = streets([
  [[0, 'res_house'], [9, 'ind_depot'], [9], [8, 'lm_lng'], [8, 'lm_jetty'], null],
  [[0, 'res_flat'], [9], [9, 'ind_depot'], [8], [8, 'lm_dispatch'], null],
  [[0], [1, 'com_shop'], [1, 'com_office'], [9, 'ind_depot'], [8, 'ind_depot'], null],
  [[0, 'res_house'], [1], [1, 'com_shop'], [9], [8, 'com_office'], null],
  [[0, 'res_flat'], [0], [1, 'com_shop'], [5, 'energy_storage'], [5, 'lm_desal'], null],
  [[0, 'edu_clinic'], [0, 'res_house'], [1], [5], [5, 'energy_grid'], null]
])
// The loading arms sit offshore; the adjacent LNG tanks stay on the quay.
export const blocks = district.blocks.map(b => b.type === 'lm_jetty' ? {...b, x:19.1} : b)
export const decor = [...district.decor]
export const {movingKeys, traffic} = movement(tile, true, 5)

export const landmarks = {
  lm_jetty: monument('xifan', 'lm_jetty', '输油码头'),
  lm_dispatch: monument('xifan', 'lm_dispatch', '航运调度塔'),
  lm_lng: monument('xifan', 'lm_lng', 'LNG 出口站'),
  lm_desal: monument('xifan', 'lm_desal', '海水淡化厂', true)
}
export const labels = Object.keys(landmarks)
export const widths = {com_office:166, res_flat:180, lm_jetty:250, lm_dispatch:175, lm_lng:250, lm_desal:250}
export const glows = ['lm_dispatch']
export const initial = {cash:4800, cpu:1280, mood:76, pop:3000000}
export const task = {type:'ind_depot', title:'增建一座白墙货仓', upgrade:'扩建现有白墙货仓', cash:320, cpu:55, rewardName:'港务补贴'}
export const archive = [
  ["定位","港口 · 能源出口码头"],
  ["人口","300 万"],
  ["产业结构","能源出口 45%、港口物流 25%、海水淡化 10%、商贸旅游 20%"],
  ["功能分区","输油码头与 LNG 出口站（港口区）、白色仓储区（物流区）、港口老城商业街（商业区）、海水淡化厂（能源区）、西侧居住区（居住区）"],
  ["能源","海水淡化与光伏联合电站"],
  ["科技特色","面向锁喉海峡的 AI 航运调度塔，掌握海峡通航数据；无人油轮编队"],
  ["人民","港口商人、水手、外国贸易商；赤沙最开放的城市"],
  ["市长","萨拉，商人出身，与银湾资本关系良好"],
  ["在大事件中","海峡堵塞时可以主导疏通并收“护航费”；出口禁令在这里执行"],
  ["赤沙","镜海西岸的资源出口国。国民议会推举首相，长老议会代表十二部族掌握土地与矿权。"],
  ["输油码头","伸入镜海的长栈桥，油轮在此装载原油。"],
  ["航运调度塔","AI 掌握锁喉海峡所有船只的通航数据。"],
  ["LNG 出口站","液化天然气球罐与装船设施。"],
  ["海水淡化厂","为西帆与周边供应淡水与电力。"]
]
export const messages = ['调度塔已收到锁喉海峡的船期，首艘油轮正在靠泊。', '老街水手旅店按潮时供应早餐，外贸商赶往首班渡船。', '淡化厂报来清水池水位，港务局已排定补水船次。']
export const intel = [['值班记录','淡化厂报来清水池水位，港务局已排定补水船次。'], ['供能','正午光伏优先供淡化膜组，产出的淡水入池留给晚高峰。'], ['气象',weather]]
export const ai = {name:'深算', portrait:'ai_shensuan', greeting:'调度塔已收到锁喉海峡的船期，首艘油轮正在靠泊。', advice:['仓储区预留的地块靠近装船站，可增建白墙货仓分流到港货物。', '正午光伏优先供淡化膜组，产出的淡水入池留给晚高峰。']}
