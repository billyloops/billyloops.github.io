// The card never includes private URLs, names, IDs or device history.
import {fire} from '../assets/news-lab-metrics.js?v=newslab3'
import {read} from './progress.mjs?v=newslab3'

const badges = {
  1: {lines:['Budget','Boss'], tone:'#ffd14c', high:'#ffffbe', low:'#e97412',art:'ep1',
    icon:'M34 -32C-15 -71 -76 -6 -3 0C70 6 15 69 -34 32M0 -63V63',
    result:'I fed four friends and saved at least $5.'},
  2: {lines:['Deepfake','Detective'], tone:'#50f5f0', high:'#ecffff', low:'#1674ed',art:'ep2',
    icon:'M26 26L58 58M-35 -9V2M-19 -26V17M-3 -34V25M13 -17V6M33 -10A43 43 0 1 1 -53 -10A43 43 0 1 1 33 -10',
    result:'I found all three clues and solved the case.'},
  3: {lines:['Agent','Guardian'],tone:'#ff986e',high:'#fff3d6',low:'#e74562',art:'agent',
    icon:'M0 -58Q24 -42 51 -37V-8Q51 34 0 62Q-51 34 -51 -8V-37Q-24 -42 0 -58ZM-24 0L-7 18L25 -16',
    result:'I kept the trip on budget and required approval.'}
}

function poster(n, art) {
  const {lines,tone,high,low,result} = badges[n]
  const canvas = document.createElement('canvas')
  canvas.width=1080
  canvas.height=1350
  const g=canvas.getContext('2d')
  const gradient=(v,...stops)=>{for(const [at,color] of stops)v.addColorStop(at,color);return v}
  const letters=(text,font,x,y,color='#ffffff',max=960)=>{
    g.font=font
    g.fillStyle=color
    g.fillText(text,x,y,max)
  }
  const navy='#050d20'
  g.fillStyle=navy
  g.fillRect(0,0,1080,1350)
  const cropHeight=art.naturalWidth*673/1080
  g.drawImage(art,0,(art.naturalHeight-cropHeight)/2,art.naturalWidth,cropHeight,0,111,1080,673)
  g.fillStyle=gradient(g.createLinearGradient(0,480,0,785),[0,'#050d2000'],[.5,'#050d2059'],[1,navy])
  g.fillRect(0,480,1080,306)
  g.fillStyle=gradient(g.createRadialGradient(540,750,0,540,750,720),[0,tone+'5a'],[.6,low+'1f'],[1,'#050d2000'])
  g.fillRect(0,111,1080,1239)
  // Billy Loops signature and edition number.
  g.save()
  g.translate(47,33)
  g.scale(1.65,1.65)
  g.strokeStyle=gradient(g.createLinearGradient(0,0,56,0),[0,'#12caff'],[.55,'#746aff'],[1,'#ff13be'])
  g.lineCap='round'
  g.lineWidth=5
  g.stroke(new Path2D('M28 14C20 5 17 3 12 3C-1 3-1 25 12 25C23 25 33 3 44 3C57 3 57 25 44 25C39 25 36 23 28 14Z'))
  g.restore()
  letters('Billy Loops','700 43px Inter, sans-serif',158,70)
  letters('AI News Lab','700 43px Inter, sans-serif',445,70,tone)
  g.fillStyle='#46536e'
  g.fillRect(412,34,3,45)
  g.textAlign='right'
  letters('EPISODE 0'+n,'700 31px Inter, sans-serif',1030,68,'#dee8ff')
  // Stamped medallion with an enamel center.
  g.save()
  g.translate(540,721)
  const metal=gradient(g.createLinearGradient(-38,-101,55,112),[0,high],[.27,tone],[.38,high],[.67,tone],[1,low])
  const ring=(radius,fill)=>{g.fillStyle=fill;g.beginPath();g.arc(0,0,radius,0,Math.PI*2);g.fill()}
  g.shadowColor=navy
  g.shadowBlur=52
  g.shadowOffsetY=17
  ring(125,navy)
  g.shadowColor='transparent'
  ring(120,metal)
  ring(109,navy)
  ring(101,metal)
  ring(95,'#0c213d')
  for(const side of [-1,1]){
    g.save()
    g.scale(side,1)
    g.fillStyle=metal
    for(let i=0;i<5;i++){
      g.beginPath()
      g.ellipse(162-i*5-i*i*2, -39+i*33, 10, 25, .32+i*.19, 0, Math.PI*2)
      g.fill()
    }
    g.restore()
  }
  g.lineCap=g.lineJoin='round'
  g.lineWidth=n===1?14:11
  g.strokeStyle=metal
  g.stroke(new Path2D(badges[n].icon))
  g.restore()
  g.textAlign='center'
  g.fillStyle=tone+'90'
  g.fillRect(145,892,186,3)
  g.fillRect(749,892,186,3)
  letters('BADGE EARNED','700 38px Inter, sans-serif',540,907,tone)
  for(const [i,word] of lines.entries()){
    const face='italic 700 143px Display, Inter, sans-serif'
    letters(word.toUpperCase(),face,536,1044+i*132,'#061024')
    letters(word.toUpperCase(),face,536,1036+i*132,i?tone:'#ffffff')
  }
  letters(result,'600 43px Inter, sans-serif',540,1260,'#f0f6ff')
  g.fillStyle=gradient(g.createLinearGradient(0,0,1080,0),[0,low],[.55,high],[1,low])
  g.fillRect(0,1336,1080,14)
  return canvas
}

