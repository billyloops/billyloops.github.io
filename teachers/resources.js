import { counter } from '../assets/engagement.js?v=insights1';

// Teacher preparation pages only. No visit, persistent classroom state or lesson ID.
const stats = counter(window, undefined, {autoVisit:false});
function countResource(event) {
  if (event.defaultPrevented || event.button !== (event.type === 'click' ? 0 : 1)) return;
  const link = event.target.closest('a[href]');
  if (!link || link.origin !== location.origin) return;
  const path = link.pathname;
  if (path === '/teachers/present/') stats.resource('project');
  else if (/^\/teachers\/(student-pack|[a-z]+-student)\.pdf$/.test(path)) stats.resource('sheet');
  else if (/^\/teachers\/(teacher-pack|[a-z]+-key)\.pdf$/.test(path)) stats.resource('key');
  else if (path.startsWith('/games/') && path.endsWith('.pdf')) stats.resource('preview');
}
document.addEventListener('click', countResource);
document.addEventListener('auxclick', countResource);
