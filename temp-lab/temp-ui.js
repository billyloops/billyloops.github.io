import {
  TEMP_MISSIONS,
  computeDistribution,
  evaluateTempMission,
  getTempDepthNote,
  sampleTokens,
} from './temp-engine.js?v=1';
import { getActiveDepth, setActiveDepth } from '../assets/depth-dial.js?v=1';
import { awardPassportBadge } from '../assets/passport-store.js?v=earned1';

const by = (id) => document.getElementById(id);

const state = {
  index: 0,
  temperature: TEMP_MISSIONS[0].defaultTemp,
  topP: TEMP_MISSIONS[0].defaultTopP,
  solved: new Set(),
  depth: getActiveDepth(),
  badgeAwarded: false,
};

function syncSliderVars(slider, valueText) {
  if (!slider) return;
  slider.style.setProperty('--attr-min', slider.min || '0');
  slider.style.setProperty('--attr-max', slider.max || '100');
  slider.style.setProperty('--control-value', slider.value);
  slider.setAttribute('aria-valuetext', valueText);
}

function renderDepth(mission) {
  for (const btn of document.querySelectorAll('.tl-depth-btn')) {
    btn.setAttribute('aria-pressed', String(btn.dataset.depth === state.depth));
  }
  const note = by('tlDepthNote');
  if (note) note.textContent = getTempDepthNote(mission, state.depth);
}

function renderSamples(dist) {
  const host = by('tlSamples');
  if (!host) return;
  const rolls = sampleTokens(dist, 5);
  host.replaceChildren(
    ...rolls.map((roll) => {
      const chip = document.createElement('span');
      chip.className = `tl-sample-chip is-${roll.kind}`;
      chip.textContent = roll.text;
      return chip;
    }),
  );
}

function renderDistribution() {
  const mission = TEMP_MISSIONS[state.index];
  const dist = computeDistribution(mission.promptId, state.temperature, state.topP);

  const tempSlider = by('tempSlider');
  const topPSlider = by('topPSlider');
  if (tempSlider) {
    tempSlider.value = String(dist.temperature);
    tempSlider.classList.toggle('is-warm', dist.temperature >= 1.0 && dist.temperature < 1.4);
    tempSlider.classList.toggle('is-hot', dist.temperature >= 1.4);
    syncSliderVars(tempSlider, `Temperature ${dist.temperature.toFixed(1)}, ${dist.zone.label}`);
  }
  if (topPSlider) {
    topPSlider.value = String(dist.topP);
    syncSliderVars(topPSlider, `Top-P ${Math.round(dist.topP * 100)} percent`);
  }

  by('tempValue').textContent = dist.temperature.toFixed(1);
  by('topPValue').textContent = `${Math.round(dist.topP * 100)}%`;

  const zoneEl = by('tlZoneBadge');
  zoneEl.className = `tl-badge is-${dist.zone.tone}`;
  zoneEl.textContent = dist.zone.label;

  by('tlActiveBadge').textContent = `Active tokens: ${dist.activeCount} / ${dist.items.length}`;
  by('tlEntropyBadge').textContent = `Surprise: ${dist.entropyBits.toFixed(2)} bits`;
  by('tlPromptLabel').textContent = `${dist.prompt.label} · ${dist.prompt.subtitle}`;

  const barsHost = by('tlBars');
  barsHost.replaceChildren(
    ...dist.items.map((item) => {
      const row = document.createElement('div');
      row.className = `tl-bar-row is-${item.kind}${item.kept ? '' : ' is-cut'}`;

      const wordWrap = document.createElement('div');
      const word = document.createElement('span');
      word.className = 'tl-tok-word';
      word.textContent = item.text;
      const meta = document.createElement('span');
      meta.className = 'tl-tok-meta';
      meta.textContent = item.kept ? item.note : 'Cut by Top-P';
      wordWrap.append(word, meta);

      const track = document.createElement('div');
      track.className = 'tl-track';
      const fill = document.createElement('div');
      fill.className = 'tl-fill';
      const pct = Math.round(item.activeProb * 1000) / 10;
      fill.style.width = `${item.kept ? Math.max(pct, 1.5) : 0}%`;
      track.append(fill);

      const pctEl = document.createElement('span');
      pctEl.className = 'tl-pct';
      pctEl.textContent = item.kept ? `${pct >= 10 ? Math.round(pct) : pct.toFixed(1)}%` : 'CUT';

      row.append(wordWrap, track, pctEl);
      return row;
    }),
  );

  renderSamples(dist);
  return dist;
}

