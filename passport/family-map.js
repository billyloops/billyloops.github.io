import {familyTrails} from '../assets/scam-detective.js?v=map1';
import {championProgress} from './champion.js?v=1';

// Derive everything from the same ordered cases and badges the games use.
// Following a link must never create progress or require an earlier island.
export function mapProgress(state,hash='') {
  const islands=familyTrails.map(trail=>{
    const done=trail.detectiveProgress(state);
    const size=trail.cases.length;
    return {trail,done,size,won:done===size,next:trail.cases[done]};
  });
  const steps=islands.reduce((n,item)=>n+item.done,0);
  const total=islands.reduce((n,item)=>n+item.size,0);
  const badges=islands.filter(item=>item.won).length;
  const suggested=islands.find(item=>item.done && !item.won) || islands.find(item=>!item.won);
  const selected=islands.find(item=>hash==='#'+item.trail.badge) || suggested || islands[0];
  return {islands,steps,total,badges,suggested,selected};
}

const $=id=>document.getElementById(id);

function drawStop({trail,done,size,won},selected) {
  const status=won?'✓ Badge earned':done?'Resume':'Start';
  const stamps=trail.cases.map((_,i)=>`<i class="${i<done?'filled':''}"></i>`).join('');
  return `<a class="map-stop ${trail.host.toLowerCase()}${won?' won':''}" href="#${trail.badge}"
      ${selected?'aria-current="location"':''} aria-label="${trail.host}, ${trail.title}, ${done} of ${size} ${trail.plural} complete. ${status}">
      <span class="map-marker">${trail.portrait}${won?'<b aria-hidden="true">✓</b>':''}</span>
      <span class="map-name"><strong>${trail.host}</strong>
        <span>${trail.title}</span>
        <small>${won?status:`<span class="map-stamps" aria-hidden="true">${stamps}</span> ${done}/${size}`}</small>
      </span>
    </a>`;
}

function suggestion(item,state) {
  if (!item && !championProgress(state).completed) return `<div><strong>Check your family badges</strong>
    <span>A saved badge date is missing or invalid.</span></div><a href="#badge-scam-detective">See family badges →</a>`;
  if (!item) return `<div><strong>All five family badges earned!</strong>
    <span>Your Family Champion certificate is ready.</span></div><a href="#family-champion">View certificate →</a>`;
  const {trail,done,next}=item;
  return `<div><strong>${done?'Continue with':'Start with'} ${trail.host}</strong>
    <span>${next.title} · Step ${done+1} of ${trail.cases.length}</span></div>
    <a href="${next.url}" aria-label="${done?'Resume':'Play now'} ${next.title} with ${trail.host}">${done?'Resume':'Play now'} →</a>`;
}

export function renderFamily(state) {
  const {islands,steps,total,badges,suggested,selected}=mapProgress(state,location.hash);
  const map=$('family-choices');
  const previous=map.querySelector('a:focus')?.hash;
  const resumeFocused=$('map-next').contains(document.activeElement);
  const totals=`<span><strong>${badges}/${islands.length}</strong> badges</span>
    <span><strong>${steps}/${total}</strong> steps</span>`;
  if ($('map-totals').innerHTML!==totals) $('map-totals').innerHTML=totals;
  map.innerHTML=islands.map(item=>drawStop(item,item===selected)).join('');
  if (previous) [...map.children].find(link=>link.hash===previous)?.focus({preventScroll:true});
  $('map-next').innerHTML=suggestion(selected.won?suggested:selected,state);
  if (resumeFocused) $('map-next').querySelector('a').focus({preventScroll:true});
  for (const island of islands) {
    const panel=$(island.trail.badge);
    panel.hidden=island!==selected;
    if (!panel.hidden) island.trail.renderAdventure(panel,state);
  }
}

// Inactive adventure panels are hidden when fragment navigation starts.
// Revisit the target once visible, including for keyboard and history navigation.
export function showDestination() {
  const target=$(location.hash.slice(1));
  if (target && (target.id==='family-adventures' || target.id==='family-champion' || target.classList.contains('detective-hub'))) {
    target.focus({preventScroll:true});
    target.scrollIntoView({block:'start'});
  }
}
