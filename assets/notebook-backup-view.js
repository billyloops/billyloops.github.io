import { labs, readEntries } from './notebook-store.js?v=paired1';
import { addEntries, makeBackup, maxBytes, parseBackup, reviewBackup } from './notebook-backup.js?v=paired1';

const count = n => n + (n === 1 ? ' entry' : ' entries');
const date = new Intl.DateTimeFormat('en-US', {month: 'short', day: 'numeric', year: 'numeric'});

function download() {
  const {file, unreadable} = makeBackup(localStorage);
  const blob = new Blob([file], {type: 'application/json'});
  if (blob.size > maxBytes) return 'This notebook is too large for a 32 MB backup.';
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = 'billy-loops-notebook-' + new Date().toISOString().slice(0, 10) + '.json';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
  return unreadable ? 'Download started. Unreadable entries were left out.' : 'Download started. Keep the file somewhere private.';
}

function breakdown(host, entries) {
  const bar = document.createElement('div');
  bar.className = 'backup-bar';
  bar.setAttribute('aria-hidden', 'true');
  const list = document.createElement('ul');
  for (const [key, label] of Object.entries(labs)) {
    const n = entries.filter(entry => entry.mode === key).length;
    if (!n) continue;
    const segment = document.createElement('span');
    segment.dataset.lab = key;
    segment.style.flexGrow = n;
    bar.append(segment);
    const item = document.createElement('li');
    item.dataset.lab = key;
    const total = document.createElement('b');
    total.textContent = n;
    item.append(label, total);
    list.append(item);
  }
  host.replaceChildren(bar, list);
}

