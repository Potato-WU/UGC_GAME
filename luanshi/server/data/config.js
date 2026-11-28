// 第一幕配置包（GET /api/config）。依据前端参考实现迁入，数值来自策划案及建筑数值表。
import { BUILDINGS, cost as gcost } from './gen_building_table.mjs'
import { NEW_BUILDINGS, GARDEN, cost as xcost } from './gen_building_table_ext.mjs'
import EVENTS from './events.json' with { type: 'json' }

const r10 = v => Math.round(v / 10) * 10
const KEY = { 渠帅府: 'fu', 太平道坛: 'tan', 太平经堂: 'jingtang', 民居: 'house', 官仓: 'granary', 粥棚: 'porridge', 校场: 'campus', 集市驿站: 'market', 城门: 'gate', 箭楼: 'tower', 铁匠铺: 'smith', 匠作坊: 'craft', 伤兵营: 'hospital' }
const NODE_NO = { '①': 1, '②': 2, '③': 3, '④': 4 }
function fromTable(b) {
  const levels = []
  for (let l = 1; l <= 10; l++) {
    const c = gcost(b, l)
    levels.push({ lv: l, cost: c ? { coin: r10(c.money), grain: r10(c.grain), wood: r10(c.money * 0.4), min: Math.round(c.min) } : null, effText: b.eff(l), milestone: l % 5 === 0 })
  }
  return { key: KEY[b.name], name: b.name, unlockNode: NODE_NO[b.unlock[0]] || 1, maxLevel: 10, levels }
}
const simple = (key, name, unlockNode, lv1, effText, extra = {}) => ({ key, name, unlockNode, maxLevel: 1, levels: [{ lv: 1, cost: lv1, effText, milestone: false }], ...extra })
const scaled = (key, name, unlockNode, base, effFn, maxLevel, extra = {}) => ({ key, name, unlockNode, maxLevel, ...extra,
  levels: Array.from({ length: maxLevel }, (_, i) => { const l = i + 1; return { lv: l, cost: { coin: r10(base.coin * 1.2 ** i), grain: r10(base.grain * 1.1 ** i), wood: r10(base.coin * 1.2 ** i * 0.4), min: Math.round(base.min * 1.25 ** i) }, effText: effFn(l), milestone: l % 5 === 0 } }) })

export const BUILD = [
  ...BUILDINGS.map(fromTable),
  simple('farm', '良田', 1, { coin: 120, grain: 0, wood: 0, min: 5 }, '每块每旬按农时产粮：春 60、夏 120、秋 240、冬 0', { outer: true, maxCount: 10 }),
  simple('shelter', '流民棚', 2, { coin: 80, grain: 40, wood: 30, min: 5 }, '信众容量 +800，每旬道心 −1', { maxCount: 3 }),
  scaled('hidepit', '藏兵窖', 0, { coin: 120, grain: 60, min: 8 }, l => `编伍上限 ${Math.round(200 * 1.2 ** (l - 1))} 人，可藏兵器`, 3, { accumOnly: true }),
  { key: 'chapel', name: '道堂', unlockNode: 0, maxLevel: 3, accumOnly: true, hub: true, levels: [
    { lv: 1, cost: null, effText: '积累期中枢：其他建筑上限 1 级，信众容量 +500', milestone: false },
    { lv: 2, cost: { coin: 200, grain: 150, wood: 80, min: 20 }, effText: '其他建筑上限 2 级，信众容量 +1,000', milestone: false },
    { lv: 3, cost: { coin: 250, grain: 170, wood: 100, min: 25 }, effText: '其他建筑上限 3 级，信众容量 +1,500；起事时转为渠帅府 3 级', milestone: false }] },
]
BUILD.find(b => b.key === 'fu').hub = true
// 补充篇第二十三节：新增建筑（1–10 级按 gen_building_table_ext.mjs）
const EXT_NODE = { '①': 1, '②': 2, '③': 3, '第二幕': 8 }
for (const b of NEW_BUILDINGS) BUILD.push({ key: b.key, name: b.name, unlockNode: EXT_NODE[b.unlock.startsWith('第二幕') ? '第二幕' : b.unlock[0]], maxLevel: 10,
  levels: Array.from({ length: 10 }, (_, i) => { const l = i + 1, c = xcost(b, l); return { lv: l, cost: { coin: r10(c.money), grain: r10(c.grain), wood: r10(c.money * 0.4), min: Math.round(c.min) }, effText: b.eff(l), milestone: l % 5 === 0 } }) })
