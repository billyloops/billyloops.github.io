// Pitches are MIDI notes. Each part is [note, delay in ms, tail in ms,
// level, initial pitch offset in semitones, stereo position, waveform].
// Keep frequent controls dry and short. Reserve longer intervals for transitions.
const cues = {
  tick: [[78,0,66,.078,-4], [90,0,33,.019,4]],
  key: [[74,0,75,.075,7,0,'triangle']],
  select: [[71,0,105,.09,-5], [83,12,70,.024]],
  open: [[62,0,150,.105,-5,-.18], [69,46,180,.08,-2,.18]],
  close: [[69,0,105,.08,2,.16], [62,34,130,.088,5,-.16]],
  on: [[71,0,95,.09,-7], [78,29,120,.065,-2]],
  off: [[69,0,90,.065,3], [64,24,96,.088,7]],
  back: [[74,0,106,.086,5,-.32], [69,26,90,.065,2,-.46]],
  next: [[69,0,106,.086,-5,.18], [74,26,90,.065,-2,.35]],
  reset: [[66,0,148,.098,12,0,'triangle'], [54,48,116,.1,7]],
  launch: [[50,0,230,.128,-7], [62,33,180,.087,-5,-.25,'triangle'], [69,85,260,.078,-2,.25]],
  run: [[57,0,164,.107,-12,0,'triangle'], [69,36,136,.08,-7]],
  save: [[74,0,190,.078,0,-.2], [78,55,210,.067], [81,114,290,.064,0,.2]],
  share: [[69,0,160,.091,0,-.28], [81,58,208,.061,-7,.28]],
  link: [[66,0,114,.084,-2], [78,24,170,.064,-5]],
  catch: [[57,0,168,.12,12], [81,25,90,.048,4,0,'triangle']],
  slide: [[69,0,91,.075,-3]],
  coin: [[83,0,120,.064], [88,55,200,.058]],
  spark: [[69,0,330,.042,2,-.3], [81,56,280,.033,-3,.3]],
  badge: [[69,0,223,.07], [74,74,238,.07], [78,142,320,.054], [86,212,380,.052]],
};
const missions = { hand:0, racing:2, sketch:4, walk:7, playground:9, duel:12, loophole:-5, sculptor:14, pixel:16, mountain:-3, compass:5, forger:11 };
const scale = [0, 2, 4, 7, 9];

export function parts(kind) {
  return cues[kind] || cues.tick;
}

export function cueFor(el) {
  const d = el.dataset;
  const mission = d.mission || d.launch;
  if (Object.hasOwn(missions, mission)) return ['launch', missions[mission]];
  const label = el.getAttribute('aria-label') || el.textContent.trim();
  const key = el.id || d.fx || d.walk || d.pg || d.race || d.sk || d.duel || d.card || d.cell || d.lab || d.rank || d.category || label;
  const offset = scale[Array.from(key).reduce((n, c) => n + c.charCodeAt(0), 0) % scale.length] - 4;
  if (el.type === 'range') {
    const low = Number(el.min || 0), high = Number(el.max || 100);
    return ['slide', Math.round(12 * (Number(el.value) - low) / (high - low || 1)) - 6];
  }
  if (el.matches('input[type=checkbox],input[type=radio]')) return [el.checked ? 'on' : 'off', offset];
  if (el.matches('textarea,input')) return ['key', offset];
  if (el.id === 'catchPalm') return ['catch'];
  if (el.matches('[data-dismiss],[data-close],.x,.q-close') || /close|dismiss|cancel/i.test(key) || /^close/i.test(label)) return ['close'];
  if (/reset|clear|undo|restart|restore|replay/i.test(key) || /^(reset|clear|undo|restart|replay)/i.test(label)) return ['reset', offset];
  if (/save|download|snapshot|export/i.test(key) || /^(save|download|export)/i.test(label)) return ['save', offset];
  if (/share|copy|missionLink|postX/i.test(key) || /^(copy|share|post on)/i.test(label)) return ['share', offset];
  if (/prev|back|left/i.test(key) || /^(previous|back)/i.test(label)) return ['back', offset];
  if (/next|advance|right|more|step/i.test(key) || /^(next|continue)/i.test(label)) return ['next', offset];
  if (el.matches('[data-lab],[aria-haspopup=dialog]') || /settings|pref|book|command|archive|cmdPill|labToggle|blQFull/i.test(key)) return ['open', offset];
  if (el.matches('a[href]')) return [el.hash && el.getAttribute('href').startsWith('#') ? 'open' : 'link', offset];
  if (el.matches('summary')) return [el.parentElement.open ? 'close' : 'open', offset];
  if (el.hasAttribute('aria-expanded')) return [el.getAttribute('aria-expanded') === 'true' ? 'close' : 'open', offset];
  if (el.matches('select,[role=tab],[role=option],[data-view],[data-pick],[data-shape],[data-rank],[data-category]')) return ['select', offset];
  if (el.hasAttribute('aria-pressed')) return [el.getAttribute('aria-pressed') === 'true' ? 'off' : 'on', offset];
  if (/run|generate|start|train|play|test/i.test(key)) return ['run', offset];
  return ['tick', offset];
}

// Capture covers controls created after startup, including dialogs and lab tools.
// A label forwards its click to the input. Only its committed change should sound.
const clickable = 'a[href],button,summary,[role=button],[role=tab],[role=option],textarea,input,' +
  '#llmCanvas,#armCanvas,#evolveCanvas,#swarmCanvas,#slamCanvas,canvas[data-net],.wa-stage canvas[tabindex]';
const committed = 'input[type=range],input[type=checkbox],input[type=radio],select';
function activate(el, play) {
  if (!el || el.matches(':disabled,[aria-disabled=true],#music,#effects,#soundToggle,#missionAudio,#alternateTrack,[data-mixer]') ||
      el.closest('[inert],[hidden]') || !el.getClientRects().length) return;
  play(...cueFor(el));
}

export function bindSounds(play) {
  document.addEventListener('click', event => {
    if (event.isTrusted && event.target.matches?.('dialog[open]')) {
      const dialog = event.target;
      setTimeout(() => { if (!dialog.open) play('close'); }, 0);
      return;
    }
    const el = event.target.closest?.(clickable);
    if (!el || el.matches(committed)) return;
    // Pulse converts taps to button.click() after checking for a swipe.
    if (!event.isTrusted && !el.closest('#pulseCover')) return;
    activate(el, play);
  }, true);
  document.addEventListener('change', event => {
    if (event.isTrusted && event.target.matches?.(committed)) activate(event.target, play);
  }, true);
  document.addEventListener('keydown', event => {
    if (event.isTrusted && event.key === 'Enter' && event.target.id === 'cmdSearch' && !event.repeat) {
      activate(document.getElementById(event.target.getAttribute('aria-activedescendant')), play);
    }
  }, true);
  document.addEventListener('cancel', event => {
    if (event.isTrusted && event.target.matches?.('dialog')) play('close');
  }, true);
}
