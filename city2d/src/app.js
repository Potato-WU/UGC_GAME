import {imageUrl} from './assets.js'
import {cities,countries} from './registry.js'
import {entry,config,country,available,fallbackCountry} from './session.js'
﻿import {state,names,zones,choices,spec,rates,order,tick,save,upgraded,asset} from './city.js'
import {cityMap} from './map.js'
const $=id=>document.getElementById(id)
const format=n=>Math.floor(n).toLocaleString('zh-CN')
const menu=[['city','城邦'],['country','国家'],['world','镜海'],['affairs','政务'],['ai','AI'],['bag','背包']]
$('nav').innerHTML=menu.map(([k,n])=>'<button data-act="'+k+'" class="'+(k==='city'?'active':'')+'"><i><img src="'+imageUrl('assets/ui/ui_btn_'+k+'.webp')+'" alt=""></i>'+n+'</button>').join('')
let map,selected=null,layer='city',noticeTimer,priorFocus,dialog=''
const {messages,ai}=config
function toast(s){$('toast').textContent=s;$('toast').classList.add('show');clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('toast').classList.remove('show'),2200)}
function open(title,cat,body,kind=''){if($('sheet').hidden)priorFocus=document.activeElement;dialog=kind;$('panelTitle').textContent=title;$('category').textContent=cat;$('content').innerHTML=body;$('sheet').hidden=$('veil').hidden=false;$('sheet').querySelector('button').focus({preventScroll:true})}
function close(){dialog='';selected=null;$('sheet').hidden=$('veil').hidden=true;priorFocus?.focus?.({preventScroll:true})}
function rows(arr){return '<dl class="detail">'+arr.map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+v+'</dd></div>').join('')+'</dl>'}
function btn(act,label){return '<button class="cmd" data-act="'+act+'">'+label+'</button>'}
function housingTask(){
  const plot=state.lots.find(b=>b.job?.type===config.task.type&&!b.level)||state.lots.find(b=>!b.job&&!b.type&&choices[b.zone].includes(config.task.type))
  if(state.apartment||plot)return {done:state.apartment>0,plot,title:config.task.title}
  const apartments=state.lots.filter(b=>b.type===config.task.type)
  return {done:apartments.some(b=>b.level===2),plot:apartments.find(b=>b.level===1),title:config.task.upgrade}
}
function update(){
  $('cash').textContent=format(state.cash);$('cpu').textContent=format(state.cpu);$('level').textContent='等级 '+(1+Math.floor(state.xp/100));$('xp').style.width=state.xp%100+'%';$('population').textContent='人口　'+(state.pop/10000).toFixed(2).replace(/\.00$/,'')+'万'
  const {done,title}=housingTask();$('taskTitle').textContent=state.reward?'查看城邦建设进展':done?'领取'+config.task.rewardName:title;$('taskCount').textContent=state.reward?'政务 ›':(done?'1':'0')+' / 1';$('hand').hidden=state.reward
  if(dialog==='lot'&&selected?.job)$('remaining').textContent=Math.max(0,Math.ceil((selected.job.end-Date.now())/1000))+' 秒'
}
function effect(type){const s=spec(type);return '人口 +'+s.pop+'　民意 +'+s.mood+'<br>每分钟 财政 +'+s.cash+' · 算力 +'+s.cpu}
function lot(b){
  selected=b
  if(b.job){open(names[b.job.type]+'施工中',zones[b.zone],'<div class="entry"><img src="'+asset('plot_scaffold')+'" alt=""><div>预计完工时间<br><strong id="remaining">'+Math.max(0,Math.ceil((b.job.end-Date.now())/1000))+' 秒</strong></div></div>','lot');return}
  const types=b.type?[b.type]:choices[b.zone]
  open(b.type?names[b.type]:'选择建筑',zones[b.zone]+'　／　地块 '+String(b.id+1).padStart(2,'0'),types.map(type=>{
    const cost=spec(type).cost*(b.level?2:1),key=b.level===2?upgraded(type):type
    return '<div class="option"><img src="'+asset(key)+'" alt=""><div><strong>'+names[type]+'</strong><small>'+(b.level?'等级 '+b.level+'　':'')+(b.level===2?'已完成扩建':'完工收益')+'</small><small>'+effect(type)+'</small></div>'+(b.level===2?'':('<button class="cmd" data-order="'+type+'" '+(state.cash<cost?'disabled':'')+'>'+(state.cash<cost?'财政不足':b.level?'升级':'建造')+'<br>◈ '+cost+'</button>'))+'</div>'
  }).join('')+'<p>'+(b.level===2?'已达最高等级。':b.level?'升级工期 16 秒，升级后每分钟产出翻倍。':'建造工期 10 秒。完工后即可投入使用。')+'</p>','lot')
}

