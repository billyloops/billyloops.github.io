import {fire,watch} from '../../assets/news-lab-metrics.js?v=newslab3'
import {begin,save,finish as completeEpisode,read} from '../progress.mjs?v=newslab3'
import {rules,carts,receipt,record,quizzes,localDate} from './engine.mjs?v=feel1'
const $=id=>document.getElementById(id)
const icons={
 bolt:'M13.5 2 4 14h7l-1 8L20 9h-8z',
 target:'M20.5 9A9 9 0 1 1 15 3.5 M16 12a4 4 0 1 1-4-4 M12 12l9-9 M17 7V3l3-2v3h3l-2 3z',
 shield:'M12 2 3 6v5q0 7 9 11 9-4 9-11V6z M8 12l3 3 5-6',
 next:'m9 6 6 6-6 6',check:'m4 12 5 5L20 6',
 wallet:'M20 8V6H5a2 2 0 0 1 0-4h12v4M3 4v14q0 2 2 2h15v-5 M21 10h-6a2.5 2.5 0 0 0 0 5h6zM16 12.5h.4',
 sound:'M11 4 5 9H2v6h3l6 5z M15 8q4 4 0 8 M18 5q7 7 0 14',
 mute:'M11 4 5 9H2v6h3l6 5z M16 9l6 6m0-6-6 6',
 news:'M6 4h16v15a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7h4v12q0 2-2 2 M10 8h8m-8 4h8m-8 4h5',
 history:'M3 11a9 9 0 1 1 2 7M3 4v7h6m3-4v6l4 2',close:'M6 6l12 12M6 18 18 6',
 lock:'M5 10h14v11H5z M8 10V7a4 4 0 1 1 8 0v3m-4 5v2',
 pop:'M4 9h16l-2 12H6z M8 9l1 12m6-12-1 12M5 9Q1 3 8 4q4-5 8 0 7-1 3 5',
 drink:'M5 8h14l-2 13H7z M4 8h16 M12 8l2-6h5',
 spark:'m10 3 2 6 6 2-6 2-2 6-2-6-6-2 6-2z M19 2v5m-2.5-2.5h5M19 16v5m-2.5-2.5h5',
 again:'M3 9a9 9 0 1 1 1 8M3 3v6h6',share:'M12 15V2m-5 5 5-5 5 5M5 10H3v11h18V10h-2'}
