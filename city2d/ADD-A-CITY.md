# 添加一座城邦

从 `src/registry.js` 查城邦 id 和国家 id。国家地图会探测对应模块，点击开放城邦后按 `#city/<id>` 导入配置。一个国家的目录和建筑库就绪后，加入下一座城市只需新增该城模块和独有素材。可以直接对照 `src/cities/tieheng.js` 和 `src/catalog/beigang.js`。

## 四个并行任务的写入边界

- `src/cities/<自己的城邦>.js` 放城市布局、初始经济、文字与独有地标。
- `src/catalog/<自己的国家>.js` 放全国复用的可建建筑。一个国家由同一任务维护。
- `src/countries/<自己的国家>.js` 默认导出城邦 id 到 `[横向百分比,纵向百分比]` 的映射，原点在国家插画左上。20 个点位已预设。
- `assets/<自己的国家>/` 放地面、通用建筑、空地、脚手架、人物、车辆及道具。
- `assets/landmarks/<自己的城邦>/` 放本城地标的一、二级贴图。

这五处是扩城任务的全部写入范围。公共 UI、引擎和固定清单由本步骤提供。转换时可从已有原画路径直接读取。

## 城市模块

使用具名导出。铁衡用 24×24 地图和 6×6 个街区，布局中的 `'-0'` 表示居住区空地，城市模块自行把这种简写展开成引擎读取的 `blocks`。

| 导出 | 格式与用途 |
| --- | --- |
| size、camera | 地图列数、行数与相机中心，各为两个数字 |
| base、tile(x,y) | base 是地图外围重复平铺的贴图键。tile 对每格返回 `[贴图键,是否水平翻转]`。可按坐标划分雪地、沙地、草地、岛岸、海域、河渠和道路，用 decor 放有高度的山丘 |
| zones、blocks | 分区名称数组，以及稳定顺序的地块数组。每块含 id、x、y、zone、type、level。zone 是分区下标，空地用 null 和 0，已有建筑用建筑键和等级 1。已上线的地块应保留顺序，存档按位置恢复 |
| decor | 静态道具数组，每项为 `{x,y,key,w}`。w 是缩放前的屏幕像素宽度 |
| movingKeys、traffic(t) | 可选。前者列出需要预载的动画贴图键，后者按秒数返回与 decor 同格式的移动对象 |
| landmarks | 键到建筑定义的对象，与国家建筑库使用相同格式。地标的 images 指向本城目录。在 blocks 中放置独有建筑 |
| widths、labels、glows、snowfall | 可选。建筑键到显示宽度的映射、常显名称的建筑键数组、顶灯发光的建筑键数组、飘雪开关 |
| role、weather、panorama、intelIcon | 城邦定位、天气文字、可选桌面远景路径及情报按钮贴图键（默认 prop_holo） |
| initial | 起始 cash、cpu、mood、pop |
| task | type、title、upgrade、cash、cpu、rewardName。提供至少一块允许建造目标建筑的空地。空地用尽时可升级同类一级建筑完成任务 |
| archive、intel | 各为一组 `[标题,正文]`，用于档案和城市情报 |
| messages、ai | 非空播报数组。ai 含 name、portrait、greeting 和 advice。portrait 是 assets/ui 下的立绘键，advice 的两段文字分别回答建设和供能问题，财政回答读取实时资源 |

例如铁衡的主要配置片段如下。

```js
export const size = [24, 24]
export const camera = [11.6, 10.5]
export const base = 'tile_snow'
export const initial = { cash: 4800, cpu: 1280, mood: 78, pop: 9000000 }
export const task = {
  type: 'res_apartment_1', title: '建造第一座公寓楼', upgrade: '升级一座现有公寓楼',
  cash: 300, cpu: 50, rewardName: '安居补助'
}
```

## 建筑库与素材

国家建筑模块默认导出对象。每个建筑键对应 `{name,cost,pop,mood,cpu,cash,zones,images}`。cost 为建设费，升级费为其两倍。pop、mood 为完工增量，cash、cpu 为每分钟基础产出。升级后每分钟产出翻倍。zones 列出本国统一约定的分区下标，空数组表示只允许预置和升级。images 数组依次给出一、二级 WebP 路径，均相对 index.html。

```js
export default {
  res_house: {
    name: '独栋住宅', cost: 288, pop: 120, mood: 1, cpu: 0, cash: 2, zones: [0],
    images: ['assets/beigang/res_house.webp', 'assets/beigang/res_house_2.webp']
  }
}
```

文件名用小写英文和下划线。采用 tile_、prop_、lm_、res_、com_、edu_、energy_ 等前缀。每国提供 plot_empty 和 plot_scaffold。建筑通常输出宽 400 px，上限建议 512 px，地面 192 px、道具 128 px。地面绘制尺寸是 130×66，用少量重叠避免格缝。画布保留真实 alpha，裁去透明冗边，两级建筑共用底座中心。

在项目目录运行转换器。末尾数字为最大宽度，等比缩小。默认使用本机 Chrome，可设 CHROME_PATH 指向 Edge 或 Chromium 可执行文件。

```powershell
node tools/to-webp.mjs "D:/原画/住宅.png" assets/chisha/res_house.webp 400
```

转换器同时生成指定预览服务器使用的兼容文件；配置中始终填写 .webp。发布用的普通静态服务器只需打包 .webp。

## 四国共用的视觉基准

采用 2.5D 等距手绘插画，以铁衡的独栋住宅、道路和透明塔为比例参照。向下约 30°，地面呈 2:1 菱形，两条水平轴向左右下方延伸，建筑竖线保持竖直。主体侧面略暗，屋顶与朝光面较亮，底部留柔和接触阴影。沿结构转折用细而低对比的描边。大面积材料保持中低饱和度，集中在窗户、灯带和全息装置使用亮色。近未来 AGI 设施融入本地建筑，二级建筑沿用一级的尺度和视角，用附楼、设备或楼层体现升级。

| 国家 | 地形、材料与灯光 |
| --- | --- |
| 北港 | 寒冷雪地，灰蓝钢结构与浅色石材，冷蓝白光带，窗内少量琥珀暖光 |
| 赤沙 | 沙漠与绿洲，土色厚墙、圆顶和现代金属塔，金橙暖光。光热塔与油田构成工业轮廓 |
| 银湾 | 岛屿、海面与海堤，玻璃摩天楼和空中连廊，全息行情采用青色与银白霓虹 |
| 青原 | 大河与农田，阶梯式住宅、垂直农场、大坝和高铁，暖黄灯光搭配青绿植被 |

从国家地图和直达链接各进入一次。检查地块点击、拖动缩放、建造升级、刷新后的工期与资源、AI 和档案，再切到另一座城确认存档隔离。首屏图片传输总量应在 5 MB 内。

