import { awardPassportBadge } from '../assets/passport-store.js?v=earned1';

// Keep the objective next to the controls. Only announce discrete outcomes,
// never a stream of slider values, physics ticks or automatic previews.
export function missionFeedback(badgeId) {
  const panel = document.getElementById('missionFeedback');
  const title = panel.querySelector('strong');
  const detail = panel.querySelector('span');
  const stamp = document.createElement('small');
  stamp.setAttribute('role', 'status');
  panel.append(stamp);
  // A continuous adjustment can refine the displayed result without
  // announcing the same achievement again or saving another stamp.
  function setDetail(message) {
    detail.textContent = message;
  }
  function update(heading, message, state = '') {
    stamp.textContent = '';
    title.textContent = heading;
    setDetail(message);
    panel.dataset.state = state;
  }
  function finish(heading, message) {
    const saved = awardPassportBadge(badgeId);
    update(heading, message, 'done');
    stamp.textContent = saved ? '✓ Saved in your Passport' : 'Completed here. Passport unavailable.';
  }
  return { update, finish, setDetail };
}
