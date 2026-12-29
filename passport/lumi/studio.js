import {loadPassportState, savePassportState, PASSPORT_STORAGE_KEY} from '../../assets/passport-store.js?v=family5';
import {lumi} from '../../assets/scam-detective.js?v=family5';
import {subjects, places, palettes, greetings, hasPrompt, trained, predict, restoreCard, play} from './model.js?v=remix1';
import {drawCard, describe} from './postcard.js?v=1';

const $ = id => document.getElementById(id);
const tools = $('tools');
const canvas = $('card');
const paths = {
  balloon:'M9 16C7 13 4 11 4 8a8 7 0 1 1 16 0c0 3-3 5-5 8zM10 19h4v3h-4z M12 1Q6 8 12 16Q18 8 12 1',
  rocket:'M6 14Q7 4 22 2Q20 17 10 18Z M8 9L3 10L1 14H6 M15 16L14 21L10 23V18 M6 18L2 22 M14 9a1.5 1.5 0 1 1 3 0a1.5 1.5 0 1 1-3 0',
  kite:'M14 1L4 6L9 17L21 9Z M14 1L9 17 M4 6L21 9 M9 17Q9 22 5 20T1 22',
  peaks:'M1 20L10 3L19 20Z M14 10L17 6L23 20H19 M6 11L9 10L11 12L14 11',
  bay:'M6 16L8 8H14L16 16 M5 8H17 M8 8V4L11 2L14 4V8 M17 4L22 2 M17 6L22 7 M1 17Q4 15 7 17T13 17T19 17T23 17 M1 21Q4 19 7 21T13 21T19 21T23 21',
  pines:'M8 2L2 11H5L1 18H15L11 11H14Z M8 18V22 M14 7L17 3L22 12H20L23 18H18 M18 18V22',
};
const icon = name => `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[name]}"/></svg>`;
const swatch = id => `<span class="swatch" aria-hidden="true" style="background:linear-gradient(${palettes[id].sky.join(',')})"></span>${palettes[id].name}`;
const choices = table => Object.entries(table).map(([id,[label]])=>[id,icon(id)+label]);
const starCounts = [[4,'4 stars'],[8,'8 stars']];
const paletteChoices = Object.keys(palettes).map(id=>[id,swatch(id)]);
let passport = loadPassportState();
let card = restoreCard(passport.postcard,lumi.detectiveProgress(passport));
let saved = true;

function group(legend,action,items,style='',columns=items.length) {
  return `<fieldset><legend>${legend}</legend>
    <div class="options ${style}" style="--items:${columns}">${items.map(([value,label])=>
      `<button type="button" data-action="${action}" data-value="${value}"
        ${Object.hasOwn(card,action)?`aria-pressed="${card[action]===value}"`:''}>${label}</button>`
    ).join('')}</div></fieldset>`;
}
const heading = (title,text) => `<h2 id="question" tabindex="-1">${title}</h2><p>${text}</p>`;
const back = '<button class="back" data-action="back">← Back</button>';
const next = (label,ready) => `<div class="actions">${card.step?back:''}
  <button class="primary" data-action="next" ${ready?'':'disabled'}>${label} →</button></div>`;

function promptTools() {
  return heading('Build a picture prompt','Pick one idea from each row to tell me what to draw.')
    + group('What’s flying?', 'subject', choices(subjects))
    + group('Where?', 'place', choices(places))
    + group('How many stars?', 'stars', starCounts)
    + next('Use my prompt',hasPrompt(card));
}

function colorTools() {
  const same = card.few && card.few === card.many;
  let quiz = same ? '<div class="insight">Pick two different colors so we can tell the examples apart.</div>' : '';
  if (trained(card)) {
    const nearest = predict(card);
    quiz = card.matched
      ? `<div class="insight"><strong>That’s it!</strong> ${card.stars} is closer to ${nearest.stars} than to ${nearest.stars===2?10:2}. Your model picked ${palettes[nearest.color].name}.</div>`
      : group(`Which color will it pick for ${card.stars} stars?`,'predict',
        [card.few,card.many].map(id=>[id,swatch(id)]));
  }
  return heading('Teach the sky','Give each example a different color. The model copies the color of the closest star count.')
    + group('Example A · 2 stars','few',paletteChoices,'samples')
    + group('Example B · 10 stars','many',paletteChoices,'samples')
    + quiz + (card.matched?next('Remix my card',true):`<div class="actions">${back}</div>`);
}

function remixTools() {
  const nearest = predict(card);
  return heading('Remix your postcard',card.remixed
    ? 'Keep your favorite sky and choose a greeting for your postcard.'
    : 'Switch the number of stars. Does the model change the sky? You can switch back.')
    + group('Star count','stars',starCounts)
    + `<div class="insight">
        <div class="sky-scale" aria-hidden="true">
          <span class="sky-label">${swatch(card.few)} · 2</span><span class="sky-label">10 · ${swatch(card.many)}</span>
          <div class="scale-track"><b style="left:${(card.stars-2)*12.5}%">${card.stars}</b></div>
        </div>
        <div id="matchResult">${card.stars} stars → nearest example is ${nearest.stars} → <strong>${palettes[nearest.color].name}</strong></div>
        <button type="button" class="swap" data-action="swap" aria-describedby="matchResult">Swap the example colors</button>
      </div>`
    + group('Your greeting','greeting',Object.entries(greetings),'compact')
    + (card.remixed && card.greeting
      ? group('One last puzzle. Which credit is accurate?','credit',[
        ['model','The model drew the whole postcard.'],
        ['together','I designed the scene. The model matched the sky color.'],
      ],'',1) : '')
    + `<div class="actions">${back}</div>`;
}

