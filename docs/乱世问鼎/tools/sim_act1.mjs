// 《乱世问鼎》第一幕数值模拟：太平道玩家，大事件期（节点①–⑦），按旬推进。
// 数字全部取自策划案第五、十二、十八节；文档没写的假设在 ASSUME 里标出。
// 用法：node sim_act1.mjs [局数，默认 200] [fix] [v2] [v3]；当前口径是 node sim_act1.mjs 200 fix v2 v3
// 被 import 时：先设 globalThis.SIM_ARGS = ['200','fix','v2','v3'] 再 import，等同命令行参数
const ARGS = globalThis.SIM_ARGS ?? (typeof process !== 'undefined' ? process.argv.slice(2) : []);
const RUNS = Number(ARGS[0] || 200);
const FIX = ARGS[1] === 'fix'; // 加上建议的校准改动
const V2 = ARGS.includes('v2'); // 建筑 30 级制（第一幕 1–10）+ 木石
const GE = V2 ? 1.2 : 1.5;               // 每级效果倍率
const FU_MAX = [3, 4, 5, 6, 7, 9, 10];
const V3 = ARGS.includes('v3'); // 讨伐军按节点固定战力，打退后压力重置到 40
const FIXED_ENEMY = [400, 600, 900, 1000, 1000, 1300, 1500];   // V2：各节点渠帅府最高等级

const ASSUME = {
  xunHours: 5,                 // 1 旬 ≈ 5 小时（政令点恢复规则）
  // 节点在大事件期里的旬区间（7 天 ≈ 33.6 旬，按第三节的现实日分布）
  nodes: ARGS.includes('v3')
    ? [[0, 3], [3, 8], [8, 13], [13, 18], [18, 23], [23, 30], [30, 34]]
    : [[0, 2.4], [2.4, 7.2], [7.2, 12], [12, 16.8], [16.8, 21.6], [21.6, 28.8], [28.8, 33.6]],
  pressureCoef: [0.5, 1, 1.5, 2, 2, 2.5, 2.5],
  campaignBase: [0, 0, 300, 0, 800, 1200, 2000], // 第十八节：官军讨伐节点基数
  enemyTrain: [1.0, 1.0, 1.08, 1.16, 1.16, 1.24, 1.24],
  harvestXun: 13,              // 五月夏收（④ 开始后不久）
  harvest: 4000,
  troopMix: { 道众: 0.6, 刀盾: 0.25, 弩手: 0.15 },
  // —— 以下是文档缺的数，模拟里试的值（建议写回第十八节） ——
  openGranary: 8000,           // ② 开官仓：县城官仓存粮一次性到手
  raidYield: 900,              // 派兵征粮：每次到手，同一乡 3 旬内再征减半
  raidVillages: 3,
  autumnXun: 23,               // 八至九月秋收（⑥ 开始后）
  fieldYield: 2400,            // 粟，1 块田每季
  workersPerField: 50,
  maxNewFields: 8,             // 春耕前最多新开几块田（受县域土地限制，假设）
  grainCapBase: 6000, grainCapPerGranary: 4000,
};
// —— 建议的校准（node sim_act1.mjs 200 fix）——
const CAL = {
  granaryCoin: 1500, granaryFollowers: 800, // 开仓同时得县库钱帛、聚来的流民
  raidCoin: 150,                            // 征粮顺带的钱帛
  tithePer1000: 80,                         // 信众供奉：每千信众每旬钱帛
  campaignCooldown: 3,                      // 讨伐后 3 旬内不再讨伐
  lossPressure: -15,                        // 打输也回落
  enemyVsPower: [0.7, 1.1],                 // 讨伐军按玩家战力 ×0.7–1.1 派，再加节点基数
  enemyBasePower: 0.9,                      // 节点基数每人战力（郡兵、新兵）
  refugeeBase: 150, refugeePerKitchen: 100,  // 流民投奔：每旬基础 + 每级粥棚；粮草够 3 旬口粮才来
  refugeeNodes: [1, 2, 3, 4, 5],             // ②–⑥ 灾荒、战乱时有流民
};

