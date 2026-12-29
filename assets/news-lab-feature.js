import {fire, watch} from './news-lab-metrics.js?v=newslab3'
const section=document.getElementById('news-lab')
const links=Array.from(section.querySelectorAll('[data-episode]'))
function update(){
  let count=0
  for(const link of links.slice(1)){
    let d
    for(const name of ['localStorage','sessionStorage']){
      try { d=JSON.parse(window[name].getItem('billy.newslab.v1.'+link.dataset.episode)) } catch {}
      if(d)break
    }
    const started=Number.isSafeInteger(d?.starts)&&d.starts>0
    const won=started&&Number.isSafeInteger(d?.finishes)&&d.finishes>0&&d.finishes<=d.starts
    if(won)count++
    if(link.dataset.episode==='3')link.querySelector('span').textContent=started?'Episode 03':'Episode 03 · New'
    link.querySelector('b').textContent=started&&d.active===true&&d.starts>d.finishes?'Resume':won?'Replay · Badge earned':'Play'
  }
  document.getElementById('nl-earned').textContent=count+' of 3 complete'
}
for(const a of links){
  const n=Number(a.dataset.episode)
  if(n)watch(n,a)
  a.addEventListener('click',()=>fire(n,'home'))
}
window.addEventListener('pageshow',update)
window.addEventListener('storage',update)
update()
