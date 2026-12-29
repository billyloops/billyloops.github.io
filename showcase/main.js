/**
 * Billy Loops AI Universe Showcase — Interactive Filter, Track & Passport Controller (`showcase/main.js`)
 */
import {
  SHOWCASE_CATEGORIES,
  SHOWCASE_ITEMS,
  LEARNING_TRACKS,
  filterShowcaseItems,
  pickRandomShowcaseItem,
} from './catalog.js';
import { PASSPORT_BADGES, loadPassportState } from '../assets/passport-store.js?v=earned1';

const $ = (id) => document.getElementById(id);

let activeCategory = 'all';
let activeTrackId = '';
let searchQuery = '';

function syncPassportMeter() {
  try {
    const state = loadPassportState();
    const earned = PASSPORT_BADGES.filter(({ id }) => state.earned[id]).length;
    const total = PASSPORT_BADGES.length;
    $('passportProgress').max = total;
    $('passportProgress').value = earned;
    $('passportOut').textContent = `${earned} / ${total}`;
    $('passportCard').hidden = false;
  } catch {
    $('passportCard').hidden = true;
  }
}

function renderTracks() {
  const grid = $('trackGrid');
  grid.replaceChildren();
  for (const [idx, t] of LEARNING_TRACKS.entries()) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sh-track-btn';
    btn.setAttribute('aria-pressed', String(t.id === activeTrackId));
    const title = document.createElement('strong');
    title.textContent = `${t.label} (${t.itemIds.length} stops)`;
    const desc = document.createElement('span');
    desc.textContent = t.desc;
    btn.append(title, desc);
    btn.addEventListener('click', () => {
      activeTrackId = activeTrackId === t.id ? '' : t.id;
      if (activeTrackId) activeCategory = 'all';
      renderTracks();
      renderTabs();
      renderCatalog();
      grid.children[idx]?.focus({ preventScroll: true });
    });
    grid.append(btn);
  }
}

function renderTabs() {
  const list = $('catTablist');
  list.replaceChildren();
  SHOWCASE_CATEGORIES.forEach((cat, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.role = 'tab';
    btn.className = 'sh-tab';
    const size = filterShowcaseItems({ category: cat.id }).length;
    btn.textContent = cat.label.replace(/\(\d+\)$/, `(${size})`);
    const active = cat.id === activeCategory;
    btn.setAttribute('aria-selected', String(active));
    btn.tabIndex = active ? 0 : -1;
    btn.addEventListener('click', () => {
      activeCategory = cat.id;
      activeTrackId = '';
      renderTracks();
      renderTabs();
      renderCatalog();
      list.children[idx]?.focus();
    });
    btn.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        const nextCat = SHOWCASE_CATEGORIES[(idx + (e.key === 'ArrowRight' ? 1 : -1) + SHOWCASE_CATEGORIES.length) % SHOWCASE_CATEGORIES.length];
        activeCategory = nextCat.id;
        activeTrackId = '';
        renderTracks();
        renderTabs();
        renderCatalog();
        list.children[SHOWCASE_CATEGORIES.indexOf(nextCat)]?.focus();
      }
    });
    list.append(btn);
  });
}

function renderCatalog() {
  const items = filterShowcaseItems({
    category: activeCategory,
    query: searchQuery,
    trackId: activeTrackId,
  });

  const grid = $('showcaseGrid');
  grid.replaceChildren();

  const hasFilter = activeCategory !== 'all' || Boolean(activeTrackId) || Boolean(searchQuery.trim());
  $('clearFiltersBtn').hidden = !hasFilter;
  const trackObj = activeTrackId ? LEARNING_TRACKS.find((t) => t.id === activeTrackId) : null;
  $('resultCountText').textContent = trackObj
    ? `${trackObj.label} · Showing ${items.length} of ${trackObj.itemIds.length}`
    : `Showing ${items.length} of ${SHOWCASE_ITEMS.length} interactive AI experiences`;

  if (!items.length) {
    const empty = document.createElement('p');
    empty.style.color = '#94a3b8';
    empty.textContent = 'No matching experiences found—try clearing your search or choosing another category.';
    grid.append(empty);
    return;
  }

  for (const item of items) {
    const a = document.createElement('a');
    a.className = 'sh-card';
    a.href = item.url;

    const top = document.createElement('div');
    top.className = 'sh-card-top';
    const icon = document.createElement('span');
    icon.className = 'sh-card-icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.textContent = item.icon;
    const badge = document.createElement('span');
    badge.className = 'sh-card-badge';
    badge.textContent = item.badge;
    top.append(icon, badge);

    const body = document.createElement('div');
    const h2 = document.createElement('h2');
    h2.textContent = item.title;
    const p = document.createElement('p');
    p.textContent = item.teaches;
    body.append(h2, p);

    const foot = document.createElement('div');
    foot.className = 'sh-card-foot';
    const sp = document.createElement('span');
    sp.style.color = '#94a3b8';
    sp.textContent = `Sprint #${String(item.sprint).padStart(2, '0')}`;
    const go = document.createElement('span');
    go.textContent = 'Launch →';
    foot.append(sp, go);

    a.append(top, body, foot);
    grid.append(a);
  }
}

function init() {
  window.addEventListener('pageshow', syncPassportMeter);
  window.addEventListener('storage', syncPassportMeter);
  renderTracks();
  renderTabs();
  renderCatalog();
  $('showcaseControls').hidden = false;

  $('shSearchInput').addEventListener('input', (e) => {
    searchQuery = e.target.value;
    renderCatalog();
  });

  $('clearFiltersBtn').addEventListener('click', () => {
    activeCategory = 'all';
    activeTrackId = '';
    searchQuery = '';
    $('shSearchInput').value = '';
    renderTracks();
    renderTabs();
    renderCatalog();
    $('shSearchInput').focus();
  });

  $('surpriseBtn').addEventListener('click', () => {
    const pick = pickRandomShowcaseItem();
    window.location.assign(pick.url);
  });
  syncPassportMeter();
}

init();
