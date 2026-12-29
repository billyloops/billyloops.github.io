import {loadPassportState, savePassportState, PASSPORT_STORAGE_KEY} from '../../assets/passport-store.js?v=family5';
import {vega} from '../../assets/scam-detective.js?v=family5';
import {
  walls, rugs, times, sides, buddies, original, sample, change, keep, mistakes,
  choose, hint, freshDesign, restoreDesign, roomDescription, finalPrompt,
} from './design.js?v=1';
import {drawRoom} from './room.js?v=1';

const $ = id => document.getElementById(id);
let passport=loadPassportState();
let room=restoreDesign(passport.room,vega.detectiveProgress(passport));
let saved=true;
let comparing=false;
let lastRoom=null;
function designStatus() {
  const pin=$('pin');
  if (pin) {
    pin.textContent=room.side==='left'?'✓ Window kept on the left':'Move the window back to the left';
    pin.classList.toggle('kept',room.side==='left');
  }
}

function preview() {
  const before = comparing || room.step===0;
  const picture = before ? original : room.step===1 ? sample : room;
  const label = before ? 'Original room' : room.step===1 ? 'Sample edit' : 'My room';
  $('label').textContent = room.step===0 ? 'Original room' : 'Your finished design';
  $('label').hidden = ![0,3].includes(room.step);
  $('compare').hidden = !$('label').hidden;
  $('original').setAttribute('aria-pressed',String(before));
  $('edit').setAttribute('aria-pressed',String(!before));
  $('edit').textContent=room.step===1 ? 'Sample edit' : 'My room';
  const description=label+'. '+roomDescription(picture);
  $('description').textContent=description;
  $('room').setAttribute('aria-label',description);
  drawRoom($('room'),picture);
}
$('original').onclick=()=>{comparing=true; preview()};
$('edit').onclick=()=>{comparing=false; preview()};

function options(key,legend,choices) {
  return `<fieldset><legend>${legend}</legend><div class="choices ${key}">${Object.entries(choices).map(([value,item])=>{
    const label = key==='wall' ? item.name : item;
    const swatch = key==='wall' ? `<span class="paint" style="background:${item.color}"></span>`
      : key==='rug' ? `<span class="fabric ${value}"></span>` : '';
    return `<button type="button" data-action="${key}" data-value="${value}"
      ${key==='mistake'?'':`aria-pressed="${room[key]===value}"`}>${swatch}${label}</button>`;
  }).join('')}</div></fieldset>`;
}
const title = text=>`<h2 id="question" tabindex="-1">${text}</h2>`;
const primary = text=>`<button type="button" class="primary" data-action="submit">${text} →</button>`;

function promptStep() {
  return title('Fix the Prompt')
    + '<p>“Make it cozy” is too vague. I want blue walls and a striped rug. My window needs to stay on the left.</p>'
    + options('change','What should change?',change)
    + options('keep','What should stay?',keep)
    + primary('Check my prompt');
}
function inspectStep() {
  return title('Spot the Design Mistake')
    + '<p>Switch between the original and the sample edit. Did the design follow your whole prompt?</p>'
    + `<blockquote>${change.specific} ${keep.window}</blockquote>`
    + options('mistake','Which change broke your rule?',mistakes);
}
function designerStep() {
  return title('Dream Room Designer')
    + '<p>You spotted the move! Even a clear prompt can lead to a mistake. Put the window back and change at least one style choice.</p>'
    + options('side','Window position',sides)
    + '<div class="design-feedback"><span id="pin" role="status"></span>'
    + (lastRoom ? '<button type="button" data-action="restore">Restore last room</button>' : '') + '</div>'
    + options('wall','Wall color',walls)
    + options('rug','Rug pattern',rugs)
    + options('time','Time of day',times)
    + options('buddy','Reading buddy',buddies)
    + primary('Finish my room');
}
function result() {
  return `<p class="success">✓ ${saved?'AI Design Master badge earned!':'All three steps complete!'}</p>`
    + title('Your reading nook is ready')
    + (saved?'':'<p class="warning">Storage is unavailable. Download this room now. The badge and room won’t be saved in this browser.</p>')
    + '<p>You kept the window in place and made the room your own. Here’s a prompt for this design.</p>'
    + `<blockquote>${finalPrompt(room)}</blockquote>
      <button type="button" data-action="download" class="primary">Save room as PNG ↓</button>
      <div class="actions">
        ${saved?'<a href="/passport/#badge-ai-design-master">See my badge →</a>':''}
        <button type="button" data-action="remix">Edit room</button>
        <button type="button" data-action="again">Start over</button>
      </div>
      <p class="small">While editing, you can restore this room until you leave the page. Save a PNG before starting over.</p>`;
}

function render() {
  [...$('steps').children].forEach((li,i)=>{
    li.classList.toggle('done',room.step>i);
    li.querySelector('b').textContent=room.step>i?'✓':i+1;
    if (room.step===i) li.setAttribute('aria-current','step');
    else li.removeAttribute('aria-current');
  });
  comparing=false;
  preview();
  $('panel').innerHTML=[promptStep,inspectStep,designerStep,result][room.step]();
  designStatus();
  $('feedback').textContent='';
}

function download() {
  try {
    const a=document.createElement('a');
    a.download=`vega-${room.wall}-${room.rug}-${room.time}.png`;
    a.href=$('room').toDataURL('image/png');
    a.click();
    $('feedback').textContent='Your PNG is ready. Check your browser’s downloads.';
  } catch {
    $('feedback').textContent='This browser couldn’t download the PNG. You can take a screenshot of your room.';
  }
}

$('panel').addEventListener('click',event=>{
  const button=event.target.closest('button[data-action]');
  if (!button) return;
  const {action,value}=button.dataset;
  let next=room;
  if (room.step===3) {
    if (action==='download') return download();
    if (action==='again') {lastRoom=null;next=freshDesign()}
    if (action==='remix') {lastRoom={...room};next={...room,step:2}}
  } else if (action==='restore' && room.step===2 && lastRoom) {
    next=lastRoom;
  } else if (action==='submit' || action==='mistake') {
    const message=hint(room,value);
    if (message) {
      $('feedback').textContent=message+' Try again.';
      $('feedback').scrollIntoView({block:'nearest'});
      return;
    }
    next={...room,step:room.step+1};
  } else next=choose(room,action,value);
  if (next===room) return;

  // Update the room and its earned step in the same local write.
  if (saved) passport=loadPassportState();
  const moved=next.step!==room.step;
  if (next.step>room.step) vega.advance(passport,room.step);
  passport.room=room=next;
  saved=savePassportState(passport);
  if (!saved) $('storage').textContent='Storage is unavailable. You can still play and download your picture, but progress and badges won’t be saved.';
  if (moved) {
    render();
    $('question').focus({preventScroll:true});
    // Keep the stage and current step together when the question changes.
    const top=innerWidth>810 ? 0 : $('steps').getBoundingClientRect().top+scrollY-12;
    window.scrollTo({top});
  } else {
    $('feedback').textContent='';
    button.parentElement.querySelectorAll('button').forEach(el=>el.setAttribute('aria-pressed',String(el===button)));
    if (room.step===2) {comparing=false;preview();designStatus()}
  }
});

function resume() {
  if (!saved) return;
  lastRoom=null;
  passport=loadPassportState();
  room=restoreDesign(passport.room,vega.detectiveProgress(passport));
  render();
}
window.addEventListener('pageshow',e=>{if(e.persisted) resume()});
window.addEventListener('storage',e=>{if(!e.key || e.key===PASSPORT_STORAGE_KEY) resume()});
render();
document.querySelector('.workspace').hidden=false;
