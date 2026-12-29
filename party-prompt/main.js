/**
 * AI Prompt Telephone — Interactive Party & Drift Controller (`party-prompt/main.js`)
 */
import {
  AI_PERSONAS,
  SEED_PROMPTS,
  DEFAULT_CHAIN,
  runTelephoneChain,
  buildPartyRound,
  explainTelephoneByDepth,
} from './telephone-engine.js';
import { awardPassportBadge } from '../assets/passport-store.js?v=earned1';

const DEPTH_KEY = 'billyloops.depth_lens.v1';
const $ = (id) => document.getElementById(id);

const params = new URLSearchParams(window.location.search);
let currentMode = ['chaos', 'guess'].includes(params.get('mode')) ? params.get('mode') : 'chaos';
let currentDepth = ['curious', 'power', 'builder'].includes(params.get('depth'))
  ? params.get('depth')
  : (() => {
      try {
        const s = localStorage.getItem(DEPTH_KEY);
        if (['curious', 'power', 'builder'].includes(s)) return s;
      } catch {}
      return 'curious';
    })();

let activeSeedId = SEED_PROMPTS[0].id;
let selectedChain = [...DEFAULT_CHAIN];
let lastChain = null;

let partyRoundIdx = 0;
let partyScore = 0;
let partyStreak = 0;
let partyAnswered = false;
let currentRound = null;
let toastTimer = 0;

function showToast(msg) {
  const el = $('ppToast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 2600);
}

function renderLens() {
  const info = explainTelephoneByDepth(currentMode, currentDepth);
  $('ppLensBadge').textContent = info.badge;
  $('ppLensBody').textContent = info.body;
  document.querySelectorAll('.pp-depth-btn').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.dataset.depth === currentDepth));
  });
}

function renderSeedChips() {
  const row = $('seedChipRow');
  row.replaceChildren();
  for (const s of SEED_PROMPTS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pp-chip';
    btn.textContent = s.category;
    btn.setAttribute('aria-pressed', String(s.id === activeSeedId));
    btn.addEventListener('click', () => {
      activeSeedId = s.id;
      $('seedInput').value = s.seed;
      row.querySelectorAll('button').forEach(chip => chip.setAttribute('aria-pressed', String(chip === btn)));
      resetChain();
    });
    row.append(btn);
  }
}

function renderPersonaSlots() {
  const grid = $('personaSlotGrid');
  grid.replaceChildren();
  for (let i = 0; i < 4; i++) {
    const slot = document.createElement('div');
    slot.className = 'pp-slot';
    const lbl = document.createElement('label');
    lbl.htmlFor = `hopSelect-${i}`;
    lbl.textContent = `Hop ${i + 1} Persona`;
    const sel = document.createElement('select');
    sel.id = `hopSelect-${i}`;
    sel.className = 'pp-select';

    for (const p of AI_PERSONAS) {
      const opt = document.createElement('option');
      opt.value = p.id;
      opt.textContent = `${p.icon} ${p.name}`;
      if (p.id === selectedChain[i]) opt.selected = true;
      sel.append(opt);
    }

    sel.addEventListener('change', () => {
      selectedChain[i] = sel.value;
      resetChain();
    });

    slot.append(lbl, sel);
    grid.append(slot);
  }
}

function renderHopCards(container, hops, append = false) {
  if (!append) container.replaceChildren();
  for (const h of hops) {
    const card = document.createElement('div');
    card.className = 'pp-hop';
    const top = document.createElement('div');
    top.className = 'pp-hop-top';
    const who = document.createElement('span');
    who.textContent = `Hop ${h.hopNum} · ${h.persona.icon} ${h.persona.name}`;
    const stat = document.createElement('span');
    stat.style.color = '#34f5c5';
    stat.textContent = `${h.driftPct}% Drift · ${h.retentionPct}% Retained`;
    top.append(who, stat);

    const txt = document.createElement('p');
    txt.className = 'pp-hop-text';
    txt.textContent = h.output;

    const bias = document.createElement('p');
    bias.className = 'pp-hop-bias';
    bias.textContent = `Why it drifted: ${h.persona.biasNote}`;

    card.append(top, txt, bias);
    container.append(card);
  }
}

