import { BEAMS, LENGTH, SEED, drive, train } from './racing-engine.js';
import { trackPainter } from './racing-view.js';

const headings = {
  play: ['Same brain. New track.', 'The rover trained on an oval. Can it survive all 19 seconds on S-curves?'],
  discover: ['Freeze a decision.', 'Scrub to a bend. Follow the green beams on S-curves to see what the driver knew.'],
  engineer: ['Break one sensor.', 'Both copies take on S-curves. Pick one beam on the second rover to report zero distance.'],
};
const boards = [
  ['Training oval', 'New S-curves'],
  ['All sensors', 'One stuck at zero'],
];
const sign = n => Math.round(n * 100);
const direction = n => sign(n) === 0 ? 'Straight' : Math.abs(sign(n)) + '% ' + (n < 0 ? 'left' : 'right');

function button(label, action, cls = '') {
  return `<button type="button" class="${cls}" data-race="${action}">${label}</button>`;
}

const template = `
  <div class="race-root">
    <div class="race-top">
      <div>
        <h3 data-ref="title"></h3>
        <p data-ref="prompt"></p>
      </div>
      <div class="race-pick" data-ref="pick">
        <a href="games/neural-racing/#tutorial" style="color:#84ecff;font-weight:650;text-decoration:underline;padding:12px 4px">Guide me</a>
        ${button('It survives', 'yes')}
        ${button('It crashes', 'no')}
      </div>
    </div>
    <div class="race-groups">
      <div class="race-choices" role="group" aria-label="Champion generation">
        <span>Generation</span>
        ${[1, 2, 3, 4].map(n => button(String(n), 'gen' + n)).join('')}
      </div>
      <div class="race-choices race-beams" role="group" data-ref="beams" aria-label="Set a sensor to zero">
        ${BEAMS.map((label, i) => button(label, 'beam' + i)).join('')}
      </div>
      <div data-ref="choice" class="race-choice"></div>
    </div>
    <div class="race-tracks">
      ${[0, 1].map(n => `
        <div class="race-panel">
          <div class="race-trackhead"><b data-ref="course${n}"></b><span data-ref="score${n}"></span></div>
          <canvas width="1280" height="720" data-ref="track${n}" aria-hidden="true"></canvas>
        </div>`).join('')}
    </div>
    <div class="race-controls">
      ${button('Play', 'watch', 'race-primary')}
      <input data-ref="time" aria-label="Race time in seconds" type="range" min="0" max="${LENGTH}" value="0" step="0.01">
      <span data-ref="timer"></span>
      ${button('2×', 'speed')}
    </div>
    <div data-ref="inspect" class="race-readings">
      <div class="race-caption">
        <strong data-ref="target"></strong><span data-ref="instant"></span>
        ${button('Before impact', 'jump')}
      </div>
      <div class="race-gauges">
        ${BEAMS.map((label, i) => `<div><span>${label}</span><div class="race-bar"><i data-ref="bar${i}"></i></div><b data-ref="range${i}"></b></div>`).join('')}
      </div>
      <div class="race-data">
        <div><span>Hidden neurons</span><div class="race-units">
          ${Array.from({ length: 6 }, (_, i) => `<b data-ref="unit${i}"></b>`).join('')}
        </div></div>
        <div><span>Steer command</span><b data-ref="steer"></b></div>
        <div><span>Throttle</span><b data-ref="throttle"></b></div>
      </div>
    </div>
    <div class="race-notes">
      <div>
        <p data-ref="status" role="status"></p>
        <p data-ref="explanation"></p>
      </div>
      <div class="race-links">
        <button type="button" data-race="share" aria-haspopup="dialog" hidden>Share result</button>
        ${button('Save result', 'save')}
        ${button('Inspect race →', 'more')}
      </div>
    </div>
    <div data-ref="science" class="race-science">
      <details>
        <summary>How did these rovers learn?</summary>
        <p>Each generation starts with 28 controllers on the oval. They earn progress for passing gates in order.
          Each track has 24 gates per lap. Progress between gates breaks a tie. The two best drivers survive.
          The others inherit a mix of selected weights with random changes.</p>
        <p>Each beam returns a distance from 0 to 100% of its range. The driver gets five readings, 30 times a second.
          Six hidden neurons each mix all five readings using different learned weights. Their values run from −1 to +1.
          Two more neurons turn those values into steering and throttle. The car eases into both commands.</p>
        <p>The same seed (${SEED}) recreates this population every time. The winner’s weights stay fixed during testing.
          The oval and S-curves have different lengths, so compare survival and gate counts on the same course across generations.</p>
      </details>
      <details data-ref="math">
        <summary>Inspect the math</summary>
        <p>For each hidden neuron, double each distance fraction and subtract one. Then multiply by that connection’s weight.
          Add all five contributions and the neuron’s bias. The tanh function keeps the result between −1 and +1.</p>
        <p>Hidden neuron 1 on the second rover, with rounded contributions</p>
        <code data-ref="formula"></code>
        <p>A failed beam always reports zero, so its contribution becomes the negative of its weight. The same brain now reacts to a different observation.</p>
      </details>
      ${button('Open fresh training lab ↗', 'full')}
    </div>
  </div>`;

