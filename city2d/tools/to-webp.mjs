import {spawn} from 'node:child_process'
import {writeFile,mkdir,mkdtemp,rm} from 'node:fs/promises'
import path from 'node:path'
import {tmpdir} from 'node:os'
import {pathToFileURL} from 'node:url'

// Chrome renders one local conversion page per input. Batch all images in one session.
export async function convert(jobs){
  const dir=await mkdtemp(path.join(tmpdir(),'city-webp-'))
  try{
    const html=path.join(dir,'encode.html')
    const inputs=jobs.map(([file,,width])=>[pathToFileURL(path.resolve(file)).href,width])
    await writeFile(html,`<body><script>Promise.all(${JSON.stringify(inputs)}.map(async ([url,width])=>{
      const i=new Image(); i.src=url; await i.decode();
      const c=document.createElement('canvas'); c.width=Math.min(i.width,width);
      c.height=Math.max(1,Math.round(i.height*c.width/i.width));
      const ctx=c.getContext('2d');ctx.imageSmoothingQuality='high';ctx.drawImage(i,0,0,c.width,c.height);
      return c.toDataURL('image/webp',.79).split(',')[1]
    })).then(a=>document.body.textContent=JSON.stringify(a))</script>`)
    const child=spawn(process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',
      ['--headless=new','--disable-gpu','--no-sandbox','--allow-file-access-from-files','--user-data-dir='+dir,'--virtual-time-budget=60000','--dump-dom',pathToFileURL(html).href],{windowsHide:true,stdio:['ignore','pipe','ignore']})
    let output=''
    child.stdout.on('data',b=>output+=b)
    await new Promise((ok,fail)=>{child.on('error',fail);child.on('close',n=>n?fail(Error('Chrome exit '+n)):ok())})
    const images=JSON.parse(output.match(/<body>(\[.*?\])<\/body>/s)?.[1]||'null')
    if(images?.length!==jobs.length)throw Error('Chrome did not encode all images')
    for(const [i,[,dest]] of jobs.entries()){
      const bytes=Buffer.from(images[i],'base64')
      if(bytes.toString('ascii',8,12)!=='WEBP')throw Error('Invalid WebP')
      await mkdir(path.dirname(dest),{recursive:true});await writeFile(dest,bytes)
      // The original game3d server only serves image URLs ending in .png.
      await writeFile(dest+'.png',bytes)
    }
  }finally{await rm(dir,{recursive:true,force:true,maxRetries:5,retryDelay:500})}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const [src,dest,w='512']=process.argv.slice(2)
  if(!src||!dest)throw Error('node tools/to-webp.mjs input.png output.webp [width]')
  await convert([[src,dest,Number(w)]])
}
