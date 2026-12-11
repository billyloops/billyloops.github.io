import { initArmLab } from './ik-lab.js';
import { initSwarmLab } from './swarm-lab.js';

export function initLab({motionAllowed, onVisibilityChange, playSound}) {
  const id = name => document.getElementById(name);
  const dialog=id('ikLab'), launcher=id('labToggle');
  function lazySimulation(name, load, readyText) {
    let sim, loading;
    return {
      activate() {
        if (sim) return sim.activate();
        if (loading) return;
        const panel = id(name + 'Panel'), hint = id(name + 'Hint');
        panel.setAttribute('aria-busy', 'true');
        hint.textContent = 'Loading the lab…';
        loading = load().then(create => {
          sim = create({motionAllowed, playSound});
          hint.textContent = readyText;
          // The visitor may have switched tabs or opened the palette during the import.
          if (running === name) sim.activate();
        }).catch(() => {
          loading = null;
          hint.textContent = 'The lab could not load. Refresh the page to try again.';
        }).finally(() => panel.removeAttribute('aria-busy'));
      },
      deactivate() { sim?.deactivate(); },
      updateMotion() { sim?.updateMotion(); }
    };
  }
  const modes={
    arm:{ tab:id('armTab'), panel:id('armPanel'), canvas:id('armCanvas'), title:'Robotic arm lab',
      help:'Move to aim. Click or tap to grab and drop.', sim:initArmLab({motionAllowed,playSound}) },
    swarm:{ tab:id('swarmTab'), panel:id('swarmPanel'), canvas:id('swarmCanvas'), title:'Swarm playground',
      help:'Watch each bot follow its neighbors and find a way around walls.', sim:initSwarmLab({motionAllowed,playSound}) },
    evolve: {
      tab: id('evolveTab'), panel: id('evolvePanel'), canvas: id('evolveCanvas'), title: 'LiDAR rover lab',
      help: 'Each rover gets five distance readings. The best drivers pass on their settings.',
      sim: lazySimulation('evolve', () => import('./evolve-lab.js').then(m => m.initEvolveLab), 'The amber rover leads this run.')
    },
    slam: {
      tab: id('slamTab'), panel: id('slamPanel'), canvas: id('slamCanvas'), title: 'LiDAR room map',
      help: 'Each scan reveals more floor. The rover heads for the edge of its map.',
      sim: lazySimulation('slam', () => import('./slam-lab.js').then(m => m.initSlamLab), 'Tap mapped floor to set a waypoint.')
    }
  };
  const order = Object.keys(modes);
  let selected='arm', running=null, covered=false, opener=launcher;

  function sync() {
    const next=dialog.open && !covered && !document.hidden ? selected : null;
    if (next===running) return;
    if (running) modes[running].sim.deactivate();
    running=next;
    if (running) modes[running].sim.activate();
  }
  function select(name, audible=true) {
    const changed=selected!==name;
    selected=name;
    for (const [key,m] of Object.entries(modes)) {
      m.panel.hidden=key!==name;
      m.tab.tabIndex=key===name ? 0 : -1;
      m.tab.setAttribute('aria-selected', String(key===name));
    }
    id('labTitle').textContent=modes[name].title;
    id('labHelp').textContent=modes[name].help;
    sync();
    if (changed && audible) playSound('tick');
  }

  function open(name=selected, trigger=launcher) {
    if (!dialog.open) {
      opener=trigger; select(name,false); dialog.showModal();
      launcher.setAttribute('aria-expanded','true');
      onVisibilityChange(); sync();
    } else select(name);
    modes[name].canvas.focus({preventScroll:true});
  }
  function close(restore=true) {
    if (!dialog.open) return;
    dialog.close(); sync(); modes.arm.sim.endSession();
    launcher.setAttribute('aria-expanded','false');
    onVisibilityChange();
    if (restore && opener?.isConnected) opener.focus({preventScroll:true});
  }

  launcher.addEventListener('click',()=>open());
  id('labClose').addEventListener('click',()=>close());
  dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
  for (const [name,m] of Object.entries(modes)) {
    m.tab.addEventListener('click',()=>select(name));
    m.tab.addEventListener('keydown',e=>{
      if (!['ArrowLeft','ArrowRight','Home','End'].includes(e.key)) return;
      e.preventDefault();
      const offset = e.key === 'ArrowLeft' ? -1 : 1;
      const adjacent = order[(order.indexOf(name) + offset + order.length) % order.length];
      const next = e.key === 'Home' ? order[0] : e.key === 'End' ? order.at(-1) : adjacent;
      select(next);
      modes[next].tab.focus();
    });
  }
  document.addEventListener('visibilitychange',sync);
  return {
    open,
    close,
    setCovered(value) {
      covered = value;
      sync();
    },
    updateMotion() {
      if (running) modes[running].sim.updateMotion();
    }
  };
}
