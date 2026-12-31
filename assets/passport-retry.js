import { awardPassportBadge, PASSPORT_BADGES } from './passport-store.js?v=verified2';

// Keep the result outside the exercise's render cycle. Retrying only writes
// the stamp, so a failed save never requires doing the challenge again.
export function tryStamp(id, container) {
  const badge = PASSPORT_BADGES.find((item) => item.id === id);
  if (!container || !badge) return false;
  const existing = container.querySelector('[data-passport-result]');
  if (existing) return existing.dataset.passportResult === 'saved';

  const result = document.createElement('span');
  result.setAttribute('role', 'status');
  result.style.display = 'block';
  container.append(result);
  function save(retrying) {
    const saved = Boolean(awardPassportBadge(id));
    result.dataset.passportResult = saved ? 'saved' : 'pending';
    const action = document.createElement(saved ? 'a' : 'button');
    if (saved) {
      result.textContent = badge.name + ' stamp saved. ';
      action.href = '/passport/#badge-' + id;
      action.textContent = 'View Passport';
      action.style.color = 'inherit';
    } else {
      result.textContent = 'Challenge complete. Stamp not saved. Allow browser storage or free up space. ';
      action.type = 'button';
      action.textContent = 'Retry save';
      action.style.cssText = 'font:inherit;color:inherit;background:transparent;border:1px solid currentColor;border-radius:8px;padding:6px 10px;cursor:pointer';
      action.addEventListener('click', () => save(true));
    }
    result.append(action);
    if (retrying) action.focus({preventScroll:true});
    return saved;
  }
  return save(false);
}
