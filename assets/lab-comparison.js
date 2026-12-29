// A comparison lives only in the current tab. Never read a player's prompt or notes.
export function comparison(id, question) {
  const box = document.getElementById(id);
  const hint = document.createElement('p');
  const button = document.createElement('button');
  const detail = document.createElement('div');
  button.type = 'button';
  button.textContent = 'Pin this result';
  button.setAttribute('aria-pressed', 'false');
  hint.textContent = question;
  box.append(hint, button, detail);
  let pinned, current;

  function render() {
    detail.replaceChildren();
    if (!pinned) return;
    for (const [label, value] of Object.entries(current)) {
      const line = document.createElement('p');
      const change = document.createElement('strong');
      const changed = pinned[label] !== value;
      change.textContent = changed ? pinned[label] + ' → ' + value : value;
      if (changed) change.classList.add('changed');
      line.append(label + ' ', change);
      detail.append(line);
    }
  }

  button.addEventListener('click', () => {
    pinned = pinned ? null : current;
    button.textContent = pinned ? 'Clear comparison' : 'Pin this result';
    button.setAttribute('aria-pressed', String(Boolean(pinned)));
    render();
  });
  return values => {
    if (current && Object.keys(values).every(key => current[key] === values[key])) return;
    current = values;
    render();
  };
}
