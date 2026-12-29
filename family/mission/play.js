import {choosePart,dateLabel,missionFor,parts,released,robotShelf,stations,weekNumber} from './workshop.js?v=1';

const by = id=>document.getElementById(id);
const controls=by('controls'), garage=by('garage');
let storage;
try { storage=window.localStorage; } catch { /* Private browsing can disable access. */ }
const shelf=robotShelf(storage);
let latest=weekNumber(new Date());
let story, step, phase;

// WebKit can lose gradient fills inside an external SVG <use>. Share the
// original artwork with the homepage and bring its definitions into this page.
const artFile='./rover.svg?v=1';
let sprite=artFile;
async function loadArt() {
  try {
    const response=await fetch(artFile,{mode:'same-origin'});
    if (!response.ok) return;
    const drawing=new DOMParser().parseFromString(await response.text(),'image/svg+xml');
    const defs=drawing.querySelector('svg > defs');
    if (!defs) return;
    by('robot-parts').append(document.importNode(defs,true));
    sprite='';
    for (const layer of document.querySelectorAll('.robot use')) {
      layer.setAttribute('href',layer.getAttribute('href').slice(artFile.length));
    }
  } catch { /* External references still work when a second read is blocked. */ }
}

const colors=['#31d8ee','#fe837b','#ffac44','#bd95ff','#ffdc68'];
const icons={
  wheels:'M4 12a8 8 0 1 0 16 0a8 8 0 1 0-16 0M9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0',
  tracks:'M7 6h10a6 6 0 0 1 0 12H7a6 6 0 0 1 0-12M6 11v2m6-2v2m6-2v2',
  floats:'M3 11h18l-3 5H6zM12 11V3l6 5h-6M2 20q2-2 5 0t5 0t5 0t5 0',
  legs:'M2 20h6v-5h6v-5h7M6 3l6 2-4 6-3-1M18 15l3 5',
  mic:'M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0zM5 10a7 7 0 0 0 14 0M12 17v5M8 22h8',
  heat:'M9 14V6a3 3 0 0 1 6 0v8a5 5 0 1 1-6 0M12 11v7m6-13h3m-3 4h2',
  camera:'M3 7h5l2-3h4l2 3h5v13H3zM8 13a4 4 0 0 0 8 0a4 4 0 0 0-8 0',
  radio:'M10 10a2 2 0 0 0 4 0a2 2 0 0 0-4 0M7 5q-5 5 0 10M17 5q5 5 0 10M4 2q-8 8 0 16M20 2q8 8 0 16M12 12v10m-4 0h8',
  fan:'M12 12C7-2 24 1 15 9M12 12C27 8 21 25 15 16M12 12C5 26-4 11 7 13M12 12C-2 6 10-2 10 8M10 12a2 2 0 0 0 4 0a2 2 0 0 0-4 0',
  grip:'M6 3l-3 7 6 7h6l6-7-3-7-3 2 1 5-4 3-4-3 1-5zM9 17v4h6v-4',
  magnet:'M4 4h5v9a3 3 0 0 0 6 0V4h5v9a8 8 0 0 1-16 0zM4 9h5m6 0h5',
  lamp:'M8 15a7 7 0 1 1 8 0l-1 2H9zM10 21h4M12 17v-6',
  check:'M4 12l5 5L20 6',
  arrow:'M4 12h16m-6-6 6 6-6 6',
  calendar:'M3 6h18v15H3zM7 3v6m10-6v6M3 11h18M8 16h2m4 0h2',
};
const icon=name=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[name]+'"/></svg>';
const action=(id,label)=>'<button class="primary" data-action="'+id+'">'+label+icon('arrow')+'</button>';

// The only markup values are the fixed parts and authored mission text.
// The shelf provides a validated number, never a label or SVG reference.
function robot(item,count) {
  const fitted=item.clues.slice(0,count).map(([part])=>part);
  const label=item.name+(count?' with '+fitted.map(key=>parts[key][0]).join(', '):' ready to build');
  const layers=[fitted[0],'core',fitted[1],fitted[2]].filter(Boolean);
  return '<svg class="robot" style="color:'+colors[item.number%colors.length]+'" role="img" aria-label="'+label+
    '" viewBox="-18 0 410 410">'+layers.map(key=>
      '<use href="'+sprite+'#'+key+'"/>').join('')+'</svg>';
}

