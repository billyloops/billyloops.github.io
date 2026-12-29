// The board is a silent excerpt. The complete captioned teaser is opt-in.
export function initFeaturedGame(motionAllowed) {
  const watch = document.getElementById('bot-watch');
  const dialog = document.getElementById('bot-trailer');
  if (!watch || !dialog?.showModal) return;
  // Deep links and the games’ back buttons land below a dynamic daily puzzle.
  // Keep the heading visible as the puzzle loads, until the reader takes over.
  const anchor = location.hash;
  if (['#featured-game', '#news-lab'].includes(anchor) && 'ResizeObserver' in window) {
    const section = document.getElementById(anchor.slice(1));
    const input = new AbortController();
    const align = () => {
      if (section && !input.signal.aborted && location.hash === anchor)
        section.scrollIntoView({block: 'start', behavior: 'instant'});
    };
    const observer = new ResizeObserver(align);
    const stop = () => { observer.disconnect(); input.abort(); };
    for (const event of ['wheel','pointerdown','keydown','touchstart','pagehide','hashchange'])
      window.addEventListener(event, stop, {once:true, passive:true, signal:input.signal});
    observer.observe(document.getElementById('daily-challenge'));
    observer.observe(document.querySelector('.el-hero-grid > .el-briefing'));
    window.addEventListener('load', align, {once:true, signal:input.signal});
    setTimeout(stop, 3500);
  }
  const board = watch.querySelector('.bot-board');
  const player = dialog.querySelector('#bot-player');
  const connection = navigator.connection;
  let excerpt, movie, inView = false;
  function clip(name, width, height) {
    const video = document.createElement('video');
    video.width = width;
    video.height = height;
    video.preload = 'none';
    video.playsInline = true;
    video.disablePictureInPicture = true;
    const extension = video.canPlayType('video/mp4; codecs="avc1.42E01E"') ? 'mp4' : 'webm';
    video.src = 'assets/loophole/' + name + '.' + extension;
    return video;
  }
  function sync() {
    if (document.hidden) movie?.pause();
    if (!inView || document.hidden || dialog.open || !motionAllowed() ||
        connection?.saveData || /^(slow-)?2g$/.test(connection?.effectiveType)) {
      excerpt?.pause();
      return;
    }
    if (!excerpt) {
      excerpt = clip('board', 780, 490);
      excerpt.defaultMuted = excerpt.muted = true;
      excerpt.setAttribute('aria-hidden', 'true');
      excerpt.hidden = true;
      excerpt.onplaying = () => { excerpt.hidden = false; };
      excerpt.onended = excerpt.onerror = () => { excerpt.hidden = true; };
      board.append(excerpt);
    }
    if (!excerpt.ended && !excerpt.error && excerpt.paused) excerpt.play().catch(() => {});
  }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      inView = entries[entries.length - 1].intersectionRatio >= .45;
      sync();
    }, {threshold: .45}).observe(board);
  }
  document.addEventListener('visibilitychange', sync);
  connection?.addEventListener?.('change', sync);
  watch.setAttribute('aria-haspopup', 'dialog');
  watch.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (dialog.open) return;
    movie = clip('teaser', 640, 800);
    movie.controls = true;
    movie.setAttribute('aria-label', 'Loophole Bot gameplay');
    movie.setAttribute('aria-describedby', 'bot-description');
    movie.onerror = () => {
      const message = document.createElement('p');
      message.textContent = 'The preview could not load. You can still play the game below.';
      player.replaceChildren(message);
    };
    player.replaceChildren(movie);
    dialog.showModal();
    sync();
    movie.play().catch(() => {}); // Native controls remain available.
  });
  dialog.querySelector('button').onclick = () => dialog.close();
  dialog.addEventListener('click', event => {
    if (event.target.closest('a')) dialog.close();
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right ||
        event.clientY < box.top || event.clientY > box.bottom) dialog.close();
  });
  dialog.onclose = () => {
    movie?.pause();
    player.replaceChildren();
    movie = null;
    sync();
  };
  window.addEventListener('pagehide', () => {
    if (dialog.open) dialog.close();
  });
  return sync;
}