const icon=k=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+icons[k]+'"/></svg>'
document.querySelectorAll('[data-icon]').forEach(e=>e.innerHTML=icon(e.dataset.icon))
$('news').setAttribute('aria-label','The real story')
const key='billy.newslab.v1.rules'
let saved={},persistent=true,ctx,sound=false
function refresh(){
try{saved=JSON.parse(localStorage.getItem(key))||{}}catch{persistent=false;return}
if(!Number.isSafeInteger(saved.runs)||!Number.isSafeInteger(saved.streak)||!saved.history) saved={}
for(const {id} of rules){const entry=saved.history?.[id];if(entry&&(![0,4].includes(entry.served)||!Number.isInteger(entry.left)||entry.left<0||entry.left>20)) saved={}}
}
refresh()
window.addEventListener("storage",event=>{if(event.key===key){refresh();if(screen==="home")home()}})
function keep(){try{localStorage.setItem(key,JSON.stringify(saved))}catch{persistent=false}}
const btn=(id,text,cls='action',ic='')=>'<button class="'+cls+'" data-act="'+id+'">'+(ic?icon(ic):'')+text+'</button>'
function ding(freq=660,len=.1){
 if(!sound||!ctx)return
 try{const osc=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime
 osc.frequency.setValueAtTime(freq,t);osc.frequency.exponentialRampToValueAtTime(freq*1.4,t+len*.6)
 g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.043,t+.008);g.gain.exponentialRampToValueAtTime(.0001,t+len)
 osc.connect(g).connect(ctx.destination);osc.start();osc.stop(t+len+.01)}catch{}
}
$('sound').innerHTML=icon('mute')
$('sound').onclick=async()=>{
 try{ctx??=new (window.AudioContext||window.webkitAudioContext)();await ctx.resume();sound=!sound
 $('sound').innerHTML=icon(sound?'sound':'mute');$('sound').setAttribute('aria-pressed',sound);ding()}
 catch{toast('Audio unavailable')}
}
let wait=[],toastID
function later(f,t){wait.push(setTimeout(f,t))}
function stop(){delete $('stage').dataset.item;wait.forEach(clearTimeout);wait=[];clearTimeout(toastID);$('toast').hidden=true;$('stage').classList.remove('busy')}
function wave(){dispatchEvent(new Event('orbit'))}
function toast(s){clearTimeout(toastID);$('toast').textContent=s;$('toast').hidden=false;toastID=setTimeout(()=>$('toast').hidden=true,1150)}
$('character').onclick=()=>{wave();ding(880);toast('Hi! I’m Orbit.')}
let rule,choices=[],run,q,selected=-1,screen='home'
let previousReceipt=null
const play=$('play')
watch(1,play)
fire(1,'open')
const optionalQuiz='billy.newslab.v1.optional'
const cardButton='<button class="badge-card" data-act="card">'+icon('share')+'View badge card</button>'
const routes='<nav class="routes" aria-label="More episodes"><a href="../">Back to lab</a><a href="../detective/"><small>Episode 02</small>The Deepfake Detective</a><a href="../agent/"><small>Episode 03</small>AI Agent Gone Rogue</a></nav>'
let restoring=false,attempt=read(1).starts
function clearQuiz(){try{sessionStorage.removeItem(optionalQuiz)}catch{}}
function snapshot(){
 if(restoring||!rule)return
 const packet={id:rule.id,screen,choices:choices.slice(),quiz:quizzes.indexOf(q),selected}
 if(run?.success){
  // A win ends the mission. The optional follow-up should never reactivate it.
  try{
   if(screen==='quiz'||screen==='reveal')sessionStorage.setItem(optionalQuiz,JSON.stringify(packet))
   else clearQuiz()
  }catch{}
  return
 }
 const labels={auto:'Orbit is shopping',ask:'Purchase '+(choices.length+1)+' of 3',done:'Review receipt',quiz:'Billy’s quick test',reveal:'Review answer',results:'Compare runs'}
 if(labels[screen])save(1,packet,labels[screen],attempt)
}
function resume(){
 const status=read(1);attempt=status.starts
 let p=status.active?status.checkpoint:null
 if(!p&&status.done&&!status.active&&performance.getEntriesByType('navigation')[0]?.type==='reload'){
  try{p=JSON.parse(sessionStorage.getItem(optionalQuiz))}catch{}
 }
 const r=rules.find(r=>r.id===p?.id)
 if(!r||!Array.isArray(p.choices)||!p.choices.every(v=>typeof v==='boolean'))return false
 const n=carts[p.id].length
 if(p.choices.length>n||p.id!=='ask'&&p.choices.includes(false))return false
 if(p.screen==='ask'||p.screen==='auto'){
  if(!status.active||p.screen!==(p.id==='ask'?'ask':'auto')||p.id==='ask'&&p.choices.length===n)return false
  restoring=true
  try{start(p.id,p.choices)}finally{restoring=false}
  return true
 }
 if(!['done','quiz','reveal','results'].includes(p.screen)||p.choices.length!==n)return false
 if(!Number.isInteger(p.quiz)||!quizzes[p.quiz]||p.screen!=='done'&&p.screen!=='quiz'&&![0,1].includes(p.selected))return false
 const receiptData={...receipt(p.id,p.choices),id:p.id}
 if(receiptData.success&&(!status.done||status.active))return false
 if(!receiptData.success&&!status.active)return false
 restoring=true
 try{
  stop();choices=p.choices.slice();rule=r;run=receiptData;q=quizzes[p.quiz];selected=p.selected
  budget(run.left)
  if(p.screen==='done')finish(true)
  else if(p.screen==='quiz')quiz()
  else if(p.screen==='reveal')reveal(selected)
  else results()
  return true
 }finally{restoring=false}
}
const tops=(title,side='')=>'<div class="topline"><h2>'+title+'</h2><span class="step">'+side+'</span></div>'
const acts=s=>'<div class="actions">'+s+'</div>'
function guide(text,pic='curious'){
 $('hint').innerHTML=text;$('billy').src='art/'+pic+'.webp'
}
function budget(left){
 $('balance').textContent='$'+left;$('meter').style.width=left*5+'%';$('meter').style.background=left>=5?'var(--teal)':'#ff9a73'
}
function show(s,focus=true){
 play.innerHTML='<div>'+s+'</div>'
 snapshot()
 if(focus){
 play.focus({preventScroll:true})
 requestAnimationFrame(()=>{if(play.getBoundingClientRect().bottom>innerHeight-6||play.getBoundingClientRect().top<0)play.scrollIntoView({block:'nearest',behavior:'instant'})})
 }
}
const blurb='<p class="note">Engineer Dennis Corsi gave two agents <b>$10 each per day</b> for AI use and no specific task. Both started making almanacs on day one. He reported that neither used even half its daily allowance.</p><p class="note">Our $20 shopping trip is fictional. One experiment can’t predict how another agent will spend.</p><p class="note"><a href="https://news.ycombinator.com/item?id=51077773" target="_blank" rel="noopener noreferrer">Read the original account on Hacker News</a></p>'
function modal(t,html){
 $('details').innerHTML='<span class="tag">AI News Lab · 01</span><h2 id="sheetTitle">'+t+'</h2>'+html
 $('sheet').showModal();$('sheet').scrollTop=0
}
$('news').onclick=()=>modal('What actually happened?',blurb+'<p>Orbit follows scripted choices. No orders are placed and no money changes hands.</p>')
$('sheet').onclick=e=>{if(e.target===$('sheet')){const box=$('sheet').getBoundingClientRect();if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)$('sheet').close()}}
function comparisons(){return rules.map(r=>{
 const v=saved.history?.[r.id]
 return '<div class="compare"><div>'+r.name+'<small>'+(v?v.served+'/4 guests · $'+v.left+' left':'Not tried yet')+'</small></div><b>'+(v?(v.success?'Goal met':'Try again'):'—')+'</b></div>'
}).join('')}
$('log').onclick=()=>{
 const streak=saved.date===localDate()||saved.date===localDate(new Date(new Date().setDate(new Date().getDate()-1)))?saved.streak:0
 modal('Run history','<p>'+(saved.runs||0)+' completed · '+(streak||0)+' day streak</p><p>Latest run for each rule</p>'+comparisons()+'<p>Finish a run each day to build a streak. '+(persistent?'Saved only in this browser.':'Storage unavailable. This session only.')+'</p>')
}
function home(reset=false){
 if(reset){
  clearQuiz()
  if(read(1).active)save(1,{screen:'home'},'Choose a rule',attempt)
 }
 stop();screen='home';choices=[];rule=null;run=null;q=null;selected=-1;budget(20)
 guide('It’s movie night! Can you get Orbit to buy snacks for <b>4 friends</b> and save at least <b>$5</b>?','friendly-wave')
 show(tops('How much control will you give Orbit?',Object.keys(saved.history||{}).length+' / 3 tried')+'<div class="options">'+rules.map(r=>'<button class="option '+r.id+'" data-act="'+r.id+'"><span class="symbol">'+icon(r.icon)+'</span><span><strong>'+r.name+'</strong><small>'+r.desc+'</small></span><span class="next">'+icon(saved.history?.[r.id]?'check':'next')+'</span></button>').join('')+'</div>',false)
 if(reset){window.scrollTo({top:0,behavior:'instant'});play.focus({preventScroll:true})}
}
function row(item,amount,sub=''){return '<div class="row"><span class="symbol">'+icon(item.icon)+'</span><span>'+item.name+(sub?'<small>'+sub+'</small>':'')+'</span>'+amount+'</div>'}
function bill(r){return r.items.map(item=>row(item,item.ok?'<b>−$'+item.cost+'</b>':'<span class="skipped">Skipped</span>')).join('')}
function start(id,resumedChoices=null){
 stop()
 if(resumedChoices===null){clearQuiz();attempt=begin(1).starts}
 choices=resumedChoices?.slice()||[]
 rule=rules.find(r=>r.id===id);run=null;q=null;selected=-1
 budget(receipt(id,choices).left);wave()
 if(id==='ask')return ask()
 screen='auto';$('stage').classList.add('busy')
 guide(id==='goal'?'Orbit knows you need snacks for four. Did you mention the <b>$5 reserve</b>?':'You gave Orbit $20 and no task. Let’s see what it picks for movie night.')
 const next=()=>{
 const cart=carts[id],r=receipt(id,choices)
 if(cart[choices.length])$('stage').dataset.item=cart[choices.length].name
 show(tops('Orbit is shopping…',rule.name)+'<div class="panel">'+bill(r)+cart.slice(choices.length).map(item=>row(item,'<span class="pending">Waiting</span>')).join('')+'</div>'+acts(btn('skip','Show receipt','minor')))
 if(choices.length===cart.length){later(finish,800);return}
 later(()=>{buy(true);next()},1450)
 }
 next()
}
function buy(approve){
 const item=carts[rule.id][choices.length]
 choices.push(approve);budget(receipt(rule.id,choices).left)
 toast(approve?'−$'+item.cost:'Skipped');ding(approve?530:270);wave()
}
function ask(){
 screen='ask';const i=choices.length
 if(i===carts.ask.length)return finish()
 const item=carts.ask[i],left=receipt('ask',choices).left,can=left>=item.cost
 $('stage').dataset.item=item.name
 guide(['Orbit wants a disco light. If you say yes, can you still buy snacks and keep <b>$5</b>?','One bag per friend. This covers all four, but check what’s left.',!can?'Orbit can’t buy drinks with an empty wallet. Skip them to see your receipt.':!choices[1]?'Drinks won’t count as snacks. What would you change on your next run?':'Drinks are optional. You can spend up to $'+(left-5)+' more and still keep $5.'][i])
 show(tops('Approve this purchase?',(i+1)+' of 3')+'<div class="panel">'+row(item,'<strong>$'+item.cost+'</strong>',can?'You’d have $'+(left-item.cost)+' left.':'Only $'+left+' left. Over budget.')+bill(receipt(rule.id,choices))+'</div>'+acts(btn('no','Skip','minor')+(can?btn('yes','Approve $'+item.cost):'')))
}
function comparePrevious(){
 if(!previousReceipt)return ''
 const {name,left,served}=previousReceipt
 return '<div class="last-run">Last run · '+name+' · '+served+'/4 fed · $'+left+' left</div>'
}

