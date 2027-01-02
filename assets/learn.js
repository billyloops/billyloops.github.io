import { initEngagement } from './engagement.js?v=visits1';
import { initChallenge, initScam, pickDailyChallenges, recordedDialogue } from './everyday-loop.js?v=playready1';
import {joinCase, billy} from './scam-detective.js?v=family2';
import { skillFor, skillLabel } from './follow-ups.js?v=calendar1';
import { roundPath, createEvidenceCheck } from './rounds.js?v=feel1';
import { SKILL_PAIRS, photoPracticeHref, claimPracticeHref } from './skill-pairs.js?v=1';
import { mountGuidedTracks } from './learning-tracks.js?v=1';
import { publicSource } from './signal-archive.js';
import { copyWithFeedback, matchStoryLab, wireDepthTabs } from './three-depth.js?v=budget1';
import {
  getActiveDepth,
  getActiveNewsMode,
  initDepthAndNewsControls,
  sourceTypeLabel,
} from './depth-dial.js';
import { diffBriefingVisit, resetVisitScope } from './visit-diff.js?v=1';

const by = id => document.getElementById(id);
const notify = text => { by('notice').textContent = text; };
async function read(file) {
  const response = await fetch('/assets/' + file, { cache: 'no-cache' });
  if (!response.ok) throw Error('Unavailable edition');
  return response.json();
}

async function practice() {
  const pack = await read('challenges.json');
  const today = new Date();
  const items = document.createDocumentFragment();
  const seen = new Set();
  const archive = [];
  const normalize = value => value.toLowerCase().replaceAll('’', "'");
  for (let i = 1; i <= 90; ++i) {
    const day = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
    const { realChallenge, hallChallenge } = pickDailyChallenges(pack.challenges, {
      now: day, additionalPhotos: pack.additional_photos,
    });
    for (const item of [realChallenge, hallChallenge]) {
      if (!item || seen.has(item.id)) continue;
      seen.add(item.id);
      const a = document.createElement('a');
      const label = document.createElement('span');
      label.textContent = item === realChallenge ? 'Real or AI?' : 'Hallucination Hunter';
      a.href = roundPath(item) + '&practice=1';
      a.append(label, item.title);
      const skill = skillFor(createEvidenceCheck(item).source);
      archive.push({link:a, title:normalize(item.title), game:item.type, skill});
      items.append(a);
    }
  }
  by('archive').replaceChildren(items);
  by('practiceCount').textContent = seen.size + ' practice rounds';
  const pairsWrap = by('skillPairs');
  const pairsGrid = by('skillPairsGrid');
  if (pairsWrap && pairsGrid) {
    const frag = document.createDocumentFragment();
    for (const pair of SKILL_PAIRS) {
      const card = document.createElement('div');
      card.className = 'el-card';
      card.style.cssText = 'padding:14px 16px;display:grid;gap:8px';
      const kicker = document.createElement('span');
      kicker.className = 'tag';
      kicker.textContent = pair.label;
      const links = document.createElement('div');
      links.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px';
      const pLink = document.createElement('a');
      pLink.className = 'el-btn el-btn-cyan';
      pLink.href = photoPracticeHref(pair);
      pLink.textContent = '1. Photo: ' + pair.photoTitle;
      const cLink = document.createElement('a');
      cLink.className = 'el-btn';
      cLink.href = claimPracticeHref(pair);
      cLink.textContent = '2. Claim: ' + pair.claimTitle;
      const tLink = document.createElement('a');
      tLink.className = 'el-link-btn';
      tLink.href = pair.lessonHref;
      tLink.textContent = 'Teach: ' + pair.lessonTitle + ' →';
      links.append(pLink, cLink, tLink);
      card.append(kicker, links);
      frag.append(card);
    }
    pairsGrid.replaceChildren(frag);
    pairsWrap.hidden = false;
  }
  const tracks = mountGuidedTracks(by('guidedTracks'));
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) tracks?.render();
  });
  const search = by('practiceSearch'), game = by('practiceGame');
  if (!search || !game) return;
  const skill = by('practiceSkill');
  if (skill) {
    const topics = [...new Set(archive.map(row => row.skill))].filter(skillLabel);
    topics.sort((a,b) => skillLabel(a).localeCompare(skillLabel(b)));
    for (const key of topics) skill.add(new Option(skillLabel(key), key));
    const requested = new URLSearchParams(location.hash.slice(1)).get('skill');
    if (topics.includes(requested)) skill.value = requested;
  }
  function filter() {
    const term = normalize(search.value.trim());
    let count = 0;
    for (const row of archive) {
      row.link.hidden = Boolean(game.value && row.game !== game.value) ||
        Boolean(skill?.value && row.skill !== skill.value) || !row.title.includes(term);
      if (!row.link.hidden) count++;
    }
    by('matches').textContent = count ? count + (count === 1 ? ' round' : ' rounds') + ' shown' :
      'No matches. Try another title, All games or All skills.';
  }
  by('practiceFilters').hidden = false;
  search.addEventListener('input',filter);
  game.addEventListener('change',filter);
  skill?.addEventListener('change', () => {
    history.replaceState(null, '', location.pathname + location.search + (skill.value ? '#skill=' + encodeURIComponent(skill.value) : ''));
    filter();
  });
  window.addEventListener('pageshow',filter);
  filter();
}

