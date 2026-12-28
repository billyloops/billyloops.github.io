import {pauseReason,choice} from '/assets/page-counts.js?v=1';
const status=document.getElementById('status'),button=document.getElementById('toggle');
function update(){
  const reason=pauseReason(window);
  status.textContent=({
    signal:'Paused by a browser privacy signal.',
    local:'Paused by your play stats privacy settings.',
    storage:'Paused because browser storage is unavailable.',
    optout:'Page counting is off in this browser.'
  })[reason] || 'Page counting is on for eligible pages.';
  button.hidden=!!reason && reason!=='optout';
  button.textContent=reason?'Turn page counts on':'Turn page counts off';
}
button.addEventListener('click',()=>{
  try {
    if(pauseReason(window)==='optout')localStorage.removeItem(choice);
    else localStorage.setItem(choice,'off');
    update();
  } catch { status.textContent='Your browser couldn’t save this setting. Enable Do Not Track to pause counts.'; }
});
window.addEventListener('storage',update);
window.addEventListener('pageshow',update);
update();