function speaker(name,quote) {
  return '<div class="speaker '+name.toLowerCase()+'"><span class="face" aria-hidden="true"></span>'+
    '<div><strong>'+name+'</strong><p>'+quote+'</p></div></div>';
}

function showBuild(count,newPart) {
  by('model').innerHTML=robot(story,count);
  // Only a fresh install moves. Loaded builds and the other layers stay still.
  if (newPart) {
    const layer=by('model').querySelector('use[href$="#'+newPart+'"]');
    layer.dataset.install=stations[count-1].name;
  }
  const label=newPart?' · '+parts[newPart][0]:'';
  by('plate').hidden=false;
  by('plate').innerHTML='<strong>'+story.name+'</strong><span>'+count+' of 3 fitted'+label+'</span>';
  by('workshop').dataset.phase=phase;
  refreshShelf();
}

function refreshShelf() {
  const list=released(latest);
  const built=list.filter(item=>shelf.read(item.id)===3).length;
  by('total').textContent=built;
  const notice=shelf.temporary ?
    'Storage is unavailable. Your new builds last until you leave this page.' :
    'Only the number of parts on each robot is saved in this browser. No account needed.';
  if (by('storage').textContent!==notice) by('storage').textContent=notice;
  if (!garage.open) return;
  by('shelf-summary').textContent=(built===0?'Build your first robot together.':
    built+' robot'+(built===1?'':'s')+' built together.')+' A new mission opens every Monday.';
  by('collection').innerHTML=list.map(item=>{
    const count=shelf.read(item.id);
    const label=count===3?'Built · View':count?'Resume · '+count+'/3':'Build now';
    return '<button data-week="'+item.number+'"><span class="mini" aria-hidden="true">'+robot(item,count)+'</span>'+
      '<span><small>'+(item.number===latest?'This week':dateLabel(item.number))+'</small>'+
      '<strong>'+item.name+'</strong><span>'+item.title+'</span><b>'+label+' →</b></span></button>';
  }).join('');
}

function updateCalendar() {
  const current=weekNumber(new Date());
  if (current!==latest) {
    latest=current;
    refreshShelf();
  }
  // Keep focus on the active button when returning to an unchanged tab.
  const calendarKey=latest+'-'+story.number;
  if (by('next').dataset.week===calendarKey) return;
  by('next').dataset.week=calendarKey;
  by('date').textContent='Week of '+dateLabel(story.number);
  const here=story.number===latest;
  const upcoming=missionFor(latest+1);
  by('next').innerHTML=here ?
    '<div>'+icon('calendar')+'<p><span>Next Monday · '+dateLabel(latest+1)+'</span><strong>'+upcoming.title+'</strong></p></div>'+
      (latest?'<button data-action="shelf">See all missions →</button>':'') :
    '<div>'+icon('calendar')+'<p><span>This week’s mission</span><strong>'+missionFor(latest).title+'</strong></p></div>'+
      '<button data-action="current">Play this week →</button>';
  by('next').hidden=false;
}

function focusTitle() {
  const target=controls.querySelector('h2');
  target.focus({preventScroll:true});
  const workshop=by('workshop').getBoundingClientRect();
  if (workshop.top<0 || controls.getBoundingClientRect().bottom>innerHeight) {
    // Show the whole finished robot first, even when its recap needs a scroll.
    const top=phase==='complete' ? workshop.top-8 :
      Math.max(workshop.top,controls.getBoundingClientRect().bottom-innerHeight+12);
    window.scrollBy(0,Math.min(top,target.getBoundingClientRect().top-48));
  }
}

function load(number,initial=false) {
  story=missionFor(number);
  step=shelf.read(story.id);
  updateCalendar();
  if (step===3) return finish(initial);
  phase='intro';
  showBuild(step);
  controls.innerHTML='<p class="kicker">'+(step?'Build in progress':'3 clues · Solo or together')+'</p>'+
    '<h2 tabindex="-1">'+story.title+'</h2>'+speaker(story.hosts[0],story.goal)+
    '<p class="brief">Take turns fitting parts to '+story.name+'. Check each clue before you trust the robot’s simulated AI.</p>'+
    action('start',(step?'Resume ':'Build ')+story.name);
  if (!initial) focusTitle();
}