let revealed = 0;
function resetChain() {
  revealed = 0;
  lastChain = null;
  $('hopList').replaceChildren();
  $('driftProgress').value = 0;
  $('driftOut').textContent = '—';
  $('driftBadge').textContent = '0 of 4 hops';
  $('nextHopBtn').hidden = true;
  $('runChainBtn').textContent = 'Reveal first hop →';
  $('allHopsBtn').disabled = false;
  $('exportStripBtn').disabled = true;
  $('chainCue').textContent = 'What detail will survive all four rewrites? Read each one aloud, or reveal them all.';
}

function revealChain(all = false) {
  if (!$('seedInput').value.trim()) {
    $('chainCue').textContent = 'Choose a topic or type a message first.';
    $('seedInput').focus();
    return;
  }
  if (revealed === 4) resetChain();
  lastChain ??= runTelephoneChain($('seedInput').value, selectedChain);
  revealed = all ? 4 : revealed + 1;
  const hop = lastChain.hops[revealed - 1];
  const done = revealed === 4;
  const next = $('nextHopBtn');
  const list = $('hopList');
  // Append only the new speech so a screen reader does not repeat the whole chain.
  renderHopCards(list, lastChain.hops.slice(list.children.length, revealed), true);
  $('driftProgress').value = hop.driftPct;
  $('driftOut').textContent = hop.driftPct + '%';
  $('driftBadge').textContent = revealed + ' of 4 hops';
  $('chainCue').textContent = done
    ? 'Compare the last line with your message. Which idea changed, even if the words look similar?'
    : 'Pass it on. What will the next speaker change?';
  $('exportStripBtn').disabled = !done;
  $('allHopsBtn').disabled = done;
  next.hidden = done;
  next.textContent = 'Reveal hop ' + (revealed + 1) + ' →';
  $('runChainBtn').textContent = done ? 'Play again' : next.textContent;
  const target = done ? list.lastElementChild : next;
  if (done) target.tabIndex = -1;
  target.focus({preventScroll:true});
  target.scrollIntoView({block:'nearest',behavior:'instant'});
}

/* ---------------- PARTY MODE: GUESS THE SEED ---------------- */
function loadPartyRound() {
  partyAnswered = false;
  const result = $('partyResult');
  result.textContent = '';
  const seedItem = SEED_PROMPTS[partyRoundIdx % SEED_PROMPTS.length];
  currentRound = buildPartyRound(seedItem.id, selectedChain);

  $('mysteryFinalOutput').textContent = currentRound.chain.finalOutput;
  $('revealStatusBadge').textContent = '🔒 Hidden Until Guess';
  $('revealStatusBadge').className = 'pp-badge is-wild';

  const reveal = $('partyRevealList');
  reveal.replaceChildren();
  const hint = document.createElement('p');
  hint.className = 'pp-hop-bias';
  hint.textContent = 'Choose the original message to reveal how it changed over four hops.';
  reveal.append(hint);

  const list = $('partyChoiceList');
  list.replaceChildren();
  currentRound.choices.forEach((ch, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pp-choice-btn';
    btn.textContent = `${String.fromCharCode(65 + idx)}. ${ch.text}`;
    btn.addEventListener('click', () => {
      if (partyAnswered) return;
      partyAnswered = true;
      if (ch.correct) {
        partyScore++;
        partyStreak++;
        btn.classList.add('is-correct');
        result.textContent = 'You found the original! ' + (awardPassportBadge('party-prompt')
          ? 'Message Detective saved in your Passport.' : 'This browser could not save the stamp.');
      } else {
        partyStreak = 0;
        btn.classList.add('is-wrong');
        [...list.children].forEach((b, j) => {
          if (currentRound.choices[j].correct) b.classList.add('is-correct');
        });
        result.textContent = 'The original was '+String.fromCharCode(65 + currentRound.choices.findIndex(c => c.correct))+'. Which hop threw you off?';
      }
      [...list.children].forEach((option, j) => {
        option.disabled = true;
        if (currentRound.choices[j].correct) option.textContent += ' ✓ Original message';
      });
      $('partyScoreBadge').textContent = `Score: ${partyScore} · Streak: ${partyStreak}`;
      $('revealStatusBadge').textContent = `🔓 Revealed (${currentRound.chain.finalDriftPct}% Drift)`;
      $('revealStatusBadge').className = 'pp-badge is-good';
      renderHopCards($('partyRevealList'), currentRound.chain.hops);
      result.focus({preventScroll:true});
      result.scrollIntoView({block:'nearest',behavior:'instant'});
    });
    list.append(btn);
  });
}

