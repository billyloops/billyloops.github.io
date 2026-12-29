import { ArmWorld, BASE_Y, LINKS, CUBE, GRIP_OFFSET, clamp, distance } from './ik-arm.js';
import { ArmView } from './ik-view.js';

export function initArmLab({ motionAllowed, playSound }) {
  const byId = id => document.getElementById(id);
  const canvas = byId('armCanvas');
  let active = false;
  const obstacles = byId('labObstacles'), demo = byId('labDemo'), hint = byId('labHint');
  const joints = [1,2,3,4].map(i => byId('labJ' + i));
  const tip = byId('labTip'), claw = byId('labClaw'), reach = byId('labReach');
  const world = new ArmWorld();
  let view, frame = 0, previous = 0, carryTime = 0;
  let lastHUD = 0, lastServo = 0, lastHeld = null, lastDemo = false;
  let placing = false, pointer = null, dropAt = null, selectedCube = -1;
  const timestep = 1 / 120;

  function controls() {
    obstacles.setAttribute('aria-pressed', String(placing));
    demo.setAttribute('aria-pressed', String(!!world.demo));
    demo.disabled = !motionAllowed();
    const text = world.message || (placing ? 'Tap a spot or press Enter to add or remove a bumper.' :
      demo.disabled ? 'Auto Demo pauses with reduced motion.' : '');
    if (hint.textContent !== text) hint.textContent = text;
  }

  function telemetry() {
    world.angles.forEach((angle, i) => { joints[i].textContent = Math.round(angle * 180 / Math.PI) + '°'; });
    tip.textContent = '(' + Math.round(world.tip.x) + ', ' + Math.round(world.tip.y) + ')';
    claw.textContent = world.locked ? 'LOCKED' : 'OPEN';
    reach.textContent = world.inRange ? 'IN RANGE' : 'MAX REACH';
  }

  function events(time) {
    if (world.held && lastHeld !== world.held) playSound('latch', 0);
    if (!world.demo && lastHeld !== world.held && !world.message.startsWith('Stack complete')) {
      world.message = world.held ? 'Carrying cube ' + (world.held.id + 1) + '.' : 'Cube released.';
      controls();
    }
    if (lastDemo !== !!world.demo) controls();
    lastHeld = world.held;
    lastDemo = !!world.demo;
    if (motionAllowed() && world.speed > .45 && time - lastServo > 160) {
      playSound('servo', world.speed);
      lastServo = time;
    }
  }

  function advance(dt, direct) {
    world.step(dt, direct);
    if (dropAt && world.held && distance(world.tip, dropAt) < 8) {
      world.toggleGrip();
      dropAt = null;
    }
  }

  function stop() {
    cancelAnimationFrame(frame);
    frame = previous = carryTime = 0;
  }

  function animate(time) {
    frame = 0;
    if (!active || document.hidden || !motionAllowed()) return;
    carryTime += previous ? Math.min((time - previous) / 1000, .05) : timestep;
    previous = time;
    while (carryTime >= timestep) { advance(timestep, false); carryTime -= timestep; }
    events(time);
    paint();
    if (time - lastHUD >= 75) { telemetry(); lastHUD = time; }
    const moving = world.demo || world.speed > .008 ||
      world.cubes.some(c => c !== world.held && (Math.abs(c.vy) > .1 || Math.abs(c.vx) > .1));
    if (moving) frame = requestAnimationFrame(animate);
    else { previous = carryTime = 0; telemetry(); }
  }

  function paint() {
    view.draw(world, placing);
    if (world.demo || !view.scale) return;
    const ctx = view.ctx;
    ctx.save();
    if (!world.inRange && !placing) {
      view.transform(ctx);
      ctx.beginPath();
      ctx.arc(0, BASE_Y, LINKS.reduce((a,b) => a+b, 0), 0, Math.PI);
      ctx.lineWidth = 2 / view.scale;
      ctx.strokeStyle = '#ffc378';
      ctx.stroke();
    }
    const action = placing ? 'Tap · bumper' : world.held ? 'Tap · release' :
      world.locked ? 'Tap · open' : world.inRange ? 'Tap · grip' : 'Out of reach';
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.font = 'bold 12px sans-serif';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    const half = ctx.measureText(action).width / 2 + 9;
    const point = placing ? world.target : world.tip;
    const x = clamp(view.width / 2 + point.x * view.scale, half + 4, view.width - half - 4);
    const y = view.floor - point.y * view.scale;
    const labelY = y > 54 ? y - 38 : y + 38;
    ctx.fillStyle = '#11151deb';
    ctx.fillRect(x-half, labelY-11, 2*half, 22);
    ctx.fillStyle = world.held && !placing ? '#99ffe0' : '#ffd89f';
    ctx.fillText(action, x, labelY);
    ctx.restore();
  }

  function refresh() {
    if (!active || document.hidden || !view) return;
    if (motionAllowed()) {
      if (!frame) frame = requestAnimationFrame(animate);
    } else {
      // Direct manipulation stays usable while decorative motion and demos are paused.
      advance(timestep, true);
      for (let i = 0; i < 170; i++) world.fall(timestep);
      events(performance.now());
      paint();
      telemetry();
    }
  }

  function size() {
    if (!active || !view) return;
    view.resize();
    paint();
    refresh();
  }
  const observer = new ResizeObserver(size);
  let resolution;
  function watchResolution() {
    if (resolution) resolution.removeEventListener('change', watchResolution);
    resolution = window.matchMedia('(resolution: ' + window.devicePixelRatio + 'dppx)');
    resolution.addEventListener('change', watchResolution);
    size();
  }

  function updateMotion() {
    if (!motionAllowed() && world.demo) { world.demo = null; world.message = ''; }
    stop(); controls(); refresh();
  }

  function activate() {
    active = true;
    view ??= new ArmView(canvas);
    observer.observe(canvas);
    watchResolution();
    updateMotion(); telemetry();
  }
  function deactivate() {
    active = false;
    stop();
    observer.disconnect();
    resolution?.removeEventListener('change', watchResolution);
    if (pointer && canvas.hasPointerCapture(pointer.id)) canvas.releasePointerCapture(pointer.id);
    pointer = dropAt = null;
  }
  function endSession() {
    world.demo = null;
    world.message = '';
    placing = false;
  }

  function manual() {
    world.demo = null;
    world.message = '';
    dropAt = null;
    controls();
  }

  function aim(point, snap) {
    const cube = snap && !world.locked ? world.cubeAt(point) : null;
    world.aim(cube ? cube.x : point.x, cube ? cube.y + GRIP_OFFSET : point.y);
    refresh();
    return cube;
  }

  function grip(cube, deferDrop) {
    if (deferDrop && world.held && distance(world.tip, world.target) > 12) {
      dropAt = { ...world.target };
      world.message = 'Moving to the drop point.';
    } else {
      world.toggleGrip(cube);
      world.message = world.pending ? 'Moving to the cube.' :
        world.locked ? 'Empty grip. Tap to reopen, then tap a cube or use C and Space.' : '';
    }
    controls(); refresh();
  }
  function bumper(point) {
    world.message = world.toggleBumper(point.x, point.y);
    controls(); refresh();
  }

  canvas.addEventListener('pointerdown', e => {
    if (e.button !== 0 || !e.isPrimary) return;
    manual();
    canvas.focus({ preventScroll: true });
    canvas.setPointerCapture(e.pointerId);
    pointer = { id: e.pointerId, x: e.clientX, y: e.clientY, dragged: false };
    aim(view.toWorld(e.clientX, e.clientY), !placing);
  });
  canvas.addEventListener('pointermove', e => {
    if (!e.isPrimary || world.demo || (!pointer && e.pointerType !== 'mouse')) return;
    if (pointer && Math.hypot(e.clientX-pointer.x, e.clientY-pointer.y) > 7) pointer.dragged = true;
    if (dropAt && pointer) dropAt = null;
    aim(view.toWorld(e.clientX,e.clientY), !placing);
  });
  canvas.addEventListener('pointerup', e => {
    if (!pointer || e.pointerId !== pointer.id) return;
    const tap = !pointer.dragged;
    pointer = null;
    if (!tap) return;
    const p = view.toWorld(e.clientX,e.clientY);
    if (placing) bumper(p);
    else grip(aim(p, true), e.pointerType !== 'mouse');
  });
  canvas.addEventListener('pointercancel', () => { pointer = null; });
  canvas.addEventListener('contextmenu', e => {
    e.preventDefault(); manual(); bumper(view.toWorld(e.clientX,e.clientY));
  });
  canvas.addEventListener('keydown', e => {
    const directions = { ArrowLeft: [-1,0], ArrowRight: [1,0], ArrowUp: [0,1], ArrowDown: [0,-1] };
    if (directions[e.key]) {
      e.preventDefault(); manual();
      const [x,y] = directions[e.key], step = e.shiftKey ? 25 : 6;
      aim({ x: clamp(world.target.x + step*x, -view.width/(2*view.scale), view.width/(2*view.scale)),
        y: clamp(world.target.y + step*y, 0, view.floor/view.scale) }, false);
    } else if (e.code === 'KeyC' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault(); manual();
      const cubes = world.cubes.filter(cube => cube !== world.held);
      selectedCube = (selectedCube + 1) % cubes.length;
      const cube = cubes[selectedCube];
      aim({ x: cube.x, y: cube.y + GRIP_OFFSET + (world.held ? CUBE : 0) }, false);
      world.message = 'Aiming at cube ' + (cube.id + 1) + '.';
      controls();
    } else if (e.code === 'Space' || (placing && e.key === 'Enter')) {
      e.preventDefault();
      if (e.repeat) return;
      manual();
      if (placing) bumper(world.target);
      else grip(world.cubeAt({ x: world.target.x, y: world.target.y - GRIP_OFFSET }), false);
    }
  });

  obstacles.addEventListener('click', () => {
    manual(); placing = !placing; controls(); refresh();
    canvas.focus({ preventScroll: true });
  });
  demo.addEventListener('click', () => {
    if (!motionAllowed()) return;
    placing = false; dropAt = null;
    if (world.demo) manual();
    else world.startDemo();
    controls(); refresh();
  });
  byId('labReset').addEventListener('click', () => {
    world.reset(); placing = false; dropAt = pointer = lastHeld = null;
    lastDemo = false; selectedCube = -1;
    world.message = 'Playground reset.';
    controls(); telemetry(); refresh();
    canvas.focus({ preventScroll: true });
  });
  return { activate, deactivate, endSession, updateMotion };
}
