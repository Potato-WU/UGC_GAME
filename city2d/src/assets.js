// game3d/serve.mjs accepts PNG URL suffixes only. Both URLs contain identical WebP bytes.
export function imageUrl(path){
  const legacy=['localhost','127.0.0.1'].includes(location.hostname)&&location.port==='5180'
  return legacy?path+'.png':path
}
