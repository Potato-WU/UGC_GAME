export const zones = ['居住区','商业金融区','科教区','能源区','中央政务区']
export const blocks=[]
const layout=[
  ['energy_smr','energy_smr','edu_school','edu_institute','edu_datacenter','com_office'],
  ['ind_factory','-3','edu_institute','-2','edu_school','com_shop_1'],
  ['res_house','-0','lm_palace','lm_tower','-1','com_office'],
  ['res_apartment_1','res_house','lm_parliament','lm_court','com_shop_1','-1'],
  ['-0','res_house','-0','lm_aicore','lm_maglev','com_office'],
  ['res_apartment_1','-0','edu_hospital','res_house','-0','res_apartment_1']
]
layout.forEach((row,j)=>row.forEach((type,i)=>{
  const empty=type.startsWith('-')
  const zone=empty?Number(type[1]):j<2&&i<2?3:j<2&&i<5?2:i>=4&&j<5?1:i>=2&&i<4&&j>=2&&j<5?4:0
  blocks.push({id:j*6+i,x:i*4+1.35,y:j*4+1.35,zone,type:empty?null:type,level:empty?0:1})
}))
  const decor=[]
  function prop(x,y,key,w){decor.push({x,y,key,w})}
  for(let j=0;j<6;j++)for(let i=0;i<6;i++){
    const x=i*4,y=j*4;prop(x+.1,y+2.35,'prop_pine',62);prop(x+2.53,y+.4,'prop_lamp',18)
    if((i+j)%2)prop(x+2.5,y+2.4,'prop_bench',39)
    if((i+j)%3===0)prop(x+.15,y+.2,'prop_holo',32)
  }
  prop(1.8,21.7,'tile_canal',115)
export const archive=[['定位','政务与 AI 监督中心，镜海北岸制造强国的首都。'],['人口','基准人口 900 万'],['产业结构','政务与公共服务 30% · 商业金融 30% · 科研教育 25% · 高端制造 15%'],['城市分区','中央政务区、东侧商业金融区、北侧大学与研究院、西北能源区、西侧与南侧居住区。'],['供能','两座小型模块化核反应堆接入全城区域供热网。'],['城市科技','透明塔全息滚动 AI 决策日志。地下磁悬浮环线连接城区，清雪机器人维护冬季道路。'],['居民生活','公务员、工程师和大学生众多，生活严谨。冬季漫长，地下商业街发达。'],['市长','柯岚，前宪政法官，以程序正义著称。']]
export const messages=['铁衡北区供暖负荷上升 6%。建议新建一座研究院。','磁悬浮环线正常。通勤高峰已过。','透明塔日志已归档。监督链完整。']
export const task={type:'res_apartment_1',title:'建造第一座公寓楼',upgrade:'升级一座现有公寓楼',cash:300,cpu:50,rewardName:'安居补助'}
export const initial={cash:4800,cpu:1280,mood:78,pop:9000000}
export const role='首都',weather='❄ 冬季　−12°',snowfall=true
export const size=[24,24],camera=[11.6,10.5],base='tile_snow'
export function tile(x,y){const rx=x%4===3,ry=y%4===3;return [rx&&ry?'tile_road_cross':rx||ry?'tile_road':(x+y)%7===0?'tile_plaza':base,rx&&!ry]}
export {decor}
export const movingKeys=['prop_robot','prop_car','prop_person_1','prop_person_2','prop_person_3','prop_drone']
export function traffic(t){const items=[]
    for(let k=0;k<35;k++){const line=3+4*(k%5),step=.3+((t*(k%4===0?.9:.34)+k*7.33)%22.5),v=k%2?step:23-step
      const key=k%7===0?'prop_robot':k%4===0?'prop_car':'prop_person_'+(1+k%3)
      items.push({x:k%3?line:v,y:k%3?v:line,key,w:key==='prop_car'?42:key==='prop_robot'?33:14})
    }
items.push({x:(t*.6)%24,y:11+Math.sin(t*.17)*3,key:'prop_drone',w:40});return items}
export const widths={lm_tower:202},glows=['lm_tower','lm_aicore'],labels=['lm_palace','lm_tower','lm_parliament','lm_court']
export const landmarks={
  "lm_palace": {
    "name": "执政官府",
    "cost": 800,
    "pop": 30,
    "mood": 2,
    "cpu": 2,
    "cash": 6,
    "zones": [],
    "images": [
      "assets/landmarks/tieheng/lm_palace.webp",
      "assets/landmarks/tieheng/lm_palace_2.webp"
    ]
  },
  "lm_parliament": {
    "name": "联省议院",
    "cost": 640,
    "pop": 30,
    "mood": 2,
    "cpu": 2,
    "cash": 6,
    "zones": [],
    "images": [
      "assets/landmarks/tieheng/lm_parliament.webp",
      "assets/landmarks/tieheng/lm_parliament_2.webp"
    ]
  },
  "lm_court": {
    "name": "宪政法院",
    "cost": 800,
    "pop": 30,
    "mood": 2,
    "cpu": 2,
    "cash": 6,
    "zones": [],
    "images": [
      "assets/landmarks/tieheng/lm_court.webp",
      "assets/landmarks/tieheng/lm_court_2.webp"
    ]
  },
  "lm_tower": {
    "name": "透明塔",
    "cost": 640,
    "pop": 30,
    "mood": 2,
    "cpu": 2,
    "cash": 6,
    "zones": [],
    "images": [
      "assets/landmarks/tieheng/lm_tower.webp",
      "assets/landmarks/tieheng/lm_tower_2.webp"
    ]
  },
  "lm_aicore": {
    "name": "治理中枢",
    "cost": 800,
    "pop": 30,
    "mood": 2,
    "cpu": 2,
    "cash": 6,
    "zones": [],
    "images": [
      "assets/landmarks/tieheng/lm_aicore.webp",
      "assets/landmarks/tieheng/lm_aicore_2.webp"
    ]
  },
  "lm_maglev": {
    "name": "磁悬浮站",
    "cost": 640,
    "pop": 30,
    "mood": 2,
    "cpu": 2,
    "cash": 6,
    "zones": [
      4
    ],
    "images": [
      "assets/landmarks/tieheng/lm_maglev.webp",
      "assets/landmarks/tieheng/lm_maglev_2.webp"
    ]
  }
}
export const ai={name:'枢衡',portrait:'ai_shuheng',greeting:'监督链已接通。',advice:['检查居住区空地。优先建设公寓楼。完工后领取安居补助。','双堆运行。维持供热网负荷监测。扩建研究院，提升算力。']}
export const intel=[['供暖','北区供暖负荷上升 6%。'],['交通','地下磁悬浮环线运行正常。'],['气象','气温 −12°，间歇性小雪。']]
export const panorama='assets/beigang/city_panorama.webp'
