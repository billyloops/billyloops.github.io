import { labs, readEntries, writeEntry, removeEntry } from './notebook-store.js?v=paired1';

function element(tag, className, text) {
  const item = document.createElement(tag);
  if (className) item.className = className;
  if (text !== undefined) item.textContent = text;
  return item;
}

function thumbnail(canvas) {
  if (!canvas.width || !canvas.height) return '';
  const preview = document.createElement('canvas');
  const ratio = Math.min(640 / canvas.width, 320 / canvas.height, 1);
  preview.width = Math.round(canvas.width * ratio);
  preview.height = Math.round(canvas.height * ratio);
  const ctx = preview.getContext('2d');
  ctx.fillStyle = '#090d13';
  ctx.fillRect(0, 0, preview.width, preview.height);
  // The field background (walls, track, map or grid) is a separate canvas.
  for (const layer of canvas.parentElement.querySelectorAll(':scope > canvas')) {
    if (layer.width && layer.height) ctx.drawImage(layer, 0, 0, preview.width, preview.height);
  }
  return preview.toDataURL('image/webp', 0.87);
}

function snapshot(mode) {
  const read = id => document.getElementById(id).textContent;
  const value = id => document.getElementById(id).value;
  const label = 'Snapshot';
  switch (mode) {
    case 'swarm':
      return {label, title: read('swarmAgents') + ' agents · ' + read('swarmNear') + ' near the goal',
        settings: read('swarmWallCount') + ' wall segments',
        details: ['Average speed ' + read('swarmSpeed'), 'Separation ' + value('swarmSeparation') +
          ' · Alignment ' + value('swarmAlignment') + ' · Goal pull ' + value('swarmPull')]};
    case 'evolve':
      return {label, title: value('evolveTrack') + ' · Generation ' + read('evolveGen'),
        settings: read('evolveMutation') + ' mutation',
        details: ['Best laps / checkpoints  ' + read('evolveBest'), read('evolveAlive') + ' rovers still running']};
    case 'slam':
      return {label, title: value('slamPreset') + ' · ' + read('slamMapped') + ' mapped',
        settings: read('slamRays') + ' LiDAR rays',
        details: [read('slamCells'), read('slamFrontiers') + ' frontiers · ' + read('slamPathSteps') + ' path steps']};
    case 'arm':
      return {label, title: 'Arm tip ' + read('labTip'), settings: 'Claw ' + read('labClaw').toLowerCase(),
        details: [read('labReach'), 'Joint angles  ' + [1, 2, 3, 4].map(i => read('labJ' + i)).join(' · ')]};
  }
}