// 玩家类型：每天上线次数 → 每旬可用政令点、收益折损
const PLAYERS = {
  轻度: { loginsPerDay: 1 },
  普通: { loginsPerDay: 2 },
  重度: { loginsPerDay: 4 },
};
function profile(p) {
  const gapXun = 24 / p.loginsPerDay / ASSUME.xunHours;          // 两次上线间隔几旬
  const ptsPerXun = Math.min(12, 6 * gapXun) / gapXun;             // 上限 12 点
  const incomeKeep = Math.min(1, 1.6 / gapXun);                    // 离线收益最多 8 小时 ≈ 1.6 旬
  return { ptsPerXun, incomeKeep };
}

const TARGETS = { // 第十八节：各节点结束时（普通玩家）
  信众: ARGS.includes('v2') ? [[800, 1200], [2000, 3000], [1800, 3500], [1000, 3000], [500, 2500], [1500, 4000], [1000, 4000]] : [[800, 1200], [2000, 3000], [3000, 4500], [3500, 5500], [3500, 6000], [4000, 7500], [4000, 9000]],
  兵员: [[300, 400], [600, 1000], [1200, 2000], [800, 2000], [1000, 2200], [1200, 2800], [1000, 3000]],
  压力: [[5, 15], [20, 35], [40, 60], [50, 70], [60, 85], [70, 90], [80, 100]],
  府级: ARGS.includes('v2') ? [[3, 3], [4, 4], [4, 5], [5, 6], [6, 7], [7, 9], [8, 10]] : [[2, 2], [3, 3], [3, 4], [4, 4], [4, 4], [4, 5], [5, 5]],
  战力: [[150, 250], [400, 700], [800, 1400], [1200, 2000], [1000, 2200], [1400, 3000], [1500, 3500]],
};

// v3 口径的统一目标（策划案第二十二节「统一目标表」，规则 R-22-20）——普通玩家
if (V3) Object.assign(TARGETS, {
  信众: [[600, 1200], [1800, 3000], [1400, 3000], [1000, 2500], [800, 2000], [2000, 3500], [1500, 3000]],
  兵员: [[300, 500], [700, 1100], [1000, 1800], [900, 1600], [900, 1600], [1300, 2200], [1300, 2300]],
  压力: [[5, 15], [20, 40], [50, 80], [50, 80], [40, 80], [50, 85], [60, 90]],
  府级: [[2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 9], [8, 10]],
  战力: [[300, 500], [700, 1100], [900, 1500], [800, 1400], [700, 1300], [1500, 2500], [1500, 2500]],
});

function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32); }

