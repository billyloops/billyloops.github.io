// One browser-wide flag, with no game, timestamp, identifier or reported event.
const anchors = {
  // Leave the explanation, its source and the optional exercise together.
  news: '#finish .recap', weekly: '#game .extra-case, #game .review ~ button.action', photo: '#photoCheck',
  claim: '#claimCheck', scam: '#parcelCheck', prompt: '#replay',
  latent: '#presetRow', alignment: '.ap-cta-row', echoTide: '.et-brief-card',
  agentLab: '#verdictBanner', bot: '#choices', guide: '#table',
  labmoney: '#play > div', labdetective: '#result', labagent: '#game[data-step=result] footer',
  xray: '.px-btn-group:has(#copyUpgradedBtn), #ragGroundedBox',
  arena: '.ar-vote-bar', redTeam: '#postureProgress', wingman: '#overlayTips',
};

const markup = `
<style>
#playInvitation {
  color-scheme:dark;box-sizing:border-box;display:block;max-width:100%;min-width:0;
  grid-column:1/-1;margin:14px auto;padding:16px;width:min(100%,490px);
  border:1px solid #365d7c;border-radius:18px;color:#f5fbff;background:#10213b;
  font:400 14px/1.45 Inter,system-ui,sans-serif;text-align:left;letter-spacing:normal;
  text-transform:none;touch-action:manipulation;pointer-events:auto
}
#playInvitation.floating {
  position:fixed;inset:auto max(12px,env(safe-area-inset-right)) max(12px,env(safe-area-inset-bottom)) auto;
  z-index:2147483646;width:min(370px,100vw - 24px);max-height:65dvh;overflow:auto;
  box-shadow:0 10px 36px #02071280;margin:0
}
#playInvitation.above {top:max(12px,env(safe-area-inset-top));bottom:auto}
#playInvitation strong {display:flex;align-items:center;gap:10px;font:700 16px/1.3 Inter,system-ui,sans-serif;color:#fff}
#playInvitation svg {flex:none;color:#70e3ed}
#playInvitation p {color:#d1e1f7;font:inherit;margin:8px 0 14px}
#playInvitation div {display:flex;gap:8px;flex-wrap:wrap}
#playInvitation button {
  display:block;position:static;flex:1 0 max-content;width:auto;min-height:44px;height:auto;
  padding:8px 11px;margin:0;border:1px solid #53728e;border-radius:12px;color:#edf8ff;
  background:#193352;font:600 13px/1.3 Inter,system-ui,sans-serif;letter-spacing:normal;
  text-transform:none;cursor:pointer;box-shadow:none
}
#playInvitation button:hover {border-color:#81e6f0;background:#22456d}
#playInvitation button:focus-visible {outline:3px solid #81e6f0;outline-offset:2px}
@media print { #playInvitation {display:none} }
</style>
<strong id="invitationTitle">
  <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M3 17v-5m7 5V3m7 14V8"/></svg>
  Thanks for playing!
</strong>
<p>Want to help improve Billy Loops? You can choose to share future play counts. Sharing is off, and this round stays private.</p>
<div>
  <button type="button">No thanks</button>
  <button type="button" aria-haspopup="dialog">Review settings</button>
</div>`;

export function offer(env, id, shown, eligible, review) {
  const doc = env.document;
  const params = new URLSearchParams(env.location.search);
  if (['preview','test','print','mode','edition','practice'].some(k=>params.has(k)) ||
      doc.querySelector('#playStats, #playInvitation')) return;

  const panel = doc.createElement('aside');
  panel.id = 'playInvitation';
  panel.setAttribute('aria-labelledby','invitationTitle');
  panel.setAttribute('aria-live','polite');
  const host = doc.querySelector('dialog:modal') || doc.fullscreenElement || doc.body;
  const anchor = Array.from(host.querySelectorAll(anchors[id] || '#missionShareBar'))
    .find(node => node.getClientRects().length);
  // Don't interrupt a replay if the player already left the recap.
  if (!anchor && (id === 'news' || id === 'weekly' || id === 'labagent')) return;
  const listeners = new AbortController();
  const options = {signal:listeners.signal};
  const close = () => {
    listeners.abort();
    panel.remove();
  };
  try {
    // Do not show an invitation we can't remember having shown.
    env.localStorage.setItem(shown,'1');
    if (anchor) anchor.after(panel);
    else {
      panel.className = 'floating';
      if (doc.activeElement?.getBoundingClientRect().top > env.innerHeight / 2) panel.classList.add('above');
      host.append(panel);
    }
    panel.innerHTML = markup;
    const [decline, settings] = panel.querySelectorAll('button');
    const returnFocus = () => doc.querySelector('button[data-play-stats]:not([hidden])')?.focus({preventScroll:true});
    decline.onclick = () => {
      const keyboard = decline.matches(':focus-visible');
      close();
      if (keyboard) returnFocus();
    };
    settings.onclick = async () => {
      try {
        await review();
        doc.getElementById('playStats')?.addEventListener('close', returnFocus, {once:true});
        close();
      } catch {
        panel.querySelector('p').textContent = 'Settings couldn’t load. Sharing is still off. You can try again later in Play stats & privacy.';
      }
    };
    panel.addEventListener('keydown', event => {
      event.stopPropagation();
      if (event.key === 'Escape') { event.preventDefault(); close(); }
    });
    // A new action, including replay, always takes priority. Never intercept it.
    doc.addEventListener('click', event => {
      if (!panel.contains(event.target)) close();
    }, {...options,capture:true});
    doc.addEventListener('keydown', event => {
      if (event.key === 'Escape') close();
    }, options);
    env.addEventListener('storage', event => {
      if (event.key === null || !eligible() || env.localStorage.getItem('billyloops.pages.disabled.v1') !== null) close();
    }, options);
    env.addEventListener('pagehide', close, options);
  } catch {
    close();
  }
}
