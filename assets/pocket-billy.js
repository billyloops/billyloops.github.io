// The static portrait is always available, including when playback is blocked.
export function createPocketBilly(still, clip) {
  const start = document.createElement('button');
  start.type = 'button';
  start.className = 'start-clip';
  start.hidden = true;
  start.textContent = 'Play animation';
  clip.after(start);
  start.onclick = () => {
    failed = false;
    clip.muted = true;
    if (!clip.hasAttribute('src')) clip.src = clip.dataset.src;
    else if (clip.error) clip.load();
    active = true;
    clip.play().catch(fallback);
  };
  let active = false;
  let failed = false;
  let generation = 0;
  function showFrame(show) {
    still.classList.toggle('on-film', show);
    clip.classList.toggle('on-film', show);
  }
  function fallback() {
    start.textContent = "Retry animation";
    start.hidden = false;
    failed = true;
    showFrame(false);
  }
  clip.addEventListener('error', fallback);
  clip.addEventListener('playing', () => {
    if (active && !failed && !clip.paused) { start.hidden = true; showFrame(true); }
  });
  return function sync(visible, motion) {
    still.classList.toggle('shimmer', motion && visible);
    if (visible && motion && (failed || navigator.connection?.saveData)) start.hidden = false;
    else if (!motion || !visible) start.hidden = true;
    const next = visible && motion && !failed && !navigator.connection?.saveData;
    if (!motion || failed) showFrame(false);
    if (active === next) return;
    active = next;
    const ticket = ++generation;
    if (!active) {
      clip.pause();
      return;
    }
    clip.muted = true;
    if (!clip.hasAttribute('src')) clip.src = clip.dataset.src;
    clip.play().catch(() => {
      if (ticket === generation) { showFrame(false); start.hidden = false; }
    });
  };
}