function simulate(type, seed) {
  const r = rng(seed);
  const { ptsPerXun, incomeKeep } = profile(PLAYERS[type]);
  const S = {
    粮: 3000, 钱: 800, 兵: 300, 信众: 600, 道心: 60, 压力: 10,
    b: { 府: 1, 坛: 1, 经堂: 1, 民居: 1, 田: 2, 校场: 0, 市集: 0, 城门: 0, 箭楼: 0, 流民棚: 0, 官仓: 0, 粥棚: 0 },
    新田: 0, 春耕率: 1, 征: [0, 0, 0],
    木: 200, 旧屋: 10,
    弩: 200, 兵器: 300, 操练: 1, 老练: 1.0, 胜: 0, pts: 0, 人物: 1, log: [],
  };
  const cost = { 府: [400, 300], 坛: [200, 100], 经堂: [180, 80], 民居: [100, 50], 校场: [220, 150], 市集: [100, 60], 城门: [300, 200], 箭楼: [250, 100], 流民棚: [40, 0], 官仓: [150, 0], 粥棚: [120, 100] };
  const lvlCost = (k, lv) => V2 ? cost[k].map((c, i) => Math.round(c * (i === 1 ? 1.1 : k === '府' ? 1.25 : 1.2) ** (lv - 1))) : cost[k].map(c => Math.round(c * (k === '府' ? 2 : 1.8) ** (lv - 1)));
  const cap = () => V2 ? 500 + S.b.府 * 500 + (S.b.民居 ? 500 * 1.2 ** (S.b.民居 - 1) : 0) + S.b.流民棚 * 800
                       : 500 + S.b.府 * 1000 + (S.b.民居 ? 500 * (1.5 ** S.b.民居 - 1) / 0.5 : 0) + S.b.流民棚 * 800;
  let curNode = 0;
  const rank = () => (S.信众 >= 7000 ? 4 : S.信众 >= 3000 ? 3 : S.信众 >= 1000 ? 2 : 1);
  function tryBuild(k) {
    const lv = S.b[k] + 1;
    if (k !== '府' && k !== '流民棚' && lv > S.b.府 + (V2 ? 0 : 1)) return false; // 其他建筑上限
    if (V2 && k === '府' && lv > FU_MAX[curNode]) return false;
    if (k === '流民棚' && S.b.流民棚 >= 3) return false;
    if (k === '箭楼' || k === '城门') { if (rank() < 3) return false; }
    const [m, g] = lvlCost(k, Math.max(1, lv - (k === '府' ? 1 : 0)));
    const wood = V2 ? Math.round(m * 0.4) : 0, buy = Math.max(0, wood - S.木) * 2; // 木石不够按 2 钱帛 / 木石买
    if (S.钱 < m + buy || S.粮 < g + 600 || S.pts < 1) return false;
    S.钱 -= m + buy; S.木 = Math.max(0, S.木 - wood); S.粮 -= g; S.pts -= 1; S.b[k] = lv; return true;
  }
  function power(n) {
    const mix = ASSUME.troopMix, men = S.兵;
    const daozhong = men * mix.道众, dao = Math.min(men * mix.刀盾, S.兵器), nu = Math.min(men * mix.弩手, S.弩);
    const rest = men - daozhong - dao - nu;
    const base = (daozhong + rest) * 0.30 + dao * 0.60 + nu * 0.75;
    const train = 1 + (V2 ? 0.05 : 0.08) * (S.操练 - 1);
    const morale = 0.6 + 0.8 * S.道心 / 100, leader = (1 + 70 / 300) * (1 + 60 / 200), disc = 0.8 + (50 + Math.floor(S.道心 / 10) * 5) / 250;
    return base * train * Math.min(3, Math.max(0.3, S.老练 * morale * leader * disc));
  }
  const nodeEnd = [];
  let node = 0, nextCampaign = false, cooldown = 0;
  for (let x = 0; x < (V3 ? 34 : 33.6); x += 1) {
    while (node < 6 && x >= ASSUME.nodes[node][1]) { nodeEnd.push(snap(node)); node++; }
    curNode = node;
    S.pts = Math.min(12, S.pts + ptsPerXun);
    // —— 收入与消耗 ——
    const grainIn = (100 + 80 + 40 * (S.b.田 - 2)) * incomeKeep;
    S.粮 += grainIn - 40 * S.信众 / 100 - 60 * S.兵 / 100 - (S.b.流民棚 ? 0 : 0);
    if (Math.abs(x - ASSUME.harvestXun) < 0.5) S.粮 += ASSUME.harvest;
    if (Math.abs(x - 3) < 0.5) { S.粮 += ASSUME.openGranary; if (FIX) { S.钱 += CAL.granaryCoin; S.信众 += CAL.granaryFollowers; } S.log.push('② 开仓 +' + ASSUME.openGranary); }
    if (Math.abs(x - 7) < 0.5) { const need = S.新田 * ASSUME.workersPerField; S.春耕率 = need ? Math.min(1, S.信众 * 0.5 / need) : 1; }
    if (Math.abs(x - ASSUME.autumnXun) < 0.5) { const g = S.新田 * ASSUME.fieldYield * S.春耕率; S.粮 += g; S.log.push('⑥ 秋收 +' + Math.round(g)); }
    S.钱 += (S.b.市集 ? 150 * GE ** (S.b.市集 - 1) : 0) * incomeKeep + 40 + (FIX ? S.信众 / 1000 * CAL.tithePer1000 * incomeKeep : 0); // 40：零散收入（假设）
    S.信众 += 60 * GE ** (S.b.坛 - 1) * incomeKeep;
    const ration = 40 * S.信众 / 100 + 60 * S.兵 / 100;
    if (FIX && CAL.refugeeNodes.includes(node) && S.粮 >= ration * 3) S.信众 += CAL.refugeeBase + CAL.refugeePerKitchen * S.b.粥棚;
    if (S.b.粥棚) { S.粮 -= 150 * S.b.粥棚; S.道心 += 3; }
    if (S.b.校场) { let t = Math.min(80 * GE ** (S.b.校场 - 1), S.信众 * 0.3); if (V3) t = Math.max(0, Math.min(t, (S.信众 + S.兵) / 2 - S.兵)); S.信众 -= t; S.兵 += t; }
    S.道心 += (50 - S.道心 > 0 ? 2 : -2) - S.b.流民棚;
    if (S.粮 < 0) { S.粮 = 0; S.道心 -= 10; S.信众 *= 0.95; S.兵 *= 0.97; }
    if (S.道心 < 30) S.信众 *= 0.97;
    S.压力 += (S.信众 / 1000) * ASSUME.pressureCoef[node];
    // —— 玩家行动（贪心） ——
    if (V2 && S.旧屋 > 0 && S.pts >= 1) { S.旧屋--; S.木 += 150; S.pts -= 1; } // 拆旧屋
    if (x < 7 && S.新田 < ASSUME.maxNewFields && S.钱 >= 120 && S.pts >= 1) { S.钱 -= 120; S.pts -= 1; S.新田++; }
    const gcap = () => ASSUME.grainCapBase + ASSUME.grainCapPerGranary * S.b.官仓;
    if (S.粮 > gcap() * 0.8) tryBuild('官仓');
    if (V2) tryBuild('府');
    for (const k of ['府', '校场', '市集', '坛', ...(FIX ? ['粥棚'] : []), '民居', '经堂', '城门', '箭楼']) tryBuild(k);
    S.征 = S.征.map(v => Math.max(0, v - 1));
    if (x >= 2.4) for (let v = 0; v < ASSUME.raidVillages && S.pts >= 2 && S.兵 >= 200; v++) {
      if (S.粮 > gcap() * 0.7) break;
      S.pts -= 2; S.粮 += ASSUME.raidYield * (S.征[v] ? 0.5 : 1); if (FIX) S.钱 += CAL.raidCoin; if (V2) S.木 += 50; S.征[v] = 3; S.压力 += 3;
    }
    if (S.信众 > cap() * 0.9) tryBuild('民居') || tryBuild('流民棚');
    let fushui = 0;
    while (S.pts >= 1 && S.粮 > 1500 && fushui < 3 && S.信众 < cap()) { S.粮 -= 200; S.pts -= 1; S.信众 += fushui === 2 ? 40 : 80; S.道心 += fushui === 2 ? 2 : 4; fushui++; }
    S.人物 = rank() >= 2 ? 2 : 1;
    for (let i = 0; i < S.人物 - 1 && S.pts >= 2; i++) { S.pts -= 2; S.信众 += 150 * (1 + 0.2 * S.b.经堂); S.压力 += 2; }
    const tc = [0, 0, 300, 800, 2000, 4500][S.操练 + 1];
    if (tc && S.b.校场 >= (V2 ? 2 * (S.操练 + 1) - 1 : S.操练 + 1) && S.钱 > tc + 200) { S.钱 -= tc; S.操练++; }
    if (S.压力 > 60 && S.钱 > 1500 && S.pts >= 1) { S.钱 -= 500; S.压力 -= 10; S.pts -= 1; } // 贿赂
    S.信众 = Math.min(S.信众, cap());
    S.粮 = Math.min(S.粮, gcap());
    // —— 讨伐 ——
    if (nextCampaign) {
      nextCampaign = false;
      const enemyMen = S.兵 * (0.8 + 0.4 * r()) + ASSUME.campaignBase[node];
      const [lo, hi] = CAL.enemyVsPower;
      const enemy = V3 ? FIXED_ENEMY[node] * (0.85 + 0.3 * r()) : FIX ? power(node) * (lo + (hi - lo) * r()) + ASSUME.campaignBase[node] * CAL.enemyBasePower
                        : enemyMen * 0.65 * ASSUME.enemyTrain[node] * 1.15 * 1.08 * 1.3;
      cooldown = FIX ? CAL.campaignCooldown : 0;
      const wall = (S.b.城门 ? 300 * 1.2 ** (S.b.城门 - 1) : 0) + (S.b.箭楼 ? 150 * 1.2 ** (S.b.箭楼 - 1) : 0);
      const terrain = V3 ? (1 + 0.5 * wall / (wall + 1000)) * (S.b.箭楼 ? 1 + 0.10 + 0.02 * (S.b.箭楼 - 1) : 1)
                         : Math.min(1.5, 1 + (300 * S.b.城门 + 150 * S.b.箭楼) / Math.max(1, S.兵)) * (S.b.箭楼 ? 1.1 : 1);
      const ratio = power(node) * terrain / Math.max(1, enemy);
      const win = ratio >= 1.1 || (ratio > 0.9 && r() < 0.5);
      if (win) { S.兵 -= Math.min(S.兵 * 0.5, enemyMen * 0.25 / ratio); S.压力 = V3 ? Math.min(S.压力, 40) : S.压力 - 30; S.道心 += 8; S.胜++; if (S.胜 >= 3) S.老练 = S.胜 >= 8 ? 1.3 : 1.15; }
      else { S.兵 *= 0.65; S.道心 -= 12; S.压力 -= 15; }
      S.log.push(`${'①②③④⑤⑥⑦'[node]} 讨伐 敌${Math.round(enemyMen)} 比${ratio.toFixed(2)} ${win ? '胜' : '败'}`);
    }
    if (cooldown > 0) cooldown--; else if (S.压力 >= 70) nextCampaign = true;
    if (Math.abs(x - 14) < 0.5) { const w = r() < 0.4; S.道心 += w ? 8 : -12; S.兵 *= w ? 0.85 : 0.6; S.log.push(`④ 长社 ${w ? '未中火攻' : '中火攻'}`); }
    S.道心 = Math.max(0, Math.min(100, S.道心)); S.压力 = Math.max(0, Math.min(100, S.压力));
  }
  nodeEnd.push(snap(6));
  return { nodeEnd, log: S.log };
  function snap(n) { return { 信众: S.信众, 兵员: S.兵, 压力: S.压力, 府级: S.b.府, 战力: power(n), 粮: S.粮, 钱: S.钱, 道心: S.道心 }; }
}

