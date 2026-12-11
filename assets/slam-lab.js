import { COLS, ROWS, SIZE, RAYS, cellAt, center } from './slam-grid.js';
import { SlamWorld, STEP } from './slam-sim.js';
import { SlamView } from './slam-view.js';

export function initSlamLab({motionAllowed, playSound}) {
  const id = name => document.getElementById(name);
  const canvas = id('slamCanvas'), preset = id('slamPreset'), auto = id('slamAuto'), draw = id('slamDraw');
  const peekButton = id('slamPeek'), manual = id('slamStep'), note = id('slamHint');
  const mapped = id('slamMapped'), cells = id('slamCells'), frontiers = id('slamFrontiers');
  const pathSteps = id('slamPathSteps'), fpsText = id('slamFps'), progress = id('slamProgress');
  const speedButtons = [...id('slamSpeeds').querySelectorAll('button')];
  const world = new SlamWorld(), view = new SlamView(canvas);
  const observer = new ResizeObserver(resize);
  let active = false, editing = false, peek = false, speed = 1, pointer = null, cursor = -1;
  let frame = 0, prev = 0, carry = 0, elapsed = 0, frames = 0, fps = 0, hudAt = 0, resolution;
  let lastMessage = '';
  id('slamRays').textContent = RAYS;

  function feedback(message) {
    if (note.textContent !== message) note.textContent = message;
    lastMessage = world.message;
  }

  function telemetry() {
    const percent = Math.floor(world.map.known * 100 / SIZE);
    mapped.textContent = percent + '%';
    cells.textContent = world.map.known.toLocaleString('en-US') + ' / ' + SIZE.toLocaleString('en-US') + ' cells';
    progress.value = world.map.known;
    frontiers.textContent = world.map.frontiers;
    pathSteps.textContent = world.path.length;
    fpsText.textContent = fps ? Math.round(fps) : '—';
    if (world.message !== lastMessage) feedback(world.message);
  }

  function controls() {
    auto.setAttribute('aria-pressed', String(world.auto));
    draw.setAttribute('aria-pressed', String(editing));
    peekButton.setAttribute('aria-pressed', String(peek));
    canvas.classList.toggle('drawing', editing);
    for (const b of speedButtons) {
      b.setAttribute('aria-pressed', String(Number(b.dataset.speed) === speed));
      b.disabled = !motionAllowed();
    }
    manual.hidden = motionAllowed();
  }

  function paint() { if (active) view.draw(world,peek,cursor); }
  function advance(steps) {
    const before = world.chimes;
    for (let i = 0; i < steps; i++) world.step();
    if (world.chimes > before) playSound('chime');
  }
  function animate(t) {
    frame = 0;
    if (!active || !motionAllowed() || document.hidden) return;
    if (prev) {
      const dt = (t-prev)/1000;
      carry += Math.min(dt,0.05)*speed;
      const steps = Math.floor(carry / STEP);
      advance(steps);
      carry -= steps*STEP;
      frames++; elapsed += dt;
      if (elapsed >= 0.4) { fps = frames/elapsed; frames = elapsed = 0; }
    }
    prev = t;
    paint();
    if (t - hudAt > 135) { telemetry(); hudAt = t; }
    frame = requestAnimationFrame(animate);
  }
  function stop() {
    cancelAnimationFrame(frame);
    frame = prev = carry = elapsed = frames = fps = 0;
  }
  function resize() {
    if (!active) return;
    view.resize(); paint();
  }
  function watchDpr() {
    resolution?.removeEventListener('change',watchDpr);
    resolution = matchMedia('(resolution: ' + devicePixelRatio + 'dppx)');
    resolution.addEventListener('change',watchDpr);
    resize();
  }
  function updateMotion() {
    stop();
    controls();
    if (!active) return;
    paint(); telemetry();
    if (motionAllowed() && !document.hidden) frame = requestAnimationFrame(animate);
  }
  function activate() {
    active = true;
    observer.observe(canvas);
    watchDpr(); updateMotion();
  }
  function endPointer() {
    const held = pointer?.id;
    pointer = null;
    if (held != null && canvas.hasPointerCapture(held)) canvas.releasePointerCapture(held);
  }
  function deactivate() {
    active = false;
    stop(); endPointer(); cursor = -1;
    observer.disconnect(); resolution?.removeEventListener('change',watchDpr);
  }
  function reset() {
    endPointer(); cursor = -1;
    world.reset(preset.value);
    speed = 1; editing = peek = false;
    feedback(world.message);
    updateMotion();
  }

  preset.addEventListener('change', reset);
  id('slamReset').addEventListener('click', reset);
  auto.addEventListener('click', () => {
    world.setAuto(!world.auto);
    feedback(world.message); controls(); paint(); telemetry();
  });
  draw.addEventListener('click', () => {
    endPointer(); cursor = -1; editing = !editing;
    feedback(editing ? 'Drag to add walls. Start on a wall you drew to erase it.' : 'Tap mapped floor to set a waypoint.');
    controls(); paint();
  });
  peekButton.addEventListener('click', () => {
    peek = !peek;
    controls(); paint();
  });
  for (const b of speedButtons) {
    b.addEventListener('click', () => { speed = Number(b.dataset.speed); controls(); });
  }
  manual.addEventListener('click', () => {
    if (!active || motionAllowed()) return;
    advance(12); paint(); telemetry();
  });

  function navigate(target) {
    feedback(world.navigate(target));
    controls(); paint(); telemetry();
  }
  function stroke(start, end, erase) {
    const a = center(start), b = center(end), dx = b.x-a.x, dy = b.y-a.y;
    const length = Math.max(Math.abs(dx), Math.abs(dy),1);
    for (let i = 0; i <= length; i++) world.editWall(cellAt(a.x+i/length*dx,a.y+i/length*dy),erase);
  }
  canvas.addEventListener('pointerdown', e => {
    if (!active || !e.isPrimary || e.button !== 0) return;
    const target = view.cell(e);
    if (target < 0) return;
    canvas.focus({preventScroll:true});
    pointer = {id:e.pointerId,last:target,erase:Boolean(world.room.added[target]),x:e.clientX,y:e.clientY};
    canvas.setPointerCapture(e.pointerId);
    if (editing) {
      cursor = target;
      world.editWall(target,pointer.erase);
      if (!frame) paint();
    }
  });
  canvas.addEventListener('pointermove', e => {
    if (!editing || !pointer || e.pointerId !== pointer.id) return;
    const target = view.cell(e);
    if (target >= 0 && target !== pointer.last) {
      if (pointer.last >= 0) stroke(pointer.last,target,pointer.erase);
      else world.editWall(target,pointer.erase);
    }
    cursor = pointer.last = target;
    if (!frame) paint();
  });
  canvas.addEventListener('pointerup', e => {
    if (!pointer || e.pointerId !== pointer.id) return;
    const target = view.cell(e);
    if (editing && target >= 0 && pointer.last >= 0) stroke(pointer.last,target,pointer.erase);
    const tap = Math.hypot(e.clientX-pointer.x,e.clientY-pointer.y) <= 12;
    endPointer(); cursor = -1;
    if (!editing && tap && target >= 0) navigate(target);
    else paint();
  });
  function lost(e) {
    if (e.pointerId !== pointer?.id) return;
    endPointer(); cursor = -1; paint();
  }
  canvas.addEventListener('pointercancel',lost);
  canvas.addEventListener('lostpointercapture',lost);
  const arrows = {ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
  canvas.addEventListener('keydown', e => {
    if (!active || !(e.key in arrows || e.key === 'Enter')) return;
    e.preventDefault();
    if (cursor < 0) cursor = cellAt(world.pose.x,world.pose.y);
    if (e.key === 'Enter') {
      if (e.repeat) return;
      if (editing) { world.editWall(cursor,Boolean(world.room.added[cursor])); paint(); }
      else navigate(cursor);
    } else {
      const [dx,dy] = arrows[e.key], c = center(cursor), n = e.shiftKey ? 4 : 1;
      const x = Math.max(0, Math.min(COLS-1, Math.floor(c.x)+(view.rotated ? dy : dx)*n));
      const y = Math.max(0, Math.min(ROWS-1, Math.floor(c.y)+(view.rotated ? -dx : dy)*n));
      cursor = cellAt(x,y); paint();
    }
  });
  return {activate,deactivate,updateMotion};
}
