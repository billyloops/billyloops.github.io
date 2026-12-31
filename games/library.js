import { picks } from '../assets/picks.js?v=3';
import { SHOWCASE_ITEMS } from '../showcase/catalog.js?v=sync1';
import { mountGuidedTracks } from '../assets/learning-tracks.js?v=1';

const tracks = mountGuidedTracks(document.querySelector('#guidedTracks'));
window.addEventListener('pageshow', (event) => {
  if (event.persisted) tracks?.render();
});

const library = document.querySelector('#df-library');
const original = document.querySelector('#df-original');
const field = library.querySelector('input');
const types = {
  All: 'All',
  Check: 'Quick decisions',
  Make: 'Build & fix',
  '3D': '3D games',
  Together: 'Play together',
  Lab: 'AI labs',
  Guide: 'Guides',
};
const normalize = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const items = new Map(Object.entries(picks));
for (const item of SHOWCASE_ITEMS) {
  if (!items.has(item.url)) {
    items.set(item.url, [item.title, 'Lab', item.teaches, '', item.tags.join(' ')]);
  }
}
for (const a of original.querySelectorAll('a[href]')) {
  const href = a.getAttribute('href');
  if (items.has(href)) continue;
  const label = (a.querySelector('h3') || a).textContent.replace('→', '').trim();
  const desc = a.querySelector('p')?.textContent || a.closest('p')?.textContent.replace(label, '').trim() || '';
  items.set(href, [label, href.includes('-lab/') ? 'Lab' : 'Guide', desc]);
}
const results = document.querySelector('#df-results');
const group = document.querySelector('#df-types');
let selected = 'All';

function draw(save = true) {
  const normalized = normalize(field.value);
  const terms = normalized ? normalized.split(' ') : [];
  for (const b of group.children) {
    b.setAttribute('aria-pressed', String(b.dataset.kind === selected));
  }
  const children = [];
  for (const [href, [name, type, desc, art, tags]] of items) {
    if (selected !== 'All' && type !== selected) continue;
    const text = normalize([name, desc, tags, types[type], href].join(' '));
    if (!terms.every((t) => text.includes(t))) continue;
    const a = document.createElement('a');
    a.href = href;
    if (art) {
      const img = document.createElement('img');
      img.src = art;
      img.alt = '';
      img.loading = 'lazy';
      a.append(img);
    }
    const copy = document.createElement('div');
    for (const [tag, value] of [
      ['small', types[type]],
      ['strong', name],
      ['span', desc],
    ]) {
      const node = document.createElement(tag);
      node.textContent = value;
      copy.append(node);
    }
    a.append(copy);
    children.push(a);
  }
  results.replaceChildren(...children);
  document.querySelector('#df-count').textContent = children.length
    ? `${children.length} ${children.length === 1 ? 'activity' : 'activities'}`
    : 'No matches. Try fewer words or clear filters.';
  if (save) {
    const url = new URL(location.href);
    for (const [key, value] of [
      ['q', field.value.trim()],
      ['type', selected === 'All' ? '' : selected],
    ]) {
      if (value) url.searchParams.set(key, value);
      else url.searchParams.delete(key);
    }
    history.replaceState(history.state, '', url);
  }
}

for (const [kind, title] of Object.entries(types)) {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = title;
  b.dataset.kind = kind;
  b.onclick = () => {
    selected = kind;
    draw();
  };
  group.append(b);
}
field.addEventListener('input', () => draw());
document.querySelector('#df-clear').onclick = () => {
  selected = 'All';
  field.value = '';
  draw();
  field.focus();
};

function restore() {
  const params = new URLSearchParams(location.search);
  field.value = (params.get('q') || '').slice(0, 100);
  selected = Object.hasOwn(types, params.get('type')) ? params.get('type') : 'All';
  draw(false);
}
restore();
window.addEventListener('popstate', restore);
original.hidden = true;
library.hidden = false;
