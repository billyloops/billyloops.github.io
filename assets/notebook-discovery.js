import { copyText } from './clipboard.js';
import { drawDiscovery } from './discovery-card.js?v=paired1';
import { discoveryURL } from './discovery-link.js?v=paired1';

export async function showDiscovery(host, entry, back) {
  const url = discoveryURL(entry);
  const replay = Boolean(entry.run);
  const mode = replay ? 'replay' : 'lab';
  host.innerHTML = `
    <header class="discovery-head">
      <h2 id="discoveryTitle" tabindex="-1">Share discovery</h2>
      <button type="button" id="discoveryBack">← Notebook</button>
    </header>
    <div class="discovery-layout">
      <figure>
        <canvas id="discoveryArt" width="2400" height="1350" role="img"></canvas>
        <figcaption><span>Card preview</span><span>PNG · 2400 × 1350</span></figcaption>
      </figure>
      <section class="discovery-tools">
        <h3>${replay ? 'Interactive replay' : 'Lab snapshot'}</h3>
        <p>${replay ? 'Anyone with the link can open this prompt and try your settings in the LLM Lab.' :
          'The card shows your saved snapshot. The link opens a fresh simulation in the same lab.'}</p>
        <button type="button" id="discoveryCopy">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2"/></svg>Copy ${mode} link
        </button>
        <button type="button" id="discoverySave" disabled>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5"/></svg>Download PNG
        </button>
        <button type="button" id="discoveryShare" hidden>Share card and link…</button>
        <p id="discoveryStatus" role="status"></p>
        <input readonly id="discoveryLink" aria-label="Link to copy" hidden>
        <div class="discovery-private">
          <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>
          Your notes stay private.
        </div>
      </section>
    </div>`;
  const get = id => host.querySelector('#' + id);
  const status = get('discoveryStatus'), art = get('discoveryArt'), fallback = get('discoveryLink');
  const save = get('discoverySave'), share = get('discoveryShare');
  if (replay) {
    const details = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = 'View full prompt in link';
    const prompt = document.createElement('p');
    prompt.textContent = entry.run.prompt;
    details.append(summary, prompt);
    host.querySelector('figure').append(details);
  }
  get('discoveryTitle').focus({preventScroll: true});
  get('discoveryBack').onclick = back;
  get('discoveryCopy').onclick = async () => {
    const ok = await copyText(url, host);
    if (!status.isConnected) return;
    status.textContent = ok ? (replay ? 'Replay link copied.' : 'Lab link copied.') : 'Select and copy the link below.';
    fallback.hidden = ok;
    if (!ok) {
      fallback.value = url;
      fallback.focus();
      fallback.select();
    }
  };
  try {
    await drawDiscovery(art, entry);
    if (!art.isConnected) return;
    const blob = await new Promise(resolve => art.toBlob(resolve, 'image/png'));
    if (!blob || !art.isConnected) throw new Error('Card unavailable');
    const name = 'billy-loops-' + entry.mode + '-discovery.png';
    save.disabled = false;
    save.onclick = () => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = name;
      host.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      status.textContent = 'PNG download started. Copy the link to share alongside it.';
    };
    if (!navigator.share || !navigator.canShare) return;
    const data = {files: [new File([blob], name, {type: blob.type})], url};
    if (!navigator.canShare(data)) return;
    share.hidden = false;
    share.onclick = async () => {
      try { await navigator.share(data); }
      catch (error) {
        if (error.name !== 'AbortError') status.textContent = 'Download the PNG and copy the link separately.';
      }
    };
  } catch {
    if (!art.isConnected) return;
    status.textContent = save.disabled ? 'Couldn’t make the PNG. You can still copy the link.' : '';
  }
}