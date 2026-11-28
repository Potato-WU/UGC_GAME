// 补充篇（第二十三节）新增建筑 1–10 级数值表。规则与 gen_building_table.mjs 相同：
// 钱帛 ×1.2 / 级，粮草 ×1.1 / 级，木石 = 钱帛 × 0.4，工期 ×1.25 / 级，效果 ×1.2 / 级；5、10 级是里程碑（★）。
// node gen_building_table_ext.mjs --print 输出 markdown。
const g = l => 1.2 ** (l - 1)
const r10 = v => Math.round(v / 10) * 10
const fmtMin = m => (m < 60 ? `${Math.round(m)} 分` : `${(m / 60).toFixed(1).replace(/\.0$/, '')} 小时`)

export const NEW_BUILDINGS = [
  { key: 'wuku', name: '武库', money: 350, grain: 150, min: 15, unlock: '①（县城开局 1 级）', tier: 4,
    eff: l => `战后装备回收 +${8 + 2 * (l - 1)}%，换装每百人少耗装备 ${3 + 2 * (l - 1)} 件${l === 5 ? '；★ 弩手、甲士战力 +5%' : ''}${l === 10 ? '；★ 出征部队战后损失 −10%' : ''}` },
  { key: 'fuku', name: '府库', money: 200, grain: 80, min: 10, unlock: '②', tier: 3,
    eff: l => `俸禄支出 −${4 + (l - 1)}%，信众供奉 +${r10(50 * g(l)) / 10}%${l === 5 ? '；★ 赏赐忠诚 +12（原 +10）' : ''}${l === 10 ? '；★ 欠俸时府库垫付 2 旬，不降忠诚' : ''}` },
  { key: 'keshe', name: '客舍', money: 180, grain: 80, min: 8, unlock: '①', tier: 2,
    eff: l => `投奔名单 3 星以上机会 +${Math.round(3 * g(l))}%，劝降成功率 +${l}%${l === 5 ? '；★ 投奔名单每旬 4 人' : ''}${l === 10 ? '；★ 人才名册上限 +2' : ''}` },
  { key: 'fengsui', name: '烽燧', money: 220, grain: 100, min: 12, unlock: '③', tier: 3,
    eff: l => `侦察准确度 +${5 + 2 * (l - 1)}%，军师准确率 +${l}%（最高 95%），讨伐提前 ${l >= 5 ? 2 : 1} 旬预警${l === 5 ? '　★' : ''}${l === 10 ? '；★ 敌方侦察你时，报出的战力 ×1.3' : ''}` },
  { key: 'jianghu', name: '匠户营', money: 240, grain: 120, min: 12, unlock: '②', tier: 3,
    eff: l => `全据点工期 −${3 + (l - 1)}%，城防每旬恢复 +${Math.round(5 * g(l))}%${l === 5 ? '；★ 工匠队 +1' : ''}${l === 10 ? '；★ 取消建造全额返还' : ''}` },
  { key: 'jiufang', name: '酒坊', money: 200, grain: 150, min: 10, unlock: '③', tier: 3,
    eff: l => `酒 ${r10(20 * g(l))} 坛 / 旬（每坛耗粮 5）${l === 5 ? '；★ 宴请可邀传闻人物，拜访成功率 +15%' : ''}${l === 10 ? '；★ 九酝春酒（须酿酒 ≥ 70 的管事），每坛卖钱帛 30' : ''}` },
  { key: 'bitang', name: '陂塘', money: 260, grain: 100, min: 15, unlock: '②', tier: 2,
    eff: l => `城外良田产粮 +${Math.round(5 * g(l))}%${l >= 5 ? '，春旱不减产' : ''}${l === 5 ? '　★' : ''}${l === 10 ? '；★ 养鱼：粮 +100 / 旬' : ''}` },
  { key: 'shanzhai', name: '山寨', money: 300, grain: 200, min: 15, unlock: '③', tier: 3,
    eff: l => `城破时被抢的粮少 ${10 + 4 * (l - 1)}%，被烧的里信众伤亡 −${10 + 5 * (l - 1)}%${l === 5 ? '；★ 城破只烧 1 个里' : ''}${l === 10 ? '；★ 山寨屯粮 1,000，城破也抢不走' : ''}` },
  { key: 'majiu', name: '马厩', money: 300, grain: 250, min: 15, unlock: '第二幕', tier: 4,
    eff: l => `战马上限 ${r10(50 * g(l))} 匹，马匹每旬损耗 −${5 + (l - 1)}%${l === 5 ? '；★ 可训练骑兵' : ''}` },
]
// 菜园不升级（同良田）：每块 60 钱帛、20 木石、5 分钟；粮 +40 / 旬（冬季 +20）；城外最多 4 块
export const GARDEN = { key: 'caiyuan', name: '菜园', coin: 60, grain: 0, wood: 20, min: 5, maxCount: 4, tier: 1 }

export function cost(b, l) { return { money: b.money * g(l), grain: b.grain * 1.1 ** (l - 1), min: b.min * 1.25 ** (l - 1) } }

if (typeof process !== 'undefined' && process.argv?.includes('--print')) {
  const rows = ['| 建筑 | 级 | 钱帛 | 粮草 | 木石 | 工期 | 效果（★ 为里程碑） | 解锁 |', '| --- | --- | --- | --- | --- | --- | --- | --- |']
  for (const b of NEW_BUILDINGS) for (let l = 1; l <= 10; l++) {
    const c = cost(b, l), cell = v => r10(v).toLocaleString('en-US')
    rows.push(`| ${l === 1 ? b.name : ''} | ${l} | ${cell(c.money)} | ${cell(c.grain)} | ${cell(c.money * 0.4)} | ${fmtMin(c.min)} | ${b.eff(l)} | ${l === 1 ? b.unlock : ''} |`)
  }
  console.log(rows.join('\n'))
}
