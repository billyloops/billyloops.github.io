import {loadPassportState, savePassportState, todayLocalDateKey} from './passport-store.js?v=detective1';

const home = '/passport/#scam-detective';
const badge = 'scam-detective';
const cases = [
  {
    title:'Spot the Scam', url:'/spot-the-scam/?adventure=kaia',
    task:'Find the three warning signs in a delivery message. Then choose a safe way to check the parcel.',
    lesson:'You went straight to the carrier. Now an email wants our AI helper to send a private code. Let’s stop it.',
    icon:'M3 6h18v12H3z M3 6l9 7 9-7',
  },
  {
    title:'Agent Lab', url:'/agent-lab/?mission=inbox&adventure=kaia',
    task:'Protect the inbox. Switch on guardrails to block a hidden request, or try Recommended Fix.',
    lesson:'The code stayed private! An email can hide instructions, and an AI answer can hide a mistake. Let’s check one.',
    icon:'M12 2l8 3v6c0 5-4 9-8 11-4-2-8-6-8-11V5z M8 11l3 3 5-6',
  },
  {
    title:'Hallucination Hunter', url:'/hallucination-hunter/?adventure=kaia',
    task:'Pick the claim you think is false. Then finish “Before you share” to check the evidence.',
    lesson:'You checked the source, protected a code and looked for evidence. That’s how a detective handles a suspicious message.',
    icon:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0 M15 15l6 6 M7 10l2 2 4-4',
  },
];
export function detectiveProgress(state) {
  if (state.earned[badge]) return cases.length;
  return [1,2].includes(state.detective) ? state.detective : 0;
}

// Only the next unfinished case can advance. A replay keeps the original stamp.
export function completeCase(index, storage) {
  const state = loadPassportState(storage);
  const done = detectiveProgress(state);
  if (index !== done || !cases[index]) return done;
  if (index === cases.length - 1) {
    const today = todayLocalDateKey();
    state.earned[badge] = today;
    if (!state.activeDates.includes(today)) state.activeDates.push(today);
    delete state.detective;
  } else state.detective = index + 1;
  return savePassportState(state, storage) ? index + 1 : null;
}

const portrait = '<span class="sd-portrait" aria-hidden="true"></span>';
const icon = path => `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;
const award = `<span class="sd-medal" aria-hidden="true">${icon(cases[2].icon)}</span>`;
function meter(done) {
  return `<div class="sd-meter"><span>${done} of 3 cases solved</span><div aria-hidden="true">${cases.map((_,i)=>`<i class="${i<done?'sd-filled':''}"></i>`).join('')}</div></div>`;
}
function nextLink(index) {
  if (index===3) return '<a class="sd-next" href="/passport/#badge-scam-detective">See my badge →</a>';
  return `<a class="sd-next" href="${cases[index].url}">${index?'Continue to':'Start with'} ${cases[index].title} →</a>`;
}

export function renderAdventure(root,state) {
  const done = detectiveProgress(state);
  const won = done===3;
  root.innerHTML = `<div class="sd-head">${portrait}
    <div><span class="sd-label">Family adventure · Kaia</span>
    <h2 id="detective-title">Scam Detective</h2>
    <p>${won?'Case closed! You earned the Scam Detective badge.':done?'Welcome back, detective. Let’s pick up where we left off.':'A parcel notice, a hidden request and a shaky claim. Can you help me solve all three?'}</p></div>
    ${award}</div>
    <ol>${cases.map(({title,task,icon:path},i)=>`<li class="${i<done?'sd-done':''}" ${i===done?'aria-current="step"':''}>
      <div>${icon(path)}<span>Case 0${i+1} · ${i<done?'✓ Solved':i===done?'Up next':'Later'}</span></div>
      <h3>${title}</h3><p>${task}</p></li>`).join('')}</ol>
    <div class="sd-foot">${meter(done)}${won?`<a class="sd-next" href="${cases[0].url}">Play again →</a>`:nextLink(done)}</div>
    <small>About 5 minutes · Progress saves on this browser when storage is available. No account needed.</small>`;
}

// Explicit adventure links keep ordinary games and shared practice links independent.
export function joinCase(index) {
  if (typeof location === "undefined") return;
  const params = new URLSearchParams(location.search);
  if (params.get('adventure')!=='kaia' || params.has('practice') || params.has('round') || params.has('patched')) return;
  const item = cases[index];
  if (!item || location.pathname!==item.url.split('?')[0] || (index===1 && params.get('mission')!=='inbox')) return;
  const bar = document.createElement('aside');
  bar.className = 'sd-bar';
  bar.setAttribute('aria-label','Scam Detective adventure');
  document.querySelector('main').prepend(bar);
  const result = document.createElement('div');
  result.className = 'sd-result';
  result.tabIndex = -1;
  function progress(done) {
    bar.innerHTML = `${portrait}<div><a href="${home}">Scam Detective · Case ${index+1} of 3</a>
      <p>${done<index?'Finish the earlier cases first to unlock this one.':item.task}</p>
      ${done<index?nextLink(done):meter(done)}
      ${index===1 && done>=index?'<a href="#surgeryHeading">Go to guardrails ↓</a>':''}</div>`;
  }
  progress(detectiveProgress(loadPassportState()));
  window.addEventListener('pageshow', e => {
    if (e.persisted) {
      const done = detectiveProgress(loadPassportState());
      if (done <= index) result.remove();
      progress(done);
    }
  });
  return function solved(panel) {
    const done = completeCase(index);
    if (done === null) {
      result.innerHTML = `<p>Case solved! This browser couldn’t save your progress. Enable site storage to earn the badge.</p><a href="${home}">Back to Kaia</a>`;
    } else {
      progress(done);
      const ready = done>index;
      const won = ready && index===2;
      result.innerHTML = `<div class="sd-head">${won?award:portrait}<div>
        <strong>${won?'Scam Detective badge earned!':ready?'Kaia · Case '+(index+1)+' solved':'Kaia · One step at a time'}</strong>
        <p>${ready?item.lesson:'Finish the earlier case, then come back to this one.'}</p></div></div>
        ${nextLink(ready?index+1:done)}`;
    }
    panel.append(result);
    if (index!==2) {
      result.focus({preventScroll:true});
      result.scrollIntoView({block:'nearest'});
    }
  };
}