BUILD.push(simple('caiyuan', '菜园', 0, { coin: GARDEN.coin, grain: 0, wood: GARDEN.wood, min: GARDEN.min }, '粮 +40 / 旬（冬季 +20）', { outer: true, maxCount: GARDEN.maxCount }))
// 品阶 / 分类 / 管事特长 / 牵连（补充篇 23.2、23.4、23.6）
const META = {
  chapel: [0, '中枢', '理政', '积累期的上限；起事时转为渠帅府'],
  fu: [0, '中枢', '理政', '建筑上限 · 工匠队 · 人才名册 3 + 等级 · 部队数 1 + 等级 ÷ 3'],
  house: [1, '住人', '', '信众容量 → 兵员上限（信众与兵员合计的一半）'],
  shelter: [1, '住人', '', '临时信众容量，每旬道心 −1'],
  farm: [1, '农业', '农事', '粮 → 全军口粮'],
  caiyuan: [1, '农业', '农事', '粮 → 全军口粮'],
  porridge: [1, '民生', '理政', '道心 → 黄巾士气 ×（0.6 + 0.8 × 道心 ÷ 100）'],
  hidepit: [1, '军事', '', '积累期编伍 → 起事时变成道众（一阶兵）'],
  tan: [2, '信仰', '教化', '道心 → 士气；5 级黄巾力士（三阶兵）、7 级符水死士（精锐营）'],
  jingtang: [2, '信仰', '教化', '布道外派人数；经堂管事教化成长 +1 / 旬'],
  granary: [2, '仓储', '理财', '粮草上限 → 出征带粮'],
  market: [2, '生产', '商贾', '钱帛；侦察准确度 → 敌军估计更准；3 级雇工、5 级黑市铁'],
  campus: [2, '军事', '练兵', '二阶兵训练；5 级弩手、7 级甲士；操练系数；教头练老练度'],
  keshe: [2, '人才', '游说', '投奔名单星级与人数 · 劝降 · 10 级名册 +2'],
  bitang: [2, '农业', '水利', '良田增产 · 5 级春旱不减产'],
  smith: [3, '生产', '冶铁', '兵器 → 刀盾、矛戟、黄巾力士；5 级起甲 → 甲士'],
  craft: [3, '生产', '军械', '弓 → 弓手；7 级弩 → 弩手；5 级云梯冲车 → 攻城'],
  hospital: [3, '军事', '医药', '战后救回伤兵；10 级保留老练度'],
  tower: [3, '防御', '守城', '城防 + 守城战力 → 守城地利'],
  fuku: [3, '仓储', '理财', '俸禄打折 · 供奉加成 · 欠俸垫付 → 人才忠诚'],
  jiufang: [3, '生产', '酿酒', '酒 → 犒军（军纪、道心）· 宴请（忠诚、劝降）'],
  jianghu: [3, '人才', '营造', '全据点工期 · 城防恢复 · 5 级工匠队 +1'],
  shanzhai: [3, '防御', '守城', '城破时的退路：少丢粮、少死人 · 5 级只烧 1 个里 · 10 级屯粮'],
  fengsui: [3, '防御', '斥候', '侦察准确度 · 军师准确率 → 临阵抉择 · 讨伐预警'],
  gate: [4, '防御', '守城', '城防 → 守城地利 1 + 0.5 × 城防 ÷（城防 + 1,000）'],
  wuku: [4, '仓储', '军械', '甲士（四阶兵）的前提 · 装备回收 · 5 级弩手甲士战力 +5%'],
  majiu: [4, '军事', '骑术', '骑兵（四阶兵，第二幕）'],
}
for (const b of BUILD) { const m = META[b.key]; if (m) Object.assign(b, { tier: m[0], cat: m[1], steward: m[2], links: m[3] }) }
export const BUILDING_TIERS = [
  { tier: 0, name: '中枢', star: 2, text: '全据点的上限，不入阶' },
  { tier: 1, name: '一阶 · 草舍', star: 1, text: '乡里就能搭的土木小屋', unit: '一阶兵（道众）' },
  { tier: 2, name: '二阶 · 屋宇', star: 1, text: '县城里寻常的官私房屋', unit: '二阶兵（刀盾、矛戟、弓手）' },
  { tier: 3, name: '三阶 · 工署', star: 2, text: '要专门的匠人和原料才运转得起来', unit: '三阶兵（弩手、黄巾力士）' },
  { tier: 4, name: '四阶 · 重器', star: 3, text: '一县兵甲和城防的命脉', unit: '四阶兵（甲士；骑兵在第二幕）' },
]
export const REGULATION = [[1, '草创'], [5, '初成'], [10, '完备'], [15, '壮阔'], [20, '雄踞']]
// 积累期道堂里能建的
export const CHAPEL_WHITELIST = ['tan', 'house', 'farm', 'caiyuan', 'hidepit']
export const COUNTY_WHITELIST = ['tan', 'jingtang', 'house', 'shelter', 'granary', 'porridge', 'campus', 'market', 'keshe', 'bitang', 'fuku', 'wuku', 'jianghu', 'gate', 'tower', 'fengsui', 'shanzhai', 'smith', 'craft', 'jiufang', 'hospital', 'majiu', 'farm', 'caiyuan']

