import {familyTrails} from '../assets/scam-detective.js?v=map1';
import {loadPassportState} from '../assets/passport-store.js?v=family5';

function stampDate(value) {
  if (typeof value!=='string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date=new Date(value+'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0,10)===value;
}

// Certificate eligibility is derived, never stamped separately. All passport
// dates are local calendar days. UTC formatting keeps them on the same day.
export function championProgress(state) {
  const dates=familyTrails.map(t=>state?.earned?.[t.badge]).filter(stampDate);
  const remaining=familyTrails.length-dates.length;
  return {remaining,completed:remaining ? null : dates.sort().at(-1)};
}

export function displayDate(day) {
  return new Intl.DateTimeFormat('en-US',{dateStyle:'long',timeZone:'UTC'})
    .format(new Date(day+'T00:00:00Z'));
}

// The optional nickname lives only in this document and its rendered picture.
export function nickname(raw) {
  return raw.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g,'')
    .trim().replace(/\s+/g,' ').normalize('NFC');
}

const $=id=>document.getElementById(id);
let initialized=false;
let activeDay=null;
let draw=null;
let frame=0;

function redraw(exporting=false) {
  cancelAnimationFrame(frame);
  if (!activeDay || !draw) return;
  const recipient=nickname($('champion-nickname').value);
  const canvas=$('champion-preview');
  draw(canvas,recipient,exporting);
  canvas.setAttribute('aria-label',`Billy Loops Family Champion certificate${recipient?' for '+recipient:''}. Completed all 15 challenges with Billy, Kaia, Kip, Lumi and Vega on ${displayDate(activeDay)}.`);
}

function enableExports(ready) {
  $('champion-print').disabled=$('champion-download').disabled=!ready;
}

async function prepare(day) {
  const message=$('champion-message');
  message.textContent='Preparing your certificate…';
  try {
    const {makeCertificate}=await import('./award-art.js?v=1');
    const render=await makeCertificate(familyTrails,displayDate(day));
    if (activeDay!==day) return; // A reset in another tab may have relocked it.
    draw=render;
    redraw();
    enableExports(true);
    message.textContent='';
  } catch {
    if (activeDay===day) message.textContent='Your badges are safe. Reload the page to try preparing the certificate again.';
  }
}

function exportReady() {
  // Recheck even if a pending storage event has not reached this tab yet.
  const state=loadPassportState();
  if (!activeDay || activeDay!==championProgress(state).completed) {
    renderChampion(state);
    return false;
  }
  if (!draw) return false;
  redraw(true);
  return true;
}

function download() {
  if (!exportReady()) return;
  const message=$('champion-message');
  try {
    const a=document.createElement('a');
    a.download='billyloops-family-champion-'+activeDay+'.png';
    a.href=$('champion-preview').toDataURL('image/png');
    a.click();
    message.textContent='Your PNG is ready. Check your browser’s downloads.';
  } catch {
    message.textContent='Unable to download the picture. Try printing instead.';
  }
}

function printCertificate() {
  if (!exportReady()) return;
  document.body.classList.add('printing-champion');
  try {
    window.print();
  } catch {
    document.body.classList.remove('printing-champion');
    $('champion-message').textContent='Printing is unavailable. Try saving the PNG.';
  }
}

function initialize() {
  initialized=true;
  $('champion-nickname').addEventListener('input',()=>{
    cancelAnimationFrame(frame);
    frame=requestAnimationFrame(()=>redraw());
  });
  $('champion-download').addEventListener('click',download);
  $('champion-print').addEventListener('click',printCertificate);
  window.addEventListener('afterprint',()=>document.body.classList.remove('printing-champion'));
  window.addEventListener('pagehide',clearPreview);
}

function clearPreview() {
  cancelAnimationFrame(frame);
  activeDay=null;
  draw=null;
  enableExports(false);
  document.body.classList.remove('printing-champion');
  $('champion-nickname').value='';
  const canvas=$('champion-preview');
  canvas.width=300;
  canvas.height=210;
  canvas.setAttribute('aria-label','Family Champion certificate');
  $('champion-message').textContent='';
}

export function renderChampion(state) {
  if (!initialized) initialize();
  const {completed,remaining}=championProgress(state);
  const panel=$('family-champion');
  panel.hidden=false;
  panel.classList.toggle('unlocked',!!completed);
  $('champion-editor').hidden=!completed;
  const status=$('champion-status');
  const text=completed
    ? `All 15 challenges complete · Earned ${displayDate(completed)}`
    : familyTrails.some(t=>state.earned[t.badge] && !stampDate(state.earned[t.badge]))
      ? 'A saved family badge has an invalid date. Check the passport in the browser where you earned it.'
    : remaining===familyTrails.length ? 'Earn all five family badges to unlock your printable award.'
    : `Earn ${remaining} more family ${remaining===1?'badge':'badges'} to unlock your printable award.`;
  if (status.textContent!==text) status.textContent=text;
  if (completed!==activeDay) {
    clearPreview();
    activeDay=completed;
    if (completed) prepare(completed);
  }
  return !!completed;
}