let champions;
export function mount(root, api) {
  root.innerHTML = template;
  const refs = Object.fromEntries([...root.querySelectorAll('[data-ref]')].map(el => [el.dataset.ref, el]));
  const buttons = Object.fromEntries([...root.querySelectorAll('[data-race]')].map(el => [el.dataset.race, el]));
  const painters = [trackPainter(refs.track0, 0), trackPainter(refs.track1, 1)];
  const courses = new Map();
  const choices = new Map();
  const observed = new Set();
  const positions = new Map();
  let mode = 'play', gen = 3, beam = 2, clock = 0, speed = 2;
  let playing = false, previous = 0, raf, work, ready = false;
  let pair, finish, lastStamp = -1;
  const engineer = () => mode === 'engineer';
  const key = () => engineer() ? gen + '-' + beam : String(gen);
  const pressed = (b, yes) => b.setAttribute('aria-pressed', String(yes));

  function loadRuns() {
    // Build only the active driver's two traces. Keep a small cache for scrubbing and switching tabs.
    function run(name, off = -1) {
      const id = [gen, name, off].join('/');
      if (!courses.has(id)) {
        if (courses.size >= 6) courses.delete(courses.keys().next().value);
        courses.set(id, drive(champions[gen - 1], name, off));
      }
      return courses.get(id);
    }
    pair = engineer() ? [run('S-curves'), run('S-curves', beam)] : [run('Loop'), run('S-curves')];
    finish = Math.max(...pair.map(r => r.seconds));
    clock = Math.min(clock, finish);
    refs.time.max = String(finish);
    refs.time.step = 'any';
    buttons.jump.hidden = pair[1].last.alive;
    buttons.speed.setAttribute('aria-label', 'Change playback speed, currently ' + speed + ' times');
    lastStamp = -1;
  }

  function inspect(frame) {
    const broken = engineer();
    refs.target.textContent = broken ? 'S-curves · ' + BEAMS[beam] + ' stuck at zero' : 'S-curves · sensor range';
    refs.instant.textContent = frame.alive ? 'Live readings' : 'Last reading before impact';
    frame.inputs.forEach((v, i) => {
      refs['bar' + i].style.transform = 'scaleX(' + v + ')';
      refs['range' + i].textContent = broken && i === beam ? '0%' : sign(v) + '%';
    });
    frame.hidden.forEach((v, i) => {
      const el = refs['unit' + i];
      el.style.setProperty('--strength', (Math.abs(v) * .48 + .05).toFixed(2));
      el.classList.toggle('race-negative', v < 0);
      el.textContent = v.toFixed(2);
    });
    refs.steer.textContent = direction(frame.outputs[0]);
    refs.throttle.textContent = sign(frame.outputs[1]) + '%';
    const genes = champions[gen - 1];
    const values = Array.from(frame.inputs, (d, i) => (2 * d - 1) * genes[i]);
    values.push(genes[5]);
    const equation = values.map((v, i) => (i ? (v < 0 ? '− ' : '+ ') : (v < 0 ? '−' : '')) + Math.abs(v).toFixed(3)).join(' ');
    refs.formula.textContent = 'tanh(' + equation + ') ≈ ' + frame.hidden[0].toFixed(3);
  }

  function outcome() {
    const [a, b] = pair;
    if (engineer()) {
      return 'On S-curves, G' + gen + ' passed ' + a.last.checkpoints + ' gates with all sensors and ' +
        b.last.checkpoints + ' with the ' + BEAMS[beam].toLowerCase() + ' sensor stuck at zero.';
    }
    return 'G' + gen + ' passed ' + a.last.checkpoints + ' gates on the oval and ' + b.last.checkpoints +
      ' on S-curves. ' + (b.last.alive ? 'It survived the bends.' : 'It crashed at ' + b.seconds.toFixed(2) + ' s on the new track.');
  }

  function feedback() {
    const done = clock >= finish;
    const guess = choices.get(gen);
    buttons.share.hidden = buttons.save.hidden = !observed.has(key());
    const guessed = guess !== undefined && !engineer();
    refs.choice.textContent = guessed ? 'Your call • ' + (guess ? 'Survive' : 'Crash') : '';
    refs.choice.hidden = !guessed;
    refs.pick.hidden = mode !== 'play' || guessed || observed.has(key()) || clock > 0 || playing;
    if (done) {
      const intro = guessed ? (guess === pair[1].last.alive ? 'You called it! ' : 'A surprise! ') : '';
      refs.status.textContent = intro + outcome();
    } else if (engineer()) {
      refs.status.textContent = 'Try the front beam, then either side. Which failure costs the most gates?';
    } else if (mode === 'discover') {
      refs.status.textContent = 'Look for a turn. Shorter bars mean less room before a wall. A full bar means the sensor saw no wall within range.';
    } else {
      refs.status.textContent = 'Pick an outcome to start racing, or press Play to watch. G1 through G4 are the best drivers from four generations.';
      if (clock > 0 || playing || observed.has(key())) refs.status.textContent = 'Both drivers use identical weights. Only the track changes.';
    }
    refs.explanation.textContent = engineer()
      ? 'A reading of zero tells the controller there’s a wall right beside the sensor. It still uses that false signal.'
      : mode === 'discover'
        ? 'The six hidden values combine the five beams. Watch how the steering command changes before the car turns.'
        : done
          ? gen === 4 ? 'This driver handled both tracks. Would it generalize to a third one?' : 'One track can reward a habit that fails elsewhere. Try generation 4 and compare.'
          : 'Each lap has 24 gates. The winner of each generation gets 19 seconds per track.';
  }

  function draw(force = false) {
    if (!ready) return;
    const stamp = Math.floor(clock * 30);
    if (!force && stamp === lastStamp) return;
    lastStamp = stamp;
    refs.time.value = String(clock);
    refs.timer.textContent = clock.toFixed(2) + ' s';
    const labels = boards[Number(engineer())];
    painters.forEach((paint, i) => {
      const f = paint(pair[i], clock);
      refs['course' + i].textContent = labels[i];
      refs['score' + i].textContent = f.checkpoints + (f.checkpoints === 1 ? ' gate' : ' gates') + (!f.alive ? ' · crash' : clock >= LENGTH ? ' · finished' : '');
      if (i && mode !== 'play') inspect(f);
    });
  }

  function pause() {
    playing = false;
    cancelAnimationFrame(raf);
    buttons.watch.textContent = ready && clock >= finish ? 'Replay' : 'Play';
  }

  function observe() {
    pause();
    observed.add(key());
    api.complete();
    feedback();
    draw(true);
  }

  function tick(now) {
    if (!playing) return;
    clock = Math.min(finish, clock + speed * Math.max(0, now - previous) / 1000);
    previous = now;
    if (clock >= finish) {
      observe();
      api.sound();
      return;
    }
    draw();
    raf = requestAnimationFrame(tick);
  }

  function watch() {
    if (playing) return pause();
    if (clock >= finish) { clock = 0; api.clearPick?.(); }
    playing = true;
    buttons.watch.textContent = 'Pause';
    previous = performance.now();
    feedback();
    raf = requestAnimationFrame(tick);
  }

  function layout() {
    [refs.title.textContent, refs.prompt.textContent] = headings[mode];
    refs.beams.hidden = !engineer();
    refs.inspect.hidden = mode === 'play';
    refs.science.hidden = mode === 'play';
    refs.math.hidden = !engineer();
    buttons.more.textContent = {play:'Inspect race →', discover:'Test a sensor →', engineer:'Sketch Sense →'}[mode];
    for (let n = 1; n <= 4; n++) pressed(buttons['gen' + n], gen === n);
    BEAMS.forEach((_, i) => pressed(buttons['beam' + i], beam === i));
    if (!ready) return;
    loadRuns();
    if (clock >= finish && observed.has(key())) api.complete();
    else api.clearPick?.();
    pause();
    feedback();
    draw(true);
  }

  function choose(e) {
    const action = e.target.closest('[data-race]')?.dataset.race;
    if (!action || !ready) return;
    if (action.startsWith('gen') || action.startsWith('beam')) {
      positions.set(key(), clock);
      if (action.startsWith('gen')) gen = Number(action.at(-1));
      else beam = Number(action.at(-1));
      clock = positions.get(key()) ?? 0;
      layout();
    } else if (action === 'watch') watch();
    else if (action === 'speed') {
      speed = speed === 2 ? .5 : speed === .5 ? 1 : 2;
      buttons.speed.textContent = speed + '×';
      buttons.speed.setAttribute('aria-label', 'Change playback speed, currently ' + speed + ' times');
    } else if (action === 'jump') {
      refs.time.value = Math.max(0, pair[1].seconds - .25);
      seek();
    } else if (action === 'yes' || action === 'no') {
      choices.set(gen, action === 'yes');
      watch();
      buttons.watch.focus({preventScroll:true});
    } else if (action === 'share' && observed.has(key())) {
      api.result({gen,gates:pair[1].last.checkpoints,alive:pair[1].last.alive,sensor:engineer()});
    } else if (action === 'save') {
      const guess = choices.get(gen);
      const note = !engineer() && guess !== undefined ? 'I predicted a ' + (guess ? 'finish' : 'crash') + ' on S-curves. ' : '';
      api.save(note + outcome());
    } else if (action === 'full') {
      api.full();
    } else if (action === 'more') {
      if (engineer()) api.next();
      else api.go(mode === 'play' ? 'discover' : 'engineer');
    }
  }

  function seek() {
    if (!ready) return;
    clock = Number(refs.time.value);
    if (clock >= finish - 1e-6) {
      clock = finish;
      observe();
    } else {
      api.clearPick?.();
      pause();
      feedback();
      draw(true);
    }
  }

  function skip(e) {
    if (!['ArrowRight', 'ArrowLeft'].includes(e.key) || !ready) return;
    e.preventDefault();
    refs.time.value = Math.max(0, Math.min(finish, clock + (e.key === 'ArrowRight' ? .25 : -.25)));
    seek();
  }

  root.addEventListener('click', choose);
  refs.time.addEventListener('input', seek);
  refs.time.addEventListener('keydown', skip);
  const training = train();
  function prepare() {
    const start = performance.now();
    while (!champions) {
      const step = training.next();
      if (step.done) champions = step.value;
      else if (performance.now() - start > 8) {
        work = requestAnimationFrame(prepare);
        return;
      }
    }
    ready = true;
    Object.values(buttons).forEach(b => b.disabled = false);
    refs.time.disabled = false;
    refs.pick.hidden = false;
    layout();
  }
  Object.values(buttons).forEach(b => b.disabled = true);
  refs.time.disabled = true;
  refs.pick.hidden = buttons.save.hidden = true;
  refs.status.textContent = 'Training four generations on your device…';
  layout();
  prepare();
  return {
    view(next) {
      positions.set(key(), clock);
      mode = next;
      clock = positions.get(key()) ?? 0;
      layout();
    },
    pause,
    destroy() {
      pause();
      cancelAnimationFrame(work);
      root.removeEventListener('click', choose);
      refs.time.removeEventListener('input', seek);
      refs.time.removeEventListener('keydown', skip);
      courses.clear();
    },
  };
}
