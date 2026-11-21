// Indexes are shared by the five Chisha cities so build menus agree with zoning.
export const sectors = ['居住区','商业区','金融区','政务区','老城','能源区','资源区','工业区','港口区','物流区','矿区','军事区','绿洲','农业区','温室区']

function building(key, name, zones, cost, pop, mood, cpu, cash) {
  const path = 'assets/chisha/' + key
  return [key, {name, zones, cost, pop, mood, cpu, cash, images:[path+'.webp', path+'_2.webp']}]
}

export default Object.fromEntries([
  building('res_house','庭院民居',[0,4,12],280,100,2,0,2),
  building('res_flat','遮阳公寓',[0],370,180,1,0,4),
  building('com_shop','凉廊商铺',[0,1,4,9],390,24,1,0,12),
  building('com_office','资源贸易所',[1,2,8],540,35,0,1,18),
  building('edu_lab','材料研究院',[2,3,7,10,14],490,36,2,7,3),
  building('edu_school','工程学院',[0,3,6,10],590,72,3,5,3),
  building('edu_data','沙漠数据中心',[2,3,5,8,11,14],560,20,0,10,3),
  building('edu_clinic','社区诊所',[0,3,4,11,12],420,38,4,1,3),
  building('ind_works','自动分选厂',[7,9,10],570,32,0,3,13),
  building('energy_storage','储能站',[5,6,7,8,11,13,14],620,12,1,6,7),
  building('energy_grid','配电站',[5,6,7,9,10,13],510,12,0,5,6),
  building('ind_depot','白墙货仓',[1,7,8,9],415,24,0,1,12),
  building('ind_pump','抽油机组',[6],600,22,0,2,15),
  building('res_farm','滴灌农庄',[12,13,14],390,60,2,1,8)
])

// A null cell reserves open terrain. Empty buildable cells have a zone but no type.
export function streets(layout) {
  const blocks = [], decor = []
  layout.forEach((row,j) => row.forEach((cell,i) => {
    if (!cell) return
    const [zone,type=null] = cell
    const x=i*4, y=j*4
    blocks.push({id:j*6+i,x:x+1.35,y:y+1.35,zone,type,level:type?1:0})
    decor.push({x:x+2.55,y:y+.3,key:'prop_lamp',w:20})
    if ([0,1,2,3,4,12,13,14].includes(zone)) {
      decor.push({x:x+.1,y:y+2.4,key:'prop_palm',w:55})
      if ((i+j)%2===0) decor.push({x:x+2.45,y:y+2.5,key:'prop_bench',w:36})
    } else {
      decor.push({x:x+.2,y:y+2.45,key:'prop_holo',w:26})
    }
    if ((i+j)%3===0) decor.push({x:x+.1,y:y+.1,key:'prop_holo',w:31})
  }))
  return {blocks,decor}
}

export function monument(city,key,name,energy=false) {
  const file='assets/landmarks/'+city+'/'+key
  return {name,zones:[],cost:energy?760:660,pop:36,mood:energy?1:3,cpu:energy?7:3,cash:energy?9:6,
    images:[file+'.webp',file+'_2.webp']}
}

export function landscape(base,water,farms) {
  return (x,y) => {
    if (water.some(([x0,y0,x1,y1])=>x>=x0&&x<=x1&&y>=y0&&y<=y1)) return ['tile_water',false]
    const rx=x%4===3, ry=y%4===3
    if (rx||ry) return [rx&&ry?'tile_cross':'tile_road',rx&&!ry]
    if (farms.has(Math.floor(y/4)*6+Math.floor(x/4))) return ['tile_farm',false]
    return [base,false]
  }
}

export function movement(tile, freight, ships) {
  const vehicle=freight?'prop_truck':'prop_car'
  const movingKeys=[vehicle,'prop_drone','prop_person_1','prop_person_2','prop_person_3']
  if (ships) movingKeys.push('prop_ship')
  function traffic(t) {
    const items=[]
    for (let k=0;k<34;k++) {
      const driving=k%4===0, line=3+4*(k%5)
      const step=(t*(driving?.76:.26)+k*5.37)%23
      const v=k%2?step:23-step
      const x=k%3?line:v, y=k%3?v:line
      if (tile(Math.round(x),Math.round(y))[0]==='tile_water') continue
      items.push({x,y,key:driving?vehicle:'prop_person_'+(1+k%3),w:driving?46:15})
    }
    items.push({x:(t*.52)%23,y:10+Math.sin(t*.18)*3,key:'prop_drone',w:34})
    for(let k=0;k<ships;k++) items.push({x:20.25+k%2*2,y:(t*.17+k*4.8)%24,key:'prop_ship',w:95})
    return items
  }
  return {movingKeys,traffic}
}
