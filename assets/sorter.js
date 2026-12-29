import { cases, original, practice, predict, teach, experiment } from './sorter-model.js';
import { paintLoop } from './sorter-art.js';

const light = i => i.blue ? 'Blue' : 'Gold';
const shape = i => i.whole ? 'Whole' : 'Broken';
const name = i => `${shape(i)} · ${light(i)}`;
const rule = m => m.key === 'blue' ? 'Light' : 'Shape';
const choice = keep => keep ? 'Keep' : 'Recycle';

function tile(item) {
  const close = item.whole ? 'Q 46 14 40 7' : '';
  return `<span class="sorter-tile" data-color="${light(item)}">
    <svg viewBox="0 0 46 28" aria-hidden="true">
      <path d="M40 7C29 -4 16 34 5 21C-1 14 5 0 16 8C25 15 31 27 40 21${close}"/>
    </svg></span>`;
}

function badge(text, positive = true) {
  return `<strong class="sorter-${positive ? 'good' : 'bad'}">${positive ? '✓' : '✕'} ${text}</strong>`;
}

function button(id, label, primary = false) {
  return `<button type="button" data-pick="${id}" class="sorter-btn ${primary ? 'sorter-primary' : ''}">${label}</button>`;
}

function samples(rows) {
  return `<div class="sorter-kicker">Training examples ${badge(rows.length + ' / ' + rows.length)}</div>
   <div class="sorter-samples">${rows.map(i =>
     `<span role="img" aria-label="${name(i)}, ${choice(i.keep)}">${tile(i)}<small>${light(i)}<br>${choice(i.keep)}</small></span>`
   ).join('')}</div>`;
}

function options(wrong) {
  const ids = wrong.whole ? [0, 3, 2] : [1, 0, 3];
  return `<div class="sorter-kicker">Choose a training example</div>
    <div class="sorter-picks">${ids.map(id => {
      const i = cases[id];
      return `<button type="button" data-pick="add-${id}">${tile(i)}
       <span>${name(i)}</span><small>Label · ${choice(i.keep)}</small></button>`;
    }).join('')}</div>`;
}

function switcher(item) {
  return [['Loop', [true, false].map(whole => ({ ...item, whole })), shape],
          ['Light', [true, false].map(blue => ({ ...item, blue })), light]]
    .map(([label, values, format]) =>
      `<div class="sorter-group"><div class="sorter-kicker">${label}</div>
       <div role="group" aria-label="${label}" class="sorter-seg">${values.map(x => {
         const key = format(x);
         return `<button type="button" data-pick="${key}" aria-pressed="${key === format(item)}">${key}</button>`;
       }).join('')}</div></div>`).join('');
}

function verdict(m, i) {
  const keep = predict(m, i);
  return badge(choice(keep), keep === i.keep);
}

function table(model, selected, before) {
  return `<table class="sorter-results" aria-label="All four combinations">
    <thead><tr><th>Replay case</th><th>${before ? 'Before' : 'Goal'}</th><th>${before ? 'After' : 'Robot'}</th></tr></thead>
    <tbody>${cases.map((i, index) =>
      `<tr><td><button type="button" data-pick="replay-${index}" aria-pressed="${selected === i}">
       ${tile(i)}<span>${name(i)}</span></button></td>
       <td>${before ? verdict(original, i) : choice(i.keep)}</td><td>${verdict(model, i)}</td></tr>`
    ).join('')}</tbody></table>`;
}

function scores(model) {
  return `<div class="sorter-scores">${model.rules.map(r =>
    `<div><span>${rule(r)} · ${r.hits}/${model.n}</span>
     <span>${r.key === model.key ? 'Chosen' : ''}</span>
     <i><i style="width:${100 * r.hits / model.n}%"></i></i></div>`
  ).join('')}</div>`;
}

function trace(model, item) {
  const reading = model.key === 'blue' ? light(item) + ' light' : item.whole ? 'No gap' : 'Gap';
  return `<div class="sorter-trace">${tile(item)} <span>→</span> <b>${reading}</b> <span>→</span> ${verdict(model, item)}</div>`;
}

function sandboxControls(config) {
  const pick = (field, question, labels) =>
    `<div class="sorter-option"><span>${question}</span>
     <div class="sorter-seg" role="group" aria-label="${question}">${labels.map(([value, text]) =>
        `<button type="button" data-pick="${field}-${value}" aria-pressed="${config[field] === value}">${text}</button>`
      ).join('')}</div></div>`;
  const labels = [[null, 'Skip'], [true, 'Keep'], [false, 'Recycle']];
  return pick('blueLabel', 'Broken loop · blue light', labels) +
    pick('goldLabel', 'Whole loop · gold light', labels) +
    pick('tie', 'If training scores tie, prefer', [['blue', 'Light'], ['whole', 'Shape']]);
}