const pct = (a, p) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor((s.length - 1) * p)]; };
export { simulate, PLAYERS, TARGETS, ASSUME, CAL };
const MAIN = typeof process !== 'undefined' && /sim_act1\.mjs$/.test(process.argv[1] || '');
const out = [];
if (MAIN) for (const type of Object.keys(PLAYERS)) {
  const runs = Array.from({ length: RUNS }, (_, i) => simulate(type, i + 1));
  out.push(`\n## ${FIX ? '校准后' : '现稿'}${V2 ? '（30 级制）' : ''} · ${type}（每天上线 ${PLAYERS[type].loginsPerDay} 次，${RUNS} 局，取中位数）\n`);
  out.push('| 节点 | 信众 | 兵员 | 压力 | 府级 | 战力 | 粮 | 钱 | 道心 |');
  out.push('| --- | --- | --- | --- | --- | --- | --- | --- | --- |');
  for (let n = 0; n < 7; n++) {
    const cell = k => {
      const v = Math.round(pct(runs.map(x => x.nodeEnd[n][k]), 0.5));
      const t = TARGETS[k]?.[n];
      return t ? `${v}${v < t[0] ? ' ↓' : v > t[1] ? ' ↑' : ' ✓'}` : `${v}`;
    };
    out.push(`| ${'①②③④⑤⑥⑦'[n]} | ${['信众', '兵员', '压力', '府级', '战力', '粮', '钱', '道心'].map(cell).join(' | ')} |`);
  }
  out.push(`\n例局战报：${runs[0].log.join('；') || '无'}`);
}
if (MAIN) out.push('\n✓ 落在第十八节目标区间内；↓ 低于；↑ 高于（目标是按普通玩家写的）。');
if (MAIN) console.log(out.join('\n'));
