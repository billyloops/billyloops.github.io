import { temperatureLabel } from './llm-temperature.js';
import { initNotebook } from './lab-notebook.js?v=paired1';
import { replaySuffix } from './discovery-link.js?v=paired1';
import { initLabNotes } from './lab-notes.js?v=paired1';

export function initLab({motionAllowed, onVisibilityChange, onViewChange, playSound}) {
  const id = name => document.getElementById(name);
  const dialog = id('ikLab'), launcher = id('labToggle'), captionEl = id('labCaptionText');
  const notes = initLabNotes(dialog);
  let queuedOptions = null;

  // Keep tab order and reading order aligned with the single-column mobile view.
  const prediction = dialog.querySelector('.llm-prediction-card');
  dialog.querySelector('.llm-input-card').after(prediction);
  prediction.querySelector('.llm-card-head').after(prediction.querySelector('.llm-actions'));
  id('llmNextTitle').textContent = 'Next word';
  id('llmNextTitle').title = 'The model predicts a token, which can also be part of a word or punctuation.';
  id('llmSingleView').querySelector('.llm-explainer').textContent =
    'Bars show the odds before Top-P. Step picks from the lit tokens. A token can be a word, part of a word or punctuation.';

  function addJump(container, label, targetId) {
    const button = document.createElement('button');
    const target = id(targetId);
    target.tabIndex = -1;
    button.type = 'button';
    button.className = 'llm-jump';
    button.textContent = label;
    button.addEventListener('click', () => {
      target.focus({preventScroll: true});
      target.closest('.llm-card').scrollIntoView({block: 'start', behavior: motionAllowed() ? 'smooth' : 'instant'});
    });
    container.append(button);
  }
  addJump(dialog.querySelector('.llm-input-card .llm-card-head'), 'See attention ↓', 'llmAttentionTitle');
  addJump(dialog.querySelector('.llm-attention-card'), 'Back to prompt ↑', 'llmInputTitle');

  function serializePending(opts) {
    if (!opts) return '';
    if (opts.replay) return replaySuffix(opts.replay);
    const parts = [];
    if (typeof opts.prompt === 'string' && opts.prompt.trim()) {
      parts.push('prompt=' + encodeURIComponent(opts.prompt.trim().slice(0, 140).replace(/[\uD800-\uDBFF]$/, '')));
      if (opts.exercise) {
        parts.push('try=' + encodeURIComponent(opts.exercise));
        if (opts.ran) parts.push('ran=1');
      }
    }
    if (Number.isInteger(opts.head) && opts.head > 0) parts.push('head=' + opts.head);
    if (Number.isInteger(opts.tok) && opts.tok >= 0) parts.push('tok=' + opts.tok);
    if (opts.fork) parts.push('fork=1');
    else {
      if (Number.isFinite(opts.t) && opts.t !== 0.85) parts.push('t=' + temperatureLabel(opts.t));
      if (Number.isFinite(opts.p) && Math.abs(opts.p - 1.00) > 0.005) parts.push('p=' + Number(opts.p).toFixed(2));
    }
    return parts.length ? '&' + parts.join('&') : '';
  }

  function lazySimulation(name, load, readyText) {
    let sim, loading, pendingOptions = null;
    return {
      applyOptions(opts) {
        if (!opts) return;
        if (sim?.applyOptions) sim.applyOptions(opts);
        else if (sim?.setPrompt && opts.prompt) sim.setPrompt(opts.prompt);
        else pendingOptions = opts.replay || pendingOptions?.replay ? opts : {...(pendingOptions || {}), ...opts};
      },
      setPrompt(text) {
        this.applyOptions({prompt: text});
      },
      hashSuffix() {
        if (sim?.hashSuffix) return sim.hashSuffix();
        return serializePending(pendingOptions);
      },
      activate() {
        if (sim) {
          if (pendingOptions) {
            const opts = pendingOptions;
            pendingOptions = null;
            if (sim.applyOptions) sim.applyOptions(opts);
            else if (opts.prompt && sim.setPrompt) sim.setPrompt(opts.prompt);
          }
          return sim.activate();
        }
        if (loading) return;
        const panel = id(name + 'Panel'), hint = id(name === 'arm' ? 'labHint' : name + 'Hint');
        // The comparison button is visible before its click handler is installed.
        const compare = name === 'llm' ? id('llmForkToggle') : null;
        if (compare) {
          compare.disabled = true;
          compare.textContent = 'Loading…';
        }
        panel.setAttribute('aria-busy', 'true');
        hint.textContent = 'Loading the lab…';
        loading = load().then(create => {
          sim = create({
            motionAllowed,
            playSound,
            onStateChange: () => { if (dialog.open && running === name) onViewChange(name); }
          });
          if (pendingOptions) {
            const opts = pendingOptions;
            pendingOptions = null;
            if (sim.applyOptions) sim.applyOptions(opts);
            else if (opts.prompt && sim.setPrompt) sim.setPrompt(opts.prompt);
          } else {
            hint.textContent = readyText;
          }
          if (running === name) sim.activate();
          if (compare) {
            compare.textContent = 'Compare endings';
            compare.disabled = false;
          }
        }).catch(() => {
          loading = null;
          if (compare) compare.textContent = 'Unavailable';
          hint.textContent = 'The lab could not load. Refresh the page to try again.';
        }).finally(() => panel.removeAttribute('aria-busy'));
      },
      async ready() { await loading; return Boolean(sim); },
      getState() { return sim?.getState?.(); },
      captureRun() { return sim?.captureRun?.(); },
      setClipActive(on) { sim?.setClipActive?.(on); },
      snapshot() { return sim?.snapshot?.(); },
      deactivate() { sim?.deactivate(); },
      endSession() { sim?.endSession?.(); },
      updateMotion() { sim?.updateMotion(); }
    };
  }

  const modes = {
    llm: {
      tab: id('llmTab'), panel: id('llmPanel'), canvas: id('llmCanvas'), title: 'How LLMs Think',
      help: 'Change the prompt to see which word could come next.',
      caption: 'Choose a token to trace its connections, or compare two endings from the same starting words.',
      sim: lazySimulation('llm', () => import('./llm-lab.js?v=feel1').then(m => m.initLlmLab), '')
    },
    evolve: {
      tab: id('evolveTab'), panel: id('evolvePanel'), canvas: id('evolveCanvas'), title: 'LiDAR rover lab',
      help: 'Each rover gets five distance readings. The best drivers pass on their settings.',
      caption: 'Try adding a pylon on a bend. How many generations does it take to find another route?',
      sim: lazySimulation('evolve', () => import('./evolve-lab.js?v=feel1').then(m => m.initEvolveLab), 'The amber rover leads this run.')
    },
    swarm: {
      tab: id('swarmTab'), panel: id('swarmPanel'), canvas: id('swarmCanvas'), title: 'Swarm playground',
      help: 'Watch each bot follow its neighbors and find a way around walls.',
      caption: 'Draw two walls to make a funnel, then change separation as the swarm passes through.',
      sim: lazySimulation('swarm', () => import('./swarm-lab.js?v=feel1').then(m => m.initSwarmLab), 'Tap or drag to move the beacon.')
    },
    slam: {
      tab: id('slamTab'), panel: id('slamPanel'), canvas: id('slamCanvas'), title: 'LiDAR room map',
      help: 'Each scan reveals more floor. The rover heads for the edge of its map.',
      caption: 'Block the rover’s route with a wall and watch it find a new path.',
      sim: lazySimulation('slam', () => import('./slam-lab.js?v=feel1').then(m => m.initSlamLab), 'Tap mapped floor to set a waypoint.')
    },
    arm: {
      tab: id('armTab'), panel: id('armPanel'), canvas: id('armCanvas'), title: 'Robotic arm lab',
      help: 'Move to aim. Click or tap to grab and drop.',
      caption: 'Try reaching the same cube from opposite sides of an obstacle.',
      sim: lazySimulation('arm', () => import('./ik-lab.js?v=feel1').then(m => m.initArmLab), '')
    }
  };
  const order = Object.keys(modes);
  const defaultMode = 'llm';
  let selected = defaultMode, running = null, covered = false, opener = launcher;
  let activation = 0;
  const notebook = initNotebook(dialog, {
    sync,
    openQuick() {
      if (typeof window.BL?.openBook !== 'function') return;
      close(false);
      window.BL.openBook();
    },
    restore(run) {
      open('llm', undefined, {savedRun: run});
      modes.llm.panel.scrollTop = 0;
    }
  });
  id('notebookToggle').addEventListener('click', () => showNotebook());
  async function showNotebook(saved = false) {
    if (notebook.isOpen) return true;
    if (id('labClipBtn').dataset.recording) {
      id('labToolStatus').textContent = 'Finish recording before opening your notebook.';
      return;
    }
    const mode = modes[selected], session = activation;
    const ready = await mode.sim.ready();
    if (!dialog.open || running !== selected || activation !== session) return false;
    notes.close();
    notebook.show(selected, mode.canvas, mode.sim.captureRun?.(), saved, ready);
    return true;
  }

  function flushOptions() {
    if (queuedOptions && selected === 'llm') {
      const opts = queuedOptions;
      queuedOptions = null;
      modes.llm.sim.applyOptions?.(opts);
    }
  }

  function sync() {
    const next = dialog.open && !notebook.isOpen && !covered && !document.hidden ? selected : null;
    if (next === running) {
      flushOptions();
      return;
    }
    activation++;
    if (running) modes[running].sim.deactivate();
    running = next;
    if (running) {
      flushOptions();
      modes[running].sim.activate();
    }
  }

  function applySelect(name) {
    dialog.dataset.mode = name;
    for (const [key, m] of Object.entries(modes)) {
      m.panel.hidden = key !== name;
      m.tab.tabIndex = key === name ? 0 : -1;
      m.tab.setAttribute('aria-selected', String(key === name));
    }
    id('labTitle').textContent = modes[name].title;
    id('labHelp').textContent = modes[name].help;
    if (captionEl) captionEl.textContent = modes[name].caption;
    notes.select(name);
  }

  function select(name, audible = true) {
    const changed = selected !== name;
    selected = name;
    // Show the right panel before the simulation reads its canvas dimensions.
    applySelect(name);
    sync();
    if (dialog.open) onViewChange(name);
    if (changed && audible) playSound('tick');
  }

  function open(name = defaultMode, trigger = launcher, options = undefined) {
    if (!Object.hasOwn(modes, name)) return false;
    notebook.hide(false);
    if (options && name === 'llm') queuedOptions = options;
    if (!dialog.open) {
      opener = trigger || launcher;
      select(name, false);
      dialog.showModal();
      launcher.setAttribute('aria-expanded', 'true');
      onViewChange(name);
      onVisibilityChange();
      sync();
    } else {
      select(name);
      flushOptions();
    }
    const focusTarget = name === 'llm' && window.matchMedia('(max-width: 800px)').matches
      ? modes.llm.tab : modes[name].canvas;
    focusTarget.focus({preventScroll: true});
    if (name === 'llm' && options) modes.llm.panel.scrollTop = 0;
    if (name === 'llm' && options?.exercise) {
      modes.llm.sim.ready().then(ready => {
        if (ready && dialog.open && selected === 'llm' && document.activeElement === focusTarget) {
          id('llmRun').focus({preventScroll: true});
        }
      });
    }
    return true;
  }

  function close(restore = true) {
    if (!dialog.open) return;
    id('labExport')?.close();
    notebook.hide(false);
    notes.close();
    dialog.close();
    sync();
    modes.arm.sim.endSession();
    launcher.setAttribute('aria-expanded', 'false');
    onViewChange(null);
    onVisibilityChange();
    if (restore) {
      const target = opener?.isConnected && !opener.closest('[hidden],[inert]') ? opener : launcher;
      target.focus({preventScroll: true});
    }
  }

  launcher.addEventListener('click', () => open());
  id('labClose').addEventListener('click', () => close());
  dialog.addEventListener('cancel', e => { e.preventDefault(); if (!notebook.dismiss() && !notes.dismiss()) close(); });
  for (const [name, m] of Object.entries(modes)) {
    m.tab.addEventListener('click', () => select(name));
    m.tab.addEventListener('keydown', e => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
      e.preventDefault();
      const offset = e.key === 'ArrowLeft' ? -1 : 1;
      const adjacent = order[(order.indexOf(name) + offset + order.length) % order.length];
      const next = e.key === 'Home' ? order[0] : e.key === 'End' ? order.at(-1) : adjacent;
      select(next);
      modes[next].tab.focus();
    });
  }

  // Numeric shortcuts 1-5 switch Lab modes when not editing an input
  dialog.addEventListener('keydown', e => {
    // Dismiss the inner view before the browser tries to close the dialog.
    if (e.key === 'Escape' && !e.defaultPrevented && !e.isComposing && (notebook.dismiss() || notes.dismiss())) {
      e.preventDefault();
      return;
    }
    if (notebook.isOpen || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    const editing = e.target instanceof Element && (e.target.closest('input,textarea,select') || e.target.isContentEditable);
    if (editing) return;
    const idx = Number(e.key) - 1;
    if (idx >= 0 && idx < order.length) {
      e.preventDefault();
      select(order[idx]);
      modes[order[idx]].canvas.focus({preventScroll: true});
    }
  });

  document.addEventListener('visibilitychange', sync);
  return {
    open,
    close,
    get mode() { return selected; },
    get session() { return activation; },
    async openNotebook(trigger) {
      if (!dialog.open) open(selected, trigger);
      return showNotebook(true);
    },
    get hash() {
      const suffix = selected === 'llm' ? (modes.llm.sim.hashSuffix?.() || '') : '';
      return '#lab=' + selected + suffix;
    },
    get isOpen() { return dialog.open; },
    getState() { return modes[running]?.sim.getState?.(); },
    setClipActive(on, mode = running) { modes[mode]?.sim.setClipActive?.(on); },
    snapshot() { return modes[running]?.sim.snapshot?.(); },
    async ready() {
      if (!running) return false;
      const session = activation, sim = modes[running].sim;
      const loaded = !sim.ready || await sim.ready();
      return loaded && activation === session;
    },
    setCovered(value) {
      covered = value;
      sync();
    },
    updateMotion() {
      if (running) modes[running].sim.updateMotion();
    }
  };
}
