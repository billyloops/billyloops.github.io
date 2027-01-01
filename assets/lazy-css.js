const loading = new Map();

// A failed same-origin stylesheet can still have a sheet object in Chromium.
// Only mission styles require actual rules before play can begin.
function hasRules(link) {
  try { return link.sheet?.cssRules.length > 0; }
  catch { return false; }
}

function loadStyle(href, required) {
  if (loading.has(href)) return loading.get(href);
  const existing = document.querySelector(`link[rel="stylesheet"][href="${href}"]`);
  if (existing) {
    if (existing.media === 'print') existing.media = 'all';
    if (required ? hasRules(existing) : existing.sheet) return existing;
  }

  // A required link may have failed before we could subscribe to its error.
  // Replace it in the same cascade position. The browser can reuse a pending fetch.
  const create = !existing || required;
  const link = create ? document.createElement('link') : existing;
  const request = new Promise(resolve => {
    link.addEventListener('load', () => resolve(link), { once: true });
    link.addEventListener('error', () => {
      // Do not wait for an already dispatched error on a later request.
      // Required links are replaced in place to keep their cascade order.
      if (!required) link.remove();
      resolve(null);
    }, { once: true });
    if (!create) return;
    link.rel = 'stylesheet';
    link.href = href;
    if (existing) existing.replaceWith(link);
    else {
      const anchor = document.querySelector('link[data-css-anchor]') || document.head?.lastElementChild;
      if (anchor && anchor.parentNode === document.head) document.head.insertBefore(link, anchor);
      else document.head?.append(link);
    }
  }).finally(() => loading.delete(href));
  loading.set(href, request);
  return request;
}

export function ensureStyles(hrefs, { required = false } = {}) {
  return Promise.all(hrefs.map(async href => {
    const link = await loadStyle(href, required);
    if (required && (!link || !hasRules(link))) throw new Error(`Unavailable stylesheet: ${href}`);
  }));
}
