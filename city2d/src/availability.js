onmessage=async ({data})=>{
  try{postMessage((await fetch('./cities/'+encodeURIComponent(data)+'.js',{method:'HEAD'})).ok)}
  catch{postMessage(false)}
}
