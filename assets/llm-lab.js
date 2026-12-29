import { PRESETS, tokenize, candidates, isRobotPrompt } from './llm-data.js?v=paired1';
import { clampTemperature, temperatureLabel } from './llm-temperature.js';
import { attention, distribution, sample } from './llm-math.js';
import { compareEndings, maxForkSteps } from './llm-sampling.js';
import { experiments, experimentOptions, describeRun } from './pulse-experiments.js?v=paired1';
import { LlmView, HEAD_NAMES, drawAttention } from './llm-view.js?v=paired1';

import { replaySuffix } from './discovery-link.js?v=paired1';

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

function compactStem(text) {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length <= 8) return text.trim();
  return '…' + words.slice(-7).join(' ');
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
  const forkToggle = el('ForkToggle'), singleView = el('SingleView'), forkView = el('ForkView');
  const forkLowOut = el('ForkLowOut'), forkHighOut = el('ForkHighOut');
  const forkLowEntropy = el('ForkLowEntropy'), forkHighEntropy = el('ForkHighEntropy');
  const forkSummary = el('ForkSummary'), trials = el('Trials');
  const modelNote = make('p', 'llm-explainer');
  modelNote.textContent = 'This first pick uses the same five fixed example scores as Next word. Later picks use local word patterns.';
  forkToggle.closest('.llm-card-head').after(modelNote);
  const view = new LlmView(canvas);
  const syncTokenFades = attachFadeFallback(strip);
  const syncPresetFades = attachFadeFallback(presets);
  const state = {
    prompt: '', tokens: [], focus: -1, head: 0, weights: [], multiWeights: [[], [], []], rows: [],
    temperature: Number(temp.value), topP: Number(cutoff.value), entropy: 0, selection: null,
    summary: '',
    forkOpen: false,
    fork: {
      origin: '', steps: 6, run: 1, lowTokens: [], highTokens: [],
      lowFull: '', highFull: '', divergeAt: -1, lowEntropy: 0, highEntropy: 0
    }
  };
  view.setSnapshotState(() => state);
  let base = PRESETS[0].text, presetIndex = 0, steps = 0, logits = [];
  let defaultFocus = -1, customFocus = false, replaying = false;
  let active = false, moving = false, touring = false, generating = false, clipTour = false;
  let frame = 0, tourAt = 0, generateAt = 0, fpsSince = 0, frameCount = 0;

  const guide = el('Experiment'), run = el('Run'), result = el('Result');
  let exercise = null, ran = false;

  function renderResult({message, items}) {
    const chart = make('dl', 'llm-comparison');
    for (const {label, value, fraction, position} of items) {
      const row = make('div');
      const detail = make('dd');
      if (fraction !== undefined) {
        const track = make('span', 'llm-comparison-track');
        track.setAttribute('aria-hidden', 'true');
        const bar = make('i');
        bar.style.width = (fraction * 100) + '%';
        track.append(bar);
        detail.append(track);
      }
      detail.append(make('b', '', String(value)));
      if (position) detail.append(make('small', '', 'Token ' + position));
      row.append(make('dt', '', label), detail);
      chart.append(row);
    }
    if (items.length && items[0].fraction === undefined) chart.classList.add('llm-picks');
    result.replaceChildren(make('p', '', message));
    if (items.length) result.append(chart);
  }

  function showExercise(name) {
    exercise = Object.hasOwn(experiments, name) ? name : null;
    ran = false;
    guide.hidden = !exercise;
    result.textContent = '';
    if (!exercise) return;
    el('Question').textContent = experiments[exercise].question;
    run.textContent = experiments[exercise].action;
  }

  run.addEventListener('click', () => {
    if (!exercise) return;
    applyOptions({prompt: base, exercise, ran: !ran});
    playSound('focus');
  });
  el('Done').addEventListener('click', () => {
    showExercise(null);
    prompt.focus({preventScroll: true});
    onStateChange?.();
  });

  function syncHudSampler() {
    if (state.forkOpen) {
      el('HudTemp').textContent = '0.2 / 1.4';
      el('HudTopP').textContent = '1.00';
      el('Entropy').textContent = state.tokens.length
        ? state.fork.lowEntropy.toFixed(1) + ' vs ' + state.fork.highEntropy.toFixed(1) + 'b'
        : '–';
    } else {
      el('TempValue').textContent = el('HudTemp').textContent = temperatureLabel(state.temperature);
      el('TopPValue').textContent = el('HudTopP').textContent = state.topP.toFixed(2);
      el('Entropy').textContent = state.rows.length ? state.entropy.toFixed(2) + ' bits' : '–';
    }
  }

  function controls() {
    const canSample = state.forkOpen
      ? state.tokens.length > 0
      : (state.rows.length > 0 && steps < maxSteps);
    tour.disabled = !moving || state.tokens.length < 2;
    generate.disabled = !moving || !canSample;
    step.disabled = !canSample;
    tour.setAttribute('aria-pressed', String(touring));
    generate.setAttribute('aria-pressed', String(generating));
    forkToggle.setAttribute('aria-pressed', String(state.forkOpen));
    step.textContent = state.forkOpen ? (state.fork.steps >= maxForkSteps ? 'New draw' : 'Step both') : 'Step Next Token';
    generate.textContent = generating ? 'Pause' : state.forkOpen ? 'Race 8 tokens' : 'Auto-Generate';
    for (const [i, button] of Array.from(presets.children).entries()) {
      button.setAttribute('aria-pressed', String(i === presetIndex));
    }
  }

  function draw(now = performance.now()) {
    if (active) view.draw(state, now / 1000, moving);
  }

  function topForWeights(weights) {
    let bestIdx = -1, bestWeight = 0;
    for (let i = 0; i < weights.length; i++) {
      if (weights[i] > bestWeight) {
        bestWeight = weights[i];
        bestIdx = i;
      }
    }
    return bestIdx >= 0 && state.tokens[bestIdx]
      ? {piece: state.tokens[bestIdx].piece, weight: bestWeight}
      : null;
  }

  function updateAttention() {
    state.multiWeights = [0, 1, 2].map(h => attention(state.tokens, state.focus, h));
    const prism = state.head === 3;
    state.weights = prism ? state.multiWeights[0] : state.multiWeights[state.head];
    el('HeadValue').textContent = prism ? 'RGB · All 3' : (state.head + 1) + ' · ' + HEAD_NAMES[state.head];
    for (const button of headButtons.children) {
      button.setAttribute('aria-pressed', String(+button.dataset.head === state.head));
    }
    const focused = state.tokens[state.focus];
    let summary = 'Type a few words to see which earlier tokens connect.';
    if (focused) {
      if (state.focus === 0) {
        summary = focused.piece + ' is first. Tap a later token to trace backward attention.';
      } else if (prism) {
        const picks = [0, 1, 2].map(h => {
          const top = topForWeights(state.multiWeights[h]);
          return top ? HEAD_NAMES[h] + ' → ' + top.piece + ' (' + percent(top.weight) + ')' : null;
        }).filter(Boolean);
        summary = picks.length
          ? focused.piece + ' prism: ' + picks.join(' · ') + '.'
          : focused.piece + ' has no earlier tokens to attend to.';
      } else {
        const strongest = state.weights.map((weight, i) => ({weight, piece: state.tokens[i].piece}))
          .filter(token => token.weight > 0).sort((a, b) => b.weight - a.weight).slice(0, 2);
        summary = strongest.length
          ? focused.piece + ' looks back most at ' + strongest.map(t => t.piece + ' (' + percent(t.weight) + ')').join(' and ') + '.'
          : focused.piece + ' is first. There are no earlier tokens to look back at.';
      }
    }
    state.summary = summary;
    el('AttentionSummary').textContent = summary;
    if (!moving) draw();
  }

  function selectToken(index, reveal = false, audible = false, userPicked = false) {
    if (!state.tokens[index]) return;
    const changed = state.focus !== index;
    const previous = strip.children[state.focus];
    if (previous) {
      previous.setAttribute('aria-pressed', 'false');
      previous.tabIndex = -1;
    }
    state.focus = index;
    if (userPicked) customFocus = index !== defaultFocus;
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
      chip.setAttribute('aria-description', 'Token ID ' + token.id);
      chip.append(make('span', 'llm-piece', token.piece), make('span', 'llm-id', '#' + token.id));
      if (state.selection !== null && index === state.tokens.length - 1) chip.classList.add('llm-sampled');
      return chip;
    });
    strip.replaceChildren(...chips);
    syncTokenFades();
    el('TokenCount').textContent = String(chips.length);
    if (chips.length) selectToken(Math.max(0, Math.min(chips.length - 1, focus)), true);
    else {
      state.focus = -1;
      updateAttention();
    }
  }

  function renderForkBranch(container, stem, tokens, divergeAt) {
    container.replaceChildren();
    if (!stem) {
      container.textContent = 'Type a prompt to compare endings.';
      return;
    }
    container.append(make('span', 'llm-fork-stem', compactStem(stem)));
    tokens.forEach((tok, idx) => {
      if (tok.startsWith(' ')) container.append(' ');
      const piece = tok.trimStart();
      if (!piece) return;
      let cls = 'llm-fork-tok';
      if (idx === divergeAt) cls += ' is-diverged is-first-diverge';
      container.append(make('span', cls, piece));
    });
  }

  // Let a player predict a frequency before revealing the paired trials.
  // A reveal never draws new samples or changes a shared replay.
  let revealedPrompt = null;
  function renderTrials(trial) {
    trials.hidden = !trial;
    trials.replaceChildren();
    if (!trial) return;
    if (revealedPrompt !== state.fork.origin) {
      const question = 'Which lane picks “' + trial.token.trim() + '” first more often?';
      const reveal = make('button', 'llm-fork-use', 'Check ' + trial.count + ' draws');
      reveal.type = 'button';
      reveal.id = 'llmReveal';
      reveal.addEventListener('click', () => {
        revealedPrompt = state.fork.origin;
        renderTrials(trial);
        trials.tabIndex = -1;
        trials.focus({preventScroll:true});
        hint.textContent = 'Counted first picks from the same prompt. These counts tell us how often a word appears. They cannot tell us if it’s true.';
      });
      trials.append(make('strong', '', question), reveal);
      return;
    }
    const title = 'How often did “' + trial.token.trim() + '” come first in ' + trial.count + ' draws?';
    trials.append(make('strong', '', title));
    for (const [temp, hits] of [['0.20', trial.lowHits], ['1.40', trial.highHits]]) {
      const row = make('div', 'llm-trial');
      const track = make('span', 'llm-track');
      track.setAttribute('aria-hidden', 'true');
      const fill = make('i');
      fill.style.transform = 'scaleX(' + hits / trial.count + ')';
      track.append(fill);
      row.append(make('span', '', 'T ' + temp), track, make('b', '', String(hits)));
      trials.append(row);
    }
  }

  function updateFork() {
    const {steps, run} = state.fork;
    Object.assign(state.fork, compareEndings(state.prompt.trim(), steps, run));
    const {origin, lowTokens, highTokens, lowEntropy, highEntropy, divergeAt} = state.fork;
    forkLowEntropy.textContent = origin ? lowEntropy.toFixed(2) + ' bits' : '–';
    forkHighEntropy.textContent = origin ? highEntropy.toFixed(2) + ' bits' : '–';
    renderForkBranch(forkLowOut, origin, lowTokens, divergeAt);
    renderForkBranch(forkHighOut, origin, highTokens, divergeAt);
    renderTrials(state.fork.trials);
    if (!origin) {
      forkSummary.textContent = 'Type a prompt to compare temperatures.';
    } else if (divergeAt >= 0) {
      forkSummary.textContent = 'First split at pick ' + (divergeAt + 1) + ' (“' +
        lowTokens[divergeAt].trim() + '” vs “' + highTokens[divergeAt].trim() +
        '”). Each path now uses its own words as context.';
    } else {
      forkSummary.textContent = 'Matched for ' + lowTokens.length +
        (lowTokens.length === 1 ? ' pick.' : ' picks.') +
        ' Temperature changes the odds. The same ending is still possible.';
    }
    syncHudSampler();
  }

  function setForkOpen(open, notify = false) {
    const next = Boolean(open);
    if (state.forkOpen === next && singleView.hidden === next) return;
    state.forkOpen = next;
    generating = false;
    singleView.hidden = next;
    forkView.hidden = !next;
    el('NextTitle').textContent = next ? 'Two temperatures' : 'Next token';
    if (next) {
      if (state.fork.steps < 1) state.fork.steps = 6;
      updateFork();
    } else {
      syncHudSampler();
    }
    controls();
    if (notify) onStateChange?.();
  }

  function updateDistribution() {
    const result = distribution(logits, state.temperature, state.topP);
    state.rows = result.rows;
    state.entropy = result.entropy;
    syncHudSampler();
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

  function rebuild(text, appended = null, preferredFocus = null) {
    if (exercise && text !== base) showExercise(null);
    state.prompt = text;
    state.selection = appended;
    state.tokens = text.trim() ? tokenize(text) : [];
    logits = state.tokens.length ? candidates(state.tokens) : [];
    modelNote.hidden = !isRobotPrompt(state.tokens);
    const pronoun = appended === null && presetIndex === 0 ? state.tokens.findIndex(t => t.word === 'it') : -1;
    defaultFocus = pronoun >= 0 ? pronoun : state.tokens.length - 1;
    const targetFocus = Number.isInteger(preferredFocus) && preferredFocus >= 0 && preferredFocus < state.tokens.length
      ? preferredFocus
      : defaultFocus;
    customFocus = targetFocus !== defaultFocus && state.tokens.length > 0;
    updateDistribution();
    renderTokens(targetFocus);
    if (state.forkOpen) updateFork();
    controls();
  }

  function loadPrompt(text, preset, notify = false) {
    showExercise(null);
    base = text;
    presetIndex = preset;
    steps = 0;
    touring = generating = false;
    state.fork.steps = 6;
    state.fork.run = 1;
    if (prompt.value !== text) prompt.value = text;
    rebuild(text);
    hint.textContent = '';
    if (notify) onStateChange?.();
  }

  function runState() {
    const {prompt, head, focus, temperature, topP, selection, forkOpen, fork} = state;
    return {base, steps, prompt, head, focus, temperature, topP, selection,
      forkOpen, forkSteps: fork.steps, forkRun: fork.run, exercise, ran};
  }

  function captureRun() {
    if (!state.tokens.length) return null;
    const {prompt, head, temperature, topP, forkOpen, fork} = state;
    const run = runState();
    const best = state.rows[0];
    const details = [], bars = [];
    if (ran) {
      const before = exercise === 'temperature' ? distribution(logits, experiments.temperature.start.t, 1).rows : null;
      const result = describeRun(exercise, state, before);
      details.push(result.message, ...result.items.map(item => item.label + ' · ' + item.value));
      if (result.items.every(item => Number.isFinite(item.fraction))) {
        bars.push(...result.items.map(item => item.fraction));
      }
    }
    if (forkOpen) {
      details.push('0.20  …' + fork.lowTokens.join(''), '1.40  …' + fork.highTokens.join(''));
    } else if (best && !ran) {
      if (base !== prompt) details.push('Started with “' + base + '”');
      details.push('“' + best.text.trim() + '” leads at ' + percent(best.probability) + '.');
      details.push(state.summary);
    }
    const label = exercise ? 'Try this' : forkOpen ? 'Compare endings' : HEAD_NAMES[head];
    const settings = forkOpen ? '0.20 vs 1.40 · Top-P 1.00 · ' + fork.steps + ' steps' :
      'Temp ' + temperatureLabel(temperature) + ' · Top-P ' + topP.toFixed(2);
    // Render a settled chart even if the visitor saves mid-transition.
    const chart = document.createElement('canvas');
    chart.width = 840;
    chart.height = 352;
    const ctx = chart.getContext('2d');
    ctx.scale(2, 2);
    drawAttention(ctx, 420, 176, state);
    return {run, label, settings, details, bars, title: prompt, image: chart.toDataURL('image/webp', .94)};
  }

  function restoreRun(saved) {
    // Keep generated text, reset point and fork seed. A public link can be shorter.
    touring = generating = false;
    if (saved.exercise) {
      applyOptions({prompt: saved.base, exercise: saved.exercise, ran: saved.ran});
      selectToken(saved.focus, true, false, true);
    } else {
      showExercise(null);
      base = saved.base;
      steps = saved.steps;
      presetIndex = PRESETS.findIndex(item => item.text === base);
      prompt.value = saved.prompt;
      state.head = saved.head;
      state.temperature = saved.temperature;
      state.topP = saved.topP;
      temp.value = String(state.temperature);
      cutoff.value = String(state.topP);
      state.fork.steps = saved.forkSteps;
      state.fork.run = saved.forkRun;
      rebuild(saved.prompt, saved.selection, saved.focus);
      setForkOpen(saved.forkOpen);
    }
    hint.textContent = 'Reopened from My Lab Notebook.';
    onStateChange?.();
  }

  function applyOptions(opts = {}) {
    if (!opts || typeof opts !== 'object') return;
    replaying = false;
    if (opts.replay) {
      restoreRun(opts.replay);
      replaying = true;
      hint.textContent = 'Shared experiment. Change a setting to try your own version.';
      return;
    }
    if (opts.savedRun) return restoreRun(opts.savedRun);
    showExercise(typeof opts.prompt === 'string' && opts.prompt.trim() ? opts.exercise : null);
    if (exercise) {
      // Rebuild the same comparison when a visitor opens a shared result.
      ran = Boolean(opts.ran);
      opts = {...opts, ...experimentOptions(exercise, ran), tok: null};
    }
    let promptChanged = false;
    if (typeof opts.prompt === 'string' && opts.prompt.trim()) {
      const clean = opts.prompt.replace(/\s+/g, ' ').trim().slice(0, 180);
      if (clean) {
        const match = PRESETS.findIndex(item => item.text === clean);
        base = clean;
        presetIndex = match;
        steps = 0;
        touring = generating = false;
        state.fork.steps = 6;
        state.fork.run = 1;
        if (prompt.value !== clean) prompt.value = clean;
        promptChanged = true;
      }
    }
    if (Number.isInteger(opts.head) && opts.head >= 0 && opts.head <= 3) {
      state.head = opts.head;
    }
    if (Number.isFinite(opts.t)) {
      state.temperature = clampTemperature(opts.t);
      temp.value = String(state.temperature);
    }
    if (Number.isFinite(opts.p)) {
      state.topP = Math.max(0.2, Math.min(1.0, Math.round(opts.p * 100) / 100));
      cutoff.value = String(state.topP);
    }
    const targetPrompt = promptChanged ? base : state.prompt;
    const tokOpt = Number.isInteger(opts.tok) && opts.tok >= 0 ? opts.tok : null;
    rebuild(targetPrompt, null, tokOpt);
    if (typeof opts.fork === 'boolean') {
      setForkOpen(opts.fork, false);
    } else if (state.forkOpen) {
      updateFork();
    }
    if (exercise) {
      if (ran) {
        const before = exercise === 'temperature' ? distribution(logits, experiments.temperature.start.t, 1).rows : null;
        renderResult(describeRun(exercise, state, before));
        run.textContent = 'Start over';
      }
      hint.textContent = '';
    } else if (promptChanged) {
      hint.textContent = isRobotPrompt(state.tokens) ? 'Same five choices. Change the temperature or compare endings.' : 'Choose a token to explore the attention demo.';
    }
    onStateChange?.();
  }

  function setExternalPrompt(raw) {
    applyOptions({prompt: String(raw || '')});
  }

  function hashSuffix() {
    // Keep the compact link for the default race. Existing replay links
    // already support exact step counts, draw numbers and untrimmed prompts.
    const customRace = state.forkOpen && !exercise &&
      (state.fork.steps !== 6 || state.fork.run !== 1 || state.prompt.length > 140 ||
        state.prompt !== state.prompt.trim().replace(/\s+/g, ' '));
    if ((replaying || customRace) && state.tokens.length) return replaySuffix(runState());
    const parts = [];
    const clean = state.prompt.trim();
    if (clean && (exercise || clean !== PRESETS[0].text)) {
      parts.push('prompt=' + encodeURIComponent(clean.slice(0, 140).replace(/[\uD800-\uDBFF]$/, '')));
    }
    if (exercise) {
      parts.push('try=' + exercise);
      if (ran) parts.push('ran=1');
    }
    if (state.head !== 0) parts.push('head=' + state.head);
    if (customFocus && state.focus >= 0) parts.push('tok=' + state.focus);
    if (state.forkOpen) {
      parts.push('fork=1');
    } else {
      if (state.temperature !== 0.85) parts.push('t=' + temperatureLabel(state.temperature));
      if (Math.abs(state.topP - 1.00) > 0.005) parts.push('p=' + state.topP.toFixed(2));
    }
    return parts.length ? '&' + parts.join('&') : '';
  }

  function stepForkOnce() {
    if (!state.tokens.length) return;
    if (state.fork.steps >= maxForkSteps) {
      state.fork.run = state.fork.run === Number.MAX_SAFE_INTEGER ? 1 : state.fork.run + 1;
      state.fork.steps = 1;
    } else {
      state.fork.steps++;
    }
    updateFork();
    controls();
    onStateChange?.();
    playSound('tick');
    if (generating && state.fork.steps >= maxForkSteps) {
      generating = false;
      controls();
      hint.textContent = 'Race complete. Choose New draw to try another pair.';
    } else if (!generating) {
      hint.textContent = 'Step ' + state.fork.steps + ' / ' + maxForkSteps + '.';
    }
  }

  function sampleToken() {
    if (!active || step.disabled) return;
    if (state.forkOpen) {
      stepForkOnce();
      return;
    }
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

  function inspectBranch(which) {
    const full = which === 'low' ? state.fork.lowFull : state.fork.highFull;
    if (!full) return;
    // A generated word can be split into several pieces in the prompt strip.
    const {origin, lowTokens, divergeAt} = state.fork;
    const focusIdx = divergeAt >= 0 ? tokenize(origin + lowTokens.slice(0, divergeAt).join('')).length : null;
    playSound('focus');
    prompt.value = full;
    setForkOpen(false, false);
    rebuild(full, null, focusIdx);
    hint.textContent = 'Loaded the ' + (which === 'low' ? '0.20' : '1.40') +
      ' sample. The attention demo illustrates connections separately from word prediction.';
    onStateChange?.();
  }

  // A manual change takes the visitor back to the normal, shareable Lab.
  // Let the canvas resolve the clicked coordinates before the layout changes.
  function exploreFreely() {
    if (!exercise) return;
    showExercise(null);
    onStateChange?.();
  }
  el('Panel').addEventListener('click', event => {
    if (exercise && [headButtons, forkToggle, generate, step, strip, canvas, tour].some(c => c.contains(event.target))) {
      exploreFreely();
    }
  });
  for (const slider of [temp, cutoff]) slider.addEventListener('change', exploreFreely);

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
      if (index !== state.focus || event === 'click') {
        selectToken(index, event !== 'pointerover', event === 'click', event === 'click');
        if (event === 'click') onStateChange?.();
      }
      if (touring) tourAt = performance.now() + 1150;
    });
  }

  canvas.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    canvas.style.cursor = view.nodeAt(e.clientX, e.clientY) >= 0 ? 'pointer' : '';
  });
  canvas.addEventListener('mouseleave', () => { canvas.style.cursor = ''; });
  canvas.addEventListener('click', e => {
    const idx = view.nodeAt(e.clientX, e.clientY);
    if (idx < 0) return;
    selectToken(idx, true, true, true);
    if (touring) tourAt = performance.now() + 1150;
    onStateChange?.();
  });

  function tokenKeys(e) {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key) || !state.tokens.length) return;
    e.preventDefault();
    exploreFreely();
    const last = state.tokens.length - 1;
    const next = e.key === 'Home' ? 0 : e.key === 'End' ? last
      : Math.max(0, Math.min(last, state.focus + (e.key === 'ArrowLeft' ? -1 : 1)));
    selectToken(next, true, true, true);
    if (strip.contains(e.target)) strip.children[next].focus({preventScroll: true});
    onStateChange?.();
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
    onStateChange?.();
  });
  temp.addEventListener('input', () => {
    state.temperature = Number(temp.value);
    updateDistribution();
  });
  temp.addEventListener('change', () => onStateChange?.());
  cutoff.addEventListener('input', () => {
    state.topP = Number(cutoff.value);
    updateDistribution();
  });
  cutoff.addEventListener('change', () => onStateChange?.());

  forkToggle.addEventListener('click', () => {
    playSound('focus');
    setForkOpen(!state.forkOpen, true);
    hint.textContent = state.forkOpen
      ? 'Look for the first highlighted pair. Which lane will repeat its first choice more often?'
      : '';
  });
  el('ForkUseLow').addEventListener('click', () => inspectBranch('low'));
  el('ForkUseHigh').addEventListener('click', () => inspectBranch('high'));

  tour.addEventListener('click', () => {
    touring = !touring;
    tourAt = performance.now() + 1150;
    playSound('focus');
    controls();
  });
  generate.addEventListener('click', () => {
    generating = !generating;
    if (generating && state.forkOpen) {
      state.fork.run = state.fork.run === Number.MAX_SAFE_INTEGER ? 1 : state.fork.run + 1;
      state.fork.steps = 1;
      updateFork();
      onStateChange?.();
    }
    generateAt = performance.now() + (state.forkOpen ? 520 : 850);
    playSound('focus');
    controls();
    hint.textContent = generating
      ? (state.forkOpen ? 'Sampling both endings one step at a time…' : 'Sampling one token at a time.')
      : 'Sampling paused.';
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
      generateAt = now + (state.forkOpen ? 520 : 850);
      sampleToken();
    }
    if ((touring || (clipTour && !generating)) && now >= tourAt && state.tokens.length > 1) {
      tourAt = now + (clipTour && !touring ? 920 : 1150);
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
      generateAt = fpsSince + (state.forkOpen ? 520 : 850);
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
      clipTour = false;
      resize.disconnect();
      cancelAnimationFrame(frame);
      frame = 0;
    },
    captureRun,
    setPrompt: setExternalPrompt,
    applyOptions,
    getState: () => state,
    setClipActive(on) {
      clipTour = Boolean(on);
      if (clipTour) tourAt = performance.now() + 700;
    },
    hashSuffix,
    updateMotion,
    snapshot: () => view.snapshot()
  };
}