function finishedTools() {
  return `<div class="earned">${saved?'✓ Creative AI Explorer badge earned!':'✓ All three steps complete!'}</div>`
    + heading('Your postcard is ready!', 'You picked the scene and taught the model with two examples. It matched the colors using just the number of stars.')
    + `<div class="actions"><button class="primary" data-action="download">Save postcard ↓</button>
        ${saved?'<a href="/passport/#badge-creative-ai-explorer">See my badge →</a>':''}</div>
      <div class="actions"><button data-action="again">Make another postcard</button></div>
      <p class="small">Save a PNG first if you want to keep this design. A new postcard replaces this one in the studio.</p>`;
}

function render() {
  const step = card.step;
  document.querySelectorAll('#steps li').forEach((li,i)=>{
    if (step===i) li.setAttribute('aria-current','step');
    else li.removeAttribute('aria-current');
    li.classList.toggle('done',step>i);
    li.firstElementChild.textContent=step>i?'✓':String(i+1);
  });
  drawCard(canvas,card);
  $('caption').textContent = step===3?'Finished card':!hasPrompt(card)?'Example':card.matched?'Your remix':'Your prompt';
  $('prompt').textContent = hasPrompt(card) && !card.matched
    ? 'Draw '+subjects[card.subject][1]+' over '+places[card.place][1]+' with '+card.stars+' stars.'
    : describe(card);
  $('storage').classList.toggle('warning',!saved);
  $('storage').textContent = saved
    ? 'Your latest postcard saves in this browser. No account needed.'
    : 'Storage is unavailable. You can still play and download the card, but this browser can’t save progress or badges.';
  tools.innerHTML = [promptTools,colorTools,remixTools,finishedTools][step]();
  $('feedback').textContent='';
}

function download() {
  try {
    const a=document.createElement('a');
    a.download='lumi-'+card.subject+'-'+card.place+'-'+predict(card).color+'.png';
    a.href=canvas.toDataURL('image/png');
    a.click();
    $('feedback').textContent='Your PNG is ready. Check your browser’s downloads.';
  } catch {
    $('feedback').textContent='This browser couldn’t download the file. You can take a screenshot of the postcard.';
  }
}

tools.addEventListener('click', event=>{
  const button=event.target.closest('button[data-action]');
  if (!button) return;
  const {action,value}=button.dataset;
  if (action==='download') return download();
  const updated=play(card,action,action==='stars'?Number(value):value);
  if (updated===card) {
    if (action==='predict') $('feedback').textContent=
      `Try again. From ${card.stars} stars, it takes ${card.stars-2} steps to reach 2 and ${10-card.stars} to reach 10. Which example is closer?`;
    if (action==='credit') $('feedback').textContent='You chose the flying object and landscape. The model only used the stars to match a color. Try again.';
    if ($('feedback').textContent) $('feedback').scrollIntoView({block:'nearest'});
    return;
  }
  const changed=card.step!==updated.step;
  // Read before writing so other adventures and stamps earned in other tabs survive.
  if (saved) passport=loadPassportState();
  if (updated.step>card.step) lumi.advance(passport,card.step);
  if (action==='back' && !passport.earned[lumi.badge]) {
    if (updated.step) passport.creative=updated.step;
    else delete passport.creative;
  }
  card=updated;
  passport.postcard=card;
  saved=savePassportState(passport);
  render();
  if (action==='swap') {
    tools.querySelector('[data-action="swap"]').focus({preventScroll:true});
    $('feedback').textContent='The star count stayed the same. The nearest example now gives you a '+palettes[predict(card).color].name+' sky.';
  } else if (changed || action==='predict' || (action==='stars' && card.step===2)) {
    $('question').focus({preventScroll:true});
    const view=document.querySelector('.workspace');
    if (view.getBoundingClientRect().top<0) view.scrollIntoView({block:'start'});
    if (updated.step===1 && updated.matched) tools.querySelector('[data-action="next"]').scrollIntoView({block:'nearest'});
  } else {
    const selection=tools.querySelector(`[data-action="${action}"][aria-pressed="true"]`);
    selection?.focus({preventScroll:true});
    if (action==='greeting' || action==='many' || action==='few') {
      (tools.querySelector('.insight') || tools.querySelector('fieldset:last-of-type'))?.scrollIntoView({block:'nearest'});
    }
  }
});

function resume() {
  if (!saved) return;
  passport=loadPassportState();
  card=restoreCard(passport.postcard,lumi.detectiveProgress(passport));
  render();
}
window.addEventListener('pageshow',e=>{if(e.persisted) resume()});
window.addEventListener('storage',e=>{if(!e.key || e.key===PASSPORT_STORAGE_KEY) resume()});
render();
document.querySelector('.workspace').hidden=false;
document.fonts.ready.then(()=>drawCard(canvas,card));
