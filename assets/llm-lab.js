import { PRESETS, tokenize, candidates } from './llm-data.js';
import { attention, distribution, sample } from './llm-math.js';
import { LlmView, HEAD_NAMES } from './llm-view.js';

const maxSteps = 24;

function make(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function percent(value) {
  return value > 0 && value < .001 ? '<0.1%' : (value * 100).toFixed(1) + '%';
}

function attachFadeFallback(scroller) {
  if (!scroller || CSS.supports('((animation-timeline: scroll()) and (animation-range: 0% 100%))')) return () => {};
  let observer;
  return function observeEdges() {
    observer?.disconnect();
    const first = scroller.firstElementChild, last = scroller.lastElementChild;
    if (!first || !last) {
      scroller.classList.remove('more-start', 'more-end');
      return;
    }
    observer = new IntersectionObserver(entries => {
      for (const {target, intersectionRatio} of entries) {
        if (target === first) scroller.classList.toggle('more-start', intersectionRatio < 1);
        if (target === last) scroller.classList.toggle('more-end', intersectionRatio < 1);
      }
    }, {root: scroller, threshold: 1, rootMargin: '1px'});
    observer.observe(first);
    observer.observe(last);
  };
}

export function initLlmLab({motionAllowed, playSound, onStateChange}) {
  const el = name => document.getElementById('llm' + name);
  const canvas = el('Canvas'), prompt = el('Prompt'), strip = el('Tokens');
  const presets = el('Presets'), headButtons = el('Heads'), list = el('Candidates');
  const tour = el('Tour'), generate = el('Generate'), step = el('Step'), hint = el('Hint');
  const temp = el('Temp'), cutoff = el('TopP'), fps = el('Fps');
  const view = new LlmView(canvas);
  const syncTokenFades = attachFadeFallback(strip);
  const syncPresetFades = attachFadeFallback(presets);
  const state = {
    prompt: '', tokens: [], focus: -1, head: 0, weights: [], rows: [],
    temperature: Number(temp.value), topP: Number(cutoff.value), entropy: 0, selection: null
  };
  view.setSnapshotState(() => state);
  let base = PRESETS[0].text, presetIndex = 0, steps = 0, logits = [];
  let active = false, moving = false, touring = false, generating = false;
  let frame = 0, tourAt = 0, generateAt = 0, fpsSince = 0, frameCount = 0;

  function controls() {
    const canSample = state.rows.length > 0 && steps < maxSteps;
    tour.disabled = !moving || state.tokens.length < 2;
    generate.disabled = !moving || !canSample;
    step.disabled = !canSample;
    tour.setAttribute('aria-pressed', String(touring));
    generate.setAttribute('aria-pressed', String(generating));
    for (const [i, button] of Array.from(presets.children).entries()) {
      button.setAttribute('aria-pressed', String(i === presetIndex));
    }
  }

  function draw(now = performance.now()) {
    if (active) view.draw(state, now / 1000, moving);
  }

  function updateAttention() {
    state.weights = attention(state.tokens, state.focus, state.head);
    el('HeadValue').textContent = (state.head + 1) + ' · ' + HEAD_NAMES[state.head];
    for (const button of headButtons.children) {
      button.setAttribute('aria-pressed', String(+button.dataset.head === state.head));
    }
    const focused = state.tokens[state.focus];
    const strongest = state.weights.map((weight, i) => ({weight, piece: state.tokens[i].piece}))
      .filter(token => token.weight > 0).sort((a, b) => b.weight - a.weight).slice(0, 2);
    let summary = 'Type a few words to see which earlier tokens connect.';
    if (focused) {
      summary = strongest.length
        ? focused.piece + ' looks back most at ' + strongest.map(t => t.piece + ' (' + percent(t.weight) + ')').join(' and ') + '.'
        : focused.piece + ' is first. There are no earlier tokens to look back at.';
    }
    el('AttentionSummary').textContent = summary;
    if (!moving) draw();
  }

  function selectToken(index, reveal = false, audible = false) {
    if (!state.tokens[index]) return;
    const changed = state.focus !== index;
    const previous = strip.children[state.focus];
    if (previous) {
      previous.setAttribute('aria-pressed', 'false');
      previous.tabIndex = -1;
    }
    state.focus = index;
    const chip = strip.children[index];
    chip.setAttribute('aria-pressed', 'true');
    chip.tabIndex = 0;
    if (reveal && active) {
      const bounds = chip.getBoundingClientRect(), rail = strip.getBoundingClientRect();
      if (bounds.right > rail.right) strip.scrollLeft += bounds.right - rail.right + 12;
      if (bounds.left < rail.left) strip.scrollLeft += bounds.left - rail.left - 12;
    }
    updateAttention();
    if (changed && audible) playSound('focus');
  }

  function renderTokens(focus) {
    const chips = state.tokens.map((token, index) => {
      const chip = make('button');
      chip.type = 'button';
      chip.dataset.token = index;
      chip.tabIndex = -1;
      chip.setAttribute('aria-pressed', 'false');
      chip.setAttribute('aria-label', token.piece + ', token ID ' + token.id);
      chip.append(make('span', 'llm-piece', token.piece), make('span', 'llm-id', '#' + token.id));
      if (state.selection !== null && index === state.tokens.length - 1) chip.classList.add('llm-sampled');
      return chip;
    });
    strip.replaceChildren(...chips);
    syncTokenFades();
    el('TokenCount').textContent = String(chips.length);
    if (chips.length) selectToken(focus, true);
    else {
      state.focus = -1;
      updateAttention();
    }
  }

  function updateDistribution() {
    const result = distribution(logits, state.temperature, state.topP);
    state.rows = result.rows;
    state.entropy = result.entropy;
    el('TempValue').textContent = el('HudTemp').textContent = state.temperature.toFixed(2);
    el('TopPValue').textContent = el('HudTopP').textContent = state.topP.toFixed(2);
    el('Entropy').textContent = state.rows.length ? state.entropy.toFixed(2) + ' bits' : '–';
    // Keep the bars in place so adjusting a slider interpolates their lengths.
    if (list.children.length !== state.rows.length) {
      list.replaceChildren(...state.rows.map(() => {
        const row = make('li'), track = make('span', 'llm-track');
        track.setAttribute('aria-hidden', 'true');
        track.append(make('i'));
        row.append(make('span', 'llm-candidate-token'), make('span', 'llm-cut'), make('span', 'llm-percentage'), track);
        return row;
      }));
    }
    state.rows.forEach((token, i) => {
      const row = list.children[i];
      row.dataset.token = token.text;
      row.dataset.probability = token.probability;
      row.dataset.samplingProbability = token.samplingProbability;
      row.dataset.retained = token.retained;
      const [label, tag, value, track] = row.children;
      label.textContent = token.text.trim() || token.text;
      value.textContent = percent(token.probability);
      tag.textContent = token.retained ? '' : 'CUT';
      row.title = 'Chance of being sampled after Top-P: ' + percent(token.samplingProbability);
      track.firstElementChild.style.transform = 'scaleX(' + token.probability + ')';
    });
  }

  function rebuild(text, appended = null) {
    state.prompt = text;
    state.selection = appended;
    state.tokens = text.trim() ? tokenize(text) : [];
    logits = state.tokens.length ? candidates(state.tokens) : [];
    const pronoun = appended === null && presetIndex === 0 ? state.tokens.findIndex(t => t.word === 'it') : -1;
    updateDistribution();
    renderTokens(pronoun >= 0 ? pronoun : state.tokens.length - 1);
    controls();
  }

  function loadPrompt(text, preset, notify = false) {
    base = text;
    presetIndex = preset;
    steps = 0;
    touring = generating = false;
    if (prompt.value !== text) prompt.value = text;
    rebuild(text);
    hint.textContent = '';
    if (notify) onStateChange?.();
  }

  function setExternalPrompt(raw) {
    const clean = String(raw || '').replace(/\s+/g, ' ').trim().slice(0, 180);
    if (!clean) return;
    const match = PRESETS.findIndex(item => item.text === clean);
    loadPrompt(clean, match, true);
    hint.textContent = 'Loaded story prompt — tap tokens to inspect attention or step what comes next.';
  }

  function hashSuffix() {
    const clean = state.prompt.trim();
    if (!clean || clean === PRESETS[0].text) return '';
    return '&prompt=' + encodeURIComponent(clean.slice(0, 140));
  }

  function sampleToken() {
    if (!active || step.disabled) return;
    const chosen = sample(state.rows);
    if (!chosen) return;
    steps++;
    const next = state.prompt + chosen.text;
    prompt.value = next;
    if (steps === maxSteps) generating = false;
    rebuild(next, chosen.text);
    playSound('tick');
    if (!generating) {
      hint.textContent = steps === maxSteps ? 'End of this run. Reset to try another draw.'
        : 'Sampled “' + chosen.text.trim() + '”.';
    }
    onStateChange?.();
  }

  PRESETS.forEach((item, i) => {
    const button = make('button', '', item.label);
    button.type = 'button';
    button.dataset.preset = i;
    button.addEventListener('click', () => {
      playSound('focus');
      loadPrompt(item.text, i, true);
    });
    presets.append(button);
  });
  syncPresetFades();
  prompt.addEventListener('input', () => loadPrompt(prompt.value, -1, true));
  for (const event of ['pointerover', 'focusin', 'click']) {
    strip.addEventListener(event, e => {
      const chip = e.target.closest('button[data-token]');
      if (!chip || (event === 'pointerover' && e.pointerType === 'touch')) return;
      const index = Number(chip.dataset.token);
      if (index !== state.focus) selectToken(index, event !== 'pointerover', event === 'click');
      if (touring) tourAt = performance.now() + 1150;
    });
  }
  function tokenKeys(e) {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key) || !state.tokens.length) return;
    e.preventDefault();
    const last = state.tokens.length - 1;
    const next = e.key === 'Home' ? 0 : e.key === 'End' ? last
      : Math.max(0, Math.min(last, state.focus + (e.key === 'ArrowLeft' ? -1 : 1)));
    selectToken(next, true, true);
    if (strip.contains(e.target)) strip.children[next].focus({preventScroll: true});
  }
  strip.addEventListener('keydown', tokenKeys);
  canvas.addEventListener('keydown', tokenKeys);
  headButtons.addEventListener('click', e => {
    const button = e.target.closest('button');
    if (!button) return;
    const nextHead = +button.dataset.head;
    if (state.head !== nextHead) playSound('focus');
    state.head = nextHead;
    updateAttention();
  });
  temp.addEventListener('input', () => {
    state.temperature = Number(temp.value);
    updateDistribution();
  });
  cutoff.addEventListener('input', () => {
    state.topP = Number(cutoff.value);
    updateDistribution();
  });
  tour.addEventListener('click', () => {
    touring = !touring;
    tourAt = performance.now() + 1150;
    playSound('focus');
    controls();
  });
  generate.addEventListener('click', () => {
    generating = !generating;
    generateAt = performance.now() + 850;
    playSound('focus');
    controls();
    hint.textContent = generating ? 'Sampling one token at a time.' : 'Sampling paused.';
  });
  step.addEventListener('click', sampleToken);
  el('Reset').addEventListener('click', () => {
    playSound('focus');
    loadPrompt(base, presetIndex, true);
    hint.textContent = 'Back to the starting prompt.';
  });

  function tick(now) {
    frame = 0;
    if (!active || !moving) return;
    if (generating && now >= generateAt) {
      generateAt = now + 850;
      sampleToken();
    }
    if (touring && now >= tourAt && state.tokens.length > 1) {
      tourAt = now + 1150;
      selectToken((state.focus + 1) % state.tokens.length, true);
    }
    draw(now);
    frameCount++;
    if (now - fpsSince >= 600) {
      fps.textContent = String(Math.round(1000 * frameCount / (now - fpsSince)));
      fpsSince = now;
      frameCount = 0;
    }
    frame = requestAnimationFrame(tick);
  }

  function updateMotion() {
    if (!active) return;
    moving = motionAllowed();
    if (!moving) {
      cancelAnimationFrame(frame);
      frame = 0;
      if (touring || generating) hint.textContent = 'Motion is paused. You can still step through tokens.';
      touring = generating = false;
      fps.textContent = 'Paused';
    } else if (!frame) {
      fpsSince = performance.now();
      frameCount = 0;
      generateAt = fpsSince + 850;
      tourAt = fpsSince + 1150;
      frame = requestAnimationFrame(tick);
    }
    controls();
    draw();
  }
  const resize = new ResizeObserver(() => {
    if (!active) return;
    view.resize();
    syncTokenFades();
    syncPresetFades();
    if (!moving) draw();
  });
  loadPrompt(base, presetIndex);
  return {
    activate() {
      active = true;
      view.resize();
      resize.observe(canvas);
      syncTokenFades();
      syncPresetFades();
      updateMotion();
      if (state.focus >= 0) selectToken(state.focus, true);
    },
    deactivate() {
      active = false;
      resize.disconnect();
      cancelAnimationFrame(frame);
      frame = 0;
    },
    setPrompt: setExternalPrompt,
    hashSuffix,
    updateMotion,
    snapshot: () => view.snapshot()
  };
}
