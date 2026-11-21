// Zone indices are shared across the island. Each city names its local districts.
export const zoneNames = ['居住区','商业区','教育医疗区','能源区','政务区','科技区','物流区','港口区','储备区','金融区','劳工宿舍区','游艇码头','公园']
const definitions = [
  ['res_apartment','海湾公寓',360,160,1,0,3,[0,10]],
  ['res_terrace','退台住宅',300,85,2,0,2,[0]],
  ['com_arcade','滨街商廊',410,22,1,0,12,[1,11]],
  ['com_office','光伏玻璃写字楼',560,26,0,2,16,[1,9]],
  ['edu_school','社区学校',460,45,3,2,3,[2,0]],
  ['edu_lab','海洋系统研究所',540,36,1,6,3,[2,5]],
  ['edu_clinic','社区诊所',440,35,3,1,3,[2,4,10]],
  ['edu_server','模块机房',620,18,0,9,4,[5,9]],
  ['ind_depot','转运货仓',510,32,0,1,12,[6,7,8]],
  ['energy_battery','光储配电站',520,12,1,5,5,[3,8]],
  ['energy_turbine','潮机检修站',610,24,1,4,7,[3,7]]
]
export default Object.fromEntries(definitions.map(([key,name,cost,pop,mood,cpu,cash,zones]) =>
  [key,{name,cost,pop,mood,cpu,cash,zones,images:['','_2'].map(s=>'assets/yinwan/'+key+s+'.webp')}]))

export function makeLandmarks(city, entries) {
  return Object.fromEntries(entries.map(([key,name,cost,pop,mood,cpu,cash]) =>
    [key,{name,cost,pop,mood,cpu,cash,zones:[],images:['','_2'].map(s=>'assets/landmarks/'+city+'/'+key+s+'.webp')}]))
}

// A row is a strip parallel to the quay. A dot reserves open water or parkland.
export function makeBlocks(rows) {
  return rows.flatMap((row,j)=>row.split(' ').flatMap((cell,i)=>{
    if(cell==='.') return []
    const [district,key]=cell.split('/')
    return [{id:j*6+i,x:4*i+1.35,y:4*j+1.35,zone:Number(district),type:key||null,level:key?1:0}]
  }))
}

export function makeTile(ground) {
  return (x,y)=>{
    const surface=ground(x,y)
    if(surface==='tile_sea'||surface==='tile_grass') return [surface,false]
    const a=x%4===3,b=y%4===3
    return [a&&b?'tile_cross':a||b?'tile_road':surface,a&&!b]
  }
}

export function streetscape(blocks, sparse=false) {
  return blocks.flatMap(({id,x,y,zone})=>{
    const props=[{x:x+1.2,y:y-.95,key:'prop_lamp',w:18}]
    if(zone!==7&&zone!==8&&zone!==6) props.push({x:x-1.13,y:y+.88,key:'prop_tree',w:49})
    if(id%2===0) props.push({x:x+.98,y:y+1.05,key:'prop_bench',w:32})
    if(id%(sparse?11:4)===1) props.push({x:x-.95,y:y-.9,key:'prop_holo',w:30})
    return props
  })
}

export function makeTraffic({drones=0,ships=0,shore=23,roadEnd=22}) {
  const movingKeys=['prop_person_1','prop_person_2','prop_person_3','prop_car']
  if(drones) movingKeys.push('prop_drone')
  if(ships) movingKeys.push('prop_ship')
  function traffic(t) {
    const items=[]
    for(let i=0;i<32;i++){
      const car=i%5===0,line=3+4*(i%4),p=(t*(car?.85:.29)+i*3.62)%roadEnd
      const u=i%3?p:roadEnd-p
      items.push({x:i%2?line:u,y:i%2?u:line,key:car?'prop_car':'prop_person_'+(1+i%3),w:car?43:15})
    }
    for(let i=0;i<drones;i++){
      const p=(i*3.73+t*(.46+.06*(i%3)))%24
      items.push({x:i%2?p:23-p,y:(i*5.43)%21+.35*Math.sin(t*.38+i),key:'prop_drone',w:22+i%4})
    }
    for(let i=0;i<ships;i++){
      const p=(i*5.7+t*.22)%24
      items.push({x:i%2?p:23-p,y:shore+i%2*.78,key:'prop_ship',w:76})
    }
    return items
  }
  return {movingKeys,traffic}
}