function turn() {
  phase='turn';
  const station=stations[step], suggestion=story.suggestions[step];
  showBuild(step);
  controls.innerHTML='<p class="kicker">Turn '+(step+1)+' of 3 · '+station.name+'</p>'+
    '<h2 tabindex="-1">'+station.question.replace('{bot}',story.name)+'</h2>'+
    speaker(story.hosts[step],story.clues[step][1])+
    '<p class="guess">AI suggests <strong>'+parts[suggestion][0]+'</strong></p>'+
    '<div class="tools" role="group" aria-label="Pick a part">'+station.choices.map(key=>
      '<button data-part="'+key+'">'+icon(key)+'<span>'+parts[key][0]+'<small>'+parts[key][1]+'</small></span></button>'
    ).join('')+'</div><p role="status" id="hint"></p>';
  focusTitle();
}

function tryPart(button) {
  const choice=choosePart(story,step,button.dataset.part);
  if (!choice || phase!=='turn') return;
  if (!choice.correct) {
    button.setAttribute('aria-disabled','true');
    const hint=by('hint');
    hint.textContent=parts[choice.part][0]+' won’t fit this clue. '+choice.tip+' Try again.';
    if (hint.getBoundingClientRect().bottom>innerHeight) hint.scrollIntoView({block:'nearest'});
    return;
  }
  step++;
  shelf.save(story.id,step);
  if (step===3) return finish(false,choice.part);
  phase='fitted';
  showBuild(step,choice.part);
  controls.innerHTML='<p class="kicker">'+icon('check')+' Part '+step+' fitted</p>'+
    '<h2 tabindex="-1">'+parts[choice.part][0]+' installed!</h2>'+
    '<p class="result">'+(choice.agrees?'The AI got this one right. ':'You caught the AI’s mistake. ')+choice.tip+'</p>'+
    speaker(story.hosts[step],'My clue is next. Pass the device to another builder or keep playing solo.')+
    action('continue','Next turn');
  focusTitle();
}

function finish(initial=false,newPart) {
  phase='complete';
  showBuild(3,newPart);
  const right=story.clues.filter(([key],i)=>story.suggestions[i]===key).length;
  const tool=story.clues[2][0];
  controls.innerHTML='<p class="kicker">'+icon('check')+' Mission complete</p>'+
    '<h2 tabindex="-1">'+story.name+' to the rescue!</h2><p class="result">'+story.ending+'</p>'+
    '<p class="recap">'+parts[tool][3]+' The AI matched '+right+' of the 3 clues.</p>'+
    '<ul class="kit">'+story.clues.map(([part],i)=>'<li>'+icon(part)+parts[part][0]+
      '<small>'+(story.suggestions[i]===part?'AI agreed':'AI picked '+parts[story.suggestions[i]][0])+'</small></li>').join('')+'</ul>'+
    '<p class="discuss"><strong>Talk together</strong> Which clue helped you catch an AI mistake?</p>'+
    '<div class="actions">'+action('shelf','Your robots')+'<button data-action="replay">Replay</button></div>'+
    '<details><summary>Review all three clues</summary>'+story.clues.map(([part,clue],i)=>
      '<p><strong>'+story.hosts[i]+'’s clue</strong> '+clue+'</p><p>'+parts[part][3]+'</p>').join('')+'</details>';
  if (!initial) focusTitle();
}

function openShelf() {
  updateCalendar();
  garage.showModal();
  refreshShelf();
  garage.scrollTop=0;
}
by('shelf').hidden=false;
by('shelf').addEventListener('click',openShelf);
by('close').addEventListener('click',()=>garage.close());
garage.addEventListener('click',event=>{
  const button=event.target.closest('button[data-week]');
  if (!button) return;
  const number=Number(button.dataset.week);
  if (!released(latest).some(item=>item.number===number)) return;
  garage.close();
  load(number);
});
document.querySelector('main').addEventListener('click',event=>{
  const button=event.target.closest('button');
  if (!button || button.getAttribute('aria-disabled')==='true') return;
  if (button.dataset.part) return tryPart(button);
  switch (button.dataset.action) {
    case 'start':
    case 'continue': return turn();
    case 'replay': step=0; return turn();
    case 'current': return load(latest);
    case 'shelf': return openShelf();
  }
});

loadArt();
load(latest,true);
// Never interrupt a family that’s mid-build on Sunday night.
function rollover() {
  updateCalendar();
  const now=new Date();
  const next=new Date(now.getFullYear(),now.getMonth(),now.getDate()+7-(now.getDay()+6)%7);
  setTimeout(rollover,next-now+500);
}
rollover();
window.addEventListener('pageshow',updateCalendar);
document.addEventListener('visibilitychange',()=>{if(!document.hidden) updateCalendar();});
