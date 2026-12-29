import {loadPassportState, savePassportState, todayLocalDateKey} from './passport-store.js?v=family5';

const kaiaCases = [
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

const billyCases = [
  {
    title:'Real or AI?', url:'/real-or-ai/?adventure=billy',
    task:'Pick the AI image, then answer the evidence question. What would help you verify the photo?',
    lesson:'A strange detail is a clue. The original photo is stronger evidence. Let’s see what backs up a headline.',
    icon:'M3 4h18v16H3z M3 16l5-5 4 4 3-3 6 6 M15 8h2',
  },
  {
    title:'Play the News', url:'/play-the-news/?adventure=billy',
    task:'Read the briefing, answer both questions and choose “See results” to compare your answers.',
    lesson:'A headline only tells part of the story. Now let’s see if we can catch a confident mistake in an AI answer.',
    icon:'M5 3h16v18H5z M2 7v11q0 3 3 3 M8 7h10 M8 11h4v5H8z M15 11h3 M15 15h3',
  },
  {
    title:'Hallucination Hunter', url:'/hallucination-hunter/?adventure=billy',
    task:'Find the claim you think is false. Finish “Before you share” to check the evidence.',
    lesson:'You checked a photo, a headline and an AI answer. Next time a claim surprises you, ask what evidence would settle it.',
    icon:kaiaCases[2].icon,
  },
];

function adventure({host, badge, title, key, cases, intro, unit='Case', plural='cases', reopen}) {
  const home = '/passport/#' + badge;
  const slug = host.toLowerCase();
  function detectiveProgress(state) {
    if (state.earned[badge]) return cases.length;
    return [1,2].includes(state[key]) ? state[key] : 0;
  }

  // Only the next unfinished case can advance. A replay keeps the original stamp.
  function advance(state, index) {
    const done = detectiveProgress(state);
    if (index !== done || !cases[index]) return done;
    if (index === cases.length - 1) {
      const today = todayLocalDateKey();
      state.earned[badge] = today;
      if (!state.activeDates.includes(today)) state.activeDates.push(today);
      delete state[key];
    } else state[key] = index + 1;
    return index + 1;
  }

  function completeCase(index, storage) {
    const state = loadPassportState(storage);
    const previous = detectiveProgress(state);
    const done = advance(state, index);
    if (previous === done) return done;
    return savePassportState(state, storage) ? done : null;
  }

  const portrait = `<span class="sd-portrait sd-${slug}" aria-hidden="true"></span>`;
  const icon = path => `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;
  const award = `<span class="sd-medal" aria-hidden="true">${icon(cases[2].icon)}</span>`;
  function meter(done) {
    return `<div class="sd-meter"><span>${done} of 3 ${plural} complete</span><div aria-hidden="true">${cases.map((_,i)=>`<i class="${i<done?'sd-filled':''}"></i>`).join('')}</div></div>`;
  }
  function nextLink(index) {
    if (index===3) return `<a class="sd-next" href="/passport/#badge-${badge}">See my badge →</a>`;
    return `<a class="sd-next" href="${cases[index].url}">${index?'Continue to':'Start with'} ${cases[index].title} →</a>`;
  }

  function renderAdventure(root,state) {
    root.classList.add(slug);
    const done = detectiveProgress(state);
    const won = done===3;
    root.innerHTML = `<div class="sd-head">${portrait}
      <div><span class="sd-label">Family adventure · ${host}</span>
      <h2 id="${badge}-title">${title}</h2>
      <p>${won?`Adventure complete! You earned the ${title} badge.`:done?'Welcome back! Let’s pick up where we left off.':intro}</p></div>
      ${award}</div>
      <ol>${cases.map(({title,task,icon:path},i)=>`<li class="${i<done?'sd-done':''}" ${i===done?'aria-current="step"':''}>
        <div>${icon(path)}<span>${unit} 0${i+1} · ${i<done?'✓ Complete':i===done?'Up next':'Later'}</span></div>
        <h3>${title}</h3><p>${task}</p></li>`).join('')}</ol>
      <div class="sd-foot">${meter(done)}${won?`<a class="sd-next" href="${cases[0].url}">${reopen || 'Play again'} →</a>`:nextLink(done)}</div>
      <small>About 5 minutes · Progress saves on this browser when storage is available. No account needed.</small>`;
  }

  // Explicit adventure links keep ordinary games and shared practice links independent.
  function joinCase(index) {
    if (typeof location === "undefined") return;
    const params = new URLSearchParams(location.search);
    if (params.get('adventure')!==slug || params.has('edition') || params.has('practice') || params.has('round') || params.has('patched')) return;
    const item = cases[index];
    if (slug==='kip' && params.get('race')!==String(index+1)) return;
    if (!item || location.pathname!==item.url.split('?')[0] || (slug==='kaia' && index===1 && params.get('mission')!=='inbox')) return;
    const bar = document.createElement('aside');
    bar.className = 'sd-bar ' + slug;
    bar.setAttribute('aria-label',title + ' adventure');
    document.querySelector('main').prepend(bar);
    const result = document.createElement('div');
    result.className = 'sd-result ' + slug;
    result.tabIndex = -1;
    function progress(done) {
      bar.innerHTML = `${portrait}<div><a href="${home}">${title} · ${unit} ${index+1} of 3</a>
        <p>${done<index?`Finish the earlier ${plural} first to unlock this one.`:item.task}</p>
        ${done<index?nextLink(done):meter(done)}
        ${slug==='kaia' && index===1 && done>=index?'<a href="#surgeryHeading">Go to guardrails ↓</a>':''}</div>`;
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
        result.innerHTML = `<p>${unit} complete! This browser couldn’t save your progress. Enable site storage to earn the badge.</p><a href="${home}">Back to ${host}</a>`;
      } else {
        progress(done);
        const ready = done>index;
        const won = ready && index===2;
        result.innerHTML = `<div class="sd-head">${won?award:portrait}<div>
          <strong>${won?title + ' badge earned!':ready?host + ' · ' + unit + ' '+(index+1)+' complete':host + ' · One step at a time'}</strong>
          <p>${ready?item.lesson:'Finish the earlier step, then come back to this one.'}</p></div></div>
          ${nextLink(ready?index+1:done)}`;
      }
      panel.append(result);
      if (slug==='kip' || index===1 || (index===0 && slug==='kaia')) {
        result.focus({preventScroll:true});
        result.scrollIntoView({block:'nearest'});
      }
    };
  }
  return {detectiveProgress, advance, completeCase, renderAdventure, joinCase, badge, host, title, portrait, plural};
}

const kaia = adventure({
  host:'Kaia', badge:'scam-detective', title:'Scam Detective', key:'detective', cases:kaiaCases,
  intro:'A parcel notice, a hidden request and a shaky claim. Can you help me solve all three?',
});
export const billy = adventure({
  host:'Billy', badge:'ai-investigator', title:'AI Investigator', key:'investigator', cases:billyCases,
  intro:'A convincing photo, a bold headline and a confident AI. Which clues can we trust?',
});
export const kip = adventure({
  host:'Kip', badge:'ai-racing-champion', title:'AI Racing Champion', key:'racing', unit:'Race', plural:'races',
  intro:'My fastest driver on the oval might crash on the bends. Help me pick a team for both tracks!',
  cases:[
    {
      title:'S-curve test', url:'/games/neural-racing/?adventure=kip&race=1',
      task:'Predict how the oval champion will handle the bends. Race the next generation and compare.',
      lesson:'A new track can trip up a trained driver. Now let’s see what happens when a sensor goes dark.',
      icon:'M5 21V3m0 1c5-5 9 5 15 0v10c-6 5-10-5-15 0',
    },
    {
      title:'Sensor showdown', url:'/games/neural-racing/?adventure=kip&race=2',
      task:'Switch off one sensor at a time. Which missing sensor costs us more gates?',
      lesson:'Same car, same bends, one change. That’s how we isolated the effect of each sensor.',
      icon:'M12 21V5m-7 5 7 11 7-11M3 6q9-8 18 0',
    },
    {
      title:'Two-track final', url:'/games/neural-racing/?adventure=kip&race=3',
      task:'Test two setups. Choose the one that clears at least 30 gates on each track.',
      lesson:'You looked past the fastest single run and picked a driver that could handle both tracks. That’s a champion!',
      icon:'M6 3h12v6a6 6 0 0 1-12 0z M6 5H2q0 7 5 7 M18 5h4q0 7-5 7 M12 15v6 M7 21h10',
    },
  ],
});
export const lumi = adventure({
  host:'Lumi', badge:'creative-ai-explorer', title:'Creative AI Explorer', key:'creative',
  unit:'Step', plural:'steps', reopen:'Open postcard studio',
  intro:'Let’s make a postcard! You choose what flies across the sky. Can a model learn your colors from just two examples?',
  cases:[
    {
      title:'Picture prompt', url:'/passport/lumi/',
      task:'Choose a flying object, a landscape and a sky full of stars.',
      icon:'M4 4h16v16H4z M4 16l5-5 4 4 3-3 4 4 M14 8h2',
    },
    {
      title:'Color lab', url:'/passport/lumi/',
      task:'Label two skies with colors. Predict which one the model will use for your picture.',
      icon:'M9 3h6 M10 3v6L4 19q-1 2 2 2h12q3 0 2-2L14 9V3 M8 13h8',
    },
    {
      title:'Postcard remix', url:'/passport/lumi/',
      task:'Change the stars, pick a greeting and give credit for the finished design.',
      icon:'M3 5h18v14H3z M12 6v12 M15 9h3 M15 12h3 M15 15h2 M5 14l2-3 3 4',
    },
  ],
});
export const vega = adventure({
  host:'Vega', badge:'ai-design-master', title:'AI Design Master', key:'design',
  unit:'Step', plural:'steps', reopen:'Open room studio',
  intro:'I asked for a cozy reading nook. Can you help me tell AI what to change and what to keep?',
  cases:[
    {
      title:'Fix the Prompt', url:'/passport/vega/',
      task:'Turn “make it cozy” into a clear request with one rule for the room.',
      icon:'M4 4h10 M4 9h6 M4 14h3 M9 20l1-5L19 6l4 4-9 9z M16 9l4 4',
    },
    {
      title:'Spot the Design Mistake', url:'/passport/vega/',
      task:'Compare the original room with a sample edit. What changed without permission?',
      icon:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0 M15 15l6 6 M7 10l2 2 4-4',
    },
    {
      title:'Dream Room Designer', url:'/passport/vega/',
      task:'Fix the mistake, style your own reading nook and save a picture.',
      icon:'M2 11l10-9 10 9 M5 9v12h14V9 M10 21v-7h4v7',
    },
  ],
});
export const {detectiveProgress, completeCase, joinCase} = kaia;

export function renderFamily(state) {
  const trails = [billy, kaia, kip, lumi, vega];
  const selected = trails.find(t => location.hash === '#' + t.badge)
    || trails.find(t => [1,2].includes(t.detectiveProgress(state)))
    || trails.find(t => !t.detectiveProgress(state)) || billy;
  document.getElementById('family-choices').innerHTML = trails.map(t => {
    const count = t.detectiveProgress(state);
    const current = selected === t;
    const panel = document.getElementById(t.badge);
    panel.hidden = !current;
    if (current) t.renderAdventure(panel,state);
    return `<a href="#${t.badge}" class="${t.host.toLowerCase()}" ${current?'aria-current="true"':''}>${t.portrait}
      <span>${t.host}<strong>${t.title}</strong><small>${count===3?'✓ Badge earned':count?'Resume · '+count+'/3 complete':'Start · 3 '+t.plural}</small></span></a>`;
  }).join('');
}
