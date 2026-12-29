import { SwarmWorld, WALL_LIMIT, clamp } from './swarm-sim.js';
import { SwarmView } from './swarm-view.js';

export function initSwarmLab({ motionAllowed, playSound }) {
  const id=name=>document.getElementById(name);
  const canvas=id('swarmCanvas'), roam=id('swarmRoam'), step=id('swarmStep');
  const move=id('swarmMove'), draw=id('swarmDraw'), hint=id('swarmHint');
  const sliders=[...document.querySelectorAll('#swarmPanel input[type=range]')];
  const world=new SwarmWorld();
  let view, active=false, tool='goal', frame=0, last=0, hudAt=0, fps=0, frames=0, elapsed=0;
  let pointer=null, anchor=null, cursor=null, keyboard=false, extended=false, resolution;
  const observer=new ResizeObserver(resize);

  // Snapshot one stroke (or a clear), independent of pointer event frequency and resizing.
  const edits = [];
  const undo = document.createElement('button');
  undo.id = 'swarmUndo';
  undo.type = 'button';
  undo.textContent = 'Undo';
  undo.title = 'Undo a wall edit (Ctrl or ⌘ + Z)';
  undo.disabled = true;
  id('swarmClear').after(undo);
  function remember(walls) {
    edits.push({walls, width:world.width, height:world.height});
    if (edits.length > 24) edits.shift();
    undo.disabled = false;
  }
  function undoEdit() {
    if (pointer || !edits.length) return;
    const prior = edits.pop();
    const sx = world.width / prior.width, sy = world.height / prior.height;
    world.clearWalls();
    for (const {ax,ay,bx,by} of prior.walls) {
      world.addWall({x:ax*sx,y:ay*sy}, {x:bx*sx,y:by*sy});
    }
    anchor = cursor = null;
    undo.disabled = !edits.length;
    hint.textContent = 'Wall edit undone. Bot positions kept.';
    paint();
    telemetry();
  }
  undo.addEventListener('click', undoEdit);

  function telemetry() {
    const r=world.readings();
    id('swarmAgents').textContent=world.bots.length;
    id('swarmWallCount').textContent=world.walls.length;
    id('swarmSpeed').textContent=r.speed+' u/s';
    id('swarmNear').textContent=r.near;
    id('swarmFps').textContent=fps ? Math.round(fps) : '—';
  }
  function controls() {
    move.setAttribute('aria-pressed',String(tool==='goal'));
    draw.setAttribute('aria-pressed',String(tool==='walls'));
    roam.setAttribute('aria-pressed',String(world.roam));
    roam.disabled=!motionAllowed();
    step.hidden=motionAllowed();
    canvas.classList.toggle('drawing-walls',tool==='walls');
  }
  function paint() {
    if (!active || !view) return;
    const pos=cursor || anchor;
    view.draw(world,pos && (anchor || keyboard) ? {...pos,start:anchor} : null);
  }
  function animate(t) {
    frame=0;
    if (!active || document.hidden || !motionAllowed()) return;
    if (last) {
      const delta=(t-last)/1000;
      if (delta>0) {
        frames++; elapsed+=delta;
        if (elapsed>=.35) { fps=frames/elapsed; frames=elapsed=0; }
        const dt=Math.min(delta,.05), steps=Math.ceil(dt*90);
        for (let i=0;i<steps;i++) world.step(dt/steps);
      }
    }
    last=t;
    paint();
    if (t-hudAt>225) { telemetry(); hudAt=t; }
    frame=requestAnimationFrame(animate);
  }
  function stop() {
    cancelAnimationFrame(frame); frame=last=fps=frames=elapsed=0;
  }
  function resize() {
    if (!active || !view) return;
    view.resize(world); paint();
  }
  function watchDpr() {
    resolution?.removeEventListener('change',watchDpr);
    resolution=matchMedia('(resolution: '+devicePixelRatio+'dppx)');
    resolution.addEventListener('change',watchDpr); resize();
  }
  function updateMotion() {
    stop();
    if (!motionAllowed()) { world.roam=false; world.leg=null; }
    controls();
    if (active) { paint(); telemetry(); if (motionAllowed() && !document.hidden) frame=requestAnimationFrame(animate); }
  }
  function activate() {
    active=true;
    view ??= new SwarmView(canvas);
    observer.observe(canvas);
    watchDpr(); updateMotion();
  }
  function deactivate() {
    active=false; stop(); observer.disconnect(); resolution?.removeEventListener('change',watchDpr);
    if (pointer && canvas.hasPointerCapture(pointer.id)) canvas.releasePointerCapture(pointer.id);
    pointer=anchor=cursor=null; keyboard=false;
  }

  function selectTool(name) {
    tool=name; anchor=cursor=null; keyboard=false;
    hint.textContent=name==='walls' ? 'Drag a wall, or tap its two ends.' : 'Tap or drag to move the beacon.';
    controls(); paint();
  }
  function place(p, tick) {
    if (world.roam) {
      world.roam = false;
      controls();
      hint.textContent = 'Tap or drag to move the beacon.';
    }
    world.setGoal(p.x, p.y);
    if (tick) playSound('tick');
    if (!frame) { paint(); telemetry(); }
  }
  function segment(a,b,extend) {
    const prior = extend ? null : world.walls.slice();
    if (world.addWall(a,b,extend)) {
      if (prior) remember(prior);
      telemetry(); paint(); return true;
    }
    if (world.walls.length>=WALL_LIMIT) hint.textContent='Wall limit reached. Clear walls to start a new sketch.';
    return false;
  }

  move.addEventListener('click',()=>selectTool('goal'));
  draw.addEventListener('click',()=>selectTool('walls'));
  roam.addEventListener('click',()=>{
    if (!motionAllowed()) return;
    world.roam=!world.roam; world.leg=null; anchor=cursor=null;
    controls(); playSound('tick'); hint.textContent=world.roam ? 'The beacon is finding open paths.' : 'Auto Roam paused.';
  });
  id('swarmClear').addEventListener('click',()=>{
    if (world.walls.length) remember(world.walls.slice());
    world.clearWalls(); anchor=cursor=null; hint.textContent='Walls cleared.'; paint(); telemetry();
  });
  function showWeight(input) {
    input.value=Math.round(world.weights[input.dataset.weight]*100);
    input.nextElementSibling.value=input.value+'%';
  }
  for (const input of sliders) {
    showWeight(input);
    input.addEventListener('input',()=>{ world.weights[input.dataset.weight]=Number(input.value)/100; showWeight(input); });
  }
  id('swarmReset').addEventListener('click',()=>{
    edits.length=0; undo.disabled=true;
    world.reset(); pointer=null; selectTool('goal'); sliders.forEach(showWeight);
    hint.textContent='Starting layout restored.'; paint(); telemetry();
  });
  step.addEventListener('click',()=>{
    if (!active || motionAllowed()) return;
    for (let i=0;i<12;i++) world.step(1/120);
    paint(); telemetry();
  });
  canvas.addEventListener('pointerdown',e=>{
    if (!active || !e.isPrimary || e.button!==0) return;
    canvas.focus({preventScroll:true}); canvas.setPointerCapture(e.pointerId);
    cursor=view.point(e,world); keyboard=false;
    pointer={id:e.pointerId,down:cursor,last:anchor || cursor,dragged:false}; extended=false;
    if (tool==='goal') place(cursor,true);
  });
  canvas.addEventListener('pointermove',e=>{
    if (!active || !e.isPrimary) return;
    if (!pointer && (!anchor || e.pointerType!=='mouse')) return;
    cursor=view.point(e,world);
    if (!pointer) { paint(); return; }
    if (e.pointerId!==pointer.id) return;
    if (tool==='goal') { place(cursor,false); return; }
    if (Math.hypot(cursor.x-pointer.down.x,cursor.y-pointer.down.y)>5) pointer.dragged=true;
    if (pointer.dragged && Math.hypot(cursor.x-pointer.last.x,cursor.y-pointer.last.y)>=10) {
      if (segment(pointer.last,cursor,extended)) extended=true;
      pointer.last=cursor; anchor=cursor;
    }
    paint();
  });
  canvas.addEventListener('pointerup',e=>{
    if (!pointer || pointer.id!==e.pointerId) return;
    cursor=view.point(e,world);
    if (tool==='walls') {
      if (pointer.dragged || anchor) {
        segment(pointer.last, cursor, extended);
        anchor = null;
        if (world.walls.length < WALL_LIMIT) hint.textContent = 'Drag a wall, or tap its two ends.';
      } else { anchor=cursor; hint.textContent='Tap the other end of the wall.'; }
    }
    pointer=null; paint();
  });
  canvas.addEventListener('pointercancel',()=>{pointer=anchor=cursor=null;paint();});
  canvas.addEventListener('keydown',e=>{
    if (!active) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase()==='z' && !e.shiftKey) {
      e.preventDefault();
      undoEdit();
      return;
    }
    const directions={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
    if (directions[e.key]) {
      e.preventDefault(); keyboard=true;
      const [dx,dy]=directions[e.key], n=e.shiftKey?38:12;
      const p=cursor || world.goal;
      cursor={x:clamp(p.x+dx*n,8,world.width-8),y:clamp(p.y+dy*n,8,world.height-8)};
      if (tool==='goal') place(cursor,!e.repeat); else paint();
    } else if (e.key==='Enter' && tool==='walls') {
      e.preventDefault(); keyboard=true; cursor ??= {...world.goal};
      if (anchor) { segment(anchor,cursor,false); anchor=null; } else anchor={...cursor};
      paint();
    }
  });
  return {activate,deactivate,updateMotion};
}
