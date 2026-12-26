const loaded = new Map();

export function ensureStyles(hrefs) {
  const anchor = document.querySelector('link[data-css-anchor]') || document.head?.lastElementChild;
  return Promise.all(
    hrefs.map((href) => {
      if (loaded.has(href)) return loaded.get(href);
      const existing = document.querySelector(`link[rel="stylesheet"][href="${href}"]`);
      if (existing) {
        if (existing.media === 'print') existing.media = 'all';
        const done = existing.sheet
          ? Promise.resolve()
          : new Promise((resolve) => {
              existing.addEventListener('load', () => resolve(), { once: true });
              existing.addEventListener('error', () => resolve(), { once: true });
            });
        loaded.set(href, done);
        return done;
      }
      const pending = new Promise((resolve) => {
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = href;
        link.onload = () => resolve();
        link.onerror = () => resolve();
        if (anchor && anchor.parentNode === document.head) {
          document.head.insertBefore(link, anchor);
        } else {
          document.head?.append(link);
        }
      });
      loaded.set(href, pending);
      return pending;
    })
  );
}
