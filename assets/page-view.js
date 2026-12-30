import {countPage} from './page-counts.js?v=newslab3';
import './mobile-bottom-nav.js?v=1';
// Count one visible document load. Never replay on focus or back/forward restores.
function visible() {
  if (document.visibilityState !== 'visible' || document.prerendering) return;
  document.removeEventListener('visibilitychange',visible);
  document.removeEventListener('prerenderingchange',visible);
  countPage(window);
}
document.addEventListener('visibilitychange',visible);
document.addEventListener('prerenderingchange',visible);
visible();
