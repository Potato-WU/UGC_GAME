// 事件场面（策划案补充/事件场面_2026-11-28.md）：事件在事发地点演出来，玩家问人、走近看人，再拍板。
// 人群里每个人是什么由这里按种子定下，只通过 event.probe 一个一个揭开；说法按真相和各人的私心生成（有人说谎）；
// 拍板按「真相 + 揭开了什么 + 选了什么」结算。正式后端照这份数据与规则实现。

const ADV = ctx => ({ id: 'adv', role: '军师', name: ctx.adv?.name || '军师', por: ctx.adv?.por || 'adviser' })
const NPC = (id, role, name, por) => ({ id, role, name, por: 'npc_' + por })
// 每种人走近看到的样子
const KIND = {
  old: ['老弱', '瘦得皮包骨，走路要人扶。'], woman: ['妇孺', '抱着孩子，孩子不哭了，饿得没力气。'], strong: ['青壮', '手上全是茧，肩膀宽，挑得动也打得动。'],
  sick: ['病人', '捂着嘴咳，咳出来的是血丝；身上烫得吓人。'], spy: ['细作', '衣裳破，鞋却是新的；腰里摸出一块郡府的木牌。'],
  wounded: ['伤兵', '腿上的伤烂了，裹伤的布发黑。'], armed: ['带兵器的', '背着一口缺了刃的环首刀，是老兵。'], fake: ['冒充的官军', '黄巾是新扯的布，脖子上有郡兵的戍卒刺字。'], plain: ['空手的溃兵', '刀早丢了，只剩一身烧焦的衣裳。'],
  hungry: ['饿坏的人', '饿得眼发直，是真没吃的了。'], lead: ['带头闹事的', '一直在后头喊，手里没碗——他不是来领粥的。'], agent: ['郡府雇的人', '带头喊的就是他；袖子里掉出几枚新铸的五铢钱。'],
  honest: ['老实领粮的', '规规矩矩排着，手里攥着户籍竹牌。'], double: ['冒领的', '刚领过一回，换了件衣裳又来排。'], eye: ['官府眼线', '不领粮，只是盯着仓门数进出的车。'],
  suspectMole: ['被怀疑的 · 是内奸', '袖里藏着县廷发的竹符，上面写着道堂的人数和你的名字。'], suspectHerring: ['被怀疑的 · 冤枉的', '怀里揣着药包——他真是去县城给娘抓药的。'], mole: ['真正的内奸', '不是被怀疑的那个！鞋底沾着县廷院里的白灰，腰里藏着竹符。'], loyal: ['虔诚的弟子', '手上有烧香烫的疤，念经念得嗓子都哑了。'],
  chief: ['亭长', '靴子新，腰带上挂着亭长的铜印。'], soldier: ['亭卒', '普通亭卒，跟着亭长混口饭吃。'], xianwei: ['县尉的人', '腰牌是县尉府的——他是来盯亭长的。'],
}
const pickN = (r, arr, n) => { const a = arr.slice(), out = []; while (out.length < n && a.length) out.push(a.splice(Math.floor(r() * a.length), 1)[0]); return out }
// 人群：按种类与数量排出 n 个人，外观大致对得上种类，但不全对（得走近看）
function crowd(r, n, kinds, lookOf) {
  const list = []; for (const [k, c] of kinds) for (let i = 0; i < c; i++) list.push(k)
  while (list.length < n) list.push(kinds[kinds.length - 1][0])
  for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [list[i], list[j]] = [list[j], list[i]] }
  return list.slice(0, n).map(k => ({ kind: k, look: lookOf(k, r) }))
}
const LOOK = (k, r) => k === 'woman' ? 'woman' : k === 'old' ? (r() < .5 ? 'priest' : 'farmer') : r() < .5 ? 'farmer' : 'follower'