async function render(n) {
  const art=new Image()
  art.src=new URL('./art/'+badges[n].art+'.webp',import.meta.url).href
  await Promise.all([art.decode(),document.fonts.load('italic 700 143px Display'),document.fonts.load('700 43px Inter')])
  const canvas=poster(n,art)
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'))
  canvas.width=canvas.height=1
  if(!blob)throw Error('Image export unavailable')
  return blob
}

const view=`
<style>
  :host{color-scheme:dark}
  *{box-sizing:border-box}
  [hidden]{display:none!important}
  dialog{--ink:#081227;background:linear-gradient(155deg,#112947,#07112a 76%);color:white;border:1px solid #58749b;padding:12px 16px 16px;border-radius:24px;width:min(430px,94vw);max-width:none;max-height:94vh;max-height:calc(97dvh - env(safe-area-inset-top) - env(safe-area-inset-bottom));overscroll-behavior:contain;margin:auto;box-shadow:0 16px 60px #0008;font:500 15px/1.4 Inter,system-ui,sans-serif}
  dialog::backdrop{background:#020719db;backdrop-filter:blur(7px)}
  header,nav,section{display:flex;align-items:center;gap:9px}
  header{justify-content:space-between}
  h2{margin:0;font-size:22px;letter-spacing:-.04em}
  button,a{appearance:none;display:flex;text-align:center;justify-content:center;align-items:center;flex:1;min-height:46px;cursor:pointer;touch-action:manipulation;text-decoration:none;border-radius:14px;border:1px solid #526884;color:white;background:#132643;font:700 15px/1.25 Inter,system-ui,sans-serif;padding:6px}
  button:disabled{opacity:.5;cursor:default}
  button:focus-visible,a:focus-visible{outline:3px solid white;outline-offset:2px}
  header button{flex:0 0 44px;border-radius:100%;min-height:44px;font-size:25px}
  nav{margin-top:9px}
  nav button{min-width:0;overflow-wrap:anywhere;font-size:clamp(12px,3.5vw,14px);line-height:1.2}
  nav button[aria-pressed=true]{color:var(--tone);border-color:var(--tone)}
  section button{background:var(--tone);color:var(--ink);border:0}
  img{display:block;width:auto;max-width:100%;height:auto;max-height:max(200px,calc(94dvh - 245px));margin:13px auto;border-radius:14px;box-shadow:0 8px 22px #0004}
  p{color:#cedcf2;text-align:center;font-size:13px;margin:12px 0 0}
  p:empty{display:none}
  #plain{user-select:text;-webkit-user-select:text;border:1px solid #405677;background:var(--ink);padding:16px;text-align:left;font-size:16px;margin:15px 0;border-radius:12px}
</style>
<dialog aria-labelledby="cardTitle">
  <header><h2 id="cardTitle">My badge card</h2><button aria-label="Close badge card" autofocus>×</button></header>
  <nav aria-label="Earned badges">${Object.values(badges).map(b=>'<button>'+b.lines.join(' ')+'</button>').join('')}</nav>
  <img hidden>
  <p id="plain" hidden></p>
  <section><a hidden>Save image</a><button disabled>Share card</button></section>
  <p role="status"></p>
</dialog>`