export const UNITS = [
  { key: 'daozhong', name: '道众', tier: 1, base: 30, ration: 40, from: null },
  { key: 'daodun', name: '刀盾步卒', tier: 2, base: 60, ration: 60, from: ['daozhong'], cost: { weapon: 100, coin: 50 }, trainXun: 1, campus: 1 },
  { key: 'maoji', name: '矛戟手', tier: 2, base: 60, ration: 60, from: ['daozhong'], cost: { weapon: 100, coin: 50 }, trainXun: 1, campus: 1 },
  { key: 'gong', name: '弓手', tier: 2, base: 55, ration: 60, from: ['daozhong'], cost: { bow: 100, coin: 50 }, trainXun: 1, campus: 1 },
  { key: 'nu', name: '弩手', tier: 3, base: 75, ration: 70, from: ['daozhong', 'gong'], cost: { crossbow: 100, coin: 80 }, trainXun: 2, campus: 5 },
  { key: 'jiashi', name: '甲士', tier: 4, base: 90, ration: 100, from: ['daodun', 'maoji'], cost: { armor: 100, coin: 120 }, trainXun: 3, campus: 7, veteranOnly: true, wuku: 1 },
  { key: 'lishi', name: '黄巾力士', tier: 3, base: 70, ration: 60, from: ['daozhong'], cost: { weapon: 100, grain: 200 }, trainXun: 1, tan: 5, daoXin: 70 },
]
export const SCALE = [[300, '小股'], [1000, '一曲'], [3000, '一部'], [8000, '一军'], [Infinity, '大军']]
export const QUALITY = [[1.5, '乌合之众'], [2.5, '寻常之师'], [3.5, '劲旅'], [Infinity, '精兵']]

