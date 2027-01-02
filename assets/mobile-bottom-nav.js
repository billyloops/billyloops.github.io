// Persistent mobile bottom navigation bar across BillyLoops browsing & hub pages.
// Zero network requests, zero storage, self-contained styles, respects iframes & print.

const EXCLUDED_PREFIXES = [
  '/teachers/embed/',
  '/teachers/present/',
  '/creator-studio/run/',
  '/creator-studio/pizza/',
  '/creator-studio/trailer',
  '/play-the-news/dashboard/',
];

const NEWS_PREFIXES = ['/briefing/', '/pulse/', '/play-the-news/', '/ai-news-lab/', '/podcast/'];
const LAB_PREFIXES = [
  '/labs/',
  '/agent-lab/',
  '/prompt-xray/',
  '/vision-lab/',
  '/red-team/',
  '/compute-lab/',
  '/lora-studio/',
  '/voice-lab/',
  '/rlhf-studio/',
  '/energy-lab/',
  '/mcp-arcade/',
  '/protein-lab/',
  '/context-lab/',
  '/bias-lab/',
  '/token-lab/',
  '/search-lab/',
  '/temp-lab/',
  '/verify-lab/',
  '/reasoning-tree/',
];
const GAME_PREFIXES = [
  '/games/',
  '/missions/',
  '/real-or-ai/',
  '/hallucination-hunter/',
  '/spot-the-scam/',
  '/game-night/',
  '/weekly/',
  '/practice/',
  '/creator-studio/',
  '/showcase/',
  '/party-prompt/',
  '/arena/',
];

function normalizePath(pathname) {
  let p = String(pathname || '/').replace(/index\.html$/i, '');
  if (!p.startsWith('/')) p = '/' + p;
  if (!p.endsWith('/')) p += '/';
  return p.toLowerCase();
}

export function activeBottomNavKey(pathname) {
  const p = normalizePath(pathname);
  if (p === '/') return 'today';
  if (NEWS_PREFIXES.some((prefix) => p.startsWith(prefix))) return 'news';
  if (LAB_PREFIXES.some((prefix) => p.startsWith(prefix))) return 'labs';
  if (GAME_PREFIXES.some((prefix) => p.startsWith(prefix))) return 'games';
  return '';
}

function shouldSkip(pathname) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return true;
  try {
    if (window.self !== window.top) return true;
  } catch {
    return true;
  }
  if (document.body?.hasAttribute('data-hide-bottom-nav')) return true;
  const p = normalizePath(pathname);
  return EXCLUDED_PREFIXES.some((prefix) => p.startsWith(prefix));
}

function injectStyles() {
  if (document.getElementById('df-bottom-nav-styles')) return;
  const style = document.createElement('style');
  style.id = 'df-bottom-nav-styles';
  style.textContent = `
#df-bottom-nav.df-bottom-nav { display: none; }
@media (max-width: 768px) {
  body.df-has-bottom-nav { padding-bottom: calc(82px + env(safe-area-inset-bottom, 0px)) !important; }
  #df-bottom-nav.df-bottom-nav {
    display: grid !important;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 4px;
    position: fixed;
    inset-inline: 0;
    inset-block-end: 0;
    z-index: 90;
    margin: 0;
    padding: 6px 8px max(8px, env(safe-area-inset-bottom, 0px));
    background: rgba(8, 14, 29, 0.96);
    backdrop-filter: blur(12px);
    -webkit-backdrop-filter: blur(12px);
    border-top: 1px solid rgba(120, 246, 213, 0.24);
    box-shadow: 0 -8px 28px rgba(3, 7, 18, 0.65);
    box-sizing: border-box;
    font-family: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  }
  #df-bottom-nav .df-bnav-link {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    min-height: 48px;
    padding: 5px 4px;
    border-radius: 12px;
    border: 1px solid transparent;
    text-decoration: none;
    color: #b7cae4;
    font-size: 12px;
    line-height: 1.15;
    font-weight: 650;
    position: relative;
    touch-action: manipulation;
    box-sizing: border-box;
  }
  #df-bottom-nav .df-bnav-link svg {
    width: 20px;
    height: 20px;
    flex-shrink: 0;
  }
  #df-bottom-nav .df-bnav-link[aria-current="page"] {
    color: #78f6d5;
    font-weight: 780;
    background: rgba(120, 246, 213, 0.13);
    border-color: rgba(120, 246, 213, 0.35);
  }
  #df-bottom-nav .df-bnav-link[aria-current="page"]::before {
    content: "";
    position: absolute;
    top: 0;
    left: 26%;
    right: 26%;
    height: 2.5px;
    border-radius: 999px;
    background: #78f6d5;
  }
  #df-bottom-nav .df-bnav-link:focus-visible {
    outline: 3px solid #0973ce;
    outline-offset: 1px;
  }
}
@media print {
  #df-bottom-nav.df-bottom-nav { display: none !important; }
  body.df-has-bottom-nav { padding-bottom: 0 !important; }
}`;
  document.head.appendChild(style);
}