export function mount(root, api) {
  root.innerHTML = `<section class="sorter-lab">
    <div class="sorter-body">
      <div class="sorter-brief">
        <div class="sorter-kicker sorter-step"></div>
        <h3 tabindex="-1"></h3><p></p>
      </div>
      <div class="sorter-machine">
        <div class="sorter-stage">
          <img src="/assets/hand-rest.webp" alt="" width="1440" height="960"/>
          <canvas width="1080" height="720" aria-hidden="true"></canvas>
          <span class="sorter-hud"></span>
          <button class="sorter-motion" type="button" data-pick="motion"></button>
          <span class="sorter-stamp"></span>
        </div>
        <div class="sorter-controls"></div>
      </div>
      <div class="sorter-task">
        <div class="sorter-work"></div>
        <div class="sorter-guide">
          <span><img width="420" height="887" src="/assets/billy-guide-new.webp" alt="Billy"/></span>
          <p role="status"></p>
        </div>
        <div class="sorter-actions"></div>
      </div>
    </div>
    <aside class="sorter-detail"></aside>
  </section>`;
  const el = selector => root.querySelector(selector);
  const panel = el('.sorter-body');
  const stage = el('.sorter-stage');
  const canvas = el('canvas');
  const ctx = canvas.getContext('2d');
  const guide = el('.sorter-guide p');
  const title = el('.sorter-brief h3');
  const stamp = el('.sorter-stamp');
  const motion = el('.sorter-motion');

  const run = { phase: 0, current: cases[0], review: false, training: null, guess: false };
  const sandbox = { blueLabel: null, goldLabel: null, tie: 'blue' };
  let mode = 'play', inspect = null, labItem = cases[1];
  let frozen = false, inView = true, disposed = false;
  let frame = 0, last = 0, time = 0, aim = 0, tilt = 0, scan = null;
  const canMove = () => api.motion() && !frozen;
  const handItem = () => mode === 'play' ? run.current : mode === 'discover' ? inspect : labItem;

  function draw(progress = -1) {
    if (ctx) paintLoop(ctx, handItem(), time, tilt, progress);
  }

  function animate(now) {
    frame = 0;
    if (disposed || document.hidden) return;
    if (scan && (!canMove() || now - scan.start >= 480)) {
      const decision = scan.decision;
      scan = null;
      decide(decision);
    }
    if (inView && canMove() && now - last >= 32) {
      time += Math.min(.08, (now - last) / 1000);
      last = now;
      tilt += (aim - tilt) * .12;
      draw(scan ? Math.max(0, (now - scan.start) / 480) : -1);
    }
    schedule();
  }

  function schedule() {
    if (!frame && !disposed && !document.hidden && (scan || (inView && canMove()))) {
      frame = requestAnimationFrame(animate);
    }
  }

  function updateMotion() {
    motion.hidden = !api.motion();
    motion.setAttribute('aria-label', frozen ? 'Resume loop motion' : 'Pause loop motion');
    motion.innerHTML = frozen
      ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4l13 8-13 8Z"/></svg>'
      : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14"/></svg>';
    schedule();
  }

  function brief(step, heading, prompt) {
    el('.sorter-step').textContent = step;
    title.innerHTML = heading;
    el('.sorter-brief p').innerHTML = prompt;
  }

  function machine(model, showDecision, interactive) {
    const item = handItem();
    stage.dataset.color = light(item);
    el('.sorter-hud').textContent = light(item) + ' light';
    stamp.textContent = showDecision ? 'Robot chose ' + choice(predict(model, item)) : '';
    el('.sorter-controls').innerHTML = interactive ? switcher(item)
      : `${tile(item)}<b>${name(item)}</b><span>·</span>${showDecision ? verdict(model, item) : 'New case'}`;
    draw();
  }

  function play() {
    const { phase, training, current, review } = run;
    const model = training?.model || original;
    const work = el('.sorter-work');
    const actions = el('.sorter-actions');
    machine(model, phase === 1 || phase === 3 || review, phase === 0);
    if (phase === 0) {
      brief('01 / Break it', 'Find the <em>flaw.</em>',
        'The robot should <b>keep whole loops</b> and <b>recycle broken ones</b>. Can you fool it?');
      work.innerHTML = samples(practice);
      guide.textContent = review
        ? 'It got this one right. Try changing just the light or just the loop.'
        : 'I gave it six examples. Change one thing, then test the robot.';
      actions.innerHTML = button('test', 'Test the robot →', true);
    } else if (phase === 1) {
      brief('02 / Teach it', 'You <em>fooled it.</em>',
        `Robot chose <b>${choice(predict(original, current))}</b>. Correct action · <b>${choice(current.keep)}</b>. Which example would make the robot check for a gap instead of the light?`);
      work.innerHTML = options(current);
      guide.textContent = 'All the blue loops in practice were whole. All the gold ones were broken. Both clues looked perfect.';
      actions.innerHTML = '';
    } else if (phase === 2) {
      const added = training.rows.at(-1);
      brief('03 / Prove it', 'Will it <em>work?</em>',
        `You added a <b>${shape(added).toLowerCase()} loop in ${light(added).toLowerCase()} light</b>. Now predict the robot’s decision on this new combination.`);
      work.innerHTML = samples(training.rows);
      guide.textContent = 'The light rule now gets one example wrong. Checking for a gap still works every time.';
      actions.innerHTML = button('yes', 'Keep', true) + button('no', 'Recycle');
    } else {
      brief('Mission complete', 'You <em>fixed it.</em>',
        `Your first test · ${name(run.mistake)}. <b>${choice(predict(original, run.mistake))} → ${choice(predict(model, run.mistake))}</b>. Checking for a gap raised the score from <b>${original.score}/4</b> to <b>${model.score}/4</b>.`);
      work.innerHTML = table(model, current, true);
      const result = predict(model, training.test);
      guide.textContent = `${run.guess === result ? 'You called it!' : 'You picked ' + choice(run.guess) + '.'} On the unseen loop the hand chose ${choice(result)}. Try Discover to see why.`;
      actions.innerHTML = button('save', 'Save result', true);
    }
  }

  function discover() {
    const model = run.training?.model || original;
    const changed = predict(model, inspect) !== predict(model, { ...inspect, blue: !inspect.blue });
    brief('Discover / Decision trace', 'Follow the <em>clue.</em>',
      'The hand gets two readings from this simulation. Is the light blue? Is the loop whole? Switch just the light to test which reading matters.');
    machine(model, true, true);
    el('.sorter-work').innerHTML = `<div class="sorter-kicker">Training scores · ${model.n} examples</div>
      ${scores(model)}${trace(model, inspect)}`;
    guide.textContent = `${name(inspect)}. The robot chose ${choice(predict(model, inspect))}. ${changed
      ? 'Changing the light flips the decision. The clues tied, so the hand used light.'
      : 'Changing the light leaves the result alone. Shape won with seven correct.'}`;
    el('.sorter-actions').innerHTML = button('engineer', 'Edit training data →', true) + button('play', 'Back to play');
    el('.sorter-detail').innerHTML = `<p><b>Shortcut learning.</b> A clue can get every practice case right and still fail under new conditions.
      Our first six examples never separated light from shape. A single counterexample can break that tie here.</p>
      <p><b>What counts as a test?</b> Our four-case score covers every combination, including familiar ones.
      Only the combination left out after retraining is new.
      <a href="https://arxiv.org/abs/2004.07780" target="_blank" rel="noopener noreferrer">Read the research ↗</a></p>`;
  }

  function engineer() {
    const { blueLabel, goldLabel, tie } = sandbox;
    const model = experiment(blueLabel, goldLabel, tie);
    const tied = model.rules[0].hits === model.rules[1].hits;
    brief('Engineer / Separate sandbox', 'Train your <em>rule.</em>',
      'Keep the original six examples. Label two extra loops or skip them. Can you make the robot score <b>4/4</b>? Your game stays untouched.');
    el('.sorter-work').innerHTML = sandboxControls(sandbox);
    el('.sorter-actions').innerHTML = button('play', 'Back to play', true) + button('clear', 'Reset sandbox');
    const winner = rule(model);
    guide.textContent = `${winner} wins${tied ? ' on a tie' : ''}. ${model.hits}/${model.n} training labels matched, ${model.score}/4 cases correct. ${model.score === 4
      ? 'Try adding an incorrect label. Does the rule change?'
      : 'Try a broken blue loop labeled Recycle.'}`;
    stage.dataset.color = light(labItem);
    el('.sorter-hud').textContent = light(labItem) + ' light';
    stamp.textContent = name(labItem) + ' → ' + choice(predict(model, labItem));
    el('.sorter-controls').innerHTML = `<div class="sorter-report">
      ${scores(model)}${table(model, labItem, false)}</div>`;
    draw();
    el('.sorter-detail').innerHTML = `<p><b>Decision stump.</b> This tree asks one question.
      For each clue, group the examples by yes or no. Each group votes for Keep or Recycle.
      Choose the clue that matches more training labels.</p>
      <p><b>The learned rule.</b> ${model.key === 'blue' ? 'Blue' : 'Whole'} → ${choice(model.branches[1])}.
      ${model.key === 'blue' ? 'Gold' : 'Broken'} → ${choice(model.branches[0])}.
      The four-case score checks the correct actions even if you deliberately gave the robot a bad label.</p>`;
    return model;
  }

  function decide(action) {
    if (run.phase === 0) {
      const wrong = predict(original, run.current) !== run.current.keep;
      run.phase = wrong ? 1 : 0;
      if (wrong) run.mistake = run.current;
      run.review = !wrong;
    } else {
      run.guess = action === 'yes';
      run.phase = 3;
      api.complete?.();
    }
    play();
    title.focus();
  }

  function pick(action) {
    if (action === 'motion') {
      frozen = !frozen;
      updateMotion();
      return;
    }
    if (scan) return;
    if (action === 'save') {
      const { test, rows } = run.training;
      return api.save(`Added ${name(rows.at(-1))}. Shape beat light, 2/4 → 4/4. On ${name(test)}, I predicted ${choice(run.guess)}. The hand chose ${choice(predict(run.training.model, test))}.`);
    }
    if (action === 'play' || action === 'engineer') return api.go(action);
    api.sound();
    if (action === 'test' || action === 'yes' || action === 'no') {
      if (!canMove()) return decide(action);
      scan = { decision: action, start: performance.now() };
      stamp.textContent = 'Scanning…';
      schedule();
      return;
    }
    if (action.startsWith('add-')) {
      const training = teach(cases[Number(action.at(-1))]);
      if (!training) {
        guide.textContent = 'That example still gives the light rule 7 out of 7. Find one that proves it wrong.';
        return;
      }
      Object.assign(run, { training, current: training.test, phase: 2 });
      play();
      title.focus();
      return;
    }
    if (action.startsWith('replay-')) {
      const item = cases[Number(action.at(-1))];
      if (mode === 'engineer') {
        labItem = item;
        const model = engineer();
        guide.textContent = `${name(item)}. The robot chose ${choice(predict(model, item))}. The correct action is ${choice(item.keep)}.`;
      } else {
        run.current = item;
        play();
        const same = predict(original, item) === item.keep;
        guide.textContent = `${name(item)}. Switching from light to shape ${same ? 'kept this answer correct' : 'corrected this mistake'}. The hand should ${choice(item.keep).toLowerCase()} this loop.`;
      }
    } else if (mode === 'engineer') {
      if (action === 'clear') {
        Object.assign(sandbox, { blueLabel: null, goldLabel: null, tie: 'blue' });
        labItem = cases[1];
      } else {
        const [key, value] = action.split('-');
        if (key === 'tie') sandbox.tie = value;
        else if (key === 'blueLabel' || key === 'goldLabel') {
          sandbox[key] = value === 'null' ? null : value === 'true';
          labItem = cases[key === 'blueLabel' ? 1 : 2];
        }
      }
      engineer();
    } else {
      const now = handItem();
      const item = cases.find(i =>
        (light(i) === action && i.whole === now.whole) ||
        (shape(i) === action && i.blue === now.blue));
      if (!item) return;
      if (mode === 'discover') {
        inspect = item;
        discover();
      } else {
        run.current = item;
        run.review = false;
        machine(original, false, true);
        guide.textContent = `${name(item)}. Will the robot get it right?`;
      }
    }
    // Only restore focus when replacing a selected control in place.
    el(`[data-pick="${action}"]`)?.focus({ preventScroll: true });
  }

  function view(next) {
    scan = null;
    mode = next;
    panel.dataset.view = mode;
    el('.sorter-detail').innerHTML = '';
    if (mode === 'discover') {
      inspect = run.current;
      discover();
    } else if (mode === 'engineer') engineer();
    else play();
    updateMotion();
  }

  function pause() {
    cancelAnimationFrame(frame);
    frame = 0;
    if (scan) {
      scan = null;
      play();
    }
  }

  const events = new AbortController();
  const opts = { signal: events.signal };
  root.addEventListener('click', e => {
    const button = e.target.closest('button[data-pick]');
    if (button && root.contains(button)) pick(button.dataset.pick);
  }, opts);
  stage.addEventListener('pointermove', e => {
    const rect = stage.getBoundingClientRect();
    if (rect.width) aim = (e.clientX - rect.left) / rect.width * 2 - 1;
  }, opts);
  stage.addEventListener('pointerleave', () => { aim = 0; }, opts);
  document.addEventListener('visibilitychange', () => document.hidden ? pause() : schedule(), opts);
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', updateMotion, opts);
  const observer = globalThis.IntersectionObserver && new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    schedule();
  });
  observer?.observe(stage);
  view('play');
  return {
    view,
    pause,
    destroy() {
      disposed = true;
      events.abort();
      observer?.disconnect();
      pause();
      root.replaceChildren();
    },
  };
}
