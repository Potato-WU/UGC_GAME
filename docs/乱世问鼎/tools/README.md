# 《乱世问鼎》策划用脚本

都是纯 Node 脚本，不需要安装依赖。

| 脚本 | 做什么 | 用法 |
| --- | --- | --- |
| `sim_act1.mjs` | 第一幕数值模拟：太平道玩家从节点 ① 跑到 ⑦，按每天上线 1 / 2 / 4 次分三种玩家，各跑 N 局取中位数，对照策划案第十八节的目标 | `node sim_act1.mjs 200`（现稿）<br>`node sim_act1.mjs 200 fix v2 v3`（第三轮校准：补齐开仓/征粮/供奉等缺口 + 建筑 30 级制 + 讨伐按节点固定） |
| `gen_building_table.mjs` | 按第二十二节的升级规则生成太平道建筑 1–10 级数值表 | `node gen_building_table.mjs --print` |
| `build_maps.mjs` | 在 219 年州郡原图上叠加标注，生成 `images/` 里的四张专题地图 | 先把维基共享资源的 [Jian'an_Commanderies.svg](https://commons.wikimedia.org/wiki/File:Jian%27an_Commanderies.svg) 下载到 `ref/han_219_commanderies.svg`，脚本里的 Edge 路径按本机修改，再 `node build_maps.mjs` |

模拟里的玩家是「贪心」的（有钱就建、有点就用），比真人笨，结论看方向不看个位数。