function archive(){open(entry.name+'城邦档案',country.name+'　／　'+config.role,rows(config.archive))}
function affairs(){open('城邦政务',country.leader+'办公厅',rows([['建设进展','已新建 '+state.built+' 座，已升级 '+state.upgrades+' 座'],['在建工程',state.lots.filter(b=>b.job).map(b=>names[b.job.type]).join('、')||'暂无'],['待建地块',state.lots.filter(b=>!b.type&&!b.job).length+' 块'],['民意',Math.floor(state.mood)+' / 100'],['居民',format(state.pop)+' 人']]))}
function bag(){const r=rates();open('资源背包','财政与算力储备',rows([['财政',format(state.cash)+'　每分钟 +'+r.cash],['算力',format(state.cpu)+'　每分钟 +'+r.cpu],['民意',state.mood.toFixed(1)+'　上限 100'],['人口',format(state.pop)+'　每分钟 +'+r.pop.toFixed(1)],['任务奖励',state.reward?config.task.rewardName+'已领取':config.task.title+'可领'+rewardText()]]))}
const questions=['建设优先级？','供能情况？','报告财政。']
let history=[]
function chat(q){
  if(q!==undefined)history.push([questions[q],[...ai.advice,'当前储备 '+format(state.cash)+'。每分钟收入 '+rates().cash+'。保留建设预算。'][q]])
  open(ai.name,'首席治理 AI　／　在线','<img class="aiimg" src="'+imageUrl('assets/ui/'+ai.portrait+'.webp')+'" alt=""><p>'+ai.greeting+'<br>'+country.leader+'，请下达指令。</p><div class="questions">'+history.slice(-3).map(([s,a])=>'<p><b>'+country.leader+'　</b>'+s+'<br><b>'+ai.name+'　</b>'+a+'</p>').join('')+questions.map((s,i)=>'<button class="preset" data-q="'+i+'">'+s+'</button>').join('')+'</div>')
}
let atlasVersion=0
async function atlas(which,id=entry.country){
  const version=++atlasVersion
  close();layer=which;map?.setActive(which==='city');$('atlas').hidden=which==='city'
  $('game').classList.toggle('atlas-open',which!=='city')
  for(const b of $('nav').children)b.classList.toggle('active',b.dataset.act===which)
  if(which==='city'){window.history.replaceState(null,'','#city/'+entry.id);return}
  const national=which==='country'
  let places
  if(national){
    const pins=(await import('./countries/'+id+'.js')).default
    places=await Promise.all(cities.filter(c=>c.country===id).map(async c=>({...c,xy:pins[c.id],ready:c.id===entry.id||await available(c.id)})))
  }else places=Object.entries(countries).map(([id,c])=>({id,name:c.name,xy:c.pin.map(n=>n*100),ready:true}))
  if(version!==atlasVersion)return
  const title=national?countries[id].name:'镜海四国'
  const buttons=pin=>places.map(({id,name,xy,ready})=>{
    const style=pin?'class="pin" style="left:'+xy[0]+'%;top:'+xy[1]+'%"':''
    return '<button '+style+' data-place="'+name+'" data-id="'+id+'" data-ready="'+ready+'">'+name+(pin?'':'<small>'+(ready?'进入':'建设中')+'</small>')+'</button>'
  }).join('')
  $('atlas').innerHTML='<small>镜海城邦图志</small><h2>'+title+'</h2><div class="atlasmap"><img src="'+imageUrl('assets/ui/'+(national?'map_'+id:'world_map')+'.webp')+'" alt="'+title+'地图">'+buttons(true)+'</div><div class="atlaslist">'+buttons(false)+'</div><p>'+btn('city','返回'+entry.name)+'</p>'
}
function rewardText(){return '财政 '+config.task.cash+'、算力 '+config.task.cpu}
function task(){
  if(state.reward)return affairs()
  const {done,plot}=housingTask()
  if(done){state.reward=true;state.cash+=config.task.cash;state.cpu+=config.task.cpu;save();update();toast('已领取'+rewardText());return}
  if(plot){map?.focus(plot);lot(plot)}
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b){if(e.target===$('veil'))close();return}
 if(b.dataset.order&&selected){if(order(selected,b.dataset.order)){close();update();toast('工程已开工')}else toast('暂时无法开工');return}
 if(b.dataset.q!==undefined){chat(Number(b.dataset.q));return}
 if(b.dataset.place){if(layer==='world')atlas('country',b.dataset.id);else if(b.dataset.ready==='false')toast(b.dataset.place+'建设中');else if(b.dataset.id===entry.id)atlas('city');else location.hash='city/'+b.dataset.id;return}
 const act=b.dataset.act;if(['city','country','world'].includes(act)){atlas(act);return}
 const actions={close,archive,affairs,bag,ai:()=>chat(),task,plus:()=>map?.scale(1.2),minus:()=>map?.scale(1/1.2),intel:()=>open('城市情报',ai.name+'　／　观测',rows([...config.intel,['建设',state.lots.filter(b=>b.job).length+' 项工程正在施工。']]))};actions[act]?.()
})
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(!$('sheet').hidden)close();else if(layer!=='city')atlas('city')}})
document.querySelector('link[rel=icon]').href=imageUrl('assets/ui/ui_btn_city.webp')
document.querySelector('.quick [data-act=archive] img').src=imageUrl('assets/ui/ui_btn_affairs.webp')
if(config.panorama)document.body.style.backgroundImage='url("'+imageUrl(config.panorama)+'")'
document.title='协议纪元 · '+entry.name
const set=(selector,value)=>document.querySelector(selector).textContent=value
set('.edition span',country.name);set('.location h1',entry.name);set('.location small',country.name+'　／　'+config.role)
set('.location p',config.weather);set('.profile strong',country.name+country.leader)
set('.broadcast b','✧ '+ai.name);$('news').textContent=messages[0]
document.querySelector('.profile img').src=imageUrl('assets/ui/leader_'+entry.country+'.webp')
document.querySelector('.profile img').alt=country.name+country.leader
document.querySelector('.task img').src=asset(config.task.type)
document.querySelector('.quick img').src=asset(config.intelIcon||'prop_holo')
$('city').setAttribute('aria-label',entry.name+'城市地图，可拖动、缩放和点击建筑')
tick();update()
if(fallbackCountry)await atlas('country',fallbackCountry)
try{map=await cityMap($('city'),lot);map.setActive(layer==='city');$('loading').hidden=true}catch(e){$('loading').textContent='地图素材加载失败，请刷新重试';console.error(e)}
setInterval(()=>{const jobs=tick();if(jobs.length){toast(names[jobs[0].type]+'已完工');if(selected&&jobs.includes(selected))lot(selected)}update();$('news').textContent=messages[Math.floor(Date.now()/14000)%messages.length]},1000)
addEventListener('pagehide',()=>{tick();save()})