// 第一幕人物池（策划案第十五节）+ 投奔用的普通人
export const TALENTS = [
  { ref: 'shusheng', name: '乡里书生', star: 2, stats: [30, 20, 52, 48, 40], traits: [['谋略', 40, 50], ['理政', 35, 50]], skills: [], character: ['自信'], faith: 70, por: 'a1', fame: '虚构人物。自信而见识少：汇报时偶尔把把握度说高。', advisorAcc: 60, origin: 'start' },
  { ref: 'dizi', name: '太平道弟子', star: 2, stats: [48, 52, 36, 30, 46], traits: [['统兵', 42, 50], ['布道', 45, 50]], skills: [{ name: '虔信', type: '人心', min: 20, max: 40, text: '道心下降速度 −20% 到 −40%' , trigger: '经营（每旬生效）', cost: '无冷却' }], character: ['虔诚'], faith: 100, por: 'a2', fame: '虚构人物。信仰 100，带兵一般。', origin: 'start' },
  { ref: 'xiancheng', name: '被俘的县丞', star: 3, stats: [40, 30, 66, 72, 44], traits: [['理政', 62, 70], ['侦察', 48, 70]], skills: [{ name: '熟悉吏事', type: '治理', min: 10, max: 20, text: '征粮、收税 +10% 到 +20%' , trigger: '经营（征粮、收税时）', cost: '无冷却；忠诚低于 40 时暗通官府' }], character: ['两面'], faith: 20, por: 'a3', fame: '虚构人物。① 处置县令时选「留用」可得。忠诚低时会暗通官府。', advisorAcc: 85, origin: 'n1' },
  { ref: 'jijiu', name: '老祭酒', star: 3, stats: [44, 30, 58, 50, 70], traits: [['布道', 66, 70], ['医术', 50, 70]], skills: [{ name: '主坛', type: '人心', min: 10, max: 20, text: '祭天效果 +10% 到 +20%' , trigger: '事件（祭天时）', cost: '无冷却；报喜不报忧，汇报太平道坏消息时会粉饰' }], character: ['狂信'], faith: 100, por: 'a4', fame: '虚构人物。太平道坛升到 2 级后来投。报喜不报忧。', advisorAcc: 75, origin: 'tan2' },
  { ref: 'zhoucang', name: '周仓', star: 4, stats: [60, 86, 30, 20, 60], traits: [['武艺', 80, 85], ['统兵', 55, 85]], skills: [{ name: '扛刀随主', type: '战阵', min: 30, max: 60, text: '主将阵亡率 −30% 到 −60%' , trigger: '野战、攻城、守城（随主将出阵）', cost: '无冷却；只对他认定的主公生效' }], character: ['只服强者'], faith: 60, por: 't1', fame: '演义人物：《三国演义》写他是关羽的扛刀将，正史无此人。③ 前后传闻：兵员 ≥ 1,500 且打赢一仗。', yanyi: true, origin: 'n3' },
  { ref: 'peiyuanshao', name: '裴元绍', star: 3, stats: [50, 70, 20, 10, 40], traits: [['武艺', 62, 70], ['山路', 60, 70]], skills: [{ name: '熟知山路', type: '谋略', min: 1, max: 2, text: '山地行军每旬多走 1 到 2 格' , trigger: '经营（山地行军）', cost: '无冷却；行军路上 20% 劫掠，压力 +3' }], character: ['贪'], faith: 40, por: 't2', fame: '演义人物：《三国演义》第二十八回的山寨头目。⑤ 传闻：选了「弃城入山」或威望 ≥ 250。', yanyi: true, origin: 'n5' },
  { ref: 'taihang', name: '太行余部头目', star: 3, stats: [62, 66, 44, 30, 62], traits: [['统兵', 58, 70], ['山路', 55, 70]], skills: [{ name: '聚众太行', type: '人心', min: 20, max: 40, text: '山寨招募寨众 +20% 到 +40%' , trigger: '经营（山地招募）', cost: '无冷却' }], character: ['豪勇'], faith: 60, por: 'a5', fame: '虚构人物。⑥ 派兵救广宗后结识，不加入，是「投黑山」线的引路人。', ally: true, origin: 'n6' },
]
export const RANDOM_NAMES = ['王大', '李二郎', '赵石头', '孙小乙', '钱铁', '周黑', '吴老三', '郑书', '冯匠', '陈医', '褚狗儿', '卫樵', '蒋七', '沈郎中', '韩猎户', '杨铁匠', '朱木匠', '秦巫', '许货郎', '何屠']
export const TRAIT_POOL = ['农事', '营造', '冶铁', '军械', '医药', '武艺', '统兵', '游说', '侦察', '布道', '理政', '剑术']
export const CRAFT_TRAITS = ['冶铁', '军械', '营造', '医药', '酿酒']
export const FEE = { 1: 30, 2: 80, 3: 200, 4: 500 }
export const SALARY = { 1: 5, 2: 10, 3: 20, 4: 35, 5: 60 }
export const STAR_ODDS = [[100, [60, 35, 5, 0]], [300, [40, 45, 13, 2]], [Infinity, [25, 45, 23, 7]]]

