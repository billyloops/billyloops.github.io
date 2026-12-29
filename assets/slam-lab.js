import { COLS, ROWS, SIZE, RAYS, FREE, WALL, cellAt, center } from './slam-grid.js';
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

  // Pin the planner's known route, never the hidden room. The robot still needs
  // a fresh scan before it can detect a wall placed across this line.
  let pinned = null;
  const pin = document.createElement('button');
  pin.id = 'slamPin';
  pin.type = 'button';
  pin.textContent = 'Pin path';
  pin.setAttribute('aria-pressed', 'false');
  id('slamReset').before(pin);
  pin.addEventListener('click', () => {
    if (!pinned && !world.path.length) {
      feedback('Choose a waypoint or turn on Auto Explore to pin a path.');
      return;
    }
    pinned = pinned ? null : [{...world.pose}, ...world.path.map(center)];
    pin.setAttribute('aria-pressed', String(!!pinned));
    pin.textContent = pinned ? 'Unpin path' : 'Pin path';
    feedback(pinned ? 'Pink dashes mark the plan. Add a wall and watch the gold route after a scan.' : world.message);
    paint();
  });

  function paint() {
    if (!active) return;
    view.draw(world,peek,cursor);
    if (!pinned || !view.scale) return;
    const ctx = view.ctx;
    ctx.save();
    view.transform(ctx);
    ctx.strokeStyle = '#ff9baad9';
    ctx.lineWidth = Math.max(0.12,1.3/view.scale);
    ctx.setLineDash([0.33,0.25]);
    ctx.beginPath();
    ctx.moveTo(pinned[0].x, pinned[0].y);
    for (let i=1; i<pinned.length; i++) ctx.lineTo(pinned[i].x,pinned[i].y);
    ctx.stroke();
    ctx.restore();
  }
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
    pinned = null;
    pin.textContent = 'Pin path';
    pin.setAttribute('aria-pressed', 'false');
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
    const cell = world.map.cells[target];
    if (cell !== FREE) {
      feedback(cell === WALL ? 'Mapped wall. Choose open floor.' :
        'Unscanned. Drive to nearby mapped floor to see what’s there.');
      return;
    }
    feedback(world.navigate(target));
    controls(); paint(); telemetry();
  }
  function edit(target, erase) {
    if (world.editWall(target, erase)) {
      feedback((erase ? 'Wall erased.' : 'Wall placed.') + ' The robot learns changes by scanning.');
    }
  }
  function stroke(start, end, erase) {
    const a = center(start), b = center(end), dx = b.x-a.x, dy = b.y-a.y;
    const length = Math.max(Math.abs(dx), Math.abs(dy),1);
    for (let i = 0; i <= length; i++) edit(cellAt(a.x+i/length*dx,a.y+i/length*dy),erase);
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
      edit(target,pointer.erase);
      if (!frame) paint();
    }
  });
  canvas.addEventListener('pointermove', e => {
    if (!editing || !pointer || e.pointerId !== pointer.id) return;
    const target = view.cell(e);
    if (target >= 0 && target !== pointer.last) {
      if (pointer.last >= 0) stroke(pointer.last,target,pointer.erase);
      else edit(target,pointer.erase);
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
      if (editing) { edit(cursor,Boolean(world.room.added[cursor])); paint(); }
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
