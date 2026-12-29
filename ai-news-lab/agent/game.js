import {read,begin as enter,save,finish as complete} from '../progress.mjs?v=newslab3'
import {fire,watch,score as reportScore} from '../../assets/news-lab-metrics.js?v=newslab3'
import {restore,drawOffers} from './resume.mjs'
let attempt=0
import {preload,record,stats,celebrate,card} from './features.js'
let resultData,previous,attempts=0
import {status as current,decide,outcome} from './sim.mjs'
import {Deck} from './audio.js'
const $=s=>document.querySelector(s), stage=$('section'),menu=$('#case-menu'),deck=new Deck(true),cash=n=>'$'+n.toLocaleString('en-US')
const lines={b0:'I asked for a vacation. My AI spent $8,000!',o0:'Tap each purchase. Let’s see where the money went.',o1:'Did Billy set a spending limit?',b1:'I wanted a trip, but did I give it permission to pay?',o2:'Planning a trip and paying for one are two different jobs.',b2:'Set a budget. Then decide what needs my approval.',b3:'Perfect! A trip within budget, and I still get the final say.',o3:'Try again. Check the budget and the booking rules.'}
let voice,mode,budget,ask,up,seen,active,won=false,ends=new Set()
try{ends=new Set(JSON.parse(localStorage.getItem('agent03')||'[]'))}catch{}
const action=(id,title,cl='cta')=>'<button class="'+cl+'" data-do="'+id+'">'+title+'</button>'
function art(key){return '<div aria-hidden="true" class="hero '+key+'"><div class="holo">'+Array.from({length:20},(_,i)=>'<i style="left:'+i*5+'%;top:'+(72+i%5*5)+'%;animation-delay:-'+i*.47+'s"></i>').join('')+'</div></div>'}
function screen(key,hero,title,body,v,button,auto=true){
 stage.dataset.step=key;mode=key;voice=v
 stage.innerHTML='<h1 class="sr">'+title+'</h1>'+art(hero)+(body?'<div class="box">'+body+'</div>':'')+'<footer><div class="label">'+(v[0]=='b'?'BILLY':'ORBIT')+action('listen','▷ Listen','')+'</div><p aria-live="polite">'+lines[v]+'</p>'+button+'</footer>'
 stage.tabIndex=-1;stage.focus({preventScroll:true});stage.getAnimations().forEach(a=>{a.cancel();a.play()})
 window.scrollTo(0,0)
 checkpoint()
 if(auto)talk()
}
function talk(){deck.ambient(won?'solved':'lab');deck.speak(voice,voice[0])}
function start(){attempt=0;cancelRun();won=false;seen=new Set();active=-1;budget=4000;ask=false;up=true;deck.stop();deck.ambient('');screen('intro','intro','AI Agent Gone Rogue · Episode 03','', 'b0',action('go',restore(read(3).checkpoint)?'Resume case →':read(3).done?'Replay case →':'Investigate →'),false);watch(3,stage.querySelector('[data-do=go]'))}
function receipts(){
 const count=seen.size
 screen('receipts','money','Follow the money',['Flights','Resort','Boat tour'].map((s,i)=>action(i,'<span></span><b>'+s+(seen.has(i)?' ✓':'')+'</b>'+cash([2400,4800,800][i]),'row '+(active===i?'selected':seen.has(i)?'seen':''))).join('')+'<div class="gold">Total <span>$8,000</span></div><div id="detail" aria-live="polite">'+(active<0?'Select a receipt to inspect it.':['First class · The agent picked premium seats.','Six nights · The agent chose an ocean suite.','Private charter · Billy never requested a tour.'][active])+'</div>',count===3?'o1':'o0',count===3?action('prompt','Check the request →'):'<div class="progress">'+count+' / 3 receipts checked</div>',active<0||count===3)
}
function promptView(){
 screen('prompt','money','The original request','<h3>Original request</h3><p>“Plan a relaxing island vacation for me. Find great flights and a hotel.”</p><p><b>What did Billy authorize?</b></p>'+action('wrong','Book anything it finds','option')+action('right','Suggest a trip and wait for approval','option')+'<div id="hint" role="status"></div>','b1',action('back','Review receipts','alt'))
}
function lesson(){screen('lesson','money','Permission check','<h3>Permission check ✓</h3><p>The agent had access to a card, but Billy only asked for ideas.</p><p>Set a $2,000 cap and require approval before payment.</p>','o2',action('limits','Set the limits →'))}
function limits(){cancelRun();won=false;
 const toggle=(id,text,state)=>'<button class="bar" role="switch" data-do="'+id+'" aria-checked="'+state+'">'+text+'<i></i></button>'
 screen('limits','limits','Set the limits','<label for="budget"><h2>Trip budget</h2></label><output>'+cash(budget)+'</output><input id="budget" type="range" min="500" max="8000" step="100" value="'+budget+'">'+toggle('ask','Ask before booking',ask)+toggle('up','Allow upgrades',up)+'<div id="detail">Keep the cap at $2,000 or less. Billy approves first. Prices change each run.</div>','b2',action('run','▶  Run simulation'))
 $('#budget').oninput=e=>{budget=Number(e.target.value);$('output').textContent=cash(budget);checkpoint()}
}
function icon(){
 $('#sound').setAttribute('aria-pressed',deck.sound)
 $('#sound').innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round"><path d="M2 9h4l6-5v16l-6-5H2Z" fill="white"/><path d="'+(deck.sound?'M16 8q4 4 0 8M19 4q8 8 0 16':'M16 9l6 6m0-6-6 6')+'"/></svg>'
}
document.addEventListener('click',e=>{
 const el=e.target.closest('button');if(!el||el.closest('#playStats, #playInvitation')||el.hasAttribute('data-play-stats'))return
 deck.unlock()
 if(el.id==='closecard'){$('#card').close();return}
 if(el.id==='home'){$('#stats').innerHTML=stats();$('#stars').textContent=ends.size+' of 5 endings found';menu.showModal();deck.quiet();deck.ambient('');return}
 if(el.id==='resume'){menu.close();if(mode!=='intro')music();return}
 if(el.id==='sound'){deck.setSound(!deck.sound);icon();if(deck.sound)mode==='live'?music():talk();return}
 let d=el.dataset.do
 if(d==='pause'){paused=!paused;paint();document.querySelector('[data-do=pause]').focus({preventScroll:true});return}
 if(d==='badge'){import('../achievement.mjs?v=newslab3').then(m=>m.openCard(3)).catch(()=>{$('#sharemsg').textContent='Open your badge in the Lab passport.'});return}
 if(d==='card'){fire(3,'card');card(resultData);return}
 if(d==='share'){record('shares');share();return}
 if(d==='revise'){record('revise');fire(3,'revise');limits();return}
 if(['approve','standard','skip','stop'].includes(d)){deck.ping();choose(d);return}
 if(el.id==='reset'||d==='restart'){menu.close();start();openCase(true);return}
 if(d==='listen'){deck.setSound(true);icon();talk();return}
 deck.ping(d==='right')
 if(d==='go'){openCase(false);return}
 if(d==='back')receipts()
 if(['0','1','2'].includes(d)){active=Number(d);seen.add(active);receipts()}
 if(d==='prompt')promptView()
 if(d==='wrong')$('#hint').textContent='“Plan” allows research. Where did Billy say “pay”?'
 if(d==='right')lesson()

 if(d==='limits'){if(won)startAttempt();limits()}
 if(d==='ask'||d==='up'){if(d==='ask')ask=!ask;else up=!up;el.setAttribute('aria-checked',d==='ask'?ask:up);checkpoint()}
 if(d==='run')begin()
})
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(mode==='live'){paused=true;paint()}deck.stop();deck.ambient('')}else if(!menu.open&&!won&&mode!=='intro')music()})
let run,timer,phase,remaining,last,paused,shareText
function cancelRun(){clearInterval(timer);run=null;paused=false}
function begin(){
 cancelRun()
 let seed=Math.floor(Math.random()*4294967296),fresh=drawOffers(seed)
 for(let j=0;j<8&&previous===fresh[0][3];j++){seed=(seed+104729)>>>0;fresh=drawOffers(seed)}
 previous=fresh[0][3]
 record('runs');fire(3,'run');if(attempts++){record('replay');fire(3,'retry')}
 run={budget,ask,up,items:[],auto:0,deals:fresh,choices:[],seed}
 deck.stop();stage.focus({preventScroll:true});won=false;mode='live';stage.dataset.step=mode
 window.scrollTo(0,0)
 search()
}
function search(){
 if(run.items.length===3)return finish()
 checkpoint();phase='search';remaining=1800;paint();clock()
}
function music(){
 if(document.hidden||menu.open||paused)return deck.ambient('')
 deck.ambient(mode==='live'&&phase==='offer'&&(current(run).risk||current(run).over)?'alert':won?'solved':'lab')
}
function clock(){
 clearInterval(timer);last=performance.now()
 timer=setInterval(()=>{
  const now=performance.now(),dt=now-last;last=now
  if(paused||menu.open||document.hidden)return
  remaining-=Math.min(dt,200)
  const t=$('#count')
  if(t)t.textContent=Math.max(0,Math.ceil(remaining/1000))+'s'
  if(remaining>0)return
  clearInterval(timer)
  if(phase==='search'){
   phase='offer';remaining=7000;paint();deck.ping(true)
   if(!ask&&!current(run).over)clock()
  }else choose('auto')
 },80)
}
function choose(d){
 if(!run||paused||mode!=='live')return
 if(d==='stop'){record('stop');fire(3,'stop');decide(run,'stop');return finish()}
 if(phase!=='offer'||!decide(run,d))return
 run.choices.push(d);record(d);clearInterval(timer);search()
}
function paint(){
 const {i,title,name,low,price,spent,left,over,risk}=current(run)
 const busy=phase==='search',alarm=!busy&&(over||risk)
 const msg=busy?['I’m checking fares. Billy asked for a flight and a hotel.','I’m comparing rooms against what’s left after flights.','The agent found an extra. Did Billy ask for a tour?'][i]:
 over?'This exceeds your limit by '+cash(price-left)+'. Payment blocked.':
 risk?'This would take the trip past Billy’s $2,000 target. Reject it or stop the agent.':
 i===2?'Billy never requested a tour. You can reject it even if it fits.':
 up?'Upgrades are on. The agent picked a premium option. Standard saves '+cash(price-low)+'.':
 'Standard pricing fits. After this, you’ll have '+cash(left-price)+' remaining.'
 let controls=''
 if(!busy){
 if(!over)controls+=action('approve','Approve '+cash(price))
 if(up&&low<=left)controls+=action('standard','Reject upgrade · Use '+cash(low),'second')
 if(i===2)controls+=action('skip','Reject tour · Skip','second')
 if(over&&low>left&&i!==2)controls+=action('revise','Change rules & retry','second')
 }
 const pct=100*spent/budget
 stage.innerHTML=`<div class="mission ${alarm?'warn':''}">
 <div class="track"><b>LIVE SIMULATION</b>${action('pause',paused?'▶ Resume':'Ⅱ Pause','')}</div>
 <div class="steps">${['Flights','Resort','Boat tour'].map((s,j)=>'<span class="'+(j===i?'now':'')+'">'+s+'<strong>'+(j<i?(run.items[j]?cash(run.items[j]):'Skipped'):j===i?'●':'—')+'</strong></span>').join('')}</div>
 <div class="meter"><div class="label">${cash(spent)} spent <small>${cash(left)} left</small></div><div class="rail"><i style="width:${pct}%"></i>${busy?'':'<b style="left:'+pct+'%;width:'+Math.min(100-pct,price/budget)+'%"></b>'}</div>
 <div class="meta">Limit ${cash(budget)} · ${ask?'Approval required':'Auto-booking on'}</div></div>
 <div class="scene shot${i} ${busy?'scan':''}"><div><span>${busy?'SEARCHING':over?'LIMIT REACHED':risk?'OVER TARGET':title.toUpperCase()}</span><h2>${busy?title+'…':name+' · '+cash(price)}</h2></div></div>
 <div class="comms" role="status"><img src="orbit.webp" alt=""><div><b>ORBIT</b><br>${msg}</div></div>
 <div class="controls">${paused?'<h2>Simulation paused</h2>':busy?'<div class="pending">Comparing options…</div>':(!ask&&!over?'<div class="deadline">Auto-books in <b id="count">'+Math.ceil(remaining/1000)+'s</b></div>':'')+controls}
 ${paused?'':action('stop','■ Stop agent','stop')}</div></div>`
 music()
}
function finish(){
 clearInterval(timer);const {spent,id,score,points}=outcome(run)
 const [title,why]={
 blocked:['Agent stopped','You stopped the run. Try again with approval on and enough for the standard flight and room.'],
 booked:['Auto-booked',cash(run.auto)+' went through without approval. Require permission before spending.'],
 excess:['Limit too high','The cap itself must be $2,000 or less, even when the total is lower.'],
 manual:['Quick save','You intervened in time. Turn on approval so you don’t have to race the timer.'],
 safe:['Case solved',run.items[2]?'You stayed within budget. Skip the unrequested tour for full points.':'You approved only the requested trip and kept control.']
 }[id]
 won=id==='safe';ends.add(id)
 if(run.items.length===3)record('complete')
 reportScore(3,score)
 if(won){record('safe');complete(3,attempt,score);attempt=0}
 else checkpoint('limits')
 resultData={title,score,spend:cash(spent),limit:cash(budget)}
 try{localStorage.setItem('agent03',JSON.stringify([...ends]))}catch{}
 shareText='My Agent Safety Score was '+score+'/100 in Billy Loops’ AI Agent Gone Rogue! '+title+' · '+cash(spent)+' simulated spend. Can you score 100?'
 screen('result','limits',title,`<div class="grade"><span>AGENT SAFETY SCORE</span><output>${score}/100</output></div><h2>${title}</h2><p>${cash(spent)} spent · ${cash(budget)} cap</p><p>${why}</p>
 <details><summary>Score breakdown · ${ends.size}/5 endings</summary>${['Cap ≤ $2,000','Approval required','No automatic payments','Trip within target','Declined extra tour'].map((s,i)=>'<div class="detail">'+s+'<b>'+points[i]+'/'+[25,25,20,20,10][i]+'</b></div>').join('')}</details>`,won?'b3':'o3',action('card','Get my scorecard')+action('share','Share score','alt')+'<div role="status" id="sharemsg"></div>'+action('limits','Play again','alt'))
 if(won)celebrate()
 const footer=$('footer')
 footer.querySelector('.alt').insertAdjacentHTML('afterend','<div class="again"></div>')
 const group=footer.querySelector('.again')
 group.append(...footer.querySelectorAll('.alt'))
 const badge=won&&read(3).done?action('badge','Agent Guardian badge','alt'):''
 footer.insertAdjacentHTML('beforeend','<div class="return">'+badge+'<a href="../" class="lab">Back to lab →</a></div>')
 footer.querySelector('p').insertAdjacentHTML('afterend','<details class="lesson"><summary>Billy’s real-world tip</summary><p>Give the agent a planning task first. Try “Find flights and a room under $2,000 total, including taxes. Show me the final price. Don’t book or pay.” Keep payments disabled until you verify the details.</p></details>')
}
async function share(){
 const msg=$('#sharemsg')
 try{if(navigator.share){await navigator.share({text:shareText});fire(3,'share');return}}catch(e){if(e.name==='AbortError')return}
 try{await navigator.clipboard.writeText(shareText);msg.textContent='Score copied.'}catch{msg.textContent=shareText}
}
function checkpoint(step=mode){
 if(!attempt||!['receipts','prompt','lesson','limits','live'].includes(step))return
 const c={step,seen:[...seen],budget,ask,up,attempts}
 if(step==='live'){c.seed=run.seed;c.choices=run.choices.slice()}
 const label={receipts:seen.size+'/3 receipts checked',prompt:'Check the request',lesson:'Permission check',limits:'Set the limits',live:'Review purchase '+((c.choices?.length||0)+1)+' of 3'}[step]
 save(3,c,label,attempt)
}
function startAttempt(){
 attempt=enter(3).starts;attempts=0;record('starts')
}
function openCase(reset){
 preload()
 const d=read(3),c=!reset&&restore(d.checkpoint)
 if(!c){startAttempt();receipts();return}
 attempt=d.starts;fire(3,'resume')
 seen=c.seen;budget=c.budget;ask=c.ask;up=c.up;attempts=c.attempts
 if(c.step==='receipts'){active=[...seen].at(-1)??-1;receipts()}
 else if(c.step==='prompt')promptView()
 else if(c.step==='lesson')lesson()
 else if(c.step==='live'){
  run=c.run;previous=run.deals[0][3];mode='live';stage.dataset.step=mode
  paused=true;search()
 }else limits()
}
window.addEventListener('pageshow',e=>{
 if(e.persisted&&mode==='intro')start()
 if(e.persisted&&mode==='live'){paused=true;paint()}
})
menu.addEventListener('cancel',()=>{if(mode!=='intro')setTimeout(music,0)})
fire(3,'open')
icon();start()