export const NODES = [
  { id: 0, name: '积累期', from: 0, to: 14, fuCap: 0, month: ['光和六年十月', '光和七年正月'] },
  { id: 1, name: '① 甲子起事', from: 14, to: 17, fuCap: 3, month: '二月' },
  { id: 2, name: '② 开仓聚众', from: 17, to: 22, fuCap: 4, month: '三月' },
  { id: 3, name: '③ 朝廷反扑', from: 22, to: 27, fuCap: 5, month: '四月' },
  { id: 4, name: '④ 长社之围', from: 27, to: 32, fuCap: 6, month: '五月' },
  { id: 5, name: '⑤ 颍川溃散', from: 32, to: 37, fuCap: 7, month: '六至七月' },
  { id: 6, name: '⑥ 广宗危局', from: 37, to: 44, fuCap: 9, month: '八至十月' },
  { id: 7, name: '⑦ 下曲阳与幕终', from: 44, to: 48, fuCap: 10, month: '十一至十二月' },
]
export const NODE_INTRO = {
  1: { art: 'n1', lines: ['唐周告密，马元义在洛阳被车裂。', '大贤良师提前起事，三十六方同时起兵，头裹黄巾。', '你率乡里信众攻进了县城，县令就跪在县署门口。'], history: '《后汉书·皇甫嵩传》：「一时俱起，皆著黄巾为标帜。」' },
  2: { art: 'n2', lines: ['各地黄巾攻破郡县，烧官府，开仓廪。', '城门外，流民一拨接一拨地涌来。', '人越多，粮越紧。'], history: '《后汉书·皇甫嵩传》：「所在燔烧官府，劫略聚邑。」' },
  3: { art: 'n3', lines: ['何进屯兵都亭，灵帝解除党锢。', '卢植北讨张角，皇甫嵩、朱儁讨颍川。', '追剿压力开始每旬上涨。'], history: '《后汉书·灵帝纪》：中平元年三月，以何进为大将军。' },
  4: { art: 'n4', lines: ['波才大败朱儁，把皇甫嵩围在长社。', '张曼成传令：你带本部北上，守一个营区。', '风，越来越大。'], history: '《后汉书·皇甫嵩传》：「贼依草结营，会大风，嵩……纵火大呼。」' },
  5: { art: 'n5', lines: ['长社火起，波才大败。', '南阳太守秦颉斩了神上使张曼成。', '局势由攻转守。'], history: '《后汉书·朱儁传》：「南阳太守秦颉击杀曼成。」' },
  6: { art: 'n6', lines: ['卢植围张角于广宗。', '军师说「大贤良师大破官军」，城里却有逃兵回来。', '有人开始偷偷摘下黄巾。'], history: '《后汉书·皇甫嵩传》：「角先已病死。」' },
  7: { art: 'n7', lines: ['皇甫嵩在下曲阳击杀张宝，朱儁攻破宛城。', '最后一波官军向你的县城压来。', '十二月，改元中平。'], history: '《后汉书·灵帝纪》：十二月，改元中平。' },
}
// 七个节点大事件（第四节「大事件抉择」），超时按史实选项代选（R-22-18）
export const MAJOR = [
  { id: 'M1', node: 1, title: '县令怎么处置', body: '县令被绑在县署门口，满城百姓都在看你。', history: '起事各地「杀长吏」者多，亦有留用者。', advisor: '杀了立威最快，可百姓未必服。', options: [
    { label: '杀了立威', text: '威望 +30，道心 −5', effects: [{ k: 'prestige', v: 30 }, { k: 'daoXin', v: -5 }] },
    { label: '放了', text: '道心 +8 → 官军会来得早些', effects: [{ k: 'daoXin', v: 8 }], delayed: { afterXun: 6, text: '因你放了县令，他带官军回来了', effects: [{ k: 'pressure', v: 15 }] } },
    { label: '留用做幕僚', text: '得一名会理政的人（被俘的县丞），忠诚低', effects: [], grant: 'xiancheng' }], history_option: 0 },
  { id: 'M2', node: 2, title: '城门外的流民', body: '城门外来了一大批流民，扶老携幼，求一口饭吃。', advisor: '收下的人越多，下旬的粮越紧。', options: [
    { label: '全收', text: '信众 +600，粮 −400', effects: [{ k: 'followers', v: 600 }, { k: 'grain', v: -400 }] },
    { label: '只收青壮', text: '兵员 +200，道心 −4', effects: [{ k: 'soldiers', v: 200 }, { k: 'daoXin', v: -4 }] },
    { label: '分粮送走', text: '粮 −200，威望 +15', effects: [{ k: 'grain', v: -200 }, { k: 'prestige', v: 15 }] }], history_option: 0 },
  { id: 'M3', node: 3, title: '张曼成传令交粮', body: '神上使从宛城派人来，要你交粮一千石。', advisor: '上面要的东西，给少了怕被记下。', options: [
    { label: '照交', text: '粮 −1,000，威望 +20', effects: [{ k: 'grain', v: -1000 }, { k: 'prestige', v: 20 }] },
    { label: '交一半', text: '粮 −500', effects: [{ k: 'grain', v: -500 }] },
    { label: '不交', text: '留下粮 → 以后张曼成不救你', effects: [], flag: 'noHelpFromZhang' }], history_option: 1 },
  { id: 'M4', node: 4, title: '长社：在哪里扎营', body: '你带本部到了长社城下，波才让你负责一个营区。', advisor: '营在草里，最怕火。', options: [
    { label: '依草结营（史实）', text: '和大营连成一片', effects: [], flag: 'camp:grass' },
    { label: '靠水扎营', text: '抗火，但受潮、士气低', effects: [{ k: 'morale', v: -5 }], flag: 'camp:water' },
    { label: '离大营远扎', text: '能保全本部，波才视你为叛徒', effects: [{ k: 'prestige', v: -10 }], flag: 'camp:far' }], history_option: 0, campaign: 'changshe' },
  { id: 'M5', node: 5, title: '神上使死后，何去何从', body: '张曼成死了，赵弘在宛城收拢余众。', advisor: '去宛城人多势众，可宛城迟早要被围。', options: [
    { label: '去宛城投赵弘', text: '威望 +20 → 宛城守城战', effects: [{ k: 'prestige', v: 20 }], flag: 'toWan' },
    { label: '固守本县', text: '单独撑住一波围攻', effects: [{ k: 'pressure', v: 10 }] },
    { label: '弃城入山', text: '资源带走一半，走向山贼线', effects: [], flag: 'toMountain' }], history_option: 1 },
  { id: 'M6', node: 6, title: '广宗危局', body: '广宗被围，大贤良师病重的消息传开了。', advisor: '消息若是传开，人心就散了。', options: [
    { label: '派兵北援广宗', text: '兵员 −30% → 可能救下张梁', effects: [{ k: 'soldiersPct', v: -30 }], flag: 'savedGuangzong' },
    { label: '封锁消息', text: '短期稳住 → 一旦暴露道心大降', effects: [], delayed: { afterXun: 3, text: '因你封锁了广宗的消息，事情败露了', effects: [{ k: 'daoXin', v: -15 }] } },
    { label: '如实公布', text: '道心 −8，军师可信度上升', effects: [{ k: 'daoXin', v: -8 }] }], history_option: 1 },
  { id: 'M7', node: 7, title: '幕终：最后一战之前', body: '下曲阳失守，宛城被破。官军压向你的县城。', advisor: '城守不住了，得想后路。', options: [
    { label: '开城投降', text: '走向「受招安」', effects: [], flag: 'surrender' },
    { label: '死守到底', text: '压力 +10', effects: [{ k: 'pressure', v: 10 }] },
    { label: '突围北上', text: '兵员 −20%', effects: [{ k: 'soldiersPct', v: -20 }], flag: 'breakout' }], history_option: 1 },
]
export const ORIGINS = [
  { key: 'taiping', name: '太平道起事', art: 0, playable: true, text: '乡里道堂暗中传教，二月起事攻占县城。' },
  { key: 'bandit', name: '落草为寇', art: 1, playable: false, text: '设计意图：占山为寨，劫商道、收山钱，在官府和黄巾之间左右逢源。' },
  { key: 'refugee', name: '流民起义', art: 2, playable: false, text: '设计意图：没有城，只有一圈车营；饥饿是最大的敌人，靠拔营与落脚求活。' },
  { key: 'village', name: '乡民起义', art: 3, playable: false, text: '设计意图：一乡四里，靠乡望与分田凝聚人心，守土而不远征。' },
  { key: 'official', name: '朝廷官臣', art: 4, playable: false, text: '设计意图：站在官府一边，按政绩与上官信任升迁，平乱也可能被诬陷。' },
  { key: 'gentry', name: '豪强领主', art: 5, playable: false, text: '设计意图：坞堡与部曲，靠家声与徒附，乱世里待价而沽。' },
]
// 长社五段（第十七节）
export const CHANGSHE = [
  { seg: 1, title: '出征', text: '本部出城北上，城里的兵力少了一大截。', art: 1, options: ['带全部兵马（战果大，本城危险）', '只带一半'] },
  { seg: 2, title: '围城', text: '长社城下黄旗连营。你的营区扎在哪里，早已定下。', art: 2, options: ['依原定营地扎下', '连夜改扎到水边'] },
  { seg: 3, title: '夜风', text: '风声渐紧，军师说今夜风向有变。', art: 3, options: ['加派夜哨', '不理'] },
  { seg: 4, title: '火起', text: '官军纵火，火借风势烧进营寨。', art: 4, options: ['救火', '突围', '反冲城门（豪赌）'] },
  { seg: 5, title: '骑兵来援', text: '一支骑兵从烟里冲出，旗上写着「曹」。', art: 5, options: ['截击', '撤退'] },
]
// 普通战：补充篇第二十五节，四类 × 三段 × 两个选项；rule 是本段正解的判定（引擎里按敌情算）
export const BATTLE_SEGS = {
  raid: [
    { title: '列阵', text: '乡勇在村口拿锄头堵路。', options: ['喊话劝散，不伤乡人', '直接冲散'], rule: 'a' },
    { title: '接战', text: '有几户人家关门顶住。', options: ['围而不打，等他们开门', '破门搜粮'], rule: 'men300' },
    { title: '决胜', text: '粮装上了车。', options: ['留一成给乡里', '全部拉走（多得一成粮，压力 +5）'], rule: 'a' }],
  wubao: [
    { title: '列阵', text: '坞堡墙高，墙头有弓手。', options: ['弓手对射压住墙头', '盾阵直抵墙下'], rule: 'bow200' },
    { title: '接战', text: '坞门紧闭。', options: ['撞门', '绕到后墙架梯'], rule: 'engine' },
    { title: '决胜', text: '坞内部曲开始动摇。', options: ['喊降：降者不杀', '一鼓作气攻进去'], rule: 'talk50' }],
  bandit: [
    { title: '列阵', text: '草寇占着山口。', options: ['分兵绕后', '正面压上'], rule: 'path40' },
    { title: '接战', text: '草寇佯退。', options: ['追', '不追，稳住'], rule: 'b' },
    { title: '决胜', text: '草寇头目想逃。', options: ['派武力最高的人去截', '放他走，收拢降卒'], rule: 'war70' }],
  siege: [
    { title: '列阵', text: '官军在城外列阵。', options: ['闭门不出，城头放箭', '出城迎击'], rule: 'plan' },
    { title: '接战', text: '官军架梯攀城。', options: ['滚木礌石砸下去', '弓弩齐射'], rule: 'gate5' },
    { title: '决胜', text: '官军攻势减弱。', options: ['开门追击', '守住不动'], rule: 'over12' }],
}
export const DEFENSE_PLANS = [
  { key: 'closed', name: '闭门坚守', text: '守城地利 ×1.2；城外田地任由劫掠（被攻那旬良田不产粮）' },
  { key: 'sortie', name: '出城迎击', text: '野战，不吃地利；赢了多抓俘虏、威望 +5' },
  { key: 'inner', name: '弃外保内', text: '守城地利 ×1.1；城外田地照常产粮（适合田多、城防一般）' },
  { key: 'tribute', name: '屈膝纳贡', text: '不打，交出存粮 10%，兵不损失，威望 −10' },
]
// 旧占位（保留给没有类型的战斗）
export const NORMAL_SEGS = [
  { title: '列阵', text: '敌军在前方列阵，弓弩手藏在盾后。', options: ['弓手先射乱其阵', '直接推进'] },
  { title: '接战', text: '两军相接，敌阵一翼开始松动。', options: ['猛攻松动的一翼', '稳住阵脚'] },
  { title: '决胜', text: '敌军开始后退。', options: ['全力追击', '收兵清点'] },
]
export const ENDINGS = [
  { key: 'zhaoan', name: '受招安', text: '转为「降将」，进入官臣体系，但永远不被信任。' },
  { key: 'heishan', name: '北上投黑山', text: '北上太行山联合其他余部，延续黄巾线。' },
  { key: 'luocao', name: '落草为寇', text: '转入山贼线，可以再受招安。' },
  { key: 'liucuan', name: '率部流窜', text: '无城开局，带残部寻找新根据地。' },
]

