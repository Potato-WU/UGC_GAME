// 生成第二十二节「建筑 1–10 级数值表」（第一幕）的 markdown，也导出 BUILDINGS 给模拟脚本用。
// 规则：钱帛 ×1.2 / 级（渠帅府 ×1.25），粮草 ×1.1 / 级，木石 = 钱帛 × 0.4，工期 ×1.25 / 级，效果 ×1.2 / 级；5、10 级是里程碑。
const g = l => 1.2 ** (l - 1);
const r10 = v => Math.round(v / 10) * 10;
const r1 = v => (Math.round(v * 10) / 10).toString();
const fmtMin = m => (m < 60 ? `${Math.round(m)} 分` : `${(m / 60).toFixed(1).replace(/\.0$/, '')} 小时`);
const FU_GATE = { 3: '①', 4: '②', 5: '③', 6: '④', 7: '⑤', 8: '⑥', 9: '⑥', 10: '⑦' };

export const BUILDINGS = [
  { name: '渠帅府', money: 400, grain: 300, min: 30, fu: true, unlock: '①（开局 1 级）',
    eff: l => `其他建筑上限 ${l} 级，信众容量 +${l * 500}，工匠队 ${l >= 10 ? 3 : l >= 5 ? 2 : 1} 支，人才名册 ${3 + l} 人${FU_GATE[l] ? `；${FU_GATE[l]} 起可升到此级` : ''}` },
  { name: '太平道坛', money: 200, grain: 100, min: 10, unlock: '①', eff: l => `信众 +${r10(60 * g(l))} / 旬${l === 5 ? '；★ 可组建黄巾力士' : ''}${l === 7 ? '；可组建符水死士' : ''}${l === 10 ? '；★ 符水每旬多 1 次' : ''}` },
  { name: '太平经堂', money: 180, grain: 80, min: 8, unlock: '①', eff: l => `布道效果 +${Math.round(20 * g(l))}%${l === 5 ? '；★ 可同时派 2 名弟子' : ''}${l === 10 ? '；★ 布道不增加追剿压力' : ''}` },
  { name: '民居', money: 100, grain: 50, min: 5, unlock: '①', eff: l => `信众容量 +${r10(500 * g(l))}` },
  { name: '官仓', money: 150, grain: 0, min: 8, unlock: '②', eff: l => `粮草上限 +${r10(4000 * g(l))}${l === 5 ? '；★ 粮草损耗减半' : ''}` },
  { name: '粥棚', money: 120, grain: 100, min: 6, unlock: '②', eff: l => `每旬耗粮 ${r10(150 * g(l))}，道心 +${r1(3 * g(l))} / 旬，流民投奔 +${r10(100 * g(l))} / 旬` },
  { name: '校场', money: 220, grain: 150, min: 10, unlock: '②', eff: l => `征兵 ${r10(80 * g(l))} 人 / 旬，训练槽 ${1 + Math.floor((l - 1) / 3)} 个（每槽 ${100 + 20 * l} 人），操练上限 ${Math.floor((l + 1) / 2)} 级` },
  { name: '集市驿站', money: 100, grain: 60, min: 8, unlock: '②', eff: l => `钱帛 +${r10(150 * g(l))} / 旬，侦察 +${10 + 2 * (l - 1)}%${l === 3 ? '；可雇工匠' : ''}${l === 5 ? '；★ 黑市买铁' : ''}${l === 10 ? '；★ 商队情报：提前一旬知道官军动向' : ''}` },
  { name: '城门', money: 300, grain: 200, min: 15, unlock: '③', eff: l => `城防 +${r10(300 * g(l))}${l === 5 ? '；★ 瓮城：攻城方首轮 −20%' : ''}` },
  { name: '箭楼', money: 250, grain: 100, min: 12, unlock: '③', eff: l => `城防 +${r10(150 * g(l))}，守城战力 +${10 + 2 * (l - 1)}%` },
  { name: '铁匠铺', money: 300, grain: 100, min: 15, unlock: '③', eff: l => `兵器 ${r10(30 * g(l))} 件 / 旬（耗等量铁）${l >= 5 ? `；甲 ${Math.round(5 * 1.2 ** (l - 5))} 副 / 旬（每副耗铁 3）` : ''}${l === 5 ? '　★' : ''}` },
  { name: '匠作坊', money: 260, grain: 100, min: 12, unlock: '③', eff: l => `弓 ${r10(20 * g(l))} 张 / 旬（耗等量木石）${l >= 5 ? '；云梯、冲车' : ''}${l >= 7 ? `；弩 ${3 + (l - 7)} 张 / 旬（须军械 ≥ 60 的管事，每张耗铁 2、木石 2）` : ''}${l === 5 ? '　★' : ''}` },
  { name: '伤兵营', money: 200, grain: 150, min: 10, unlock: '④', eff: l => `战后救回伤兵 ${30 + 4 * (l - 1)}%${l === 10 ? '；★ 救回的人保留老练度' : ''}` },
];

export function cost(b, l) { // 升到 l 级的成本与工期；渠帅府 1 级开局已有
  if (b.fu) return l === 1 ? null : { money: b.money * 1.25 ** (l - 2), grain: b.grain * 1.1 ** (l - 2), min: b.min * 1.25 ** (l - 2) };
  return { money: b.money * g(l), grain: b.grain * 1.1 ** (l - 1), min: b.min * 1.25 ** (l - 1) };
}

if (typeof process !== "undefined" && process.argv?.includes("--print")) {
  const rows = ['| 建筑 | 级 | 钱帛 | 粮草 | 木石 | 工期 | 效果（★ 为里程碑） | 解锁 |', '| --- | --- | --- | --- | --- | --- | --- | --- |'];
  for (const b of BUILDINGS) for (let l = 1; l <= 10; l++) {
    const c = cost(b, l), cell = v => r10(v).toLocaleString('en-US');
    rows.push(`| ${l === 1 ? b.name : ''} | ${l} | ${c ? cell(c.money) : '—'} | ${c ? cell(c.grain) : '—'} | ${c ? cell(c.money * 0.4) : '—'} | ${c ? fmtMin(c.min) : '开局已有'} | ${b.eff(l)} | ${l === 1 ? b.unlock : ''} |`);
  }
  console.log(rows.join('\n'));
}
