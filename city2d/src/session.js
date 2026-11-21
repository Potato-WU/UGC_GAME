import {cities,countries} from './registry.js'
const requested=cities.find(c=>'#city/'+c.id===location.hash)
export let entry=requested||cities[0]
export let fallbackCountry
export let config
if(requested && requested.id!==cities[0].id && !await available(requested.id)){
  fallbackCountry=entry.country
  entry=cities[0]
}
config=await import('./cities/'+entry.id+'.js')
export const country=countries[entry.country]
export const catalog={...(await import('./catalog/'+entry.country+'.js')).default,...config.landmarks}
export function available(id){
  return new Promise((resolve,reject)=>{
    const worker=new Worker(new URL('./availability.js',import.meta.url))
    worker.onmessage=e=>{worker.terminate();resolve(e.data)}
    worker.onerror=e=>{worker.terminate();reject(e)}
    worker.postMessage(id)
  })
}
addEventListener('hashchange',()=>location.reload())