export function openBackup(host, back) {
  host.innerHTML = `
    <header class="backup-head">
      <h2 id="backupTitle" tabindex="-1">Backup &amp; restore</h2>
      <button type="button" id="backupBack">← Notebook</button>
    </header>
    <p class="backup-intro">Download a copy of your notebook. On your other device, choose that file here.</p>
    <div class="backup-grid">
      <section class="backup-card">
        <h3><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h16v13H4zM9 21h6M12 17v4"/></svg>This browser</h3>
        <strong id="backupTotal"></strong>
        <div id="backupLabs"></div>
        <div class="backup-action">
          <button type="button" class="backup-primary" id="backupDownload">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5"/></svg>Download backup
          </button>
          <p id="backupInfo" role="status">One JSON file with your saved runs, notes and snapshots.</p>
        </div>
      </section>
      <section class="backup-card" id="backupRestore">
        <h3><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11a8 8 0 1 1 2 7M4 5v6h6m2-3v5l3 2"/></svg>Restore from file</h3>
        <input id="backupFile" type="file" accept=".json,application/json" hidden>
        <button type="button" id="backupChoose">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h9l5 5v13H5zM14 3v6h5M12 18v-6m-3 3 3-3 3 3"/></svg>
          Choose a backup
          <span><span class="backup-drop">Or drop a </span>JSON file<span class="backup-drop"> here</span> · up to 32 MB</span>
        </button>
        <div id="backupReview" hidden>
          <p id="backupDate"></p>
          <strong id="backupNew"></strong>
          <div id="backupIncoming"></div>
          <p id="backupKept"></p>
          <div class="backup-buttons">
            <button type="button" id="backupCancel">Cancel</button>
            <button type="button" id="backupAdd" class="backup-primary"></button>
          </div>
        </div>
        <p id="backupStatus" role="status"></p>
      </section>
    </div>
    <p class="backup-private"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>
      The file includes your private notes in plain text. Nothing is uploaded.</p>`;
  const get = id => host.querySelector('#' + id);
  const info = get('backupInfo'), save = get('backupDownload'), choose = get('backupChoose');
  const file = get('backupFile'), review = get('backupReview'), add = get('backupAdd');
  const status = get('backupStatus');
  let pending, closed = false;
  function close(closing = false, added = 0) {
    closed = true;
    host.classList.remove('empty-book', 'reviewing');
    back(added, closing);
  }
  function reset() {
    pending = null;
    review.hidden = true;
    choose.hidden = false;
    host.classList.remove('reviewing');
    status.textContent = 'Review the file first. Only new entries are added. Existing notes stay as they are.';
  }
  reset();
  get('backupBack').onclick = () => close();
  get('backupCancel').onclick = () => {
    reset();
    choose.focus();
  };
  get('backupTitle').focus({preventScroll: true});
  try {
    const {entries, unreadable} = readEntries(localStorage);
    get('backupTotal').textContent = count(entries.length);
    breakdown(get('backupLabs'), entries);
    save.disabled = !entries.length;
    host.classList.toggle('empty-book', !entries.length);
    if (!entries.length) info.textContent = 'Save a run or restore a backup to get started.';
    if (unreadable) info.textContent = 'Unreadable entries will stay here and won’t be included in the file.';
  } catch {
    get('backupTotal').textContent = 'Storage blocked';
    info.textContent = 'Allow site storage to use backups.';
    save.disabled = choose.disabled = true;
    status.textContent = '';
  }
  save.onclick = () => {
    try { info.textContent = download(); }
    catch { info.textContent = 'Couldn’t download your notebook. Check site storage and try again.'; }
  };

  choose.onclick = () => file.click();
  file.onchange = () => {
    const selected = file.files[0];
    file.value = '';
    inspect(selected);
  };
  choose.ondragover = event => {
    event.preventDefault();
    choose.classList.add('dragging');
  };
  choose.ondragleave = () => choose.classList.remove('dragging');
  choose.ondrop = event => {
    event.preventDefault();
    choose.classList.remove('dragging');
    if (event.dataTransfer.files.length !== 1) {
      status.textContent = 'Choose one notebook backup at a time.';
      return;
    }
    inspect(event.dataTransfer.files[0]);
  };
  async function inspect(selected) {
    if (!selected || closed || choose.disabled) return;
    if (selected.size > maxBytes) {
      status.textContent = 'This file is larger than 32 MB. Choose a smaller backup.';
      return;
    }
    choose.disabled = true;
    status.textContent = 'Checking the file…';
    let backup;
    try {
      backup = parseBackup(await selected.text());
    } catch {
      status.textContent = 'Can’t read this backup. Choose a Billy Loops notebook JSON file. Nothing changed.';
      return;
    } finally {
      choose.disabled = false;
    }
    if (closed) return;
    try {
      pending = reviewBackup(localStorage, backup.entries);
    } catch {
      status.textContent = 'Can’t check saved entries. Allow site storage and try again.';
      return;
    }
    const {fresh, skipped, different} = pending;
    get('backupDate').textContent = date.format(backup.created) + ' · ' + count(backup.entries.length) + ' in file';
    get('backupNew').textContent = fresh.length ? fresh.length + ' new' : 'No new entries';
    breakdown(get('backupIncoming'), fresh);
    get('backupKept').textContent = skipped ? skipped + ' already here. ' +
      (different ? (different === 1 ? 'One copy differs.' : different + ' copies differ.') + ' Keeping local versions.' : 'Those will be skipped.') : '';
    add.hidden = !fresh.length;
    add.textContent = 'Add ' + count(fresh.length);
    get('backupCancel').textContent = fresh.length ? 'Cancel' : 'Choose another';
    status.textContent = fresh.length ? 'Your current entries won’t change.' : 'Nothing was added.';
    choose.hidden = true;
    review.hidden = false;
    host.classList.add('reviewing');
    get('backupCancel').focus({preventScroll: true});
    host.closest('dialog').scrollTop = 0;
  }
  add.onclick = () => {
    if (!pending?.fresh.length) return;
    let added;
    try {
      added = addEntries(localStorage, pending.fresh);
    } catch {
      status.textContent = 'Couldn’t restore this backup. Check available space and site storage, then try again.';
      return;
    }
    if (added) return close(false, added);
    reset();
    status.textContent = 'These entries are already here.';
  };
  return close;
}