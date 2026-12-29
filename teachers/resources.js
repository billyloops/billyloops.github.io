import { counter } from '../assets/engagement.js?v=insights1';

// Teacher preparation links only. The existing learning opt-in sends one
// resource category and screen size, never a host, lesson, URL or class state.
const stats = counter(window, undefined, {autoVisit:false});
function countResource(event) {
  if (event.defaultPrevented || event.button !== (event.type === 'click' ? 0 : 1)) return;
  const link = event.target.closest('a[href]');
  if (!link || link.origin !== location.origin || window.top !== window ||
      document.visibilityState !== 'visible' || document.prerendering) return;
  const path = link.pathname;
  if (path === '/teachers/present/') stats.resource('project');
  else if (/^\/teachers\/(?:(?:ai-literacy-challenge|family-adventures)\/)?student-pack\.pdf$/.test(path) ||
           /^\/teachers\/(?:family-adventures\/)?[a-z]+-student\.pdf$/.test(path)) stats.resource('sheet');
  else if (/^\/teachers\/(?:(?:ai-literacy-challenge|family-adventures)\/)?teacher-pack\.pdf$/.test(path) ||
           /^\/teachers\/(?:family-adventures\/)?[a-z]+-key\.pdf$/.test(path)) stats.resource('key');
  else if (path.startsWith('/games/') && path.endsWith('.pdf')) stats.resource('preview');
}
document.addEventListener('click', countResource);
document.addEventListener('auxclick', countResource);