let opened=false
export async function openCard(n) {
  if(opened||!Number.isInteger(n)||!badges[n]||!read(n).done)return
  const host=document.createElement('div')
  const root=host.attachShadow({mode:'open'})
  root.innerHTML=view
  const el=selector=>root.querySelector(selector)
  const dialog=el('dialog'),save=el('a'),share=el('section button'),preview=el('img')
  const plain=el('#plain'),status=el('[role=status]'),tabs=[...root.querySelectorAll('nav button')]
  let activeURL,revision=0
  const cleanup=()=>{
    if(activeURL)URL.revokeObjectURL(activeURL)
    activeURL=null
    preview.hidden=save.hidden=plain.hidden=true
    preview.removeAttribute('src')
    save.removeAttribute('href')
  }
  const close=()=>dialog.close()
  el('header button').onclick=close
  dialog.onclose=()=>{
    ++revision
    window.removeEventListener('pagehide',close)
    cleanup()
    host.remove()
    opened=false
  }
  window.addEventListener('pagehide',close)
  document.body.append(host)
  dialog.showModal()
  opened=true
  tabs.forEach((tab,i)=>{
    tab.hidden=!read(i+1).done
    tab.onclick=()=>select(i+1)
  })
  el('nav').hidden=tabs.filter(tab=>!tab.hidden).length<2
  async function select(ep){
    if(!read(ep).done)return
    const token=++revision
    cleanup()
    const {tone,lines,result}=badges[ep]
    const name=lines.join(' ')
    const text='I earned the '+name+' badge in Billy’s AI News Lab! '+result
    const event=action=>{
      if(action==='download_request')fire(ep,'download')
      if(['share','share_text'].includes(action))fire(ep,'share')
    }
    dialog.style.setProperty('--tone',tone)
    tabs.forEach((tab,i)=>tab.setAttribute('aria-pressed',String(i+1===ep)))
    status.textContent='Preparing '+name+'…'
    plain.textContent=text
    share.disabled=true
    let file
    try{
      const blob=await render(ep)
      if(token!==revision)return
      activeURL=URL.createObjectURL(blob)
      save.href=preview.src=activeURL
      save.download='Billy-Loops-'+lines.join('-')+'.png'
      preview.alt=text
      save.onclick=()=>event('download_request')
      preview.hidden=save.hidden=false
      fire(ep,'card')
      status.textContent='You can also press and hold the image to save it.'
      try{
        const candidate=new File([blob],save.download,{type:blob.type})
        if(navigator.share&&navigator.canShare?.({files:[candidate]}))file=candidate
      }catch{}
    }catch{
      if(token!==revision)return
      plain.hidden=false
      status.textContent='Your result is ready as text.'
    }
    share.textContent=file?'Share card':navigator.share?'Share text':'Copy result'
    share.disabled=false
    share.onclick=async()=>{
      share.disabled=true
      try{
        if(navigator.share){
          await navigator.share(file?{files:[file]}:{text})
          event(file?'share':'share_text')
          if(token===revision)status.textContent='Sent to your share sheet.'
        }else{
          await navigator.clipboard.writeText(text)
          event('copy')
          if(token===revision)status.textContent='Result copied.'
        }
      }catch(error){
        if(error.name!=='AbortError'&&token===revision){
          plain.hidden=false
          status.textContent='Select the result above to copy it.'
        }
      }finally{if(token===revision)share.disabled=false}
    }
  }
  await select(n)
}