function renderMission(resetDials = false) {
  const mission = TEMP_MISSIONS[state.index];
  if (resetDials) {
    state.temperature = mission.defaultTemp;
    state.topP = mission.defaultTopP;
  }

  const tabs = by('tlTabs');
  if (tabs) {
    tabs.replaceChildren(
      ...TEMP_MISSIONS.map((m, idx) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.role = 'tab';
        b.className = state.solved.has(m.id) ? 'tl-tab is-solved' : 'tl-tab';
        b.setAttribute('aria-selected', String(idx === state.index));
        b.textContent = `Mission ${m.number}`;
        b.addEventListener('click', () => {
          state.index = idx;
          renderMission(true);
        });
        return b;
      }),
    );
  }

  const scoreEl = by('tlScore');
  if (state.solved.size === TEMP_MISSIONS.length && !state.badgeAwarded) {
    state.badgeAwarded = true;
    awardPassportBadge('temp-lab');
  }
  if (scoreEl) {
    if (state.solved.size === TEMP_MISSIONS.length) {
      scoreEl.innerHTML = `${state.solved.size} / ${TEMP_MISSIONS.length} missions tuned · 🌡️ Chaos Tamer stamp unlocked (<a href="/passport/#badge-temp-lab" style="color:inherit">View Passport →</a>)`;
    } else {
      scoreEl.textContent = `${state.solved.size} / ${TEMP_MISSIONS.length} missions tuned`;
    }
  }

  by('tlMissionKicker').textContent = `Mission ${mission.number} of ${TEMP_MISSIONS.length}`;
  by('tlMissionTitle').textContent = mission.title;
  by('tlMissionGoal').textContent = mission.goal;

  const dist = renderDistribution();
  by('tlPrefix').textContent = dist.prompt.prefix;

  const hintText = by('tlHintText');
  hintText.textContent = `Hint: ${mission.hint}`;
  hintText.hidden = true;

  by('tlResult').hidden = true;
  by('tlNextBtn').hidden = true;
}

by('tempSlider')?.addEventListener('input', (e) => {
  state.temperature = Number(e.currentTarget.value);
  renderDistribution();
});

by('topPSlider')?.addEventListener('input', (e) => {
  state.topP = Number(e.currentTarget.value);
  renderDistribution();
});

for (const btn of document.querySelectorAll('.tl-preset-btn')) {
  btn.addEventListener('click', () => {
    state.temperature = Number(btn.dataset.presetT);
    state.topP = Number(btn.dataset.presetP);
    renderDistribution();
  });
}

by('tlRollBtn')?.addEventListener('click', () => {
  const mission = TEMP_MISSIONS[state.index];
  const dist = computeDistribution(mission.promptId, state.temperature, state.topP);
  renderSamples(dist);
});

by('tlHintBtn')?.addEventListener('click', () => {
  const hint = by('tlHintText');
  if (hint) hint.hidden = !hint.hidden;
});

by('tlCheckBtn')?.addEventListener('click', () => {
  const mission = TEMP_MISSIONS[state.index];
  const res = evaluateTempMission(mission.id, state.temperature, state.topP);
  if (!res) return;

  if (res.passed) {
    state.solved.add(mission.id);
    if (state.solved.size === TEMP_MISSIONS.length && !state.badgeAwarded) {
      state.badgeAwarded = true;
      awardPassportBadge('temp-lab');
    }
  }

  // Refresh tab solved badges & header score without resetting dials
  const tabs = by('tlTabs');
  if (tabs) {
    [...tabs.children].forEach((tab, idx) => {
      tab.classList.toggle('is-solved', state.solved.has(TEMP_MISSIONS[idx].id));
    });
  }
  const scoreEl = by('tlScore');
  if (scoreEl) {
    if (state.solved.size === TEMP_MISSIONS.length) {
      scoreEl.innerHTML = `${state.solved.size} / ${TEMP_MISSIONS.length} missions tuned · 🌡️ Chaos Tamer stamp unlocked (<a href="/passport/#badge-temp-lab" style="color:inherit">View Passport →</a>)`;
    } else {
      scoreEl.textContent = `${state.solved.size} / ${TEMP_MISSIONS.length} missions tuned`;
    }
  }

  by('tlFeedback').textContent = res.feedback;
  renderDepth(mission);
  const nextBtn = by('tlNextBtn');
  if (res.passed) {
    const isLast = state.index === TEMP_MISSIONS.length - 1;
    nextBtn.textContent = isLast ? 'Review Mission 01 →' : `Next: Mission ${TEMP_MISSIONS[state.index + 1].number} →`;
    nextBtn.hidden = false;
  } else {
    nextBtn.hidden = true;
  }
  by('tlResult').hidden = false;
});

for (const btn of document.querySelectorAll('.tl-depth-btn')) {
  btn.addEventListener('click', () => {
    state.depth = btn.dataset.depth;
    setActiveDepth(state.depth, { syncUrl: false });
    renderDepth(TEMP_MISSIONS[state.index]);
  });
}

by('tlNextBtn')?.addEventListener('click', () => {
  state.index = (state.index + 1) % TEMP_MISSIONS.length;
  renderMission(true);
});

by('projectorToggle')?.addEventListener('click', (e) => {
  const on = !document.body.classList.contains('is-projector');
  document.body.classList.toggle('is-projector', on);
  e.currentTarget.setAttribute('aria-pressed', String(on));
  e.currentTarget.textContent = on ? 'Exit Projector Mode' : 'Classroom Projector Mode';
});

renderMission(true);
