const SIX_HOURS = 6 * 60 * 60 * 1000;

export function publicSource(value) {
  try {
    const url = new URL(value);
    const host = url.hostname.replace(/\.$/, '');
    if (url.protocol === 'https:' && !url.username && !url.password &&
        !/(^|\.)(github\.com|github\.io|githubusercontent\.com|githubassets\.com)$/i.test(host)) return url.href;
  } catch { /* Show the title as text if a source has no usable link. */ }
  return '';
}

export function initSignalArchive() {
  const toggle = document.getElementById('archiveToggle');
  const panel = document.getElementById('signalArchive');
  const filters = document.getElementById('archiveFilters');
  const timeline = document.getElementById('archiveTimeline');
  const message = document.getElementById('archiveMessage');
  const countdown = document.getElementById('signalCountdown');
  let current = null;
  let history = [];
  let category = null;
  let loaded = false;
  let loading = false;
  let timer;

  function tick() {
    clearTimeout(timer);
    const due = Date.parse(current?.updated_at) + SIX_HOURS;
    if (!Number.isFinite(due)) {
      countdown.textContent = '';
      return;
    }
    const delta = due - Date.now();
    const minutes = Math.ceil(delta / 60000);
    countdown.textContent = minutes > 0
      ? 'Next loop in ' + (minutes >= 60 ? Math.floor(minutes / 60) + 'h ' : '') + (minutes % 60) + 'm'
      : 'Refreshing soon';
    if (delta > 0 && !document.hidden) timer = setTimeout(tick, delta - (minutes - 1) * 60000 + 30);
  }

  function entries() {
    const byLoop = new Map();
    for (const item of [current, ...history]) {
      if (!item || !Number.isInteger(item.loop_number) || item.loop_number < 1 ||
          !item.headline || !item.category || byLoop.has(item.loop_number)) continue;
      byLoop.set(item.loop_number, item);
    }
    return [...byLoop.values()].sort((a, b) => b.loop_number - a.loop_number).slice(0, 30);
  }

  function drawRows(items) {
    const fragment = document.createDocumentFragment();
    for (const item of items) {
      if (category !== null && item.category !== category) continue;
      const row = document.createElement('li');
      const meta = document.createElement('small');
      meta.textContent = 'Loop #' + item.loop_number + ' · ' + item.category;
      const href = publicSource(item.source_url);
      const title = document.createElement(href ? 'a' : 'strong');
      title.textContent = item.headline;
      if (href) {
        title.href = href;
        title.target = '_blank';
        title.rel = 'noopener noreferrer';
      }
      const note = document.createElement('p');
      note.textContent = item.builder_note || '';
      const source = document.createElement('span');
      source.textContent = item.source_label || '';
      row.append(meta, title, note, source);
      fragment.append(row);
    }
    timeline.replaceChildren(fragment);
    timeline.scrollTop = 0;
  }

  function render() {
    const items = entries();
    const categories = [...new Set(items.map(item => item.category))];
    if (!categories.includes(category)) category = null;
    filters.replaceChildren();
    for (const name of [null, ...categories]) {
      const pill = document.createElement('button');
      pill.type = 'button';
      pill.textContent = name ?? 'All';
      pill.setAttribute('aria-pressed', String(category === name));
      pill.addEventListener('click', () => {
        category = name;
        for (const button of filters.children) button.setAttribute('aria-pressed', String(button === pill));
        drawRows(items);
      });
      filters.append(pill);
    }
    drawRows(items);
    message.textContent = loading ? 'Loading earlier loops…' :
      items.length === 0 ? 'The first signal will appear here.' :
      items.length === 1 ? 'One loop so far.' : '';
  }

  async function loadHistory() {
    if (loaded || loading) { render(); return; }
    loading = true;
    render();
    try {
      const response = await fetch('assets/signal_history.json', { cache: 'no-cache' });
      if (response.ok) {
        const data = await response.json();
        if (Array.isArray(data)) { history = data; loaded = true; }
      }
    } catch { /* The current signal can still populate the archive offline. */ }
    finally { loading = false; if (!panel.hidden) render(); }
  }

  function setOpen(open) {
    if (open === !panel.hidden) return;
    panel.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    if (open) loadHistory();
  }
  toggle.addEventListener('click', () => setOpen(panel.hidden));

  document.addEventListener('visibilitychange', tick);
  return {
    open: () => setOpen(true),
    close: () => setOpen(false),
    setCurrent(value) {
      if (current === value) { tick(); return; }
      if (current && current.loop_number !== value.loop_number) loaded = false;
      current = value;
      tick();
      if (!panel.hidden) loadHistory();
    }
  };
}