export const SCENES = {
  // ② 城门外的流民（大事件）
  M2: { place: 'gate', make(r, ctx) { const sick = r() < .6 ? 2 + Math.floor(r() * 2) : 0, spy = r() < .45 ? 1 : 0
      return { figures: crowd(r, 14, [['sick', sick], ['spy', spy], ['strong', 4], ['woman', 4], ['old', 6]], LOOK), facts: { sick, spy } } },
    cast: (f, ctx) => [
      { ...ADV(ctx), say: `仓里的粮只够 ${ctx.grainXun} 旬。收多少人，得想清楚。`, asks: [['收下他们，粮能撑几旬？', `全收的话，只够 ${Math.max(1, ctx.grainXun - 2)} 旬了。`], ['这些人里能出多少兵？', `我看青壮有 ${ctx.lie ? 7 : 4} 个上下，折成人数两百来人。`]] },
      { ...NPC('lz', '里正', '里正老韩', 'lizheng'), say: '我在城门口看了半天，多是南边几个乡逃来的，老的老小的小。', asks: [['有没有病人？', f.sick ? '有几个咳得厉害的，我没敢凑近。' : '看着都还好，就是饿。'], ['有没有面生的、不像逃荒的？', f.spy ? '有一个，衣裳破，鞋倒是新的。人一挤我就没看清是谁。' : '都是附近几个乡的口音。']] },
      { ...NPC('head', '流民头目', '流民头目', 'liumin'), say: '大人行行好，我们都是本分人，给口饭吃就行。', asks: [['有没有病人？', '没有没有，都是饿的！'], ['你们能干什么？', '壮丁能挑能打，女人能织能舂，大人收下不吃亏。']] }],
    extra: [{ label: '收下，病人另搭棚隔开', text: '信众 +560，粮 −450，不会把病带进城', need: 'sick', effects: [['followers', 560], ['grain', -450]] },
      { label: '把细作揪出来，其余全收', text: '信众 +580，粮 −400，威望 +5，追剿 −5', need: 'spy', effects: [['followers', 580], ['grain', -400], ['prestige', 5], ['pressure', -5]] }],
    after(f, seen, opt) { const out = [], takeAll = opt === 0 || opt === 'spy', taken = opt === 0 || opt === 1 || opt === 'sick' || opt === 'spy'
      if (f.sick && takeAll && opt !== 'sick') out.push([2, '流民里的病人把疫病带进了城', [['daoXin', -8], ['followers', -300]]])
      if (f.spy && taken && opt !== 'spy') out.push([2, '混进城的细作把城防报给了郡府', [['pressure', 12]]])
      return out } },
  // ④ 长社的溃兵
  '④-3': { place: 'gate', make(r) { const fake = r() < .5 ? 1 : 0; return { figures: crowd(r, 12, [['fake', fake], ['wounded', 4], ['armed', 4], ['plain', 3]], () => 'follower'), facts: { fake, wounded: 4 } } },
    cast: (f, ctx) => [
      { ...ADV(ctx), say: '长社那边全完了。收下他们，城里多几百张嘴；不收，他们会去投官府或者落草。', asks: [['收下会不会带病进来？', '烧伤的、刀伤的不少，天热，伤口一烂就是疫病。']] },
      { ...NPC('sz', '守门什长', '守门什长', 'wuzhang'), say: '我数了，二十来个，七八个还拖着刀。', asks: [['有没有不对劲的？', f.fake ? '有一个，喊口号喊得比谁都响，可波才渠帅的名号他说错了。' : '都是一身火燎的，假不了。']] },
      { ...NPC('wz', '溃兵伍长', '溃兵伍长', 'wuzhang'), say: '我们都是波才渠帅的兵，火是从草里烧起来的，跑出来的就这些。', asks: [['你认得每一个人吗？', '认得，都是一个营的兄弟。']] }],
    extra: [{ label: '先收伤兵进伤兵营，其余照收', text: '兵员 +300，信众 +200，粮 −550，不起疫病', need: 'wounded', effects: [['soldiers', 300], ['followers', 200], ['grain', -550]] },
      { label: '揪出冒充的，再收下其余的', text: '兵员 +280，信众 +200，粮 −500，追剿 −5', need: 'fake', effects: [['soldiers', 280], ['followers', 200], ['grain', -500], ['pressure', -5]] }],
    after(f, seen, opt) { return f.fake && (opt === 0 || opt === 1 || opt === 'wounded') ? [[2, '冒充溃兵的郡兵探子溜回去报信了', [['pressure', 12]]]] : [] } },
  // 粥棚前闹事
  G1: { place: 'porridge', make(r) { const agent = r() < .45; return { figures: crowd(r, 11, [[agent ? 'agent' : 'lead', 1], ['hungry', 10]], LOOK), facts: { agent, lead: 1 } } },
    cast: (f, ctx) => [
      { ...ADV(ctx), say: '先把人稳住，粮的事再想办法。', asks: [['是真饿还是有人挑事？', '真饿是真的，可推棚柱这种事，往往有人带头。']] },
      { ...NPC('gs', '粥棚管事', '粥棚管事', 'cangli'), say: '锅是真见底了。可今天这闹法不对，有人在后头喊。', asks: [['谁先推的棚柱？', '一个穿灰短褐的，我没看清脸，就在人堆里。']] },
      { ...NPC('ns', '闹事的饥民', '饥民', 'naoshi'), say: '黄天也不管饭！我们要粮！', asks: [['谁带的头？', '没人带头！大家一起推的！']] }],
    extra: [{ label: '只抓带头的，其余照常放粥', text: '粮 −120，道心 +2，威望 +3', need: 'lead', effects: [['grain', -120], ['daoXin', 2], ['prestige', 3]] }],
    after(f, seen, opt) { const out = []; if (opt === 'lead' && f.agent) out.push([0, '审了带头的：是郡府花钱雇来煽动的', [['pressure', -5]]]); if (f.agent && opt === 0) out.push([2, '郡府雇的人又在别处煽动', [['daoXin', -4]]]); return out } },
  // 抓到官军斥候：一个人，搜三处
  G8: { place: 'gate', spots: ['搜衣襟', '看鞋底', '看手'], make(r) { const letter = r() < .6, north = r() < .7; return { figures: [{ kind: 'scout', look: 'farmer' }], facts: { letter, north }, spot: [letter ? ['信', '衣襟里缝着一封信：县丞写给郡府的，讲城里的兵数。'] : ['衣襟', '衣襟里什么也没有，只有几个铜板。'], north ? ['红泥', '鞋底是红泥——只有北岗那边有这种土，郡兵就驻在北岗。'] : ['黄泥', '鞋底是黄泥，南边路上的土。'], ['茧', '虎口有一层硬茧，是拿刀的手，不是挑盐的。']] } },
    cast: (f, ctx) => [
      { ...ADV(ctx), say: '留着他比杀了有用。', asks: [['他可信吗？', '他说什么都别信，搜他的身。']] },
      { ...NPC('xl', '巡逻伍长', '巡逻伍长', 'wuzhang'), say: '在北岗下抓的。他说自己是卖盐的，可身上一粒盐都没有。', asks: [['在哪抓的？', '北岗下的柳林子边上。']] },
      { ...NPC('ch', '斥候', '被抓的人', 'chihou'), say: '小人就是个卖盐的！冤枉啊！', asks: [['从哪来的？', '南边，宛城那边过来的！']] }],
    extra: [{ label: '拿信对质，逼他供出县丞', text: '追剿 −6，威望 +5，县丞的事坐实了', need: 0, ok: f => f.letter, effects: [['pressure', -6], ['prestige', 5]], flag: 'xianchengExposed' }],
    after() { return [] } },
  // ① 闭门的大户：三处可看
  '①-3': { place: 'manor', spots: ['爬邻家屋顶看院里', '数墙头的家丁', '绕到后巷看看'], make(r) { const grain = 800 + Math.round(r() * 7) * 100, guards = 6 + Math.floor(r() * 10), back = r() < .5
      return { figures: crowd(r, 5, [['soldier', 5]], () => 'follower'), facts: { grain, guards, back }, spot: [['存粮', `院里三座粮囤，堆得冒尖，少说也有 ${grain} 石。`], ['家丁', `墙头墙后一共 ${guards} 个家丁，${guards > 10 ? '有弓' : '只有棍棒'}。`], back ? ['后巷', '后巷停着两辆大车，车上蒙着草席——像是要连夜运走。'] : ['后巷', '后巷空着，后门从里面闩死了。']] } },
    cast: (f, ctx) => [
      { ...ADV(ctx), say: '城里的人都看着。抢了他们，别的富户会逃；不动，又显得我们怕了。', asks: [['硬打要折多少人？', `墙头上的家丁有 ${ctx.lie ? 4 : f.guards} 个，硬冲要折几十人。`]] },
      { ...NPC('gj', '管家', '管家', 'guanjia'), say: '我家主人病了，见不得客。院里也没多少存粮，都给前些日子的官差拿走了。', asks: [['后门开着吗？', '后门早就封了，大人放心。']] },
      { ...NPC('lj', '邻居', '隔壁老汉', 'lizheng'), say: '他家前天还在往里搬粮，一车一车的。', asks: [['他家还会怎么样？', f.back ? '昨夜后巷有车轱辘响，我没敢出去看。' : '门关得死死的，谁也不让进。']] }],
    extra: [{ label: '先堵住后巷，再劝他捐粮', text: '粮 +600，钱帛 +150，威望 +3', need: 2, effects: [['grain', 600], ['coin', 150], ['prestige', 3]], ok: f => f.back },
      { label: '点破存粮数，逼他捐一半', text: '粮 +一半存粮，追剿 +2', need: 0, effects: f => [['grain', Math.round(f.grain / 2)], ['pressure', 2]] }],
    after(f, seen, opt) { return f.back && opt === 1 ? [[1, '大户连夜从后巷把粮运出城，投了郡府', [['pressure', 5], ['grain', -200]]]] : [] } },
  // ② 开仓那一天
  '②-1': { place: 'granary', make(r) { const eye = r() < .5 ? 1 : 0; return { figures: crowd(r, 13, [['double', 3], ['eye', eye], ['honest', 9]], LOOK), facts: { eye, double: 3 } } },
    cast: (f, ctx) => [
      { ...ADV(ctx), say: '先定好规矩再放，来的人少些，但都留得住。', asks: [['按什么定规矩？', '按户籍。可户籍烧了一半，只能现造。']] },
      { ...NPC('cl', '仓吏', '仓吏', 'cangli'), say: '照户籍发，户籍上旬烧了一半，小人也认不全。', asks: [['有人冒领吗？', '小人……小人没留意。']] },
      { ...NPC('lz', '里正', '里正老韩', 'lizheng'), say: '有人排了两回队，我看见了，换了件衣裳又来。', asks: [['还有别的吗？', f.eye ? '仓门对面那个不领粮的，站了一早上了。' : '没别的，就是人多。']] }],
    extra: [{ label: '按户造册，赶走冒领的', text: '信众 +850，省下粮 300，道心 +2', need: 'double', effects: [['followers', 850], ['grain', 300], ['daoXin', 2]] },
      { label: '把官府眼线扣下，再按户发', text: '信众 +800，追剿 −6', need: 'eye', effects: [['followers', 800], ['pressure', -6]] }],
    after(f, seen, opt) { return f.eye && opt !== 'eye' && opt !== 1 ? [[1, '官府眼线把开仓放粮的事报了上去', [['pressure', 8]]]] : [] } },
  // 积累期 · 形迹可疑的弟子（军师对抗与告密 第一节）：被怀疑的不一定是内奸
  '积5': { place: 'tan', make(r, ctx) { const M = ctx.mole || {}, ex = !!M.exists, sm = !!M.suspectIsMole
      const figures = crowd(r, 4, [[ex && !sm ? 'mole' : 'loyal', 1], ['loyal', 3]], () => 'follower'); figures.unshift({ kind: sm ? 'suspectMole' : 'suspectHerring', look: 'follower', tag: '被怀疑的' })
      return { figures, facts: { ex, sm } } },
    cast: (f, ctx) => [
      { ...ADV(ctx), say: '宁可错疑，不可放过。当然，冤枉了好人，别人也会寒心。', asks: [['怎么知道是不是他？', '派人盯一旬，或者走近了看看他身上带着什么。']] },
      { ...NPC('dz', '大弟子', '大弟子', 'lizheng'), say: '他这阵子常往县城跑，回来袖里有钱。', asks: [['还有别人可疑吗？', f.ex && !f.sm ? '说来也怪，有个弟子这几天不大说话，夜里也不在铺上。' : '别人都还本分。']] },
      { ...NPC('yi', '被怀疑的弟子', '被怀疑的弟子', 'liumin'), say: '我是去给娘抓药的！师父明鉴！', asks: [['钱是从哪来的？', f.sm ? '卖……卖柴得的。' : '娘攒下的，叫我去买药。']] }],
    extra: [{ label: '把真正的内奸扣下', text: '告密的线断了；威望 +5', need: ['mole', 'suspectMole'], effects: [['prestige', 5]] }],
    after(f, seen, opt) { return opt === 0 && !f.sm ? [[1, '关起来的弟子是冤枉的，弟子们寒了心', [['daoXin', -3]]]] : [] } },
  // 积累期 · 亭长来查「妖道」
  '积1': { place: 'tan', make(r) { const xw = r() < .5; return { figures: crowd(r, 3, [['chief', 1], [xw ? 'xianwei' : 'soldier', 1], ['soldier', 1]], () => 'follower'), facts: { xw } } },
    cast: (f, ctx) => [
      { ...ADV(ctx), say: '亭长俸禄微薄，给他些好处，他未必想多事。', asks: [['塞钱稳妥吗？', ctx.lie ? '稳妥，亭长一个人说了算。' : '亭长一个人好办，就怕他身边有别人的眼睛。']] },
      { ...NPC('tz', '亭长', '亭长', 'tingzhang'), say: '听说你这里夜里聚众念经？本亭长也不想多事……', asks: [['那您要怎样才不多事？', '今年收成不好，家里揭不开锅啊。']] },
      { ...NPC('lr', '邻人', '隔壁老汉', 'lizheng'), say: '亭长常来，倒是那两个亭卒，有一个面生。', asks: [['哪个面生？', f.xw ? '高个子那个，我在县尉府门口见过他。' : '都见过，是亭里的老人。']] }],
    extra: [{ label: '当着县尉的人藏经，私下给亭长塞钱', text: '钱帛 −100，风声 −12，不留把柄', need: 'xianwei', effects: [['coin', -100], ['pressure', -12]] }],
    after(f, seen, opt) { return f.xw && opt === 0 ? [[2, '县尉的人把你给亭长塞钱的事报了上去', [['pressure', 15]]]] : [] } },
}