function setMode(mode) {
  currentMode = mode;
  document.querySelectorAll('.pp-tab').forEach((tab) => {
    const active = tab.dataset.mode === mode;
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
  });
  for (const m of ['chaos', 'guess']) {
    const p = $(`panel-${m}`);
    if (m === mode) p.removeAttribute('hidden');
    else p.setAttribute('hidden', 'until-found');
  }
  renderLens();
  if (mode === 'guess' && !currentRound) loadPartyRound();
}

function exportDriftStripPng() {
  if (!lastChain) return;
  const out = document.createElement('canvas');
  out.width = 780;
  out.height = 460;
  const ctx = out.getContext('2d');
  ctx.fillStyle = '#070816';
  ctx.fillRect(0, 0, 780, 460);
  ctx.strokeStyle = '#f472b6';
  ctx.lineWidth = 4;
  ctx.strokeRect(14, 14, 752, 432);

  ctx.fillStyle = '#f472b6';
  ctx.font = '800 14px Inter, system-ui, sans-serif';
  ctx.fillText(`BILLYLOOPS.COM · AI PROMPT TELEPHONE · ${lastChain.finalDriftPct}% SEMANTIC DRIFT`, 34, 52);

  ctx.fillStyle = '#34f5c5';
  ctx.font = '700 15px Inter, system-ui, sans-serif';
  ctx.fillText(`START: "${lastChain.seedText.slice(0, 74)}"`, 34, 90);

  let y = 136;
  for (const h of lastChain.hops) {
    ctx.fillStyle = '#38bdf8';
    ctx.font = '800 13px Inter, system-ui, sans-serif';
    ctx.fillText(`HOP ${h.hopNum} (${h.persona.name} · ${h.driftPct}% Drift):`, 34, y);
    ctx.fillStyle = '#f1f5f9';
    ctx.font = '600 13px Inter, system-ui, sans-serif';
    ctx.fillText(h.output.slice(0, 88) + (h.output.length > 88 ? '...' : ''), 34, y + 20);
    y += 74;
  }

  const a = document.createElement('a');
  a.download = 'billyloops-prompt-telephone-strip.png';
  a.href = out.toDataURL('image/png');
  a.click();
  showToast('📸 Telephone Drift Strip PNG downloaded!');
}

function init() {
  const tabs = [...document.querySelectorAll('.pp-tab')];
  tabs.forEach((tab, idx) => {
    tab.addEventListener('click', () => setMode(tab.dataset.mode));
    tab.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        const next = tabs[(idx + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
        next.focus();
        setMode(next.dataset.mode);
      }
    });
  });

  for (const m of ['chaos', 'guess']) {
    $(`panel-${m}`).addEventListener('beforematch', () => setMode(m));
  }

  document.querySelectorAll('.pp-depth-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      currentDepth = btn.dataset.depth;
      try { localStorage.setItem(DEPTH_KEY, currentDepth); } catch {}
      renderLens();
    });
  });

  $('seedInput').value = SEED_PROMPTS[0].seed;
  renderSeedChips();
  renderPersonaSlots();

  $('seedInput').addEventListener('input', resetChain);
  $('runChainBtn').addEventListener('click', () => revealChain());
  $('nextHopBtn').addEventListener('click', () => revealChain());
  $('allHopsBtn').addEventListener('click', () => revealChain(true));
  $('shufflePersonasBtn').addEventListener('click', () => {
    const pool = [...AI_PERSONAS].sort(() => Math.random() - 0.5);
    selectedChain = pool.slice(0, 4).map((p) => p.id);
    renderPersonaSlots();
    resetChain();
    showToast('🎲 Shuffled 4 new AI personas!');
  });
  $('exportStripBtn').addEventListener('click', exportDriftStripPng);
  $('nextRoundBtn').addEventListener('click', () => {
    partyRoundIdx++;
    loadPartyRound();
  });

  resetChain();
  setMode(currentMode);
}

init();
