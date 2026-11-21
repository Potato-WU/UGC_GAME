import {imageUrl} from './assets.js'
import {config,entry,catalog} from './session.js'
const {blocks}=config
export const zones=config.zones
export const names=Object.fromEntries(Object.entries(catalog).map(([k,v])=>[k,v.name]))
export const choices=zones.map((_,i)=>Object.keys(catalog).filter(k=>catalog[k].zones.includes(i)))
export const spec=k=>catalog[k]
export const upgraded=k=>k+'@2'
export function asset(k){
  const [type,level]=k.split('@')
  const url=catalog[type]?.images[level==='2'?1:0] || 'assets/'+entry.country+'/'+type+'.webp'
  return imageUrl(url)
}
const key=entry.id+'.city.v1'
function fresh(){return {...config.initial,xp:0,built:0,upgrades:0,apartment:0,reward:false,last:Date.now(),lots:blocks.map(b=>({...b}))}}
export function restore(){
  const start=fresh()
  try{const s=JSON.parse(localStorage.getItem(key))
    if(s&&s.lots?.length===blocks.length&&['last','cash','cpu','mood','pop','xp','built','upgrades','apartment'].every(k=>Number.isFinite(s[k]))){
      const valid=s.lots.every(b=>b&&(!b.type||names[b.type])&&[0,1,2].includes(b.level)&&(!b.job||(names[b.job.type]&&Number.isFinite(b.job.end))))
      if(valid)return {...start,...s,lots:s.lots.map((b,i)=>({...blocks[i],type:b.type,level:b.level,job:b.job}))}
    }
  }catch{} return start
}
export const state=restore()
export function save(){try{localStorage.setItem(key,JSON.stringify(state))}catch{}}
export function rates(){
  return state.lots.reduce((r,b)=>{if(b.type){const s=spec(b.type);r.cash+=s.cash*b.level;r.cpu+=s.cpu*b.level;r.pop+=s.pop*b.level/35;r.mood+=s.mood*b.level/180}return r},{cash:0,cpu:0,pop:0,mood:0})
}
export function tick(now=Date.now()){
  const jobs=state.lots.filter(b=>b.job&&b.job.end<=now).sort((a,b)=>a.job.end-b.job.end)
  function grow(end){const mins=Math.max(0,end-state.last)/60000,r=rates();for(const k of ['cash','cpu','pop','mood'])state[k]+=r[k]*mins;state.mood=Math.min(100,state.mood);state.last=Math.max(state.last,end)}
  for(const b of jobs){grow(b.job.end);const type=b.job.type;const s=spec(type);if(!b.level){state.built++;if(type===config.task.type)state.apartment++}else state.upgrades++
    b.level++;b.type=type;b.job=null;state.xp+=25;state.pop+=s.pop;state.mood=Math.min(100,state.mood+s.mood)}
  grow(now);save();return jobs
}
export function order(b,type){
  tick();if(b.job||b.level>=2||(b.level?b.type!==type:!choices[b.zone].includes(type)))return false
  const cost=spec(type).cost*(b.level?2:1)
  if(state.cash<cost)return false
  state.cash-=cost;b.job={type,end:Date.now()+(b.level?16000:10000)};save();return true
}