// ---------- 规则 ----------
export function makeScene(cardId, r, ctx) {
  const D = SCENES[cardId]; if (!D) return null
  const m = D.make(r, ctx)
  return { cardId, place: D.place, figures: m.figures, facts: m.facts, spot: m.spot || null, cast: D.cast(m.facts, ctx), probes: 3, seen: {} }
}
const seenKinds = sc => new Set(Object.values(sc.seen).map(s => s.kind))
export function probe(sc, idx) {
  if (sc.probes <= 0) return { err: '看不过来了，该拍板了' }
  if (sc.seen[idx]) return { ok: true, ...sc.seen[idx] }
  const D = SCENES[sc.cardId]
  let kind, label, text
  if (D.spots) { if (!sc.spot[idx]) return { err: '没有这一处' }; kind = 'spot' + idx; [label, text] = sc.spot[idx] }
  else { const f = sc.figures[idx]; if (!f) return { err: '那里没人' }; kind = f.kind; [label, text] = KIND[f.kind] || ['', ''] }
  sc.probes--; sc.seen[idx] = { kind, label, text }
  return { ok: true, ...sc.seen[idx] }
}
// 看出来才有的办法：need 是种类名（揭开过这种人）或 spots 的序号（看过这一处），ok 再看真相
function extraOk(sc, e) {
  const has = typeof e.need === 'number' ? !!sc.seen[e.need] : Array.isArray(e.need) ? e.need.some(k => seenKinds(sc).has(k)) : seenKinds(sc).has(e.need) || (e.need === 'lead' && seenKinds(sc).has('agent'))
  if (!has) return [false, '还没看出来']
  if (e.ok && !e.ok(sc.facts)) return [false, '看过了，用不上']
  return [true, '']
}
export function sceneView(sc, nOpt) {
  const D = SCENES[sc.cardId]
  return { place: sc.place, figures: sc.figures.map(f => ({ look: f.look, tag: f.tag || null })), spots: D.spots || null, cast: sc.cast, probes: sc.probes, seen: sc.seen,
    extra: (D.extra || []).map((e, k) => { const [ok, why] = extraOk(sc, e); return { option: nOpt + k, label: e.label, text: e.text, ok, why } }) }
}
// 拍板：返回要加的效果与延后的后果。opt 为原选项序号，或 ≥ nOpt 的场面新办法
export function resolveScene(sc, opt, nOpt) {
  const D = SCENES[sc.cardId]; let effects = [], key = opt, flag = null
  if (opt >= nOpt) { const e = D.extra[opt - nOpt]; if (!e) return { err: '没有这个办法' }; const [ok, why] = extraOk(sc, e); if (!ok) return { err: why }
    effects = typeof e.effects === 'function' ? e.effects(sc.facts) : e.effects; key = typeof e.need === 'number' ? 'spot' + e.need : Array.isArray(e.need) ? e.need[0] : e.need; flag = e.flag || null }
  const later = D.after(sc.facts, seenKinds(sc), key)
  return { extra: opt >= nOpt, effects, later, flag, label: opt >= nOpt ? D.extra[opt - nOpt].label : null }
}
