import { MUTATION_RATE } from './evolve-nn.js';
import { EvolveWorld, POPULATION, STEP } from './evolve-sim.js';
import { HEIGHT, WIDTH } from './evolve-track.js';
import { EvolveView } from './evolve-view.js';

export function initEvolveLab({motionAllowed, playSound}) {
  const id = name => document.getElementById(name);
  const canvas = id('evolveCanvas'), network = id('evolveNetwork'), track = id('evolveTrack');
  const obstacles = id('evolveObstacles'), manual = id('evolveStep'), hint = id('evolveHint');
  const speeds = [...id('evolveSpeeds').querySelectorAll('button')];
  const gen = id('evolveGen'), alive = id('evolveAlive'), best = id('evolveBest'), fpsText = id('evolveFps');
  const steer = id('evolveSteer'), throttle = id('evolveThrottle'), baseline = id('evolveBaseline');
  const world = new EvolveWorld();
  const view = new EvolveView(canvas, network);
  const observer = new ResizeObserver(resize);
  let active = false, editing = false, speed = 1, pointer = null, cursor = null, resolution;
  let frame = 0, previous = 0, carry = 0, frames = 0, interval = 0, fps = 0, hudAt = 0;

  let firstPartial = false, mixedTrack = false;
  const repeat = document.createElement('button');
  repeat.id = 'evolveRepeat';
  repeat.type = 'button';
  repeat.textContent = 'Retry Gen';
  repeat.title = 'Run these same rovers again with the current pylons';
  id('evolveNext').after(repeat);
  repeat.addEventListener('click', () => {
    const score = Math.floor(world.generationBest);
    world.start(world.rovers.map(rover => rover.genes));
    carry = 0;
    hint.textContent = 'Same rovers · previous attempt reached ' + score + ' checkpoints.';
    paint();
    telemetry();
  });

  id('evolveMutation').textContent = Math.round(MUTATION_RATE * 100) + '%';
  function telemetry() {
    gen.textContent = world.generation;
    alive.textContent = world.alive + ' / ' + POPULATION;
    const gates = world.circuit.gates.length;
    best.textContent = Math.floor(world.record / gates) + ' / ' + String(world.record % gates).padStart(2, '0');
    fpsText.textContent = fps ? Math.round(fps) : '—';
    const comparison = world.firstScore === null ? gates + ' checkpoints per lap' :
      'Gen 1' + (firstPartial ? ' (cut short)' : ' best') + ' · ' + Math.floor(world.firstScore) + ' checkpoints';
    baseline.textContent = mixedTrack ? 'Pylons edited · scores span layouts' : comparison;

    const turn = Math.round(world.leader.outputs[0] * 100), drive = Math.round(world.leader.outputs[1] * 100);
    steer.value = (turn > 0 ? '+' : '') + turn + '%';
    throttle.value = drive + '%';
    steer.parentElement.style.setProperty('--level', Math.abs(turn) + '%');
    steer.parentElement.classList.toggle('turn-left', turn < 0);
    throttle.parentElement.style.setProperty('--level', drive + '%');
  }

  function controls() {
    obstacles.setAttribute('aria-pressed', String(editing));
    canvas.classList.toggle('placing-pylons', editing);
    for (const button of speeds) {
      button.setAttribute('aria-pressed', String(Number(button.dataset.speed) === speed));
      button.disabled = !motionAllowed();
    }
    manual.hidden = motionAllowed();
  }

  function paint() {
    if (active) view.draw(world, editing ? cursor : null);
  }

  function advance(steps) {
    const events = world.recordEvents;
    const generation = world.generation;
    for (let i = 0; i < steps; i++) world.step();
    if (generation !== world.generation && !editing) {
      hint.textContent = 'Gen ' + generation + ' finished · ' + Math.floor(world.lastScore) + ' checkpoints.';
    }
    if (world.recordEvents > events) playSound('record');
  }

  function animate(time) {
    frame = 0;
    if (!active || document.hidden || !motionAllowed()) return;
    if (previous) {
      const delta = (time - previous) / 1000;
      carry += Math.min(0.05, delta) * speed;
      const steps = Math.floor(carry / STEP);
      advance(steps);
      carry -= steps * STEP;
      frames++;
      interval += delta;
      if (interval >= 0.4) {
        fps = frames / interval;
        frames = interval = 0;
      }
    }
    previous = time;
    paint();
    if (time - hudAt >= 100) {
      telemetry();
      hudAt = time;
    }
    frame = requestAnimationFrame(animate);
  }

  function stop() {
    cancelAnimationFrame(frame);
    frame = previous = carry = frames = interval = fps = 0;
  }

  function resize() {
    if (!active) return;
    view.resize();
    paint();
  }

  function watchDensity() {
    resolution?.removeEventListener('change', watchDensity);
    resolution = matchMedia('(resolution: ' + devicePixelRatio + 'dppx)');
    resolution.addEventListener('change', watchDensity);
    resize();
  }

  function updateMotion() {
    stop();
    controls();
    if (!active) return;
    paint();
    telemetry();
    if (motionAllowed() && !document.hidden) frame = requestAnimationFrame(animate);
  }

  function activate() {
    active = true;
    observer.observe(canvas);
    observer.observe(network);
    watchDensity();
    updateMotion();
  }

  function cancelPointer() {
    const id = pointer?.id;
    pointer = cursor = null;
    if (id != null && canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
  }

  function deactivate() {
    active = false;
    stop();
    cancelPointer();
    observer.disconnect();
    resolution?.removeEventListener('change', watchDensity);
  }

  function reset() {
    cancelPointer();
    world.reset(track.value);
    firstPartial = mixedTrack = false;
    editing = false;
    speed = 1;
    hint.textContent = 'Fresh rovers on ' + track.value + '.';
    updateMotion();
  }

  for (const button of speeds) {
    button.addEventListener('click', () => {
      speed = Number(button.dataset.speed);
      controls();
    });
  }
  track.addEventListener('change', reset);
  id('evolveReset').addEventListener('click', reset);
  id('evolveNext').addEventListener('click', () => {
    const generation = world.generation;
    const partial = world.alive > 0;
    if (generation === 1) firstPartial = partial;
    const elapsed = world.elapsed.toFixed(1);
    world.nextGeneration();
    hint.textContent = 'Gen ' + generation + (partial ? ' cut short at ' + elapsed + 's' : ' finished') +
      ' · ' + Math.floor(world.lastScore) + ' checkpoints.';
    carry = 0;
    paint();
    telemetry();
  });
  manual.addEventListener('click', () => {
    if (!active || motionAllowed()) return;
    advance(12);
    paint();
    telemetry();
  });
  obstacles.addEventListener('click', () => {
    cancelPointer();
    editing = !editing;
    controls();
    hint.textContent = editing ? 'Tap to place or remove a pylon. Drag one to move it.' : 'The amber rover leads this run.';
    paint();
  });

  function editPylon(p, index, remove) {
    const circuit = world.circuit;
    if (remove) {
      circuit.removePylon(index);
      mixedTrack ||= world.tick > 0 || world.generation > 1;
      hint.textContent = 'Pylon removed.';
    } else if (circuit.placePylon(p.x, p.y, index)) {
      mixedTrack ||= world.tick > 0 || world.generation > 1;
      hint.textContent = index < 0 ? 'Pylon placed.' : 'Pylon moved.';
    } else {
      hint.textContent = circuit.pylons.length >= 16 && index < 0 ?
        'Tap an existing pylon to remove it first.' : 'Choose open track away from the starting line.';
    }
    world.refreshSensors();
    paint();
    telemetry();
  }

  canvas.addEventListener('pointerdown', e => {
    if (!active || !editing || !e.isPrimary || e.button !== 0) return;
    canvas.focus({preventScroll: true});
    const p = view.point(e);
    pointer = {id: e.pointerId, x: e.clientX, y: e.clientY, index: world.circuit.pylonAt(p.x, p.y), moved: false};
    cursor = p;
    canvas.setPointerCapture(e.pointerId);
    paint();
  });
  canvas.addEventListener('pointermove', e => {
    if (!pointer || e.pointerId !== pointer.id) return;
    cursor = view.point(e);
    if (Math.hypot(e.clientX - pointer.x, e.clientY - pointer.y) > 4) pointer.moved = true;
    if (!frame) paint();
  });
  canvas.addEventListener('pointerup', e => {
    if (!pointer || e.pointerId !== pointer.id) return;
    const p = view.point(e), index = pointer.index;
    const moved = pointer.moved || Math.hypot(e.clientX - pointer.x, e.clientY - pointer.y) > 4;
    cancelPointer();
    editPylon(p, index, index >= 0 && !moved);
  });
  function pointerLost(e) {
    if (e.pointerId !== pointer?.id) return;
    cancelPointer();
    paint();
  }
  canvas.addEventListener('pointercancel', pointerLost);
  canvas.addEventListener('lostpointercapture', pointerLost);
  const arrows = {ArrowLeft: [-1,0], ArrowRight: [1,0], ArrowUp: [0,-1], ArrowDown: [0,1]};
  canvas.addEventListener('keydown', e => {
    if (!active || !editing || !(e.key in arrows || e.key === 'Enter')) return;
    e.preventDefault();
    cursor ??= {...world.circuit.gates[2]};
    if (e.key === 'Enter') {
      if (e.repeat) return;
      const index = world.circuit.pylonAt(cursor.x, cursor.y);
      editPylon(cursor, index, index >= 0);
    } else {
      const [dx, dy] = arrows[e.key], n = e.shiftKey ? 24 : 6;
      cursor.x = Math.max(0, Math.min(WIDTH, cursor.x + (view.rotated ? dy : dx) * n));
      cursor.y = Math.max(0, Math.min(HEIGHT, cursor.y + (view.rotated ? -dx : dy) * n));
      paint();
    }
  });

  return {activate, deactivate, updateMotion};
}
