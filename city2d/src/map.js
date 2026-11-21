import {state,names,upgraded,asset} from './city.js'
import {config} from './session.js'
const [cols,rows]=config.size
const cells=Array.from({length:rows},(_,y)=>Array.from({length:cols},(_,x)=>config.tile(x,y)))
const extra=[config.base,'plot_empty','plot_scaffold',...cells.flat().map(([key])=>key),...config.decor.map(p=>p.key),...(config.movingKeys||[])]
const textures={}
const pos=(x,y)=>[(x-y)*64,(x+y)*32]
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n))
export async function cityMap(canvas,onSelect){
  await Promise.all([...new Set([...Object.keys(names),...Object.keys(names).map(upgraded),...extra])].map(async key=>{
    const img=new Image();img.src=asset(key);await img.decode();textures[key]=img
  }))
  const ctx=canvas.getContext('2d'),ground=document.createElement('canvas')
  const backgroundTile=document.createElement('canvas')
  backgroundTile.width=128;backgroundTile.height=64
  const sc=backgroundTile.getContext('2d')
  for(const [x,y] of [[0,0],[128,0],[64,32],[0,64],[128,64]])sc.drawImage(textures[config.base],x-65,y-33,130,66)
  const outerPattern=ctx.createPattern(backgroundTile,'repeat')
  const groundOrigin=rows*64+64;ground.width=(cols+rows)*64+128;ground.height=(cols+rows)*32+132
  const g=ground.getContext('2d')
  for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
    const [key,flip]=cells[y][x]
    const [u,v]=pos(x,y);g.save();g.translate(groundOrigin+u,66+v);if(flip)g.scale(-1,1)
    g.drawImage(textures[key],-65,-33,130,66);g.restore()
  }
  let [cx,cy]=config.camera,zoom=.65,W=0,H=0,ratio=1,hit=[],active=true
  const decor=config.decor
  function bounds(){cx=clamp(cx,0,cols-1);cy=clamp(cy,0,rows-1)}
  function resize(){W=canvas.clientWidth;H=canvas.clientHeight;ratio=Math.min(devicePixelRatio||1,2);canvas.width=W*ratio;canvas.height=H*ratio;bounds()}
  const observer=new ResizeObserver(resize);observer.observe(canvas);resize()
  function toScreen(x,y){let [u,v]=pos(x-cx,y-cy);return [W/2+u*zoom,H*.5+v*zoom]}
  function badge(x,y,value,empty){
    ctx.font='600 11px "Microsoft YaHei", sans-serif';const w=ctx.measureText(value).width+18
    ctx.fillStyle=empty?'#f9edd3f5':'#153b39eb';ctx.strokeStyle=empty?'#a77d42':'#b4a17c'
    ctx.beginPath();ctx.roundRect(x-w/2,y-10,w,20,4);ctx.fill();ctx.stroke()
    ctx.textAlign='center';ctx.fillStyle=empty?'#594328':'#fff2d6';ctx.fillText(value,x,y+4)
    return w
  }
  let frame
  function draw(ms){
    if(!active)return
    ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,W,H)
    const [ox,oy]=toScreen(0,0)
    ctx.save();ctx.translate(ox,oy);ctx.scale(zoom,zoom);ctx.fillStyle=outerPattern;ctx.fillRect(-ox/zoom,-oy/zoom,W/zoom,H/zoom);ctx.restore()
    ctx.drawImage(ground,ox-groundOrigin*zoom,oy-66*zoom,ground.width*zoom,ground.height*zoom)
    const items=[...decor],labels=[]
    for(const b of state.lots){
      const key=b.job?'plot_scaffold':b.type===null?'plot_empty':b.level===2?upgraded(b.type):b.type
      items.push({x:b.x,y:b.y,key,w:config.widths?.[b.type]??265,b})
    }
    const t=ms/1000
    items.push(...(config.traffic?.(t)||[]))
    items.sort((a,b)=>a.x+a.y-b.x-b.y);hit=[]
    function sprite(it){
      let [x,y]=toScreen(it.x,it.y);const img=textures[it.key],w=it.w*zoom,h=w*img.height/img.width
      y+=it.b?w*.22:it.key==='prop_pine'?w*.12:0
      if(x+w/2<0||x-w/2>W||y<0||y-h>H)return
      ctx.drawImage(img,x-w/2,y-h,w,h)
      if(it.b){
        hit.push({x:x-w*.42,y:y-h*.91,w:w*.84,h:h*.87,b:it.b})
        if(!it.b.job&&config.glows?.includes(it.b.type)){
          ctx.save();ctx.globalAlpha=.3+.2*Math.sin(t*2);ctx.shadowBlur=10;ctx.shadowColor='#43f9ff';ctx.fillStyle='#b5ffff';ctx.beginPath();ctx.arc(x,y-h*.84,2.2,0,7);ctx.fill();ctx.restore()
        }
        if(it.b.job||!it.b.type||config.labels?.includes(it.b.type))
          labels.push({x,y:y-4,b:it.b,text:it.b.job?'施工 · '+Math.max(0,Math.ceil((it.b.job.end-Date.now())/1000))+'秒':it.b.type?names[it.b.type]:'＋ 待建地块'})
      }
    }
    items.forEach(sprite)
    for(const l of labels){const w=badge(l.x,l.y,l.text,!l.b.type);hit.push({x:l.x-w/2,y:l.y-10,w,h:20,b:l.b})}
    if(config.snowfall&&t%55<22){ctx.fillStyle='#ffffffb3';for(let i=0;i<34;i++){ctx.beginPath();ctx.arc((i*133+t*(i%3+2))%W,(i*117+t*(12+i%6))%H,i%2+0.6,0,7);ctx.fill()}}
    frame=requestAnimationFrame(draw)
  }
  frame=requestAnimationFrame(draw)
  function move(dx,dy){cx-=(dx/128+dy/64)/zoom;cy-=(-dx/128+dy/64)/zoom;bounds()}
  function scale(f,x=W/2,y=H/2){const old=zoom;zoom=clamp(zoom*f,.42,1.45);move((x-W/2)*(1-zoom/old),(y-H/2)*(1-zoom/old))}
  const pointers=new Map();let shifted=false,origin
  const dist=()=>{const [a,b]=pointers.values();return Math.hypot(a.x-b.x,a.y-b.y)}
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);if(!pointers.size){shifted=false;origin=[e.clientX,e.clientY]}else shifted=true;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})}
  canvas.onpointermove=e=>{const p=pointers.get(e.pointerId);if(!p)return;const old=pointers.size===2?dist():0;const dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY
    if(Math.hypot(p.x-origin[0],p.y-origin[1])>5)shifted=true
    if(old){const [a,b]=pointers.values(),r=canvas.getBoundingClientRect();move(dx/2,dy/2);scale(dist()/old,(a.x+b.x)/2-r.left,(a.y+b.y)/2-r.top)}else if(shifted)move(dx,dy)}
  canvas.onpointercancel=e=>{shifted=true;pointers.delete(e.pointerId)}
  canvas.onpointerup=e=>{pointers.delete(e.pointerId);if(shifted)return;const r=canvas.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top
    const a=hit.slice().reverse().find(a=>x>=a.x&&x<=a.x+a.w&&y>=a.y&&y<=a.y+a.h);if(a)onSelect(a.b)}
  canvas.onwheel=e=>{e.preventDefault();const r=canvas.getBoundingClientRect();scale(Math.exp(-e.deltaY*.0015),e.clientX-r.left,e.clientY-r.top) }
  return {focus(b){cx=b.x;cy=b.y;bounds()},scale,setActive(a){if(active===a)return;active=a;cancelAnimationFrame(frame);if(a)frame=requestAnimationFrame(draw)}}
}