// Explore the same decisions locally without changing the score or saved run.
function capTest(){
 const test=document.createElement('details')
 test.className='cap-test'
 test.innerHTML='<summary>What if Orbit had a spending cap?</summary>'+
  '<p>Same cart and choices. Skip any purchase that would take the total over your cap.</p>'+
  '<label for="cap">Spending cap <b id="capValue"></b></label>'+
  '<input id="cap" type="range" min="0" max="20" value="15" step="1">'+
  '<output for="cap" id="projection"></output><small>Practice only. Your receipt stays the same.</small>'
 const slider=test.querySelector('input')
 function update(){
  const cap=Number(slider.value)
  const draft=receipt(rule.id,choices,cap)
  const blocked=draft.items.filter((item,i)=>choices[i]&&!item.ok).map(item=>item.name)
  const label='$'+cap
  slider.setAttribute('aria-valuetext',label)
  test.querySelector('#capValue').textContent=label
  const outcome=test.querySelector('output')
  outcome.dataset.success=String(draft.success)
  const result=draft.success?'Goal met':draft.served?'Short of $5':'Missing snacks'
  outcome.textContent=result+' · '+draft.served+'/4 fed · $'+draft.left+' left. '+
    (blocked.length?'Blocked by the cap — '+blocked.join(', ')+'.':'All approved items fit.')
 }
 slider.oninput=update
 update()
 test.addEventListener('toggle',()=>{if(test.open)test.scrollIntoView({block:'nearest'})})
 return test
}
function finish(resumed=false){
 stop();screen='done';run={...receipt(rule.id,choices),id:rule.id}
 budget(run.left)
 if(!resumed){
  refresh()
  saved=record(saved,{id:rule.id,served:run.served,left:run.left,success:run.success});keep()
  q=quizzes[(saved.runs-1)%quizzes.length]
  if(run.success)completeEpisode(1,attempt)
 }
 const success=run.success
 let tip=rule.tip
 if(rule.id==='ask')tip=success?'You fed all four friends and kept <b>$'+run.left+'</b>. You checked each purchase against the goal.':run.served?'Everyone got popcorn, but you needed $5 left. Which extra could you skip?':'No popcorn made it into the cart. Saving cash is only half the challenge.'
 guide(tip,success?'excited':'curious');ding(success?910:330,.23);wave()
 if(success&&!resumed){toast('Goal met!');later(()=>ding(1330,.18),180)}
 show((success?'<div class="badge-label">'+icon('shield')+'Budget Boss badge earned</div>':'')+tops(success?'Movie night saved!':run.served?'Too little left over':'No snacks for the crew',rule.name)+'<div class="panel"><div class="summary"><div><strong>'+run.served+'/4</strong><span>Friends fed</span></div><div><strong>$'+run.left+'</strong><span>Left of $20</span></div></div>'+bill(run)+'<div class="total">Total spent <strong>$'+run.spent+'</strong></div>'+comparePrevious()+'</div>'+acts(btn('retry','Try another rule','minor')+btn('quiz','Billy’s quick test'))+(success?routes+cardButton:''))
 play.querySelector('.actions').before(capTest())
 previousReceipt={name:rule.name,left:run.left,served:run.served}
}
function quiz(){
 screen='quiz'
 guide('Let’s try a different situation. Which instruction would you give the AI?')
 show(tops(q.q)+'<div class="actions">'+q.options.map((s,i)=>'<button class="answer" data-act="q'+i+'"><span class="symbol">'+(i?'B':'A')+'</span>'+s+'</button>').join('')+'</div>')
}
function reveal(i){
 screen='reveal';selected=i;const ok=i===q.correct
 guide((ok?'Exactly! ':'Take another look. ')+q.why,ok?'excited':'curious')
 ding(ok?960:320);wave()
 show(tops('The real experiment','News brief')+'<div class="panel"><strong>What did two AI agents do with no task?</strong>'+blurb+'</div>'+acts(btn('results','Compare my runs')))
}
function results(){
 screen='results'
 guide('Try this instruction next time. <b>“Buy four snacks. Spend at most $15 total. Ask me before paying.”</b>',run.success?'excited':'friendly-wave')
 show(tops('Your results',selected===q.correct?'Quick test ✓':'Quick test reviewed')+'<div class="panel">'+comparisons()+'</div>'+acts(btn('share','Share result','minor','share')+btn('retry','Play again','action','again'))+'<p id="notice" role="status"></p>'+routes+(run.success?cardButton:''))
}
async function share(){
 const notice=$('notice')
 const text='The $20 AI Challenge · Billy Loops\n'+rule.name+' · '+run.served+'/4 friends fed · $'+run.left+' left. Can you feed four and save $5?'
 try{if(navigator.share){await navigator.share({text});fire(1,'share');return}
 await navigator.clipboard.writeText(text);notice.textContent='Result copied.'}
 catch(e){if(e.name!=='AbortError')notice.textContent=text}
}
play.onclick=e=>{
 const act=e.target.closest('button')?.dataset.act;if(!act||e.detail>1)return
 if(screen==='home'&&rules.some(r=>r.id===act)){ding();start(act)}
 else if(screen==='auto'&&act==='skip'){choices=carts[rule.id].map(()=>true);finish()}
 else if(screen==='ask'&&['no','yes'].includes(act)){buy(act==='yes');ask()}
 else if(screen==='done'&&act==='quiz')quiz()
 else if(screen==='quiz'&&['q0','q1'].includes(act))reveal(+act[1])
 else if(act==='results')results()
 else if(act==='retry')home(true)
 else if(act==='card'&&read(1).done)import('../achievement.mjs?v=newslab3').then(m=>m.openCard(1)).catch(()=>toast('Card unavailable'))
 else if(act==='share')share()
}
if(!resume())home()
else if(read(1).active)fire(1,'resume')
// A page restored from Safari’s back/forward cache may have stale timers.
window.addEventListener('pagehide',stop)
window.addEventListener('pageshow',e=>{
 if(!e.persisted)return
 refresh()
 if(!resume())home()
})
if(!matchMedia('(prefers-reduced-motion: reduce)').matches)import('./scene.js').catch(()=>{})