export function initNotebook(dialog, {sync, restore, openQuick}) {
  const id = key => document.getElementById(key);
  const book = id('labNotebook'), shell = dialog.querySelector('.lab-shell');
  const toggle = id('notebookToggle');
  book.innerHTML = `
    <header class="book-head">
      <div>
        <h2 id="bookTitle" tabindex="-1">My Lab Notebook</h2>
        <p><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>Saved in this browser only</p>
      </div>
      <button type="button" id="bookTransfer" aria-controls="bookBackup">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h16v12H4zM3 4h18v4H3zM10 12h4"/></svg>
        Backup &amp; restore
      </button>
      <button type="button" id="bookQuick" hidden>Quick results ↗</button>
      <button type="button" id="bookBack"><span aria-hidden="true">←</span> Back to Lab</button>
    </header>
    <div class="book-switch" role="group" aria-label="Notebook view">
      <button id="bookCurrent" type="button" aria-controls="bookCapture">Current run</button>
      <button id="bookSaved" type="button" aria-controls="bookShelf">Saved</button>
    </div>
    <p id="bookStatus" role="status" aria-live="polite"></p>
    <div class="book-layout">
      <form id="bookCapture">
        <h3>Current run</h3>
        <div id="bookPreview"></div>
        <p id="bookSaveHelp"></p>
        <label for="bookNote">What did you notice? <span>Optional</span></label>
        <textarea id="bookNote" rows="3" maxlength="500" placeholder="One thing I’d try next…" spellcheck="false"></textarea>
        <button id="bookSave" type="submit" class="book-primary" aria-describedby="bookSaveHelp">Save experiment</button>
      </form>
      <section id="bookShelf" aria-labelledby="bookShelfTitle">
        <div class="book-shelf-head">
          <h3 id="bookShelfTitle">Saved <span id="bookCount"></span></h3>
          <label class="book-search">
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
            <input type="search" id="bookSearch" aria-label="Search saved experiments" placeholder="Search your notebook" autocomplete="off" maxlength="160">
          </label>
        </div>
        <div id="pairPicker" hidden>
          <span role="status"></span>
          <button type="button">Cancel</button>
        </div>
        <div id="bookList"></div>
      </section>
    </div>
    <section id="bookDiscovery" aria-labelledby="discoveryTitle" hidden></section>
    <section id="bookBackup" aria-labelledby="backupTitle" hidden></section>
    <section id="bookCompare" aria-labelledby="pairTitle" hidden></section>`;
  const list = id('bookList'), search = id('bookSearch'), note = id('bookNote');
  const save = id('bookSave'), preview = id('bookPreview'), status = id('bookStatus');
  const date = new Intl.DateTimeFormat('en-US', {month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'});
  let current, entries = [], savedId, scrollTop;
  // Keep unfinished edits while restore or search rebuilds the shelf.
  const drafts = new Map();

  const picker = id('pairPicker'), compare = id('bookCompare');
  let anchor, returnFocus, returnScroll, viewRequest = 0;

  function selectFirst(entry) {
    viewRequest++;
    anchor = entry;
    picker.hidden = !entry;
    picker.firstElementChild.textContent = entry ? 'Run A selected. Pick another LLM run for B.' : '';
    for (const button of list.querySelectorAll('[data-compare]')) {
      const selected = button.dataset.compare === entry?.id;
      button.setAttribute('aria-pressed', String(selected));
      button.textContent = selected ? 'Run A ✓' : entry ? 'Use as B' : 'Compare';
    }
  }

  function leaveComparison(focus = true) {
    book.classList.remove('comparing');
    compare.hidden = true;
    compare.replaceChildren();
    dialog.setAttribute('aria-labelledby', 'bookTitle');
    selectFirst(null);
    if (focus) {
      dialog.scrollTop = returnScroll;
      returnFocus?.focus({preventScroll: true});
    }
    returnFocus = null;
  }

  async function choose(entry, button) {
    if (entry === anchor) return selectFirst(null);
    if (!anchor) {
      if (entries.filter(item => item.run).length < 2) {
        status.textContent = 'Save another LLM run to compare it with this one.';
        dialog.scrollTop = 0;
        return;
      }
      status.textContent = '';
      selectFirst(entry);
      return;
    }
    const request = ++viewRequest;
    try {
      const {showComparison} = await import('./notebook-compare.js?v=paired1');
      if (request !== viewRequest || book.hidden) return;
      returnFocus = button;
      returnScroll = dialog.scrollTop;
      book.classList.add('comparing');
      compare.hidden = false;
      dialog.setAttribute('aria-labelledby', 'pairTitle');
      showComparison(compare, anchor, entry, {back: () => leaveComparison(), restore, date});
      dialog.scrollTop = 0;
    } catch {
      if (request !== viewRequest) return;
      leaveComparison();
      status.textContent = 'Couldn’t load the comparison. Your saved runs are still here.';
      dialog.scrollTop = 0;
    }
  }

  picker.querySelector('button').addEventListener('click', () => {
    selectFirst(null);
    search.focus({preventScroll: true});
  });

  const transfer = id('bookTransfer'), backup = id('bookBackup');
  let closeBackup;
  transfer.addEventListener('click', async () => {
    const request = ++viewRequest;
    try {
      const {openBackup} = await import('./notebook-backup-view.js?v=paired1');
      if (request !== viewRequest || book.hidden) return;
      const top = dialog.scrollTop;
      book.classList.add('backing-up');
      backup.hidden = false;
      dialog.setAttribute('aria-labelledby', 'backupTitle');
      dialog.scrollTop = 0;
      closeBackup = openBackup(backup, (added, closing) => {
        closeBackup = null;
        backup.hidden = true;
        backup.replaceChildren();
        book.classList.remove('backing-up');
        dialog.setAttribute('aria-labelledby', 'bookTitle');
        if (closing) return;
        if (added) {
          search.value = '';
          status.textContent = 'Added ' + added + (added === 1 ? ' entry.' : ' entries.');
          refresh();
          page(true);
        } else dialog.scrollTop = top;
        transfer.focus({preventScroll: true});
      });
    } catch {
      book.classList.remove('backing-up');
      backup.hidden = true;
      dialog.setAttribute('aria-labelledby', 'bookTitle');
      status.textContent = 'Couldn’t open backups. Try again.';
    }
  });

  const discovery = id('bookDiscovery');
  let closeDiscovery;
  async function shareEntry(entry, trigger) {
    const request = ++viewRequest;
    try {
      const {showDiscovery} = await import('./notebook-discovery.js?v=paired1');
      if (request !== viewRequest || book.hidden) return;
      const top = dialog.scrollTop;
      closeDiscovery = (closing = false) => {
        closeDiscovery = null;
        discovery.hidden = true;
        discovery.replaceChildren();
        book.classList.remove('sharing');
        dialog.setAttribute('aria-labelledby', 'bookTitle');
        if (closing) return;
        dialog.scrollTop = top;
        trigger.focus({preventScroll: true});
      };
      book.classList.add('sharing');
      discovery.hidden = false;
      dialog.setAttribute('aria-labelledby', 'discoveryTitle');
      dialog.scrollTop = 0;
      await showDiscovery(discovery, entry, () => closeDiscovery());
    } catch {
      if (request !== viewRequest || book.hidden) return;
      closeDiscovery?.();
      status.textContent = 'Couldn’t open the share preview. Your entry is still saved.';
      dialog.scrollTop = 0;
    }
  }

  function page(saved) {
    book.dataset.page = saved ? 'saved' : 'current';
    id('bookCurrent').setAttribute('aria-pressed', String(!saved));
    id('bookSaved').setAttribute('aria-pressed', String(saved));
    dialog.scrollTop = 0;
  }

  function updateSave() {
    const saved = entries.some(e => e.id === savedId && e.note === note.value.trim());
    save.disabled = !current || saved;
    save.textContent = saved ? 'Saved ✓' : !current || current.run ? 'Save experiment' : 'Save snapshot';
  }

  function renderSummary(entry, compact) {
    const box = element('div', 'book-summary');
    box.dataset.mode = entry.mode;
    if (entry.image) {
      const img = element('img');
      img.alt = labs[entry.mode] + ' visualization';
      img.loading = compact ? 'lazy' : 'eager';
      img.src = entry.image;
      box.append(img);
    }
    const info = element('div', 'book-info');
    const meta = element('div', 'book-meta');
    meta.append(element('b', '', labs[entry.mode]), element('span', '', entry.run ? entry.label : 'Snapshot'));
    if (compact) {
      const time = element('time', '', date.format(entry.time));
      time.dateTime = new Date(entry.time).toISOString();
      meta.append(time);
    }
    info.append(meta, element('h4', '', entry.title), element('p', 'book-settings', entry.settings));
    box.append(info);
    return box;
  }

  function result(entry) {
    const block = element('div', 'book-result');
    entry.details.forEach((line, index) => {
      const row = element('p', '', line);
      const fraction = entry.bars?.[index - 1];
      if (fraction !== undefined) {
        const track = element('span', 'book-track');
        const fill = element('i');
        fill.style.width = (fraction * 100) + '%';
        track.append(fill);
        track.setAttribute('aria-hidden', 'true');
        row.append(track);
      }
      block.append(row);
    });
    return block;
  }

  function action(label, handler, className) {
    const button = element('button', className, label);
    button.type = 'button';
    button.addEventListener('click', handler);
    return button;
  }

  function renderEntry(entry) {
    const card = element('article', 'book-entry');
    const summary = renderSummary(entry, true);
    const observation = element('p', 'book-observation', entry.note);
    observation.hidden = !entry.note;
    const actions = element('div', 'book-actions');
    const panel = element('div', 'book-detail');
    panel.hidden = true;
    const more = action('Details', () => {
      panel.hidden = !panel.hidden;
      summary.classList.toggle('expanded', !panel.hidden);
      more.textContent = panel.hidden ? 'Details' : 'Hide details';
      more.setAttribute('aria-expanded', String(!panel.hidden));
    });
    more.setAttribute('aria-expanded', 'false');
    const share = action('Share', () => shareEntry(entry, share), 'discovery-open');
    actions.append(more, share);
    if (entry.run) {
      const pick = action('Compare', () => choose(entry, pick));
      pick.dataset.compare = entry.id;
      actions.append(pick, action('Reopen →', () => restore(entry.run), 'book-reopen'));
    }
    const edit = element('textarea');
    edit.value = drafts.get(entry.id) ?? entry.note;
    edit.rows = 2;
    edit.maxLength = 500;
    edit.spellcheck = false;
    edit.placeholder = 'Add a note…';
    edit.setAttribute('aria-label', 'Edit saved note');
    const manage = element('div', 'book-actions');
    const remove = action('Delete', () => {
      manage.hidden = true;
      confirm.hidden = false;
      cancel.focus();
    });
    const update = action('Save note', () => {
      const updated = {...entry, note: edit.value.trim()};
      if (!persist(updated)) return;
      drafts.delete(entry.id);
      entry.note = updated.note;
      observation.textContent = entry.note;
      observation.hidden = !entry.note;
      update.disabled = true;
      status.textContent = 'Note saved.';
      updateSave();
      more.focus({preventScroll: true});
    });
    update.disabled = edit.value.trim() === entry.note;
    edit.addEventListener('input', () => {
      update.disabled = edit.value.trim() === entry.note;
      if (update.disabled) drafts.delete(entry.id);
      else drafts.set(entry.id, edit.value);
    });
    manage.append(remove, update);
    const confirm = element('div', 'book-actions');
    confirm.hidden = true;
    const cancel = action('Keep', () => {
      confirm.hidden = true;
      manage.hidden = false;
      remove.focus();
    });
    confirm.append(element('span', '', 'Delete this entry?'), cancel, action('Delete', () => {
      try { removeEntry(localStorage, entry); }
      catch { status.textContent = 'Couldn’t delete the entry. Check browser storage.'; return; }
      drafts.delete(entry.id);
      status.textContent = 'Entry deleted.';
      refresh();
      search.focus({preventScroll: true});
    }, 'book-delete'));
    panel.append(result(entry), edit, manage, confirm);
    card.append(summary, observation, actions, panel);
    return card;
  }

  function renderList() {
    const query = search.value.trim().toLowerCase();
    const matches = entries.filter(e =>
      [labs[e.mode], e.label, e.title, e.settings, e.note, ...e.details].join(' ').toLowerCase().includes(query));
    list.replaceChildren(...matches.map(renderEntry));
    selectFirst(anchor);
    if (!matches.length) {
      const empty = element('div', 'book-empty');
      empty.append(element('h4', '', entries.length ? 'No matches' : 'Your first experiment goes here.'),
        element('p', '', entries.length ? 'Try another word or clear the search.' :
          'Save a run to keep its results and your notes together.'));
      list.append(empty);
    }
  }

  function refresh() {
    selectFirst(null);
    try {
      const data = readEntries(localStorage);
      entries = data.entries;
      if (data.unreadable) status.textContent = 'Some entries couldn’t be read. They’re still in this browser.';
    } catch {
      entries = [];
      status.textContent = 'Browser storage is blocked. Allow site storage to save experiments.';
    }
    id('bookSaved').textContent = 'Saved (' + entries.length + ')';
    id('bookCount').textContent = entries.length;
    renderList();
    updateSave();
  }

  function persist(entry) {
    try { writeEntry(localStorage, entry); return true; }
    catch {
      status.textContent = 'Couldn’t save. Check that this browser has space and allows site storage.';
      return false;
    }
  }

  id('bookCapture').addEventListener('submit', event => {
    event.preventDefault();
    if (!current || save.disabled) return;
    const time = Date.now();
    const entry = {...current, note: note.value.trim(), time, id: time + '-' + Math.random().toString(36).slice(2)};
    if (!persist(entry)) return;
    savedId = entry.id;
    search.value = '';
    status.textContent = 'Saved to this browser.';
    refresh();
    page(true);
    id('bookList').querySelector('button')?.focus({preventScroll: true});
    dialog.scrollTop = 0;
  });
  search.addEventListener('input', renderList);
  note.addEventListener('input', updateSave);
  id('bookCurrent').addEventListener('click', () => page(false));
  id('bookSaved').addEventListener('click', () => page(true));
  id('bookQuick').addEventListener('click', () => openQuick?.());
  id('bookBack').addEventListener('click', () => hide(true));

  function hide(resume) {
    if (book.hidden) return;
    closeDiscovery?.(true);
    closeBackup?.(true);
    leaveComparison(false);
    book.hidden = true;
    shell.hidden = false;
    dialog.setAttribute('aria-labelledby', 'labTitle');
    dialog.scrollTop = scrollTop;
    if (resume) {
      sync();
      toggle.focus({preventScroll: true});
    }
    entries = [];
    drafts.clear();
    list.replaceChildren();
    preview.replaceChildren();
    note.value = search.value = '';
    current = null;
  }
  return {
    get isOpen() { return !book.hidden; },
    show(mode, canvas, capture, saved = false, ready = true) {
      id('bookQuick').hidden = !openQuick || typeof window.BL?.openBook !== 'function';
      current = !ready ? null : mode === 'llm' ? capture : snapshot(mode);
      id('bookSaveHelp').textContent = !current ? '' : current.run
        ? 'You can reopen this prompt with its settings or compare it with another run.'
        : 'A snapshot keeps the readings and any notes. The simulation cannot resume from it.';
      savedId = null;
      status.textContent = '';
      if (current) {
        current.mode = mode;
        if (!current.image) current.image = thumbnail(canvas);
        preview.replaceChildren(renderSummary(current, false), result(current));
      } else {
        preview.textContent = ready ? 'Enter a prompt in the Lab to save a run.' : 'This lab could not load. Your saved runs are still available.';
      }
      scrollTop = dialog.scrollTop;
      shell.hidden = true;
      book.hidden = false;
      dialog.setAttribute('aria-labelledby', 'bookTitle');
      sync();
      refresh();
      page(saved);
      id('bookTitle').focus({preventScroll: true});
    },
    hide,
    dismiss() {
      if (book.hidden) return false;
      if (closeDiscovery) closeDiscovery();
      else if (closeBackup) closeBackup();
      else if (!compare.hidden) leaveComparison();
      else if (anchor) selectFirst(null);
      else hide(true);
      return true;
    }
  };
}
