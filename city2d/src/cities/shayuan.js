import { sectors, streets, landscape, movement, monument } from '../catalog/chisha.js'

export const role = '首都 · 长老议会与能源调度中心'
export const weather = '干热风　38°'
export const zones = sectors
export const size = [24,24], camera = [10.3,9.4], base = 'tile_sand'
export const tile = landscape(base, [], new Set([]))
const district = streets([
  [[5, 'lm_solar'], [5, 'energy_storage'], [3, 'lm_parliament'], [3, 'lm_core'], [3], [2, 'com_office']],
  [[5], [3, 'edu_lab'], [3, 'lm_council'], [3], [2, 'lm_headquarters'], [2]],
  [[4, 'res_house'], [4, 'lm_wall'], [4, 'lm_bazaar'], [4, 'com_shop'], [2, 'lm_brain'], [2, 'com_office']],
  [[4], [4, 'com_shop'], [4, 'res_house'], [4], [2], [2, 'edu_lab']],
  [[0, 'res_flat'], [0], [0, 'edu_clinic'], [0, 'res_house'], [0, 'res_flat'], [0]],
  [[0, 'res_house'], [0, 'res_flat'], [0], [0, 'edu_school'], [0, 'res_house'], [0, 'res_flat']]
])
export const blocks = district.blocks
export const decor = [...district.decor,
  {x:1, y:20, key:'prop_dune', w:135},
  {x:21, y:22, key:'prop_dune', w:118},
  {x:6, y:22, key:'prop_dune', w:108}]
export const {movingKeys, traffic} = movement(tile, false, 0)

export const landmarks = {
  lm_wall: monument('shayuan', 'lm_wall', '老城城墙'),
  lm_council: monument('shayuan', 'lm_council', '圆顶长老议会'),
  lm_bazaar: monument('shayuan', 'lm_bazaar', '沙垣大市集'),
  lm_headquarters: monument('shayuan', 'lm_headquarters', '国家资源公司大厦'),
  lm_brain: monument('shayuan', 'lm_brain', '能源大脑', true),
  lm_core: monument('shayuan', 'lm_core', 'AI 治理中枢'),
  lm_parliament: monument('shayuan', 'lm_parliament', '首相府与国民议会'),
  lm_solar: monument('shayuan', 'lm_solar', '沙垣光伏电站', true)
}
export const labels = Object.keys(landmarks)
export const widths = {com_office:166, res_flat:180, lm_wall:250, lm_council:250, lm_bazaar:250, lm_headquarters:175, lm_brain:250, lm_core:175, lm_parliament:250, lm_solar:250}
export const glows = ['lm_core']
export const initial = {cash:4800, cpu:1280, mood:76, pop:6000000}
export const task = {type:'res_flat', title:'为南城增建遮阳公寓', upgrade:'扩建南城公寓', cash:320, cpu:55, rewardName:'安居补贴'}
export const archive = [
  ["定位","首都 · 长老议会与能源调度中心"],
  ["人口","600 万"],
  ["产业结构","政务 25%、商贸与市集 30%、能源总部与金融 25%、建筑 20%"],
  ["功能分区","中央老城（老城）、东侧新城商务区（金融区）、北侧政府区（政务区）、南侧居住区（居住区）、城外光伏场（能源区）"],
  ["能源","城外大型光伏电站 + 电网级储能；白天电力过剩，向北港出口绿电"],
  ["科技特色","“能源大脑”AI 统一调度全国油气、光伏与出口；圆顶议会厅内全息地图显示资源流向"],
  ["人民","部族传统与都市新贵并存；老城是街巷市集，新城是空调写字楼"],
  ["市长","阿尔波，大部族长老之子，留学归来的改革派"],
  ["在大事件中","不信任投票、部族纷争、物价骚乱的中心"],
  ["赤沙","镜海西岸的资源出口国。国民议会推举首相，长老议会代表十二部族掌握土地与矿权。"],
  ["老城城墙","百年前十二部族建国时修建的土色城墙与城门。"],
  ["圆顶长老议会","十二部族各派三名长老，掌握土地与矿权。"],
  ["沙垣大市集","老城最热闹的地方，部族商人与外国商人混杂。"],
  ["国家资源公司大厦","国有能源巨头总部，首相最重要的钱袋子。"],
  ["能源大脑","AI 统一调度全国能源生产与出口的数据中心。"],
  ["AI 治理中枢","首席治理 AI 的主机，设在首相府旁。"],
  ["首相府与国民议会","首相由国民议会推举，需同时获得长老议会认可。"],
  ["沙垣光伏电站","城外大型光伏电站与储能。"]
]
export const messages = ['议会厅的资源流向图已更新，请核对今日外送电量。', '午市已移到城墙背阴处，西门仍供驼队卸货。', '三十六位长老今日将在圆顶厅复核矿权分配。']
export const intel = [['值班记录','三十六位长老今日将在圆顶厅复核矿权分配。'], ['供能','日照高峰先给储能站充电，余电按北港合同外送。'], ['气象',weather]]
export const ai = {name:'深算', portrait:'ai_shensuan', greeting:'议会厅的资源流向图已更新，请核对今日外送电量。', advice:['南城居住区预留了公寓用地，施工期间市集仍能营业。', '日照高峰先给储能站充电，余电按北港合同外送。']}