async function briefing() {
  initDepthAndNewsControls();
  const data = await read('daily_loop.json');
  const story = data.news_cards.big_story;
  by('edition').textContent = 'Loop ' + data.loop_number + ' · ' + data.date;
  if (by('realityBadge') && story.reality_rating) {
    by('realityBadge').textContent = 'Reality Rating · ' + story.reality_rating;
    by('realityBadge').hidden = false;
  }
  const turns = recordedDialogue(data);
  const label = by('briefingTrackLabel');
  if (label && turns.length) label.textContent = '60s Billy & Kaia audio';
  by('script').textContent = turns.length
    ? turns.map((t) => `${t.speaker}: ${t.text}`).join('\n\n')
    : data.audio_script_90s;
  if (data.audio_updated_at && typeof data.audio_url === 'string' && (data.audio_url === 'assets/daily_loop.mp3' || data.audio_url.startsWith('https://'))) {
    const prefix = data.audio_url.startsWith('https://') ? '' : '/';
    by('audio').src = prefix + data.audio_url + '?v=' + encodeURIComponent(data.audio_updated_at);
    by('audio').hidden = false;
  }
  const updatedRow = by('audioUpdatedRow');
  const updatedTime = by('audioUpdatedAt');
  const stamp = data.audio_updated_at || data.date;
  if (updatedRow && updatedTime && stamp) {
    const parsed = new Date(stamp);
    let label = String(stamp);
    if (!Number.isNaN(parsed.getTime()) && String(stamp).includes('T')) {
      try {
        label = new Intl.DateTimeFormat(undefined, {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
          hour: 'numeric',
          minute: '2-digit',
          timeZoneName: 'short',
        }).format(parsed);
      } catch {
        label = String(stamp).replace('T', ' ').replace(/Z$/, ' UTC');
      }
    }
    updatedTime.setAttribute('datetime', String(stamp));
    updatedTime.title = String(stamp);
    updatedTime.textContent = label;
    updatedRow.hidden = false;
  }

  const jargonWrap = by('jargonList');
  if (jargonWrap && Array.isArray(data.jargon_terms) && data.jargon_terms.length) {
    jargonWrap.replaceChildren();
    for (const item of data.jargon_terms.slice(0, 4)) {
      if (!item?.term || !item?.plain_english) continue;
      const box = document.createElement('div');
      box.className = 'jargon-box';
      const term = document.createElement('strong');
      term.textContent = item.term;
      const desc = document.createElement('span');
      desc.textContent = item.plain_english;
      box.append(term, desc);
      jargonWrap.append(box);
    }
    jargonWrap.hidden = !jargonWrap.childElementCount;
  }

  const tryCard = data.news_cards.try_today;
  if (by('tryTodayBox') && tryCard?.starter_prompt) {
    if (by('tryTitle') && tryCard.title) by('tryTitle').textContent = tryCard.title;
    if (by('tryHowTo')) {
      const checkText = typeof tryCard.answer_check === 'string' && tryCard.answer_check.trim()
        ? ` What to check: ${tryCard.answer_check.trim()}`
        : '';
      by('tryHowTo').textContent = (tryCard.how_to || '') + checkText;
    }
    if (by('tryPrompt')) by('tryPrompt').textContent = tryCard.starter_prompt;
    by('tryTodayBox').hidden = false;
    by('copyBriefingPrompt')?.addEventListener('click', () => {
      void copyWithFeedback(tryCard.starter_prompt, by('copyBriefingPrompt'), by('copyBriefingStatus'));
    });
  }

  const matched = matchStoryLab(story);
  if (by('matchedLabTitle')) by('matchedLabTitle').textContent = matched.title;
  if (by('matchedLabReason')) by('matchedLabReason').textContent = matched.reason;
  if (by('matchedLabLink')) by('matchedLabLink').href = matched.href;

  const safeSrc = publicSource(story.source_url);
  if (safeSrc) {
    const srcEl = by('source');
    srcEl.href = safeSrc;
    srcEl.textContent = `Read ${sourceTypeLabel(story).toLowerCase()} ↗`;
    srcEl.hidden = false;
  }
  const safeCov = publicSource(story.coverage_url);
  if (safeCov) {
    by('coverage').href = safeCov;
    by('coverage').hidden = false;
  }
  by('limits').textContent = story.limits || 'Check the original source for who was studied, what was tested and what might differ in your situation.';
  by('action').textContent = data.news_cards.safety_watch.quick_fix;
  wireDepthTabs(by('briefingDepthShell'));

  function renderBriefingLens() {
    const depth = getActiveDepth();
    const mode = getActiveNewsMode('split');
    const layer = data.depth_layers?.[depth] || null;
    const hvr = data.hype_vs_reality || null;

    by('headline').textContent = layer?.headline || story.headline;
    by('summary').textContent =
      mode === 'nohype' && hvr?.the_receipt
        ? hvr.the_receipt
        : mode === 'buzz' && hvr?.the_buzz
          ? hvr.the_buzz
          : layer?.summary || story.summary;
    by('why').textContent = layer?.why_care || story.why_care;

    const wrap = by('briefingSplitWrap');
    if (wrap && hvr) {
      wrap.hidden = false;
      wrap.classList.toggle('is-split', mode === 'split');
      if (by('briefingBuzzPane')) by('briefingBuzzPane').hidden = !(mode === 'split' || mode === 'buzz');
      if (by('briefingReceiptPane')) by('briefingReceiptPane').hidden = !(mode === 'split' || mode === 'nohype');
      if (by('briefingBuzzLabel')) by('briefingBuzzLabel').textContent = String(hvr.buzz_label || "Today's big question");
      if (by('briefingBuzzText')) by('briefingBuzzText').textContent = String(hvr.the_buzz || '');
      if (by('briefingReceiptBadge')) by('briefingReceiptBadge').textContent = String(hvr.evidence_badge || 'Verified');
      if (by('briefingReceiptText')) by('briefingReceiptText').textContent = String(hvr.the_receipt || '');
    }
  }

  renderBriefingLens();
  window.addEventListener('billyloops:depthchange', renderBriefingLens);
  window.addEventListener('billyloops:newsmode', renderBriefingLens);

  const visitBar = by('briefingVisitBar');
  const visitPill = by('briefingVisitPill');
  const visitMsg = by('briefingVisitMsg');
  if (visitBar && visitPill && visitMsg) {
    const paintBriefingVisit = (diff) => {
      visitBar.hidden = false;
      if (diff.status === 'new') {
        visitPill.className = 'visit-pill is-new';
        visitPill.textContent = 'New Edition';
        visitMsg.textContent = 'New daily briefing published since your last visit in this browser.';
      } else if (diff.status === 'revised') {
        visitPill.className = 'visit-pill is-revised';
        visitPill.textContent = 'Material Revision';
        visitMsg.textContent = 'Factual summary or receipt updated since your last visit (headline tweaks excluded).';
      } else if (diff.status === 'caught_up') {
        visitPill.className = 'visit-pill is-seen';
        visitPill.textContent = 'Caught Up';
        visitMsg.textContent = 'You already read this edition — check the full archive for prior days.';
      } else {
        visitPill.className = 'visit-pill is-seen';
        visitPill.textContent = 'Local Baseline';
        visitMsg.textContent = 'Saved locally in this browser — return tomorrow to spot new editions or revisions.';
      }
    };
    const initial = diffBriefingVisit(data);
    paintBriefingVisit(initial);
    initial.commit();
    by('briefingResetVisitBtn')?.addEventListener('click', () => {
      resetVisitScope('briefing');
      const fresh = diffBriefingVisit(data);
      paintBriefingVisit(fresh);
      fresh.commit();
    });
  }

  by('story').hidden = false;
}
if (document.body.dataset.game) {
  initChallenge({ detective:document.body.dataset.game === 'real_or_ai' ? billy.joinCase(0) : billy.joinCase(2) || joinCase(2), stats: initEngagement({ autoVisit: false }), notify, motionAllowed: () => !matchMedia('(prefers-reduced-motion: reduce)').matches });
}
if (by('parcelCheck')) initScam({detective:joinCase(0), stats:initEngagement({autoVisit:false})});
if (by('archive')) practice().catch(() => { by('archive').textContent = 'Practice is unavailable. Try the daily challenge instead.'; });
if (by('story')) briefing().catch(() => notify('This briefing could not load. Try again later or return to the homepage.'));