// 地块布局：见 layouts.js（据点版图设计.md）
export const ZONES = {
  yamen:   { name: '县寺区', allow: ['fu', 'wuku', 'fuku', 'keshe'], unlock: 1 },
  granary: { name: '仓区', allow: ['granary', 'fuku', 'wuku'], unlock: 1 },
  altar:   { name: '坛与经堂', allow: ['tan', 'jingtang'], unlock: 1 },
  market:  { name: '市', allow: ['market', 'jiufang', 'keshe'], unlock: 1 },
  ward:    { name: '里', allow: ['house', 'porridge', 'hospital', 'keshe', 'jiufang'], unlock: 1 },
  gate:    { name: '城门', allow: ['gate'], unlock: 1 },
  corner:  { name: '角楼', allow: ['tower'], unlock: 3 },
  camp:    { name: '营区', allow: ['campus', 'jianghu', 'hospital', 'majiu'], unlock: 2 },
  works:   { name: '工坊区', allow: ['smith', 'craft', 'jianghu'], unlock: 3 },
  refugee: { name: '城门外', allow: ['shelter', 'porridge'], unlock: 2 },
  ridge:   { name: '岗', allow: ['fengsui'], unlock: 3 },
  pond:    { name: '陂塘', allow: ['bitang'], unlock: 2 },
  field:   { name: '田', allow: ['farm', 'caiyuan'], unlock: 1 },
  fort:    { name: '山寨', allow: ['shanzhai'], unlock: 3 },
  xiang:   { name: '乡', allow: ['chapel', 'tan', 'house', 'hidepit'], unlock: 0 },
  xfield:  { name: '乡田', allow: ['farm', 'caiyuan'], unlock: 0 },
}
import { START_SITES, COUNTY_MAP, worldSites } from './geo.js'
export { START_SITES, worldSites }
import { readFileSync } from 'node:fs'
export const LAYOUTS = JSON.parse(readFileSync(new URL('./layouts_full.json', import.meta.url), 'utf8'))

