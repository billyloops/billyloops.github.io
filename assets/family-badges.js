// Save only the names of earned hosts in this browser.
export const BADGE_KEY = 'billyloops.family-badges.v1';

export function badgeCollection(names, storage) {
  const allowed = new Set(names);
  let earned = new Set();
  let temporary = !storage;
  function refresh() {
    if (temporary) return;
    let raw;
    try { raw = storage.getItem(BADGE_KEY); }
    catch { temporary = true; return; }
    let saved;
    try { saved = JSON.parse(raw); } catch {}
    earned = new Set(Array.isArray(saved) ? saved.filter(name => allowed.has(name)) : []);
  }
  refresh();
  return {
    refresh,
    has: name => earned.has(name),
    get size() { return earned.size; },
    get temporary() { return temporary; },
    earn(name, answer) {
      if (!allowed.has(name) || answer?.right !== true) return false;
      refresh();
      if (earned.has(name)) return false;
      earned.add(name);
      if (!temporary) {
        try { storage.setItem(BADGE_KEY, JSON.stringify([...earned])); }
        catch { temporary = true; }
      }
      return true;
    },
    clear() {
      try { storage?.removeItem(BADGE_KEY); }
      catch { if (!temporary) return false; }
      earned.clear();
      return true;
    },
  };
}

export function initFamilyBadges(hosts) {
  const trigger = document.getElementById('familyBadges');
  if (!trigger) return;
  let storage;
  try { storage = window.localStorage; } catch {}
  const badges = badgeCollection(hosts.map(h => h.name), storage);
  const dialog = document.createElement('dialog');
  dialog.className = 'badge-case';
  dialog.setAttribute('aria-labelledby', 'badgeTitle');
  dialog.innerHTML = `
    <div class="badge-heading">
      <h2 id="badgeTitle">Family badges</h2>
      <button type="button" data-close aria-label="Close family badges" autofocus>×</button>
    </div>
    <p class="badge-summary"></p>
    <p class="badge-how"></p>
    <ul></ul>
    <p class="badge-storage"></p>
    <div class="badge-actions">
      <button type="button" data-clear>Clear badges</button>
      <button type="button" data-back>Back to challenge</button>
    </div>
    <p class="badge-status" role="status"></p>`;
  document.body.append(dialog);
  const find = selector => dialog.querySelector(selector);
  const clear = find('[data-clear]');
  const back = find('[data-back]');
  const status = find('.badge-status');
  let host;
  let confirming = false;
  let opener;

  function drawCase() {
    const complete = badges.size === hosts.length;
    find('.badge-summary').textContent = complete ? 'You collected the whole family!' :
      badges.size + ' of ' + hosts.length + ' collected';
    find('.badge-how').textContent = complete ? 'Keep playing to practice checking evidence.' :
      'Answer “Before you share” correctly in either daily game to earn the host’s badge. Hints and retries count.';
    const today = hosts.indexOf(host);
    const list = find('ul');
    list.replaceChildren();
    for (const [i, person] of hosts.entries()) {
      const earned = badges.has(person.name);
      const days = (i - today + hosts.length) % hosts.length;
      const row = document.createElement('li');
      row.dataset.host = person.name.toLowerCase();
      row.className = earned ? 'collected' : days ? '' : 'available';
      row.innerHTML = '<span class="host-face" aria-hidden="true"></span>' +
        '<div><strong></strong><small></small></div><b></b>';
      row.querySelector('strong').textContent = person.name;
      row.querySelector('small').textContent = person.badge;
      row.querySelector('b').textContent = earned ? '✓ Earned' :
        days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : 'In ' + days + ' days';
      list.append(row);
    }
    find('.badge-storage').textContent = badges.temporary ?
      'Browser storage unavailable. Badges last only on this page.' :
      'Saved only in this browser. Your badges stay even if you miss a day.';
    clear.hidden = !badges.size;
  }

  function update() {
    trigger.hidden = !host;
    if (!host) {
      if (dialog.open) dialog.close();
      return;
    }
    trigger.querySelector('b').textContent = badges.size + '/' + hosts.length;
    trigger.setAttribute('aria-label', 'Family badges, ' + badges.size + ' of ' + hosts.length + ' collected');
    if (dialog.open) drawCase();
    for (const note of document.querySelectorAll('.badge-note')) {
      const earned = badges.has(host.name);
      const won = note.dataset.won === 'true';
      const done = note.tagName === 'BUTTON';
      note.hidden = !earned && done;
      if (earned) {
        const label = won ? 'earned' : 'collected';
        note.textContent = host.name + '’s badge ' + label + (done ? ' · View badges' : '');
      } else {
        note.textContent = note.dataset.retry ? 'Replay the round to try for ' + host.name + '’s badge.' :
          'Earn ' + host.name + '’s badge with a correct answer. Hints count.';
      }
    }
  }

  function cancelClear() {
    confirming = false;
    clear.textContent = 'Clear badges';
    back.textContent = 'Back to challenge';
    status.textContent = '';
  }
  dialog.addEventListener('close', () => {
    // Clearing the collection can hide the award button that opened it.
    if (host && !opener?.getClientRects().length) trigger.focus();
  });
  function open(event) {
    opener = event.currentTarget;
    badges.refresh();
    cancelClear();
    update();
    if (!host) return;
    drawCase();
    dialog.showModal();
  }
  trigger.addEventListener('click', open);
  find('[data-close]').onclick = () => dialog.close();
  back.onclick = () => confirming ? cancelClear() : dialog.close();
  clear.onclick = () => {
    if (!confirming) {
      confirming = true;
      clear.textContent = 'Yes, clear badges';
      back.textContent = 'Cancel';
      status.textContent = 'Remove all family badges from this browser? Your streak will stay.';
      back.focus();
      return;
    }
    cancelClear();
    const cleared = badges.clear();
    update();
    status.textContent = cleared ? 'Badges cleared. Your streak is unchanged.' : 'Could not clear badges. Try again.';
    back.focus();
  };
  const sync = () => { badges.refresh(); update(); };
  window.addEventListener('storage', e => {
    if (e.key === BADGE_KEY || e.key === null) sync();
  });
  window.addEventListener('pageshow', sync);
  return {
    setHost(person) {
      host = person;
      cancelClear();
      sync();
    },
    offer(root) {
      if (!host) return;
      const note = document.createElement('p');
      note.className = 'badge-note';
      root.querySelector('.evidence-heading').after(note);
      update();
    },
    check(root, feedback, answer) {
      if (!host || answer.hint) return;
      let note = root.querySelector('.badge-note');
      if (!note) return;
      if (answer.right) {
        note.remove();
        note = document.createElement('button');
        note.type = 'button';
        note.className = 'badge-note';
        note.setAttribute('aria-haspopup', 'dialog');
        note.onclick = open;
      }
      if (badges.earn(host.name, answer)) {
        note.dataset.won = 'true';
        const message = document.createElement('span');
        message.className = 'skip';
        message.textContent = host.name + '’s badge earned.';
        feedback.append(message);
      }
      if (!answer.right) note.dataset.retry = 'true';
      root.append(note);
      update();
    },
  };
}
