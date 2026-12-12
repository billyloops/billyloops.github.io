// The static portrait is always available, including when playback is blocked.
export function createPocketBilly(still, clip) {
  let active = false;
  let failed = false;
  let generation = 0;
  function showFrame(show) {
    still.classList.toggle('on-film', show);
    clip.classList.toggle('on-film', show);
  }
  function fallback() {
    failed = true;
    showFrame(false);
  }
  clip.addEventListener('error', fallback);
  clip.addEventListener('playing', () => {
    if (active && !failed && !clip.paused) showFrame(true);
  });
  return function sync(visible, motion) {
    still.classList.toggle('shimmer', motion && visible);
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
      if (ticket === generation) showFrame(false);
    });
  };
}