function makeSvg(paths) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('width', '20');
  svg.setAttribute('height', '20');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  for (const spec of paths) {
    const node = document.createElementNS(ns, spec.tag);
    for (const [k, v] of Object.entries(spec.attrs)) node.setAttribute(k, v);
    svg.appendChild(node);
  }
  return svg;
}

const ITEMS = [
  {
    key: 'today',
    label: 'Today',
    href: (isHome) => (isHome ? '#top-anchor' : '/'),
    icon: [
      { tag: 'path', attrs: { d: 'M3 10.5 12 3l9 7.5' } },
      { tag: 'path', attrs: { d: 'M5 9.5V20h14V9.5' } },
    ],
  },
  {
    key: 'games',
    label: 'Games',
    href: () => '/games/',
    icon: [
      { tag: 'rect', attrs: { x: '2', y: '6', width: '20', height: '12', rx: '4' } },
      { tag: 'path', attrs: { d: 'M6 12h4M8 10v4M15 11h.01M18 13h.01' } },
    ],
  },
  {
    key: 'news',
    label: 'AI News',
    href: () => '/briefing/',
    icon: [
      { tag: 'path', attrs: { d: 'M4 5h16v14H4z' } },
      { tag: 'path', attrs: { d: 'M8 9h8M8 13h8M8 17h5' } },
    ],
  },
  {
    key: 'labs',
    label: 'Labs',
    href: () => '/labs/',
    icon: [
      { tag: 'path', attrs: { d: 'M9 3h6m-5 0v6l-5 8a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5-8V3' } },
    ],
  },
];

export function mountBottomNav() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const pathname = window.location?.pathname || '/';
  if (shouldSkip(pathname)) return;
  if (!document.body) return;

  injectStyles();
  document.body.classList.add('df-has-bottom-nav');

  const active = activeBottomNavKey(pathname);
  const isHome = active === 'today';
  const existing = document.getElementById('df-bottom-nav');
  if (existing) {
    existing.querySelectorAll('a.df-bnav-link').forEach((link, idx) => {
      const item = ITEMS[idx];
      if (!item) return;
      if (item.key === active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
    return;
  }

  const nav = document.createElement('nav');
  nav.id = 'df-bottom-nav';
  nav.className = 'df-bottom-nav';
  nav.setAttribute('aria-label', 'Mobile quick navigation');

  for (const item of ITEMS) {
    const a = document.createElement('a');
    a.className = 'df-bnav-link';
    a.href = item.href(isHome);
    if (item.key === active) a.setAttribute('aria-current', 'page');
    a.appendChild(makeSvg(item.icon));
    const span = document.createElement('span');
    span.textContent = item.label;
    a.appendChild(span);
    nav.appendChild(a);
  }

  document.body.appendChild(nav);
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountBottomNav, { once: true });
  } else {
    mountBottomNav();
  }
}