// 郡图与据点：见 geo.js（郡图与出身选址.md）
export const SITES = worldSites('xialu')
export const CONST = { xunHours: 5, policyCap: 12, policyPerXun: 6, rationFollower: 40, tithePer1000: 80, refugeeBase: 150, pressureCoef: [0.3, 0.5, 1, 1.5, 2, 2, 2.5, 2.5], campaignPower: [400, 400, 600, 900, 1000, 1000, 1300, 1500], campaignCooldown: 3 }

export function makeConfig() {
  return { version: '2026-11-28.server', buildings: BUILD, buildingTiers: BUILDING_TIERS, zones: ZONES, regulation: REGULATION, chapelWhitelist: CHAPEL_WHITELIST, defensePlans: DEFENSE_PLANS, countyWhitelist: COUNTY_WHITELIST, units: UNITS, scale: SCALE, quality: QUALITY,
    talents: TALENTS.map(({ advisorAcc, ...t }) => t), nodes: NODES, nodeIntro: NODE_INTRO, origins: ORIGINS, layouts: LAYOUTS, startSites: START_SITES, countyMap: COUNTY_MAP, changshe: CHANGSHE, endings: ENDINGS, constants: CONST,
    resNames: { grain: '粮', coin: '钱帛', wood: '木石', iron: '铁', weapon: '兵器', bow: '弓', crossbow: '弩', armor: '甲', followers: '信众', soldiers: '兵员', wine: '酒' },
    statNames: { daoXin: '道心', pressure: '追剿压力', prestige: '威望', policy: '政令点' } }
}
export { EVENTS }

export const CONFIG = makeConfig()
